// The Ice powers: icicles, the prison, the line of spikes and the Ice Quake. The Blizzard is in snow.js. Rules in sim.js, numbers in data.js.
// All the ice is cut like crystal: flat sides, bright edges, and frost and cracks inside.
import * as THREE from 'three';
import { ABILITIES, RULES, STAGE } from './data.js';
import { MIST, SNOW, GLINT, noise, soft } from './flow.js';
import { SHARED } from './golem.js';
import { floorAt, ground } from './stage.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u, 0, 1)) ** 3, back = u => { u = clamp(u, 0, 1); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; }, many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), TAU = 6.28319, COLD = '#a8e6ff';
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// ---------- cutting the crystals ----------
/** Turns flat faces (lists of corners) into a mesh that knows how far every spot is from the nearest edge. */
function cut(faces) {
  const P = [], N = [], E = [], a = V(), b = V(), n = V(), m = V(), t = V();
  for (const f of faces) {
    m.set(0, 0, 0); f.forEach(p => m.add(p)); m.divideScalar(f.length); n.set(0, 0, 0); f.forEach((p, i) => { a.copy(p).sub(m); b.copy(f[(i + 1) % f.length]).sub(m); n.add(t.crossVectors(a, b)); }); n.normalize();
    f.forEach((p, i) => { const q = f[(i + 1) % f.length], len = a.copy(q).sub(p).length() || 1, h = t.crossVectors(a, b.copy(m).sub(p)).length() / len; for (const [v, e] of [[p, 0], [q, 0], [m, h]]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); E.push(e); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); return g;
}
/** Rings of corners, joined into sides. ends: a point, or null for a flat lid. */
function lathe(rings, top, bottom) {
  const F = [], n = rings[0].length; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]]); }
  const hi = rings.at(-1), lo = rings[0]; for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (top) F.push([hi[i], hi[k], top]); if (bottom) F.push([lo[k], lo[i], bottom]); } if (!top) F.push([...hi]); if (!bottom) F.push([...lo].reverse()); return F;
}
/** A crystal that stands on the floor: six sides, one of its shoulders higher than the others. 1 m tall, about .5 wide. */
function crystal(seed) { const R = dice(seed), n = 6, ring = (y, r, tilt = 0) => many2(n, i => { const a = (i + R() * .35) / n * TAU; return new THREE.Vector3(Math.cos(a) * r, y + Math.cos(a - seed) * tilt, -Math.sin(a) * r); }), base = ring(0, .25), wide = base.map(p => new THREE.Vector3(p.x * 1.08, .22 + R() * .1, p.z * 1.08)), up = base.map(p => new THREE.Vector3(p.x * .80, .70 + (p.x + p.z) * .45 + R() * .05, p.z * .80)); return cut(lathe([base, wide, up], new THREE.Vector3(.03, 1, -.02), null)); }
/** A spike: wide at the foot, sharp at the top, and a little crooked. 1 m tall, .25 to each side at the foot. Only the long ridges shine: with every edge lit it looks like tiles. */
export function thorn(seed) {
  const R = dice(seed), n = 6, a0 = many2(n, i => (i + (R() - .5) * .55) / n * TAU), side = a0.map(() => .84 + R() * .30), ring = (y, r, t = 0) => a0.map((a, i) => { const k = r * side[i] * (.94 + R() * .12); return new THREE.Vector3(Math.cos(a) * k + .06 * y * y, y + (R() - .5) * t, -Math.sin(a) * k); });
  const rows = [ring(0, .25), ring(.22, .222, .16), ring(.58, .128, .22)], top = new THREE.Vector3(.08, 1, .01), P = [], N = [], E = [], a = V(), b = V(), m = V();
  const tri = (...q) => { a.copy(q[1][0]).sub(q[0][0]); b.copy(q[2][0]).sub(q[0][0]); a.cross(b).normalize(); for (const [v, e] of q) { P.push(v.x, v.y, v.z); N.push(a.x, a.y, a.z); E.push(e); } };
  for (let i = 0; i < n; i++) { const k = (i + 1) % n, mid = r => r[i].clone().lerp(r[k], .5), wide = r => r[i].distanceTo(r[k]) / 2; for (let j = 0; j < rows.length; j++) { const lo = rows[j], hi = rows[j + 1], M = [mid(lo), wide(lo)]; if (!hi) { tri([lo[i], 0], M, [top, 0]); tri(M, [lo[k], 0], [top, 0]); continue; } const H = [mid(hi), wide(hi)]; tri([lo[i], 0], M, H); tri([lo[i], 0], H, [hi[i], 0]); tri(M, [lo[k], 0], [hi[k], 0]); tri(M, [hi[k], 0], H); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); return g;
}
/** An icicle: it points along +x, 1 m long. */
export function icicle(seed) { const R = dice(seed), n = 5, ring = (x, r) => many2(n, i => { const a = i / n * TAU + R() * .3; return new THREE.Vector3(x, Math.cos(a) * r * (.85 + R() * .3), Math.sin(a) * r * (.85 + R() * .3)); }); return cut(lathe([ring(-.34, .06), ring(-.16, .105), ring(.10, .078)], new THREE.Vector3(.66, 0, 0), new THREE.Vector3(-.5, 0, 0))); }
/** The block around someone who is frozen: rough, eight-sided, a little wider at the bottom. */
function slab() { const R = dice(77), n = 8, a0 = many2(n, i => (i + (R() - .5) * .5) / n * TAU), ring = (y, r, j, lift = 0) => a0.map((a, i) => new THREE.Vector3(Math.cos(a) * r * (1 + (R() - .5) * j), y + (R() - .5) * lift, -Math.sin(a) * r * .78 * (1 + (R() - .5) * j))); return cut(lathe([ring(-.04, .92, .1), ring(.50, .98, .14, .3), ring(1.40, 1.00, .14, .3), ring(2.02, .80, .16, .3)], new THREE.Vector3(.14, 2.50, .05), null)); }
function chipGeo() { const R = dice(31), v = [[1, 0, 0], [-.8, .1, .3], [0, .9, .1], [.1, -.8, -.2], [.1, .1, .8], [-.1, 0, -.9]].map(p => new THREE.Vector3(...p).multiplyScalar(.5 * (.7 + R() * .6))), T = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]; return cut(T.map(t => t.map(i => v[i]))); }

