// Electric arcs: a white-hot core that jumps in sharp corners, a yellow rim, and a soft blue glow that follows it more smoothly.
// Everything is written anew for every picture: begin(), then as many lines as you like, then done().
import * as THREE from 'three';

const V3 = THREE.Vector3, D = new V3(), N1 = new V3(), N2 = new V3(), T = new V3(), pool = [], temp = [];
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const take = i => pool[i] ||= new V3(), ruff = (u, seg, s) => { const x = u * seg, i = Math.floor(x), f = x - i; return (hash(i + s) * (1 - f) + hash(i + 1 + s) * f) * 2 - 1; };
/** A path from a to b that jumps about. amp: how far, in metres. seed: which one. Gives back a list that is only good until the next call. */
export function jag(a, b, n, amp, seed, off = 0) {
  D.subVectors(b, a); const l = D.length() || 1; D.divideScalar(l); N1.set(-D.y, D.x, 0); if (N1.lengthSq() < 1e-4) N1.set(1, 0, 0); N1.normalize(); N2.crossVectors(D, N1); const out = temp; out.length = 0;
  for (let i = 0; i < n; i++) { const u = i / (n - 1), e = Math.min(1, u * 7, (1 - u) * 7) * amp, p = take(off + i); p.lerpVectors(a, b, u); p.addScaledVector(N1, e * (ruff(u, 3, seed) * .62 + ruff(u, 7, seed + 31) * .50 + ruff(u, 17, seed + 77) * .22)).addScaledVector(N2, e * .6 * (ruff(u, 3, seed + 11) * .6 + ruff(u, 9, seed + 53) * .4)); out.push(p); }
  return out;
}

