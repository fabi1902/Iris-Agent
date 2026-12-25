// Handerkennung (MediaPipe) in einem eigenen Thread. Ein Worker je Hand, damit die Anzeige nie darauf wartet.
import { FilesetResolver, HandLandmarker } from '/npm/@mediapipe/tasks-vision/vision_bundle.mjs';
let task, canvas, ctx, blank, mini, n = 0, hell = 128, hatte = false;
const flat = (l) => { const a = new Float32Array(l.length * 3); l.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; }); return a; };
async function init() {
  const [fileset, model] = await Promise.all([FilesetResolver.forVisionTasks(new URL('/npm/@mediapipe/tasks-vision/wasm', location.origin).href, true), fetch('/modelle/hand_landmarker.task').then((r) => r.arrayBuffer())]);
  task = await HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 }); postMessage({ type: 'ready' });
}
function detect(m) {
  const t0 = performance.now(), { width, height } = m.bitmap; let input = m.bitmap;
  if (n++ % 12 === 0) { mini ??= new OffscreenCanvas(16, 16).getContext('2d', { willReadFrequently: true }); mini.drawImage(input, 0, 0, 16, 16); const d = mini.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1; hell = s / 256; }
  const auf = hell < 60 ? Math.min(3.5, 90 / Math.max(8, hell)) : 1;                       // dunkles Zimmer: Bild aufhellen
  if (m.mask?.length || auf > 1) { canvas ??= new OffscreenCanvas(width, height); ctx ??= canvas.getContext('2d', { willReadFrequently: true }); ctx.filter = auf > 1 ? `brightness(${auf.toFixed(2)})` : 'none'; ctx.drawImage(input, 0, 0); ctx.filter = 'none'; ctx.fillStyle = '#777'; for (const k of m.mask ?? []) ctx.fillRect(k[0] * width, k[1] * height, k[2] * width, k[2] * height); input = canvas; }      // andere Hände abdecken
  if (m.check && hatte) { blank ??= new OffscreenCanvas(64, 64); blank.getContext('2d').fillRect(0, 0, 64, 64); task.detectForVideo(blank, m.t - 0.5); }      // Gedächtnis löschen: neu suchen statt nachführen. Ohne vorherige Hand gibt es nichts zu löschen, das spart die halbe Rechenzeit
  const r = task.detectForVideo(input, m.t), side = r.handedness ?? r.handednesses; m.bitmap.close(); hatte = r.landmarks.length > 0;
  postMessage({ type: 'result', t: m.t, hands: r.landmarks.map((l, i) => ({ lm: flat(l), world: flat(r.worldLandmarks[i]), side: side[i][0].categoryName, score: side[i][0].score })), ms: performance.now() - t0, hell });
}
onmessage = async ({ data: m }) => { try { if (m.type === 'init') await init(); else detect(m); } catch (e) { m.bitmap?.close?.(); postMessage({ type: 'error', fatal: m.type === 'init', message: String(e?.message ?? e) }); } };
