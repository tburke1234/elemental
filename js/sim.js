// The fight itself: no graphics, one call to step() per 1/60 s. The same inputs always give the same fight.
// Distances are metres, speeds are metres per step.
import * as Exact from './exact.js';
import { magmaRules } from './magma-rules.js';
import { sandRules } from './sand-rules.js';
import { lightningRules } from './lightning-rules.js';
import { metalRules } from './metal-rules.js';
import { robotRules } from './robot-rules.js';
import { shadowRules } from './shadow-rules.js';
import { polarRules } from './polar-rules.js';
import { venomRules } from './venom-rules.js';
import { mirrorRules } from './mirror-rules.js';
import { ELEMENTS, ABILITIES, ULTS, BURN, FISTS, TOUCH, CHILL, CHOKE, SHOTS, COMBO, SMASH, DIVE, CHAIN, DOWN, wane, ESCAPE_STEPS, RULES, GUARD, JUMP, DASH } from './data.js';

export const BUTTONS = ['jump', 'punch', 'dash', 'a1', 'a2', 'a3', 'a4', 'ult'];
const BUFFER = 14, G = 20 / 3600, EDGE = RULES.edge, BODY = 1.12, CLOSE = 1.4;    // BODY: how close two golems can stand. CLOSE: how close a blow brings him
const FLOORED = new Set(['launch', 'down', 'getup', 'ko', 'held']);
const HOLDS = new Set(['attack', 'ability', 'guard', 'down', 'getup', 'ult', 'win', 'frozen']);      // busy on the ground: he keeps his footing at an edge
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** spec: { id: element, stone } */
export function makeFighter(spec, i, x) {
  const r = ELEMENTS[spec.id];
  return { id: spec.id, i, r, max: r.hp, hp: r.hp, x, y: 0, vx: 0, vy: 0, face: i ? -1 : 1, state: 'idle', t: 0, inv: 0,
    move: null, ab: null, air: false, caught: false, landed: false, link: -1, stun: 0, chain: 0, m1: 0, fresh: 0, juggle: false, safe: false, float: 0, chase: 0, hitStep: -1, hitN: 0, cds: r.abilities.map(id => ABILITIES[id].ready || 0),
    dashCd: 0, escapeCd: 0, jumps: 1, airDash: false, climb: false, back: 0, falls: 0, ult: 0, guard: GUARD.max, buf: {}, prev: {}, walk: 0, dir: 0, combo: 0, dealt: 0, spin: false, took: '', burn: 0, hot: 0, gone: false, chill: 0, cold: 0, hold: 0, thaw: 0, cracks: 0, choke: 0, fume: 0, murk: 0, veil: false, spat: 0, sinks: 0, grit: 0, grip: 0, turn: 0, dive: false, shock: 0, plate: 0, flat: 0, flatN: 0, v: 0, rest: 0, fists: 0, fistN: 0, mech: 0, kept: [], curse: 0, debt: 0, scare: false, flip: 0, venom: 0, dose: 0, pulse: 0, goo: 0, mire: 0, reek: 0, brace: 0 };
}
export function makeWorld(specs) {
  return { f: specs.map((s, i) => makeFighter(s, i, i ? 2.1 : -2.1)), glints: [], echoes: [], panes: [], gates: [], rays: [], dim: null, rocks: [], lines: [], hills: [], crater: null, beams: [], bubbles: [], whips: [], pods: [], pool: null, balls: [], jets: [], suns: [], fires: [], dragons: [], blades: [], twisters: [], shards: [], prisons: [], crowns: [], storm: null, rings: [], bombs: [], clouds: [], phantoms: [], titan: null, plants: [], swings: [], vines: [], flowers: [], tree: null, apples: [], arms: [], lavas: [], ripples: [], geysers: [], showers: [], meteors: [], mount: null, lumps: [], drifts: [], moles: [], dusts: [], gales: [], worm: null, zaps: [], zips: [], squalls: [], strikes: [], thunder: null, saws: [], anvils: [], scrap: null, knuckles: [], belts: [], fences: [], claws: [], burns: [], waves: [], missiles: [], lasers: [], clones: [], palms: [], wisps: [], night: null, halos: [], junk: [], minds: [], hoards: [], wreck: null, slimes: [], cobras: [], globs: [], puddles: [], stinks: [], vipers: null, events: [], stop: 0, frame: 0, clock: RULES.roundTime * 60, live: true, winner: null };
}
/** Is there floor under this spot? m: how far a foot may hang over the edge. */
export const over = (w, x, m = .1) => Math.abs(x) <= EDGE + m;
/** Is he off the ground (jumping, thrown, or falling past the edge)? */
export const aloft = (w, f) => f.y !== 0 || !over(w, f.x);
/** The nearest floor to a spot, a little way in from the edge. */
export const footing = (w, x, inn = .5) => clamp(x, inn - EDGE, EDGE - inn);
export const gap = (a, b) => Math.abs(a.x - b.x);
export const other = (w, f) => w.f[1 - f.i];
const set = (f, s) => { f.state = s; f.t = 0; f.tow = f.gone = f.juggle = f.slammed = f.through = false; f.float = 0; };
const emit = (w, type, o) => w.events.push({ type, ...o });
/** Sets him on fire. Water puts it out. */
const ignite = (w, f, n) => { if (f.hp <= 0) return; f.chill = 0; if (!f.burn) emit(w, 'ignite', { i: f.i }); f.burn = Math.max(f.burn, n); };
/** They are touching flames. It hurts for as long as they do, but it doesn't stop them. */
const scald = (w, by, d) => {
  if (d.hot > 0 || !w.live || d.hp <= 0 || d.state === 'bubble' || d.inv > 0 && !FLOORED.has(d.state)) return; d.hot = TOUCH.every; ignite(w, d, 24); emit(w, 'scald', { i: d.i, by: by.i, x: d.x, y: d.y + 1 }); d.lastHit = w.frame; hurt(w, d, by, Math.round(TOUCH.dmg * (d.state === 'guard' ? .5 : 1)), { knock: .5 });
};
const douse = (w, f) => { if (f.burn) { f.burn = 0; emit(w, 'steam', { x: f.x, y: f.y + 1.1 }); } };
/** The cold gets to them: they walk and dash more slowly for n steps. */
const chill = (w, f, n) => { if (f.hp <= 0) return; if (f.burn) douse(w, f); if (f.chill < 8) emit(w, 'chill', { i: f.i }); f.chill = Math.max(f.chill, n); };
/** Snow in the air: a little damage every so many steps. It slows them down but never stops them. */
const nip = (w, by, d, n, every, cold) => {
  if (!w.live || d.hp <= 0 || d.state === 'bubble' || d.inv > 0 && !FLOORED.has(d.state)) return; if (d.state !== 'frozen') chill(w, d, cold); if (d.cold > 0) return; d.cold = every; emit(w, 'nip', { i: d.i, by: by.i, x: d.x, y: d.y + 1 }); d.lastHit = w.frame; hurt(w, d, by, Math.round(n * (d.state === 'guard' ? .5 : 1)), { knock: .5, ult: true });
};
/** Smoke in their lungs for n steps. */
const smother = (w, f, n) => { if (f.hp <= 0) return; if (f.choke < 8) emit(w, 'choke', { i: f.i }); f.choke = Math.max(f.choke, n); f.murk = Math.max(f.murk, 26); };
/** Whoever stands in his smoke coughs, can hardly see (murk), and loses a little all the time. */
const fumes = (w, f, by) => {
  if (!w.live || f.hp <= 0 || f.state === 'bubble' || (f.inv > 0 && !FLOORED.has(f.state))) return; smother(w, f, 40); if (f.fume > 0) return;
  f.fume = CHOKE.every; emit(w, 'fume', { i: f.i, x: f.x, y: f.y + 1.4 }); f.lastHit = w.frame; hurt(w, f, by, Math.round(CHOKE.dmg * (f.state === 'guard' ? .5 : 1)), { knock: .5 });
};
/** Smoke that he leaves behind. It hangs there for a moment. */
const trail = (w, f, a, b) => { const x = (a + b) / 2; if (over(w, x, 0)) w.clouds.push({ by: f.i, x, r: Math.max(1.3, Math.abs(b - a) / 2 + .35), t: 0, time: ABILITIES.vapor.trail, trail: true }); };
/** Can this fighter be hit or grabbed right now? */
const open = f => f.inv <= 0 && !FLOORED.has(f.state);
/** The same for one power. After an uppercut everything reaches them; the low ones also reach someone who is down. */
const can = (f, id) => !(f.veil && SHOTS.includes(id)) && (open(f) || !f.safe && (f.juggle || !!(ABILITIES[id] || ULTS[id])?.low && (f.state === 'down' || f.state === 'getup' || f.state === 'launch' && (f.t > 8 || f.slammed))));
const armored = f => f.mech > 0 || f.state === 'ability' && !!ABILITIES[f.ab].armored && f.t >= (ABILITIES[f.ab].hard || 0);
/** The four powers he has right now: in his mech there are others. */
export const powers = f => f.mech > 0 ? ULTS[f.r.ult].moves : f.r.abilities;
/** How close these two can stand. A mech takes up more room. */
const body = (a, b) => a.mech > 0 || b.mech > 0 ? ULTS.mechsuit.wide : BODY;

/** The number of the next punch in the combo (1 to 7), or 0 if it is over: 1, 2, 3, uppercut, then in the air 1, 2, 3, slam. Never more than eight. */
export function nextHit(w, f) {
  const foe = other(w, f), n = f.link + 1; if (f.link < 0 || n > (f.mech > 0 ? 3 : 7) || foe.m1 >= 8) return 0;
  return n < 4 ? foe.state === 'hit' || foe.state === 'frozen' ? n : 0 : foe.juggle && !foe.safe ? foe.m1 >= 7 ? 7 : n : 0;
}
/** Is the one he sent up close enough to punch? */
const beside = (f, foe) => gap(f, foe) <= 2.3 && Math.abs(foe.y - f.y) <= 1.7;
function startMove(w, f, m, step) {
  if (f.mech > 0) m = step < 0 ? { ...m, reach: m.reach + ULTS.mechsuit.reach } : SMASH[step];
  const foe = other(w, f); if (!aloft(w, f) || m.air) f.face = foe.x >= f.x ? 1 : -1;
  f.move = { ...m, step }; f.landed = false; f.buf = {};
  set(f, 'attack'); if (m.air) f.float = m.startup + 8; emit(w, 'swing', { i: f.i, kind: m.kind, step });
}
/** Jump after someone he sent up: just high enough to come face to face. They hang there for a moment. */
function leap(w, f, foe) {
  f.face = foe.x >= f.x ? 1 : -1; f.move = null; f.buf.jump = 0; set(f, 'idle'); f.y = Math.max(f.y, .001); f.chase = 30; foe.float = Math.max(foe.float, 24);
  f.vy = clamp((foe.y + Math.max(0, foe.vy) * 4 - f.y) / 13 + G * 6.5, JUMP.first, .3); f.vx = clamp((foe.x - f.face * 1.15 - f.x) / 13, -.2, .2); emit(w, 'jump', { i: f.i, x: f.x, y: f.y, after: true });
}
export function tryAbility(w, f, n) {
  let id = powers(f)[n]; if (id === 'ironskin' && f.plate > 0) id = 'platebreak'; if (f.mech === 1) return false; if (f.id === 'shadow') id = shadow.which(w, f, id); else if (f.id === 'magnet') id = polar.which(w, f, id); else if (f.id === 'mirror') id = mirror.which(w, f, id); const a = ABILITIES[id], air = aloft(w, f);
  if (!id || f.cds[n] > 0 || air && !a.air) return false;
  const foe = other(w, f); f.face = foe.x >= f.x ? 1 : -1;
  f.ab = id; f.air = air; f.caught = false; f.buf = {}; f.link = -1; f.cds[n] = a.cd;
  set(f, 'ability'); emit(w, 'ability', { i: f.i, id, air });
  return true;
}

/** Charges the ultimate. */
function charge(w, f, n) { const need = ULTS[f.r.ult].need; if (f.ult >= need || !w.live || f.mech > 0) return; f.ult = Math.min(need, f.ult + n); if (f.ult >= need) emit(w, 'full', { i: f.i }); }
function tryUlt(w, f) {
  const u = ULTS[f.r.ult]; if (f.ult < u.need || f.mech > 0 || !over(w, f.x, 0)) return false;
  f.ult = 0; f.buf = {}; f.link = -1; f.move = null; f.ab = null; f.vx = f.vy = 0; f.from = [f.x, f.y]; f.inv = 999; f.face = other(w, f).x >= f.x ? 1 : -1;
  set(f, 'ult'); w.stop = 20; emit(w, 'ult', { i: f.i, x: f.x, y: f.y }); return true;
}

