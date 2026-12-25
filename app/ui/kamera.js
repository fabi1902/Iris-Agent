// Öffnet die beste Kamera und verteilt jedes Bild an die Handerkennung. Bilder bleiben im Speicher und werden nie gespeichert.
import { HandPilot } from './hand/pilot.js';
const IR = /infrared|infrarot|\bIR\b/i, VIRTUELL = /virtual|virtuell|\bobs\b|manycam|snap ?camera|xsplit|droidcam|mmhmm|nvidia broadcast|splitcam|screen ?capture/i, EINGEBAUT = /integrated|integriert|built-?in|eingebaut|easycamera|facetime|user facing/i;
/** Angesteckte Webcam vor eingebauter Kamera. Virtuelle Kameras wie die von OBS zeigen nur ein Standbild und zählen nicht. */
export const besteKamera = (geraete) => { const k = geraete.filter((d) => d.kind === 'videoinput' && !IR.test(d.label) && !VIRTUELL.test(d.label)); return k.find((d) => !EINGEBAUT.test(d.label)) ?? k[0] ?? null; };
export async function kamera(melde) {
  const auf = (id) => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 }, ...(id ? { deviceId: { exact: id } } : {}) } }); let s = await auf();
  const best = besteKamera(await navigator.mediaDevices.enumerateDevices()); if (!best) { s.getTracks().forEach((x) => x.stop()); throw Object.assign(new Error('nur virtuelle Kameras'), { name: 'NotFoundError' }); }
  if (best && best.deviceId !== s.getVideoTracks()[0].getSettings().deviceId) { s.getTracks().forEach((x) => x.stop()); s = await auf(best.deviceId); }
  const spur = s.getVideoTracks()[0], c = spur.getCapabilities?.(); if (c?.zoom) await spur.applyConstraints({ advanced: [{ zoom: c.zoom.min }] }).catch(() => {});
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = s; await v.play();
  const init = (w) => w.postMessage({ type: 'init' }), W = [0, 1, 2].map(() => new Worker('/hand/worker.js', { type: 'module' }));
  await Promise.all(W.map((w) => new Promise((ja, nein) => { w.onmessage = ({ data: m }) => { if (m.type === 'ready') ja(); else if (m.type === 'error') nein(new Error(m.message)); }; w.onerror = (e) => nein(new Error(e.message || 'Handerkennung')); init(w); })));
  const st = { name: spur.label, id: spur.getSettings().deviceId, bilder: 0, messungen: 0, gefunden: [0, 0], ms: 0, v, spur }, p = new HandPilot(W.slice(0, 2), (i, h, t, ms) => { if (h) st.gefunden[i]++; st.messungen++; st.ms += 0.05 * ((ms ?? 0) - st.ms); st.hell = p.hell; melde(i, h, v.videoWidth / v.videoHeight, t / 1000); }, W[2]); p.sparsam = 120; p.restart = (i) => { const w = new Worker('/hand/worker.js', { type: 'module' }); w.onmessage = ({ data: m }) => { if (m.type === 'ready') { if (st.zu) return w.terminate(); p.tausche(i, w); W[i].terminate(); W[i] = w; } }; init(w); }; st.pilot = p;
  const bild = () => { if (st.zu) return; st.bilder++; if (!st.pause) p.frame(v, v.videoWidth, v.videoHeight, performance.now()); v.requestVideoFrameCallback(bild); }; v.requestVideoFrameCallback(bild); spur.onended = () => st.weg?.(); st.stopp = () => { st.zu = true; s.getTracks().forEach((x) => x.stop()); W.forEach((w) => w.terminate()); }; return st;
}
