// What water and fire are made of: thousands of soft pieces (flames, smoke, splashes, mist, drops, embers), a lamp that lights the golems, and glows on the floor.
import * as THREE from 'three';
import { SHARED } from './golem.js';
import { floorAt, ground } from './stage.js';
import { RULES, STAGE } from './data.js';

let NOISE;
/** Four soft noises that repeat without a seam, one in each channel. */
export function noise() {
  if (NOISE) return NOISE; const N = 256, d = new Uint8Array(N * N * 4); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647, mix = (a, b, u) => a + (b - a) * u, e = u => u * u * (3 - 2 * u);
  for (let ch = 0; ch < 4; ch++) {
    const octs = [[6, .5], [12, .27], [24, .15], [48, .08]].map(([f, a]) => ({ f, a, g: Array.from({ length: f * f }, R) }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const { f, a, g } of octs) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, u = e(X - i), w = e(Y - j), q = (m, n) => g[(m % f) + f * (n % f)]; v += a * mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), w); } d[(y * N + x) * 4 + ch] = Math.max(0, Math.min(255, (v - .5) * 1.75 * 255 + 127.5)); }
  }
  NOISE = new THREE.DataTexture(d, N, N); NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true; return NOISE;
}
let SOFT;
/** Four noises with only big, round shapes in them: what makes flames and wind look clean instead of speckled. */
export function soft() {
  if (SOFT) return SOFT; const N = 128, d = new Uint8Array(N * N * 4); let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, e = u => u * u * u * (u * (u * 6 - 15) + 10);
  for (let ch = 0; ch < 4; ch++) {
    const octs = [[4, .76], [8, .24]].map(([f, a]) => ({ f, a, g: Array.from({ length: f * f }, R) })), v = new Float32Array(N * N); let lo = 9, hi = -9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let q = 0; for (const { f, a, g } of octs) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, u = e(X - i), w = e(Y - j), at = (m, n) => g[(m % f) + f * (n % f)]; q += a * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w); } v[y * N + x] = q; lo = Math.min(lo, q); hi = Math.max(hi, q); }
    for (let i = 0; i < N * N; i++) d[i * 4 + ch] = (v[i] - lo) / (hi - lo) * 255;
  }
  SOFT = new THREE.DataTexture(d, N, N); SOFT.wrapS = SOFT.wrapT = THREE.RepeatWrapping; SOFT.magFilter = THREE.LinearFilter; SOFT.minFilter = THREE.LinearMipmapLinearFilter; SOFT.generateMipmaps = true; SOFT.needsUpdate = true; return SOFT;
}
/** Clean fire in smooth steps: deep red at the rim, then orange, amber, gold, and a pale heart where it is hottest. */
export const BLAZE = `vec3 blaze(float h){vec3 c=mix(vec3(.30,.010,.001),vec3(.92,.060,.002),smoothstep(-.02,.16,h));c=mix(c,vec3(1.25,.21,.004),smoothstep(.14,.38,h));c=mix(c,vec3(1.45,.42,.012),smoothstep(.38,.68,h));c=mix(c,vec3(1.70,.78,.05),smoothstep(.72,1.02,h));return mix(c,vec3(2.4,1.75,.60),smoothstep(1.12,1.5,h));}`;
/** The colours of fire, from soot to white hot. */
export const HEAT = `vec3 heat(float h){vec3 c=mix(vec3(.05,.006,.002),vec3(.62,.055,.008),smoothstep(0.,.30,h));c=mix(c,vec3(1.75,.36,.025),smoothstep(.24,.56,h));c=mix(c,vec3(2.6,1.15,.17),smoothstep(.52,.86,h));return mix(c,vec3(3.3,2.6,1.35),smoothstep(.84,1.25,h));}`;
export const FLAME = 0, SMOKE = 1, SHEET = 2, MIST = 3, GLOW = 4, DROP = 5, EMBER = 6, AIR = 7, WIND = 8, SNOW = 9, GLINT = 10;
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random();

