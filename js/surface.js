// Smooth moving surfaces for water and fire: a net of points that is bent anew every frame, and what it is painted with.
import * as THREE from 'three';
import { SHARED } from './golem.js';
import { RULES } from './data.js';
import { noise, soft, BLAZE } from './flow.js';

/** A net of n by m points. Row i runs along the flow, column j across it. round: the columns close into a tube. */
export class Skin {
  constructor(scene, n, m, mat, o = {}) {
    this.n = n; this.m = m; this.round = !!o.round; const N = n * m, g = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, I = [];
    this.P = at('position', 3); this.N = at('normal', 3); this.U = at('uv', 2); this.F = at('aF', 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j; this.U.setXY(a, i / (n - 1), j / (m - 1)); this.F.setXYZ(a, 0, 1, 0); if (i < n - 1 && j < m - 1) I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } g.setIndex(I);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = o.order ?? 3; scene.add(this.mesh);
  }
  put(i, j, x, y, z) { const a = (i * this.m + j) * 3, p = this.P.array; p[a] = x; p[a + 1] = y; p[a + 2] = z; }
  /** foam: 0 to 1 and up, alpha, dark: how much it sinks into shadow */
  look(i, j, foam, alpha = 1, dark = 0) { const a = (i * this.m + j) * 3, f = this.F.array; f[a] = foam; f[a + 1] = alpha; f[a + 2] = dark; }
  uv(i, j, u, v) { const a = (i * this.m + j) * 2; this.U.array[a] = u; this.U.array[a + 1] = v; }
  done() {
    const { n, m } = this, p = this.P.array, q = this.N.array, R = this.round;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = Math.max(0, i - 1) * m + j, b = Math.min(n - 1, i + 1) * m + j, c = i * m + (j ? j - 1 : R ? m - 2 : 0), d = i * m + (j < m - 1 ? j + 1 : R ? 1 : j);
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[d * 3] - p[c * 3], vy = p[d * 3 + 1] - p[c * 3 + 1], vz = p[d * 3 + 2] - p[c * 3 + 2];
      const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = Math.hypot(x, y, z) || 1, o = (i * m + j) * 3; q[o] = x / l; q[o + 1] = y / l; q[o + 2] = z / l;
    }
    this.P.needsUpdate = this.N.needsUpdate = this.U.needsUpdate = this.F.needsUpdate = true; this.mesh.visible = true;
  }
  hide() { this.mesh.visible = false; }
}
const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
/** Bends a round skin around a path. pts: points (Vector3), rad(u, a): how thick, foam(u, a), alpha(u). turn: how fast the pattern winds around it. */
export function tube(skin, pts, rad, foam = () => 0, alpha = () => 1, long = 1, turn = 0) {
  const { n, m } = skin; A.set(0, 0, 0);
  for (let i = 0; i < n; i++) {
    T.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]); if (T.lengthSq() < 1e-10) T.set(1, 0, 0); T.normalize();
    if (!i) A.set(-T.y, T.x, 0); A.addScaledVector(T, -A.dot(T)); if (A.lengthSq() < 1e-8) A.set(0, 0, 1).addScaledVector(T, -T.z); A.normalize(); B.crossVectors(T, A);      // carried along the path, so it never flips over
    const u = i / (n - 1), p = pts[i]; for (let j = 0; j < m; j++) { const a = j % (m - 1) / (m - 1) * 6.28319, r = rad(u, a), c = Math.cos(a) * r, s = Math.sin(a) * r; skin.put(i, j, p.x + A.x * c + B.x * s, p.y + A.y * c + B.y * s, p.z + A.z * c + B.z * s); skin.look(i, j, foam(u, a), alpha(u)); skin.uv(i, j, u * long, j / (m - 1) + u * turn); }
  }
  skin.done();
}

