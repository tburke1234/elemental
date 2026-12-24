// The computer opponent. It presses the same buttons a player does and gets no extra stats.
import { ABILITIES, ESCAPE_STEPS, ULTS } from './data.js';
import { gap, other, nextHit, over, aloft, footing } from './sim.js';

export const LEVELS = {
  easy: { label: 'Easy', think: 34, link: .7, evade: .12, escape: .1, ability: .3, attack: .5, block: .08, save: .6 },
  normal: { label: 'Normal', think: 20, link: .87, evade: .36, escape: .35, ability: .5, attack: .72, block: .18, save: .85 },
  hard: { label: 'Hard', think: 10, link: .97, evade: .66, escape: .7, ability: .8, attack: .9, block: .24, save: .97 },
};
// what to throw in after the third punch, at someone in the air, and at someone who is lying there or getting up
const AFTER = ['spikes', 'blink', 'grab', 'gust', 'bubble', 'blaze', 'prison'], CATCH = ['fireball', 'blade', 'blink', 'bubble', 'prison', 'shards'], FLOOR = ['whip', 'spikes', 'boulder', 'blink', 'grab', 'blaze', 'prison'];
export function makeBot(level, random = Math.random) {
  const L = LEVELS[level], roll = p => random() < p;
  let wait = 20, plan = 'near', seen = new WeakSet(), seenGrab = -1, seenHit = -1, seenLink = -1, seenDown = -1, lastPress = 0, hold = 0, run = null, seenUlt = -1, saved = null, stop = 60, second = null;
  return (w, i) => {
    const f = w.f[i], foe = other(w, f), d = gap(f, foe), out = {}, toward = foe.x > f.x ? 'right' : 'left', away = toward === 'right' ? 'left' : 'right';
    if (lastPress) { lastPress = 0; return out; }    // let go between presses
    const press = b => { out[b] = true; lastPress = 1; return out; }, ready = id => { const n = f.r.abilities.indexOf(id); return n >= 0 && f.cds[n] <= 0 && 'a' + (n + 1); };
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
    // Ice: someone frozen can't do a thing, so go and get them. A wall: blow up your own when they are behind it, knock theirs down or jump over it
    const wall = w.walls.find(q => (q.x - f.x) * (q.x - foe.x) < 0 && q.k > .9), own = w.walls.some(q => q.by === i), blow = own && w.walls.find(q => q.by === i).k > .9 && ready('barrier');
    if (wall && wall.by === i && blow && Math.abs(foe.x - wall.x) < 4.5 && foe.state !== 'down' && roll(foe.state === 'frozen' ? .2 : Math.abs(foe.x - wall.x) < 1.9 ? .10 * L.attack : .02)) return press(blow);
    if (wall && wall.by !== i && !aloft(w, f) && Math.abs(wall.x - f.x) < 1.6 && roll(.04 + .06 * L.attack)) return press(roll(.6) ? 'punch' : 'jump');
    if (foe.state === 'frozen' && !wall && !aloft(w, f)) { if (d > 1.62) return go(toward === 'right' ? 1 : -1); if ((wait -= 2) <= 0) { wait = L.think * .5; return press('punch'); } return out; }
    if (f.skate > 0 && f.dashCd <= 0 && d < 3.1 && d > 1.1 && !['launch', 'down', 'getup', 'ko', 'frozen'].includes(foe.state) && floor(foe.x + (toward === 'right' ? 1.6 : -1.6)) && roll(.05 + L.attack * .07)) { out[toward] = true; return press('dash'); }
    const cell = w.prisons.find(q => q.by !== i && !q.up); if (cell && !aloft(w, f) && Math.abs(f.x - cell.x) < 1.2 && cell.t > 6 && !seen.has(cell)) { seen.add(cell); if (roll(L.evade)) { const s = f.x >= cell.x ? 1 : -1, o = dashTo(floor(f.x + s * 3) ? s : -s); if (o) return o; return press('jump'); } }
    const snow = w.storm; if (snow && snow.by !== i && snow.t < ULTS.blizzard.time) { if (!seen.has(snow)) { seen.add(snow); second = roll(.3 + L.evade) ? snow : null; } if (second === snow && Math.abs(f.x - snow.x) < ULTS.blizzard.r + .3) { let s = f.x >= snow.x ? 1 : -1; if (!floor(snow.x + s * (ULTS.blizzard.r + .4))) s = -s; const o = dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); } }
    const cover = !own && ready('barrier'); if (cover && !aloft(w, f) && [...w.balls, ...w.blades, ...w.rocks, ...w.shards].some(o => o.by !== i && !o.held && Math.abs(o.x - f.x) < 5 && Math.abs(o.x - f.x) > 2.8 && !seen.has(o) && (seen.add(o), roll(L.evade * .5)))) return press(cover);
    // a shark: when the fin goes under, dash. A dragon: jump over the head, or block it
    const fin = w.sharks.find(q => q.by !== i && q.phase === 'under'); if (fin && !seen.has(fin) && fin.k > 5) { seen.add(fin); second = roll(.2 + L.evade * .9) ? fin : null; }
    if (fin && second === fin && Math.abs(f.x - fin.x) < 2.2) { let s = -fin.dir; if (!floor(fin.x + s * 2.4)) s = -s; const o = fin.k > 8 && dashTo(s); if (o) return o; if (floor(f.x + s * .5)) return go(s); }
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
    const back = ready('gust'); if (back && !aloft(w, f) && [...w.balls, ...w.blades, ...w.rocks, ...w.bubbles].some(o => o.by !== i && !o.held && Math.abs(o.x - f.x) < 4.2 && Math.abs(o.x - f.x) > 1.6 && !seen.has(o) && (seen.add(o), roll(L.evade * .8)))) return press(back);
    const shot = [...w.balls, ...w.blades, ...w.shards.filter(b => b.n === 2)].find(b => b.by !== i && Math.abs(b.x - f.x) < 2.6 && (f.x - b.x) * b.vx > 0); if (shot && f.y === 0 && !seen.has(shot)) { seen.add(shot); if (roll(L.evade)) { if (roll(.45)) return press('jump'); hold = 16; out.block = true; return out; } }
    // the ultimate: use it when it can land, and be in the air when theirs does
    const U = ULTS[f.r.ult], QU = ULTS[foe.r.ult]; if (foe.state === 'ult' && foe.r.ult === 'quake' && !aloft(w, f)) { if (seenUlt < 0 && foe.t > QU.land - 18) seenUlt = roll(.15 + L.evade) ? 1 : 0; if (seenUlt === 1 && foe.t >= QU.land - 14) return press('jump'); return out; } if (foe.state !== 'ult') seenUlt = -1;
    if (f.ult >= U.need && !aloft(w, foe) && !['down', 'getup', 'ko', 'launch'].includes(foe.state) && over(w, f.x, -.4) && d < (['sun', 'skybreaker', 'blizzard'].includes(f.r.ult) ? 7 : U.drift ? U.drift + U.r : U.grasp) && roll(.012 + L.ability * .02)) return press('ult');
    if (plan === 'leap' || plan === 'drop') {
      const b = plan === 'drop' && (ready('boulder') || ready('fireball') || ready('blade') || ready('shards')); if (f.y > .8 && f.vy < .06 && over(w, f.x, -.2)) { const was = plan; plan = 'near'; if (was === 'leap') return press('punch'); if (b) return press(b); }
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
        const list = f.r.abilities.map((id, n) => [id, n]).filter(([id, n]) => { const a = ABILITIES[id]; return f.cds[n] <= 0 && !(float && (id === 'bubble' || id === 'grab' || id === 'prison')) && !(id === 'barrier' && own) && !(id === 'skates' && f.skate > 0) && d >= a.range[0] && d <= a.range[1] && !(id === 'grab' && foe.y > .8) && !(id === 'gust' && over(w, foe.x + (toward === 'right' ? 4 : -4), 0) && !roll(.3)); });
        if (list.length && roll(L.ability * .5)) { const pick = list.length > 1 && roll(.5) ? list.filter(([id]) => id !== 'mountain' && id !== 'shark' && id !== 'dragon' && id !== 'tornado') : list, [id, n] = pick[Math.floor(random() * pick.length)]; if ((id === 'boulder' || id === 'fireball' || id === 'blade' || id === 'shards') && roll(.3)) { plan = 'drop'; return out; } return press('a' + (n + 1)); }
      }
      if (!down && d < 2.1 && f.guard > 70 && roll(L.block)) { hold = 16 + random() * 28; out.block = true; return out; }
      if (!down && d < 1.74 && roll(L.attack)) return press('punch');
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
