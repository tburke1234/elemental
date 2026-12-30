// The Golem: same skeleton, stones and proportions as in ELEMENT FUSION, drawn with lightly textured rocks (assets/, made by tools/).
import * as THREE from "three";
import { RULES, STAGE } from "./data.js";

export const D = { thigh: .45, shin: .43, ankle: .11, hipW: .175, spineUp: .11, chestUp: .22, shY: .34, shX: .43, neckY: .38, uArm: .33, fArm: .33, fistY: .15, hipY: .99 };
const V3 = THREE.Vector3;

// ------------------------------------------------------------------ looks
// The five stones the original game picks from (two shades each), around the same amber core.
const c = (h) => new THREE.Color(h);
export const CORE = { c1: 0x9a6b3c, c2: 0xd9b27c };
export const STONE = { slate: [0x63687b, 0x535867], grey: [0x797c85, 0x666870], sand: [0xa19481, 0x887d6d], clay: [0x8a7560, 0x66574a], brown: [0x6d5f55, 0x524841] };

// ------------------------------------------------------------------ assets
export const ASSETS = { ready: false };
export async function loadAssets(renderer, low, onProgress = () => {}) {
  const base = new URL("../assets/", import.meta.url).href, tl = new THREE.TextureLoader();
  let done = 0; const tick = (x) => { onProgress(++done / 3); return x; };
  const tex = async (f) => { const t = await tl.loadAsync(base + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = low ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy()); return tick(t); };
  const [list, sn, sm] = await Promise.all([fetch(base + "golem.json").then((r) => r.json()).then(tick), tex("stone_n.webp"), tex("stone_m.webp")] );
  const geos = {}, info = {};
  for (const p of list) {
    const n = p.v.length / 11, ib = new THREE.InterleavedBuffer(new Float32Array(p.v), 11), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute("normal", new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute("uv", new THREE.InterleavedBufferAttribute(ib, 2, 6)); g.setAttribute("aMask", new THREE.InterleavedBufferAttribute(ib, 3, 8));
    g.computeBoundingSphere(); geos[p.id] = g; info[p.id] = { id: p.id, joint: p.joint, mat: p.mat, pos: p.pos, size: p.size };
  }
  Object.assign(ASSETS, { geos, info, order: list.map((p) => p.id), sn, sm, ready: true, low });
  return ASSETS;
}

export const SHARED = { uTime: { value: 0 }, uRim: { value: c(0xffd9a8) }, uRimDir: { value: new V3(-.3, .5, -.8).normalize() }, uRimAmt: { value: .55 } };
// The arenas are drawn with a film-like (ACES) finish that would shift his colours. This undoes it for him alone,
// so his stones come out on screen in the exact shades they have in the original game.
const inv3 = (r) => new THREE.Matrix3().set(...r).invert().elements.map((x) => x.toFixed(7)).join(",");
export const TRUE_COLOR = `
vec3 trueColor(vec3 c){ vec3 k = clamp(c, 0., .9), over = max(c - .9, 0.);
  vec3 y = max(mat3(${inv3([1.60475, -.53108, -.07367, -.10208, 1.10813, -.00605, -.00327, -.07276, 1.07602])}) * k, 0.);
  vec3 A = 1. - .983729 * y, B = .0245786 - .4329510 * y, C = -.000090537 - .238081 * y, v = (-B + sqrt(max(B * B - 4. * A * C, 0.))) / (2. * A);
  return max(mat3(${inv3([.59719, .35458, .04823, .076, .90834, .01566, .0284, .13383, .83777])}) * v, 0.) * ${(0.6 / 1.05).toFixed(5)} + over * 1.6; }`;
const paintTrue = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>" + TRUE_COLOR).replace("#include <opaque_fragment>", "outgoingLight = trueColor(outgoingLight);\n#include <opaque_fragment>"); };
const ownUniforms = () => ({ uDamage: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: c(0xffffff) }, uGlowK: { value: 1 }, uCharge: { value: 0 }, uSide: { value: 1 } });
const glowOf = (L) => c(L.c1).lerp(c(L.c2), .25).multiplyScalar(1.15 * (L.k || 1));

