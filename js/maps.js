// The arenas. Scenery and its light come from Blender (tools/blender); weather, crowd and moving lights are added here.
import * as THREE from 'three';
import { cut, roughOf, Stage } from './stage.js';

export const opts = { small: false };              // small: a phone or tablet
/** Arena shapes are stored compressed. */
async function inflate(text) { const raw = atob(text), a = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }

const { sin, cos } = Math;
let seed = 5; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sky = (stops, extra) => canvasTex(1024, 512, (g, w, h) => {
  const G = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => G.addColorStop(p, c)); g.fillStyle = G; g.fillRect(0, 0, w, h); extra?.(g, w, h);
});
const clouds = (n, color, y0, y1) => (g, w, h) => { for (let i = 0; i < n; i++) { const x = rnd(0, w), y = rnd(y0, y1) * h, s = rnd(20, 60); for (let k = 0; k < 16; k++) { const X = x + rnd(-2, 2) * s, Y = y + rnd(-.3, .25) * s, r = rnd(.3, .8) * s, G = g.createRadialGradient(X, Y, 0, X, Y, r); G.addColorStop(0, color); G.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = G; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } } };

const clockU = { value: 0 }, hypeU = { value: 0 };
/** How far one sees: 1 on a clear day, close to 0 for the lamps and light beams behind a blizzard. */
export const clearU = { value: 1 };
/** How dark the sky is: 0 by day, 1 under the thunder god. */
export const nightU = { value: 0 };
const inst = (base, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k], attrs[k].length / n)); g.instanceCount = n; g.userData.all = n; return g; };
const ink = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/** Falling bits: petals, leaves, snow, rain or embers. The graphics chip moves them, so they cost next to nothing. */
function drift(group, n, { color, size, fall, sway = .6, map, area = [22, 9, 14], z = -3, rain }) {
  const P = new Float32Array(n * 4), S = new Float32Array(n * 2), C = new Float32Array(n * 3), cols = [].concat(color);
  for (let i = 0; i < n; i++) { P.set([rnd(-area[0], area[0]) / 2, rnd(0, area[1]), z + rnd(-area[2], area[2]) / 2, rnd(0, 6)], i * 4); S.set([rnd(.6, 1.4), rnd()], i * 2); C.set(ink(cols[i % cols.length]), i * 3); }
  const g = inst(rain ? new THREE.PlaneGeometry(.014, .5) : new THREE.PlaneGeometry(size, size), n, { iP: P, iS: S, iC: C });
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: !!rain, depthWrite: !rain, uniforms: { t: clockU, m: { value: map || null }, fall: { value: fall }, sway: { value: sway }, H: { value: area[1] } }, defines: { ...(rain ? { RAIN: 1 } : {}), ...(map ? { MAP: 1 } : {}) },
    vertexShader: 'attribute vec4 iP;attribute vec2 iS;attribute vec3 iC;uniform float t,fall,sway,H;varying vec2 v;varying vec3 c;void main(){v=uv;c=iC;vec3 q=position*iS.x;\n#ifndef RAIN\nfloat a=t*iS.x+iP.w,b=t*.7*iS.x+iP.w;q=vec3(q.x*cos(b)-q.y*sin(b),q.x*sin(b)+q.y*cos(b),0.);q=vec3(q.x,q.y*cos(a),q.y*sin(a));\n#endif\nvec3 p=vec3(iP.x+sin(t*.8+iP.w)*sway,mod(iP.y-t*fall*iS.x,H),iP.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p+q,1.);}',
    fragmentShader: 'uniform sampler2D m;varying vec2 v;varying vec3 c;void main(){\n#ifdef MAP\nif(texture2D(m,v).a<.4)discard;\n#endif\n#ifdef RAIN\ngl_FragColor=vec4(c,.34*v.y);\n#else\ngl_FragColor=vec4(c*(.75+.25*v.y),1.);\n#endif\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; group.add(mesh); return { busy: k => g.instanceCount = Math.round(n * k) };
}
/** Soft lights that twinkle. flash: rare bright pops, like cameras in a crowd. */
function lights(group, list, { flash } = {}) {
  const n = list.length, P = new Float32Array(n * 4), C = new Float32Array(n * 4); list.forEach(([x, y, z, s, c, k = 1], i) => { P.set([x, y, z, s], i * 4); C.set([...ink(c, k), rnd(0, 99)], i * 4); });
  const g = inst(new THREE.PlaneGeometry(1, 1), n, { iP: P, iC: C }), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: clockU, h: hypeU, see: clearU }, defines: flash ? { POP: 1 } : {},
    vertexShader: 'attribute vec4 iP,iC;uniform float t,h;varying vec2 v;varying vec3 c;void main(){v=uv*2.-1.;float k;\n#ifdef POP\nfloat f=fract(t*(.12+h*.35)+iC.w*.37);k=smoothstep(.0,.004,f)*(1.-smoothstep(.01,.03,f));\n#else\nk=.88+.12*sin(t*2.3+iC.w);\n#endif\nc=iC.rgb*k;gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(position.xy*iP.w*(k>.001?1.:0.),0.,0.));}', fragmentShader: 'varying vec2 v;varying vec3 c;uniform float see;void main(){float r=max(0.,1.-dot(v,v));gl_FragColor=vec4(c*r*r*r*see,1.);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; group.add(m); return m;
}
/** A slanted shaft of light. open: under the open sky, where its upper end can be seen, so it fades out. */
function shaft(group, x, z, w, h, color, k, tilt = 0, open = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: clockU, see: clearU, c: { value: new THREE.Color(color).multiplyScalar(k) }, p: { value: rnd(0, 9) } }, vertexShader: 'varying vec2 v;void main(){v=uv;vec3 q=position;q.x*=.45+.55*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}', defines: open ? { OPEN: 1 } : {}, fragmentShader: 'varying vec2 v;uniform float t,p,see;uniform vec3 c;void main(){float x=1.-abs(v.x*2.-1.),s=see;\n#ifdef OPEN\ns*=1.-smoothstep(.45,1.,v.y);\n#endif\ngl_FragColor=vec4(c*x*x*s*smoothstep(0.,.35,v.y)*(.8+.2*sin(t*.7+p)),1.);\n#include <colorspace_fragment>\n}' })); m.position.set(x, h / 2 - .2, z); m.rotation.z = tilt; m.renderOrder = 2; group.add(m); return m; }
/** Low mist that slides past. */
function mist(group, z, y, h, color, k) { const m = new THREE.Mesh(new THREE.PlaneGeometry(110, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: clockU, night: nightU, c: { value: new THREE.Color(color) }, k: { value: k } }, vertexShader: 'varying vec2 v;void main(){v=vec2((uv.x-.5)*2.5+.5,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float t,k,night;uniform vec3 c;float w(float x,float s){return sin(x*7.+t*.22*s)*.5+sin(x*17.-t*.31*s+2.)*.3+sin(x*37.+t*.2)*.2;}void main(){float n=.55+.45*w(v.x,1.)*w(v.x*.6+v.y*.4,-1.4);float a=smoothstep(0.,.25,v.y)*(1.-smoothstep(.25+.35*n,1.,v.y))*k*n;gl_FragColor=vec4(c*(1.-vec3(.84,.80,.66)*night),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.position.set(0, y + h / 2, z); m.renderOrder = 1; group.add(m); }

/** One spectator: legs, jacket, arms with hands, neck, head and hair. part: 0 top, 1 skin, 2 hair, 3 trousers, 4 what they hold. arm: which arm a point belongs to. */
function person(hair, held) {
  const out = { position: [], normal: [], aP: [], ix: [] }; const M = new THREE.Matrix4(), E = new THREE.Euler();
  const put = (g, part, arm, x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { g.applyMatrix4(M.makeRotationFromEuler(E.set(rx, 0, rz)).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z)); g.computeVertexNormals(); const at = out.position.length / 3; out.position.push(...g.attributes.position.array); out.normal.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) out.aP.push(part, arm); const I = g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()]; out.ix.push(...I.map(q => q + at)); };
  put(new THREE.LatheGeometry([[.14, 0], [.165, .05], [.15, .22], [.19, .4], [.215, .52], [.16, .6], [.07, .635], [.06, .7]].map(([x, y]) => new THREE.Vector2(x, y)), 10), 0, 0, 0, .78, 0, 0, 0, 1, 1, .62);
  for (const s of [1, -1]) { put(new THREE.CylinderGeometry(.075, .055, .8, 6, 1, true), 3, 0, s * .085, .4, 0); put(new THREE.CylinderGeometry(.052, .044, .3, 6, 1, true), 0, s, s * .235, 1.15, 0, 0, s * .12); put(new THREE.CylinderGeometry(.043, .032, .28, 6, 1, true), 0, s * 2, s * .255, .88, .03, -.15, s * .02); put(new THREE.IcosahedronGeometry(.045, 0), 1, s * 2, s * .258, .71, .05); }
  put(new THREE.SphereGeometry(.112, 10, 8), 1, 0, 0, 1.56, .008, 0, 0, .88, 1.12, 1); put(new THREE.ConeGeometry(.02, .05, 4), 1, 0, 0, 1.545, .122, 1.3);
  if (hair === 0) put(new THREE.SphereGeometry(.122, 10, 6, 0, 7, 0, 1.75), 2, 0, 0, 1.578, -.018, -.3, 0, .92, 1.1, 1); else if (hair === 1) { put(new THREE.SphereGeometry(.125, 10, 6, 0, 7, 0, 1.8), 2, 0, 0, 1.578, -.02, -.3, 0, .95, 1.1, 1); put(new THREE.CylinderGeometry(.11, .125, .26, 8, 1, true, 1.6, 3.1), 2, 0, 0, 1.45, -.02); } else { put(new THREE.SphereGeometry(.124, 10, 5, 0, 7, 0, 1.45), 4, 0, 0, 1.585, 0, -.12, 0, .93, 1, 1); put(new THREE.CylinderGeometry(.1, .1, .012, 8, 1, false, -1, 2), 4, 0, 0, 1.6, .085, .15); }
  if (held === 1) put(new THREE.BoxGeometry(.075, .14, .012), 4, 2, .258, .64, .07); if (held === 2) { put(new THREE.BoxGeometry(.62, .3, .012), 4, 4, 0, 1.98, .06); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(out.aP, 2)); g.setIndex(out.ix); return g;
}
function crowd(group, rows, colors, { z0 = -6.5, step = 1.05, rise = .55, width = 26, y0 = -.4, gap = .62, light = 1, key = '#fff0dc', back = '#6f8cff', fog = '#0a0c12' } = {}) {
  const per = Math.floor(width / gap), kinds = Array.from({ length: 6 }, () => []), skin = ['#8d5a3c', '#d19b76', '#e8bd9c', '#5b3a29', '#b57a56'], hairs = ['#17120f', '#3a2417', '#6b4526', '#b08a4e', '#8a8580', '#2a1a14'], sets = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const x = (i - per / 2) * gap + (r % 2) * .3 + rnd(-.12, .12); kinds[rnd() < .06 ? 5 : Math.floor(rnd(0, 5))].push([x, y0 + r * rise + rnd(-.05, .05), z0 - r * step + rnd(-.1, .1), r]); }
  kinds.forEach((list, k) => {
    for (let i = list.length - 1; i > 0; i--) { const q = Math.floor(rnd(0, i + 1)); [list[i], list[q]] = [list[q], list[i]]; }
    const n = list.length, A = new Float32Array(n * 4), S = new Float32Array(n * 4), T = new Float32Array(n * 3), K = new Float32Array(n * 3), H = new Float32Array(n * 3), O = new Float32Array(n * 3);
    list.forEach(([x, y, z, r], i) => { A.set([x, y, z, rnd(0, 6.28)], i * 4); S.set([rnd(.94, 1.08), rnd(), rnd(-.5, .5), r / rows], i * 4); T.set(ink(colors[Math.floor(rnd(0, colors.length))], rnd(.5, 1.05)), i * 3); K.set(ink(skin[Math.floor(rnd(0, 5))]), i * 3); H.set(ink(hairs[Math.floor(rnd(0, 6))]), i * 3); O.set(k === 5 ? ink(['#f4f0e4', '#ffd24a', '#ff5a42'][i % 3]) : k === 3 ? ink('#bfe4ff', 2.6) : ink(colors[(i * 3) % colors.length]), i * 3); });
    const g = inst(person([0, 1, 2, 0, 1, 0][k], [0, 0, 0, 1, 0, 2][k]), n, { iA: A, iS: S, iT: T, iK: K, iH: H, iO: O });
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: clockU, h: hypeU, L: { value: light }, kc: { value: new THREE.Color(key) }, bc: { value: new THREE.Color(back) }, fc: { value: new THREE.Color(fog) } },
      vertexShader: `attribute vec2 aP;attribute vec4 iA,iS;attribute vec3 iT,iK,iH,iO;uniform float t,h,L;uniform vec3 kc,bc,fc;varying vec3 c;
vec3 rx(vec3 p,vec3 o,float a){p-=o;float s=sin(a),k=cos(a);return vec3(p.x,p.y*k-p.z*s,p.y*s+p.z*k)+o;}vec3 rz(vec3 p,vec3 o,float a){p-=o;float s=sin(a),k=cos(a);return vec3(p.x*k-p.y*s,p.x*s+p.y*k,p.z)+o;}
void main(){vec3 p=position,n=normal;float ph=iA.w,sd=sign(aP.y),ex=clamp(h*1.5+step(.72,iS.y)*.55,0.,1.);
float wave=sin(t*(3.+h*5.)+ph),up=ex*(1.6+.9*step(.4,iS.y))+(.12+.1*wave);float aa=abs(aP.y);
if(aa>.5&&aa<3.){vec3 sh=vec3(sd*.22,1.29,0.),el=vec3(sd*.245,1.01,.02);if(aa>1.5){float f=.35+1.1*(1.-ex*.6)+.25*wave*ex;p=rx(p,el,-f);n=rx(n,vec3(0.),-f);}p=rx(p,sh,-up);n=rx(n,vec3(0.),-up);p=rz(p,sh,sd*(.1+.28*ex+.08*wave));}
float bob=max(0.,sin(t*(3.+h*5.)+ph))*(.02+h*.13);p.x+=sin(t*1.3+ph)*.02*p.y;float q=iS.z,s=sin(q),k=cos(q);p=vec3(p.x*k+p.z*s,p.y,p.z*k-p.x*s);n=vec3(n.x*k+n.z*s,n.y,n.z*k-n.x*s);
vec3 base=aP.x<.5?iT:aP.x<1.5?iK:aP.x<2.5?iH:aP.x<3.5?iT*.32:iO;n=normalize(n);
float d=max(0.,dot(n,normalize(vec3(.15,.75,.65)))),b=pow(max(0.,dot(n,normalize(vec3(-.4,.35,-.8)))),1.5);c=base*(kc*(d*.95+.16)+bc*.1)*L+bc*b*.32*L;c*=mix(1.,.5,smoothstep(1.2,.2,position.y));c=mix(c,fc,iS.w*.42);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p*iS.x+iA.xyz+vec3(0.,bob,0.),1.);}`, fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m); sets.push(g);
  });
  return { busy: k => sets.forEach(g => { g.instanceCount = Math.round(g.userData.all * (.45 + .55 * k)); }) };
}

