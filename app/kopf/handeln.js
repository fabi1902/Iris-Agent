// Führt Aktionen aus, egal ob sie aus einem festen Befehl oder von Claude kommen. Hier sitzen alle Sicherungen.
import { MODELLE } from './claude.js'; import { verstehe, app, norm, seiten } from './befehle.js'; import { T, tastenName, en } from './sprache.js';
const HEIKEL = /\b(ab)?(ge)?(send|schick)\w*|lösch|entfern|\bkauf|bestell|bezahl|überweis|buchen|veröffentlich|\bpost(en)?\b|teilen|papierkorb|deinstall|formatier|zurücksetz|überschreib|herunterfahr|neu starten|abmeld|kündig|akzeptier|zustimm|erlaub|zulassen|\b(send|submit|delete|remove|discard|buy|pay|purchase|order|checkout|publish|post|share|uninstall|reset|sign out|log out|accept|agree|allow)\b/i;
const CHAT = /whatsapp|discord|telegram|slack|teams|outlook|olk|signal|messenger|thunderbird|gmail|instagram|posteingang|inbox|chat/i, KONSOLE = /^(windowsterminal|cmd|powershell|pwsh|conhost|wt|mintty|regedit|taskmgr)$/i;
const ART = { Button: 'Knopf', Hyperlink: 'Link', TabItem: 'Tab', MenuItem: 'Menü', ListItem: 'Eintrag', Edit: 'Textfeld', ComboBox: 'Auswahl', CheckBox: 'Häkchen', RadioButton: 'Option', TreeItem: 'Eintrag', SplitButton: 'Knopf', DataItem: 'Eintrag' };
const schlaf = (s) => new Promise((r) => setTimeout(r, s * 1000));

/** win: {senden(t, o), frage(t, o) → Promise}, ui: {send(t, o), frage(text) → Promise<bool>}, system: {url(u), start(app), apps()} */
/** Kurz sagen, was passiert ist. Erst nach dem Erfolg, nie vorher. */
const TASTENWORT = { lauter: 'Lauter.', leiser: 'Leiser.', stumm: 'Ton umgeschaltet.', pause: 'Okay.', 'nächstes': 'Nächstes.', voriges: 'Voriges.', 'strg+c': 'Kopiert.', 'strg+v': 'Eingefügt.', 'strg+z': 'Rückgängig.', 'strg+s': 'Gespeichert.' }, FENSTERWORT = { voll: 'Ist groß.', klein: 'Ist unten.', zu: 'Ist zu.', links: 'Ist links.', rechts: 'Ist rechts.', mitte: 'Ist in der Mitte.', vorn: 'Ist vorn.' }, NAMEN = { youtube: 'YouTube', chatgpt: 'ChatGPT', github: 'GitHub', whatsapp: 'WhatsApp' }, gross = (s) => NAMEN[s.toLowerCase()] ?? s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
export const quittung = (a) => { const auf = (n, neu) => T(neu ? '{0} wird geöffnet.' : '{0} ist vorn.', n); return { oeffne: () => auf(a.app?.name ?? a.name, a.neu), url: () => (a.name ? auf(gross(a.name), true) : T('Wird geöffnet.')), hole: () => auf(gross(a.name), a.neu), klickname: () => T('Geklickt.'), klick: () => T('Geklickt.'), klickhier: () => T('Geklickt.'), taste: () => T(TASTENWORT[a.k] ?? 'Okay.'), laut: () => T('Lautstärke {0}.', a.wert), fenster: () => T(FENSTERWORT[a.tu]), desktop: () => T('Alles unten.'), uebersicht: () => T('Deine Fenster.'), tippe: () => T('Geschrieben.') }[a.a]?.() ?? ''; };
const glatt = (s) => norm(s).replace(/[-–—|()]/g, ' ').replace(/\s+/g, ' ').trim(), passt = (text, wort) => { const k = ` ${glatt(text)} `, q = glatt(wort); if (!q) return 0; return k.includes(` ${q} `) ? 2 : q.length > 3 && k.replace(/ /g, '').includes(q.replace(/ /g, '')) ? 1 : 0; };