/** Lands one hit. Returns 'miss', 'blocked' or 'hit'. h: dmg, kind, step, stun, push, knock, up, chip, guard, grab, hard. air: a punch at someone he sent up. juggle: this one sends them up, and he can follow */
export function strike(w, a, d, h) {
  const punch = h.kind !== 'ability'; if (!h.grab && !(punch ? open(d) || h.air && d.juggle && !d.safe : can(d, h.ability)) || punch && (d.m1 >= 8 || d.fresh > 0)) return 'miss';
  const x = d.x - (h.away || a.face) * .25, y = d.y + (h.kind === 'upper' ? 1.7 : 1.32);
  if (d.id === 'mirror' && mirror.guards(w, a, d, h)) return 'blocked';       // the wall of mirrors sends it back
  if (d.state === 'guard' && !h.grab && !h.hard) {
    d.guard -= h.guard || GUARD.perHit; d.vx = (h.away || a.face) * .05; if (punch) a.vx = -a.face * .03;
    emit(w, 'block', { x, y, i: d.i, big: !punch, small: !!h.small }); w.stop = h.small ? 0 : 4;
    hurt(w, d, a, Math.max(1, Math.round(h.dmg * (h.chip ?? GUARD.basic))));
    if (d.state === 'guard' && d.guard <= 0) breakGuard(w, d);
    return 'blocked';
  }
  if (punch && a.plate > 0) h = { ...h, dmg: Math.round(h.dmg * ABILITIES.ironskin.give) }; if (punch && a.mech > 0) h = { ...h, dmg: Math.round(h.dmg * ULTS.mechsuit.give) }; const volts = punch ? lightning.fists(a) : 0, small = !!h.small; if (volts) h = { ...h, dmg: h.dmg + volts }; if (!d.chain) a.combo = 0; d.chain += small ? CHAIN.small : 1; if (punch) d.m1++; else if (!small) d.m1 = 0;       // a power in between, and the punches start over
  if (!h.ult && !h.full) h = { ...h, dmg: Math.round(h.dmg * wane(d.chain)) }; if (d.state === 'bubble') { h = { ...h, dmg: h.dmg + ABILITIES.bubble.pop }; emit(w, 'pop', { i: d.i, x: d.x, y: d.y + 1 }); }
  const lost = d.chain >= CHAIN.most && !h.ult && !h.grab; if (lost && !h.knock) h = { ...h, knock: 1.2, up: .1, air: false, juggle: false };
  const iced = d.state === 'frozen', broke = iced && !!(h.knock || h.hard); if (broke) { const P = ABILITIES.prison; h = { ...h, dmg: Math.round(h.dmg * P.shatter) + P.burst }; d.cracks = 9; emit(w, 'shatter', { i: d.i, x: d.x, y: d.y, by: a.i }); }       // a hard hit on someone in the ice
  a.combo++; d.hitN++; d.lastHit = w.frame; d.took = h.kind;
  const final = h.step === 7, big = !!h.knock;
  emit(w, 'hit', { x, y, dmg: h.dmg, i: d.i, by: a.i, big, final, kind: h.kind, step: h.step, ability: h.ability, small, combo: a.combo }); if (volts) lightning.spend(w, a, d); if (h.burn) ignite(w, d, h.burn); else if (a.id === 'fire' && punch && (final || h.kind === 'upper')) ignite(w, d, FISTS); else if (h.chill) chill(w, d, h.chill); else if (a.id === 'water' && !punch) douse(w, d); if (h.choke) smother(w, d, h.choke);
  w.stop = small ? 0 : h.hard ? 14 : final ? 13 : h.kind === 'upper' ? 9 : big ? 10 : h.step === 2 || h.step === 6 ? 6 : 4;
  if (hurt(w, d, a, h.dmg, h)) return 'hit'; if (punch && d.plate > 0) { emit(w, 'thorns', { x, y, i: a.i, by: d.i }); if (hurt(w, a, d, ABILITIES.ironskin.thorns, { knock: .6 })) return 'hit'; }
  if (armored(d) && (!h.breaks || d.mech > 0)) { w.stop = 4; return 'hit'; }     // he feels it, but keeps going
  if (iced && !broke) { d.cracks++; d.hitStep = h.step; emit(w, 'crack', { i: d.i, x, y, n: d.cracks }); return 'hit'; }       // the ice cracks, but it holds
  d.link = -1; d.move = null; d.ab = null; d.face = a.x >= d.x ? 1 : -1;
  if (h.air && !big) {                             // held up there by the punches
    launch(d, a.face, .3, .034); d.juggle = true; d.float = 32; d.hitStep = h.step; a.float = 24; a.vx = d.vx; return 'hit';
  }
  if (big || d.y > .15) {
    launch(d, h.away || a.face, h.knock || 1, h.up, h.spin); d.hitStep = -1; d.safe = lost; if (final) { d.slammed = true; if (!over(w, d.x)) d.vy = -.1; a.float = 0; a.vy = -.16; }
    if (h.juggle && !lost) { d.juggle = true; a.link = 3; } return 'hit';
  }
  set(d, 'hit'); d.inv = 0; d.stun = h.stun; d.hitStep = h.step; d.vx = a.face * (h.push || .03);
  return 'hit';
}
/** Takes health away. Returns true if that was the last of it. */
function hurt(w, d, by, n, h = {}) {
  const steel = metal.shield(d) * robot.shield(d); if (steel < 1) n = n < 1 ? n * steel : Math.max(1, Math.round(n * steel)); if (d.curse > 0) shadow.bank(d, n, h); by.dealt += Math.min(n, d.hp); d.hp -= n; if (!h.ult) charge(w, by, n); charge(w, d, n * ULTS[d.r.ult].taken); if (d.hp > 0) return false;
  d.hp = 0; launch(d, h.away || (d.x >= by.x ? 1 : -1), h.knock || 1.4, h.up, h.spin); d.state = 'ko'; d.move = null; d.ab = null;
  if (w.live) { w.live = false; w.winner = 1 - d.i; w.stop = 20; emit(w, 'ko', { i: d.i, x: d.x }); }
  return true;
}
function breakGuard(w, d) { d.guard = 0; set(d, 'hit'); d.stun = GUARD.broken; d.hitStep = -1; d.hitN++; emit(w, 'guardbreak', { x: d.x, i: d.i }); }
/** Nothing in the game may send anybody up faster than this: a bit higher than the highest hit there is. */
const UP_MAX = .24;
function launch(d, dir, power, up, spin) { set(d, 'launch'); d.vx = dir * .062 * power; d.vy = Math.min(UP_MAX, up || .085 + .02 * Math.min(power, 2)); d.y = Math.max(d.y, .02); d.inv = 999; d.spin = !!spin; }

function act(w, f, inp) {                          // free to choose: move, jump, dash, attack, use a power
  const foe = other(w, f), dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), air = aloft(w, f);
  if (f.buf.ult && tryUlt(w, f)) return;
  for (let n = 0; n < 4; n++) if (f.buf['a' + (n + 1)] && (!air || f.y > .35) && tryAbility(w, f, n)) return;
  if (f.buf.dash && f.dashCd <= 0 && !(air && f.airDash)) return dash(w, f, dir, air);
  const next = nextHit(w, f);
  if (air) {
    if (next >= 4 && f.buf.punch && beside(f, foe)) return startMove(w, f, COMBO[next], next);
    if (f.chase > 0 && foe.juggle) { f.vx += (clamp((foe.x - f.face * 1.15 - f.x) * .2, -.2, .2) - f.vx) * .4; if (f.vy < .02 && f.y < foe.y + .1) f.float = 2; if (f.buf.punch) return; }       // closing in on the one he sent up
    if (f.buf.jump && f.jumps > 0) { f.jumps--; f.vy = JUMP.second; f.buf.jump = 0; if (dir) f.vx = dir * Math.max(JUMP.drift, Math.abs(f.vx) * .8); emit(w, 'jump', { i: f.i, x: f.x, y: f.y, air: true }); return; }
    if (f.buf.punch && f.y > 0) { f.vx = f.face * Math.max(.06, Math.abs(f.vx)); return startMove(w, f, DIVE, -1); }
    if (dir) f.vx += clamp(dir * JUMP.drift - f.vx, -JUMP.turn, JUMP.turn); else f.vx *= .985;
    return;
  }
  f.face = foe.x >= f.x ? 1 : -1;
  if (next >= 4 && f.buf.jump && gap(f, foe) < 3.4) return leap(w, f, foe);
  if (f.buf.punch && !(next >= 4 && gap(f, foe) < 2.6)) { const n = next < 4 ? next : 0; return startMove(w, f, COMBO[n], n); }       // under them there is nothing to hit: he saves it for the jump
  if (inp.block && f.guard >= GUARD.least) { f.vx = 0; set(f, 'guard'); return; }
  f.dir = dir * f.face; f.vx = dir * RULES.walk * f.r.speed * (f.mech > 0 ? ULTS.mechsuit.walk : 1) / 60 * (f.chill > 0 ? CHILL.walk : 1) * sand.drag(f) * venom.drag(f); f.walk += Math.abs(f.vx);
  if (f.buf.jump) { f.vy = JUMP.first * sand.drag(f, .35) * venom.drag(f, .25); f.y = .001; f.buf.jump = 0; f.vx *= 1.25; emit(w, 'jump', { i: f.i, x: f.x }); }
}
/** A short burst of speed, on the ground or once in the air. It gives no protection: it is for getting around, and back onto the stage. */
function dash(w, f, dir, air) {
  f.dashDir = dir || f.face; f.dashCd = DASH.cd; f.buf = {}; f.link = -1; f.vy = 0; f.move = null; if (air) f.airDash = true;
  set(f, 'dash'); emit(w, 'dash', { i: f.i, x: f.x, y: f.y, dir: f.dashDir, air });
}
/** Out of a combo, once in a while: a dash right after the second or the sixth hit. */
function slip(w, f) {
  if (!f.buf.dash || f.escapeCd > 0 || !ESCAPE_STEPS.includes(f.hitStep)) return false;
  dash(w, f, f.want || -f.face, aloft(w, f)); f.inv = 14; f.escapeCd = RULES.escapeCd; f.through = true; emit(w, 'escape', { i: f.i }); return true;
}
function runAttack(w, f) {
  const m = f.move, foe = other(w, f), d = gap(f, foe), t = f.t, up = m.kind === 'dive' || m.air;
  if (m.air) {                                     // he stays with them
    if (foe.juggle && t < m.startup + m.active && !f.landed) { f.float = Math.max(f.float, 2); f.vx += (clamp((foe.x - f.face * 1.15 - f.x) * .3, -.22, .22) - f.vx) * .5; f.vy += (clamp((foe.y - .06 - f.y) * .3, -.2, .2) - f.vy) * .5; } else f.vx *= .92;
  } else if (!up) {
    f.vx *= .7;
    const close = f.mech > 0 || foe.mech > 0 ? 1.58 : CLOSE; if (t < m.startup && d > close + .02) f.vx = f.face * Math.min(m.step > 0 ? .13 : .045, (d - close) / (m.startup - t));
  }
  if (!f.landed && t >= m.startup && t < m.startup + m.active) {
    const ahead = (foe.x - f.x) * f.face > -.3, dy = Math.abs(foe.y - f.y);
    if (ahead && d <= m.reach && dy <= (m.air ? 1.35 : 1.05)) {
      const res = strike(w, f, foe, { kind: m.kind, dmg: f.r.punch * m.x, step: m.step, stun: m.stun, push: m.push, knock: m.knock, up: m.up, air: m.air, juggle: m.kind === 'upper' && !f.mech });
      if (res !== 'miss') { f.landed = res; f.hitAt = t; f.link = res === 'hit' ? m.step : -1; }
    }
    if (f.state !== 'attack') return;
  }
  if (f.landed === 'hit' && t >= f.hitAt + (m.link || 6)) {          // it landed: the next punch, the jump after them, or straight into a power
    const next = nextHit(w, f), air = aloft(w, f);
    if (next >= 4 && !air) { if (f.buf.jump) return leap(w, f, foe); } else if (next && f.buf.punch) return startMove(w, f, COMBO[next], next);
    if (f.buf.ult && tryUlt(w, f)) return;
    for (let n = 0; n < 4; n++) if (f.buf['a' + (n + 1)] && (!air || f.y > .35) && tryAbility(w, f, n)) return;
  }
  if (!f.landed && !up && FLOORED.has(foe.state)) for (let n = 0; n < 4; n++) if (f.buf['a' + (n + 1)] && tryAbility(w, f, n)) return;       // punching at nothing while they lie there: a power gets him out of it
  if (up) { if (!aloft(w, f) && t > 2 || t >= m.startup + m.active + (m.air ? m.recovery : 0)) set(f, 'idle'); return; }
  if (f.landed && f.buf.dash && f.dashCd <= 0 && t >= m.startup + m.active) return dash(w, f, f.want || 0, false);
  if (t >= m.startup + m.active + m.recovery) { set(f, 'idle'); if (f.landed !== 'hit' && !foe.juggle) f.link = -1; }
}

