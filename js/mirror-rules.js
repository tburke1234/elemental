// The rules of Mirror: flying glass, a wall that sends everything back, a door from one mirror to the next, a beam of light that bounces across the map, and a whole world made of mirrors. No graphics in here.
// Everything lives in lists on the world, as plain numbers: glints (flying glass), echoes (what the shield sends back), panes (the shield), gates (the mirrors he steps through), rays (the light), and dim (the Mirror Dimension, one at a time).
// On a fighter: brace = how long he has been holding block (a block right before the wall takes half), grip 13 = he falls through the Mirror Dimension.
import * as Exact from './exact.js';
import { ABILITIES, ULTS } from './data.js';

const sign = x => x >= 0 ? 1 : -1, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
/** Which way is down in the Mirror Dimension: the floor, the right wall, the ceiling, the left wall. The next one is always a quarter turn to the left. */
export const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The way of the light: from his hand up to the first mirror, down to the floor, up to the next mirror, and so on. Every mirror stands exactly so that the light goes on to the next point. aim: where it meets the floor for the first time. */
export function rayPath(q, aim = q.aim) {
  const A = ABILITIES.lightbeam, P = [[q.hx, q.hy]];
  for (let k = 0; k < q.n; k++) { const x = q.mx + q.dir * A.gap * k, to = aim + q.dir * A.gap * k; P.push([x, q.top]); if (Math.abs(to) > q.edge) { P.push([x + (to - x) * 2.2, q.top * (1 - 2.2)]); return P; } P.push([to, .05]); }
  const [x, y] = P.at(-1); P.push([x + q.dir * A.gap * .8, y + q.top * 1.6]); return P;
}

