// Every button and every sign in the menus is a piece of the big boulder: a jagged slab with chipped edges, lit from the top left.
// Point at one and it lifts and leans, light runs out from the pointer through its cracks, and bits of its element fly off.
import { GLOW, inset, rand } from './realm.js';

const { min, max, round, floor, random: R, PI, hypot } = Math, clamp = (v, a, b) => min(b, max(a, v)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const picture = src => { const i = new Image(); i.src = src; return i.decode().then(() => i, () => null); };
let rock = null, veins = null;
export const ready = Promise.all([picture('assets/rock.webp'), picture('assets/veins.webp')]).then(([a, b]) => { rock = a; veins = b; });
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };

// ---------- the shape ----------
/** A jagged outline around a box, clockwise. sides: the sides that are a crack shared with a neighbour, {seed, dir, amp, gap}. */
function outline(w, h, seed, { amp = clamp(h * .06, 1.2, 6), cut = clamp(min(w, h) * .22, 4, 20), sides = {} } = {}) {
  let k = 0; const r = () => rand(seed + ++k * 1.37), side = (name, len) => {
    const s = sides[name]; if (s) return Array.from({ length: 5 }, (_, i) => [(i + .7 + rand(s.seed * 9.1 + i) * .6) / 6 * len, s.gap + s.dir * (rand(s.seed * 5.3 + i * 2.7) * 2 - 1) * s.amp]);
    const n = len > 64 ? max(1, round(len / 95)) : 0; return Array.from({ length: n }, (_, i) => [(i + 1 + (r() - .5) * .55) / (n + 1) * len, r() * amp]);
  }, edge = name => sides[name] ? sides[name].gap : r() * amp * .6, c = (a, b) => sides[a] || sides[b] ? 4 : cut * (.45 + r() * .75), out = [];
  const T = side('T', w), Q = side('R', h), B = side('B', w).reverse(), L = side('L', h).reverse();
  out.push([edge('L') + c('T', 'L'), edge('T')], ...T, [w - edge('R') - c('T', 'R'), edge('T')], [w - edge('R'), edge('T') + c('T', 'R')], ...Q.map(([t, o]) => [w - o, t]), [w - edge('R'), h - edge('B') - c('B', 'R')], [w - edge('R') - c('B', 'R'), h - edge('B')], ...B.map(([t, o]) => [t, h - o]), [edge('L') + c('B', 'L'), h - edge('B')], [edge('L'), h - edge('B') - c('B', 'L')], ...L.map(([t, o]) => [o, t]), [edge('L'), edge('T') + c('T', 'L')]);
  return out;
}
const trace = (x, P, back) => { (back ? [...P].reverse() : P).forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); }, path = (x, P) => { x.beginPath(); trace(x, P); }, ringPath = (x, P, Q) => { x.beginPath(); trace(x, P); trace(x, Q, true); };
/** The slanted strip between two outlines. in: it leans away from us, like the edge of a window. */
function chamfer(x, A, B, into, k = 1) {
  A.forEach((a, i) => { const j = (i + 1) % A.length, b = A[j], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], s = (n[0] * -.5 + n[1] * -.87) * (into ? -1 : 1); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.lineTo(...B[j]); x.lineTo(...B[i]); x.closePath(); x.fillStyle = s > 0 ? `rgba(255,250,240,${(.32 * s + .02) * k})` : `rgba(6,7,14,${(.12 - .5 * s) * k})`; x.fill(); });
}

