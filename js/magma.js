// The Magma powers: his own fist on an arm of lava, the stomp that makes the ground ripple, the combo, the volcano, and the floor that turns to lava. Rules in magma-rules.js, numbers in data.js.
// All of it is one and the same lava: dark plates of crust that drift on something bright and slow. Flames on top of it come from the same fire that the Fire element uses.
// Nothing here is built until somebody plays Magma: see ready().
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { noise, soft, BLAZE, SMOKE, EMBER, GLOW } from './flow.js';
import { ASSETS, SHARED, rockMaterial } from './golem.js';
import { floorAt, ground } from './stage.js';
import { ringAt, ringHigh } from './magma-rules.js';
import { Skin, tube } from './surface.js';

const E = RULES.edge, TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, times = (n, f) => Array.from({ length: n }, (_, i) => f(i)), dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const ORANGE = '#ff7a1c', HOT = '#ffb347';

/** Lava. p: place in metres. crust: -1 = all of it is molten, 1 = nearly all of it is dark. hot: how much brighter. */
export const LAVA_GLSL = `${BLAZE}
vec3 lava(vec2 p,float crust,float hot,vec3 n,vec3 e){
vec2 q=p*.31;vec2 w=texture2D(uM,q*.5+vec2(uTime*.010,-uTime*.007)).xy-.5;q+=w*.30;
float a=texture2D(uM,q).z,b=texture2D(uM,q*2.3+.37).w;vec2 r=q*1.5+.1;float c=texture2D(uN,r).x,cx=texture2D(uN,r+vec2(.010,0.)).x,cy=texture2D(uN,r+vec2(0.,.010)).x,d=texture2D(uN,q*4.3).y;
float v=abs(a*.60+b*.40-.5)*2.,pl=smoothstep(.05,.17,v+crust*.30+(c-.5)*.22)*smoothstep(-1.1,-.35,crust);
float h=mix(1.0,.20,smoothstep(0.,.22,v))+hot*.55+(c-.5)*.34;vec3 l=normalize(vec3(-.25,.72,.62)),m=normalize(n+vec3(c-cx,c-cy,0.)*4.2);float f=1.-clamp(dot(n,e),0.,1.);
vec3 L=blaze(h)*(.84+.22*max(0.,dot(m,l)))+vec3(1.,.72,.4)*pow(max(0.,dot(reflect(-e,m),l)),30.)*.30;
vec3 R=vec3(.046,.031,.032)*(.30+1.2*c+.7*d)*(.25+1.5*max(0.,dot(m,l)))+blaze(.26+hot*.2)*.50*pow(1.-smoothstep(.0,.40,v+crust*.16),2.)+vec3(.30,.040,.004)*f*f*f*f*.30;
return mix(L,R,pl);}`;
const uTime = SHARED.uTime;
/** o: crust, hot; run: how fast it flows, along the surface (m/s); flown: it has aF (heat, alpha, crust) on every point; inst: many of them; place: where the pattern sits; vert, frag, head: more code. */
export function lavaMat(o = {}) {
  const { crust = 0, hot = 0, run = [0, 0], flown = false, inst = false, place = 'vU', head = '', vhead = '', vert = '', frag = '', uniforms = {}, clip = false, ...rest } = o;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, ...rest, uniforms: { uM: { value: soft() }, uN: { value: noise() }, uTime, uK: { value: new THREE.Vector4(crust, hot, 1, 0) }, uRun: { value: new THREE.Vector2(...run) }, ...uniforms },
    vertexShader: `${flown ? 'attribute vec3 aF;' : ''}varying vec3 vN,vP,vW,vF,vO;varying vec2 vU;uniform float uTime;uniform vec4 uK;${vhead}
void main(){vec3 P=position,N=normal;vU=uv;vO=position;vF=${flown ? 'aF' : 'vec3(0.,1.,0.)'};${inst ? 'mat4 I=modelMatrix*instanceMatrix;' : 'mat4 I=modelMatrix;'}${vert}vec4 w=I*vec4(P,1.);vW=w.xyz;vN=mat3(viewMatrix)*(mat3(I)*N);vec4 p=viewMatrix*w;vP=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vN,vP,vW,vF,vO;varying vec2 vU;uniform sampler2D uM,uN;uniform float uTime;uniform vec4 uK;uniform vec2 uRun;${LAVA_GLSL}${head}
void main(){${clip ? `if(abs(vW.x)>${(E + .02).toFixed(2)})discard;` : ''}vec3 e=normalize(-vP),n=normalize(vN);if(dot(n,e)<0.)n=-n;float crust=uK.x+vF.z,hot=uK.y+vF.x,al=vF.y*uK.z;vec2 p=${place}-uRun*uTime;${frag}
if(al<.01)discard;gl_FragColor=vec4(lava(p,crust,hot,n,e),al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); return m;
}
/** A drop of it: nearly white in the middle, red where it curves away. */
const dropMat = () => new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vN,vP;void main(){vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelViewMatrix)*(mat3(instanceMatrix)*(normal/max(vec3(1e-6),vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)))));gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec3 vN,vP;${BLAZE}void main(){float g=abs(dot(normalize(vN),normalize(-vP)));gl_FragColor=vec4(blaze(mix(.02,.44,smoothstep(.15,.95,g))+.55*pow(max(0.,dot(normalize(vN),normalize(vec3(-.35,.62,.70)))),14.)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
/** Dark rock with fire in its cracks. frag may change `glow`; t is the place on it (uv). */
function basalt(frag, uniforms = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, flatShading: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uM: { value: soft() }, uN: { value: noise() }, uTime }, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv;vO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;varying vec3 vO;uniform sampler2D uM,uN;uniform float uTime;${Object.keys(uniforms).map(k => `uniform float ${k};`).join('')}${BLAZE}`).replace('#include <color_fragment>', `#include <color_fragment>\nvec3 glow=vec3(0.);{vec2 t=vT;float g=texture2D(uN,vO.xy*.42+vO.z*.3).x,g2=texture2D(uN,vO.zy*.9+vO.x*.2).y;diffuseColor.rgb*=.55+.6*g+.35*g2;${frag}}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;');
  };
  m.customProgramCacheKey = () => 'basalt' + frag.length; return m;
}
const ROCK = ['#3a302f', '#463a38', '#2e2625', '#524442'].map(h => new THREE.Color(h));
/** A net of points turned into flat stones. rows[j][i] = point, uv(i, j) = place on it. */
function facets(rows, uv, seed = 9, light = 1) {
  const P = [], C = [], U = [], R = dice(seed), tri = l => { const c = ROCK[Math.floor(R() * 4)], k = (.8 + R() * .4) * light; for (const [p, u] of l) { P.push(p.x, p.y, p.z); C.push(c.r * k, c.g * k, c.b * k); U.push(...u); } };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0, n = rows[j].length; i < n; i++) { const q = (a, b) => [rows[b][a % n], uv(a, b)], a = q(i, j), b = q(i + 1, j), c = q(i, j + 1), d = q(i + 1, j + 1); if ((i + j) % 2) { tri([a, c, b]); tri([b, c, d]); } else { tri([a, c, d]); tri([a, d, b]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}

export function makeMagma(scene, flow, circle, fire, puff, small) {
  let K = null, clock = 0; const v1 = V(), v2 = V(), v3 = V(), X1 = V(), Y1 = V(), Z1 = V(), M1 = new THREE.Matrix4(), O = new THREE.Object3D(), X = V(1, 0, 0), up = V(0, 1, 0), q1 = new THREE.Quaternion();
  const body = fire.body, burn = (x0, y0, x1, y1, r, o) => body.able && body.emit(x0, y0, x1, y1, r, o), ember = (x, y, z, vx, vy, size = .03, life = 1) => flow.add(EMBER, x, y, z, vx, vy, rnd(-.6, .6), size, life, { g: 2.6, drag: .8, turb: 8, stretch: .12, floor: 2 });
  const smoke = (x, y, z, size, life, vy = 1, o = {}) => flow.add(SMOKE, x, y, z, rnd(-.25, .25), vy, 0, size, life, { g: -.5, drag: .8, grow: 2.6, alpha: .5, heat: .9, spin: rnd(-.5, .5), ...o });
  const mesh = (g, m, shadow) => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = !!shadow; scene.add(o); return o; }, inst = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = !!shadow; o.count = 0; scene.add(o); return o; };

  function ready() {
    if (K) return; K = {};
    // ---- drops of lava that fly, stretch and splash
    K.goo = times(small ? 70 : 130, () => ({ life: 0 })); K.gooAt = 0; { const g = new THREE.SphereGeometry(1, 12, 9), q = g.attributes.position; for (let i = 0; i < q.count; i++) { v1.fromBufferAttribute(q, i); const k = 1 + .22 * Math.sin(v1.x * 3.1 + v1.y * 4.3 + 1) * Math.cos(v1.z * 3.7 - v1.y * 2.1) - .16 * v1.x; q.setXYZ(i, v1.x * 1.1, v1.y * k, v1.z * k); } g.computeVertexNormals(); K.gooM = inst(g, dropMat(), K.goo.length); }      // lumpy, and thicker at the back: a round one looks like a coin
    // ---- puddles: one flat round each, its ragged edge is cut out by the paint
    const disc = new THREE.RingGeometry(0, 1.2, 28, 1).rotateX(-Math.PI / 2), N = K.most = 46; K.pud = inst(disc, lavaMat({ inst: true, place: 'vW.xz', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, clip: true, vhead: 'attribute vec4 iA;varying vec4 vA;', vert: 'vA=iA;', head: 'varying vec4 vA;',
      frag: `vec2 o=vO.xz;float r=length(o)+(texture2D(uM,o*.16+vA.y).x-.5)*.62+(texture2D(uM,o*.45+vA.y*1.7).y-.5)*.24;float d=1.-r;al*=smoothstep(0.,.06,d)*vA.z;crust=mix(1.5,-.75,smoothstep(.02,.36,d-vA.x*.20))+vA.x*vA.x*2.6;hot=.22*smoothstep(.1,.6,d)-vA.x*.4+vA.w;n=normalize(n+(viewMatrix*vec4(o.x,0.,o.y,0.)).xyz*smoothstep(.22,.0,d)*1.3);` }), N); K.pudA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); disc.setAttribute('iA', K.pudA); K.pud.renderOrder = 1;
    // ---- his fist when it is lava: the back of the hand, four fingers and the thumb across them, in one piece so that the pattern runs over all of it
    const G = ASSETS.geos, P = [], N3 = [], put = (g, x, y, z, sx, sy, sz, rz = 0, ry = 0) => { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), V(sx, sy, sz)), q = g.index ? g.toNonIndexed() : g.clone(); const nm = new THREE.Matrix3().getNormalMatrix(m), a = q.attributes; for (let i = 0; i < a.position.count; i++) { v1.fromBufferAttribute(a.position, i).applyMatrix4(m); P.push(v1.x, v1.y, v1.z); v1.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N3.push(v1.x, v1.y, v1.z); } };
    put(G.boulder, -.19, 0, 0, .92, 1.12, .98, .2); for (let i = 0; i < 4; i++) put(G.fa, [.20, .27, .26, .18][i], .330 - .205 * i, -.03, 1.62, .70, [2.1, 2.3, 2.25, 1.95][i], [.12, .04, -.04, -.12][i], .1 * (i - 1.5)); put(G.fa, .06, .12, .44, 1.0, 1.7, .74, -1.05, .10);
    const fistG = new THREE.BufferGeometry(); fistG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fistG.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); fistG.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    const fistM = lavaMat({ crust: .34, hot: .06, run: [.10, 0], place: 'vO.xy*2.1+vO.z*vec2(.9,1.3)', transparent: false, side: THREE.FrontSide }), coreM = lavaMat({ crust: -.9, hot: .22, place: 'vO.xy*1.1+vO.z*.4', transparent: false }), ball = new THREE.SphereGeometry(1, 18, 12), makeFist = () => { const g = new THREE.Group(), m = new THREE.Mesh(fistG, fistM), core = new THREE.Mesh(ball, coreM); m.castShadow = true; core.position.x = .02; core.scale.set(.33, .415, .345); g.add(m, core); g.visible = false; scene.add(g); return g; };
    // ---- the arms: a rope of lava from his elbow, the stones of his forearm riding on it, and that fist
    K.arms = times(2, () => { const stones = times(6, () => mesh(G.fa, null, true)), own = { uDamage: { value: .85 }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color('#fff') }, uGlowK: { value: 1.5 }, uCharge: { value: .5 } }; return { goo: new Skin(scene, 26, 13, lavaMat({ crust: -.1, hot: .1, flown: true, run: [2.2, 0] }), { round: true, order: 0 }), fist: makeFist(), stones, own, mats: {}, pts: times(26, () => V()), k: 0, last: V() }; });
    K.gloves = times(2, () => ({ N: makeFist(), F: makeFist(), k: { N: 0, F: 0 }, was: { N: V(), F: V() } }));
    // ---- the ripples: a small breaking wave, bent into half a ring, and the cracks that light up in the floor behind them
    const crest = [[-.95, 0], [-.62, .14], [-.34, .46], [-.10, .86], [.08, 1], [.22, .93], [.28, .72], [.22, .46], [.24, .20], [.42, 0]].map(([x, y]) => V(x, y, 0)); K.crest = new THREE.CatmullRomCurve3(crest, false, 'centripetal').getPoints(13); const ringM = lavaMat({ flown: true, crust: -.18, hot: .10, clip: true, run: [1.4, 0], frag: `if(vW.z>${(STAGE.front + .02).toFixed(2)}||vW.z<-${(STAGE.back + .02).toFixed(2)})discard;` });
    K.rings = times(12, () => new Skin(scene, 14, small ? 16 : 26, ringM, { order: 1 }));
    K.cracks = times(2, () => { const u = { uM: { value: soft() }, uN: { value: noise() }, uAt: { value: new THREE.Vector4() } }, m = mesh(new THREE.PlaneGeometry(2 * E, STAGE.front + STAGE.back).rotateX(-Math.PI / 2).translate(0, .012, (STAGE.front - STAGE.back) / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;uniform sampler2D uM,uN;uniform vec4 uAt;${BLAZE}void main(){vec2 p=vW.xz-vec2(uAt.x,0.);float d=length(p);if(d>uAt.y)discard;vec2 q=vW.xz*.30+(texture2D(uN,vW.xz*.35).xy-.5)*.10;float a=abs(texture2D(uM,q).x-.5),b=abs(texture2D(uM,q*2.1+.3).y-.5)*1.4,k=exp(-(uAt.y-d)*.42)*uAt.z*smoothstep(0.,.35,uAt.y-d),line=smoothstep(.055*(.35+k),.0,min(a,b)),halo=smoothstep(.22,.0,min(a,b));float cov=line*k;vec3 C=blaze(.20+.95*k);gl_FragColor=vec4(C,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.28,.03)*halo*halo*k*.30,cov*.9);}` })); m.renderOrder = 1; return m; });
    // ---- what the combo ends with: lava straight up out of the floor
    K.spouts = times(2, () => ({ s: new Skin(scene, 24, 15, lavaMat({ flown: true, crust: -.38, hot: .14, run: [5.5, 0] }), { round: true, order: 2 }), pts: times(24, () => V()) }));
    // ---- the volcano
    const R = dice(23), n = 21, H = ABILITIES.volcano.high, L = [[0, 1.72], [.09, 1.50], [.2, 1.28], [.33, 1.06], [.47, .86], [.62, .69], [.77, .55], [.9, .45], [1, .40], [.95, .27], [.80, .20]], rows = L.map(([y, r], j) => times(n, i => { const a = i / n * TAU + (j % 2) * .14 + (R() - .5) * .10, k = r * (1 + .10 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 7)) * (.93 + R() * .14); return V(Math.cos(a) * k, (y + (j && j < 8 ? (R() - .5) * .05 : j === 8 ? R() * .07 : 0)) * H, Math.sin(a) * k * .72); }));
    K.coneG = facets(rows, (i, j) => [i / n, L[j][0] + (j > 8 ? 1 : 0)]); K.cones = times(2, () => { const heat = { value: 1 }, g = new THREE.Group(), cone = new THREE.Mesh(K.coneG, basalt(`float y=clamp(t.y,0.,1.),w=(texture2D(uM,vec2(t.x*2.,y*.55)).x-.5)*.13+(texture2D(uM,vec2(t.x*4.,y*1.3)).y-.5)*.05,x=t.x+w*(1.-y),k=abs(texture2D(uM,vec2(x*2.,.17+y*.05)).z-.5)+max(0.,texture2D(uM,vec2(t.x*3.+.3,.6)).w-.45-y*.5)*.5,flow=texture2D(uM,vec2(t.x*6.,y*1.6+uTime*.30)).y,wide=.030+.030*y+.05*smoothstep(.86,1.,y),riv=smoothstep(wide,wide*.45,k);riv=max(riv,step(1.5,t.y))*uHeat;glow=blaze(.34+flow*.55+.40*smoothstep(.80,1.,y))*riv;diffuseColor.rgb*=.62*(1.-riv*.9);glow+=vec3(.62,.070,.004)*smoothstep(wide*4.,wide,k)*(1.-riv)*.55*uHeat;`, { uHeat: heat })); cone.castShadow = cone.receiveShadow = true; const pool = new THREE.Mesh(new THREE.CircleGeometry(.36, 20).rotateX(-Math.PI / 2), lavaMat({ crust: -.9, hot: .5, place: 'vO.xz*2.', transparent: false })); pool.position.y = H * .88; g.add(cone, pool); g.visible = false; g.position.z = -1.45; scene.add(g); return { g, heat, mark: circle(), p: null }; });
    K.rocks = times(10, () => { const own = { uDamage: { value: 1 }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color('#fff') }, uGlowK: { value: 1.6 }, uCharge: { value: .6 } }; return mesh(ASSETS.geos.boulder, K.rockM ||= rockMaterial({ a: 0x4a3a36, b: 0x3a2e2b, c1: 0xff4a08, c2: 0xffa51f }, 'A', own), true); }); K.marks = times(8, () => circle());
    // ---- the sea of lava, what runs over the edge of the stage, its bubbles, and the islands
    const nx = small ? 60 : 96, nz = small ? 10 : 16, sea = new THREE.PlaneGeometry(2 * E + .1, STAGE.front + STAGE.back + .06, nx, nz).rotateX(-Math.PI / 2); sea.translate(0, 0, (STAGE.front - STAGE.back) / 2 + .02);
    const WAVE = 'float swell(vec2 p){return .050*sin(p.x*1.3+uTime*1.1+p.y*.6)+.032*sin(p.x*2.7-uTime*1.5+p.y*1.9)+.026*sin(p.y*3.1+uTime*1.2+p.x*.7);}';
    K.sea = mesh(sea, lavaMat({ crust: .18, hot: .06, place: 'vW.xz*1.0', run: [.22, .05], vhead: WAVE + 'uniform vec4 uI[3];varying float vS;', vert: 'float s=swell(P.xz);P.y+=s+uK.w;float g=.12;N=normalize(vec3(-(swell(P.xz+vec2(g,0.))-s)/g,1.,-(swell(P.xz+vec2(0.,g))-s)/g));vS=s;', head: 'varying float vS;uniform vec4 uI[3];uniform float uFrom;', uniforms: { uI: { value: times(3, () => new THREE.Vector4(0, 1, 0, 0)) }, uFrom: { value: 0 } },
      frag: 'float d=99.;for(int i=0;i<3;i++){float q=length((vW.xz-vec2(uI[i].x,0.))/vec2(uI[i].y,uI[i].y*1.12))-1.;d=min(d,q+(1.-uI[i].z)*9.);}hot+=.50*smoothstep(.42,.02,d);crust-=1.3*smoothstep(.50,.10,d);crust-=vS*2.2;' }));
    const rim = []; for (let i = 0; i <= 70; i++) rim.push([mix(-E, E, i / 70), STAGE.front + .05]); const side = s => times(18, i => [s * (E + .05), mix(STAGE.front, -STAGE.back, i / 17)]), strip = pts => { const P = [], U = [], I = []; let l = 0; pts.forEach(([x, z], i) => { if (i) l += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); for (let j = 0; j < 5; j++) { P.push(x, -j / 4 * 2.3 + .12, z + (Math.abs(x) < E + .01 ? .04 + .05 * Math.sin(j) : 0)); U.push(l, j / 4 * 2.3); if (i && j < 4) { const a = (i - 1) * 5 + j; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
    const dripM = K.dripM = lavaMat({ crust: -.15, hot: .1, place: 'vec2(vU.x,vU.y*.55)', run: [0, .55], depthWrite: false, frag: 'float f=texture2D(uM,vec2(vU.x*.32,.3)).x*.66+texture2D(uM,vec2(vU.x*1.1,.7)).y*.34,far=mix(-.05,2.25,smoothstep(.30,.85,f))*uK.w;al*=smoothstep(.0,.14,far-vU.y);crust+=.8*smoothstep(.5,.0,far-vU.y);hot-=vU.y*.10;' }); K.drips = [rim, side(1), side(-1)].map(p => { const m = mesh(strip(p), dripM); m.renderOrder = 1; return m; });
    K.bub = times(small ? 8 : 14, () => ({ t: rnd(), k: 9 })); K.bubM = inst(new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2), lavaMat({ crust: -.9, hot: -.10, inst: true, place: 'vW.xz*1.4+vO.xy*.5', transparent: false, frag: 'hot+=.55*pow(max(0.,dot(n,e)),2.);' }), K.bub.length);
    K.isles = times(3, k => { const Q = dice(31 + k * 7), n = 13, ring = (r, y, j) => times(n, i => { const a = i / n * TAU + j * .2, f = r * (.90 + .16 * Q()); return V(Math.cos(a) * f, y + (Q() - .5) * .03, Math.sin(a) * f * 1.12); }), rows = [times(n, () => V(0, .03, 0)), ring(.55, .02, 0), ring(.95, .0, 1), ring(1.07, -.14, 0), ring(1.02, -.40, 1), ring(.8, -.9, 0)]; const m = mesh(facets(rows, (i, j) => [i / n, j], 41 + k, 4.2), basalt('float c=abs(texture2D(uN,vO.xz*.55+vO.y*.2).z-.5),k=smoothstep(-.10,-.36,vO.y);glow=blaze(.30+.6*k)*(smoothstep(.022,.0,c)*(.10+.9*k)*step(vO.y,-.03)+k*k*.75);'), true); m.k = 0; m.x = 0; m.rx = 0; return m; });
    K.lift = [0, 0]; K.level = 0;
  }

  // ---------- drops of lava ----------
  function goo(x, y, z, vx, vy, vz, size, life = 1.2, tail = false) { const p = K.goo[K.gooAt = (K.gooAt + 1) % K.goo.length]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, tail }); }
  /** Lava thrown about. dir: which way (0 = right). */
  function splash(x, y, n, speed = 4, o = {}) {
    if (!K) return; const wide = o.wide ?? .15; for (let i = Math.round(n * (small ? .6 : 1)); i--;) { const a = o.dir === undefined ? rnd(.25, 2.89) : o.dir + rnd(-1, 1) * (o.spread ?? .7), s = speed * rnd(.35, 1.15); goo(x + rnd(-1, 1) * wide, y + rnd(-.1, .1), (o.z ?? .1) + rnd(-1, 1) * (o.deep ?? .3), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .8), rnd(-.5, .6) * s * .6, (o.size ?? 1) * (Math.random() < .72 ? rnd(.016, .032) : rnd(.034, .058)), rnd(.7, 1.3)); }
    for (let i = Math.round(n * .5); i--;) { const a = rnd(0, TAU), s = speed * rnd(.4, 1.2); ember(x + rnd(-1, 1) * wide, y, rnd(-.3, .5), Math.cos(a) * s, Math.abs(Math.sin(a)) * s + 1, rnd(.018, .042), rnd(.5, 1.3)); }
    if (o.flame !== 0) burn(x - wide, y, x + wide, y, .18 + .05 * (o.flame ?? 1), { heat: 1.1, vy: 2.5, radial: 4 * (o.flame ?? 1), grow: 3, k: .8, rows: .3 });
  }
  function drawGoo(dt) {
    let n = 0; for (const p of K.goo) {
      if (p.life <= 0) continue; p.life -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.z) + p.size * .3; if (p.y < g && p.y > g - .5 && floorAt(p.x, p.z)) { p.y = g; if (p.vy < 0) { p.flat = true; p.vx *= .2; p.vz *= .2; p.vy = 0; p.life = Math.min(p.life, .45); } } else p.flat = false;
      if (p.life <= 0) continue; const s = p.size * Math.min(1, p.life * 5), v = Math.hypot(p.vx, p.vy); O.position.set(p.x, p.y, p.z); if (p.flat) { O.quaternion.identity(); O.scale.set(s * 1.5, s * .55, s * 1.4); } else { O.quaternion.setFromUnitVectors(X, v > .1 ? v1.set(p.vx / v, p.vy / v, 0) : X); O.rotateX(p.max * 40); const l = 1 + Math.min(.9, v * .09); O.scale.set(s * l, s / Math.sqrt(l), s / Math.sqrt(l)); } O.updateMatrix(); K.gooM.setMatrixAt(n++, O.matrix); if (p.tail && Math.random() < dt * 30) ember(p.x, p.y, p.z, p.vx * .2, p.vy * .2, .026, .5);
    } K.gooM.count = n; K.gooM.instanceMatrix.needsUpdate = true;
  }

  // ---------- puddles ----------
  function drawPuddles(w, dt) {
    let n = 0, lit = 0; const A = K.pudA.array; for (const q of w.lavas) {
      if (n >= K.most) break; const left = q.time - q.t, cool = left > 26 ? 0 : clamp((26 - left) / 40, 0, 1), k = out3(q.t / 9), gone = clamp((q.t - q.time) / 34, 0, 1), r = q.r * (.55 + .45 * k) * 1.12; O.position.set(q.x, .014 + ground(q.x) + n * .0002, .08 + .22 * Math.sin(q.n * 2.4)); O.quaternion.identity(); O.scale.set(r, 1, r * 1.35); O.updateMatrix(); K.pud.setMatrixAt(n, O.matrix);
      A[n * 4] = cool; A[n * 4 + 1] = q.n * .137 % 1 + q.n % 5; A[n * 4 + 2] = 1 - gone; A[n * 4 + 3] = Math.max(0, 1 - q.t / 14) * .5; n++; if (cool > .4) continue;
      if (Math.random() < dt * (q.kind === 'foot' ? 14 : 16)) burn(q.x - q.r * .5, .07, q.x + q.r * .5, .07, .11 + rnd(0, .05), { heat: rnd(.8, 1.15), vy: 1.6, k: .35, rows: .5, front: .35 }); if (Math.random() < dt * 1.4) ember(q.x + rnd(-1, 1) * q.r * .7, .08, rnd(-.4, .5), 0, rnd(.6, 1.6)); if (Math.random() < dt * .9) goo(q.x + rnd(-1, 1) * q.r * .5, .05, rnd(-.2, .4), rnd(-.5, .5), rnd(1.4, 2.4), 0, rnd(.02, .045), .7); if (lit++ < 3) flow.shine(q.x, 1.5, ORANGE, .28 * (1 - cool));
    } K.pud.count = n; K.pud.visible = n > 0; K.pud.instanceMatrix.needsUpdate = K.pudA.needsUpdate = true; if (n) { const q = w.lavas[w.lavas.length - 1]; flow.light(q.x, .5, .6, ORANGE, .55); }
  }
  // ---------- his fists ----------
  /** Which of his hands are lava at this moment, and how big: 0 for a normal hand. */
  function heated(w, f) {
    const o = { N: 0, F: 0 }; if (f.id !== 'magma' || f.state !== 'ability' || f.gone) return o; const t = f.t, A = ABILITIES[f.ab];
    if (f.ab === 'lavafist') { if (!w.arms.some(m => m.by === f.i && !m.end && m.t < A.out + A.hold + A.back)) o.N = t < A.at ? ease((t - 2) / 9) * 1.0 : .8 * (1 - ease((t - A.at - 27) / 7)); }
    else if (f.ab === 'lavacombo') { const b = A.blows; let k = ease(f.caught ? 1 : f.swept ? 1 - (t - f.last) / 16 : (t - 3) / 8) * .66; if (f.caught && t > b[5] + 6) k *= 1 - ease((t - b[5] - 6) / 10); o.N = o.F = k; if (f.caught) b.forEach((at, n) => { const q = clamp(1 - Math.abs(t - at - 1) / 6, 0, 1) * k; if (n === 4 || n % 2) o.N += q * (n === 5 ? .85 : n === 4 ? .5 : .38); if (n === 4 || !(n % 2)) o.F += q * (n === 4 ? .5 : .38); }); } return o;
  }
  /** Turns a fist so that its knuckles point along d. */
  function aim(g, d, k) { const s = d.x < 0 ? -1 : 1; X1.copy(d).multiplyScalar(s).normalize(); Z1.set(.25 * s, 0, 1).addScaledVector(X1, -.25 * s * X1.x - X1.z).normalize(); Y1.crossVectors(Z1, X1); g.quaternion.setFromRotationMatrix(M1.makeBasis(X1, Y1, Z1)); g.scale.set(k * s, k, k); }
  function drawFists(w, dt, golems) {
    w.f.forEach((f, i) => {
      const g = golems[i], G = K.gloves[i], want = heated(w, f); if (!g) return; const out = w.arms.some(m => m.by === i && !m.end) && f.state === 'ability'; g.molten = { N: out ? 2 : want.N > .30 ? 1 : 0, F: want.F > .30 ? 1 : 0 };
      for (const s of ['N', 'F']) {
        G.k[s] = want[s]; const m = G[s], k = want[s]; m.visible = k > .30 && !(out && s === 'N'); if (!m.visible) { G.was[s].set(0, -99, 0); continue; }
        g.elbow(v1, s); g.tip(v2, 'fist', s); const d = v3.subVectors(v2, v1); if (d.lengthSq() < 1e-4) d.set(f.face, 0, 0); d.normalize(); m.position.copy(v2).addScaledVector(d, .10 + .14 * k); aim(m, d, k);
        const q = m.position, o = G.was[s], v = o.y < -50 ? 0 : Math.hypot(q.x - o.x, q.y - o.y) / Math.max(dt, .004); if (v > 3.5 && dt > 0) burn(o.x, o.y, q.x, q.y, .13 + .15 * k, { heat: 1.15, vx: (q.x - o.x) / dt * .22, vy: (q.y - o.y) / dt * .22 + 1, k: .55, back: .6, front: .30 }); else if (Math.random() < dt * 26) burn(q.x - .1, q.y + .10, q.x + .1, q.y + .14, .16 * k + .05, { heat: 1, vy: 1.9, k: .45, back: .5, front: .25 });
        for (let n = flow.many(.10 + Math.min(1.4, v * .12), dt); n--;) goo(q.x + rnd(-.15, .15), q.y + rnd(-.15, .15), q.z + .15, (q.x - o.x) / Math.max(dt, .01) * .35 + rnd(-.7, .7), rnd(-.2, 1.4), rnd(-.3, .5), rnd(.025, .055), .8); o.copy(q); flow.light(q.x, q.y, .9, ORANGE, .8 + .5 * k); if (s === 'N') flow.shine(f.x, 1.5, ORANGE, .3 * k);
      }
    });
    K.arms.forEach((A, i) => {
      const m = w.arms.find(m => m.by === i), f = w.f[i], g = golems[i]; if (!m || m.end || f.state !== 'ability') { if (A.k > 0) { if (m) splash(A.last.x, A.last.y, 8, 2.5, { flame: 0 }); A.k = 0; } A.goo.hide(); A.fist.visible = false; for (const s of A.stones) s.visible = false; return; }
      if (!A.k) { const L = g ? g.L : { a: 0x797c85, b: 0x666870 }, key = L.a + ''; const M = A.mats[key] ||= ['A', 'B'].map(s => rockMaterial({ a: L.a, b: L.b, c1: 0xff4a08, c2: 0xffa51f }, s, A.own)); A.stones.forEach((s, k) => { s.material = M[k % 2]; }); } A.k = 1;
      const from = v2; if (g) g.elbow(from, 'N'); else from.set(f.x + m.dir * .5, f.y + 1.25, .15); const c = 1 / Math.sqrt(1 + m.slope * m.slope), long = Math.max(.05, m.len), grow = .80 + .20 * out3(m.t / 5), shake = Math.sin(clock * 40) * .012, end = v3.set(m.x, m.y + shake, .12), fat = grow * 1.32, tip = V(end.x - m.dir * c * .34 * grow, end.y - m.slope * c * .34 * grow, end.z); A.last.copy(end);
      const lag = Math.sin(Math.min(1, m.t / 8) * Math.PI) * .30; for (let k = 0; k < A.pts.length; k++) { const u = k / (A.pts.length - 1), s = Math.sin(u * Math.PI); A.pts[k].lerpVectors(from, tip, u); A.pts[k].y += s * (lag + .07 * Math.sin(clock * 9 + u * 7)) - s * s * .05 * long * .4; A.pts[k].z += s * .06 * Math.sin(clock * 7 + u * 5); }
      tube(A.goo, A.pts, (u, a) => (.135 + .13 * u + .040 * Math.sin(u * 14 - clock * 13) + .022 * Math.sin(a * 3 + u * 9)) * (.7 + .3 * grow), (u) => .10 + .25 * Math.max(0, Math.sin(u * 16 - clock * 13)), () => 1, long + .4);
      A.fist.visible = true; A.fist.position.copy(end); A.fist.scale.setScalar(fat); A.fist.scale.x = fat * m.dir; A.fist.rotation.set(0, m.dir * -.30, Math.atan(m.slope) * m.dir);
      const N = Math.min(6, Math.floor(long / .62) + 1); A.stones.forEach((s, k) => { s.visible = k < N && long > .3; if (!s.visible) return; const u = (k + .5) / (N + .7), j = Math.min(A.pts.length - 2, Math.floor(u * (A.pts.length - 1))), p = A.pts[j], d = v1.subVectors(A.pts[j + 1], p); if (d.lengthSq() < 1e-8) d.set(1, 0, 0); s.position.copy(p); s.position.y += .02 * Math.sin(clock * 21 + k); s.quaternion.setFromUnitVectors(up, d.normalize()); s.rotateY(k * 1.9 + .3); s.scale.setScalar((1.12 + .22 * u) * (.75 + .25 * grow)); });
      burn(tip.x - m.dir * .2, tip.y + .25, end.x + m.dir * .1, end.y + .30, .30 * grow, { heat: 1.1, vx: -m.dir * 6, vy: 2.2, k: .45, front: .10 }); if (long > .8 && Math.random() < dt * 34) { const u = rnd(.15, .9); burn(mix(from.x, tip.x, u) - .1, mix(from.y, tip.y, u) + .14, mix(from.x, tip.x, u) + .1, mix(from.y, tip.y, u) + .16, .13, { heat: .9, vy: 1.8, k: .5, front: .15 }); }
      for (let n = flow.many(1.3, dt); n--;) { const p = A.pts[Math.floor(rnd(4, A.pts.length))]; goo(p.x, p.y - .12, p.z + .1, m.dir * rnd(-1, 1.5), rnd(-.5, .8), rnd(-.3, .5), rnd(.025, .06), .9); } for (let n = flow.many(.8, dt); n--;) ember(end.x + rnd(-.3, .3), end.y + rnd(-.3, .4), rnd(0, .5), m.dir * rnd(-2, 1), rnd(0, 2.4)); flow.light(end.x, end.y, .8, ORANGE, 1.25); flow.shine(end.x, 1.9, ORANGE, .5);
    });
  }

  // ---------- the ripples ----------
  function drawRipples(w, dt) {
    const A = ABILITIES.lavastomp; let at = 0; K.cracks.forEach((m, i) => { const q = w.ripples[i]; m.visible = !!q; if (q) m.material.uniforms.uAt.value.set(q.x, Math.min(A.reach + .3, .3 + q.t * A.v), clamp(1.15 - Math.max(0, q.t - A.reach / A.v) / 60, 0, 1), 0); });
    for (const q of w.ripples) for (let k = 0; k < A.rings; k++) {
      const r = ringAt(q, k); if (r <= .05 || r > A.reach + .7) continue; const h = ringHigh(r) * (1 - .24 * k) * ease(r / .7) * (1 - ease((r - A.reach + .5) / 1.2)); if (h < .02) continue;
      for (const s of [-1, 1]) {
        const S = K.rings[at++]; if (!S) return; if (r > q.lim[s > 0 ? 1 : 0] + .3) { at--; continue; } const { n, m } = S, F = Math.asin(Math.min(1, (STAGE.front + .02) / r)), B = Math.asin(Math.min(1, (STAGE.back + .3) / r));
        for (let j = 0; j < m; j++) {
          const v = j / (m - 1), a = mix(F, -B, v), c = Math.cos(a), z = Math.sin(a), g = s * a * 3 + q.x, wob = .16 * Math.sin(a * 7 * s + clock * 5 + k * 2) + .09 * Math.sin(a * 17 - clock * 7 + k), H = h * (1 + wob) * (.58 + .42 * Math.abs(c)) * (.04 + .96 * ease((STAGE.front + .02 - r * z) / .75)) * (.04 + .96 * ease((STAGE.back + .1 + r * z) / .6)), lean = .06 * Math.sin(a * 9 + clock * 6);
          for (let i = 0; i < n; i++) { const p = K.crest[i], u = i / (n - 1), R = r + p.x * (.62 + .30 * H) + lean * p.y, x = q.x + s * R * c, Z = R * z; S.put(i, j, x, .012 + ground(x, Z) + p.y * H + .02 * Math.sin(u * 11 + a * 13 + clock * 8) * p.y, Z); S.look(i, j, .34 * p.y + (u > .45 ? .22 : -.10) + .5 * wob, u < .10 ? u * 10 : u > .97 ? 0 : 1, (u < .35 ? .42 - u : -.30) + wob); S.uv(i, j, u * 1.9 + k, g * Math.max(.8, r) * .36); }
        } S.done();
        const x = q.x + s * (r + .1); if (Math.abs(x) > E) continue; if (Math.random() < dt * 34 * (1 - k * .25)) burn(x - .12, h * .9, x + .12, h, .13 + .10 * h, { heat: 1.1, vx: s * 4.5, vy: 2.2, k: .55, rows: .8, front: .5 }); for (let c = flow.many(.75 * h, dt); c--;) goo(x, h * rnd(.6, 1), rnd(-1.3, 1.7), s * rnd(3, 8), rnd(.6, 3.2), rnd(-.4, .4), rnd(.025, .06), .9); if (Math.random() < dt * 16) ember(x, h, rnd(-1, 1.4), s * rnd(1, 5), rnd(1, 3.6)); if (!k) flow.light(x, .5, 1, ORANGE, 1.1); flow.shine(x, 1.6, ORANGE, .5 * (1 - k * .25));
      }
    }
    for (; at < K.rings.length; at++) K.rings[at].hide();
  }
  // ---------- where the combo ends ----------
  function drawSpouts(w, dt) {
    K.spouts.forEach((o, i) => {
      const q = w.geysers[i]; if (!q) { o.s.hide(); return; } const t = q.t, H = 4.1 * out3(t / 11) * (1 - ease((t - 17) / 26)), thin = 1 - .55 * ease((t - 14) / 28); if (H < .1) { o.s.hide(); return; }
      o.pts.forEach((p, k) => { const u = k / (o.pts.length - 1); p.set(q.x + .10 * Math.sin(u * 5 - clock * 11 + q.n) * u, -.05 + H * u, .05 + .08 * Math.sin(u * 4 + clock * 9) * u); });
      tube(o.s, o.pts, (u, a) => (.30 + .55 * (1 - u) ** 5 + .20 * u * u) * thin * (1 + .16 * Math.sin(u * 13 - clock * 19) + .12 * Math.sin(a * 3 + u * 7 - clock * 6)) * Math.sqrt(clamp((1.001 - u) * 9, 0, 1)), u => .25 * (1 - u) + .12 * Math.sin(u * 12 - clock * 18), () => 1, H * .8);
      burn(q.x - .15, H * .5, q.x + .15, H * .95, .40 * thin, { heat: 1.3, vy: 7, k: .55, back: 1, front: .15 }); if (t < 24) for (let n = flow.many(3.2, dt); n--;) { const y = H * rnd(.3, 1); goo(q.x + rnd(-.25, .25), y, rnd(-.1, .4), rnd(-3.4, 3.4), rnd(1, 7), rnd(-.6, 1), rnd(.03, .085), 1.3); } if (Math.random() < dt * 30) ember(q.x, H * rnd(.4, 1), .2, rnd(-3, 3), rnd(2, 7)); if (Math.random() < dt * 12) smoke(q.x + rnd(-.3, .3), H * .9, -.2, rnd(.4, .7), rnd(.9, 1.5), 1.8); flow.light(q.x, H * .5 + .4, .9, HOT, 2 * thin); flow.shine(q.x, 2.8, ORANGE, .8 * thin);
    });
  }

  // ---------- the volcano ----------
  function drawCones(w, dt) {
    const a = ABILITIES.volcano; K.cones.forEach((c, i) => {
      const p = w.peaks[i]; c.g.visible = !!p && p.up > 0; const C = c.mark; C.g.visible = !!p && !p.up; if (!p) return;
      if (!p.up) { const k = Math.min(1, p.t / (a.at - a.mark)); C.g.position.set(p.x, .02, 0); C.g.scale.set(a.r, 1, a.r); C.fill.scale.setScalar(Math.max(.01, k)); C.rim.material.opacity = .65 + .35 * Math.sin(p.t * .5); C.fill.material.opacity = .18 + .25 * k; if (Math.random() < dt * 22) { ember(p.x + rnd(-1, 1), .06, rnd(-.6, .6), rnd(-.4, .4), rnd(1, 3)); puff(p.x + rnd(-1, 1), .1, '#a5938a', rnd(.4, .8), .6, rnd(-.5, .5), rnd(.4, 1.2)); } flow.shine(p.x, 1.6 * k, ORANGE, .5 * k); return; }
      const rise = clamp(p.up / 14, 0, 1), k = rise < 1 ? 1 + 2.4 * (rise - 1) ** 3 + 1.4 * (rise - 1) ** 2 : 1, down = clamp((p.up - a.life) / 48, 0, 1), y = -(a.high + .1) * (1 - k) - (a.high + .2) * ease(down), shake = p.up < 26 || down > 0 ? .02 : .006; c.g.position.set(p.x + rnd(-shake, shake), y, -1.45); c.g.rotation.y = p.s0 ??= p.x * 3; c.heat.value = 1 - down * .7; const top = y + a.high * .92, x = p.x; if (top < .1) return;
      burn(x - .12, top - .1, x + .12, top + .1, .22, { heat: 1.1, vy: 4.5, k: .6, back: 1.2, front: .1 }); if (p.up < 22) burn(x, top, x, top + 1.2, .42, { heat: 1.5, vy: 13, k: 1, back: 1.2, front: .5 }); for (let n = flow.many(p.up < 22 ? 5 : .7, dt); n--;) goo(x + rnd(-.15, .15), top, -1.3 + rnd(-.1, .3), rnd(-1, 1) * (p.up < 22 ? 3.4 : 1.3), rnd(2.6, p.up < 22 ? 9 : 4.6), rnd(-.2, 1), rnd(.035, .09), 1.4); if (Math.random() < dt * 14) smoke(x + rnd(-.2, .2), top + .3, -1.5, rnd(.5, .8), rnd(1.5, 2.4), rnd(1.6, 2.6), { alpha: .62, heat: 1.2 }); if (Math.random() < dt * 12) ember(x, top, -1, rnd(-1.5, 1.5), rnd(2, 6)); flow.light(x, top + .3, -.6, ORANGE, 1.3 * (1 - down)); flow.shine(x, 2.4, ORANGE, .45 * (1 - down));
      if (down > 0 && Math.random() < dt * 24) puff(x + rnd(-1.5, 1.5), .15, '#a5938a', rnd(.6, 1.1), .8, rnd(-.6, .6), rnd(.3, .9));
    });
    let r = 0; const near = w.spits.filter(q => q.t / q.fly > .12); K.marks.forEach((c, i) => { const q = near[i]; c.g.visible = !!q; if (!q) return; const k = clamp((q.t / q.fly - .12) / .88, 0, 1), s = q.rock ? .62 : .5; c.g.position.set(q.to, .024 + .001 * i, 0); c.g.scale.set(s, 1, s); c.fill.scale.setScalar(Math.max(.01, k)); c.rim.material.opacity = .75; c.fill.material.opacity = .15 + .3 * k; });
    for (const q of w.spits) {
      const k = q.t / q.fly, z = mix(-1.2, .05, ease(k * 1.6)), b = Math.max(0, q.t - 1.5) / q.fly, px = q.x0 + (q.to - q.x0) * b, py = q.y0 * (1 - b) + 4 * q.h * b * (1 - b), vx = (q.x - px) * 40, vy = (q.y - py) * 40;
      if (q.rock) { const m = K.rocks[r++]; if (m) { m.visible = true; m.position.set(q.x, q.y, z); m.scale.setScalar(.62); m.rotation.set(q.t * .13, q.t * .17 + q.n, q.t * .11); } burn(px, py, q.x, q.y, .24, { heat: 1.15, vx: vx * .25, vy: vy * .2 + 1.4, k: .4, front: .4 }); if (Math.random() < dt * 22) smoke(q.x, q.y, z - .2, .26, .8, .5, { alpha: .45 }); }
      else { goo(q.x, q.y, z, vx, vy, 0, .17 + .03 * Math.sin(q.t * .7 + q.n), .06); if (Math.random() < dt * 34) goo(q.x, q.y, z, vx * .55 + rnd(-.5, .5), vy * .5, rnd(-.3, .3), rnd(.03, .07), .7); burn(px, py, q.x, q.y, .15, { heat: .95, vx: vx * .2, vy: vy * .15 + 1, k: .3, front: .4 }); }
    } for (; r < K.rocks.length; r++) K.rocks[r].visible = false;
  }
  /** One of its shots comes down. */
  function land(x, y, rock) { if (!K) return; if (rock) { splash(x, y + .1, 7, 3.6, { flame: .7 }); } else splash(x, y + .08, 12, 3.4, { flame: .6, wide: .22 }); flow.light(x, y + .4, .8, ORANGE, 1.2); }

  // ---------- the sea of lava ----------
  function drawSea(w, dt) {
    const q = w.lake, U = ULTS.lavafloor, want = q ? q.k : 0; K.level += (want - K.level) * Math.min(1, dt * 14); const k = K.level, on = k > .01; K.sea.visible = on; K.drips.forEach(d => { d.visible = on; }); if (!on) { K.isles.forEach(m => { m.visible = false; m.k = 0; }); K.bubM.count = 0; K.lift[0] = K.lift[1] = 0; return; }
    const uni = K.sea.material.uniforms; uni.uK.value.w = mix(-.16, .105, ease(k)); uni.uK.value.y = .06 + .5 * Math.max(0, 1 - (q ? q.t : 99) / 40); uni.uK.value.x = .18 + (q ? 0 : .6); K.dripM.uniforms.uK.value.w = clamp((k - .35) * 1.6, 0, 1);
    K.isles.forEach((m, i) => { const s = q && q.isles[i], goal = s ? s.k : 0; if (s) { m.x = s.x; m.rx = s.r; } m.k += (goal - m.k) * Math.min(1, dt * 12); m.visible = m.k > .02; const shake = s && s.shake ? .035 : 0; m.position.set(m.x + rnd(-shake, shake), mix(-1.0, .36, out3(m.k)) + .022 * Math.sin(clock * 1.7 + i * 2), 0); m.rotation.set(shake * Math.sin(clock * 23), i * 1.3, .02 * Math.sin(clock * 1.3 + i) + shake * Math.sin(clock * 19)); m.scale.set(m.rx * 1.08, 1, m.rx * 1.08); uni.uI.value[i].set(m.x, m.rx * 1.1, m.k > .3 ? 1 : 0, 0); if (shake && Math.random() < dt * 20) goo(m.x + rnd(-1, 1), .1, rnd(-.8, 1.1), rnd(-.6, .6), rnd(1.4, 3), 0, rnd(.025, .06), .8); });
    let n = 0; for (const b of K.bub) { b.t += dt / (b.long || 1); if (b.t > 1) { if (b.x !== undefined && k > .6 && b.k < 9) { splash(b.x, .16, 5, 2.4, { z: b.z, deep: .1, wide: .1, flame: 0 }); if (Math.random() < .5) burn(b.x - .1, .15, b.x + .1, .2, .14, { heat: 1, vy: 3, k: .5, rows: b.z > .6 || b.z < -.6 ? 1 : 0 }); } b.t = 0; b.long = rnd(.8, 1.9); b.k = rnd(.09, .24); b.x = rnd(-E + .3, E - .3); b.z = rnd(-STAGE.back + .3, STAGE.front - .2); if (K.isles.some(m => m.k > .2 && Math.hypot(b.x - m.x, b.z) < m.rx + .3)) b.k = 0; } const s = b.k * ease(b.t * 1.4) * k; if (s < .02 || b.k > 8) continue; O.position.set(b.x, .06 + .03 * Math.sin(clock * 2 + b.x), b.z); O.quaternion.identity(); O.scale.set(s, s * (.65 + .5 * b.t), s); O.updateMatrix(); K.bubM.setMatrixAt(n++, O.matrix); } K.bubM.count = n; K.bubM.instanceMatrix.needsUpdate = true;
    for (let c = flow.many(1.6 * k, dt); c--;) { const x = rnd(-E, E); if (K.isles.some(m => m.k > .3 && Math.abs(x - m.x) < m.rx + .1)) continue; burn(x - .25, .1, x + .25, .12, rnd(.09, .16), { heat: rnd(.75, 1.1), vy: rnd(1.4, 2.6), k: .3, rows: 1.1, front: .5 }); } for (let c = flow.many(1.1 * k, dt); c--;) ember(rnd(-E, E), .15, rnd(-2.2, 2.2), rnd(-.4, .4), rnd(1, 3.6), rnd(.018, .04), rnd(1, 2.2)); if (Math.random() < dt * 5 * k) smoke(rnd(-E, E), .4, rnd(-2.4, -.8), rnd(.5, .9), rnd(1.6, 2.6), rnd(.7, 1.4), { alpha: .26 }); for (const x of [-4, 0, 4]) flow.shine(x, 3.4, '#ff5a12', .42 * k); flow.light((w.f[0].x + w.f[1].x) / 2, .25, 1.2, ORANGE, 1.35 * k);
    for (const f of w.f) { const m = K.isles.reduce((a, b) => Math.abs(b.x - f.x) < Math.abs(a.x - f.x) ? b : a), inside = Math.abs(f.x - m.x) < m.rx + .15 && m.k > .1, h = inside ? Math.max(0, m.position.y) : 0; K.lift[f.i] += ((f.y < 1.4 && f.y >= 0 ? h : 0) - K.lift[f.i]) * Math.min(1, dt * 16); }
  }
  /** How far above the floor he is drawn: on an island he stands a little higher. */
  const lift = i => K ? K.lift[i] : 0;
  /** The slam that starts it: a ring of lava that runs out to both sides. */
  function slam(x) { if (!K) return; splash(x, .2, 34, 7, { wide: .5, flame: 2 }); for (const d of [-1, 1]) for (let i = 1; i < 7; i++) burn(x + d * i * .8, .15, x + d * (i + .5) * .8, .3, .30, { heat: 1.35, vx: d * 9, vy: 5, k: .9, rows: 1 }); flow.light(x, .8, 1, HOT, 2.6); }
  function stomp(x) { if (!K) return; splash(x, .12, 40, 6.5, { wide: .4, flame: 2, up: 1.6 }); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) burn(x + d * i * .35, .12, x + d * (i + .8) * .35, .25, .24, { heat: 1.3, vx: d * 7, vy: 4, k: .8, rows: 1 }); flow.light(x, .6, .9, HOT, 2.4); }

  function draw(w, dt, golems = []) {
    if (!K) { if (!w.f.some(f => f.id === 'magma')) return; ready(); } clock += dt; drawFists(w, dt, golems); drawPuddles(w, dt); drawRipples(w, dt); drawSpouts(w, dt); drawCones(w, dt); drawSea(w, dt); drawGoo(dt);
  }
  function reset() { if (!K) return; for (const p of K.goo) p.life = 0; K.gooM.count = K.pud.count = K.bubM.count = 0; for (const A of K.arms) { A.k = 0; A.goo.hide(); A.fist.visible = false; A.stones.forEach(s => { s.visible = false; }); } for (const q of K.gloves) q.N.visible = q.F.visible = false; K.rings.forEach(s => s.hide()); K.spouts.forEach(o => o.s.hide()); K.cracks.forEach(m => { m.visible = false; }); K.cones.forEach(c => { c.g.visible = c.mark.g.visible = false; }); for (const m of [...K.rocks, K.sea, ...K.drips, ...K.isles]) m.visible = false; K.marks.forEach(c => { c.g.visible = false; }); K.level = 0; K.lift[0] = K.lift[1] = 0; K.isles.forEach(m => { m.k = 0; }); }
  return { draw, reset, ready, splash, stomp, slam, land, lift, goo: (...a) => K && goo(...a) };
}
