// The Mirror Dimension on the screen. The game is painted as always, then this copies the finished picture and does things to it:
// first a crack runs over it, then it falls apart like glass, and behind it there is a room whose walls are mirrors, so the world goes on and on in every direction. The room can be tipped over and flipped, and at the end it shatters too.
// It also keeps the last picture for mirror.js, so that every mirror in the game reflects what is really there. Rules in mirror-rules.js, numbers in data.js.
import * as THREE from 'three';
import { ULTS } from './data.js';

const TAU = 6.28319, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
/** The room: half as wide, half as high, and where its middle is. */
export const ROOM = { w: 3.7, h: 2.9, y: 2.9, far: 10.823 };
const HUE = 'vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}\nfloat hs(vec2 p){p=fract(p*vec2(.3183,.3671)+.11);p*=17.;return fract(p.x*p.y*(p.x+p.y)*3.7);}\n';

/** A pane of glass that broke at one point: rings and rays, and every piece knows its middle, a few numbers of its own, and how far each corner is from the edges. */
function broken() {
  let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 15, rad = [.0, .13, .30, .55, .88, 1.32, 1.95, 2.9, 4.2, 6.2], P = [], C = [], K = [], E = [], rows = rad.map((r, j) => Array.from({ length: N }, (_, i) => { const a = (i + (R() - .5) * .62 + (j % 2) * .22) / N * TAU, k = j ? r * (.84 + .32 * R()) : 0; return [Math.cos(a) * k, Math.sin(a) * k]; }));
  const far = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-4; return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l; }, BIG = 9;
  /** q: the corners in order. A piece with four corners is two triangles, and the line between them is not an edge. */
  const piece = q => { const c = [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length], k = [R(), R(), R(), R()], tri = (a, b, d, ab, bd, da) => { const h = [far(a, b, d), far(b, d, a), far(d, a, b)]; [a, b, d].forEach((p, i) => { P.push(p[0], p[1], 0); C.push(...c); K.push(...k); E.push(bd ? i === 0 ? h[0] : 0 : BIG, da ? i === 1 ? h[1] : 0 : BIG, ab ? i === 2 ? h[2] : 0 : BIG); }); }; if (q.length === 3) tri(...q, 1, 1, 1); else { tri(q[0], q[1], q[2], 1, 1, 0); tri(q[0], q[2], q[3], 0, 1, 1); } };
  for (let j = rows.length - 2; j >= 0; j--) for (let i = 0; i < N; i++) { const a = rows[j][i], b = rows[j][(i + 1) % N], c = rows[j + 1][(i + 1) % N], d = rows[j + 1][i]; if (!j) piece([a, d, c]); else if (R() < .42) { piece([a, d, c]); piece([a, c, b]); } else if (R() < .3) { piece([a, d, b]); piece([d, c, b]); } else piece([a, d, c, b]); }
  const g = new THREE.BufferGeometry(); for (const [n, d, k] of [['position', P, 3], ['aC', C, 2], ['aK', K, 4], ['aE', E, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); return g;
}

export function makePrism(renderer) {
  const res = new THREE.Vector2(4, 4), make = () => { const t = new THREE.FramebufferTexture(res.x, res.y); t.minFilter = t.magFilter = THREE.LinearFilter; return t; }, uRes = { value: res }, uSnap = { value: null }, uT = { value: 0 };
  let snap = null, still = null, had = false;         // had: there is a picture in it
  const now = new THREE.Vector2(), fit = () => { renderer.getDrawingBufferSize(now); if (snap && now.equals(res)) return false; res.copy(now); snap?.dispose(); still?.dispose(); snap = make(); still = make(); uSnap.value = snap; had = false; return true; }, copy = t => { renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(t); };
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), over = (g, m) => { const s = new THREE.Scene(), o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); s.matrixWorldAutoUpdate = false; return s; }, pass = s => { const a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(s, flat); renderer.autoClear = a; };

  // ---------- the room of mirrors ----------
  const CR = 7, uI = { value: new THREE.Matrix2() }, uCr = { value: Array.from({ length: CR }, () => new THREE.Vector4(0, 0, -1, 0)) }, R = { uSnap, uRes, uT, uCr, uM: uI, uV: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2() }, uSpin: { value: 0 }, uTwist: { value: 0 }, uCrush: { value: 0 }, uWhite: { value: 0 } };
  const room = over(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: R, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D uSnap;uniform vec2 uV,uShift;uniform mat2 uM;uniform float uT,uSpin,uTwist,uCrush,uWhite;uniform vec4 uCr[${CR}];
${HUE}const vec2 RM=vec2(${ROOM.w.toFixed(2)},${ROOM.h.toFixed(2)});
// where a point of the screen is in the room. q: 1 at the walls. Further out the mirrors get smaller and smaller, like in a corridor
vec2 at(vec2 s,float tw,out vec2 raw){float c=cos(tw),n=sin(tw);vec2 p=uM*(mat2(c,-n,n,c)*(s*uV)),q=p/RM;raw=q;float m=max(abs(q.x),abs(q.y)),e=max(0.,m-1.);q*=1.+e*(.42+.30*e)+uCrush*(1.6*m*m+.5);return q+uShift;}
vec2 fold(vec2 q,out vec2 t){vec2 a=q+1.;t=floor(a*.5);a=mod(a,4.);a=mix(a,4.-a,step(2.,a));return a-1.;}
void main(){
  vec2 raw,t;vec2 q=at(v,0.,raw),l=fold(q,t);vec2 aw=abs(q-uShift);float d=floor((max(aw.x,aw.y)+1.)*.5),out1=min(d,1.);
  // the mirrors are cut like a gem: every piece looks a little to the side
  vec2 g=l*vec2(1.45,1.0)*(1.6+.5*d)+t*3.1;vec2 k=vec2(g.x+g.y*.577,g.y*1.155),i=floor(k),f=fract(k);float up=step(f.x,1.-f.y);vec2 id=i*2.+up;float h1=hs(id+t*7.),h2=hs(id*1.7+t*3.+9.),ed=min(min(f.x,f.y),abs(1.-f.x-f.y))*.6;vec2 look=(vec2(h1,h2)-.5)*(.050*out1+.075*uSpin*smoothstep(.15,1.,length(raw))+.10*uCrush);
  // cracks in the walls, where they were smashed into them
  vec2 pr=l*RM;float cr=0.,near=0.;for(int j=0;j<${CR};j++){vec4 c=uCr[j];if(c.z<0.)continue;vec2 e=pr-c.xy;float r=length(e)+1e-4,rr=c.z;if(r>rr*1.25)continue;float a=atan(e.y,e.x+1e-5)/6.2832+.5,n=11.,ka=a*n+.35*sin(r*3.+c.w*9.),ia=mod(floor(ka+.5),n),fa=abs(fract(ka+.5)-.5)/n*6.2832*r,len=rr*(.45+.8*hs(vec2(ia,c.w*31.)));float ray=smoothstep(.030*(1.-r/len)+.004,.0,fa)*step(r,len);float rk=r*2.6/(.6+.4*rr)+.5*hs(vec2(ia,c.w*13.+floor(ka+.5))),arc=smoothstep(.09,.0,abs(fract(rk)-.5)*.8)*step(hs(vec2(floor(ka+.5),floor(rk)+c.w*5.)),.55)*step(r,rr*.72);cr=max(cr,max(ray*.85,arc*.28));look+=(vec2(hs(vec2(floor(ka),3.+c.w)),hs(vec2(floor(ka),8.+c.w)))-.5)*.055*smoothstep(rr,rr*.2,r);near=max(near,smoothstep(rr,0.,r));}
  vec3 col=vec3(0.);float w=.006*out1+.045*uSpin+.03*uCrush;
  // while it turns, the colours come apart
  for(int j=0;j<3;j++){float u=float(j)-1.;vec2 r2,t2;vec2 q2=at(v*(1.+u*w*.45),u*w+uTwist,r2),l2=fold(q2,t2);vec3 c=texture2D(uSnap,clamp((l2+look)*.5+.5,.002,.998)).rgb;col+=c*(j==0?vec3(1.,.12,.0):j==1?vec3(0.,.76,.12):vec3(0.,.12,.88));}
  float lum=dot(col,vec3(.3,.6,.1));vec3 tint=.5+.5*hue(.78+.11*t.x+.17*t.y+.05*sin(uT*.6)+h1*.10);
  col=mix(col,mix(col,vec3(lum),.35)*mix(vec3(1.),tint*1.35,.75),out1*.8)*mix(1.,pow(.80,d)*.96,out1);col=mix(col,col*vec3(.98,.93,1.06)+vec3(.018,.004,.030),.8);
  col=mix(col,pow(max(col,vec3(0.)),vec3(.78)),.75*(1.-out1)+.25);
  col+=out1*(h2>.80?.16:.03)*hue(h1+uT*.05)*(.5+.5*sin(uT*1.4+h1*40.))*.5+out1*smoothstep(.022,.0,ed)*vec3(.55,.42,.62)*.45;
  // the seams: a bright cut edge with a rainbow in it
  vec2 e2=(1.-abs(l))*RM;float s1=min(e2.x,e2.y),line=smoothstep(.045,.012,s1),bev=smoothstep(.20,.03,s1);vec3 rb=hue((pr.x+pr.y)*.22+uT*.10+d*.2);col=mix(col,col*.55+rb*.30+vec3(.22,.18,.26),bev*.62);col+=line*(vec3(.95,.88,1.)*(.55+.45*sin(uT*2.+pr.x*1.3-pr.y*1.7))+rb*.25)*mix(1.,.6,out1);
  col+=cr*vec3(.92,.86,1.)*mix(.95,.5,out1)+near*rb*.10;
  col+=uSpin*.10*vec3(.8,.6,1.);col=mix(col,vec3(1.,.97,1.),uWhite);gl_FragColor=vec4(col,1.);}` }));

  // ---------- the pieces of the picture ----------
  const F = { uTex: { value: null }, uO: { value: new THREE.Vector2() }, uA: { value: 1.7 }, uK: { value: 0 }, uF: { value: 0 }, uAll: { value: 0 }, uT, uPop: { value: 0 } }, glass = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false, uniforms: F,
    vertexShader: `attribute vec2 aC;attribute vec4 aK;attribute vec3 aE;uniform vec2 uO;uniform float uA,uK,uF,uPop;varying vec2 vU;varying vec3 vE;varying vec4 vK;varying float vOn,vS,vT;
void main(){float d=length(aC),on=smoothstep(0.,.5,uK-d),t=max(0.,uF-d*.10-aK.x*.16);vec2 p0=uO+position.xy;vU=p0/vec2(uA,1.)*.5+.5;vE=aE;vK=aK;vOn=on;vT=t;
vec3 a=(aK.yzw-.5)*(on*vec3(.16,.16,.05)*(1.+uPop)+t*vec3(7.,8.,3.5)),c=cos(a),s=sin(a);vec3 l=vec3(position.xy-aC,0.);l.yz=mat2(c.x,s.x,-s.x,c.x)*l.yz;l.xz=mat2(c.y,s.y,-s.y,c.y)*l.xz;l.xy=mat2(c.z,s.z,-s.z,c.z)*l.xy;l*=1.-.012*on;
vS=normalize(vec3(s.y,s.x,c.x*c.y)).x;vec2 n=aC/max(d,.05);vec3 m=vec3(uO+aC+n*(on*.010*(1.+2.*uPop)+t*(.45+1.1*aK.z)/(1.+d*.6))-vec2(0.,1.)*(2.3*t*t*(.7+.6*aK.w)-.25*t),on*(aK.y-.5)*.05+t*(.25+1.5*aK.w)*.9);vec3 p=m+l;float k=1./max(.12,1.-.42*p.z);gl_Position=vec4(p.x*k/uA,p.y*k,0.,1.);}`,
    fragmentShader: `uniform sampler2D uTex;uniform float uAll,uT,uPop;varying vec2 vU;varying vec3 vE;varying vec4 vK;varying float vOn,vS,vT;${HUE}
void main(){if(vOn<.01&&uAll<.5)discard;float e=min(vE.x,min(vE.y,vE.z));vec2 u=vU+(vK.xy-.5)*.030*vOn;vec3 c=texture2D(uTex,clamp(u,.001,.999)).rgb;vec3 rb=hue(vK.x*1.3+vU.x*.8+vU.y*.5);
float w=fwidth(e)+.0035,line=(1.-smoothstep(w*.5,w*1.7,e))*vOn,bev=(1.-smoothstep(.006,.045,e))*vOn;c*=1.+(vK.z-.5)*.30*vOn;c=mix(c,c*.62+rb*.20+.10,bev*.6);c+=line*(vec3(.92,.88,1.)*.85+rb*.2);
float gl=pow(clamp(1.-abs(vS*1.3-.35),0.,1.),9.);c+=(gl*.55+.05*min(1.,vT*3.))*mix(vec3(1.),rb,.35)*step(.001,vT);if(!gl_FrontFacing)c=mix(c,vec3(.55,.48,.62)+rb*.12,.55);c+=uPop*vec3(.5,.45,.6)*vOn*.5;
float a=1.-smoothstep(.75,1.1,vT);gl_FragColor=vec4(c,a);}` }), shards = over(broken(), glass);

  // ---------- what goes on right now ----------
  // How the room stands on the screen: turned by ang, and mirrored (mir -1) or not. slide: a flip slides the whole world up into its own mirror image, 0 to 2.
  const state = { ang: 0, mir: 1, from: 0, to: 0, k: 1, slide: 0, flip: false }, goal = (g, mir) => -g * mir * Math.PI / 2, near = a => Math.atan2(Math.sin(a), Math.cos(a)), eye = new THREE.Vector3(), turnWas = new THREE.Quaternion(), crackAt = new THREE.Vector2();
  let seen = null, ph = '', fall = 0, falling = false, turn = 0, zoom = 0, spin = 0, white = 0, pop = 0, hits = 0, crackK = 0, jolt = 0, swap = false, keep = false, on = false, inside = false;
  const api = {
    uSnap, uRes, want: false, get inside() { return inside; }, get busy() { return on; },
    /** How far somebody has to be turned in the room to stay upright on the screen. mir: -1 while left and right are swapped. */
    get upright() { return -Math.atan2(state.mir * Math.sin(state.ang), Math.cos(state.ang)) + Math.PI * state.slide / 2; }, get mir() { return state.mir; }, get turning() { return state.k < 1; },
    ready: () => had,
    tick(w, dt, sub, camera) {
      const q = w.dim, u = ULTS.mirrordimension, s = dt * 60; uT.value = (uT.value + dt) % 1000; if (falling && (fall += dt) > 1.5) falling = false; white *= Math.exp(-7 * dt); pop *= Math.exp(-6 * dt); jolt *= Math.exp(-9 * dt);
      if (!q) { seen = null; on = falling; inside = false; ph = ''; return; }
      if (seen !== q) { seen = q; ph = 'calm'; falling = keep = swap = false; turn = hits = zoom = spin = crackK = 0; Object.assign(state, { ang: 0, mir: 1, k: 1, slide: 0, flip: false }); for (const c of uCr.value) c.z = -1; }
      const f = w.f[q.by];
      if (q.n < 0) {                                 // the crack: it jumps on three times, and the last time it is everywhere
        if (f.state !== 'ult') { on = falling; ph = 'gone'; return; } const e = f.t - 1 + sub - u.crack; if (e > 0 && ph === 'calm') { ph = 'crack'; eye.set(f.x + f.face * .75, f.y + 1.55, .3).project(camera); crackAt.set(clamp(eye.x, -.8, .8), clamp(eye.y, -.8, .8)); pop = 1; }
        crackK = e < 7 ? .75 * ease(e / 7) : e < 16 ? .75 + .06 * (e - 7) / 9 : e < 22 ? .81 + 1.0 * ease((e - 16) / 6) : e < 29 ? 1.81 : 1.81 + 5.6 * ease((e - 29) / 8); if (e > 16 && e < 18 || e > 29 && e < 31) pop = .8; on = ph === 'crack' || falling; inside = false; return;
      }
      if (q.ph < 3) {
        if (ph !== 'room') { ph = 'room'; swap = falling = true; fall = 0; white = .5; pop = 1; } inside = on = true; const n = q.n - 1 + sub, m = q.m - 1 + sub, a = camera.aspect;
        if (q.turn !== turn) { turn = q.turn; if (state.k < 1) { state.ang = state.flip ? Math.PI - state.ang : state.to; if (state.flip) state.mir = -state.mir; state.slide = 0; } state.k = 0; state.flip = q.k === 2; state.from = state.ang; state.to = state.from + near(goal(q.g, q.mir) - state.from); }
        if (state.k < 1) {
          const e = state.k = Math.min(1, state.k + s / (state.flip ? 23 : 25)), x = e - 1; if (state.flip) state.slide = 2 * ease(e * .55 + .45 * ease(e)); else state.ang = state.from + (state.to - state.from) * (1 + 2.5 * x * x * x + 1.5 * x * x);       // it tips a little too far, and comes back
          if (e >= 1) { state.slide = 0; state.mir = q.mir; state.ang = goal(q.g, q.mir); }
        }
        spin += ((state.k < 1 ? Math.max(0, Math.sin(Math.PI * Math.min(1, state.k * 1.15))) : 0) - spin) * (1 - Math.exp(-16 * dt));
        // as close as it can be, so that the room just fits on the screen, whichever way it stands
        const side = Math.abs(Math.sin(state.ang)), W = mix(ROOM.w, ROOM.h, side), H = mix(ROOM.h, ROOM.w, side), want = Math.max((H + .32) / .81, (W + .30) / a) * (1 + .16 * spin) * (1 + .35 * ease(1 - n / 40)) * (1 - .05 * jolt), c = Math.cos(state.ang), d = Math.sin(state.ang), mr = state.mir; zoom = zoom ? zoom + (want - zoom) * (1 - Math.exp(-9 * dt)) : want;
        R.uV.value.set(zoom * a, zoom); uI.value.set(mr * c, mr * d, -d, c); R.uShift.value.set(Math.round(mr * d) * state.slide, Math.round(c) * state.slide); R.uTwist.value = .05 * jolt * Math.sin(uT.value * 60) + .012 * Math.sin(uT.value * .9); R.uSpin.value = spin; { const k = q.ph === 2 ? ease(m / u.clench) : 0; R.uCrush.value = .9 * k * k; if (q.ph === 2 && m > u.clench - 9) white = Math.max(white, .5 * ((m - u.clench + 9) / 9) ** 2); }
        if (q.hits !== hits) { const k = uCr.value[(q.hits - 1) % CR], [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][q.g]; hits = q.hits; k.set(dx ? dx * ROOM.w : clamp(q.x, -ROOM.w, ROOM.w), dy ? dy * ROOM.h : clamp(q.y - ROOM.y, -ROOM.h, ROOM.h), .3, (q.hits * .618) % 1); jolt = 1; pop = .5; white = Math.max(white, .16); } for (const k of uCr.value) if (k.z > 0) k.z += (1.5 - k.z) * (1 - Math.exp(-16 * dt)); keep = n > 95; return;
      }
      if (ph === 'room') { ph = 'end'; inside = false; if (keep) { falling = true; fall = 0; pop = 1; crackAt.set(0, .05); } keep = swap = false; } inside = false; on = falling;
    },
    /** One finished picture. paint: how the game paints itself. */
    paint(paint, camera) {
      if (!on && !api.want) { had = false; return paint(); } const fresh = fit();
      if (fresh && (!swap || inside)) falling = false;
      if (inside) {
        if (swap) { swap = false; if (!had) falling = false; [snap, still] = [still, snap]; uSnap.value = snap; }
        // exactly the room, whatever shape the screen has
        const { aspect, fov, view } = camera; eye.copy(camera.position); turnWas.copy(camera.quaternion); camera.view = null; camera.aspect = ROOM.w / ROOM.h; camera.fov = 2 * Math.atan(ROOM.h / ROOM.far) * 180 / Math.PI; camera.position.set(0, ROOM.y, ROOM.far); camera.quaternion.identity(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); paint(); copy(snap); had = true;
        Object.assign(camera, { aspect, fov, view }); camera.position.copy(eye); camera.quaternion.copy(turnWas); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); R.uWhite.value = Math.min(.9, white); pass(room); if (keep) copy(still);
      } else { paint(); copy(snap); had = true; }
      if (falling) { F.uTex.value = still; F.uAll.value = 1; F.uF.value = fall; F.uK.value = 9; } else if (ph === 'crack') { F.uTex.value = snap; F.uAll.value = F.uF.value = 0; F.uK.value = crackK; } else return;
      F.uA.value = camera.aspect; F.uPop.value = pop; F.uO.value.set(crackAt.x * camera.aspect, crackAt.y); pass(shards);
    },
    /** Builds the shaders before the fight, so that nothing stalls when the world breaks. */
    warm() { fit(); try { pass(room); pass(shards); } catch { /* it will build them later */ } },
    reset() { seen = null; ph = ''; on = falling = inside = keep = swap = had = false; white = 0; api.want = false; },
  };
  return api;
}
