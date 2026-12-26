// The rules of Magma: a lava fist, a stomp that ripples, a combo, a volcano, and a floor that turns to lava. No graphics in here.
// Everything lives in lists on the world, as plain numbers: arms, lavas (puddles), ripples (rings that run along the ground), geysers (where the combo ends), peaks (volcanoes), spits (what they spit), lake (the ultimate).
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
  // ---------- Volcano ----------
  function volcano(w, f, foe, a) {
    if (f.t === a.mark) { w.peaks.push({ by: f.i, x: footing(w, foe.x + clamp(foe.vx * 15, -1.2, 1.2), 1.1), t: 0, up: 0, n: 0, s: w.frame % 9973 + 31 }); emit(w, 'volcanomark', { x: w.peaks.at(-1).x, i: f.i }); }
    const p = w.peaks.find(p => p.by === f.i && !p.up); if (!p || f.t !== a.at) return;
    for (const q of w.peaks) if (q.by === f.i && q.up) q.up = Math.max(q.up, a.life); p.up = 1; emit(w, 'volcanoup', { x: p.x, i: f.i }); w.stop = Math.max(w.stop, 5); smash(w, f.i, p.x, 1, 1.2);
    if (Math.abs(foe.x - p.x) < a.r + .1 && foe.y < 3 && foe.y > -.4 && !foe.gone) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'volcano', step: -1, knock: a.knock, up: a.up, spin: true, burn: a.burn, chip: a.chip, guard: 60, juggle: true, away: p.x > 3.4 ? -1 : p.x < -3.4 ? 1 : foe.x >= p.x ? 1 : -1 });
  }
  /** One shot out of the crater. Every third one is a rock, straight at them; the others are lava, somewhere near them or anywhere on the map. */
  function spit(w, p, foe, a) {
    const dice = () => (p.s = p.s * 16807 % 2147483647) / 2147483647, k = p.n++ % 3, rock = k === 2, to = clamp(k === 1 ? p.x + (dice() < .5 ? -1 : 1) * (1.6 + 4.2 * dice()) : foe.x + foe.vx * a.fly * (rock ? .3 : .2) + (dice() - .5) * (rock ? .3 : 2.4), .35 - EDGE, EDGE - .35), fly = Math.round(a.fly * (.9 + .25 * dice()));
    w.spits.push({ by: p.by, x0: p.x, y0: a.high - .1, to, x: p.x, y: a.high, h: 1.9 + 1.5 * dice(), fly, t: 0, rock, n: p.n }); emit(w, 'spat', { x: p.x, y: a.high, rock });
  }
  const erupting = (w, p) => {
    const a = ABILITIES.volcano, by = w.f[p.by], foe = other(w, by); p.t++; if (!p.up) return busy(w, p.by, 'volcano') || (emit(w, 'unmark', { x: p.x }), false); p.up++; if (!w.live) p.up = Math.max(p.up, a.life);
    if (p.up >= a.first && p.up < a.life - 20 && (p.up - a.first) % a.every === 0 && p.n < a.shots) spit(w, p, foe, a); return p.up < a.life + 50;
  };
  const flying = (w, q) => {
    const a = ABILITIES.volcano, by = w.f[q.by], foe = other(w, by), k = ++q.t / q.fly; q.x = q.x0 + (q.to - q.x0) * k; q.y = q.y0 * (1 - k) + 4 * q.h * k * (1 - k);
    if (w.live && k > .5 && !foe.gone && w.frame - (foe.spat || -99) > a.rest && Math.abs(foe.x - q.x) < a.reach && foe.y < q.y + .35 && foe.y + 2.05 > q.y - .3) {
      const res = strike(w, by, foe, { dmg: q.rock ? a.rock : a.blob, kind: 'ability', ability: 'volcano', step: -1, stun: a.stun, push: .03, burn: q.rock ? 0 : a.burn, chip: a.chip, guard: a.guard, away: q.to >= q.x0 ? 1 : -1 }); if (res !== 'miss') { foe.spat = w.frame; emit(w, 'spitland', { x: q.x, y: q.y, rock: q.rock }); return false; }
    }
    if (k < 1) return true; emit(w, 'spitland', { x: q.to, y: 0, rock: q.rock }); if (!q.rock) lay(w, q.by, q.to, a.pr, a.puddle, 'blob'); return false;
  };
  // ---------- Floor Is Lava ----------
  function floor(w, f) {
    const u = ULTS.lavafloor, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t < u.leap) { f.y = Math.max(0, f.y - .14); f.x = footing(w, f.x, .3); f.from = [f.x, f.y]; } if (t === u.leap) emit(w, 'leap', { i: f.i, x: f.x });
    if (t >= u.leap && t < u.at) { const k = (t - u.leap) / (u.at - u.leap), v = 2 * k - 1; f.y = Math.max(f.from[1] * (1 - k), u.high * (k < .5 ? 1 - v * v : 1 - Exact.cube(v))); }
    if (t === u.at) {
      f.y = 0; f.jumps = 1; f.airDash = false; const s = w.frame % 2, order = s ? [0, 2, 1] : [2, 0, 1]; w.lake = { by: f.i, t: 0, k: 0, isles: u.isles.map(([x, r], n) => ({ x, r, sink: u.sinks[order.indexOf(n)] || 0, k: 0 })) }; emit(w, 'lavaslam', { i: f.i, x: f.x });
      if (foe.y < u.clear && foe.y > -.4 && over(w, foe.x) && !foe.gone) strike(w, f, foe, { dmg: u.slam, kind: 'ability', ability: 'lavafloor', ult: true, step: -1, knock: u.knock, up: u.up, spin: true, breaks: true, burn: 60, chip: u.blocked, guard: 60, away: foe.x > 3.6 ? -1 : foe.x < -3.6 ? 1 : foe.x >= f.x ? 1 : -1 }); w.stop = Math.max(w.stop, 14);
    }
    if (t === u.at + 10) f.inv = 0; if (t >= u.total) set(f, 'idle');
  }
  const flood = (w, q) => {
    const u = ULTS.lavafloor, by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live) q.t = Math.max(q.t, u.time - u.fade); q.k = Math.min(1, q.t / u.rise) * clamp((u.time - q.t) / u.fade, 0, 1);
    for (const s of q.isles) s.k = clamp((q.t - 4) / 22, 0, 1) * (s.sink && q.t > s.sink ? Math.max(0, 1 - (q.t - s.sink) / 40) : 1), s.shake = !!s.sink && q.t > s.sink - u.warn && s.k > 0;
    if (q.t > u.rise && q.t < u.time - u.fade * .6 && foe.y < .3 && foe.y > -.35 && over(w, foe.x) && !q.isles.some(s => s.k > .45 && Math.abs(foe.x - s.x) < s.r + .12)) singe(w, by, foe, u.nip, u.every, true);
    return q.t < u.time ? q : null;
  };

  return {
    lay,
    /** He uses one of his powers. */
    use(w, f, foe, a, id) { if (id === 'lavafist') fist(w, f, foe, a); else if (id === 'lavastomp') { if (f.t === a.at) { w.ripples.push({ by: f.i, x: f.x, t: 0, hit: false, had: 0, lim: [EDGE + 1, EDGE + 1] }); lay(w, f.i, f.x + f.face * .3, .6, 80, 'blob'); emit(w, 'magmastomp', { i: f.i, x: f.x + f.face * .3 }); } } else if (id === 'lavacombo') combo(w, f, foe, a); else volcano(w, f, foe, a); },
    ult: floor,
    /** How much faster he walks in his own sea of lava. */
    pace: (w, f) => w.lake && w.lake.by === f.i ? ULTS.lavafloor.fast : 1,
    run(w) {
      w.arms = w.arms.filter(m => busy(w, m.by, 'lavafist') || (m.end = (m.end || 0) + 1) < 8);
      w.ripples = w.ripples.filter(q => ripple(w, q)); w.geysers = w.geysers.filter(q => ++q.t < 46); w.peaks = w.peaks.filter(p => erupting(w, p)); w.spits = w.spits.filter(q => flying(w, q));
      w.lavas = w.lavas.filter(q => {
        const by = w.f[q.by], foe = other(w, by); q.t++; if (!w.live) q.time = Math.min(q.time, q.t + 20);
        if (q.t < q.time && (w.pool && Math.abs(w.pool.x - q.x) < 2.2 || w.pods.some(v => v.by !== q.by && v.k === 1 && Math.abs((v.leg === 1 ? v.from : v.mid) - q.x) < q.r + 1))) { emit(w, 'steam', { x: q.x, y: .3 }); q.time = q.t; }
        if (q.t > 5 && q.t < q.time && foe.y > -.3 && foe.y < LAVA.low && Math.abs(foe.x - q.x) < q.r + .18) singe(w, by, foe, LAVA.dmg, LAVA.every); return q.t < q.time + 34;
      });
      if (w.lake) w.lake = flood(w, w.lake);
    },
  };
}