const V = `attribute vec3 aF;varying vec3 vN,vP,vF,vW;varying vec2 vU;void main(){vF=aF;vU=uv;vN=normalMatrix*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 p=viewMatrix*w;vP=p.xyz;gl_Position=projectionMatrix*p;}`;
/** Running water. scale: how often the pattern repeats along and across, speed: how fast it runs, bump: how rough, foam: how much white there is by itself (0 to 1), clear: how see-through. */
/** stripes: how many blue bands wind around a jet. rise: deep blue at the floor, turning lighter up to this height. ringed: deep in the middle, light at the rim. */
export function waterSkin({ scale = [1, 1], speed = 1, bump = .9, foam = .3, clear = .4, clip = false, deep = 1, stripes = 0, spin = 0, rise = 0, ringed = false } = {}) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: false, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uS: { value: new THREE.Vector4(scale[0], scale[1], speed, bump) }, uK: { value: new THREE.Vector4(foam, 1 - clear, deep, 1) } }, vertexShader: V,
    fragmentShader: `varying vec3 vN,vP,vF,vW;varying vec2 vU;uniform sampler2D uN;uniform float uTime;uniform vec4 uS,uK;
void main(){${clip ? `if(abs(vW.x)>${RULES.edge.toFixed(2)})discard;` : ''}
vec2 q=vU*uS.xy;vec4 a=texture2D(uN,q-vec2(uTime*uS.z,0.)),b=texture2D(uN,q*2.-vec2(uTime*uS.z*2.7,.37));
vec2 g=(a.xy+b.yx*.55-.775)*uS.w;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;n=normalize(n+vec3(g,0.)*1.2);
vec3 e=normalize(-vP);float nv=clamp(dot(n,e),0.,1.),f=pow(1.-nv,2.6);vec3 r=reflect(-e,n);
vec3 sky=mix(vec3(.02,.20,.55),vec3(.55,.86,1.),smoothstep(-.25,.95,r.y));
float s1=pow(max(0.,dot(r,normalize(vec3(-.45,.72,.52)))),48.),s2=pow(max(0.,dot(r,normalize(vec3(.62,.45,.64)))),30.)*.4;
float band=a.z*.6+b.z*.4;${stripes ? `band=mix(band,.5+.36*sin(6.28319*(vU.y*${stripes.toFixed(1)}-uTime*${spin.toFixed(2)})+(a.x-.5)*3.2+(b.y-.5)*1.4),.78);` : ''}${rise ? `band=clamp(.22+vW.y/${rise.toFixed(2)}*.52+(a.x-.5)*.42+(b.y-.5)*.20,0.,1.);` : ''}${ringed ? 'band=clamp(vU.y*.50+.02+(a.x-.5)*.42+(b.y-.5)*.22,0.,1.);' : ''}vec3 C=mix(vec3(.004,.085,.36),vec3(.022,.32,.82),smoothstep(.30,.56,band+.10*(1.-nv)));C=mix(C,vec3(.30,.76,1.),smoothstep(.56,.80,band+.16*f)*.85)*(1.05+.35*(1.-nv)*uK.z);C*=1.-vF.z*.9;
C=mix(C,sky,(.05+${ringed ? '.13' : '.42'}*f)*(1.-vF.z*.8));
float w=a.w*.62+b.w*.5+vF.x*.62+uK.x*.35,fo=smoothstep(.74,.98,w),lace=fo*(.55+.45*smoothstep(.35,.6,b.y));
C=mix(C,vec3(.84,.95,1.)*(.78+.3*nv),lace);C+=(s1*2.2+s2)*(1.-vF.z)*(1.-fo*.7);
float al=clamp(uK.y+f*.30+lace*.5+s1,0.,1.)*vF.y*uK.w;${ringed ? 'al=smoothstep(.08,.5,al);' : ''}if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); m.userData = m.uniforms; return m;
}
/** A clear, wobbling ball of water: bright at the rim, with the colours of a soap film and two highlights. */
export function bubbleSkin() {
  const u = { uN: { value: noise() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector2(.05, 1) } };
  return Object.assign(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, side: THREE.DoubleSide, forceSinglePass: false,
    vertexShader: `uniform float uTime;uniform vec2 uK;varying vec3 vN,vP,vO;void main(){vec3 p=position;float a=uTime*3.1,w=sin(p.y*3.2+a)*.6+sin(p.x*4.1-a*1.3)*.5+sin(p.z*3.7+a*.8+p.y*2.)*.5;p*=1.+uK.x*w;vO=position;vN=normalize(normalMatrix*(normal+uK.x*2.2*vec3(cos(p.x*4.1-a*1.3)*2.,cos(p.y*3.2+a)*1.9,cos(p.z*3.7+a*.8)*1.8)));vec4 m=modelViewMatrix*vec4(p,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vN,vP,vO;uniform sampler2D uN;uniform float uTime;uniform vec2 uK;void main(){vec2 q=vO.xy*.22+vec2(uTime*.05,-uTime*.08);vec4 a=texture2D(uN,q),b=texture2D(uN,q*2.3+vO.z*.2-vec2(uTime*.12,0.));vec3 n=normalize(vN);bool back=!gl_FrontFacing;if(back)n=-n;n=normalize(n+vec3(a.xy-.5,0.)*.55);vec3 e=normalize(-vP);float nv=clamp(dot(n,e),0.,1.),f=pow(1.-nv,2.4);vec3 r=reflect(-e,n);
float s=pow(max(0.,dot(r,normalize(vec3(-.5,.7,.5)))),70.)*2.6+pow(max(0.,dot(r,normalize(vec3(.6,-.35,.7)))),26.)*.35;vec3 film=.5+.5*cos(6.283*(f*1.6+a.z*1.2+vec3(0.,.33,.67)));float vein=pow(max(0.,1.-abs(a.w*.6+b.x*.4-.5)*2.4),9.);
vec3 C=mix(vec3(.012,.24,.74),vec3(.30,.78,1.),f)+film*vec3(.22,.16,.30)*f*.6+vec3(.20,.62,.9)*vein*.5;C+=s;float al=clamp(.17+.66*f+vein*.24+s,0.,1.)*uK.y*(back?.5:1.);gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), { userData: u });
}
/** One big, clean, flowing flame. u runs along the flow and v across it, both in metres. aF.x: how solid it is there (1 = heart, 0 = rim, below = gone), aF.y: alpha, aF.z: extra heat.
    long, wide: the size of the tongues in metres. speed: metres a second. lick: how deep the tongues cut in. thick: how much it covers. */