// ---------- the powers ----------
/** Where a boulder is while he raises it out of the ground, or holds it over his head. */
function carry(f, r) {
  const k = Math.min(1, r.t / 12);
  if (r.air) { r.x = f.x + f.face * .08; r.y = f.y + 1.75 + 1.05 * k; } else { r.x = f.x + f.face * 1.3; r.y = -.7 + (1 - Exact.sq(1 - k)) * (1.62 + .1 * Exact.sin(r.t * .1)); }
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
  } else if (id === 'spikes' || id === 'glacier') {
    if (t === a.at) { w.lines.push({ ab: id, by: f.i, x: f.x, dir: f.face, t: 0, n: 0, list: [], hit: false }); emit(w, 'pound', { i: f.i, x: f.x + f.face * .6, ice: id === 'glacier' }); }
  } else if (id === 'grab') {
    if (f.caught) {                                // got them: lift, then slam. The victim follows his hands
      total = a.slamTotal; const s = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, up = s((t - 6) / 13), dn = s((t - 25) / 6);
      if (t < a.slam) { foe.x = clamp(f.x + f.face * (.8 - .72 * up + 1.0 * dn), -EDGE + .1, EDGE - .1); foe.y = (.02 + 1.42 * up) * (1 - dn) + .04; foe.vx = foe.vy = 0; foe.t = t; }
      if (t === a.slam && foe.state === 'held') { foe.state = 'hit'; foe.y = .04; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'grab', step: -1, knock: 1, up: .096, grab: true }); emit(w, 'slam', { x: foe.x, i: f.i }); }
    } else if (t >= a.dash[0] && t < a.dash[1]) {
      f.vx = f.face * Math.min(a.dash[2], Math.max(0, gap(f, foe) - BODY));
      if ((foe.x - f.x) * f.face > -.3 && gap(f, foe) <= a.reach && Math.abs(foe.y - f.y) < 1.1 && can(foe, 'grab') && !armored(foe)) {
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
  else if (id === 'dolphins') { if (t === a.at) { const dir = f.face, from = -dir * (EDGE - a.start); w.pods.push({ by: f.i, dir, from, mid: middle(dir, other(w, f).x), t: 0, k: 0, leg: 1, lock: 0, hit: '', hold: -1 }); emit(w, 'pound', { i: f.i, x: f.x + dir * .7 }); emit(w, 'surge', { i: f.i, x: from }); } }
  else if (id === 'rings') {
    const A = f.air ? a.air : a, shot = A.at.indexOf(t); total = A.total;
    if (shot >= 0) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .7, y: f.y + 1.24, vx: f.face * A.v, vy: 0, t: 0, r: a.r, air: f.air, n: shot, hit: false }; if (f.air) { const dx = foe.x - b.x, dy = foe.y + 1 - b.y, l = Math.max(.6, Exact.hypot(dx, dy)); if (dx * f.face > .2) { b.vx = dx / l * A.v; b.vy = dy / l * A.v; } } w.rings.push(b); emit(w, 'puffring', { i: f.i, x: b.x, y: b.y, n: shot }); }
  } else if (id === 'bomb') {
    const A = f.air ? a.air : a; total = A.total;
    if (t === A.at) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .7, y: f.y + 1.55, vx: f.face * a.v, vy: a.lift, t: 0, n: 0, air: f.air }; if (f.air) { const dx = foe.x - b.x, l = Exact.hypot(dx, b.y) || 1; b.vx = dx * f.face > 0 ? dx / l * A.v : f.face * .04; b.vy = -b.y / l * A.v; } w.bombs.push(b); emit(w, 'lob', { i: f.i, x: b.x, y: b.y }); }
  } else if (id === 'vapor') { runVapor(w, f, foe, a); if (f.path) total = f.path.end ?? total; else if (f.air) total = 999; }
  else if (id === 'phantom') { runPhantom(w, f, foe, a); if (f.swept !== 'hit') total = a.miss; }
  else if (id === 'fireball') {
    const A = f.air ? a.air : a, shot = f.air ? A.at.indexOf(t) : t === a.at ? 0 : -1; total = A.total;
    if (shot >= 0) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .85, y: f.y + 1.22, vx: f.face * A.v, vy: 0, t: 0, r: A.r, air: f.air, n: shot }; if (f.air) { const dx = foe.x - b.x, dy = foe.y + 1 - b.y, l = Math.max(.6, Exact.hypot(dx, dy)); if (dx * f.face > .2) { b.vx = dx / l * A.v; b.vy = dy / l * A.v; } } w.balls.push(b); emit(w, 'shoot', { i: f.i, x: b.x, y: b.y, small: f.air }); }
  } else if (id === 'flames') runFlames(w, f, foe, a, inp);
  else if (id === 'blaze') runBlaze(w, f, foe, a);
  else if (id === 'dragon') { if (t === a.at) { w.dragons.push({ by: f.i, x: f.x - f.face * .55, y: .2, z: 0, a: f.face > 0 ? 0 : Math.PI, t: 0, go: false, bites: 0, rest: 0, w: 0, s: 0, vy: 0, path: [] }); emit(w, 'coil', { i: f.i, x: f.x, y: f.y }); } }
  else if (id === 'blade') {
    const A = f.air ? a.air : a, shot = f.air ? A.at.indexOf(t) : t === a.at ? 0 : -1; total = A.total;
    if (shot >= 0) { f.face = foe.x >= f.x ? 1 : -1; const b = { by: f.i, x: f.x + f.face * .8, y: f.y + 1.18, vx: f.face * A.v, vy: 0, t: 0, r: a.r, air: f.air, n: shot }; if (f.air) { const dx = foe.x - b.x, dy = foe.y + 1 - b.y, l = Math.max(.6, Exact.hypot(dx, dy)); if (dx * f.face > .2) { b.vx = dx / l * A.v; b.vy = dy / l * A.v; } } w.blades.push(b); emit(w, 'slash', { i: f.i, x: b.x, y: b.y, small: f.air }); }
  } else if (id === 'gust') { if (t === a.at) runGust(w, f, foe, a); }
  else if (id === 'blink') runBlink(w, f, foe, a);
  else if (id === 'tornado') {
    if (t === a.mark) { const q = { by: f.i, x: clamp(foe.x + foe.vx * 15, 1 - EDGE, EDGE - 1), t: 0, up: 0, k: 0, hold: 0, done: false }; w.twisters.push(q); emit(w, 'mark', { x: q.x, i: f.i }); }
    if (t === a.at) { const q = w.twisters.find(q => q.by === f.i && !q.up); if (q) { q.up = 1; emit(w, 'twister', { x: q.x, i: f.i }); } }
  }
  else if (id === 'shards') {
    const A = f.air ? a.air : a; total = A.total; if (t < A.at && !f.air) f.face = foe.x >= f.x ? 1 : -1;
    if (t === A.at) {
      let mid = A.aim; if (!f.air) { const dx = Math.max(1.2, Math.abs(foe.x - f.x)), dy = foe.y + 1.15 - f.y - 1.3; mid += clamp(Exact.atan2(dy, dx), -.25, .8); }       // he aims the middle one at them
      for (let k = 0; k < A.n; k++) { const an = mid + (k / (A.n - 1) - .5) * A.fan, c = Exact.cos(an), s = Exact.sin(an); w.shards.push({ by: f.i, x: f.x + f.face * (f.air ? c * .5 : .8 + c * .1), y: f.y + (f.air ? 1.1 + s * .5 : 1.3 + s * .3 + (k / (A.n - 1) - .5) * 1.1), vx: f.face * c * A.v, vy: s * A.v, t: 0, air: f.air, n: k, dmg: A.dmg }); }
      emit(w, 'shards', { i: f.i, x: f.x + f.face * .8, y: f.y + 1.3, air: f.air });
    }
  } else if (id === 'prison') {
    if (t === a.mark) { const q = { by: f.i, x: clamp(foe.x + clamp(foe.vx * 8, -.6, .6), f.x - a.far, f.x + a.far), t: 0, up: 0 }; q.x = footing(w, q.x, .4); w.prisons.push(q); emit(w, 'cold', { i: f.i, x: q.x }); }
    const q = w.prisons.find(q => q.by === f.i && !q.up); if (q && t > a.mark && t < a.lock) q.x = footing(w, q.x + clamp(foe.x - q.x, -a.v, a.v), .4);
    if (q && t === a.at) encase(w, f, foe, q, a);
  } else if (id === 'icequake' && t === a.at) quake(w, f, foe, a);
  else if (id === 'chomper') { if (t === a.at) plant(w, f, foe, a); }
  else if (id === 'swing') { runSwing(w, f, foe, a); if (f.state !== 'ability') return; }
  else if (id === 'vine') { runVine(w, f, foe, a); if (w.vines.some(v => v.by === f.i && v.ph < 3)) total = 999; }
  else if (id === 'flower' && t === a.at) { for (const q of w.flowers) if (q.by === f.i) q.t = Math.max(q.t, a.open + a.time); w.flowers.push({ by: f.i, x: footing(w, foe.x + clamp(foe.vx * 10, -.6, .6), 1), t: 0, lit: 0 }); emit(w, 'sprout', { i: f.i, x: w.flowers.at(-1).x, from: f.x + f.face * .5 }); }
  else if (f.id === 'magma') { magma.use(w, f, foe, a, id); if (f.state !== 'ability') return; } else if (f.id === 'sand') { sand.use(w, f, foe, a, id); if (f.state !== 'ability') return; }
  else if (f.id === 'lightning') { lightning.use(w, f, foe, a, id); if (f.state !== 'ability') return; } else if (f.id === 'metal') { metal.use(w, f, foe, a, id, inp); if (f.state !== 'ability') return; } else if (f.id === 'robot') { robot.use(w, f, foe, a, id); total = robot.total(w, f, a, id); } else if (f.id === 'shadow') { shadow.use(w, f, foe, a, id); if (f.state !== 'ability') return; total = shadow.total(f, a, id); }
  else if (f.id === 'magnet') { polar.use(w, f, foe, a, id); if (f.state !== 'ability') return; total = polar.total(f, ABILITIES[f.ab], f.ab); } else if (f.id === 'poison') { venom.use(w, f, foe, a, id); if (f.state !== 'ability') return; total = venom.total(f, a, id); } else if (f.id === 'mirror') { mirror.use(w, f, foe, a, id); if (f.state !== 'ability') return; total = mirror.total(f, a, id); }
  if (id === 'tunnel' && w.moles.some(m => m.by === f.i && m.ph < 3)) total = 999;
  if (f.t >= total && f.state === 'ability') { set(f, 'idle'); f.ab = null; }
}
function erupt(w, f, foe, h, a) {
  h.up = 1; emit(w, 'erupt', { x: h.x, i: f.i });
  if (Math.abs(foe.x - h.x) < h.r + .14 && foe.y < 4 && foe.y > -.5) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'mountain', step: -1, knock: .5, up: .215, hard: true, spin: true, juggle: true, away: foe.x >= h.x ? 1 : -1 });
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
  if (b.hit && b.tick <= 0) { b.tick = a.every; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'beam', step: -1, stun: a.stun, push: a.push, chip: a.chip, guard: a.guard, small: true }); }
}
function runWhip(w, f, foe, a) {
  const t = f.t; if (t === a.lash) { w.whips.push({ by: f.i, t: 0, hit: false }); emit(w, 'lash', { i: f.i, x: f.x, y: f.y + 1.3 }); }
  const l = w.whips.find(l => l.by === f.i); if (!l) return;
  if (!l.hit && t >= a.at && t < a.at + 6 && (foe.x - f.x) * f.face > -.2 && gap(f, foe) <= a.reach && Math.abs(foe.y - f.y) < 1.6) {
    const res = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'whip', step: -1, stun: a.stun, push: 0, chip: a.chip, guard: a.guard });
    if (res === 'hit' && !armored(foe) && foe.hp > 0) { l.hit = true; l.from = [foe.x, foe.y]; l.at = t; set(foe, 'hit'); foe.stun = a.stun; foe.hitStep = -1; foe.vx = foe.vy = 0; foe.inv = 0; foe.spin = false; foe.tow = true; } else if (res === 'blocked' || res === 'hit') l.at = -99;
    if (l.at === -99) w.whips = w.whips.filter(q => q !== l);
  }
  if (l.hit && foe.state === 'hit' && t - l.at <= a.pull) { const k = clamp((t - l.at) / a.pull, 0, 1), e = k * k * (3 - 2 * k), to = clamp(f.x + f.face * CLOSE, .2 - EDGE, EDGE - .2); foe.x = l.from[0] + (to - l.from[0]) * e; foe.y = l.from[1] * (1 - e) + a.lift * Exact.sin(k * Math.PI) * (k < 1); foe.vy = 0; if (k === 1) foe.tow = false, emit(w, 'yank', { i: foe.i, x: foe.x }); }
}
function runWater(w) {
  const B = ABILITIES.bubble, busy = (i, id) => w.f[i].state === 'ability' && w.f[i].ab === id;
  w.beams = w.beams.filter(b => busy(b.by, 'beam')); w.whips = w.whips.filter(l => busy(l.by, 'whip') && ++l.t < 60);
  w.bubbles = w.bubbles.filter(b => {
    const by = w.f[b.by], foe = other(w, by), gone = () => { emit(w, 'pop', { x: b.x, y: b.y, small: true }); return false; }; b.t++; b.x += b.dir * B.v; b.y += .006 * Exact.sin(b.t * .12);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return gone();
    const rock = w.rocks.find(r => r.by !== b.by && !r.held && Math.abs(r.x - b.x) < r.r + B.r && Math.abs(r.y - b.y) < r.r + B.r); if (rock || b.t > B.life || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9)) return gone();
    if (Math.abs(b.x - foe.x) < .72 && Math.abs(foe.y + 1 - b.y) < 1.25 && can(foe, 'bubble') && foe.state !== 'bubble') {
      if (foe.state === 'guard' || armored(foe)) { strike(w, by, foe, { dmg: B.dmg, kind: 'ability', ability: 'bubble', step: -1, stun: 20, chip: B.chip, guard: B.guard, away: b.dir }); return gone(); }
      if (!foe.chain) by.combo = 0; foe.chain++; foe.m1 = 0; by.combo++; foe.hitN++; foe.lastHit = w.frame; emit(w, 'hit', { x: foe.x, y: foe.y + 1.2, dmg: B.dmg, i: foe.i, by: by.i, kind: 'ability', ability: 'bubble', step: -1, small: true, combo: by.combo });
      if (!hurt(w, foe, by, B.dmg)) { foe.link = foe.hitStep = -1; foe.move = foe.ab = null; foe.vx = b.dir * .01; foe.vy = 0; foe.y0 = Math.max(0, foe.y); foe.inv = 0; set(foe, 'bubble'); emit(w, 'trap', { i: foe.i, x: foe.x, y: foe.y + 1 }); } return false;
    }
    return true;
  });
  w.pods = w.pods.filter(q => swim(w, q));
}
/** The dolphins: one jump to where the enemy stands, a moment under the floor, and a second jump to the far end. */
function swim(w, q) {
  const A = ABILITIES.dolphins, by = w.f[q.by], foe = other(w, by), J = A.jump; q.t++; q.k++;
  if (q.leg === 1 && !q.lock) { q.mid += clamp(middle(q.dir, foe.x + foe.vx * 8) - q.mid, -.09, .09); if (q.k >= J - A.lock) { q.lock = 1; emit(w, 'under', { x: q.mid, i: q.by }); } } else if (q.lock) q.lock++;
  for (const n of [0, 1, 2]) {
    const k = q.k - n * A.apart; if (k === 1) emit(w, 'breach', { x: q.leg === 1 ? q.from : q.mid, i: q.by, dir: q.dir, n, leg: q.leg }); if (k === Math.round(J * .93)) emit(w, 'splashdown', { x: q.leg === 1 ? q.mid : -q.from, i: q.by, n, hit: q.leg === 1 && q.hold === n }); if (k < 1 || k > J || q.hit || !w.live) continue;
    const [x, y] = crest(q, n, k), caught = q.hold >= 0; if (Math.abs(foe.x - x) >= A.r || foe.y >= y + .6 || foe.y + 1.85 <= y - .2) continue;
    if (q.leg === 1) { const hit = strike(w, by, foe, { dmg: A.dmg, kind: 'ability', ability: 'dolphins', step: -1, knock: .05, up: .1, hard: true, spin: true, breaks: true, away: q.dir }); if (hit === 'miss') continue; q.hit = hit; if (hit === 'hit' && foe.state === 'launch') { q.hold = n; emit(w, 'engulf', { x: foe.x, y: foe.y + 1, i: foe.i }); } }
    else { const hit = strike(w, by, foe, { dmg: A.slam, kind: 'ability', ability: 'dolphins', step: -1, knock: clamp((EDGE - .9 - foe.x * q.dir) / 3.6, .05, 1.05), up: .17, hard: !caught, grab: caught, spin: true, breaks: true, juggle: true, away: q.dir }); if (hit !== 'miss') { q.hit = hit; q.hold = -1; } }
  }
  if (q.hold >= 0 && foe.state !== 'launch') q.hold = -1;
  if (q.hold >= 0) {                               // it takes them along on its nose, and under
    const k = Math.min(q.k - q.hold * A.apart, J), [x, y] = q.leg === 1 ? crest(q, q.hold, k) : [q.mid, -1]; foe.x += (x - foe.x) * .55; foe.y += (Math.max(.05, k < J * .9 ? y - .8 : .05 + .08 * Exact.sin(q.k * .4)) - foe.y) * .55; foe.vx = 0; foe.vy = G; foe.t = 9;
  }
  if (q.leg === 1 && q.k >= J + A.rest) { q.leg = 2; q.k = 0; q.lock = 0; q.hit = ''; }
  return q.leg === 1 || q.k < J + A.apart * 2 + 26;
}
/** Where they dive under, for someone who stands at x. */
const middle = (dir, x) => { const A = ABILITIES.dolphins; return dir * clamp(x * dir, A.start + 1.6 - EDGE, A.turn); };
/** Where dolphin n is, k steps into its jump: out of the floor, up in an arc, and back in. */
export function crest(q, n, k) {
  const A = ABILITIES.dolphins, u = k / A.jump, a = q.leg === 1 ? q.from : q.mid, b = q.leg === 1 ? q.mid : -q.from, v = Math.abs(2 * u - 1), flat = u > 0 && u < 1 ? clamp((Math.abs(b - a) - 3) / 4, 0, 1) : 0;        // a long jump goes up just as steeply as a short one
  return [a + (b - a) * u, (A.high * (n === 1 ? .82 : n ? 1.12 : 1) + .6) * (1 - v * v * (1 - flat + flat * v)) - .6];
}
/** Trapped: he floats up and drifts until the bubble pops. */
function float(w, f) {
  const B = ABILITIES.bubble, k = Math.min(1, f.t / 40); f.vx = clamp(f.vx * .97, -.02, .02); if (Math.abs(f.x + f.vx) > EDGE - .4 && f.x * f.vx > 0) f.vx = 0; f.y = f.y0 + B.rise * k * k * (3 - 2 * k) + .06 * Exact.sin(f.t * .07) * k;
  if (f.t >= B.trap) { const by = other(w, f); emit(w, 'pop', { i: f.i, x: f.x, y: f.y + 1 }); if (!hurt(w, f, by, B.pop, { away: by.x < f.x ? 1 : -1 })) launch(f, by.x < f.x ? 1 : -1, .5, .07); }
}
// ---------- Fire ----------
/** The flamethrower goes on while the button is held. */
function runFlames(w, f, foe, a, inp) {
  if (f.t === a.at) { w.jets.push({ by: f.i, t: 0, len: 0, n: 0, next: 6, hit: false }); emit(w, 'roar', { i: f.i }); }
  const j = w.jets.find(j => j.by === f.i), n = f.r.abilities.indexOf('flames'); if (!j) return;
  j.t++; j.len = Math.min(a.reach, j.len + .42); const q = (foe.x - f.x) * f.face; const L = j.len * 1.16 + .5, u = clamp(q / L, 0, 1), mid = f.y + 1.2 + .34 * u * u, half = .28 + .75 * u;       // the same shape as the flames you see: narrow at his hands, wide and rising at the end
  const was = j.hit; j.hit = q > -.35 && q < L && foe.y < mid + half && foe.y + (foe.state === 'down' ? .7 : 2.1) > mid - half; if (j.hit && !was && j.t > 3) j.next = j.t;
  w.bubbles = w.bubbles.filter(b => b.by === f.i || (b.x - f.x) * f.face < 0 || (b.x - f.x) * f.face > j.len || (emit(w, 'steam', { x: b.x, y: b.y }), false));
  const end = j.t > a.max || j.t > a.min && !inp['a' + (n + 1)];
  if (j.hit && (end || j.t >= j.next)) { j.n++; j.next = j.t + a.every; strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'flames', step: -1, stun: end ? 26 : a.stun, push: end ? a.blow : a.push, chip: a.chip, guard: a.guard, small: true, burn: a.burn }); }
  if (end) { w.jets = w.jets.filter(q => q !== j); f.cds[n] = a.cd; f.t = a.total - a.tail; emit(w, 'gutter', { i: f.i }); }
}
/** He is the flame: a rush along the floor or through the air, right through them, and the floor burns behind him. */
function runBlaze(w, f, foe, a) {
  const t = f.t; if (t === 1) { f.swept = false; emit(w, 'gather', { i: f.i, x: f.x }); }
  if (t === a.at) {
    f.face = foe.x >= f.x ? 1 : -1; f.inv = Math.max(f.inv, 8); f.vy = 0; emit(w, 'blaze', { i: f.i, x: f.x, y: f.y });
    if (over(w, f.x, 0) && f.y < 2.6) { w.fires = w.fires.filter(q => q.by !== f.i || !q.trail); w.fires.push({ by: f.i, trail: true, x: f.x, from: f.x, r: .3, t: 0, tall: a.tall, life: a.life }); }
  }
  f.through = t >= a.at && t <= a.end + 1; if (t < a.at || t > a.end) { if (t > a.end) f.vx *= .82; if (t === a.end + 2) f.face = foe.x >= f.x ? 1 : -1; return; }
  f.vx = f.face * a.v; if (!f.air && !over(w, f.x + f.vx, -.3)) f.vx = 0;
  if (!f.swept && Math.abs(foe.x - f.x) < 1.05 && Math.abs(foe.y - f.y) < 1.3) { const res = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'blaze', step: -1, knock: .15, up: a.up, chip: a.chip, guard: a.guard, burn: a.burn, juggle: true, away: f.face }); if (res !== 'miss') f.swept = res; }
  const q = w.fires.find(q => q.by === f.i && q.trail); if (q && over(w, f.x, 0)) { q.x = (q.from + f.x) / 2; q.r = Math.abs(f.x - q.from) / 2 + .35; }
}
const turned = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** The dragon: it winds up around him, then hunts. Its head bites, and the rest of it is as long as the way it has just flown. */
function fly(w, q) {
  const A = ABILITIES.dragon, by = w.f[q.by], foe = other(w, by); q.t++;
  if (!q.go) {
    const n = A.go - A.at, k = q.t / n, a = 9.42478 * k * (1.35 - .35 * k), r = .55 + .40 * Math.min(1, k * 2.2); if (by.state !== 'ability' || by.ab !== 'dragon') { emit(w, 'poof', { x: q.x, y: q.y, big: true }); return false; }
    q.x = by.x - by.face * Exact.cos(a) * r; q.z = Exact.sin(a) * .85; q.y = by.y + .2 + 1.45 * k * k * (3 - 2 * k);
    if (q.t >= n) { q.go = true; q.t = 0; q.a = -Math.PI / 2; q.w = q.vy = 0; q.s = A.v; emit(w, 'dragon', { i: q.by, x: q.x, y: q.y }); }       // one and a half times around him and it is in front of him: it glides on from there
  } else {
    // a: where it is heading, seen from above (0 = right, a quarter turn = towards the camera). So it turns around in a wide bow and never bumps into floor or sky.
    // It turns like something heavy: the turning itself has to build up. After a bite it sweeps on for a while and only then comes around.
    if (q.rest > 0) q.rest--; const left = A.life - q.t, on = q.rest > 48 && Math.abs(q.x) < RULES.edge - 2.5 || left <= 40 || !w.live, far = Math.abs(foe.x - q.x), right = Exact.cos(q.a) >= 0 ? 1 : -1, off = turned((on ? Exact.atan2(-q.z, right * 3) : Exact.atan2(-q.z * 1.2, foe.x - q.x)) - q.a);
    const want = Math.abs(off) > 2.2 ? (Math.abs(q.w) > .012 ? Math.sign(q.w) : q.z > .6 ? -right : right) * A.turn : clamp(off * .10, -A.turn, A.turn), high = on ? 2.5 : foe.y + 1.05 + clamp((far - 2) * .32, 0, 1.4) + (Math.abs(off) > 1 ? .5 : 0); q.w += (want - q.w) * .12; q.a = turned(q.a + q.w); q.s += (A.v * (!on && far < 2.6 ? 1.18 : 1) - q.s) * .07;
    q.vy += (clamp((clamp(high, .95, 3.6) - q.y) * .045, -.055, .055) - q.vy) * .10; q.x += Exact.cos(q.a) * q.s; q.z += Exact.sin(q.a) * q.s * .62; q.y = Math.max(.62, q.y + q.vy + .026 * Exact.cos(q.t * .10));
    if (!q.rest && Math.abs(q.z) < .9 && Math.abs(foe.x - q.x) < A.head && q.y > foe.y - .4 && q.y < foe.y + 2.5 && left > 18) {
      const res = strike(w, by, foe, { dmg: A.dmg, kind: 'ability', ability: 'dragon', step: -1, knock: .3, up: A.up, chip: A.chip, guard: A.guard, burn: A.burn, spin: true, juggle: true, away: Exact.cos(q.a) >= 0 ? 1 : -1 }); if (res !== 'miss') { q.rest = A.rest; q.bites++; emit(w, 'bite', { x: q.x, y: q.y, i: q.by }); }
    }
    for (let n = 5; n < q.path.length; n += 4) { const [x, y, z] = q.path[n]; if (Math.abs(z) < 1 && Math.abs(x - foe.x) < A.r + .34 && y + A.r > foe.y && y - A.r < foe.y + (foe.state === 'down' ? .8 : 2.1)) { scald(w, by, foe); break; } }
  }
  q.path.unshift([q.x, q.y, q.z]); if (q.path.length > A.long) q.path.length = A.long; return !q.go || q.t < A.life;
}
function runFire(w) {
  const F = ABILITIES.fireball, A = ULTS.sun, poof = b => { emit(w, 'poof', { x: b.x, y: b.y, small: b.air }); return false; }, wet = b => { emit(w, 'steam', { x: b.x, y: b.y }); return false; };
  w.dragons = w.dragons.filter(q => fly(w, q));
  w.jets = w.jets.filter(j => w.f[j.by].state === 'ability' && w.f[j.by].ab === 'flames');
  w.balls = w.balls.filter(b => {
    const by = w.f[b.by], foe = other(w, by), S = b.air ? F.air : F; b.t++; b.x += b.vx; b.y += b.vy;
    const twin = w.balls.find(q => q.by !== b.by && !q.gone && Exact.hypot(q.x - b.x, q.y - b.y) < q.r + b.r + .15); if (b.gone || twin) { if (twin) twin.gone = true; return poof(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && Exact.hypot(r.x - b.x, r.y - b.y) < r.r + b.r) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return poof(b);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return wet(b);
    const bub = w.bubbles.find(q => q.by !== b.by && Exact.hypot(q.x - b.x, q.y - b.y) < .42 + b.r + .1); if (bub) { w.bubbles = w.bubbles.filter(q => q !== bub); return wet(b); }
    if (Math.abs(b.x - foe.x) < .5 + b.r && foe.y < b.y - .5 && foe.y + 2.1 > b.y - b.r && strike(w, by, foe, { dmg: S.dmg, kind: 'ability', ability: 'fireball', step: -1, stun: F.stun, push: F.push, chip: F.chip, guard: F.guard, burn: S.burn, away: Math.sign(b.vx) || by.face }) !== 'miss') return poof(b);
    if (b.y < b.r * .8 && over(w, b.x, 0) && b.vy < 0) return poof(b); return b.t < 120 && b.y > RULES.pit;
  });
  w.suns = w.suns.filter(s => {
    const by = w.f[s.by], foe = other(w, by); s.t++;
    if (!s.go) { if (by.state !== 'ult') { emit(w, 'poof', { x: s.x, y: s.y, big: true }); return false; } const g = Math.min(1, s.t / (A.at - A.grow - 14)); s.R = .12 + (A.R - .12) * g * g * (3 - 2 * g); s.x = by.x; s.y = by.y + 2.05 + s.R; return true; }
    if (!s.down) {
      s.x += s.vx; s.y += s.vy; if (Exact.hypot(foe.x - s.x, foe.y + 1 - s.y) < s.R + .5) scald(w, by, foe); if (s.y > s.R * .5) return true;
      s.down = 1; emit(w, 'sunfall', { x: s.x, i: s.by }); w.stop = Math.max(w.stop, 8); const d = foe.x - s.x;       // get out of the circle, or block and take half
      if (Math.abs(d) < A.r && foe.y < 4 && foe.y > -1) s.hit = strike(w, by, foe, { dmg: A.dmg, kind: 'ability', ability: 'sun', ult: true, step: -1, knock: .22, up: .17, spin: true, breaks: true, chip: A.blocked, guard: 999, burn: A.burn, away: Math.abs(d) > .1 ? Math.sign(d) : by.face });
      return true;
    }
    s.down++; s.R += .012; s.y += (s.R * .42 - s.y) * .06; if (s.down < A.burst) return true;
    emit(w, 'sunburst', { x: s.x, y: s.y, i: s.by }); if (s.hit === 'hit' && foe.state === 'launch') strike(w, by, foe, { dmg: A.spikeDmg, kind: 'ability', ability: 'sun', ult: true, step: -1, knock: 1, up: .15, spin: true, grab: true, burn: A.burn, away: Math.abs(foe.x - s.x) > .1 ? Math.sign(foe.x - s.x) : by.face });
    w.fires.push({ by: s.by, x: s.x, r: A.fire, t: 0, tall: 1.7, life: A.burns }); return false;
  });
  w.fires = w.fires.filter(q => {
    if (w.pool && Math.abs(w.pool.x - q.x) < 2.2 || w.pods.some(v => v.by !== q.by && v.k === 1 && Math.abs((v.leg === 1 ? v.from : v.mid) - q.x) < q.r + 1)) { emit(w, 'steam', { x: q.x, y: .4, big: true }); return false; }
    const by = w.f[q.by], foe = other(w, by), up = Math.min(1, q.t / 14) * Math.min(1, (q.life - q.t) / 40); if (q.t > 3 && foe.y > -.4 && foe.y < q.tall * up * .85 && Math.abs(foe.x - q.x) < q.r + .3) scald(w, by, foe); return ++q.t < q.life;
  });
  for (const f of w.f) { if (f.hot > 0) f.hot--; if (f.fresh > 0) f.fresh--; if (f.burn > 0) { f.burn--; if (w.live && f.hp > 1) { const n = Math.min(f.hp - 1, BURN / 60), by = other(w, f); f.hp -= n; by.dealt += n; charge(w, by, n); } if (f.state === 'bubble' || f.y < -2) douse(w, f); } }
}
// ---------- Air ----------
/** Shots right in front of him go back to where they came from. Returns how many. */
function turnBack(w, f, reach) {
  const mine = o => { const d = (o.x - f.x) * f.face; if (o.by === f.i || o.held || d < -.3 || d > reach || Math.abs(o.y - f.y - 1) > 1.9) return false; o.by = f.i; o.t = 0; back++; return true; }; let back = 0;
  for (const r of w.rocks) if (mine(r)) { r.vx = f.face * Math.max(.16, Math.abs(r.vx)); if (r.air) r.vy = .012; }
  for (const b of [...w.balls, ...w.blades, ...w.shards]) if (mine(b)) { b.vx = f.face * Exact.hypot(b.vx, b.vy); b.vy = 0; } for (const b of w.knuckles) if (b.ph === 0 && b.by !== f.i && (b.x - f.x) * f.face > -.3 && (b.x - f.x) * f.face < reach && Math.abs(b.y - f.y - 1) < 1.9) { b.ph = 2; b.n = 0; b.v = .1; back++; } for (const b of w.saws) if (mine(b)) { b.leg = 0; b.hit = false; b.vx = f.face * ABILITIES.sawblade.v; b.vy = 0; }
  for (const b of w.bubbles) if (mine(b)) b.dir = f.face; for (const b of w.rings) if (mine(b)) { b.vx = f.face * Exact.hypot(b.vx, b.vy); b.vy = 0; b.hit = false; } for (const b of w.bombs) if (mine(b)) { b.vx = f.face * .13; b.vy = .04; }
  for (const b of w.glints) if (mine(b)) { b.leg = b.n = 0; b.vx = f.face * ABILITIES.mirrorshards.v; b.vy *= .3; } for (const b of w.slimes) if (mine(b)) { b.vx = f.face * Math.abs(b.vx); b.vy = .05; }
  return back;
}
/** Everything in front of him is blown away, and shots go back to where they came from. */
function runGust(w, f, foe, a) {
  emit(w, 'gust', { i: f.i, x: f.x, y: f.y }); const q = (foe.x - f.x) * f.face;
  if (q > -.2 && q < a.reach && Math.abs(foe.y - f.y) < 1.7 && strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'gust', step: -1, knock: a.knock, up: a.up, chip: a.chip, guard: a.guard }) === 'blocked') foe.vx = f.face * a.slide;
  const back = turnBack(w, f, a.reach + .7);
  for (const c of w.clouds) if (c.by !== f.i && c.t < c.time && (c.x - f.x) * f.face > -1 && (c.x - f.x) * f.face < a.reach + 2.4) { c.time = c.t; c.wind = f.face; emit(w, 'blown', { x: c.x, dir: f.face }); }       // and so is smoke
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
  if (t === a.hit) { emit(w, 'upper', { i: f.i, x: f.x, y: f.y }); if (gap(f, foe) < a.reach && Math.abs(foe.y - f.y) < 1.4) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'blink', step: -1, knock: .2, up: a.up, juggle: true, chip: a.chip, guard: a.guard }); }
}
function runAir(w) {
  const B = ABILITIES.blade, T = ABILITIES.tornado, fade = b => { emit(w, 'fade', { x: b.x, y: b.y }); return false; }, near = (p, q, r) => Exact.hypot(p.x - q.x, p.y - q.y) < r;
  w.blades = w.blades.filter(b => {
    const by = w.f[b.by], foe = other(w, by), S = b.air ? B.air : B, D = Math.sign(b.vx) || by.face; b.t++; b.x += b.vx; b.y += b.vy; if (b.gone) return fade(b);
    const twin = w.blades.find(q => q.by !== b.by && !q.gone && near(q, b, .8)) || w.balls.find(q => q.by !== b.by && !q.gone && near(q, b, .8)); if (twin) { twin.gone = true; return fade(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && near(r, b, r.r + .3)) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return fade(b);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .8) return fade(b);
    w.bubbles = w.bubbles.filter(q => q.by === b.by || !near(q, b, .95) || (emit(w, 'pop', { x: q.x, y: q.y, small: true }), false));       // it cuts a bubble open and flies on
    if (Math.abs(b.x - foe.x) < .5 + b.r && foe.y < b.y - .5 && foe.y + 2.1 > b.y - b.r && strike(w, by, foe, { dmg: S.dmg, kind: 'ability', ability: 'blade', step: -1, stun: B.stun, push: B.push, chip: B.chip, guard: B.guard, away: D }) !== 'miss') return fade(b);
    if (b.y < .25 && over(w, b.x, 0) && b.vy < 0) return fade(b); return b.t < 90 && b.y > RULES.pit;
  });
  w.twisters = w.twisters.filter(q => {
    const by = w.f[q.by], foe = other(w, by); q.t++; if (!q.up) return by.state === 'ability' && by.ab === 'tornado' || (emit(w, 'unmark', { x: q.x }), false);
    q.up++; const end = T.life - 34; if (!w.live && !q.hold) q.up = Math.max(q.up, end); q.k = Math.min(1, q.up / 32) * clamp((T.life - q.up) / 34, 0, 1);
    const throws = { kind: 'ability', ability: 'tornado', step: -1, spin: true, grab: true };
    if (q.hold && foe.state !== 'launch') { q.hold = 0; q.done = true; q.up = Math.max(q.up, end); }
    if (q.hold) {                                  // round and round, higher and higher, then out
      const h = q.hold++ / T.hold, a = q.hold * .21; q.up = Math.min(q.up, end - 1); foe.x += (q.x + Exact.sin(a) * (.35 + .5 * h) - foe.x) * .5; foe.y += (.35 + 2.7 * h - foe.y) * .25; foe.vx = 0; foe.vy = G;
      if (q.hold > T.hold) { q.hold = 0; q.done = true; q.up = end; strike(w, by, foe, { ...throws, dmg: T.fling, knock: 1.6, up: .12, away: q.x > 3 ? -1 : q.x < -3 ? 1 : by.x <= foe.x ? 1 : -1 }); emit(w, 'flung', { x: foe.x, y: foe.y + 1 }); }
      else if (q.hold % 17 === 0) strike(w, by, foe, { ...throws, dmg: T.spin, knock: .01, up: .01, small: true });
      return true;
    }
    if (q.up > 26) q.x = footing(w, q.x + clamp(foe.x - q.x, -T.v, T.v), .5);
    if (!q.done && q.k > .6 && w.live && !['held', 'ult', 'ko', 'bubble'].includes(foe.state)) {
      const d = foe.x - q.x, k = Math.abs(d); if (k < T.r && foe.y < 4 && foe.y > -.6) { if (strike(w, by, foe, { ...throws, grab: false, hard: true, breaks: true, dmg: T.dmg, knock: .01, up: .06 }) === 'hit') { if (foe.state === 'launch') q.hold = 1; else { q.done = true; q.up = Math.max(q.up, end); } } }
      else if (k < T.grasp && over(w, foe.x) && foe.y > -.1) foe.x -= Math.sign(d) * T.pull * (1 - k / T.grasp);
    }
    return q.up < T.life;
  });
}
// ---------- Ice ----------
/** The block of ice shoots up. Whoever stands in it is stuck, and so is someone who hangs low in the air after an uppercut. */
function encase(w, f, foe, q, a) {
  q.up = 1; const near = Math.abs(foe.x - q.x) < a.r && foe.y > -.4 && foe.y < (foe.juggle ? 3 : a.high) && can(foe, 'prison') && foe.state !== 'frozen';
  if (near && foe.state !== 'guard' && !armored(foe)) {
    if (!foe.chain) f.combo = 0; foe.chain++; foe.m1 = 0; f.combo++; foe.hitN++; foe.lastHit = w.frame; emit(w, 'hit', { x: foe.x, y: foe.y + 1.2, dmg: a.dmg, i: foe.i, by: f.i, kind: 'ability', ability: 'prison', step: -1, small: true, combo: f.combo }); q.got = true;
    if (!hurt(w, foe, f, a.dmg)) freeze(w, foe, a.hold); return;
  }
  if (near) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'prison', step: -1, stun: 20, chip: a.chip, guard: a.guard, chill: a.chill }); emit(w, 'bloom', { i: f.i, x: q.x });
}
/** Stuck in a block of ice for n steps. */
function freeze(w, d, n) {
  douse(w, d); d.link = d.hitStep = -1; d.move = d.ab = null; d.vx = 0; d.vy = Math.min(d.vy, 0); d.inv = 0; d.spin = false; d.hold = n; d.thaw = d.cracks = 0; d.buf = {}; set(d, 'frozen'); emit(w, 'frozen', { i: d.i, x: d.x, y: d.y });
}
/** Every button they press gets them out a little sooner. When the ice gives way, it bursts. */
function frozen(w, f) {
  const P = ABILITIES.prison; f.vx *= .8; f.juggle = false; if (!w.live) { set(f, 'idle'); return; } if (BUTTONS.some(b => f.buf[b] > 0)) { f.buf = {}; f.thaw += P.mash; } if (f.t + f.thaw < f.hold) return;
  const by = other(w, f); emit(w, 'shatter', { i: f.i, x: f.x, y: f.y, by: by.i, melted: true }); f.hitN++; if (hurt(w, f, by, P.burst, { away: by.x < f.x ? 1 : -1 })) return; f.stun = 20; set(f, 'hit'); f.hitStep = -1; chill(w, f, P.chill);
}
/** Both fists into the ground. Whoever stands close is thrown, and rings of giant spikes burst up around him, one after the other, each taller than the last. */
function quake(w, f, foe, a) {
  emit(w, 'icequake', { i: f.i, x: f.x }); w.stop = Math.max(w.stop, 8);
  const c = { by: f.i, x: f.x, t: 0, hit: false, list: a.spikes.flatMap(([d, h, at], n) => [-1, 1].map(side => ({ x: f.x + side * d, side, n, h, at, t: -1, k: 0 }))) }; w.crowns.push(c);
  if (gap(f, foe) < a.near && foe.y < a.clear && foe.y > -.3) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'icequake', step: -1, knock: .45, up: .13, chip: a.chip, guard: a.guard, chill: a.chill, away: foe.x >= f.x ? 1 : -1 });
}
function runIce(w) {
  const S = ABILITIES.shards, Q = ABILITIES.icequake, near = (p, q, r) => Exact.hypot(p.x - q.x, p.y - q.y) < r, chip = b => { emit(w, 'chip', { x: b.x, y: b.y, vx: b.vx }); return false; };
  w.shards = w.shards.filter(b => {
    const by = w.f[b.by], foe = other(w, by); b.t++; if (b.air) b.vy -= .0012; b.x += b.vx; b.y += b.vy; if (b.gone) return chip(b);
    const ball = w.balls.find(q => q.by !== b.by && !q.gone && near(q, b, q.r + .3)); if (ball) { ball.gone = true; emit(w, 'steam', { x: b.x, y: b.y }); return false; }
    const twin = w.shards.find(q => q.by !== b.by && !q.gone && near(q, b, .3)) || w.blades.find(q => q.by !== b.by && !q.gone && near(q, b, .6)); if (twin) { twin.gone = true; return chip(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && near(r, b, r.r + .2)) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return chip(b);
    if (w.jets.some(j => { const o = w.f[j.by], d = (b.x - o.x) * o.face; return j.by !== b.by && d > 0 && d < j.len && Math.abs(b.y - o.y - 1.2) < .9; })) { emit(w, 'steam', { x: b.x, y: b.y }); return false; }
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .7) return chip(b);
    w.bubbles = w.bubbles.filter(q => q.by === b.by || !near(q, b, .6) || (emit(w, 'pop', { x: q.x, y: q.y, small: true }), false));
    if (Math.abs(b.x - foe.x) < .46 + S.r && foe.y < b.y - .15 && foe.y + 2.1 > b.y && strike(w, by, foe, { dmg: b.dmg, kind: 'ability', ability: 'shards', step: -1, stun: S.stun, push: S.push, chip: S.chip, guard: S.guard, small: true, chill: S.chill, away: Math.sign(b.vx) || by.face }) !== 'miss') return chip(b);
    if (b.y < .08 && b.y > -.4 && b.vy < 0 && over(w, b.x, 0)) return chip(b); return b.t < 90 && b.y > RULES.pit;
  });
  w.prisons = w.prisons.filter(q => { const f = w.f[q.by]; q.t++; if (!q.up) return f.state === 'ability' && f.ab === 'prison' || (emit(w, 'unmark', { x: q.x }), false); return ++q.up < 40; });
  for (const f of w.f) { if (f.chill > 0) f.chill--; if (f.cold > 0) f.cold--; }
  // the spikes around him: they catch whoever the slam threw, and at the end they break
  w.crowns = w.crowns.filter(c => {
    const by = w.f[c.by], foe = other(w, by); c.t++;
    for (const s of c.list) {
      if (c.t < s.at || s.t > Q.stay) continue; const on = over(w, s.x, -.1); if (!s.t++ && on) emit(w, 'thorn', { x: s.x, h: s.h, n: s.n + 4, big: true });
      s.k = !on ? 0 : s.t < 6 ? 1 - Exact.sq(1 - s.t / 6) : 1; if (s.t > Q.stay) { s.k = 0; if (on) emit(w, 'thornbreak', { x: s.x, h: s.h }); }
      if (!c.hit && s.k && s.t < 18 && Math.abs(s.x - foe.x) < .85 && foe.y < s.h * s.k * .8 + .3 && foe.y > -.3)
        c.hit = strike(w, by, foe, { dmg: Q.spikeDmg, kind: 'ability', ability: 'icequake', step: -1, knock: .55, up: .15 + s.h * .012, juggle: true, chip: Q.chip, guard: Q.guard, chill: Q.chill, away: s.side, grab: foe.state === 'launch' && !foe.safe }) !== 'miss';
    }
    return c.list.some(s => s.t <= Q.stay);
  });
  const s = w.storm; if (!s) return; const u = ULTS.blizzard, by = w.f[s.by], foe = other(w, by); s.t++; if (!w.live && s.t < u.time) s.t = u.time;
  if (s.t < u.time) { if (s.t > 24) nip(w, by, foe, u.nip, u.every, u.chill); } else if (s.t > u.time + 70) w.storm = null;
}
/** The blizzard: he calls it down, and it buries the whole map. It rages on by itself, wherever they go. */
function runBlizzard(w, f) {
  const u = ULTS.blizzard, t = f.t; f.vx = f.vy = 0; f.y = Math.max(0, f.y - .12); f.x = footing(w, f.x, .3);
  if (t === u.open) { w.storm = { by: f.i, t: 0 }; emit(w, 'blizzard', { i: f.i, x: f.x }); }
  if (t === u.open + 12) f.inv = 0; if (t >= u.total) set(f, 'idle');
}
// ---------- Smoke ----------
/** He is smoke: along the floor right through them and out on the other side, or down out of the air. */
function runVapor(w, f, foe, a) {
  const t = f.t, K = { kind: 'ability', ability: 'vapor', step: -1, chip: a.chip, guard: a.guard, choke: a.choke }; if (t === 1) { f.path = null; f.swept = false; }
  if (f.air) {
    const A = a.air; f.vx = 0;
    if (t === A.at) { const to = footing(w, foe.x + foe.vx * 8, .4), n = Math.max(5, Math.ceil(Exact.hypot(to - f.x, f.y) / A.v)); f.path = { x: f.x, y: f.y, to, n, end: 999 }; f.gone = true; f.face = to >= f.x ? 1 : -1; emit(w, 'vapor', { i: f.i, x: f.x, y: f.y, air: true }); }
    const p = f.path; if (!p) return; const k = Math.min(1, (t - A.at) / p.n), up = { ...K, dmg: A.dmg, knock: A.knock, up: A.up, juggle: true, away: f.face }; f.inv = Math.max(f.inv, 3); f.vy = 0; f.x = p.x + (p.to - p.x) * k; f.y = p.y * (1 - k);
    if (!f.swept && Math.abs(foe.x - f.x) < .8 && Math.abs(foe.y - f.y) < 1.2) f.swept = strike(w, f, foe, up) !== 'miss';
    if (k >= 1) { touch(w, f); f.air = f.gone = false; p.end = t + A.rest; emit(w, 'smokedive', { i: f.i, x: f.x }); trail(w, f, f.x - 1.1, f.x + 1.1); f.face = foe.x >= f.x ? 1 : -1; if (!f.swept && gap(f, foe) < A.splash && foe.y < 1.3 && foe.y > -.3) strike(w, f, foe, { ...up, away: f.face }); f.swept = true; }
    return;
  }
  if (f.path && f.path.end) return;                // he came down out of the air: only the getting up is left
  if (t === a.go) {
    const s = foe.x >= f.x ? 1 : -1, near = gap(f, foe) < a.far && foe.y > -.5 && foe.y < 2.4, spot = near ? [a.past, -a.past].map(k => foe.x + s * k).find(x => over(w, x, -.3)) : undefined, to = spot ?? footing(w, f.x + s * a.ahead, .4);
    f.path = { x: f.x, mid: spot === undefined ? (f.x + to) / 2 : foe.x, to }; f.gone = f.through = true; f.face = s; emit(w, 'vapor', { i: f.i, x: f.x, y: 0, to });
  }
  const p = f.path; if (!p || t <= a.go) return;
  if (t <= a.end) {
    const k = (t - a.go) / (a.end - a.go), was = f.x; f.x = k < .6 ? p.x + (p.mid - p.x) * k / .6 : p.mid + (p.to - p.mid) * (k - .6) / .4; f.inv = Math.max(f.inv, 3); const lo = Math.min(was, f.x) - .5, hi = Math.max(was, f.x) + .5;
    if (!f.swept && foe.x > lo && foe.x < hi && Math.abs(foe.y - f.y) < 1.5) f.swept = strike(w, f, foe, { ...K, dmg: a.dmg, stun: a.stun, push: .01, away: f.face }) !== 'miss';
  }
  if (t === a.end) { f.gone = f.through = false; f.face = foe.x >= f.x ? 1 : -1; emit(w, 'condense', { i: f.i, x: f.x, y: f.y }); trail(w, f, p.x, p.to); }
}
/** Gone. Then blows from every side, thrown by shapes of smoke; the last one is himself. */
function runPhantom(w, f, foe, a) {
  const t = f.t, first = a.blows[0], last = a.blows[a.blows.length - 1], n = a.blows.indexOf(t), K = { kind: 'ability', ability: 'phantom', step: -1, choke: a.choke }; if (t === 1) f.swept = false;
  if (t === a.vanish) { f.gone = f.through = true; emit(w, 'vanish', { i: f.i, x: f.x, y: f.y }); }
  if (f.gone) f.inv = Math.max(f.inv, 3);
  const side = (k, far) => { const x = foe.x + k * far; return over(w, x, -.2) ? k : -k; }, shape = (k, y, m) => { const x = foe.x + k * (m === 2 ? .75 : 1.12); f.x = footing(w, x, .2); f.face = -k; w.phantoms.push({ by: f.i, n: m, x, y, face: -k, t: 0 }); emit(w, 'shape', { x, y, n: m }); };
  if (t === first - a.lock) { if (Math.abs(foe.x - f.x) > a.far) f.x += (foe.x > f.x ? 1 : -1) * 4; else { f.flank = side(-foe.face, 1.3); shape(f.flank, Math.max(0, foe.y), 0); } }        // from behind
  if (t === first) {
    const near = w.phantoms.some(p => p.by === f.i && p.n === 0) && Math.abs(foe.x - f.x) < a.reach && Math.abs(foe.y - w.phantoms.find(p => p.by === f.i && p.n === 0).y) < .8;
    if (near) { f.swept = strike(w, f, foe, { ...K, dmg: a.dmg, stun: a.stun, push: .01, chip: a.chip, guard: a.guard, small: true }); if (f.swept === 'hit' && !['hit', 'launch'].includes(foe.state)) f.swept = 'over'; if (f.swept === 'hit' && foe.state === 'launch') { if (over(w, foe.x)) { set(foe, 'hit'); foe.stun = a.stun; foe.inv = 0; } else f.swept = 'over'; } }
  }
  if (t === first + 4 && f.swept !== 'hit') { f.gone = f.through = false; f.y = 0; f.x = footing(w, f.x, .2); f.face = foe.x >= f.x ? 1 : -1; emit(w, 'condense', { i: f.i, x: f.x, y: 0 }); return; }
  if (f.swept !== 'hit' || t <= first || t > last) return;
  if (foe.state !== 'hit') { f.swept = 'over'; if (f.gone) { f.gone = f.through = false; f.x = footing(w, f.x, .2); f.t = first + 4; emit(w, 'condense', { i: f.i, x: f.x, y: 0 }); } return; }
  foe.stun = Math.max(foe.stun, foe.t + 12); foe.vx = foe.vy = 0; foe.y = Math.max(0, foe.y - .12); foe.x = footing(w, foe.x, .5); f.y = 0;
  a.blows.forEach((at, m) => { if (m && m < a.blows.length - 1 && t === at - 8) shape(side(m % 2 ? -f.flank : f.flank, 1.2), m === 2 ? .95 : 0, m); });
  if (n > 0 && t < last) { w.stop = 0; strike(w, f, foe, { ...K, dmg: a.dmg, stun: a.stun, push: .01, grab: true, small: true, away: f.face }); w.stop = 2; }
  if (t === last - a.back) { const k = side(-f.flank, 1.2); f.x = footing(w, foe.x + k * 1.2, .2); f.face = -k; f.gone = f.through = false; emit(w, 'condense', { i: f.i, x: f.x, y: 0, last: true }); }
  if (t === last) { strike(w, f, foe, { ...K, dmg: a.last, knock: 1.25, up: .135, grab: true, away: f.face }); w.stop = Math.max(w.stop, 12); emit(w, 'lastblow', { i: f.i, x: foe.x, y: foe.y + 1.1 }); f.inv = Math.max(f.inv, 8); }
}
/** The giant does what he does: a left, a right, both fists. It glides along behind the stage to where they stand. */
function runTitan(w, f) {
  const u = ULTS.titan, t = f.t, foe = other(w, f); f.vx = f.vy = 0; f.y = Math.max(0, f.y - .12); f.x = footing(w, f.x, .3);
  if (t === u.rise) { w.titan = { by: f.i, x: f.x - f.face * .8, face: f.face, t: 0, n: -1, to: 0, r: 0, at: 0, out: 0 }; emit(w, 'giant', { i: f.i, x: f.x }); }
  const g = w.titan; if (g && g.by === f.i && !g.out) {
    u.blows.forEach(([at, r, dmg], n) => {
      if (t === at - u.mark) { Object.assign(g, { n, r, at: u.mark, to: clamp(foe.x + foe.vx * 12, 1 - EDGE, EDGE - 1) }); emit(w, 'giantmark', { x: g.to, n }); }
      if (t !== at) return; const end = n === u.blows.length - 1; emit(w, 'giantslam', { i: f.i, x: g.to, n, r, last: end });
      if (Math.abs(foe.x - g.to) < r + .12 && foe.y < u.high && foe.y > -.5) strike(w, f, foe, { dmg, kind: 'ability', ability: 'titan', ult: true, step: -1, stun: u.stun, push: .01, ...(end ? { knock: 1.2, up: .16, spin: true } : {}), breaks: true, chip: u.blocked, guard: 50, choke: u.choke, away: end ? foe.x >= g.to ? 1 : -1 : g.face });
      w.stop = Math.max(w.stop, end ? 14 : 7); if (end) { g.out = 1; w.clouds.push({ by: f.i, x: g.to, r: u.cloud, t: 0, time: ABILITIES.bomb.cloud.time }); }
    });
    if (g.at > 0) g.at--; const goal = (g.n < 0 ? clamp(foe.x, f.x - 3, f.x + 3) : g.to) - g.face * u.reach; g.x += (goal - g.x) * (g.n < 0 ? .03 : .16);
  }
  if (t === u.land + 12) f.inv = 0; if (t >= u.total) set(f, 'idle');
}
/** The bomb goes off: a bang, and a cloud that hangs there. */
function smokeOut(w, b) {
  const a = ABILITIES.bomb, by = w.f[b.by], foe = other(w, by); emit(w, 'smokeout', { i: b.by, x: b.x, y: b.y });
  if (Math.abs(foe.x - b.x) < a.near && Math.abs(foe.y + 1 - b.y) < 1.9) strike(w, by, foe, { dmg: a.dmg, kind: 'ability', ability: 'bomb', step: -1, stun: a.stun, push: a.push, chip: a.chip, guard: a.guard, choke: a.choke, away: foe.x >= b.x ? 1 : -1 });
  if (over(w, b.x, .3)) { for (const c of w.clouds) if (c.by === b.by && !c.trail) c.time = Math.min(c.time, c.t + 10); w.clouds.push({ by: b.by, x: b.x, r: a.cloud.r, t: 0, time: a.cloud.time }); } return false;
}
function runSmoke(w) {
  const R = ABILITIES.rings, B = ABILITIES.bomb, near = (p, q, r) => Exact.hypot(p.x - q.x, p.y - q.y) < r, thin = b => { emit(w, 'thin', { x: b.x, y: b.y, r: b.r }); return false; };
  w.rings = w.rings.filter(b => {
    const by = w.f[b.by], foe = other(w, by); b.t++; b.x += b.vx; b.y += b.vy; b.r = Math.min(R.most, R.r + R.swell * b.t); if (b.gone) return thin(b);
    const twin = [...w.balls, ...w.blades, ...w.shards, ...w.rings].find(q => q.by !== b.by && !q.gone && near(q, b, .35 + b.r * .7)); if (twin) { twin.gone = true; return thin(b); }
    if (w.rocks.some(r => r.by !== b.by && !r.held && near(r, b, r.r + .3)) || w.hills.some(h => h.up && h.h > 1.2 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return thin(b);
    if (w.jets.some(j => { const o = w.f[j.by], d = (b.x - o.x) * o.face; return j.by !== b.by && d > 0 && d < j.len && Math.abs(b.y - o.y - 1.2) < .9; })) return thin(b);
    const l = w.beams.find(l => l.by !== b.by); if (l && (b.x - l.x) * l.dir > 0 && (b.x - l.x) * l.dir < l.len && Math.abs(l.y + l.slope * (b.x - l.x) * l.dir - b.y) < .7) return thin(b);
    w.bubbles = w.bubbles.filter(q => q.by === b.by || !near(q, b, .5 + b.r * .6) || (emit(w, 'pop', { x: q.x, y: q.y, small: true }), false));
    if (!b.hit && Math.abs(b.x - foe.x) < .58 && foe.y < b.y + b.r * .7 && foe.y + 2.05 > b.y - b.r * .7) b.hit = strike(w, by, foe, { dmg: R.dmg, kind: 'ability', ability: 'rings', step: -1, stun: R.stun, push: R.push, chip: R.chip, guard: R.guard, small: true, choke: R.choke, away: Math.sign(b.vx) || by.face }) !== 'miss';
    const back = (b.x - foe.x) * Math.sign(b.vx); if (back > .3 && back < Math.min(CHOKE.behind, b.t * Math.abs(b.vx)) && Math.abs(foe.y + 1.1 - b.y + b.vy * b.t * .3) < 1.2) fumes(w, foe, by);       // the smoke behind the ring
    if (b.air && b.y < .25 && b.y > -.4 && over(w, b.x, 0)) return thin(b); return b.t < 74 && b.y > RULES.pit || (b.y > RULES.pit && thin(b));
  });
  w.bombs = w.bombs.filter(b => {
    const by = w.f[b.by], foe = other(w, by); b.t++; if (!b.air) b.vy -= B.drop; b.x += b.vx; b.y += b.vy;
    if (Math.abs(b.x - foe.x) < .6 && foe.y < b.y + .25 && foe.y + 2.1 > b.y && can(foe, 'bomb')) return smokeOut(w, b);
    if (w.rocks.some(r => r.by !== b.by && !r.held && near(r, b, r.r + .25)) || w.hills.some(h => h.up && h.h > 1 && Math.abs(h.x - b.x) < .9 && b.y < h.h)) return smokeOut(w, b);
    if (b.vy < 0 && b.y < .2 && b.y > -.4 && over(w, b.x, 0)) { if (b.n || b.air) { b.y = .2; return smokeOut(w, b); } b.n = 1; b.y = .2; b.vy = B.hop; b.vx *= .75; emit(w, 'hop', { x: b.x, y: b.y }); }
    return b.t < 240 && b.y > RULES.pit;
  });
  w.clouds = w.clouds.filter(c => {
    const by = w.f[c.by], foe = other(w, by); c.t++; if (!w.live) c.time = Math.min(c.time, c.t);
    if (c.t < c.time && c.t > 8 && w.live && Math.abs(foe.x - c.x) < c.r * .92 && foe.y < 2.3 && foe.y > -.3 && foe.hp > 0) fumes(w, foe, by);
    return c.t < c.time + 50;
  });
  w.phantoms = w.phantoms.filter(p => ++p.t < 26);
  const g = w.titan; if (g) { g.t++; if (g.out ? ++g.out > ULTS.titan.fade : w.f[g.by].state !== 'ult') { if (g.out) w.titan = null; else g.out = 1; } }
  for (const f of w.f) { if (f.choke > 0) f.choke--; if (f.fume > 0) f.fume--; if (f.murk > 0) f.murk--; f.veil = w.clouds.some(c => c.by === f.i && !c.trail && c.t > 10 && c.t < c.time && Math.abs(f.x - c.x) < c.r * .9 && f.y < 2.2 && f.y > -.3); }
}
// ---------- Nature ----------
/** A hit that takes health and nothing else: they stay the way they are. Returns true if that was the last of it. */
function nick(w, by, d, n, ability) {
  if (!d.chain) by.combo = 0; d.chain += CHAIN.small; d.m1 = 0; by.combo++; d.hitN++; d.lastHit = w.frame; emit(w, 'hit', { x: d.x, y: d.y + 1.2, dmg: n, i: d.i, by: by.i, kind: 'ability', ability, step: -1, small: true, combo: by.combo }); return hurt(w, d, by, n);
}
/** The flytrap. One at a time: the old one withers when he plants a new one. */
function plant(w, f, foe, a) {
  for (const p of w.plants) if (p.by === f.i) p.t = Math.max(p.t, a.life - 20);
  const p = { by: f.i, x: footing(w, f.x + f.face * clamp(gap(f, foe) * a.share, a.near, a.far), .6), face: f.face, t: 0, n: 0, wait: 0, lunge: 0, hp: a.tough, hurt: -1 }; w.plants.push(p); emit(w, 'planted', { i: f.i, x: p.x });
}
function growPlant(w, p) {
  const A = ABILITIES.chomper, by = w.f[p.by], foe = other(w, by), dx = foe.x - p.x, fresh = p.t < A.grow, old = p.t > A.life - 20; p.t++; if (!w.live) p.t = Math.max(p.t, A.life - 20); if (p.wait > 0) p.wait--;
  if (!p.lunge) { if (Math.abs(dx) > .2) p.face = dx > 0 ? 1 : -1; if (!fresh && !old && !p.wait && p.n < A.bites && Math.abs(dx) < A.see && foe.y < A.high && foe.y > -.4 && !['ko', 'held', 'ult', 'bubble', 'frozen'].includes(foe.state) && !foe.gone) { p.lunge = 1; emit(w, 'gape', { x: p.x, i: p.by }); } }
  else if (++p.lunge === A.wind) {
    p.n++; p.wait = A.rest; const q = dx * p.face, near = q > -.7 && q < A.reach && foe.y < A.high && foe.y > -.4; p.far = near ? clamp(q, .5, A.reach) : 1.7; p.high = near ? clamp(foe.y + 1.1, .7, 2.6) : 1.1;
    emit(w, 'snap', { x: p.x + p.face * p.far, y: p.high, i: p.by }); if (near) strike(w, by, foe, { dmg: A.dmg, kind: 'ability', ability: 'chomper', step: -1, stun: A.stun, push: A.push, chip: A.chip, guard: A.guard, away: p.face });
  } else if (p.lunge > A.wind + 20) { p.lunge = 0; if (p.n >= A.bites) p.t = Math.max(p.t, A.life - 20); }
  // what breaks it: two punches, a shot, or anything that burns
  if (!fresh && !old) {
    let ouch = 0; const m = foe.move, key = w.frame - foe.t; if (foe.state === 'attack' && m && foe.t >= m.startup && foe.t < m.startup + m.active && foe.y < 1.9 && (p.x - foe.x) * foe.face > -.3 && Math.abs(dx) < m.reach + .2 && p.hurt !== key) { p.hurt = key; ouch = 1; }
    for (const o of [...w.balls, ...w.blades, ...w.shards, ...w.rocks]) if (o.by !== p.by && !o.held && !o.gone && Math.abs(o.x - p.x) < .7 && o.y < 2.2 && o.y > -.2) { o.gone = true; ouch = o.dmg ? 1 : 2; }
    if (w.jets.some(j => { const q = (p.x - w.f[j.by].x) * w.f[j.by].face; return j.by !== p.by && q > 0 && q < j.len; }) || w.fires.some(q => q.by !== p.by && Math.abs(q.x - p.x) < q.r) || w.lavas.some(q => q.by !== p.by && Math.abs(q.x - p.x) < q.r)) { if (p.t % 12 === 0) ouch = 1; }
    if (ouch) { p.hp -= ouch; emit(w, p.hp > 0 ? 'plantHurt' : 'plantDead', { x: p.x, y: 1.1, i: p.by }); if (p.hp <= 0) return false; }
  }
  return p.t < A.life;
}
/** He hangs on a vine and swings: a real pendulum. The lowest point of it is where they are. */
function runSwing(w, f, foe, a) {
  const t = f.t; if (t === 1) { f.path = null; f.swept = false; } f.vx = 0;
  if (t === a.go) {
    const dir = foe.x >= f.x ? 1 : -1, room = EDGE - .7 - f.x * dir, D = Math.max(a.least, Math.min(clamp(gap(f, foe) / .6, 4.4, a.most), room)), full = Exact.sin(a.a1) + Exact.sin(a.a2), R = Math.max(a.R, D / full); let k = D / (R * full); k *= D / (R * (Exact.sin(a.a1 * k) + Exact.sin(a.a2 * k)));
    const low = clamp(foe.y, .05, 2.6), x = f.x + dir * R * Exact.sin(a.a1 * k); f.path = { x, y: low + R, from: f.y, dir, R, k }; f.face = dir; w.swings = w.swings.filter(s => s.by !== f.i); w.swings.push({ by: f.i, x, y: low + R, dir, a: -a.a1 * k, v: 0, R, t: 0, free: 0 }); emit(w, 'vinedrop', { i: f.i, x: f.x, y: f.y + 2.2 });
  }
  const p = f.path; if (!p) return; const n = t - a.go, u = clamp(n / a.swing, 0, 1), th = p.a = p.k * (-a.a1 + (a.a1 + a.a2) * (.32 * u + .68 * u * u * (3 - 2 * u))), h = Math.min(1, n / 7), s = w.swings.find(s => s.by === f.i && !s.free);
  f.x = p.x + p.dir * p.R * Exact.sin(th); f.y = Math.max(.05, p.from + (p.y - p.R * Exact.cos(th) - p.from) * h * h * (3 - 2 * h)); f.vy = 0; f.float = 3; f.face = p.dir; if (s) { s.v = th - s.a; s.a = th; }
  if (!f.swept && n > 5 && (foe.x - f.x) * p.dir > -.5 && (foe.x - f.x) * p.dir < 1.25 && Math.abs(foe.y - f.y) < 1.5) f.swept = strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: 'swing', step: -1, knock: a.knock, up: a.up, juggle: true, chip: a.chip, guard: a.guard, away: p.dir }) !== 'miss';
  if (n < a.swing) return;                         // he lets go, and flies on for as far as there is floor
  const T = (a.hop + Math.sqrt(a.hop * a.hop + 2 * G * f.y)) / G, to = p.dir * Math.min(EDGE - .6, f.x * p.dir + 2.2); set(f, 'idle'); f.ab = null; f.air = false; f.float = 0; f.vy = a.hop; f.vx = clamp((to - f.x) / T, -.09, .09); f.jumps = 1; f.airDash = false; if (s) s.free = 1; emit(w, 'letgo', { i: f.i, x: f.x, y: f.y });
}
/** How high the vine is, s metres along: out of the floor, in an arch, and back in. */
export const arch = s => ABILITIES.vine.high * Exact.sin(s / ABILITIES.vine.wave * Math.PI);
/** The vine that dives through the floor. If it gets them, it drags them all the way back. */
function runVine(w, f, foe, a) {
  if (f.t === 1) f.swept = false; if (f.t === a.at) { w.vines = w.vines.filter(v => v.by !== f.i); w.vines.push({ by: f.i, x: f.x + f.face * .75, dir: f.face, s: 0, ph: 0, t: 0, g: 0, far: 0, y: 0, sink: 0 }); emit(w, 'vineout', { i: f.i, x: f.x + f.face * .75 }); }
  const v = w.vines.find(v => v.by === f.i && v.ph < 3); if (!v) return; const was = Math.floor(v.s / a.wave), here = () => v.x + v.dir * v.s, dive = up => { const n = Math.floor(v.s / a.wave); if (n === was) return false; emit(w, 'burrow', { x: v.x + v.dir * a.wave * Math.max(n, was), i: f.i }); return (n % 2 !== 0) === up; };
  if (v.ph === 0) {
    v.s += a.v; v.far = v.s; dive(); const x = here(); if (Math.abs(x) > EDGE - .1 || v.s > a.most || w.hills.some(h => h.by !== f.i && h.up && h.h > 1.2 && Math.abs(h.x - x) < .9)) { v.ph = 2; return; }
    if (Math.abs(foe.x - x) < a.grip && foe.y < a.top && foe.y > -.4 && can(foe, 'vine') && !armored(foe) && foe.state !== 'bubble') {
      v.ph = 1; v.g = 0; v.y = foe.y; f.caught = true; const thawed = foe.state === 'frozen'; if (nick(w, f, foe, a.dmg, 'vine')) { v.ph = 2; f.caught = false; return; } set(foe, 'held'); Object.assign(foe, { vx: 0, vy: 0, face: -f.face, link: -1, move: null, ab: null, inv: 0, tow: true, spin: false }); if (thawed) emit(w, 'shatter', { i: foe.i, x: foe.x, y: foe.y, by: f.i, melted: true }); emit(w, 'grabbed', { x: foe.x, y: foe.y + 1, i: f.i }); w.stop = 5;
    }
  } else if (v.ph === 1) {
    f.inv = Math.max(f.inv, 2); if (foe.state !== 'held') { v.ph = 2; f.caught = false; return; }
    v.g++; v.s = Math.max(a.near - .75, v.s - Math.min(a.pull[2], a.pull[0] + a.pull[1] * v.g)); const k = Math.min(1, v.g / 9), y = clamp(arch(v.s) - .3, -1.3, 1.4); foe.x = clamp(here(), .1 - EDGE, EDGE - .1); foe.y = v.y + (y - v.y) * k; foe.vx = foe.vy = 0;
    if (dive(true) && v.s > a.near && nick(w, f, foe, a.bump, 'vine')) { foe.y = Math.max(.05, foe.y); v.ph = 2; f.caught = false; return; }
    if (v.s <= a.near - .74) {                     // there they are, right in front of him
      v.ph = 3; f.caught = false; f.swept = 'home'; f.t = a.total - 9; foe.y = 0; foe.x = footing(w, f.x + f.face * a.near, .1); if (nick(w, f, foe, a.last, 'vine')) return; set(foe, 'hit'); foe.stun = a.stun; foe.hitStep = -1; foe.inv = 0; f.link = -1; emit(w, 'delivered', { x: foe.x, i: f.i });
    }
  } else { v.s -= .34; dive(); if (v.s <= 0) { v.ph = 3; v.s = 0; f.t = Math.max(f.t, a.total - 14); } }
}
/** The flower drinks: from them to him. */
function drink(w, q, by, d, n) {
  const A = ABILITIES.flower; if (d.state === 'guard') n = Math.round(n / 2); d.lastHit = w.frame; const got = Math.min(n, d.hp); emit(w, 'drink', { i: d.i, by: by.i, x: d.x, y: d.y + 1.2, to: q.x }); hurt(w, d, by, n, { knock: .5 }); if (by.hp > 0) by.hp = Math.min(by.max, by.hp + got * A.heal);
}
/** He grows a tree, jumps up to a branch and swings on it with both hands. Every swing shakes apples loose. */
function runOrchard(w, f) {
  const u = ULTS.orchard, t = f.t, foe = other(w, f); f.vx = f.vy = 0; if (t === 1) f.path = { a: 0, v: 0 };
  if (t === u.mark) { const x = clamp(foe.x + foe.vx * 14, -2.3, 2.3), side = f.x <= x ? -1 : 1; w.tree = { by: f.i, x, side, t: 0, up: 0, a: 0, v: 0, n: 0, out: 0, hit: -99, s: w.frame % 9973 + 17 }; emit(w, 'treemark', { x, i: f.i }); }
  const q = w.tree; if (!q || q.by !== f.i) { if (t >= u.total) set(f, 'idle'); return; }
  if (t < u.hop) { f.y = Math.max(0, f.y - .12); f.x = footing(w, f.x, .3); f.face = q.x >= f.x ? 1 : -1; f.from = [f.x, f.y]; }
  if (t === u.grow) { q.up = 1; emit(w, 'treeup', { i: f.i, x: q.x }); w.stop = Math.max(w.stop, 6); if (Math.abs(foe.x - q.x) < u.burst && foe.y < 2.6 && foe.y > -.4) strike(w, f, foe, { dmg: u.dmg, kind: 'ability', ability: 'orchard', ult: true, step: -1, knock: .7, up: .17, spin: true, breaks: true, hard: true, away: q.x > 0 ? -1 : 1 }); }
  const px = q.x + q.side * u.side, L = u.arms - .95, hang = a => [px + L * Exact.sin(a), u.branch - .95 - L * Exact.cos(a)];
  if (t === u.hop) emit(w, 'leap', { i: f.i, x: f.x });
  if (t >= u.hop && t < u.grab) { const k = (t - u.hop + 1) / (u.grab - u.hop), [x, y] = hang(0); f.x = f.from[0] + (x - f.from[0]) * k; f.y = f.from[1] + (y - f.from[1]) * k + 1.1 * Exact.sin(k * Math.PI); }
  if (t === u.grab) { f.face = foe.x >= px ? 1 : -1; emit(w, 'branch', { i: f.i, x: px, y: u.branch }); }
  if (t >= u.grab && t < u.off) {                  // back and forth, each time a little further
    const n = t - u.grab, was = q.a, wide = .22 + .60 * Math.min(1, n / (u.beat * u.n)); q.a = f.face * wide * Exact.sin(n / u.beat * Math.PI); q.v = q.a - was; f.path.a = q.a * f.face; f.path.v = q.v * f.face; [f.x, f.y] = hang(q.a);
    if (n % u.beat === u.beat >> 1 && w.live) { q.n++; const last = q.n > u.n; emit(w, 'shake', { i: f.i, x: q.x, n: q.n, last }); if (q.n <= u.n) loosen(w, q, foe, u); else if (last && q.n === u.n + 1) { const x = clamp(foe.x + foe.vx * 16, .6 - EDGE, EDGE - .6); w.apples.push({ by: f.i, x: clamp(x, q.x - 3.6, q.x + 3.6), to: x, y: 5.0, t: -u.big.wiggle, vy: 0, big: true, done: 0, n: 0 }); emit(w, 'bigapple', { x }); } }
  }
  if (t === u.off) { f.from = [f.x, f.y, clamp(f.x + q.v * 26, .8 - EDGE, EDGE - .8)]; emit(w, 'letgo', { i: f.i, x: f.x, y: f.y }); }
  if (t >= u.off && t < u.land) { const k = (t - u.off + 1) / (u.land - u.off); f.x = f.from[0] + (f.from[2] - f.from[0]) * k; f.y = Math.max(0, f.from[1] * (1 - k * k) + .9 * Exact.sin(k * Math.PI) * (1 - k)); }
  if (t === u.land) { f.y = 0; f.jumps = 1; f.airDash = false; f.face = foe.x >= f.x ? 1 : -1; emit(w, 'touch', { x: f.x }); f.inv = 0; }
  if (t >= u.total) set(f, 'idle');
}
/** One swing shakes a few apples loose. One of them hangs over their head, the others beside it, with room between them to get out. */
function loosen(w, q, foe, u) {
  const dice = () => (q.s = q.s * 16807 % 2147483647) / 2147483647, at = [clamp(foe.x + foe.vx * (10 + 14 * dice()) + (dice() - .5) * .5, .3 - EDGE, EDGE - .3)]; let tries = 0;
  while (at.length < u.drop + (q.n > 3 ? 1 : 0) && tries++ < 20) { const x = clamp(at[0] + (dice() < .5 ? -1 : 1) * (2.1 + 3.4 * dice()), .3 - EDGE, EDGE - .3); if (at.every(o => Math.abs(o - x) > 2)) at.push(x); }
  at.forEach((x, n) => w.apples.push({ by: q.by, x: clamp(x + (dice() - .5) * .8, q.x - 4.3, q.x + 4.3), to: x, y: 4.35 + .75 * dice(), t: -u.wiggle - n * 5, vy: 0, big: false, done: 0, n: Math.floor(dice() * 8) }));
}
function runNature(w) {
  const V = ABILITIES.vine, F = ABILITIES.flower, U = ULTS.orchard, busy = (i, id) => w.f[i].state === 'ability' && w.f[i].ab === id;
  w.plants = w.plants.filter(p => growPlant(w, p));
  w.swings = w.swings.filter(s => { s.t++; if (!s.free && !busy(s.by, 'swing')) s.free = 1; if (s.free) { s.free++; s.v = (s.v - s.a * .0035) * .975; s.a += s.v; } return s.free < 46; });
  w.vines = w.vines.filter(v => { v.t++; if (v.ph < 3 && !busy(v.by, 'vine')) v.ph = 3; return v.ph < 3 || ++v.sink < 26; });
  w.flowers = w.flowers.filter(q => {
    const by = w.f[q.by], foe = other(w, by), end = F.open + F.time; q.t++; if (!w.live && q.t < end) q.t = end; const on = q.t >= F.open && q.t < end, d = q.x - foe.x, k = Math.abs(d), near = on && k < F.r && foe.y < F.high && foe.y > -.5 && !['ko', 'held', 'ult', 'bubble'].includes(foe.state) && !foe.gone && !(foe.inv > 0 && !FLOORED.has(foe.state)); if (q.t === F.open) emit(w, 'opened', { x: q.x, i: q.by });
    q.lit = clamp(q.lit + (near ? .08 : -.05), 0, 1); if (near) { if (k > .3 && foe.state !== 'frozen') foe.x += Math.sign(d) * Math.min(k, F.pull * (foe.state === 'guard' ? .5 : 1)); if ((q.t - F.open) % F.every === 0) drink(w, q, by, foe, k < F.near ? F.gulp : F.sip); }
    return q.t < end + F.fade;
  });
  w.apples = w.apples.filter(p => {
    const by = w.f[p.by], foe = other(w, by), B = p.big ? U.big : U; p.t++; if (p.done) return ++p.done < 60; if (p.t < 0) return true; if (!p.t) emit(w, 'dropped', { x: p.x, y: p.y, big: p.big });
    if (!p.vx) p.vx = (p.to - p.x) / Math.max(1, Math.sqrt(2 * (p.y - B.r) / G)); p.vy -= G; p.x += p.vx; p.y += p.vy; const q = w.tree;
    if (w.live && Math.abs(foe.x - p.x) < B.reach && foe.y + 2.1 > p.y - B.r && foe.y - .2 < p.y + B.r && (p.big || !q || w.frame - q.hit > U.rest)) {
      const res = strike(w, by, foe, { dmg: p.big ? B.dmg : U.apple, kind: 'ability', ability: 'orchard', ult: true, step: -1, ...(p.big ? { knock: 1.1, up: .15, spin: true } : { stun: U.stun, push: .015 }), breaks: true, chip: U.blocked, guard: p.big ? 60 : 22, away: p.big ? p.x > 0 ? -1 : 1 : foe.x >= p.x ? 1 : -1 }); if (res !== 'miss') { if (q) q.hit = w.frame; p.done = 1; emit(w, 'splat', { x: p.x, y: p.y, big: p.big }); return true; }
    }
    if (p.y <= B.r && p.y > -.6 && over(w, p.x, .1)) { p.y = B.r; p.done = 1; emit(w, 'splat', { x: p.x, y: p.y, big: p.big, floor: true }); }
    return p.y > RULES.pit;
  });
  const q = w.tree; if (q) { q.t++; if (q.up) q.up++; const by = w.f[q.by], on = by.state === 'ult'; if (!on) q.a *= .96; if (!on && !w.apples.length || q.out) { q.out++; if (q.out > U.fade || !q.up) w.tree = null; } }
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
    if (t < u.fall) foe.y += (.5 + (u.high - .5) * up * (2 - up) - foe.y) * .4; else foe.y = Math.max(.05, u.high * (1 - Exact.sq((t - u.fall) / (u.land - u.fall))));
    if (n >= 0) { const a = [2.7, .45, 3.7, -.6, 1.95, 1.2][n]; emit(w, 'cut', { i: f.i, x: foe.x, y: foe.y + 1, a, n }); strike(w, f, foe, { ...K, dmg: u.cut, knock: .01, up: .01, grab: true, small: true }); w.stop = Math.max(w.stop, 2); }
    if (t < u.hang) { f.x = foe.x; f.y = foe.y; } if (t === u.hang) emit(w, 'above', { i: f.i, x: foe.x, y: foe.y + 2.6 });
    if (t >= u.hang && t < u.land) { f.x = foe.x - f.face * .3; f.y = foe.y + 1.45 + .12 * Exact.sin((t - u.hang) * .2); } if (t === u.fall) emit(w, 'plunge', { i: f.i, x: foe.x, y: foe.y });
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
  if (t <= u.at + 8) f.y = f.from[1] + (Math.max(u.high, f.from[1]) - f.from[1]) * k * k * (3 - 2 * k) + .06 * Exact.sin(t * .09) * k; else f.y = Math.max(0, f.y - Math.min(.16, .007 * (t - u.at - 8)));
  if (t === u.grow) { w.suns.push({ by: f.i, x: f.x, y: f.y + 2.2, R: .1, t: 0, go: false, down: 0, hit: '', to: 0, vx: 0, vy: 0 }); emit(w, 'sunrise', { i: f.i }); }
  const s = w.suns.find(s => s.by === f.i && !s.go);
  if (s && t === u.at) { s.go = true; s.t = 0; s.to = clamp(foe.x + foe.vx * 18, 1 - EDGE, EDGE - 1); const dx = s.to - s.x, dy = u.R * .5 - s.y, l = Exact.hypot(dx, dy); s.len = Math.max(66, l / u.v); s.vx = dx / s.len; s.vy = dy / s.len; emit(w, 'hurl', { i: f.i, x: s.x, y: s.y, to: s.to }); }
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
  if (p.got && foe.state === 'launch') { if (p.up < u.fling) { foe.x += (p.x + .55 * Exact.sin(p.up * .3) - foe.x) * .25; foe.vx = 0; foe.vy += ((3.1 - foe.y) * .06 - foe.vy) * .25 + G; } else { p.got = false; strike(w, by, foe, { dmg: u.spikeDmg, kind: 'ability', ability: 'whirlpool', ult: true, step: -1, knock: 1.6, up: .06, spin: true, grab: true, away: foe.x === by.x ? by.face : foe.x > by.x ? 1 : -1 }); emit(w, 'fling', { x: foe.x, y: foe.y + 1 }); } }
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
  w.lines = w.lines.filter(l => {
    const a = ABILITIES[l.ab], ice = l.ab === 'glacier', by = w.f[l.by], foe = other(w, by); l.t++;
    while (l.n < a.n && l.t >= l.n * a.every) {
      const n = l.n++, x = l.x + l.dir * (a.first + n * a.gap + (a.wider || 0) * n * (n - 1) / 2); if (!over(w, x, -.2)) continue; const s = { x, h: a.h + a.grow * n, k: 0, t: 0, n: n + 1 };
      if (ice) { const lean = a.lean + a.tilt * n; s.lean = lean; s.tip = s.h * Exact.sin(lean); s.top = s.h * Exact.cos(lean); } l.list.push(s); emit(w, ice ? 'thorn' : 'spike', { x, h: s.h, n: s.n, dir: l.dir, last: n === a.n - 1 });
    }
    for (const s of l.list) {
      if (s.t > a.stay + 18) continue; s.t++; const u = Math.min(1, s.t / 5.4); s.k = s.t < 5.4 ? 1 - Exact.sq(1 - u) : s.t < a.stay ? 1 : ice ? 0 : Math.max(0, 1 - (s.t - a.stay) / 18); if (ice && s.t === a.stay) emit(w, 'thornbreak', { x: s.x + l.dir * s.tip * .4, h: s.h });
      const q = (foe.x - s.x) * l.dir; if (!l.hit && s.t < 18 && q > -.77 && q < .77 + (ice ? s.tip * .45 : 0) && foe.y < (ice ? s.top : s.h) * s.k + .1 && foe.y > -.3) l.hit = strike(w, by, foe, { dmg: a.dmg, kind: 'ability', ability: l.ab, step: -1, knock: .8, up: .115 + Math.min(s.h, 3.4) * .014, juggle: true, away: l.dir, chip: a.chip, guard: a.guard, chill: a.chill }) !== 'miss';
    }
    return l.n < a.n || l.list.some(s => s.t < a.stay + (ice ? 0 : 19));
  });
}
function runHills(w) {
  const a = ABILITIES.mountain;
  w.hills = w.hills.filter(h => {
    const by = w.f[h.by]; h.t++;
    if (!h.up) return by.state === 'ability' && by.ab === 'mountain' || (emit(w, 'unmark', { x: h.x }), false);
    h.up++; const t = h.up; h.h = a.h * (t < 10 ? 1 - Exact.cube(1 - t / 10) : t < a.up ? 1 : Math.max(0, 1 - (t - a.up) / (a.stay - a.up)));
    for (const f of w.f) if (f.state !== 'held' && f.state !== 'ult' && f.y > -.3 && !(f.state === 'ability' && f.caught) && f.y < 3.5) {   // it is solid: it pushes both of them off
      const q = 1.62 * (h.h / a.h) * (1 - f.y / a.h) + .25, d = f.x - h.x; if (Math.abs(d) >= q) continue;
      let s = d >= 0 ? 1 : -1; if (Math.abs(h.x + s * q) > EDGE - .1) s = -s; const to = h.x + s * q; const most = f.state === 'launch' || f.state === 'ko' ? .09 : .4; f.x += clamp(to - f.x, -most, most);
    }
    return t < a.stay;
  });
}

