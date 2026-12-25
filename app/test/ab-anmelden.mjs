// Klick auf „Claude anmelden“: Kommt eine Rückmeldung, und verbindet sich Iris danach von selbst? Claude ist hier ein Stellvertreter.
import { mkdtempSync, existsSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { stellvertreter } from './stellvertreter.mjs';
export default async ({ w, js, sag }) => {
  const I = globalThis.__iris, D = mkdtempSync(join(tmpdir(), 'iris-')), { exe, marke } = stellvertreter(D), K = I.handeln.kopf;
  K.exe = exe; K.status = async () => (existsSync(marke) ? 'da' : 'abgemeldet'); K.warm = () => {}; await w(3); await js("window.iris.senden('einst',{claude:true})"); await w(.5); I.ui.send('claudestatus', { status: 'abgemeldet' }); await js('__ui.menue(true)'); await w(.5);
  sag('Knopf', await js("document.querySelector('#menue [data-tu=claude]').textContent")); await js("document.querySelector('#menue [data-tu=claude]').click()"); await w(1.5); sag('Fenster gestartet', existsSync(marke), '| Anzeige:', await js("document.body.innerText.replace(/\\s+/g,' ').slice(0,300)"));
  await w(5); await js('__ui.menue(true)'); await w(.5); sag('danach', await js("document.querySelector('#menue [data-tu=claude]').textContent")); rmSync(D, { recursive: true, force: true });
};
