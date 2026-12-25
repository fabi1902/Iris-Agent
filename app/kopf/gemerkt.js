// Was Iris dazulernt. Eine lesbare Datei im Iris-Ordner: Jede Zeile mit „- “ ist ein Merksatz. Sie wird vor jedem Auftrag frisch gelesen, von Hand ändern geht also jederzeit.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { norm } from './befehle.js'; import { T, en } from './sprache.js';
const KOPF = `# Was Iris sich gemerkt hat

Iris liest diese Datei vor jedem freien Wunsch und ergänzt sie selbst.
Du kannst jede Zeile ändern oder löschen. Passwörter gehören hier nicht hinein.

`, KOPF_EN = `# What Iris remembers

Iris reads this file before every free-form request and adds to it.
You can change or delete any line. Passwords don't belong here.

`, kopf = () => (en() ? KOPF_EN : KOPF), GEHEIM = /passwor|kennwort|\bpin\b|\btan\b|\biban\b|kreditkart|kartennummer|zugangscode|\btoken\b|credit card|card number|social security|api.?key|\d[\d -]{7,}\d/i, MAX = 60;
const ALLGEMEIN = new Set(['google', 'microsoft', 'windows', 'öffne', 'immer', 'open', 'always']);
export class Gemerkt {
  constructor(pfad) { this.pfad = pfad; this.letzte = null; }
  #zeilen() { try { return readFileSync(this.pfad, 'utf8').split(/\r?\n/); } catch { return kopf().split('\n'); } }
  #sichern(Z) { writeFileSync(this.pfad, Z.join('\n').replace(/\n*$/, '\n')); }
  anlegen() { if (!existsSync(this.pfad)) this.#sichern(kopf().split('\n')); return this.pfad; }
  liste() { return this.#zeilen().filter((z) => /^\s*[-*] \S/.test(z)).map((z) => z.replace(/^\s*[-*] /, '').trim().slice(0, 300)).slice(0, 100); }
  geheim(t) { return GEHEIM.test(t); }
  /** Liefert {ok, text}. statt: Nummer (ab 1) eines alten Merksatzes, der ersetzt wird. */
  merke(text, statt) {
    const t = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 220).replace(/^./, (c) => c.toUpperCase()), L = this.liste(); if (t.length < 5) return { ok: false, text: T('Das war zu kurz zum Merken.') };
    if (GEHEIM.test(t)) return { ok: false, text: T('Passwörter und Nummern merke ich mir nicht.') }; if (L.some((x) => norm(x) === norm(t))) return { ok: true, alt: true, text: t };
    const Z = this.#zeilen(), alt = L[statt - 1]; if (alt) { const i = Z.findIndex((z) => z.replace(/^\s*[-*] /, '').trim().slice(0, 300) === alt); this.letzte = { neu: t, alt: Z[i] }; Z[i] = '- ' + t; } else { if (L.length >= MAX) return { ok: false, text: T('Meine Merkliste ist voll. Lösch bitte ein paar Zeilen.') }; while (Z.length && !Z.at(-1).trim()) Z.pop(); if (!/^\s*[-*] /.test(Z.at(-1) ?? '')) Z.push(''); Z.push('- ' + t); this.letzte = { neu: t }; }
    this.#sichern(Z); return { ok: true, text: t };
  }
  /** Ohne Nummer: das zuletzt Gemerkte zurücknehmen */
  vergiss(nr) { const L = this.liste(), t = nr ? L[nr - 1] : this.letzte?.neu; if (!t) return { ok: false, text: T('Da ist nichts zu vergessen.') }; const Z = this.#zeilen(), i = Z.findIndex((z) => z.replace(/^\s*[-*] /, '').trim().slice(0, 300) === t); if (i < 0) return { ok: false, text: T('Da ist nichts zu vergessen.') }; if (!nr && this.letzte.alt) Z[i] = this.letzte.alt; else Z.splice(i, 1); this.letzte = null; this.#sichern(Z); return { ok: true, text: t }; }
  /** Gibt es einen Merksatz zu diesem Programm oder dieser Seite? */
  betrifft(name) { const W = norm(String(name)).split(/[^a-z0-9äöü]+/).filter((w) => w.length > 3 && !ALLGEMEIN.has(w)); return this.liste().some((z) => { const k = norm(z); return W.some((w) => k.includes(w)); }); }
}
