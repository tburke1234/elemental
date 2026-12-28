// The rules of Shadow: under the floor, a copy that does what he does, a hand that drags them down, a wisp that curses, and the night with the swarm in it. No graphics in here.
// Everything lives in lists on the world, as plain numbers: clones, palms (the hands), wisps, and night (one at a time).
// On a fighter: curse = how much longer he is cursed, debt = what has been saved up for the burst, scare = he stands in the dark and can't do anything.
import * as Exact from './exact.js';
import { ABILITIES, CHAIN, COMBO, RULES, ULTS } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, sign = x => x >= 0 ? 1 : -1;

export function shadowRules({ strike, hurt, set, emit, other, over, aloft, footing, clamp, armored, EDGE, G, FLOORED }) {
  const loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  /** A cut that takes health and nothing else. It doesn't count as one of his punches either. */
  const graze = (w, by, d, n, ability, y = d.y + 1.2) => { if (!w.live || n < 1 || d.hp <= 0) return; if (!d.chain) by.combo = 0; d.chain += CHAIN.small; by.combo++; d.lastHit = w.frame; emit(w, 'hit', { x: d.x, y, dmg: n, i: d.i, by: by.i, kind: 'ability', ability, step: -1, small: true, combo: by.combo }); hurt(w, d, by, n, { ability }); };
  /** Somewhere next to them: behind them seen from side s, or in front of them if there is no floor there. */
  const beside = (w, foe, s, far) => over(w, foe.x + s * far, -.25) ? foe.x + s * far : over(w, foe.x - s * far, -.25) ? foe.x - s * far : footing(w, foe.x, .3);
  const mine = (w, f) => w.clones.find(c => c.by === f.i && !c.out);

  // ---------- Shadow Sneak ----------
  function sneak(w, f, foe, a) {
    const t = f.t; f.vx = 0; if (t === 1) { f.path = null; f.swept = false; emit(w, 'sink', { i: f.i, x: f.x, y: f.y }); } if (t < a.sink) return;
    if (t === a.sink) { const to = footing(w, f.x, .3), far = Exact.hypot(to - f.x, f.y); f.path = { x: f.x, y: f.y, to, fall: far > .05 ? Math.max(3, Math.ceil(far / a.air.fall)) : 0, k: 0, s: sign(foe.x - f.x), n: 0, up: 0 }; f.gone = f.through = true; emit(w, 'sneak', { i: f.i, x: f.x, y: f.y }); }
    const p = f.path; if (!p) return; if (!p.up || t < p.up) { f.gone = f.through = true; f.inv = Math.max(f.inv, 3); }
    if (p.fall) { f.vy = 0; f.float = 2; const k = ++p.k / p.fall; f.x = p.x + (p.to - p.x) * k; f.y = p.y * (1 - k); if (k < 1) return; f.y = f.vy = f.float = p.fall = 0; f.jumps = 1; f.air = f.airDash = f.climb = false; p.s = sign(foe.x - f.x); emit(w, 'sneakin', { i: f.i, x: f.x }); return; }
    if (!p.up) { const to = beside(w, foe, p.s, a.past); p.n++; f.face = sign(to - f.x); f.x += clamp(to - f.x, -a.v, a.v); if (Math.abs(to - f.x) < .03 || p.n >= a.most) { p.up = t + a.boil; f.face = sign(foe.x - f.x); emit(w, 'boil', { i: f.i, x: f.x }); } return; }
    if (t !== p.up) return; f.gone = f.through = false; f.y = 0; f.face = sign(foe.x - f.x); f.inv = Math.max(f.inv, 5); emit(w, 'sneakup', { i: f.i, x: f.x });
    if (Math.abs(foe.x - f.x) < a.r && foe.y < a.high && foe.y > -.4 && loose(foe)) f.swept = strike(w, f, foe, K('sneak', { dmg: a.dmg, knock: a.knock, up: a.up, juggle: true })) !== 'miss';
  }
  // ---------- Shadow Clone ----------
  function swap(w, f, foe, a) {
    if (f.t !== a.at) return; const c = mine(w, f); if (!c || c.under) return; const was = [f.x, f.y]; emit(w, 'swap', { i: f.i, ax: f.x, ay: f.y, bx: c.x, by: c.y }); f.x = c.x; f.y = c.y; f.vx = f.vy = 0; [c.x, c.y] = was; if (!over(w, c.x) || c.y < 0) { c.x = footing(w, c.x, .3); c.y = 0; } c.vy = 0; c.act = ''; c.n = 0; f.face = sign(foe.x - f.x); f.inv = Math.max(f.inv, 12); if (f.y === 0) f.air = false;
  }
  /** One step of the copy: it goes to the other side of them, and does what he does a moment later. */
  const walk = (w, c) => {
    const A = ABILITIES.clone, by = w.f[c.by], foe = other(w, by); c.t++; c.n++;
    if (!c.out && (c.t >= A.time || !w.live || by.state === 'ko' || by.state === 'ult')) { c.out = 1; c.under = 0; by.cds[by.r.abilities.indexOf('clone')] = A.cd; emit(w, 'cloneoff', { x: c.x, y: c.y, i: c.by, late: c.t >= A.time }); }
    if (c.out) return ++c.out < 26; if (c.t < 16) return true;
    // what is he doing?
    const start = by.t === 0 && !c.held; c.held = w.stop > 0 && by.t === 0;
    if (start && by.state === 'attack') { const m = by.move, step = m.step < 0 ? 2 : m.step; c.act = 'attack'; c.n = -A.echo; c.step = step; c.vx = 0; }
    else if (start && by.state === 'ability' && by.ab === 'sneak' && c.act !== 'sneak') { c.act = 'sneak'; c.n = -A.echo; c.s = sign(foe.x - c.x); c.up = 0; c.vx = 0; }
    else if (start && by.state === 'ability' && (by.ab === 'shadowhand' || by.ab === 'wisp')) { c.act = by.ab; c.n = 0; c.vx = 0; }
    for (const e of w.events) if (e.i === c.by && !c.act && c.y === 0) { if (e.type === 'jump') c.vy = .128; else if (e.type === 'dash') c.dash = 11; }
    // in the air
    const chasing = c.act === 'attack' && c.step > 3 && foe.juggle; if (chasing) { c.y += clamp(foe.y - .05 - c.y, -.2, .2); c.vy = 0; if (c.y < .01) c.y = .01; } else if (c.y > 0 || c.vy > 0) { c.vy = Math.max(-.3, c.vy - G); c.y += c.vy; if (c.y <= 0) { c.y = c.vy = 0; } }
    const side = sign(foe.x - by.x), spot = beside(w, foe, side, 1.22), dx = spot - c.x; if (!c.act || c.act === 'attack') c.face = sign(foe.x - c.x);
    if (c.act === 'attack') {
      const m = COMBO[c.step]; c.x += clamp(dx, -.12, .12) * (c.n < m.startup ? 1 : .2);
      if (c.n === m.startup + 1) { if (Math.abs(foe.x - c.x) < A.reach && Math.abs(foe.y - c.y) < 1.5) touch(w, by, foe, c, by.r.punch * m.x * A.share, 'clone'); emit(w, 'clonehit', { x: c.x + c.face * .8, y: c.y + 1.3, i: c.by }); }
      if (c.n >= m.startup + m.active + m.recovery * .7) c.act = '';
    } else if (c.act === 'sneak') {
      const a = ABILITIES.sneak; if (c.n === a.sink) { c.under = 1; emit(w, 'sneak', { i: c.by, x: c.x, y: c.y, copy: true }); }
      if (c.under) { if (!c.up) { const to = beside(w, foe, c.s, a.past); c.face = sign(to - c.x); c.x += clamp(to - c.x, -a.v, a.v); if (Math.abs(to - c.x) < .03 || c.n > a.sink + a.most) c.up = c.n + a.boil; } else if (c.n >= c.up) { c.under = 0; c.face = sign(foe.x - c.x); emit(w, 'sneakup', { i: c.by, x: c.x, copy: true }); if (Math.abs(foe.x - c.x) < a.r && foe.y < 2.6 && foe.y > -.4) touch(w, by, foe, c, a.dmg * A.share, 'clone'); } }
      if (c.up && c.n >= c.up + 22) c.act = '';
    } else if (c.act) { if (c.n >= 28) c.act = ''; }
    else { const v = RULES.walk * by.r.speed * A.speed / 60 * (c.dash > 0 ? 3 : 1); if (c.dash > 0) c.dash--; const go = Math.abs(dx) > .12 ? clamp(dx, -v, v) : 0; c.vx = go; c.x = clamp(c.x + go, .2 - EDGE, EDGE - .2); c.walk += Math.abs(go); }
    // a punch that is meant for him can hit the copy as well, and then it is gone
    const m = foe.state === 'attack' && foe.move; if (m && !c.under && foe.t === m.startup && (c.x - foe.x) * foe.face > -.1 && Math.abs(c.x - foe.x) < m.reach && Math.abs(c.y - foe.y) < 1.1) { c.t = Math.max(c.t, A.time - 1); emit(w, 'clonepop', { x: c.x, y: c.y + 1.1, i: c.by }); }
    return true;
  };
  /** The copy hits them. If they are already in the middle of something it only hurts, so that it never spoils his combo. */
  function touch(w, by, foe, c, dmg, id) {
    dmg = Math.max(1, Math.round(dmg)); if (!w.live || !loose(foe) || foe.back > 0) return; const calm = foe.y < .15 && !FLOORED.has(foe.state) && foe.state !== 'hit' && foe.inv <= 0;
    if (calm) strike(w, by, foe, { kind: 'ability', ability: id, step: -1, dmg, stun: ABILITIES.clone.stun, push: 0, small: true, chip: .3, guard: 10, away: c.face }); else if (foe.state === 'hit' || foe.juggle) graze(w, by, foe, dmg, id);
  }
  // ---------- Shadow Hand ----------
  const palm = (w, q) => {      // ph 0: the pool follows them, 1: it has them, 2: it sinks back
    const A = ABILITIES.shadowhand, by = w.f[q.by], foe = other(w, by), KG = { kind: 'ability', ability: 'shadowhand', step: -1, grab: true }; q.t++; q.n++; const back = () => { q.ph = 2; q.n = 0; if (foe.grip === 6) foe.grip = 0; };
    if (q.ph === 2) return q.n < A.fade;
    if (q.ph === 0) {
      if (!w.live) { back(); q.dry = true; return true; } if (q.t < A.up - A.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -A.v, A.v), .7); if (q.t === A.up - A.lock) emit(w, 'palmlock', { x: q.x, i: q.by }); if (q.t < A.up) return true;
      const fair = loose(foe) && (foe.inv <= 0 || foe.state === 'down' || foe.state === 'getup' || foe.state === 'launch' && foe.t > 8); emit(w, 'palm', { x: q.x, i: q.by });
      if (fair && Math.abs(foe.x - q.x) < A.r && foe.y < A.high && foe.y > -.5) { const hard = armored(foe), res = strike(w, by, foe, { ...KG, dmg: A.grab, knock: .01, up: .04 }); if (res === 'hit' && !hard && foe.state === 'launch') { q.ph = 1; q.n = 0; q.x0 = foe.x; foe.grip = 6; emit(w, 'palmgot', { x: q.x, i: foe.i }); w.stop = Math.max(w.stop, 8); return true; } }
      back(); return true;
    }
    const n = q.n, free = () => { foe.gone = false; foe.grip = 0; foe.y = .05; }; if (foe.state !== 'launch') { back(); return true; }
    if (!w.live) { free(); foe.vy = .12; foe.t = 0; back(); return true; }
    const hold = under => { foe.x = q.x + (q.x0 - q.x) * (1 - ease(n / 8)); foe.y = .06; foe.vx = 0; foe.vy = G; foe.grip = 6; foe.t = Math.min(foe.t, 9); foe.gone = under; }, deep = n >= A.hold + A.sink; hold(deep); if (n === A.hold) emit(w, 'palmpull', { x: q.x, i: foe.i }); if (n === A.hold + A.sink) emit(w, 'palmunder', { x: q.x, i: foe.i });
    if (A.squeeze.includes(n)) { emit(w, 'palmsqueeze', { x: q.x, n: A.squeeze.indexOf(n) }); const dmg = Math.min(A.crush, Math.ceil(foe.hp) - 1); if (dmg > 0) strike(w, by, foe, { ...KG, dmg, knock: .01, up: .01, small: true }); hold(true); }       // nobody is beaten where you can't see it
    if (n >= A.out) { free(); back(); q.threw = true; emit(w, 'palmthrow', { x: q.x, i: q.by, twin: q.twin }); strike(w, by, foe, { ...KG, ...A.throw, dmg: Math.round(A.throw.dmg * (q.twin ? A.twin : 1)), spin: true, juggle: true, away: q.x > 4 ? -1 : q.x < -4 ? 1 : sign(q.x - by.x) }); w.stop = Math.max(w.stop, 11); }
    return true;
  };
  // ---------- Shadow Wisp ----------
  const haunt = (w, q) => {     // ph 0: it hunts them, 1: it flies around them, 2: it goes out
    const A = ABILITIES.wisp, by = w.f[q.by], foe = other(w, by), end = () => { q.ph = 2; q.n = 0; }; q.t++; q.n++; if (q.ph === 2) return q.n < 24;
    if (!w.live || foe.hp <= 0) { if (q.ph === 1 && !q.mate) foe.curse = foe.debt = 0; end(); return true; }
    if (q.ph === 0) {
      const dx = foe.x - q.x, dy = Math.max(.6, foe.y + 1.15) - q.y, l = Math.max(.05, Exact.hypot(dx, dy)), v = A.v * Math.min(1, .3 + q.t / 26), s = Exact.sin(q.t * .19 + (q.mate ? 3.1 : 0)) * 1.15 * Math.min(1, l / 2.4), turn = .10 + .12 * Math.min(1, q.t / 50);      // in long curves, first to one side and then to the other
      q.vx += ((dx / l - dy / l * s) * v - q.vx) * turn; q.vy += ((dy / l + dx / l * s) * v - q.vy) * turn; q.x += q.vx; q.y = Math.max(.35, q.y + q.vy);
      if (l < A.reach && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe)) {
        if (foe.state === 'guard') { strike(w, by, foe, K('wisp', { dmg: A.dmg, small: true })); emit(w, 'wispoff', { x: q.x, y: q.y, i: q.by }); end(); return true; }
        q.ph = 1; q.n = 0; if (q.mate && foe.curse > 0) return true; for (const o of w.wisps) if (o !== q && o.by === q.by && o.ph === 1) { o.ph = 2; o.n = 0; } q.mate = false; if (!foe.curse) foe.debt = 0; foe.curse = A.time; emit(w, 'cursed', { x: foe.x, y: foe.y + 1.2, i: foe.i }); if (foe.y < .15 && foe.state !== 'hit' && !FLOORED.has(foe.state)) strike(w, by, foe, K('wisp', { dmg: A.dmg, stun: A.stun, push: 0, small: true })); else graze(w, by, foe, A.dmg, 'wisp'); return true;
      }
      if (q.t > A.seek) end(); return true;
    }
    q.x = foe.x; q.y = foe.y + 1.1; if (q.mate) { if (!foe.curse) { end(); return true; } if (q.n % A.every === 22 && loose(foe) && foe.curse > 20) { emit(w, 'wispcut', { x: foe.x, y: foe.y + 1.2, i: foe.i, n: q.n }); graze(w, by, foe, Math.round(A.cut * .6), 'wisp'); } return true; }
    if (foe.curse > 1) foe.curse--; if (q.n < A.time) { if (q.n % A.every === 0 && loose(foe) && foe.back <= 0) { emit(w, 'wispcut', { x: foe.x, y: foe.y + 1.2, i: foe.i, n: q.n }); graze(w, by, foe, A.cut, 'wisp'); } return true; }
    // time is up: everything that was saved up comes out at once, as soon as they can be hit
    q.late = (q.late || 0) + 1; const dmg = A.burst.dmg + Math.round(foe.debt), res = loose(foe) && foe.back <= 0 ? strike(w, by, foe, K('wisp', { ...A.burst, dmg, full: true, spin: true, juggle: true, away: sign(foe.x - by.x), ...(q.late > 60 && foe.state !== 'guard' ? { grab: true } : {}) })) : 'miss';
    if (res !== 'miss' || q.late > 400) { if (res !== 'miss') { emit(w, 'curseburst', { x: foe.x, y: foe.y + 1.1, i: foe.i, k: foe.debt / A.most, dmg }); w.stop = Math.max(w.stop, res === 'hit' ? 10 : 4); } foe.curse = foe.debt = 0; end(); }
    return true;
  };
  // ---------- Night Swarm ----------
  function night(w, f) {
    const u = ULTS.nightswarm, t = f.t, foe = other(w, f); f.vx = f.vy = 0;
    if (t === 1) { if (w.night && !w.night.out) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; } w.night = { by: f.i, t: 0, n: -1, half: false, heavy: false, out: 0, x: f.x, s: 1 }; emit(w, 'nightcall', { i: f.i, x: f.x }); }      // only one night at a time
    const q = w.night; if (t < u.melt) { f.y = Math.max(0, f.y - .16); f.x = footing(w, f.x + clamp(footing(w, f.x, .6) - f.x, -.06, .06), .1); } if (t === u.melt) emit(w, 'melt', { i: f.i, x: f.x, y: f.y });
    if (t >= u.melt && q.n < u.finish) { f.gone = true; f.inv = 999; } if (t < u.dark) return;
    const over_ = () => { f.gone = false; f.y = 0; f.x = footing(w, f.x, .3); if (foe.scare) { foe.scare = false; if (foe.state === 'hit' || foe.state === 'launch') { foe.inv = 0; foe.grip = 0; if (foe.state === 'hit') set(foe, 'idle'); else foe.t = 0; } } f.inv = 0; set(f, 'idle'); emit(w, 'nightoff', { i: f.i }); };
    if (q.n < 0) {
      if (!w.live || t > u.dark + 260) return over_(); if (foe.gone || ['ko', 'ult', 'held'].includes(foe.state) || foe.y < -.2 || foe.back > 60) return;
      q.n = 0; q.half = foe.state === 'guard'; q.heavy = foe.mech > 0; emit(w, 'nightfall', { i: foe.i, x: foe.x, half: q.half }); if (q.heavy) return; foe.link = -1; foe.move = foe.ab = null; foe.path = null; foe.vx = 0; foe.hitStep = -1; set(foe, 'hit'); foe.stun = 9999; foe.inv = 999; foe.scare = true;
    }
    const n = ++q.n, KU = { kind: 'ability', ability: 'nightswarm', ult: true, step: -1, grab: true }, half = q.half ? u.blocked : 1; q.x = foe.x; if (!w.live && n < u.finish || !q.heavy && (foe.state === 'ko' && n < u.finish)) return over_();
    if (n < u.finish) {
      if (!q.heavy) { foe.x += clamp(footing(w, foe.x, 1.7) - foe.x, -.05, .05); foe.vx = 0; if (n < u.dive) { if (foe.state !== 'hit') { set(foe, 'hit'); foe.stun = 9999; } foe.inv = 999; if (foe.y > .3) foe.vy = Math.max(foe.vy, -.06); } else { if (foe.state !== 'launch') { set(foe, 'launch'); foe.inv = 999; } const k = ease((n - u.dive) / 34); foe.grip = 7; foe.y = Math.max(.05, u.lift * k + .12 * Exact.sin(n * .13) * k); foe.vy = G; foe.t = Math.min(foe.t, 9); } }
      const e = u.eyes.indexOf(n), b = u.flash.indexOf(n), m = (n - u.first) / u.every; if (e >= 0) emit(w, 'nighteyes', { n: e }); if (b >= 0) emit(w, 'nightflash', { n: b, x: foe.x }); if (n === u.dive) emit(w, 'swarm', { x: foe.x, i: foe.i });
      if (m >= 0 && m < u.n && m % 1 === 0 && !(q.heavy && !loose(foe))) { const dmg = Math.min(Math.round(u.bite * half), Math.ceil(foe.hp) - 1); emit(w, 'batbite', { x: foe.x, y: foe.y + 1.1, n: m }); if (dmg > 0) strike(w, f, foe, { ...KU, dmg, knock: .01, up: .01, small: true, stun: 9 }); if (!q.heavy) { foe.grip = 7; foe.vx = 0; foe.vy = G; } }
      return;
    }
    if (n === u.finish) {       // he steps out of the swarm himself
      const s = foe.x > 0 ? -1 : 1, x = foe.x - s * 1.15; q.s = s; f.gone = false; f.x = footing(w, x, .3); f.y = Math.max(0, foe.y); f.face = s; foe.scare = false; foe.grip = 0; emit(w, 'nightend', { x: foe.x, y: foe.y + 1.1, i: f.i }); if (loose(foe)) strike(w, f, foe, { ...KU, ...u.last, dmg: Math.round(u.last.dmg * half), spin: true, away: s }); w.stop = Math.max(w.stop, 18); return;
    }
    f.y = Math.max(0, f.y - .012 * (n - u.finish - 8 > 0 ? n - u.finish - 8 : 0)); f.inv = n < u.finish + 24 ? 20 : 0; if (n >= u.total) { f.y = 0; f.jumps = 1; set(f, 'idle'); }
  }

  return {
    use(w, f, foe, a, id) {
      if (id === 'sneak') return sneak(w, f, foe, a); if (id === 'cloneswap') return swap(w, f, foe, a); const A = f.air && a.air ? a.air : a; if (f.t === 1) emit(w, 'weave', { i: f.i, id }); if (f.t !== A.at) return; const c = mine(w, f);
      if (id === 'clone') { w.clones = w.clones.filter(c => c.by !== f.i); w.clones.push({ by: f.i, x: f.x, y: 0, vy: 0, vx: 0, face: f.face, t: 0, n: 0, act: '', step: 0, s: 1, up: 0, under: 0, dash: 0, walk: 0, out: 0, held: false }); f.cds[f.r.abilities.indexOf('clone')] = a.wait; emit(w, 'clone', { i: f.i, x: f.x }); }
      else if (id === 'shadowhand') { w.palms = w.palms.filter(q => q.by !== f.i || q.ph === 1); w.palms.push({ by: f.i, x: footing(w, foe.x, .7), x0: 0, t: 0, n: 0, ph: 0, twin: !!c }); emit(w, 'inkpool', { i: f.i, x: w.palms.at(-1).x }); }
      else if (id === 'wisp') { const send = (x, y, face, mate) => w.wisps.push({ by: f.i, x, y, vx: face * .09, vy: .10, t: 0, n: 0, ph: 0, mate }); send(f.x + f.face * .6, f.y + 1.5, f.face, false); if (c && !c.under) send(c.x + c.face * .6, c.y + 1.5, c.face, true); emit(w, 'wisp', { i: f.i, x: f.x + f.face * .6, y: f.y + 1.5 }); }
    },
    total: (f, a, id) => id === 'sneak' ? f.path?.up ? f.path.up + a.after : 999 : f.air && a.air ? a.air.total : a.total,
    /** Pressed again, the clone button swaps the two. Below the floor there is no shadow to sink into. */
    which: (w, f, id) => id === 'clone' && mine(w, f) ? 'cloneswap' : id === 'sneak' && f.y < -.2 ? '' : id,
    /** Part of everything a cursed one loses is saved up. */
    bank(d, n, h) { if (d.curse > 0 && h.ability !== 'wisp') d.debt = Math.min(ABILITIES.wisp.most, d.debt + n * ABILITIES.wisp.bank); },
    ult: night,
    run(w) {
      w.clones = w.clones.filter(c => walk(w, c)); w.palms = w.palms.filter(q => palm(w, q)); w.wisps = w.wisps.filter(q => haunt(w, q));
      const q = w.night; if (q) { q.t++; if (w.f[q.by].state !== 'ult' && ++q.out > ULTS.nightswarm.fade) w.night = null; }
    },
  };
}
