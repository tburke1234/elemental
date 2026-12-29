// Every pose and move animation. A pose says where the hips, hands and feet go (x forward, y up, z toward the camera),
// and golem.js bends the arms and legs to reach. n* = the side nearer the camera, f* = the far side.
//   rx ry rp rr  whole body: shift, lift, tip (minus = falls on his back), roll
//   hx hy hp ht hr  hips: forward, height, lean, twist open to the camera, roll     s* spine   c* chest   d* head
//   nx ny nz np nw  hand: place, elbow out, wrist     nfx nfy nfz nft nfw nk  foot: place, toe pitch, toe turn, knee out
import { ULTS } from './data.js';
export const blank = () => ({ rx: 0, ry: 0, rp: 0, rr: 0, hx: 0, hy: .9, hp: 0, ht: 0, hr: 0, sp: 0, st: 0, sr: 0, cp: 0, ct: 0, cr: 0, dp: 0, dt: 0, dr: 0, look: 1,
  nx: .08, ny: .82, nz: .66, np: 0, nw: 0, fx: .08, fy: .82, fz: -.66, fp: 0, fw: 0, nfx: 0, nfy: 0, nfz: .2, nft: 0, nfw: .2, nk: 0, ffx: 0, ffy: 0, ffz: .2, fft: 0, ffw: -.2, fk: 0 });
const KEYS = Object.keys(blank());
const K = (o, b) => ({ ...(b || STANCE), ...o });

export const STANCE = { ...blank(), hy: .84, hp: .12, ht: .55, sp: .08, st: .06, ct: .10, cp: .06, nx: .30, ny: 1.16, nz: .46, np: .1, fx: .60, fy: 1.36, fz: -.10, nfx: -.40, nfz: .24, nfw: .85, ffx: .36, ffz: .16, ffw: -.12, nk: .15 };

