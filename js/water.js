// The Water powers: smooth water that runs, curls, wraps around people and falls apart into drops. Rules in sim.js, numbers in data.js.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { maw } from './sim.js';
import { DROP, SHEET, MIST, AIR } from './flow.js';
import { Skin, tube, waterSkin, bubbleSkin } from './surface.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, two = f => [0, 1].map(f), many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), BLUE = '#3fb4ff';
/** Slow, smooth, never repeating: what makes water look alive. */
const sway = (a, b, t) => Math.sin(a * 1.7 + b * 2.3 + t) * .5 + Math.sin(a * 3.1 - b * 1.9 + t * 1.7 + 1) * .3 + Math.sin(a * 6.3 + b * 4.1 - t * 2.3 + 2) * .2;

/** Reads a smooth curve through [place, height] points. */
const curve = (L, u) => { let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const [a, p] = L[i], [b, q] = L[i + 1]; return lerp(p, q, ease((u - a) / (b - a))); };
// the shark, from its nose (0) to its tail (1): how tall and how wide it is
const TALL = [[0, .05], [.05, .20], [.13, .36], [.24, .52], [.38, .60], [.52, .54], [.68, .36], [.84, .19], [1, .08]], WIDE = [[0, .08], [.05, .26], [.13, .38], [.24, .47], [.38, .52], [.52, .44], [.68, .27], [.84, .12], [1, .05]];

