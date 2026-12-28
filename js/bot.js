// The computer opponent. It presses the same buttons a player does and gets no extra stats.
import { ringAt } from './magma-rules.js';
import { ABILITIES, ESCAPE_STEPS, SHOTS, ULTS } from './data.js';
import { gap, other, nextHit, over, aloft, footing, powers as kitOf } from './sim.js';

export const LEVELS = {
  easy: { label: 'Easy', think: 34, link: .7, evade: .12, escape: .1, ability: .3, attack: .5, block: .08, save: .6 },
  normal: { label: 'Normal', think: 20, link: .87, evade: .36, escape: .35, ability: .5, attack: .72, block: .18, save: .85 },
  hard: { label: 'Hard', think: 10, link: .97, evade: .66, escape: .7, ability: .8, attack: .9, block: .24, save: .97 },
};
// what to throw in after the third punch, at someone in the air, and at someone who is lying there or getting up
const AFTER = ['spikes', 'blink', 'grab', 'gust', 'bubble', 'blaze', 'prison', 'glacier', 'vapor', 'bomb', 'phantom', 'vine', 'swing', 'chomper', 'lavafist', 'lavastomp', 'lavacombo', 'tunnel', 'sandtwist', 'sandball', 'rocketfist', 'claw', 'conveyor', 'lasereyes'], CATCH = ['zap', 'rocketfist', 'zigzag', 'sawblade', 'swing', 'lavafist', 'fireball', 'blade', 'blink', 'bubble', 'prison', 'shards', 'rings', 'vapor'], FLOOR = ['whip', 'spikes', 'boulder', 'blink', 'grab', 'blaze', 'prison', 'glacier', 'vapor', 'bomb', 'phantom', 'vine', 'swing', 'flower', 'lavafist', 'lavastomp', 'lavacombo', 'meteors', 'sandball', 'tunnel', 'sandstorm', 'zigzag', 'steelball', 'anvil', 'conveyor', 'claw', 'lasereyes', 'rocketstomp', 'missiles', 'megalaser'];
export function makeBot(level, random = Math.random) {
  const sharp = LEVELS[level], snowed = { ...sharp, think: sharp.think * 1.7, link: sharp.link * .85, evade: sharp.evade * .35, escape: sharp.escape * .6, ability: sharp.ability * .7, attack: sharp.attack * .75 }, fogged = { ...sharp, think: sharp.think * 1.3, evade: sharp.evade * .6, ability: sharp.ability * .85 }, roll = p => random() < p;
  let run2 = null, wait = 20, plan = 'near', seen = new WeakSet(), noted = new WeakSet(), seenGrab = -1, seenHit = -1, seenLink = -1, seenDown = -1, lastPress = 0, hold = 0, run = null, seenUlt = -1, saved = null, stop = 60, second = null;
  return (w, i) => {
    const L = w.storm && w.storm.by !== i && w.storm.t < ULTS.blizzard.time ? snowed : w.f[1 - i].veil || w.f[i].grit > 0 ? fogged : sharp;       // in the other one's blizzard it can't see much either, nor with sand in its eyes, nor someone who hides in smoke
    const f = w.f[i], foe = other(w, f), d = gap(f, foe), out = {}, toward = foe.x > f.x ? 'right' : 'left', away = toward === 'right' ? 'left' : 'right';
    if (lastPress) { lastPress = 0; return out; }    // let go between presses
    const press = b => { out[b] = true; lastPress = 1; return out; }, ready = id => { const n = kitOf(f).indexOf(id); return n >= 0 && f.cds[n] <= 0 && 'a' + (n + 1); };
    const kit = (ids, far) => ids.map(id => d >= ABILITIES[id]?.range[0] - far && d <= ABILITIES[id]?.range[1] && ready(id)).filter(Boolean), any = l => l[Math.floor(random() * l.length)];
    if (f.state === 'hit' || f.state === 'launch' && f.juggle) {
      if (seenHit !== f.hitN && f.t > 3) { seenHit = f.hitN; if (ESCAPE_STEPS.includes(f.hitStep) && f.escapeCd <= 0 && roll(L.escape)) return press('dash'); }
      return out;
    }
    if (f.state === 'attack' && f.landed === 'hit' && f.move.step >= 0) {
      const next = nextHit(w, f), key = f.move.step + f.hitAt * 10;
      if (f.t >= f.hitAt + 4 && seenLink !== key) {          // carry on, jump after them, or finish with a power
        seenLink = key; const powers = f.move.step === 2 || f.move.step === 3 && !roll(.7) ? kit(f.move.step === 2 ? AFTER : CATCH, 9) : [];
        if (powers.length && roll(L.ability * .3)) return press(any(powers)); if (next && roll(L.link)) return press(next >= 4 && !aloft(w, f) ? 'jump' : 'punch');
      }
      return out;
    }
    if (f.state === 'idle' && aloft(w, f) && f.chase > 0 && nextHit(w, f) >= 4) return press('punch');
    if (f.state !== 'attack') seenLink = -1;
    if (f.state === 'ability' && f.ab === 'beam') { const b = w.beams.find(b => b.by === i); if (!b) stop = 14 + random() * 90; else if (b.t < stop && (b.hit || b.t < 34)) out['a' + (f.r.abilities.indexOf('beam') + 1)] = true; return out; }
    if (f.state === 'ability' && f.ab === 'flames') { const j = w.jets.find(j => j.by === i); if (!j) stop = 20 + random() * 100; else if (j.t < stop && (j.hit || j.t < 30)) out['a' + (f.r.abilities.indexOf('flames') + 1)] = true; return out; }
    if (f.state === 'ability' && f.ab === 'steelball') { if (f.t > 16 && (Math.abs(foe.x - f.x) > .5 || Math.abs(f.v) < .05) && !f.last) { out[(foe.x > f.x ? 1 : -1) > 0 ? 'right' : 'left'] = true; if (foe.y > .9 && d < 2.4 && f.y === 0 && roll(.1)) return press('jump'); if (f.swept > 1 && f.rest < 8 && roll(.05)) return press('a3'); } return out; }
    if (f.state === 'frozen') return roll(L.evade * .5) ? press('jump') : out;        // hammering on the buttons gets him out sooner
    if (hold > 0) { hold--; if (f.state === 'idle' || f.state === 'guard') { out.block = true; return out; } }
    if (f.state !== 'idle') return out;
    const go = (s, o = out) => { o[s > 0 ? 'right' : 'left'] = true; return o; }, floor = x => over(w, x, -.25), dashTo = s => f.dashCd <= 0 && floor(f.x + s * 3) && (go(s), press('dash'));
    if (aloft(w, f)) {                             // in the air: make sure there is floor where he comes down
      const down = f.vy + Math.sqrt(Math.max(0, f.vy * f.vy + 40 / 3600 * Math.max(0, f.y))), t = down / (20 / 3600), lands = f.x + f.vx * t, safe = footing(w, f.x);
      if (f.y <= .02 || !over(w, lands, -.1)) {
        if (saved?.n !== f.falls + f.hitN * 100) saved = { n: f.falls + f.hitN * 100, ok: roll(L.save) };        // now and then he misjudges it
        if (!saved.ok && !over(w, f.x, 0)) return out;
        const s = safe > f.x ? 1 : -1, d2 = Math.abs(safe - f.x); if (Math.abs(f.vx) > .02 || d2 > .15) go(s);
        if (!over(w, f.x, 0) && f.vy < 0 && f.y < .5) { if (!f.airDash && f.dashCd <= 0 && d2 > 1.4 && f.y > -.6) return press('dash'); if (f.jumps > 0 && (d2 < 2.4 || f.y < -.5)) return press('jump'); }
        return out;
      }
    }
    // Ice: someone frozen can't do a thing, so go and get them. Both fists in the air: block, the spikes reach far and high
    if (foe.state === 'frozen' && !aloft(w, f)) { if (d > 1.62) return go(toward === 'right' ? 1 : -1); if ((wait -= 2) <= 0) { wait = L.think * .5; return press('punch'); } return out; }
    if (foe.state === 'ability' && foe.ab === 'icequake' && foe.t > 8 && foe.t < 20 && d < 5.2 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade)) { hold = 44; out.block = true; return out; } }
    const cell = w.prisons.find(q => q.by !== i && !q.up); if (cell && !aloft(w, f) && Math.abs(f.x - cell.x) < 1.2 && cell.t > 6 && !seen.has(cell)) { seen.add(cell); if (roll(L.evade)) { const s = f.x >= cell.x ? 1 : -1, o = dashTo(floor(f.x + s * 3) ? s : -s); if (o) return o; return press('jump'); } }
    // Smoke: out of the red circle under the giant's fist, out of the cloud, and away from the shape that comes up behind it
    const giant = w.titan; if (giant && giant.by !== i && giant.at > 0 && !aloft(w, f)) {
      if (seenUlt !== giant.n + 10) { seenUlt = giant.n + 10; second = roll(.2 + L.evade * .8) ? giant : null; }
      if (second === giant && Math.abs(f.x - giant.to) < giant.r + .5) { let s = f.x >= giant.to ? 1 : -1; if (!floor(giant.to + s * (giant.r + .6))) s = -s; const o = giant.at < 19 && dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); } else if (second !== giant && Math.abs(f.x - giant.to) < giant.r && roll(L.block)) { hold = giant.at + 4; out.block = true; return out; }
    }
    if (foe.state === 'ability' && foe.ab === 'phantom' && foe.gone && foe.swept === false && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { if (foe.t > 13) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade)) { if (roll(.5)) { wait = 6; return press('jump'); } hold = 24; out.block = true; return out; } } }
    const fog = w.clouds.find(c => c.by !== i && !c.trail && c.t < c.time - 20 && Math.abs(f.x - c.x) < c.r); if (fog && !aloft(w, f)) { if (!seen.has(fog)) { seen.add(fog); run2 = roll(.35 + L.evade) ? fog : null; } if (run2 === fog && !(d < 1.7 && foe.state !== 'idle')) { let s = f.x >= fog.x ? 1 : -1; if (!floor(fog.x + s * (fog.r + .4))) s = -s; if (floor(f.x + s * .5)) return go(s); } }
    if (foe.state === 'ability' && foe.ab === 'vapor' && !foe.air && foe.t < 7 && foe.t > 2 && d < 5.5 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .7)) { if (roll(.4)) return press('jump'); hold = 20; out.block = true; return out; } }
    const lob = w.bombs.find(b => b.by !== i && Math.abs(b.x - f.x) < 2 && (f.x - b.x) * b.vx > 0); if (lob && f.y === 0 && !seen.has(lob)) { seen.add(lob); if (roll(L.evade * .7)) { hold = 18; out.block = true; return out; } }
    // Magma: over the wave, out of the circles and the puddles, and onto an island when the floor is gone
    const flee = (x, r, hurry) => { let s = f.x >= x ? 1 : -1; if (!floor(x + s * (r + .4))) s = -s; const o = hurry && dashTo(s); if (o) return o; return floor(f.x + s * .5) ? go(s) : null; };
    const tide = w.ripples.find(q => { const k = Math.abs(f.x - q.x) - ringAt(q, 0); return q.by !== i && k > .2 && k < 2.1; }); if (tide && f.y === 0 && !seen.has(tide)) { seen.add(tide); if (roll(L.evade)) return press('jump'); if (roll(L.block)) { hold = 26; out.block = true; return out; } }
    if (foe.state === 'ability' && foe.ab === 'lavacombo' && !foe.caught && !foe.swept && foe.t > 5 && d < 3.6 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .8)) { if (roll(.4)) return press('jump'); hold = 24; out.block = true; return out; } }
    if (foe.state === 'ability' && foe.ab === 'lavafist' && foe.t > 4 && foe.t < 12 && d < 6.4 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .7)) { if (roll(.4)) return press('jump'); hold = 24; out.block = true; return out; } }
    // rocks out of the sky: every one of them has a red circle. Go where there is the most room between the circles it has noticed
    const V = ULTS.eruption, M = ABILITIES.meteors, sky = [...w.meteors.filter(q => q.by !== i && q.t / q.fall > .3).map(q => [q, q.to, (q.big ? M.big.r : M.r) + .22, q.fall - q.t]), ...(w.mount && w.mount.by !== i ? w.mount.bombs.filter(q => q.t / q.fly > .42).map(q => [q, q.to, (q.kind === 2 ? V.big : q.kind ? V.blob : V.rock).r + .22, q.fly - q.t]) : []), ...w.strikes.filter(q => q.by !== i && q.t < q.mark && q.mark - q.t < q.lock + 6).map(q => [q, q.x, q.r + .2, q.mark - q.t]), ...w.anvils.filter(q => q.by !== i && q.t < ABILITIES.anvil.fall && ABILITIES.anvil.fall - q.t < ABILITIES.anvil.lock + 8).map(q => [q, q.x, ABILITIES.anvil.r + .2, ABILITIES.anvil.fall - q.t]), ...w.claws.filter(q => q.by !== i && q.ph === 0 && ABILITIES.claw.fall - q.t < ABILITIES.claw.lock + 6).map(q => [q, q.x, ABILITIES.claw.r + .25, ABILITIES.claw.fall - q.t]), ...w.missiles.filter(q => q.by !== i && q.t > 26).map(q => [q, q.to, ABILITIES.missiles.r + .15, ABILITIES.missiles.fly - q.t]), ...w.f.filter(q => q.i !== i && q.state === 'ability' && q.ab === 'rocketstomp' && q.path && q.t > ABILITIES.rocketstomp.dive - 14 && q.t < ABILITIES.rocketstomp.land).map(q => [q.path, q.path.to, ABILITIES.rocketstomp.r + .2, ABILITIES.rocketstomp.land - q.t])];
    for (const [q] of sky) if (!seen.has(q)) { seen.add(q); if (roll(.2 + L.evade * .85)) noted.add(q); } const rain = sky.filter(([q]) => noted.has(q));
    if (rain.some(([, x, r]) => Math.abs(x - f.x) < r) && !aloft(w, f)) {
      let to = 0, room = -9; for (const s of [-.4, .4, -.9, .9, -1.5, 1.5, -2.2, 2.2, -3, 3]) { if (!floor(f.x + s)) continue; let free = 1.6 - Math.abs(s) * .16; for (const [, x, r] of rain) free = Math.min(free, Math.abs(x - f.x - s) - r); if (free > room) { room = free; to = s; } }
      if (Math.min(...rain.map(q => q[3])) < 9 && f.guard > 40 && roll(.5)) { hold = 12; out.block = true; return out; } if (to) { const o = Math.abs(to) > 1.4 && dashTo(Math.sign(to)); return o || go(Math.sign(to)); }
    }
    if (foe.state === 'ult' && foe.r.ult === 'eruption' && foe.t < V.at && d < V.near + 1 && !aloft(w, f)) { if (seenUlt < 0 && foe.t > V.at - 24) seenUlt = roll(.15 + L.evade) ? 1 : 0; if (seenUlt === 1) { const o = flee(foe.x, V.near + .6, true); if (o) return o; if (foe.t > V.at - 10) return press('jump'); } }
    const lava = w.lavas.find(q => q.by !== i && q.t < q.time && Math.abs(f.x - q.x) < q.r + .15); if (lava && !aloft(w, f) && L.evade > .2 && !(d < 1.6 && foe.state === 'hit')) { const s = Math.abs(foe.x - f.x) < 2 ? (foe.x > f.x ? -1 : 1) : f.x >= lava.x ? 1 : -1; if (floor(f.x + s * .6)) return go(s); if (floor(f.x - s * .6)) return go(-s); }
    // Sand: over the ball, away from the bulge in the floor, out of the way of the tornado, and out of the circle where the worm will come. In the storm: block now and then
    const lump = w.lumps.find(q => q.by !== i && !q.got && q.t > 6 && (f.x - q.x) * q.dir > 0 && Math.abs(q.x - f.x) < q.r + 1.9); if (lump && f.y === 0 && !seen.has(lump)) { seen.add(lump); if (roll(L.evade)) { if (roll(.65)) return press('jump'); hold = 24; out.block = true; return out; } }
    if (w.gales.some(q => q.by !== i && q.in) && d > 2.4 && f.guard > 70 && roll(L.block * .06)) { hold = 40; out.block = true; return out; }
    const mole = w.moles.find(m => m.by !== i && m.ph < 2 && Math.abs(m.x - f.x) < 1.7); if (mole && !aloft(w, f) && !seen.has(mole)) { seen.add(mole); if (roll(L.evade)) { if (roll(.5)) { const o = flee(mole.x, 1.6, true); if (o) return o; } hold = 26; out.block = true; return out; } }
    const devil = w.dusts.find(q => q.by !== i && !q.done && !q.hold && Math.abs(q.x - f.x) < 2.8); if (devil && !aloft(w, f)) { if (!seen.has(devil)) { seen.add(devil); run2 = roll(.2 + L.evade * .8) ? devil : null; } if (run2 === devil) { if (Math.abs(devil.x - f.x) < 1.3 && f.guard > 60) { hold = 14; out.block = true; return out; } const o = flee(devil.x, 2.6, Math.abs(devil.x - f.x) < 1.9); if (o) return o; } }
    if (w.worm && w.worm.by !== i && !w.worm.got && !aloft(w, f)) { const q = w.worm, W = ULTS.sandworm, n = q.tries; if (seenUlt !== n + 20 && (q.t > 14 || n)) { seenUlt = n + 20; second = roll(.15 + L.evade * .8) ? q.legs : null; } const l = q.legs.at(-1), x = !l || q.back ? q.x : q.t < l.t + l.n * .4 ? l.a : l.b; if (second === q.legs && !q.over && Math.abs(f.x - x) < 1.9) { let s = !l || q.back ? (x > .6 ? 1 : x < -.6 ? -1 : f.x >= x ? 1 : -1) : f.x >= x ? 1 : -1; if (!floor(x + s * 1.8)) s = -s; const o = dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); } }
    // Lightning: a block or a jump against the zigzag. Metal: over the saw and the ball, and out of the circle of the magnet
    if (foe.state === 'ability' && foe.ab === 'zigzag' && foe.t > 2 && foe.t < 9 && d < 6.6 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .75)) { if (roll(.35)) return press('jump'); hold = 24; out.block = true; return out; } }
    const disc = w.saws.find(q => q.by !== i && !q.hit && Math.abs(q.x - f.x) < 2.6 && (q.leg ? (w.f[q.by].x - q.x) * (f.x - q.x) > 0 : (f.x - q.x) * q.vx > 0)); if (disc && f.y === 0 && !(seen.has(disc) && seenLink === disc.leg)) { seen.add(disc); seenLink = disc.leg; if (roll(L.evade * .9)) { if (roll(.5)) return press('jump'); hold = 18; out.block = true; return out; } }
    if (foe.state === 'ability' && foe.ab === 'steelball' && foe.t > 13 && !foe.last && !aloft(w, f) && d < 2.5 && (f.x - foe.x) * foe.v > 0 && foe.rest < 10 && seenGrab !== foe.swept * 7 + foe.hitN) { seenGrab = foe.swept * 7 + foe.hitN; if (roll(L.evade * .9)) { if (roll(.65)) return press('jump'); hold = 26; out.block = true; return out; } }
    if (w.scrap && w.scrap.by !== i && !w.scrap.ph && !aloft(w, f) && w.scrap.t > 40) { const q = w.scrap, u = ULTS.megamagnet, left = (q.tries ? u.again : u.snap) - q.n, n = q.tries + 40; if (left < u.lock + 4) { if (seenUlt !== n) { seenUlt = n; second = roll(.25 + L.evade * .75) ? q : null; } if (second === q && Math.abs(f.x - q.x) < u.r + .7) { let s = q.x > .6 ? 1 : q.x < -.6 ? -1 : f.x >= q.x ? 1 : -1; if (Math.abs(f.x - q.x) > .3) s = f.x >= q.x ? 1 : -1; if (!floor(q.x + s * (u.r + .4))) s = -s; const o = dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); } } }
    // Robot: over his fist or behind a block, off the belt, away from the fence, over the line and the shockwave, and behind a block when the big laser comes
    const fist = w.knuckles.find(q => q.by !== i && !q.ph && Math.abs(q.x - f.x) < 2.6 && (f.x - q.x) * q.dir > 0); if (fist && f.y === 0 && !seen.has(fist)) { seen.add(fist); if (roll(L.evade * .85)) { if (roll(.5)) return press('jump'); hold = 22; out.block = true; return out; } }
    const belt = w.belts.find(q => q.by !== i && q.t > ABILITIES.conveyor.up && q.t < ABILITIES.conveyor.up + ABILITIES.conveyor.time && (f.x - q.x) * q.dir > -.1 && (f.x - q.x) * q.dir < q.len + .2); if (belt) { if (!seen.has(belt)) { seen.add(belt); if (roll(L.evade * .9)) noted.add(belt); } if (noted.has(belt)) { const s = belt.dir; if (f.y === 0 && f.dashCd <= 0 && floor(f.x + s * 3)) { go(s); return press('dash'); } if (f.y === 0 && roll(.12)) { go(floor(f.x + s * 1.5) ? s : -s); return press('jump'); } if (floor(f.x + s * .5)) return go(s); } }
    const wire = w.fences.find(q => q.by !== i && q.t >= 4 && q.t < ABILITIES.laserfence.up + ABILITIES.laserfence.time && Math.abs(q.x - f.x) < .95); if (wire && f.y === 0) { if (!seen.has(wire)) { seen.add(wire); if (roll(.3 + L.evade)) noted.add(wire); } const s = f.x >= wire.x ? 1 : -1; if (noted.has(wire)) { if ((foe.x - wire.x) * s < 0 && roll(.10)) { go(-s); return press('jump'); } if (floor(f.x + s * .5)) return go(s); } }
    const seam = w.burns.find(q => q.by !== i && q.t > ABILITIES.lasereyes.sweep - 2 && (f.x - q.x) * q.dir > -.4 && (f.x - q.x) * q.dir < q.len + .4); if (seam && f.y === 0 && !seen.has(seam)) { seen.add(seam); if (roll(L.evade * .9)) return press('jump'); }
    const shock = w.waves.find(q => { const k = Math.abs(f.x - q.x) - q.t * ABILITIES.rocketstomp.wave.v; return q.by !== i && k > .1 && k < 1.9; }); if (shock && f.y === 0 && !seen.has(shock)) { seen.add(shock); if (roll(L.evade)) return press('jump'); }
    if (foe.state === 'ability' && foe.ab === 'megalaser' && foe.t > 34 && foe.t < 42 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(.2 + L.evade * .7)) { hold = 74; out.block = true; return out; } }
    // Nature: over the vine, away from the flower, out from under the apples, and the flytrap gets a punch or a wide berth
    const root = w.vines.find(v => v.by !== i && v.ph === 0); if (root && f.y === 0 && !seen.has(root) && (f.x - root.x) * root.dir - root.s < 2.5 && (f.x - root.x) * root.dir > root.s) { seen.add(root); if (roll(L.evade)) return press('jump'); }
    const bud = w.flowers.find(q => q.by !== i && q.t < ABILITIES.flower.open + ABILITIES.flower.time); if (bud && !aloft(w, f)) { if (!seen.has(bud) && bud.t > 12) { seen.add(bud); run2 = roll(.25 + L.evade) ? bud : null; } if (run2 === bud && Math.abs(f.x - bud.x) < ABILITIES.flower.r + .25) { let s = f.x >= bud.x ? 1 : -1; if (!floor(bud.x + s * (ABILITIES.flower.r + .3))) s = -s; const o = bud.t > 30 && dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); } }
    if (w.tree && w.tree.by !== i && !w.tree.out && !aloft(w, f)) {
      const T = ULTS.orchard, now = w.apples.filter(p => !p.done), wave = w.tree.n; if (seenUlt !== wave) { seenUlt = wave; second = roll(.15 + L.evade * .8) ? w.tree : null; }
      if (second === w.tree) { let to = 0, room = -9; for (const s of [0, -.5, .5, -1.1, 1.1, -1.7, 1.7]) { if (s && !floor(f.x + s)) continue; let r = 3 - Math.abs(s) * .12; if (!w.tree.up) r = Math.min(r, Math.abs(f.x + s - w.tree.x) - T.burst - .1); for (const p of now) r = Math.min(r, Math.abs(p.to - f.x - s) - (p.big ? T.big.reach : T.reach) - .12); if (r > room) { room = r; to = s; } } return to ? go(to > 0 ? 1 : -1) : out; }
      const big = now.find(p => p.big && Math.abs(p.to - f.x) < T.big.reach); if (big && big.t > -6 && !seen.has(big)) { seen.add(big); if (roll(L.block + .2)) { hold = 30; out.block = true; return out; } }
    }
    const jaw = w.plants.find(p => p.by !== i && Math.abs(p.x - f.x) < ABILITIES.chomper.see + .2 && p.t > ABILITIES.chomper.grow && p.t < ABILITIES.chomper.life - 20); if (jaw && !aloft(w, f)) {
      if (jaw.lunge > 3 && jaw.lunge < 9 && seenDown !== jaw.t - jaw.lunge) { seenDown = jaw.t - jaw.lunge; if (roll(L.evade)) { hold = 14; out.block = true; return out; } }
      if (!seen.has(jaw)) { seen.add(jaw); run2 = roll(.25 + L.evade * .7) ? jaw : null; } const q = (jaw.x - f.x) * (toward === 'right' ? 1 : -1); if (run2 === jaw && q > -.2 && q < 1.5 && !jaw.lunge && (wait -= 2) <= 0) { wait = L.think * .4; return press('punch'); } if (run2 === jaw && q >= 1.5 && q < 2.9) return go(jaw.x > f.x ? 1 : -1);
    }
    if (foe.state === 'ability' && foe.ab === 'swing' && foe.t > 6 && foe.t < 16 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .7)) { hold = 26; out.block = true; return out; } }
    // dolphins: get out of the circle before they dive in. A dragon: jump over the head, or block it
    const pod = w.pods.find(q => q.by !== i && q.lock); if (pod && !seen.has(pod) && pod.lock > 5) { seen.add(pod); second = roll(.2 + L.evade * .9) ? pod : null; }
    if (pod && second === pod && pod.hold < 0 && Math.abs(f.x - pod.mid) < 2.3) { const s = pod.mid * pod.dir < 1.7 ? pod.dir : -pod.dir, o = pod.lock > 8 && dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); }
    const dive = w.pods.find(q => q.by !== i && q.leg === 2 && q.k < 50); if (dive && f.y === 0 && Math.abs(f.x + dive.from) < 1.5 && (second === dive || dive.k > 20) && floor(f.x - dive.dir * .5)) return go(-dive.dir);
    const drake = w.dragons.find(q => q.by !== i && q.go && !q.rest && Math.hypot(q.x - f.x, q.y - f.y - 1) < 2.4); if (drake && f.y === 0 && seenGrab !== drake.t - drake.t % 90) { seenGrab = drake.t - drake.t % 90; if (roll(L.evade)) { if (roll(.5)) return press('jump'); hold = 26; out.block = true; return out; } }
    // a whirlpool: get away from it
    if (w.pool && w.pool.by !== i && !w.pool.up) { if (!seen.has(w.pool)) { seen.add(w.pool); second = roll(.2 + L.evade) ? w.pool : null; } if (second === w.pool) { let s = f.x >= w.pool.x ? 1 : -1; if (!floor(w.pool.x + s * 3)) s = -s; const o = f.dashCd <= 0 && floor(f.x + s * 2.9) && w.pool.t > 30 && dashTo(s); if (o) return o; return floor(f.x + s * .5) ? go(s) : out; } }
    // Fire: get out from under a sun, off burning ground, and hop or block a fireball
    if (w.suns.some(s => s.by !== i && !s.go) && !aloft(w, f)) { if (seenUlt < 0) seenUlt = roll(.25 + L.evade) ? 1 : 0; if (seenUlt === 1) { const s = f.x >= foe.x ? 1 : -1; if (d < 5 && floor(f.x + s * 2.2)) return go(s); return out; } }
    const sun = w.suns.find(s => s.by !== i && s.go); if (sun && !seen.has(sun)) { seen.add(sun); second = roll(.3 + L.evade) ? sun : null; } if (sun && second === sun && !sun.down && Math.abs(f.x - sun.to) < ULTS.sun.r + .3) { let s = f.x >= sun.to ? 1 : -1; if (!floor(sun.to + s * (ULTS.sun.r + .3))) s = -s; const o = dashTo(s); if (o) return o; return floor(f.x + s * .5) ? go(s) : out; }
    const hot = w.fires.find(q => q.by !== i && Math.abs(f.x - q.x) < q.r + .1); if (hot && !aloft(w, f) && L.evade > .2) { let s = f.x >= hot.x ? 1 : -1; if (!floor(hot.x + s * (hot.r + .4))) s = -s; if (floor(f.x + s * .5)) return go(s); }
    // Air: run from the red circle and the tornado, jump twice over the rush, send shots back
    const twist = w.twisters.find(q => q.by !== i); if (twist && !twist.hold && !seen.has(twist) && twist.t > 14) { seen.add(twist); second = roll(.3 + L.evade) ? twist : null; }
    if (twist && second === twist && !twist.done && Math.abs(f.x - twist.x) < 3.2) { let s = f.x >= twist.x ? 1 : -1; if (!twist.up && !floor(twist.x + s * 3)) s = -s; const o = (twist.up || twist.t > 44) && Math.abs(f.x - twist.x) < 2.4 && dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); }
    if (foe.state === 'ult' && foe.r.ult === 'skybreaker') { const P = ULTS.skybreaker; if (seenUlt < 0 && foe.t > P.go - 22) seenUlt = roll(.15 + L.evade) ? 1 : 0; if (seenUlt === 1) { if (!aloft(w, f)) { if (foe.t >= P.go - 18 && foe.t < P.pass) return press('jump'); } else if (f.jumps > 0 && f.vy < .06 && f.y > .4) return press('jump'); } if (foe.t < P.pass) return out; }
    const back = ready('gust'); if (back && !aloft(w, f) && [...w.balls, ...w.blades, ...w.rocks, ...w.bubbles, ...w.rings, ...w.bombs].some(o => o.by !== i && !o.held && Math.abs(o.x - f.x) < 4.2 && Math.abs(o.x - f.x) > 1.6 && !seen.has(o) && (seen.add(o), roll(L.evade * .8)))) return press(back);
    const shot = [...w.balls, ...w.blades, ...w.shards.filter(b => b.n === 2), ...w.rings.filter(b => b.n === 0)].find(b => b.by !== i && Math.abs(b.x - f.x) < 2.6 && (f.x - b.x) * b.vx > 0); if (shot && f.y === 0 && !seen.has(shot)) { seen.add(shot); if (roll(L.evade)) { if (roll(.45)) return press('jump'); hold = 16; out.block = true; return out; } }
    // the ultimate: use it when it can land, and be in the air when theirs does
    const U = ULTS[f.r.ult], QU = ULTS[foe.r.ult]; if (foe.state === 'ult' && foe.r.ult === 'quake' && !aloft(w, f)) { if (seenUlt < 0 && foe.t > QU.land - 18) seenUlt = roll(.15 + L.evade) ? 1 : 0; if (seenUlt === 1 && foe.t >= QU.land - 14) return press('jump'); return out; } if (foe.state !== 'ult') seenUlt = -1;
    if (f.ult >= U.need && !aloft(w, foe) && !['down', 'getup', 'ko', 'launch'].includes(foe.state) && over(w, f.x, -.4) && d < (['sun', 'skybreaker', 'blizzard', 'titan', 'orchard', 'eruption', 'sandworm', 'thundergod', 'megamagnet', 'mechsuit'].includes(f.r.ult) ? 7 : U.drift ? U.drift + U.r : U.grasp) && roll(.012 + L.ability * .02)) return press('ult');
    if (plan === 'leap' || plan === 'drop') {
      const b = plan === 'drop' && (ready('boulder') || ready('fireball') || ready('blade') || ready('shards') || roll(.5) && ready('vapor') || ready('rings') || ready('vapor') || ready('lavafist') || ready('tunnel') || ready('zap') || ready('sawblade') || roll(.5) && ready('zigzag') || roll(.4) && ready('steelball')); if (f.y > .8 && f.vy < .06 && over(w, f.x, -.2)) { const was = plan; plan = 'near'; if (was === 'leap') return press('punch'); if (b) return press(b); }
      if (plan !== 'near') { out[toward] = plan === 'leap'; if (plan === 'leap' && !floor(f.x + (toward === 'right' ? 2.6 : -2.6))) { plan = 'near'; return out; } out.jump = f.y === 0 && !f.prev.jump; return out; }
    }
    // a red circle under us: get out of it
    const hill = w.hills.find(h => h.by !== i && !h.up); if (hill && !seen.has(hill) && hill.t > 14) { seen.add(hill); run = roll(.3 + L.evade * .9) ? hill : null; }
    if (run) { if (!w.hills.includes(run) || run.up || Math.abs(f.x - run.x) > run.r + .5) run = null; else { let s = f.x >= run.x ? 1 : -1; if (!floor(run.x + s * (run.r + .5))) s = -s; if (run.t > 40 && Math.abs(f.x - run.x) < run.r && !(foe.x > f.x === s > 0 && d < 3)) { const o = dashTo(s); if (o) return o; } return floor(f.x + s * .5) ? go(s) : out; } }
    // boulders: hop over a rolling one, or block it
    const rock = w.rocks.find(r => r.by !== i && !r.held && Math.abs(r.x - f.x) < (r.air ? 3.6 : 2.6) && (f.x - r.x) * r.vx > 0); if (rock && f.y === 0 && !seen.has(rock)) { seen.add(rock); if (roll(L.evade)) { if (!rock.air && roll(.7)) return press('jump'); hold = 24; out.block = true; return out; } }
    const ball = w.bubbles.find(b => b.by !== i && Math.abs(b.x - f.x) < 1.9 && (f.x - b.x) * b.dir > 0); if (ball && f.y === 0 && !seen.has(ball)) { seen.add(ball); if (roll(L.evade)) { if (roll(.3)) return press('jump'); hold = 22; out.block = true; return out; } }
    if (foe.state === 'ability' && (foe.ab === 'beam' || foe.ab === 'whip' || foe.ab === 'flames' && d < 3.4) && foe.t < 12 && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .8)) { hold = foe.ab === 'beam' ? 60 : foe.ab === 'flames' ? 70 : 22; out.block = true; return out; } }
    const line = w.lines.find(l => l.by !== i && (f.x - l.x) * l.dir > 0); if (line && !seen.has(line)) { seen.add(line); if (roll(L.evade)) { if (d < 2.4 && roll(.4)) return press('jump'); hold = 34; out.block = true; return out; } }
    if (foe.state === 'ability' && foe.ab === 'grab' && !foe.caught && foe.t > 5 && foe.t < 14 && d < 4.5 && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade)) return press('jump'); }
    if (foe.state === 'ability' && foe.ab === 'blaze' && foe.t < 9 && d < 5.5 && !aloft(w, f) && seenGrab !== foe.hitN + w.frame - foe.t) { seenGrab = foe.hitN + w.frame - foe.t; if (roll(L.evade * .8)) { if (roll(.5)) return press('jump'); hold = 24; out.block = true; return out; } }
    if (foe.state === 'down' && !foe.safe && seenDown !== foe.hitN) { seenDown = foe.hitN; const l = kit(FLOOR, 1.7); if (l.length && roll(L.ability * .5)) return press(any(l)); }       // straight into the next one while they are down
    if (--wait <= 0) {
      wait = L.think * (.6 + random() * .8);
      const float = foe.state === 'bubble', down = ['launch', 'down', 'getup', 'ko'].includes(foe.state), shut = w.hills.some(h => h.up && (h.x - f.x) * (h.x - foe.x) < 0);
      if (!down && !shut) {
        const list = kitOf(f).map((id, n) => [id, n]).filter(([id, n]) => { const a = ABILITIES[id]; if (id === 'ironskin' && f.plate > 0) return f.cds[n] <= 0 && d < ABILITIES.platebreak.range[1] - .3 && (f.plate < 100 || foe.state !== 'attack' && roll(.12)); if (id === 'thunderfists' && f.fists > 0) return false; return f.cds[n] <= 0 && !(foe.veil && SHOTS.includes(id)) && !(id === 'bomb' && w.clouds.some(c => c.by === i && !c.trail && c.t < c.time)) && !(id === 'chomper' && w.plants.some(p => p.by === i)) && !(float && (id === 'bubble' || id === 'grab' || id === 'prison' || id === 'vine' || id === 'claw')) && !(id === 'laserfence' && !over(w, foe.x + (toward === 'right' ? 1.2 : -1.2), 0)) && d >= a.range[0] && d <= a.range[1] && !(id === 'grab' && foe.y > .8) && !(id === 'gust' && over(w, foe.x + (toward === 'right' ? 4 : -4), 0) && !roll(.3)); });
        if (list.length && roll(L.ability * .5) && !((f.murk > 0 || f.grit > 0) && d > 1.8 && roll(.2))) { const pick = list.length > 1 && roll(.5) ? list.filter(([id]) => id !== 'mountain' && id !== 'dolphins' && id !== 'dragon' && id !== 'tornado' && id !== 'icequake' && id !== 'phantom' && id !== 'flower' && id !== 'meteors' && id !== 'sandstorm' && id !== 'bigstorm' && id !== 'anvil' && id !== 'claw' && id !== 'megalaser') : list, [id, n] = pick[Math.floor(random() * pick.length)]; if ((id === 'boulder' || id === 'fireball' || id === 'blade' || id === 'shards' || id === 'rings' || id === 'vapor' || id === 'lavafist' || id === 'tunnel' || id === 'zap' || id === 'sawblade' || id === 'rocketfist') && roll(.3)) { plan = 'drop'; return out; } return press('a' + (n + 1)); }
      }
      if (!down && d < 2.1 && f.guard > 70 && roll(L.block)) { hold = 16 + random() * 28; out.block = true; return out; }
      if (!down && d < (f.mech > 0 ? 2.25 : 1.74) && roll(L.attack)) return press('punch');
      if (!down && d > 2 && d < 3.2 && roll(.1)) plan = 'leap';
      else plan = down ? (d < 1.5 ? 'hold' : roll(L.attack * .6) ? 'near' : 'hold') : d > 1.6 ? (roll(.85) ? 'near' : 'hold') : (roll(.25) ? 'back' : 'near');
    }
    // walk, but never blindly over an edge
    const walk = s => { if (floor(f.x + s * .55)) { if (plan === 'near' && d > 4.5 && roll(.02 * L.attack)) { const o = dashTo(s); if (o) return; } go(s); } };
    if (plan === 'near' && d > 1.45) walk(toward === 'right' ? 1 : -1);
    if (plan === 'back') walk(away === 'right' ? 1 : -1);
    return out;
  };
}
