// The dragon's head and the plates on its back: chunks of burning rock, the same stuff he is made of. Its fire is real fire, see fire.js.
import * as THREE from 'three';
import { SHARED } from './golem.js';
import { soft, BLAZE } from './flow.js';

/** The outside of a few points, as flat faces. */
function hull(P, out, heat) {
  const n = P.length, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = new THREE.Vector3(), mid = P.reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    a.subVectors(P[j], P[i]); b.subVectors(P[k], P[i]); N.crossVectors(a, b); if (N.length() < 1e-7) continue; N.normalize(); let up = 0, dn = 0; for (let m = 0; m < n; m++) if (m !== i && m !== j && m !== k) { const d = c.subVectors(P[m], P[i]).dot(N); if (d > 1e-6) up++; else if (d < -1e-6) dn++; } if (up && dn) continue;
    const flip = c.subVectors(P[i], mid).dot(N) < 0; if (flip) N.negate(); for (const q of flip ? [i, k, j] : [i, j, k]) { out.p.push(P[q].x, P[q].y, P[q].z); out.n.push(N.x, N.y, N.z); out.h.push(heat); }
  }
}
let seed = 7; const jit = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - .5) * .012; }, pt = (x, y, z) => new THREE.Vector3(x + jit(), y + jit(), z + jit()), both = L => L.flatMap(([x, y, z]) => z ? [pt(x, y, z), pt(x, y, -z)] : [pt(x, y, 0)]);
/** A curved spike. way: points [x, y, z, r], from its root to its tip. */
function spike(way, out, heat, tip) { for (let i = 0; i < way.length - 1; i++) { const ring = ([x, y, z, r]) => r < .006 ? [pt(x, y, z)] : [0, 1, 2, 3, 4].map(k => { const a = k * 1.2566 + i * .3; return pt(x + Math.cos(a) * r * .5, y + Math.sin(a) * r, z + Math.cos(a) * r * .86); }); hull([...ring(way[i]), ...ring(way[i + 1])], out, heat + (tip - heat) * (i + .5) / (way.length - 1)); } }
const geo = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(o.h, 1)); return g; }, bag = () => ({ p: [], n: [], h: [] });

function skull() {
  const o = bag();
  hull(both([[-.34, .10, .15], [-.30, -.10, .17], [-.06, .27, .13], [.16, .27, .11], [.02, -.10, .20], [.26, .02, .16], [.30, .17, .10]]), o, 0);               // the skull
  hull(both([[.12, .20, .12], [.12, -.03, .16], [.70, .11, .06], [.80, .02, .075], [.76, -.05, .08], [.46, .17, .07]]), o, .04);                              // the snout
  hull(both([[.62, .10, .055], [.76, .17, .035], [.82, .08, .05], [.70, .04, .08]]), o, 0);                                                                      // the nose
  for (const s of [1, -1]) {
    hull([pt(-.02, .20, .12 * s), pt(-.10, .30, .15 * s), pt(.10, .27, .19 * s), pt(.34, .15, .15 * s), pt(.30, .20, .10 * s), pt(.06, .19, .20 * s)], o, 0);     // an angry brow
    hull([pt(.10, .165, .165 * s), pt(.27, .115, .165 * s), pt(.12, .115, .185 * s), pt(.25, .145, .150 * s), pt(.12, .14, .12 * s)], o, 3);                       // the eye
    spike([[-.16, .20, .11 * s, .085], [-.44, .36, .20 * s, .068], [-.76, .42, .28 * s, .045], [-1.06, .34, .33 * s, 0]], o, 0, .75);                             // the long horns
    spike([[-.24, .02, .15 * s, .065], [-.48, .04, .27 * s, .045], [-.72, -.04, .35 * s, 0]], o, 0, .7); spike([[-.12, -.10, .17 * s, .055], [-.32, -.20, .27 * s, .035], [-.50, -.32, .31 * s, 0]], o, 0, .7);   // the frill
    for (const [x, l] of [[.72, .15], [.60, .085], [.48, .10], [.36, .07], [.25, .08]]) spike([[x, -.03, (.07 + (.72 - x) * .14) * s, .026], [x + .015, -.045 - l, (.068 + (.72 - x) * .13) * s, 0]], o, 1.7, 2.1);          // teeth
  }
  spike([[.04, .25, 0, .05], [-.10, .42, 0, 0]], o, 0, .7); spike([[-.12, .24, 0, .055], [-.32, .45, 0, 0]], o, 0, .7); return geo(o);
}
function jaw() {                                      // turns around its hinge, which is at (0, 0)
  const o = bag(); hull(both([[-.08, .02, .15], [-.06, -.10, .13], [.18, -.15, .11], [.70, -.055, .05], [.74, .01, .055], [.30, .0, .125]]), o, .03); hull(both([[.02, .03, .10], [.60, .02, .04], [.30, .045, .07], [.30, -.03, .08]]), o, 1.4);
  for (const s of [1, -1]) { for (const [x, l] of [[.68, .13], [.55, .07], [.42, .08], [.30, .06]]) spike([[x, .0, (.05 + (.68 - x) * .15) * s, .024], [x + .01, .02 + l, (.05 + (.68 - x) * .15) * s, 0]], o, 1.7, 2.1); spike([[.10, -.12, .10 * s, .05], [-.06, -.26, .15 * s, 0]], o, 0, .7); }
  spike([[.56, -.06, 0, .04], [.44, -.24, 0, 0]], o, 0, .7); return geo(o);
}
function plate() { const o = bag(); spike([[.10, -.10, 0, .20], [-.10, .22, 0, .13], [-.42, .52, 0, 0]], o, 0, .8); return geo(o); }