// ---- punches
const JAB_W = K({ hx: -.12, hy: .80, hp: .06, ht: .34, st: -.08, ct: -.10, cr: .05, fx: .12, fy: 1.26, fz: -.40, fp: .3, nx: .44, ny: 1.36, nz: .40, ffx: .30, dp: .06 });
const JAB_H = K({ hx: .36, hy: .75, hp: .28, sp: .10, ht: .92, st: .26, ct: .46, cr: -.08, fx: 1.50, fy: 1.50, fz: -.02, nx: -.10, ny: 1.20, nz: .74, np: .3, ffx: .72, nfx: -.46, nfy: .03, nft: -.6, dp: -.12 });
const CROSS_W = K({ hx: -.02, hy: .74, hp: .10, ht: 1.0, st: .28, ct: .40, cr: .08, nx: -.40, ny: 1.24, nz: .72, np: .5, fx: .70, fy: 1.42, fz: -.02, ffx: .50, dp: .04 });
const CROSS_H = K({ hx: .50, hy: .72, hp: .36, sp: .12, ht: -.44, st: -.34, ct: -.54, cr: .10, nx: 1.56, ny: 1.42, nz: -.02, fx: -.08, fy: 1.14, fz: -.62, fp: .3, nfx: -.40, nfy: .07, nft: -.95, nfw: .1, ffx: .80, dp: -.18 });
const UP_W = K({ hx: -.04, hy: .44, hp: .64, sp: .28, ht: .98, st: .22, ct: .20, nx: -.34, ny: .36, nz: .62, np: .2, fx: .66, fy: 1.02, dp: -.34, ffx: .48, nfx: -.38, nk: .3 });
const UP_H = K({ ry: .20, hx: .34, hy: 1.02, hp: -.18, sp: -.22, cp: -.24, ht: -.50, st: -.32, ct: -.42, nx: .58, ny: 2.46, nz: .02, np: .2, fx: -.24, fy: .84, fz: -.66, ffx: .30, ffy: .04, fft: -.8, nfx: .20, nfy: .34, nft: -.5, dp: .34 });
const UP_L = K({ hx: .16, hy: .56, hp: .44, sp: .20, ht: .10, ct: -.1, nx: .52, ny: 1.10, nz: .50, fx: .20, fy: .96, fz: -.60, nfx: -.36, ffx: .46, nk: .3, fk: .2 });      // and lands from it
const HOOK_W = K({ hx: -.08, hy: .70, hp: .16, ht: -.22, st: -.24, ct: -.40, cr: .12, fx: -.34, fy: 1.30, fz: -.96, fp: .6, nx: .56, ny: 1.32, nz: .38, ffx: .34, nfx: -.44, dp: .05 });
const HOOK_H = K({ hx: .50, hy: .73, hp: .28, ht: 1.30, st: .36, ct: .58, cr: -.14, fx: 1.12, fy: 1.58, fz: .34, fp: .9, nx: -.24, ny: 1.08, nz: .72, ffx: .84, nfx: -.34, nfy: .05, nft: -.7, fft: -.2, dt: -.2 });
const HOOK_F = K({ hx: .44, ht: 1.62, st: .44, ct: .74, fx: .66, fy: 1.50, fz: .80, fp: .8, cr: -.20 }, HOOK_H);      // carried round by his own swing
const CROUCH = K({ hy: .46, hp: .42, sp: .16, ht: .5, nx: .40, ny: .84, nz: .46, fx: .62, fy: 1.02, fz: -.10, nfx: -.36, ffx: .38, nk: .35, fk: .2, dp: -.05 });
// ---- air
const JUMP_UP = K({ hy: .99, hp: -.04, sp: -.08, cp: -.08, ht: .34, nx: .10, ny: 2.02, nz: .60, fx: .34, fy: 2.12, fz: -.34, nfx: -.34, nfy: .02, nft: -1.0, ffx: .20, ffy: .30, fft: -.5, dp: .18 });
const JUMP_TUCK = K({ hy: .88, hp: .36, sp: .20, ht: .40, nx: .20, ny: 1.08, nz: .80, fx: .42, fy: 1.14, fz: -.62, nfx: .06, nfy: .50, nft: -.4, ffx: .36, ffy: .62, fft: -.2 });
const JUMP_DN = K({ hy: .98, hp: .04, sp: .04, nx: -.02, ny: 1.70, nz: .98, np: .4, fx: .24, fy: 1.80, fz: -.88, fp: .4, nfx: -.22, nfy: .06, nft: -.3, ffx: .32, ffy: .12, fft: .1, dp: .16 });
// ---- punches in the air, and coming down fist first
const AP = K({ hy: .93, hp: .14, sp: .08, nx: .22, ny: 1.24, nz: .52, fx: .48, fy: 1.40, fz: -.14, nfx: -.26, nfy: .38, nft: -.5, ffx: .14, ffy: .52, fft: -.4 });
const AJAB_W = K({ ht: .24, st: -.1, ct: -.14, fx: .04, fy: 1.30, fz: -.50, fp: .3, nx: .44, ny: 1.40 }, AP), AJAB_H = K({ hx: .18, rp: .12, ht: .98, st: .26, ct: .44, fx: 1.50, fy: 1.50, fz: .0, nx: -.18, ny: 1.16, nz: .72, nfx: -.50, nfy: .22, ffx: .30, ffy: .66 }, AP), ACROSS_W = K({ ht: .96, st: .26, ct: .38, nx: -.36, ny: 1.30, nz: .70, np: .4, fx: .60 }, AP), ACROSS_H = K({ hx: .24, rp: .16, ht: -.44, st: -.34, ct: -.54, nx: 1.54, ny: 1.46, nz: .0, fx: -.06, fy: 1.20, fz: -.60, nfx: -.16, nfy: .62, ffx: -.34, ffy: .34, fft: -.8 }, AP);
const AHOOK_W = K({ ht: -.24, st: -.22, ct: -.40, cr: .12, fx: -.34, fy: 1.52, fz: -.96, fp: .5, nx: .52, ny: 1.36 }, AP), AHOOK_H = K({ hx: .26, rp: .10, ht: 1.35, st: .36, ct: .58, cr: -.14, fx: 1.18, fy: 1.62, fz: .34, fp: .8, nx: -.26, ny: 1.10, nz: .74, nfx: -.46, nfy: .28, ffx: .24, ffy: .72 }, AP), AHOOK_F = K({ ht: 1.70, st: .46, ct: .74, fx: .66, fz: .82 }, AHOOK_H);
const ASLAM_W = K({ rp: -.46, hp: -.20, sp: -.42, cp: -.32, ht: .10, nx: -.38, ny: 2.12, nz: .26, fx: -.38, fy: 2.12, fz: -.26, nfx: -.46, nfy: .56, nft: -.8, ffx: -.22, ffy: .70, fft: -.7, dp: .1 }, AP), ASLAM_H = K({ rp: .62, hx: .10, hp: .62, sp: .42, cp: .20, ht: .02, nx: 1.02, ny: .44, nz: .18, fx: 1.02, fy: .44, fz: -.18, nfx: -.50, nfy: .66, ffx: -.30, ffy: .84, dp: -.35 }, AP), ASLAM_F = K({ rp: .84, nx: .74, ny: .22, fx: .74, fy: .22 }, ASLAM_H);
const DIVE_H = K({ rp: .56, hp: .30, sp: .16, ht: -.36, st: -.26, ct: -.42, nx: 1.42, ny: .98, nz: .0, fx: -.30, fy: 1.46, fz: -.70, nfx: -.52, nfy: .44, nft: -1.0, ffx: -.02, ffy: .70, dp: -.40 }, AP);
// ---- on his feet: a dash with the shoulder first, a hop back, skidding to a halt, and what he does when nobody is fighting him
const DASH_G = K({ hx: .06, hy: .54, hp: .70, sp: .20, ht: .50, nx: -.20, ny: .84, nz: .62, fx: .40, fy: .96, fz: -.40, nfx: -.50, nft: -.7, ffx: .34, dp: -.3 }), DASH_H = K({ hx: .46, hy: .62, hp: .98, sp: .22, cp: .06, ht: .86, st: .16, ct: .30, nx: -.62, ny: 1.12, nz: .62, np: .4, fx: -.10, fy: 1.06, fz: -.62, fp: .3, nfx: -.86, nfy: .20, nft: -1.3, ffx: .60, ffy: .06, fft: .2, dp: -.60 });
const ADASH = K({ rp: .62, hy: .94, hp: .30, sp: .12, ht: .50, nx: -.56, ny: 1.16, nz: .56, np: .3, fx: -.42, fy: 1.22, fz: -.52, fp: .3, nfx: -.50, nfy: .24, nft: -1.1, ffx: -.26, ffy: .40, fft: -1.0, dp: -.50 });
const HOPB = K({ rp: -.18, ry: .10, hx: -.18, hy: .80, hp: .20, sp: .08, ht: .60, nx: .66, ny: 1.24, nz: .60, fx: .86, fy: 1.36, fz: -.30, nfx: -.40, nfy: .22, nft: .2, ffx: .30, ffy: .34, fft: .4 });
const SKID = K({ hx: -.30, hy: .64, hp: -.10, sp: -.06, cp: -.04, ht: .92, ct: .16, nx: .34, ny: 1.44, nz: .92, np: .5, fx: .84, fy: 1.30, fz: -.40, nfx: -.38, nk: .5, ffx: .66, fft: .42, dp: .12 });
const POUNDS = K({ hy: .78, hp: .10, sp: -.06, cp: -.06, ht: .72, nx: .24, ny: 1.26, nz: .96, np: .7, fx: .40, fy: 1.28, fz: -.62, fp: .7 }), POUNDS_H = K({ hy: .74, hp: .20, sp: .10, ht: .72, nx: .60, ny: 1.24, nz: .30, np: .8, fx: .62, fy: 1.28, fz: .0, fp: .8, dp: -.08 });
const ROLL_A = K({ hy: .86, hp: .04, sp: -.10, cp: -.14, ht: .70, cr: .16, dp: .20, dr: .38, dt: -.2, nx: .14, ny: .98, nz: .70, fx: .30, fy: 1.02, fz: -.56 }), ROLL_B = K({ cr: -.16, dp: .10, dr: -.38, dt: .2 }, ROLL_A);
// ---- defence and being hit
const BLOCK = K({ hx: -.10, hy: .70, hp: .24, sp: .20, cp: .14, ht: .30, nx: .58, ny: 1.44, nz: .22, np: .15, fx: .62, fy: 1.60, fz: -.16, fp: .1, dp: .16, nfx: -.48, ffx: .40, nk: .2 });
const HITH = K({ hx: -.24, hy: .78, hp: -.30, sp: -.32, cp: -.34, ht: .95, st: .2, ct: .42, cr: .16, dp: -.66, dt: .6, dr: .2, look: .4, nx: -.34, ny: 1.24, nz: .92, np: .3, fx: .34, fy: 1.46, fz: -.62, ffx: .36, ffy: .10, fft: .4, nfx: -.58, nfw: .9 });
const HITL = K({ ht: .02, st: -.24, ct: -.46, cr: -.18, dt: -.6, dr: -.24, nx: .20, ny: 1.42, nz: .74, fx: -.26, fy: 1.24, fz: -.90, ffx: .40, ffy: .03, nfx: -.52, nfy: .10, nft: .3 }, HITH);      // thrown the other way
const JUG_H = { ...blank(), hx: -.12, rp: -.52, hy: .95, hp: -.26, sp: -.40, cp: -.36, ht: .60, ct: .30, dp: -.70, dt: .5, look: .2, nx: -.34, ny: 1.60, nz: .96, fx: .02, fy: 1.76, fz: -.80, nfx: .34, nfy: .22, nft: -.4, ffx: .58, ffy: .50, fft: -.3 };
const JUG_R = K({ rp: -.52, hx: 0, sp: -.10, cp: -.06, dp: -.2, nx: .20, ny: 1.16, nz: .78, fx: .40, fy: 1.24, fz: -.60, nfx: .10, nfy: .14, ffx: .34, ffy: .26 }, JUG_H);
const SPIKED = K({ rp: -1.36, hp: .30, sp: .10, cp: .05, dp: .1, nx: .72, ny: 1.50, nz: .62, fx: .80, fy: 1.56, fz: -.54, nfx: .56, nfy: .26, ffx: .74, ffy: .36 }, JUG_H);
const HITM = K({ hx: -.36, hy: .74, hp: .66, sp: .46, cp: .28, ht: .45, dp: .40, look: .4, nx: .56, ny: .98, nz: .46, fx: .66, fy: 1.08, fz: -.30, nfx: -.56, nfy: .05, ffx: .12, ffy: .05, nft: -.3 });
const STAG_A = K({ hx: -.30, hy: .72, hp: -.12, sp: -.2, cp: -.2, hr: .1, dp: -.3, dr: .3, look: .3, nx: -.2, ny: .96, nz: .86, fx: .30, fy: 1.0, fz: -.7, nfx: -.66, ffx: .22 });
const STAG_B = K({ hx: -.16, hy: .64, hp: .36, sp: .3, hr: -.1, dp: .4, dr: -.2, look: .3, nx: .16, ny: .66, nz: .60, fx: .34, fy: .66, fz: -.4, nfx: -.52 });
const AIR_A = { ...blank(), rp: -.75, hy: .92, hp: -.15, sp: -.2, cp: -.2, ht: .3, dp: -.3, look: 0, nx: .55, ny: 1.55, nz: .75, fx: .55, fy: 1.7, fz: -.6, nfx: .42, nfy: .16, nft: -.3, ffx: .62, ffy: .30, fft: -.3 };
const AIR_B = K({ rp: -1.35, nx: .1, ny: 1.9, nz: .7, fx: .1, fy: 1.95, fz: -.6, nfx: .30, nfy: .1, ffx: .46, ffy: .22 }, AIR_A);
const LIE = { ...blank(), rp: -1.5708, ry: -.70, ht: .12, dt: .3, look: 0, nx: -.10, ny: .98, nz: .86, fx: -.10, fy: 1.2, fz: -.84, nfx: .02, nfy: .02, nfz: .28, nft: -.3, ffx: .32, ffy: .26, ffz: .16, fft: -.9 };
const LIE_BOUNCE = K({ ry: -.50, rp: -1.45, nx: .25, fx: .3, nfx: .30, ffx: .5 }, LIE);
const GET1 = K({ rp: -.55, ry: -.42, hy: .72, hp: .5, sp: .3, nx: -.5, ny: .66, nz: .66, fx: .4, fy: 1.1, nfx: .25, nfy: .28, ffx: .62, ffy: .30 }, LIE);
const GET2 = K({ hy: .48, hp: .60, sp: .25, nx: .30, ny: .30, nz: .56, fx: .56, fy: .66 }, CROUCH);
// ---- the Earth powers, move for move as in Elemental Arena
const GRAB_R = K({ hx: .26, hp: .25, ht: .15, nx: 1.02, ny: 1.44, nz: .28, fx: 1.02, fy: 1.40, fz: -.28, ffx: .60 });
const GRAB_S = K({ hx: .32, hy: .62, hp: .66, sp: .3, ht: .1, nx: 1.05, ny: .48, nz: .28, fx: 1.05, fy: .48, fz: -.28, ffx: .74, nft: -.5 });
const LIFT = K({ hx: .02, hy: .86, hp: -.14, sp: -.12, cp: -.1, ht: .28, nx: .16, ny: 2.24, nz: .40, fx: .16, fy: 2.24, fz: -.40 });
const LIFT_B = K({ hx: -.05, hy: .80, sp: -.28, cp: -.2, nx: .0, fx: .0, ny: 2.18, fy: 2.18 }, LIFT);
const RISE_W = K({ hx: -.04, hy: .92, hp: .06, ht: .25, nfx: .30, nfy: .58, nfz: .22, nft: .2, nk: .2, nx: .22, ny: .92, nz: .62, fx: .34, fy: .94, fz: -.52, ffx: .04 });      // knee up
const RISE_S = K({ hx: .12, hy: .60, hp: .55, sp: .22, ht: .2, nx: .74, ny: .36, nz: .40, np: .3, fx: .78, fy: .36, fz: -.36, fp: .3, nfx: .46, nfz: .22, nfw: .1, ffx: -.42, ffw: -.6, fft: -.3, dp: -.2 });   // stomp, hands down
const RISE_U = K({ hx: -.04, hy: .88, hp: -.10, sp: -.10, ht: .3, nx: .62, ny: 1.52, nz: .46, np: .3, fx: .66, fy: 1.54, fz: -.40, fp: .3, nfx: .30, ffx: -.36, ffw: -.5 });                             // it comes up between his hands
const PUSH_W = K({ hx: -.18, hy: .80, hp: -.04, ht: .70, ct: .2, nx: -.04, ny: 1.20, nz: .60, np: .3, fx: .18, fy: 1.22, fz: .10, fp: .3, nfx: -.44, ffx: .20, ffy: .12, fft: .2 });
const PUSH_H = K({ hx: .32, hy: .74, hp: .34, sp: .1, ht: .05, nx: 1.24, ny: 1.14, nz: .22, fx: 1.24, fy: 1.16, fz: -.22, nw: -.7, fw: -.7, ffx: .74, nfx: -.40, nft: -.55 });
const AIR_LIFT = K({ hy: .94, hp: -.05, sp: -.1, nx: .14, ny: 2.20, nz: .42, fx: .14, fy: 2.20, fz: -.42, nfx: -.12, nfy: .34, nft: -.5, ffx: .18, ffy: .44, fft: -.4 });
const AIR_LIFT_B = K({ rp: -.18, sp: -.34, cp: -.22, nx: -.14, fx: -.14, ny: 2.14, fy: 2.14, nfx: -.24, nfy: .46 }, AIR_LIFT);
const AIR_THROW = K({ rp: .22, hp: .45, sp: .3, nx: 1.05, ny: 1.10, nz: .24, fx: 1.05, fy: 1.12, fz: -.24, nfx: -.34, nfy: .40, ffx: -.10, ffy: .52 }, AIR_LIFT);
const POUND_W = K({ hx: -.10, hy: .92, hp: -.12, sp: -.16, cp: -.12, ht: .75, ct: .2, nx: -.12, ny: 2.26, nz: .48, np: .4, fx: .60, fy: 1.34, ffx: .30, ffy: .46, fft: .2 });      // fist high, knee up
const POUND_H = K({ hx: .28, hy: .50, hp: .92, sp: .34, cp: .12, ht: -.10, nx: .86, ny: .17, nz: .16, np: .2, fx: .30, fy: .84, fz: -.66, fp: .4, ffx: .66, nfx: -.40, nft: -.7, dp: -.45 });               // punch the ground
const RUN_A = K({ hx: .20, hy: .72, hp: .58, sp: .1, ht: .12, nx: .98, ny: 1.24, nz: .34, fx: 1.04, fy: 1.28, fz: -.30, nfx: -.62, nfy: .16, nft: -.9, ffx: .66, ffy: .03, dp: -.35 });
const RUN_B = K({ nfx: .66, nfy: .03, nft: 0, ffx: -.58, ffy: .18, fft: -.9 }, RUN_A);
const CALL_1 = K({ hx: -.04, hy: .64, hp: .34, sp: .12, ht: .22, nx: .10, ny: .92, nz: 1.0, np: .5, fx: .14, fy: .94, fz: -.92, fp: .5, nfx: -.34, nfz: .36, ffx: .36, ffz: .34, dp: -.15 });                // arms wide, sinking
const CALL_2 = K({ hy: .52, hp: .46, sp: .2, nx: .42, ny: .74, nz: .74, fx: .46, fy: .76, fz: -.66 }, CALL_1);
const CALL_3 = K({ hy: .44, hp: .60, sp: .32, nx: .46, ny: .62, nz: .42, fx: .50, fy: .62, fz: -.34 }, CALL_1);
const CALL_UP = K({ hx: .0, hy: .93, hp: -.12, sp: -.16, cp: -.16, ht: .2, nx: .16, ny: 2.24, nz: .74, fx: .18, fy: 2.24, fz: -.68, nfx: -.30, nfz: .34, ffx: .30, ffz: .32, dp: -.2 });
// ---- the Water powers
const BLOW_W = K({ hx: -.14, hy: .78, ht: .62, ct: .15, nx: .10, ny: 1.18, nz: .44, np: .3, fx: .22, fy: 1.24, fz: -.04, fp: .3 });                                                                         // both hands to his chest
const BLOW_H = K({ hx: .26, hy: .80, hp: .20, ht: .10, nx: 1.12, ny: 1.20, nz: .20, fx: 1.12, fy: 1.40, fz: -.18, nw: -.7, fw: -.7, ffx: .62, nft: -.4 });
const SPRAY = K({ hx: .24, hy: .70, hp: .30, sp: .08, nx: 1.20, ny: 1.12, nz: .15, fx: 1.20, fy: 1.32, fz: -.15 }, PUSH_H);                                                                              // braced against the beam
const SPRAY_AIR = K({ nfx: -.30, nfy: .34, nft: -.6, ffx: .16, ffy: .46, fft: -.4, hy: .92 }, SPRAY);
const LASH_W = K({ hx: -.12, hy: .88, hp: -.10, sp: -.14, ht: .85, ct: .25, nx: -.42, ny: 1.98, nz: .52, np: .3, fx: .62, fy: 1.36 });
const LASH_H = K({ hx: .30, hy: .74, hp: .34, sp: .12, ht: -.15, st: -.2, ct: -.3, nx: 1.30, ny: 1.36, nz: .08, fx: .20, fy: 1.08, fz: -.60, ffx: .74, nft: -.5 });
const LASH_P = K({ hx: -.20, hy: .70, hp: -.10, sp: -.12, ht: .80, st: .2, ct: .25, nx: -.05, ny: 1.06, nz: .60, np: .4, fx: .46, fy: 1.26, nfx: -.52, ffx: .30 });                                              // and haul them in
const TOW_A = K({ hx: .10, hy: .92, hp: -.20, sp: -.24, cp: -.26, ht: .30, rp: .16, dp: -.35, look: .2, nx: -.42, ny: 1.30, nz: .74, fx: -.40, fy: 1.36, fz: -.70, nfx: -.62, nfy: .24, nft: -.9, ffx: -.36, ffy: .34, fft: -.8 }), TOW_B = K({ rp: .02, hp: .25, sp: .1, cp: .05, nx: .30, ny: 1.02, nz: .76, fx: .30, fy: 1.06, fz: -.66, nfx: -.20, nfy: .06, nft: -.3, ffx: .34, ffy: .04, fft: .2 }, TOW_A);      // hauled in by the chest, arms and legs trailing
const STIR_A = K({ nx: .78, ny: 1.02, nz: .52, fx: -.10, fy: 1.62, fz: -.70, ct: .30, hr: .06 }, CALL_2), STIR_B = K({ nx: -.10, ny: 1.62, nz: .86, fx: .80, fy: 1.02, fz: -.36, ct: -.30, hr: -.06 }, CALL_2);      // stirring the whirlpool
// ---- the Air powers
const SLASH_W = K({ hx: -.08, hy: .80, ht: .98, st: .28, ct: .36, nx: -.24, ny: 1.70, nz: .54, np: .6, fx: .52, fy: 1.30, ffx: .34 });                                                                      // wound up, hand back over his shoulder
const SLASH_H = K({ hx: .28, hy: .74, hp: .24, ht: -.28, st: -.32, ct: -.48, nx: 1.08, ny: .92, nz: -.44, nw: .6, fx: -.16, fy: 1.14, fz: -.62, nfx: -.48, nft: -.6, nfw: .3, ffx: .64 });               // one long slash across
const ASLASH_W = K({ hp: .10, ht: .7, st: .2, ct: .3, nx: -.10, ny: 1.90, nz: .56, fx: .40, fy: 1.24, fz: -.50, nfx: -.24, nfy: .40, nft: -.5, ffx: .12, ffy: .52, fft: -.4, hy: .93 });
const ASLASH_N = K({ hp: .34, sp: .16, ht: -.25, st: -.2, ct: -.36, nx: 1.12, ny: .84, nz: -.10, nw: .4, fx: -.05, fy: 1.70, fz: -.50 }, ASLASH_W), ASLASH_F = K({ hp: .34, sp: .16, ht: .75, st: .2, ct: .36, nx: .0, ny: 1.10, nz: .78, fx: 1.12, fy: .88, fz: .10, fw: .4 }, ASLASH_W);
const GUST_W = K({ hx: -.22, hy: .66, hp: .10, sp: -.06, cp: -.06, ht: .50, nx: -.34, ny: 1.02, nz: .56, np: .5, fx: -.24, fy: 1.10, fz: -.44, fp: .5, nfx: -.52, nfw: .6, ffx: .30 });                   // everything drawn back
const GUST_H = K({ hx: .36, hy: .66, hp: .36, sp: .16, ht: .06, nx: 1.36, ny: 1.14, nz: .24, nw: -1.1, fx: 1.38, fy: 1.36, fz: -.22, fw: -1.1, nfx: -.56, nft: -.7, nfw: .2, ffx: .70 });                 // both palms out
const SKY_G = K({ hx: .10, hy: .44, hp: .74, sp: .30, cp: .10, ht: .25, nx: -.52, ny: .84, nz: .54, np: .4, fx: -.46, fy: .90, fz: -.50, fp: .4, nfx: -.46, nft: -.6, ffx: .42, dp: -.35 });                // low, arms swept back, about to go
const SKY_E = K({ hx: .20, hy: .48, hp: .30, ht: .80, st: .1, nx: -.60, ny: 1.24, nz: .50, fx: .52, fy: .72, fz: -.30, nfx: -.60, nft: -.4, ffx: .62, dp: .05 });                                         // sliding out of it
const SKY_UP = K({ hy: .94, hp: -.12, sp: -.24, cp: -.20, ht: .10, nx: -.24, ny: 2.26, nz: .24, fx: -.24, fy: 2.26, fz: -.24, nfx: -.20, nfy: .34, nft: -.7, ffx: .04, ffy: .56, fft: -.6, dp: -.35, look: .4 });  // over them, fists together
const SKY_DN = K({ rp: .30, hy: .92, hp: .44, sp: .30, cp: .14, ht: .02, nx: .66, ny: .42, nz: .20, fx: .66, fy: .42, fz: -.20, nfx: -.34, nfy: .56, nft: -.4, ffx: -.14, ffy: .70, fft: -.3, dp: -.3 });
// ---- the Fire powers
const CAST_W = K({ hx: -.12, hy: .80, hp: .02, ht: .85, st: .2, ct: .28, nx: -.36, ny: 1.12, nz: .62, np: .5, fx: .66, fy: 1.40, ffx: .26, ffy: .06 });                                                       // the fire gathers in the hand behind him
const CAST_H = K({ hx: .34, hy: .76, hp: .26, sp: .08, ht: -.20, st: -.28, ct: -.40, nx: 1.44, ny: 1.32, nz: .06, nw: -.9, fx: .14, fy: 1.06, fz: -.58, nfx: -.46, nft: -.6, nfw: .3, ffx: .66 });
const ACAST = K({ hp: .22, sp: .1, ht: .35, nx: .10, ny: 1.24, nz: .60, fx: .20, fy: 1.28, fz: -.50, nfx: -.24, nfy: .40, nft: -.5, ffx: .12, ffy: .52, fft: -.4, hy: .93 });
const ACAST_N = K({ ht: -.30, st: -.2, ct: -.3, nx: 1.32, ny: 1.10, nz: .10, nw: -.8 }, ACAST), ACAST_F = K({ ht: .75, st: .2, ct: .3, fx: 1.32, fy: 1.10, fz: -.06, fw: -.8 }, ACAST), ACAST_B = K({ hp: .4, sp: .2, nx: 1.24, ny: 1.06, nz: .20, fx: 1.24, fy: 1.10, fz: -.20, nw: -.8, fw: -.8 }, ACAST);
const SUN_1 = K({ hy: .95, hp: -.06, sp: -.10, cp: -.08, ht: .16, nx: .10, ny: 2.26, nz: .52, nw: -.5, fx: .10, fy: 2.28, fz: -.48, fw: -.5, nfx: -.16, nfy: .14, nft: -.8, ffx: .14, ffy: .34, fft: -.6, dp: .30 });   // holding it up over his head
const SUN_2 = K({ hp: -.12, sp: -.16, nx: .02, ny: 2.20, nz: .60, fx: .02, fy: 2.22, fz: -.56, nfx: -.24, nfy: .22, ffx: .22, ffy: .28 }, SUN_1);
const SUN_W = K({ rp: -.20, sp: -.34, cp: -.26, nx: -.30, ny: 2.10, fx: -.30, fy: 2.12, nfx: -.30, nfy: .44, ffx: -.05, ffy: .56 }, SUN_1);
const SUN_T = K({ rp: .30, hp: .45, sp: .32, cp: .14, nx: 1.06, ny: 1.16, nz: .30, fx: 1.06, fy: 1.18, fz: -.28, nfx: -.40, nfy: .36, nft: -.8, ffx: -.10, ffy: .52, fft: -.6, dp: -.2 }, SUN_1);
const COMET = K({ rp: .86, hx: .10, hy: .90, hp: .06, sp: -.06, cp: -.08, ht: .30, dp: -.55, look: 0, nx: -.34, ny: 1.02, nz: .66, np: .3, fx: .30, fy: 2.30, fz: -.16, nfx: -.30, nfy: .10, nft: -1.2, ffx: -.06, ffy: .20, fft: -1.1 });      // flat out, one fist first
// ---- the ultimate: a leap with both fists overhead, then down on both fists
const ULT_C = K({ hx: .02, hy: .40, hp: .72, sp: .34, cp: .14, ht: .05, nx: -.10, ny: .56, nz: .74, np: .3, fx: -.10, fy: .56, fz: -.74, fp: .3, nfx: -.24, nfz: .32, ffx: .30, ffz: .30, dp: -.35 });       // gather
const ULT_UP = K({ hy: .97, hp: -.06, sp: -.10, cp: -.08, ht: .05, nx: .22, ny: 2.36, nz: .30, fx: .22, fy: 2.36, fz: -.30, nfx: -.22, nfy: .05, nft: -.9, ffx: .06, ffy: .24, fft: -.8, dp: .25 });       // both fists lead him up
const ULT_TOP = K({ rp: -.30, hy: .94, hp: -.22, sp: -.34, cp: -.26, ht: .05, nx: -.34, ny: 2.12, nz: .26, fx: -.34, fy: 2.12, fz: -.26, nfx: -.34, nfy: .50, nft: -.7, ffx: -.10, ffy: .62, fft: -.6, dp: -.1 }); // arched back
const ULT_DN = K({ rp: .42, hy: .92, hp: .50, sp: .34, cp: .14, ht: .02, nx: .92, ny: .62, nz: .26, fx: .92, fy: .62, fz: -.26, nfx: -.30, nfy: .56, nft: -.4, ffx: -.08, ffy: .66, fft: -.3, dp: -.3 });       // fists first
const ULT_HIT = K({ hx: .16, hy: .44, hp: 1.02, sp: .40, cp: .14, ht: .02, nx: .84, ny: .15, nz: .34, np: .25, fx: .84, fy: .15, fz: -.34, fp: .25, nfx: -.44, nfz: .30, nft: -.7, ffx: .30, ffz: .34, dp: -.55 });
const WIN1 = K({ hy: .92, hp: -.06, sp: -.1, cp: -.12, ht: .9, st: .2, ct: .2, look: .25, nx: .14, ny: 2.40, nz: .56, fx: .02, fy: 1.0, fz: -.56, fp: .5, dp: -.1, nfx: -.22, ffx: .24 });
const WIN0 = K({ hy: .74, hp: .3, sp: .2, ht: .9, look: .5, nx: .34, ny: 1.0, nz: .5, fx: .3, fy: .96, fz: -.3 });
// ---- ice
const SHARD_W = K({ hx: -.08, hy: .78, hp: .10, ht: .95, st: .24, ct: .34, nx: -.34, ny: 1.12, nz: .78, np: .5, fx: .66, fy: 1.44, ffx: .36 });                                                                 // the cold gathers in the hand behind him
const SHARD_H = K({ hx: .24, hy: .76, hp: .22, ht: -.18, st: -.26, ct: -.38, nx: 1.38, ny: 1.52, nz: .02, np: -.5, nw: -.6, fx: -.22, fy: 1.08, fz: -.62, nfx: -.46, nft: -.55, nfw: .3, ffx: .56 });          // and off they go
const ICE_TUCK = K({ hy: .92, hp: .42, sp: .30, cp: .1, nx: .42, ny: 1.20, nz: .20, fx: .42, fy: 1.24, fz: -.18, nfx: .02, nfy: .52, nft: -.3, ffx: .26, ffy: .60, fft: -.2 });
const ICE_OPEN = K({ hy: .98, hp: -.12, sp: -.18, cp: -.12, ht: .1, nx: -.10, ny: 1.10, nz: 1.12, fx: -.06, fy: 1.14, fz: -1.10, nfx: -.34, nfy: .22, nft: -.8, ffx: .12, ffy: .34, fft: -.6, dp: -.3 });      // arms flung wide
const SEIZE_W = K({ hx: -.04, hy: .82, ht: .70, nx: .10, ny: .92, nz: .66, np: -.8, fx: .46, fy: 1.26 });
const SEIZE_R = K({ hx: .16, hy: .76, hp: .20, ht: .10, st: -.1, ct: -.18, nx: 1.20, ny: 1.08, nz: .16, np: -1.0, fx: .10, fy: 1.10, fz: -.52, nfx: -.42, ffx: .50 });                                          // reaching for them, palm up
const SEIZE_H = K({ hx: .06, hy: .90, hp: -.02, ht: .16, st: -.06, ct: -.06, nx: .82, ny: 1.98, nz: .20, np: -.4, fx: .06, fy: 1.02, fz: -.56, nfx: -.38, ffx: .42 });                                         // the fist closes and goes up
const STUCK = K({ hx: -.08, hy: .80, hp: .04, sp: -.06, cp: -.08, ht: .62, dp: -.22, dt: .2, look: .6, nx: .34, ny: 1.40, nz: .36, fx: .46, fy: 1.58, fz: -.16, nfx: -.30, ffx: .24 });
const HEAVE = K({ hx: -.10, hy: .96, hp: -.16, sp: -.30, cp: -.24, ht: .06, nx: -.16, ny: 2.28, nz: .28, fx: -.16, fy: 2.28, fz: -.28, nfx: -.34, nfz: .30, ffx: .30, ffz: .28, nft: -.35, fft: -.2, dp: -.1 });          // both fists over his head, up on his toes
// ---- smoke
const RING_W = K({ hx: -.10, hy: .80, hp: .06, ht: .50, ct: .12, nx: .24, ny: 1.42, nz: .40, np: .5, nw: -.3, fx: .34, fy: 1.46, fz: -.14, fp: .4, fw: -.3 });                                              // both hands before his mouth
const RING_N = K({ hx: .20, hy: .78, hp: .20, ht: -.12, st: -.2, ct: -.30, nx: 1.38, ny: 1.32, nz: .08, nw: -1.0, fx: .30, fy: 1.40, fz: -.32, ffx: .54, nft: -.45 }), RING_F = K({ hx: .20, hy: .78, hp: .20, ht: .78, st: .2, ct: .26, fx: 1.38, fy: 1.32, fz: .02, fw: -1.0, nx: .22, ny: 1.36, nz: .48, ffx: .54 });      // one palm, the other palm
const RING_B = K({ hx: .30, hy: .74, hp: .26, sp: .06, ht: .08, nx: 1.36, ny: 1.22, nz: .20, nw: -1.0, fx: 1.36, fy: 1.38, fz: -.20, fw: -1.0, ffx: .68, nft: -.5 });                                         // and both
const LOB_W = K({ hx: -.16, hy: .82, hp: -.08, sp: -.10, ht: .92, st: .2, ct: .30, nx: -.48, ny: 1.62, nz: .56, np: .5, fx: .70, fy: 1.50, ffx: .34, ffy: .10 }), LOB_H = K({ hx: .24, hy: .84, hp: .18, ht: -.12, st: -.24, ct: -.36, nx: .98, ny: 2.06, nz: .06, fx: -.10, fy: 1.08, fz: -.60, nfx: -.44, nft: -.6, ffx: .58 }), LOB_E = K({ nx: 1.20, ny: 1.10, nz: -.08, hp: .30 }, LOB_H);      // an overhand throw
const HIDE = K({ hx: -.02, hy: .58, hp: .40, sp: .22, cp: .10, ht: .40, nx: .40, ny: 1.52, nz: .20, np: .3, fx: .44, fy: 1.60, fz: -.10, fp: .3, nfx: -.34, ffx: .34, nk: .3, dp: .10 });                      // arms crossed before his face, sinking into it
const BLOW_L = K({ hx: .40, hy: .70, hp: .30, sp: .08, ht: -.24, st: -.30, ct: -.44, nx: 1.52, ny: 1.30, nz: .04, fx: -.10, fy: 1.10, fz: -.66, nfx: -.62, nft: -.8, nfw: .3, ffx: .78 });                    // everything behind one fist
const POUND_WF = K({ hx: -.10, hy: .92, hp: -.12, sp: -.16, cp: -.12, ht: .10, ct: -.15, fx: -.12, fy: 2.26, fz: -.48, fp: .4, nx: .60, ny: 1.34, ffx: .30, ffy: .46, fft: .2 }), POUND_HF = K({ hx: .28, hy: .50, hp: .92, sp: .34, cp: .12, ht: .55, fx: .86, fy: .17, fz: -.12, fp: .2, nx: .30, ny: .84, nz: .66, np: .4, ffx: .66, nfx: -.40, nft: -.7, dp: -.45 });      // as POUND, with the other fist
// the giant of smoke: from the hips up, the rest of him is a cloud
const TALL = K({ hy: .92, hp: .04, sp: .05, ht: -.10, nx: .46, ny: 1.02, nz: .74, fx: .52, fy: 1.00, fz: -.66 }), GROW = K({ hy: .94, hp: -.12, sp: -.14, cp: -.14, ht: -.15, nx: .20, ny: 1.74, nz: .98, np: .4, fx: .10, fy: 1.74, fz: -1.02, fp: .4, dp: -.2 });      // arms wide, he looks up and roars
const HAM_W = K({ hy: .95, hp: -.12, sp: -.14, cp: -.10, ht: .30, ct: .22, nx: -.10, ny: 2.26, nz: .56, np: .4, fx: .70, fy: 1.24, fz: -.42 }), HAM_H = K({ hx: .16, hy: .80, hp: .56, sp: .34, cp: .12, ht: -.40, ct: -.20, nx: 1.00, ny: .42, nz: .10, np: .2, fx: -.02, fy: 1.20, fz: -.80, dp: -.55 });
const HAM_WF = K({ hy: .95, hp: -.12, sp: -.14, cp: -.10, ht: -.40, ct: -.16, fx: -.06, fy: 2.26, fz: -.56, fp: .4, nx: .66, ny: 1.24, nz: .54 }), HAM_HF = K({ hx: .16, hy: .80, hp: .56, sp: .34, cp: .12, ht: .22, ct: .20, fx: 1.00, fy: .42, fz: -.10, fp: .2, nx: -.02, ny: 1.20, nz: .84, dp: -.55 });
const BOTH_W = K({ hy: .98, hp: -.20, sp: -.28, cp: -.20, ht: -.10, nx: -.04, ny: 2.34, nz: .34, fx: -.04, fy: 2.34, fz: -.34, dp: -.1 }), BOTH_H = K({ hx: .18, hy: .76, hp: .60, sp: .38, cp: .14, ht: -.10, nx: 1.02, ny: .40, nz: .30, np: .2, fx: 1.02, fy: .40, fz: -.26, fp: .2, dp: -.6 });
// ---- nature: hanging from a vine or a branch by both hands. The feet trail behind on the way down, and kick out in front on the way up
const HANG = K({ hy: .99, hp: .02, sp: .02, cp: .02, ht: .10, st: 0, ct: 0, nx: .05, ny: 2.33, nz: .17, np: -.3, fx: .02, fy: 2.33, fz: -.17, fp: -.3, nfx: -.02, nfy: .06, nfz: .16, nft: -.8, nfw: .1, ffx: .06, ffy: .10, ffz: .14, fft: -.8, ffw: -.1, dp: .10 });
const HANG_B = K({ hp: .26, sp: .12, nfx: -.52, nfy: .26, nft: -1.1, ffx: -.40, ffy: .20, fft: -1.1, dp: -.25 }, HANG), HANG_F = K({ hy: 1.02, hp: -.34, sp: -.20, cp: -.10, nfx: .78, nfy: .62, nft: .1, ffx: .92, ffy: .74, fft: .1, dp: .30 }, HANG);
const SEED_W = K({ hx: -.06, hy: .84, hp: .02, ht: .80, st: .15, ct: .2, nx: -.10, ny: 1.52, nz: .60, np: .4, fx: .56, fy: 1.36, ffx: .34, ffy: .06 }), SEED_H = K({ hx: .26, hy: .46, hp: .84, sp: .34, cp: .10, ht: .02, nx: .92, ny: .22, nz: .16, np: -.5, fx: .52, fy: .70, fz: -.40, ffx: .64, nfx: -.42, nft: -.7, dp: -.40 });      // kneeling, one hand in the earth
const HAUL_A = K({ hx: -.16, hy: .72, hp: -.06, sp: -.10, ht: .72, st: .15, ct: .22, nx: .10, ny: 1.02, nz: .56, np: .3, fx: .86, fy: 1.24, fz: -.08, nfx: -.52, ffx: .40 }), HAUL_B = K({ ht: .10, st: -.15, ct: -.22, nx: .92, ny: 1.18, nz: .22, fx: .14, fy: 1.04, fz: -.52, fp: .3 }, HAUL_A);
const HELD = { ...blank(), rp: -1.5, look: 0, dp: -.4, hp: -.1, sp: -.15, nx: -.35, ny: 1.3, nz: .8, fx: -.35, fy: 1.35, fz: -.7, nfx: -.30, nfy: .06, ffx: -.18, ffy: .12, nft: -.5, fft: -.5 };

