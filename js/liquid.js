// One single body of water for the whole map. Every Water move pours into it, and it moves by itself: it shoots, curls, falls, splashes on the floor, runs around people and draws together until it is gone.
// It is the same idea as the fire in inferno.js, but a liquid has a skin: after every step its edge is pulled tight again, so it stays smooth and clean and never turns into mist.
// It is only a picture: the rules never look at it.
import * as THREE from 'three';
import { RULES } from './data.js';
import { noise, soft } from './flow.js';

const X0 = -9.6, Y0 = -1.6, W = 19.2, H = 9.6, E = RULES.edge, MAX = 260, LIFE = 2.6, f = x => x.toFixed(4);
const AREA = `const vec2 O=vec2(${f(X0)},${f(Y0)}),D=vec2(${f(W)},${f(H)});const float EDGE=${f(E)};`, FULL = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', NONE = [99, 99, -99, -99];

/** What colour it is: deep, deeper, where it runs, a vein, a bright vein, from above, its skin, and the foam. thick: how sticky it is (1 = water). */
const KINDS = { water: [[.018, .29, .74], [.003, .075, .38], [.012, .28, .84], [.07, .52, 1], [.40, .84, 1], [.20, .66, 1], [.50, .86, 1], [.86, .96, 1], 1], slime: [[.150, .350, .008], [.040, .110, .010], [.230, .510, .010], [.420, .800, .020], [.640, .960, .080], [.480, .900, .050], [.700, .980, .130], [.880, 1, .420], 3.2] };

