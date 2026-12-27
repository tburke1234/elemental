// The Mega Magnet: scrap steel comes out of the ground and flies in from far away, whirls around him, snaps shut around them, is crushed into one giant ball, and comes down like a meteor.
// Every piece is one of a few shapes (drawn as instances), and has a place of its own in the ball. Red and blue lines show the pull of the magnet: red from one fist, blue from the other.
// Rules in metal-rules.js, numbers in data.js. Built by metal.js, together with the rest of Metal.
import * as THREE from 'three';
import { STAGE, ULTS } from './data.js';
import { Arcs, hash } from './arcs.js';
import { floorAt, ground } from './stage.js';
import { scrapAt } from './metal-rules.js';
import { block, forge, steel } from './steel.js';

const TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const RED = '#ff5a3c', BLUE = '#4aa0ff', SPARK = '#ffb43a', WHITE = '#fff4dc';
/** How wide the ball is, n steps after it shut: loose at first, and tighter each time he squeezes. */
const SIZE = [2.45, 2.12, 1.86, 1.64], sizeAt = n => { const C = ULTS.megamagnet.crush; let r = SIZE[0]; for (let i = 0; i < 3; i++) { const e = n - C[i]; if (e < -8) break; if (e < 0) { r *= 1 + .06 * (e + 8) / 8; break; } r = SIZE[i + 1] + (SIZE[i] - SIZE[i + 1]) * Math.exp(-e * .55) - .10 * Math.exp(-e * .16) * Math.sin(e * .75); } return r; };

