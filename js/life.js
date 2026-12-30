// What makes him feel alive on top of his poses: weight that swings through after every move, squash and stretch, fists that
// swell as they strike, eyes that blink and wince, and a list of things he just did with his feet, so that main.js can kick up the dust.
// Nothing here touches the rules.
import { blank, RUN } from './poses.js';

// how each part of him follows through. part: speed of the spring, how much of the motion it carries on, how far at most
const SPRING = {
  hx: [30, .10, .10], hy: [30, .12, .09], hp: [25, .20, .26], ht: [24, .22, .40], hr: [22, .3, .2],
  sp: [21, .28, .30], st: [21, .26, .30], sr: [21, .3, .2], cp: [18, .32, .34], ct: [18, .28, .38], cr: [18, .34, .24],
  dp: [15, .40, .42], dt: [15, .40, .46], dr: [14, .44, .34],
  nx: [23, .16, .24], ny: [21, .20, .28], nz: [21, .20, .26], fx: [23, .16, .24], fy: [21, .20, .28], fz: [21, .20, .26],
}, PARTS = Object.keys(SPRING), LOOSE = .40;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
// when a fist is swollen: animation -> [from, full, until, gone, how much, which hand (N, F, or B for both)], in frames of the animation
const FISTS = {
  jab: [3, 5.4, 8, 14, .42, 'F'], cross: [3.4, 6, 10, 17, .55, 'N'], hook: [5, 8, 13, 22, .72, 'F'], upper: [5.4, 8.4, 17, 27, .95, 'N'],
  ajab: [2, 4.4, 8, 14, .45, 'F'], across: [2, 4.4, 8, 14, .55, 'N'], ahook: [3.4, 6.4, 11, 19, .72, 'F'], aslam: [4, 8, 16, 24, .95, 'B'], dive: [4, 8, 999, 999, .75, 'N'],
  spikes: [8, 15, 26, 42, .55, 'N'], icequake: [10, 23, 38, 54, .75, 'B'], ult: [20, 60, 88, 104, .8, 'B'], blink: [11, 16, 26, 38, .6, 'N'], dolphins: [10, 21, 34, 50, .45, 'N'], phantomEnd: [68, 75, 90, 102, .7, 'N'], fists: [10, 15, 40, 56, .16, 'B'],
  lavafist: [6, 12, 40, 47, .30, 'N'], lavafistAir: [6, 12, 40, 47, .30, 'N'], lavastomp: [4, 10, 24, 36, .30, 'B'], meteors: [6, 14, 36, 50, .55, 'B'], eruption: [12, 36, 60, 73, .8, 'B'], sandball: [5, 12, 28, 38, .5, 'B'], sandstorm: [8, 16, 34, 44, .5, 'B'], tunnelUp: [0, 2, 12, 22, .95, 'N'],
  zap: [2, 5, 14, 24, .55, 'N'], zapAir: [2, 5, 14, 24, .55, 'N'], thunderfists: [12, 21, 32, 41, .6, 'B'], bigstorm: [9, 16, 32, 44, .6, 'N'], sawblade: [7, 12, 20, 30, .5, 'N'], sawbladeAir: [5, 9, 18, 28, .5, 'N'], ironskin: [6, 15, 20, 26, .4, 'B'], platebreak: [3, 9, 20, 32, .5, 'B'], anvil: [6, 13, 24, 34, .5, 'N'],
  conveyor: [8, 13, 22, 32, .5, 'N'], laserfence: [8, 14, 24, 34, .4, 'B'], fistback: [0, 2, 7, 13, .4, 'N'], sneakup: [0, 1, 9, 17, .8, 'N'], shadowhand: [24, 29, 34, 40, .5, 'N'], nightend: [0, 1, 9, 18, .8, 'F'], rocketstomp: [2, 10, 50, 70, .1, 'B'],
}, STRETCH = { mirrorshards: [15, .16], mirrorshardsAir: [11, .14], mirrorburst: [1, .16], mirrorout: [6, .18], lightend: [2, .10], dimcall: [20, .16], dimend: [2, .14], jab: [5, .10], cross: [6, .15], hook: [8, .16], upper: [8, -.10], ajab: [4, .10], across: [4, .14], ahook: [6, .14], gust: [12, .14], blade: [8, .12], fireball: [10, .10], shards: [11, .10], bomb: [11, .10], phantomEnd: [75, .16], lavafist: [14, .16], lavafistAir: [14, .16], lavastomp: [16, .16], lavacombo: [58, -.12], tunnelUp: [3, -.10], tunnel: [7, .14], sandball: [20, .12], sandstorm: [22, .12], zap: [4, .18], zapAir: [4, .16], thunderfists: [20, -.14], sawblade: [11, .14], sawbladeAir: [8, .12], platebreak: [8, -.14], anvil: [22, .10], zigzag: [6, .20], rocketfist: [10, .18], rocketfistAir: [8, .16], conveyor: [12, -.12], laserfence: [14, -.12], smash0: [8, .12], smash1: [8, .12], smash2: [10, .12], smash3: [12, -.12], rocketstomp: [60, -.20], fistback: [1, -.08], sneakup: [2, -.18], clone: [14, -.12], shadowhand: [13, .10], wisp: [13, .12], wispAir: [11, .12], nightend: [2, .16], scrapring: [12, -.14], polarpull: [11, .14], polarpullAir: [9, .12], polarpush: [8, .18], polarpushAir: [7, .16], mindgrab: [16, .10], mindslam: [3, .16], mindthrow: [4, .16], implosion: [95, .14], slimehat: [12, .12], slimehatAir: [10, .10], cobra: [12, -.14], poisonpool: [14, .16], poisonpoolAir: [10, .16], poisoncloud: [14, .12], poisoncloudAir: [12, .10] };