export class Handeln {
  constructor({ win, ui, system, kopf, einst, merk, kurz }) { Object.assign(this, { win, ui, system, kopf, einst, merk, kurz }); this.verlauf = []; this.lauf = 0; }
  /** Maus, Touchpad oder Tastatur benutzt: Der Auftrag wartet kurz, statt abzubrechen. Anhalten geht mit „Stopp“. */
  mensch(an) { this.belegt = an; if (an) this.gestoert = true; }
  async #frei_(da) { for (let i = 0; i < 100 && this.belegt && da(); i++) { if (i === 8) this.ui.send('stand', { stand: 'handelt', text: T('Ich warte, bis du fertig bist') }); await schlaf(0.1); } return da(); }
  /** Klick oder Taste. Kam die Person genau dazwischen, gleich noch einmal. */
  async #tun(t, o, da, sek) { let r; for (let i = 0; i < 4; i++) { if (!(await this.#frei_(da))) return { ok: false, text: 'Angehalten' }; r = await this.win.frage(t, o, sek); if (r.ok !== false || t === 'tippe' || !/Vorrang/.test(r.text ?? '')) return r; await schlaf(0.4); } return r; }
  stopp(grund) { if (!this.aktiv) return false; this.log?.('Angehalten: ' + (grund ?? 'Stopp oder neuer Satz')); this.lauf++; this.aktiv = false; this.kopf.stopp(); this.ui.send('stand', { stand: 'ruhe', text: this.pruefend ? '' : grund ?? T('Angehalten') }); this.pruefend = false; setTimeout(() => this.einst.claude && this.kopf.warm(), 300); return true; }

