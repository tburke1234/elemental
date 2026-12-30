// Metal's ultimate: a wrecking ball as big as a house, on a chain that comes down out of the sky. He rides on top of it, they stick to the front of it. Rules in metal-rules.js, numbers in data.js.
// Built by metal.js, and only when somebody plays Metal.
import * as THREE from 'three';
import { ULTS } from './data.js';
import { ASSETS, rockMaterial } from './golem.js';
import { Arcs, hash } from './arcs.js';
import { ground } from './stage.js';
import { forge, steel } from './steel.js';
import { rideAt, wreckAt } from './metal-rules.js';

const TAU = 6.28319, P = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u)) ** 3, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const SPARK = '#ffb43a', WHITE = '#fff4dc', DUST = '#c9c4ba', EARTH = { a: 0x8c7a68, b: 0x6f5f52, c1: 0x9a6b3c, c2: 0xd9b27c };

export function makeWreck(scene, flow, circle, kit, small) {
  const { puff, burst, ring, flash, dust, rubble } = kit, u = ULTS.wreckingball, R = u.r, A = V(), B = V(), X = V(), Y = V(), Z = V(), S = V(1, 1, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), AX = V(0, 0, 1), UP = V(0, 1, 0), BACK = .62; let clock = 0, was = null, stuck = 0;
  // ---- the ball: old steel, a band with warning stripes round it, two rows of rivets, and the ring it hangs from
  const heat = { value: 0 }, iron = steel('bigwreck', { color: '#5b6470', shine: .92, scale: .42, grain: 1.1, uniforms: { uHeat: heat }, frag: `float ay=abs(vO.y),hz=smoothstep(.60,.585,ay),st=step(.5,fract(atan(vO.z,vO.x+1e-5)*1.9099+vO.y*.62)),wear=smoothstep(.60,.72,gs.x),dent=smoothstep(.36,.30,gs.z);vec3 wn=mix(vec3(.05,.05,.055),vec3(.98,.60,.02),st);base=mix(base*(.60+.62*gs.y)*(1.-.35*dent),mix(wn*(.82+.3*gs.y),base,wear*.85),hz);base*=1.-.62*smoothstep(.035,.0,abs(ay-.62));sheen*=mix(1.,.42+.5*wear,hz);float hk=clamp(.1-.9*vO.y/1.95,0.,1.);hot=vec3(2.2,.62,.08)*uHeat*hk*hk*(.35+.9*smoothstep(.5,.8,gs.x));` });
  const ball = new THREE.Group(); {
    const g = new THREE.SphereGeometry(R, small ? 48 : 72, small ? 34 : 50), p = g.attributes.position; for (let i = 0; i < p.count; i++) { A.fromBufferAttribute(p, i); let d = 0; for (let k = 0; k < 9; k++) { const a = hash(k * 3.1) * TAU, y = hash(k * 5.7) * 1.7 - .85, r = Math.sqrt(1 - y * y), c = A.x / R * Math.cos(a) * r + A.y / R * y + A.z / R * Math.sin(a) * r; d += .05 * ease((c - .965) / .03); } A.multiplyScalar(1 - d); p.setXYZ(i, A.x, A.y, A.z); } g.computeVertexNormals();
    const f = forge(), bolt = new THREE.SphereGeometry(.062, 7, 5); for (const y of [.74, -.74]) { const r = Math.sqrt(R * R - y * y), n = 22; for (let i = 0; i < n; i++) { const a = i / n * TAU; f.put(bolt, Math.cos(a) * r, y, Math.sin(a) * r); } }
    f.put(new THREE.CylinderGeometry(.62, .80, .20, 16), 0, R - .06, 0).put(new THREE.CylinderGeometry(.30, .40, .22, 12), 0, R + .10, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; f.put(bolt, Math.cos(a) * .60, R + .05, Math.sin(a) * .60); } f.put(new THREE.TorusGeometry(.27, .095, 9, 20), 0, R + .38, 0);
    for (const geo of [g, f.done()]) { const m = new THREE.Mesh(geo, iron); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; ball.add(m); } ball.visible = false; scene.add(ball);
  }
  const LINK = .50, links = new THREE.InstancedMesh(new THREE.TorusGeometry(.20, .072, small ? 6 : 8, 14).scale(.84, 1.62, 1), steel('bigchain', { color: '#7c8693', shine: 1 }), 44); links.frustumCulled = false; links.castShadow = !small; links.visible = false; scene.add(links);
  // the stones it throws up where it comes down
  const N = small ? 12 : 18, rim = new THREE.InstancedMesh(ASSETS.geos.boulder, rockMaterial(EARTH, 'A'), N); rim.frustumCulled = false; rim.castShadow = rim.receiveShadow = true; rim.visible = false; scene.add(rim); const stones = times(N, i => { const h = s => hash(i * 2.7 + s * 5.3), a = (i + h(1) * .6) / N * TAU; return { x: Math.cos(a) * (R * .98 + .55 * h(2)), z: Math.sin(a) * mix(1.45, 2.0, h(3)), a, s: .75 + .75 * h(4), y: h(5) * .16, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(h(6) * 6, h(7) * 6, h(8) * 6)) }; });
  const wind = new Arcs(scene, small ? 500 : 1100, { order: 5.5, body: .30, colors: [[1.6, 1.65, 1.75], [1.2, 1.28, 1.4], [1.0, 1.08, 1.2], [.60, .68, .80]] }), mark = circle(); mark.g.visible = false;
  const sparks = (x, y, n, speed = 6, o = {}) => burst(x, y, Math.ceil(n * (small ? .6 : 1)), Math.random() < .6 ? SPARK : WHITE, speed, { long: .45, size: .018, g: 12, ...o });

  let count = 0; const link = (x, y, z, th, i) => { if (count >= links.instanceMatrix.count || y > 19) return; Q.setFromAxisAngle(AX, th).multiply(Q2.setFromAxisAngle(UP, i % 2 ? P / 2 : .15)); links.setMatrixAt(count++, M.compose(A.set(x, y, z), Q, S)); };
  /** The chain, from the ring on the ball up. from: how far up it begins. */
  const chain = (x, y, z, th, from, sway) => { const dx = -Math.sin(th), dy = Math.cos(th); for (let i = 0; i < 40; i++) { const l = from + i * LINK, b = sway * Math.sin(i * .42 + clock * 5) * Math.min(1, i / 5); link(x + dx * l + dy * b, y + dy * l - dx * b, z, th, i); } };

  function draw(w, dt, golems, sub) {
    clock += dt; const q = w.wreck; count = 0; wind.begin(); api.view = null; api.cine = false; if (q !== was) { was = q; stuck = 0; } if (!q || !q.n) { for (const g of golems) if (g) g.shove = 0; ball.visible = links.visible = rim.visible = mark.g.visible = false; heat.value = 0; wind.done(); return; }
    const still = w.stop > 0 ? 1 : sub, n = q.ph ? q.n : q.n - 1 + still, m = q.ph ? q.m - 1 + sub : 0, by = w.f[q.by], foe = w.f[1 - q.by], g = golems[q.by], v = golems[1 - q.by], end = u.come + 2 * u.pass, land = u.drop + u.fall; let [x, y, th] = wreckAt(q, n), z = -BACK * (1 - ease((n - end) / u.rise)), gone = 0;
    // it is over: the ball lies there, a new chain comes down, and up it goes. Or the round ended while it was still swinging
    if (q.ph === 2) { gone = ease((m - 27) / 34) ** 1.5; y += gone * 13 + .05 * Math.exp(-m * .12) * Math.sin(m * .9); } else if (q.ph === 3) { x = q.x; y = q.y + (m / 60) ** 2 * 15; }
    ball.visible = y < 14; ball.position.set(x, y, z); ball.rotation.set(0, 0, th); ball.children[0].rotation.y = ball.children[1].rotation.y = .5 + n * .006 * q.dir;
    const top = R + .72, snapped = n > u.drop && q.ph === 0 || q.ph === 2 && m < 26; if (!snapped) chain(x, y, z, th, top, .04 + (q.ph === 2 ? .10 * (1 - gone) : 0)); else {
      const [sx, sy] = wreckAt(q, u.drop), t = n - u.drop; chain(x, y, z, .5 * Math.sin(clock * 9) * Math.exp(-(t + m) * .06), top, 0); count = Math.min(count, 3); // three links stay on the ball
      const from = q.ph === 2 ? mix(9.5, top, ease((m - 8) / 18)) + y : sy + top + 1.6 + 3.2 * out3(t / 14); chain(q.ph === 2 ? x : sx, from, z, 0, 0, q.ph === 2 ? .10 * (1 - ease((m - 8) / 18)) : .55 * Math.exp(-t * .05));
    }
    links.count = count; links.visible = count > 0; links.instanceMatrix.needsUpdate = true;

    // ---- the swing: air that is torn along, and sparks where it scrapes over the floor
    const s = n - u.come, swing = !q.ph && s > 0 && n < end, sp = swing ? Math.abs(Math.sin(P * (s % u.pass) / u.pass)) : 0, way = Math.floor(s / u.pass) % 2 ? -q.dir : q.dir; if (sp > .12) {
      const L = small ? 9 : 14; for (let i = 0; i < (small ? 7 : 12); i++) { const o = -1.02 + 2.04 * hash(i * 3.7), zz = Math.sqrt(Math.max(0, 1.02 - o * o)) * (i % 3 ? 1 : -.6), pts = times(L, j => { const [bx, by2, bt] = wreckAt(q, Math.max(u.come, n - j * (.55 + .5 * hash(i * 1.3)))); return V(bx + Math.sin(bt) * o * R, by2 - Math.cos(bt) * o * R, z + zz * R); }), k = sp * (.35 + .5 * hash(i + clock * 2 | 0)); wind.strip(pts, v => (.05 + .16 * hash(i * 9.1)) * (1 - .7 * v), v => k * Math.sin(P * Math.min(1, v + .12)) * (1 - v), 1); if (i % 2) wind.strip(pts, v => .020 * (1 - v), v => k * .7 * (1 - v)); }
      const gap = y - R - ground(x); if (gap < .55 && dt) { const k = clamp(1 - gap / .55) * sp, back = way > 0 ? P - .35 : .35; if (Math.random() < k * 1.4) { sparks(x - way * .2, .06, 9, 13, { dir: back, spread: .75, z }); sparks(x, .06, 4, 9, { dir: back + way * .3, spread: .9 }); } puff(x - way * rnd(.2, 1.6), .14, DUST, rnd(.9, 1.7), rnd(.4, .8), -way * rnd(1, 3), rnd(.5, 1.6), false, rnd(-1.4, 1)); if (Math.random() < .5) rubble(x - way * .5, .05, 1, 5, { size: .7, dir: back, spread: .8 }); flow.shine(x - way * .5, 2.6, SPARK, .9 * k); flow.light(x - way * .4, .35, 1.2, SPARK, 2.2 * k); heat.value = Math.max(heat.value, .8 * k); }
      if (y - R < 1.6 && Math.random() < dt * 30) dust(x - way * rnd(0, 2), 1, .8, 1.1, .7);
    }
    heat.value *= Math.exp(-2.6 * dt);

    // ---- up it goes, he breaks the chain, and it comes down
    mark.g.visible = !q.ph && n > end + 4 && n < land; if (mark.g.visible) { const p = clamp((n - end - 4) / (land - end - 4)), held = n > land - u.lock; mark.g.position.set(q.to, .024, 0); mark.g.scale.set(u.wide * .92, 1, u.wide * .92).multiplyScalar(1 + .35 * (1 - out3((n - end - 4) / 12))); mark.fill.scale.setScalar(Math.max(.01, p)); mark.rim.material.opacity = held ? .75 + .25 * Math.sin(n * 1.1) : .6; mark.fill.material.opacity = .16 + .36 * p; }
    if (!q.ph && n > u.drop) { const k = clamp((n - u.drop) / u.fall); heat.value = Math.max(heat.value, 1.1 * k); if (dt) for (let i = 0; i < 3; i++) { const o = rnd(-1, 1); puff(x + o * R * .9, y + rnd(.2, 1.6), i ? '#ff9a3a' : '#a39a90', rnd(1, 1.9), .28, 0, 3, !!i, .5); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = R * (.86 + .2 * hash(i * 4)), px = x + Math.cos(a) * r, pz = Math.sin(a) * r, l = (1.6 + 2.2 * hash(i * 7)) * k; wind.strip(times(6, j => V(px, y + .3 + j / 5 * l, pz)), v => .07 * (1 - v), v => .7 * k * (1 - v), 1); } flow.light(x, y - R, 1.4, SPARK, 2.4 * k); flow.shine(q.to, 2.6, SPARK, .6 * k); }
    rim.visible = q.ph === 2; if (rim.visible) { const up = clamp(m / 5), down = ease((m - 34) / 26); stones.forEach((p, i) => { const k = up * (1 + .5 * Math.sin(P * Math.min(1, m / 16)) * (i % 3 === 0 ? 1 : .35)); A.set(q.x + p.x, p.y - .55 + .62 * k - 1.1 * down + ground(q.x + p.x, p.z), p.z); Q.setFromAxisAngle(X.set(Math.sin(p.a), 0, -Math.cos(p.a)), -.5 * up).multiply(p.q); rim.setMatrixAt(i, M.compose(A, Q, B.setScalar(p.s))); }); B.setScalar(1); rim.instanceMatrix.needsUpdate = true; if (m > 34 && m < 56 && Math.random() < dt * 24) dust(q.x + rnd(-2.2, 2.2), 1, .3, .9, .5); }

    // ---- he stands on top and holds the chain; they stick to the front of it
    const on = by.state === 'ult' && (q.ph === 0 && n >= q.join || q.ph === 2 && m < 10); if (on && g?.carry) { const [rx, ry, rt] = q.ph === 2 ? [x, y + R * .97, 0] : rideAt(q, n), k = .80; B.set(rx, ry - .06 + (snapped && !q.ph ? .55 * Math.sin(P * clamp((n - u.drop) / (u.fall + 4))) : 0), z + .66); Q2.setFromAxisAngle(AX, rt * k).multiply(Q.setFromAxisAngle(UP, g.yaw ?? -P / 2)); g.carry(B, Q2, 0); }
    if (q.got === 1 && v?.carry && foe.grip === 12) { stuck = Math.min(1, stuck + dt * 9); const c = Math.cos(th), sn = Math.sin(th), lx = q.side * .66, ly = -.16, lz = .73; Z.set(lx * c - ly * sn, lx * sn + ly * c, lz).normalize(); B.copy(ball.position).addScaledVector(Z, R + .26); if (B.y < 1.02) B.y = 1.02; Z.negate(); Y.set(-sn, c, 0).addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z).normalize(); Q2.setFromRotationMatrix(M.makeBasis(X, Y, Z)); v.carry(B, Q2, .98); if (stuck < 1) v.held = Math.max(.01, 1); } else stuck = 0; if (v) v.shove = !q.ph && !q.got && s > 0 && n < end && Math.abs(foe.x - x) < R + .9 && foe.y > -.5 ? 1.75 * clamp((R + .9 - Math.abs(foe.x - x)) / .8) : 0;

    // ---- the camera: back far enough for the whole swing, up with it, and down with it
    if (q.ph < 2 || q.ph === 2 && m < 26) {
      const tallPhone = api.aspect < 1, a = ease((n - end) / 30), b = q.ph === 2 ? 1 : ease((n - u.drop + 1) / u.fall), wide = mix(mix(18.6, 25.6, a), 15.4, b), fx = clamp(foe.x, -6, 6); api.cine = q.got > 0 && !q.ph; api.view = { x: mix(mix(x * .30 + fx * .10, x * .75, a), q.to * .8, b), z: tallPhone ? Math.max(wide * 1.25, 4.4 / .268 / api.aspect) : Math.max(wide, 5.4 / .268 / api.aspect), ty: mix(mix(3.55 + .14 * (Math.min(y, 6) - 2), 5.35, a), 3.0, b), rise: mix(mix(.2, -1.9, a), -.3, b) };
    }
    wind.done();
  }

  const api = {
    draw, view: null, cine: false, aspect: 1.7,
    /** It has hit them. */
    hit(x, y, dir) { sparks(x, y, 60, 13, { dir: dir > 0 ? .35 : P - .35, spread: 2.6 }); ring(x, y, WHITE, 2.6, .28); ring(x, y, SPARK, 1.7, .22); flash(x, y, '#ffe0a0', 42); dust(x, 8, 1, 1.2, 1, DUST); },
    /** It came down. */
    land(x) { sparks(x, .3, 110, 16, { dir: P / 2, spread: 2.9 }); sparks(x, .2, 50, 12, { dir: P / 2, spread: 3.1 }); rubble(x, .1, 54, 11, { wide: 1.9, size: 1.6, deep: 1 }); dust(x, 38, 2.6, 2.2, 1.8, DUST); flash(x, 1, '#ffd9a0', 56); for (const [r, t, c] of [[3.4, .30, WHITE], [5.8, .52, SPARK], [8, .80, WHITE]]) ring(x, .06, c, r, t, true); ring(x, 1.4, WHITE, 4.2, .3); for (let i = 0; i < 16; i++) { const a = rnd(-1, 1); puff(x + a * 2.4, rnd(.2, 1.4), i % 2 ? '#ff8f33' : '#ffd08a', rnd(1, 2), rnd(.18, .4), a * 5, rnd(1, 4), true, .3); } },
    reset() { was = null; api.view = null; api.cine = false; ball.visible = links.visible = rim.visible = mark.g.visible = false; heat.value = 0; wind.begin(); wind.done(); },
  };
  return api;
}
