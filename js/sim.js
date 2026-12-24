// The fight itself: no graphics, one call to step() per 1/60 s. The same inputs always give the same fight.
// Distances are metres, speeds are metres per step.
import { ELEMENTS, ABILITIES, ULTS, BURN, MOVES, COMBO, ESCAPE_STEPS, RULES, GUARD, JUMP, DASH } from './data.js';

export const BUTTONS = ['jump', 'punch', 'kick', 'dash', 'a1', 'a2', 'a3', 'a4', 'ult'];
const BUFFER = 14, G = 20 / 3600, EDGE = RULES.edge, BODY = 1.12, CLOSE = 1.4, STUNNED = new Set(['hit', 'kneel']);   // BODY: how close two golems can stand. CLOSE: how close a blow brings him
const FLOORED = new Set(['launch', 'down', 'getup', 'ko', 'held']);
const HOLDS = new Set(['attack', 'ability', 'guard', 'down', 'getup', 'ult', 'win']);      // busy on the ground: he keeps his footing at an edge
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** spec: { id: element, stone } */
export function makeFighter(spec, i, x) {
  const r = ELEMENTS[spec.id];
  return { id: spec.id, i, r, max: r.hp, hp: r.hp, x, y: 0, vx: 0, vy: 0, face: i ? -1 : 1, state: 'idle', t: 0, inv: 0,
    move: null, ab: null, air: false, caught: false, landed: false, link: -1, linkAt: 0, stun: 0, hitStep: -1, hitN: 0, cds: r.abilities.map(id => ABILITIES[id].ready || 0),
    dashCd: 0, escapeCd: 0, jumps: 1, airDash: false, climb: false, back: 0, falls: 0, ult: 0, guard: GUARD.max, buf: {}, prev: {}, walk: 0, dir: 0, combo: 0, dealt: 0, spin: false, took: '', burn: 0, power: 0, gone: false };
}
export function makeWorld(specs) {
  return { f: specs.map((s, i) => makeFighter(s, i, i ? 2.1 : -2.1)), rocks: [], lines: [], hills: [], crater: null, beams: [], bubbles: [], whips: [], waves: [], pool: null, balls: [], jets: [], suns: [], fires: [], blades: [], twisters: [], events: [], stop: 0, frame: 0, clock: RULES.roundTime * 60, live: true, winner: null };
}
/** Is there floor under this spot? m: how far a foot may hang over the edge. */
export const over = (w, x, m = .1) => Math.abs(x) <= EDGE + m;
/** Is he off the ground (jumping, thrown, or falling past the edge)? */
export const aloft = (w, f) => f.y !== 0 || !over(w, f.x);
/** The nearest floor to a spot, a little way in from the edge. */
export const footing = (w, x, inn = .5) => clamp(x, inn - EDGE, EDGE - inn);
export const gap = (a, b) => Math.abs(a.x - b.x);
export const other = (w, f) => w.f[1 - f.i];
const set = (f, s) => { f.state = s; f.t = 0; f.tow = f.gone = f.fly = false; };
const emit = (w, type, o) => w.events.push({ type, ...o });
/** Can this fighter be hit or grabbed right now? */
/** Sets him on fire. Water puts it out. */
const ignite = (w, f, n) => { if (f.hp <= 0) return; if (!f.burn) emit(w, 'ignite', { i: f.i }); f.burn = Math.max(f.burn, n); };
const douse = (w, f) => { if (f.burn) { f.burn = 0; emit(w, 'steam', { x: f.x, y: f.y + 1.1 }); } };
const open = f => f.inv <= 0 && !FLOORED.has(f.state);
const armored = f => f.state === 'ability' && !!ABILITIES[f.ab].armored;

/** The next blow in the combo, or null. Punch always continues it: he throws the kicks by himself. */
export function nextInCombo(w, f) {
  return f.link >= 0 && f.link < 7 && STUNNED.has(other(w, f).state) ? COMBO[f.link + 1] : null;
}
function startMove(w, f, kind, step) {
  const foe = other(w, f), m = MOVES[kind];
  if (!aloft(w, f)) f.face = foe.x >= f.x ? 1 : -1;
  f.move = { kind, step, ...m };
  if (kind === 'kick' && step === 6) f.move.startup += 3;
  f.landed = false; f.buf = {};
  if (step <= 0) f.combo = 0;
  set(f, 'attack'); emit(w, 'swing', { i: f.i, kind, step });
}
export function tryAbility(w, f, n) {
  const id = f.r.abilities[n], a = ABILITIES[id], air = aloft(w, f);
  if (!id || f.cds[n] > 0 || air && !a.air || id === 'phoenix' && !over(w, f.x, 0)) return false;
  const foe = other(w, f); f.face = foe.x >= f.x ? 1 : -1;
  f.ab = id; f.air = air; f.caught = false; f.buf = {}; f.link = -1; f.cds[n] = a.cd;
  set(f, 'ability'); emit(w, 'ability', { i: f.i, id, air });
  return true;
}

/** Charges the ultimate. */
function charge(w, f, n) { const need = ULTS[f.r.ult].need; if (f.ult >= need || !w.live) return; f.ult = Math.min(need, f.ult + n); if (f.ult >= need) emit(w, 'full', { i: f.i }); }
function tryUlt(w, f) {
  const u = ULTS[f.r.ult]; if (f.ult < u.need || !over(w, f.x, 0)) return false;
  f.ult = 0; f.buf = {}; f.link = -1; f.move = null; f.ab = null; f.vx = f.vy = 0; f.from = [f.x, f.y]; f.inv = 999; f.face = other(w, f).x >= f.x ? 1 : -1;
  set(f, 'ult'); w.stop = 20; emit(w, 'ult', { i: f.i, x: f.x, y: f.y }); return true;
}

/** Lands one hit. Returns 'miss', 'blocked' or 'hit'. h: dmg, kind, step, stun, push, knock, up, chip, guard, grab, hard */
export function strike(w, a, d, h) {
  if (!open(d) && !h.grab) return 'miss';
  if (a.power > 0) h = { ...h, dmg: Math.round(h.dmg * ABILITIES.power.more), burn: Math.max(h.burn || 0, ABILITIES.power.burn) };
  const x = d.x - (h.away || a.face) * .25, y = d.y + (h.kind === 'kick' ? 1.2 : 1.32);
  if (d.state === 'guard' && !h.grab && !h.hard) {
    d.guard -= h.guard || GUARD.perHit; d.vx = (h.away || a.face) * .05; if (h.kind !== 'ability') a.vx = -a.face * .03;
    emit(w, 'block', { x, y, i: d.i, big: h.kind === 'ability', small: !!h.small }); w.stop = h.small ? 0 : 4;
    hurt(w, d, a, Math.max(1, Math.round(h.dmg * (h.chip ?? GUARD.basic))));
    if (d.state === 'guard' && d.guard <= 0) breakGuard(w, d);
    return 'blocked';
  }
  const wasStunned = STUNNED.has(d.state), linked = h.step > 0 || h.keep || d.free, small = !!h.small; if (d.state === 'bubble') { h = { ...h, dmg: h.dmg + ABILITIES.bubble.pop }; emit(w, 'pop', { i: d.i, x: d.x, y: d.y + 1 }); } d.free = !!h.free;
  a.combo++; d.hitN++; d.lastHit = w.frame; d.took = h.kind;
  const final = h.step === 7, big = !!h.knock || final;
  emit(w, 'hit', { x, y, dmg: h.dmg, i: d.i, by: a.i, big, final, kind: h.kind, step: h.step, ability: h.ability, small, combo: a.combo }); if (h.burn) ignite(w, d, h.burn); else if (a.id === 'water' && h.kind === 'ability') douse(w, d);
  w.stop = small ? 0 : h.hard ? 14 : final ? 13 : big ? 10 : h.step === 6 ? 8 : h.kind === 'kick' ? 5 : 4;
  if (hurt(w, d, a, h.dmg, h)) return 'hit';
  if (armored(d) && !h.breaks) { w.stop = 4; return 'hit'; }     // he feels it, but keeps going
  d.link = -1; d.move = null; d.ab = null; d.combo = 0; d.face = a.x >= d.x ? 1 : -1;
  if (big || d.y > .15) return launch(d, h.away || a.face, h.knock || 1, h.up, h.spin), 'hit';
  if (wasStunned && !linked) {                     // out of order: shove away, so no endless jabs
    set(d, 'hit'); d.stun = 14; d.inv = 26; d.hitStep = -1; d.vx = a.face * .16; return 'hit';
  }
  set(d, h.step === 6 ? 'kneel' : 'hit');
  d.stun = h.step === 6 ? 46 : h.stun; d.hitStep = h.step; d.vx = a.face * (h.push || .03);
  return 'hit';
}
/** Takes health away. Returns true if that was the last of it. */
function hurt(w, d, by, n, h = {}) {
  by.dealt += Math.min(n, d.hp); d.hp -= n; if (!h.ult) charge(w, by, n); charge(w, d, n * ULTS[d.r.ult].taken); if (d.hp > 0) return false;
  d.hp = 0; launch(d, h.away || (d.x >= by.x ? 1 : -1), h.knock || 1.4, h.up, h.spin); d.state = 'ko'; d.move = null; d.ab = null;
  if (w.live) { w.live = false; w.winner = 1 - d.i; w.stop = 20; emit(w, 'ko', { i: d.i, x: d.x }); }
  return true;
}
function breakGuard(w, d) { d.guard = 0; set(d, 'hit'); d.stun = GUARD.broken; d.hitStep = -1; d.hitN++; emit(w, 'guardbreak', { x: d.x, i: d.i }); }
function launch(d, dir, power, up, spin) { set(d, 'launch'); d.vx = dir * .062 * power; d.vy = up || .085 + .02 * Math.min(power, 2); d.y = Math.max(d.y, .02); d.inv = 999; d.spin = !!spin; }