// ---------- Earthquake ----------
function runUlt(w, f) {
  if (f.r.ult === 'mirrordimension') return mirror.ult(w, f); if (f.r.ult === 'whirlpool') return runWhirl(w, f); if (f.r.ult === 'sun') return runSun(w, f); if (f.r.ult === 'skybreaker') return runSky(w, f); if (f.r.ult === 'blizzard') return runBlizzard(w, f); if (f.r.ult === 'titan') return runTitan(w, f); if (f.r.ult === 'orchard') return runOrchard(w, f); if (f.r.ult === 'eruption') return magma.ult(w, f); if (f.r.ult === 'sandworm') return sand.ult(w, f); if (f.r.ult === 'thundergod') return lightning.ult(w, f); if (f.r.ult === 'megamagnet') return metal.magnet(w, f); if (f.r.ult === 'wreckingball') return metal.ult(w, f); if (f.r.ult === 'mechsuit') return robot.ult(w, f); if (f.r.ult === 'nightswarm') return shadow.ult(w, f); if (f.r.ult === 'twinserpents') return venom.ult(w, f); const u = ULTS[f.r.ult], t = f.t, foe = other(w, f), ease = k => 1 - Exact.cube(1 - k); f.vx = f.vy = 0;
  if (t === u.leap) emit(w, 'leap', { i: f.i, x: f.x });
  if (t >= u.leap && t < u.drop) {                // up, drifting to a spot in front of them, with room for the whole crater
    const k = ease(clamp((t - u.leap) / (u.top - u.leap), 0, 1)), to = footing(w, f.from[0] + clamp(foe.x - f.face * 1.3 - f.from[0], -u.drift, u.drift), u.r);
    f.y = f.from[1] + (u.high - f.from[1]) * k; f.x += clamp(f.from[0] + (to - f.from[0]) * k - f.x, -.16, .16);
  } else if (t >= u.drop && t < u.land) f.y = u.high * (1 - Exact.sq((t - u.drop + 1) / (u.land - u.drop + 1)));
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
    s.k = !over(w, s.x, -.1) ? 0 : s.t < 6 ? 1 - Exact.sq(1 - s.t / 6) : s.t < u.stay ? 1 : Math.max(0, 1 - (s.t - u.stay) / u.sink);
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
  if (!was && !over(w, f.x) && HOLDS.has(f.state)) { f.x = over(w, px) ? px : footing(w, px, 0); f.vx = 0; }
  if (!was && over(w, f.x)) { f.jumps = 1; f.airDash = f.climb = false; return; }
  if (f.state === 'dash') f.vy = 0;
  else if (f.float > 0) { f.float--; f.vy *= .8; }
  else if (f.state === 'ability' && f.air && f.t < ABILITIES[f.ab].air.float) f.vy += (.004 - f.vy) * .2; else f.vy = Math.max(-.32, f.vy - G);       // he hangs in the air while he lifts the rock
  f.y += f.vy;
  // a power started just above the floor goes on from there; any other one ends when he lands
  if (f.y <= 0 && py >= 0 && over(w, f.x)) { touch(w, f); if (f.state === 'ability' && f.air) { const a = ABILITIES[f.ab], at = a.air.rise ?? a.air.at?.[0] ?? a.air.at ?? a.at ?? 6; if (f.t < Math.min(at, 9)) f.air = false; else { set(f, 'idle'); f.ab = null; } } if (f.state === 'idle') emit(w, 'touch', { x: f.x }); if (f.state === 'frozen' && py > .3) emit(w, 'thud', { x: f.x }); return; }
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
  f.x = footing(w, foe.x > 0 ? -2.4 : 2.4, .8); f.y = 4.6; f.vx = f.vy = 0; f.inv = 100; f.back = 100; f.move = f.ab = null; f.link = f.hitStep = -1; f.combo = f.chain = f.m1 = f.chase = f.fresh = f.chill = f.choke = f.grit = f.sinks = f.grip = f.shock = f.flat = f.v = f.venom = f.dose = f.goo = f.mire = f.reek = 0; f.gone = false; f.safe = false; f.buf = {}; f.jumps = 1; f.airDash = f.climb = false; f.face = foe.x >= f.x ? 1 : -1; set(f, 'idle'); emit(w, 'back', { i: f.i, x: f.x, y: f.y });
}

