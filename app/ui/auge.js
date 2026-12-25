// Das Auge von IRIS: zeigt, ob sie zuhört, denkt oder handelt, und schaut dorthin, wo gerade etwas passiert.
import { lerp } from './hand/filter.js';
export class Auge {
  constructor(c) { this.g = c.getContext('2d'); this.c = c; this.stand = 'ruhe'; this.dreh = 0; this.pup = 0.36; this.bx = this.by = 0; this.f = Array.from({ length: 150 }, (_, i) => ({ w: (i / 150) * Math.PI * 2 + Math.random() * 0.04, l: 0.72 + Math.random() * 0.28, p: Math.random() * 7, d: 0.6 + Math.random() * 1.5 })); this.lid = 0; this.zu = 1; this.naechst = 3; }
  /** Lider gehen gerade auf oder zu: dann jedes Bild zeichnen */
  get bewegt() { return Math.abs(this.zu - (this.schlaeft || this.ruht ? 1 : 0)) > 0.004; }
  zeichne(dt, t, pegel, blick) {
    const { g } = this, W = this.c.width, R = W * 0.40, denkt = this.stand === 'denkt', hoert = this.stand === 'hoert', handelt = this.stand === 'handelt'; this.dreh += dt * (denkt ? 1.9 : handelt ? 0.5 : 0.06);
    const ziel = hoert ? 0.34 + pegel * 0.3 : denkt ? 0.24 + 0.05 * Math.sin(t * 5) : 0.36 + 0.015 * Math.sin(t); this.pup += (ziel - this.pup) * Math.min(1, dt * 14); this.bx += (blick[0] * R * 0.16 - this.bx) * Math.min(1, dt * 7); this.by += (blick[1] * R * 0.16 - this.by) * Math.min(1, dt * 7);
    const ruht = this.schlaeft || this.ruht; if (ruht) this.naechst = Math.max(this.naechst, 2.5); this.zu += ((ruht ? 1 : 0) - this.zu) * Math.min(1, dt * (ruht ? 7 : 11)); if (!ruht && (this.naechst -= dt) < 0) { this.lid = 1; this.naechst = 3 + Math.random() * 5; } this.lid = Math.max(0, this.lid - dt * 5.5); const zu = Math.max(this.zu, Math.sin(this.lid * Math.PI));
    g.clearRect(0, 0, W, W); g.save(); g.translate(W / 2, W / 2); g.beginPath(); g.arc(0, 0, R * 1.08, 0, 7); g.fillStyle = 'rgba(8,11,20,.94)'; g.fill(); g.clip(); g.save(); g.translate(this.bx, this.by);
    const r0 = R * this.pup; g.lineCap = 'round'; for (const [i, f] of this.f.entries()) { const w = f.w + this.dreh * (i % 3 === 0 ? 1 : 0.7), wackel = hoert ? pegel * 0.16 * Math.sin(t * 13 + f.p) : 0.02 * Math.sin(t * 1.5 + f.p), r1 = R * Math.min(0.99, f.l * 0.98 + wackel), c = Math.cos(w), s = Math.sin(w), m = lerp(r0, r1, 0.42);
      g.lineWidth = f.d * W / 220; g.strokeStyle = `rgba(255,${116 + (i % 5) * 14},${56 + (i % 4) * 14},.9)`; g.beginPath(); g.moveTo(c * r0, s * r0); g.lineTo(c * m, s * m); g.stroke(); g.strokeStyle = `rgba(${150 + (i % 4) * 14},${190 + (i % 3) * 14},255,${0.55 + 0.4 * f.l})`; g.beginPath(); g.moveTo(c * m, s * m); g.lineTo(c * r1, s * r1); g.stroke(); }
    g.fillStyle = '#04060b'; g.beginPath(); g.arc(0, 0, r0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(-R * 0.17, -R * 0.2, R * 0.07, 0, 7); g.fill(); g.restore(); if (zu > 0.004) this.#lider(R * 1.08, zu, t); g.restore();
  }
  /** Ober- und Unterlid treffen sich in einem Bogen unter der Mitte. Zu ist nur der Bogen mit Wimpern zu sehen, er atmet leise. */
  #lider(R, zu, t) {
    const { g } = this, bogen = (e, m) => { g.moveTo(-R, e); g.quadraticCurveTo(0, 2 * m - e, R, e); }, E = 0.02 * R, M = 0.4 * R, oE = lerp(-R, E, zu), oM = lerp(-R * 1.05, M, zu), uE = lerp(R, E, zu), uM = lerp(R * 1.05, M, zu);
    const haut = g.createLinearGradient(0, -R, 0, R); haut.addColorStop(0, '#2b3858'); haut.addColorStop(0.62, '#1a2239'); haut.addColorStop(1, '#10162a'); g.fillStyle = haut;
    g.beginPath(); bogen(uE, uM); g.lineTo(R, R * 1.1); g.lineTo(-R, R * 1.1); g.fill(); g.beginPath(); bogen(oE, oM); g.lineTo(R, -R * 1.1); g.lineTo(-R, -R * 1.1); g.fill();
    const nah = Math.max(0, (zu - 0.55) / 0.45), atem = this.schlaeft ? 0.8 : 0.82 + 0.18 * Math.sin(t * 1.3); g.lineCap = 'round'; g.strokeStyle = g.shadowColor = '#ff7438';
    g.globalAlpha = Math.min(1, zu * 3) * atem; g.lineWidth = R * 0.085; g.shadowBlur = this.schlaeft ? 0 : R * 0.28 * nah * atem; const k = lerp(1, 0.74, nah), eK = oM - (oM - oE) * k * k; g.beginPath(); g.moveTo(-k * R, eK); g.quadraticCurveTo(0, 2 * oM - eK, k * R, eK); g.stroke();
    if (nah > 0) { g.shadowBlur = 0; g.globalAlpha = nah * atem; g.lineWidth = R * 0.065; g.beginPath(); for (const x of [-0.62, -0.33, 0, 0.33, 0.62]) { const y = oM - (oM - oE) * x * x, l = R * 0.27 * nah * (1 - 0.45 * Math.abs(x)); g.moveTo(x * R, y); g.quadraticCurveTo(x * R + l * x * 0.35, y + l * 0.65, x * R + l * x * 1.05, y + l); } g.stroke(); }
    g.globalAlpha = 0.5 * zu; g.shadowBlur = 0; g.strokeStyle = '#a9c9ff'; g.lineWidth = R * 0.035; g.beginPath(); g.arc(0, 0, R * 0.98, 0, 7); g.stroke(); g.globalAlpha = 1;
  }
}
const KNOCHEN = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
/** Kleines Kamerabild ohne Bild: nur die erkannten Hände und ob sie am Rand verschwinden */
export function sicht(c, haende, aktiv, t) {
  const g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; const rand = [0, 0, 0, 0];
  haende.forEach((h, i) => { if (!h.da || !h.lm || t - h.t > 0.35) return; const L = h.lm, X = (k) => (1 - L[k * 3]) * W, Y = (k) => L[k * 3 + 1] * H; g.strokeStyle = i === aktiv ? '#ff7438' : '#a9c9ff'; g.lineWidth = 7; for (const k of KNOCHEN) { g.beginPath(); k.forEach((p, n) => (n ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p)))); g.stroke(); } for (const k of [0, 8, 12, 9]) { rand[0] ||= X(k) < W * 0.05; rand[1] ||= X(k) > W * 0.95; rand[2] ||= Y(k) < H * 0.05; rand[3] ||= Y(k) > H * 0.95; } });
  g.fillStyle = '#ff7438'; if (rand[0]) g.fillRect(0, 0, 8, H); if (rand[1]) g.fillRect(W - 8, 0, 8, H); if (rand[2]) g.fillRect(0, 0, W, 8); if (rand[3]) g.fillRect(0, H - 8, W, 8); return rand.some(Boolean);
}
