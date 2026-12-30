// The elements as themselves, for the Mixing Lab: a ball of fire, a ball of water, a floating rock, a ball of wind, a ball of lightning, a ball of steel in chains, a ball of smoke, and the mixed ones.
// Each of them can also be pulled out into a stream that follows a path. mixer.js decides where they go.
import * as THREE from 'three';
import { ASSETS, SHARED, rockMaterial } from './golem.js';
import { soft } from './flow.js';
import { Skin, tube, waterSkin, windSkin, flameSkin, fireBall } from './surface.js';
import { AIR, DROP, EMBER, FLAME, SMOKE, SNOW, WIND, noise } from './flow.js';
import { Arcs, hash } from './arcs.js';
import { block, steel } from './steel.js';
import { iceMat, thorn } from './ice.js';
import { ELEMENTS } from './data.js';

const TAU = Math.PI * 2, V = THREE.Vector3, rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const dice = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, P = new V(), Q = new V(), O = new THREE.Object3D(), C = new THREE.Color();
const COLOR = { fire: '#ff8a2a', water: '#48b8ff', earth: '#ffb060', air: '#a8ffe4', lightning: '#ffe27a', metal: '#cfe0f2', smoke: '#b9aee6', ice: '#a5e6ff', nature: '#8fe04a', magma: '#ff6a1c', sand: '#ffcf7a', robot: '#4fe0ff', shadow: '#a56bff', magnet: '#ff6a90', poison: '#b6f02a', mirror: '#ff9fe6' };

