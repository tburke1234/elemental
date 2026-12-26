// Ties it together: scene, camera, input, menus and the match flow. Same structure and feel as Robot Fight (brawl).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ABILITIES, RULES, ELEMENTS, STONES, GUARD, ULTS, DASH, STAGE } from './data.js';
import { makeWorld, step, nextHit, over, BUTTONS, } from './sim.js';
import { makeBot, LEVELS } from './bot.js';
import { loadAssets, SHARED } from './golem.js';
import { Fighter, standing } from './fighter.js';
import { makeFx, Trail, WARM } from './fx.js';
import { MAPS, ARENAS, opts } from './maps.js';
import { Realm } from './realm.js';
import { ready as rocks } from './rocks.js';
import { Stage, Crater, ground } from './stage.js';
import { makeMixer } from './mixer.js';
import { S, save, toward } from './store.js';
import * as UI from './ui.js';
import * as net from './net.js';
import { Duel, pack, delayFor } from './lockstep.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, thumbs = matchMedia('(pointer:coarse)').matches; const asTouch = () => document.documentElement.classList.add('touch'); if (thumbs) asTouch();
const lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt), clampN = (x, a, b) => Math.max(a, Math.min(b, x)), TEST = new URLSearchParams(location.search).has('test');

// ---------- renderer ----------
opts.small = thumbs || Math.min(screen.width, screen.height) < 600;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 220), pmrem = new THREE.PMREMGenerator(renderer);
const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight(), rim = new THREE.DirectionalLight('#fff', 2);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -5, near: 1, far: 36 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
rim.position.set(-3, 5, -7); scene.add(sun, sun.target, hemi, rim);
// Quality levels, best first. The game measures itself and steps down within a second if a device can't keep up.
// pr: sharpness, post: film-style glow (computers only), sh: shadow size, busy: how much crowd and weather, wet: floor reflections.
const TIERS = opts.small ? [{ pr: 1.25, sh: 1024, busy: .7, wet: 1 }, { pr: 1, sh: 1024, busy: .55 }, { pr: .85, sh: 512, busy: .45 }, { pr: .7, sh: 512, busy: .35 }, { pr: .6, sh: 256, busy: .2 }]
  : [{ pr: 1.5, post: 1, sh: 2048, busy: 1, wet: 1 }, { pr: 1, post: 1, sh: 1024, busy: 1, wet: 1 }, { pr: 1, sh: 1024, busy: .7, wet: 1 }, { pr: .85, sh: 512, busy: .5 }, { pr: .65, sh: 512, busy: .3 }];
let composer, bloom, tier = 0, fixed = false, arena, fighters = [], realm, inMenu = true, menuEnv;       // inMenu: the storm is on show, not the arena
try { const q = localStorage.getItem('bb-quality'); if (q === 'high') fixed = true; else if (q === 'low') { fixed = true; tier = 3; } else tier = Math.min(3, +localStorage.getItem('bb-tier') || 0); } catch { /* fine */ }
const wetness = () => !inMenu && TIERS[tier].wet && arena?.wet || 0;
const glow = () => inMenu || !arena ? .32 : arena.bloom;
/** One broken pixel (not a number) must never reach the glow: it would smear it over the whole picture, and that turns black. */
function mend(bloom, out) {
  const a = bloom.materialHighPassFilter, b = out.material, put = (m, was, now) => { if (!m.fragmentShader.includes(was)) console.warn('the glow has changed'); m.fragmentShader = m.fragmentShader.replace(was, now); };
  put(a, 'vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (any(greaterThanEqual(floatBitsToUint(texel) & 0x7fffffffu, uvec4(0x7f800000u)))) texel = vec4(0.); texel = clamp(texel, 0., 60.);');
  put(b, 'gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = clamp(texture2D( tDiffuse, vUv ), 0., 60.);');
}
function resize() {
  const w = innerWidth, h = innerHeight, Q = TIERS[tier], pr = Math.min(Math.max(1, devicePixelRatio || 1) * (Q.pr < 1 ? Q.pr : 1), Q.pr);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  if (Q.post && !composer) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, .92); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); mend(bloom, composer.passes[2]); }
  if (Q.post) { composer.setPixelRatio(pr); composer.setSize(w, h); bloom.strength = glow(); }
  if (sun.shadow.mapSize.x !== Q.sh) { sun.shadow.mapSize.set(Q.sh, Q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (fx) { fx.snow.flat = fx.inferno.flat = fx.smoke.body.flat = fx.air.wind.flat = fx.water.body.flat = fx.smoke.flat = !Q.post; fx.inferno.thrift = fx.smoke.body.thrift = fx.air.wind.thrift = fx.water.body.thrift = tier > 1 ? .5 : 1; } if (fx) fx.flow.amount = [1, .85, .7, .5, .35][Math.min(4, tier)] * (opts.small ? .75 : 1); arena?.busy?.(Q.busy); fighters.forEach(b => b.reflect(wetness())); camera.aspect = w / h; camera.updateProjectionMatrix(); realm?.resize(w, h, pr); if (phase === 'menu') UI.draw();
}
const draw = () => { if (inMenu) realm.draw(); return paint(); }, paint = () => TIERS[tier].post ? composer.render(.016) : renderer.render(scene, camera);
/** Builds every shader and uploads every picture before the bell, so nothing stalls in the middle of a fight. */
function warm() {
  const off = [], cull = []; scene.traverse(o => { if (!o.visible) { o.visible = true; off.push(o); } if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } });
  try { renderer.compile(scene, camera); draw(); } catch { /* it will build them later */ } off.forEach(o => { o.visible = false; }); cull.forEach(o => { o.frustumCulled = true; });
}
let slowN = 0, slowT = 0, restT = 0, easing = false;
/** One step down in quality, without anyone noticing: the shaders for it are built on the side first, and the picture is drawn again at once, because a new size wipes it. */
async function lower(n) {
  if (easing) return; easing = true; const from = tier; if (TIERS[from].post && !TIERS[n].post) await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise(r => setTimeout(r, 6000))]); easing = false; if (fixed || tier !== from) return;
  tier = n; resize(); draw(); restT = .6; slowN = slowT = 0; try { localStorage.setItem('bb-tier', tier); } catch { /* fine */ }
}
function pace(raw) {
  if (fixed || easing || document.hidden || raw > .5) { slowN = slowT = 0; return; } if (restT > 0) { restT -= raw; return; } slowN++; slowT += raw; if (slowN < 12 && slowT < .7) return;
  const avg = slowT / slowN; if (slowN >= 40 || slowT >= .7) { if (avg > 1 / 46 && tier < TIERS.length - 1) { lower(Math.min(TIERS.length - 1, tier + (avg > 1 / 20 ? 2 : 1))); } slowN = slowT = 0; }
}
function setQuality(q) { try { localStorage.setItem('bb-quality', q); localStorage.removeItem('bb-tier'); } catch { /* fine */ } fixed = q !== 'auto'; tier = q === 'low' ? 3 : 0; resize(); }
const quality = () => { try { return localStorage.getItem('bb-quality') || 'auto'; } catch { return 'auto'; } };
addEventListener('resize', resize);
// The graphics chip gave up (too hot, or another program needed it). Start the page again, one step lighter, and go on with the fight.
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); $('busy').textContent = 'The graphics stopped. Starting again…'; $('busy').hidden = false; try { if (!fixed) localStorage.setItem('bb-tier', Math.min(TIERS.length - 1, tier + 1)); if (M && !M.net && (phase === 'fight' || phase === 'intro')) sessionStorage.setItem('bb-back', JSON.stringify({ m: M, wins, round, run })); } catch { /* fine */ } setTimeout(() => location.reload(), 900); });

// ---------- arena ----------
let arenaWant, layout = {}; const built = {}, WHITE = new THREE.Color('#fff'), SHINE = { boxing: 1.05, shrine: .92, club: 1.12, roof: 1.25, temple: .95 };
let jobs = 0; const busy = on => { jobs = Math.max(0, jobs + (on ? 1 : -1)); $('busy').hidden = !jobs; };
async function setMap(id, quiet) {                  // quiet: made ready behind the menu
  if (id === arenaWant) return built[id]; arenaWant = id; if (!quiet) busy(true);
  if (!built[id]) { const group = new THREE.Group(); built[id] = MAPS[id].build(group).then(m => ({ group, home: group.position.z, stage: new Stage(id).root, ...m })); built[id].catch(() => { delete built[id]; }); }
  let next; try { next = await built[id]; } catch (e) { arenaWant = null; throw e; } finally { if (!quiet) busy(false); } if (arenaWant !== id) return;
  if (arena) scene.remove(arena.group, arena.stage); arena = next; scene.add(arena.group, arena.stage);
  if (!arena.envMap) {                             // light the golems with the arena itself
    const e = new THREE.Scene(), box = arena.group; scene.remove(box); e.background = typeof arena.bg === 'string' ? new THREE.Color(arena.bg) : arena.bg; box.visible = true; e.add(box, ...arena.lamps.map(([c, k, x, y, z, w, h]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, fog: false })); p.position.set(x, y, z); p.lookAt(0, 1, 0); return p; }));
    arena.envMap = pmrem.fromScene(e, .03, .1, 90).texture; scene.add(box);
  }
  dress();
}
/** Shows either the arena or, in the menus, the storm. */
function dress() {
  realm.show(inMenu); fx.loose = inMenu; if (arena) arena.group.visible = arena.stage.visible = !inMenu;
  if (inMenu) {
    scene.background = null; scene.fog = new THREE.Fog('#000', 300, 400); scene.environment = menuEnv; scene.environmentIntensity = .3; sun.color.set('#fff4e6'); sun.intensity = 2.5; sun.position.set(-4, 7.5, 7.5); hemi.color.set('#c9d6ff'); hemi.groundColor.set('#5a4636'); hemi.intensity = 1.25; rim.intensity = 2.2; document.body.dataset.map = '';
    if (bloom) bloom.strength = glow(); fighters.forEach(b => b.reflect(0)); return;
  }
  const id = arenaWant;
  scene.background = typeof arena.bg === 'string' ? new THREE.Color(arena.bg) : arena.bg; scene.fog = new THREE.Fog(...arena.fog);
  // the scenery carries its own light, so these only fall on the golems and their rocks. Kept close to white, so his stones keep their real colours
  const near = (light, c, k) => light.color.set(c).lerp(WHITE, k), k = SHINE[id];
  near(sun, arena.sun[0], .5); sun.intensity = arena.sun[1] * k; sun.position.set(...arena.sun[2]).multiplyScalar(1.4); near(hemi, arena.hemi[0], .7); hemi.groundColor.set(arena.hemi[1]).lerp(WHITE, .25); hemi.intensity = arena.hemi[2] * 1.5 * k; near(rim, arena.rim[0], .25); rim.intensity = arena.rim[1] * .5; if (bloom) bloom.strength = arena.bloom;
  scene.environment = arena.envMap; scene.environmentIntensity = .25; document.body.dataset.map = id; arena.busy?.(TIERS[tier].busy); fighters.forEach(b => b.reflect(wetness()));
}

// ---------- golems on show ----------
function setFighters(looks) {
  const keep = [...fighters]; fighters = looks.map(l => { const key = JSON.stringify(l), i = keep.findIndex(b => b.key === key); if (i >= 0) return keep.splice(i, 1)[0]; const r = new Fighter(l); scene.add(r.root); r.reflect(wetness()); return r; }); keep.forEach(b => b.dispose());
}

/** What stands behind a menu screen. spots: where on the screen each golem goes. */
function stageMenu({ screen, looks, spots, map }) {
  if (startMatch.on || phase !== 'menu') return; layout = { screen, spots }; setFighters(looks); looks.forEach((l, i) => realm.tint(i, l.id)); rim.color.set(ELEMENTS[looks[0]?.id || 'fire'].colors.spark).lerp(WHITE, .35);
  const [a, b] = looks; realm.set({ home: screen === 'home', left: screen === 'fight' || screen === 'moves' || screen === 'lab' ? a.id : null, right: b?.id, dim: { home: 1, maps: .8, multi: .7, settings: .4, moves: .55, lab: .8 }[screen] || .62 });
  if (map) setMap(map, true).catch(() => toast('That arena could not load. Check your connection.'));
}
// ---------- the Mixing Lab ----------
let mix = null, mixer = null;
const swirl = { fire: (x, y, n, v, o) => fx.blaze(x, y, n * 1.6, v, { ...o, smoke: 0 }), water: (x, y, n, v, o) => fx.splash(x, y, n * 1.4, v, o), air: (x, y, n, v, o) => fx.air.whoosh(x, y, n, v * 1.2, o), earth: (x, y, n, v, o) => fx.rubble(x, y, n * 1.3, v, { ...o, size: .8 }), ice: (x, y, n, v, o) => fx.ice.puff(x, y, n * 1.5, v, o), smoke: (x, y, n, v, o) => fx.smoke.puff(x, y, n * 1.6, v, o), nature: (x, y, n, v, o) => fx.nature.puff(x, y, n * 1.5, v, o), magma: (x, y, n, v, o) => fx.magma.splash(x, y, n, v, o), sand: (x, y, n, v, o) => fx.sand.spray(x, y, n * 2, v, o) };
/** What everybody does the moment somebody new is there, on top of the burst itself. */
const cheers = { ice: () => { fx.ice.shatter(0, 0, 1.2); }, smoke: () => fx.smoke.pop(0, 1.2), nature: () => { fx.nature.leaves(0, 1.2, 60, 9); fx.nature.petals(0, 1.2, 16, 7); }, magma: () => fx.magma.splash(0, 1.2, 46, 8, { flame: 2 }), sand: () => { fx.sand.spray(0, 1.2, 120, 9, { tall: .6 }); fx.sand.cloud(0, 1.1, 10, 1.1, 2.4); } };
/** Two golems come apart, are stirred into one, and somebody new stands there (mixer.js). A tap goes straight to the end of it. */
function mixUp(id, done) {
  $('toast').classList.remove('on'); snd.startAudio(); if (fx[id]?.ready) fx[id].ready(); proud.fill(9);
  const born = () => { const w = $('white'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); setFighters([{ stone: S.me, id }]); realm.tint(0, id); cheers[id]?.(); };
  if (calm) { born(); realm.set({ left: id, right: id, dim: .8 }); snd.play('mixroar'); proud[0] = 0; done(); return; }
  mix = { id, done }; mixer.start({ id, was: fighters.map(f => f.look.id), xs: [...(menuCam.xs || [-1.4, 1.4])], golems: () => fighters, boom: () => { born(); shake = .9; }, roar: () => { cheers[id]?.(); shake = .32; } });
}
addEventListener('pointerdown', () => { if (mix) mixer.skip(); });
function tickMix(dt) {
  const c = mixer.tick(dt), tan = Math.tan(camera.fov * Math.PI / 360), w = innerWidth, h = innerHeight, to = clampN(mixer.on ? mixer.t / .8 : 1, 0, 1), k = to * to * (3 - 2 * to), z = Math.max(c.tall, c.tall * .92 / camera.aspect) / 2 / tan, s = shake = Math.max(shake, c.shake), j = () => (Math.random() - .5) * s;
  cam.z0 = lerp(cam.z0 || cam.z, z, mixer.t < .05 ? 0 : damp(9, dt)); if (mixer.t < .05) cam.z0 = cam.z; const y = lerp(cam.y, 1.3, k), ty = lerp(cam.ty, 1.26, k), sy = cam.sy * (1 - k), zz = lerp(cam.z, cam.z0, k); camera.position.set(cam.x * (1 - k) + j(), y + j(), zz); camera.lookAt(j() * .5, ty, 0); camera.rotateZ(c.roll); camera.setViewOffset(w, h, 0, sy * h, w, h); realm.shift(sy);
  if (c.done) { const m = mix; mix = null; realm.stands.forEach(s => s.scale.setScalar(1)); proud[0] = 9; Object.assign(cam, { x: 0, y, z: zz, ty, sy }); m.done(); }
}