export function mirrorRules({ strike, hurt, set, emit, other, over, footing, clamp, turnBack, EDGE, G }) {
  const slot = (f, id) => f.r.abilities.indexOf(id), loose = foe => !foe.gone && !['held', 'ult', 'ko', 'bubble'].includes(foe.state), K = (id, o) => ({ kind: 'ability', ability: id, step: -1, chip: ABILITIES[id].chip, guard: ABILITIES[id].guard, ...o });
  const door = (w, f) => w.gates.find(g => g.by === f.i && g.home && !g.out);

  // ---------- Mirror Shards ----------
  function throwGlass(w, f, foe, a) {
    const A = f.air ? { ...a, ...a.air } : a, x = f.x + f.face * .8, y = f.y + 1.3, dx = Math.max(1.2, Math.abs(foe.x - x)), mid = f.air ? clamp(Exact.atan2(foe.y + 1 - y, (foe.x - x) * f.face > .2 ? dx : 1.2), -1.25, .8) : clamp(Exact.atan2(foe.y + 1.1 - y, dx), -.12, .85);
    for (let k = 0; k < a.n; k++) { const u = k / (a.n - 1) - .5, an = mid + u * A.fan, c = Exact.cos(an), s = Exact.sin(an), v = a.v * (1 - .16 * Math.abs(u)); w.glints.push({ by: f.i, k, x: x + f.face * (.12 - .3 * Math.abs(u)), y: y + u * .85, vx: f.face * c * v, vy: s * v, t: 0, leg: 0, n: 0 }); }
    emit(w, 'glasspunch', { i: f.i, x, y, dir: f.face, air: f.air });
  }
  function glint(w, q) {
    const A = ABILITIES.mirrorshards, by = w.f[q.by], foe = other(w, by); q.t++;
    if (!q.leg) { if ((q.x - foe.x) * sign(q.vx) > A.past + q.k % 3 * .35 || Math.abs(q.x) > EDGE + .9 || q.t > 44) { q.leg = 1; q.n = 0; if (q.k === 3) emit(w, 'glassturn', { x: q.x, y: q.y }); } }
    else {       // it hangs there for a moment, turns around, and flies home
      q.n++; const dx = by.x - q.x, dy = by.y + 1.25 + (q.k - 3) * .10 - q.y, l = Exact.hypot(dx, dy) || 1, v = q.n < A.hang ? 0 : Math.min(A.v * 1.05, (q.n - A.hang) * .016), t = q.n < A.hang ? .14 : .20; q.vx += (dx / l * v - q.vx) * t; q.vy += (dy / l * v - q.vy) * t;
      if (q.n > A.hang && l < .75) { if (q.k % 2 === 0) emit(w, 'glasshome', { i: q.by, x: q.x, y: q.y }); return false; } if (q.n > 130 || by.state === 'ko') return false;
    }
    q.x += q.vx; q.y += q.vy; if (q.y < .1 && q.vy < 0 && over(w, q.x, 0)) { q.y = .1; q.vy = Math.abs(q.vy) * .4; if (!q.leg) { q.leg = 1; q.n = 0; } }
    const fast = Exact.hypot(q.vx, q.vy) > .06; if (fast && Math.abs(q.x - foe.x) < .52 && q.y > foe.y - .05 && q.y < foe.y + 2.05 && loose(foe)) { const res = strike(w, by, foe, K('mirrorshards', { dmg: q.leg ? A.back : A.dmg, stun: A.stun, push: A.push, small: true, away: sign(q.vx) })); if (res !== 'miss') { emit(w, 'glasshit', { x: q.x, y: q.y, dir: sign(q.vx), n: q.k }); return false; } }
    return q.y > -7;
  }

  // ---------- Mirror Shield ----------
  const raise = (w, f, a) => { w.panes.push({ by: f.i, x: f.x + f.face * a.ahead, y: f.y, dir: f.face, t: 0, hits: 0, bank: 0 }); emit(w, 'paneup', { i: f.i, x: f.x + f.face * a.ahead, y: f.y }); };
  function shield(w, f, foe, a) {
    if (f.t === 1) { f.path = { end: 0 }; emit(w, 'panecall', { i: f.i, x: f.x + f.face * a.ahead, y: f.y }); } if (f.air && !f.path.end) f.float = 2; if (f.t < a.up) f.face = sign(foe.x - f.x);
    if (f.t === a.up && !w.panes.some(p => p.by === f.i)) raise(w, f, a);
    const P = w.panes.find(p => p.by === f.i); if (!P || f.path.end) return; P.x = f.x + P.dir * a.ahead; P.y = f.y;
    const n = turnBack(w, f, a.ahead + .75); if (n) { P.hits += n; w.stop = Math.max(w.stop, 5); emit(w, 'mirrored', { i: f.i, x: P.x, y: P.y + 1.2, dmg: 0, shot: true }); }
    if (f.buf['a' + (slot(f, 'mirrorshield') + 1)] && f.t > a.up + 8 || f.t >= a.up + a.time) {
      f.buf = {}; f.path.end = f.t + a.after; w.panes = w.panes.filter(p => p !== P); emit(w, 'paneburst', { i: f.i, x: P.x, y: P.y + 1.15, dir: P.dir, hits: P.hits }); const B = a.burst, d = (foe.x - f.x) * P.dir;
      if (d > -.3 && d < a.r && Math.abs(foe.y - f.y) < 2 && loose(foe)) strike(w, f, foe, K('mirrorshield', { dmg: B.dmg + B.more * Math.min(3, P.hits) + Math.min(40, Math.round(P.bank * .5)), knock: B.knock, up: B.up, away: P.dir }));
    }
  }
  /** Somebody hits him while the glass is up. Returns true if the glass took it. */
  function guards(w, a, d, h) {
    if (d.ab !== 'mirrorshield' || d.state !== 'ability' || h.grab || d.path?.end) return false; const A = ABILITIES.mirrorshield; if (!w.panes.some(p => p.by === d.i)) { if (d.t > A.up) return false; if (Math.abs(a.x - d.x) > .3) d.face = sign(a.x - d.x); d.t = A.up; d.path = { end: 0 }; raise(w, d, A); }       // hit in the very moment he puts it up: it still catches that
    const P = w.panes.find(p => p.by === d.i); if (!P) return false; const from = h.away ? -h.away : sign(a.x - d.x); if (from !== P.dir && Math.abs(a.x - d.x) > .3) return false;
    const x = P.x, y = clamp(a.y + 1.25, d.y + .5, d.y + 2);
    if (h.ult) { w.panes = w.panes.filter(p => p !== P); emit(w, 'panebreak', { i: d.i, x, y: d.y + 1.15, dir: -P.dir }); w.stop = 6; if (!hurt(w, d, a, Math.max(1, Math.round(h.dmg * A.ult)), h)) { set(d, 'hit'); d.stun = 22; d.hitN++; d.hitStep = -1; d.ab = null; } return true; }
    if (h.small) { P.bank += h.dmg; emit(w, 'panetick', { i: d.i, x, y }); return true; }
    P.hits++; w.stop = 8; const dmg = clamp(Math.round(h.dmg * A.give), A.least, A.most); emit(w, 'mirrored', { i: d.i, x, y, dmg });
    if (h.kind !== 'ability') strike(w, d, a, K('mirrorshield', { dmg, knock: .55, up: .125, away: P.dir })); else w.echoes.push({ by: d.i, x: x + P.dir * .3, y, vx: P.dir * A.v, vy: 0, t: 0, dmg });
    return true;
  }
  function echo(w, q) {
    const A = ABILITIES.mirrorshield, by = w.f[q.by], foe = other(w, by), dx = foe.x - q.x, dy = foe.y + 1.1 - q.y; q.t++; if (dx * q.vx > 0) q.vy += (dy / (Exact.hypot(dx, dy) || 1) * A.v - q.vy) * .14; q.x += q.vx; q.y += q.vy;
    if (Math.abs(foe.x - q.x) < .55 && q.y > foe.y - .1 && q.y < foe.y + 2.2 && loose(foe) && strike(w, by, foe, K('mirrorshield', { dmg: q.dmg, stun: 24, push: .05, away: sign(q.vx) })) !== 'miss') return false; return q.t < 80 && Math.abs(q.x) < EDGE + 4;
  }

  // ---------- Mirror Step ----------
  function stepIn(w, f, foe, a, id) {
    const t = f.t, back = id === 'mirrorback', out = a.in + a.away; if (f.air && t < out) f.float = 2;
    if (t === 1) {
      f.path = { x: 0, y: 0 }; const home = door(w, f); if (!back) w.gates = w.gates.filter(g => g.by !== f.i); else if (!home) { set(f, 'idle'); f.ab = null; return; }
      if (back) f.path = { x: home.x - home.dir * .5, y: home.y }; w.gates.push({ by: f.i, x: f.x + f.face * .62, y: f.y, dir: f.face, t: 0, home: !back, out: 0 }); emit(w, 'gateopen', { i: f.i, x: f.x + f.face * .62, y: f.y });
    }
    if (t > 3 && t < a.in) { const x = f.x + f.face * .055; if (over(w, x)) f.x = x; }
    if (t === a.in) {
      if (!back) {
        const s = sign(foe.x - f.x), run = f.want && f.want !== s; let x = run ? f.x + f.want * a.side : clamp(foe.x + s * a.past, f.x - a.far, f.x + a.far); if (!run && Math.abs(x) > EDGE - .35) x = foe.x - s * a.past; f.path.x = footing(w, x, .35); f.path.y = !run && foe.y > .7 && over(w, foe.x, 0) ? clamp(foe.y - .1, 0, 3.2) : 0; f.path.run = !!run; f.cds[slot(f, 'mirrorstep')] = a.wait;
      } else for (const g of w.gates) if (g.by === f.i && g.home) { g.out = 1; g.used = true; }
      w.gates.push({ by: f.i, x: f.path.x - sign(foe.x - f.path.x) * .5, y: f.path.y, dir: sign(foe.x - f.path.x), t: 0, home: false, out: 0, exit: true }); emit(w, 'gatein', { i: f.i, x: f.x + f.face * .4, y: f.y, to: f.path.x, ty: f.path.y });
    }
    if (t >= a.in && t < out) { f.gone = true; f.inv = 5; f.vx = f.vy = 0; const k = 1 / (out - t); f.x += (f.path.x - f.x) * k; f.y += (f.path.y - f.y) * k; }
    if (t === out) { f.gone = false; f.x = f.path.x; f.y = f.path.y; f.vx = f.vy = 0; f.face = sign(foe.x - f.x); f.jumps = 1; emit(w, 'gateout', { i: f.i, x: f.x, y: f.y, dir: f.face }); }
    if (t > out && f.y > .2 && t < out + a.hit + 6) f.float = 2;
    if (!back && !f.path.run && t === out + a.hit) { const d = (foe.x - f.x) * f.face; if (d > -.35 && d < a.reach && Math.abs(foe.y - f.y) < 1.5 && loose(foe)) strike(w, f, foe, K('mirrorstep', { dmg: a.dmg, stun: a.stun, push: a.push, knock: foe.juggle ? .3 : 0, up: foe.juggle ? .10 : 0 })); }
  }
  const gate = (w, g) => {
    const A = ABILITIES.mirrorstep, by = w.f[g.by]; g.t++; if (g.out) return ++g.out < 14; if (by.state === 'ko' || !w.live) { g.out = 1; return true; }
    if (g.home) { if (g.t >= A.gate) { g.out = 1; by.cds[slot(by, 'mirrorstep')] = Math.max(by.cds[slot(by, 'mirrorstep')], A.cd - A.gate + 60); emit(w, 'gateoff', { x: g.x, y: g.y }); } } else if (g.t > (g.exit ? A.away + 9 : A.in + 10)) { g.out = 1; emit(w, 'gateoff', { x: g.x, y: g.y, small: true }); } return true;
  };

  // ---------- Light Beam ----------
  function shine(w, f, foe, a) {
    const t = f.t; if (f.air) { f.float = 2; f.vx = 0; }
    if (t === 1) { f.path = { end: 0 }; w.rays = w.rays.filter(q => q.by !== f.i); emit(w, 'raycall', { i: f.i }); }
    if (t === a.at) {
      const dir = f.face, mx = f.x + dir * a.first, top = a.top + Math.min(1, f.y * .5); let n = 1; while (n < a.most && Math.abs(mx + dir * a.gap * n) < EDGE + .9 && (mx + dir * a.gap * n) * dir < EDGE + .9) n++;
      w.rays.push({ by: f.i, dir, hx: f.x + dir * .62, hy: f.y + 1.42, mx, top, n, edge: EDGE + .05, aim: mx + dir * a.gap * .5, t: 0, on: 0, wet: 0, hits: 0, out: 0, touch: false }); emit(w, 'rayset', { i: f.i, x: mx, y: top, n, dir, gap: a.gap });
    }
    const q = w.rays.find(q => q.by === f.i && !q.out); if (!q) return; if (t < a.lit + 2) q.hx = f.x + q.dir * .62;
    const base = q.mx + q.dir * a.gap * .5; let go; if (f.want) go = f.want * a.turn; else { const s = a.gap, d = foe.x - q.aim, near = d - Math.round(d / s) * s; go = clamp(near, -a.drift, a.drift); } const was = q.aim; q.aim = clamp(q.aim + go, base - a.gap * .5, base + a.gap * .5); if (f.want && Math.abs(q.aim - was) > .01 && w.frame % 9 === 0) emit(w, 'rayturn', { i: f.i });
    if (t === a.lit) { q.on = 1; emit(w, 'raylit', { i: f.i, x: q.hx, y: q.hy }); }
    const done = f.path.end; if (!q.on || done) return; q.on++;
    const P = rayPath(q); q.touch = false; for (let k = 1; k < P.length && !q.touch; k++) { const [ax, ay] = P[k - 1], [bx, by] = P[k]; for (const h of [.25, .8, 1.35, 1.85]) { const s = (foe.y + h - ay) / (by - ay || 1e-4); if (s >= 0 && s <= 1 && Math.abs(ax + (bx - ax) * s - foe.x) < a.r + .32) { q.touch = true; break; } } }
    const last = t >= a.lit + a.time || f.buf['a' + (slot(f, 'lightbeam') + 1)] && q.on > 12, can = q.touch && loose(foe);
    if (last) { f.buf = {}; f.path.end = t + a.after; q.out = 1; emit(w, 'raydone', { i: f.i, hit: can }); if (can) strike(w, f, foe, K('lightbeam', { ...a.last, away: sign(foe.x - f.x) })); return; }
    if (can) { if (q.wet++ % a.every === 0 && strike(w, f, foe, K('lightbeam', { dmg: a.dmg, stun: a.stun, push: .004, small: true, away: q.dir })) !== 'miss') { q.hits++; emit(w, 'rayhit', { x: foe.x, y: foe.y + 1.1 }); } } else q.wet = 0;
  }
  const ray = (w, q) => { const f = w.f[q.by]; q.t++; if (q.out) return ++q.out < 20; if (f.state !== 'ability' || f.ab !== 'lightbeam') { q.out = 1; q.cut = true; emit(w, 'raycut', { i: q.by }); } return true; };

  // ---------- Mirror Dimension ----------
  // n: steps since the world broke. x, y: where the middle of them is, v: how fast they fall, g: which way is down, mir: -1 while everything is mirrored, turn: how often the world has turned, k: and which way the last time (1 right, 3 left, 2 flipped over). ph: 0 they lie there, 1 they fall, 2 he crushes the whole thing. m: steps in this part.
  function dimension(w, f) {
    const u = ULTS.mirrordimension, t = f.t, foe = other(w, f); f.vx = f.vy = 0; f.inv = 999;
    if (t === 1) { if (w.dim && !w.dim.out) { f.ult = u.need; f.inv = 0; set(f, 'idle'); return; } w.dim = { by: f.i, t: 0, n: -1, ph: 0, m: 0, g: 0, mir: 1, turn: 0, k: 0, v: 0, x: 0, y: 0, hits: 0, heavy: false, out: 0, fx: f.x, fy: 0, half: false }; emit(w, 'dimcall', { i: f.i, x: f.x }); }
    const q = w.dim; if (q.n < 0) { f.y = Math.max(0, f.y - .16); f.x = footing(w, f.x + clamp(footing(w, f.x, .6) - f.x, -.06, .06), .1); } if (t === u.crack) emit(w, 'dimcrack', { i: f.i, x: f.x + f.face * .7, y: f.y + 1.5 }); if (t < u.smash) return;
    const free = () => { if (q.n >= 0 && foe.state === 'launch') { foe.grip = 0; foe.t = 0; foe.vx = foe.vy = 0; foe.x = footing(w, foe.x, .4); } }, over_ = () => { if (q.n >= 0 && q.ph < 3) emit(w, 'dimgone', { i: f.i }); free(); q.ph = 3; f.x = footing(w, f.x, .4); f.y = 0; f.inv = 0; set(f, 'idle'); };
    if (q.n < 0) {
      if (!w.live || t > u.smash + 260) return over_(); if (foe.gone || ['ko', 'ult', 'held', 'bubble'].includes(foe.state) || foe.y < -.2 || foe.back > 60) return;
      q.n = 0; q.heavy = foe.mech > 0; q.x = foe.x; q.y = foe.y + 1; q.fx = f.x; q.fy = f.y; if (!q.heavy) { Object.assign(foe, { link: -1, move: null, ab: null, path: null, vx: 0, vy: 0, hitStep: -1 }); set(foe, 'launch'); foe.spin = false; foe.inv = 999; } w.stop = 6; emit(w, 'dimbreak', { i: f.i, x: f.x + f.face * .7, y: f.y + 1.5 });
    }
    const n = ++q.n, KU = { kind: 'ability', ability: 'mirrordimension', ult: true, step: -1, grab: true }, [bx, lo, hi] = [u.wide, u.low, u.high]; if (q.ph < 3 && (!w.live || foe.state === 'ko')) return over_(); if (q.ph < 3 && foe.mech > 1) foe.mech++;
    const hold = () => { if (q.heavy) { foe.x = clamp(foe.x, .4 - bx, bx - .4); return; } if (foe.state !== 'launch') { set(foe, 'launch'); foe.inv = 999; } foe.grip = 13; foe.x = q.x; foe.y = Math.max(.05, q.y - 1); foe.vx = 0; foe.vy = G; foe.t = Math.min(foe.t, 9); };
    if (q.ph < 3) { const k = ease(n / u.open); f.x = q.fx * (1 - k); f.y = q.fy + (u.mid - q.fy) * k; }
    if (n < u.open) { q.x += clamp(clamp(q.x, 1 - bx, bx - 1) - q.x, -.08, .08); q.y += (u.float - q.y) * .06; return hold(); }
    if (q.ph === 0) {
      q.m++; if (!q.hits) q.y += .006 * Exact.sin(n * .12);
      if (q.hits >= u.most && q.m > u.rest || n > u.limit || q.hits >= u.least && q.m > 6 && (f.buf.punch || f.buf.ult)) { q.ph = 2; q.m = 0; f.buf = {}; emit(w, 'dimclench', { i: f.i }); return hold(); }
      const s = f.want, jump = f.buf.jump, auto = q.m > (q.hits ? u.still : u.still + 14); if (q.m > (q.hits ? u.rest : 4) && (s || jump || auto)) { const k = jump ? 2 : s ? s > 0 ? 1 : 3 : [1, 2, 3, 2, 1, 2][q.hits % 6]; q.g = (q.g + (k === 2 ? 2 : (k === 1 ? 1 : 3) * q.mir) + 4) % 4; if (k === 2) q.mir = -q.mir; q.turn++; q.k = k; q.ph = 1; q.m = 0; q.v = 0; f.buf = {}; emit(w, 'dimturn', { i: f.i, k, g: q.g, own: !auto || !!s || !!jump }); }
      return hold();
    }
    if (q.ph === 1) {
      const [dx, dy] = WAYS[q.g]; q.m++; q.v = Math.min(u.fast, q.v + u.pull * Math.min(1, q.m / 8)); q.x += dx * q.v; q.y += dy * q.v; if (dx) q.y += clamp(u.float - q.y, -.03, .03); else q.x *= .985; const end = dx ? q.x * dx >= bx : dy < 0 ? q.y <= lo : q.y >= hi;
      if (end) {
        if (dx) q.x = dx * bx; else q.y = dy < 0 ? lo : hi; q.ph = 0; q.m = 0; q.hits++; if (q.heavy) { q.x = dx ? q.x : foe.x; } q.half = foe.brace > 0 && foe.brace <= u.brace; const dmg = Math.min(Math.round(u.slam * (q.half ? .5 : 1)), Math.ceil(foe.hp) - 1); emit(w, 'dimslam', { i: foe.i, x: q.x + dx * .5, y: q.y + dy * .5, g: q.g, n: q.hits, half: q.half }); hold(); if (dmg > 0) strike(w, f, foe, { ...KU, dmg, knock: .01, up: .01, small: true, stun: 9 }); w.stop = Math.max(w.stop, 7);
      }
      return hold();
    }
    if (q.ph === 2) {
      q.m++; q.x += (0 - q.x) * .10; q.y += (u.float + .35 - q.y) * .10; if (q.m < u.clench) return hold();
      const s = f.want || f.face, half = foe.brace > 0 && foe.brace <= u.brace + 4; q.ph = 3; q.m = 0; if (!q.heavy) { foe.x = 0; foe.y = 1.2; } foe.grip = 0; f.x = footing(w, -s * 2.3, .4); f.y = 0; f.face = s; emit(w, 'dimburst', { i: f.i, x: 0, y: 2.2, half }); foe.inv = 0; if (!w.live) return; strike(w, f, foe, { ...KU, ...u.last, dmg: Math.round(u.last.dmg * (half ? .5 : 1)), spin: true, away: s }); w.stop = Math.max(w.stop, 14); return;
    }
    f.y = 0; f.inv = q.m < 20 ? 20 : 0; if (++q.m >= u.after) set(f, 'idle');
  }

  return {
    use(w, f, foe, a, id) {
      if (id === 'mirrorshield') return shield(w, f, foe, a); if (id === 'mirrorstep' || id === 'mirrorback') return stepIn(w, f, foe, a, id); if (id === 'lightbeam') return shine(w, f, foe, a);
      const A = f.air ? a.air : a; if (f.air && f.t <= A.at + 4) f.float = 2; if (f.t < A.at) f.face = sign(foe.x - f.x); if (f.t === A.show) emit(w, 'glassup', { i: f.i, x: f.x + f.face * .85, y: f.y + 1.3 }); if (f.t === A.at) throwGlass(w, f, foe, a);
    },
    total: (f, a, id) => id === 'mirrorshield' || id === 'lightbeam' ? f.path?.end || 999 : id === 'mirrorstep' || id === 'mirrorback' ? a.in + a.away + a.after : f.air ? a.air.total : a.total,
    /** While his door is still open, the same button takes him back to it. */
    which: (w, f, id) => { const g = id === 'mirrorstep' && door(w, f); return g && g.t > ABILITIES.mirrorstep.in + 12 ? 'mirrorback' : id; },
    guards, ult: dimension,
    run(w) {
      w.glints = w.glints.filter(q => glint(w, q)); w.echoes = w.echoes.filter(q => echo(w, q)); w.gates = w.gates.filter(g => gate(w, g)); w.rays = w.rays.filter(q => ray(w, q));
      w.panes = w.panes.filter(p => { const f = w.f[p.by]; p.t++; if (f.state === 'ability' && f.ab === 'mirrorshield') return true; emit(w, 'panebreak', { i: p.by, x: p.x, y: p.y + 1.15, dir: -p.dir, fell: true }); return false; });
      const q = w.dim; if (q) { q.t++; if (w.f[q.by].state !== 'ult' && ++q.out > ULTS.mirrordimension.fade) w.dim = null; }
    },
  };
}