export class Life {
  constructor(golem) {
    this.g = golem; this.out = blank(); this.was = blank(); this.v = {}; this.o = {}; this.ov = {}; for (const k of PARTS) this.v[k] = this.o[k] = this.ov[k] = 0;
    this.tall = 1; this.tallV = 0; this.pull = 0; this.pullV = 0; this.squat = 0; this.squatV = 0; this.lean = 0; this.grow = { N: 0, F: 0 }; this.shock = 0; this.side = 1; this.cues = [];
    this.blink = 2 + Math.random() * 3; this.lid = 1; this.wide = 0; this.air = false; this.vy = 0; this.x = this.y = null; this.run = 0; this.idle = 0; this.stop = 9; this.step = 0; this.fid = null; this.clean = true;
  }
  /** Nothing carries over from here: a new round, a new place. */
  reset() { for (const k of PARTS) this.v[k] = this.o[k] = this.ov[k] = 0; this.tall = 1; this.tallV = this.pull = this.pullV = this.squat = this.squatV = this.lean = this.shock = this.run = this.idle = this.vy = 0; this.grow.N = this.grow.F = 0; this.stop = 9; this.fid = null; this.x = this.y = null; this.air = false; this.clean = true; this.cues.length = 0; }
  /** He was hit this hard: 1 for a jab, 3 for the last blow of a combo. */
  hit(k) { this.shock = Math.max(this.shock, .045 + .03 * k); this.pullV -= 1.6 * k; this.lid = .2; this.blink = 1.2; }

  /** Which of the quiet animations plays, for somebody who only stands or runs. null: the usual one. */
  quiet(f, name, dt) {
    if (name === 'walkF') this.run += dt; else if (name !== 'idle') this.run = 0; if (name !== 'idle') { this.idle = 0; this.fid = null; this.stop = name === 'walkF' ? 0 : 9; return null; }
    if (this.stop === 0 && this.run > .22) { this.stop = .0001; this.cues.push(['skid', f.face]); } this.run = 0; if (this.stop < .34) { this.stop = this.stop ? this.stop + dt : 9; if (this.stop < .34) return ['skid', this.stop * 60, 4]; }
    this.idle += dt; if (this.show === false) return null;
    if (!this.fid && this.idle > 5) { this.fid = { name: Math.random() < .55 ? 'fists' : 'neck', t: 0 }; } if (this.fid) { const q = this.fid, was = q.t; q.t += dt * 60; if (q.name === 'fists') for (const at of [15, 35]) if (was < at && q.t >= at) this.cues.push(['clap']); if (q.t >= 66) { this.fid = null; this.idle = Math.random() * 1.5; return null; } return [q.name, q.t, 8]; }
    return null;
  }

