// Oberfläche von IRIS: verbindet Hände, Stimme, Anzeige und den Hauptprozess.
import { Gesten } from './hand/gesten.js'; import { kamera, besteKamera } from './kamera.js'; import { Ohr } from './ohr.js'; import { Auge, sicht } from './auge.js'; import { Intro } from './intro.js'; import { seiten, norm } from '/kopf/befehle.js'; import { T, en, setzeSprache } from '/kopf/sprache.js';
const $ = (q) => document.querySelector(q), dpr = () => devicePixelRatio, sende = window.iris.senden, body = document.body, jetzt = () => performance.now() / 1000;
const zeiger = $('#zeiger'), rahmen = $('#rahmen'), vorschau = $('#vorschau'), textBox = $('#text'), satzEl = $('#satz'), auge = new Auge($('#auge')); let g, cam, einst = {}, an = true, stand = 'ruhe', unterF = null, griff = null, unterT = 0, mensch = false, frage = null, textBis = 0, rollen = 0, zuletzt = -9, zahl = { ab: 0, greif: 0, los: 0, rad: 0, satz: 0, gehoert: 0, wisch: 0, diktat: 0, paar: 0, tab: 0 };
const arbeit = { l: 0, t: 0, r: 1, b: 1 };

// ---- Anzeige ----
export function sag(text, art = '', sek = 4) { satzEl.textContent = text = T(text ?? ''); textBox.className = text ? art : 'aus'; textBis = jetzt() + sek; }
function setzeStand(s) { stand = s; auge.stand = s === 'ruhe' && ohr.wach ? 'hoert' : s; }
let merk = null; function antworte(text) { text = T(text); sprich(text); if (/^(Vergessen|Forgotten)/.test(text)) merk = null; if (merk && jetzt() < merk.bis) { text += '  ·  ' + T('Gemerkt: {0}', merk.text); merk = null; } sag(text, 'iris', 3 + text.length * 0.07); }      // eingeblendet wird immer, gesprochen nur, wenn die Stimme an ist
function sprich(text) { if (!einst.stimme) return; const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().filter((x) => x.lang.startsWith(en() ? 'en' : 'de')); u.voice = v.find((x) => /natural|online/i.test(x.name)) ?? v.find((x) => (en() ? /aria|jenny|zira/i : /katja/i).test(x.name)) ?? v[0] ?? null; u.lang = en() ? 'en-US' : 'de-DE'; u.rate = 1.12; ohr.stummBis = performance.now() + 1500 + text.length * 90; u.onend = () => (ohr.stummBis = performance.now() + 250); speechSynthesis.cancel(); speechSynthesis.speak(u); }
function dauer(an) { ohr.dauer = !!an; if (!an) { ohr.wachBis = 0; ohr.gerufen = false; } body.classList.toggle('dauer', !!an); pling(an ? 520 : 880, an ? 1040 : 440); antworte(an ? 'Ich bleibe wach. „Das reicht“ beendet es.' : 'Okay, ich höre nur noch auf „Iris“.'); setzeStand('ruhe'); menue(); }
function still() { speechSynthesis.cancel(); ohr.stummBis = 0; }
let ton; function pling(f = 660, f2 = 990) { try { ton ??= new AudioContext(); const o = ton.createOscillator(), v = ton.createGain(), t = ton.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + 0.09); v.gain.setValueAtTime(0.05, t); v.gain.exponentialRampToValueAtTime(0.0005, t + 0.2); o.connect(v).connect(ton.destination); o.start(); o.stop(t + 0.2); } catch {} }
const kasten = (el, x, y, w, h) => { const d = dpr(); el.style.transform = `translate(${x / d}px,${y / d}px)`; el.style.width = w / d + 'px'; el.style.height = h / d + 'px'; };
const NAMEN = { zeigen: 'Maus', offen: 'Fenster', griff: 'Gegriffen', zwei: 'Scrollen' }; let gezeigt = +(localStorage.namen ?? 0);

