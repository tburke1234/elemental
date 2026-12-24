// The Blizzard: snow and ice over the whole map, snow in the air, and snow on the lens that makes it hard to see. The rules are in sim.js.
import * as THREE from 'three';
import { RULES, STAGE, ULTS } from './data.js';
import { noise, soft } from './flow.js';
import { iceMat, thorn } from './ice.js';
import { SHARED } from './golem.js';
import { clearU } from './maps.js';
import { floorAt, ground } from './stage.js';

const E = RULES.edge, F = STAGE.front, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, back = u => { u = clamp(u, 0, 1); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; }, dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function makeSnow(scene, small) {
  const uK = { value: 0 }, uAir = { value: 0 }, uDense = { value: 1 }, tex = { uN: { value: noise() }, uM: { value: soft() }, uTime: SHARED.uTime };
  const put = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; };

  // ---------- the floor: snow that spreads out and hangs over the front edge, and bare blue ice in between ----------
  // how far back there is floor: some maps go on behind the fight
  const far = floorAt(0, -3.4) ? 7 : STAGE.back, NX = 60, NZ = 22, rows = Array.from({ length: NZ }, (_, j) => -far + (F + far) * j / (NZ - 1)), cover = new THREE.BufferGeometry(); let bent = null;
  { const P = [], I = []; const lip = [[F + .16, .02], [F + .26, -.03], [F + .315, -.12], [F + .33, -.66]]; rows.concat(lip.map(q => q[0])).forEach((z, j) => { for (let i = 0; i < NX; i++) P.push((i / (NX - 1) * 2 - 1) * (E + .03 + Math.max(0, -z - STAGE.back) * .3), j < NZ ? 0 : lip[j - NZ][1], z); }); for (let j = 0; j < NZ + 3; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; I.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); } cover.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cover.setIndex(I); }
  const white = put(cover, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...tex, uK, uFar: { value: new THREE.Vector2(far, floorAt(0, -3.4) ? 3.4 : .02) } },
    vertexShader: 'varying vec3 vW;varying vec3 vE;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW,vE;uniform sampler2D uN,uM;uniform float uTime,uK;uniform vec2 uFar;
