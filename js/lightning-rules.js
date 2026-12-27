// The rules of Lightning: a bolt that hits at once, mines on the floor, a dash that bounces through them, a storm cloud that chases them, and the thunder god. No graphics in here.
// Everything lives in lists on the world, as plain numbers: zaps (the bolts out of his hand), mines, zips (every stretch he flies as a bolt), squalls (storm clouds), strikes (bolts out of the sky, with their circles), thunder (the black sky).
// On a fighter: grip = 3 while he bounces through them, shock = how long the current still runs through them.
import * as Exact from './exact.js';
import { ABILITIES, ULTS } from './data.js';

/** How high he turns round on each pass of the zigzag. The first is where he starts from, the last where he comes down. */
export const TURNS = [.35, 2.5, .8, 2.9, .4, 3.7, 0];

export function lightningRules({ strike, set, emit, other, over, footing, clamp, EDGE, G }) {
  const away = (x, foe) => x > 3.6 ? -1 : x < -3.6 ? 1 : foe.x >= x ? 1 : -1, loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state);
  const jolt = (foe, n) => { if (foe.state === 'hit' || foe.state === 'launch') foe.shock = Math.max(foe.shock, n); };
  // ---------- Zap ----------
  function zap(w, f, foe, a) {
    if (f.t !== (f.air ? a.air.at : a.at)) return; f.face = foe.x >= f.x ? 1 : -1; const near = !foe.gone && Math.abs(foe.x - f.x) < a.reach && Math.abs(foe.y - f.y) < a.high && foe.y > -1.2 && foe.state !== 'ko', q = { by: f.i, t: 0, hit: near, x: near ? foe.x : f.x + f.face * a.reach * .8, y: near ? foe.y + 1.2 : f.y + 1.25, more: [] }; w.zaps.push(q); emit(w, 'zap', { i: f.i, x: q.x, y: q.y, hit: near, sx: f.x, sy: f.y + 1.2 });
    for (const m of w.mines) if (m.by === f.i && m.set && !m.boom && Math.abs(m.x - f.x) < a.reach + 1.5) { q.more.push(m.x); if (!m.fuse || m.fuse > 4) m.fuse = 4; }      // and on to every mine
    if (near && loose(foe) && strike(w, f, foe, { kind: 'ability', ability: 'zap', step: -1, dmg: a.dmg, stun: a.stun, push: a.push, knock: foe.y > .15 ? .35 : 0, up: .07, chip: a.chip, guard: a.guard }) === 'hit') jolt(foe, a.stun - 6);
  }
  // ---------- Spark Mine ----------
  const mine = (w, q) => {
    const M = ABILITIES.sparkmine, by = w.f[q.by], foe = other(w, by); q.t++; if (q.boom) return ++q.boom < 40;
    if (!q.set) {                                  // on its way through the air
      q.x += q.vx; q.vy -= G; q.y += q.vy; q.a -= q.vx * 2.2; if (q.y <= 0 && q.y > -.6 && over(w, q.x, 0)) { q.y = 0; if (q.vy < -.05) { q.vy *= -.34; q.vx *= .45; emit(w, 'mineclank', { x: q.x }); } else { q.set = 1; q.t = 0; q.vx = q.vy = 0; emit(w, 'minedown', { x: q.x, i: q.by }); } } return q.y > -7;
    }
    if (q.fuse) { if (--q.fuse > 0) return true; } else {
      if (w.live && q.t > M.arm && q.t < M.life && Math.abs(foe.x - q.x) < M.near && foe.y < .95 && foe.y > -.3 && !foe.gone && !['launch', 'ko', 'held', 'bubble'].includes(foe.state)) { q.fuse = M.fuse; emit(w, 'beep', { x: q.x }); } return q.t < M.life + 24; }
    q.boom = 1; emit(w, 'mineblast', { x: q.x, i: q.by }); if (w.live && Math.abs(foe.x - q.x) < M.blast && foe.y < M.high && foe.y > -1 && loose(foe) && strike(w, by, foe, { kind: 'ability', ability: 'sparkmine', step: -1, dmg: M.dmg, stun: M.stun, push: M.push, knock: foe.y > .15 ? .4 : 0, up: .12, chip: M.chip, guard: M.guard, away: foe.x >= q.x ? 1 : -1 }) === 'hit') jolt(foe, M.stun - 6); return true;
  };
  // ---------- Zigzag ----------
  function zip(w, f, foe, a) {
    const at = f.air ? a.air.at : a.at, K = { kind: 'ability', ability: 'zigzag', step: -1 }; if (f.t === 1) { f.swept = false; f.path = null; f.last = 0; } if (f.t < at) return;
    const leg = (n, bx, by, len) => { f.path = { n, k: 0, len, ax: f.x, ay: f.y, bx, by, hit: false }; w.zips.push({ by: f.i, ax: f.x, ay: f.y + 1, bx, b: by + 1, k: 0, t: 0, n }); emit(w, 'zip', { i: f.i, x: f.x, y: f.y + 1, n, to: bx }); };
    const out = () => { f.gone = f.through = false; f.inv = 0; f.path = null; f.last = f.t; if (f.y < .05) { f.y = 0; f.air = false; f.jumps = 1; f.airDash = false; } f.vx = f.vy = 0; foe.grip = 0; emit(w, 'zipout', { i: f.i, x: f.x, y: f.y + 1 }); };
    if (f.t === at) { f.gone = f.through = f.air = true; f.inv = 999; const d = (foe.x - f.x) * f.face, far = d > .4 && d < a.reach ? d + 1.35 : a.reach; leg(0, over(w, f.x) ? footing(w, f.x + f.face * far, .4) : clamp(f.x + f.face * far, -EDGE - 2, EDGE + 2), d > 0 && d < a.reach && foe.y > .3 ? foe.y : f.y > .3 && d > 0 ? Math.max(0, Math.min(f.y, foe.y)) : f.y, a.first); emit(w, 'zipin', { i: f.i, x: f.x, y: f.y + 1 }); }
    const p = f.path; if (!p) { if (f.last && f.t > f.last + (f.swept === 'hit' ? 5 : a.miss)) { set(f, 'idle'); f.ab = null; } return; }
    p.k++; const u = p.k / p.len; f.x = p.ax + (p.bx - p.ax) * u; f.y = p.ay + (p.by - p.ay) * u; f.vx = f.vy = 0; const z = w.zips.at(-1); if (z && z.by === f.i) z.k = u;
    if (p.n === 0) {
      if (!f.swept && Math.abs(foe.x - f.x) < .8 && Math.abs(foe.y - f.y) < a.tall && loose(foe)) { f.swept = strike(w, f, foe, { ...K, dmg: a.dmg, knock: .01, up: .06, chip: a.chip, guard: a.guard }); if (f.swept === 'miss') f.swept = false; else if (f.swept === 'hit' && foe.state === 'launch') { foe.shock = 60; w.stop = Math.max(w.stop, 5); } }
      if (p.k >= p.len) { if (f.swept === 'hit' && foe.state === 'launch' && w.live) next(); else { if (f.swept === 'hit') f.swept = 'over'; out(); } } return;
    }
    if (foe.state !== 'launch' || !w.live) { f.x = footing(w, f.x, .4); f.y = 0; return out(); }
    foe.x += (footing(w, foe.x, 1.75) - foe.x) * .12; foe.y += (1.05 - foe.y) * .18; foe.vx = 0; foe.vy = G; foe.shock = 30;
    if (!p.hit && p.k * 2 >= p.len) { p.hit = true; if (p.n < a.passes) strike(w, f, foe, { ...K, grab: true, dmg: a.cut, knock: .01, up: .01, small: true }); else { strike(w, f, foe, { ...K, grab: true, dmg: a.last, knock: a.knock, up: a.up, spin: true, juggle: true, away: away(foe.x, { x: f.x > p.bx ? foe.x - 1 : foe.x + 1 }) }); foe.shock = 40; w.stop = Math.max(w.stop, 9); emit(w, 'zipend', { i: f.i, x: foe.x, y: foe.y + 1 }); } }
    if (p.k >= p.len) { if (p.n < a.passes) next(); else { f.face = foe.x >= f.x ? 1 : -1; out(); } }
    function next() { const n = f.path.n + 1, side = f.x >= foe.x ? -1 : 1, end = n === a.passes; leg(n, end ? footing(w, foe.x + side * 1.25, .3) : foe.x + side * a.wide * (n === a.passes - 1 ? .75 : 1), TURNS[n], end ? a.beat + 1 : a.beat); }
  }
  // ---------- bolts out of the sky: from the storm, and from the thunder god ----------
  const bolt = (w, q) => {
    const by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live && q.t < q.mark) return false;
    if (q.chase && q.t < q.mark - q.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -.2, .2), .2);
    if (q.t === q.mark) {
      emit(w, 'strike', { x: q.x, big: q.big, god: q.god, i: q.by, r: q.r }); const D = q.god ? ULTS.thundergod : ABILITIES.thunderstorm, H = q.big ? q.god ? D.last : D.big : D;
      if (Math.abs(foe.x - q.x) < q.r && foe.y > -1 && loose(foe) && strike(w, by, foe, { kind: 'ability', ability: q.god ? 'thundergod' : 'thunderstorm', step: -1, dmg: H.dmg, stun: D.stun, push: D.push, knock: q.big || q.god ? H.knock : foe.y > .15 ? .3 : 0, up: H.up || .06, spin: q.big, juggle: q.big && !q.god, small: !q.big && !q.god, ult: q.god, breaks: q.god && q.big, chip: q.god ? D.blocked : D.chip, guard: q.god ? q.big ? 999 : 20 : D.guard, away: away(q.x, foe) }) === 'hit') jolt(foe, D.stun);
    }
    return q.t < q.mark + 34;
  };
  // ---------- Thunderstorm ----------
  const cloud = (w, q) => {
    const S = ABILITIES.thunderstorm, by = w.f[q.by], foe = other(w, by), end = 34 + S.n * S.every + 14; q.t++; if (!w.live) q.t = Math.max(q.t, end); q.v += (clamp((foe.x - q.x) * .06, -S.v, S.v) - q.v) * .08; q.x += q.v; q.k = Math.min(1, q.t / 40) * clamp(1 - (q.t - end) / S.fade, 0, 1);
    if (w.live && q.t >= 34 && (q.t - 34) % S.every === 0 && q.n < S.n) { const big = ++q.n === S.n; w.strikes.push({ by: q.by, x: footing(w, foe.x, .2), t: 0, mark: big ? S.big.mark : S.mark, lock: big ? S.lock + 6 : S.lock, r: big ? S.big.r : S.r, chase: true, big, god: false, n: q.n }); emit(w, 'strikemark', { x: foe.x, big }); }
    return q.t < end + S.fade;
  };
  // ---------- Thunder God ----------
  function god(w, f) {
    const u = ULTS.thundergod, t = f.t, foe = other(w, f), last = u.land - u.last.mark, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }; f.vx = f.vy = 0;
    if (t < u.leap) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .3); f.jumps = 1; f.airDash = false; }
    if (t === u.leap) { f.y = 0; w.thunder = { by: f.i, t: 0, k: 0, out: 0, x: f.x }; emit(w, 'godrise', { i: f.i, x: f.x }); }
    if (t > u.leap && t < u.land - 7) { const k = ease((t - u.leap) / (u.top - u.leap)); f.y = u.high * k + .14 * k * Exact.sin(t * .05); f.x += clamp(footing(w, foe.x * .3, 1) - f.x, -.05, .05) * k; f.face = foe.x >= f.x ? 1 : -1; f.from = [f.x, f.y]; }
    const n = (t - u.first) / u.every; if (n >= 0 && n < u.waves && n % 1 === 0) {      // one that follows them, and one on each side
      const put = (x, chase) => w.strikes.push({ by: f.i, x: footing(w, x, .2), t: 0, mark: u.mark, lock: u.lock, r: u.r, chase, big: false, god: true, n }), d = u.apart + .3 * (n * 2 % 3); put(foe.x, true); for (const s of [-1, 1]) { const x = foe.x + s * d; put(Math.abs(x) < EDGE - .2 ? x : foe.x - s * d * 1.8, false); } emit(w, 'godcall', { i: f.i, x: f.x, y: f.y, n });
    }
    if (t === last) { w.strikes.push({ by: f.i, x: footing(w, foe.x, .3), t: -1, mark: u.last.mark, lock: u.last.lock, r: u.last.r, chase: true, big: true, god: true, n: 99 }); emit(w, 'godaim', { i: f.i, x: foe.x }); }
    const q = w.strikes.find(q => q.god && q.big && q.by === f.i && q.t < q.mark); if (t >= u.land - 7 && t < u.land && q && f.from) { const k = (t - u.land + 8) / 8; f.x = f.from[0] + (q.x - f.from[0]) * k; f.y = f.from[1] * (1 - k * k); }
    if (t === u.land) { f.y = 0; f.jumps = 1; emit(w, 'godland', { i: f.i, x: f.x }); w.stop = Math.max(w.stop, 16); } if (t === u.land + 14) f.inv = 0; if (t >= u.total) set(f, 'idle');
  }

  return {
    /** He uses one of his powers. */
    use(w, f, foe, a, id) {
      if (id === 'zap') zap(w, f, foe, a); else if (id === 'zigzag') zip(w, f, foe, a);
      else if (id === 'sparkmine') {
        if (f.t !== (f.air ? a.air.at : a.at)) return; const mine = w.mines.filter(q => q.by === f.i && !q.boom && !q.fuse); if (mine.length >= a.most) mine[0].fuse = 1; f.face = foe.x >= f.x ? 1 : -1;
        w.mines.push({ by: f.i, x: f.x + f.face * .7, y: f.y + 1.35, vx: f.face * (f.air ? a.v * .8 : a.v), vy: f.air ? .02 : a.lift, a: 0, t: 0, set: 0, fuse: 0, boom: 0 }); emit(w, 'minethrow', { i: f.i, x: f.x + f.face * .7, y: f.y + 1.35 });
      } else if (f.t === a.at) { for (const q of w.squalls) if (q.by === f.i) { q.n = 99; q.t = Math.max(q.t, 48 + a.n * a.every); } w.squalls.push({ by: f.i, x: clamp(f.x + f.face * 1.5, 1 - EDGE, EDGE - 1), t: 0, v: 0, k: 0, n: 0 }); emit(w, 'stormcall', { i: f.i, x: f.x }); }
    },
    ult: god,
    run(w) {
      for (const f of w.f) { if (f.shock > 0) f.shock = f.state === 'hit' || f.state === 'launch' ? f.shock - 1 : 0; if (f.state === 'ability' && f.ab === 'zigzag' && f.gone && f.swept === 'hit' && w.f[1 - f.i].state === 'launch') w.f[1 - f.i].grip = 3; }
      w.zaps = w.zaps.filter(q => ++q.t < ABILITIES.zap.stay); w.zips = w.zips.filter(q => { const f = w.f[q.by]; if (q.k < 1 && !(f.state === 'ability' && f.ab === 'zigzag' && f.gone && w.zips.at(-1) === q)) q.k = 1; return ++q.t < 34; });
      w.mines = w.mines.filter(q => mine(w, q)); w.squalls = w.squalls.filter(q => cloud(w, q)); w.strikes = w.strikes.filter(q => bolt(w, q));
      const g = w.thunder; if (g) { const f = w.f[g.by]; g.t++; if (f.state === 'ult' && f.t < ULTS.thundergod.land + 6 && w.live) g.k = Math.min(1, g.k + .028); else { g.k = Math.max(0, g.k - .03); if (++g.out > 46) w.thunder = null; } }
    },
  };
}
