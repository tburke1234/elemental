// The Water powers: the beam, the bubble, the whip, the shark and the whirlpool. Rules in sim.js, numbers in data.js.
// All of it is one water (liquid.js): the moves pour into it, and it runs, curls, falls and splashes by itself.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { maw } from './sim.js';
import { DROP, SHEET, MIST, AIR } from './flow.js';
import { Skin, tube, waterSkin, bubbleSkin, poolSkin } from './surface.js';
import { makeLiquid } from './liquid.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, two = f => [0, 1].map(f), many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), BLUE = '#3fb4ff';
/** Slow, smooth, never repeating: what makes water look alive. */
const sway = (a, b, t) => Math.sin(a * 1.7 + b * 2.3 + t) * .5 + Math.sin(a * 3.1 - b * 1.9 + t * 1.7 + 1) * .3 + Math.sin(a * 6.3 + b * 4.1 - t * 2.3 + 2) * .2;

/** Reads a smooth curve through [place, height] points. */
const curve = (L, u) => { let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const [a, p] = L[i], [b, q] = L[i + 1]; return lerp(p, q, ease((u - a) / (b - a))); };
// the shark, from its nose (0) to its tail (1): how tall and how wide it is
const TALL = [[0, .05], [.05, .20], [.13, .36], [.24, .52], [.38, .60], [.52, .54], [.68, .36], [.84, .19], [1, .08]], WIDE = [[0, .08], [.05, .26], [.13, .38], [.24, .47], [.38, .52], [.52, .44], [.68, .27], [.84, .12], [1, .05]];

