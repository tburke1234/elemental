// The Shadow powers: the shadow that slides over the floor, the copy, the giant hand, the wisp and its curse, and the night with the swarm in it. Rules in shadow-rules.js, numbers in data.js.
// Black, with light only along the edges, in violet. Red is kept for one thing: the eyes in the dark. The ink is the same thing as the fire and the smoke (inferno.js), only heavier.
// Nothing here is built until somebody plays Shadow: see ready().
import * as THREE from 'three';
import { ABILITIES, COMBO, RULES, ULTS } from './data.js';
import { SHARED } from './golem.js';
import { soft } from './flow.js';
import { makeInferno } from './inferno.js';
import { Fighter, standing } from './fighter.js';
import { ground } from './stage.js';
import { hash } from './arcs.js';
import { makeBats } from './bats.js';

const TAU = 6.28319, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, out3 = u => 1 - (1 - clamp(u)) ** 3, make = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const VIOLET = '#a56bff', PALE = '#e2d2ff', DEEP = '#5b2bd0', END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', DEPTH = 3.9;
const film = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** What the copy and the hand are made of. uK: how much of it is there, uCut: below this height it runs out, uSee: how solid it is inside. */
const shade = (skin, see) => new THREE.ShaderMaterial({ transparent: true, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: 0 }, uCut: { value: new THREE.Vector2(-9, .1) }, uSee: { value: see } },
  vertexShader: `#include <common>
${skin ? '#include <skinning_pars_vertex>\nattribute vec3 aMask;' : ''}varying vec3 vN,vP,vG;uniform float uTime,uK;
void main(){
${skin ? '#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvG=aMask;' : 'vec3 transformed=position,objectNormal=normal;vG=vec3(0.);'}
vec4 w=modelMatrix*vec4(transformed,1.);w.xyz+=vec3(sin(w.y*7.+uTime*3.1)+sin(w.y*3.1-uTime*1.9),0.,sin(w.y*5.-uTime*2.4))*mix(.14,.007,uK);vP=w.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vN,vP,vG;uniform sampler2D uM;uniform float uTime,uK,uSee;uniform vec2 uCut;
void main(){vec2 p=vP.xy+vec2(vP.z*.6,0.);vec4 a=texture2D(uM,p*.38+vec2(uTime*.03,-uTime*.15)),b=texture2D(uM,p*.95+vec2(-uTime*.05,-uTime*.32));float n=abs(a.x*2.-1.)*.62+abs(b.y*2.-1.)*.38,e=n+.28-(1.02-uK*1.12),here=smoothstep(0.,.05,e)*smoothstep(uCut.x,uCut.x+uCut.y,vP.y+(a.z-.5)*uCut.y*.9);if(here<.02)discard;
vec3 N=normalize(vN),E=normalize(cameraPosition-vP);float d=clamp(1.-abs(dot(N,E)),0.,1.),f=d*d*(.55+.45*d),l=clamp(dot(N,normalize(vec3(-.42,.80,.42)))*.5+.5,0.,1.);
vec3 C=mix(vec3(.007,.003,.016),vec3(.050,.022,.125),clamp(l*l*1.1+(.36-n)*.9,0.,1.));C+=vec3(.52,.21,1.42)*f*(.62+.75*b.x)+vec3(.95,.72,1.5)*smoothstep(.80,1.,d)*.55;
float v=1.-smoothstep(0.,.045,abs(b.z-.5));C+=vec3(.30,.09,.92)*v*(.25+.75*a.w)*.55+vec3(.75,.30,2.1)*vG.z*(.55+.45*b.x)+vec3(.85,.40,2.2)*(1.-smoothstep(.03,.20,e))*(1.-smoothstep(.75,1.,uK));
float k=here*mix(uSee,.98,clamp(f*1.5+vG.z*.6+v*.25,0.,1.));gl_FragColor=vec4(C,k);${END}}` });

/** The copy. */
class Shade extends Fighter {
  constructor(scene) {
    super({ stone: 'slate', id: 'shadow' }); this.dark = shade(true, .60); this.core = shade(true, .55); for (const k in this.skins) { const s = this.skins[k]; s.material = k === 'core' ? this.core : this.dark; s.castShadow = s.receiveShadow = false; s.renderOrder = 2.3; } this.aura.visible = false; for (const e of this.eyes) e.renderOrder = 2.4; this.matEye.transparent = true; this.root.visible = false; scene.add(this.root);
  }
  there(k, cut = -9, soft = .1) { for (const m of [this.dark, this.core]) { m.uniforms.uK.value = k; m.uniforms.uCut.value.set(cut, soft); } this.matEye.color.set('#c9a6ff').multiplyScalar(2.4); this.matEye.opacity = clamp(k * 1.6 - .4); this.root.visible = k > .02; }
}

/** A band that hangs in the air behind something fast: black, with light on both edges. Newest point first. */
class Ribbon {
  constructor(scene, n = 40, w = .16) {
    this.n = n; this.w = w; this.pts = []; const g = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 2 * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, I = []; this.P = at('position', 3); this.S = at('aS', 2); for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...film, side: THREE.DoubleSide, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uK: { value: 1 } }, vertexShader: 'attribute vec2 aS;varying vec2 v;void main(){v=aS;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime,uK;void main(){vec4 a=texture2D(uM,vec2(v.y*1.7-uTime*1.4,v.x*.22+.3));float y=abs(v.x)+(a.x-.5)*.75*v.y,f=1.-v.y,c=(1.-smoothstep(.55,.95,y))*smoothstep(0.,.45,f+(a.y-.5)*.5),r=smoothstep(.25,.72,y)*c;if(c<.01)discard;vec3 C=mix(vec3(.010,.004,.026),vec3(.70,.30,1.95),r)+vec3(.8,.6,1.2)*smoothstep(.72,.90,y)*c*f;c*=uK;gl_FragColor=vec4(C,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*c,c*.94);}` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 5.6; scene.add(this.m);
  }
  push(p) { const q = this.pts.length >= this.n ? this.pts.pop() : V(); this.pts.unshift(q.copy(p)); }
  /** cut: how many points of its end are gone already. */
  draw(cam, k = 1, wide = 1) { const L = this.pts, n = L.length; this.m.visible = n > 2 && k > .02; if (!this.m.visible) return; this.m.material.uniforms.uK.value = k; for (let i = 0; i < this.n; i++) { const j = Math.min(i, n - 1), p = L[j]; T.subVectors(L[Math.max(0, j - 1)], L[Math.min(n - 1, j + 1)]); E.subVectors(cam, p); T.cross(E); const l = T.length(), u = j / (n - 1), w = this.w * wide * Math.min(1, .35 + u * 5) * (1 - u) ** .7; if (l > 1e-6) T.multiplyScalar(w / l); else T.set(0, w, 0); this.P.setXYZ(i * 2, p.x + T.x, p.y + T.y, p.z + T.z); this.P.setXYZ(i * 2 + 1, p.x - T.x, p.y - T.y, p.z - T.z); this.S.setXY(i * 2, 1, u); this.S.setXY(i * 2 + 1, -1, u); } this.P.needsUpdate = this.S.needsUpdate = true; }
  clear() { this.pts.length = 0; this.m.visible = false; }
}
const T = V(), E = V();