const VERT = `attribute vec4 iP,iR,iK;varying vec2 v;varying vec4 vK;varying vec2 vA;
void main(){v=position.xy*2.;vK=iK;vA=iR.zw;vec2 ax=iR.xy;float l=length(ax);ax/=max(l,1e-4);vec2 o=v*iP.w*vec2(max(l,1.),1.);gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(ax*o.x+vec2(-ax.y,ax.x)*o.y,0.,0.));}`;
const FRAG = `varying vec2 v;varying vec4 vK;varying vec2 vA;uniform sampler2D uN,uM;uniform float uTime;${HEAT}${BLAZE}
void main(){float k=vK.x,seed=vA.x,age=vA.y,r=length(v);if(r>1.)discard;vec2 o=vec2(seed*7.31,seed*3.17);vec3 C=vec3(1.);float cov=0.,al=0.;
if(k<.5){float x=v.x,b=(1.-x)*.5,y=v.y+(texture2D(uM,vec2(x*.26-age*.8,.2)+o).x-.5)*.7*(1.-b),n=texture2D(uM,vec2(x*.20-age*.9,v.y*.5)+o).y-.5,w=.50*sin(3.1416*pow(clamp(1.-b,0.,1.)*.96+.04,.55));
 float d=1.-abs(y)/max(w,.02)*1.0-smoothstep(.55,1.,1.-b)*.4+n*.9-age*age*1.1;cov=smoothstep(0.,.30,d)*vK.z*smoothstep(0.,.25,1.-b);C=blaze(d*.55*vK.y+.24*(1.-age));al=cov*.62;}
else if(k<1.5){vec2 q=v*.20+o;float n=texture2D(uN,q+vec2(0.,age*.1)).x*.6+texture2D(uN,q*2.2).y*.4,d=(1.-r)*1.1+(n-.5)*1.7;cov=al=smoothstep(.05,.95,d)*vK.z*smoothstep(0.,.12,age)*(1.-age);C=mix(mix(vec3(.045,.038,.036),vec3(.16,.145,.14),n),mix(vec3(.12,.105,.16),vec3(.60,.56,.72),n),vK.w)+heat(.42)*vK.y*(1.-age)*(1.-age)*.35;}
else if(k<2.5){vec2 q=v*vec2(.13,.24)+o;vec4 a=texture2D(uN,q-vec2(age*.10,0.));float n=a.x*.6+texture2D(uN,q*2.7-vec2(age*.2,.2)).y*.4,d=(1.-r*r)*1.05+(n-.5)*2.9-.22-age*1.0;float in1=smoothstep(0.,.16,d),e=1.-smoothstep(.04,.55,d),g=pow(1.-abs(a.w-.5)*2.,14.);
 C=mix(vec3(.012,.23,.70),vec3(.50,.84,1.),clamp(e*.75+g*.55,0.,1.));cov=al=in1*(.42+.34*e+.3*g)*vK.z*(1.-age*age*.7);}
else if(k<3.5){float n=texture2D(uN,v*.16+o+vec2(age*.05,0.)).z;cov=al=pow(1.-r,1.4)*(.35+1.1*n)*vK.z*smoothstep(0.,.1,age)*(1.-age)*(1.-age);C=vec3(.78,.90,.98);}
else if(k<4.5){float g=1.-r*r;cov=g*g*g*vK.z*(1.-age);al=0.;C=mix(vec3(1.5,.48,.07),vec3(.12,.55,1.1),vK.w);}
else if(k<5.5){float w=mix(.42,1.,smoothstep(-1.,.7,v.x)),s=length(vec2(v.x,v.y/w));cov=al=(1.-smoothstep(.72,1.,s))*vK.z*(1.-age*age*age);float h=smoothstep(.55,.05,length(vec2(v.x-.35,v.y/w-.25)));C=mix(vec3(.02,.30,.78),vec3(.55,.86,1.),smoothstep(.25,.95,s)*.7+h);}
else if(k<6.5){float g=exp(-r*r*5.);cov=g*vK.z*(1.-age)*(.7+.3*sin(uTime*40.+seed*90.));al=0.;C=heat(1.2-.75*age)*1.3;}
else if(k<7.5){float s=smoothstep(.62,.88,r)*(1.-smoothstep(.90,1.,r)),h=smoothstep(.34,.0,length(v-vec2(-.35,.38)));cov=al=(s*.75+h+.10)*vK.z*(1.-age*age);C=vec3(.82,.96,1.);}
else if(k<8.5){float x=v.x,y=v.y-(seed-.5)*1.1*(x*x-.5),w=.42*pow(max(0.,1.-x*x),.9)*(.65+.35*x),d=1.-abs(y)/max(w,.015);cov=smoothstep(0.,.55,d)*vK.z*smoothstep(0.,.14,age)*(1.-age*age);C=mix(vec3(.10,.62,.46),vec3(.95,1.15,1.05),smoothstep(.15,.7,d+vK.y*.25));al=cov*.9;}
else if(k<9.5){float d=1.-r;cov=al=smoothstep(0.,.55,d)*vK.z*smoothstep(0.,.10,age)*(1.-age*age);C=mix(vec3(.36,.70,1.),vec3(.96,1.10,1.22),clamp(vK.y*.7+d*.5,0.,1.));}
else{vec2 q=abs(v);float g=pow(max(0.,1.-q.x),3.)*exp(-q.y*q.y*160.)+pow(max(0.,1.-q.y),3.)*exp(-q.x*q.x*160.)+exp(-r*r*34.)*1.2;cov=g*vK.z*(1.-age)*(.55+.45*sin(uTime*30.+seed*80.));al=0.;C=vec3(1.0,1.5,1.9);}
if(cov<.002)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,al);}`;

