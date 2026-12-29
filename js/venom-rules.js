// The rules of Poison: slime on their head, a giant cobra, a pool that grows, a cloud that follows them, and the king of all slimes. No graphics in here.
// Everything lives in lists on the world, as plain numbers: slimes (in flight), cobras, puddles, stinks (the clouds), and king (one at a time).
// On a fighter: venom = how much longer the poison is in them, dose = how strong it is (1 to 3), goo = slime on their head, mire = they are wading through poison, reek = they stand in the cloud, grip 11 = inside the slime.
import * as Exact from './exact.js';
import { ABILITIES, CHAIN, ULTS, VENOM } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, sign = x => x >= 0 ? 1 : -1;
/** Where the head of the cobra is, n steps into a bite: 0 = reared up, 1 = down on them. */
export function lunge(q) {
  const A = ABILITIES.cobra, t = q.t; let k = 0; for (const b of A.bites) { const d = t - b; if (d > -A.snap && d <= 0) k = Math.max(k, Exact.cube((d + A.snap) / A.snap)); else if (d > 0 && d < A.back) k = Math.max(k, 1 - ease((d - 5) / (A.back - 5))); else if (d > -A.lock && d <= -A.snap) k = Math.min(k, -.16 * ease((d + A.lock) / (A.lock - A.snap))); } return k;
}

