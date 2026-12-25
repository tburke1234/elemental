// The Nature powers: the flytrap, the two vines, the pink flower that drinks, and the giant apple tree. Rules in sim.js, numbers in data.js.
// All of it is solid and lit like the golems. Stems and vines are swept along a curve every picture, so they bend and never come apart.
// Nothing here is built until somebody plays Nature: see ready().
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { noise, soft } from './flow.js';
import { SHARED } from './golem.js';
import { floorAt, ground } from './stage.js';
import { arch } from './sim.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, back = (u, k = 1.4) => { u = clamp(u, 0, 1); return 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2; }, many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), TAU = 6.28319;
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647, col = h => new THREE.Color(h), toneOf = (list, u) => { const x = clamp(u, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return tone.copy(list[i]).lerp(list[i + 1], x - i); }, tone = new THREE.Color();
const GREENS = ['#1c4d12', '#2f7a1a', '#4f9f22', '#86c832'].map(col), LEAF = ['#2a6d18', '#3f8f1e', '#5fb02a', '#8ccf3a'].map(col), PINKS = ['#6a0636', '#c4125f', '#f03e8c', '#ff9cc8'].map(col), BARK = ['#4a3222', '#6b4a30', '#86623e'].map(col), WITHER = col('#5a4a24');

// ---------- what plants are made of ----------
const BUMP = `vec3 bumpy(vec3 p,vec3 n,vec2 h){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,n),s=cross(n,a);float d=dot(a,r);vec3 q=abs(d)*n-sign(d)*(h.x*r+h.y*s);float l=length(q);return l>1e-14?q/l:n;}`;
/** How high the bumps are, for the kinds that have them. Asked for at three spots next to each other, which gives smooth slopes and no speckles. */
const BUMPS = { stem: 'return texture2D(uN,vec2(t.x*2.,t.y*.22)).x*.030;', petal: 'return texture2D(uN,vec2(t.x*1.3+.1,t.y*.16)).y*.022;', jaw: 'return texture2D(uN,vec2(t.x*2.,t.y*1.2)).x*.016;', bark: 'float c=pow(clamp(1.-abs(texture2D(uN,vec2(t.x*4.,t.y*.12)+.6).z-.5)*2.6,0.,1.),5.);return(texture2D(uN,vec2(t.x*3.,t.y*.16)).x*.6-c*.5)*.13;' };
/** What each kind of surface looks like up close. t is the place on it: across, and along. */
const KINDS = {
  stem: 'float h=texture2D(uN,vec2(t.x*2.,t.y*.22)).x;diffuseColor.rgb*=.50+1.0*(h*.65+texture2D(uN,vec2(t.x*4.,t.y*.5)+.3).y*.35);',
  leaf: 'float x=abs(t.x-.5)*2.,rib=1.-smoothstep(.02,.16,x),q=fract(t.y*7.5-x*1.5),v=(1.-smoothstep(.0,.13,abs(q-.5)))*smoothstep(1.,.3,x);float n=texture2D(uN,t*.6).x;diffuseColor.rgb*=(.74+.52*n)*(1.-.20*smoothstep(.72,1.,x));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.03,.05,.0),rib*.7+v*.35);glow=diffuseColor.rgb*.10;',
  petal: 'float n=texture2D(uN,vec2(t.x*1.3+.1,t.y*.16)).y,m=texture2D(uN,vec2(t.x*2.9,t.y*.22)+.4).x;diffuseColor.rgb*=.66+.50*n+.10*m;diffuseColor.rgb*=.42+.58*smoothstep(.0,.42,t.y);float x=abs(t.x-.5)*2.;diffuseColor.rgb*=1.-.22*(1.-smoothstep(.0,.10,x))*smoothstep(1.,.4,t.y);float w=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.);glow=diffuseColor.rgb*(.10+.20*w+uLit*(.12+.42*(1.-t.y)));',
  bark: 'float n=texture2D(uN,vec2(t.x*3.,t.y*.16)).x,m=texture2D(uN,vec2(t.x*7.,t.y*.42)+.2).y,c=pow(clamp(1.-abs(texture2D(uN,vec2(t.x*4.,t.y*.12)+.6).z-.5)*2.6,0.,1.),5.);diffuseColor.rgb*=clamp(.42+1.15*(n*.6+m*.4)-c*.45,.18,1.6);',
  apple: 'float n=texture2D(uN,vec2(t.x*4.,t.y*.35)).x,m=texture2D(uN,t*vec2(9.,5.)).y;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.42,.05),smoothstep(.56,.86,n)*.42*smoothstep(.0,.3,t.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.80,.42),smoothstep(.80,.90,m)*.35);glow=diffuseColor.rgb*.05;',
  jaw: 'float n=texture2D(uN,vec2(t.x*2.,t.y*1.2)).x,m=texture2D(uN,vec2(t.x*6.,t.y*.8)+.3).y;diffuseColor.rgb*=.66+.66*(n*.5+m*.5);glow=diffuseColor.rgb*.06;',
};
const LIT = { value: 0 }, RUSTLE = { value: 0 };
function plantMat(kind, o = {}) {
  const { lit = LIT, puffy = false, ...rest } = o, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0, ...rest }); if (rest.side !== THREE.DoubleSide) m.shadowSide = THREE.BackSide;      // or else the light draws a net of dots on it
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise() }, uLit: lit, uTime: SHARED.uTime, uRustle: RUSTLE });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;${puffy ? 'attribute vec3 iN;uniform float uTime,uRustle;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=uv;${puffy ? 'float pz=instanceMatrix[3].x*2.3+instanceMatrix[3].y*1.7;transformed+=normal*0.+vec3(sin(uTime*2.1+pz),cos(uTime*2.6+pz*1.3),sin(uTime*1.7-pz))*(.018+.10*uRustle)*length(position);' : ''}`);
    if (puffy) { s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*normalize(iN+normalize(mat3(instanceMatrix)*objectNormal)*.42);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;uniform sampler2D uN;uniform float uLit;${BUMPS[kind] ? BUMP + `float high(vec2 t){${BUMPS[kind]}}` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 glow=vec3(0.);{vec2 t=vT;${KINDS[kind]}}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (BUMPS[kind] ? '\n{float h0=high(vT);normal=bumpy(-vViewPosition,normal,vec2(high(vT+dFdx(vT))-h0,high(vT+dFdy(vT))-h0));}' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;');
  };
  m.customProgramCacheKey = () => 'plant' + kind + puffy; return m;
}

// ---------- sweeping a round section along a curve ----------
const T = V(), N = V(), B = V(), E = V(), Z = V(0, 0, 1);
/** Writes one strand into P (places), Q (normals) and U (across, along), from ring `at` on. off, twist, phase: how it winds around the curve. */
function sweep(P, Q, U, at, pts, n, sides, rad, off = 0, twist = 0, phase = 0, slide = 0) {
  let long = slide, k = at * (sides + 1);
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], u = i / (n - 1); T.subVectors(b, a); const l = T.length(); if (l > 1e-6) T.multiplyScalar(1 / l); else T.set(0, 1, 0);
    if (!i) { N.copy(Math.abs(T.z) > .9 ? E.set(1, 0, 0) : Z).cross(T).normalize(); } else { long += E.subVectors(p, a).length(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.copy(Z).cross(T); N.normalize(); } B.crossVectors(T, N);
    const R = rad(u, i), o = off ? off * R : 0, w = phase + long * twist, cx = p.x + (N.x * Math.cos(w) + B.x * Math.sin(w)) * o, cy = p.y + (N.y * Math.cos(w) + B.y * Math.sin(w)) * o, cz = p.z + (N.z * Math.cos(w) + B.z * Math.sin(w)) * o, r = off ? R * .64 : R;
    for (let j = 0; j <= sides; j++, k++) { const q = j / sides * TAU, c = Math.cos(q), s = Math.sin(q), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s; P[k * 3] = cx + x * r; P[k * 3 + 1] = cy + y * r; P[k * 3 + 2] = cz + z * r; Q[k * 3] = x; Q[k * 3 + 1] = y; Q[k * 3 + 2] = z; U[k * 2] = j / sides; U[k * 2 + 1] = long; }
  }
}
const tubeIndex = (I, at, n, sides) => { const m = sides + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = at * m + i * m + j, b = a + m; I.push(a, a + 1, b, a + 1, b + 1, b); } };
/** A vine that can be bent anew for every picture: a few strands wound around each other. */
class Rope {
  constructor(parent, mat, n, strands = 2, sides = 7, paint = (u, k) => toneOf(GREENS, .25 + u * .6 + k * .12)) {
    const m = sides + 1, size = n * m * strands; this.n = n; this.strands = strands; this.sides = sides; this.P = new Float32Array(size * 3); this.Q = new Float32Array(size * 3); this.U = new Float32Array(size * 2); const c = new Float32Array(size * 3), I = []; this.pts = many2(n, () => V());
    for (let k = 0; k < strands; k++) { tubeIndex(I, k * n, n, sides); for (let i = 0; i < n; i++) { const q = paint(i / (n - 1), k); for (let j = 0; j < m; j++) q.toArray(c, ((k * n + i) * m + j) * 3); } }
    const g = this.g = new THREE.BufferGeometry(); for (const [name, d, s] of [['position', this.P, 3], ['normal', this.Q, 3], ['uv', this.U, 2]]) g.setAttribute(name, new THREE.BufferAttribute(d, s).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; parent.add(this.mesh);
  }
  /** Call after filling in pts. rad(u): how thick it is there. */
  set(rad, twist = 5, slide = 0) { for (let k = 0; k < this.strands; k++) sweep(this.P, this.Q, this.U, k * this.n, this.pts, this.n, this.sides, rad, this.strands > 1 ? .60 : 0, twist, k / this.strands * TAU, slide); for (const a of ['position', 'normal', 'uv']) this.g.attributes[a].needsUpdate = true; this.mesh.visible = true; }
  /** The point at u (0 to 1), and which way it runs there. */
  at(u, out, dir) { const x = clamp(u, 0, 1) * (this.n - 1), i = Math.min(this.n - 2, Math.floor(x)); out.copy(this.pts[i]).lerp(this.pts[i + 1], x - i); if (dir) { dir.copy(this.pts[Math.min(this.n - 1, i + 2)]).sub(this.pts[Math.max(0, i - 1)]); if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0); dir.normalize(); } return out; }
  hide() { this.mesh.visible = false; }
}
/** Points on a smooth curve through a few given ones (Catmull-Rom). */
const curve = (keys, n) => new THREE.CatmullRomCurve3(keys.map(k => Array.isArray(k) ? V(...k) : k), false, 'centripetal').getPoints(n - 1);

