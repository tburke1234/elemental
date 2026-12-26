// The giant volcano behind the map, everything it throws, the meteors, and what an eruption does to the screen. Rules in magma-rules.js, numbers in data.js.
// The mountain stands between the last trees of a map and the painted hills behind them, so it looks far away. What it throws starts there and comes closer all the way to the stage, and past it.
import * as THREE from 'three';
import { ABILITIES, ULTS } from './data.js';
import { ASSETS, SHARED } from './golem.js';
import { BLAZE, EMBER, SMOKE, noise, soft } from './flow.js';
import { ground } from './stage.js';

const TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, dice = s => () => (s = s * 16807 % 2147483647) / 2147483647, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Where the crater is: this high, this far behind the stage, and this wide. foot: how far down the mountain goes. */
const TOP = 15.6, BACK = -38, MOUTH = 9.6, FOOT = -17, WIDE = 66;

export function makeEruption(scene, flow, circle, rockM, small) {
  const tex = { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime }, uKick = { value: 0 }, uUp = { value: 0 }, uAt = { value: new THREE.Vector3(0, TOP, BACK) }, O = new THREE.Object3D(), P = V(), Q = V(), S = V();
  const put = (g, m, order) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; o.visible = false; scene.add(o); return o; }, inst = (g, m, n, order) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.visible = false; if (order !== undefined) o.renderOrder = order; scene.add(o); return o; };
  const film = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };      // covers and glows at the same time: rgb is light, a is how much of what is behind it disappears

  // ---------- the mountain: flat stones like everything else here, and rivers of lava that find their way down ----------
  const R = dice(71), n = 64, m = 22, net = times(m, j => { const h = j / (m - 1), r0 = MOUTH + (WIDE - MOUTH) * (1 - h) ** 1.62; return times(n, i => { const a = i / n * TAU + (j % 2) * .05, ridge = 1 + (.10 * Math.sin(a * 5 + 1) + .07 * Math.sin(a * 11 + 2 + h * 3) + .05 * Math.sin(a * 19 - h * 5)) * Math.min(1, (1 - h) * 3 + .35) + (R() - .5) * .07, r = r0 * ridge; return V(Math.cos(a) * r, h * (TOP - FOOT) + (j === m - 1 ? (R() - .45) * 1.5 : (R() - .5) * .9 * (j ? 1 : 0)), Math.sin(a) * r * .24); }); });
  net.push(times(n, i => net[m - 1][i].clone().multiply(V(.78, 1, .78)).add(V(0, -1.6, 0))));
  const pos = [], uv = [], sh = []; for (let j = 0; j < net.length - 1; j++) for (let i = 0; i < n; i++) { const p = (a, b) => [net[b][a % n], a / n, b / (m - 1)], A = p(i, j), B = p(i + 1, j), C = p(i, j + 1), D = p(i + 1, j + 1); for (const t of (i + j) % 2 ? [[A, C, B], [B, C, D]] : [[A, C, D], [A, D, B]]) { const k = R(); for (const [q, u, v] of t) { pos.push(q.x, q.y, q.z); uv.push(u, v); sh.push(k); } } }
  const rockG = new THREE.BufferGeometry(); rockG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rockG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rockG.setAttribute('aS', new THREE.Float32BufferAttribute(sh, 1)); rockG.computeVertexNormals();
  const uHaze = { value: new THREE.Color('#5a3026') }, uFlow = { value: 0 }, peak = put(rockG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...tex, uKick, uHaze, uFlow, uUp },
    vertexShader: 'attribute float aS;varying vec2 vU;varying vec3 vN,vW;varying float vS;void main(){vU=uv;vS=aS;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vU;varying vec3 vN,vW;varying float vS;uniform sampler2D uN,uM;uniform float uTime,uKick,uFlow,uUp;uniform vec3 uHaze;${BLAZE}
