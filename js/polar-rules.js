// The rules of Magnet: junk that circles around him, a magnet that pulls and then pushes, a hand that lifts them without touching them, a ball on a chain, and a planet. No graphics in here.
// Everything lives in lists on the world, as plain numbers: halos (the rings of junk), junk (pieces in flight), minds (who he is holding up), wrecks (the balls), and planet (one at a time).
// On a fighter: flip = how much longer he can turn the magnet round, grip 8 = held in the air by nothing, 9 = floating, 10 = pressed to the floor.
import * as Exact from './exact.js';
import { ABILITIES, CHAIN, ULTS } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, sign = x => x >= 0 ? 1 : -1;
/** Where the wrecking ball hangs, t steps after he called it: its middle, and how far the chain leans. */
export function wreckAt(q, t = q.t) {
  const A = ABILITIES.wreckball, s = t - A.drop, all = A.pass * A.passes, k = Math.max(0, Math.min(all, s)) / A.pass, th = -q.dir * A.lean * Exact.cos(Math.PI * k), late = Math.max(0, s - all) / A.away, up = (1 - ease(t / A.drop)) * 7.5 + 9 * late * late;
  return { th, x: q.x + A.len * Exact.sin(th), y: A.high - A.len * Exact.cos(th) + up, top: A.high + up };
}

