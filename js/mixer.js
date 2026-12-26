// The big moment in the Mixing Lab. Two golems charge up, come apart stone by stone, and all of it is dragged into one whirlpool of both
// their elements. It gets faster, it falls in on itself, for a heartbeat there is nothing, and then it bursts, and somebody new
// is put together out of the stones that come flying back. main.js starts it and passes the time.
import * as THREE from 'three';
import { ELEMENTS } from './data.js';
import { standing } from './fighter.js';
import { GLOW } from './realm.js';

// seconds: they charge up, they come apart, it falls in on itself, it bursts, he is whole again, it is over
export const BEAT = { apart: 1.05, fall: 3.25, burst: 3.62, whole: 4.75, end: 6.0 };
const V = THREE.Vector3, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, out = (u) => 1 - (1 - clamp(u)) ** 3, back = (u) => { u = clamp(u); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; }, TAU = Math.PI * 2;
const MID = new V(0, 1.28, 0), H = new V(), P = new V(), A = new V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QP = new THREE.Quaternion(), E = new THREE.Euler();
const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 7.) * .3 + n2(p * 4.3 + 3.) * .15; }`, FLAT = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export function makeMixer({ scene, fx, realm, swirl, snd, small }) {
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
  // the core they melt into: a ball of both, stirred together
  const o = { uT: u.uT, uSpin: u.uSpin, uA: u.uA, uB: u.uB, uHot: { value: 0 }, uK: { value: 1 } };
  const core = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...blend, uniforms: o, vertexShader: FLAT, fragmentShader: `varying vec2 v; uniform float uT, uSpin, uHot, uK; uniform vec3 uA, uB; ${NOISE}
