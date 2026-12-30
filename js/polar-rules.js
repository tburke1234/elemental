// The rules of Magnet: junk that circles around him, a magnet that pulls and then pushes, a hand that lifts them without touching them, and all the metal there is, packed into a ball around him until it bursts. His ultimate is the Mega Magnet, in metal-rules.js. No graphics in here.
// Everything lives in lists on the world, as plain numbers: halos (the rings of junk), junk (pieces in flight), minds (who he is holding up), and hoards (the metal he has pulled in).
// On a fighter: flip = how much longer he can turn the magnet round, grip 8 = held in the air by nothing.
import * as Exact from './exact.js';
import { ABILITIES, CHAIN, RULES } from './data.js';

const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, sign = x => x >= 0 ? 1 : -1;
/** Where piece n of the metal is, s steps after he began to pull: x, y, and how far along it is, 0 to 1. They come from both sides in turn; the last two are the fridge and the car. */
export function bitAt(q, n, s) {
  const A = ABILITIES.implosion, big = n - A.n, side = (n % 2 ? -1 : 1) * q.dir, k = Math.max(0, Math.min(1, big < 0 ? (s - 2 - n * A.gap) / A.fly : (s - A.big.go[big]) / A.big.fly)), e = k * (.25 + .75 * k), x0 = side * (RULES.edge + 2.8), h = big < 0 ? A.high[n % A.high.length] : A.big.high[big];
  return [x0 + (q.x - x0) * e, h + (q.y - h) * k * k * k, k];
}

