// The Magnet powers: the ring of junk, the giant horseshoe magnet, the hand that holds people without touching them, and all the metal there is, packed into a ball until it bursts. The Mega Magnet is in magnet.js. Rules in polar-rules.js, numbers in data.js.
// Everything solid is made of steel (steel.js) or of the same stones as the golems. What nobody can see, the pull itself, is drawn as smooth lines: red on one side, blue on the other.
// Nothing here is built until somebody plays Magnet: see ready().
import * as THREE from 'three';
import { ABILITIES } from './data.js';
import { ASSETS, rockMaterial } from './golem.js';
import { Arcs, hash } from './arcs.js';
import { floorAt, ground } from './stage.js';
import { block, forge, steel } from './steel.js';
import { bitAt } from './polar-rules.js';

const TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u)) ** 3, back = (u, k = 1.7) => { u = clamp(u); return 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2; }, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const RED = '#ff4a5e', BLUE = '#4f9dff', WHITE = '#fff1f3', EARTH = { a: 0x8c7a68, b: 0x6f5f52, c1: 0x9a6b3c, c2: 0xd9b27c }, P = Math.PI;

// ---------- junk: every piece is painted, and says for each part how shiny it is and whether it glows ----------
function shop() {
  const F = forge(), C = [], U = [], c = new THREE.Color();
  return { put(color, sheen, g, ...at) { const n = g.index ? g.index.count : g.attributes.position.count; c.set(color); const glow = sheen < 0 ? 1 : 0, s = Math.abs(sheen); for (let i = 0; i < n; i++) { C.push(c.r, c.g, c.b); U.push(s, glow); } F.put(g, ...at); return this; },
    done() { const g = F.done(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; } };
}
const tube = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n), donut = (R, r, n = 18, m = 8) => new THREE.TorusGeometry(R, r, m, n);
const cog = (R, n, d) => { const s = new THREE.Shape(), r = R * .78, p = (k, a) => [Math.cos(a) * k, Math.sin(a) * k]; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = TAU / n; if (!i) s.moveTo(...p(r, a)); else s.lineTo(...p(r, a)); s.lineTo(...p(r, a + e * .30)); s.lineTo(...p(R, a + e * .42)); s.lineTo(...p(R, a + e * .74)); s.lineTo(...p(r, a + e * .86)); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, R * .22, 0, TAU, true); s.holes.push(h); for (let i = 0; i < 5; i++) { const q = new THREE.Path(), a = i / 5 * TAU; q.absarc(Math.cos(a) * R * .50, Math.sin(a) * R * .50, R * .13, 0, TAU, true); s.holes.push(q); } return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .018, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -d / 2); };
const plateOf = (n, r, d, turn = 0) => tube(r, d, n).rotateY(turn).rotateX(P / 2);
const wheel = (s, r = 1) => { s.put('#17181c', .28, donut(.27 * r, .105 * r)).put('#c9d2dd', 1.1, tube(.20 * r, .10 * r, 14), 0, 0, 0, P / 2).put('#5b626d', .8, tube(.07 * r, .15 * r, 8), 0, 0, 0, P / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.put('#2a2d33', .4, tube(.034 * r, .125 * r, 6), Math.cos(a) * .125 * r, Math.sin(a) * .125 * r, 0, P / 2); } return s; };
const JUNK = [
  () => { const s = shop().put('#d8dee6', 1.2, tube(.185, .46)).put('#d21f33', .35, tube(.190, .33)).put('#fff4e6', .3, tube(.192, .10), 0, .02, 0); for (const y of [.225, -.225]) s.put('#e8edf3', 1.2, donut(.18, .018, 14, 5), 0, y, 0, P / 2); return s.put('#ffd24a', .5, plateOf(5, .07, .02), 0, .02, .19).done(); },                       // a can of beans
  () => wheel(shop()).done(),                                                                                                                                                                                                                                    // a wheel
  () => shop().put('#d99a3c', 1, cog(.36, 9, .13)).put('#7d5a22', .9, tube(.11, .19, 9), 0, 0, 0, P / 2).done(),                                                                                                                                                  // a brass gear
  () => shop().put('#f6f3ee', .5, plateOf(8, .34, .035, P / 8)).put('#d5162c', .5, plateOf(8, .30, .05, P / 8)).put('#fffaf2', .4, block(.40, .09, .07, .01)).put('#9aa3ae', .9, block(.06, .5, .04, .01), 0, -.46, -.03).done(),                               // a stop sign
  () => shop().put('#b9c4d0', 1.1, block(.62, .11, .075, .02)).put('#b9c4d0', 1.1, donut(.10, .042, 12, 6), .38, 0, 0).put('#b9c4d0', 1.1, block(.17, .07, .075, .016), -.38, .085, 0, 0, 0, -.35).put('#b9c4d0', 1.1, block(.17, .07, .075, .016), -.38, -.085, 0, 0, 0, .35).done(),      // a wrench
  () => shop().put('#2b2f37', .8, tube(.27, .085, 18), 0, 0, 0, P / 2).put('#4b525e', 1, tube(.225, .03, 18), 0, 0, .035, P / 2).put('#2b2f37', .8, donut(.262, .022, 20, 6), 0, 0, .045).put('#8a3a22', .35, block(.40, .075, .05, .02), .44, 0, .02).done(),   // a frying pan
  () => shop().put('#9fb0c4', 1.15, (() => { const s = new THREE.Shape(times(6, i => new THREE.Vector2(Math.cos(i / 6 * TAU) * .25, Math.sin(i / 6 * TAU) * .25))), h = new THREE.Path(); h.absarc(0, 0, .12, 0, TAU, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .17, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -.085); })()).done(),      // a nut as big as a head
  // and what only the big ball is made of: a car door, a sheet of tin, a steel beam, a hood
  () => shop().put('#33507a', .8, block(.98, .56, .09, .03), 0, -.12, 0).put('#33507a', .8, block(.10, .36, .07, .02), -.40, .28, 0).put('#33507a', .8, block(.86, .08, .07, .02), .02, .44, 0).put('#33507a', .8, block(.08, .36, .07, .02), .41, .28, 0).put('#0d1c2c', 1.5, block(.74, .30, .03, .01), .02, .28, 0).put('#e2e7ee', 1.1, block(.17, .05, .05, .015), -.32, .03, .06).put('#1f3354', .6, block(.80, .06, .02, .01), .02, -.20, .05).done(),
  () => { const s = shop().put('#7f8b98', .95, block(1.06, .84, .03, .01)); for (let i = 0; i < 6; i++) s.put('#99a6b4', 1.05, tube(.042, .84, 7), -.44 + i * .176, 0, .02); return s.put('#8a4a28', .4, block(.30, .20, .10, .03), .34, -.32, .005).put('#8a4a28', .4, block(.16, .26, .10, .03), -.42, .28, .005).done(); },
  () => shop().put('#7f8a97', .95, block(1.30, .055, .26, .015), 0, .125, 0).put('#7f8a97', .95, block(1.30, .055, .26, .015), 0, -.125, 0).put('#6a7480', .9, block(1.30, .22, .05, .01)).done(),
  () => shop().put('#c22033', .75, block(1.02, .80, .06, .025)).put('#fff4e6', .6, block(.13, .80, .07, .02), -.16, 0, .004).put('#fff4e6', .6, block(.13, .80, .07, .02), .10, 0, .004).put('#1a1b1f', .4, block(.30, .10, .08, .02), .30, .24, .006).done(),
];
const wheels = (s, xs, y, z, r) => { for (const x of xs) for (const q of [z, -z]) s.put('#15161a', .28, donut(.27 * r, .105 * r, 16, 7), x, y, q).put('#cfd6df', 1.1, tube(.19 * r, .12 * r, 12), x, y, q, P / 2); return s; };
const THINGS = [
  // a fridge
  () => { const s = shop().put('#f1efe9', .55, block(1.02, 2.05, .92, .07)).put('#2a2d33', .4, block(1.03, .03, .93, .01), 0, .42, .0).put('#d5dae0', .9, block(.07, .52, .07, .02), .36, .74, .50).put('#d5dae0', .9, block(.07, .80, .07, .02), .36, -.10, .50); for (const [x, y, c] of [[-.24, .78, '#ff3b52'], [-.05, .66, '#3f86ff'], [-.20, .10, '#ffc93a']]) s.put(c, .5, block(.12, .12, .03, .01), x, y, .475, 0, 0, x * 2); return s.put('#fffdf0', .3, block(.26, .32, .02, .005), .02, .02, .47, 0, 0, .08).put('#3a3e46', .5, block(.9, .08, .8, .02), 0, -1.04, 0).done(); },
  // a car
  () => wheels(shop().put('#19a3a0', .8, block(2.75, .50, 1.22, .11), 0, .02, 0).put('#19a3a0', .8, block(1.42, .46, 1.06, .13), -.12, .43, 0).put('#0d1c2c', 1.5, block(1.20, .30, 1.10, .05), -.12, .43, 0).put('#0d1c2c', 1.5, block(1.46, .28, .86, .05), -.12, .42, 0).put('#e2e7ee', 1.1, block(.16, .16, 1.26, .04), 1.36, -.12, 0).put('#e2e7ee', 1.1, block(.16, .16, 1.26, .04), -1.36, -.12, 0).put('#fff2c0', -1, block(.05, .15, .24, .02), 1.38, .09, .42).put('#fff2c0', -1, block(.05, .15, .24, .02), 1.38, .09, -.42).put('#ff2b2b', -1, block(.05, .13, .22, .02), -1.38, .09, .44).put('#ff2b2b', -1, block(.05, .13, .22, .02), -1.38, .09, -.44), [.86, -.86], -.24, .56, 1.12).done(),
  // and a whole bus
  () => { const s = shop().put('#f5b21a', .6, block(4.5, 1.45, 1.42, .12), 0, .22, 0).put('#1a1b1f', .4, block(4.54, .10, 1.46, .02), 0, .06, 0).put('#1a1b1f', .4, block(4.54, .06, 1.46, .02), 0, -.16, 0).put('#f7f4ea', .5, block(4.2, .12, 1.2, .05), 0, .98, 0).put('#0d1c2c', 1.5, block(.10, .60, 1.16, .03), 2.24, .48, 0); for (let i = 0; i < 6; i++) s.put('#0d1c2c', 1.5, block(.52, .46, 1.46, .04), -1.80 + i * .68, .50, 0); for (const z of [.48, -.48]) s.put('#fff2c0', -1, block(.05, .18, .22, .02), 2.26, -.18, z).put('#ff2b2b', -1, block(.05, .18, .20, .02), -2.26, -.18, z).put('#ff7a1a', -1, block(.05, .10, .16, .02), 2.26, .86, z); return wheels(s, [1.45, -1.45], -.46, .64, 1.4).done(); },
];