const tex = new THREE.TextureLoader();
// how far each arena is moved back, so that nothing stands in the gap behind the stage
const BACK = { boxing: .6, club: 1.45 };
/** Loads one Blender arena: ground and props carry a baked picture, distant scenery and leaves carry baked colours. */
async function scenery(id, group, gain, shade, skip) {
  const rough = roughOf(id); group.position.z = -BACK[id];
  const pic = n => tex.loadAsync(`assets/maps/${id}_${n}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.small ? 3 : 8; return t; });
  const [m, ground, near] = await Promise.all([fetch(`assets/maps/${id}.json`).then(r => { if (!r.ok) throw Error('map ' + id); return r.json(); }), pic('ground'), pic('near')]);
  const buf = await inflate(m.z); let thin = null;
  for (const name in m.groups) {
    if (name === skip) continue;
    const b = m.groups[name], u16 = new Uint16Array(buf.buffer, b.at, b.n * 8), P = new Float32Array(b.n * 3), geo = new THREE.BufferGeometry();
    for (let i = 0; i < b.n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = b.lo[k] + u16[i * 8 + k] / 65535 * b.s;
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.buffer, b.ix, b.count), 1));
    const baked = name === 'ground' || name === 'near', mat = new THREE.MeshBasicMaterial({ side: name === 'ground' ? THREE.FrontSide : THREE.DoubleSide });
    if (baked) { geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(u16, 8), 2, 6, true)); mat.map = name === 'ground' ? ground : near; mat.color.setScalar(gain); }
    else { const c = new THREE.Color(), u8 = new Uint8Array(buf.buffer, b.at, b.n * 16), C = new Float32Array(b.n * 3); for (let i = 0; i < b.n; i++) { c.setRGB(u8[i * 16 + 8] / 255, u8[i * 16 + 9] / 255, u8[i * 16 + 10] / 255, THREE.SRGBColorSpace); C[i * 3] = c.r * gain; C[i * 3 + 1] = c.g * gain; C[i * 3 + 2] = c.b * gain; } geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); mat.vertexColors = true; }
    cut(mat, name === 'ground' ? 'floor' : 'far', name === 'ground' ? rough : 0);
    if (name === 'leaves') { const I = geo.index.array, q = I.length / 6; let z = 9; for (let i = q - 1; i > 0; i--) { z = z * 16807 % 2147483647; const j = z % (i + 1); for (let k = 0; k < 6; k++) { const t = I[i * 6 + k]; I[i * 6 + k] = I[j * 6 + k]; I[j * 6 + k] = t; } } thin = k => geo.setDrawRange(0, Math.round(q * (.3 + .7 * k)) * 6); }
    geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, mat); group.add(mesh);
    if (name === 'ground') mat.side = THREE.DoubleSide;
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), cut(new THREE.ShadowMaterial({ opacity: shade }), 'top', rough)); sh.rotation.x = -Math.PI / 2; sh.position.set(0, .006, -.5); sh.receiveShadow = true; group.add(sh); return thin;
}
// Little pictures for leaves, four in one. Shrine: blossom, leaves, grass. Temple: fir branch, maple leaves, the snow on the branch
const twigs = cold => { const t = canvasTex(512, 512, c => {
  const cell = (x, y, f) => { c.save(); c.beginPath(); c.rect(x, y, 256, 256); c.clip(); c.translate(x + 128, y + 128); f(); c.restore(); }, at = (n, R, f) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(-.3, .3), q = R * Math.sqrt((i + .5) / n); c.save(); c.translate(cos(a) * q, sin(a) * q); c.rotate(rnd(0, 6.28)); const k = rnd(.8, 1.15); c.scale(k, k); f(i); c.restore(); } }, grey = (a, b) => { const v = Math.round(rnd(a, b)); return `rgb(${v},${v},${v})`; };
  const branch = (w, soft) => { for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const y = 122 - i * 15.5, l = (1 - i / 17) * 100 + 14; c.strokeStyle = grey(soft ? 235 : 165, 255); c.lineCap = 'round'; c.lineWidth = w * (1 - i / 26); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * l * .55, y - l * .22, s * l * rnd(.88, 1.1), y - l * .62 - rnd(0, 10)); c.stroke(); if (!soft) for (let k = 1; k < 6; k++) { const q = k / 6, X = s * l * q, Y = y - l * .62 * q * q - l * .12 * q; c.lineWidth = 4; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + s * 15, Y + d * 14 - 9); c.stroke(); } } } c.lineWidth = 11; c.strokeStyle = grey(150, 160); if (!soft) { c.beginPath(); c.moveTo(0, 128); c.lineTo(0, -110); c.stroke(); } };
  if (cold) { cell(0, 0, () => branch(9)); cell(256, 256, () => branch(22, true)); const pts = [[0, -34], [5, -18], [16, -24], [13, -12], [31, -10], [22, 0], [28, 10], [12, 9], [8, 18], [2, 15], [0, 34]]; cell(0, 256, () => at(17, 94, () => { c.fillStyle = grey(190, 255); c.beginPath(); c.moveTo(0, -34); for (const [x, y] of pts) c.lineTo(x, y); for (const [x, y] of [...pts].reverse()) c.lineTo(-x, y); c.fill(); })); return; }
  cell(0, 0, () => at(15, 92, () => { const v = Math.round(rnd(222, 255)); for (let p = 0; p < 5; p++) { c.rotate(1.2566); c.fillStyle = `rgb(${v},${v - (p % 2) * 10},${v})`; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(17, -8, 17, -28, 4, -33); c.lineTo(0, -28); c.lineTo(-4, -33); c.bezierCurveTo(-17, -28, -17, -8, 0, 0); c.fill(); } c.fillStyle = '#e8a0b4'; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); }));
  cell(256, 0, () => at(24, 96, () => { c.fillStyle = grey(190, 255); c.beginPath(); c.moveTo(0, 26); c.quadraticCurveTo(17, 2, 0, -28); c.quadraticCurveTo(-17, 2, 0, 26); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 24); c.lineTo(0, -22); c.stroke(); }));
  cell(256, 256, () => { for (let i = 0; i < 24; i++) { const x = (i / 23 - .5) * 170 + rnd(-6, 6), h = rnd(110, 236), b = rnd(-46, 46) + x * .3; c.fillStyle = grey(180, 255); c.beginPath(); c.moveTo(x - 7, 128); c.quadraticCurveTo(x - 4, 128 - h * .6, x + b, 128 - h); c.quadraticCurveTo(x + 6, 128 - h * .5, x + 7, 128); c.fill(); } });
}); t.anisotropy = 1; return t; };
/** Small fires in bowls. */
function fires(group, list, w = .9, h = 1.15) { for (const [x, y, z] of list) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: clockU, p: { value: rnd(0, 40) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float t,p;float h(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*43758.5);}float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float q=t*2.2+p,x=(v.x-.5)*2.+(n(vec2(v.x*3.,v.y*2.6-q))-.5)*.9*v.y,y=v.y;float r=.62*sqrt(max(0.,1.-y))*smoothstep(-.12,.16,y);float a=smoothstep(r,r*.35,abs(x))*(1.-smoothstep(.45,1.,y+n(vec2(v.x*5.,y*4.-q*1.5))*.45-.2))*smoothstep(0.,.06,y);vec3 c=mix(vec3(1.,.20,.02),vec3(1.,.78,.30),smoothstep(.25,.95,a*(1.15-y)));gl_FragColor=vec4(c*a*1.35,1.);\n#include <colorspace_fragment>\n}` })); m.position.set(x, y + h / 2, z); m.renderOrder = 2; group.add(m); } }
/** Fine grain on cliffs, for when the camera is close to them. top: how far below the floor it starts. */
function grain(m, top) {
  const t = canvasTex(256, 256, (c, w, h) => { const d = c.createImageData(w, h), L = [8, 16, 32, 64].map(n => Float32Array.from({ length: n * n }, () => rnd())); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; L.forEach((g, i) => { const n = 8 << i, X = x / w * n, Y = y / h * n, a = Math.floor(X), b = Math.floor(Y), f = X - a, q = Y - b, at = (i, j) => g[(j % n) * n + i % n]; v += ((at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - q) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * q) * [.2, .24, .28, .28][i]; }); const k = Math.max(0, Math.min(255, (v - .5) * 420 + 128)), o = (y * w + x) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = k; d.data[o + 3] = 255; } c.putImageData(d, 0, 0); }, 1, 1, false); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  m.onBeforeCompile = s => { s.uniforms.uGrain = { value: t }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;').replace('#include <map_fragment>', `#include <map_fragment>\nif(vW.y<-${top.toFixed(2)}){float k=smoothstep(-${top.toFixed(2)},-${(top + .35).toFixed(2)},vW.y)*(1.-smoothstep(-5.,-9.,vW.y));float g=texture2D(uGrain,vec2(vW.x+vW.z,vW.y)*.42).r*.6+texture2D(uGrain,vec2(vW.x-vW.z*1.3,vW.y*.8)*1.1+.3).r*.4;diffuseColor.rgb*=1.+k*(g*2.-1.)*.62;}`); };
}
/** One place in one piece: the ground runs from the fight back to the horizon. Its light is baked into two pictures, and two more, rendered from the same model, stand behind it as the distance.
    back: [name, z, width, height, middle] of those two. */
