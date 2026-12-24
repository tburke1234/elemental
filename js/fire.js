// The Fire powers: fireballs, the flamethrower, the burning aura, the sun and the phoenix. Rules in sim.js, numbers in data.js.
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { SHARED } from './golem.js';
import { FLAME, SMOKE, EMBER, MIST, noise, HEAT } from './flow.js';
import { Skin, flameSkin, fireBall } from './surface.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, two = f => [0, 1].map(f), HOT = '#ff8a30', LICKS = ['fistR', 'fistL', 'faR', 'faL', 'uaR', 'uaL', 'chest', 'chest', 'head', 'hips', 'thR', 'thL', 'shR', 'shL'];

export function makeFire(scene, flow, circle) {
  const { add, many, light, shine, blaze } = flow, plane = new THREE.PlaneGeometry(2, 2), P = V(), Q = V(), H = V(), card = (m, o) => { const q = new THREE.Mesh(plane, m); q.visible = false; q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; }; let clock = 0;

  // ---------- burning people ----------
  /** Flames that lick up from between his stones. k: how many */
  function lick(g, f, k, big, dt) {
    for (let n = many(k, dt); n--;) { g.world(LICKS[Math.random() * LICKS.length | 0], P); const s = big * rnd(.7, 1.3); add(FLAME, P.x + rnd(-.13, .13), P.y + rnd(-.10, .16), P.z + rnd(-.14, .20), -f.vx * 14 + rnd(-.25, .25), rnd(.5, 1.5) + f.vy * 20, 0, .15 * s, rnd(.28, .52), { g: -3.4, drag: 1.6, grow: 1.5, turb: 6, stretch: .10, heat: rnd(.8, 1.08) }); }
    for (let n = many(k * .22, dt); n--;) { g.world(LICKS[Math.random() * LICKS.length | 0], P); add(EMBER, P.x + rnd(-.2, .2), P.y, P.z + rnd(-.1, .2), rnd(-.6, .6) - f.vx * 10, rnd(1, 2.6), rnd(-.3, .5), rnd(.014, .028), rnd(.5, 1.1), { g: -.6, drag: .8, turb: 10, stretch: .1 }); } if (many(k * .05, dt)) add(SMOKE, f.x + rnd(-.3, .3), f.y + rnd(1.4, 2), -.2, 0, rnd(.5, 1), 0, rnd(.25, .4), 1.1, { g: -.6, grow: 2.4, alpha: .32, heat: 0, spin: rnd(-.5, .5) });
  }

  // ---------- fireballs ----------
  const comets = Array.from({ length: 8 }, (_, i) => { const m = fireBall(false); m.uniforms.uK.value.z = i * .37; return card(m, 6); });
  function drawBalls(w, dt) {
    comets.forEach((c, i) => {
      const b = w.balls[i]; c.visible = !!b; if (!b) return; const a = Math.atan2(b.vy, b.vx), k = b.r / .34 * Math.min(1, .45 + b.t / 9), L = 1.30 * k, cx = Math.cos(a), cy = Math.sin(a); c.position.set(b.x - cx * .52 * L, b.y - cy * .52 * L, .12); c.scale.set(L, .60 * k, 1); c.material.uniforms.uK.value.w = a;
      light(b.x, b.y, .5, HOT, 1.0 * k); shine(b.x, 1.7 * k, HOT, .20 * k);
      for (let n = many(1.5 * k, dt); n--;) add(FLAME, b.x - cx * rnd(.2, .7) * k, b.y - cy * .4 + rnd(-.13, .13) * k, rnd(-.1, .2), b.vx * 60 * rnd(.15, .5), b.vy * 30 + rnd(-.4, .7), 0, rnd(.12, .22) * k, rnd(.22, .42), { g: -2.4, drag: 2.4, grow: 1.7, turb: 6, stretch: .07, heat: rnd(.8, 1.05) }); for (let n = many(.9 * k, dt); n--;) add(EMBER, b.x - cx * .3, b.y + rnd(-.18, .18), rnd(-.1, .3), b.vx * 60 * rnd(-.05, .5), rnd(-.8, 1.6), rnd(-.5, .7), rnd(.014, .03), rnd(.4, .9), { g: 2, drag: 1, turb: 8, stretch: .1, floor: 2 }); if (many(.2 * k, dt)) add(SMOKE, b.x - cx * 1.1 * k, b.y + rnd(-.1, .2), -.1, b.vx * 8, rnd(.3, .8), 0, .26 * k, .9, { g: -.6, grow: 2.4, alpha: .32, heat: .6 });
    });
  }

  // ---------- the flamethrower ----------
  function drawJets(w, dt, hands) {
    for (const j of w.jets) {
      const f = w.f[j.by], s = f.face, live = clamp(j.t / 5, 0, 1); hands(j.by, H); H.x += s * .16; const reach = ABILITIES.flames.reach;
      for (let n = many(6.5 * live, dt); n--;) { const a = rnd(-1, 1), v = rnd(9.5, 13.5), l = reach / v * rnd(.95, 1.35); add(FLAME, H.x + s * rnd(0, .25), H.y + a * .05, H.z + rnd(-.08, .10), s * v, a * 1.7 + .2, rnd(-.8, 1), rnd(.085, .13), l, { g: -4.2, drag: 1.7, grow: rnd(3.0, 4.6), turb: 9, stretch: .045, heat: rnd(1.0, 1.35) }); }
      for (let n = many(1.8 * live, dt); n--;) add(FLAME, H.x, H.y, H.z, s * rnd(11, 15), rnd(-.4, .4), 0, rnd(.07, .10), rnd(.10, .16), { grow: 2.2, stretch: .10, heat: 1.7 });       // white hot at his hands
      for (let n = many(1.8 * live, dt); n--;) add(EMBER, H.x + s * rnd(.2, 2), H.y + rnd(-.2, .3), rnd(-.2, .4), s * rnd(4, 11), rnd(-1.4, 3), rnd(-1, 1.4), rnd(.014, .032), rnd(.4, 1), { g: 1.5, drag: 1.4, turb: 12, stretch: .1, floor: 2 }); if (many(.55, dt)) add(SMOKE, H.x + s * j.len * rnd(.8, 1.1), H.y + rnd(.1, .7), -.1, s * rnd(1, 3), rnd(.8, 1.6), 0, rnd(.35, .6), rnd(.8, 1.3), { g: -.9, drag: 1.4, grow: 2.3, alpha: .42, heat: 1, spin: rnd(-.6, .6) });
      light(H.x + s * j.len * .6, H.y, .7, HOT, 1.5 * live); shine(H.x + s * j.len * .6, 2.6, HOT, .22 * live);
    }
  }

  // ---------- the sun ----------
  const orbs = two(() => card(fireBall(true), 5)), rings = two(circle), novas = Array.from({ length: 3 }, () => ({ m: card(fireBall(true), 7), t: 9, size: 1, len: 1 })); let nv = 0;
  function drawSuns(w, dt) {
    const S = w.suns; orbs.forEach((m, i) => {
      const s = S[i]; m.visible = !!s; rings[i].g.visible = !!(s && s.go); if (!s) return; const R = s.R * (1 + .012 * Math.sin(clock * 21)); m.position.set(s.x, s.y, -.25); m.scale.set(R * 1.75, R * 1.75, 1); light(s.x, s.y - R * .8, 1.6, HOT, 1.0 + 1.5 * R); shine(s.x, 1.6 + R * 2.4, HOT, .05 + .13 * R);
      for (let n = many(.8 + R * 1.3, dt); n--;) { const a = rnd(0, 6.283); add(FLAME, s.x + Math.cos(a) * R * .97, s.y + Math.sin(a) * R * .97, rnd(-.3, .2), Math.cos(a) * rnd(.3, 1.6) + s.vx * 30, Math.sin(a) * rnd(.3, 1.6) + .3 + s.vy * 30, 0, rnd(.14, .26) * (.5 + R * .5), rnd(.35, .7), { g: -1, drag: 1, grow: 1.8, turb: 5, stretch: .10, heat: rnd(.85, 1.05) }); }
      if (!s.go) for (let n = many(2.2, dt); n--;) { const a = rnd(0, 6.283), d = R + rnd(.9, 2), l = rnd(.35, .6); add(EMBER, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, rnd(-.3, .6), -Math.cos(a) * (d - R * .7) / l, -Math.sin(a) * (d - R * .7) / l, 0, rnd(.02, .042), l, { stretch: .12 }); }      // it draws the heat in
      else { const c = rings[i], p = clamp(s.t / s.len, 0, 1), beat = .5 + .5 * Math.sin(s.t * (.25 + p * .6)), r = ABILITIES.sun.r; c.g.position.set(s.to, .02, 0); c.g.scale.set(r, 1, Math.min(r, 2.3)); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .65 + .35 * beat; c.fill.material.opacity = .22 + .22 * p; const back = Math.atan2(-s.vy, -s.vx); for (let n = many(2.6, dt); n--;) { const a = back + rnd(-1.35, 1.35); add(FLAME, s.x + Math.cos(a) * R * 1.02, s.y + Math.sin(a) * R * 1.02, -.5, -s.vx * 28 + rnd(-.4, .4), -s.vy * 28 + rnd(-.2, 1), 0, rnd(.22, .42), rnd(.4, .8), { g: -1.2, drag: 1.2, grow: 1.6, turb: 6, stretch: .08, heat: rnd(.7, .9) }); } }
    });
    for (const q of novas) { q.m.visible = q.t < q.len; if (!q.m.visible) continue; q.t += dt; const k = Math.min(1, q.t / q.len), s = q.size * (1 - (1 - k) ** 3.2) * 1.75 + .05; q.m.scale.set(s, s, 1); q.m.material.uniforms.uK.value.y = (1 - k) ** 1.6; light(q.m.position.x, q.m.position.y, 1.5, HOT, 3 * (1 - k)); shine(q.m.position.x, q.size * 2.2, HOT, .7 * (1 - k)); }
  }
  /** A ball of fire that swells and is gone. */
  function nova(x, y, size, len = .5) { const q = novas[nv = (nv + 1) % 3]; q.t = 0; q.size = size; q.len = len; q.m.position.set(x, y, .3); }
  /** The sun lands: everything goes up. */
  function sunfall(x) {
    nova(x, .9, 2.7, .62); blaze(x, .5, 46, 9.5, { dir: 1.57, spread: 1.7, wide: 1.3, deep: 1.2, size: 2.1, long: 1.5, smoke: 1.6 }); blaze(x, .3, 20, 12, { dir: 0, spread: .25, deep: 1, size: 1.4, smoke: .4 }); blaze(x, .3, 20, 12, { dir: 3.14, spread: .25, deep: 1, size: 1.4, smoke: .4 });
    for (let n = 14; n--;) add(SMOKE, x + rnd(-1.6, 1.6), rnd(.4, 2), rnd(-1, .2), rnd(-1, 1), rnd(1.4, 3.6), 0, rnd(.7, 1.2), rnd(1.4, 2.4), { g: -.4, drag: .9, grow: 2.2, alpha: .55, heat: 1.6, spin: rnd(-.4, .4) });
  }

  // ---------- the ground that goes on burning ----------
  const scorchM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector2(0, 0) } }, vertexShader: 'varying vec2 v;varying vec3 vW;void main(){v=position.xy;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying vec3 vW;uniform sampler2D uN;uniform float uTime;uniform vec2 uK;${HEAT}void main(){if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;float r=length(v),n=texture2D(uN,v*.42+.3).x,m=texture2D(uN,v*1.1).y;float a=smoothstep(1.,.45,r+(n-.5)*.5);float crack=pow(max(0.,1.-abs(m-.5)*2.6),9.)*(1.-r)*uK.y*(.7+.3*sin(uTime*3.+n*20.));vec3 C=mix(vec3(.012,.009,.008),heat(.75)*1.2,clamp(crack*1.6,0.,1.));gl_FragColor=vec4(C,a*uK.x*.86);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), marks = two(() => { const m = card(scorchM(), 1); m.rotation.x = -Math.PI / 2; m.position.y = .008; return { m, q: null, k: 0, h: 0 }; });
  function drawFires(w, dt) {
    marks.forEach((c, i) => {
      const q = w.fires[i], A = ABILITIES.sun; if (q) { if (c.q !== q) { c.q = q; c.k = 0; } c.k = Math.min(1, c.k + dt * 5); const left = clamp((A.burns - q.t) / 50, 0, 1), up = Math.min(1, q.t / 20) * left; c.h = up; c.m.position.x = q.x; c.m.scale.set(q.r * 1.25, Math.min(2.4, q.r * 1.1), 1);
        for (let n = many(4.6 * up, dt); n--;) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()), x = q.x + Math.cos(a) * r * q.r, z = Math.sin(a) * r * 1.5 - .1; if (Math.abs(x) > RULES.edge) continue; const tall = 1.25 - .5 * r; add(FLAME, x, rnd(.02, .12), z, rnd(-.2, .2), rnd(.7, 1.7) * tall, 0, rnd(.15, .30) * tall, rnd(.35, .7), { g: -1.8, drag: 1, grow: 1.5, turb: 4.5, stretch: .16, heat: rnd(.8, 1.05) }); }
        for (let n = many(.6 * up, dt); n--;) add(EMBER, q.x + rnd(-1, 1) * q.r, rnd(.1, .5), rnd(-1, 1.2), rnd(-.5, .5), rnd(1, 2.8), 0, rnd(.014, .03), rnd(.7, 1.5), { g: -.5, turb: 9, drag: .5, stretch: .1 }); if (many(.14 * up, dt)) add(SMOKE, q.x + rnd(-1, 1) * q.r * .8, rnd(.6, 1.1), rnd(-.8, 0), rnd(-.2, .2), rnd(.7, 1.3), 0, rnd(.35, .6), rnd(1.2, 1.9), { g: -.3, grow: 2.3, alpha: .30, heat: .5, spin: rnd(-.4, .4) });
        light(q.x, .7, .9, HOT, .9 * up); shine(q.x, 3.2, HOT, .30 * up * (.9 + .1 * Math.sin(clock * 17)));
      } else { c.q = null; c.h *= Math.exp(-3 * dt); c.k = Math.max(0, c.k - dt * .8); } c.m.visible = c.k > .01; c.m.material.uniforms.uK.value.set(c.k, c.h);
    });
  }

  // ---------- the phoenix ----------
  const SN = 22, CN = 14, TN = 22, TW = 7, birds = two(() => ({ wings: [1, -1].map(side => ({ side, s: new Skin(scene, SN, CN, flameSkin({ scale: [.55, .9], speed: 1.5, thick: .80 }), { order: 3 }) })), tail: [0, 1, 2].map(() => new Skin(scene, TN, TW, flameSkin({ scale: [.8, .35], speed: 1.7, thick: .55 }), { order: 4 })), head: new Skin(scene, 16, 9, flameSkin({ scale: [.4, .3], speed: -1.0, thick: .45 }), { order: 7 }), k: 0, fold: 1 }));
  function drawBird(i, w, dt, golems) {
    const b = birds[i], f = w.f[i], g = golems[i], U = ULTS.phoenix, on = g && f.state === 'ult' && f.r.ult === 'phoenix' && f.t >= U.rise && f.t < U.end + 6, t = clock; b.k = on ? Math.min(1, b.k + dt * 3.4) : b.k * Math.exp(-9 * dt); if (b.k < .02 || !g) { b.k = on ? b.k : 0; for (const q of b.wings) q.s.hide(); b.tail.forEach(s => s.hide()); b.head.hide(); if (!on) return; }
    const dive = f.state === 'ult' ? ease((f.t - U.dive + 4) / 12) * (1 - ease((f.t - U.end + 14) / 12)) : 0, s = f.face, k = ease(b.k), beat = f.t < U.top ? Math.sin(f.t * .36) : Math.sin(f.t * .19), L = 2.5 * k;
    g.world('chest', P); g.world('hips', Q); g.world('head', H);
    // hovering he faces us, one wing to each side; in the swoop both sweep up and back behind him
    for (const q of b.wings) {
      const near = q.side > 0, o = near ? -1 : 1, A0 = lerp(near ? 2.36 - .30 * beat : .78 + .30 * beat, near ? 2.62 + .12 * beat : 1.86 + .10 * beat, dive), bend = lerp(-o * 1.25, near ? .55 : .75, dive); let x = P.x + s * o * .16 * (1 - dive), y = P.y + .18, z = P.z + lerp(-.22, near ? .34 : -.40, dive);
      for (let n = 0; n < SN; n++) {
        const u = n / (SN - 1), a = A0 + bend * (u - .38), quill = Math.abs(Math.sin(u * Math.PI * 6.5)) ** .6, long = u * .7, c = (.42 + 1.05 * Math.sin(Math.min(1, .16 + u * .92) * 2.75) ** .8) * k; if (n) { x += s * Math.cos(a) * L / (SN - 1); y += Math.sin(a) * L / (SN - 1); }
        let cx = lerp(s * o * long, -s * .94, dive), cy = lerp(-1, -.42 + .3 * u, dive); const cl = Math.hypot(cx, cy); cx /= cl; cy /= cl;
        for (let m = 0; m < CN; m++) { const v = m / (CN - 1), w1 = .09 * v * v * Math.sin(v * 4 - t * 12 + u * 9), gap = (1 - quill) * ease((v - .42) / .4); q.s.put(n, m, x + cx * v * c - cy * w1, y + cy * v * c + cx * w1, z + v * .05); q.s.look(n, m, (1.10 - v ** 1.7 * .62 - gap * .85) * (u > .93 ? (1 - u) / .07 * .5 + .5 : 1) * (v > .97 ? .5 : 1), Math.min(1, b.k * 1.6), .34 * (1 - v) ** 3 + .10 * quill * (1 - v)); q.s.uv(n, m, v * .9 + u * .2, u * 2.1); }
      } q.s.done();
    }
    b.tail.forEach((r, n) => { for (let m = 0; m < TN; m++) { const u = m / (TN - 1), l = 2.5 * k, wv = Math.sin(u * 5.2 - t * 9 + n * 1.7) * .30 * u, x = Q.x - s * u * l * (.55 + .45 * dive), y = Q.y - .1 - (n - 1) * .24 * u + wv - u * l * .55 * (1 - dive) + u * u * .4 * dive; for (let j = 0; j < TW; j++) { const c = j / (TW - 1) * 2 - 1, wd = (.13 + .20 * Math.sin(u * 2.9) + (u > .72 ? .12 * Math.sin((u - .72) * 11) : 0)) * k; r.put(m, j, x - s * c * wd * .4 * (1 - dive), y + c * wd, Q.z + (n - 1) * .22 + .1 * c); r.look(m, j, (1 - c * c * .8) * (1.08 - u * .72), Math.min(1, b.k * 1.5), .35 * (1 - u) * (1 - Math.abs(c))); r.uv(m, j, u * 2 + n * .3, c * .5 + n * .4); } } r.done(); });
    // a burning head and beak in front of his own
    const nx = H.x - P.x, ny = H.y - P.y, nl = Math.hypot(nx, ny) || 1, dx = lerp(nx / nl * .55 + s * .75, nx / nl, dive * .5), dy = lerp(ny / nl * .55, ny / nl * .4 - .10, dive * .6); for (let m = 0; m < 16; m++) { const u = m / 15, wd = (u < .62 ? lerp(.34, .29, u / .62) : .29 * (1 - (u - .62) / .38) ** .8 + .01) * k, x = P.x + dx * u * 1.55 * k, y = P.y + .15 + dy * u * 1.55 * k + Math.sin(u * 2.6) * .16, hook = u > .75 ? (u - .75) * .5 : 0; for (let j = 0; j < 9; j++) { const c = j / 4 - 1; b.head.put(m, j, x - dy * c * wd, y + dx * c * wd * s - hook, .34); b.head.look(m, j, (1 - Math.abs(c) ** 2.2 * .85) * (u < .15 ? u / .15 : 1) * (.72 + .36 * u), Math.min(.92, b.k), .75 * Math.max(0, u - .55)); b.head.uv(m, j, u * 1.2, c * .6); } } b.head.done();
    light(P.x, P.y + .3, 1, HOT, 2.0 * k); shine(f.x, 3.4, HOT, .26 * k / (1 + f.y * .35));
    if (on) { const vx = (P.x - (b.px ?? P.x)) / Math.max(.004, dt), vy = (P.y - (b.py ?? P.y)) / Math.max(.004, dt); for (const q of b.wings) for (let n = many(.8 + dive * 1.3, dt); n--;) { const a = (Math.random() * SN | 0) * CN + (CN * rnd(.6, 1) | 0), p = q.s.P.array; add(FLAME, p[a * 3], p[a * 3 + 1], p[a * 3 + 2], vx * .22 + rnd(-.3, .3), vy * .2 - rnd(.1, .7), 0, rnd(.08, .17), rnd(.25, .5), { g: -.8, drag: 1.6, grow: 1.5, turb: 5, stretch: .07, heat: rnd(.6, .85) }); }
      for (let n = many(3, dt); n--;) add(EMBER, P.x - s * rnd(0, 2.2) * k, P.y + rnd(-.8, 1.8), rnd(-1, 1.4), vx * .15 + rnd(-.8, .8), rnd(-1.4, .8), 0, rnd(.016, .036), rnd(.7, 1.5), { g: .8, turb: 8, drag: .8, stretch: .1, floor: 2 }); } b.px = P.x; b.py = P.y;
  }

  /** One picture of the fire in the world. */
  function draw(w, dt, golems, hands) {
    clock += dt; w.f.forEach((f, i) => { const g = golems[i]; if (!g || !(f.y > -5)) return; const c = f.state === 'ability' ? f.ab : ''; if (f.burn > 0) { lick(g, f, 1.5, 1, dt); light(f.x, f.y + 1.1, .9, HOT, .55); shine(f.x, 1.4, HOT, .10); }
      if (f.power > 0) { const k = f.power > 90 || f.power % 16 < 9 ? 1 : .25; lick(g, f, 2.3 * k, 1.05, dt); light(f.x, f.y + 1.2, 1, HOT, .95 * k); shine(f.x, 2.0, HOT, .20 * k); for (let n = many(.9 * k, dt); n--;) { const a = rnd(0, 6.283); add(FLAME, f.x + Math.cos(a) * .5, f.y + .06, Math.sin(a) * .45, -Math.cos(a) * .5, rnd(1.2, 2.4), 0, rnd(.14, .24), rnd(.4, .7), { g: -1.5, drag: .8, grow: 1.5, turb: 5, stretch: .16, heat: .95 }); } }
      if (c === 'power' && f.t < ABILITIES.power.at) { const k = f.t / ABILITIES.power.at; light(f.x, f.y + 1, 1, HOT, k); for (let n = many(1 + 3 * k, dt); n--;) { const a = rnd(0, 6.283), d = rnd(1.1, 1.9), l = rnd(.25, .45); add(EMBER, f.x + Math.cos(a) * d, f.y + 1 + Math.sin(a) * d, rnd(-.4, .6), -Math.cos(a) * d / l * .8, -Math.sin(a) * d / l * .8, 0, rnd(.018, .034), l, { stretch: .12 }); } lick(g, f, 1.6 * k, .9, dt); }
      if (c === 'fireball' && f.t < (f.air ? 27 : 11) || c === 'flames' && f.t < 13) { hands(i, H, 'N'); light(H.x, H.y, .5, HOT, .6); for (let n = many(2.2, dt); n--;) add(FLAME, H.x + rnd(-.08, .08), H.y + rnd(-.06, .1), H.z + rnd(-.05, .12), 0, rnd(.4, 1.2), 0, rnd(.09, .17), rnd(.16, .3), { g: -3, grow: 1.5, turb: 6, heat: 1.15 }); }
      if (f.state === 'ult' && f.r.ult === 'phoenix' && f.t < ULTS.phoenix.rise + 6) lick(g, f, 5, 1.6, dt); });
    drawBalls(w, dt); drawJets(w, dt, hands); drawSuns(w, dt); drawFires(w, dt); drawBird(0, w, dt, golems); drawBird(1, w, dt, golems);
  }
  function reset() { novas.forEach(q => { q.t = 9; }); marks.forEach(c => { c.k = 0; c.q = null; }); birds.forEach(b => { b.k = 0; }); }
  /** Water meets fire. */
  function steam(x, y, k = 1) { for (let n = Math.round(7 * k); n--;) add(MIST, x + rnd(-.4, .4) * k, y + rnd(-.3, .4), rnd(-.2, .4), rnd(-.8, .8), rnd(.8, 2.2), 0, rnd(.3, .6) * Math.sqrt(k), rnd(.6, 1.2), { grow: 2.4, drag: 1.4, g: -.6, alpha: .75 }); }
  return { draw, reset, nova, sunfall, steam };
}