function act(w, f, inp) {                          // free to choose: move, jump, dash, attack, use a power
  const foe = other(w, f), dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), air = aloft(w, f);
  if (f.buf.ult && tryUlt(w, f)) return;
  for (let n = 0; n < f.r.abilities.length; n++) if (f.buf['a' + (n + 1)] && (!air || f.y > .35) && tryAbility(w, f, n)) return;
  if (f.buf.dash && f.dashCd <= 0 && !(air && f.airDash)) return dash(w, f, dir, air);
  if (air) {
    if (f.buf.jump && f.jumps > 0) { f.jumps--; f.vy = JUMP.second; f.buf.jump = 0; if (dir) f.vx = dir * Math.max(JUMP.drift, Math.abs(f.vx) * .8); emit(w, 'jump', { i: f.i, x: f.x, y: f.y, air: true }); return; }
    if ((f.buf.kick || f.buf.punch) && f.y > 0) { f.vx = f.face * Math.max(.06, Math.abs(f.vx)); return startMove(w, f, 'fly', -1); }
    if (dir) f.vx += clamp(dir * JUMP.drift - f.vx, -JUMP.turn, JUMP.turn); else f.vx *= .985;
    return;
  }
  f.face = foe.x >= f.x ? 1 : -1;
  const next = nextInCombo(w, f);
  if (next && (f.buf.punch || f.buf[next])) return startMove(w, f, next, f.link + 1);
  if (f.buf.punch) return startMove(w, f, 'punch', 0);
  if (f.buf.kick) return startMove(w, f, 'kick', -1);
  if (inp.block && f.guard >= GUARD.least) { f.vx = 0; set(f, 'guard'); return; }
  f.dir = dir * f.face; f.vx = dir * RULES.walk * f.r.speed * (f.power > 0 ? ABILITIES.power.run : 1) / 60; f.walk += Math.abs(f.vx);
  if (f.buf.jump) { f.vy = JUMP.first; f.y = .001; f.buf.jump = 0; f.vx *= 1.25; emit(w, 'jump', { i: f.i, x: f.x }); }
}
/** A short burst of speed, on the ground or once in the air. It gives no protection: it is for getting around, and back onto the stage. */
function dash(w, f, dir, air) {
  f.dashDir = dir || f.face; f.dashCd = DASH.cd; f.buf = {}; f.link = -1; f.vy = 0; f.move = null; if (air) f.airDash = true;
  set(f, 'dash'); emit(w, 'dash', { i: f.i, x: f.x, y: f.y, dir: f.dashDir, air });
}
function runAttack(w, f) {
  const m = f.move, foe = other(w, f), d = gap(f, foe), t = f.t;
  if (m.kind !== 'fly') {
    f.vx *= .7;
    if (t < m.startup && d > CLOSE + .02) f.vx = f.face * Math.min(m.step > 0 ? .13 : .045, (d - CLOSE) / (m.startup - t));
  }
  if (!f.landed && t >= m.startup && t < m.startup + m.active) {
    const ahead = (foe.x - f.x) * f.face > -.3, dy = Math.abs(foe.y - f.y);
    if (ahead && d <= m.reach && dy <= 1.05) {
      const kick = m.kind !== 'punch', alone = m.step < 0;
      const res = strike(w, f, foe, { kind: kick ? 'kick' : 'punch', dmg: kick ? f.r.kick : f.r.punch, step: m.step, stun: m.stun, push: alone ? .1 : m.push });
      if (res !== 'miss') { f.landed = res; f.hitAt = t; if (res === 'hit') { f.link = m.step; f.linkAt = w.frame; } else f.link = -1; }
    }
    if (f.state !== 'attack') return;
  }
  if (f.landed === 'hit' && m.step >= 0 && t >= f.hitAt + m.link) { const next = nextInCombo(w, f); if (next && (f.buf.punch || f.buf[next])) return startMove(w, f, next, m.step + 1); }
  if (m.kind === 'fly') { if (!aloft(w, f) && t > 2 || t >= m.startup + m.active) set(f, 'idle'); return; }
  if (f.landed && f.buf.dash && f.dashCd <= 0 && t >= m.startup + m.active) return dash(w, f, f.want || 0, false);
  if (t >= m.startup + m.active + m.recovery + (!f.landed && m.missed || 0)) { set(f, 'idle'); if (f.landed !== 'hit') f.link = -1; }
}

