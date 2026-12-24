// The Ice powers: icicles, the prison, the skates, the wall and the Blizzard. Rules in sim.js, numbers in data.js.
// All the ice is cut like crystal: flat sides, bright edges, and frost and cracks inside.
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { MIST, SNOW, GLINT, noise, soft } from './flow.js';
import { Skin, tube, windSkin } from './surface.js';
import { SHARED } from './golem.js';
import { floorAt, ground } from './stage.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, back = u => { u = clamp(u, 0, 1); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; }, many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), TAU = 6.28319, COLD = '#a8e6ff';
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// ---------- cutting the crystals ----------
/** Turns flat faces (lists of corners) into a mesh that knows how far every spot is from the nearest edge. */
function cut(faces) {
  const P = [], N = [], E = [], a = V(), b = V(), n = V(), m = V(), t = V();
  for (const f of faces) {
    m.set(0, 0, 0); f.forEach(p => m.add(p)); m.divideScalar(f.length); n.set(0, 0, 0); f.forEach((p, i) => { a.copy(p).sub(m); b.copy(f[(i + 1) % f.length]).sub(m); n.add(t.crossVectors(a, b)); }); n.normalize();
    f.forEach((p, i) => { const q = f[(i + 1) % f.length], len = a.copy(q).sub(p).length() || 1, h = t.crossVectors(a, b.copy(m).sub(p)).length() / len; for (const [v, e] of [[p, 0], [q, 0], [m, h]]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); E.push(e); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); return g;
}
/** Rings of corners, joined into sides. ends: a point, or null for a flat lid. */
function lathe(rings, top, bottom) {
  const F = [], n = rings[0].length; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]]); }
  const hi = rings.at(-1), lo = rings[0]; for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (top) F.push([hi[i], hi[k], top]); if (bottom) F.push([lo[k], lo[i], bottom]); } if (!top) F.push([...hi]); if (!bottom) F.push([...lo].reverse()); return F;
}
/** A crystal that stands on the floor: six sides, one of its shoulders higher than the others. 1 m tall, about .5 wide. */
function crystal(seed) { const R = dice(seed), n = 6, ring = (y, r, tilt = 0) => many2(n, i => { const a = (i + R() * .35) / n * TAU; return new THREE.Vector3(Math.cos(a) * r, y + Math.cos(a - seed) * tilt, -Math.sin(a) * r); }), base = ring(0, .25), wide = base.map(p => new THREE.Vector3(p.x * 1.08, .22 + R() * .1, p.z * 1.08)), up = base.map(p => new THREE.Vector3(p.x * .80, .70 + (p.x + p.z) * .45 + R() * .05, p.z * .80)); return cut(lathe([base, wide, up], new THREE.Vector3(.03, 1, -.02), null)); }
/** An icicle: it points along +x, 1 m long. */
function icicle(seed) { const R = dice(seed), n = 5, ring = (x, r) => many2(n, i => { const a = i / n * TAU + R() * .3; return new THREE.Vector3(x, Math.cos(a) * r * (.85 + R() * .3), Math.sin(a) * r * (.85 + R() * .3)); }); return cut(lathe([ring(-.34, .06), ring(-.16, .105), ring(.10, .078)], new THREE.Vector3(.66, 0, 0), new THREE.Vector3(-.5, 0, 0))); }
/** The block around someone who is frozen: rough, eight-sided, a little wider at the bottom. */
function slab() { const R = dice(77), n = 8, a0 = many2(n, i => (i + (R() - .5) * .5) / n * TAU), ring = (y, r, j, lift = 0) => a0.map((a, i) => new THREE.Vector3(Math.cos(a) * r * (1 + (R() - .5) * j), y + (R() - .5) * lift, -Math.sin(a) * r * .78 * (1 + (R() - .5) * j))); return cut(lathe([ring(-.04, .92, .1), ring(.50, .98, .14, .3), ring(1.40, 1.00, .14, .3), ring(2.02, .80, .16, .3)], new THREE.Vector3(.14, 2.50, .05), null)); }
function chipGeo() { const R = dice(31), v = [[1, 0, 0], [-.8, .1, .3], [0, .9, .1], [.1, -.8, -.2], [.1, .1, .8], [-.1, 0, -.9]].map(p => new THREE.Vector3(...p).multiplyScalar(.5 * (.7 + R() * .6))), T = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]; return cut(T.map(t => t.map(i => v[i]))); }

