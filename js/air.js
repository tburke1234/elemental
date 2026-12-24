// The Air powers: blades, the gust, the step through the wind, the tornado and Skybreaker. Rules in sim.js, numbers in data.js.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { WIND, MIST, SMOKE } from './flow.js';
import { Skin, tube, windSkin } from './surface.js';
import { ASSETS, rockMaterial } from './golem.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), MINT = '#9dffdc', TAU = 6.28319;

export function makeAir(scene, flow, circle, dirt) {
  const { add, many, light, shine } = flow, P = V(), Q = V(), H = V(); let clock = 0;
  /** One streak of wind. */
  const gale = (x, y, z, vx, vy, vz, size, life, o = {}) => add(WIND, x, y, z, vx, vy, vz, size, life, { stretch: .32, drag: 1.4, grow: 1.2, heat: rnd(0, 1), alpha: .9, ...o });
  /** Wind bursting out of a spot. dir: which way (radians), or every way. */
  function whoosh(x, y, n, speed = 6, o = {}) { for (let i = Math.round(n * flow.amount); i--;) { const a = o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .5), s = speed * rnd(.35, 1.15); gale(x + rnd(-1, 1) * (o.wide ?? .2), y + rnd(-1, 1) * (o.tall ?? .3), rnd(-.4, .5), Math.cos(a) * s, Math.sin(a) * s, rnd(-.2, .3) * s, (o.size ?? 1) * rnd(.07, .15), rnd(.22, .5) * (o.long ?? 1)); } }
  /** Dirt off the floor. */
  const grit = (x, n, k = 1) => { for (let i = Math.round(n * flow.amount); i--;) add(SMOKE, x + rnd(-1, 1) * k, rnd(.05, .3), rnd(-.6, .8) * k, rnd(-2.6, 2.6) * k, rnd(.2, 1.1), 0, rnd(.2, .4) * k, rnd(.5, 1), { drag: 2.2, grow: 2.2, alpha: .30, heat: 0, spin: rnd(-1, 1) }); };

  // ---------- blades ----------
  const BN = 25, BM = 9, blades = many2(6, () => new Skin(scene, BN, BM, windSkin({ scale: [.9, .22], speed: .6, thick: 1.4 }), { order: 6 }));
  function drawBlades(w, dt) {
    blades.forEach((s, i) => {
      const b = w.blades[i]; if (!b) return s.hide(); const a = Math.atan2(b.vy, b.vx), k = Math.min(1, .35 + b.t / 7) * (b.air ? .92 : 1.06), tilt = b.air ? (b.n ? .62 : -.62) : .22, ca = Math.cos(a + tilt), sa = Math.sin(a + tilt), shake = .02 * Math.sin(clock * 60 + i);
      for (let n = 0; n < BN; n++) { const u = n / (BN - 1) * 2 - 1, th = u * 1.32, R = .80 + shake, fx = Math.cos(th) * R * .72 - .30, fy = Math.sin(th) * R, end = 1 - Math.abs(u) ** 3; for (let m = 0; m < BM; m++) { const v = m / (BM - 1), back = v * (.10 + .74 * end * Math.cos(th)), x = (fx - back) * k, y = fy * (1 - v * .10) * k; s.put(n, m, b.x + ca * x - sa * y, b.y + sa * x + ca * y, .15 + (b.air ? (b.n ? 1 : -1) * y * .45 : 0)); s.look(n, m, 1.5 - v * 1.9, (.45 + .55 * end) * (1 - v) ** 1.1, v > .3 && v < .7 ? .22 : 0); s.uv(n, m, -v * .8 + clock * .5, u * .8 + 1); } } s.done();
      light(b.x, b.y, .8, MINT, .55); const D = Math.sign(b.vx) || 1; for (let n = many(1.8, dt); n--;) { const y = rnd(-.7, .7) * k; gale(b.x - D * rnd(.2, .7) - sa * y, b.y + ca * y, rnd(-.1, .3), b.vx * 60 * rnd(.2, .55), b.vy * 60 * .4 + y * .8, 0, rnd(.045, .085), rnd(.16, .32), { alpha: .8 }); } if (b.y < 1.7 && many(.3, dt)) grit(b.x, 1, .5);
    });
  }

  // ---------- the gust: twisting horns of wind ----------
  const GN = 34, GM = 25, gusts = many2(2, () => ({ t: 9, x: 0, y: 0, s: 1, pts: many2(GN, V), horns: [0, 1].map(i => new Skin(scene, GN, GM, windSkin({ scale: [.45, 1.6], speed: 2.6, thick: i ? .85 : .65, stripes: i ? 2 : 3, spin: i ? 5 : 3.4, wind: i ? 2.4 : 1.8 }), { round: true, order: 5 + i })) })); let gn = 0;
  function gust(x, y, s) {
    const g = gusts[gn = 1 - gn]; Object.assign(g, { t: 0, x, y, s }); const dir = s > 0 ? 0 : Math.PI;
    for (let i = Math.round(80 * flow.amount); i--;) { const a = rnd(-1, 1), v = rnd(7, 19); gale(x + s * rnd(.2, 1), y + 1.1 + a * .35, rnd(-.5, .6), s * v, a * v * .13 + rnd(-.3, .6), rnd(-1, 1) * v * .06, rnd(.06, .17), rnd(.25, .6), { drag: 2.2, stretch: .24 }); } for (let i = 5; i--;) grit(x + s * (1 + i * .75), 4, .7); whoosh(x + s * .6, y + 1.2, 16, 5, { size: .8 });
    for (let i = 7; i--;) add(MIST, x + s * rnd(.6, 2.4), y + rnd(.5, 1.7), rnd(-.4, .4), s * rnd(3, 8), rnd(-.3, .5), 0, rnd(.3, .6), rnd(.4, .7), { drag: 2, grow: 2.4, alpha: .35 });
  }
  function drawGusts(dt) {
    for (const g of gusts) {
      if (g.t > .62) { g.horns.forEach(h => h.hide()); continue; } g.t += dt; const L = 3.7 * out3(g.t / .24), gone = ease((g.t - .20) / .42), y0 = g.y + 1.15;
      g.horns.forEach((h, i) => { const sm = i ? .58 : 1; g.pts.forEach((p, n) => { const u = n / (GN - 1), v = lerp(gone * .75, 1, u); p.set(g.x + g.s * (.35 + v * L), y0 + Math.sin(v * 5 - g.t * 16) * .10 * v, Math.cos(v * 5 - g.t * 16) * .08 * v); }); tube(h, g.pts, (u, a) => sm * (.12 + .98 * (lerp(gone * .75, 1, u)) ** 1.15) * (1 + .07 * Math.sin(a * 3 + u * 9 - g.t * 30)) * (1 + gone * .35), u => .15 + .55 * (1 - u), u => (1 - gone) * Math.min(1, u * 9) * (1 - ease((u - .72) / .28)), 2.2, 0); });
      light(g.x + g.s * 1.8, y0, 1, MINT, 1.6 * (1 - gone)); shine(g.x + g.s * 1.8, 2.8, MINT, .16 * (1 - gone));
    }
  }

  // ---------- coils: wind that winds up around something ----------
  const CN = 56, coils = many2(6, () => ({ t: 9, len: 1, pts: many2(CN, V), s: [0, 1].map(() => new Skin(scene, CN, 7, windSkin({ scale: [1.4, .5], speed: 2.2, thick: 1 }), { round: true, order: 6 })) })); let cn = 0;
  /** r: how wide, h: how tall, up: how far it climbs while it fades, len: how long it lasts (seconds) */
  function coil(x, y, r = .8, h = 1.9, o = {}) { Object.assign(coils[cn = (cn + 1) % coils.length], { t: 0, x, y, r, h, up: o.up ?? .5, len: o.len ?? .5, open: o.open ?? .5, turns: o.turns ?? 1.6, thick: o.thick ?? 1 }); }
  function bend(q, k, x, y, r, h, turns, a0, thick, al) { q.s.forEach((s, c) => { q.pts.forEach((p, n) => { const u = n / (CN - 1), a = a0 + u * turns * TAU + c * Math.PI, R = r * (.75 + .5 * u) * (1 + .06 * Math.sin(u * 11 + clock * 9)); p.set(x + Math.cos(a) * R, y + u * h, Math.sin(a) * R * .8); }); tube(s, q.pts, u => thick * .085 * Math.sin(Math.min(1, u * 1.02) * 3.1) ** .7 + .001, () => .45, u => al * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5), 3, 0); }); }
  function drawCoils(dt) { for (const q of coils) { if (q.t >= q.len) { q.s.forEach(s => s.hide()); continue; } q.t += dt; const k = Math.min(1, q.t / q.len); bend(q, k, q.x, q.y + q.up * out3(k), q.r * (1 + q.open * out3(k)), q.h, q.turns, -clock * 16, q.thick * (1 - k * .5), (1 - k) ** 1.3); } }

  // ---------- streaks: he passes as wind ----------
  const SN = 30, streaks = many2(9, () => ({ t: 9, go: .07, len: .3, pts: many2(SN, V), s: new Skin(scene, SN, 9, windSkin({ scale: [.22, 1.7], speed: 5, thick: .8 }), { round: true, order: 7 }), A: V(), B: V(), M: V(), wide: 1 })); let sn = 0;
  /** From one place to another, over a hump. go: how long the head takes, len: how long it hangs in the air after. */
  function streak(x0, y0, x1, y1, o = {}) { const q = streaks[sn = (sn + 1) % streaks.length]; q.t = 0; q.go = o.go ?? .07; q.len = o.len ?? .3; q.wide = o.wide ?? 1; q.A.set(x0, y0, o.z0 ?? 0); q.B.set(x1, y1, o.z1 ?? 0); q.M.lerpVectors(q.A, q.B, .5); q.M.y += o.hump ?? 0; q.M.z += o.bow ?? 0; const d = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); for (let n = Math.round((o.n ?? 16) * flow.amount); n--;) { const u = Math.random(); gale(lerp(x0, x1, u), lerp(y0, y1, u) + (o.hump ?? 0) * 2 * u * (1 - u) + rnd(-.25, .25) * q.wide, rnd(-.3, .4), Math.cos(d) * l * rnd(1, 3.2), Math.sin(d) * l * rnd(1, 3.2), 0, rnd(.04, .10) * q.wide, rnd(.2, .45), { drag: 4 }); } }
  function drawStreaks(dt) {
    for (const q of streaks) {
      if (q.t >= q.go + q.len) { q.s.hide(); continue; } q.t += dt; const head = clamp(q.t / q.go, .05, 1), k = clamp((q.t - q.go) / q.len, 0, 1), tail = ease(k * 1.1) * .85;
      q.pts.forEach((p, n) => { const u = lerp(tail, head, n / (SN - 1)), v = 1 - u; p.set(v * v * q.A.x + 2 * u * v * q.M.x + u * u * q.B.x, v * v * q.A.y + 2 * u * v * q.M.y + u * u * q.B.y + Math.sin(u * 14 - clock * 30) * .035 * q.wide, v * v * q.A.z + 2 * u * v * q.M.z + u * u * q.B.z); });
      tube(q.s, q.pts, (u, a) => q.wide * .24 * u ** .7 * Math.sin(Math.min(1, u * .98 + .01) * 3.14) ** .6 * (1 - k * .6) * (1 + .25 * Math.sin(a * 2 + u * 10)) + .002, u => .5 * (1 - k) * u * u, u => (1 - k) ** 1.2 * Math.min(1, u * 4), 2.4, .5);
    }
  }
  /** He steps out of the wind behind them. */
  function blink(x0, y0, x1, y1) { const s = Math.sign(x1 - x0) || 1; streak(x0, y0 + 1.1, x1, y1 + 1.1, { hump: .9, bow: -1.1, len: .34, wide: 1.5, n: 22 }); streak(x0, y0 + .6, x1, y1 + .7, { hump: .3, bow: .9, len: .28, wide: .8, n: 10 }); whoosh(x0, y0 + 1.1, 20, 4.5, { tall: .8 }); coil(x1, y1 + .05, .85, 1.9, { len: .36, open: .5, up: .1 }); whoosh(x1, y1 + 1.1, 16, 5, { tall: .8, dir: s > 0 ? 0 : Math.PI, spread: 1 }); grit(x0, 4, .6); grit(x1, 5, .6); }

  // ---------- the tornado ----------
  const TN = 46, TM = 37, storms = many2(2, () => ({ q: null, x: 0, k: 0, t: 0, walls: [0, 1].map(i => new Skin(scene, TN, TM, windSkin({ scale: [.8, 2], speed: .8, thick: i ? 1.35 : 1.0, stripes: i ? 2 : 3, spin: i ? 3.1 : 2.1, wind: i ? 3.4 : 2.6 }), { round: true, order: i ? 4 : 5 })), bands: many2(4, () => ({ s: new Skin(scene, CN, 7, windSkin({ scale: [2, .5], speed: 2.4, thick: 1 }), { round: true, order: 6 }), pts: many2(CN, V) })), ring: circle() }));
  const DEB = 30, stones = new THREE.InstancedMesh(ASSETS.geos.rub0, rockMaterial({ ...dirt, a: 0x8b7a68 }, 'A'), DEB * 2), O = new THREE.Object3D(), bits = many2(DEB, () => ({ a: rnd(0, TAU), y: rnd(0, 1), s: rnd(.25, .95), r: rnd(.75, 1.3), v: rnd(.7, 1.3) })); stones.frustumCulled = false; stones.castShadow = true; scene.add(stones);
  const flare = y => .26 + .62 * y + 1.15 * y ** 2.4;                                             // the shape of the funnel, 0 = floor, 1 = top
  function drawStorms(w, dt) {
    let count = 0; storms.forEach((o, i) => {
      const q = w.twisters[i]; if (q && q.up) { if (o.q !== q) { o.q = q; o.x = q.x; o.k = 0; } o.x += (q.x - o.x) * Math.min(1, dt * 12); o.k += (q.k - o.k) * Math.min(1, dt * 14); } else { o.k *= Math.exp(-7 * dt); if (!q) o.q = null; }
      o.ring.g.visible = !!q && !q.up; if (o.ring.g.visible) { const T = ABILITIES.tornado, p = clamp(q.t / (T.at - T.mark), 0, 1), beat = .5 + .5 * Math.sin(q.t * (.2 + p * .4)), r = 1.25; o.ring.g.position.set(q.x, .02, 0); o.ring.g.scale.set(r, 1, r * .85); o.ring.fill.scale.setScalar(Math.max(.01, p)); o.ring.rim.material.opacity = .65 + .35 * beat; o.ring.fill.material.opacity = .22 + .22 * p; for (let n = many(1 + 4 * p, dt); n--;) { const a = rnd(0, TAU), d = r * rnd(.8, 1.7), v = 2 + 5 * p; gale(q.x + Math.cos(a) * d, rnd(.05, .3 + p), Math.sin(a) * d * .8, -Math.sin(a) * v - Math.cos(a) * 2, rnd(.1, 1.4 * p + .2), Math.cos(a) * v, rnd(.04, .09), rnd(.25, .5), { drag: .6 }); } if (many(.3 * p, dt)) grit(q.x, 1, .9); }
      if (o.k < .02) { o.walls.forEach(s => s.hide()); o.bands.forEach(b => b.s.hide()); return; }
      const k = o.k, held = q?.hold ? 1 : 0; o.t += dt * (1 + held * .5); const t = o.t, H0 = 5.4 * (.35 + .65 * k), W = k * (1 + .12 * held), sx = y => (.34 * Math.sin(t * 2.3 + y * 2.6) + .12 * Math.sin(t * 5.1 + y * 6)) * y, sz = y => .26 * Math.cos(t * 1.9 + y * 3) * y;
      o.walls.forEach((s, c) => { const sm = c ? .60 : 1; for (let n = 0; n < TN; n++) { const y = n / (TN - 1), R = flare(y) * W * sm; for (let m = 0; m < TM; m++) { const a = m % (TM - 1) / (TM - 1) * TAU, r = R * (1 + .07 * Math.sin(a * 2 + y * 13 - t * 11) + .05 * Math.sin(a * 5 - y * 20 + t * 17)); s.put(n, m, o.x + sx(y) + Math.cos(a) * r, .03 + y * H0, sz(y) + Math.sin(a) * r * .85); s.look(n, m, .16 + .34 * Math.max(0, .22 - y) * 4 + (c ? .30 : 0), k * (1 - ease((y - .74) / .26)) * Math.min(1, .35 + y * 6), c ? .25 : 0); s.uv(n, m, y * 1.5, m / (TM - 1)); } } s.done(); });
      o.bands.forEach((b, c) => { b.pts.forEach((p, n) => { const u = n / (CN - 1), y = (u * .92 + .02), a = -(u * 9 - t * 9.5 * (c % 2 ? 1.25 : 1) + c * 1.571), r = flare(y) * W * (1.10 + .12 * Math.sin(u * 7 + t * 4 + c)); p.set(o.x + sx(y) + Math.cos(a) * r, .06 + y * H0, sz(y) + Math.sin(a) * r * .85); }); tube(b.s, b.pts, u => W * (.055 + .055 * u) * (1 + .4 * Math.sin(u * 19 - t * 14)) * Math.sin(Math.min(1, u * 1.01) * 3.12) ** .5 + .001, u => .45, u => k * .95 * (1 - ease((u - .7) / .3)), 4, 0); });
      for (const b of bits) { if (count >= DEB * 2) break; b.y += dt * .30 * b.v; if (b.y > 1) { b.y = 0; b.a = rnd(0, TAU); } b.a -= dt * 7.5 * b.v / (.6 + b.y); const r = flare(b.y) * W * b.r + .12; O.position.set(o.x + sx(b.y) + Math.cos(b.a) * r, .06 + b.y * H0 * .92, sz(b.y) + Math.sin(b.a) * r * .85); O.rotation.set(b.a * 2.1, b.a * 3.3, t * 4); O.scale.setScalar(b.s * k * Math.min(1, b.y * 9) * Math.min(1, (1 - b.y) * 5)); O.updateMatrix(); stones.setMatrixAt(count++, O.matrix); }
      for (let n = many(4.2 * k, dt); n--;) { const a = rnd(0, TAU), y = Math.random() ** 1.5, r = flare(y) * W * rnd(1, 1.5), v = rnd(5, 9); gale(o.x + sx(y) + Math.cos(a) * r, y * H0, Math.sin(a) * r * .85, Math.sin(a) * v, rnd(.3, 2.6), -Math.cos(a) * v, rnd(.05, .13), rnd(.2, .42), { drag: .5 }); }
      for (let n = many(2.0 * k, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.6, 3.2); gale(o.x + Math.cos(a) * d, rnd(.05, .5), Math.sin(a) * d * .7, -Math.cos(a) * d * 2.2 + Math.sin(a) * 3, rnd(.1, .6), -Math.sin(a) * d * 1.6, rnd(.04, .08), rnd(.3, .45), { drag: .2 }); } if (many(1.1 * k, dt)) grit(o.x, 1, 1.1);
      light(o.x, 1.8, 1.3, MINT, 1.0 * k); shine(o.x, 3.0, MINT, .12 * k);
    }); stones.count = count; stones.visible = count > 0; stones.instanceMatrix.needsUpdate = true;
  }

  // ---------- Skybreaker ----------
  const wraps = many2(2, () => ({ k: 0, q: { pts: many2(CN, V), s: [0, 1].map(() => new Skin(scene, CN, 7, windSkin({ scale: [1.4, .5], speed: 2.4, thick: 1 }), { round: true, order: 6 })) }, horn: new Skin(scene, 30, 21, windSkin({ scale: [1.6, 1], speed: 2.6, thick: .9, stripes: 3, spin: 4, wind: 1.6 }), { round: true, order: 6 }), hp: many2(30, V) }));
  function drawSky(i, w, dt, body) {
    const o = wraps[i], f = w.f[i], U = ULTS.skybreaker, on = f.state === 'ult' && f.r.ult === 'skybreaker', t = on ? f.t : 0, gather = on && t < U.go, above = on && f.swept === 'hit' && t >= U.hang && t < U.fall + 2, drop = on && f.swept === 'hit' && t >= U.fall - 1 && t < U.land; o.k += ((gather || above ? 1 : 0) - o.k) * Math.min(1, dt * (gather || above ? 9 : 16));
    if (o.k > .03) { const p = gather ? t / U.go : 1, x = f.x, y = f.y + (above ? -.1 : 0); bend(o.q, 0, x, y + .05, lerp(1.7, .75, ease(p)), 2.1, 2.2, -clock * (9 + 12 * p), 1.15, o.k); light(x, y + 1, 1, MINT, 1.4 * o.k); shine(x, 2.6, MINT, .16 * o.k / (1 + y));
      for (let n = many(3.6 * o.k, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.3, 2.6), v = rnd(4, 8); gale(x + Math.cos(a) * d, y + rnd(.1, 2), Math.sin(a) * d * .6, -Math.cos(a) * v + Math.sin(a) * v * .8, rnd(-.3, 1.2), 0, rnd(.05, .10), rnd(.18, .34), { drag: .3 }); } if (gather && many(.5, dt)) grit(x, 1, .9); } else o.q.s.forEach(s => s.hide());
    if (drop) { const e = clamp((t - U.fall) / (U.land - U.fall), 0, 1), x = f.x + f.face * .15, y0 = f.y - .7, L = 1.2 + 4.2 * e; o.hp.forEach((p, n) => { const u = n / 29; p.set(x + Math.sin(u * 7 - clock * 24) * .10 * u, y0 + u * L, 0); }); tube(o.horn, o.hp, (u, a) => (.25 + 1.0 * u ** .6) * (1 + .08 * Math.sin(a * 3 + u * 12)), u => .7 * (1 - u), u => (1 - u) ** 1.1, 2.2, 0); light(x, y0 + .6, 1.2, MINT, 2); for (let n = many(7, dt); n--;) gale(x + rnd(-.9, .9), y0 + rnd(0, 3), rnd(-.4, .6), 0, -rnd(9, 20), 0, rnd(.05, .12), rnd(.12, .25), { drag: 0 }); } else o.horn.hide();
  }
  /** The first rush, all along the floor. */
  function rush(x0, y0, x1) { streak(x0, y0 + 1.0, x1, 1.0, { go: .17, len: .42, wide: 2.0, n: 34 }); streak(x0, y0 + .5, x1, .45, { go: .17, len: .34, wide: 1, bow: .8, n: 12 }); streak(x0, y0 + 1.6, x1, 1.6, { go: .17, len: .34, wide: .9, bow: -.8, n: 12 }); whoosh(x0, y0 + 1, 30, 6, { tall: .9 }); for (let i = 7; i--;) grit(lerp(x0, x1, i / 6), 2, .6); }
  /** One cut through them, from side to side. */
  function cut(x, y, a) { const c = Math.cos(a) * 2.7, s = Math.sin(a) * 1.9, z = rnd(-1.3, 1.3); streak(x + c, y + s, x - c, y - s, { go: .06, len: .30, wide: 1.25, z0: z, z1: -z, n: 14 }); whoosh(x, y, 12, 8, { dir: Math.atan2(-s, -c), spread: .5 }); }
  /** They hit the floor. */
  function skyfall(x) { for (const s of [1, -1]) { for (let i = Math.round(44 * flow.amount); i--;) { const v = rnd(5, 17); gale(x + s * rnd(.1, .8), rnd(.05, .5), rnd(-1.4, 1.6), s * v, rnd(0, 1.6), rnd(-2, 2), rnd(.07, .17), rnd(.3, .7), { drag: 2.4, stretch: .26 }); } } whoosh(x, .8, 40, 9, { dir: 1.57, spread: 1.1, wide: .8, size: 1.3 }); coil(x, .02, 1.1, 1.5, { len: .7, open: 1.7, up: .4, thick: 2, turns: 1.3 }); coil(x, .02, .7, 3.2, { len: .6, open: .7, up: 1.2, thick: 1.6, turns: 2.4 }); grit(x, 26, 1.6); for (let i = 10; i--;) add(MIST, x + rnd(-1.8, 1.8), rnd(.1, .9), rnd(-.8, .8), rnd(-3, 3), rnd(.4, 1.8), 0, rnd(.5, .9), rnd(.6, 1.1), { drag: 1.6, grow: 2.2, alpha: .4 }); }

  /** One picture of the wind in the world. */
  function draw(w, dt, hands, body) {
    clock += dt; w.f.forEach((f, i) => { const c = f.state === 'ability' ? f.ab : '', A = ABILITIES[c]; if ((c === 'blade' || c === 'gust') && f.t < (f.air ? 17 : A.at)) { hands(i, H, 'N'); for (let n = many(c === 'gust' ? 3 : 1.6, dt); n--;) { const a = rnd(0, TAU), d = rnd(.4, .9), v = rnd(3, 6); gale(H.x + Math.cos(a) * d, H.y + Math.sin(a) * d, H.z + rnd(-.1, .2), -Math.cos(a) * v - Math.sin(a) * v * .6, -Math.sin(a) * v + Math.cos(a) * v * .6, 0, rnd(.035, .07), rnd(.12, .2), { drag: 0 }); } light(H.x, H.y, .6, MINT, .7); }
      if (c === 'blink' && f.t >= A.hit - 2 && f.t < A.hit + 5) { hands(i, H, 'N'); for (let n = many(3, dt); n--;) gale(H.x + rnd(-.15, .15), H.y - rnd(0, .8), H.z + rnd(-.1, .2), f.face * rnd(0, 1.5), rnd(6, 11), 0, rnd(.06, .12), rnd(.15, .28), { drag: 1 }); }
      if (c === 'tornado' && f.t < A.at) { const p = f.t / A.at; for (let n = many(1 + 2 * p, dt); n--;) { const a = rnd(0, TAU), d = rnd(.7, 1.3), v = 3 + 4 * p; gale(f.x + Math.cos(a) * d, f.y + rnd(.2, 2.2), Math.sin(a) * d * .8, Math.sin(a) * v, rnd(.2, 1.4), -Math.cos(a) * v, rnd(.04, .09), rnd(.2, .4), { drag: .4 }); } light(f.x, f.y + 1.2, 1, MINT, .8 * p); } });
    drawBlades(w, dt); drawGusts(dt); drawCoils(dt); drawStreaks(dt); drawStorms(w, dt); drawSky(0, w, dt, body); drawSky(1, w, dt, body);
  }
  function reset() { for (const q of [...gusts, ...coils, ...streaks]) q.t = 99; storms.forEach(o => { o.k = 0; o.q = null; }); wraps.forEach(o => { o.k = 0; }); }
  return { draw, reset, whoosh, gust, coil, blink, rush, cut, skyfall, grit };
}