export function polarRules({ strike, hurt, set, emit, other, over, footing, clamp, armored, EDGE, G, FLOORED }) {
  const slot = (f, id) => f.r.abilities.indexOf(id), loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  /** A knock that takes health and nothing else. */
  const graze = (w, by, d, n, ability, y = d.y + 1.2) => { if (!w.live || n < 1 || d.hp <= 0) return; if (!d.chain) by.combo = 0; d.chain += CHAIN.small; by.combo++; d.lastHit = w.frame; emit(w, 'hit', { x: d.x, y, dmg: n, i: d.i, by: by.i, kind: 'ability', ability, step: -1, small: true, combo: by.combo }); hurt(w, d, by, n, { ability }); };
  const halo = (w, f) => w.halos.find(q => q.by === f.i && !q.out);

  // ---------- Scrap Ring ----------
  /** Where a piece of the ring is. z: towards the camera. */
  const spot = (q, n, by) => { const A = ABILITIES.scrapring, a = q.a + n / A.n * 6.28319; return [by.x + A.r * Exact.cos(a), by.y + 1.05 + .18 * Exact.sin(q.t * .05 + n * 2), A.r * .62 * Exact.sin(a)]; };
  function circle(w, q) {
    const A = ABILITIES.scrapring, by = w.f[q.by], foe = other(w, by); q.t++; q.a += A.spin; if (q.cool > 0) q.cool--; if (q.out) return ++q.out < 24;
    const done = () => { q.out = 1; by.cds[slot(by, 'scrapring')] = A.cd; emit(w, 'polringoff', { i: q.by, x: by.x, y: by.y + 1 }); };
    if (q.t >= A.time && by.ab !== 'scrapshot' || !w.live || by.state === 'ko' || by.state === 'ult' || by.back > 90 || !q.list.some(Boolean)) { done(); return true; }
    if (q.t > 10 && !q.cool && by.ab !== 'scrapshot' && loose(foe) && foe.back <= 0 && Math.abs(foe.x - by.x) < A.reach && Math.abs(foe.y - by.y) < A.high) {
      const calm = foe.y < .15 && !FLOORED.has(foe.state) && foe.state !== 'hit' && foe.inv <= 0, s = sign(foe.x - by.x);
      if (calm) { q.cool = A.every; strike(w, by, foe, K('scrapring', { dmg: A.dmg, stun: A.stun, push: 0, small: true, away: s })); if (foe.state === 'hit') foe.vx = s * .05; } else if (foe.state === 'hit' || foe.juggle) { q.cool = A.every; graze(w, by, foe, A.dmg, 'scrapring'); }
    }
    return true;
  }
  function shootRing(w, f, foe, a) {
    const q = halo(w, f), t = f.t - a.at; if (f.t === 1) f.last = 0; if (f.air) f.float = 2; f.face = sign(foe.x - f.x); if (!q || t < 0 || t % a.every) return; const left = q.list.map((on, i) => on ? i : -1).filter(i => i >= 0); if (!left.length) return;
    let best = left[0], far = -9; for (const i of left) { const [x] = spot(q, i, f), d = (x - f.x) * f.face; if (d > far) { far = d; best = i; } } const [x, y, z] = spot(q, best, f), last = left.length === 1; q.list[best] = 0;
    const T = Math.max(8, Math.abs(foe.x - x) / a.v), ty = Math.max(.5, foe.y + 1.1 + foe.vy * T * .4); w.junk.push({ by: f.i, x, y, z, vx: clamp((foe.x + foe.vx * T * .6 - x) / T, -a.v, a.v), vy: clamp((ty - y) / T, -.2, .2), t: 0, k: best, last }); emit(w, 'polshot', { i: f.i, x, y, n: best, last });
    if (last) { q.out = 1; f.last = f.t; f.cds[slot(f, 'scrapring')] = ABILITIES.scrapring.cd; }
  }
  function fly(w, j) {
    const A = ABILITIES.scrapshot, by = w.f[j.by], foe = other(w, by); j.t++; if (Math.abs(j.vx) < .12) j.vx = by.face * A.v; const dx = foe.x - j.x; if (dx * j.vx > 0 && loose(foe)) j.vy += clamp((foe.y + 1.1 - j.y) * .010 - j.vy * .06, -.012, .012); j.x += j.vx; j.y += j.vy; j.z *= .86;
    if (Math.abs(dx) < .62 && j.y > foe.y - .1 && j.y < foe.y + 2.1 && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe)) {
      const dir = sign(j.vx), res = j.last ? strike(w, by, foe, K('scrapshot', { ...A.end, away: dir })) : foe.juggle ? (graze(w, by, foe, A.dmg, 'scrapshot'), foe.float = Math.max(foe.float, 9), 'hit') : strike(w, by, foe, K('scrapshot', { dmg: A.dmg, stun: A.stun, push: 0, small: true, away: dir })); if (res !== 'miss') { emit(w, 'poljunk', { x: j.x, y: j.y, k: j.k, dir }); return false; }
    }
    if (j.y < .16 && over(w, j.x, 0)) { emit(w, 'poljunk', { x: j.x, y: .16, k: j.k, dir: 0 }); return false; } return j.t < 70;
  }

  // ---------- Magnet Pull and Push ----------
  function pull(w, f, foe, a) {
    const A = f.air ? { ...a, ...a.air } : a, t = f.t; if (f.air) f.float = 2; if (t === 1) { f.path = null; f.swept = false; f.last = 0; emit(w, 'polarm', { i: f.i }); } if (t < A.at) { f.face = sign(foe.x - f.x); return; }
    if (t === A.at) { f.flip = a.flip; f.cds[slot(f, 'polarpull')] = a.wait; emit(w, 'polpull', { i: f.i, x: f.x, y: f.y + 1.2, dir: f.face }); }
    if (!f.path && !f.swept && t < A.at + a.open && (foe.x - f.x) * f.face > -.2 && Math.abs(foe.x - f.x) <= a.reach && Math.abs(foe.y - f.y) < a.high && loose(foe)) {
      const res = strike(w, f, foe, K('polarpull', { dmg: a.dmg, stun: a.stun, push: 0 })); if (res === 'hit' && !armored(foe) && foe.hp > 0) { f.path = { t, x: foe.x, y: foe.y }; f.swept = true; set(foe, 'hit'); foe.stun = a.stun; foe.hitStep = -1; foe.vx = foe.vy = 0; foe.inv = 0; foe.spin = false; foe.tow = true; } else if (res !== 'miss') f.swept = true;
    }
    const p = f.path; if (p && foe.tow && foe.state === 'hit' && t - p.t <= a.pull) { const k = (t - p.t) / a.pull, e = k * k * (3 - 2 * k), to = clamp(f.x + f.face * 1.4, .2 - EDGE, EDGE - .2), ty = f.air ? Math.max(0, f.y - .1) : 0; foe.x = p.x + (to - p.x) * e; foe.y = p.y + (ty - p.y) * e + a.lift * Exact.sin(k * Math.PI) * (k < 1); foe.vy = 0; if (k === 1) { foe.tow = false; if (f.air && foe.y > .3) { foe.float = 20; f.float = 18; } emit(w, 'polgot', { i: foe.i, x: foe.x, y: foe.y + 1.1 }); } }
    if (t > A.at + 7 && f.buf.a2 > 0) { f.buf.a2 = 0; foe.tow = false; f.ab = 'polarpush'; f.t = 0; f.path = null; emit(w, 'ability', { i: f.i, id: 'polarpush', air: f.air }); }
  }
  function push(w, f, foe, a) {
    const A = f.air ? { ...a, ...a.air } : a, t = f.t; if (f.air && t < A.at) f.float = 2; if (t < A.at) f.face = sign(foe.x - f.x); if (t !== A.at) return; f.flip = 0; f.cds[slot(f, 'polarpull')] = ABILITIES.polarpull.cd; emit(w, 'polpush', { i: f.i, x: f.x, y: f.y + 1.2, dir: f.face });
    if ((foe.x - f.x) * f.face > -.4 && Math.abs(foe.x - f.x) <= a.reach && Math.abs(foe.y - f.y) < a.high && loose(foe)) strike(w, f, foe, K('polarpush', { dmg: a.dmg, knock: a.knock, up: a.up, spin: true, away: f.face }));
    if (f.air) { f.float = 0; f.vy = a.hop; f.vx = -f.face * .05; }           // it throws him off as well: a jump
  }

  // ---------- Mind Grab ----------
  function reach(w, f, foe, a) {
    const t = f.t; if (f.air) f.float = 2; if (t === 1) { f.swept = false; f.last = 0; emit(w, 'polmind', { i: f.i }); } if (t < a.at) { f.face = sign(foe.x - f.x); return; }
    if (t === a.at) {
      emit(w, 'polreach', { i: f.i, x: f.x, y: f.y + 1.4, dir: f.face }); if (Math.abs(foe.x - f.x) > a.reach || Math.abs(foe.y - f.y) > a.high || !loose(foe)) return;
      const heavy = armored(foe), res = strike(w, f, foe, K('mindgrab', { dmg: a.dmg, knock: .01, up: .05 })); if (res === 'hit' && !heavy && foe.state === 'launch') { f.swept = 'hit'; foe.grip = 8; foe.spin = false; w.minds.push({ by: f.i, t: 0, n: 0, ph: 1, x: foe.x, x0: foe.x, y0: foe.y, s: 0, slam: 0, way: 0 }); emit(w, 'polheld', { i: foe.i, x: foe.x, y: foe.y + 1.1 }); w.stop = Math.max(w.stop, 7); }
      return;
    }
    const q = f.swept === 'hit' && w.minds.find(q => q.by === f.i && q.ph === 1); if (!q) { if (f.swept === 'hit') { f.swept = 'over'; f.last = t; } return; } f.face = Math.abs(foe.x - f.x) > .3 ? sign(foe.x - f.x) : f.face;
    if (!q.slam && q.n > a.soon && (f.buf.a3 > 0 || q.n >= a.time)) { q.slam = q.n; q.way = f.want || 0; f.buf.a3 = 0; q.sy = foe.y; emit(w, 'polswing', { i: f.i, x: foe.x, y: foe.y + 1, way: q.way }); }
  }
  function lift(w, q) {
    const A = ABILITIES.mindgrab, by = w.f[q.by], foe = other(w, by); q.t++; q.n++; if (q.ph === 2) return q.n < 22; const off = () => { q.ph = 2; q.n = 0; if (foe.grip === 8) foe.grip = 0; };
    if (foe.state !== 'launch') { off(); return true; } if (!w.live || by.state !== 'ability' || by.ab !== 'mindgrab') { off(); foe.vy = 0; foe.t = 0; emit(w, 'polletgo', { i: foe.i, x: foe.x, y: foe.y + 1 }); return true; }
    foe.vx = 0; foe.vy = G; foe.grip = 8; foe.t = Math.min(foe.t, 9); const v = A.v;
    if (!q.slam) {
      q.s += ((by.want || 0) * v - q.s) * .14; q.x = clamp(q.x + q.s, .5 - EDGE, EDGE - .5); foe.x += clamp(q.x - foe.x, -.3, .3); const k = ease(q.n / 20); foe.y = q.y0 + (A.lift + by.y * .6 - q.y0) * k + .10 * Exact.sin(q.n * .13) * k;
      if (A.squeeze.includes(q.n)) { const n = Math.min(A.crush, Math.ceil(foe.hp) - 1); emit(w, 'polsqueeze', { x: foe.x, y: foe.y + 1.1 }); if (n > 0) { graze(w, by, foe, n, 'mindgrab'); } } return true;
    }
    const m = q.n - q.slam;
    if (q.way) { foe.y += .02; foe.x = clamp(foe.x - q.way * .03, .3 - EDGE, EDGE - .3); if (m >= 6) { off(); emit(w, 'polthrow', { x: foe.x, y: foe.y + 1.1, way: q.way }); strike(w, by, foe, K('mindgrab', { ...A.throw, grab: true, spin: true, away: q.way })); } return true; }
    foe.y = Math.max(.04, q.sy * (1 - Exact.sq(m / A.fall)) + .25 * Exact.sin(Math.min(1, m / A.fall) * Math.PI)); if (m >= A.fall) { foe.y = .04; off(); emit(w, 'polslam', { x: foe.x, i: foe.i }); strike(w, by, foe, K('mindgrab', { ...A.slam, grab: true, juggle: true, away: sign(foe.x - by.x) })); w.stop = Math.max(w.stop, 9); } return true;
  }

  // ---------- Wrecking Ball ----------
  function swing(w, q) {
    const A = ABILITIES.wreckball, by = w.f[q.by], foe = other(w, by), s = ++q.t - A.drop, all = A.pass * A.passes; if (s >= all + A.away) return false; const p = wreckAt(q); q.y = p.y; q.bx = p.x; if (s < 0 || s >= all) { if (s === all) emit(w, 'polwreckoff', { x: p.x, y: p.y }); return true; }
    const n = Math.floor(s / A.pass), dir = n % 2 ? -q.dir : q.dir; if (s % A.pass === 0) emit(w, 'polswish', { x: p.x, y: p.y, n, dir }); if (q.hit === n || !w.live || !loose(foe) || foe.back > 0 || !(foe.inv <= 0 || foe.juggle && !foe.safe)) return true;
    const cy = clamp(p.y, foe.y + .25, foe.y + 1.65); if (Exact.hypot(foe.x - p.x, cy - p.y) > A.r + .22) return true; const res = strike(w, by, foe, K('wreckball', { dmg: A.dmg[n], knock: A.knock, up: A.up, spin: true, hard: false, away: dir })); if (res !== 'miss') { q.hit = n; emit(w, 'polbonk', { x: (foe.x + p.x) / 2, y: cy, dir, hit: res === 'hit' }); w.stop = Math.max(w.stop, res === 'hit' ? 12 : 5); }
    return true;
  }

  // ---------- Junk Planet ----------
  function planet(w, f) {
    const u = ULTS.junkplanet, t = f.t, foe = other(w, f); f.vx = f.vy = 0;
    if (t === 1) { if (w.planet && !w.planet.out) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; } w.planet = { by: f.i, t: 0, n: -1, half: false, heavy: false, out: 0, x: 0, x0: f.x, s: 1, y: 0, hold: 0 }; emit(w, 'polcall', { i: f.i, x: f.x }); }      // only one at a time
    const q = w.planet, up = ease((t - 6) / 26); if (q.n < u.land) f.y += (u.high * up + .08 * Exact.sin(t * .08) * up - f.y) * .2; f.inv = q.n < u.land ? 999 : 20;
    if (t < u.call) return; if (t === u.call) emit(w, 'polwave', { i: f.i, x: f.x, y: f.y + 1.2 });
    const over_ = () => { if (foe.grip >= 9 && foe.grip <= 10) { foe.grip = 0; foe.t = 0; foe.vy = 0; } f.inv = 0; set(f, 'idle'); f.jumps = 1; emit(w, 'poloff', { i: f.i }); };
    if (q.n < 0) {
      if (!w.live || t > u.call + 240) return over_(); if (foe.gone || ['ko', 'ult', 'held'].includes(foe.state) || foe.y < -.2 || foe.back > 60) return;
      q.n = 0; q.half = foe.state === 'guard'; q.heavy = foe.mech > 0; q.x = foe.x; q.y0 = foe.y; q.s = foe.x > f.x ? 1 : -1; emit(w, 'polcaught', { i: foe.i, x: foe.x, half: q.half }); if (!q.heavy) { foe.link = -1; foe.move = foe.ab = null; foe.path = null; foe.vx = 0; foe.hitStep = -1; set(foe, 'launch'); foe.inv = 999; foe.y = Math.max(foe.y, .02); foe.grip = 9; }
    }
    const n = ++q.n, KU = { kind: 'ability', ability: 'junkplanet', ult: true, step: -1, grab: true }, half = q.half ? u.blocked : 1, hold = g => { if (foe.state !== 'launch') { set(foe, 'launch'); foe.inv = 999; } foe.grip = g; foe.vx = 0; foe.vy = G; foe.t = Math.min(foe.t, 9); foe.spin = false; };
    if (n < u.land && (!w.live || foe.state === 'ko')) return over_();
    if (n < u.land) { const home = footing(w, clamp(q.x, -3.2, 3.2) - q.s * u.far, .6); f.x += clamp((home - f.x) * .06, -.09, .09); f.face = sign(q.x - f.x); }
    if (n < u.land) {
      const goal = clamp(q.x, -3.2, 3.2); q.x += clamp(goal - q.x, -.05, .05); const hit = u.things.indexOf(n);
      if (hit >= 0) { q.hold = n; q.side = hit % 2 ? -1 : 1; const d = Math.min(Math.round(u.thing * half), Math.ceil(foe.hp) - 1); emit(w, 'polthing', { x: foe.x, y: foe.y + 1.1, n: hit, side: q.side }); if (d > 0 && (!q.heavy || loose(foe))) strike(w, f, foe, { ...KU, dmg: d, knock: .01, up: .01, stun: 9 }); w.stop = Math.max(w.stop, 9); }
      if (n === u.down) { emit(w, 'poldown', { x: foe.x, i: foe.i }); if (!q.heavy) { const d = Math.min(Math.round(u.press * half), Math.ceil(foe.hp) - 1); if (d > 0) strike(w, f, foe, { ...KU, dmg: d, knock: .01, up: .01, stun: 9 }); } }
      if (!q.heavy) {
        const k = q.hold ? Exact.cube(Math.max(0, 1 - (n - q.hold) / 26)) : 0; hold(n < u.down ? 9 : 10); const y = n < u.down ? u.lift * ease(n / 34) * (n > u.down - 9 ? 1 - Exact.sq((n - u.down + 9) / 9) : 1) + .12 * Exact.sin(n * .09) : 0; foe.y = Math.max(.02, q.y0 * (1 - ease(n / 34)) + y + k * .35); foe.x = q.x + (q.side || 0) * k * 1.1;
      }
      return;
    }
    if (n === u.land) { emit(w, 'polland', { x: q.x, i: f.i }); foe.grip = 0; if (loose(foe)) strike(w, f, foe, { ...KU, ...u.last, dmg: Math.round(u.last.dmg * half), spin: true, away: Math.abs(q.x) > 1.2 ? -sign(q.x) : q.s }); w.stop = Math.max(w.stop, 20); return; }
    f.y = Math.max(0, f.y - .010 * Math.max(0, n - u.land - 10)); if (n >= u.total) { f.y = 0; f.jumps = 1; f.inv = 0; set(f, 'idle'); }
  }

  return {
    use(w, f, foe, a, id) {
      if (id === 'scrapshot') return shootRing(w, f, foe, a); if (id === 'polarpull') return pull(w, f, foe, a); if (id === 'polarpush') return push(w, f, foe, a); if (id === 'mindgrab') return reach(w, f, foe, a); const A = f.air && a.air ? a.air : a; if (f.air && a.air) f.float = 2; if (f.t !== A.at) return;
      if (id === 'scrapring') { w.halos = w.halos.filter(q => q.by !== f.i); w.halos.push({ by: f.i, t: 0, a: 0, cool: 0, out: 0, list: Array(a.n).fill(1) }); f.cds[slot(f, id)] = a.wait; emit(w, 'polring', { i: f.i, x: f.x, y: f.y + 1 }); }
      else if (id === 'wreckball') { w.wrecks = w.wrecks.filter(q => q.by !== f.i); w.wrecks.push({ by: f.i, dir: f.face, x: 0, t: 0, hit: -1, y: 9, bx: 0 }); emit(w, 'polwreck', { i: f.i, x: -f.face * 6 }); }
    },
    total(f, a, id) {
      if (id === 'scrapshot') return f.last ? f.last + a.after : 999; if (id === 'polarpull') return f.path ? f.path.t + a.pull + 3 : f.air ? a.air.total : a.total; if (id === 'mindgrab') return f.swept === 'hit' ? 999 : f.last ? f.last + a.after : a.total; return f.air && a.air ? a.air.total ?? a.total : a.total;
    },
    /** The ring is shot off with the button that made it, and the magnet that pulls also pushes. */
    which: (w, f, id) => id === 'scrapring' && halo(w, f) ? 'scrapshot' : id === 'polarpull' && f.flip > 0 ? 'polarpush' : id,
    ult: planet, spot,
    run(w) {
      for (const f of w.f) if (f.flip > 0 && !--f.flip && f.r.abilities.includes('polarpull')) f.cds[slot(f, 'polarpull')] = Math.max(0, ABILITIES.polarpull.cd - ABILITIES.polarpull.flip);
      w.halos = w.halos.filter(q => circle(w, q)); w.junk = w.junk.filter(j => fly(w, j)); w.minds = w.minds.filter(q => lift(w, q)); w.wrecks = w.wrecks.filter(q => swing(w, q));
      const q = w.planet; if (q) { q.t++; if (w.f[q.by].state !== 'ult' && ++q.out > ULTS.junkplanet.fade) w.planet = null; }
    },
  };
}
