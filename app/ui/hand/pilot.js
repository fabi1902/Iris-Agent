// Ein Worker je Hand. Jeder bekommt einen Bildausschnitt, der der Hand vorausfliegt: Im Ausschnitt steht sie fast still
// und ist groß. Dadurch reißt die Erkennung auch bei schnellen, unscharfen Bewegungen kaum ab.
const PALM = [0, 5, 9, 13, 17];
const OUT = 320;                    // Kantenlänge des Ausschnitts für das Modell

const CHECK = 700;                   // ms zwischen zwei Prüfungen einer verdächtigen Hand

export class HandPilot {
  face = null;                       // {x, y, r} in Kamerapixeln
  aktiv = () => false;               // steuert diese Hand gerade?
  held = () => false;                // hält diese Hand gerade etwas fest?
  sparsam = 0;                       // ms Pause zwischen Suchläufen, solange die andere Hand sicher verfolgt wird (spart Rechenzeit)
  restart = null;                    // (slot) => Worker neu aufsetzen
  /** onResult(slot, hand | null, t, ms); hand: { lm (Vollbild 0..1), world, side, score } */
  constructor(workers, onResult, sucher) {
    this.onResult = onResult; if (sucher) { const S = (this.sucher = { worker: sucher, busy: false, sent: 0, step: 0 }); worker_on(S, (m) => this.#gefunden(S, m), () => {}); }
    this.slots = workers.map((worker, i) => ({ i, worker, busy: false, lock: false, misses: 0, step: i, x: 0, y: 0, vx: 0, vy: 0, size: 0, t: 0, since: 0, checked: 0, doubt: 0, errors: 0 }));
    for (const s of this.slots) worker_on(s, (m) => this.#done(s, m), () => { if (s.errors >= 3) { s.errors = 0; s.busy = true; this.restart?.(s.i); } });
  }

  tausche(i, worker) { const s = this.slots[i]; s.worker = worker; s.busy = false; s.errors = 0; s.crop = null; worker_on(s, (m) => this.#done(s, m), () => { if (s.errors >= 3) { s.errors = 0; this.restart?.(s.i); } }); }
  #predict(s, t) { const dt = Math.min(0.12, (t - s.t) / 1000); return [s.x + s.vx * dt, s.y + s.vy * dt]; }

  /**
   * Das Handmodell verfolgt, was es einmal hat, und merkt oft nicht, wenn die Hand weg ist („Geisterhand“). Verdächtig sind
   * unsichere, stillstehende Hände und solche am Bildrand oder auf dem Gesicht. Die muss der Handflächen-Finder neu bestätigen.
   */
  #suspicious(s, t) {
    if (t - s.checked < CHECK || this.held(s.i)) return false;
    const f = this.face, edge = s.y > this.H * 0.9 || s.y < this.H * 0.06 || s.x < this.W * 0.05 || s.x > this.W * 0.95;
    return s.doubt > 0 || s.score < 0.8 || edge || (f && Math.hypot(s.x - f.x, s.y - f.y) < f.r) || (s.still > 1500 && t - s.checked > 2500);
  }

  /** Dritter Sucher: Hängen beide Verfolger an ruhenden Händen oder Trugbildern, übernimmt er die Suche nach der Hand, die sich gerade hebt. */
  #suche(source, W, H, t) {
    const S = this.sucher, frei = this.slots.filter((s) => !(s.size && s.misses < 5)); if (!S || S.busy || t - S.sent < (frei.length === 2 ? 60 : 100) || this.slots.every((s) => this.aktiv(s.i) || this.held(s.i))) return;
    const [x, y, side] = KACHELN(W, H)[S.step++ % 10], sx = Math.round(x - side / 2), sy = Math.round(y - side / 2), mask = []; for (const o of this.slots) if (o.size && o.misses < 5) { const [mx, my] = this.#predict(o, t), r = o.size * 0.62; mask.push([(mx - r - sx) / side, (my - r - sy) / side, (2 * r) / side]); }
    S.busy = true; S.sent = t; S.crop = { sx, sy, side: Math.round(side) }; createImageBitmap(source, sx, sy, S.crop.side, S.crop.side, { resizeWidth: OUT, resizeHeight: OUT, resizeQuality: 'medium' }).then((bitmap) => S.worker.postMessage({ type: 'frame', bitmap, t, mask, check: true }, [bitmap]), () => (S.busy = false));
  }
  #gefunden(S, m) {
    S.busy = false; const h = m.hands?.[0]; if (!h || h.score < 0.7) return; const { sx, sy, side } = S.crop; let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of PALM) { x += (sx + h.lm[i * 3] * side) / 5; y += (sy + h.lm[i * 3 + 1] * side) / 5; } for (let i = 0; i < 21; i++) { const a = h.lm[i * 3] * side, b = h.lm[i * 3 + 1] * side; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const size = Math.max(x1 - x0, y1 - y0); if (size < 40 || this.slots.some((o) => o.size && o.misses < 5 && Math.hypot(o.x - x, o.y - y) < Math.max(size, o.size) * 0.5)) return;
    const s = this.slots.filter((s) => !this.aktiv(s.i) && !this.held(s.i) && (!s.size || s.misses >= 5 || s.still > 500)).sort((a, b) => (a.size && a.misses < 5 ? 1 : 0) - (b.size && b.misses < 5 ? 1 : 0) || b.still - a.still)[0]; if (!s) return;
    Object.assign(s, { x, y, ax: x, ay: y, vx: 0, vy: 0, size, t: m.t, misses: 0, moved: m.t, still: 0, doubt: 0, lock: true, neu: true, crop: null });      // crop null: Ergebnis des alten Ausschnitts verwerfen
  }

  frame(source, W, H, t) {
    this.W = W; this.H = H; this.#suche(source, W, H, t);
    // Lange keine Hand: Verfolger abwechselnd frisch aufsetzen, falls sich einer verrannt hat
    if (this.slots.some((s) => s.size && s.misses < 5)) this.leer = t; else if (t - (this.leer ??= t) > 15000 && this.restart) { this.leer = t; this.dran = 1 - (this.dran ?? 1); this.restart(this.dran); }
    for (const s of this.slots) {
      if (s.busy) { if (t - s.sent > 4000 && this.restart) { s.sent = t; this.restart(s.i); } continue; }
      let x, y, side;
      if (s.size && s.misses < 5) {
        [x, y] = this.#predict(s, t);
        side = Math.min(H * 1.15, Math.max(140, s.size * (2.1 + 0.55 * s.misses) + Math.hypot(s.vx, s.vy) * 0.03));
      } else {                       // Suche: überlappende Kacheln, beide Worker an verschiedenen Stellen
        s.lock = false; s.size = 0; const other = this.slots[1 - s.i]; if (this.sparsam && other?.lock && !other.misses && t - (s.sent ?? 0) < this.sparsam) continue;
        [x, y, side] = KACHELN(W, H)[(s.step++ + s.i * 5) % 10];
      }
      const o = this.slots[1 - s.i], sx = Math.round(x - side / 2), sy = Math.round(y - side / 2);
      side = Math.round(side);
      // Die andere Hand abdecken, damit nicht beide Worker dieselbe verfolgen
      let mask = null;
      if (o?.size && o.misses < 5) { const [mx, my] = this.#predict(o, t), r = o.size * 0.62, far = Math.hypot(mx - x, my - y); if (!s.size || far > (o.size + s.size) * 0.5) mask = [(mx - r - sx) / side, (my - r - sy) / side, (2 * r) / side]; }
      const check = !!s.size && s.misses === 0 && this.#suspicious(s, t); if (check) s.checked = t; const neu = check || !!s.neu || !s.size; s.neu = false;      // beim Suchen immer frisch hinsehen, nie alten Spuren nachlaufen
      s.busy = true; s.sent = t; s.crop = { sx, sy, side, t, check };
      createImageBitmap(source, sx, sy, side, side, { resizeWidth: OUT, resizeHeight: OUT, resizeQuality: 'medium' })
        .then((bitmap) => s.worker.postMessage({ type: 'frame', bitmap, t, mask: mask && [mask], check: neu }, [bitmap]), () => (s.busy = false));
    }
  }

  #done(s, m) {
    s.busy = false; s.errors = 0; this.hell = m.hell ?? this.hell;
    if (m.type !== 'result' || !s.crop) return;
    const { sx, sy, side } = s.crop, h = m.hands[0], { W, H } = this;
    let hand = null;
    // Zweimal nicht bestätigt: loslassen und neu suchen. Der erste Zweifel überbrückt nur.
    if (s.crop.check) { s.doubt = h ? 0 : s.doubt + 1; if (s.doubt >= 2) { s.doubt = 0; s.misses = 9; this.onResult(s.i, null, m.t, m.ms, true); return; } }
    if (h) {
      const n = 21, lm = new Float32Array(n * 3); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
      for (let i = 0; i < n; i++) {
        const px = sx + h.lm[i * 3] * side, py = sy + h.lm[i * 3 + 1] * side;
        lm[i * 3] = px / W; lm[i * 3 + 1] = py / H; lm[i * 3 + 2] = (h.lm[i * 3 + 2] * side) / W;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      for (const i of PALM) { cx += (lm[i * 3] * W) / 5; cy += (lm[i * 3 + 1] * H) / 5; }
      const size = Math.max(x1 - x0, y1 - y0), o = this.slots[1 - s.i];
      const [ox, oy] = o ? this.#predict(o, m.t) : [0, 0];
      const twin = o?.size && o.misses < 2 && Math.hypot(cx - ox, cy - oy) < Math.min(size, o.size) * 0.35;
      if (!twin && size > 24) {
        const dt = (m.t - s.t) / 1000;
        if (s.size && dt > 0.005 && dt < 0.25) { const k = 0.75; s.vx += k * ((cx - s.x) / dt - s.vx); s.vy += k * ((cy - s.y) / dt - s.vy); } else s.vx = s.vy = 0;
        // Beugt sich die Hand zur Faust, soll der Ausschnitt nicht schlagartig schrumpfen
        s.size = s.size ? Math.max(size, s.size * 0.93) : size;
        if (!(Math.hypot(cx - s.ax, cy - s.ay) <= size * 0.12)) { s.ax = cx; s.ay = cy; s.moved = m.t; } s.still = m.t - (s.moved ?? m.t); s.score = h.score;
        s.x = cx; s.y = cy; s.t = m.t; s.misses = 0; s.lock = true;
        hand = { lm, world: h.world, side: h.side, score: h.score };
      }
    }
    if (!hand) { s.misses++; if (s.misses > 1) { s.vx *= 0.6; s.vy *= 0.6; } }
    this.onResult(s.i, hand, m.t, m.ms);
  }
}
// Große Kacheln für nahe Hände, kleine für weit entfernte
const KACHELN = (W, H) => { const k = H * 0.58; return [[W * 0.28, H * 0.5, H], [W * 0.72, H * 0.5, H], [W * 0.2, H * 0.36, k], [W * 0.5, H * 0.62, H * 0.76], [W * 0.8, H * 0.36, k], [W * 0.5, H * 0.5, W], [W * 0.5, H * 0.36, k], [W * 0.2, H * 0.7, k], [W * 0.5, H * 0.7, k], [W * 0.8, H * 0.7, k]]; };
const worker_on = (s, fn, bad) => { s.worker.onmessage = (e) => { if (e.data.type === 'error') { s.busy = false; s.misses++; s.errors++; bad(); console.error('[hand]', e.data.message); } else fn(e.data); }; };