// ---------- the powers ----------
/** Where a boulder is while he raises it out of the ground, or holds it over his head. */
function carry(f, r) {
  const k = Math.min(1, r.t / 12);
  if (r.air) { r.x = f.x + f.face * .08; r.y = f.y + 1.75 + 1.05 * k; } else { r.x = f.x + f.face * 1.3; r.y = -.7 + (1 - (1 - k) ** 2) * (1.62 + .1 * Math.sin(r.t * .1)); }
}
function runAbility(w, f, inp) {
  const a = ABILITIES[f.ab], foe = other(w, f), t = f.t, id = f.ab; let total = a.total;
  if (!aloft(w, f)) f.vx = 0; else f.vx *= .94;
  if (id === 'boulder') {
    const A = f.air ? a.air : a; total = A.total;
    if (t === A.rise) { const r = { by: f.i, air: f.air, held: true, t: 0, x: 0, y: 0, vx: 0, vy: 0, r: a.r }; carry(f, r); w.rocks.push(r); emit(w, 'rise', { i: f.i, x: r.x, y: r.y, air: f.air }); }
    if (t === A.at) {
      const r = w.rocks.find(r => r.by === f.i && r.held);
      if (r) {
        f.face = foe.x >= f.x ? 1 : -1; r.held = false; r.t = 0;
        if (f.air) { const T = Math.max(13, Math.abs(foe.x - r.x) / A.v); r.vx = clamp((foe.x + foe.vx * T * .7 - r.x) / T, -A.v, A.v); r.vy = (foe.y + .7 - r.y) / T; f.vy = .035; }
        else { r.x = f.x + f.face * 1.2; r.y = r.r; r.vx = f.face * a.v; }
        emit(w, 'throw', { i: f.i, x: r.x, y: r.y, air: f.air });
      }
    }
  } else if (id === 'spikes') {
    if (t === a.at) { w.lines.push({ by: f.i, x: f.x, dir: f.face, t: 0, n: 0, list: [], hit: false }); emit(w, 'pound', { i: f.i, x: f.x + f.face * .6 }); }
  } else if (id === 'grab') {
    if (f.caught) {                                // got them: lift, then slam. The victim follows his hands
      total = a.slamTotal; const s = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, up = s((t - 6) / 13), dn = s((t - 25) / 6);
      if (t < a.slam) { foe.x = clamp(f.x + f.face * (.8 - .72 * up + 1.0 * dn), -EDGE + .1, EDGE - .1); foe.y = (.02 + 1.42 * up) * (1 - dn) + .04; foe.vx = foe.vy = 0; foe.t = t; }
      if (t === a.slam && foe.state === 'held') { foe.state = 'hit'; foe.y = .04; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'grab', step: -1, knock: 1, up: .096, grab: true }); emit(w, 'slam', { x: foe.x, i: f.i }); }
    } else if (t >= a.dash[0] && t < a.dash[1]) {
      f.vx = f.face * Math.min(a.dash[2], Math.max(0, gap(f, foe) - BODY));
      if ((foe.x - f.x) * f.face > -.3 && gap(f, foe) <= a.reach && Math.abs(foe.y - f.y) < 1.1 && open(foe) && !armored(foe)) {
        f.vx = 0; f.caught = true; f.t = 0; f.inv = a.slam; set(foe, 'held'); Object.assign(foe, { vx: 0, vy: 0, face: -f.face, link: -1, move: null, ab: null, inv: 0 }); emit(w, 'caught', { x: foe.x, y: 1.2, i: f.i }); w.stop = 4; return;
      }
    }
  } else if (id === 'mountain') {
    if (t === a.mark) { const h = { by: f.i, x: clamp(foe.x + foe.vx * 15, 1 - EDGE, EDGE - 1), r: a.r, t: 0, up: 0, h: 0 }; w.hills.push(h); emit(w, 'mark', { x: h.x, i: f.i }); }
    if (t === a.at) { const h = w.hills.find(h => h.by === f.i && !h.up); if (h) erupt(w, f, foe, h, a); }
  }
  else if (id === 'beam') runBeam(w, f, foe, a, inp);
  else if (id === 'bubble') { if (t === a.at) { w.bubbles.push({ by: f.i, x: f.x + f.face * .9, y: f.y + 1.15, dir: f.face, t: 0 }); emit(w, 'blow', { i: f.i, x: f.x + f.face * .9, y: f.y + 1.15 }); } }
  else if (id === 'whip') runWhip(w, f, foe, a);
  else if (id === 'tsunami') {
    if (t === a.swell) { w.waves.push({ by: f.i, x: clamp(f.x + f.face * 1.5, -EDGE, EDGE), dir: f.face, t: 0, go: false, hit: false }); emit(w, 'swell', { i: f.i, x: f.x + f.face * 1.5 }); }
    if (t === a.at) { const v = w.waves.find(v => v.by === f.i && !v.go); if (v) { v.go = true; emit(w, 'wave', { i: f.i, x: v.x }); } }
  }
  else if (id === 'fireball') {
    const A = f.air ? a.air : a, shot = f.air ? A.at.indexOf(t) : t === a.at ? 0 : -1; total = A.total;
    if (shot >= 0) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .85, y: f.y + 1.22, vx: f.face * A.v, vy: 0, t: 0, r: A.r, air: f.air, n: shot }; if (f.air) { const dx = foe.x - b.x, dy = foe.y + 1 - b.y, l = Math.max(.6, Math.hypot(dx, dy)); if (dx * f.face > .2) { b.vx = dx / l * A.v; b.vy = dy / l * A.v; } } w.balls.push(b); emit(w, 'shoot', { i: f.i, x: b.x, y: b.y, small: f.air }); }
  } else if (id === 'flames') runFlames(w, f, foe, a, inp);
  else if (id === 'power') {
    if (t === 2) emit(w, 'gather', { i: f.i, x: f.x });
    if (t === a.at) { f.power = a.time; emit(w, 'power', { i: f.i, x: f.x, y: f.y }); if (gap(f, foe) < a.r && Math.abs(foe.y - f.y) < 1.2) strike(w, f, foe, { dmg: a.dmg / a.more, kind: 'ability', ability: 'power', step: -1, knock: 1, up: .1, away: foe.x >= f.x ? 1 : -1, burn: a.burn }); }
  } else if (id === 'phoenix') { runPhoenix(w, f, foe, a); if (f.caught) total = a.slamTotal; }
  else if (id === 'blade') {
    const A = f.air ? a.air : a, shot = f.air ? A.at.indexOf(t) : t === a.at ? 0 : -1; total = A.total;
    if (shot >= 0) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .8, y: f.y + 1.18, vx: f.face * A.v, vy: 0, t: 0, r: a.r, air: f.air, n: shot }; if (f.air) { const dx = foe.x - b.x, dy = foe.y + 1 - b.y, l = Math.max(.6, Math.hypot(dx, dy)); if (dx * f.face > .2) { b.vx = dx / l * A.v; b.vy = dy / l * A.v; } } w.blades.push(b); emit(w, 'slash', { i: f.i, x: b.x, y: b.y, small: f.air }); }
  } else if (id === 'gust') { if (t === a.at) runGust(w, f, foe, a); }
  else if (id === 'blink') runBlink(w, f, foe, a);
  else if (id === 'tornado') {
    if (t === a.mark) { const q = { by: f.i, x: clamp(foe.x + foe.vx * 15, 1 - EDGE, EDGE - 1), t: 0, up: 0, k: 0, hold: 0, done: false }; w.twisters.push(q); emit(w, 'mark', { x: q.x, i: f.i }); }
    if (t === a.at) { const q = w.twisters.find(q => q.by === f.i && !q.up); if (q) { q.up = 1; emit(w, 'twister', { x: q.x, i: f.i }); } }
  }
  if (f.t >= total && f.state === 'ability') { set(f, 'idle'); f.ab = null; }
}
function erupt(w, f, foe, h, a) {
  h.up = 1; emit(w, 'erupt', { x: h.x, i: f.i });
  if (Math.abs(foe.x - h.x) < h.r + .14 && foe.y < 4 && foe.y > -.5) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'mountain', step: -1, knock: .5, up: .215, hard: true, spin: true, away: foe.x >= h.x ? 1 : -1 });
}
// ---------- Water ----------
/** The beam goes on while the button is held, and slowly follows them up and down. */
function runBeam(w, f, foe, a, inp) {
  let b = w.beams.find(b => b.by === f.i); const n = f.r.abilities.indexOf('beam'), lim = f.air ? a.air.slope : a.slope, aim = () => clamp((foe.y + 1.05 - f.y - 1.2) / Math.max(.8, Math.abs(foe.x - f.x) - .7), -lim, lim);
  if (f.t === a.at) { w.beams.push(b = { by: f.i, t: 0, len: 0, full: 0, slope: aim(), tick: 0, x: 0, y: 0, dir: f.face, hit: false }); emit(w, 'beam', { i: f.i, x: f.x + f.face * .75, y: f.y + 1.2 }); }
  if (!b) return; b.t++;
  if (b.t > a.max || b.t > a.min && !inp['a' + (n + 1)]) { w.beams = w.beams.filter(q => q !== b); f.cds[n] = a.cd; f.t = a.total - a.tail; return; }
  b.x = f.x + f.face * .75; b.y = f.y + 1.2; b.slope += (aim() - b.slope) * .09; b.full = Math.min(a.reach, b.full + .5); b.len = b.full; b.hit = false; b.tick--;
  for (const h of w.hills) if (h.up && h.h > 1.2 && (h.x - b.x) * f.face > 0) b.len = Math.min(b.len, Math.max(.1, Math.abs(h.x - b.x) - .8));
  const q = (foe.x - b.x) * f.face; if (q > -.5 && q - .35 <= b.len && Math.abs(b.y + b.slope * q - foe.y - 1) < 1.05 && foe.state !== 'ko') { b.len = Math.max(.1, q - .2); b.hit = true; }
  for (const r of w.rocks) if (r.by !== f.i && !r.held) { const k = (r.x - b.x) * f.face; if (k > 0 && k < b.len && Math.abs(b.y + b.slope * k - r.y) < r.r + .5) r.gone = true; }
  if (b.hit && b.tick <= 0) { b.tick = a.every; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'beam', step: -1, stun: a.stun, push: a.push, chip: a.chip, guard: a.guard, keep: true, free: true, small: true }); }
}
function runWhip(w, f, foe, a) {
  const t = f.t; if (t === a.lash) { w.whips.push({ by: f.i, t: 0, hit: false }); emit(w, 'lash', { i: f.i, x: f.x, y: f.y + 1.3 }); }
  const l = w.whips.find(l => l.by === f.i); if (!l) return;
  if (!l.hit && t >= a.at && t < a.at + 6 && (foe.x - f.x) * f.face > -.2 && gap(f, foe) <= a.reach && Math.abs(foe.y - f.y) < 1.6) {
    const res = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'whip', step: -1, stun: a.stun, push: 0, chip: a.chip, guard: a.guard, keep: true, free: true });
    if (res === 'hit' && !armored(foe) && foe.hp > 0) { l.hit = true; l.from = [foe.x, foe.y]; l.at = t; set(foe, 'hit'); foe.stun = a.stun; foe.hitStep = -1; foe.vx = foe.vy = 0; foe.inv = 0; foe.spin = false; foe.tow = true; } else if (res === 'blocked' || res === 'hit') l.at = -99;
    if (l.at === -99) w.whips = w.whips.filter(q => q !== l);
  }
  if (l.hit && foe.state === 'hit' && t - l.at <= a.pull) { const k = clamp((t - l.at) / a.pull, 0, 1), e = k * k * (3 - 2 * k), to = clamp(f.x + f.face * CLOSE, .2 - EDGE, EDGE - .2); foe.x = l.from[0] + (to - l.from[0]) * e; foe.y = l.from[1] * (1 - e) + a.lift * Math.sin(k * Math.PI) * (k < 1); foe.vy = 0; if (k === 1) foe.tow = false, emit(w, 'yank', { i: foe.i, x: foe.x }); }
}
function runWater(w) {
  const B = ABILITIES.bubble, T = ABILITIES.tsunami, busy = (i, id) => w.f[i].state === 'ability' && w.f[i].ab === id;
  w.beams = w.beams.filter(b => busy(b.by, 'beam')); w.whips = w.whips.filter(l => busy(l.by, 'whip') && ++l.t < 60);
  w.bubbles = w.bubbles.filter(b => {
    const by = w.f[b.by], foe = other(w, by), gone = () => { emit(w, 'pop', { x: b.x, y: b.y, small: true }); return false; }; b.t++; b.x += b.dir * B.v; b.y += .006 * Math.sin(b.t * .12);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return gone();
    const rock = w.rocks.find(r => r.by !== b.by && !r.held && Math.abs(r.x - b.x) < r.r + B.r && Math.abs(r.y - b.y) < r.r + B.r); if (rock || b.t > B.life || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9)) return gone();
    if (Math.abs(b.x - foe.x) < .72 && Math.abs(foe.y + 1 - b.y) < 1.25 && open(foe) && foe.state !== 'bubble') {
      if (foe.state === 'guard' || armored(foe)) { strike(w, by, foe, { dmg: B.dmg, kind: 'ability', ability: 'bubble', step: -1, stun: 20, chip: B.chip, guard: B.guard, away: b.dir }); return gone(); }
      by.combo++; foe.hitN++; foe.lastHit = w.frame; emit(w, 'hit', { x: foe.x, y: foe.y + 1.2, dmg: B.dmg, i: foe.i, by: by.i, kind: 'ability', ability: 'bubble', step: -1, small: true, combo: by.combo });
      if (!hurt(w, foe, by, B.dmg)) { foe.link = foe.hitStep = -1; foe.move = foe.ab = null; foe.vx = b.dir * .01; foe.vy = 0; foe.y0 = Math.max(0, foe.y); set(foe, 'bubble'); emit(w, 'trap', { i: foe.i, x: foe.x, y: foe.y + 1 }); } return false;
    }
    return true;
  });
  w.waves = w.waves.filter(v => {
    const by = w.f[v.by], foe = other(w, by); v.t++; if (!v.go) return busy(v.by, 'tsunami') || (emit(w, 'ebb', { x: v.x }), false);
    v.x += v.dir * T.v; if (!v.hit && Math.abs(v.x + v.dir * .3 - foe.x) < .8 && foe.y < T.top && foe.y > -.6) v.hit = strike(w, by, foe, { dmg: T.dmg, kind: 'ability', ability: 'tsunami', step: -1, knock: 1.55, up: .16, hard: true, spin: true, breaks: true, away: v.dir }) !== 'miss';
    for (const r of w.rocks) if (r.by !== v.by && !r.held && Math.abs(r.x - v.x) < 1) r.gone = true; w.bubbles = w.bubbles.filter(b => b.by === v.by || Math.abs(b.x - v.x) > .9);
    if (Math.abs(v.x) > EDGE + .5 && v.x * v.dir > 0) { emit(w, 'spill', { x: v.x, dir: v.dir }); return false; } return true;
  });
}
/** Trapped: he floats up and drifts until the bubble pops. */
function float(w, f) {
  const B = ABILITIES.bubble, k = Math.min(1, f.t / 40); f.vx = clamp(f.vx * .97, -.02, .02); if (Math.abs(f.x + f.vx) > EDGE - .4 && f.x * f.vx > 0) f.vx = 0; f.y = f.y0 + B.rise * k * k * (3 - 2 * k) + .06 * Math.sin(f.t * .07) * k;
  if (f.t >= B.trap) { const by = other(w, f); emit(w, 'pop', { i: f.i, x: f.x, y: f.y + 1 }); if (!hurt(w, f, by, B.pop, { away: by.x < f.x ? 1 : -1 })) launch(f, by.x < f.x ? 1 : -1, .5, .07); }
}
// ---------- Fire ----------
/** The flamethrower goes on while the button is held. */
function runFlames(w, f, foe, a, inp) {
  if (f.t === a.at) { w.jets.push({ by: f.i, t: 0, len: 0, n: 0, hit: false }); emit(w, 'roar', { i: f.i }); }
  const j = w.jets.find(j => j.by === f.i), n = f.r.abilities.indexOf('flames'); if (!j) return;
  j.t++; j.len = Math.min(a.reach, j.len + .42); const q = (foe.x - f.x) * f.face; j.hit = q > -.2 && q < j.len + .2 && Math.abs(foe.y - f.y) < 1.1;
  w.bubbles = w.bubbles.filter(b => b.by === f.i || (b.x - f.x) * f.face < 0 || (b.x - f.x) * f.face > j.len || (emit(w, 'steam', { x: b.x, y: b.y }), false));
  const end = j.t > a.max || j.t > a.min && !inp['a' + (n + 1)];
  if (j.hit && (end || j.t % a.every === 6)) { j.n++; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'flames', step: -1, stun: end ? 26 : a.stun, push: end ? a.blow : a.push, chip: a.chip, guard: a.guard, keep: true, free: !end, small: true, burn: a.burn }); }
  if (end) { w.jets = w.jets.filter(q => q !== j); f.cds[n] = a.cd; f.t = a.total - a.tail; emit(w, 'gutter', { i: f.i }); }
}
/** Burning wings: a swoop, and whoever he catches goes up into the sky with him and comes down hard. */
function runPhoenix(w, f, foe, a) {
  const t = f.t, s = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  if (f.caught) {
    f.vx = 0; f.fly = true; const [x0, y0, x1] = f.path;
    if (t === a.rise) emit(w, 'takeoff', { i: f.i, x: f.x, y: f.y });
    if (t === a.dive) emit(w, 'swoop', { i: f.i, x: f.x, y: f.y, down: true });
    if (t < a.land) {                              // up in one long curve, over the top, and straight down with them underneath
      const up = s((t - a.rise) / (a.top - a.rise)), hang = clamp((t - a.top) / (a.dive - a.top), 0, 1), dn = clamp((t - a.dive + 1) / (a.land - a.dive), 0, 1) ** 1.8, under = s((t - a.top + 6) / (a.dive - a.top + 4)), top = a.high + .22 * Math.sin(hang * Math.PI);
      f.x = clamp(x0 + (x1 - x0) * up - f.face * .75 * Math.sin(up * Math.PI), .4 - EDGE, EDGE - .4); f.y = y0 + (top - y0) * up; if (t >= a.dive) f.y = a.high + (1 - a.high) * dn;
      const q = Math.min(1, .2 + t * .1); foe.x += (clamp(f.x + f.face * (.82 - .52 * under), .1 - EDGE, EDGE - .1) - foe.x) * q; foe.y += (Math.max(.03, f.y - .08 - .90 * under) - foe.y) * q; foe.vx = foe.vy = 0; foe.t = t;
    }
    if (t === a.land) { if (foe.state === 'held') { foe.state = 'hit'; foe.y = .04; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'phoenix', step: -1, knock: .9, up: .12, spin: true, grab: true, burn: a.burn }); } emit(w, 'smash', { x: foe.x, i: f.i }); w.stop = Math.max(w.stop, 12); }
    if (t >= a.land) { const k = clamp((t - a.land) / 24, 0, 1); f.y = k < 1 ? (1 - s(k)) + .55 * Math.sin(k * Math.PI) : 0; if (k >= 1) f.fly = false; }
    return;
  }
  if (t === 1) { f.air = false; f.fly = true; f.vy = 0; f.path = [f.x, f.y]; emit(w, 'wings', { i: f.i, x: f.x, y: f.y }); }
  if (t < a.go) { f.face = foe.x >= f.x ? 1 : -1; f.vx *= .8; f.y = f.path[1] + .42 * s(t / a.go); }
  if (t === a.go) { f.path[1] = clamp(foe.y * .8, 0, 2.6) + .15; emit(w, 'swoop', { i: f.i, x: f.x, y: f.y }); }
  if (t >= a.go && t < a.end) {
    const k = (t - a.go) / (a.end - a.go); f.vx = f.face * Math.min(a.v * (1 - .65 * k * k), Math.max(.03, gap(f, foe) - BODY)); f.y += (f.path[1] - f.y) * .2;
    if ((foe.x - f.x) * f.face > -.3 && gap(f, foe) <= a.reach && Math.abs(foe.y - f.y) < .74 && open(foe) && !armored(foe)) {
      const mid = clamp(f.x + f.face * 1.1, 1.7 - EDGE, EDGE - 1.7); f.vx = 0; f.caught = true; f.t = 0; f.inv = a.land + 6; f.path = [f.x, f.y, mid]; set(foe, 'held'); Object.assign(foe, { vx: 0, vy: 0, face: -f.face, link: -1, move: null, ab: null, inv: 0 }); emit(w, 'caught', { x: foe.x, y: foe.y + 1.2, i: f.i }); w.stop = 5; return;
    }
  }
  if (t === a.end) f.fly = false;
}
function runFire(w) {
  const F = ABILITIES.fireball, A = ULTS.sun, poof = b => { emit(w, 'poof', { x: b.x, y: b.y, small: b.air }); return false; }, wet = b => { emit(w, 'steam', { x: b.x, y: b.y }); return false; };
  w.jets = w.jets.filter(j => w.f[j.by].state === 'ability' && w.f[j.by].ab === 'flames');
  w.balls = w.balls.filter(b => {
    const by = w.f[b.by], foe = other(w, by), S = b.air ? F.air : F; b.t++; b.x += b.vx; b.y += b.vy;
    const twin = w.balls.find(q => q.by !== b.by && !q.gone && Math.hypot(q.x - b.x, q.y - b.y) < q.r + b.r + .15); if (b.gone || twin) { if (twin) twin.gone = true; return poof(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && Math.hypot(r.x - b.x, r.y - b.y) < r.r + b.r) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return poof(b);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return wet(b);
    if (w.waves.some(v => v.by !== b.by && v.go && Math.abs(v.x - b.x) < .8 && b.y < 2.8)) return wet(b);
    const bub = w.bubbles.find(q => q.by !== b.by && Math.hypot(q.x - b.x, q.y - b.y) < .42 + b.r + .1); if (bub) { w.bubbles = w.bubbles.filter(q => q !== bub); return wet(b); }
    if (Math.abs(b.x - foe.x) < .5 + b.r && foe.y < b.y - .5 && foe.y + 2.1 > b.y - b.r && strike(w, by, foe, { dmg: S.dmg, kind: 'ability', ability: 'fireball', step: -1, stun: F.stun, push: F.push, chip: F.chip, guard: F.guard, keep: true, free: true, burn: S.burn, away: Math.sign(b.vx) || by.face }) !== 'miss') return poof(b);
    if (b.y < b.r * .8 && over(w, b.x, 0) && b.vy < 0) return poof(b); return b.t < 120 && b.y > RULES.pit;
  });
  w.suns = w.suns.filter(s => {
    const by = w.f[s.by], foe = other(w, by); s.t++;
    if (!s.go) { if (by.state !== 'ult') { emit(w, 'poof', { x: s.x, y: s.y, big: true }); return false; } const g = Math.min(1, s.t / (A.at - A.grow - 14)); s.R = .12 + (A.R - .12) * g * g * (3 - 2 * g); s.x = by.x; s.y = by.y + 2.05 + s.R; return true; }
    if (!s.down) {
      s.x += s.vx; s.y += s.vy; if (Math.hypot(foe.x - s.x, foe.y + 1 - s.y) < s.R + .2 && foe.inv <= 0) ignite(w, foe, 90); if (s.y > s.R * .5) return true;
      s.down = 1; emit(w, 'sunfall', { x: s.x, i: s.by }); w.stop = Math.max(w.stop, 8); const d = foe.x - s.x;       // get out of the circle, or block and take half
      if (Math.abs(d) < A.r && foe.y < 4 && foe.y > -1) s.hit = strike(w, by, foe, { dmg: A.dmg, kind: 'ability', ability: 'sun', ult: true, step: -1, knock: .22, up: .17, spin: true, breaks: true, chip: A.blocked, guard: 999, burn: A.burn, away: Math.abs(d) > .1 ? Math.sign(d) : by.face });
      return true;
    }
    s.down++; s.R += .012; s.y += (s.R * .42 - s.y) * .06; if (s.down < A.burst) return true;
    emit(w, 'sunburst', { x: s.x, y: s.y, i: s.by }); if (s.hit === 'hit' && foe.state === 'launch') strike(w, by, foe, { dmg: A.spikeDmg, kind: 'ability', ability: 'sun', ult: true, step: -1, knock: 1, up: .15, spin: true, grab: true, burn: A.burn, away: Math.abs(foe.x - s.x) > .1 ? Math.sign(foe.x - s.x) : by.face });
    w.fires.push({ by: s.by, x: s.x, r: A.fire, t: 0 }); return false;
  });
  w.fires = w.fires.filter(q => {
    if (w.waves.some(v => v.go && Math.abs(v.x - q.x) < .6) || w.pool && Math.abs(w.pool.x - q.x) < 2.2) { emit(w, 'steam', { x: q.x, y: .4, big: true }); return false; }
    const foe = other(w, w.f[q.by]); if (foe.y >= 0 && foe.y < .4 && Math.abs(foe.x - q.x) < q.r && foe.inv <= 0 && foe.state !== 'ko') ignite(w, foe, 42); return ++q.t < A.burns;
  });
  for (const f of w.f) { if (f.power > 0) f.power--; if (f.burn > 0) { f.burn--; if (w.live && f.hp > 1) { const n = Math.min(f.hp - 1, BURN / 60), by = other(w, f); f.hp -= n; by.dealt += n; charge(w, by, n); } if (f.state === 'bubble' || f.y < -2) douse(w, f); } }
}
// ---------- Air ----------
/** Everything in front of him is blown away, and shots go back to where they came from. */
function runGust(w, f, foe, a) {
  emit(w, 'gust', { i: f.i, x: f.x, y: f.y }); const q = (foe.x - f.x) * f.face;
  if (q > -.2 && q < a.reach && Math.abs(foe.y - f.y) < 1.7 && strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'gust', step: -1, knock: a.knock, up: a.up, chip: a.chip, guard: a.guard }) === 'blocked') foe.vx = f.face * a.slide;
  const mine = o => { const d = (o.x - f.x) * f.face; if (o.by === f.i || o.held || d < -.3 || d > a.reach + .7 || Math.abs(o.y - f.y - 1) > 1.9) return false; o.by = f.i; o.t = 0; back = true; return true; }; let back = false;
  for (const r of w.rocks) if (mine(r)) { r.vx = f.face * Math.max(.16, Math.abs(r.vx)); if (r.air) r.vy = .012; }
  for (const b of [...w.balls, ...w.blades]) if (mine(b)) { b.vx = f.face * Math.hypot(b.vx, b.vy); b.vy = 0; }
  for (const b of w.bubbles) if (mine(b)) b.dir = f.face;
  if (back) emit(w, 'sentback', { i: f.i, x: f.x + f.face * 1.4, y: f.y + 1.2 });
}
/** Gone for a moment, then he stands behind them. */
function runBlink(w, f, foe, a) {
  const t = f.t; f.gone = t >= a.at - 2 && t < a.at + 3; if (t === a.at - 2) f.inv = Math.max(f.inv, 8);
  if (t === a.at) {
    const from = [f.x, f.y], s = foe.x >= f.x ? 1 : -1, spot = [1.3, -1.3].map(k => foe.x + s * k).find(x => over(w, x, -.3));
    if (gap(f, foe) < a.far && spot !== undefined && foe.y > -.5) { f.x = spot; if (foe.y > .3) { f.y = foe.y; f.vy = .05; } } else f.x = footing(w, f.x + f.face * a.ahead, .4);
    f.face = foe.x >= f.x ? 1 : -1; emit(w, 'blink', { i: f.i, x: f.x, y: f.y, from });
  }
  if (t === a.hit) { emit(w, 'upper', { i: f.i, x: f.x, y: f.y }); if (gap(f, foe) < a.reach && Math.abs(foe.y - f.y) < 1.4) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'blink', step: -1, knock: .45, up: a.up, chip: a.chip, guard: a.guard }); }
}
function runAir(w) {
  const B = ABILITIES.blade, T = ABILITIES.tornado, fade = b => { emit(w, 'fade', { x: b.x, y: b.y }); return false; }, near = (p, q, r) => Math.hypot(p.x - q.x, p.y - q.y) < r;
  w.blades = w.blades.filter(b => {
    const by = w.f[b.by], foe = other(w, by), S = b.air ? B.air : B, D = Math.sign(b.vx) || by.face; b.t++; b.x += b.vx; b.y += b.vy; if (b.gone) return fade(b);
    const twin = w.blades.find(q => q.by !== b.by && !q.gone && near(q, b, .8)) || w.balls.find(q => q.by !== b.by && !q.gone && near(q, b, .8)); if (twin) { twin.gone = true; return fade(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && near(r, b, r.r + .3)) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h) || w.waves.some(v => v.by !== b.by && v.go && Math.abs(v.x - b.x) < .8 && b.y < 2.8)) return fade(b);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return fade(b);
    w.bubbles = w.bubbles.filter(q => q.by === b.by || !near(q, b, .95) || (emit(w, 'pop', { x: q.x, y: q.y, small: true }), false));       // it cuts a bubble open and flies on
    if (Math.abs(b.x - foe.x) < .5 + b.r && foe.y < b.y - .5 && foe.y + 2.1 > b.y - b.r && strike(w, by, foe, { dmg: S.dmg, kind: 'ability', ability: 'blade', step: -1, stun: B.stun, push: B.push, chip: B.chip, guard: B.guard, keep: true, free: true, away: D }) !== 'miss') return fade(b);
    if (b.y < .25 && over(w, b.x, 0) && b.vy < 0) return fade(b); return b.t < 90 && b.y > RULES.pit;
  });
  w.twisters = w.twisters.filter(q => {
    const by = w.f[q.by], foe = other(w, by); q.t++; if (!q.up) return by.state === 'ability' && by.ab === 'tornado' || (emit(w, 'unmark', { x: q.x }), false);
    q.up++; const end = T.life - 34; if (!w.live && !q.hold) q.up = Math.max(q.up, end); q.k = Math.min(1, q.up / 32) * clamp((T.life - q.up) / 34, 0, 1);
    const throws = { kind: 'ability', ability: 'tornado', step: -1, spin: true, grab: true };
    if (q.hold && foe.state !== 'launch') { q.hold = 0; q.done = true; q.up = Math.max(q.up, end); }
    if (q.hold) {                                  // round and round, higher and higher, then out
      const h = q.hold++ / T.hold, a = q.hold * .21; q.up = Math.min(q.up, end - 1); foe.x += (q.x + Math.sin(a) * (.35 + .5 * h) - foe.x) * .5; foe.y += (.35 + 2.7 * h - foe.y) * .25; foe.vx = 0; foe.vy = G;
      if (q.hold > T.hold) { q.hold = 0; q.done = true; q.up = end; strike(w, by, foe, { ...throws, dmg: T.fling, knock: 1.6, up: .12, away: q.x > 3 ? -1 : q.x < -3 ? 1 : by.x <= foe.x ? 1 : -1 }); emit(w, 'flung', { x: foe.x, y: foe.y + 1 }); }
      else if (q.hold % 17 === 0) strike(w, by, foe, { ...throws, dmg: T.spin, knock: .01, up: .01, small: true });
      return true;
    }
    if (q.up > 26) q.x = footing(w, q.x + clamp(foe.x - q.x, -T.v, T.v), .5);
    if (!q.done && q.k > .6 && w.live && !['held', 'ult', 'ko', 'bubble'].includes(foe.state)) {
      const d = foe.x - q.x, k = Math.abs(d); if (k < T.r && foe.y < 4 && foe.y > -.6) { if (strike(w, by, foe, { ...throws, grab: false, hard: true, breaks: true, dmg: T.dmg, knock: .01, up: .06 }) === 'hit' && foe.state === 'launch') q.hold = 1; }
      else if (k < T.grasp && over(w, foe.x) && foe.y > -.1) foe.x -= Math.sign(d) * T.pull * (1 - k / T.grasp);
    }
    return q.up < T.life;
  });
}
// ---------- Skybreaker ----------
/** One rush along the floor. If it lands, the cuts, the hang in the sky and the drop. */
function runSky(w, f) {
  const u = ULTS.skybreaker, t = f.t, foe = other(w, f), K = { kind: 'ability', ability: 'skybreaker', ult: true, step: -1, spin: true }; f.vx = f.vy = 0; if (t === 1) f.swept = false;
  if (f.swept === 'hit' && foe.state !== 'launch') f.swept = 'over';                                                                                    // that was the last of them
  const got = f.swept === 'hit'; f.gone = t >= u.go && t < (got ? u.hang : u.pass + 2);
  if (t === u.go) { f.path = [f.x, clamp(foe.x + f.face * 2.7, .8 - EDGE, EDGE - .8), f.y]; emit(w, 'rush', { i: f.i, x: f.x, y: f.y, to: f.path[1] }); }
  if (t > u.go && t <= u.pass) {
    const k = (t - u.go) / (u.pass - u.go), was = f.x, [a, b, y] = f.path; f.x = a + (b - a) * k; f.y = y * (1 - k); const lo = Math.min(was, f.x) - .85, hi = Math.max(was, f.x) + .85;
    if (!f.swept && foe.x > lo && foe.x < hi && foe.y < f.y + u.span && foe.y > f.y - 1.6 && foe.state !== 'ko') { const res = strike(w, f, foe, { ...K, dmg: u.rush, knock: .01, up: .05, breaks: true, chip: u.blocked * u.dmg / u.rush, guard: 999, away: f.face }); if (res !== 'miss') { f.swept = res; f.mid = clamp(foe.x, 1.4 - EDGE, EDGE - 1.4); } }
  } else if (got && t > u.pass) {
    const up = clamp((t - u.pass) / (u.hang - u.pass), 0, 1), n = u.cuts.indexOf(t); foe.x += (f.mid - foe.x) * .3; foe.vx = 0; foe.vy = G;
    if (t < u.fall) foe.y += (.5 + (u.high - .5) * up * (2 - up) - foe.y) * .4; else foe.y = Math.max(.05, u.high * (1 - ((t - u.fall) / (u.land - u.fall)) ** 2));
    if (n >= 0) { const a = [2.7, .45, 3.7, -.6, 1.95, 1.2][n]; emit(w, 'cut', { i: f.i, x: foe.x, y: foe.y + 1, a, n }); strike(w, f, foe, { ...K, dmg: u.cut, knock: .01, up: .01, grab: true, small: true }); w.stop = Math.max(w.stop, 2); }
    if (t < u.hang) { f.x = foe.x; f.y = foe.y; } if (t === u.hang) emit(w, 'above', { i: f.i, x: foe.x, y: foe.y + 2.6 });
    if (t >= u.hang && t < u.land) { f.x = foe.x - f.face * .3; f.y = foe.y + 1.45 + .12 * Math.sin((t - u.hang) * .2); } if (t === u.fall) emit(w, 'plunge', { i: f.i, x: foe.x, y: foe.y });
    if (t === u.land) { foe.y = .05; emit(w, 'skyfall', { i: f.i, x: foe.x }); strike(w, f, foe, { ...K, dmg: u.spikeDmg, knock: 1.1, up: .13, grab: true, away: f.face }); f.swept = 'done'; w.stop = Math.max(w.stop, 14); }
  }
  if (f.swept === 'done' ? t > u.land : t > u.pass) { if (!got) f.y = Math.max(0, f.y - .14); }
  if (t === (f.swept === 'done' ? u.land + 14 : got ? -1 : u.pass + 8)) f.inv = 0;
  if (t >= u.total || !got && f.swept !== 'done' && t >= u.miss) { f.path = null; f.inv = Math.min(f.inv, 6); set(f, 'idle'); }
}
// ---------- the Sun ----------
/** He floats up while the sun grows over his head, then throws it at the spot where they stand. */
function runSun(w, f) {
  const u = ULTS.sun, t = f.t, foe = other(w, f), k = clamp((t - 4) / 40, 0, 1); f.vx = f.vy = 0; if (t < u.at) f.face = foe.x >= f.x ? 1 : -1;
  if (t <= u.at + 8) f.y = f.from[1] + (Math.max(u.high, f.from[1]) - f.from[1]) * k * k * (3 - 2 * k) + .06 * Math.sin(t * .09) * k; else f.y = Math.max(0, f.y - Math.min(.16, .007 * (t - u.at - 8)));
  if (t === u.grow) { w.suns.push({ by: f.i, x: f.x, y: f.y + 2.2, R: .1, t: 0, go: false, down: 0, hit: '', to: 0, vx: 0, vy: 0 }); emit(w, 'sunrise', { i: f.i }); }
  const s = w.suns.find(s => s.by === f.i && !s.go);
  if (s && t === u.at) { s.go = true; s.t = 0; s.to = clamp(foe.x + foe.vx * 18, 1 - EDGE, EDGE - 1); const dx = s.to - s.x, dy = u.R * .5 - s.y, l = Math.hypot(dx, dy); s.len = Math.max(66, l / u.v); s.vx = dx / s.len; s.vy = dy / s.len; emit(w, 'hurl', { i: f.i, x: s.x, y: s.y, to: s.to }); }
  if (t === u.at + 20) f.inv = 0; if (t >= u.total) set(f, 'idle');
}
// ---------- Whirlpool ----------
function runWhirl(w, f) {
  const u = ULTS.whirlpool, t = f.t, foe = other(w, f); f.vx = f.vy = 0; f.y = Math.max(0, f.y - .12); f.x = footing(w, f.x, .3);
  if (t === u.open) { w.pool = { by: f.i, x: footing(w, foe.x + foe.vx * 12, 1.3), t: 0, up: 0, got: false }; emit(w, 'pool', { i: f.i, x: w.pool.x }); }
  const p = w.pool; if (p && p.by === f.i && t > u.open && t < u.land && !['held', 'ult', 'ko'].includes(foe.state) && foe.y > -.5 && foe.y < 3) { const d = p.x - foe.x, k = Math.abs(d); if (k < u.grasp && k > .05) foe.x += Math.sign(d) * Math.min(k, u.pull * (1.1 - .45 * k / u.grasp) * Math.min(1, (t - u.open) / 24)); }
  if (t === u.land && p) { p.up = 1; emit(w, 'spout', { i: f.i, x: p.x }); if (Math.abs(foe.x - p.x) < u.r && foe.y < 3.6 && foe.y > -.5) p.got = strike(w, f, foe, { dmg: u.dmg, kind: 'ability', ability: 'whirlpool', ult: true, step: -1, knock: .05, up: .2, spin: true, breaks: true, chip: u.blocked, guard: 999, away: foe.x >= f.x ? 1 : -1 }) === 'hit'; }
  if (t === u.land + 12) f.inv = 0; if (t >= u.total) set(f, 'idle');
}
function runPool(w) {
  const p = w.pool; if (!p) return; const u = ULTS.whirlpool, by = w.f[p.by], foe = other(w, by); p.t++; if (!p.up) { if (by.state !== 'ult') w.pool = null; return; } p.up++;
  if (p.got && foe.state === 'launch') { if (p.up < u.fling) { foe.x += (p.x + .55 * Math.sin(p.up * .3) - foe.x) * .25; foe.vx = 0; foe.vy += ((3.1 - foe.y) * .06 - foe.vy) * .25 + G; } else { p.got = false; strike(w, by, foe, { dmg: u.spikeDmg, kind: 'ability', ability: 'whirlpool', ult: true, step: -1, knock: 1.6, up: .06, spin: true, grab: true, away: foe.x === by.x ? by.face : foe.x > by.x ? 1 : -1 }); emit(w, 'fling', { x: foe.x, y: foe.y + 1 }); } }
  if (p.up > u.fling + 26) w.pool = null;
}