// ---- Karten (Frage, Einführung): nur über ihnen nimmt das durchsichtige Fenster Klicks an ----
let ueber = null; const karten = () => [...document.querySelectorAll('.karte:not(.aus)')];
/** Was die Hand auf einer eigenen Karte trifft: der nächste Knopf, auch knapp daneben. null = keine Karte unter der Hand. */
function eigen(x, y) {
  const d = dpr(), px = x / d, py = y / d, weit = (e) => { const r = e.getBoundingClientRect(); return r.width ? Math.hypot(Math.max(0, r.x - px, px - r.right), Math.max(0, r.y - py, py - r.bottom)) : 1e9; };
  for (const k of karten()) { if (k === U || weit(k) > 0) continue; let e = null, w = 28; for (const b of k.querySelectorAll('button, .ziel:not(.weg)')) { const a = weit(b); if (a < w) { w = a; e = b; } } return { e }; } return null;
}
/** Klick der Hand auf eigenen Karten: direkt, ohne Umweg über die Windows-Maus */
function kartenklick(e) { if (!e) return; pling(660, 990); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); e.click(); }
let heller = null; function kartenTakt() { const e = g.modus === 'zeigen' && !offenU() ? eigen(g.x, g.y)?.e ?? null : null; if (e !== heller) { heller?.classList.remove('ueber'); e?.classList.add('ueber'); heller = e; } }
function karte() { const da = karten().length > 0; sende('klickbar', { an: false, hoeren: da }); ueber = null; }
addEventListener('mousemove', (e) => { const drin = !!document.elementFromPoint(e.clientX, e.clientY)?.closest('.karte:not(.aus)'); if (drin !== ueber) { ueber = drin; sende('klickbar', { an: drin, hoeren: karten().length > 0 }); } });
$('#frage').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) antwort(b.dataset.ja === '1'); });
function antwort(ja) { if (!frage) return; const f = frage; frage = null; ohr.frage = false; $('#frage').classList.add('aus'); karte(); if (f.tu) f.tu(ja); else sende('antwort', { id: f.id, ja }); }
function fragen(text, id, tu, ja = 'Ja', nein = 'Nein') { frage = { id, tu }; ohr.frage = true; $('#frage p').textContent = T(text); const b = document.querySelectorAll('#frage button'); b[0].textContent = T(ja); b[1].textContent = T(nein); $('#frage').classList.remove('aus'); pling(520, 700); karte(); }

// ---- Menü am Auge ----
let claude = null; function menue(offen) {
  const M = $('#menue'), [p, c, st, ha] = ['pause', 'claude', 'stimme', 'haende'].map((x) => M.querySelector(`[data-tu=${x}]`)); if (offen !== undefined) { if (offen && M.classList.contains('aus')) sende('claudestatus'); M.classList.toggle('aus', !offen); body.classList.toggle('menue', offen); karte(); if (!offen) sende('menuezu'); }
  M.querySelector('.modell').classList.toggle('weg', !einst.claude); for (const b of M.querySelectorAll('[data-modell]')) { const ja = b.dataset.modell === einst.modell; b.classList.toggle('an', ja); b.setAttribute('aria-pressed', ja); } for (const b of M.querySelectorAll('[data-sprache]')) { const ja = b.dataset.sprache === einst.sprache; b.classList.toggle('an', ja); b.setAttribute('aria-pressed', ja); }
  p.textContent = T(an ? 'Pause' : 'Weiter'); st.textContent = T(einst.stimme ? 'Stimme an' : 'Stimme aus'); ha.textContent = T(einst.haende === false ? 'Hände aus' : 'Hände an'); c.textContent = T(!einst.claude ? 'Claude aus' : claude === 'abgemeldet' ? 'Claude anmelden' : claude === 'fehlt' ? 'Claude fehlt' : 'Claude an'); M.querySelector('p').textContent = !an ? T('Kamera und Mikrofon sind aus.') : ohr.dauer ? T('Ich höre dauerhaft zu. „Das reicht“ beendet es.') : ohr.zuletzt ? T('Zuletzt gehört: „{0}“', ohr.zuletzt.slice(0, 90)) : T(ohr.bereit ? 'Sag „Iris“ und was du willst.' : 'Mein Gehör lädt noch.');
}
/** Sprache gewechselt: feste Texte neu setzen. Alles andere fragt beim Anzeigen nach. */
function beschriften() { document.documentElement.lang = einst.sprache; for (const e of document.querySelectorAll('[data-t]')) { e.dataset.t ||= e.textContent; e.textContent = T(e.dataset.t); } }
$('#menue').addEventListener('click', (e) => { const sprache = e.target.closest('button')?.dataset.sprache; if (sprache) return sende('einst', { sprache }); const modell = e.target.closest('button')?.dataset.modell; if (modell) return sende('einst', { modell }); const tu = e.target.closest('button')?.dataset.tu; if (!tu) return; if (tu === 'ende') return beenden(); if (tu === 'pause') { sende('zustand', { an: !an }); return menue(false); } if (tu === 'zentrale') { sende('zentrale'); return menue(false); } if (tu === 'haende') return sende('einst', { haende: einst.haende === false }); if (tu === 'stimme') return sende('einst', { stimme: !einst.stimme }); if (tu === 'claude') { if (einst.claude && claude === 'abgemeldet') { sende('anmelden'); return menue(false); } sende('einst', { claude: !einst.claude, ...(einst.claude ? {} : { sehen: false }) }); } });
function beenden() { menue(false); sag('Tschüss', 'iris', 2); auge.schlaeft = true; cam?.stopp(); ohr.strom?.getTracks().forEach((t) => t.stop()); setTimeout(() => sende('ende'), 450); }