export function venomRules({ strike, hurt, set, emit, other, over, footing, clamp, armored, EDGE, G, FLOORED }) {
  const slot = (f, id) => f.r.abilities.indexOf(id), loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  /** It only takes health. It never stops them, and it is not part of a combo. */
  const sting = (w, by, d, n, ability, y = d.y + 1.5) => { if (!w.live || d.hp <= 0 || !loose(d) || d.back > 0) return; n = Math.max(1, Math.round(n * (d.state === 'guard' ? .5 : 1))); if (!d.chain) by.combo = 0; d.lastHit = w.frame; emit(w, 'venomtick', { x: d.x, y, dmg: n, i: d.i, by: by.i, ability }); hurt(w, d, by, n, { ability, knock: .5 }); };
  /** More poison in them: it gets stronger up to three times, and starts again from the beginning. */
  const infect = (w, by, d, n = 1) => { if (d.hp <= 0 || !w.live) return; const was = d.dose; d.dose = Math.min(VENOM.most, d.dose + n); if (!d.venom) d.pulse = VENOM.every; d.venom = VENOM.time; if (d.dose > was) emit(w, 'venomed', { i: d.i, x: d.x, y: d.y + 1.2, n: d.dose }); };

  // ---------- Slime Hat ----------
  function blob(w, q) {
    const A = ABILITIES.slimehat, by = w.f[q.by], foe = other(w, by); q.t++; q.vy -= A.g; q.x += q.vx; q.y += q.vy; const dx = foe.x - q.x; if (q.t > 6 && loose(foe)) q.vx += clamp(dx * .012 - q.vx * .05, -.008, .008);
    if (Math.abs(dx) < .66 && q.y > foe.y - .1 && q.y < foe.y + 2.3 && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe)) {
      const res = strike(w, by, foe, K('slimehat', { dmg: A.dmg, stun: A.stun, push: .02, away: sign(q.vx) })); if (res === 'hit') { foe.goo = A.time; infect(w, by, foe); emit(w, 'slimed', { i: foe.i, x: foe.x, y: foe.y + 1.8 }); } if (res !== 'miss') { if (res === 'blocked') emit(w, 'slimesplat', { x: q.x, y: q.y }); return false; }
    }
    if (q.y < .14 && over(w, q.x, 0)) { emit(w, 'slimesplat', { x: q.x, y: .1 }); return false; } return q.y > -7;
  }

  // ---------- Giant Cobra ----------
  function hunt(w, q) {
    const A = ABILITIES.cobra, by = w.f[q.by], foe = other(w, by); q.t++; if (q.out) return ++q.out < A.sink; if (!w.live || by.state === 'ko') { q.out = 1; emit(w, 'cobraoff', { x: q.x }); return true; }
    const b = A.bites.find(b => q.t <= b), near = b - q.t; if (b === undefined) { if (q.t > A.bites.at(-1) + A.back) { q.out = 1; emit(w, 'cobraoff', { x: q.x }); } return true; }
    if (near > A.snap && near < A.bites[1] - A.bites[0] - A.back * .55) q.dir = sign(foe.x - q.x); const want = q.x + q.dir * clamp((foe.x + foe.vx * 6 - q.x) * q.dir, 1.5, A.reach); if (near > A.lock || near > A.snap && Math.abs(want - q.aim) < .5) q.aim = clamp(q.aim + clamp(want - q.aim, -.24, .24), .2 - EDGE, EDGE - .2);
    if (near === A.lock) emit(w, 'cobrahiss', { x: q.x, y: 3, i: q.by, n: A.bites.indexOf(b) });
    if (near === 0) {
      const n = A.bites.indexOf(b), last = n === A.bites.length - 1; let res = 'miss'; emit(w, 'cobrasnap', { x: q.aim, y: .8, n, dir: q.dir });
      if (Math.abs(foe.x - q.aim) < A.r && foe.y < A.tall && foe.y > -.4 && loose(foe) && foe.back <= 0) { const low = FLOORED.has(foe.state) && !foe.juggle; if (!low || foe.state === 'down' || foe.state === 'getup') res = strike(w, by, foe, K('cobra', { dmg: A.dmg[n], away: q.dir, ...(last ? A.last : { stun: A.stun, push: .02 }) })); }
      if (res === 'hit') { infect(w, by, foe); w.stop = Math.max(w.stop, last ? 10 : 6); } q.got = res === 'hit' ? n + 1 : 0;
    }
    return true;
  }

  // ---------- Poison Pool ----------
  function glob(w, q) {
    const A = ABILITIES.poisonpool, by = w.f[q.by], foe = other(w, by); q.t++; q.vy -= A.g; q.x += q.vx; q.y += q.vy; const land = q.y < .12 && over(w, q.x, 0);
    if (!q.air && !land && Math.abs(foe.x - q.x) < .6 && q.y > foe.y && q.y < foe.y + 1.7 && loose(foe) && foe.inv <= 0 && foe.state !== 'guard') { strike(w, by, foe, K('poisonpool', { dmg: A.dmg, stun: 12, push: 0, small: true, away: sign(q.vx) })); infect(w, by, foe); q.vx *= .2; q.vy = -.12; }
    if (land) {
      emit(w, 'poolsplash', { x: q.x, air: q.air, i: q.by }); if (q.air && Math.abs(foe.x - q.x) < A.air.r && foe.y < 1.5 && foe.y > -.4 && loose(foe) && foe.back <= 0 && strike(w, by, foe, K('poisonpool', { ...A.air.splash, away: sign(foe.x - q.x) })) === 'hit') infect(w, by, foe);
      for (const p of w.puddles) if (p.by === q.by) p.t = Math.max(p.t, p.time - 24); w.puddles.push({ by: q.by, x: footing(w, q.x, .5), t: 0, r: .3, top: q.air ? A.air.size : A.size, time: q.air ? A.air.time : A.time, wet: 0 }); return false;
    }
    return q.y > -7;
  }
  function wade(w, p) {
    const A = ABILITIES.poisonpool, by = w.f[p.by], foe = other(w, by); p.t++; const old = p.t > p.time - 24; p.r = p.top * ease(.25 + p.t / A.grow) * (old ? Math.max(0, (p.time - p.t) / 24) : 1); if (!w.live && !old) p.t = p.time - 24;
    if (!old && Math.abs(foe.x - p.x) < p.r + .1 && foe.y < .2 && foe.y > -.2 && loose(foe) && foe.back <= 0 && foe.state !== 'ko') { foe.mire = 8; if (p.wet++ % A.every === 4) sting(w, by, foe, A.tick, 'poisonpool', foe.y + .8); if (p.wet % A.strong === 10) infect(w, by, foe); }
    return p.t < p.time;
  }

  // ---------- Stink Cloud ----------
  function drift(w, q) {
    const A = ABILITIES.stinkcloud, by = w.f[q.by], foe = other(w, by); q.t++; if (q.out) return ++q.out < 40; if (!w.live || by.state === 'ko' || foe.state === 'ko') { q.out = 1; return true; }
    const dx = foe.x - q.x, dy = Math.max(1, foe.y + 1.15) - q.y, l = Math.max(.01, Exact.hypot(dx, dy)), v = Math.min(A.v * Math.min(1, .35 + q.t / 60), l * .12); q.vx += (dx / l * v - q.vx) * .07; q.vy += (dy / l * v - q.vy) * .07; q.x += q.vx; q.y += q.vy;
    const on = l < A.r && loose(foe) && foe.back <= 0; if (on) { q.n++; foe.reek = Math.max(foe.reek, 24); if (q.n % A.every === 6) sting(w, by, foe, A.dmg, 'stinkcloud'); if (q.n % A.strong === 20) infect(w, by, foe); }
    if (q.bite) { if (++q.bite < A.shut) return true; emit(w, 'stinkbite', { x: q.x, y: q.y, i: q.by }); if (l < A.r + .25 && loose(foe) && strike(w, by, foe, K('stinkcloud', { ...A.last, away: sign(foe.x - by.x) })) === 'hit') infect(w, by, foe); q.out = 1; return true; }
    if (q.n >= A.full || q.t >= A.time && on) { q.bite = 1; emit(w, 'stinkgape', { x: q.x, y: q.y, i: q.by }); } else if (q.t >= A.time) { q.out = 1; emit(w, 'stinkoff', { x: q.x, y: q.y }); } return true;
  }

  // ---------- King Slime ----------
  // ph 0: it wells up under him. 1: it hops after them. 2: the big jump. 3: it has them. 4: it melts away
  function king(w, f) {
    const u = ULTS.kingslime, t = f.t, foe = other(w, f); f.vx = f.vy = 0; f.inv = 999;
    if (t === 1) { if (w.king && !w.king.out) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; } w.king = { by: f.i, t: 0, ph: 0, n: 0, hop: 0, x: footing(w, f.x, 1), y: 0, x0: 0, to: 0, out: 0, half: false, sq: 0, gulp: 0, fx: 0 }; emit(w, 'kingcall', { i: f.i, x: f.x }); }
    const q = w.king, n = ++q.n, go = ph => { q.ph = ph; q.n = 0; }, top = k => { f.x += clamp(q.x - f.x, -.3, .3); f.y += (q.y + u.tall * k - f.y) * .35; }, KU = { kind: 'ability', ability: 'kingslime', ult: true, step: -1 };
    const done = () => { f.inv = 0; f.x = footing(w, f.x, .3); f.jumps = 1; f.airDash = false; if (f.y <= .02) f.y = 0; f.vy = .06; if (foe.grip === 11) { foe.grip = 0; foe.t = 0; foe.vy = 0; } set(f, 'idle'); emit(w, 'kingoff', { x: q.x, y: q.y, i: f.i }); };
    if (!w.live && q.ph !== 4) return done(); if (f.face !== sign(foe.x - q.x) && Math.abs(foe.x - q.x) > .4) f.face = sign(foe.x - q.x);
    if (q.ph === 0) { top(ease((n - 8) / 26)); if (n === 8) emit(w, 'kingrise', { x: q.x, i: f.i }); if (n >= u.rise) go(1); return; }
    if (q.ph === 1) {
      top(1); if (n === 1) { emit(w, 'kingready', { x: q.x, n: q.hop }); q.x0 = q.x; } if (n < u.ready) { q.to = footing(w, foe.x + foe.vx * 8, .9); return; } if (n === u.ready) emit(w, 'kinghop', { x: q.x, n: q.hop });
      const k = (n - u.ready) / u.air; if (k < 1) { q.x = q.x0 + (q.to - q.x0) * k; q.y = 4 * u.high * k * (1 - k); return; }
      if (q.y > 0 || n === u.ready + u.air) { q.x = q.to; q.y = 0; q.hop++; emit(w, 'kingland', { x: q.x, n: q.hop, i: f.i }); w.stop = Math.max(w.stop, 5); if (Math.abs(foe.x - q.x) < u.wide && foe.y < u.clear && foe.y > -.4 && loose(foe) && foe.back <= 0) press(w, f, foe, q, u); }
      if (n >= u.ready + u.air + u.rest) go(q.hop < u.hops ? 1 : 2); return;
    }
    if (q.ph === 2) {
      if (n === 1) { emit(w, 'kingready', { x: q.x, n: 9 }); q.x0 = q.x; } if (n < u.crouch) return top(1); if (n === u.crouch) emit(w, 'kingleap', { x: q.x, i: f.i }); const m = n - u.crouch;
      if (m < u.hang - u.lock) q.to = footing(w, q.to + clamp(foe.x - q.to, -.12, .12), 1); if (m === u.hang - u.lock) emit(w, 'kinglock', { x: q.to }); if (m < u.hang) { q.y = u.sky * ease(m / 24); q.x += (q.to - q.x) * .08; return top(1); }
      const k = (m - u.hang) / u.fall; q.x = q.to; q.y = u.sky * Math.max(0, 1 - k * k); top(1); if (k < 1) return; q.y = 0; q.hop++; emit(w, 'kingcrash', { x: q.x, i: f.i }); w.stop = Math.max(w.stop, 12);
      const near = Math.abs(foe.x - q.x) < u.wide + .15 && foe.y < u.clear + .5 && foe.y > -.4 && loose(foe) && foe.back <= 0; if (near) { q.half = foe.state === 'guard'; q.heavy = armored(foe); const res = strike(w, f, foe, { ...KU, dmg: Math.round(u.crash * (q.half ? u.blocked : 1)), knock: .01, up: .02, grab: true }); if (res === 'hit' && !q.heavy && foe.state === 'launch') { foe.grip = 11; foe.spin = false; emit(w, 'kinggulp', { i: foe.i, x: q.x }); return go(3); } } return go(4);
    }
    if (q.ph === 3) {
      top(1); if (foe.state !== 'launch') return go(4); const hold = () => { foe.x += clamp(q.x + .16 * Exact.sin(n * .11) - foe.x, -.12, .12); foe.y += (u.inside + .10 * Exact.sin(n * .17) - foe.y) * .30; foe.vx = 0; foe.vy = G; foe.grip = 11; foe.t = Math.min(foe.t, 9); }; hold();
      if (u.gulps.includes(n)) { q.gulp = n; const d = Math.min(Math.round(u.gulp * (q.half ? u.blocked : 1)), Math.ceil(foe.hp) - 1); emit(w, 'kingchew', { x: q.x, y: foe.y + 1, n: u.gulps.indexOf(n) }); if (d > 0) strike(w, f, foe, { ...KU, dmg: d, knock: .01, up: .01, small: true, grab: true, stun: 9 }); hold(); }
      if (n >= u.spit) { const s = q.x > .8 ? -1 : q.x < -.8 ? 1 : f.face; foe.grip = 0; foe.x = clamp(q.x + s * .7, .3 - EDGE, EDGE - .3); emit(w, 'kingspit', { x: foe.x, y: foe.y + 1, i: f.i, dir: s }); strike(w, f, foe, { ...KU, ...u.last, dmg: Math.round(u.last.dmg * (q.half ? u.blocked : 1)), grab: true, spin: true, away: s }); infect(w, f, foe, 3); w.stop = Math.max(w.stop, 14); go(4); }
      return;
    }
    f.y += (Math.max(0, u.tall * (1 - ease(n / u.melt))) - f.y) * .4; f.inv = n < u.melt * .5 ? 999 : 8; if (n >= u.melt) done();
  }
  /** It lands on them: flat as a pancake, but only for a moment. */
  function press(w, f, foe, q, u) {
    const guard = foe.state === 'guard', heavy = armored(foe); if (!guard && !heavy) { foe.y = 0; foe.vy = 0; } const res = strike(w, f, foe, { kind: 'ability', ability: 'kingslime', ult: true, step: -1, dmg: u.dmgs, stun: u.flat, push: 0, chip: u.blocked, guard: 30, grab: !guard });
    if (res === 'hit' && foe.state === 'hit') { foe.flat = u.flat; foe.flatN = foe.hitN; foe.vx = 0; infect(w, f, foe); }
  }

  return {
    use(w, f, foe, a, id) {
      const A = f.air && a.air ? { ...a, ...a.air } : a; if (f.air && a.air && f.t <= A.at + 4) f.float = 2; if (f.t === 1) emit(w, 'venomcast', { i: f.i, id }); if (f.t < A.at) f.face = sign(foe.x - f.x); if (f.t !== A.at) return;
      if (id === 'slimehat') { const x = f.x + f.face * .7, y = f.y + 1.75, T = clamp(Math.abs(foe.x - x) / a.v, 12, 40), tx = foe.x + clamp(foe.vx * T * .5, -1.2, 1.2), ty = foe.y + 1.7; w.slimes.push({ by: f.i, x, y, vx: (tx - x) / T, vy: (ty - y) / T + a.g * T / 2, t: 0 }); emit(w, 'slimeoff', { i: f.i, x, y }); }
      else if (id === 'cobra') { w.cobras = w.cobras.filter(q => q.by !== f.i); const x = footing(w, f.x - f.face * .95, .5); w.cobras.push({ by: f.i, x, dir: f.face, t: 0, aim: x + f.face * 2.4, out: 0, got: 0 }); emit(w, 'cobraup', { i: f.i, x }); }
      else if (id === 'poisonpool') { const x = f.x + f.face * .6, y = f.y + 1.75; if (f.air) { const dx = clamp(foe.x - x, -3.4, 3.4), l = Exact.hypot(dx, y) || 1; w.globs.push({ by: f.i, x, y, vx: dx / l * A.v, vy: -y / l * A.v, t: 0, air: true }); } else { const tx = footing(w, clamp(foe.x + foe.vx * 14, f.x - a.far, f.x + a.far), .7), T = clamp(Math.abs(tx - x) / a.v, 20, 44); w.globs.push({ by: f.i, x, y, vx: (tx - x) / T, vy: -y / T + a.g * T / 2, t: 0, air: false }); } emit(w, 'globoff', { i: f.i, x, y }); }
      else if (id === 'stinkcloud') { for (const q of w.stinks) if (q.by === f.i && !q.out) q.out = 1; w.stinks.push({ by: f.i, x: f.x + f.face * .8, y: f.y + 1.5, vx: f.face * .05, vy: .01, t: 0, n: 0, bite: 0, out: 0 }); emit(w, 'stinkoffly', { i: f.i, x: f.x + f.face * .8, y: f.y + 1.5 }); }
    },
    total: (f, a) => f.air && a.air ? a.air.total : a.total,
    /** Wading through poison is slow. */
    drag: (f, n = 1) => f.mire > 0 ? 1 - VENOM.slow * n : 1,
    ult: king,
    run(w) {
      w.slimes = w.slimes.filter(q => blob(w, q)); w.cobras = w.cobras.filter(q => hunt(w, q)); w.globs = w.globs.filter(q => glob(w, q)); w.puddles = w.puddles.filter(p => wade(w, p)); w.stinks = w.stinks.filter(q => drift(w, q));
      for (const f of w.f) {
        if (f.mire > 0) f.mire--; if (f.reek > 0) f.reek--; if (f.state === 'ko' || !w.live) { f.venom = f.dose = f.goo = 0; continue; } const by = other(w, f);
        if (f.goo > 0) { f.goo--; if (f.goo % ABILITIES.slimehat.every === 1) sting(w, by, f, ABILITIES.slimehat.tick, 'slimehat', f.y + 1.9); if (!f.goo) emit(w, 'gooff', { i: f.i, x: f.x, y: f.y + 1.9 }); }
        if (f.venom > 0) { f.venom--; if (--f.pulse <= 0) { f.pulse = VENOM.every; sting(w, by, f, VENOM.dmg[f.dose - 1] || 1, 'venom'); } if (!f.venom) f.dose = 0; }
      }
      const q = w.king; if (q) { q.t++; if (w.f[q.by].state !== 'ult' && ++q.out > ULTS.kingslime.fade) w.king = null; }
    },
  };
}
