// Every menu screen. They are HTML over the storm that realm.js draws; the title and the four stones of the main menu are drawn there too, and their buttons lie on top.
// rocks.js turns all the other buttons into stone. data-el says which element glows in one.
// The way through: Play, arena, element (with a CPU or another player beside you), fight.
import { ABILITIES, ELEMENTS, STONES, ULTS, fullCombo } from './data.js';
import { S, save } from './store.js';
import { LEVELS } from './bot.js';
import { ARENAS, MAPS } from './maps.js';
import { STONE } from './golem.js';
import * as net from './net.js';
import { dress } from './rocks.js';

const $ = id => document.getElementById(id);
const I = {
  boulder: 'M7 4 14 3l6 5 1 7-5 6-8 0-5-5 0-7zM7 4l4 6 9-2M11 10l-2 6-6 0M11 10l5 5 5 0M16 15l0 6', spikes: 'M2 21h20M3 21l2-5 2 5M8 21l3-10 3 10M15 21 18 3l3 18M10 16l2-1M17 11l2-1',
  grab: 'M6 11V7.500a1.500 1.500 0 0 1 3 0V11M9 9V5.500a1.500 1.500 0 0 1 3 0V10M12 9V6a1.500 1.500 0 0 1 3 0v5M15 10a1.500 1.500 0 0 1 3 0v4c0 4-2 7-6 7-3 0-4.500-1.500-6-4l-2.500-4a1.500 1.500 0 0 1 2.500-1.500L7 14M20 4l1.500-1.500M21 7h2', mountain: 'M2 21 11 4l4 7 2-3 5 13zM8 10l2 2 2-2 2 1M4 21c2-1 14-1 16 0',
  beam: 'M2 9h9M2 12h11M2 15h9M13 6l8 6-8 6 2-6zM5 5l3 1M5 19l3-1', bubble: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 9c.8-1.600 2-2.500 3.500-2.800M20 3.500a1.500 1.500 0 1 1 0 .01M12 10v5M10 12h4', whip: 'M3 20 7 16M6 17c4-1 3-7 7-8s3 5 6 4 3-6 0-8-6 0-5 2M3 21l1.500-3 1.500 1.500z',
  shark: 'M2 19c2 0 2 1.500 4 1.500S8 19 10 19s2 1.500 4 1.500S16 19 18 19s2 1.500 4 1.500M5 15.500C7 8 12 3.500 19 3c-3 3.500-3.500 8-2 12.500M9 15.500c1-3 2.800-5.500 5.500-7.500', whirlpool: 'M3 5c5-2 13-2 18 0-4 2-14 2-18 0zM6 9.500c3 1 9 1 12 0M8 13.500c2 1 6 1 8 0M9.500 17.500c1.500.7 3.500.7 5 0M12 21v-1',
  fireball: 'M8.500 10.500a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM8.500 13.500a2 2 0 0 0-2 2M10 7.500L14.500 3M13 10.500L21 2.500M16.500 14L21 9.500', flames: 'M2 10h4.500v4H2zM9 12h3.500M9 9.500c2.500-.3 3-3 5.500-3.500 2-.4 3 1 5 .2 1-.4 1.700-1 2-1.700M9 14.500c2.500.3 3 3 5.500 3.500 2 .4 3-1 5-.2 1 .4 1.700 1 2 1.700M15 12c1.300-1.200 2.300-.8 3.500 0s2.200.8 3.500 0',
  blaze: 'M14 6c3 0 7 2.500 7 6s-4 6-7 6c-4.500 0-6-3-12-2.500C5 14.500 6 13.500 8 13c-2.500-.6-4-.4-6-.2C4.500 11 7 10.500 9 10.500 7 9 5 8.700 3 9 6.500 6 10 6 14 6zM15.500 9.500c1.500.3 2.500 1.300 2.500 2.500s-1 2.200-2.500 2.500', sun: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M19.400 4.600l-2 2M6.600 17.400l-2 2', dragon: 'M22 12.500l-3.500 2-4-.5M22 12.500c-1-3-3.500-5-7-5.500L12 3l-.5 4C7 7.500 4 10 2 14l4-1.500L5 17l4-2.500L9.500 19c2-3.500 4-5 9-4.500M14.500 14l3.500 3.500h-5M15 10.200h.01',
  blade: 'M8 2.500c9 2 13 12 6 19 1.500-7-.5-14-6-19zM2 8h4M1.500 12h6M2 16h5', gust: 'M2 8h11c4 0 4-5 .8-5-1.800 0-2.600 1.200-2.400 2.500M2 12h16c4.500 0 4.500 6 .8 6-1.800 0-2.800-1.200-2.500-2.700M2 16h8c3.500 0 3.500 5 .6 5-1.500 0-2.200-1-2-2.100', blink: 'M15 3.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM15 9.500l-2.500 5 3.500 2.500V21M12.500 14.500L10 20M14.500 10.500L19 13M2 8h6M3.500 12h5M2 16h4', tornado: 'M3 4h18M5 8h13M8 12h9M9.500 16h5M11 20h3', skybreaker: 'M12 3v15M7 13.500l5 5 5-5M3 21.500h18M3 3.500l6 6M21 3.500l-6 6',
  close: 'M6 6l12 12M18 6L6 18', cpu: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', player: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7', swap: 'M4 8h14l-4-4M20 16H6l4 4',
  dash: 'M9 6l6 6-6 6M15 6l6 6-6 6M2 9h5M2 12h7M2 15h5', quake: 'M2 17c2 0 3 4 10 4s8-4 10-4M3 14 2 5l4 8M21 14l1-9-4 8M8 15 7 9l3 6M16 15l1-6-3 6M12 2v8M9 7l3 3 3-3', guard: 'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5z', back: 'M15 5l-7 7 7 7',
};
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
export const face = (stone, el = 'earth') => `assets/faces/${el === 'earth' ? '' : el + '-'}${stone}.webp`;
const secs = id => (ABILITIES[id].cd / 60).toString() + ' s recharge';
let api, at = 'home', trail = [], foe = '', edit = 0, spots = [];
// foe: who stands in the second slot: nobody (''), 'cpu', 'keys' (same keyboard) or 'net' (over the internet). edit: whose element the tiles choose
export let joinRoom;

