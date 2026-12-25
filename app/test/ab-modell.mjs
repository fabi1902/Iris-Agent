// Umschalter Sonnet/Haiku im Menü und per Stimme. Mit SAETZE=1 starten, damit Claude eingeschaltet ist.
export default async ({ w, js, sag, bild }) => {
  const { handeln } = globalThis.__iris, K = handeln.kopf; for (let i = 0; i < 30 && !(await js('!!window.__ui')); i++) await w(1); await w(2); await js('__ui.menue(true)'); await w(.7);
  const st = async (n) => sag(n, '| gewählt:', K.modell, '| läuft:', K.laeuft, !!K.p, '| Knopf:', await js("[...document.querySelectorAll('#menue .modell .an')].map(b=>b.textContent).join()")); await st('Start'); await bild('mo1');
  await js("document.querySelector('[data-modell*=haiku]').click()"); await w(.6); await st('Haiku geklickt'); await bild('mo2');
  await handeln.satz('Nimm Sonnet', {}); await w(.6); await st('„Nimm Sonnet“ gesagt');
  handeln.aktiv = true; const p = K.p; await js("document.querySelector('[data-modell*=haiku]').click()"); await w(.6); sag('Während eines Auftrags läuft der alte weiter', K.p === p); handeln.aktiv = false; K.frisch(); K.warm(); await st('danach');
  sag('Menü unten bei', await js("Math.round(document.querySelector('#menue').getBoundingClientRect().bottom)"), 'Breite', await js("Math.round(document.querySelector('#menue').getBoundingClientRect().width)"));
};