const crumble = (w, r) => { emit(w, 'smash', { x: r.x, y: r.y, vx: r.vx }); return false; };
function runRocks(w) {
  const a = ABILITIES.boulder, [p, q] = w.rocks.filter(r => !r.held && !r.air);
  if (p && q && p.by !== q.by && Math.abs(p.x - q.x) < p.r + q.r) p.gone = q.gone = true;     // two rolling boulders break each other
  w.rocks = w.rocks.filter(r => {
    const by = w.f[r.by], foe = other(w, by); r.t++;
    if (r.gone) return crumble(w, r);
    if (r.held) { if (by.state !== 'ability' || by.ab !== 'boulder') return crumble(w, r); carry(by, r); return true; }
    const floor = over(w, r.x, 0); if (r.air) r.vy -= .00117; else if (!floor || r.y < r.r - .01) r.vy -= G; if (r.air || r.vy) r.y += r.vy; r.x += r.vx;       // past the edge it drops
    const dir = Math.sign(r.vx) || by.face, A = r.air ? a.air : a, H = { kind: 'ability', ability: 'boulder', step: -1, knock: 1.3, away: dir, chip: a.chip, guard: a.guard };
    if (Math.abs(r.x - foe.x) < .98 && Math.abs(foe.y + .79 - r.y) < (r.air ? 1.4 : 1.26) && strike(w, by, foe, { ...H, dmg: A.dmg }) !== 'miss') return crumble(w, r);
    if (r.y < RULES.pit) return false;
    if (r.air && r.y < .6 && r.y > -.2 && floor) { if (Math.abs(r.x - foe.x) < A.near && foe.y < .7) strike(w, by, foe, { ...H, dmg: A.splash, away: foe.x >= r.x ? 1 : -1 }); emit(w, 'crash', { x: r.x }); return crumble(w, r); }
    if (w.hills.some(h => h.up && h.h > 1.5 && Math.abs(h.x - r.x) < h.r * .75 && (r.x - h.x) * dir < 0)) return crumble(w, r);
    return r.t < 170 || crumble(w, r);
  });
}
function runLines(w) {
  const a = ABILITIES.spikes;
  w.lines = w.lines.filter(l => {
    const by = w.f[l.by], foe = other(w, by); l.t++;
    while (l.n < a.n && l.t >= l.n * a.every) { const x = l.x + l.dir * (a.first + l.n * a.gap); l.n++; if (!over(w, x, -.2)) continue; const s = { x, h: .6 + l.n * .237, k: 0, t: 0, n: l.n }; l.list.push(s); emit(w, 'spike', { x, h: s.h, n: l.n }); }
    for (const s of l.list) {
      s.t++; const u = Math.min(1, s.t / 5.4); s.k = s.t < 5.4 ? 1 - (1 - u) ** 2 : s.t < 57 ? 1 : Math.max(0, 1 - (s.t - 57) / 18);
      if (!l.hit && s.t < 18 && Math.abs(s.x - foe.x) < .77 && foe.y < s.h * s.k + .1 && foe.y > -.3) l.hit = strike(w, by, foe, { dmg: a.dmg, kind: 'ability', ability: 'spikes', step: -1, knock: 1, up: .1 + s.h * .014, away: l.dir, chip: a.chip, guard: a.guard }) !== 'miss';
    }
    return l.n < a.n || l.list.some(s => s.t < 76);
  });
}
function runHills(w) {
  const a = ABILITIES.mountain;
  w.hills = w.hills.filter(h => {
    const by = w.f[h.by]; h.t++;
    if (!h.up) return by.state === 'ability' && by.ab === 'mountain' || (emit(w, 'unmark', { x: h.x }), false);
    h.up++; const t = h.up; h.h = a.h * (t < 10 ? 1 - (1 - t / 10) ** 3 : t < a.up ? 1 : Math.max(0, 1 - (t - a.up) / (a.stay - a.up)));
    for (const f of w.f) if (f.state !== 'held' && f.state !== 'ult' && f.y > -.3 && !(f.state === 'ability' && f.caught) && f.y < 3.5) {   // it is solid: it pushes both of them off
      const q = 1.62 * (h.h / a.h) * (1 - f.y / a.h) + .25, d = f.x - h.x; if (Math.abs(d) >= q) continue;
      let s = d >= 0 ? 1 : -1; if (Math.abs(h.x + s * q) > EDGE - .1) s = -s; const to = h.x + s * q; const most = f.state === 'launch' || f.state === 'ko' ? .09 : .4; f.x += clamp(to - f.x, -most, most);
    }
    return t < a.stay;
  });
}

