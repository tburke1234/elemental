// The rules of Sand: two giant hands, a dive through the floor, a tornado that wobbles about, quicksand, and the sandworm. No graphics in here.
// Everything lives in lists on the world, as plain numbers: hands, moles (him under the floor), dusts (tornadoes), pits, worm.
import * as Exact from './exact.js';
import { ABILITIES, ULTS } from './data.js';

const PI = Math.PI;
/** Where the head of the worm is at step T of its life: in arcs over the floor, and below it in between. The body follows the same way, a little later. */
export function wormAt(q, T) {
  const D = ULTS.sandworm.deep, L = q.legs; if (!L.length) return [q.x, -D - 3];
  if (T < L[0].t) return [L[0].a, -D - (L[0].t - T) * .16];
  for (let n = 0; n < L.length; n++) {
    const l = L[n], k = (T - l.t) / l.n; if (k <= 1) return [k < .5 ? l.a + (l.m - l.a) * (1 - Exact.cos(PI * k)) : l.m + (l.b - l.m) * Exact.sin(PI * (k - .5)), -D + (l.h + D) * Exact.sin(PI * k)];
    const o = L[n + 1]; if (o && T < o.t) { const u = (T - l.t - l.n) / (o.t - l.t - l.n); return [l.b + (o.a - l.b) * u, -D - 1.3 * Exact.sin(PI * u)]; }
  }
  const l = L.at(-1); return [l.b, -D - (T - l.t - l.n) * .16];
}