// ---- Kleine Ziele: der Zeiger rastet auf dem nächsten Knopf ein ----
let mag = null, magT = 0; const magRand = 32, abstand = (x, y, [l, o, b, h]) => Math.hypot(Math.max(0, l - x, x - l - b), Math.max(0, o - y, y - o - h));
function einrasten(x, y) { if (!mag || abstand(x, y, mag.r) > magRand) return null; const [l, o, b, h] = mag.r, f = (v, a, s) => { const i = Math.min(s / 2, s < 70 ? s / 2 : 14); return Math.min(a + s - i, Math.max(a + i, v)); }; return { x: Math.round(f(x, l, b)), y: Math.round(f(y, o, h)) }; }
function magnetTakt(t) {
  const z = $('#ziel'), geht = g.modus && g.modus !== 'griff' && g.modus !== 'zwei' && !intro.offen && !ueber && !offenU(); if (mag && (!geht || abstand(g.x, g.y, mag.r) > magRand)) { mag = null; g.haft = null; z.classList.add('aus'); } if (!geht || g.gedrueckt) return;
  if (g.hand.v < 420 && t - magT > 0.09) { magT = t; sende('magnet', { x: Math.round(g.x), y: Math.round(g.y) }); }
}
function magnet(m) { if (!g?.modus || g.gedrueckt || Math.hypot(m.x - g.x, m.y - g.y) > 60) return; const z = $('#ziel'); if (!m.r || abstand(g.x, g.y, m.r) > magRand) { if (mag && abstand(g.x, g.y, mag.r) > 4) { mag = null; g.haft = null; z.classList.add('aus'); } return; } mag = { r: m.r, feld: m.feld }; g.haft = m.r; z.classList.remove('aus'); kasten(z, m.r[0] - 4, m.r[1] - 4, m.r[2] + 8, m.r[3] + 8); }

// ---- Ins Feld klicken und lossprechen ----
let feld = null, druck = null; const dEl = $('#diktat');
const HILFE = (f) => (f.suche ? 'Sprich einfach, ich suche dann danach' : 'Sprich einfach. „Senden“ schickt ab, „fertig“ beendet');
function feldAuf(m) {
  if (m.pw) return sag('Passwörter tippst du bitte selbst ein.', 'iris', 3); feld = { ...m, t: jetzt(), letzte: [] }; ohr.diktat = ohr.feld = true; dEl.classList.remove('aus'); diktatText(HILFE(m), true); const d = dpr(), b = dEl.getBoundingClientRect(), [x, y, , h] = m.r, oben = y / d - b.height - 12; dEl.style.transform = `translate(${Math.min(innerWidth - 700, Math.max(12, x / d))}px,${oben > 8 ? oben : Math.min(innerHeight - 60, (y + h) / d + 12)}px)`; pling(520, 780);
}
const diktatText = (t, leise) => { dEl.lastChild.textContent = T(t); dEl.classList.toggle('leise', !!leise); };
function feldZu() { if (!feld) return; feld = null; ohr.diktat = ohr.feld = false; dEl.classList.add('aus'); }
const tasten = (k, n = 1) => { for (let i = 0; i < n; i++) sende('taste', { k }); }, tippe = (t) => { feld.letzte.push(t.length); sende('tippe', { text: t }); };
function feldText(roh) {
  zahl.diktat++; feld.t = jetzt(); const s = norm(roh), E = en(), ab = E ? /^(?:send|send it|send (?:the )?message|submit|(?:press )?enter|search|start search)$/ : /^(?:(?:nachricht )?(?:senden|sende|abschicken|absenden)|schicke?(?: es| das)? ab|(?:drück )?enter|suchen|suche starten)$/; let m;
  if (ab.test(s)) { tasten('enter'); pling(700, 1200); feld.letzte = []; return feld.suche ? feldZu() : diktatText('Abgeschickt', true); }
  if ((E ? /^(?:new line|next line|new paragraph|line break)$/ : /^(?:neue zeile|absatz|zeilenumbruch|nächste zeile)$/).test(s)) return tasten('shift+enter'); if ((E ? /^(?:delete|clear|erase) (?:everything|all)$/ : /^(?:alles löschen|lösche? alles)$/).test(s)) { tasten('strg+a'); tasten('entf'); feld.letzte = []; return diktatText('Gelöscht', true); }
  if ((E ? /^(?:delete|scratch|undo|remove|erase)(?: (?:that|this|it|the last (?:sentence|one|part)))?$/ : /^(?:lösche?n?|streiche?)(?: (?:das|es|den letzten satz|das letzte))?(?: wieder)?$|^(?:das |den letzten satz |rück)(?:löschen|gängig)$/).test(s)) { const n = feld.letzte.pop() ?? 0; tasten('rück', n); return diktatText(n ? 'Zurückgenommen' : 'Nichts zum Zurücknehmen', true); }
  if (feld.suche) { let t = roh.replace(/[.!?,;:\s]+$/, ''); const S = seiten()[norm(t)]; if (feld.adresse && S) t = S; else if (feld.adresse) { const u = t.toLowerCase().replace(/ (?:punkt|dot) /g, '.').replace(/\s+/g, ''); if (/^[a-zäöü0-9-]+(\.[a-z0-9-]+)*\.(de|com|org|net|io|tv|ai|dev|co\.uk)$/.test(u)) t = u; } tasten('strg+a'); tippe(t); tasten('enter'); pling(700, 1200); return feldZu(); }
  if ((m = roh.match(E ? /^(.*\S)[.,!?;:]\s*(?:and )?(?:send|send it|submit)[.!]?$/is : /^(.*\S)[.,!?;:]\s*(?:und )?(?:senden|abschicken|absenden|schick ab)[.!]?$/is))) { tippe(m[1] + (/[.!?]$/.test(roh.slice(0, m[1].length + 1)) ? roh[m[1].length] : '')); tasten('enter'); feld.letzte = []; pling(700, 1200); return diktatText('Abgeschickt', true); }
  tippe(roh + ' '); diktatText(roh);
}