// ---------- what it looks like ----------
/** clear: how much you see through the middle of a side. side: which sides to draw. */
function iceMat({ clear = .12, side = THREE.FrontSide, solid = true, glow = 0 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: solid, side, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector4(0, 1, 0, glow) }, uClear: { value: clear } },
    vertexShader: `attribute float aE;varying vec3 vN,vP,vO,vI;varying float vE;void main(){vec3 p=position,n=normal;vO=position;vI=vec3(0.,0.,0.);float s=1.;
#ifdef USE_INSTANCING
mat3 m=mat3(instanceMatrix);vec3 q=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));p=(instanceMatrix*vec4(p,1.)).xyz;n=m*(n/max(q,vec3(1e-6)));s=sqrt((q.x+q.y+q.z)/3.);vO*=sqrt(q);vO+=instanceMatrix[3].xyz*.37;
#endif
#ifdef USE_INSTANCING_COLOR
vI=instanceColor;
#endif
vE=aE*s;vN=normalMatrix*n;vec4 w=viewMatrix*modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*w;}`,
    fragmentShader: `varying vec3 vN,vP,vO,vI;varying float vE;uniform sampler2D uN,uM;uniform float uTime,uClear;uniform vec4 uK;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 e=normalize(-vP);float nv=clamp(dot(n,e),0.,1.),f=pow(1.-nv,2.6);vec3 r=reflect(-e,n);float crack=max(uK.x,vI.r);
vec2 a=vec2(vO.x+vO.z*.7,vO.y)*.42,b=a+(e.xy-n.xy*.6)*.09;vec4 N1=texture2D(uN,a*1.1),N2=texture2D(uN,b*.8+.31);float big=texture2D(uM,b*.55).x;
float lam=clamp(dot(n,normalize(vec3(-.45,.75,.55)))*.5+.5,0.,1.),low=clamp(dot(n,normalize(vec3(.7,-.2,.4)))*.5+.5,0.,1.);
vec3 C=mix(vec3(.006,.075,.26),vec3(.045,.30,.66),smoothstep(.25,.80,lam*.85+(big-.5)*.5));C=mix(C,vec3(.24,.62,.92),smoothstep(.72,1.12,lam*.85+(N2.x-.5)*.6));C+=vec3(.02,.10,.18)*low*low;
float vein=pow(max(0.,1.-abs(N2.y-.5)*2.6),22.)*.42,frost=smoothstep(.66,.95,N1.z*.65+big*.45);C=mix(C,vec3(.55,.82,.96),clamp(vein+frost*.35,0.,.7));
float web=0.;if(crack>.01){vec2 q=a*1.9;float c1=abs(texture2D(uM,q).y-.5),c2=abs(texture2D(uM,q*1.7+.4).z-.5),c3=abs(texture2D(uN,a*.9+.2).w-.5);web=max(max(smoothstep(.030,.004,c1),smoothstep(.034,.004,c2)*step(.34,crack)),smoothstep(.035,.004,c3)*step(.67,crack));C=mix(C,vec3(1.05,1.18,1.25),web*.9);}
float edge=1.-smoothstep(.004,.022,vE),haze=1.-smoothstep(.0,.11,vE);C=mix(C,vec3(.72,.95,1.08),max(edge*.88,max(haze*.22,f*.34)));
float s=pow(max(0.,dot(r,normalize(vec3(-.45,.72,.52)))),44.)*1.9+pow(max(0.,dot(r,normalize(vec3(.62,.35,.64)))),24.)*.5;C+=s;C+=vec3(.25,.55,.75)*(uK.w+vI.b);
float al=clamp(1.-uClear*(1.-max(max(edge,f*.9),max(web,vein+frost*.3)))+s,0.,1.)*uK.y;if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** Frost that has crept over the floor: feathery at the rim, with bright needles in it. k: x how far it has grown (0 to 1), y alpha, z seed, w how white */
const FROST = `float grow(vec2 v,float seed){float a=atan(v.y,v.x)/6.28319;return 1.-length(v)+(texture2D(uM,vec2(a*2.+seed,seed*1.7)).x-.5)*.34+(texture2D(uN,vec2(a*3.,seed+.3)).y-.5)*.26;}
vec4 frost(vec2 v,vec2 w,vec4 k){float d=grow(v/max(k.x,.01),k.z);vec4 n=texture2D(uN,w*.21+k.z),m=texture2D(uN,w*.52-k.z);float g=abs(n.x-.5),h=abs(m.y-.5),needle=pow(max(0.,1.-g*4.6),6.)+pow(max(0.,1.-h*4.6),7.)*.7,in1=smoothstep(.0,.16,d),rim=smoothstep(.0,.05,d)*(1.-smoothstep(.06,.24,d));
vec3 C=mix(vec3(.05,.27,.56),vec3(.36,.70,.92),clamp(n.z*.8+needle*.4,0.,1.));C=mix(C,vec3(.80,1.0,1.10),clamp(needle*.7+rim*.8+k.w,0.,1.));return vec4(C,clamp(in1*(.30+.26*n.w+.5*needle)+rim*.5+k.w*in1*.5,0.,.94)*k.y);}`;
const EDGES = `if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;`;
function frostMat(many) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uF: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: `varying vec2 v;varying vec3 vW;varying vec4 vK;uniform vec4 uF;void main(){v=position.xz;vec4 w=vec4(position,1.);vK=uF;
#ifdef USE_INSTANCING
w=instanceMatrix*w;vK=vec4(instanceColor,0.);
#endif
w=modelMatrix*w;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 v;varying vec3 vW;varying vec4 vK;uniform sampler2D uN,uM;${FROST}
void main(){${EDGES}vec4 c=frost(v,vW.xz,vK);if(c.a<.01)discard;gl_FragColor=c;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

export function makeIce(scene, flow) {
  const { add, many, light, shine } = flow, O = new THREE.Object3D(), C = new THREE.Color(), H = V(), P = V(), X = new THREE.Vector3(1, 0, 0), D = V(), Q = new THREE.Quaternion(); let clock = 0;
  const each = (g, mat, n, order) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.renderOrder = order; m.setColorAt(0, C.setRGB(0, 0, 0)); m.count = 0; m.visible = false; scene.add(m); return { m, n: 0, max: n }; };
  /** Draws one more of something, this frame. a, b, c: what the shader should know about it. */
  const put = (L, a = 0, b = 0, c = 0) => { if (L.n >= L.max) return; O.updateMatrix(); L.m.setMatrixAt(L.n, O.matrix); L.m.setColorAt(L.n++, C.setRGB(a, b, c)); }, send = L => { L.m.count = L.n; L.m.visible = L.n > 0; if (L.n) { L.m.instanceMatrix.needsUpdate = L.m.instanceColor.needsUpdate = true; } L.n = 0; };
  const solid = iceMat({ clear: .10 }), cry = many2(3, i => each(crystal([5, 23, 71][i]), solid, 44, 2)), ici = each(icicle(9), iceMat({ clear: .04, glow: .10 }), 72, 2), chips = each(chipGeo(), solid, 150, 2), floor = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), track = each(floor, frostMat(true), 44, 1);
  const spike = (i, x, y, z, r, h, tilt = 0, lean = 0, turn = 0, crack = 0, glow = 0) => { if (h < .02) return; O.position.set(x, y, z); O.rotation.set(lean, turn, tilt); O.scale.set(r / .25, h, r / .25); put(cry[i % 3], crack, 0, glow); };

  // ---------- small stuff ----------
  const snow = (x, y, z, vx, vy, vz, size, life, o = {}) => add(SNOW, x, y, z, vx, vy, vz, size, life, { drag: 1.2, g: 1.2, turb: 3, heat: rnd(.2, 1), ...o });
  const glint = (x, y, z = .3, size = .16, life = .4, vx = 0, vy = 0) => add(GLINT, x, y, z, vx, vy, 0, size * rnd(.6, 1.3), life * rnd(.7, 1.3), { alpha: .9 });
  const mist = (x, y, z, vx, vy, size, life, alpha = .45) => add(MIST, x, y, z, vx, vy, 0, size, life, { grow: 2.1, drag: 1.7, alpha });
  /** Snow and sparkles, thrown out of a spot. */
  function puff(x, y, n, speed = 4, o = {}) {
    const go = () => o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .8), w = o.wide ?? .15, t = o.tall ?? .15, k = o.size ?? 1;
    for (let i = Math.round(n * 1.4 * flow.amount); i--;) { const a = go(), s = speed * rnd(.2, 1.2); snow(x + rnd(-1, 1) * w, y + rnd(-1, 1) * t, rnd(-.4, .5), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .6), rnd(-.5, .6) * s, k * rnd(.018, .05), rnd(.35, .95), { stretch: .10, g: 5, floor: 1 }); }
    for (let i = Math.ceil(n * .28 * flow.amount); i--;) glint(x + rnd(-1, 1) * (w + .3), y + rnd(-1, 1) * (t + .3), rnd(.1, .6), .15 * k, .4, rnd(-1, 1), rnd(-.5, 1)); for (let i = Math.ceil(n * .14 * flow.amount); i--;) { const a = go(), s = speed * rnd(.1, .35); mist(x + rnd(-1, 1) * w, y + rnd(-1, 1) * t, rnd(-.2, .3), Math.cos(a) * s, Math.sin(a) * s + .2, k * rnd(.28, .55), rnd(.5, 1)); }
  }
  const CH = many2(150, () => ({ life: 0, q: new THREE.Quaternion(), w: V() })); let cn = 0;
  /** Broken ice: it flies, bounces and comes to rest. long: how many of them are whole icicles. */
  function debris(x, y, n, speed = 5, o = {}) {
    for (let i = Math.round(n * Math.min(1, .4 + flow.amount * .6)); i--;) { const c = CH[cn = (cn + 1) % CH.length], a = o.dir === undefined ? rnd(.1, 3.04) : o.dir + rnd(-1, 1) * (o.spread ?? .8), s = speed * rnd(.3, 1.15), z = o.deep ?? .5; Object.assign(c, { x: x + rnd(-1, 1) * (o.wide ?? .2), y: y + rnd(-1, 1) * (o.tall ?? .2), z: rnd(-1, 1) * z, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.4, vz: rnd(-.6, .7) * s, size: (o.size ?? 1) * rnd(.07, .26), life: rnd(.8, 1.7) * (o.keep ?? 1), long: Math.random() < (o.long ?? .2) }); c.q.random(); c.w.set(rnd(-10, 10), rnd(-10, 10), rnd(-10, 10)); }
  }
  function drawChips(dt) {
    for (const c of CH) {
      if (c.life <= 0) continue; c.life -= dt; c.vy -= 15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const g = c.size * .4 + ground(c.x, c.z); if (c.y < g && c.y > g - .4 && floorAt(c.x, c.z)) { c.y = g; c.vy *= -.32; c.vx *= .68; c.vz *= .68; c.w.multiplyScalar(.55); }
      const s = c.w.length(); if (s > .05) c.q.premultiply(Q.setFromAxisAngle(D.copy(c.w).divideScalar(s), s * dt)); O.position.set(c.x, c.y, c.z); O.quaternion.copy(c.q); const k = c.size * Math.min(1, c.life * 4) * (c.long ? 2.6 : 1.5); O.scale.setScalar(k); put(c.long ? ici : chips);
    }
  }

  // ---------- icicles ----------
  const SN = 90, tails = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(-.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertexShader: 'varying vec2 v;varying float k;void main(){v=uv;k=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;varying float k;void main(){float y=abs(v.y-.5)*2.,w=mix(.10,1.,v.x*v.x),a=smoothstep(w,w*.25,y)*pow(v.x,1.5)*k,c=smoothstep(w*.45,0.,y);gl_FragColor=vec4(mix(vec3(.20,.62,1.),vec3(1.05,1.2,1.3),c)*a,a*.55);}' }), SN), TL = { m: tails, n: 0, max: SN }; tails.frustumCulled = false; tails.renderOrder = 5; tails.setColorAt(0, C.setRGB(0, 0, 0)); tails.count = 0; scene.add(tails);
  function flying(x, y, z, a, size, spin, tail = 0, glow = .1) { O.position.set(x, y, z); O.quaternion.setFromAxisAngle(D.set(0, 0, 1), a).multiply(Q.setFromAxisAngle(X, spin)); O.scale.set(size, size * 1.15, size * 1.15); put(ici, 0, 0, glow); if (tail > .05) { O.position.set(x - Math.cos(a) * size * .1, y - Math.sin(a) * size * .1, z); O.rotation.set(0, 0, a); O.scale.set(tail, size * .34, 1); put(TL, Math.min(1, tail)); } }
  function drawShards(w, dt) {
    w.shards.forEach((b, i) => { const a = Math.atan2(b.vy, b.vx), z = b.big ? ((b.n * 5) % 7 - 3) * .16 : (b.n % 2 ? .12 : -.08) * b.n; flying(b.x, b.y, z, a, b.big ? .92 : b.air ? .74 : .82, clock * 9 + i * 2, Math.min(1.5, b.t * .16)); for (let n = many(.45, dt); n--;) snow(b.x - Math.cos(a) * .3, b.y - Math.sin(a) * .3, z, b.vx * 14 + rnd(-.4, .4), b.vy * 14 + rnd(-.4, .4), 0, rnd(.012, .03), rnd(.25, .5), { g: 2 }); if (many(.10, dt)) glint(b.x, b.y, z + .1, .13, .3); });
    if (w.shards[0]) { const b = w.shards[w.shards.length >> 1]; light(b.x, b.y, .8, COLD, .5); shine(b.x, 1.5, COLD, .08); }
    w.f.forEach(f => {                              // they grow in the air in front of him, and then they are off
      if (f.state !== 'ability' || f.ab !== 'shards') return; const S = ABILITIES.shards, A = f.air ? S.air : S; if (f.t > A.at) return; const g = back((f.t - 2) / (A.at - 3));
      for (let n = 0; n < A.n; n++) { const u = n / (A.n - 1) - .5, an = A.aim + .06 + u * A.fan * (f.air ? 1 : 1.5), c = Math.cos(an), s = Math.sin(an), pull = -.22 * ease((f.t - A.at + 5) / 5), R = .95 + pull; flying(f.x + f.face * (f.air ? c * R : .20 + c * R), f.y + (f.air ? 1.1 : 1.3) + s * R + (f.air ? 0 : u * 1.1), n % 2 ? .22 : .05, Math.atan2(s, c * f.face), .8 * Math.max(.01, g), n * 1.3 + clock * 2, 0, .1 + .25 * (f.t / A.at)); }
      for (let n = many(2.2, dt); n--;) { const a = rnd(0, TAU), d = rnd(.5, 1); snow(f.x + f.face * .9 + Math.cos(a) * d, f.y + 1.3 + Math.sin(a) * d, rnd(-.2, .4), -Math.cos(a) * 3, -Math.sin(a) * 3, 0, rnd(.012, .03), .22, { drag: 0, g: 0 }); } light(f.x + f.face, f.y + 1.4, .8, COLD, .7);
    });
  }

  // ---------- frost on the floor, the prison, and whoever is stuck in it ----------
  const disc = many2(4, () => { const m = new THREE.Mesh(floor, frostMat()); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; scene.add(m); return m; }); let dn = 0;
  function sheet(x, r, deep, k, alpha, white = 0) { const m = disc[dn++]; if (!m) return; m.visible = true; m.position.set(x, .014 + dn * .001, 0); m.scale.set(r, 1, deep); m.material.uniforms.uF.value.set(k, alpha, (x * 7.13 + 40) % 1, white); }
  const block = slab(), cages = many2(2, () => { const g = new THREE.Group(), inner = new THREE.Mesh(block, iceMat({ clear: .66, side: THREE.BackSide, solid: false })), outer = new THREE.Mesh(block, iceMat({ clear: .70, solid: false })); inner.renderOrder = 2.1; outer.renderOrder = 3; g.add(inner, outer); g.visible = false; scene.add(g); return { g, inner, outer, k: 0, x: 0, y: 0, jolt: 0, seen: 0 }; });
  function drawCages(w, dt) {
    w.f.forEach((f, i) => {
      const c = cages[i], on = f.state === 'frozen'; if (!on) { if (c.k > 0) { c.k = 0; c.g.visible = false; } return; }
      if (!c.k) c.seen = 0; c.k = Math.min(1, c.k + dt / .13); if (f.cracks !== c.seen) { c.seen = f.cracks; c.jolt = 1; } c.jolt *= Math.exp(-9 * dt); const u = back(c.k), left = (f.hold - f.t - f.thaw) / 26, shiver = (left < 1 ? .012 * (1 - left) : 0) + c.jolt * .05; c.x = f.x; c.y = f.y;
      c.g.visible = true; c.g.position.set(f.x + rnd(-1, 1) * shiver, f.y, 0); c.g.rotation.y = i * 1.3 + .4; c.g.scale.set(.9 + .1 * u, Math.max(.02, u), .9 + .1 * u); const crack = Math.min(1, f.cracks * .34 + (left < 1 ? .5 * (1 - Math.max(0, left)) : 0)); for (const m of [c.inner, c.outer]) { m.material.uniforms.uK.value.x = crack; m.material.uniforms.uK.value.w = c.jolt * .5; }
      for (let n = 0; n < 7; n++) { const a = n / 7 * TAU + i + .5, s = ((n * 37) % 11) / 11; spike(n, f.x + Math.cos(a) * .92, f.y - .03, Math.sin(a) * .66, .13 + .08 * s, (.34 + .5 * s) * u, -Math.cos(a) * .42, Math.sin(a) * .42, n * 2, crack * .8); }
      if (f.y < .4) sheet(f.x, 1.7, 1.2, Math.min(1, .3 + c.k), .9); if (many(.18, dt)) glint(f.x + rnd(-.7, .7), f.y + rnd(.2, 2.3), .7, .2, .5); for (let n = many(.35, dt); n--;) mist(f.x + rnd(-.8, .8), f.y + rnd(0, .4), rnd(.2, .8), rnd(-.3, .3), rnd(-.1, .15), rnd(.2, .4), 1.1, .30); light(f.x, f.y + 1.2, 1, COLD, .45);
    });
    w.prisons.forEach(q => {                       // the cold closes in; if it caught nobody, the crystals come up anyway
      const A = ABILITIES.prison, T = A.at - A.mark; if (q.up && q.got) return;
      if (!q.up) { const u = q.t / T; sheet(q.x, 1.25, .95, .25 + .75 * ease(u), .95, u * .25); for (let n = 0; n < 9; n++) { const a = n / 9 * TAU + q.t * .05, R = 1.5 - .62 * ease(u); spike(n, q.x + Math.cos(a) * R, 0, Math.sin(a) * R * .72, .07, .34 * out3(u * 1.4) * (.7 + (n % 3) * .3), Math.cos(a) * .5, -Math.sin(a) * .5, n, 0, .2 * u); } for (let n = many(2.4, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.2, 2); snow(q.x + Math.cos(a) * d, rnd(.05, 1.6), Math.sin(a) * d * .7, -Math.cos(a) * 4 - Math.sin(a) * 3, rnd(-.4, .8), -Math.sin(a) * 3 + Math.cos(a) * 2, rnd(.015, .035), rnd(.2, .35), { drag: 0, g: 0, stretch: .12 }); } light(q.x, .8, 1, COLD, .3 + .5 * u); return; }
      const k = back(q.up / 6) * (1 - ease((q.up - 22) / 16)); for (let n = 0; n < 9; n++) { const a = n * 2.4, R = n ? .28 + (n % 4) * .17 : 0, h = n ? 1.5 - R * 1.1 : 2.1; spike(n, q.x + Math.cos(a) * R, -.02, Math.sin(a) * R * .8, .22 - R * .06, h * k, -Math.cos(a) * R * .55, Math.sin(a) * R * .55, n * 1.7); } sheet(q.x, 1.5, 1.1, 1, Math.min(1, k)); light(q.x, 1, 1, COLD, .5 * k);
    });
  }

  // ---------- skates ----------
  function drawSkates(w, dt, golems) {
    for (const q of w.frost) { const u = Math.min(1, q.t / 8), end = clamp((ABILITIES.skates.life - q.t) / 26, 0, 1), s = q.n / 97; O.position.set(q.x, .012 + s * .003, (s - .5) * .24); O.rotation.set(0, s * 6, 0); O.scale.set(.66, 1, .62); put(track, .35 + .65 * u, .95 * end, s); const h = (.16 + .30 * ((s * 7.7) % 1)) * back(q.t / 9) * end; spike(q.n, q.x + (s - .5) * .3, 0, .55 * (((s * 5.3) % 1) - .5) * 2, .06, h, (s - .5) * .9, .3 * (((s * 3.1) % 1) - .5), q.n); if (q.n % 2) spike(q.n + 1, q.x - .15, 0, -.4 * (((s * 9.1) % 1) - .5) * 2, .045, h * .7, (.5 - s) * 1.1, 0, q.n); if (many(.012, dt)) glint(q.x + rnd(-.3, .3), .15, rnd(-.3, .6), .16, .5); }
    w.f.forEach((f, i) => {
      if (!(f.skate > 0)) return; const g = golems?.[i], k = Math.min(1, f.skate / 20); if (g) for (const j of ['ftR', 'ftL']) { g.world(j, P); O.position.set(P.x, P.y - .10, P.z); O.quaternion.setFromAxisAngle(D.set(0, 0, 1), f.face > 0 ? 0 : Math.PI); O.scale.set(.62 * k, .34 * k, .16 * k); put(ici, 0, 0, .35); }
      const v = Math.abs(f.vx); if (f.y === 0 && v > .02) for (let n = many(1.6 + v * 14, dt); n--;) snow(f.x - Math.sign(f.vx) * rnd(.1, .5), rnd(.02, .12), rnd(-.3, .4), -f.vx * 60 * rnd(-.1, .5), rnd(.6, 2.6), rnd(-.8, .8), rnd(.014, .04), rnd(.25, .6), { g: 6, stretch: .08 });
      if (f.state === 'dash') { for (let n = many(4, dt); n--;) snow(f.x + rnd(-.3, .3), f.y + rnd(.1, 1.9), rnd(-.4, .4), -f.vx * 20, rnd(-.3, .6), 0, rnd(.02, .05), rnd(.2, .4), { stretch: .3, g: 0 }); light(f.x, f.y + 1, 1, COLD, .7); }
    });
  }
  /** Whoever is slowed down has rime on him, and it falls off as he moves. */
  const drawChill = (w, dt) => w.f.forEach(f => { if (!(f.chill > 0) || f.state === 'frozen') return; for (let n = many(.55, dt); n--;) snow(f.x + rnd(-.5, .5), f.y + rnd(.3, 2), rnd(-.2, .5), rnd(-.2, .2), rnd(-.4, .1), 0, rnd(.012, .03), rnd(.4, .8), { g: 1.6 }); if (many(.05, dt)) glint(f.x + rnd(-.5, .5), f.y + rnd(.3, 2), .5, .14, .4); });

  // ---------- the wall ----------
  const WALL = [[-.02, -1.35, .30, .92, .06], [.10, -.95, .32, 1.02, -.05], [-.14, -.62, .27, .90, .10], [.06, -.28, .33, .98, .03], [-.10, .06, .28, .80, .07], [.13, .22, .24, .66, -.10], [-.04, .52, .25, .56, .05], [.16, .74, .17, .34, -.24], [-.20, .72, .16, .30, .28], [-.30, .16, .15, .38, .34], [.32, -.08, .14, .34, -.36]];
  const drawWalls = (w, dt) => w.walls.forEach(q => {
    const sink = q.t > ABILITIES.barrier.life ? 1 - q.k : 0, crack = q.hp < 3 ? (3 - q.hp) * .5 : 0; q.jolt = 0; WALL.forEach(([x, z, r, h, tilt], n) => { const u = back((q.t - n % 4 * 1.2) / 7); spike(n, q.x + x * q.dir, -.04 - sink * q.h, z, r * (.8 + .2 * u), q.h * h * Math.max(0, u), tilt * q.dir, (z > .4 ? .12 : 0) - z * .03, n * 1.9, crack); }); sheet(q.x, 1.25, 1.75, Math.min(1, q.t / 12), .85 * (1 - sink));
    if (many(.14, dt)) glint(q.x + rnd(-.4, .4), rnd(.2, 2.3), .7, .2, .5); for (let n = many(.3, dt); n--;) mist(q.x + rnd(-.8, .8), rnd(0, .3), rnd(-.2, .9), rnd(-.4, .4), .05, rnd(.2, .4), 1.1, .28); light(q.x, 1.3, 1, COLD, .3);
  });

  // ---------- the blizzard ----------
  const HN = 60, gale = many2(4, i => ({ pts: many2(HN, V), s: new Skin(scene, HN, 9, windSkin({ scale: [1.2, 1], speed: 2.4, thick: .8, solid: 1, cold: true }), { round: true, order: 6 }) })); let blow = 0;
  function drawStorm(w, dt) {
    const s = w.storm, U = ULTS.blizzard, on = s && s.t < U.time; blow += ((on ? 1 : 0) - blow) * Math.min(1, dt * (on ? 3 : 7)); if (!s) { gale.forEach(q => q.s.hide()); return; }
    const R = U.r, u = ease(s.t / 26), late = clamp((s.t - U.time + 50) / 50, 0, 1), after = clamp((s.t - U.time) / 40, 0, 1), k = blow;
    sheet(s.x, R * 1.08, 2.7, .2 + .8 * u, .95 * (1 - ease((after - .5) * 2)), on ? late * late * .35 : s.quiet ? 0 : .5 * (1 - after));
    for (let n = 0; n < 18; n++) { const a = (n + .5) / 18 * TAU, r1 = R * (.97 + .06 * ((n * 7) % 5) / 5), h = (.45 + .6 * ((n * 13) % 7) / 7) * back((s.t - n % 5 * 2) / 12) * (1 - ease(after * 1.6 - .3)), z = Math.sin(a) * 1.9 - .1; spike(n, s.x + Math.cos(a) * r1, -.02, z, .15, h * (z > .9 ? .6 : 1), -Math.cos(a) * .32, Math.sin(a) * .25, n, 0, .1 + .5 * late * (.6 + .4 * Math.sin(clock * 14 + n))); }
    if (!on && !s.quiet) for (let n = 0; n < 20; n++) { const a = n * 2.4, d = Math.sqrt((n + .5) / 20) * R * .92, h = (.9 + 1.5 * ((n * 11) % 7) / 7) * back((s.t - U.time - d * 1.3) / 5) * (1 - ease((after - .45) / .5)), z = Math.sin(a) * d * .55 - .35; if (Math.abs(Math.cos(a) * d + s.x) < RULES.edge) spike(n, s.x + Math.cos(a) * d, -.02, z, .17 + .05 * (n % 3), h * (z > .5 ? .45 : 1), Math.sin(n) * .25, Math.cos(n) * .2, n, 0, .3 * (1 - after)); }
    gale.forEach((q, c) => { if (k < .02) return q.s.hide(); const y0 = .35 + c * .95, r1 = R * (.74 + .10 * c), turn = -clock * (4.6 - c * .4) + c * 1.7; q.pts.forEach((p, n) => { const t = n / (HN - 1), a = turn + t * 4.4; p.set(s.x + Math.cos(a) * r1 * (.9 + .1 * Math.sin(t * 9 + clock * 3)), y0 + t * .8 + .12 * Math.sin(a * 2 + clock * 4), Math.sin(a) * 1.5); }); tube(q.s, q.pts, t => (.05 + .10 * t) * Math.sin(Math.min(1, t * .98 + .01) * 3.1416) ** .6 * u + .001, () => .5, t => k * .85 * Math.min(1, t * 5) * Math.min(1, (1 - t) * 6), 3, 0); });
    if (on) {
      for (let n = many(15 * u + 5 * late, dt); n--;) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * R, v = 5 + d * 2.2, z = Math.sin(a) * d * .55; snow(s.x + Math.cos(a) * d, rnd(.05, 4.4), z, Math.sin(a) * v, rnd(-1.8, .5), -Math.cos(a) * v * .55, rnd(.016, .046), rnd(.25, .5), { stretch: .20, drag: .3, g: 0, turb: 9 }); }
      for (let n = many(.9 * u, dt); n--;) { const a = rnd(0, TAU), d = rnd(.3, 1) * R; mist(s.x + Math.cos(a) * d, rnd(.1, 2.6), Math.sin(a) * d * .4 - .4, Math.sin(a) * 3, rnd(-.1, .4), rnd(.6, 1.1), rnd(.6, 1), .34); } if (many(.5, dt)) glint(s.x + rnd(-R, R), rnd(.2, 3.4), rnd(-.4, .8), .22, .35);
      light(s.x, 2.2, 1.4, '#9fdcff', .9 + .5 * late); shine(s.x, R * 1.1, '#8fd8ff', .16 + .16 * late);
    } else if (!s.quiet) { light(s.x, 1.4, 1.4, '#d2f3ff', 2 * (1 - after)); shine(s.x, R * 1.4, '#c4efff', .5 * (1 - after)); }
  }

  // ---------- moments ----------
  /** The ice around someone breaks. */
  function shatter(x, y, k = 1) { debris(x, y + 1.15, 46 * k, 7.5, { wide: .6, tall: .95, size: 1.35, long: .35 }); puff(x, y + 1.2, 34 * k, 6.5, { wide: .6, tall: .9, size: 1.5 }); for (let i = 6; i--;) mist(x + rnd(-.7, .7), y + rnd(.2, 2), rnd(-.2, .5), rnd(-2, 2), rnd(-.2, 1), rnd(.5, .9), rnd(.6, 1.1), .5); }
  function erupt(x, k = 1) { puff(x, .3, 26 * k, 6, { dir: 1.57, spread: .9, wide: .7, size: 1.3 }); debris(x, .2, 14 * k, 6, { wide: .7, size: .9 }); }
  function deepfreeze(x, r) { for (let i = 9; i--;) { const d = rnd(-1, 1) * r; if (floorAt(x + d, 0)) { puff(x + d, .4, 14, 7, { dir: 1.57, spread: .7, wide: .5, size: 1.5 }); debris(x + d, .2, 5, 6, { wide: .4 }); } } for (let i = Math.round(46 * flow.amount); i--;) { const a = rnd(0, TAU), v = rnd(6, 15); snow(x + Math.cos(a) * .6, rnd(.3, 2.4), Math.sin(a) * .5, Math.cos(a) * v, rnd(-.5, 1.5), Math.sin(a) * v * .4, rnd(.03, .07), rnd(.3, .7), { stretch: .16, drag: 2.4, g: 0 }); } }

  /** One picture of the ice in the world. */
  function draw(w, dt, golems) {
    clock += dt; for (const m of disc) m.visible = false; dn = 0;
    drawStorm(w, dt); drawCages(w, dt); drawWalls(w, dt); drawShards(w, dt); drawSkates(w, dt, golems); drawChill(w, dt); drawChips(dt); for (const L of [...cry, ici, chips, track, TL]) send(L);
  }
  function reset() { for (const c of CH) c.life = 0; for (const c of cages) { c.k = 0; c.g.visible = false; } blow = 0; gale.forEach(q => q.s.hide()); }
  return { draw, reset, puff, debris, shatter, erupt, deepfreeze, glint, mist };
}
