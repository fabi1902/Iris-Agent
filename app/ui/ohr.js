// Mikrofon, Sprechpausen und Weckwort. Vor „Iris“ wird nur der Anfang eines Satzes geprüft und sofort wieder vergessen.
import { wecke, abbruch, shortcutName, STOPP, JA, NEIN, FERTIG, norm, verstehe } from '/kopf/befehle.js'; import { sprache, en } from '/kopf/sprache.js';
const SR = 16000, BLOCK = 512, S = BLOCK / SR;
const WORKLET = `registerProcessor('mikro', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(${BLOCK}); this.n = 0; } process(i) { const c = i[0][0]; if (c) for (const v of c) { this.b[this.n++] = v; if (this.n === ${BLOCK}) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } })`;
const ABSPANN = /thanks for watching|please subscribe|subtitles by|untertitel|amara\.org|copyright|\bzdf\b|\bswr\b|\bwdr\b|danke fürs zuschauen|vielen dank fürs/i;
const UNFUG = /thanks for watching|thank you for watching|please subscribe|subtitles by|see you (?:in the )?next|untertitel|amara\.org|copyright|\bzdf\b|\bswr\b|\bwdr\b|bis zum nächsten mal|danke fürs zuschauen|vielen dank fürs|^\W*(vielen dank|danke|tschüss|musik|applaus|so|ja|hm+|äh+|you|bye|bye bye|uh+|um+|oh|music|applause|thanks|thank you|thank you very much)?\W*$/i;

