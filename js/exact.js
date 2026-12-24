// Sine, cosine and friends that give exactly the same answer in every browser. The built-in ones may differ in the last digit,
// and in an online fight both computers work out the same fight on their own: one different digit, and they would drift apart.
const P1 = 1.5707963267341256, P2 = 6.077100506506192e-11;      // half of pi, in two parts
const ks = (x, z) => x + x * z * (-.16666666666666632 + z * (.00833333333332249 + z * (-.0001984126982985795 + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10)))));
const kc = z => 1 - z * .5 + z * z * (.0416666666666666 + z * (-.001388888888887411 + z * (2.480158728947673e-5 + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11)))));
const turn = (x, q) => { const n = Math.round(x / 1.5707963267948966), r = x - n * P1 - n * P2, z = r * r, k = ((n + q) % 4 + 4) % 4; return k === 0 ? ks(r, z) : k === 1 ? kc(z) : k === 2 ? -ks(r, z) : -kc(z); };
export const sin = x => turn(x, 0), cos = x => turn(x, 1), hypot = (a, b) => Math.sqrt(a * a + b * b);
/** The angle whose tangent is x, for x from 0 to 1. */
function atan01(x) {
  let base = 0; if (x > .4142135623730951) { base = .7853981633974483; x = (x - 1) / (x + 1); } const z = x * x; let s = 0;
  for (let n = 41; n >= 1; n -= 2) s = 1 / n - z * s; return base + x * s;
}
export function atan2(y, x) {
  const ax = Math.abs(x), ay = Math.abs(y); if (ax === 0 && ay === 0) return 0; let a = ay <= ax ? atan01(ay / ax) : 1.5707963267948966 - atan01(ax / ay); if (x < 0) a = Math.PI - a; return y < 0 ? -a : a;
}
export const sq = x => x * x, cube = x => x * x * x;