/** Two colours in one: the half of him nearer the camera glows in his own colour, the other half in the colour of the other pole. */
const twin = (s) => { s.fragmentShader = s.fragmentShader.replace(/uniform vec3 (uGlow[^;]*);/, (_, list) => `uniform vec3 ${list.replace(/\buGlow\b/, "uGlowA").replace(/\buLow\b/, "uLowA").replace(/\buHigh\b/, "uHighA")}, uPole${list.includes("uLow") ? ", uLowB, uHighB" : ""}; uniform float uSide; varying float vSide;`); for (const n of ["uGlow", "uLow", "uHigh"]) if (s.uniforms[n]) s.uniforms[n + "A"] = s.uniforms[n]; };

// flat stone, as in the original, plus light grain. slot A = the lighter stones, B = the darker ones
export function rockMaterial(L, slot, own = ownUniforms(), grain = 1) {
  const m = new THREE.MeshStandardMaterial({ color: slot === "B" ? L.b : L.a, roughness: .95, metalness: 0, normalMap: ASSETS.sn, normalScale: new THREE.Vector2(.55 * grain, .55 * grain) });
  const two = !!L.poles, u = Object.assign({ uM: { value: ASSETS.sm }, uGlow: { value: glowOf(L) }, uGrain: { value: grain } }, two ? { uPole: { value: glowOf({ c1: L.poles[0], c2: L.poles[1], k: L.k }) } } : {}, own, SHARED); m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aMask; varying vec3 vMask;" + (two ? "attribute float aSide; varying float vSide;" : "")).replace("#include <begin_vertex>", "#include <begin_vertex>\nvMask = aMask;" + (two ? "vSide = aSide;" : ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vMask; uniform sampler2D uM; uniform vec3 uGlow, uFlashC, uRim, uRimDir; uniform float uDamage, uFlash, uGlowK, uRimAmt, uTime, uCharge, uGrain; vec3 gM;`)
      .replace("#include <map_fragment>", `gM = texture2D(uM, vNormalMapUv).rgb;
        ${two ? "vec3 uGlow = mix(uPole, uGlowA, smoothstep(-.035, .035, vSide * uSide));" : ""}
        float edgeW = 1. - smoothstep(.0, .011, vMask.x + (gM.r - .55) * .016);
        diffuseColor.rgb *= 1. + ((gM.r - .5) * .62 + gM.g * .22 + edgeW * .26) * uGrain;
        diffuseColor.rgb *= mix(.62, 1.04, smoothstep(.15, .95, vMask.y));`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness - gM.g * .12, .1, 1.);")
      .replace("#include <emissivemap_fragment>", `
        totalEmissiveRadiance += uGlow * vMask.z * (diffuseColor.rgb * 2.6 + .03) * uGlowK;
        float th = mix(1.02, .60, uDamage), ln = smoothstep(th, th + .14, gM.b) * step(.001, uDamage);
        totalEmissiveRadiance += uGlow * ln * (1.1 + 1.3 * uDamage) * (.85 + .15 * sin(uTime * 5. + gM.r * 12.)) * uGlowK;
        totalEmissiveRadiance += uGlow * uCharge * (.10 + gM.b * gM.b * .7);
        { vec3 vd = normalize(vViewPosition), rd = normalize((viewMatrix * vec4(uRimDir, 0.)).xyz); float fr = pow(1. - clamp(dot(normal, vd), 0., 1.), 3.); totalEmissiveRadiance += uRim * fr * smoothstep(-.1, .7, dot(normal, rd)) * uRimAmt * (.2 + diffuseColor.rgb); }
        totalEmissiveRadiance = mix(totalEmissiveRadiance, uFlashC, uFlash);`)
      .replace("#include <aomap_fragment>", "float sh = mix(.5, 1., vMask.y); reflectedLight.indirectDiffuse *= sh; reflectedLight.indirectSpecular *= sh;");
  };
  const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); if (two) twin(s); paintTrue(s); };
  m.customProgramCacheKey = () => "flatrock2" + two; return m;
}
// the amber core that shows between the stones: same colour and finish as the original, with a little life in it
export function coreMaterial(L, own = ownUniforms()) {
  const m = new THREE.MeshStandardMaterial({ color: L.c1, roughness: .6 }), [low, high] = L.lava || (L.chip ? [L.c1, L.c2] : [0, 0]), u = Object.assign({ uGlow: { value: glowOf(L) }, uLow: { value: c(low) }, uHigh: { value: c(high).multiplyScalar(1.25) }, uMolten: { value: L.glass ? 4 : L.lava ? 1 : L.steel ? 2 : L.chip ? 3 : 0 } }, L.poles ? { uPole: { value: glowOf({ c1: L.poles[0], c2: L.poles[1], k: L.k }) }, uLowB: { value: c(L.cold[0]) }, uHighB: { value: c(L.cold[1]).multiplyScalar(1.25) } } : {}, own, SHARED), two = !!L.poles;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;" + (two ? "attribute float aSide; varying float vSide;" : "")).replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;" + (two ? "vSide = aSide;" : ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOP; uniform vec3 uGlow, uFlashC, uLow, uHigh; uniform float uMolten, uTime, uFlash, uGlowK, uCharge, uDamage;
float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n1(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace("#include <emissivemap_fragment>", `${two ? "float half1 = smoothstep(-.035, .035, vSide * uSide); vec3 uGlow = mix(uPole, uGlowA, half1), uLow = mix(uLowB, uLowA, half1), uHigh = mix(uHighB, uHighA, half1); diffuseColor.rgb = mix(uPole * .7, diffuseColor.rgb, half1);" : ""}vec3 q = vOP * 15.; float w = n1(q + vec3(0., -uTime * .35, 0.)) * .6 + n1(q * 2.3 + 4. + uTime * .2) * .4; float vein = pow(1. - abs(w - .5) * 2., 6.);
        diffuseColor.rgb *= .82 + .36 * w; vec3 lit = mix(uGlow * (.80 + .30 * w + .22 * vein), mix(uLow, uHigh, smoothstep(.40, .66, w * .72 + n1(vOP * 6. - uTime * .12) * .28)), clamp(uMolten, 0., 1.));
        if (uMolten > 3.5) { vec3 e = normalize(vViewPosition), ip = floor(vOP * 13.), jt = vec3(h1(ip), h1(ip + 5.), h1(ip + 9.)) - .5, r = reflect(-e, normalize(normal + jt * .85)); float f = 1. - clamp(dot(e, normal), 0., 1.), y = r.y + .25 * r.x, sh = r.x * .7 + r.y * .55 + h1(ip + 2.) * .22 + uTime * .06; // cut glass: every little face looks somewhere else, and the light comes apart in it
          vec3 rb = clamp(abs(fract(sh + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); lit = mix(uLow * .30, uGlow * .62, smoothstep(-.9, .1, y)); lit = mix(lit, uHigh * .85, smoothstep(.12, .75, y)); lit = mix(lit, lit * .45 + rb * .85, .30 + .30 * f); vec3 cd = abs(fract(vOP * 13.) - .5); lit += vec3(.75, .6, .8) * smoothstep(.455, .5, max(cd.x, max(cd.y, cd.z))) * .30; lit += vec3(1.5, 1.35, 1.6) * smoothstep(.80, .95, dot(r, normalize(vec3(-.5, .62, .6)))) + vec3(.6, .8, 1.4) * smoothstep(.86, .96, dot(r, normalize(vec3(.8, .2, .55)))) + rb * f * f * .4; diffuseColor.rgb *= .4; }
        else if (uMolten > 2.5) { vec3 p = vOP * 24. + 3., i = floor(p), f = abs(fract(p) - .5); float r = h1(i), r2 = h1(i + 7.), d = r < .38 ? f.y : r < .74 ? f.x : f.z, run = fract(r2 - uTime * .55 + dot(p, vec3(.11, .17, .07))), line = smoothstep(.17, .07, d), pad = smoothstep(.30, .22, max(f.x, f.y)) * step(.80, r2), on = max(line, pad); // a circuit board: dark, with light running along the lines
          diffuseColor.rgb = vec3(.02, .035, .05); lit = uGlow * (.30 + .16 * w) + uHigh * on * (.62 + .85 * smoothstep(.72, 1., run)) + uGlow * smoothstep(.5, .1, d) * .55; }
        else if (uMolten > 1.5) { vec3 e = normalize(vViewPosition), r = reflect(-e, normalize(normal + (vec3(n1(vOP * 9. + uTime * .5), n1(vOP * 9. - uTime * .4 + 7.), .5) - .5) * .55)); float y = r.y + .10 * sin(r.x * 4. + uTime * .8), f = 1. - clamp(dot(e, normal), 0., 1.); // liquid steel: a sky, a dark horizon and two lamps mirrored in it
          lit = mix(vec3(.20, .22, .26), vec3(.46, .49, .54), smoothstep(-1., -.15, y)); lit = mix(lit, vec3(.045, .055, .080), smoothstep(-.22, -.04, y)); lit = mix(lit, vec3(.34, .44, .58), smoothstep(.06, .30, y)); lit = mix(lit, vec3(.86, .94, 1.04), smoothstep(.36, .74, y)); lit += vec3(1.25, 1.2, 1.08) * smoothstep(.84, .95, dot(r, normalize(vec3(-.52, .62, .58)))) + vec3(.62, .74, .92) * smoothstep(.88, .96, dot(r, normalize(vec3(.80, .30, .52)))) + vec3(.30, .38, .50) * f * f; diffuseColor.rgb *= .35; }
        totalEmissiveRadiance = lit * uGlowK * (1. + uCharge * .9 + uDamage * .15); totalEmissiveRadiance = mix(totalEmissiveRadiance, uFlashC, uFlash);`); };
  const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); if (two) twin(s); paintTrue(s); };
  m.customProgramCacheKey = () => "flatcore5" + two; return m;
}