/** left: 1 = whole, 0 = burnt away. */
function rock(fire) {
  return new THREE.ShaderMaterial({ uniforms: { uM: { value: soft() }, uTime: SHARED.uTime, uLeft: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: `attribute float aH;varying vec3 vP,vN,vE;varying float vH;void main(){vP=position;vH=aH;mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=modelMatrix*instanceMatrix;vP+=instanceMatrix[3].xyz*.37;
#endif
vec4 w=M*vec4(position,1.);vN=mat3(M)*normal;vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vP,vN,vE;varying float vH;uniform sampler2D uM;uniform float uTime,uLeft;${BLAZE}
void main(){vec3 n=normalize(vN),e=normalize(vE);if(dot(n,e)<0.)n=-n;vec2 q=vP.xy*1.3+vP.z*vec2(.9,.6);vec4 a=texture2D(uM,q*.8+vec2(uTime*.10,0.)),b=texture2D(uM,q*2.1-vec2(uTime*.16,.3));
float g=a.x*.6+b.y*.4,burn=uLeft*1.15-g;if(burn<0.)discard;float vein=1.-smoothstep(.0,.040,abs(a.z*.55+b.w*.45-.5)),rim=1.-clamp(dot(n,e),0.,1.);
float up=n.y*.5+.5,key=max(0.,dot(n,normalize(vec3(-.3,.8,.55))));vec3 C=vec3(.115,.030,.022)*(.30+1.5*key)+vec3(.95,.16,.02)*(1.-up)*(1.-up)*.42;
float hot=vein*(.62+.25*sin(uTime*5.+g*20.))+rim*rim*rim*.75+smoothstep(.14,.0,burn)*1.2;C=mix(C,blaze(.28+hot*.75),clamp(hot*1.15,0.,1.));C=mix(C,blaze(.45+.55*g+vH*.32),smoothstep(.2,1.,vH));if(vH>2.5)C=vec3(3.2,2.7,1.5);gl_FragColor=vec4(C,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
export const PLATES = 13;
let parts = null;
/** One head with its jaw, and the plates. */
export function makeDrake(scene) {
  parts ??= { top: skull(), jaw: jaw(), plate: plate() }; const m = rock(), g = new THREE.Group(), top = new THREE.Mesh(parts.top, m), low = new THREE.Mesh(parts.jaw, m), back = new THREE.InstancedMesh(parts.plate, m, PLATES);
  low.position.set(-.06, -.10, 0); g.add(top, low); g.visible = back.visible = false; back.frustumCulled = false; back.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (const q of [top, low]) q.frustumCulled = false; scene.add(g, back); return { g, low, back, m };
}