// ---- Beide Hände und eigene Fensterübersicht ----
let pfeilT = 0, bilder = new Map(); const U = $('#uebersicht'), offenU = () => !U.classList.contains('aus');
function pfeil(t) { const p = $('#pfeil'); p.textContent = T(t); p.classList.remove('aus'); clearTimeout(pfeilT); pfeilT = setTimeout(() => p.classList.add('aus'), 900); }
function paar({ r }) { zahl.paar++; if (r === 'zusammen') { pling(700, 350); if (offenU()) return uebersichtZu(); sende('desktop'); pfeil('Desktop'); } else { pling(420, 840); if (!offenU()) sende('uebersicht'); } }
/** Eigene Übersicht statt der von Windows: Die liegt über IRIS, dort wären Handzeiger und Einrasten unsichtbar. */
function uebersichtAuf(L) {
  if (!L.length) return sag('Es ist kein Fenster offen', 'iris', 2.5); feldZu(); const n = L.length, s = n < 4 ? n : n < 9 ? Math.ceil(n / 2) : Math.ceil(n / 3), z = Math.ceil(n / s), b = Math.min(560, (innerWidth - 160 - s * 30) / s, (innerHeight - 260 - z * 90) / z / 0.56), F = U.querySelector('.felder'); U.style.setProperty('--b', Math.round(b) + 'px');
  F.replaceChildren(...L.map((f, i) => { const e = document.createElement('div'), B = document.createElement('div'), p = document.createElement('p'); e.className = 'feld' + (f.klein ? ' klein' : ''); e.dataset.hwnd = f.hwnd; e.style.animationDelay = i * 25 + 'ms'; B.className = 'bild'; B.textContent = (f.app || f.titel).slice(0, 1).toUpperCase(); p.textContent = f.titel; e.append(B, p); return e; })); for (const [h, x] of bilder) bildSetzen(h, x); U.classList.remove('aus'); body.classList.add('uebersicht'); karte();
}
function bildSetzen(hwnd, { bild, icon }) { const alt = bilder.get(hwnd); bild ??= alt?.bild; icon ??= alt?.icon; bilder.set(hwnd, { bild, icon }); const B = U.querySelector(`[data-hwnd="${hwnd}"] .bild`); if (!B) return; if (bild) { B.style.backgroundImage = `url(${bild})`; B.replaceChildren(); } else if (icon) { const i = new Image(); i.src = icon; B.replaceChildren(i); } }
function uebersichtZu() { if (!offenU()) return; U.classList.add('aus'); body.classList.remove('uebersicht'); karte(); }
function waehle(e) { if (!e) return uebersichtZu(); pling(660, 990); sende('fenster', { hwnd: +e.dataset.hwnd, tu: 'vorn' }); uebersichtZu(); }
U.addEventListener('click', (e) => waehle(e.target.closest('.feld')));
/** Was der Handzeiger berührt, leuchtet auf; der Klick darf knapp daneben liegen */
function unterHand() { const d = dpr(), x = g.x / d, y = g.y / d; let best = null, w = 26; for (const e of U.querySelectorAll('.feld')) { const q = e.getBoundingClientRect(), a = Math.hypot(Math.max(0, q.x - x, x - q.right), Math.max(0, q.y - y, y - q.bottom)); if (a < w) { w = a; best = e; } } return best; }
let hell = null; function uebersichtTakt() { const e = offenU() && g.modus ? unterHand() : null; if (e !== hell) { hell?.classList.remove('ueber'); e?.classList.add('ueber'); hell = e; } }
U.addEventListener('mousemove', (e) => { if (g?.modus) return; const f = e.target.closest('.feld'); if (f !== hell) { hell?.classList.remove('ueber'); f?.classList.add('ueber'); hell = f; } });