// ------------------------------------------------------------------ what is attached where
const CORES = [ // joint, position, radii: the glowing spheres of the original
  ["spine", [0, .12, 0], [.235, .20, .185]], ["chest", [0, .16, 0], [.345, .26, .20]],
  ["hips", [.175, -.03, 0], .108], ["hips", [-.175, -.03, 0], .108], ["chest", [.40, .255, 0], .13], ["chest", [-.40, .255, 0], .13],
  ["fa*", [0, 0, 0], .098], ["hand*", [0, 0, 0], .112], ["hand*", [0, -.15, 0], [.165, .10, .175]], ["sh*", [0, 0, 0], .102],
];
const SIDED = { ua: 1, fa: 1, hand: 1, th: 1, sh: 1, ft: 1 };
const AURA = { vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "uniform vec3 uColor; uniform float uAlpha; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor, pow(f, 2.2) * uAlpha); }" };

const X = new V3(), Y = new V3(), Z = new V3(), A = new V3(), B = new V3(), T = new V3(), PV = new V3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E1 = new THREE.Euler();
const sphere = new THREE.SphereGeometry(1, 28, 20), ball = new THREE.SphereGeometry(1, 16, 12).toNonIndexed();

// Every stone is its own bone, and each material is one skin, so a whole golem draws in three calls, yet every stone can rattle on its own.
let BODY;
function body() {
  if (BODY) return BODY; const sets = { A: [], B: [], core: [] };
  const put = (set, id, joint, pos, geo, size, mirror, rad) => sets[set].push({ id, joint, pos: mirror ? [-pos[0], pos[1], pos[2]] : pos, geo, size, mirror, rad });
  for (const id of ASSETS.order) { const p = ASSETS.info[id]; if (!p.joint) continue; const g = ASSETS.geos[id], S = p.mat === "B" ? "B" : "A"; if (SIDED[p.joint]) { put(S, id, p.joint + "R", p.pos, g, p.size); put(S, id, p.joint + "L", p.pos, g, p.size, true); } else put(S, id, p.joint, p.pos, g, p.size); }
  for (const [j, p, r] of CORES) for (const k of j.endsWith("*") ? ["R", "L"] : [""]) put("core", "core", j.replace("*", "") + k, p, ball, 0, false, typeof r === "number" ? [r, r, r] : r);
  BODY = {};
  for (const k in sets) {
    const list = sets[k], n = list.reduce((s, q) => s + q.geo.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), SD = new Float32Array(n); let o = 0;
    list.forEach((q, bone) => {
      const a = q.geo.attributes, m = a.position.count, f = q.mirror ? -1 : 1, r = q.rad || [1, 1, 1];
      for (let i = 0; i < m; i++) {
        const j = q.mirror ? (i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1) : i, t = o + i;          // a mirrored stone has its triangles wound the other way
        P.set([a.position.getX(j) * f * r[0], a.position.getY(j) * r[1], a.position.getZ(j) * r[2]], t * 3); A.set(a.normal.getX(j) * f / r[0], a.normal.getY(j) / r[1], a.normal.getZ(j) / r[2]).normalize(); N.set([A.x, A.y, A.z], t * 3);
        U.set([a.uv.getX(j), a.uv.getY(j)], t * 2); if (a.aMask) K.set([a.aMask.getX(j), a.aMask.getY(j), a.aMask.getZ(j)], t * 3); I[t * 4] = bone; W[t * 4] = 1; SD[t] = SIDED[q.joint.slice(0, -1)] ? q.joint.endsWith("R") ? 1 : -1 : q.pos[0] + P[t * 3];
      }
      o += m;
    });
    const g = new THREE.BufferGeometry(); for (const [name, arr, s] of [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["aMask", K, 3], ["skinIndex", I, 4], ["skinWeight", W, 4], ["aSide", SD, 1]]) g.setAttribute(name, new THREE.BufferAttribute(arr, s));
    BODY[k] = { list, geo: g };
  }
  return BODY;
}