// ---------- Earthquake ----------
function runUlt(w, f) {
  if (f.r.ult === 'whirlpool') return runWhirl(w, f); if (f.r.ult === 'sun') return runSun(w, f); if (f.r.ult === 'skybreaker') return runSky(w, f); const u = ULTS[f.r.ult], t = f.t, foe = other(w, f), ease = k => 1 - (1 - k) ** 3; f.vx = f.vy = 0;
  if (t === u.leap) emit(w, 'leap', { i: f.i, x: f.x });
  if (t >= u.leap && t < u.drop) {                // up, drifting to a spot in front of them, with room for the whole crater
    const k = ease(clamp((t - u.leap) / (u.top - u.leap), 0, 1)), to = footing(w, f.from[0] + clamp(foe.x - f.face * 1.3 - f.from[0], -u.drift, u.drift), u.r);
    f.y = f.from[1] + (u.high - f.from[1]) * k; f.x += clamp(f.from[0] + (to - f.from[0]) * k - f.x, -.16, .16);
  } else if (t >= u.drop && t < u.land) f.y = u.high * (1 - ((t - u.drop + 1) / (u.land - u.drop + 1)) ** 2);
  if (t === u.land) impact(w, f, foe, u);
  if (t === u.land + 12) f.inv = 0;
  if (t >= u.total) set(f, 'idle');
}
function impact(w, f, foe, u) {
  f.y = 0; f.x = footing(w, f.x, .3); f.jumps = 1; f.airDash = false; emit(w, 'impact', { i: f.i, x: f.x });
  w.crater = { by: f.i, x: f.x, t: 0, hit: false, list: u.spikes.flatMap(([d, h, at], n) => [-1, 1].map(side => ({ x: f.x + side * d, side, n, h, at, t: -1, k: 0 }))) };
  // everyone standing in the crater is hit. Being in the air is the way out; a block takes half
  if (Math.abs(foe.x - f.x) < u.r && over(w, foe.x) && foe.y >= 0 && foe.y < u.clear) strike(w, f, foe, { dmg: u.dmg, kind: 'ability', ability: 'quake', ult: true, step: -1, knock: .95, up: .15, spin: true, breaks: true, chip: u.blocked, guard: 999, away: foe.x >= f.x ? 1 : -1 });
  w.stop = Math.max(w.stop, 16);
}
/** The spikes climb the sides of the crater, each taller than the last. They catch whoever the slam threw. The crater itself stays for the rest of the round. */
function runCrater(w) {
  const c = w.crater; if (!c) return; const by = w.f[c.by], foe = other(w, by), u = ULTS[by.r.ult]; c.t++;
  for (const s of c.list) {
    if (c.t < s.at || s.t > u.stay + u.sink) continue; if (!s.t++ && over(w, s.x, -.1)) emit(w, 'spike', { x: s.x, h: s.h, n: s.n + 5, big: true });
    s.k = !over(w, s.x, -.1) ? 0 : s.t < 6 ? 1 - (1 - s.t / 6) ** 2 : s.t < u.stay ? 1 : Math.max(0, 1 - (s.t - u.stay) / u.sink);
    if (!c.hit && s.k && s.t < 18 && Math.abs(s.x - foe.x) < .8 && foe.y < s.h * s.k + .4 && foe.y > -.3)
      c.hit = strike(w, by, foe, { dmg: u.spikeDmg, kind: 'ability', ability: 'quake', ult: true, step: -1, knock: 1.1, up: .13 + s.h * .022, spin: true, breaks: true, chip: u.blocked, guard: 60, away: s.side, grab: foe.state === 'launch' }) !== 'miss';
  }
}

