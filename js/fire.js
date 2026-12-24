// The Fire powers: fireballs, the flamethrower, the burning aura, the phoenix and the sun. Rules in sim.js, numbers in data.js.
// Big fire is never made of many small puffs: every flame is one wide, bent sheet that streams from its root to its tip (flameSkin in surface.js).
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { SHARED } from './golem.js';
import { FLAME, SMOKE, EMBER, MIST, noise, HEAT, BLAZE } from './flow.js';
import { Skin, flameSkin, fireBall } from './surface.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, two = f => [0, 1].map(f), many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), HOT = '#ff8a30';

export function makeFire(scene, flow, circle) {
  const { add, many, light, shine, blaze } = flow, plane = new THREE.PlaneGeometry(2, 2), P = V(), Q = V(), H = V(), card = (m, o) => { const q = new THREE.Mesh(plane, m); q.visible = false; q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; }; let clock = 0;
  const sparks = (x, y, n, wide, tall, up = 1.6, o = {}) => { while (n-- > 0) add(EMBER, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, rnd(-.3, .5), rnd(-.8, .8) + (o.vx || 0), up * rnd(.4, 1.5), rnd(-.3, .5), rnd(.014, .032), rnd(.5, 1.2), { g: o.g ?? -.4, drag: .8, turb: 9, stretch: .1, floor: 2 }); };

  // ---------- one flame: a sheet along a path, wide at the root, pointed at the tip ----------
  const X = new Float32Array(64), Y = new Float32Array(64), RN = 18, RM = 9;
  /** Bends a sheet along X, Y (n points). half(u): half its width, body(u, c): how solid, c = -1 to 1 across. */
  function sheet(s, z, half, body, alpha = 1, heat = 0, seed = 0) {
    const { n, m } = s; let along = 0; for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = X[b] - X[a], ty = Y[b] - Y[a], l = Math.hypot(tx, ty) || 1, u = i / (n - 1), w = half(u); if (i) along += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
      for (let j = 0; j < m; j++) { const c = j / (m - 1) * 2 - 1; s.put(i, j, X[i] - ty / l * c * w, Y[i] + tx / l * c * w, z); s.look(i, j, body(u, c), alpha, typeof heat === 'number' ? heat : heat(u, c)); s.uv(i, j, along + seed, c * (.16 + w * .8) + seed * 1.7); }
    } s.done();
  }
  /** Fills X, Y with a waving line. a: direction, l: length, lift: how much it bends upward, wave: how much it snakes. */
  function line(n, x, y, a, l, lift, wave, seed, rate = 9) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const u = i / (n - 1), q = Math.sin(u * 4.6 - clock * rate + seed) * wave * u * l; X[i] = x + c * u * l - s * q; Y[i] = y + s * u * l + c * q + lift * u * u * l; } }
  const drop = u => Math.sin(Math.PI * (.04 + u * .96) ** .55) ** 1.15;            // slim at the root, widest low down, long and pointed at the tip

  // ---------- bursts: one sheet of fire that opens like a fan. Its tongues are part of it ----------
  const root = u => u < .24 ? (1 - u / .24) ** 2 * .9 : 0;                                    // a flame fades in at its root, so it grows out of whatever it burns on
  const UN = 16, UM = 49, fans = many2(8, () => ({ t: 9, len: 1, s: new Skin(scene, UN, UM, flameSkin({ long: 1.9, wide: .44, speed: 7, lick: 1.35, thick: .9 }), { order: 6 }) })); let fnx = 0;
  /** r: how far it reaches. dir: where it points (up), spread: how far it opens to each side (3.14 = all around), len: how long it lasts (seconds). */
  function fan(x, y, r, o = {}) { Object.assign(fans[fnx = (fnx + 1) % fans.length], { t: 0, x, y, r, dir: o.dir ?? 1.571, spread: o.spread ?? 3.1416, len: o.len ?? .6, z: o.z ?? .25, flat: o.flat ?? 1, rise: o.rise ?? .5, heat: o.heat ?? .1, seed: rnd(0, 30) }); }
  function drawFans(dt) {
    for (const b of fans) {
      if (b.t >= b.len) { b.s.hide(); continue; } b.t += dt; const k = Math.min(1, b.t / b.len), R = b.r * (.20 + .80 * out3(k * 1.3)), hole = ease((k - .10) / .9) * .62, all = b.spread > 3;
      for (let i = 0; i < UN; i++) { const u = i / (UN - 1), v = lerp(hole, 1, u); for (let j = 0; j < UM; j++) { const c = j / (UM - 1) * 2 - 1, a = b.dir + c * b.spread + Math.sin(v * 2.2 + b.seed) * .10 * v, up = b.rise * k * k * v; b.s.put(i, j, b.x + Math.cos(a) * R * v, Math.max(.02, b.y + Math.sin(a) * R * v * b.flat + up), b.z); b.s.look(i, j, 1.12 - u ** 1.4 * 1.75 - k * k * .55 - (all ? 0 : Math.abs(c) ** 4 * .9) - (1 - u) ** 1.6 * 1.9 * ease(k * 1.5), 1 - ease((k - .62) / .38), b.heat * (1 - k) + .20 * (1 - v) * (1 - k)); b.s.uv(i, j, v * R, c * b.spread * b.r * .42 + b.seed); } } b.s.done();
    }
  }

  // ---------- burning people ----------
  const LICKS = ['fistR', 'fistL'], coats = two(() => ({ k: 0, vx: 0, back: many2(3, i => new Skin(scene, 22, 17, flameSkin({ long: [1.5, 1.5, 1.1][i], wide: [.36, .40, .26][i], speed: [4.8, 3.6, 5][i], lick: [1, 1, 1.25][i], thick: [.9, .7, .72][i] }), { order: [2.1, 2, 5][i] })), tongues: LICKS.map(() => new Skin(scene, RN, 7, flameSkin({ long: 1.1, wide: .20, speed: 4.2, lick: .75, thick: .86 }), { order: 5 })) }));
  /** One coat of fire that streams up behind him and off his fists and shoulders. k: how big */
  function coat(i, g, f, want, dt) {
    const o = coats[i]; o.k += (want - o.k) * Math.min(1, dt * (want > o.k ? 7 : 4)); if (!g || o.k < .03) { o.back.forEach(s => s.hide()); o.tongues.forEach(s => s.hide()); return; }
    const k = o.k, vx = (g.root?.position.x ?? f.x) - (o.px ?? f.x); o.px = g.root?.position.x ?? f.x; o.vx += (clamp(vx / Math.max(.004, dt), -9, 9) - o.vx) * Math.min(1, dt * 7); const lean = -o.vx * .11, a = Math.min(1, k * 1.6); g.world('hips', Q); g.world('chest', P);
    const low = Math.min(Q.y, P.y) - .78, top = Math.max(Q.y, P.y) + .55 + 1.25 * k, bx = (Q.x + P.x) / 2;
    o.back.forEach((s, n) => { const N = s.n, near = n === 2; for (let j = 0; j < N; j++) { const u = j / (N - 1); X[j] = bx + (P.x - Q.x) * (u - .35) * .6 + lean * u * u + Math.sin(u * 4 - clock * [6.5, 5, 7.5][n] + n * 2) * .10 * u; Y[j] = low + u * (top - low) * [1, 1.08, .82][n]; } sheet(s, near ? .52 : -.34 - n * .16, u => [1.02, 1.22, .80][n] * (.62 + .38 * Math.sin(Math.min(1, u * 1.5) * 1.9)) * (.8 + .25 * k), (u, c) => (near ? .10 + .42 * c * c - u * .45 : 1.0 - u ** 1.7 * 1.05) - Math.abs(c) ** (near ? 6 : 2.4) * 1.05 - (u < .16 ? (1 - u / .16) * .7 : 0), a * [1, .8, .85][n], [.02, -.14, .02][n], n * 4.3 + i * 7); });
    o.tongues.forEach((s, n) => { g.world(LICKS[n], H); const l = .95 * (.5 + .55 * k), dir = 1.571 + clamp(o.vx * .16, -1.1, 1.1) + Math.sin(clock * 3 + n * 2.1) * .16; line(RN, H.x, H.y - .16, dir, l, 0, .11, n * 2.3, 8.5); sheet(s, H.z + .10, u => .30 * drop(u) * (.6 + .45 * k), (u, c) => 1.05 - c * c * 1.0 - u * .5 - root(u) * .6, k > .8 ? a : a * .0 + (k - .5) * 3.3 * a, 0, n * 3.1); });
    if (many(1.3 * k, dt)) sparks(f.x, f.y + 1.2, 1, .6, .9, 1.8, { vx: lean * 3 });
  }

  // ---------- fireballs ----------
  const comets = many2(8, i => { const m = fireBall(false); m.uniforms.uK.value.z = i * .37; return card(m, 6); });
  function drawBalls(w, dt) {
    comets.forEach((c, i) => {
      const b = w.balls[i]; c.visible = !!b; if (!b) return; const a = Math.atan2(b.vy, b.vx), k = b.r / .34 * Math.min(1, .45 + b.t / 9), L = 1.55 * k, cx = Math.cos(a), cy = Math.sin(a); c.position.set(b.x - cx * .46 * L, b.y - cy * .46 * L, .12); c.scale.set(L, .72 * k, 1); c.material.uniforms.uK.value.w = a;
      light(b.x, b.y, .5, HOT, 1.0 * k); shine(b.x, 1.7 * k, HOT, .20 * k); for (let n = many(.8 * k, dt); n--;) add(EMBER, b.x - cx * rnd(.3, 1.4), b.y + rnd(-.18, .18), rnd(-.1, .3), b.vx * 60 * rnd(-.05, .4), rnd(-.6, 1.4), rnd(-.4, .5), rnd(.014, .028), rnd(.35, .8), { g: 1.4, drag: 1, turb: 8, stretch: .1, floor: 2 });
    });
  }

  // ---------- the flamethrower: one wide stream, a white-hot core, and long tongues that roll off its end ----------
  const JN = 44, jets = two(() => ({ k: 0, tail: 1, x: 0, y: 0, z: 0, s: 1, len: 0, skins: [[1.9, .44, 9, 1.35, .62], [1.7, .36, 11, 1.2, .92], [1.3, .24, 13, .6, .9]].map(([long, wide, speed, lick, thick], i) => new Skin(scene, JN, 13, flameSkin({ long, wide, speed, lick, thick }), { order: 4 + i })) }));
  function drawJets(w, dt, hands) {
    jets.forEach((o, i) => {
      const j = w.jets.find(j => j.by === i); if (j) { hands(i, H); o.s = w.f[i].face; o.x = H.x + o.s * .12; o.y = H.y; o.z = H.z; if (o.tail) o.k = 0; o.tail = 0; o.k = Math.min(1, o.k + dt * 6); o.len = j.len; } else o.tail = Math.min(1, o.tail + dt * 3.2);
      if (o.tail >= 1) { o.skins.forEach(s => s.hide()); return; }
      const s = o.s, cut = o.tail * 1.25, L = (o.len * 1.16 + .35) * (1 + o.tail * .22), k = ease(o.k), off = u => u < cut ? (cut - u) * 3.2 : 0, sway = u => .10 * Math.sin(u * 5.2 - clock * 11) * u + .055 * Math.sin(u * 9 - clock * 17) * u;
      o.skins.forEach((q, n) => { const l = L * [1.04, 1, .66][n], fat = [1.20, 1, .40][n]; for (let a = 0; a < JN; a++) { const u = a / (JN - 1), v = u * l / L; X[a] = o.x + s * u * l; Y[a] = o.y + sway(v) + .30 * v * v * (n ? 1 : 1.25) + (n ? 0 : .05 * Math.sin(v * 7 - clock * 8 + 2) * v); } sheet(q, .06 + [-.26, 0, .10][n], u => (.075 + .74 * u ** .82) * fat * (.55 + .45 * k), (u, c) => 1.0 - Math.abs(c) ** 2.1 * .98 + .5 * (1 - u) ** 3 - ease((u - .42) / .58) * (n === 2 ? 1.25 : .98) - off(u * l / L), k, [-.20, .04, .42][n], n * 5.1); });
      const m = o.x + s * L * .55; light(m, o.y, .8, HOT, 1.7 * k * (1 - o.tail)); shine(m, 2.8, HOT, .24 * k * (1 - o.tail)); if (j) { for (let n = many(1.3, dt); n--;) add(EMBER, o.x + s * rnd(.4, 2.6), o.y + rnd(-.3, .4), rnd(-.2, .4), s * rnd(3, 8), rnd(-.8, 2.4), rnd(-.8, 1.1), rnd(.014, .03), rnd(.4, .9), { g: .8, drag: 1.4, turb: 11, stretch: .1, floor: 2 }); if (many(.10, dt)) add(SMOKE, o.x + s * L * rnd(.8, 1), o.y + rnd(.4, .9), -.4, s * rnd(1, 2.4), rnd(.8, 1.5), 0, rnd(.35, .5), 1.1, { g: -.7, drag: 1.4, grow: 2.2, alpha: .26, heat: .4, spin: rnd(-.5, .5) }); }
    });
  }

  // ---------- the sun ----------
  const orbs = two(() => card(fireBall(true), 5)), wakes = two(() => many2(2, i => new Skin(scene, 26, 15, flameSkin({ long: 2.8, wide: .72, speed: 8, lick: .95, thick: i ? .7 : .88 }), { order: 4 - i }))), rings = two(circle), novas = many2(3, () => ({ m: card(fireBall(true), 7), t: 9, size: 1, len: 1, from: 0 })); let nv = 0;
  function drawSuns(w, dt) {
    orbs.forEach((m, i) => {
      const s = w.suns[i], U = ULTS.sun; m.visible = !!s; rings[i].g.visible = !!(s && s.go && !s.down); if (!s || !s.go) wakes[i].forEach(q => q.hide()); if (!s) return;
      const land = s.down ? s.down / U.burst : 0, R = s.R * (1 + .010 * Math.sin(clock * 19)) * (1 + .16 * land * land); m.position.set(s.x, s.y, -.25); m.scale.set(R * 1.75 * (1 + .10 * Math.sin(land * 3.14)), R * 1.75 * (1 - .10 * Math.sin(land * 3.14)), 1); light(s.x, Math.max(.6, s.y - R * .8), 1.8, HOT, 1.0 + 1.6 * R); shine(s.x, 1.6 + R * 2.2, HOT, .05 + .11 * R);
      if (!s.go) for (let n = many(2.6, dt); n--;) { const a = rnd(0, 6.283), d = R + rnd(.9, 2.2), l = rnd(.35, .6); add(EMBER, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, rnd(-.3, .6), -Math.cos(a) * (d - R * .7) / l, -Math.sin(a) * (d - R * .7) / l, 0, rnd(.02, .045), l, { stretch: .12 }); }      // it draws the heat in
      else if (!s.down) {
        const c = rings[i], p = clamp(s.t / s.len, 0, 1), beat = .5 + .5 * Math.sin(s.t * (.25 + p * .6)), r = U.r; c.g.position.set(s.to, .02, 0); c.g.scale.set(r, 1, Math.min(r, 2.3)); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .65 + .35 * beat; c.fill.material.opacity = .22 + .22 * p;
        const back = Math.atan2(-s.vy, -s.vx), g = ease(s.t / 16); wakes[i].forEach((q, n) => { const l = R * (2.5 + n * .5) * g + .1; line(26, s.x + Math.cos(back) * R * .25, s.y + Math.sin(back) * R * .25, back, l, .12, .035, n * 2, 8); sheet(q, -.5 - n * .15, u => R * (n ? 1.12 : .96) * (1 - u ** 1.5 * .72), (u, c) => 1.05 - Math.abs(c) ** 2.2 - u ** 1.4 * 1.05, g, n ? -.18 : .02, n * 6 + i); }); if (many(2, dt)) sparks(s.x, s.y, 1, R, R, 1, { vx: -s.vx * 20 });
      } else { wakes[i].forEach(q => q.hide()); if (many(3, dt)) sparks(s.x, .4, 1, R * 1.2, .3, 3.5); }
    });
    for (const q of novas) { q.m.visible = q.t < q.len; if (!q.m.visible) continue; q.t += dt; const k = Math.min(1, q.t / q.len), s = lerp(q.from, q.size, 1 - (1 - k) ** 3.2) * 1.75 + .05; q.m.scale.set(s, s, 1); q.m.material.uniforms.uK.value.y = (1 - k) ** 1.6; light(q.m.position.x, q.m.position.y, 1.5, HOT, 3 * (1 - k)); shine(q.m.position.x, q.size * 2.2, HOT, .7 * (1 - k)); }
  }
  /** A ball of fire that swells and is gone. */
  function nova(x, y, size, len = .5, from = 0) { const q = novas[nv = (nv + 1) % 3]; q.t = 0; q.from = from; q.size = size; q.len = len; q.m.position.set(x, y, .3); }
  /** The sun touches down: fire runs out along the floor to both sides. */
  function sunfall(x) { fan(x, .05, 4.6, { spread: 1.62, len: .8, z: -.5, flat: .55, heat: 0 }); fan(x, .05, 4.0, { spread: 1.6, len: .7, z: 1.2, flat: .22, heat: .05 }); sparks(x, .4, 40, 2, .3, 5, { g: 4 }); }
  /** The sun blows up: one huge crown of fire, and smoke rolling off. */
  function sunburst(x, y) {
    nova(x, y, 4.3, .6, 2.8); fan(x, y - .4, 5.6, { spread: 1.9, len: .95, z: -.4, rise: 1.2, heat: .12 }); fan(x, y - .4, 4.0, { spread: 1.8, len: .75, z: .4, rise: 1, heat: .30 }); fan(x, .05, 5.4, { spread: 1.6, len: .9, z: 1.2, flat: .20, heat: .05 }); sparks(x, y, 80, 1.6, 1.4, 6, { g: 4 });
    for (let n = 9; n--;) add(SMOKE, x + rnd(-1.8, 1.8), rnd(.6, 2.6), rnd(-1, -.2), rnd(-1.2, 1.2), rnd(1.4, 3.2), 0, rnd(.7, 1.1), rnd(1.4, 2.2), { g: -.4, drag: .9, grow: 2.2, alpha: .42, heat: 1.1, spin: rnd(-.4, .4) });
  }

  // ---------- the ground that goes on burning ----------
  const scorchM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector2(0, 0) } }, vertexShader: 'varying vec2 v;varying vec3 vW;void main(){v=position.xy;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying vec3 vW;uniform sampler2D uN;uniform float uTime;uniform vec2 uK;${HEAT}${BLAZE}void main(){if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;float r=length(v),n=texture2D(uN,v*.42+.3).x,m=texture2D(uN,v*1.1).y;float a=smoothstep(1.,.45,r+(n-.5)*.5);float crack=pow(max(0.,1.-abs(m-.5)*2.6),9.)*(1.-r)*uK.y*(.7+.3*sin(uTime*3.+n*20.));vec3 C=mix(vec3(.012,.009,.008),blaze(.55),clamp(crack*1.6,0.,1.));gl_FragColor=vec4(C,a*uK.x*.86);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), marks = two(() => { const m = card(scorchM(), 1); m.rotation.x = -Math.PI / 2; m.position.y = .008; return { m, q: null, k: 0, h: 0 }; });
  const FN = 15, FM = 45, beds = two(() => many2(3, i => new Skin(scene, FN, FM, flameSkin({ long: [1.5, 1.3, .8][i], wide: [.50, .42, .30][i], speed: [2.8, 3.1, 2.4][i], lick: 1.0, thick: [.72, .9, .84][i] }), { order: [2.2, 2.6, 6][i] })));
  /** Burning ground: three rows of tall, waving flames, one behind the other. */
  function drawFires(w, dt) {
    marks.forEach((c, i) => {
      const q = w.fires[i], A = ULTS.sun; if (q) {
        if (c.q !== q) { c.q = q; c.k = 0; } c.k = Math.min(1, c.k + dt * 5); const left = clamp((A.burns - q.t) / 50, 0, 1), up = ease(Math.min(1, q.t / 24)) * left; c.h = up; c.m.position.x = q.x; c.m.scale.set(q.r * 1.25, Math.min(2.4, q.r * 1.1), 1);
        beds[i].forEach((s, n) => { const z = [-1.15, -.35, 1.05][n], tall = [2.0, 1.55, .72][n] * (.25 + .75 * up), wide = q.r * [.95, 1.05, .85][n]; for (let a = 0; a < FN; a++) { const u = a / (FN - 1); for (let j = 0; j < FM; j++) { const d = j / (FM - 1) * 2 - 1, x = clamp(q.x + d * wide, .06 - RULES.edge, RULES.edge - .06), sway = Math.sin(x * 1.3 + u * 2.4 - clock * 3.1 + n * 2) * .16 * u, hump = .62 + .38 * Math.sin(x * 2.1 + n * 1.7 + clock * .8) * Math.sin(x * .9 - clock * .5 + n); s.put(a, j, x + sway - d * .12 * u, .015 + u * tall, z + .1 * Math.sin(x * 3 + n)); s.look(a, j, (1.0 - Math.abs(d) ** 5 * .9) - u / hump * 1.0 + .05, up, [-.16, .03, .06][n] + .16 * (1 - u)); s.uv(a, j, u * tall, x + n * 3.3); } } s.done(); });
        for (let n = many(.6 * up, dt); n--;) sparks(q.x, .4, 1, q.r, .3, 2); if (many(.08 * up, dt)) add(SMOKE, q.x + rnd(-1, 1) * q.r * .7, rnd(1.2, 1.7), -.9, rnd(-.2, .2), rnd(.7, 1.2), 0, rnd(.35, .5), rnd(1.2, 1.8), { g: -.3, grow: 2.2, alpha: .22, heat: .3, spin: rnd(-.4, .4) }); light(q.x, .7, .9, HOT, .9 * up); shine(q.x, 3.2, HOT, .30 * up * (.92 + .08 * Math.sin(clock * 11)));
      } else { beds[i].forEach(s => s.hide()); c.q = null; c.h *= Math.exp(-3 * dt); c.k = Math.max(0, c.k - dt * .8); } c.m.visible = c.k > .01; c.m.material.uniforms.uK.value.set(c.k, c.h);
    });
  }

  // ---------- the phoenix ----------
  const SN = 30, CN = 13, TN = 24, TW = 9, birds = two(() => ({ wings: [1, -1].map(side => ({ side, s: new Skin(scene, SN, CN, flameSkin({ long: 1.5, wide: .34, speed: 3.2, lick: .42, thick: .92 }), { order: side > 0 ? 3.2 : 3 }) })), tail: many2(3, () => new Skin(scene, TN, TW, flameSkin({ long: 1.6, wide: .24, speed: 4.6, lick: .5, thick: .86 }), { order: 4 })), k: 0, beat: 0, dive: 0, fall: 0 }));
  function drawBird(i, w, dt, golems) {
    const b = birds[i], f = w.f[i], g = golems[i], A = ABILITIES.phoenix, mine = g && f.state === 'ability' && f.ab === 'phoenix', got = mine && f.caught, on = mine && (got ? f.t < A.land + 16 : f.t >= 3 && f.t < A.end + 14), ease1 = (k, v, r) => k + (v - k) * Math.min(1, dt * r); b.k = on ? Math.min(1, b.k + dt * 5) : b.k * Math.exp(-8 * dt); if (b.k < .02 || !g) { if (!on) b.k = 0; for (const q of b.wings) q.s.hide(); b.tail.forEach(s => s.hide()); return; }
    b.dive = ease1(b.dive, mine && !got && f.t >= A.go && f.t < A.end ? 1 : 0, 12); b.fall = ease1(b.fall, got && f.t >= A.dive - 3 && f.t < A.land + 3 ? 1 : 0, 14); const climb = got && f.t >= A.rise - 4 && f.t < A.top ? 1 : 0; b.beat += dt * (climb ? 15 : 7.5); const s = f.face, k = ease(b.k), beat = Math.sin(b.beat) * (climb ? 1 : .6) * (1 - b.fall) * (1 - b.dive * .8), L = 2.35 * k, dv = b.dive, fl = b.fall, t = clock; g.world('chest', P); g.world('hips', Q);
    // hovering he faces us, one wing to each side; in the swoop both sweep back behind him, on the way down both stream up
    for (const q of b.wings) {
      const near = q.side > 0, o = near ? -1 : 1, A0 = lerp(lerp(near ? 2.42 - .42 * beat : .72 + .42 * beat, near ? 2.66 : 2.02, dv), near ? 2.0 : 1.14, fl), curl = lerp(lerp(-o * 1.15 - o * .5 * beat, near ? .5 : .7, dv), -o * .55, fl); let x = P.x + s * o * .14 * (1 - dv), y = P.y + .16; const z = P.z + lerp(-.26, near ? .30 : -.40, Math.max(dv, 0));
      for (let n = 0; n < SN; n++) {
        const u = n / (SN - 1), a = A0 + curl * (u - .35); if (n) { x += s * Math.cos(a) * L / (SN - 1); y += Math.sin(a) * L / (SN - 1); }
        // seven long feathers, each a flame of its own that starts at the bone and ends in a point
        const seven = u * 7, id = Math.floor(Math.min(6.999, seven)), mid = Math.abs(seven - id - .5) * 2, tip = (1 - mid ** 2.0), size = (.50 + .92 * Math.sin(Math.min(1, .22 + (id + .5) / 7 * .86) * 2.7)) * k, c = size * (.66 + .34 * tip) * (1 + .05 * Math.sin(t * 7 + id * 1.3));
        let cx = lerp(lerp(s * o * (u * .75 - .05), -s * .94, dv), s * o * .10, fl), cy = lerp(lerp(-1, -.42 + .3 * u, dv), 1, fl); const cl = Math.hypot(cx, cy) || 1; cx /= cl; cy /= cl;
        for (let m = 0; m < CN; m++) { const v = m / (CN - 1), sway = .10 * v * v * Math.sin(v * 3.2 - t * 8 + u * 6); q.s.put(n, m, x + cx * v * c - cy * sway, y + cy * v * c + cx * sway, z + v * .05); q.s.look(n, m, (1.12 - v ** 1.6 * (.62 + .55 * mid ** 1.5) - (v < .06 ? .3 : 0)) * (u > .95 ? (1 - u) / .05 * .5 + .5 : 1), Math.min(1, b.k * 1.6), .30 * (1 - v) ** 2 + .05 * tip * (1 - v)); q.s.uv(n, m, v * c, u * 1.9 + id * .7 + (near ? 0 : 5)); }
      } q.s.done();
    }
    b.tail.forEach((r, n) => { const l = 2.3 * k, back = lerp(lerp(s > 0 ? 4.0 : 5.42, s > 0 ? 3.05 : .09, dv), 1.571, fl); for (let m = 0; m < TN; m++) { const u = m / (TN - 1), wv = Math.sin(u * 4.4 - t * 7 + n * 1.7) * .22 * u, a = back + (n - 1) * .24; X[m] = Q.x + Math.cos(a) * u * l - Math.sin(a) * wv; Y[m] = Q.y - .05 + Math.sin(a) * u * l + Math.cos(a) * wv; } sheet(r, Q.z - .2 + (n - 1) * .14, u => (.12 + .17 * Math.sin(u * 2.6) ** 1.4) * k, (u, c) => 1.04 - c * c * .9 - u ** 2 * .78, Math.min(1, b.k * 1.5), .14, n * 3.7); });
    light(P.x, P.y + .3, 1, HOT, 2.0 * k); shine(f.x, 3.4, HOT, .26 * k / (1 + f.y * .35)); if (on) for (let n = many(1.8, dt); n--;) add(EMBER, P.x + rnd(-2, 2) * k, P.y + rnd(-.8, 1.4), rnd(-.8, 1), rnd(-.8, .8), rnd(-1.2, .8), 0, rnd(.016, .034), rnd(.6, 1.3), { g: .7, turb: 8, drag: .8, stretch: .1, floor: 2 });
  }
  /** They hit the ground together. */
