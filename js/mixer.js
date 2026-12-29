// The big moment in the Mixing Lab. The two elements themselves swell up, stretch out into streams, and wind around each other
// into one ball of both. It gets faster, it falls in on itself, for a heartbeat there is nothing, and then it bursts, and somebody new
// is put together out of the stones that come flying back. main.js starts it and passes the time.
import * as THREE from 'three';
import { ELEMENTS } from './data.js';
import { standing } from './fighter.js';
import { GLOW } from './realm.js';
import { BLAZE, noise, soft } from './flow.js';

// seconds: they swell up, they stretch out and wind together, it falls in on itself, it bursts, he is whole again, it is over
export const BEAT = { apart: 1.05, fall: 3.25, burst: 3.62, whole: 4.75, end: 6.0 };
const V = THREE.Vector3, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, out = (u) => 1 - (1 - clamp(u)) ** 3, back = (u) => { u = clamp(u); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; }, TAU = Math.PI * 2;
const MID = new V(0, 1.28, 0), H = new V(), P = new V(), A = new V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QP = new THREE.Quaternion(), E = new THREE.Euler();
const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 7.) * .3 + n2(p * 4.3 + 3.) * .15; }`, FLAT = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export function makeMixer({ scene, fx, realm, swirl, snd, small, essence }) {
  const quad = new THREE.PlaneGeometry(2, 2), blend = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const u = { uT: { value: 0 }, uSpin: { value: 0 }, uK: { value: 0 }, uRay: { value: 0 }, uIn: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } };
  // the whirlpool: two arms, one of each colour, winding into the middle, and beams of light that break out of it
  const pool = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...blend, uniforms: u, vertexShader: FLAT, fragmentShader: `varying vec2 v; uniform float uT, uSpin, uK, uRay, uIn; uniform vec3 uA, uB; ${NOISE}
void main(){ float r = length(v) + 1e-3, a = atan(v.y, v.x + 1e-5); if (r > 1.) discard; float w = log(r + .06) * (2.6 + 2.4 * uIn) + a - uSpin; vec2 q = vec2(cos(w), sin(w));
  float n = fb(q * 2.4 + vec2(r * 5. + uT * .9, 3.)), n3 = fb(vec2(cos(w * 2.), sin(w * 2.)) * 1.7 + r * 8. + uT * 1.7), side = cos(w) + (n - .5) * 1.1, arm = pow(clamp(abs(side), 0., 1.), 1.4) * (.45 + .9 * n3), thread = pow(clamp(1. - abs(n - .5) * 3.4, 0., 1.), 5.);
  vec3 c = mix(uA, uB, smoothstep(-.22, .22, side)); float fall = smoothstep(1., .55, r) * smoothstep(.02, .22, r), glow = exp(-r * 6.5) * 1.1; vec3 L = c * (arm * 1.0 + thread * 1.5) * fall + (mix(uA, uB, .5) + .12) * glow;
  float b = 0.; { float k = n2(vec2(a * 3.8 + uT * .5, uT * 1.1)) * n2(vec2(a * 9.1 - uT * .8, 4.)); b = smoothstep(.30, .62, k) * smoothstep(1., .1, r) * uRay; } L += (mix(uA, uB, .5 + .5 * sin(a * 2. + uSpin)) * 1.1 + .18) * b;
  L = min(max(L * uK, 0.), vec3(3.)); float al = clamp(fall * (arm * .55 + .12) * uK, 0., .85); gl_FragColor = vec4(L, al); }` }));
  pool.position.copy(MID).setZ(-.9); pool.renderOrder = 1;
  // the ball they melt into: both elements as they really look, stirred together like marble
  const KIND = { fire: 0, water: 1, earth: 2, air: 3, lightning: 4, metal: 5, smoke: 6, nature: 7 }, o = { uT: u.uT, uSpin: u.uSpin, uA: u.uA, uB: u.uB, uHot: { value: 0 }, uK: { value: 1 }, uE: { value: new THREE.Vector2(0, 1) }, uM: { value: soft() }, uN: { value: noise() } };
  const LOOK = `varying vec2 v; uniform float uT, uSpin, uHot, uK; uniform vec2 uE; uniform vec3 uA, uB; uniform sampler2D uM, uN; ${NOISE} ${BLAZE}`;
  const core = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: o, fog: false, vertexShader: FLAT, fragmentShader: `${LOOK}