// ---------- the ground, the edges and the drop ----------
function touch(w, f) {                             // back on his feet
  f.y = 0; f.vy = 0; f.jumps = 1; f.airDash = f.climb = false;
}
/** Moves him by his speed, and deals with floor, walls and the drop. */
function travel(w, f, inp) {
  const px = f.x, py = f.y, was = aloft(w, f); f.x += f.vx;
  if (f.state === 'held' || f.state === 'ult' || f.state === 'bubble') return;
  if (f.fly) { f.x = clamp(f.x, .4 - EDGE, EDGE - .4); f.vy = 0; return; }       // on wings
  if (!was && !over(w, f.x) && HOLDS.has(f.state)) { f.x = over(w, px) ? px : footing(w, px, 0); f.vx = 0; }
  if (!was && over(w, f.x)) { f.jumps = 1; f.airDash = f.climb = false; return; }
  if (f.state === 'dash') f.vy = 0;
  else if (f.state === 'ability' && f.air && f.t < ABILITIES[f.ab].air.float) f.vy += (.004 - f.vy) * .2; else f.vy = Math.max(-.32, f.vy - G);       // he hangs in the air while he lifts the rock
  f.y += f.vy;
  if (f.y <= 0 && py >= 0 && over(w, f.x)) { touch(w, f); if (f.state === 'ability' && f.air) { set(f, 'idle'); f.ab = null; } if (f.state === 'idle') emit(w, 'touch', { x: f.x }); return; }
  if (f.y < 0) {                                   // below the floor: the sides of the stage are solid
    const R = .3; let wall = 0; if (Math.abs(f.x) < EDGE + R) { wall = (px || f.x) > 0 ? -1 : 1; f.x = -wall * (EDGE + R); }
    if (wall) {
      f.vx = 0; const inn = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);        // close enough to the top: he pulls himself up
      if (inn === wall && f.y > -1.3 && f.vy < .05 && !f.climb && f.state === 'idle') { f.climb = true; f.vy = Math.sqrt(2 * G * (.3 - f.y)); emit(w, 'climb', { i: f.i, x: f.x, y: f.y }); }
    }
    if (f.y < RULES.pit) drop(w, f);
  }
}
/** He fell off. It costs a share of his health, then he drops back in; if that was the last of it, the round is over. */
function drop(w, f) {
  if (f.state === 'ko') { f.y = RULES.pit; f.vx = f.vy = 0; return; }
  const foe = other(w, f); if (w.live) { f.falls++; f.hp -= Math.round(f.max * RULES.fall); f.lastHit = w.frame; emit(w, 'fell', { i: f.i, x: f.x }); }
  if (f.hp <= 0) { f.hp = 0; f.state = 'ko'; f.move = f.ab = null; f.thud = true; f.y = RULES.pit; f.vx = f.vy = 0; if (w.live) { w.live = false; w.winner = 1 - f.i; emit(w, 'ko', { i: f.i, x: f.x, fell: true }); } return; }
  f.x = footing(w, foe.x > 0 ? -2.4 : 2.4, .8); f.y = 4.6; f.vx = f.vy = 0; f.inv = 100; f.back = 100; f.move = f.ab = null; f.link = f.hitStep = -1; f.combo = 0; f.buf = {}; f.jumps = 1; f.airDash = f.climb = false; f.face = foe.x >= f.x ? 1 : -1; set(f, 'idle'); emit(w, 'back', { i: f.i, x: f.x, y: f.y });
}

