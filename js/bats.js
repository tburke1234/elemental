// The bats of Shadow's night: first only their eyes, then all of them at once, a storm of wings around one fighter. Also the few that fly out of a curse when it bursts.
// Where each of them is follows from the step the night is at, so nothing here has to be remembered. It is only a picture: the rules never look at it.
import * as THREE from 'three';
import { SHARED } from './golem.js';
import { ULTS } from './data.js';
import { forge } from './steel.js';
import { hash } from './arcs.js';

const TAU = 6.28319, rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u, LOOSE = 48;

/** A bat that looks along z, 84 centimetres from tip to tip: a body with ears, and two wings with fingers in them. */
function shape() {
  const g = forge(); g.put(new THREE.IcosahedronGeometry(1, 1), 0, 0, 0, 0, 0, 0, .052, .056, .115).put(new THREE.IcosahedronGeometry(1, 1), 0, .024, .125, 0, 0, 0, .046, .044, .050); for (const s of [1, -1]) g.put(new THREE.ConeGeometry(.020, .070, 4), s * .026, .080, .118, .15, 0, s * -.32).put(new THREE.ConeGeometry(.010, .05, 3), s * .02, -.045, -.10, 2.4, 0, 0);
  const body = g.done(), P = [...body.attributes.position.array], n = P.length / 3, W = Array(n).fill(0);
  const root = [.03, .015, .085], wrist = [.175, .030, .145], tip = [.42, .0, .055], ends = [[.33, 0, -.065], [.215, 0, -.125], [.09, 0, -.130]], dents = [[.352, 0, .005], [.262, 0, -.055], [.150, 0, -.085], [.035, 0, -.075]];
  const tri = (...q) => { for (const p of q) { P.push(...p); W.push(1); } }, wing = [tip, dents[0], ends[0], dents[1], ends[1], dents[2], ends[2], dents[3]];
  for (const s of [1, -1]) { const m = p => [p[0] * s, p[1], p[2]]; for (let i = 0; i < wing.length - 1; i++) tri(m(wrist), m(wing[i]), m(wing[i + 1])); tri(m(wrist), m(dents[3]), m(root)); tri(m(wrist), m([.172, .042, .152]), m(tip)); tri(m(root), m([.03, .03, .10]), m(wrist)); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1)); return out;
}

