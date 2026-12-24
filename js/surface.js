// Smooth moving surfaces for water and fire: a net of points that is bent anew every frame, and what it is painted with.
import * as THREE from 'three';
import { SHARED } from './golem.js';
import { RULES } from './data.js';
import { noise, HEAT } from './flow.js';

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
/** Burning cloth: a skin that is eaten away by flames toward its edges. aF.x: how solid (1 = middle, 0 = edge), aF.y: alpha, aF.z: extra heat. */
/** Deep reds to gold, kept dark enough to stay colourful on big surfaces (heat() is for the small, bright flames). */
const GOLD = `vec3 gold(float h){vec3 c=mix(vec3(.16,.008,.001),vec3(.80,.085,.003),smoothstep(.05,.36,h));c=mix(c,vec3(1.30,.36,.008),smoothstep(.32,.62,h));c=mix(c,vec3(1.62,.78,.05),smoothstep(.60,.90,h));return mix(c,vec3(2.3,1.7,.55),smoothstep(.92,1.25,h));}`;
export function flameSkin({ scale = [1, 1], speed = 1.4, thick = .5 } = {}) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uS: { value: new THREE.Vector4(scale[0], scale[1], speed, thick) } }, vertexShader: V,
    fragmentShader: `varying vec3 vF;varying vec2 vU;uniform sampler2D uN;uniform float uTime;uniform vec4 uS;${GOLD}
void main(){vec2 q=vU*uS.xy;float n=texture2D(uN,q-vec2(uTime*uS.z*.5,0.)).x*.6+texture2D(uN,q*2.3-vec2(uTime*uS.z*1.25,.4)).y*.4,d=vF.x*1.25+(n-.5)*1.75-.12;float cov=smoothstep(0.,.18,d)*vF.y;if(cov<.003)discard;vec3 C=gold(.18+clamp(d,0.,1.3)*.52+vF.z*.7);gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*uS.w);}` }); return m;
}
/** Wind you can see: streaks that race along the skin, clear in between. aF.x: how solid and white, aF.y: alpha, aF.z: how teal. stripes: bands that wind around a tube, spin: how fast they turn, wind: how steep they climb. */
export function windSkin({ scale = [1, 1], speed = 1.6, thick = .8, stripes = 0, spin = 1, wind = 1 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uS: { value: new THREE.Vector4(scale[0], scale[1], speed, thick) } }, vertexShader: V,
    fragmentShader: `varying vec3 vN,vP,vF;varying vec2 vU;uniform sampler2D uN;uniform float uTime;uniform vec4 uS;
void main(){vec2 q=vU*uS.xy;float n=texture2D(uN,q-vec2(uTime*uS.z,0.)).x*.58+texture2D(uN,q*vec2(1.9,2.7)-vec2(uTime*uS.z*2.1,.3)).y*.42;${stripes ? `float st=.5+.5*sin(6.28319*(vU.y*${stripes.toFixed(1)}+vU.x*${wind.toFixed(2)}-uTime*${spin.toFixed(2)})+(n-.5)*5.);n=mix(n,.30+st*.40,.62);` : ''}
float s=smoothstep(.43,.62,n+vF.x*.26),w=smoothstep(.56,.76,n+vF.x*.34);vec3 nn=normalize(vN);float rim=pow(1.-abs(dot(nn,normalize(-vP))),2.2);
vec3 C=mix(vec3(.030,.30,.23),vec3(.26,.80,.62),s);C=mix(C,vec3(.90,1.,.96),w);C=mix(C,vec3(.04,.36,.28),vF.z);
float al=clamp((s*.62+w*.34+rim*.22+vF.x*.18)*vF.y*uS.w,0.,1.);if(al<.004)discard;gl_FragColor=vec4(C,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** Balls of fire that always face the camera. sun: a burning ball with a crown of flames. Otherwise a comet: head in front, flames streaming back. */
export function fireBall(sun) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: noise() }, uTime: SHARED.uTime, uK: { value: new THREE.Vector4(1, 1, 0, 0) } },
    vertexShader: 'varying vec2 v;uniform vec4 uK;void main(){v=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);float sx=length(modelMatrix[0].xyz),sy=length(modelMatrix[1].xyz);vec2 a=vec2(cos(uK.w),sin(uK.w)),p=vec2(v.x*sx,v.y*sy);m.xy+=a*p.x+vec2(-a.y,a.x)*p.y;gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec2 v;uniform sampler2D uN;uniform float uTime;uniform vec4 uK;${HEAT}${GOLD}
void main(){vec3 C;float cov,al;float t=uTime;
${sun ? `float r=length(v)*1.75,a=atan(v.y,v.x)/6.28318;vec2 s=v*1.75;float z=sqrt(max(0.,1.-r*r));vec2 q=s/(1.+z)*.42;
float n=texture2D(uN,q+vec2(t*.035,t*.02)).x*.5+texture2D(uN,q*2.6-vec2(t*.05,-t*.07)).y*.32+texture2D(uN,q*6.+vec2(t*.09,0.)).z*.18;float ridge=pow(1.-abs(n-.5)*2.,3.);
float f1=texture2D(uN,vec2(a*2.,r*.32-t*.30)).x*.6+texture2D(uN,vec2(a*5.,r*.55-t*.62)).y*.4;float d=1.-smoothstep(.96,1.02,r);
float crown=smoothstep(0.,.22,(1.62-r)*.95+(f1-.5)*1.9-.42)*(1.-smoothstep(1.35,1.74,r));float glow=pow(max(0.,1.-r/1.75),1.6)*.55;
vec3 S=gold(.20+(n-.5)*1.5+.5+ridge*.18+z*.10-(1.-z)*.30);C=mix(gold(.92-(r-.95)*.95+(f1-.5)*.5)*crown+vec3(1.2,.34,.04)*glow*.8,S,d);cov=1.;al=max(d,crown*.45);if(r>1.74)discard;` : `
float x=v.x,y=v.y;float h=length(vec2((x-.52)*2.3,y*1.18));float w=mix(.10,.80,smoothstep(-1.,.55,x));float n=texture2D(uN,vec2(x*.26+t*1.5,y*.20+uK.z)).x*.6+texture2D(uN,vec2(x*.6+t*3.1,y*.46+.3)).y*.4;
float body=max(1.05-h*.98,(1.-abs(y)/w)*.86*smoothstep(-1.02,.25,x)*(1.-smoothstep(.5,.95,x)));float d=body+(n-.5)*1.5*(1.-smoothstep(.0,.62,1.-h))-.16;cov=smoothstep(0.,.18,d);C=heat(d*1.02+max(0.,1.-h)*.48)*1.05;al=cov*.6;`}
gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*cov,al)*uK.y;}` });
}