// ---------- cutting leaves, petals, teeth and fruit ----------
const geo = (P, Q, U, C, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (I) g.setIndex(I); if (Q) g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); else g.computeVertexNormals(); return g; };
/** A sheet of a by b spots. f(u, v) says where each one is: u across (0 to 1), v along. */
function sheet(a, b, f, paint, D = { P: [], U: [], C: [], I: [] }) {
  const at = D.P.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const u = i / a, v = j / b; D.P.push(...f(u, v)); D.U.push(u, v); paint(u, v).toArray(D.C, D.C.length); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = at + j * (a + 1) + i, l = k + a + 1; D.I.push(k, k + 1, l, k + 1, l + 1, l); } return D;
}
const build = D => geo(D.P, null, D.U, D.C, D.I), white = col('#fff');
/** A pointed leaf, 1 long (up), folded a little along the middle and hanging over at the tip. */
const bladeAt = (w, droop, fold) => (u, v) => { const x = (u - .5) * 2, k = w * Math.sin(Math.PI * Math.min(1, v * .93 + .05) ** .78) ** .9 * (1 - v * .12); return [x * k, v - droop * .3 * v * v, Math.abs(x) * k * fold - droop * v * v + Math.sin(v * 9) * x * x * .012]; };
const leafGeo = (a, b, w = .27, droop = .26, fold = .42) => build(sheet(a, b, bladeAt(w, droop, fold), (u, v) => tone.setScalar(.80 + .30 * v)));
/** A bunch of leaves that all grow from one spot: the tree is made of these. */
function bunchGeo(n, a, b) { const R = dice(41), D = { P: [], U: [], C: [], I: [] }, M = new THREE.Matrix4(), q = V(), e = new THREE.Euler(), S = new THREE.Quaternion(); for (let i = 0; i < n; i++) { e.set(.55 + R() * .85, 0, 0); S.setFromEuler(e); const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i / n * TAU + R() * .7); M.compose(V(0, 0, 0), turn.multiply(S), V(1, 1, 1).multiplyScalar(.75 + R() * .5)); const f = bladeAt(.25, .30, .35), k = .80 + R() * .40; sheet(a, b, (u, v) => { q.set(...f(u, v)).applyMatrix4(M); return [q.x, q.y, q.z]; }, (u, v) => tone.setScalar(k * (.72 + .42 * v)), D); } return build(D); }
/** A tooth or thorn: 1 long, pointing up, a bit bent. */
function thornGeo(sides = 6, bend = .22) { const P = [], U = [], C = [], I = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= sides; i++) { const v = j / 4, a = i / sides * TAU, r = .5 * (1 - v) ** .8; P.push(Math.cos(a) * r + bend * v * v, v, Math.sin(a) * r); U.push(i / sides, v); C.push(1, 1, 1); } tubeIndex(I, 0, 5, sides); for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; return geo(P, null, U, C, I); }
/** One jaw of the flytrap: a deep shell, green outside and red inside, with long teeth along the rim. The hinge is at 0, the mouth points along +x. */
function jawGeo(shift) {
  const D = { P: [], U: [], C: [], I: [] }, wide = u => .47 * Math.sin(Math.PI * clamp(u * .90 + .05, 0, 1) ** .82) ** .62, high = u => .36 * Math.sin(Math.PI * clamp(u * .88 + .06, 0, 1) ** .86) ** .7, G1 = col('#2f7a1a'), G2 = col('#9ad03c'), R1 = col('#7d0a1c'), R2 = col('#f0506a'), R3 = col('#ff9aa0');
  const shell = (k, sink) => (a, v) => { const q = (a - .5) * 2, s = Math.sqrt(Math.max(0, 1 - q * q)); return [v * k + (1 - k) * .5, Math.max(0, high(v) * s * k - sink * s), Math.sign(q) * wide(v) * Math.abs(q) ** .9 * k]; };
  sheet(12, 12, shell(1, 0), (a, v) => { const q = Math.abs(a - .5) * 2; return tone.copy(G1).lerp(G2, clamp(q ** 3 * .9 + .25 * Math.sin(v * 24) ** 2 * (1 - q), 0, 1)); }, D); const cut = D.I.length; sheet(12, 12, shell(.93, .05), (a, v) => { const q = Math.abs(a - .5) * 2; return tone.copy(R1).lerp(R2, ease(q * 1.1)).lerp(R3, ease((q - .72) * 3.4)); }, D); for (let i = cut; i < D.I.length; i += 3) [D.I[i + 1], D.I[i + 2]] = [D.I[i + 2], D.I[i + 1]];
  sheet(24, 1, (a, v) => { const b = a < .5 ? a * 2 : 2 - a * 2, s = a < .5 ? 1 : -1, k = v ? .93 : 1; return [b * k + (1 - k) * .5, 0, s * wide(b) * k]; }, () => tone.set('#f4a0a0'), D);
  const cream = col('#fff3cf'), base = col('#cfe08a'); for (let i = 0; i < 17; i++) { const a = (i + .5 + shift) / 17.5, b = a < .5 ? a * 2 : 2 - a * 2, s = a < .5 ? 1 : -1; if (b < .16) continue; const L = .15 + .13 * Math.sin(Math.PI * Math.min(1, b)), bx = b, bz = s * wide(b) * .97, ox = b > .9 ? .5 : .12, oz = s * (b > .9 ? .1 : .38), at = D.P.length / 3, m = 6; for (let j = 0; j <= 4; j++) for (let k = 0; k < m; k++) { const v = j / 4, q = k / m * TAU, r = .030 * (1 - v) ** .75; D.P.push(bx + Math.cos(q) * r + ox * L * v * (1 - v * .7), -v * L + .01, bz + Math.sin(q) * r + oz * L * v * (1 - v * .8)); D.U.push(k / m, v); tone.copy(base).lerp(cream, Math.min(1, v * 3)).toArray(D.C, D.C.length); } for (let j = 0; j < 4; j++) for (let k = 0; k < m; k++) { const p = at + j * m + k, q = at + j * m + (k + 1) % m; D.I.push(p, q, p + m, q, q + m, p + m); } }
  return build(D);
}
/** An apple, 1 from its middle to its side, with a stalk and a leaf. */
function appleGeo(a, b) {
  const red = col('#c4121a'), deep = col('#7c0610'), gold = col('#e8a02c'), D = sheet(a, b, (u, v) => { const t = v * Math.PI, q = u * TAU, r = Math.sin(t) * (1 + .13 * Math.cos(t)) * (1 + .035 * Math.cos(q * 5) * v * v), y = Math.cos(t) * .92 - .30 * Math.exp(-((t / .42) ** 2)) + .16 * Math.exp(-(((Math.PI - t) / .34) ** 2)); return [Math.cos(q) * r, y, -Math.sin(q) * r]; }, (u, v) => tone.copy(red).lerp(gold, Math.exp(-((v / .13) ** 2)) * .9).lerp(deep, ease((v - .62) * 2) * .55));
  const at = D.P.length / 3, P = [], Q = [], U = [], n = 6, s = 5; sweep(P, Q, U, 0, curve([[0, .50, 0], [.03, .85, 0], [.13, 1.16, .02]], n), n, s, u => .055 + .03 * u); const I = []; tubeIndex(I, 0, n, s); D.P.push(...P); D.U.push(...U); for (let i = 0; i < P.length / 3; i++) tone.set('#4a2c16').toArray(D.C, D.C.length); D.I.push(...I.map(i => i + at));
  const M = new THREE.Matrix4().compose(V(.05, .92, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, .5, -1.15)), V(.85, .85, .85)), f = bladeAt(.27, .3, .4), q = V(); sheet(4, 5, (u, v) => { q.set(...f(u, v)).applyMatrix4(M); return [q.x, q.y, q.z]; }, (u, v) => tone.copy(LEAF[1]).lerp(LEAF[3], v * .7), D); return build(D);
}
/** A piece of an apple: red skin, pale flesh. */
function sliceGeo() { const D = { P: [], U: [], C: [], I: [] }, skin = col('#c4121a'), flesh = col('#fff0c4'), A = 1.7; sheet(5, 6, (u, v) => { const t = v * Math.PI, q = u * A; return [Math.cos(q) * Math.sin(t), Math.cos(t) * .9, -Math.sin(q) * Math.sin(t)]; }, () => tone.copy(skin), D); for (const [q, s] of [[0, 1], [A, -1]]) sheet(3, 6, (u, v) => { const t = v * Math.PI, r = Math.sin(t) * (s > 0 ? u : 1 - u); return [Math.cos(q) * r, Math.cos(t) * .9, -Math.sin(q) * r]; }, (u, v) => tone.copy(flesh).lerp(skin, (s > 0 ? u : 1 - u) > .9 ? .6 : 0), D); return build(D).translate(-.4, 0, .3); }

