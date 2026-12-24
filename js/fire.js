// The Fire powers: fireballs, the flamethrower, the burning rush, the dragon and the sun. Rules in sim.js, numbers in data.js.
// There is only one fire (inferno.js) and it moves by itself. The moves pour heat and wind into it, always from his real fists, arms and body, so everything hangs together.
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE, ULTS } from './data.js';
import { SHARED } from './golem.js';
import { FLAME, SMOKE, EMBER, MIST, noise, HEAT, BLAZE } from './flow.js';
import { Skin, flameSkin, fireBall } from './surface.js';
import { makeDrake, PLATES } from './drake.js';
import { makeInferno } from './inferno.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, two = f => [0, 1].map(f), many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), HOT = '#ff8a30';

export function makeFire(scene, flow, circle, renderer, small) {
  const { add, many, light, shine } = flow, body = makeInferno(scene, renderer, small), plane = new THREE.PlaneGeometry(2, 2), A = V(), B = V(), C = V(), H = V(), card = (m, o) => { const q = new THREE.Mesh(plane, m); q.visible = false; q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; }; let clock = 0, now = 0;
  const sparks = (x, y, n, wide, tall, up = 1.6, o = {}) => { while (n-- > 0) add(EMBER, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, rnd(-.3, .5), rnd(-.8, .8) + (o.vx || 0), up * rnd(.4, 1.5), rnd(-.3, .5), rnd(.014, .032), rnd(.5, 1.2), { g: o.g ?? -.4, drag: .8, turb: 9, stretch: .1, floor: 2 }); };
  /** Fire along the way from a to b. Without a graphics chip that can do the real thing: single flames. */
  const pour = (x0, y0, x1, y1, r, o = {}) => { if (body.able) return body.emit(x0, y0, x1, y1, r, o); if (many(.10 + r * .8, now)) { const u = Math.random(); add(FLAME, lerp(x0, x1, u) + rnd(-r, r) * .5, lerp(y0, y1, u) + rnd(-r, r) * .5, rnd(-.2, .3), (o.vx || 0) * .3, 1 + (o.vy ?? 1.5) * .3, 0, r * 1.5 + .08, rnd(.25, .45), { g: -2, grow: 1.3, stretch: .5, heat: o.heat ?? 1.2 }); } };
  const deep = z => ({ back: z > .25 ? .55 : 1, front: clamp(.45 + z * 1.6, .06, 1) });               // how much of a flame burns behind and in front of him

  // ---------- bursts ----------
  const booms = many2(10, () => ({ t: 9, len: 1 })); let bnx = 0;
  /** An explosion. r: how far it reaches, dir and spread: where it goes (3.14 = everywhere), len: how long it pushes (seconds). */
  function fan(x, y, r, o = {}) { Object.assign(booms[bnx = (bnx + 1) % booms.length], { t: 0, x, y, r, dir: o.dir ?? 1.571, spread: o.spread ?? 3.1416, len: .10 + r * .035, heat: 1.45 + (o.heat ?? 0), front: o.front ?? .8, rows: o.rows ?? 0, seed: rnd(0, 6.28), n: Math.round(5 + r * 2.4) }); }
  function drawBooms(dt) {
    for (const b of booms) {
      if (b.t >= b.len) continue; const k = b.t / b.len, all = b.spread > 3, R = b.r, v = R * 9.5 * (1 - k * .75); b.t += dt; if (dt <= 0) continue;
      if (all) pour(b.x, b.y, b.x, b.y, R * (.30 + .30 * k), { heat: b.heat * (1.1 - .55 * k), front: b.front, rows: b.rows, radial: v * .8, grow: 9 * (1 - k), k: .75, vy: 1.2, rag: .5, hole: k > .5 ? .45 : 0 });
      for (let n = 0; n < b.n; n++) { const c = n / (b.n - (all ? 0 : 1)) * 2 - 1, a = b.dir + c * b.spread + .22 * Math.sin(b.seed + n * 5.1), l = R * (.72 + .28 * Math.sin(b.seed * 3 + n * 2.3)), d0 = l * .15 * k, d1 = l * (.30 + .55 * k), cx = Math.cos(a), cy = Math.sin(a); pour(b.x + cx * d0, b.y + cy * d0, b.x + cx * d1, b.y + cy * d1, R * (.13 - .05 * k) + .03, { heat: b.heat * (1 - .4 * k), front: b.front, rows: b.rows, vx: cx * v, vy: cy * v, k: .8, rag: .5 }); }
    }
  }

  // ---------- fire on his own body ----------
  const mem = two(() => ({ x: {}, vx: 0, k: 0, b: 0 })), LIMBS = [['chest', 'hips', .30], ['uaR', 'faR', .13], ['uaL', 'faL', .13], ['faR', 'fistR', .13], ['faL', 'fistL', .13], ['thR', 'shR', .13], ['thL', 'shL', .13], ['chest', 'head', .20]];
  /** One stretch of his body burns. a, b: joints. */
  const limb = (g, a, b, r, o) => { g.world(a, A); g.world(b, B); const z = (A.z + B.z) / 2; pour(A.x, A.y, B.x, B.y, r, { ...deep(z), ...o }); };
  /** An arm burns, from the shoulder to the fist, more and more towards the fist. */
  const arm = (g, s, k, o = {}) => { limb(g, 'ua' + s, 'fa' + s, .07 + .05 * k, { heat: .9 * k + .1, vy: 2.4, k: .3, ...o }); limb(g, 'fa' + s, 'fist' + s, .09 + .08 * k, { heat: 1.25 * k + .1, vy: 2.4, k: .35, ...o }); };
  /** He burns from head to foot. */
  const cloak = (g, k, o = {}) => LIMBS.forEach(([a, b, r]) => limb(g, a, b, r * (.55 + .55 * k), { heat: 1.2 * Math.min(1, k * 1.5), vy: 3.6, k: .30, ...o }));
  /** What a joint has done since the last picture: fire along that way. */
  const swipe = (i, g, j, r, o) => { const m = mem[i].x, l = m[j]; g.world(j, C); if (l && l.at > now - 3 && Math.hypot(C.x - l.x, C.y - l.y) < 1.4) pour(l.x, l.y, C.x, C.y, r, { ...deep(C.z), vx: (C.x - l.x) / now2 * .45, vy: (C.y - l.y) / now2 * .45 + 1, k: .5, ...o }); m[j] = { x: C.x, y: C.y, at: now }; }; let now2 = 1 / 60;
  const near = g => g.sg > 0 ? 'R' : 'L', far = g => g.sg > 0 ? 'L' : 'R';

  // ---------- fireballs: pulled out of his fist, with everything behind them still hanging on to it ----------
  const cores = many2(8, i => { const m = fireBall(false); m.uniforms.uK.value.z = i * .37; return card(m, 6); });
  function drawBalls(w, dt, golems, hands) {
    cores.forEach((c, i) => {
      const b = w.balls[i]; c.visible = !!b; if (!b) return; const k = b.r / .34, g = Math.min(1, .55 + b.t / 12), V60 = 60, vx = b.vx * V60, vy = b.vy * V60, R = .34 * k * g, a = Math.atan2(b.vy, b.vx), cx = Math.cos(a), cy = Math.sin(a), L = 1.05 * k * g;
      c.position.set(b.x - cx * .46 * L, b.y - cy * .46 * L, .30); c.scale.set(L, .60 * k * g, 1); c.material.uniforms.uK.value.w = a;
      pour(b.x - b.vx * 1.6, b.y - b.vy * 1.6, b.x, b.y, R * .95, { heat: 1.75, front: .75, vx: vx * .92, vy: vy * .92, k: .9, rag: .2 }); pour(b.x - cx * .75 * k, b.y - cy * .75 * k + .10 * Math.sin(b.t * .9), b.x, b.y, R * .72, { heat: 1.35, front: .7, vx: vx * .55, vy: vy * .55 + .8, k: .6, rag: .5 });
      if (b.t < 9 && golems[b.by]) { hands(b.by, H, 'N'); if (b.air) golems[b.by].world('chest', H); const u = 1 - b.t / 9; pour(H.x, H.y, b.x, b.y, .15 * k * (.5 + .5 * u), { heat: 1.5 * u + .25, front: .8, vx: vx * .7, vy: vy * .7, k: .7, rag: .3 }); }
      light(b.x, b.y, .5, HOT, 1.2 * k); shine(b.x, 1.9 * k, HOT, .22 * k); for (let n = many(1.1 * k, dt); n--;) add(EMBER, b.x - cx * rnd(.2, 1.4), b.y + rnd(-.18, .18), rnd(-.1, .3), vx * rnd(-.05, .4), rnd(-.6, 1.4), rnd(-.4, .5), rnd(.014, .028), rnd(.35, .8), { g: 1.4, drag: 1, turb: 8, stretch: .1, floor: 2 });
    });
  }

  // ---------- the flamethrower: his arms burn, and it all blows out of his fists ----------
  function drawJets(w, dt, golems, hands) {
    for (const j of w.jets) {
      const f = w.f[j.by], g = golems[j.by], s = f.face, L = j.len * 1.12 + .3; hands(j.by, H); const x = H.x - s * .06, y = H.y;
      if (g) { arm(g, 'R', 1, { vx: s * 4, front: .5 }); arm(g, 'L', 1, { vx: s * 4 }); limb(g, 'chest', 'uaR', .15, { heat: .85, front: .2 }); }
      pour(x, y, x + s * Math.min(L, .8), y + .02, .19, { heat: 1.7, front: .9, vx: s * 15, vy: .4, k: .95, rag: .16 });
      for (let n = 0; n < 7; n++) { const u = (n + .5) / 7, v = (n + 1.4) / 7, sway = .16 * u * Math.sin(clock * 13 - u * 6 + j.by) + .10 * u * Math.sin(clock * 23 - u * 11), y0 = y + .30 * u * u + sway; pour(x + s * u * L * .92, y0, x + s * Math.min(1, v) * L * .92, y0 + .06 * u + sway * .3, .20 + .40 * u, { heat: 1.6 - .45 * u, front: .55 + .3 * u, vx: s * (14.5 - 4.5 * u), vy: .5 + 1.6 * u + 5 * sway, k: .55, rag: .24 + .45 * u }); }
      const m = x + s * L * .55; light(m, y, .8, HOT, 1.9); shine(m, 3.0, HOT, .26); for (let n = many(1.8, dt); n--;) add(EMBER, x + s * rnd(.4, 2.6), y + rnd(-.3, .4), rnd(-.2, .4), s * rnd(4, 10), rnd(-.8, 2.6), rnd(-.8, 1.1), rnd(.014, .03), rnd(.4, .9), { g: .8, drag: 1.4, turb: 11, stretch: .1, floor: 2 }); if (many(.10, dt)) add(SMOKE, x + s * L * rnd(.9, 1.1), y + rnd(.6, 1.1), -.6, s * rnd(1, 2.4), rnd(.8, 1.5), 0, rnd(.35, .5), 1.1, { g: -.7, drag: 1.4, grow: 2.2, alpha: .24, heat: .4, spin: rnd(-.5, .5) });
    }
  }

  // ---------- the sun: it is fed by both of his fists, and its flames are the same fire ----------
  const orbs = two(() => card(fireBall(true), 2.6)), rings = two(circle), flash = card(fireBall(true), 7), waves = many2(3, () => ({ t: 9, len: 1 })); let wnx = 0, fl = { t: 9, len: 1, r: 1 };
  /** Fire that runs along the floor to both sides. */
  const run = (x, r, len, heat = 1.5) => Object.assign(waves[wnx = (wnx + 1) % 3], { t: 0, x, r, len, heat });
  function drawWaves(dt) { for (const q of waves) { if (q.t >= q.len) continue; q.t += dt; const k = q.t / q.len, d = q.r * (1 - (1 - k) ** 2); for (const s of [-1, 1]) for (let n = 0; n < 4; n++) { const x = q.x + s * d * (1 - n * .13); if (Math.abs(x) > RULES.edge + .4) continue; pour(x - s * .5, .10, x, .16 + .05 * n, .30 - n * .03, { heat: q.heat * (1 - k * .55), front: .8, rows: 1, vx: s * q.r / q.len * (1.5 - k), vy: 3 + 2 * n, k: .7, rag: .45 }); } } }
  function drawSuns(w, dt, golems) {
    orbs.forEach((m, i) => {
      const s = w.suns[i], U = ULTS.sun; m.visible = !!s; rings[i].g.visible = !!(s && s.go && !s.down); if (!s) return; const g = golems[s.by];
      const land = s.down ? s.down / U.burst : 0, R = s.R * (1 + .010 * Math.sin(clock * 19)) * (1 + .16 * land * land); m.position.set(s.x, s.y, -.25); m.scale.set(R * 1.75 * (1 + .10 * Math.sin(land * 3.14)), R * 1.75 * (1 - .10 * Math.sin(land * 3.14)), 1); light(s.x, Math.max(.6, s.y - R * .8), 1.8, HOT, 1.0 + 1.6 * R); shine(s.x, 1.6 + R * 2.2, HOT, .05 + .11 * R);
      const N = Math.round(8 + R * 6), px = -s.vx * 60, py = -s.vy * 60, going = s.go && !s.down ? 1 : 0, big = Math.min(1, R / .8);      // its crown: flames all around that curl off it
      for (let n = 0; n < N; n++) { const a = n / N * 6.2832 + clock * .7, b = a + 6.2832 / N, lash = .5 + .5 * Math.sin(a * 3 + clock * 2.1) * Math.sin(a * 5 - clock * 3.3), out = 2.2 + 4.5 * lash, cx = Math.cos(a), cy = Math.sin(a), y0 = s.y + cy * R * .93, y1 = s.y + Math.sin(b) * R * .93; if (Math.max(y0, y1) < .04) continue; pour(s.x + cx * R * .93, Math.max(.05, y0), s.x + Math.cos(b) * R * .93, Math.max(.05, y1), .10 + .13 * R * (.6 + .5 * lash), { heat: 1.05 + .5 * lash, front: s.down ? .10 : 0, vx: (cx * out - cy * 4.2) * big + px * .5 * going, vy: (cy * out + cx * 4.2) * big + py * .5 * going, k: .55, rag: .5 }); }
      if (!s.go) {
        if (g) for (const h of ['fistR', 'fistL']) { g.world(h, H); const y = s.y - R * .86, x = s.x + (H.x - s.x) * .5; pour(H.x, H.y, x, y, .12 + .07 * Math.min(1, R), { ...deep(H.z), heat: 1.6, vx: (x - H.x) * 5, vy: 9, k: .8, rag: .3 }); }
        for (let n = 0; n < 3; n++) { const a = clock * 3.4 + n * 2.094, d = R + .35 + 1.25 * (.5 + .5 * Math.sin(clock * 1.7 + n * 2)), b = a + .42, e = d * .9; pour(s.x + Math.cos(a) * d, Math.max(.2, s.y + Math.sin(a) * d), s.x + Math.cos(b) * e, Math.max(.2, s.y + Math.sin(b) * e), .07 + .05 * R, { heat: 1.15, front: Math.sin(a + n) > 0 ? .7 : .15, vx: -Math.sin(a) * 7 - Math.cos(a) * 5, vy: Math.cos(a) * 7 - Math.sin(a) * 5, k: .75, rag: .3 }); }      // loops of fire are drawn in from around it
        for (let n = many(2.6, dt); n--;) { const a = rnd(0, 6.283), d = R + rnd(.9, 2.2), l = rnd(.35, .6); add(EMBER, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, rnd(-.3, .6), -Math.cos(a) * (d - R * .7) / l, -Math.sin(a) * (d - R * .7) / l, 0, rnd(.02, .045), l, { stretch: .12 }); }
      } else if (!s.down) {
        const c = rings[i], p = clamp(s.t / s.len, 0, 1), beat = .5 + .5 * Math.sin(s.t * (.25 + p * .6)), r = U.r; c.g.position.set(s.to, .02, 0); c.g.scale.set(r, 1, Math.min(r, 2.3)); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .65 + .35 * beat; c.fill.material.opacity = .22 + .22 * p;
        if (g && s.t < 16) for (const h of ['fistR', 'fistL']) { g.world(h, H); const u = 1 - s.t / 16; pour(H.x, H.y, s.x + (H.x - s.x) * .4, s.y + (H.y - s.y) * .4, .16 * u + .04, { heat: 1.5 * u + .2, front: .5, vx: s.vx * 50, vy: s.vy * 50 + 2, k: .6 }); }
        const l = Math.hypot(px, py) || 1, bx = px / l, by = py / l; for (let n = 0; n < 4; n++) { const o = (n - 1.5) * .46 * R, q = R * (.75 + .5 * Math.sin(clock * 7 + n * 2.2)); pour(s.x + bx * R * .7 - by * o, s.y + by * R * .7 + bx * o, s.x + bx * (R + q) - by * o * .7, s.y + by * (R + q) + bx * o * .7, .22 * R, { heat: 1.25, front: 0, vx: bx * 5, vy: by * 5, k: .5, rag: .6 }); }
        if (many(2, dt)) sparks(s.x, s.y, 1, R, R, 1, { vx: -s.vx * 20 });
      } else { for (const d of [-1, 1]) pour(s.x + d * R * .7, .12, s.x + d * (R + .5), .14, .30, { heat: 1.5, front: .8, rows: 1, vx: d * 9, vy: 3, k: .6, rag: .5 }); if (many(3, dt)) sparks(s.x, .4, 1, R * 1.2, .3, 3.5); }
    });
    flash.visible = fl.t < fl.len; if (flash.visible) { fl.t += dt; const k = Math.min(1, fl.t / fl.len), r = fl.r * (.7 + .5 * (1 - (1 - k) ** 3)); flash.scale.set(r * 1.75, r * 1.75, 1); flash.material.uniforms.uK.value.y = (1 - k) ** 2; light(flash.position.x, flash.position.y, 1.5, HOT, 3 * (1 - k)); shine(flash.position.x, fl.r * 3, HOT, .8 * (1 - k)); }
  }
  /** The sun touches down: fire runs out along the floor to both sides. */
  function sunfall(x) { run(x, 5.2, .55); sparks(x, .4, 40, 2, .3, 5, { g: 4 }); }
  /** The sun blows up: it turns into one huge wave of fire. */
  function sunburst(x, y) {
    Object.assign(fl, { t: 0, len: .22, r: 2.9 }); flash.position.set(x, y, .3); fan(x, y + .2, 4.4, { heat: .10, rows: .6, front: .7 }); fan(x, .4, 4.0, { spread: 1.5, heat: 0, rows: .9, front: .6 }); run(x, 6.4, .7, 1.5); sparks(x, y, 80, 1.6, 1.4, 6, { g: 4 });
    for (let n = 9; n--;) add(SMOKE, x + rnd(-1.8, 1.8), rnd(.6, 2.6), rnd(-1, -.2), rnd(-1.2, 1.2), rnd(1.4, 3.2), 0, rnd(.7, 1.1), rnd(1.4, 2.2), { g: -.4, drag: .9, grow: 2.2, alpha: .42, heat: 1.1, spin: rnd(-.4, .4) });
  }

  // ---------- the ground that goes on burning ----------
  const scorchM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector2(0, 0) } }, vertexShader: 'varying vec2 v;varying vec3 vW;void main(){v=position.xy;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying vec3 vW;uniform sampler2D uN;uniform float uTime;uniform vec2 uK;${HEAT}${BLAZE}void main(){if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;float r=length(v),n=texture2D(uN,v*.42+.3).x,m=texture2D(uN,v*1.1).y;float a=smoothstep(1.,.45,r+(n-.5)*.5);float crack=pow(max(0.,1.-abs(m-.5)*2.6),9.)*(1.-r)*uK.y*(.7+.3*sin(uTime*3.+n*20.));vec3 C=mix(vec3(.012,.009,.008),blaze(.55),clamp(crack*1.6,0.,1.));gl_FragColor=vec4(C,a*uK.x*.86);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), marks = many2(4, () => { const m = card(scorchM(), 1); m.rotation.x = -Math.PI / 2; m.position.y = .008; return { m, q: null, k: 0, h: 0 }; });
  /** Burning ground. Its flames are never the same height, and the wind of whoever runs through moves them. */
  function drawFires(w, dt) {
    for (const c of marks) if (c.q && !w.fires.includes(c.q)) c.q = null; for (const q of w.fires) if (!marks.some(c => c.q === q)) { const c = marks.find(c => !c.q); if (c) { c.q = q; c.k = 0; } }
    marks.forEach(c => {
      const q = c.q; if (q) {
        c.k = Math.min(1, c.k + dt * 5); const left = clamp((q.life - q.t) / 40, 0, 1), up = ease(Math.min(1, q.t / 10)) * left, T = q.tall / 1.5; c.h = up; c.m.position.x = q.x; c.m.scale.set(q.r * 1.25, Math.min(2.4, q.r * 1.1), 1);
        const a = Math.max(.1 - RULES.edge, q.x - q.r), b = Math.min(RULES.edge - .1, q.x + q.r), N = Math.max(1, Math.round((b - a) / .30)); for (let n = 0; n < N; n++) { const x0 = lerp(a, b, n / N), x1 = lerp(a, b, (n + 1) / N), x = (x0 + x1) / 2, hump = clamp(.62 + .30 * Math.sin(x * 2.3 + clock * 1.9) + .28 * Math.sin(x * 4.1 - clock * 2.7), .12, 1) * (1 - .45 * Math.abs((x - q.x) / q.r) ** 3) * up; const lean = .30 * Math.sin(x * 1.7 - clock * 2.2) + .12 * Math.sin(clock * 7 + n * 2.4), tall = 1.15 * T * hump, o = { front: .30, rows: .95, vy: (2 + 4.4 * hump) * T, vx: lean * 4, k: .42 }; pour(x0, .06, x1, .06, .15 + .06 * hump, { ...o, heat: .5 * up + .85 * hump, rag: .35 }); if (tall > .2) { pour(x, .1, x + lean * .5, tall * .55, .15 * hump + .03, { ...o, heat: 1.35 * hump, rag: .4 }); pour(x + lean * .5, tall * .5, x + lean, tall, .09 * hump + .02, { ...o, heat: 1.05 * hump, rag: .5 }); } }
        for (let n = many(.7 * up, dt); n--;) sparks(q.x, .4, 1, q.r, .3, 2); if (many(.08 * up, dt)) add(SMOKE, q.x + rnd(-1, 1) * q.r * .7, rnd(1.4, 1.9), -.9, rnd(-.2, .2), rnd(.7, 1.2), 0, rnd(.35, .5), rnd(1.2, 1.8), { g: -.3, grow: 2.2, alpha: .22, heat: .3, spin: rnd(-.4, .4) }); light(q.x, .7, .9, HOT, .9 * up); shine(q.x, 3.2, HOT, .30 * up * (.92 + .08 * Math.sin(clock * 11)));
      } else { c.h *= Math.exp(-3 * dt); c.k = Math.max(0, c.k - dt * .8); } c.m.visible = c.k > .01; c.m.material.uniforms.uK.value.set(c.k, c.h);
    });
  }

  // ---------- the rush: he is the fire ----------
  function drawRush(i, f, g, dt) {
    const A0 = ABILITIES.blaze, s = f.face, end = Math.max(0, f.t - A0.end) / 9, k = 1 - end; g.world('chest', C); const x = C.x, y = C.y;
    cloak(g, .8 * k, { vx: s * 9 * k, front: .10 }); swipe(i, g, 'chest', .44 * k + .08, { heat: 1.5 * k, front: .07, vx: s * 8, vy: 1.5, k: .5, rag: .5 }); swipe(i, g, 'hips', .36 * k + .08, { heat: 1.3 * k, front: .12, vx: s * 6, vy: 1.5, k: .4, rag: .5 }); for (const j of ['fistR', 'fistL', 'ftR', 'ftL']) swipe(i, g, j, .15, { heat: 1.4 * k, front: .16, vx: s * 6, k: .4 });
    if (!end) { pour(x + s * .55, y - .55, x + s * .82, y, .20, { heat: 1.8, front: .10, vx: s * 13, vy: 3.5, k: .8, rag: .2 }); pour(x + s * .82, y, x + s * .5, y + .5, .20, { heat: 1.8, front: .10, vx: s * 11, vy: 4.5, k: .8, rag: .2 }); }      // the wave of heat he pushes ahead of him
    light(x, y, .9, HOT, 2.2 * k); shine(x - s, 3, HOT, .28 * k); for (let n = many(3.4, dt); n--;) sparks(x - s * rnd(0, 2), y, 1, .2, .7, 1.2, { vx: s * 3 });
  }

  // ---------- the dragon: a head and plates of burning rock, a long body made of the way it has flown, and a mane of real fire ----------
  const DN = 60, DM = 13, DX = new Float32Array(DN), DY = new Float32Array(DN), DZ = new Float32Array(DN), drakes = two(() => ({ body: new Skin(scene, DN, DM, flameSkin({ long: 1.2, wide: .30, speed: 3, lick: .55, thick: .97 }), { order: 4.4 }), rock: makeDrake(scene), flip: 1, k: 0, open: 0, snap: 0 })), M4 = new THREE.Matrix4(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), S3 = V();
  /** Pointing along a, leaning z towards the camera, rolled over by r. */
  const aim = (a, tilt, roll) => QA.setFromAxisAngle(AZ, a).multiply(QB.setFromAxisAngle(AY, -tilt)).multiply(QB.setFromAxisAngle(AX, roll));
  function drawDragon(i, w, dt, golems) {
    const o = drakes[i], q = w.dragons.find(q => q.by === i), A = ABILITIES.dragon; if (!q || q.path.length < 3) { o.k = 0; o.body.hide(); o.rock.g.visible = o.rock.back.visible = false; return; }
    const g = golems[i], p = q.path, len = p.length, left = q.go ? clamp((A.life - q.t) / 32, 0, 1) : 1, birth = q.go ? 1 : clamp(q.t / 10, 0, 1); o.k += (1 - o.k) * Math.min(1, dt * 6);
    for (let n = 0; n < DN; n++) { const u = n / (DN - 1) * (len - 1), a = Math.min(len - 2, u | 0), k = u - a; const c0 = p[Math.max(0, a - 1)], c1 = p[a], c2 = p[a + 1], c3 = p[Math.min(len - 1, a + 2)]; [DX, DY, DZ].forEach((o, d) => { const s0 = c0[d], s1 = c1[d], s2 = c2[d], s3 = c3[d]; o[n] = s1 + .5 * k * (s2 - s0 + k * (2 * s0 - 5 * s1 + 4 * s2 - s3 + k * (3 * (s1 - s2) + s3 - s0))); }); }
    const e0 = Math.min(2, len - 1), hx = p[0][0] - p[e0][0], hy = p[0][1] - p[e0][1], hz = p[0][2] - p[e0][2], turned = Math.max(.42, Math.hypot(hx, hy) / (Math.hypot(hx, hy, hz) || 1)), face = Math.abs(hx) > .04 ? Math.sign(hx) : Math.sign(o.flip) || 1; o.flip += (face - o.flip) * Math.min(1, dt * 5.5); const F = o.flip, ang = Math.atan2(hy, hx); o.ang = o.ang === undefined || o.last !== q ? ang : o.ang + Math.atan2(Math.sin(ang - o.ang), Math.cos(ang - o.ang)) * Math.min(1, dt * 11); o.last = q;
    let along = 0; for (let n = 0; n < DN; n++) {
      const a = Math.max(0, n - 1), b = Math.min(DN - 1, n + 1), tx = DX[a] - DX[b], ty = DY[a] - DY[b], tz = DZ[a] - DZ[b], l = Math.hypot(tx, ty, tz) || 1, flat = Math.hypot(tx, ty) || 1, coil = clamp(Math.abs(DZ[n]) * 2.4 + Math.abs(tz) / l * 2.4, 0, 1), turn = coil > .02 && tx * F < 0 ? -1 : 1, n1 = -ty / flat * (1 - coil) * turn, n2 = tx / flat * (1 - coil) * turn + (F < 0 ? -1 : 1) * coil, nl = Math.hypot(n1, n2) || 1, nx = n1 / nl, ny = n2 / nl, side = Math.abs(tz) / l * Math.sign(DX[n] - w.f[i].x) * Math.min(1, coil * 2), u = n / (DN - 1); if (n) along += Math.hypot(DX[n] - DX[n - 1], DY[n] - DY[n - 1], DZ[n] - DZ[n - 1]);
      const thick = A.r * (.62 + .50 * Math.sin(Math.min(1, u * 2.2 + .25) * 2.2)) * (1 - u ** 2.2 * .92) * birth, fade = left * Math.min(1, (1 - u) * 5 + .1) - (1 - left) * u;
      for (let m = 0; m < DM; m++) {
        const c = m / (DM - 1) * 2 - 1, cap = Math.sqrt(1 - c * c) * thick * side, wave = Math.sin(along * 1.7 - clock * 4) * .13 * u;
        const e = c * thick * .74 * (1 - .15 * coil), scale = .5 + .5 * Math.sin(along * 13 + Math.abs(c) * 2.6), belly = clamp(-c * F, 0, 1); o.body.put(n, m, DX[n] + cap + nx * (e + wave), DY[n] + ny * (e + wave), DZ[n] + .05 + .10 * (1 - c * c)); o.body.look(n, m, 1.25 - c * c * .85 - u ** 4 * .8 - (1 - left) * .8, clamp(fade * 1.8, 0, 1), .12 + .30 * scale * (1 - belly) + .34 * belly - .20 * (1 - scale) - .42 * c * c); o.body.uv(n, m, along, e + 1.3);
      }
    } o.body.done();
    // its mane is real fire: it streams off its back the whole way, so it is one with the fire on his body
    for (let n = 0; n < DN - 2; n += 2) { const u = n / (DN - 1), th = A.r * (.60 + .42 * Math.sin(Math.min(1, u * 2.2 + .25) * 2.2)) * (1 - u ** 2.2 * .8) * birth, dx = DX[n] - DX[n + 2], dy = DY[n] - DY[n + 2], l = Math.hypot(dx, dy, DZ[n] - DZ[n + 2]) || 1, sp = q.go ? 2.4 : 3, lash = .5 + .5 * Math.sin(n * .55 - clock * 4.5); pour(DX[n], DY[n] + th * .45, DX[n + 2], DY[n + 2] + th * .45, th * (.50 + .45 * lash), { back: DZ[n] > .3 ? .5 : 1, front: q.go ? 0 : clamp(DZ[n] * .7, 0, .5), heat: (.95 + .45 * lash) * left * (1 - u * .45), vx: dx / l * sp, vy: dy / l * sp + 2.0 + 3.2 * lash, k: .40, rag: .5 }); }
    if (g && (!q.go || q.t < 40)) { const u = q.go ? 1 - q.t / 40 : Math.min(1, q.t / 18); for (const h of ['fistR', 'fistL']) { g.world(h, H); const n = q.go ? Math.min(DN - 1, 8 + q.t * 1.2 | 0) : 6; if (Math.hypot(DX[n] - H.x, DY[n] - H.y) < 2.2) pour(H.x, H.y, DX[n], DY[n], .11 * u + .03, { ...deep(H.z), heat: 1.4 * u, vx: (DX[n] - H.x) * 4, vy: (DY[n] - H.y) * 4 + 1, k: .6, rag: .3 }); } }      // it leaves through his fists
    // the head: the upper half and the jaw, which opens as it comes near and snaps shut
    if (q.bites !== o.bit) { o.bit = q.bites; if (q.bites) o.snap = 1; } o.snap *= Math.exp(-3.4 * dt); const foe = w.f[1 - i], near = q.go && !q.rest ? clamp(1 - (Math.hypot(foe.x - q.x, foe.y + 1 - q.y) - 1.2) / 3, .12, 1) : .15; o.open += (near * .62 * (1 - o.snap) - o.open) * Math.min(1, dt * 7);
    const R = o.rock, H0 = 1.22 * birth * (.9 + .1 * o.k), roll = (1 - F) * 1.5708 - clamp(q.go ? q.w * 5 : 0, -.3, .3), tz = clamp(hz / (Math.hypot(hx, hy, hz) || 1), -.8, .8), c = Math.cos(o.ang), sn = Math.sin(o.ang); R.g.visible = left > .02 && birth > .25; R.back.visible = left > .02; R.m.uniforms.uLeft.value = left;
    R.g.position.set(DX[0] + c * .16 * H0, DY[0] + sn * .16 * H0, DZ[0] + .06); R.g.quaternion.copy(aim(o.ang + o.open * .22 * F, Math.asin(tz) + .30, roll + .22 * F)); R.g.scale.setScalar(H0 * 1.12); R.low.rotation.z = -o.open * 1.05;
    for (let n = 0; n < PLATES; n++) { const u = (n + .9) / (PLATES + .6), a = Math.min(DN - 2, u * (DN - 1) | 0), dx = DX[a] - DX[a + 1], dy = DY[a] - DY[a + 1], dz = DZ[a] - DZ[a + 1], l = Math.hypot(dx, dy, dz) || 1, th = A.r * (.62 + .50 * Math.sin(Math.min(1, u * 2.2 + .25) * 2.2)) * (1 - u ** 2.2 * .92) * birth, dir = Math.atan2(dy, dx), nx = -Math.sin(dir) * F, ny = Math.cos(dir) * F, s = l > .003 ? th * 1.95 * (.75 + .25 * Math.sin(n * 2.4)) : .001; M4.compose(S3.set(DX[a] + nx * th * .52, DY[a] + ny * th * .52, DZ[a] + .08), aim(dir, Math.asin(clamp(dz / l, -.9, .9)) + .25, roll + .30 * F), C.set(s, s, s)); R.back.setMatrixAt(n, M4); } R.back.instanceMatrix.needsUpdate = true;
    // fire pours out of its mouth and off its horns
    const mx = DX[0] + c * .55 * H0, my = DY[0] + sn * .55 * H0, bite = clamp(o.open * 1.8, 0, 1); pour(DX[0], DY[0], mx, my - .06 * F * c, .07 + .10 * bite, { back: 1, front: .55 * bite, heat: 1.75 * left * birth, vx: c * (3 + 7 * bite), vy: sn * (3 + 7 * bite), k: .6, rag: .3 }); pour(DX[0] - c * .1 - sn * .28 * F, DY[0] - sn * .1 + c * .28 * F, DX[0] - c * .95 - sn * .42 * F, DY[0] - sn * .95 + c * .42 * F, .12, { back: 1, front: .16, heat: 1.35 * left * birth, vx: -c * 3, vy: -sn * 3 + 2.4, k: .5, rag: .5 }); pour(DX[0] - c * .1 + sn * .18 * F, DY[0] - sn * .1 - c * .18 * F, DX[0] - c * .7 + sn * .3 * F, DY[0] - sn * .7 - c * .3 * F, .10, { back: 1, front: .10, heat: 1.25 * left * birth, vx: -c * 3, vy: -sn * 3 + 1, k: .4, rag: .5 });
    light(q.x, q.y, 1, HOT, 2.1 * left * birth); shine(q.x, 3.0, HOT, .24 * left * birth); const mid = p[len >> 1]; light(mid[0], mid[1], .8, HOT, 1.1 * left * birth); shine(mid[0], 3.4, HOT, .18 * left * birth);
    for (let n = many(2.4 + 6 * (1 - left), dt); n--;) { const m = Math.random() * DN | 0; sparks(DX[m], DY[m], 1, .3, .3, 1.2); } if (many(.12, dt)) { const m = rnd(.3, 1) * (DN - 1) | 0; add(SMOKE, DX[m], DY[m] + .3, DZ[m] - .4, rnd(-.3, .3), rnd(.6, 1.2), 0, rnd(.3, .5), rnd(.9, 1.4), { g: -.5, grow: 2.2, alpha: .20, heat: .35, spin: rnd(-.4, .4) }); }
  }

  /** One picture of the fire in the world. */
  function draw(w, dt, golems, hands) {
    clock += dt; now += 1; now2 = Math.max(1 / 240, dt); const people = [];
    w.f.forEach((f, i) => {
      const g = golems[i], m = mem[i], here = g && f.y > -5, own = f.id === 'fire', c = here && f.state === 'ability' ? f.ab : ''; let mine = false;
      if (here) {
        const s = f.face, N = near(g), F = far(g);
        if (c === 'fireball') {                       // it runs down his arm and gathers in the fist
          mine = true; const S = f.air ? 27 : 11; if (f.t < S) { const k = ease(f.t / (f.air ? 5 : 9)); arm(g, N, k, { front: .85 }); g.world('fist' + N, H); pour(H.x, H.y, H.x, H.y, .10 + .13 * k, { heat: 1.0 + .75 * k, front: .9, swirl: 5, vy: 1, k: .6, rag: .25 }); light(H.x, H.y, .5, HOT, .9 * k); if (many(1.2, dt)) sparks(H.x, H.y, 1, .2, .2, 1.4); } else if (f.t < S + 9) { const k = 1 - (f.t - S) / 9; arm(g, N, k, { vx: s * 5 }); }
        } else if (c === 'flames') {
          mine = true; if (f.t < ABILITIES.flames.at) { const k = ease(f.t / 9); arm(g, 'R', k); arm(g, 'L', k); hands(i, H); pour(H.x, H.y, H.x, H.y, .10 + .12 * k, { heat: .9 + .8 * k, front: .8, swirl: -5, k: .5 }); light(H.x, H.y, .5, HOT, .9 * k); }
        } else if (c === 'blaze') {
          mine = true; const T = ABILITIES.blaze; if (f.t < T.at) { const k = f.t / T.at; cloak(g, k); for (const d of [-1, 1]) pour(f.x + d * (1.5 - k), f.y + .1, f.x + d * .5, f.y + .15, .15, { heat: 1.2 * k, front: .6, rows: f.y < .1 ? .7 : 0, vx: -d * 9, vy: .8, k: .7 }); } else if (f.t < T.end + 9) drawRush(i, f, g, dt);
        } else if (c === 'dragon') {
          mine = true; const T = ABILITIES.dragon; if (f.t < T.go + 14) { const k = ease(f.t / 12) * (1 - ease((f.t - T.go) / 14)); cloak(g, .62 * k, { front: .22 }); arm(g, 'R', k); arm(g, 'L', k); light(f.x, f.y + 1, 1, HOT, 1.4 * k); shine(f.x, 2.6, HOT, .2 * k); }
        } else if (f.state === 'ult' && f.r.ult === 'sun') { mine = true; const k = ease(f.t / 16) * (1 - ease((f.t - ULTS.sun.at - 4) / 16)); if (k > .02) { cloak(g, .62 * k, { front: .22, vy: 5 }); arm(g, 'R', k, { vy: 5 }); arm(g, 'L', k, { vy: 5 }); if (many(1.3 * k, dt)) sparks(f.x, f.y + 1.2, 1, .5, .7, 1.8); } }
        else if (own && f.state === 'attack' && f.t >= f.move.startup * .55 && f.t < f.move.startup + 9) { const h = 'fist' + (f.move.step % 2 === 0 ? F : N); mine = true; swipe(i, g, h, .10, { heat: 1.25, front: .8, k: .4 }); limb(g, 'fa' + h.slice(-1), h, .07, { heat: .95, vy: 1.5, k: .2 }); }      // his punches leave a streak of fire
        else if (own && f.state === 'dash') { mine = true; swipe(i, g, 'chest', .20, { heat: .95, front: .2 }); swipe(i, g, 'hips', .16, { heat: .95, front: .2 }); for (const j of ['ftR', 'ftL']) swipe(i, g, j, .12, { heat: 1.2 }); }
        // someone who is burning: a few small flames, no more than that
        m.b += ((f.burn > 0 ? Math.min(1, f.burn / 24) : 0) - m.b) * Math.min(1, dt * 7); if (m.b > .05) { ['uaR', 'uaL', 'fistR', 'chest'].forEach((j, n) => { g.world(j, H); const q = m.b * (.75 + .25 * Math.sin(clock * 6 + n * 2.1)); pour(H.x - .04, H.y + (n === 3 ? .30 : .10), H.x + .04, H.y + (n === 3 ? .30 : .12), .055 + .02 * q, { ...deep(H.z), heat: .95 * q, vy: 1.3, k: .2, rag: .2 }); }); light(f.x, f.y + 1.1, .9, HOT, .22); if (many(.14 * m.b, dt)) sparks(f.x, f.y + 1.2, 1, .4, .6, 1.4); }
      } people.push({ x: g?.root.position.x ?? f.x, y: f.y + 1.0, k: here && !mine ? .85 : 0 });
    });
    drawBalls(w, dt, golems, hands); drawJets(w, dt, golems, hands); drawSuns(w, dt, golems); drawFires(w, dt); for (const i of [0, 1]) drawDragon(i, w, dt, golems); drawWaves(dt); drawBooms(dt); body.step(dt, people);
  }
  function reset() { for (const q of [...booms, ...waves]) { q.t = 9; q.len = 1; } fl.t = 9; marks.forEach(c => { c.k = 0; c.q = null; }); mem.forEach(m => { m.x = {}; m.b = 0; }); body.reset(); }
  /** Water meets fire. */
  function steam(x, y, k = 1) { for (let n = Math.round(7 * k); n--;) add(MIST, x + rnd(-.4, .4) * k, y + rnd(-.3, .4), rnd(-.2, .4), rnd(-.8, .8), rnd(.8, 2.2), 0, rnd(.3, .6) * Math.sqrt(k), rnd(.6, 1.2), { grow: 2.4, drag: 1.4, g: -.6, alpha: .75 }); }
  return { draw, reset, sunfall, sunburst, fan, steam, body };
}
