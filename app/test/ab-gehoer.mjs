// Wie schnell ist das Gehör, und auf welcher Grafikkarte läuft es? Mit WAV=<datei> echte Sprache messen.
import { readFileSync } from 'node:fs';
export default async ({ w, js, sag }) => {
  for (let i = 0; i < 40 && !(await js('!!window.__ui?.ohr.bereit')); i++) await w(1);
  sag('Grafikkarte', JSON.stringify(await js("(async()=>{const r=[];for(const p of ['high-performance','low-power']){const a=await navigator.gpu.requestAdapter({powerPreference:p});r.push(p+': '+a.info.vendor+' '+a.info.architecture+' '+a.info.description)}return r})()")));
  const b = readFileSync(process.env.WAV), at = b.indexOf('data') + 8, rate = b.readUInt32LE(24), kan = b.readUInt16LE(22), n = Math.floor((b.length - at) / 2 / kan), a = []; for (let i = 0; i < n; i += rate / 16000) a.push(b.readInt16LE(at + Math.floor(i) * 2 * kan) / 32768);
  await js(`window.A=new Float32Array(${JSON.stringify(a.slice(0, 16000 * (process.env.LANG_S ?? 4)).map((x) => +x.toFixed(4)))});0`); sag('Ton', (a.length / 16000).toFixed(1) + ' s');
  sag('ms', JSON.stringify(await js("(async()=>{__ui.ohr.aus=true;const r=[];let t;for(let i=0;i<6;i++){t=await __ui.ohr.hoere(A.slice());r.push(Math.round(__ui.ohr.ms))}return [r,t]})()")));
};
