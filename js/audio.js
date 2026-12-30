// All sound is made in code with WebAudio, so there are no audio files.
let ctx, out, sfx, music, noise, muted = false, timer, beat = 0, nextAt = 0;
/** Browsers only allow sound after the first tap or key. */
export const running = () => ctx?.state === 'running';
export function startAudio() {
  if (ctx) { ctx.resume?.().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination); out.gain.value = muted ? 0 : .8;
    sfx = ctx.createGain(); sfx.connect(out); music = ctx.createGain(); music.gain.value = .2; music.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextAt = ctx.currentTime + .1; timer = setInterval(loop, 60);
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .02); }
export const pauseMusic = p => { if (music) music.gain.setTargetAtTime(p ? 0 : .2, ctx.currentTime, .05); };
const env = (g, t, v, d) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); };
function hiss(t, dur, vol, type, f0, f1 = f0, q = 1, to = sfx) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, vol, dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * .7); s.stop(t + dur);
}
function tone(t, dur, vol, type, f0, f1 = f0, to = sfx) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, vol, dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur);
}
/** Many wings. */
const flutter = (t, dur, vol) => { for (let i = 0; i < dur * 34; i++) hiss(t + i / 34 + Math.random() * .02, .030, vol * (.4 + .6 * Math.random()), 'bandpass', 420 + Math.random() * 700, 240, .9); };
const clang = (t, f, vol, dur) => [1, 1.48, 2.13, 2.76, 3.81].forEach((k, i) => tone(t, dur / (1 + i * .35), vol / (1 + i * .7), 'sine', f * k * (1 + Math.random() * .03)));
/** Stone on stone: a dry crack, a hollow knock and a little grit. k: how heavy. */
function stone(t, k = 1, vol = 1) {
  const r = .88 + Math.random() * .24; hiss(t, .035 + .02 * k, .7 * vol, 'bandpass', 2300 * r / k, 900, .9); hiss(t, .1 * k, .6 * vol, 'lowpass', 1500 / k, 200);
  for (const [f, v] of [[310, .3], [470, .18], [735, .1]]) tone(t, .07 * k, v * vol, 'triangle', f * r / k, f * r * .7 / k); tone(t, .17 * k, .7 * vol, 'sine', 165 * r / Math.sqrt(k), 40);
}
/** A punch that lands. POW: a snap, then a bright knock that drops fast, with a short "ow" to it. k: how heavy. up: how high. */
function pow(t, k = 1, up = 1, vol = 1) {
  up *= .95 + Math.random() * .1; hiss(t, .018 + .008 * k, 1.1 * vol, 'highpass', 2400, 3600, .5); hiss(t, .07 * k, 1.1 * vol, 'bandpass', 1700 * up, 520, .8);
  tone(t, .10 * k, .85 * vol, 'triangle', 620 * up, 125); tone(t, .11 * k, .42 * vol, 'sine', 210 * up, 62);
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = .17 * k; o.type = 'sawtooth'; o.frequency.setValueAtTime(230 * up, t); o.frequency.exponentialRampToValueAtTime(92, t + len); f.type = 'bandpass'; f.Q.value = 2.6; f.frequency.setValueAtTime(1150 * up, t); f.frequency.exponentialRampToValueAtTime(330, t + len);
  g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(1.25 * vol, t + .010); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(f).connect(g).connect(sfx); o.start(t); o.stop(t + len);
}
const crumble = (t, n, vol, len) => { for (let i = 0; i < n; i++) hiss(t + Math.random() ** 1.6 * len, .03 + Math.random() * .05, vol * (.4 + Math.random() * .6), 'bandpass', 500 + Math.random() * 2200, 400, 3); };
const rumble = (t, dur, vol) => { hiss(t, dur, vol, 'lowpass', 260, 70); tone(t, dur, vol * .8, 'sine', 48, 30); };
/** Fire: a soft whump, and the roar that follows it. */
const whump = (t, k, vol) => { tone(t, .22 * k, .8 * vol, 'sine', 120 / Math.sqrt(k), 34); hiss(t, .32 * k, .7 * vol, 'lowpass', 1500, 180); hiss(t + .02, .5 * k, .35 * vol, 'bandpass', 700, 260, .6); }, snaps = (t, n, vol, len) => { for (let i = 0; i < n; i++) hiss(t + Math.random() * len, .012 + Math.random() * .025, vol * (.3 + Math.random() * .7), 'bandpass', 1400 + Math.random() * 3200, 900, 4); };
/** Water: a wet slap, and blips that rise like bubbles. */
const slosh = (t, dur, vol, f0 = 1400, f1 = 300) => { hiss(t, dur, vol, 'bandpass', f0, f1, .7); hiss(t, dur * .5, vol * .5, 'highpass', 2600, 4200, .5); };
const blips = (t, n, vol, len) => { for (let i = 0; i < n; i++) { const f = 300 + Math.random() * 700; tone(t + Math.random() * len, .05 + Math.random() * .06, vol * (.4 + Math.random() * .6), 'sine', f, f * 1.9); } };
export function play(name, o = {}) {
  if (!ctx || muted) return; const t = ctx.currentTime, r = .92 + Math.random() * .16;
  switch (name) {
    case 'swing': hiss(t, .14, .2, 'bandpass', 620 * r, o.kind === 'upper' || o.kind === 'slam' ? 2600 : 1900, 1.2); break;
    case 'hit': {                                    // every punch of a combo is a little higher than the one before, and the last one is the biggest
      const n = o.step >= 0 ? o.step : 0; if (!o.big) { pow(t, o.step === 2 || o.step === 6 || o.kind === 'dive' ? 1.2 : 1, 1 + .055 * n, .8); break; }
      pow(t, o.final ? 1.75 : 1.5, o.final ? .84 : o.kind === 'upper' ? 1.22 : .95, 1); pow(t + .055, 1.2, o.final ? .7 : 1.05, .5); tone(t, .26, .4, 'sine', 130, 40); crumble(t + .05, 5, .22, .3); break;
    }
    case 'block': stone(t, .75, .55); hiss(t, .09, .2, 'highpass', 2600); break;
    case 'step': hiss(t, .07, .16, 'lowpass', 520 * r, 120); tone(t, .09, .2, 'sine', 80 * r, 38); break;
    case 'dash': hiss(t, .2, .3, 'bandpass', 700, 2200, 1); hiss(t, .12, .2, 'lowpass', 500, 140); break;
    case 'jump2': hiss(t, .2, .24, 'bandpass', 600, 1900, 1.2); tone(t, .12, .16, 'sine', 180, 320); break;
    case 'fall': tone(t, .7, .3, 'sine', 420, 60); hiss(t, .7, .24, 'bandpass', 1400, 200, 1); break;
    case 'back': tone(t, .35, .2, 'triangle', 200, 520); hiss(t, .3, .2, 'bandpass', 500, 1800, 1); break;
    case 'full': [0, .09, .18].forEach((d, i) => tone(t + d, .5, .2, 'triangle', [294, 440, 587][i])); rumble(t, .5, .3); break;
    case 'ult': tone(t, 1.1, .35, 'sawtooth', 40, 150); rumble(t, 1.4, .9); hiss(t, .9, .3, 'bandpass', 300, 2400, 1.4); break;
    case 'leap': hiss(t, .5, .5, 'bandpass', 300, 1700, .9); stone(t, 1.8, .9); break;
    case 'impact': tone(t, 2.4, 1, 'sine', 70, 18); hiss(t, 2, 1, 'lowpass', 1600, 50); stone(t, 2.6, 1.3); rumble(t + .15, 3.4, 1); crumble(t + .1, 60, .4, 3.2); break;
    case 'land': if (o.hard) { pow(t, 1.5, .72, .7); stone(t, 1.5, .5); } tone(t, .2, .4, 'sine', 95, 34); hiss(t, .16, .4, 'lowpass', 900, 120); crumble(t + .03, 5, .2, .25); break;
    case 'rise': rumble(t, .5, .6); crumble(t, 9, .28, .35); break;
    case 'throw': hiss(t, .24, .3, 'bandpass', 420, 1300, 1); stone(t, 1.3, .7); break;
    case 'roll': hiss(t, .16, .24, 'lowpass', 320 * r, 110); break;
    case 'smash': stone(t, 1.8, 1); crumble(t, 14, .34, .5); break;
    case 'pound': tone(t, .5, .9, 'sine', 90, 26); stone(t, 1.6, .9); rumble(t, .7, .5); break;
    case 'spike': stone(t, 1.5 - (o.n || 1) * .07, .4); hiss(t, .1, .25, 'bandpass', 700 + (o.n || 1) * 130, 2200, 1.5); break;
    case 'warn': rumble(t, 1.2, .8); tone(t, 1.05, .12, 'sawtooth', 46, 110); break;
    case 'quake': tone(t, 1.3, 1, 'sine', 80, 20); hiss(t, 1.1, .8, 'lowpass', 1100, 60); stone(t, 2.2, 1.1); crumble(t, 26, .36, 1.1); break;
    case 'beam': slosh(t, .5, .6, 500, 2600); tone(t, .3, .3, 'sine', 120, 320); break;
    case 'spray': hiss(t, .2, .26, 'bandpass', 1500 * r, 1100, .6); hiss(t, .2, .14, 'lowpass', 420, 260); if (Math.random() < .4) blips(t, 1, .1, .1); break;
    case 'wet': slosh(t, .12, .34 * r, 1100, 400); tone(t, .08, .16, 'sine', 210 * r, 90); break;
    case 'bubble': tone(t, .24, .34, 'sine', 190, 640); blips(t + .05, 4, .14, .25); break;
    case 'trap': tone(t, .4, .4, 'sine', 150, 520); slosh(t, .3, .4); blips(t, 8, .16, .5); break;
    case 'pop': tone(t, .07, .5, 'sine', 700, 1500); slosh(t + .02, .35, o.small ? .35 : .8, 1800, 300); blips(t + .03, 5, .14, .25); break;
    case 'lash': hiss(t, .16, .4, 'bandpass', 700, 3000, 1.4); break;
    case 'crack': hiss(t, .07, .8, 'highpass', 1800, 3600); slosh(t + .01, .22, .5); tone(t, .16, .4, 'sine', 170, 60); break;
    case 'wave': hiss(t, 2, 1, 'lowpass', 1500, 260); hiss(t, 1.6, .45, 'bandpass', 2200, 700, .5); tone(t, 1.2, .8, 'sine', 80, 30); break;
    case 'crash': hiss(t, 1.2, 1, 'lowpass', 3000, 160); slosh(t, .7, .6, 2400, 400); tone(t, .6, .8, 'sine', 90, 28); break;
    case 'pool': hiss(t, 1.5, .5, 'bandpass', 240, 900, 1.6); hiss(t + .1, 1.4, .4, 'lowpass', 240, 700); tone(t, 1.4, .35, 'sine', 60, 130); blips(t + .2, 10, .1, 1.1); break;
    case 'spout': hiss(t, 1.4, 1, 'bandpass', 500, 2600, .6); hiss(t, 1.5, .8, 'lowpass', 900, 200); tone(t, 1.2, .9, 'sine', 60, 150); rumble(t, 1.2, .5); break;
    case 'fireball': whump(t, o.small ? .7 : 1, o.small ? .4 : .6); hiss(t, .42, .3, 'bandpass', 500 * r, 1500, .8); break;
    case 'burst': whump(t, o.big ? 1.9 : 1, o.big ? 1 : .6); snaps(t + .05, o.big ? 14 : 6, .3, .4); break;
    case 'ignite': hiss(t, .3, .3, 'bandpass', 400, 1900, .8); snaps(t + .08, 7, .25, .4); break;
    case 'sizzle': hiss(t, .12, .24, 'bandpass', 1300 * r, 700, .8); hiss(t, .1, .2, 'lowpass', 500, 220); break;
    case 'crackle': snaps(t, 2 + Math.random() * 3, .16 * (o.k || 1), .16); hiss(t, .2, .05 * (o.k || 1), 'lowpass', 420, 300); break;
    case 'steam': hiss(t, .8, .4, 'highpass', 2400, 5200, .6); hiss(t, .4, .22, 'bandpass', 1500, 700, .8); break;
    case 'flames': hiss(t, .85, .6, 'lowpass', 900, 420); hiss(t, .85, .42, 'bandpass', 420, 760, .7); hiss(t, .8, .16, 'highpass', 2200, 1800, .5); tone(t, .7, .35, 'sine', 62, 44); snaps(t + .1, 12, .2, .7); break;
    case 'gather': hiss(t, .6, .34, 'bandpass', 240, 1700, 1.4); tone(t, .58, .24, 'sawtooth', 46, 128); break;
    case 'blaze': whump(t, 1.5, .9); hiss(t, .55, .6, 'bandpass', 420, 2600, .8); hiss(t + .1, .6, .35, 'lowpass', 1800, 260); snaps(t + .1, 12, .3, .6); break;
    case 'sunrise': tone(t, 2.6, .30, 'sine', 48, 118); tone(t, 2.6, .10, 'sawtooth', 49, 121); hiss(t, 2.6, .34, 'lowpass', 180, 1100); snaps(t + .4, 24, .16, 2); break;
    case 'sunfall': tone(t, 1.9, 1, 'sine', o.high ? 110 : 84, 20); hiss(t, 1.7, 1, 'lowpass', 2600, 70); whump(t, 2.2, 1); snaps(t + .15, 30, .3, 1.8); rumble(t + .1, o.high ? 1 : 2, .7); break;
    case 'dragon': tone(t, 1.3, .5, 'sawtooth', 58, 132); tone(t, 1.2, .34, 'sawtooth', 87, 190); tone(t + .1, 1, .22, 'square', 44, 96); hiss(t, 1.4, .8, 'bandpass', 320, 1500, .7); hiss(t + .1, 1.2, .5, 'lowpass', 900, 200); whump(t, 2, 1); break;
    case 'dolphin': for (const [d, a, b] of [[0, 2300, 3900], [.09, 3100, 4600], [.17, 2700, 5200]]) tone(t + d, .11, .07, 'sine', a * (1 + .06 * (o?.n || 0)), b); break;
    case 'engulf': slosh(t, .7, .9, 1500, 260); hiss(t, .9, .6, 'lowpass', 1700, 300); tone(t, .5, .6, 'sine', 120, 48); break;
    case 'blade': hiss(t, .22, .55, 'bandpass', 3400 * r, 900, 1.6); hiss(t, .16, .22, 'highpass', 5200, 3000, .8); tone(t, .16, .10, 'triangle', 1500 * r, 420); break;
    case 'slice': hiss(t, o.big ? .3 : .11, o.big ? .5 : .3, 'bandpass', 4200 * r, 1300, 2); if (o.big) hiss(t, .4, .4, 'lowpass', 1200, 160); break;
    case 'gust': hiss(t, .85, 1, 'bandpass', 260, 1500, .7); hiss(t + .05, .9, .7, 'lowpass', 900, 110); hiss(t + .02, .5, .22, 'highpass', 2600, 4200, .6); tone(t, .35, .4, 'sine', 90, 40); break;
    case 'sentback': tone(t, .16, .22, 'triangle', 660, 990); tone(t + .08, .22, .2, 'triangle', 990, 1480); break;
    case 'blink': hiss(t, .20, .5, 'bandpass', 700, 3600, 1.1); hiss(t + .1, .24, .4, 'bandpass', 3200, 600, 1.1); tone(t + .08, .14, .12, 'sine', 900, 300); break;
    case 'twister': hiss(t, 1.5, .9, 'bandpass', 160, 900, .8); hiss(t, 1.6, .7, 'lowpass', 240, 700); tone(t, 1.2, .3, 'sine', 50, 78); rumble(t, 1.2, .4); break;
    case 'howl': { const k = o.k ?? 1; hiss(t, .75, .40 * k, 'bandpass', 420 * r, 760 * r, 2.2); hiss(t, .75, .34 * k, 'lowpass', 340, 260); tone(t, .7, .05 * k, 'sine', 330 * r, 420 * r); break; }
    case 'rush': hiss(t, .55, .9, 'bandpass', 500, 4200, .8); hiss(t + .12, .5, .5, 'lowpass', 1600, 200); tone(t, .3, .16, 'sawtooth', 240, 900); break;
    case 'skyfall': tone(t, 1.6, 1, 'sine', 96, 22); hiss(t, 1.4, 1, 'lowpass', 3200, 80); hiss(t + .04, 1.1, .5, 'bandpass', 1800, 380, .7); stone(t, 2, 1); rumble(t + .1, 1.6, .6); break;
    // the Mixing Lab: they charge up, roar, spin into each other, fall in, burst, and stone after stone clicks into place
    case 'mixcharge': rumble(t, 1.1, .7); tone(t, .8, .22, 'sawtooth', 38, 120); hiss(t, .8, .3, 'bandpass', 200, 1400, 1.4); for (let i = 0; i < 6; i++) stone(t + .1 + i * .11, .6, .12 + .04 * i); break;
    case 'mixroar': { const k = o.k || 1; for (const f of [58, 87, 121]) tone(t, .8 * k, .26, 'sawtooth', f, f * 1.35); hiss(t, .9 * k, .8, 'lowpass', 300, 1800); hiss(t + .05, .7 * k, .4, 'bandpass', 500, 1700, .8); whump(t, 1.4, .7); crumble(t, 10, .3, .5); break; }
    case 'mixspin': { const D = 2.2; hiss(t, D, .45, 'bandpass', 220, 4200, 1.3); tone(t, D, .30, 'sine', 60, 420); tone(t, D, .10, 'triangle', 120, 1260); for (let i = 0; i < 34; i++) { const k = i / 34, at = t + D * (1 - (1 - k) ** 1.8); hiss(at, .10 * (1.2 - k), .30, 'bandpass', 500 + 2600 * k, 260 + 900 * k, 1.5); if (i % 2) tone(at, .07, .07, 'triangle', 330 + 1100 * k, 360 + 1300 * k); } snaps(t + .2, 26, .18, D - .3); break; }
    case 'mixsuck': hiss(t, .24, .9, 'bandpass', 3800, 160, .9); tone(t, .26, .6, 'sine', 900, 40); tone(t + .20, .20, .12, 'sine', 1900, 2100); break;
    case 'mixboom': tone(t, 1.5, 1, 'sine', 130, 24); tone(t, .5, .5, 'triangle', 300, 40); hiss(t, 1.3, 1, 'lowpass', 5200, 90); hiss(t, .10, 1, 'highpass', 1800, 5000, .5); rumble(t, 1.6, 1); crumble(t + .1, 18, .4, 1); [0, .05, .10].forEach((d, i) => tone(t + d, 1.1, .16, 'triangle', [294, 440, 587][i])); break;
    case 'clack': { const k = 1 + .028 * (o.n || 0); hiss(t, .022, .55, 'bandpass', 2300 * k, 1200, 1.2); tone(t, .05, .34, 'triangle', 330 * k, 210 * k); tone(t, .09, .3, 'sine', 170 * k, 60); break; }
    case 'icicles': [0, .035, .07, .1, .14].forEach((d, i) => tone(t + d, .22, .09, 'triangle', (1900 + 420 * i) * r, 1500 + 380 * i)); hiss(t, .3, .42, 'highpass', 3600, 6400, .7); hiss(t, .2, .3, 'bandpass', 900, 2600, 1.2); break;
    case 'chip': tone(t, .12, .12, 'triangle', 2700 * r, 1900 * r); hiss(t, .07, .3, 'highpass', 4200, 5600, .8); break;
    case 'cold': hiss(t, .5, .34, 'highpass', 5200, 2600, .8); for (let i = 0; i < 7; i++) tone(t + .06 * i, .16, .05, 'sine', 2200 + 260 * i, 2300 + 300 * i); break;
    case 'freeze': tone(t, .4, .7, 'sine', 120, 46); hiss(t, .16, .7, 'highpass', 2400, 5200, .7); for (let i = 0; i < 9; i++) tone(t + i * .018, .34, .09, 'triangle', (1300 + 330 * i) * r, 1200 + 300 * i); snaps(t + .04, 12, .3, .3); break;
    case 'crackice': snaps(t, 7, .5, .12); tone(t, .1, .22, 'triangle', 1700 * r, 700); hiss(t, .08, .4, 'highpass', 3000, 4600, .8); break;
    case 'shatter': pow(t, 1.5, 1, .8); hiss(t, .5, .8, 'highpass', 3200, 6500, .6); for (let i = 0; i < 20; i++) { const f = 1800 + Math.random() * 4200; tone(t + Math.random() * .42, .08 + Math.random() * .16, .10, 'triangle', f, f * .93); } snaps(t + .02, 22, .4, .5); break;
    case 'thorn': { const k = o.k || .5; stone(t, .7 + k, .35 + .45 * k); hiss(t, .16 + .2 * k, .4, 'highpass', 2600 - 900 * k, 5400, .7); for (let i = 0; i < 4; i++) tone(t + i * .012, .16 + .2 * k, .07, 'triangle', (1900 - 900 * k + 330 * i) * r, (1700 - 800 * k + 300 * i) * r); if (k > .8) rumble(t, .5, .5); break; }
    case 'icequake': tone(t, 1.1, 1, 'sine', 104, 24); pow(t, 1.8, .7, 1); stone(t, 2, 1); hiss(t, .8, .8, 'highpass', 1900, 5800, .6); rumble(t, 1.2, .9); for (let i = 0; i < 10; i++) tone(t + .03 + i * .022, .5, .08, 'triangle', 820 + 240 * i, 800 + 236 * i); snaps(t + .05, 20, .35, .5); break;
    case 'icewall': stone(t, 1.7, .8); rumble(t, .5, .5); hiss(t, .3, .5, 'highpass', 2600, 5200, .7); for (let i = 0; i < 8; i++) tone(t + i * .028, .26, .08, 'triangle', (900 + 300 * i) * r, 880 + 290 * i); break;
    case 'blizzard': hiss(t, 2, .9, 'bandpass', 300, 1500, .7); hiss(t, 1.8, .4, 'highpass', 2200, 4800, .6); tone(t, 1.4, .5, 'sine', 64, 120); rumble(t, 1.4, .5); break;
    case 'deepfreeze': tone(t, 1.3, .9, 'sine', 110, 28); hiss(t, .9, .8, 'highpass', 2000, 6200, .6); for (let i = 0; i < 16; i++) tone(t + i * .02, .6, .09, 'triangle', 900 + 270 * i, 890 + 265 * i); snaps(t + .05, 24, .4, .6); rumble(t, 1.1, .5); break;
    case 'puffring': tone(t, .24, .42, 'sine', 210 * r, 78); hiss(t, .30, .5, 'bandpass', 320, 1000 * r, .9); hiss(t + .02, .34, .24, 'lowpass', 700, 180); break;
    case 'poof': tone(t, .16, .3, 'sine', 160 * r, 54); hiss(t, .26, .42 * (o.k || 1), 'lowpass', 1500, 220); hiss(t + .02, .22, .16 * (o.k || 1), 'bandpass', 900 * r, 420, .7); break;
    case 'lob': hiss(t, .22, .3, 'bandpass', 420, 1500, 1); hiss(t + .05, .7, .14, 'highpass', 4200, 5600, .7); break;
    case 'hop': stone(t, .8, .5); break;
    case 'smokebomb': whump(t, 1.8, 1); tone(t, .4, .7, 'sine', 100, 30); hiss(t + .03, 1.6, .6, 'lowpass', 1300, 170); hiss(t + .05, 1.1, .24, 'bandpass', 2200, 600, .6); snaps(t + .04, 10, .3, .4); break;
    case 'choke': for (const d of [0, .17]) { hiss(t + d, .09, .3, 'bandpass', 760 * r, 420, 1.6); tone(t + d, .07, .12, 'sawtooth', 150 * r, 100); } break;
    case 'fume': hiss(t, .16, .2, 'lowpass', 900 * r, 300); break;
    case 'vapor': hiss(t, .42, .8, 'bandpass', 380, 2100, .8); hiss(t + .05, .5, .5, 'lowpass', 1300, 200); tone(t, .3, .22, 'sine', 110, 60); break;
    case 'condense': hiss(t, .26, .5, 'bandpass', 1700, 360, .9); tone(t + .04, .16, .3, 'sine', 70, 120); break;
    case 'vanish': hiss(t, .5, .7, 'bandpass', 2400, 260, .8); tone(t, .4, .22, 'sine', 420, 90); hiss(t + .1, .7, .3, 'lowpass', 600, 180); break;
    case 'shape': hiss(t, .20, .5, 'bandpass', 420 * r, 1500, 1.1); tone(t, .12, .14, 'sine', 130 * r, 240); break;
    case 'giant': tone(t, 1.7, .5, 'sawtooth', 34, 62); tone(t, 1.6, .3, 'sawtooth', 51, 93); hiss(t, 1.9, .9, 'lowpass', 260, 1300); hiss(t + .2, 1.5, .4, 'bandpass', 400, 1500, .8); rumble(t, 1.8, .9); snaps(t + .4, 16, .2, 1.2); break;
    case 'heave': hiss(t, .4, .5, 'bandpass', 240, 900, .8); tone(t, .4, .3, 'sine', 50, 90); break;
    case 'giantfist': tone(t, o.last ? 1.8 : .9, 1, 'sine', o.last ? 84 : 100, 22); whump(t, o.last ? 2.2 : 1.5, 1); stone(t, 2, o.last ? 1.2 : .8); hiss(t, o.last ? 1.5 : .8, .8, 'lowpass', 1800, 90); crumble(t + .06, o.last ? 26 : 10, .3, o.last ? 1.2 : .5); break;
    // plants: wood that creaks, leaves that rustle, and soft wet bites
    case 'thwack': { const k = o.k || 1; hiss(t, .05, .6 * k, 'bandpass', 2600 * r, 900, 1); tone(t, .11 * k, .5, 'triangle', 240 * r, 90); hiss(t + .02, .16, .22 * k, 'highpass', 3200, 5200, .6); break; }
    case 'sprout': { const k = o.k || 1; hiss(t, .22, .4, 'lowpass', 700, 160); tone(t, .34 * k, .26, 'triangle', 120, 420 * r); hiss(t + .06, .34 * k, .22, 'bandpass', 1500, 4200, 1.1); for (let i = 0; i < 4; i++) tone(t + .08 + i * .05, .05, .10, 'triangle', (300 + 120 * i) * r, 500 + 150 * i); break; }
    case 'gape': { const k = o.k || 1; tone(t, .24 * k, .22, 'sawtooth', 90 * r / k, 170 / k); hiss(t, .24 * k, .24, 'bandpass', 500, 1500, 1.6); break; }
    case 'chomp': hiss(t, .03, .9, 'highpass', 2200, 3600, .6); stone(t, .55, .7); tone(t, .12, .6, 'sine', 180 * r, 60); hiss(t + .05, .10, .35, 'bandpass', 900 * r, 400, 1.2); break;
    case 'rope': { const k = o.k || 1; for (let i = 0; i < 5; i++) tone(t + i * .028, .05, .14 * k, 'sawtooth', (130 + 26 * i) * r, 118 + 22 * i); hiss(t, .30, .30 * k, 'bandpass', 700, 2600, 1.1); break; }
    case 'burrow': { const k = o.k || 1; hiss(t, .20 * k, .6 * k, 'lowpass', 900 * r, 160); tone(t, .16, .45, 'sine', 110 * r, 40); crumble(t + .02, 5, .24 * k, .2); break; }
    case 'bloom': hiss(t, .9, .30, 'bandpass', 700, 3600, 1); [523, 659, 784, 988, 1319].forEach((f, i) => tone(t + i * .07, .7, .085, 'sine', f, f * 1.004)); tone(t, .8, .34, 'sine', 98, 196); break;
    case 'drink': tone(t, .20, .16, 'sine', 620 * r, 240); tone(t + .05, .20, .08, 'sine', 940 * r, 420); hiss(t, .16, .10, 'bandpass', 1500, 600, 2); break;
    case 'treeup': rumble(t, 1.6, 1); stone(t, 2, .9); for (let i = 0; i < 16; i++) tone(t + i * .035, .06, .16, 'sawtooth', (70 + 9 * i) * r, 60 + 8 * i); hiss(t + .15, 1.2, .7, 'highpass', 1700, 4800, .5); hiss(t, .6, .6, 'lowpass', 1500, 180); break;
    case 'rustle': { const k = o.k || 1; for (let i = 0; i < 6; i++) hiss(t + i * .045 * (1 + Math.random() * .4), .12, .24 * k, 'highpass', 2400 + Math.random() * 1600, 4800, .7); for (let i = 0; i < 4; i++) tone(t + i * .04, .06, .10 * k, 'sawtooth', (96 + 16 * i) * r, 84); break; }
    case 'pluck': tone(t, .09, .26, 'triangle', 520 * r / (o.k || 1), 260 / (o.k || 1)); hiss(t, .06, .16, 'bandpass', 2400, 1200, 1.4); break;
    case 'splat': { const k = o.k || 1; slosh(t, .14 * k, .5 * k, 1300 * r / k, 300); tone(t, .12 * k, .5, 'sine', 190 * r / k, 46); snaps(t, 4 * k, .28, .06); if (k > 1.4) { rumble(t, 1, .8); pow(t, 1.8, .7, .9); } break; }
    case 'lavafist': whump(t, 1.4, .8); slosh(t, .34, .6, 420, 1500); hiss(t, .4, .4, 'bandpass', 300, 1700, .9); stone(t, 1.2, .5); break;
    case 'lavasplat': { const k = o.k || 1; slosh(t, .16 * k, .5 * k, 700 * r, 180); tone(t, .16 * k, .5 * k, 'sine', 150 * r, 42); hiss(t + .03, .5 * k, .26 * k, 'highpass', 2200, 5200, .6); snaps(t + .02, 4, .24, .16); break; }
    case 'magmastomp': pow(t, 2, 1, .8); tone(t, .9, 1, 'sine', 96, 24); stone(t, 2, 1); rumble(t, 1.1, 1); for (let i = 0; i < 3; i++) { slosh(t + .06 + i * .18, .34, .42 - i * .1, 340, 1100 - 160 * i); whump(t + .05 + i * .18, 1 - i * .2, .5); } hiss(t + .05, .9, .5, 'lowpass', 420, 1400); break;
    case 'lavarush': whump(t, 1.1, .8); hiss(t, .5, .6, 'bandpass', 360, 1900, .7); slosh(t, .3, .4, 500, 1500); break;
    case 'lavablow': { const k = o.k || 1; pow(t, 1.1 * k, .9, 1); slosh(t + .01, .13 * k, .44, 900 * r, 260); tone(t, .13 * k, .6, 'sine', 170 * r, 48); hiss(t + .02, .24 * k, .3, 'highpass', 2400, 5200, .6); break; }
    case 'geyser': pow(t, 2.2, 1, 1); tone(t, .7, .9, 'sine', 60, 190); whump(t, 2, 1); slosh(t + .03, .8, .7, 380, 1700); hiss(t, 1, .7, 'bandpass', 420, 2800, .6); rumble(t, .9, .8); snaps(t + .1, 14, .28, .8); break;
    case 'volcano': tone(t, 1.8, 1, 'sine', 84, 20); stone(t, 2.4, 1.3); rumble(t, 2.4, 1); whump(t + .04, 2.2, 1); hiss(t, 1.7, .8, 'lowpass', 1900, 90); crumble(t + .08, 34, .38, 1.8); snaps(t + .1, 24, .3, 1.6); break;
    case 'meteor': { const k = o.k || 1; hiss(t, .9 * k, .30 * k, 'bandpass', 2600 * r, 380, .8); tone(t, .85 * k, .22 * k, 'sine', 420 * r / k, 90 / k); snaps(t + .1, 6, .14 * k, .7); break; }
    case 'meteorland': { const k = o.k || 1; whump(t, 1.2 * k, .8 * k); stone(t, 1.6 * k, .8); tone(t, .5 * k, .8 * k, 'sine', 96 * r / k, 28); slosh(t + .02, .22 * k, .4, 700 * r, 200); hiss(t, .5 * k, .5 * k, 'lowpass', 1900, 120); crumble(t + .04, 8 * k, .24, .5 * k); break; }
    case 'hurl': { const k = o.k || 1; whump(t, 1.1 * k, .34 * k); tone(t, .5 * k, .4 * k, 'sine', 62 * r, 24); hiss(t, .5, .16 * k, 'lowpass', 700, 120); break; }
    case 'eruption': tone(t, 3.4, 1, 'sine', 58, 18); pow(t, 2.6, 1, 1); rumble(t, 4, 1); whump(t + .02, 3, 1); hiss(t, 3.2, 1, 'lowpass', 1500, 70); hiss(t + .1, 2.4, .4, 'bandpass', 900, 240, .5); crumble(t + .1, 46, .40, 3); snaps(t + .2, 34, .3, 2.8); break;
    case 'lavabubble': { const k = o.k || 1; for (let i = 0; i < 3; i++) { const f = (70 + Math.random() * 90) * r; tone(t + Math.random() * .3, .11, .26 * k, 'sine', f, f * 2.1); } hiss(t, .42, .20 * k, 'lowpass', 420, 260); if (Math.random() < .5) snaps(t, 3, .16 * k, .3); break; }
    case 'sandrun': { const k = o.k || 1; hiss(t, .26, .26 * k, 'bandpass', 3400 * r, 1700, .6); hiss(t, .20, .18 * k, 'highpass', 5200, 3800, .6); hiss(t, .18, .16 * k, 'lowpass', 500, 220); break; }
    case 'ballrise': rumble(t, .4, .6); hiss(t, .42, .6, 'bandpass', 600, 2700, .6); hiss(t, .4, .3, 'highpass', 4200, 6200, .6); tone(t, .3, .4, 'sine', 60, 130); break;
    case 'gale': { const k = o.k || 1; hiss(t, 1.1, .5 * k, 'bandpass', 520 * r, 1250, .7); hiss(t, 1, .34 * k, 'highpass', 3600, 5400 * r, .5); hiss(t, 1, .3 * k, 'lowpass', 300, 160); break; }
    case 'ballburst': pow(t, 1.6, 1, .8); tone(t, .5, .8, 'sine', 120, 30); hiss(t, .10, .9, 'bandpass', 1500, 800, .7); hiss(t + .02, .8, .6, 'bandpass', 3600, 1300, .5); hiss(t + .05, 1, .3, 'highpass', 5600, 3600, .5); break;
    case 'dig': { const k = o.k || 1; hiss(t, .36, .6 * k, 'lowpass', 1300, 200); hiss(t, .3, .4 * k, 'bandpass', 2600, 900, .6); tone(t, .2, .5 * k, 'sine', 120, 40); break; }
    case 'sandburst': { const k = o.k || 1; tone(t, .3, .7 * k, 'sine', 70, 170); hiss(t, .5, .7 * k, 'bandpass', 700, 3800, .5); hiss(t + .05, .8, .34 * k, 'highpass', 4600, 3200, .5); rumble(t, .3, .5 * k); break; }
    case 'wormcall': rumble(t, 2.2, 1); hiss(t, 1.8, .5, 'lowpass', 160, 620); for (let i = 0; i < 5; i++) tone(t + .2 + i * .22, .16, .5 + .08 * i, 'sine', 62, 36); break;
    case 'wormout': { const k = o.k || 1; tone(t, 1.3 * k, 1, 'sine', 66, 28); rumble(t, 1.4 * k, 1); hiss(t, 1.2 * k, .9, 'bandpass', 400, 3000, .5); hiss(t + .05, 1.5 * k, .4, 'highpass', 4200, 2600, .5); crumble(t, 24, .34, .9); }      // and it roars
    case 'wormroar': { const k = o.k || 1; for (const f of [44, 67, 91]) tone(t + .04, .95 * k, .26, 'sawtooth', f * 1.5, f); tone(t + .04, .9 * k, .10, 'square', 118, 60); hiss(t + .02, 1 * k, .6, 'bandpass', 520, 1500, .8); hiss(t + .1, .8 * k, .5, 'lowpass', 900, 200); break; }
    case 'wormin': tone(t, .7, 1, 'sine', 92, 26); stone(t, 1.9, .9); hiss(t, .9, .9, 'lowpass', 2300, 130); hiss(t + .04, 1, .4, 'bandpass', 3400, 1300, .5); rumble(t, .9, .8); break;
    case 'wormmove': rumble(t, .4, .5); hiss(t, .36, .22, 'bandpass', 2400 * r, 1200, .6); for (let i = 0; i < 4; i++) stone(t + i * .07, .5, .12); break;
    // ---- Lightning
    case 'zap': tone(t, .13, .30, 'sawtooth', 2100 * r, 130); tone(t, .20, .22, 'square', 96 * r, 60); hiss(t, .10, .7, 'bandpass', 5200, 1200, .7); hiss(t, .035, .9, 'highpass', 3200, 5200, .5); snaps(t + .03, 7, .45, .16); break;
    case 'buzz': { const k = o.k || 1; tone(t, .11, .16 * k, 'sawtooth', 112 * r, 98); tone(t, .11, .08 * k, 'square', 224 * r, 190); snaps(t, 4, .36 * k, .10); break; }
    case 'zip': hiss(t, .10, .6, 'bandpass', 1100, 6200, .9); tone(t, .10, .26, 'sawtooth', 260 * r, 1900 * r); hiss(t + .06, .05, .8, 'highpass', 3000, 5000, .5); snaps(t + .04, 4, .4, .08); break;
    case 'beep': tone(t, .055, .13, 'square', 1480, 1480); if (o.n) for (let i = 1; i < o.n; i++) tone(t + i * .075, .045, .15, 'square', 1880, 1880); break;
    case 'thunder': { const k = o.k || 1; for (let i = 0; i < 3 + 2 * k; i++) hiss(t + i * .022 * (1 + Math.random()), .05, .9 * Math.min(1.2, k), 'highpass', 1500 + Math.random() * 1800, 3800, .5); hiss(t, .22, 1 * k, 'bandpass', 2300, 380, .5); tone(t, .5 * k, .9 * Math.min(1, k), 'sine', 105, 26); hiss(t + .05, 1.5 * k, .8 * Math.min(1.1, k), 'lowpass', 620, 60); if (k > .8) { hiss(t + .32, 1.5 * k, .45 * k, 'lowpass', 300, 55); rumble(t + .15, 1.6 * k, .7); } break; }
    case 'faraway': rumble(t, 1.8, .42 * (o.k || 1)); hiss(t + .15, 1.5, .26 * (o.k || 1), 'lowpass', 420, 70); break;
    case 'rain': hiss(t, .62, .11, 'highpass', 3800, 3500, .4); hiss(t, .62, .10, 'bandpass', 1500, 1400, .4); break;
    case 'drum': { const k = o.k || 1; tone(t, .55, .95 * k, 'sine', 128, 50); tone(t, .20, .4 * k, 'triangle', 210, 80); hiss(t, .06, .5 * k, 'lowpass', 1500, 400); hiss(t, .5, .3 * k, 'lowpass', 260, 70); break; }
    // ---- Metal
    case 'clank': { const k = o.k || 1, f = (o.f || 880) * r; hiss(t, .03, .55 * k, 'highpass', 2600, 4600, .5); clang(t, f, .20 * k, .26 + .1 * k); tone(t, .07, .22 * k, 'triangle', 330 * r, 140); break; }
    case 'saw': tone(t, .34, .16, 'sawtooth', 210, 560); hiss(t, .34, .4, 'bandpass', 1400, 4600, 1.4); clang(t, 1250, .12, .5); break;
    case 'whirr': hiss(t, .13, .16, 'bandpass', 3300 * r, 2800, 2.2); tone(t, .13, .06, 'sawtooth', 330 * r, 310); break;
    case 'cut': hiss(t, .14, .8, 'bandpass', 5200, 1700, .8); clang(t, 1500 * r, .16, .4); snaps(t, 8, .4, .14); break;
    case 'grind': { const k = o.k || 1; hiss(t, .15, .34 * k, 'bandpass', 1500 * r, 1150, 1.1); hiss(t, .15, .30 * k, 'lowpass', 260, 120); if (Math.random() < .5) clang(t, 540 * r, .05 * k, .12); break; }
    case 'whistle': tone(t, o.d || .62, .20, 'sine', 1750, 420); tone(t, o.d || .62, .06, 'triangle', 1760, 424); break;
    case 'anvil': clang(t, 392, .55, 2.1); clang(t + .004, 587, .30, 1.5); hiss(t, .03, 1, 'highpass', 2400, 4800, .5); tone(t, .5, 1, 'sine', 96, 26); stone(t, 2.2, 1); rumble(t, .7, .7); clang(t + .17, 400, .16, .8); break;
    case 'shing': [1960, 2620, 3520, 4700].forEach((f, i) => tone(t + i * .012, 1.1 - i * .15, .075, 'sine', f * r, f * r * 1.02)); hiss(t, .5, .4, 'bandpass', 2600, 8200, 2.6); break;
    case 'swish': { const k = o.k || 1; hiss(t, .5 * k, .9, 'bandpass', 260, 1900, .7); hiss(t + .1, .4 * k, .5, 'highpass', 2600, 5600, .5); tone(t, .5 * k, .5, 'sine', 60, 130); break; }
    case 'magnet': tone(t, 1.3, .15, 'sawtooth', 46, 96); tone(t, 1.3, .34, 'sine', 55, 118); hiss(t, 1.1, .3, 'bandpass', 260, 1500, 1.2); for (let i = 0; i < 8; i++) clang(t + .15 + i * .11 + Math.random() * .06, 380 + Math.random() * 900, .07, .35); break;
    case 'hum': { const k = o.k || 1; tone(t, .36, .09 * k, 'sawtooth', 58 * r, 60); tone(t, .36, .16 * k, 'sine', 87 * r, 88); break; }
    case 'scrap': { const n = o.n || 4, k = o.k || 1; for (let i = 0; i < n; i++) clang(t + Math.random() * (n > 2 ? .34 : .03), 420 + Math.random() * 1300, .09 * k, .18 + Math.random() * .3); if (n > 2) hiss(t, .3, .25 * k, 'bandpass', 3200, 900, .8); break; }
    case 'crunch': { const k = o.k || 1; hiss(t, .30, .9 * k, 'bandpass', 1500, 240, .7); tone(t, .34, .95 * k, 'sine', 118, 34); tone(t, .22, .18 * k, 'sawtooth', 190, 60); clang(t, 260 * r, .34, .5); clang(t + .03, 410 * r, .22, .4); clang(t + .07, 333 * r, .18, .5); stone(t, 1.5, .5 * k); break; }
    case 'burstplate': clang(t, 620, .40, .9); clang(t + .02, 930, .26, .7); tone(t, .4, 1, 'sine', 110, 30); hiss(t, .3, .9, 'bandpass', 2600, 500, .6); for (let i = 0; i < 6; i++) clang(t + .15 + Math.random() * .5, 700 + Math.random() * 900, .07, .3); break;
    // ---- Robot
    case 'rocket': { const k = o.k || 1; hiss(t, .07, 1 * k, 'highpass', 1400, 2600, .5); hiss(t, .55 * k, .9 * k, 'bandpass', 520, 1500, .6); tone(t, .30, .8 * k, 'sine', 150, 42); tone(t + .02, .5 * k, .10 * k, 'sawtooth', 88 * r, 150); break; }
    case 'jets': { const k = o.k || 1; hiss(t, .34, .30 * k, 'bandpass', 620 * r, 760, .6); hiss(t, .34, .22 * k, 'lowpass', 240, 170); tone(t, .34, .05 * k, 'sawtooth', 74 * r, 80); break; }
    case 'servo': { const k = o.k || 1, f = (o.f || 260) * r; tone(t, .16, .10 * k, 'sawtooth', f, f * 1.9); tone(t, .16, .06 * k, 'square', f * 2.02, f * 3.7); hiss(t, .12, .12 * k, 'bandpass', 2600, 3600, 2); clang(t + .15, 900 * r, .08 * k, .16); break; }
    case 'motor': { const k = o.k || 1; tone(t, .20, .07 * k, 'sawtooth', 104 * r, 108); tone(t, .20, .04 * k, 'square', 208, 214); hiss(t, .20, .10 * k, 'bandpass', 900, 800, 1.2); clang(t + .09, 520 * r, .03 * k, .08); break; }
    case 'spring': tone(t, .34, .5, 'triangle', 150, 620); tone(t, .34, .16, 'square', 152, 640); hiss(t, .12, .7, 'bandpass', 1500, 3600, .8); clang(t, 430, .24, .35); break;
    case 'laseron': tone(t, .34, .20, 'sawtooth', 180, 1240); tone(t, .34, .10, 'square', 90, 620); hiss(t + .20, .16, .5, 'highpass', 3000, 5200, .6); tone(t + .30, .30, .14, 'sawtooth', 1240, 1180); break;
    case 'laseroff': tone(t, .30, .14, 'sawtooth', 1100, 130); hiss(t, .14, .3, 'highpass', 4200, 2600, .6); break;
    case 'sizzap': tone(t, .16, .32, 'sawtooth', 1500 * r, 240); tone(t, .22, .20, 'square', 120, 64); hiss(t, .20, .9, 'highpass', 2600, 4600, .5); snaps(t, 8, .5, .18); break;
    case 'sink': { const k = o.k || 1; tone(t, .34, .5 * k, 'sine', 210 * r, 38); hiss(t, .34, .55 * k, 'lowpass', 1300, 120); hiss(t, .20, .22 * k, 'bandpass', 700, 180, 1.4); break; }
    case 'slither': { const k = o.k || 1; hiss(t, .20, .34 * k, 'bandpass', 420 * r, 760, 1.8); hiss(t + .05, .16, .16 * k, 'highpass', 3200, 1800); tone(t, .20, .16 * k, 'sine', 62, 84); break; }
    case 'boil': { const k = o.k || 1; for (let i = 0; i < 4; i++) tone(t + i * .035, .06, .24 * k, 'sine', (120 + i * 46) * r, 250 + i * 50); hiss(t, .20, .30 * k, 'lowpass', 300, 1100); break; }
    case 'eruptink': { const k = o.k || 1; hiss(t, .10, .9 * k, 'bandpass', 380, 1900, .8); hiss(t + .02, .38, .8 * k, 'lowpass', 1700, 160); tone(t, .30, .8 * k, 'sine', 130 * r, 36); tone(t, .12, .16 * k, 'sawtooth', 90, 420); break; }
    case 'weave': tone(t, .34, .16, 'sine', 180 * r, 520); tone(t + .02, .32, .10, 'triangle', 272 * r, 790); hiss(t, .30, .22, 'bandpass', 500, 2400, 1.6); break;
    case 'ghost': { const k = o.k || 1; for (const [f, d] of [[196, 0], [207, .02], [294, .06]]) tone(t + d, .62, .11 * k, 'sine', f * r, f * .5); hiss(t, .55, .30 * k, 'bandpass', 1500, 320, 2.4); tone(t, .22, .4 * k, 'sine', 120, 46); break; }
    case 'swapit': tone(t, .10, .26, 'triangle', 900 * r, 170); tone(t + .09, .13, .26, 'triangle', 170, 980 * r); hiss(t, .20, .5, 'bandpass', 2600, 500, 1.2); tone(t + .08, .2, .4, 'sine', 150, 50); break;
    case 'growl': { const k = o.k || 1; for (const f of [46, 58, 71]) tone(t, .62, .20 * k, 'sawtooth', f * r, f * .62); hiss(t, .5, .5 * k, 'lowpass', 420, 120, 2.4); break; }
    case 'crush': { const k = o.k || 1; hiss(t, .05, .9 * k, 'bandpass', 900 * r, 300, 1.2); for (let i = 0; i < 3; i++) hiss(t + .03 + i * .028 * r, .035, .55 * k, 'highpass', 1500 + 500 * i, 2600, .8); tone(t, .24, .8 * k, 'sine', 118, 34); break; }
    case 'drag': tone(t, .5, .4, 'sawtooth', 120, 30); hiss(t, .5, .8, 'lowpass', 900, 90); for (let i = 0; i < 6; i++) hiss(t + i * .07, .05, .35, 'bandpass', 700 - i * 70, 260, 1.4); break;
    case 'wisp': { const k = o.k || 1, f = 900 * r + Math.random() * 500; tone(t, .16, .10 * k, 'sine', f, f * (Math.random() < .5 ? 1.7 : .6)); tone(t + .05, .18, .07 * k, 'sine', f * 1.5, f * .9); hiss(t, .20, .22 * k, 'bandpass', 1300, 4200, 2.2); break; }
    case 'curse': for (const [f, d] of [[220, 0], [233, .0], [311, .08], [330, .16]]) tone(t + d, .7, .13, 'triangle', f, f * .94); tone(t, .5, .5, 'sine', 90, 42); hiss(t, .5, .4, 'bandpass', 3000, 400, 1.6); break;
    case 'curseboom': { const k = o.k || 1; hiss(t, .05, .9, 'highpass', 1800, 4200, .6); hiss(t, .55 * k, 1.0 * Math.min(1.2, k), 'lowpass', 2400, 90); tone(t, .60 * k, 1.0 * Math.min(1.1, k), 'sine', 150, 28); for (const f of [311, 330, 466]) tone(t, .45, .10 * k, 'sawtooth', f, f * .45); break; }
    case 'nightcall': for (const [f, d] of [[55, 0], [58.3, .02], [82, .1], [110, .2]]) tone(t + d, 1.5, .24, 'sawtooth', f, f * .7); hiss(t, 1.2, .5, 'lowpass', 300, 1200, 1.4); break;
    case 'heart': { const k = o.k || 1; tone(t, .16, .9 * k, 'sine', 64, 36); hiss(t, .05, .25 * k, 'lowpass', 260, 90); tone(t + .19, .18, .7 * k, 'sine', 56, 32); break; }
    case 'eyes': { const n = o.n || 0; tone(t, .5, .13, 'sine', 740 - n * 24, 690 - n * 24); tone(t, .5, .10, 'sine', 784 - n * 24, 700); hiss(t, .12, .14, 'highpass', 5000, 3000); break; }
    case 'bats': { const k = o.k || 1; for (let i = 0; i < 5 + 5 * k; i++) { const f = 3400 + Math.random() * 2600, d = Math.random() * .5; tone(t + d, .035 + Math.random() * .03, .07 * k, 'square', f, f * (1.1 + Math.random() * .3)); } flutter(t, .5, .5 * k); break; }
    case 'swarm': flutter(t, .30, .55 * (o.k || 1)); hiss(t, .32, .30 * (o.k || 1), 'bandpass', 500 * r, 800, .8); break;
    case 'bite': { const f = 3800 * r; tone(t, .05, .09, 'square', f, f * 1.35); hiss(t, .05, .6, 'bandpass', 2200, 900, 1); tone(t, .07, .3, 'sine', 210, 80); break; }
    // Magnet: a push is a deep "vwoom", a pull is the same thing backwards
    // Mirror: glass that rings, glass that breaks, light that hums, and a whole world that cracks
    case 'mirrorting': { const k = o.k || 1, f = [1319, 1568, 1760, 2093, 2349, 2637][(o.n || 0) % 6]; for (const [m, v, d] of [[1, .16, .50], [2.76, .08, .30], [5.40, .045, .18]]) tone(t, d, v * k, 'sine', f * m * (1 + Math.random() * .006), f * m * .998); hiss(t, .025, .35 * k, 'highpass', 5200, 8000, .6); break; }
    case 'mirrorbreak': { const k = o.k || 1; hiss(t, .05, .9 * k, 'highpass', 2600, 6000, .5); hiss(t, .38 + .15 * k, .55 * k, 'highpass', 4200, 7600, .6); for (let i = 0; i < 10 + 8 * k; i++) { const f = 2100 + Math.random() * 5200; tone(t + Math.random() ** 1.6 * .5 * k, .05 + Math.random() * .16, .075 * k, 'triangle', f, f * .96); } snaps(t + .01, 10 + 8 * k, .28 * k, .4); tone(t, .10, .35 * k, 'sine', 210 * r, 90); break; }
    case 'shimmer': { const k = o.k || 1; [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => { tone(t + i * .035, .40, .050 * k, 'sine', f * r, f * r * 1.004); tone(t + i * .035, .40, .030 * k, 'sine', f * r * 1.009, f * r * 1.013); }); hiss(t, .4, .10 * k, 'highpass', 5000, 9000, .7); break; }
    case 'mirrorback': tone(t, .16, .30, 'sine', 300, 1500); tone(t + .02, .22, .10, 'sawtooth', 420, 2100); hiss(t, .20, .4, 'bandpass', 900, 5200, 1); break;
    case 'mirrorin': { const a = o.out ? 1900 : 420, b = o.out ? 380 : 2100; tone(t, .26, .24, 'sine', a, b); tone(t + .03, .26, .13, 'triangle', a * 1.5, b * 1.5); hiss(t, .26, .35, 'bandpass', a * 1.4, b * 1.6, 1.6); break; }
    case 'raycharge': { const k = o.k || 1; tone(t, .50, .16 * k, 'sawtooth', 110, 760); tone(t, .52, .22 * k, 'sine', 220, 1540); tone(t, .52, .12 * k, 'sine', 331, 2320); hiss(t, .50, .22 * k, 'bandpass', 700, 6400, 2); break; }
    case 'rayshot': hiss(t, .05, .9, 'highpass', 3000, 6000, .5); tone(t, .42, .8, 'sine', 180, 42); tone(t, .30, .22, 'sawtooth', 1700, 240); [784, 1175, 1568, 2349].forEach(f => tone(t, .6, .06, 'triangle', f, f * .99)); hiss(t, .5, .5, 'bandpass', 5200, 900, .8); break;
    case 'rayhum': tone(t, .20, .060, 'sawtooth', 196 * r, 196 * r); tone(t, .20, .060, 'sawtooth', 294, 296); tone(t, .20, .05, 'sine', 1176, 1180); hiss(t, .18, .10, 'highpass', 5200, 6400, .8); break;
    case 'worldcrack': for (const d of [0, .27, .48]) { hiss(t + d, .06, 1.0, 'highpass', 1500, 5200, .5); tone(t + d, .16, .55, 'sine', 170, 50); snaps(t + d, 26, .5, .28); for (let i = 0; i < 6; i++) { const f = 1500 + Math.random() * 3600; tone(t + d + Math.random() * .2, .12, .07, 'triangle', f, f * .9); } } break;
    case 'worldbreak': { const k = o.k || 1; tone(t, .9, .95 * Math.min(1, k), 'sine', 130, 26); hiss(t, .08, 1.0, 'highpass', 1400, 5600, .5); hiss(t, 1.1 * k, .8, 'highpass', 5600, 2600, .5); for (let i = 0; i < 34; i++) { const f = 1300 + Math.random() * 5600; tone(t + Math.random() ** 1.4 * 1.1, .06 + Math.random() * .24, .075, 'triangle', f, f * .94); } snaps(t + .02, 40, .45, .9); break; }
    case 'worldturn': { const f = o.flip; tone(t, .55, .55, 'sine', f ? 52 : 74, f ? 210 : 40); hiss(t, .52, .65, 'bandpass', f ? 220 : 1400, f ? 1900 : 180, .9); [523, 698, 932].forEach((q, i) => tone(t + i * .05, .5, .05, 'sine', q, q * (f ? 1.5 : .667))); break; }
    case 'dimhum': { const k = o.k || 1; for (const f of [110, 164.8, 233.1]) tone(t, .8, .07 * k, 'sine', f, f * 1.01); tone(t, .8, .025 * k, 'triangle', 1864, 1760); hiss(t, .7, .05 * k, 'bandpass', 2400, 3600, 5); break; }
    case 'polpulse': { const k = o.k || 1; tone(t, .30 + .12 * k, .75 * Math.min(1.2, k), 'sine', 240 * r, 38); tone(t, .22, .11 * k, 'sawtooth', 150, 46); hiss(t, .26, .5 * k, 'bandpass', 500, 2600, 1.1); hiss(t + .03, .34, .35 * k, 'lowpass', 1400, 140); break; }
    case 'poldraw': { const k = o.k || 1; tone(t, .36, .50 * k, 'sine', 52, 250 * r); tone(t, .34, .09 * k, 'sawtooth', 58, 176); hiss(t, .34, .30 * k, 'bandpass', 2600, 420, 1.4); break; }
    case 'suckin': tone(t, 1.35, .62, 'sine', 42, 310); tone(t, 1.35, .09, 'sawtooth', 48, 240); hiss(t, 1.35, .55, 'bandpass', 300, 5200, 1.1); hiss(t + .5, .85, .40, 'highpass', 1200, 7000, .7); rumble(t, 1.3, .6); break;
    case 'mind': { const k = o.k || 1; for (const [f, d] of [[392, 0], [494, .05], [587, .10], [784, .15]]) { tone(t + d, .55, .055 * k, 'sine', f * r, f * r * 1.05); tone(t + d, .55, .045 * k, 'sine', f * r * 1.012, f * r * 1.075); } hiss(t, .5, .10 * k, 'bandpass', 1800, 3600, 4); break; }
    case 'chain': { const k = o.k || 1, n = o.n || 6; for (let i = 0; i < n; i++) clang(t + i * .045 + Math.random() * .02, 1100 + Math.random() * 900, .085 * k, .13); break; }
    case 'bigswish': hiss(t, .42, .55, 'bandpass', 150 * r, 950, .9); hiss(t + .38, .46, .50, 'bandpass', 900, 160, .9); tone(t, .8, .42, 'sine', 44, 78); break;
    case 'bong': { const k = o.k || 1; clang(t, 88 * r, .62 * k, 1.5 * k); clang(t, 233 * r, .20 * k, .6); tone(t, .4, .9 * k, 'sine', 110, 34); hiss(t, .05, .8 * k, 'highpass', 1900, 3200, .6); break; }
    case 'honk': { const f = o.n === 1 ? 415 : 208, d = o.n === 1 ? .16 : .42; for (const m of [1, 1.26]) { tone(t, d, .16, 'sawtooth', f * m, f * m * .99); tone(t, d, .10, 'square', f * m, f * m * .97); } if (o.n === 1) for (const m of [1, 1.26]) tone(t + .20, .17, .16, 'sawtooth', f * m, f * m * .99); break; }
    case 'carcrash': { const n = o.n || 0; clang(t, [310, 210, 140][n], .34, .5 + .2 * n); hiss(t, .06, 1, 'highpass', 1600, 4000, .6); hiss(t, .4 + .12 * n, .9, 'lowpass', 2600, 140); tone(t, .3, .9, 'sine', 130 - 24 * n, 32); for (let i = 0; i < 9; i++) { const f = 2300 + Math.random() * 3200; tone(t + .05 + Math.random() * .3, .06 + Math.random() * .08, .05, 'sine', f, f * .96); } break; }
    case 'planetfall': tone(t, 1.5, .8, 'sine', 170, 28); tone(t, 1.5, .10, 'sawtooth', 120, 34); rumble(t, 1.6, .9); hiss(t, 1.4, .4, 'bandpass', 1500, 200, .8); break;
    // Poison: everything is wet
    case 'squelch': { const k = o.k || 1; hiss(t, .13 * k + .04, .6 * Math.min(1.2, k), 'lowpass', 1500 * r, 170, 2); tone(t, .12, .42 * k, 'sine', 270 * r, 74); tone(t + .07, .07, .20 * k, 'sine', 130 * r, 380); break; }
    case 'spit': { const k = o.k || 1; hiss(t, .07, .7 * k, 'highpass', 1500, 3800, .7); hiss(t, .16, .4 * k, 'bandpass', 900 * r, 2400, 1.6); tone(t, .15, .45 * k, 'sine', 130, 400 * r); break; }
    case 'gurgle': { const k = o.k || 1; for (let i = 0; i < 3 + 4 * k; i++) { const f = (90 + Math.random() * 190) * r; tone(t + Math.random() * .34 * Math.max(.5, k), .06 + Math.random() * .07, .26 * k, 'sine', f, f * (1.5 + Math.random() * .8)); } hiss(t, .24, .14 * k, 'lowpass', 420, 900, 2); break; }
    case 'snakehiss': { const k = o.k || 1; hiss(t, .50, .34 * k, 'highpass', 3400, 5600, .8); hiss(t + .02, .44, .22 * k, 'bandpass', 5200, 3800, 3); for (let i = 0; i < 9; i++) hiss(t + .05 + i * .032, .018, .20 * k, 'bandpass', 2400, 1900, 5); break; }
    case 'slimeboing': { const k = o.k || 1; tone(t, .20, .55 * k, 'sine', 84, 360 * r); tone(t + .16, .16, .28 * k, 'sine', 360 * r, 190); tone(t + .28, .14, .16 * k, 'sine', 210, 330 * r); hiss(t, .14, .4 * k, 'lowpass', 900, 200, 1.6); break; }
    case 'bigsplat': { const k = o.k || 1; hiss(t, .05, .9, 'highpass', 1300, 3000, .6); hiss(t, .26 + .22 * k, 1.0 * Math.min(1.2, k), 'lowpass', 2900, 120, 1.2); tone(t, .24 + .16 * k, .9 * Math.min(1.1, k), 'sine', 170, 32); blips(t + .06, Math.round(4 + 7 * k), .16, .34 + .2 * k); break; }
    case 'gulp': { const k = o.k || 1; tone(t, .13, .7 * k, 'sine', 330 * r, 84); tone(t + .13, .12, .6 * k, 'sine', 84, 230 * r); hiss(t, .10, .4 * k, 'lowpass', 800, 200, 3); break; }
    case 'venomtick': tone(t, .06, .10, 'sine', 420 * r, 860); hiss(t, .08, .10, 'bandpass', 2600, 1300, 2); break;
    case 'winch': { const k = o.k || 1; for (let i = 0; i < 4; i++) { hiss(t + i * .042, .02, .32 * k, 'highpass', 2100, 3200, .6); tone(t + i * .042, .03, .10 * k, 'square', 330 * r, 300); } tone(t, .18, .06 * k, 'sawtooth', 130, 140); break; }
    case 'clawshut': clang(t, 520, .42, .7); clang(t + .02, 760, .28, .5); clang(t + .05, 1180, .16, .4); hiss(t, .06, 1, 'highpass', 1900, 3800, .5); tone(t, .24, .9, 'sine', 140, 44); break;
    case 'clamp': { const k = o.k || 1, f = (o.f || 420) * r; clang(t, f, .26 * k, .34); clang(t + .012, f * 1.5, .14 * k, .24); hiss(t, .045, .8 * k, 'highpass', 1700, 3600, .5); tone(t, .14, .6 * k, 'sine', 170, 60); hiss(t + .07, .14, .22 * k, 'bandpass', 4200, 2200, 1); break; }
    case 'stompbig': tone(t, .8, 1, 'sine', 100, 24); hiss(t, .10, 1, 'lowpass', 2600, 400); hiss(t, .9, .7, 'lowpass', 520, 60); clang(t, 210, .34, 1.1); clang(t + .02, 330, .20, .8); stone(t, 2, .9); rumble(t + .05, .9, .8); break;
    case 'powerup': [0, .09, .18].forEach((d, i) => { tone(t + d, .30, .14, 'square', 220 * (1 + i * .5), 224 * (1 + i * .5)); tone(t + d, .34, .16, 'triangle', 440 * (1 + i * .5), 444 * (1 + i * .5)); }); hiss(t, .5, .3, 'bandpass', 900, 4200, 1.4); break;
    case 'charge': tone(t, 1.0 * (o.k || 1), .16, 'sawtooth', 70, 720); tone(t, 1.0 * (o.k || 1), .20, 'sine', 140, 1440); hiss(t, 1.0 * (o.k || 1), .34, 'bandpass', 500, 5200, 1.6); break;
    case 'megabeam': tone(t, 1.5, .34, 'sawtooth', 96, 74); tone(t, 1.5, .22, 'square', 145, 110); tone(t, 1.4, .7, 'sine', 62, 40); hiss(t, .10, 1, 'highpass', 1500, 3200, .5); hiss(t, 1.5, .75, 'bandpass', 1700, 800, .5); hiss(t, 1.5, .5, 'lowpass', 420, 160); break;
    case 'boom': { const k = o.k || 1; hiss(t, .05, 1 * k, 'highpass', 1300, 2600, .5); hiss(t, .5 * k, 1 * k, 'lowpass', 1700, 90); tone(t, .45 * k, 1 * k, 'sine', 130 * r, 28); hiss(t + .05, .5 * k, .4 * k, 'bandpass', 700, 200, .6); break; }
    case 'launch': hiss(t, .30, .5, 'bandpass', 700 * r, 2700, .8); tone(t, .24, .14, 'sawtooth', 160 * r, 420); hiss(t, .04, .5, 'highpass', 1800, 3000, .5); break;
    case 'bell': for (const d of o.n === 3 ? [0, .28, .56] : [0]) clang(t + d, 640, .22, 1.3); break;
    case 'ko': tone(t, 1.3, .9, 'sine', 120, 20); hiss(t, 1.1, .5, 'lowpass', 2400, 80); stone(t, 2, 1.1); crumble(t + .1, 18, .3, .9); break;
    case 'pick': tone(t, .06, .12, 'triangle', 300 * r, 420); hiss(t, .03, .12, 'bandpass', 1800, 900, 1); break;
  }
}
function loop() {                                  // a slow industrial beat under the fight
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + .05;
  while (nextAt < ctx.currentTime + .2) {
    const s = beat % 32, t = nextAt, bass = [41.2, 41.2, 49, 36.7][Math.floor(beat / 32) % 4];
    if (s % 8 === 0 || s === 14 || s === 27) tone(t, .22, .9, 'sine', 130, 36, music);
    if (s % 8 === 4) { hiss(t, .16, .55, 'bandpass', 1900, 900, .8, music); tone(t, .1, .25, 'triangle', 240, 120, music); }
    if (s % 2 === 0) hiss(t, .035, .2, 'highpass', 8000, 8000, 1, music);
    if ([0, 3, 6, 10, 12, 16, 19, 22, 26, 28].includes(s)) tone(t, .17, .3, 'sawtooth', bass * (s === 28 ? 1.5 : 1), bass, music);
    if (s === 20) tone(t, .5, .06, 'triangle', 740, 735, music);
    nextAt += 60 / 104 / 4; beat++;
  }
}
