// Rooms for playing a friend over the internet. One makes a room and gets a code, the other types it in. PeerJS introduces the two
// browsers to each other; after that they talk directly. "talk" always arrives and carries the arrangements, "keys" is quick and carries the buttons.
import { ELEMENTS, STONES } from './data.js';
import { ARENAS } from './maps.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', ROOM = 'boulder-brawl-v1-', VERSION = new URL(import.meta.url).searchParams.get('v') || 'dev', SILENT = 12000, LOADING = 60000, FIRST = 30000, PART = 12000;
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), str = s => typeof s === 'string' && s.length < 40;
export const clean = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
/** Rooms can't open inside Claude, only on a website. */
export const here = !('claude' in window) && !/claude/i.test(location.hostname);
export const SITE = 'tburke1234.github.io/elemental';
// state: off, making (asking for a room), open (waiting for a friend), joining, lobby (both here, choosing), fight
export const N = { state: 'off', code: '', host: false, ping: 0, note: '', me: { id: 'earth', stone: 'slate', ready: false }, friend: null, map: '' };
let hooks = {}, peer, talk, keys, quiet = 0, loading = false, begun = -1e9, pings = [], beat, limit, count = 0, ups = {}, waiting = null, again = [false, false], parts = [], turn = 0;
export const init = h => { hooks = h; addEventListener('pagehide', () => leave()); };
const set = (state, note = '') => { N.state = state; N.note = note; hooks.changed(); };
const say = m => { try { if (talk?.open) talk.send(m); } catch { /* it will notice the silence */ } };
export const sayKeys = m => { try { if (keys?.open) keys.send(m); else if (talk?.open) talk.send(m); } catch { /* the next one brings it along */ } };

async function library() {
  if (window.Peer) return; await new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = yes; s.onerror = () => { s.remove(); no(new Error('no library')); }; document.head.append(s); });
}
function close() { clearInterval(beat); clearTimeout(limit); const p = peer; peer = talk = keys = null; try { p?.destroy(); } catch { /* already gone */ } waiting?.no(new Error('left')); waiting = null; ups = {}; parts = []; again = [false, false]; pings = []; loading = false; N.friend = null; N.me.ready = false; N.ping = 0; }
/** Out of the room. note: why, if it wasn't your own choice. */
export function leave(note = '') { if (N.state === 'off') return; turn++; const fight = N.state === 'fight'; if (!note) say({ t: 'bye' }); const p = peer; peer = null; if (p) setTimeout(() => { try { p.destroy(); } catch { /* already gone */ } }, note ? 0 : 250); close(); N.code = ''; set('off', note); if (fight || note) hooks.gone(note, fight); }
const TROUBLE = { 'browser-incompatible': 'This browser can\'t play online. Try Chrome, Safari or Firefox.', network: 'No connection to the room server. Check your internet and try again.', 'server-error': 'The room server doesn\'t answer. Try again in a minute.', 'socket-error': 'No connection to the room server. Check your internet and try again.', 'socket-closed': 'No connection to the room server. Check your internet and try again.', webrtc: 'The two devices could not connect. Try again, or try different Wi-Fi.' };
const trouble = e => TROUBLE[e?.type] || 'Something went wrong with the connection. Try again.';
const code = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');