export function makeWater(scene, flow, circle, renderer, small) {
  const { add, many, light, shine } = flow, water = makeLiquid(scene, renderer, small), P = V(), Q = V(), H = V(), TAU = 6.28319; let clock = 0, step = 1 / 60;
  const drop = (x, y, z, vx, vy, vz, size, life, o) => add(DROP, x, y, z, vx, vy, vz, size, life, { g: 12, stretch: .12, floor: 1, ...o });
  /** Water from a to b, r thick. Without a graphics chip that can do the real thing: single scraps. */
  const pour = (x0, y0, x1, y1, r, o = {}) => { if (water.able) return water.emit(x0, y0, x1, y1, r, o); if ((o.wet ?? 1) > .5 && many(.15 + r, step)) { const u = Math.random(); add(SHEET, lerp(x0, x1, u) + rnd(-r, r), lerp(y0, y1, u) + rnd(-r, r), rnd(-.2, .3), (o.vx || 0) * .6, (o.vy || 0) * .6, 0, r + .05, rnd(.2, .35), { stretch: .14, grow: 1.6, g: 6 }); } };
  /** Water along a winding way. at(u, P): where it goes (u from 0 to 1), n: in how many pieces, r(u): how thick, v: how fast it runs. What is behind him runs behind him. */
  const along = (at, n, r, v, o = {}) => { at(0, P); let r0 = r(0); for (let i = 0; i < n; i++) { Q.copy(P); const u = (i + 1) / n, r1 = r(u); at(u, P); const dx = P.x - Q.x, dy = P.y - Q.y, l = Math.hypot(dx, dy, P.z - Q.z) || 1, z = (P.z + Q.z) / 2; if (Math.max(r0, r1) > .014) pour(Q.x, Q.y, P.x, P.y, r0, { r1, back: z < (o.split ?? 0) ? 1 : 0, front: z < (o.split ?? 0) ? 0 : 1, rag: .10, ...o, vx: dx / l * v + (o.vx || 0), vy: dy / l * v + (o.vy || 0) }); r0 = r1; } };
  /** Water thrown about. dir: which way (radians, 0 = right). */
  function splash(x, y, n, speed = 4, o = {}) {
    const go = () => o.dir === undefined ? rnd(.15, 2.99) : o.dir + rnd(-1, 1) * (o.spread ?? .8), k = o.size ?? 1, wide = o.wide ?? .1, tall = o.tall ?? .1;
    for (let i = clamp(Math.round(n / 4.5), 2, 12); i--;) { const a = go(), v = speed * rnd(.7, 1.25), c = Math.cos(a), d = Math.sin(a), px = x + rnd(-1, 1) * wide, py = Math.max(.08, y + rnd(-1, 1) * tall), l = .10 + v * .035, w = k * rnd(.06, .115); pour(px, py, px + c * l, py + d * l, w, { r1: w * .55, back: i % 3 ? 0 : 1, front: i % 3 ? 1 : 0, vx: c * v, vy: d * v + (o.up ?? .8), k: .85, fresh: rnd(.6, .95) }); }
    for (let i = Math.round(n * .8 * flow.amount); i--;) { const a = go(), v = speed * rnd(.35, 1.3), q = Math.random(); drop(x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, .12 + rnd(-1, 1) * (o.deep ?? .3), Math.cos(a) * v, Math.sin(a) * v + (o.up ?? .8), rnd(-.5, .6) * v * .6, k * (q < .7 ? rnd(.014, .028) : rnd(.03, .05)), rnd(.45, 1.1), { drag: .5 }); }
    for (let i = Math.ceil(n * .05 * flow.amount); i--;) { const a = go(), v = speed * rnd(.1, .4); add(MIST, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, .1, Math.cos(a) * v, Math.sin(a) * v + .3, 0, k * rnd(.25, .5), rnd(.4, .8), { grow: 2.2, drag: 2, alpha: .28, g: .5 }); }
  }
  /** Water that runs out of the floor and up into his fists while he winds up. */
  function gather(i, f, k, hands) { for (const [side, c] of [['N', 0], ['F', Math.PI]]) { hands(i, H, side); const x0 = f.x, y0 = f.y; along((u, p) => { const a = u * 7.5 - clock * 11 + c, R = .62 * (1 - u) ** .8 + .10; p.set(lerp(x0, H.x, u * u) + Math.cos(a) * R, lerp(y0 + .10, H.y, u), lerp(0, H.z, u) + Math.sin(a) * R); }, 11, u => (.022 + .032 * u) * k, 5, { k: .25, rag: .03, fresh: .13 }); } }

  // ---------- the beam: a hard jet, with two thin streams that wind around it ----------
  const jets = two(() => ({ a: V(), b: V(), k: 0, tail: 1, dir: 1, len: 0 }));
  function drawJet(i, w, dt, hands) {
    const j = jets[i], b = w.beams.find(b => b.by === i), live = b && b.t; if (live) { hands(i, j.a); j.a.x += b.dir * .14; j.b.set(b.x + b.dir * b.len, b.y + b.slope * b.len, .05); if (j.tail >= 1) j.k = 0; j.tail = 0; j.k = Math.min(1, j.k + dt * 8); j.hit = b.hit; j.dir = b.dir; } else j.tail = Math.min(1, j.tail + dt * 7);
    if (j.tail >= 1) return; const t = clock, L = j.a.distanceTo(j.b), u0 = j.tail, ex = j.b.x, ey = j.b.y, back = j.dir > 0 ? Math.PI : 0, thin = j.k * (1 - j.tail * .5), cx = (ex - j.a.x) / (L || 1), cy = (ey - j.a.y) / (L || 1), S = 13;       // when he lets go, the last of it still flies on
    const line = (u, p) => { const x = lerp(u0, 1, u), m = Math.min(1, x * L * .8), q = sway(x * L * .55 - t * 7.5, i, 0) * .085 * m; p.set(lerp(j.a.x, ex, x) - cy * q, lerp(j.a.y, ey, x) + cx * q, .05); };
    along(line, 11, u => { const x = lerp(u0, 1, u); return (.105 + .075 * Math.min(1, x * 3) + .05 * x * x + .022 * Math.sin(x * L * 3.1 - t * 21)) * thin; }, S, { split: -1, k: .9, rag: .06, fresh: .42 });
    for (const c of [0, Math.PI]) along((u, p) => { line(u, p); const x = lerp(u0, 1, u), a = x * L * 2.5 - t * 13 + c, R = (.23 + .05 * Math.sin(x * 6 - t * 5 + c)) * Math.min(1, x * 4 + .2) * thin; p.x -= cy * Math.cos(a) * R; p.y += cx * Math.cos(a) * R; p.z += Math.sin(a) * R; }, 20, u => .043 * thin * (1.15 - .4 * u), S * .9, { k: .7, rag: .04, fresh: .30 });
    light(ex - j.dir * .5, ey, .6, BLUE, .55 * j.k); shine((j.a.x + ex) / 2, L * .55, BLUE, .05 * j.k);
    for (let n = many(.8, dt); n--;) { const u = rnd(Math.max(.1, u0), 1); drop(lerp(j.a.x, ex, u), lerp(j.a.y, ey, u) + rnd(-.15, .15), rnd(-.1, .25), j.dir * rnd(4, 10), rnd(-1, 2.4), rnd(-1, 1.4), rnd(.014, .034), rnd(.3, .7)); }
    if (live) {                                    // it bursts against them, opens up like a flower and runs down
      const hit = j.hit ? 1 : .55; for (let n = 0; n < 5; n++) { const a = back + (n - 2) * .62 + .30 * Math.sin(t * (6 + n) + n * 2.1), v = 6.5 * hit * (1 + .25 * Math.sin(t * 9 + n * 1.7)), c = Math.cos(a), d = Math.sin(a), l = (.20 + .30 * hit) * j.k; pour(ex, ey, ex + c * l, ey + d * l, .10 * j.k, { r1: .045, back: n % 2, front: 1 - n % 2, vx: c * v, vy: d * v + 1, k: .8, fresh: .6 }); }
      for (let n = many(2.2 * hit, dt); n--;) { const a = back + rnd(-1.5, 1.5), v = rnd(2, 7.5); drop(ex + rnd(-.1, .1), ey + rnd(-.25, .25), rnd(-.1, .4), Math.cos(a) * v, Math.sin(a) * v + 1.2, rnd(-2, 2.6), rnd(.016, .046), rnd(.35, .8), { g: 13, drag: .6 }); }
      if (many(.22, dt)) add(MIST, ex - j.dir * rnd(0, .4), ey + rnd(-.4, .4), .1, -j.dir * rnd(.4, 1.6), rnd(-.2, .7), 0, rnd(.3, .55), rnd(.4, .8), { grow: 2.2, drag: 2, alpha: .26 });
    }
  }

  // ---------- the bubble ----------
  const ball = new THREE.SphereGeometry(1, 44, 30), glass = two(() => bubbleSkin()), orb = m => { const q = new THREE.Mesh(ball, m); q.visible = false; q.frustumCulled = false; q.renderOrder = 5; scene.add(q); return q; };
  const shotM = bubbleSkin(), shots = two(() => orb(shotM)), traps = glass.map(m => ({ m: orb(m), k: 0, v: 0, on: false })); shotM.userData.uK.value.set(.10, 1);
  /** Streams of water that run around a ball. */
  function belts(x, y, r, thick, turn, n, o = {}) { for (let c = 0; c < n; c++) { const tilt = (c ? -.62 : .50) + .16 * Math.sin(turn * .7 + c * 2), ct = Math.cos(tilt), st = Math.sin(tilt); along((u, p) => { const a = u * TAU * .74 + turn * (c ? -1 : 1) + c * 2.2, X = Math.cos(a) * r, Z = Math.sin(a) * r, Y = Z * .34; p.set(x + X * ct - Y * st, y + X * st + Y * ct, Z); }, 16, u => thick * Math.sin(Math.min(1, u * 1.02) * 3.14) ** .6, 3 * (c ? -1 : 1), { k: .3, rag: .03, fresh: .05, ...o }); } }
  function drawBubbles(w, dt) {
    shots.forEach((m, i) => {
      const b = w.bubbles[i]; m.visible = !!b; if (!b) return; const k = ABILITIES.bubble.r * 1.08 * (1 - Math.exp(-b.t / 4)), s = .10 * Math.sin(b.t * .32) + .06; m.position.set(b.x, b.y + .03 * Math.sin(b.t * .2), .05); m.scale.set(k * (1 + s), k * (1 - s * .8), k); shine(b.x, .7, BLUE, .10); light(b.x, b.y, .5, BLUE, .25);
      belts(b.x, b.y + .03 * Math.sin(b.t * .2), k * 1.06, .042, b.t * .20, 2, { vx: b.dir * 5 }); if (b.t < 26) pour(b.x - b.dir * k, b.y, b.x - b.dir * (k + .5), b.y - .04, .075, { r1: .014, vx: b.dir * 3, k: .5, fresh: .4 });
      for (let n = many(.5, dt); n--;) add(DROP, b.x - b.dir * rnd(.2, .4), b.y + rnd(-.3, .3), rnd(-.2, .3), -b.dir * rnd(.1, .8), rnd(-.2, .6), 0, rnd(.012, .028), rnd(.3, .7), { g: 6, floor: 1 }); if (many(.12, dt)) add(AIR, b.x + rnd(-.2, .2), b.y + rnd(-.2, .2), .2, b.dir * 4, rnd(.1, .4), 0, rnd(.03, .07), .5, {});
    });
    traps.forEach((q, i) => {
      const f = w.f[i], on = f.state === 'bubble'; if (on && !q.on) { q.k = .5; q.v = 5; } q.on = on; q.m.visible = on; if (!on) return;
      q.v += ((1 - q.k) * 170 - q.v * 7) * Math.min(.03, dt); q.k += q.v * Math.min(.03, dt);                     // it closes around them, and wobbles like jelly until it settles
      const late = Math.max(0, f.t - 96) / 34, s = .045 * Math.sin(f.t * .13) + (q.k - 1) * .5, z = 1.34 * (1 + .025 * late * Math.sin(f.t * 1.4)); glass[i].userData.uK.value.x = .03 + .05 * Math.abs(q.v) * .15 + .05 * late;
      q.m.position.set(f.x, f.y + 1.02, .05); q.m.scale.set(z * (1 - s) * Math.sqrt(q.k), z * (1 + s) * Math.sqrt(q.k), z); q.m.rotation.y += dt * .5; shine(f.x, 1.5, BLUE, .16); light(f.x, f.y + 1, .8, BLUE, .45); belts(f.x, f.y + 1.02, z * 1.015 * Math.sqrt(q.k), .062 + .014 * Math.sin(f.t * .2), f.t * .085, 2);
      for (let n = many(.28, dt); n--;) { const a = rnd(0, 6.28), r = rnd(0, .8); add(AIR, f.x + Math.cos(a) * r, f.y + .5 + Math.sin(a) * r * .5, rnd(0, .6), rnd(-.1, .1), rnd(.5, 1.1), 0, rnd(.02, .07), rnd(.5, .9), { turb: 2 }); } if (many(.12, dt)) add(DROP, f.x + rnd(-.6, .6), f.y - .28, rnd(-.3, .4), 0, 0, 0, rnd(.018, .035), 1, { g: 9, stretch: .1, floor: 1 });
    });
  }

  // ---------- the whip: it swings over his head, cracks, coils around them and hauls them in ----------
  const RN = 100, whips = two(() => ({ p: Array.from({ length: RN }, V), v: Array.from({ length: RN }, V), goal: V(), h: V(), k: 0, id: null, crack: false, free: 0 }));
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
      const tip = q.p[RN - 1]; if (!l.hit && !q.crack && l.t >= lash) { q.crack = true; splash(tip.x, tip.y, 16, 7, { dir: s > 0 ? 0 : Math.PI, spread: 1.1 }); flow.onCrack?.(tip.x, tip.y); }
      if (l.hit && !q.caught) { q.caught = true; splash(cx - s * .3, cy + 1.15, 22, 5.5, { tall: .3, dir: 1.57, spread: 2.6 }); }
      light(lerp(q.h.x, cx, .6), 1.4, .8, BLUE, .4 * q.k); shine(l.hit ? cx : tip.x, 1.1, BLUE, .05 * q.k);
      if (late > 12 && !l.hit || l.hit && f.t - l.at > A.pull + 4) q.over = l;       // done: let it fall
    } else if (q.k > 0) {                          // it is only water: it drops to the floor and is gone
      q.id = null; q.free += dt; q.k -= dt * 3.4; for (let n = 1; n < RN; n++) { const v = q.v[n].multiplyScalar(Math.exp(-3 * dt)); v.y -= 11 * dt; q.p[n].addScaledVector(v, dt); q.p[n].y = Math.max(.04, q.p[n].y); }
    }
    if (q.k <= 0) return;
    const slim = l ? 1 : q.k, tie = l?.hit ? 1 - .56 : 1, at = (u, p) => { const x = u * (RN - 1), a = Math.min(RN - 2, x | 0); p.lerpVectors(q.p[a], q.p[a + 1], x - a); }, rad = u => (.100 - .030 * u + .045 * Math.exp(-(((u - 1) / .07) ** 2)) + .018 * Math.sin(u * 19 - t * 15)) * slim * Math.min(1, u * 9 + .55);
    if (l || q.free < .10) {                       // one smooth stream, and a thin one that winds around it as far as it hangs free
      along(at, 34, u => rad(u) * .92, l?.hit ? -7 : 4, { split: l?.hit ? .02 : -9, k: .6, rag: .05, fresh: l?.hit ? .16 : .13 });
      along((u, p) => { const x = u * tie, a = x * 26 - t * 13, R = .17 * Math.min(1, x * 8) * slim; at(Math.max(0, x - .012), H); at(Math.min(1, x + .012), p); const tx = p.x - H.x, ty = p.y - H.y, d = Math.hypot(tx, ty) || 1; at(x, p); p.x -= ty / d * Math.cos(a) * R; p.y += tx / d * Math.cos(a) * R; p.z += Math.sin(a) * R; }, 30, u => .036 * slim * Math.min(1, u * 10 + .2) * (1.1 - .3 * u), l?.hit ? -6 : 4, { k: .3, rag: .03, fresh: .11 });
    }
    for (let n = many(l ? .9 : 4 * q.k, dt); n--;) { const m = Math.random() * RN | 0, p = q.p[m], v = q.v[m]; drop(p.x, p.y, p.z, clamp(v.x * .25, -5, 5) + rnd(-.5, .5), clamp(v.y * .25, -4, 4) + rnd(-.3, .7), rnd(-.5, .7), rnd(.014, l ? .032 : .045), rnd(.4, .9)); }
  }

  // ---------- the shark: made of water, but solid enough to bite ----------
  const BN = 46, BM = 19, KN = 12, LONG = 4.7, HINGE = .20, hide = o => { const m = waterSkin({ scale: [.55, .45], speed: .30, bump: .34, foam: -.75, clear: .02, sleek: true, ...o }); m.depthWrite = true; return m; }, whiteM = new THREE.MeshStandardMaterial({ color: '#eef6fa', roughness: .35 }), blackM = new THREE.MeshStandardMaterial({ color: '#05070c', roughness: .12 }), cone = new THREE.ConeGeometry(.052, .20, 6).translate(0, .08, 0), bead = new THREE.SphereGeometry(1, 14, 10), TEETH = 32;
  const sharks = two(() => ({ body: new Skin(scene, BN, BM, hide(), { round: true, order: 3 }), jaw: new Skin(scene, KN, BM, hide(), { round: true, order: 3 }), fins: many2(6, () => new Skin(scene, 9, 7, hide({ foam: -.6 }), { order: 3 })), pools: many2(2, () => new Skin(scene, 11, 41, poolSkin(), { round: true, order: 1 })), warn: circle(),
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
      if (q.phase === 'swim') {                    // a bow wave on both sides, and a wake that closes behind it
        const v = q.v * 60, d = q.dir, sp = v * .9; for (const [b, s] of [[1, -1], [0, 1]]) { pour(q.x + d * .72, .07, q.x + d * .10, .20 * up, .05, { r1: .13 * up, back: b, front: 1 - b, vx: d * sp * .8 , vy: 3.4 * up, k: .7, fresh: .55 }); pour(q.x + d * .05, .16 * up, q.x - d * .85, .07, .12 * up, { r1: .05, back: b, front: 1 - b, vx: -d * 1.5 + s * .3, vy: 1.5 * up, k: .6, fresh: .7 }); }
        for (let n = many(1.8 * up, dt); n--;) { const s = Math.random() < .5 ? -1 : 1; drop(q.x - d * rnd(-.5, .6), .10, s * rnd(.1, .3), d * rnd(-.5, 1.5), rnd(1, 3.4), s * rnd(.6, 2.2), rnd(.016, .044), rnd(.3, .7), { g: 11 }); }
      } return;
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
    // it pulls the water up with it, streams run off its fins, and it takes it all down again
    if (q.k < 34) { const k = 1 - q.k / 34, top = clamp(my - .3, .2, 2.6); for (const [b, s] of [[1, -1], [1, 1], [0, -1], [0, 1]]) { const x = q.x + s * (b ? .55 : .75), sw = .12 * Math.sin(t * 11 + s + b * 2); pour(x, .05, x + s * .22 + sw, top * (b ? .85 : .55) * k + .15, .24 * k + .05, { r1: .05 + .05 * k, back: b, front: 1 - b, vx: s * 2.2, vy: 9 * k, k: .75, fresh: .7 }); } }
    else if (q.k > A.leap * .74 && q.k < A.leap * 1.3) { const x = o.px[1], k = Math.sin(clamp((q.k / A.leap - .74) / .56, 0, 1) * Math.PI); for (const [b, s] of [[1, -1], [1, 1], [0, -1], [0, 1]]) pour(x + s * .45, .05, x + s * (.75 + .25 * b), (.5 + .5 * b) * k + .1, .20 * k + .03, { r1: .05, back: b, front: 1 - b, vx: s * 3.4, vy: 7 * k, k: .75, fresh: .75 }); }
    if (q.k < A.leap * 1.4) for (const [u, h, z] of [[.42, .85, 1], [.60, -.2, 1], [.74, .15, 0], [.93, .5, 0], [.97, -.35, 1]]) { const n = Math.round(u * (BN - 1)); at(n); const p = spine[n], x = p.x + U0.x * h, y = p.y + U0.y * h; if (y > .1) pour(x, y, x - T0.x * .5, y - T0.y * .5, .055, { r1: .015, back: 1 - z, front: z, vx: T0.x * 3, vy: T0.y * 3, k: .5, fresh: .5 }); }
    if (q.k < A.leap * 1.5) for (let n = many(5, dt); n--;) { const p = spine[Math.random() * BN | 0]; if (p.y > 0) drop(p.x + rnd(-.4, .4), p.y + rnd(-.4, .4), rnd(-.4, .5), rnd(-1.6, 1.6), rnd(-1, 1.6), rnd(-.8, 1.2), rnd(.018, .052), rnd(.4, .9), { g: 11 }); }
  }

  // ---------- the whirlpool, and the spout it turns into ----------
  const PR = 26, PA = 73, pool = new Skin(scene, PR, PA, poolSkin(), { round: true, order: 1 }), SN = 44, SM = 33, spout = new Skin(scene, SN, SM, waterSkin({ scale: [.6, 1], speed: .7, bump: .45, foam: -.6, clear: .52, stripes: 2, spin: 1.6, sleek: true }), { round: true, order: 4 });
  const mem = { r: 0, up: 0, x: 0, sink: 1 };
  for (let n = 0; n < PR; n++) for (let m = 0; m < PA; m++) { const r = 1 - n / (PR - 1); pool.uv(n, m, -m / (PA - 1) + .85 * Math.log(r + .10) / 3, r * 1.1); }
  /** How wide the spout is at height y (0 to 1). */
  const waist = y => .50 + .85 * (1 - y) ** 4 + .85 * y ** 2.6;
  function drawPool(w, dt) {
    const p = w.pool, U = ULTS.whirlpool, t = clock;
    if (p) { mem.x = p.x; mem.r += (1 - mem.r) * Math.min(1, dt * 4.5); mem.up = p.up; mem.sink = clamp((p.up - U.fling - 2) / 24, 0, 1); } else { mem.r *= Math.exp(-5 * dt); mem.sink = Math.min(1, mem.sink + dt * 3); }
    if (mem.r > .03) {
      const R = mem.r, X = 3.0 * R, Zr = 2.05 * R;
      for (let n = 0; n < PR; n++) { const r = 1 - n / (PR - 1), rim = Math.exp(-(((r - .84) / .13) ** 2)); for (let m = 0; m < PA; m++) { const a = m % (PA - 1) / (PA - 1) * 6.28319, arm = Math.sin(a * 3 + 5.2 * Math.log(r + .10) + t * 5.4), wob = sway(Math.cos(a) * 2, Math.sin(a) * 2, t * 3), k = r * (1 + .035 * wob * r), y = .02 + (.30 * r ** 1.5 * (r > .97 ? 0 : 1) + .13 * rim * (1 + .5 * wob) + .05 * arm * r) * R * (1 - Math.max(0, r - .93) / .07); pool.put(n, m, mem.x + Math.cos(a) * k * X, y, Math.sin(a) * k * Zr); pool.uv(n, m, -a / 6.28319 * (m === PA - 1 ? 0 : 1) - (m === PA - 1 ? 1 : 0) + .85 * Math.log(r + .10) / 3, r * 1.1 + arm * .24 * Math.min(1, r * 2)); pool.look(n, m, Math.max(0, arm) ** 5 * Math.min(1, r * 2.4), Math.min(1, R * 1.4) * (r > .97 ? 0 : 1), Math.max(0, 1 - r * 2.1) ** 1.2); } }
      pool.done(); shine(mem.x, 3.6, BLUE, .22 * R); light(mem.x, 1, .8, BLUE, .6 * R);
      if (p) for (let n = many(p.up ? 2 : 2.6, dt); n--;) { const a = rnd(0, 6.283), r = rnd(.55, 1), sp = 4.2 * r; drop(mem.x + Math.cos(a) * r * X, .25, Math.sin(a) * r * Zr, Math.sin(a) * sp, rnd(.6, 2.8), -Math.cos(a) * sp * .7, rnd(.02, .05), rnd(.3, .7), { g: 9 }); }
    } else pool.hide();
    const rise = mem.up ? 1 - (1 - Math.min(1, mem.up / 9)) ** 3 : 0, stand = rise * (1 - mem.sink), H = 5.0 * rise * (1 - .55 * mem.sink); if (!mem.up || stand < .02) { spout.hide(); if (!p) mem.up = 0; return; }
    const wide = 1.05 + mem.sink * 1.1, sx = y => .22 * y * Math.sin(t * 3.1 + y * 3) * rise, sz = y => .18 * y * Math.cos(t * 2.7 + y * 3.4);
    for (let n = 0; n < SN; n++) { const y = n / (SN - 1), r0 = waist(y) * wide; for (let m = 0; m < SM; m++) { const a = m % (SM - 1) / (SM - 1) * 6.28319, r = r0 * (1 + .10 * sway(Math.cos(a - y * 7 + t * 9) * 1.6, y * 5 - t * 7, 0) + .05 * Math.sin(a * 3 + y * 16 - t * 21)), top = y > .9 ? (y - .9) * 10 : 0; spout.put(n, m, mem.x + sx(y) + Math.cos(a) * r, .05 + y * H + top * .16 * Math.sin(a * 5 + t * 12), sz(y) + Math.sin(a) * r * .86); spout.look(n, m, .75 * top + .5 * Math.max(0, .14 - y) * 7 + .12, (1 - mem.sink) * (y < .03 ? .4 : 1) * (1 - top * .75)); spout.uv(n, m, y * 1.5, m / (SM - 1) - y * .9 + t * .55); } } spout.done();
    const st = 1 - mem.sink; if (mem.sink < .9) {     // three thick streams race up around it, the top spills over, and it all rains back down
      for (let c = 0; c < 3; c++) along((u, v) => { const y = u, a = -(u * 9 - t * 11 + c * TAU / 3), R = waist(y) * wide * (1.0 + .10 * Math.sin(u * 9 + t * 6 + c)); v.set(mem.x + sx(y) + Math.cos(a) * R, .08 + y * H, sz(y) + Math.sin(a) * R * .86); }, 22, u => (.115 + .035 * Math.sin(u * 13 - t * 12 + c)) * Math.min(1, u * 6 + .5) * st, 10, { k: .8, rag: .06, vy: 2, fresh: .55 });
      for (const s of [-1, 1]) for (const b of [0, 1]) { const x = mem.x + sx(1) + s * waist(1) * wide * (b ? .55 : .8); pour(x, H * .97, x + s * .30, H * 1.01, .15 * st, { r1: .06, back: b, front: 1 - b, vx: s * (3.5 + 1.5 * Math.sin(t * 7 + b)), vy: 2.5, k: .7, fresh: .95 }); }
      for (const s of [-1, 1]) for (const b of [0, 1]) { const x = mem.x + s * waist(0) * wide * (b ? .6 : .9); pour(x, .06, x + s * .42, .30 + .15 * Math.sin(t * 9 + s + b * 2), .17 * st, { r1: .06, back: b, front: 1 - b, vx: s * 5, vy: 4, k: .7, fresh: .7 }); }
    }
    light(mem.x, 2.4, 1.2, BLUE, 1.1 * stand); if (mem.up < U.fling + 4) {
      for (let n = many(3.6, dt); n--;) { const y = rnd(.05, 1), a = rnd(0, 6.283), r = waist(y) * wide * 1.05, sp = 6.5; drop(mem.x + Math.cos(a) * r, y * H, Math.sin(a) * r * .8, Math.sin(a) * sp, rnd(2, 6.5), -Math.cos(a) * sp * .6, rnd(.02, .055), rnd(.35, .8), { g: 9 }); }
      if (many(.5, dt)) add(MIST, mem.x + rnd(-1.6, 1.6), rnd(.1, 1), rnd(-.8, 1.4), rnd(-1.6, 1.6), rnd(.3, 1.6), 0, rnd(.6, 1.1), rnd(.6, 1.1), { grow: 2, drag: 1.4, alpha: .22 });
    }
  }

  /** One picture of the water in the world. hands(i, out, side): where the fists of fighter i are. */
  function draw(w, dt, hands, body) {
    clock += dt; step = Math.max(1 / 240, dt); const people = w.f.map((f, i) => {
      const mine = f.id === 'water' && (f.state === 'ability' || f.state === 'ult'), A = ABILITIES[f.ab]; if (mine && f.y > -5) { const early = f.state === 'ult' ? Math.min(1, f.t / 14) * (1 - ease((f.t - ULTS.whirlpool.land) / 10)) : A ? ease(f.t / 5) * (1 - ease((f.t - A.at + 2) / 5)) : 0; if (early > .05) gather(i, f, early * (f.state === 'ult' ? 1.35 : 1), hands); }
      return { x: f.x, y: f.y + 1, k: f.y > -5 && !mine && f.state !== 'bubble' ? .8 : 0 };
    });
    for (const i of [0, 1]) { drawJet(i, w, dt, hands); drawWhip(i, w, dt, hands, body); drawShark(i, w, dt); } drawBubbles(w, dt); drawPool(w, dt); water.step(dt, people);
  }
  function reset() { jets.forEach(j => { j.tail = 1; }); whips.forEach(q => { q.k = 0; q.id = null; }); sharks.forEach(q => { q.r[0] = q.r[1] = 0; }); mem.r = mem.up = 0; water.reset(); }
  return { draw, reset, splash, body: water };
}