void main(){vec3 n=normalize(vN);if(n.z<0.)n=-n;float y=vU.y,g=texture2D(uN,vW.xy*.085).x,g2=texture2D(uN,vW.xy*.31).y;
float up=max(0.,dot(n,normalize(vec3(-.45,.75,.48)))),fire=smoothstep(.55,1.,y);
vec3 C=mix(vec3(.060,.044,.046),vec3(.135,.098,.092),vS*.55+g*.45)*(.55+.6*g2)*(.22+1.15*up);C+=vec3(.95,.20,.03)*fire*fire*(.10+.30*max(0.,n.y))*(.7+uKick*.9);
float sd=texture2D(uM,vec2(vU.x*4.,y*.50)).x-.5,sf=texture2D(uM,vec2(vU.x*9.,y*1.4)).y-.5,a=vU.x*21.+(sd*2.6+sf*.8)*(1.-y*.75),id=floor(a),f=fract(a)-.5;float h1=fract(sin(id*12.99)*437.5),h2=fract(h1*37.7),h3=fract(h1*91.3);
float ends=1.02-uFlow*(.45+.75*h2),run=smoothstep(ends-.02,ends+.10,y),w=max(.004,(.05+.13*h3)*(1.15-.45*(1.-y))*run),d=abs(f-(h2-.5)*.45),riv=(1.-smoothstep(w*.45,w,d))*step(.30,h1)*smoothstep(0.,.2,run),halo=(1.-smoothstep(w*.4,w*3.6+.05,d))*step(.30,h1)*run;
float fl=texture2D(uM,vec2(vU.x*26.,y*3.4+uTime*.16)).z*.6+texture2D(uN,vec2(vU.x*40.,y*7.+uTime*.30)).x*.4;
float crack=(1.-smoothstep(0.,.045,abs(texture2D(uM,vW.xy*.10+3.).w-.5)))*smoothstep(.30,.95,y)*uFlow;
C=mix(C,blaze(.30+.75*fl+.30*fire+uKick*.25),max(riv,crack*.8));C+=vec3(1.,.17,.015)*halo*halo*(1.-riv)*(.42+.3*uKick);
float rim=smoothstep(.972,1.01,y);C=mix(C,blaze(.75+.5*fl+uKick*.4)*1.15,rim*uUp);
float haze=clamp((1.-smoothstep(-11.,9.,vW.y+(g-.5)*5.))*.90+.10,0.,1.);gl_FragColor=vec4(mix(C,uHaze*(.55+.5*uKick*.4),haze*(1.-riv*.55)),1.);${OUT}}` }), 0);

  // ---------- the sky behind it: a column of ash that spreads out until it covers everything, lit from below ----------
  const sky = put(new THREE.PlaneGeometry(136, 76), new THREE.ShaderMaterial({ ...film, uniforms: { ...tex, uKick, uAt, uK: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW;uniform sampler2D uN,uM;uniform float uTime,uKick;uniform vec3 uAt;uniform vec4 uK;${BLAZE}
float puffs(vec2 q,float t){float a=texture2D(uM,q-vec2(0.,t*.040)).x,b=texture2D(uN,q*1.25+a*.10-vec2(0.,t*.060)).y,c=texture2D(uN,q*2.9+b*.12-vec2(0.,t*.10)).z;return (1.-abs(a*2.-1.))*.46+(1.-abs(b*2.-1.))*.36+(1.-abs(c*2.-1.))*.18;}
void main(){vec2 p=vW.xy-uAt.xy;float t=uTime,r=length(p*vec2(.80,1.))+1e-3;vec2 q=p*.0165;q.x*=1.-.22*smoothstep(0.,34.,p.y);q+=(texture2D(uM,p*.009+vec2(t*.008,-t*.02)).xy-.5)*.16;
float h=puffs(q,t),to=puffs(q-p/r*.020,t),lit=clamp((h-to)*3.2+.5,0.,1.),big=texture2D(uM,p*.010-vec2(0.,t*.018)).z;
float side=abs(p.x)-(5.6+max(0.,p.y+2.)*.40),col=smoothstep(3.6,-3.,side+(h-.6)*13.)*smoothstep(-3.5,1.5,p.y),can=smoothstep(uK.y,uK.y+16.,p.y+(h-.5)*17.+22.-r*.10),D=max(col*uK.x,can*uK.z);
float near=exp(-r*.110),under=exp(-r*.046);vec3 C=mix(vec3(.010,.008,.010),vec3(.088,.064,.062),smoothstep(.25,.95,h*.75+big*.35))*(.55+.9*lit)*(.8+.6*uK.w);
C+=vec3(1.05,.17,.018)*under*lit*lit*(.30+.95*h)*(.72+uKick*1.0)*uK.x+blaze(.20+.8*near*h)*near*near*(.35+.9*uKick)*lit*uK.x*1.5;C+=vec3(.75,.62,1.)*uK.w*lit*h*.7;
float al=clamp(D*1.15,0.,1.)*.985;if(al<.004)discard;gl_FragColor=vec4(C,1.);${OUT}gl_FragColor=vec4(gl_FragColor.rgb*al,al);}` }), .2); sky.position.set(0, 8, BACK - 4.9);

  // ---------- fire that shoots up out of the crater ----------
  const fount = put(new THREE.PlaneGeometry(44, 30).translate(0, 13, 0), new THREE.ShaderMaterial({ ...film, uniforms: { ...tex, uKick, uK: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uN,uM;uniform float uTime,uKick;uniform vec4 uK;${BLAZE}
void main(){vec2 p=v+vec2(0.,1.6);float t=uTime,r=length(p*vec2(1.25,1.))+1e-3,a=atan(p.x,p.y+3.4),k=uK.x;float w=(texture2D(uM,vec2(a*.7,r*.045-t*.55)).x-.5)*.34;a+=w;
float s=texture2D(uM,vec2(a*1.9,r*.055-t*1.05)).y*.50+texture2D(uN,vec2(a*2.6+.3,r*.090-t*1.65)).x*.32+texture2D(uN,vec2(a*6.,r*.16-t*2.3)).z*.18,H=(6.5+15.*uKick)*(.62+.75*texture2D(uM,vec2(a*1.3+t*.10,t*.23)).z)*k,u=r/max(H,.1);
float fan=smoothstep(.95,.25,abs(a)*(1.15-.25*uKick)),d=(1.-u)*1.35+(s-.5)*2.3-.20;d*=fan;float cov=smoothstep(0.,.20,d)*fan*smoothstep(-2.2,.3,v.y+.4)*k;
vec3 C=blaze(d*.72+.18+.25*(1.-u));float gl=exp(-length(p*vec2(.8,1.))*.17)*(.55+.9*uKick)*k;if(cov+gl<.004)discard;gl_FragColor=vec4(C,1.);${OUT}gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.30,.05)*gl*gl*.55,cov*.80);}` }), .6); fount.position.z = BACK + .4;

  // ---------- what flies: boulders, the flames around them, and the smoke they leave in the air ----------
  const MANY = small ? 24 : 40, TRAIL = small ? 9 : 14, list = [], rocks = inst(ASSETS.geos.boulder, rockM, MANY); rocks.castShadow = true;
  const card = extra => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); const at = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(extra * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }; return { g, P: at('iP'), K: at('iK'), n: 0 }; };
  const CARD_V = 'attribute vec4 iP,iK;varying vec2 v;varying vec4 vK;void main(){v=position.xy;vK=iK;vec4 m=viewMatrix*vec4(iP.xyz,1.);vec2 a=vec2(cos(iK.x),sin(iK.x)),p=vec2(v.x*iP.w*SX,v.y*iP.w);m.xy+=a*p.x+vec2(-a.y,a.x)*p.y;gl_Position=projectionMatrix*m;}';
  const comets = card(MANY), cometM = put(comets.g, new THREE.ShaderMaterial({ ...film, uniforms: tex, vertexShader: CARD_V.replace('SX', '2.3'), fragmentShader: `varying vec2 v;varying vec4 vK;uniform sampler2D uM;uniform float uTime;${BLAZE}
void main(){float t=uTime,s=vK.y,x=v.x,b=smoothstep(.50,-1.,x),y=v.y+(texture2D(uM,vec2(x*.20+t*.9,.3+s)).x-.5)*.60*b;float h=length(vec2((x-.52)*2.35,y*1.02)),tail=mix(.02,.66,pow(smoothstep(-1.05,.42,x),.8))*sqrt(max(0.,1.-pow(max(0.,(x-.42)/.46),2.)))+.001;
float n=texture2D(uM,vec2(x*.17+t*1.25,y*.62+s)).z*.5+texture2D(uM,vec2(x*.24+t*1.9,y*1.25+s*1.7)).w*.32+texture2D(uM,vec2(x*.30+t*2.7,y*2.3+s)).x*.18;
float d=max(1.-h,(1.-abs(y)/tail)*.95)+(n-.5)*mix(.30,1.9,b),cov=smoothstep(0.,.16,d)*smoothstep(-1.,-.72,x)*(1.-smoothstep(.90,1.,x))*vK.z,halo=max(0.,1.-length(vec2((x-.2)*.9,v.y)))*.40;
float front=smoothstep(.55,.9,x)*(1.-smoothstep(.0,.5,d));vec3 C=blaze(d*.55+(n-.5)*.7+max(0.,1.-h)*.22+front*.65);float al=cov*mix(.35,.72,smoothstep(0.,.5,d));gl_FragColor=vec4(C,1.);${OUT}gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.36,.07)*halo*halo*(1.-cov)*vK.z,al);}` }), 4);
  const smokes = card(MANY * TRAIL), smokeM = put(smokes.g, new THREE.ShaderMaterial({ ...film, uniforms: tex, vertexShader: CARD_V.replace('SX', '1.'), fragmentShader: `varying vec2 v;varying vec4 vK;uniform sampler2D uN,uM;uniform float uTime;