// ---------- the giant tree ----------
/** Where everything on the tree is. x: to the side he swings on. The bar he hangs from comes out toward the camera, and its middle is where the rules say it is. */
function treeParts(small) {
  const U = ULTS.orchard, R = dice(97), bx = U.side, by = U.branch, P = [], Q = [], W = [], C = [], I = []; let rings = 0; const sides = small ? 9 : 13, m = sides + 1, moss = col('#4f7a2a');
  const limb = (keys, n, rad, look = .5) => { const p = [], q = [], u = [], c = curve(keys, n); sweep(p, q, u, 0, c, n, sides, rad); const i0 = []; tubeIndex(i0, 0, n, sides); I.push(...i0.map(i => i + rings * m)); P.push(...p); Q.push(...q); W.push(...u); for (let i = 0; i < p.length / 3; i++) { const ring = Math.floor(i / m); toneOf(BARK, look + .10 * Math.sin(ring * 1.3 + rings)).lerp(moss, clamp(q[i * 3 + 1] * .55 + (.5 - p[i * 3 + 1]) * .35, 0, .55) * .8); tone.toArray(C, C.length); } rings += n; return c; };
  const flare = u => .37 + .42 * (1 - u) ** 5 + .05 * Math.sin(u * 13);
  limb([[-.05, -.5, -1.25], [-.12, .8, -1.25], [.06, 2.0, -1.32], [.02, 3.4, -1.28], [-.05, 5.2, -1.35]], small ? 14 : 22, u => flare(u) * (1 - .35 * u * u));
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, r = .95 + R() * .45; limb([[Math.cos(a) * .22, .95, -1.25 + Math.sin(a) * .2], [Math.cos(a) * .52, .30, -1.25 + Math.sin(a) * .42], [Math.cos(a) * r, .03, -1.25 + Math.sin(a) * r * .72], [Math.cos(a + .2) * (r + .4), -.25, -1.25 + Math.sin(a + .2) * (r + .4) * .72]], 9, u => .25 * (1 - u) + .05, .3); }
  const arms = [[[0, 3.1, -1.3], [-.7, 3.95, -1.2], [-1.5, 4.7, -1.1], [-2.5, 5.25, -.95]], [[0, 3.4, -1.3], [.7, 4.5, -1.35], [1.5, 5.3, -1.35], [2.7, 5.7, -1.1]], [[0, 3.9, -1.3], [.45, 5.0, -1.4], [.9, 6.0, -1.45], [1.1, 6.8, -1.4]], [[0, 4.1, -1.3], [-.5, 5.2, -1.45], [-.9, 6.3, -1.5], [-1.0, 7.0, -1.4]]]; arms.forEach(k => limb(k, small ? 9 : 13, u => .22 * (1 - u * .72)));
  const bar = limb([[-.02, 2.55, -1.28], [.45, 3.25, -1.02], [.98, 3.92, -.55], [bx - .30, by - .05, -.10], [bx, by, 0], [bx + .42, by + .05, .02], [bx + 1.0, by + .30, -.04], [bx + 1.45, by + .62, -.12]], small ? 18 : 28, u => .27 - .19 * Math.min(1, u * 1.25) - .03 * u, .72);
  const wood = geo(P, Q, W, C, I);
  // the crown: round masses, a dark core in each, and bunches of leaves all over them
  const balls = [[0, 6.35, -1.5, 1.55], [-1.75, 5.75, -1.3, 1.2], [1.95, 6.15, -1.25, 1.2], [-.95, 7.2, -1.5, 1.2], [1.0, 7.35, -1.5, 1.25], [-2.85, 5.35, -1.0, .82], [3.05, 5.85, -.95, .86], [-.75, 5.32, -.75, .72], [.62, 5.62, -.75, .74], [bx + 1.45, by + .70, -.10, .36], [bx + .85, by + .38, -.02, .20]], core = { P: [], U: [], C: [], I: [] };
  balls.forEach(([x, y, z, r], b) => { if (r < .4) return; sheet(12, 9, (u, v) => { const a = -u * TAU, t = v * Math.PI, k = r * .80 * (1 + .10 * Math.sin(a * 3 + b) * Math.sin(t * 4)); return [x + Math.cos(a) * Math.sin(t) * k, y + Math.cos(t) * k, z + Math.sin(a) * Math.sin(t) * k]; }, (u, v) => tone.set('#0f3208').lerp(LEAF[0], (1 - v) * .5), core); });
  const spots = [], hang = [], n = small ? 300 : 620, area = balls.reduce((s, b) => s + b[3] ** 2, 0); balls.forEach(([x, y, z, r], b) => { const c = Math.max(7, Math.round(n * r * r / area)); for (let i = 0; i < c; i++) { const h = 1 - 2 * (i + .5) / c, a = i * 2.39996 + b, s = Math.sqrt(1 - h * h), d = V(Math.cos(a) * s, h, Math.sin(a) * s); if (d.z < -.55 && r > .4) continue; const k = r * (.80 + .22 * R()), p = V(x, y, z).addScaledVector(d, k); if (r > .4 && balls.some((q, j) => j !== b && q[3] > .4 && Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) < q[3] * .72)) continue; const light = clamp(.30 + d.y * .34 + (y - 5.4) * .09 + (R() - .5) * .30, 0, 1); spots.push({ p, d, light, size: (.40 + R() * .20) * (r < .4 ? .55 : small ? 1.22 : 1), turn: R() * TAU, wait: clamp((p.y - 4.4) / 3.6, 0, 1) * .55 + R() * .2 }); if (r > .4 && d.y < .15 && d.y > -.85 && d.z > .1 && hang.length < 26 && R() < .34 && hang.every(q => q.distanceTo(p) > .62)) hang.push(p.clone().addScaledVector(d, .26).add(V(0, -.14, .12))); } });
  return { wood, core: build(core), spots, hang };
}

// ---------- pollen, scent, juice ----------
const MV = 'attribute vec4 iP,iC,iR;varying vec2 v;varying vec4 vC;varying vec2 vK;void main(){v=position.xy*2.;vC=iC;vK=iR.zw;vec2 a=iR.xy;float l=length(a);a/=max(l,1e-4);vec2 o=v*iP.w*vec2(max(l,1.),1.);gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(a*o.x+vec2(-a.y,a.x)*o.y,0.,0.));}';
const MF = `varying vec2 v;varying vec4 vC;varying vec2 vK;uniform sampler2D uN,uM;uniform float uTime;
void main(){float r=length(v);if(r>1.)discard;vec3 C=vC.rgb;float cov=0.,al=0.;
if(vK.x<.5){float g=1.-r*r;cov=(g*g*g*.55+exp(-r*r*22.)*1.4)*vC.a;}
else if(vK.x<1.5){vec2 q=v*.17+vec2(vK.y*7.3,vK.y*3.1);float n=texture2D(uM,q+vec2(0.,uTime*.02)).x*.65+texture2D(uN,q*1.6).y*.35,d=(1.-r)*1.15+(n-.5)*1.3;cov=smoothstep(0.,1.05,d)*vC.a;al=cov*.42;C*=.55+.75*n;}
else{float s=r;cov=al=(1.-smoothstep(.78,1.,s))*vC.a;float h=smoothstep(.5,.05,length(v-vec2(-.3,.3)));C=C*(.55+.55*(1.-s))+h*.6;}
if(cov<.002)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,al);}`;
export const DOT = 0, HAZE = 1, JUICE = 2;
const EDGES = `if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;`;