// ---- magma: a straight punch that never stops, a stomp, a charge, and a mountain pulled up by its roots
const MELT_W = K({ hx: -.18, hy: .70, hp: .08, ht: 1.05, st: .30, ct: .44, cr: .10, nx: -.62, ny: 1.18, nz: .70, np: .5, fx: .84, fy: 1.40, fz: -.02, fw: -.4, ffx: .52, nfx: -.52, nk: .2, dp: .04 }), MELT_H = K({ hx: .44, hy: .66, hp: .34, sp: .12, ht: -.40, st: -.30, ct: -.50, cr: .10, nx: 1.52, ny: 1.30, nz: .02, fx: -.30, fy: 1.16, fz: -.72, fp: .4, nfx: -.62, nfy: .05, nft: -.8, nfw: .2, ffx: .84, dp: -.14 }), MELT_P = K({ hx: -.16, hy: .68, hp: -.08, sp: -.10, ht: .30, st: .05, ct: .05, nx: .74, ny: 1.18, nz: .34, fx: -.10, fy: 1.10, fz: -.72, nfx: -.46, ffx: .64, fft: .15 }, MELT_H);
const AMELT_W = K({ hp: .10, ht: .95, st: .26, ct: .40, nx: -.56, ny: 1.30, nz: .70, np: .4, fx: .70, fy: 1.40, nfx: -.30, nfy: .40, ffx: .20, ffy: .56 }, AP), AMELT_H = K({ hx: .20, rp: .14, hp: .24, ht: -.42, st: -.30, ct: -.50, nx: 1.52, ny: 1.24, nz: .02, fx: -.30, fy: 1.24, fz: -.70, nfx: -.54, nfy: .26, nft: -.8, ffx: .26, ffy: .62 }, AP);
const STOMP_W = K({ ry: .04, hx: -.10, hy: .96, hp: -.10, sp: -.16, cp: -.14, ht: .30, nx: .30, ny: 1.74, nz: .92, np: .4, fx: .34, fy: 1.80, fz: -.84, fp: .4, nfx: -.24, nft: 0, ffx: .42, ffy: .86, ffz: .12, fft: .1, fk: .3, dp: .04 }), STOMP_H = K({ hx: .16, hy: .54, hp: .52, sp: .20, cp: .06, ht: .34, nx: .02, ny: .74, nz: .92, np: .4, fx: .10, fy: .78, fz: -.86, fp: .4, nfx: -.46, nk: .4, ffx: .52, ffy: 0, ffz: .16, fk: .4, dp: -.34 }), RUSH = K({ nx: -.74, ny: 1.02, nz: .66, fx: -.40, fy: 1.00, fz: -.70, dp: -.66 }, DASH_H);      // one knee up to his chest and down with it. And in he goes, both fists dragging behind
const ROOT_W = K({ hx: .22, hy: .44, hp: .92, sp: .36, cp: .12, ht: .10, nx: .74, ny: .20, nz: .46, np: -.3, fx: .76, fy: .20, fz: -.42, fp: -.3, nfx: -.44, nft: -.5, ffx: .52, dp: -.50 }), ROOT_P = K({ hx: .06, hy: .52, hp: .60, sp: .16, nx: .66, ny: .56, nz: .48, fx: .68, fy: .56, fz: -.44, dp: -.36 }, ROOT_W);
// ---- sand: hands flung wide and pushed forward, into the floor head first, spinning on the spot, and the one who conducts the worm
const WIDE = K({ hx: -.10, hy: .80, hp: -.12, sp: -.18, cp: -.16, ht: .02, st: 0, ct: 0, nx: .04, ny: 1.66, nz: 1.22, np: .3, nw: .3, fx: .06, fy: 1.68, fz: -1.20, fp: .3, fw: .3, nfx: -.38, nfz: .32, ffx: .34, ffz: .32, dp: -.10 }), WIDE_G = K({ hx: -.02, hy: .70, hp: .16, sp: .06, cp: .02, ny: 1.24, fy: 1.26, nx: .24, fx: .26, nz: 1.12, fz: -1.10 }, WIDE), SHOVE = K({ hx: .26, hy: .64, hp: .36, sp: .16, ht: .02, st: 0, ct: 0, nx: 1.18, ny: 1.30, nz: .40, np: -.7, fx: 1.18, fy: 1.34, fz: -.40, fp: -.7, nfx: -.48, nft: -.5, ffx: .62, dp: -.20 });
const PLUNGE_W = K({ hx: -.06, hy: .50, hp: .60, sp: .22, ht: .20, nx: .10, ny: 1.80, nz: .30, fx: .12, fy: 1.80, fz: -.28, nfx: -.40, ffx: .28, dp: -.2 }), PLUNGE = K({ rp: 2.35, ry: .55, hy: .98, hp: .10, sp: .06, ht: .02, nx: .16, ny: 2.36, nz: .16, fx: .16, fy: 2.36, fz: -.16, nfx: -.26, nfy: .22, nft: -1.0, ffx: .06, ffy: .34, fft: -1.0, dp: .20, look: 0 }), PLUNGE_D = K({ rp: 2.75, ry: -2.15, nfx: -.08, nfy: .10, ffx: .02, ffy: .14 }, PLUNGE);
const TWIST_A = K({ hx: .02, hy: .62, hp: .24, sp: .08, ht: 1.30, st: .40, ct: .66, cr: -.10, nx: -.60, ny: 1.10, nz: .56, np: .3, fx: .62, fy: 1.30, fz: .64, fp: .3, nfx: -.40, ffx: .42, nk: .2 }), TWIST_B = K({ hx: .16, hy: .72, hp: .16, ht: -.70, st: -.36, ct: -.62, cr: .12, nx: 1.16, ny: 1.52, nz: -.50, nw: -.6, fx: -.62, fy: 1.22, fz: -.70, nfx: -.42, nft: -.7, ffx: .58 }, TWIST_A);
const PRESS = K({ hx: .18, hy: .42, hp: .98, sp: .38, cp: .12, ht: .06, nx: .90, ny: .16, nz: .38, np: -.9, fx: .92, fy: .16, fz: -.34, fp: -.9, nfx: -.46, nft: -.7, ffx: .44, nk: .3, fk: .3, dp: -.40 }), PRESS_T = K({ ht: .30, ct: .20, nx: .70, nz: .62, fx: 1.02, fz: -.10 }, PRESS);
const DEEP = K({ hx: .02, hy: .62, hp: .50, sp: .20, cp: .10, ht: .30, nx: .52, ny: .66, nz: .72, np: -.6, fx: .60, fy: .72, fz: -.60, fp: -.6, nfx: -.40, ffx: .40, nk: .2, fk: .2, dp: -.10 }), HIGH = K({ hx: -.04, hy: .92, hp: -.12, sp: -.16, cp: -.16, ht: .26, nx: .44, ny: 2.20, nz: .66, np: -.4, fx: .50, fy: 2.26, fz: -.52, fp: -.4, nfx: -.34, ffx: .34, dp: .22 });      // it does what his hands do
// caught: spread out in a ball of sand, and hanging out of a mouth, head down, arms dangling past it
const CLUMP = K({ hx: 0, hy: .92, hp: 0, sp: -.10, cp: -.10, ht: 0, st: 0, ct: 0, nx: .10, ny: 1.86, nz: 1.12, fx: .10, fy: 1.86, fz: -1.12, nfx: 0, nfz: .52, nfw: .2, ffx: 0, ffz: .52, ffw: -.2, dp: .10, look: 0 }), DANGLE = K({ hx: 0, hy: .98, hp: .10, sp: .14, cp: .12, ht: .06, st: 0, ct: 0, nx: .30, ny: 2.26, nz: .52, fx: .20, fy: 2.30, fz: -.46, nfx: -.06, nfz: .10, nft: -.9, ffx: .06, ffz: .10, fft: -.9, dp: .34, look: 0 });

