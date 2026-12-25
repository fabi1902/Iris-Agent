// Was die Hände meinen. Reine Rechnung ohne Browser, damit es sich in Node prüfen lässt.
//   Zeigefinger = Maus   zwei Finger = scrollen
//   Daumen und Zeigefinger zusammen drückt die Maustaste, solange sie sich berühren, egal was die anderen Finger machen
//   zwei Finger ein Stück bewegen und halten = rollt langsam von allein, auch seitlich
//   zwei Finger schnell = scrollt mit Schwung weiter, seitlich = zurück und vor
//   beide Hände offen: schnell zusammen = Desktop, schnell auseinander = alle Fenster
//   Handrücken zur Kamera, kurz ruhig, dann zur Seite wischen = nächster oder voriger Tab
//   offene Hand = Fenster (schließen greift, öffnen lässt los, Schwung wirft)
// Keine Kalibrierung: Bewegungen zählen in Millimetern, egal wie weit die Hand von der Kamera weg ist.
import { OneEuro, clamp, ease, smooth, lerp } from './filter.js';
const TIP = [[8, 6], [12, 10], [16, 14], [20, 18]], PALM = [0, 5, 9, 13, 17], PAIRS = [[0, 5], [0, 17], [5, 17], [0, 9], [9, 13], [1, 5]];
const d3 = (G, a, b) => Math.hypot(G[a * 3] - G[b * 3], G[a * 3 + 1] - G[b * 3 + 1], G[a * 3 + 2] - G[b * 3 + 2]);

/** Eine Hand: geglättete Lage in Bildhöhen, Streckung je Finger 0..1, Abstand Daumen–Zeigefinger in Handlängen. */
export class Hand {
  constructor() { this.fx = new OneEuro(1.6, 7); this.fy = new OneEuro(1.6, 7); this.fs = new OneEuro(0.8, 0.2); this.da = false; this.t = -9; this.streck = [0, 0, 0, 0]; this.v = 0; this.spur = []; }
  update(h, aspect, t) {
    const neu = !this.da || t - this.t > 0.4, dt = clamp(t - this.t, 0.005, 0.2), L = (this.lm = h.lm), G = (this.world = h.world), ix = (i) => (1 - L[i * 3]) * aspect, iy = (i) => L[i * 3 + 1];
    if (neu) { this.fx.reset(); this.fy.reset(); this.fs.reset(); this.spur.length = 0; this.seit = t; } this.da = true; this.n = neu ? 1 : this.n + 1; this.t = t; this.aspect = aspect;
    let si = 0, sw = 0; for (const [a, b] of PAIRS) { si += Math.hypot(ix(a) - ix(b), iy(a) - iy(b)); sw += Math.hypot(G[a * 3] - G[b * 3], G[a * 3 + 1] - G[b * 3 + 1]); }
    this.scale = this.fs.next(si / Math.max(sw, 1e-3), dt);                            // Bildhöhen je Meter
    let cx = 0, cy = 0; for (const i of PALM) { cx += ix(i) / 5; cy += iy(i) / 5; } const x = this.fx.next(cx, dt), y = this.fy.next(cy, dt), mm = 1000 / this.scale;
    this.dx = neu ? 0 : (x - this.x) * mm; this.dy = neu ? 0 : (y - this.y) * mm; this.x = x; this.y = y; this.dt = dt;      // Weg seit der letzten Messung in mm
    this.v = Math.hypot(this.dx, this.dy) / dt; this.spur.push([t, this.dx, this.dy]); while (this.spur.length && t - this.spur[0][0] > 0.12) this.spur.shift(); const w = this.schwung(), s = Math.hypot(...w); if (!this.spitze || neu || t - this.spitze.t > 0.2 || s > this.spitze.s) this.spitze = { t, s, w };
    const k = neu ? 1 : 0.7; TIP.forEach(([a, b], f) => { this.streck[f] += k * (smooth(1.0, 1.24, d3(G, a, 0) / (d3(G, b, 0) || 1)) - this.streck[f]); });
    const la = d3(G, 0, 9) || 0.09; this.lang = neu ? la : this.lang + 0.15 * (la - this.lang); const kn = d3(G, 4, 8) / this.lang; this.kneif = neu ? kn : this.kneif + 0.75 * (kn - this.kneif);
    // Wie weit sind Daumen und Zeigefinger offen, wenn sie gerade nicht tippen? Jede Hand ruht anders, und zwischen zwei Tipps gehen sie nur wenig auf.
    this.weit = neu ? Math.max(0.5, kn) : this.kneif > this.weit ? this.weit + 0.5 * (this.kneif - this.weit) : this.kneif > 0.38 ? this.weit + (this.kneif - this.weit) * (1 - Math.exp(-dt / 0.8)) : this.weit;
    // Handrücken oder Handfläche? Lage von Zeige- und Kleinfingerknöchel zum Handgelenk, je nach rechter oder linker Hand. Über 0 ist es der Rücken.
    const s1 = (h.side === 'Left' ? -1 : 1) * (h.score ?? 1); this.seite = neu ? s1 : this.seite + 0.3 * (s1 - this.seite); const ax = ix(0) - ix(5), ay = iy(5) - iy(0), bx = ix(0) - ix(17), by = iy(17) - iy(0), kz = (Math.sign(this.seite) * (ax * by - ay * bx)) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1); this.hinten = neu ? kz : this.hinten + 0.5 * (kz - this.hinten);
    this.wx = 0.5 * cx + (ix(8) + ix(12) + ix(16)) / 6; this.wy = 0.5 * cy + (iy(8) + iy(12) + iy(16)) / 6;      // Lage zum Wischen: die Finger zählen mit, weil die Hand dabei aus dem Gelenk kippt
    this.haengt = iy(9) - iy(0) > 0.045 * this.scale;      // Knöchel unter dem Handgelenk: Die Hand hängt nur herunter
    return this;
  }
  /** Tempo der letzten 0,12 s in mm/s */
  schwung() { const n = this.spur.length; if (n < 2) return [0, 0]; const T = this.spur[n - 1][0] - this.spur[0][0] || 0.05; let x = 0, y = 0; for (let i = 1; i < n; i++) { x += this.spur[i][1]; y += this.spur[i][2]; } return [x / T, y / T]; }
  form() {
    const [z, m, r, k] = this.streck; if (this.haengt) return null;
    if (z > 0.55 && m > 0.55 && r > 0.5) return 'offen'; if (z > 0.55 && m > 0.6 && r < 0.42 && k < 0.6) return 'zwei';
    if (z > 0.55 && m < 0.45 && r < 0.5) return 'zeigen'; if (z < 0.4 && m < 0.4 && r < 0.4 && k < 0.5) return 'faust'; return null;
  }
}

