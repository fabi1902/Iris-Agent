// Das Auge in allen Zuständen auf hellem und dunklem Grund: ein Bogen Bilder in auge.png, dreifach vergrößert.
import { writeFileSync } from 'node:fs';
export default async ({ w, js, sag }) => {
  const { win, screen } = globalThis.__iris; for (let i = 0; i < 30 && !(await js('!!window.__ui?.cam')); i++) await w(1); const B = await js('innerWidth'), L = [], X = Math.round(B / 2) - 100;
  await js("document.documentElement.style.background='linear-gradient(90deg,#fff 50%,#101318 50%)';0");
  const foto = async (n) => { const p = (await win.webContents.capturePage({ x: X, y: 0, width: 200, height: 130 })).toDataURL(); L.push([n, p]); };
  const warte = async (k, soll, max = 14) => { for (let i = 0; i < max * 4 && (await js(`document.body.classList.contains('${k}')`)) !== soll; i++) await w(.25); };
  await js("__ui.antworte('Hallo')"); await warte('wach', true, 4); await w(1); await foto('wach'); await warte('wach', false, 25); await foto('schließt'); await w(.2); await foto('+0,2 s'); await w(.25); await foto('+0,5 s'); await w(2); await foto('Ruhe'); await w(1.5); await foto('Ruhe, später');
  await js('__ui.menue(true)'); await w(1.2); await foto('Menü aus Ruhe'); await js('__ui.menue(false)'); await w(1); await js("document.querySelector('[data-tu=pause]').click()"); await w(3.5); await foto('Pause'); await js('__ui.menue(true)'); await w(1.2); await foto('Pause, Menü');
  const u = await js(`(async()=>{const L=${JSON.stringify(L)},c=document.createElement('canvas'),q=c.getContext('2d');c.width=1840;c.height=Math.ceil(L.length/3)*440;q.fillStyle='#888';q.fillRect(0,0,c.width,c.height);q.font='26px sans-serif';for(const [i,[n,s]] of L.entries()){const m=new Image();m.src=s;await m.decode();const x=10+i%3*610,y=Math.floor(i/3)*440+40;q.drawImage(m,x,y,600,390);q.fillStyle='#000';q.fillText(n,x,y-10)}return c.toDataURL()})()`);
  writeFileSync(process.env.AUS + '/auge.png', Buffer.from(u.split(',')[1], 'base64')); sag('fertig', L.length);
};
