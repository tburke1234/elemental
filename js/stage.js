// The platform the fight stands on: its top is cut out of the arena floor, and this file adds the sides, the drop around it,
// the far wall, and the crater an Earthquake leaves in it.
import * as THREE from 'three';
import { RULES, STAGE } from './data.js';
import { ASSETS, rockMaterial } from './golem.js';

const E = RULES.edge + .14, { front: F, back: B, bank: BANK } = STAGE, V3 = THREE.Vector3;
const RZ = .66;                                      // the crater is an oval, so that it stays inside the front and back of the stage
const dent = { value: new THREE.Vector4(0, 0, 0, 0) };     // x, how far it reaches to each side, how deep: shared by everything the crater cuts into
const ragged = a => 1 + .05 * Math.sin(a * 5 + 1) + .035 * Math.sin(a * 11 + 2);
const rimX = z => .07 * Math.sin(z * 4.1) + .05 * Math.sin(z * 9.7), rimZ = x => .06 * Math.sin(x * 3.3) + .05 * Math.sin(x * 8.1);
const CUT = `varying vec3 vW; uniform vec4 uDent;
bool split(vec3 p){if(uDent.y<.02)return false;vec2 q=vec2(p.x-uDent.x,p.z/${RZ});float a=atan(q.y,q.x);return length(q)<uDent.y*(1.+.05*sin(a*5.+1.)+.035*sin(a*11.+2.));}
bool onTop(vec3 p,float r){return abs(p.x)<${E.toFixed(3)}+r*(.07*sin(p.z*4.1)+.05*sin(p.z*9.7))&&p.z<${F.toFixed(3)}+r*(.06*sin(p.x*3.3)+.05*sin(p.x*8.1))&&p.z>-${B.toFixed(3)};}`;
/** Cuts a material to the stage. how: 'floor' = the stage's top and the ground beyond the gap, 'top' = the stage only, 'far' = only what stands beyond the gap. */
export function cut(m, how, rough = 0) {
  const test = { floor: `if(vW.z>-${BANK.toFixed(2)}&&(!onTop(vW,${rough.toFixed(1)})||split(vW)))discard;`, top: `if(!onTop(vW,${rough.toFixed(1)})||split(vW))discard;`, far: `if(vW.z>-${BANK.toFixed(2)}&&vW.y<3.)discard;` }[how], before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r); s.uniforms.uDent = dent;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CUT).replace(/void main\(\)\s*{/, 'void main(){' + test);
  };
  m.customProgramCacheKey = () => 'cut' + how + rough; return m;
}
/** Is there something for a pebble to land on here? */
export const floorAt = (x, z) => z < -BANK || z >= -B && z <= F && Math.abs(x) <= E;
/** How high the floor is here: 0, or less inside the crater. The rules don't know about it, it only moves the pictures. */
export function ground(x, z = 0) { const d = dent.value; if (d.y < .02) return 0; const r = Math.hypot(x - d.x, z / RZ) / d.y; return r >= 1 ? 0 : -d.z * bowl(r); }
const bowl = r => (1 - r * r) ** .8;