export function makeMagnet(scene, flow, circle, kit, small, parts) {
  const { puff, burst, ring, flash, dust, rubble } = kit, A = V(), B = V(), C = V(), H = V(), N1 = V(), F1 = V(), D = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), O = new THREE.Object3D(), AX = V(0, 0, 1), axis = V(), col = new THREE.Color(), CAM = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
  const heat = { value: new THREE.Vector4(0, -50, 0, 0) }; let clock = 0, was = null;

  // ---------- the pieces. Thin along z, so that they lie flat on the ball ----------
  const hex = (r, hole, d) => { const s = new THREE.Shape(times(6, i => new THREE.Vector2(Math.cos(i / 6 * TAU) * r, Math.sin(i / 6 * TAU) * r))), h = new THREE.Path(); h.absarc(0, 0, hole, 0, TAU, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -d / 2); };
  const cog = (R, n, d) => { const s = new THREE.Shape(), r = R * .78, p = (k, a) => [Math.cos(a) * k, Math.sin(a) * k]; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = TAU / n; if (!i) s.moveTo(...p(r, a)); else s.lineTo(...p(r, a)); s.lineTo(...p(r, a + e * .30)); s.lineTo(...p(R, a + e * .42)); s.lineTo(...p(R, a + e * .74)); s.lineTo(...p(r, a + e * .86)); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, R * .20, 0, TAU, true); s.holes.push(h); for (let i = 0; i < 5; i++) { const q = new THREE.Path(), a = i / 5 * TAU; q.absarc(Math.cos(a) * R * .49, Math.sin(a) * R * .49, R * .13, 0, TAU, true); s.holes.push(q); } return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .018, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -d / 2); };
  const rivet = new THREE.SphereGeometry(.034, 6, 4), P = Math.PI, shapes = [
    [.20, forge().put(block(1.15, .055, .30, .012), 0, .15, 0).put(block(1.15, .055, .30, .012), 0, -.15, 0).put(block(1.15, .27, .06, .012)).done()],                                                                                  // a girder
    [.16, forge().put(cog(.42, 10, .13)).put(new THREE.CylinderGeometry(.15, .15, .20, 10), 0, 0, 0, P / 2).done()],                                                                                                                       // a gear
    [.23, (() => { const f = forge().put(block(.80, .58, .07, .018)).put(block(.10, .58, .10, .018), .22, 0, .01); for (const x of [-.32, -.05, .34]) for (const y of [.22, -.22]) f.put(rivet, x, y, .05); return f.done(); })()],         // a plate with rivets
    [.15, forge().put(new THREE.CylinderGeometry(.105, .105, .98, 9), 0, 0, 0, 0, 0, P / 2).put(new THREE.CylinderGeometry(.165, .165, .07, 9), .46, 0, 0, 0, 0, P / 2).put(new THREE.CylinderGeometry(.165, .165, .07, 9), -.46, 0, 0, 0, 0, P / 2).done()],      // a pipe
    [.10, forge().put(hex(.27, .13, .17)).done()],                                                                                                                                                                                          // a nut as big as a head
    [.09, forge().put(block(1.05, .15, .04, .016), .32, 0, 0).put(new THREE.ConeGeometry(.106, .24, 4, 1), .96, 0, 0, 0, 0, -P / 2, 1, 1, .32).put(block(.07, .44, .09, .02), -.24, 0, 0).put(new THREE.CylinderGeometry(.036, .036, .26, 7), -.40, 0, 0, 0, 0, P / 2).put(new THREE.SphereGeometry(.06, 7, 5), -.55, 0, 0).done()],      // a sword
    [.07, parts.saw]];
  const mat = steel('scrap', { color: '#a9b4c1', shine: 1, scale: 1.5, uniforms: { uHeat: heat }, frag: 'vec3 hd=vW-uHeat.xyz;float hl=length(hd),hk=clamp(-hd.y/max(hl,.01)*.75+.35,0.,1.);hot=vec3(2.1,.70,.10)*hk*hk*uHeat.w*(.45+.9*gs.x);' });
  const TOTAL = small ? 76 : 150, list = [], meshes = shapes.map(([share, g]) => { const n = Math.max(3, Math.round(share * TOTAL)), m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = !small; m.receiveShadow = true; m.visible = false; scene.add(m); for (let i = 0; i < n; i++) list.push({ m, i }); return m; }), COUNT = list.length;
  // some are clean, some dark, some rusty, a few brass
  const tints = ['#ffffff', '#e4ebf5', '#c9d2de', '#8b94a3', '#767f8e', '#b07a58', '#96603f', '#e0b45c'];
  list.sort((a, b) => hash(a.i * 3.1 + meshes.indexOf(a.m) * 17) - hash(b.i * 3.1 + meshes.indexOf(b.m) * 17)); list.forEach((p, n) => {
    const h = s => hash(n * 1.37 + s * 11.3), y = 1 - 2 * (n + .5) / COUNT, a = n * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)); Object.assign(p, { n, p: V(), v: V(), q: new THREE.Quaternion(), w: V(), from: V(), q0: new THREE.Quaternion(), mode: 0, size: .70 + .36 * h(1) + (small ? .22 : 0), life: 0,
      dir: V(Math.cos(a) * r, y, Math.sin(a) * r), deep: .80 + .26 * h(2), far: h(3) < .36, a0: h(4) * TAU, r: 1.75 + 3.3 * h(5) ** .8, h: .35 + 5.0 * h(6), late: h(7), turn: h(8) * TAU, spot: V((h(9) * 2 - 1) * 6, 0, mix(-STAGE.back + .4, STAGE.front - .3, h(10))) });
    // those right in front of them make room, so that you can see who is in there
    if (p.dir.z > .87) { const l = Math.hypot(p.dir.x, p.dir.y) || 1; p.dir.set(p.dir.x / l * .54, p.dir.y / l * .54, .84).normalize(); } p.slot = new THREE.Quaternion().setFromUnitVectors(AX, p.dir).multiply(Q2.setFromAxisAngle(AX, p.turn)).multiply(Q2.setFromAxisAngle(axis.set(1, 0, 0), (h(11) - .5) * .9)); p.m.setColorAt(p.i, col.set(tints[Math.floor(h(12) * 11.2) % tints.length === 7 && h(13) < .5 ? 0 : Math.floor(h(12) * tints.length)]));
  });
  // the middle of the ball: crumpled sheet metal, as if a press had gone over it
  const crumple = new THREE.IcosahedronGeometry(1, small ? 3 : 4); { const p = crumple.attributes.position, r = v => Math.round(v * 50); for (let i = 0; i < p.count; i++) { A.fromBufferAttribute(p, i); const s = r(A.x) * 1.7 + r(A.y) * 3.1 + r(A.z) * 7.7; A.multiplyScalar(.93 + .11 * hash(s) + .05 * Math.sin(A.x * 9 + A.y * 7) * Math.cos(A.z * 8 - A.y * 5)); p.setXYZ(i, A.x, A.y, A.z); } crumple.computeVertexNormals(); }
  const press = steel('crumple', { color: '#626b78', shine: .85, scale: .8, uniforms: { uHeat: heat }, frag: 'vec3 hd=vW-uHeat.xyz;float hl=length(hd),hk=clamp(-hd.y/max(hl,.01)*.75+.35,0.,1.);hot=vec3(2.1,.70,.10)*uHeat.w*(hk*hk*.6+1.3*smoothstep(.62,.85,gs.x));' }); press.flatShading = true; const core = new THREE.Mesh(crumple, press); core.visible = false; core.frustumCulled = false; core.castShadow = true; scene.add(core);
  const north = new Arcs(scene, small ? 260 : 520, { order: 5.6, colors: [[2.0, .72, .46], [1.8, .20, .05], [1.3, .34, .12], [.75, .10, .04]] }), south = new Arcs(scene, small ? 260 : 520, { order: 5.6, colors: [[.60, 1.15, 2.4], [.06, .40, 2.0], [.20, .60, 1.5], [.05, .20, .85]] });
  north.m.material.depthTest = south.m.material.depthTest = false;
  const sparks = (x, y, n, speed = 6, o = {}) => burst(x, y, Math.ceil(n * (small ? .6 : 1)), Math.random() < .6 ? SPARK : WHITE, speed, { long: .45, size: .016, g: 12, ...o });

  const mark = circle(); mark.g.visible = false; const out3 = u => 1 - (1 - clamp(u)) ** 3;
  const spin = (p, dt) => { const l = p.w.length(); if (l > .02) p.q.premultiply(Q.setFromAxisAngle(axis.copy(p.w).divideScalar(l), l * dt)); };
  const loosen = (p, x, y, pow) => { p.mode = 4; A.copy(p.p).sub(B.set(x, y, 0)); const l = A.length() || 1; p.v.copy(A).divideScalar(l).multiplyScalar(pow * rnd(.45, 1.15)); p.v.y = Math.abs(p.v.y) * .8 + pow * rnd(.15, .55); if (p.v.z < 0) p.v.z *= .4; p.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); p.life = rnd(.9, 1.7); };
  /** One line of the magnet, smooth, with light running along it. a to b, bowed out by c. */
  function line(set, a, b, c, w, k, run) { const n = small ? 13 : 20, pts = times(n, i => { const u = i / (n - 1), v = 1 - u; return V(a.x * v * v + 2 * c.x * u * v + b.x * u * u, a.y * v * v + 2 * c.y * u * v + b.y * u * u, a.z * v * v + 2 * c.z * u * v + b.z * u * u); }), g = u => k * Math.sin(Math.PI * clamp(u * .97 + .015)) ** .6 * (.30 + .70 * (.5 + .5 * Math.sin((u * 2.2 - run) * TAU)) ** 3); set.strip(pts, w * 6, u => g(u) * .8, 1); set.strip(pts, w, g); }

  function draw(w, dt, golems, sub) {
    clock += dt; const q = w.scrap, u = ULTS.megamagnet; north.begin(); south.begin(); heat.value.w *= Math.exp(-5 * dt);
    if (q && q !== was) { if (!was || q.t < 4) for (const p of list) { p.mode = 1; p.t = 0; p.out = false; p.v.set(0, 0, 0); p.q.random(); p.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); if (p.far) p.p.set((p.a0 > Math.PI ? 1 : -1) * rnd(12, 17), rnd(3, 9), rnd(-9, -3)); else p.p.copy(p.spot).setY(-.7); } was = q; } else if (!q) was = null;
    const n = q ? q.n - 1 + (w.stop > 0 ? 1 : sub) : 0, f = q && w.f[q.by], g = q && golems[q.by], shut = q ? q.tries ? u.again : u.snap : 0, foe = q && w.f[1 - q.by], fg = q && golems[1 - q.by], go = q && f && f.face;
    let bx = 0, by = 0, br = 0, ba = 0; if (q && q.ph === 1) { [bx, by] = scrapAt(q, Math.max(0, n)); br = sizeAt(n); const way = q.to > q.x0 ? -1 : 1; ba = way * (.012 * n + 1.5 * ease((n - u.throw) / u.fall)); } else if (q) { bx = q.x; by = u.low; br = SIZE[0]; }
    const pull = q && !q.ph ? ease((n - shut + u.lock) / 14) : 0; let any = false, clangs = 0;

    for (const p of list) {
      if (!p.mode) continue; any = true;
      if (p.mode < 3 && q && q.ph === 0) {
        const start = q.tries ? 0 : p.late * 40 + (p.far ? 4 : 0), t = q.tries ? n + 60 : n - start; if (t < 0) { p.shown = 0; continue; } p.shown = Math.min(1, (p.shown || 0) + dt * 6);
        if (!p.out && t >= 0) { p.out = true; if (!p.far) { p.v.set(rnd(-.5, .5), rnd(5, 8), rnd(-.4, .4)); if (p.n % 3 === 0) { const x = p.p.x; dust(x, 1, .3, .8, .8, '#c9c4ba'); if (p.n % 2) rubble(x, .05, 2, 4, { size: .55, wide: .3 }); sparks(x, .1, 4, 5, { dir: Math.PI / 2, spread: .8 }); } } }
        const e = n - (shut - 11 - p.late * 7); if (e >= 0) {      // and shut
          if (p.mode !== 2) { p.mode = 2; p.from.copy(p.p); p.q0.copy(p.q); } const k = clamp(e / (11 + p.late * 7)), k3 = k * k * k; A.copy(p.dir).multiplyScalar(br * p.deep); A.x += bx; A.y = Math.max(.12, A.y + by); p.p.lerpVectors(p.from, A, k3); p.p.y += Math.sin(k * Math.PI) * .5 * (p.late - .3); p.q.slerpQuaternions(p.q0, p.slot, k3); p.v.set(0, 0, 0); continue;
        }
        p.mode = 1; const om = (2.5 + 2.2 / p.r) * (.8 + .2 * ease(t / 40)), a = p.a0 + (clock * om + (q.tries ? 2 : 0)) * -(go || 1), rr = p.r * (1 - .20 * pull) * (1 + .06 * Math.sin(clock * 3 + p.a0)), cx = mix(f.x, q.x, pull * .30); A.set(cx + Math.cos(a) * rr, p.h * (1 - .12 * pull) + .30 * Math.sin(clock * 2.1 + p.a0 * 3), Math.sin(a) * rr * .62 + .1); if (A.z > 2.9) A.z = 2.9;
        { const s = Math.sin(a), o = A.x - f.x, front = s > 0 ? Math.min(1, s * 2.2) * Math.exp(-o * o * .42) : 0; A.y = mix(A.y, p.h > 1.5 ? Math.max(3.3, p.h) + .5 * p.late : .10 + .22 * p.late, front); }      // in front of him they make way, over his head or along the floor: you can always see him
        const K = mix(6, 46, ease(t / 34)), c = 2 * Math.sqrt(K) * .62; p.v.x += ((A.x - p.p.x) * K - p.v.x * c) * dt; p.v.y += ((A.y - p.p.y) * K - p.v.y * c) * dt; p.v.z += ((A.z - p.p.z) * K - p.v.z * c) * dt; const s = p.v.length(); if (s > 26) p.v.multiplyScalar(26 / s); p.p.addScaledVector(p.v, dt); if (p.p.y < .12 && floorAt(p.p.x, p.p.z) && t > 12) p.p.y = .12; if (pull > 0) { p.p.x += rnd(-.012, .012) * pull; p.p.y += rnd(-.012, .012) * pull; } spin(p, dt * (1 - .5 * pull));
      } else if (q && q.ph === 1 && p.mode < 4) {
        p.mode = 3; const k = p.deep, kick = u.crush.some(c => n >= c && n < c + 5) ? .03 : 0; Q.setFromAxisAngle(AX, ba); A.copy(p.dir).applyQuaternion(Q).multiplyScalar(br * k); p.p.set(bx + A.x + rnd(-kick, kick), Math.max(.10, by + A.y + rnd(-kick, kick)), A.z); p.q.copy(Q).multiply(p.slot); p.shown = 1;
      } else if (p.mode < 4) {                     // it falls apart, or bursts
        const hard = q && q.ph === 2; loosen(p, bx, hard ? .2 : by, hard ? 11 : 4.5); if (hard && p.n % 14 === 0) { p.v.z = rnd(7, 11); p.v.y = rnd(4, 8); p.v.x *= .5; }
      } else {
        p.life -= dt; p.v.y -= 17 * dt; p.p.addScaledVector(p.v, dt); const y = .10 + ground(p.p.x, p.p.z); if (p.p.y < y && p.p.y > y - .7 && floorAt(p.p.x, p.p.z)) { p.p.y = y; if (p.v.y < -2.5 && clangs++ < 3) { sparks(p.p.x, y, 4, 3.5); api.clack?.(p.n, .55); } p.v.y *= -.34; p.v.x *= .62; p.v.z *= .62; p.w.multiplyScalar(.45); } spin(p, dt); p.shown = clamp(p.life * 2.6); if (p.life <= 0 || p.p.y < -8) { p.mode = 0; p.shown = 0; }
      }
    }
    for (const m of meshes) m.visible = any; if (any) { for (const p of list) { O.position.copy(p.p); O.quaternion.copy(p.q); O.scale.setScalar(p.mode && p.shown > .001 ? p.size * p.shown : 0); O.updateMatrix(); p.m.setMatrixAt(p.i, O.matrix); } for (const m of meshes) m.instanceMatrix.needsUpdate = true; }

    // ---- the middle of the ball, them in it, and the heat when it comes down
    core.visible = !!q && q.ph === 1 && n > u.crush[0] - 4; if (q && q.ph === 1) {
      const last = Math.max(...u.crush.map(c => n >= c ? Math.exp(-(n - c) / 11) : 0)), fall = clamp((n - u.throw) / u.fall), c = br * (n < u.crush[1] ? .62 : n < u.crush[2] ? .72 : .80); core.position.set(bx, by, -br * .10); core.scale.setScalar(c); core.rotation.set(0, 0, ba); heat.value.set(bx, by, 0, Math.max(.38 * last, 1.5 * fall));
      if (fg?.carry && foe.grip === 4) { Q.setFromAxisAngle(AX, ba); Q2.copy(Q).multiply(CAM); fg.carry(B.set(bx, Math.max(by, .9), br * .80 + .04), Q2, 1.05); }
      flow.light(bx, by, br + .6, SPARK, .25 + 1.3 * last + 2.4 * fall); if (last > .5 && Math.random() < dt * 60) sparks(bx + rnd(-br, br), by + rnd(-br, br) * .8, 3, 6); if (fall > 0) { for (let i = 0; i < 3; i++) puff(bx + rnd(-br, br) * .8, by + br * rnd(.4, 1.5), i ? '#ff9a3a' : '#8a8078', rnd(1, 1.9), .30, 0, 2, !!i, .2); sparks(bx + rnd(-br, br), by + br, 4, 5, { dir: Math.PI / 2, spread: .7 }); }
    }

    // ---- where it is going to shut
    mark.g.visible = !!q && q.ph === 0 && n > 14 && n < shut; if (mark.g.visible) { const held = n >= shut - u.lock, p = clamp((n - 14) / (shut - 14)); mark.g.position.set(q.x, .024, 0); mark.g.scale.set(u.r, 1, u.r).multiplyScalar(1 + .3 * (1 - out3((n - 14) / 10))); mark.fill.scale.setScalar(Math.max(.01, p)); mark.rim.material.opacity = held ? .75 + .25 * Math.sin(n * 1.1) : .6; mark.fill.material.opacity = .16 + .34 * p; }

    // ---- the lines of the magnet: loops round him, and then from his fists to the ball
    if (g && g.root.visible && (q.ph === 0 || q.ph === 1 && n < u.throw)) {
      g.tip(N1, 'fist', 'N'); g.tip(F1, 'fist', 'F'); const k = q.ph ? 1 : ease(n / 26), many = small ? 3 : 5; g.world('chest', H); const cx = f.x, cy = H.y + .2;
      for (let i = 0; i < many; i++) {
        const s = i / many * TAU + clock * .55, run = clock * 1.5 + i * .37; if (!q.ph) { const R = 2.4 + 1.5 * hash(i * 5.1), up = 1.9 + 1.7 * hash(i * 3.3); for (const [set, a, d] of [[north, N1, 1], [south, F1, -1]]) { B.set(cx + Math.sin(s) * R * .4, cy + up, -.4); C.set(cx + Math.cos(s) * R * 1.5 * d, cy + up * .75, Math.sin(s) * R * .8); line(set, a, B, C, .024, .95 * k, run); B.set(cx - Math.sin(s) * R * .5, .1, .3); C.set(cx + Math.cos(s + .8) * R * 1.4 * d, cy - .7, Math.sin(s + .8) * R * .9); line(set, a, B, C, .019, .75 * k, run + .4); } }
        else for (const [set, a, d] of [[north, N1, 1], [south, F1, -1]]) { const o = s * d; B.set(bx + Math.cos(o) * br * .95, by + Math.sin(o) * br * .95, br * .35); C.set((a.x + bx) / 2 + Math.cos(o) * br * 1.3, (a.y + by) / 2 + Math.sin(o) * br * 1.1 + .5, .7 * Math.sin(o * 2)); line(set, a, B, C, .026, 1.0 * k, run); }
      }
      if (pull > 0 && !q.ph) for (let i = 0; i < many; i++) for (const [set, a, d] of [[north, N1, 1], [south, F1, -1]]) { const o = i / many * Math.PI + clock * d; B.set(q.x + Math.cos(o) * u.r, .1 + 2.6 * Math.abs(Math.sin(o)), Math.sin(o) * .6 * d); C.set((a.x + q.x) / 2, 2.6 + d * .5 + i * .3, d * .8); line(set, a, B, C, .024, pull * .95, clock * 2.4 + i * .3); }
      const glow = (.8 + .5 * pull) * k; puff(N1.x, N1.y, RED, glow, .06, 0, 0, true, N1.z + .1); puff(F1.x, F1.y, BLUE, glow, .06, 0, 0, true, F1.z + .1); flow.light(N1.x, N1.y, N1.z + .7, RED, .9 * k); flow.light(F1.x, F1.y, F1.z + .7, BLUE, .9 * k);
    }
    north.done(); south.done();
  }

  const api = {
    clack: null, draw,
    /** It came down. */
    land(x) { sparks(x, .3, 90, 15, { dir: Math.PI / 2, spread: 2.9 }); sparks(x, 1, 50, 11); rubble(x, .1, 44, 10, { wide: 1.4, size: 1.5, deep: 1 }); dust(x, 30, 2.0, 2, 1.7, '#c9c4ba'); flash(x, 1, '#ffd9a0', 46); for (const [r, t, c] of [[2.8, .32, WHITE], [5.2, .55, SPARK], [7.4, .85, WHITE]]) ring(x, .06, c, r, t, true); ring(x, 1, WHITE, 3.6, .3); for (let i = 0; i < 16; i++) puff(x + rnd(-1.6, 1.6), rnd(.2, 1.9), i % 2 ? '#ff8f33' : '#ffd08a', rnd(1, 2), rnd(.18, .4), rnd(-2, 2), rnd(1, 4), true, .3); },
    reset() { was = null; for (const p of list) { p.mode = 0; p.shown = 0; } for (const m of meshes) m.visible = false; core.visible = mark.g.visible = false; heat.value.w = 0; for (const a of [north, south]) { a.begin(); a.done(); } },
  };
  return api;
}