void main(){ vec2 p = v * 1.5; float r = length(p) + 1e-4; float halo = exp(-max(r - .8, 0.) * 5.5) * smoothstep(1.5, .9, r); if (r > 1.) { vec3 g = (mix(uA, uB, .5 + .5 * sin(atan(p.y, p.x + 1e-5) + uSpin)) + .15) * halo * .9 * uK; gl_FragColor = vec4(g, 0.); return; }
  float z = sqrt(max(1. - r * r, 0.)), t = uSpin * .35; vec3 s = vec3(p, z); s.xz = mat2(cos(t), -sin(t), sin(t), cos(t)) * s.xz; vec2 q = vec2(atan(s.x, s.z + 1e-5) * .5, s.y * 1.4); vec2 w = vec2(fb(q * 2.6 + uT * .5), fb(q * 2.6 + 9. - uT * .4)); float m = fb(q * 2.2 + w * 2.6), vein = pow(clamp(1. - abs(m - .5) * 5., 0., 1.), 3.);
  vec3 c = mix(uA, uB, smoothstep(.42, .58, m + (s.x * .12))); float rim = pow(clamp(1. - z, 0., 1.), 2.2); vec3 L = c * (.40 + .70 * m) + (c + .25) * vein * 1.2 + (c + .22) * rim * 1.2; L = mix(L, vec3(1.5), uHot * uHot * (.25 + .75 * z * z)); gl_FragColor = vec4(min(L, vec3(3.)) * uK, uK); }` }));
  core.position.copy(MID).setZ(.1); core.renderOrder = 3; for (const m of [pool, core]) { m.visible = false; m.frustumCulled = false; scene.add(m); }
  let m = null; const rich = (k) => new THREE.Color(GLOW[k][0]).lerp(new THREE.Color(GLOW[k][1]), .55);      // full colour, never pale

  /** Puts every stone of a golem where `at` says. at(i, home, P, turn): sets P, and gives back [turn, size]. bare: how much of his inside still shows. */
  function scatter(g, at, bare) {
    g.root.updateMatrixWorld(true); g.bits.forEach((b, i) => { const p = b.m.parent; H.copy(b.home); p.localToWorld(H); P.copy(H); const [turn, size] = at(i, H, P), n = i * 2.4; p.worldToLocal(P); b.m.position.copy(P); if (turn) { p.getWorldQuaternion(QP).invert(); Q.setFromEuler(E.set(turn * (1 + rand(n)), turn * (.6 + rand(n + 3)), n)); Q2.copy(b.rot).slerp(QP.multiply(Q), Math.min(1, Math.abs(turn) * .5)); b.m.quaternion.copy(Q2); } else b.m.quaternion.copy(b.rot); b.m.scale.setScalar(Math.max(.001, size)); b.dirty = false; });
    for (const b of g.skins.core.skeleton.bones) b.scale.setScalar(Math.max(.001, bare)); for (const e of g.eyes) if (bare < .02) e.scale.setScalar(.001); g.matAura.uniforms.uAlpha.value = .2 * bare;
  }
  function whole(g) { g.bits.forEach(b => { b.m.position.copy(b.home); b.m.quaternion.copy(b.rot); b.m.scale.setScalar(1); }); for (const b of g.skins.core.skeleton.bones) b.scale.setScalar(1); g.matAura.uniforms.uAlpha.value = .2; }
  const act = (g, anim, t, dt, x, y, face) => { const f = standing(0, face); f.state = 'show'; f.anim = anim; f.t = Math.max(0, t * 60); g.show(f, dt, x, y); };
  const orbit = (i, k, t) => {                       // where stone i of golem k goes round. Everything turns the same way, in rings that lean, and is drawn further in all the time
    const n = i * 3.1 + k * 50, q = clamp((t - BEAT.apart) / (BEAT.fall - BEAT.apart)), wide = small ? .82 : 1, R = (.85 + 1.15 * rand(n)) * wide * (1 - .74 * q * q), a = rand(n + 1) * TAU + k * Math.PI + m.spin * (.75 + .5 * rand(n + 2)), tip = (rand(n + 4) - .5) * 1.5; A.set(Math.cos(a) * R, Math.sin(a) * R * (.62 + .3 * Math.abs(tip)), Math.sin(a + tip) * R * .75); return A.add(MID); };

  return {
    get on() { return !!m; }, get t() { return m ? m.t : 0; }, ready() { return [pool, core]; },
    start(o2) { m = { ...o2, t: 0, spin: 0, feed: 0, said: 0, clack: 0, born: false, out: false, dim: .8 }; const [a, b] = m.was.map(rich); u.uA.value.copy(a); u.uB.value.copy(b); if (Math.abs(u.uA.value.getHSL({}).h - u.uB.value.getHSL({}).h) < .06) u.uB.value.lerp(new THREE.Color('#fff'), .35); snd.play('mixcharge'); },
    /** Straight to the burst. */
    skip() { if (m && !m.born && m.t > .3) { m.t = Math.max(m.t, BEAT.burst - .05); } },
    stop() { if (!m) return; m.golems().forEach(g => { whole(g); g.root.scale.setScalar(1); }); pool.visible = core.visible = false; realm.stands.forEach(s => s.scale.setScalar(1)); m = null; },
    /** One picture of it. Gives back what the camera does: tall (how many meters fit from top to bottom), roll, shake, and whether it is over. */
    tick(dt) {
      const T = BEAT; m.t += dt; let t = m.t; const c = { tall: 4, roll: 0, shake: 0, done: false }, gs = m.golems(), on = (at) => m.said < at && t >= at && (m.said = at, true); u.uT.value += dt;
      if (t < T.burst) {
        const q = clamp((t - T.apart) / (T.fall - T.apart)), fall = clamp((t - T.fall) / .20), hush = t > T.fall + .20; m.spin += dt * (1.4 + 9 * q * q + 14 * fall) * (t > T.apart * .7 ? 1 : 0); u.uSpin.value = m.spin * 1.15;
        c.tall = 4.3 + .3 * ease(t / T.apart) - 1.0 * ease(q) - .5 * fall; c.roll = -.10 * ease(q) * (1 - fall) + .02 * Math.sin(t * 3); c.shake = .05 * ease(t / T.apart) * (t < T.apart ? 1 : 0) + .02 + .13 * q * q * (1 - fall);
        // the two of them: crouch, roar, float up, come apart from the feet to the head
        gs.forEach((g, k) => {
          const x0 = m.xs[k] || (k ? 1.4 : -1.4), up = ease((t - T.apart * .62) / .9), x = x0 * (1 - .45 * ease((t - .75) / 1.2)), y = .75 * up + .04 * Math.sin(t * 9 + k * 2) * up, gone = ease((t - T.apart - .25) / .55); act(g, 'charge', t, dt, x, y, k ? -1 : 1); g.spinY = (k ? -1 : 1) * .5 * (1 - up); g.root.scale.setScalar(1); g.flash = Math.max(g.flash || 0, ease(t / T.apart) * .9); g.rattle = Math.max(g.rattle, .5 * ease(t / T.apart));
          g.visible = true; g.root.visible = !hush; if (t < T.apart * .86) return;
          scatter(g, (i, H, P) => { const late = T.apart * .86 + .42 * clamp(H.y / 2.4) + .14 * rand(i * 7 + k), p = clamp((t - late) / .62), e = p * p * (3 - 2 * p), small2 = 1 - .45 * q * q; orbit(i, k, t); P.lerp(A, e); P.y += Math.sin(p * Math.PI) * .22; if (fall) P.lerp(MID, fall * fall); return [p > 0 ? (t - late) * (2.2 + 3 * rand(i)) : 0, (1 - .25 * e) * small2 * (1 - .9 * fall * fall)]; }, 1 - gone);
        });
        realm.stands.forEach((s, k) => { const b = ease((t - .8) / .8); s.position.y = -.25 * b * b - (t < .9 ? .015 * Math.random() * (t / .9) : 0); s.scale.setScalar(Math.max(.02, 1 - b)); });
        // their elements: first a fountain around each of them, then two streams into the middle
        m.feed += dt * (hush ? 0 : (small ? 26 : 44) * (.5 + 1.1 * q)); const n = Math.floor(m.feed); m.feed -= n;
        gs.forEach((g, k) => { const el = m.was[k], x0 = m.xs[k] || (k ? 1.4 : -1.4); for (let j = 0; j < n; j++) { if (t < T.apart) { if (Math.random() < .6) { const a = Math.random() * TAU, r = .55 + .35 * Math.random(); swirl[el](x0 + Math.cos(a) * r, .1 + Math.random() * .5, 1, 2.6 + 3.4 * t, { dir: Math.PI / 2, spread: .5 }); } continue; } if (fall) continue; const lane = Math.random(), R = (2.35 - 1.2 * q) * (.25 + .85 * lane), a = k * Math.PI + m.spin * 1.15 - Math.log(R + .06) * 1.6 + (Math.random() - .5) * .8; swirl[el](Math.cos(a) * R, MID.y + Math.sin(a) * R * .8, 1, (2.6 + 4.2 * q) * (.6 + .5 * lane), { dir: a + Math.PI / 2 + .55, spread: .35 }); } });
        if (t < T.apart) gs.forEach((g, k) => { const x0 = m.xs[k] || 0; if (Math.random() < dt * 34) fx.puff(x0 + (Math.random() - .5) * 1.1, .2 + Math.random() * 1.4, ELEMENTS[m.was[k]].colors.spark, .7 + t, .3, 0, 3 + 2 * t, true, -.2); });
        // the whirlpool and the core
        const wake = ease((t - T.apart * .85) / .8), size = (3.1 - 1.1 * q * q) * (small ? .85 : 1) * (1 - fall * fall * .97); pool.visible = wake > .01 && !hush; pool.scale.setScalar(Math.max(.05, size)); u.uK.value = wake * (.72 + .28 * q); u.uIn.value = q; u.uRay.value = ease((q - .35) / .65) * 1.1;
        const grow = back(clamp((t - T.apart - .35) / .7)) * (.24 + .50 * q) * (1 + .05 * Math.sin(t * 30) * q); core.visible = t > T.apart + .35; core.scale.setScalar(Math.max(.01, hush ? .05 + .035 * Math.sin(t * 60) : grow * 1.5 * (1 - .93 * fall * fall))); o.uHot.value = hush ? 1 : ease((q - .55) / .45) * .75; o.uK.value = 1;
        m.was.forEach((el, k) => { const col = ELEMENTS[el].colors.spark, s = k ? 1 : -1; fx.flow.light(s * 1.2 * (1 - q), 1.3, 1.3, col, (.5 + 2.6 * q) * (hush ? .15 : 1)); }); if (q > .3 && !hush && Math.random() < dt * 30) fx.burst(MID.x, MID.y, 2, Math.random() < .5 ? u.uA.value : u.uB.value, 4 + 4 * q, { long: .3, g: 2 });
        realm.set({ left: m.was[0], right: m.was[1], dim: .8 - .55 * ease((t - .5) / 1.1) }); if (hush) realm.dim = .06; realm.burst(.2 + .3 * q);
        if (on(.05)) fx.dust(0, 1, .1); if (on(T.apart * .72)) { snd.play('mixroar'); gs.forEach((g, k) => { const x0 = m.xs[k] || 0, col = ELEMENTS[m.was[k]].colors.spark; fx.ring(x0, 1.1, col, 2.0, .45); fx.flash(x0, 1.2, col, 18); swirl[m.was[k]](x0, .9, 16, 6.5, {}); fx.rubble(x0, .1, 10, 5, { wide: .6, stone: g.look.stone }); }); }
        if (on(T.apart)) snd.play('mixspin'); if (on(T.fall)) snd.play('mixsuck');
        return c;
      }
      // ---- the burst
      const e = t - T.burst; if (!m.born) {
        m.born = true; m.boom(); snd.play('mixboom'); const C = { spark: '#' + new THREE.Color(GLOW[m.id][1]).getHexString() }; u.uA.value.copy(rich(m.id)); u.uB.value.set(GLOW[m.id][1]); realm.set({ left: m.id, right: m.id, dim: .7 }); realm.dim = .35; realm.burst(1.6); c.shake = .9; c.tall = 4.6;
        for (const k of [m.id, m.id, ...m.was]) swirl[k](0, MID.y, small ? 18 : 28, 10, {}); fx.smack(0, MID.y, C.spark, 3.1, .34); fx.ring(0, MID.y, C.spark, 4.6, .7); fx.ring(0, MID.y, ELEMENTS[m.was[0]].colors.spark, 3.2, .55); fx.ring(0, MID.y, ELEMENTS[m.was[1]].colors.spark, 2.2, .42); fx.flash(0, MID.y, C.spark, 22); fx.burst(0, MID.y, 60, C.spark, 11, { long: .8, g: 5 });
        return c;
      }
      const g = gs[0], len = T.whole - T.burst; pool.visible = e < .9; pool.scale.setScalar(1.2 + 3.6 * out(e / .8)); m.spin -= dt * 3; u.uSpin.value = m.spin; u.uK.value = 1.1 * (1 - ease(e / .75)); u.uRay.value = 1.2 * (1 - ease(e / .7)); u.uIn.value = 0; core.visible = e < .16; core.scale.setScalar(.6 + 6 * e); o.uHot.value = 1; o.uK.value = 1 - ease(e / .16);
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