// ---------- rock ----------
const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** A net of points turned into flat, lit stones, like the golem's own. rows[j][i] = point. col(mid, normal, random) gives the colour. */
function facets(rows, loop, col) {
  const P = [], C = [], e1 = new V3(), e2 = new V3(), n = new V3(), mid = new V3(), c = new THREE.Color(); let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const tri = (a, b, d) => { n.crossVectors(e1.subVectors(b, a), e2.subVectors(d, a)).normalize(); mid.copy(a).add(b).add(d).divideScalar(3); col(c, mid, n, R); for (const v of [a, b, d]) { P.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); } };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rows[j].length - (loop ? 0 : 1); i++) { const k = (i + 1) % rows[j].length, a = rows[j][i], b = rows[j][k], d = rows[j + 1][i], e = rows[j + 1][k]; if ((i + j) % 2) { tri(a, d, b); tri(b, d, e); } else { tri(a, d, e); tri(a, e, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const LIGHT = new V3(.25, .55, .8).normalize();
/** The colouring of a cliff: grass or snow on top, stone below, fading into the depths. */
function cliff(T, dim = 1, topBand = .34) {
  const pal = T.rock.map(h => new THREE.Color(h)), cap = T.cap && T.cap.map(h => new THREE.Color(h)), deep = new THREE.Color(T.deep);
  return (c, m, n, R) => { const lit = (.42 + .78 * Math.max(0, n.dot(LIGHT))) * (.88 + R() * .24) * dim; c.copy(cap && m.y > -topBand * (.6 + R() * .9) ? cap[Math.floor(R() * cap.length)] : pal[Math.floor(R() * pal.length)]).multiplyScalar(lit); c.lerp(deep, smooth(-1.2, -T.sink, m.y)); };
}
function rockBody(T) {
  const around = [], put = (n, f) => { for (let i = 0; i < n; i++) around.push(f(i / n)); };       // the outline, and which way is out
  put(38, u => [-E + 2 * E * u, F, 0, 1]); put(12, u => [E, F - (F + B) * u, 1, 0]); put(30, u => [E - 2 * E * u, -B, 0, -1]); put(12, u => [-E, -B + (F + B) * u, -1, 0]);
  let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
  const rows = [[0, 0, 0], [-.3, .07, .1], [-.8, -.02, .22], [-1.45, -.12, .3], [-2.2, -.26, .36], [-3.1, -.5, .42], [-4.2, -.8, .5], [-5.6, -1.25, .6], [-7.4, -1.9, .7], [-10, -2.6, .8]].map(([y, out, amp], j) => around.map(([x, z, nx, nz]) => { const o = out + (j ? R() * amp : 0), rx = nx ? nx * rimX(z) : 0, rz = nz > 0 ? rimZ(x) : 0; return new V3(x + nx * o + rx + (j ? R() * .16 : 0) - (nx ? 0 : Math.sign(x) * Math.max(0, -out) * Math.abs(x / E) ** 3), y + (j ? R() * .22 : 0), z + nz * o * .7 + rz); }));
  return new THREE.Mesh(facets(rows, true, cliff(T)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}
function farWall(T, wide, top) {
  let s = 31; const R = () => (s = s * 16807 % 2147483647) / 2147483647 - .5, n = Math.round(wide * 1.1), ys = [0, -.35, -1, -1.9, -3, -4.4, -6.2, -8.6, -14];
  const rows = ys.map((y, j) => Array.from({ length: n + 1 }, (_, i) => new V3(-wide / 2 + wide * i / n + (j ? R() * .4 : 0), top + y + (j ? R() * .4 : 0), -BANK + (j ? .05 + R() * .7 + Math.min(.5, j * .08) : 0))));
  return new THREE.Mesh(facets(rows, false, cliff(T, .62)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}
// ---------- built things: a ring apron, a tower block ----------
function painted(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = repeat; } return t; }
function block(w, h, d, front, side) { const g = new THREE.BoxGeometry(w, h, d); const m = t => new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); const S = m(side), X = m(side); X.map = side; const hide = new THREE.MeshBasicMaterial({ visible: false }); const b = new THREE.Mesh(g, [S, S, hide, hide, m(front), X]); return b; }
const shade = (c, w, h, from, to, color) => { const G = c.createLinearGradient(0, from, 0, to); G.addColorStop(0, color + '00'); G.addColorStop(1, color); c.fillStyle = G; c.fillRect(0, from, w, h - from); };
function ringBody(g) {
  const apron = (wide, text) => painted(Math.round(wide * 80), 120, (c, w, h) => { c.fillStyle = '#16264f'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 9) { c.fillStyle = `rgba(${x % 27 ? '0,0,0' : '120,150,230'},${.05 + .1 * Math.abs(Math.sin(x * .37))})`; c.fillRect(x, 0, 5, h); } c.fillStyle = '#c3262f'; c.fillRect(0, 0, w, 15); c.fillStyle = '#e9e3d6'; c.fillRect(0, 15, w, 4); if (text) { c.fillStyle = '#e9e3d6'; c.font = '900 70px "Saira Extra Condensed",Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of [.17, .5, .83]) c.fillText('BOULDER BRAWL', w * k, h * .6); } shade(c, w, h, 30, h, '#05060a'); });
  const steel = painted(512, 512, (c, w, h) => { c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a3040'; c.lineWidth = 12; for (let i = 0; i < 6; i++) { const x = i * w / 5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); for (let k = 0; k < 3; k++) { c.lineWidth = 6; c.beginPath(); c.moveTo(x, k * h / 3); c.lineTo(x + w / 5, (k + 1) * h / 3); c.moveTo(x + w / 5, k * h / 3); c.lineTo(x, (k + 1) * h / 3); c.stroke(); c.lineWidth = 12; } } shade(c, w, h, 60, h * .8, '#05060a'); });
  const a = block(2 * E, 1.5, F + B, apron(2 * E, true), apron(F + B)); a.position.set(0, -.75, (F - B) / 2); const legs = block(2 * E - 1, 7, F + B - .8, steel, steel); legs.position.set(0, -5, (F - B) / 2); g.add(a, legs);
  const far = painted(1024, 512, (c, w, h) => { c.fillStyle = '#0d1424'; c.fillRect(0, 0, w, h); c.fillStyle = '#7d1c25'; c.fillRect(0, 0, w, 20); for (let x = 0; x < w; x += 26) { c.fillStyle = `rgba(90,120,200,${.05 + .06 * Math.sin(x)})`; c.fillRect(x, 20, 12, h); } shade(c, w, h, 40, h * .75, '#05060a'); }), wall = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 5), new THREE.MeshBasicMaterial({ map: far })); wall.position.set(0, -2.5, -BANK); g.add(wall);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(70, 20), new THREE.MeshBasicMaterial({ color: '#05060a' })); dark.position.set(0, -11.3, -BANK - .05); g.add(dark);
}
function towerBody(g) {
  let s = 3; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const front = (wide, dim) => painted(1024, 1024, (c, w, h) => { const u = w / wide; c.fillStyle = '#1b1c30'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 13) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, y, w, 2); } c.fillStyle = '#3a3a58'; c.fillRect(0, 0, w, 34); c.fillStyle = '#55557c'; c.fillRect(0, 0, w, 7); c.fillStyle = '#0f101d'; c.fillRect(0, 34, w, 10);
    for (let y = 80; y < h; y += 118) for (let x = u * .35; x < w - u * .7; x += u * 1.12) { const on = R() < .42, t = R(); c.fillStyle = '#0c0d18'; c.fillRect(x - 4, y - 4, u * .7 + 8, 78); c.fillStyle = on ? (t < .6 ? '#ffce86' : t < .85 ? '#8fd0ff' : '#ff8fc0') : '#20233c'; c.globalAlpha = on ? .5 + R() * .4 : 1; c.fillRect(x, y, u * .7, 70); c.globalAlpha = 1; c.fillStyle = '#0c0d18'; c.fillRect(x + u * .33, y, 4, 70); }
    if (dim) { c.fillStyle = 'rgba(12,10,28,.5)'; c.fillRect(0, 0, w, h); } shade(c, w, h, h * .3, h, '#2a1838'); });
  const b = block(2 * E, 10, F + B, front(2 * E), front(F + B)); b.position.set(0, -5, (F - B) / 2); g.add(b);
  const t = front(12, true); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 35 / 12; const wall = new THREE.Mesh(new THREE.PlaneGeometry(35, 12), new THREE.MeshBasicMaterial({ map: t })); wall.position.set(0, -6, -BANK); g.add(wall);
}
// what each arena stands on. sink: how far down it fades into `deep`. rough: how uneven the edge is
const BASE = {
  boxing: { make: ringBody, rough: 0, rock: ['#4a5268', '#39415a', '#5a6278'] },
  shrine: { rough: 1, rock: ['#8a8378', '#746d64', '#9a9285', '#665f58', '#7f7a6c'], cap: ['#5c8a3a', '#6d9a44', '#4c7830', '#7aa64e'], deep: '#cfe2ee', sink: 7.5, wide: 60 },
  club: { rough: 1, rock: ['#4a3a36', '#5a4740', '#3a2d2b', '#66524a'], cap: ['#7a4a30', '#5f4238'], deep: '#160604', sink: 5.5, wide: 60 },
  roof: { make: towerBody, rough: 0, rock: ['#3a3a58', '#2a2b45', '#4a4a6c'] },
  temple: { rough: 1, rock: ['#737a80', '#5f666d', '#858c92', '#535a62'], cap: ['#eef4f8', '#dfe9f0', '#ffffff'], deep: '#d5e3ee', sink: 7.5, wide: 64 },
};
export const roughOf = id => BASE[id].rough;

export class Stage {
  constructor(id) {
    const T = this.T = BASE[id]; this.root = new THREE.Group();
    if (T.make) T.make(this.root); else this.root.add(rockBody(T), farWall(T, T.wide, 0));
  }
}

/** The crater an Earthquake leaves: a bowl of broken rock with a rim of slabs, and the ring of spikes that shoots up its sides. One set, shared by all arenas. */
export class Crater {
  constructor(scene) {
    this.heat = { value: 0 }; this.glow = { value: new THREE.Color('#ffa040') };
    // the bowl, one unit wide and deep
    const N = 44, rings = [1.0, .9, .77, .62, .46, .3, .15]; let q = 12; const R = () => (q = q * 16807 % 2147483647) / 2147483647 - .5;
    const rows = rings.map((r, j) => Array.from({ length: N }, (_, i) => { const a = (i + (j % 2) * .5) / N * 6.2832, k = r * (j ? 1 + R() * .07 : ragged(a) * 1.012); return new V3(Math.cos(a) * k, j ? -bowl(Math.min(1, r)) + R() * .13 : 0, Math.sin(a) * k * RZ); })); rows.push(rows[0].map(() => new V3(0, -1.02, 0)));
    const pal = ['#8c7a68', '#6f5f52', '#a8937b', '#7d6c5c', '#57493f'].map(c => new THREE.Color(c)), geo = facets(rows, true, (c, m, n, r) => { if (n.y < 0) n.negate(); n.set(n.x * 2.7, n.y, n.z * 2.7).normalize(); c.copy(pal[Math.floor(r() * 5)]).multiplyScalar((.34 + .72 * Math.max(0, n.dot(LIGHT))) * (.55 + .45 * Math.min(1, Math.hypot(m.x, m.z / RZ) * 1.25))); });
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.onBeforeCompile = s => { s.uniforms.uHeat = this.heat; s.uniforms.uGlow = this.glow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=length(position.xz);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR;uniform vec3 uGlow;uniform float uHeat;').replace('#include <opaque_fragment>', 'outgoingLight+=uGlow*uHeat*pow(max(0.,1.-vR),1.5)*1.1;\n#include <opaque_fragment>'); };
    this.g = new THREE.Group(); this.g.visible = false; this.bowl = new THREE.Mesh(geo, mat); this.shade = new THREE.Mesh(geo, new THREE.ShadowMaterial({ opacity: .42, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.shade.receiveShadow = true; this.g.add(this.bowl, this.shade); scene.add(this.g);
    // broken slabs pushed up around the rim, and the spikes
    const rock = { a: 0x8c7a68, b: 0x6f5f52, c1: 0x9a6b3c, c2: 0xd9b27c }, put = (geo, slot, n) => { const m = new THREE.InstancedMesh(geo, rockMaterial(rock, slot), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
    this.slabs = put(ASSETS.geos.boulder, 'A', 34); this.spikes = [put(ASSETS.geos.spike, 'A', 40), put(ASSETS.geos.spike, 'B', 40)]; this.o = new THREE.Object3D(); this.id = null; this.slots = []; this.ring = [];
  }
  color(hex) { this.glow.value.set(hex); }
  reset() { this.id = null; this.heat.value = 0; dent.value.set(0, 0, 0, 0); this.g.visible = this.slabs.visible = false; this.spikes.forEach(m => { m.visible = false; }); }
  /** w: the world from sim.js. u: the numbers of the ultimate */
  show(w, dt, u) {
    const c = w.crater; if (!c) { if (this.id) this.reset(); return; } const O = this.o;
    if (this.id !== c) {
      this.id = c; let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; this.heat.value = 1.5;
      this.slots = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * 6.2832 + R() * .1, r = u.r * ragged(a) * (1 + R() * .08); return { x: Math.cos(a) * r, z: Math.sin(a) * r * RZ, a: R() * 6, k: .3 + R() * .42, lean: .3 + R() * .5, way: a }; });
      // each pair of spikes in the rules is part of a whole ring. Tall at the sides and behind, short in front, so nobody is hidden
      this.ring = u.spikes.flatMap(([d, h], n) => { const m = 6 + n * 3; return Array.from({ length: m }, (_, i) => { const a = i / m * 6.2832, front = Math.max(0, Math.sin(a)), side = Math.abs(Math.cos(a)); return { n, side: Math.cos(a) >= 0 ? 1 : 0, x: Math.cos(a) * d + (R() - .5) * .2 * (side < .95), z: Math.sin(a) * Math.min(d, 2.75) * RZ * (front ? .86 : .92) + (side > .95 ? (R() - .5) * .2 : 0), h: h * (side > .95 ? 1 : front ? .16 + .2 * side ** 2 : .5 + .3 * R()), wide: .8 + h * .24 * (front ? .55 : 1), a, spin: R() * 6, late: side > .95 ? 0 : R() * 5 }; }); });
    }
    const t = c.t, open = Math.min(1, t / 5), k = 1 - (1 - open) ** 2; dent.value.set(c.x, u.r * k, u.deep * k, 0); this.g.visible = true; this.g.position.set(c.x, .001, 0); this.g.scale.set(u.r * k || .001, u.deep * k || .001, u.r * k || .001); this.heat.value *= Math.exp(-1.6 * dt);
    this.slabs.visible = true; this.slots.forEach((q, i) => { const x = c.x + q.x; O.position.set(x, -.12 + .1 * k, q.z); O.rotation.set(Math.sin(q.way) * q.lean, q.a, -Math.cos(q.way) * q.lean); O.scale.set(q.k * 1.2, q.k * .55, q.k).multiplyScalar(Math.abs(x) < E - .15 ? Math.max(.001, k) : .001); O.updateMatrix(); this.slabs.setMatrixAt(i, O.matrix); }); this.slabs.instanceMatrix.needsUpdate = true;
    let on = false; const count = [0, 0];
    this.ring.forEach((q, i) => {
      const s = c.list[q.n * 2 + q.side], age = s.t - q.late, up = age <= 0 ? 0 : age < 6 ? 1 - (1 - age / 6) ** 2 : 1, sink = Math.max(0, Math.min(1, (age - u.stay) / u.sink)), x = c.x + q.x; if (up <= 0 || sink >= 1 || Math.abs(x) > E - .1) return; on = true;
      const lean = .16 + .07 * q.n; O.position.set(x, ground(x, q.z) - .1 - sink * q.h, q.z); O.rotation.set(Math.sin(q.a) * lean, 0, -Math.cos(q.a) * lean); O.rotateY(q.spin); O.scale.set(q.wide, q.h * up, q.wide); O.updateMatrix(); const m = i % 3 === 1 ? 1 : 0; this.spikes[m].setMatrixAt(count[m]++, O.matrix);
    });
    this.spikes.forEach((m, i) => { m.visible = on; m.count = count[i]; m.instanceMatrix.needsUpdate = true; });
  }
}