export function makeEssence({ scene, flow, dust, small }) {
  const N = small ? 30 : 46, stage = new THREE.Group(); scene.add(stage);
  const ring = (n) => Array.from({ length: n }, () => new V());

  /** A body of one element. ball(p, r, t): the ball. flowing(pts, w, k): the stream. w: how thick, k: 0 to 1, how much of it there is. */
  const make = {
    fire() {
      const sun = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fireBall(true)), mats = [flameSkin({ long: 1.3, wide: .42, speed: 4.6, lick: .95, glow: .22 }), flameSkin({ long: .9, wide: .26, speed: 6.4, lick: .8, thick: .8, glow: .05 })], rib = mats.map((m, i) => new Skin(stage, N, 9, m, { order: 5 + i })); sun.renderOrder = 5; sun.frustumCulled = false; stage.add(sun);
      return {
        ball(p, r, dt) {
          sun.visible = r > .02; if (!sun.visible) return; sun.position.copy(p); sun.scale.setScalar(r * 1.75); flow.light(p.x, p.y, p.z + r + .6, COLOR.fire, 1.5 * r); flow.shine(p.x, r * 3.2, '#ff7a20', .45 * r);
          for (let n = flow.many(.55 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z + rnd(-.2, .3), Math.cos(a) * .8, Math.sin(a) * .5 + 1.5, 0, rnd(.014, .032), rnd(.6, 1.3), { g: -1.2, drag: .9, turb: 8, stretch: .10 }); }
          for (let n = flow.many(.16 * r, dt); n--;) flow.add(FLAME, p.x + rnd(-.7, .7) * r, p.y + r * rnd(.5, .95), p.z - .1, rnd(-.3, .3), rnd(1.4, 2.4), 0, rnd(.14, .24) * r * 1.4, rnd(.3, .5), { g: -3, drag: 2, grow: 1.4, turb: 4, stretch: .3 });
        },
        flowing(pts, w, k, dt) {
          rib.forEach((s, q) => {
            let far = 0; for (let i = 0; i < N; i++) {
              const u = i / (N - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], p = pts[i]; if (i) far += p.distanceTo(pts[i - 1]); let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1, fat = w * (q ? .62 : 1.25) * (.30 + .70 * ease(u * 2.2)) * (1 - .35 * ease((u - .82) / .18)), end = ease(u / .12) * ease((1 - u) / .07); nx /= l; ny /= l;
              for (let j = 0; j < 9; j++) { const v = j / 4 - 1; s.put(i, j, p.x + nx * v * fat, p.y + ny * v * fat, p.z + (q ? .05 : 0)); s.look(i, j, (.92 - 1.62 * Math.pow(Math.abs(v), 1.5)) - (1 - end) * 1.5, k, q ? .30 : .05); s.uv(i, j, far, v * fat + q * 3.3); }
            } s.done(); });
          const h = pts[N - 1]; flow.light(h.x, h.y, h.z + .7, COLOR.fire, 1.5 * k);
          for (let n = flow.many(1.3 * k, dt); n--;) { const i = 2 + Math.random() * (N - 3) | 0, p = pts[i], o = pts[i - 1]; P.subVectors(p, o).multiplyScalar(14); flow.add(Math.random() < .3 ? FLAME : EMBER, p.x + rnd(-.1, .1), p.y + rnd(-.1, .1), p.z + .1, P.x * .5 + rnd(-.8, .8), P.y * .5 + rnd(-.8, .8) + .5, 0, Math.random() < .3 ? rnd(.08, .15) : rnd(.014, .032), rnd(.25, .7), { g: -1, drag: 2, turb: 7, stretch: .2, grow: 1.4 }); }
        },
        still() { rib.forEach(s => s.hide()); }, off() { sun.visible = false; rib.forEach(s => s.hide()); },
      };
    },
    water() {
      const A = small ? 13 : 19, B = small ? 19 : 29, body = new Skin(stage, A, B, waterSkin({ scale: [.55, 1], speed: .16, bump: .55, foam: .05, clear: .08, sleek: true }), { round: true, order: 4 }), jet = new Skin(stage, N, 15, waterSkin({ scale: [.42, 1], speed: .62, bump: .6, foam: .12, clear: .08, sleek: true }), { round: true, order: 5 });
      const M = small ? 20 : 30, bands = [0, 1].map(i => new Skin(stage, M, 9, waterSkin({ scale: [.5, 1], speed: .8, bump: .5, foam: .2, clear: .15, sleek: true }), { round: true, order: 5 + i })), bp = ring(M); let t = 0;
      return {
        ball(p, r, dt) {
          t += dt; if (r < .02) { body.hide(); bands.forEach(b => b.hide()); return; } flow.light(p.x, p.y, p.z + r + .6, COLOR.water, .9 * r); flow.shine(p.x, r * 2.8, '#2a90ff', .28 * r);
          for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i / (A - 1) * Math.PI, b = j % (B - 1) / (B - 1) * TAU, x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = Math.sin(a) * Math.sin(b), w = 1 + .055 * Math.sin(3.1 * y + t * 3.0 + 2 * x) + .045 * Math.sin(4.2 * x - t * 3.7 + z * 2) + .035 * Math.sin(5 * z + t * 2.6 + y * 3); body.put(i, j, p.x + x * r * w, p.y + y * r * w * (1 + .04 * Math.sin(t * 2.2)), p.z + z * r * w); body.look(i, j, -.42 + 2.2 * Math.max(0, w - 1.05), 1, 0); body.uv(i, j, i / (A - 1) * 1.6, j / (B - 1)); } body.done();
          // two streams that run around it
          bands.forEach((s, q) => { for (let i = 0; i < M; i++) { const u = i / (M - 1), a = t * (q ? -2.3 : 2.7) + (q ? -1 : 1) * u * 3.7, R = r * (1.30 + .07 * Math.sin(u * 9 + t * 5)), tip = q ? 1.05 : -.62; bp[i].set(Math.cos(a) * R, Math.sin(a) * R * Math.sin(tip) + .04 * Math.sin(a * 3 + t * 4), Math.sin(a) * R * Math.cos(tip)).add(p); } tube(s, bp, u => r * .12 * Math.sin(Math.PI * clamp(u * .96 + .02)) ** .6 * (.55 + .7 * u) + .002, u => -.35 + .7 * ease((u - .8) / .2), () => 1, 1.4); });
          for (let n = flow.many(.34 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(DROP, p.x + Math.cos(a) * r * 1.2, p.y + Math.sin(a) * r * .9, p.z + rnd(-.2, .4), -Math.sin(a) * 1.3, Math.cos(a) * 1.1 + .6, 0, rnd(.012, .030), rnd(.4, .8), { g: 5, stretch: .14, drag: .5 }); }
        },
        flowing(pts, w, k, dt) {
          const s = SHARED.uTime.value; tube(jet, pts, (u, a) => w * .62 * (.22 + .78 * ease(u * 1.8)) * Math.sqrt(clamp((1 - u) / .06)) * (1 + .16 * Math.sin(u * 17 - s * 11 + a) + .10 * Math.sin(u * 31 - s * 17 - a * 2)) + .002, u => -.28 + 1.0 * ease((u - .84) / .16), u => k * ease(u / .05), 3.2, .7); flow.light(pts[N - 1].x, pts[N - 1].y, pts[N - 1].z + .7, COLOR.water, .9 * k);
          for (let n = flow.many(1.5 * k, dt); n--;) { const i = 2 + Math.random() * (N - 3) | 0, p = pts[i]; P.subVectors(p, pts[i - 1]).multiplyScalar(13); flow.add(DROP, p.x + rnd(-.12, .12), p.y + rnd(-.12, .12), p.z + rnd(0, .2), P.x + rnd(-1, 1), P.y + rnd(-1, 1) + .4, 0, rnd(.010, .030), rnd(.3, .7), { g: 6, stretch: .16, drag: .6 }); }
        },
        still() { jet.hide(); }, off() { body.hide(); jet.hide(); bands.forEach(b => b.hide()); },
      };
    },
    air() {
      const A = small ? 13 : 19, B = small ? 17 : 25, body = new Skin(stage, A, B, windSkin({ scale: [.8, 2], speed: .5, stripes: 3, spin: 1.5, wind: 1.7, wide: .52, thick: .95, veil: 1.6 }), { round: true, order: 4 }), heart = new Skin(stage, A, B, windSkin({ scale: [.7, 2], speed: .7, stripes: 2, spin: 2.3, wind: -1.4, wide: .5, thick: .8, veil: 1.2 }), { round: true, order: 3 });
      const jets = [0, 1].map(i => new Skin(stage, N, 13, windSkin({ scale: [1, 1.6], speed: .9, stripes: i ? 2 : 3, spin: i ? 3.2 : 2.2, wind: i ? 5 : 3.4, wide: i ? .6 : .46, thick: 1, veil: i ? 2.2 : 1.1 }), { round: true, order: 5 + i })), M = small ? 20 : 30, bands = [0, 1, 2].map(i => new Skin(stage, M, 5, windSkin({ scale: [.9, .5], speed: 1.6, thick: 1, veil: 2.4 }), { order: 6 })); let t = 0;
      const ball = (s, p, r, turn, squash) => { for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i / (A - 1) * Math.PI, b = j % (B - 1) / (B - 1) * TAU + turn, w = 1 + .06 * Math.sin(4 * a + t * 5); s.put(i, j, p.x + Math.sin(a) * Math.cos(b) * r * w, p.y + Math.cos(a) * r * squash, p.z + Math.sin(a) * Math.sin(b) * r * w); s.look(i, j, .45 * Math.sin(a), .35 + .65 * Math.sin(a), 0); s.uv(i, j, i / (A - 1), j / (B - 1)); } s.done(); };
      return {
        ball(p, r, dt) {
          t += dt; if (r < .02) { body.hide(); heart.hide(); bands.forEach(b => b.hide()); return; } ball(body, p, r, t * .8, 1); ball(heart, p, r * .66, -t * 1.3, .95); flow.light(p.x, p.y, p.z + r + .6, COLOR.air, .55 * r); flow.shine(p.x, r * 2.8, '#7fe8cc', .16 * r);
          bands.forEach((s, q) => { const tip = [.25, 1.15, -.85][q], go = [3.4, -2.8, 3.0][q]; for (let i = 0; i < M; i++) { const u = i / (M - 1), a = t * go + Math.sign(go) * u * 4.2 + q * 2.1, R = r * (1.22 + .10 * q + .05 * Math.sin(u * 7 + t * 4)), x = Math.cos(a) * R, y = Math.sin(a) * R * Math.sin(tip), z = Math.sin(a) * R * Math.cos(tip), wd = r * .11 * Math.sin(Math.PI * u) ** .8; for (let j = 0; j < 5; j++) { const v = j / 2 - 1; s.put(i, j, p.x + x * (1 + v * wd * .3), p.y + y + v * wd, p.z + z * (1 + v * wd * .3)); s.look(i, j, 1.2 - .7 * Math.abs(v), Math.sin(Math.PI * u) * (1 - .6 * Math.abs(v))); s.uv(i, j, u * 1.8, v * .5 + q); } } s.done(); });
          for (let n = flow.many(.5 * r, dt); n--;) { const a = rnd(0, TAU), R = r * rnd(1, 1.5); flow.add(WIND, p.x + Math.cos(a) * R, p.y + rnd(-.8, .8) * r, p.z + Math.sin(a) * R * .6, -Math.sin(a) * 3.4, rnd(-.3, .7), Math.cos(a) * 2, rnd(.06, .13), rnd(.25, .5), { stretch: .8, drag: 1.2, alpha: .7 }); }
        },
        flowing(pts, w, k, dt) {
          jets.forEach((s, q) => tube(s, pts, u => w * (q ? .42 : .92) * (.25 + .75 * ease(u * 1.6)) * (1 - .55 * ease((u - .85) / .15)) + .002, u => .5 * (1 - Math.abs(2 * u - 1)) + .25, u => k * ease(u / .1) * ease((1 - u) / .10), 2.6)); flow.light(pts[N - 1].x, pts[N - 1].y, pts[N - 1].z + .7, COLOR.air, .5 * k);
          for (let n = flow.many(1.5 * k, dt); n--;) { const i = 2 + Math.random() * (N - 3) | 0, p = pts[i]; P.subVectors(p, pts[i - 1]).multiplyScalar(18); flow.add(Math.random() < .12 ? AIR : WIND, p.x + rnd(-.2, .2), p.y + rnd(-.2, .2), p.z + rnd(0, .2), P.x, P.y, 0, Math.random() < .12 ? .03 : rnd(.05, .11), rnd(.2, .45), { stretch: .7, drag: 1, alpha: .8 }); }
        },
        still() { jets.forEach(s => s.hide()); }, off() { body.hide(); heart.hide(); jets.forEach(s => s.hide()); bands.forEach(b => b.hide()); },
      };
    },
    earth: () => rocky({ tone: { a: 0x8a7560, b: 0x66574a, c1: 0xff9a34, c2: 0xffd27a }, bits: [0x8a7560, 0x6d5f55, 0xa19481], glow: 1.4, color: COLOR.earth, shine: '#c98a3a', much: .8 }),
    magma: () => rocky({ tone: { a: 0x2b2220, b: 0x191413, c1: 0xff4208, c2: 0xffb21e }, bits: [0x3a2d29, 0x241c1a, 0x4b3a33], glow: 5.2, torn: 1.12, color: COLOR.magma, shine: '#ff5a14', much: .8, hot: true }),
  };
  /** A rock that light shines out of, in a ring of stones. */
  function rocky(o) {
      const own = { uDamage: { value: o.torn || .85 }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color('#fff') }, uGlowK: { value: o.glow }, uCharge: { value: .5 } }, mat = rockMaterial(o.tone, 'A', own), rockM = rockMaterial({ a: 0xffffff, b: 0x6f5f52, c1: 0x9a6b3c, c2: 0xd9b27c }, 'A'), big = new THREE.Mesh(ASSETS.geos.boulder, mat); big.castShadow = true; big.frustumCulled = false; stage.add(big);
      const COUNT = small ? 34 : 60, sets = ['rub0', 'rub1', 'rub2'].map(g => { const m = new THREE.InstancedMesh(ASSETS.geos[g], rockM, COUNT / 3 | 0); m.castShadow = true; m.frustumCulled = false; m.visible = false; stage.add(m); for (let i = 0; i < m.count; i++) m.setColorAt(i, C.setHex(o.bits[i % 3])); return m; }), size = sets.map(m => { m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere.radius || .1; }), full = (ASSETS.geos.boulder.boundingSphere || { radius: .5 }).radius; let t = 0, r0 = 0, at = new V();
      // every stone is either in the ring around the rock (out 0) or on its way along the stream (out 1)
      const lay = (pts, w, k, r) => sets.forEach((m, g) => {
        for (let i = 0; i < m.count; i++) {
          const n = i * 3 + g, a = dice(n), b = dice(n + 71), c = dice(n + 133), s = .055 + .085 * b * b + (n % 11 === 0 ? .07 : 0); let sz = s * 1.55; const ro = t * (.9 + 1.1 * c), th = a * TAU + ro * (n % 2 ? .9 : .75), R = r * (1.25 + .42 * b), tip = (c - .5) * 1.1 + (n % 2 ? .35 : -.3); P.set(Math.cos(th) * R, Math.sin(th) * R * Math.sin(tip) + (dice(n + 9) - .5) * r * .35, Math.sin(th) * R * Math.cos(tip)).add(at);
          if (pts) { const u = clamp((n + .5) / COUNT * .97 + .02 * Math.sin(t * 3 + n)), f = u * (N - 1), i0 = f | 0, i1 = Math.min(N - 1, i0 + 1); Q.lerpVectors(pts[i0], pts[i1], f - i0); const e = dice(n + 51) * TAU + t * 4, q = w * (.15 + .75 * c) * (.45 + .55 * Math.sin(Math.PI * clamp(u * .9 + .08))); Q.x += Math.cos(e) * q; Q.y += Math.sin(e) * q; Q.z += Math.sin(e * 1.3 + n) * q; P.lerp(Q, k); sz *= 1 + .55 * k * (n % 5 === 0 ? 1.6 : .6); }
          O.position.copy(P); O.rotation.set(t * (1 + 2.4 * a) + n, t * (1.4 + 2 * b) + n * 2, n); O.scale.setScalar(Math.max(.0001, sz / size[g] * (r > .02 || pts ? 1 : 0) * (pts ? 1 : clamp(r / .4)))); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
        } m.instanceMatrix.needsUpdate = true; m.visible = true; });
      return {
        ball(p, r, dt) {
          t += dt; r0 = r; at.copy(p); big.visible = r > .02; if (big.visible) { big.position.copy(p); big.rotation.set(.25 + .1 * Math.sin(t * .7), t * .45, .12 * Math.sin(t * .9)); big.scale.setScalar(r * 1.12 / full); } own.uCharge.value = .45 + .25 * Math.sin(t * 3); lay(null, 0, 0, Math.max(r, .001)); flow.light(p.x, p.y, p.z + r + .7, o.color, o.much * r); flow.shine(p.x, r * 2.6, o.shine, .28 * o.much * r);
          if (o.hot) { for (let n = flow.many(.5 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z + rnd(-.2, .4), Math.cos(a) * .8, Math.sin(a) * .5 + 1.4, 0, rnd(.014, .034), rnd(.6, 1.3), { g: -1, drag: .9, turb: 8, stretch: .1 }); } } else if (Math.random() < dt * 9 * r) dust(p.x + rnd(-1, 1) * r, p.y - r * .8, .4);
        },
        flowing(pts, w, k, dt) { at.copy(pts[0]); lay(pts, w, k, Math.max(r0, .05)); flow.light(pts[N - 1].x, pts[N - 1].y, pts[N - 1].z + .7, o.color, o.much * k); for (let n = flow.many(.5 * k, dt); n--;) { const p = pts[2 + Math.random() * (N - 3) | 0]; dust(p.x + rnd(-.2, .2), p.y + rnd(-.2, .2), .45); } },
        still() {}, off() { big.visible = false; sets.forEach(m => { m.visible = false; }); },
      };
  }

  // the ball is drawn as one picture: dark blue glass, a white-hot heart, and threads of light that wander from the heart to the glass
  const PLASMA = `varying vec2 v; uniform float uT, uS; uniform sampler2D uN;
void main(){ vec2 p = v * 1.5; float r = length(p) + 1e-4; if (r > 1.5) discard; float in1 = 1. - smoothstep(.97, 1., r), z = sqrt(max(1. - r * r, 0.)), a = atan(p.y, p.x + 1e-5);
  vec3 L = vec3(0.); float al = 0.;
  if (r < 1.) { float th = 0., wide = 0.; for (int i = 0; i < 3; i++) { float k = float(i), sp = (k - 1.) * .5 + .22; vec2 q = vec2(cos(a), sin(a)) * (.17 + .075 * k); vec4 n = texture2D(uN, q + vec2(uT * .05 * sp + k * .37, r * .30 - uT * .16)), m = texture2D(uN, q * 2.3 + vec2(r * .55 - uT * .21, k * .61 + uT * .07)); float x = n.x * .62 + m.y * .38 - .5 + .03 * (k - 1.), w = .010 + .007 * z; th += w * w / (x * x + w * w) * smoothstep(.30, .52, m.z); wide += .004 / (x * x + .010) * smoothstep(.30, .52, m.z); }
    float out1 = smoothstep(1.02, .55, r); th *= .35 + .65 * smoothstep(.06, .3, r); float heart = exp(-r * r * 13.), rim = pow(clamp(1. - z, 0., 1.), 2.2);
    L = mix(vec3(.012, .016, .085), vec3(.06, .07, .34), rim) + vec3(1.05, .74, .16) * wide * .24 * (.4 + .6 * out1) + vec3(1.5, 1.32, .62) * min(th, 1.6) + vec3(1.7, 1.45, .8) * heart + vec3(.36, .42, 1.5) * rim * .75 + vec3(1.2) * smoothstep(.93, .99, dot(vec3(p, z), normalize(vec3(-.5, .62, .6)))) * .5; al = .93 * in1; L *= in1; }
  float g = exp(-max(r - .97, 0.) * 5.) * smoothstep(1.5, 1.05, r); L += mix(vec3(.10, .13, .62), vec3(.8, .55, .12), .35) * g * smoothstep(.95, 1.005, r) * uS;
  gl_FragColor = vec4(min(max(L, 0.), vec3(3.)), al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  make.lightning = () => {
    const u = { uT: { value: rnd(0, 9) }, uS: { value: 1 }, uN: { value: soft() } }, globe = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: PLASMA })); globe.renderOrder = 5; globe.frustumCulled = false; stage.add(globe);
    const arcs = new Arcs(stage, small ? 620 : 900, { order: 6.6 }), A = new V(), B = new V(), tmp = Array.from({ length: N }, () => new V()); let t = rnd(0, 9);
    return {
      ball(p, r, dt) {
        t += dt; u.uT.value = t; arcs.begin(); globe.visible = r > .02; if (!globe.visible) return; const beat = Math.floor(t * 17), fl = .8 + .35 * hash(beat); u.uS.value = fl; globe.position.copy(p); globe.scale.setScalar(r * 1.5); flow.light(p.x, p.y, p.z + r + .6, COLOR.lightning, 1.3 * r * fl); flow.shine(p.x, r * 3, '#6a70ff', .34 * r * fl);
        // sparks that leap over the glass, a few reach out into the air
        for (let i = 0; i < 6; i++) { const n = Math.floor(t * (6 + i) + i * 3.3), h = hash(n * 3.1 + i * 17); if (h < .28) continue; const a = hash(n + i * 7) * TAU, far = i > 3, b = a + (hash(n * 1.7 + i) - .5) * (far ? .9 : 2.2) , R = r * (far ? 1.55 + .5 * hash(n + 5) : 1.03), k = 1 - ((t * (6 + i) + i * 3.3) % 1) * .7; A.set(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0, .14 * r).add(p); B.set(Math.cos(b) * R, Math.sin(b) * R, .2 * r).add(p); arcs.spark(A, B, { w: .016 * (.6 + r), amp: .16 * r, k, seed: n + i * 31, n: 10, glow: 7, bow: far ? 0 : r * .24, bx: Math.cos((a + b) / 2), by: Math.sin((a + b) / 2) }); }
        for (let n = flow.many(.18 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z, Math.cos(a) * rnd(1, 3), Math.sin(a) * rnd(1, 3), 0, rnd(.012, .026), rnd(.2, .5), { g: 3, drag: 1.5, stretch: .12 }); }
      },
      // the stream: three bolts that braid along the way it takes, new corners many times a second
      flowing(pts, w, k, dt) {
        for (let q = 0; q < 3; q++) {
          const n = Math.floor(t * 21 + q * .33), th = (u) => [.050, .030, .022][q] * (.45 + .75 * ease(u * 2.4)) * (1 - .45 * ease((u - .85) / .15)); for (let i = 0; i < N; i++) { const u0 = i / (N - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)]; let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1, e = Math.min(1, u0 * 6, (1 - u0) * 9), s = (hash(i * 1.0 + n * 13.7 + q * 101) - .5) * 1.5 * w * (q ? 1.15 : .75) + Math.sin(u0 * 15 + t * 9 + q * 2.1) * w * .55 * (q ? 1 : .35); tmp[i].set(pts[i].x + nx / l * s * e, pts[i].y + ny / l * s * e, pts[i].z + (hash(i + n * 5.1 + q * 57) - .5) * w * .7 * e + .04 * q); }
          arcs.strip(tmp, (u) => th(u) * 6.5, k * (q ? .5 : .85), 1, 2); arcs.strip(tmp, th, k);
          if (!q) for (let i = 0; i < 4; i++) { const h = hash(n * 2.3 + i * 11), j = 4 + Math.floor(h * (N - 8)), g = hash(n + i * 5) * TAU; A.copy(tmp[j]); B.set(Math.cos(g), Math.sin(g), .2).multiplyScalar(w * (1.2 + 1.5 * hash(n + i))).add(A); arcs.spark(A, B, { w: .015, amp: .09, k: k * .9, seed: n + i * 7, n: 7 }); }
        }
        const h = pts[N - 1]; flow.light(h.x, h.y, h.z + .7, COLOR.lightning, 1.5 * k * (.7 + .5 * hash(Math.floor(t * 17))));
        for (let n = flow.many(.7 * k, dt); n--;) { const p = pts[2 + Math.random() * (N - 3) | 0]; flow.add(EMBER, p.x, p.y, p.z + .1, rnd(-3, 3), rnd(-3, 3), 0, rnd(.012, .028), rnd(.15, .45), { g: 2, drag: 2, stretch: .14 }); }
      },
      still() {}, end() { arcs.done(); }, off() { globe.visible = false; arcs.begin(); arcs.done(); },
    };
  };

  // a ball of riveted plates that glows in the gaps, two chains that run around it, and splinters. The stream: three chains that wind around each other
  make.metal = () => {
    const uE = { value: 1 }, ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, small ? 5 : 7), steel('labball', { color: '#aebdcd', shine: .95, uniforms: { uE }, frag: `vec3 d=normalize(vO);float la=asin(clamp(d.y,-1.,1.))/3.14159*5.+.5,row=floor(la),fy=fract(la),cnt=row==0.?9.:abs(row)==1.?8.:5.,lo=(atan(d.z,d.x)/6.28318+.5)*cnt+mod(row,2.)*.5,fx=fract(lo),id=fract(sin(row*17.3+floor(lo)*7.1)*43.7);