export function sandRules({ strike, hurt, nick, launch, set, emit, other, over, footing, clamp, EDGE, G, FLOORED }) {
  const busy = (w, i, id) => w.f[i].state === 'ability' && w.f[i].ab === id, away = (x, foe) => x > 3.6 ? -1 : x < -3.6 ? 1 : foe.x >= x ? 1 : -1;
  // ---------- Sand Clap ----------
  function clap(w, f, foe, a) {
    if (f.t === a.mark) { w.hands.push({ by: f.i, x: footing(w, foe.x + clamp(foe.vx * 8, -.6, .6), .5), t: 0, up: 0, done: 0 }); emit(w, 'sandmark', { x: w.hands.at(-1).x, i: f.i }); }
    const q = w.hands.find(q => q.by === f.i && !q.done && !q.off); if (!q) return; if (f.t > a.mark && f.t < a.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -.1, .1), .5);
    if (f.t === a.lock) { q.up = 1; emit(w, 'handsup', { x: q.x, i: f.i }); }
    if (f.t !== a.at) return; q.done = 1; emit(w, 'clapped', { x: q.x, i: f.i }); w.stop = Math.max(w.stop, 3);
    if (Math.abs(foe.x - q.x) < a.r && foe.y < a.high && foe.y > -.4 && !foe.gone) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'sandclap', step: -1, knock: a.knock, up: a.up, juggle: true, chip: a.chip, guard: a.guard, away: away(q.x, foe) });
  }
  // ---------- Burrow ----------
  function dig(w, f, foe, a) {
    const at = f.dive ? a.air.at : a.at; if (f.t === 1) { f.dive = f.air; f.from = [f.x, f.y]; f.swept = false; }
    if (f.dive && f.t <= at) { const k = f.t / at; f.vx = f.vy = 0; f.x = f.from[0] + (footing(w, f.from[0], .4) - f.from[0]) * k; f.y = Math.max(.001, f.from[1] * (1 - k * k)); if (f.t === at) { f.y = 0; f.air = false; } }
    if (f.t === at) { w.moles.push({ by: f.i, x: footing(w, f.x + (f.dive ? 0 : f.face * .55), .3), dir: f.face, t: 0, ph: 0, n: 0, v: 0 }); f.gone = f.through = true; f.inv = 999; emit(w, 'digin', { i: f.i, x: w.moles.at(-1).x }); }
    const m = w.moles.find(m => m.by === f.i && m.ph < 3); if (!m) return; m.n++;
    if (m.ph === 0) {                              // on the way to them
      const to = footing(w, foe.x + clamp(foe.vx * 7, -.5, .5), .4), d = to - m.x; m.v = Math.min(a.v, m.v + .02); m.x += clamp(d, -m.v, m.v); if (Math.abs(d) > .1) m.dir = Math.sign(d); f.x = m.x; f.face = m.dir;
      if (Math.abs(to - m.x) < .25 && m.n > 8 || m.n > a.most) { m.ph = 1; m.n = 0; emit(w, 'swell', { i: f.i, x: m.x }); }
    } else if (m.ph === 1) { f.x = m.x; if (m.n >= a.swell) { m.ph = 2; m.n = 0; f.gone = false; f.air = true; f.y = .06; f.vy = a.hop; f.vx = 0; f.inv = 8; f.jumps = 1; f.airDash = false; f.last = f.t; f.face = foe.x >= f.x ? 1 : -1; emit(w, 'popout', { i: f.i, x: m.x }); } }
    else {
      if (!f.swept && m.n < 9 && Math.abs(foe.x - f.x) < a.r && foe.y < f.y + a.high && foe.y > f.y - 1.4 && !foe.gone) f.swept = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'tunnel', step: -1, knock: a.knock, up: a.up, juggle: true, chip: a.chip, guard: a.guard, away: f.face }) !== 'miss';
      if (f.swept && !f.chase && foe.juggle) f.chase = 40;       // and after them
      if (m.n > 13) { m.ph = 3; const { vx, vy } = f; set(f, 'idle'); f.ab = null; f.air = false; f.vx = vx; f.vy = vy; }
    }
  }
  // ---------- Sand Tornado ----------
  const whirl = (w, q) => {
    const T = ABILITIES.sandtwist, by = w.f[q.by], foe = other(w, by), end = T.life - 34, old = q.x; q.t++; if (!w.live && !q.hold) q.t = Math.max(q.t, end); q.k = Math.min(1, q.t / 26) * clamp((T.life - q.t) / 34, 0, 1);
    if (q.hold && foe.state !== 'launch') { q.hold = 0; q.done = true; q.t = Math.max(q.t, end); } const K = { kind: 'ability', ability: 'sandtwist', step: -1, spin: true };
    if (!q.hold) {                                 // it wanders towards them, past them, and back
      if ((q.b - foe.x) * q.dir > 1.7 || Math.abs(q.b) > EDGE - .5 && q.b * q.dir > 0) q.dir = -q.dir; if (!q.done) { q.b += q.dir * T.v; q.w++; } q.x = footing(w, q.b + T.sway * Exact.sin(q.w / T.beat * 2 * PI) * Math.min(1, q.w / 50), .3);
    }
    q.v = q.x - old;
    if (q.hold) {
      const h = q.hold++ / T.hold, a = q.hold * .3; q.t = Math.min(q.t, end - 1); foe.x += (footing(w, q.x + Exact.sin(a) * (.3 + .6 * h), .1) - foe.x) * .5; foe.y += (.3 + 2.3 * h - foe.y) * .25; foe.vx = 0; foe.vy = G;
      if (q.hold > T.hold) { q.hold = 0; q.done = true; q.t = end; strike(w, by, foe, { ...K, grab: true, dmg: T.fling, knock: .45, up: .13, juggle: true, away: away(q.x, by) }); emit(w, 'flung', { x: foe.x, y: foe.y + 1, sand: true }); }
      else if (q.hold % 19 === 0) strike(w, by, foe, { ...K, grab: true, dmg: T.spin, knock: .01, up: .01, small: true });
      return true;
    }
    if (!q.done && q.k > .6 && w.live && !foe.gone && !['held', 'ult', 'ko', 'bubble'].includes(foe.state)) {
      const d = foe.x - q.x, k = Math.abs(d); if (k < T.r && foe.y < 3.4 && foe.y > -.5) { const res = strike(w, by, foe, { ...K, dmg: T.dmg, knock: .01, up: .06, breaks: true, chip: .5, guard: 60 }); if (res === 'hit' && foe.state === 'launch') { q.hold = 1; emit(w, 'swept', { x: q.x, i: foe.i }); } else if (res !== 'miss') { q.done = true; q.t = Math.max(q.t, end); } }
      else if (k < T.grasp && over(w, foe.x) && foe.y > -.1 && foe.state !== 'frozen') foe.x -= Math.sign(d) * T.pull * (1 - k / T.grasp) * (foe.state === 'guard' ? .5 : 1);
    }
    return q.t < T.life;
  };
  // ---------- Quicksand ----------
  const drown = (w, q) => {
    const Q = ABILITIES.quicksand, by = w.f[q.by], foe = other(w, by), end = Q.open + Q.time; q.t++; if (!w.live && !q.got) q.t = Math.max(q.t, end); q.k = Math.min(1, q.t / Q.open) * clamp((end + 40 - q.t) / 40, 0, 1);
    if (q.got) {                                   // all the way in. It keeps them for a moment, and then it has had enough
      q.t = Math.min(q.t, end - 1); if (foe.state !== 'launch') { q.got = 0; foe.gone = false; return true; } foe.gone = true; foe.x += (q.x - foe.x) * .1; foe.y = .05; foe.vx = 0; foe.vy = G; foe.sunk = 0;
      if (++q.got > Q.spit) { q.got = 0; q.t = end; foe.gone = false; emit(w, 'spatout', { x: foe.x, i: foe.i }); strike(w, by, foe, { dmg: Q.gulp, kind: 'ability', ability: 'quicksand', step: -1, grab: true, knock: .4, up: Q.up, spin: true, juggle: true, away: away(q.x, by) }); } return true;
    }
    const on = q.t >= Q.open && q.t < end, d = q.x - foe.x; q.in = on && w.live && Math.abs(d) < Q.r && foe.y < .04 && foe.y > -.1 && !foe.gone && !['ko', 'held', 'ult', 'bubble', 'launch', 'frozen'].includes(foe.state) && !(foe.inv > 0 && !FLOORED.has(foe.state));
    if (!q.in) return q.t < end + 40; foe.sinks = 2; foe.sunk = Math.min(1, foe.sunk + Q.sink); if (Math.abs(d) > .2) foe.x += Math.sign(d) * Q.pull; if (++q.n % Q.every === 0) { foe.lastHit = w.frame; emit(w, 'grit', { i: foe.i, by: by.i, x: foe.x, y: .5 }); if (hurt(w, foe, by, Q.nip, { knock: .3 })) return true; }
    if (foe.sunk >= 1) { q.got = 1; foe.move = foe.ab = null; foe.link = -1; launch(foe, 0, 0, .01); foe.vx = 0; foe.y = .05; foe.gone = true; emit(w, 'swallowed', { x: foe.x, i: foe.i }); } return true;
  };
  // ---------- Sandworm ----------
  function call(w, f) {
    const u = ULTS.sandworm, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t < u.at) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .3); f.jumps = 1; f.airDash = false; }
    if (t === u.at) { f.y = 0; w.worm = { by: f.i, t: 0, x: footing(w, foe.x, .7), dir: 1, legs: [], got: 0, tries: 0, back: 0, last: 0, over: 0, high: true }; emit(w, 'wormcall', { i: f.i, x: f.x }); }
    const q = w.worm; if (t > u.at) { if (q && q.by === f.i && !q.over) f.face = foe.x >= f.x ? 1 : -1; else { if (f.path !== 'end') { f.path = 'end'; f.last = t; } if (t > f.last + 12) { f.path = null; f.inv = Math.min(f.inv, 6); set(f, 'idle'); } } } else f.path = null;
  }
  const worm = (w, q) => {
    const u = ULTS.sandworm, by = w.f[q.by], foe = other(w, by), K = { kind: 'ability', ability: 'sandworm', ult: true, step: -1, grab: true, spin: true }; q.t++;
    const arc = (n, a, t) => { const [far, h, len] = u.arcs[n]; if (Math.abs(a) > .6) q.dir = a > 0 ? -1 : 1; const b = clamp(a + q.dir * far, .7 - EDGE, EDGE - .7); q.legs.push({ a, m: (a + b) / 2, b, h, n: len, t }); q.high = true; };
    if (!q.legs.length) { if (q.t < u.lock) q.x = footing(w, q.x + clamp(foe.x + clamp(foe.vx * 8, -.5, .5) - q.x, -.13, .13), .7); if (q.t === u.lock) emit(w, 'wormlock', { x: q.x }); if (q.t === u.burst) arc(0, q.x, q.t); else return q; }
    if (q.back) {                                  // it missed: once more, with the same warning
      const m = q.t - q.back; if (m < u.again - u.warn) q.x = footing(w, q.x + clamp(foe.x + clamp(foe.vx * 8, -.5, .5) - q.x, -.3, .3), .7); if (m === u.again - u.warn) { emit(w, 'wormlock', { x: q.x, again: true }); q.legs.push({ a: q.x, m: q.x, b: q.x, h: 0, n: 1, t: q.t + u.warn, wait: true }); } if (m >= u.again) { q.back = 0; q.legs.pop(); arc(0, q.x, q.t); } else if (m >= u.again - u.warn) return q;
    }
    const l = q.legs.at(-1), n = q.legs.length, k = (q.t - l.t) / l.n, [x, y] = wormAt(q, q.t), [, was] = wormAt(q, q.t - 1), big = q.got === 1; q.hx = x; q.hy = y;
    if (was < -.1 && y >= -.1) emit(w, 'wormout', { x, n }); if (was > -.1 && y <= -.1) { emit(w, 'wormin', { x, n }); if (big && foe.state === 'launch') { strike(w, by, foe, { ...K, dmg: u.bump, knock: .01, up: .01, small: true }); w.stop = Math.max(w.stop, 4); } }
    if (big) {                                     // in its mouth, wherever it goes
      if (foe.state !== 'launch') { q.got = 3; foe.gone = false; } else { foe.gone = y < -.3; foe.x = clamp(x, .1 - EDGE, EDGE - .1); foe.y = Math.max(.05, y - .75); foe.vx = 0; foe.vy = G; }
      if (q.got === 1 && n === q.last && k >= .5) { q.got = 2; foe.gone = false; foe.vy = -.12; foe.vx = 0; emit(w, 'wormdrop', { x: foe.x, y: foe.y + 1 }); }
    } else if (q.got === 2) {                      // from way up
      if (foe.state !== 'launch' || foe.y <= .05) { q.got = 3; if (foe.state !== 'ko' && over(w, foe.x)) { foe.y = .05; emit(w, 'wormland', { x: foe.x }); strike(w, by, foe, { ...K, dmg: u.drop, knock: .6, up: u.up, away: away(foe.x, by) }); w.stop = Math.max(w.stop, 14); } }
      else { foe.vx = 0; foe.vy = Math.max(foe.vy, -.3); }
    } else if (!q.got && w.live) {
      const fair = !foe.gone && !['ko', 'held', 'ult'].includes(foe.state) && (foe.inv <= 0 || ['down', 'getup'].includes(foe.state) || foe.state === 'launch' && foe.t > 8);
      if (fair && (k < .4 || k > .55) && y > -.6 && Math.abs(foe.x - x) < (k < .5 ? u.bite : u.bite * .85) && foe.y < y + 1.1 && foe.y + 2 > y - 1.1) {
        const res = strike(w, by, foe, { ...K, dmg: u.slam, knock: .01, up: .05 }); if (res === 'hit' && foe.state === 'launch') { q.got = 1; q.last = n + (k < .5 && !q.tries ? 2 : 1); w.stop = Math.max(w.stop, 8); emit(w, 'wormbite', { x, y: Math.max(.6, y) }); }
      }
    }
    if (k >= 1) {                                  // under the floor: on to the next place, or away
      if (q.got === 1 && n < q.last) arc(n + 1 === q.last ? 2 : 1, clamp(l.b - q.dir * .9, 1.1 - EDGE, EDGE - 1.1), q.t + u.under); else if (!q.got && !q.tries && w.live) { q.tries = 1; q.back = q.t; } else if (!q.back) { if (q.got === 1) { q.got = 3; foe.gone = false; } if (++q.over > 60) return null; }
    } else if (q.got === 3) q.over = n === q.last ? 1 : 0; return q;       // they lie there: he is free again, and it dives away on its own
  };

  return {
    /** He uses one of his powers. */
    use(w, f, foe, a, id) {
      if (id === 'sandclap') clap(w, f, foe, a); else if (id === 'tunnel') dig(w, f, foe, a);
      else if (id === 'sandtwist') { if (f.t === a.at) { w.dusts = w.dusts.filter(q => q.by !== f.i || q.hold); w.dusts.push({ by: f.i, b: footing(w, f.x + f.face * 1.2, .4), x: footing(w, f.x + f.face * 1.2, .4), dir: f.face, t: 0, w: 0, k: 0, v: 0, hold: 0, done: false }); emit(w, 'sandspin', { x: w.dusts.at(-1).x, i: f.i }); } }
      else if (f.t === a.at) { for (const q of w.pits) if (q.by === f.i && !q.got) q.t = Math.max(q.t, a.open + a.time); w.pits.push({ by: f.i, x: footing(w, foe.x + clamp(foe.vx * 10, -.6, .6), 1.3), t: 0, k: 0, n: 0, got: 0, in: false }); emit(w, 'pitopen', { x: w.pits.at(-1).x, i: f.i }); }
    },
    ult: call,
    /** How much slower someone gets who is deep in the sand (n: how much of it counts). */
    drag: (f, n = 1) => 1 - ABILITIES.quicksand.slow * n * f.sunk,
    run(w) {
      w.hands = w.hands.filter(q => { q.t++; if (q.up) q.up++; if (q.done) return ++q.done < 40; if (!q.off && !busy(w, q.by, 'sandclap')) { q.off = 1; if (!q.up) emit(w, 'unmark', { x: q.x }); } return !q.off || q.up && ++q.off < 24; });
      w.moles = w.moles.filter(m => { m.t++; if (m.ph < 3 && !busy(w, m.by, 'tunnel')) m.ph = 3; return m.ph < 3 || ++m.n < 40; });
      w.dusts = w.dusts.filter(q => whirl(w, q)); w.pits = w.pits.filter(q => drown(w, q)); if (w.worm) w.worm = worm(w, w.worm);
      for (const f of w.f) if (f.sinks > 0) f.sinks--; else if (f.sunk > 0) f.sunk = Math.max(0, f.sunk - .055);
    },
  };
}