vec3 body(float k, vec2 q, float z){ vec4 a = texture2D(uM, q * .55), b = texture2D(uN, q * .62 + a.xy * .3);
  if (k > 6.5) { vec2 g = q * 2.3; vec3 c2 = vec3(.012, .045, .008) + vec3(.02, .05, .01) * a.x; for (int L = 0; L < 2; L++) { vec2 g3 = g * (1. + .5 * float(L)) + float(L) * 5.3, i = floor(g3), f = fract(g3); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 e3 = vec2(float(x), float(y)), id = i + e3; float r = h2(id + 3.), an = r * 40. + .5 * sin(uT * 2. + r * 30.), cs = cos(an), sn = sin(an); vec2 o3 = f - e3 - .5 - (vec2(h2(id), h2(id + 9.)) - .5) * .6; o3 = vec2(cs * o3.x + sn * o3.y, cs * o3.y - sn * o3.x) / .62; float wd = .42 * max(0., 1. - o3.x * o3.x), dd = 1. - abs(o3.y) / max(wd, .004), m3 = smoothstep(0., .12, dd) * step(abs(o3.x), .99); vec3 lf = mix(vec3(.05, .20, .02), vec3(.36, .74, .08), h2(id + 21.)) * (o3.y > 0. ? 1.1 : .72); if (r > .86) lf = vec3(1.0, .30, .55); lf = mix(lf, vec3(.85, 1.1, .4), smoothstep(.05, 0., abs(o3.y)) * .7); c2 = mix(c2, lf, m3); } } return c2; }
  if (k > 5.5) { vec2 g = q * .34 + (a.xy - .5) * .28 + vec2(0., -uT * .06), g1 = g + vec2(-.03, .05); float n0 = (.42 - abs(texture2D(uM, g).z * 2. - 1.)) * .95 + (.42 - abs(texture2D(uM, g * 2.1).x * 2. - 1.)) * .6, n1 = (.42 - abs(texture2D(uM, g1).z * 2. - 1.)) * .95 + (.42 - abs(texture2D(uM, g1 * 2.1).x * 2. - 1.)) * .6, l = clamp(.42 + (n0 - n1) * 1.1 + n0 * .25, 0., 1.); vec3 c = mix(vec3(.03, .026, .042), vec3(.22, .20, .28), smoothstep(.05, .5, l)); c = mix(c, vec3(.72, .67, .84), smoothstep(.5, 1., l)); return c + vec3(1.7, .40, .04) * smoothstep(.10, .40, -n0) * smoothstep(.5, .7, b.y); }
  if (k > 4.5) { vec2 g = q * 2.1, c = floor(g), f = fract(g); float id = h2(c + 3.), e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), s = texture2D(uN, vec2(q.x * .12, q.y * 1.9)).x, sh = pow(.5 + .5 * sin(q.x * 2.2 + q.y * 1.5 + a.x * 5. - uT * 1.6), 5.), rv = length(min(f, 1. - f) - .17); vec3 m = mix(vec3(.10, .13, .17), vec3(.52, .60, .70), s * .55 + id * .4) + vec3(.95, 1.05, 1.15) * sh * .8; m += vec3(.5) * smoothstep(.07, .03, rv); return mix(m, vec3(1.7, .62, .10), smoothstep(.07, .02, e)); }
  if (k > 3.5) { float hot = 0.; for (int i = 0; i < 3; i++) { float j = float(i); vec4 n = texture2D(uM, q * (.42 + .3 * j) + a.xy * .22 + vec2(uT * (.13 - .1 * j), j * .37 - uT * .09)); float x = n.x * .6 + n.w * .4 - .5; hot += .00022 / (x * x + .00016) * (1. - .22 * j); } return vec3(.02, .025, .16) + vec3(.10, .12, .62) * smoothstep(.35, .8, a.y) + vec3(1.35, 1.02, .30) * min(hot, 1.5); }
  if (k < .5) { float n = texture2D(uM, q * .5 + a.xy * .35 - vec2(0., uT * .5)).z * .55 + texture2D(uM, q * 1.1 + a.zw * .3 - vec2(uT * .2, uT * .9)).w * .45; return blaze(.22 + n * 1.15 + z * .15); }
  if (k < 1.5) { float w = texture2D(uM, q * .6 + a.xy * .4 + vec2(uT * .12, -uT * .2)).y, l = pow(clamp(1. - abs(w - .5) * 5., 0., 1.), 3.); return mix(vec3(.004, .07, .34), vec3(.02, .34, .86), smoothstep(.2, .8, w)) + vec3(.35, .75, 1.) * l * .8 + vec3(.9) * pow(clamp(b.x, 0., 1.), 6.) * .5; }
  if (k < 2.5) { vec2 g = q * 1.7, c = floor(g), f = fract(g); float d1 = 9., d2 = 9., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o2 = vec2(float(x), float(y)), h = vec2(h2(c + o2), h2(c + o2 + 19.)); float d = length(o2 + h - f); if (d < d1) { d2 = d1; d1 = d; id = h.x; } else d2 = min(d2, d); } float gap = smoothstep(.16, .0, d2 - d1); return mix(vec3(.30, .215, .145) * (.55 + .7 * id) * (.75 + .6 * b.y), vec3(1.6, .72, .16) * (.8 + .4 * sin(uT * 5. + id * 9.)), gap); }
  float s = texture2D(uM, vec2(q.x * .35 - uT * .7, q.y * 1.5) + a.xy * .12).x, t2 = texture2D(uM, vec2(q.x * .5 - uT * 1.1, q.y * 2.6)).y; float l = smoothstep(.52, .74, s * .5 + t2 * .5); return mix(vec3(.10, .36, .32), vec3(.42, .82, .74), s) + vec3(.75, .95, .9) * l; }
