// The rules of Metal: a saw that comes back, steel plates he wears, a steel ball he turns into, an anvil out of the sky, and a giant wrecking ball that he rides. The Mega Magnet is in here too: Magnet has it now. No graphics in here.
// Everything lives in lists on the world, as plain numbers: saws, anvils, scrap (the magnet), wreck (the ball).
// On a fighter: plate = how long he still wears his iron skin, flat = how long he is still squashed (flatN: by which hit), v = how fast the ball rolls, rest = how soon it can hit again.
import * as Exact from './exact.js';
import { ABILITIES, RULES, ULTS } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
/** Where the ball of scrap is, n steps after it shut around them: up, and up, and then down like a meteor. */
export function scrapAt(q, n) {
  const u = ULTS.megamagnet, up = ease((n - 6) / u.lift), k = Math.max(0, Math.min(1, (n - u.throw) / u.fall)); return [mix(q.x0, q.to, ease(n / u.lift)), n < u.throw ? mix(u.low, u.top, up) + .45 * ease((n - u.throw + 13) / 13) : mix(u.top + .45, .75, k * k)];
}

/** Where the wrecking ball is, n steps after it came into sight: its middle, and how far the chain leans. Across, back again, up over them, and straight down. */
export function wreckAt(q, n) {
  const u = ULTS.wreckingball, end = u.come + 2 * u.pass, low = u.r + .04, th = -q.dir * u.lean * Exact.cos(Math.PI * Math.max(0, Math.min(end, n) - u.come) / u.pass), x = u.len * Exact.sin(th), y = low + u.len * (1 - Exact.cos(th));
  if (n <= end) return [x, y + (1 - ease(n / u.come)) * 8, th]; const k = ease((n - end) / u.rise), d = Math.max(0, Math.min(1, (n - u.drop) / u.fall)); return [mix(x, q.to, k), mix(mix(y, u.top, k), low - u.deep, d * d), th * (1 - k)];
}
/** The place on top of it, next to the chain, where he stands. */
export const rideAt = (q, n) => { const [x, y, th] = wreckAt(q, n), r = ULTS.wreckingball.r * .97; return [x - r * Exact.sin(th), y + r * Exact.cos(th), th]; };

