// The rules of Robot: a fist that flies off and comes back, a conveyor belt, a fence of lasers, a giant arcade claw, and the mech that is built around him. No graphics in here.
// Everything lives in lists on the world, as plain numbers: knuckles (his fist on its way), belts, fences, claws, and from the mech: burns, waves, missiles, lasers.
// On a fighter: mech = how much longer he is in his mech, kept = the recharge of his own four powers in the meantime.
import * as Exact from './exact.js';
import { ABILITIES, ULTS } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
/** Where a missile is, t steps after it left his shoulder: straight up and out of the picture, then down on its mark. */
export function missileAt(q, t) {
  const k = Math.max(0, Math.min(1, t / ABILITIES.missiles.fly)), out = q.x0 + q.lean * 1.1; if (k < .46) { const u = k / .46; return [q.x0 + (out - q.x0) * u * u, q.y0 + 8.4 * u * (.55 + .45 * u)]; } const u = (k - .46) / .54, top = 9.6; return [mix(q.to + q.lean * .9, q.to, u), mix(top, .1, u * (.35 + .65 * u))];
}
const SPREAD = [0, -1.15, 1.15, .55, -.55, 2.2, -2.2, 0, 1.6, -1.6, .35, -.35];

export function robotRules({ strike, set, emit, other, over, aloft, footing, clamp, armored, EDGE, G }) {
  const loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  const keep = (list, by) => list.filter(q => q.by !== by);
  // ---------- Rocket Fist ----------
  function fist(w, f, foe, a) {
    if (f.t === 1) f.last = 0; if (f.t !== (f.air ? a.air.at : a.at)) return; f.face = foe.x >= f.x ? 1 : -1; const q = { by: f.i, x: f.x + f.face * 1.1, y: f.y + 1.34, vx: f.face * a.v, vy: 0, dir: f.face, t: 0, n: 0, ph: 0, v: 0, on: 0 };
    if (f.air) { const dx = foe.x - q.x, dy = Math.max(.4, foe.y + .9) - q.y, l = Exact.hypot(dx, dy); if (dx * f.face > .3) { q.vx = dx / l * a.v; q.vy = dy / l * a.v; } else { q.vx = f.face * a.v * .72; q.vy = -a.v * .69; } }
    w.knuckles.push(q); emit(w, 'fistoff', { i: f.i, x: q.x, y: q.y, air: f.air });
  }
  const fly = (w, q) => {      // ph 0: on its way, 1: in their face, pushing, 2: home again
    const A = ABILITIES.rocketfist, by = w.f[q.by], foe = other(w, by); q.t++; const turn = () => { q.ph = 2; q.n = 0; q.v = .06; }, pop = () => { emit(w, 'fistpop', { x: q.x + q.dir * .4, y: q.y, i: q.by }); turn(); };
    if (q.ph === 0) {
      q.x += q.vx; q.y += q.vy; if (q.vy < 0 && q.y < .3 && over(w, q.x)) { q.y = .3; if (q.vy < -.02) emit(w, 'fistskid', { x: q.x }); q.vy = 0; q.vx = q.dir * A.v; }
      const rock = w.rocks.find(r => r.by !== q.by && !r.held && Exact.hypot(r.x - q.x, r.y - q.y) < r.r + .35); if (rock) { rock.gone = true; pop(); return true; } if (w.hills.some(h => h.by !== q.by && h.up && h.h > 1.2 && Math.abs(h.x - q.x) < .9 && q.y < h.h)) { pop(); return true; }
      if (w.live && loose(foe) && Math.abs(foe.x - q.x) < A.reach && foe.y < q.y - .3 && foe.y + 2.05 > q.y - .3) {
        const high = foe.y > .15, res = strike(w, by, foe, K('rocketfist', { dmg: high ? A.dmg + A.pop.dmg * .7 : A.dmg, stun: A.stun, push: 0, away: q.dir, ...(high ? { knock: A.pop.knock, up: A.pop.up, juggle: true } : {}) }));
        if (res === 'hit' && foe.state === 'hit' && foe.hp > 0) { q.ph = 1; q.n = 0; q.on = foe.hitN; foe.vx = 0; return true; } if (res !== 'miss') { pop(); return true; }
      }
      if (q.t >= A.out || Math.abs(q.x) > EDGE + 2.6) turn();
    } else if (q.ph === 1) {
      q.n++; if (foe.state !== 'hit') { pop(); return true; } const x = foe.x + q.dir * A.shove; foe.vx = 0; if (over(w, x, -.25)) foe.x = x; q.x = foe.x - q.dir * .52; q.y += (foe.y + 1.32 - q.y) * .4;
      if (q.n >= A.carry || foe.hitN !== q.on) { strike(w, by, foe, K('rocketfist', { dmg: A.pop.dmg, knock: A.pop.knock, up: A.pop.up, juggle: true, away: q.dir })); pop(); }
    } else {
      const dx = by.x + by.face * .62 - q.x, dy = by.y + 1.26 - q.y, l = Exact.hypot(dx, dy); q.n++; q.v = Math.min(A.home, q.v + .02); if (l > q.v) { q.x += dx / l * q.v; q.y += dy / l * q.v; }
      if (l < .45 || q.n > 90 || by.state === 'ko') { emit(w, 'fistback', { i: q.by, x: q.x, y: q.y, lost: l > 1 }); if (by.state === 'ability' && by.ab === 'rocketfist' && !by.last) { by.last = by.t; } return false; }
    }
    return true;
  };
  // ---------- Conveyor Belt ----------
  const roll = (w, q) => {
    const A = ABILITIES.conveyor, by = w.f[q.by], foe = other(w, by), end = A.up + A.time; q.t++; if (!w.live && q.t < end) q.t = end; if (q.t < A.up || q.t >= end) return q.t < end + A.down; q.run++;
    const u = (foe.x - q.x) * q.dir; if (foe.y > .1 || foe.y < -.05 || u < -.25 || u > q.len + .2 || !loose(foe) || !over(w, foe.x)) return true;
    if (!q.got && (foe.inv <= 0 || foe.state !== 'idle')) { const res = strike(w, by, foe, K('conveyor', { dmg: A.bump, stun: 12, push: 0, small: true })); if (res !== 'miss') { q.got = 1; emit(w, 'beltgrab', { x: foe.x, i: foe.i }); if (foe.state === 'hit') foe.vx = 0; } }
    if (!loose(foe)) return true; foe.x -= q.dir * Math.min(A.pull * (foe.mech > 0 ? .45 : foe.state === 'guard' ? .7 : 1), Math.max(0, u + .2));
    if (u < .62) { const res = strike(w, by, foe, K('conveyor', { dmg: A.toss.dmg, knock: A.toss.knock, up: A.toss.up, spin: true, juggle: true, away: -q.dir })); if (res !== 'miss') { q.t = end; q.got = 2; emit(w, 'belttoss', { x: q.x + q.dir * .3, i: q.by, dir: -q.dir }); } }
    return true;
  };
  // ---------- Laser Fence ----------
  const zap = (w, q) => {
    const A = ABILITIES.laserfence, by = w.f[q.by], foe = other(w, by), end = A.up + A.time; q.t++; if (!w.live && q.t < end) q.t = end; if (q.t === A.up) emit(w, 'fenceon', { x: q.x, i: q.by }); if (q.t === end) emit(w, 'fenceoff', { x: q.x }); if (q.rest > 0) q.rest--;
    const d = foe.x - q.x; if (Math.abs(d) > A.r + .3) q.side = d > 0 ? 1 : -1; if (q.t < A.up || q.t >= end) return q.t < end + A.down;
    if (!q.rest && Math.abs(d) < A.r + .2 && foe.y < A.high && foe.y > -.4 && loose(foe)) {
      const res = strike(w, by, foe, K('laserfence', { dmg: A.dmg, stun: A.stun, push: 0, away: q.side, ...(foe.y > .15 ? { knock: .7, up: .1 } : {}) }));
      if (res !== 'miss') { q.rest = A.rest; q.n++; if (foe.state === 'hit') foe.vx = q.side * A.back; else if (res === 'blocked') foe.vx = q.side * .1; emit(w, 'fencezap', { x: q.x, y: foe.y + 1, i: foe.i }); if (q.n >= A.most) q.t = end - 1; }
    }
    return true;
  };
  // ---------- Giant Claw ----------
  const grab = (w, q) => {      // ph 0: it follows them and comes down, 1: it has them, 2: it goes back up
    const A = ABILITIES.claw, by = w.f[q.by], foe = other(w, by), KG = { kind: 'ability', ability: 'claw', step: -1, grab: true }; q.t++; q.n++; const up = () => { q.ph = 2; q.n = 0; q.y0 = q.y; if (foe.grip === 5) foe.grip = 0; };
    if (q.ph === 2) { q.y = q.y0 + 10 * Exact.sq(q.n / A.rise); return q.n < A.rise; }
    if (q.ph === 0) {
      if (!w.live) return false; if (q.t < A.fall - A.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -A.v, A.v), .55); if (q.t === A.fall - A.lock) emit(w, 'clawlock', { x: q.x, i: q.by });
      const k = clamp((q.t - A.fall + 16) / 16, 0, 1); q.y = mix(10.5, 1.55, k * k * (1.6 - .6 * k)); if (q.t < A.fall) return true; q.y = 1.55;
      const fair = loose(foe) && (foe.inv <= 0 || foe.state === 'down' || foe.state === 'getup' || foe.state === 'launch' && foe.t > 8); emit(w, 'clawsnap', { x: q.x, i: q.by });
      if (fair && Math.abs(foe.x - q.x) < A.r && foe.y < A.high && foe.y > -.5) { const hard = armored(foe), res = strike(w, by, foe, { ...KG, dmg: A.grab, knock: .01, up: .05 }); if (res === 'hit' && !hard && foe.state === 'launch') { q.ph = 1; q.n = 0; q.x0 = q.x; q.to = footing(w, q.x + (q.x > EDGE - 2.4 ? -1 : q.x < 2.4 - EDGE ? 1 : by.x < q.x ? 1 : -1) * 1.5, .8); foe.grip = 5; emit(w, 'clawgot', { x: foe.x, y: foe.y + 1, i: foe.i }); w.stop = Math.max(w.stop, 7); return true; } }
      up(); emit(w, 'clawmiss', { x: q.x }); return true;
    }
    if (foe.state !== 'launch') { up(); return true; } const n = q.n, dir = q.to >= q.x0 ? 1 : -1; let s = 0; for (const c of A.shakes) { const k = n - c; if (k > -6 && k < 12) s += .42 * Exact.sin(k * .85) * (k < 0 ? 1 + k / 6 : 1 - k / 12); }
    if (n < A.fling) { const wind = ease((n - A.fling + 12) / 12); q.x = q.x0 + s - dir * .7 * wind; q.y = mix(1.55, A.top + 1.55, ease(n / A.lift)) + .3 * wind; } else { const k = (n - A.fling) / A.drop; q.x = mix(q.x0 - dir * .7, q.to, k); q.y = mix(A.top + 1.85, 1.62, k * k); }
    q.x = clamp(q.x, .4 - EDGE, EDGE - .4); foe.x = q.x; foe.y = Math.max(.05, q.y - 1.5); foe.vx = 0; foe.vy = G; foe.grip = 5; foe.t = Math.min(foe.t, 9);
    if (A.shakes.includes(n)) { emit(w, 'clawshake', { x: q.x, y: q.y }); strike(w, by, foe, { ...KG, dmg: A.shake, knock: .01, up: .01, small: true }); }
    if (n === A.fling) emit(w, 'clawfling', { x: q.x, y: q.y }); if (n >= A.fling + A.drop) { up(); foe.y = .05; emit(w, 'clawslam', { x: q.x, i: q.by }); strike(w, by, foe, { ...KG, ...A.slam, away: dir, hard: true }); w.stop = Math.max(w.stop, 12); }
    return true;
  };
  // ---------- the mech ----------
  /** It is built around him while he hangs in the air. Then he comes down in it. */
  function suit(w, f) {
    const u = ULTS.mechsuit, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t === 1) emit(w, 'mechcall', { i: f.i, x: f.x }); if (t < u.land) f.x = footing(w, f.x + clamp(footing(w, f.x, 1) - f.x, -.06, .06), .3);
    if (t < u.rise) f.y = Math.max(0, f.y - .16); else if (t < u.drop) f.y = u.high * ease((t - u.rise) / (u.top - u.rise)) + .05 * Exact.sin((t - u.rise) * .11); else if (t < u.land) f.y = u.high * (1 - Exact.sq((t - u.drop + 1) / (u.land - u.drop + 1)));
    if (t === u.land) {
      f.y = 0; f.jumps = 1; f.airDash = false; f.face = foe.x >= f.x ? 1 : -1; f.mech = u.time; f.kept = f.cds; f.cds = u.moves.map(id => ABILITIES[id].ready || 0); emit(w, 'mechland', { i: f.i, x: f.x });
      if (Math.abs(foe.x - f.x) < u.near && foe.y < u.clear && foe.y > -.4) strike(w, f, foe, { kind: 'ability', ability: 'mechsuit', ult: true, step: -1, dmg: u.slam, knock: 1, up: .15, spin: true, breaks: true, chip: u.blocked, guard: 60, away: foe.x >= f.x ? 1 : -1 }); w.stop = Math.max(w.stop, 12);
    }
    if (t === u.land + 10) f.inv = 0; if (t >= u.total) set(f, 'idle');
  }
  const power = f => {          // his four own powers have been recharging in the meantime
    const gone = ULTS.mechsuit.time; f.cds = f.kept.length ? f.kept.map(c => Math.max(0, c - gone)) : f.cds; f.kept = [];
  };
  function shift(w, f) {
    if (f.mech <= 0) return; if (f.state === 'ko') { f.mech = 0; power(f); emit(w, 'mechoff', { i: f.i, x: f.x, y: f.y, ko: true }); return; } if (f.state === 'ult') return; if (f.mech > 1) f.mech--; if (f.mech > 1 || f.state === 'ability' || f.state === 'attack') return;
    f.mech = 0; power(f); if (f.state === 'guard') set(f, 'idle'); if (f.y === 0 && f.state === 'idle' && over(w, f.x)) { f.y = .001; f.vy = .105; } emit(w, 'mechoff', { i: f.i, x: f.x, y: f.y });
  }
  function eyes(w, f, a) { if (f.t !== a.at) return; const x = f.x + f.face * a.first; w.burns.push({ by: f.i, x, dir: f.face, len: clamp(EDGE + .1 - x * f.face, .4, a.long), t: 0, k: 0, touch: false, hit: false }); emit(w, 'eyes', { i: f.i, x, dir: f.face }); }
  const scorch = (w, q) => {
    const A = ABILITIES.lasereyes, by = w.f[q.by], foe = other(w, by), many = Math.max(1, Math.round(q.len / A.step)), t = ++q.t, near = (x, r) => w.live && loose(foe) && Math.abs(foe.x - x) < r && foe.y < A.high && foe.y > -.4;
    if (t <= A.sweep) { const x = q.x + q.dir * q.len * ease(t / A.sweep); if (!q.touch && near(x, .6)) q.touch = strike(w, by, foe, K('lasereyes', { dmg: A.burn, stun: A.stun, push: .02, small: true, away: q.dir })) !== 'miss'; return true; }
    const k = t - A.sweep - A.fuse; if (k >= 0 && k % A.every === 0 && q.k <= many) { const x = q.x + q.dir * q.len * q.k / many; emit(w, 'burnboom', { x, n: q.k, i: q.by, dir: q.dir }); if (!q.hit && near(x, A.r)) q.hit = strike(w, by, foe, K('lasereyes', { dmg: A.boom.dmg, knock: A.boom.knock, up: A.boom.up, away: q.dir })) !== 'miss'; q.k++; }
    return k < many * A.every + 50;
  };
  function stomp(w, f, foe, a) {
    const t = f.t; if (t === 1) { f.path = { x: f.x, y: f.y, to: f.x }; emit(w, 'jets', { i: f.i, x: f.x }); } const p = f.path; if (!p) return; f.vx = f.vy = 0;
    if (t >= a.at && t < a.dive - 9) p.to = footing(w, p.to + clamp(foe.x - p.to, -a.v, a.v), .5); if (t === a.at) emit(w, 'liftoff', { i: f.i, x: f.x }); f.face = foe.x >= f.x ? 1 : -1;
    if (t >= a.at && t < a.land) { f.float = 3; const u = clamp((t - a.at) / (a.top - a.at), 0, 1), m = ease((t - a.at - 6) / (a.dive - a.at - 8)); f.x = mix(p.x, p.to, m); f.y = t < a.dive ? Math.max(.01, a.high * (1 - Exact.cube(1 - u))) : Math.max(.01, a.high * (1 - Exact.sq((t - a.dive + 1) / (a.land - a.dive + 1)))); }
    if (t === a.land) {
      f.y = 0; f.float = 0; f.x = p.to; f.jumps = 1; f.airDash = false; f.path = null; emit(w, 'stomp', { i: f.i, x: f.x }); w.waves.push({ by: f.i, x: f.x, t: 0, hit: false });
      if (Math.abs(foe.x - f.x) < a.r && foe.y < 2.2 && foe.y > -.5 && loose(foe) && strike(w, f, foe, K('rocketstomp', { dmg: a.dmg, knock: a.knock, up: a.up, spin: true, away: foe.x >= f.x ? 1 : -1 })) !== 'miss') w.waves.at(-1).hit = true; w.stop = Math.max(w.stop, 9);
    }
  }
  const ripple = (w, q) => {
    const A = ABILITIES.rocketstomp.wave, by = w.f[q.by], foe = other(w, by), r = ++q.t * A.v, d = Math.abs(foe.x - q.x); if (w.live && !q.hit && Math.abs(d - r) < .42 && foe.y < A.high && foe.y > -.3 && over(w, foe.x) && loose(foe)) q.hit = strike(w, by, foe, K('rocketstomp', { dmg: A.dmg, knock: A.knock, up: A.up, away: foe.x >= q.x ? 1 : -1 })) !== 'miss'; return r < A.far;
  };
  function volley(w, f, foe, a) {
    const n = (f.t - a.at) / a.every; if (n < 0 || n >= a.n || n % 1) return; const side = n % 2 ? 1 : -1, x = f.x - f.face * .12 + side * .30; w.missiles.push({ by: f.i, n, x0: x, y0: f.y + 3.45, lean: side * (.5 + .28 * (n % 3)), to: footing(w, foe.x + clamp(foe.vx * 26, -1.6, 1.6) + SPREAD[n], .15), t: 0 }); emit(w, 'missileoff', { i: f.i, x, y: f.y + 3.45, n });
  }
  const rain = (w, q) => {
    const A = ABILITIES.missiles, by = w.f[q.by], foe = other(w, by); if (++q.t < A.fly) return true; emit(w, 'missile', { x: q.to, n: q.n, i: q.by });
    if (w.live && loose(foe) && Math.abs(foe.x - q.to) < A.r && foe.y < A.high && foe.y > -.4) strike(w, by, foe, K('missiles', { dmg: A.dmg, knock: A.knock, up: A.up, away: foe.x >= q.to ? 1 : -1 })); return false;
  };
  function beam(w, f, foe, a) {
    const y0 = 2.42, x0 = .95, aim = () => clamp((foe.y + 1 - f.y - y0) / Math.max(1.4, Math.abs(foe.x - f.x) - x0), -a.slope * 1.7, a.slope); if (f.t === 1) emit(w, 'laserup', { i: f.i, x: f.x });
    if (f.t === a.at) { w.lasers.push({ by: f.i, t: 0, slope: aim(), len: 0, tick: 0, hit: false, dir: f.face, x: 0, y: 0, floor: false }); emit(w, 'laser', { i: f.i, x: f.x + f.face * x0, y: f.y + y0 }); }
    const b = w.lasers.find(b => b.by === f.i); if (!b) return; b.t++; b.dir = f.face; b.x = f.x + f.face * x0; b.y = f.y + y0; b.slope += (aim() - b.slope) * a.turn; const far = b.slope < -.02 ? b.y / -b.slope : 99, land = far < a.reach && over(w, b.x + b.dir * far, 0); b.len = Math.min(land ? far : a.reach, b.len + 1.1); b.floor = land && b.len >= far - .01; b.hit = false; b.tick--;
    const q = (foe.x - b.x) * b.dir; if (q > -.7 && q - .5 <= b.len + (b.floor ? .5 : 0) && Math.abs(Math.max(.4, b.y + b.slope * q) - foe.y - 1) < a.r + .8 && loose(foe)) b.hit = true; const last = b.t >= a.time;
    if (b.hit && (b.tick <= 0 || last)) { b.tick = a.every; strike(w, f, foe, K('megalaser', { dmg: a.dmg, away: b.dir, ...(last ? { knock: a.last.knock, up: a.last.up } : { stun: a.stun, push: a.push, small: true }) })); } if (last) { w.lasers = w.lasers.filter(q => q !== b); emit(w, 'laserend', { i: f.i }); }
  }

  return {
    /** He uses one of his powers, or one of those of the mech. */
    use(w, f, foe, a, id) {
      if (id === 'rocketfist') fist(w, f, foe, a); else if (id === 'lasereyes') eyes(w, f, a); else if (id === 'rocketstomp') stomp(w, f, foe, a); else if (id === 'missiles') volley(w, f, foe, a); else if (id === 'megalaser') beam(w, f, foe, a);
      else if (f.t === a.at) {
        if (id === 'conveyor') { let x = f.x + f.face * .95; const len = clamp(EDGE + .05 - x * f.face, 1.6, a.long); if (x * f.face + len > EDGE + .06) x = f.face * (EDGE + .05 - len); w.belts = keep(w.belts, f.i); w.belts.push({ by: f.i, x, dir: f.face, len, t: 0, run: 0, got: 0 }); emit(w, 'belt', { i: f.i, x, dir: f.face, len }); }
        else if (id === 'laserfence') { const s = foe.x >= f.x ? 1 : -1, x = footing(w, foe.x + s * a.behind, .35); w.fences = keep(w.fences, f.i); w.fences.push({ by: f.i, x, t: 0, rest: 0, n: 0, side: x > foe.x ? -1 : 1 }); emit(w, 'fence', { i: f.i, x }); }
        else if (id === 'claw') { w.claws = keep(w.claws, f.i); w.claws.push({ by: f.i, x: footing(w, foe.x, .55), y: 10.5, y0: 0, x0: 0, to: 0, t: 0, n: 0, ph: 0 }); emit(w, 'clawcall', { i: f.i, x: foe.x }); }
      }
    },
    /** How long he still stands there: until his fist is back. */
    total: (w, f, a, id) => id === 'rocketfist' && (f.last || w.knuckles.some(q => q.by === f.i)) ? f.last ? f.last + 14 : 999 : f.air && a.air ? a.air.total : a.total,
    ult: suit,
    /** What is left of a hit for someone in a mech. */
    shield: d => d.mech > 0 ? ULTS.mechsuit.take : 1,
    run(w) {
      w.knuckles = w.knuckles.filter(q => fly(w, q)); w.belts = w.belts.filter(q => roll(w, q)); w.fences = w.fences.filter(q => zap(w, q)); w.claws = w.claws.filter(q => grab(w, q));
      w.burns = w.burns.filter(q => scorch(w, q)); w.waves = w.waves.filter(q => ripple(w, q)); w.missiles = w.missiles.filter(q => rain(w, q)); w.lasers = w.lasers.filter(b => w.f[b.by].state === 'ability' && w.f[b.by].ab === 'megalaser'); for (const f of w.f) shift(w, f);
    },
  };
}