export function makeBats(scene, small) {
  const N = LOOSE + (small ? 250 : 620); let K = null;
  function ready() {
    if (K) return; const uBolt = { value: 0 }, uWide = { value: 1 }, uGlow = { value: 1 };
    const bat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uTime: SHARED.uTime, uBolt }, extensions: {},
      vertexShader: `attribute float aW;attribute vec4 aP;varying vec3 vP,vO;varying vec2 vS;uniform float uTime;
void main(){vec3 p=position;float a=uTime*aP.y+aP.x,f=sin(a)+.22*sin(2.*a+.6),l=sin(a-.85),s=p.x>=0.?1.:-1.;
if(aW>.5){float d=abs(p.x),i=min(d,.175),o=d-i,r1=f*.72+.12,r2=r1+l*.62-.10;p.x=s*(cos(r1)*i+cos(r2)*o);p.y+=sin(r1)*i+sin(r2)*o;p.z-=.05*o*abs(l);}else p.y-=.016*f;
vO=position;vS=vec2(aP.z,aW);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vP,vO;varying vec2 vS;uniform float uBolt;
void main(){if(vS.x<.02)discard;vec3 q=cross(dFdx(vP),dFdy(vP)),E=normalize(cameraPosition-vP);float l=length(q);vec3 n=l>1e-9?q/l:E;if(dot(n,E)<0.)n=-n;float f=1.-clamp(dot(n,E),0.,1.);f*=f;
float d=abs(vO.x),rib=vS.y*smoothstep(.5,.9,abs(fract(atan(vO.z-.145,max(d-.175,.001))*2.2)-.5)*2.)*smoothstep(.17,.24,d);
vec3 C=mix(vec3(.006,.004,.011),vec3(.013,.006,.024),vS.y)+vec3(.20,.09,.44)*f*f*.8-vec3(.005,.003,.009)*rib;
C+=uBolt*(vec3(.022,.023,.050)*(.10+.70*smoothstep(-.15,.9,n.y))+vS.y*vec3(.020,.003,.018)*(1.-.7*rib)+vec3(.34,.30,.70)*f*f*.6);
gl_FragColor=vec4(max(C,0.),clamp(vS.x,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const g = shape(), P = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', P);
    const bats = new THREE.InstancedMesh(g, bat, N); bats.renderOrder = 21;
    // the eyes: two small slits of red light, drawn on top of the dark
    const e = new THREE.BufferGeometry(), V = [], S = []; for (const s of [-1, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { V.push(x, y, 0); S.push(s); } e.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); e.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); e.setAttribute('aP', P);
    const eye = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uWide, uGlow },
      vertexShader: `attribute float aS;attribute vec4 aP;varying vec3 v;varying float k;uniform float uWide;void main(){mat4 M=modelMatrix*instanceMatrix;vec4 c=viewMatrix*M*vec4(aS*.026*uWide,.030,.165,1.);vec3 z=(M*vec4(0.,0.,1.,0.)).xyz;float s=max(length(z),1e-4);z/=s;float d=dot(z,normalize(cameraPosition-(M*vec4(0.,0.,0.,1.)).xyz));k=smoothstep(-.10,.35,d)*step(.02,aP.w)*step(.02,aP.z);v=vec3(position.xy*3.2,aS);v.y/=max(aP.w,.06);c.xy+=position.xy*s*.030*uWide*3.2*step(.001,k);c.z+=.06*s;gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec3 v;varying float k;uniform float uGlow;void main(){if(k<.01)discard;vec2 q=vec2(v.x,v.y-v.x*v.z*.42);float a=length(q*vec2(.92,1.75)),c=1.-smoothstep(.62,.98,a),h=max(0.,1.-length(v.xy)/3.2);h*=h*h;float w=1.-smoothstep(.10,.55,a);vec3 C=mix(vec3(1.9,.045,.03),vec3(2.6,1.05,.55),w)*c+vec3(1.0,.02,.015)*h*.62*(1.-c)*uGlow;gl_FragColor=vec4(C*k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.a=c*k;}` });
    const eyes = new THREE.InstancedMesh(e, eye, N); eyes.instanceMatrix = bats.instanceMatrix; eyes.renderOrder = 22; for (const m of [bats, eyes]) { m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    K = { bats, eyes, eye, P, uBolt, uWide, uGlow, at: 0, loose: Array.from({ length: LOOSE }, () => ({ t: 9, life: 0 })), hang: null, on: false, was: new Float32Array(N * 3), dir: new Float32Array(N * 3), seen: 0 };
    for (let i = 0; i < N; i++) P.setXYZW(i, hash(i + .5) * TAU, 15 + 9 * hash(i + 77), 0, 0);
  }
  const O = new THREE.Object3D(), D = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), HERE = new THREE.Vector3();
  /** Puts bat i at a place, turned the way it flies. open: its eyes, k: how much of it is there. */
  const put = (i, x, y, z, dx, dy, dz, s, open, k, bank = 0) => { D.set(dx, dy, dz); if (D.lengthSq() < 1e-8) D.set(0, 0, 1); HERE.set(0, 0, 0); M.lookAt(D, HERE, UP); O.quaternion.setFromRotationMatrix(M); if (bank) O.quaternion.multiply(Q.setFromAxisAngle(Z, bank)); O.position.set(x, y, z); O.scale.setScalar(Math.max(.001, s)); O.updateMatrix(); K.bats.setMatrixAt(i, O.matrix); K.P.setZ(i, k); K.P.setW(i, open); };

  /** Where each of them waits in the dark, spread evenly over the picture. view: { x, y, z, tan, aspect } of the camera. */
  function hang(view) {
    ready(); const L = []; for (let i = 0; i < N - LOOSE; i++) {
      let u, v, z; if (i === 0) { u = .0; v = .34; z = 3.4; } else { const a = i * .754877666 % 1, b = i * .569840291 % 1; u = (a * 2 - 1) * 1.06; v = b * 2 - 1; z = mix(-2.6, 5.2, hash(i + 9) ** 1.25); if (i < 12) { z = 1.5 + 2.5 * hash(i); u *= .72; v = .1 + v * .55; } if (Math.abs(u) < .16 && Math.abs(v + .12) < .5 && z > .2) u += u < 0 ? -.24 : .24; }
      const d = Math.max(2.5, view.z - z) * view.tan; L.push({ x: view.x + u * d * view.aspect, y: Math.max(.25, view.y + v * d), z, s: i === 0 ? 1.7 : mix(1.0, 1.9, hash(i + 31) ** 2), r: mix(.55, 3.0, hash(i + 3) ** .8), a: hash(i + 5) * TAU, w: mix(5.2, 9.5, hash(i + 7)), h: hash(i + 11), late: hash(i + 13), up: hash(i + 17) });
    }
    K.hang = L; K.was.fill(NaN); K.dir.fill(0);
  }
  const STAGE = [1, 3, 7, 14, 26, 48, 90, 160, 300, 9999];
  /** The night at step n (it may lie between two steps). foe: { x, y } of the one they are after. bolt: how bright the lightning is. */
  function night(n, foe, bolt, dt) {
    if (!K?.hang) return; const u = ULTS.nightswarm, L = K.hang; K.on = true; K.uBolt.value = bolt; const dive = n - u.dive, gone = n - u.finish; K.uWide.value = mix(1.9, 1.15, ease((n - u.flash[0]) / 40)); K.uGlow.value = mix(1, .30, ease((n - u.flash[0]) / 40)); K.eye.depthTest = n > u.flash[0]; const top = u.lift + 1.1;
    for (let i = 0; i < L.length; i++) {
      const b = L[i], j = i + LOOSE; let st = 0; while (i >= STAGE[st]) st++; const from = u.eyes[Math.min(st, u.eyes.length - 1)] + (st ? hash(i + 41) * 7 : 0); let open = clamp((n - from) / 5); if (open <= 0) { put(j, 0, -50, 0, 0, 0, 1, .001, 0, 0); continue; }
      const c = ((n - from) * (i ? .012 : .020) + b.a) % 1; if (i === 0) { if (n > from + 14 && n < from + 20 || n > from + 23 && n < from + 28) open *= Math.abs(n - (n < from + 21.5 ? from + 17 : from + 25.5)) / 3; } else if (c > .95) open *= Math.abs(c - .975) / .025;      // they blink
      const T = n / 60, bob = Math.sin(T * 3 + b.a) * .06; let x = b.x + Math.sin(T * 1.3 + b.a) * .05, y = b.y + bob, z = b.z, s = b.s, k = 1;
      const go = dive - b.late * 26 * (b.late > .8 ? 1.7 : 1), m = ease(go / 26); if (m > 0) {
        const q = b.a + T * b.w * (b.up > .85 ? -1 : 1), hh = b.up, tall = .15 + hh * (top + 1.0) + .22 * Math.sin(T * 4 + b.a), R = b.r * (.45 + .30 * tall) * (1 + .18 * Math.sin(T * 5 + b.a * 3)), pull = 1 - .55 * Math.max(0, Math.sin(T * 2.6 + b.a * 7)) ** 6; const front = Math.max(0, Math.sin(q)), off = tall + foe.y * .25 - foe.y - 1.15, ox = foe.x + Math.cos(q) * R * pull, oy = tall + foe.y * .25 + front * (off < 0 ? -1 : 1) * Math.max(0, .95 - Math.abs(off)) * .9, oz = Math.sin(q) * R * .85 * pull;      // on the side of the camera they part around the body, so that you see who is in there
        x = mix(x, ox, m); y = mix(y, oy, m) + Math.sin(Math.PI * m) * mix(-.8, 1.4, b.h); z = mix(z, oz, m); s = mix(s, .82 + .5 * b.h, m);
      }
      if (gone > 0) { const l = gone / 60, a = b.a * 1.7, near = b.h > .62, v = 7 + 9 * b.late, dx = Math.cos(a), dy = .15 + .85 * Math.abs(Math.sin(a * 1.3)), dz = near ? 1.15 : (b.late - .5) * .9; if (!b.go) b.go = [x, y, z]; const e = 1 - Math.exp(-4.6 * l); x = b.go[0] + dx * v * e * (near ? .55 : 1); y = b.go[1] + dy * v * .75 * e; z = b.go[2] + dz * v * .9 * e; k = 1 - ease((gone - 24) / 22); s *= 1 + .25 * e; }
      const p = j * 3, W = K.was, F = K.dir, hold = m <= 0 && gone <= 0; if (W[p] === W[p] && dt > 0 && !hold) { const f = 1 - Math.exp(-16 * dt); F[p] += ((x - W[p]) / dt - F[p]) * f; F[p + 1] += ((y - W[p + 1]) / dt - F[p + 1]) * f; F[p + 2] += ((z - W[p + 2]) / dt - F[p + 2]) * f; } if (hold) { F[p] = (hash(i + 51) - .5) * .5; F[p + 1] = (hash(i + 52) - .5) * .3; F[p + 2] = 1; } W[p] = x; W[p + 1] = y; W[p + 2] = z;
      put(j, x, y, z, F[p], F[p + 1], F[p + 2], s, open, n < u.flash[0] ? .03 : k, hold ? 0 : Math.sin(b.a + T * 6) * .5);
    }
  }
  /** A few bats fly out of a point. */
  function loose(x, y, n, speed = 6, size = .8) { ready(); while (n-- > 0) { const a = rnd(0, TAU), q = K.loose[K.at = (K.at + 1) % LOOSE]; Object.assign(q, { t: 0, life: rnd(.6, 1.15), x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, z: rnd(-.2, .4), vx: Math.cos(a) * speed * rnd(.5, 1.1), vy: Math.abs(Math.sin(a)) * speed * rnd(.4, 1) + 1.2, vz: rnd(-.4, .9) * speed * .5, s: size * rnd(.7, 1.25), w: rnd(-7, 7), a: rnd(0, TAU) }); } }
  /** Once for every picture, after night() if there is one. */
  function done(dt, day = .55) {
    if (!K) return; let any = false; K.loose.forEach((q, i) => { if (q.t >= q.life) return K.P.setZ(i, 0); any = true; q.t += dt; const f = q.t / q.life, w = q.w * dt; const vx = q.vx * Math.cos(w) - q.vz * Math.sin(w); q.vz = q.vx * Math.sin(w) + q.vz * Math.cos(w); q.vx = vx; q.vy += Math.sin(q.t * 17 + q.a) * 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; put(i, q.x, q.y, q.z, q.vx, q.vy * .5, q.vz, q.s * Math.min(1, f * 6 + .3) * (1 - ease((f - .75) / .25)), 1, 1, Math.sin(q.t * 9) * .4); });
    if (!K.on) { K.uBolt.value = day; K.uWide.value = 1.1; K.eye.depthTest = true; } K.bats.visible = K.eyes.visible = any || K.on; K.bats.count = K.eyes.count = K.on ? N : LOOSE; if (any || K.on) { K.bats.instanceMatrix.needsUpdate = K.P.needsUpdate = true; } K.on = false;
  }
  return { ready, hang, night, loose, done, reset() { if (!K) return; for (const q of K.loose) q.t = q.life = 9; K.hang = null; K.on = false; for (let i = 0; i < N; i++) K.P.setZ(i, 0); K.bats.visible = K.eyes.visible = false; } };
}