// ---------- the picture ----------
const PAD = 16;
/** Three layers: the stone, the light along its edges, and the light in its cracks. */
function paint({ w, h, seed, els, win, tone, sides }) {
  const pr = min(2, max(1, devicePixelRatio || 1), Math.sqrt(1.1e6 / (w * h))), W = w + 2 * PAD, H = h + 2 * PAD, S = min(w, h), P = outline(w, h, seed, { sides }), wide = clamp(S * .1, 3.5, 10), deep = clamp(h * .075, 3, 8), B = inset(P, i => wide * (.7 + .7 * rand(seed + i))), tile = clamp(S * 1.5, 170, 420);
  const lay = draw => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = round(W * pr); c.height = round(H * pr); x.scale(pr, pr); x.translate(PAD, PAD); draw(x); return c; };
  const tiled = (x, img, size) => { const p = x.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().translate(-rand(seed + 3) * size, -rand(seed + 4) * size).scale(size / img.width)); x.fillStyle = p; x.fillRect(-PAD, -PAD, W, H); };
  let F, G; if (win) { const [l, t, r, b] = win, move = p => [p[0] + l, p[1] + t]; F = outline(r - l, b - t, seed + 71, { amp: clamp(S * .012, 1, 3) }).map(move); G = inset(F, () => clamp(S * .022, 2, 5)); }
  const body = x => F ? ringPath(x, P, G) : path(x, P);
  const stone = lay(x => {
    path(x, P); x.shadowColor = '#000c'; x.shadowBlur = 9 * pr; x.shadowOffsetY = (deep + 2) * pr; x.fillStyle = '#15161f'; x.fill(); x.shadowColor = 'transparent';
    for (let i = deep; i > 0; i--) { x.save(); x.translate(0, i); path(x, P); x.fillStyle = i > deep * .55 ? '#15161e' : '#2a2c39'; x.fill(); x.restore(); }
    x.save(); path(x, P); x.clip(); x.fillStyle = '#585a6c'; x.fillRect(0, 0, w, h); if (rock) tiled(x, rock, tile);
    if (tone) { x.globalCompositeOperation = 'color'; x.fillStyle = tone; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'hard-light'; x.globalAlpha = .8; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    // two or three broad planes, so that it is hewn and not flat
    const n = P.length; for (let i = 0; i < (S > 60 || w > 200 ? 3 : 1); i++) { const a = round(rand(seed + i * 5 + 11) * (n - 1)), b = (a + 2 + round(rand(seed + i * 5 + 12) * 2)) % n, d = [w * (.3 + .4 * rand(seed + i * 5 + 13)), h * (.25 + .5 * rand(seed + i * 5 + 14))]; x.beginPath(); x.moveTo(...B[a]); for (let k = a; k !== b; k = (k + 1) % n) x.lineTo(...B[(k + 1) % n]); x.lineTo(...d); x.closePath(); x.fillStyle = P[a][1] + P[b][1] < h ? '#ffffff12' : '#00000024'; x.fill(); }
    const g = x.createLinearGradient(0, 0, w * .25, h); g.addColorStop(0, '#fff8ec30'); g.addColorStop(.45, '#0000'); g.addColorStop(1, '#04050c5c'); x.fillStyle = g; x.fillRect(0, 0, w, h); chamfer(x, P, B); x.restore();
    if (F) { chamfer(x, F, G, true, 1.3); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; path(x, G); x.fill(); x.globalCompositeOperation = 'source-over'; x.save(); path(x, G); x.clip(); x.shadowColor = '#000'; x.shadowBlur = clamp(S * .09, 8, 26) * pr; x.lineWidth = 3; x.strokeStyle = '#000'; path(x, G); x.stroke(); x.stroke(); x.restore(); }
  });
  // light in the colors of one element, or of two that meet in the middle
  const lit = draw => lay(x => els.forEach((el, i) => { if (els.length < 2) return draw(x, GLOW[el]); const c = lay(q => { draw(q, GLOW[el]); q.globalCompositeOperation = 'destination-in'; const g = q.createLinearGradient(w * .38, 0, w * .62, 0); g.addColorStop(i, '#000'); g.addColorStop(1 - i, '#0000'); q.fillStyle = g; q.fillRect(-PAD, -PAD, W, H); }); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'lighter'; x.drawImage(c, 0, 0); x.restore(); }));
  const rim = lit((x, [lo, mid, hi]) => {
    x.lineJoin = 'round'; x.shadowColor = mid; x.strokeStyle = mid; for (const b of [14, 6]) { x.shadowBlur = b * pr; x.lineWidth = 2.4; path(x, P); x.stroke(); if (G) { path(x, G); x.stroke(); } } x.shadowColor = 'transparent';
    x.globalAlpha = .42; x.fillStyle = mid; ringPath(x, P, B); x.fill(); x.globalAlpha = 1; x.strokeStyle = hi; x.lineWidth = 1.3; path(x, P); x.stroke(); if (G) { path(x, G); x.stroke(); }
  });
  const vein = lit((x, [lo, mid, hi]) => {
    x.save(); body(x); x.clip(); if (veins) {
      const soft = lay(q => { tiled(q, veins, tile); q.globalCompositeOperation = 'source-in'; q.fillStyle = mid; q.fillRect(-PAD, -PAD, W, H); }), core = lay(q => { tiled(q, veins, tile); q.globalCompositeOperation = 'destination-in'; tiled(q, veins, tile); tiled(q, veins, tile); q.globalCompositeOperation = 'source-in'; q.fillStyle = hi; q.fillRect(-PAD, -PAD, W, H); });
      x.drawImage(soft, -PAD, -PAD, W, H); x.drawImage(core, -PAD, -PAD, W, H);
    } x.restore();
    // calmer behind the words, so that they stay easy to read
    if (!tone) { const y = win ? (win[3] + h) / 2 : h / 2, ry = win ? (h - win[3]) * .62 : h * .62, rx = w * .5; x.save(); x.globalCompositeOperation = 'destination-out'; x.translate(w / 2, y); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, '#000000d8'); g.addColorStop(.62, '#000000b8'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-ry, -ry, 2 * ry, 2 * ry); x.restore(); }
  });
  return [stone, rim, vein];
}

