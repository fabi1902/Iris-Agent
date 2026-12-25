export default async ({ w, js, sag }) => {
  for (let i = 0; i < 30 && !(await js('!!window.__ui?.ohr.bereit && !!__ui.cam')); i++) await w(1);
  const f = async (n) => { await js('__ui.cam.bilder=__ui.cam.messungen=0;window.R=0;(function q(){R++;requestAnimationFrame(q)})()'); await w(4); sag(n, 'Bilder, Hände, ms, Anzeige je s', JSON.stringify(await js('[__ui.cam.bilder/4,__ui.cam.messungen/4,Math.round(__ui.cam.ms),R/4,__ui.cam.v.videoWidth,document.visibilityState]'))); };
  await f('ruhig'); sag('Whisper ms', JSON.stringify(await js(`(async()=>{const r=[];for(const s of [1,3,3,6]){await __ui.ohr.hoere(Float32Array.from({length:16000*s},()=>Math.random()*.02));r.push(Math.round(__ui.ohr.ms))}return r})()`)));
};
