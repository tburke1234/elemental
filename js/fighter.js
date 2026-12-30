// Puts the golem into the fight: turns the state of a fighter in sim.js into a pose, and blends between poses.
import * as THREE from 'three';
import { Golem } from './golem.js';
import { blank, evalPose, blendPose, ANIM } from './poses.js';
import { Life } from './life.js';
import { ABILITIES, DOWN, ELEMENTS, RULES, ULTS } from './data.js';

// The eight blows of the combo: animation and the frame it connects on.
const BLOWS = [['jab', 6], ['cross', 7], ['hook', 9], ['upper', 9], ['ajab', 5], ['across', 5], ['ahook', 7], ['aslam', 9]];
const SMASHED = [8, 8, 10, 12];                  // the four blows of the mech
const AIRS = new Set(['scrapring', 'scrapshot', 'polarpull', 'polarpush', 'mindgrab', 'slimehat', 'poisonpool', 'poisoncloud', 'mirrorshards', 'mirrorshield', 'lightbeam']);
const last = a => ANIM[a][ANIM[a].length - 1][0], HALF = Math.PI / 2;

/** Which animation a state shows, how far into it, and how fast to blend into it (steps). */
function show(f, o) {
  switch (f.state) {
    case 'attack': {
      const m = f.move; if (m.kind === 'dive') return ['dive', f.t, 4]; if (f.mech > 0) { const a = 'smash' + m.step, hit = SMASHED[m.step]; return [a, f.t < m.startup ? f.t / m.startup * hit : hit + (f.t - m.startup) / (m.active + m.recovery) * (last(a) - hit), 4]; }
      const [a, hit] = BLOWS[m.step], end = m.active + m.recovery;
      return [a, f.t < m.startup ? f.t / m.startup * hit : hit + (f.t - m.startup) / end * (last(a) - hit), 4];
    }
    case 'ability': if (f.ab === 'mirrorstep' || f.ab === 'mirrorback') { const A = ABILITIES[f.ab], t = f.t - A.in - A.away; return t < 0 ? ['mirrorstep', f.t, 2] : [A.hit && !f.path?.run ? 'mirrorout' : 'mirrorhome', t, 1]; } if (f.path?.end && (f.ab === 'mirrorshield' || f.ab === 'lightbeam')) return [f.ab === 'lightbeam' ? 'lightend' : 'mirrorburst', f.t - f.path.end + ABILITIES[f.ab].after, 2]; if (f.ab === 'zigzag' && f.last && !f.gone) return ['zigzagEnd', f.t - f.last, 2]; if (f.ab === 'steelball' && f.last) return ['ballEnd', f.t - f.last, 2]; if (f.ab === 'rocketfist' && f.last) return ['fistback', f.t - f.last, 2]; if (f.ab === 'rocketfist' && f.t > 30) return ['fistwait', f.t, 5]; if (f.ab === 'mindgrab' && o.mind) return o.mind.n < 0 ? ['mindhold', f.t, 5] : [o.mind.way ? 'mindthrow' : 'mindslam', o.mind.n, 2]; if (f.ab === 'scrapshot' && f.last) return ['scrapend', f.t - f.last, 3]; if (f.ab === 'sneak') return f.path?.up && f.t >= f.path.up ? ['sneakup', f.t - f.path.up, 1] : ['sneak', f.t, 3]; return [f.air && (f.ab === 'sawblade' || f.ab === 'zap' || f.ab === 'rocketfist' || f.ab === 'wisp' || AIRS.has(f.ab)) ? f.ab + 'Air' : f.air && f.ab === 'boulder' ? 'boulderAir' : f.air && f.ab === 'beam' ? 'beamAir' : f.air && f.ab === 'fireball' ? 'fireballAir' : f.air && f.ab === 'blade' ? 'bladeAir' : f.air && f.ab === 'shards' ? 'shardsAir' : f.air && ['rings', 'bomb', 'vapor', 'lavafist'].includes(f.ab) ? f.ab + 'Air' : f.ab === 'tunnel' && f.t > 10 && !f.gone ? 'tunnelUp' : f.ab === 'tunnel' && f.dive ? 'tunnelAir' : f.ab === 'phantom' && f.swept === 'hit' ? 'phantomEnd' : f.ab === 'lavacombo' ? f.caught ? 'lavacombo' : f.swept ? 'lavamiss' : 'lavarush' : f.ab === 'grab' && f.caught ? 'slam' : f.ab === 'glacier' ? 'spikes' : f.ab === 'vine' && f.caught ? 'haul' : f.ab === 'vine' && f.swept === 'home' ? 'vineEnd' : f.ab, f.ab === 'tunnel' && f.t > 10 && !f.gone || f.ab === 'lavacombo' && f.swept && !f.caught ? f.t - (f.last || 0) : f.t, f.ab === 'tunnel' || f.ab === 'lavacombo' ? 2 : 4];
    case 'guard': return o.blocked < 14 ? ['blockHit', o.blocked, 3] : ['block', f.t, 4];
    case 'hit': if (f.scare) return ['scared', o.time * 60, 9]; if (f.flat > 0) return ['flat', f.t, 2]; if (f.shock > 0) return ['shocked', o.time * 60, 2]; if (f.tow) return ['tow', f.t, 4]; return f.stun > 40 ? ['stagger', f.t, 3] : [f.hitStep === 2 ? 'hitM' : f.hitStep === 1 ? 'hitL' : 'hitH', f.t / f.stun * 26, 3];
    case 'held': return ['held', f.t, 4];
    case 'launch': if (f.grip === 13 && o.dim) return o.dim.ph === 1 ? ['air', o.dim.m, 5] : [o.dim.hits && !o.dim.ph ? 'plastered' : 'lifted', o.time * 60, o.dim.ph ? 8 : 3]; if (f.grip) return [f.grip === 1 || f.grip === 4 ? 'clump' : f.grip === 3 ? 'shocked' : f.grip === 5 ? 'clawed' : f.grip === 6 ? 'clutched' : f.grip === 7 ? 'swarmed' : f.grip === 8 ? 'lifted' : f.grip === 10 ? 'pressed' : f.grip === 11 ? 'jellied' : f.grip === 12 ? 'plastered' : 'dangle', o.time * 60, f.grip === 3 ? 2 : 6]; return f.slammed ? ['spiked', f.t, 3] : f.juggle && f.hitStep >= 0 ? ['juggle', f.t, 2] : [f.spin ? 'spin' : 'air', f.t, 4];
    case 'ko': return f.y > 0 || f.t < 4 ? [f.spin ? 'spin' : 'air', f.t, 4] : ['down', f.t, 3];
    case 'down': return ['down', f.t, 5];
    case 'getup': return ['getup', f.t * 26 / DOWN.rise, 4];
    case 'dash': return [f.dashDir * f.face > 0 ? f.y > 0 ? 'adash' : 'dash' : 'bdash', f.t, 2];
    case 'ult': if (f.r.ult === 'mirrordimension') { const q = o.dim; return !q ? ['dimcall', f.t, 3] : q.ph > 2 ? ['dimend', q.m, 1] : q.ph === 2 ? ['dimclench', q.m, 4] : q.k && q.since < 46 ? [q.k === 2 ? 'dimflip' : q.front ? 'dimfront' : 'dimback', q.since, 3] : ['dimfloat', q.n, 9]; } if (f.r.ult === 'nightswarm') return o.nightN >= 0 ? ['nightend', o.nightN, 1] : ['nightcall', f.t, 3]; if (f.r.ult === 'twinserpents') return ['vipers', o.vip >= 0 ? o.vip : f.t, 6]; return [{ whirlpool: 'whirl', sun: 'sun', skybreaker: 'sky', blizzard: 'blizzard', titan: 'titan', orchard: 'orchard', colossus: 'colossus', eruption: 'eruption', sandworm: 'sandworm', thundergod: 'thundergod', megamagnet: 'megamagnet', wreckingball: 'wreckingball', mechsuit: 'mechsuit' }[f.r.ult] || 'ult', f.t, 3];
    case 'bubble': return ['float', f.t, 6];
    case 'frozen': return ['frozen', f.t, 3];
    case 'win': return ['win', f.t, 10];
    case 'show': return [f.anim, f.t, 6];           // whatever a scene outside of a fight wants (mixer.js)
  }
  if (f.y !== 0 || Math.abs(f.x) > RULES.edge + .1) return ['jump', f.t, 5];
  if (Math.abs(f.vx) > .004) return [f.vx * f.face > 0 ? 'walkF' : 'walkB', f.t, 7];
  return ['idle', o.time * 60, 9];
}
const S = { walk: 0, vy: 0, flip: 0, hang: 0, sway: 0, rise: 0, mag: null, wreck: null }, FLYING = new Set(['launch', 'ko']);   // thrown by a mountain: drawn in front of it

