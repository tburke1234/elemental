// Mirror: panes that show what is in front of them, glass that flies and breaks, doors from one mirror to the next, and light that bounces from mirror to mirror. The Mirror Dimension on the screen is in prism.js.
// Every mirror looks at the last finished picture, turned round, so it really reflects the fight. Rules in mirror-rules.js, numbers in data.js.
import * as THREE from 'three';
import { ABILITIES, ULTS } from './data.js';
import { rayPath, WAYS } from './mirror-rules.js';
import { floorAt, ground } from './stage.js';
import { EMBER } from './flow.js';
import { makePrism, ROOM } from './prism.js';

const TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, dice = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const back = u => { u = clamp(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };        // a little too far, then home
/** lin: a colour on the screen back to light, so that a mirror is as bright as what it shows. */
const GLSL = `uniform sampler2D uSnap;uniform vec2 uRes;uniform float uT,uHave;
vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
float hs(vec2 p){p=fract(p*vec2(.3183,.3671)+.11);p*=17.;return fract(p.x*p.y*(p.x+p.y)*3.7);}
vec3 lin(vec3 c){c=min(pow(max(c,0.),vec3(2.2)),vec3(.78));return (sqrt(max(-1.0127*c*c+1.3702*c+.0009,0.))+.59*c-.03)/(2.*(2.51-2.43*c));}
vec3 look(vec2 px){vec2 u=px/uRes;u=1.-abs(1.-mod(u,2.));return mix(mix(vec3(.10,.07,.13),vec3(.62,.55,.70),u.y),lin(texture2D(uSnap,clamp(u,.002,.998)).rgb),uHave);}
`, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function makeMirror(scene, flow, kit, renderer, small) {
  const prism = makePrism(renderer), uT = { value: 0 }, uHave = { value: 0 }, SH = { uSnap: prism.uSnap, uRes: prism.uRes, uT, uHave }, A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), O = new THREE.Object3D(), ZZ = V(0, 0, 1), YY = V(0, 1, 0), XX = V(1, 0, 0); let clock = 0, sub = 1, cam = null;

  // ---------- panes ----------
  const SDF = ['float sd(vec2 p){p=abs(p);return max(max(p.x-.80,p.y-1.30),(p.x+p.y*.72-1.36)*.81);}', 'float sd(vec2 p){float a=length(p-vec2(0.,.52))-.84,b=max(abs(p.x)-.84,-1.36-p.y);return p.y>.52?a:b;}', 'float sd(vec2 p){return length(p)-1.;}'];
  /** kind: 0 the shield, 1 a door, 2 round. */
  function pane(kind, w, h, order = 0) {
    const u = { ...SH, uC: { value: new THREE.Vector2() }, uFlip: { value: new THREE.Vector2(-1, 1) }, uTo: { value: new THREE.Vector2() }, uZ: { value: 1.25 }, uK: { value: 1 }, uCr: { value: 0 }, uHit: { value: new THREE.Vector2() }, uGlow: { value: 0 }, uSeed: { value: 0 }, uRip: { value: 0 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 v;varying vec3 vN,vV;void main(){v=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: `varying vec2 v;varying vec3 vN,vV;uniform vec2 uC,uFlip,uHit,uTo;uniform float uZ,uK,uCr,uGlow,uSeed,uRip;${GLSL}${SDF[kind]}
void main(){float d=sd(v);if(d>.02)discard;vec2 e=vec2(.01,0.);vec2 g=normalize(vec2(sd(v+e)-sd(v-e),sd(v+e.yx)-sd(v-e.yx))+1e-5);vec3 N=normalize(vN),W=normalize(vV);float fr=1.-abs(dot(N,W)),FW=${kind === 2 ? '.13' : '.085'};
vec2 off=vec2(0.);float cut=0.,shade=1.;
${kind === 0 ? `// cut like a gem: a flat middle, and facets around it
float a=atan(v.y*.7,v.x+1e-5)/6.2832+.5,mid=max(abs(v.x)*1.9,max(abs(v.y)*1.05,(abs(v.x)*1.9+abs(v.y)*1.05)*.72))-.86,n=8.,fa=fract(a*n),id=floor(a*n);if(mid>0.){off=(vec2(hs(vec2(id,3.)),hs(vec2(id,8.)))-.5)*.16;shade=.80+.42*hs(vec2(id,1.));cut=smoothstep(.020,.0,min(fa,1.-fa)*length(v)*.8);}cut=max(cut,smoothstep(.024,.0,abs(mid)));float born=mid>0.?hs(vec2(id,5.)):.0;if(born>uK*1.25)discard;` : ''}
if(uRip>.001){float r=length(v-vec2(0.,-.1));off+=normalize(v+1e-4)*sin(r*13.-uT*22.)*.05*uRip*smoothstep(1.6,.2,r);}
float cr=0.;if(uCr>.01){vec2 q=v-uHit;float r=length(q)+1e-4,a2=atan(q.y,q.x+1e-5)/6.2832+.5,n=9.,ka=a2*n+.4*sin(r*4.+uSeed*9.),ia=mod(floor(ka+.5),n),f=abs(fract(ka+.5)-.5)/n*6.2832*r,L=uCr*(.5+hs(vec2(ia,uSeed*31.))),rk=r*4.2+hs(vec2(ia,uSeed*7.));cr=max(smoothstep(.018,.0,f)*step(r,L),smoothstep(.10,.0,abs(fract(rk)-.5))*step(hs(vec2(ia,floor(rk))),.45)*step(r,L*.7));off+=(vec2(hs(vec2(floor(ka),2.)),hs(vec2(floor(ka),6.)))-.5)*.10*step(r,L);}
vec2 r=gl_FragCoord.xy-uC;vec3 c=look(uC+uTo+r*uFlip*uZ+off*uRes.y)*shade;float x=v.x*.75+v.y,band=pow(max(0.,.5+.5*sin(x*1.9-uT*.9+uSeed*5.)),26.)+.5*pow(max(0.,.5+.5*sin(x*1.9-uT*.9+uSeed*5.+.55)),60.);
vec3 rb=hue(x*.16+uT*.05+uSeed);float gy=dot(c,vec3(.3,.6,.1));c=mix(vec3(gy),c,1.12)*vec3(.72,.66,.78)+vec3(.010,.004,.016);c+=band*vec3(.50,.44,.58)*.42+rb*(.016+.10*fr*fr);float rim=smoothstep(-FW-.16,-FW,d);c=mix(c,c*.55+rb*.20,rim*.8);c+=cut*vec3(.80,.72,.95)*.55+cr*vec3(1.1,1.0,1.2)*.8;
// the frame: polished, round, with a pink light on one side and a cold one on the other
float k=clamp((d+FW)/FW,0.,1.);if(k>0.){float s=k*2.-1.;vec3 T=normalize(vec3(g*s*1.1,1.-.55*s*s));float y=T.y*.75+T.x*-.35,h=fract(y*1.35+.18*sin(atan(v.y,v.x)*6.+uSeed));vec3 f=mix(vec3(.16,.06,.17),vec3(.78,.42,.70),smoothstep(-.7,.6,y));f+=vec3(1.5,1.25,1.45)*pow(max(0.,dot(T,normalize(vec3(-.45,.72,.55)))),14.)+vec3(.35,.55,1.3)*pow(max(0.,dot(T,normalize(vec3(.75,-.25,.6)))),10.)*.8+.05*h;c=mix(c,f,smoothstep(0.,.12,k));}
c+=uGlow*(vec3(1.0,.50,1.05)*(.10+.55*rim)+rb*.12);gl_FragColor=vec4(c,smoothstep(.014,-.006,d));${END}}` })); m.visible = false; m.frustumCulled = false; m.renderOrder = order; scene.add(m); m.u = u; return m;
  }
  /** Tells a pane where its middle is on the screen, because that is the line it is mirrored in. to: how far to the side what it looks at stands. */
  const place = (m, to = 0, up = 0) => { const R = prism.uRes.value; m.updateMatrixWorld(); A.setFromMatrixPosition(m.matrixWorld); B.copy(A).project(cam); m.u.uC.value.set((B.x * .5 + .5) * R.x, (B.y * .5 + .5) * R.y); A.x += to; A.y += up; A.project(cam); m.u.uTo.value.set((A.x - B.x) * .5 * R.x, (A.y - B.y) * .5 * R.y); prism.want = true; };
  const walls = [0, 1].map(() => pane(0, 1.7, 2.7)), doors = Array.from({ length: 6 }, (_, i) => { const m = pane(1, 1.8, 2.8); m.u.uSeed.value = i * .37; return m; }), RAYS = 2, EACH = ABILITIES.lightbeam.most, sky = Array.from({ length: RAYS * EACH }, (_, i) => { const m = pane(2, 2.1, 2.1); m.u.uSeed.value = i * .23; return m; }), plates = sky.map((_, i) => { const m = pane(2, 2.1, 2.1); m.u.uSeed.value = i * .41 + .1; m.u.uFlip.value.set(1, -1); return m; });

  // ---------- glass: every piece of it, flying, falling and floating ----------
  const shardG = (() => { const P = [], rim = [[-.52, .03], [-.12, .235], [.62, .02], [.02, -.20]], hi = [[-.10, .02, .045], [-.10, .02, -.045]]; const E = []; for (const [k, c] of hi.entries()) for (let i = 0; i < 4; i++) { E.push(0, 0, 1); const a = [...rim[i], 0], b = [...rim[(i + 1) % 4], 0]; P.push(...(k ? [...a, ...b, ...c] : [...b, ...a, ...c])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(E, 1)); g.computeVertexNormals(); return g; })();
  const MANY = small ? 120 : 220, iA = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4); shardG.setAttribute('iA', iA); iA.setUsage(THREE.DynamicDrawUsage);
  const glass = new THREE.InstancedMesh(shardG, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: SH, vertexShader: 'attribute vec4 iA;attribute float aB;varying float vB;varying vec4 vA;varying vec3 vN,vV;varying vec2 vM;void main(){vA=iA;vB=aB;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*(mat3(instanceMatrix)*normal);vV=-m.xyz;gl_Position=projectionMatrix*m;vec4 c=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vM=c.xy/c.w*.5+.5;}',
    fragmentShader: `varying float vB;varying vec4 vA;varying vec3 vN,vV;varying vec2 vM;${GLSL}void main(){vec3 N=normalize(vN),W=normalize(vV);if(dot(N,W)<0.)N=-N;float fr=1.-dot(N,W);vec2 c=vM*uRes,r=gl_FragCoord.xy-c;vec3 k=look(c-r*1.6+N.xy*uRes.y*.24);vec3 R=reflect(-W,N),rb=hue(R.x*.6+R.y*.5+vA.x);
k=k*vec3(.70,.60,.80)*(.55+.75*abs(N.z))+vec3(.03,.006,.04);k=mix(k,k*.4+rb*.62+vec3(.10,.0,.12),.22+.50*fr);k*=mix(.42,1.,smoothstep(.0,.16,vB));k+=vec3(3.2,2.9,3.4)*pow(max(0.,dot(R,normalize(vec3(-.45,.70,.55)))),22.)+vec3(1.1,1.5,2.6)*pow(max(0.,dot(R,normalize(vec3(.72,.05,.60)))),18.)*.8;k+=vA.y*mix(vec3(1.5,.8,1.45),rb*1.6,.35);gl_FragColor=vec4(k,clamp(vA.z,0.,1.)*(.90+.10*fr));${END}}` }), MANY); glass.frustumCulled = false; glass.visible = false; glass.renderOrder = 3; scene.add(glass);
  const bits = Array.from({ length: MANY - 30 }, () => ({ life: 0, q: new THREE.Quaternion(), w: V() })); let bi = 0, used = 0;
  const put = (x, y, z, q, s, hueAt, glow = 0, a = 1, thin = 1) => { if (used >= MANY) return; O.position.set(x, y, z); O.quaternion.copy(q); O.scale.set(s, s * thin, s); O.updateMatrix(); glass.setMatrixAt(used, O.matrix); iA.setXYZW(used++, hueAt, glow, a, 0); };
  /** Breaks something: n pieces out of a field w wide and h high around x, y. dir: which way they fly (undefined: all ways). down: which way they fall. */
  function smash(x, y, n, w, h, v, o = {}) { for (let i = 0; i < n * (small ? .7 : 1); i++) { const p = bits[bi = (bi + 1) % bits.length], a = o.dir === undefined ? rnd(0, TAU) : o.dir + rnd(-1, 1) * (o.spread ?? .8), k = v * rnd(.25, 1.1); p.x = x + rnd(-.5, .5) * w; p.y = y + rnd(-.5, .5) * h; p.z = (o.z ?? 0) + rnd(-.3, .3); p.vx = Math.cos(a) * k; p.vy = Math.sin(a) * k + (o.up ?? .8); p.vz = rnd(-.45, .75) * k; p.size = rnd(.22, .62) * (o.size ?? 1); p.life = p.max = rnd(.7, 1.5) * (o.long ?? 1); p.g = o.g ?? 13; p.dx = o.down?.[0] ?? 0; p.dy = o.down?.[1] ?? -1; p.hue = Math.random(); p.thin = rnd(.6, 1.5); p.q.random(); p.w.set(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)); p.room = !!o.room; } }

  // ---------- light: ribbons that always face you, and stars where it hits a mirror ----------
  const LINES = 48, iP = new THREE.InstancedBufferAttribute(new Float32Array(LINES * 4), 4), iW = new THREE.InstancedBufferAttribute(new Float32Array(LINES * 4), 4), iZ = new THREE.InstancedBufferAttribute(new Float32Array(LINES * 4), 4), lineG = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(2, 2); lineG.index = q.index; lineG.setAttribute('position', q.attributes.position); lineG.setAttribute('iP', iP); lineG.setAttribute('iW', iW); lineG.setAttribute('iZ', iZ); } let nl = 0;
  const light = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uT } };
  // iP: from, to. iW: half as wide as it glows, how bright, how far along the light it starts, how far the light has come. iZ: what it is (0 the beam, 1 the line that shows the way, 2 a tail, 3 a thread), how deep, hue
  const lines = new THREE.Mesh(lineG, new THREE.ShaderMaterial({ ...light, vertexShader: 'attribute vec4 iP,iW,iZ;varying vec2 v;varying vec4 w,k;varying float L;void main(){vec2 d=iP.zw-iP.xy;L=max(length(d),.001);d/=L;vec2 n=vec2(-d.y,d.x);float e=iZ.x<.5?iW.x*.5:0.,s=mix(-e,L+e,position.x*.5+.5);v=vec2(s,position.y);w=iW;k=iZ;gl_Position=projectionMatrix*modelViewMatrix*vec4(iP.xy+d*s+n*position.y*iW.x,iZ.y,1.);}',
    fragmentShader: `varying vec2 v;varying vec4 w,k;varying float L;uniform float uT;${GLSL.split('\n').slice(1, 3).join('\n')}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
float g(float y,float s){return exp(-y*y*s);}
void main(){float y=v.y,s=w.z+v.x;vec3 c;if(k.x<.5){if(s>w.w)discard;float n=ns(vec2(s*1.3-uT*17.,y*2.5+3.)),n2=ns(vec2(s*4.-uT*30.,y*5.)),p=.90+.10*sin(uT*47.+s*2.),cap=smoothstep(-w.x*.5,w.x*.1,v.x)*smoothstep(L+w.x*.5,L-w.x*.1,v.x);
c=vec3(g(y-.20,34.),g(y,30.)*.75,g(y+.20,34.))*vec3(1.5,1.1,1.9)*(.65+.55*n)+vec3(g(y-.37,60.)*.55,g(y+.03,20.)*.10,g(y+.37,60.)*.75)*(.5+.8*n2);c*=.42;c+=vec3(1.9,1.7,2.0)*g(y,210.)*p+vec3(1.0,.32,1.05)*g(y,7.)*(1.-y*y)*.20*(.7+.5*n);c*=cap;float h=w.w-s;c+=vec3(1.2,.9,1.3)*exp(-h*h*9.)*g(y,14.);}
else if(k.x<1.5){float dash=smoothstep(.0,.10,fract(s*2.2-uT*3.2))*smoothstep(.72,.60,fract(s*2.2-uT*3.2));if(s>w.w)discard;c=(vec3(1.25,.85,1.3)*g(y,14.)+hue(s*.12-uT*.3)*g(y,3.5)*.35*(1.-y*y))*(.30+.70*dash);}
else if(k.x<2.5){float u=clamp(v.x/L,0.,1.);c=(vec3(g(y-.25,16.),g(y,12.)*.72,g(y+.25,16.))*vec3(1.1,.9,1.3)+vec3(1.4)*g(y,60.)*u)*u*u*(1.-.2*y*y);}
else{float u=clamp(v.x/L,0.,1.),run=pow(max(0.,.5+.5*sin(s*5.-uT*13.+k.z*6.)),10.);c=(hue(k.z+s*.10)*.6+.5)*g(y,9.)*(.30+1.3*run)*smoothstep(0.,.08,u)*smoothstep(1.,.8,u);}
gl_FragColor=vec4(c*w.y,0.);${END}gl_FragColor.a=0.;}` })); lines.frustumCulled = false; lines.renderOrder = 6; lines.visible = false; scene.add(lines);
  const line = (ax, ay, bx, by, wide, k, kind = 0, from = 0, head = 1e4, z = .12, h = 0) => { if (nl >= LINES || k < .004) return; iP.setXYZW(nl, ax, ay, bx, by); iW.setXYZW(nl, wide, k, from, head); iZ.setXYZW(nl++, kind, z, h, 0); };
  const STARS = 40, sP = new THREE.InstancedBufferAttribute(new Float32Array(STARS * 4), 4), sC = new THREE.InstancedBufferAttribute(new Float32Array(STARS * 4), 4), starG = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(2, 2); starG.index = q.index; starG.setAttribute('position', q.attributes.position); starG.setAttribute('sP', sP); starG.setAttribute('sC', sC); } let ns = 0;
  const stars = new THREE.Mesh(starG, new THREE.ShaderMaterial({ ...light, depthTest: false, vertexShader: 'attribute vec4 sP,sC;varying vec2 v;varying vec4 c;void main(){float a=sC.y,n=sin(a),k=cos(a);v=position.xy;c=sC;gl_Position=projectionMatrix*(modelViewMatrix*vec4(sP.xyz,1.)+vec4(mat2(k,n,-n,k)*position.xy*sP.w,0.,0.));}',
    fragmentShader: `varying vec2 v;varying vec4 c;uniform float uT;vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}void main(){float r=length(v);if(r>1.)discard;vec2 a=abs(v),b=abs(vec2(v.x+v.y,v.x-v.y))*.7071;float k=1.-r,s=exp(-a.y*a.y*900.)*exp(-a.x*3.2)+exp(-a.x*a.x*900.)*exp(-a.y*3.2)+.45*(exp(-b.y*b.y*1100.)*exp(-b.x*5.5)+exp(-b.x*b.x*1100.)*exp(-b.y*5.5)),rg=(r-.52)*13.,ring=exp(-rg*rg)*c.w;vec3 o=vec3(1.25,1.05,1.35)*s*k+vec3(1.7,1.5,1.8)*exp(-r*r*170.)+mix(vec3(1.,.5,1.1),hue(c.z),.4)*exp(-r*r*11.)*.13*k+hue(r*1.6+c.z)*ring*.20;gl_FragColor=vec4(o*c.x,0.);${END}gl_FragColor.a=0.;}` })); stars.frustumCulled = false; stars.renderOrder = 7; stars.visible = false; scene.add(stars);
  const star = (x, y, z, size, k, turn = 0, h = 0, ring = 0) => { if (ns >= STARS || k < .01) return; sP.setXYZW(ns, x, y, z, size); sC.setXYZW(ns++, k, turn, h, ring); };
  const flares = []; /** A star that flashes up once. */ const flare = (x, y, size, life = .25, o = {}) => { flares.push({ x, y, z: o.z ?? .5, size, t: 0, life, a: rnd(-.4, .4), h: Math.random(), ring: o.ring ?? 0, k: o.k ?? 1 }); if (flares.length > 16) flares.shift(); };

  // ---------- the powers ----------
  const seenG = new WeakMap();
  function glints(w) {
    for (const q of w.glints) {
      let g = seenG.get(q); if (!g) seenG.set(q, g = { a: Math.atan2(q.vy, q.vx), h: dice(q.k + 1), z: (q.k % 3 - 1) * .16 }); const x = q.x - q.vx * (1 - sub), y = q.y - q.vy * (1 - sub), v = Math.hypot(q.vx, q.vy); if (v > .02) { const to = Math.atan2(q.vy, q.vx); g.a += Math.atan2(Math.sin(to - g.a), Math.cos(to - g.a)) * (q.leg ? .22 : .6); }
      const still = q.leg ? clamp(1 - v / .12) : 0; Q.setFromAxisAngle(ZZ, g.a); Q2.setFromAxisAngle(XX, clock * (13 - 9 * still) + g.h * TAU); put(x, y, g.z, Q.multiply(Q2), 1.22 + .30 * g.h, g.h, .10 + .30 * still, 1, .95 + .3 * g.h);
      const l = v * 9; if (l > .2) line(x - Math.cos(g.a) * (l + .1), y - Math.sin(g.a) * (l + .1), x + Math.cos(g.a) * .1, y + Math.sin(g.a) * .1, .115, .46, 2, 0, 1e4, g.z); const tw = Math.sin(clock * 9 + g.h * 40); if (tw > .55 || still > .4) star(x + .1, y + .05, g.z + .2, .30 + .4 * still, (tw - .4) * 1.1 + still * .6, .2, g.h);
    }
    for (const q of w.echoes) { const x = q.x - q.vx * (1 - sub), y = q.y - q.vy * (1 - sub), a = Math.atan2(q.vy, q.vx); line(x - Math.cos(a) * 2.2, y - Math.sin(a) * 2.2, x + .1 * Math.cos(a), y + .1 * Math.sin(a), .42, 1.1, 2, 0, 1e4, .1); star(x, y, .4, 1.15, 1.2, clock * 5, clock * .7, 1); for (let i = 0; i < 4; i++) { const b = clock * 15 + i * 1.57; Q.setFromAxisAngle(ZZ, a + Math.sin(b) * .5); Q2.setFromAxisAngle(XX, b * 2); put(x - Math.cos(a) * .2 * i, y + Math.sin(b) * .20, Math.cos(b) * .2, Q.multiply(Q2), .40, i * .2, .4); } }
  }
  function shields(w, dt) {
    walls.forEach((m, i) => {
      const f = w.f[i], P = w.panes.find(p => p.by === i), S = ABILITIES.mirrorshield, coming = !P && f.state === 'ability' && f.ab === 'mirrorshield' && f.t < S.up + 1 && !f.path?.end; m.visible = !!P || coming; if (!m.visible) { m.hits = 0; const G = ABILITIES.mirrorshards, at = f.air ? G.air.at : G.at; if (f.state === 'ability' && f.ab === 'mirrorshards' && f.t >= G.show - 1 && f.t < at) { const u = clamp((f.t - G.show + sub) / 5), k = back(u); m.visible = true; m.position.set(f.x + f.face * .92, f.y + 1.34, .10); m.rotation.set(0, f.face * .70, 0); m.scale.set(.74 * k, .74 * (.2 + .8 * k), 1); m.u.uK.value = u; m.u.uGlow.value = .6 * (1 - u); m.u.uCr.value = 0; m.jolt = 0; place(m, f.face * 1.6, -.1); } return; } const t = P ? P.t + S.up : f.t, dir = P ? P.dir : f.face, x = f.x + dir * S.ahead, y = f.y + 1.34 + (P ? .02 * Math.sin(clock * 5) : 0), u = clamp((t - 1 + sub) / (S.up + 3)), k = back(u);
      if (P && P.hits + P.bank * .02 > (m.hits || 0)) { m.jolt = P.hits > Math.floor(m.hits || 0) ? 1 : .4; m.hits = P.hits + P.bank * .02; } m.jolt = (m.jolt || 0) * Math.exp(-10 * dt); m.position.set(x - dir * .16 * m.jolt, y, .12); m.rotation.set(0, dir * .74, .06 * m.jolt * Math.sin(clock * 50)); m.scale.set(k, .25 + .75 * k, 1); m.u.uK.value = u; m.u.uGlow.value = (1 - u) * .7 + m.jolt * .55; m.u.uCr.value = P ? Math.min(1.6, P.hits * .75) : 0; place(m, dir * 1.25, -.1);
      if (P && Math.random() < dt * 7) flare(x + rnd(-.3, .3), y + rnd(-1.1, 1.1), rnd(.2, .4), .3, { k: .8 }); if (u < 1) for (let j = 0; j < 9; j++) { const a = dice(j) * TAU, r = 1.9 * (1 - ease(u * (.8 + .5 * dice(j + 9)))) ; Q.setFromAxisAngle(ZZ, a + clock * 3); Q2.setFromAxisAngle(XX, clock * 9 + j); put(x + Math.cos(a) * r * .6, y + Math.sin(a) * r, .3, Q.multiply(Q2), .45 * u + .1, dice(j + 4), .4, u * 2); }
    });
  }
  function gates(w, dt) {
    const used2 = new Set(); let n = 0; for (const g of w.gates) { if (g.out || g.used || n >= doors.length) continue; const m = doors[n++], f = w.f[g.by], S = ABILITIES.mirrorstep, t = g.t - 1 + sub, k = back(t / 6); used2.add(m); m.visible = true; const inside = !g.exit && f.state === 'ability' && f.gone === false && f.t > 5 && f.t < S.in + 2 || g.exit && t > S.away - 3 && t < S.away + 9, left = g.home ? S.gate - g.t : 99;
      m.position.set(g.x, g.y + 1.38, -.10); m.rotation.set(0, (g.exit ? g.dir : -g.dir) * .62, 0); m.scale.set(Math.max(.02, k), .55 + .45 * k, 1); m.u.uRip.value += ((inside ? 1 : g.home ? .10 : 0) - m.u.uRip.value) * (1 - Math.exp(-14 * dt)); m.u.uGlow.value = .7 * (1 - clamp(t / 9)) + (inside ? .22 : 0) + (left < 45 ? .25 * (.5 + .5 * Math.sin(clock * 22)) : 0) + .05 + .05 * Math.sin(clock * 4); m.u.uCr.value = left < 45 ? (45 - left) / 45 * .9 : 0; place(m, (g.exit ? g.dir : -g.dir) * 1.15, -.15); if (t < 8) line(g.x, g.y - .1, g.x, g.y + 2.95, .30 * (1 - t / 8) + .05, 1.2 * (1 - t / 8), 0, 0, 1e4, .3); if (g.home && Math.random() < dt * 3) flare(g.x + rnd(-.5, .5), g.y + rnd(.2, 2.6), rnd(.15, .32), .35, { k: .7 }); }
    doors.forEach(m => { if (!used2.has(m)) { m.visible = false; m.u.uRip.value = 0; } });
  }
  /** He walks into the glass, and comes out of the other one: behind the pane you can't see him. */
  function stepping(w, golems) {
    w.f.forEach((f, i) => { const g = golems[i]; if (!g || f.state !== 'ability' || f.ab !== 'mirrorstep' && f.ab !== 'mirrorback') return; const S = ABILITIES[f.ab], t = f.t - 1 + sub, out = S.in + S.away; let k = 0, d = f.face; if (t < S.in) k = ease((t - 3) / (S.in - 3)); else if (t >= out) { k = 1 - ease((t - out + 1) / 7); d = -f.face; } if (k <= 0) return;
      g.root.position.x += d * (.30 * k - .10); g.root.position.z -= 1.9 * k; g.root.scale.setScalar((g.size || 1) * (1 - .30 * k - .45 * ease((k - .62) / .38))); g.root.updateMatrixWorld(true); });
  }
  const turned = sky.map(() => new THREE.Quaternion());
  function rays(w, dt, golems) {
    const L = ABILITIES.lightbeam; sky.forEach(m => { m.visible = false; }); plates.forEach(m => { m.visible = false; });
    w.rays.slice(0, RAYS).forEach((q, r) => {
      const f = w.f[q.by], S = seenG.get(q) || {}; if (!seenG.has(q)) seenG.set(q, S); S.aim = S.aim === undefined ? q.aim : S.aim + (q.aim - S.aim) * (1 - Math.exp(-30 * dt)); const t = q.t - 1 + sub, on = q.on ? q.on - 1 + sub : 0, gone = q.out ? q.out - 1 + sub : 0; if (!q.out) { const g = golems[q.by]; if (g) { g.tip(A, 'fist', 'N'); S.hx = clamp(A.x, q.hx - .5, q.hx + .5); S.hy = clamp(A.y, q.hy - .5, q.hy + .5); } } const path = rayPath({ ...q, hx: S.hx ?? q.hx, hy: S.hy ?? q.hy }, S.aim), len = []; let all = 0; for (let k = 1; k < path.length; k++) { len.push(all); all += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); }
      if (gone && !S.broke) { S.broke = true; for (let k = 0; k < q.n; k++) { const x = q.mx + q.dir * L.gap * k; smash(x, q.top, 8, .9, .7, 4.5, { up: 1.2 }); flare(x, q.top, .9, .22); } }
      const die = clamp(1 - gone / 9), head = q.on ? on * 1.9 : t * .55, hot = on ? .92 + .5 * Math.exp(-on * .22) : 0; if (!q.out || die > 0) for (let k = 1; k < path.length; k++) { const [ax, ay] = path[k - 1], [bx, by] = path[k]; if (q.on) line(ax, ay, bx, by, .40 * (.55 + .45 * clamp(on / 5)) * die * (q.touch ? 1.12 : 1), hot * die, 0, len[k - 1], head); else line(ax, ay, bx, by, .085, .85 * clamp(t / 6), 1, len[k - 1], head); }
      const beat = .85 + .15 * Math.sin(clock * 40); if (!q.out) star(path[0][0], path[0][1], .5, q.on ? .85 * beat : .35 + .5 * clamp((t - 10) / 22), q.on ? 1.3 : .8, clock * 1.3, clock * .5, q.on ? .5 : 0);
      for (let k = 0; k < q.n; k++) {
        const m = sky[r * EACH + k], p = plates[r * EACH + k], x = q.mx + q.dir * L.gap * k, up = back((t - k * 2) / 9), lit = q.on && head > len[2 * k + 1] ? 1 : 0, i = 2 * k + 1; if (!q.out && up > .02) {
          m.visible = true; m.position.set(x, q.top + .10 + .04 * Math.sin(clock * 2 + k), .0); const a = path[i - 1], b = path[i], c = path[i + 1]; if (c) { A.set(a[0] - b[0], a[1] - b[1], 0).normalize(); B.set(c[0] - b[0], c[1] - b[1], 0).normalize(); A.add(B); if (A.lengthSq() < 1e-4) A.set(0, -1, 0); A.normalize(); A.z = .72; A.normalize(); } else A.set(0, -.8, .6); Q.setFromUnitVectors(ZZ, A); turned[r * EACH + k].slerp(Q, t < 3 ? 1 : 1 - Math.exp(-20 * dt)); m.quaternion.copy(turned[r * EACH + k]); m.scale.setScalar(.62 * up); m.u.uGlow.value = .6 * (1 - clamp(t / 14)) + lit * .16 * beat; place(m, 0, -2.4); if (lit) star(x, q.top, .4, .75 * beat, .75, k + clock * .7, k * .2 + clock * .3, .4);
        }
        const c = path[2 * k + 2]; if (c && c[1] < .2 && !q.out && up > .02) {
          const hit = q.on && head > (len[2 * k + 2] ?? all), gy = ground(c[0]); p.visible = !!floorAt(c[0], 0); p.position.set(c[0], gy + .035, 0); p.rotation.set(-Math.PI / 2, 0, 0); p.scale.setScalar(.46 * up); p.u.uGlow.value = .08 + (hit ? .30 * beat : 0); place(p, 0, 1.6); if (hit) { star(c[0], .16, .4, .95 * beat, .85, k - clock * .9, k * .3 + clock * .4, .5); if (Math.random() < dt * 40) flow.add(EMBER, c[0] + rnd(-.2, .2), .12, rnd(-.1, .3), rnd(-2.2, 2.2), rnd(1.5, 5), rnd(-.3, .8), rnd(.02, .04), rnd(.25, .55), { g: 9, drag: .8 }); if (Math.random() < dt * 9) kit.puff(c[0], .12, '#e9c8ff', .7, .35, rnd(-.8, .8), .8); flow.light(c[0], .7, .5, '#ffb8f4', .5); } else star(c[0], .10, .3, .26, .5, clock, k * .3);
        }
      }
      if (q.on && !q.out) for (let k = 1; k < path.length; k++) if (Math.random() < dt * 14) { const u = Math.random(), x = mix(path[k - 1][0], path[k][0], u), y = mix(path[k - 1][1], path[k][1], u); if (len[k - 1] < head && y > 0 && y < 7) flow.add(EMBER, x, y, .1, rnd(-.6, .6), rnd(-.4, .8), rnd(-.3, .3), rnd(.012, .026), rnd(.4, .9), { g: -.2, drag: 1, turb: 3 }); }
    });
  }

  // ---------- inside the Mirror Dimension ----------
  const float = Array.from({ length: small ? 12 : 20 }, (_, i) => ({ a: dice(i) * TAU, r: 1.7 + 2.3 * dice(i + 30), y: dice(i + 60) * 2 - 1, v: .12 + .25 * dice(i + 90), s: .30 + .5 * dice(i + 120), z: -1.6 + 2.2 * dice(i + 150) })), T = { a: 0, from: 0, to: 0, turn: -1, z: 0 }; let caught = null;
  const tumble = (q, face) => { const [dx, dy] = WAYS[q.g]; return Math.atan2(-dy, -dx) - (face > 0 ? 0 : Math.PI); };
  function dimension(w, dt, golems) {
    const q = w.dim, u = ULTS.mirrordimension; if (!q) { caught = null; return; } const f = w.f[q.by], foe = w.f[1 - q.by], g = golems[q.by], v = golems[1 - q.by], n = q.n - 1 + sub;
    if (q.n < 0) { if (f.state === 'ult' && f.t > 2 && g) { for (const s of ['N', 'F']) { g.tip(A, 'fist', s); star(A.x, A.y, .5, .3 + .5 * clamp(f.t / 20), .9 * clamp(f.t / 12), clock * 2, clock * .6); } } return; }
    if (q.ph > 2) { caught = null; return; }
    if (caught !== q) { caught = q; T.a = T.from = T.to = 0; T.turn = 0; T.z = 0; }
    // he hangs in the middle, always the right way up for you: it is the world that turns
    if (g) { const k = ease((n - 4) / (u.open - 10)), up = prism.upright, m = prism.mir; A.set(f.x, f.y + 1.15 + .07 * Math.sin(clock * 2.1), -.45 * k); Q.setFromAxisAngle(ZZ, up * k); const yaw = (f.face * m > 0 ? -1 : 1) * Math.PI / 2 + (f.face * m > 0 ? -1 : 1) * .62; Q2.setFromAxisAngle(YY, mix(g.yaw, yaw, k)); g.root.scale.setScalar((g.size || 1) * (1 + .22 * k)); g.carry(A, Q.multiply(Q2), 1.15 * (1 + .22 * k)); flow.light(mix(f.x, q.x, .35), mix(f.y + 1.2, q.y, .35), 2.0, '#ffe2f8', 1.5 * k); g.mirror?.forEach(r => { r.visible = false; }); }
    // and they fall wherever he says
    if (v && foe.grip === 13) {
      if (q.turn !== T.turn) { T.turn = q.turn; T.from = T.a; const to = tumble(q, foe.face), d = Math.atan2(Math.sin(to - T.from), Math.cos(to - T.from)); T.to = T.from + d + (d >= 0 ? TAU : -TAU); } const [dx, dy] = WAYS[q.g], m = q.m - 1 + sub; let x = q.x, y = q.y, stuck = 0;
      if (q.ph === 1) { const way = Math.max(.01, dx ? (u.wide - q.x * dx) : dy < 0 ? q.y - u.low : u.high - q.y), eta = way / Math.max(q.v, .05), k = clamp(m / Math.max(6, m + eta)); T.a = T.from + (T.to - T.from) * Math.pow(k, 1.25); x -= dx * q.v * (1 - sub); y -= dy * q.v * (1 - sub); stuck = clamp(1 - way / .8); } else if (q.ph === 0) { if (q.hits) { T.a = T.to + .05 * Math.sin(m * .9) * Math.exp(-m * .12); stuck = 1; } else T.a = .16 * Math.sin(clock * 1.6); } else { T.a += dt * 5; stuck = clamp(1 - m / 10); }
      T.z += ((q.ph === 1 ? .55 : .15) - T.z) * (1 - Math.exp(-10 * dt)); const push = q.hits || q.ph === 1 ? .50 * stuck : 0; A.set(x + dx * push, y + dy * push, T.z); Q.setFromAxisAngle(ZZ, T.a); Q2.setFromAxisAngle(YY, v.yaw + (foe.face > 0 ? -.5 : .5) * (q.hits || q.ph ? 1 : .4)); v.root.scale.setScalar((v.size || 1) * 1.16); v.carry(A, Q.multiply(Q2), 1.05 * 1.16); v.mirror?.forEach(r => { r.visible = false; });
      if (q.ph === 1 && Math.random() < dt * 40) { kit.puff(x - dx * .5, y - dy * .5, '#e6d2ff', .8, .4, -dx * 2, -dy * 2 + .2, false, -.2); }
    }
    // glass that drifts around in there, and threads of light from his hands to the corners of the room
    float.forEach((p, i) => { p.a += dt * p.v * (prism.turning ? 5 : 1); const k = clamp(n / 30), x = Math.cos(p.a) * p.r, y = ROOM.y + p.y * 2.5 + .15 * Math.sin(clock * p.v * 6 + i); Q.setFromAxisAngle(A.set(Math.sin(i), Math.cos(i * 1.7), .4).normalize(), clock * (.5 + p.v * 3) + i); put(x, clamp(y, .3, 5.6), p.z, Q, p.s * k, dice(i), .06, k); });
    if (g && n > 18) { const hot = prism.turning ? 1.5 : .5, k = clamp((n - 18) / 20) * (q.ph === 2 ? 1.6 : 1); [['N', 1], ['F', 1], ['N', -1], ['F', -1]].forEach(([s, sy], i) => { g.tip(A, 'fist', s); const side = A.x >= f.x ? 1 : -1; line(A.x, A.y, side * ROOM.w, ROOM.y + sy * ROOM.h, .10, hot * k * .8, 3, 0, 1e4, A.z, i * .25); if (i < 2) star(A.x, A.y, A.z + .4, .34 + .14 * hot, .45 * k + .15 * hot, clock * (i ? -2 : 2), clock * .4 + i * .5); }); }
  }

  // ---------- one picture ----------
  const api = {
    prism, view: null, cine: false, sub: 1, thrift: 1, smash, flare,
    draw(w, dt, golems, camera) {
      cam = camera; sub = api.sub; clock = uT.value = (uT.value + dt) % 1000; used = nl = ns = 0; prism.want = w.glints.length + w.echoes.length > 0 || bits.some(p => p.life > 0); prism.tick(w, dt, sub, camera);
      const q = w.dim, f = q && w.f[q.by]; api.cine = !!q && f.state === 'ult' && q.ph < 3 && f.t > 4; api.view = q && q.n >= 0 && q.ph < 3 ? { x: 0, z: ROOM.far, ty: ROOM.y, rise: 0 } : null; uHave.value = prism.ready() ? 1 : 0;
      glints(w); shields(w, dt); gates(w, dt); stepping(w, golems); rays(w, dt, golems); dimension(w, dt, golems);
      for (const p of bits) if (p.life > 0) { p.life -= dt; p.vx += p.dx * p.g * dt; p.vy += p.dy * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!p.room) { const g = ground(p.x, p.z) + .04; if (p.y < g && p.y > g - .4 && floorAt(p.x, p.z)) { p.y = g; if (p.vy < 0) p.vy *= -.35; p.vx *= .7; p.vz *= .7; p.w.multiplyScalar(.7); } } const s = p.w.length(); if (s > .05) p.q.premultiply(Q.setFromAxisAngle(C.copy(p.w).divideScalar(s), s * dt)); put(p.x, p.y, p.z, p.q, p.size * Math.min(1, p.life * 3.5), p.hue, .05, Math.min(1, p.life * 5), p.thin); }
      for (let i = flares.length; i--;) { const p = flares[i]; p.t += dt; if (p.t >= p.life) { flares.splice(i, 1); continue; } const k = p.t / p.life; star(p.x, p.y, p.z, p.size * (.42 + .50 * ease(k * 1.6)), p.k * 1.1 * (1 - k) ** 1.3, p.a + k * .5, p.h, p.ring); }
      glass.visible = used > 0; if (used) { glass.count = used; glass.instanceMatrix.needsUpdate = iA.needsUpdate = true; } lines.visible = nl > 0; lineG.instanceCount = nl; if (nl) iP.needsUpdate = iW.needsUpdate = iZ.needsUpdate = true; stars.visible = ns > 0; starG.instanceCount = ns; if (ns) sP.needsUpdate = sC.needsUpdate = true;
    },
    ready() { prism.warm(); },
    /** Glass that flies apart when somebody who is made of mirrors hits, or is hit. */
    chips(x, y, n, v = 5, o = {}) { smash(x, y, n, .3, .3, v, { size: .45, long: .6, ...o }); },
    reset() { for (const p of bits) p.life = 0; flares.length = 0; caught = null; prism.reset(); api.view = null; api.cine = false; for (const m of [...walls, ...doors, ...sky, ...plates, glass, lines, stars]) m.visible = false; },
  };
  return api;
}
