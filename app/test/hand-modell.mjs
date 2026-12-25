// Simulierte 3D-Hand vor einer Lochkamera, mit Messrauschen. Liefert dieselbe Form wie die Handerkennung.
let seed = 11; export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), nor = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd()), F = .816; export const ASP = 16 / 9;
const M = [[.028, .088, .045, .025, .022], [.004, .092, .05, .03, .024], [-.018, .086, .046, .028, .024], [-.038, .075, .036, .021, .021]];     // x, Höhe des Knöchels, drei Glieder
/** beug: Beugung je Finger (rad: Grundgelenk, Mittelgelenk), kipp: ganze Hand nach vorn, pos: Handgelenk in m (z: Abstand Kamera) */
export function hand({ beug, kipp = 0, pos, spreiz = 0, kneif = 0, dreh = 0, roll = 0 }) {
  const P = [[0, 0, 0], [.03, .02, .01], [.05, .045, .015], [.045, .07, .025], [.025, .08, .035]];
  M.forEach(([x, y, ...l], f) => { let p = [x, y, 0], w = beug[f][0]; P.push([...p]); l.forEach((len, k) => { p = [p[0] + len * Math.sin(spreiz * (f === 0 ? 1 : f === 1 ? -1 : 0)), p[1] + len * Math.cos(w), p[2] + len * Math.sin(w)]; P.push([...p]); w += k === 0 ? beug[f][1] : beug[f][1] * .6; }); });
  if (kneif) for (const [i, k] of [[2, .15], [3, .5], [4, .88]]) P[i] = P[i].map((v, n) => v + (P[8][n] - v) * kneif * k);      // Daumen geht zur Zeigefingerspitze
  const c = Math.cos(kipp), s = Math.sin(kipp); const cd = Math.cos(dreh), sd = Math.sin(dreh), cr = Math.cos(roll), sr = Math.sin(roll);      // dreh: um die Längsachse (pi = Handrücken zur Kamera), roll: Finger zur Seite
  return P.map(([x, y, z]) => [x * cd + z * sd, y, z * cd - x * sd]).map(([x, y, z]) => [x, y * c - z * s, y * s + z * c]).map(([x, y, z]) => [x * cr - y * sr + pos[0], x * sr + y * cr + pos[1], pos[2] - z]);
}
export const CURL = [1.3, 1.6];
export function messen(P, rausch = .015) {
  const lm = new Float32Array(63), w = new Float32Array(63), palm = F * .09 / P[0][2], c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k] / 21, 0)), g = [nor() * .5 * rausch * palm, nor() * .5 * rausch * palm];
  P.forEach((p, i) => { lm[i * 3] = 1 - (.5 + (F * p[0] / p[2] + nor() * rausch * palm + g[0]) / ASP); lm[i * 3 + 1] = .5 - F * p[1] / p[2] + nor() * rausch * palm + g[1]; w[i * 3] = -(p[0] - c[0]) + nor() * rausch * .09; w[i * 3 + 1] = -(p[1] - c[1]) + nor() * rausch * .09; w[i * 3 + 2] = p[2] - c[2] + nor() * rausch * .15; }); return { lm, world: w, side: 'Left', score: .95 };
}
export const ZEIG = (o = {}) => ({ beug: [[o.b ?? .5, .15], CURL, CURL, CURL], pos: [.05, -.05, .42], ...o });
const ALLE = (b, o) => ({ beug: b, pos: [.05, -.05, .42], ...o }), GERADE = [.1, .1];
export const OFFEN = (o) => ALLE([GERADE, GERADE, GERADE, GERADE], o), FAUST = (o) => ALLE([CURL, CURL, CURL, CURL], o), ZWEI = (o) => ({ ...ALLE([GERADE, GERADE, CURL, CURL], o), spreiz: .3 });
export const haltung = (q) => hand(q);
/** Daumen und Zeigefinger tippen zusammen, Dauer d */
export const tippHub = (t, d) => { const k = t < 0 || t > d ? 0 : Math.sin((Math.PI * t) / d) ** 2; return { beug: [[.4 + .55 * k, .15 + .7 * k], CURL, CURL, CURL], kneif: .75 * k }; };
