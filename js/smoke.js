// The Smoke powers: rings, the bomb and its cloud, the dash as smoke, the phantoms and the giant. Rules in sim.js, numbers in data.js.
// There is only one smoke (the same thing as the fire in inferno.js, with other numbers). The moves pour it from his real fists, arms and body, and it rolls on by itself.
import * as THREE from 'three';
import { ABILITIES, RULES, ULTS } from './data.js';
import { ASSETS, SHARED, rockMaterial } from './golem.js';
import { SMOKE, EMBER, soft } from './flow.js';
import { makeInferno } from './inferno.js';
import { Fighter, standing } from './fighter.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, make = (n, f) => Array.from({ length: n }, (_, i) => f(i)), GLOW = '#b9aee6', EMBERS = '#ff8a3a', BIG = 2.7;

/** A tile of soft haze: three different patterns, from big and slow to fine. */
export function haze(N = 256) {
  const D = new Uint8Array(N * N * 4), m = (a, n) => (a % n + n) % n, h = (x, y, k) => { let n = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(k, 144665); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const one = (x, y, n, k) => { x *= n; y *= n; const cx = Math.floor(x), cy = Math.floor(y), u = ease(x - cx), w = ease(y - cy), g = (i, j) => h(m(cx + i, n), m(cy + j, n), k); return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), w); }, all = (x, y, k) => { let s = 0; for (let o = 0; o < 5; o++) s += one(x, y, 4 << o, k + o) * .5 ** (o + 1); return s / .97; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) D[(j * N + i) * 4 + c] = c > 2 ? 255 : 255 * clamp(all(i / N, j / N, 11 + c * 20), 0, 1);
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** What the phantoms and the giant are made of: his own stones, but smoke. uK: how much of it is there, uCut: below this height it runs out into thin air. */
const ghostly = core => new THREE.ShaderMaterial({ transparent: true, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: 0 }, uCut: { value: new THREE.Vector4(-9, .1, 0, 1) }, uSize: { value: 1 } },
  vertexShader: `#include <common>
#include <skinning_pars_vertex>
attribute vec3 aMask;varying vec3 vN,vP,vG;uniform float uTime,uSize,uK;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);vec3 q=w.xyz/uSize;w.xyz+=vec3(sin(q.y*7.+uTime*2.6)+sin(q.y*3.1-uTime*1.7),.6*sin(q.x*8.+uTime*2.1),sin(q.y*5.-uTime*2.2))*uSize*mix(.12,.020,uK);vP=w.xyz;vG=aMask;vN=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vN,vP,vG;uniform sampler2D uM;uniform float uTime,uK,uSize;uniform vec4 uCut;
void main(){vec2 p=vP.xy/uSize+vec2(vP.z*.6/uSize,0.);vec4 a=texture2D(uM,p*.42+vec2(uTime*.02,-uTime*.10)),b=texture2D(uM,p*1.05+vec2(-uTime*.03,-uTime*.22));float n=(abs(a.x*2.-1.)*.62+abs(b.y*2.-1.)*.38),here=smoothstep(1.02-uK*1.10,1.30-uK*1.10,n+.28)*max(smoothstep(uCut.x,uCut.x+uCut.y,vP.y+(a.z-.5)*uCut.y*.9),smoothstep(uCut.w,uCut.w+.5,abs(vP.x-uCut.z)));if(here<.02)discard;
vec3 N=normalize(vN),E=normalize(cameraPosition-vP);float l=clamp(dot(N,normalize(vec3(-.42,.80,.42)))*.5+.5,0.,1.),f=pow(clamp(1.-abs(dot(N,E)),0.,1.),2.2);l=clamp(l*l*1.05+(.40-n)*.75,0.,1.);
vec3 C=mix(vec3(.010,.008,.016),vec3(.046,.040,.064),smoothstep(0.,.5,l));C=mix(C,vec3(.15,.135,.195),smoothstep(.45,1.,l))+vec3(.40,.36,.58)*f*.62;
${core ? 'C=mix(vec3(.022,.010,.014),vec3(.95,.16,.015),smoothstep(.52,.95,a.y)*smoothstep(.25,.7,b.x))*(.75+.25*sin(uTime*3.+vP.y*3.))+vec3(.40,.36,.58)*f*.5;' : 'C+=vec3(1.5,.32,.03)*vG.z*.8*(.6+.4*b.x);'}
gl_FragColor=vec4(C,here*.97);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
/** One of him, made of smoke. */
class Ghost extends Fighter {
  constructor(scene) {
    super({ stone: 'slate', id: 'smoke' }); this.fog = { A: ghostly(false), core: ghostly(true) }; this.fog.B = this.fog.A;
    for (const k in this.skins) { this.skins[k].material = this.fog[k]; this.skins[k].castShadow = this.skins[k].receiveShadow = false; this.skins[k].renderOrder = 2.3; } this.aura.visible = false; for (const e of this.eyes) e.renderOrder = 2.4;
    this.matEye.transparent = true; this.root.visible = false; scene.add(this.root);
  }
  /** k: how much of him is there, cut: from where on up, size: how big. */
  there(k, cut = -9, soft = .1, size = 1, x = 0) { for (const m of [this.fog.A, this.fog.core]) { m.uniforms.uK.value = k; m.uniforms.uCut.value.set(cut, soft, x, size * .52); m.uniforms.uSize.value = size; } this.matEye.color.set('#ffb060').multiplyScalar(2.6); this.matEye.opacity = clamp(k * 1.6 - .4, 0, 1); this.root.visible = k > .02; }
}

export function makeSmoke(scene, flow, circle, renderer, small) {
  const { add, many, light, shine } = flow, body = makeInferno(scene, renderer, small, 'smoke'), A = V(), B = V(), C = V(), H = V(); let clock = 0, now = 0, step = 1 / 60;
  /** Small loose puffs. */
  const wisp = (x, y, size = .2, o = {}) => add(SMOKE, x, y, o.z ?? rnd(-.35, .1), o.vx ?? rnd(-.25, .25), o.vy ?? rnd(.3, .9), 0, size, o.life ?? rnd(.7, 1.3), { g: -.5, drag: 1.2, grow: 2.6, alpha: o.alpha ?? .42, heat: o.heat ?? 0, hue: 1, spin: rnd(-.6, .6) });
  const sparks = (x, y, n, wide, tall, up = 1.4, o = {}) => { while (n-- > 0) add(EMBER, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, rnd(-.3, .5), rnd(-.8, .8) + (o.vx || 0), up * rnd(.4, 1.5), rnd(-.3, .5), rnd(.012, .026), rnd(.4, 1.1), { g: o.g ?? .4, drag: .9, turb: 9, stretch: .1, floor: 2 }); };
  /** Smoke along the way from a to b. Without a graphics chip that can do the real thing: single puffs. */
  const pour = (x0, y0, x1, y1, r, o = {}) => { if (body.able) return body.emit(x0, y0, x1, y1, r, { vy: .5, ...o }); if ((o.heat ?? 1) > .1 && many(.05 + r * .35, step)) { const u = Math.random(); wisp(lerp(x0, x1, u) + rnd(-r, r) * .5, lerp(y0, y1, u) + rnd(-r, r) * .5, r * .9 + .10, { vx: (o.vx || 0) * .25, vy: (o.vy ?? .5) * .4, alpha: .6 }); } };
  const deep = z => ({ back: z > .25 ? .6 : 1, front: clamp(.40 + z * 1.6, .06, 1) });               // how much of it hangs behind and in front of him

  // ---------- bursts ----------
  const booms = make(12, () => ({ t: 9, len: 1 })), waves = make(4, () => ({ t: 9, len: 1 })); let bnx = 0, wnx = 0;
  /** Smoke bursts out. r: how far it reaches, dir and spread: where it goes (3.14 = everywhere), glow: embers in the middle of it. */
  function fan(x, y, r, o = {}) { Object.assign(booms[bnx = (bnx + 1) % booms.length], { t: 0, x, y, r, dir: o.dir ?? 1.571, spread: o.spread ?? 3.1416, len: o.len ?? .12 + r * .04, heat: o.heat ?? 1.2, front: o.front ?? .8, rows: o.rows ?? 0, glow: o.glow ?? 0, seed: rnd(0, 6.28), n: Math.round(5 + r * 2.2) }); }
  /** Smoke that rolls along the floor to both sides. */
  const roll = (x, r, len = .5, heat = 1.1, glow = 0) => Object.assign(waves[wnx = (wnx + 1) % waves.length], { t: 0, x, r, len, heat, glow });
  function drawBursts(dt) {
    for (const b of booms) {
      if (b.t >= b.len) continue; const k = b.t / b.len, all = b.spread > 3, R = b.r, v = R * 7.5 * (1 - k * .8); b.t += dt; if (dt <= 0) continue;
      if (all) pour(b.x, b.y, b.x, b.y, R * (.34 + .34 * k), { heat: b.heat * (1 - .3 * k), front: b.front, rows: b.rows, glow: b.glow * (1 - k * .8), radial: v * .8, grow: 7 * (1 - k), k: .75, rag: .4 });
      for (let n = 0; n < b.n; n++) { const c = n / (b.n - (all ? 0 : 1)) * 2 - 1, a = b.dir + c * b.spread + .2 * Math.sin(b.seed + n * 5.1), l = R * (.75 + .25 * Math.sin(b.seed * 3 + n * 2.3)), d0 = l * .2 * k, d1 = l * (.35 + .55 * k), cx = Math.cos(a), cy = Math.sin(a); pour(b.x + cx * d0, b.y + cy * d0, b.x + cx * d1, Math.max(.05, b.y + cy * d1), R * (.20 - .05 * k) + .05, { heat: b.heat, front: b.front, rows: b.rows, glow: b.glow * (1 - k) * .7, vx: cx * v, vy: cy * v, k: .7, rag: .35 }); }
    }
    for (const q of waves) { if (q.t >= q.len) continue; q.t += dt; const k = q.t / q.len, d = q.r * (1 - (1 - k) ** 2); for (const s of [-1, 1]) for (let n = 0; n < 3; n++) { const x = q.x + s * d * (1 - n * .16); if (Math.abs(x) > RULES.edge + .4) continue; pour(x - s * .6, .14, x, .24 + .08 * n, .40 - n * .04, { heat: q.heat * (1 - k * .4), front: .8, rows: .9, glow: q.glow * (1 - k), vx: s * q.r / q.len * (1.3 - k), vy: 1.6 + n, swirl: -s * 3, k: .7, rag: .3 }); } }
  }

  // ---------- smoke on his own body ----------
  const mem = make(2, () => ({ x: {}, b: 0, form: 0, wind: 0, eye: 0 })), LIMBS = [['chest', 'hips', .30], ['uaR', 'faR', .13], ['uaL', 'faL', .13], ['faR', 'fistR', .14], ['faL', 'fistL', .14], ['thR', 'shR', .13], ['thL', 'shL', .13], ['chest', 'head', .22]];
  const limb = (g, a, b, r, o) => { g.world(a, A); g.world(b, B); const z = (A.z + B.z) / 2; pour(A.x, A.y, B.x, B.y, r, { ...deep(z), ...o }); };
  const arm = (g, s, k, o = {}) => { limb(g, 'ua' + s, 'fa' + s, .08 + .05 * k, { heat: .8 * k, k: .3, ...o }); limb(g, 'fa' + s, 'fist' + s, .10 + .09 * k, { heat: 1.15 * k, k: .35, ...o }); };
  /** Smoke from head to foot. */
  const cloak = (g, k, o = {}) => LIMBS.forEach(([a, b, r]) => limb(g, a, b, r * (.6 + .6 * k), { heat: 1.15 * Math.min(1, k * 1.4), vy: 1.2, k: .30, ...o }));
  /** What a joint has done since the last picture. */
  const swipe = (m, g, j, r, o) => { const l = m.x[j]; g.world(j, C); if (l && l.at > now - 3 && Math.hypot(C.x - l.x, C.y - l.y) < (o.far || 1.4)) pour(l.x, l.y, C.x, C.y, r, { ...deep(C.z), vx: (C.x - l.x) / step * .4, vy: (C.y - l.y) / step * .4 + .3, k: .5, ...o }); m.x[j] = { x: C.x, y: C.y, at: now }; };
  const near = g => g.sg > 0 ? 'R' : 'L', far = g => g.sg > 0 ? 'L' : 'R';

  // ---------- two eyes that glow in the smoke ----------
  const eyeG = new THREE.PlaneGeometry(1, 1), eyes = make(3, () => { const g = new THREE.Group(), m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uK;void main(){vec2 q=v*vec2(1.,2.1);float r=length(q),c=1.-smoothstep(.16,.42,length(v*vec2(1.,2.9))),h=max(0.,1.-r);gl_FragColor=vec4((vec3(2.6,1.5,.55)*c+vec3(1.1,.30,.05)*h*h*.9)*uK,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); for (const s of [0, 1]) g.add(new THREE.Mesh(eyeG, m)); g.visible = false; g.renderOrder = 9; g.children.forEach(e => { e.renderOrder = 9; }); scene.add(g); return { g, m }; });
  const look = (i, x, y, face, k, size = 1) => { const e = eyes[i]; e.g.visible = k > .02; if (!e.g.visible) return; e.g.children.forEach((q, s) => { q.rotation.z = (s ? 1 : -1) * .30; q.scale.set(.26 * size, .16 * size, 1); if (x.eyes) { x.eyes[0].getWorldPosition(A); x.eyes[1].getWorldPosition(B); q.position.set((A.x + B.x) / 2 + (s - .5) * .19 * size, (A.y + B.y) / 2, (A.z + B.z) / 2 + .3); } else q.position.set(x + face * .10 + (s - .5) * .19 * size, y, 1.3); }); e.m.uniforms.uK.value = k * (.85 + .15 * Math.sin(clock * 9 + i)); };

  // ---------- rings: each one turns inside out as it flies ----------
  const ringG = new THREE.TorusGeometry(1, .25, 22, 80).rotateY(Math.PI / 2), hoops = make(6, i => { const m = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector3(1, i * .37, 1) } },
    vertexShader: 'varying vec3 vN,vP;varying vec2 vU;uniform sampler2D uM;uniform float uTime;uniform vec3 uK;void main(){vU=uv;vec4 a=texture2D(uM,vec2(uv.x*2.+uK.y,uv.y+uTime*.55*uK.z));vec3 p=position+normal*(abs(a.x*2.-1.)-.42)*.20+vec3(sin(uv.x*12.566+uTime*5.)*.05,0.,0.);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vN,vP;varying vec2 vU;uniform sampler2D uM;uniform float uTime;uniform vec3 uK;void main(){vec4 a=texture2D(uM,vec2(vU.x*3.+uK.y,vU.y+uTime*.55*uK.z)),b=texture2D(uM,vec2(vU.x*7.+uK.y,vU.y*2.+uTime*1.1*uK.z));float n=abs(a.y*2.-1.)*.6+abs(b.z*2.-1.)*.4;vec3 N=normalize(vN),E=normalize(cameraPosition-vP);float f=abs(dot(N,E)),l=clamp(dot(N,normalize(vec3(-.42,.80,.42)))*.5+.5+(.40-n)*.8,0.,1.),c=smoothstep(.05,.62,f+(.45-n)*.35)*uK.x;if(c<.01)discard;
vec3 C=mix(vec3(.030,.025,.046),vec3(.16,.142,.215),smoothstep(0.,.45,l));C=mix(C,vec3(.62,.57,.78),smoothstep(.40,.95,l));gl_FragColor=vec4(C,c*.95);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4.6; scene.add(m); return m; });
  function drawRings(w) {
    hoops.forEach((m, i) => {
      const b = w.rings[i]; m.visible = !!b; if (!b) return; const s = Math.sign(b.vx) || 1, g = ease(b.t / 5), R = b.r * (.55 + .45 * g), a = Math.atan2(b.vy, Math.abs(b.vx)), yaw = .62 * s, old = 1 - ease((b.t - 58) / 16);
      m.position.set(b.x, b.y, 0); m.rotation.set(0, yaw, a * s); m.scale.set(R * 1.15, R, R); m.material.uniforms.uK.value.set(.98 * g * old, b.n * .37 + b.by * .2, s);
      const vx = b.vx * 60, vy = b.vy * 60; for (let n = 0; n < 8; n++) { const q = n / 8 * 6.2832 + clock * 2, p = q + .8, z = Math.cos(q + .4), sx = Math.sin(yaw) * R; if (n % 2 === (b.t >> 1) % 2) pour(b.x + z * sx * .9 - b.vx * 1.5, b.y + Math.sin(q) * R * 1.05, b.x + Math.cos(p) * sx * .9 - b.vx * 1.5, b.y + Math.sin(p) * R * 1.05, .035 + .035 * R, { heat: .55 * old, back: z < 0 ? 1 : .2, front: z > 0 ? .8 : 0, vx: vx * .10, vy: vy * .1, k: .4, rag: .2 }); }
      light(b.x, b.y, .8, GLOW, .35);
    });
  }

  // ---------- the bomb: a dark stone with embers in its cracks and a fuse that fizzes ----------
  const shells = make(3, () => { const m = new THREE.Mesh(ASSETS.geos.boulder, bombM()); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  function bombM() { const m = rockMaterial({ a: 0x3a3644, b: 0x2c2936, c1: 0xe0480c, c2: 0xffa040, k: 1.5 }, 'A'); m.userData.u.uDamage.value = .75; return m; }
  function drawBombs(w, dt) {
    shells.forEach((m, i) => {
      const b = w.bombs[i]; m.visible = !!b && b.y > -7; if (!b) return; m.position.set(b.x, b.y, .05); m.scale.setScalar(.52); m.rotation.set(b.t * .11, 0, -Math.sign(b.vx || 1) * b.t * .19); const fx = b.x + Math.cos(b.t * .19 + 1.5) * .2, fy = b.y + .24;
      pour(b.x - b.vx, b.y - b.vy + .1, b.x, b.y + .12, .11, { heat: .95, front: .35, glow: .35, vx: b.vx * 14, vy: 1, k: .4, rag: .5 }); for (let n = many(1.6, dt); n--;) add(EMBER, fx, fy, .2, rnd(-1.6, 1.6), rnd(.6, 2.6), rnd(-.4, .6), rnd(.012, .024), rnd(.15, .4), { g: 5, drag: 1, stretch: .1 }); light(b.x, b.y + .2, .5, EMBERS, .7); shine(b.x, 1.1, EMBERS, .10);
    });
  }

  // ---------- the cloud: it keeps on rolling for as long as it hangs there ----------
  function drawClouds(w, dt) {
    for (const c of w.clouds) {
      const out = Math.max(0, c.t - c.time), k = ease(c.t / 16) * (1 - ease(out / 26)), R = c.r;
      if (c.wind && out < 22) { for (const y of [.5, 1.3, 2.1]) pour(c.x - c.wind * 2, y, c.x + c.wind * 1.2, y, .7, { heat: 0, vx: c.wind * 15, vy: 1.5, k: .55 }); continue; }
      if (k < .03) continue; const slow = clock * .55 + c.x;
      if (c.trail) {                                // what he leaves behind: long, low rolls that sink and thin out
        const l = k * (1 - .45 * ease(c.t / c.time)), N = Math.max(3, Math.round(R * 2.2)); for (let n = 0; n < N; n++) { const x = c.x + ((n + .5) / N * 2 - 1) * R * .9 + .12 * Math.sin(slow * 2 + n * 2), y = [.34, 1.02, .66, 1.36][n % 4] + .10 * Math.sin(slow * 3 + n); pour(x - .34, y, x + .34, y + .05 * Math.sin(n), .27 + .06 * Math.sin(n * 2.3 + slow), { heat: .98 * l, front: .42, rows: n % 2 ? .6 : .25, vx: .5 * Math.sin(slow + n), vy: .55, swirl: n % 2 ? 1.6 : -1.6, k: .10, rag: .5 }); }
        light(c.x, .9, .6, GLOW, .25 * k); continue;
      }
      for (let n = 0; n < 8; n++) { const a = n / 8 * 6.2832 + slow * (n % 2 ? 1 : -.8), q = .62 + .20 * Math.sin(slow * 1.7 + n * 2.1), x = c.x + Math.cos(a) * R * q * .92, y = Math.max(.18, 1.02 + Math.sin(a) * 1.05 * (q + .2)); pour(x - .22, y, x + .22, y + .06, .40 + .14 * Math.sin(n * 1.9 + slow * 2), { heat: 1.02 * k, front: .46, rows: n % 2 ? .55 : .2, vx: -Math.sin(a) * .7 * (n % 2 ? 1 : -1), vy: .55 + Math.cos(a * 2 + slow) * .3, swirl: n % 2 ? 1.3 : -1.3, k: .08, rag: .55 }); }
      pour(c.x - R * .55, .55, c.x + R * .55, .75, .50, { heat: .85 * k, front: .4, rows: .6, k: .04, rag: .6, glow: .20 * (1 - ease(c.t / 60)) });
      for (const s of [-1, 1]) pour(c.x + s * R * .8, .16, c.x + s * R * 1.02, .14, .24, { heat: .85 * k, front: .7, rows: .8, vx: s * 1.2, vy: .5, k: .12, rag: .6 });
      light(c.x, 1.4, .8, GLOW, .45 * k); if (many(.22 * k, dt)) sparks(c.x, .8, 1, R * .7, .6, 1);
    }
  }

  // ---------- on the lens: whoever stands in the smoke has it all over their screen ----------
  let see = 0, eyesIn = 0; const lens = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uM: { value: haze() }, uTime: SHARED.uTime, uSee: { value: 0 }, uAsp: { value: 1.6 }, uDense: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime,uSee,uAsp,uDense;
// thin veils that drift by: haze bent by haze, no edges and no shadows, so that you look right through it
void main(){float t=uTime;vec2 q=mat2(.82,.57,-.57,.82)*vec2(v.x*uAsp,v.y)*.25,q2=mat2(.34,-.94,.94,.34)*q;
vec2 w=texture2D(uM,q2*.8+vec2(t*.010,-t*.016)).xy-.5,r=texture2D(uM,q*1.1+w*.75+vec2(-t*.014,-t*.022)+.4).yz-.5;
float a=texture2D(uM,q2*1.05+r*.85+vec2(t*.016,-t*.030)).x,b=texture2D(uM,q*1.8+r*1.15+w*.5+vec2(-t*.024,-t*.055)+.7).z,veil=smoothstep(.34,.70,a),thread=smoothstep(.46,.66,b)*smoothstep(.36,.56,a);
float rim=smoothstep(.35,1.35,length(v*vec2(.86,.95))),low=smoothstep(.9,-1.,v.y),k=.09+veil*.44+thread*.32;k*=.74+.42*rim+.20*low;k*=smoothstep(0.,1.,uSee*1.8-.8*(1.-veil));
vec3 C=mix(vec3(.13,.121,.155),vec3(.42,.40,.475),clamp(veil*.55+thread*.6,0.,1.));
float al=min(k*uDense,.62);if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); lens.frustumCulled = false; lens.renderOrder = 999; lens.visible = false; scene.add(lens);
  function drawLens(dt, aspect) { see += (eyesIn - see) * Math.min(1, dt * (eyesIn > see ? 6 : 2.6)); if (!eyesIn && see < .02) see = 0; lens.visible = see > 0; lens.material.uniforms.uSee.value = see; lens.material.uniforms.uAsp.value = aspect; }

  // ---------- him, made of smoke ----------
  const ghosts = []; const people = [];
  /** Builds them, once there is someone who needs them. */
  function ready() { while (ghosts.length < 4) ghosts.push(new Ghost(scene)); }
  const parts = make(4, () => ({ x: {} }));
  function drawPhantoms(w, dt) {
    for (let i = 0; i < 3; i++) {
      const p = w.phantoms[i], g = ghosts[i]; if (!p) { g.root.visible = false; g.key2 = ''; continue; }
      const hit = p.n ? 8 : ABILITIES.phantom.lock, step1 = [1, 2, 7, 3][p.n], f = Object.assign(standing(p.x, p.face), { state: 'attack', t: p.t, move: { kind: 'punch', step: step1, startup: hit, active: 4, recovery: 16 }, hitN: p.n }), key = p.by + ':' + p.n + ':' + p.face + ':' + p.x.toFixed(2); if (key !== g.key2) { g.key2 = key; g.anim = ''; g.yaw = undefined; g.sg = 0; g.turn = 1; parts[i].x = {}; }
      g.show(f, dt, p.x, p.y); const k = ease(p.t / (p.n ? 6 : 10)) * (1 - ease((p.t - hit - 3) / 9)), go = p.t > hit + 2; g.there(k); g.root.updateMatrixWorld(true);
      if (!go) { cloak(g, .9 * (1 - k * .7), { vx: p.face * 1.2, vy: 1.4, front: .30 * (1 - k) }); pour(p.x, p.y + 1, p.x, p.y + 1.1, .9, { heat: 0, radial: -5, swirl: p.face * 5, k: .5 }); } else if (p.t < hit + 15) cloak(g, .8 * (1 - ease((p.t - hit - 3) / 13)), { vx: p.face * 3.2, vy: 1.4, front: .15 });
      const S = (p.n % 2 ? near : far)(g); for (const j of p.n === 2 ? ['fistR', 'fistL'] : ['fist' + S, 'fa' + S]) if (p.t > hit - 5 && p.t < hit + 6) swipe(parts[i], g, j, .11, { heat: .95, front: .5, glow: .12 }); light(p.x, p.y + 1.3, 1, EMBERS, .5 * k);
    }
  }
  const lands = make(1, circle); for (const c of lands) for (const m of [c.rim, c.fill]) { m.renderOrder = 7.5; m.material.depthTest = false; }
  function drawGiant(w, dt) {
    const g = ghosts[3], q = w.titan, U = ULTS.titan, m = parts[3], c = lands[0]; if (!q) { g.root.visible = false; c.g.visible = false; look(2, 0, 0, 1, 0); m.x = {}; g.anim = ''; g.yaw = undefined; return; }
    const f = w.f[q.by], t = q.out ? U.land + q.out : f.t, up = ease((t - U.rise) / 46), gone = ease((q.out - 12) / (U.fade - 14)), k = up * (1 - gone), beat = U.blows.reduce((s, [at]) => Math.max(s, 1 - Math.abs(t - at - 5) / 16), 0);
    const mock = Object.assign(standing(q.x, q.face), { state: 'ult', r: { ult: 'colossus' }, t }); g.root.scale.setScalar(BIG); g.show(mock, dt, q.x, -.95 - 4.4 * (1 - up) - .8 * gone); g.root.rotation.y -= q.face * .55 * (1 - .5 * ease(beat)); g.root.position.z = -1.5 + 1.1 * ease(beat); g.root.updateMatrixWorld(true); g.there(k * 1.02, .3, 1.6, BIG, q.x); look(2, g, 0, q.face, k * k, 2.1);
    const lift = 1.6 * (1 - gone); if (k > .04) {      // he grows out of a bank of smoke, and it streams off his shoulders and arms
      for (let n = 0; n < 5; n++) { const a = n / 4 * 2 - 1, wob = Math.sin(clock * 1.3 + n * 2); const lo2 = n % 2; pour(q.x + a * 1.35 - .3, lo2 ? .3 : .55 + .25 * wob, q.x + a * 1.35 + .3, lo2 ? .35 : .75 + .3 * wob, (lo2 ? .42 : .60) + .1 * wob, { heat: (lo2 ? .8 : .95) * k, back: lo2 ? .4 : 1, front: lo2 ? .75 : 0, rows: 0, vx: a * .9, vy: lo2 ? .2 : 1.6, swirl: a * -2.0, k: .10, rag: .5 }); }
      const lo = { back: 1, front: 0, rows: 0 }; limb(g, 'uaR', 'chest', .42, { ...lo, heat: .7 * k, vy: lift, k: .2, rag: .6 }); limb(g, 'uaL', 'chest', .42, { ...lo, heat: .7 * k, vy: lift, k: .2, rag: .6 }); limb(g, 'chest', 'hips', .75, { ...lo, heat: .75 * k, vy: 1.2, k: .1, rag: .6 }); g.world('head', A); pour(A.x - .3, A.y + .55, A.x + .3, A.y + .6, .26, { ...lo, heat: .7 * k, vy: 1.8, k: .3, rag: .6 });
      for (const s of ['R', 'L']) { limb(g, 'fa' + s, 'fist' + s, .34, { ...lo, heat: .85 * k, vy: .8, k: .25, rag: .5 }); if (!q.out) swipe(m, g, 'fist' + s, .55, { back: 1, front: beat > .1 ? .35 : 0, heat: 1.1 * k, glow: .20 * beat, far: 3.4 }); }
      light(q.x + q.face, 3, 1.6, EMBERS, .9 * k); if (many(1.2 * k, dt)) sparks(q.x, 1.5, 1, 1.6, 1.4, 2.4);
    }
    const on = q.at > 0 && !q.out; c.g.visible = on; if (on) { const p = 1 - q.at / U.mark, pulse = .5 + .5 * Math.sin(q.t * (.25 + p * .5)); c.g.position.set(q.to, .02, 0); c.g.scale.set(q.r, 1, Math.min(q.r, 2.3)); c.fill.scale.setScalar(Math.max(.01, p)); c.rim.material.opacity = .65 + .35 * pulse; c.fill.material.opacity = .25 + .28 * p; }
    // before the giant stands there, all the smoke in him goes up
    if (t < U.rise + 40 && !q.out) { const e = 1 - ease((t - U.rise - 20) / 20), x = lerp(f.x, q.x, .5); pour(f.x, f.y + 1.5, x, 2.6, .34, { back: 1, front: .15, heat: 1.0 * e, glow: .12 * e, vx: (q.x - f.x) * 2, vy: 6, k: .5, rag: .4 }); }
  }
  /** The giant's fist comes down. */
  function slam(x, r, last) { roll(x, last ? 4.6 : 2.6, last ? .5 : .36, last ? 1.05 : .85, .15); fan(x, .3, last ? 1.9 : 1.2, { dir: 1.571, spread: 1.5, glow: .6, heat: last ? 1.1 : .9, rows: 0, front: .4 }); sparks(x, .3, last ? 44 : 20, r, .3, last ? 6 : 4, { g: 5 }); }
  /** The bomb goes off. */
  function pop(x, y) { fan(x, y + .1, 2.0, { glow: .55, heat: 1.4, rows: .6, front: .75, len: .22 }); if (y < 1.2) roll(x, 2.5, .45, 1.0, 0); sparks(x, y, 30, .3, .3, 4.5, { g: 4 }); }

  /** One picture of the smoke in the world. */
  function draw(w, dt, golems, hands, aspect = 1.6) {
    clock += dt; now++; step = Math.max(1 / 240, dt); people.length = 0; const own = w.f.some(f => f.id === 'smoke'); if (own) ready();
    w.f.forEach((f, i) => {
      const g = golems[i], m = mem[i], here = g && f.y > -5, me = here && f.id === 'smoke', c = here && f.state === 'ability' ? f.ab : '', s = f.face; let mine = false, eye = 0;
      if (me) {
        const N = near(g), F = far(g);
        if (c === 'rings') { const T = ABILITIES.rings, L = (f.air ? T.air : T).at; if (f.t < L[2] + 6) { mine = true; const k = ease(f.t / 8), S = [N, F, N][Math.max(0, L.findIndex(a => f.t <= a))] || N; arm(g, S, k * .7, { front: .6 }); hands(i, H, S === N ? 'N' : 'F'); pour(H.x, H.y, H.x, H.y, .10 + .07 * k, { heat: 1.0 * k, front: .8, swirl: s * 6, k: .5 }); } }
        else if (c === 'bomb') { const at = f.air ? ABILITIES.bomb.air.at : ABILITIES.bomb.at; if (f.t < at + 6) { mine = true; arm(g, N, ease(f.t / 7) * (f.t < at ? 1 : .5), { front: .6 }); if (f.t < at) { hands(i, H, 'N'); pour(H.x, H.y, H.x, H.y + .05, .15, { heat: 1.1, front: .8, glow: .6 * ease(f.t / at), k: .4 }); light(H.x, H.y, .5, EMBERS, .8); if (many(.8, dt)) sparks(H.x, H.y, 1, .12, .12, 1.4); } } }
        else if (c === 'vapor') { const T = ABILITIES.vapor, at = f.air ? T.air.at : T.go; if (!f.gone && f.t <= at) { mine = true; cloak(g, ease(f.t / at), { front: .45, vx: s * 2 }); } }
        else if (c === 'phantom' && !f.gone && f.t <= ABILITIES.phantom.vanish) { mine = true; const k = ease(f.t / ABILITIES.phantom.vanish); cloak(g, k, { front: .3 + .6 * k, vy: 2.2 }); }
        else if (f.state === 'ult') { const U = ULTS.titan, k = ease(f.t / 14) * (1 - ease((f.t - U.land - 6) / 20)); mine = f.t < 60; if (k > .02) { for (const S of ['R', 'L']) swipe(m, g, 'fist' + S, .14, { heat: 1.0 * k, front: .6 }); if (f.t < 60) { cloak(g, .7 * k * (1 - ease((f.t - 40) / 20)), { vy: 5, front: .25 }); } } }
        else if (f.state === 'attack' && f.t >= f.move.startup * .5 && f.t < f.move.startup + 8) { const S = f.move.step % 2 === 0 ? F : N; mine = true; swipe(m, g, 'fist' + S, .12, { heat: 1.05, front: .7, k: .4 }); limb(g, 'fa' + S, 'fist' + S, .08, { heat: .8, k: .2 }); }                 // his punches leave a streak of smoke
        else if (f.state === 'dash') { mine = true; swipe(m, g, 'chest', .24, { heat: .95, front: .25 }); swipe(m, g, 'hips', .20, { heat: .95, front: .25 }); for (const j of ['ftR', 'ftL']) swipe(m, g, j, .13, { heat: .95 }); }
        if (f.gone && here) {                       // he is smoke: a stream with two eyes in it
          mine = true; const l = m.last && m.last.at > now - 3 ? m.last : { x: f.x, y: f.y }, vx = (f.x - l.x) / step, vy = (f.y - l.y) / step, fast = Math.hypot(vx, vy), n0 = c === 'vapor' ? 1 : .0;
          if (n0) { for (const [n, h, r] of [[0, .32, .24], [1, .82, .32], [2, 1.32, .34], [3, 1.76, .24]]) { const a = Math.sin(clock * 21 + n * 1.9) * .16, b = Math.sin(clock * 21 + n * 1.9 - .8) * .16; pour(l.x, l.y + h + b, f.x, f.y + h + a, r, { heat: 1.35, front: n % 2 ? .95 : .55, vx: vx * .34, vy: vy * .34 + a * 14, k: .75, rag: .25 }); } pour(f.x, f.y + 1.1, f.x + Math.sign(vx) * .25, f.y + 1.1, .56, { heat: 1.3, front: .8, vx: vx * .4, vy: vy * .4, k: .6, rag: .3 }); eye = fast > 1 || f.air ? 1 : .6; light(f.x, f.y + 1.2, .9, GLOW, .7); if (many(1.4, dt)) sparks(f.x, f.y + 1, 1, .3, .6, 1, { vx: -vx * .05 }); }
          m.last = { x: f.x, y: f.y, at: now };
        } else m.last = null;
        if (m.form > 0) { m.form -= dt / .26; mine = true; const k = clamp(m.form, 0, 1); cloak(g, .95 * k, { front: .25 + .5 * k, vx: m.wind * 3 * k, vy: 1 }); if (k > .5) pour(f.x, f.y + 1, f.x, f.y + 1.1, 1, { heat: 0, radial: -5, swirl: m.wind * 5, k: .5 }); }          // and he comes together again
        if (f.veil && !f.gone && f.hp > 0) eye = Math.max(eye, .9); if (!f.gone && many(f.state === 'idle' ? .16 : .08, dt)) { const j = Math.random() < .5 ? 'uaR' : 'uaL'; g.world(j, H); wisp(H.x + rnd(-.1, .1), H.y + .12, rnd(.10, .17), { alpha: .34 }); }
      }
      m.eye += (eye - m.eye) * Math.min(1, dt * 14); if (me) { if (f.gone) look(i, f.x, f.y + 1.52, s, m.eye, 1.25); else look(i, g, 0, s, m.eye * (f.veil ? 1 : 0), .8); } else look(i, 0, 0, 1, 0);
      // smoke in their lungs: they cough it out
      m.b += ((f.choke > 0 ? Math.min(1, f.choke / 24) : 0) - m.b) * Math.min(1, dt * 7); if (here && m.b > .05 && f.hp > 0) { const puffing = Math.sin(clock * 8 + i * 2) > .2 ? 1 : .15; if (many(.42 * m.b * puffing, dt)) { g.world('head', H); wisp(H.x + s * .16, H.y + .02, rnd(.07, .12), { z: H.z + .25, vx: s * rnd(.5, 1.3), vy: rnd(.1, .6), life: rnd(.5, .9), alpha: .55 }); } }
      people.push({ x: g?.root.position.x ?? f.x, y: f.y + 1.0, k: here && !mine && !f.gone ? .8 : 0 });
    });
    drawRings(w); drawBombs(w, dt); drawClouds(w, dt); if (ghosts.length) { drawPhantoms(w, dt); drawGiant(w, dt); } drawBursts(dt); drawLens(dt, aspect); body.step(dt, people);
  }
  /** He is there again. */
  function form(i, dir = 0) { mem[i].form = 1; mem[i].wind = dir; }
  /** Loose puffs, for small hits. */
  function puff(x, y, n, speed = 3, o = {}) { for (let i = Math.round(n * flow.amount); i--;) { const a = o.dir === undefined ? rnd(0, 6.283) : o.dir + rnd(-1, 1) * (o.spread ?? .8), k = speed * rnd(.2, 1); wisp(x + rnd(-.12, .12), y + rnd(-.12, .12), rnd(.10, .22) * (o.size ?? 1), { z: rnd(-.1, .35), vx: Math.cos(a) * k, vy: Math.sin(a) * k + .3, alpha: .6 }); } }
  function reset() { for (const q of [...booms, ...waves]) { q.t = 9; q.len = 1; } mem.forEach(m => { Object.assign(m, { x: {}, b: 0, form: 0, eye: 0, last: null }); }); parts.forEach(p => { p.x = {}; }); ghosts.forEach(g => { g.root.visible = false; g.key2 = ''; g.anim = ''; g.yaw = undefined; }); eyes.forEach(e => { e.g.visible = false; }); for (const m of [...hoops, ...shells, lens]) m.visible = false; see = 0; lands[0].g.visible = false; body.reset(); }
  return { draw, reset, fan, roll, slam, pop, form, puff, sparks, ready, body, set eyes(k) { eyesIn = k; }, get see() { return see; }, set flat(on) { lens.material.uniforms.uDense.value = on ? 1.15 : 1; } };
}