const proud = [9, 9], menuCam = { z: 7, x: 0, sy: 0, ppm: 200 };        // proud: seconds since a golem was picked, he shows off for a moment
/** Pixels for a meter, and how far the picture is shifted, so that the golems fit the places the screen keeps free for them. */
function frameMenu() {
  const S0 = layout.spots?.filter(q => q.w > 30 && q.h > 40) || []; if (!S0.length) { menuCam.sy = 0; return; } const w = innerWidth, h = innerHeight, ppm = Math.min(...S0.map(q => Math.min(q.h / 2.62, q.w / 1.9))), q = S0[0];
  Object.assign(menuCam, { ppm, z: h / ppm / 2 / Math.tan(camera.fov * Math.PI / 360), sy: (h / 2 + 1.02 * ppm - (q.y + q.h - .52 * ppm)) / h, xs: S0.map(q => (q.x + q.w / 2 - w / 2) / ppm) });
}

// ---------- match ----------
let fx, crater, trails, W = makeWorld([{ id: 'earth' }, { id: 'earth' }]), phase = 'load', T = 0, wins = [0, 0], round = 1, brains = [], paused = false, wait = 0, prev = [], shown = [], lag = [], hud = [], M = null, D = null, old = null, veil = false, sentAt = 0, shake = 0, punchIn = 0, slow = 1, hype = 0;
const run = { n: 0, hp: 1 };                         // the gauntlet: rivals beaten, health carried over
const say = (big, small = '', ms = 1300) => { const e = $('say'); e.textContent = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = big; s.textContent = small; e.append(b, s); e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(say.t); say.t = setTimeout(() => { e.className = ''; }, ms); };
const pop = (e, text) => { if (!e) return; e.textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }, note = (i, text) => pop(hud[i]?.note, text);
const mine = () => M?.mine || 0;                    // which of the two is played here: 1 for whoever joined a friend's room
const name = i => { const [a, b] = M.players, p = M.players[i]; return a.id === b.id ? STONES[p.stone] : ELEMENTS[p.id].name; }, tint = i => ELEMENTS[W.f[i].id].colors;

/** Builds a match from the menu. kind: vs, keys, run or test. */
function plan(kind) {
  // never two that look the same
  const list = Object.keys(STONES), at = list.indexOf(S.me), els = Object.keys(ELEMENTS), me = { id: S.meEl, stone: S.me, ctl: 'p1' }, foe = (id, stone, ctl) => ({ id, stone: id === me.id && stone === S.me ? list[(at + 3) % 5] : stone, ctl });
  if (kind === 'keys') return { kind, map: S.map, level: 'easy', players: [me, foe(S.twoEl, S.two, 'p2')] };
  if (kind === 'test') return { kind, map: S.map, level: 'easy', players: [me, foe(S.foeEl, S.foe, 'dummy')] };
  if (kind === 'run') { const n = run.n; return { kind, map: ARENAS[(ARENAS.indexOf(S.map) + n) % ARENAS.length], level: n < 3 ? 'easy' : n < 7 ? 'normal' : 'hard', players: [me, foe(els[(els.indexOf(S.meEl) + 1 + n) % els.length], list[(at + 1 + n % 4) % 5], 'bot')] }; }
  return { kind, map: S.map, level: S.level, players: [me, foe(S.foeEl, S.foe, 'bot')] };
}
async function faceOff(m) {
  document.body.className = 'menu vs'; const [a, b] = m.players; $('vs0').textContent = ELEMENTS[a.id].name; $('vs1').textContent = ELEMENTS[b.id].name; $('vs0').dataset.el = a.id; $('vs1').dataset.el = b.id; $('vs').style.setProperty('--e0', ELEMENTS[a.id].colors.spark); $('vs').style.setProperty('--e1', ELEMENTS[b.id].colors.spark);
  const w = innerWidth, h = innerHeight, tall = w < h; layout = { screen: 'vs', spots: [0, 1].map(i => ({ x: tall ? w * (.02 + .48 * i) : w * (.04 + .56 * i), y: h * .16, w: w * (tall ? .48 : .36), h: h * .66 })) }; setFighters(m.players.map(p => ({ stone: p.stone, id: p.id }))); m.players.forEach((p, i) => realm.tint(i, p.id)); realm.set({ left: a.id, right: b.id }); realm.burst(.6); proud.fill(0); await new Promise(r => setTimeout(r, TEST ? 0 : 1250));
}
async function startMatch(m, saved) {
  if (startMatch.on) return; startMatch.on = true; snd.startAudio(); save(); let over = null;
  try {
    M = m; M.fresh = !(m.kind === 'run' && run.n); const face = phase === 'menu' && m.kind !== 'test' ? faceOff(m) : null; await setMap(m.map); await face; if (M !== m) throw new Error('left'); inMenu = false; dress(); setFighters(m.players.map(p => ({ stone: p.stone, id: p.id }))); trails.forEach((t, i) => t.c.set(ELEMENTS[m.players[i].id].colors.trail));
    busy(true); await new Promise(r => setTimeout(r, 30)); fighters.forEach((b, i) => { b.show(standing(i ? 2.1 : -2.1, i ? -1 : 1), .02); }); for (const p of m.players) fx[p.id]?.ready?.(); warm(); if (m.net) { $('busy').textContent = 'Waiting for your friend…'; await net.loaded(m.key); if (M !== m) throw new Error('left'); } busy(false); $('busy').textContent = 'Loading…'; slowN = slowT = 0; restT = .8; wins = saved?.wins || [0, 0]; round = saved?.round || 1; paused = false; $('pause').hidden = true; $('over').hidden = true;
    brains = m.players.map(p => p.ctl === 'bot' ? makeBot(m.level) : null);
    document.body.className = 'fight' + (m.players[1].ctl === 'p2' ? ' two' : ''); snd.pauseMusic(false); startRound(); $('view').focus();
  } catch (e) { jobs = 0; busy(false); $('busy').textContent = 'Loading…'; if (e.message !== 'left') { console.error(e); if (m.net) over = 'That fight could not load. Check your connection and try again.'; else { toast('That fight could not load. Check your connection and try again.'); toMenu(); } } }
  startMatch.on = false; if (over) net.leave(over);
}
function startRound() {
  const kept = M.fresh ? [0, 0] : W.f.map(f => f.ult || 0); M.fresh = false; W = makeWorld(M.players); if (M.kind !== 'run' || run.n) W.f.forEach((f, i) => { f.ult = M.kind === 'run' && i ? 0 : kept[i]; }); crater.reset(); fx.reset();     // the ultimate bar carries over to the next round
  if (M.kind === 'run') W.f[0].hp = Math.round(W.f[0].max * run.hp);
  fighters.forEach(b => { b.yaw = undefined; b.sg = 0; b.anim = ''; b.life.reset(); }); phase = 'intro'; wait = 1.9; $('pausebtn').textContent = M.net ? 'Menu' : 'Pause'; old = D; D = M.net ? new Duel({ key: M.key + '.' + round, me: M.mine, delay: delayFor(net.N.ping), help: net.askHelp }) : null; prev = W.f.map(f => [f.x, f.y]); shown = [1, 1]; lag = [1, 1]; keys.clear(); buildHud(); drawWins(); $('hud').dataset.el = $('pause').dataset.el = M.players[mine()].id;
  if (M.kind === 'run') say('Rival ' + (run.n + 1), `${name(1)}, ${LEVELS[M.level].label.toLowerCase()}`, 1400); else if (M.kind === 'test') say('Practice', 'Powers recharge fast here. Pause to leave.', 1900); else say('Round ' + round, 'Get ready', 1100);
}
function endRound() {
  if (M.kind === 'test') return startRound();
  if (W.winner != null) wins[W.winner]++; drawWins();
  if (M.kind !== 'run' && Math.max(...wins) < RULES.winsNeeded) { round++; startRound(); return; }
  phase = 'over'; let yes = false; const won = M.kind === 'run' ? W.winner ?? 1 : wins[0] > wins[1] ? 0 : 1;
  if (M.kind === 'run') {
    if (won === 0) { run.hp = Math.min(1, W.f[0].hp / W.f[0].max + .35); run.n++; $('winner').textContent = `${run.n} down`; $('score').textContent = `${name(1)} is rubble. You patch up to ${Math.round(run.hp * 100)}% health before the next one.`; S.best = Math.max(S.best, run.n); S.wins++; yes = true; }
    else { $('winner').textContent = 'Gauntlet over'; $('score').textContent = `You beat ${run.n} ${run.n === 1 ? 'rival' : 'rivals'}. Your best is ${S.best}.`; run.n = 0; run.hp = 1; }
  } else { $('winner').textContent = name(won) + ' wins'; $('score').textContent = `${wins[won]} rounds to ${wins[1 - won]}` + (M.net ? won === mine() ? '. You win!' : '. Your friend wins this one.' : M.kind === 'keys' ? `. Player ${won + 1} takes it.` : won === 0 ? ` against the ${LEVELS[M.level].label.toLowerCase()} bot.` : '. The bot takes this one.'); if (won === mine()) { S.wins++; yes = true; } }
  $('prize').innerHTML = UI.prize(yes); $('prize').className = yes && !toward() ? 'new' : ''; if (yes && !toward()) snd.play('bell', { n: 2 }); $('tolab').hidden = !!M.net || !UI.canMix();
  save(); $('over').dataset.el = M.players[won].id; $('overpic').src = UI.face(M.players[won].stone, M.players[won].id); $('again').textContent = M.kind === 'run' ? run.n ? 'Next rival' : 'Start over' : M.net ? net.theyWantAgain() ? 'Rematch? They want one' : 'Rematch' : 'Fight again'; $('again').disabled = false; $('relobby').hidden = !M.net; $('tomenu').textContent = M.net ? 'Leave' : 'Back to menu'; $('over').hidden = false; snd.play('bell', { n: 3 }); $('again').focus();
}
function toMenu() { touch.clear(); phase = 'menu'; inMenu = true; M = D = old = null; veil = false; document.body.className = 'menu'; $('pause').hidden = true; $('over').hidden = true; paused = false; snd.pauseMusic(true); for (const k of ['rocks', 'lines', 'hills', 'beams', 'bubbles', 'whips', 'pods', 'balls', 'jets', 'suns', 'fires', 'dragons', 'blades', 'twisters', 'shards', 'prisons', 'crowns', 'rings', 'bombs', 'clouds', 'phantoms', 'plants', 'swings', 'vines', 'flowers', 'apples', 'arms', 'lavas', 'ripples', 'geysers', 'peaks', 'spits', 'hands', 'moles', 'dusts', 'pits']) W[k] = []; W.titan = W.tree = W.lake = W.worm = null; W.crater = W.pool = W.storm = null; W.f.forEach(f => { f.state = 'idle'; f.burn = f.chill = 0; }); crater.reset(); fx.reset(); dress(); UI.draw(true); }
function setPaused(p) { if (p && phase !== 'fight' && phase !== 'intro') return; const far = !!M?.net; paused = p && !far; veil = p && far; if (veil) { keys.clear(); touch.clear(); } $('pausehead').textContent = far ? 'Menu' : 'Paused'; $('pausetext').hidden = far; $('quit').textContent = far ? 'Leave the fight' : 'Quit to menu'; $('pause').hidden = !p; snd.pauseMusic(paused); if (p) $('resume').focus(); else $('view').focus(); }
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };

