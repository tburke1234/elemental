// What every button does, on the keyboard, the mouse and a controller. Everybody can change it in the settings; store.js remembers it.
/** What a player can do, in the order the settings show it. */
export const ACTIONS = { left: 'Move left', right: 'Move right', jump: 'Jump', dash: 'Dash', punch: 'Punch', block: 'Block', a1: 'Power 1', a2: 'Power 2', a3: 'Power 3', a4: 'Power 4', ult: 'Ultimate', pause: 'Pause' };
/** p1 and p2: key codes, and Mouse0 to Mouse4. pad: button numbers of the standard controller. */
export const NORMAL = {
  p1: { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW', 'Space'], dash: ['KeyQ'], punch: ['Mouse0'], block: ['Mouse2', 'KeyS'], a1: ['Digit1'], a2: ['Digit2'], a3: ['Digit3'], a4: ['Digit4'], ult: ['KeyE'] },
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], dash: ['ArrowDown'], punch: ['KeyK'], block: ['KeyJ'], a1: ['KeyU'], a2: ['KeyI'], a3: ['KeyO'], a4: ['KeyP'], ult: ['Enter'] },
  pad: { left: [14], right: [15], jump: [0, 12], dash: [1], punch: [2], block: [6], a1: [3], a2: [4], a3: [5], a4: [7], ult: [11, 10, 13], pause: [9] },
};
const copy = t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, [...v]])), good = (col, v) => col === 'pad' ? Number.isInteger(v) && v >= 0 && v < 32 : typeof v === 'string' && /^(Mouse[0-4]|[A-Z][A-Za-z0-9]{1,20})$/.test(v) && !banned(v);
/** Keys that belong to the browser. */
export const banned = code => /^(Escape|Tab|Control|Meta|Alt|OS|F\d|CapsLock|ContextMenu|Unidentified)/.test(code);
export const normal = () => ({ p1: copy(NORMAL.p1), p2: copy(NORMAL.p2), pad: copy(NORMAL.pad) });
/** What was saved, without anything that makes no sense. */
export function clean(o) {
  const out = normal(); for (const col of ['p1', 'p2', 'pad']) for (const a in out[col]) { const v = o?.[col]?.[a]; if (Array.isArray(v) && v.length && v.length < 4 && v.every(x => good(col, x))) out[col][a] = [...new Set(v)]; }
  return out;
}
/** Gives an action another button. Whatever had that button before gets the old one, so nothing is ever left without. */
export function bind(T, col, action, what) {
  const old = T[col][action]; if (!old || !good(col, what)) return false; if (old.length === 1 && old[0] === what) return true;
  const free = old.filter(v => v !== what); for (const c of col === 'pad' ? ['pad'] : ['p1', 'p2']) for (const a in T[c]) if ((c !== col || a !== action) && T[c][a].includes(what)) { const rest = T[c][a].filter(v => v !== what); T[c][a] = rest.length ? rest : free.length ? free.splice(0, 1) : [...NORMAL[c][a]]; }
  T[col][action] = [what]; return true;
}
export const reset = (T, col) => { T[col] = copy(NORMAL[col]); };

const SIGNS = { Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '\\' }, WORDS = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Side button', Mouse4: 'Other side button', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift' }, SHORT = { Mouse0: 'L-click', Mouse1: 'M-click', Mouse2: 'R-click', Mouse3: 'Side', Mouse4: 'Side', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Shift' };
/** What a key is called. short: for the little labels on the screen. */
export const keyName = (code, short) => (short ? SHORT : WORDS)[code] || SIGNS[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2');
/** Which family a controller is from. The numbers are the same for all of them, but what is printed on the buttons isn't. */
export const family = id => /dualshock|dualsense|054c|playstation|ps[345]\b/i.test(id || '') ? 'ps' : /057e|nintendo|switch|joy-?con|\bpro controller/i.test(id || '') ? 'switch' : 'xbox';
const D = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], PADS = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick in', 'Right stick in', ...D, 'Xbox'], ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'Left stick in', 'Right stick in', ...D, 'PS', 'Touchpad'], switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'Left stick in', 'Right stick in', ...D, 'Home'] }, TINY = { Cross: '✕', Circle: '○', Square: '□', Triangle: '△', 'Left stick in': 'L3', 'Right stick in': 'R3', 'D-pad up': '↑', 'D-pad down': '↓', 'D-pad left': '←', 'D-pad right': '→' };
export const padName = (n, id, short) => { const w = PADS[family(id)][n] || 'Button ' + (n + 1); return short && TINY[w] || w; };
export const FAMILY = { xbox: 'Controller', ps: 'PlayStation controller', switch: 'Nintendo controller' };

/** Every controller that is switched on. Some pages aren't allowed to ask. */
export function pads() { try { return [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected !== false && g.buttons?.length); } catch { return []; } }
export const down = (g, n) => { const b = g.buttons[n]; return !!b && (b.pressed || b.value > .35); };
export const lean = g => { const x = g.axes[0] || 0, y = g.axes[1] || 0; return [x < -.4 ? -1 : x > .4 ? 1 : 0, y < -.6 ? -1 : y > .6 ? 1 : 0]; };
/** The right stick throws the powers: up 1, right 2, down 3, left 4. Pushing the left one straight down blocks. iPads can switch L and R off while a page fills the screen, and with this nobody needs them. */
export const STICK = ['a1', 'a2', 'a3', 'a4'];
function extra(g, o) {
  const x = g.axes[0] || 0, y = g.axes[1] || 0, a = g.axes[2] || 0, b = g.axes[3] || 0; if (y > .72 && Math.abs(x) < .45) o.block = true;
  if (Math.hypot(a, b) > .62 && !down(g, 10) && !down(g, 11)) o[STICK[Math.abs(b) >= Math.abs(a) ? b < 0 ? 0 : 2 : a > 0 ? 1 : 3]] = true;
}
/** What a controller is asking for right now. */
export function readPad(g, table, o = {}) { const [x] = lean(g); extra(g, o); if (x < 0) o.left = true; if (x > 0) o.right = true; for (const a in table) if (a !== 'pause' && table[a].some(n => down(g, n))) o[a] = true; return o; }