export function makeNature(scene, flow, circle, renderer, small) {
  let K = null, clock = 0; const { light, shine } = flow, O = new THREE.Object3D(), C = new THREE.Color(), M = new THREE.Matrix4(), p1 = V(), p2 = V(), p3 = V(), d1 = V(), d2 = V(), d3 = V(), n1 = V(), H = V(), G = V(), q1 = new THREE.Quaternion();
  const each = (g, mat, n, order = 0, shadow = true) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.renderOrder = order; m.setColorAt(0, C.setRGB(1, 1, 1)); m.count = 0; m.visible = false; m.castShadow = shadow; m.receiveShadow = false; scene.add(m); return { m, n: 0, max: n }; };
  const put = (L, c) => { if (L.n >= L.max) return; O.updateMatrix(); L.m.setMatrixAt(L.n, O.matrix); L.m.setColorAt(L.n++, c); }, send = L => { L.m.count = L.n; L.m.visible = L.n > 0; if (L.n) { L.m.instanceMatrix.needsUpdate = L.m.instanceColor.needsUpdate = true; } L.n = 0; };

  /** Everything is made the first time a Nature golem shows up. */
  function ready() {
    if (K) return K; K = {}; const stem = plantMat('stem', { roughness: .55 }), leafM = plantMat('leaf', { side: THREE.DoubleSide, roughness: .48 });
    K.stem = stem; K.leaf = each(leafGeo(4, 6), leafM, 420); K.thorn = each(thornGeo(), plantMat('jaw', { roughness: .4 }), 140);
    // flytraps
    const jawM = plantMat('jaw', { roughness: .36, side: THREE.DoubleSide }), up = jawGeo(0), down = jawGeo(.5);
    K.traps = many2(4, () => { const root = new THREE.Group(), head = new THREE.Group(), a = new THREE.Mesh(up, jawM), b = new THREE.Mesh(down, jawM); b.scale.y = -1; for (const m of [a, b]) { m.castShadow = true; head.add(m); } root.add(head); root.visible = false; root.rotation.order = 'YZX'; scene.add(root); return { root, head, a, b, rope: new Rope(scene, stem, 18, 3, 7), yaw: 0, open: .4, p: null, at: V() }; });
    // vines
    K.swings = many2(2, () => new Rope(scene, stem, 34, 3, 6)); K.grabs = many2(2, () => new Rope(scene, stem, 110, 3, 7, (u, k) => toneOf(GREENS, .10 + u * .55 + k * .14))); K.sprigs = many2(9, i => { const R = dice(i * 77 + 5); return R; });
    // flowers
    const middle = new THREE.SphereGeometry(1, 20, 14), mc = []; for (let i = 0; i < middle.attributes.position.count; i++) toneOf([col('#7a3a06'), col('#e89a14'), col('#ffe27a')], .5 + middle.attributes.position.getY(i) * .5).toArray(mc, i * 3); middle.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
    K.stamen = each(thornGeo(5, .3), plantMat('stem', { roughness: .5 }), 90); K.flowers = many2(3, () => bloomMesh(stem, middle)); K.ring = many2(2, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ringMat()); m.renderOrder = 1; m.visible = false; scene.add(m); return m; }); K.streams = many2(2, i => new Stream(i ? ['#7ade3a', '#e8ffb0'] : ['#ff3d92', '#ffd6ea']));
    // the tree
    const X = treeParts(small), tree = K.tree = new THREE.Group(), crown = K.crown = new THREE.Group(); tree.visible = false; scene.add(tree); tree.add(crown); crown.position.set(0, 3, -1.28); const wood = new THREE.Mesh(X.wood, plantMat('bark', { roughness: .9 })), core = new THREE.Mesh(X.core, plantMat('leaf', { roughness: .8, side: THREE.DoubleSide })); core.position.set(0, -3, 1.28); wood.castShadow = wood.receiveShadow = core.castShadow = true; tree.add(wood); crown.add(core); K.core = core; K.wood = wood;
    const bunch = bunchGeo(small ? 6 : 7, 2, small ? 2 : 3), iN = new Float32Array(X.spots.length * 3); X.spots.forEach((s, i) => V(s.d.x, s.d.y + .25, s.d.z).normalize().toArray(iN, i * 3)); bunch.setAttribute('iN', new THREE.InstancedBufferAttribute(iN, 3)); K.spots = X.spots; const leaves = K.leaves = new THREE.InstancedMesh(bunch, plantMat('leaf', { side: THREE.DoubleSide, roughness: .55, puffy: true }), X.spots.length); leaves.frustumCulled = false; leaves.castShadow = !small; leaves.position.copy(core.position); X.spots.forEach((s, i) => { s.q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), s.d).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s.turn)); leaves.setColorAt(i, toneOf(LEAF, s.light)); }); crown.add(leaves);
    const fruit = plantMat('apple', { roughness: .24, side: THREE.DoubleSide }); K.hang = X.hang; K.apples = each(appleGeo(small ? 12 : 18, small ? 8 : 12), fruit, 52); K.big = many2(2, () => { const m = new THREE.Mesh(K.bigG ||= appleGeo(32, 22), fruit); m.castShadow = true; m.visible = false; scene.add(m); return m; }); K.slices = each(sliceGeo(), plantMat('jaw', { roughness: .4, side: THREE.DoubleSide }), 70); K.marks = many2(9, () => circle());
    // loose leaves and petals, pollen, scent and juice
    K.petal = each(leafGeo(3, 4, .42, .2, .3), plantMat('petal', { side: THREE.DoubleSide, roughness: .5 }), 70, 0, false); K.bits = many2(small ? 110 : 190, () => ({ life: 0, q: new THREE.Quaternion(), w: V() })); K.bit = 0; K.chunks = many2(64, () => ({ life: 0, q: new THREE.Quaternion(), w: V() })); K.chunk = 0;
    const n = K.motes = { N: small ? 170 : 340, at: 0 }, quad = new THREE.PlaneGeometry(1, 1), g = n.g = new THREE.InstancedBufferGeometry(), attr = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n.N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.index = quad.index; g.setAttribute('position', quad.attributes.position); n.P = attr('iP'); n.C = attr('iC'); n.R = attr('iR'); n.list = many2(n.N, () => ({ life: 0 }));
    n.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime }, vertexShader: MV, fragmentShader: MF })); n.m.frustumCulled = false; n.m.renderOrder = 6; scene.add(n.m); return K;
  }

  // ---------- small things that fly ----------
  /** One mote. kind: DOT glows, HAZE is a soft cloud, JUICE is a drop. to: a point (function) it is drawn to. */
  function mote(kind, x, y, z, vx, vy, vz, size, life, color, o = {}) { const n = ready().motes, p = n.list[n.at = (n.at + 1) % n.N]; C.set(color); Object.assign(p, { kind, x, y, z, vx, vy, vz, size, life, max: life, r: C.r, g: C.g, b: C.b, k: o.k ?? 1, grow: o.grow ?? 1, drag: o.drag ?? 0, g2: o.g ?? 0, turb: o.turb ?? 0, to: o.to || null, pull: o.pull ?? 0, stretch: o.stretch ?? 0, seed: Math.random(), a: rnd(0, TAU), spin: o.spin ?? 0 }); return p; }
  /** Leaves (or petals) thrown about. dir: which way (radians, 0 = right). */
  function leaves(x, y, n, speed = 4, o = {}) {
    ready(); const list = o.petals ? PINKS : LEAF; for (let i = Math.ceil(n * (small ? .6 : 1)); i--;) { const b = K.bits[K.bit = (K.bit + 1) % K.bits.length], a = o.dir === undefined ? rnd(.1, 3.04) : o.dir + rnd(-1, 1) * (o.spread ?? .8), k = speed * rnd(.3, 1.15); Object.assign(b, { x: x + rnd(-1, 1) * (o.wide ?? .15), y: y + rnd(-1, 1) * (o.tall ?? .15), z: (o.z ?? .1) + rnd(-1, 1) * (o.deep ?? .3), vx: Math.cos(a) * k, vy: Math.sin(a) * k + (o.up ?? .8), vz: rnd(-.5, .6) * k, size: (o.size ?? 1) * rnd(.13, .25), life: rnd(1.1, 2.2) * (o.long ?? 1), petal: !!o.petals, seed: rnd(0, 9), c: toneOf(list, o.petals ? rnd(.35, 1) : rnd(.1, 1)).clone() }); b.max = b.life; b.q.random(); b.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 9)); }
  }
  /** Leaves with a breath of green light: what Nature is made of. */
  function puff(x, y, n, speed = 4, o = {}) { leaves(x, y, n * .55, speed, o); for (let i = Math.ceil(n * .5); i--;) { const a = o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .8), k = speed * rnd(.3, 1.2); mote(DOT, x + rnd(-1, 1) * .12, y + rnd(-1, 1) * .12, rnd(-.1, .4), Math.cos(a) * k, Math.sin(a) * k + .4, 0, rnd(.04, .11) * (o.size ?? 1), rnd(.35, .9), Math.random() < .5 ? '#c8ff6a' : '#6ed02c', { drag: 2.4, turb: 5, k: .9 }); } }
  const petals = (x, y, n, speed = 3, o = {}) => leaves(x, y, n, speed, { ...o, petals: true });
  /** An apple bursts. */
  function splat(x, y, big) {
    ready(); const k = big ? 2.3 : 1; for (let i = big ? 14 : 5; i--;) { const c = K.chunks[K.chunk = (K.chunk + 1) % K.chunks.length], a = rnd(.25, 2.9), s = rnd(2.2, 5) * (big ? 1.5 : 1); Object.assign(c, { x: x + rnd(-.15, .15) * k, y: y + rnd(0, .2) * k, z: rnd(-.1, .3) * k, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(-.4, .7) * s * .6, size: rnd(.13, .22) * (big ? 1.75 : 1), life: rnd(.9, 1.6) }); c.q.random(); c.w.set(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)); }
    for (let i = big ? 46 : 15; i--;) { const a = rnd(.1, 3.04), s = rnd(1.5, 6) * (big ? 1.4 : 1); mote(JUICE, x + rnd(-.1, .1) * k, y + rnd(0, .15), rnd(0, .4), Math.cos(a) * s, Math.sin(a) * s, 0, rnd(.018, .05) * (big ? 1.5 : 1), rnd(.35, .8), Math.random() < .7 ? '#ffe9a0' : '#ff5a4a', { g: 13, stretch: .14 }); }
    mote(HAZE, x, y + .1, .3, 0, .6, 0, .55 * k, .5, '#ffe2a0', { grow: 1.9, k: .55 }); leaves(x, y, big ? 14 : 3, big ? 5 : 3);
  }

  // ---------- the flower ----------
  const RINGS = [[9, 1.62, .47, .16, 1.18, .72], [8, 1.28, .42, .11, .86, .62], [6, .84, .34, .06, .46, .50]], PA = small ? 4 : 6, PB = small ? 8 : 13;      // how many petals, how long, how wide, how far from the middle, and how far they open: at the foot, and more towards the tip
  function bloomMesh(stem, middle) {
    const count = RINGS.reduce((s, r) => s + r[0], 0), size = count * (PA + 1) * (PB + 1), g = new THREE.BufferGeometry(), P = new Float32Array(size * 3), Q = new Float32Array(size * 3), U = [], c = [], I = []; let k = 0; const R = dice(311);
    RINGS.forEach(([n], r) => { for (let i = 0; i < n; i++) { const shade = .92 + R() * .16; for (let b = 0; b <= PB; b++) for (let a = 0; a <= PA; a++) { const u = a / PA, v = 1 - (1 - b / PB) ** 1.3, x = Math.abs(u - .5) * 2; U.push(u, v); toneOf(PINKS, .16 + v * .50 + r * .03 + x * x * .22 * v + ease((v - .72) * 3.4) * .22).multiplyScalar(shade).toArray(c, c.length); if (a < PA && b < PB) { const q = k + b * (PA + 1) + a, l = q + PA + 1; I.push(q, q + 1, l, q + 1, l + 1, l); } } k += (PA + 1) * (PB + 1); } });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(I);
    const lit = { value: 0 }, m = new THREE.Mesh(g, plantMat('petal', { side: THREE.DoubleSide, roughness: .5, lit })), heart = new THREE.Mesh(middle, plantMat('petal', { roughness: .6, lit })), root = new THREE.Group(); for (const o of [m, heart]) { o.frustumCulled = false; o.castShadow = true; root.add(o); } root.visible = false; scene.add(root); return { root, g, P, Q, m, heart, lit, rope: new Rope(scene, stem, 20, 3, 8), q: null };
  }
  /** Puts every petal where it belongs. open: 0 is a bud, 1 is wide open. breath: they rise and fall while it drinks. */
  function petalsAt(F, open, breath, time) {
    let k = 0; const { P, Q } = F, row = PA + 1;
    RINGS.forEach(([n, L, W, r0, a0, a1], r) => {
      const o = ease(clamp(open * 1.5 - r * .22, 0, 1)), foot = mix(.50 - r * .12, a0, o) + breath * .10, curl = mix(-1.02 + r * .20, a1, o) - breath * .12, len = L * mix(.72, 1, o), wide = W * mix(.86, 1, o), cup = mix(.55, .20, o);
      for (let i = 0; i < n; i++) {
        const A = i / n * TAU + r * .37 + mix(.35, 0, o), ca = Math.cos(A), sa = Math.sin(A), wag = Math.sin(time * 1.7 + i * 2.1 + r) * .035 * o; let rr = r0, h = r * .05, at = k;
        for (let b = 0; b <= PB; b++) {
          const v = 1 - (1 - b / PB) ** 1.3, dv = b ? v - (1 - (1 - (b - 1) / PB) ** 1.3) : 0, ang = foot + wag + curl * v * (1 + .25 * v), s = Math.sin(ang), c = Math.cos(ang); if (b) { rr += s * len * dv; h += c * len * dv; } const w = wide * Math.sin(Math.PI * Math.min(1, v * .74 + .12)) ** .72 * Math.sqrt(Math.max(.012, 1 - Math.max(0, (v - .62) / .38) ** 2.4));
          for (let a = 0; a <= PA; a++, k++) { const x = (a / PA - .5) * 2, e = x * x, tw = x * w * (1 - e * .06), ruff = Math.sin(v * 13 + i * 2.4 + x * 2) * .035 * e * v * o, inn = cup * w * e * .9 + ruff, notch = -((Math.max(0, v - .7) / .3) ** 2) * e * .10 * L, R2 = rr - c * inn + s * notch, H2 = h + s * inn + c * notch; P[k * 3] = ca * R2 - sa * tw; P[k * 3 + 1] = H2; P[k * 3 + 2] = sa * R2 + ca * tw; }
        }
        for (let b = 0; b <= PB; b++) for (let a = 0; a <= PA; a++) { const q = at + b * row + a, u1 = at + b * row + Math.min(PA, a + 1), u0 = at + b * row + Math.max(0, a - 1), v1 = at + Math.min(PB, b + 1) * row + a, v0 = at + Math.max(0, b - 1) * row + a, ux = P[u1 * 3] - P[u0 * 3], uy = P[u1 * 3 + 1] - P[u0 * 3 + 1], uz = P[u1 * 3 + 2] - P[u0 * 3 + 2], vx = P[v1 * 3] - P[v0 * 3], vy = P[v1 * 3 + 1] - P[v0 * 3 + 1], vz = P[v1 * 3 + 2] - P[v0 * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; Q[q * 3] = nx / l; Q[q * 3 + 1] = ny / l; Q[q * 3 + 2] = nz / l; }
      }
    });
    F.g.attributes.position.needsUpdate = F.g.attributes.normal.needsUpdate = true;
  }
  const ringMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: 0 }, uHot: { value: 0 } }, vertexShader: 'varying vec2 v;varying vec3 vW;void main(){v=position.xz;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying vec3 vW;uniform sampler2D uM;uniform float uTime,uK,uHot;void main(){${EDGES}float r=length(v);if(r>1.)discard;float a=atan(v.y,abs(v.x)+abs(v.y)<1e-4?1.:v.x)/6.28319,n=texture2D(uM,vec2(a*3.+r*.6,r*.7+uTime*.16)).x,m=texture2D(uM,vec2(a*5.-r*.5,r*1.2+uTime*.28)+.4).y,rim=smoothstep(.93,.97,r)*(1.-smoothstep(.985,1.,r)),soft1=smoothstep(.72,.98,r)*(1.-smoothstep(.985,1.,r)),st=smoothstep(.52,.86,n*.6+m*.4)*smoothstep(1.,.72,r)*smoothstep(.02,.35,r);