float high(vec2 q){return texture2D(uM,q*.13).x*.62+texture2D(uN,q*.21).y*.38;}
void main(){vec2 q=vW.xz;float lip=0.;if(vW.y<-.004&&vW.z>${(F + .15).toFixed(2)}){lip=-vW.y;q.y+=lip;float drop=(.16+.44*texture2D(uM,vec2(q.x*.21,.3)).x*texture2D(uN,vec2(q.x*.5,.7)).z)*uK;if(lip>drop)discard;}
float h=high(q),d=uK*1.5-h*1.05-.12,on=smoothstep(0.,.16,d);if(on<.01)discard;
vec2 e=vec2(.09,0.);vec3 n=normalize(vec3(high(q-e.xy)-high(q+e.xy),.17,high(q-e.yx)-high(q+e.yx)));float lit=clamp(dot(n,normalize(vec3(-.5,.62,.45))),0.,1.);
vec4 a=texture2D(uN,q*.33),b=texture2D(uN,q*.9+.4);vec3 v=normalize(vE);
vec3 snow=mix(vec3(.30,.46,.72),vec3(.86,.93,.99),smoothstep(.25,.95,lit*.95+(a.z-.5)*.35));snow+=pow(max(0.,b.w*b.x*1.9-.55),3.)*2.2*step(.5,fract(b.y*7.+uTime*.35));
float crack=max(pow(max(0.,1.-abs(a.x-.5)*7.),5.),pow(max(0.,1.-abs(b.y-.5)*6.),7.)*.6),f=pow(1.-clamp(v.y,0.,1.),2.);
vec3 ice=mix(vec3(.03,.17,.40),vec3(.16,.48,.76),clamp(a.w*.9+f*.5,0.,1.));ice=mix(ice,vec3(.80,.96,1.05),crack*.75);ice+=vec3(.55,.75,.9)*pow(max(0.,1.-abs(q.x*.16+q.y*.5+(a.y-.5)*.5-.1)*1.6),6.)*.55*f;
float bare=smoothstep(.60,.68,texture2D(uM,q*.085+.37).z+(a.x-.5)*.12)*(1.-step(.001,lip));vec3 C=mix(snow,ice,bare);C=mix(C,vec3(.72,.92,1.05),(1.-smoothstep(.0,.05,abs(d-.06)))*.6);if(lip>0.)C=mix(vec3(.80,.89,.98),vec3(.34,.52,.80),smoothstep(0.,.4,lip));
float side=smoothstep(uFar.x,uFar.x-uFar.y,-vW.z);gl_FragColor=vec4(C,on*mix(.97,.90,bare)*side);${OUT}}` }), -3);
  const shade = put(cover, new THREE.ShadowMaterial({ color: '#17396b', opacity: .42, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false }), -2); shade.receiveShadow = true;
  /** Lets the snow lie in the crater, if there is one. */
  function bend() { const p = cover.attributes.position; for (let i = 0; i < NX * NZ; i++) p.setY(i, ground(p.getX(i), p.getZ(i)) + .012); p.needsUpdate = true; }

  // ---------- crystals along the back, and icicles that hang from the front edge ----------
  const R = dice(19), O = new THREE.Object3D(), C = new THREE.Color(), solid = iceMat({ clear: .10 }), many = (g, n) => { const m = new THREE.InstancedMesh(g, solid, n); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; for (let i = 0; i < n; i++) m.setColorAt(i, C.setRGB(0, 0, 0)); scene.add(m); return m; };
  const rock = Array.from({ length: 34 }, (_, i) => { const big = i % 3 === 0, x = -E + .25 + (i + R() * .7) / 34 * (2 * E - .5); return { x, z: -STAGE.back + .12 + R() * .5, h: (big ? 1.1 + R() * 1.1 : .3 + R() * .5) * (Math.abs(x) > 4 ? 1.25 : .85), r: big ? .20 + R() * .1 : .10 + R() * .06, tilt: (R() - .5) * .8, lean: -.1 - R() * .3, turn: R() * 6, late: R() * 40 }; }), hang = Array.from({ length: 40 }, (_, i) => ({ x: -E + .1 + (i + R() * .8) / 40 * (2 * E - .2), h: .25 + R() ** 2 * 1.1, late: 20 + R() * 60, turn: R() * 6 }));
  const rocks = many(thorn(29), 34), drips = many(thorn(33), 40); let grown = -1;
  function grow(t) {                                // t: 0 to 100, like the steps since the storm broke out
    if (Math.abs(t - grown) < .2) return; grown = t; const on = t > 0; rocks.visible = drips.visible = on; if (!on) return;
    rock.forEach((q, i) => { const k = back((t - q.late) / 34); O.position.set(q.x, -.05, q.z); O.rotation.set(q.lean, q.turn, q.tilt, 'ZXY'); O.scale.set(q.r / .25, q.h, q.r / .25).multiplyScalar(t > q.late ? Math.max(.001, k) : .001); O.updateMatrix(); rocks.setMatrixAt(i, O.matrix); }); rocks.instanceMatrix.needsUpdate = true;
    hang.forEach((q, i) => { const k = t > q.late ? Math.max(.001, ease((t - q.late) / 38)) : .001; O.position.set(q.x, -.07, F + .27); O.rotation.set(Math.PI, q.turn, 0, 'XYZ'); O.scale.set((.16 + .10 * q.h) * k * 2, q.h * k, (.16 + .10 * q.h) * k * 1.4); O.updateMatrix(); drips.setMatrixAt(i, O.matrix); }); drips.instanceMatrix.needsUpdate = true;
  }

  // ---------- snow in the air: the graphics chip moves every flake by itself ----------
  const N = small ? 420 : 1100, flakes = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1), S = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) S[i] = R(); flakes.index = q.index; flakes.setAttribute('position', q.attributes.position); flakes.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); }
  const clock = { value: 0 }, fall = put(flakes, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAir, clock },
    vertexShader: `attribute vec4 aS;uniform float uAir,clock;varying vec2 v;varying float vA;void main(){v=position.xy*2.;vec3 box=vec3(26.,9.5,11.),vel=vec3(9.+7.*aS.w,-2.4-2.2*aS.x,1.2*(aS.y-.5));vec3 p=fract(aS.xyz+vel*clock/box)*box-vec3(13.,.6,6.8);p.y+=.35*sin(clock*2.3+aS.w*40.+p.x*.7);
vec2 d=normalize((viewMatrix*vec4(vel,0.)).xy+vec2(1e-3,0.));float s=mix(.022,.065,aS.w*aS.w);vec4 e=viewMatrix*vec4(p,1.);e.xy+=(d*position.x*3.6+vec2(-d.y,d.x)*position.y)*s*2.;vA=uAir*(.55+.45*aS.y)*step(aS.z*.999,uAir+.05);gl_Position=projectionMatrix*e;}`,
    fragmentShader: `varying vec2 v;varying float vA;void main(){float d=1.-length(v);if(d<=0.)discard;gl_FragColor=vec4(.90,.96,1.,smoothstep(0.,.6,d)*vA);${OUT}}` }), 7);
  // a curtain of driving snow between the fight and the background: the whole map disappears behind it
  const veil = put(new THREE.PlaneGeometry(46, 15).translate(0, 6.9, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...tex, uAir, uDense },
    vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uN,uM;uniform float uTime,uAir,uDense;void main(){float t=uTime;vec2 q=vec2(v.x*.040-t*.17,v.y*.085+t*.045+v.x*.012);float a=texture2D(uM,q).x,b=texture2D(uN,q*vec2(1.6,2.6)-vec2(t*.13,0.)).y,c=texture2D(uN,q*vec2(3.,7.)-vec2(t*.4,.2)).z;
float d=smoothstep(.15,.95,a*.65+b*.45)+smoothstep(.58,.9,c)*.28;gl_FragColor=vec4(mix(vec3(.24,.43,.74),vec3(.72,.87,1.),clamp(d*.85,0.,1.)),(1.-pow(1.-clamp(.34+d*.52,0.,.93),uDense))*uAir*smoothstep(-.1,1.5,v.y));${OUT}}` }), 1.5); veil.position.z = -STAGE.back - .35;

  // ---------- on the lens: gusts of white, big flakes that fly past, and frost that creeps in from the sides ----------
  const uSee = { value: 0 }, uAsp = { value: 1.6 }, lens = put(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...tex, uSee, uAsp, uDense, clock }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D uN,uM;uniform float uTime,uSee,uAsp,uDense,clock;