export function makeFlow(scene, small) {
  let amount = 1;                                  // fewer pieces on slow devices
  const quad = new THREE.PlaneGeometry(1, 1);
  const layer = (N, order) => {
    const g = new THREE.InstancedBufferGeometry(), at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.index = quad.index; g.setAttribute('position', quad.attributes.position); const P = at('iP'), Q = at('iR'), K = at('iK');
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime }, vertexShader: VERT, fragmentShader: FRAG })); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
    return { N, P, Q, K, g, m, at: 0, list: Array.from({ length: N }, () => ({ life: 0 })) };
  };
  const back = layer(small ? 110 : 220, 4), front = layer(small ? 520 : 1100, 6);
  /** One piece. o: grow (how many times bigger it gets), drag, g (gravity; minus rises), turb (how much it wanders), spin, stretch (0 = stays round), heat, alpha, hue (1 = blue glow), floor (what it does there: 1 = gone) */
  function add(kind, x, y, z, vx, vy, vz, size, life, o = {}) {
    const L = kind === SMOKE || kind === MIST ? back : front, p = L.list[L.at = (L.at + 1) % L.N];
    p.kind = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.life = p.max = life; p.grow = o.grow ?? 1; p.drag = o.drag ?? 0; p.g = o.g ?? 0; p.turb = o.turb ?? 0; p.a = rnd(0, 6.28); p.spin = o.spin ?? 0; p.stretch = o.stretch ?? 0; p.heat = o.heat ?? 1; p.alpha = o.alpha ?? 1; p.hue = o.hue ?? 0; p.floor = o.floor ?? 0; p.seed = Math.random(); return p;
  }
  /** Rolls the dice, so a steady stream comes out right at any frame rate. perStep: how many every 1/60 s. */
  const many = (perStep, dt) => { const n = perStep * dt * 60 * amount; return (n | 0) + (Math.random() < n % 1 ? 1 : 0); };

  // ---------- the lamp and the glow on the floor ----------
  const lamp = new THREE.PointLight('#ff9a40', 0, 11, 1.5); lamp.position.set(0, 2, 2); scene.add(lamp); let want = null, power = 0;
  /** Asks for light here, this frame. The strongest wins. */
  function light(x, y, z, color, k) { if (!want || k > want.k) want = { x, y, z, color, k }; }
  const POOLS = 6, pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 v;varying vec3 vC,vW;void main(){v=position.xz;vC=instanceColor;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 v;varying vec3 vC,vW;void main(){if(abs(vW.x)>${RULES.edge.toFixed(2)}||vW.z>${STAGE.front.toFixed(2)}||vW.z<-${STAGE.back.toFixed(2)})discard;float g=max(0.,1.-dot(v,v));gl_FragColor=vec4(vC*g*g,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), POOLS);
  pools.setColorAt(0, new THREE.Color()); pools.frustumCulled = false; pools.renderOrder = 1; scene.add(pools); const PL = []; const O = new THREE.Object3D(), C = new THREE.Color();
  /** Light on the floor, this frame. */
  function shine(x, r, color, k) { if (PL.length < POOLS) PL.push([x, r, color, k]); }

  function tick(dt) {
    for (const L of [back, front]) {
      let n = 0; for (const p of L.list) {
        if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue;
        const u = 1 - p.life / p.max, d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d;
        if (p.turb) { const s = p.seed * 40, t = SHARED.uTime.value; p.vx += Math.sin(p.y * 3.1 + s + t * 5) * p.turb * dt; p.vy += Math.sin(p.x * 2.7 - s + t * 4) * p.turb * .5 * dt; p.vz += Math.cos(p.y * 2.3 + s * 2 + t * 4.4) * p.turb * .6 * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.floor && p.vy < 0) { const g = ground(p.x, p.z) + .015; if (p.y < g && p.y > g - .5 && floorAt(p.x, p.z)) { if (p.floor === 1) { p.life = 0; continue; } p.y = g; p.vy *= -.32; p.vx *= .6; p.vz *= .6; } }
        const sp = Math.hypot(p.vx, p.vy); let ax, ay; if (p.stretch && sp > .05) { const l = 1 + Math.min(5, sp * p.stretch); ax = p.vx / sp * l; ay = p.vy / sp * l; } else { p.a += p.spin * dt; ax = Math.cos(p.a); ay = Math.sin(p.a); }
        const i = n * 4; L.P.array[i] = p.x; L.P.array[i + 1] = p.y; L.P.array[i + 2] = p.z; L.P.array[i + 3] = p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2)) * (p.kind === DROP || p.kind === EMBER ? Math.min(1, p.life * 9) : 1); L.Q.array[i] = ax; L.Q.array[i + 1] = ay; L.Q.array[i + 2] = p.seed; L.Q.array[i + 3] = u; L.K.array[i] = p.kind; L.K.array[i + 1] = p.heat; L.K.array[i + 2] = p.alpha; L.K.array[i + 3] = p.hue; n++;
      }
      L.g.instanceCount = n; L.m.visible = n > 0; if (n) for (const a of [L.P, L.Q, L.K]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    }
    if (want) { lamp.color.set(want.color); lamp.position.set(want.x, want.y, want.z + 1.1); power += (want.k * (.9 + .14 * Math.random()) - power) * Math.min(1, dt * 20); } else power *= Math.exp(-9 * dt); lamp.intensity = power < .02 ? 0 : power * 14; want = null;
    for (let i = 0; i < POOLS; i++) { const q = PL[i]; if (q) { O.position.set(q[0], .012, 0); O.scale.set(q[1], 1, q[1] * .72); pools.setColorAt(i, C.set(q[2]).multiplyScalar(q[3])); } else O.scale.setScalar(0); O.updateMatrix(); pools.setMatrixAt(i, O.matrix); } pools.instanceMatrix.needsUpdate = pools.instanceColor.needsUpdate = true; pools.visible = PL.length > 0; PL.length = 0;
  }

  // ---------- ready-made mixes ----------
  /** Water thrown about: drops, torn sheets and a little mist. dir: which way (radians, 0 = right). */
  function splash(x, y, n, speed = 4, o = {}) {
    const go = () => { const a = o.dir === undefined ? rnd(.15, 2.99) : o.dir + rnd(-1, 1) * (o.spread ?? .8); return a; }, wide = o.wide ?? .1, tall = o.tall ?? .1, z = o.z ?? .12, deep = o.deep ?? .3, k = o.size ?? 1;
    for (let i = Math.round(n * 1.5 * amount); i--;) { const a = go(), s = speed * rnd(.25, 1.25), r = Math.random(); add(DROP, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, z + rnd(-1, 1) * deep, Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .8), rnd(-.5, .6) * s * .6, k * (r < .75 ? rnd(.010, .024) : rnd(.026, .046)), rnd(.45, 1.1), { g: 13, stretch: .16, floor: 1, drag: .5 }); }
    for (let i = Math.ceil(n * .24 * amount); i--;) { const a = go(), s = speed * rnd(.25, .75); add(SHEET, x + rnd(-1, 1) * wide * .7, y + rnd(-1, 1) * tall * .7, z + rnd(-.5, 1) * deep * .6, Math.cos(a) * s, Math.sin(a) * s + (o.up ?? .8) * .6, 0, k * rnd(.10, .22), rnd(.24, .50), { g: 7, stretch: .16, grow: 2.3, drag: 1.6, alpha: .95 }); }
    for (let i = Math.ceil(n * .10 * amount); i--;) { const a = go(), s = speed * rnd(.1, .4); add(MIST, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, z, Math.cos(a) * s, Math.sin(a) * s + .3, 0, k * rnd(.25, .5), rnd(.5, 1), { grow: 2.2, drag: 2, alpha: .5, g: .5 }); }
  }
  /** A burst of fire with embers and smoke. */
  function blaze(x, y, n, speed = 4, o = {}) {
    const go = () => o.dir === undefined ? rnd(0, 6.283) : o.dir + rnd(-1, 1) * (o.spread ?? .8), wide = o.wide ?? .1, tall = o.tall ?? .1, z = o.z ?? .15, deep = o.deep ?? .3, k = o.size ?? 1;
    for (let i = Math.round(n * .45 * amount); i--;) { const a = go(), s = speed * rnd(.35, 1.1); add(FLAME, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, z + rnd(-1, 1) * deep, Math.cos(a) * s, Math.sin(a) * s, rnd(-.4, .5) * s, k * rnd(.16, .28), rnd(.24, .46) * (o.long ?? 1), { g: -3.2, drag: 3.0, grow: 1.6, turb: 5, stretch: .34, heat: rnd(.85, 1.2) }); }
    for (let i = Math.round(n * .9 * amount); i--;) { const a = go(), s = speed * rnd(.4, 1.7); add(EMBER, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, z + rnd(-1, 1) * deep, Math.cos(a) * s, Math.sin(a) * s + .8, rnd(-.5, .6) * s, k * rnd(.018, .04), rnd(.5, 1.3), { g: 3, drag: 1.3, turb: 9, stretch: .12, floor: 2 }); }
    for (let i = Math.round(n * .22 * amount * (o.smoke ?? 1)); i--;) { const a = go(), s = speed * rnd(.1, .45); add(SMOKE, x + rnd(-1, 1) * wide, y + rnd(-1, 1) * tall, z - .1, Math.cos(a) * s, Math.sin(a) * s + .5, 0, k * rnd(.3, .55), rnd(.8, 1.5), { g: -1.1, drag: 1.8, grow: 2.6, alpha: .55, heat: 1, spin: rnd(-.6, .6) }); }
  }
  const reset = () => { for (const L of [back, front]) for (const p of L.list) p.life = 0; };
  return { add, many, light, shine, tick, splash, blaze, reset, set amount(k) { amount = k; }, get amount() { return amount; } };
}
