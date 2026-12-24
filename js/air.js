// The Air powers: blades, the gust, the step through the wind, the tornado and Skybreaker. Rules in sim.js, numbers in data.js.
// All of it is one wind (the same thing as the fire in inferno.js, but nearly invisible). The moves only blow, and it streams on, curls and is gone.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { WIND, MIST, SMOKE } from './flow.js';
import { Skin, windSkin, edgeSkin } from './surface.js';
import { ASSETS, rockMaterial } from './golem.js';
import { makeInferno } from './inferno.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), MINT = '#c4f2e6', TAU = 6.28319;

export function makeAir(scene, flow, circle, dirt, renderer, small) {
  const { add, many, light, shine } = flow, wind = makeInferno(scene, renderer, small, 'wind'), P = V(), Q = V(), H = V(); let clock = 0, step = 1 / 60;
  /** One thin streak in the wind. */
  const gale = (x, y, z, vx, vy, vz, size, life, o = {}) => add(WIND, x, y, z, vx, vy, vz, size * .62, life, { stretch: .42, drag: 1.4, grow: 1.2, heat: rnd(0, 1), alpha: .42, ...o });
  /** Wind from a to b, r wide. vx, vy: how fast it blows (m/s). Without a graphics chip that can do the real thing: single streaks. */
  const blow = (x0, y0, x1, y1, r, o = {}) => { if (wind.able) return wind.emit(x0, y0, x1, y1, r, { heat: .9, vy: 0, k: .6, rag: .22, ...o }); if ((o.heat ?? .9) > .1 && many(.12 + r * .5, step)) { const u = Math.random(); gale(lerp(x0, x1, u) + rnd(-r, r), lerp(y0, y1, u) + rnd(-r, r), rnd(-.3, .4), (o.vx || 0) * .6, (o.vy || 0) * .6, 0, rnd(.06, .12), rnd(.2, .4), { alpha: .7 }); } };
  /** Wind along a winding way. at(u, P): where it goes (u from 0 to 1), n: in how many pieces, r(u): how wide, heat(u): how much of it, v: how fast. What is behind him blows behind him. */
  const along = (at, n, r, heat, v, o = {}) => { at(0, P); for (let i = 0; i < n; i++) { Q.copy(P); at((i + 1) / n, P); const u = (i + .5) / n, h = heat(u), dx = P.x - Q.x, dy = P.y - Q.y, l = Math.hypot(dx, dy, P.z - Q.z) || 1, z = (P.z + Q.z) / 2; if (h > .02) blow(Q.x, Q.y, P.x, P.y, r(u), { heat: h, back: z > .1 ? .15 : 1, front: z > .1 ? 1 : .05, vx: dx / l * v + (o.vx || 0), vy: dy / l * v + (o.vy || 0), k: o.k ?? .6, rag: .2, rows: o.rows || 0 }); } };
  /** Wind bursting out of a spot. dir: which way (radians), or every way. */
  function whoosh(x, y, n, speed = 6, o = {}) {
    const way = () => o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .5), size = o.size ?? 1;
    for (let i = Math.min(9, Math.ceil(n / 5)); i--;) { const a = way(), s = speed * rnd(.8, 1.7), c = Math.cos(a), d = Math.sin(a), px = x + rnd(-1, 1) * (o.wide ?? .2), py = y + rnd(-1, 1) * (o.tall ?? .3), l = .15 + s * .045; blow(px + c * .1, py + d * .1, px + c * l, py + d * l, size * rnd(.07, .13), { heat: rnd(.7, 1.05), front: rnd(.3, 1), vx: c * s, vy: d * s, swirl: rnd(-3, 3) }); }
    for (let i = Math.round(n * .5 * flow.amount); i--;) { const a = way(), s = speed * rnd(.35, 1.15); gale(x + rnd(-1, 1) * (o.wide ?? .2), y + rnd(-1, 1) * (o.tall ?? .3), rnd(-.4, .5), Math.cos(a) * s, Math.sin(a) * s, rnd(-.2, .3) * s, size * rnd(.07, .15), rnd(.22, .5) * (o.long ?? 1)); }
  }
  /** Dirt off the floor. */
  const grit = (x, n, k = 1) => { for (let i = Math.round(n * flow.amount); i--;) add(SMOKE, x + rnd(-1, 1) * k, rnd(.05, .3), rnd(-.6, .8) * k, rnd(-2.6, 2.6) * k, rnd(.2, 1.1), 0, rnd(.2, .4) * k, rnd(.5, 1), { drag: 2.2, grow: 2.2, alpha: .30, heat: 0, spin: rnd(-1, 1) }); };

  // ---------- blades ----------
  const BN = 31, BM = 8, blades = many2(6, () => new Skin(scene, BN, BM, edgeSkin(), { order: 6.3 }));
  /** A crescent: only its edge is there to be seen, the rest is wind that it cuts loose and that streams off its horns. */
  function drawBlades(w, dt) {
    blades.forEach((s, i) => {
      const b = w.blades[i]; if (!b) return s.hide(); const a = Math.atan2(b.vy, b.vx), k = Math.min(1, .35 + b.t / 6) * (b.air ? 1.0 : 1.18), tilt = b.air ? (b.n ? .62 : -.62) : .20, ca = Math.cos(a + tilt), sa = Math.sin(a + tilt), D = Math.sign(b.vx) || 1, vx = b.vx * 60, vy = b.vy * 60;
      const at = (u, back) => { const th = u * 1.42, x = (Math.cos(th) * .69 - .34 - back) * k, y = Math.sin(th) * .86 * k; P.set(b.x + ca * x - sa * y, b.y + sa * x + ca * y, 0); return P; };
      for (let n = 0; n < BN; n++) { const u = n / (BN - 1) * 2 - 1, end = Math.max(0, 1 - u * u) ** .55; for (let m = 0; m < BM; m++) { const v = m / (BM - 1); at(u, v * (.04 + .34 * end)); s.put(n, m, P.x, P.y, .15 + (b.air ? (b.n ? 1 : -1) * (P.y - b.y) * .45 : 0)); s.look(n, m, 1, Math.min(1, end * 2.2)); s.uv(n, m, v, u * .9 + i); } } s.done();
      for (let n = 0; n < 9; n++) { const u0 = n / 9 * 2 - 1, u1 = (n + 1) / 9 * 2 - 1, end = 1 - ((u0 + u1) / 2) ** 2; at(u0, .10); const x = P.x, y = P.y; at(u1, .10); blow(x, y, P.x, P.y, .05 + .07 * end, { heat: .55 + .45 * end, front: .8, vx: vx * (.25 + .30 * end), vy: vy * .4, k: .7 }); }
      for (const u of [-.86, -.35, .30, .82]) { at(u, .2); blow(P.x - vx * .045, P.y - vy * .045, P.x, P.y, .045, { heat: .8, front: .6, vx: vx * .5, vy: vy * .5 }); }
      light(b.x, b.y, .8, MINT, .35); for (let n = many(.5, dt); n--;) { const y = rnd(-.8, .8) * k; gale(b.x - D * rnd(.3, .8) - sa * y, b.y + ca * y, rnd(-.1, .3), vx * rnd(.3, .6), vy * .5, 0, rnd(.05, .085), rnd(.18, .32)); } if (b.y < 1.7 && many(.3, dt)) grit(b.x, 1, .5);
    });
  }

  // ---------- the gust: a storm out of both hands that opens up as it goes ----------
  const gusts = many2(2, () => ({ t: 9, x: 0, y: 0, s: 1 })); let gn = 0;
  /** Two strands that wind around a line, like the thread of a drill. */
  const bore = (ax, ay, dx, dy, L, r, turns, turn, wide, heat, v, o) => { for (const c of [0, Math.PI]) along((u, p) => { const a = u * turns * TAU - turn + c, R = r(u), sn = Math.sin(a) * R; p.set(ax + dx * u * L - dy * sn, ay + dy * u * L + dx * sn, Math.cos(a) * R); }, 13, wide, heat, v, o); };
  function gust(x, y, s) {
    Object.assign(gusts[gn = 1 - gn], { t: 0, x, y, s });
    for (let i = Math.round(16 * flow.amount); i--;) { const a = rnd(-1, 1), v = rnd(8, 19); gale(x + s * rnd(.2, 1), y + 1.1 + a * .35, rnd(-.5, .6), s * v, a * v * .16 + rnd(-.3, .6), rnd(-1, 1) * v * .06, rnd(.07, .15), rnd(.28, .6), { drag: 2.2 }); } for (let i = 5; i--;) grit(x + s * (1 + i * .75), 4, .7);
  }
  function drawGusts(dt) {
    for (const g of gusts) {
      if (g.t > .5) continue; g.t += dt; const L = 3.9 * out3(g.t / .22), gone = ease((g.t - .20) / .30), y0 = g.y + 1.15, x0 = g.x + g.s * .4, more = 1 - gone;
      for (let c = -2; c <= 2; c++) { const a = c * .19 + .05 * Math.sin(clock * 30 + c * 2), ca = Math.cos(a) * g.s, sn = Math.sin(a); for (let n = 0; n < 3; n++) { const u0 = lerp(gone * .8, 1, n / 3) * L, u1 = lerp(gone * .8, 1, (n + 1) / 3) * L; blow(x0 + ca * u0, y0 + sn * u0, x0 + ca * u1, y0 + sn * u1, .08 + .075 * n, { heat: .85 * more, back: c % 2 ? 1 : .5, front: c % 2 ? .35 : .9, vx: ca * 17, vy: sn * 15, k: .75, swirl: c * 2 }); } }
      bore(x0, y0, g.s, 0, L, u => .10 + .92 * u, 1.1, g.t * 15 * g.s, u => .05 + .05 * u, u => more * Math.min(1, u * 5), 13, { vx: g.s * 9, k: .5 });
      for (const i of [0, 1]) { const t = g.t - i * .09, k = t / .36; if (t <= 0 || k >= 1) continue; const e = out3(k), x = x0 + g.s * 3.6 * e, r = .3 + 1.0 * e; along((u, p) => { const a = u * TAU; p.set(x + Math.cos(a) * r * .24, y0 + Math.sin(a) * r, Math.cos(a) * r); }, 12, () => .055, () => .95 * (1 - k), 2, { vx: g.s * 11 * (1 - k), k: .5 }); }
      light(g.x + g.s * 1.8, y0, 1, MINT, .5 * more);
    }
  }

  // ---------- coils: wind that winds up around something ----------
  const coils = many2(6, () => ({ t: 9, len: 1 })); let cn = 0;
  /** r: how wide, h: how tall, up: how far it climbs while it fades, len: how long it lasts (seconds) */
  function coil(x, y, r = .8, h = 1.9, o = {}) { Object.assign(coils[cn = (cn + 1) % coils.length], { t: 0, x, y, r, h, up: o.up ?? .5, len: o.len ?? .5, open: o.open ?? .5, turns: o.turns ?? 1.6, thick: o.thick ?? 1 }); }
  function bend(x, y, r, h, turns, a0, thick, al, v = 7) { for (const c of [0, Math.PI]) along((u, p) => { const a = a0 + u * turns * TAU + c, R = r * (.75 + .5 * u) * (1 + .06 * Math.sin(u * 11 + clock * 9)); p.set(x + Math.cos(a) * R, y + u * h, Math.sin(a) * R * .8); }, Math.round(8 * turns), () => .05 + .035 * thick, u => al * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5), v, { vy: 1 }); }
  function drawCoils(dt) { for (const q of coils) { if (q.t >= q.len) continue; q.t += dt; const k = Math.min(1, q.t / q.len); if (k < .75) bend(q.x, q.y + q.up * out3(k), q.r * (1 + q.open * out3(k)), q.h, q.turns, clock * 10, q.thick, .95 * (1 - k / .75)); } }

  // ---------- streaks: he passes as wind ----------
  const streaks = many2(12, () => ({ t: 9, go: .07, was: 1, A: V(), B: V(), M: V(), wide: 1, core: 0 })); let sn = 0;
  /** From one place to another, over a hump. go: how long the head takes, len: how long it goes on blowing there. */
  function streak(x0, y0, x1, y1, o = {}) { const q = streaks[sn = (sn + 1) % streaks.length]; q.t = 0; q.was = 0; q.go = o.go ?? .07; q.len = (o.len ?? .3) * .4; q.wide = o.wide ?? 1; q.core = o.core ?? 0; q.A.set(x0, y0, o.z0 ?? 0); q.B.set(x1, y1, o.z1 ?? 0); q.M.lerpVectors(q.A, q.B, .5); q.M.y += o.hump ?? 0; q.M.z += o.bow ?? 0; const d = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); for (let n = Math.round((o.n ?? 16) * .5 * flow.amount); n--;) { const u = Math.random(); gale(lerp(x0, x1, u), lerp(y0, y1, u) + (o.hump ?? 0) * 2 * u * (1 - u) + rnd(-.25, .25) * q.wide, rnd(-.3, .4), Math.cos(d) * l * rnd(1, 3.2), Math.sin(d) * l * rnd(1, 3.2), 0, rnd(.04, .10) * q.wide, rnd(.2, .45), { drag: 4 }); } }
  function drawStreaks(dt) {
    for (const q of streaks) {
      if (q.t >= q.go + q.len) continue; q.t += dt; const head = clamp(q.t / q.go, .05, 1), k = clamp((q.t - q.go) / q.len, 0, 1), from = q.was < 1 ? q.was : k; q.was = head; if (from >= .99) continue;
      along((n, p) => { const u = lerp(from, head, n), v = 1 - u; p.set(v * v * q.A.x + 2 * u * v * q.M.x + u * u * q.B.x, v * v * q.A.y + 2 * u * v * q.M.y + u * u * q.B.y + Math.sin(u * 8 - clock * 26) * .05 * q.wide, v * v * q.A.z + 2 * u * v * q.M.z + u * u * q.B.z); }, 6, () => q.wide * (q.core > .5 ? .075 : .15) + .02, () => (1 - k) * (q.core > .5 ? 1.15 : .9), 12, { k: .7 });
    }
  }
  /** He steps out of the wind behind them. */
  function blink(x0, y0, x1, y1) { const s = Math.sign(x1 - x0) || 1; for (const [h, z, hump, bow, wide, core] of [[1.1, 1.1, .9, -1.1, 1.7, .1], [.6, .7, .3, .9, .8, .5], [1.5, 1.5, 1.2, .5, .6, .8], [.9, 1, .6, -.2, .5, .9]]) streak(x0, y0 + h, x1, y1 + z, { hump, bow, len: .36, wide, core, n: 6 }); whoosh(x0, y0 + 1.1, 20, 4.5, { tall: .8 }); coil(x1, y1 + .05, .85, 1.9, { len: .36, open: .5, up: .1 }); whoosh(x1, y1 + 1.1, 16, 5, { tall: .8, dir: s > 0 ? 0 : Math.PI, spread: 1 }); grit(x0, 4, .6); grit(x1, 5, .6); }

  // ---------- the tornado ----------
  const TN = 46, TM = 37, storms = many2(2, () => ({ q: null, x: 0, k: 0, t: 0, walls: [0, 1].map(i => new Skin(scene, TN, TM, windSkin({ scale: [.8, 1], speed: .8, thick: i ? .8 : 1, stripes: i ? 2 : 3, spin: i ? 3.1 : 2.1, wind: i ? 3.0 : 2.2, wide: i ? .34 : .26, veil: i ? 1.4 : 1.1 }), { round: true, order: i ? 4 : 5 })), ring: circle() }));
  const DEB = 30, stones = new THREE.InstancedMesh(ASSETS.geos.rub0, rockMaterial({ ...dirt, a: 0x8b7a68 }, 'A'), DEB * 2), O = new THREE.Object3D(), bits = many2(DEB, () => ({ a: rnd(0, TAU), y: rnd(0, 1), s: rnd(.25, .95), r: rnd(.75, 1.3), v: rnd(.7, 1.3) })); stones.frustumCulled = false; stones.castShadow = true; scene.add(stones);
  const flare = y => .26 + .62 * y + 1.15 * y ** 2.4;                                             // the shape of the funnel, 0 = floor, 1 = top
  function drawStorms(w, dt) {
    let count = 0; storms.forEach((o, i) => {
      const q = w.twisters[i]; if (q && q.up) { if (o.q !== q) { o.q = q; o.x = q.x; o.k = 0; } o.x += (q.x - o.x) * Math.min(1, dt * 12); o.k += (q.k - o.k) * Math.min(1, dt * 14); } else { o.k *= Math.exp(-7 * dt); if (!q) o.q = null; }
      o.ring.g.visible = !!q && !q.up; if (o.ring.g.visible) { const T = ABILITIES.tornado, p = clamp(q.t / (T.at - T.mark), 0, 1), beat = .5 + .5 * Math.sin(q.t * (.2 + p * .4)), r = 1.25; o.ring.g.position.set(q.x, .02, 0); o.ring.g.scale.set(r, 1, r * .85); o.ring.fill.scale.setScalar(Math.max(.01, p)); o.ring.rim.material.opacity = .65 + .35 * beat; o.ring.fill.material.opacity = .22 + .22 * p; for (let n = many(1 + 4 * p, dt); n--;) { const a = rnd(0, TAU), d = r * rnd(.8, 1.7), v = 2 + 5 * p; gale(q.x + Math.cos(a) * d, rnd(.05, .3 + p), Math.sin(a) * d * .8, -Math.sin(a) * v - Math.cos(a) * 2, rnd(.1, 1.4 * p + .2), Math.cos(a) * v, rnd(.04, .09), rnd(.25, .5), { drag: .6 }); } if (many(.3 * p, dt)) grit(q.x, 1, .9); }
      if (o.k < .02) { o.walls.forEach(s => s.hide()); return; }
      const k = o.k, held = q?.hold ? 1 : 0; o.t += dt * (1 + held * .5); const t = o.t, H0 = 5.4 * (.35 + .65 * k), W = k * (1 + .12 * held), sx = y => (.34 * Math.sin(t * 2.3 + y * 2.6) + .12 * Math.sin(t * 5.1 + y * 6)) * y, sz = y => .26 * Math.cos(t * 1.9 + y * 3) * y;
      o.walls.forEach((s, c) => { const sm = c ? .60 : 1; for (let n = 0; n < TN; n++) { const y = n / (TN - 1), R = flare(y) * W * sm; for (let m = 0; m < TM; m++) { const a = m % (TM - 1) / (TM - 1) * TAU, r = R * (1 + .07 * Math.sin(a * 2 + y * 13 - t * 11) + .05 * Math.sin(a * 5 - y * 20 + t * 17)); s.put(n, m, o.x + sx(y) + Math.cos(a) * r, .03 + y * H0, sz(y) + Math.sin(a) * r * .85); s.look(n, m, .16 + .34 * Math.max(0, .22 - y) * 4 + (c ? .30 : 0), k * (1 - ease((y - .74) / .26)) * Math.min(1, .35 + y * 6), c ? .25 : 0); s.uv(n, m, y * 1.5, m / (TM - 1)); } } s.done(); });
      for (let n = 0; n < 7; n++) { const y = (n + .5) / 7, R = flare(y) * W; blow(o.x + sx(y) - .05, .06 + y * H0, o.x + sx(y) + .05, .06 + y * H0, R * .95, { heat: 0, radial: -3.2, vy: 1.2, k: .30 }); }       // it holds together
      for (let c = 0; c < 3; c++) along((u, p) => { const y = .02 + .94 * u, a = -(u * 8 - t * 8.5 + c * TAU / 3), R = flare(y) * W * (1.04 + .10 * Math.sin(u * 7 + t * 4 + c)); p.set(o.x + sx(y) + Math.cos(a) * R, .06 + y * H0, sz(y) + Math.sin(a) * R * .85); }, 18, u => .05 + .06 * u, u => k * 1.15 * (1 - ease((u - .78) / .22)), -8, { vy: .6, k: .8 });       // what goes round and round it
      for (let c = 0; c < 2; c++) along((u, p) => { const a = -(u * 4.4) + t * 7.5 + c * Math.PI, R = lerp(2.6, .42, u ** .8) * k; p.set(o.x + Math.cos(a) * R, .16 + .34 * u ** 3, Math.sin(a) * R * .8); }, 9, () => .07, u => k * .9 * Math.min(1, u * 3), 7, { k: .5 });       // and what it pulls in along the floor
      for (const b of bits) { if (count >= DEB * 2) break; b.y += dt * .30 * b.v; if (b.y > 1) { b.y = 0; b.a = rnd(0, TAU); } b.a -= dt * 7.5 * b.v / (.6 + b.y); const r = flare(b.y) * W * b.r + .12; O.position.set(o.x + sx(b.y) + Math.cos(b.a) * r, .06 + b.y * H0 * .92, sz(b.y) + Math.sin(b.a) * r * .85); O.rotation.set(b.a * 2.1, b.a * 3.3, t * 4); O.scale.setScalar(b.s * k * Math.min(1, b.y * 9) * Math.min(1, (1 - b.y) * 5)); O.updateMatrix(); stones.setMatrixAt(count++, O.matrix); }
      for (let n = many(1.2 * k, dt); n--;) { const a = rnd(0, TAU), y = Math.random() ** 1.5, r = flare(y) * W * rnd(1, 1.5), v = rnd(5, 9); gale(o.x + sx(y) + Math.cos(a) * r, y * H0, Math.sin(a) * r * .85, Math.sin(a) * v, rnd(.3, 2.6), -Math.cos(a) * v, rnd(.05, .13), rnd(.2, .42), { drag: .5 }); }
      for (let n = many(1.0 * k, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.6, 3.2); gale(o.x + Math.cos(a) * d, rnd(.05, .5), Math.sin(a) * d * .7, -Math.cos(a) * d * 2.2 + Math.sin(a) * 3, rnd(.1, .6), -Math.sin(a) * d * 1.6, rnd(.04, .08), rnd(.3, .45), { drag: .2 }); } if (many(1.1 * k, dt)) grit(o.x, 1, 1.1);
      light(o.x, 1.8, 1.3, MINT, .5 * k);
    }); stones.count = count; stones.visible = count > 0; stones.instanceMatrix.needsUpdate = true;
  }

  // ---------- Skybreaker ----------
  const wraps = many2(2, () => ({ k: 0 }));
  function drawSky(i, w, dt, body) {
    const o = wraps[i], f = w.f[i], U = ULTS.skybreaker, on = f.state === 'ult' && f.r.ult === 'skybreaker', t = on ? f.t : 0, gather = on && t < U.go, above = on && f.swept === 'hit' && t >= U.hang && t < U.fall + 2, drop = on && f.swept === 'hit' && t >= U.fall - 1 && t < U.land; o.k += ((gather || above ? 1 : 0) - o.k) * Math.min(1, dt * (gather || above ? 9 : 16));
    if (o.k > .03) { const p = gather ? t / U.go : 1, x = f.x, y = f.y + (above ? -.1 : 0); bend(x, y + .05, lerp(1.7, .75, ease(p)), 2.1, 2.0, clock * (7 + 6 * p), 1.2, o.k, 8 + 5 * p); light(x, y + 1, 1, MINT, .7 * o.k);
      for (let n = many(3.6 * o.k, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.3, 2.6), v = rnd(4, 8); gale(x + Math.cos(a) * d, y + rnd(.1, 2), Math.sin(a) * d * .6, -Math.cos(a) * v + Math.sin(a) * v * .8, rnd(-.3, 1.2), 0, rnd(.05, .10), rnd(.18, .34), { drag: .3 }); } if (gather && many(.5, dt)) grit(x, 1, .9); }
    if (drop) {                                     // the air tears open below him and streams up past him
      const e = clamp((t - U.fall) / (U.land - U.fall), 0, 1), x = f.x + f.face * .15, y0 = f.y - .7, L = 1.2 + 4.2 * e; for (let c = -3; c <= 3; c++) blow(x + c * .12, y0 + Math.abs(c) * .10, x + c * (.26 + .10 * e), y0 + 1.3, .10 + .02 * (3 - Math.abs(c)), { heat: 1.1 - .12 * Math.abs(c), front: c % 2 ? .9 : .4, vx: c * 1.5, vy: 13, k: .75 });
      bore(x, y0 - .1, 0, 1, L * .8, u => .16 + .95 * u ** .7, 1.2, clock * 18, u => .05 + .06 * u, u => (1 - u) ** .6 * Math.min(1, u * 8), 8, { vy: 9 }); light(x, y0 + .6, 1.2, MINT, .9); for (let n = many(1.6, dt); n--;) gale(x + rnd(-.9, .9), y0 + rnd(0, 3), rnd(-.4, .6), 0, -rnd(9, 20), 0, rnd(.05, .12), rnd(.12, .25), { drag: 0 });
    } else if (on && t >= U.go && t < U.pass + 3) {
      const s = f.face, x = f.x + s * .7, y0 = f.y + 1.05; for (let c = -3; c <= 3; c++) blow(x - s * Math.abs(c) * .12, y0 + c * .10, x - s * 1.5, y0 + c * .30, .09 + .02 * (3 - Math.abs(c)), { heat: 1.1 - .1 * Math.abs(c), front: c % 2 ? .9 : .4, vx: s * 7, vy: c * 1.6, k: .75 }); bore(x, y0, -s, 0, 2.4, u => .06 + .9 * u ** .7, 1.1, clock * 20 * s, u => .05 + .05 * u, u => (1 - u) ** .6 * Math.min(1, u * 8), 8, { vx: s * 3 }); light(x, y0, 1, MINT, .9);
    }
  }
  const wakes = many2(2, () => ['fistR', 'fistL', 'hips'].map(j => ({ j, x: 0, y: 0, k: 0, fresh: false })));
  /** Wind that follows his fists and his body around: the faster he moves, the more of it. */
  function drawWake(i, f, g, dt) {
    const on = g && f.r.ult === 'skybreaker' && f.y > -5 && !f.gone && f.state !== 'ko'; for (const q of wakes[i]) {
      if (!on) { q.k = 0; q.fresh = false; continue; } g.world(q.j, P); const x = P.x, y = P.y, z = P.z, d = Math.hypot(x - q.x, y - q.y), body = q.j === 'hips'; if (!q.fresh || d > 2) { q.x = x; q.y = y; q.fresh = true; q.k = 0; continue; }
      const v = d / Math.max(.004, dt), want = clamp((v - (body ? 3.2 : 4.0)) / 5, 0, 1); q.k += (want - q.k) * Math.min(1, dt * (want > q.k ? 24 : 9)); if (q.k > .05 && dt > 0) blow(q.x, q.y, x, y, body ? .20 : .085, { heat: q.k * (body ? .7 : 1), back: z > .2 ? .4 : 1, front: z > -.1 ? .9 : .1, vx: (x - q.x) / dt * .45, vy: (y - q.y) / dt * .45, k: .55 }); q.x = x; q.y = y;
    }
  }
  /** The first rush, all along the floor. */
  function rush(x0, y0, x1) { streak(x0, y0 + 1.0, x1, 1.0, { go: .17, len: .42, wide: 2.2, n: 20 }); streak(x0, y0 + .5, x1, .45, { go: .17, len: .40, wide: .8, core: .8, bow: .8, n: 6 }); streak(x0, y0 + 1.6, x1, 1.6, { go: .17, len: .40, wide: .7, core: .8, bow: -.8, n: 6 }); streak(x0, y0 + 1.05, x1, 1.05, { go: .17, len: .46, wide: .6, core: 1.2, n: 0 }); whoosh(x0, y0 + 1, 30, 6, { tall: .9 }); for (let i = 7; i--;) grit(lerp(x0, x1, i / 6), 2, .6); }
  /** One cut through them, from side to side. */
  function cut(x, y, a) { const c = Math.cos(a) * 3.1, s = Math.sin(a) * 2.2, z = rnd(-1.1, 1.1); streak(x + c, y + s, x - c, y - s, { go: .06, len: .34, wide: 1.5, z0: z, z1: -z, n: 6 }); streak(x + c * 1.1, y + s * 1.1, x - c * 1.1, y - s * 1.1, { go: .05, len: .42, wide: .55, core: 1.2, z0: z + .2, z1: .2 - z, n: 4 }); whoosh(x, y, 8, 8, { dir: Math.atan2(-s, -c), spread: .5 }); }
  const waves = many2(2, () => ({ t: 9, x: 0 })); let wn = 0;
  /** The blast runs along the floor, both ways, and up in the middle. */
  function drawWaves(dt) { for (const q of waves) { if (q.t > .55) continue; q.t += dt; const k = q.t / .55, d = 5.2 * out3(k); for (const s of [-1, 1]) for (let n = 0; n < 4; n++) { const x = q.x + s * d * (1 - n * .17); if (Math.abs(x) < RULES.edge + .4) blow(x - s * .8, .16 + .12 * n, x, .26 + .22 * n, .20 - .02 * n, { heat: 1.1 * (1 - k), rows: .8, front: .8, vx: s * 15 * (1 - k * .6), vy: 1.2 + n * 1.2, swirl: -s * 3, k: .7 }); } if (k < .5) for (let c = -2; c <= 2; c++) blow(q.x + c * .25, .3, q.x + c * .5, 2.2 * (1 - k), .16, { heat: 1 - k * 2, front: .6, vx: c * 3, vy: 12 * (1 - k), k: .6 }); } }
  /** They hit the floor. */
  function skyfall(x) { Object.assign(waves[wn = 1 - wn], { t: 0, x }); for (const s of [1, -1]) { for (let i = Math.round(20 * flow.amount); i--;) { const v = rnd(5, 17); gale(x + s * rnd(.1, .8), rnd(.05, .5), rnd(-1.4, 1.6), s * v, rnd(0, 1.6), rnd(-2, 2), rnd(.07, .17), rnd(.3, .7), { drag: 2.4, stretch: .26 }); } } whoosh(x, .8, 40, 9, { dir: 1.57, spread: 1.1, wide: .8, size: 1.3 }); coil(x, .02, 1.1, 1.5, { len: .7, open: 1.7, up: .4, thick: 2, turns: 1.3 }); coil(x, .02, .7, 3.2, { len: .6, open: .7, up: 1.2, thick: 1.6, turns: 2.4 }); grit(x, 26, 1.6); for (let i = 10; i--;) add(MIST, x + rnd(-1.8, 1.8), rnd(.1, .9), rnd(-.8, .8), rnd(-3, 3), rnd(.4, 1.8), 0, rnd(.5, .9), rnd(.6, 1.1), { drag: 1.6, grow: 2.2, alpha: .4 }); }

  /** One picture of the wind in the world. */
  function draw(w, dt, hands, body, golems) {
    clock += dt; step = Math.max(1e-3, dt); w.f.forEach((f, i) => { const c = f.state === 'ability' ? f.ab : '', A = ABILITIES[c]; if ((c === 'blade' || c === 'gust') && f.t < (f.air ? 17 : A.at)) { hands(i, H, 'N'); blow(H.x - .05, H.y, H.x + .05, H.y, c === 'gust' ? .42 : .28, { heat: .75, front: .8, radial: -5, swirl: f.face * 8, k: .5, hole: .35 }); for (let n = many(c === 'gust' ? 1.6 : .8, dt); n--;) { const a = rnd(0, TAU), d = rnd(.4, .9), v = rnd(3, 6); gale(H.x + Math.cos(a) * d, H.y + Math.sin(a) * d, H.z + rnd(-.1, .2), -Math.cos(a) * v - Math.sin(a) * v * .6, -Math.sin(a) * v + Math.cos(a) * v * .6, 0, rnd(.035, .07), rnd(.12, .2), { drag: 0 }); } light(H.x, H.y, .6, MINT, .4); }
      if (c === 'blink' && f.t >= A.hit - 2 && f.t < A.hit + 5) { hands(i, H, 'N'); blow(H.x, H.y - .7, H.x, H.y, .16, { heat: 1.1, front: .9, vx: f.face * 1.5, vy: 11, k: .7 }); for (let n = many(1.4, dt); n--;) gale(H.x + rnd(-.15, .15), H.y - rnd(0, .8), H.z + rnd(-.1, .2), f.face * rnd(0, 1.5), rnd(6, 11), 0, rnd(.06, .12), rnd(.15, .28), { drag: 1 }); }
      if (c === 'tornado' && f.t < A.at) { const p = f.t / A.at; bend(f.x, f.y + .1, 1.15 - .25 * p, 2, 1.3, clock * 9, 1, .35 + .6 * p, 6 + 4 * p); for (let n = many(1 + p, dt); n--;) { const a = rnd(0, TAU), d = rnd(.7, 1.3), v = 3 + 4 * p; gale(f.x + Math.cos(a) * d, f.y + rnd(.2, 2.2), Math.sin(a) * d * .8, Math.sin(a) * v, rnd(.2, 1.4), -Math.cos(a) * v, rnd(.04, .09), rnd(.2, .4), { drag: .4 }); } light(f.x, f.y + 1.2, 1, MINT, .5 * p); } });
    drawBlades(w, dt); drawGusts(dt); drawCoils(dt); drawStreaks(dt); drawStorms(w, dt); drawSky(0, w, dt, body); drawSky(1, w, dt, body); w.f.forEach((f, i) => drawWake(i, f, golems?.[i], dt)); drawWaves(dt);
    wind.step(dt, w.f.map(f => ({ x: f.x, y: f.y + 1, k: f.gone || f.state === 'ult' || w.twisters.some(q => q.up && Math.abs(q.x - f.x) < 1.6) ? 0 : .7 })));
  }
  function reset() { for (const q of [...gusts, ...coils, ...streaks, ...waves]) q.t = 99; storms.forEach(o => { o.k = 0; o.q = null; }); wraps.forEach(o => { o.k = 0; }); wakes.forEach(o => o.forEach(q => { q.fresh = false; q.k = 0; })); wind.reset(); }
  return { draw, reset, wind, whoosh, gust, coil, blink, rush, cut, skyfall, grit };
}
