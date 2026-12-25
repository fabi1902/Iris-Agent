// Eigene Shortcuts: ein Name und in normalen Worten, was dann passieren soll. Lesbare Datei im Iris-Ordner, „## Name“ und darunter der Auftrag.
import { readFileSync, writeFileSync } from 'node:fs'; import { norm, shortcutName } from './befehle.js'; import { T, en } from './sprache.js';
const KOPF = `# Iris-Shortcuts

Sag „Iris“ und den Namen, dann passiert, was darunter steht. Bequemer geht es in der Zentrale: „Iris, öffne die Zentrale“.
`, KOPF_EN = `# Iris shortcuts

Say “Iris” and the name, and what's written below it happens. It's easier in the hub: “Iris, open the hub”.
`, GEHEIM = /passwor|kennwort|\biban\b|kreditkart|kartennummer|credit card|card number|\bpin\b|\btan\b/i;
export class Shortcuts {
  constructor(pfad) { this.pfad = pfad; }
  liste() { let s; try { s = readFileSync(this.pfad, 'utf8'); } catch { return []; } return s.replace(/\r/g, '').split(/^## /m).slice(1).map((b) => { const i = (b + '\n').indexOf('\n'); return { name: b.slice(0, i).trim().slice(0, 60), text: b.slice(i + 1).trim().slice(0, 1500) }; }).filter((x) => x.name && x.text); }
  #sichern(L) { writeFileSync(this.pfad, (en() ? KOPF_EN : KOPF) + L.map((x) => `\n## ${x.name}\n${x.text}\n`).join('')); }
  /** alt: bisheriger Name beim Ändern. Liefert {ok, text} */
  setze(name, text, alt) {
    const n = String(name ?? '').replace(/[#\n\r]+/g, ' ').replace(/^[\s„"“.,!]+|[\s"“”.,!?]+$/g, '').slice(0, 60), t = String(text ?? '').replace(/^## /gm, '').trim().slice(0, 1500); if (norm(n).length < 3) return { ok: false, text: T('Der Name braucht mindestens drei Buchstaben.') }; if (t.length < 3) return { ok: false, text: T('Schreib noch dazu, was passieren soll.') }; if (GEHEIM.test(t)) return { ok: false, text: T('Passwörter und Kontodaten gehören nicht in einen Shortcut.') };
    const L = this.liste(), i = L.findIndex((x) => norm(x.name) === norm(alt ?? n)), d = L.findIndex((x) => norm(x.name) === norm(n)); if (alt && d >= 0 && d !== i) return { ok: false, text: T('„{0}“ gibt es schon.', n) }; if (i >= 0) L[i] = { name: n, text: t }; else { if (L.length >= 50) return { ok: false, text: T('Mehr als 50 Shortcuts gehen nicht.') }; L.push({ name: n, text: t }); } this.#sichern(L); return { ok: true, text: n };
  }
  weg(name) { const L = this.liste(), R = L.filter((x) => norm(x.name) !== norm(name)); if (R.length === L.length) return { ok: false, text: T('„{0}“ gibt es nicht.', name) }; this.#sichern(R); return { ok: true, text: name }; }
  finde(satz) { const L = this.liste(), n = shortcutName(satz, L.map((x) => x.name)); return n ? L.find((x) => x.name === n) : null; }
}