export function makeShadow(scene, flow, circle, kit, renderer, small, lightning) {
  const { puff, burst, ring, flash, dust, rubble } = kit, { light, shine, many } = flow, A = V(), B = V(), C = V(), H = V(); let K = null, body = null, flatV = false, thriftV = 1, clock = 0, step = 1 / 60, now = 0;
  const eye = V(0, 2, 12), mem = make(4, () => ({ x: {} }));

  // ---------- what it is all made of ----------
  /** A pool of shadow on the floor: it swirls, and light runs along its edge. eyes: two of them look out of it. */
  function poolM() {
    return new THREE.ShaderMaterial({ ...film, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uQ: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime;uniform vec4 uQ;void main(){vec2 q=v*1.32;float r=length(q),a=atan(q.y,q.x);vec4 m=texture2D(uM,q*.30+vec2(uTime*.05,uQ.w)),s=texture2D(uM,vec2(a*.4774+r*.9-uTime*.10,r*.35-uTime*.12+uQ.w));float e=r+(m.x-.5)*.55+(m.y-.5)*.25,c=1.-smoothstep(.90,.97,e);float rim=smoothstep(.62,.93,e)*c,arm=smoothstep(.52,.80,s.x*.7+s.y*.3)*smoothstep(.10,.5,r);
float al=max(c,(1.-smoothstep(.90,1.22,e))*.45)*uQ.x;if(al<.01)discard;vec3 C=vec3(.008,.003,.018)*c+vec3(.16,.055,.46)*arm*c*(.6+uQ.y)+vec3(.75,.32,2.1)*rim*(.75+.9*uQ.y)+vec3(.9,.55,2.2)*uQ.z*(1.-smoothstep(0.,.9,r))*(.4+.6*s.y);gl_FragColor=vec4(C,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*c*uQ.x+vec3(.30,.10,.75)*(1.-c)*(1.-smoothstep(.90,1.22,e))*.25*uQ.x,al);}` });
  }
  /** Two slits of light on a card that always faces the camera. */
  const eyesM = () => new THREE.ShaderMaterial({ ...film, depthTest: false, uniforms: { uK: { value: new THREE.Vector3(1, 1, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*c;}', fragmentShader: `varying vec2 v;uniform vec3 uK;void main(){vec2 q=vec2(abs(v.x-uK.z)-.30,v.y);q.y-=q.x*.55;float d=length(vec2(q.x*4.6,q.y*9.5/max(uK.y,.1))),c=1.-smoothstep(.75,1.,d),h=max(0.,1.-length(vec2(q.x*2.2,q.y*2.4)));h*=h*h;vec3 C=mix(vec3(.62,.28,1.9),vec3(2.2,1.9,2.6),1.-smoothstep(.2,.8,d))*c+vec3(.30,.09,.95)*h*.7;gl_FragColor=vec4(C*uK.x,1.);${END}gl_FragColor.a=c*uK.x;}` });
  /** The wisp itself: a black flame that leans away from where it goes. */
  const soulM = () => new THREE.ShaderMaterial({ ...film, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uV: { value: new THREE.Vector4(0, 1, 1, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
    fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime;uniform vec4 uV;void main(){vec2 d=uV.xy,q=vec2(dot(v,d),dot(v,vec2(-d.y,d.x)));float b=clamp(q.x+.15,0.,1.4);vec4 a=texture2D(uM,vec2(q.x*.42-uTime*.9+uV.w,q.y*.5+uV.w));q.y+=(a.x-.5)*b*1.0+sin(q.x*6.-uTime*13.+uV.w*9.)*.10*b;float r=q.x<0.?length(q)/.40:length(vec2(q.x*.42,q.y*(1.+b*.9)))/.40,e=r+(a.y-.5)*.35*b,c=1.-smoothstep(.78,1.,e),rim=smoothstep(.40,.86,e)*c,h=max(0.,1.-length(v));h*=h;
vec3 C=mix(vec3(.010,.004,.024),vec3(.74,.33,2.05),rim)+vec3(.9,.75,1.3)*smoothstep(.74,.90,e)*c;vec2 g=vec2(abs(v.x+.02*d.x)-.13,v.y-.02);g.y-=g.x*.5;float s=1.-smoothstep(.6,1.,length(vec2(g.x*13.,g.y*22.)));C=mix(C,vec3(2.3,2.0,2.7),s);c=max(c,s)*uV.z;gl_FragColor=vec4(C,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*c+vec3(.36,.14,.85)*h*(1.-c)*.55*uV.z,c*.96);}` });
  /** The mark over a cursed one: an eye that opens as the curse fills up, in a ring that runs out. uQ: how much of the time is left, how full, how much of it is there, a beat. */
  const markM = () => new THREE.ShaderMaterial({ ...film, depthTest: false, uniforms: { uTime: SHARED.uTime, uQ: { value: new THREE.Vector4(1, 0, 0, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
    fragmentShader: `varying vec2 v;uniform float uTime;uniform vec4 uQ;void main(){float r=length(v),a=atan(v.x,v.y)/6.28318;a=a<0.?a+1.:a;float ringA=smoothstep(.70,.73,r)*(1.-smoothstep(.83,.86,r)),on=step(a,uQ.x),disc=1.-smoothstep(.86,.89,r);float open=mix(.10,.40,uQ.y),y=abs(v.y)-open*(1.-v.x*v.x/.36),lid=(1.-smoothstep(-.03,.0,y))*step(abs(v.x),.60),line=1.-smoothstep(.02,.06,abs(y))+0.;line*=step(abs(v.x),.62);float iris=1.-smoothstep(.20,.24,length(v)),pup=1.-smoothstep(.05,.09,length(v*vec2(2.6,.9)));
vec3 hot=mix(vec3(.62,.27,1.8),vec3(2.0,.35,1.3),uQ.y);vec3 C=vec3(.014,.006,.034)*disc+hot*ringA*mix(.14,1.,on)+hot*.9*line+lid*(hot*.35*(.4+uQ.y)+hot*iris*(1.-pup)*1.2);C*=1.+uQ.w*1.6;float c=max(disc*.80,max(ringA,line))*uQ.z;if(c<.01)discard;gl_FragColor=vec4(C,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*c,c);}` });
  /** Three long cuts, one next to the other. */
  const slashM = () => new THREE.ShaderMaterial({ ...film, side: THREE.DoubleSide, depthTest: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uT;void main(){float c=0.,g=0.;for(int i=0;i<3;i++){float o=(float(i)-1.)*.30,x=v.x,y=v.y-o+.34*x*x-.12,run=smoothstep(-1.,1.,x),w=.085*(1.-x*x)*(1.-uT*.85),h=step(run,uT*4.)*smoothstep(uT*1.6-.75,uT*1.6-.35,run+.0001);c=max(c,(1.-smoothstep(w*.55,w+.004,abs(y)))*h*step(.004,w));g=max(g,max(0.,1.-abs(y)/.30)*h*(1.-x*x));}float k=1.-smoothstep(.55,1.,uT);vec3 C=vec3(2.1,1.7,2.6)*c+vec3(.42,.15,1.2)*g*g*.8;gl_FragColor=vec4(C*k,1.);${END}gl_FragColor.a=c*k;}` });
  /** The dark itself. It runs over the picture from where he melted, and mist drifts in it, so that it never looks like nothing at all. uA: how far it has come, how black, how much light is left around uB.xy, the shape of the picture. */
  const veilM = () => new THREE.ShaderMaterial({ ...film, depthTest: false, uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uA: { value: new THREE.Vector4(0, 1, 0, 1.6) }, uB: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec2 v;void main(){v=position.xy*2.;gl_Position=vec4(v,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uM;uniform float uTime;uniform vec4 uA,uB;void main(){vec2 s=vec2(uA.w,1.),p=v*s;vec4 a=texture2D(uM,p*.16+vec2(uTime*.012,uTime*.022)),b=texture2D(uM,p*.37+vec2(-uTime*.030,uTime*.041)),d=texture2D(uM,p*.80-vec2(uTime*.05,uTime*.03));float n=a.x*.55+b.y*.30+d.z*.15,r=length((v-uB.zw)*s)+(n-.5)*1.5,k=1.-smoothstep(uA.x-.26,uA.x,r),rim=k*(1.-k)*4.;
float h=length((v-uB.xy)*s*vec2(1.,.62)),see=uA.z*(1.-smoothstep(.10,.62,h+(n-.5)*.35)),al=k*uA.y*(1.-see);if(al<.003&&rim<.01)discard;float m=smoothstep(.40,.72,n);vec3 C=vec3(.0035,.0018,.0075)+vec3(.014,.006,.032)*m*(.5+.5*uA.y)+vec3(.30,.11,.80)*rim*(1.-smoothstep(3.2,4.2,uA.x));gl_FragColor=vec4(C,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*al,al);}` });

  /** One long finger bone: thin in the middle, thick at the joints. tip: it ends in a claw. */
  function bone(len, r0, r1, tip) { const P = []; for (let i = 0; i <= 14; i++) { const u = i / 14, y = u * len * (tip ? 1.18 : 1.04); let r = mix(r0, r1, u) * (1 - .20 * Math.sin(Math.PI * u)); if (tip) r = mix(r0, r0 * .62, Math.min(1, u * 1.5)) * (u < .55 ? 1 - .08 * Math.sin(Math.PI * u / .55) : (1 - (u - .55) / .45) ** .85); if (!i) r = r0 * .55; if (!tip && i === 14) r = r1 * .55; P.push(new THREE.Vector2(Math.max(.0005, r), y - (i ? 0 : r0 * .25))); } return new THREE.LatheGeometry(P, small ? 12 : 18); }
  /** The hand: it stands on its wrist, fingers up, the palm looks along z. */
  function makeHand() {
    const g = new THREE.Group(), mat = shade(false, .975), add = (geo, to, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; m.renderOrder = 2.2; to.add(m); return m; }, fingers = [];
    const arm = []; for (let i = 0; i <= 16; i++) { const u = i / 16; arm.push(new THREE.Vector2(mix(.62, .27, ease(u * 1.05)) + .05 * Math.sin(u * 9), mix(-3.6, .12, u))); } add(new THREE.LatheGeometry(arm, small ? 16 : 24), g);
    { const p = new THREE.SphereGeometry(1, small ? 22 : 34, small ? 16 : 24), P = p.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const sq = (v, e) => Math.sign(v) * Math.abs(v) ** e; x = sq(x, .72); y = sq(y, .72); const u = (y + 1) / 2, wide = mix(.34, .70, ease(u * 1.25)); const knuckle = Math.max(0, u - .72) / .28 * .07 * Math.cos(x * 9.4), thumb = Math.max(0, 1 - Math.hypot(x - .55, (u - .30) * 2)) * .14, cup = z > 0 ? .10 * (1 - x * x) * Math.sin(Math.PI * u) : 0; P.setXYZ(i, x * wide, .62 + y * .64 + knuckle, z * (.21 + .03 * Math.sin(u * 3)) - cup + (z > 0 ? thumb : 0)); } p.computeVertexNormals(); add(p, g); }
    const joint = (to, x, y, z, segs, tilt, yaw = 0) => { const J = []; let at = to; segs.forEach(([l, a, b], i) => { const j = new THREE.Group(); j.position.set(i ? 0 : x, i ? segs[i - 1][0] : y, i ? 0 : z); at.add(j); add(bone(l, a, b, i === segs.length - 1), j); J.push(j); at = j; }); fingers.push({ J, tilt, yaw }); };
    joint(g, -.52, 1.14, .02, [[.52, .125, .098], [.42, .100, .080], [.40, .082, .06]], .20); joint(g, -.18, 1.23, .02, [[.64, .135, .104], [.52, .106, .084], [.46, .086, .06]], .06); joint(g, .18, 1.22, .02, [[.62, .135, .104], [.50, .106, .084], [.45, .086, .06]], -.07); joint(g, .52, 1.12, .02, [[.54, .128, .100], [.44, .102, .082], [.41, .084, .06]], -.22); joint(g, .56, .42, .10, [[.50, .150, .115], [.52, .118, .06]], -.95, .5);
    g.visible = false; g.rotation.order = 'YXZ'; scene.add(g);
    /** shut: 0 wide open, 1 a fist around somebody. wild: how much the fingers move by themselves. */
    return { g, mat, pose(shut, wild, t, splay = 1) { fingers.forEach((f, i) => { const w = wild * Math.sin(t * 7 + i * 1.7), th = i === 4; f.J[0].rotation.set(th ? mix(-.05, .95, shut) + w * .2 : mix(-.30, .62, shut) + w * .18, th ? f.yaw : 0, f.tilt * mix(1.5, th ? .62 : .35, shut) * splay); f.J[1].rotation.x = mix(.22, th ? .9 : 1.32, shut) + w * .30 + .06 * i * (1 - shut); if (f.J[2]) f.J[2].rotation.x = mix(.26, .98, shut) + w * .35; if (th) f.J[1].rotation.z = mix(0, .75, shut); }); } };
  }

  function ready() {
    if (K) return; body = makeInferno(scene, renderer, small, 'shadow'); body.flat = flatV; body.thrift = thriftV; lightning.ready(); const bats = makeBats(scene, small); bats.ready(); const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), card = new THREE.PlaneGeometry(2, 2), mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = order; scene.add(o); return o; };
    K = { bats, pools: make(6, () => { const m = mesh(flat, poolM(), 1.3); m.material.uniforms.uQ.value.w = Math.random(); return m; }), eyes: make(4, () => mesh(card, eyesM(), 9)), shades: make(2, () => new Shade(scene)), hands: make(4, makeHand), souls: make(4, i => { const m = mesh(card, soulM(), 6.6); m.material.uniforms.uV.value.w = i * .31; return { m, rib: new Ribbon(scene, small ? 30 : 42, .20), at: V(), v: V(0, 1, 0), of: null }; }), marks: make(2, () => mesh(card, markM(), 9.5)), slashes: make(3, () => { const m = mesh(card, slashM(), 8); return { m, t: 9 }; }), veil: mesh(new THREE.PlaneGeometry(1, 1), veilM(), 20), shards: 0 };
  }

  // ---------- the ink ----------
  const pour = (x0, y0, x1, y1, r, o = {}) => { if (body.able) return body.emit(x0, y0, x1, y1, r, { vy: .2, rag: .4, ...o }); if ((o.heat ?? 1) > .1 && many(.05 + r * .35, step)) { const u = Math.random(); puff(mix(x0, x1, u) + rnd(-r, r) * .5, mix(y0, y1, u) + rnd(-r, r) * .5, Math.random() < .4 ? DEEP : '#160a30', r * 1.4 + .16, .55, (o.vx || 0) * .25, (o.vy ?? .5) * .4); } };
  const deep = z => ({ back: z > .25 ? .5 : 1, front: clamp(.40 + z * 1.6, .05, 1) });
  const booms = make(12, () => ({ t: 9, len: 1 })), waves = make(4, () => ({ t: 9, len: 1 })), pulls = make(3, () => ({ t: 9, len: 1 })); let bnx = 0, wnx = 0, pnx = 0;
  /** Ink bursts out. r: how far, dir and spread: where to (3.14 = everywhere), glow: violet light in the middle of it. */
  function fan(x, y, r, o = {}) { if (!K) return; Object.assign(booms[bnx = (bnx + 1) % booms.length], { t: 0, x, y, r, dir: o.dir ?? 1.571, spread: o.spread ?? 3.1416, len: o.len ?? .11 + r * .04, heat: o.heat ?? 1.4, front: o.front ?? .8, rows: o.rows ?? 0, glow: o.glow ?? .5, seed: rnd(0, 6.28), n: Math.round(6 + r * 3) }); }
  /** Ink that runs along the floor to both sides. */
  const roll = (x, r, len = .4, heat = 1.3, glow = .2) => K && Object.assign(waves[wnx = (wnx + 1) % waves.length], { t: 0, x, r, len, heat, glow });
  /** Everything is drawn into one point. */
  const pull = (x, y, r, len = .2) => K && Object.assign(pulls[pnx = (pnx + 1) % pulls.length], { t: 0, x, y, r, len, s: rnd(0, 6) });
  function drawBursts(dt) {
    if (dt <= 0) return;
    for (const b of booms) {
      if (b.t >= b.len) continue; const k = b.t / b.len, all = b.spread > 3, R = b.r, v = R * 8 * (1 - k * .8); b.t += dt; if (all) pour(b.x, b.y, b.x, b.y, R * (.26 + .30 * k), { heat: b.heat * (1 - .3 * k), front: b.front, rows: b.rows, glow: b.glow * (1 - k * .8), radial: v * .8, grow: 6 * (1 - k), k: .75, rag: .5 });
      for (let n = 0; n < b.n; n++) { const c = n / (b.n - (all ? 0 : 1)) * 2 - 1, a = b.dir + c * b.spread + .22 * Math.sin(b.seed + n * 5.1), l = R * (.70 + .40 * Math.sin(b.seed * 3 + n * 2.3)), d0 = l * .2 * k, d1 = l * (.40 + .65 * k), cx = Math.cos(a), cy = Math.sin(a); pour(b.x + cx * d0, Math.max(.05, b.y + cy * d0), b.x + cx * d1, Math.max(.05, b.y + cy * d1), R * (.115 - .04 * k) + .035, { heat: b.heat, front: b.front, rows: b.rows, glow: b.glow * (1 - k) * .7, vx: cx * v, vy: cy * v, k: .7, rag: .3 }); }
    }
    for (const q of waves) { if (q.t >= q.len) continue; q.t += dt; const k = q.t / q.len, d = q.r * (1 - (1 - k) ** 2); for (const s of [-1, 1]) for (let n = 0; n < 2; n++) { const x = q.x + s * d * (1 - n * .2); if (Math.abs(x) > RULES.edge + .4) continue; pour(x - s * .6, .10, x, .16 + .06 * n, .22 - n * .04, { heat: q.heat * (1 - k * .4), front: .8, rows: .8, glow: q.glow * (1 - k), vx: s * q.r / q.len * (1.3 - k), vy: .6 + n * .6, swirl: -s * 4, k: .7, rag: .4 }); } }
    for (const q of pulls) { if (q.t >= q.len) continue; q.t += dt; const k = q.t / q.len, R = q.r * (1 - k) ** 1.4; for (let n = 0; n < 9; n++) { const a = n / 9 * TAU + q.s + k * 2.6, b = a - .5; pour(q.x + Math.cos(b) * R * 1.35, q.y + Math.sin(b) * R * 1.35, q.x + Math.cos(a) * R, q.y + Math.sin(a) * R, .07 + .05 * k, { heat: 1.3, front: n % 2 ? .9 : .2, glow: .9 * k, vx: -Math.cos(a) * q.r / q.len, vy: -Math.sin(a) * q.r / q.len, k: .8 }); } light(q.x, q.y, 1, VIOLET, 1.6 * k); }
  }
  const slash = (x, y, size, turn, flip = 1) => { if (!K) return; const q = K.slashes.reduce((a, b) => a.t > b.t ? a : b); q.t = 0; q.m.position.set(x, y, .9); q.m.scale.set(size * flip, size * .62, 1); q.m.rotation.z = turn; };

  // ---------- ink on his own body ----------
  const LIMBS = [['chest', 'hips', .24], ['uaR', 'faR', .10], ['uaL', 'faL', .10], ['faR', 'fistR', .11], ['faL', 'fistL', .11], ['thR', 'shR', .10], ['thL', 'shL', .10], ['chest', 'head', .17]];
  const limb = (g, a, b, r, o) => { g.world(a, A); g.world(b, B); const z = (A.z + B.z) / 2; pour(A.x, A.y, B.x, B.y, r, { ...deep(z), ...o }); }, cloak = (g, k, o = {}) => LIMBS.forEach(([a, b, r]) => limb(g, a, b, r * (.6 + .6 * k), { heat: 1.2 * Math.min(1, k * 1.4), vy: .5, k: .30, ...o }));
  const swipe = (m, g, j, r, o) => { const l = m.x[j]; g.world(j, C); if (l && l.at > now - 3 && Math.hypot(C.x - l.x, C.y - l.y) < 1.4 && step > 0) pour(l.x, l.y, C.x, C.y, r, { ...deep(C.z), vx: (C.x - l.x) / step * .35, vy: (C.y - l.y) / step * .35, k: .5, ...o }); m.x[j] = { x: C.x, y: C.y, at: now }; };

  // ---------- the pools ----------
  let pn = 0, en = 0;
  const pool = (x, rx, rz, k, lit = 0, hot = 0) => { const m = K.pools[pn++]; if (!m || k <= .01) return; m.visible = true; m.position.set(x, ground(x) + .025, .05); m.scale.set(rx, 1, rz); m.material.uniforms.uQ.value.set(k, lit, hot, m.material.uniforms.uQ.value.w); };
  const look = (x, y, z, size, k, open = 1, side = 0) => { const m = K.eyes[en++]; if (!m || k <= .02) return; m.visible = true; m.position.set(x, y, z); m.scale.set(size, size * .7, 1); m.material.uniforms.uK.value.set(k, open, side); };
  /** Somebody slides along under the floor. dir: which way, boil: he is about to come up. */
  function slide(x, dir, k, boil, dt, thin = 1) {
    pool(x, .98 * (1 + .25 * boil), .50 * (1 + .3 * boil), k * thin, .4 + boil, boil * .6); const y = ground(x); look(x + dir * .16, y + .17 + .05 * boil, .55, .30, k * thin, 1, dir * .10); if (dt <= 0) return;
    if (boil > 0) { for (let n = 0; n < 4; n++) { const a = x + rnd(-.55, .55); pour(a, y + .05, a + rnd(-.1, .1), y + .10 + boil * rnd(.2, .55), .06, { heat: 1.3 * thin, front: .8, rows: .3, vy: 2 + 4 * boil, glow: .5 * boil, k: .7 }); } if (Math.random() < dt * 40) burst(x + rnd(-.5, .5), y + .1, 1, VIOLET, 3 + 4 * boil, { dir: Math.PI / 2, spread: .8 }); }
    else { pour(x - dir * .95, y + .07, x + dir * .20, y + .15, .15, { heat: 1.35 * thin, front: .85, rows: .45, vx: dir * 5, vy: .3, swirl: -dir * 3, k: .7, glow: .12 }); pour(x - dir * .25, y + .10, x + dir * .30, y + .24, .12, { heat: 1.5 * thin, front: .6, vx: dir * 9, vy: 1.2, k: .7 }); if (Math.random() < dt * 24) burst(x - dir * .5, y + .08, 1, VIOLET, 3, { dir: Math.PI / 2 + dir * .9, spread: .7 }); }
    light(x, y + .3, .7, VIOLET, .5 * k);
  }
  /** How far below the floor somebody is drawn, on the way in and out of it. */
  function dip(w, f, i, sub = 1) {
    if (!K) return 0; const a = ABILITIES.sneak;
    if (f.state === 'ability' && f.ab === 'sneak') { const t = f.t - 1 + sub; if (!f.path?.up) return t < a.sink ? (Math.max(0, t - 1) / (a.sink - 1)) ** 1.7 * 2.35 : 0; return (1 - out3((t - f.path.up + 1.2) / 4.5)) * 1.9; }
    if (f.state === 'ult' && f.r.ult === 'nightswarm') { const u = ULTS.nightswarm; if (f.t < u.melt + 1) return (Math.max(0, f.t - 1 + sub - 3) / (u.melt - 3)) ** 1.8 * 2.4; }
    const q = w.palms.find(q => q.by !== i && q.ph === 1); if (q) return down(q, sub); return 0;
  }
  const down = (q, sub) => { const A = ABILITIES.shadowhand; return (clamp((q.n - 1 + sub - A.hold) / A.sink)) ** 1.9 * DEPTH; };

  // ---------- the copy ----------
  function drawClones(w, dt, golems, sub) {
    K.shades.forEach((g, i) => {
      const c = w.clones[i]; if (!c) { g.root.visible = false; g.last = null; return; } const by = w.f[c.by], old = g.last === c ? g.was : [c.x, c.y], far = Math.abs(old[0] - c.x) > 1.2; g.last = c; const x = far ? c.x : mix(old[0], c.x, sub), y = far ? c.y : mix(old[1], c.y, sub); if (dt > 0 && sub >= 0 && g.step !== w.frame) { g.step = w.frame; g.was = [c.x, c.y]; }
      const f = Object.assign(standing(c.x, c.face), { y: c.y, vx: Math.abs(c.vx) > .004 ? c.vx : 0, vy: c.vy, walk: c.walk, r: by.r, t: 0 }); let pop = 0;
      if (c.act === 'attack' && c.n >= 0) { const m = COMBO[c.step]; f.state = 'attack'; f.t = c.n; f.move = { kind: 'punch', step: c.step, startup: m.startup, active: m.active, recovery: m.recovery }; }
      else if (c.act === 'sneak' && c.n >= 0) { const a = ABILITIES.sneak; f.state = 'ability'; f.ab = 'sneak'; f.t = c.up && c.n >= c.up ? 60 + c.n - c.up : c.n; f.path = { up: c.up && c.n >= c.up ? 60 : 0 }; f.gone = !!c.under; pop = c.under ? 0 : c.up ? (1 - out3((c.n - c.up + 1.2) / 4.5)) * 1.9 : (Math.max(0, c.n - 1) / (a.sink - 1)) ** 1.7 * 2.35; if (c.under) { const s = c.up ? clamp(1 - (c.up - c.n) / a.boil) : 0; slide(x, c.face, 1, s, dt, .75); } }
      else if (c.act && c.act !== 'attack' && c.n >= 0) { f.state = 'ability'; f.ab = c.act; f.t = c.n; }
      g.show(f, dt, x, y + (y >= 0 ? ground(x) * Math.max(0, 1 - y / 1.2) : 0) - pop, 1); g.root.position.z = -.38 * ease(c.t / 14); const k = ease(c.t / 15) * (1 - ease(c.out / 20)), blink = c.t > ABILITIES.clone.time - 80 ? .10 * (.5 + .5 * Math.sin(c.t * .5)) : 0; g.there(f.gone ? 0 : k * (.96 - blink), c.out ? -9 + 0 : y + ground(x) - .05 - pop, .55); g.root.updateMatrixWorld(true); if (dt <= 0 || f.gone) return;
      if (c.t < 16) cloak(g, .7 * (1 - c.t / 16), { heat: 1.2, glow: .3 }); const m = mem[2 + i]; if (c.act === 'attack' && c.n >= 0 && c.n < 16) { swipe(m, g, 'fistR', .085, { heat: 1.0, glow: .25 }); swipe(m, g, 'fistL', .085, { heat: 1.0, glow: .25 }); } if (Math.random() < .5) { const j = ['ftR', 'ftL'][Math.random() * 2 | 0]; g.world(j, C); pour(C.x - .05, C.y + .06, C.x + .05, C.y + .10, .09, { heat: .75, vx: -c.vx * 20, vy: .5, ...deep(C.z), k: .3 }); }
      light(x, y + 1.2, .6, VIOLET, .30 * k);
    });
  }

  // ---------- the hand ----------
  function drawPalms(w, dt, golems, sub) {
    const A = ABILITIES.shadowhand; let hn = 0; for (const h of K.hands) h.g.visible = false;
    for (const q of w.palms) {
      const n = q.n - 1 + sub, t = q.t - 1 + sub, foe = w.f[1 - q.by], y = ground(q.x); let k = 1, lit = 0, hot = 0, up = -DEPTH, shut = 0, wild = .5, size = 1.22;
      if (q.ph === 0) { k = ease(t / 24); lit = q.t > A.up - A.lock ? .8 + .5 * Math.sin(t * .9) : .2; const s = clamp((t - (A.up - 15)) / 9), r = clamp((t - (A.up - 3)) / 3.4); up = mix(mix(-DEPTH, -3.06, ease(s)), .02, out3(r)); wild = 1.2; if (dt > 0) { if (many(.5 + s, dt)) pour(q.x + rnd(-.7, .7), y + .05, q.x + rnd(-.7, .7), y + .10 + .3 * s, .09, { heat: 1.1 * k, front: .7, rows: .3, swirl: 3, vy: .8 + 2 * s, k: .5 }); for (let i = 0; i < 2; i++) { const a = t * .13 + i * 3.14, x = Math.cos(a) * 1.05 * k; pour(q.x + Math.cos(a - .25) * 1.05 * k, y + .07, q.x + x, y + .07, .08, { heat: 1.1 * k, back: Math.sin(a) < 0 ? 1 : 0, front: Math.sin(a) > 0 ? 1 : 0, rows: .1, vx: -Math.sin(a) * 4, vy: .3, k: .5 }); } } }
      else if (q.ph === 1) {
        const d = down(q, sub); shut = ease(n / 6); up = .02 - d; wild = .12; hot = d > 0 ? .55 : 0; lit = .8; const u = n - A.hold - A.sink; if (u > 0) { const b = Math.min(...A.squeeze.map(s => Math.abs(n - s - 2))); hot = .35 + 1.1 * Math.max(0, 1 - b / 7); lit = 1; }
        if (n > A.out - 4) { up = mix(-DEPTH, .1, out3((n - A.out + 4) / 5)); shut = 1 - ease((n - A.out + 3) / 4); }
        if (dt > 0) { if (d <= 0) for (let i = 0; i < 2; i++) pour(q.x + rnd(-.6, .6), y + rnd(.05, .7), q.x + rnd(-.5, .5), y + rnd(.05, .5), .09, { heat: .8, back: 1, front: .1, vy: -2.5, k: .4 }); else for (let i = 0; i < 3; i++) { const a = rnd(0, TAU); pour(q.x + Math.cos(a) * 1.0, y + .08, q.x + Math.cos(a + .4) * .8, y + .12 + hot * .25, .09, { heat: 1.2, back: .8, front: .6, rows: .25, vx: -Math.cos(a) * 3, vy: u > 0 ? hot * 2.4 : -3, swirl: 5, glow: hot * .5, k: .6 }); } if (u > 0) { light(q.x, y + .3, .6, VIOLET, 1.4 * hot); shine(q.x, 2.6, VIOLET, .5 * hot); } }
      } else if (q.dry) k = 1 - ease(n / 18);
      else if (q.threw) { k = 1 - ease((n - 22) / 18); up = mix(.1, .35, out3(n / 5)) - ease((n - 12) / 20) * (DEPTH + .4); shut = 0; wild = .5; lit = 1; hot = Math.max(0, 1 - n / 10); } else { k = 1 - ease((n - 20) / 18); shut = ease(n / 7); up = .05 - ease((n - 11) / 20) * (DEPTH + .1); wild = .2; }
      pool(q.x, 1.42 * (1 + .10 * hot), .92 * (1 + .12 * hot), k, lit, hot * .8); if (up <= -DEPTH + .02 || q.dry) continue;
      const pair = q.twin ? 2 : 1; for (let s = 0; s < pair; s++) { const h = K.hands[hn++]; if (!h) break; const side = pair > 1 ? s ? 1 : -1 : q.by ? 1 : -1; h.g.visible = true; h.g.position.set(q.x + (pair > 1 ? side * .34 : 0), y + up - (s ? .25 : 0), pair > 1 && s ? .55 : -.50); h.g.scale.set(size * -side, size, size); h.g.rotation.set(-.06, (pair > 1 && s ? Math.PI : 0) + side * -.20, side * (pair > 1 ? .10 : .05)); h.pose(shut + (q.ph === 1 && n < A.hold ? .10 * Math.sin(n * 1.1) * shut : 0), wild, t / 60 + s, 1); h.mat.uniforms.uK.value = 1; h.mat.uniforms.uCut.value.set(y - .02, .5 * clamp(k)); }
      if (dt > 0 && q.ph !== 1) { const a = rnd(-.45, .45); pour(q.x + a, y + .1, q.x + a * 1.2, y + Math.max(.3, 1.0 + up) * rnd(.3, .7), .10, { heat: .9, back: 1, front: .15, vy: .5, k: .3 }); }
      light(q.x, y + 1.2, 1.2, VIOLET, .7 * k);
    }
  }

  // ---------- the wisp and the curse ----------
  const spot = (k, s, out) => { if (k % 4 === 0) return out.set((hash(k + s) - .5) * .2, (hash(k + s + 3) - .5) * .5, 0); const h = hash(k * 1.7 + s), a = k * 2.55 + s * 1.9 + h * .8, r = 1.15 + .55 * h; return out.set(Math.cos(a) * r, .15 + (hash(k * 2.3 + s + 5) - .42) * 1.7, Math.sin(a) * r * .95); }, P0 = V(), P1 = V(), P2 = V(), P3 = V(), SEG = ABILITIES.wisp.every / 4;
  /** Where it is around its victim at step n: from place to place in quick darts, and every fourth time straight through the body. */
  function orbit(n, s, out) { const x = Math.max(0, n / SEG), k = Math.floor(x), f = x - k, u = mix(f, ease(f), .72), u2 = u * u, u3 = u2 * u; spot(Math.max(0, k - 1), s, P0); spot(k, s, P1); spot(k + 1, s, P2); spot(k + 2, s, P3); return out.set(0, 0, 0).addScaledVector(P0, (-u3 + 2 * u2 - u) / 2).addScaledVector(P1, (3 * u3 - 5 * u2 + 2) / 2).addScaledVector(P2, (-3 * u3 + 4 * u2 + u) / 2).addScaledVector(P3, (u3 - u2) / 2); }
  function drawWisps(w, dt, golems, sub) {
    for (const q of w.wisps) if (!K.souls.some(s => s.of === q)) { const s = K.souls.find(s => !s.of && s.left <= 0) || K.souls.find(s => !s.of) || K.souls[0]; s.of = q; s.rib.clear(); s.at.set(q.x, q.y, 0); s.n = 0; s.from = null; }
    K.souls.forEach((s, i) => {
      const q = s.of && w.wisps.includes(s.of) ? s.of : null; if (!q) s.of = null; const uV = s.m.material.uniforms.uV.value; let k = 0;
      if (q) {
        const foe = w.f[1 - q.by], g = golems[1 - q.by], n = q.n - 1 + sub, id = q.by * 3.1 + (q.mate ? 7.7 : 0), turns = Math.max(1, Math.min(5, Math.round(dt * 60 * 3))); if (g) g.world('chest', H); else H.set(foe.x, foe.y + 1.25, 0); if (foe.gone) H.set(foe.x, .4, 0); k = q.ph === 2 ? 1 - ease(n / 18) : Math.min(1, q.t / 8); C.copy(s.at);
        for (let j = 1; j <= turns && dt > 0; j++) { const u = j / turns; if (q.ph === 1) { orbit(Math.max(0, n - (1 - u) * dt * 60) + (q.mate ? 22 : 0), id, A).add(H); if (n < 9) { s.from ??= s.at.clone(); A.lerpVectors(s.from, A, ease(n / 9)); } } else if (q.ph === 0) A.set(mix(C.x, q.x, u), mix(C.y, q.y, u), mix(C.z, Math.sin(q.t * .17 + id) * .75 * Math.min(1, Math.abs(foe.x - q.x) / 2), u)); else { A.copy(C).addScaledVector(s.v, dt / turns * .35 * j * (1 - n / 24)); A.y += .012 * j; } if (j === turns) s.v.subVectors(A, s.at).divideScalar(Math.max(dt / turns, .002)); const l = A.distanceTo(s.at); if (l > .004) { pour(s.at.x, s.at.y, A.x, A.y, .058 + .03 * Math.min(1, l * 3), { heat: 1.15 * k, ...deep(A.z), back: A.z < .2 ? 1 : 0, front: A.z > -.2 ? .8 : 0, glow: .30, vx: s.v.x * .22, vy: s.v.y * .22, k: .4, rag: .3 }); s.rib.push(A); } s.at.copy(A); }
        T.copy(s.v); const l = Math.hypot(T.x, T.y); if (l > .3 && dt > 0) { const e = 1 - Math.exp(-18 * dt); uV.x += (-T.x / l * .9 - uV.x) * e; uV.y += (-T.y / l * .9 + .15 - uV.y) * e; const m = Math.hypot(uV.x, uV.y) || 1; uV.x /= m; uV.y /= m; } light(s.at.x, s.at.y, s.at.z + .4, VIOLET, .9 * k); if (dt > 0 && Math.random() < dt * 26) burst(s.at.x, s.at.y, 1, Math.random() < .3 ? PALE : VIOLET, 2.4, { spread: 6.3 }); s.left = .3;
      } else { s.left = (s.left || 0) - dt; if (dt > 0 && s.rib.pts.length) { s.rib.pts.pop(); s.rib.pts.pop(); } if (s.left < 0) s.rib.clear(); }
      s.m.visible = k > .02; s.m.position.copy(s.at); s.m.scale.setScalar(Math.max(.01, .46 * (.6 + .4 * k))); uV.z = k; s.rib.draw(eye, q ? k : clamp((s.left || 0) / .3), 1);
    });
    w.f.forEach((f, i) => { const m = K.marks[i], a = ABILITIES.wisp, g = golems[i], on = f.curse > 0 && !f.gone && f.state !== 'ko'; m.k = clamp((m.k || 0) + (on ? 5 : -7) * dt); m.visible = m.k > .02; if (!m.visible) { m.full = 0; return; } if (on) { m.left = f.curse / a.time; m.beat = Math.max(0, (m.beat || 0) - dt * 4); const full = f.debt / a.most; if (full > (m.full || 0) + .01) m.beat = 1; m.full = (m.full || 0) + (full - (m.full || 0)) * (1 - Math.exp(-12 * dt)); if (g) { g.world('head', A); m.position.set(A.x, A.y + .88 + .04 * Math.sin(clock * 3), .3); } }
      m.scale.setScalar(.34 * (.6 + .4 * ease(m.k)) * (1 + .22 * (m.beat || 0) + (m.left < .15 ? .10 * Math.sin(clock * 26) : 0))); m.material.uniforms.uQ.value.set(m.left || 0, m.full || 0, ease(m.k), m.beat || 0); if (on && g && dt > 0 && Math.random() < .55) { const [a, b, r] = LIMBS[Math.random() * LIMBS.length | 0]; limb(g, a, b, r * .8, { heat: .85, vy: .9, glow: .12 + .3 * m.full, k: .2 }); } });
  }

  // ---------- the night ----------
  const night = { k: 0, veil: 0, sky: 0, flash: 0, next: 0, x: 0, y: 1, hang: false };
  function drawNight(w, dt, golems, camera, sub) {
    const u = ULTS.nightswarm, q = w.night, veil = K.veil, U = veil.material.uniforms, foe = q && w.f[1 - q.by], me = q && w.f[q.by]; night.flash *= Math.exp(-(night.flash > .5 ? 7 : 4.5) * dt); api.cine = false; api.view = null;
    if (!q) { night.sky = Math.max(0, night.sky - dt * 2.2); night.hang = false; night.veil = 0; lightning.force = night.sky; veil.visible = false; night.on = false; return; }
    const t = q.t - 1 + sub, n = q.n < 0 ? -1 : q.n - 1 + sub, end = n >= u.finish || q.out > 0, fade = q.out > 0 ? 1 - ease(q.out / u.fade) : 1; if (!night.on) { night.on = true; night.ex = me.x; night.ey = me.y; night.veil = 0; night.go = 0; } night.go = t > u.melt - 5 ? night.go + dt * 60 : 0;
    // the dark comes, and lightning tears it open
    let black = 1; if (n >= u.flash[0]) { const f1 = n - u.flash[0], f2 = n - u.flash[1]; black = f2 >= 0 ? mix(.42, 0, ease(f2 / 26)) : f1 < 4 ? .16 : mix(.16, .93, ease((f1 - 4) / 9)); if (f2 >= 0 && f2 < 4) black = .08; } if (end || q.out) black = q.n < u.flash[1] && q.out ? fade : 0; night.veil = black; const came = night.go / (u.dark - u.melt + 5) * 4.4; night.sky = Math.min(fade, night.go / 16) * (end ? 1 - ease((n - u.finish - 6) / 40) * .55 : 1); lightning.force = night.sky;
    if (q.n >= 0) { const g = golems[1 - q.by]; if (g) g.world('chest', H); else H.set(foe.x, foe.y + 1.2, 0); night.x += (H.x - night.x) * (1 - Math.exp(-10 * dt)); night.y += (H.y - night.y) * (1 - Math.exp(-10 * dt)); } else { night.x = foe.x; night.y = foe.y + 1.2; }
    veil.visible = black > .004 && came > 0; if (veil.visible) { A.set(night.x, night.y, 0).project(camera); B.set(night.ex, night.ey + .6, 0).project(camera); U.uA.value.set(came, Math.min(1, black), q.n >= 0 && !q.out ? .24 * ease(q.n / 30) : .10, camera.aspect); U.uB.value.set(A.x, A.y, B.x, B.y); }
    if (t > u.melt && !q.out && n < u.finish + 34) { const s = camera.aspect < 1; api.cine = true; if (q.n >= 0) { const e = ease(n / 70), d = n - u.dive, a = n - u.finish; const z = d < 0 ? mix(9.6, 8.6, e) : a < 0 ? mix(8.6, 8.2, ease(d / 40)) + (d > 0 ? .5 * Math.sin(d * .02) : 0) : mix(8.2, 9.8, ease(a / 12)); const both = ease(a / 5); api.view = { x: clamp(mix(night.x, (me.x + foe.x) / 2, both), -5.2, 5.2) + (d > 0 && a < 0 ? .35 * Math.sin(d * .045) : 0), z: (z + both * .5 * Math.max(0, Math.abs(me.x - foe.x) - 2)) * (s ? 1.35 : 1), ty: d < 0 ? 1.75 : mix(mix(1.75, 1.45 + foe.y * .6, ease(d / 40)), 1.2 + (me.y + foe.y) / 2, both), rise: .35 }; } }
    if (q.n >= 0) {
      if (!night.hang) { night.hang = true; K.bats.hang({ x: clamp(foe.x, -5.2, 5.2), y: 1.75, z: camera.aspect < 1 ? 11.8 : 8.9, tan: Math.tan(camera.fov * Math.PI / 360), aspect: camera.aspect }); }
      if (n > u.flash[1] + 8 && !end) { night.next -= dt; if (night.next < 0) { night.next = rnd(.28, .75); night.flash = Math.max(night.flash, rnd(.35, .8) * (lightning.calm ? .4 : 1)); lightning.kick = Math.max(lightning.kick, night.flash * .6); } } const storm = n >= u.flash[1] ? .34 : n >= u.flash[0] ? .10 : 0; if (n < u.finish + 48) K.bats.night(n, { x: night.x, y: foe.y }, Math.min(1.25, storm + night.flash), dt);
      const d = clamp((n - u.dive) / 30) * (end ? Math.max(0, 1 - (n - u.finish) / 14) : 1); if (d > 0 && dt > 0) { for (let i = 0; i < 3; i++) { const a = clock * 7 + i * 2.09, y = .3 + ((clock * .8 + i / 3) % 1) * 2.7, r = (.7 + .4 * y) * 1.15; pour(night.x + Math.cos(a - .5) * r, y - .06, night.x + Math.cos(a) * r, y, .13, { heat: .95 * d, back: Math.sin(a) < 0 ? 1 : 0, front: Math.sin(a) > 0 ? .75 : 0, vx: -Math.sin(a) * 9, vy: 1.2, k: .5, glow: .10 }); } if (Math.random() < dt * 8) rubble(night.x, .1, 1, 4, { wide: 1.8, size: .5 }); if (Math.random() < dt * 10) dust(night.x, 1, 1.8, 1, .7); }
      light(night.x, night.y + .4, 2.2, '#c9c4ff', n < u.flash[0] ? .55 * ease(n / 40) : 1.0 + 2.2 * night.flash);
    }
  }

  /** One picture. golems: the two on screen. */
  function draw(w, dt, golems, camera) {
    if (!K) { if (w.f.some(f => f.id === 'shadow')) ready(); else return; } clock += dt; now += dt * 60; step = dt; eye.copy(camera.position); const sub = api.sub; pn = en = 0; for (const m of K.pools) m.visible = false; for (const m of K.eyes) m.visible = false; const a = ABILITIES.sneak;
    w.f.forEach((f, i) => {
      if (f.id !== 'shadow') return; const g = golems[i], m = mem[i]; if (!g) return;
      if (f.state === 'ability' && f.ab === 'sneak') {
        const p = f.path; if (!p) { const k = f.t / a.sink; pool(f.x, 1.0 * ease(k), .52 * ease(k), f.y < .1 ? 1 : 0, .6); if (dt > 0) { cloak(g, .5 + .5 * k, { vy: -3 * k, heat: 1.2 }); } }
        else if (!p.up || f.t < p.up) { if (p.fall) { const vx = (p.to - p.x) / p.fall, vy = -p.y / p.fall; for (let n = 0; n < 2 && dt > 0; n++) pour(f.x - vx * 2.2, f.y + .8 - vy * 2.2, f.x, f.y + .7, .24, { heat: 1.5, front: .7, vx: vx * 30, vy: vy * 30, k: .7, glow: .25 }); look(f.x, f.y + .75, .5, .34, 1); light(f.x, f.y + .8, .6, VIOLET, .8); } else slide(g.at0 === undefined ? f.x : mix(g.at0, f.x, sub), f.face, 1, p.up ? clamp(1 - (p.up - f.t) / a.boil) : 0, dt); }
        else { const k = f.t - p.up; pool(f.x, 1.25, .62, 1 - ease((k - 8) / 14), .8, Math.max(0, 1 - k / 8)); if (k < 10 && dt > 0) { cloak(g, 1 - k / 10, { vy: 6, glow: .3 }); for (const j of ['fistR', 'fistL']) swipe(m, g, j, .11, { heat: 1.4, glow: .5 }); } }
      }
      if (dt <= 0 || f.gone || f.state === 'ko') return;
      if (f.state === 'attack') { const up = f.move?.step === 3; if (f.t < 17) for (const j of ['fistR', 'fistL']) swipe(m, g, j, up ? .12 : .09, { heat: 1.15, glow: .30 }); }
      else if (f.state === 'dash') cloak(g, .55, { vx: -f.vx * 14, heat: .95 });
      else if (f.state === 'ability' && f.ab !== 'sneak') { const k = Math.min(1, f.t / 10) * (1 - ease((f.t - 18) / 10)); if (k > 0) { for (const s of ['R', 'L']) limb(g, 'fa' + s, 'fist' + s, .09 + .07 * k, { heat: 1.2 * k, glow: .35 * k, vy: 1.4 }); g.world('fistR', A); g.world('fistL', B); light((A.x + B.x) / 2, (A.y + B.y) / 2, .9, VIOLET, .9 * k); } }
      else if (f.state === 'ult') { const u = ULTS.nightswarm; if (f.t < u.melt + 2) { const k = f.t / u.melt; cloak(g, .6 + .6 * k, { vy: 2 - 5 * k, heat: 1.4, glow: .2 }); pool(f.x, 2.4 * ease(k), 1.2 * ease(k), 1, .8); } else if (w.night && w.night.n >= u.finish && w.night.n < u.finish + 16) { for (const j of ['fistR', 'fistL']) swipe(m, g, j, .14, { heat: 1.5, glow: .8 }); cloak(g, .5, { heat: 1 }); } }
      else { const run = Math.min(1, Math.abs(f.vx) * 14); if (Math.random() < .22 + run * .5) { const j = run > .3 ? ['ftR', 'ftL'][Math.random() * 2 | 0] : ['fistR', 'fistL', 'shR', 'shL', 'ftR', 'ftL'][Math.random() * 6 | 0]; g.world(j, C); pour(C.x - .04, C.y, C.x + .04, C.y + .05, .075, { heat: .70, ...deep(C.z), vx: -f.vx * 16, vy: .7, k: .25 }); } }
      if (w.night && w.night.by === i) g.nightN = w.night.n >= ULTS.nightswarm.finish ? w.night.n - ULTS.nightswarm.finish + sub : -1; else g.nightN = -1;
    });
    if (w.night) { const g = golems[w.night.by]; if (g) g.nightN = w.night.n >= ULTS.nightswarm.finish ? w.night.n - ULTS.nightswarm.finish + sub : -1; } golems.forEach((g, i) => { if (g) g.at0 = w.f[i].x; });
    drawClones(w, dt, golems, sub); drawPalms(w, dt, golems, sub); drawWisps(w, dt, golems, sub); drawNight(w, dt, golems, camera, sub); drawBursts(dt);
    for (const q of K.slashes) { q.t += dt * 60 / 15; q.m.visible = q.t < 1; q.m.material.uniforms.uT.value = Math.min(1, q.t); } K.bats.done(dt); body.step(dt, w.f.map(f => ({ x: f.x, y: f.y + 1, k: f.gone ? 0 : .55 })));
  }

  const api = {
    draw, dip, ready, fan, roll, pull, slash, sub: 1, camera: null, cine: false, view: null, get flash() { return night.flash; }, get dark() { return night.sky; },
    /** Shards of black glass with violet edges fly off. */
    chips(x, y, n, v = 5, o = {}) { burst(x, y, n, VIOLET, v, o); burst(x, y, Math.ceil(n / 3), PALE, v * 1.2, o); },
    bolt(k = 1) { night.flash = Math.max(night.flash, k); lightning.kick = Math.max(lightning.kick, k * (lightning.calm ? .4 : 1)); },
    bats(x, y, n, v, s) { ready(); K.bats.loose(x, y, small ? Math.ceil(n * .7) : n, v, s); },
    /** The curse bursts. k: 0 to 1, how much was in it. */
    curse(x, y, k) { ready(); fan(x, y, 1.25 + 1.0 * k, { glow: 1.1, rows: .3, heat: 1.6 }); flash(x, y, PALE, 26 + 26 * k); flash(x, y, VIOLET, 20 + 14 * k); ring(x, y, PALE, 1.6 + k, .22); ring(x, y, VIOLET, 2.6 + 1.4 * k, .42); this.chips(x, y, 22 + 26 * k, 9 + 4 * k); this.bats(x, y, 8 + 12 * k, 8, .85); slash(x, y, 1.6 + .5 * k, .5); },
    reset() { night.sky = night.flash = night.veil = 0; night.on = night.hang = false; lightning.force = 0; api.cine = false; api.view = null; if (!K) return; K.bats.reset(); body.reset(); K.veil.visible = false; for (const q of [...K.pools, ...K.eyes, ...K.marks]) q.visible = false; for (const q of K.marks) { q.k = q.full = 0; } for (const g of K.shades) { g.root.visible = false; g.last = null; } for (const h of K.hands) h.g.visible = false; for (const s of K.souls) { s.of = null; s.m.visible = false; s.rib.clear(); s.left = 0; } for (const s of K.slashes) { s.t = 9; s.m.visible = false; } for (const L of [booms, waves, pulls]) for (const q of L) q.t = 99; for (const m of mem) m.x = {}; },
    set flat(v) { flatV = v; if (body) body.flat = v; }, set thrift(v) { thriftV = v; if (body) body.thrift = v; },
  };
  return api;
}