// ---- the Mixing Lab: a roar with both arms flung wide, adrift in the pull of the other one, and curled up before he opens his eyes
const ROAR = K({ hx: .04, hy: .76, hp: -.16, sp: -.26, cp: -.28, ht: .10, st: 0, ct: 0, nx: -.22, ny: 1.56, nz: 1.16, np: .3, fx: -.18, fy: 1.60, fz: -1.12, fp: .3, nfx: -.34, nfz: .38, ffx: .34, ffz: .36, nk: .4, fk: .4, dp: -.16, look: .3 });
const DRIFT = { ...blank(), hy: .96, hp: -.20, sp: -.24, cp: -.24, ht: .20, dp: -.50, look: .3, nx: -.34, ny: 1.30, nz: .92, fx: -.30, fy: 1.36, fz: -.88, nfx: -.24, nfy: .10, nft: -1.0, ffx: .02, ffy: .22, fft: -.9 };
const CURL = K({ hx: -.02, hy: .46, hp: .74, sp: .36, cp: .26, ht: .16, nx: .36, ny: .84, nz: .26, np: .2, fx: .38, fy: .92, fz: -.18, fp: .2, nfx: -.30, ffx: .32, nk: .3, fk: .3, dp: .56, look: .1 });

const E = { l: (u) => u, o: (u) => 1 - (1 - u) ** 3, i: (u) => u * u, x: (u) => u * u * (3 - 2 * u), b: (u) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 };
// anim -> [frame, pose, ease into it]. The powers' frames match sim.js; punches are stretched to fit it (fighter.js).
// ---- the Lightning and Metal powers
const ZAP_W = K({ hx: -.16, hy: .74, hp: .04, ht: .86, st: .2, ct: .34, nx: -.36, ny: 1.18, nz: .66, np: .5, fx: .72, fy: 1.46, fz: -.06, ffx: .34 }), ZAP_H = K({ hx: .36, hy: .66, hp: .22, sp: .04, ht: -.34, st: -.28, ct: -.50, cr: .06, nx: 1.58, ny: 1.50, nz: -.02, nw: -.3, fx: -.44, fy: 1.42, fz: -.74, fp: .5, nfx: -.52, nft: -.7, nfw: .1, ffx: .76, dp: .02 });      // one straight arm, the other thrown back
const ZAP_A = K({ hp: .06, ht: -.30, st: -.26, ct: -.46, nx: 1.50, ny: 1.34, nz: 0, nw: -.3, fx: -.44, fy: 1.50, fz: -.72, nfx: -.34, nfy: .36, ffx: .10, ffy: .62 }, AP), TOSS = K({ hx: .26, hy: .62, hp: .44, sp: .12, ht: -.12, st: -.2, ct: -.34, nx: 1.10, ny: 1.16, nz: .08, nw: .4, fx: -.12, fy: 1.10, fz: -.62, nfx: -.44, nft: -.6, ffx: .62, dp: -.2 });
const TO_SKY = K({ hx: .02, hy: .95, hp: -.10, sp: -.16, cp: -.14, ht: .34, ct: -.10, nx: .20, ny: 2.36, nz: .22, np: .1, fx: .06, fy: .96, fz: -.78, fp: .5, nfx: -.32, nft: -.2, ffx: .32, dp: .34 }), THUMB = K({ hx: .08, hy: .78, hp: .10, ht: .10, ct: -.16, nx: .84, ny: .92, nz: .30, np: .4, fx: -.02, fy: .96, fz: -.70, fp: .5, ffx: .40, dp: -.12 });      // one fist to the sky, and down with it
const GOD = { ...blank(), hy: .96, hp: -.06, sp: -.12, cp: -.16, ht: .16, dp: -.10, look: .6, nx: .0, ny: 1.26, nz: 1.08, np: .3, fx: .04, fy: 1.30, fz: -1.06, fp: .3, nfx: .12, nfy: .40, nft: -.5, nk: .2, ffx: -.18, ffy: .10, fft: -1.0 }, GOD_ORB = K({ sp: -.24, cp: -.20, nx: .02, ny: 2.32, nz: .24, np: .1, fx: .02, fy: 2.32, fz: -.24, fp: .1, dp: .30 }, GOD), GOD_N = K({ ct: -.40, st: -.2, nx: .70, ny: .86, nz: .40 }, GOD), GOD_NW = K({ ct: .34, st: .16, nx: -.26, ny: 2.14, nz: .72 }, GOD), GOD_F = K({ ct: .40, st: .2, fx: .72, fy: .90, fz: -.34 }, GOD), GOD_FW = K({ ct: -.34, st: -.16, fx: -.22, fy: 2.14, fz: -.70 }, GOD);
const SHOCK = { ...blank(), hy: .93, hp: -.12, sp: -.16, cp: -.18, ht: .30, dp: -.40, look: .3, nx: -.06, ny: 1.66, nz: 1.08, np: .2, fx: .0, fy: 1.70, fz: -1.04, fp: .2, nfx: -.30, nfy: .08, nfz: .40, nft: -.6, ffx: .28, ffy: .08, ffz: .38, fft: -.6 };
const SAW_W = K({ hx: -.14, hy: .62, hp: .20, ht: 1.12, st: .32, ct: .50, cr: .10, nx: -.62, ny: 1.10, nz: .78, np: .5, fx: .66, fy: 1.40, fz: .02, ffx: .40, nk: .25 }), SAW_H = K({ hx: .36, hy: .62, hp: .30, sp: .08, ht: -.40, st: -.32, ct: -.54, nx: 1.46, ny: 1.14, nz: .06, nw: .4, fx: -.20, fy: 1.14, fz: -.66, fp: .3, nfx: -.48, nft: -.7, ffx: .74, dp: -.1 });
const IRON_W = K({ hx: -.02, hy: .60, hp: .38, sp: .22, cp: .16, ht: .22, nx: .44, ny: 1.42, nz: -.12, np: .5, fx: .40, fy: 1.34, fz: .14, fp: .5, nfx: -.38, ffx: .38, nk: .3, fk: .2, dp: .20 }), IRON_H = K({ hx: .0, hy: .76, hp: -.10, sp: -.14, cp: -.20, ht: .20, nx: .04, ny: 1.20, nz: .98, np: .8, fx: .08, fy: 1.24, fz: -.94, fp: .8, nfx: -.42, nfz: .32, ffx: .40, ffz: .32, nk: .3, dp: -.06 });
// the magnet: fists pulled apart, fists slammed together, fists pressing on something between them, over his head
const MG_A = K({ hx: .04, hy: .64, hp: .22, sp: .10, cp: .04, ht: 0, st: 0, ct: 0, nx: .46, ny: 1.42, nz: 1.12, np: .4, fx: .46, fy: 1.42, fz: -1.12, fp: .4, nfx: -.42, nfz: .34, ffx: .40, ffz: .32, nk: .35, dp: -.06 }), MG_C = K({ hx: .20, hy: .60, hp: .34, sp: .16, nx: .92, ny: 1.32, nz: .19, np: .1, fx: .92, fy: 1.32, fz: -.19, fp: .1, dp: -.10 }, MG_A);
const MG_U = K({ hx: .02, hy: .82, hp: -.06, sp: -.14, cp: -.16, nx: .34, ny: 2.16, nz: .62, np: -.2, fx: .34, fy: 2.16, fz: -.62, fp: -.2, dp: .30 }, MG_A), MG_Q = K({ hy: .66, hp: .02, nx: .40, ny: 2.10, nz: .20, fx: .40, fy: 2.10, fz: -.20 }, MG_U), MG_T = K({ hx: -.12, hy: .96, hp: -.20, sp: -.32, cp: -.26, nx: -.22, ny: 2.28, nz: .30, fx: -.22, fy: 2.28, fz: -.30, nft: -.3, dp: .10 }, MG_U), MG_D = K({ hx: .26, hy: .48, hp: .94, sp: .36, cp: .14, nx: .98, ny: .22, nz: .34, np: .2, fx: .98, fy: .22, fz: -.34, fp: .2, nft: -.6, dp: -.40 }, MG_A);
const FST_W = K({ hx: -.04, hy: .50, hp: .44, sp: .26, cp: .20, ht: .16, st: 0, ct: 0, nx: .46, ny: 1.18, nz: .16, np: .7, fx: .46, fy: 1.14, fz: -.16, fp: .7, nfx: -.36, nfz: .26, ffx: .36, ffz: .26, nk: .3, fk: .2, dp: .34 }), FST_H = K({ hx: .02, hy: .84, hp: -.16, sp: -.22, cp: -.24, ht: .06, nx: .30, ny: 1.62, nz: .92, np: .9, fx: .30, fy: 1.64, fz: -.90, fp: .9, nfx: -.42, nfz: .32, ffx: .38, ffz: .30, nk: .3, dp: .16 });
// ---- Robot: the arm he fires, a slap on the floor, pulling two towers up, and the joystick. Then the mech: it is much bigger than they are, so it aims down
const RKT_W = K({ hx: -.12, hy: .72, hp: .10, ht: .92, st: .26, ct: .40, nx: -.30, ny: 1.22, nz: .62, np: .3, fx: .62, fy: 1.30, fz: .16, ffx: .40, nk: .2 }), RKT_H = K({ hx: .18, hy: .66, hp: .06, sp: -.04, ht: -.30, st: -.22, ct: -.42, nx: 1.44, ny: 1.42, nz: .02, nw: -.2, fx: .52, fy: 1.26, fz: -.08, nfx: -.56, nft: -.4, nfw: .2, ffx: .66, nk: .1, dp: .04 }), RKT_B = K({ hx: -.16, hy: .74, hp: -.12, sp: -.12, ny: 1.56, nx: 1.20 }, RKT_H), RKT_L = K({ hx: -.04, hy: .80, ht: .10, st: -.08, ct: -.14, nx: .86, ny: 1.22, nz: .26, np: .2, fx: .30, fy: .98, fz: -.52, ffx: .46, nfx: -.40 }), RKT_C = K({ hx: -.18, hy: .74, hp: -.06, ht: .60, st: .16, ct: .24, nx: .10, ny: 1.34, nz: .56, np: .4, ffx: .36, ffy: .06, fft: .3 });
const ARKT = K({ hp: .10, ht: -.30, st: -.24, ct: -.42, nx: 1.24, ny: .82, nz: .02, fx: .40, fy: 1.30, fz: -.20, nfx: -.40, nfy: .40, ffx: .10, ffy: .64 }, AP), SLAP = K({ hx: .28, hy: .40, hp: .98, sp: .36, cp: .12, ht: -.10, nx: .98, ny: .10, nz: .20, np: -1.1, fx: -.20, fy: 1.10, fz: -.70, fp: .4, ffx: .64, nfx: -.42, nft: -.8, dp: -.46 });
const PULL_W = K({ hx: .08, hy: .46, hp: .72, sp: .28, ht: .04, st: 0, ct: 0, nx: .56, ny: .36, nz: .66, np: -.4, fx: .58, fy: .36, fz: -.62, fp: -.4, nfx: -.38, ffx: .42, nk: .3, fk: .2, dp: -.30 }), PULL_H = K({ hx: .0, hy: .90, hp: -.10, sp: -.12, cp: -.14, ht: .10, st: 0, ct: 0, nx: .62, ny: 1.96, nz: .70, np: .2, fx: .64, fy: 2.0, fz: -.64, fp: .2, nfx: -.36, ffx: .38, dp: .12 });
const STICK = K({ hx: .04, hy: .70, hp: .26, sp: .14, cp: .06, ht: .06, st: 0, ct: 0, nx: .72, ny: 1.16, nz: .16, np: -.2, fx: .74, fy: 1.00, fz: -.22, fp: -.3, nfx: -.40, nfz: .30, ffx: .34, ffz: .28, nk: .2, dp: .34 });
const MS_J0 = K({ hx: -.08, hy: .84, hp: .06, ht: .30, fx: .02, fy: 1.34, fz: -.46, fp: .3, nx: .46, ny: 1.10, nz: .44 }), MS_J1 = K({ hx: .26, hy: .66, hp: .52, sp: .22, ht: .74, st: .22, ct: .36, fx: 1.24, fy: .74, fz: -.06, nx: -.06, ny: 1.10, nz: .74, ffx: .58, nfx: -.44, nft: -.4, dp: -.30 }), MS_C0 = K({ hx: -.04, hy: .82, hp: .10, ht: .92, st: .24, ct: .36, nx: -.32, ny: 1.40, nz: .70, np: .4, fx: .62, fy: 1.10, fz: -.04 }), MS_C1 = K({ hx: .32, hy: .64, hp: .58, sp: .24, ht: -.36, st: -.28, ct: -.46, nx: 1.28, ny: .72, nz: .0, fx: -.06, fy: 1.10, fz: -.64, ffx: .66, nfx: -.44, nft: -.7, dp: -.34 });
const MS_H0 = K({ hx: -.10, hy: .90, hp: -.10, sp: -.14, ht: -.20, st: -.20, ct: -.34, fx: -.10, fy: 2.10, fz: -.62, fp: .5, nx: .56, ny: 1.10, nz: .44 }), MS_H1 = K({ hx: .24, hy: .60, hp: .78, sp: .30, cp: .10, ht: .70, st: .20, ct: .34, fx: 1.00, fy: .46, fz: .04, fp: .3, nx: -.20, ny: 1.10, nz: .76, ffx: .62, nfx: -.46, nft: -.7, dp: -.44 }), MS_U0 = K({ hx: -.02, hy: .40, hp: .78, sp: .30, ht: .90, st: .20, ct: .30, nx: -.30, ny: .22, nz: .60, fx: .64, fy: .96, ffx: .50, nk: .35, dp: -.36 }), MS_U1 = K({ hx: .28, hy: 1.0, hp: -.06, sp: -.14, cp: -.16, ht: -.44, st: -.28, ct: -.40, nx: .98, ny: 1.92, nz: .04, fx: -.24, fy: .90, fz: -.66, ffx: .46, nfx: -.20, nft: -.8, dp: .12 });
const EYES0 = K({ hx: -.10, hy: .80, hp: -.16, sp: -.18, cp: -.12, ht: .14, dp: -.10, nx: -.02, ny: .96, nz: .84, fx: .02, fy: .98, fz: -.80, look: .2 }), EYES1 = K({ hx: .12, hy: .72, hp: .30, sp: .16, cp: .10, ht: .10, dp: -.52, nx: -.22, ny: .84, nz: .84, np: .3, fx: -.18, fy: .86, fz: -.80, fp: .3, ffx: .52, look: .2 }), EYES2 = K({ hp: .18, sp: .06, dp: .02 }, EYES1);
const FLY_M = K({ hy: .98, hp: .10, sp: .02, ht: .10, nx: -.10, ny: .74, nz: .80, np: .3, fx: -.06, fy: .76, fz: -.76, fp: .3, nfx: -.18, nfy: .06, nft: -1.0, ffx: .06, ffy: .20, fft: -1.0, dp: .16 }), DROP_M = K({ hy: .92, hp: .20, sp: .06, nx: -.10, ny: 1.76, nz: .92, fx: -.06, fy: 1.80, fz: -.88, nfx: .10, nfy: .36, nft: .2, ffx: .24, ffy: .30, fft: .2, dp: -.30 }, FLY_M), LAND_M = K({ hx: .08, hy: .40, hp: .74, sp: .28, ht: .10, nx: .62, ny: .20, nz: .54, fx: .24, fy: .92, fz: -.86, nfx: -.40, nfz: .34, ffx: .46, ffz: .34, nk: .5, fk: .5, dp: -.40 });
const PODS = K({ hx: -.10, hy: .66, hp: .30, sp: .10, cp: .10, ht: .06, st: 0, ct: 0, nx: .20, ny: .84, nz: .84, np: .4, fx: .22, fy: .86, fz: -.80, fp: .4, nfx: -.46, nfz: .34, ffx: .42, ffz: .32, nk: .3, fk: .2, dp: .0 }), CHARGE = K({ hx: -.14, hy: .66, hp: -.04, sp: -.10, cp: -.16, ht: -.06, st: 0, ct: 0, nx: -.10, ny: 1.26, nz: 1.02, np: .6, fx: -.06, fy: 1.28, fz: -.98, fp: .6, nfx: -.50, nfz: .34, ffx: .44, ffz: .34, nk: .3, dp: .02 }), FIRE_M = K({ hx: -.02, hy: .62, hp: .30, sp: .12, cp: .06, ht: -.10, nx: -.30, ny: 1.02, nz: 1.0, fx: -.26, fy: 1.04, fz: -.96, nfx: -.62, nft: -.3, ffx: .56, dp: -.14 }, CHARGE);
const CLAWED = { ...blank(), hy: .96, hp: .04, sp: .10, cp: .06, ht: .62, st: .10, ct: 0, nx: .30, ny: 1.02, nz: .86, fx: .30, fy: 1.02, fz: -.80, nfx: .05, nfy: .08, nfz: .26, nft: -.6, ffx: .05, ffy: .08, ffz: .26, fft: -.6, dp: -.10, look: .3 }, HANGM = { ...blank(), hy: .98, hp: -.04, sp: -.06, cp: -.08, ht: .20, st: 0, ct: 0, nx: .06, ny: 1.34, nz: 1.16, fx: .06, fy: 1.36, fz: -1.12, nfx: .02, nfy: .04, nfz: .34, nft: -.5, ffx: .06, ffy: .06, ffz: .34, fft: -.5, dp: .02, look: .6 }, FLEX = K({ hx: -.02, hy: .84, hp: -.10, sp: -.16, cp: -.18, ht: .18, st: 0, ct: 0, nx: .16, ny: 1.72, nz: 1.02, np: .7, fx: .18, fy: 1.74, fz: -.98, fp: .7, nfx: -.40, nfz: .34, ffx: .38, ffz: .34, dp: .10 });
// ---- Shadow: dropping through the floor with his arms up, shooting out of it, a hand that closes in the air, and what it is like to be on the other end
const DROPIN = K({ hy: .74, hp: .10, sp: .04, ht: .20, nx: .10, ny: 1.96, nz: .74, np: .2, fx: .14, fy: 1.98, fz: -.70, fp: .2, nfx: -.22, nfy: .10, ffx: .24, ffy: .10, dp: .10 }), CLAW_W = K({ hx: .10, hy: .58, hp: .58, sp: .22, ht: .20, nx: .92, ny: .46, nz: .34, np: -.6, fx: .10, fy: 1.02, fz: -.72, ffx: .54, nfx: -.40, nft: -.5, dp: -.26 }), CLAW_H = K({ hx: .14, hy: .78, hp: .04, sp: -.06, cp: -.08, ht: .36, nx: .96, ny: 1.66, nz: .34, np: .6, fx: .06, fy: .92, fz: -.80, ffx: .52, nfx: -.40, dp: .02 }), CLAW_S = K({ nx: .74, ny: 1.42, np: .9, hy: .72, dp: -.06 }, CLAW_H);
const CLUTCH = { ...blank(), hy: .92, hp: -.06, sp: -.12, cp: -.14, ht: 0, dp: -.30, look: .2, nx: .10, ny: 1.96, nz: .92, fx: .12, fy: 1.98, fz: -.88, nfx: .06, nfy: .10, nfz: .16, nft: -.6, ffx: .02, ffy: .10, ffz: .16, fft: -.6 }, FLAIL = { ...blank(), hy: .92, hp: .10, sp: .10, cp: .06, ht: .1, dp: .20, look: 0, nx: .44, ny: 1.70, nz: .46, np: .6, fx: .46, fy: 1.74, fz: -.40, fp: .6, nfx: .10, nfy: .26, nft: -.4, ffx: .16, ffy: .30, fft: -.4 }, COWER = K({ hx: -.12, hy: .72, hp: .20, sp: .14, cp: .08, ht: .20, nx: .40, ny: 1.24, nz: .36, np: .4, fx: .46, fy: 1.30, fz: -.26, fp: .4, nfx: -.34, ffx: .32, nk: .3, fk: .2, dp: .02, look: 0 });
// ---- Magnet: everything goes where his hands point. A swing with the big magnet, a yank, a shove, and the hand that lifts people without touching them
const RINGUP = K({ hx: -.02, hy: .86, hp: -.14, sp: -.18, cp: -.18, ht: .06, st: 0, ct: 0, nx: .16, ny: 1.98, nz: .92, np: .2, nw: -.3, fx: .20, fy: 2.02, fz: -.86, fp: .2, fw: -.3, nfx: -.34, nfz: .32, ffx: .32, ffz: .30, dp: .16 }), FLINGN = K({ hx: .26, hy: .72, hp: .20, ht: -.24, st: -.24, ct: -.42, nx: 1.44, ny: 1.42, nz: .04, nw: -.8, fx: -.08, fy: 1.22, fz: -.66, fp: .3, nfx: -.46, nft: -.5, ffx: .56 }), FLINGF = K({ hx: .26, hy: .72, hp: .20, ht: 1.10, st: .30, ct: .48, fx: 1.44, fy: 1.46, fz: .0, fw: .8, nx: -.10, ny: 1.24, nz: .72, np: .3, nfx: -.46, nft: -.5, ffx: .56 });
const MAG_W = K({ hx: -.16, hy: .76, hp: -.14, sp: -.16, cp: -.10, ht: .96, st: .26, ct: .38, nx: -.42, ny: 2.02, nz: .60, np: .4, fx: .72, fy: 1.36, fz: -.08, ffx: .34, ffy: .10, nfx: -.44, nk: .3 }), MAG_H = K({ hx: .34, hy: .66, hp: .26, sp: .08, ht: -.10, st: -.20, ct: -.34, nx: 1.28, ny: 1.30, nz: .16, np: -.2, fx: .98, fy: 1.02, fz: -.12, nfx: -.52, nft: -.5, ffx: .66, nk: .2, dp: -.06 }), MAG_P = K({ hx: -.30, hy: .62, hp: -.26, sp: -.10, cp: -.06, ht: .30, st: 0, ct: -.10, nx: .78, ny: 1.36, nz: .22, np: -.2, fx: .62, fy: 1.14, fz: -.10, nfx: -.58, nk: .4, ffx: .52, fft: .30, dp: .14 });
const REP_W = K({ hx: -.22, hy: .66, hp: .02, sp: .06, ht: .60, st: .16, ct: .20, nx: .16, ny: 1.26, nz: .46, np: .3, fx: .22, fy: 1.10, fz: -.12, nfx: -.52, nk: .3, ffx: .40 }), REP_H = K({ hx: .46, hy: .60, hp: .40, sp: .14, cp: .06, ht: -.06, st: -.16, ct: -.26, nx: 1.52, ny: 1.32, nz: .10, np: -.1, fx: 1.22, fy: 1.08, fz: -.14, nfx: -.66, nft: -.8, ffx: .82, dp: -.18 });
const MIND_W = K({ hx: -.08, hy: .78, hp: .04, sp: .04, ht: .80, st: .16, ct: .22, nx: -.06, ny: 1.20, nz: .64, np: .5, fx: .24, fy: 1.74, fz: -.30, fp: .6, nfx: -.42, ffx: .32, dp: .02 }), MIND_H = K({ hx: .14, hy: .80, hp: .04, sp: -.02, cp: -.04, ht: .06, st: -.10, ct: -.22, nx: 1.34, ny: 1.72, nz: .16, np: .3, nw: -.9, fx: .22, fy: 1.76, fz: -.28, fp: .6, nfx: -.42, ffx: .46, dp: .10 }), MIND_S = K({ hx: .24, hy: .50, hp: .60, sp: .26, cp: .10, ht: -.10, nx: 1.18, ny: .44, nz: .20, np: -.9, fx: -.10, fy: 1.24, fz: -.70, fp: .3, nfx: -.44, ffx: .60, nk: .3, fk: .2, dp: -.30 }), MIND_T0 = K({ hx: -.04, ht: .90, st: .24, ct: .40, nx: .16, ny: 1.60, nz: .86, nw: -.6, fx: .20, fy: 1.40, fz: -.50 }, MIND_H), MIND_T1 = K({ hx: .22, hy: .70, hp: .18, ht: -.40, st: -.30, ct: -.50, nx: 1.42, ny: 1.42, nz: -.40, nw: .5, fx: -.20, fy: 1.20, fz: -.72, nfx: -.46, nft: -.6, ffx: .60 }, MIND_H);
const WRECK_W = K({ hy: .94, hp: -.10, sp: -.16, cp: -.16, ht: .20, nx: .22, ny: 2.24, nz: .30, np: .2, fx: .30, fy: 2.20, fz: -.26, fp: .2, nfx: -.26, nfy: .04, nft: -.6, ffx: .28, dp: .26 }), WRECK_H = K({ hx: -.10, hy: .48, hp: .40, sp: .20, cp: .06, ht: .30, nx: .52, ny: .84, nz: .30, np: -.2, fx: .56, fy: .88, fz: -.20, fp: -.2, nfx: -.44, ffx: .42, nk: .4, fk: .3, dp: .06 });
const FLY_LOW = { ...blank(), hy: .92, hp: -.04, sp: -.06, cp: -.08, ht: .22, nx: -.02, ny: 1.06, nz: .98, np: .2, nw: .4, fx: .02, fy: 1.06, fz: -.96, fp: .2, fw: .4, nfx: -.16, nfy: .14, nfz: .16, nft: -.9, ffx: .12, ffy: .34, ffz: .12, fft: -.7, dp: -.12 }, FLY_UP = { ...FLY_LOW, hp: -.20, sp: -.22, cp: -.22, nx: .02, ny: 2.02, nz: 1.02, nw: -.4, fx: .06, fy: 2.04, fz: -1.00, fw: -.4, ffy: .40, dp: .20 }, FLY_MID = { ...FLY_LOW, nx: .40, ny: 1.70, nz: .86, nw: -.5, fx: .46, fy: 1.70, fz: -.80, fw: -.5, dp: -.10 }, FLY_DN = { ...FLY_LOW, hp: .36, sp: .24, cp: .10, nx: .74, ny: .66, nz: .52, np: -.5, fx: .76, fy: .66, fz: -.48, fp: -.5, nfx: -.30, nfy: .34, ffx: -.10, ffy: .50, dp: -.40 };
// ---- Poison: he spits, he lobs, he calls something up out of the floor, and he rides the king
const SPIT_W = K({ hx: -.22, hy: .78, hp: -.22, sp: -.28, cp: -.30, ht: .34, nx: -.10, ny: 1.14, nz: .78, np: .4, fx: .10, fy: 1.16, fz: -.72, fp: .4, nfx: -.44, nk: .2, ffx: .34, ffy: .08, fft: .3, dp: -.46 }), SPIT_H = K({ hx: .34, hy: .64, hp: .50, sp: .30, cp: .20, ht: .10, nx: -.34, ny: 1.06, nz: .80, np: .5, fx: -.28, fy: 1.10, fz: -.76, fp: .5, nfx: -.50, nft: -.5, ffx: .66, dp: -.44 });
const STINK_W = K({ hx: -.14, hy: .60, hp: .26, sp: .20, cp: .10, ht: .70, st: .14, ct: .20, nx: .16, ny: .96, nz: .56, np: .5, nw: .5, fx: .34, fy: 1.24, fz: .06, fp: .6, fw: -.4, nfx: -.42, nk: .3, ffx: .36 }), STINK_H = K({ hx: .32, hy: .74, hp: .22, sp: .06, ht: -.04, st: -.10, ct: -.18, nx: 1.24, ny: 1.42, nz: .34, nw: -.8, fx: 1.22, fy: 1.46, fz: -.30, fw: .8, nfx: -.50, nft: -.5, ffx: .62 });
const RIDE = K({ hy: .66, hp: .16, sp: .02, cp: -.04, ht: .16, nx: .22, ny: 1.10, nz: .78, np: .4, fx: .26, fy: 1.14, fz: -.72, fp: .4, nfx: -.30, nfz: .34, ffx: .32, ffz: .34, nk: .4, fk: .4 }), RIDE_L = K({ hy: .44, hp: .46, sp: .20, cp: .06, nx: .10, ny: .76, nz: .80, fx: .14, fy: .80, fz: -.74, dp: -.16 }, RIDE), RIDE_U = K({ hy: .96, hp: -.08, sp: -.14, cp: -.16, nx: .16, ny: 2.02, nz: .84, np: .2, fx: .20, fy: 2.06, fz: -.80, fp: .2, nfy: .04, nft: -.5, ffy: .06, fft: -.4, dp: .10 }, RIDE), RIDE_P = K({ hy: .58, hp: .40, sp: .18, ht: -.20, st: -.16, ct: -.30, nx: 1.10, ny: .70, nz: .18, np: -.6, fx: -.24, fy: 1.40, fz: -.74, fp: .3, dp: -.46 }, RIDE), RIDE_J = K({ hx: -.04, hy: .84, hp: -.18, sp: -.22, cp: -.20, ht: .56, nx: .24, ny: 1.02, nz: .52, np: .9, nw: .6, fx: .30, fy: 1.04, fz: -.46, fp: .9, fw: -.6, dp: -.22, look: .6 }, RIDE), RIDE_J2 = K({ hy: .78, hp: -.04, sp: -.06, cp: -.04, dp: .06 }, RIDE_J);
// ---- and what it is like: held up by nothing, floating, with a planet on his hands, and inside a slime
const LIFTED = { ...blank(), hy: .96, hp: -.12, sp: -.16, cp: -.18, ht: .04, dp: -.34, look: .1, nx: -.08, ny: 1.42, nz: 1.06, np: .1, fx: -.06, fy: 1.46, fz: -1.02, fp: .1, nfx: -.10, nfy: .10, nfz: .20, nft: -.8, ffx: .08, ffy: .16, ffz: .20, fft: -.8 }, PRESSED = K({ hy: .52, hp: .22, sp: .10, cp: .02, ht: .06, st: 0, ct: 0, nx: .10, ny: 2.00, nz: .58, np: .8, nw: -1.2, fx: .14, fy: 2.02, fz: -.54, fp: .8, fw: -1.2, nfx: -.28, nfz: .40, ffx: .28, ffz: .40, nk: .5, fk: .5, dp: .30, look: 0 }), JELLIED = { ...blank(), hy: .92, hp: .20, sp: .16, cp: .10, ht: .30, dp: -.10, look: .2, nx: .56, ny: 1.42, nz: .60, np: .3, fx: .60, fy: 1.50, fz: -.52, fp: .3, nfx: -.04, nfy: .22, nfz: .20, nft: -.5, ffx: .24, ffy: .38, ffz: .20, fft: -.4 };
export const ANIM = {
  scrapring: [[0, STANCE], [7, HIDE, "o"], [12, RINGUP, "b"], [17, RINGUP, "l"], [26, STANCE, "x"]],
  scrapringAir: [[0, JUMP_TUCK], [5, JUMP_TUCK, "l"], [10, FLY_UP, "b"], [14, FLY_UP, "l"], [22, JUMP_DN, "x"]],
  scrapshot: [[0, STANCE], [4, HIDE, "o"], [7, FLINGN, "o"], [9, FLINGN, "l"], [12, FLINGF, "o"], [14, FLINGF, "l"], [17, FLINGN, "o"], [19, FLINGN, "l"], [22, FLINGF, "o"], [24, FLINGF, "l"], [27, FLINGN, "o"], [29, FLINGN, "l"], [32, FLINGF, "o"], [34, FLINGF, "l"], [37, FLINGN, "o"], [60, FLINGN, "l"]],
  scrapshotAir: [[0, JUMP_TUCK], [7, ACROSS_H, "o"], [9, ACROSS_H, "l"], [12, AJAB_H, "o"], [14, AJAB_H, "l"], [17, ACROSS_H, "o"], [19, ACROSS_H, "l"], [22, AJAB_H, "o"], [24, AJAB_H, "l"], [27, ACROSS_H, "o"], [29, ACROSS_H, "l"], [32, AJAB_H, "o"], [34, AJAB_H, "l"], [37, ACROSS_H, "o"], [60, ACROSS_H, "l"]],
  scrapend: [[0, FLINGN], [3, FLINGN, "l"], [10, STANCE, "x"], [20, STANCE, "l"]],
  polarpull: [[0, STANCE], [6, MAG_W, "o"], [8, MAG_W, "l"], [11, MAG_H, "o"], [14, MAG_H, "l"], [20, MAG_P, "o"], [30, MAG_P, "l"], [40, STANCE, "x"]],
  polarpullAir: [[0, JUMP_TUCK], [5, ASLASH_W, "o"], [9, ACROSS_H, "o"], [13, ACROSS_H, "l"], [20, AP, "o"], [26, AP, "l"], [34, JUMP_DN, "x"]],
  polarpush: [[0, MAG_P], [5, REP_W, "o"], [8, REP_H, "i"], [16, REP_H, "l"], [32, STANCE, "x"]],
  polarpushAir: [[0, AP], [4, ACROSS_W, "o"], [7, ACROSS_H, "i"], [12, ACROSS_H, "l"], [20, JUMP_UP, "x"], [26, JUMP_TUCK, "x"]],
  mindgrab: [[0, STANCE], [9, MIND_W, "o"], [13, MIND_W, "l"], [17, MIND_H, "b"], [26, MIND_H, "l"], [46, STANCE, "x"]],
  mindgrabAir: [[0, JUMP_TUCK], [9, ACROSS_W, "o"], [13, ACROSS_W, "l"], [17, ACROSS_H, "b"], [26, ACROSS_H, "l"], [46, JUMP_DN, "x"]],
  mindslam: [[0, MIND_H], [1, K({ ny: 2.1, nx: 1.0 }, MIND_H), "o"], [5, MIND_S, "i"], [14, MIND_S, "l"], [28, STANCE, "x"], [40, STANCE, "l"]],
  mindthrow: [[0, MIND_H], [3, MIND_T0, "o"], [7, MIND_T1, "i"], [15, MIND_T1, "l"], [28, STANCE, "x"], [40, STANCE, "l"]],
  wreckball: [[0, STANCE], [8, WRECK_W, "o"], [11, WRECK_W, "l"], [15, WRECK_H, "i"], [24, WRECK_H, "l"], [40, STANCE, "x"]],
  orbcall: [[0, STANCE], [6, CROUCH, "o"], [12, FLY_LOW, "x"], [28, FLY_LOW, "l"], [36, FLY_DN, "x"], [40, FLY_UP, "o"], [600, FLY_UP, "l"]],
  orb: [[0, FLY_UP], [40, FLY_MID, "x"], [52, FLY_UP, "x"], [66, FLY_MID, "x"], [78, FLY_UP, "x"], [92, FLY_MID, "x"], [104, FLY_UP, "x"], [122, FLY_MID, "x"], [136, FLY_UP, "x"], [146, FLY_DN, "i"], [218, FLY_DN, "l"], [226, FLY_MID, "x"], [231, FLY_DN, "i"], [252, FLY_DN, "l"], [272, JUMP_DN, "x"], [286, STANCE, "x"]],
  slimehat: [[0, STANCE], [9, LOB_W, "o"], [13, LOB_H, "i"], [19, LOB_E, "o"], [23, LOB_E, "l"], [34, STANCE, "x"]],
  slimehatAir: [[0, JUMP_TUCK], [7, ASLASH_W, "o"], [11, ASLASH_N, "i"], [19, ASLASH_N, "l"], [30, JUMP_DN, "x"]],
  cobra: [[0, STANCE], [7, PULL_W, "o"], [10, PULL_W, "l"], [16, PULL_H, "b"], [23, PULL_H, "l"], [34, STANCE, "x"]],
  poisonpool: [[0, STANCE], [9, SPIT_W, "o"], [11, SPIT_W, "l"], [14, SPIT_H, "i"], [21, SPIT_H, "l"], [34, STANCE, "x"]],
  poisonpoolAir: [[0, JUMP_TUCK], [6, ASLAM_W, "o"], [10, ASLAM_H, "i"], [16, ASLAM_F, "o"], [28, JUMP_DN, "x"]],
  stinkcloud: [[0, STANCE], [9, STINK_W, "o"], [12, STINK_W, "l"], [16, STINK_H, "b"], [23, STINK_H, "l"], [36, STANCE, "x"]],
  stinkcloudAir: [[0, JUMP_TUCK], [8, ACROSS_W, "o"], [12, ACROSS_H, "b"], [19, ACROSS_H, "l"], [30, JUMP_DN, "x"]],
  kingcall: [[0, STANCE], [6, CROUCH, "o"], [10, RIDE_L, "o"], [28, RIDE_U, "x"], [36, RIDE_U, "l"], [44, RIDE, "x"]],
  kinghop: [[0, RIDE], [11, RIDE_L, "x"], [17, RIDE_U, "o"], [36, RIDE_U, "l"], [44, RIDE_P, "x"], [47, RIDE_L, "i"], [54, RIDE, "x"]],
  kingleap: [[0, RIDE], [15, RIDE_L, "x"], [19, RIDE_L, "l"], [24, RIDE_U, "o"], [62, RIDE_U, "l"], [76, RIDE_P, "x"], [92, RIDE_P, "l"], [94, RIDE_L, "i"], [104, RIDE, "x"]],
  kingchew: [[0, RIDE_L], [10, RIDE_J, "x"], [16, RIDE_J2, "x"], [22, RIDE_J, "x"], [28, RIDE_J2, "x"], [34, RIDE_J, "x"], [40, RIDE_J2, "x"], [46, RIDE_J, "x"], [52, RIDE_J2, "x"], [58, RIDE_J, "x"], [64, RIDE_J2, "x"], [74, RIDE_L, "x"], [83, RIDE_L, "l"], [88, RIDE_P, "o"], [110, RIDE, "x"]],
  kingend: [[0, RIDE], [20, RIDE_L, "x"], [40, STANCE, "x"]],
  sneak: [[0, STANCE], [4, CROUCH, "o"], [8, DROPIN, "o"], [600, DROPIN, "l"]],
  sneakup: [[0, UP_W], [2, UP_H, "i"], [10, UP_H, "l"], [17, UP_L, "x"], [27, STANCE, "x"]],
  clone: [[0, STANCE], [8, HIDE, "o"], [11, HIDE, "l"], [16, WIDE, "b"], [21, WIDE, "l"], [31, STANCE, "x"]],
  cloneswap: [[0, STANCE], [4, HIDE, "o"], [14, STANCE, "x"]],
  shadowhand: [[0, STANCE], [8, POUND_W, "o"], [13, CLAW_W, "i"], [19, CLAW_W, "l"], [27, CLAW_H, "b"], [32, CLAW_S, "o"], [41, STANCE, "x"]],
  wisp: [[0, STANCE], [7, CAST_W, "o"], [10, CAST_W, "l"], [13, CAST_H, "o"], [19, CAST_H, "l"], [31, STANCE, "x"]],
  wispAir: [[0, JUMP_TUCK], [6, ASLASH_W, "o"], [11, ASLASH_N, "i"], [18, ASLASH_N, "l"], [30, JUMP_DN, "x"]],
  nightcall: [[0, STANCE], [7, ROAR, "o"], [12, ROAR, "l"], [17, DROPIN, "x"], [600, DROPIN, "l"]],
  nightend: [[0, AHOOK_H], [5, AHOOK_F, "o"], [15, AHOOK_F, "l"], [27, JUMP_DN, "x"], [38, STANCE, "x"], [60, STANCE, "l"]],
  rocketfist: [[0, STANCE], [7, RKT_W, "o"], [9, RKT_W, "l"], [11, RKT_H, "i"], [14, RKT_B, "o"], [24, RKT_H, "x"], [30, RKT_L, "x"], [400, RKT_L, "l"]],
  rocketfistAir: [[0, JUMP_TUCK], [6, K({ nx: -.30, ny: 1.40, nz: .70, np: .4, ht: .9, st: .2, ct: .34 }, AP), "o"], [8, ARKT, "i"], [18, K({ rp: -.14 }, ARKT), "o"], [34, JUMP_DN, "x"]],
  fistwait: [[0, RKT_L], [400, RKT_L, "l"]],
  fistback: [[0, RKT_L], [3, RKT_C, "o"], [8, RKT_C, "l"], [14, STANCE, "x"]],
  conveyor: [[0, STANCE], [8, POUND_W, "o"], [10, POUND_W, "l"], [13, SLAP, "i"], [22, SLAP, "l"], [34, STANCE, "x"]],
  laserfence: [[0, STANCE], [8, PULL_W, "o"], [11, PULL_W, "l"], [16, PULL_H, "b"], [25, PULL_H, "l"], [36, STANCE, "x"]],
  smash0: [[0, STANCE], [4, MS_J0, "o"], [8, MS_J1, "i"], [12, MS_J1, "l"], [22, STANCE, "x"]],
  smash1: [[0, STANCE], [4, MS_C0, "o"], [8, MS_C1, "i"], [12, MS_C1, "l"], [22, STANCE, "x"]],
  smash2: [[0, STANCE], [6, MS_H0, "o"], [10, MS_H1, "i"], [15, MS_H1, "l"], [26, STANCE, "x"]],
  smash3: [[0, STANCE], [7, MS_U0, "o"], [12, MS_U1, "i"], [22, K({ ny: 2.04 }, MS_U1), "o"], [38, STANCE, "x"]],
  lasereyes: [[0, STANCE], [7, EYES0, "o"], [12, EYES1, "i"], [32, EYES2, "x"], [38, EYES2, "l"], [50, STANCE, "x"]],
  rocketstomp: [[0, STANCE], [7, CROUCH, "o"], [12, CROUCH, "l"], [17, FLY_M, "o"], [36, FLY_M, "l"], [50, DROP_M, "x"], [59, DROP_M, "l"], [62, LAND_M, "o"], [72, LAND_M, "l"], [86, STANCE, "x"]],
  missiles: [[0, STANCE], [10, PODS, "o"], [50, PODS, "l"], [60, STANCE, "x"]],
  megalaser: [[0, STANCE], [9, CROUCH, "o"], [20, CHARGE, "x"], [40, CHARGE, "l"], [45, FIRE_M, "i"], [120, FIRE_M, "l"], [142, STANCE, "x"]],
  mechUp: [[0, STANCE], [8, CROUCH, "o"], [16, CROUCH, "l"], [22, TO_SKY, "o"], [32, HANGM, "x"], [84, HANGM, "l"], [88, DROP_M, "x"], [95, DROP_M, "l"], [98, LAND_M, "o"], [105, LAND_M, "l"], [112, FLEX, "b"], [118, FLEX, "l"]],
  jab: [[0, STANCE], [3, JAB_W, "o"], [6, JAB_H, "o"], [8, K({ hx: .40, ct: .52 }, JAB_H), "o"], [11, JAB_H, "x"], [18, STANCE, "x"]],
  cross: [[0, STANCE], [3, CROSS_W, "o"], [7, CROSS_H, "o"], [10, K({ hx: .55, ct: -.62 }, CROSS_H), "o"], [13, CROSS_H, "x"], [23, STANCE, "x"]],
  hook: [[0, STANCE], [4, HOOK_W, "o"], [9, HOOK_H, "o"], [14, HOOK_F, "o"], [18, HOOK_F, "l"], [27, STANCE, "x"]],
  upper: [[0, STANCE], [5, UP_W, "o"], [9, UP_H, "o"], [18, K({ ry: .30, ht: -.72, ct: -.56, ny: 2.40, nx: .40 }, UP_H), "o"], [25, UP_L, "i"], [31, K({ hy: .66 }, UP_L), "x"], [43, STANCE, "x"]],
  ajab: [[0, AP], [2, AJAB_W, "o"], [5, AJAB_H, "o"], [10, K({ ct: .54 }, AJAB_H), "o"], [20, AP, "x"]],
  across: [[0, AP], [2, ACROSS_W, "o"], [5, ACROSS_H, "o"], [10, K({ ct: -.64 }, ACROSS_H), "o"], [20, AP, "x"]],
  ahook: [[0, AP], [3, AHOOK_W, "o"], [7, AHOOK_H, "o"], [13, AHOOK_F, "o"], [24, AP, "x"]],
  aslam: [[0, AP], [5, ASLAM_W, "o"], [9, ASLAM_H, "i"], [14, ASLAM_F, "o"], [18, ASLAM_F, "l"], [27, JUMP_DN, "x"]],
  dive: [[0, JUMP_TUCK], [4, K({ rp: -.20, ht: .9, st: .2, ct: .3, nx: -.40, ny: 1.60, nz: .60, fx: .70 }, AP), "o"], [8, DIVE_H, "i"], [40, K({ rp: .66 }, DIVE_H), "l"]],
  juggle: [[0, JUG_R], [3, JUG_H, "o"], [9, JUG_H, "l"], [30, JUG_R, "x"]],
  spiked: [[0, JUG_H], [6, SPIKED, "o"], [30, SPIKED, "l"]],
  hitH: [[0, STANCE], [3, HITH, "o"], [12, K({ hx: -.30 }, HITH), "l"], [26, STANCE, "x"]],
  hitL: [[0, STANCE], [3, HITL, "o"], [12, K({ hx: -.30 }, HITL), "l"], [26, STANCE, "x"]],
  hitM: [[0, STANCE], [3, HITM, "o"], [13, K({ hx: -.42 }, HITM), "l"], [26, STANCE, "x"]],
  stagger: [[0, STANCE], [4, HITH, "o"], [14, STAG_A, "x"], [30, STAG_B, "x"], [48, STANCE, "x"]],
  blockHit: [[0, BLOCK], [3, K({ hx: -.30, hy: .66, hp: .02, cp: -.02, nx: .40, fx: .44, nft: -.2, fft: .3, ffx: .46 }, BLOCK), "o"], [14, BLOCK, "x"]],
  dash: [[0, DASH_G], [3, DASH_H, "o"], [10, K({ hx: .52 }, DASH_H), "l"], [16, SKID, "x"]],
  adash: [[0, JUMP_TUCK], [3, ADASH, "o"], [10, ADASH, "l"], [16, JUMP_TUCK, "x"]],
  bdash: [[0, K({ hy: .60, hp: .30 }, STANCE)], [4, HOPB, "o"], [9, HOPB, "l"], [14, K({ hx: .08, hy: .62, hp: .40, nfx: -.58, nft: -.4 }, STANCE), "i"]],
  skid: [[0, STANCE], [4, SKID, "o"], [11, SKID, "l"], [20, STANCE, "x"]],
  fists: [[0, STANCE], [10, POUNDS, "x"], [15, POUNDS_H, "i"], [20, POUNDS_H, "l"], [30, POUNDS, "x"], [35, POUNDS_H, "i"], [44, POUNDS_H, "l"], [60, STANCE, "x"]],
  neck: [[0, STANCE], [14, ROLL_A, "x"], [24, ROLL_A, "l"], [40, ROLL_B, "x"], [50, ROLL_B, "l"], [66, STANCE, "x"]],
  down: [[0, LIE], [4, LIE_BOUNCE, "o"], [10, LIE, "i"]],
  getup: [[0, LIE], [9, GET1, "x"], [17, GET2, "x"], [26, STANCE, "x"]],
  boulder: [[0, STANCE], [6, RISE_W, "o"], [11, RISE_S, "i"], [21, RISE_U, "o"], [26, PUSH_W, "x"], [31, PUSH_H, "o"], [40, PUSH_H, "l"], [54, STANCE, "x"]],
  boulderAir: [[0, JUMP_TUCK], [8, AIR_LIFT, "o"], [18, AIR_LIFT_B, "x"], [25, AIR_THROW, "o"], [31, AIR_THROW, "l"], [44, JUMP_DN, "x"]],
  spikes: [[0, STANCE], [8, POUND_W, "o"], [16, POUND_H, "i"], [30, POUND_H, "l"], [50, STANCE, "x"]],
  grab: [[0, STANCE], [4, K({ hx: -.06 }, CROUCH), "o"], [9, RUN_A, "o"], [15, RUN_B, "x"], [21, RUN_A, "x"], [27, RUN_B, "x"], [33, K({ hy: .7, hp: .4 }), "o"], [44, STANCE, "x"]],
  slam: [[0, GRAB_R], [7, K({ hy: .60, hp: .42, nx: .74, ny: 1.0, fx: .74, fy: 1.0 }, GRAB_R), "x"], [19, LIFT, "o"], [25, LIFT_B, "x"], [31, GRAB_S, "i"], [45, GRAB_S, "l"], [62, STANCE, "x"]],
  held: [[0, HITM], [8, HITH, "x"], [19, HELD, "x"], [25, HELD, "l"], [31, LIE, "x"]],
  mountain: [[0, STANCE], [15, CALL_1, "x"], [42, CALL_2, "x"], [60, CALL_3, "x"], [66, CALL_UP, "o"], [84, CALL_UP, "l"], [105, STANCE, "x"]],
  beam: [[0, STANCE], [6, BLOW_W, "o"], [12, SPRAY, "o"], [120, SPRAY, "l"], [132, STANCE, "x"]],
  beamAir: [[0, JUMP_TUCK], [6, K({ nfy: .4, ffy: .5 }, BLOW_W), "o"], [12, SPRAY_AIR, "o"], [120, SPRAY_AIR, "l"], [132, JUMP_DN, "x"]],
  bubble: [[0, STANCE], [7, BLOW_W, "o"], [12, BLOW_H, "o"], [24, BLOW_H, "l"], [40, STANCE, "x"]],
  whip: [[0, STANCE], [9, LASH_W, "o"], [16, LASH_H, "i"], [21, LASH_H, "l"], [31, LASH_P, "x"], [38, LASH_P, "l"], [52, STANCE, "x"]],
  tow: [[0, HITH], [5, TOW_A, "o"], [12, TOW_A, "l"], [17, TOW_B, "x"]],
  dolphins: [[0, STANCE], [9, POUND_W, "o"], [16, POUND_W, "l"], [22, POUND_H, "i"], [38, POUND_H, "l"], [56, STANCE, "x"]],
  blade: [[0, STANCE], [5, SLASH_W, "o"], [9, SLASH_H, "i"], [16, SLASH_H, "l"], [29, STANCE, "x"]],
  bladeAir: [[0, JUMP_TUCK], [4, ASLASH_W, "o"], [8, ASLASH_N, "i"], [12, ASLASH_N, "l"], [17, ASLASH_F, "i"], [24, ASLASH_F, "l"], [37, JUMP_DN, "x"]],
  gust: [[0, STANCE], [9, GUST_W, "o"], [13, GUST_H, "i"], [28, GUST_H, "l"], [45, STANCE, "x"]],
  blink: [[0, STANCE], [6, SKY_G, "o"], [11, UP_W, "o"], [16, UP_H, "i"], [27, UP_H, "l"], [43, STANCE, "x"]],
  shards: [[0, STANCE], [8, SHARD_W, "o"], [12, SHARD_H, "i"], [20, SHARD_H, "l"], [33, STANCE, "x"]],
  shardsAir: [[0, JUMP_TUCK], [7, ICE_TUCK, "o"], [11, ICE_OPEN, "i"], [23, ICE_OPEN, "l"], [38, JUMP_DN, "x"]],
  prison: [[0, STANCE], [6, SEIZE_W, "o"], [16, SEIZE_R, "x"], [22, SEIZE_H, "i"], [31, SEIZE_H, "l"], [42, STANCE, "x"]],
  icequake: [[0, STANCE], [7, CALL_3, "o"], [17, HEAVE, "o"], [20, HEAVE, "l"], [25, ULT_HIT, "i"], [44, ULT_HIT, "l"], [62, STANCE, "x"]],
  frozen: [[0, HITM], [5, STUCK, "o"], [600, STUCK, "l"]],
  blizzard: [[0, STANCE], [10, CALL_1, "o"], [23, CALL_3, "x"], [30, CALL_UP, "o"], [44, CALL_UP, "l"], [58, STANCE, "x"]],
  tornado: [[0, STANCE], [12, STIR_A, "o"], [24, STIR_B, "x"], [35, STIR_A, "x"], [45, STIR_B, "x"], [54, STIR_A, "x"], [62, GUST_W, "x"], [66, GUST_H, "i"], [78, GUST_H, "l"], [93, STANCE, "x"]],
  sky: [[0, STANCE], [14, ULT_C, "o"], [26, SKY_G, "x"], [32, SKY_G, "l"], [43, SKY_E, "o"], [58, SKY_E, "l"], [80, STANCE, "x"], [88, SKY_UP, "o"], [102, SKY_UP, "l"], [107, SKY_DN, "i"], [112, ULT_HIT, "i"], [126, ULT_HIT, "l"], [146, STANCE, "x"]],
  fireball: [[0, STANCE], [7, CAST_W, "o"], [11, CAST_H, "o"], [18, CAST_H, "l"], [30, STANCE, "x"]],
  fireballAir: [[0, JUMP_TUCK], [4, ACAST, "o"], [8, ACAST_N, "o"], [12, ACAST, "x"], [17, ACAST_F, "o"], [21, ACAST, "x"], [27, ACAST_B, "o"], [34, ACAST_B, "l"], [44, JUMP_DN, "x"]],
  flames: [[0, STANCE], [7, BLOW_W, "o"], [12, SPRAY, "o"], [132, SPRAY, "l"], [146, STANCE, "x"]],
  blaze: [[0, STANCE], [6, SKY_G, "o"], [9, COMET, "o"], [20, COMET, "l"], [25, SKY_E, "o"], [33, STANCE, "x"]],
  sun: [[0, STANCE], [8, CROUCH, "o"], [22, SUN_1, "o"], [50, SUN_2, "x"], [76, SUN_1, "x"], [92, SUN_2, "x"], [98, SUN_W, "x"], [104, SUN_T, "i"], [116, SUN_T, "l"], [130, JUMP_DN, "x"], [148, STANCE, "x"]],
  dragon: [[0, STANCE], [10, CALL_1, "x"], [30, LIFT, "x"], [41, GUST_W, "x"], [48, GUST_H, "o"], [61, GUST_H, "l"], [76, STANCE, "x"]],
  whirl: [[0, STANCE], [12, CALL_1, "o"], [24, STIR_A, "x"], [38, STIR_B, "x"], [52, STIR_A, "x"], [66, STIR_B, "x"], [84, CALL_3, "x"], [92, CALL_UP, "o"], [126, CALL_UP, "l"], [142, STANCE, "x"]],
  ult: [[0, STANCE], [11, ULT_C, "o"], [14, ULT_C, "l"], [20, ULT_UP, "o"], [40, ULT_UP, "l"], [54, ULT_TOP, "x"], [60, ULT_TOP, "l"], [66, ULT_DN, "i"], [68, ULT_HIT, "i"], [94, ULT_HIT, "l"], [112, STANCE, "x"]],
  rings: [[0, STANCE], [6, RING_W, "o"], [11, RING_N, "i"], [14, RING_W, "x"], [18, RING_F, "i"], [21, RING_W, "x"], [25, RING_B, "i"], [32, RING_B, "l"], [42, STANCE, "x"]],
  ringsAir: [[0, JUMP_TUCK], [4, ACAST, "o"], [8, ACAST_N, "o"], [11, ACAST, "x"], [14, ACAST_F, "o"], [17, ACAST, "x"], [20, ACAST_B, "o"], [29, ACAST_B, "l"], [42, JUMP_DN, "x"]],
  bomb: [[0, STANCE], [8, LOB_W, "o"], [12, LOB_H, "i"], [18, LOB_E, "o"], [22, LOB_E, "l"], [32, STANCE, "x"]],
  bombAir: [[0, JUMP_TUCK], [5, ASLASH_W, "o"], [9, ASLASH_N, "i"], [20, ASLASH_N, "l"], [34, JUMP_DN, "x"]],
  vapor: [[0, STANCE], [7, SKY_G, "o"], [18, SKY_G, "l"], [21, SKY_E, "o"], [28, SKY_E, "l"], [40, STANCE, "x"]],
  vaporAir: [[0, JUMP_TUCK], [6, ICE_TUCK, "o"], [90, ICE_TUCK, "l"]],
  phantom: [[0, STANCE], [9, HIDE, "o"], [26, HIDE, "l"], [31, CROSS_H, "o"], [44, CROSS_H, "l"], [62, STANCE, "x"]],
  phantomEnd: [[0, HIDE], [66, CAST_W, "l"], [71, CAST_W, "l"], [76, BLOW_L, "i"], [92, BLOW_L, "l"], [108, STANCE, "x"]],
  titan: [[0, STANCE], [14, CALL_3, "o"], [28, CALL_1, "x"], [46, CALL_UP, "o"], [58, CALL_UP, "l"], [70, POUND_W, "x"], [73, POUND_W, "l"], [80, POUND_H, "i"], [92, POUND_H, "l"], [108, POUND_WF, "x"], [111, POUND_WF, "l"], [118, POUND_HF, "i"], [131, POUND_HF, "l"], [150, HEAVE, "x"], [155, HEAVE, "l"], [162, ULT_HIT, "i"], [178, ULT_HIT, "l"], [194, STANCE, "x"]],
  colossus: [[0, TALL], [34, TALL, "l"], [56, GROW, "o"], [66, GROW, "l"], [74, HAM_W, "x"], [76, HAM_W, "l"], [80, HAM_H, "i"], [92, HAM_H, "l"], [110, HAM_WF, "x"], [114, HAM_WF, "l"], [118, HAM_HF, "i"], [131, HAM_HF, "l"], [150, BOTH_W, "x"], [157, BOTH_W, "l"], [162, BOTH_H, "i"], [180, BOTH_H, "l"], [200, TALL, "x"]],
  chomper: [[0, STANCE], [9, SEED_W, "o"], [17, SEED_H, "i"], [25, SEED_H, "l"], [38, STANCE, "x"]],
  vine: [[0, STANCE], [9, POUND_W, "o"], [17, POUND_H, "i"], [400, POUND_H, "l"]],
  vineEnd: [[0, HAUL_A], [65, K({ hx: -.24, hp: -.16 }, HAUL_A), "l"], [74, STANCE, "x"]],
  flower: [[0, STANCE], [9, SEED_W, "o"], [19, SEED_H, "i"], [25, SEED_H, "l"], [34, CALL_UP, "o"], [41, CALL_UP, "l"], [50, STANCE, "x"]],
  treeCall: [[0, STANCE], [9, CALL_1, "o"], [28, CALL_3, "x"], [36, CALL_UP, "o"], [44, CALL_UP, "l"], [51, ULT_C, "o"], [57, ULT_UP, "o"], [66, ULT_UP, "l"], [70, HANG, "x"]],
  treeOff: [[238, HANG_F], [246, JUMP_TUCK, "x"], [257, JUMP_DN, "x"], [262, CROUCH, "o"], [276, STANCE, "x"]],
  lavafist: [[0, STANCE], [8, MELT_W, "o"], [10, MELT_W, "l"], [15, MELT_H, "o"], [26, K({ hx: .50 }, MELT_H), "l"], [31, MELT_P, "x"], [40, MELT_P, "l"], [48, STANCE, "x"]],
  lavafistAir: [[0, JUMP_TUCK], [8, AMELT_W, "o"], [10, AMELT_W, "l"], [15, AMELT_H, "o"], [28, AMELT_H, "l"], [40, AP, "x"], [48, JUMP_DN, "x"]],
  lavastomp: [[0, STANCE], [9, STOMP_W, "o"], [13, STOMP_W, "l"], [16, STOMP_H, "i"], [22, K({ hy: .50, ny: .60, fy: .60, nz: .96, fz: -.90 }, STOMP_H), "o"], [28, STOMP_H, "x"], [40, STANCE, "x"]],
  lavarush: [[0, STANCE], [8, DASH_G, "o"], [11, DASH_G, "l"], [15, RUSH, "o"], [36, RUSH, "l"]],
  lavamiss: [[0, RUSH], [6, SKID, "o"], [13, SKID, "l"], [22, STANCE, "x"]],
  lavacombo: [[0, RUSH], [3, HOOK_W, "o"], [6, HOOK_H, "o"], [9, HOOK_F, "o"], [11, CROSS_W, "x"], [14, CROSS_H, "o"], [17, K({ hx: .55, ct: -.66 }, CROSS_H), "o"], [19, HOOK_W, "x"], [22, HOOK_H, "o"], [25, HOOK_F, "o"], [27, CROSS_W, "x"], [30, CROSS_H, "o"], [33, K({ hx: .55, ct: -.66 }, CROSS_H), "o"], [38, BOTH_W, "o"], [40, BOTH_W, "l"], [42, BOTH_H, "i"], [47, BOTH_H, "l"], [53, UP_W, "o"], [55, UP_W, "l"], [58, UP_H, "o"], [66, K({ ry: .30, ht: -.72, ct: -.56, ny: 2.40, nx: .40 }, UP_H), "o"], [72, UP_L, "i"], [84, STANCE, "x"]],
  meteors: [[0, STANCE], [7, CROUCH, "o"], [15, CALL_UP, "o"], [21, HEAVE, "x"], [26, HEAVE, "l"], [32, ROOT_P, "i"], [42, ROOT_P, "l"], [54, STANCE, "x"]],
  eruption: [[0, STANCE], [9, ULT_C, "o"], [11, ULT_C, "l"], [16, ULT_UP, "o"], [28, ULT_TOP, "x"], [35, ULT_TOP, "l"], [42, ULT_DN, "i"], [44, ULT_HIT, "i"], [60, ULT_HIT, "l"], [74, STANCE, "x"]],
  sandball: [[0, STANCE], [6, ROOT_W, "o"], [9, ROOT_W, "l"], [14, ROOT_P, "x"], [20, SHOVE, "i"], [29, SHOVE, "l"], [40, STANCE, "x"]],
  sandstorm: [[0, STANCE], [9, WIDE_G, "o"], [14, WIDE, "o"], [17, WIDE, "l"], [22, SHOVE, "i"], [34, SHOVE, "l"], [46, STANCE, "x"]],
  tunnel: [[0, STANCE], [3, PLUNGE_W, "o"], [6, PLUNGE, "o"], [10, PLUNGE_D, "i"]],
  tunnelAir: [[0, JUMP_TUCK], [3, K({ ry: .1 }, PLUNGE), "o"], [6, K({ ry: -.2 }, PLUNGE), "l"], [8, PLUNGE_D, "i"]],
  tunnelUp: [[0, K({ ry: -1.5, ht: 2.2, ct: .5 }, UP_W)], [5, K({ ry: .05 }, UP_H), "o"], [13, K({ ry: .16, ht: -1.1, ct: -.6 }, UP_H), "o"], [30, JUMP_TUCK, "x"]],
  sandtwist: [[0, STANCE], [9, TWIST_A, "o"], [13, TWIST_A, "l"], [19, TWIST_B, "o"], [28, K({ ht: -.9, ct: -.7 }, TWIST_B), "o"], [42, STANCE, "x"]],
  wormCall: [[0, STANCE], [12, CALL_1, "o"], [18, HEAVE, "x"], [21, HEAVE, "l"], [26, PRESS, "i"], [40, PRESS, "l"], [54, DEEP, "x"]],
  charge: [[0, STANCE], [12, CALL_3, "o"], [36, K({ hy: .40, cp: .12 }, CALL_3), "x"], [45, ROAR, "o"], [62, K({ rp: -.10 }, ROAR), "x"], [90, DRIFT, "x"], [600, DRIFT, "l"]],
  born: [[0, CURL], [14, CURL, "l"], [25, ROAR, "b"], [62, K({ hy: .84, sp: -.24 }, ROAR), "x"], [82, WIN0, "x"], [96, WIN1, "b"], [600, WIN1, "l"]],
  zap: [[0, STANCE], [3, ZAP_W, "o"], [5, ZAP_H, "i"], [14, K({ hx: .42 }, ZAP_H), "l"], [28, STANCE, "x"]],
  zapAir: [[0, JUMP_TUCK], [3, K({ nx: -.30, ny: 1.40, nz: .70, np: .5 }, AP), "o"], [5, ZAP_A, "i"], [15, ZAP_A, "l"], [28, JUMP_DN, "x"]],
  thunderfists: [[0, STANCE], [9, FST_W, "o"], [16, FST_W, "l"], [21, FST_H, "b"], [31, FST_H, "l"], [42, STANCE, "x"]],
  zigzag: [[0, STANCE], [5, DASH_G, "o"], [8, DASH_H, "i"], [400, DASH_H, "l"]],
  zigzagEnd: [[0, SKY_E], [7, SKY_E, "l"], [18, STANCE, "x"]],
  bigstorm: [[0, STANCE], [9, CROUCH, "o"], [12, CROUCH, "l"], [16, TO_SKY, "b"], [28, TO_SKY, "l"], [34, K({ hy: .60, nx: .80, ny: .60, nz: .30 }, POUND_H), "i"], [46, STANCE, "x"]],
  godUp: [[0, STANCE], [9, CROUCH, "o"], [14, CROUCH, "l"], [19, JUMP_UP, "o"], [30, JUMP_UP, "l"], [50, GOD, "x"]],
  godDown: [[0, GOD_ORB], [4, DIVE_H, "i"], [7, ULT_HIT, "i"], [26, ULT_HIT, "l"], [44, STANCE, "x"]],
  sawblade: [[0, STANCE], [9, SAW_W, "o"], [12, SAW_H, "i"], [18, K({ hx: .46, ct: -.62 }, SAW_H), "o"], [32, STANCE, "x"]],
  sawbladeAir: [[0, JUMP_TUCK], [6, ASLASH_W, "o"], [9, ASLASH_N, "i"], [20, ASLASH_N, "l"], [34, JUMP_DN, "x"]],
  ironskin: [[0, STANCE], [7, IRON_W, "o"], [12, IRON_W, "l"], [16, IRON_H, "b"], [21, IRON_H, "l"], [26, STANCE, "x"]],
  platebreak: [[0, STANCE], [6, IRON_W, "o"], [9, WIDE, "i"], [20, WIDE, "l"], [34, STANCE, "x"]],
  steelball: [[0, STANCE], [5, CROUCH, "o"], [12, CURL, "x"], [400, CURL, "l"]],
  ballEnd: [[0, CURL], [7, IRON_H, "b"], [15, STANCE, "x"]],
  anvil: [[0, STANCE], [7, CROUCH, "o"], [12, TO_SKY, "o"], [19, TO_SKY, "l"], [24, THUMB, "i"], [31, THUMB, "l"], [38, STANCE, "x"]],
  magCall: [[0, STANCE], [10, FST_W, "o"], [14, FST_W, "l"], [18, MG_D, "i"], [24, MG_D, "l"], [44, MG_A, "x"]],
  win: [[0, STANCE], [16, WIN0, "x"], [30, WIN1, "b"], [600, WIN1, "l"]],
};
const lerpInto = (o, a, b, u) => { for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * u; return o; };
export function sample(o, name, t) {
  const A = ANIM[name]; if (t <= A[0][0]) return Object.assign(o, A[0][1]);
  for (let i = 1; i < A.length; i++) if (t < A[i][0]) return lerpInto(o, A[i - 1][1], A[i][1], E[A[i][2]]((t - A[i - 1][0]) / (A[i][0] - A[i - 1][0])));
  return Object.assign(o, A[A.length - 1][1]);
}
const TAU = Math.PI * 2, tmp = blank();
/** How far he gets with two steps, running. */
export const RUN = 2.3;
// the pose for a state that has no fixed length
export function evalPose(o, a, t, s) {
  if (ANIM[a]) { sample(o, a, t); return o; }
  switch (a) {
    // running: knees up, heels kicked up behind him, arms pumping, and for a moment both feet off the ground
    case "walkF": { Object.assign(o, STANCE); const ph = s.walk / RUN, d = .38, a0 = .46, b0 = d * RUN - a0, c = Math.cos(ph * TAU), sn = Math.sin(ph * TAU), beat = Math.cos((ph - .19) * TAU * 2);
      const f = (q) => { const u = ((q % 1) + 1) % 1; if (u < d) return [a0 - (a0 + b0) * u / d, 0, u < .08 ? .3 * (1 - u / .08) : -.55 * Math.max(0, u / d - .55) / .45]; const v = (u - d) / (1 - d), e = v * v * (3 - 2 * v); return [-b0 - .26 * Math.sin(Math.PI * Math.min(1, v * 1.5)) * (1 - v) + (a0 + b0) * e, .50 * Math.sin(Math.PI * v ** .8), v < .55 ? -.55 - .9 * Math.sin(Math.PI * v / .55) : .3 * (v - .55) / .45]; }, n = f(ph), r = f(ph + .5);
      o.nfx = n[0]; o.nfy = n[1]; o.nft = n[2]; o.ffx = r[0]; o.ffy = r[1]; o.fft = r[2]; o.nfw = .15; o.nk = .05; o.hy = .82 - .07 * beat; o.ry = .035 * Math.max(0, -beat); o.hx = .12; o.hp = .40 + .05 * beat; o.sp = .12; o.ht = .26 + .26 * c; o.st = -.16 * c; o.ct = -.34 * c; o.hr = .08 * sn; o.cr = -.06 * sn; o.dp = -.22; o.look = 1;
      o.nx = .22 - .62 * c; o.ny = 1.14 - .20 * c; o.nz = .56 - .10 * c; o.np = .25; o.fx = .22 + .62 * c; o.fy = 1.14 + .20 * c; o.fz = -.52 - .10 * c; o.fp = .25; return o; }
    case "walkB": { Object.assign(o, STANCE); const st = .40, ph = s.walk / (4 * st) * -1;   // st: half a stride, so the planted foot never slides
      const f = (q) => { const u = ((q % 1) + 1) % 1; return u < .5 ? [st - u * 4 * st, 0] : [-st + (u - .5) * 4 * st, Math.sin((u - .5) * TAU) * .16]; }, [nx, ny] = f(ph), [fx, fy] = f(ph + .5);
      o.nfx = -.04 + nx; o.nfy = ny; o.ffx = .04 + fx; o.ffy = fy; o.nft = ny * 1.6 - Math.max(0, -nx) * .5; o.fft = fy * 1.6 - Math.max(0, -fx) * .5; o.hy = .79 + .05 * Math.cos(ph * TAU * 2); o.hr = .07 * Math.sin(ph * TAU); o.ct += .14 * Math.sin(ph * TAU); o.hp += -.10; o.hx -= .06; o.ht += .10 * Math.sin(ph * TAU); o.ny += .03 * Math.cos(ph * TAU * 2 + 1); o.fy += .03 * Math.cos(ph * TAU * 2 + 1); o.nx += .10 - .14 * Math.sin(ph * TAU); o.fx += .04 + .12 * Math.sin(ph * TAU); o.fz -= .10; return o; }
    case "haul": return lerpInto(o, HAUL_A, HAUL_B, .5 + .5 * Math.sin(t * .42));      // hand over hand
    // on a vine: the whole body leans with it. In the rules his feet are on the circle; here it is his middle
    case "swing": { const u = Math.min(1, t / 6); if (t < 6) return lerpInto(o, STANCE, K({ hy: .60, hp: .30, nx: .16, ny: 2.05, nz: .20, fx: .14, fy: 2.05, fz: -.18, dp: .2 }), E.o(u)); const a = s.hang, k = E.o(Math.min(1, (t - 5) / 7)); lerpInto(o, HANG, a > 0 ? HANG_F : HANG_B, Math.min(1, Math.abs(a) * 1.9)); o.rp = -a * k; o.rx -= .95 * Math.sin(a) * k; o.ry -= .95 * (1 - Math.cos(a)) * k; return o; }
    case "orchard": { if (t < 70) return sample(o, "treeCall", t); if (t >= 238) { sample(o, "treeOff", t); return o; } const a = s.hang, v = Math.max(-1, Math.min(1, s.sway * 14)); lerpInto(o, HANG, v + a * .9 > 0 ? HANG_F : HANG_B, Math.min(1, Math.abs(v * .75 + a * .8))); o.rp = -a; return o; }
    // the worm goes where his hands go
    case "sandworm": { if (t < 54) return sample(o, "wormCall", t); const k = s.rise, w = Math.sin(t * .11), w2 = Math.sin(t * .11 + 1.3); lerpInto(o, DEEP, HIGH, k); o.nx += .16 * w; o.fx += .16 * w2; o.ny += .08 * w2; o.fy += .08 * w; o.ct += .16 * w; o.ht += .06 * w2; o.hx += .05 * w; return o; }
    // stuck in the ball, or hanging out of the mouth of the worm: wriggling, and it does not help
    case "clump": { const w = Math.sin(t * .31), w2 = Math.sin(t * .31 + 1.9); Object.assign(o, CLUMP); o.ny += .22 * w; o.fy -= .22 * w; o.nz += .10 * w2; o.fz += .10 * w2; o.nfy += .16 * Math.max(0, w2); o.ffy += .16 * Math.max(0, -w2); o.hr += .10 * w; o.dr += .18 * w2; o.dt += .16 * w; return o; }
    // alone in the dark: he looks around, and shivers
    case "scared": { const w = Math.sin(t * .055), w2 = Math.sin(t * .13), j = Math.sin(t * 1.7) * .5 + Math.sin(t * 2.6) * .5; Object.assign(o, COWER); o.dt = 1.0 * Math.sign(w) * Math.min(1, Math.abs(w) * 1.8); o.ct += .22 * w; o.st += .14 * w; o.dp += .16 * w2; o.hx += .05 * w; o.ny += .016 * j; o.fy -= .016 * j; o.sp += .012 * j; return o; }
    // in the fist: only his arms and his head are free
    case "clutched": { const w = Math.sin(t * .34), w2 = Math.sin(t * .34 + 1.8), w3 = Math.sin(t * .21); Object.assign(o, CLUTCH); o.nx += .34 * w; o.fx -= .34 * w; o.ny += .14 * w2; o.fy -= .14 * w2; o.nz += .14 * w3; o.fz += .14 * w3; o.dr += .24 * w; o.dt += .30 * w3; o.cr += .10 * w; o.ct += .14 * w3; return o; }
    // in the middle of the swarm: arms before his face, hitting out
    case "swarmed": { const w = Math.sin(t * .42), w2 = Math.sin(t * .42 + 2.1), w3 = Math.sin(t * .17); Object.assign(o, FLAIL); o.nx += .34 * Math.max(0, w); o.fx += .34 * Math.max(0, -w); o.ny += .26 * w2; o.fy -= .26 * w2; o.nz += .30 * Math.max(0, w); o.fz -= .30 * Math.max(0, -w); o.hp += .22 * w3; o.rp += .20 * w3; o.rr += .16 * w; o.ct += .30 * w; o.dr += .20 * w2; o.dt += .4 * w3; o.nfx += .24 * w; o.ffx -= .24 * w; o.nfy += .14 * Math.max(0, w2); o.ffy += .14 * Math.max(0, -w2); return o; }
    // he holds them up there with nothing but his hand
    case "mindhold": { const w = Math.sin(t * .11), w2 = Math.sin(t * .47); Object.assign(o, MIND_H); o.ny += .07 * w + .012 * w2; o.nx += .03 * Math.sin(t * .083); o.nw += .2 * w; o.hy += .015 * w; o.ct += .05 * w; o.fy += .010 * w2; o.dp += .03 * w; return o; }
    // held up by nothing: arms and legs pulled apart, he can only wriggle
    case "lifted": { const w = Math.sin(t * .31), w2 = Math.sin(t * .31 + 1.9), w3 = Math.sin(t * .13), j = Math.sin(t * 1.9); Object.assign(o, LIFTED); o.nx += .16 * w; o.fx -= .16 * w; o.ny += .12 * w2 + .012 * j; o.fy -= .12 * w2 - .012 * j; o.nfx += .18 * w; o.ffx -= .18 * w; o.nfy += .10 * Math.max(0, w2); o.ffy += .10 * Math.max(0, -w2); o.rr += .10 * w3; o.rp += -.10 + .08 * w3; o.dr += .20 * w; o.dt += .3 * w3; o.ct += .14 * w; return o; }
    // nothing weighs anything any more
    case "adrift": { const w = Math.sin(t * .055), w2 = Math.sin(t * .055 + 1.6), w3 = Math.sin(t * .20); lerpInto(o, AIR_A, LIFTED, .5 + .4 * w); o.rp = -.42 + .34 * w2; o.rr = .26 * w; o.nx += .22 * w3; o.fx -= .22 * w3; o.nfx += .20 * w3; o.ffx -= .20 * w3; o.look = 0; return o; }
    // he holds it up, with everything he has. It is not enough
    case "pressed": { const j = Math.sin(t * 1.7) * .5 + Math.sin(t * 2.7) * .5, w = Math.sin(t * .16); Object.assign(o, PRESSED); o.hy += .012 * j - .03 * w; o.ny += .012 * j - .03 * w; o.fy += -.012 * j - .03 * w; o.hp += .02 * j; o.ct += .06 * w; o.dr += .12 * w; o.dp += .08 * w; return o; }
    // in the middle of the slime: he swims, and gets nowhere
    case "jellied": { const w = Math.sin(t * .15), w2 = Math.sin(t * .15 + 1.7), w3 = Math.sin(t * .09); Object.assign(o, JELLIED); o.nx += .34 * w; o.fx -= .34 * w; o.ny += .24 * w2; o.fy -= .24 * w2; o.nfx += .26 * w; o.ffx -= .26 * w; o.nfy += .12 * w2; o.ffy -= .12 * w2; o.rp += .16 * w3; o.rr += .18 * w3; o.ct += .22 * w; o.dr += .16 * w2; return o; }
    case "clawed": { const w = Math.sin(t * .30), w2 = Math.sin(t * .30 + 1.7), w3 = Math.sin(t * .19); Object.assign(o, CLAWED); o.nfx += .30 * w; o.ffx -= .30 * w; o.nfy += .16 * Math.max(0, w2); o.ffy += .16 * Math.max(0, -w2); o.nft += .4 * w; o.fft -= .4 * w; o.nx += .10 * w2; o.fx -= .10 * w2; o.ny += .07 * w; o.fy -= .07 * w; o.hp += .10 * w3; o.sr = (o.sr || 0) + .10 * w3; o.ct += .22 * w3; o.dp += .16 * w2; return o; }
    case "dangle": { const w = Math.sin(t * .23), w2 = Math.sin(t * .23 + 1.4), w3 = Math.sin(t * .37); Object.assign(o, DANGLE); o.nx += .26 * w; o.fx -= .24 * w; o.ny += .12 * w2; o.fy -= .12 * w2; o.nz += .16 * w3; o.fz -= .12 * w3; o.hp += .12 * w2; o.sr += .12 * w; o.cr += .12 * w; o.ct += .20 * w3; o.dr += .16 * w; o.dp += .12 * w2; return o; }
    // the current runs through him: stiff as a board, and shaking
    case "shocked": { Object.assign(o, SHOCK); const j = (k, a) => a * Math.sin(t * 2.9 + k * 1.7); o.nx += j(1, .07); o.ny += j(2, .07); o.nz += j(3, .05); o.fx += j(4, .07); o.fy += j(5, .07); o.fz += j(6, .05); o.nfx += j(7, .05); o.ffx += j(8, .05); o.dr += j(9, .12); o.dt += j(10, .10); o.hr += j(11, .05); o.sp += j(12, .05); return o; }
    case "flat": { Object.assign(o, SHOCK); return o; }
    // he hangs in front of his drums and beats them, one side and then the other
    case "thundergod": { const u = ULTS.thundergod; if (t < 52) return sample(o, "godUp", t); if (t >= u.land - 7) return sample(o, "godDown", t - u.land + 7); const last = u.land - u.last.mark; Object.assign(o, GOD); if (t < last) { const n = Math.round((t - u.first) / u.every), b = t - u.first - n * u.every, W = n % 2 ? GOD_FW : GOD_NW, H = n % 2 ? GOD_F : GOD_N; if (n >= 0 && n < u.waves) { if (b < 0) lerpInto(o, GOD, W, E.x(Math.max(0, Math.min(1, (b + 17) / 12)))); else if (b < 4) lerpInto(o, W, H, E.i(b / 4)); else lerpInto(o, H, GOD, E.x(Math.min(1, (b - 7) / 11 < 0 ? 0 : (b - 7) / 11))); } } else lerpInto(o, GOD, GOD_ORB, E.o(Math.min(1, (t - last) / 14)));
      const w = Math.sin(t * .07), w2 = Math.sin(t * .07 + 1.2); o.nfx += .05 * w; o.ffx += .05 * w2; o.nfy += .04 * w2; o.rp += .05 * w; o.sr += .04 * w2; if (t > last) { o.nx += .03 * Math.sin(t * 2.1); o.fx += .03 * Math.sin(t * 2.3 + 1); } return o; }
    // what he does with his fists, the steel does too. s.mag: how far the magnet is, see metal-rules.js
    // both hands on the joystick, wherever he pushes it
    case "megalaser": { sample(o, "megalaser", t); const k = Math.max(0, Math.min(1, (t - 14) / 26)) * Math.max(0, Math.min(1, (122 - t) / 4)), a = t > 44 ? .035 : .018; o.hx += a * Math.sin(t * 2.6) * k; o.sr += a * Math.sin(t * 3.3) * k; o.ny += a * 1.4 * Math.sin(t * 2.9) * k; o.fy += a * 1.4 * Math.sin(t * 3.1 + 1) * k; if (t > 44) o.hx -= .10 * Math.min(1, (t - 44) / 60) * k; return o; }
    case "claw": { if (t < 7) return lerpInto(o, STANCE, STICK, E.o(t / 7)); const b = Math.max(0, Math.min(1, (t - 36) / 8)); if (b > 0) lerpInto(o, STICK, STANCE, E.x(b)); else Object.assign(o, STICK); const k = (1 - b), w = Math.sin(t * .28), w2 = Math.sin(t * .22 + 1); o.nx += .07 * w * k; o.nz += .06 * w2 * k; o.hr += .07 * w2 * k; o.dr += .10 * w2 * k; o.st += .07 * w * k; return o; }
    // he hangs in the air with his arms out, and it all snaps on to him
    case "mechsuit": { sample(o, "mechUp", t); const k = Math.max(0, Math.min(1, (t - 26) / 8)) * Math.max(0, Math.min(1, (86 - t) / 5)); if (k > 0) { const w = Math.sin(t * .14), j = Math.sin(t * 1.9) * .5 + Math.sin(t * 2.7) * .5; o.ny += (.05 * w + .02 * j) * k; o.fy += (.05 * Math.sin(t * .14 + 1) - .02 * j) * k; o.nfy += .05 * w * k; o.ffy -= .04 * w * k; o.sp += .03 * j * k; o.dr += .05 * w * k; } return o; }
    case "megamagnet": {
      const u = ULTS.megamagnet, m = s.mag; if (!m || !m.ph && !m.tries && m.n < 26) return sample(o, "magCall", m ? u.at + m.n : Math.min(t, u.at)); const n = m.n, k = (a, b) => Math.max(0, Math.min(1, (n - a) / (b - a))), w = Math.sin(n * .13), w2 = Math.sin(n * .13 + 1.6);
      if (!m.ph) { const left = (m.tries ? u.again : u.snap) - n, near = Math.max(0, Math.min(1, 1 - left / u.lock)); if (m.tries && n < 16) lerpInto(o, MG_C, MG_A, E.x(n / 16)); else Object.assign(o, MG_A); const q = 1 - near; o.nx += .22 * w * q; o.ny += .26 * w2 * q; o.fx -= .22 * w * q; o.fy -= .26 * w2 * q; o.ct += .20 * w * q; o.hx += .04 * w2 * q; o.nz += .14 * near; o.fz -= .14 * near; o.hy -= .10 * near; if (near > 0) { const j = .035 * near; o.nx += j * Math.sin(n * 2.7); o.ny += j * Math.sin(n * 3.1); o.fx += j * Math.sin(n * 2.9 + 1); o.fy += j * Math.sin(n * 3.3 + 2); } if (left < 6) { Object.assign(tmp, o); lerpInto(o, tmp, MG_C, E.i(1 - left / 6)); } return o; }
      if (m.ph === 1) { if (n < 9) { Object.assign(o, MG_C); return o; } lerpInto(o, MG_C, MG_U, E.x(k(9, 24))); let sq = 0; for (const c of u.crush) sq = Math.max(sq, n < c ? E.i(k(c - 5, c)) : 1 - E.x(k(c + 8, c + 18))); Object.assign(tmp, o); lerpInto(o, tmp, MG_Q, sq); o.nx += .03 * sq * Math.sin(n * 2.9); o.fx += .03 * sq * Math.sin(n * 3.2 + 1); o.ny += .06 * w; o.fy += .06 * w; if (n > u.throw - 16) { Object.assign(tmp, o); lerpInto(o, tmp, MG_T, E.o(k(u.throw - 16, u.throw - 1))); } if (n > u.throw) { Object.assign(tmp, o); lerpInto(o, tmp, MG_D, E.i(k(u.throw, u.throw + u.fall))); } return o; }
      return lerpInto(o, m.ph === 2 ? MG_D : MG_C, STANCE, E.x(k(m.ph === 2 ? 13 : 4, u.rest)));
    }
    case "block": return lerpInto(o, STANCE, BLOCK, E.o(Math.min(1, t / 4)));
    case "jump": { const v = s.vy; if (v > 3) lerpInto(o, JUMP_UP, JUMP_TUCK, E.x(Math.min(1, Math.max(0, (9.6 - v) / 6.6)))); else lerpInto(o, JUMP_TUCK, JUMP_DN, E.x(Math.min(1, (3 - v) / 9))); if (Math.abs(s.flip) > .01) { const k = Math.min(1, 1.5 * Math.sin(Math.min(1, Math.abs(s.flip) / TAU) * Math.PI)); Object.assign(tmp, o); lerpInto(o, tmp, JUMP_TUCK, k); o.rp = s.flip; } return o; }
    case "air": lerpInto(o, AIR_A, AIR_B, E.x(Math.min(1, t / 22))); if (t < 4) lerpInto(o, HITH, Object.assign(tmp, o), t / 4); o.ny += .1 * Math.sin(t * .4); o.fy += .1 * Math.sin(t * .4 + 1); return o;
    case "float": lerpInto(o, AIR_A, JUMP_TUCK, .5 + .3 * Math.sin(t * .05)); o.rp = -.30 + .22 * Math.sin(t * .045); o.look = 0; return o;                     // adrift in a bubble
    case "spin": lerpInto(o, AIR_A, AIR_B, .4); o.rp = -.4 - t * .30; return o;                     // flung end over end
    default: Object.assign(o, STANCE);
  }
  // standing: he breathes, rocks from foot to foot, and his fists never stop moving
  const b = Math.sin(t * .105), b2 = Math.sin(t * .105 - 1.1), w = Math.sin(t * .0525), w2 = Math.sin(t * .0525 - .8);
  o.hy += .030 * b - .02; o.hx += .035 * w; o.hr += .035 * w; o.ht += .05 * w; o.cp += .045 * b2; o.sp += .02 * b; o.ct += .06 * w2; o.cr -= .035 * w; o.nx += .035 * b2 + .05 * w2; o.ny += .060 * b2; o.fx += .035 * b2 - .05 * w2; o.fy += .055 * b2; o.dp += .035 * b2; o.dr += .03 * w2; o.dt += .04 * Math.sin(t * .021); return o;
}
export const blendPose = (o, a, b, u) => lerpInto(o, a, b, u);