export function makeLiquid(scene, renderer, small, kind = 'water') {
  const TINT = KINDS[kind], tint = i => `vec3(${TINT[i].map(f).join(',')})`;
  const able = !!renderer && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')), VW = small ? 160 : 256, VH = VW / 2, DW = small ? 768 : 1152, DH = DW / 2, BW = DW / 4, BH = BW / 2, ROUNDS = small ? 10 : 16, cell = W / VW;
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }), pair = (w, h) => ({ a: target(w, h), b: target(w, h), swap() { [this.a, this.b] = [this.b, this.a]; } });
  let thrift = 1, wind, body, press, thick, curl, div, ready = false, alive = 0, clock = 0; const cam = new THREE.Camera(), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tV = { value: null }, tD = { value: null }, tB = { value: null }, tC = { value: null }, tP = { value: null }, tS = { value: null }, uM = { value: soft() }, uN = { value: noise() }, dt = { value: 0 }, time = { value: 0 }, px = { value: new THREE.Vector2(1 / VW, 1 / VH) }, dx = { value: new THREE.Vector2(1 / DW, 1 / DH) }, way = { value: new THREE.Vector2() }, who = { value: [new THREE.Vector4(), new THREE.Vector4()] };
  const shader = (uniforms, fragmentShader) => { const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader: 'varying vec2 u;' + AREA + fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { s, u: uniforms }; };
  const run = (p, to) => { renderer.setRenderTarget(to); renderer.render(p.s, cam); };

  // ---------- the steps ----------
  const FLOOR = `bool rock(vec2 w){return w.y<0.&&abs(w.x)<EDGE;}`;
  const pCurl = shader({ tV, px }, `uniform sampler2D tV;uniform vec2 px;void main(){float l=texture2D(tV,u-vec2(px.x,0.)).y,r=texture2D(tV,u+vec2(px.x,0.)).y,b=texture2D(tV,u-vec2(0.,px.y)).x,t=texture2D(tV,u+vec2(0.,px.y)).x;gl_FragColor=vec4((r-l-t+b)*.5,0.,0.,1.);}`);
  const pWind = shader({ tV, tD, tC, uM, px, dt, time, who }, `uniform sampler2D tV,tD,tC,uM;uniform vec2 px;uniform float dt,time;uniform vec4 who[2];${FLOOR}
void main(){vec2 w=O+u*D,v=texture2D(tV,u-dt*texture2D(tV,u).xy/D).xy;vec4 d=texture2D(tD,u);float T=smoothstep(.15,.6,max(d.r,max(d.g,d.b)));v*=exp(-dt*mix(3.2,${f(.5 * TINT[8])},T));
v.y-=dt*15.*T;
float l=abs(texture2D(tC,u-vec2(px.x,0.)).x),r=abs(texture2D(tC,u+vec2(px.x,0.)).x),b=abs(texture2D(tC,u-vec2(0.,px.y)).x),t=abs(texture2D(tC,u+vec2(0.,px.y)).x),c=texture2D(tC,u).x;vec2 g=vec2(t-b,l-r);g/=length(g)+1e-3;v+=g*c*dt*5.;
vec4 n=texture2D(uM,w*.12+vec2(time*.05,-time*.07));v+=dt*T*(n.xy-.5)*vec2(22.,18.);
for(int i=0;i<2;i++){vec2 q=(w-who[i].xy)/vec2(.42,.98);v*=1.-smoothstep(1.,.55,length(q))*who[i].z;}
if(rock(w))v=vec2(0.);else if(rock(w-vec2(0.,D.y*px.y*1.5)))v=vec2(v.x*.975,max(v.y,0.));
float s=length(v);if(!(s<1e4))v=vec2(0.);else v*=min(1.,17./max(s,1e-3));gl_FragColor=vec4(v,0.,1.);}`);
  const pDiv = shader({ tV, px }, `uniform sampler2D tV;uniform vec2 px;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x;vec3 c=texture2D(tV,u).xyz;if(rock(w)){gl_FragColor=vec4(0.);return;}float l=texture2D(tV,u-vec2(px.x,0.)).x,r=texture2D(tV,u+vec2(px.x,0.)).x,b=texture2D(tV,u-vec2(0.,px.y)).y,t=texture2D(tV,u+vec2(0.,px.y)).y;if(rock(w-vec2(0.,h)))b=-c.y;gl_FragColor=vec4(.5*(r-l+t-b)/h-c.z,0.,0.,1.);}`);
  const keep = { value: 1 }, pPress = shader({ tP, tS, px, keep }, `uniform sampler2D tP,tS;uniform vec2 px;uniform float keep;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x,c=texture2D(tP,u).x,l=texture2D(tP,u-vec2(px.x,0.)).x,r=texture2D(tP,u+vec2(px.x,0.)).x,b=texture2D(tP,u-vec2(0.,px.y)).x,t=texture2D(tP,u+vec2(0.,px.y)).x;if(rock(w-vec2(0.,h)))b=c;vec2 e=smoothstep(vec2(0.),vec2(.02),min(u,1.-u));gl_FragColor=vec4(clamp((l+r+b+t)*keep-h*h*texture2D(tS,u).x,-400.,400.)*.25*e.x*e.y,0.,0.,1.);}`);
  const pGrad = shader({ tP, tV, px }, `uniform sampler2D tP,tV;uniform vec2 px;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x,c=texture2D(tP,u).x,l=texture2D(tP,u-vec2(px.x,0.)).x,r=texture2D(tP,u+vec2(px.x,0.)).x,b=texture2D(tP,u-vec2(0.,px.y)).x,t=texture2D(tP,u+vec2(0.,px.y)).x;bool on=rock(w-vec2(0.,h));if(on)b=c;vec2 v=texture2D(tV,u).xy-.5*vec2(r-l,t-b)/h;if(on)v.y=max(v.y,0.);if(rock(w))v=vec2(0.);gl_FragColor=vec4(v,0.,1.);}`);
  // The water itself. r, g, b: how much of it there is behind, in front, and all over the floor. a: how fresh it is. Its edge is pulled tight every step (half full either becomes full or empty), and old water lets go from the edge inwards
  const pBody = shader({ tV, tD, dt, dx }, `uniform sampler2D tV,tD;uniform float dt;uniform vec2 dx;${FLOOR}void main(){vec2 w=O+u*D,q=u-dt*texture2D(tV,u).xy/D;vec4 d=texture2D(tD,q);d.rgb+=(texture2D(tD,q+vec2(dx.x,0.)).rgb+texture2D(tD,q-vec2(dx.x,0.)).rgb+texture2D(tD,q+vec2(0.,dx.y)).rgb+texture2D(tD,q-vec2(0.,dx.y)).rgb-4.*d.rgb)*.11;
float young=smoothstep(.06,.46,d.a);vec3 c=clamp(d.rgb,0.,1.);c+=c*(1.-c)*(c-mix(.86,.52,young))*min(.8,dt*30.);c-=dt*mix(3.4,0.,young);d=vec4(c,d.a*exp(-dt*1.9)-dt*.06);
vec2 e=smoothstep(vec2(0.),vec2(.03),min(u,1.-u));d*=e.x*e.y;if(rock(w+vec2(0.,.03))||!(d.r+d.g+d.b+d.a<1e3))d=vec4(0.);gl_FragColor=clamp(d,vec4(0.),vec4(1.));}`);
  // how thick it is: the same picture, much softer. That is what makes it look round
  const BLUR = `uniform sampler2D tD;uniform vec2 way;void main(){vec4 c=texture2D(tD,u)*.2042;c+=(texture2D(tD,u+way*1.4)+texture2D(tD,u-way*1.4))*.3040;c+=(texture2D(tD,u+way*3.3)+texture2D(tD,u-way*3.3))*.0939;gl_FragColor=c;}`, pBlur = shader({ tD, way }, BLUR);

  // ---------- what the moves pour in: short pieces of a way ----------
  const quad = new THREE.PlaneGeometry(2, 2), drops = new THREE.InstancedBufferGeometry(); drops.index = quad.index; drops.setAttribute('position', quad.attributes.position); drops.instanceCount = 0;
  const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); drops.setAttribute(n, a); return a; }, A = at('iA'), B = at('iB'), C = at('iC'), S = at('iS'), G = at('iG'); let count = 0;
  const DROP = AREA + `attribute vec4 iA,iB,iC,iS,iG;varying vec2 w;varying vec4 vA,vB,vC,vS,vG;void main(){vG=iG;vec2 a=iA.xy,b=iA.zw,d=b-a;float l=length(d),R=max(iB.x,iG.y);d=l>1e-4?d/l:vec2(1.,0.);w=(a+b)*.5+d*position.x*(l*.5+R*1.5)+vec2(-d.y,d.x)*position.y*R*1.5;vA=iA;vB=iB;vC=iC;vS=iS;gl_Position=vec4((w-O)/D*2.-1.,0.,1.);}`;
  const NEAR = `varying vec2 w;varying vec4 vA,vB,vC,vS,vG;uniform sampler2D uM;uniform float time;vec3 rel(){vec2 d=vA.zw-vA.xy;float k=clamp(dot(w-vA.xy,d)/max(dot(d,d),1e-6),0.,1.);return vec3(w-vA.xy-d*k,k);}`;
  const paint = (frag, o) => { const m = new THREE.Mesh(drops, new THREE.ShaderMaterial({ uniforms: { uM, time }, vertexShader: DROP, fragmentShader: NEAR + frag, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, ...o })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { s }; };
  const pBlow = paint(`void main(){vec3 k=rel();vec2 r=k.xy;float l=length(r)/(mix(vB.x,vG.y,k.z)*1.15),a=(1.-smoothstep(.55,1.2,l))*vS.w;if(a<.004)discard;vec2 q=r/max(length(r),.02);gl_FragColor=vec4(vB.yz+(q*vS.x+vec2(-q.y,q.x)*vS.y)*smoothstep(0.,.5,l),vB.w,a);}`, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const pPour = paint(`void main(){vec3 k=rel();float n=texture2D(uM,w*.55+vec2(0.,-time*1.1)).z-.5,l=length(k.xy)/mix(vB.x,vG.y,k.z)+n*vC.w*2.,a=1.-smoothstep(.72,1.28,l);if(vS.z>.001)a*=smoothstep(vS.z-.2,vS.z+.1,l);if(a<.004)discard;gl_FragColor=vec4(vC.xyz*a,vG.x*a);}`, { blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  // where there may be water: only that part is worked out and drawn. Each box holds a quarter of a second
  const boxes = Array.from({ length: 11 }, () => [...NONE]), box = [...NONE]; let now = boxes[0], turn = 0, spent = 0, deep = 0;
  /** Water from (x0, y0) to (x1, y1), r thick (r1: at the other end). back, front, rows: whether it runs behind the fighters, in front of them, and all over the floor. vx, vy: how fast it runs (m/s), k: how strongly it drags the rest along,
      radial: away from the middle, swirl: around it, grow: how fast it expands, hole: 0 to 1, only a ring, rag: how uneven its edge is, fresh: how long it lasts (1 = about a second), wet: 0 = only the push, no water. */
  function emit(x0, y0, x1, y1, r, o = {}) {
    if (!able || count >= MAX || !(Number.isFinite(x0 + y0 + x1 + y1 + r))) return; const i = count++ * 4, h = o.wet ?? 1; r = Math.max(r, .012); const r1 = Math.max(.012, o.r1 ?? r), big = Math.max(r, r1);
    A.array[i] = x0; A.array[i + 1] = y0; A.array[i + 2] = x1; A.array[i + 3] = y1; B.array[i] = r; B.array[i + 1] = o.vx || 0; B.array[i + 2] = o.vy || 0; B.array[i + 3] = o.grow || 0;
    C.array[i] = h * (o.back ?? 0); C.array[i + 1] = h * (o.front ?? 1); C.array[i + 2] = h * (o.rows || 0); C.array[i + 3] = o.rag ?? .14; S.array[i] = o.radial || 0; S.array[i + 1] = o.swirl || 0; S.array[i + 2] = o.hole || 0; S.array[i + 3] = o.k ?? .6; G.array[i] = o.fresh ?? 1; G.array[i + 1] = r1;
    if (h > 0) { alive = LIFE; if (o.rows) deep = LIFE; const w = (o.radial || 0) * .15 + big, b = now, vx = o.vx || 0, vy = o.vy || 0; b[0] = Math.min(b[0], Math.min(x0, x1) - w - 1.2 - Math.abs(vx) * .2); b[2] = Math.max(b[2], Math.max(x0, x1) + w + 1.2 + Math.abs(vx) * .2); b[1] = Math.min(b[1], y0 < .2 || y1 < .2 ? -1.6 : -.2); b[3] = Math.max(b[3], Math.max(y0, y1) + w + 1.0 + Math.max(0, vy) * .25); }
  }

  // ---------- what you see ----------
  const LOOK = `varying vec3 vW;uniform sampler2D tD,tB,tV,uM,uN;uniform float time,uFlat;uniform vec4 uL;uniform vec3 uC;${AREA}
float B(vec2 u){return dot(texture2D(tB,u).rgb,uC);}
void main(){vec2 p=vec2(vW.x+uL.x,vW.y/uL.y),u=(p-O)/D;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)discard;if(B(u)<.02)discard;
vec2 v=texture2D(tV,u).xy;float s=length(v);vec2 go=v/(s+1.5);v/=1.+s*.10;float f=time*1.6,a=fract(f),b=fract(f+.5),m=abs(a*2.-1.);
vec2 l=go*.50;vec4 P=vec4(0.),Q=vec4(0.);for(int i=0;i<4;i++){vec2 r=p+l*(float(i)-1.5);P+=texture2D(uM,r*.95-v*a*.105+floor(f)*.37);Q+=texture2D(uM,r*.95-v*b*.105+floor(f+.5)*.61+.4);}vec4 N=mix(P,Q,m)*.25-.5;
vec2 w=u+N.zw*.10/D;float d=dot(texture2D(tD,w).rgb,uC);if(abs(vW.x)<EDGE)d*=smoothstep(-.02,.10,vW.y+N.x*.16);
float aa=max(.10,fwidth(d)*.8),cov=smoothstep(.5-aa,.5+aa,d);if(cov<.01)discard;
vec2 e=.055/D,e2=.024/D;float t=B(w);vec2 g=vec2(B(w+vec2(e.x,0.))-B(w-vec2(e.x,0.)),B(w+vec2(0.,e.y))-B(w-vec2(0.,e.y)));
float n1=N.x*3.0,n2=N.y*3.0,vein=exp(-n2*n2*26.),vein2=exp(-(n1-.32)*(n1-.32)*40.);vec2 side=vec2(-go.y,go.x);
vec3 n=normalize(vec3(-g*3.4+side*(n1*1.1+n2*.5)+N.zw*.50,.80));
float dome=smoothstep(.30,.98,t),up=n.y*.5+.5,rim=1.-n.z;
vec3 C=mix(${tint(0)},${tint(1)},dome);C=mix(C,${tint(2)},smoothstep(-.15,.55,n1)*.60);C=mix(C,${tint(3)},vein*(.28+.30*smoothstep(1.,6.,s)));C=mix(C,${tint(4)},vein2*.42*smoothstep(1.5,7.,s));
C*=.62+.62*smoothstep(.12,.85,up);C=mix(C,${tint(5)},smoothstep(.66,1.,up)*rim*.80);
vec3 h1=normalize(vec3(-.36,.62,1.15)),h2=normalize(vec3(.55,.25,1.1));float s1=pow(max(0.,dot(n,h1)),70.),s2=pow(max(0.,dot(n,h2)),40.);
float skin=1.-smoothstep(.62,.99,d),fast=smoothstep(2.,8.,s);C=mix(C,${tint(6)},skin*(.28+.42*fast));
float crest=smoothstep(.30,.62,n2*.8+fast*.22-dome*.12)*fast;C=mix(C,${tint(7)},crest*.8);C+=vec3(1.)*(s1*1.25+s2*.35);
float al=cov*clamp(mix(.80,.93,dome)+s1*.4+crest*.2,0.,1.)*uL.w;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`;
  const flat = { value: 0 }, plane = new THREE.PlaneGeometry(1, 1), layer = (z, order, color, shift, tall, a = 1) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tD, tB, tV, uM, uN, time, uFlat: flat, uL: { value: new THREE.Vector4(shift, tall, 0, a) }, uC: { value: new THREE.Vector3(...color) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: LOOK })); m.position.z = z; m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m); return { m, z, shift, tall }; };
  const layers = [layer(-1.30, 1.7, [0, 0, 1], .7, 1.05, .95), layer(-.44, 2.0, [1, 0, 0], 0, 1), layer(.50, 4.8, [0, 1, 0], 0, 1), layer(1.15, 6.3, [0, 0, 1], -.8, .62, .95)];

  /** One step. people: the two fighters, the water has to go around them. */
  function step(d, people) {
    if (!able) { count = 0; return; } alive -= d; deep -= d; const on = alive > 0; layers.forEach((l, i) => { l.m.visible = on && (i % 3 !== 0 || deep > 0); }); if (!on) { count = 0; ready = false; return; } if (d <= 0) { count = 0; return; }
    if (!wind) { wind = pair(VW, VH); press = pair(VW, VH); body = pair(DW, DH); thick = pair(BW, BH); curl = target(VW, VH); div = target(VW, VH); }
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, xr = renderer.xr.enabled; renderer.xr.enabled = false;
    if (!ready) { ready = true; const c = renderer.getClearColor(new THREE.Color()), k = renderer.getClearAlpha(); renderer.setClearColor(0, 0); for (const t of [wind.a, press.a, body.a, body.b, thick.a, thick.b]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setClearColor(c, k); }
    d = Math.min(d, 1 / 28); clock += d; dt.value = d; time.value = clock % 600; people.forEach((q, i) => who.value[i].set(q.x, q.y, q.k, 0)); for (const a of [A, B, C, S, G]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, count * 4)); a.needsUpdate = true; } drops.instanceCount = count;
    for (const k of [0, 1]) { box[k] = Math.max(k ? Y0 : X0, Math.min(...boxes.map(b => b[k]))); box[k + 2] = Math.min(k ? Y0 + H : X0 + W, Math.max(...boxes.map(b => b[k + 2]))); } const c0 = Math.max(0, Math.floor((box[0] - X0) / W * DW)), r0 = Math.max(0, Math.floor((box[1] - Y0) / H * DH)), patch = [c0, r0, Math.max(1, Math.min(DW, Math.ceil((box[2] - X0) / W * DW)) - c0), Math.max(1, Math.min(DH, Math.ceil((box[3] - Y0) / H * DH)) - r0)];
    renderer.autoClear = false; tV.value = wind.a.texture; tD.value = body.a.texture; run(pCurl, curl); tC.value = curl.texture; run(pWind, wind.b); wind.swap(); if (count) run(pBlow, wind.a);
    tV.value = wind.a.texture; run(pDiv, div); tS.value = div.texture; for (let i = 0; i < ROUNDS * thrift; i++) { keep.value = i ? 1 : .8; tP.value = press.a.texture; run(pPress, press.b); press.swap(); }
    tP.value = press.a.texture; run(pGrad, wind.b); wind.swap(); tV.value = wind.a.texture; body.b.scissorTest = true; body.b.scissor.set(...patch); run(pBody, body.b); body.b.scissorTest = false; body.swap(); if (count) run(pPour, body.a);
    tD.value = body.a.texture; way.value.set(1 / BW, 0); run(pBlur, thick.b); tD.value = thick.b.texture; way.value.set(0, 1 / BH); run(pBlur, thick.a); tD.value = body.a.texture; tB.value = thick.a.texture;
    renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.xr.enabled = xr;
    const b = box; layers.forEach(l => { const x0 = Math.max(X0, b[0]) - l.shift, x1 = Math.min(X0 + W, b[2]) - l.shift, y0 = Math.max(Y0, b[1]) * l.tall, y1 = Math.min(Y0 + H, b[3]) * l.tall; l.m.position.set((x0 + x1) / 2, (y0 + y1) / 2, l.z); l.m.scale.set(Math.max(.01, x1 - x0), Math.max(.01, y1 - y0), 1); });
    count = 0; spent += d; if (spent > .25) { spent = 0; turn = (turn + 1) % boxes.length; now = boxes[turn]; now.splice(0, 4, ...NONE); }
  }
  return { emit, step, able, reset() { alive = 0; count = 0; ready = false; deep = 0; boxes.forEach(b => b.splice(0, 4, ...NONE)); layers.forEach(l => { l.m.visible = false; }); }, set thrift(v) { thrift = v; }, set flat(v) { flat.value = v ? 1 : 0; }, get alive() { return alive > 0; } };
}