/** melde(art, daten): 'live' {text} · 'satz' {text, geweckt} · 'wach' · 'stopp' · 'antwort' {ja} · 'diktat' {text} · 'diktatende' · 'pegel' {p} */
export class Ohr {
  constructor(melde) { this.melde = melde; this.vor = []; this.seg = null; this.boden = 0.004; this.offen = new Map(); this.nr = 0; this.wachBis = 0; this.zeigt = () => false; this.apps = []; this.stummBis = 0; this.pegel = 0; this.namen = []; }
  async modell() { this.w = new Worker('/ohr-worker.js', { type: 'module' }); return new Promise((ja, nein) => { this.w.onmessage = ({ data: m }) => { if (m.t === 'da') { this.bereit = true; ja(); } else if (m.t === 'fehler' && m.init) nein(new Error(m.text)); else { const f = this.offen.get(m.id); this.offen.delete(m.id); if (m.t === 'fehler') console.error('Ohr: ' + m.text); this.ms = m.ms ?? this.ms; f?.(m.text && m.t === 'text' ? m.text : ''); } }; this.w.onerror = (e) => nein(new Error(e.message || 'Worker')); this.w.postMessage({ t: 'init' }); }); }
  async mikro() {      // ohne Tonausgabe: Sonst hört IRIS nichts mehr, sobald Kopfhörer oder Lautsprecher hängen
    this.strom = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.name = this.strom.getAudioTracks()[0].label; const c = (this.ctx = new AudioContext({ sampleRate: SR, sinkId: { type: 'none' } }));
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))); const n = new AudioWorkletNode(c, 'mikro'); n.port.onmessage = (e) => this.block(e.data); const z = c.createGain(); z.gain.value = 0; c.createMediaStreamSource(this.strom).connect(n).connect(z).connect(c.destination);
  }
  hoere(audio) { return new Promise((r) => { const id = ++this.nr; this.offen.set(id, r); this.w.postMessage({ t: 'hoere', id, audio, sprache: sprache() }, [audio.buffer]); }); }
  wecken(sek = 12) { this.gerufen = true; this.wachBis = performance.now() + sek * 1000; }
  /** Gehört der Satz zu „Iris“? Auch dann, wenn er schon begann, während das Wort noch erkannt wurde. */
  #meins(s) { return s.geweckt || s.wach || (this.wach && s.start >= (this.rufEnde ?? 0)); }
  get wach() { return !!this.dauer || performance.now() < this.wachBis; }

  block(b) {
    let e = 0; for (const v of b) e += v * v; e = Math.sqrt(e / b.length); this.pegel += 0.4 * (Math.min(1, e / 0.09) - this.pegel);
    const s = this.seg, an = Math.max(0.0065, this.boden * 3.2), laut = e > (s ? an * 0.6 : an); if (!laut || !s) this.boden += (e < this.boden ? 0.2 : 0.004) * (Math.min(e, 0.03) - this.boden);
    if (!this.bereit || this.aus) { this.seg = null; return; }
    if (!s) { this.vor.push(b); if (this.vor.length > 14) this.vor.shift(); this.lautN = laut ? (this.lautN ?? 0) + 1 : 0; if (this.lautN >= 3) { this.seg = { start: performance.now(), b: this.vor, still: 0, laut: 3, letzte: 0, wach: this.wach || this.diktat || this.frage, geweckt: false, zeigt: this.zeigt(), text: '', beiSprache: performance.now() < this.stummBis }; this.vor = []; this.lautN = 0; } return; }
    s.b.push(b); s.still = laut ? 0 : s.still + S; if (laut) { s.laut++; s.zuletzt = performance.now(); } const dauer = s.b.length * S;
    if (s.egal) { if (s.still > 0.5) this.seg = null; else if (s.b.length > 60) s.b.splice(0, s.b.length - 40); return; }
    // Schon in der Sprechpause losrechnen: Bleibt es still, ist der Text fast sofort da
    if (s.still > 0.16 && s.laut * S > 0.16 && !(s.vorab && s.laut - s.vorab.laut < 3)) s.vorab = { laut: s.laut, p: this.hoere(this.#audio(s)) };
    const kurz = s.fertigSatz ? 0.42 : s.wach || s.geweckt || s.zeigt ? 0.75 : 0.6; if (s.still > kurz || dauer > 28) { this.seg = null; this.#ende(s); return; }
    if (!s.laeuft && !s.still && dauer - s.letzte > (s.letzte ? 0.8 : 1.6)) this.#zwischen(s, dauer);
  }
  #audio(s) { const a = new Float32Array(s.b.length * BLOCK); s.b.forEach((b, i) => a.set(b, i * BLOCK)); return a; }
  async #zwischen(s, dauer) {
    s.laeuft = true; s.letzte = dauer; const t = await this.hoere(this.#audio(s)); s.laeuft = false; if (this.seg !== s) return; const { geweckt, rest: rein } = wecke(t); s.geweckt ||= geweckt;
    if (this.#weg(s, t)) return;
    s.fertigSatz = t === s.text && !!verstehe(rein, this.apps); s.text = t; if (s.beiSprache && !s.geweckt) return;
    if (this.#meins(s)) { if (!UNFUG.test(t) && (!this.dauer || s.geweckt)) this.melde('live', { text: rein || (en() ? 'Yes?' : 'Ja?') }); } else if (!s.zeigt && dauer > 2.4) { if (!UNFUG.test(t)) { this.zuletzt = t; this.melde('gehoert', { text: t, geweckt: false }); } s.egal = true; s.b = []; }                // kein „Iris“ am Anfang: nicht für uns
  }
  /** „Abbrechen“ verwirft die Eingabe sofort, ohne auf das Satzende zu warten */
  #weg(s, t) { const meins = this.#meins(s) || s.zeigt; if (!(STOPP.test(t) || (meins && abbruch(t, this.diktat)))) return false; s.gestoppt = true; if (this.seg === s) this.seg = null; this.wachBis = 0; this.fragt = this.gerufen = false; this.melde('stopp', { text: this.feld || this.diktat || meins ? 'Verworfen' : '' }); return true; }
  async #ende(s) {
    if (s.gestoppt || s.laut * S < 0.16) return this.melde('live', { text: '' }); const t = await (s.vorab && s.laut - s.vorab.laut < 3 ? s.vorab.p : this.hoere(this.#audio(s))); const { geweckt, rest: rein } = wecke(t); s.geweckt ||= geweckt; this.warten = performance.now() - s.zuletzt; if (t && !UNFUG.test(t)) { this.zuletzt = t; this.melde('gehoert', { text: t, geweckt: s.geweckt }); }
    if (!(this.diktat && FERTIG.test(t)) && this.#weg(s, t)) return; if (s.beiSprache && !s.geweckt) return;
    if (this.frage && (JA.test(t) || NEIN.test(t))) return this.melde('antwort', { ja: !NEIN.test(t) });
    if (this.diktat) { if (FERTIG.test(t) && !(this.feld && s.geweckt)) { this.diktat = this.feld = false; return this.melde('diktatende', {}); } if (!(this.feld && s.geweckt)) return !t || ABSPANN.test(t) || s.laut * S < 0.25 ? this.melde('live', { text: '' }) : this.melde('diktat', { text: t }); }
    if (s.geweckt && !norm(rein)) { this.rufEnde = s.zuletzt; this.wecken(); return this.melde('wach', {}); } if (!norm(rein) || (!s.geweckt && UNFUG.test(t))) return this.melde('live', { text: '' });
    if (this.dauer && !s.geweckt && !this.fragt && !this.gerufen) { if (norm(rein).split(' ').length > 1 || verstehe(rein, this.apps) || shortcutName(rein, this.namen)) this.melde('satz', { text: rein, geweckt: true, nebenbei: true }); return; }
    if (this.#meins(s)) { this.fragt = this.gerufen = false; this.melde('satz', { text: rein, geweckt: true }); } else if (s.zeigt && verstehe(rein, this.apps)) this.melde('satz', { text: rein, geweckt: false });
  }
}
