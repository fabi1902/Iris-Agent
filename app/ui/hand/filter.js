// One-Euro-Filter: ruhig bei langsamen, direkt bei schnellen Bewegungen.
const alpha = (cutoff, dt) => { const r = 2 * Math.PI * cutoff * dt; return r / (r + 1); };

export class OneEuro {
  constructor(minCutoff = 1, beta = 0.05, dCutoff = 1) { Object.assign(this, { minCutoff, beta, dCutoff }); this.reset(); }
  reset() { this.x = null; this.dx = 0; }
  next(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    dt = Math.min(Math.max(dt, 1e-3), 0.25);
    this.dx += alpha(this.dCutoff, dt) * ((v - this.x) / dt - this.dx);
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt) * (v - this.x);
    return this.x;
  }
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Bildratenunabhängiges Annähern: rate = 1/Zeitkonstante. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