export class Golem {
  /** colors: what glows between his stones, from his element (data.js) */
  constructor(stone = "slate", colors = CORE) {
    const [a, b] = STONE[stone] || STONE.slate; this.L = { a, b, c1: colors.c1, c2: colors.c2, k: colors.k, lava: colors.lava, steel: colors.steel, chip: colors.chip, glass: colors.glass, poles: colors.poles, cold: colors.cold }; this.own = ownUniforms();
    this.matA = rockMaterial(this.L, "A", this.own); this.matB = rockMaterial(this.L, "B", this.own); this.matCore = coreMaterial(this.L, this.own); this.mats = [this.matA, this.matB, this.matCore];
    this.root = new THREE.Group();                  // feet on the floor; faces -z like the original, the game turns it
    this.tilt = new THREE.Group(); this.root.add(this.tilt);
    const J = this.J = {}, mk = (n, p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return (J[n] = o); };
    mk("hips", this.tilt, 0, D.hipY, 0); mk("spine", J.hips, 0, D.spineUp, 0); mk("chest", J.spine, 0, D.chestUp, 0); mk("head", J.chest, 0, D.neckY, 0);
    for (const [s, g] of [["R", 1], ["L", -1]]) {
      mk("ua" + s, J.chest, g * D.shX, D.shY, 0); mk("fa" + s, J["ua" + s], 0, -D.uArm, 0); mk("hand" + s, J["fa" + s], 0, -D.fArm, 0); mk("fist" + s, J["hand" + s], 0, -D.fistY, 0);
      mk("th" + s, J.hips, g * D.hipW, 0, 0); mk("sh" + s, J["th" + s], 0, -D.thigh, 0); mk("ft" + s, J["sh" + s], 0, -D.shin, 0);
    }
    this.bits = []; this.skins = {}; const sets = body();
    for (const k in sets) {
      const bones = sets[k].list.map((q) => {
        const m = new THREE.Bone(); m.position.fromArray(q.pos); J[q.joint].add(m); if (k === "core") return m;
        const dir = m.position.clone(); if (q.joint === "chest") dir.y -= .16; if (q.joint === "spine") dir.y -= .1; if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0); dir.normalize();
        this.bits.push({ m, home: m.position.clone(), rot: m.quaternion.clone(), dir, ph: this.bits.length * 2.4, size: q.size, id: q.id }); return m;
      });
      const mesh = new THREE.SkinnedMesh(sets[k].geo, k === "A" ? this.matA : k === "B" ? this.matB : this.matCore);
      mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = k !== "core"; this.root.add(mesh); this.skins[k] = mesh;
    }
    // eyes: the two slanted glowing blocks
    this.matEye = new THREE.MeshBasicMaterial({ color: glowOf(this.L).lerp(c(this.L.c2), .45).multiplyScalar(1.7) }); this.eyeBase = this.matEye.color.clone(); this.eyes = []; if (this.L.poles) { const P = { c1: this.L.poles[0], c2: this.L.poles[1], k: this.L.k }; this.matEye2 = new THREE.MeshBasicMaterial({ color: glowOf(P).lerp(c(P.c2), .45).multiplyScalar(1.7) }); this.eyeBase2 = this.matEye2.color.clone(); }
    for (const g of [1, -1]) { const e = new THREE.Mesh(eyeGeo, g < 0 && this.matEye2 || this.matEye); e.position.set(g * .062, .122, -.172); e.rotation.z = g * -.18; J.head.add(e); this.eyes.push(e); }
    // the soft glow behind him
    this.matAura = new THREE.ShaderMaterial({ ...AURA, uniforms: { uColor: { value: c(this.L.c1).lerp(c(this.L.c2), .25) }, uAlpha: { value: .2 } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending });
    this.aura = new THREE.Mesh(sphere, this.matAura); this.aura.scale.set(.78, 1.0, .56); this.aura.position.set(0, .04, 0); this.aura.renderOrder = 2; J.hips.add(this.aura);
    this.rattle = 0; this.t = Math.random() * 9;
  }
  /** Without the glow of the big graphics the dark of a storm would make his light grey. Then he is drawn after the dark is, on top of it. */
  before(on) { if (on === !!this.ahead) return; this.ahead = on; for (const m of [...this.mats, this.matEye]) m.transparent = on; if (this.matEye2) this.matEye2.transparent = on; for (const m of [...Object.values(this.skins), ...this.eyes]) m.renderOrder = on ? -39 : 0; }
  setGlow(k) { this.own.uGlowK.value = k; this.matEye.color.copy(this.eyeBase).multiplyScalar(k); this.matEye2?.color.copy(this.eyeBase2).multiplyScalar(k); }

