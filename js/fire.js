// The Fire powers: fireballs, the flamethrower, the burning rush, the dragon and the sun. Rules in sim.js, numbers in data.js.
// Big fire is never made of many small puffs: every flame is one wide, bent sheet that streams from its root to its tip (flameSkin in surface.js).
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { SHARED } from './golem.js';
import { FLAME, SMOKE, EMBER, MIST, noise, HEAT, BLAZE } from './flow.js';
import { Skin, flameSkin, fireBall, dragonHead } from './surface.js';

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
  const LICKS = ['fistR', 'fistL', 'chest'], coats = two(() => ({ k: 0, b: 0, vx: 0, back: many2(3, i => new Skin(scene, 22, 17, flameSkin({ long: [1.5, 1.5, 1.1][i], wide: [.36, .40, .26][i], speed: [4.8, 3.6, 5][i], lick: [1, 1, 1.25][i], thick: [.9, .7, .72][i] }), { order: [2.1, 2, 5][i] })), tongues: LICKS.map(() => new Skin(scene, RN, 7, flameSkin({ long: 1.1, wide: .20, speed: 4.2, lick: .75, thick: .86 }), { order: 5 })) }));
  /** One coat of fire that streams up behind him and off his fists and shoulders. k: how big */
  function coat(i, g, f, want, dt) {
    const o = coats[i]; o.k += (want - o.k) * Math.min(1, dt * (want > o.k ? 9 : 4)); o.b += ((f.burn > 0 ? Math.min(1, f.burn / 24) : 0) - o.b) * Math.min(1, dt * 7); if (!g || o.k < .03 && o.b < .03) { o.back.forEach(s => s.hide()); o.tongues.forEach(s => s.hide()); return; }
    const k = o.k, vx = (g.root?.position.x ?? f.x) - (o.px ?? f.x); o.px = g.root?.position.x ?? f.x; o.vx += (clamp(vx / Math.max(.004, dt), -9, 9) - o.vx) * Math.min(1, dt * 7); const lean = -o.vx * .11, a = Math.min(1, k * 1.6); g.world('hips', Q); g.world('chest', P);
    if (o.k < .03) o.back.forEach(s => s.hide()); else {
    const low = Math.min(Q.y, P.y) - .78, top = Math.max(Q.y, P.y) + .55 + 1.25 * k, bx = (Q.x + P.x) / 2;
    o.back.forEach((s, n) => { const N = s.n, near = n === 2; for (let j = 0; j < N; j++) { const u = j / (N - 1); X[j] = bx + (P.x - Q.x) * (u - .35) * .6 + lean * u * u + Math.sin(u * 4 - clock * [6.5, 5, 7.5][n] + n * 2) * .10 * u; Y[j] = low + u * (top - low) * [1, 1.08, .82][n]; } sheet(s, near ? .52 : -.34 - n * .16, u => [1.02, 1.22, .80][n] * (.62 + .38 * Math.sin(Math.min(1, u * 1.5) * 1.9)) * (.8 + .25 * k), (u, c) => (near ? .10 + .42 * c * c - u * .45 : 1.0 - u ** 1.7 * 1.05) - Math.abs(c) ** (near ? 6 : 2.4) * 1.05 - (u < .16 ? (1 - u / .16) * .7 : 0), a * [1, .8, .85][n], [.02, -.14, .02][n], n * 4.3 + i * 7); }); }
    // someone who is burning: three small flames, no more than that
    o.tongues.forEach((s, n) => { g.world(LICKS[n], H); const big = o.k > .5 && n < 2, q = big ? 1 : o.b, l = big ? .95 * (.5 + .55 * k) : .30 + .10 * Math.sin(clock * 7 + n * 2.4), dir = 1.571 + clamp(o.vx * .16, -1.1, 1.1) + Math.sin(clock * 3 + n * 2.1) * .16; if (q < .03) return s.hide(); line(RN, H.x + (n === 2 ? .12 : 0), H.y + (n === 2 ? .34 : big ? -.16 : 0), dir, l, 0, .11, n * 2.3, 8.5); sheet(s, H.z + (n === 2 ? .3 : .12), u => (big ? .30 * (.6 + .45 * k) : .11) * drop(u), (u, c) => 1.05 - c * c - u * .5 - root(u) * .6, big ? Math.min(1, (o.k - .5) * 3.3) : q, big ? 0 : .15, n * 3.1); });
    if (many(1.3 * k + .12 * o.b, dt)) sparks(f.x, f.y + 1.2, 1, .5, .7, 1.6, { vx: lean * 3 });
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
}` }), marks = many2(4, () => { const m = card(scorchM(), 1); m.rotation.x = -Math.PI / 2; m.position.y = .008; return { m, q: null, k: 0, h: 0 }; });
  const FN = 15, FM = 45, beds = many2(4, () => many2(3, i => new Skin(scene, FN, FM, flameSkin({ long: [1.5, 1.3, .8][i], wide: [.50, .42, .30][i], speed: [2.8, 3.1, 2.4][i], lick: 1.0, thick: [.72, .9, .84][i] }), { order: [2.2, 2.6, 6][i] })));
  /** Burning ground: three rows of tall, waving flames, one behind the other. */
  function drawFires(w, dt) {
    for (const c of marks) if (c.q && !w.fires.includes(c.q)) c.q = null; for (const q of w.fires) if (!marks.some(c => c.q === q)) { const c = marks.find(c => !c.q); if (c) { c.q = q; c.k = 0; } }
    marks.forEach((c, i) => {
      const q = c.q; if (q) {
        c.k = Math.min(1, c.k + dt * 5); const left = clamp((q.life - q.t) / 40, 0, 1), up = ease(Math.min(1, q.t / 14)) * left, T = q.tall / 1.7; c.h = up; c.m.position.x = q.x; c.m.scale.set(q.r * 1.25, Math.min(2.4, q.r * 1.1), 1);
        beds[i].forEach((s, n) => { const z = [-1.15, -.35, 1.05][n], tall = [2.0, 1.55, .72][n] * T * (.25 + .75 * up), wide = q.r * [.95, 1.05, .85][n]; for (let a = 0; a < FN; a++) { const u = a / (FN - 1); for (let j = 0; j < FM; j++) { const d = j / (FM - 1) * 2 - 1, x = clamp(q.x + d * wide, .06 - RULES.edge, RULES.edge - .06), sway = Math.sin(x * 1.3 + u * 2.4 - clock * 3.1 + n * 2) * .16 * u, hump = .62 + .38 * Math.sin(x * 2.1 + n * 1.7 + clock * .8) * Math.sin(x * .9 - clock * .5 + n); s.put(a, j, x + sway - d * .12 * u, .015 + u * tall, z + .1 * Math.sin(x * 3 + n)); s.look(a, j, (1.0 - Math.abs(d) ** 5 * .9) - u / hump * 1.0 + .05, up, [-.16, .03, .06][n] + .16 * (1 - u)); s.uv(a, j, u * tall, x + n * 3.3); } } s.done(); });
        for (let n = many(.6 * up, dt); n--;) sparks(q.x, .4, 1, q.r, .3, 2); if (many(.08 * up, dt)) add(SMOKE, q.x + rnd(-1, 1) * q.r * .7, rnd(1.2, 1.7), -.9, rnd(-.2, .2), rnd(.7, 1.2), 0, rnd(.35, .5), rnd(1.2, 1.8), { g: -.3, grow: 2.2, alpha: .22, heat: .3, spin: rnd(-.4, .4) }); light(q.x, .7, .9, HOT, .9 * up); shine(q.x, 3.2, HOT, .30 * up * (.92 + .08 * Math.sin(clock * 11)));
      } else { beds[i].forEach(s => s.hide()); c.h *= Math.exp(-3 * dt); c.k = Math.max(0, c.k - dt * .8); } c.m.visible = c.k > .01; c.m.material.uniforms.uK.value.set(c.k, c.h);
    });
  }

  // ---------- the rush: he is the head of a comet ----------
  const tails = two(() => many2(2, i => new Skin(scene, 26, 13, flameSkin({ long: 2.0, wide: .44, speed: 9, lick: 1.15, thick: i ? .72 : .92 }), { order: i ? 1.9 : 4 })));
  function drawRush(i, w, dt, golems) {
    const f = w.f[i], A = ABILITIES.blaze, on = golems[i] && f.state === 'ability' && f.ab === 'blaze' && f.t >= A.at && f.t < A.end + 9, S = tails[i]; if (!on) return S.forEach(s => s.hide()); golems[i].world('chest', P); const s = f.face, end = Math.max(0, f.t - A.end) / 9, L = Math.min(3.4, .5 + (Math.min(f.t, A.end) - A.at) * A.v) * (1 - end * .55) + .6;
    S.forEach((q, n) => { for (let a = 0; a < 26; a++) { const u = a / 25; X[a] = P.x + s * (1.15 - u * (L + .4) * (n ? 1.12 : 1)); Y[a] = P.y - .12 + .16 * Math.sin(u * 5 - clock * 16 + n * 2) * u + .22 * u * u; } sheet(q, n ? -.42 : .46, u => (n ? 1.12 : .86) * Math.sqrt(Math.min(1, .03 + u * 4.6)) * (1 - u ** 2 * .62), (u, c) => 1.05 - Math.abs(c) ** 2.2 * .95 - u ** 1.5 * 1.2 - (n ? 0 : ease(1 - Math.abs(u - .30) * 4) * .62), 1 - end, n ? -.05 : .16, n * 5 + i); });
    light(P.x, P.y, .9, HOT, 2 * (1 - end)); shine(P.x - s, 3, HOT, .28 * (1 - end)); for (let n = many(3, dt); n--;) sparks(P.x - s * rnd(0, L), P.y, 1, .2, .7, 1.2, { vx: s * 3 });
  }

  // ---------- the dragon: a head, a long body made of the way it has flown, and a mane of flames along its back ----------
  const DN = 60, DM = 13, DX = new Float32Array(DN), DY = new Float32Array(DN), DZ = new Float32Array(DN), drakes = two(() => ({
    mane: new Skin(scene, DN, DM, flameSkin({ long: 1.5, wide: .34, speed: 6.5, lick: 1.35, thick: .84 }), { order: 4 }), body: new Skin(scene, DN, DM, flameSkin({ long: 1.2, wide: .30, speed: 5, lick: .55, thick: .97 }), { order: 4.4 }),
    top: card(dragonHead(0), 6.2), jaw: card(dragonHead(1), 6), beard: many2(2, () => new Skin(scene, 20, 5, flameSkin({ long: .9, wide: .12, speed: 5, lick: .4, thick: .95 }), { order: 6.4 })), flip: 1, k: 0, open: 0, snap: 0 }));
  function drawDragon(i, w, dt) {
    const o = drakes[i], q = w.dragons.find(q => q.by === i), A = ABILITIES.dragon; if (!q || q.path.length < 3) { o.k = 0; for (const s of [o.mane, o.body, ...o.beard]) s.hide(); o.top.visible = o.jaw.visible = false; return; }
    const p = q.path, len = p.length, left = q.go ? clamp((A.life - q.t) / 32, 0, 1) : 1, birth = q.go ? 1 : clamp(q.t / 10, 0, 1); o.k += (1 - o.k) * Math.min(1, dt * 6);
    for (let n = 0; n < DN; n++) { const u = n / (DN - 1) * (len - 1), a = Math.min(len - 2, u | 0), k = u - a; const c0 = p[Math.max(0, a - 1)], c1 = p[a], c2 = p[a + 1], c3 = p[Math.min(len - 1, a + 2)]; [DX, DY, DZ].forEach((o, d) => { const s0 = c0[d], s1 = c1[d], s2 = c2[d], s3 = c3[d]; o[n] = s1 + .5 * k * (s2 - s0 + k * (2 * s0 - 5 * s1 + 4 * s2 - s3 + k * (3 * (s1 - s2) + s3 - s0))); }); }
    const g = Math.min(2, len - 1), hx = p[0][0] - p[g][0], hy = p[0][1] - p[g][1], hz = p[0][2] - p[g][2], turned = Math.max(.42, Math.hypot(hx, hy) / (Math.hypot(hx, hy, hz) || 1)), face = Math.abs(hx) > .04 ? Math.sign(hx) : Math.sign(o.flip) || 1; o.flip += (face - o.flip) * Math.min(1, dt * 11); const F = o.flip, ang = Math.atan2(hy, hx); o.ang = o.ang === undefined || o.last !== q ? ang : o.ang + Math.atan2(Math.sin(ang - o.ang), Math.cos(ang - o.ang)) * Math.min(1, dt * 20); o.last = q;
    let along = 0; for (let n = 0; n < DN; n++) {
      const a = Math.max(0, n - 1), b = Math.min(DN - 1, n + 1), tx = DX[a] - DX[b], ty = DY[a] - DY[b], tz = DZ[a] - DZ[b], l = Math.hypot(tx, ty, tz) || 1, flat = Math.hypot(tx, ty) || 1, coil = clamp(Math.abs(DZ[n]) * 2.4 + Math.abs(tz) / l * 2.4, 0, 1), turn = coil > .02 && tx * F < 0 ? -1 : 1, n1 = -ty / flat * (1 - coil) * turn, n2 = tx / flat * (1 - coil) * turn + (F < 0 ? -1 : 1) * coil, nl = Math.hypot(n1, n2) || 1, nx = n1 / nl, ny = n2 / nl, side = Math.abs(tz) / l * Math.sign(DX[n] - w.f[i].x) * Math.min(1, coil * 2), u = n / (DN - 1); if (n) along += Math.hypot(DX[n] - DX[n - 1], DY[n] - DY[n - 1], DZ[n] - DZ[n - 1]);
      const thick = A.r * (.62 + .50 * Math.sin(Math.min(1, u * 2.2 + .25) * 2.2)) * (1 - u ** 2.2 * .92) * birth, up = (thick * (1.75 + .30 * Math.sin(along * 5.2 - clock * 9)) + .10) * (1 - .38 * coil), low = thick * 1.18 * (1 - .28 * coil), hi = lerp(low, up, .5 + .5 * F), lo = lerp(up, low, .5 + .5 * F), fade = left * Math.min(1, (1 - u) * 5 + .1) - (1 - left) * u;
      for (let m = 0; m < DM; m++) {
        const c = m / (DM - 1) * 2 - 1, d = c > 0 ? c * hi : c * lo, cap = Math.sqrt(1 - c * c) * thick * side, wave = Math.sin(along * 2.4 - clock * 10) * .07 * u; o.mane.put(n, m, DX[n] + cap * 1.25 + nx * (d + wave) - tx / l * Math.max(0, c * F) * up * .55, DY[n] + ny * (d + wave) - ty / l * Math.max(0, c * F) * up * .55, DZ[n] - .06); o.mane.look(n, m, 1.02 - Math.abs(c) ** 1.7 * 1.02 - u ** 3 * .5 - (1 - left) * .9, clamp(fade * 1.6, 0, 1), -.06); o.mane.uv(n, m, along, d + 3 * i);
        const e = c * thick * .74 * (1 - .15 * coil), scale = .5 + .5 * Math.sin(along * 13 + Math.abs(c) * 2.6), belly = clamp(-c * F, 0, 1); o.body.put(n, m, DX[n] + cap + nx * (e + wave), DY[n] + ny * (e + wave), DZ[n] + .05 + .10 * (1 - c * c)); o.body.look(n, m, 1.25 - c * c * .85 - u ** 4 * .8 - (1 - left) * .8, clamp(fade * 1.8, 0, 1), .10 + .26 * scale * (1 - belly) + .30 * belly - .16 * (1 - scale)); o.body.uv(n, m, along, e + 1.3);
      }
    } o.mane.done(); o.body.done();
    // the head: the upper half and the jaw, which opens as it comes near and snaps shut
    if (q.bites !== o.bit) { o.bit = q.bites; if (q.bites) o.snap = 1; } o.snap *= Math.exp(-5 * dt); const foe = w.f[1 - i], near = q.go && !q.rest ? clamp(1 - (Math.hypot(foe.x - q.x, foe.y + 1 - q.y) - 1.2) / 3, .12, 1) : .15; o.open += (near * .62 * (1 - o.snap) - o.open) * Math.min(1, dt * 12);
    const H0 = 1.02 * birth * (.9 + .1 * o.k), c = Math.cos(o.ang), sn = Math.sin(o.ang), at = (m, x, y, r, z) => { m.visible = left > .02 && birth > .3; m.position.set(DX[0] + c * x * H0 * turned - sn * y * H0 * F, DY[0] + sn * x * H0 * turned + c * y * H0 * F, DZ[0] + z); m.rotation.z = o.ang + r * F; m.scale.set(H0 * 1.28 * turned, H0 * .80 * (Math.abs(F) < .12 ? .12 * (Math.sign(F) || 1) : F), 1); m.material.uniforms.uK.value.set(left, q.go ? 1 : .8); };
    const hinge = [-.05, -.12], r = -o.open, cx = .0 - hinge[0], cy = -hinge[1]; at(o.top, .40, .10 + .10 * o.open, o.open * .30, .20); at(o.jaw, .40 + hinge[0] + cx * Math.cos(r) - cy * Math.sin(r), .10 + hinge[1] + cx * Math.sin(r) + cy * Math.cos(r), r, .16);
    o.beard.forEach((s, n) => { const x0 = DX[0] + c * 1.25 * H0 + sn * F * .02, y0 = DY[0] + sn * 1.25 * H0 + (n ? -.06 : .10); line(20, x0, y0, o.ang + Math.PI - F * (n ? -.42 : .55), 1.5 * birth, n ? -.1 : .1, .16, n * 2 + 1, 10); sheet(s, DZ[0] + .3, u => .055 * (1 - u * .8), (u, v) => 1.1 - v * v * .7 - u * .3, left * birth, .35, n * 4); });
    light(q.x, q.y, 1, HOT, 2.1 * left * birth); shine(q.x, 3.0, HOT, .24 * left * birth); const mid = p[len >> 1]; light(mid[0], mid[1], .8, HOT, 1.1 * left * birth); shine(mid[0], 3.4, HOT, .18 * left * birth);
    for (let n = many(2.4 + 6 * (1 - left), dt); n--;) { const m = Math.random() * DN | 0; sparks(DX[m], DY[m], 1, .3, .3, 1.2); } if (many(.12, dt)) { const m = rnd(.3, 1) * (DN - 1) | 0; add(SMOKE, DX[m], DY[m] + .3, DZ[m] - .4, rnd(-.3, .3), rnd(.6, 1.2), 0, rnd(.3, .5), rnd(.9, 1.4), { g: -.5, grow: 2.2, alpha: .20, heat: .35, spin: rnd(-.4, .4) }); }
  }

  /** One picture of the fire in the world. */
  function draw(w, dt, golems, hands) {
    clock += dt; w.f.forEach((f, i) => {
      const g = golems[i], here = g && f.y > -5, c = here && f.state === 'ability' ? f.ab : ''; let want = 0;
      if (here) {
        if (f.burn > 0) light(f.x, f.y + 1.1, .9, HOT, .22);
        if (c === 'blaze') want = f.t < ABILITIES.blaze.at ? .5 * f.t / ABILITIES.blaze.at : 0; if (c === 'dragon' && f.t < ABILITIES.dragon.go + 8) { const k = ease(f.t / ABILITIES.dragon.go); want = .55 * k; light(f.x, f.y + 1, 1, HOT, 1.2 * k); shine(f.x, 2.6, HOT, .2 * k); }
        if (f.state === 'ult' && f.r.ult === 'sun' && f.t < ULTS.sun.at + 6) want = Math.max(want, .7 * ease(f.t / 20));
        if (c === 'fireball' && f.t < (f.air ? 27 : 11) || c === 'flames' && f.t < 13) { hands(i, H, 'N'); light(H.x, H.y, .5, HOT, .6); for (let n = many(1.0, dt); n--;) add(FLAME, H.x + rnd(-.05, .05), H.y + rnd(-.04, .06), H.z + rnd(0, .12), 0, rnd(.9, 1.6), 0, rnd(.20, .30), rnd(.18, .28), { g: -2, grow: 1.3, stretch: .5, heat: 1.2 }); }
      } coat(i, here ? g : null, f, want, dt);
    });
    drawBalls(w, dt); drawJets(w, dt, hands); drawSuns(w, dt); drawFires(w, dt); for (const i of [0, 1]) { drawRush(i, w, dt, golems); drawDragon(i, w, dt); } drawFans(dt);
  }
  function reset() { fans.forEach(q => { q.t = 9; q.len = 1; }); novas.forEach(q => { q.t = 9; }); marks.forEach(c => { c.k = 0; c.q = null; }); jets.forEach(j => { j.tail = 1; }); coats.forEach(c => { c.k = c.b = 0; c.px = undefined; }); }
  /** Water meets fire. */
  function steam(x, y, k = 1) { for (let n = Math.round(7 * k); n--;) add(MIST, x + rnd(-.4, .4) * k, y + rnd(-.3, .4), rnd(-.2, .4), rnd(-.8, .8), rnd(.8, 2.2), 0, rnd(.3, .6) * Math.sqrt(k), rnd(.6, 1.2), { grow: 2.4, drag: 1.4, g: -.6, alpha: .75 }); }
  return { draw, reset, nova, sunfall, sunburst, fan, steam };
}
