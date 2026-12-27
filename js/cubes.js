// Lightning made of blocks, as in Elemental Arena: every bolt is a chain of glowing cubes that jump out white, turn yellow, and tumble away in gold and blue.
// They all live in one list and are drawn in one go. begin(dt) lets them fly on, then add as many as you like, then done().
import * as THREE from 'three';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), floor = Math.floor;
// what a cube looks like in the course of its life (light, not paint: more than 1 glows)
const WARM = [[2.2, 2.05, 1.35], [1.55, 1.18, .22], [1.30, .82, .02], [1.12, .60, .0], [.72, .32, .0]], COLD = [[1.4, 1.8, 2.3], [.34, .85, 2.0], [.10, .42, 1.7], [.04, .17, 1.1], [.02, .08, .6]];
const tone = (list, u, k, out) => { const x = Math.max(0, Math.min(.9999, u)) * (list.length - 1), i = floor(x), f = x - i, a = list[i], b = list[i + 1]; for (let n = 0; n < 3; n++) out[n] = (a[n] + (b[n] - a[n]) * f) * k; return out; };

export class Cubes {
  constructor(scene, max = 500, order = 6.45) {
    this.max = max; this.list = []; this.spare = []; this.n = 0; const m = this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ transparent: true, fog: false,
      vertexShader: 'varying vec3 c;void main(){vec3 n=normalize(mat3(instanceMatrix)*normal);c=instanceColor*(.80+.17*n.y+.12*n.z);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), max);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m);
    this.O = new THREE.Object3D(); this.C = [0, 0, 0];
  }
  /** One cube for this picture only. */
  put(x, y, z, size, a, b, c, u = .3, cold = false, k = 1) { if (this.n >= this.max || size < .004) return; const O = this.O; O.position.set(x, y, z); O.rotation.set(a, b, c); O.scale.setScalar(size); O.updateMatrix(); this.m.setMatrixAt(this.n, O.matrix); tone(cold ? COLD : WARM, u, k, this.C); this.m.instanceColor.array.set(this.C, this.n * 3); this.n++; }
  /** One cube with a life of its own. hold: how long it stands still before it comes loose. */
  add(x, y, z, o = {}) { if (this.list.length >= this.max - 40) return; const q = this.spare.pop() || {}; Object.assign(q, { x, y, z, vx: 0, vy: 0, vz: 0, size: .12, life: .5, hold: 0, g: 9, drag: 1.6, cold: false, from: 0 }, o); q.t = 0; q.a = rnd(0, 6.3); q.b = rnd(0, 6.3); q.c = rnd(0, 6.3); q.wa = rnd(-11, 11); q.wb = rnd(-11, 11); q.wc = rnd(-11, 11); this.list.push(q); }
  /** A chain of them along these points: the body of a bolt. Then they come loose. */
  chain(pts, { size = .16, life = .42, hold = .07, gap = 1.0, speed = 1.6, from = 0, to = 1, g = 7, blue = .2 } = {}) {
    let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]); let at = len * from, end = len * to, run = 0, i = 1; const step = size * gap;
    while (at <= end && i < pts.length) { const a = pts[i - 1], b = pts[i], l = a.distanceTo(b); if (run + l < at || l < 1e-5) { run += l; i++; continue; } const u = (at - run) / l, s = size * rnd(.62, 1.22), cold = Math.random() < blue * .4, d = size * .22; this.add(a.x + (b.x - a.x) * u + rnd(-d, d), a.y + (b.y - a.y) * u + rnd(-d, d), a.z + (b.z - a.z) * u + rnd(-d, d), { size: s, life: life * rnd(.75, 1.3), hold: hold * rnd(.7, 1.3), vx: rnd(-speed, speed), vy: rnd(-speed * .7, speed), vz: rnd(-speed, speed) * .6, g, cold });
      if (Math.random() < blue) this.add(a.x + (b.x - a.x) * u + rnd(-.16, .16), a.y + (b.y - a.y) * u + rnd(-.16, .16), a.z + .1, { size: size * rnd(.25, .5), life: life * rnd(1, 1.9), hold: 0, vx: rnd(-2, 2) * speed * .7, vy: rnd(-.5, 2) * speed * .6, vz: rnd(-1, 1.4), g: g * .6, cold: Math.random() < .75 }); at += step * rnd(.85, 1.15); }
  }
  /** They burst out of one place. dir and spread as with the sparks: an angle in the picture, and how wide. */
  pop(x, y, z, n, { size = .13, speed = 5, life = .5, g = 11, dir = 0, spread = 6.3, blue = .28, wide = .1 } = {}) { for (let i = 0; i < n; i++) { const a = dir + rnd(-.5, .5) * spread, v = speed * rnd(.25, 1.1); this.add(x + rnd(-wide, wide), y + rnd(-wide, wide), z + rnd(-wide, wide), { size: size * rnd(.45, 1.35), life: life * rnd(.6, 1.4), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(-.45, .7) * speed * .6, g, drag: 2.4, cold: Math.random() < blue }); } }
  begin(dt) {
    this.n = 0; for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i]; q.t += dt; if (q.t >= q.life) { this.spare.push(q); this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      if (q.t > q.hold) { const e = Math.exp(-q.drag * dt); q.vx *= e; q.vz *= e; q.vy = q.vy * e - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.size * .5 && q.y > -.3 && Math.abs(q.x) < 6.2) { q.y = q.size * .5; q.vy = Math.abs(q.vy) * .38; q.vx *= .7; q.wa *= .5; q.wb *= .5; q.wc *= .5; } } q.a += q.wa * dt; q.b += q.wb * dt; q.c += q.wc * dt;
      const u = q.t / q.life, s = Math.min(1, .55 + q.t * 14) * (u < .55 ? 1 : 1 - ((u - .55) / .45) ** 1.6); this.put(q.x, q.y, q.z, q.size * s, q.a, q.b, q.c, q.from + (1 - q.from) * u, q.cold);
    }
  }
  done() { const m = this.m, n = this.n; m.count = n; m.visible = n > 0; if (!n) return; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } }
  clear() { this.spare.push(...this.list); this.list.length = 0; this.n = 0; this.m.visible = false; }
}