async function place(id, group, gain, shade, back, leaf, rough) {
  const pic = n => tex.loadAsync(`assets/maps/${id}_${n}`).then(t => { if (opts.small && n.endsWith('webp')) { const c = document.createElement('canvas'); c.width = t.image.width / 2; c.height = t.image.height / 2; c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t = new THREE.CanvasTexture(c); } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.small ? 2 : 8; return t; });
  const [m, ground, near, ...far] = await Promise.all([fetch(`assets/maps/${id}.json`).then(r => { if (!r.ok) throw Error('map ' + id); return r.json(); }), pic('ground.jpg'), pic('near.jpg'), ...back.map(b => pic(b[0] + '.webp'))]), buf = await inflate(m.z); let thin = null;
  back.forEach(([, z, w, h, y], i) => { const geo = new THREE.PlaneGeometry(w, h + 40), u = geo.attributes.uv; u.setY(2, -40 / h); u.setY(3, -40 / h);      // the haze of the lowest row goes on downwards
    const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: far[i], fog: false, transparent: i > 0, depthWrite: !i })); q.material.color.setScalar(gain); q.position.set(0, y - 20, z); q.renderOrder = i ? -2 : 4; group.add(q); });
  for (const name in m.groups) {
    const b = m.groups[name], u16 = new Uint16Array(buf.buffer, b.at, b.n * 8), P = new Float32Array(b.n * 3), geo = new THREE.BufferGeometry(); for (let i = 0; i < b.n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = b.lo[k] + u16[i * 8 + k] / 65535 * b.s;
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.buffer, b.ix, b.count), 1)); geo.computeBoundingSphere(); let mat;
    if (name === 'shade') { geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.n * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); mat = cut(new THREE.ShadowMaterial({ opacity: shade }), 'land'); const q = new THREE.Mesh(geo, mat); q.position.y = .006; q.receiveShadow = true; group.add(q); continue; }
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(u16, 8), 2, 6, true)); const col = name !== 'ground' && name !== 'near';
    if (col) { const c = new THREE.Color(), u8 = new Uint8Array(buf.buffer, b.at, b.n * 16), C = new Float32Array(b.n * 3); for (let i = 0; i < b.n; i++) { c.setRGB(u8[i * 16 + 8] / 255, u8[i * 16 + 9] / 255, u8[i * 16 + 10] / 255, THREE.SRGBColorSpace); C.set([c.r * gain, c.g * gain, c.b * gain], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); mat = new THREE.MeshBasicMaterial({ vertexColors: true, map: leaf, alphaTest: .4, side: THREE.DoubleSide }); thin = k => geo.setDrawRange(0, Math.round(b.count / 6 * (.3 + .7 * k)) * 6); }
    else { mat = new THREE.MeshBasicMaterial({ map: name === 'ground' ? ground : near, side: name === 'near' ? THREE.DoubleSide : THREE.FrontSide }); mat.color.setScalar(gain); if (name === 'ground') { if (rough) grain(mat, rough); cut(mat, 'land'); } }
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = col ? 2 : name === 'near' ? 1 : 3; group.add(mesh);      // what hides most is drawn first, so that hidden dots cost nothing
  }
  return { thin };
}
/** Water that runs down in front of one of those pictures. The numbers say where it is in the model; it is drawn where the picture shows it. */
function falls(group, z, list) { const t = canvasTex(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,255,255,${rnd(.1, .5)})`; c.fillRect(rnd(4, w - 6), rnd(0, h), rnd(1, 3), rnd(20, 90)); } }), m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, opacity: .8 }); for (const [x, w, Z, y0, y1] of list) { const k = (13 - z) / (13 - Z), q = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 * k, (y1 - y0) * k), m); q.position.set(x * k, 2.5 + ((y0 + y1) / 2 - 2.5) * k, z + .1); q.renderOrder = -1; group.add(q); } return t; }
const petal = () => canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 60); g.bezierCurveTo(4, 40, 8, 8, 28, 6); g.lineTo(32, 14); g.lineTo(36, 6); g.bezierCurveTo(56, 8, 60, 40, 32, 60); g.fill(); });
const maple = () => canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.translate(32, 38); for (let k = -2; k <= 2; k++) { g.save(); g.rotate(k * .66); g.beginPath(); g.moveTo(-6, 4); g.lineTo(-7, -14); g.lineTo(0, -30 + Math.abs(k) * 5); g.lineTo(7, -14); g.lineTo(6, 4); g.fill(); g.restore(); } g.fillRect(-1.5, 0, 3, 24); });

const together = list => k => list.forEach(x => x && (x.busy ? x.busy(k) : x(k)));
const tick = extra => (t, dt, hype = 0) => { clockU.value = t; hypeU.value += (hype - hypeU.value) * Math.min(1, dt * 6); extra?.(t, dt, hype); };
const post = (g, x, z, color) => { const steel = new THREE.MeshBasicMaterial({ color: '#23262c' }), pad = new THREE.MeshBasicMaterial({ color }); const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 1.75, 12), steel); p.position.set(x, .87, z); g.add(p); for (const y of [.55, .95, 1.35]) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .2, 4, 10), pad); q.position.set(x, y, z + .06); g.add(q); } };
/** The arenas you can pick. Boxing and the fight club, the two with a crowd, are put away for now. */
export const ARENAS = ['shrine', 'roof', 'temple'];
export const MAPS = {
  boxing: { name: 'Boxing Arena', async build(g) {
    await scenery('boxing', g, 1.25, .55);
    const scr = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#0b1530'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#10275c' : '#b3242d'; c.beginPath(); c.moveTo(i * 46 - 60, h); c.lineTo(i * 46 - 20, h); c.lineTo(i * 46 + 60, 0); c.lineTo(i * 46 + 20, 0); c.fill(); } c.fillStyle = 'rgba(8,14,32,.78)'; c.fillRect(0, 60, w, 136); c.fillStyle = '#fff'; c.font = '900 118px "Saira Extra Condensed",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('BOULDER BRAWL', w / 2, 172, w - 60); for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y, w, 1.4); } });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: scr })); s.position.set(0, 6.1, -16.1); g.add(s); const scrMat = s.material;
    const people = crowd(g, 8, ['#9a3a42', '#34588f', '#7d828d', '#a8925f', '#33363f', '#47806a', '#cdc7bb', '#5d4680', '#22252c', '#6a5646'], { z0: -7.35, y0: -1.72, rise: .56, step: 1.08, width: 34, light: .62, key: '#ffe9cc', back: '#5f86ff' });
    post(g, -8.1, -4.7, '#c62a30'); post(g, 8.1, -4.7, '#2458c4');
    const truss = []; for (let i = -3; i <= 3; i++) { truss.push([i * 2.6, 6.35, -5.6, 1.5, '#ffe6bd', 1.4], [i * 2.6, 6.35, -5.6, .5, '#ffffff', 2]); shaft(g, i * 2.6 + i * .25, -5.2, 2.6, 7, '#ffe2b0', .11, -i * .05); } lights(g, truss);
    lights(g, Array.from({ length: 70 }, () => { const r = Math.floor(rnd(0, 8)); return [rnd(-14, 14), .1 + r * .56, -7 - r * 1.08, rnd(.22, .5), '#e8f2ff', 3]; }), { flash: true }); drift(g, 60, { color: '#8f8676', size: .012, fall: .03, sway: .5, area: [18, 6, 6], z: -2 });
    return { bg: '#05060a', fog: ['#0a0c12', 16, 46], sun: ['#fff1da', 3.4, [2, 10, 5]], hemi: ['#aab8d8', '#3a3032', .6], rim: ['#5b8cff', 3.4], env: .7, bloom: .32, busy: together([people]), lamps: [['#ffe9c8', 14, 0, 7, 3, 9, 3], ['#ffe9c8', 8, -7, 6, 4, 3, 3], ['#7fa4ff', 9, 7, 4, -6, 5, 3]], update: tick(t => { scrMat.color.setScalar(.9 + sin(t * 2) * .08); }) };
  } },
  shrine: { name: 'Cherry Blossom Shrine', async build(g) {
    const { thin } = await place('shrine', g, 1.3, .55, [['far', -88, 182.8, 91.4, 13.56], ['mid', -44, 104, 52, 6]], twigs(), .05), wt = falls(g, -44, [[-42.6, .8, -47, -16, 7.4], [-39.6, .45, -47.4, -16, 4.7], [49.5, .9, -54.4, -18, 12.8]]);
    const fall = drift(g, 240, { color: ['#ffb9d2', '#ffd3e3', '#ff9fc3'], size: .13, fall: .55, map: petal() }), low = drift(g, 26, { color: ['#ffc4da', '#ffe0ec'], size: .1, fall: .5, map: petal(), area: [14, 5, 2], z: 1.8 });
    mist(g, -20, -17, 12, '#dcecf6', .55); for (const [x, z, w, k] of [[-6, -7, 2.4, .14], [-2.4, -9, 3.2, .11], [3.4, -8, 2.2, .10]]) shaft(g, x, z, w, 12, '#ffedc8', k, -.42, 1);
    lights(g, [[-3.55, 1.36, -5.4, 1.1, '#ffb45c', .30], [3.55, 1.36, -5.4, 1.1, '#ffb45c', .30], [-3.3, 1.3, -10, 1.1, '#ffb45c', .3], [3.3, 1.3, -10, 1.1, '#ffb45c', .3], [0, 3.2, -18.4, 3.4, '#ff7a3c', .22]]);
    return { bg: sky([[0, '#2f74c4'], [.42, '#86b8e2'], [.62, '#cfe2ee'], [1, '#cfe2ee']]), fog: ['#c4d9e8', 38, 150], sun: ['#ffeccb', 3.7, [-5, 9, 6]], hemi: ['#cfe4ff', '#8a745c', .75], rim: ['#ffd0e0', 2.6], env: .7, bloom: .16, busy: together([thin, fall, low]), lamps: [['#fff2d8', 7, -7, 8, 5, 5, 5]], update: tick(t => { wt.offset.y = t * .35; }) };
  } },
  club: { name: 'Underground Fight Club', async build(g) {
    await scenery('club', g, 1.5, .6);
    const people = crowd(g, 4, ['#6a6066', '#9a4238', '#44586e', '#8a7d68', '#34363e', '#5a4a72'], { z0: -5.7, step: 1, rise: .3, width: 27, y0: -.05, light: .74, key: '#ffb68a', back: '#ff4a2a', fog: '#1c0d0a' });
    const dust = drift(g, 110, { color: ['#ffb27a', '#ff7a4a'], size: .02, fall: -.12, sway: .9 }); mist(g, -4.6, -.1, 1.7, '#5a3226', .34); mist(g, -9, 0, 5, '#4a2018', .4);
    const L = []; for (const x of [-7.4, -3.7, 0, 3.7, 7.4]) { const red = x % 7.4 === 0 && x; L.push([x, 4.7, -4.4, 1.7, red ? '#ff3a20' : '#ffb27a', 1.2], [x, 4.7, -4.4, .42, '#fff0dc', 2.2]); shaft(g, x, -4.2, 3, 4.8, red ? '#ff3016' : '#ffa462', red ? .3 : .17); const cone = new THREE.Mesh(new THREE.ConeGeometry(.34, .3, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#1b1716', side: THREE.DoubleSide })); cone.position.set(x, 4.88, -4.45); g.add(cone); const wire = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 3, 5), cone.material); wire.position.set(x, 6.4, -4.45); g.add(wire); } lights(g, L);
    return { bg: '#0c0808', fog: ['#180d0b', 12, 40], sun: ['#ffd7b8', 3, [3, 9, 5]], hemi: ['#b8806e', '#2c2020', .6], rim: ['#ff3a26', 4.6], env: .6, bloom: .38, busy: together([people, dust]), lamps: [['#ffb070', 13, 0, 6, 3, 5, 3], ['#ff2a18', 14, -8, 4, 0, 3, 4], ['#ff2a18', 14, 8, 4, -2, 3, 4]], update: tick() };
  } },
  roof: { name: 'Rooftop at Night', async build(g) {
    await place('roof', g, 1.3, .62, [['far', -88, 182.8, 91.4, 13.56], ['mid', -44, 104, 52, 6]]);
    lights(g, [[-31.8, 9.4, -43.8, 11, '#ff3d7a', .22], [29, 4.6, -43.8, 10, '#38c8ff', .2], [1.9, 2.7, -15.6, 9, '#38c8ff', .16], [6.35, 2.15, -9.2, 1.6, '#ffc27a', .5], [7.62, 2.22, -9.4, 1.5, '#ffd49a', .6], [-6.64, 1.5, -5.2, 1.5, '#ffb45e', .55], [6.64, 1.5, -5.2, 1.5, '#ffb45e', .55]]);
    // rings where the drops hit the wet floor
    const n = 90, P = new Float32Array(n * 4); for (let i = 0; i < n; i++) P.set([rnd(-6, 6), .012, rnd(-6, 2.2), rnd(0, 9)], i * 4); const drops = new THREE.Mesh(inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), n, { iP: P }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: clockU }, vertexShader: 'attribute vec4 iP;uniform float t;varying vec2 v;varying float k;void main(){v=uv*2.-1.;float f=t*1.6+iP.w,i=floor(f);k=fract(f);vec2 o=fract(sin(vec2(i+iP.w*7.,i*1.7+iP.w*3.))*437.5)-.5;vec3 p=vec3(clamp(iP.x+o.x*2.,-6.1,6.1),iP.y,min(iP.z+o.y,2.2));gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position*(.06+.26*k),1.);}', fragmentShader: 'varying vec2 v;varying float k;void main(){float r=length(v);gl_FragColor=vec4(vec3(.42,.5,.7)*smoothstep(.16,0.,abs(r-.8))*(1.-k)*.5,1.);\n#include <colorspace_fragment>\n}' })); drops.frustumCulled = false; g.add(drops);
    mist(g, -24, -16, 13, '#6a4684', .5); mist(g, -11, -.1, 2.2, '#6a5a8c', .16); const rain = drift(g, 520, { color: '#c4d8f4', fall: 13, sway: 0, rain: true, area: [24, 10, 12], z: -1 });
    return { bg: sky([[0, '#0e1430'], [.5, '#38346e'], [.7, '#6a4684'], [1, '#6a4684']]), fog: ['#33284e', 30, 130], sun: ['#c6d6ff', 2.8, [-4, 9, 6]], hemi: ['#7f96d0', '#3a2f44', .8], rim: ['#ff4f94', 5], env: .85, bloom: .28, wet: .3, busy: together([rain, k => drops.geometry.instanceCount = Math.round(n * k)]), open: true, lamps: [['#ff3d7a', 13, -8, 4, -5, 4, 5], ['#38c8ff', 13, 8, 4, -4, 4, 5], ['#c8d8ff', 5, 0, 8, 5, 6, 3]], update: tick() };
  } },
  temple: { name: 'Snowy Mountain Temple', async build(g) {
    const { thin } = await place('temple', g, 1.3, .62, [['far', -88, 182.8, 91.4, 13.56], ['mid', -44, 104, 52, 6]], twigs(true), .5);
    const snow = drift(g, 340, { color: '#ffffff', size: .045, fall: .7 }), leaf = drift(g, 70, { color: ['#e23a25', '#c3221c', '#f0672e'], size: .17, fall: .6, map: maple() }), low = drift(g, 40, { color: '#ffffff', size: .05, fall: .8, area: [14, 6, 2], z: 2 });
    fires(g, [[-3.45, 1.02, -5.68], [3.45, 1.02, -5.68]]); lights(g, [[-3.45, 1.45, -5.5, 3, '#ff8a3c', .34], [3.45, 1.45, -5.5, 3, '#ff8a3c', .34], [-3.3, 1.36, -8.4, 1.2, '#ffb45c', .35], [3.3, 1.36, -8.4, 1.2, '#ffb45c', .35], [0, 4.1, -16.6, 3.2, '#ffa04c', .24]]);
    mist(g, -22, -17, 14, '#e2ecf5', .6); mist(g, -9.6, -.2, 1.9, '#eef4f8', .16); for (const [x, z, w, k] of [[6.4, -8, 2.6, .12], [2.2, -10, 3.4, .09], [-3.6, -9, 2.4, .08]]) shaft(g, x, z, w, 12, '#fff2da', k, .4, 1);
    return { bg: sky([[0, '#3d76b2'], [.42, '#9fc2dc'], [.62, '#dbe7f1'], [1, '#dbe7f1']]), fog: ['#cbdae7', 36, 150], sun: ['#fff0da', 3.3, [5, 9, 6]], hemi: ['#d6e6fa', '#7c7c78', .75], rim: ['#bfe0ff', 2.9], env: .7, bloom: .14, busy: together([thin, snow, leaf, low]), lamps: [['#fff6e6', 7, 7, 8, 5, 5, 5]], update: tick() };
  } },
};
