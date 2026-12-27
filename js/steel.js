// What steel looks like: an ordinary lit surface, with a sky, a dark horizon and two lamps mirrored in it, and fine scratches. Used by Metal, and for the mines of Lightning.
import * as THREE from 'three';
import { noise } from './flow.js';
import { SHARED } from './golem.js';

/** The light of the map we are on, set by main.js. */
export const uDay = { value: new THREE.Color(1, 1, 1) };
/** What is mirrored in it. r: which way the mirrored light comes from, as the camera sees it. */
export const MIRROR = `vec3 mirror(vec3 r){float y=r.y+.06*sin(r.x*5.);vec3 c=mix(vec3(.16,.14,.12),vec3(.36,.36,.37),smoothstep(-1.,-.10,y));c=mix(c,vec3(.030,.036,.050),smoothstep(-.14,-.02,y));c=mix(c,vec3(.30,.40,.54),smoothstep(.10,.34,y));c=mix(c,vec3(.80,.90,1.02),smoothstep(.42,.80,y));c+=vec3(1.5,1.42,1.25)*smoothstep(.86,.95,dot(r,normalize(vec3(-.52,.62,.58))));c+=vec3(.75,.85,1.)*smoothstep(.90,.96,dot(r,normalize(vec3(.80,.30,.52))));return c;}`;
/** color: of the steel. shine: how much of a mirror it is. grain: how rough the scratches are, scale: how fine. frag: may change base (its colour), sheen and hot (its own light), knows vO (place on the piece) and vT. far: things behind this depth are drawn in front of the map (the giant sword). */
export function steel(key, { color = '#8b95a1', shine = 1, grain = 1, scale = 1, frag = '', head = '', uniforms = {}, far = null, vert = '', ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, metalness: .82, roughness: .40, ...rest }); m.shadowSide = THREE.BackSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise() }, uTime: SHARED.uTime, uDay }, uniforms); const U = Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isVector4 ? 'vec4' : u.value.isVector3 || u.value.isColor ? 'vec3' : 'float'} ${k};`).join('');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;varying vec3 vO,vW;uniform float uTime;${U}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=uv;vO=position;${vert}vW=(modelMatrix*vec4(transformed,1.)).xyz;`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${far === null ? '' : `{vec3 c=cameraPosition;float zl=${far.toFixed(2)};if(vW.z<zl){float q=(c.z-zl)/max(.01,c.z-vW.z);vec3 p=c+(vW-c)*q;p.z-=(zl-vW.z)*.012;vec4 e=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position.z=e.z/max(.001,e.w)*gl_Position.w;}}`}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;varying vec3 vO,vW;uniform sampler2D uN;uniform float uTime;uniform vec3 uDay;${U}${MIRROR}${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 hot=vec3(0.);float sheen=${shine.toFixed(2)};vec4 gr=texture2D(uN,vec2(vO.x*.16+vO.z*.21,vO.y*1.3+vO.z*.7)*${scale.toFixed(2)}),gs=texture2D(uN,(vO.xy+vO.z*.6)*${(.42 * scale).toFixed(2)});{vec3 base=diffuseColor.rgb*(.80+.42*gs.x);${frag}diffuseColor.rgb=base;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal=normalize(normal+vec3((gr.x-.5)*.16+(gs.y-.5)*.16,(gr.y-.5)*.24+(gs.z-.5)*.16,0.)*${grain.toFixed(2)});`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{vec3 E=normalize(vViewPosition),R=reflect(-E,normal);float f=clamp(1.-abs(dot(E,normal)),0.,1.);f=f*f*f;totalEmissiveRadiance+=mirror(R)*(diffuseColor.rgb*1.30+.05)*sheen*(.62+.95*f)*uDay+hot;}`);
  };
  m.customProgramCacheKey = () => 'steel' + key; return m;
}
/** Puts pieces together into one, each side of it flat. put(geometry, x, y, z, turn x, y, z, size) */
export function forge() {
  const P = [], N = [], U = [], v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), W = new THREE.Vector3(), nm = new THREE.Matrix3();
  return { put(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) { const a = g.index ? g.toNonIndexed() : g, p = a.attributes.position, n = a.attributes.normal, u = a.attributes.uv; M.compose(W.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), S.set(s, sy, sz)); nm.getNormalMatrix(M); const flip = s * sy * sz < 0; for (let i = 0; i < p.count; i++) { const j = flip ? (i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1) : i; v.fromBufferAttribute(p, j).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, j).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u ? u.getX(j) : 0, u ? u.getY(j) : 0); } return this; },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; } };
}
/** A block with its edges cut off. */
export function block(w, h, d, b = .03) {
  const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 }).translate(0, 0, -d / 2 + b);
}