// ---------- pieces ----------
const seg = (act, list, cur, cls = '') => `<div class="seg ${cls}">${list.map(([k, t, el]) => `<button data-act="${act}" data-id="${k}" ${el ? `data-el="${el}"` : ''} aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;
const head = (t, more = '') => `<header class="bar"><button class="back" data-act="back">${icon('back')}Back</button><h2><span class="sign"><b class="cv">${t}</b></span></h2>${more}</header>`;
const stats = E => `<div class="stats">${[['Health', E.hp / 2300, E.hp.toLocaleString('en-US')], ['Speed', E.speed / 1.5, E.speed + 'x'], ['Punch', E.punch / 45, E.punch], ['Full combo', fullCombo(E) / 400, fullCombo(E)]].map(([k, v, t]) => `<div><span>${k}</span><em><i style="width:${v * 100}%"></i></em><b>${t}</b></div>`).join('')}</div>`;
const hue = el => ELEMENTS[el].colors.spark, EL = ['fire', 'water', 'earth', 'air'];
const stones = (act, cur) => `<div class="stones" role="group" aria-label="Color of the stone">${Object.keys(STONES).map(k => `<button data-act="${act}" data-id="${k}" aria-pressed="${k === cur}" aria-label="${STONES[k]}" title="${STONES[k]}" data-tone="#${STONE[k][0].toString(16).padStart(6, '0')}"></button>`).join('')}</div>`;
const small = E => `<ul class="four">${E.abilities.map(a => `<li title="${ABILITIES[a].name}">${icon(a)}</li>`).join('')}</ul>`;
const { N } = net, ms = () => N.ping ? Math.max(1, Math.round(N.ping)) + ' ms' : '', far = () => foe === 'net' && N.state === 'lobby';
const shareWord = () => api.touch() && navigator.share ? 'Send the link' : 'Copy the link';