float wx=min(fx,1.-fx)*cos(asin(clamp(d.y,-.98,.98)))*6.28318/cnt,wy=min(fy,1.-fy)*.628,seam=min(wx,wy);base*=.62+.55*id;base=mix(vec3(.02,.018,.02),base,smoothstep(.018,.034,seam));float gap=smoothstep(.030,.0,seam);hot=vec3(1.7,.62,.10)*gap*uE*(.55+.45*sin(uTime*3.+id*20.));base*=1.+.5*smoothstep(.05,.036,seam)*step(.034,seam);
float rv=length(vec2(wx-.085,wy-.085));base*=1.-.6*smoothstep(.040,.030,rv);base+=vec3(.55)*smoothstep(.030,.012,rv);` }));
    ball.castShadow = true; ball.frustumCulled = false; stage.add(ball);
    const M = small ? 22 : 30, linkG = new THREE.TorusGeometry(.5, .17, small ? 6 : 8, small ? 12 : 18), links = new THREE.InstancedMesh(linkG, steel('lablink', { color: '#c4d0dc', shine: 1 }), M * 3), chips = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), steel('labchip', { color: '#dfe8f2', shine: 1.1, flatShading: true }), small ? 24 : 40);
    for (const m of [links, chips]) { m.castShadow = true; m.frustumCulled = false; m.visible = false; stage.add(m); } const T = new V(), X = new V(), Y = new V(), Zv = new V(), basis = new THREE.Matrix4(), S = new V(), at = new V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), UP = new V(0, 0, 1); let t = 0, r0 = 0;
    const along = (pts, u, out, tan) => { const f = clamp(u) * (N - 1), a = Math.min(N - 2, f | 0); out.lerpVectors(pts[a], pts[a + 1], f - a); tan.subVectors(pts[a + 1], pts[a]).normalize(); };
    const turn = (tan, roll, out) => { X.copy(tan).normalize(); Y.crossVectors(UP, X); if (Y.lengthSq() < .01) Y.set(0, 1, 0); Y.normalize(); Zv.crossVectors(X, Y); basis.makeBasis(X, Y, Zv); return out.setFromRotationMatrix(basis).multiply(qb.setFromAxisAngle(T.set(1, 0, 0), roll)); };
    const lay = (pts, w, k, r) => {
      let long = 0; if (pts) for (let i = 1; i < N; i++) long += pts[i].distanceTo(pts[i - 1]);
      for (let c = 0; c < 3; c++) for (let i = 0; i < M; i++) {
        const n = c * M + i, R = r * [1.32, 1.5, 1.42][c], go = [1.1, -.9, .8][c], tip = [.42, -.95, 1.35][c], th = i / M * TAU + t * go, roll = i % 2 ? 1.57 : 0; let sz = R * TAU / M * .84, show = c < 2 ? 1 : 0; P.set(Math.cos(th) * R, Math.sin(th) * R * Math.sin(tip), Math.sin(th) * R * Math.cos(tip)).add(at); T.set(-Math.sin(th), Math.cos(th) * Math.sin(tip), Math.cos(th) * Math.cos(tip)); turn(T.clone(), roll, qa); O.quaternion.copy(qa); O.position.copy(P);
        if (pts) { const u = (i / M + t * .22) % 1; along(pts, u, Q, S); const a = u * 8 + t * 3.2 + c / 3 * TAU, fat = w * .52 * Math.sin(Math.PI * clamp(.12 + u * .8)); X.set(-S.y, S.x, 0).normalize(); Q.addScaledVector(X, Math.cos(a) * fat); Q.z += Math.sin(a) * fat; S.addScaledVector(X, -Math.sin(a) * fat * 1.4); S.z += Math.cos(a) * fat * 1.4; turn(S.clone(), roll, P.set(0, 0, 0) && qa); const e = ease(k); O.position.lerp(Q, e); O.quaternion.slerp(qa, e); sz = sz + (clamp(long / M * .92, .06, .30) - sz) * e; show = show + (ease(u / .05) * ease((1 - u) / .05) - show) * e; }
        O.scale.set(sz * 1.18, sz * .80, sz * .80).multiplyScalar(Math.max(.0001, r > .02 || pts ? show * (pts ? 1 : clamp(r / .4)) : 0)); O.updateMatrix(); links.setMatrixAt(n, O.matrix);
      }
      for (let i = 0; i < chips.count; i++) { const a = dice(i), b = dice(i + 40), c = dice(i + 90), th = a * TAU + t * (1 + b), R = r * (1.35 + .6 * b); P.set(Math.cos(th) * R, (c - .5) * r * 2.2 + Math.sin(t * 2 + i) * .1, Math.sin(th) * R * .8).add(at); if (pts) { const u = (a + t * (.35 + .3 * b)) % 1; along(pts, u, Q, S); Q.x += (b - .5) * w * 1.9; Q.y += (c - .5) * w * 1.9; Q.z += (dice(i + 7) - .5) * w * 1.6; P.lerp(Q, k); } const s = .018 + .040 * c * c; O.position.copy(P); O.rotation.set(t * (2 + 3 * a) + i, t * (2 + 3 * b), i); O.scale.set(s * 2.1, s, s * .5).multiplyScalar(r > .02 || pts ? 1 : .001); O.updateMatrix(); chips.setMatrixAt(i, O.matrix); }
      for (const m of [links, chips]) { m.instanceMatrix.needsUpdate = true; m.visible = true; }
    };
    const spark = (x, y, z, vx, vy) => flow.add(EMBER, x, y, z, vx + rnd(-1.5, 1.5), vy + rnd(-.5, 2), 0, rnd(.010, .024), rnd(.25, .6), { g: 7, drag: .7, stretch: .12 });
    return {
      ball(p, r, dt) { t += dt; r0 = r; at.copy(p); ball.visible = r > .02; if (ball.visible) { ball.position.copy(p); ball.rotation.set(.22 + .1 * Math.sin(t * .7), t * .55, .1 * Math.sin(t * .9)); ball.scale.setScalar(r * .98); } uE.value = .8 + .3 * Math.sin(t * 2.3); lay(null, 0, 0, Math.max(r, .001)); flow.light(p.x, p.y, p.z + r + .8, COLOR.metal, 1.0 * r); flow.shine(p.x, r * 2.6, '#9db4cc', .20 * r); for (let n = flow.many(.16 * r, dt); n--;) { const a = rnd(0, TAU); spark(p.x + Math.cos(a) * r * 1.2, p.y + Math.sin(a) * r * .8, p.z + .3, -Math.sin(a) * 2, Math.cos(a) * 2); } },
      flowing(pts, w, k, dt) { at.copy(pts[0]); lay(pts, w, k, Math.max(r0, .05)); const h = pts[N - 1]; flow.light(h.x, h.y, h.z + .7, COLOR.metal, 1.0 * k); for (let n = flow.many(.8 * k, dt); n--;) { const i = 2 + Math.random() * (N - 3) | 0, p = pts[i]; P.subVectors(p, pts[i - 1]).multiplyScalar(12); spark(p.x, p.y, p.z + .15, P.x, P.y); } },
      still() {}, off() { ball.visible = links.visible = chips.visible = false; },
    };
  };

  // a ball of rolling smoke with embers deep inside, and puffs that come loose from it. The stream: two bands of it, one in front of the other
  make.smoke = () => {
    const uT = { value: 0 }, uM = { value: soft() }, film = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const TONE = `vec3 tone(float l,float g){vec3 C=mix(vec3(.022,.019,.032),vec3(.100,.090,.130),smoothstep(0.,.34,l));C=mix(C,vec3(.29,.265,.36),smoothstep(.24,.66,l));C=mix(C,vec3(.72,.67,.84),smoothstep(.62,1.02,l));return C*(1.-.8*min(1.,g))+vec3(1.9,.42,.04)*g+vec3(1.4,.9,.3)*smoothstep(.7,1.2,g);}float fold(vec4 A,vec4 B){return (.42-abs(A.z*2.-1.))*.95+(.42-abs(B.x*2.-1.))*.60;}`, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    const ball = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...film, uniforms: { uT, uM }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uT;${TONE}
void main(){vec2 p=v*1.5;float r=length(p),z=sqrt(max(1.-r*r*.8,.02));vec2 c=p/(1.+z)*1.5;vec4 w=texture2D(uM,c*.20+vec2(uT*.02,-uT*.04));vec2 q=c*.36+(w.xy-.5)*.30+vec2(uT*.025,-uT*.055),q1=q+vec2(-.030,.050);vec4 A=texture2D(uM,q),B=texture2D(uM,q*2.1+vec2(uT*.03,-uT*.09)),A1=texture2D(uM,q1),B1=texture2D(uM,q1*2.1+vec2(uT*.03,-uT*.09));float n=fold(A,B),n1=fold(A1,B1),e=(1.-r)*1.9+n*.52;
float cov=smoothstep(0.,.20,e);if(cov<.006)discard;vec3 N=normalize(vec3(p,z));float l=clamp(dot(N,normalize(vec3(-.45,.75,.48)))*.40+.30+(n-n1)*1.05+n*.22,0.,1.),g=smoothstep(.02,.34,-n)*smoothstep(.45,.70,B.y*.6+A.y*.4)*smoothstep(1.,.35,r)*(.75+.25*sin(uT*2.3+A.w*20.));gl_FragColor=vec4(tone(l,g),1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*.97);}` })); ball.renderOrder = 5; ball.frustumCulled = false; stage.add(ball);
    const band = () => new THREE.ShaderMaterial({ ...film, uniforms: { uT, uM }, vertexShader: 'attribute vec3 aF;varying vec3 vF;varying vec2 vU;void main(){vF=aF;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vF;varying vec2 vU;uniform sampler2D uM;uniform float uT;${TONE}
void main(){vec2 q=vU*vec2(.34,.50)+vec2(-uT*.42,vF.z);q+=(texture2D(uM,q*.5+vec2(-uT*.10,.3)).xy-.5)*.22;vec2 q1=q+vec2(-.028,.050);vec4 A=texture2D(uM,q),B=texture2D(uM,q*2.1-vec2(uT*.30,.2)),A1=texture2D(uM,q1),B1=texture2D(uM,q1*2.1-vec2(uT*.30,.2));float n=fold(A,B),n1=fold(A1,B1),e=vF.x+n*.62,cov=smoothstep(0.,.26,e)*vF.y;if(cov<.006)discard;float l=clamp(.36+(n-n1)*1.05+n*.25+vU.y*.5,0.,1.),g=smoothstep(.02,.34,-n)*smoothstep(.45,.70,B.y*.6+A.y*.4)*smoothstep(.1,.7,vF.x);gl_FragColor=vec4(tone(l,g),1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*.96);}` });
    const rib = [1, 0].map(i => new Skin(stage, N, 9, band(), { order: 5 + i })), puff = (x, y, z, vx, vy, s) => flow.add(SMOKE, x, y, z, vx, vy, 0, s, rnd(.7, 1.3), { g: -.6, drag: 1.1, grow: 2.4, alpha: .46, hue: 1, spin: rnd(-.6, .6) }), ember = (x, y, z, vx, vy) => flow.add(EMBER, x, y, z, vx, vy, 0, rnd(.012, .026), rnd(.5, 1.1), { g: -.8, drag: .9, turb: 8, stretch: .1 });
    return {
      ball(p, r, dt) { uT.value += dt; ball.visible = r > .02; if (!ball.visible) return; ball.position.copy(p); ball.scale.setScalar(r * 1.62); flow.light(p.x, p.y, p.z + r + .7, COLOR.smoke, .55 * r); flow.shine(p.x, r * 2.8, '#8f84b8', .20 * r); for (let n = flow.many(.20 * r, dt); n--;) { const a = rnd(0, TAU); puff(p.x + Math.cos(a) * r * .85, p.y + Math.sin(a) * r * .8, p.z - .15, Math.cos(a) * .35, .5 + rnd(0, .4), rnd(.16, .26) * r); } for (let n = flow.many(.22 * r, dt); n--;) { const a = rnd(0, TAU); ember(p.x + Math.cos(a) * r * .8, p.y + Math.sin(a) * r * .8, p.z + .2, Math.cos(a) * .5, rnd(.4, 1.4)); } },
      flowing(pts, w, k, dt) {
        uT.value += dt * .5; rib.forEach((s, q) => { let far = 0; for (let i = 0; i < N; i++) { const u = i / (N - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], p = pts[i]; if (i) far += p.distanceTo(pts[i - 1]); let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1, fat = w * (q ? .80 : 1.35) * (.35 + .65 * ease(u * 2)), end = ease(u / .12) * ease((1 - u) / .10); nx /= l; ny /= l; for (let j = 0; j < 9; j++) { const v = j / 4 - 1; s.put(i, j, p.x + nx * v * fat, p.y + ny * v * fat, p.z + (q ? .06 : -.02)); s.look(i, j, (.78 - 1.15 * Math.abs(v) ** 1.8) - (1 - end) * 1.4, k, q * .37); s.uv(i, j, far, v * fat); } } s.done(); });
        const h = pts[N - 1]; flow.light(h.x, h.y, h.z + .7, COLOR.smoke, .7 * k); for (let n = flow.many(.5 * k, dt); n--;) { const i = 2 + Math.random() * (N - 3) | 0, p = pts[i]; P.subVectors(p, pts[i - 1]).multiplyScalar(6); if (Math.random() < .5) puff(p.x, p.y, p.z - .1, P.x * .4, P.y * .4 + .3, rnd(.10, .20)); else ember(p.x, p.y, p.z + .15, P.x + rnd(-1, 1), P.y + rnd(-1, 1)); }
      },
      still() { rib.forEach(s => s.hide()); }, off() { ball.visible = false; rib.forEach(s => s.hide()); },
    };
  };

  // ---------- the mixed ones: only as balls, until one of them is part of a mix itself ----------
  /** The same directions all around, evenly spread. */
  const around = n => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y); return new V(Math.cos(a) * q, y, Math.sin(a) * q); }), UP = new V(0, 1, 0);
  const group = () => { const g = new THREE.Group(); g.visible = false; stage.add(g); return g; }, crowd = (g, geo, mat, n, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = shadow; g.add(m); return m; };
  const only = (ball, off) => ({ ball, flowing() {}, still() {}, off });
  // ice: a star of crystals, with splinters that drift around it
  make.ice = () => {
    const g = group(), mat = iceMat({ clear: .16, glow: .10 }), D = around(26), star = [3, 8].map((s, q) => { const m = crowd(g, thorn(s), mat, 13); for (let i = 0; i < 13; i++) { const n = i * 2 + q, l = .78 + .50 * dice(n + 4) ** 1.5, w = 1.05 + .55 * dice(n + 9); O.position.set(0, 0, 0); O.quaternion.setFromUnitVectors(UP, D[n]); O.scale.set(w, l, w); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } return m; }), bitsM = crowd(stage, thorn(5), mat, 16); bitsM.visible = false; let t = 0; star[0].renderOrder = 5;
    return only((p, r, dt) => {
      t += dt; g.visible = bitsM.visible = r > .02; if (!g.visible) return; g.position.copy(p); g.rotation.set(.25 + .1 * Math.sin(t * .6), t * .35, .1 * Math.sin(t * .8)); g.scale.setScalar(r * 1.02);
      for (let i = 0; i < 16; i++) { const a = dice(i) * TAU + t * (.5 + .5 * dice(i + 30)), R = r * (1.35 + .35 * dice(i + 60)), tip = i % 2 ? .4 : -.3; O.position.set(Math.cos(a) * R, Math.sin(a) * R * Math.sin(tip) + (dice(i + 7) - .5) * r * .5, Math.sin(a) * R * Math.cos(tip)).add(p); O.rotation.set(t + i, t * 1.3 + i * 2, i); const s = r * (.12 + .16 * dice(i + 90)); O.scale.set(s * 1.4, s * 1.5, s * 1.4); O.updateMatrix(); bitsM.setMatrixAt(i, O.matrix); } bitsM.instanceMatrix.needsUpdate = true;
      flow.light(p.x, p.y, p.z + r + .7, COLOR.ice, .7 * r); flow.shine(p.x, r * 2.7, '#7ad0ff', .24 * r); for (let n = flow.many(.45 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(SNOW, p.x + Math.cos(a) * r * 1.1, p.y + Math.sin(a) * r * 1.1, p.z + rnd(-.2, .5), rnd(-.2, .2), rnd(-.5, .1), 0, rnd(.012, .030), rnd(.8, 1.6), { g: .3, drag: .6, turb: 1.5 }); }
    }, () => { g.visible = bitsM.visible = false; });
  };
  // nature: a ball of leaves with flowers in it
  make.nature = () => {
    const g = group(), petal = (l, w, bend, cup) => { const P = [], rows = [[0, .0], [.22, .72], [.50, 1], [.78, .66], [1, 0]].map(([u, k]) => [-1, 0, 1].map(s => [s * w * k, bend * u * u + cup * Math.abs(s) * k, u * l])); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; P.push(...a, ...c, ...b, ...b, ...c, ...d); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.computeVertexNormals(); return q; };
    const COUNT = small ? 150 : 230, mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .55, side: THREE.DoubleSide, flatShading: true }), leaves = crowd(g, petal(.52, .15, .16, .05), mat, COUNT), D = around(COUNT), X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), GREEN = ['#2f7a1c', '#4a9c24', '#6fbf2e', '#9ad93f', '#24601a'];
    const lay = (m, i, d, turn, lift, s) => { Y.copy(d); X.crossVectors(Math.abs(d.y) > .9 ? new V(1, 0, 0) : UP, Y).normalize(); Z.crossVectors(X, Y); O.position.copy(d).multiplyScalar(lift); M.makeBasis(X, Y, Z); O.quaternion.setFromRotationMatrix(M); O.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn)).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -.42)); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
    for (let i = 0; i < COUNT; i++) { lay(leaves, i, D[i], dice(i) * TAU, .74 + .14 * dice(i + 40), .75 + .55 * dice(i + 80)); leaves.setColorAt(i, C.set(GREEN[i * 7 % 5])); }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.80, 2), new THREE.MeshStandardMaterial({ color: '#173d12', roughness: .9 })); g.add(core);
    const F = around(9), blooms = crowd(g, petal(.30, .13, -.02, .05), mat, 9 * 6), hearts = crowd(g, new THREE.IcosahedronGeometry(.062, 1), new THREE.MeshStandardMaterial({ color: '#ffd23a', roughness: .5, emissive: '#7a4a00' }), 9); F.forEach((d, i) => { for (let j = 0; j < 6; j++) { lay(blooms, i * 6 + j, d, j / 6 * TAU + i, 1.02, 1); blooms.setColorAt(i * 6 + j, C.set(['#ff7ab8', '#ff9ccb', '#f25a9e'][(i + j) % 3])); } O.position.copy(d).multiplyScalar(1.07); O.scale.setScalar(1); O.updateMatrix(); hearts.setMatrixAt(i, O.matrix); });
    // the stream: a vine that winds along the path with its leaves opening behind the tip, and loose leaves and petals whirling around it
    const VINE = N * 2, vine = crowd(stage, new THREE.CylinderGeometry(1, 1, 1, 7, 1), new THREE.MeshStandardMaterial({ color: '#4f8f26', roughness: .7, emissive: '#0c2404' }), VINE), many = small ? 90 : 170, fly = crowd(stage, petal(.30, .10, .14, .05), mat, many), T = new V(), W = new V(), U = new V(); vine.visible = fly.visible = false; for (let i = 0; i < many; i++) fly.setColorAt(i, C.set(i % 6 === 5 ? ['#ff7ab8', '#ff9ccb'][i % 2] : GREEN[i * 7 % 5]));
    const along = (pts, u, out) => { const x = clamp(u) * (N - 1), k = Math.min(N - 2, Math.floor(x)); out.lerpVectors(pts[k], pts[k + 1], x - k); T.subVectors(pts[k + 1], pts[k]); if (T.lengthSq() < 1e-9) T.set(1, 0, 0); T.normalize(); W.set(-T.y, T.x, 0); if (W.lengthSq() < 1e-6) W.set(0, 1, 0); W.normalize(); U.crossVectors(T, W); return out; };
    let t = 0; const only2 = (ball, off) => ({ ball, still() { vine.visible = fly.visible = false; }, off() { off(); vine.visible = fly.visible = false; },
      flowing(pts, w, k, dt) {
        vine.visible = fly.visible = true; for (let i = 0; i < VINE; i++) { const s = i % 2, u0 = Math.floor(i / 2) / N, u1 = u0 + 1.35 / N, at = (u, o) => { along(pts, u, o); const a = u * 15 + s * Math.PI - t * 3, r = w * .34 * Math.sin(Math.PI * clamp(u * .94 + .04)); return o.addScaledVector(W, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r); }; at(u0, P); at(u1, Q); const l = P.distanceTo(Q), fat = w * (s ? .12 : .17) * ease(u0 * 7) * ease((1 - u0) * 5) * k; O.position.copy(P).lerp(Q, .5); Q.sub(P); if (l > 1e-5) O.quaternion.setFromUnitVectors(UP, Q.divideScalar(l)); O.scale.set(Math.max(.001, fat), Math.max(.001, l * 1.06), Math.max(.001, fat)); O.updateMatrix(); vine.setMatrixAt(i, O.matrix); } vine.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < many; i++) { const loose = i % 3 === 0, u = (dice(i) + t * (loose ? .85 : .42) * (.7 + .6 * dice(i + 9))) % 1, a = dice(i + 20) * TAU + t * (loose ? 6 : 3) + u * 12, r = w * (loose ? .75 + .55 * dice(i + 40) : .42 + .12 * dice(i + 40)), open = ease(u * 6) * ease((1 - u) * 6) * k; along(pts, u, P); O.position.copy(P).addScaledVector(W, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r); O.rotation.set(a + t * (loose ? 5 : 0), dice(i + 60) * TAU + (loose ? t * 4 : 0), a * .7); O.scale.setScalar(Math.max(.001, (.55 + .5 * dice(i + 80)) * open * w * 2.4)); O.updateMatrix(); fly.setMatrixAt(i, O.matrix); } fly.instanceMatrix.needsUpdate = true;
        const h = pts[N - 1]; flow.light(h.x, h.y, h.z + .7, '#d8ff9a', .8 * k); for (let n = flow.many(.5 * k, dt); n--;) { const p = pts[2 + Math.random() * (N - 3) | 0]; flow.add(EMBER, p.x + rnd(-.2, .2), p.y + rnd(-.2, .2), p.z + .15, rnd(-.6, .6), rnd(-.3, .9), 0, rnd(.010, .020), rnd(.5, 1.1), { g: -.2, drag: .6, turb: 4 }); }
      } });
    return only2((p, r, dt) => {
      t += dt; g.visible = r > .02; if (!g.visible) return; g.position.copy(p); g.rotation.set(.30 + .12 * Math.sin(t * .7), t * .38, .12 * Math.sin(t * .9)); g.scale.setScalar(r * .98 * (1 + .015 * Math.sin(t * 2.2)));
      flow.light(p.x, p.y, p.z + r + .7, '#e8ffb8', .8 * r); flow.shine(p.x, r * 2.6, '#7bd23a', .22 * r); for (let n = flow.many(.18 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r * 1.1, p.y + Math.sin(a) * r, p.z + rnd(0, .4), rnd(-.2, .2), rnd(.1, .6), 0, rnd(.010, .020), rnd(1, 2), { g: -.2, drag: .6, turb: 4 }); }
    }, () => { g.visible = false; });
  };
  // robot: a ball of steel blocks around something that glows. Blocks push out and slide back in
  make.robot = () => {
    const g = group(), cells = []; for (let x = -2; x < 3; x++) for (let y = -2; y < 3; y++) for (let z = -2; z < 3; z++) { const l = Math.hypot(x, y, z); if (l < 2.46 && l > 1.1) cells.push(new V(x, y, z)); }
    const m = crowd(g, block(1, 1, 1, .10), steel('labcube', { color: '#ffffff', metalness: .55, roughness: .42, shine: .75 }), cells.length), core = new THREE.Mesh(new THREE.IcosahedronGeometry(.74, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 2.3, 3.0) })); g.add(core); cells.forEach((c, i) => m.setColorAt(i, C.set(i % 11 === 3 ? '#ff8a1c' : ['#4a5a6c', '#2e3946', '#64788e'][i * 5 % 3]))); let t = 0;
    return only((p, r, dt) => {
      t += dt; g.visible = r > .02; if (!g.visible) return; g.position.copy(p); g.rotation.set(.42 + .1 * Math.sin(t * .6), t * .42, .1 * Math.sin(t * .8)); g.scale.setScalar(r * 1.0); const cell = .405;
      cells.forEach((c, i) => { const w = Math.sin(t * (.9 + .5 * dice(i)) + dice(i + 20) * TAU), out = ease((w - .55) / .3) * .55 * (dice(i + 50) > .45 ? 1 : 0); O.position.copy(c).multiplyScalar(cell); P.copy(c).normalize(); O.position.addScaledVector(P, out * cell); O.rotation.set(0, 0, 0); O.scale.setScalar(cell * .85); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; core.material.color.setRGB(.2, 2.1 + .5 * Math.sin(t * 5), 2.8 + .5 * Math.sin(t * 5));
      flow.light(p.x, p.y, p.z + r + .7, COLOR.robot, .9 * r); flow.shine(p.x, r * 2.7, '#28d2f6', .26 * r);
    }, () => { g.visible = false; });
  };
  const PIC = (uniforms, body) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uM: { value: soft() }, uN: { value: noise() }, ...uniforms }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D uM,uN;uniform float uT;\n${body}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; stage.add(m); return m; };
  // sand: a ball with ripples that wander over it, and a ring of blown sand around it
  make.sand = () => {
    const m = PIC({}, `float dune(vec3 d,float w){return sin(d.y*15.+w*5.+d.x*2.5-uT*.9);}
void main(){vec2 p=v*1.75;float r=length(p);vec3 L=vec3(0.);float al=0.;vec2 e=vec2(p.x+p.y*.28,(p.y-p.x*.28)*3.6);float q=length(e),a=atan(e.y,e.x+1e-5);vec4 g=texture2D(uM,vec2(a*.4774+uT*.16-q*.22,q*.62)),h=texture2D(uN,vec2(a*.955+uT*.34-q*.3,q*1.9));float ring=smoothstep(1.12,1.24,q)*(1.-smoothstep(1.44,1.70,q))*smoothstep(.36,.66,g.x*.55+h.y*.45),front=step(e.y,0.);
vec3 RC=mix(vec3(.52,.30,.10),vec3(1.05,.76,.38),clamp(g.y*.6+h.x*.6,0.,1.));
if(r<1.){float z=sqrt(max(1.-r*r,0.));vec3 N=vec3(p,z);float c=cos(uT*.35),s=sin(uT*.35);vec3 d=vec3(N.x*c+N.z*s,N.y*.95+N.z*.18,N.z*c-N.x*s);float w=texture2D(uM,vec2(atan(d.z,d.x+1e-5)*.3183,d.y*.32)).x,w2=texture2D(uM,d.xy*.42+d.z*.31).y,k=dune(d,w),k2=dune(d+vec3(.02,.045,0.),w),l=clamp(dot(N,normalize(vec3(-.45,.72,.52)))*.55+.40+(k-k2)*.55+(w2-.5)*.35,0.,1.),gr=texture2D(uN,d.xy*2.3+d.z*1.7).z;
L=mix(vec3(.17,.085,.030),vec3(.62,.38,.15),smoothstep(.08,.55,l));L=mix(L,vec3(1.10,.84,.47),smoothstep(.5,.98,l));L*=.82+.36*gr;L+=vec3(1.,.72,.35)*pow(clamp(1.-z,0.,1.),2.6)*.55;L*=1.-.35*smoothstep(1.02,1.12,q)*(1.-smoothstep(1.4,1.7,q))*front;al=smoothstep(1.,.975,r);L*=al;}
float ro=ring*mix(1.-al,1.,front)*.92;L=mix(L,RC,ro);al=max(al,ro);if(al<.004)discard;gl_FragColor=vec4(L/max(al,.001),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`);
    return only((p, r, dt) => { m.material.uniforms.uT.value += dt; m.visible = r > .02; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(r * 1.75); flow.light(p.x, p.y, p.z + r + .7, COLOR.sand, .7 * r); flow.shine(p.x, r * 2.7, '#e0a850', .24 * r); if (Math.random() < dt * 12 * r) dust(p.x + rnd(-1.2, 1.2) * r, p.y - r * .5, .4); }, () => { m.visible = false; });
  };
  // shadow: ink that rolls over itself, and something that looks out of it
  make.shadow = () => {
    const uE = { value: new THREE.Vector4(0, 0, 1, 0) }, m = PIC({ uE }, `uniform vec4 uE;float fold(vec4 A,vec4 B){return (.42-abs(A.z*2.-1.))*.95+(.42-abs(B.x*2.-1.))*.60;}
void main(){vec2 p=v*1.55;float r=length(p),z=sqrt(max(1.-r*r*.8,.02));vec2 c=p/(1.+z)*1.5;vec4 w=texture2D(uM,c*.20+vec2(uT*.03,-uT*.05));float tw=(1.-min(r,1.))*1.2+uT*.12,cs=cos(tw),sn=sin(tw);vec2 k=mat2(cs,-sn,sn,cs)*c,q=k*.36+(w.xy-.5)*.42+vec2(uT*.03,-uT*.06),q1=q+vec2(-.030,.050);vec4 A=texture2D(uM,q),B=texture2D(uM,q*2.1+vec2(uT*.05,-uT*.12)),A1=texture2D(uM,q1),B1=texture2D(uM,q1*2.1+vec2(uT*.05,-uT*.12));float n=fold(A,B),n1=fold(A1,B1),e=(1.-r)*1.5+n*.62;
float cov=smoothstep(0.,.06,e);if(cov<.006)discard;vec3 N=normalize(vec3(p,z));float l=clamp(dot(N,normalize(vec3(-.45,.75,.48)))*.40+.26+(n-n1)*1.1+n*.22,0.,1.);vec3 C=mix(vec3(.003,.0015,.007),vec3(.012,.005,.030),smoothstep(0.,.42,l));C=mix(C,vec3(.050,.021,.135),smoothstep(.38,.84,l));C=mix(C,vec3(.20,.09,.52),smoothstep(.80,1.10,l));
C+=vec3(.70,.27,1.85)*smoothstep(.0,.06,e)*(1.-smoothstep(.07,.26,e))*(.35+.75*B.w);float g=smoothstep(.06,.36,-n)*smoothstep(.50,.72,B.y*.6+A.y*.4)*smoothstep(1.,.3,r);C+=vec3(.55,.20,1.5)*g;
vec2 y=p-uE.xy;y.x=abs(y.x)-.25;float dd=y.y-y.x*.42,s=length(vec2(y.x*6.2,dd*11./max(uE.z,.05))),ha=exp(-dot(y,y)*22.);C+=vec3(.45,.16,1.2)*ha*.55*uE.z;C=mix(C,mix(vec3(1.5,.9,2.8),vec3(2.7,2.4,3.),1.-smoothstep(0.,.8,s)),1.-smoothstep(.85,1.05,s));gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*.98);}`); let t = 0;
    return only((p, r, dt) => { t += dt; m.material.uniforms.uT.value = t; m.visible = r > .02; if (!m.visible) return; const b = t % 3.7, lid = b < .16 ? Math.abs(b - .08) / .08 : 1; uE.value.set(.16 * Math.sin(t * .8) + .06 * Math.sin(t * 2.3), .08 + .06 * Math.sin(t * 1.1), lid, 0); m.position.copy(p); m.scale.setScalar(r * 1.62); flow.light(p.x, p.y, p.z + r + .7, COLOR.shadow, .7 * r); flow.shine(p.x, r * 2.8, '#7a3dff', .24 * r); for (let n = flow.many(.25 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z + .2, Math.cos(a) * .5, rnd(.2, 1), 0, rnd(.012, .024), rnd(.5, 1.1), { g: -.5, drag: .9, turb: 8, stretch: .1 }); } }, () => { m.visible = false; });
  };

  // magnet: a ball that is red on one side and blue on the other, lines of force around it, and iron that can't get away
  make.magnet = () => {
    const uS = { value: 0 }, m = PIC({ uS }, `uniform float uS;
void main(){vec2 p=v*1.9;float r=length(p),c=cos(uS),s=sin(uS);vec2 d=mat2(c,-s,s,c)*p;vec3 L=vec3(0.);float al=0.;vec4 n=texture2D(uM,d*.22+vec2(uT*.02,-uT*.03));
vec2 a=vec2(-.62,0.),b=vec2(.62,0.),da=d-a,db=d-b;float psi=atan(da.y,da.x+1e-5)-atan(db.y,db.x+1e-5),phi=log((length(da)+.03)/(length(db)+.03)),side=smoothstep(-.35,.35,phi*.6),li=pow(clamp(.5+.5*cos(psi*7.),0.,1.),26.),run=.45+.55*(.5+.5*sin(phi*2.6-uT*4.)),out1=smoothstep(.98,1.05,r)*smoothstep(1.86,1.25,r);vec3 H=mix(vec3(2.1,.10,.24),vec3(.10,.46,2.3),side);L+=H*li*run*out1*1.1+H*exp(-max(r-1.,0.)*4.2)*.40*smoothstep(1.86,1.3,r);al=clamp(li*run*out1*.8,0.,1.);
if(r<1.){float z=sqrt(max(1.-r*r,0.));vec3 N=vec3(p,z);float x=d.x+(n.x-.5)*.22,sd=smoothstep(-.03,.03,x),gap=smoothstep(.085,.035,abs(x));vec4 g=texture2D(uN,(d/(1.+z))*vec2(.9,.9)+.3);float l=clamp(dot(N,normalize(vec3(-.45,.75,.5)))*.62+.42+(g.x-.5)*.35,0.,1.3),sp=pow(max(0.,dot(N,normalize(vec3(-.35,.62,1.05)))),46.);vec3 C=mix(vec3(.52,.012,.035),vec3(.015,.085,.60),sd)*(.25+1.25*l);C=mix(C,vec3(.55,.57,.62)*(.35+.95*l),smoothstep(.60,.68,abs(d.x)));float fr=pow(clamp(1.-z,0.,1.),2.4);C+=mix(vec3(1.5,.10,.20),vec3(.12,.40,1.7),sd)*fr*.9+vec3(1.1)*sp;float v1=pow(clamp(1.-abs(n.y*2.-1.)*2.6,0.,1.),4.);C+=mix(vec3(2.,.5,.35),vec3(.4,.9,2.2),sd)*v1*.35*(1.-smoothstep(.6,.7,abs(d.x)));C=mix(C,vec3(2.2,1.9,2.4),gap*(.75+.25*sin(uT*7.)));float e=smoothstep(1.,.975,r);L=mix(L,C,e);al=max(al,e);}
if(al<.003&&max(L.r,max(L.g,L.b))<.004)discard;gl_FragColor=vec4(L,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*(r<1.?1.:1.),al);}`), KINDS = [[1, .5, .35], [.55, .55, .55], [1.3, .28, .28], [.7, .7, .22]], g = group(), iron = KINDS.map(([x, y, z], i) => crowd(g, block(x, y, z, .06), steel('labiron' + i, { color: ['#8b98aa', '#c8923a', '#a9b7c8', '#6d7888'][i], metalness: .6, roughness: .4, shine: .8 }), 7)); let t = 0;
    return only((p, r, dt) => {
      t += dt; m.visible = g.visible = r > .02; if (!m.visible) return; m.material.uniforms.uT.value = t; uS.value = -.35 + .30 * Math.sin(t * .7); m.position.copy(p); m.scale.setScalar(r * 1.9); g.position.copy(p); g.scale.setScalar(r);
      iron.forEach((q, k) => { for (let i = 0; i < 7; i++) { const n = k * 7 + i, h = dice(n + 3), a = dice(n) * TAU + t * (1.1 + .7 * h) * (n % 2 ? 1 : -1), R = 1.38 + .34 * dice(n + 11) + .06 * Math.sin(t * 2 + n), tip = n % 2 ? .55 : -.45; O.position.set(Math.cos(a) * R, Math.sin(a) * R * Math.sin(tip) + .10 * Math.sin(t * 1.6 + n), Math.sin(a) * R * Math.cos(tip)); O.rotation.set(t * (1 + h) + n, t * .9 + n, a); O.scale.setScalar(.16 + .12 * dice(n + 17)); O.updateMatrix(); q.setMatrixAt(i, O.matrix); } q.instanceMatrix.needsUpdate = true; });
      flow.light(p.x - r, p.y, p.z + r + .7, '#ff3355', .7 * r); flow.shine(p.x, r * 2.8, Math.sin(t * 2) > 0 ? '#ff3355' : '#3f7cff', .24 * r);
    }, () => { m.visible = g.visible = false; });
  };
  // poison: a ball of slime that can't keep still, with bubbles going up inside it and drops running off
  make.poison = () => {
    const m = PIC({}, `float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float body(vec2 p){float a=atan(p.y,p.x+1e-5),d=length(p)-(.93+.035*sin(a*3.+uT*2.1)+.03*sin(a*5.-uT*2.7)+.02*sin(a*8.+uT*3.3));for(int i=0;i<4;i++){float f=float(i),x=-.60+.40*f+.05*sin(f*7.),q=fract(uT*(.23+.05*f)+f*.37),L=-.72-.30*sin(3.1416*min(q*1.5,1.))-(.12+.05*sin(f*3.))*1.;float y=clamp(p.y,L,-.2);d=sm(d,length(p-vec2(x,y))-(.055+.02*sin(f*5.)),.14);float fy=L-.10-1.4*q*q;if(q>.35)d=min(d,length((p-vec2(x,fy))*vec2(1.,.72))-.05*(1.-q));}return d;}
vec3 bub(vec2 p,float s){vec2 g=p*s+vec2(0.,-uT*.55*s*.4),i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i,vec2(41.3,17.9)))*4375.5),h2=fract(h*17.3);f-=vec2(h-.5,h2-.5)*.5;float R=.10+.20*h2,l=length(f)/R,on=step(.45,h);return vec3(on*smoothstep(.62,.95,l)*(1.-smoothstep(.95,1.05,l)),on*(1.-smoothstep(.0,.26,length(f/R-vec2(-.38,.40)))),on*(1.-smoothstep(.95,1.02,l)));}
void main(){vec2 p=v*1.75;float d=body(p),al=smoothstep(.012,-.012,d);if(al<.004)discard;vec2 e=vec2(.02,0.);vec2 g=vec2(body(p+e)-body(p-e),body(p+e.yx)-body(p-e.yx))/.04;float k=clamp(-d*1.25,0.,1.),z=sqrt(max(k*(2.-k),0.));vec3 N=normalize(vec3(g*(1.-z),.12+z));vec2 q=p-N.xy*.28;vec4 a=texture2D(uM,q*.24+vec2(uT*.03,uT*.05)),b=texture2D(uM,q*.60+a.xy*.3-vec2(uT*.04,-uT*.06));
vec3 C=mix(vec3(.040,.115,.010),vec3(.190,.43,.012),smoothstep(.3,.7,b.x));C=mix(C,vec3(.115,.028,.21),smoothstep(.52,.74,a.w)*.85);C*=.55+.75*clamp(N.y*.6+.6,0.,1.3);vec3 B1=bub(q,2.3),B2=bub(q*1.0+5.,4.2);C+=vec3(.50,.90,.10)*(B1.x*.75+B2.x*.45)+vec3(1.1,1.25,.75)*(B1.y*.9+B2.y*.6);
float f=1.-z;C+=vec3(.45,.82,.05)*f*f*1.05;C+=vec3(1.,1.,.85)*(pow(max(0.,dot(N,normalize(vec3(-.42,.62,.75)))),52.)*1.6+pow(max(0.,dot(N,normalize(vec3(.62,-.10,.65)))),24.)*.22);gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
al*=.96;gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`); let t = 0;
    return only((p, r, dt) => { t += dt; m.material.uniforms.uT.value = t; m.visible = r > .02; if (!m.visible) return; m.position.copy(p); m.scale.set(r * 1.75 * (1 + .03 * Math.sin(t * 3.1)), r * 1.75 * (1 - .03 * Math.sin(t * 3.1)), r * 1.75); flow.light(p.x, p.y, p.z + r + .7, COLOR.poison, .8 * r); flow.shine(p.x, r * 2.8, '#9fe01c', .26 * r); for (let n = flow.many(.10 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(SMOKE, p.x + Math.cos(a) * r * .8, p.y + r * rnd(.3, .9), p.z - .2, rnd(-.2, .2), rnd(.4, .9), 0, rnd(.14, .24) * r, rnd(.8, 1.5), { g: -.5, drag: 1, grow: 2.2, alpha: .22, hue: 1, spin: rnd(-.6, .6) }); } for (let n = flow.many(.3 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .9, p.z + .2, Math.cos(a) * .4, rnd(.3, 1.1), 0, rnd(.012, .026), rnd(.5, 1.2), { g: -.5, drag: .9, turb: 6, stretch: .05 }); } }, () => { m.visible = false; });
  };

  // mirror: a ball of cut glass that turns, every little face with a light of its own
  make.mirror = () => {
    const m = PIC({}, `float h(vec3 p){return fract(sin(dot(p,vec3(41.3,17.9,29.7)))*4375.5);}
void main(){vec2 p=v*1.6;float r=length(p);if(r>1.)discard;vec3 N=vec3(p,sqrt(max(0.,1.-r*r)));float a=uT*.45,c=cos(a),s=sin(a);vec3 q=N;q.xz=mat2(c,s,-s,c)*q.xz;q.xy=mat2(.92,.39,-.39,.92)*q.xy;vec3 g=q*3.3,i=floor(g),f=abs(fract(g)-.5);vec3 j=vec3(h(i),h(i+5.),h(i+9.))-.5,M=normalize(N+j*.9);float y=M.y+.3*M.x,sh=M.x*.7+M.y*.6+h(i+2.)*.3+uT*.05;
vec3 rb=clamp(abs(fract(sh+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.),C=mix(vec3(.10,.02,.20),vec3(.62,.16,.66),smoothstep(-.8,.1,y));C=mix(C,vec3(1.,.80,.98),smoothstep(.15,.85,y));C=mix(C,C*.5+rb*.7,.35);C+=vec3(.8,.65,.85)*smoothstep(.44,.5,max(f.x,max(f.y,f.z)))*.35+vec3(1.5)*smoothstep(.86,.97,dot(M,normalize(vec3(-.45,.6,.65))));C+=rb*pow(r,6.)*.5;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
float al=smoothstep(1.,.975,r);gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`); let t = 0;
    return only((p, r, dt) => { t += dt; m.material.uniforms.uT.value = t; m.visible = r > .02; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(r * 1.6); flow.light(p.x, p.y, p.z + r + .7, COLOR.mirror, .8 * r); flow.shine(p.x, r * 2.8, '#ff9fe6', .26 * r); for (let n = flow.many(.3 * r, dt); n--;) { const a = rnd(0, TAU); flow.add(EMBER, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .9, p.z + .2, Math.cos(a) * .4, rnd(.3, 1.1), 0, rnd(.012, .026), rnd(.5, 1.2), { g: -.3, drag: .9, turb: 5, stretch: .05 }); } }, () => { m.visible = false; });
  };

  const have = {}, was = [null, null], PARTS = new Set(Object.values(ELEMENTS).flatMap(e => e.mix || [])), get = (k, el) => { const n = k + el; if (!have[n]) { have[n] = make[el](); have[n].off(); } return have[n]; }, api = {
    N, COLOR,
    /** Everything there is, once, so that nothing has to be prepared while it moves. */
    ready() { for (const el of PARTS) for (const k of [0, 1]) get(k, el); },
    /** One element, for this picture. k: which of the two. p: where the ball is, r: how big. pts, w, much: the stream, if there is one. */
    show(k, el, p, r, dt, pts = null, w = 0, much = 1) { if (was[k] && was[k] !== el) get(k, was[k]).off(); was[k] = el; const b = get(k, el); b.ball(p, r, dt); if (pts) b.flowing(pts, w, much, dt); else b.still(); b.end?.(); },
    hide() { for (const k of [0, 1]) if (was[k]) { get(k, was[k]).off(); was[k] = null; } },
    get on() { return !!was[0]; },
  };
  return api;
}