export function flameSkin({ long = 1.5, wide = .55, speed = 5, lick = 1, thick = .86, glow = .16 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uS: { value: new THREE.Vector4(.25 / long, .25 / wide, speed * .25 / long, lick) }, uK: { value: new THREE.Vector2(thick, glow) } }, vertexShader: V,
    fragmentShader: `varying vec3 vF;varying vec2 vU;uniform sampler2D uM;uniform float uTime;uniform vec4 uS;uniform vec2 uK;${BLAZE}
void main(){vec2 q=vU*uS.xy;float t=uTime*uS.z;vec2 w=texture2D(uM,q*vec2(.5,.35)-vec2(t*.55,.13)).xy-.5;q+=w*vec2(.12,.36);
float a=texture2D(uM,q-vec2(t,0.)).z,b=texture2D(uM,q*vec2(1.25,2.1)-vec2(t*1.55,.41)).w,c=texture2D(uM,q*vec2(1.7,4.3)-vec2(t*2.3,.77)).x,n=a*.46+b*.36+c*.18;
float d=vF.x+(n-.5)*uS.w*2.3;
float cov=smoothstep(0.,.10,d)*vF.y,halo=smoothstep(-.60,.05,d)*uK.y*vF.y;if(halo<.003)discard;gl_FragColor=vec4(blaze(d*.62+vF.z+(b*.55+c*.45-.5)*.62*smoothstep(.05,.5,d)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.34,.06)*halo*(1.-cov),cov*mix(uK.x*.60,uK.x,smoothstep(.0,.40,d)));}` });
}
/** cold: white and blue instead of mint. Wind you can see: long, clean white lines that race along the skin over a thin veil of mint. aF.x: how solid and white, aF.y: alpha, aF.z: how teal.
    scale: how many lines along and across. stripes: ribbons that wind around a tube, spin: how fast they turn, wind: how steep they climb, wide: how wide each one is (0 to 1), veil: how much there is between them.
    solid: 1 makes one bold ribbon out of a thin tube, white in the middle and teal along its edges. */