export async function make(tries = 0) {
  const my = ++turn, live = () => my === turn; close(); N.host = true; N.code = ''; set('making'); try { await library(); } catch { if (live()) leave('The online part could not load. Check your internet and try again.'); return; } if (!live()) return;
  const c = code(), p = peer = new window.Peer(ROOM + c, window.PEER_OPTS || {});
  p.on('open', () => { if (live()) { N.code = c; set('open'); } });
  p.on('connection', q => { q.on('open', () => { if (!live() || talk && q.peer !== talk.peer) { try { q.send({ t: 'full' }); } catch { /* fine */ } setTimeout(() => q.close(), 500); return; } take(q, live); }); });
  p.on('disconnected', () => { if (live() && N.state === 'open') setTimeout(() => { if (live() && N.state === 'open' && !p.destroyed) p.reconnect(); }, 1500); });
  p.on('error', e => { if (!live()) return; if (e.type === 'unavailable-id' && tries < 4) { p.destroy(); make(tries + 1); } else if (N.state === 'making' || N.state === 'open' && e.type !== 'network') leave(trouble(e)); });
}
export async function join(c) {
  c = clean(c); const my = ++turn, live = () => my === turn; close(); N.host = false; N.code = c; if (c.length < 5) { N.state = 'joining'; return leave('A code has five letters.'); } set('joining'); try { await library(); } catch { if (live()) leave('The online part could not load. Check your internet and try again.'); return; } if (!live()) return;
  const p = peer = new window.Peer(window.PEER_OPTS || {}); limit = setTimeout(() => { if (live() && N.state === 'joining') leave('Found no way to that room. Try again, or try different Wi-Fi.'); }, 20000);
  p.on('open', () => { if (!live()) return; for (const [label, reliable] of [['talk', true], ['keys', false]]) { const q = p.connect(ROOM + c, { label, reliable, serialization: 'json' }); q.on('open', () => { if (live()) take(q, live); }); } });
  p.on('error', e => { if (live() && N.state === 'joining') leave(e.type === 'peer-unavailable' ? `There is no room with the code ${c}. Check the letters, or ask for a new code.` : trouble(e)); });
}
/** One of the two lines to the other player is open. */
function take(q, live) {
  q.on('data', m => { if (live() && m && typeof m === 'object') { quiet = 0; hear(m); } });
  if (q.label === 'keys') { keys = q; return; } talk = q; quiet = 0; clearTimeout(limit);
  q.on('close', () => { if (live() && talk === q) leave('Your friend left.'); }); q.on('error', () => {});
  say({ t: 'hello', v: VERSION, id: N.me.id, stone: N.me.stone, map: N.host ? N.map : '' });
  // a page can freeze for seconds while a fight loads. So a beat never counts for more than a second or so, and loading gets more time, as do the first seconds of the fight, when a slow device draws everything for the first time
  let was = performance.now(); clearInterval(beat); beat = setInterval(() => { const t = performance.now(); say({ t: 'ping', at: t }); quiet += Math.min(1200, t - was); was = t; if (quiet > (loading ? LOADING : t - begun < FIRST ? FIRST : SILENT)) leave('Your friend lost the connection.'); }, 1000);
}
function hear(m) {
  if (m.k !== undefined && m.b) return hooks.keys(m);
  switch (m.t) {
    case 'hello': if (m.v !== VERSION) { say({ t: 'version' }); return leave('You two have different versions of the game. Both reload the page, then try again.'); } if (!own(ELEMENTS, m.id) || !own(STONES, m.stone)) return; N.friend = { id: m.id, stone: m.stone, ready: false }; if (!N.host && ARENAS.includes(m.map)) N.map = m.map; hooks.met(); set('lobby'); break;
    case 'version': leave('You two have different versions of the game. Both reload the page, then try again.'); break;
    case 'full': leave('That room is full. Two players are in it already.'); break;
    case 'bye': leave('Your friend left.'); break;
    case 'look': if (N.friend && own(ELEMENTS, m.id) && own(STONES, m.stone)) { N.friend = { id: m.id, stone: m.stone, ready: !!m.ready }; if (N.state === 'lobby') { hooks.changed(); begin(); } } break;
    case 'map': if (!N.host && ARENAS.includes(m.map)) { N.map = m.map; if (N.state === 'lobby') hooks.changed(); } break;
    case 'ping': if (Number.isFinite(m.at)) say({ t: 'pong', at: m.at }); break;
    case 'pong': { const ms = performance.now() - m.at; if (ms >= 0 && ms < 9000) { pings.push(ms); if (pings.length > 8) pings.shift(); N.ping = [...pings].sort((a, b) => a - b)[pings.length >> 1]; if (N.state === 'lobby') hooks.pinged(); } break; }
    case 'go': if (!N.host && N.friend && str(m.key) && ARENAS.includes(m.map) && Array.isArray(m.players) && m.players.length === 2 && m.players.every(p => p && own(ELEMENTS, p.id) && own(STONES, p.stone))) { again = [false, false]; loading = true; N.state = 'fight'; hooks.start({ key: m.key, map: m.map, players: m.players.map(p => ({ id: p.id, stone: p.stone })), mine: 1 }); } break;
    case 'up': if (str(m.key)) { ups[m.key] = true; if (waiting?.key === m.key) { waiting.yes(); waiting = null; } } break;
    case 'again': if (N.state === 'fight') { again[1] = true; hooks.again(); rematch(); } break;
    case 'lobby': if (N.state === 'fight') back(); break;
    case 'help': if (N.host) hooks.help(); break;
    case 'world': if (!N.host && str(m.key) && Number.isInteger(m.of) && m.of > 0 && m.of < 20 && Number.isInteger(m.i) && typeof m.s === 'string' && m.s.length <= PART) { if (m.i === 0) parts = []; parts.push(m.s); if (m.i === m.of - 1 && parts.length === m.of) { try { hooks.world(m.key, m.n, JSON.parse(parts.join(''))); } catch { /* the next check asks again */ } parts = []; } } break;
  }
}
/** What you play as. Changing it means you are not ready any more. */
export function look(id, stone, ready = false) { N.me = { id, stone, ready }; if (N.state === 'lobby') { say({ t: 'look', id, stone, ready }); begin(); } }
export function pick(map) { N.map = map; if (N.host && N.state === 'lobby') say({ t: 'map', map }); }
/** Whoever made the room starts the fight, once both are ready. */
function begin() { if (N.host && N.state === 'lobby' && N.me.ready && N.friend?.ready) go(); }
function go() {
  const list = Object.keys(STONES), a = { id: N.me.id, stone: N.me.stone }, b = { id: N.friend.id, stone: N.friend.stone }; if (a.id === b.id && a.stone === b.stone) b.stone = list[(list.indexOf(b.stone) + 3) % list.length];       // never two that look the same
  const m = { key: 'm' + ++count, map: N.map, players: [a, b] }; again = [false, false]; loading = true; N.state = 'fight'; say({ t: 'go', ...m }); hooks.start({ ...m, mine: 0 });
}
/** Says that this side has loaded, and waits for the other one. */
export async function loaded(key) { say({ t: 'up', key }); if (!ups[key]) await new Promise((yes, no) => { waiting = { key, yes, no }; }); loading = false; begun = performance.now(); }
export function wantAgain() { again[0] = true; say({ t: 'again' }); rematch(); }
export const theyWantAgain = () => again[1];
function rematch() { if (N.host && again[0] && again[1]) go(); }
export function toLobby() { say({ t: 'lobby' }); back(); }
function back() { N.me.ready = false; if (N.friend) N.friend.ready = false; again = [false, false]; loading = false; waiting?.no(new Error('left')); waiting = null; N.state = 'lobby'; hooks.lobby(); set('lobby'); }
export const askHelp = () => say({ t: 'help' });
export function sendWorld(key, n, w) { const s = JSON.stringify({ ...w, events: [] }), of = Math.ceil(s.length / PART); for (let i = 0; i < of; i++) say({ t: 'world', key, n, i, of, s: s.slice(i * PART, (i + 1) * PART) }); }