  // p: see poses.js. near = the side toward the camera. sg = 1 when that is the right side
  apply(p, sg) {
    const J = this.J, N = sg > 0 ? "R" : "L", F = sg > 0 ? "L" : "R";
    const tall = (p.tall || 1) * (1 - .4 * (p.pull || 0)), wide = Math.min(1.75, 1 / Math.sqrt(p.tall || 1));       // squash and stretch, from his feet up (life.js)
    this.tilt.scale.set(wide * (1 - .3 * (p.pull || 0)), tall, wide * (1 + (p.pull || 0)));
    this.tilt.position.set(0, p.ry + .95 * (1 + (tall - 1) * Math.cos(p.rp)), -p.rx); this.tilt.rotation.set(-p.rp, 0, 0, "XYZ"); this.tilt.rotation.z = -p.rr * sg;
    J.hips.position.set(0, p.hy - .95, -p.hx);
    J.hips.rotation.set(-p.hp, -p.ht * sg, -p.hr * sg, "YXZ"); J.spine.rotation.set(-p.sp, -p.st * sg, -p.sr * sg, "YXZ"); J.chest.rotation.set(-p.cp, -p.ct * sg, -p.cr * sg, "YXZ");
    // keep the planted feet in reach: sink the hips rather than stretch a leg
    for (const [S, x, y, z] of [[N, p.nfx, p.nfy, p.nfz], [F, p.ffx, p.ffy, -p.ffz]]) {
      const hs = S === "R" ? 1 : -1; T.set(z * sg, y + D.ankle - .95, -x); PV.set(hs * D.hipW, 0, 0).applyEuler(J.hips.rotation).add(J.hips.position);
      const dx = Math.hypot(T.x - PV.x, T.z - PV.z), mx = (D.thigh + D.shin) * .995; if (dx < mx) { const top = T.y + Math.sqrt(mx * mx - dx * dx); if (PV.y > top) J.hips.position.y -= PV.y - top; }
    }
    this.tilt.updateMatrixWorld(true);
    J.head.rotation.set(-(p.dp - (p.hp + p.sp + p.cp) * p.look), (p.ht + p.st + p.ct) * p.look * sg - p.dt * sg, -p.dr * sg, "YXZ");
    // hands: targets in the fighter's own space: x forward, y up, z toward the camera
    this.limb("ua" + N, "fa" + N, J.chest, p.nx, p.ny, p.nz * sg, D.uArm, D.fArm + D.fistY * .6, 1, p.np, sg, N === "R" ? 1 : -1);
    this.limb("ua" + F, "fa" + F, J.chest, p.fx, p.fy, p.fz * sg, D.uArm, D.fArm + D.fistY * .6, 1, p.fp, sg, F === "R" ? 1 : -1);
    J["hand" + N].rotation.set(p.nw, 0, 0); J["hand" + F].rotation.set(p.fw, 0, 0);
    this.limb("th" + N, "sh" + N, J.hips, p.nfx, p.nfy + D.ankle, p.nfz * sg, D.thigh, D.shin, -1, p.nk, sg, N === "R" ? 1 : -1);
    this.limb("th" + F, "sh" + F, J.hips, p.ffx, p.ffy + D.ankle, -p.ffz * sg, D.thigh, D.shin, -1, p.fk, sg, F === "R" ? 1 : -1);
    this.foot("ft" + N, "sh" + N, p.nft, -p.nfw * sg); this.foot("ft" + F, "sh" + F, p.fft, -p.ffw * sg);
  }
  // two-bone reach. bend 1 = elbow (forearm folds forward), -1 = knee
  limb(a, b, parent, tx, ty, tz, l1, l2, bend, pole, sg, side) {
    const J = this.J, ja = J[a];
    T.set(tz, ty - .95, -tx); this.tilt.localToWorld(T); parent.worldToLocal(T); T.sub(ja.position);
    let d = T.length(); const mx = (l1 + l2) * .992, mn = Math.abs(l1 - l2) + .12; if (d > mx) d = mx; if (d < mn) d = mn; A.copy(T).normalize();
    // which way the joint points: elbows down and out, knees forward and a little out
    if (bend > 0) PV.set(side * (.55 + pole), -1 + pole * .9, .55); else PV.set(side * (.18 + pole), 0, -1);
    if (bend > 0) { /* in chest space */ }
    B.copy(PV).addScaledVector(A, -PV.dot(A)); if (B.lengthSq() < 1e-5) B.set(side, 0, 0); B.normalize();
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    X.copy(A).multiplyScalar(ca).addScaledVector(B, sa).normalize();                                    // upper bone direction
    Y.copy(X).negate(); Z.copy(A).multiplyScalar(d).addScaledVector(X, -l1).normalize();               // lower bone direction
    const cb = THREE.MathUtils.clamp(Z.dot(X), -1, 1), ang = Math.acos(cb);
    Z.addScaledVector(X, -cb); if (Z.lengthSq() < 1e-6) Z.copy(B).multiplyScalar(-1); Z.normalize(); if (bend > 0) Z.negate();
    X.crossVectors(Y, Z).normalize(); M4.makeBasis(X, Y, Z); ja.quaternion.setFromRotationMatrix(M4);
    J[b].rotation.set(bend * ang, 0, 0); ja.updateMatrixWorld(true);
  }
  foot(f, s, pitch, yaw) {
    const J = this.J; J[s].getWorldQuaternion(Q1).invert(); this.tilt.getWorldQuaternion(Q2); Q1.multiply(Q2); J[f].quaternion.copy(Q1).multiply(Q2.setFromEuler(E1.set(-pitch, yaw, 0, "YXZ")));
  }
  world(joint, out = new V3()) { return this.J[joint].getWorldPosition(out); }