// ---------- putting it on the buttons ----------
const cache = new Map(), seen = new Set(), LAYER = ['st', 'rm', 'vn'], sizes = new ResizeObserver(l => l.forEach(e => fit(e.target))), words = new MutationObserver(l => l.forEach(e => fit(e.target)));
const elOf = b => b.closest('[data-el]')?.dataset.el || 'earth';
function fit(b) {
  const w = b.offsetWidth, h = b.offsetHeight; if (!w || !h || !b.isConnected) return; const { act = '', id = '', el2, tone, n } = b.dataset, el = elOf(b), els = el2 && el2 !== el ? [el, el2] : [el], pane = b.matches('.pane'), name = b.matches('.pane,.tile') ? b.querySelector('b') : null, tall = innerWidth < innerHeight, S = min(w, h);
  let win = null, sides = {}, i = 0; if (name) { const amp = pane ? clamp(S * .03, 5, 11) : 0, f = round(clamp(S * .055, 6, 17) + amp * 1.3); win = [f, f, w - f, max(f + 20, name.offsetTop - (pane ? 8 : 3))]; if (pane) { i = +b.dataset.i; const all = +n, gap = clamp(S * .008, 2, 4), s = (seed, dir) => ({ seed, dir, amp, gap }); if (i) sides[tall ? 'T' : 'L'] = s(i, 1); if (i < all - 1) sides[tall ? 'B' : 'R'] = s(i + 1, -1); } }
  const seed = hash(b.className.replace(/ ?rk/, '') + act + id + b.id + i) + 1, key = [w, h, seed, els, win, tone, tall].join('|'), old = b.querySelectorAll(':scope>canvas'); if (b.rk === key && old.length) return; b.rk = key; b.style.setProperty('--R', round(hypot(w, h) * 1.7) + 'px'); old.forEach(c => c.remove());
  let set = cache.get(key); if (!set || set[0].isConnected) set = paint({ w, h, seed, els, win, tone, sides }); cache.delete(key); cache.set(key, set); if (cache.size > 90) cache.delete(cache.keys().next().value);
  set.forEach((c, k) => { c.className = LAYER[k]; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${w + 2 * PAD}px;height:${h + 2 * PAD}px`; }); b.append(...set);
  if (win) { const q = b.querySelector('img'), [l, t, r, d] = win; if (q) q.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${d - t}px`; }
}
/** Turns every button and sign in here to stone. */
export function dress(root = document) {
  for (const b of seen) if (!b.isConnected) { sizes.unobserve(b); seen.delete(b); } if (over && !over.isConnected) over = null;
  root.querySelectorAll('button:not(.shard),.sign').forEach(b => { if (b.closest('#pad')) return; if (!seen.has(b)) { seen.add(b); b.classList.add('rk'); sizes.observe(b); words.observe(b, { childList: true }); } fit(b); });
}
export const again = () => seen.forEach(b => { b.rk = ''; fit(b); });

// ---------- bits that fly off ----------
const air = document.createElement('canvas'), ax = air.getContext('2d'), bits = []; air.id = 'bits'; air.setAttribute('aria-hidden', 'true'); let going = false, last = 0, apr = 1;
const dot = (() => { const made = {}; return c => made[c] ||= (() => { const s = document.createElement('canvas'), x = s.getContext('2d'); s.width = s.height = 32; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.25, c); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return s; })(); })();
function wake() { if (going) return; going = true; if (!air.isConnected) document.body.append(air); apr = min(1.5, devicePixelRatio || 1); air.width = innerWidth * apr; air.height = innerHeight * apr; last = performance.now(); requestAnimationFrame(fly); }
/** One bit of an element, thrown from x, y in the direction dx, dy. */
function bit(el, x, y, dx, dy, k = 1) {
  if (bits.length > 220) return; const s = (.6 + R() * .8), b = { el, x, y, t: 0, a: R() * 6.3, s, w: (R() - .5) * 14 };
  if (el === 'fire') Object.assign(b, { vx: dx * 40 * k + (R() - .5) * 30, vy: -40 - R() * 90 + dy * 30 * k, d: .6 + R() * .7 }); else if (el === 'water') Object.assign(b, { vx: dx * 90 * k + (R() - .5) * 60, vy: dy * 60 * k - 60 - R() * 110, d: .7 + R() * .4 }); else if (el === 'air') Object.assign(b, { vx: (dx || .4) * 150 * k, vy: (R() - .5) * 40, d: .5 + R() * .5 }); else if (el === 'ice') Object.assign(b, { vx: dx * 100 * k + (R() - .5) * 50, vy: dy * 80 * k - 30 - R() * 70, d: .7 + R() * .6 }); else if (el === 'nature') Object.assign(b, { vx: dx * 85 * k + (R() - .5) * 50, vy: dy * 60 * k - 34 - R() * 60, d: 1 + R() * .8, w: (R() - .5) * 8 }); else if (el === 'magma') Object.assign(b, { vx: dx * 80 * k + (R() - .5) * 50, vy: dy * 60 * k - 70 - R() * 100, d: .8 + R() * .5 }); else if (el === 'sand') Object.assign(b, { vx: (dx || .3) * 120 * k + (R() - .5) * 60, vy: dy * 50 * k - 30 - R() * 70, d: .6 + R() * .6 }); else if (el === 'lightning') Object.assign(b, { vx: dx * 60 * k, vy: dy * 60 * k, d: .16 + R() * .22, a: Math.atan2(dy, dx) + (R() - .5) * 1.4 }); else if (el === 'shadow') Object.assign(b, { vx: dx * 75 * k + (R() - .5) * 60, vy: dy * 60 * k + (R() - .5) * 60 - 10, d: .7 + R() * .6, w: (R() - .5) * 9 }); else if (el === 'robot') Object.assign(b, { vx: dx * 120 * k + (R() - .5) * 70, vy: dy * 90 * k - 40 - R() * 90, d: .55 + R() * .5, w: (R() - .5) * 11 }); else if (el === 'metal') Object.assign(b, { vx: dx * 110 * k + (R() - .5) * 90, vy: dy * 80 * k - 70 - R() * 120, d: .7 + R() * .5 }); else if (el === 'smoke') Object.assign(b, { vx: dx * 55 * k + (R() - .5) * 30, vy: -22 - R() * 40 + dy * 24 * k, d: 1 + R() * .7 }); else Object.assign(b, { vx: dx * 100 * k + (R() - .5) * 60, vy: dy * 70 * k - 50 - R() * 90, d: .7 + R() * .4 });
  bits.push(b);
}
function around(r, el, n, k = 1) { if (calm) return; for (let i = 0; i < n; i++) { const p = R() * 2 * (r.width + r.height), [x, y] = p < r.width ? [p, 0] : p < 2 * r.width ? [p - r.width, r.height] : p < 2 * r.width + r.height ? [0, p - 2 * r.width] : [r.width, p - 2 * r.width - r.height], dx = x / r.width * 2 - 1, dy = y / r.height * 2 - 1; bit(typeof el === 'string' ? el : el[+(dx > 0)] || el[0], r.left + x - dx * 5, r.top + y - dy * 5, dx, dy, k); } wake(); }
const STONE = ['#7b7e93', '#565869', '#3a3b48'];
function fly(now) {
  const dt = min(.05, (now - last) / 1000); last = now; if (over && mouse && !calm && over.isConnected && (feed += dt * 15) > 1) { feed %= 1; around(box, kind(over), 1, .5); }
  ax.setTransform(apr, 0, 0, apr, 0, 0); ax.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i], k = (b.t += dt) / b.d; if (k >= 1) { bits.splice(i, 1); continue; } const [lo, mid, hi] = GLOW[b.el] || GLOW.earth, fade = min(1, (1 - k) * 2.2);
    if (b.el === 'fire') { b.vx += Math.sin(b.a + b.t * 9) * 160 * dt; b.vy -= 40 * dt; const s = (6 + 5 * b.s) * (1 - k * .7); ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = fade; ax.drawImage(dot(k < .45 ? mid : lo), b.x - s, b.y - s, s * 2, s * 2); }
    else if (b.el === 'water') { b.vy += 420 * dt; const v = hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx), r = 2.6 * b.s; ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(a); ax.fillStyle = mid; ax.beginPath(); ax.ellipse(0, 0, r * (1 + v / 170), r, 0, 0, 2 * PI); ax.fill(); ax.fillStyle = '#fff'; ax.beginPath(); ax.arc(r * .6, -r * .3, r * .36, 0, 2 * PI); ax.fill(); ax.restore(); }
    else if (b.el === 'air') { b.vy += Math.sin(b.a + b.t * 11) * 420 * dt; (b.tr ||= []).push([b.x, b.y]); if (b.tr.length > 13) b.tr.shift(); ax.globalCompositeOperation = 'source-over'; ax.strokeStyle = hi; ax.lineCap = 'round'; for (let j = 1; j < b.tr.length; j++) { ax.globalAlpha = fade * j / b.tr.length * .85; ax.lineWidth = 2.6 * b.s * j / b.tr.length; ax.beginPath(); ax.moveTo(...b.tr[j - 1]); ax.lineTo(...b.tr[j]); ax.stroke(); } }
    else if (b.el === 'lightning') { const n = floor(b.t * 24), J = q => { const s = Math.sin((q + n * 7.3 + b.s * 91) * 127.1) * 43758.5; return s - floor(s) - .5; }, L = 15 + 26 * b.s, P = Array.from({ length: 6 }, (_, j) => [j / 5 * L, j && j < 5 ? J(j) * L * .46 : 0]), go = (w, c, a) => { ax.globalAlpha = a; ax.lineWidth = w; ax.strokeStyle = c; ax.stroke(); }; ax.save(); ax.translate(b.x, b.y); ax.rotate(b.a); ax.beginPath(); P.forEach((p, j) => j ? ax.lineTo(...p) : ax.moveTo(...p)); if (b.s > .9) { ax.moveTo(...P[2]); ax.lineTo(P[2][0] + L * .22, P[2][1] + J(9) * L * .7); } ax.lineCap = ax.lineJoin = 'round'; ax.globalCompositeOperation = 'lighter'; go(9, '#3a3fd8', fade * .34); ax.globalCompositeOperation = 'source-over'; go(3.4, mid, fade); go(1.5, '#fffef0', fade); ax.restore(); }
    else if (b.el === 'shadow') { const c = Math.cos(b.w * dt), s = Math.sin(b.w * dt), vx = b.vx * c - b.vy * s; b.vy = b.vx * s + b.vy * c; b.vx = vx; (b.tr ||= []).push([b.x, b.y]); if (b.tr.length > 16) b.tr.shift(); ax.globalCompositeOperation = 'source-over'; ax.lineCap = 'round'; for (const [w, col] of [[9, lo], [6.5, mid], [4.6, '#0b0418']]) for (let j = 1; j < b.tr.length; j++) { const u = j / b.tr.length; ax.globalAlpha = fade * u * (w > 8 ? .5 : 1); ax.strokeStyle = col; ax.lineWidth = w * b.s * u * (1 - k * .5); ax.beginPath(); ax.moveTo(...b.tr[j - 1]); ax.lineTo(...b.tr[j]); ax.stroke(); } if (b.s > 1.1) { ax.globalAlpha = fade; ax.fillStyle = hi; for (const q of [-1, 1]) { ax.beginPath(); ax.ellipse(b.x + q * 1.9 * b.s, b.y, 1.1 * b.s, .7 * b.s, q * .5, 0, 2 * PI); ax.fill(); } } }
    else if (b.el === 'robot') { b.vy += 240 * dt; b.a += b.w * dt; const r = 5.4 * b.s * (1 - k * .5); ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = fade * .5; ax.drawImage(dot(b.s > 1.2 ? '#ff9d1c' : mid), b.x - r * 2.2, b.y - r * 2.2, r * 4.4, r * 4.4); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(b.a); ax.fillStyle = k < .22 ? '#ffffff' : b.s > 1.2 ? '#ffb02a' : k < .6 ? mid : lo; ax.fillRect(-r / 2, -r / 2, r, r); ax.restore(); }
    else if (b.el === 'metal') { b.vy += 520 * dt; b.a += b.w * dt; const r = 5.2 * b.s, f = Math.cos(b.t * 13 + b.s * 40), sh = Math.abs(f), hot = max(0, 1 - k * 2.4); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(b.a); ax.fillStyle = sh > .82 ? '#fff' : sh > .4 ? mid : lo; ax.beginPath(); ax.moveTo(-r, -r * .5 * f); ax.lineTo(r * .7, -r * .62 * f); ax.lineTo(r, r * .3 * f); ax.lineTo(-r * .5, r * .62 * f); ax.closePath(); ax.fill(); ax.strokeStyle = '#1b222b'; ax.lineWidth = .7; ax.stroke(); ax.restore(); if (hot && b.s > 1) { ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = hot; ax.strokeStyle = '#ffc15a'; ax.lineWidth = 1.5; ax.beginPath(); ax.moveTo(b.x, b.y); ax.lineTo(b.x - b.vx * .06, b.y - b.vy * .06); ax.stroke(); } }
    else if (b.el === 'magma') { b.vy += 330 * dt; const v = hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx), r = 4.2 * b.s; ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = fade * .55; ax.drawImage(dot(lo), b.x - r * 3, b.y - r * 3, r * 6, r * 6); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(a); for (const [q, c] of [[1, lo], [.72, mid], [.36, hi]]) { ax.fillStyle = c; ax.beginPath(); ax.ellipse(r * (1 - q) * .8, 0, r * q * (1 + v / 200), r * q, 0, 0, 2 * PI); ax.fill(); } ax.restore(); }
    else if (b.el === 'sand') { b.vx *= 1 - .8 * dt; b.vx += Math.sin(b.a + b.t * 5) * 90 * dt; b.vy += 210 * dt; ax.globalCompositeOperation = 'source-over'; const g = (4 + 26 * k) * b.s; ax.globalAlpha = fade * .22; ax.drawImage(dot(mid), b.x - g, b.y - g * .7, g * 2, g * 1.4); for (let j = 0; j < 7; j++) { const q = b.a * 3 + j * 2.4, d = (3 + j * 1.6) * (.4 + 1.8 * k); ax.globalAlpha = fade; ax.fillStyle = j % 3 ? mid : hi; const z = 1 + .5 * (j % 2); ax.fillRect(b.x + Math.cos(q) * d, b.y + Math.sin(q) * d * .7, z, z); } }
    else if (b.el === 'smoke') { b.vx *= 1 - 1.4 * dt; b.vx += Math.sin(b.a + b.t * 5) * 60 * dt; const s = (7 + 22 * k) * b.s; ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade * .42 * min(1, b.t * 9); ax.drawImage(dot('#3b3350'), b.x - s, b.y - s * .8, s * 2, s * 2); ax.globalAlpha = fade * .40 * min(1, b.t * 9); ax.drawImage(dot(hi), b.x - s * .85, b.y - s * 1.05, s * 1.5, s * 1.5); }
    else if (b.el === 'nature') { b.vx *= 1 - 1.2 * dt; b.vx += Math.sin(b.a + b.t * 6) * 120 * dt; b.vy += 130 * dt; b.a += b.w * dt; const r = 7.5 * b.s, fold = .30 + .70 * Math.abs(Math.cos(b.t * 5 + b.s * 9)); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(b.a); for (const [s, c] of [[-1, lo], [1, mid]]) { ax.fillStyle = c; ax.beginPath(); ax.moveTo(-r, 0); ax.quadraticCurveTo(-r * .1, s * r * .95 * fold, r, 0); ax.closePath(); ax.fill(); } ax.strokeStyle = hi; ax.lineWidth = .8; ax.beginPath(); ax.moveTo(-r * 1.25, 0); ax.lineTo(r * .8, 0); ax.stroke(); ax.restore(); }
    else { const ice = b.el === 'ice'; b.vy += (ice ? 260 : 620) * dt; b.a += b.w * dt; const r = (ice ? 4.4 : 3.6) * b.s; ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = fade; ax.save(); ax.translate(b.x, b.y); ax.rotate(b.a); const [c0, c1, c2] = ice ? ['#fff', mid, lo] : STONE; ax.fillStyle = c1; ax.beginPath(); ax.moveTo(-r, -r * .3); ax.lineTo(-r * .1, -r * (ice ? 1.7 : 1)); ax.lineTo(r, -r * .2); ax.lineTo(r * .4, r * (ice ? 1.3 : .9)); ax.lineTo(-r * .7, r * .7); ax.closePath(); ax.fill(); ax.fillStyle = c0; ax.beginPath(); ax.moveTo(-r, -r * .3); ax.lineTo(-r * .1, -r * (ice ? 1.7 : 1)); ax.lineTo(r * .1, r * .1); ax.closePath(); ax.fill(); ax.fillStyle = c2; ax.beginPath(); ax.moveTo(r * .1, r * .1); ax.lineTo(r * .4, r * (ice ? 1.3 : .9)); ax.lineTo(-r * .7, r * .7); ax.closePath(); ax.fill(); ax.restore(); }
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  ax.globalAlpha = 1; if (bits.length || over && mouse && !calm) requestAnimationFrame(fly); else { going = false; ax.clearRect(0, 0, innerWidth, innerHeight); }
}