export class Arcs {
  /** max: how many pieces at most. colors: core, rim, glow near, glow far. body: 0 = the glow only adds light, up to 1 = it also covers what is behind it, so that it keeps its colour on a bright day. */
  constructor(scene, max = 1500, o = {}) {
    this.max = max; const n = max * 4, g = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, I = new Uint32Array(max * 6);
    this.P = at('position', 3); this.T = at('aT', 3); this.S = at('aS', 4); for (let i = 0; i < max; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); g.setIndex(new THREE.BufferAttribute(I, 1));
    const c = (o.colors || [[2.1, 2.0, 1.55], [1.45, .92, .05], [1.05, .78, .30], [.16, .26, 1.05]]).map(q => new THREE.Vector3(...q));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c0: { value: c[0] }, c1: { value: c[1] }, c2: { value: c[2] }, c3: { value: c[3] }, uBody: { value: o.body || 0 } },
      vertexShader: 'attribute vec3 aT;attribute vec4 aS;varying vec3 v;void main(){vec4 p=viewMatrix*vec4(position,1.);vec2 d=(viewMatrix*vec4(aT,0.)).xy;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);p.xy+=vec2(-d.y,d.x)*aS.x*aS.y;v=vec3(aS.x,aS.z,aS.w);gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec3 v;uniform vec3 c0,c1,c2,c3;uniform float uBody;void main(){float y=abs(v.x),k=clamp(v.y,0.,1.),cov,al;vec3 C;
if(v.z<.5){float a=1.-smoothstep(.74,1.,y);C=mix(c1,c0,1.-smoothstep(.36,.66,y));cov=a*k;al=cov;}
else{float g=max(0.,1.-y);g*=g;C=mix(c3,c2,g*g);cov=g*.62*k;al=cov*uBody;}
if(cov<.003)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,al);}` }));
    this.m.frustumCulled = false; this.m.renderOrder = o.order ?? 6.5; this.m.visible = false; scene.add(this.m); this.n = 0;
  }
  begin() { this.n = 0; }
  /** One strip along these points. w: half its width, or a function of how far along (0 to 1). kind: 0 the core, 1 the glow around it. */
  strip(pts, w, k, kind = 0, soft = 0) {
    const L = pts.length; if (L < 2 || this.n + L > this.max || typeof k !== 'function' && !(k > .004)) return; const P = this.P.array, Q = this.T.array, S = this.S.array, f = typeof w === 'function' ? w : null, g = typeof k === 'function' ? k : null; let x0, y0, z0, a0, b0, c0, w0, k0;
    for (let i = 0; i < L; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(L - 1, i + 1)]; T.subVectors(b, a); let x = p.x, y = p.y, z = p.z; if (soft) { let n = 1; for (let s = 1; s <= soft; s++) { const q = pts[Math.max(0, i - s)], r = pts[Math.min(L - 1, i + s)]; x += q.x + r.x; y += q.y + r.y; z += q.z + r.z; n += 2; } x /= n; y /= n; z /= n; T.subVectors(pts[Math.min(L - 1, i + soft + 1)], pts[Math.max(0, i - soft - 1)]); }
      const u = i / (L - 1), ww = f ? f(u) : w, kk = g ? g(u) : k;
      if (i) { const v = this.n * 4; for (let s = 0; s < 4; s++) { const e = s > 1, q = (v + s) * 3, r = (v + s) * 4; P[q] = e ? x : x0; P[q + 1] = e ? y : y0; P[q + 2] = e ? z : z0; Q[q] = e ? T.x : a0; Q[q + 1] = e ? T.y : b0; Q[q + 2] = e ? T.z : c0; S[r] = s % 2 ? 1 : -1; S[r + 1] = e ? ww : w0; S[r + 2] = e ? kk : k0; S[r + 3] = kind; } this.n++; }
      x0 = x; y0 = y; z0 = z; a0 = T.x; b0 = T.y; c0 = T.z; w0 = ww; k0 = kk;
    }
  }
  /** One bolt from a to b with everything that belongs to it. w: half the width of the core, amp: how far it jumps about, k: how bright, fork: how many side branches, tip: how thin it gets at the far end (1 = not at all). */
  bolt(a, b, { w = .04, amp = .22, k = 1, seed = 1, n = 22, fork = 2, tip = .55, glow = 7, reach = .30, back = 1 } = {}) {
    const wide = u => w * (back + (1 - back) * Math.min(1, u * 4)) * (1 + (tip - 1) * u), base = 200, pts = jag(a, b, n, amp, seed).slice(), far = a.distanceTo(b); this.strip(pts, u => wide(u) * glow, k * .85, 1, 2); this.strip(pts, wide, k);
    for (let q = 0; q < fork; q++) {
      const i = 2 + Math.floor(hash(seed + q * 7.7) * (n - 6)), p = pts[i], dir = (q % 2 ? 1 : -1) * (.45 + .5 * hash(seed + q * 3.1)), l = far * reach * (.45 + .75 * hash(seed + q * 5.3)); D.subVectors(b, a).normalize(); const e = take(base - 1 - q); e.set(D.x * Math.cos(dir) - D.y * Math.sin(dir), D.x * Math.sin(dir) + D.y * Math.cos(dir), D.z + (hash(seed + q) - .5) * .7).multiplyScalar(l).add(p);
      const m = 9, br = jag(p, e, m, amp * .55, seed + 200 + q * 13, base + q * 12).slice(), s = u => wide(i / n) * .62 * (1 - u * .86); this.strip(br, u => s(u) * glow, k * .5, 1, 1); this.strip(br, s, k * .95);
      if (l > 1.2 && this.n < this.max * .8) { const e2 = take(base - 20 - q), c = br[4]; e2.set(e.x - p.x, e.y - p.y, e.z - p.z).applyAxisAngle(N2.set(0, 0, 1), -dir * 1.1).multiplyScalar(.42).add(c); const b2 = jag(c, e2, 6, amp * .3, seed + 300 + q, base + 120 + q * 8).slice(); this.strip(b2, u => s(.5) * .7 * (1 - u * .9), k * .8); }
    }
    return pts;
  }
  /** A small arc that bows out between two places. */
  spark(a, b, o = {}) { const { w = .014, amp = .07, k = 1, seed = 1, n = 9, glow = 6, bow = 0 } = o, pts = jag(a, b, n, amp, seed); if (bow) pts.forEach((p, i) => { const e = Math.sin(Math.PI * i / (n - 1)) * bow; p.x += (o.bx || 0) * e; p.y += (o.by || 0) * e; p.z += (o.bz || 0) * e; }); this.strip(pts, w * glow, k * .6, 1, 1); this.strip(pts, u => w * (.45 + .55 * Math.sin(Math.PI * u)), k); }
  done() { const n = this.n; this.m.visible = n > 0; if (!n) return; this.g.setDrawRange(0, n * 6); for (const [a, s] of [[this.P, 12], [this.T, 12], [this.S, 16]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } }
}