/** Many pieces of one kind in one go. Written anew for every picture: begin(), put(), done(). */
class Heap {
  constructor(scene, g, m, n, shadow) { this.m = new THREE.InstancedMesh(g, m, n); this.max = n; this.n = 0; this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.receiveShadow = true; this.m.visible = false; scene.add(this.m); }
  put(M) { if (this.n < this.max) this.m.setMatrixAt(this.n++, M); }
  done() { this.m.visible = this.n > 0; this.m.count = this.n; if (this.n) this.m.instanceMatrix.needsUpdate = true; this.n = 0; }
}

export function makePolar(scene, flow, circle, kit, small) {
  const { puff, burst, ring, flash, dust, rubble } = kit, A = V(), B = V(), C = V(), H = V(), N1 = V(), F1 = V(), D = V(), axis = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), S = V(), Z1 = V(0, 0, 1);
  let K = null, clock = 0, dtN = 0; const waves = [], loose = times(small ? 110 : 200, () => ({ life: 0, p: V(), v: V(), q: new THREE.Quaternion(), w: V() })); let li = 0; const rings = [0, 0];
  const live = times(2, () => ({ k: 0, turn: 0, flip: 0, p: V(), a: 0, held: 0, born: false }));

  function ready() {
    if (K) return; const paint = steel('junk', { color: '#ffffff', vertexColors: true, scale: 1.2, grain: .7, roughness: .5, metalness: .55, frag: 'sheen*=vT.x;hot=base*vT.y*1.7;' }), stone = rockMaterial(EARTH, 'A');
    const heaps = JUNK.map(f => new Heap(scene, f(), paint, small ? 22 : 40, !small)), rocks = ['boulder', 'rub0', 'rub1', 'rub2'].map((n, i) => new Heap(scene, ASSETS.geos[n], stone, small ? 20 : 34, true));
    const flip = [{ value: 0 }, { value: 0 }], shoe = (() => { const s = new THREE.Shape(), R = .56, r = .245, L = .52; s.moveTo(L, R); s.lineTo(0, R); s.absarc(0, 0, R, P / 2, P * 1.5, false); s.lineTo(L, -R); s.lineTo(L, -r); s.lineTo(0, -r); s.absarc(0, 0, r, P * 1.5, P / 2, true); s.lineTo(L, r); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .23, bevelEnabled: true, bevelThickness: .05, bevelSize: .045, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -.115); })();
    const shoes = flip.map((u, i) => { const m = new THREE.Mesh(shoe, steel('shoe' + i, { color: '#ffffff', shine: .85, grain: .6, uniforms: { uF: u }, frag: 'float tipp=smoothstep(.275,.295,vO.x);vec3 pc=mix(vec3(.80,.018,.045),vec3(.02,.13,.80),uF);base=mix(pc,vec3(.74,.78,.84),tipp)*(.86+.3*gs.x);sheen*=mix(.55,1.1,tipp);hot=pc*.24*(1.-tipp)+mix(vec3(1.5,.10,.22),vec3(.12,.50,1.7),uF)*smoothstep(.42,.60,vO.x)*.55;' })); m.castShadow = true; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    const north = new Arcs(scene, small ? 1000 : 2400, { order: 5.6, body: .8, colors: [[2.3, .62, .66], [1.7, .02, .10], [1.6, .04, .13], [.95, .01, .07]] }), south = new Arcs(scene, small ? 1000 : 2400, { order: 5.6, body: .8, colors: [[.50, 1.15, 2.6], [.02, .20, 1.9], [.02, .26, 1.8], [.01, .10, 1.0]] });
    // the middle of the ball: crushed steel, and in its cracks the magnet: red on one side of him, blue on the other
    const heat = { value: 0 }, core = (() => { const g = new THREE.IcosahedronGeometry(1, small ? 3 : 4), p = g.attributes.position, r = v => Math.round(v * 50); for (let i = 0; i < p.count; i++) { A.fromBufferAttribute(p, i); const s = r(A.x) * 1.7 + r(A.y) * 3.1 + r(A.z) * 7.7; A.multiplyScalar(.92 + .13 * hash(s) + .05 * Math.sin(A.x * 9 + A.y * 7) * Math.cos(A.z * 8 - A.y * 5)); p.setXYZ(i, A.x, A.y, A.z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, steel('implode', { color: '#4c535e', shine: .8, scale: .8, uniforms: { uHeat: heat }, frag: 'float cr=pow(clamp(1.-abs(gs.y-.5)*5.5,0.,1.),2.);vec3 pc=mix(vec3(.05,.34,2.1),vec3(2.1,.08,.20),smoothstep(-.16,.16,vO.x+(gs.z-.5)*.5));hot=mix(pc,vec3(2.6,2.2,2.3),clamp(uHeat-1.,0.,1.)*.7)*(cr*1.5+.05*uHeat)*uHeat;' })); m.material.flatShading = true; m.visible = false; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; })();
    const things = THINGS.map(f => { const m = new THREE.Mesh(f(), paint); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
    // where each piece comes from, where in the ball it ends up, and when. Those in front of him come last, so that you can see who is in there
    const N = small ? 60 : 112, bits = times(N, i => { const h = s => hash(i * 1.71 + s * 9.7), y = 1 - 2 * (i + .5) / N, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), dir = V(Math.cos(a) * r, y, Math.sin(a) * r), front = dir.z > .35, floor = h(3) < .34, side = h(4) < .5 ? -1 : 1, sheet = i % 5 < 4; return { dir, slot: new THREE.Quaternion().setFromUnitVectors(Z1, dir).multiply(new THREE.Quaternion().setFromAxisAngle(Z1, h(1) * TAU)), kind: sheet ? 7 + Math.floor(h(2) * 4) : Math.floor(h(2) * 7), size: sheet ? (small ? 1.12 : .86) + .30 * h(5) : .9 + .45 * h(5), at: front ? 24 + 14 * h(6) : 1 + 27 * h(6), fly: 23 + 9 * h(7), floor, from: floor ? V(side * mix(1.6, 6, h(8)), -.35, (h(9) < .5 ? -1 : 1) * mix(.9, 2.1, h(10))) : V(side * mix(8.5, 13, h(8)), mix(.3, 6.5, h(9) ** 1.4), h(10) < .5 ? mix(-7, -1.4, h(11)) : mix(1.3, 2.6, h(11))), swirl: (h(12) - .5) * 2.4, w: V(h(13) * 9 - 4.5, h(14) * 9 - 4.5, h(15) * 9 - 4.5), p: V(), q: new THREE.Quaternion(), on: false }; });
    const own = times(16, i => { const h = s => hash(i * 2.3 + s * 6.1 + 60), y = 1.5 * h(1) - .75, a = h(2) * TAU, r = Math.sqrt(1 - y * y), dir = V(Math.cos(a) * r, y, Math.sin(a) * r); return { dir, slot: new THREE.Quaternion().setFromUnitVectors(Z1, dir), p: V(), q: new THREE.Quaternion(), on: false }; });
    const bulk = [[.78, .30, .55, .5], [-.62, -.32, .72, -.35], [.10, .80, -.60, .12]].map(([x, y, z, r], i) => { const dir = V(x, y, z).normalize(); return { dir, slot: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(dir.y) * .8, Math.atan2(dir.x, Math.max(.2, Math.abs(dir.z))) * (dir.z < 0 ? -1 : 1), r)), p: V(), q: new THREE.Quaternion(), size: [.80, .72, .60][i], on: false, s: 1 }; });
    K = { heaps, rocks, flip, shoes, north, south, core, heat, things, bits, own, bulk, pebbles: times(10, i => ({ a: i / 10 * TAU, r: .75 + .55 * hash(i * 3 + 9), h: .1 + 1.9 * hash(i * 7 + 2), s: 1 + 1.1 * hash(i * 5 + 1) })), was: [null, null], done: [0, 0], spin: 0, tick: 0 };
  }

  // ---------- small things everything uses ----------
  const place = (kind, p, q, s) => { M.compose(p, q, S.setScalar(s)); (kind < 0 ? K.rocks[-kind - 1] : K.heaps[kind]).put(M); };
  const turned = (w, dt, q) => { const l = w.length(); if (l > .01) q.premultiply(Q2.setFromAxisAngle(axis.copy(w).divideScalar(l), l * dt)); return q; };
  /** A piece nothing holds any more. kind: 0 and up is junk, below 0 stones. */
  function toss(kind, p, v, size, life = rnd(.9, 1.7), q = null) { const o = loose[li = (li + 1) % loose.length]; o.kind = kind; o.p.copy(p); o.v.copy(v); o.size = size; o.life = life; if (q) o.q.copy(q); else o.q.random(); o.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); }
  const sparks = (x, y, n, speed = 6, o = {}) => { const k = Math.ceil(n * (small ? .55 : 1) / 3); burst(x, y, k, RED, speed, { long: .4, size: .018, g: 9, ...o }); burst(x, y, k, BLUE, speed, { long: .4, size: .018, g: 9, ...o }); burst(x, y, k, WHITE, speed * .8, { long: .3, size: .014, g: 9, ...o }); };
  const pts = []; for (let i = 0; i < 40; i++) pts.push(V());
  /** A line of the pull: at(u, out) says where it runs. w: how thick, k: how bright, run: how far the light has run along it. A part of it can be red and the rest blue. */
  function line(at, w, k, run, half = 0, n = small ? 16 : 26) {
    if (k < .02) return; k *= 1.55; for (let i = 0; i < n; i++) at(i / (n - 1), pts[i]); const L = pts.slice(0, n), g = u => k * Math.min(1, u * 9, (1 - u) * 9) * (.26 + .74 * (.5 + .5 * Math.sin((u * 2.4 - run) * TAU)) ** 3), one = (set, a, b) => { const l = L.slice(a, b), f = u => g((a + u * (b - a - 1)) / (n - 1)); set.strip(l, w * 7, u => f(u) * .85, 1); set.strip(l, w, f); };
    if (half === 0) { const m = Math.ceil(n / 2); one(K.north, 0, m + 1); one(K.south, m, n); } else one(half > 0 ? K.north : K.south, 0, n);
  }
  const bez = (a, b, c) => (u, o) => { const v = 1 - u; o.set(a.x * v * v + 2 * c.x * u * v + b.x * u * u, a.y * v * v + 2 * c.y * u * v + b.y * u * u, a.z * v * v + 2 * c.z * u * v + b.z * u * u); };
  /** Rings of force. in: they draw together instead of flying off. arc: how much of a circle (radians to each side), dir: which way it faces. */
  const wave = (x, y, o = {}) => waves.push({ x, y, t: -(o.wait || 0), life: o.life || .32, r: o.r || 3, dir: o.dir ?? 0, arc: o.arc ?? P, in: !!o.in, red: o.red ?? 1, w: o.w || .05, flat: o.flat || 0, k: o.k || 1, z: o.z || 0 });
  function drawWaves(dt) {
    for (let j = waves.length; j--;) { const q = waves[j]; q.t += dt; if (q.t >= q.life) { waves.splice(j, 1); continue; } if (q.t < 0) continue; const u = q.t / q.life, r = q.r * (q.in ? (1 - u) ** 1.4 + .06 : out3(u)), k = q.k * (q.in ? Math.sin(P * Math.min(1, u * 1.1 + .05)) : (1 - u) ** 1.3), n = Math.min(40, Math.round((small ? 24 : 40) * Math.max(.45, Math.min(1, q.arc / P)))); if (k < .02) continue;
      for (let i = 0; i < n; i++) { const a = q.dir + (i / (n - 1) * 2 - 1) * q.arc; if (q.flat) pts[i].set(q.x + Math.cos(a) * r, q.y, Math.sin(a) * r * .7 + q.z); else pts[i].set(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, q.z + .2); }
      const L = pts.slice(0, n), set = q.red ? K.north : K.south, f = q.arc < 3 ? v => k * Math.sin(P * v) ** .7 : k; set.strip(L, q.w * 7, typeof f === 'function' ? v => f(v) * .8 : f * .8, 1); set.strip(L, q.w * (1 - .5 * u), f); }
  }

  // ---------- the ring of junk ----------
  function drawRings(w, dt, golems, sub) {
    for (const q of w.halos) {
      const X = ABILITIES.scrapring, f = w.f[q.by], g = golems[q.by], gx = g ? g.root.position.x : f.x, gy = g ? g.root.position.y : f.y, t = q.t - 1 + sub, a0 = q.a - X.spin * (1 - sub), gone = q.out ? clamp(q.out / 20) : 0, was = rings[q.by]; if (!q.out) rings[q.by] = 1;
      if (!q.out) for (const s of [0, 1]) { const r = X.r * (.98 + .05 * s), k = ease(t / 14) * .60; line((u, o) => { const a = a0 * .6 + s * 2.2 + u * TAU * .82; o.set(gx + Math.cos(a) * r, gy + 1.05 + (s ? .16 : -.16) + .10 * Math.sin(a * 2 + t * .05), Math.sin(a) * r * .62); }, .013, k, clock * 1.3 + s * .5, s ? 1 : -1); }
      q.list.forEach((on, n) => {
        if (!on) return; const a = a0 + n / X.n * TAU, h = s => hash(n * 7.3 + s * 3.1), in1 = clamp((t - n * 1.2) / 15), e = ease(in1); A.set(gx + X.r * Math.cos(a), gy + 1.05 + .18 * Math.sin(t * .05 + n * 2), X.r * .62 * Math.sin(a)); if (e < 1) { B.set(gx + (h(1) * 2 - 1) * 3.4, .1, (h(2) - .5) * 3); B.y += Math.sin(in1 * P) * 1.1; A.lerpVectors(B, A, e); }
        E.set(t * (.05 + .05 * h(3)) + n, t * (.07 + .05 * h(4)), n * 1.3 + t * .03); Q.setFromEuler(E); if (q.out) { if (was) toss(n, A, D.set(-Math.sin(a) * 3, 2 + h(5) * 2, Math.cos(a) * 2), 1, 1.1, Q); return; }
        place(n, A, Q, .92 * back(in1)); const m = small ? 7 : 10, L = pts.slice(0, m); for (let i = 0; i < m; i++) { const b = a - .10 - i / (m - 1) * .62; L[i].set(gx + X.r * Math.cos(b), A.y, X.r * .62 * Math.sin(b)); } if (e > .9) (n % 2 ? K.south : K.north).strip(L, u => .10 * (1 - u), u => .55 * (1 - u) ** 1.5, 1);
      }); if (q.out) rings[q.by] = 0; else if (Math.random() < dt * 5) { const n = Math.floor(rnd(0, X.n)), a = a0 + n / X.n * TAU; if (q.list[n]) sparks(gx + X.r * Math.cos(a), gy + 1.05, 3, 2); }
      flow.light(gx, gy + 1.1, 1.2, Math.sin(clock * 5) > 0 ? RED : BLUE, .35 * (1 - gone));
    }
    for (const j of w.junk) { const x = j.x - j.vx * (1 - sub), y = j.y - j.vy * (1 - sub), t = j.t + sub; A.set(x, y, j.z); E.set(t * .31, t * .23, t * .42); Q.setFromEuler(E); place(j.k, A, Q, j.last ? 1.25 : 1); const d = Math.sign(j.vx) || 1, m = 8, L = pts.slice(0, m), l = Math.min(1.9, t * .3); for (let i = 0; i < m; i++) L[i].set(x - j.vx * 60 * i / (m - 1) * l * .09, y - j.vy * 60 * i / (m - 1) * l * .09, j.z); const set = j.k % 2 ? K.south : K.north; set.strip(L, u => (j.last ? .30 : .20) * (1 - u * .8), u => .85 * (1 - u) ** 1.4, 1); set.strip(L, u => .035 * (1 - u), u => .9 * (1 - u)); puff(x, y, j.k % 2 ? BLUE : RED, .7, .06, 0, 0, true, j.z); }
  }

  // ---------- the magnet ----------
  function drawShoes(w, dt, golems, sub) {
    w.f.forEach((f, i) => {
      const m = K.shoes[i], s = live[i], g = golems[i], X = ABILITIES.polarpull, pulls = f.state === 'ability' && f.ab === 'polarpull', pushes = f.state === 'ability' && f.ab === 'polarpush', hover = !pulls && !pushes && f.flip > 0 && f.state !== 'ko' && !f.gone, on = pulls || pushes || hover, t = f.t - 1 + sub; const want = pulls ? back(clamp((t - 2) / 8)) : pushes ? t < 20 ? 1 : 0 : hover ? .55 * clamp(f.flip / 7) : 0;
      s.k += (want - s.k) * (1 - Math.exp(-(want > s.k ? 26 : 16) * dt)); s.flip += ((pushes ? 1 : 0) - s.flip) * (1 - Math.exp(-(pushes ? 24 : 7) * dt)); m.visible = s.k > .02 && !!g && g.root.visible; if (!m.visible) { s.born = false; return; } K.flip[i].value = clamp(s.flip);
      if (pulls || pushes) { g.tip(H, 'fist', 'N'); g.world('chest', C); const at = pulls ? (f.air ? X.air.at : X.at) : 8; let a = f.face > 0 ? 0 : P; if (pulls && t < at) { const u = ease((t - 2) / (at - 3)); a += f.face * (1 - u) * 2.5; } A.set(H.x + Math.cos(a) * .62, H.y + Math.sin(a) * .62 + .04, Math.max(H.z, .1) + .12); const kick = pushes ? Math.max(0, 1 - Math.abs(t - at) / 7) * .5 : pulls && t > at ? -.10 * Math.sin(clamp((t - at) / 9) * P) : 0; A.x += f.face * kick; s.a = a; s.held = 1; if (!s.born) s.p.copy(A); s.p.lerp(A, 1 - Math.exp(-40 * dt)); }
      else { A.set(g.root.position.x - f.face * .62, g.root.position.y + 2.38 + .06 * Math.sin(clock * 3), -.15); if (!s.born) s.p.copy(A); s.p.lerp(A, 1 - Math.exp(-13 * dt)); const goal = f.face > 0 ? 0 : P; s.a += Math.atan2(Math.sin(goal - s.a), Math.cos(goal - s.a)) * (1 - Math.exp(-14 * dt)); } s.born = true;
      m.position.copy(s.p); Q.setFromAxisAngle(Z1, s.a); Q2.setFromAxisAngle(axis.set(1, 0, 0), s.flip * P * 2 + .32 + (hover ? .3 * Math.sin(clock * 2.2) : 0)); m.quaternion.copy(Q).multiply(Q2); m.scale.setScalar(s.k * 1.22);
      const dir = Math.cos(s.a) >= 0 ? 1 : -1, tipx = s.p.x + dir * .66 * s.k; if (on) { puff(tipx, s.p.y + .42 * s.k, pushes ? BLUE : RED, .8 * s.k, .06, 0, 0, true, s.p.z + .2); puff(tipx, s.p.y - .42 * s.k, pushes ? BLUE : RED, .8 * s.k, .06, 0, 0, true, s.p.z + .2); flow.light(tipx, s.p.y, s.p.z + .9, pushes ? BLUE : RED, (pulls && t > 8 ? 1.3 : pushes ? 1.5 : .35) * s.k); }
      if (hover && f.flip % 12 === 0 && w.stop <= 0) wave(tipx, s.p.y, { r: .7, dir: dir > 0 ? 0 : P, arc: .8, life: .3, red: 0, w: .018, k: .6 });
      // the lines: out of one tip, far round, and into the other
      const at = pulls ? (f.air ? X.air.at : X.at) : 8, k = pulls ? ease((t - at + 4) / 5) * (1 - ease((t - at - 22) / 9)) : pushes ? ease((t - at + 3) / 3) * (1 - ease((t - at - 5) / 12)) : 0; if (k > .02) {
        const reach = (pulls ? 6.0 : 3.9) * out3((t - at + 4) / 9), many = small ? 4 : 7; for (let n = 0; n < many; n++) { const o = n / many, L = reach * (.42 + .58 * ((n * 3 % many) / (many - 1))), h = .55 + 1.15 * o, th = (n % 3 - 1) * .75 + .12 * Math.sin(clock * 3 + n), c = Math.cos(th), sn = Math.sin(th); line((u, q) => { const e = Math.sin(P * u) ** .75, y = mix(.40, h, e) * Math.cos(P * u); q.set(tipx + dir * L * e, Math.max(.08, s.p.y + y * c), s.p.z + y * sn * .9); }, .020 + .012 * (1 - o), k * (.95 - .35 * o), (pulls ? -1 : 1) * clock * 2.6 + n * .29, pushes ? -1 : n % 3 === 2 ? 0 : 1); } }
    });
  }

  // ---------- the hand that doesn't touch ----------
  function drawMinds(w, dt, golems) {
    for (const q of w.minds) {
      const f = w.f[q.by], foe = w.f[1 - q.by], g = golems[q.by], v = golems[1 - q.by]; if (!g || !v || q.ph === 2) continue; const n = q.n, k = ease(n / 8), X = ABILITIES.mindgrab, near = Math.max(...X.squeeze.map(s => n >= s ? Math.exp(-(n - s) / 7) : 0)), sl = q.slam ? 1 : 0; g.tip(N1, 'fist', 'N'); g.tip(F1, 'fist', 'F'); C.set(v.root.position.x, v.root.position.y + 1.0, 0);
      const R = (1.18 - .30 * near) * (1 - .25 * sl), dir = f.face; // the cage around them: rings that turn, each half red and half blue
      for (let i = 0; i < (small ? 3 : 4); i++) { const tilt = i * .78 + .35 * Math.sin(clock * 1.1 + i), sp = clock * (2.2 + .4 * i) * (i % 2 ? -1 : 1), ct = Math.cos(tilt), st = Math.sin(tilt), r = R * (.92 + .10 * (i % 3)); line((u, o) => { const a = u * TAU + sp, x = Math.cos(a) * r, y = Math.sin(a) * r * .34; o.set(C.x + (x * ct - y * st) * .86, C.y + (x * st + y * ct) * 1.12, Math.sin(a) * r * .95); }, .027 + .014 * near, k * (.80 + .5 * near), clock * 1.4 + i * .3, 0, small ? 20 : 30); }
      for (let i = 0; i < (small ? 2 : 3); i++) for (const [h, s] of [[N1, 1], [F1, -1]]) { const a = i * 2.1 + clock * 1.7 * s, end = B.set(C.x + Math.cos(a) * R * .5 - dir * R * .55, C.y + Math.sin(a) * R * .85, .35 * s), c = D.set((h.x + C.x) / 2, (h.y + C.y) / 2 + .55 + .5 * Math.sin(a * 1.3), s * (.5 + .35 * Math.sin(clock * 2 + i))); line(bez(h.clone(), end.clone(), c.clone()), .030 + .010 * near, k, clock * 2.2 + i * .37, s); }
      puff(N1.x, N1.y, RED, 1.1 * k, .06, 0, 0, true, N1.z + .15); puff(F1.x, F1.y, BLUE, 1.1 * k, .06, 0, 0, true, F1.z + .15); flow.light(C.x, C.y, 1.3, Math.sin(clock * 7) > 0 ? RED : BLUE, (1.0 + 1.5 * near) * k); flow.shine(C.x, 1.6, '#c77dff', .5 * k);
      K.pebbles.forEach((p, i) => { const a = p.a + clock * (1.2 + .3 * (i % 3)), up = ease((n - i) / 18), y = mix(.06, Math.max(.3, C.y - 1.1 + p.h), up); A.set(C.x + Math.cos(a) * p.r * (1.1 - .25 * near), y, Math.sin(a) * p.r * .8); E.set(clock * 1.3 + i, clock * .9, i); place(-2 - i % 3, A, Q.setFromEuler(E), p.s); });
    }
  }

  // ---------- all the metal there is ----------
  const BALL = 1.80, X4 = ABILITIES.implosion;
  /** How big the ball is, s steps after he began to pull. He crushes it in three goes. */
  const packed = s => { let k = 0; for (const [at, d] of [[0, .36], [5, .33], [10, .31]]) k += d * out3((s - X4.crush - at) / 3.5); return mix(mix(.7, BALL, ease((s - 24) / 38)), .96, k); };
  /** The pieces fly off, away from x, y. pow: how hard, 0 = they only drop. */
  function scatter(x, y, pow) {
    const go = p => { A.set(p.p.x - x, p.p.y - y, p.p.z); const l = A.length() || 1; A.divideScalar(l); if (!pow) return B.set(A.x * rnd(1, 3), rnd(-1, 2.4), A.z * rnd(.6, 2)); B.set(A.x * rnd(9, 23), A.y * rnd(5, 11) + rnd(2, 7.5), A.z * (A.z < 0 ? rnd(2, 6) : rnd(4, 10))); if (Math.abs(B.x) < 3) B.x += (Math.random() < .5 ? -1 : 1) * rnd(3, 9); return B; };
    for (const p of [...K.bits, ...K.own]) { if (!p.on) continue; toss(p.kind, p.p, go(p), p.size, pow ? rnd(1.1, 2.1) : rnd(.9, 1.5), p.q); p.on = false; }
    K.bulk.forEach((p, i) => { if (!p.on) return; p.on = false; const o = wild.findIndex(o => o.i === i); if (o >= 0) wild.splice(o, 1); const side = i === 1 ? -1 : i ? 1 : Math.sign(p.p.x - x) || 1; wild.push({ i, p: p.p.clone(), q: p.q.clone(), s: pow ? .86 : p.s, v: pow ? V(side * rnd(6, 9), i === 2 ? 13.5 : rnd(8, 10.5), i === 2 ? -3.5 : rnd(-2.4, -.6)) : V(side * 2, 1, .4), w: V(rnd(-4, 4), rnd(-5, 5), -side * rnd(4, 8)), life: 2.2 + .2 * i }); });
  }
  function drawHoards(w, dt, golems, sub) {
    K.core.visible = false; for (const i of [0, 1]) if (!w.hoards.some(q => q.by === i && q === K.was[i])) K.was[i] = null;
    for (const q of w.hoards) {
      if (K.was[q.by] !== q) { K.was[q.by] = q; K.done[q.by] = 0; for (const p of [...K.bits, ...K.own, ...K.bulk]) { p.on = false; p.in = false; } } const mainOne = q === w.hoards[w.hoards.length - 1], g = golems[q.by], cx = q.x, cy = q.y;
      if (q.ph || q.out) { if (!K.done[q.by]) { K.done[q.by] = 1; if (mainOne) { scatter(cx, cy, q.ph); if (q.ph) boom(cx, cy); } } continue; } if (!mainOne) continue;
      const s = q.t - 1 + (w.stop > 0 ? 1 : sub), R = packed(s), late = ease((s - X4.crush + 4) / 14), buzz = .035 * late, spin = K.spin += dt * (1.1 - .7 * late); Q.setFromEuler(E.set(.10 * Math.sin(clock * 1.3), 0, -q.dir * .10 * Math.sin(clock * 1.7))).multiply(Q2.setFromAxisAngle(axis.set(0, 1, 0), spin * .22)); const BQ = Q.clone(); let clangs = 0;
      const fall = (p, k, far) => { p.on = true; if (k >= 1) { if (!p.in) { p.in = true; if (clangs++ < 2) { sparks(p.p.x, p.p.y, 5, 5); api.clack?.(3, .5); } } p.p.x += rnd(-buzz, buzz); p.p.y += rnd(-buzz, buzz); } };
      // from everywhere, and out of the floor
      for (const p of K.bits) {
        const t = s - p.at; if (t < 0) continue; const k = clamp(t / p.fly), e = k * k * (.35 + .65 * k); C.copy(p.dir).applyQuaternion(BQ).multiplyScalar(R * .93).add(B.set(cx, cy, 0)); if (C.y < .16) C.y = .16; A.copy(p.from); A.x += cx * .35; if (p.floor) A.y += 1.1 * ease(t / 9); A.lerp(C, e); const sw = Math.sin(P * Math.min(1, k * 1.04)) * (1 - k * .4); A.y += Math.abs(p.swirl) * .55 * sw; A.z += p.swirl * .35 * sw * (p.from.z < 0 ? -1 : 1);
        if (p.floor && t < 2 && Math.random() < .6) { dust(p.from.x + cx * .35, 1, .3, .8, .8); rubble(p.from.x + cx * .35, .05, 2, 4, { size: .5, wide: .3 }); } Q2.copy(BQ).multiply(p.slot); E.set(p.w.x * t * .017, p.w.y * t * .017, p.w.z * t * .017); Q.setFromEuler(E).slerp(Q2, k * k * k); p.p.copy(A); p.q.copy(Q); fall(p, k); p.size0 = p.size * clamp(t / 4) * (R < BALL && s > X4.crush ? mix(.72, 1, (R - .96) / (BALL - .96)) : 1); place(p.kind, p.p, p.q, p.size0);
        if (k > .25 && k < 1 && p.kind % 2 === 0) { const L = pts.slice(0, 6); for (let i = 0; i < 6; i++) { const b = Math.max(0, k - i * .035), f = b * b * (.35 + .65 * b); L[i].copy(p.from).setX(p.from.x + cx * .35).lerp(C, f); L[i].y += Math.abs(p.swirl) * .55 * Math.sin(P * b) * (1 - b * .4) + (p.floor ? 1.1 * (1 - f) : 0); } (p.from.x > 0 ? K.north : K.south).strip(L, u => .09 * (1 - u), u => .42 * k * (1 - u) ** 1.4, 1); }
      }
      // the ones that hurt
      for (let n = 0; n < X4.n; n++) {
        const p = K.own[n], got = q.got[n]; p.kind = n % 7; p.size = 1.35; if (got === 2) { p.on = false; continue; } const [x, y, k] = bitAt(q, n, s); if (k <= 0) continue; E.set(s * .21 + n, s * .17, n * 1.3 + s * .12); Q.setFromEuler(E); if (got || k >= 1) { A.copy(p.dir).applyQuaternion(BQ).multiplyScalar(R * .98).add(B.set(cx, cy, 0)); Q.copy(BQ).multiply(p.slot); p.p.lerp(A, 1 - Math.exp(-24 * dt)); p.q.slerp(Q, 1 - Math.exp(-18 * dt)); fall(p, 1); place(p.kind, p.p, p.q, p.size * mix(.7, 1, (R - .96) / (BALL - .96))); continue; }
        p.p.set(x, y, .12 * Math.sin(n * 2.1)); p.q.copy(Q); fall(p, 0); place(p.kind, p.p, p.q, p.size); const L = pts.slice(0, 8), m = 8; for (let i = 0; i < m; i++) { const [a, b] = bitAt(q, n, s - i * 1.3); L[i].set(a, b, p.p.z); } const set = x > cx ? K.north : K.south, bright = .35 + .65 * k; set.strip(L, u => .26 * (1 - u * .8), u => .9 * bright * (1 - u) ** 1.4, 1); set.strip(L, u => .040 * (1 - u), u => bright * (1 - u)); puff(x, y, x > cx ? RED : BLUE, .8, .06, 0, 0, true, .2);
      }
      // the fridge and the car, and a bus out of the background
      K.bulk.forEach((p, i) => {
        const n = X4.n + i, m = K.things[i]; if (wild.some(o => o.i === i)) return; const t = i < 2 ? s - X4.big.go[i] : s - 25, k = clamp(t / (i < 2 ? X4.big.fly : 37)); if (t <= 0) { m.visible = false; return; } C.copy(p.dir).applyQuaternion(BQ).multiplyScalar(R * (i === 2 ? 1.12 : 1.04)).add(B.set(cx, cy, 0)); let near; const shrink = mix(.66, 1, clamp((R - .96) / (BALL - .96)));
        if (i < 2) { const [x, y] = bitAt(q, n, Math.min(s, X4.big.go[i] + X4.big.fly)); near = ease((k - .80) / .20); A.set(x, y, .12).lerp(C, near); } else { near = k ** 3; A.set(-q.dir * 13, 7.5, -15).lerp(C, k * k * (.4 + .6 * k)); A.y += 1.6 * Math.sin(P * k); }
        E.set(i === 1 ? t * .05 : t * .09, i === 2 ? t * .03 : t * .05, (i ? 1 : -1) * t * .075); Q.setFromEuler(E).slerp(Q2.copy(BQ).multiply(p.slot), near); p.p.copy(A); p.q.copy(Q); p.s = mix(1, p.size, near) * shrink; if (!p.in && k >= 1) { api.clank?.(i); sparks(A.x, A.y, 26, 7); wave(cx, cy, { r: 2.6, life: .26, red: i % 2, w: .06 }); } fall(p, k); m.visible = true; m.position.copy(p.p); m.quaternion.copy(p.q); m.scale.setScalar(p.s);
        if (k < 1 && i < 2 && dt) { puff(A.x - Math.sign(cx - A.x) * .9, A.y, i ? RED : BLUE, 1.5, .22, 0, 0, true, 0); if (A.y < 1.4 && Math.random() < dt * 40) dust(A.x, 1, .5, .9, .5); }
      });
      // the crushed middle of it, and what glows in there
      const inside = ease((s - 48) / 14); K.heat.value = (.55 + .25 * Math.sin(clock * 9)) * inside + 1.5 * late; if (inside > .02) { K.core.visible = true; K.core.position.set(cx + rnd(-buzz, buzz), Math.max(cy, R * .74), 0); K.core.quaternion.copy(BQ); K.core.scale.setScalar(R * mix(.30, .84, inside)); } if (g && s > 60) g.root.visible = false;
      // the pull: great loops, red out of one hand and blue out of the other, and rings that close in on him
      const k = ease(s / 14) * (1 - .5 * late); if (g) { g.tip(N1, 'fist', 'N'); g.tip(F1, 'fist', 'F'); if (g.root.visible) { puff(N1.x, N1.y, RED, 1.4 * k, .06, 0, 0, true, N1.z + .15); puff(F1.x, F1.y, BLUE, 1.4 * k, .06, 0, 0, true, F1.z + .15); } }
      for (let i = 0; i < (small ? 4 : 6); i++) { const h = (1.5 + .62 * i) * mix(1, .62, late), th = i * 1.05 + clock * (.8 + late), c = Math.cos(th), z = Math.sin(th); line((v, o) => { const e = Math.sin(P * v), y = Math.cos(P * v) * (1.15 + .26 * i) * mix(1, .7, late); o.set(cx + e * h * c, Math.max(.06, cy + y), e * h * z * .85); }, .020 + .012 * late, (.62 + .5 * late) * k, -clock * (1.8 + 2 * late) + i * .31, 0); }
      K.tick += dt * (1 + 1.4 * late); if (K.tick > .13) { K.tick = 0; const red = (K.odd = !K.odd) ? 1 : 0; wave(cx, cy, { r: mix(5.4, 3, late), life: .42, in: true, red, w: .035, k: .8 }); wave(cx, .08, { r: 5.6, life: .46, in: true, flat: 1, red: 1 - red, w: .035, k: .7 }); }
      if (Math.random() < dt * 26) dust(cx + rnd(-5, 5), 1, .3, .8, .8); flow.light(cx, cy, 1.7, Math.sin(clock * 11) > 0 ? RED : BLUE, (.8 + 2.2 * late) * k); flow.shine(cx, 2.2, '#c98aff', (.35 + .5 * late) * k); if (late > .3 && Math.random() < dt * 60) sparks(cx + rnd(-R, R), cy + rnd(-R, R), 4, 6);
    }
  }
  /** It blows up. */
  function boom(x, y) {
    for (const [r, t, red] of [[3.2, .26, 1], [5.4, .42, 0], [8, .62, 1]]) { wave(x, y, { r, life: t, red, w: .08, k: 1.3 }); wave(x, .10, { r: r * 1.15, life: t * 1.1, flat: 1, red: !red, w: .08, k: 1.3 }); } sparks(x, y, 130, 17); sparks(x, y, 70, 12, { dir: P / 2, spread: 4 }); flash(x, y, WHITE, 58); kit.ring(x, y, WHITE, 3.4, .26); dust(x, 26, 2.8, 1.7, 1.5); rubble(x, .1, 26, 9, { wide: 1.4, size: 1.1, deep: 1 });
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; puff(x + Math.cos(a) * .7, y + Math.sin(a) * .7, i % 3 ? i % 2 ? RED : BLUE : WHITE, rnd(1.2, 2.2), rnd(.14, .34), Math.cos(a) * rnd(4, 9), Math.sin(a) * rnd(3, 7), true, .3); }
  }

  // ---------- pieces nothing holds any more ----------
  const wild = [];
  function drawLoose(dt) {
    for (let i = wild.length; i--;) { const o = wild[i], m = K.things[o.i]; o.life -= dt; if (o.life <= 0) { wild.splice(i, 1); m.visible = false; continue; } o.v.y -= 17 * dt; o.p.addScaledVector(o.v, dt); const y = .62 * o.s + ground(o.p.x, o.p.z); if (o.p.y < y && o.p.y > y - 1 && floorAt(o.p.x, o.p.z)) { o.p.y = y; if (o.v.y < -3) { sparks(o.p.x, y - .4, 16, 7, { dir: P / 2, spread: 2.6 }); dust(o.p.x, 6, .9, 1.1, .9); api.clank?.(o.i); } o.v.y *= -.40; o.v.x *= .72; o.v.z *= .72; o.w.multiplyScalar(.62); } turned(o.w, dt, o.q); m.visible = true; m.position.copy(o.p); m.quaternion.copy(o.q); m.scale.setScalar(o.s * clamp(o.life * 2.5)); }
    let clangs = 0; for (const o of loose) { if (o.life <= 0) continue; o.life -= dt; o.v.y -= 16 * dt; o.p.addScaledVector(o.v, dt); const y = .10 + ground(o.p.x, o.p.z); if (o.p.y < y && o.p.y > y - .7 && floorAt(o.p.x, o.p.z)) { o.p.y = y; if (o.v.y < -2.5 && o.kind >= 0 && clangs++ < 2) { sparks(o.p.x, y, 3, 3); api.clack?.(o.kind, .5); } o.v.y *= -.36; o.v.x *= .64; o.v.z *= .64; o.w.multiplyScalar(.5); } turned(o.w, dt, o.q); if (o.life > 0 && o.p.y > -8) place(o.kind, o.p, o.q, o.size * clamp(o.life * 3)); else o.life = 0; }
  }

  function draw(w, dt, golems) {
    if (!K) { if (!w.f.some(f => f.r?.abilities.includes('scrapring'))) return; ready(); } clock += dt; dtN = dt; const sub = api.sub; K.north.begin(); K.south.begin(); api.dir = 0;
    drawRings(w, dt, golems, sub); drawShoes(w, dt, golems, sub); drawMinds(w, dt, golems); drawHoards(w, dt, golems, sub); drawLoose(dt); drawWaves(dt); K.north.done(); K.south.done(); for (const h of [...K.heaps, ...K.rocks]) h.done();
  }

  const api = {
    draw, ready, wave, sparks, toss, sub: 1, clack: null, clank: null,
    /** Pieces of junk that fly off here. */
    bits(x, y, n, v = 6, dir) { ready(); for (let i = 0; i < (small ? Math.ceil(n * .6) : n); i++) { const a = dir === undefined ? rnd(.2, 2.9) : (dir > 0 ? rnd(-.4, 1.3) : rnd(1.85, 3.5)), s = v * rnd(.4, 1.1); toss(6 - (Math.random() < .5 ? 0 : 4), A.set(x, y, rnd(-.2, .3)), B.set(Math.cos(a) * s, Math.sin(a) * s + 2, rnd(-1, 2)), rnd(.35, .6), rnd(.6, 1.1)); } },
    /** What one of the pieces does when it is gone: it bounces off. */
    bounce(k, x, y, dir) { ready(); toss(k, A.set(x, y, .1), B.set(-dir * rnd(1, 3), rnd(3, 5.5), rnd(.5, 2.5)), 1, 1.1); sparks(x, y, 14, 7, { dir: dir > 0 ? 0 : P, spread: 2 }); },
    drop(x) { ready(); for (let i = 0; i < 9; i++) toss(-2 - i % 3, A.set(x + rnd(-1, 1), rnd(.6, 2.4), rnd(-.6, .7)), B.set(rnd(-1, 1), rnd(-1, 1.5), rnd(-.5, .8)), rnd(1, 2), 1); },
    /** One of the big pieces ran into them. */
    pelt(x, y, big, dir) { ready(); sparks(x, y, big ? 50 : 14, big ? 11 : 7, { dir: dir > 0 ? .3 : P - .3, spread: big ? 3 : 2 }); if (!big) return; kit.ring(x, y, WHITE, 2.0, .26); flash(x, y, '#ffe0e4', 30); api.bits(x, y, 6, 7, -dir); },
    reset() { rings.fill(0); wild.length = 0; waves.length = 0; for (const o of loose) o.life = 0; for (const s of live) { s.k = s.flip = 0; s.born = false; } if (!K) return; K.was.fill(null); for (const m of [...K.shoes, K.core, ...K.things]) m.visible = false; for (const p of [...K.bits, ...K.own, ...K.bulk]) p.on = false; K.north.begin(); K.north.done(); K.south.begin(); K.south.done(); for (const h of [...K.heaps, ...K.rocks]) { h.n = 0; h.done(); } },
  };
  return api;
}