// ---------- pointing at one ----------
let over = null, box = null, feed = 0, mouse = false; const SHARD = { play: 'fire', multi: 'water', settings: 'earth', lab: 'air' }, kind = b => b.dataset.shard ? SHARD[b.dataset.shard] : b.dataset.el2 ? [elOf(b), b.dataset.el2] : elOf(b), can = b => b && !b.disabled && b.getAttribute('aria-disabled') !== 'nothing';
function enter(b) {
  if (over && over !== b) for (const k of ['--rx', '--ry']) over.style.removeProperty(k); if (!can(b)) { over = null; return; } if (over === b) return; over = b; box = b.getBoundingClientRect(); feed = 0; around(box, kind(b), clamp(round((box.width + box.height) / 26), 7, 26)); if (calm || b.dataset.shard) return;
  b.animate([{ translate: '0 0' }, { translate: '-1.5px 1px' }, { translate: '1.5px -1px' }, { translate: '-1px -.5px' }, { translate: '0 0' }], { duration: 190 }); wake();
}
function aim(b, e) { const x = clamp((e.clientX - box.left) / box.width, 0, 1), y = clamp((e.clientY - box.top) / box.height, 0, 1), k = clamp(150 / max(box.width, box.height), .22, 1); b.style.setProperty('--mx', `${x * 100}%`); b.style.setProperty('--my', `${y * 100}%`); if (!calm) { b.style.setProperty('--rx', `${((.5 - y) * 22 * k).toFixed(1)}deg`); b.style.setProperty('--ry', `${((x - .5) * 26 * k).toFixed(1)}deg`); } }
const find = e => { const b = e.target.closest?.('button'); return b && !b.closest('#pad') ? b : null; };
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mouse = true; const b = find(e); if (b !== over) enter(b); if (over && !over.dataset.shard) aim(over, e); }, { passive: true });
document.addEventListener('pointerout', e => { if (!e.relatedTarget) enter(null); });
document.addEventListener('focusin', e => { if (!document.documentElement.classList.contains('touch') && e.target.matches?.('button:focus-visible')) { mouse = false; enter(find(e)); } });
// a press knocks chips off, with a mouse or a thumb
document.addEventListener('click', e => { const b = find(e); if (!can(b)) return; const r = b.getBoundingClientRect(); around(r, kind(b), clamp(round((r.width + r.height) / 18), 10, 30), 1.7); around(r, 'earth', 9, 1.5); }, true);