// ---------- what it looks like ----------
/** clear: how much you see through the middle of a side. side: which sides to draw. */
export function iceMat({ clear = .12, side = THREE.FrontSide, solid = true, glow = 0 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: solid, side, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector4(0, 1, 0, glow) }, uClear: { value: clear } },
    vertexShader: `attribute float aE;varying vec3 vN,vP,vO,vI;varying float vE;void main(){vec3 p=position,n=normal;vO=position;vI=vec3(0.,0.,0.);float s=1.;
#ifdef USE_INSTANCING
mat3 m=mat3(instanceMatrix);vec3 q=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));p=(instanceMatrix*vec4(p,1.)).xyz;n=m*(n/max(q,vec3(1e-6)));s=sqrt((q.x+q.y+q.z)/3.);vO*=sqrt(q);vO+=instanceMatrix[3].xyz*.37;
#endif
#ifdef USE_INSTANCING_COLOR
vI=instanceColor;
#endif
vE=aE*s;vN=normalMatrix*n;vec4 w=viewMatrix*modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*w;}`,
    fragmentShader: `varying vec3 vN,vP,vO,vI;varying float vE;uniform sampler2D uN,uM;uniform float uTime,uClear;uniform vec4 uK;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 e=normalize(-vP);float nv=clamp(dot(n,e),0.,1.),f=pow(1.-nv,2.6);vec3 r=reflect(-e,n);float crack=max(uK.x,vI.r);
vec2 a=vec2(vO.x+vO.z*.7,vO.y)*.42,b=a+(e.xy-n.xy*.6)*.09;vec4 N1=texture2D(uN,a*1.1),N2=texture2D(uN,b*.8+.31);float big=texture2D(uM,b*.55).x;
float lam=clamp(dot(n,normalize(vec3(-.45,.75,.55)))*.5+.5,0.,1.),low=clamp(dot(n,normalize(vec3(.7,-.2,.4)))*.5+.5,0.,1.);
vec3 C=mix(vec3(.006,.075,.26),vec3(.045,.30,.66),smoothstep(.25,.80,lam*.85+(big-.5)*.5));C=mix(C,vec3(.24,.62,.92),smoothstep(.72,1.12,lam*.85+(N2.x-.5)*.6));C+=vec3(.02,.10,.18)*low*low;
float vein=pow(max(0.,1.-abs(N2.y-.5)*2.6),22.)*.42,frost=smoothstep(.66,.95,N1.z*.65+big*.45);C=mix(C,vec3(.55,.82,.96),clamp(vein+frost*.35,0.,.7));
float web=0.;if(crack>.01){vec2 q=a*1.9;float c1=abs(texture2D(uM,q).y-.5),c2=abs(texture2D(uM,q*1.7+.4).z-.5),c3=abs(texture2D(uN,a*.9+.2).w-.5);web=max(max(smoothstep(.030,.004,c1),smoothstep(.034,.004,c2)*step(.34,crack)),smoothstep(.035,.004,c3)*step(.67,crack));C=mix(C,vec3(1.05,1.18,1.25),web*.9);}
float edge=1.-smoothstep(.004,.022,vE),haze=1.-smoothstep(.0,.11,vE);C=mix(C,vec3(.72,.95,1.08),max(edge*.88,max(haze*.22,f*.34)));
float s=pow(max(0.,dot(r,normalize(vec3(-.45,.72,.52)))),44.)*1.9+pow(max(0.,dot(r,normalize(vec3(.62,.35,.64)))),24.)*.5;C+=s;C+=vec3(.25,.55,.75)*(uK.w+vI.b);
float al=clamp(1.-uClear*(1.-max(max(edge,f*.9),max(web,vein+frost*.3)))+s,0.,1.)*uK.y;if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** Frost that has crept over the floor: feathery at the rim, with bright needles in it. k: x how far it has grown (0 to 1), y alpha, z seed, w how white */
const FROST = `float grow(vec2 v,float seed){float a=atan(v.y,abs(v.x)+abs(v.y)<1e-4?1.:v.x)/6.28319;return 1.-length(v)+(texture2D(uM,vec2(a*2.+seed,seed*1.7)).x-.5)*.34+(texture2D(uN,vec2(a*3.,seed+.3)).y-.5)*.26;}
vec4 frost(vec2 v,vec2 w,vec4 k){float d=grow(v/max(k.x,.01),k.z);vec4 n=texture2D(uN,w*.21+k.z),m=texture2D(uN,w*.52-k.z);float g=abs(n.x-.5),h=abs(m.y-.5),needle=pow(max(0.,1.-g*4.6),6.)+pow(max(0.,1.-h*4.6),7.)*.7,in1=smoothstep(.0,.16,d),rim=smoothstep(.0,.05,d)*(1.-smoothstep(.06,.24,d));
vec3 C=mix(vec3(.05,.27,.56),vec3(.36,.70,.92),clamp(n.z*.8+needle*.4,0.,1.));C=mix(C,vec3(.80,1.0,1.10),clamp(needle*.7+rim*.8+k.w,0.,1.));return vec4(C,clamp(in1*(.30+.26*n.w+.5*needle)+rim*.5+k.w*in1*.5,0.,.94)*k.y);}`;
const EDGES = `if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;`;
function frostMat(many) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uF: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: `varying vec2 v;varying vec3 vW;varying vec4 vK;uniform vec4 uF;void main(){v=position.xz;vec4 w=vec4(position,1.);vK=uF;
#ifdef USE_INSTANCING
w=instanceMatrix*w;vK=vec4(instanceColor,0.);
#endif
w=modelMatrix*w;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 v;varying vec3 vW;varying vec4 vK;uniform sampler2D uN,uM;${FROST}
void main(){${EDGES}vec4 c=frost(v,vW.xz,vK);if(c.a<.01)discard;gl_FragColor=c;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

export function makeIce(scene, flow) {
  const { add, many, light, shine } = flow, O = new THREE.Object3D(), C = new THREE.Color(), H = V(), P = V(), X = new THREE.Vector3(1, 0, 0), D = V(), Q = new THREE.Quaternion(); let clock = 0;
  const each = (g, mat, n, order) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.renderOrder = order; m.setColorAt(0, C.setRGB(0, 0, 0)); m.count = 0; m.visible = false; scene.add(m); return { m, n: 0, max: n }; };
  /** Draws one more of something, this frame. a, b, c: what the shader should know about it. */
  const put = (L, a = 0, b = 0, c = 0) => { if (L.n >= L.max) return; O.updateMatrix(); L.m.setMatrixAt(L.n, O.matrix); L.m.setColorAt(L.n++, C.setRGB(a, b, c)); }, send = L => { L.m.count = L.n; L.m.visible = L.n > 0; if (L.n) { L.m.instanceMatrix.needsUpdate = L.m.instanceColor.needsUpdate = true; } L.n = 0; };
  const solid = iceMat({ clear: .10 }), cry = many2(3, i => each(crystal([5, 23, 71][i]), solid, 44, 2)), ici = each(icicle(9), iceMat({ clear: .04, glow: .10 }), 72, 2), chips = each(chipGeo(), solid, 150, 2), floor = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), track = each(floor, frostMat(true), 36, 1), spikes = many2(2, i => each(thorn([13, 41][i]), solid, 110, 2)), LEAN = new THREE.Euler();
  const spike = (i, x, y, z, r, h, tilt = 0, lean = 0, turn = 0, crack = 0, glow = 0) => { if (h < .02) return; O.position.set(x, y, z); O.rotation.set(lean, turn, tilt); O.scale.set(r / .25, h, r / .25); put(cry[i % 3], crack, 0, glow); };

  /** A big spike. tilt: how far it leans to the left (+) or right (-), lean: toward the camera, turn: around itself, before it leans. */
  const stab = (i, x, y, z, r, h, tilt = 0, lean = 0, turn = 0, crack = 0, glow = 0) => { if (h < .03) return; O.position.set(x, y, z); O.quaternion.setFromEuler(LEAN.set(lean, turn, tilt, 'ZXY')); O.scale.set(r / .25, h, r / .25); put(spikes[i % 2], crack, 0, glow); };

  // ---------- small stuff ----------
  const snow = (x, y, z, vx, vy, vz, size, life, o = {}) => add(SNOW, x, y, z, vx, vy, vz, size, life, { drag: 1.2, g: 1.2, turb: 3, heat: rnd(.2, 1), ...o });
  const glint = (x, y, z = .3, size = .16, life = .4, vx = 0, vy = 0) => add(GLINT, x, y, z, vx, vy, 0, size * rnd(.6, 1.3), life * rnd(.7, 1.3), { alpha: .9 });
  const mist = (x, y, z, vx, vy, size, life, alpha = .45) => add(MIST, x, y, z, vx, vy, 0, size, life, { grow: 2.1, drag: 1.7, alpha });
  /** Snow and sparkles, thrown out of a spot. */
  function puff(x, y, n, speed = 4, o = {}) {
    const go = () => o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .8), w = o.wide ?? .15, t = o.tall ?? .15, k = o.size ?? 1;
    for (let i = Math.round(n * 1.4 * flow.amount); i--;) { const a = go(), s = speed * rnd(.2, 1.2); snow(x + rnd(-1, 1) * w, y + rnd(-1, 1) * t, rnd(-.4, .5), Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .6), rnd(-.5, .6) * s, k * rnd(.018, .05), rnd(.35, .95), { stretch: .10, g: 5, floor: 1 }); }
    for (let i = Math.ceil(n * .28 * flow.amount); i--;) glint(x + rnd(-1, 1) * (w + .3), y + rnd(-1, 1) * (t + .3), rnd(.1, .6), .15 * k, .4, rnd(-1, 1), rnd(-.5, 1)); for (let i = Math.ceil(n * .14 * flow.amount); i--;) { const a = go(), s = speed * rnd(.1, .35); mist(x + rnd(-1, 1) * w, y + rnd(-1, 1) * t, rnd(-.2, .3), Math.cos(a) * s, Math.sin(a) * s + .2, k * rnd(.28, .55), rnd(.5, 1)); }
  }
  const CH = many2(150, () => ({ life: 0, q: new THREE.Quaternion(), w: V() })); let cn = 0;
  /** Broken ice: it flies, bounces and comes to rest. long: how many of them are whole icicles. */
  function debris(x, y, n, speed = 5, o = {}) {
    for (let i = Math.round(n * Math.min(1, .4 + flow.amount * .6)); i--;) { const c = CH[cn = (cn + 1) % CH.length], a = o.dir === undefined ? rnd(.1, 3.04) : o.dir + rnd(-1, 1) * (o.spread ?? .8), s = speed * rnd(.3, 1.15), z = o.deep ?? .5; Object.assign(c, { x: x + rnd(-1, 1) * (o.wide ?? .2), y: y + rnd(-1, 1) * (o.tall ?? .2), z: rnd(-1, 1) * z, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.4, vz: rnd(-.6, .7) * s, size: (o.size ?? 1) * rnd(.07, .26), life: rnd(.8, 1.7) * (o.keep ?? 1), long: Math.random() < (o.long ?? .2) }); c.q.random(); c.w.set(rnd(-10, 10), rnd(-10, 10), rnd(-10, 10)); }
  }
  function drawChips(dt) {
    for (const c of CH) {
      if (c.life <= 0) continue; c.life -= dt; c.vy -= 15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const g = c.size * .4 + ground(c.x, c.z); if (c.y < g && c.y > g - .4 && floorAt(c.x, c.z)) { c.y = g; c.vy *= -.32; c.vx *= .68; c.vz *= .68; c.w.multiplyScalar(.55); }
      const s = c.w.length(); if (s > .05) c.q.premultiply(Q.setFromAxisAngle(D.copy(c.w).divideScalar(s), s * dt)); O.position.set(c.x, c.y, c.z); O.quaternion.copy(c.q); const k = c.size * Math.min(1, c.life * 4) * (c.long ? 2.6 : 1.5); O.scale.setScalar(k); put(c.long ? ici : chips);
    }
  }

  // ---------- icicles ----------
  const SN = 90, tails = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(-.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertexShader: 'varying vec2 v;varying float k;void main(){v=uv;k=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;varying float k;void main(){float y=abs(v.y-.5)*2.,w=mix(.10,1.,v.x*v.x),a=(1.-smoothstep(w*.25,w,y))*pow(max(v.x,0.),1.5)*k,c=1.-smoothstep(0.,w*.45,y);gl_FragColor=vec4(mix(vec3(.20,.62,1.),vec3(1.05,1.2,1.3),c)*a,a*.55);}' }), SN), TL = { m: tails, n: 0, max: SN }; tails.frustumCulled = false; tails.renderOrder = 5; tails.setColorAt(0, C.setRGB(0, 0, 0)); tails.count = 0; scene.add(tails);
  function flying(x, y, z, a, size, spin, tail = 0, glow = .1) { O.position.set(x, y, z); O.quaternion.setFromAxisAngle(D.set(0, 0, 1), a).multiply(Q.setFromAxisAngle(X, spin)); O.scale.set(size, size * 1.15, size * 1.15); put(ici, 0, 0, glow); if (tail > .05) { O.position.set(x - Math.cos(a) * size * .1, y - Math.sin(a) * size * .1, z); O.rotation.set(0, 0, a); O.scale.set(tail, size * .34, 1); put(TL, Math.min(1, tail)); } }
  function drawShards(w, dt) {
    w.shards.forEach((b, i) => { const a = Math.atan2(b.vy, b.vx), z = (b.n % 2 ? .12 : -.08) * b.n; flying(b.x, b.y, z, a, b.air ? .74 : .82, clock * 9 + i * 2, Math.min(1.5, b.t * .16)); for (let n = many(.45, dt); n--;) snow(b.x - Math.cos(a) * .3, b.y - Math.sin(a) * .3, z, b.vx * 14 + rnd(-.4, .4), b.vy * 14 + rnd(-.4, .4), 0, rnd(.012, .03), rnd(.25, .5), { g: 2 }); if (many(.10, dt)) glint(b.x, b.y, z + .1, .13, .3); });
    if (w.shards[0]) { const b = w.shards[w.shards.length >> 1]; light(b.x, b.y, .8, COLD, .5); shine(b.x, 1.5, COLD, .08); }
    w.f.forEach(f => {                              // they grow in the air in front of him, and then they are off
      if (f.state !== 'ability' || f.ab !== 'shards') return; const S = ABILITIES.shards, A = f.air ? S.air : S; if (f.t > A.at) return; const g = back((f.t - 2) / (A.at - 3));
      for (let n = 0; n < A.n; n++) { const u = n / (A.n - 1) - .5, an = A.aim + .06 + u * A.fan * (f.air ? 1 : 1.5), c = Math.cos(an), s = Math.sin(an), pull = -.22 * ease((f.t - A.at + 5) / 5), R = .95 + pull; flying(f.x + f.face * (f.air ? c * R : .20 + c * R), f.y + (f.air ? 1.1 : 1.3) + s * R + (f.air ? 0 : u * 1.1), n % 2 ? .22 : .05, Math.atan2(s, c * f.face), .8 * Math.max(.01, g), n * 1.3 + clock * 2, 0, .1 + .25 * (f.t / A.at)); }
      for (let n = many(2.2, dt); n--;) { const a = rnd(0, TAU), d = rnd(.5, 1); snow(f.x + f.face * .9 + Math.cos(a) * d, f.y + 1.3 + Math.sin(a) * d, rnd(-.2, .4), -Math.cos(a) * 3, -Math.sin(a) * 3, 0, rnd(.012, .03), .22, { drag: 0, g: 0 }); } light(f.x + f.face, f.y + 1.4, .8, COLD, .7);
    });
  }

  // ---------- frost on the floor, the prison, and whoever is stuck in it ----------
  const disc = many2(4, () => { const m = new THREE.Mesh(floor, frostMat()); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; scene.add(m); return m; }); let dn = 0;
  function sheet(x, r, deep, k, alpha, white = 0) { const m = disc[dn++]; if (!m) return; m.visible = true; m.position.set(x, .014 + dn * .001, 0); m.scale.set(r, 1, deep); m.material.uniforms.uF.value.set(k, alpha, (x * 7.13 + 40) % 1, white); }
  const block = slab(), cages = many2(2, () => { const g = new THREE.Group(), inner = new THREE.Mesh(block, iceMat({ clear: .66, side: THREE.BackSide, solid: false })), outer = new THREE.Mesh(block, iceMat({ clear: .70, solid: false })); inner.renderOrder = 2.1; outer.renderOrder = 3; g.add(inner, outer); g.visible = false; scene.add(g); return { g, inner, outer, k: 0, x: 0, y: 0, jolt: 0, seen: 0 }; });
  function drawCages(w, dt) {
    w.f.forEach((f, i) => {
      const c = cages[i], on = f.state === 'frozen'; if (!on) { if (c.k > 0) { c.k = 0; c.g.visible = false; } return; }
      if (!c.k) c.seen = 0; c.k = Math.min(1, c.k + dt / .13); if (f.cracks !== c.seen) { c.seen = f.cracks; c.jolt = 1; } c.jolt *= Math.exp(-9 * dt); const u = back(c.k), left = (f.hold - f.t - f.thaw) / 26, shiver = (left < 1 ? .012 * (1 - left) : 0) + c.jolt * .05; c.x = f.x; c.y = f.y;
      c.g.visible = true; c.g.position.set(f.x + rnd(-1, 1) * shiver, f.y, 0); c.g.rotation.y = i * 1.3 + .4; c.g.scale.set(.9 + .1 * u, Math.max(.02, u), .9 + .1 * u); const crack = Math.min(1, f.cracks * .34 + (left < 1 ? .5 * (1 - Math.max(0, left)) : 0)); for (const m of [c.inner, c.outer]) { m.material.uniforms.uK.value.x = crack; m.material.uniforms.uK.value.w = c.jolt * .5; }
      for (let n = 0; n < 7; n++) { const a = n / 7 * TAU + i + .5, s = ((n * 37) % 11) / 11; spike(n, f.x + Math.cos(a) * .92, f.y - .03, Math.sin(a) * .66, .13 + .08 * s, (.34 + .5 * s) * u, -Math.cos(a) * .42, Math.sin(a) * .42, n * 2, crack * .8); }
      if (f.y < .4) sheet(f.x, 1.7, 1.2, Math.min(1, .3 + c.k), .9); if (many(.18, dt)) glint(f.x + rnd(-.7, .7), f.y + rnd(.2, 2.3), .7, .2, .5); for (let n = many(.35, dt); n--;) mist(f.x + rnd(-.8, .8), f.y + rnd(0, .4), rnd(.2, .8), rnd(-.3, .3), rnd(-.1, .15), rnd(.2, .4), 1.1, .30); light(f.x, f.y + 1.2, 1, COLD, .45);
    });
    w.prisons.forEach(q => {                       // the cold closes in; if it caught nobody, the crystals come up anyway
      const A = ABILITIES.prison, T = A.at - A.mark; if (q.up && q.got) return;
      if (!q.up) { const u = q.t / T; sheet(q.x, 1.25, .95, .25 + .75 * ease(u), .95, u * .25); for (let n = 0; n < 9; n++) { const a = n / 9 * TAU + q.t * .05, R = 1.5 - .62 * ease(u); spike(n, q.x + Math.cos(a) * R, 0, Math.sin(a) * R * .72, .07, .34 * out3(u * 1.4) * (.7 + (n % 3) * .3), Math.cos(a) * .5, -Math.sin(a) * .5, n, 0, .2 * u); } for (let n = many(2.4, dt); n--;) { const a = rnd(0, TAU), d = rnd(1.2, 2); snow(q.x + Math.cos(a) * d, rnd(.05, 1.6), Math.sin(a) * d * .7, -Math.cos(a) * 4 - Math.sin(a) * 3, rnd(-.4, .8), -Math.sin(a) * 3 + Math.cos(a) * 2, rnd(.015, .035), rnd(.2, .35), { drag: 0, g: 0, stretch: .12 }); } light(q.x, .8, 1, COLD, .3 + .5 * u); return; }
      const k = back(q.up / 6) * (1 - ease((q.up - 22) / 16)); for (let n = 0; n < 9; n++) { const a = n * 2.4, R = n ? .28 + (n % 4) * .17 : 0, h = n ? 1.5 - R * 1.1 : 2.1; spike(n, q.x + Math.cos(a) * R, -.02, Math.sin(a) * R * .8, .22 - R * .06, h * k, -Math.cos(a) * R * .55, Math.sin(a) * R * .55, n * 1.7); } sheet(q.x, 1.5, 1.1, 1, Math.min(1, k)); light(q.x, 1, 1, COLD, .5 * k);
    });
  }

  // ---------- the line of spikes, and the ones all around him ----------
  /** A bunch of small ones at the foot of a big one. They grow a moment later. */
  function bunch(n, x, z, r, h, u, tilt, seed, glow) { for (let k = 0; k < 4; k++) { const a = seed * 1.7 + k * 1.9, q = ((seed * 13 + k * 29) % 17) / 17, side = Math.cos(a), deep = Math.sin(a); stab(n + k, x + side * r * 1.15, -.04, z + deep * r * .95, r * (.34 + .18 * q), h * (.20 + .24 * q) * u, tilt * .8 - side * .30, deep * .34, a, 0, glow); } }
  const drawLines = (w, dt) => w.lines.forEach(l => {
    if (l.ab !== 'glacier') return; const S = ABILITIES.glacier.stay;
    for (const s of l.list) {
      if (s.k <= 0) continue; const u = back(s.t / 7), fresh = Math.exp(-s.t / 7), end = clamp((s.t - S + 16) / 16, 0, 1), r = .15 + .105 * s.h, z = s.n % 2 ? .16 : -.24, tilt = -l.dir * s.lean * (.55 + .45 * u), shiver = end * .03 * Math.sin(s.t * 2.1 + s.n), glow = fresh * .9;
      stab(s.n, s.x + shiver, -.06, z, r, s.h * u, tilt, z * .12, s.n * 1.9, end * .9, glow); bunch(s.n, s.x + shiver, z, r * 1.25, s.h, back((s.t - 2) / 8), tilt, s.n + 3, glow);
      O.position.set(s.x + l.dir * r, .016 + s.n * .0008, 0); O.rotation.set(0, s.n * 2.3, 0); const R = (.75 + .16 * s.n) * Math.min(1, .35 + s.t / 9); O.scale.set(R, 1, Math.min(2.2, R * 1.05)); put(track, 1, .95 * (1 - end * .5), (s.n * .137) % 1);
      if (s.t < 14) for (let n = many(1.1, dt); n--;) mist(s.x + rnd(-.5, .5) + l.dir * s.tip * rnd(0, .4), rnd(.1, s.top * .6), rnd(-.3, .6), l.dir * rnd(.5, 2.5), rnd(0, 1), rnd(.3, .6), rnd(.5, .9), .4); if (many(.05, dt)) glint(s.x + l.dir * s.tip * rnd(.1, .9), s.top * rnd(.2, .95), .5, .24, .5);
    }
    const s = l.list.at(-1); if (s) { const k = Math.exp(-s.t / 14); light(s.x + l.dir * .6, 1.2, 1.1, COLD, .35 + 1.0 * k); shine(s.x, 1.4 + s.h * .4, COLD, .10 + .35 * k); }
  });
  /** Where the spikes of an Ice Quake stand. Each pair in the rules is part of a whole ring: tall at the sides and behind, short in front, so that nobody is hidden. */
  const plan = new WeakMap(), ringOf = c => {
    if (plan.has(c)) return plan.get(c); const R = dice(97), list = ABILITIES.icequake.spikes.flatMap(([d, h], n) => { const m = 8 + n * 2; return many2(m, i => { const a = i / m * TAU, side = Math.abs(Math.cos(a)), sharp = side > .97, front = Math.sin(a) > .2; return { n, i, side: Math.cos(a) >= 0 ? 1 : 0, x: Math.cos(a) * d * (sharp ? 1 : .92 + R() * .16), z: sharp ? 0 : Math.sin(a) * Math.min(2.25, d * .74), h: h * (sharp ? 1 : front ? .13 + .16 * side : .52 + .34 * R()), a, spin: R() * 6, late: sharp ? 0 : R() * 5, big: sharp }; }); }); plan.set(c, list); return list;
  };
  const drawCrowns = (w, dt) => w.crowns.forEach(c => {
    const Q = ABILITIES.icequake, open = out3(c.t / 16); let gone = true;
    for (const q of ringOf(c)) {
      const s = c.list[q.n * 2 + q.side], t = s.t - q.late, x = c.x + q.x; if (s.t > Q.stay || Math.abs(x) > RULES.edge - .1) continue; gone = false; if (t <= 0) continue; const u = back(t / 7), end = clamp((s.t - Q.stay + 18) / 18, 0, 1), fresh = Math.exp(-t / 8), lean = .14 + .085 * q.n, r = .14 + .092 * q.h, shiver = end * .03 * Math.sin(s.t * 2.3 + q.i);
      const tilt = -Math.cos(q.a) * lean; stab(q.i, x + shiver, -.06, q.z, r, q.h * u, tilt, Math.sin(q.a) * lean, q.spin, end * .9, fresh * .9); if (q.big) bunch(q.i, x + shiver, q.z, r * 1.2, q.h * .8, back((t - 2) / 8), tilt, q.n * 5 + q.side, fresh * .9); if (many(.012, dt)) glint(x + rnd(-.3, .3), q.h * rnd(.2, .9), q.z + .4, .24, .5);
    }
    if (gone) return; const left = clamp((Q.stay + 15 - c.t) / 18, 0, 1), k = Math.exp(-c.t / 16); sheet(c.x, 5.4 * open, 2.7 * Math.min(1, open * 1.4), 1, .95 * left, .5 * k); light(c.x, 1.3, 1.6, COLD, .5 + 1.8 * k); shine(c.x, 5 * open + .5, COLD, (.16 + .7 * k) * left);
    if (c.t < 22) for (let n = many(3, dt); n--;) { const D = Math.random() < .5 ? -1 : 1, d = rnd(.3, .6) + 4.4 * open; if (Math.abs(c.x + D * d) < RULES.edge) mist(c.x + D * d, rnd(.05, .5), rnd(-1.2, 1.4), D * rnd(2, 5), rnd(0, .7), rnd(.5, .9), rnd(.5, .9), .5); }
  });
  /** Before the slam the cold gathers around both of his fists. The same when he calls the blizzard. */
  function drawFists(w, dt, golems) {
    w.f.forEach((f, i) => {
      const slam = f.state === 'ability' && f.ab === 'icequake' && f.t < ABILITIES.icequake.at, call = f.state === 'ult' && f.r.ult === 'blizzard'; if (!slam && !call) return; const g = golems?.[i], u = Math.min(1, f.t / (slam ? 20 : 30));
      if (g) for (const j of ['fistR', 'fistL']) { g.world(j, P); for (let n = many(1.6 * u, dt); n--;) { const a = rnd(0, TAU), d = rnd(.5, 1.0); snow(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, P.z + rnd(-.3, .3), -Math.cos(a) * 4.4 - Math.sin(a) * 2, -Math.sin(a) * 4.4 + Math.cos(a) * 2, 0, rnd(.015, .04), .2, { drag: 0, g: 0, stretch: .1 }); } if (many(.35 * u, dt)) glint(P.x + rnd(-.3, .3), P.y + rnd(-.3, .3), P.z + .3, .26, .25); for (let n = many(.5 * u, dt); n--;) mist(P.x, P.y, P.z, rnd(-.4, .4), rnd(-.3, .5), .3, .5, .4); }
      if (call) for (let n = many(7 * u, dt); n--;) { const a = rnd(0, TAU), d = rnd(.7, 1.9), v = 5.5; snow(f.x + Math.cos(a) * d, f.y + rnd(0, 2.8), Math.sin(a) * d * .7, Math.sin(a) * v, rnd(1.5, 4.5), -Math.cos(a) * v * .7, rnd(.016, .045), rnd(.3, .6), { stretch: .15, drag: .4, g: 0 }); }
      light(f.x, f.y + 2, 1.2, COLD, .3 + 1.1 * u); shine(f.x, 1.6 + u, COLD, .3 * u);
    });
  }
  /** Whoever is slowed down has rime on him, and it falls off as he moves. */
  const drawChill = (w, dt) => w.f.forEach(f => { if (!(f.chill > 0) || f.state === 'frozen') return; for (let n = many(.55, dt); n--;) snow(f.x + rnd(-.5, .5), f.y + rnd(.3, 2), rnd(-.2, .5), rnd(-.2, .2), rnd(-.4, .1), 0, rnd(.012, .03), rnd(.4, .8), { g: 1.6 }); if (many(.05, dt)) glint(f.x + rnd(-.5, .5), f.y + rnd(.3, 2), .5, .14, .4); });

  // ---------- moments ----------
  /** The ice around someone breaks. */
  function shatter(x, y, k = 1) { debris(x, y + 1.15, 46 * k, 7.5, { wide: .6, tall: .95, size: 1.35, long: .35 }); puff(x, y + 1.2, 34 * k, 6.5, { wide: .6, tall: .9, size: 1.5 }); for (let i = 6; i--;) mist(x + rnd(-.7, .7), y + rnd(.2, 2), rnd(-.2, .5), rnd(-2, 2), rnd(-.2, 1), rnd(.5, .9), rnd(.6, 1.1), .5); }
  function erupt(x, k = 1) { puff(x, .3, 26 * k, 6, { dir: 1.57, spread: .9, wide: .7, size: 1.3 }); debris(x, .2, 14 * k, 6, { wide: .7, size: .9 }); }
  /** A big spike breaks: from the foot to the tip, all at once. dir: which way it leans. */
  function fell(x, h, big) { debris(x, h * .32, 7 + h * 2.6, 3.4 + h * .5, { wide: .35, tall: h * .3, deep: big ? 1.5 : .5, size: 1.0 + h * .12, long: .4 }); puff(x, h * .3, 7 + h * 2, 3 + h * .4, { wide: .4, tall: h * .3, size: 1.3 }); }

  /** One picture of the ice in the world. */
  function draw(w, dt, golems) {
    clock += dt; for (const m of disc) m.visible = false; dn = 0;
    drawCages(w, dt); drawLines(w, dt); drawCrowns(w, dt); drawShards(w, dt); drawFists(w, dt, golems); drawChill(w, dt); drawChips(dt); for (const L of [...cry, ...spikes, ici, chips, track, TL]) send(L);
  }
  function reset() { for (const c of CH) c.life = 0; for (const c of cages) { c.k = 0; c.g.visible = false; } }
  return { draw, reset, puff, debris, shatter, erupt, fell, glint, mist };
}