// ---------- the second slot ----------
/** The first rival of a gauntlet, the same one main.js will send. */
const rival = () => { const list = Object.keys(STONES), els = Object.keys(ELEMENTS); return { id: els[(els.indexOf(S.meEl) + 1) % els.length], stone: list[(list.indexOf(S.me) + 1) % 5] }; };
const other = () => foe === 'cpu' ? S.level === 'run' ? rival() : { id: S.foeEl, stone: S.foe } : foe === 'keys' ? { id: S.twoEl, stone: S.two } : far() && N.friend ? { id: N.friend.id, stone: N.friend.stone } : null;
const drop = t => `<button class="x" data-act="empty" aria-label="${t}" title="${t}">${icon('close')}</button>`;
const card = (i, who, el, inside, more = '') => `<section class="slot s${i} ${edit === i && !(i && foe === 'net') ? 'edit' : ''}" data-el="${el || 'earth'}" style="--g:${el ? hue(el) : '#aab0bd'}"><div class="who"><span>${who}</span>${more}</div>${el ? `<h3 class="el"><span class="cv">${ELEMENTS[el].name}</span></h3>` : ''}${inside}</section>`;
function second() {
  if (foe === 'cpu') { const run = S.level === 'run'; return card(1, 'CPU', run ? null : S.foeEl, `${run ? `<h3>Gauntlet</h3><p>One life. A new rival and a new arena every fight.${S.best ? ` Your best is ${S.best}.` : ''}</p>` : stones('foe', S.foe)}${seg('level', [...Object.entries(LEVELS).map(([k, l]) => [k, l.label]), ['run', 'Gauntlet']], S.level, 'lvl')}`, drop('Remove the CPU')); }
  if (foe === 'keys') return card(1, 'Player 2', S.twoEl, `${stones('two', S.two)}<p>Same keyboard: arrows to move, K to punch, J to block.</p>`, drop('Remove player 2'));
  if (foe !== 'net') return `<section class="slot s1 none"><button class="add" data-act="cpu" data-el="fire">${icon('cpu')}<b class="cv">Add CPU</b><small>Fight the computer</small></button><button class="add" data-act="player" data-el="water">${icon('player')}<b class="cv">Add player</b><small>${net.here ? 'You get a code to send' : 'Same keyboard or online'}</small></button></section>`;
  const here = api.touch() ? '' : '<button data-act="keys">Same keyboard</button>';
  if (!net.here) return card(1, 'Player 2', null, `<h3>Online play is on the website</h3><p>Rooms can't open inside Claude. Open this on both devices: <b class="site">${net.SITE}</b></p>${here ? `<div class="gos">${here}</div>` : ''}`, drop('Close'));
  if (N.state === 'making' || N.state === 'joining') return card(1, 'Player 2', null, '<h3>Making your room…</h3><p>This takes a few seconds.</p>', drop('Cancel'));
  if (N.state === 'open') return card(1, 'Player 2', null, `<p>Send them this code:</p><p class="code" id="roomcode">${N.code}</p><div class="gos"><button class="hot" data-act="copy">${shareWord()}</button>${here}</div>`, drop('Close the room'));
  if (far()) return card(1, 'Friend', N.friend?.id || 'earth', `<p>${N.friend?.ready ? 'Ready! They are waiting for you.' : 'They are choosing.'}</p>`, drop('Leave the room'));
  return card(1, 'Player 2', null, `<h3>No connection</h3><p class="bad" role="alert">${N.note || 'The room closed.'}</p><div class="gos"><button class="hot" data-act="player">New code</button>${here}</div>`, drop('Close'));
}
const token = (i, el) => { const o = other(), on = i ? o && !(foe === 'cpu' && S.level === 'run') && o.id === el : S.meEl === el; return on ? `<i class="tok t${i}">${i ? foe === 'cpu' ? 'CPU' : foe === 'keys' ? 'P2' : 'Friend' : foe === 'keys' ? 'P1' : 'You'}</i>` : ''; };
export const pinged = () => { const e = $('ping'); if (e) e.textContent = ms(); };