  /** pose: where he should be. Returns where he is, with everything that lags behind and swings past it. */
  tick(f, pose, dt, x, y, name, at) {
    const o = Object.assign(this.out, pose), g = this.g, face = f.face; if (dt <= 0) dt = 1e-4; if (this.x === null) { this.x = x; this.y = y; }
    let vx = (x - this.x) / dt * face, vy = (y - this.y) / dt; const jumped = Math.abs(x - this.x) > 1.2 || Math.abs(y - this.y) > 1.5; if (jumped) { vx = 0; vy = this.vy; } this.x = x; this.y = y; vx = clamp(vx, -16, 16); vy = clamp(vy, -22, 16);
    const floor = f.y <= .001 && Math.abs(f.x) <= 6.35, held = f.state === 'held' || f.state === 'bubble' || f.state === 'frozen', flying = f.state === 'launch' || f.state === 'ko', lying = f.state === 'down' || f.state === 'getup';
    // ---- leaving the ground and coming back to it
    if (!floor && !this.air) { this.air = true; if (vy > 2 && !held) { this.tallV += flying ? 1.6 : 3.4; this.squat = 0; } }
    else if (floor && this.air) { this.air = false; if (!held) { const k = clamp(-this.vy / 9, .25, 1.6); if (!lying && !flying) { this.squatV += 9 * k; this.tallV -= 2.6 * k; this.cues.push(['land', k]); } else this.tallV -= 3.2 * k; } }
    this.vy = vy;
    // ---- springs, in small steps so that a slow phone gets the same motion
    const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n, still = held && f.state === 'frozen', first = this.clean; this.clean = false; const dash = name === 'dash' ? .22 : name === 'adash' ? .26 : name === 'bdash' ? .06 : 0, S = STRETCH[name], long = dash + (S && at >= S[0] - 1.5 && at < S[0] + 3 ? S[1] : 0), up = floor || held ? 1 : 1 + clamp((Math.abs(vy) - 3) * .012, 0, flying ? .06 : .12);
    for (const k of PARTS) { const v = first || jumped ? 0 : (pose[k] - this.was[k]) / dt, s = SPRING[k], dv = clamp(v - this.v[k], -14, 14); this.v[k] = v; if (!still) this.ov[k] -= s[1] * dv; this.was[k] = pose[k]; }
    for (let i = 0; i < n; i++) {
      for (const k of PARTS) { const s = SPRING[k], w = s[0]; this.ov[k] += (-w * w * this.o[k] - 2 * LOOSE * w * this.ov[k]) * h; this.o[k] += this.ov[k] * h; if (this.o[k] > s[2]) { this.o[k] = s[2]; this.ov[k] = Math.min(0, this.ov[k]); } else if (this.o[k] < -s[2]) { this.o[k] = -s[2]; this.ov[k] = Math.max(0, this.ov[k]); } }
      this.tallV += (-820 * (this.tall - up) - 21 * this.tallV) * h; this.tall += this.tallV * h; this.pullV += (-900 * (this.pull - long) - 30 * this.pullV) * h; this.pull += this.pullV * h; this.squatV += (-300 * this.squat - 21 * this.squatV) * h; this.squat += this.squatV * h;
    }
    if (still) for (const k of PARTS) this.o[k] = this.ov[k] = 0;
    for (const k of PARTS) o[k] += this.o[k];
    // he leans into the way he flies, and hangs back when he drifts the other way
    const lean = name === 'jump' ? clamp(vx * .045, -.20, .24) : 0; this.lean += (lean - this.lean) * (1 - Math.exp(-9 * dt)); o.rp += this.lean;
    // knees and arms take up the landing
    const q = clamp(this.squat, -.12, .55); if (Math.abs(q) > .002 && floor && !lying) { o.hy -= q * .62; o.hp += q * .60; o.sp += q * .22; o.ny -= q * .55; o.fy -= q * .55; o.nz += q * .35; o.fz -= q * .35; o.nk += Math.max(0, q) * .5; o.fk += Math.max(0, q) * .5; o.dp -= q * .5; o.hy = Math.max(.40, o.hy); }
    o.tall = clamp(this.tall, .78, 1.2); o.pull = clamp(this.pull, -.12, .28);
    // ---- fists
    const F = FISTS[name]; for (const s of ['N', 'F']) { let k = 0; if (F && (F[5] === s || F[5] === 'B')) k = F[4] * (at < F[1] ? ease((at - F[0]) / (F[1] - F[0])) : 1 - ease((at - F[2]) / (F[3] - F[2]))); this.grow[s] += (k - this.grow[s]) * (1 - Math.exp(-(k > this.grow[s] ? 60 : 24) * dt)); }
    // ---- eyes
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3.6; const hurt = f.state === 'hit' || f.state === 'held' && f.t < 30, dazed = f.state === 'down' || f.state === 'ko', mad = f.state === 'attack' || f.state === 'ability' || f.state === 'ult' || f.state === 'dash', shut = hurt ? .28 : dazed ? .12 : this.blink < .11 ? .1 : mad ? .72 : 1; this.lid += (shut - this.lid) * (1 - Math.exp(-38 * dt)); this.wide += ((flying && f.state !== 'ko' || f.state === 'bubble' ? .55 : 0) - this.wide) * (1 - Math.exp(-14 * dt));
    g.eyes.forEach((e, i) => { const s = i ? -1 : 1; e.scale.set(1 + this.wide * .25 + (mad ? .12 : 0), this.lid * (1 + this.wide), 1); e.rotation.z = -s * (.18 + (mad ? .16 : 0) - .30 * this.wide); });
    // ---- feet: a cue each time one comes down
    if (name === 'walkF' || name === 'walkB') { const s = Math.floor(f.walk / (name === 'walkF' ? RUN / 2 : .8) + (name === 'walkF' ? .04 : 0)); if (s !== this.step) { this.step = s; this.cues.push(['step', name === 'walkF' ? 1 : 0]); } }
    // ---- shaking on the spot while the blow lands
    this.shock *= Math.exp(-15 * dt); this.side = -this.side; if (this.cues.length > 8) this.cues.splice(0, 4); return o;
  }
  get shake() { return this.shock > .004 ? this.side * this.shock : 0; }
}
