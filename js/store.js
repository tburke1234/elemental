// What the game remembers in this browser: your last choices, wins, win tokens, the elements you mixed and the best gauntlet run.
import { ELEMENTS, STONES } from './data.js';
import { LEVELS } from './bot.js';
import { ARENAS } from './maps.js';
const KEY = 'boulderbrawl', fresh = () => ({ v: 1, wins: 0, spent: 0, got: [], best: 0, me: 'slate', two: 'clay', foe: 'clay', meEl: 'earth', twoEl: 'water', foeEl: 'water', level: 'easy', map: 'shrine' });
export const S = fresh();
try {
  const o = JSON.parse(localStorage.getItem(KEY)) || {}, own = (list, k) => Object.prototype.hasOwnProperty.call(list, k);
  for (const k of ['wins', 'spent', 'best']) if (Number.isFinite(o[k]) && o[k] >= 0) S[k] = Math.floor(o[k]); if (Array.isArray(o.got)) S.got = Object.keys(ELEMENTS).filter(k => ELEMENTS[k].mix && o.got.includes(k)); const open = k => own(ELEMENTS, k) && (!ELEMENTS[k].mix || S.got.includes(k));
  for (const k of ['me', 'two', 'foe']) if (own(STONES, o[k])) S[k] = o[k]; for (const k of ['meEl', 'twoEl', 'foeEl']) if (open(o[k])) S[k] = o[k]; if (own(LEVELS, o.level) || o.level === 'run') S.level = o.level; if (ARENAS.includes(o.map)) S.map = o.map;
} catch { /* storage blocked: start fresh */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* fine */ } }
/** Every three wins are a win token, and a token pays for one mix. */
export const PRICE = 3, tokens = () => Math.max(0, Math.floor(S.wins / PRICE) - S.spent), toward = () => S.wins % PRICE;
/** Can you play this element? The mixed ones have to be made in the lab first. */
export const has = k => !ELEMENTS[k].mix || S.got.includes(k);
/** What two elements make together, if anything. */
export const mixOf = (a, b) => Object.keys(ELEMENTS).find(k => a !== b && ELEMENTS[k].mix?.includes(a) && ELEMENTS[k].mix.includes(b)) || null;
export function mixed(k) { S.spent++; S.got.push(k); save(); }