const H0 = (g) => g.hand?.t ?? 0;
export class Gesten {
  /** melde(art, daten): 'ab' {x,y} · 'auf' · 'maus' {x,y} · 'rad' {d, quer} · 'halten' {r} · 'greif' {x,y} · 'zieh' {x,y,faktor} · 'los' {x,y,wurf} · 'rueck' {an} · 'tab' {r} · 'modus' */
  constructor(melde, { breite = 1920, hoehe = 1080 } = {}) { this.melde = melde; this.B = breite; this.H = hoehe; this.haende = [new Hand(), new Hand()]; this.x = this.zx = breite / 2; this.y = this.zy = hoehe / 2; this.modus = null; this.wer = -1; this.seqT = 0; this.verlauf = []; this.gedrueckt = false; this.gesperrt = false; this.rest = 0; this.klickT = -9; }
  get hand() { return this.haende[this.wer] ?? null; }
  setzeZeiger(x, y) { this.x = this.zx = x; this.y = this.zy = y; this.verlauf.length = 0; }
  #modus(m) { if (this.modus === m) return; const alt = this.modus; if (this.gedrueckt) { this.gedrueckt = false; this.melde('auf', {}); } if (alt === 'griff') this.#los(false); this.modus = m; this.wischS = null; this.wischT = Math.max(this.wischT ?? 0, H0(this) + 0.25); this.warte = null; this.frei = null; this.druck = 0; if (alt === 'zwei' && this.zug?.max > 330 && this.zug.weg > 28 && !(this.schwung && Math.sign(this.schwung.v) !== this.zug.r)) this.schwung = { v: this.zug.r * Math.min(16000, Math.abs(this.schwung?.v ?? 0) * 0.7 + this.zug.d * 1.15), t: H0(this) }; this.zug = null; if (this.kipp?.an) this.melde('halten', { r: null }); this.kipp = null; this.rest = m === null && alt === 'zwei' ? this.rest : 0; if (m === null) this.wer = -1; this.melde('modus', { modus: m, alt }); }
  #los(wurf) { let w = null; if (wurf) { const { w: [x, y], s } = this.hand.spitze;      // stärkster Schwung kurz vor dem Loslassen
      if (s > 650) w = Math.abs(x) > Math.abs(y) * 0.9 ? (x < 0 ? 'links' : 'rechts') : y < 0 ? 'voll' : 'klein'; } this.zweite = null; this.melde('los', { x: this.x, y: this.y, wurf: w }); }
  sperren(an) { this.gesperrt = an; if (an) { this.schwung = null; this.beide = null; this.#rueckWeg(); this.rest = 0; this.#modus(null); } }

  /** Neue Messung einer Hand (h = null: in diesem Bild nicht gefunden) */
  messung(i, h, aspect, t) {
    if (!h) return; const H = this.haende[i].update(h, aspect, t); if (this.gesperrt) return; if (this.#paar(t)) { if (this.beide && t - this.beide.seit > 0.12) this.#rueckWeg(); return; } if (this.#rueck(i, H, t)) return;
    const f = H.form();
    if (this.wer < 0) {      // Bereit wird eine Hand erst, wenn sie eine klare Form kurz ruhig hält
      const weiter = f === 'zwei' && t - (this.zweiT ?? -9) < 1.6, ok = f && f !== 'faust' && (weiter || (H.v < 420 && H.n > 4)); H.reif = ok && H.reifForm === f ? (H.reif ?? 0) + H.dt : 0; H.reifForm = f; if (H.reif > (weiter ? 0.05 : f === 'offen' ? 0.28 : 0.14)) { this.wer = i; this.rest = 0; this.#modus(f); } return;
    }
    if (i !== this.wer) { if (this.modus === 'griff') this.#zweite(H, f); return; }
    this[this.modus === 'griff' ? 'griffSchritt' : this.modus + 'Schritt'](H, f, t);
  }
  /** Form muss kurz anhalten, bevor gewechselt wird. Liefert true, wenn der Modus gewechselt hat. */
  #wechsel(H, f, ziele, sek = 0.1) {
    if (ziele.includes(f)) { this.warteT = this.warte === f ? this.warteT + H.dt : H.dt; this.warte = f; this.unklar = 0; if (this.warteT >= sek) { this.#modus(f); return true; } return false; }
    this.warte = null; if (f === this.modus) this.unklar = 0; else if ((this.unklar = (this.unklar ?? 0) + H.dt) > 0.55) { this.unklar = 0; this.#modus(null); return true; } return false;
  }
  #bewege(H, t, faktor = 1) {
    const h = this.haft, drauf = h && !this.gedrueckt && this.zx > h[0] - 6 && this.zx < h[0] + h[2] + 6 && this.zy > h[1] - 6 && this.zy < h[1] + h[3] + 6;      // auf einem Knopf wird der Zeiger zäher
    const g = lerp(3.4, 15, smooth(40, 480, H.v)) * (this.H / 1440) * faktor * (drauf ? lerp(0.5, 1, smooth(120, 300, H.v)) : 1); this.verlauf.push([t, this.zx, this.zy]); while (this.verlauf.length > 12) this.verlauf.shift();
    // Jede Ecke muss erreichbar sein, bevor die Hand das Kamerabild verlässt: Wird der Platz für die Hand knapp, zählt jeder Zentimeter
    // nach außen mehr.
    const s = H.scale, seite = clamp(0.07 * s + 0.03, 0.05, 0.3 * H.aspect), oben = clamp(0.135 * s + 0.04, 0.06, 0.4), unten = clamp(0.08 * s + 0.03, 0.06, 0.3), eil = smooth(60, 300, H.v);
    const mass = (d, h0, h1, h, z, Z) => { if (!d) return 0; const weg = Math.max(4, ((d > 0 ? h1 - h : h - h0) * 1000) / s), noetig = (d > 0 ? Z - 1 - z : z) / weg, deckel = lerp(1.5, 8, Math.max(eil, 1 - smooth(30, 140, weg))); return d * (noetig > g ? Math.min(noetig, g * deckel) : g); };
    this.zx = clamp(this.zx + mass(H.dx, seite, H.aspect - seite, H.x, this.zx, this.B), 0, this.B - 1); this.zy = clamp(this.zy + mass(H.dy, oben, 1 - unten, H.y, this.zy, this.H), 0, this.H - 1);
  }
  /** Wie weit ist die „Maustaste“ gedrückt? 0 = Daumen und Zeigefinger so offen wie zuletzt, 1 = sie berühren sich. */
  #druckwert(H) {
    const offen = H.streck[1] > 0.55 && H.streck[2] > 0.45, w = clamp(H.weit, 0.42, 0.75); this.zuBei = clamp(0.52 * w, 0.27, 0.36);
    return this.modus === 'zeigen' || offen || this.gedrueckt ? clamp((w - H.kneif) / (w - this.zuBei), 0, 1) : 0;
  }
  /** Drücken, Halten, Loslassen. Liefert true, solange der Finger das Sagen hat. */
  #taste(H, f, t) {
    this.druck = this.#druckwert(H);
    if (this.gedrueckt) {
      // Losgelassen ist, was sich vom engsten Punkt wieder entfernt. Einmal deutlich oder zweimal knapp, damit beim Ziehen nichts herunterfällt.
      this.eng = H.kneif < this.eng ? H.kneif : this.eng + (H.kneif - this.eng) * (1 - Math.exp(-H.dt / 1.2)); const auf = H.kneif - Math.max(this.eng, 0.12), zieht = t - this.klickT > 0.5; this.losN = auf > (zieht ? 0.15 : 0.11) && H.kneif > (zieht ? 0.36 : 0.29) ? (this.losN ?? 0) + 1 : 0;
      if (this.losN >= 2 || (this.losN && auf > (zieht ? 0.28 : 0.2))) { this.gedrueckt = false; this.frei = { t }; this.melde('auf', {}); }
      else if (this.halt) { this.halt.x += H.dx; this.halt.y += H.dy; if (Math.hypot(this.halt.x, this.halt.y) > 9) this.halt = null; }      // kleine Bewegung beim Drücken ist kein Ziehen
      else this.#bewege(H, t); this.unklar = 0; return true;
    }
    this.druckN = this.druck >= 1 && !H.haengt && H.v < 520 && t - (this.frei?.t ?? -9) > 0.06 ? (this.druckN ?? 0) + 1 : 0;
    if (this.druckN >= (this.modus === 'offen' ? 2 : 1)) {
      // Der Finger bewegt sich schon, bevor der Druck zählt: Ziel ist, wo der Zeiger kurz vorher stand
      let p = this.verlauf.findLast((q) => t - q[0] > 0.12) ?? [0, this.zx, this.zy]; if (t - this.klickT < 0.55 && Math.hypot(p[1] - this.klickX, p[2] - this.klickY) < 0.04 * this.H) p = [0, this.klickX, this.klickY];
      this.zx = this.x = this.klickX = p[1]; this.zy = this.y = this.klickY = p[2]; this.klickT = t; this.gedrueckt = true; this.druckN = 0; this.eng = H.kneif; this.losN = 0; this.halt = { x: 0, y: 0 }; this.unklar = 0; const q = this.melde('ab', { x: Math.round(this.x), y: Math.round(this.y) }); if (q?.x !== undefined) { this.zx = this.x = this.klickX = q.x; this.zy = this.y = this.klickY = q.y; } return true;      // die Anzeige darf auf den nächsten Knopf einrasten
    }
    if (this.druck > 0.3) this.unklar = 0; return this.druck > 0.5 || (this.frei && t - this.frei.t < 0.12);                   // während die Finger zusammengehen, steht der Zeiger still
  }
  zeigenSchritt(H, f, t) {
    if (this.#taste(H, f, t)) { if (!this.gedrueckt && this.druck < 0.88) this.#wechsel(H, f, ['offen', 'zwei'], 0.12); return; }
    if (this.#wechsel(H, f, ['offen', 'zwei'], f === 'offen' ? 0.12 : 0.1)) return; this.#bewege(H, t);
  }
  /**
   * Beide offenen Hände gehören zusammen und lassen den Zeiger in Ruhe. Schnell zusammenführen oder auseinanderziehen löst aus.
   * Gegenrichtung zählt erst, wenn die Hände kurz stillstanden, sonst würde das Zurücknehmen gleich wieder auslösen.
   */
  #paar(t) {
    const [A, B] = this.haende, offen = (h) => h.streck[1] > 0.45 && h.streck[2] > 0.4, frisch = (h) => h.da && t - h.t < 0.2; if (this.modus === 'griff' || this.gedrueckt || this.modus === 'zeigen' || this.modus === 'zwei') { this.beide = null; return false; }
    const p = this.beide, da = frisch(A) && frisch(B) && offen(A) && offen(B);
    if (!da) { if (!p) return false; const q = p.log.at(-1), v = this.#tempo(p.log, 0.16); if (!p.aus && p.bereit && q && t - q[0] < 0.35 && q[1] < 250 && v < -260 && Math.max(...p.log.map((e) => e[1])) - q[1] > 110) this.#paarAus('zusammen', p, t); if (t - (q?.[0] ?? 0) > 0.45) this.beide = null; return !!this.beide; }      // berühren sich die Hände, sieht die Kamera oft nur noch eine
    if (!p) { if (A.haengt || B.haengt || A.form() !== 'offen' && B.form() !== 'offen') return false; const nach = t - (this.paarT ?? -9) < 1.3; this.beide = { seit: t, log: [], bereit: !nach, aus: nach ? this.paarT : 0 }; }
    const P = this.beide, mm = 2000 / (A.scale + B.scale), D = Math.hypot(A.x - B.x, A.y - B.y) * mm; P.log.push([t, D, A.x * mm, B.x * mm, A.y * mm, B.y * mm]); while (t - P.log[0][0] > 0.9) P.log.shift(); if (t - P.seit < 0.1) return !!this.modus && this.modus !== 'offen' ? false : true;
    if (this.modus) this.#modus(null); const L = P.log;
    if (!P.bereit) { const K = L.filter((e) => t - e[0] < 0.4); if (t - P.aus > 0.95 && K.length > 5 && Math.max(...K.map((e) => e[1])) - Math.min(...K.map((e) => e[1])) < 35) { P.bereit = true; P.aus = 0; P.log = K; } return true; }
    let hi = L[0], lo = L[0]; for (const e of L) { if (e[1] > hi[1]) hi = e; if (e[1] < lo[1]) lo = e; } const beideBewegt = (e) => { const a = Math.hypot(A.x * mm - e[2], A.y * mm - e[4]), b = Math.hypot(B.x * mm - e[3], B.y * mm - e[5]); return Math.min(a, b) > 0.22 * Math.abs(D - e[1]); }, v = Math.max(...L.map((_, i) => Math.abs(this.#tempo(L.slice(0, i + 1), 0.12))));
    if (v > 380) { if (hi[1] - D > 150 && D < Math.max(175, hi[1] * 0.55) && D <= lo[1] + 5 && beideBewegt(hi)) this.#paarAus('zusammen', P, t); else if (D - lo[1] > 170 && D > lo[1] * 1.55 && D >= hi[1] - 5 && beideBewegt(lo)) this.#paarAus('auseinander', P, t); } return true;
  }
  #tempo(L, sek) { const e = L.at(-1); if (!e) return 0; const a = L.find((q) => e[0] - q[0] <= sek) ?? e; return e[0] - a[0] > 0.03 ? (e[1] - a[1]) / (e[0] - a[0]) : 0; }
  #paarAus(r, P, t) { this.paarT = t; P.bereit = false; P.aus = t; P.log = []; this.melde('paar', { r }); }
  #rueckWeg() { if (!this.rueck) return; this.rueck = null; this.melde('rueck', { an: false }); }
  /**
   * Handrücken zur Kamera, Finger gestreckt: kurz ruhig zeigen, dann zur Seite wischen. Dabei klappt die Hand meist auf und ist so
   * schnell, dass die Kamera sie bis zu einer halben Sekunde verliert. Es zählt deshalb, wo sie ruhte und wo sie wieder auftaucht,
   * auch wenn sie dort die Handfläche zeigt oder der andere Verfolger sie findet. Das Zurückholen zählt nicht.
   */
  #rueck(i, H, t) {
    if (t - (this.tabT ?? -9) < 0.45) return true; const da = H.hinten > 0.25 && H.streck[1] > 0.5 && H.streck[2] > 0.45; let R = this.rueck;
    if (R && R.i !== i) { if (t - this.haende[R.i].t < 0.12) return false; if (R.bereit && Math.sign(H.seite) === R.seite && this.#wischer(R, H, t)) return true; if (t - R.t < 0.5 && !da) return true; this.#rueckWeg(); R = null; }
    if (!R) {
      if (!da || H.haengt || this.modus === 'griff' || this.gedrueckt || (this.wer >= 0 && this.wer !== i)) { H.rueckT = null; return false; }
      H.rueckT ??= t; if (t - H.rueckT < 0.1) return this.wer < 0; if (this.modus) this.#modus(null); H.reif = 0; R = this.rueck = { i, t, bereit: false, log: [], ruheT: null }; H.rueckT = null;
    }
    if (R.bereit && H.n < 3 && t - R.t < 0.75 && Math.sign(H.seite) === R.seite && this.#wischer(R, H, t)) return true;      // gerade wiedergefunden
    if (da) R.t = t; else if (t - R.t > (R.bereit && H.v > 250 ? 0.6 : 0.25)) { this.#rueckWeg(); return false; }
    if (H.v < 200 && da && H.n > 2) { R.ruheT ??= t; R.scale = H.scale; R.seite = Math.sign(H.seite); if (!R.bereit && t - R.ruheT > 0.08) { R.bereit = true; R.log = []; this.melde('rueck', { an: true }); } } else R.ruheT = null;
    if (R.bereit) { if (this.#wischer(R, H, t)) return true; R.log.push([t, H.wx, H.wy]); while (t - R.log[0][0] > 0.45) R.log.shift(); } return true;
  }
  /** Weg seit der Ruhelage, gemessen mit deren Maßstab: Direkt nach dem Wiederfinden ist der neue noch ungenau */
  #wischer(R, H, t) {
    const mm = 1000 / R.scale, L = R.log; let X = 0, Y = 0; for (const q of L) if (t - q[0] < 0.75 && Math.abs(H.wx - q[1]) * mm > Math.abs(X)) { X = (H.wx - q[1]) * mm; Y = (H.wy - q[2]) * mm; }
    const q = L.findLast((q) => Math.abs(H.wx - q[1]) * mm >= 0.85 * Math.abs(X)); if (!q || !X) return false; const T = Math.max(0.03, t - q[0]), luecke = t - L.at(-1)[0] > 0.15, r = X < 0 ? 'links' : 'rechts';
    if (Math.abs(X) < (luecke ? 170 : 110) || Math.abs(X) < 1.7 * Math.abs(Y) || Math.abs(X) / T < 420) return false; if (this.tabG && t < this.tabG[0] && r === this.tabG[1]) return false;
    this.tabT = t; this.tabG = [t + 1.4, r === 'links' ? 'rechts' : 'links']; this.rueck = null; for (const h of this.haende) h.rueckT = null; this.melde('tab', { r }); return true;
  }
  /**
   * Zwei Finger ein kleines Stück bewegen und dort halten: rollt von allein langsam weiter, je weiter weg, desto schneller.
   * Zurück zum Ausgangspunkt hält an. Nach einem großen oder schnellen Zug ist die neue Lage der Ausgangspunkt.
   */
  #halten(H, t) {
    const K = (this.kipp ??= { x: 0, y: 0, vmax: 0, L: [], an: null, dmax: 0 }), neu = () => { const an = K.an; this.kipp = null; if (an) this.melde('halten', { r: null }); return false; }; K.x += H.dx; K.y += H.dy; K.vmax = Math.max(K.vmax, H.v); const D = Math.hypot(K.x, K.y);
    if (K.an) { const d = K.an === 'links' || K.an === 'rechts' ? Math.abs(K.x) : Math.abs(K.y); K.dmax = Math.max(K.dmax, d); if (H.v > 330) return neu(); if (d < 11 || d < K.dmax * 0.6) { K.an = null; K.zurueck = t; K.L = []; this.melde('halten', { r: null }); return true; } K.d = d; this.rest = 0; return true; }
    if (K.zurueck && H.v > 330) return neu();      // Finger gehen zurück: Das scrollt nicht, bis sie wieder ruhen
    K.L.push([t, K.x, K.y]); while (t - K.L[0][0] > 0.4) K.L.shift(); if (K.L.length < 5 || t - K.L[0][0] < 0.3) return !!K.zurueck; const x = K.L.map((q) => q[1]), y = K.L.map((q) => q[2]); if (Math.max(...x) - Math.min(...x) > 6 || Math.max(...y) - Math.min(...y) > 6) return !!K.zurueck; if (K.zurueck) return neu();
    if (this.schwung || K.vmax > 330 || D > 65) return neu(); const X = Math.abs(K.x), Y = Math.abs(K.y); if (D < 15 || Math.max(X, Y) < 1.5 * Math.min(X, Y)) return false;
    K.an = X > Y ? (K.x < 0 ? 'links' : 'rechts') : K.y < 0 ? 'hoch' : 'runter'; K.d = K.dmax = Math.max(X, Y); this.rest = 0; this.melde('halten', { r: K.an }); return true;
  }
  /** Zwei Finger schnell zur Seite und anhalten: zurück oder vor */
  #wisch(H, f, t) {
    const s = (this.wischS ??= []); s.push([t, H.dx, H.dy, H.v]); while (t - s[0][0] > 0.34) s.shift();
    if (this.wischW) { const w = this.wischW; if (H.v > w.v) w.v = H.v; if (f !== 'zwei' || t - w.t > 0.6) { this.wischW = null; this.wischT = t + 0.3; } else if (H.v < Math.max(220, w.v * 0.25)) { if (!w.n && t - w.t0 > 0.41) { this.wischW = null; this.wischT = t + 0.3; } else if (++w.n >= 2) { this.wischW = null; this.wischT = t + 0.7; this.wischG = [t + 1.4, w.r === 'links' ? 'rechts' : 'links']; this.rest = this.tempo = 0; s.length = 0; this.melde('wisch', { r: w.r }); } } else w.n = 0; return true; }
    if (t < (this.wischT ?? 0) || f !== 'zwei') return false; let x = 0, y = 0, l = 0, v = 0; for (const q of s) { x += q[1]; y += q[2]; l += Math.hypot(q[1], q[2]); v = Math.max(v, q[3]); } const X = Math.abs(x), Y = Math.abs(y), r = x < 0 ? 'links' : 'rechts';
    if (X < 75 || v < 420 || X < l * 0.86 || X < 2.4 * Y || (this.wischG && t < this.wischG[0] && r === this.wischG[1])) return false; this.wischW = { r, t, t0: (s.find((q) => q[3] > 200) ?? s[0])[0], v, n: 0 }; return true;
  }
  offenSchritt(H, f, t) {
    if (f !== 'faust' && this.#taste(H, f, t)) return; if (this.gedrueckt) { this.#taste(H, f, t); return; }
    if (this.#wechsel(H, f, ['zeigen', 'zwei'], 0.12)) return; const zu = 1 - (H.streck[0] + H.streck[1] + H.streck[2]) / 3; this.druck = Math.max(this.druck ?? 0, clamp(zu, 0, 1));
    if (f === 'faust' && H.v < 700) { if ((this.faustN = (this.faustN ?? 0) + 1) >= 2) { this.faustN = 0; const p = this.verlauf.findLast((q) => t - q[0] > 0.12); if (p) { this.zx = this.x = p[1]; this.zy = this.y = p[2]; } this.modus = 'griff'; this.warte = null; this.halt = { x: 0, y: 0 }; this.unklar = 0; this.zweite = null; this.melde('greif', { x: this.x, y: this.y }); this.melde('modus', { modus: 'griff', alt: 'offen' }); } return; }
    this.faustN = 0; if (zu < 0.4) this.#bewege(H, t);
  }
  griffSchritt(H, f, t) {
    this.druck = 1; const [z, m, r] = H.streck; if ((z > 0.5) + (m > 0.5) + (r > 0.5) >= 2) { if ((this.aufN = (this.aufN ?? 0) + 1) >= 2) { this.aufN = 0; this.#los(true); this.modus = 'offen'; this.melde('modus', { modus: 'offen', alt: 'griff' }); } return; } this.aufN = 0;
    if (this.halt) { this.halt.x += H.dx; this.halt.y += H.dy; if (Math.hypot(this.halt.x, this.halt.y) > 12) this.halt = null; return; } this.#bewege(H, t, 1.15);
  }
  /**
   * Scrollen wie auf dem Handy: Der Inhalt folgt der Hand. Ein schneller Zug läuft von allein weiter, auch wenn die Hand zurückgeht
   * oder verschwindet. Jeder weitere Zug gibt mehr Schwung. Zeigen, Faust oder eine ruhige Gegenbewegung hält an.
   */
  zweiSchritt(H, f, t) {
    this.druck = 0; if (this.#wisch(H, f, t)) return; this.zweiT = t; if (this.#wechsel(H, f, ['zeigen', 'offen'], 0.12)) return; if (f !== 'zwei' && !(f === null && H.v > 250)) return; if (this.#halten(H, t)) return;      // im schnellen Zug verwischen die Finger, die Hand scrollt trotzdem weiter
    const d = H.dy * lerp(4.5, 15, smooth(50, 450, H.v)), v = H.dy / H.dt, a = Math.abs(v), q = (this.zug ??= { v: 0, max: 0, r: 0, weg: 0 }), S = this.schwung;
    if (Math.sign(v) !== q.r && a > 40) Object.assign(q, { r: Math.sign(v), max: 0, weg: 0, t }); q.weg += Math.abs(H.dy); if (a > q.max) { q.max = a; q.d = Math.abs(d / H.dt); }
    const gegen = S && q.r === -Math.sign(S.v);
    if (gegen) { if (t - S.t > 0.8 && a > 60 && q.max < 260 && q.weg > 18) this.schwung = null; else return; }                  // Hand holt nur neu aus
    if (q.max > 330 && q.weg > 28 && a < q.max * 0.55 && q.r) { const alt = S && Math.sign(S.v) === q.r ? Math.abs(S.v) * 0.7 : 0; this.schwung = { v: q.r * Math.min(16000, alt + q.d * 1.15), t }; this.rest = 0; q.max = 0; q.weg = 0; return; }
    if (!S && H.v > 12) this.rest += d;
  }
  /** Mitten im Zug ist die Hand aus dem Bild gerutscht: ohne Pause mit Schwung weiter */
  #rausgerutscht(t) { const q = this.zug, S = this.schwung; if (this.modus !== 'zwei' || !q?.r || q.max < 250 || q.weg < 15 || t - this.hand.t < 0.075) return; if (!S || Math.sign(S.v) === q.r) this.schwung = { v: q.r * Math.min(16000, (S ? Math.abs(S.v) * 0.7 : 0) + q.d * 1.15), t }; this.rest = 0; q.max = 0; q.weg = 0; }
  /** Zweite Faust am selben Fenster: Abstand der Hände bestimmt die Größe */
  #zweite(H, f) {
    const A = this.hand, mm = 1000 / ((A.scale + H.scale) / 2), d = Math.hypot(A.x - H.x, A.y - H.y) * mm;
    if (f === 'faust') { this.zweite ??= { d0: Math.max(60, d) }; this.zweite.k = clamp(d / this.zweite.d0, 0.3, 3); this.zweite.t = H.t; } else if (f === 'offen') this.zweite = null;
  }

  /** Pro Anzeigebild: gleiten, Ausrollen, verlorene Hand */
  tick(dt, t) {
    this.#rausgerutscht(t);
    if (this.wer >= 0 && t - this.hand.t > (this.modus === 'griff' || this.gedrueckt ? 0.6 : 0.35)) { this.hand.da = false; this.#modus(null); }
    for (const [i, h] of this.haende.entries()) if (i !== this.wer && t - h.t > 0.35) h.da = false;
    if (this.zweite && t - this.zweite.t > 0.5) this.zweite = null; if (this.beide) this.#paar(t); if (this.rueck && t - this.haende[this.rueck.i].t > 0.7) this.#rueckWeg();
    if (this.kipp?.an && this.modus === 'zwei') { const K = this.kipp, v = lerp(130, 900, smooth(15, 85, K.d)); K.v = (K.v ?? 0) + (v - (K.v ?? 0)) * ease(6, dt); const s = K.v * dt; if (K.an === 'hoch' || K.an === 'runter') this.melde('rad', { d: K.an === 'hoch' ? -s : s }); else this.melde('rad', { d: K.an === 'links' ? s : -s, quer: true }); }
    const k = ease(30, dt), ax = this.x, ay = this.y; this.x += k * (this.zx - this.x); this.y += k * (this.zy - this.y);
    if ((this.modus === 'zeigen' || this.gedrueckt) && Math.hypot(this.x - ax, this.y - ay) > 0.2) this.melde('maus', { x: Math.round(this.x), y: Math.round(this.y) });
    if (this.modus === 'griff') { const f = this.zweite?.k ?? 1; if (!this.halt || this.zweite) this.melde('zieh', { x: this.x, y: this.y, faktor: f }); }
    if (Math.abs(this.rest) > 0.5) { const n = this.rest * ease(18, dt); this.rest -= n; this.melde('rad', { d: n }); }
if (this.schwung) { const S = this.schwung; if (this.modus && this.modus !== 'zwei') this.schwung = null; else { this.melde('rad', { d: S.v * dt }); S.v *= Math.exp(-dt / 1.5); if (Math.abs(S.v) < 90) this.schwung = null; } }
  }
}
