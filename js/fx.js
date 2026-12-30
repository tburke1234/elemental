// Everything that flies, glows or erupts: sparks, dust, rubble, and the four Earth powers. The other elements have files of their own: water.js, fire.js, air.js, ice.js, smoke.js, nature.js, magma.js and sand.js.
import * as THREE from 'three';
import { ASSETS, STONE, rockMaterial } from './golem.js';
import { ABILITIES } from './data.js';
import { floorAt, ground } from './stage.js';
import { makeWater } from './water.js';
import { makeAir } from './air.js';
import { makeFire } from './fire.js';
import { makeIce } from './ice.js';
import { makeSmoke } from './smoke.js';
import { makeNature } from './nature.js';
import { makeMagma } from './magma.js';
import { makeSand } from './sand.js';
import { makeLightning } from './lightning.js';
import { makeMetal } from './metal.js';
import { makeRobot } from './robot.js';
import { makeShadow } from './shadow.js';
import { makePolar } from './polar.js';
import { makeVenom } from './venom.js';
import { makeMirror } from './mirror.js';
import { makeSnow } from './snow.js';
import { makeFlow } from './flow.js';

const EARTH = { a: 0x8c7a68, b: 0x6f5f52, c1: 0x9a6b3c, c2: 0xd9b27c }, DUST = '#e9d3ae';      // the rock and dust colours of Elemental Arena
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
export const WARM = '#ffb35c';

