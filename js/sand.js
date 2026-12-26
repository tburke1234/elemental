// The Sand powers: two giant hands, the dive under the floor, the tornado, quicksand, and the sandworm. Rules in sand-rules.js, numbers in data.js.
// Big things are solid and lit like the golems. What flies off them is loose: grains, sheets that pour, and soft dust.
// Nothing here is built until somebody plays Sand: see ready().
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { noise, soft } from './flow.js';
import { ASSETS, SHARED } from './golem.js';
import { wormAt } from './sand-rules.js';
import { floorAt, ground } from './stage.js';
import { Skin, tube } from './surface.js';

const E = RULES.edge, TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, back = (u, k = 1.5) => { u = clamp(u, 0, 1); return 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2; }, times = (n, f) => Array.from({ length: n }, (_, i) => f(i)), dice = s => () => (s = s * 16807 % 2147483647) / 2147483647, col = h => new THREE.Color(h);
const uTime = SHARED.uTime, WARM = '#ffd58a';

// ---------- what sand looks like ----------
/** From wet and dark (0) to dry and pale (1). */
const SAND = `vec3 sand(float h){vec3 c=mix(vec3(.150,.066,.016),vec3(.375,.178,.040),smoothstep(0.,.30,h));c=mix(c,vec3(.600,.325,.085),smoothstep(.25,.55,h));c=mix(c,vec3(.790,.500,.165),smoothstep(.50,.80,h));return mix(c,vec3(.930,.700,.340),smoothstep(.80,1.12,h));}`;
const BUMP = `vec3 bumpy(vec3 p,vec3 n,vec2 h){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,n),s=cross(n,a);float d=dot(a,r);vec3 q=abs(d)*n-sign(d)*(h.x*r+h.y*s);float l=length(q);return l>1e-14?q/l:n;}`;
/** Solid sand, lit by the sun. place: where the pattern sits, in metres. frag may change h (how pale), al and glow. bump: more height, added to the grain. flown: it has aF on every point. */
function sandMat(key, o = {}) {
  const { place = 'vT', frag = '', bump = '', uniforms = {}, flown = false, head = '', vert = '', vhead = '', paint = false, ...rest } = o, m = new THREE.MeshStandardMaterial({ roughness: .97, metalness: 0, vertexColors: paint, ...rest }); if (rest.side !== THREE.DoubleSide) m.shadowSide = THREE.BackSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise() }, uM: { value: soft() }, uTime }, uniforms); const U = Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isVector4 ? 'vec4' : 'float'} ${k};`).join('');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${flown ? 'attribute vec3 aF;' : ''}varying vec2 vT;varying vec3 vO,vW,vF;uniform float uTime;${U}${vhead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=uv;vO=position;vF=${flown ? 'aF' : 'vec3(0.,1.,0.)'};${vert}vW=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;varying vec3 vO,vW,vF;uniform sampler2D uN,uM;uniform float uTime;${U}${SAND}${BUMP}${head}\nfloat high(vec2 t){float H=texture2D(uN,t*.55).x*.075+texture2D(uN,t*2.3).y*.022;${bump}return H;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 glow=vec3(0.);{vec2 t=${place};float n=texture2D(uN,t*.42).x,g=texture2D(uN,t*3.7).z,g2=texture2D(uN,t*8.3).w,h=.60+.62*(n-.5)+.34*(g-.5)+.26*(g2-.5),al=1.;${frag}${paint ? 'diffuseColor.rgb*=.55+.75*h;' : 'diffuseColor.rgb=sand(h);'}diffuseColor.a*=al;if(al<.02)discard;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec2 t=${place};float h0=high(t);normal=bumpy(-vViewPosition,normal,vec2(high(t+dFdx(t))-h0,high(t+dFdy(t))-h0));}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;');
  };
  m.customProgramCacheKey = () => 'sand' + key; return m;
}
/** Puts pieces together into one. put(geometry, matrix), and done() gives the whole, with flat faces. */
function heapOf() {
  const P = [], C = [], v = V(); return { put(g, m, c) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); P.push(v.x, v.y, v.z); if (c) C.push(c.r, c.g, c.b); } }, done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); if (C.length) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; } };
}
/** One block with its corners knocked off, like the stones he is made of. */
function block(w, h, d, R) {
  const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2), a = g.attributes.position, seen = {}; for (let i = 0; i < a.count; i++) { const x = Math.round(a.getX(i)), y = Math.round(a.getY(i)), z = Math.round(a.getZ(i)), key = `${x},${y},${z}`, n = Math.abs(x) + Math.abs(y) + Math.abs(z), k = seen[key] ||= [n === 3 ? .74 : n === 2 ? .91 : 1.04, R() - .5, R() - .5, R() - .5]; a.setXYZ(i, (x * k[0] + k[1] * .14) * w / 2, (y * k[0] + k[2] * .12) * h / 2, (z * k[0] + k[3] * .14) * d / 2); } return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));

// ---------- loose sand: grains, sheets that pour, dust ----------
const GRAIN = 0, SHEET = 1, DUST = 2;
const FLY_V = `attribute vec4 iP,iR,iK;varying vec2 v;varying vec4 vK;varying vec2 vA;void main(){v=position.xy*2.;vK=iK;vA=iR.zw;vec2 ax=iR.xy;float l=length(ax);ax/=max(l,1e-4);vec2 o=v*iP.w*vec2(max(l,1.),1.);gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(ax*o.x+vec2(-ax.y,ax.x)*o.y,0.,0.));}`;
const FLY_F = `varying vec2 v;varying vec4 vK;varying vec2 vA;uniform sampler2D uN,uM;uniform float uTime;${SAND}
void main(){float k=vK.x,seed=vA.x,age=vA.y,r=length(v);if(r>1.)discard;vec2 o=vec2(seed*7.31,seed*3.17);vec3 C=vec3(1.);float cov=0.;
if(k<.5){cov=(1.-smoothstep(.62,1.,r))*vK.z*min(1.,(1.-age)*6.);C=sand(.35+.75*fract(seed*17.3))*(.95+.45*v.y);}
else if(k<1.5){float n=texture2D(uN,vec2(v.x*.10-age*.55,v.y*.42)+o).x,g=texture2D(uN,vec2(v.x*.55-age*2.4,v.y*1.5)+o).y,d=1.-abs(v.y)*1.15-smoothstep(.45,1.,abs(v.x))+(n-.5)*1.9-age*.9;cov=smoothstep(.10,.62,d)*(.45+.75*smoothstep(.35,.68,g))*vK.z*smoothstep(0.,.08,age);C=sand(.42+.45*n+.35*(g-.5)+vK.y)*1.02;}
else{vec2 q=v*.19+o;float n=texture2D(uN,q+vec2(0.,age*.12)).x*.62+texture2D(uN,q*2.3).y*.38,d=(1.-r)*1.15+(n-.5)*1.8;cov=smoothstep(.05,1.0,d)*vK.z*smoothstep(0.,.12,age)*(1.-age);C=sand(.58+.42*n+.16*v.y+vK.y)*1.04;}
if(cov<.004)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,cov);}`;
class Loose {
  constructor(scene, N) {
    this.N = N; const quad = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(), at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.index = quad.index; g.setAttribute('position', quad.attributes.position); this.P = at('iP'); this.Q = at('iR'); this.K = at('iK');
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uTime }, vertexShader: FLY_V, fragmentShader: FLY_F })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.list = times(N, () => ({ life: 0 })); this.at = 0;
  }
  add(kind, x, y, z, vx, vy, vz, size, life, o = {}) { const p = this.list[this.at = (this.at + 1) % this.N]; p.kind = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.life = p.max = life; p.grow = o.grow ?? 1; p.drag = o.drag ?? .4; p.g = o.g ?? 12; p.turb = o.turb ?? 0; p.a = rnd(0, TAU); p.spin = o.spin ?? 0; p.stretch = o.stretch ?? 0; p.tone = o.tone ?? 0; p.alpha = o.alpha ?? 1; p.seed = Math.random(); p.lies = false; return p; }
  tick(dt) {
    let n = 0; const { P, Q, K } = this; for (const p of this.list) {
      if (p.life <= 0 || (p.life -= dt) <= 0) continue; const u = 1 - p.life / p.max, d = Math.exp(-p.drag * dt); if (!p.lies) { p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; if (p.turb) { const s = p.seed * 40, t = uTime.value; p.vx += Math.sin(p.y * 3.1 + s + t * 5) * p.turb * dt; p.vz += Math.cos(p.y * 2.3 + s * 2 + t * 4.4) * p.turb * .6 * dt; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      if (p.kind !== DUST && p.vy < 0 && !p.lies) { const g = ground(p.x, p.z) + .015; if (p.y < g && p.y > g - .5 && floorAt(p.x, p.z)) { p.y = g; if (p.kind === SHEET) p.life = Math.min(p.life, .08); else { p.lies = true; p.vx = p.vy = p.vz = 0; p.life = Math.min(p.life, rnd(.2, .7)); } } }
      const sp = Math.hypot(p.vx, p.vy), i = n * 4; let ax, ay; if (p.stretch && sp > .05) { const l = 1 + Math.min(5, sp * p.stretch); ax = p.vx / sp * l; ay = p.vy / sp * l; } else { p.a += p.spin * dt; ax = Math.cos(p.a); ay = Math.sin(p.a); }
      P.array[i] = p.x; P.array[i + 1] = p.y; P.array[i + 2] = p.z; P.array[i + 3] = p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2)); Q.array[i] = ax; Q.array[i + 1] = ay; Q.array[i + 2] = p.seed; Q.array[i + 3] = u; K.array[i] = p.kind; K.array[i + 1] = p.tone; K.array[i + 2] = p.alpha; K.array[i + 3] = 0; n++;
    }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const a of [P, Q, K]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}

export function makeSand(scene, flow, circle, small) {
  let K = null, clock = 0; const v1 = V(), v2 = V(), v3 = V(), O = new THREE.Object3D(), M = new THREE.Matrix4();
  const grain = (x, y, z, vx, vy, vz, size = rnd(.010, .022), life = rnd(.5, 1.2), o) => K.loose.add(GRAIN, x, y, z, vx, vy, vz, size, life, { stretch: .06, ...o }), sheet = (x, y, z, vx, vy, vz, size, life, o) => K.loose.add(SHEET, x, y, z, vx, vy, vz, size, life, { stretch: .22, grow: 1.9, drag: 1.2, g: 8, alpha: .8, ...o }), dust = (x, y, z, vx, vy, size, life, o) => K.loose.add(DUST, x, y, z, vx, vy, 0, size, life, { grow: 2.3, drag: 1.9, g: .3, alpha: .55, spin: rnd(-.6, .6), ...o });
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = shadow; scene.add(o); return o; }, many = (n, dt) => flow.many(n, dt);

  function ready() {
    if (K) return; K = { heapAt: 0 }; K.loose = new Loose(scene, small ? 560 : 1500); const R = dice(77);
    // ---- heaps: a mound, and one that is hollow in the middle. Their feet dip under the floor here and there, so the outline is never a circle
    const lump = f => { const g = new THREE.RingGeometry(.001, 1.1, 40, 11).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), w = Math.atan2(z, x + 1e-5), n = .55 * Math.sin(w * 3 + r * 5) * Math.cos(w * 5 - r * 3) + .45 * Math.sin(x * 9 + z * 4) * Math.cos(z * 8 - x * 3); a.setXYZ(i, x, f(r) * (1 + .22 * n) + .05 * n * Math.min(1, r * 3) - .07 * r, z); g.attributes.uv.setXY(i, x, z); } g.computeVertexNormals(); return g; };
    const heapM = sandMat('heap', { place: 'vW.xz*vec2(1.,1.2)+vO.y*.5', frag: 'h+=.22*vO.y-.10;' }); K.domeG = lump(r => Math.max(0, 1 - r * r) ** 1.4); K.holeG = lump(r => Math.exp(-(((r - .62) / .24) ** 2)) * 1.0); K.heaps = times(12, () => mesh(K.domeG, heapM));
    // ---- the hands: open, palm to the right, thumb to the camera
    const H = heapOf(), F = [[-.54, .86, -.20], [-.18, 1.04, -.05], [.18, 1.0, .08], [.53, .84, .22]]; H.put(block(.56, 1.3, .74, R), at(-.02, .10, 0)); H.put(block(.44, .50, .98, R), at(0, .74, 0)); H.put(block(.46, .86, 1.36, R), at(0, 1.22, 0)); H.put(block(.24, .46, .56, R), at(.20, 1.02, .34)); H.put(block(.22, .36, 1.10, R), at(.18, 1.44, 0));
    for (const [z, l, f] of F) { let y = 1.62, Z = z, c = 0; for (const [h, w, b] of [[.50, .31, 0], [.42, .28, -.16], [.32, .25, -.36]]) { const L = h * l; y += Math.cos(f) * L / 2; Z += Math.sin(f) * L / 2; c += -Math.sin(b) * L / 2; H.put(block(w, L * 1.06, w * .98, R), at(.02 + c, y, Z, f, 0, b)); y += Math.cos(f) * (L / 2 + .015); Z += Math.sin(f) * (L / 2 + .015); c += -Math.sin(b) * L / 2; } }
    H.put(block(.32, .52, .32, R), at(.10, 1.00, .84, .95, 0, -.12)); H.put(block(.28, .42, .28, R), at(.17, 1.28, 1.14, .62, 0, -.2)); H.put(block(.24, .30, .24, R), at(.24, 1.56, 1.29, .28, 0, -.3));
    const handG = H.done(); K.hands = times(2, () => { const gone = { value: 0 }, m = sandMat('hand', { place: 'vO.zy*.9+vO.x*vec2(.8,.6)', uniforms: { uGone: gone }, flatShading: true, bump: 'H*=.42;', frag: 'h=.66+(h-.60)*.62+.07*(vO.y-1.4);float q=texture2D(uN,t*.8).y*.7+texture2D(uN,t*3.).x*.3;al=q+.02<uGone*1.15?0.:1.;h+=.35*smoothstep(uGone*1.15+.16,uGone*1.15,q)*step(.01,uGone);' }); return { gone, L: mesh(handG, m), R: mesh(handG, m), mark: circle(), q: null }; });
    // ---- the ridge he pushes up when he digs
    K.moles = times(2, () => { const s = new Skin(scene, 46, 13, sandMat('ridge', { side: THREE.DoubleSide, place: 'vW.xz*1.1', bump: 'H+=texture2D(uN,t*1.2).z*.08;', frag: 'h=h*.8+.22+.30*vO.y-.34*(1.-vF.x)-.16*(1.-smoothstep(0.,.10,vO.y));' }), { order: 0 }); s.mesh.castShadow = s.mesh.receiveShadow = true; return { s, q: null, path: [], k: 0 }; });
    // ---- the tornado: three thin skins of streaks, one inside the other, and stones that go round in it
    const wind = seed => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uTime, uK: { value: new THREE.Vector4(1, seed, 1, 0) } }, vertexShader: 'attribute vec3 aF;varying vec3 vN,vP,vF;varying vec2 vU;void main(){vF=aF;vU=uv;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec3 vN,vP,vF;varying vec2 vU;uniform sampler2D uN;uniform float uTime;uniform vec4 uK;${SAND}void main(){float u=vU.x,v=vU.y,t=uTime*uK.z,s=uK.y;vec3 e=normalize(-vP),n=normalize(vN);float f=abs(dot(n,e));
float a=texture2D(uN,vec2(v+t*.62-u*.55+s,u*1.05+s*.7)).x,b=texture2D(uN,vec2(v*3.+t*1.5-u*1.5,u*3.1-t*.12+s)).y,c=texture2D(uN,vec2(v*7.+t*2.9-u*2.6,u*9.+s)).z,d=a*.52+b*.34+c*.14;
float cov=smoothstep(.33,.62,d)*.80+smoothstep(.56,.70,c)*.22*smoothstep(.35,.6,d)+.10;cov*=mix(1.35,.86,f)*smoothstep(0.,.05,u)*(1.-smoothstep(.72,1.,u))*uK.x*vF.y;
vec3 L=normalize(vec3(-.35,.7,.6));if(dot(n,e)<0.)n=-n;vec3 C=sand(.22+.98*smoothstep(.28,.74,d))*(.66+.52*max(0.,dot(n,L)));if(cov<.004)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,cov);}` });
    K.dusts = times(2, () => ({ skins: times(small ? 2 : 3, i => new Skin(scene, 26, small ? 17 : 25, wind(.17 + i * .31), { round: true, order: 3 + i * .1 })), q: null, x: 0, k: 0, spine: times(26, () => V()), turn: 0 }));
    K.chips = new THREE.InstancedMesh(ASSETS.geos.rub0, sandMat('chip', { place: 'vO.xy*3.+vO.z' }), small ? 24 : 56); K.chips.frustumCulled = false; K.chips.castShadow = true; K.chips.count = 0; scene.add(K.chips); K.orbit = times(K.chips.instanceMatrix.count, i => ({ a: rnd(0, TAU), h: rnd(), v: rnd(.12, .34), r: rnd(.86, 1.25), s: rnd(.30, .95), w: i % 2 }));
    // ---- the pit: a flat round that is painted as a funnel, with a rim that really sticks out
    const disc = new THREE.RingGeometry(.001, 1.16, 72, 16).rotateX(-Math.PI / 2), RZ = .86; K.pits = times(2, () => { const uP = { value: new THREE.Vector4() }, spin = 'float r=length(t)/uP.y,a=atan(t.y,t.x+1e-5);', m = mesh(disc, sandMat('pit', { place: `vO.xz*uP.y`, uniforms: { uP }, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, vert: 'float vr=length(position.xz),va=atan(position.z,position.x+1e-5),vn=sin(va*5.+1.)*.5+sin(va*9.-2.)*.3+sin(va*14.)*.2;transformed.y=(.02+.24*exp(-pow((vr-.95)/.095,2.))*(.75+.35*vn)*uP.z-max(0.,vr-1.04-.03*vn)*2.6);',
      bump: `${spin}H*=.8;H+=.42*uP.y*r*r*.5+.055*sin(r*24.+a*3.+uTime*3.4)*smoothstep(.10,.34,r)*(1.-smoothstep(.80,.95,r));`, frag: `if(abs(vW.x)>${(E + .02).toFixed(2)})discard;if(vW.z>${(STAGE.front - .06).toFixed(2)}||vW.y<-.02)discard;${spin}float w=sin(r*24.+a*3.+uTime*3.4),l=log(max(r,.02)),q=textureLod(uN,vec2(a/${TAU}*3.+l*.6,l*.9+uTime*.22),1.).x,q2=textureLod(uN,vec2(a/${TAU}*9.+l*1.4,l*2.4+uTime*.5),.5).y;h=mix(.66+.50*(q-.5)+.38*(q2-.5)+.15*w,h+.10,smoothstep(.84,.98,r));h-=.78*pow(clamp(1.-r,0.,1.),1.5);h=mix(-.05,h,smoothstep(.015,.17,r));` })); return { m, uP, q: null, grit: 0, RZ }; });
    // ---- the worm
    buildWorm(R); K.wrap = { worm: null, open: 0, off: .3 }; K.mark = circle(); K.old = [];
  }

  // ---------- small things ----------
  /** Sand thrown about. dir: which way (0 = right). */
  function spray(x, y, n, speed = 5, o = {}) {
    if (!K) return; const k = (small ? .5 : 1) * flow.amount, wide = o.wide ?? .15, tall = o.tall ?? .1, way = () => o.dir === undefined ? rnd(.2, 2.94) : o.dir + rnd(-1, 1) * (o.spread ?? .7);
    for (let i = Math.round(n * 1.5 * k); i--;) { const a = way(), s = speed * rnd(.2, 1.2); grain(x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, rnd(-.3, .45), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .6), rnd(-.5, .6) * s * .5, Math.random() < .86 ? rnd(.010, .022) : rnd(.026, .042), rnd(.5, 1.3)); }
    for (let i = Math.ceil(n * .20 * k); i--;) { const a = way(), s = speed * rnd(.35, .95); sheet(x + rnd(-1, 1) * wide * .7, y + rnd(-1, 1) * tall * .7, rnd(-.2, .35), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .6), 0, rnd(.09, .20), rnd(.28, .6)); }
    for (let i = Math.ceil(n * .07 * k); i--;) { const a = way(), s = speed * rnd(.1, .4); dust(x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, rnd(-.2, .2), Math.cos(a) * s, Math.sin(a) * s + .4, rnd(.22, .42), rnd(.5, 1.0)); }
  }
  /** Soft dust. up: how fast it rises. */
  function cloud(x, y, n, size = 1, up = 1.4) { if (!K) return; for (let i = Math.ceil(n * (small ? .6 : 1)); i--;) dust(x + rnd(-.5, .5) * size, y + rnd(-.1, .4) * size, rnd(-.4, .4), rnd(-1.6, 1.6) * size, up * rnd(.3, 1.1), size * rnd(.38, .75), rnd(.7, 1.5), { alpha: .6 }); }
  /** The floor bursts open: a column of sand, and a heap with a hole in it that stays for a while. */
  function burst(x, k = 1) {
    if (!K) return; const m = small ? .5 : 1; for (let i = Math.round(150 * k * m); i--;) { const a = rnd(.55, 2.6), s = rnd(3, 12) * k; grain(x + rnd(-.9, .9), rnd(0, .3), rnd(-.8, .8), Math.cos(a) * s, Math.sin(a) * s, rnd(-2.5, 3), rnd(.012, .036), rnd(.7, 1.7)); }
    for (let i = Math.round(38 * k * m); i--;) { const a = rnd(.75, 2.4), s = rnd(4, 10.5) * k; sheet(x + rnd(-.8, .8), rnd(0, .3), rnd(-.6, .7), Math.cos(a) * s, Math.sin(a) * s, 0, rnd(.16, .34), rnd(.45, .95), { g: 11 }); } for (let i = Math.round(18 * k); i--;) dust(x + rnd(-1, 1), rnd(0, .8), rnd(-.6, .6), rnd(-3, 3) * k, rnd(.6, 5) * k, rnd(.55, 1.0), rnd(1, 2), { alpha: .62 });
    if (Math.abs(x) < E) K.old.push({ x, k, t: 0 }); if (K.old.length > 5) K.old.shift();
  }
  /** Asks for a heap here, for this picture. */
  function heap(x, z, w, h, hole = false, turn = 0) { const m = K.heaps[K.heapAt++]; if (!m || h < .015) return; m.visible = true; m.geometry = hole ? K.holeG : K.domeG; m.position.set(x, ground(x, z) + .004, z); m.scale.set(w, h, w * .86); m.rotation.y = turn || x * 2.7; }
  /** The red circle on the floor. k: how full it is. */
  function warn(C, x, r, k, pulse) { C.g.visible = true; C.g.position.set(x, .024, 0); C.g.scale.set(r, 1, r); C.fill.scale.setScalar(Math.max(.01, k)); C.rim.material.opacity = .65 + .35 * Math.sin(pulse); C.fill.material.opacity = .16 + .26 * k; }

  // ---------- Sand Clap ----------
  function drawHands(w, dt) {
    const a = ABILITIES.sandclap; K.hands.forEach((D, i) => {
      const q = w.hands.find(q => q.by === i); D.L.visible = D.R.visible = D.mark.g.visible = false; if (!q) { D.q = null; return; }
      if (!q.up) { warn(D.mark, q.x, a.r, Math.min(1, q.t / (a.lock - a.mark)), q.t * .6); for (const s of [-1, 1]) { if (Math.random() < dt * 40) grain(q.x + s * a.wide + rnd(-.4, .4), .03, rnd(-.4, .5), rnd(-.5, .5), rnd(.8, 2.6), 0); heap(q.x + s * a.wide, 0, .75, .16 * Math.min(1, q.t / 10)); } return; }
      const up = q.up, shut = a.at - a.lock, hit = q.done, gone = hit ? ease((hit - 11) / 27) : q.off ? ease(q.off / 20) : 0, rise = back(up / 9, 1.1), wind = ease((up - 4) / 6) * (1 - ease((up - 10) / 3)), close = hit ? 1 : clamp((up - 10) / (shut - 9), 0, 1) ** 2, far = mix(a.wide + .42 * wind, .40, close), shake = hit && hit < 12 ? .035 * (1 - hit / 12) : 0;
      D.gone.value = gone; for (const s of [-1, 1]) {
        const m = s < 0 ? D.L : D.R, x = q.x + s * far; m.visible = gone < .99; m.position.set(x + rnd(-shake, shake), -3.3 * (1 - rise) - .9 * gone + rnd(-shake, shake), .05); m.scale.set(-s, 1 - .15 * gone, 1); m.rotation.set(0, s * mix(1.02, .62, close), -s * mix(-.16 * rise - .20 * wind, hit ? .02 : .10, close));
        const top = 2.6 * rise, h = up < 10 ? 2.6 : 1; for (let n = many((up < 12 ? 2.4 : hit && hit < 26 ? 2.8 : .8) * (1 - gone * .5), dt); n--;) { const y = rnd(.3, Math.max(.4, top)); grain(x + rnd(-.35, .35), y, rnd(-.6, .7), s * rnd(-.2, 1.2) + (close > 0 && !hit ? -s * 3 : 0), rnd(-1.5, .6) * h * .4, rnd(-.3, .5)); } for (let n = many(up < 12 ? .55 : hit && hit < 30 ? .6 : .2, dt); n--;) sheet(x + rnd(-.3, .3), rnd(.4, 1) * top, rnd(.1, .6), rnd(-.2, .2), rnd(-2.2, -.6), 0, rnd(.12, .22), rnd(.35, .6), { g: 9 }); if (Math.random() < dt * (up < 12 || gone > 0 ? 16 : 4)) dust(x + rnd(-.5, .5), rnd(.1, .7), .2, s * rnd(0, 1), rnd(.2, .9), rnd(.35, .6), rnd(.6, 1.1));
        heap(x + s * .1, 0, 1.0 + .25 * gone, (.30 + .30 * ease((hit - 8) / 20)) * Math.min(1, up / 6) * (1 - ease((gone - .75) * 4)));
      }
    });
  }

  // ---------- Burrow ----------
  function drawMoles(w, dt) {
    K.moles.forEach((D, i) => {
      const q = w.moles.find(q => q.by === i); if (!q) { D.s.hide(); D.q = null; return; } if (D.q !== q) { D.q = q; D.path = [q.x]; } const path = D.path; if (Math.abs(path[0] - q.x) > .04) path.unshift(q.x); if (path.length > 150) path.pop();
      const { n, m } = D.s, swell = q.ph === 1 ? ease(q.n / 10) : 0, fall = q.ph >= 2 ? ease((q.ph === 2 ? q.n * .4 : 6 + q.n) / 34) : 0, start = Math.min(1, q.t / 7), top = (.52 + .50 * swell) * start * (q.ph >= 2 ? .4 : 1), fade = q.ph === 3 ? 1 - ease((q.n - 8) / 30) : 1, jit = q.ph === 1 ? .03 : .012; let seg = 0, had = 0;
      for (let r = 0; r < n; r++) {
        const s = r / (n - 1) * 5.0 - .75; let x = q.x - q.dir * s, end = 1; if (s > 0) { while (seg < path.length - 2 && had + Math.abs(path[seg] - path[seg + 1]) < s) { had += Math.abs(path[seg] - path[seg + 1]); seg++; } const a = path[seg], b = path[Math.min(path.length - 1, seg + 1)], L = Math.abs(a - b), k = L > 1e-4 ? clamp((s - had) / L, 0, 1) : 1; x = a + (b - a) * k; const over = seg >= path.length - 2 ? s - had - L : 0; end = clamp(1 - over / .5, 0, 1); if (over > 0) x -= q.dir * Math.min(over, .5); }
        const head = Math.exp(-((s / (.62 + .2 * swell)) ** 2)) * top, ridge = .26 * start * clamp((s + .1) / .5, 0, 1) * clamp((4.25 - s) / 2.6, 0, 1) * end * fade, wide = .50 + .42 * Math.exp(-((s / .8) ** 2)) + .10 * Math.sin(x * 5.3) + .16 * swell;
        for (let c = 0; c < m; c++) { const v = c / (m - 1) * 2 - 1, z = v * wide * 1.25, bell = Math.max(0, 1 - v * v) ** 1.3, crack = 1 - .42 * Math.exp(-((v / .16) ** 2)) * (s > .35 ? 1 : 0), rough = .5 + .5 * Math.sin(x * 11.3 + v * 7) * Math.cos(x * 6.1 - v * 11), y = (head + ridge * crack) * bell * (.80 + .40 * rough) - .05 * Math.abs(v) ** 3 - (1 - end) * .06; D.s.put(r, c, x + rnd(-jit, jit) * bell, ground(clamp(x, -E, E), z) + y + .006, z); D.s.look(r, c, crack, 1, 0); }
      } D.s.done();
      if (q.ph === 0) { const v = Math.max(.3, q.v / .18); for (let c = many(2.6 * v, dt); c--;) grain(q.x + q.dir * rnd(-.1, .45), rnd(.15, .5) * top * 1.8, rnd(-.5, .7), -q.dir * rnd(-1.5, 4) * v, rnd(1.2, 4.2), rnd(-1.4, 1.8)); for (let c = many(.7 * v, dt); c--;) sheet(q.x + q.dir * .2, .25, rnd(0, .5), -q.dir * rnd(1, 4), rnd(1.4, 3), 0, rnd(.10, .18), rnd(.25, .45)); if (Math.random() < dt * 22) dust(q.x - q.dir * rnd(.2, .9), rnd(.1, .3), .2, -q.dir * rnd(.3, 1.6), rnd(.3, .9), rnd(.30, .52), rnd(.5, .9)); }
      if (q.ph === 1) for (let c = many(4, dt); c--;) grain(q.x + rnd(-.7, .7), rnd(.1, .7), rnd(-.4, .7), rnd(-1.4, 1.4), rnd(1, 4.4), rnd(-.8, 1)); if (q.ph >= 2) heap(q.x, 0, 1.05, .46 * (1 - fall), true);
    });
  }

  // ---------- Sand Tornado ----------
  const HIGH = 3.7, flare = u => .24 + .34 * u + .92 * u ** 2.3;
  function drawDusts(w, dt) {
    let n = 0; K.dusts.forEach((D, i) => {
      const q = w.dusts.find(q => q.by === i && (q.hold || !q.done)) || w.dusts.find(q => q.by === i); if (q) { if (D.q !== q) { D.q = q; D.x = q.x; D.k = 0; } D.x += (q.x - D.x) * Math.min(1, dt * 22); D.k += (q.k - D.k) * Math.min(1, dt * 14); D.fast = q.hold ? 1.5 : 1; } else { D.k *= Math.exp(-8 * dt); D.q = null; } const k = D.k; if (k < .03) { D.skins.forEach(s => s.hide()); return; }
      const lean = clamp((D.x - (D.was ?? D.x)) / Math.max(dt, .004), -5, 5); D.was = D.x; D.lean = (D.lean || 0) + (lean - (D.lean || 0)) * Math.min(1, dt * 4); D.turn += dt * 7.5 * (D.fast || 1); const H = HIGH * (.35 + .65 * k); D.spine.forEach((p, r) => { const u = r / 25; p.set(D.x - D.lean * .11 * u * u * H + (.16 * Math.sin(clock * 4.1 - u * 4.2) + .07 * Math.sin(clock * 7.3 - u * 8)) * u, .02 + H * u, .14 * Math.sin(clock * 3.4 - u * 3.6) * u); });
      D.skins.forEach((S, l) => { const wide = [1, .66, 1.28][l] * (.55 + .45 * k); S.mesh.material.uniforms.uK.value.set([.95, 1.0, .55][l] * Math.min(1, k * 1.2), .17 + l * .31, [1.35, 1.9, .95][l] * (D.fast || 1), 0); const { n: N, m } = S; for (let r = 0; r < N; r++) { const u = r / (N - 1), p = D.spine[r], R = flare(u) * wide; for (let c = 0; c < m; c++) { const a = c % (m - 1) / (m - 1) * TAU, b = R * (1 + .07 * Math.sin(a * 3 + u * 9 - clock * 11) + .05 * Math.sin(a * 2 - clock * 6)); S.put(r, c, p.x + Math.cos(a) * b, p.y + .05 * Math.sin(a * 2 + clock * 9) * u, p.z + Math.sin(a) * b * .92); S.look(r, c, 0, 1); S.uv(r, c, u, c / (m - 1)); } } S.done(); });
      K.orbit.forEach((o, j) => { if (o.w !== i && w.dusts.length > 1 || n >= K.orbit.length) return; o.h += o.v * dt * (D.fast || 1); if (o.h > 1) { o.h = 0; o.a = rnd(0, TAU); } const u = o.h, p = D.spine[Math.floor(u * 25)], a = o.a + D.turn * (1.25 - .5 * u), R = flare(u) * o.r * (.55 + .45 * k); O.position.set(p.x + Math.cos(a) * R, p.y + .05, p.z + Math.sin(a) * R); O.rotation.set(a * 1.3, a * 2.1 + j, j); O.scale.setScalar(o.s * Math.min(1, k * 1.2) * Math.min(1, u * 8, (1 - u) * 5)); O.updateMatrix(); K.chips.setMatrixAt(n++, O.matrix); });
      for (let c = many(4.2 * k, dt); c--;) { const u = Math.random() ** 1.3, a = rnd(0, TAU), R = flare(u) * rnd(.9, 1.25), p = D.spine[Math.floor(u * 25)], v = 4.4 + 2 * u; grain(p.x + Math.cos(a) * R, p.y, Math.sin(a) * R, -Math.sin(a) * v + Math.cos(a) * -1.4, rnd(.2, 2.4), Math.cos(a) * v - Math.sin(a) * 1.4, rnd(.010, .026), rnd(.25, .6), { g: 1.5 }); } for (let c = many(.9 * k, dt); c--;) { const a = rnd(0, TAU), R = rnd(.4, 1.1); sheet(D.x + Math.cos(a) * R, rnd(.05, .3), Math.sin(a) * R, -Math.sin(a) * 4, rnd(.2, 1.1), 0, rnd(.12, .22), rnd(.25, .5), { g: 0 }); } if (Math.random() < dt * 30 * k) { const a = rnd(0, TAU); dust(D.x + Math.cos(a) * .7, rnd(.05, .3), Math.sin(a) * .5, -Math.sin(a) * 2.4, rnd(.1, .6), rnd(.40, .70), rnd(.5, .95), { alpha: .5 }); } heap(D.x, 0, 1.0 * k, .15 * k, true, D.turn * .3);
    }); K.chips.count = n; K.chips.visible = n > 0; K.chips.instanceMatrix.needsUpdate = true;
  }

  // ---------- Quicksand ----------
  function drawPits(w, dt) {
    const Q = ABILITIES.quicksand; K.pits.forEach((D, i) => {
      const L = w.pits.filter(q => q.by === i), q = L[L.length - 1]; D.m.visible = !!q && q.k > .02; if (!D.m.visible) return; const k = q.k, open = q.t < Q.open ? out3(q.t / Q.open) : 1, R = Q.r * (.25 + .75 * open) * (q.t > Q.open ? .82 + .18 * k : 1); D.m.position.set(q.x, ground(q.x) - .16 * (1 - Math.min(1, k * 1.6)), 0); D.m.scale.set(R, 1, R * D.RZ); D.uP.value.set(0, R, k, 0);
      for (let c = many(1.3 * k, dt); c--;) { const a = rnd(0, TAU), r = R * rnd(.55, 1), v = rnd(.8, 1.6); const p = grain(q.x + Math.cos(a) * r, .05, Math.sin(a) * r * .9, -Math.cos(a) * v - Math.sin(a) * v * .8, rnd(.2, .9), -Math.sin(a) * v + Math.cos(a) * v * .8, rnd(.012, .026), rnd(.4, .8)); p.x = clamp(p.x, -E, E); }
      const foe = w.f[1 - i]; if (q.in || q.got) { const deep = q.got ? 1 : foe.sunk; if (Math.random() < dt * (18 + 20 * deep)) sheet(foe.x + rnd(-.5, .5), .06, rnd(.1, .5), rnd(-1.2, 1.2), rnd(.6, 1.9), 0, rnd(.08, .16), rnd(.25, .45)); for (let c = many(1.4 + deep * 1.6, dt); c--;) { const a = rnd(0, TAU); grain(foe.x + Math.cos(a) * .55, .05, Math.sin(a) * .5, Math.cos(a) * rnd(.2, 1.4), rnd(.6, 2.2), Math.sin(a) * rnd(.2, 1.2)); } heap(foe.x, .05, .78 + .12 * Math.sin(clock * 6), .12 + .14 * deep, true, clock * .7); if (q.got && Math.random() < dt * 24) dust(q.x + rnd(-.4, .4), .1, .2, rnd(-.4, .4), rnd(.3, 1), rnd(.3, .5), .7); }
    });
  }

  // ---------- the sandworm ----------
  const LONG = 10.5, WIDE = .94, RING = .50;
  function buildWorm(R) {
    const n = small ? 72 : 118, m = small ? 15 : 23; K.body = new Skin(scene, n, m, sandMat('worm', { flown: true, side: THREE.DoubleSide, place: 'vec2(vT.x,vT.y*5.6)', bump: `float seam=abs(fract(t.y/5.6*9.+floor(t.x/${RING.toFixed(2)})*.5)-.5);H-=.055*smoothstep(.46,.50,seam);H+=.03*texture2D(uN,vec2(t.x*.5,t.y*2.)).z;`,
      frag: `float seam=abs(fract(vT.y*9.+floor(vT.x/${RING.toFixed(2)})*.5)-.5),ph=fract(vT.x/${RING.toFixed(2)});h=h*.80-.03+.24*vF.x;h-=.42*smoothstep(.17,.0,ph)+.22*smoothstep(.455,.50,seam)*(1.-vF.z);h=mix(h,h*.75+.34,vF.z*.8);h+=.16*smoothstep(.55,.95,ph);` }), { round: true, order: 0 }); K.body.mesh.castShadow = K.body.mesh.receiveShadow = true; K.spine = times(n, () => V()); K.way = times(n, () => V()); K.trail = times(170, () => [0, 0, 0, 0]);
    // the head: three petals around a throat, with teeth in rows. It looks along +x, its back is up
    const g = K.head = new THREE.Group(), SK = ['#8f622a', '#b98338', '#d9a54e', '#efc774'].map(col), FL = ['#2a0709', '#5c1513', '#97302a', '#c65a48'].map(col), IV = ['#c9a96e', '#fff3d2'].map(col), tone = (L, u) => { const x = clamp(u, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return L[i].clone().lerp(L[i + 1], x - i); };
    const make = () => ({ P: [], C: [], U: [], I: [] }), geo = d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(d.C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.U, 2)); g.setIndex(d.I); g.computeVertexNormals(); return g; };
    const tooth = (d, p, dir, len, w) => { const o = d.P.length / 3, N = 6, X = V().crossVectors(dir, Math.abs(dir.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), Y = V().crossVectors(dir, X); for (let r = 0; r < 3; r++) for (let j = 0; j < N; j++) { const a = j / N * TAU, u = r / 2, s = w * (1 - u) ** .8 * (r === 2 ? 0 : 1), q = p.clone().addScaledVector(dir, len * u - .03).addScaledVector(X, Math.cos(a) * s).addScaledVector(Y, Math.sin(a) * s); d.P.push(q.x, q.y, q.z); const c = tone(IV, u * 1.3); d.C.push(c.r, c.g, c.b); d.U.push(j * .1, u * .3); if (r < 2) { const A = o + r * N + j, B = o + r * N + (j + 1) % N; d.I.push(A, A + N, B, B, A + N, B + N); } } };
    const petal = make(), nu = 13, nv = 11, W2 = 2 * nv, form = (u, v, inn) => { const b = u * 1.50, th = inn * (.15 - .07 * u), r = WIDE * (Math.cos(b) ** .72) * (1.02 + .10 * Math.sin(u * 3.1)) - th, f = v * 1.02 * (1 - .30 * u ** 2.2) * (inn ? .985 : 1); return V(1.95 * Math.sin(b) ** 1.05 - th * u * .9, r * Math.cos(f) - WIDE, r * Math.sin(f)); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < W2; j++) { const u = i / (nu - 1), inn = j >= nv ? 1 : 0, v = (inn ? W2 - 1 - j : j) / (nv - 1) * 2 - 1, ridge = inn ? 0 : .035 * Math.sin(u * 19) * (1 - u), p = form(u, v, inn); p.y += ridge; petal.P.push(p.x, p.y, p.z); const rim = Math.abs(v) ** 6, c = inn ? tone(FL, .62 - .25 * u + .14 * Math.sin(u * 24) + .25 * rim) : tone(SK, .30 + .45 * (1 - u) + .16 * Math.sin(u * 19) - .28 * rim); petal.C.push(c.r, c.g, c.b); petal.U.push(u * 1.7, v * .9 + inn * 2.3); if (i < nu - 1) { const A = i * W2 + j, B = i * W2 + (j + 1) % W2; petal.I.push(A, B, A + W2, B, B + W2, A + W2); } }
    for (const [u, c, len] of [[.13, 7, .26], [.30, 6, .30], [.48, 5, .28], [.65, 4, .24], [.80, 2, .20]]) for (let j = 0; j < c; j++) { const v = (j + .5) / c * 1.72 - .86, p = form(u, v, 1), q = V(-.55, -Math.cos(v), -Math.sin(v)).normalize(); tooth(petal, p, q, len * (.85 + .3 * R()), .052); }
    const headM = sandMat('head', { paint: true, bump: 'H*=.6;', side: THREE.DoubleSide, roughness: .8, place: 'vT*1.6' }), pg = geo(petal); K.petals = times(3, k => { const a = new THREE.Group(), h = new THREE.Group(), p = new THREE.Mesh(pg, headM); p.castShadow = p.receiveShadow = true; a.rotation.x = k * TAU / 3; h.position.y = WIDE; h.add(p); a.add(h); g.add(a); return h; });
    const throat = make(), nt = 9, mt = 25; for (let i = 0; i < nt; i++) for (let j = 0; j < mt; j++) { const u = i / (nt - 1), a = j / (mt - 1) * TAU, r = WIDE * mix(.98, .30, u ** .8) * (1 + .05 * Math.sin(u * 21)), c = tone(FL, .60 * (1 - u) ** 1.6 + .10 * Math.sin(u * 21) * (1 - u)); throat.P.push(.06 - 1.5 * u, Math.cos(a) * r, Math.sin(a) * r); throat.C.push(c.r, c.g, c.b); throat.U.push(u * 2, j / (mt - 1) * 4); if (i < nt - 1 && j < mt - 1) { const A = i * mt + j; throat.I.push(A, A + 1, A + mt, A + 1, A + mt + 1, A + mt); } }
    for (const [x, c, r] of [[-.12, 15, .86], [-.42, 12, .68]]) for (let j = 0; j < c; j++) { const a = (j + (c % 2) * .5) / c * TAU; tooth(throat, V(x, Math.cos(a) * r, Math.sin(a) * r), V(-.25, -Math.cos(a), -Math.sin(a)).normalize(), .26, .055); } const th = new THREE.Mesh(geo(throat), headM), lip = make(); for (let i = 0; i < 9; i++) for (let j = 0; j < 29; j++) { const b = i / 8 * TAU, a = j / 28 * TAU, r = WIDE * 1.0 + .13 * Math.cos(b), c = tone(SK, .34 + .22 * Math.cos(b)); lip.P.push(.02 + .13 * Math.sin(b), Math.cos(a) * r, Math.sin(a) * r); lip.C.push(c.r, c.g, c.b); lip.U.push(i * .06, j / 28 * 5); if (i < 8 && j < 28) { const A = i * 29 + j; lip.I.push(A, A + 29, A + 1, A + 1, A + 29, A + 30); } } const lm = new THREE.Mesh(geo(lip), headM); lm.castShadow = true; g.add(th, lm); g.visible = false; scene.add(g);
  }
  function drawWorm(w, dt, golems) {
    const q = w.worm, S = K.body, H = K.head, W = K.wrap, u = ULTS.sandworm; golems.forEach((g, i) => { if (g) { const want = q && q.by === i && q.hy > -1.2 && !q.over ? clamp((q.hy + 1) / 6, 0, 1) : 0; g.rise = (g.rise || 0) + (want - (g.rise || 0)) * Math.min(1, dt * 7); } });
    K.mark.g.visible = false; if (!q) { S.hide(); H.visible = false; W.worm = null; return; } if (W.worm !== q) { W.worm = q; W.open = .3; W.off = .3; W.last = q.t; } { const [x, y] = wormAt(q, q.t), [a, b] = wormAt(q, q.t - 1), far = Math.hypot(x - a, y - b) * Math.max(0, q.t - W.last) * .55; W.last = q.t; W.off += clamp((q.got === 1 ? 1.05 : .3) - W.off, -far, far); }      // never faster than it moves, or its head would slide backwards
    const waits = !q.legs.length || q.back; if (waits) { const m = q.back ? q.t - q.back : q.t, end = q.back ? u.again : u.burst, k = clamp(m / end, 0, 1); warn(K.mark, q.x, u.bite, k, q.t * (k > .5 ? .8 : .4)); heap(q.x, 0, .7 + .8 * k, .10 + .34 * k * k + .03 * Math.sin(q.t * 1.3)); for (let c = many(.8 + 4.5 * k * k, dt); c--;) grain(q.x + rnd(-1.1, 1.1), .06 + .2 * k, rnd(-.8, .9), rnd(-1, 1), rnd(.8, 2 + 4 * k), rnd(-.6, .8)); if (Math.random() < dt * (6 + 18 * k)) dust(q.x + rnd(-1, 1), .1, rnd(-.2, .5), rnd(-1, 1), rnd(.3, 1.2), rnd(.3, .6), rnd(.6, 1)); }
    // where its body has been: every part of it follows the head along the same way
    const T = K.trail; let L = 0, count = 0, top = -99; for (let i = 0; i < T.length; i++) { const t = q.t - i, [x, y] = wormAt(q, t), p = T[i]; if (i) L += Math.hypot(x - T[i - 1][0], y - T[i - 1][1]); let leg = q.legs[0]; for (const l of q.legs) if (l.t - 8 <= t) leg = l; p[0] = x; p[1] = y; p[2] = L; p[3] = leg ? (leg.b >= leg.a ? 1 : -1) : q.dir; count = i + 1; top = Math.max(top, y); if (L > LONG + W.off) break; }
    if (top < -WIDE - .4) { S.hide(); H.visible = false; return; }
    const { n, m } = S; let j = 0, side = T[0][3]; const cross = []; for (let i = 0; i < n; i++) { const s = i / (n - 1) * LONG + W.off; while (j < count - 2 && T[j + 1][2] < s) j++; const a = T[j], b = T[j + 1], k = b[2] - a[2] > 1e-5 ? clamp((s - a[2]) / (b[2] - a[2]), 0, 1) : 0, p = K.spine[i]; p.set(mix(a[0], b[0], k), mix(a[1], b[1], k), 0); if (a[2] + 1e-4 < s && j >= count - 2 && s > b[2]) p.y -= s - b[2]; K.way[i].z = a[3]; }
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1) * LONG, p = K.spine[i], a = K.spine[Math.max(0, i - 1)], b = K.spine[Math.min(n - 1, i + 1)]; v1.set(a.x - b.x, a.y - b.y, 0); if (v1.lengthSq() < 1e-8) v1.set(0, 1, 0); v1.normalize(); side += (K.way[i].z - side) * .25; const ph = s / RING % 1, thin = s > LONG * .55 ? Math.max(.06, 1 - ((s - LONG * .55) / (LONG * .45)) ** 1.7) : 1, R = WIDE * thin * (.90 + .15 * ph ** 1.6) * (1 - .10 * Math.exp(-(((s - .75) / .5) ** 2))) * (1 + .035 * Math.sin(s * 2.1 - clock * 9)); if (!i) W.tip = v1.clone();
      for (let c = 0; c < m; c++) { const f = c % (m - 1) / (m - 1) * TAU + (1 - side) * 1.5708, up = Math.cos(f), z = Math.sin(f), r = R * (1 + .02 * Math.sin(f * 9)); S.put(i, c, p.x - v1.y * up * r, p.y + v1.x * up * r, z * r); S.look(i, c, ph, 1, ease((-up * 1 - .25) / .6)); S.uv(i, c, s, c / (m - 1)); }
      if (i && a.y > .05 !== p.y > .05) cross.push(p.x); const lift = p.y > .3; if (lift && s < LONG * .85) { if (Math.random() < dt * (small ? 3 : 7)) grain(p.x + rnd(-.7, .7), p.y - rnd(.2, .8), rnd(-.4, .9), rnd(-.6, .6), rnd(-1, .5), rnd(-.2, .5)); if (Math.random() < dt * .9) sheet(p.x + rnd(-.5, .5), p.y - .6, rnd(.2, .8), rnd(-.3, .3), rnd(-2.4, -.6), 0, rnd(.12, .22), rnd(.4, .7), { g: 9 }); }
    } S.done();
    if (!cross.length && q.hy > -1 && q.hy < 1.6) cross.push(q.hx); for (const x of cross) { if (!K.old.some(o => Math.abs(o.x - x) < 1.2) && Math.abs(x) < E + .5) heap(x, 0, 1.7, .52, true); for (let c = many(3.2, dt); c--;) { const a = rnd(.4, 2.7), s = rnd(1.5, 5); grain(x + rnd(-1, 1), rnd(0, .3), rnd(-.9, 1), Math.cos(a) * s, Math.sin(a) * s, rnd(-1, 1.4), rnd(.012, .03)); } for (let c = many(.7, dt); c--;) sheet(x + rnd(-1, 1), .15, rnd(0, .9), rnd(-2.2, 2.2), rnd(1.5, 4), 0, rnd(.12, .24), rnd(.3, .6)); if (Math.random() < dt * 20) dust(x + rnd(-1.1, 1.1), .2, rnd(-.2, .6), rnd(-1.6, 1.6), rnd(.3, 1.5), rnd(.4, .75), rnd(.7, 1.2)); }
    // the head, and how wide its mouth is
    const l = q.legs[q.legs.length - 1], k = l ? clamp((q.t - l.t) / l.n, 0, 1) : 0, want = q.back ? .2 : q.got === 1 ? .50 + .22 * Math.sin(q.t * .45) : q.got === 2 ? .95 : q.got === 3 ? .22 : k < .06 ? .35 : k < .55 ? 1.05 : .8; W.open += (want - W.open) * Math.min(1, dt * (q.got === 1 ? 22 : 9)); const Y = v2.set(-W.tip.y, W.tip.x, 0).multiplyScalar(T[0][3]), Z = v3.crossVectors(W.tip, Y); H.visible = true; H.position.copy(K.spine[0]); H.quaternion.setFromRotationMatrix(M.makeBasis(W.tip, Y, Z)); K.petals.forEach((h, i) => { h.rotation.z = W.open * (.92 + .10 * Math.sin(clock * 5 + i * 2.1)); });
    if (q.hy > .4) flow.shine(q.hx, 2.2, WARM, .12);
  }

  function draw(w, dt, golems = []) {
    if (!K) { if (!w.f.some(f => f.id === 'sand')) return; ready(); } clock += dt; K.heapAt = 0;
    drawHands(w, dt); drawMoles(w, dt); drawDusts(w, dt); drawPits(w, dt); drawWorm(w, dt, golems); K.old = K.old.filter(o => (o.t += dt) < 2.6); for (const o of K.old) heap(o.x, 0, 1.75 * o.k * (.7 + .3 * out3(o.t * 5)), .62 * o.k * out3(o.t * 7) * (1 - ease((o.t - 1.4) / 1.2)), true);
    for (let i = K.heapAt; i < K.heaps.length; i++) K.heaps[i].visible = false; K.loose.tick(dt);
  }
  function reset() { if (!K) return; for (const p of K.loose.list) p.life = 0; K.loose.m.visible = false; K.heaps.forEach(m => { m.visible = false; }); K.hands.forEach(D => { D.L.visible = D.R.visible = D.mark.g.visible = false; }); K.moles.forEach(D => { D.s.hide(); D.q = null; }); K.dusts.forEach(D => { D.k = 0; D.q = null; D.skins.forEach(s => s.hide()); }); K.chips.count = 0; K.pits.forEach(D => { D.m.visible = false; }); K.body.hide(); K.head.visible = K.mark.g.visible = false; K.old.length = 0; }
  return { draw, reset, ready, spray, cloud, burst };
}