// ---- Hände ----
function hand(art, d) {
  if (art in zahl) zahl[art]++;
  switch (art) {
    case 'maus': case 'rad': sende(art, d); break;
    case 'ab': if (offenU()) { waehle(unterHand()); druck = null; return; } { const k = eigen(d.x, d.y); if (k) { druck = null; kartenklick(k.e); return; } const q = (!intro.offen && !ueber && einrasten(d.x, d.y)) || d; druck = { ...q, t: jetzt() }; sende('ab', q); return q; }
    case 'auf': sende('auf', d); if (druck && jetzt() - druck.t < 1.8 && Math.hypot(g.x - druck.x, g.y - druck.y) < 45 && !ueber && !intro.offen) sende('feld', { x: druck.x, y: druck.y }); druck = null; break; case 'wisch': if (!intro.offen) { zahl.wisch++; sende('taste', { k: d.r === 'rechts' ? 'alt+links' : 'alt+rechts' }); pfeil(d.r === 'rechts' ? '← Zurück' : 'Vor →'); } break; case 'paar': if (!intro.offen) paar(d); break;
    case 'halten': zeiger.querySelector('i').textContent = { hoch: '▲', runter: '▼', links: '◀', rechts: '▶' }[d.r] ?? ''; break;
    case 'rueck': if (d.an && !intro.offen) pfeil('← Wischen →'); break;
    case 'tab': if (!intro.offen) { sende('wechsel', { r: d.r }); } break;
    case 'modus': zeiger.className = d.modus ?? 'aus'; if (d.modus && d.alt === null) sende('maus', { x: Math.round(g.x), y: Math.round(g.y) }); zeiger.querySelector('i').textContent = d.modus && gezeigt < 60 ? T(NAMEN[d.modus]) : ''; if (d.modus) { localStorage.namen = ++gezeigt; setTimeout(() => (zeiger.querySelector('i').textContent = ''), 1100); } if (d.modus !== 'offen' && d.modus !== 'griff') { rahmen.classList.add('aus'); vorschau.classList.add('aus'); } unterT = 0; break;
    case 'greif': if (offenU()) { waehle(unterHand()); break; } if (intro.greif(d.x, d.y)) { griff = { intro: true }; break; } if (!unterF) break; griff = { ...unterF, gx: d.x, gy: d.y, bx: unterF.x, by: unterF.y, k: 1, bereit: !unterF.voll }; if (unterF.voll) sende('fenster', { hwnd: griff.hwnd, tu: 'normal', was: 'griff' }); sende('fenster', { hwnd: griff.hwnd, tu: 'vorn' }); rahmen.className = 'griff'; break;
    case 'zieh': ziehe(d); break;
    case 'los': { const f = griff; griff = null; vorschau.classList.add('aus'); rahmen.classList.add('aus'); if (!f) break; if (f.intro) { intro.los(d.x, d.y, d.wurf); break; } const tu = d.wurf ?? rand(d.x, d.y); if (tu) { sende('fenster', { hwnd: f.hwnd, tu }); pling(tu === 'klein' ? 600 : 420, tu === 'klein' ? 300 : 840); } break; }
  }
}
const rand = (x, y) => (y < 3 ? 'voll' : x < 3 ? 'links' : x > g.B - 4 ? 'rechts' : null);
function ziehe(d) {
  if (!griff) return; if (griff.intro) return intro.zieh(d.x, d.y); if (!griff.bereit) return; const f = griff;
  if (f.k !== 1 && d.faktor === 1) { f.w = f.lw; f.h = f.lh; f.x = f.lx; f.y = f.ly; f.gx = d.x; f.gy = d.y; f.gross = true; } f.k = d.faktor;      // zweite Hand losgelassen: Größe bleibt
  const w = Math.max(320, Math.round(f.w * f.k)), h = Math.max(200, Math.round(f.h * f.k)), x = Math.round(f.x + d.x - f.gx - (w - f.w) / 2), y = Math.round(Math.max(arbeit.t, f.y + d.y - f.gy - (h - f.h) / 2)), neu = [x, y, w, h].join(); if (neu !== f.alt) { f.alt = neu; f.lx = x; f.ly = y; f.lw = w; f.lh = h; f.gross ||= f.k !== 1; sende('rect', { hwnd: f.hwnd, x, y, w: f.gross ? w : 0, h: f.gross ? h : 0 }); kasten(rahmen, x, y, w, h); }
  const r = rand(d.x, d.y), W = arbeit.r - arbeit.l, H = arbeit.b - arbeit.t; vorschau.classList.toggle('aus', !r); if (r) kasten(vorschau, r === 'rechts' ? arbeit.l + W / 2 : arbeit.l, arbeit.t, r === 'voll' ? W : W / 2, H);
}