export function metalRules({ strike, set, emit, other, over, aloft, footing, clamp, EDGE, G }) {
  const loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state);
  // ---------- Saw Blade ----------
  function saw(w, f, foe, a) {
    if (f.t !== (f.air ? a.air.at : a.at)) return; f.face = foe.x >= f.x ? 1 : -1; const q = { by: f.i, x: f.x + f.face * .8, y: f.air ? f.y + 1.15 : a.y, vx: f.face * a.v, vy: 0, t: 0, leg: 0, a: 0, v: 0, hit: false };
    if (f.air) { const dx = foe.x - q.x, dy = Math.max(.5, foe.y + .8) - q.y, l = Exact.hypot(dx, dy); if (dx * f.face > .3) { q.vx = dx / l * a.v; q.vy = dy / l * a.v; } else { q.vx = f.face * a.v * .75; q.vy = -a.v * .66; } } w.saws.push(q); emit(w, 'sawthrow', { i: f.i, x: q.x, y: q.y });
  }
  const spin = (w, q) => {
    const S = ABILITIES.sawblade, by = w.f[q.by], foe = other(w, by), was = q.x; q.t++;
    if (!q.leg) {
      const k = q.t < S.slow ? 1 : clamp(1 - (q.t - S.slow) / (S.out - S.slow), 0, 1); q.x += q.vx * k; q.y += q.vy * k; if (q.vy < 0 && q.y < S.r - .06 && over(w, q.x)) { q.y = S.r - .06; if (q.vy < -.04) emit(w, 'sawgrind', { x: q.x }); q.vy = 0; }
      if (q.t >= S.out || Math.abs(q.x) > EDGE + 2.4) { q.leg = 1; q.t = 0; q.hit = false; emit(w, 'sawturn', { x: q.x, y: q.y }); }
    } else {                                       // and home again, wherever he is by now
      const dx = by.x - q.x, dy = by.y + 1.05 - q.y, l = Exact.hypot(dx, dy); q.v = Math.min(S.home, q.v + .017); if (l > q.v) { q.x += dx / l * q.v; q.y += dy / l * q.v; } if (l < .5 || q.t > 150 || by.state === 'ko') { emit(w, 'sawback', { i: q.by, x: q.x, y: q.y, lost: l > 1 }); return false; }
    }
    const go = Math.sign(q.x - was) || by.face; q.a += .62 * go; if (!q.hit && w.live && loose(foe) && Math.abs(foe.x - q.x) < S.r + .34 && foe.y < q.y + .36 && foe.y + 1.95 > q.y - .3) {
      const res = strike(w, by, foe, { kind: 'ability', ability: 'sawblade', step: -1, dmg: S.dmg, stun: S.stun, push: S.push, knock: foe.y > .15 ? .4 : 0, up: .08, chip: S.chip, guard: S.guard, away: go }); if (res !== 'miss') { q.hit = true; emit(w, 'sawcut', { x: foe.x, y: q.y, dir: go }); if (res === 'hit' && foe.state === 'hit') foe.vx = go * S.push; }
    }
    return true;
  };
  // ---------- Iron Skin ----------
  const slot = f => f.r.abilities.indexOf('ironskin');
  function skin(w, f, a) { if (f.t === 1) emit(w, 'platecall', { i: f.i, x: f.x }); if (f.t === a.at) { f.plate = a.time; f.cds[slot(f)] = a.wait; emit(w, 'plated', { i: f.i, x: f.x }); } }
  function blast(w, f, foe, a) {
    if (f.t < a.at) f.plate = Math.max(f.plate, 2); if (f.t !== a.at) return; f.plate = 0; f.cds[slot(f)] = a.cd; emit(w, 'platebreak', { i: f.i, x: f.x, y: f.y });
    if (Math.abs(foe.x - f.x) < a.r && Math.abs(foe.y - f.y) < a.high && loose(foe)) strike(w, f, foe, { kind: 'ability', ability: 'platebreak', step: -1, dmg: a.dmg, knock: a.knock, up: a.up, spin: true, juggle: true, chip: a.chip, guard: a.guard, away: foe.x >= f.x ? 1 : -1 });
  }
  // ---------- Steel Ball ----------
  function ball(w, f, foe, a, inp) {
    if (f.t === 1) { f.dive = f.air; f.air = false; f.swept = 0; f.rest = 0; f.turn = 0; f.last = 0; f.v = 0; f.face = foe.x >= f.x ? 1 : -1; } if (f.y < -.3) { f.through = false; set(f, 'idle'); f.ab = null; return; }      // off the edge: out of the ball, so that he can still jump back
    if (f.t < a.at) { if (f.y > 0) { f.vx *= .9; f.vy = Math.min(f.vy, .02); } return; } if (f.t === a.at) { f.v = f.face * .085; emit(w, 'curl', { i: f.i, x: f.x, y: f.y }); }
    if (f.last) { f.v *= .86; f.vx = f.v; f.turn += f.v / a.r; if (f.t > f.last + a.end) { const v = f.v; set(f, 'idle'); f.ab = null; f.vx = v; } return; }
    f.through = true; const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); f.v = clamp(f.v + (dir ? dir * a.gain * 1.7 : (f.v < 0 ? -1 : 1) * a.gain * .7), -a.v, a.v); if (!aloft(w, f) && !over(w, f.x + f.v * 2, -.1)) { f.v = -Math.sign(f.x) * Math.max(.05, Math.abs(f.v) * .7); emit(w, 'ballbounce', { x: f.x, y: f.y }); }
    f.vx = f.v; f.turn += f.v / a.r; if (Math.abs(f.v) > .03) f.face = f.v > 0 ? 1 : -1; if (f.buf.jump && f.y === 0) { f.buf.jump = 0; f.y = .001; f.vy = a.hop; emit(w, 'ballhop', { x: f.x }); } if (f.rest > 0) f.rest--;
    if (!f.rest && w.live && loose(foe) && Math.abs(foe.x - f.x) < a.r + .42 && foe.y < f.y + 1.25 && foe.y + 1.8 > f.y) {
      const go = f.v < 0 ? -1 : 1, res = strike(w, f, foe, { kind: 'ability', ability: 'steelball', step: -1, dmg: a.dmg, knock: a.knock, up: a.up, spin: true, juggle: true, chip: a.chip, guard: a.guard, away: go }); if (res !== 'miss') { f.rest = a.rest; f.swept++; if (res === 'hit') f.v *= .75; else { f.v = -go * .09; emit(w, 'ballbounce', { x: foe.x - go * .5, y: f.y + .6 }); } }
    }
    const key = 'a' + (f.r.abilities.indexOf('steelball') + 1); if (f.t > a.at + a.time || f.t > a.at + 16 && f.buf[key] || f.swept >= a.most && f.rest < a.rest - 14) { f.buf[key] = 0; f.last = f.t; emit(w, 'uncurl', { i: f.i, x: f.x, y: f.y }); }
  }
  // ---------- Anvil ----------
  const drop = (w, q) => {
    const A = ABILITIES.anvil, by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live && q.t < A.fall) return false; if (q.t < A.fall - A.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -A.v, A.v), .5);
    const k = clamp((q.t - A.fall + 15) / 15, 0, 1); q.y = A.high * (1 - k * k); if (q.t === A.fall) {
      emit(w, 'anvil', { x: q.x, i: q.by }); if (Math.abs(foe.x - q.x) < A.r && foe.y < 5 && foe.y > -1 && loose(foe) && (foe.inv <= 0 || foe.state !== 'idle')) {
        const block = foe.state === 'guard', y = foe.y, vy = foe.vy; if (!block) { foe.y = 0; foe.vy = 0; } const res = strike(w, by, foe, { kind: 'ability', ability: 'anvil', step: -1, dmg: A.dmg, stun: A.flat, push: 0, chip: A.chip, guard: A.guard, hard: false }); if (res === 'miss') { foe.y = y; foe.vy = vy; } else if (res === 'hit' && foe.state === 'hit') { foe.flat = A.flat; foe.flatN = foe.hitN; foe.vx = 0; q.on = true; foe.x = q.x + clamp(foe.x - q.x, -.4, .4); emit(w, 'squash', { x: foe.x, i: foe.i }); w.stop = Math.max(w.stop, 12); }
      }
    }
    return q.t < A.fall + A.stays + A.sinks;
  };
  // ---------- Mega Magnet ----------
  function call(w, f) {
    const u = ULTS.megamagnet, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t < u.at) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .5); f.jumps = 1; f.airDash = false; f.path = null; return; }
    if (t === u.at) { f.y = 0; w.scrap = { by: f.i, t: 0, ph: 0, n: 0, x: footing(w, foe.x, .6), x0: 0, to: 0, y: u.low, tries: 0 }; emit(w, 'magnetup', { i: f.i, x: f.x }); return; }
    const q = w.scrap; if (!q || q.by !== f.i || q.ph > 1 && q.n > u.rest) { f.inv = Math.min(f.inv, 8); set(f, 'idle'); return; } if (q.ph < 2) f.face = (q.ph ? q.to : foe.x) >= f.x ? 1 : -1;
  }
  const scrap = (w, q) => {      // ph 0: it whirls round him and he takes aim, 1: they are in the ball, 2: it came down, 3: it fell apart
    const u = ULTS.megamagnet, by = w.f[q.by], foe = other(w, by), K = { kind: 'ability', ability: 'megamagnet', ult: true, step: -1, grab: true, spin: true }; q.t++; q.n++;
    if (q.ph > 1) return q.n < u.stays ? q : null;
    const apart = ph => { q.ph = ph; q.n = 0; if (foe.grip === 4) foe.grip = 0; }; if (by.state !== 'ult' || !w.live && !q.ph) { apart(3); emit(w, 'magnetoff', { x: q.x, y: q.y, i: q.by }); return q; }
    if (!q.ph) {
      const shut = q.tries ? u.again : u.snap, held = q.n >= shut - u.lock; if (!held) q.x = footing(w, q.x + clamp(foe.x + clamp(foe.vx * 8, -.5, .5) - q.x, -.14, .14), .6); if (q.n === shut - u.lock) emit(w, 'magnetlock', { x: q.x, i: q.by });
      if (held && Math.abs(foe.x - q.x) < u.reach && foe.y < .1 && loose(foe) && over(w, foe.x)) foe.x += clamp(q.x - foe.x, -u.pull, u.pull);      // it already pulls at them
      if (q.n < shut) return q; emit(w, 'magnetsnap', { x: q.x, i: q.by });
      const fair = !foe.gone && !['ko', 'held', 'ult'].includes(foe.state) && (foe.inv <= 0 || ['down', 'getup'].includes(foe.state) || foe.state === 'launch' && foe.t > 8);
      if (fair && Math.abs(foe.x - q.x) < u.r && foe.y < u.high && foe.y > -.6 && strike(w, by, foe, { ...K, dmg: u.snapDmg, knock: .01, up: .05 }) === 'hit') {
        if (foe.state !== 'launch') { apart(3); return q; } const dir = q.x >= by.x ? 1 : -1; let to = by.x + dir * u.far; if (Math.abs(to) > EDGE - 1.7) to = clamp(to, 1.7 - EDGE, EDGE - 1.7); if (Math.abs(to - by.x) < 1.9) to = by.x - dir * u.far;
        q.ph = 1; q.n = 0; q.x0 = q.x; q.to = to; w.stop = Math.max(w.stop, 10); emit(w, 'magnetcaught', { x: q.x, i: foe.i });
      } else if (q.tries) { apart(3); emit(w, 'magnetoff', { x: q.x, y: 1.2, i: q.by }); } else { q.tries = 1; q.n = 0; emit(w, 'magnetmiss', { x: q.x, i: q.by }); }
      return q;
    }
    [q.x, q.y] = scrapAt(q, q.n); if (foe.state !== 'launch') { const [x, y] = [q.x, q.y]; apart(3); emit(w, 'magnetoff', { x, y, i: q.by }); return q; }
    foe.x = q.x; foe.y = Math.max(.05, q.y - 1); foe.vx = 0; foe.vy = G; foe.grip = 4; const c = u.crush.indexOf(q.n);
    if (c >= 0) { emit(w, 'crunch', { x: q.x, y: q.y, n: c }); strike(w, by, foe, { ...K, dmg: u.crushDmg, knock: .01, up: .01, small: true }); w.stop = Math.max(w.stop, 6); }
    if (q.n === u.throw) emit(w, 'magnetthrow', { x: q.x, y: q.y }); if (q.n >= u.throw + u.fall) { apart(2); foe.y = .05; emit(w, 'magnetland', { x: q.x, i: q.by }); strike(w, by, foe, { ...K, dmg: u.landDmg, knock: 1, up: .17, away: q.x > EDGE - 3.4 ? -1 : q.x < 3.4 - EDGE ? 1 : q.x >= by.x ? 1 : -1 }); w.stop = Math.max(w.stop, 18); }
    return q;
  };

  // ---------- Wrecking Ball ----------
  const fair = foe => !foe.gone && !['ko', 'held', 'ult'].includes(foe.state) && (foe.inv <= 0 || ['down', 'getup'].includes(foe.state) || foe.state === 'launch' && foe.t > 8), KW = { kind: 'ability', ability: 'wreckingball', ult: true, step: -1 };
  function ride(w, f) {
    const u = ULTS.wreckingball, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t < u.at) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .5); f.jumps = 1; f.airDash = false; f.path = null; return; }
    if (t === u.at) {
      if (w.wreck) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; }      // only one at a time
      const q = w.wreck = { by: f.i, dir: f.face, n: 0, ph: 0, to: 0, hit: -1, got: 0, side: 1, fx: 0, fy: 0, fn: 0, join: 0, x0: f.x, y0: 0, x: 0, y: 0, m: 0 }; q.join = u.come + 2; while (q.join < u.come + u.pass && (rideAt(q, q.join)[0] - f.x) * q.dir < -.1) q.join++; [q.x, q.y] = wreckAt(q, 0); emit(w, 'wreckcall', { i: f.i, x: f.x, dir: q.dir }); return;
    }
    const q = w.wreck; if (!q || q.by !== f.i) { f.inv = Math.min(f.inv, 8); f.y = Math.max(0, f.y - .2); if (!f.y) set(f, 'idle'); return; } f.inv = 999;
    const off = (to, m, n, up) => { const k = Math.min(1, m / n); f.x = mix(q.x0, to, k); f.y = Math.max(0, q.y0 * (1 - k * k) + up * 4 * k * (1 - k)); return k >= 1; };
    if (q.ph === 0) {
      const from = q.join - u.leap; if (q.n < from) return; if (q.n === from) { q.x0 = f.x; emit(w, 'wreckleap', { i: f.i, x: f.x }); } const [x, y] = rideAt(q, Math.max(q.join, q.n)); if (q.n < q.join) { const k = (q.n - from) / u.leap; f.x = mix(q.x0, x, k); f.y = y * k * (2 - k) + 1.0 * 4 * k * (1 - k) * .5; return; } if (q.n === q.join) emit(w, 'wreckon', { i: f.i, x, y }); f.x = x; f.y = y;
      const s = q.n - u.come; if (q.n < u.drop - 34) f.face = Math.floor(Math.max(0, s) / u.pass) % 2 ? -q.dir : q.dir; return;
    }
    const wait = q.ph === 2 ? 10 : 0; if (q.m === wait + 1) { q.x0 = f.x; q.y0 = f.y; emit(w, 'wreckhop', { i: f.i, x: f.x, y: f.y }); } if (q.m <= wait) { if (q.ph === 2) f.y = rideAt(q, q.n)[1]; return; }
    if (off(footing(w, q.ph === 2 ? q.x - q.away * 2.9 : q.x0, .8), q.m - wait, q.ph === 2 ? 26 : 22, q.ph === 2 ? 1.1 : .3)) { f.y = 0; f.jumps = 1; f.inv = 10; f.face = foe.x >= f.x ? 1 : -1; set(f, 'idle'); emit(w, 'wreckdown', { i: f.i, x: f.x }); }
  }
  const wreck = (w, q) => {      // ph 0: it swings, rises and falls, 2: it is down, 3: it goes away again, because the round is over
    const u = ULTS.wreckingball, by = w.f[q.by], foe = other(w, by), end = u.come + 2 * u.pass, land = u.drop + u.fall; if (q.ph) return ++q.m < (q.ph === 2 ? u.stays : 60) ? q : null; q.n++; const n = q.n, [x, y, th] = wreckAt(q, n); q.x = x; q.y = y;
    const free = () => { if (q.got && foe.state === 'launch') { foe.t = 0; foe.vy = 0; foe.spin = true; foe.inv = Math.min(foe.inv, 30); } q.got = 0; }; if (by.state !== 'ult' || !w.live) { free(); q.ph = 3; q.m = 0; emit(w, 'wreckoff', { x, y, i: q.by }); return q; }
    if (n >= u.come && n < end) {
      const s = n - u.come, pass = Math.floor(s / u.pass), go = pass ? -q.dir : q.dir; if (s % u.pass === 8) emit(w, 'wreckswing', { x, y, n: pass, dir: go });
      if (!q.got && q.hit !== pass && fair(foe) && foe.y > -.5) { const high = foe.y > 1.9, cy = clamp(y, foe.y + (high ? .6 : .25), foe.y + 1.7); if (Exact.hypot(foe.x - x, cy - y) < (high ? .8 : u.r - .06)) {      // two good jumps take them over it
        const block = foe.state === 'guard', res = strike(w, by, foe, { ...KW, dmg: u.hit, chip: u.blocked, guard: 42, away: go, ...(block ? {} : { grab: true, knock: .01, up: .05 }) }); if (res !== 'miss') { q.hit = pass; emit(w, 'wreckhit', { x: foe.x - go * .3, y: cy, dir: go, i: foe.i, block }); w.stop = Math.max(w.stop, block ? 6 : 14); if (!block && foe.state === 'launch' && foe.mech <= 0) { q.got = 1; q.side = go; } if (!w.live) return q; }
      } }
    }
    if (q.got && foe.state !== 'launch') q.got = 0;
    if (q.got) { foe.vx = 0; foe.vy = G; foe.t = Math.min(foe.t, 9); foe.inv = 2; }
    if (q.got === 1) {                                         // stuck to the front of it, all the way across and back
      const c = Exact.cos(th), s = Exact.sin(th), ax = q.side * u.r * .80, ay = -u.r * .22, k = Math.min(1, (++q.fn) / 7), tx = x + ax * c - ay * s, ty = Math.max(.05, y + ax * s + ay * c - 1); foe.x += (tx - foe.x) * k; foe.y = Math.max(.05, foe.y + (ty - foe.y) * k); foe.grip = 12; foe.spin = false;
      if (n >= end - 5) { q.got = 2; q.fx = foe.x; q.fy = foe.y; q.fn = n; emit(w, 'wreckfling', { x: foe.x, y: foe.y + 1, i: foe.i }); }
    } else if (q.got > 1) {                                    // then it throws them off, and they lie there and look up
      const k = Math.min(1, (n - q.fn) / u.fling); foe.x = mix(q.fx, q.to, k); foe.y = Math.max(.03, q.fy * (1 - k * k) + 1.6 * k * (1 - k)); if (k < 1) foe.spin = true; else { foe.grip = 10; foe.spin = false; if (q.got === 2) { q.got = 3; emit(w, 'wreckslap', { x: foe.x, i: foe.i }); strike(w, by, foe, { ...KW, dmg: u.slap, grab: true, knock: .01, up: .01, small: true }); } }
    } else if (n > end && n < land - u.lock) q.to = footing(w, q.to + clamp(foe.x - q.to, -.13, .13), 1.4);
    if (n === end + 6) emit(w, 'wreckrise', { x, y, to: q.to }); if (n === land - u.lock && !q.got) emit(w, 'wrecklock', { x: q.to, i: q.by }); if (n === u.drop) emit(w, 'wrecksnap', { x, y: y + u.r + .5, i: q.by });
    if (n >= land) {
      const s = foe.x >= x ? 1 : -1, away = q.got ? q.dir : Math.abs(foe.x) > EDGE - 2 ? -Math.sign(foe.x) : s; q.away = q.got || Math.abs(foe.x - x) < 4 ? away : x > 0 ? 1 : -1; q.ph = 2; q.m = 0; emit(w, 'wreckland', { x, i: q.by }); if (q.got) { foe.grip = 0; foe.y = .05; foe.inv = 0; strike(w, by, foe, { ...KW, ...u.last, grab: true, spin: true, away }); } else if (fair(foe) && Math.abs(foe.x - x) < u.wide && foe.y < 4.4 && foe.y > -.5) strike(w, by, foe, { ...KW, ...u.last, dmg: Math.round(u.last.dmg * (foe.state === 'guard' ? u.blocked : 1)), grab: true, spin: true, away }); w.stop = Math.max(w.stop, 20);
    }
    return q;
  };

  return {
    /** He uses one of his powers. inp: what he is pressing, to steer the ball. */
    use(w, f, foe, a, id, inp) {
      if (id === 'sawblade') saw(w, f, foe, a); else if (id === 'ironskin') skin(w, f, a); else if (id === 'platebreak') blast(w, f, foe, a); else if (id === 'steelball') ball(w, f, foe, a, inp);
      else if (f.t === a.at) { w.anvils.push({ by: f.i, x: footing(w, foe.x, .5), y: a.high, t: 0, on: false }); emit(w, 'anvilcall', { i: f.i, x: foe.x }); }
    },
    ult: ride, magnet: call,
    /** What is left of a hit for someone in steel. */
    shield: d => d.plate > 0 ? ABILITIES.ironskin.take : d.state === 'ability' && d.ab === 'steelball' && !d.last && d.t >= ABILITIES.steelball.at ? ABILITIES.steelball.take : 1,
    run(w) {
      for (const f of w.f) { if (f.plate > 0 && (f.state === 'ko' || !--f.plate)) { f.plate = 0; f.cds[slot(f)] = ABILITIES.ironskin.cd; emit(w, 'unplated', { i: f.i, x: f.x }); } if (f.flat > 0) f.flat = f.state === 'hit' && f.hitN === f.flatN ? f.flat - 1 : 0; }
      w.saws = w.saws.filter(q => spin(w, q)); w.anvils = w.anvils.filter(q => drop(w, q)); if (w.scrap) w.scrap = scrap(w, w.scrap); if (w.wreck) w.wreck = wreck(w, w.wreck);
    },
  };
}
