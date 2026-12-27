// The rules of Metal: a saw that comes back, steel plates he wears, a steel ball he turns into, an anvil out of the sky, and a sword as long as the map. No graphics in here.
// Everything lives in lists on the world, as plain numbers: saws, anvils, sword.
// On a fighter: plate = how long he still wears his iron skin, flat = how long he is still squashed (flatN: by which hit), v = how fast the ball rolls, rest = how soon it can hit again.
import * as Exact from './exact.js';
import { ABILITIES, ULTS } from './data.js';

const PI = Math.PI, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
/** Where the giant sword is, t steps into it. yaw: which way it points, seen from above (0 = the way he faces, a quarter turn = away from the camera), pitch: how far it points up, y: how high the hilt is, x: how far in front of him, flat: 1 = the blade lies flat, 0 = its edge points down. */
export function swordAt(t, cut = 1) {
  const u = ULTS.giantsword, D = PI / 180, R = o => ({ yaw: 90 * D, pitch: 0, y: .42, x: .62, flat: 1, ...o });
  if (t < u.up) return R({ yaw: 0, pitch: 90 * D, flat: 0, x: .56, y: -u.long - 1.4 + (u.long + 2.6) * (1 - Exact.cube(1 - Math.max(0, Math.min(1, (t - u.grip) / (u.up - u.grip))))) });
  if (t < u.low) { const k = ease((t - u.up) / (u.low - u.up)); return R({ yaw: 90 * D * ease(k * 1.4), pitch: 90 * D * (1 - k), y: mix(1.2, .42, k), flat: k, x: mix(.56, .62, k) }); }
  if (t <= u.low + u.turn) { const k = (t - u.low) / u.turn; return R({ yaw: (90 - 360 * mix(k, ease(k), .55)) * D }); }
  if (t < u.high) { const k = ease((t - u.low - u.turn) / (u.high - u.low - u.turn)); return R({ yaw: mix(90, 206, k) * D, y: mix(.42, 2.05, k), x: mix(.62, .40, k) }); }
  if (t <= u.high + u.back) { const k = (t - u.high) / u.back; return R({ yaw: mix(206, -26, mix(k, ease(k), .5)) * D, y: 2.05, x: .40 }); }
  const top = cut > 0 ? 104 : 76; if (t < u.land - 13) { const k = ease((t - u.high - u.back) / (u.aim - u.high - u.back)); return R({ yaw: -26 * D * (1 - k), pitch: mix(0, top, k) * D, y: mix(2.05, 2.12, k), x: mix(.40, cut > 0 ? -.05 : .05, k), flat: 1 - k }); }
  const k = Math.max(0, Math.min(1, (t - u.land + 13) / 13)); return R({ yaw: 0, pitch: mix(top, cut > 0 ? 0 : 180, k * k) * D, y: mix(2.12, .34, k * k), x: mix(cut > 0 ? -.05 : .05, cut > 0 ? .74 : -.74, k), flat: 0 });
}

export function metalRules({ strike, set, emit, other, over, aloft, footing, clamp, EDGE }) {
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
  // ---------- Giant Sword ----------
  function sword(w, f) {
    const u = ULTS.giantsword, t = f.t, foe = other(w, f), K = { kind: 'ability', ability: 'giantsword', step: -1, ult: true, breaks: true, spin: true, chip: u.blocked }; f.vx = f.vy = 0; if (t < u.grip) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .8); f.jumps = 1; f.airDash = false; }
    if (t === u.grip) { f.y = 0; w.sword = { by: f.i, x: f.x, dir: f.face, cut: 0, t, out: 0 }; emit(w, 'swordrise', { i: f.i, x: f.x }); } const q = w.sword; if (!q || q.by !== f.i) { if (t > u.grip) { f.inv = 0; set(f, 'idle'); } return; } q.t = t;
    if (t === u.up) emit(w, 'swordup', { i: f.i, x: f.x }); if (t === u.low) emit(w, 'swordswing', { i: f.i, x: f.x, low: true }); if (t === u.high) emit(w, 'swordswing', { i: f.i, x: f.x }); if (t === u.lift) emit(w, 'swordlift', { i: f.i, x: f.x });
    const low = t > u.low && t <= u.low + u.turn, high = t > u.high && t <= u.high + u.back;
    if (low || high) {                             // the moment the blade comes past the map on one side
      const a = Math.floor(swordAt(t - 1).yaw / PI), b = Math.floor(swordAt(t).yaw / PI); if (a !== b) {
        const side = Math.max(a, b) % 2 ? -q.dir : q.dir; emit(w, 'swordpass', { x: f.x + side * 2, low, side });
        if (loose(foe) && (foe.x - f.x) * side > -.25 && foe.y > -1 && (low ? foe.y < u.clear : foe.y > u.duck && foe.y < 4.4)) strike(w, f, foe, { ...K, dmg: u.dmg, knock: u.knock, up: low ? u.upward : .06, guard: 70, away: side });
      }
    }
    if (t < u.aim && t > u.high + u.back) { q.cut = foe.x >= f.x ? 1 : -1; f.face = q.cut; } if (t === u.aim) emit(w, 'swordaim', { x: f.x, dir: q.cut });
    if (t === u.land) { emit(w, 'swordland', { i: f.i, x: f.x, dir: q.cut }); if (loose(foe) && (foe.x - f.x) * q.cut > .3 && foe.y > -1) strike(w, f, foe, { ...K, dmg: u.spikeDmg, knock: 1, up: .17, guard: 999, away: q.cut }); w.stop = Math.max(w.stop, 18); } if (t === u.land + 14) f.inv = 0; if (t >= u.total) set(f, 'idle');
  }

  return {
    /** He uses one of his powers. inp: what he is pressing, to steer the ball. */
    use(w, f, foe, a, id, inp) {
      if (id === 'sawblade') saw(w, f, foe, a); else if (id === 'ironskin') skin(w, f, a); else if (id === 'platebreak') blast(w, f, foe, a); else if (id === 'steelball') ball(w, f, foe, a, inp);
      else if (f.t === a.at) { w.anvils.push({ by: f.i, x: footing(w, foe.x, .5), y: a.high, t: 0, on: false }); emit(w, 'anvilcall', { i: f.i, x: foe.x }); }
    },
    ult: sword,
    /** What is left of a hit for someone in steel. */
    shield: d => d.plate > 0 ? ABILITIES.ironskin.take : d.state === 'ability' && d.ab === 'steelball' && !d.last && d.t >= ABILITIES.steelball.at ? ABILITIES.steelball.take : 1,
    run(w) {
      for (const f of w.f) { if (f.plate > 0 && (f.state === 'ko' || !--f.plate)) { f.plate = 0; f.cds[slot(f)] = ABILITIES.ironskin.cd; emit(w, 'unplated', { i: f.i, x: f.x }); } if (f.flat > 0) f.flat = f.state === 'hit' && f.hitN === f.flatN ? f.flat - 1 : 0; }
      w.saws = w.saws.filter(q => spin(w, q)); w.anvils = w.anvils.filter(q => drop(w, q)); const q = w.sword; if (q && !(w.f[q.by].state === 'ult')) { q.t++; if (++q.out > 60) w.sword = null; }
    },
  };
}
