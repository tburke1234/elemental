// Where the menus take place: the storm of the elements, a cracked boulder whose four pieces are the buttons of the main menu,
// rocks that drift around, and the rock each golem stands on. main.js shows it instead of the arena.
import * as THREE from 'three';
import { ASSETS } from './golem.js';
import { Storm } from './storm.js';

// what each element glows like: dark, middle, bright, and how its light moves through the carved words (stretch x, stretch y, move x, move y)
export const GLOW = { fire: ['#d42a04', '#ff7a14', '#ffe08a', [2.2, 1.1, 0, -1.5]], water: ['#0a62c8', '#38b4ff', '#d4f6ff', [1.0, 2.4, -.9, .25]], earth: ['#a8561a', '#ffab4a', '#ffeac0', [2.6, 2.6, .12, .08]], air: ['#1f9a78', '#74f0c6', '#eafff7', [.8, 3.4, -1.5, .1]], ice: ['#3a8fd8', '#a5e6ff', '#ffffff', [2.2, 2.2, .06, -.1]], smoke: ['#5b4a86', '#a99bd6', '#f2edff', [1.3, 1.7, .12, -.5]], nature: ['#2f7a1a', '#8fe03a', '#f0ffc8', [1.6, 2.0, .10, .22]], magma: ['#b01c06', '#ff8a1c', '#fff0a0', [1.5, 1.4, .10, -.24]], sand: ['#8f622a', '#efc774', '#fff6dc', [1.1, 3.0, -.7, .06]], lightning: ['#3a3fd8', '#ffd21f', '#fffbe0', [2.6, 1.3, .5, -2.1]], metal: ['#56657a', '#c3d0de', '#ffffff', [.7, 3.6, -.55, .04]], robot: ['#0b6c94', '#28d2f6', '#e6feff', [2.4, 2.4, .5, -.02]], shadow: ['#3f1a9c', '#8d4dff', '#e6d8ff', [1.6, 1.9, .18, -.42]], magnet: ['#1f4fd8', '#ff3355', '#ffe0e4', [1.5, 1.5, .62, .05]], poison: ['#4b8a0c', '#b6f02a', '#f6ffc4', [1.3, 1.5, .06, .30]], mirror: ['#a83ce0', '#ff9fe6', '#fff0fb', [1.5, 1.5, .40, .02]] };
const NOISE = 'float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n';
// the title carries all four elements, one after the other
const glsl = (k) => ['fire', 'earth', 'air', 'water'].map((e) => { const c = new THREE.Color(GLOW[e][k]); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4))})`; }).join(','), PICK = 'vec3 pick(vec3 a, vec3 b, vec3 c, vec3 d, float s){ return mix(mix(mix(a, b, smoothstep(0., 1., s)), c, smoothstep(1., 2., s)), d, smoothstep(2., 3., s)); }\n';
const time = { value: 0 }, V = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };

/** The same stone he is made of. o.text: a picture of carved words (r: the words, g: the light around them). */
function stoneMaterial(el, o = {}) {
  const [a, b, c, move] = GLOW[el], m = new THREE.MeshStandardMaterial({ color: o.color || '#565b6d', roughness: .95, normalMap: ASSETS.sn, normalScale: new THREE.Vector2(.7, .7), fog: false });
  const u = m.userData.u = { uT: time, uA: { value: V(a) }, uB: { value: V(b) }, uC: { value: V(c) }, uMove: { value: new THREE.Vector4(...move) }, uHot: { value: 0 }, uM: { value: ASSETS.sm }, uText: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uLit: { value: o.lit ?? 1 }, uSize: { value: o.size || 1 }, uAt: { value: new THREE.Vector2() } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; varying vec3 vL; varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vR = aR;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vL; varying float vR; uniform float uT, uHot, uLit, uSize; uniform vec3 uA, uB, uC; uniform vec2 uAt; uniform vec4 uMove, uBox; uniform sampler2D uText, uM; vec4 gT; float gShade;
${NOISE}${PICK}`)
      .replace('#include <map_fragment>', `vec3 gM = texture2D(uM, vNormalMapUv).rgb; diffuseColor.rgb *= 1. + (gM.r - .5) * .62 + gM.g * .22;
        ${o.text ? `{ vec2 q = (vL.xy - uBox.xy) / uBox.zw, o = vec2(-.0035, .0035 * uBox.z / uBox.w); gT = texture2D(uText, q); float lo = texture2D(uText, q + o).r, hi = texture2D(uText, q - o).r; gShade = gT.r * (1. - lo); diffuseColor.rgb *= (1. - .95 * gT.r) * (1. - .42 * gT.g * (1. - gT.r)); diffuseColor.rgb *= 1. + .9 * (1. - gT.r) * lo * step(hi, .5); }` : 'gT = vec4(0.); gShade = 0.;'}`)
      .replace('#include <emissivemap_fragment>', `{ vec2 p = vL.xy / uSize * uMove.xy + uMove.zw * uT; float w = n2(p * 3. + n2(p * 1.7 + uT * .2) * 1.6) * .65 + n2(p * 7.3 - uMove.zw * uT * .6) * .35;
        vec3 A = uA, B = uB, C = uC; ${o.all ? `{ float s = (vL.x - uBox.x) / uBox.z * 3.9 - .45 + (n2(vL.xy / uSize * 2.2 + uT * .15) - .5) * .7; A = pick(${glsl(0)}, s); B = pick(${glsl(1)}, s); C = pick(${glsl(2)}, s); }` : ''}
        vec3 glow = mix(A, B, smoothstep(.22, .52, w)); glow = mix(glow, C, smoothstep(.60, .90, w)) * 1.5; float beat = .85 + .15 * sin(uT * 1.7);
        totalEmissiveRadiance += glow * gT.r * (1. - .62 * gShade) * (1.05 + .55 * uHot) * uLit;
        totalEmissiveRadiance += B * gT.g * (1. - gT.r) * (.10 + .30 * uHot) * uLit * (.4 + diffuseColor.rgb * 3.);
        // point at it: the light runs out from there through the fine cracks
        float far = length(vL.xy - uAt) / uSize, run = clamp(uHot * 5.2 - far * 1.5, 0., 1.), vein = smoothstep(.50, .95, gM.b); totalEmissiveRadiance += (glow * 1.1 * vein + C * 1.4 * pow(vein, 5.)) * run * (1. - gT.r) * (1. - .55 * gT.g);
        totalEmissiveRadiance += (B * .9 + glow * .5) * pow(max(vR, .0001), 2.2) * (.55 + .9 * uHot) * beat * uLit; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = min(max(outgoingLight, vec3(0.)), vec3(12.));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'slab' + (o.text ? 1 : 0) + (o.all ? 'all' : ''); return m;
}

// ---------- the cracked boulder ----------
// Outlines in shares of the whole boulder, left to right and top to bottom. Neighbours share the points along a crack.
const WIDE = (() => {
  const D = [.572, .025], N = [.478, .985], X = [.548, .492], Y = [.780, .515], H = [.990, .490], L = [.768, .992];
  const down1 = [[.548, .16], [.592, .30]], down2 = [[.572, .63], [.512, .79]], right1 = [[.640, .455], [.700, .535]], right2 = [[.880, .468]], low = [[.752, .67], [.796, .81]];
  return {
    play: { el: 'fire', words: ['Play'], at: [.285, .505, .435, .66], p: [[.022, .13], [.09, .045], [.21, .02], [.33, .035], [.45, 0], D, ...down1, X, ...down2, N, [.36, .965], [.23, 1], [.10, .975], [.03, .88], [0, .66], [.016, .48], [.002, .31]] },
    multi: { el: 'water', words: ['Multiplayer'], at: [.782, .245, .335, .27], p: [D, [.69, .035], [.81, 0], [.92, .03], [.982, .11], [1, .28], H, ...[...right2].reverse(), Y, ...[...right1].reverse(), X, ...[...down1].reverse()] },
    settings: { el: 'earth', words: ['Settings'], at: [.652, .755, .185, .24], p: [X, ...right1, Y, ...low, L, [.69, 1], [.58, .975], N, ...[...down2].reverse()] },
    lab: { el: 'air', words: ['Mixing', 'Lab'], at: [.890, .745, .165, .33], p: [Y, ...right2, H, [1, .66], [.985, .84], [.94, .965], [.85, .98], L, ...[...low].reverse()] },
  };
})();
const TALL = (() => {
  const A = [.985, .385], B = [.02, .425], C = [.99, .655], D = [.505, .672], E = [.012, .690], F = [.525, .988];
  const one = [[.30, .400], [.52, .440], [.74, .398]], two1 = [[.24, .662]], two2 = [[.76, .690]], low = [[.470, .78], [.545, .88]];
  return {
    play: { el: 'fire', words: ['Play'], at: [.50, .225, .74, .25], p: [[.03, .05], [.18, .018], [.38, .03], [.58, 0], [.80, .022], [.95, .045], [1, .17], [.975, .28], A, ...[...one].reverse(), B, [0, .30], [.02, .17]] },
    multi: { el: 'water', words: ['Multiplayer'], at: [.50, .546, .84, .135], p: [B, ...one, A, [1, .52], C, ...two2, D, ...two1, E, [0, .56]] },
    settings: { el: 'earth', words: ['Settings'], at: [.250, .832, .385, .13], p: [E, ...two1, D, ...low, F, [.36, 1], [.17, .975], [.03, .94], [0, .81]] },
    lab: { el: 'air', words: ['Mixing', 'Lab'], at: [.755, .828, .35, .185], p: [D, ...two2, C, [1, .80], [.98, .93], [.84, .98], [.66, 1], F, ...[...low].reverse()] },
  };
})();
// the title: one long slab, or a taller one with two lines on a phone held upright
const EDGE = [[.012, .30], [.04, .07], [.16, .11], [.30, .01], [.47, .08], [.62, .02], [.80, .09], [.955, .04], [.992, .34], [1, .66], [.965, .95], [.82, .90], [.66, 1], [.50, .93], [.34, .99], [.17, .92], [.035, .97], [0, .62]], TITLE = [{ el: 'fire', all: true, words: ['Boulder Brawl'], at: [.5, .5, .90, .80], p: EDGE }, { el: 'fire', all: true, words: ['Boulder', 'Brawl'], at: [.5, .5, .84, .78], p: EDGE }];
export const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Moves every point of an outline inward by k(i). */
export function inset(P, k) {
  const n = P.length; let area = 0; for (let i = 0; i < n; i++) { const [a, b] = [P[i], P[(i + 1) % n]]; area += a[0] * b[1] - b[0] * a[1]; } const s = area > 0 ? 1 : -1;
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, nu = [-u[1] / lu * s, u[0] / lu * s], nv = [-v[1] / lv * s, v[0] / lv * s], m = [nu[0] + nv[0], nu[1] + nv[1]], q = Math.max(.45, 1 + nu[0] * nv[0] + nu[1] * nv[1]), d = k(i) / q; return [p[0] + m[0] * d, p[1] + m[1] * d]; });
}
function carve(S, w, h, pr) {                       // the words, cut into the stone
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.max(8, Math.round(w * pr)); c.height = Math.max(8, Math.round(h * pr)); x.scale(pr, pr); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.globalCompositeOperation = 'lighter';
  const font = (s, weight = 900) => `${weight} ${s}px "Saira Extra Condensed", Impact, "Arial Narrow", sans-serif`, words = S.words.map((t) => t.toUpperCase()); x.font = font(100); const wide = Math.max(...words.map((t) => x.measureText(t).width)), lines = words.length, size = Math.min(S.box[2] / wide * 100, S.box[3] / (lines * .80));
  const put = (draw) => { x.fillStyle = '#f00'; draw(0); for (const b of [.30, .12]) { x.shadowColor = '#0f0'; x.shadowBlur = size * b * pr; x.shadowOffsetX = 9999 * pr; x.fillStyle = '#0f0'; draw(-9999); x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetX = 0; } };
  let y = S.box[1] - lines * size * .80 / 2 + size * .74; for (const t of words) { x.font = font(size); put((o) => x.fillText(t, S.box[0] + o, y)); y += size * .82; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
const geometry = (P, N, U, R) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 1)); g.computeVertexNormals(); return g; };

class Slab {
  constructor() { this.root = new THREE.Group(); this.root.renderOrder = 1; this.parts = {}; this.open = 1; this.want = 0; this.tilt = [0, 0]; }
  /** Fits the boulder into a box on the screen (in pixels) and returns where the four buttons go. */
  build(box, w, h, unit, tall, pr, top) {
    for (const k in this.parts) { const q = this.parts[k]; q.g.removeFromParent(); q.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); q.text.dispose(); } const hot = Object.fromEntries(Object.entries(this.parts).map(([k, q]) => [k, q.hot])); this.parts = {}; this.unit = unit;
    const spec = { ...(tall ? TALL : WIDE), title: TITLE[+tall] }, m0 = Math.min(box[2], box[3]), out = []; let seed = 1; this.reach = Math.max(w, h);
    for (const id in spec) {
      const [bx, by, bw, bh] = id === 'title' ? top : box, m = id === 'title' ? top[3] * (tall ? 1.1 : 1.5) : m0, gap = Math.max(3, m * .011), bevel = m * .042, deep = m * .16, up = m * .045;
      const S = spec[id], P = S.p.map(([x, y]) => [bx + x * bw, by + y * bh]), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), pw = Math.max(...xs) - x0, ph = Math.max(...ys) - y0, cx = x0 + pw / 2, cy = y0 + ph / 2;
      if (id !== 'title') out.push({ id, x: x0, y: y0, w: pw, h: ph, clip: P.map(([x, y]) => `${(x - x0).toFixed(1)}px ${(y - y0).toFixed(1)}px`).join(',') });
      const at = ([x, y], z) => [(x - cx) * unit, -(y - cy) * unit, z * unit], s0 = seed; seed += 40;
      const A = inset(P, () => gap), B = inset(P, (i) => gap + bevel * (.7 + 1.0 * rand(s0 + i))), C = inset(P, () => gap * 2.4), zs = B.map((_, i) => up * (.45 + .75 * rand(s0 + i + .5))), pos = [], uv = [], ridge = [], k = 1 / (m0 * .95);
      const tri = (a, b, c, ra, rb, rc) => { for (const [q, r] of [[a, ra], [b, rb], [c, rc]]) { pos.push(...at([q[0], q[1]], q[2])); uv.push((q[0] + q[2] * .6) * k + s0 * .13, (q[1] + q[2] * .4) * k + s0 * .29); ridge.push(r); } };
      const n = P.length, cw = THREE.ShapeUtils.area(P.map((p) => new THREE.Vector2(p[0], -p[1]))) > 0, face = (a, b, c, ...r) => cw ? tri(a, b, c, ...r) : tri(a, c, b, r[0], r[2], r[1]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [...A[i], 0], b = [...A[j], 0], c = [...B[i], zs[i]], d = [...B[j], zs[j]], e = [...C[i], -deep], f = [...C[j], -deep]; face(a, b, d, 1, 1, .1); face(a, d, c, 1, .1, .1); face(e, f, b, 1.5, 1.5, 1); face(e, b, a, 1.5, 1, 1); }
      // the front: a fan of slightly tilted planes around a few points inside, like the big stones of his body
      const flat = B.map((p) => new THREE.Vector2(p[0], -p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) { const q = [a, b, c].map((i) => [...B[i], zs[i]]), mid = [0, 1].map((i) => (q[0][i] + q[1][i] + q[2][i]) / 3), z = (q[0][2] + q[1][2] + q[2][2]) / 3, big = Math.abs((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1])) > m * m * .035; const o = THREE.ShapeUtils.area([a, b, c].map((i) => flat[i])) > 0 ? q : [q[0], q[2], q[1]]; if (!big) { tri(...o, .1, .1, .1); continue; } const t = [...mid, z + up * (.35 * rand(s0 + a + b * 3) + .05)]; for (let i = 0; i < 3; i++) tri(o[i], o[(i + 1) % 3], t, .1, .1, 0); }
      const mat = stoneMaterial(S.el, { text: true, all: S.all, size: m0 * unit * .5 }), g = new THREE.Group(), rock = new THREE.Mesh(geometry(pos, 0, uv, ridge), mat); rock.receiveShadow = true;
      const box2 = [bx + S.at[0] * bw - x0, by + S.at[1] * bh - y0, S.at[2] * bw, S.at[3] * bh], text = carve({ ...S, box: box2 }, pw, ph, Math.min(pr, 1400 / pw)); mat.userData.u.uText.value = text; mat.userData.u.uBox.value.set(-pw / 2 * unit, -ph / 2 * unit, pw * unit, ph * unit);
      // the light deep in the cracks
      const [ca, cb, cc] = GLOW[S.el], back = new THREE.ShapeGeometry(new THREE.Shape(inset(P, () => -gap * .4).map((p) => new THREE.Vector2(at(p, 0)[0], at(p, 0)[1])))), light = new THREE.Mesh(back, new THREE.MeshBasicMaterial({ color: new THREE.Color(cb).lerp(new THREE.Color(cc), .35).multiplyScalar(1.5), fog: false, transparent: true })); light.position.z = -deep * .55 * unit;
      g.add(light, rock); const home = [(cx - w / 2) * unit, -(cy - h / 2) * unit]; g.position.set(home[0], home[1], 0); this.root.add(g); this.parts[id] = { g, mat, text, light, home, hot: hot[id] || 0, on: 0, spin: id === 'title' ? 0 : rand(s0 + 7) - .5, dir: id === 'title' ? [0, .75] : [(cx - bx - bw / 2) / bw, -(cy - by - bh / 2) / bh] };
    }
    return out;
  }
  tick(dt, t, calm, point) {
    const u = this.unit || 1, W = innerWidth, H = innerHeight; this.open += (this.want - this.open) * (1 - Math.exp(-(this.want ? 5.5 : 7.5) * dt)); if (Math.abs(this.want - this.open) < .002) this.open = this.want; const e = this.open, R = this.reach * u; this.root.visible = e < .97;
    for (const k in this.parts) { const q = this.parts[k], a = 1 - Math.exp(-12 * dt); q.hot += (q.on - q.hot) * a; const f = calm ? 0 : Math.sin(t * .8 + q.spin * 9) * 2 * u;
      q.g.position.set(q.home[0] + q.dir[0] * e * R * 1.5, q.home[1] + q.dir[1] * e * R * 1.3 + f, (q.hot * 58 + e * 260) * u); q.mat.userData.u.uAt.value.set(point[0] * W / 2 * u - q.home[0], -point[1] * H / 2 * u - q.home[1]); q.g.rotation.set(-point[1] * (.05 + .13 * q.hot) + e * q.dir[1] * -1.4, point[0] * (.05 + .13 * q.hot) + e * q.dir[0] * 1.6, e * q.spin * 1.6); q.mat.userData.u.uHot.value = q.hot; q.light.material.opacity = Math.max(0, 1 - e * 2.5); }
  }
}

// ---------- everything together ----------
export class Realm {
  constructor(renderer, scene, camera, small) {
    this.camera = camera; this.small = small; this.storm = new Storm(renderer, small); this.root = new THREE.Group(); this.slab = new Slab(); this.point = [0, 0]; this.aim = [0, 0]; this.dim = 1; this.wantDim = 1; scene.add(this.root, camera); this.root.add(this.storm.show); camera.add(this.slab.root); this.on = false; this.t = 0; this.dist = 9.2; this.scale = small ? .5 : .6; this.slowN = this.slowT = 0;
    // stones that drift through the storm
    const ball = new THREE.IcosahedronGeometry(1, 0), p = ball.attributes.position, pos = [], uv = [], r = []; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = .72 + .5 * rand(Math.round(v.x * 9) * 3 + Math.round(v.y * 9) * 7 + Math.round(v.z * 9) * 11); pos.push(v.x * k, v.y * k * .85, v.z * k); uv.push(v.x * .5 + v.z * .3, v.y * .5); r.push(0); }
    this.rocks = new THREE.InstancedMesh(geometry(pos, 0, uv, r), stoneMaterial('earth', { color: '#565a69' }), small ? 16 : 30); this.rocks.frustumCulled = false; this.root.add(this.rocks); this.d = new THREE.Object3D();
    this.bits = Array.from({ length: this.rocks.count }, (_, i) => ({ a: rand(i + 1) * 6.283, r: 2.2 + rand(i + 50) * 5.2, y: rand(i + 90) * 6.283, z: -3 - rand(i + 130) * 7, s: .08 + rand(i + 170) ** 2 * .42, w: .5 + rand(i + 210) }));
    // what each golem stands on
    this.stands = [0, 1].map((n) => { const P = [], U = [], K = [], N = 11, ring = (q, y, j) => Array.from({ length: N }, (_, i) => { const a = (i + rand(i + j + n * 31) * .5) / N * 6.283, k = q * (.86 + .28 * rand(i * 3 + j * 5 + n * 17)); return [Math.cos(a) * k, y + (rand(i + j * 7) - .5) * .06 * (y < -.05 ? 2 : 0), Math.sin(a) * k * .8]; }), T = ring(.88, 0, 1), M = ring(1.0, -.15, 2), L = ring(.54, -.56, 3), put = (...q) => q.forEach(([v, g]) => { P.push(...v); U.push((v[0] + v[1]) * .5, (v[2] + v[1] * .7) * .5); K.push(g); });
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; put([T[i], 0], [[0, .015, 0], 0], [T[j], 0]); put([T[i], .1], [T[j], .1], [M[j], .55]); put([T[i], .1], [M[j], .55], [M[i], .55]); put([M[i], .55], [M[j], .55], [L[j], 1.1]); put([M[i], .55], [L[j], 1.1], [L[i], 1.1]); put([L[i], 1.1], [L[j], 1.1], [[0, -.86, 0], 1.3]); }
      const q = new THREE.Mesh(geometry(P, 0, U, K), stoneMaterial('earth', { color: '#5b6071' })); q.receiveShadow = true; q.visible = false; this.root.add(q); return q; });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
  }
  show(on) { this.on = this.root.visible = on; this.slab.root.visible = on && this.slab.open < .97; }
  resize(w, h, pr) { this.w = w; this.h = h; this.pr = pr; this.storm.scale = this.scale * Math.min(1.25, pr); this.storm.resize(w, h); this.places = null; }
  /** Where the four buttons of the main menu are, in pixels. top: how much the title needs. */
  buttons(top) {
    const { w, h } = this, tall = w / h < .95, low = h < 480, pad = Math.max(10, h * .04), bw = tall ? Math.min(w * .94, 760) : Math.min(w * (low ? .80 : .86), h * 1.95), room = h - top - pad, bh = tall ? Math.min(room, bw * 1.62) : Math.min(room, bw * .60), x = (w - bw) / 2, y = tall ? h - pad - bh : top + (room - bh) * .45, key = [w, h, top].join();
    if (this.places?.key !== key) { const ty = low ? 4 : h * .02, th = top - ty - (low ? 3 : h * .012), tw = Math.min(w - 16, th * (tall ? 2.5 : 6.1)); this.dist = tall ? 6.5 : 9.2; this.slab.root.position.z = -this.dist; const unit = 2 * this.dist * Math.tan(this.camera.fov * Math.PI / 360) / h; this.places = Object.assign(this.slab.build([x, y, bw, bh], w, h, unit, tall, Math.min(2, Math.max(1, devicePixelRatio || 1)), [(w - tw) / 2, ty, tw, th]), { key, box: [x, y, bw, bh], tall }); } return this.places;
  }
  /** The camera looks a little up or down to fit the golems. The boulder stays where its buttons are. */
  shift(sy) { this.slab.root.position.y = -sy * 2 * this.dist * Math.tan(this.camera.fov * Math.PI / 360); }
  hover(id) { const el = { play: 'fire', multi: 'water', settings: 'earth', lab: 'air' }[id]; for (const k in this.slab.parts) this.slab.parts[k].on = +(k === id); this.storm.surge(el || null, .5); }
  /** home: is the boulder whole? looks: who is on show. */
  set({ home, left, right, dim = 1 }) { this.slab.want = home ? 0 : 1; if (!home) this.hover(null); this.storm.versus(left, right); this.wantDim = dim; }
  burst(k = 1) { this.storm.burst = Math.max(this.storm.burst, k); }
  tint(i, el) { const u = this.stands[i].material.userData.u, [a, b, c, m] = GLOW[el]; if (this.stands[i].el === el) return; this.stands[i].el = el; u.uA.value.copy(V(a)); u.uB.value.copy(V(b)); u.uC.value.copy(V(c)); u.uMove.value.set(...m); }
  tick(dt, calm) {
    this.t += dt; time.value = this.t * (calm ? .2 : .6); this.point[0] += (this.aim[0] - this.point[0]) * Math.min(1, dt * 5); this.point[1] += (this.aim[1] - this.point[1]) * Math.min(1, dt * 5); this.storm.look = calm ? [0, 0] : [this.point[0] * .03, -this.point[1] * .03]; this.storm.tick(dt, calm); this.slab.tick(dt, this.t, calm, calm ? [0, 0] : this.point); if (!this.on) this.slab.root.visible = false; this.dim += (this.wantDim - this.dim) * Math.min(1, dt * 6); this.storm.show.material.uniforms.uDim.value = this.dim;
    const t = this.t * (calm ? .1 : 1), d = this.d, spread = Math.max(.6, Math.min(1.5, this.w / this.h)); this.bits.forEach((q, i) => { const a = q.a + t * .035 * q.w; d.position.set(Math.cos(a) * q.r * spread, 1.2 + Math.sin(a) * q.r * .72 + Math.sin(t * .5 + q.y) * .12, q.z); d.rotation.set(t * .12 * q.w + q.y, t * .16 * q.w, q.a); d.scale.setScalar(q.s); d.updateMatrix(); this.rocks.setMatrixAt(i, d.matrix); }); this.rocks.instanceMatrix.needsUpdate = true;
  }
  /** The storm gets a little softer by itself on a device that can't keep up. */
  pace(raw) {                                      // says yes when it can't get any softer
    if (raw > .5 || document.hidden) { this.slowN = this.slowT = 0; return false; } this.slowN++; this.slowT += raw; if (this.slowN < 30 && this.slowT < .8 || this.slowN < 6) return this.scale <= .25;
    const avg = this.slowT / this.slowN; this.slowN = this.slowT = 0; if (avg > 1 / 45 && this.scale > .25) { this.scale = Math.max(.25, this.scale * (avg > 1 / 25 ? .6 : .8)); this.storm.scale = this.scale * Math.min(1.25, this.pr); this.storm.resize(this.w, this.h); } return this.scale <= .25;
  }
  draw() { this.storm.draw(); }
}
