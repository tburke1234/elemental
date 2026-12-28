// The background of the menus: fire, water, earth and air in one storm. In the main menu they turn around the middle of the screen;
// where you choose your fighter, your element pushes against the other one. Drawn small and stretched, because it is soft anyway.
import * as THREE from 'three';
export const ORDER = ['fire', 'water', 'earth', 'air'], ALL = [...ORDER, 'ice', 'smoke', 'nature', 'magma', 'sand', 'lightning', 'metal', 'robot', 'shadow'], MORE = ALL.length - ORDER.length;      // the mixed ones only show where two elements meet, not in the main menu
const FRAG = `
precision highp float; varying vec2 vP; uniform float uT, uDuel, uBurst, uSpin; uniform vec4 uPow, uL, uR; uniform vec2 uLook, uMore[${MORE}];
// a sine can overshoot by a hair, and a power of a number below zero is no number at all: it would show as black and spread
float pw(float x, float y){ return pow(max(x, .0001), y); }
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n(p) * .55 + n(p * 2.03 + 7.1) * .28 + n(p * 4.1 + 3.7) * .17; }
// c: x across the stream, y along it. t: time
vec3 fire(vec2 c, float t){                      // long tongues that bend and break off
  vec2 q = vec2(c.x * 1.5, c.y * .8 - t * 1.75); q.x += .16 * sin(c.y * 3.1 - t * 5.2) + .30 * sin(c.y * 1.5 - t * 2.6); float w = fb(q + vec2(t * .22, 3. - t * .55)); q.x += (w - .5) * 1.7;
  float a = fb(q * vec2(1.25, .75)), r = 1. - abs(2. * a - 1.), v = smoothstep(.50, 1., r) * .62 + smoothstep(.42, .80, w) * .42;
  vec3 k = mix(vec3(.10, .008, .012), vec3(.62, .05, .012), smoothstep(.05, .38, v)); k = mix(k, vec3(1.05, .19, .012), smoothstep(.30, .58, v)); k = mix(k, vec3(1.45, .55, .05), smoothstep(.56, .82, v)); return mix(k, vec3(1.9, 1.2, .35), smoothstep(.84, 1.04, v)); }
vec3 water(vec2 c, float t){                     // a deep current with light playing in it
  vec2 q = vec2(c.x * 1.35, c.y * .85 - t * 1.05); q.x += .30 * sin(q.y * 1.7 + t * .6) + .12 * sin(c.y * 4. - t * 3.4); float w = fb(q * 1.1); vec2 i = q * 2.2 + w * 1.6; float s = 0.;
  for (int k = 0; k < 3; k++) { float a = t * .55 + float(k) * 1.7; i += vec2(cos(a - i.y * .9), sin(a + i.x * .9)) * .55; s += 1. / (1. + 26. * abs(sin(i.x + float(k)) * cos(i.y * .8))); } s /= 3.;
  vec3 k = mix(vec3(.004, .035, .12), vec3(.01, .20, .52), smoothstep(.25, .75, w)); k += vec3(.10, .62, 1.05) * smoothstep(.10, .5, s) * .95; return k + vec3(.75, .95, 1.) * smoothstep(.40, .78, s) * .8 + vec3(.05, .30, .50) * pw(.5 + .5 * sin(c.y * 3.2 - t * 3.6 + w * 6. + c.x * 1.5), 6.) * .55; }
vec2 site(vec2 i, float t, float quake){ vec2 a = vec2(h(i), h(i + 31.7)); return .17 + .66 * a + .13 * sin(t * .85 + a.yx * 6.3) + quake * .055 * sin(t * (23. + 11. * a) + a.yx * 6.3); }
vec3 earth(vec2 c, float t, float beat){         // plates of rock that drift, and the glow between them
  float quake = smoothstep(.15, .95, sin(t * 1.05) * .7 + sin(t * .43 + 1.) * .5); vec2 q = vec2(c.x * 2.1, c.y * 1.5 - t * .20) + quake * .030 * vec2(sin(t * 41.), sin(t * 53. + 1.)), i = floor(q), f = fract(q), id = vec2(0.), at = vec2(0.); float d = 9., e = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = g + site(i + g, t, quake) - f; float l = dot(o, o); if (l < d) { d = l; at = o; id = i + g; } }
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = g + site(i + g, t, quake) - f; if (dot(o - at, o - at) > .001) e = min(e, dot(.5 * (at + o), normalize(o - at))); }
  float s = h(id + 5.), side = dot(normalize(vec2(s - .5, h(id + 9.) - .5) + .001), -at), tone = .55 + .5 * s + side * .9;       // each plate leans its own way, so it catches the light
  vec3 k = mix(vec3(.012, .013, .020), vec3(.125, .118, .130), clamp(tone * 1.25 - .2, 0., 1.)) * smoothstep(-.02, .10, e); float hot = .5 + .5 * sin(t * 1.1 + s * 6. + c.y * 1.5);
  return k + vec3(1.5, .62, .14) * (smoothstep(.055, .0, e) * (.55 + .8 * hot) + smoothstep(.22, 0., e) * .16 * (.6 + hot)) * (1. + beat + 1.5 * quake); }
vec3 air(vec2 c, float t){                       // ribbons of wind
  float g = t * 1.5 + .95 * sin(t * 1.35), rush = .5 + .5 * cos(t * 1.35); vec2 q = vec2(c.x * 1.6, c.y * .55 - g); float w = fb(q * vec2(1., 1.3)); q.x += (w - .5) * 1.3; float a = q.x * 5.2 + 1.2 * sin(c.y * 1.1 - g * 1.2), s = .5 + .5 * sin(a), z = .5 + .5 * sin(a * 2.3 + w * 7. + 1.);
  vec3 k = mix(vec3(.006, .045, .055), vec3(.04, .24, .22), smoothstep(.3, .8, w)); k += vec3(.26, .86, .68) * pw(s, 11.) * .62; return k + vec3(.9, 1.15, 1.05) * pw(z, 16.) * smoothstep(.35, .7, w) * .9 + vec3(.55, 1., .9) * pw(.5 + .5 * sin(q.x * 9. + 2.), 14.) * pw(.5 + .5 * sin(c.y * 1.3 - g * 3.4 + floor(q.x * 1.43) * 2.1), 5.) * (.35 + 1.2 * rush); }
vec3 ice(vec2 c, float t, float beat){           // a frozen wall: slow plates, light under the ice, and snow blowing past
  vec2 q = vec2(c.x * 1.7, c.y * 1.15 - t * .10), i = floor(q), f = fract(q), id = vec2(0.), at = vec2(0.); float d = 9., e = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = g + site(i + g + 40., t * .35, 0.) - f; float l = dot(o, o); if (l < d) { d = l; at = o; id = i + g; } }
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = g + site(i + g + 40., t * .35, 0.) - f; if (dot(o - at, o - at) > .001) e = min(e, dot(.5 * (at + o), normalize(o - at))); }
  float s = h(id + 45.), side = dot(normalize(vec2(s - .5, h(id + 49.) - .5) + .001), -at), w = fb(q * 1.3 + vec2(t * .12, 5.)), tone = .30 + .5 * s + side * .8 + (w - .5) * .7, deep = 0.; vec2 u = q * 1.6 + at * .7;
  for (int k = 0; k < 2; k++) { float a = t * .3 + float(k) * 2.1; u += vec2(cos(a - u.y), sin(a + u.x)) * .5; deep += 1. / (1. + 22. * abs(sin(u.x + float(k)) * cos(u.y * .8))); }
  vec3 k = mix(vec3(.006, .045, .15), vec3(.05, .30, .62), clamp(tone, 0., 1.)); k = mix(k, vec3(.30, .66, .95), smoothstep(.75, 1.25, tone)) + vec3(.10, .42, .70) * smoothstep(.45, 1.5, deep) * .55;
  k += vec3(.85, 1.1, 1.25) * (smoothstep(.030, .0, e) * .85 + smoothstep(.20, .0, e) * .13) * (1. + beat); for (int j = 0; j < 2; j++) { float n1 = 3.6 + 2.7 * float(j); vec2 m = vec2(c.x * n1 + c.y * 1.6 + sin(c.y * 1.5 + t) * .7 + t * 1.3, c.y * n1 + t * (3.1 + float(j))), mi = floor(m), mf = fract(m) - .5; float z = h(mi + 7. + 9. * float(j)); mf -= (vec2(h(mi), h(mi + 3.)) - .5) * .8; mf.x -= mf.y * .35; k += vec3(1., 1.15, 1.25) * smoothstep(.12 * z + .02, .0, length(mf * vec2(1., .62))) * step(.62, z) * (.95 - .35 * float(j)); }
  return k; }
vec3 smoke(vec2 c, float t){                    // thick rolling billows, lit from above, with embers glowing deep between them
  vec2 q = vec2(c.x * 1.15, c.y * .95 - t * .62); q.x += .22 * sin(c.y * 1.7 - t * 1.1); float w = fb(q * .9 + vec2(t * .10, 2.)); q += (w - .5) * vec2(1.5, 1.1);
  float a = 1. - abs(2. * fb(q * 1.15) - 1.), b = 1. - abs(2. * fb(q * 1.15 + vec2(-.10, .16)) - 1.), d = 1. - abs(2. * fb(q * 2.7 + 4.) - 1.), up = 1. - abs(2. * fb(q * 2.7 + vec2(3.86, 4.22)) - 1.);
  float l = clamp(.40 + (b - a) * 1.9 + (up - d) * .8 + (w - .5) * .9, 0., 1.), deep = smoothstep(.80, .99, a) * smoothstep(.45, .7, d);
  vec3 k = mix(vec3(.016, .013, .026), vec3(.105, .090, .150), smoothstep(.05, .48, l)); k = mix(k, vec3(.40, .355, .54), smoothstep(.42, .82, l)); k = mix(k, vec3(.92, .86, 1.12), smoothstep(.78, 1.05, l));
  return k + vec3(1.35, .30, .03) * deep * (.55 + .45 * sin(t * 1.3 + w * 9.)); }
vec3 nature(vec2 c, float t){                   // leaves drifting past at three depths, over dark moss, with light coming through them
  float w = fb(vec2(c.x * 1.3, c.y - t * .22) + 2.); vec3 k = mix(vec3(.006, .026, .008), vec3(.045, .16, .022), smoothstep(.30, .78, w)); k += vec3(.55, .85, .12) * pw(.5 + .5 * sin(c.x * 5. + w * 9. + sin(c.y * 1.2 - t)), 22.) * .16;
  for (int j = 0; j < 3; j++) { float z = float(j), s = 2.7 - z * .62; vec2 q = vec2(c.x * s + .45 * sin(c.y * 1.2 + t * .8 + z * 2.), c.y * s - t * (.55 + .40 * z)) + z * 7.3, i = floor(q), f = fract(q);
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), id = i + g + z * 31.; float r = h(id + 3.); if (r < .30) continue; vec2 o = f - g - .5 - (vec2(h(id), h(id + 9.)) - .5) * .7; float a = r * 37. + .6 * sin(t * 1.1 + r * 40.), cs = cos(a), sn = sin(a); o = vec2(cs * o.x + sn * o.y, cs * o.y - sn * o.x) / (.50 + .26 * h(id + 5.)); o.y += .16 * o.x * o.x - .05;
      float l = o.x, wide = .40 * max(0., 1. - l * l) * (1. - .28 * l), d = 1. - abs(o.y) / max(wide, .004), m = smoothstep(0., .10, d) * step(abs(l), .995); if (m < .004) continue; float rib = smoothstep(.040, .0, abs(o.y)), v = smoothstep(.34, .5, abs(fract(l * 4.5 - abs(o.y) * 2.6) - .5)) * .5, up = o.y > 0. ? 1. : .62;
      vec3 e = mix(vec3(.030, .15, .018), vec3(.30, .66, .06), clamp(h(id + 21.) * .8 + z * .16, 0., 1.)) * up * (.70 + .45 * d); e = mix(e, vec3(.80, 1.10, .32), clamp(rib * .75 + v * .22, 0., 1.)); k = mix(k, e * (.45 + .32 * z), m); } }
  return k * .74; }
vec3 magma(vec2 c, float t){                    // black crust that drifts and tears open over something bright and slow
  vec2 q = vec2(c.x * 1.0, c.y * .70 - t * .40); q.x += .28 * sin(c.y * 1.3 - t * .55); float w = fb(q * 1.1 + vec2(t * .06, 1.)); q += (w - .5) * vec2(1.7, 1.4);
  float a = 1. - abs(2. * fb(q * 1.05) - 1.), b = 1. - abs(2. * fb(q * 2.3 + 5.) - 1.), g = fb(q * 5.5 + 3.), g2 = fb(q * 5.5 + vec2(3.12, 3.22)), r = a * .74 + b * .26, hot = smoothstep(.71, .97, r + .035 * sin(t * 1.4 + w * 9.));
  vec3 rock = mix(vec3(.010, .007, .010), vec3(.150, .085, .075), clamp(.30 + (g - .5) * 1.1 + (g2 - g) * 4.5, 0., 1.)) * (1.1 - .6 * smoothstep(.55, .75, r)) + vec3(.60, .055, .004) * smoothstep(.54, .80, r) * .75;
  vec3 k = mix(vec3(.90, .11, .006), vec3(1.5, .48, .03), smoothstep(.10, .55, hot)); k = mix(k, vec3(1.9, 1.25, .42), smoothstep(.60, 1., hot)); return mix(rock, k, smoothstep(.0, .20, hot)); }
vec3 sand(vec2 c, float t){                     // dunes with the wind in them: ripples that wander, and grains blowing off the top
  vec2 q = vec2(c.x * .95, c.y * 1.05 - t * .26); float w = fb(q * .8 + 3.), big = fb(q * .85 + vec2(w * 1.5, t * .05)), ph = q.y * 13. + 9. * w + 2.0 * sin(q.x * 2.1 + w * 5.), lit = .42 + (big - .5) * 1.7 + cos(ph) * .15 + pw(.5 + .5 * sin(ph), 3.) * .16 + (h(floor(c * 260.)) - .5) * .06;
  vec3 k = mix(vec3(.055, .022, .008), vec3(.40, .20, .060), clamp(lit * 1.25, 0., 1.)); k = mix(k, vec3(1.02, .70, .32), smoothstep(.55, 1.08, lit));
  for (int j = 0; j < 2; j++) { float z = float(j), s = 7. + 5. * z; vec2 m = vec2(c.x * s * .20 - t * (2.6 + 1.4 * z), c.y * s + sin(c.x * 1.7 + t * 1.3 + z * 2.) * 1.6), i = floor(m), f = fract(m) - .5; float r = h(i + 11. * z); k += vec3(1.10, .78, .40) * pw(max(0., 1. - 2. * abs(f.x)), 1.5) * smoothstep(.05 + .05 * r, .0, abs(f.y + (h(i + 4.) - .5) * .7)) * step(.55, r) * (.34 - .10 * z); }
  float gust = fb(vec2(c.x * .9 - t * 1.5, c.y * 1.6 + .5 * sin(c.x + t)) + 9.); return k + vec3(.95, .68, .34) * smoothstep(.52, .85, gust) * .55; }
vec3 lightning(vec2 c, float t){                // thunderclouds, and bolts that jump down through them
  vec2 q = vec2(c.x * 1.1 - t * .16, c.y * .9 - t * .30); float w = fb(q + 2.), a = fb(q * 1.7 + (w - .5) * 1.6), b = fb(q * 1.7 + (w - .5) * 1.6 + vec2(-.12, .20)), l = clamp(.38 + (a - b) * 2.4 + (w - .5) * 1.1, 0., 1.), glim = 0.; vec3 k = mix(vec3(.006, .008, .030), vec3(.075, .085, .24), l), z = vec3(0.);
  for (int j = 0; j < 3; j++) { float f = float(j), tt = t * (.62 + .13 * f) + f * 3.7, i = floor(tt), e = fract(tt), r = h(vec2(i, f * 7. + 1.)), on = (e < .55 ? 1. - e / .55 : 0.) * (.55 + .45 * step(.4, h(vec2(floor(t * 24.), f + i)))); if (on < .01) continue;
    float at = (r - .5) * 3.4, s = i * 13.7 + f * 5., y = c.y * 1.0, x = c.x - at - (n(vec2(y * 1.3, s)) - .5) * 1.1 - (n(vec2(y * 4.1, s + 3.)) - .5) * .42 - (abs(fract(y * 3.3 + s) - .5) - .25) * .26 - (n(vec2(y * 15., s + 8.)) - .5) * .07, d = abs(x), d2 = abs(x - (n(vec2(y * 3.1, s + 20.)) - .32) * max(0., fract(y * .55 + r) * 1.5 - .3) * .9);
    z += (vec3(1.35, 1.25, .95) * smoothstep(.030, .004, d) + vec3(1.2, .78, .10) * exp(-d * 20.) * .75 + vec3(.22, .26, .95) * exp(-d * 4.5) * .60 + vec3(1.1, .95, .55) * smoothstep(.014, .002, d2) * .8) * on; glim += on * exp(-d * 1.3); }
  return k * (1. + 2.4 * glim) + z; }
vec3 metal(vec2 c, float t, float beat){        // plates of steel that slide over each other, the light running along them, sparks where they rub
  vec2 q = vec2(c.x * 1.25 + c.y * .42, c.y * 1.15 - c.x * .30); float row = floor(q.y), way = mod(row, 2.) < 1. ? 1. : -1., x = q.x * .78 + way * (t * .34 + .22 * sin(t * .9 + row)) + h(vec2(row, 3.)) * 5., id = floor(x); vec2 f = vec2(fract(x), fract(q.y)), g = vec2(min(f.x, 1. - f.x) / .78, min(f.y, 1. - f.y)); float e = min(g.x, g.y), s = h(vec2(id, row)), brush = n(vec2(q.x * 2.2 + s * 9., q.y * 95.)) * .6 + n(vec2(q.x * 6., q.y * 210. + s * 7.)) * .4;
  float run = q.x * .55 - q.y * .35 - t * .85 + s * .35, gl = pw(.5 + .5 * sin(run * 2.4), 9.) + .5 * pw(.5 + .5 * sin(run * 5.7 + 1.), 16.), tone = .30 + .26 * s + .16 * (f.y - .5) + (brush - .5) * .26;
  vec3 k = mix(vec3(.012, .017, .028), vec3(.20, .24, .30), clamp(tone, 0., 1.)) + vec3(.62, .72, .86) * gl * (.35 + .9 * brush) * .75; k += vec3(.55, .64, .76) * smoothstep(.075, .045, e) * smoothstep(.022, .040, e) * (.35 + .8 * (f.y > .5 ? 1. : .25)); k *= .10 + .90 * smoothstep(.006, .030, e);
  vec2 rv = vec2(g.x, g.y) - .13; float d = length(rv); k = mix(k, mix(vec3(.05, .06, .08), vec3(.80, .88, 1.), clamp(.5 + (rv.y * (f.y < .5 ? -1. : 1.) - rv.x * .5) * 12., 0., 1.)), smoothstep(.045, .034, d));
  float hot = smoothstep(.40, .75, n(vec2(q.x * 1.3 - way * t * 1.1, row * 3. + t * .7))); k += vec3(1.5, .72, .12) * smoothstep(.020, .0, g.y) * hot * (1.2 + beat); for (int j = 0; j < 2; j++) { vec2 m = vec2(c.x * 5. - t * (1.6 + float(j)) + float(j) * 9., c.y * 4. + t * (2.6 - .6 * float(j))), mi = floor(m), mf = fract(m) - .5; float z = h(mi + 13. * float(j)); mf -= (vec2(h(mi + 2.), h(mi + 5.)) - .5) * .7; mf = vec2(mf.x + mf.y * .6, mf.y); k += vec3(1.7, .95, .28) * step(.80, z) * smoothstep(.040, .0, abs(mf.x)) * smoothstep(.26, .0, abs(mf.y)); }
  return k; }
vec3 robot(vec2 c, float t){                    // panels of dark steel with circuits in them, light running along the lines, blocks that drift up
  vec2 q = c * 2.1 + vec2(t * .10, -t * .16), i = floor(q), f = fract(q); float s = h(i), e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); vec3 k = mix(vec3(.010, .020, .032), vec3(.060, .105, .150), s * .6 + .4 * f.y) * (.75 + .5 * n(q * 5.)); k += vec3(.10, .17, .23) * smoothstep(.045, .02, e) * step(.5, f.y + .2 * f.x); k *= smoothstep(.0, .018, e) * .85 + .15;
  for (int j = 0; j < 2; j++) { vec2 g = c * (5.2 + 4.1 * float(j)) + vec2(t * .22, -t * .35) + float(j) * 7., gi = floor(g), gf = abs(fract(g) - .5); float r = h(gi + 3.), r2 = h(gi + 11.), d = r < .5 ? gf.y : gf.x, turn = r2 > .72 ? 1. : 0., line = max(smoothstep(.060, .025, d), turn * smoothstep(.060, .025, r < .5 ? gf.x : gf.y)), run = pw(.5 + .5 * sin((gi.x + gi.y) * .9 + (r < .5 ? fract(g.x) : fract(g.y)) * .9 - t * (3.2 - float(j))), 10.), dot1 = smoothstep(.16, .11, length(gf)) * step(.86, r2); float on = step(.42, h(floor(gi * .5) * .37 + 5.)); k += (vec3(.01, .13, .19) * line + vec3(.30, 1.20, 1.55) * line * run + vec3(.06, .40, .54) * dot1 + vec3(.0, .055, .09) * smoothstep(.40, .0, d)) * on * (1. - .35 * float(j)); }
  for (int j = 0; j < 2; j++) { vec2 m = vec2(c.x * 3.2 + float(j) * 5. + .3 * sin(t + float(j)), c.y * 3. - t * (1.1 + .5 * float(j))), mi = floor(m), mf = fract(m) - .5; float z = h(mi + 17. * float(j)), a = t * (z - .5) * 3.; mf -= (vec2(h(mi + 2.), h(mi + 5.)) - .5) * .6; mf = mat2(cos(a), -sin(a), sin(a), cos(a)) * mf; float b = max(abs(mf.x), abs(mf.y)), w = .05 + .06 * h(mi + 8.); k += step(.80, z) * (mix(vec3(.25, 1.1, 1.5), vec3(1.5, .75, .10), step(.94, z)) * smoothstep(w, w - .02, b) + vec3(.03, .20, .30) * smoothstep(w * 3., 0., b)); }
  return k; }
vec3 shadow(vec2 c, float t){                   // black ink that pulls itself into strands, violet light along the edges, and now and then a pair of red eyes
  vec2 q = vec2(c.x * .95, c.y * .85 + t * .30); q += .28 * vec2(sin(c.y * 1.9 + t * .8), cos(c.x * 1.6 - t * .6)); float w = fb(q * .9 + vec2(3., t * .13)), w2 = fb(q * .9 + vec2(-t * .11, 8.)); q += (vec2(w, w2) - .5) * 2.1;
  float a = fb(q * 1.25), b = fb(q * 1.25 + vec2(-.09, .15)), s = 1. - abs(2. * a - 1.), f = 1. - abs(2. * fb(q * 2.9 + 5.) - 1.), l = clamp(.30 + (b - a) * 2.6 + (w - .5) * .8, 0., 1.);
  vec3 k = mix(vec3(.006, .003, .014), vec3(.050, .022, .120), smoothstep(.1, .6, l)); k = mix(k, vec3(.20, .085, .50), smoothstep(.55, .95, l)); k += vec3(.75, .30, 2.0) * smoothstep(.86, .985, s) * (.25 + .75 * f) * (.6 + .4 * sin(t * 1.2 + w * 9.)) + vec3(.35, .12, .95) * smoothstep(.90, 1., f) * .45;
  vec2 g = vec2(c.x * 1.5, c.y * 1.7), i = floor(g), e = fract(g) - .5; float z = h(i + 3.), on = step(.72, z), wake = sin(t * (.35 + .3 * h(i + 9.)) + z * 40.), open = smoothstep(.25, .45, wake) * (1. - .95 * smoothstep(.96, 1., sin(t * 1.9 + z * 70.))); e += (vec2(h(i + 5.), h(i + 7.)) - .5) * .5; e.x = abs(e.x) - .075; float y = e.y - e.x * .45, d = length(vec2(e.x * 21., y * 40. / max(open, .15))), gl = max(0., 1. - length(vec2(e.x, y)) * 7.); k += on * open * (vec3(3.2, .35, .16) * (1. - smoothstep(.6, 1., d)) + vec3(1.2, .05, .03) * gl * gl * .5);
  return k; }
void main(){
  vec2 p = vP + uLook; float r = length(p) + .0001, t = uT, lr = log(r + .10);
  float turn = uSpin + lr * 1.15 + .10 * sin(lr * 5. - t * .7), cs = cos(turn), sn = sin(turn); vec2 d = mat2(cs, sn, -sn, cs) * p / r;      // everything winds up toward the middle
  float edge = (n(p * 2.3 + t * .35) - .5) * .55 + (n(p * 6. - t * .5) - .5) * .20;
  vec4 a = vec4(d.x + d.y, d.y - d.x, -d.x - d.y, d.x - d.y) * .72 + uPow + vec4(edge, -edge, edge, -edge) * .7;                        // main menu: four arms
  float x = p.x - .12 * sin(p.y * 2.1 + t * .8) + (n(vec2(p.y * 3.1 - t * 1.3, t * .5)) - .5) * .34 + (n(vec2(p.y * 11. + t * 2., t)) - .5) * .12; vec4 b = uL * -x * 2.2 + uR * x * 2.2 - (1. - max(uL, uR)) * 6.;      // choosing: left against right
  vec4 s = mix(a, b, uDuel); float top = max(max(s.x, s.y), max(s.z, s.w)), sec = s.x == top ? max(s.y, max(s.z, s.w)) : s.y == top ? max(s.x, max(s.z, s.w)) : s.z == top ? max(s.x, max(s.y, s.w)) : max(s.x, max(s.y, s.z));
  float m[${MORE}]; for (int k = 0; k < ${MORE}; k++) { vec2 e = uMore[k]; m[k] = mix(-9., e.x * -x * 2.2 + e.y * x * 2.2 - (1. - max(e.x, e.y)) * 6., uDuel); sec = m[k] > top ? top : max(sec, m[k]); top = max(top, m[k]); }
  vec4 w = exp((s - top) * 15.); float all = w.x + w.y + w.z + w.w; for (int k = 0; k < ${MORE}; k++) { m[k] = exp((m[k] - top) * 15.); all += m[k]; } w /= all; float seam = smoothstep(.30, 0., top - sec);
  vec2 across = vec2(d.y - d.x, d.x + d.y) * .72, v = mix(vec2(0., -lr * 1.9), vec2(p.x * 1.25, p.y * .95), uDuel); float into = mix(1., .8, uDuel); vec3 c = vec3(0.);
  #define ARM(k, s) vec2(mix(k, v.x, uDuel), v.y * mix(s, 1., uDuel))
  if (w.x > .01) c += w.x * fire(ARM(across.x, -1.), t * into); if (w.y > .01) c += w.y * water(ARM(across.y, 1.) + 4., t * into); if (w.z > .01) c += w.z * earth(ARM(-across.x, 1.) + 9., t * into, seam); if (w.w > .01) c += w.w * air(ARM(-across.y, -1.) + 13., t * into); float o = 1. / all;
  if (m[0] * o > .01) c += m[0] * o * ice(v + 21., t * into, seam); if (m[1] * o > .01) c += m[1] * o * smoke(v + 27., t * into); if (m[2] * o > .01) c += m[2] * o * nature(v + 33., t * into); if (m[3] * o > .01) c += m[3] * o * magma(v + 39., t * into); if (m[4] * o > .01) c += m[4] * o * sand(v + 45., t * into); if (m[5] * o > .01) c += m[5] * o * lightning(v, t * into); if (m[6] * o > .01) c += m[6] * o * metal(v + 51., t * into, seam); if (m[7] * o > .01) c += m[7] * o * robot(v + 57., t * into); if (m[8] * o > .01) c += m[8] * o * shadow(v + 63., t * into);
  float line = pw(seam, mix(9., 4., uDuel)) * (.35 + .75 * n(vec2(lr * 7. + p.y * 3. * uDuel - t * 2.2, r * 2.))); c += vec3(1.25, 1.1, .92) * line * mix(smoothstep(.2, .8, r) * .9, 1.15, uDuel);        // where two of them meet it sparks
  c += vec3(1.3, .95, .6) * (.022 / (r * r + .03)) * (1. - uDuel) * (.8 + .2 * sin(t * 1.7)) + c * uBurst * 1.6;                              // the hot middle
  c *= mix(.92, .5, smoothstep(.8, 2.2, r)); gl_FragColor = vec4(sqrt(clamp(c * .3333, 0., 1.)), 1.); }`;