const kit = { strike, hurt, nick, launch, set, emit, ignite, other, over, aloft, footing, clamp, armored, EDGE, G, FLOORED }, magma = magmaRules(kit), sand = sandRules(kit), lightning = lightningRules(kit), metal = metalRules(kit), robot = robotRules(kit), shadow = shadowRules(kit), polar = polarRules(kit), venom = venomRules(kit), mirror = mirrorRules({ ...kit, turnBack });

export function step(w, inputs) {
  w.events.length = 0;
  w.f.forEach((f, i) => {                          // remember presses for a moment, even during hit-stop
    const inp = inputs[i] || {}; for (const b of BUTTONS) { if (inp[b] && !f.prev[b]) f.buf[b] = BUFFER; f.prev[b] = !!inp[b]; }
  });
  if (w.stop > 0) { w.stop--; return w.events; }
  w.frame++; for (const f of w.f) f.grip = 0;        // whatever holds somebody says so anew each step
  if (w.live && --w.clock <= 0) { const [a, b] = w.f.map(f => f.hp / f.max); w.live = false; w.winner = a === b ? null : a > b ? 0 : 1; emit(w, 'time', {}); }
  w.f.forEach((f, i) => {
    f.t++;
    for (const k of ['dashCd', 'escapeCd', 'inv', 'back', 'chase']) if (f[k] > 0) f[k]--;
    charge(w, f, ULTS[f.r.ult].idle);
    if (f.state !== 'guard') f.guard = Math.min(GUARD.max, f.guard + GUARD.refill / (f.choke > 0 ? CHOKE.cds : 1));
    const slow = f.choke > 0 && w.frame % CHOKE.cds; if (!slow) f.cds = f.cds.map(c => c > 0 ? c - 1 : 0);
    const inp = w.live ? inputs[i] || {} : {}; if (!w.live) f.buf = {}; f.want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); f.brace = inp.block ? f.brace + 1 : 0;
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
      case 'frozen': frozen(w, f); break;
      case 'ult': runUlt(w, f); break;
      case 'held': if (other(w, f).state !== 'ability' || !other(w, f).caught) { launch(f, -f.face, .6); f.inv = 20; } break;
      case 'hit':
        f.vx *= .86;
        if (w.live && slip(w, f)) break;
        if (f.t >= f.stun) { set(f, 'idle'); f.hitStep = -1; }
        break;
      case 'dash': {
        const foe = other(w, f), ahead = (foe.x - f.x) * f.dashDir; f.vx = f.dashDir * DASH.speed * (f.t < 9 ? 1 : .6) * (f.chill > 0 ? CHILL.dash : 1) * sand.drag(f, .7) * venom.drag(f, .6);
        if (!f.through && !foe.gone && ahead > 0 && Math.abs(foe.y - f.y) < 1.2 && !FLOORED.has(foe.state)) f.vx = f.dashDir * Math.min(Math.abs(f.vx), Math.max(0, ahead - body(f, foe)));       // he stops in front of them
        if (f.t >= DASH.time || f.t >= 8 && (f.buf.punch || f.buf.jump)) { set(f, 'idle'); f.through = false; f.vx *= .4; } break;
      }
      case 'launch': case 'ko':
        f.vx *= .985; if (f.juggle && w.live && slip(w, f)) break;
        if (f.state === 'launch' && !over(w, f.x) && f.t > 20 && f.vy < .02) { set(f, 'idle'); f.inv = 14; f.jumps = 1; f.airDash = false; break; }     // thrown off the stage: he gets one chance to come back
        if (f.y === 0 && f.t > 3 && over(w, f.x)) { f.vx *= .8; if (f.state === 'launch') { const hard = f.slammed; set(f, 'down'); emit(w, 'land', { x: f.x, i, hard }); } else if (!f.thud) { f.thud = true; emit(w, 'land', { x: f.x, i, ko: true }); } }
        break;
      case 'down': f.vx *= .8; if (f.t >= DOWN.lie) set(f, 'getup'); break;
      case 'getup': f.vx = 0; if (f.t >= DOWN.rise) { set(f, 'idle'); f.inv = DOWN.safe; f.fresh = f.m1 >= 8 ? DOWN.slam : 0; } break;
    }
    travel(w, f, inp);
    for (const b in f.buf) if (f.buf[b] > 0) f.buf[b]--;
  });
  for (const f of w.f) {
    if (f.link >= 0 && f.state === 'idle' && !nextHit(w, f)) f.link = -1;
    if (f.chain && f.state !== 'hit' && f.state !== 'bubble' && f.state !== 'frozen' && !FLOORED.has(f.state)) { f.chain = f.m1 = 0; f.safe = false; }       // back on his feet: the next combo starts from one
  }
  const solid = f => !FLOORED.has(f.state) && f.state !== 'ult' && !f.through, [a, b] = w.f, stay = (f, x) => { if (aloft(w, f) || over(w, x) || f.state === 'idle') f.x = x; };
  runRocks(w); runLines(w); runHills(w); runCrater(w); runWater(w); runPool(w); runFire(w); runAir(w); runIce(w); runSmoke(w); runNature(w); magma.run(w); sand.run(w); lightning.run(w); metal.run(w); robot.run(w); shadow.run(w); polar.run(w); venom.run(w); mirror.run(w);
  if (solid(a) && solid(b) && Math.abs(a.y - b.y) <= 1.2 && gap(a, b) < body(a, b)) {
    const s = a.x < b.x || a.x === b.x && a.face > 0 ? 1 : -1, far = body(a, b) - gap(a, b), was = [a.x, b.x]; stay(a, a.x - s * far / 2); stay(b, b.x + s * far / 2);
    const left = body(a, b) - gap(a, b); if (left > .001) { if (b.x === was[1]) stay(a, a.x - s * left); else stay(b, b.x + s * left); }
  }
  return w.events;
}