/** A jagged mountain with grass at its foot and snow on top. Every side is flat, like the golem's own stones. */
function mountain(h, r) {
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 17, L = [[0, 1], [.07, .93], [.16, .82], [.26, .71], [.37, .58], [.48, .46], [.59, .36], [.7, .26], [.8, .17], [.9, .09]], P = [], C = [], U = [], K = [];
  const rows = L.map(([y, w], j) => Array.from({ length: N }, (_, i) => { const a = (i + (j % 2) * .5 + (R() - .5) * .3) / N * 6.2832, k = r * w * (1 + .17 * Math.sin(a * 5 + y * 3) + .08 * Math.sin(a * 9)) * (.9 + R() * .22); return new THREE.Vector3(Math.cos(a) * k, (y + (j ? (R() - .5) * .06 : 0)) * h, Math.sin(a) * k); })), top = new THREE.Vector3(.05 * r, h, 0);
  const pal = ['#8c7a68', '#6f5f52', '#a8937b', '#8c7a68', '#57493f', '#9a8570'].map(c => new THREE.Color(c)), snow = new THREE.Color('#e4e2de'), grass = new THREE.Color('#5f7440'), c = new THREE.Color(), mid = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
  const tri = (a, b, d) => {
    mid.copy(a).add(b).add(d).divideScalar(3); const y = mid.y / h; c.copy(y > .68 + R() * .1 ? snow : y < .13 && R() < .45 ? grass : pal[Math.floor(R() * 6)]).multiplyScalar(.9 + R() * .2);
    nn.copy(b).sub(a).cross(e2.copy(d).sub(a)).normalize(); e1.set(-nn.z, 0, nn.x).normalize(); e2.crossVectors(nn, e1); const ou = R(), ov = R();
    for (const v of [a, b, d]) { P.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); U.push(v.dot(e1) * .7 + ou, v.dot(e2) * .7 + ov); K.push(1, .6 + .4 * Math.min(1, v.y / h * 3), 0); }
  };
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < N; i++) { const a = rows[j][i], b = rows[j][(i + 1) % N]; if (j === rows.length - 1) { tri(a, top, b); continue; } const o = j % 2, x = rows[j + 1][(i + o) % N], y = rows[j + 1][(i + o + 1) % N]; if (o) { tri(a, x, b); tri(b, x, y); } else { tri(a, x, y); tri(a, y, b); } }
  const g = new THREE.BufferGeometry(); for (const [n, d, k] of [['position', P, 3], ['color', C, 3], ['uv', U, 2], ['aMask', K, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); g.computeVertexNormals(); return g;
}

export function makeFx(scene, small, renderer) {
  const O = new THREE.Object3D(), Cc = new THREE.Color(), v1 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion();
  const mesh = (g, m, shadow) => { const o = new THREE.Mesh(g, m); o.visible = false; o.castShadow = o.receiveShadow = !!shadow; scene.add(o); return o; };

  // ---------- sparks ----------
  const DOTS = 420, sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .5, .5), new THREE.MeshBasicMaterial({ ...add, color: '#fff' }), DOTS), SP = Array.from({ length: DOTS }, () => ({ life: 0 })); sparks.frustumCulled = false; scene.add(sparks); let sp = 0;
  function burst(x, y, n, color, speed = 5, o = {}) {
    for (let i = 0; i < n; i++) { const s = SP[sp = (sp + 1) % DOTS], a = (o.dir ?? 0) + (Math.random() - .5) * (o.spread ?? 6.28), k = speed * rnd(.25, 1.25); Object.assign(s, { x, y, z: rnd(-.125, .125), vx: Math.cos(a) * k, vy: Math.sin(a) * k + 1.4, vz: rnd(-.3, .7) * k * .5, size: (o.size ?? .02) * rnd(.5, 1.5), g: o.g ?? 13 }); s.life = s.max = .22 + Math.random() * (o.long ?? .45); sparks.setColorAt(sp, Cc.set(color).multiplyScalar(2.4)); }
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  }
  // ---------- dust and glow ----------
  const PUFFS = 150, puffs = Array.from({ length: PUFFS }, () => ({ life: 0 })), puffG = new THREE.InstancedBufferGeometry(), pufP = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4), pufC = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); let pf = 0;
  { const q = new THREE.PlaneGeometry(1, 1); puffG.index = q.index; puffG.setAttribute('position', q.attributes.position); puffG.setAttribute('uv', q.attributes.uv); puffG.setAttribute('iP', pufP); puffG.setAttribute('iC', pufC); }
  // premultiplied, so dust and glow share one call: alpha 0 adds light, alpha 1 covers
  const puffM = new THREE.Mesh(puffG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 iP,iC;varying vec2 v;varying vec4 c;void main(){v=uv*2.-1.;c=iC;gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(position.xy*iP.w,0.,0.));}', fragmentShader: 'varying vec2 v;varying vec4 c;void main(){float r=dot(v,v);float k=max(0.,1.-r);k*=k;float a=abs(c.a);gl_FragColor=vec4(c.rgb*k*a,c.a>0.?k*a:0.);}' })); puffM.frustumCulled = false; puffM.renderOrder = 5; scene.add(puffM);
  function puff(x, y, color, size, life, vx = 0, vy = .5, glow = false, z = .1) { const p = puffs[pf = (pf + 1) % PUFFS]; Cc.set(color); Object.assign(p, { life, max: life, size, vx, vy, glow, x, y, z, r: Cc.r, g: Cc.g, b: Cc.b }); }
  const dust = (x, n, wide, size = 1, up = .6, color = DUST) => { for (let i = 0; i < n; i++) { const k = rnd(-1, 1); if (floorAt(x + k * wide, 0)) puff(x + k * wide, rnd(.08, .4), color, rnd(.8, 1.5) * size, rnd(.5, 1.1), k * wide * 1.4, rnd(.2, 1) * up, false, rnd(-.6, .9)); } };
  // ---------- rings and flash ----------
  const rings = Array.from({ length: 6 }, () => ({ m: mesh(new THREE.RingGeometry(.82, 1, 48), new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide })), life: 0 })); let rg = 0;
  function ring(x, y, color, size, life, flat) {
    if (flat && !floorAt(x, 0)) return; const r = rings[rg = (rg + 1) % rings.length]; Object.assign(r, { life, max: life, size }); r.m.visible = true; r.m.material.color.set(color); r.m.position.set(x, y, flat ? 0 : .3); r.m.rotation.x = flat ? -Math.PI / 2 : 0; }
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, '#fff'); G.addColorStop(.35, 'rgba(255,255,255,.65)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, ...add })); let glowK = 0; scene.add(glow);
  function flash(x, y, color, k) { glow.material.color.set(color); glow.position.set(x, y, 1); glowK = k; }

  // ---------- the star that bursts open where a blow lands ----------
  const stars = Array.from({ length: 6 }, () => { const m = mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uSeed: { value: 0 }, uC: { value: new THREE.Color() }, uN: { value: 9 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float uT, uSeed, uN; uniform vec3 uC; float h(float n){ return fract(sin(n * 91.7 + uSeed * 13.1) * 4375.85); }
void main(){ float r = length(v) + 1e-4, a = atan(v.y, v.x + 1e-5) / 6.2832 + .5, g = 1. - (1. - uT) * (1. - uT) * (1. - uT), q = a * uN, id = mod(floor(q), uN), f = abs(fract(q) - .5) * 2., ahead = .5 - .5 * cos((a) * 6.2832);
  float reach = (.42 + .58 * h(id)) * (.62 + .38 * ahead) * (.40 + .60 * g), edge = mix(reach, reach * .30, pow(clamp(f, 0., 1.), .62)), star = 1. - smoothstep(edge * .86, edge, r), hole = smoothstep(uT * uT * .95 - .12, uT * uT * .95 + .04, r / max(reach, .05));
  float k = star * hole * (1. - uT * uT); if (k < .004) discard; vec3 c = mix(uC * 1.25, vec3(1.35), smoothstep(edge * .78, edge * .30, r) * (1. - .55 * uT)); gl_FragColor = vec4(min(c, vec3(2.)) * k, k * .8); }` })); m.renderOrder = 7; return { m, life: 0, max: 1 }; }); let st = 0;
  /** dir: which way the blow goes, so the long spikes fly that way. */
  function smack(x, y, color, size, life = .2, dir = 0) { const s = stars[st = (st + 1) % stars.length], u = s.m.material.uniforms; s.life = s.max = life; s.m.visible = true; s.m.position.set(x, y, .75); s.m.scale.setScalar(size); s.m.rotation.z = dir; u.uC.value.set(color); u.uSeed.value = Math.random() * 7; u.uN.value = size > 1.3 ? 13 : 9; u.uT.value = 0; }

  // ---------- rubble: chips of stone that bounce and come to rest ----------
  const EACH = 44, white = rockMaterial({ ...EARTH, a: 0xffffff }, 'A'), rub = ['rub0', 'rub1', 'rub2'].map(n => { const m = new THREE.InstancedMesh(ASSETS.geos[n], white, EACH); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; }), chips = Array.from({ length: EACH * 3 }, () => ({ life: 0, q: new THREE.Quaternion(), w: new THREE.Vector3() })); let ch = 0;
  function rubble(x, y, n, speed = 4, o = {}) {
    const cols = o.stone ? STONE[o.stone] : [EARTH.a, EARTH.b, 0xa8937b];
    for (let i = 0; i < n; i++) {
      const c = chips[ch = (ch + 1) % chips.length], a = o.dir === undefined ? rnd(.15, 2.99) : o.dir + rnd(-1, 1) * (o.spread ?? .9), k = speed * rnd(.35, 1.1);
      Object.assign(c, { x: x + rnd(-1, 1) * (o.wide ?? .15), y: y + rnd(-.15, .15), z: o.z === undefined ? rnd(-.35, .45) : o.z + rnd(-1, 1) * (o.deep ?? .5), vx: Math.cos(a) * k, vy: Math.abs(Math.sin(a)) * k + 1, vz: rnd(-.5, .6) * k, size: (o.size ?? 1) * rnd(.35, 1.15), life: rnd(1, 1.9) * (o.long ?? 1) }); c.q.random(); c.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); rub[ch % 3].setColorAt(ch / 3 | 0, Cc.set(cols[i % cols.length]));
    }
    rub.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }

  // ---------- the powers ----------
  const G = ASSETS.geos, matA = rockMaterial(EARTH, 'A'), matB = rockMaterial(EARTH, 'B');
  const rocks = Array.from({ length: 4 }, () => mesh(G.boulder, matA, true));
  const spikes = Array.from({ length: 18 }, (_, i) => { const m = mesh(G.spike, i % 3 === 1 ? matB : matA, true); for (const [x, z, h, t] of [[.24, .1, .5, -.3], [-.22, .16, .42, .32]]) { const s = new THREE.Mesh(G.spike, matB); s.position.set(x, 0, z); s.scale.set(.6, h, .6); s.rotation.set(.12, i, t); s.castShadow = s.receiveShadow = true; m.add(s); } m.rotation.y = i * 2.1; return m; });
  const A = ABILITIES.mountain, stoneM = rockMaterial({ ...EARTH, a: 0xffffff }, 'A'); stoneM.vertexColors = true; const mountG = mountain(A.h, 1.9), hills = Array.from({ length: 2 }, () => mesh(mountG, stoneM, true));
  // the red circle: a rim, and a fill that grows until it is full
  const red = o => new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o });
  const circle = () => { const g = new THREE.Group(), rim = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56).rotateX(-Math.PI / 2), red()), fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), red()); g.add(rim, fill); g.position.y = .02; g.visible = false; scene.add(g); return { g, rim, fill }; }, circles = [circle(), circle()];

  const flow = makeFlow(scene, small), water = makeWater(scene, flow, circle, renderer, small), fire = makeFire(scene, flow, circle, renderer, small), air = makeAir(scene, flow, circle, EARTH, renderer, small), ice = makeIce(scene, flow), smoke = makeSmoke(scene, flow, circle, renderer, small), nature = makeNature(scene, flow, circle, renderer, small), magma = makeMagma(scene, flow, circle, fire, (...a) => puff(...a), small), sand = makeSand(scene, flow, circle, small), kit = { puff, burst, ring, flash, dust, rubble }, lightning = makeLightning(scene, flow, circle, kit, small), metal = makeMetal(scene, flow, circle, kit, small), robot = makeRobot(scene, flow, circle, kit, small), shadow = makeShadow(scene, flow, circle, kit, renderer, small, lightning), magnet = makePolar(scene, flow, circle, kit, small), poison = makeVenom(scene, flow, circle, kit, renderer, small), mirror = makeMirror(scene, flow, kit, renderer, small), snow = makeSnow(scene, small);
  { const own = magnet.ready; magnet.ready = () => { own(); metal.magnet(); }; }      // his ultimate is made of steel
  /** One picture of the powers in the world. golems: the two on screen, so that water and fire can leave from their real hands. */
  function drawPowers(w, dt, golems = [], aspect) {
    const hands = (i, out, side) => { const g = golems[i]; if (!g) return out.set(w.f[i].x + w.f[i].face * .7, w.f[i].y + 1.2, 0); if (side) return g.tip(out, 'fist', side); g.tip(out, 'fist', 'N'); g.tip(v1, 'fist', 'F'); return out.lerp(v1, .5); };
    const body = (i, at, up) => { const g = golems[i]; if (!g) { at.set(w.f[i].x, w.f[i].y + 1.25, 0); return up.set(0, 1, 0); } g.world('chest', at); g.world('head', up).sub(g.world('hips', v1)).normalize(); return at; };
    water.draw(w, dt, hands, body); magma.draw(w, dt, golems, aspect); fire.draw(w, dt, golems, hands); air.draw(w, dt, hands, body, golems); ice.draw(w, dt, golems); smoke.draw(w, dt, golems, hands, aspect); nature.draw(w, dt, golems); sand.draw(w, dt, golems, aspect); lightning.draw(w, dt, golems); metal.aspect = aspect || 1.7; metal.draw(w, dt, golems); robot.draw(w, dt, golems); if (shadow.camera) shadow.draw(w, dt, golems, shadow.camera); poison.aspect = aspect || 1.7; magnet.draw(w, dt, golems); poison.draw(w, dt, golems); if (shadow.camera) mirror.draw(w, dt, golems, shadow.camera); snow.draw(w, dt, aspect);
    rocks.forEach((m, i) => { const r = w.rocks[i]; m.visible = !!r; if (!r) return; m.position.set(r.x, r.y + (r.air || r.held ? 0 : ground(r.x)), 0); const k = r.r / .36; m.scale.setScalar(r.air && r.held ? k * Math.min(1, .3 + r.t / 9) : k); m.visible = r.y > -7; if (r.held) m.rotation.set(0, r.t * .03, Math.sin(r.t * .2) * .06); else { m.rotation.z -= r.vx * 60 * dt / r.r; if (!r.air && r.y > 0) { if (Math.random() < dt * 26) puff(r.x - Math.sign(r.vx) * .5, .15, DUST, rnd(.6, 1), .5, -r.vx * 8, .5); if (Math.random() < dt * 9) rubble(r.x - Math.sign(r.vx) * .4, .1, 1, 2.4, { size: .5 }); } } });
    const list = w.lines.flatMap(l => l.ab === 'spikes' ? l.list : []); spikes.forEach((m, i) => { const s = list[i]; m.visible = !!s && s.k > .01; if (!m.visible) return; const wide = .95 + s.n * .085, sink = s.t > 57 ? 1 - s.k : 0; m.scale.set(wide, s.h * (s.t > 57 ? 1 : s.k), wide); m.position.set(s.x, ground(s.x) - sink * s.h, (s.n % 2 - .5) * .12); m.rotation.z = -Math.sign(w.lines.find(l => l.ab === 'spikes').dir) * .06; if (sink > 0 && Math.random() < dt * 5) dust(s.x, 1, .2, .7, .3); });
    hills.forEach((m, i) => { const h = w.hills[i], c = circles[i], on = h && h.up > 0; m.visible = !!on; c.g.visible = !!h && !on; if (on) { m.position.set(h.x, h.h - A.h - .02 + ground(h.x) * .7, 0); m.rotation.y = h.x * 7; if (h.up > A.up && Math.random() < dt * 22) { dust(h.x, 1, 1.8, 1.2, .4); if (Math.random() < .5) rubble(h.x, .3, 1, 2, { wide: 1.7 }); } } else if (h) { const p = Math.min(1, h.t / (A.at - A.mark)), beat = .5 + .5 * Math.sin(h.t * (.25 + p * .5)); c.g.position.set(h.x, .02, 0); c.g.scale.set(h.r, 1, h.r); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .65 + .35 * beat; c.fill.material.opacity = .28 + .25 * p; if (Math.random() < dt * (10 + 40 * p)) puff(h.x + rnd(-1, 1) * h.r, .1, DUST, rnd(.4, .9), .6, 0, .7, false, rnd(-.8, 1)); if (Math.random() < dt * 26 * p) rubble(h.x, .1, 1, 1.5 + p * 1.5, { wide: h.r * .8, size: .55 }); } });
  }
  let loose = false;                                 // in the menus there is no floor, so nothing comes to rest
  function tick(dt) {
    flow.tick(dt);
    SP.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const g = ground(s.x, s.z) + .02; if (!loose && s.y < g && s.y > g - .32 && floorAt(s.x, s.z)) { s.y = g; s.vy *= -.4; s.vx *= .6; } v1.set(s.vx, s.vy, s.vz); const l = v1.length(), k = Math.max(0, s.life / s.max); O.position.set(s.x, s.y, s.z); O.quaternion.setFromUnitVectors(X, v1.normalize()); O.scale.set(s.size * (1 + l * .9) * k, s.size * k * 1.5, s.size * k * 1.5); } else O.scale.setScalar(0); O.updateMatrix(); sparks.setMatrixAt(i, O.matrix); }); sparks.instanceMatrix.needsUpdate = true;
    chips.forEach((c, i) => { if (c.life > 0) { c.life -= dt; c.vy -= 15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const f = .08 * c.size + ground(c.x, c.z); if (!loose && c.y < f && c.y > f - .4 && floorAt(c.x, c.z)) { c.y = f; if (c.vy < 0) c.vy *= -.35; c.vx *= .7; c.vz *= .7; c.w.multiplyScalar(.6); } const s = c.w.length(); if (s > .05) c.q.premultiply(Q.setFromAxisAngle(v1.copy(c.w).divideScalar(s), s * dt)); O.position.set(c.x, c.y, c.z); O.quaternion.copy(c.q); O.scale.setScalar(c.size * Math.min(1, c.life * 4)); } else O.scale.setScalar(0); O.updateMatrix(); rub[i % 3].setMatrixAt(i / 3 | 0, O.matrix); }); rub.forEach(m => { m.instanceMatrix.needsUpdate = true; });
    let n = 0; for (const p of puffs) if (p.life > 0) { p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max; p.x += p.vx * dt; p.y += p.vy * dt; const a = (p.glow ? .8 : .42) * (1 - k) ** 1.5; pufP.setXYZW(n, p.x, p.y, p.z, p.size * (.4 + k)); pufC.setXYZW(n, p.r, p.g, p.b, p.glow ? -a : a); n++; } puffG.instanceCount = n; puffM.visible = n > 0; if (n) pufP.needsUpdate = pufC.needsUpdate = true;
    for (const r of rings) if (r.life > 0) { r.life -= dt; const k = 1 - r.life / r.max; r.m.scale.setScalar(r.size * (1 - (1 - k) ** 3) + .01); r.m.material.opacity = .55 * (1 - k) ** 2; if (r.life <= 0) r.m.visible = false; }
    for (const q of stars) if (q.life > 0) { q.life -= dt; q.m.material.uniforms.uT.value = Math.min(1, 1 - q.life / q.max); if (q.life <= 0) q.m.visible = false; }
    glowK *= Math.exp(-14 * dt); glow.visible = glowK > .4; glow.scale.setScalar(1.6 + Math.min(9, glowK * .16)); glow.material.opacity = Math.min(.5, glowK * .03);
  }
  return { set loose(v) { loose = v; }, burst, smack, puff, dust, ring, flash, rubble, drawPowers, tick, splash: water.splash, water, blaze: flow.blaze, fan: fire.fan, sunfall: fire.sunfall, sunburst: fire.sunburst, steam: fire.steam, inferno: fire.body, air, ice, smoke, nature, magma, sand, lightning, metal, robot, shadow, magnet, poison, mirror, snow, flow, reset() { for (const L of [SP, chips, puffs, rings]) for (const q of L) q.life = Math.min(q.life, 0); rings.forEach(r => { r.m.visible = false; }); stars.forEach(q => { q.life = 0; q.m.visible = false; }); glowK = 0; tick(0); snow.reset(); water.reset(); fire.reset(); air.reset(); ice.reset(); smoke.reset(); nature.reset(); sand.reset(); magma.reset(); lightning.reset(); metal.reset(); robot.reset(); shadow.reset(); magnet.reset(); poison.reset(); mirror.reset(); flow.reset(); } };
}

/** The swoosh behind a fist while it swings: a smooth curve through the places the fist has been, white at its edge. */
export class Trail {
  constructor(scene, color) {
    this.n = 13; this.sub = 5; this.pts = []; const S = this.S = (this.n - 1) * this.sub + 1, g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < S - 1; i++) { const q = i * 3; for (const k of [0, 1]) ix.push(q + k, q + k + 1, q + k + 3, q + k + 1, q + k + 4, q + k + 3); }
    this.P = new THREE.BufferAttribute(new Float32Array(S * 9), 3); this.C = new THREE.BufferAttribute(new Float32Array(S * 9), 3); g.setAttribute('position', this.P); g.setAttribute('color', this.C); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, vertexColors: true, side: THREE.DoubleSide, fog: false })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 4; scene.add(this.m); this.c = new THREE.Color(color); this.spare = Array.from({ length: this.n + 1 }, () => [new THREE.Vector3(), new THREE.Vector3()]); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  /** key: which blow this is, so one swing never joins up with the next. k: how bright. */
  tick(on, root, tip, key, k = 1) {
    if (on && key !== this.key) { this.key = key; this.spare.push(...this.pts.splice(0)); this.k = k; }
    if (on) { const e = this.pts.length >= this.n ? this.pts.pop() : this.spare.pop(); e[0].copy(root); e[1].copy(tip); this.pts.unshift(e); } else if (this.pts.length) { this.spare.push(this.pts.pop()); if (this.pts.length > 3) this.spare.push(this.pts.pop()); }
    const L = this.pts.length; this.m.visible = L > 1; if (L < 2) return; const { a, b, c, P, C } = this, at = (i) => this.pts[Math.min(L - 1, Math.max(0, i))], N = (L - 1) * this.sub, cr = (o, w, i, u) => { const p0 = at(i - 1)[w], p1 = at(i)[w], p2 = at(i + 1)[w], p3 = at(i + 2)[w], u2 = u * u, u3 = u2 * u; for (const q of ['x', 'y', 'z']) o[q] = .5 * (2 * p1[q] + (p2[q] - p0[q]) * u + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * u2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * u3); return o; };
    for (let j = 0; j <= N; j++) {
      const i = Math.min(L - 2, Math.floor(j / this.sub)), u = j / this.sub - i, f = 1 - j / N, thin = .25 + .75 * f, q = j * 3, k = f * f * .62 * (this.k || 1); cr(a, 0, i, u); cr(b, 1, i, u); b.addScaledVector(a, -1).multiplyScalar(1.14).add(a); a.lerp(b, 1 - thin);      // it tapers away toward the start of the swing
      P.setXYZ(q, a.x, a.y, a.z); P.setXYZ(q + 1, a.x + (b.x - a.x) * .72, a.y + (b.y - a.y) * .72, a.z + (b.z - a.z) * .72); P.setXYZ(q + 2, b.x, b.y, b.z); C.setXYZ(q, 0, 0, 0); C.setXYZ(q + 1, c.r * k * .55, c.g * k * .55, c.b * k * .55); C.setXYZ(q + 2, (c.r + .35) * k * 1.3, (c.g + .35) * k * 1.3, (c.b + .35) * k * 1.3);
    }
    P.needsUpdate = C.needsUpdate = true; this.m.geometry.setDrawRange(0, N * 12);
  }
}