export function windSkin({ scale = [1, 1], speed = 1.6, thick = .8, stripes = 0, spin = 1, wind = 1, wide = .5, veil = 1, solid = 0, cold = false } = {}) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uS: { value: new THREE.Vector4(scale[0], scale[1], speed, thick) } }, vertexShader: V,
    fragmentShader: `varying vec3 vN,vP,vF;varying vec2 vU;uniform sampler2D uM;uniform float uTime;uniform vec4 uS;
void main(){vec2 q=vU*uS.xy;float t=uTime*uS.z;float a=texture2D(uM,q*vec2(.5,1.)-vec2(t*.5,0.)).x,b=texture2D(uM,q*vec2(.7,2.)-vec2(t*.9,.31)).y,c=texture2D(uM,q*vec2(.9,5.)-vec2(t*1.4,.67)).z;
float body=smoothstep(.30,.75,a*.65+b*.35+vF.x*.22),line=smoothstep(.60,.72,a*.22+b*.38+c*.40+vF.x*.20);
${stripes ? `float ph=fract(vU.y*${stripes.toFixed(1)}+vU.x*${wind.toFixed(2)}-uTime*${spin.toFixed(2)}+(a-.5)*.22),wd=${wide.toFixed(2)}*(.70+.6*b),e=ph/wd,rb=smoothstep(0.,.10,e)*(1.-smoothstep(.55,1.,e));line=max(line*.35,rb*smoothstep(.0,.35,e+.2)*(.55+.45*smoothstep(.35,.0,abs(e-.22))));body=body*.5+rb*.5;` : ''}
vec3 nn=normalize(vN);float fc=abs(dot(nn,normalize(-vP))),rim=pow(1.-fc,2.6);
${solid ? `line=smoothstep(.30,.78,fc+(b-.5)*.55);body=1.;rim*=.0;` : ''}
vec3 C=mix(vec3(.012,.22,.17),vec3(.12,.66,.49),body);C=mix(C,vec3(.92,1.12,1.03),line);C=mix(C,vec3(.03,.34,.26),vF.z*(1.-line));C+=vec3(.10,.42,.32)*rim;
float al=clamp((body*${solid ? '.50' : `.26*${veil.toFixed(2)}`}+line*${solid ? '.42' : '.86'}+rim*.20+max(0.,vF.x-.6)*.5)*vF.y*uS.w,0.,1.);if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  if (cold) for (const [a, b] of [['vec3(.012,.22,.17),vec3(.12,.66,.49)', 'vec3(.03,.20,.46),vec3(.34,.70,1.)'], ['vec3(.92,1.12,1.03)', 'vec3(.96,1.08,1.18)'], ['vec3(.03,.34,.26)', 'vec3(.08,.34,.66)'], ['vec3(.10,.42,.32)', 'vec3(.16,.36,.50)']]) m.fragmentShader = m.fragmentShader.replace(a, b);      // the same wind, full of snow
  return m;
}
/** A cutting edge of wind: razor-white at the front, mint behind it, and gone at the back. uv.x: 0 = the edge, 1 = the back, uv.y: along the edge. */
export function edgeSkin() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime }, vertexShader: V,
    fragmentShader: `varying vec3 vF;varying vec2 vU;uniform sampler2D uM;uniform float uTime;
void main(){float x=vU.x,n=texture2D(uM,vec2(x*.22-uTime*1.3,vU.y*1.6)).x*.5+texture2D(uM,vec2(x*.30-uTime*2.1,vU.y*4.)).y*.5;
float edge=1.-smoothstep(.05,.17,x),glow=exp(-x*5.5),line=smoothstep(.54,.70,n+.10-x*.16)*(1.-x);vec3 C=mix(vec3(.02,.42,.32),vec3(.20,.92,.70),glow);C=mix(C,vec3(1.,1.25,1.15),max(edge,line*.85));
float al=clamp(edge+glow*.62+line*.70+.10*(1.-x),0.,1.)*vF.y;if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** Balls of fire that always face the camera. sun: a burning ball with a crown of long, curling flames. Otherwise a comet: head in front, flames streaming back. */
export function fireBall(sun) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector4(1, 1, 0, 0) } },
    vertexShader: 'varying vec2 v;uniform vec4 uK;void main(){v=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);float sx=length(modelMatrix[0].xyz),sy=length(modelMatrix[1].xyz);vec2 a=vec2(cos(uK.w),sin(uK.w)),p=vec2(v.x*sx,v.y*sy);m.xy+=a*p.x+vec2(-a.y,a.x)*p.y;gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime;uniform vec4 uK;${BLAZE}