export class Storm {
  constructor(renderer, small) {
    this.r = renderer; this.scale = small ? .5 : .7; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.back = new THREE.Scene(); this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.u = { uT: { value: 0 }, uDuel: { value: 0 }, uBurst: { value: 0 }, uSpin: { value: 0 }, uPow: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector4(1, 0, 0, 0) }, uR: { value: new THREE.Vector4(0, 1, 0, 0) }, uLook: { value: new THREE.Vector2() }, uMore: { value: Array.from({ length: MORE }, () => new THREE.Vector2()) }, uA: { value: new THREE.Vector2(1, 1) } };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vP; uniform vec2 uA; void main(){ vP = position.xy * uA; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false })); quad.frustumCulled = false; this.back.add(quad);
    // the picture of it, right behind everything else in the menu
    this.show = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { tD: { value: this.rt.texture }, uDim: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D tD; uniform float uDim; void main(){ vec3 c = texture2D(tD, vUv).rgb; gl_FragColor = vec4(c * c * 3. * uDim, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', depthTest: false, depthWrite: false })); this.show.frustumCulled = false; this.show.renderOrder = -10;
    this.pow = [0, 0, 0, 0]; this.want = [0, 0, 0, 0]; this.duel = 0; this.wantDuel = 0; this.L = ALL.map((_, i) => +(i === 0)); this.R = ALL.map((_, i) => +(i === 1)); this.wantL = [...this.L]; this.wantR = [...this.R]; this.burst = 0; this.t = 20; this.look = [0, 0];
  }
  resize(w, h) { this.w = w; this.h = h; this.rt.setSize(Math.max(8, Math.round(w * this.scale)), Math.max(8, Math.round(h * this.scale))); const m = Math.min(w, h); this.u.uA.value.set(w / m, h / m); }
  /** One element swells, the others make room. null: all the same. */
  surge(el, k = .5) { this.want = ORDER.map(e => el ? (e === el ? k : -k * .3) : 0); }
  /** Two elements against each other, or all four again (null). */
  versus(l, r) { this.wantDuel = l ? 1 : 0; if (!l) return; this.wantL = ALL.map(e => +(e === l)); this.wantR = ALL.map(e => +(e === (r || l))); }
  tick(dt, calm) {
    const k = r => 1 - Math.exp(-r * dt), ease = (a, b, q) => a.forEach((v, i) => { a[i] += (b[i] - v) * q; }); ease(this.pow, this.want, k(5)); ease(this.L, this.wantL, k(6)); ease(this.R, this.wantR, k(6)); this.duel += (this.wantDuel - this.duel) * k(4.5); this.burst *= Math.exp(-3.2 * dt); this.t += dt * (calm ? .15 : .58);
    const u = this.u; u.uT.value = this.t; u.uSpin.value = this.t * .09; u.uDuel.value = this.duel; u.uBurst.value = this.burst; u.uPow.value.fromArray(this.pow); u.uL.value.fromArray(this.L); u.uR.value.fromArray(this.R); u.uMore.value.forEach((v, i) => v.set(this.L[4 + i], this.R[4 + i])); u.uLook.value.set(...this.look);
  }
  draw() { const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(this.back, this.cam); r.setRenderTarget(was); }
}
