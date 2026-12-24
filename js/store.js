// What the game remembers in this browser: your last choices, wins and the best gauntlet run.
import { ELEMENTS, STONES } from './data.js';
import { LEVELS } from './bot.js';
import { MAPS } from './maps.js';
const KEY = 'boulderbrawl', fresh = () => ({ v: 1, wins: 0, best: 0, me: 'slate', two: 'clay', foe: 'clay', meEl: 'earth', twoEl: 'water', foeEl: 'water', level: 'easy', map: 'shrine', duel: 'keys' });
export const S = fresh();
try {
  const o = JSON.parse(localStorage.getItem(KEY)) || {}, own = (list, k) => Object.prototype.hasOwnProperty.call(list, k);
  for (const k of ['me', 'two', 'foe']) if (own(STONES, o[k])) S[k] = o[k]; for (const k of ['meEl', 'twoEl', 'foeEl']) if (own(ELEMENTS, o[k])) S[k] = o[k]; if (own(LEVELS, o.level)) S.level = o.level; if (own(MAPS, o.map)) S.map = o.map; if (o.duel === 'net') S.duel = 'net'; for (const k of ['wins', 'best']) if (Number.isFinite(o[k])) S[k] = o[k];
} catch { /* storage blocked: start fresh */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* fine */ } }