  update(dt) {
    this.t += dt; const t = this.t;
    this.rattle = Math.max(0, this.rattle - dt * 3.2); const r = this.rattle * this.rattle;
    for (const b of this.bits) {
      const s = r * .024 * (1 + Math.sin(t * 61 + b.ph));
      b.m.position.copy(b.home).addScaledVector(b.dir, s);
      if (r > .001 || b.dirty) { b.dirty = r > .001; Q1.setFromEuler(E1.set(Math.sin(t * 53 + b.ph) * r * .16, Math.sin(t * 47 + b.ph * 2) * r * .16, 0)); b.m.quaternion.copy(b.rot).multiply(Q1); }
    }
  }
  /** A faint mirror image on a wet floor. k: how strong, 0 for none. */
  reflect(k) {
    if (k && !this.mirror) this.mirror = Object.keys(this.skins).map((n) => {
      const m = new THREE.MeshBasicMaterial({ color: c(n === "core" ? this.L.c1 : n === "A" ? this.L.a : this.L.b).multiplyScalar(n === "core" ? .8 : 2.2), transparent: true, side: THREE.BackSide });
      m.onBeforeCompile = (s) => {   // upside down below the floor, sorted in front of it, fading with height
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vH, vS; varying vec3 vW;").replace("#include <project_vertex>", `vec4 wp = modelMatrix * vec4(transformed, 1.); vH = wp.y; vW = vec3(wp.x, -wp.y, wp.z); vS = .3 + .7 * max(0., dot(normalize(transformedNormal), vec3(-.2, .5, .8))); wp.y = -wp.y; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition; gl_Position.z = gl_Position.w * (-.99 + .01 * gl_Position.z / gl_Position.w);`);
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vH, vS; varying vec3 vW;").replace("#include <opaque_fragment>", `{ vec3 r = vW - cameraPosition; vec3 at = cameraPosition - r * (cameraPosition.y / r.y); if (vH < 0. || at.z > ${STAGE.front.toFixed(2)} || abs(at.x) > ${RULES.edge.toFixed(2)}) discard; } outgoingLight *= vS; diffuseColor.a *= clamp(1. - vH * .4, 0., 1.);\n#include <opaque_fragment>`); };
      const q = new THREE.SkinnedMesh(this.skins[n].geometry, m); q.bind(this.skins[n].skeleton, this.skins[n].bindMatrix); q.frustumCulled = false; q.renderOrder = 9; this.root.add(q); return q;
    });
    this.mirror?.forEach((m) => { m.visible = !!k; m.material.opacity = k; });
  }
  dispose() { this.root.removeFromParent(); for (const b of this.bits) b.m.removeFromParent(); for (const k in this.skins) this.skins[k].skeleton.dispose(); for (const m of [...this.mats, this.matEye, this.matAura, ...(this.mirror || []).map((m) => m.material)]) m.dispose(); this.matEye2?.dispose(); }
}

const eyeGeo = new THREE.BoxGeometry(.06, .03, .03);
