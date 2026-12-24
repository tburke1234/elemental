// The Water powers: smooth water that runs, curls, wraps around people and falls apart into drops. Rules in sim.js, numbers in data.js.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { ground } from './stage.js';
import { DROP, SHEET, MIST, AIR } from './flow.js';
import { Skin, tube, waterSkin, bubbleSkin } from './surface.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, two = f => [0, 1].map(f), BLUE = '#3fb4ff';
/** Slow, smooth, never repeating: what makes water look alive. */
const sway = (a, b, t) => Math.sin(a * 1.7 + b * 2.3 + t) * .5 + Math.sin(a * 3.1 - b * 1.9 + t * 1.7 + 1) * .3 + Math.sin(a * 6.3 + b * 4.1 - t * 2.3 + 2) * .2;

// the outline of the wave from behind, over the top, along the lip and down the hollow face (x forward, y up): first as a swell, then breaking
const SWELL = [[-1.9, 0], [-1.45, .14], [-1.0, .36], [-.55, .64], [-.10, .86], [.25, .92], [.55, .82], [.78, .66], [.94, .5], [1.02, .42], [1.08, .34], [1.14, .26], [1.20, .18], [1.27, .10], [1.36, .04], [1.5, 0]];
const BREAK = [[-2.35, 0], [-1.75, .34], [-1.2, 1.0], [-.7, 1.88], [-.18, 2.62], [.38, 3.04], [.95, 3.02], [1.36, 2.68], [1.50, 2.22], [1.22, 2.42], [.86, 2.36], [.56, 1.98], [.42, 1.42], [.50, .82], [.86, .32], [1.6, 0]];
const spline = (L, u, k) => { const s = u * (L.length - 1), i = Math.min(L.length - 2, s | 0), f = s - i, g = n => L[clamp(n, 0, L.length - 1)][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };

export function makeWater(scene, flow) {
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

  // ---------- the wave ----------
  const WU = 62, WZ = 25, seaM = () => waterSkin({ scale: [1.5, 1], speed: .5, bump: .85, foam: -.05, clear: .16, rise: 3.1 }), waves = two(() => ({ s: new Skin(scene, WU, WZ, seaM(), { order: 3 }), k: 0, x: 0, dir: 1, id: null, fall: 0, out: 0 })); waves.forEach(q => { q.s.mesh.castShadow = true; });
  function drawWave(i, w, dt) {
    const q = waves[i], v = w.waves.find(v => v.by === i), A = ABILITIES.tsunami, live = v ? 1 : 0;
    if (v) { if (q.id !== v) { q.id = v; q.k = 0; q.out = 0; q.fall = 0; } q.x = v.x; q.dir = v.dir; q.go = v.go; const goal = v.go ? 1 : .04 + .40 * ease(v.t / (A.at - A.swell)); q.k += (goal - q.k) * Math.min(1, dt * (v.go ? 9 : 7)); }
    else if (q.k > .01) { q.id = null; q.out = Math.min(1, q.out + dt * 1.6); if (Math.abs(q.x) > RULES.edge - .9) { q.x += q.dir * 5.5 * dt; q.fall += dt; } else q.x += q.dir * 1.2 * dt * (q.go ? 1 : 0); if (q.out >= 1) q.k = 0; } if (q.k <= .01) { q.s.hide(); q.k = 0; return; }
    const t = clock, k = q.k, gone = ease(q.out), h = lerp(.25 + .75 * Math.min(1, k * 1.9), .12, gone), bend = ease((k - .30) / .6), d = q.dir, base = ground(q.x) * .6 - 9 * q.fall * q.fall;
    for (let n = 0; n < WU; n++) {
      const u = n / (WU - 1), sx = lerp(spline(SWELL, u, 0), spline(BREAK, u, 0), bend) * (1 + gone * .5), sy = lerp(spline(SWELL, u, 1), spline(BREAK, u, 1), bend) * h, lip = Math.exp(-(((u - .52) / .075) ** 2)), foot = Math.exp(-(((u - .97) / .05) ** 2));
      for (let m = 0; m < WZ; m++) {
        const c = m / (WZ - 1) * 2 - 1, z = c * 2.42 - .10, side = Math.pow(Math.max(0, 1 - Math.abs(c) ** 5), .55), lump = sway(z * 1.1, u * 4, t * 2.2), hi = side * (1 + .07 * sway(z * 1.4, 1, t * 1.6)), droop = lip * bend * (.10 + .16 * sway(z * 2.6, 2, t * 3.4));
        q.s.put(n, m, q.x + d * (sx * (.72 + .28 * side) - .35 * c * c * bend + lump * .07 + lip * bend * .10 * sway(z * 3.3, 5, t * 4)), Math.max(.004, sy * hi - droop + lump * .05 * Math.min(1, sy)) + base, z + .06 * sway(sx * 2, z, t * 2));
        q.s.look(n, m, lip * bend * 1.15 + foot * (.55 + .4 * bend) + (u < .10 ? .25 : 0) + (1 - bend) * .5 * Math.exp(-(((u - .42) / .14) ** 2)) + .10 * lump + gone * .5, (u < .06 ? u / .06 : u > .985 ? (1 - u) / .015 : 1) * (1 - gone * gone) * (.35 + .65 * Math.min(1, side * 1.6)));
        q.s.uv(n, m, -u * 1.6, c * .9 + u * .12);
      }
    } q.s.done(); light(q.x + d * 1.4, 1.3, .8, BLUE, .8 * k * (1 - gone)); shine(q.x + d * .6, 3, BLUE, .2 * k * (1 - gone));
    if (live) {
      const top = 3.0 * h; for (let n = many(q.go ? 4.5 : 1.0, dt); n--;) add(DROP, q.x + d * rnd(.7, 1.45) * (.4 + .6 * bend), (q.go ? rnd(.72, 1) : rnd(.6, .9)) * top * (.35 + .65 * bend), rnd(-2.1, 2.2), d * rnd(1.5, 7) * (q.go ? 1 : .3), rnd(-.5, 3), rnd(-.6, .8), rnd(.016, .05), rnd(.4, .9), { g: 12, stretch: .13, floor: 1 });
      if (q.go) {
        for (let n = many(1.5, dt); n--;) add(SHEET, q.x + d * rnd(1.0, 1.45), top * rnd(.72, .95), rnd(-1.9, 2.1), d * rnd(5, 8), rnd(-2.5, 1.2), 0, rnd(.12, .22), rnd(.22, .4), { g: 10, stretch: .08, grow: 1.9, drag: .8 });      // torn off the lip
        for (let n = many(1.2, dt); n--;) add(SHEET, q.x + d * rnd(1.1, 1.8), rnd(.05, .4), rnd(-1.9, 2.2), d * rnd(5, 9), rnd(.4, 2.6), 0, rnd(.12, .24), rnd(.25, .45), { g: 8, stretch: .06, grow: 2, drag: 1.4 });           // white water in front
        for (let n = many(1.5, dt); n--;) add(MIST, q.x + d * rnd(.8, 1.9), rnd(.05, .9), rnd(-1.2, 1.8), d * rnd(3, 6), rnd(.2, 1.4), 0, rnd(.4, .8), rnd(.35, .7), { grow: 2, drag: 1.5, alpha: .7 });
      } else if (many(.5, dt)) add(MIST, q.x + rnd(-1, 1), rnd(.1, .5), rnd(-1, 1.6), rnd(-.4, .4), rnd(.3, .9), 0, rnd(.4, .7), .8, { grow: 1.8, alpha: .3 });
    }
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
  function draw(w, dt, hands, body) { clock += dt; for (const i of [0, 1]) { drawJet(i, w, dt, hands); drawWhip(i, w, dt, hands, body); drawWave(i, w, dt); } drawBubbles(w, dt); drawPool(w, dt); }
  function reset() { jets.forEach(j => { j.tail = 1; }); whips.forEach(q => { q.k = 0; q.id = null; }); waves.forEach(q => { q.k = 0; q.id = null; }); mem.r = mem.up = 0; }
  return { draw, reset };
}
