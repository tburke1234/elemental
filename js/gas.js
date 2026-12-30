// Poison gas: a cloud you can see through. A few thin sheets of haze, one behind the other, some of them behind the fighters and some in front.
// Every sheet rolls by itself and shades itself, so together they look like one deep cloud, and nobody in it ever disappears.
import * as THREE from 'three';
import { RULES } from './data.js';
import { SHARED } from './golem.js';
import { haze } from './smoke.js';

const SHEETS = [[-1.75, 1.85, .78], [-.85, 2.02, .66], [.62, 5.15, .34], [1.25, 6.45, .30], [1.9, 6.55, .22]];
export function makeGas(scene, small, banks = 3) {
  const uM = { value: haze() }, plane = new THREE.PlaneGeometry(1, 1), use = small ? [0, 2, 3] : [0, 1, 2, 3];
  const sheet = (z, order, a, i) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uM, uTime: SHARED.uTime, uB: { value: new THREE.Vector4(0, 0, 1, 1) }, uK: { value: new THREE.Vector4(0, 0, 0, 0) }, uA: { value: a }, uS: { value: i * .371 + .13 }, uWay: { value: i % 2 ? 1 : -1 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform sampler2D uM;uniform float uTime,uA,uS,uWay;uniform vec4 uB,uK;
// uB: the middle and how far it reaches. uK: how thick it is, how far it is drawn together (turning), an empty middle (after the burst), how bright it glows
float puff(vec2 p,vec2 e,vec2 off){vec2 q=(p+off)*.135+uS;float t=uTime*uWay;vec2 c=texture2D(uM,q*.8+vec2(t*.010,-uTime*.014)).xy-.5;float a=texture2D(uM,q*1.15+c*.55+vec2(-t*.018,-uTime*.022)).y,b=texture2D(uM,q*2.7+c*1.1+vec2(t*.030,-uTime*.050)+.4).z;float r=length(e),body=1.-smoothstep(.38,1.06,r+(a-.5)*1.25+(b-.5)*.30);body*=smoothstep(uK.z-.35,uK.z+.12,r+step(uK.z,.001));return body*smoothstep(.27,.66,a*.62+b*.44+body*.10);}
void main(){vec2 p=w.xy-uB.xy;float pull=uK.y;if(pull>.001){float l=length(p),g=pull*2.6*exp(-l*.16);p=mat2(cos(g),-sin(g),sin(g),cos(g))*p*(1.+pull*pull*2.4);}vec2 e=p/uB.zw;e.y*=e.y<0.?.62:1.;if(dot(e,e)>2.2)discard;
float d=puff(p,e,vec2(0.));if(d<.012)discard;float d1=puff(p,(p+vec2(-.32,.55))/uB.zw,vec2(-.32,.55)),l=clamp(.46+(d-d1)*1.6+e.y*.22,0.,1.),thin=1.-smoothstep(.10,.62,d);
vec3 C=mix(vec3(.050,.022,.085),vec3(.055,.120,.012),smoothstep(0.,.40,l));C=mix(C,vec3(.170,.350,.018),smoothstep(.32,.70,l));C=mix(C,vec3(.52,.80,.12),smoothstep(.66,1.08,l));C+=vec3(.10,.22,.01)*thin*.5+vec3(.42,.85,.05)*uK.w*(.35+.65*l);
float al=d*uA*uK.x*(abs(w.x)<${RULES.edge.toFixed(1)}?smoothstep(-.02,.30,w.y):smoothstep(-2.6,.2,w.y));al*=.62+.38*smoothstep(.2,.8,d);if(al<.004)discard;gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*al,al);}` })); m.position.z = z; m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
  const list = Array.from({ length: banks }, (_, b) => use.map(i => sheet(SHEETS[i][0], SHEETS[i][1] + b * .01, SHEETS[i][2] * (small ? 1.25 : 1.1), i + b * 5)));
  /** Cloud number b: around (x, y), rx wide and ry high, k thick. */
  return { set(b, x, y, rx, ry, k, o = {}) { for (const m of list[b]) { m.visible = k > .01; if (!m.visible) continue; const u = m.material.uniforms; u.uB.value.set(x, y, rx, ry); u.uK.value.set(k, o.pull || 0, o.hole || 0, o.glow || 0); const w = rx * 1.5, y0 = Math.max(-2.6, y - ry * 2.1), y1 = y + ry * 1.7; m.position.x = x; m.position.y = (y0 + y1) / 2; m.scale.set(w * 2, y1 - y0, 1); } }, hide(b) { for (const m of list[b]) m.visible = false; }, reset() { list.flat().forEach(m => { m.visible = false; }); } };
}