void main(){vec3 C;float cov,al,halo=0.;float t=uTime;
${sun ? `float r=length(v)*1.75;if(r>1.74)discard;float a=atan(v.y,v.x)/6.28318;vec2 s=v*1.75;float z=sqrt(max(0.,1.-r*r));vec2 q=s/(1.+z)*.95;
vec2 w=texture2D(uM,q*.6+vec2(t*.04,t*.03)).xy-.5;q+=w*.55;float n=texture2D(uM,q+vec2(t*.06,-t*.03)).z,m=texture2D(uM,q*2.2-w*.8+vec2(-t*.07,t*.10)).w,k=texture2D(uM,q*4.6+w*1.2+vec2(t*.10,t*.05)).x;
float g=n*.45+m*.33+k*.22,vein=smoothstep(.10,.0,abs(g-.5));
float sw=a+(r-1.)*.10+(texture2D(uM,vec2(a*3.,t*.12)).y-.5)*.05,f1=texture2D(uM,vec2(sw*3.,r*.46-t*.36)).x*.52+texture2D(uM,vec2(sw*6.+.3,r*.62-t*.66)).y*.30+texture2D(uM,vec2(sw*11.,r*.8-t*1.0)).z*.18;float d=1.-smoothstep(.985,1.012,r);
float e=(1.50-r)*1.45+(f1-.5)*2.1-.34,crown=smoothstep(0.,.10,e)*(1.-smoothstep(1.50,1.72,r));halo=pow(max(0.,1.-r/1.75),1.4)*.62;
vec3 S=blaze(max(.24,.50+(g-.5)*1.75+vein*.20+z*.12-.12*(1.-z)))+vec3(.50,.13,.01)*smoothstep(.55,.0,z);C=mix(blaze(e*.62+.10),S,d);cov=max(d,crown);al=max(d,crown*.84);` : `
float x=v.x,b=smoothstep(.50,-1.,x),y=v.y+(texture2D(uM,vec2(x*.20+t*.9,.3+uK.z)).x-.5)*.60*b;float h=length(vec2((x-.46)*2.35,y*1.55)),tail=mix(.02,.60,pow(smoothstep(-1.05,.46,x),.75));
float n=texture2D(uM,vec2(x*.17+t*1.25,y*.62+uK.z)).z*.5+texture2D(uM,vec2(x*.24+t*1.9,y*1.25+uK.z*1.7)).w*.32+texture2D(uM,vec2(x*.30+t*2.7,y*2.3)).x*.18;
float d=max(1.-h,(1.-abs(y)/tail)*.95*(1.-smoothstep(.36,.74,x)))+(n-.5)*mix(.35,1.9,b);cov=smoothstep(0.,.13,d)*smoothstep(-1.,-.72,x)*(1.-smoothstep(.92,1.,x));halo=max(0.,1.-length(vec2((x-.2)*.9,v.y)))*.42;C=blaze(d*.55+(n-.5)*.7+max(0.,1.-h)*.90);al=cov*mix(.6,.92,smoothstep(0.,.4,d));`}
gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.36,.07)*halo*halo*(1.-cov),al)*uK.y;}` });
}
/** The dragon's head from the side, facing right. part 0: everything above the mouth, 1: the jaw. Red: how solid, green: how bright, blue: how dark. */
function paintHead(part) {
  const c = document.createElement('canvas'), W = 640, H = 400; c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  const path = d => new Path2D(d), solid = (d, a = 1, blur = 10) => { g.save(); g.fillStyle = `rgba(255,0,0,${a})`; g.shadowColor = 'rgba(255,0,0,.9)'; g.shadowBlur = blur; g.fill(path(d)); g.restore(); }, bright = (d, w, a = 1, blur = 12) => { g.save(); g.strokeStyle = g.fillStyle = `rgba(0,255,0,${a})`; g.shadowColor = '#0f0'; g.shadowBlur = blur; g.lineWidth = w; w ? g.stroke(path(d)) : g.fill(path(d)); g.restore(); }, dark = (d, w, a = 1) => { g.save(); g.strokeStyle = g.fillStyle = `rgba(0,0,255,${a})`; g.shadowColor = '#00f'; g.shadowBlur = 5; g.lineWidth = w; w ? g.stroke(path(d)) : g.fill(path(d)); g.restore(); };
  if (!part) {
    solid('M292 128C250 96 190 84 120 98C86 104 50 92 14 62C30 118 74 150 128 150C190 150 240 160 280 176Z');                       // the long horn
    solid('M300 176C240 172 176 178 112 206C84 218 52 216 22 202C52 246 104 252 152 238C206 222 250 222 300 236Z');                  // the lower one
    solid('M312 232C262 250 222 280 190 318C234 300 268 292 312 288Z');                                                               // cheek spikes
    solid('M190 176C214 128 262 104 318 104C352 104 376 118 402 132C446 146 494 150 536 154C574 156 604 172 612 200C616 218 606 232 590 238C584 262 576 282 564 300C556 278 550 260 540 244C520 246 508 248 500 249C494 268 486 282 476 294C470 278 464 266 458 254C430 258 404 262 380 268C340 280 300 284 258 268C220 252 184 224 190 176Z');
    bright('M330 118C366 122 390 140 420 156C460 168 510 166 556 172', 9, .55); bright('M318 262C360 258 420 240 480 232C520 228 560 228 592 224', 7, .5); bright('M130 118C180 104 236 112 286 142', 8, .5); bright('M110 226C168 206 230 200 288 208', 7, .4); bright('M228 170C246 146 280 134 310 134', 6, .35);
    dark('M334 170C356 146 398 148 424 178C396 192 356 192 334 170Z', 0, 1); dark('M560 176C572 172 586 178 588 188C578 194 564 190 560 176Z', 0, .9); dark('M300 236C330 214 340 196 336 178', 7, .55); dark('M448 182C470 176 496 176 516 182', 6, .5); dark('M452 200C474 194 500 194 522 200', 6, .4);
    bright('M352 172C368 158 392 160 412 176C392 186 368 184 352 172Z', 0, 1, 18); bright('M352 172C368 158 392 160 412 176C392 186 368 184 352 172Z', 0, 1, 6);     // the eye
    bright('M564 296L546 246L584 242Z', 0, .9, 5); bright('M476 290L462 254L498 250Z', 0, .9, 5);                                       // fangs
  } else {
    solid('M262 250C300 268 350 276 404 270C452 264 500 262 540 262C546 246 552 232 562 220C574 238 580 256 580 272C578 298 548 316 508 324C458 334 400 336 350 326C304 318 268 296 250 270Z'); solid('M330 312C318 338 296 358 262 372C300 374 342 362 372 330Z'); solid('M410 326C408 346 398 360 380 374C412 370 436 352 446 328Z');
    bright('M290 276C350 296 430 292 520 284', 8, .7); bright('M562 224L548 262L578 264Z', 0, .9, 5); bright('M300 300C360 318 440 316 510 304', 5, .4); dark('M300 288C360 306 440 304 530 294', 5, .5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
const heads = [];
export function dragonHead(part) {
  heads[part] ??= paintHead(part);
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: heads[part] }, uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uH,uM;uniform float uTime;uniform vec2 uK;${BLAZE}
void main(){vec2 q=v*vec2(1.6,1.);vec2 w=texture2D(uM,q*.55+vec2(uTime*.55,-.1)).xy-.5;float n=texture2D(uM,q*.9+vec2(uTime*.95,.2)+w*.3).z*.6+texture2D(uM,q*2.2+vec2(uTime*1.7,.6)).x*.4;
float back=1.-smoothstep(.12,.62,v.x);vec3 h=texture2D(uH,v+w*vec2(.020,.024)*(.35+2.2*back)).rgb;
float d=h.r-(.30+.9*back*(n-.32))-(1.-uK.x)*(1.1-n);float cov=smoothstep(.0,.16,d),halo=smoothstep(-.42,.05,h.r*.8-.42+n*.1)*.22*uK.x;
float heat=.36+(n-.5)*.75+h.g*.62+.18*smoothstep(.5,.0,abs(d-.2));vec3 C=blaze(heat)*(1.-h.b*(1.-h.g)*.93);
if(max(cov,halo)<.01)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov+vec3(1.,.34,.06)*halo*(1.-cov),cov);}` });
}