void main(){ vec2 p = v * 1.5; float r = length(p) + 1e-4; if (r > 1.) discard; float z = sqrt(max(1. - r * r, 0.)), t = uSpin * .35; vec2 q = p / (1. + z) * 1.7; float w = t + (1. - r) * 2.6, cs = cos(w), sn = sin(w); q = mat2(cs, -sn, sn, cs) * q; vec2 e = texture2D(uM, q * .32 + vec2(uT * .10, -uT * .07)).xy - .5; vec2 f = q + e * 2.1; float m = f.x * .55 + (texture2D(uM, f * .30 + .4).z - .5) * 1.3, side = smoothstep(-.10, .10, m), seam = exp(-m * m * 90.);
  vec3 L = mix(body(uE.x, q * 1.2 + e, z), body(uE.y, q * 1.2 - e + 3., z), side); L *= .62 + .55 * z; L += (mix(uA, uB, side) + .35) * seam * .9; float rim = pow(clamp(1. - z, 0., 1.), 2.4); L += (mix(uA, uB, side) + .25) * rim * .9; L = mix(L, vec3(1.7), uHot * uHot * (.25 + .75 * z * z)); L = min(L, vec3(3.)) * (.25 + .75 * uK); gl_FragColor = vec4(L, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  const halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...blend, uniforms: o, vertexShader: FLAT, fragmentShader: `${LOOK}
void main(){ float r = length(v) * 2.4; float g = exp(-max(r - 1., 0.) * 2.6) * smoothstep(2.4, 1.2, r); vec3 c = mix(uA, uB, .5 + .5 * sin(atan(v.y, v.x + 1e-5) + uSpin)) + .12; gl_FragColor = vec4(min(c * g * (.75 + uHot), vec3(3.)) * uK, 0.); }` }));
  core.position.copy(MID); halo.position.copy(MID).setZ(-.05); core.renderOrder = 2; halo.renderOrder = 3; for (const m of [pool, core, halo]) { m.visible = false; m.frustumCulled = false; scene.add(m); }
  let m = null; const rich = (k) => k === 'lightning' ? new THREE.Color(GLOW[k][1]) : new THREE.Color(GLOW[k][0]).lerp(new THREE.Color(GLOW[k][1]), .55);      // full colour, never pale

  /** Puts every stone of a golem where `at` says. at(i, home, P, turn): sets P, and gives back [turn, size]. bare: how much of his inside still shows. */
  function scatter(g, at, bare) {
    g.root.updateMatrixWorld(true); g.bits.forEach((b, i) => { const p = b.m.parent; H.copy(b.home); p.localToWorld(H); P.copy(H); const [turn, size] = at(i, H, P), n = i * 2.4; p.worldToLocal(P); b.m.position.copy(P); if (turn) { p.getWorldQuaternion(QP).invert(); Q.setFromEuler(E.set(turn * (1 + rand(n)), turn * (.6 + rand(n + 3)), n)); Q2.copy(b.rot).slerp(QP.multiply(Q), Math.min(1, Math.abs(turn) * .5)); b.m.quaternion.copy(Q2); } else b.m.quaternion.copy(b.rot); b.m.scale.setScalar(Math.max(.001, size)); b.dirty = false; });
    for (const b of g.skins.core.skeleton.bones) b.scale.setScalar(Math.max(.001, bare)); for (const e of g.eyes) if (bare < .02) e.scale.setScalar(.001); g.matAura.uniforms.uAlpha.value = .2 * bare;
  }
  function whole(g) { g.bits.forEach(b => { b.m.position.copy(b.home); b.m.quaternion.copy(b.rot); b.m.scale.setScalar(1); }); for (const b of g.skins.core.skeleton.bones) b.scale.setScalar(1); g.matAura.uniforms.uAlpha.value = .2; }
  const act = (g, anim, t, dt, x, y, face) => { const f = standing(0, face); f.state = 'show'; f.anim = anim; f.t = Math.max(0, t * 60); g.show(f, dt, x, y); };
  const paths = [0, 1].map(() => Array.from({ length: essence.N }, () => new V())), HOMES = [new V(), new V()], S0 = new V(), PULL = BEAT.fall - BEAT.apart + .25;
  /** Where the head of stream k is, s seconds after it left its ball: around and around the middle, and closer and closer. */
  function way(k, s, to) { const home = HOMES[k]; if (s <= 0) return to.copy(home); const q = clamp(s / PULL), wide = small ? .84 : 1, R = (1.36 * (1 - .76 * Math.pow(q, 1.25))) * wide, a = (k ? 0 : Math.PI) + 2.4 * s + 2.55 * s * s, tip = k ? .75 : -.75; to.set(Math.cos(a) * R, Math.sin(a) * R * .86, Math.sin(a + tip) * R * .62).add(MID); return to.lerpVectors(home, to, ease(s / .62)); }

  return {
    get on() { return !!m; }, get t() { return m ? m.t : 0; }, ready() { essence.ready(); return [pool, core, halo]; },
    start(o2) { essence.ready(); m = { ...o2, t: 0, spin: 0, feed: 0, said: 0, clack: 0, born: false, out: false, dim: .8 }; const [a, b] = m.was.map(rich); o.uE.value.set(KIND[m.was[0]] ?? 0, KIND[m.was[1]] ?? 1); u.uA.value.copy(a); u.uB.value.copy(b); if (Math.abs(u.uA.value.getHSL({}).h - u.uB.value.getHSL({}).h) < .06) u.uB.value.lerp(new THREE.Color('#fff'), .35); snd.play('mixcharge'); },
    /** Straight to the burst. */
    skip() { if (m && !m.born && m.t > .3) { m.t = Math.max(m.t, BEAT.burst - .05); } },
    stop() { if (!m) return; m.golems().forEach(g => { whole(g); g.root.scale.setScalar(1); }); pool.visible = core.visible = halo.visible = false; essence.hide(); realm.stands.forEach(s => s.scale.setScalar(1)); m = null; },
    /** One picture of it. Gives back what the camera does: tall (how many meters fit from top to bottom), roll, shake, and whether it is over. */
    tick(dt) {
      const T = BEAT; m.t += dt; let t = m.t; const c = { tall: 4, roll: 0, shake: 0, done: false }, gs = m.golems(), on = (at) => m.said < at && t >= at && (m.said = at, true); u.uT.value += dt;
      if (t < T.burst) {
        const q = clamp((t - T.apart) / (T.fall - T.apart)), fall = clamp((t - T.fall) / .20), hush = t > T.fall + .20; m.spin += dt * (1.4 + 9 * q * q + 14 * fall) * (t > T.apart * .7 ? 1 : 0); u.uSpin.value = m.spin * 1.15;
        c.tall = 4.3 + .3 * ease(t / T.apart) - 1.0 * ease(q) - .5 * fall; c.roll = -.10 * ease(q) * (1 - fall) + .02 * Math.sin(t * 3); c.shake = .05 * ease(t / T.apart) * (t < T.apart ? 1 : 0) + .02 + .13 * q * q * (1 - fall);
        // the two elements: they swell and shake, then stretch out into streams that wind around each other until nothing of the balls is left
        gs.forEach(g => { g.root.visible = false; });
        m.was.forEach((el, k) => {
          const x0 = m.xs[k] || (k ? 1.4 : -1.4), up = ease(t / T.apart), s = t - T.apart * .84, left = 1 - ease(s / 1.15), jit = .05 * up * (s < 0 ? 1 : 0), home = HOMES[k].set(x0 * (1 - .10 * up) + (Math.random() - .5) * jit, 1.28 + .10 * Math.sin(t * 3 + k * 2) * (1 - up) + (Math.random() - .5) * jit, 0); S0.copy(home); if (fall) S0.lerp(MID, fall * fall);
          const r = .62 * (1 + .34 * up + .05 * Math.sin(t * 26) * up) * Math.sqrt(Math.max(0, left)) * (hush ? 0 : 1), long = s < 1.15 ? Math.max(.02, s) : 1.15 - .62 * ease((s - 1.15) / 1.1), pts = paths[k]; if (hush) { if (essence.on) essence.hide(); return; }
          if (s > .02) for (let i = 0; i < pts.length; i++) { way(k, s - (1 - i / (pts.length - 1)) * long, pts[i]); if (fall) pts[i].lerp(MID, fall * fall); }
          essence.show(k, el, S0, r, dt, s > .02 ? pts : null, (.34 - .14 * q) * (small ? .9 : 1) * (1 - .8 * fall), ease(s / .2));
        });
        realm.stands.forEach((s, k) => { const b = ease((t - .8) / .8); s.position.y = -.25 * b * b - (t < .9 ? .015 * Math.random() * (t / .9) : 0); s.scale.setScalar(Math.max(.02, 1 - b)); });
        // and what flies off them: first a fountain around each, then all around the middle
        m.feed += dt * (hush ? 0 : (small ? 14 : 24) * (.5 + 1.1 * q)); const n = Math.floor(m.feed); m.feed -= n;
        gs.forEach((g, k) => { const el = m.was[k], x0 = m.xs[k] || (k ? 1.4 : -1.4); for (let j = 0; j < n; j++) { if (t < T.apart) { if (Math.random() < .6) { const a = Math.random() * TAU, r = .55 + .35 * Math.random(); swirl[el](x0 + Math.cos(a) * r, .9 + Math.random() * .7, 1, 2 + 3 * t, { dir: a, spread: .5 }); } continue; } if (fall) continue; const lane = Math.random(), R = (2.35 - 1.2 * q) * (.25 + .85 * lane), a = k * Math.PI + m.spin * 1.15 - Math.log(R + .06) * 1.6 + (Math.random() - .5) * .8; swirl[el](Math.cos(a) * R, MID.y + Math.sin(a) * R * .8, 1, (2.6 + 4.2 * q) * (.6 + .5 * lane), { dir: a + Math.PI / 2 + .55, spread: .35 }); } });
        if (t < T.apart) gs.forEach((g, k) => { const x0 = m.xs[k] || 0; if (Math.random() < dt * 34) fx.puff(x0 + (Math.random() - .5) * 1.1, .7 + Math.random() * 1.2, ELEMENTS[m.was[k]].colors.spark, .7 + t, .3, 0, 3 + 2 * t, true, -.2); });
        // the whirlpool and the core
        const wake = ease((t - T.apart * .85) / .8), size = (3.1 - 1.1 * q * q) * (small ? .85 : 1) * (1 - fall * fall * .97); pool.visible = wake > .01 && !hush; halo.visible = core.visible; pool.scale.setScalar(Math.max(.05, size)); u.uK.value = wake * (.42 + .40 * q); u.uIn.value = q; u.uRay.value = ease((q - .35) / .65) * 1.1;
        const grow = back(clamp((t - T.apart - .75) / .7)) * (.16 + .58 * q) * (1 + .05 * Math.sin(t * 30) * q); core.visible = halo.visible = t > T.apart + .75; core.scale.setScalar(Math.max(.01, hush ? .05 + .035 * Math.sin(t * 60) : grow * 1.5 * (1 - .93 * fall * fall))); halo.scale.setScalar(core.scale.x * 1.6); o.uHot.value = hush ? 1 : ease((q - .55) / .45) * .75; o.uK.value = 1;
        m.was.forEach((el, k) => { const col = ELEMENTS[el].colors.spark, s = k ? 1 : -1; fx.flow.light(s * 1.2 * (1 - q), 1.3, 1.3, col, (.5 + 2.6 * q) * (hush ? .15 : 1)); }); if (q > .3 && !hush && Math.random() < dt * 30) fx.burst(MID.x, MID.y, 2, Math.random() < .5 ? u.uA.value : u.uB.value, 4 + 4 * q, { long: .3, g: 2 });
        realm.set({ left: m.was[0], right: m.was[1], dim: .8 - .55 * ease((t - .5) / 1.1) }); if (hush) realm.dim = .06; realm.burst(.2 + .3 * q);
        if (on(.05)) fx.dust(0, 1, .1); if (on(T.apart * .72)) { snd.play('mixroar'); m.was.forEach((el, k) => { const x0 = m.xs[k] || 0, col = ELEMENTS[el].colors.spark; fx.ring(x0, 1.28, col, 2.0, .45); fx.flash(x0, 1.3, col, 18); swirl[el](x0, 1.28, 18, 6.5, {}); }); }
        if (on(T.apart)) snd.play('mixspin'); if (on(T.fall)) snd.play('mixsuck');
        return c;
      }
      // ---- the burst
      const e = t - T.burst; if (!m.born) {
        m.born = true; essence.hide(); m.boom(); snd.play('mixboom'); const C = { spark: '#' + new THREE.Color(GLOW[m.id][1]).getHexString() }; u.uA.value.copy(rich(m.id)); u.uB.value.set(GLOW[m.id][1]); realm.set({ left: m.id, right: m.id, dim: .7 }); realm.dim = .35; realm.burst(1.6); c.shake = .9; c.tall = 4.6;
        for (const k of [m.id, m.id, ...m.was]) swirl[k](0, MID.y, small ? 18 : 28, 10, {}); fx.smack(0, MID.y, C.spark, 3.1, .34); fx.ring(0, MID.y, C.spark, 4.6, .7); fx.ring(0, MID.y, ELEMENTS[m.was[0]].colors.spark, 3.2, .55); fx.ring(0, MID.y, ELEMENTS[m.was[1]].colors.spark, 2.2, .42); fx.flash(0, MID.y, C.spark, 22); fx.burst(0, MID.y, 60, C.spark, 11, { long: .8, g: 5 });
        return c;
      }
      const g = gs[0], len = T.whole - T.burst; pool.visible = e < .9; pool.scale.setScalar(1.2 + 3.6 * out(e / .8)); m.spin -= dt * 3; u.uSpin.value = m.spin; u.uK.value = 1.1 * (1 - ease(e / .75)); u.uRay.value = 1.2 * (1 - ease(e / .7)); u.uIn.value = 0; core.visible = false; halo.visible = e < .16; halo.scale.setScalar(1.4 + 8 * e); o.uHot.value = 1; o.uK.value = 1 - ease(e / .16);
      const land = ease((e - .15) / .7), pose = e - len + .42; act(g, 'born', Math.max(0, pose), dt, 0, .28 * (1 - ease((e - len + .15) / .2)), 1); g.spinY = -.95 - .9 * (1 - out(e / len)) + .55 * ease((e - len - .75) / .6); g.root.visible = true; g.root.scale.setScalar(1);
      realm.stands.forEach((s, k) => { s.scale.setScalar(k ? .001 : Math.max(.02, back(e / .6))); s.position.set(0, 0, 0); });
      if (e < len) {
        // his stones hang in the air where the burst threw them, then snap into place, feet first
        let home = 0; scatter(g, (i, H, P) => { const n = i * 5.3 + 9, a = rand(n) * TAU, R = 1.5 + 1.5 * rand(n + 1), up = .12 + .62 * clamp(H.y / 2.3) + .06 * rand(n + 2), p = clamp((e / len - up) / .20), w = back(p), f = out(e / .35); A.set(Math.cos(a + e * .9) * R * f, MID.y + Math.sin(a + e * .9) * R * .72 * f, (.9 * rand(n + 3) - .1) * R * .5 * f); P.lerpVectors(A, H, w); if (p >= 1) home++; return [p < 1 ? (1 - p) * (3 + 4 * rand(n + 4)) + .001 : 0, (.35 + .65 * f) * (1 + .22 * Math.sin(p * Math.PI))]; }, ease((e / len - .42) / .5));
        if (home > m.clack) { if (home - m.clack > 1 || home % 2) snd.play('clack', { n: home }); m.clack = home; g.rattle = Math.max(g.rattle, .25); const y = .15 + 2.1 * home / g.bits.length; fx.burst((Math.random() - .5) * .7, y, 5, ELEMENTS[m.id].colors.spark, 3.4, { long: .25 }); fx.puff((Math.random() - .5) * .5, y, ELEMENTS[m.id].colors.spark, .8, .16, 0, 0, true, .4); }
        c.tall = 4.4 - 1.3 * out(e / len); c.roll = .05 * (1 - land); c.shake = .02;
      } else {
        if (!m.out) { m.out = true; whole(g); g.flash = 1; g.rattle = 1; g.life.tallV += 4; c.shake = .32; snd.play('mixroar', { k: 1.4 }); m.roar(); const C = ELEMENTS[m.id].colors; fx.ring(0, 1.25, C.spark, 3.6, .55); fx.flash(0, 1.4, C.spark, 30); swirl[m.id](0, 1.0, small ? 18 : 30, 8.5, {}); }
        const s = e - len; c.tall = 3.1 + .55 * ease(s / .9) - .3 * Math.exp(-s * 7); c.shake = Math.max(c.shake, .10 * Math.exp(-s * 4)); if (Math.random() < dt * 26 && s < 1) swirl[m.id]((Math.random() - .5) * 1.5, .2 + Math.random() * 1.6, 1, 2.2, { dir: Math.PI / 2, spread: 1 });
      }
      if (t >= T.end) { this.stop(); c.done = true; } return c;
    },
  };
}