export function makeWater(scene, flow, circle) {
  const { add, many, splash, light, shine } = flow, Z = [[.10, 1], [-.10, -1]];
  let clock = 0;

  // ---------- the beam: a hard jet with two streams twisting around it ----------
  const JN = 46, jets = two(() => ({ core: new Skin(scene, JN, 15, waterSkin({ scale: [1, 1], speed: 2.6, bump: 1.0, foam: .22, clear: .10, stripes: 2, spin: 2.6 }), { round: true, order: 4 }), arms: Z.map(() => new Skin(scene, JN, 8, waterSkin({ scale: [1, 1], speed: 2.4, foam: .40, clear: .15 }), { round: true, order: 4 })), p: Array.from({ length: JN }, V), q: Array.from({ length: JN }, V), a: V(), b: V(), k: 0, tail: 1 }));
  function drawJet(i, w, dt, hands) {
    const j = jets[i], b = w.beams.find(b => b.by === i), live = b && b.t; if (live) { hands(i, j.a); j.a.x += b.dir * .16; j.b.set(b.x + b.dir * b.len, b.y + b.slope * b.len, .05); if (j.tail >= 1) j.k = 0; j.tail = 0; j.k = Math.min(1, j.k + dt * 9); j.hit = b.hit; j.dir = b.dir; } else j.tail = Math.min(1, j.tail + dt * 6.5);
    if (j.tail >= 1) { j.core.hide(); j.arms.forEach(s => s.hide()); return; }
    const t = clock, L = j.a.distanceTo(j.b), u0 = j.tail * .96, ex = j.b.x, ey = j.b.y, back = j.dir > 0 ? Math.PI : 0, thin = 1 - j.tail * .6;       // when he lets go, the last of it still flies on
    j.p.forEach((p, n) => { const u = u0 + (1 - u0) * n / (JN - 1), m = Math.sin(u * 3.1) * Math.min(1, L / 3); p.lerpVectors(j.a, j.b, u); p.y += sway(u * L * 1.1 - t * 17, i, 0) * .05 * m; p.z += sway(u * L * 1.3 - t * 15, 3, 1) * .05 * m; });
    const R = .20 * j.k * thin, fat = (u, a) => R * (.55 + .5 * Math.min(1, u * 5) + .30 * u * u) * (1 + .26 * sway(u * L * 2.1 - t * 26, a * 1.0, 0) * (a % 6.2832 ? 1 : 1) * Math.min(1, u * 6)) * (u > .96 ? 1.25 : 1);
    tube(j.core, j.p, (u, a) => fat(u, Math.sin(a) + Math.cos(a) * 2), u => .02 + .25 * u * u + (u > .92 ? .5 : 0), u => Math.min(1, u * 14 + .3) * (j.tail ? Math.min(1, u * 5) : 1), L * .42, L * .55);
    j.arms.forEach((s, n) => { j.q.forEach((p, m) => { const u = m / (JN - 1), a = u * L * 3.4 - t * 19 + n * Math.PI, r = R * (1.15 + .45 * Math.sin(u * 7 - t * 9 + n)) * Math.min(1, u * 5); p.copy(j.p[m]); p.y += Math.cos(a) * r; p.z += Math.sin(a) * r; }); tube(s, j.q, u => .052 * j.k * thin * Math.min(1, u * 9) * (1.1 - .35 * u) * (1 + .4 * Math.sin(u * L * 8 - t * 30)), u => .25 + .4 * u, u => j.tail ? Math.min(1, u * 5) : 1, L * .5, 0); });
    light(ex - j.dir * .5, ey, .6, BLUE, .55 * j.k); shine((j.a.x + ex) / 2, L * .55, BLUE, .05 * j.k);
    for (let n = many(1.5, dt); n--;) { const u = rnd(u0, 1); add(SHEET, lerp(j.a.x, ex, u), lerp(j.a.y, ey, u) + rnd(-.1, .1), rnd(-.05, .2), j.dir * rnd(8, 14), rnd(-.6, .6) + (ey - j.a.y) / Math.max(.3, L) * 9, 0, rnd(.09, .16), rnd(.08, .16), { stretch: .16, grow: 1.7, alpha: .7 }); }
    for (let n = many(1.1, dt); n--;) { const u = rnd(Math.max(.1, u0), 1); add(DROP, lerp(j.a.x, ex, u), lerp(j.a.y, ey, u), rnd(-.1, .25), j.dir * rnd(3, 9), rnd(-1, 2.4), rnd(-1, 1.4), rnd(.012, .03), rnd(.3, .7), { g: 12, stretch: .14, floor: 1 }); }
    if (live) {                                    // it bursts against them, and bounces back
      const k = j.hit ? 1 : .5; for (let n = many(3.4 * k, dt); n--;) { const a = back + rnd(-1.5, 1.5), s = rnd(2, 7.5); add(DROP, ex + rnd(-.1, .1), ey + rnd(-.25, .25), rnd(-.1, .4), Math.cos(a) * s, Math.sin(a) * s + 1.2, rnd(-2, 2.6), rnd(.014, .04), rnd(.35, .8), { g: 13, stretch: .15, floor: 1, drag: .6 }); }
      for (let n = many(1.0 * k, dt); n--;) { const a = back + rnd(-1.45, 1.45), s = rnd(2, 5); add(SHEET, ex, ey + rnd(-.2, .2), rnd(.1, .35), Math.cos(a) * s, Math.sin(a) * s + .5, 0, rnd(.14, .26), rnd(.16, .30), { stretch: .14, grow: 2.5, drag: 3, g: 5 }); } for (let n = many(.35, dt); n--;) add(MIST, ex - j.dir * rnd(0, .4), ey + rnd(-.4, .4), .1, -j.dir * rnd(.4, 1.6), rnd(-.2, .7), 0, rnd(.3, .55), rnd(.4, .8), { grow: 2.2, drag: 2, alpha: .42 });
    }
  }

  // ---------- the bubble ----------
  const ball = new THREE.SphereGeometry(1, 44, 30), glass = two(() => bubbleSkin()), orb = m => { const q = new THREE.Mesh(ball, m); q.visible = false; q.frustumCulled = false; q.renderOrder = 5; scene.add(q); return q; };
  const shotM = bubbleSkin(), shots = two(() => orb(shotM)), traps = glass.map(m => ({ m: orb(m), k: 0, v: 0, on: false })); shotM.userData.uK.value.set(.10, 1);
  function drawBubbles(w, dt) {
    shots.forEach((m, i) => {
      const b = w.bubbles[i]; m.visible = !!b; if (!b) return; const k = ABILITIES.bubble.r * 1.08 * (1 - Math.exp(-b.t / 4)), s = .10 * Math.sin(b.t * .32) + .06; m.position.set(b.x, b.y + .03 * Math.sin(b.t * .2), .05); m.scale.set(k * (1 + s), k * (1 - s * .8), k); shine(b.x, .7, BLUE, .10); light(b.x, b.y, .5, BLUE, .25);
      for (let n = many(.5, dt); n--;) add(DROP, b.x - b.dir * rnd(.2, .4), b.y + rnd(-.3, .3), rnd(-.2, .3), -b.dir * rnd(.1, .8), rnd(-.2, .6), 0, rnd(.012, .028), rnd(.3, .7), { g: 6, floor: 1 }); if (many(.12, dt)) add(AIR, b.x + rnd(-.2, .2), b.y + rnd(-.2, .2), .2, b.dir * 4, rnd(.1, .4), 0, rnd(.03, .07), .5, {});
    });
    traps.forEach((q, i) => {
      const f = w.f[i], on = f.state === 'bubble'; if (on && !q.on) { q.k = .5; q.v = 5; } q.on = on; q.m.visible = on; if (!on) return;
      q.v += ((1 - q.k) * 170 - q.v * 7) * Math.min(.03, dt); q.k += q.v * Math.min(.03, dt);                     // it closes around them, and wobbles like jelly until it settles
      const late = Math.max(0, f.t - 96) / 34, s = .045 * Math.sin(f.t * .13) + (q.k - 1) * .5, z = 1.34 * (1 + .025 * late * Math.sin(f.t * 1.4)); glass[i].userData.uK.value.x = .03 + .05 * Math.abs(q.v) * .15 + .05 * late;
      q.m.position.set(f.x, f.y + 1.02, .05); q.m.scale.set(z * (1 - s) * Math.sqrt(q.k), z * (1 + s) * Math.sqrt(q.k), z); q.m.rotation.y += dt * .5; shine(f.x, 1.5, BLUE, .16); light(f.x, f.y + 1, .8, BLUE, .45);
      for (let n = many(.28, dt); n--;) { const a = rnd(0, 6.28), r = rnd(0, .8); add(AIR, f.x + Math.cos(a) * r, f.y + .5 + Math.sin(a) * r * .5, rnd(0, .6), rnd(-.1, .1), rnd(.5, 1.1), 0, rnd(.02, .07), rnd(.5, .9), { turb: 2 }); } if (many(.12, dt)) add(DROP, f.x + rnd(-.6, .6), f.y - .28, rnd(-.3, .4), 0, 0, 0, rnd(.018, .035), 1, { g: 9, stretch: .1, floor: 1 });
    });
  }

  // ---------- the whip: it swings over his head, cracks, coils around them and hauls them in ----------
  const RN = 100, whips = two(() => ({ skins: [[11, .16, .10, 2], [7, .35, .12, 0], [7, .35, .12, 0]].map(([m, foam, clear, stripes]) => new Skin(scene, RN, m, waterSkin({ scale: [1, 1], speed: 1.5, bump: 1.0, foam, clear, stripes, spin: 2.2 }), { round: true, order: 4 })), p: Array.from({ length: RN }, V), v: Array.from({ length: RN }, V), q: Array.from({ length: RN }, V), goal: V(), h: V(), k: 0, id: null, crack: false, free: 0 }));
  const C0 = V(), UP = V(), E1 = V(), E2 = V();
  function drawWhip(i, w, dt, hands, body) {
    const q = whips[i], l = w.whips.find(l => l.by === i && l !== q.over), f = w.f[i], foe = w.f[1 - i], A = ABILITIES.whip, t = clock, lash = A.at - A.lash;
    if (l) {
      hands(i, q.h, 'N'); if (q.id !== l) { q.id = l; q.crack = q.caught = false; q.k = 0; q.p.forEach(p => p.copy(q.h)); q.v.forEach(v => v.set(0, 0, 0)); } q.k = Math.min(1, q.k + dt * 11); q.free = 0;
      const s = f.face, near = (foe.x - f.x) * s, L = l.hit ? 0 : lerp(.8, near > 0 && near < A.reach + .3 && Math.abs(foe.y - f.y) < 1.6 ? Math.max(.7, near - .55) : A.reach - .35, clamp((l.t + 1) / lash, 0, 1) ** 2.4), aim = Math.atan2(clamp(foe.y + 1.15 - q.h.y, -1.2, 1.4), Math.max(1, near)), late = Math.max(0, l.t - lash);
      const wrap = l.hit ? ease(Math.min(1, (f.t - l.at + 1) / 6)) : 0, coil = l.hit ? .56 : 0, hold = l.hit ? clamp((f.t - l.at) / A.pull, 0, 1) : 0, cx = foe.x, cy = foe.y; if (l.hit) { body(1 - i, C0, UP); E1.set(UP.y, -UP.x, 0).normalize(); E2.crossVectors(E1, UP); C0.addScaledVector(UP, .22); }
      for (let n = 0; n < RN; n++) {
        const u = n / (RN - 1), p = q.p[n], g = q.goal; let stiff;
        if (l.hit && u > 1 - coil) {               // around their chest, two and a half turns, pulling tight
          const c = (u - 1 + coil) / coil, a = (s > 0 ? Math.PI : 0) + s * c * 15 * wrap, r = lerp(.78, .53 + .02 * Math.sin(t * 9 + c * 8), wrap); g.copy(C0).addScaledVector(E1, Math.cos(a) * r).addScaledVector(E2, Math.sin(a) * r * .84).addScaledVector(UP, .16 - c * .46 + .05 * Math.sin(a + 1)); stiff = 46 + 60 * hold;
        } else if (l.hit) {                        // tight between his fist and them, still shivering
          const c = u / (1 - coil), ex = C0.x - s * .53 * Math.abs(E1.x), ey = C0.y + .16, d = Math.abs(ex - q.h.x), m = Math.sin(c * Math.PI), sag = -.20 * (1 - hold) * d * .3; g.set(lerp(q.h.x, ex, c), lerp(q.h.y, ey, c) + m * (sag + .09 * Math.sin(c * 9 - t * 26) * (1.1 - hold * .6)), lerp(q.h.z, .1, c) + m * .10 * Math.cos(c * 8 - t * 22)); stiff = 46;
        } else {                                   // every part of it swings a little later than the part before
          const a0 = 2.6, tt = l.t + 1 - 4.2 * u, sw = ease(tt / (lash - 3.2)), a = lerp(a0, aim, sw) - late * .020 * u * u, r = L * u * (1 - Math.min(.35, late * .012)), wv = Math.sin(u * 10 - l.t * .9) * .16 * u * (1 - sw * .55); const hi = Math.sin(a) * r; g.set(q.h.x + s * (Math.cos(a) * r - Math.sin(a) * wv), q.h.y + (hi > 0 ? hi * (1 - .48 * (1 - sw)) : hi) + Math.cos(a) * wv - late * late * .0022 * u * r, q.h.z * (1 - u) + .12 * Math.sin(u * 7 - l.t * .7) * u); stiff = lerp(70, 34, u);
        }
        if (!n) p.copy(q.h); else { const k = 1 - Math.exp(-stiff * dt); q.v[n].copy(p); p.lerp(g, k); q.v[n].subVectors(p, q.v[n]).divideScalar(Math.max(.001, dt)); }
      }
      const tip = q.p[RN - 1]; if (!l.hit && !q.crack && l.t >= lash) { q.crack = true; splash(tip.x, tip.y, 9, 5, { dir: s > 0 ? 0 : Math.PI, spread: 1.6 }); flow.onCrack?.(tip.x, tip.y); }
      if (l.hit && !q.caught) { q.caught = true; splash(cx - s * .3, cy + 1.15, 22, 5.5, { tall: .3, dir: 1.57, spread: 2.6 }); }
      light(lerp(q.h.x, cx, .6), 1.4, .8, BLUE, .4 * q.k); shine(l.hit ? cx : tip.x, 1.1, BLUE, .05 * q.k);
      if (late > 12 && !l.hit || l.hit && f.t - l.at > A.pull + 4) q.over = l;       // done: let it fall
    } else if (q.k > 0) {                          // it is only water: it drops to the floor and is gone
      q.id = null; q.free += dt; q.k -= dt * 3.4; for (let n = 1; n < RN; n++) { const v = q.v[n].multiplyScalar(Math.exp(-3 * dt)); v.y -= 11 * dt; q.p[n].addScaledVector(v, dt); q.p[n].y = Math.max(.04, q.p[n].y); }
    }
    if (q.k <= 0) { q.skins.forEach(s => s.hide()); return; }
    const K = q.k, slim = l ? 1 : K, rad = u => (.108 - .036 * u + .036 * Math.exp(-(((u - 1) / .06) ** 2))) * slim * (1 + .30 * Math.sin(u * 34 - t * 24) + .16 * Math.sin(u * 61 - t * 37)) * Math.min(1, u * 14 + .45) * (u > .985 ? .35 : 1), broken = u => l ? 1 : clamp(K * 1.5 - .45 * (Math.sin(u * 40) * .5 + .5), 0, 1);
    tube(q.skins[0], q.p, (u, a) => rad(u) * (1 + .12 * Math.sin(a * 2 + u * 30 - t * 14)), u => .02 + .15 * u, broken, 2.2, 5);
    for (const n of [1, 2]) {                      // two thin streams wind around the thick one
      q.q.forEach((p, m) => { const u = m / (RN - 1), a = u * 30 - t * 15 + n * Math.PI, r = (.115 + .035 * Math.sin(u * 13 - t * 11 + n * 2)) * Math.min(1, u * 8) * slim, o = q.p[Math.max(0, m - 1)], e = q.p[Math.min(RN - 1, m + 1)], tx = e.x - o.x, ty = e.y - o.y, d = Math.hypot(tx, ty) || 1; p.copy(q.p[m]); p.x += -ty / d * Math.cos(a) * r; p.y += tx / d * Math.cos(a) * r; p.z += Math.sin(a) * r; });
      tube(q.skins[n], q.q, u => .026 * slim * Math.min(1, u * 10 + .2) * (1.1 - .4 * u) * (1 + .5 * Math.sin(u * 40 - t * 28 + n)), () => .45, broken, 2.4, 0);
    }
    for (let n = many(l ? 1.3 : 5 * K, dt); n--;) { const m = Math.random() * RN | 0, p = q.p[m], v = q.v[m]; add(DROP, p.x, p.y, p.z, clamp(v.x * .25, -5, 5) + rnd(-.5, .5), clamp(v.y * .25, -4, 4) + rnd(-.3, .7), rnd(-.5, .7), rnd(.012, l ? .028 : .04), rnd(.4, .9), { g: 12, stretch: .14, floor: 1 }); }
    if (l && many(.5, dt)) { const m = RN * rnd(.3, 1) | 0, p = q.p[Math.min(RN - 1, m)], v = q.v[Math.min(RN - 1, m)]; add(SHEET, p.x, p.y, p.z, clamp(v.x * .3, -6, 6), clamp(v.y * .3, -5, 5), 0, rnd(.10, .18), rnd(.16, .28), { stretch: .14, grow: 1.9, drag: 2, g: 5, alpha: .8 }); }
  }

  // ---------- the shark: made of water, but solid enough to bite ----------
  const BN = 46, BM = 19, KN = 12, LONG = 4.7, HINGE = .20, hide = o => { const m = waterSkin({ scale: [1.4, 1], speed: .42, bump: .55, foam: -.42, clear: .03, ...o }); m.depthWrite = true; return m; }, whiteM = new THREE.MeshStandardMaterial({ color: '#eef6fa', roughness: .35 }), blackM = new THREE.MeshStandardMaterial({ color: '#05070c', roughness: .12 }), cone = new THREE.ConeGeometry(.052, .20, 6).translate(0, .08, 0), bead = new THREE.SphereGeometry(1, 14, 10), TEETH = 32;
  const sharks = two(() => ({ body: new Skin(scene, BN, BM, hide(), { round: true, order: 3 }), jaw: new Skin(scene, KN, BM, hide(), { round: true, order: 3 }), fins: many2(6, () => new Skin(scene, 9, 7, hide({ foam: -.34 }), { order: 3 })), pools: many2(2, () => new Skin(scene, 11, 41, waterSkin({ scale: [2, 1], speed: .5, bump: .8, foam: -.05, clear: .05, clip: true, ringed: true }), { round: true, order: 1 })), warn: circle(),
    teeth: (() => { const m = new THREE.InstancedMesh(cone, whiteM, TEETH); m.frustumCulled = false; m.visible = false; m.renderOrder = 3.1; scene.add(m); return m; })(), eyes: many2(2, () => { const e = new THREE.Mesh(bead, blackM), l = new THREE.Mesh(bead, whiteM); l.scale.setScalar(.34); l.position.set(.35, .5, .62); e.add(l); e.visible = false; scene.add(e); return e; }), k: 0, open: 0, r: [0, 0], px: [0, 0], x: 0, dir: 1 })); sharks.forEach(q => { q.body.mesh.castShadow = true; });
  const pt = many2(BN, V), M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), Y1 = new THREE.Vector3(0, 1, 0), D = V(), B0 = V(), T0 = V(), U0 = V(), F1 = V(), F2 = V();
  /** A fin: from its base along t (length chord), out along d (height tall), swept back. */
  function fin(s, base, t, d, chord, tall, sweep, bend = 0) { const { n, m } = s; for (let i = 0; i < n; i++) { const v = i / (n - 1), c = chord * (1 - v ** 1.4 * .86); for (let j = 0; j < m; j++) { const w = j / (m - 1), a = c * (.5 - w) - sweep * v ** 1.8 + chord * .10 * v; s.put(i, j, base.x + t.x * a + d.x * tall * v, base.y + t.y * a + d.y * tall * v, base.z + t.z * a + d.z * tall * v + bend * v * v); s.look(i, j, (j === 0 ? .35 : 0) + (v > .9 ? .3 : 0), 1, .20 * (1 - v)); s.uv(i, j, w * chord + 1, v * tall); } } s.done(); }
  /** Dark, churning water where the shark goes in and out of the floor. */
  function hole(s, x, r, t) { if (r < .03) return s.hide(); const { n, m } = s; for (let i = 0; i < n; i++) { const u = 1 - i / (n - 1); for (let j = 0; j < m; j++) { const a = j % (m - 1) / (m - 1) * 6.28319, w = sway(Math.cos(a) * 2 + x * .3, Math.sin(a) * 2, t * 3), k = u * r * (1 + .10 * w * u), wave = Math.sin(u * 9 - t * 9); s.put(i, j, x + Math.cos(a) * k * 1.35, .02 + (.05 + .05 * wave) * u * (1 - u) * 4 * Math.min(1, r), Math.sin(a) * k * .95); s.look(i, j, (u > .86 ? .55 : 0) + .35 * Math.max(0, wave) ** 3, Math.min(1, r * 1.6) * (u > .97 ? 0 : 1), .55 * (1 - u)); s.uv(i, j, -j / (m - 1) * 2, u); } } s.done(); }
  function drawShark(i, w, dt) {
    const o = sharks[i], q = w.sharks.find(q => q.by === i), A = ABILITIES.shark, t = clock, grow = (n, to, r) => { o.r[n] += (to - o.r[n]) * Math.min(1, dt * r); }, off = () => { o.body.hide(); o.jaw.hide(); o.fins.forEach(s => s.hide()); o.teeth.visible = false; o.eyes.forEach(e => { e.visible = false; }); };
    if (q) { if (q.phase !== 'leap') { o.px[0] = q.x; grow(0, q.phase === 'swim' ? .62 * Math.min(1, q.t / 14) : 1.25, 9); grow(1, 0, 5); } else { o.px[1] = clamp(maw(q, A.leap * .97)[0], -RULES.edge, RULES.edge); grow(0, q.k < 30 ? 1.3 : 0, q.k < 30 ? 9 : 4); grow(1, q.k > A.leap * .66 && q.k < A.leap * 1.5 ? 1.35 : 0, 8); } } else { grow(0, 0, 5); grow(1, 0, 5); }
    hole(o.pools[0], o.px[0], o.r[0], t); hole(o.pools[1], o.px[1], o.r[1], t + 3);
    const c = o.warn, on = q && q.phase === 'under'; c.g.visible = !!on; if (on) { const p = q.k / A.under; c.g.position.set(q.x, .15, 0); c.g.scale.setScalar(A.r + .1); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .95; c.fill.material.opacity = .2 + .3 * p; }
    if (!q) return off(); light(q.x, 1, .8, BLUE, .5);
    if (q.phase !== 'leap') {                      // only the fin is out: it cuts through the floor, and leaves a wake
      off(); const up = q.phase === 'swim' ? ease(q.t / 14) : 1 - ease(q.k / 9); o.dir += (q.dir - o.dir) * Math.min(1, dt * 10); if (up < .02) return; const f = Math.abs(o.dir) < .15 ? .15 * Math.sign(o.dir || 1) : o.dir; T0.set(f, 0, 0); U0.set(0, 1, .10 * Math.sin(t * 7)); B0.set(q.x, -1.0 * (1 - up) - .04, 0); fin(o.fins[0], B0, T0, U0, 1.35, 1.15, 1.05, .06 * Math.sin(t * 9));
      if (q.phase === 'swim') { const v = q.v * 60; for (let n = many(1.8 * up, dt); n--;) { const s = Math.random() < .5 ? -1 : 1; add(SHEET, q.x + q.dir * rnd(.1, .6), rnd(.05, .25), s * rnd(.05, .2), -q.dir * rnd(.2, .8) * v * .3 + q.dir * 1.2, rnd(.8, 2.2), s * rnd(1.2, 2.6), rnd(.12, .22), rnd(.2, .35), { g: 8, stretch: .08, grow: 1.9, drag: 1 }); } for (let n = many(2.4 * up, dt); n--;) { const s = Math.random() < .5 ? -1 : 1; add(DROP, q.x - q.dir * rnd(-.5, .6), .08, s * rnd(.1, .3), q.dir * rnd(-.5, 1.5), rnd(1, 3.2), s * rnd(.6, 2.2), rnd(.014, .04), rnd(.3, .7), { g: 11, stretch: .12, floor: 1 }); } } return;
    }
    // the jump. Every point of its back follows the way the mouth has gone
    const spine = pt; let k = q.k + 3.4, [px, py] = maw(q, k), run = 0, step = LONG / (BN - 1); spine[0].set(px, py, 0); for (let n = 1, a = k; n < BN;) { a -= .25; const [x, y] = maw(q, a); run += Math.hypot(x - px, y - py); px = x; py = y; if (run >= step) { run -= step; spine[n].set(x, y, 0); n++; } if (a < -200) break; }
    spine.forEach((p, n) => { const u = n / (BN - 1); p.z = .26 * Math.sin(u * 4.6 - t * 13) * u * u; }); const bite = q.hold ? .22 + .06 * Math.sin(t * 22) : q.hit === 'hit' ? .12 : q.k < 26 ? .86 : .45; o.open += (bite - o.open) * Math.min(1, dt * (q.hold ? 26 : 12));
    const at = n => { const a = Math.max(0, n - 1), b = Math.min(BN - 1, n + 1); T0.subVectors(spine[a], spine[b]).normalize(); U0.set(-T0.y, T0.x, 0).multiplyScalar(q.dir).normalize(); F1.crossVectors(T0, U0); };
    for (let n = 0; n < BN; n++) {
      const u = n / (BN - 1), p = spine[n], ry = curve(TALL, u), rz = curve(WIDE, u), mouth = clamp((HINGE - u) / .05, 0, 1), gill = u > .26 && u < .36 && n % 2 ? 1 : 0; at(n);
      for (let m = 0; m < BM; m++) { const a = m % (BM - 1) / (BM - 1) * 6.28319, c = Math.cos(a), sn = Math.sin(a), h = c * ry * (c < 0 ? lerp(.88, .14, mouth) : 1), z = sn * rz * (.94 + .06 * sway(u * 9, a, t * 2)); o.body.put(n, m, p.x + U0.x * h + F1.x * z, p.y + U0.y * h + F1.y * z, p.z + F1.z * z); const under = clamp(-c * 1.6 - .25, 0, 1); o.body.look(n, m, under * 1.05 * (1 - mouth) - .1, 1, gill * (Math.abs(c) < .62 ? .8 : 0) + mouth * (c < -.2 ? .85 : 0) + .34 * clamp(c + .1, 0, 1)); o.body.uv(n, m, u * 3.4, m / (BM - 1) * 1.4); }
    } o.body.done();
    // the lower jaw swings on its hinge
    const hn = Math.round(HINGE * (BN - 1)), an = -o.open; at(hn); D.copy(T0).multiplyScalar(Math.cos(an)).addScaledVector(U0, Math.sin(an)); F2.copy(U0).multiplyScalar(Math.cos(an)).addScaledVector(T0, -Math.sin(an)); B0.copy(spine[hn]).addScaledVector(U0, -.20); const JL = .84;
    for (let n = 0; n < KN; n++) { const u = n / (KN - 1), ry = .30 * (1 - u ** 1.8 * .72), rz = curve(WIDE, HINGE * (1 - u * .93)) * .94; for (let m = 0; m < BM; m++) { const a = m % (BM - 1) / (BM - 1) * 6.28319, c = Math.cos(a), sn = Math.sin(a), h = c * ry * (c > 0 ? .22 : .9), z = sn * rz * (n === KN - 1 ? .5 : 1), l = u * JL - (n ? 0 : .10); o.jaw.put(n, m, B0.x + D.x * l + F2.x * h + F1.x * z, B0.y + D.y * l + F2.y * h + F1.y * z, B0.z + F1.z * z); o.jaw.look(n, m, c < 0 ? .95 : 0, 1, c > .2 ? .9 : 0); o.jaw.uv(n, m, u, m / (BM - 1)); } } o.jaw.done();
    const put = (id, x, dirv, s) => { QT.setFromUnitVectors(Y1, dirv); M4.compose(x, QT, ONE.setScalar(s)); o.teeth.setMatrixAt(id, M4); }; let id = 0;
    for (let n = 0; n < TEETH / 4; n++) for (const z of [-1, 1]) { const u = .012 + (HINGE - .05) * n / (TEETH / 4 - 1), f = Math.min(BN - 2, u * (BN - 1) | 0), r = u * (BN - 1) - f; at(f); C0.lerpVectors(spine[f], spine[f + 1], r).addScaledVector(U0, -curve(TALL, u) * .10).addScaledVector(F1, z * curve(WIDE, u) * .84); UP.copy(U0).multiplyScalar(-1).addScaledVector(F1, z * .15).normalize(); put(id++, C0, UP, n % 2 ? .9 : 1.25);
      const l = JL * (.16 + .80 * n / (TEETH / 4 - 1)); C0.copy(B0).addScaledVector(D, l).addScaledVector(F2, .05).addScaledVector(F1, z * curve(WIDE, HINGE * (1 - l / JL * .93)) * .78); UP.copy(F2).addScaledVector(F1, z * .15).normalize(); put(id++, C0, UP, n % 2 ? 1.05 : .8); } o.teeth.instanceMatrix.needsUpdate = true; o.teeth.visible = true;
    const en = .135 * (BN - 1) | 0; at(en); o.eyes.forEach((e, n) => { const z = n ? 1 : -1; e.position.copy(spine[en]).addScaledVector(U0, curve(TALL, .135) * .46).addScaledVector(F1, z * curve(WIDE, .135) * .86); e.scale.setScalar(.062); e.visible = true; });
    // back fin, side fins, a small one, and the tail that beats
    const along = u => { const n = Math.round(u * (BN - 1)); at(n); B0.copy(spine[n]); return n; }; along(.43); B0.addScaledVector(U0, .52); fin(o.fins[0], B0, T0, U0, 1.05, .92, .62); along(.76); B0.addScaledVector(U0, .22); fin(o.fins[1], B0, T0, U0, .36, .30, .22);
    for (const z of [-1, 1]) { along(.33); B0.addScaledVector(U0, -.26).addScaledVector(F1, z * .40); D.copy(F1).multiplyScalar(z * .85).addScaledVector(U0, -.55 + .10 * Math.sin(t * 9)).normalize(); fin(o.fins[z < 0 ? 2 : 3], B0, T0, D, .52, .82, .70); }
    along(.985); D.copy(U0).addScaledVector(T0, -.62).normalize(); fin(o.fins[4], B0, T0, D, .52, 1.12, .20, .25 * Math.sin(t * 13 - 1)); D.copy(U0).multiplyScalar(-1).addScaledVector(T0, -.55).normalize(); fin(o.fins[5], B0, T0, D, .46, .80, .16, .25 * Math.sin(t * 13 - 1));
    const [mx, my] = maw(q); light(mx, Math.max(.5, my), 1.2, BLUE, .9); shine(mx, 3, BLUE, .12);
    if (q.k < A.leap * 1.5) { for (let n = many(7, dt); n--;) { const p = spine[Math.random() * BN | 0]; if (p.y > 0) add(DROP, p.x + rnd(-.4, .4), p.y + rnd(-.4, .4), rnd(-.4, .5), rnd(-1.6, 1.6), rnd(-1, 1.6), rnd(-.8, 1.2), rnd(.016, .05), rnd(.4, .9), { g: 11, stretch: .13, floor: 1 }); } for (let n = many(2.2, dt); n--;) { const x = q.k < 26 ? q.x : o.px[1]; if (q.k < 26 || q.k > A.leap * .8) add(SHEET, x + rnd(-.8, .8), rnd(.05, .4), rnd(-.6, .7), rnd(-1.8, 1.8), rnd(2, 5.4), rnd(-.5, 1), rnd(.16, .32), rnd(.3, .5), { g: 11, stretch: .07, grow: 2, drag: .6 }); } }
  }

  // ---------- the whirlpool, and the spout it turns into ----------
  const PR = 26, PA = 73, pool = new Skin(scene, PR, PA, waterSkin({ scale: [3, 2], speed: .55, bump: .8, foam: -.22, clear: .06, clip: true, ringed: true }), { round: true, order: 1 }), SN = 44, SM = 33, spout = new Skin(scene, SN, SM, waterSkin({ scale: [1, 2], speed: .9, bump: 1.1, foam: .02, clear: .34, stripes: 3 }), { round: true, order: 4 });
  const CN = 64, coils = [0, 1, 2].map(() => new Skin(scene, CN, 8, waterSkin({ scale: [1, 1], speed: 1.8, foam: .28, clear: .15 }), { round: true, order: 5 })), cp = Array.from({ length: CN }, V), mem = { r: 0, up: 0, x: 0, sink: 1 };
  for (let n = 0; n < PR; n++) for (let m = 0; m < PA; m++) { const r = 1 - n / (PR - 1); pool.uv(n, m, -m / (PA - 1) + .85 * Math.log(r + .10) / 3, r * 1.1); }
  /** How wide the spout is at height y (0 to 1). */
  const waist = y => .50 + .85 * (1 - y) ** 4 + .85 * y ** 2.6;
  function drawPool(w, dt) {
    const p = w.pool, U = ULTS.whirlpool, t = clock;
    if (p) { mem.x = p.x; mem.r += (1 - mem.r) * Math.min(1, dt * 4.5); mem.up = p.up; mem.sink = clamp((p.up - U.fling - 2) / 24, 0, 1); } else { mem.r *= Math.exp(-5 * dt); mem.sink = Math.min(1, mem.sink + dt * 3); }
    if (mem.r > .03) {
      const R = mem.r, X = 3.0 * R, Zr = 2.05 * R;
      for (let n = 0; n < PR; n++) { const r = 1 - n / (PR - 1), rim = Math.exp(-(((r - .84) / .13) ** 2)); for (let m = 0; m < PA; m++) { const a = m % (PA - 1) / (PA - 1) * 6.28319, arm = Math.sin(a * 3 + 5.2 * Math.log(r + .10) + t * 5.4), wob = sway(Math.cos(a) * 2, Math.sin(a) * 2, t * 3), k = r * (1 + .035 * wob * r), y = .02 + (.30 * r ** 1.5 * (r > .97 ? 0 : 1) + .13 * rim * (1 + .5 * wob) + .05 * arm * r) * R * (1 - Math.max(0, r - .93) / .07); pool.put(n, m, mem.x + Math.cos(a) * k * X, y, Math.sin(a) * k * Zr); pool.uv(n, m, -a / 6.28319 * (m === PA - 1 ? 0 : 1) - (m === PA - 1 ? 1 : 0) + .85 * Math.log(r + .10) / 3, r * 1.1 + arm * .24 * Math.min(1, r * 2)); pool.look(n, m, rim * .10 + Math.max(0, arm) ** 6 * .78 * Math.min(1, r * 2.4) + (r > .95 ? .25 : 0), Math.min(1, R * 1.4) * (r > .97 ? 0 : 1), Math.max(0, 1 - r * 2.1) ** 1.2); } }
      pool.done(); shine(mem.x, 3.6, BLUE, .22 * R); light(mem.x, 1, .8, BLUE, .6 * R);
      if (p) for (let n = many(p.up ? 2 : 2.6, dt); n--;) { const a = rnd(0, 6.283), r = rnd(.55, 1), sp = 4.2 * r; add(Math.random() < .3 ? SHEET : DROP, mem.x + Math.cos(a) * r * X, .25, Math.sin(a) * r * Zr, Math.sin(a) * sp, rnd(.6, 2.8), -Math.cos(a) * sp * .7, rnd(.02, .05) * (Math.random() < .3 ? 3 : 1), rnd(.3, .7), { g: 9, stretch: .1, floor: 1 }); }
    } else pool.hide();
    const rise = mem.up ? 1 - (1 - Math.min(1, mem.up / 9)) ** 3 : 0, stand = rise * (1 - mem.sink), H = 5.0 * rise * (1 - .55 * mem.sink); if (!mem.up || stand < .02) { spout.hide(); coils.forEach(c => c.hide()); if (!p) mem.up = 0; return; }
    const wide = 1.05 + mem.sink * 1.1, sx = y => .22 * y * Math.sin(t * 3.1 + y * 3) * rise, sz = y => .18 * y * Math.cos(t * 2.7 + y * 3.4);
    for (let n = 0; n < SN; n++) { const y = n / (SN - 1), r0 = waist(y) * wide; for (let m = 0; m < SM; m++) { const a = m % (SM - 1) / (SM - 1) * 6.28319, r = r0 * (1 + .10 * sway(Math.cos(a - y * 7 + t * 9) * 1.6, y * 5 - t * 7, 0) + .05 * Math.sin(a * 3 + y * 16 - t * 21)), top = y > .9 ? (y - .9) * 10 : 0; spout.put(n, m, mem.x + sx(y) + Math.cos(a) * r, .05 + y * H + top * .16 * Math.sin(a * 5 + t * 12), sz(y) + Math.sin(a) * r * .86); spout.look(n, m, .75 * top + .5 * Math.max(0, .14 - y) * 7 + .12, (1 - mem.sink) * (y < .03 ? .4 : 1) * (1 - top * .75)); spout.uv(n, m, y * 1.5, m / (SM - 1) - y * .9 + t * .55); } } spout.done();
    coils.forEach((s, c) => { cp.forEach((v, n) => { const u = n / (CN - 1), y = u * 1.02, a = -(u * 11 - t * 13 + c * 2.094), r = waist(Math.min(1, y)) * wide * (1.10 + .10 * Math.sin(u * 9 + t * 6 + c)); v.set(mem.x + sx(y) + Math.cos(a) * r, .08 + y * H, sz(y) + Math.sin(a) * r * .86); }); tube(s, cp, u => (.10 + .05 * Math.sin(u * 23 - t * 18)) * Math.sin(Math.min(1, u * 1.02) * 3.1) ** .6 * (1 - mem.sink), u => .3 + .4 * u, () => 1 - mem.sink, 3.4, 0); });
    light(mem.x, 2.4, 1.2, BLUE, 1.1 * stand); if (mem.up < U.fling + 4) {
      for (let n = many(5, dt); n--;) { const y = rnd(.05, 1), a = rnd(0, 6.283), r = waist(y) * wide * 1.05, sp = 6.5; add(DROP, mem.x + Math.cos(a) * r, y * H, Math.sin(a) * r * .8, Math.sin(a) * sp, rnd(2, 6.5), -Math.cos(a) * sp * .6, rnd(.018, .05), rnd(.35, .8), { g: 9, stretch: .13, floor: 1 }); }
      for (let n = many(1.6, dt); n--;) { const a = rnd(0, 6.283); add(SHEET, mem.x + sx(1) + Math.cos(a) * 1.2, H * .98, Math.sin(a), Math.cos(a) * rnd(2, 5), rnd(1, 4), 0, rnd(.2, .42), rnd(.35, .6), { g: 9, stretch: .07, grow: 2.1, drag: .8 }); } for (let n = many(1, dt); n--;) add(MIST, mem.x + rnd(-1.6, 1.6), rnd(.1, 1), rnd(-.8, 1.4), rnd(-1.6, 1.6), rnd(.3, 1.6), 0, rnd(.6, 1.1), rnd(.6, 1.1), { grow: 2, drag: 1.4, alpha: .36 });
    }
  }

  /** One picture of the water in the world. hands(i, out, side): where the fists of fighter i are. */
  function draw(w, dt, hands, body) { clock += dt; for (const i of [0, 1]) { drawJet(i, w, dt, hands); drawWhip(i, w, dt, hands, body); drawShark(i, w, dt); } drawBubbles(w, dt); drawPool(w, dt); }
  function reset() { jets.forEach(j => { j.tail = 1; }); whips.forEach(q => { q.k = 0; q.id = null; }); sharks.forEach(q => { q.r[0] = q.r[1] = 0; }); mem.r = mem.up = 0; }
  return { draw, reset };
}