export class Fighter extends Golem {
  constructor(look) {
    super(look.stone, ELEMENTS[look.id || 'earth'].colors); this.look = look; this.key = JSON.stringify(look); this.time = Math.random() * 9; this.blocked = 99; this.flash = 0; this.z = 0; this.molten = { N: 0, F: 0 };       // 1: this fist is lava now (magma.js draws it), 2: the whole forearm
    this.pose = blank(); this.want = blank(); this.from = blank(); this.anim = ''; this.fade = 0; this.fadeT = 1; this.sg = 0; this.turn = 1;
    this.life = new Life(this); this.joints = Object.values(this.J); this.old = this.joints.map(j => [j.position.clone(), j.quaternion.clone()]);
  }
  /** f: a fighter from sim.js. sub: how far we are between two steps, 0 to 1. */
  show(f, dt, x = f.x, y = f.y, sub = 1) {
    this.time += dt; this.blocked += dt * 60;
    const t = f.t, life = this.life; f.t = Math.max(0, t - 1 + sub); let [name, at, blend] = show(f, this); f.t = t; const calm = life.quiet(f, name, dt); if (calm) [name, at, blend] = calm;
    const key = name + (f.state === 'attack' ? f.move.step : '') + (f.state === 'hit' ? f.hitN : '') + (f.state === 'launch' ? f.hitN : '');
    if (key !== this.anim) { if (this.anim) { Object.assign(this.from, this.pose); this.from.rp = Math.atan2(Math.sin(this.from.rp), Math.cos(this.from.rp)); this.fadeT = blend / 60; this.fade = 0; } this.anim = key; }
    S.walk = f.walk; S.rise = this.rise || 0; S.mag = this.mag; S.wreck = this.wreck; S.vy = f.vy * 60; if (f.path && f.path.a !== undefined) { S.hang = f.path.a; S.sway = f.path.v || 0; } else S.hang = S.sway = 0; if (f.state === 'idle' && f.y > .25 && f.vy - (this.wasVy ?? f.vy) > .05) { this.flip = 0; this.flipTo = f.vx * f.face < -.01 ? -1 : 1; } this.wasVy = f.vy; this.flip = (this.flip ?? 99) + dt * 60; { const u = this.flip / 25; S.flip = u < 1 && name === 'jump' ? this.flipTo * Math.PI * 2 * (1 - (1 - u) ** 2) : 0; }      // the second jump is a somersault
    evalPose(this.want, name, at, S);
    this.fade += dt; const u = Math.min(1, this.fade / this.fadeT); if (u < 1) blendPose(this.pose, this.from, this.want, u * u * (3 - 2 * u)); else Object.assign(this.pose, this.want);
    // he turns through facing the camera
    const goal = f.face > 0 ? -HALF : -3 * HALF; this.yaw ??= goal; this.yaw += (goal - this.yaw) * (1 - Math.exp(-20 * dt)); if (Math.abs(goal - this.yaw) < .002) this.yaw = goal;
    const sg = this.yaw > -2 * HALF ? 1 : -1; if (sg !== this.sg) { if (this.sg) { this.joints.forEach((j, i) => { this.old[i][0].copy(j.position); this.old[i][1].copy(j.quaternion); }); this.turn = 0; } this.sg = sg; }
    this.side = (this.side ?? sg) + (sg - (this.side ?? sg)) * (1 - Math.exp(-24 * dt)); this.own.uSide.value = this.side; const drawn = life.tick(f, this.pose, dt, x, y, name, at); { const flat = f.flat > 0; if (this.wasFlat && !flat) life.tallV += 13; this.wasFlat = flat; this.flatK = flat ? Math.min(1, (this.flatK || 0) + dt * 24) : (this.flatK || 0) * Math.exp(-15 * dt); if (this.flatK > .01) drawn.tall = (drawn.tall || 1) * (1 - this.flatK) + .13 * this.flatK; } const shiver = life.shake;
    this.z += ((f.spin && FLYING.has(f.state) ? 1.7 : this.shove || 0) - this.z) * (1 - Math.exp(-12 * dt)); this.root.visible = !f.gone; this.root.position.set(x + shiver, y, this.z); let yaw = this.yaw + (this.spinY || 0); if (this.aim != null) { this.aimAt = this.aim; this.aimK = Math.min(1, (this.aimK || 0) + dt * 9); } else this.aimK = Math.max(0, (this.aimK || 0) - dt * 6); if (this.aimK > 0) yaw += Math.atan2(Math.sin(this.aimAt - yaw), Math.cos(this.aimAt - yaw)) * this.aimK * this.aimK * (3 - 2 * this.aimK); this.root.rotation.set(0, yaw, 0); if (this.held > 0) { this.held -= dt * 6; const k = Math.max(0, this.held); this.root.position.lerp(this.heldAt, k); this.root.quaternion.slerp(this.heldQ, k); } this.apply(drawn, sg); for (const s of ['N', 'F']) { const k = life.grow[s], side = (s === 'N') === (sg > 0) ? 'R' : 'L', gone = this.molten?.[s] || 0; this.J['hand' + side].scale.set(1 + k * .86, 1 + k, 1 + k * .86).multiplyScalar(gone ? .01 : 1); this.J['fa' + side].scale.setScalar(gone > 1 ? .01 : 1); }
    if (this.turn < 1) { this.turn = Math.min(1, this.turn + dt * 9); const k = this.turn * this.turn * (3 - 2 * this.turn); this.joints.forEach((j, i) => { j.position.lerpVectors(this.old[i][0], j.position, k); j.quaternion.copy(q.copy(this.old[i][1]).slerp(j.quaternion, k)); }); }
    this.flash = Math.max(0, this.flash - dt * 9); this.cold = (this.cold || 0) + ((f.state === 'frozen' ? .20 : f.chill > 0 ? .10 : 0) - (this.cold || 0)) * Math.min(1, dt * 9); this.own.uFlashC.value.setRGB(1 - .55 * Math.min(1, this.cold * 8), 1 - .18 * Math.min(1, this.cold * 8), 1);       // blue with cold
    this.own.uFlash.value = this.cold + this.flash * (this.ahead ? .16 - .11 * (this.dusk || 0) : .16) + (f.back > 0 ? .14 + .12 * Math.sin(this.time * 24) : 0);
    const hurt = Math.max(0, 1 - (f.max ? f.hp / f.max : 1)); this.own.uDamage.value = hurt < .35 ? 0 : (hurt - .35) / .65;                        // cracks open as he loses health
    const call = f.state === 'ult' ? f.r.ult === 'sandworm' ? 1.2 : f.r.ult === 'twinserpents' ? 1.5 : f.r.ult === 'mirrordimension' ? 1.2 : (f.r.ult === 'orchard' && f.t > 62 ? .5 : f.t < (ULTS[f.r.ult] || ULTS.titan).land + 8 ? 2.4 : 0) : f.state === 'ability' ? Math.min(1, f.t / ([ABILITIES[f.ab].at].flat()[0] || 12)) : f.r && f.ult >= ULTS[f.r.ult].need ? .5 + .35 * Math.sin(this.time * 6) : 0; this.charge = (this.charge || 0) + (call - (this.charge || 0)) * Math.min(1, dt * 10); this.own.uCharge.value = this.charge * .35; this.setGlow((1 + this.charge * .22) * (1 + (1.7 - .55 * this.charge) * (this.night || 0)));
    this.update(dt);
  }
  /** Something has hold of him: it decides where he is and which way up, for this picture. Afterwards he slides back to where he should be. pivot: how far up his body it holds him. */
  carry(at, turn, pivot) { this.heldAt ??= new THREE.Vector3(); this.heldQ ??= new THREE.Quaternion(); this.held = 1; this.heldQ.copy(turn); this.heldAt.set(0, -pivot, 0).applyQuaternion(turn).add(at); this.root.position.copy(this.heldAt); this.root.quaternion.copy(turn); this.root.visible = true; this.root.updateMatrixWorld(true); }
  /** World position of an elbow. */
  elbow(out, side = 'N') { return this.world('fa' + ((side === 'N') === (this.sg > 0) ? 'R' : 'L'), out); }
  /** World position of a fist or foot. side: 'N' is the one nearer the camera. */
  tip(out, part = 'fist', side = 'N') { return this.world(part + ((side === 'N') === (this.sg > 0) ? 'R' : 'L'), out); }
}
const q = new THREE.Quaternion();
/** What a menu or an empty stage shows: a fighter standing still. */
export const standing = (x, face) => ({ x, y: 0, face, state: 'idle', t: 0, vx: 0, vy: 0, walk: 0, hitN: 0, hp: 1, max: 1 });