void main(){float r=length(v);if(r>1.)discard;float s=vK.y,age=vK.w;vec2 q=v*.24+vec2(s*7.3,s*3.1);float n=texture2D(uM,q+vec2(0.,-uTime*.03)).x*.55+texture2D(uN,q*1.8).y*.45,d=(1.-r)*1.35+(n-.5)*1.7;float cov=smoothstep(.05,.95,d)*smoothstep(0.,.3,1.-r)*vK.z;if(cov<.004)discard;
vec3 C=mix(vec3(.050,.038,.038),vec3(.235,.185,.170),clamp(.5+.5*v.y+(n-.5)*1.3,0.,1.))+vec3(1.1,.26,.03)*pow(max(0.,1.-age*2.6),2.)*(.35+.8*n);gl_FragColor=vec4(C,1.);${OUT}gl_FragColor=vec4(gl_FragColor.rgb*cov,cov);}` }), 3.4);
  const marks = times(14, () => circle());

  // ---------- glowing ash in the air, all of it on its way to the camera: the graphics chip moves it by itself ----------
  const N = small ? 260 : 620, air = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1), A = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) A[i] = R(); air.index = q.index; air.setAttribute('position', q.attributes.position); air.setAttribute('aS', new THREE.InstancedBufferAttribute(A, 4)); }
  const clock = { value: 0 }, uAir = { value: 0 }, ash = put(air, new THREE.ShaderMaterial({ ...film, uniforms: { uAir, clock }, vertexShader: `attribute vec4 aS;uniform float uAir,clock;varying vec2 v;varying vec3 vC;void main(){v=position.xy*2.;vec3 box=vec3(44.,20.,58.),vel=vec3(1.6*(aS.x-.5),-1.3-1.6*aS.y,9.+9.*aS.w);vec3 p=fract(aS.xyz+vel*clock/box)*box-vec3(22.,3.,34.);p.xy+=.6*vec2(sin(clock*1.7+aS.w*40.),cos(clock*1.3+aS.x*40.));
vec4 e=viewMatrix*vec4(p,1.);float hot=step(.45,aS.z),s=mix(.030,.085,aS.w*aS.w);vec2 d=normalize((viewMatrix*vec4(vel,0.)).xy+vec2(1e-3,2e-3));e.xy+=(d*position.x*mix(1.,2.2,hot)+vec2(-d.y,d.x)*position.y)*s*2.;float fade=(1.-smoothstep(-9.,-3.5,e.z))*uAir*(.55+.45*aS.y);vC=mix(vec3(.16,.13,.125),vec3(2.2,.72+.5*aS.x,.10),hot)*fade;gl_Position=projectionMatrix*e;}`,
    fragmentShader: `varying vec2 v;varying vec3 vC;void main(){float d=1.-length(v);if(d<=0.)discard;gl_FragColor=vec4(vC,1.);${OUT}float c=smoothstep(0.,.7,d);gl_FragColor=vec4(gl_FragColor.rgb*c,c*.35*max(vC.x,max(vC.y,vC.z)));}` }), 7);

  // ---------- on the screen of the one it is meant for: heat at the edges, embers that shoot out of the crater past the camera ----------
  const uSee = { value: 0 }, uAsp = { value: 1.6 }, uC = { value: new THREE.Vector2(0, .5) }, lens = put(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...film, depthTest: false, uniforms: { ...tex, uKick, uSee, uAsp, uC, clock }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uN,uM;uniform float uTime,uSee,uAsp,uKick,clock;uniform vec2 uC;${BLAZE}
float hash(float x){return fract(sin(x*127.1)*43758.5);}
float shoot(vec2 p,float many,float speed,float o,out float hot){float a=atan(p.y,p.x+1e-5)/${TAU}+.5,c=a*many,id=floor(c),f=fract(c)-.5,h=hash(id+o),r=length(p),z=fract(h*7.3+clock*speed*(.6+.8*fract(h*31.)));float at=z*z*3.2,len=.03+.22*z,d=(r-at)/len;float w=abs(f-(fract(h*17.)-.5)*.5)*r*${TAU}/many;hot=h;return smoothstep(-1.,-.1,d)*smoothstep(.35,0.,d)*smoothstep(.004+.011*z,.0,w)*step(.45,fract(h*53.))*smoothstep(.02,.25,z);}
void main(){vec2 p=vec2(v.x*uAsp,v.y),c=p-vec2(uC.x*uAsp,uC.y);float t=uTime,r=length(c)+1e-3,a=atan(c.y,c.x+1e-5)/${TAU};
float rim=smoothstep(.62,1.42,length(vec2(v.x*.92,v.y*.98))+(texture2D(uM,v*.35+vec2(t*.05,-t*.09)).x-.5)*.30);
float n=textureLod(uM,vec2(a*3.,r*.22-t*.42),0.).x*.6+textureLod(uN,vec2(a*7.,r*.42-t*.85),0.).y*.4,veil=smoothstep(.46,.82,n)*smoothstep(.35,1.5,r)*(.18+.40*rim);
float h1,h2,e=shoot(c,46.,.62,0.,h1),e2=shoot(c,90.,.90,7.,h2);
float al=clamp(veil+rim*.62,0.,.86)*uSee;vec3 C=mix(vec3(.030,.018,.018),vec3(.150,.090,.080),n)+vec3(1.1,.19,.020)*(rim*(.34+.55*uKick)+veil*.35);vec3 L=vec3(0.);
L+=blaze(.75+.5*h1)*e*1.15+blaze(.6+.5*h2)*e2*.8;L+=vec3(1.,.30,.05)*uKick*(.10+.30*exp(-r*1.1)+.22*rim);
if(al+L.r<.004)discard;gl_FragColor=vec4(C*al+L*uSee,1.);${OUT}gl_FragColor.a=al;}` }), 1001);

  // ---------- one picture of all of it ----------
  let see = 0, kick = 0, extraAt = 0, boltAt = 2, bolt = 0, k0 = 0, lastT = 0; const extra = [];
  /** Where something is on its way from the crater, k: 0 to 1. */
  const way = (q, k, out) => out.set(mix(q.sx, q.x, k) + q.w * k * (1 - k), mix(q.sy, q.y, k) + 4 * q.h * k * (1 - k), mix(q.sz, q.z, k));
  const push = (g, p, w, a, b, c, d) => { const i = g.n * 4; if (i >= g.P.array.length) return; const A = g.P.array, B = g.K.array; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = w; B[i] = a; B[i + 1] = b; B[i + 2] = c; B[i + 3] = d; g.n++; }, send = (g, M) => { M.visible = g.n > 0; g.g.instanceCount = g.n; if (g.n) for (const a of [g.P, g.K]) { a.clearUpdateRanges(); a.addUpdateRange(0, g.n * 4); a.needsUpdate = true; } };
  /** One boulder on its way: q has where it comes from (s…), where it goes, its size, and how long the way takes (in steps). */
  function fly(q, t, camera, spin) {
    const k = clamp(t / q.fly, 0, 1), i = rocks.count; if (k <= 0 || i >= MANY) return; way(q, k, P); way(q, Math.min(1, k + .02), Q); const born = Math.min(1, k * 9), size = q.size * born; O.position.copy(P); O.rotation.set(t * .11 * spin, t * .15 + q.seed * 9, t * .09 * spin); O.scale.setScalar(size); O.updateMatrix(); rocks.setMatrixAt(i, O.matrix); rocks.count++;
    P.project(camera); Q.project(camera); const ang = Math.atan2(Q.y - P.y, (Q.x - P.x) * camera.aspect), quick = Math.hypot(Q.y - P.y, (Q.x - P.x) * camera.aspect); way(q, k, P); const L = size * (q.hot ? 1.02 : .80); S.copy(P); const cs = Math.cos(ang) * L * 1.12, sn = Math.sin(ang) * L * 1.12; S.x -= cs; S.y -= sn; push(comets, S, L, ang, q.seed, (q.hot ? 1 : .72) * Math.min(1, .35 + quick * 30), 0);
    const step = (q.gap || 3.2) / q.fly; for (let j = 1; j <= TRAIL; j++) { const u = k - j * step + ((q.fly * k) % 1) * 0; if (u <= .01) break; way(q, u, S); const age = j / TRAIL; S.y += age * age * .9 * q.size; push(smokes, S, q.size * (.42 + .95 * age), q.seed * 40 + j * 1.7, (q.seed * 13.7 + Math.floor(t / 3.2 - j) * .37) % 1, .62 * (1 - age) * (1 - age * .3) * born, age); }
  }
  const api = {
    /** How much of it is on this screen: 1 for the one it is meant for, little for the one who called it. */
    eyes: 1, get air() { return see0(); }, get kick() { return kick; }, camera: null,
    /** A burst of it. k: how hard. */
    blast(k) { kick = Math.max(kick, Math.min(1.25, k)); if (k >= 1) boltAt = .05; },
    draw(w, dt, aspect = 1.6) {
      const U = ULTS.eruption, M = ABILITIES.meteors, q = w.mount, cam = api.camera; k0 += ((q ? q.k : 0) - k0) * Math.min(1, dt * 9); if (!q && k0 < .012) k0 = 0; const T = q ? q.t : 999, on = k0 > 0, hot = q ? clamp((T - U.blast + 4) / 10, 0, 1) * clamp((U.time - T) / U.fade, 0, 1) : 0; clock.value += dt * .55; if (clock.value > 900) clock.value = 0; kick *= Math.exp(-2.6 * dt); uKick.value = Math.min(1.2, kick) * hot;
      rocks.count = comets.n = smokes.n = 0;
      // the mountain, its sky and its fire
      peak.visible = sky.visible = on; fount.visible = on && hot > .01; if (on) {
        const x = q ? q.at : uAt.value.x, rise = 1 - (1 - k0) ** 2.2, y = FOOT - (TOP - FOOT + 3) * (1 - rise), shake = k0 < .97 || kick > .3 ? .10 : .02; uAt.value.set(x, y + TOP - FOOT, BACK); peak.position.set(x + rnd(-shake, shake), y + rnd(-shake, shake) * .5, BACK); uFlow.value = clamp((T - U.blast) / 190, 0, 1) * (q ? 1 : k0); uUp.value = hot;
        if (--lastT, (boltAt -= dt) < 0) { boltAt = rnd(1.2, 3.6); bolt = 1; } bolt = bolt > .02 ? bolt * Math.exp(-dt * 7) * (Math.random() < .12 ? .4 : 1) : 0; const s = sky.material.uniforms.uK.value; s.set(hot, mix(34, -6, ease(k0 * 1.15 - .1) * .55 + .45 * clamp((T - U.blast) / 70, 0, 1) * (q ? 1 : k0)), Math.min(1, k0 * 1.4), bolt * hot);
        fount.position.set(x, uAt.value.y, BACK + .4); fount.material.uniforms.uK.value.x = hot; uHaze.value.setRGB(.150 + .10 * hot, .070 + .012 * hot, .055);
        if (k0 < .97 && Math.random() < dt * 60) flow.add(SMOKE, x + rnd(-24, 24), rnd(-7, 3), -30 + rnd(-2, 2), rnd(-1, 1), rnd(2, 5), 0, rnd(2.4, 4.6), rnd(1, 2), { grow: 1.9, drag: .8, g: -.5, alpha: .55, heat: .3, spin: rnd(-.4, .4) });
        // what it throws that nobody has to dodge: down its own sides, past the map, and past the camera
        if (hot > .5 && q && w.live && (extraAt -= dt) < 0) { extraAt = rnd(.05, .17) * (small ? 1.7 : 1) / (1 + kick * 2.2); const r = Math.random(), s = Math.random() < .5 ? -1 : 1, near = r > .80 && cam, e = { sx: x + rnd(-3, 3), sy: uAt.value.y, sz: BACK, seed: Math.random(), hot: Math.random() < .7, t: 0, w: s * rnd(0, 8), h: rnd(3, 9), size: rnd(.5, 1.5), gap: 3.4 }; if (near) Object.assign(e, { x: cam.position.x + s * rnd(3.2, 7), y: cam.position.y + rnd(-1.5, 4.5), z: cam.position.z + 1.5, fly: rnd(80, 110), size: rnd(.45, .9), h: rnd(1, 4) }); else if (r > .55) Object.assign(e, { x: s * rnd(7.6, 16), y: -9, z: rnd(-12, 4), fly: rnd(90, 125) }); else Object.assign(e, { x: x + s * rnd(8, 30), y: -10, z: rnd(-31, -24), fly: rnd(70, 115), h: rnd(5, 12) }); extra.push(e); if (extra.length > (small ? 10 : 20)) extra.shift(); }
      }
      if (cam) {
        for (let i = extra.length; i--;) { const e = extra[i]; e.t += dt * 60; if (e.t >= e.fly) extra.splice(i, 1); else fly(e, e.t, cam, 1); }
        // the ones that count
        let n = 0; const warn = (x, r, k, t) => { const c = marks[n++]; if (!c) return; c.g.visible = true; c.g.position.set(x, .024 + ground(x) + n * .0012, 0); c.g.scale.set(r, 1, r); c.fill.scale.setScalar(Math.max(.01, k)); c.rim.material.opacity = .70 + .30 * Math.sin(t * (k > .6 ? .9 : .5)); c.fill.material.opacity = .16 + .30 * k; };
        if (q) for (const b of q.bombs) { const o = b.kind === 2 ? U.big : b.kind ? U.blob : U.rock, k = b.t / b.fly; b.kind === 1 ? glob(b, q, cam) : fly({ sx: q.at + Math.sin(b.n * 2.4) * 2.6, sy: uAt.value.y, sz: BACK, x: b.to, y: b.kind === 2 ? .5 : .25, z: .05, w: b.w, h: b.h * .52, size: b.kind === 2 ? 2.6 : 1.05, fly: b.fly, seed: b.n * .377 % 1, hot: true, gap: b.kind === 2 ? 3.4 : 2.8 }, b.t, cam, b.kind === 2 ? .5 : 1); if (k > .30) warn(b.to, o.r, (k - .30) / .70, b.t); }
        for (const b of w.meteors) { const o = b.big ? M.big : M, k = b.t / b.fall, s = b.big ? 2.5 : 1.0; warn(b.to, o.r, k, b.t); fly({ sx: b.to + b.side * M.slant, sy: M.high + .3, sz: -7, x: b.to, y: b.big ? .5 : .3, z: .05, w: 0, h: 0, size: s, fly: b.fall, seed: b.n * .377 % 1, hot: true, gap: 1.5 }, b.t, cam, b.big ? .5 : 1); if (k > .1) { P.set(mix(b.to + b.side * M.slant, b.to, k), mix(M.high, .3, k), mix(-7, 0, k)); if (Math.random() < dt * 26) flow.add(EMBER, P.x + rnd(-.2, .2), P.y, P.z, b.side * rnd(1, 3), rnd(1, 4), rnd(-.6, .6), rnd(.02, .045), rnd(.5, 1), { g: 2, drag: .8, turb: 8, stretch: .12, floor: 2 }); if (k > .55) flow.shine(b.to, o.r * 1.7, '#ff7a1c', .5 * (k - .55) * 2); } }
        for (; n < marks.length; n++) marks[n].g.visible = false;
      }
      rocks.visible = rocks.count > 0; if (rocks.count) rocks.instanceMatrix.needsUpdate = true; send(comets, cometM); send(smokes, smokeM);
      // the air, and the screen
      uAir.value = hot * Math.min(1, k0 * 1.2); ash.visible = uAir.value > .01; see += (hot * api.eyes - see) * Math.min(1, dt * 3.5); if (!on && see < .01) see = 0; lens.visible = see > 0; uSee.value = see; uAsp.value = aspect; if (lens.visible && cam) { P.copy(uAt.value).project(cam); uC.value.set(clamp(P.x, -1.2, 1.2), clamp(P.y, -.2, 1.1)); }
      if (on) { const f = w.f[0]; flow.shine((f.x + w.f[1].x) / 2, 2.4, '#ff5a12', (.12 + .3 * uKick.value) * hot); }
    },
    reset() { see = kick = k0 = bolt = 0; extra.length = 0; rocks.count = comets.n = smokes.n = 0; for (const m of [peak, sky, fount, rocks, cometM, smokeM, ash, lens]) m.visible = false; marks.forEach(c => { c.g.visible = false; }); },
  };
  /** A lump of lava: a comet without a stone in it. */
  function glob(b, q, cam) { const e = { sx: q.at + Math.sin(b.n * 2.4) * 2.6, sy: uAt.value.y, sz: BACK, x: b.to, y: .2, z: .05, w: b.w, h: b.h * .52 }, k = clamp(b.t / b.fly, 0, 1), s = .62; way(e, k, P); way(e, Math.min(1, k + .02), Q); P.project(cam); Q.project(cam); const ang = Math.atan2(Q.y - P.y, (Q.x - P.x) * cam.aspect); way(e, k, P); for (const [l, o] of [[1.5, 0], [.95, .33]]) { S.copy(P); S.x -= Math.cos(ang) * s * l * .9; S.y -= Math.sin(ang) * s * l * .9; push(comets, S, s * l, ang, (b.n * .377 + o) % 1, 1, 0); } }
  const see0 = () => k0;
  return api;
}
