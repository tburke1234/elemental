// One single body of fire for the whole map. Every Fire move pours heat and wind into it, and it moves by itself: it rises, curls, runs along the floor, goes around people and dies down.
// So nothing is ever stuck on: a flame starts in his fist, and whatever it turns into is still the same fire. It is only a picture: the rules never look at it.
// Smoke is the same thing with other numbers (smoky): it hangs in the air for longer, rolls instead of licking upwards, shades itself, and carries embers that glow inside it.
import * as THREE from 'three';
import { RULES } from './data.js';
import { SHARED } from './golem.js';
import { soft, BLAZE } from './flow.js';

const X0 = -9.6, Y0 = -1.6, W = 19.2, H = 9.6, E = RULES.edge, MAX = 260, f = x => { const s = x.toFixed(4); return s; };
const AREA = `const vec2 O=vec2(${f(X0)},${f(Y0)}),D=vec2(${f(W)},${f(H)});const float EDGE=${f(E)};`, FULL = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

// The stench of Poison is smoke too ('stink'): green where the light falls on it, and purple underneath.
// Shadow is smoke that is heavy ('shadow'): it clings to the floor, tears into strands and is gone sooner. Black, with light only along its edges.
// Wind is the same thing once more ('wind'): there and gone, hardly to be seen, only thin pale threads that lie along the way it blows.
export function makeInferno(scene, renderer, small, kind = '') {
  const inky = kind === 'shadow', stink = kind === 'stink', smoky = kind === 'smoke' || inky || stink, airy = kind === 'wind', slim = smoky || airy;
  const able = !!renderer && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')), VW = small ? slim ? 160 : 192 : slim ? 256 : 320, VH = VW / 2, DW = small ? slim ? 640 : 768 : slim ? 1024 : 1152, DH = DW / 2, ROUNDS = small ? 10 : 16, cell = W / VW;
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }), pair = (w, h) => ({ a: target(w, h), b: target(w, h), swap() { [this.a, this.b] = [this.b, this.a]; } });
  let thrift = 1, wind, heat, press, curl, div, ready = false, alive = 0, clock = 0; const cam = new THREE.Camera(), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tV = { value: null }, tD = { value: null }, tC = { value: null }, tP = { value: null }, tS = { value: null }, uM = { value: soft() }, dt = { value: 0 }, time = { value: 0 }, px = { value: new THREE.Vector2(1 / VW, 1 / VH) }, who = { value: [new THREE.Vector4(), new THREE.Vector4()] };
  const shader = (uniforms, fragmentShader) => { const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader: 'varying vec2 u;' + AREA + fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { s, u: uniforms }; };
  const run = (p, to) => { renderer.setRenderTarget(to); renderer.render(p.s, cam); };

  // ---------- the steps ----------
  const FLOOR = `bool rock(vec2 w){return w.y<0.&&abs(w.x)<EDGE;}`;
  const pCurl = shader({ tV, px }, `uniform sampler2D tV;uniform vec2 px;void main(){float l=texture2D(tV,u-vec2(px.x,0.)).y,r=texture2D(tV,u+vec2(px.x,0.)).y,b=texture2D(tV,u-vec2(0.,px.y)).x,t=texture2D(tV,u+vec2(0.,px.y)).x;gl_FragColor=vec4((r-l-t+b)*.5,0.,0.,1.);}`);
  const pWind = shader({ tV, tD, tC, uM, px, dt, time, who }, `uniform sampler2D tV,tD,tC,uM;uniform vec2 px;uniform float dt,time;uniform vec4 who[2];${FLOOR}
void main(){vec2 w=O+u*D,v=texture2D(tV,u-dt*texture2D(tV,u).xy/D).xy*exp(-dt*${airy ? '1.3' : smoky ? '1.5' : '1.1'});vec4 d=texture2D(tD,u);float T=min(max(d.r,max(d.g,d.b)),1.6);
v.y+=${airy ? 'dt*.5*T' : smoky ? inky ? 'dt*(.30*T+5.*min(d.a,1.))' : 'dt*(1.1*T+9.*min(d.a,1.))' : 'dt*(6.+11.*T)*T'};
float l=abs(texture2D(tC,u-vec2(px.x,0.)).x),r=abs(texture2D(tC,u+vec2(px.x,0.)).x),b=abs(texture2D(tC,u-vec2(0.,px.y)).x),t=abs(texture2D(tC,u+vec2(0.,px.y)).x),c=texture2D(tC,u).x;vec2 g=vec2(t-b,l-r);g/=length(g)+1e-3;v+=g*c*dt*${airy ? '15.' : smoky ? '10.' : '13.'};
vec4 n=texture2D(uM,w*.15+vec2(time*.06,-time*${airy ? '.10' : smoky ? '.12' : '.42'})),m=texture2D(uM,w*.38+vec2(-time*.11,-time*${airy ? '.24' : smoky ? '.30' : '.95'}));v+=dt*min(T*1.8,1.)*${airy ? '.36' : smoky ? '.42' : '1.'}*((n.xy-.5)*vec2(44.,22.)+(m.zw-.5)*vec2(46.,26.));
for(int i=0;i<2;i++){vec2 q=(w-who[i].xy)/vec2(.44,.98);v*=1.-smoothstep(1.,.55,length(q))*who[i].z;}
if(rock(w))v=vec2(0.);else if(rock(w-vec2(0.,D.y*px.y*1.5)))v=vec2(v.x*.985,max(v.y,0.));
float s=length(v);if(!(s<1e4))v=vec2(0.);else v*=min(1.,17./max(s,1e-3));gl_FragColor=vec4(v,0.,1.);}`);
  const pDiv = shader({ tV, px }, `uniform sampler2D tV;uniform vec2 px;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x;vec3 c=texture2D(tV,u).xyz;if(rock(w)){gl_FragColor=vec4(0.);return;}float l=texture2D(tV,u-vec2(px.x,0.)).x,r=texture2D(tV,u+vec2(px.x,0.)).x,b=texture2D(tV,u-vec2(0.,px.y)).y,t=texture2D(tV,u+vec2(0.,px.y)).y;if(rock(w-vec2(0.,h)))b=-c.y;gl_FragColor=vec4(.5*(r-l+t-b)/h-c.z,0.,0.,1.);}`);
  const keep = { value: 1 }, pPress = shader({ tP, tS, px, keep }, `uniform sampler2D tP,tS;uniform vec2 px;uniform float keep;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x,c=texture2D(tP,u).x,l=texture2D(tP,u-vec2(px.x,0.)).x,r=texture2D(tP,u+vec2(px.x,0.)).x,b=texture2D(tP,u-vec2(0.,px.y)).x,t=texture2D(tP,u+vec2(0.,px.y)).x;if(rock(w-vec2(0.,h)))b=c;vec2 e=smoothstep(vec2(0.),vec2(.02),min(u,1.-u));gl_FragColor=vec4(clamp((l+r+b+t)*keep-h*h*texture2D(tS,u).x,-400.,400.)*.25*e.x*e.y,0.,0.,1.);}`);
  const pGrad = shader({ tP, tV, px }, `uniform sampler2D tP,tV;uniform vec2 px;${FLOOR}void main(){vec2 w=O+u*D;float h=D.x*px.x,c=texture2D(tP,u).x,l=texture2D(tP,u-vec2(px.x,0.)).x,r=texture2D(tP,u+vec2(px.x,0.)).x,b=texture2D(tP,u-vec2(0.,px.y)).x,t=texture2D(tP,u+vec2(0.,px.y)).x;bool on=rock(w-vec2(0.,h));if(on)b=c;vec2 v=texture2D(tV,u).xy-.5*vec2(r-l,t-b)/h;if(on)v.y=max(v.y,0.);if(rock(w))v=vec2(0.);gl_FragColor=vec4(v,0.,1.);}`);
  const pHeat = shader({ tV, tD, uM, dt, time }, `uniform sampler2D tV,tD,uM;uniform float dt,time;${FLOOR}void main(){vec2 w=O+u*D;vec4 d=texture2D(tD,u-dt*texture2D(tV,u).xy/D);float n=texture2D(uM,w*.33+vec2(0.,-time*.9)).x*.6+texture2D(uM,w*.8+vec2(.3,-time*1.6)).y*.4;
${airy ? 'd=max(d*exp(-dt*2.1)-dt*(.10+.9*smoothstep(.40,.70,n)),0.);' : inky ? 'd=max(d*exp(-dt*vec4(vec3(1.7),3.8))-dt*vec4(vec3(.55+2.1*smoothstep(.40,.70,n)),.2),0.);' : smoky ? 'd=max(d*exp(-dt*vec4(vec3(.55),3.2))-dt*vec4(vec3(.10+.75*smoothstep(.45,.75,n)),.12),0.);' : 'd=max(d*exp(-dt*(1.0+.8*d))-dt*vec4(.35+2.6*smoothstep(.40,.68,n)),0.);'}vec2 e=smoothstep(vec2(0.),vec2(.03),min(u,1.-u));d*=e.x*e.y;if(rock(w+vec2(0.,.03))||!(d.r+d.g+d.b<1e3))d=vec4(0.);gl_FragColor=min(d,vec4(2.));}`);

  // ---------- what the moves pour in: short pieces of a way, each with its own heat and wind ----------
  const LIFE = airy ? 1.7 : inky ? 1.7 : smoky ? 3.6 : 2, quad = new THREE.PlaneGeometry(2, 2), drops = new THREE.InstancedBufferGeometry(); drops.index = quad.index; drops.setAttribute('position', quad.attributes.position); drops.instanceCount = 0;
  const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); drops.setAttribute(n, a); return a; }, A = at('iA'), B = at('iB'), C = at('iC'), S = at('iS'), G = at('iG'); let count = 0;
  const DROP = AREA + `attribute vec4 iA,iB,iC,iS,iG;varying vec2 w;varying vec4 vA,vB,vC,vS;varying float vG;void main(){vG=iG.x;vec2 a=iA.xy,b=iA.zw,d=b-a;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);w=(a+b)*.5+d*position.x*(l*.5+iB.x*1.3)+vec2(-d.y,d.x)*position.y*iB.x*1.3;vA=iA;vB=iB;vC=iC;vS=iS;gl_Position=vec4((w-O)/D*2.-1.,0.,1.);}`;
  const NEAR = `varying vec2 w;varying vec4 vA,vB,vC,vS;varying float vG;uniform sampler2D uM;uniform float time;vec2 rel(){vec2 d=vA.zw-vA.xy;return w-vA.xy-d*clamp(dot(w-vA.xy,d)/max(dot(d,d),1e-6),0.,1.);}`;
  const paint = (frag, o) => { const m = new THREE.Mesh(drops, new THREE.ShaderMaterial({ uniforms: { uM, time }, vertexShader: DROP, fragmentShader: NEAR + frag, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, ...o })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { s }; };
  const pBlow = paint(`void main(){vec2 r=rel();float l=length(r)/vB.x,a=(1.-smoothstep(.45,1.15,l))*vS.w;if(a<.004)discard;vec2 q=r/max(length(r),.02);gl_FragColor=vec4(vB.yz+(q*vS.x+vec2(-q.y,q.x)*vS.y)*smoothstep(0.,.5,l),vB.w,a);}`, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const pPour = paint(`void main(){vec2 r=rel();float n=texture2D(uM,w*.7+vec2(0.,-time*1.3)).z*.6+texture2D(uM,w*1.7+vec2(.4,-time*2.1)).x*.4,l=length(r)/vB.x+(n-.5)*vC.w*2.;float a=1.-smoothstep(.30,1.05,l);a*=smoothstep(vS.z-.22,vS.z,l+.001+step(vS.z,.001));if(a<.004)discard;gl_FragColor=vec4(vC.xyz*a,vG*a);}`, { blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  // where there may be fire: only that part is worked out and drawn. Each box holds a quarter of a second, and no flame lives longer than all of them together
  const NONE = [99, 99, -99, -99], boxes = Array.from({ length: smoky ? 15 : 9 }, () => [...NONE]), box = [...NONE]; let now = boxes[0], turn = 0, spent = 0, deep = 0;
  /** Fire from (x0, y0) to (x1, y1), r thick. heat: 1 is orange, 1.5 white. back, front: how much of it burns behind and in front of the fighters, rows: how much of it also burns further back and further forward on the floor.
      vx, vy: the wind it brings (m/s), k: how strongly, radial: away from the middle, swirl: around it, grow: how fast it expands (explosions), hole: 0 to 1, only a ring, rag: how torn its edge is. glow: embers in it (only smoke has those). */
  function emit(x0, y0, x1, y1, r, o = {}) {
    if (!able || count >= MAX || !(Number.isFinite(x0 + y0 + x1 + y1 + r))) return; const i = count++ * 4, h = o.heat ?? 1.2; r = Math.max(r, cell * .8);
    A.array[i] = x0; A.array[i + 1] = y0; A.array[i + 2] = x1; A.array[i + 3] = y1; B.array[i] = r; B.array[i + 1] = o.vx || 0; B.array[i + 2] = o.vy ?? 1.5; B.array[i + 3] = o.grow || 0;
    C.array[i] = h * (o.back ?? 1); C.array[i + 1] = h * (o.front ?? .5); C.array[i + 2] = h * (o.rows || 0); C.array[i + 3] = o.rag ?? .3; S.array[i] = o.radial || 0; S.array[i + 1] = o.swirl || 0; S.array[i + 2] = o.hole || 0; S.array[i + 3] = o.k ?? .6; G.array[i] = o.glow || 0;
    if (h > 0) { alive = LIFE; if (o.rows) deep = LIFE; const w = (o.radial || 0) * .15 + r, b = now; b[0] = Math.min(b[0], Math.min(x0, x1) - w - .9 - Math.abs(o.vx || 0) * .2); b[2] = Math.max(b[2], Math.max(x0, x1) + w + .9 + Math.abs(o.vx || 0) * .2); b[1] = Math.min(b[1], Math.min(y0, y1) - w - .5 + Math.min(0, o.vy || 0) * .2); b[3] = Math.max(b[3], Math.max(y0, y1) + w + 2.4 + Math.max(0, o.vy || 0) * .2); }
  }

  // ---------- what you see: the same fire a few times, at different depths ----------
  const FUME = `varying vec3 vW;uniform sampler2D tD,tV,uM;uniform float time,uFlat;uniform vec4 uL;uniform vec3 uC;${AREA}
void main(){vec2 p=vec2(vW.x+uL.x,vW.y/uL.y),u=(p-O)/D;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)discard;vec2 v=texture2D(tV,u).xy;v/=1.+length(v)*.16;float f=time*.8,a=fract(f),b=fract(f+.5),m=abs(a*2.-1.);
vec2 q=vec2(p.x,vW.y)*.40;vec4 A=mix(texture2D(uM,q-v*a*.09+floor(f)*.37),texture2D(uM,q-v*b*.09+floor(f+.5)*.61+.4),m),B=mix(texture2D(uM,q*2.1-v*a*.19+floor(f)*.23),texture2D(uM,q*2.1-v*b*.19+floor(f+.5)*.47+.2),m);
float n=(.42-abs(A.z*2.-1.))*.95+(.42-abs(B.x*2.-1.))*.60;vec2 w=u+((A.xy-.5)*.44+(B.zw-.5)*.20)/D;vec4 d=texture2D(tD,w);float h=dot(d.rgb,uC),e=max(0.,h*(1.+n*.55)+n*.34*smoothstep(.02,.35,h)*(1.-smoothstep(1.,1.7,h)));
float cov=smoothstep(.05,.05+uL.z,e)*(abs(vW.x)<${RULES.edge.toFixed(1)}?smoothstep(-.02,.34,vW.y+(A.z-.5)*.35):1.);if(cov<.006)discard;
vec2 q1=q+vec2(-.035,.055);vec4 A1=mix(texture2D(uM,q1-v*a*.09+floor(f)*.37),texture2D(uM,q1-v*b*.09+floor(f+.5)*.61+.4),m),B1=mix(texture2D(uM,q1*2.1-v*a*.19+floor(f)*.23),texture2D(uM,q1*2.1-v*b*.19+floor(f+.5)*.47+.2),m);
float n1=(.42-abs(A1.z*2.-1.))*.95+(.42-abs(B1.x*2.-1.))*.60,h1=dot(texture2D(tD,w+vec2(-.08,.14)/D).rgb,uC),h2=dot(texture2D(tD,w+vec2(-.22,.40)/D).rgb,uC),h3=dot(texture2D(tD,w+vec2(-.40,.85)/D).rgb,uC);
float l=clamp(exp(-(h1*.35+h2*.75+h3*.55))*.62+(n-n1)*.62+(h-h1)*.42+n*.20+.06,0.,1.);
${inky ? `vec3 C=mix(vec3(.003,.0015,.007),vec3(.010,.0045,.026),smoothstep(0.,.42,l));C=mix(C,vec3(.034,.014,.092),smoothstep(.38,.84,l));C=mix(C,vec3(.120,.052,.330),smoothstep(.80,1.10,l));
C+=vec3(.66,.25,1.75)*smoothstep(.05,.11,e)*(1.-smoothstep(.12,.30,e))*(.25+.75*B.w);
float g=min(1.6,d.a)*(1.-smoothstep(-.08,.28,n+(n-n1)*.5))*smoothstep(.15,.7,e);g*=.35+1.35*smoothstep(.30,.68,B.y*.6+A.y*.4);C=C*(1.-.6*min(1.,g*1.3))+mix(vec3(.10,.015,.34),vec3(1.05,.42,2.5),smoothstep(.22,.95,g))*min(1.,g*1.6)+vec3(1.2,.95,1.5)*smoothstep(.85,1.6,g);` : stink ? `vec3 C=mix(vec3(.030,.014,.046),vec3(.040,.066,.016),smoothstep(0.,.34,l));C=mix(C,vec3(.150,.285,.022),smoothstep(.24,.66,l));C=mix(C,vec3(.50,.74,.10),smoothstep(.62,1.05,l));
float g=min(1.6,d.a)*(1.-smoothstep(-.08,.28,n+(n-n1)*.5))*smoothstep(.15,.7,e);g*=.35+1.35*smoothstep(.30,.68,B.y*.6+A.y*.4);C=C*(1.-.6*min(1.,g*1.3))+mix(vec3(.16,.34,.008),vec3(.95,1.75,.08),smoothstep(.22,.95,g))*min(1.,g*1.6)+vec3(.9,1.2,.35)*smoothstep(.85,1.6,g);` : `vec3 C=mix(vec3(.025,.022,.034),vec3(.079,.072,.100),smoothstep(0.,.34,l));C=mix(C,vec3(.208,.194,.252),smoothstep(.24,.66,l));C=mix(C,vec3(.48,.452,.56),smoothstep(.62,1.05,l));
float g=min(1.6,d.a)*(1.-smoothstep(-.08,.28,n+(n-n1)*.5))*smoothstep(.15,.7,e);g*=.35+1.35*smoothstep(.30,.68,B.y*.6+A.y*.4);C=C*(1.-.8*min(1.,g*1.3))+mix(vec3(.26,.024,.006),vec3(2.1,.50,.05),smoothstep(.22,.95,g))*min(1.,g*1.6)+vec3(1.6,1.0,.35)*smoothstep(.85,1.6,g);`}gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*mix(.70,.97,smoothstep(.08,.6,e)))*uL.w;}`;
  // wind: a breath of haze, and in it threads that are drawn out along the way it blows
  const BREEZE = `varying vec3 vW;uniform sampler2D tD,tV,uM;uniform float time,uFlat;uniform vec4 uL;uniform vec3 uC;${AREA}
void main(){vec2 p=vec2(vW.x+uL.x,vW.y/uL.y),u=(p-O)/D;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)discard;vec2 v=texture2D(tV,u).xy;float s=length(v);vec2 go=v/(s+1.2);v/=1.+s*.10;float f=time*2.2,a=fract(f),b=fract(f+.5),m=abs(a*2.-1.);
float h=dot(texture2D(tD,u+(texture2D(uM,p*.5+vec2(0.,-time*.3)).xy-.5)*.16/D).rgb,uC);if(h<.012)discard;
vec2 q=vec2(p.x,vW.y),l=go*.34;vec4 A=vec4(0.),B=vec4(0.);for(int i=0;i<4;i++){vec2 r=q+l*(float(i)-1.5);A+=texture2D(uM,r*.85-v*a*.060+floor(f)*.37);B+=texture2D(uM,r*.85-v*b*.060+floor(f+.5)*.61+.4);}vec4 N=mix(A,B,m)*.25;
float n=(N.x-.5)*2.6,n2=(N.y-.5)*3.0,t1=exp(-n*n*26.),t2=exp(-n2*n2*34.),soft=smoothstep(-.7,.9,(N.z-.5)*2.4+n*.4),e=min(h,1.3),in1=smoothstep(.012,.05+uL.z,h);
float thread=(t1*.85+t2*.55)*smoothstep(.03,.55,h+soft*.18),al=in1*(.025+.115*e*soft+.47*thread*min(1.,.35+e))*(abs(vW.x)<${RULES.edge.toFixed(1)}?smoothstep(-.02,.22,vW.y):1.);
vec3 C=mix(vec3(.13,.43,.39),vec3(.66,.97,.90),clamp(thread*1.1+soft*.25,0.,1.));gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
al=min(al*uL.w*uFlat,.78);if(al<.004)discard;gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`;
  const LOOK = airy ? BREEZE : smoky ? FUME : `varying vec3 vW;uniform sampler2D tD,tV,uM;uniform float time,uFlat;uniform vec4 uL;uniform vec3 uC;${AREA}${BLAZE}
void main(){vec2 p=vec2(vW.x+uL.x,vW.y/uL.y),u=(p-O)/D;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)discard;vec2 v=texture2D(tV,u).xy;v/=1.+length(v)*.13;float f=time*1.7,a=fract(f),b=fract(f+.5),m=abs(a*2.-1.);
vec2 q=p*vec2(.66,.36);vec4 A=mix(texture2D(uM,q-v*a*.115+floor(f)*.37),texture2D(uM,q-v*b*.115+floor(f+.5)*.61+.4),m),B=mix(texture2D(uM,q*2.6-v*a*.30+floor(f)*.23),texture2D(uM,q*2.6-v*b*.30+floor(f+.5)*.47+.2),m);
vec4 d=texture2D(tD,u+((A.xy-.5)*vec2(.34,.62)+(B.zw-.5)*vec2(.14,.24))/(1.+length(texture2D(tV,u).xy)*.14)/D);float h=dot(d.rgb,uC),n=(A.z-.5)*.75+(B.x-.5)*.55,e=max(0.,h*(1.+n*.62)+n*.40*smoothstep(.02,.35,h)*(1.-smoothstep(.8,1.5,h)));
float cov=smoothstep(.07,.07+uL.z,e),halo=smoothstep(0.,.30,h)*uFlat;if(max(cov,halo)<.006)discard;
vec3 C=blaze(e*(.38+.40*e)-.02+n*.26*smoothstep(.2,.7,e));gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.36,.07)*halo*(1.-cov),cov*mix(.80,.97,smoothstep(.15,.5,e)))*uL.w;}`;
  const flat = { value: airy ? 1 : .10 }, plane = new THREE.PlaneGeometry(1, 1), layer = (z, order, color, shift, tall, edge, a = 1) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tD, tV, uM, time, uFlat: flat, uL: { value: new THREE.Vector4(shift, tall, edge, a) }, uC: { value: new THREE.Vector3(...color) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: LOOK })); m.position.z = z; m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m); return { m, z, shift, tall }; };
  // poison gas is thinner than smoke: whoever stands in it can still be seen
  const layers = stink ? [layer(-1.45, 1.8, [0, 0, 1], .7, 1.10, .60, .62), layer(-.46, 2.05, [1, 0, 0], 0, 1, .55, .80), layer(.52, 5.1, [0, 1, 0], 0, 1, .70, .50), layer(1.25, 6.5, [0, 0, 1], -.8, .66, .75, .42)] : airy ? [layer(-1.45, 1.8, [0, 0, 1], .7, 1.08, .20, .8), layer(-.46, 2.05, [1, 0, 0], 0, 1, .20), layer(.52, 5.1, [0, 1, 0], 0, 1, .22), layer(1.25, 6.5, [0, 0, 1], -.8, .70, .24, .7)] : inky ? [layer(-1.45, 1.8, [0, 0, 1], .7, 1.08, .16), layer(-.46, 2.05, [1, 0, 0], 0, 1, .12), layer(.52, 5.1, [0, 1, 0], 0, 1, .20), layer(1.25, 6.5, [0, 0, 1], -.8, .62, .26, .85)] : smoky ? [layer(-1.45, 1.8, [0, 0, 1], .7, 1.10, .34), layer(-.46, 2.05, [1, 0, 0], 0, 1, .30), layer(.52, 5.1, [0, 1, 0], 0, 1, .42), layer(1.25, 6.5, [0, 0, 1], -.8, .66, .50, .80)] : [layer(-1.35, 1.9, [0, 0, 1], .55, 1.12, .12), layer(-.42, 2.1, [1, 0, 0], 0, 1, .10), layer(.50, 5, [0, 1, 0], 0, 1, .34), layer(1.15, 6.4, [0, 0, 1], -.7, .55, .16)];

  /** One step. people: the two fighters, the fire has to go around them. */
  function step(d, people) {
    if (!able) { count = 0; return; } alive -= d; deep -= d; const on = alive > 0; layers.forEach((l, i) => { l.m.visible = on && (i % 3 !== 0 || deep > 0); }); if (!on) { count = 0; ready = false; return; } if (d <= 0) { count = 0; return; }
    if (!wind) { wind = pair(VW, VH); press = pair(VW, VH); heat = pair(DW, DH); curl = target(VW, VH); div = target(VW, VH); }
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, xr = renderer.xr.enabled; renderer.xr.enabled = false;
    if (!ready) { ready = true; const c = renderer.getClearColor(new THREE.Color()), k = renderer.getClearAlpha(); renderer.setClearColor(0, 0); for (const t of [wind.a, press.a, heat.a, heat.b]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setClearColor(c, k); }
    d = Math.min(d, 1 / 28); clock += d; dt.value = d; time.value = clock % 600; people.forEach((q, i) => who.value[i].set(q.x, q.y, q.k, 0)); for (const a of [A, B, C, S, G]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, count * 4)); a.needsUpdate = true; } drops.instanceCount = count;
    for (const k of [0, 1]) { box[k] = Math.max(k ? Y0 : X0, Math.min(...boxes.map(b => b[k]))); box[k + 2] = Math.min(k ? Y0 + H : X0 + W, Math.max(...boxes.map(b => b[k + 2]))); } const c0 = Math.max(0, Math.floor((box[0] - X0) / W * DW)), r0 = Math.max(0, Math.floor((box[1] - Y0) / H * DH)), patch = [c0, r0, Math.max(1, Math.min(DW, Math.ceil((box[2] - X0) / W * DW)) - c0), Math.max(1, Math.min(DH, Math.ceil((box[3] - Y0) / H * DH)) - r0)];
    renderer.autoClear = false; tV.value = wind.a.texture; tD.value = heat.a.texture; run(pCurl, curl); tC.value = curl.texture; run(pWind, wind.b); wind.swap(); if (count) run(pBlow, wind.a);
    tV.value = wind.a.texture; run(pDiv, div); tS.value = div.texture; for (let i = 0; i < ROUNDS * thrift; i++) { keep.value = i ? 1 : .8; tP.value = press.a.texture; run(pPress, press.b); press.swap(); }
    tP.value = press.a.texture; run(pGrad, wind.b); wind.swap(); tV.value = wind.a.texture; heat.b.scissorTest = true; heat.b.scissor.set(...patch); run(pHeat, heat.b); heat.b.scissorTest = false; heat.swap(); if (count) run(pPour, heat.a); tD.value = heat.a.texture;
    renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.xr.enabled = xr;
    const b = box; layers.forEach(l => { const x0 = Math.max(X0, b[0]) - l.shift, x1 = Math.min(X0 + W, b[2]) - l.shift, y0 = Math.max(Y0, b[1]) * l.tall, y1 = Math.min(Y0 + H, b[3]) * l.tall; l.m.position.set((x0 + x1) / 2, (y0 + y1) / 2, l.z); l.m.scale.set(Math.max(.01, x1 - x0), Math.max(.01, y1 - y0), 1); });
    count = 0; spent += d; if (spent > .25) { spent = 0; turn = (turn + 1) % boxes.length; now = boxes[turn]; now.splice(0, 4, ...NONE); }
  }
  return { emit, step, able, reset() { alive = 0; count = 0; ready = false; deep = 0; boxes.forEach(b => b.splice(0, 4, ...NONE)); layers.forEach(l => { l.m.visible = false; }); }, set thrift(v) { thrift = v; }, set flat(v) { flat.value = airy ? v ? 1.35 : 1 : v ? .26 : .10; }, get alive() { return alive > 0; }, get heat() { return heat?.a; } };
}
