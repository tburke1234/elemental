// The rules of Poison: slime on their head, a giant cobra that swims through the floor, a big pool, a huge cloud, and two serpents as big as the map. No graphics in here.
// Everything lives in lists on the world, as plain numbers: slimes (in flight), cobras, puddles, stinks (the clouds), and vipers (the two serpents, one pair at a time).
// On a fighter: venom = how much longer the poison is in them, dose = how strong it is (1 to 3), goo = slime on their head, mire = they are wading through poison, reek = they stand in the cloud, grip 11 = in the jaws of both serpents.
import * as Exact from './exact.js';
import { ABILITIES, CHAIN, ULTS, VENOM } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, sign = x => x >= 0 ? 1 : -1;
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
  // p: which bite this is, n: steps since it came up. x: where it came up, aim: where it looks, to: where it dives in again, next: where it comes up after that. was: the way it took before, for the rest of it that still slides down there.
  function hunt(w, q) {
    const A = ABILITIES.cobra, by = w.f[q.by], foe = other(w, by), E = EDGE - .35; q.t++; q.n++; if (q.out) return ++q.out < A.sink; if (!w.live || by.state === 'ko') { q.out = 1; q.fled = q.n < A.bite; emit(w, 'cobraoff', { x: q.x }); return true; }
    const near = A.bite - q.n; if (near > 0) {
      if (near > A.lock && Math.abs(foe.x - q.x) > .3) q.dir = sign(foe.x - q.x); const want = q.x + q.dir * clamp((foe.x + foe.vx * 6 - q.x) * q.dir, 1.3, A.reach); if (near > A.lock || near > A.snap && Math.abs(want - q.aim) < .5) q.aim = clamp(q.aim + clamp(want - q.aim, -.24, .24), .2 - EDGE, EDGE - .2);
      if (near === A.lock) emit(w, 'cobrahiss', { x: q.x, y: 3, i: q.by, n: q.p }); return true;
    }
    if (near === 0) {
      const last = q.p === A.passes - 1; let res = 'miss'; q.to = clamp(q.aim + q.dir * A.past, -E, E); emit(w, 'cobrasnap', { x: q.aim, y: .8, n: q.p, dir: q.dir });
      if (Math.abs(foe.x - q.aim) < A.r && foe.y < A.tall && foe.y > -.4 && loose(foe) && foe.back <= 0) { const low = FLOORED.has(foe.state) && !foe.juggle; if (!low || foe.state === 'down' || foe.state === 'getup') res = strike(w, by, foe, K('cobra', { dmg: A.dmg[q.p], away: q.dir, ...(last ? A.last : { stun: A.stun, push: .02 }) })); }
      if (res === 'hit') { infect(w, by, foe); w.stop = Math.max(w.stop, last ? 10 : 6); } q.got = res === 'hit' ? q.p + 1 : 0;
    } else if (near === -A.dive) {
      emit(w, 'cobradive', { x: q.to, dir: q.dir }); if (q.p === A.passes - 1) { q.out = 1; return true; }
      let x = foe.x + q.dir * A.behind; if (Math.abs(x) > EDGE - .5) x = foe.x - q.dir * A.behind; q.next = footing(w, x, .5);
    } else if (near === -A.under) { q.was = { x: q.x, aim: q.aim, to: q.to, dir: q.dir }; q.p++; q.n = 0; q.x = q.next; q.dir = sign(foe.x - q.x); q.aim = q.x + q.dir * 2; emit(w, 'cobraup', { i: q.by, x: q.x, n: q.p }); }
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

  // ---------- Poison Cloud ----------
  function drift(w, q) {
    const A = ABILITIES.poisoncloud, by = w.f[q.by], foe = other(w, by); q.t++; if (q.out) return ++q.out < A.fade; if (!w.live || by.state === 'ko' || foe.state === 'ko') { q.out = 1; return true; }
    q.r = A.small + (A.r - A.small) * ease(q.t / A.grow); const dx = foe.x - q.x, E = EDGE - .8; q.vx += (clamp(dx * .03, -A.v, A.v) - q.vx) * .055; q.x = clamp(q.x + q.vx, -E, E); q.y += (0 - q.y) * .06;
    if (Math.abs(dx) < q.r && foe.y < q.y + A.tall && foe.y > -.4 && loose(foe) && foe.back <= 0) {
      foe.reek = Math.max(foe.reek, 24); if (!q.n++) { if (q.t < A.grow && foe.inv <= 0 && !FLOORED.has(foe.state) && strike(w, by, foe, K('poisoncloud', { ...A.first, away: sign(q.vx) })) === 'hit') infect(w, by, foe); }
      if (q.n % A.every === 0) sting(w, by, foe, A.dmg, 'poisoncloud'); if (q.n % A.strong === 30) infect(w, by, foe);
    }
    if (q.t >= A.time) { q.out = 1; emit(w, 'reekoff', { x: q.x }); } return true;
  }

  // ---------- Twin Serpents ----------
  // s: the left one and the right one, aim: where each of them looks, hit: the last one that landed. x: where they strike together. got: they have them
  function vipers(w, f) {
    const u = ULTS.twinserpents, t = f.t, foe = other(w, f); f.vx = f.vy = 0; f.inv = 999;
    if (t === 1) { if (w.vipers && !w.vipers.out) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; } w.vipers = { by: f.i, t: 0, n: 0, out: 0, x: clamp(foe.x, 1 - EDGE, EDGE - 1), got: false, half: false, wet: 0, s: [{ aim: -2.5, hit: 0 }, { aim: 2.5, hit: 0 }] }; emit(w, 'viperscall', { i: f.i, x: f.x }); }
    const q = w.vipers, n = ++q.n, KU = { kind: 'ability', ability: 'twinserpents', ult: true, step: -1, chip: u.blocked, guard: 30 }, open = () => loose(foe) && foe.back <= 0 && foe.y > -.4, free = () => { if (foe.grip === 11) { foe.grip = 0; foe.t = 0; foe.vy = 0; } };
    const done = () => { f.inv = 0; free(); set(f, 'idle'); emit(w, 'vipersoff', { i: f.i }); }; if (!w.live) return done(); if (n < u.both && Math.abs(foe.x - f.x) > .4) f.face = sign(foe.x - f.x);
    if (n === u.rise) emit(w, 'vipersrise', { i: f.i }); if (n === u.breathe) emit(w, 'vipersbreathe', { i: f.i });
    if (n > u.gas && n < u.burst && foe.grip !== 11 && Math.abs(foe.x) < EDGE + .4 && open()) { foe.reek = Math.max(foe.reek, 24); if (++q.wet % u.every === 0) sting(w, f, foe, u.tick, 'twinserpents'); if (q.wet % u.strong === 20) infect(w, f, foe); }
    // one after the other
    const k = u.bites.findIndex(b => n <= b), b = u.bites[k]; if (k >= 0) {
      const side = k % 2, S = q.s[side], near = b - n; if (near > u.lock) S.aim = clamp(S.aim + clamp(foe.x + foe.vx * 6 - S.aim, -.20, .20), .3 - EDGE, EDGE - .3); if (near === u.lock) emit(w, 'viperhiss', { side, x: S.aim });
      if (near === 0) { emit(w, 'vipersnap', { side, x: S.aim }); if (Math.abs(foe.x - S.aim) < u.r && foe.y < u.tall && open() && strike(w, f, foe, { ...KU, dmg: u.bite, stun: u.stun, push: .03, away: side ? -1 : 1 }) === 'hit') { S.hit = b; infect(w, f, foe); w.stop = Math.max(w.stop, 7); } }
    }
    // and both at once
    if (n > u.bites.at(-1) && n <= u.both) {
      const near = u.both - n; if (near > u.lock) q.x = clamp(q.x + clamp(foe.x + foe.vx * 6 - q.x, -.20, .20), 1 - EDGE, EDGE - 1); if (near === u.lock) emit(w, 'viperhiss', { side: 2, x: q.x });
      if (near === 0) { emit(w, 'vipersclash', { x: q.x }); w.stop = Math.max(w.stop, 9); if (Math.abs(foe.x - q.x) < u.wide && foe.y < u.tall + .4 && open()) { q.half = foe.state === 'guard'; const heavy = armored(foe), res = strike(w, f, foe, { ...KU, dmg: Math.round(u.clash * (q.half ? u.blocked : 1)), knock: .01, up: .02, grab: true }); if (res === 'hit' && !heavy && foe.state === 'launch') { q.got = true; foe.grip = 11; foe.spin = false; emit(w, 'viperscaught', { i: foe.i, x: q.x }); } } }
    }
    if (n > u.both && n < u.burst && q.got) {
      if (foe.state !== 'launch') q.got = false; else {
        const hold = () => { const m = n - u.both, up = ease(m / 18); foe.x += clamp(q.x + .20 * Exact.sin(m * .55) * up - foe.x, -.14, .14); foe.y += (1.25 * up + .10 * Exact.sin(m * .8) - foe.y) * .30; foe.vx = 0; foe.vy = G; foe.grip = 11; foe.t = Math.min(foe.t, 9); }; hold();
        if (u.chews.includes(n)) { const d = Math.min(Math.round(u.chew * (q.half ? u.blocked : 1)), Math.ceil(foe.hp) - 1); emit(w, 'viperschew', { x: q.x, y: foe.y + 1 }); if (d > 0) strike(w, f, foe, { ...KU, dmg: d, knock: .01, up: .01, small: true, grab: true, stun: 9 }); hold(); }
      }
    }
    if (n === u.burst) {
      const got = q.got && foe.state === 'launch', d = Math.abs(foe.x - q.x), L = got ? u.last : d < u.near ? u.close : u.far; free(); emit(w, 'vipersburst', { x: q.x, i: f.i }); w.stop = Math.max(w.stop, 15); q.got = false;
      if (Math.abs(foe.x) < EDGE + 1 && open()) { const half = got && q.half; if (strike(w, f, foe, { ...KU, ...L, dmg: Math.round(L.dmg * (half ? u.blocked : 1)), grab: got, spin: true, away: d > .3 ? sign(foe.x - q.x) : -sign(q.x || f.face) }) === 'hit') infect(w, f, foe, 3); }
    }
    if (n >= u.total) done();
  }

  return {
    use(w, f, foe, a, id) {
      const A = f.air && a.air ? { ...a, ...a.air } : a; if (f.air && a.air && f.t <= A.at + 4) f.float = 2; if (f.t === 1) emit(w, 'venomcast', { i: f.i, id }); if (f.t < A.at) f.face = sign(foe.x - f.x); if (f.t !== A.at) return;
      if (id === 'slimehat') { const x = f.x + f.face * .7, y = f.y + 1.75, T = clamp(Math.abs(foe.x - x) / a.v, 12, 40), tx = foe.x + clamp(foe.vx * T * .5, -1.2, 1.2), ty = foe.y + 1.7; w.slimes.push({ by: f.i, x, y, vx: (tx - x) / T, vy: (ty - y) / T + a.g * T / 2, t: 0 }); emit(w, 'slimeoff', { i: f.i, x, y }); }
      else if (id === 'cobra') { w.cobras = w.cobras.filter(q => q.by !== f.i); const x = footing(w, f.x - f.face * .95, .5); w.cobras.push({ by: f.i, t: 0, p: 0, n: 0, x, dir: f.face, aim: x + f.face * 2.4, to: 0, next: 0, was: null, out: 0, fled: false, got: 0 }); emit(w, 'cobraup', { i: f.i, x, n: 0 }); }
      else if (id === 'poisonpool') { const x = f.x + f.face * .6, y = f.y + 1.75; if (f.air) { const dx = clamp(foe.x - x, -3.4, 3.4), l = Exact.hypot(dx, y) || 1; w.globs.push({ by: f.i, x, y, vx: dx / l * A.v, vy: -y / l * A.v, t: 0, air: true }); } else { const tx = footing(w, clamp(foe.x + foe.vx * 14, f.x - a.far, f.x + a.far), .7), T = clamp(Math.abs(tx - x) / a.v, 20, 44); w.globs.push({ by: f.i, x, y, vx: (tx - x) / T, vy: -y / T + a.g * T / 2, t: 0, air: false }); } emit(w, 'globoff', { i: f.i, x, y }); }
      else if (id === 'poisoncloud') { for (const q of w.stinks) if (q.by === f.i && !q.out) q.out = 1; w.stinks.push({ by: f.i, x: f.x + f.face * .9, y: f.y, vx: f.face * a.blow, t: 0, n: 0, r: a.small, out: 0 }); emit(w, 'reekout', { i: f.i, x: f.x + f.face * .8, y: f.y + 1.5 }); }
    },
    total: (f, a) => f.air && a.air ? a.air.total : a.total,
    /** Wading through poison is slow. */
    drag: (f, n = 1) => f.mire > 0 ? 1 - VENOM.slow * n : 1,
    ult: vipers,
    run(w) {
      w.slimes = w.slimes.filter(q => blob(w, q)); w.cobras = w.cobras.filter(q => hunt(w, q)); w.globs = w.globs.filter(q => glob(w, q)); w.puddles = w.puddles.filter(p => wade(w, p)); w.stinks = w.stinks.filter(q => drift(w, q));
      for (const f of w.f) {
        if (f.mire > 0) f.mire--; if (f.reek > 0) f.reek--; if (f.state === 'ko' || !w.live) { f.venom = f.dose = f.goo = 0; continue; } const by = other(w, f);
        if (f.goo > 0) { f.goo--; if (f.goo % ABILITIES.slimehat.every === 1) sting(w, by, f, ABILITIES.slimehat.tick, 'slimehat', f.y + 1.9); if (!f.goo) emit(w, 'gooff', { i: f.i, x: f.x, y: f.y + 1.9 }); }
        if (f.venom > 0) { f.venom--; if (--f.pulse <= 0) { f.pulse = VENOM.every; sting(w, by, f, VENOM.dmg[f.dose - 1] || 1, 'venom'); } if (!f.venom) f.dose = 0; }
      }
      const q = w.vipers; if (q) { q.t++; if (w.f[q.by].state !== 'ult' && ++q.out > ULTS.twinserpents.fade) w.vipers = null; }
    },
  };
}
