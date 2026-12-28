// The rules of Magma: a lava fist, a stomp that ripples, a combo, a rain of meteors, and a giant volcano behind the map. No graphics in here.
// Everything lives in lists on the world, as plain numbers: arms, lavas (puddles), ripples (rings that run along the ground), geysers (where the combo ends), showers (who is calling meteors), meteors, mount (the volcano, with everything it throws in mount.bombs).
import * as Exact from './exact.js';
import { ABILITIES, ULTS, LAVA } from './data.js';

const STOMP = ABILITIES.lavastomp;
/** How far ring n of a stomp has come, and how high somebody must be to clear it there. */
export const ringAt = (q, n) => (q.t - n * STOMP.gap) * STOMP.v, ringHigh = r => STOMP.high * (1 - .5 * r / STOMP.reach);
export function magmaRules({ strike, hurt, set, emit, ignite, other, over, aloft, footing, clamp, EDGE, FLOORED }) {
  const ease = k => 1 - Exact.cube(1 - k), smooth = k => k * k * (3 - 2 * k), busy = (w, i, id) => w.f[i].state === 'ability' && w.f[i].ab === id;
  /** They touch lava. It hurts for as long as they do, but it doesn't stop them. */
  const singe = (w, by, d, n, every, ult) => {
    if (d.hot > 0 || !w.live || d.hp <= 0 || d.gone || d.state === 'bubble' || d.inv > 0 && !FLOORED.has(d.state)) return;
    d.hot = every; ignite(w, d, 30); emit(w, 'scald', { i: d.i, by: by.i, x: d.x, y: d.y + .5, lava: true }); d.lastHit = w.frame; hurt(w, d, by, Math.round(n * (d.state === 'guard' ? .5 : 1)), { knock: .5, ult });
  };
  /** A puddle. On top of one of his that is there already it only makes that one last longer. */
  const lay = (w, by, x, r, time, kind) => {
    if (!over(w, x, 0)) return; const q = w.lavas.find(q => q.by === by && Math.abs(q.x - x) < .3 && q.t < q.time); if (q) { q.time = Math.max(q.time, q.t + time); q.r = Math.max(q.r, r); return; }
    w.lavas.push({ by, x, r, t: 0, time, kind, n: w.frame % 97 });
  };
  /** What a big hot thing at this spot smashes: boulders, bubbles, flytraps. */
  const smash = (w, by, x, y, r) => {
    for (const o of w.rocks) if (o.by !== by && !o.held && Exact.hypot(o.x - x, o.y - y) < r + o.r) o.gone = true;
    w.bubbles = w.bubbles.filter(b => b.by === by || Exact.hypot(b.x - x, b.y - y) > r + .5 || (emit(w, 'steam', { x: b.x, y: b.y }), false));
    for (const p of w.plants) if (p.by !== by && p.hp > 0 && Math.abs(p.x - x) < r + .4 && y - r < 2) { p.hp = 0; emit(w, 'plantDead', { x: p.x, y: 1.1, i: p.by }); }
    w.plants = w.plants.filter(p => p.hp > 0);
  };
  const wall = (w, by, x, y) => w.hills.some(h => h.by !== by && h.up && h.h > 1.2 && Math.abs(h.x - x) < .9 && y < h.h);

  // ---------- Magma Fist ----------
  function fist(w, f, foe, a) {
    if (f.t === a.at) {
      const lim = f.air ? 1.2 : a.slope; f.face = foe.x >= f.x ? 1 : -1; w.arms = w.arms.filter(m => m.by !== f.i);
      w.arms.push({ by: f.i, dir: f.face, slope: clamp((foe.y + 1.1 - f.y - 1.25) / Math.max(1, Math.abs(foe.x - f.x) - .75), -lim, lim), t: 0, len: 0, far: a.reach, x: f.x, y: f.y + 1.25, hit: false }); emit(w, 'lavaout', { i: f.i, x: f.x + f.face * .8, y: f.y + 1.25 });
    }
    const m = w.arms.find(m => m.by === f.i); if (!m) return; m.t++;
    const c = 1 / Math.sqrt(1 + m.slope * m.slope), back = m.t - a.out - a.hold; m.len = m.far * (m.t < a.out ? ease(m.t / a.out) : back <= 0 ? 1 : 1 - smooth(Math.min(1, back / a.back)));
    m.x = f.x + m.dir * (.55 + m.len * c); m.y = f.y + 1.25 + m.len * c * m.slope;
    if (back > 0) return; smash(w, f.i, m.x, m.y, a.fat); if (m.y < a.fat * .8 && over(w, m.x, 0) && m.far > m.len) { m.far = m.len; lay(w, f.i, m.x, .6, 70, 'blob'); emit(w, 'lavasplat', { x: m.x, y: .2 }); } if (wall(w, f.i, m.x, m.y)) m.far = Math.min(m.far, m.len);
    const q = (foe.x - f.x) * m.dir, at = Math.min(q, .55 + m.len * c), y = f.y + 1.25 + at * m.slope;
    if (!m.hit && q > -.3 && q < .55 + m.len * c + a.fat + .35 && foe.y < y + a.fat && foe.y + (foe.state === 'down' ? .8 : 2.1) > y - a.fat && !foe.gone) {
      const res = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'lavafist', step: -1, knock: a.knock, up: a.up, burn: a.burn, chip: a.chip, guard: a.guard, away: m.dir }); if (res !== 'miss') { m.hit = true; m.far = Math.min(m.far, Math.max(.4, q - .3) + .5); emit(w, 'lavasplat', { x: foe.x - m.dir * .3, y: Math.max(.3, y), big: true }); }
    }
  }
  // ---------- Magma Stomp ----------
  const ripple = (w, q) => {
    const A = ABILITIES.lavastomp, by = w.f[q.by], foe = other(w, by), S = foe.x >= q.x ? 1 : 0, k = Math.abs(foe.x - q.x); q.t++;
    for (let n = 0; n < A.rings; n++) {
      const r = ringAt(q, n); if (r <= 0 || r > A.reach) continue; if (!n) for (const s of [0, 1]) { const x = q.x + (s ? r : -r); if (r < q.lim[s] && over(w, x, 0)) { smash(w, q.by, x, .3, .35); if (wall(w, q.by, x, .3)) q.lim[s] = r; } }
      if (q.hit || !w.live || q.had >> n & 1 || r > q.lim[S] || foe.gone || Math.abs(k - r) > A.wide + (n || r > 1 ? 0 : A.near - .5) || foe.y > ringHigh(r) || foe.y < -.3) continue;
      const close = !n && k < A.near, res = strike(w, by, foe, { dmg: close ? A.close : A.dmg, kind: 'ability', ability: 'lavastomp', step: -1, knock: A.knock, up: A.up, juggle: true, burn: A.burn, chip: A.chip, guard: n ? A.guard * .5 : A.guard, away: foe.x > 3.8 ? -1 : foe.x < -3.8 ? 1 : S ? 1 : -1 });
      if (res === 'hit') { q.hit = true; emit(w, 'lavasplat', { x: foe.x, y: .3, big: true }); } else if (res === 'blocked') q.had |= 1 << n;
    }
    return q.t < A.reach / A.v + (A.rings - 1) * A.gap + 46;
  };
  // ---------- Magma Combo ----------
  function combo(w, f, foe, a) {
    const t = f.t, K = { kind: 'ability', ability: 'lavacombo', step: -1, grab: true }; if (t === 1 && !f.caught) f.swept = false;
    if (!f.caught) {                               // on his way in
      if (t === a.at) { f.face = foe.x >= f.x ? 1 : -1; emit(w, 'lavarush', { i: f.i, x: f.x }); } if (t < a.at) return;
      if (f.swept) { f.x = footing(w, f.x + f.face * a.v * .5 * Exact.cube(Math.max(0, 1 - (t - f.last) / 16)), .3); if (t - f.last >= a.miss) { set(f, 'idle'); f.ab = null; } return; }
      f.x = footing(w, f.x + f.face * a.v, .3); const d = (foe.x - f.x) * f.face, over = () => { f.swept = true; f.last = t; };
      if (d < a.reach && d > -.5 && foe.y < a.high && foe.y > -.2 && !foe.gone) {
        const res = strike(w, f, foe, { ...K, grab: false, dmg: a.first, stun: a.stun, push: .01, chip: a.chip, guard: a.guard, small: true });
        if (res === 'hit' && ['hit', 'launch'].includes(foe.state) && foe.hp > 0) { if (foe.state === 'launch') { set(foe, 'hit'); foe.stun = a.stun; foe.inv = 0; } f.caught = true; f.t = 0; f.vx = 0; w.stop = 5; emit(w, 'lavacatch', { i: f.i, x: foe.x, y: 1.2 }); return; } if (res !== 'miss') return over();
      }
      if (t - a.at >= a.run || !w.live) over(); return;
    }
    const n = a.blows.indexOf(t), last = a.blows.at(-1); if (t > last) return;
    if (foe.state !== 'hit') { f.caught = false; f.swept = true; f.last = t; return; }
    foe.stun = Math.max(foe.stun, foe.t + 14); foe.vx = foe.vy = 0; foe.y = Math.max(0, foe.y - .14); foe.x = footing(w, foe.x + (t < a.blows[4] ? f.face * .012 : 0), .5); f.vx = 0; f.x += (footing(w, foe.x - f.face * 1.12, .2) - f.x) * .35; f.inv = Math.max(f.inv, 2);
    if (n < 0) return;
    if (t < last) { strike(w, f, foe, { ...K, dmg: n === 4 ? a.both : a.dmg, stun: a.stun, push: .01, small: true, away: f.face }); if (foe.state === 'hit') foe.hitStep = n === 4 ? 2 : n % 2 ? 0 : 1; w.stop = n === 4 ? 6 : 3; emit(w, 'lavablow', { i: f.i, x: foe.x - f.face * .3, y: n === 4 ? .9 : 1.45, n }); return; }
    w.geysers.push({ by: f.i, x: foe.x, t: 0, n: w.frame % 97 }); lay(w, f.i, foe.x, .75, 90, 'blob'); strike(w, f, foe, { ...K, dmg: a.last, knock: a.knock, up: a.up, juggle: true, burn: a.burn, away: foe.x * f.face > 3.4 ? -f.face : f.face }); w.stop = Math.max(w.stop, 11); f.inv = Math.max(f.inv, 6);
    if (foe.juggle) f.chase = 40; emit(w, 'geyser', { i: f.i, x: foe.x });
  }
  /** Something heavy comes down here: on them, on boulders, on plants. r: how close is too close. */
  const crash = (w, by, x, r, o, ult) => {
    const foe = other(w, by); smash(w, by.i, x, .4, r * .8); if (!w.live || foe.gone || foe.y < -.4 || foe.y > (o.tall || 1.5) || Math.abs(foe.x - x) > r + .15 || w.frame - (foe.spat || -99) < (o.rest || 0)) return false;
    const res = strike(w, by, foe, { kind: 'ability', step: -1, chip: .3, guard: 20, ult, away: foe.x > 3.6 ? -1 : foe.x < -3.6 ? 1 : foe.x >= x ? 1 : -1, ...o }); if (res !== 'miss') foe.spat = w.frame; return res === 'hit';
  };
  const roll = q => (q.s = q.s * 16807 % 2147483647) / 2147483647;

  // ---------- Meteor Barrage ----------
  const shower = (w, q) => {
    const a = ABILITIES.meteors, by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live) return false;
    if (q.t % a.every === 1 && q.n < a.n) {
      const last = ++q.n === a.n, fall = last ? a.big.fall : a.fall, n = q.n, lead = foe.y < .1 ? foe.vx * fall * .45 : 0, to = clamp(n % 3 === 0 && !last ? foe.x + (roll(q) < .5 ? -1 : 1) * (1.3 + 1.6 * roll(q)) : foe.x + clamp(lead, -1.6, 1.6) + (roll(q) - .5) * .7, .4 - EDGE, EDGE - .4);
      w.meteors.push({ by: q.by, to, big: last, t: 0, fall, side: by.x < to ? -1 : 1, n: n + q.t % 7 * 10, x: to, y: a.high }); emit(w, 'meteor', { x: to, big: last });
    }
    return q.n < a.n;
  };
  const falling = (w, q) => {
    const a = ABILITIES.meteors, by = w.f[q.by], foe = other(w, by), o = q.big ? a.big : a, k = ++q.t / q.fall; q.x = q.to + q.side * a.slant * (1 - k); q.y = a.high * (1 - k) + .3; const R = o.r * .6;
    const land = (x, y) => { emit(w, 'meteorland', { x, y, big: q.big }); if (y < .8 && (q.big || q.n % 2)) lay(w, q.by, x, q.big ? 1.0 : a.pr, q.big ? a.puddle * 1.7 : a.puddle, 'blob'); w.stop = Math.max(w.stop, q.big ? 5 : 0); }, how = { dmg: o.dmg, ability: 'meteors', knock: o.knock, up: o.up, burn: a.burn, rest: a.rest, juggle: !!q.big, spin: !!q.big, stun: a.stun };
    if (k < 1 && k > .5 && foe.y > .9 && !foe.gone && Math.abs(foe.x - q.x) < R + .3 && foe.y < q.y + R && foe.y + 2.05 > q.y - R && crash(w, by, q.x, 9, { ...how, tall: 99 })) { land(q.x, q.y); return false; }      // caught in the air
    if (k < 1) return true; crash(w, by, q.to, o.r, { ...how, tall: q.big ? 2.2 : 1.7 }); land(q.to, 0); return false;
  };

  // ---------- Volcano ----------
  function volcano(w, f) {
    const u = ULTS.eruption, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t < u.leap) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .3); f.from = [f.x, f.y]; } if (t === u.leap) emit(w, 'leap', { i: f.i, x: f.x });
    if (t >= u.leap && t < u.at) { const k = (t - u.leap) / (u.at - u.leap), v = 2 * k - 1; f.y = Math.max(f.from[1] * (1 - k), u.high * (k < .5 ? 1 - v * v : 1 - Exact.cube(v))); }
    if (t === u.at) {
      f.y = 0; f.jumps = 1; f.airDash = false; w.mount = { by: f.i, t: 0, k: 0, s: w.frame % 9973 + 57, n: 0, at: (w.frame % 5 - 2) * 1.1, bombs: [] }; emit(w, 'lavaslam', { i: f.i, x: f.x });
      if (Math.abs(foe.x - f.x) < u.near && foe.y < 1.2 && foe.y > -.4 && !foe.gone) strike(w, f, foe, { dmg: u.slam, kind: 'ability', ability: 'eruption', ult: true, step: -1, knock: u.knock, up: u.up, spin: true, breaks: true, burn: 60, chip: u.blocked, guard: 60, away: foe.x > 3.6 ? -1 : foe.x < -3.6 ? 1 : foe.x >= f.x ? 1 : -1 }); w.stop = Math.max(w.stop, 12);
    }
    if (t === u.at + 10) f.inv = 0; if (t >= u.total) set(f, 'idle');
  }
  /** What the volcano throws comes from way behind the map. to: where it lands, fly: how long that takes. kind: 0 = a rock, 1 = lava, 2 = a giant boulder. */
  const hurl = (w, q, to, kind, fly) => { q.bombs.push({ to: clamp(to, .4 - EDGE, EDGE - .4), t: 0, fly, kind, n: q.n++, h: 9 + 9 * roll(q), w: (roll(q) - .5) * 10 }); emit(w, 'lavahurl', { kind }); };
  const erupt = (w, q) => {
    const u = ULTS.eruption, by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live) q.t = Math.max(q.t, u.time - u.fade); q.k = Math.min(1, q.t / u.rise) * clamp((u.time - q.t) / u.fade, 0, 1);
    if (q.t === u.blast) emit(w, 'volcanoup', {}); const T = q.t - u.blast;
    if (w.live && T > 0 && q.t < u.finale - 30) {
      if (T % u.every === 1) { const c = q.n % 4, aim = foe.x + clamp(foe.vx * u.fly * .35, -2, 2); hurl(w, q, c === 0 ? aim : c === 1 ? aim + (roll(q) < .5 ? -1 : 1) * (1.2 + 1.3 * roll(q)) : c === 2 ? -EDGE + 2 * EDGE * roll(q) : foe.x + (roll(q) - .5), c === 1 || c === 2 && roll(q) < .5 ? 1 : 0, Math.round(u.fly * (.9 + .2 * roll(q)))); }
      if (T % u.boulder === u.boulder - 1) hurl(w, q, foe.x + (roll(q) - .5) * 1.2, 2, u.big.fly);
    }
    if (w.live && q.t === u.finale) { const gap = 1 + Math.floor(roll(q) * 3); emit(w, 'finale', {}); for (let i = 0; i < 5; i++) if (i !== gap) hurl(w, q, -5.1 + i * 2.55, 2, u.big.fly + 6 * Math.abs(i - gap)); }      // the last big one: everywhere, except in one place
    q.bombs = q.bombs.filter(b => {
      if (++b.t < b.fly) return true; const o = b.kind === 2 ? u.big : b.kind ? u.blob : u.rock; crash(w, by, b.to, o.r, { dmg: o.dmg, ability: 'eruption', knock: o.knock, up: o.up, burn: b.kind === 0 ? 0 : 60, rest: u.rest, stun: u.stun, juggle: b.kind === 2, spin: b.kind === 2, tall: b.kind === 2 ? 2.2 : 1.6 }, true);
      emit(w, 'bombland', { x: b.to, kind: b.kind }); if (b.kind) lay(w, q.by, b.to, b.kind === 2 ? .85 : .55, 46, 'blob'); return false;
    });
    return q.t < u.time ? q : null;
  };

  return {
    lay,
    /** He uses one of his powers. */
    use(w, f, foe, a, id) { if (id === 'lavafist') fist(w, f, foe, a); else if (id === 'lavastomp') { if (f.t === a.at) { w.ripples.push({ by: f.i, x: f.x, t: 0, hit: false, had: 0, lim: [EDGE + 1, EDGE + 1] }); lay(w, f.i, f.x + f.face * .3, .6, 80, 'blob'); emit(w, 'magmastomp', { i: f.i, x: f.x + f.face * .3 }); } } else if (id === 'lavacombo') combo(w, f, foe, a); else if (f.t === a.at) { w.showers.push({ by: f.i, t: 0, n: 0, s: w.frame % 9973 + 31 }); emit(w, 'meteorcall', { i: f.i, x: f.x }); } },
    ult: volcano,
    run(w) {
      w.arms = w.arms.filter(m => busy(w, m.by, 'lavafist') || (m.end = (m.end || 0) + 1) < 8);
      w.ripples = w.ripples.filter(q => ripple(w, q)); w.geysers = w.geysers.filter(q => ++q.t < 46); w.showers = w.showers.filter(q => shower(w, q)); w.meteors = w.meteors.filter(q => falling(w, q));
      w.lavas = w.lavas.filter(q => {
        const by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live) q.time = Math.min(q.time, q.t + 20);
        if (q.t < q.time && (w.pool && Math.abs(w.pool.x - q.x) < 2.2 || w.pods.some(v => v.by !== q.by && v.k === 1 && Math.abs((v.leg === 1 ? v.from : v.mid) - q.x) < q.r + 1))) { emit(w, 'steam', { x: q.x, y: .3 }); q.time = q.t; }
        if (q.t > 5 && q.t < q.time && foe.y > -.3 && foe.y < LAVA.low && Math.abs(foe.x - q.x) < q.r + .18) singe(w, by, foe, LAVA.dmg, LAVA.every); return q.t < q.time + 34;
      });
      if (w.mount) w.mount = erupt(w, w.mount);
    },
  };
}