float rnd(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float flakes(vec2 p,float s,vec2 go,float many,float soft){p=p*s-go*clock;p.x*=.62;vec2 c=floor(p),f=fract(p)-.5;float h=rnd(c);if(h>many)return 0.;h/=many;vec2 o=(vec2(fract(h*17.3),fract(h*43.7))-.5)*.52;float r=.07+.17*fract(h*71.1);return 1.-smoothstep(r*soft,r,length(f-o));}
void main(){vec2 p=vec2(v.x*uAsp,v.y);float t=uTime;
vec2 w=vec2(p.x*.16-t*.42,p.y*.30+t*.10+p.x*.05);float a=texture2D(uM,w).x,b=texture2D(uM,w*2.1+vec2(-t*.35,.3)).y,g=texture2D(uM,vec2(t*.055,.77)).z;
float gust=smoothstep(.38,.85,g),fog=smoothstep(.30,.95,a*.62+b*.42)*(.42+.50*gust)+.10+.10*gust;
float near=flakes(p,2.1,vec2(5.2,-2.0),.34,.25)*.60,mid=flakes(p+3.,4.6,vec2(8.5,-3.4),.42,.35)*.85,tiny=flakes(p+7.,9.,vec2(13.,-5.),.45,.4)*.8;
float rim=max(abs(v.x),abs(v.y)*.98),grow=texture2D(uM,v*.33+.1).x*.30+texture2D(uN,v*.55).y*.24,d=rim+grow-1.36+uSee*.40;vec4 n=texture2D(uN,v*vec2(uAsp,1.)*.42),m=texture2D(uN,v*vec2(uAsp,1.)*1.15+.3);
float needle=pow(max(0.,1.-abs(n.x-.5)*5.),6.)+pow(max(0.,1.-abs(m.y-.5)*5.),7.)*.8,frost=smoothstep(0.,.42,d)*(.62+.45*needle)+smoothstep(0.,.05,d)*(1.-smoothstep(.05,.16,d))*.35;
vec3 C=mix(vec3(.38,.58,.86),vec3(.78,.91,1.),clamp(a*.8+gust*.3,0.,1.));float al=clamp(fog*uSee,0.,.90),fl=max(near,max(mid,tiny))*min(1.,uSee*1.4);
C=mix(C,vec3(.92,.97,1.),fl);al=max(al,fl);float fr=clamp(frost,0.,.96)*min(1.,uSee*1.6);C=mix(C,mix(vec3(.42,.64,.88),vec3(.90,.97,1.02),clamp(needle+.35*m.z,0.,1.)),fr);al=1.-pow(max(0.,1.-max(al,fr)),uDense);if(al<.004)discard;gl_FragColor=vec4(C,al);${OUT}}` }), 1000);

  let cold = 0, air = 0, see = 0, t0 = 0;
  const api = {
    /** How much of the storm is in the eyes of whoever sits at this screen: 1 for the one it was sent to, little for the one who called it. */
    eyes: 1, get air() { return air; },
    /** Without the glow the picture is mixed after it was brightened, and white covers much less then. */
    set flat(on) { uDense.value = on ? 1.9 : 1; },
    draw(w, dt, aspect = 1.6) {
      const U = ULTS.blizzard, s = w.storm, on = !!s && s.t < U.time, go = (v, to, up, down) => v + (to - v) * Math.min(1, dt * (to > v ? up : down));
      cold = on ? Math.min(1, cold + dt / 1.5) : Math.max(0, cold - dt / 1.3); air = go(air, on ? 1 : 0, 2.2, 1.8); see = go(see, on ? api.eyes : 0, 1.7, 2.2); if (!on && air < .01) air = 0; if (!on && see < .01) see = 0; clock.value += dt * (.35 + .65 * air); if (clock.value > 900) clock.value = 0; if (on) t0 = Math.min(100, t0 + dt * 60); else t0 = Math.max(0, t0 - dt * 110);
      white.visible = shade.visible = cold > 0; uK.value = ease(cold); shade.material.opacity = .42 * ease(cold * 1.6 - .5); if (cold > 0 && bent !== w.crater) { bent = w.crater; bend(); } else if (cold > 0 && w.crater && w.crater.t < 10) bend();
      grow(t0); fall.visible = veil.visible = air > 0; uAir.value = air; clearU.value = 1 - .88 * air; lens.visible = see > 0; uSee.value = see; uAsp.value = aspect;
    },
    reset() { cold = air = see = t0 = 0; clearU.value = 1; grow(0); bent = undefined; for (const m of [white, shade, fall, veil, lens]) m.visible = false; },
  }; bend(); return api;
}