function smash(x) { nova(x, .7, 2.1, .4); fan(x, .1, 3.9, { spread: 1.6, len: .8, z: -.35, rise: .7, heat: .1 }); fan(x, .1, 2.6, { spread: 1.5, len: .6, z: .45, rise: .5, heat: .28 }); fan(x, .05, 3.6, { spread: 1.6, len: .7, z: 1.1, flat: .22, heat: .05 }); sparks(x, .5, 46, .8, .4, 5, { g: 4 }); }

  /** One picture of the fire in the world. */
  function draw(w, dt, golems, hands) {
    clock += dt; w.f.forEach((f, i) => {
      const g = golems[i], here = g && f.y > -5, c = here && f.state === 'ability' ? f.ab : ''; let want = 0;
      if (here) {
        if (f.burn > 0) { want = .62 * Math.min(1, f.burn / 24 + .3); light(f.x, f.y + 1.1, .9, HOT, .55); shine(f.x, 1.4, HOT, .10); }
        if (f.power > 0) { const k = f.power > 90 || f.power % 16 < 9 ? 1 : .55; want = 1.05 * k; light(f.x, f.y + 1.2, 1, HOT, .95 * k); shine(f.x, 2.0, HOT, .20 * k); }
        if (c === 'power' && f.t < ABILITIES.power.at) { const k = f.t / ABILITIES.power.at; want = Math.max(want, .55 * k); light(f.x, f.y + 1, 1, HOT, k); for (let n = many(1 + 3 * k, dt); n--;) { const a = rnd(0, 6.283), d = rnd(1.1, 1.9), l = rnd(.25, .45); add(EMBER, f.x + Math.cos(a) * d, f.y + 1 + Math.sin(a) * d, rnd(-.4, .6), -Math.cos(a) * d / l * .8, -Math.sin(a) * d / l * .8, 0, rnd(.018, .034), l, { stretch: .12 }); } }
        if (f.state === 'ult' && f.r.ult === 'sun' && f.t < ULTS.sun.at + 6) want = Math.max(want, .7 * ease(f.t / 20)); if (c === 'phoenix' && f.t > 2) want = Math.max(want, .45);
        if (c === 'fireball' && f.t < (f.air ? 27 : 11) || c === 'flames' && f.t < 13) { hands(i, H, 'N'); light(H.x, H.y, .5, HOT, .6); for (let n = many(1.0, dt); n--;) add(FLAME, H.x + rnd(-.05, .05), H.y + rnd(-.04, .06), H.z + rnd(0, .12), 0, rnd(.9, 1.6), 0, rnd(.20, .30), rnd(.18, .28), { g: -2, grow: 1.3, stretch: .5, heat: 1.2 }); }
      } coat(i, here ? g : null, f, want, dt);
    });
    drawBalls(w, dt); drawJets(w, dt, hands); drawSuns(w, dt); drawFires(w, dt); drawBird(0, w, dt, golems); drawBird(1, w, dt, golems); drawFans(dt);
  }
  function reset() { fans.forEach(q => { q.t = 9; q.len = 1; }); novas.forEach(q => { q.t = 9; }); marks.forEach(c => { c.k = 0; c.q = null; }); birds.forEach(b => { b.k = 0; }); jets.forEach(j => { j.tail = 1; }); coats.forEach(c => { c.k = 0; c.px = undefined; }); }
  /** Water meets fire. */
  function steam(x, y, k = 1) { for (let n = Math.round(7 * k); n--;) add(MIST, x + rnd(-.4, .4) * k, y + rnd(-.3, .4), rnd(-.2, .4), rnd(-.8, .8), rnd(.8, 2.2), 0, rnd(.3, .6) * Math.sqrt(k), rnd(.6, 1.2), { grow: 2.4, drag: 1.4, g: -.6, alpha: .75 }); }
  return { draw, reset, nova, sunfall, sunburst, smash, fan, steam };
}
