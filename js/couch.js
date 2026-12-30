// Two people on one screen, like on a TV: who holds which controller. Whoever presses first is player 1, the next one is player 2.
// They keep their places when a controller falls asleep or runs empty for a moment.
import { down, lean, pads } from './controls.js';
/** Per player: { index, id, gone }, or null while nobody sits there. */
export const seats = [null, null];
export const seatOf = g => seats.findIndex(s => s && !s.gone && s.index === g.index);
/** Gives a controller a place. A lost one gets its own place back. Says which, or -1 if it has one already or both are taken. */
export function sit(g) {
  if (seatOf(g) >= 0) return -1; const id = g.id || '', lost = seats.findIndex(s => s?.gone && s.id === id), free = seats.findIndex(s => !s || s.gone), k = lost >= 0 ? lost : free;
  if (k >= 0) seats[k] = { index: g.index, id, gone: false }; return k;
}
export const stand = k => { seats[k] = null; };
export const clear = () => { seats[0] = seats[1] = null; };
/** Do two controllers play here? Also while one of them is lost. */
export const duo = () => !!seats[0] && !!seats[1];
export const here = () => duo() && !seats[0].gone && !seats[1].gone;
export const padOf = k => { const s = seats[k]; return s && !s.gone ? pads().find(g => g.index === s.index) || null : null; };
export const pressing = g => g.buttons.some((b, n) => down(g, n));
/** Looks who is still there. Says what changed: { lost: player } or { back: player }. A lost one is back as soon as a button goes down on it. */
export function check() {
  const all = pads(); for (const [k, s] of seats.entries()) if (s && !s.gone && !all.some(g => g.index === s.index)) { s.gone = true; return { lost: k }; }
  if (seats.some(s => s?.gone)) for (const g of all) if (seatOf(g) < 0 && pressing(g)) { const back = sit(g); if (back >= 0) return { back }; }
  return null;
}
/** What each controller does in a menu where both choose at the same time: 'a' 'b' 'x' 'y' 'start' 'other', and 'l' 'r' 'u' 'd', which repeat while held. */
export function makeHands() {
  const H = new Map(); return {
    /** ignore: buttons that are down right now don't count until they are let go. */
    reset(ignore) { H.clear(); if (ignore) for (const g of pads()) H.set(g.index, { b: button(g), d: way(g), at: Infinity }); },
    tick(t, tell) {
      for (const g of pads()) {
        let h = H.get(g.index); if (!h) H.set(g.index, h = { b: '', d: '', at: 0 }); const b = button(g), d = way(g);
        if (b !== h.b) { h.b = b; if (b) tell(g, b); } if (d !== h.d) { h.d = d; h.at = t + 360; if (d) tell(g, d); } else if (d && t > h.at) { h.at = t + 125; tell(g, d); }
      }
    },
  };
}
const NAMES = ['a', 'b', 'x', 'y'], button = g => { for (let n = 0; n < g.buttons.length; n++) if ((n < 12 || n > 15) && down(g, n)) return NAMES[n] || (n === 9 ? 'start' : 'other'); return ''; };
const way = g => { const [x, y] = lean(g); return down(g, 14) || x < 0 ? 'l' : down(g, 15) || x > 0 ? 'r' : down(g, 12) || y < 0 ? 'u' : down(g, 13) || y > 0 ? 'd' : ''; };
