import { readFileSync, writeFileSync } from 'node:fs';
export default async ({ w, js, sag, bild }) => {
  const L = process.env.IRIS_LOG, neu = () => { const s = readFileSync(L, 'utf8').trim(); writeFileSync(L, ''); return s.split('\n').filter(Boolean).map((x) => JSON.parse(x)).filter((m) => !['magnet', 'liste'].includes(m.t)).map((m) => [m.t, m.hwnd, m.k ?? m.text ?? m.tu ?? m.name ?? ''].filter(Boolean).join(' ')).join(' | '); };
  writeFileSync(L, ''); for (let i = 0; i < 30 && !(await js('!!window.__ui?.cam && !!__ui.g')); i++) await w(.5); await js('__ui.cam.pause=true'); await w(1);
  await js("window.G=[];const s0=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=(u)=>{G.push((u.voice?.name??'keine')+': '+u.text);u.volume=0;s0(u)};0");
  await js("__ui.paar({r:'auseinander'})"); await w(.4); sag('auseinander: Übersicht offen', await js("!document.querySelector('#uebersicht').classList.contains('aus')"), neu());
  await js(`__ui.uebersichtAuf(['YouTube - Google Chrome','Unbenannt - Paint','Spotify','Claude','Downloads - Explorer'].map((titel,i)=>({hwnd:i+1,titel,app:'x',klein:i===4})))`); await w(.6);
  const m = await js("(()=>{const q=document.querySelectorAll('#uebersicht .feld')[1].getBoundingClientRect(),d=devicePixelRatio;return [(q.x+q.width/2)*d,(q.y+q.height/2)*d]})()");
  await js(`(()=>{const g=__ui.g;g.setzeZeiger(${m});g.modus='zeigen';g.wer=0;const h=g.haende[0];h.v=0;h.da=true;h.t=performance.now()/1000;window.H=setInterval(()=>{h.t=performance.now()/1000},20)})()`); await w(.4); sag('leuchtet unter der Hand', await js("document.querySelector('#uebersicht .ueber')?.textContent")); await bild('u1');
  neu(); await js(`__ui.hand('ab',{x:${m[0]},y:${m[1]}})`); await w(.3); sag('Klick wählt', neu(), '| zu', await js("document.querySelector('#uebersicht').classList.contains('aus')")); await js("clearInterval(H)");
  await js("__ui.paar({r:'zusammen'})"); await w(.8); sag('zusammen', neu());
  const { handeln } = globalThis.__iris;
  for (const s of ['Ich möchte, dass du mir YouTube, was im Browser läuft, nach vorne holst.', 'Lauter', 'Hol Blubberkram nach vorne', 'Zeig mir alle Fenster', 'Öffne YouTube und mach lauter', 'Mach das groß']) { await js('G.length=0'); const t = Date.now(); await handeln.satz(s, {}); const z = Date.now() - t; await w(.25); sag('„' + s + '“', z + ' ms', neu(), '→', JSON.stringify(await js('G'))); }
};