export function polarRules({ strike, hurt, set, emit, other, over, footing, clamp, armored, EDGE, G, FLOORED }) {
  const slot = (f, id) => f.r.abilities.indexOf(id), loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble', 'frozen'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  /** A knock that takes health and nothing else. */
  const graze = (w, by, d, n, ability, y = d.y + 1.2) => { if (!w.live || n < 1 || d.hp <= 0) return; if (!d.chain) by.combo = 0; d.chain += CHAIN.small; by.combo++; d.lastHit = w.frame; emit(w, 'hit', { x: d.x, y, dmg: n, i: d.i, by: by.i, kind: 'ability', ability, step: -1, small: true, combo: by.combo }); hurt(w, d, by, n, { ability }); };
  const halo = (w, f) => w.halos.find(q => q.by === f.i && !q.out);

  // ---------- Scrap Ring ----------
  /** Where a piece of the ring is. z: towards the camera. */
  const spot = (q, n, by) => { const A = ABILITIES.scrapring, a = q.a + n / A.n * 6.28319; return [by.x + A.r * Exact.cos(a), by.y + 1.05 + .18 * Exact.sin(q.t * .05 + n * 2), A.r * .62 * Exact.sin(a)]; };
  function circle(w, q) {
    const A = ABILITIES.scrapring, by = w.f[q.by], foe = other(w, by); q.t++; q.a += A.spin; if (q.cool > 0) q.cool--; if (q.out) return ++q.out < 24;
    const done = () => { q.out = 1; by.cds[slot(by, 'scrapring')] = A.cd; emit(w, 'polringoff', { i: q.by, x: by.x, y: by.y + 1 }); };
    if (q.t >= A.time && by.ab !== 'scrapshot' || !w.live || by.state === 'ko' || by.state === 'ult' || by.back > 90 || !q.list.some(Boolean)) { done(); return true; }
    if (q.t > 10 && !q.cool && by.ab !== 'scrapshot' && loose(foe) && foe.back <= 0 && Math.abs(foe.x - by.x) < A.reach && Math.abs(foe.y - by.y) < A.high) {
      const calm = foe.y < .15 && !FLOORED.has(foe.state) && foe.state !== 'hit' && foe.inv <= 0, s = sign(foe.x - by.x);
      if (calm) { q.cool = A.every; strike(w, by, foe, K('scrapring', { dmg: A.dmg, stun: A.stun, push: 0, small: true, away: s })); if (foe.state === 'hit') foe.vx = s * .05; } else if (foe.state === 'hit' || foe.juggle) { q.cool = A.every; graze(w, by, foe, A.dmg, 'scrapring'); }
    }
    return true;
  }
  function shootRing(w, f, foe, a) {
    const q = halo(w, f), t = f.t - a.at; if (f.t === 1) f.last = 0; if (f.air) f.float = 2; f.face = sign(foe.x - f.x); if (!q || t < 0 || t % a.every) return; const left = q.list.map((on, i) => on ? i : -1).filter(i => i >= 0); if (!left.length) return;
    let best = left[0], far = -9; for (const i of left) { const [x] = spot(q, i, f), d = (x - f.x) * f.face; if (d > far) { far = d; best = i; } } const [x, y, z] = spot(q, best, f), last = left.length === 1; q.list[best] = 0;
    const T = Math.max(8, Math.abs(foe.x - x) / a.v), ty = Math.max(.5, foe.y + 1.1 + foe.vy * T * .4); w.junk.push({ by: f.i, x, y, z, vx: clamp((foe.x + foe.vx * T * .6 - x) / T, -a.v, a.v), vy: clamp((ty - y) / T, -.2, .2), t: 0, k: best, last }); emit(w, 'polshot', { i: f.i, x, y, n: best, last });
    if (last) { q.out = 1; f.last = f.t; f.cds[slot(f, 'scrapring')] = ABILITIES.scrapring.cd; }
  }
  function fly(w, j) {
    const A = ABILITIES.scrapshot, by = w.f[j.by], foe = other(w, by); j.t++; if (Math.abs(j.vx) < .12) j.vx = by.face * A.v; const dx = foe.x - j.x; if (dx * j.vx > 0 && loose(foe)) j.vy += clamp((foe.y + 1.1 - j.y) * .010 - j.vy * .06, -.012, .012); j.x += j.vx; j.y += j.vy; j.z *= .86;
    if (Math.abs(dx) < .62 && j.y > foe.y - .1 && j.y < foe.y + 2.1 && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe)) {
      const dir = sign(j.vx), res = j.last ? strike(w, by, foe, K('scrapshot', { ...A.end, away: dir })) : foe.juggle ? (graze(w, by, foe, A.dmg, 'scrapshot'), foe.float = Math.max(foe.float, 9), 'hit') : strike(w, by, foe, K('scrapshot', { dmg: A.dmg, stun: A.stun, push: 0, small: true, away: dir })); if (res !== 'miss') { emit(w, 'poljunk', { x: j.x, y: j.y, k: j.k, dir }); return false; }
    }
    if (j.y < .16 && over(w, j.x, 0)) { emit(w, 'poljunk', { x: j.x, y: .16, k: j.k, dir: 0 }); return false; } return j.t < 70;
  }

  // ---------- Magnet Pull and Push ----------
  function pull(w, f, foe, a) {
    const A = f.air ? { ...a, ...a.air } : a, t = f.t; if (f.air) f.float = 2; if (t === 1) { f.path = null; f.swept = false; f.last = 0; emit(w, 'polarm', { i: f.i }); } if (t < A.at) { f.face = sign(foe.x - f.x); return; }
    if (t === A.at) { f.flip = a.flip; f.cds[slot(f, 'polarpull')] = a.wait; emit(w, 'polpull', { i: f.i, x: f.x, y: f.y + 1.2, dir: f.face }); }
    if (!f.path && !f.swept && t < A.at + a.open && (foe.x - f.x) * f.face > -.2 && Math.abs(foe.x - f.x) <= a.reach && Math.abs(foe.y - f.y) < a.high && loose(foe)) {
      const res = strike(w, f, foe, K('polarpull', { dmg: a.dmg, stun: a.stun, push: 0 })); if (res === 'hit' && !armored(foe) && foe.hp > 0) { f.path = { t, x: foe.x, y: foe.y }; f.swept = true; set(foe, 'hit'); foe.stun = a.stun; foe.hitStep = -1; foe.vx = foe.vy = 0; foe.inv = 0; foe.spin = false; foe.tow = true; } else if (res !== 'miss') f.swept = true;
    }
    const p = f.path; if (p && foe.tow && foe.state === 'hit' && t - p.t <= a.pull) { const k = (t - p.t) / a.pull, e = k * k * (3 - 2 * k), to = clamp(f.x + f.face * 1.4, .2 - EDGE, EDGE - .2), ty = f.air ? Math.max(0, f.y - .1) : 0; foe.x = p.x + (to - p.x) * e; foe.y = p.y + (ty - p.y) * e + a.lift * Exact.sin(k * Math.PI) * (k < 1); foe.vy = 0; if (k === 1) { foe.tow = false; if (f.air && foe.y > .3) { foe.float = 20; f.float = 18; } emit(w, 'polgot', { i: foe.i, x: foe.x, y: foe.y + 1.1 }); } }
    if (t > A.at + 7 && f.buf.a2 > 0) { f.buf.a2 = 0; foe.tow = false; f.ab = 'polarpush'; f.t = 0; f.path = null; emit(w, 'ability', { i: f.i, id: 'polarpush', air: f.air }); }
  }
  function push(w, f, foe, a) {
    const A = f.air ? { ...a, ...a.air } : a, t = f.t; if (f.air && t < A.at) f.float = 2; if (t < A.at) f.face = sign(foe.x - f.x); if (t !== A.at) return; f.flip = 0; f.cds[slot(f, 'polarpull')] = ABILITIES.polarpull.cd; emit(w, 'polpush', { i: f.i, x: f.x, y: f.y + 1.2, dir: f.face });
    if ((foe.x - f.x) * f.face > -.4 && Math.abs(foe.x - f.x) <= a.reach && Math.abs(foe.y - f.y) < a.high && loose(foe)) strike(w, f, foe, K('polarpush', { dmg: a.dmg, knock: a.knock, up: a.up, spin: true, away: f.face }));
    if (f.air) { f.float = 0; f.vy = a.hop; f.vx = -f.face * .05; }           // it throws him off as well: a jump
  }

  // ---------- Mind Grab ----------
  function reach(w, f, foe, a) {
    const t = f.t; if (f.air) f.float = 2; if (t === 1) { f.swept = false; f.last = 0; emit(w, 'polmind', { i: f.i }); } if (t < a.at) { f.face = sign(foe.x - f.x); return; }
    if (t === a.at) {
      emit(w, 'polreach', { i: f.i, x: f.x, y: f.y + 1.4, dir: f.face }); if (Math.abs(foe.x - f.x) > a.reach || Math.abs(foe.y - f.y) > a.high || !loose(foe)) return;
      const heavy = armored(foe), res = strike(w, f, foe, K('mindgrab', { dmg: a.dmg, knock: .01, up: .05 })); if (res === 'hit' && !heavy && foe.state === 'launch') { f.swept = 'hit'; foe.grip = 8; foe.spin = false; w.minds.push({ by: f.i, t: 0, n: 0, ph: 1, x: foe.x, x0: foe.x, y0: foe.y, s: 0, slam: 0, way: 0 }); emit(w, 'polheld', { i: foe.i, x: foe.x, y: foe.y + 1.1 }); w.stop = Math.max(w.stop, 7); }
      return;
    }
    const q = f.swept === 'hit' && w.minds.find(q => q.by === f.i && q.ph === 1); if (!q) { if (f.swept === 'hit') { f.swept = 'over'; f.last = t; } return; } f.face = Math.abs(foe.x - f.x) > .3 ? sign(foe.x - f.x) : f.face;
    if (!q.slam && q.n > a.soon && (f.buf.a3 > 0 || q.n >= a.time)) { q.slam = q.n; q.way = f.want || 0; f.buf.a3 = 0; q.sy = foe.y; emit(w, 'polswing', { i: f.i, x: foe.x, y: foe.y + 1, way: q.way }); }
  }
  function lift(w, q) {
    const A = ABILITIES.mindgrab, by = w.f[q.by], foe = other(w, by); q.t++; q.n++; if (q.ph === 2) return q.n < 22; const off = () => { q.ph = 2; q.n = 0; if (foe.grip === 8) foe.grip = 0; };
    if (foe.state !== 'launch') { off(); return true; } if (!w.live || by.state !== 'ability' || by.ab !== 'mindgrab') { off(); foe.vy = 0; foe.t = 0; emit(w, 'polletgo', { i: foe.i, x: foe.x, y: foe.y + 1 }); return true; }
    foe.vx = 0; foe.vy = G; foe.grip = 8; foe.t = Math.min(foe.t, 9); const v = A.v;
    if (!q.slam) {
      q.s += ((by.want || 0) * v - q.s) * .14; q.x = clamp(q.x + q.s, .5 - EDGE, EDGE - .5); foe.x += clamp(q.x - foe.x, -.3, .3); const k = ease(q.n / 20); foe.y = q.y0 + (A.lift + by.y * .6 - q.y0) * k + .10 * Exact.sin(q.n * .13) * k;
      if (A.squeeze.includes(q.n)) { const n = Math.min(A.crush, Math.ceil(foe.hp) - 1); emit(w, 'polsqueeze', { x: foe.x, y: foe.y + 1.1 }); if (n > 0) { graze(w, by, foe, n, 'mindgrab'); } } return true;
    }
    const m = q.n - q.slam;
    if (q.way) { foe.y += .02; foe.x = clamp(foe.x - q.way * .03, .3 - EDGE, EDGE - .3); if (m >= 6) { off(); emit(w, 'polthrow', { x: foe.x, y: foe.y + 1.1, way: q.way }); strike(w, by, foe, K('mindgrab', { ...A.throw, grab: true, spin: true, away: q.way })); } return true; }
    foe.y = Math.max(.04, q.sy * (1 - Exact.sq(m / A.fall)) + .25 * Exact.sin(Math.min(1, m / A.fall) * Math.PI)); if (m >= A.fall) { foe.y = .04; off(); emit(w, 'polslam', { x: foe.x, i: foe.i }); strike(w, by, foe, K('mindgrab', { ...A.slam, grab: true, juggle: true, away: sign(foe.x - by.x) })); w.stop = Math.max(w.stop, 9); } return true;
  }

  // ---------- Implosion ----------
  /** All the metal comes flying to him and hurts whoever is in its way (ph 0), it is a ball with him in it, he crushes it together, and then it flies apart (ph 1). */
  function hoard(w, q) {
    const A = ABILITIES.implosion, by = w.f[q.by], foe = other(w, by), s = ++q.t; if (q.out) return ++q.out < 60; const mine = by.state === 'ability' && by.ab === 'implosion';
    if (q.ph) {                                                // the pieces fly out, and hit whoever they get to
      q.m++; q.r = 1.2 + A.v * q.m; if (!q.hit && w.live && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe) && Math.abs(foe.x - q.x) <= q.r && Math.abs(foe.y + 1 - q.y) < 2.4) { const s = sign(foe.x - q.x), res = strike(w, by, foe, K('implosion', { ...A.shard, away: s })); if (res !== 'miss') { q.hit = 1; emit(w, 'polshard', { x: foe.x - s * .4, y: foe.y + 1.1, dir: s }); if (foe.state === 'hit') foe.vx = s * A.shard.push; } } return q.m < 80;
    }
    if (!mine || !w.live) { q.out = 1; emit(w, 'polspill', { i: q.by, x: q.x, y: q.y }); return true; } q.x = by.x; q.y = by.y + 1.12;
    for (let n = 0; n < A.n + 2; n++) {
      if (q.got[n]) continue; const [x, y, k] = bitAt(q, n, s), [px] = bitAt(q, n, s - 1); if (k <= 0) continue; const big = n >= A.n, go = sign(q.x - x), wide = big ? .95 : .42; if (k >= 1) { q.got[n] = 1; emit(w, 'polclank', { i: q.by, x: q.x - go * .9, y: q.y, n, big }); continue; }
      if (!loose(foe) || !(foe.inv <= 0 || foe.juggle && !foe.safe) || foe.x < Math.min(x, px) - wide || foe.x > Math.max(x, px) + wide || y < foe.y - (big ? .7 : .15) || y > foe.y + (big ? 2.5 : 2.1)) continue;
      const D = big ? A.big : A, calm = foe.y < .15 && !FLOORED.has(foe.state); q.got[n] = 2; let res = 'hit'; if (calm) res = strike(w, by, foe, K('implosion', { dmg: D.dmg, stun: D.stun, push: 0, small: !big, away: go })); else { graze(w, by, foe, D.dmg, 'implosion', y); if (foe.state === 'launch') foe.float = Math.max(foe.float, 7); }
      if (res === 'miss') q.got[n] = 0; else { emit(w, 'polpelt', { x: foe.x - go * .3, y: clamp(y, foe.y + .3, foe.y + 1.8), n, big, dir: go }); if (foe.state === 'hit') foe.vx = go * A.drag; if (big && res === 'hit') w.stop = Math.max(w.stop, 6); }
    }
    if (s === A.crush) { emit(w, 'polcrush', { i: q.by, x: q.x, y: q.y }); if (loose(foe) && Math.abs(foe.x - q.x) < 1.95 && Math.abs(foe.y - by.y) < 2) { if (foe.y < .15 && foe.inv <= 0) strike(w, by, foe, K('implosion', { dmg: A.squash, stun: A.burst - A.crush + 6, push: 0, small: true, away: sign(foe.x - q.x) })); else if (foe.juggle && !foe.safe) { graze(w, by, foe, A.squash, 'implosion'); foe.float = Math.max(foe.float, A.burst - A.crush); } } }
    if (s >= A.burst) {
      q.ph = 1; q.m = 0; emit(w, 'polburst', { i: q.by, x: q.x, y: q.y }); w.stop = Math.max(w.stop, 8); const dx = foe.x - q.x;
      if (Math.abs(dx) < A.r && Math.abs(foe.y - by.y) < 3 && loose(foe) && (foe.inv <= 0 || foe.juggle && !foe.safe) && strike(w, by, foe, K('implosion', { ...A.blast, spin: true, away: Math.abs(dx) > .1 ? sign(dx) : by.face })) !== 'miss') q.hit = 1;
    }
    return true;
  }

  return {
    use(w, f, foe, a, id) {
      if (id === 'scrapshot') return shootRing(w, f, foe, a); if (id === 'polarpull') return pull(w, f, foe, a); if (id === 'polarpush') return push(w, f, foe, a); if (id === 'mindgrab') return reach(w, f, foe, a); const A = f.air && a.air ? a.air : a;
      if (id === 'implosion') {                                // he hangs in the middle of it
        const s = f.t - a.at; if (s < a.burst) { f.vx = 0; f.vy = 0; if (s > 0 || f.air) f.float = 2; if (!f.air) f.y = a.lift * ease((s - 12) / 34); } if (s === 0) { w.hoards = w.hoards.filter(q => q.by !== f.i || q.ph || q.out); w.hoards.push({ by: f.i, dir: f.face, x: f.x, y: f.y + 1.12, t: 0, ph: 0, m: 0, r: 0, hit: 0, out: 0, got: Array(a.n + 2).fill(0) }); emit(w, 'polsuck', { i: f.i, x: f.x, y: f.y + 1.1 }); } return;
      }
      if (f.air && a.air) f.float = 2; if (f.t !== A.at) return;
      if (id === 'scrapring') { w.halos = w.halos.filter(q => q.by !== f.i); w.halos.push({ by: f.i, t: 0, a: 0, cool: 0, out: 0, list: Array(a.n).fill(1) }); f.cds[slot(f, id)] = a.wait; emit(w, 'polring', { i: f.i, x: f.x, y: f.y + 1 }); }
    },
    total(f, a, id) {
      if (id === 'scrapshot') return f.last ? f.last + a.after : 999; if (id === 'polarpull') return f.path ? f.path.t + a.pull + 3 : f.air ? a.air.total : a.total; if (id === 'mindgrab') return f.swept === 'hit' ? 999 : f.last ? f.last + a.after : a.total; return f.air && a.air ? a.air.total ?? a.total : a.total;
    },
    /** The ring is shot off with the button that made it, and the magnet that pulls also pushes. */
    which: (w, f, id) => id === 'scrapring' && halo(w, f) ? 'scrapshot' : id === 'polarpull' && f.flip > 0 ? 'polarpush' : id,
    spot,
    run(w) {
      for (const f of w.f) if (f.flip > 0 && !--f.flip && f.r.abilities.includes('polarpull')) f.cds[slot(f, 'polarpull')] = Math.max(0, ABILITIES.polarpull.cd - ABILITIES.polarpull.flip);
      w.halos = w.halos.filter(q => circle(w, q)); w.junk = w.junk.filter(j => fly(w, j)); w.minds = w.minds.filter(q => lift(w, q)); w.hoards = w.hoards.filter(q => hoard(w, q));
    },
  };
}