// ---- Stimme ----
const ohr = new Ohr((art, d) => {
  switch (art) {
    case 'live': if (feld && !d.geweckt) { if (d.text) { feld.t = jetzt(); diktatText(d.text, true); } break; } if (d.text) { setzeStand(stand === 'ruhe' ? 'hoert' : stand); sag(d.text, 'vorlaeufig', 3); } else if (textBox.classList.contains('vorlaeufig')) sag(''); break;
    case 'wach': pling(); sag('Ja?', 'iris', 7); setzeStand('hoert'); intro.stimme(); break;
    case 'satz': zahl.satz++; ohr.wachBis = 0; sag(d.text, '', 5); if (intro.stimme()) break; if (!d.nebenbei) pling(740, 880); uebersichtZu(); sende('satz', { text: d.text, zeig: zeigestelle(), nurFest: !d.geweckt, nebenbei: !!d.nebenbei }); break;
    case 'gehoert': zahl.gehoert++; sende('log', { text: `Gehört${d.geweckt ? ', für mich' : ''}: ${d.text.split(/\s+/).slice(0, 2).join(' ').slice(0, 18)} …` }); if (body.classList.contains('menue')) menue(); break; case 'stopp': still(); feldZu(); ohr.diktat = false; if (frage) antwort(false); sende('stopp'); sag(d?.text || 'Angehalten', 'iris', 1.5); setzeStand('ruhe'); break;
    case 'antwort': antwort(d.ja); break; case 'diktat': if (feld) { feldText(d.text); break; } sende('tippe', { text: d.text + ' ' }); sag(d.text, '', 3); break; case 'diktatende': if (feld) { feldZu(); break; } sag('Diktat beendet', 'iris', 2); setzeStand('ruhe'); break;
  }
});
/** „das hier“: worauf die Hand gerade zeigt oder eben noch gezeigt hat */
const zeigestelle = () => (g && jetzt() - zuletzt < 4 ? { x: Math.round(g.x), y: Math.round(g.y), f: unterF } : null);

// ---- Nachrichten vom Hauptprozess ----
window.iris.auf(async (m) => {
  switch (m.t) {
    case 'hallo': [arbeit.l, arbeit.t, arbeit.r, arbeit.b] = m.arbeit; if (!g) { g = new Gesten(hand, { breite: m.w, hoehe: m.h }); g.setzeZeiger(m.x, m.y); } break;
    case 'unter': unterF = m.f; break; case 'magnet': magnet(m); break; case 'feldda': if (m.ok) feldAuf(m); else feldZu(); break; case 'uebersicht': uebersichtAuf(m.items); break; case 'uebersichtzu': uebersichtZu(); break; case 'bilder': for (const b of m.b) bildSetzen(b.hwnd, b); break; case 'fensterda': if (m.was === 'griff' && griff && m.f) { const f = m.f, rx = (griff.gx - griff.bx) / Math.max(1, griff.w); Object.assign(griff, { w: f.w, h: f.h, x: griff.gx - f.w * rx, y: griff.gy - Math.min(f.h * 0.5, 60), bereit: true }); } break;
    case 'mensch': mensch = m.an; if (m.an && m.wer === 'tasten') { feldZu(); uebersichtZu(); } g?.sperren(zu()); if (!m.an) g?.setzeZeiger(m.x, m.y); break;
    case 'pfeil': pfeil(m.text); break; case 'vormachen': vormachen(); break; case 'menue': menue(m.offen ?? true); break; case 'ende': beenden(); break; case 'einst': { const war = einst.haende; einst = m.einst; setzeSprache(einst.sprache); beschriften(); haendeSchalten(war); } if (!einst.stimme) still(); menue(); intro.einst(einst); if (!einst.einfuehrung && !intro.offen) intro.start(); break; case 'apps': appsLaden(); break;
    case 'stand': setzeStand(m.stand); if (m.text) sag(m.text, 'iris', 3); break; case 'sag': { antworte(m.text); if (/\?\s*$/.test(m.text)) { ohr.wecken(12); ohr.fragt = true; } break; }
    case 'dauer': dauer(m.an); break; case 'merk': merk = { text: m.text, bis: jetzt() + 6 }; sag(T('Gemerkt: {0}', m.text), 'iris', 6); break; case 'hinweis': sag(m.text, 'iris', 3); break; case 'fehler': sende('log', { text: 'Fehler: ' + m.art + ' ' + m.text.slice(0, 160) }); m.art === 'anmeldung' ? fragen(T('{0} Neu anmelden? Es öffnet sich ein Fenster von Claude.', m.text), 0, (ja) => ja && sende('anmelden'), 'Anmelden', 'Später') : sag(m.text, 'warnung', 7); break;
    case 'frage': fragen(m.text, m.id); break; case 'frageweg': if (frage) { frage = null; ohr.frage = false; $('#frage').classList.add('aus'); karte(); } break;
    case 'zeiger': g?.setzeZeiger(m.x, m.y); break; case 'rollen': rollen += m.d; break; case 'diktat': ohr.diktat = true; sag('Ich schreibe mit. Sag „fertig“, wenn du fertig bist.', 'iris', 5); setzeStand('hoert'); break; case 'schlaf': sag('Bis gleich. Strg+Alt+I weckt mich.', 'iris', 4); setTimeout(() => schalte(false), 1500); break; case 'einfuehrung': intro.start(); break;
    case 'kreis': { const e = document.createElement('div'), d = dpr(); e.className = 'kreis'; Object.assign(e.style, { left: m.x / d + 'px', top: m.y / d + 'px', width: 2 * m.r / d + 'px', height: 2 * m.r / d + 'px' }); if (m.text) { const s = document.createElement('span'); s.textContent = m.text; e.append(s); } $('#kreise').append(e); setTimeout(() => e.remove(), 5000); break; }
    case 'namen': ohr.apps = m.apps; ohr.namen = m.namen ?? []; break; case 'claudestatus': claude = m.status; menue(); intro.status(m.status); break; case 'an': schalte(m.an); break;
  }
});
function appsLaden() { sende('apps?'); }

