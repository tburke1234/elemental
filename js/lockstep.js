// One round, fought on two computers. Both run the same rules and only tell each other which buttons are down, step by step.
// A step is played once the buttons of both sides for it are known. Yours count a few steps later, so they have time to get there.
import { step } from './sim.js';
export const NAMES = ['left', 'right', 'block', 'punch', 'jump', 'dash', 'ult', 'a1', 'a2', 'a3', 'a4'], ALL = (1 << NAMES.length) - 1;
export const pack = o => NAMES.reduce((n, k, i) => (o[k] ? n | 1 << i : n), 0), unpack = n => { const o = {}; NAMES.forEach((k, i) => { if (n >> i & 1) o[k] = true; }); return o; };
/** How many steps later your buttons count, for the time a message takes there and back (ms). */
export const delayFor = ping => Math.min(10, Math.max(2, Math.ceil(ping / 2 / 16.67) + 1));
/** A fingerprint of the world: the same on both sides, or something went wrong. */
export function digest(w) { const s = JSON.stringify({ ...w, events: 0 }); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
const EVERY = 60, KEEP = 40, int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;

export class Duel {
  /** key: names the round. me: 0 for whoever made the room. help: asks for the other side's world. */
  constructor({ key, me, delay = 3, help = () => {} }) { Object.assign(this, { key, me, delay, help, n: 0, mine: Array(delay).fill(0), theirs: [], acked: 0, held: 0, lead: 0, ahead: 0, waits: 0, heardWaits: 0, grown: 0, waiting: 0, marks: new Map(), checked: 0, fixing: 0, fixed: 0, next: null }); }
  /** The buttons that are down now. They are kept until a step takes them. */
  press(bits) { this.held |= bits; while (this.mine.length <= this.n + this.delay) { this.mine.push(this.held); this.held = 0; } }
  get ready() { return this.theirs.length > this.n && this.mine.length > this.n; }
  /** Call this for every picture. stuck: a step was due, but the other side's buttons are not here yet. ms: since the last picture. */
  wait(stuck, ms) { if (!stuck) { this.waiting = 0; return; } const was = this.waiting; this.waiting += ms; if (was < 34 && this.waiting >= 34) this.waits++; }
  at(n) { const a = unpack(this.mine[n]), b = unpack(this.theirs[n]); return this.me ? [b, a] : [a, b]; }
  /** Plays one step in w. Returns its events, and w itself: another one if the two sides had drifted apart. */
  step(w) {
    let ev = [...step(w, this.at(this.n++))];
    if (this.next && this.n >= this.next.n) { w = this.adopt(this.next); this.next = null; ev = []; }
    if (this.n % EVERY === 0) { this.marks.set(this.n, digest(w)); if (this.marks.size > KEEP) this.marks.delete(this.marks.keys().next().value); this.compare(); }
    return [w, ev];
  }
  /** What to tell the other side. Everything they have not confirmed goes along each time, so a lost message does no harm. */
  packet() { const last = this.me ? 0 : Math.floor(this.n / EVERY) * EVERY; return { k: this.key, f: this.acked, b: this.mine.slice(this.acked, this.acked + 90), a: this.theirs.length, s: this.theirs.length - this.n, w: this.waits, ...(last && { d: [last, this.marks.get(last)] }) }; }
  hear(m) {
    if (!m || m.k !== this.key || !int(m.a, 0, this.mine.length) || !int(m.f, 0, 1e5) || !Array.isArray(m.b) || m.b.length > 90 || !m.b.every(n => int(n, 0, ALL))) return;
    this.acked = Math.max(this.acked, m.a); if (m.f <= this.theirs.length) this.theirs.push(...m.b.slice(this.theirs.length - m.f));
    if (int(m.s, -200, 200)) { this.ahead += (m.s - this.ahead) * .1; this.lead += (this.theirs.length - this.n - this.lead) * .1; }
    if (int(m.w, 0, 1e5)) { if (m.w > this.heardWaits + 1 && this.n > this.grown + 90 && this.delay < 12) { this.delay++; this.grown = this.n; this.heardWaits = m.w; } else if (m.w > this.heardWaits + 1 && this.delay >= 12) this.heardWaits = m.w; }     // they had to wait for my buttons twice: send them earlier from now on
    if (this.me && Array.isArray(m.d) && int(m.d[0], 1, 1e5)) { this.told = m.d; this.compare(); }
  }
  compare() { const d = this.told; if (!d || d[0] <= this.checked || !this.marks.has(d[0])) return; this.checked = d[0]; if (this.marks.get(d[0]) !== d[1] && this.n > this.fixing) { this.fixing = this.n + 120; this.help(); } }
  /** The world of whoever made the room, as it was after step n: from there my side plays the known buttons again. */
  offer(n, world) { const q = { n, world }; if (!int(n, 1, 1e5) || n > this.theirs.length + 200) return null; if (n > this.n) { this.next = q; return null; } return this.adopt(q); }
  adopt({ n, world }) { let w = world; for (let i = n; i < this.n; i++) { step(w, this.at(i)); if ((i + 1) % EVERY === 0) this.marks.set(i + 1, digest(w)); } this.checked = Math.max(this.checked, n); this.fixed++; return w; }
  /** How fast to play: whoever is a little ahead slows down, whoever is behind catches up. */
  get pace() { return 1 + Math.max(-.08, Math.min(.08, (this.lead - this.ahead) * .02)); }
}