vec3 C=mix(vec3(1.,.10,.42),vec3(1.,.62,.84),clamp(rim+st*.6,0.,1.));float A=(rim*.95+soft1*.26+st*(.30+.35*uHot)+.10*(1.-r))*uK;if(A<.004)discard;gl_FragColor=vec4(C*(1.+uHot*.35),clamp(A,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /** Life on its way: three ribbons of light wound around one curve. */
  class Stream {
    constructor([a, b]) {
      const n = this.n = 30; this.P = new Float32Array(n * 2 * 3 * 3); const U = [], I = []; for (let s = 0; s < 3; s++) for (let i = 0; i < n; i++) { U.push(i / (n - 1) + s * 4, 0, i / (n - 1) + s * 4, 1); if (i < n - 1) { const k = (s * n + i) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); this.g.setIndex(I);
      this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: 0 }, uA: { value: col(a) }, uB: { value: col(b) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime,uK;uniform vec3 uA,uB;void main(){float s=floor(v.x/4.),u=v.x-s*4.,y=abs(v.y-.5)*2.,n=texture2D(uM,vec2(u*.9-uTime*.9+s*.37,v.y*.25+s*.21)).x,m=texture2D(uM,vec2(u*2.1-uTime*1.7+s*.6,.3+s*.2)).y,d=1.-y-(1.-n)*.45;float c=smoothstep(0.,.55,d),k=smoothstep(.35,.95,d+m*.25);float e=smoothstep(0.,.10,u)*smoothstep(1.,.90,u),A=c*(.35+.65*n)*e*uK;if(A<.003)discard;gl_FragColor=vec4(mix(uA,uB*1.25,k),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*A,A*.30);}` })); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; scene.add(this.m); this.k = 0;
    }
    /** From a to b, in a bow. k: how strong. */
    set(a, b, k, high, time) {
      this.k += (k - this.k) * .16; const on = this.k > .02; this.m.visible = on; if (!on) return; this.m.material.uniforms.uK.value = Math.min(1, this.k); const n = this.n, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy) || 1;
      for (let s = 0; s < 3; s++) for (let i = 0; i < n; i++) { const u = i / (n - 1), h = Math.sin(u * Math.PI), w = u * 7 - time * 5 + s * 2.094, r = h * (.21 + .07 * Math.sin(time * 2 + s)) + .03, x = a.x + dx * u + Math.cos(w) * r * -dy / l, y = a.y + dy * u + high * h * h + Math.cos(w) * r, z = a.z + dz * u + Math.sin(w) * r + .25 * h, k2 = (s * n + i) * 6, t = .050 + .035 * h, sl = high * 2 * h * Math.cos(u * Math.PI) * Math.PI, tx = dx, ty = dy + sl, tl = Math.hypot(tx, ty) || 1, sx = -ty / tl * t, sy = tx / tl * t; this.P[k2] = x + sx; this.P[k2 + 1] = y + sy; this.P[k2 + 2] = z; this.P[k2 + 3] = x - sx; this.P[k2 + 4] = y - sy; this.P[k2 + 5] = z; }
      this.g.attributes.position.needsUpdate = true;
    }
  }

  // ---------- putting leaves on things ----------
  /** One leaf. at: where it grows. dir: which way it points. face: which way its top looks. */
  function leaf(at, dir, face, size, wide, color, L = K.leaf) { d2.copy(dir).normalize(); n1.copy(face).addScaledVector(d2, -face.dot(d2)); if (n1.lengthSq() < 1e-6) n1.set(0, 0, 1).addScaledVector(d2, -d2.z); n1.normalize(); d3.crossVectors(d2, n1); M.makeBasis(d3, d2, n1); O.position.copy(at); O.quaternion.setFromRotationMatrix(M); O.scale.set(size * wide, size, size); put(L, color); }
  /** Leaves in pairs along a vine. from, to: which part of it. flap: how much they shake. */
  function sprout(rope, n, from, to, size, rad, flap, seed, below = -9) { for (let i = 0; i < n; i++) { const s = Math.sin(seed * 12.9 + i * 78.2) * 43758.5, f = s - Math.floor(s), u = from + (to - from) * (i + f * .8) / n; rope.at(u, p3, T); if (p3.y < below) continue; const a = i * 2.4 + seed + Math.sin(clock * 3 + i) * .10 + flap * Math.sin(clock * 23 + i * 1.9); E.set(-T.y, T.x, 0); if (E.lengthSq() < 1e-5) E.set(1, 0, 0); E.normalize(); B.crossVectors(T, E); d1.copy(E).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); H.copy(p3).addScaledVector(d1, rad * .8); G.copy(d1).multiplyScalar(.9).addScaledVector(T, .55); N.copy(T).addScaledVector(d1, -.4); leaf(H, G, N, size * (.7 + f * .6), 1, toneOf(LEAF, .25 + f * .7)); } }

  // ---------- one picture ----------
  function drawTraps(w, dt) {
    const A = ABILITIES.chomper; K.traps.forEach(t => { if (t.p && !w.plants.includes(t.p) && !w.plants.some(p => p.by === t.p.by && Math.abs(p.x - t.p.x) < .01)) t.p = null; });
    const free = [...K.traps]; w.plants.forEach(p => { let i = free.findIndex(t => t.p && t.p.by === p.by && Math.abs(t.p.x - p.x) < .01); if (i < 0) i = free.findIndex(t => !t.p); if (i < 0) return; const t = free.splice(i, 1)[0], fresh = !t.p; t.p = p; if (fresh) { t.yaw = p.face > 0 ? 0 : Math.PI; t.open = .1; }
      const g = back(p.t / A.grow, 1.2), left = A.life - p.t, dry = clamp(1 - left / 20, 0, 1), k = Math.max(.02, g * (1 - dry ** 2)), foe = w.f[1 - p.by], y0 = ground(p.x), L = p.lunge, s = p.face, z0 = -.12;
      // where the head is: swaying, drawn back, then out and shut
      let hx = s * (.30 + .06 * Math.sin(clock * 2.2)), hy = 1.32 + .06 * Math.sin(clock * 3.1), open = .42 + .10 * Math.sin(clock * 3.1), aim = clamp(Math.atan2(foe.y + 1.15 - 1.3, Math.max(.6, Math.abs(foe.x - p.x))), -.5, .6);
      if (L > 0 && L < A.wind) { const e = ease(L / 9); hx -= s * .55 * e; hy += .22 * e; open += (1.35 - open) * e; aim = mix(aim, .10, e); }
      else if (L >= A.wind) { const n = L - A.wind, go = ease((n + 1) / 3), home = ease((n - 9) / 11), tx = s * Math.max(.2, (p.far ?? 1.6) - .55), ty = (p.high ?? 1.1); hx = mix(mix(hx - s * .55, tx, go), hx, home); hy = mix(mix(hy + .2, ty, go), hy, home); open = n < 2 ? 1.35 * (1 - go) : mix(.05 + (n < 9 ? .10 * Math.abs(Math.sin(n * 1.1)) : 0), open, home); aim = mix(aim, 0, .5); }
      hx = hx * k; hy = mix(.12, hy, k) - dry * .5; t.at.set(p.x + hx, y0 + hy, z0 + .10); const want = s > 0 ? 0 : Math.PI; t.yaw += (want - t.yaw) * (1 - Math.exp(-14 * dt)); t.open += (open - t.open) * (L >= A.wind && L < A.wind + 4 ? .85 : 1 - Math.exp(-16 * dt));
      const size = .92 * k, side = s > 0 ? -.30 : .30; t.root.visible = true; t.root.position.copy(t.at); t.root.rotation.set(0, t.yaw + side, aim); t.root.scale.setScalar(size); t.a.rotation.z = t.open * .62; t.b.rotation.z = -t.open * .55;
      // the stem goes from the floor to the back of the head
      p1.set(p.x, y0 - .08, z0); p2.set(Math.cos(t.yaw) * Math.cos(aim), Math.sin(aim), 0); const pts = t.rope.pts, n = pts.length, reach = Math.hypot(hx, hy); for (let i = 0; i < n; i++) { const u = i / (n - 1), a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3, bx = p.x - s * .38 * k, by = y0 + reach * .55, cx = t.at.x - p2.x * reach * .42, cy = t.at.y - p2.y * reach * .42 - .02; pts[i].set(a * p1.x + b * bx + c * cx + d * (t.at.x + p2.x * .04), a * p1.y + b * by + c * cy + d * t.at.y, z0 + d * .10); } t.rope.set(u => (.105 - .035 * Math.sin(u * 3)) * k + .012 * k * Math.sin(u * 30), 4.5);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + p.x, big = i % 2; H.set(p.x + Math.cos(a) * .06, y0 + .03, z0 + Math.sin(a) * .06); d1.set(Math.cos(a), big ? .75 : .32, Math.sin(a) * .9); N.set(-Math.cos(a) * .6, 1, -Math.sin(a) * .6); leaf(H, d1, N, (big ? .62 : .80) * k * (1 - dry * .4), .95, toneOf(LEAF, .2 + .07 * i).lerp(WITHER, dry * .8)); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; d1.set(-.45, Math.cos(a), Math.sin(a)).applyQuaternion(t.root.quaternion); N.set(-1, 0, 0).applyQuaternion(t.root.quaternion).negate(); H.copy(t.at).addScaledVector(p2, .10 * k); leaf(H, d1, N, .34 * k, 1.2, toneOf(LEAF, .45 + (i % 3) * .15).lerp(WITHER, dry * .8)); }
      sprout(t.rope, 4, .25, .8, .26 * k, .10 * k, 0, p.x);
    });
    free.forEach(t => { t.p = null; t.root.visible = false; t.rope.hide(); });
  }
  function drawSwings(w, golems) {
    K.swings.forEach((r, i) => {
      const s = w.swings[i]; if (!s) return r.hide(); const g = golems[s.by], f = w.f[s.by], th = s.a * s.dir, gone = s.free ? ease((s.free - 14) / 32) * 7 : 0, down = Math.min(1, (s.t + 1) / 5), px = s.x, py = s.y + gone + .3; p2.set(px + Math.sin(th) * (s.R - 2.1), s.y - Math.cos(th) * (s.R - 2.1) + gone, 0); if (!s.free && g) { g.tip(p2, 'fist', 'N'); g.tip(p3, 'fist', 'F'); p2.lerp(p3, .5); } s.hx = undefined;
      const tail = 1.15, L = Math.hypot(p2.x - px, p2.y - py) || 1, nx = (p2.y - py) / L, ny = -(p2.x - px) / L, bow = clamp(s.v * s.dir * s.R * 1.6, -.75, .75) * (s.free ? 1.4 : 1), n = r.pts.length, all = L + tail, hand = L / all;
      for (let k = 0; k < n; k++) { const u = k / (n - 1) * (s.free ? 1 : down), q = u / hand; if (q <= 1) { const b = Math.sin(q * Math.PI) * bow + Math.sin(q * 11 + clock * (s.free ? 16 : 5)) * (s.free ? .10 : .025) * q; r.pts[k].set(px + (p2.x - px) * q + nx * b, py + (p2.y - py) * q + ny * b, Math.sin(q * 5) * .04 * (1 - q)); } else { const d = (u - hand) * all, lag = clamp(-s.v * s.dir * 14, -1.1, 1.1) * d * d * .55; r.pts[k].set(p2.x + (p2.x - px) / L * d * .55 + lag, p2.y - d * .9 + Math.abs(lag) * .2, Math.sin(d * 4 + clock * 6) * .05); } }
      r.set(u => .066 * (1 - .55 * Math.max(0, u - hand) / (1 - hand)) + .012 * Math.sin(u * 60), 6); sprout(r, small ? 14 : 24, .22, .985, .30, .06, Math.min(.5, Math.abs(s.v) * 5), 3); if (!s.free && down > .9) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + clock * .4; H.copy(p2).add(p3.set(0, -.16, 0)); d1.set(Math.cos(a), -.5, Math.sin(a)); leaf(H, d1, N.set(0, 1, 0), .24, 1, toneOf(LEAF, .5 + k * .08)); }
    });
  }
  function drawVines(w, golems) {
    const A = ABILITIES.vine; K.grabs.forEach((r, i) => {
      const v = w.vines[i]; if (!v) return r.hide(); const foe = w.f[1 - v.by], n = r.pts.length, held = v.ph === 1 || v.ph === 3 && v.sink < 10 && v.g > 0, coil = held ? 46 : 0, base = -.5, sink = v.sink * .075, end = Math.max(.05, v.s), m = n - coil, wig = clock * 5;
      for (let k = 0; k < m; k++) { const s = mix(base, end, k / (m - 1)), y = s < 0 ? s * .9 : arch(s) * (1 + .05 * Math.sin(s * 3 + wig)); r.pts[k].set(v.x + v.dir * s, y - sink + ground(v.x + v.dir * s), Math.sin(s * 1.9 + 1) * .16 + .04 * Math.sin(s * 7 + wig)); }
      if (held) { const g = golems[1 - v.by], q = Math.min(1, (v.g || 1) / 9); if (g) { g.world('chest', p1); g.world('hips', p2); p1.lerp(p2, .35); } else p1.set(foe.x, foe.y + 1.15, 0); const s0 = r.pts[m - 1].clone(); for (let k = 0; k < coil; k++) { const u = (k + 1) / coil, a = Math.PI * (v.dir > 0 ? 1 : 0) + u * 2.6 * TAU * q, R = mix(.62, .50, u), e = ease(u * 4), y = p1.y - .34 + u * .72; r.pts[m + k].set(mix(s0.x, p1.x + Math.cos(a) * R, e), mix(s0.y, y, e), mix(s0.z, p1.z + Math.sin(a) * R * .86, e)); } }
      const thick = Math.min(1, .5 + v.t * .05); r.set((u, k) => { const tip = held ? clamp((u - .55) / .45, 0, 1) : clamp((u - .72) / .28, 0, 1); return thick * mix(.150, held ? .050 : .062, tip) + .016 * Math.sin(k * 1.3); }, 4.2, 0);
      sprout(r, small ? 14 : 26, .10, held ? .62 : .93, .34, .12, v.ph === 0 ? .15 : .05, 7, -.05);
      for (let k = 0; k < (small ? 16 : 30); k++) { const u = .08 + (held ? .88 : .84) * (k + .5) / (small ? 16 : 30); r.at(u, H, T); if (H.y < .02) continue; const a = k * 2.1; E.set(-T.y, T.x, 0); if (E.lengthSq() < 1e-5) E.set(1, 0, 0); E.normalize(); B.crossVectors(T, E); d1.copy(E).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); H.addScaledVector(d1, .10); G.copy(d1).addScaledVector(T, -.5); O.position.copy(H); O.quaternion.setFromUnitVectors(p3.set(0, 1, 0), G.normalize()); O.scale.set(.055, .15, .055); put(K.thorn, C.set('#e9d79a')); }
      if (!held && v.ph < 3) { r.at(1, H, T); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = .55 + .18 * Math.sin(clock * 20 + k); E.set(-T.y, T.x, 0).normalize(); B.crossVectors(T, E); d1.copy(E).multiplyScalar(Math.cos(a) * b).addScaledVector(B, Math.sin(a) * b).addScaledVector(T, 1); N.copy(E).multiplyScalar(-Math.cos(a)).addScaledVector(B, -Math.sin(a)); leaf(H, d1, N, .46, .9, toneOf(LEAF, .35 + (k % 3) * .22)); } }
    });
  }
  function drawFlowers(w, dt, golems) {
    const A = ABILITIES.flower; let streaming = false; K.flowers.forEach((F, i) => {
      const q = w.flowers[i], ring = K.ring[i]; if (!q) { F.root.visible = false; F.rope.hide(); if (ring) ring.visible = false; return; } const end = A.open + A.time, dry = clamp((q.t - end) / A.fade, 0, 1), g = ease(q.t / 26) * (1 - dry * dry * .9), open = back(clamp((q.t - 20) / (A.open - 20), 0, 1), .7) * (1 - ease(dry * 1.6)), foe = w.f[1 - q.by], y0 = ground(q.x, -1.5), beat = q.lit * Math.sin(q.t * .26);
      const k = Math.max(.03, g), lean = clamp((foe.x - q.x) * .16, -.35, .35) * open, hx = q.x + lean * .5 + .05 * Math.sin(clock * 1.3), hy = y0 + mix(.1, 2.12, k) - dry * .8, hz = -1.55 + .30 * open; H.set(lean, mix(1, .50, open) - dry * .5, mix(.12, .95, open) + dry * .3).normalize(); F.root.visible = true; F.root.position.set(hx, hy, hz); F.root.quaternion.setFromUnitVectors(p3.set(0, 1, 0), H); F.root.scale.setScalar(k * (1 + .025 * beat) * 1.02); F.lit.value = q.lit * (.7 + .3 * beat) + .25 * open * (1 - dry);
      petalsAt(F, clamp(open, 0, 1.08), beat, clock); F.heart.position.set(0, .13, 0); F.heart.scale.set(.27, .16 + .03 * beat, .27);
      const pts = F.rope.pts, n = pts.length; p1.set(q.x + .12, y0 - .1, -1.55); for (let j = 0; j < n; j++) { const u = j / (n - 1), a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3; pts[j].set(a * p1.x + b * (q.x - .32) + c * (hx - H.x * .7 + .18) + d * hx, a * p1.y + b * (y0 + hy * .35) + c * (hy - H.y * .75) + d * hy, a * p1.z + b * -1.75 + c * (hz - H.z * .75) + d * hz); } F.rope.set(u => k * (.155 - .05 * u), 3.2);
      // big leaves at its foot, small ones under the petals, and the gold threads in the middle
      for (let j = 0; j < 9; j++) { const a = j / 9 * TAU + .4, b = j % 2; G.set(q.x + .1 + Math.cos(a) * .10, y0 + .02, -1.55 + Math.sin(a) * .10); d1.set(Math.cos(a), b ? 1.0 : .45, Math.sin(a) * .85); N.set(-Math.cos(a) * .7, 1, -Math.sin(a) * .7); leaf(G, d1, N, (b ? 1.15 : 1.0) * k, .92, toneOf(LEAF, .12 + .06 * j).lerp(WITHER, dry * .8)); }
      sprout(F.rope, 5, .25, .85, .42 * k, .13 * k, 0, 5); const Qr = F.root.quaternion; for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, f = mix(1.5, -.15, open); d1.set(Math.cos(a), f, Math.sin(a)).applyQuaternion(Qr); N.set(-Math.cos(a), .4, -Math.sin(a)).applyQuaternion(Qr); G.copy(F.root.position).addScaledVector(H, -.05); leaf(G, d1, N, .72 * k, .95, toneOf(LEAF, .3 + (j % 3) * .2).lerp(WITHER, dry * .8)); }
      if (open > .15) for (let j = 0; j < 26; j++) { const a = j * 2.39996, rr = Math.sqrt((j + .5) / 26), tilt = rr * .75 + .05 * Math.sin(clock * 3 + j); d1.set(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).applyQuaternion(Qr); G.copy(F.root.position).add(p3.set(Math.cos(a) * rr * .2, .16, Math.sin(a) * rr * .2).multiplyScalar(k).applyQuaternion(Qr)); O.position.copy(G); O.quaternion.setFromUnitVectors(p3.set(0, 1, 0), d1); O.scale.set(.035 * k, (.30 + .1 * (j % 3)) * k * open, .035 * k); put(K.stamen, C.set(j % 3 ? '#ffd45a' : '#fff0a8')); }
      if (ring) { const on = clamp((q.t - 14) / 22, 0, 1) * (1 - ease(dry * 2)); ring.visible = on > .01; ring.position.set(q.x, .014, 0); ring.scale.set(A.r * mix(.6, 1, ease(on)), 1, A.r * .80 * mix(.6, 1, ease(on))); ring.material.uniforms.uK.value = on; ring.material.uniforms.uHot.value = q.lit; }
      if (dry <= 0 && open > .3) { light(q.x, 2.0, .4, '#ff70b0', .55 + q.lit * .5); shine(q.x, A.r * .9, '#ff4a98', .10 + .14 * q.lit); const a = rnd(0, TAU); if (Math.random() < dt * 16) { const r = rnd(.5, 1); mote(HAZE, q.x + Math.cos(a) * A.r * r, rnd(.2, 1.7), rnd(-.9, .5), -Math.cos(a) * .9, rnd(0, .35), 0, rnd(.45, .8), rnd(1.2, 1.9), '#ff9ccb', { grow: 1.35, k: .34, spin: rnd(-.4, .4) }); } if (Math.random() < dt * 34) mote(DOT, q.x + Math.cos(a) * rnd(.3, A.r), rnd(.1, 2.6), rnd(-.8, .8), -Math.cos(a) * .6, rnd(.1, .6), 0, rnd(.03, .07), rnd(.9, 1.7), Math.random() < .5 ? '#ffd06a' : '#ff8cc4', { turb: 2.5, k: .8 }); if (Math.random() < dt * 3) petals(hx + rnd(-.8, .8), hy + rnd(-.5, .8), 1, .8, { z: .3, long: 1.5, up: .3 }); }
      // what it drinks
      if (q.lit > .02 && !streaming && q.t < end + 8) { streaming = true; const a = golems[1 - q.by], b = golems[q.by]; if (a) a.world('chest', p1); else p1.set(foe.x, foe.y + 1.25, 0); p1.z += .25; p2.copy(F.root.position).addScaledVector(H, .25); K.streams[0].set(p1, p2, q.lit, .35, clock); if (b) b.world('chest', p3); else p3.set(w.f[q.by].x, w.f[q.by].y + 1.25, 0); p3.z += .2; K.streams[1].set(p2, p3, q.lit * .85, .55, clock); if (Math.random() < dt * 40 * q.lit) { const u = p2.clone(); mote(DOT, p1.x + rnd(-.4, .4), p1.y + rnd(-.6, .5), p1.z + .2, rnd(-1, 1), rnd(0, 1.4), 0, rnd(.05, .12), .7, '#ffb0d6', { to: u, pull: 26, drag: 2.2 }); } if (Math.random() < dt * 22 * q.lit) { const u = p3.clone(); mote(DOT, p2.x, p2.y, p2.z + .3, rnd(-1.5, 1.5), rnd(.5, 2), 0, rnd(.05, .11), .85, '#c8ff70', { to: u, pull: 20, drag: 1.8 }); } }
    });
    if (!streaming) K.streams.forEach(s => s.set(p1, p2, 0, .4, clock));
  }
  let shakeK = 0, seenTree = null;
  function drawTree(w, dt, golems) {
    const U = ULTS.orchard, q = w.tree, c0 = K.marks[0]; K.marks.forEach(c => { c.g.visible = false; }); let used = 1; const show = (c, x, r, p, k = 1) => { const beat = .5 + .5 * Math.sin(clock * (14 + p * 18)); c.g.visible = true; c.g.position.set(x, .02, 0); c.g.scale.set(r, 1, r); c.fill.scale.setScalar(clamp(p, .01, 1)); c.rim.material.opacity = (.62 + .35 * beat) * k; c.fill.material.opacity = (.24 + .28 * p) * k; };
    if (q && !q.up && !q.out) show(c0, q.x, U.burst, q.t / (U.grow - U.mark));
    const on = q && q.up; K.tree.visible = !!on; if (on) {
      const up = q.up / 60, dry = q.out ? ease(q.out / U.fade) : 0, g = back(q.up / 20, 1.1) * (1 - dry), fat = ease(q.up / 14) * (1 - dry * .7); shakeK += (Math.min(1, Math.abs(q.v || 0) * 16) - shakeK) * Math.min(1, dt * 9); RUSTLE.value = shakeK + (q.up < 40 ? .8 * (1 - q.up / 40) : 0);
      K.tree.position.set(q.x, 0, 0); K.tree.scale.set(Math.max(.03, fat) * q.side, Math.max(.02, g), Math.max(.03, fat)); K.tree.rotation.z = -.012 * (q.a || 0) * 2; K.crown.rotation.z = -(q.a || 0) * q.side * .055 + shakeK * .012 * Math.sin(clock * 31); K.crown.rotation.x = shakeK * .010 * Math.sin(clock * 27);
      const grown = clamp((q.up - 6) / 26, 0, 1.4); if (grown < 1.39 || dry > 0 || seenTree !== 'full') { K.spots.forEach((s, i) => { const k = back(clamp((grown - s.wait) / .55, 0, 1), 1.6) * (1 - ease(dry * 1.7 - s.wait * .8)); O.position.copy(s.p); O.quaternion.copy(s.q); O.scale.setScalar(Math.max(.001, s.size * k)); O.updateMatrix(); K.leaves.setMatrixAt(i, O.matrix); }); K.leaves.instanceMatrix.needsUpdate = true; seenTree = grown >= 1.39 && dry <= 0 ? 'full' : ''; } K.core.scale.setScalar(Math.max(.02, ease(grown * 1.1 - .1) * (1 - dry))); K.core.position.set(0, -3 * 1 + 5.4 * (1 - K.core.scale.y), 1.28 - 1.4 * (1 - K.core.scale.z));
      K.tree.updateMatrixWorld(true); const ripe = back((q.up - 22) / 12, 2) * (1 - ease(dry * 2)); if (ripe > .02) K.hang.forEach((h, i) => { p1.copy(h).add(p2.set(0, -3, 1.28)); K.crown.localToWorld(p1); O.position.copy(p1); O.rotation.set(.1 * Math.sin(clock * 2 + i), i * 2.1, .16 * Math.sin(clock * 3 + i * 1.7) + (q.a || 0) * .5 + shakeK * .3 * Math.sin(clock * 24 + i)); O.scale.setScalar(.20 * ripe); put(K.apples, white); });
      if (Math.random() < dt * (3 + 40 * shakeK)) leaves(q.x + rnd(-3, 3), rnd(4.2, 5.6), 1, .8, { z: rnd(-.8, .6), long: 1.8, up: 0 }); if (q.up < 20 && Math.random() < dt * 40) leaves(q.x + rnd(-.8, .8), rnd(.3, 3), 1, 3);
    } else seenTree = null;
    let b = 0; w.apples.forEach(p => {
      const big = p.big, S = big ? U.big : U; if (p.done) return; const fall = Math.sqrt(2 * 4.3 / (20 / 3600)), prog = clamp((p.t + S.wiggle + (big ? 0 : 5)) / (S.wiggle + fall), 0, 1); if (used < K.marks.length && Math.abs(p.to) < RULES.edge) show(K.marks[used++], p.to, S.reach * .96, prog, big ? 1 : .85);
      const wait = p.t < 0, z = -.75 * (1 - clamp((p.t + 2) / 16, 0, 1)), born = big ? back((p.t + S.wiggle) / 22, 1.5) : back((p.t + S.wiggle + 12) / 12, 1.5), wob = wait ? Math.sin(p.t * 1.1) * .20 * clamp(1 + p.t / S.wiggle, 0, 1) : 0;
      if (big) { const m = K.big[b++]; if (!m) return; m.visible = born > 0; m.position.set(p.x + wob * .2, p.y - (wait ? (1 - born) * -.3 : 0), z + .1); m.rotation.set(wait ? 0 : p.t * .035, .5, wob * .5 + (wait ? 0 : p.t * .02)); m.scale.setScalar(Math.max(.01, U.big.r * born)); }
      else { O.position.set(p.x + wob * .12, p.y, z); O.rotation.set(wait ? 0 : p.t * .10, p.n, wob + (wait ? 0 : p.t * .07)); O.scale.setScalar(Math.max(.01, U.r * .82 * born)); put(K.apples, white); }
      if (!wait && Math.random() < dt * (big ? 30 : 7)) leaves(p.x + rnd(-.3, .3), p.y + .4, 1, .6, { up: .4 });
    }); for (; b < K.big.length; b++) K.big[b].visible = false;
  }
  function tickBits(dt) {
    for (const b of K.bits) if (b.life > 0) { b.life -= dt; const d = Math.exp(-1.9 * dt); b.vx = b.vx * d + Math.sin(clock * 3.4 + b.seed) * 2.2 * dt; b.vy = b.vy * d - 4.4 * dt; b.vz *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const f = ground(b.x, b.z) + .025; let w = 1; if (b.y < f && b.y > f - .4 && floorAt(b.x, b.z)) { b.y = f; b.vy = 0; b.vx *= .8; b.vz *= .8; w = .12; } const s = b.w.length(); if (s > .01) b.q.premultiply(q1.setFromAxisAngle(p1.copy(b.w).divideScalar(s), s * dt * w)); O.position.set(b.x, b.y, b.z); O.quaternion.copy(b.q); O.scale.setScalar(b.size * Math.min(1, b.life * 2.5)); put(b.petal ? K.petal : K.leaf, b.c); }
    for (const c of K.chunks) if (c.life > 0) { c.life -= dt; c.vy -= 15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const f = c.size * .5 + ground(c.x, c.z); if (c.y < f && c.y > f - .4 && floorAt(c.x, c.z)) { c.y = f; if (c.vy < 0) c.vy *= -.36; c.vx *= .7; c.vz *= .7; c.w.multiplyScalar(.6); } const s = c.w.length(); if (s > .05) c.q.premultiply(q1.setFromAxisAngle(p1.copy(c.w).divideScalar(s), s * dt)); O.position.set(c.x, c.y, c.z); O.quaternion.copy(c.q); O.scale.setScalar(c.size * Math.min(1, c.life * 4)); put(K.slices, white); }
    const n = K.motes; let i = 0; for (const p of n.list) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; const u = 1 - p.life / p.max, d = Math.exp(-p.drag * dt); if (p.to) { const dx = p.to.x - p.x, dy = p.to.y - p.y, l = Math.hypot(dx, dy); if (l < .22) { p.life = 0; continue; } p.vx += dx / l * p.pull * dt; p.vy += dy / l * p.pull * dt; } if (p.turb) { const s = p.seed * 40; p.vx += Math.sin(p.y * 3 + s + clock * 4) * p.turb * dt; p.vy += Math.sin(p.x * 2.6 - s + clock * 3) * p.turb * .6 * dt; } p.vx *= d; p.vy = p.vy * d - p.g2 * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.kind === JUICE && p.y < .02 && floorAt(p.x, p.z)) { p.life = 0; continue; }
      const k = i * 4, sp = Math.hypot(p.vx, p.vy); let ax, ay; if (p.stretch && sp > .05) { const l = 1 + Math.min(4, sp * p.stretch); ax = p.vx / sp * l; ay = p.vy / sp * l; } else { p.a += p.spin * dt; ax = Math.cos(p.a); ay = Math.sin(p.a); }
      n.P.array.set([p.x, p.y, p.z, p.size * (1 + (p.grow - 1) * u)], k); n.C.array.set([p.r, p.g, p.b, p.k * (p.kind === HAZE ? Math.sin(Math.PI * Math.min(1, u)) : p.kind === JUICE ? Math.min(1, p.life * 8) : Math.min(1, u * 8) * (1 - u))], k); n.R.array.set([ax, ay, p.kind, p.seed], k); i++; }
    n.g.instanceCount = i; n.m.visible = i > 0; if (i) for (const a of [n.P, n.C, n.R]) { a.clearUpdateRanges(); a.addUpdateRange(0, i * 4); a.needsUpdate = true; }
  }
  /** One picture of all of it. golems: the two on screen, so that vines end in real hands. */
  function draw(w, dt, golems = []) {
    if (!K) { if (!w.f.some(f => f.id === 'nature')) return; ready(); } clock += dt; drawTraps(w, dt); drawSwings(w, golems); drawVines(w, golems); drawFlowers(w, dt, golems); drawTree(w, dt, golems); tickBits(dt); for (const L of [K.leaf, K.thorn, K.stamen, K.apples, K.slices, K.petal]) send(L);
  }
  function reset() { if (!K) return; for (const L of [K.bits, K.chunks, K.motes.list]) for (const b of L) b.life = 0; K.traps.forEach(t => { t.p = null; t.root.visible = false; t.rope.hide(); }); [...K.swings, ...K.grabs].forEach(r => r.hide()); K.flowers.forEach(f => { f.root.visible = false; f.rope.hide(); }); K.ring.forEach(r => { r.visible = false; }); K.streams.forEach(s => { s.k = 0; s.m.visible = false; }); K.tree.visible = false; K.big.forEach(m => { m.visible = false; }); K.marks.forEach(c => { c.g.visible = false; }); K.motes.m.visible = false; shakeK = 0; seenTree = null; }
  return { draw, reset, ready, leaves, petals, puff, splat, mote };
}