// ---- Kamera und Mikrofon ----
// Webcam an- oder abgesteckt: von selbst auf die beste Kamera wechseln
let kamT = 0, kamName = ''; navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(kamT); kamT = setTimeout(async () => { if (!an || !cam) return; const b = besteKamera(await navigator.mediaDevices.enumerateDevices()); if (!b || !cam || b.deviceId === cam.id) return; cam.stopp(); cam = null; sehen(); }, 1500); });
let sucht = false; async function sehen() { if (sucht || cam || einst.haende === false) return; sucht = true; try { cam = await kamera((i, h, a, t) => { if (g && h) { sichten.push(t); probe?.push([+t.toFixed(3), i, h.side, +h.score.toFixed(2), a, [...h.lm].map((x) => +x.toFixed(4)), [...h.world].map((x) => +x.toFixed(4))]); g.messung(i, h, a, t); } }); cam.pilot.aktiv = (i) => g && i === g.wer; cam.pilot.held = (i) => g && i === g.wer && (g.modus === 'griff' || g.gedrueckt); cam.weg = () => { sag('Die Kamera ist weg. Ich versuche es wieder.', 'warnung', 5); cam?.stopp(); cam = null; setTimeout(sehen, 3000); }; intro.melde('kamera', cam.name); sende('log', { text: 'Kamera: ' + cam.name }); if (kamName && kamName !== cam.name) sag(T('Ich nutze jetzt: {0}', cam.name.replace(/\s*\([0-9a-f:]+\)$/i, '')), 'iris', 4); kamName = cam.name; } catch (e) { const f = e.name === 'NotAllowedError' ? 'Windows lässt mich nicht an die Kamera. Schau unter Einstellungen, Datenschutz, Kamera.' : e.name === 'NotReadableError' ? 'Ein anderes Programm benutzt gerade die Kamera.' : 'Ich finde keine Kamera.'; sag(f, 'warnung', 8); intro.melde('kamerafehler', f); sende('log', { text: 'Kamera: ' + e.name + ' ' + e.message }); setTimeout(() => an && !cam && sehen(), 6000); } finally { sucht = false; } if (cam && (!an || einst.haende === false)) { cam.stopp(); cam = null; } }
async function hoeren() { try { await ohr.mikro(); intro.melde('mikro', ohr.name); } catch (e) { const f = 'Ich komme nicht ans Mikrofon.'; sag(f, 'warnung', 8); intro.melde('mikrofehler', f); sende('log', { text: 'Mikrofon: ' + e.name + ' ' + e.message }); } }
/** Pause heißt wirklich aus: Kamera und Mikrofon werden losgelassen. */
function schalte(neu) { if (neu === an) return; an = neu; body.classList.toggle('pause', !an); if (!an) { ohr.dauer = false; body.classList.remove('dauer'); } g?.sperren(zu()); if (an) { sehen(); hoeren(); sag('Ich bin da', 'iris', 2); } else { cam?.stopp(); cam = null; ohr.strom?.getTracks().forEach((t) => t.stop()); ohr.ctx?.close(); ohr.seg = null; sag('Pause', 'iris', 1.2); } auge.schlaeft = !an; menue(); }

/** Geste vormachen: Gemerkt werden nur die 21 Handpunkte je Bild, kein Kamerabild. Solange läuft keine Geste wirklich. */
let probe = null, probeLaeuft = false; const zu = () => !an || mensch || probeLaeuft || einst.haende === false;
/** Hände aus heißt: Die Kamera ist wirklich aus. Die Stimme bleibt an. */
function haendeSchalten(war) { g?.sperren(zu()); if (einst.haende === false) { if (cam) { cam.stopp(); cam = null; } sichten.length = 0; } else if (an) sehen(); if (war !== undefined && war !== einst.haende && an) pfeil(einst.haende ? 'Hände an' : 'Hände aus, Kamera ist aus'); }
 const PROBE = [['rechts', 'Handrücken zur Kamera: 5-mal nach rechts wischen', 11], ['links', 'Jetzt 5-mal nach links wischen', 11], ['nichts', 'Jetzt ganz normal: zeigen, klicken, Hand bewegen', 10]];