/** The jump button lights up: now! */
const cue = () => { const b = document.querySelector('#pad [data-b=jump]'); b.classList.remove('now'); void b.offsetWidth; b.classList.add('now'); };
/** What each thing that happens in the rules looks and sounds like. */
function onEvent(e) {
  const jolt = k => { shake = Math.max(shake, k); }, push = k => { punchIn = Math.max(punchIn, k); };
  switch (e.type) {
    case 'swing': snd.play('swing', { kind: e.kind }); break;
    case 'hit': {
      const a = W.f[e.by], dir = a.face > 0 ? .4 : Math.PI - .4, r = fighters[e.i], hue = tint(e.by).spark, sea = a.id === 'water', hot = a.id === 'fire', wind = a.id === 'air', cold = a.id === 'ice', misty = a.id === 'smoke', green = a.id === 'nature', molten = a.id === 'magma', sandy = a.id === 'sand', mid = e.step === 2 || e.step === 6 || e.kind === 'dive'; r.life.hit(e.small ? .4 : e.final ? 3 : e.big ? 2.2 : mid ? 1.5 : 1); if (!e.small) fx.smack(e.x, e.y, hue, e.final ? 1.9 : e.big ? 1.45 : mid ? 1.05 : .78, e.big ? .27 : .19, e.kind === 'upper' ? Math.PI / 2 : e.kind === 'slam' ? -Math.PI / 2 : dir > 1 ? Math.PI : 0);
      if (e.small && wind) { snd.play('slice'); fx.air.whoosh(e.x, e.y, 9, 7, { dir, spread: 1.6 }); fx.burst(e.x, e.y, 7, hue, 6, { dir, spread: 2.4 }); fx.ring(e.x, e.y, hue, .8, .18); r.rattle = Math.max(r.rattle, .8); r.flash = .8; jolt(e.ability === 'skybreaker' ? .09 : .04); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && hot) { snd.play('sizzle'); fx.fan(e.x, e.y, .55, { dir, spread: .9, heat: -.1 }); fx.burst(e.x, e.y, 5, hue, 5, { dir, spread: 1.6 }); r.rattle = Math.max(r.rattle, .5); r.flash = .6; jolt(.03); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && cold) { if (e.ability !== 'prison') { snd.play('chip'); fx.ice.debris(e.x, e.y, 3, 4, { dir, spread: 1.5, size: .8 }); } fx.ice.puff(e.x, e.y, 9, 4.5, { dir, spread: 1.7 }); fx.ring(e.x, e.y, hue, .7, .18); r.rattle = Math.max(r.rattle, .6); r.flash = .7; jolt(.035); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && misty) { snd.play('poof'); if (e.ability === 'phantom') { snd.play('hit', { kind: 'punch', step: 2 }); fx.smoke.fan(e.x, e.y, .6, { dir, spread: 1.1, glow: .5, heat: .8, front: .5 }); fx.burst(e.x, e.y, 12, '#ffb070', 6, { dir, spread: 2 }); jolt(.10); push(.35); fx.flash(e.x, e.y, '#ffc890', 9); } else fx.smoke.fan(e.x, e.y, .6, { dir, spread: 1.2, heat: .9 }); fx.ring(e.x, e.y, hue, .8, .2); r.rattle = Math.max(r.rattle, .8); r.flash = .8; jolt(.05); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && green) { snd.play('thwack', { k: .7 }); fx.nature.puff(e.x, e.y, 9, 4.5, { dir, spread: 1.7 }); fx.ring(e.x, e.y, hue, .7, .18); r.rattle = Math.max(r.rattle, .8); r.flash = .7; jolt(.07); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && sandy) { snd.play('sandrun'); if (e.ability === 'sandworm') { snd.play('smash'); jolt(.4); push(.3); fx.rubble(e.x, .2, 14, 6, { wide: .6 }); } fx.sand.spray(e.x, e.y, 26, 5.5, { dir, spread: 1.8 }); fx.ring(e.x, e.y, hue, .7, .18); r.rattle = Math.max(r.rattle, .8); r.flash = .7; jolt(.05); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && molten && e.ability === 'lavacombo') { r.rattle = Math.max(r.rattle, 1); r.flash = 1; if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (e.small && molten) { snd.play('sizzle'); fx.magma.splash(e.x, e.y, 7, 4.5, { dir, spread: 1.6 }); fx.ring(e.x, e.y, hue, .7, .18); r.rattle = Math.max(r.rattle, .6); r.flash = .7; jolt(.04); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (molten) { fx.magma.splash(e.x, e.y, e.big ? 26 : e.ability ? 14 : 4, e.big ? 7.5 : 4.5, { dir, spread: e.big ? 1.6 : 1.1, size: e.big ? 1.3 : 1, flame: e.big ? 1.6 : e.ability ? 1 : 0 }); if (e.ability) snd.play('burst', { big: e.big }); if (e.ability === 'lavafist') { jolt(.2); slow = .5; } }
      if (sandy) { fx.sand.spray(e.x, e.y, e.big ? 70 : e.ability ? 36 : 12, e.big ? 8 : 5, { dir, spread: e.big ? 1.8 : 1.2 }); if (e.ability) snd.play('sandburst', { k: .7 }); if (e.big) fx.sand.cloud(e.x, e.y, 5, .8, 1.6); }
      if (e.small) { snd.play('wet'); fx.splash(e.x, e.y, 7, 5, { dir, spread: 1.4 }); fx.ring(e.x, e.y, hue, .6, .18); r.rattle = Math.max(r.rattle, .5); r.flash = .6; jolt(.03); if (e.combo > 1) pop(hud[e.by]?.combo, e.combo + ' hits'); break; }
      if (green) { fx.nature.puff(e.x, e.y, e.big ? 26 : e.ability ? 12 : 4, e.big ? 7.5 : 4.5, { dir, spread: e.big ? 1.6 : 1.1, size: e.big ? 1.3 : 1 }); if (e.ability) snd.play('thwack', { k: e.big ? 1.4 : 1 }); if (e.ability === 'chomper') { jolt(.14); push(.35); } if (e.ability === 'swing') slow = .4; }
      if (sea) { fx.splash(e.x, e.y, e.big ? 30 : 7, e.big ? 8 : 5, { dir, spread: e.big ? 1.6 : 1.1, size: e.big ? 1.6 : 1 }); if (e.ability) snd.play(e.ability === 'whip' ? 'crack' : 'crash'); } if (e.ability === 'dolphins') { jolt(.3); slow = .45; } if (hot) { fx.fan(e.x, e.y, e.big ? 1.7 : e.ability ? 1.1 : .55, { dir, spread: e.big ? 3.14 : e.ability ? .9 : .6, heat: e.ability ? .1 : -.1 }); if (e.ability) snd.play('burst', { big: e.big }); } if (e.ability === 'sun') slow = .3; if (wind && e.ability) { fx.air.whoosh(e.x, e.y, e.big ? 26 : 12, e.big ? 10 : 7, { dir, spread: e.big ? 1.2 : .9, size: e.big ? 1.3 : 1 }); snd.play('slice', { big: e.big }); } if (e.ability === 'blink') slow = .35; if (misty) { fx.smoke.fan(e.x, e.y, e.big ? 1.7 : e.ability ? 1.1 : .55, { dir, spread: e.big ? 3.14 : e.ability ? 1 : .6, heat: e.ability ? 1.2 : .9, glow: e.big ? .9 : e.ability ? .4 : 0 }); if (e.ability) snd.play('poof', { k: e.big ? 1.6 : 1.1 }); } if (cold) { fx.ice.puff(e.x, e.y, e.big ? 26 : e.ability ? 12 : 4, e.big ? 7.5 : 4.5, { dir, spread: e.big ? 1.6 : 1.1, size: e.big ? 1.4 : 1 }); if (e.ability) { snd.play('chip'); fx.ice.debris(e.x, e.y, 6, 5, { dir, spread: 1.2 }); } }
      snd.play('hit', { big: e.big, kind: e.kind, step: e.step, final: e.final }); fx.burst(e.x, e.y, e.big ? 30 : mid ? 13 : 8, hue, e.big ? 8 : 5.5, { dir, spread: e.big ? 3 : 1.9 }); fx.rubble(e.x, e.y, e.big ? 12 : mid ? 4 : 2, e.big ? 5.5 : 3.6, { stone: r.look.stone, dir, spread: 1.1, size: e.big ? .9 : .6 });
      fx.puff(e.x, e.y, '#ffe2b0', e.big ? 1.1 : .6, .11, 0, 0, true, .4); fx.puff(e.x, e.y, '#cdbfa8', e.big ? 1.3 : .6, .4, 0, .4, false, .3); fx.ring(e.x, e.y, hue, e.big ? 1.25 : .55, e.big ? .36 : .2); fx.flash(e.x, e.y, hue, e.big ? 16 : 7); r.flash = 1; r.rattle = Math.max(r.rattle, e.big ? 1.3 : mid ? .85 : .65);
      jolt(e.ability === 'mountain' ? .34 : e.final ? .22 : e.big ? .17 : .045); push(e.final ? 1 : e.big ? .7 : mid ? .4 : .12); hype = Math.min(1, hype + (e.big ? .7 : .1)); if (e.ability === 'mountain') slow = .28; if (e.ability === 'grab') slow = .4;
      if (e.kind === 'upper') { fx.dust(a.x, 6, .4, .9, 1); fx.ring(e.x, .06 + a.y, hue, 1.7, .35, true); for (let i = 0; i < 7; i++) fx.puff(e.x + (Math.random() - .5) * .4, e.y - .6 + i * .2, hue, .7, .24 + i * .02, 0, 5, true, .3); if (hud[e.by]?.guide) { note(e.by, 'Jump!'); if (e.by === mine()) cue(); } }
      if (e.combo > 1) pop(hud[e.by]?.combo, e.final ? 'Full combo' : e.combo + ' hits'); break;
    }
    case 'block': if (e.small) { if (W.f[1 - e.i].id === 'fire') { snd.play('sizzle'); fx.blaze(e.x, e.y, 5, 4); } else if (W.f[1 - e.i].id === 'air') { snd.play('slice'); fx.air.whoosh(e.x, e.y, 6, 5); } else if (W.f[1 - e.i].id === 'ice') { snd.play('chip'); fx.ice.puff(e.x, e.y, 5, 4); fx.ice.debris(e.x, e.y, 2, 3); } else if (W.f[1 - e.i].id === 'nature') { snd.play('thwack', { k: .5 }); fx.nature.puff(e.x, e.y, 5, 3); } else if (W.f[1 - e.i].id === 'magma') { snd.play('sizzle'); fx.magma.splash(e.x, e.y, 6, 4); } else if (W.f[1 - e.i].id === 'sand') { snd.play('sandrun'); fx.sand.spray(e.x, e.y, 14, 4); } else if (W.f[1 - e.i].id === 'smoke') { snd.play('poof', { k: .7 }); fx.smoke.puff(e.x, e.y, 5, 3); } else { snd.play('wet'); fx.splash(e.x, e.y, 6, 5); } fighters[e.i].blocked = 0; note(e.i, 'Blocked'); break; } snd.play('block'); fx.burst(e.x, e.y, 14, '#ffe0b0', 5); fx.rubble(e.x, e.y, e.big ? 6 : 2, 3, { size: .5 }); fx.ring(e.x, e.y, '#ffd9a0', .9, .3); fx.smack(e.x, e.y, '#ffd9a0', e.big ? 1.1 : .7, .16, W.f[1 - e.i].face > 0 ? 0 : Math.PI); fighters[e.i].life.hit(.5); fighters[e.i].blocked = 0; fighters[e.i].rattle = .5; note(e.i, 'Blocked'); break;
    case 'guardbreak': snd.play('smash'); note(e.i, 'Block broken'); jolt(.16); fx.ring(e.x, 1.2, '#ff6a4a', 1.6, .4); fx.rubble(e.x, 1.2, 14, 5, { stone: fighters[e.i].look.stone }); break;
    case 'dash': snd.play('dash'); if (!e.air) fx.dust(e.x, 7, .4, .9, .5, tint(e.i).dust); for (let i = 0; i < 6; i++) fx.puff(e.x - e.dir * i * .16, e.y + .5 + Math.random() * 1.1, tint(e.i).spark, .5, .26, e.dir * 3, 0, true, .2); if (!e.air) for (let i = 0; i < 7; i++) fx.puff(e.x - e.dir * (.1 + i * .13), .1 + Math.random() * .35, tint(e.i).dust, .7 + Math.random() * .5, .35 + i * .04, -e.dir * (1 + Math.random() * 2.4), .5); fx.rubble(e.x, e.y + .2, 4, 3, { stone: fighters[e.i].look.stone, dir: e.dir > 0 ? 2.6 : .5, size: .5 }); break;
    case 'climb': snd.play('step'); fx.rubble(e.x, e.y + .8, 5, 2, { size: .6 }); break;
    case 'fell': snd.play('fall'); jolt(.14); note(e.i, 'Fell off'); for (let i = 0; i < 10; i++) fx.puff(e.x + (Math.random() - .5) * 1.4, -4 + Math.random() * 2, tint(e.i).spark, 1.4, .7, 0, 5, true, .4); break;
    case 'back': snd.play('back'); fx.ring(e.x, e.y + 1, tint(e.i).spark, 1.5, .5); fx.flash(e.x, e.y + 1, tint(e.i).spark, 12); break;
    // ---- the ultimate
    case 'full': snd.play('full'); note(e.i, `${ULTS[W.f[e.i].r.ult].name} ready`); fx.ring(W.f[e.i].x, W.f[e.i].y + 1.1, tint(e.i).spark, 1.6, .5); hud[e.i]?.ult.classList.add('full'); break;
    case 'ult': snd.play('ult'); say(ULTS[W.f[e.i].r.ult].name, '', 750); push(1.5); if (W.f[e.i].r.ult === 'quake') crater.color(tint(e.i).spark); fx.flash(e.x, e.y + 1.1, tint(e.i).spark, 26); fx.ring(e.x, e.y + 1.1, tint(e.i).spark, 2.6, .5); fx.burst(e.x, e.y + 1, 34, tint(e.i).spark, 6, { long: .8 }); break;
    case 'leap': snd.play('leap'); jolt(.2); fx.dust(e.x, 16, .9, 1.3, 1, tint(e.i).dust); fx.rubble(e.x, .1, 16, 6, { wide: .6 }); fx.ring(e.x, .06, tint(e.i).spark, 2.4, .45, true); break;
    case 'impact': {
      const c = tint(e.i); snd.play('impact'); slow = .3; hype = 1; jolt(1.1); push(.5); fx.flash(e.x, .6, c.spark, 40); fx.burst(e.x, .3, 60, c.spark, 11, { long: .9, dir: Math.PI / 2, spread: 3 });
      fx.dust(e.x, 34, 2.8, 2.1, 1.7); fx.rubble(e.x, .2, 60, 11, { wide: 1.8, size: 2, z: 0, deep: 1.4 }); for (const [r, t] of [[3, .4], [6, .7], [9.5, 1]]) fx.ring(e.x, .06, c.spark, r, t, true); break;
    }
    case 'escape': note(e.i, 'Escaped'); break;
    case 'jump': if (e.after) for (let i = 0; i < 8; i++) fx.puff(e.x + (Math.random() - .5) * .4, e.y + .3 + i * .16, tint(e.i).spark, .7, .26, 0, 3, true, .2); if (e.air) { snd.play('jump2'); fx.ring(e.x, e.y, tint(e.i).spark, .9, .3); for (let i = 0; i < 6; i++) fx.puff(e.x + (Math.random() - .5) * .7, e.y, tint(e.i).dust, .8, .4, (Math.random() - .5) * 2, -1.2); } else { snd.play('step'); fx.dust(e.x, 3, .3, .6, .6, tint(e.i).dust); } break;
    case 'touch': snd.play('step'); fx.dust(e.x, 3, .3, .6); break;
    case 'land': snd.play('land', { hard: e.hard }); if (e.hard) { jolt(.3); push(.5); fx.dust(e.x, 14, 1, 1.4); fx.rubble(e.x, .1, 22, 6, { wide: .6, size: 1.1 }); fx.ring(e.x, .06, tint(1 - e.i).spark, 2.6, .4, true); } jolt(.1); fx.dust(e.x, 7, .6); fx.rubble(e.x, .1, 5, 2.6, { stone: fighters[e.i].look.stone, wide: .5, size: .7 }); fighters[e.i].rattle = .8; break;
    // ---- the four powers
    case 'ability': if (e.id === 'grab') { snd.play('dash'); fx.dust(W.f[e.i].x, 4, .3, .8); } break;
    case 'rise': snd.play(e.air ? 'smash' : 'rise'); if (!e.air) { jolt(.07); fx.dust(e.x, 9, .55, 1.1); fx.rubble(e.x, .1, 12, 4.4, { wide: .5 }); } else fx.puff(e.x, e.y, '#e9d3ae', 1.2, .4); break;
    case 'throw': snd.play('throw'); push(.15); fx.dust(e.x, e.air ? 0 : 5, .4, .8); break;
    case 'smash': snd.play('smash'); jolt(e.small ? .07 : .12); fx.rubble(e.x, e.y, e.small ? 9 : 24, e.small ? 4.5 : 6, { wide: .35, size: 1.25 }); for (let i = 0; i < 5; i++) fx.puff(e.x + (Math.random() - .5) * .8, e.y + (Math.random() - .3) * .6, '#e9d3ae', 1.4, .6, Math.sign(e.vx) * .8, .5); break;
    case 'crash': snd.play('land'); jolt(.16); fx.dust(e.x, 9, .9, 1.2); fx.ring(e.x, .06, WARM, 1.9, .4, true); break;
    case 'pound': if (e.ice) { snd.play('pound'); jolt(.16); push(.3); fx.ice.erupt(e.x, .7); fx.ring(e.x, .06, tint(e.i).spark, 1.4, .35, true); break; } snd.play('pound'); jolt(.16); push(.3); fx.dust(e.x, 8, .5); fx.rubble(e.x, .1, 10, 4, { wide: .3 }); fx.ring(e.x, .06, WARM, 1.4, .35, true); break;
    case 'spike': snd.play('spike', e); jolt(e.big ? .2 : .05); if (e.big) { snd.play('smash'); fx.rubble(e.x, .2, 12, 5 + e.h, { wide: .5, size: 1.5, z: 0, deep: 1 }); fx.dust(e.x, 5, .7, 1.5, 1.4); } fx.dust(e.x, 2, .3, .8); fx.rubble(e.x, .1, 4, 3.4 + e.h * .8, { wide: .3, size: .75 }); break;
    case 'caught': snd.play('block'); fx.ring(e.x, e.y, WARM, .9, .25); note(e.i, 'Got them'); break;
    case 'slam': snd.play('quake'); jolt(.36); push(1); fx.dust(e.x, 14, 1.1, 1.3); fx.rubble(e.x, .1, 26, 6, { wide: .6, size: 1.15 }); fx.ring(e.x, .06, WARM, 2.6, .5, true); break;
    case 'mark': snd.play('warn'); break;
    case 'erupt': snd.play('quake'); jolt(.5); push(.3); hype = 1; fx.dust(e.x, 26, 1.9, 1.7, 1.4); fx.rubble(e.x, .3, 44, 9, { wide: 1.4, size: 1.6 }); fx.ring(e.x, .06, WARM, 4.2, .6, true); break;
    // ---- Water
    case 'beam': snd.play('beam'); jolt(.06); fx.splash(e.x, e.y, 14, 5); fx.ring(e.x, e.y, tint(e.i).spark, .9, .25); fx.flash(e.x, e.y, tint(e.i).spark, 12); break;
    case 'blow': snd.play('bubble'); fx.splash(e.x, e.y, 8, 2.5); fx.ring(e.x, e.y, tint(e.i).spark, .7, .25); break;
    case 'trap': snd.play('trap'); note(1 - e.i, 'Trapped them'); fx.ring(e.x, e.y, '#a6e6f8', 1.7, .35); fx.splash(e.x, e.y, 14, 4, { wide: .8, tall: .8 }); break;
    case 'pop': snd.play('pop', e); fx.splash(e.x, e.y, e.small ? 10 : 40, e.small ? 4 : 7, { wide: e.small ? .3 : 1, tall: e.small ? .3 : 1, dir: 1.57, spread: 3.1 }); fx.ring(e.x, e.y, '#cfefff', e.small ? .9 : 2, .3); if (!e.small) { jolt(.16); fx.flash(e.x, e.y, '#8fdcfa', 14); } break;
    case 'lash': snd.play('lash'); break;
    case 'yank': snd.play('wet'); fx.splash(e.x, 1.2, 10, 4); break;
    case 'surge': snd.play('wave'); fx.splash(e.x, .1, 22, 5, { wide: .6, deep: .7, dir: 1.57, spread: 1.6, size: 1.3 }); break;
    case 'under': snd.play('warn'); fx.splash(e.x, .1, 14, 4, { wide: .5, deep: .6 }); break;
    case 'breach': snd.play(e.n ? 'wave' : 'spout'); snd.play('dolphin', e); jolt(e.n ? .10 : .3); if (!e.n) { push(.3); hype = 1; fx.ring(e.x, .06, tint(e.i).spark, 2.6, .45, true); fx.flash(e.x, 1.2, tint(e.i).spark, 16); } fx.splash(e.x, .2, e.n ? 22 : 40, 8, { wide: .6, deep: .8, size: 1.4, dir: 1.57 - e.dir * .25, spread: 1.0 }); break;
    case 'engulf': snd.play('engulf'); fx.splash(e.x, e.y, 20, 6, { dir: 1.57, spread: 3.1 }); break;
    case 'splashdown': snd.play('crash'); jolt(e.hit ? .4 : .14); fx.splash(e.x, .2, e.n ? 20 : 38, 7.5, { wide: .8, deep: .9, size: 1.4, dir: 1.57, spread: 1.4 }); if (!e.n) fx.ring(e.x, .06, tint(e.i).spark, 2.8, .5, true); break;
    case 'pool': snd.play('pool'); fx.ring(e.x, .06, tint(e.i).spark, 3, .6, true); fx.splash(e.x, .1, 24, 4, { wide: 1.8, deep: 1.2 }); break;
    case 'spout': snd.play('spout'); jolt(.7); push(.5); hype = 1; slow = .45; fx.flash(e.x, 1.4, tint(e.i).spark, 34); fx.splash(e.x, .3, 80, 11, { wide: 1.2, deep: 1, size: 1.8 }); for (const [r, t] of [[3, .4], [5.5, .7]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    case 'fling': jolt(.3); push(.6); fx.splash(e.x, e.y, 40, 8, { dir: 1.57, spread: 3.1, size: 1.6 }); fx.ring(e.x, e.y, '#cfefff', 2.4, .4); break;
    // ---- Fire
    case 'ignite': snd.play('ignite'); fx.fan(W.f[e.i].x, W.f[e.i].y + 1.2, .5, { spread: .8, heat: -.25 }); break;
    case 'scald': snd.play('sizzle'); fx.fan(e.x, e.y - .1, .45, { spread: .9, heat: -.3, front: .5 }); fx.burst(e.x, e.y, 4, '#ff8a3a', 3.4, { dir: 1.57, spread: 2 }); fighters[e.i].flash = Math.max(fighters[e.i].flash, .55); jolt(.02); break;
    case 'blaze': snd.play('blaze'); jolt(.18); push(.3); hype = Math.min(1, hype + .4); fx.ring(e.x, e.y + 1, tint(e.i).spark, 1.7, .3); fx.dust(e.x, 9, .7, 1.1); fx.flash(e.x, e.y + 1, tint(e.i).spark, 22); break;
    case 'coil': snd.play('gather'); jolt(.08); fx.ring(e.x, .06 + e.y, tint(e.i).spark, 1.9, .5, true); fx.dust(e.x, 6, .7, 1); break;
    case 'dragon': snd.play('dragon'); jolt(.34); push(.4); hype = 1; fx.ring(e.x, e.y, tint(e.i).spark, 2.4, .4); fx.dust(e.x, 10, .9, 1.2); fx.flash(e.x, e.y, tint(e.i).spark, 30); break;
    case 'bite': snd.play('burst', { big: true }); jolt(.24); fx.fan(e.x, e.y, 1.9, { len: .42, z: .4, rise: .3, heat: .2 }); break;
    case 'steam': snd.play('steam'); fx.steam(e.x, e.y, e.big ? 2.4 : 1); break;
    case 'shoot': snd.play('fireball', { small: e.small }); jolt(.04); fx.fan(e.x, e.y, e.small ? .5 : .8, { dir: W.f[e.i].face > 0 ? 0 : Math.PI, spread: .7, heat: .1 }); fx.flash(e.x, e.y, tint(e.i).spark, e.small ? 6 : 10); break;
    case 'poof': snd.play('burst', { big: e.big }); jolt(e.small ? .05 : .1); fx.fan(e.x, e.y, e.big ? 2.6 : e.small ? .85 : 1.25, { len: e.big ? .5 : .36, rise: .25 }); fx.ring(e.x, e.y, '#ffb15a', e.big ? 2.4 : e.small ? .8 : 1.2, .3); break;
    case 'roar': snd.play('flames'); jolt(.08); break;
    case 'gutter': snd.play('burst'); break;
    case 'gather': snd.play('gather'); fx.dust(e.x, 5, .5, .9, .6, tint(e.i).dust); break;
    case 'sunrise': snd.play('sunrise'); fx.flash(W.f[e.i].x, W.f[e.i].y + 2.4, tint(e.i).spark, 20); break;
    case 'hurl': snd.play('throw'); snd.play('burst', { big: true }); jolt(.16); push(.2); break;
    case 'sunfall': snd.play('sunfall'); jolt(.8); push(.3); hype = 1; fx.sunfall(e.x); fx.flash(e.x, 1.2, '#ffc070', 34); fx.rubble(e.x, .2, 24, 8, { wide: 1.8, size: 1.2, z: 0, deep: 1.2 }); fx.ring(e.x, .06, '#ffa04a', 4.2, .45, true); break;
    case 'sunburst': snd.play('sunfall', { high: true }); snd.play('burst', { big: true }); jolt(1); push(.5); hype = 1; slow = Math.min(slow, .35); fx.sunburst(e.x, e.y); fx.flash(e.x, 1.6, '#ffc070', 44); fx.rubble(e.x, .3, 30, 11, { wide: 1.6, size: 1.3, z: 0, deep: 1.2 }); for (const [r, t] of [[4, .4], [7, .7]]) fx.ring(e.x, .06, '#ffa04a', r, t, true); fx.ring(e.x, e.y, '#ffd08a', 5, .5); break;
    // ---- Air
    case 'slash': snd.play('blade', { small: e.small }); fx.air.whoosh(e.x, e.y, 12, 7, { dir: W.f[e.i].face > 0 ? 0 : Math.PI, spread: .6 }); fx.flash(e.x, e.y, tint(e.i).spark, 7); jolt(.03); break;
    case 'fade': snd.play('slice'); fx.air.whoosh(e.x, e.y, 14, 5); fx.ring(e.x, e.y, tint(0).spark && '#c8fff0', .9, .25); break;
    case 'gust': snd.play('gust'); jolt(.18); push(.3); fx.air.gust(e.x, e.y, W.f[e.i].face); fx.flash(e.x + W.f[e.i].face, e.y + 1.2, tint(e.i).spark, 7); break;
    case 'sentback': note(e.i, 'Sent back'); snd.play('sentback'); fx.ring(e.x, e.y, '#d8fff4', 1.6, .35); break;
    case 'blink': snd.play('blink'); fx.air.blink(e.from[0], e.from[1], e.x, e.y); fighters[e.i].jump?.(); break;
    case 'upper': fx.air.coil(e.x + W.f[e.i].face * .6, e.y, .55, 2.3, { len: .45, open: .5, up: .8, turns: 2, thick: 1.3 }); break;
    case 'twister': snd.play('twister'); jolt(.4); push(.5); hype = 1; fx.air.whoosh(e.x, .6, 50, 9, { dir: 1.57, spread: 1.2, wide: .8, size: 1.2 }); fx.air.grit(e.x, 18, 1.3); fx.ring(e.x, .06, tint(e.i).spark, 3.2, .5, true); fx.rubble(e.x, .2, 16, 7, { wide: 1, z: 0, deep: 1 }); break;
    case 'flung': snd.play('gust'); jolt(.26); push(.5); if (e.sand) { fx.sand.spray(e.x, e.y, 70, 9); fx.sand.cloud(e.x, e.y, 7, 1, 2.4); } else fx.air.whoosh(e.x, e.y, 40, 11); fx.ring(e.x, e.y, '#d8fff4', 2.4, .4); break;
    case 'rush': snd.play('rush'); jolt(.16); push(.3); fx.air.rush(e.x, e.y, e.to); fx.flash(e.x, e.y + 1, tint(e.i).spark, 24); break;
    case 'cut': snd.play('blade', { small: true }); push(.12); fx.air.cut(e.x, e.y, e.a); fx.flash(e.x, e.y, tint(e.i).spark, 9); break;
    case 'above': snd.play('blink'); hype = 1; fx.air.coil(e.x, e.y - .6, .8, 2, { len: .5, open: .6 }); fx.air.whoosh(e.x, e.y, 24, 6); fx.flash(e.x, e.y, tint(e.i).spark, 20); break;
    case 'plunge': snd.play('rush'); fx.air.whoosh(e.x, e.y + 1, 22, 7); break;
    case 'skyfall': snd.play('skyfall'); jolt(1); push(.6); hype = 1; slow = Math.min(slow, .35); fx.air.skyfall(e.x); fx.flash(e.x, 1, tint(e.i).spark, 40); fx.rubble(e.x, .2, 34, 9, { wide: 1.2, size: 1.2, z: 0, deep: 1.1 }); for (const [r, t] of [[3.4, .4], [6.2, .65]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    // ---- Ice
    case 'shards': snd.play('icicles'); jolt(.05); fx.ice.puff(e.x, e.y, 12, 5, e.air ? {} : { dir: W.f[e.i].face > 0 ? 0 : Math.PI, spread: .8 }); fx.flash(e.x, e.y, tint(e.i).spark, 9); break;
    case 'chip': snd.play('chip'); fx.ice.debris(e.x, Math.max(.1, e.y), e.big ? 5 : 3, 3.4); fx.ice.puff(e.x, Math.max(.1, e.y), 5, 3); break;
    case 'cold': snd.play('cold'); break;
    case 'frozen': snd.play('freeze'); note(1 - e.i, 'Frozen'); jolt(.2); push(.3); slow = Math.min(slow, .5); fx.ice.erupt(e.x, .8); fx.ring(e.x, e.y + .06, '#c4f1ff', 2, .4, true); fx.flash(e.x, e.y + 1.2, '#bfeaff', 24); if (e.i === mine() && hud[1 - e.i]) note(e.i, 'Mash to get out'); break;
    case 'bloom': snd.play('icewall'); jolt(.12); fx.ice.erupt(e.x); break;
    case 'crack': snd.play('crackice'); jolt(.05); fx.ice.debris(e.x, e.y, 6, 4); fx.ice.puff(e.x, e.y, 8, 4); break;
    case 'shatter': snd.play('shatter'); if (!e.melted) { note(e.by, 'Shattered'); slow = .3; } jolt(e.melted ? .16 : .4); push(e.melted ? .2 : .8); hype = 1; fx.ice.shatter(e.x, e.y, e.melted ? .8 : 1.2); fx.flash(e.x, e.y + 1.2, '#d6f5ff', e.melted ? 14 : 30); fx.ring(e.x, e.y + 1.2, '#d6f5ff', e.melted ? 1.7 : 2.8, .4); break;
    case 'thud': snd.play('land', { hard: true }); jolt(.2); fx.dust(e.x, 8, .8, 1.1, .6, '#eef8ff'); fx.ice.debris(e.x, .2, 8, 4); break;
    case 'nip': fx.ice.puff(e.x, e.y, 6, 4, { tall: .8, wide: .4 }); if (Math.random() < .5) snd.play('chip'); fighters[e.i].flash = Math.max(fighters[e.i].flash, .4); break;
    case 'thorn': { const k = Math.min(1, e.h / 5); snd.play('thorn', { k }); jolt(e.last ? .3 : .05 + .10 * k); if (e.last) { push(.35); hype = Math.min(1, hype + .5); fx.flash(e.x + e.dir, 1.6, '#d6f5ff', 24); } fx.ice.erupt(e.x, .35 + k); if (e.big) fx.dust(e.x, 3, .6, 1.2, 1, '#eef8ff'); break; }
    case 'thornbreak': snd.play('crackice'); if (e.h > 3.4) snd.play('shatter'); jolt(.03 + e.h * .012); fx.ice.fell(e.x, e.h, !e.dir); break;
    case 'icequake': snd.play('icequake'); jolt(.75); push(.6); hype = 1; slow = Math.min(slow, .45); fx.ice.erupt(e.x, 2); fx.ice.debris(e.x, .3, 26, 9, { wide: 1, size: 1.2, deep: 1.2 }); fx.flash(e.x, .8, '#d6f5ff', 44); fx.burst(e.x, .3, 40, tint(e.i).spark, 10, { long: .8, dir: 1.57, spread: 3 }); for (const [r, t] of [[2.6, .3], [5.4, .55]]) fx.ring(e.x, .06, '#d6f5ff', r, t, true); break;
    case 'blizzard': snd.play('blizzard'); jolt(.45); push(.6); hype = 1; fx.ice.erupt(e.x, 2); fx.ice.puff(e.x, 2.2, 60, 12, { size: 1.5 }); for (const [r, t] of [[4, .4], [8, .8]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); fx.flash(e.x, 2.2, '#e2f8ff', 44); if (e.i !== mine() || M.players[1].ctl === 'p2') note(1 - e.i, 'Snowed in'); break;
    // ---- Smoke
    case 'puffring': snd.play('puffring'); jolt(.04); fx.smoke.puff(e.x, e.y, 5, 2.6, { dir: W.f[e.i].face > 0 ? 0 : Math.PI, spread: .9 }); break;
    case 'thin': snd.play('poof', { k: .5 }); fx.smoke.puff(e.x, e.y, 7, 2.2, { size: 1.2 }); break;
    case 'lob': snd.play('lob'); push(.1); fx.smoke.puff(e.x, e.y, 5, 2.4); break;
    case 'hop': snd.play('hop'); fx.dust(e.x, 3, .2, .7); fx.smoke.puff(e.x, e.y, 3, 1.6); fx.smoke.sparks(e.x, e.y, 8, .1, .1, 2.6, { g: 5 }); break;
    case 'smokeout': snd.play('smokebomb'); jolt(.26); push(.4); hype = Math.min(1, hype + .4); fx.smoke.pop(e.x, e.y); fx.flash(e.x, e.y + .2, '#ffb070', 26); fx.ring(e.x, Math.max(.06, e.y), tint(e.i).spark, 2.6, .4, e.y < .6); fx.rubble(e.x, e.y + .1, 9, 5, { size: .5 }); break;
    case 'choke': snd.play('choke'); if (e.i === mine() || M.players[1].ctl === 'p2') note(e.i, 'Choking'); break;
    case 'fume': if (Math.random() < .6) snd.play('fume'); fx.smoke.puff(e.x, e.y, 3, 1.4); fighters[e.i].flash = Math.max(fighters[e.i].flash, .3); break;
    case 'blown': snd.play('gust'); fx.smoke.puff(e.x, 1.2, 30, 9, { dir: e.dir > 0 ? .1 : Math.PI - .1, spread: .5, size: 1.8 }); break;
    case 'vapor': snd.play('vapor'); jolt(.06); push(.25); fx.smoke.fan(e.x, e.y + 1, 1.0, { heat: 1.1, dir: W.f[e.i].face > 0 ? Math.PI : 0, spread: 1.3 }); break;
    case 'condense': snd.play('condense'); fx.smoke.form(e.i, W.f[e.i].face); fx.dust(e.x, 5, .5, .9, .6, tint(e.i).dust); break;
    case 'smokedive': snd.play('smokebomb'); jolt(.32); push(.45); fx.smoke.form(e.i, 0); fx.smoke.roll(e.x, 3.2, .45, 1.2, .3); fx.smoke.fan(e.x, .3, 1.7, { dir: 1.571, spread: 1.4, glow: .5, rows: .5 }); fx.dust(e.x, 10, .9, 1.2, 1, tint(e.i).dust); fx.rubble(e.x, .1, 14, 6, { wide: .5 }); fx.ring(e.x, .06, tint(e.i).spark, 2.4, .4, true); break;
    case 'vanish': snd.play('vanish'); push(.2); fx.smoke.fan(e.x, e.y + 1.1, 1.5, { heat: 1.3, front: .95 }); fx.ring(e.x, e.y + 1.1, tint(e.i).spark, 1.5, .3); break;
    case 'shape': snd.play('shape'); break;
    case 'lastblow': snd.play('smokebomb'); jolt(.42); push(1); slow = Math.min(slow, .32); hype = 1; fx.smoke.fan(e.x, e.y, 2.3, { dir: W.f[e.i].face > 0 ? .1 : Math.PI - .1, spread: .8, glow: 1.2, heat: 1.4 }); fx.flash(e.x, e.y, '#ffb878', 30); fx.ring(e.x, e.y, tint(e.i).spark, 2.6, .4); break;
    case 'giant': snd.play('giant'); jolt(.35); push(.5); hype = 1; fx.smoke.roll(e.x, 2.8, .7, .9, 0); fx.ring(e.x, .06, tint(e.i).spark, 4, .6, true); break;
    case 'giantmark': snd.play('heave'); break;
    case 'giantslam': snd.play('giantfist', { last: e.last }); jolt(e.last ? 1.1 : .6); push(e.last ? .5 : .3); hype = 1; slow = Math.min(slow, e.last ? .32 : .55); fx.smoke.slam(e.x, e.r, e.last); fx.flash(e.x, .8, '#ffb878', e.last ? 44 : 26); fx.dust(e.x, e.last ? 26 : 12, e.r * 1.2, 1.8, 1.4, '#c4bfd2'); fx.rubble(e.x, .2, e.last ? 46 : 20, e.last ? 10 : 7, { wide: e.r * .7, size: e.last ? 1.7 : 1.2, z: 0, deep: 1.2 }); for (const [r, t] of e.last ? [[3, .4], [6, .7], [9, 1]] : [[2.6, .4]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    // ---- Nature
    case 'planted': snd.play('sprout'); jolt(.06); fx.dust(e.x, 5, .3, .8, .8); fx.rubble(e.x, .1, 4, 3, { size: .5 }); fx.nature.leaves(e.x, .2, 8, 3.5); break;
    case 'gape': snd.play('gape'); break;
    case 'snap': snd.play('chomp'); jolt(.07); fx.nature.leaves(e.x, e.y, 5, 3); fx.ring(e.x, e.y, tint(e.i).spark, .8, .2); break;
    case 'plantHurt': case 'plantDead': { const end = e.type === 'plantDead'; snd.play('thwack', { k: end ? 1.4 : .9 }); jolt(end ? .12 : .05); fx.nature.puff(e.x, e.y, end ? 26 : 9, end ? 6 : 4); fx.ring(e.x, e.y, tint(e.i).spark, end ? 1.4 : .7, .25); if (end) note(1 - e.i, 'Plant broken'); break; }
    case 'vinedrop': snd.play('rope'); fx.dust(e.x, 5, .3, .8); fx.nature.leaves(e.x, e.y + .6, 8, 2.5); break;
    case 'letgo': snd.play('jump2'); fx.nature.leaves(e.x, e.y + 2.1, 9, 3); break;
    case 'vineout': snd.play('burrow', { k: 1.2 }); jolt(.10); fx.dust(e.x, 8, .4, 1, 1); fx.rubble(e.x, .1, 9, 4, { size: .7 }); fx.nature.leaves(e.x, .2, 8, 4); break;
    case 'burrow': snd.play('burrow'); jolt(.05); fx.dust(e.x, 4, .3, .9, .9); fx.rubble(e.x, .1, 6, 3.6, { size: .55 }); fx.nature.leaves(e.x, .15, 4, 3); break;
    case 'grabbed': snd.play('rope', { k: 1.3 }); jolt(.16); push(.4); note(1 - e.i, 'Grabbed'); fx.nature.puff(e.x, e.y, 16, 5); fx.ring(e.x, e.y, tint(e.i).spark, 1.3, .3); break;
    case 'delivered': snd.play('land', { hard: true }); jolt(.18); fx.dust(e.x, 9, .7, 1.1, .8); fx.nature.leaves(e.x, .5, 10, 4); break;
    case 'sprout': snd.play('sprout', { k: 1.3 }); jolt(.08); fx.dust(e.from, 4, .3, .7); fx.nature.leaves(e.x, .2, 10, 3.5); fx.nature.petals(e.x, .3, 6, 3); break;
    case 'opened': snd.play('bloom'); jolt(.12); push(.35); hype = Math.min(1, hype + .5); fx.nature.petals(e.x, 2, 26, 5, { wide: .5, tall: .4 }); fx.flash(e.x, 2, '#ff8cc4', 26); fx.ring(e.x, 2, '#ff9ccf', 2.4, .5); fx.ring(e.x, .06, '#ff6ab0', ABILITIES.flower.r, .6, true); break;
    case 'drink': snd.play('drink'); fighters[e.i].flash = Math.max(fighters[e.i].flash, .35); if (Math.random() < .4) fx.nature.petals(e.x, e.y, 1, 2); break;
    case 'treemark': snd.play('warn'); jolt(.12); break;
    case 'treeup': snd.play('treeup'); jolt(.8); push(.4); hype = 1; slow = Math.min(slow, .5); fx.dust(e.x, 20, 1.3, 1.6, 1.4); fx.rubble(e.x, .2, 34, 8, { wide: 1, size: 1.3, deep: 1 }); fx.nature.leaves(e.x, 1.6, 40, 8, { wide: .6, tall: 1.2 }); fx.flash(e.x, 1.2, '#d6ff8c', 34); for (const [r, t] of [[2, .35], [4.5, .6]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    case 'branch': snd.play('rope'); jolt(.12); fx.nature.leaves(e.x, e.y, 14, 3); break;
    case 'shake': snd.play('rustle', { k: .7 + e.n * .08 }); jolt(.10 + e.n * .02); fx.nature.leaves(e.x, 4.7, 16, 3.5, { wide: 2.4, tall: .5, up: 0 }); break;
    case 'bigapple': snd.play('gape', { k: 1.6 }); break;
    case 'dropped': snd.play('pluck', { k: e.big ? 1.8 : 1 }); break;
    case 'splat': snd.play('splat', { k: e.big ? 1.8 : 1 }); jolt(e.big ? .8 : .10); fx.nature.splat(e.x, Math.max(.1, e.y), e.big); if (e.big) { push(.5); slow = Math.min(slow, .35); hype = 1; fx.dust(e.x, 18, 1.4, 1.5, 1.2); fx.flash(e.x, .8, '#ffd08a', 30); for (const [r, t] of [[2.4, .35], [5, .6]]) fx.ring(e.x, .06, '#ffd08a', r, t, true); } else if (e.floor) fx.dust(e.x, 2, .2, .7); break;
    // ---- Magma
    case 'lavaout': snd.play('lavafist'); jolt(.09); push(.25); fx.magma.splash(e.x, e.y, 14, 5, { dir: W.f[e.i].face > 0 ? .1 : Math.PI - .1, spread: .8 }); fx.ring(e.x, e.y, tint(e.i).spark, 1.2, .25); fx.flash(e.x, e.y, '#ff9a3c', 14); break;
    case 'lavasplat': snd.play('lavasplat', { k: e.big ? 1.3 : .8 }); jolt(e.big ? .16 : .05); fx.magma.splash(e.x, e.y, e.big ? 26 : 11, e.big ? 6.5 : 4, { wide: .25, flame: e.big ? 1.5 : .6 }); if (e.big) fx.flash(e.x, e.y, '#ff9a3c', 18); break;
    case 'magmastomp': snd.play('magmastomp'); jolt(.62); push(.45); hype = Math.min(1, hype + .5); slow = Math.min(slow, .45); fx.dust(e.x, 14, .8, 1.3, 1.3, tint(e.i).dust); fx.rubble(e.x, .1, 24, 7.5, { size: 1.1, wide: .5, deep: .5 }); fx.flash(e.x, .4, '#ff9a3c', 26); fx.burst(e.x, .2, 22, tint(e.i).spark, 8, { long: .5, dir: Math.PI / 2, spread: 2.8 }); fx.magma.stomp(e.x); break;
    case 'lavarush': { const f = W.f[e.i]; snd.play('lavarush'); jolt(.12); fx.dust(e.x, 8, .5, 1.1, 1, tint(e.i).dust); fx.magma.splash(e.x - f.face * .4, .15, 16, 5, { dir: f.face > 0 ? 2.6 : .54, spread: .5, flame: 1.4 }); fx.ring(e.x, 1, tint(e.i).spark, 1.5, .25); break; }
    case 'lavacatch': snd.play('impact'); jolt(.3); push(.9); hype = 1; slow = Math.min(slow, .5); fx.magma.splash(e.x, e.y, 14, 5, { flame: 1 }); fx.flash(e.x, e.y, '#ff9a3c', 16); break;
    case 'lavablow': { const f = W.f[e.i], both = e.n === 4, dir = both ? -Math.PI / 2 : f.face > 0 ? .1 : Math.PI - .1; snd.play('lavablow', { k: both ? 1.5 : 1 + e.n * .06 }); jolt(both ? .5 : .2 + .03 * e.n); push(both ? .7 : .3); if (both) slow = Math.min(slow, .5); fx.smack(e.x, e.y, tint(e.i).spark, both ? 1.7 : .95 + .08 * e.n, both ? .26 : .18, dir); fx.magma.splash(e.x, e.y, both ? 34 : 13, both ? 8 : 6, { dir: both ? undefined : dir, spread: .9, flame: both ? 1.8 : .8, size: both ? 1.3 : 1 }); fx.flash(e.x, e.y, '#ff9a3c', both ? 26 : 13); if (both) { fx.rubble(e.x, .1, 16, 6.5, { size: 1, wide: .5 }); fx.dust(e.x, 10, .7, 1.2, 1.1, tint(e.i).dust); fx.ring(e.x, .06, tint(e.i).spark, 2.4, .35, true); } const g = W.f[1 - e.i]; fighters[g.i].life.hit(both ? 2.4 : 1.5); break; }
    case 'geyser': snd.play('geyser'); jolt(.85); push(.8); slow = Math.min(slow, .28); hype = 1; fx.dust(e.x, 18, 1.1, 1.5, 1.6, tint(e.i).dust); fx.rubble(e.x, .2, 30, 9.5, { size: 1.3, wide: .6, deep: .6 }); fx.magma.splash(e.x, .3, 46, 11, { wide: .4, flame: 2.2, size: 1.2, up: 3 }); fx.flash(e.x, 1.2, '#ff9a3c', 40); fx.burst(e.x, 1, 34, tint(e.i).spark, 11, { long: .8, dir: Math.PI / 2, spread: 1 }); for (const [r, t] of [[2.2, .35], [4.4, .55]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    case 'volcanomark': snd.play('warn'); jolt(.08); break;
    case 'volcanoup': snd.play('volcano'); jolt(.62); push(.5); hype = 1; slow = Math.min(slow, .5); fx.dust(e.x, 22, 1.4, 1.6, 1.5, '#a5938a'); fx.rubble(e.x, .2, 34, 9, { wide: .9, size: 1.4, deep: 1 }); fx.magma.splash(e.x, 1.7, 40, 9, { wide: .4, flame: 2, z: -.6 }); fx.flash(e.x, 1.2, '#ff9a3c', 34); for (const [r, t] of [[2, .35], [4.4, .6]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    case 'spat': snd.play('spat', { k: e.rock ? 1.3 : .9 }); jolt(.05); fx.magma.splash(e.x, e.y, 9, 5, { z: -1.1, flame: .8 }); break;
    case 'spitland': snd.play('lavasplat', { k: e.rock ? 1.1 : .8 }); if (e.rock) { snd.play('smash'); fx.rubble(e.x, Math.max(.1, e.y), 9, 5, { size: 1 }); fx.dust(e.x, 5, .4, .9, .9, '#a5938a'); } jolt(e.rock ? .13 : .06); fx.magma.land(e.x, e.y, e.rock); break;
    case 'lavaslam': snd.play('impact'); snd.play('lavafloor'); slow = .3; hype = 1; jolt(1.1); push(.5); fx.flash(e.x, .7, '#ff9a3c', 46); fx.burst(e.x, .3, 50, tint(e.i).spark, 11, { long: .8, dir: Math.PI / 2, spread: 3 }); fx.dust(e.x, 22, 2.4, 1.9, 1.6, '#a5938a'); fx.rubble(e.x, .2, 44, 10, { wide: 1.6, size: 1.7, z: 0, deep: 1.4 }); fx.magma.slam(e.x); for (const [r, t] of [[3, .4], [6, .7], [9.5, 1]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    // ---- Sand
    case 'sandmark': snd.play('sandrun', { k: .7 }); break;
    case 'handsup': snd.play('handsup'); jolt(.14); for (const s of [-1, 1]) { const x = e.x + s * ABILITIES.sandclap.wide; fx.sand.spray(x, .1, 26, 5, { wide: .5 }); fx.dust(x, 5, .5, 1.1, 1, tint(e.i).dust); } break;
    case 'clapped': snd.play('sandclap'); jolt(.42); push(.5); hype = Math.min(1, hype + .5); slow = Math.min(slow, .5); fx.sand.spray(e.x, 1.3, 80, 9, { wide: .2, tall: .7 }); fx.sand.cloud(e.x, 1.3, 9, 1.1, 2.6); fx.flash(e.x, 1.4, '#ffe2a8', 24); fx.ring(e.x, 1.3, tint(e.i).spark, 2.4, .35); fx.ring(e.x, .06, tint(e.i).spark, 2.8, .45, true); break;
    case 'digin': snd.play('dig'); jolt(.12); fx.sand.spray(e.x, .1, 46, 6, { wide: .35 }); fx.sand.cloud(e.x, .3, 6, .8, 1.6); fx.rubble(e.x, .1, 6, 4, { size: .6, wide: .3 }); fx.ring(e.x, .06, tint(e.i).spark, 1.4, .3, true); break;
    case 'swell': snd.play('dig', { k: .8 }); jolt(.08); break;
    case 'popout': snd.play('sandburst'); jolt(.26); push(.35); fx.sand.spray(e.x, .1, 80, 9.5, { wide: .4, up: 3 }); fx.sand.cloud(e.x, .5, 8, .9, 3.4); fx.rubble(e.x, .1, 10, 6, { size: .8, wide: .4 }); fx.ring(e.x, .06, tint(e.i).spark, 1.9, .35, true); break;
    case 'sandspin': snd.play('twister'); jolt(.12); push(.2); fx.sand.cloud(e.x, .3, 8, .8, 1.5); break;
    case 'pitopen': snd.play('sandrun', { k: 1.4 }); jolt(.14); fx.sand.spray(e.x, .1, 30, 3.6, { wide: 1.6 }); fx.ring(e.x, .06, tint(e.i).spark, ABILITIES.quicksand.r, .5, true); break;
    case 'grit': snd.play('sandrun', { k: .5 }); fighters[e.i].flash = Math.max(fighters[e.i].flash, .4); fx.sand.spray(e.x, .1, 12, 2.6, { wide: .45 }); break;
    case 'swallowed': snd.play('gulp'); jolt(.14); push(.4); note(e.i, 'Swallowed'); fx.sand.spray(e.x, .1, 40, 4.5, { wide: .5 }); fx.sand.cloud(e.x, .2, 6, .7, 1.2); break;
    case 'spatout': snd.play('sandburst', { k: 1.3 }); jolt(.42); push(.5); slow = Math.min(slow, .5); fx.sand.spray(e.x, .2, 100, 10.5, { wide: .4, up: 3.4 }); fx.sand.cloud(e.x, .6, 10, 1, 4); fx.flash(e.x, 1, '#ffe2a8', 20); break;
    case 'wormcall': snd.play('pound'); snd.play('wormcall'); jolt(.5); push(.3); hype = 1; fx.sand.spray(e.x, .1, 60, 7, { wide: .7 }); fx.sand.cloud(e.x, .3, 9, 1.1, 1.6); fx.rubble(e.x, .1, 14, 6, { wide: .5 }); for (const [r, t] of [[2.6, .4], [6, .8]]) fx.ring(e.x, .06, tint(e.i).spark, r, t, true); break;
    case 'wormlock': snd.play('warn'); jolt(.2); break;
    case 'wormout': snd.play('wormout', { k: e.n > 1 ? 1 : 1.3 }); jolt(.8); push(.35); hype = 1; if (e.n === 1) slow = Math.min(slow, .5); fx.sand.burst(e.x, 1); fx.rubble(e.x, .2, 34, 10, { wide: 1, size: 1.4, deep: .8 }); fx.dust(e.x, 18, 1.4, 1.6, 1.6, tint(W.worm?.by ?? 0).dust); for (const [r, t] of [[2.4, .35], [5, .6]]) fx.ring(e.x, .06, '#ffe2a8', r, t, true); break;
    case 'wormin': snd.play('wormin'); jolt(.6); fx.sand.burst(e.x, .75); fx.rubble(e.x, .2, 20, 7.5, { wide: 1, size: 1.2, deep: .8 }); fx.dust(e.x, 12, 1.3, 1.5, 1.3, tint(W.worm?.by ?? 0).dust); fx.ring(e.x, .06, '#ffe2a8', 3.4, .5, true); break;
    case 'wormbite': snd.play('chomp'); snd.play('wormroar'); jolt(.5); push(.8); slow = Math.min(slow, .4); note(1 - W.worm.by, 'Bitten'); fx.sand.spray(e.x, e.y, 40, 7, { wide: .5 }); fx.flash(e.x, e.y, '#ffe2a8', 26); fx.ring(e.x, e.y, '#ffe2a8', 2, .3); break;
    case 'wormdrop': snd.play('wormroar', { k: .8 }); push(.4); slow = Math.min(slow, .55); break;
    case 'wormland': snd.play('impact'); jolt(1); push(.6); slow = Math.min(slow, .3); hype = 1; fx.sand.burst(e.x, 1.1); fx.dust(e.x, 26, 1.8, 1.8, 1.5, '#e8cf9a'); fx.rubble(e.x, .2, 40, 9.5, { wide: 1.2, size: 1.6, deep: 1 }); fx.flash(e.x, .8, '#ffe2a8', 36); for (const [r, t] of [[2.6, .35], [5.4, .6]]) fx.ring(e.x, .06, '#ffe2a8', r, t, true); break;
    case 'ko': snd.play('ko'); if (e.fell) snd.play('fall'); slow = .22; hype = 1; say('K.O.', '', 1700); fx.rubble(e.x, 1.2, 20, 6, { stone: fighters[e.i].look.stone, wide: .4 }); break;
    case 'time': snd.play('bell', { n: 3 }); say('Time', '', 1500); break;
  }
}

// ---------- input ----------
const KEYS = [{ KeyA: 'left', KeyD: 'right', KeyW: 'jump', Space: 'jump', KeyQ: 'dash', KeyE: 'ult', Mouse0: 'punch', Mouse2: 'block', KeyS: 'block', Digit1: 'a1', Digit2: 'a2', Digit3: 'a3', Digit4: 'a4' }, { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'dash', Enter: 'ult', KeyK: 'punch', KeyJ: 'block', KeyU: 'a1', KeyI: 'a2', KeyO: 'a3', KeyP: 'a4' }];
const CAPS = { p1: { dash: 'Q', ult: 'E', guard: 'R-click', a: ['1', '2', '3', '4'] }, p2: { dash: '↓', ult: 'Enter', guard: 'J', a: ['U', 'I', 'O', 'P'] } };
const keys = new Set(), touch = new Set(), tapped = new Set();   // tapped keeps very quick presses for one step
const typing = () => phase === 'fight' || phase === 'intro';
addEventListener('keydown', e => { if (e.code === 'Escape') { if (typing()) setPaused($('pause').hidden); return; } if (!typing() || paused || veil || e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS.some(k => k[e.code])) { e.preventDefault(); if (!e.repeat) { keys.add(e.code); tapped.add(e.code); } } });
// Mouse: left button punches, right button blocks while held. A tap on a touch screen also sends mouse events, so skip those.
let pointer = 'mouse'; addEventListener('pointerdown', e => { pointer = e.pointerType; if (pointer === 'touch') asTouch(); }, true);
addEventListener('mousedown', e => { if (!typing() || paused || veil || pointer !== 'mouse' || e.target.closest('button')) return; const c = 'Mouse' + (e.button === 0 && e.ctrlKey ? 2 : e.button); if (KEYS[0][c]) { e.preventDefault(); $('view').focus(); keys.add(c); tapped.add(c); } });
addEventListener('mouseup', e => { keys.delete('Mouse' + e.button); if (e.button === 0) keys.delete('Mouse2'); });
addEventListener('contextmenu', e => { if (typing()) e.preventDefault(); });
// No accidental zoom, anywhere. iPhones ignore the page's own no-zoom setting, so the gestures are stopped here as well.
// During a fight every touch belongs to the game. In menus only the second tap of a quick pair is caught, and it still counts as a press.
{ const stop = e => { if (e.cancelable) e.preventDefault(); }, hot = { passive: false, capture: true }; let lastTap = 0;
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(t, stop, hot);
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || typing()) stop(e); }, hot);
  document.addEventListener('touchstart', e => { if (e.touches.length > 1 && !typing()) stop(e); if (typing() && !paused && !e.target.closest('.pop')) { stop(e); if (e.target.closest('#pausebtn')) setPaused(true); } }, hot);
  document.addEventListener('touchend', e => { const now = e.timeStamp, quick = now - lastTap < 500; lastTap = now; if (!quick || typing() && !paused) return; const b = e.target.closest('button'), t = e.changedTouches[0]; if (!b) return stop(e); if (e.cancelable && document.elementFromPoint(t.clientX, t.clientY)?.closest('button') === b) { stop(e); b.click(); } }, hot);
  addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, { passive: false }); addEventListener('keydown', e => { if (typing() && (e.ctrlKey || e.metaKey) && ['Equal', 'Minus', 'Digit0'].includes(e.code)) stop(e); });
}
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); touch.clear(); if (typing() && !TEST && !M?.net) setPaused(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && typing() && !M?.net) setPaused(true); });
// Touch: put a thumb anywhere on the left and the stick appears under it, as in Elemental Arena, and round buttons under the right.
document.querySelectorAll('#pad button').forEach(b => { const n = b.dataset.b, off = () => { touch.delete(n); b.classList.remove('down'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* fine */ } touch.add(n); tapped.add('touch' + n); b.classList.add('down'); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, off); b.addEventListener('contextmenu', e => e.preventDefault()); });
const stick = $('stick'), base = stick.firstElementChild, knob = base.querySelector('i'); let grip = null;
function push(dx, dy) { const R = base.offsetWidth / 2 || 60, l = Math.hypot(dx, dy) / R, k = l > 1 ? 1 / l : 1, on = { left: dx < -.2 * R, right: dx > .2 * R }; knob.style.transform = `translate(${dx * k * .6}px,${dy * k * .6}px)`; for (const n in on) if (on[n]) { if (!touch.has(n)) { touch.add(n); tapped.add('touch' + n); } } else touch.delete(n); }
stick.addEventListener('pointerdown', e => { if (grip) return; e.preventDefault(); try { stick.setPointerCapture(e.pointerId); } catch { /* fine */ } const r = stick.getBoundingClientRect(), R = base.offsetWidth / 2, x = clampN(e.clientX - r.left, R + 6, Math.max(R + 6, r.width - R - 6)), y = clampN(e.clientY - r.top, R + 6, Math.max(R + 6, r.height - R - 6)); grip = { id: e.pointerId, x: x + r.left, y: y + r.top }; base.style.cssText = `left:${x - R}px;top:${y - R}px;bottom:auto`; push(e.clientX - grip.x, e.clientY - grip.y); });
stick.addEventListener('pointermove', e => { if (grip?.id === e.pointerId) push(e.clientX - grip.x, e.clientY - grip.y); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(x, e => { if (grip?.id === e.pointerId) { grip = null; push(0, 0); base.style.cssText = ''; } });
async function fullscreen() { try { if (document.fullscreenElement) return await document.exitFullscreen(); await document.documentElement.requestFullscreen(); await screen.orientation?.lock?.('landscape'); } catch { /* not offered on this phone */ } }
function readPlayer(k) {                             // k: 0 for player 1's keys, 1 for player 2's
  const o = {}, alone = M.players[1].ctl !== 'p2'; if (veil) return o;
  KEYS.forEach((map, n) => { if (alone || n === k) for (const c in map) if (keys.has(c) || tapped.has(c)) o[map[c]] = true; });
  if (k === 0) for (const n of ['left', 'right', 'block', ...BUTTONS]) if (touch.has(n) && (n !== 'punch' || Math.floor(T * 60) % 12 < 6) || tapped.has('touch' + n)) o[n] = true;   // holding punch keeps punching
  let g; try { g = [...(navigator.getGamepads?.() || [])].filter(Boolean)[k]; } catch { /* blocked */ }
  if (g) { const ax = g.axes[0] || 0; if (ax < -.4) o.left = true; if (ax > .4) o.right = true; for (const [n, b] of Object.entries({ 14: 'left', 15: 'right', 0: 'jump', 12: 'jump', 2: 'punch', 1: 'dash', 5: 'dash', 10: 'ult', 11: 'ult', 6: 'block', 3: 'a1', 4: 'a2', 7: 'a3', 13: 'a4' })) if (g.buttons[n]?.pressed) o[b] = true; }
  return o;
}

// ---------- on-screen display ----------
function buildHud() {
  const top = $('top'); top.textContent = ''; hud = [];
  M.players.forEach((p, i) => {
    const el = document.createElement('div'), caps = CAPS[p.ctl]; el.className = 'card' + (i ? ' right' : '');
    el.innerHTML = '<img class="pic" alt=""><div class="main"><div class="line"><span class="name"></span><span class="wins"></span><span class="pct">100%</span></div><div class="bar"><i class="lag"></i><i class="hp"></i></div><div class="ult"><i></i><b></b></div><div class="abil"></div></div><div class="combo"></div><div class="note"></div>';
    const q = s => el.querySelector(s), h = hud[i] = { wins: q('.wins'), pct: q('.pct'), hp: q('.hp'), lag: q('.lag'), bar: q('.bar'), combo: q('.combo'), note: q('.note'), ult: q('.ult'), ultk: q('.ult i'), chips: [] }; const uname = ULTS[W.f[i].r.ult].name; h.ult.style.setProperty('--glow', tint(i).spark); q('.ult b').innerHTML = `${uname}${caps && !thumbs ? `<kbd>${caps.ult}</kbd>` : ''}`; h.ult.classList.toggle('full', W.f[i].ult >= ULTS[W.f[i].r.ult].need); q('.pic').src = UI.face(p.stone, p.id); q('.name').textContent = name(i) + (M.net && i === mine() ? ' (you)' : '');
    [...W.f[i].r.abilities, 'dash', 'guard'].forEach((id, n) => { const d = document.createElement('div'); d.className = 'chip'; d.innerHTML = `${UI.icon(id)}<u></u><s></s>${caps && !thumbs ? `<kbd>${caps[id] || caps.a[n]}</kbd>` : ''}`; d.title = ABILITIES[id]?.name || (id === 'dash' ? 'Dash' : 'Block'); q('.abil').append(d); h.chips.push({ d, id, n, u: d.querySelector('u'), s: d.querySelector('s') }); });
    if (caps) { const g = document.createElement('div'); g.className = 'guide'; g.innerHTML = '<i></i>'.repeat(8); q('.main').append(g); h.guide = g; }
    top.append(el); if (!i) { const c = document.createElement('div'); c.id = 'clock'; c.textContent = '99'; top.append(c); }
  });
  document.querySelector('#pad [data-b=ult]').innerHTML = UI.icon(W.f[mine()].r.ult); $('pad').className = W.f[mine()].id;
  hud[mine()].chips.forEach(c => { const b = document.querySelector(`#pad [data-b=${c.id === 'guard' ? 'block' : c.id === 'dash' ? 'dash' : 'a' + (c.n + 1)}]`); if (ABILITIES[c.id]) { b.innerHTML = UI.icon(c.id); b.setAttribute('aria-label', ABILITIES[c.id].name); } b.querySelectorAll('s').forEach(x => x.remove()); b.classList.remove('wait', 'pop1'); b.style.setProperty('--p', 0); c.b2 = b; c.s2 = b.appendChild(document.createElement('s')); });
}
const drawWins = () => hud.forEach((h, i) => { h.wins.innerHTML = M.kind === 'run' || M.kind === 'test' ? '' : [0, 1].map(n => `<i class="${wins[i] > n ? 'won' : ''}"></i>`).join(''); });
function tickHud(dt) {
  W.f.forEach((f, i) => {
    const h = hud[i], v = Math.max(0, f.hp / f.max); shown[i] = lerp(shown[i], v, damp(22, dt)); if (!['hit', 'launch'].includes(f.state)) lag[i] = lerp(lag[i], v, damp(4, dt));
    h.hp.style.transform = `scaleX(${shown[i]})`; h.lag.style.transform = `scaleX(${Math.max(lag[i], shown[i])})`; const pc = v > 0 ? Math.max(1, Math.round(v * 100)) : 0; if (h.p !== pc) { h.p = pc; h.pct.textContent = pc + '%'; h.bar.classList.toggle('low', pc <= 25); }
    h.chips.forEach(c => { const guard = c.id === 'guard', cd = guard ? 0 : c.id === 'dash' ? f.dashCd : f.cds[c.n], max = c.id === 'dash' ? DASH.cd : ABILITIES[c.id]?.cd, left = Math.ceil(cd / 60), k = guard ? 1 - f.guard / GUARD.max : Math.min(1, cd / max); c.u.style.transform = `scaleY(${k})`; if (c.b2) { c.b2.style.setProperty('--p', k.toFixed(3)); const w = left > 0; if (w !== c.b2.classList.contains('wait')) { c.b2.classList.toggle('wait', w); c.b2.classList.toggle('pop1', !w); } } if (c.left !== left) { c.left = left; c.d.className = 'chip' + (left > 0 ? '' : ' ready'); c.s.textContent = left || ''; if (c.s2) c.s2.textContent = left || ''; } });
    const uk = Math.min(1, f.ult / ULTS[f.r.ult].need); if (h.uk !== uk) { h.uk = uk; h.ultk.style.transform = `scaleX(${uk})`; h.ult.classList.toggle('full', uk >= 1); if (i === mine()) { const b = document.querySelector('#pad [data-b=ult]'); b.style.setProperty('--p', 1 - uk); b.classList.toggle('full', uk >= 1); } }
    if (h.guide) { const at = nextHit(W, f); if (h.g !== at) { h.g = at; [...h.guide.children].forEach((e, n) => { e.className = n < at ? 'done' : ''; }); } }
  });
  const s = Math.max(0, Math.ceil(W.clock / 60)); if (hud.s !== s) { hud.s = s; $('clock').textContent = s; }
}

// ---------- menus ----------
const muted = () => $('mute').getAttribute('aria-pressed') === 'true';
function mute() { const m = !muted(); $('mute').setAttribute('aria-pressed', m); $('mute').textContent = m ? 'Sound off' : 'Sound on'; snd.setMuted(m); }
UI.init({
  muted, mute, touch: () => document.documentElement.classList.contains('touch'), quality, setQuality, full: document.documentElement.requestFullscreen ? fullscreen : null, sound: k => { snd.startAudio(); snd.play(k); },
  stage: stageMenu, mix: mixUp, buttons: top => realm.buttons(top), hover: id => realm.hover(id), picked: i => { proud[i] = 0; realm.burst(.35); }, toast: t => toast(t),
  async copy() { const url = location.origin + location.pathname + '#' + net.N.code; try { if (document.documentElement.classList.contains('touch') && navigator.share) await navigator.share({ title: 'Boulder Brawl', text: 'Fight me in Boulder Brawl. The code is ' + net.N.code, url }); else { await navigator.clipboard.writeText(url); toast('Link copied. Send it to your friend.'); } } catch (e) { if (e.name !== 'AbortError') toast('Copying didn\'t work here. The code is all they need.'); } },
  start(kind) { if (kind === 'run') Object.assign(run, { n: 0, hp: 1 }); startMatch(plan(kind)); },
});
$('again').addEventListener('click', () => { if (!M.net) return startMatch(M.kind === 'run' ? plan('run') : M); $('again').disabled = true; $('again').textContent = 'Waiting for your friend'; net.wantAgain(); }); $('relobby').addEventListener('click', net.toLobby); $('tolab').addEventListener('click', () => { toMenu(); UI.show('lab'); }); $('resume').addEventListener('click', () => setPaused(false)); $('pausebtn').addEventListener('click', () => setPaused(true)); $('mute').addEventListener('click', mute); document.querySelectorAll('.tomenu').forEach(b => b.addEventListener('click', () => (M?.net ? net.leave() : toMenu())));

// ---------- a friend, over the internet ----------
const kinds = w => Object.entries(makeWorld(M.players)).every(([k, v]) => Array.isArray(v) === Array.isArray(w[k]) && typeof v === typeof w[k] || v === null || w[k] === null && k === 'winner');
net.init({
  changed: () => { if (phase === 'menu' && !startMatch.on) UI.changed(); }, pinged: () => UI.pinged(), met: () => { snd.play('bell', { n: 1 }); },
  start: m => startMatch({ kind: 'net', net: true, key: m.key, map: m.map, level: 'easy', mine: m.mine, players: m.players.map((p, i) => ({ ...p, ctl: i === m.mine ? 'p1' : 'net' })) }),
  gone(note, fight) { if (fight) { toMenu(); UI.toRoom(); } else UI.changed(); if (note && fight) toast(note); },
  lobby() { toMenu(); UI.toRoom(); }, again() { if (phase === 'over' && !$('again').disabled) $('again').textContent = 'Rematch? They want one'; },
  // which buttons they have down. Someone still finishing a round that is over here may need the last of mine again
  keys(m) { const d = [D, old].find(d => d && d.key === m.k); if (!d) return; d.hear(m); if ((d !== D || phase !== 'fight') && m.a < d.mine.length) net.sayKeys(d.packet()); if (document.hidden) unseen(); },
  help: () => { if (D) net.sendWorld(D.key, D.n, W); },
  world(key, n, w) { if (D?.key !== key || phase !== 'fight' || !w?.f || w.f.length !== 2 || !w.f.every((f, i) => f.id === M.players[i].id && [f.x, f.y, f.hp].every(Number.isFinite)) || !kinds(w)) return; const v = D.offer(n, w); if (v) W = v; },
});
/** A page in the background gets no pictures to draw, but the other player must not have to wait for it. */
function unseen() { const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); if (!M?.net || dt < .012) return; last = t; advance(dt); }
setInterval(() => { if (document.hidden) unseen(); }, 250);

// ---------- camera ----------
const SNOWY = new THREE.Color('#a9c8ee'), cam = { x: 0, y: 1.6, z: 9, ty: 1.15, sx: 0, sy: 0 };
function tickCamera(dt) {
  const menu = phase === 'menu', tan = Math.tan(camera.fov * Math.PI / 360), wide = camera.aspect > 1; let x, y, z, ty, sx = 0, sy = 0;
  if (menu) {
    frameMenu(); z = menuCam.z; x = calm ? 0 : Math.sin(T * .22) * .12; y = 1.02 + z * .045; ty = 1.02; sy = menuCam.sy;
  } else {
    // wide enough for both of them, tall enough for whoever is in the air (or the mountain) to stay clear of the health bars, low enough to see the edge of the stage
    const F = W.f.filter(f => f.state !== 'ko' || !W.live && f.y > -1), big = W.crater && W.crater.t < 110 || W.f.some(f => f.state === 'ult' && f.r.ult === 'quake' && f.t > 30), xs = F.length ? F.map(f => clampN(f.x, -10, 10)) : [0]; if (big) xs.push(-RULES.edge + .4, RULES.edge - .4); if (F.length) for (const c of W.crowns) if (c.t < 34) xs.push(Math.max(-RULES.edge, c.x - 3.6), Math.min(RULES.edge, c.x + 3.6)); if (F.length) for (const q of W.pods) if (q.leg === 1 || q.k < 80) xs.push(-RULES.edge + .5, RULES.edge - .5); if (W.tree && !W.tree.out) xs.push(Math.max(-RULES.edge, W.tree.x - 3.3), Math.min(RULES.edge, W.tree.x + 3.3)); if (F.length && W.lake) xs.push(-RULES.edge + .6, RULES.edge - .6); if (F.length && W.worm && !W.worm.over) { xs.push(clampN(W.worm.x, -8, 8)); if (W.worm.hx !== undefined && !W.worm.back) xs.push(clampN(W.worm.hx - .8, -8, 8), clampN(W.worm.hx + .8, -8, 8)); } if (F.length) for (const p of W.peaks) if (p.up < 60) xs.push(Math.max(-RULES.edge, p.x - 1.4), Math.min(RULES.edge, p.x + 1.4)); if (F.length) for (const m of W.arms) xs.push(clampN(m.x + m.dir * .6, -7, 7)); if (F.length) for (const q of W.dragons) if (q.go) xs.push(clampN(q.x, -9, 9));
    const L = Math.min(...xs) - .5, R = Math.max(...xs) + .5, low = Math.max(-5, Math.min(-1.05, ...F.map(f => f.y - .7)));
    const tall = Math.max(2.3, ...F.map(f => 2.3 + (f.state === 'ult' ? f.y * 1.12 : f.state === 'bubble' ? f.y + .35 : f.state === 'launch' ? f.y * .9 : Math.max(0, f.y - .5) * .8) + (f.state === 'ability' && f.air ? 1.5 : 0)), ...W.hills.map(h => h.h * .95), ...W.pods.map(q => q.leg === 1 || q.k < 80 ? 3.9 : 0), ...W.dragons.map(q => Math.max(...q.path.map(p => p[1])) + 1.1).map(h => Math.min(4.8, h)), ...W.suns.map(s => s.y + s.R * 1.08), ...W.f.map(f => f.state === 'ult' && f.r.ult === 'sun' && f.t < ULTS.sun.at ? 3.4 + Math.min(4.3, f.t * .06) : 0), W.pool?.up ? 4.7 : 0, W.tree && W.tree.out < 24 ? W.tree.up ? 6.0 : 4 : 0, W.flowers.some(q => q.t < ABILITIES.flower.open + ABILITIES.flower.time) ? 3.7 : 0, W.swings.some(s => !s.free) ? 4.1 : 0, W.twisters.some(q => q.up) ? 4.6 : 0, W.dusts.some(q => q.k > .2 && q.t < ABILITIES.sandtwist.life - 40) ? 3.9 : 0, W.peaks.some(p => p.up && p.up < ABILITIES.volcano.life) ? 4.4 : 0, W.worm && W.worm.legs.length && !W.worm.over ? Math.max(4.4, (W.worm.hy || 0) + 1.5) : 0, ...W.crowns.map(c => c.t > 4 && c.t < 60 ? 5.2 : 0), ...W.lines.map(l => l.ab === 'glacier' && l.list.length ? Math.min(4.2, l.list.at(-1).top + .3) : 0), W.f.some(f => f.state === 'ult' && f.r.ult === 'blizzard') ? 3.2 : 0, W.titan && W.titan.out < 30 ? 2.6 + Math.min(3.4, W.titan.t * .07) : 0, ...W.f.map(f => f.state === 'ult' && f.r.ult === 'skybreaker' && f.swept === 'hit' ? 5.2 : 0)), high = (tall - low) / (W.f.some(f => f.state === 'ult' && f.r.ult === 'quake') ? .74 : W.f.some(f => f.state === 'bubble') ? .76 : .8), narrow = camera.aspect < 1;
    z = Math.max(7.4, (R - L + (narrow ? 1.3 : 2.9)) / 2 / tan / camera.aspect, high / 2 / tan); x = (L + R) / 2;
    if (z > (narrow ? 36 : 30)) { z = narrow ? 36 : 30; const half = z * tan * camera.aspect - 1; const own = W.f[mine()]; x = clampN(x, own.x - half, own.x + half); }        // too far apart for a tall phone screen: stay with whoever plays here
    ty = low + high / 2; y = ty + .55 + (z - 7) * .06; z *= 1 - punchIn * .13;
  }
  const k = menu && layout.screen !== menuCam.was ? 1 : damp(menu ? 7 : 8, dt); menuCam.was = menu ? layout.screen : ''; for (const [n, v] of Object.entries({ x, y, z, ty, sx, sy })) cam[n] = lerp(cam[n], v, k);
  const s = calm ? 0 : shake, j = () => (Math.random() - .5) * s; camera.position.set(cam.x + j(), cam.y + j(), cam.z); camera.lookAt(cam.x * (menu ? .4 : 1) + j() * .5, cam.ty, 0); if (arena && !inMenu) { const [n, m] = arena.fog.slice(1), d = Math.max(0, cam.z - 9); const K = fx.snow.air; scene.fog.near = lerp(n + d, cam.z + 1.2, K * .9); scene.fog.far = lerp(m + d, cam.z + 24, K * .9); scene.fog.color.set(arena.fog[0]).lerp(SNOWY, K * .85); arena.group.position.set(j() * .3, j() * .25, arena.home); }
  const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, cam.sx * w, cam.sy * h, w, h); if (menu) realm.shift(cam.sy);
}

/** A controller moves through the menus: stick or D-pad, A to press, B to go back. */
let padWas = '', padAt = 0, padSeen = 0; const nav = { l: () => UI.move(-1, 0), r: () => UI.move(1, 0), u: () => UI.move(0, -1), d: () => UI.move(0, 1), a: () => { const b = document.activeElement; if (b?.matches?.('button')) b.click(); else UI.move(0, 1); }, b: () => { if (phase === 'menu' && UI.now() !== 'home') UI.back(); } };
function padMenu() {
  let g; try { g = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch { /* blocked */ } if (!g) { padWas = ''; return; } const on = i => g.buttons[i]?.pressed, x = g.axes[0] || 0, y = g.axes[1] || 0, now = on(0) ? 'a' : on(1) ? 'b' : on(14) || x < -.6 ? 'l' : on(15) || x > .6 ? 'r' : on(12) || y < -.6 ? 'u' : on(13) || y > .6 ? 'd' : '', t = performance.now(), fresh = t - padSeen > 250; padSeen = t; if (fresh) { padWas = now; padAt = t + 600; return; }     // a button still held from the fight doesn't count
  if (now !== padWas) { if (now) nav[now](); padAt = t + 420; padWas = now; } else if (now && 'lrud'.includes(now) && t > padAt) { nav[now](); padAt = t + 130; }
}

// ---------- main loop ----------
let last = 0, acc = 0, rollAt = 0, sprayAt = 0, crackAt = 0, galeAt = 0, flapAt = 0; const root = new THREE.Vector3(), tip = new THREE.Vector3();
const swinging = f => f.state === 'ult' && f.t >= ULTS[f.r.ult].drop - 2 && f.t < ULTS[f.r.ult].land + 3 || f.state === 'attack' && f.t >= f.move.startup * .75 && f.t < f.move.startup + 7 || f.state === 'ability' && ((f.ab === 'spikes' || f.ab === 'glacier') && f.t > 8 && f.t < 22 || f.ab === 'icequake' && f.t > 19 && f.t < 30 || f.ab === 'tunnel' && !f.gone && f.t > 10 && f.t - f.last < 9 || f.ab === 'sandtwist' && f.t > 13 && f.t < 24 || f.ab === 'lavastomp' && f.t > 12 && f.t < 20 || f.ab === 'lavacombo' && (f.caught || f.t > 11) || f.caught && f.t > 24 && f.t < 36);
/** Practice: no clock, fast recharge, and the target patches itself up. */
function practice() { const [f, o] = W.f; W.clock = 99 * 60; f.cds = f.cds.map(c => Math.max(0, c - 5)); f.ult = Math.min(ULTS[f.r.ult].need, f.ult + 4); f.hp = f.max; if (o.hp < o.max * .2 || o.hp < o.max && W.frame - (o.lastHit || 0) > 100) o.hp = o.max; }
/** After the slam the ground keeps shaking for a while. In the air his fists burn. */
function tremble(dt) {
  const q = W.crater; if (q && q.t < 110) { shake = Math.max(shake, .24 * (1 - q.t / 110)); if (Math.random() < dt * 12) fx.dust((Math.random() - .5) * 11, 1, .3, 1.2, .7); }
  W.f.forEach((f, i) => { if (f.state !== 'ult' || f.t < 6 || f.t > (f.r.ult === 'orchard' ? 58 : f.r.ult === 'sandworm' ? 40 : ULTS[f.r.ult].land + 6)) return; for (const s of ['N', 'F']) { fighters[i].tip(tip, 'fist', s); fx.puff(tip.x, tip.y, tint(i).spark, .7 + Math.random() * .5, .22, 0, 0, true, tip.z); } });
}
/** The dust and the sound of his feet: running, landing, skidding to a stop. And of his fists, when he is bored. */
function feet(r, f, i) {
  for (const [what, k] of r.life.cues.splice(0)) {
    const g = f.x, y = .06 + ground(f.x), hue = tint(i).dust;
    if (what === 'step') { snd.play('step'); fx.puff(g - f.face * .25, y, hue, k ? .75 : .5, .42, -f.vx * 12, .5); if (k) { fx.puff(g - f.face * .5, y + .06, hue, .55, .5, -f.vx * 20, .7); if (Math.random() < .5) fx.rubble(g - f.face * .3, y, 1, 1.8, { size: .35, dir: f.face > 0 ? 2.5 : .6, spread: .4 }); } }
    if (what === 'land') { snd.play('step'); for (const s of [-1, 1]) for (let n = 0; n < 2 + 2 * k; n++) fx.puff(g + s * (.2 + .1 * n), y, hue, .55 + .4 * k, .34 + .1 * n, s * (1.6 + 1.6 * k), .35); if (k > .7) { fx.ring(g, y, hue, .7 + .6 * k, .25, true); fx.rubble(g, y, 3, 2 + k, { size: .45, wide: .4 }); shake = Math.max(shake, .03 * k); } }
    if (what === 'skid') { snd.play('dash'); for (let n = 0; n < 6; n++) fx.puff(g + k * (.35 + .08 * n), y, hue, .5 + .1 * n, .3 + .05 * n, k * (2.4 - .3 * n), .4 + .1 * n); fx.rubble(g + k * .5, y, 3, 2.6, { size: .4, dir: k > 0 ? .5 : 2.6, spread: .5 }); }
    if (what === 'clap') { snd.play('step'); r.tip(tip, 'fist', 'N'); fx.burst(tip.x, tip.y, 6, tint(i).spark, 2.6, { long: .2 }); fx.rubble(tip.x, tip.y, 3, 1.6, { stone: r.look.stone, size: .35 }); fx.puff(tip.x, tip.y, hue, .5, .3, 0, .3); r.rattle = Math.max(r.rattle, .35); }
  }
}
function decay(dt) { shake *= Math.exp(-7 * dt); punchIn *= Math.exp(-5 * dt); hype *= Math.exp(-.9 * dt); }
const cheer = () => { const f = W.f[W.winner]; if (f?.state === 'idle' && f.y === 0) { f.state = 'win'; f.t = 0; } };
function advance(dt) {
  T += dt; SHARED.uTime.value = T; slow = lerp(slow, 1, damp(slow < .5 ? .9 : 3, dt)); const sdt = dt * slow * (D && phase === 'fight' ? D.pace : 1);
  if (phase === 'menu') {
    tickCamera(dt); realm.tick(dt, calm); if (mix) tickMix(dt); else fighters.forEach((r, i) => {
      const x = menuCam.xs?.[i] || 0, f = standing(0, i ? -1 : 1), bob = calm ? 0 : Math.sin(T * .9 + i * 2) * .035, pop = Math.max(0, 1 - proud[i] / .28); proud[i] += dt; if (proud[i] < 1.5) { f.state = 'win'; f.t = proud[i] * 60; }
      r.spinY = layout.screen === 'moves' ? .8 + Math.sin(T * .5) * .5 : (i ? -1 : 1) * (layout.screen === 'home' ? .42 : .5); r.show(f, dt, x, bob + pop * pop * .7); const s = realm.stands[i]; s.position.set(x, bob, 0); s.rotation.y = .1 * Math.sin(T * .3 + i);
    }); realm.stands.forEach((s, i) => { s.visible = i < fighters.length; });
    fighters.forEach(r => { if (r.life.cues.splice(0).some(c => c[0] === 'clap')) { r.tip(tip, 'fist', 'N'); fx.burst(tip.x, tip.y, 6, ELEMENTS[r.look.id || 'earth'].colors.spark, 2.4, { long: .2 }); r.rattle = Math.max(r.rattle, .35); } }); trails.forEach(t => t.tick(false)); fx.drawPowers(W, dt); crater.show(W, dt, ULTS.quake); fx.tick(dt); decay(dt); tapped.clear(); padMenu(); return;
  }
  if (phase === 'intro' && (wait -= dt) <= 0) { phase = 'fight'; say('Fight', '', 700); snd.play('bell'); }
  if (phase === 'fight') {
    acc += sdt; let guard = 6, stuck = false;
    while (acc >= 1 / 60 && guard--) {
      if (D) { D.press(pack(readPlayer(0))); tapped.clear(); if (!D.ready) { acc = Math.min(acc, 1 / 60); stuck = true; break; } }
      acc -= 1 / 60; prev = W.f.map(f => [f.x, f.y]); let ev;
      if (D) [W, ev] = D.step(W); else { const inp = M.players.map((p, i) => brains[i] ? brains[i](W, i) : p.ctl === 'dummy' ? {} : readPlayer(p.ctl === 'p2' ? 1 : 0)); tapped.clear(); if (M.kind === 'test') practice(); ev = [...step(W, inp)]; }
      ev.forEach(onEvent); if (!W.live && !W.done) { W.done = true; wait = 2.6; if (D) W.end = D.n + 110; }
      if (D && W.done) { if (D.n >= W.end - 70) cheer(); if (D.n >= W.end) { endRound(); acc = 0; break; } }      // online, both sides must end the round on the same step
    }
    if (guard < 0) acc = 0;
    if (D && phase === 'fight') { D.wait(stuck, dt * 1000); $('busy').hidden = D.waiting < 700; $('busy').textContent = D.waiting < 700 ? 'Loading…' : 'Waiting for your friend…'; }
    if (W.done && !D) { wait -= dt; if (wait < 1.7) cheer(); if (wait <= 0) endRound(); }
  } else { acc = 0; prev = W.f.map(f => [f.x, f.y]); }
  if (D && (phase === 'fight' || phase === 'intro') && performance.now() - sentAt > 14) { sentAt = performance.now(); net.sayKeys(D.packet()); }
  const hold = W.stop > 0, k = hold || phase !== 'fight' ? 1 : Math.min(1, acc * 60);
  W.f.forEach((f, i) => {
    const r = fighters[i]; r.spinY = f.state === 'win' ? lerp(r.spinY || 0, f.face * .8, damp(5, dt)) : 0; r.show(f, hold ? sdt * .25 : sdt, lerp(prev[i][0], f.x, k), lerp(prev[i][1], f.y, k) + fx.magma.lift(i) - (f.sunk || 0) * 1.3 + (f.y >= 0 ? ground(f.x) * Math.max(0, 1 - f.y / 1.2) : 0), k); r.root.updateMatrixWorld(true);
    feet(r, f, i); if ((f.state === 'launch' || f.state === 'ko') && Math.hypot(f.vx, f.vy) > .1 && Math.random() < dt * 60) { fx.puff(f.x + (Math.random() - .5) * .3, f.y + 1 + (Math.random() - .5) * .4, '#d8cdbb', .9, .5, 0, .2, false, -.2); if (Math.random() < .5) fx.puff(f.x, f.y + 1, tint(1 - i).spark, .8, .2, 0, 0, true, -.1); }
    const on = swinging(f), m = f.state === 'attack' ? f.move : null, side = m && m.step % 2 === 0 ? 'F' : 'N'; if (on) { r.tip(tip, 'fist', side); r.tip(root, 'fa', side); root.lerp(tip, .45); } trails[i].tick(on, root, tip, f.state + f.ab + (m ? m.step + m.kind : ''), m ? [.75, .85, 1.1, 1.35, .75, .85, 1.1, 1.4][m.step] || 1.1 : 1);
    r.mirror?.forEach(m => { m.visible = wetness() > 0 && f.y >= 0 && over(W, f.x); });
    if (f.hp / f.max < .3 && f.y > -4 && Math.random() < dt * 5) { fx.puff(f.x - f.face * .1, 1.35 + f.y, '#8d8478', .6, 1.1, (Math.random() - .5) * .3, .6, false, -.15); if (Math.random() < .5) fx.rubble(f.x, 1.1 + f.y, 1, .8, { stone: r.look.stone, size: .5 }); }
    if (f.state === 'ability' && f.ab === 'grab' && !f.caught && f.t > 4 && f.t < 26 && Math.random() < dt * 50) fx.dust(f.x - f.face * .3, 1, .2, .9);
  });
  if (W.rocks.some(r => !r.held && !r.air) && T > rollAt) { rollAt = T + .09; snd.play('roll'); }
  if (W.beams.some(b => b.t > 6) && T > sprayAt) { sprayAt = T + .12; snd.play('spray'); shake = Math.max(shake, .035); } if (W.twisters.some(q => q.up)) { shake = Math.max(shake, .07); if (T > galeAt) { galeAt = T + .42; snd.play('howl', { k: Math.max(...W.twisters.map(q => q.k)) }); } } if (W.jets.length) shake = Math.max(shake, .045); if (W.titan && !W.titan.out) shake = Math.max(shake, .05); if (W.bombs.length && T > sprayAt) { sprayAt = T + .10; snd.play('crackle', { k: .8 }); } if ((W.fires.length || W.lavas.length || W.f.some(f => f.burn > 0)) && T > crackAt) { crackAt = T + .16; snd.play('crackle', { k: W.fires.length ? 1 : .6 }); } if (W.suns.some(s => s.go)) shake = Math.max(shake, .09); if (W.dragons.some(q => q.go)) { shake = Math.max(shake, .05); if (T > flapAt) { flapAt = T + .30; snd.play('flames'); } } if (W.pods.some(q => q.leg === 1 && q.k > 50) && T > flapAt) { flapAt = T + .22; snd.play('wet'); } if (W.pool) shake = Math.max(shake, W.pool.up ? .16 : .05); if (W.dusts.some(q => q.k > .3)) { shake = Math.max(shake, .05); if (T > galeAt) { galeAt = T + .42; snd.play('howl', { k: .7 }); } } if (W.lake || W.ripples.length || W.geysers.length || W.peaks.some(p => p.up && p.up < ABILITIES.volcano.life)) { shake = Math.max(shake, W.lake ? .04 : .06); if (T > flapAt) { flapAt = T + .34; snd.play('lavabubble', { k: W.lake ? 1 : .7 }); } } if (W.moles.some(m => m.ph < 2) || W.pits.some(q => q.in)) { shake = Math.max(shake, .035); if (T > rollAt) { rollAt = T + .11; snd.play('sandrun', { k: .6 }); } } if (W.worm && !W.worm.over) { shake = Math.max(shake, .10); if (T > flapAt) { flapAt = T + .30; snd.play('wormmove'); } }
  if (W.storm && W.storm.t < ULTS.blizzard.time) { shake = Math.max(shake, .045); if (T > galeAt) { galeAt = T + .42; snd.play('howl', { k: 1.3 }); } if (W.storm.by !== mine() && M.players[1].ctl !== 'p2') fx.snow.eyes = calm ? .7 : 1; else fx.snow.eyes = M.players[1].ctl === 'p2' ? .6 : .22; }
  { const two = M.players[1].ctl === 'p2', me = W.f[mine()]; fx.smoke.eyes = W.live && (two ? W.f[0].murk > 0 || W.f[1].murk > 0 : me.murk > 0) ? two ? .62 : 1 : 0; }       // smoke on the screen of whoever stands in it
  fx.drawPowers(W, sdt, fighters, camera.aspect); crater.show(W, sdt, ULTS.quake); tremble(sdt); arena?.update?.(T, dt, hype); fx.tick(sdt); decay(sdt); tickCamera(dt); tickHud(dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
  if (!paused) advance(dt); else padMenu(); if (phase === 'over') padMenu(); draw(); if (phase === 'menu' ? realm.pace(raw) : !paused) pace(raw);
}

// ---------- start ----------
try {
  const bar = k => { $('loadbar').style.transform = `scaleX(${k})`; };
  await Promise.all([rocks, loadAssets(renderer, opts.small, k => bar(k * .6)), Promise.race([document.fonts.load('800 40px "Saira Extra Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {})]);
  fx = makeFx(scene, opts.small, renderer); crater = new Crater(scene); trails = [0, 1].map(() => new Trail(scene, ELEMENTS.earth.colors.trail)); realm = new Realm(renderer, scene, camera, opts.small); mixer = makeMixer({ scene, fx, realm, swirl, snd, small: opts.small }); { const r = new RoomEnvironment(); menuEnv = pmrem.fromScene(r, .04).texture; r.dispose?.(); } resize(); bar(.8); dress(); phase = 'menu'; document.body.className = 'menu'; UI.show('home', false); bar(1); document.fonts.ready.then(() => { realm.places = null; if (phase === 'menu' && UI.now() === 'home') UI.draw(); });
  const code = /^#([a-z]{5})$/i.exec(location.hash)?.[1]; if (code) { history.replaceState(null, '', location.pathname + location.search); if (net.here) { UI.show('multi'); UI.joinRoom(code); } }       // a friend's link
  // ?try=smoke: straight into practice with an element, also one you have not mixed yet. ?try=earth&vs=smoke: a fight against one. It unlocks nothing
  const ask = k => { const id = new URLSearchParams(location.search).get(k); return id && Object.hasOwn(ELEMENTS, id) ? id : null; }, test = ask('try'), against = ask('vs');
  if (test) { const m = plan('test'), [a, b] = m.players; a.id = test; b.id = against || (test === 'earth' ? 'water' : 'earth'); if (b.stone === a.stone) b.stone = a.stone === 'clay' ? 'slate' : 'clay'; if (against) b.ctl = 'bot'; startMatch(m); }
  // a new version of the page reloads it: carry on with the fight that was going on
  try { const d = JSON.parse(sessionStorage.getItem('bb-back')); sessionStorage.removeItem('bb-back'); if (d?.m?.players && MAPS[d.m.map]) { Object.assign(run, d.run); startMatch(d.m, d); } } catch { /* fine */ }
  const hot = window.claude?.hot; hot?.snapshot?.(() => M && !M.net && phase !== 'over' ? { m: M, wins, round, run } : {}); hot?.ready?.(d => { if (d?.m?.players) { Object.assign(run, d.run); startMatch(d.m, d); } });
  if (TEST) window.game = { advance, draw, scene, camera, renderer, S, UI, plan, startMatch, toMenu, onEvent, fx, ELEMENTS, lower, get composer() { return composer; }, get crater() { return crater; }, get arena() { return arena; }, realm, proud, faceOff, get layout() { return layout; }, dress, set inMenu(v) { inMenu = v; dress(); }, get W() { return W; }, get D() { return D; }, net, get M() { return M; }, get phase() { return phase; }, get fighters() { return fighters; }, brain: (i, l) => { brains[i] = l && makeBot(l); }, get tier() { return tier; }, set tier(t) { tier = t; fixed = true; resize(); }, set auto(v) { fixed = !v; } };
  else requestAnimationFrame(t => { last = t; frame(t); });
} catch (e) { console.error(e); $('loadmsg').textContent = 'The game could not start. It needs a browser with 3D graphics (WebGL) and a working connection. Reload to try again.'; }
