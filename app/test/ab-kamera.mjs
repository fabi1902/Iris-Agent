// Echte Kamera, nur mit ausdrücklichem Einverständnis: KAMERA=1. Mikrofon bleibt aus.
import { writeFileSync } from 'node:fs';
export default async ({ w, js, sag }) => {
  for (let i = 0; i < 40 && !(await js('!!window.__ui?.cam')); i++) await w(.5); sag('Mikrofon an:', await js('!!__ui.ohr.strom'));
  sag(JSON.stringify(await js("(async()=>{const c=__ui.cam,s=c.spur.getSettings(),k=c.spur.getCapabilities();return {geraete:(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').map(d=>d.label),name:c.name,s:{w:s.width,h:s.height,fps:s.frameRate,hell:s.brightness,bel:s.exposureMode,zeit:s.exposureTime,zoom:s.zoom},k:{zoom:k.zoom,bel:k.exposureMode,hell:k.brightness,back:k.backgroundBlur,frame:k.faceFraming}}})()")));
  for (let i = 0; i < 5; i++) { await js('__ui.cam.bilder=__ui.cam.messungen=0;__ui.cam.gefunden[0]=__ui.cam.gefunden[1]=0'); await w(2.6); sag(JSON.stringify(await js("[__ui.cam.bilder/2.6,__ui.cam.messungen/2.6,__ui.cam.gefunden,__ui.cam.ms,__ui.cam.hell]"))); const b = await js("(()=>{const v=__ui.cam.v,c=document.createElement('canvas');c.width=960;c.height=Math.round(960*v.videoHeight/v.videoWidth);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.85)})()"); writeFileSync(process.env.AUS + `/kam${i}.jpg`, Buffer.from(b.split(',')[1], 'base64')); }
  await js('__ui.cam.stopp()');
};