// ---------- the screens ----------
const SHARDS = { play: ['go', 'maps', 'Play'], multi: ['go', 'multi', 'Multiplayer'], settings: ['go', 'settings', 'Settings'], lab: ['soon', '', 'Mixing Lab, coming soon'] };
const pane = (k, i, inside, tag = 'button', more = '') => `<${tag} class="pane p${i}" data-i="${i}" ${more} style="--i:${i}">${inside}</${tag}>`;
const art = (...list) => `<div class="art">${list.map(([st, el]) => `<img src="${face(st, el)}" alt="">`).join('')}</div>`;
const MAPEL = { shrine: 'fire', roof: 'water', temple: 'air' };
const SCREENS = {
  home: () => { const top = innerHeight < 480 ? 72 : innerWidth < innerHeight ? Math.max(132, innerHeight * .215) : Math.max(92, innerHeight * .185), P = api.buttons(top); return `<h1 class="title">Boulder Brawl</h1><nav aria-label="Main menu">${P.map(b => { const [act, id, t] = SHARDS[b.id]; return `<button class="shard" data-act="${act}" data-id="${id}" data-shard="${b.id}" ${act === 'soon' ? 'aria-disabled="true"' : ''} style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;clip-path:polygon(${b.clip})"><span>${t}</span></button>`; }).join('')}</nav>`; },
  maps: () => `${head('Pick your arena')}<div class="panes maps">${ARENAS.map((k, i) => pane(k, i, `<img src="assets/maps/${k}_big.webp" alt=""><b class="cv">${MAPS[k].name}</b>`, 'button', `data-act="map" data-id="${k}" data-el="${MAPEL[k]}" data-n="${ARENAS.length}" aria-pressed="${k === S.map}"`)).join('')}</div>`,
  fight: () => {
    const guest = far() && !N.host, map = guest ? N.map : S.map, mapName = MAPS[map]?.name || '', ready = foe && (foe !== 'net' || far()), mine = foe === 'keys' ? 'Player 1' : 'You', whose = edit ? foe === 'cpu' ? "CPU's element" : "Player 2's element" : foe === 'keys' ? "Player 1's element" : 'Pick your element', o = other(), cur = edit && o ? o : { id: S.meEl, stone: S.me };
    return `${head(whose, `${far() ? `<span id="ping">${ms()}</span>` : ''}<button class="spot" data-act="${guest ? '' : 'go'}" data-id="maps" ${guest ? 'disabled' : ''} aria-label="Arena: ${mapName}${guest ? '' : '. Change it'}"><img src="assets/maps/${map}.webp" alt=""><span>${mapName}</span></button>`)}
<div class="ring ${ready ? 'full' : ''}" style="--e0:${hue(S.meEl)};--e1:${hue(o ? o.id : S.meEl)}"><div class="view v0"></div><div class="view v1"></div>${card(0, mine, S.meEl, `${stones('me', S.me)}<div class="gos">${small(ELEMENTS[S.meEl])}<button data-act="go" data-id="moves">Moves</button></div>`)}
<div class="tiles">${EL.map((k, i) => `<button class="tile e${i}" data-act="pick" data-id="${k}" aria-pressed="${k === cur.id}" data-el="${k}" style="--g:${hue(k)}"><img src="${face(cur.stone, k)}" alt=""><b class="cv">${ELEMENTS[k].name}</b><small>${ELEMENTS[k].role}</small>${token(0, k)}${token(1, k)}</button>`).join('')}</div>${second()}
${ready ? `<button class="fightgo" data-act="${far() ? 'ready' : 'start'}" data-el="${S.meEl}" data-el2="${o ? o.id : S.meEl}" ${far() ? `aria-pressed="${N.me.ready}"` : ''}><span class="cv">${far() ? N.me.ready ? 'Waiting for them' : 'Ready' : 'Fight'}</span></button>` : ''}</div>`;
  },
  multi: () => {
    const joining = N.state === 'joining', keys = api.touch() ? '' : pane('keys', 2, `${art(['sand', 'earth'], ['brown', 'air'])}<h3><span class="cv">Same keyboard</span></h3><p>Two players on this computer.</p><div class="gos"><button class="hot" data-act="couch">Play here</button></div>`, 'section', 'data-el="air"');
    if (!net.here) return `${head('Multiplayer')}<div class="panes cards">${pane('make', 0, `${art(['slate', 'water'])}<h3><span class="cv">Play online</span></h3><p>Rooms with a code can't open inside Claude. Open this address on both devices:</p><p class="site big">${net.SITE}</p>`, 'section', 'data-el="water"')}${keys}</div>`;
    return `${head('Multiplayer')}<div class="panes cards">${pane('make', 0, `${art(['slate', 'water'])}<h3><span class="cv">Make a room</span></h3><p>Pick an arena and your element. You get a code to send to your friend.</p><div class="gos"><button class="hot" data-act="host">Get a code</button></div>`, 'section', 'data-el="water"')}${pane('join', 1, art(['brown', 'fire']) + (joining ? `<h3>Looking for room ${N.code}…</h3><p>This takes a few seconds.</p><div class="gos"><button data-act="leave">Cancel</button></div>` : `<form><h3><label for="code" class="cv">Got a code?</label></h3>${N.note ? `<p class="bad" role="alert">${N.note}</p>` : '<p>Type in the five letters your friend sent you.</p>'}<div class="gos"><input id="code" maxlength="5" placeholder="ABCDE" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="hot">Join</button></div></form>`), 'section', 'data-el="fire"')}${keys}</div>`;
  },
  moves: () => { const E = ELEMENTS[S.meEl]; return `${head(E.name, '<button class="hot" data-act="test">Practice</button>')}<div class="split" style="--el:${E.colors.spark}"><div class="panel">${seg('meEl', EL.map(k => [k, ELEMENTS[k].name, k]), S.meEl, 'els')}<p>${E.about}</p>${stats(E)}<ul class="how">${E.abilities.map((a, n) => `<li>${icon(a)}<span><b>${n + 1}. ${ABILITIES[a].name}</b>${ABILITIES[a].text}.<small>${ABILITIES[a].hits || ABILITIES[a].dmg + ' damage'}, ${secs(a)}</small></span></li>`).join('')}<li class="big">${icon(E.ult)}<span><b>Ultimate: ${ULTS[E.ult].name}</b>${ULTS[E.ult].text}.<small>${ULTS[E.ult].dmg} damage, and ${ULTS[E.ult].spikeDmg} more ${ULTS[E.ult].then}. Fight to fill the bar.</small></span></li></ul></div><div class="view"></div></div>`; },
  settings: () => `${head('Settings')}<div class="panel wide"><h4>Sound</h4><div class="seg"><button data-act="mute">${api.muted() ? 'Sound off' : 'Sound on'}</button>${api.full ? '<button data-act="full">Full screen</button>' : ''}</div><h4>Graphics</h4>${seg('quality', [['auto', 'Automatic'], ['high', 'Best looking'], ['low', 'Fastest']], api.quality())}<p class="fine">Automatic starts sharp and turns itself down if this device can't keep up.</p>${api.touch() ? '<h4>Touch</h4><ul class="tips"><li><b>Left thumb:</b> put it anywhere on the left side and the stick appears under it.</li><li><b>Punch:</b> tap fast or hold it. Both keep the combo going. After the uppercut, tap Jump, then punch again.</li><li><b>Block:</b> hold it. The colored buttons are your four powers, and the big round one is your ultimate. Keep a finger on Beam to keep it going.</li><li>Turn your phone sideways for the biggest view.</li></ul>' : ''}<h4>Keyboard and mouse</h4><table><thead><tr><th></th><th>Player 1</th><th>Player 2</th></tr></thead><tbody>${[['Punch and combo', 'Left click', 'K'], ['Block', 'Hold right click, or S', 'Hold J'], ['Powers', '1, 2, 3, 4', 'U, I, O, P'], ['Move', 'A and D', 'Left and right arrows'], ['Jump (twice for a double jump)', 'W or Space', 'Up arrow'], ['Dash', 'Q', 'Down arrow'], ['Ultimate', 'E', 'Enter'], ['Pause', 'Esc', 'Esc']].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table><h4>Good to know</h4><ul class="tips"><li>Playing a friend online: Multiplayer, then Get a code. Send them the code, and they type it in under Multiplayer. It works best when both of you have good Wi-Fi.</li><li>The combo: punch, punch, punch, uppercut. Then jump after them, and punch, punch, punch and slam them back down. Eight hits, and that is all.</li><li>They get up fast now. Water\'s Whip, Air\'s Step, Spikes, a rolling Boulder and other powers along the ground also hit someone who is lying there, so you can go straight on.</li><li>Don't fall off the edge. It costs a quarter of your health, and with less than that left you lose the round.</li><li>Knocked off? Hold toward the stage, dash in the air, then jump again.</li><li>Giving and taking damage fills your ultimate bar. When it is full, use your ultimate. Against Earthquake, get away or be in the air when he lands. Against Whirlpool, dash out of it before it shoots up.</li><li>If you are being comboed, dash right after the second hit, or the second one in the air, to get out. That works once every 7 seconds.</li><li>Jump over a rolling boulder, or block it. Two boulders that meet break each other.</li><li>A block doesn't stop Grab. Jump over it.</li><li>Water's Beam keeps going while you hold the button. A block takes most of it.</li><li>When Water sends the shark, watch the fin. It goes under just before the shark jumps out: dash away from the red circle. A block doesn\'t help.</li><li>On fire? It burns for a couple of seconds but never takes the last of your health. Water puts it out.</li><li>When Fire grows a sun, get out of the red circle before it lands, and stay off the burning ground.</li><li>Fire hurts wherever you touch it: the flames, the trail he leaves, and the whole dragon, not just its head. Jump over them or block.</li><li>Against Skybreaker, jump twice when he vanishes.</li><li>Gust sends boulders, fireballs, blades and bubbles back. Run from a tornado until it dies down, and don't let it corner you.</li><li>Caught in a bubble? Wait for it to pop. They can also pop it early by hitting you.</li><li>When a red circle appears under you, walk or dash out of it before it fills.</li><li>A controller works too, in the menus as well: X punch, B dash, A jump, LT block, press a stick in for the ultimate, and Y, LB, RT and D-pad down for the powers.</li></ul></div>`,
};
const FIGHTERS = { fight: 2, moves: 1 }, GLOWS = { home: 'fire', maps: 'fire', multi: 'water', settings: 'earth' };

function stage() {                                 // which golems stand behind the current screen
  const me = { stone: S.me, id: S.meEl }, o = at === 'fight' ? other() : null; if (o && o.id === me.id && o.stone === me.stone) { const list = Object.keys(STONES); o.stone = list[(list.indexOf(me.stone) + 3) % 5]; }   // never two that look the same
  spots = [...$('screen').querySelectorAll('.view')].map(v => { const r = v.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  api.stage({ screen: at, looks: FIGHTERS[at] ? o ? [me, o] : [me] : [], spots, map: at === 'fight' ? far() && !N.host ? N.map : S.map : null });
}
export function draw(fresh = false) {
  const box = $('screen'), ys = ['.panel', '.ring', '.cards'].map(q => [q, box.querySelector(q)?.scrollTop || 0]), { act, id } = document.activeElement?.dataset || {}, typed = $('code')?.value;
  if (at === 'multi' && far()) at = 'fight';                            // their room opened
  box.className = `scr-${at}${fresh ? ' fresh' : ''}`; box.dataset.el = GLOWS[at] || S.meEl; box.innerHTML = SCREENS[at](); dress(box); if (!fresh) for (const [q, y] of ys) { const e = box.querySelector(q); if (e) e.scrollTop = y; }
  if (typed && $('code')) $('code').value = typed; if (act && !fresh) [...box.querySelectorAll(`[data-act="${act}"]`)].find(b => (b.dataset.id || '') === (id || ''))?.focus({ preventScroll: true });
  stage();
}
export const now = () => at;
export function show(name, push = true) { if (push && at !== name) trail.push(at); if (name === 'home') trail = []; at = name; edit = 0; draw(true); api.hover(null); }
/** From main.js, when something about the room changed. */
export function changed() { if (at === 'fight' && foe === 'net' || at === 'multi') { const moved = at === 'multi' && far(); if (moved) { trail = ['home']; foe = 'net'; edit = 0; at = 'fight'; } draw(moved); } }
/** After a fight with a friend: back to choosing, or out of the room. */
export function toRoom() { foe = 'net'; trail = ['home']; at = 'fight'; edit = 0; draw(true); }

/** The button that lies nearest in one direction, for arrow keys and controllers. */
export function move(dx, dy) {
  const all = [...document.querySelectorAll('.pop:not([hidden]) button:not([disabled]):not([hidden]),.menu #screen button:not([disabled]),.menu #screen input')].filter(b => b.offsetParent !== null || b.getClientRects().length), popped = document.querySelector('.pop:not([hidden])'), list = popped ? all.filter(b => popped.contains(b)) : all, me = document.activeElement; if (!list.length) return;
  if (!list.includes(me)) { (list.find(b => b.matches('.shard,.tile[aria-pressed=true],.pane')) || list[0]).focus(); return; }
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2]; }, [x, y, w, h] = mid(me); let best, far = Infinity;
  for (const b of list) { if (b === me) continue; const [bx, by, bw, bh] = mid(b), a = dx ? (bx - x) * dx : (by - y) * dy, side = dx ? Math.max(0, Math.abs(by - y) - (h + bh) * .5) : Math.max(0, Math.abs(bx - x) - (w + bw) * .5); if (a <= 4) continue; const d = a + side * 3; if (d < far) { far = d; best = b; } }
  best?.focus();
}
export const back = () => acts.back();
let acts = {};

export function init(a) {
  api = a; dress(document); const box = $('screen'), looks = () => { net.look(S.meEl, S.me); if (N.state === 'off') N.map = S.map; }, join = c => { looks(); foe = 'net'; net.join(c); }; joinRoom = join;
  const off = () => { if (N.state !== 'off') net.leave(); N.note = ''; }, room = () => { looks(); foe = 'net'; edit = 0; N.note = ''; if (net.here) net.make(); };
  let pending = '';                                 // who comes along when you chose Multiplayer first
  acts = {
    go: d => { if (d.id === 'maps' && at === 'home') { off(); foe = ''; pending = ''; } show(d.id); },
    back: () => { const to = trail.pop() || 'home'; if (at === 'fight' && far() && !N.host || at === 'multi' || to === 'home') { off(); if (foe === 'net') foe = ''; } show(to, false); },
    soon: () => { api.toast('The Mixing Lab is coming soon'); const b = box.querySelector('[data-shard=lab]'); b?.classList.remove('no'); void b?.offsetWidth; b?.classList.add('no'); },
    map: d => { S.map = d.id; net.pick(d.id); const back = trail.at(-1) === 'fight'; if (back) { trail.pop(); show('fight', false); } else { show('fight'); if (pending === 'net') { room(); } else if (pending === 'keys') { foe = 'keys'; draw(); } pending = ''; } },
    pick: d => { if (edit && foe === 'cpu') S.foeEl = d.id; else if (edit && foe === 'keys') S.twoEl = d.id; else { S.meEl = d.id; looks(); } api.picked(edit); },
    me: d => { S.me = d.id; edit = 0; looks(); }, foe: d => { S.foe = d.id; edit = 1; }, two: d => { S.two = d.id; edit = 1; }, meEl: d => { S.meEl = d.id; looks(); api.picked(0); }, level: d => { S.level = d.id; edit = d.id === 'run' ? 0 : 1; },
    cpu: () => { foe = 'cpu'; edit = S.level === 'run' ? 0 : 1; api.picked(1); }, player: () => { if (net.here) room(); else if (api.touch()) { foe = 'net'; } else { foe = foe === 'net' ? 'keys' : 'net'; } }, keys: () => { off(); foe = 'keys'; edit = 1; api.picked(1); }, empty: () => { off(); foe = ''; edit = 0; },
    host: () => { off(); foe = ''; pending = 'net'; show('maps'); }, couch: () => { off(); foe = ''; pending = 'keys'; show('maps'); }, leave: () => { off(); draw(); }, copy: () => api.copy(), ready: () => net.look(S.meEl, S.me, !N.me.ready),
    mute: () => api.mute(), full: () => api.full(), quality: d => api.setQuality(d.id), start: () => api.start(foe === 'keys' ? 'keys' : S.level === 'run' ? 'run' : 'vs'), test: () => api.start('test'),
  };
  const still = ['go', 'back', 'soon', 'map', 'host', 'couch', 'leave', 'copy', 'full', 'start', 'test'];
  box.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) { const s = e.target.closest('.slot'); if (s && at === 'fight') { const n = +s.classList.contains('s1'); if (n !== edit && (!n || foe === 'cpu' && S.level !== 'run' || foe === 'keys')) { edit = n; api.sound('pick'); draw(); } } return; } const { act } = b.dataset; if (!acts[act]) return; api.sound('pick'); acts[act](b.dataset); save(); if (!still.includes(act)) draw(); });
  box.addEventListener('submit', e => { e.preventDefault(); api.sound('pick'); join($('code').value); draw(); }); box.addEventListener('input', e => { if (e.target.id === 'code') { const v = net.clean(e.target.value); if (v !== e.target.value) e.target.value = v; } });
  // the stone under the pointer, or the one the keyboard is on, comes forward and its element swells
  let over = null, held = null; const lit = () => api.hover(at === 'home' ? over || held : null), stone = e => e.target.closest?.('[data-shard]')?.dataset.shard || null;
  box.addEventListener('pointerover', e => { over = stone(e); lit(); }); box.addEventListener('pointerleave', () => { over = null; lit(); }); box.addEventListener('focusin', e => { held = e.target.matches(':focus-visible') ? stone(e) : null; lit(); }); box.addEventListener('focusout', () => { held = null; lit(); });
  addEventListener('keydown', e => { if (!document.body.classList.contains('menu') && !document.querySelector('.pop:not([hidden])')) return; const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (way && e.target.id !== 'code') { e.preventDefault(); move(...way); } else if (e.code === 'Escape' && document.body.classList.contains('menu') && at !== 'home') acts.back(); });
}