export function step(w, inputs) {
  w.events.length = 0;
  w.f.forEach((f, i) => {                          // remember presses for a moment, even during hit-stop
    const inp = inputs[i] || {}; for (const b of BUTTONS) { if (inp[b] && !f.prev[b]) f.buf[b] = BUFFER; f.prev[b] = !!inp[b]; }
  });
  if (w.stop > 0) { w.stop--; return w.events; }
  w.frame++;
  if (w.live && --w.clock <= 0) { const [a, b] = w.f.map(f => f.hp / f.max); w.live = false; w.winner = a === b ? null : a > b ? 0 : 1; emit(w, 'time', {}); }
  w.f.forEach((f, i) => {
    f.t++;
    for (const k of ['dashCd', 'escapeCd', 'inv', 'back']) if (f[k] > 0) f[k]--;
    charge(w, f, ULTS[f.r.ult].idle);
    if (f.state !== 'guard') f.guard = Math.min(GUARD.max, f.guard + GUARD.refill);
    f.cds = f.cds.map(c => c > 0 ? c - 1 : 0);
    const inp = w.live ? inputs[i] || {} : {}; if (!w.live) f.buf = {}; f.want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    switch (f.state) {
      case 'idle': act(w, f, inp); break;
      case 'guard':
        f.vx *= .8; f.guard--;
        if (f.guard <= 0) breakGuard(w, f);
        else if (f.t > 6 && !inp.block || BUTTONS.some(b => f.buf[b] > 0)) { set(f, 'idle'); act(w, f, { ...inp, block: false }); }
        break;
      case 'attack': runAttack(w, f); break;
      case 'ability': runAbility(w, f, inp); break;
      case 'bubble': float(w, f); break;
      case 'ult': runUlt(w, f); break;
      case 'held': if (other(w, f).state !== 'ability' || !other(w, f).caught) { launch(f, -f.face, .6); f.inv = 20; } break;
      case 'hit': case 'kneel':
        f.vx *= .86;
        if (w.live && f.buf.dash && f.escapeCd <= 0 && ESCAPE_STEPS.includes(f.hitStep)) { dash(w, f, f.want || -f.face, aloft(w, f)); f.inv = 14; f.escapeCd = RULES.escapeCd; f.through = true; emit(w, 'escape', { i }); break; }
        if (f.t >= f.stun) { set(f, 'idle'); f.hitStep = -1; }
        break;
      case 'dash': {
        const foe = other(w, f), ahead = (foe.x - f.x) * f.dashDir; f.vx = f.dashDir * DASH.speed * (f.t < 9 ? 1 : .6);
        if (!f.through && ahead > 0 && Math.abs(foe.y - f.y) < 1.2 && !FLOORED.has(foe.state)) f.vx = f.dashDir * Math.min(Math.abs(f.vx), Math.max(0, ahead - BODY));       // he stops in front of them
        if (f.t >= DASH.time || f.t >= 8 && (f.buf.punch || f.buf.kick || f.buf.jump)) { set(f, 'idle'); f.through = false; f.vx *= .4; } break;
      }
      case 'launch': case 'ko':
        f.vx *= .985;
        if (f.state === 'launch' && !over(w, f.x) && f.t > 20 && f.vy < .02) { set(f, 'idle'); f.inv = 14; f.jumps = 1; f.airDash = false; break; }     // thrown off the stage: he gets one chance to come back
        if (f.y === 0 && f.t > 3 && over(w, f.x)) { f.vx *= .8; if (f.state === 'launch') { set(f, 'down'); emit(w, 'land', { x: f.x, i }); } else if (!f.thud) { f.thud = true; emit(w, 'land', { x: f.x, i, ko: true }); } }
        break;
      case 'down': f.vx *= .8; if (f.t >= 34) set(f, 'getup'); break;
      case 'getup': f.vx = 0; if (f.t >= 26) { set(f, 'idle'); f.inv = 8; } break;
    }
    travel(w, f, inp);
    for (const b in f.buf) if (f.buf[b] > 0) f.buf[b]--;
  });
  for (const f of w.f) if (f.link >= 0 && f.state === 'idle' && !nextInCombo(w, f)) { f.link = -1; f.combo = 0; }
  const solid = f => !FLOORED.has(f.state) && f.state !== 'ult' && !f.through, [a, b] = w.f, stay = (f, x) => { if (aloft(w, f) || over(w, x) || f.state === 'idle') f.x = x; };
  runRocks(w); runLines(w); runHills(w); runCrater(w); runWater(w); runPool(w); runFire(w); runAir(w);
  if (solid(a) && solid(b) && Math.abs(a.y - b.y) <= 1.2 && gap(a, b) < BODY) {
    const s = a.x < b.x || a.x === b.x && a.face > 0 ? 1 : -1, far = BODY - gap(a, b), was = [a.x, b.x]; stay(a, a.x - s * far / 2); stay(b, b.x + s * far / 2);
    const left = BODY - gap(a, b); if (left > .001) { if (b.x === was[1]) stay(a, a.x - s * left); else stay(b, b.x + s * left); }
  }
  return w.events;
}