  async satz(text, k = {}) {
    // Dauerhaftes Zuhören: Nebenbei Gesagtes darf einen laufenden Auftrag nicht abbrechen
    const S = k.nurFest ? null : k.shortcut ?? this.kurz?.finde(text); if (k.nebenbei && this.aktiv && !S && !verstehe(text, this.system.apps())) return; if (this.aktiv) this.stopp(); this.kopf.frisch?.(); const nr = ++this.lauf; this.aktiv = true; const da = () => nr === this.lauf; this.k = k; this.bild = null; this.shortcut = S; this.sendeWunsch = /\b(send|schick|abschick|absend)/i.test(text + ' ' + (S?.text ?? ''));      // ausdrücklich verlangt: dann nicht noch einmal fragen
    this.gemerktN = 0; this.pruefend = false; clearTimeout(this.lernT); const E = (this.eintrag = { t: Date.now(), satz: text, tat: [], selbst: [], sag: '' }); this.verlauf.push(E); if (this.verlauf.length > 6) this.verlauf.shift();
    try {
      const fest = S ? (norm(text).length <= norm(S.name).length + 12 ? verstehe(S.text, this.system.apps()) : null) : verstehe(text, this.system.apps()); if (S) this.ui.send('hinweis', { text: S.name });      // reine Festbefehle laufen auch ohne Claude
      if (fest) { for (const a of fest) { if (!da()) return; const erg = await this.tu(a, da); if (erg === false) return; if (erg === 'kopf') { if (!this.einst.claude) return this.ui.send('sag', { text: T('{0} finde ich nicht.', gross(a.name)) }); this.ui.send('stand', { stand: 'denkt' }); return void (await this.#frei(text, da)); } } if (da()) { this.ui.send('stand', { stand: 'ruhe' }); const Q = fest.map(quittung).filter(Boolean); if (Q.length) this.ui.send('sag', { text: Q.length > 2 ? T('Erledigt.') : Q.join(' ') });
        // Frisch geöffnet heißt noch nicht am Ziel: Claude sieht nach, ob etwas dazwischenkam, etwa eine Kontoauswahl
        if (fest.some((a) => a.neu)) { E.neu = true; if (this.einst.claude && this.einst.sehen && !k.nurFest) { this.pruefend = true; await schlaf(1.5); if (da()) await this.#frei(S ? S.text : text, da, true); } } } return; }
      if (k.nurFest || (k.nebenbei && !S && !this.einst.claude)) return; if (!this.einst.claude) return this.ui.send('sag', { text: T('Das kann ich ohne Claude nicht. Du kannst es in der Einführung einschalten.') });
      this.ui.send('stand', { stand: 'denkt' }); await this.#frei(text, da);
    } catch (e) { if (e.art === 'anmeldung') this.kopf.stopp(); if (da() && e.art !== 'stopp') this.ui.send('fehler', { art: e.art ?? 'fehler', text: T(e.art === 'anmeldung' ? 'Deine Claude-Anmeldung ist abgelaufen.' : e.art === 'limit' ? 'Dein Claude-Limit ist gerade erreicht.' : e.art === 'fehlt' ? 'Claude Code ist nicht installiert.' : e.message.slice(0, 140)) }); }
    finally { if (da()) { this.aktiv = this.pruefend = false; this.ui.send('stand', { stand: 'ruhe' }); } }
  }

  /** Klickt die Person kurz nach einem Auftrag selbst, fehlte vielleicht ein Schritt. Daraus lernt Iris. */
  async handklick(p) {
    const E = this.eintrag; if (this.pruefend) this.stopp(); if (!E || !this.einst.claude || !this.einst.sehen || this.aktiv || Date.now() - E.t > 40000 || E.selbst.length >= 4) return;
    const w = await this.win.frage('was', { x: p.x, y: p.y }, 2); if (!w.ok || w.pw || !w.name) return; E.selbst.push(`"${w.name.slice(0, 50)}"${w.f ? ` in "${w.f.titel.slice(0, 50)}"` : ''}`); if (!E.neu || E.gelernt) return;
    clearTimeout(this.lernT); this.lernT = setTimeout(() => this.#lerne(E), 7000);
  }
  async #lerne(E) {
    if (this.aktiv || this.eintrag !== E || this.kopf.offen) return; E.gelernt = true; const nr = this.lauf;
    try { await this.kopf.frage(`Kein neuer Auftrag, nur dazulernen. Auf den Satz "${E.satz}" hat Iris ausgeführt: ${E.tat.join(', ')}. Danach hat die Person selbst geklickt: ${E.selbst.join(', dann ')}.\n${this.#wissen()}\nWar davon etwas ein fehlender Schritt, der beim nächsten Mal wieder nötig ist (Konto wählen, Hinweis schließen)? Dann antworte mit "merke" und "fertig". Hat die Person nur normal weitergemacht (Video, Link, Inhalt angeklickt), antworte nur mit "fertig". Andere Aktionen werden nicht ausgeführt.`, null, (a) => { if (nr === this.lauf && a.a === 'merke') this.tu(a, () => true, true); }); this.log?.('Claude: Lernrunde fertig'); } catch (e) { this.log?.('Lernrunde: ' + (e.art ?? e.message)); }
  }
  #wissen() { const L = this.merk?.liste() ?? []; return `Gemerkt:${L.length ? '\n' + L.map((x, i) => `${i + 1}. ${x}`).join('\n') : ' noch nichts'}${this.kurz?.liste().length ? '\nShortcuts:\n' + this.kurz.liste().slice(0, 30).map((x) => `- "${x.name}": ${x.text.replace(/\s+/g, ' ').slice(0, 300)}`).join('\n') : ''}`; }
  #vorher() { const V = this.verlauf.filter((e) => e !== this.eintrag && Date.now() - e.t < 600000).slice(-4); return V.length ? '\nVorherige Aufträge, der neueste zuletzt:\n' + V.map((e) => `- "${e.satz}" → ${e.tat.join(', ') || 'nichts ausgeführt'}${e.sag ? `; du hast gesagt: "${e.sag}"` : ''}${e.selbst.length ? `; danach hat die Person selbst geklickt: ${e.selbst.join(', ')}` : ''}`).join('\n') : ''; }

  async #frei(satz, da, kontrolle) {
    this.gesagt = false; let getan = 0, pruefungen = 0, ungesehen = false; const [l, tabs] = await Promise.all([this.win.frage('liste', {}), this.einst.sehen ? this.win.frage('tabs', {}, 2) : null]), z = this.k.zeig; let text = `Satz: "${satz}"`, weiter = true;
    for (let r = 0; r < 14 && weiter && da(); r++) {
      weiter = false; const vorn = r ? await this.#vorn() : l.vorn, [b, e] = this.einst.sehen ? await Promise.all([this.win.frage('foto', { max: 1560, ...(this.ausschnitt ?? {}) }), vorn ? this.win.frage('elemente', { hwnd: vorn.hwnd }, 3) : null]) : [null, null]; this.bild = b; this.teile = e?.items ?? []; if (!da()) return;
      const f = (x) => Math.round(((x ?? 0) - (this.ausschnitt?.x ?? 0)) * (b?.k ?? 1)), g = (y) => Math.round((y - (this.ausschnitt?.y ?? 0)) * (b?.k ?? 1));
      if (r === 0) text = (kontrolle ? `Kontrolle. Auf den Satz "${satz}" hat Iris eben schon selbst ausgeführt: ${this.eintrag.tat.join(', ')}. Mach das nicht noch einmal. Sieh nach, ob das Ziel erreicht ist. Wenn ja: "sag" und "fertig". Lädt es noch: "warte" und "schau". Steht etwas im Weg (Kontoauswahl, Hinweis): lös es wie unter Gemerkt beschrieben oder frag kurz.` : text) + `\n${this.#wissen()}${this.#vorher()}`; if (r === 0 && this.shortcut && !kontrolle) text = `Das ist der Shortcut "${this.shortcut.name}" der Person. Auftrag: ${this.shortcut.text}\n${text}`; else if (r === 0 && this.k.nebenbei && !kontrolle) text = `Iris hört gerade dauerhaft zu, der Satz kam ohne "Iris" davor. Ist er kein Wunsch und keine Frage an dich (Gespräch mit anderen, Selbstgespräch, Ton aus einem Video), antworte nur mit "fertig" und merk dir nichts. Im Zweifel nichts tun.\n${text}`; if (r === 0) text += `\nZeigestelle: ${z ? `(${f(z.x)}, ${g(z.y)})${z.f ? ` auf Fenster "${z.f.titel}"` : ''}` : 'keine'}\nVorderes Fenster: ${l.vorn ? `"${l.vorn.titel}" (${l.vorn.app})` : 'keins'}\nOffene Fenster: ${l.items.slice(0, 10).map((w) => `"${w.titel.slice(0, 60)}" (${w.app})`).join(', ') || 'keine'}\n${tabs?.items?.length ? `Offene Browser-Tabs: ${tabs.items.slice(0, 25).map((t) => `"${t.name.slice(0, 70)}"`).join(', ')}\n` : ''}${b ? `Bildschirmfoto: ${b.w}x${b.h}` : 'Kein Bildschirmfoto erlaubt: nutze nur oeffne, url, tippe, taste, fenster, sag.'}`; else text = b ? `${ungesehen ? 'Dein Ergebnis hast du noch nicht gesehen, deshalb wurde noch nichts gesagt. Prüf es jetzt: Stimmt es, dann "sag" und "fertig". Fehlt noch etwas, mach weiter.\n' : ''}Neues Bildschirmfoto: ${b.w}x${b.h}. Vorderes Fenster: ${vorn ? `"${vorn.titel}"` : 'keins'}` : 'Ausgeführt.'; if (this.teile.length) text += '\nKnöpfe und Felder im vorderen Fenster (nr Name Art):\n' + this.teile.map(([n, t], i) => `${i} ${n || '(ohne Namen)'} ${ART[t] ?? t}`).join('\n');
      const S = [], t0 = Date.now(); let offenbar = false, veraltet = false; this.gestoert = false; const vorher = vorn?.hwnd; ungesehen = false; let erste = 0, laeuft = Promise.resolve();
      await this.kopf.frage(text, b?.bild, (a) => { erste ||= Date.now() - t0; S.push(a); laeuft = laeuft.then(async () => { if (!da() || this.halt || veraltet) return;
        // Hat die Person inzwischen selbst das Fenster gewechselt, passt der Plan nicht mehr: neu hinsehen statt blind klicken
        if (this.gestoert && this.einst.sehen && !offenbar && ['klick', 'tippe', 'taste', 'scroll'].includes(a.a) && (await this.#frei_(da)) && (await this.#vorn())?.hwnd !== vorher) { veraltet = weiter = true; return; } if (a.a === 'schau') { weiter = true; return; }
        // Erfolg erst melden, wenn Claude ihn gesehen hat
        if ((a.a === 'sag' && !/\?\s*$/.test(String(a.text)) || a.a === 'fertig') && offenbar && !weiter && this.einst.sehen && pruefungen < 3) { pruefungen++; ungesehen = weiter = true; } if (ungesehen && ['sag', 'fertig'].includes(a.a)) return; if (a.a === 'sag' && /\?\s*$/.test(String(a.text))) offenbar = false; if (!['sag', 'fertig', 'warte', 'zeig', 'merke', 'vergiss', 'shortcut'].includes(a.a)) getan++; if (a.a === 'sag') { this.gesagt = true; this.eintrag.sag = String(a.text ?? '').slice(0, 160); } const erg = await this.tu(a, da, true); if (['url', 'klick'].includes(a.a) || (a.a === 'taste' && /enter/.test(a.k)) || a.neu) offenbar = true; if (a.neu) this.eintrag.neu = true; if (erg === false || erg === 'kopf') this.halt = true; if (erg === 'kopf') this.ui.send('sag', { text: T('{0} finde ich nicht.', gross(String(a.name))) }); }); }); this.log?.(`Claude: erste Aktion nach ${erste} ms, fertig nach ${Date.now() - t0} ms: ${S.map((a) => a.a).join(', ')}${this.halt ? ' (abgebrochen)' : ''}`); await laeuft; if (this.halt) { this.halt = false; return; }
      if (weiter && !this.einst.sehen) weiter = false; if (weiter) await schlaf(S.some((a) => ['url', 'oeffne'].includes(a.a) || a.neu) ? 1.6 : 0.6);
    }
    if (da() && getan && !this.gesagt) this.ui.send('sag', { text: T('Erledigt.') });
  }
  #punkt(a) { const k = this.bild?.k ?? 1; return { x: Math.round(+a.x / k) + (this.ausschnitt?.x ?? 0), y: Math.round(+a.y / k) + (this.ausschnitt?.y ?? 0) }; }
  async #vorn() { return (await this.win.frage('liste', {})).vorn; }
  async #ziel(a) { if (a.titel || a.name) { const q = norm(a.titel ?? a.name), l = await this.win.frage('liste', {}); return l.items.find((w) => norm(w.titel).includes(q) || norm(w.app).includes(q)) ?? null; } return this.k.zeig?.f ?? (await this.#vorn()); }
  async #darf(text, da) { this.ui.send('stand', { stand: 'fragt' }); const j = await this.ui.frage(text); if (da()) this.ui.send('stand', { stand: 'handelt' }); return j && da(); }

  /** Eine Aktion. frei: kommt von Claude und wird strenger geprüft. Liefert false, wenn der Auftrag hier enden soll. */
  async tu(a, da, frei) {
    const sagen = (t) => this.ui.send('sag', { text: t }), pruef = (r) => { if (r?.ok === false) { sagen(T(r.text || 'Das hat nicht geklappt.')); return false; } return true; };
    if (frei && !['sag', 'fertig', 'warte'].includes(a.a)) this.ui.send('stand', { stand: 'handelt', aktion: a.a, text: { oeffne: T('Öffne {0}', a.name), url: T('Öffne Webseite'), tippe: T('Schreibe'), klick: T('Klicke'), taste: tastenName(a.k), scroll: T('Scrolle'), fenster: T('Fenster {0}', T(a.tu)), zeig: a.text }[a.a] ?? '' });
    if (!['sag', 'fertig', 'warte', 'merke', 'vergiss', 'zentrale', 'shortcut', 'uhr', 'stimme', 'haende', 'modell', 'sprache', 'dauer'].includes(a.a) && this.eintrag?.tat.length < 14) this.eintrag.tat.push([a.a, a.app?.name ?? a.name ?? a.k ?? a.tu ?? (a.a === 'url' ? String(a.url).slice(0, 80) : a.a === 'klick' && this.teile?.[a.nr]?.[0]) ?? ''].filter(Boolean).join(' '));
    switch (a.a) {
      case 'oeffne': { const p = a.app ?? app(String(a.name), this.system.apps()), l = await this.win.frage('liste', {}), q = norm(p?.name ?? a.name), w = l.items.find((w) => norm(w.app) === q || norm(w.titel) === q || norm(w.titel).endsWith(' ' + q) || (q.length > 4 && norm(w.app).startsWith(q.split(' ')[0]))); if (w) return pruef(await this.win.frage('fenster', { hwnd: w.hwnd, tu: 'vorn' })); if (!p) { sagen(T('{0} finde ich nicht.', a.name)); return false; } if (!frei && this.einst.claude && this.merk?.betrifft(p.name)) return 'kopf'; a.neu = true; this.system.start(p); await this.win.frage('neu', { vor: l.items.map((w) => w.hwnd), art: 'app' }, 14); return true; }
      case 'hole': {
        // Erst offene Fenster, dann Browser-Tabs im Hintergrund, dann Programme, zuletzt die Webseite
        const q = norm(String(a.name)), l = await this.win.frage('liste', {}), beste = (L, text) => L.map((x) => [text(x), x]).filter((x) => x[0]).sort((x, y) => y[0] - x[0])[0]?.[1], W = beste(l.items, (w) => Math.max(passt(w.titel, q), passt(w.app, q) * 1.5)); if (W) return pruef(await this.win.frage('fenster', { hwnd: W.hwnd, tu: 'vorn' }));
        const T = beste((await this.win.frage('tabs', {}, 4)).items ?? [], (t) => { const p = passt(t.name, q); return p && p + (/audio|wiedergabe|playing/i.test(t.name) ? 0.5 : 0); }); if (!da()) return false; if (T) return pruef(await this.win.frage('tab', { hwnd: T.hwnd, name: T.name }));
        if (!frei && this.einst.claude && this.merk?.betrifft(q)) return 'kopf';      // dazu gibt es einen Merksatz: Claude kennt den richtigen Weg
        const p = app(q, this.system.apps()); a.neu = true; if (p) return this.tu({ a: 'oeffne', app: p }, da, frei); const u = a.url ?? seiten()[q]; return u ? this.tu({ a: 'url', url: u }, da, frei) : 'kopf';
      }
      case 'dauer': this.ui.send('dauer', { an: a.an }); return true;
      case 'haende': this.system.einst({ haende: a.an }); sagen(T(a.an ? 'Ich sehe deine Hände wieder.' : 'Kamera ist aus, ich höre weiter zu.')); return true;
      case 'modell': this.system.einst({ modell: a.modell }); if (!frei && this.einst.claude) { this.kopf.frisch(); this.kopf.warm(); } sagen(T('Ich nutze jetzt {0}.', MODELLE[a.modell])); return true;
      case 'sprache': if (frei) return true; this.system.einst({ sprache: a.sprache }); if (this.einst.claude) { this.kopf.frisch(); this.kopf.warm(); } sagen(T('Ich spreche jetzt Deutsch.')); return true;
      case 'stimme': this.system.einst({ stimme: a.an }); sagen(T(a.an ? 'Ich spreche wieder.' : 'Ich bin still und blende Antworten nur ein.')); return true;
      case 'merke': { if (!frei && this.einst.claude && !this.merk.geheim(a.text)) return 'kopf';      // Claude formuliert einen sauberen Satz daraus und ersetzt Überholtes
        if (frei && ++this.gemerktN > 2) return true; const r = this.merk.merke(a.text, a.statt); if (!r.ok) { if (!frei) sagen(r.text); return !!frei; } this.system.neu(); if (!r.alt || !frei) this.ui.send('merk', { text: r.text }); this.log?.('Gemerkt (' + this.merk.liste().length + ' Merksätze)'); return true; }
      case 'vergiss': { if (frei && !/vergiss|vergess|lösch|streich|merk|forget|delete|remove|remember|note/i.test(this.eintrag.satz)) return true; const r = this.merk.vergiss(a.nr); this.system.neu(); sagen(r.ok ? T('Vergessen: {0}', r.text) : r.text); return true; }
      case 'zentrale': this.system.zentrale(a.seite); return true;
      case 'shortcut': { if (frei && !/shortcut|skill|kurzbefehl|wenn ich|immer wenn|leg\b.*\ban\b|when i|whenever/i.test(this.eintrag.satz)) return true; const r = this.kurz.setze(a.name, a.text); if (r.ok) { this.system.neu(); this.ui.send('merk', { text: T('Shortcut „{0}“', r.text) }); } else sagen(r.text); return true; }
      case 'desktop': await this.system.desktop(); return true;
      case 'uebersicht': await this.system.uebersicht(); return true;
      case 'url': { let u; try { u = new URL(a.url); } catch { return false; } if (!/^https?:$/.test(u.protocol)) return false; const l = await this.win.frage('liste', {}); this.system.url(u.href); await this.win.frage('neu', { vor: l.items.map((w) => w.hwnd), art: 'web' }, 5); return true; }
      case 'klickname': {
        const v = await this.#vorn(), q = norm(a.name), E = v ? (await this.win.frage('elemente', { hwnd: v.hwnd }, 4)).items : [], wert = ([n]) => { const k = norm(n); return k === q ? 3 : k.startsWith(q) ? 2 : ` ${k} `.includes(` ${q} `) ? 1.5 : q.length > 3 && k.includes(q) ? 1 : 0; }, b = E.map((e) => [wert(e) - e[0].length / 1000, e]).sort((x, y) => y[0] - x[0])[0]; if (!b || b[0] < 0.5) return 'kopf';
        this.ui.send('zeiger', { x: b[1][2], y: b[1][3] }); await schlaf(0.15); return pruef(await this.#tun('klick', { x: b[1][2], y: b[1][3], art: 'links' }, da));
      }
      case 'klick': case 'klickhier': {
        const e = a.a === 'klick' && Number.isInteger(a.nr) ? this.teile?.[a.nr] : null, p = e ? { x: e[2], y: e[3] } : a.a === 'klick' ? this.#punkt(a) : this.k.zeig; if (!p || !Number.isFinite(p.x)) { sagen(T('Zeig mit dem Finger auf die Stelle.')); return false; }
        if (frei) { const w = await this.win.frage('was', { x: p.x, y: p.y }); if (w.pw) { sagen(T('Passwörter gibst du bitte selbst ein.')); return false; } if (KONSOLE.test(w.f?.app ?? '')) { if (!(await this.#darf(T('Soll ich in {0} klicken?', w.f.app), da))) return false; } else if (w.name.length < 60 && HEIKEL.test(w.name) && !(this.sendeWunsch && /^\W*(nachricht )?(ab)?(senden?|schicken|send)( message)?\W*$/i.test(w.name)) && !(await this.#darf(T('Soll ich „{0}“ drücken?', w.name), da))) return false; if (!da()) return false; this.ui.send('zeiger', p); await schlaf(0.22); }
        return pruef(await this.#tun('klick', { x: p.x, y: p.y, art: a.art ?? 'links' }, da));
      }
      case 'tippe': { if (frei) { const v = await this.#vorn(); if (KONSOLE.test(v?.app ?? '') && !(await this.#darf(T('Soll ich in die Konsole schreiben?'), da))) return false; } return da() && pruef(await this.#tun('tippe', { text: String(a.text ?? '') }, da, 60)); }
      case 'taste': {
        const k = norm(String(a.k)).replace(/ /g, ''); if (frei) { if (/win\+(r|x)|strg\+alt\+entf/.test(k)) return false; const v = await this.#vorn(); if ((k.includes('enter') && (CHAT.test(v?.app + ' ' + v?.titel) || KONSOLE.test(v?.app ?? ''))) || /entf|delete|alt\+f4/.test(k)) if (!(this.sendeWunsch && k === 'enter' && !KONSOLE.test(v?.app ?? '')) && !(await this.#darf(k.includes('enter') ? T('Soll ich das abschicken?') : T('Soll ich {0} drücken?', tastenName(a.k)), da))) return false; }
        const mal = a.mal ?? (frei && /^(lauter|leiser)$/.test(k) ? 5 : 1); for (let i = 0; i < Math.min(50, mal); i++) { if (!da()) return false; if (!pruef(await this.#tun('taste', { k: String(a.k) }, da))) return false; } return true;
      }
      case 'laut': a.wert = Math.max(0, Math.min(100, +a.wert || 0)); for (let i = 0; i < 50; i++) await this.win.frage('taste', { k: 'leiser' }); for (let i = 0; i < Math.round(a.wert / 2); i++) await this.win.frage('taste', { k: 'lauter' }); return true;
      case 'scroll': { if (frei && Number.isFinite(+a.x)) this.win.senden('maus', this.#punkt(a)); this.ui.send('rollen', { d: Math.max(-6000, Math.min(6000, +a.d || 0)) }); return true; }
      case 'fenster': { const w = await this.#ziel(a); if (!w) { sagen(T('Welches Fenster meinst du?')); return false; } if (!['voll', 'klein', 'zu', 'links', 'rechts', 'mitte', 'vorn'].includes(a.tu)) return false; if (frei && a.tu === 'zu' && !(await this.#darf(T('Soll ich „{0}“ schließen?', w.titel.slice(0, 50)), da))) return false; return pruef(await this.win.frage('fenster', { hwnd: w.hwnd, tu: a.tu })); }
      case 'zeig': this.ui.send('kreis', { ...this.#punkt(a), r: Math.max(24, (+a.r || 50) / (this.bild?.k ?? 1)), text: String(a.text ?? '').slice(0, 80) }); return true;
      case 'warte': await schlaf(Math.min(5, +a.s || 1)); return true;
      case 'sag': sagen(String(a.text ?? '').slice(0, 400)); return true;
      case 'uhr': sagen(T('Es ist {0} Uhr.', new Date().toLocaleTimeString(en() ? 'en-US' : 'de-DE', { hour: 'numeric', minute: '2-digit' }))); return true;
      case 'diktat': case 'schlaf': case 'einfuehrung': case 'ende': case 'menue': this.ui.send(a.a, {}); return true;
    }
    return true;
  }
}