async function vormachen() {
  const w = (s) => new Promise((r) => setTimeout(r, s * 1000)); if (probeLaeuft) return; if (!cam || !g) return sag('Dafür brauche ich die Kamera.', 'warnung', 4); probeLaeuft = true; const teile = []; g.sperren(true); menue(false);
  try { sag('Gleich geht es los. Ich merke mir nur Handpunkte, kein Bild.', 'iris', 4); await w(4); for (const [n, text, sek] of PROBE) { sag(text, 'iris', sek + 2); pling(520, 780); await w(1.5); probe = []; await w(sek); teile.push([n, probe]); probe = null; } sende('probe', { teile }); pling(660, 990); sag('Danke, ich habe es mir gemerkt.', 'iris', 4); } finally { probe = null; probeLaeuft = false; g?.sperren(zu()); }
}
const sichten = []; let augeBis = 0;
const intro = new Intro($('#intro'), { sende, karte, pling, sag, ohr, dpr });
ohr.zeigt = () => !!g?.modus && g.modus !== 'griff'; setInterval(() => { if (cam) sende('log', { text: `Bilder ${(cam.bilder / 20).toFixed(0)}/s, Hände ${(cam.messungen / 20).toFixed(0)}/s je ${cam.ms.toFixed(0)} ms, gesehen ${cam.gefunden.join('+')}, Helligkeit ${Math.round(cam.hell ?? 0)}, Klicks ${zahl.ab}, Griffe ${zahl.greif}, Wischen ${zahl.wisch}, beide Hände ${zahl.paar}, Tabs ${zahl.tab}, Diktat ${zahl.diktat}, Sätze ${zahl.satz}, Antwortzeit Sprache ${Math.round(ohr.warten ?? 0)} ms` }); if (cam) { cam.bilder = cam.messungen = 0; cam.gefunden = [0, 0]; } for (const k in zahl) zahl[k] = 0; }, 20000);

// ---- Takt ----
let alt = jetzt(), n = 0, warWach = null;
function takt() {
  requestAnimationFrame(takt); const t = jetzt(), dt = Math.min(0.1, t - alt); alt = t; n++; if (!g) return;
  g.tick(dt, t); const m = g.modus; if (m) zuletzt = t;
  if (m) { const d = dpr(); zeiger.style.transform = `translate(${g.x / d}px,${g.y / d}px)`; zeiger.style.setProperty('--d', (g.druck ?? 0).toFixed(2)); zeiger.classList.toggle('gedrueckt', g.gedrueckt); if (m !== 'griff' && t - unterT > (m === 'offen' ? 0.07 : 0.25)) { unterT = t; sende('unter', { x: Math.round(g.x), y: Math.round(g.y) }); } }
  magnetTakt(t); uebersichtTakt(); if (feld) { dEl.style.setProperty('--p', ohr.pegel.toFixed(2)); if (t - feld.t > 25 && !ohr.seg) feldZu(); }
  if (m === 'offen') { rahmen.className = unterF && !intro.offen && !offenU() ? '' : 'aus'; if (unterF) { kasten(rahmen, unterF.x, unterF.y, unterF.w, unterF.h); rahmen.firstChild.textContent = ''; } }
  if (Math.abs(rollen) > 1) { const r = rollen * Math.min(1, dt * 9); rollen -= r; sende('rad', { d: r }); }
  if (textBis && t > textBis) { textBis = 0; sag(''); textBis = 0; } const sichtbar = (sichten.splice(0, sichten.findIndex((q) => t - q < 0.7) >= 0 ? sichten.findIndex((q) => t - q < 0.7) : sichten.length), sichten.length >= (body.classList.contains('hand') ? 4 : 11)), grund = stand !== 'ruhe' || ohr.wach || (ohr.diktat && !feld) || textBis > 0 || !!m || intro.offen; body.classList.toggle('hand', sichtbar);
  // Das Auge kommt nur, wenn wirklich etwas passiert, und bleibt dann eine Weile. Einzelne Fehlmessungen lassen es in Ruhe.
  if (grund || (sichtbar && t < augeBis)) augeBis = t + 7; const wach = t < augeBis || sichtbar || !!ohr.dauer; body.classList.toggle('wach', wach && an); if (wach !== warWach) { warWach = wach; sende('wach', { an: wach && an }); } if (stand === 'hoert' && !ohr.wach && !ohr.seg && !ohr.diktat && !textBis) setzeStand('ruhe');
  const auf = wach || body.classList.contains('menue'); auge.ruht = !auf; const fluessig = auf || auge.bewegt; if (fluessig || n % 6 === 0) auge.zeichne(fluessig ? dt : dt * 6, t, ohr.pegel, m ? [(g.x / g.B) * 2 - 1, Math.min(1, (g.y / g.H) * 1.6)] : [0, 0.25]);
  $('#sicht').classList.toggle('aus', !sichtbar); if (sichtbar && n % 2 === 0) sicht($('#sicht'), g.haende, g.wer, t); kartenTakt();
}
window.__ui = { vormachen, menue, antworte, dauer, feldAuf, feldText, paar, uebersichtAuf, uebersichtZu, unterHand, magnet, einrasten, get feld() { return feld; }, get mag() { return mag; }, get claude() { return claude; }, get g() { return g; }, get cam() { return cam; }, ohr, intro, auge, get stand() { return stand; }, sag, hand };
sende('bereit'); requestAnimationFrame(takt); hoeren(); ohr.modell().then(() => { intro.melde('ohr'); sende('log', { text: 'Sprache bereit' }); }).catch((e) => { intro.melde('ohrfehler', 'Die Spracherkennung startet nicht.'); sag('Die Spracherkennung startet nicht. Die Hände gehen trotzdem.', 'warnung', 8); sende('log', { text: 'Sprachmodell: ' + e.message }); });
