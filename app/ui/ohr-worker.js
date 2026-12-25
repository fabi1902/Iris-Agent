// Spracherkennung (Whisper large-v3-turbo) auf der Grafikkarte dieses Rechners. Kein Ton verlässt den Computer.
import { pipeline, env } from '/npm/@huggingface/transformers/dist/transformers.min.js';
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = location.origin + '/modelle/'; env.useBrowserCache = false; env.useWasmCache = false;
env.backends.onnx.wasm.wasmPaths = { mjs: location.origin + '/npm/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs', wasm: location.origin + '/npm/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm' }; env.backends.onnx.wasm.numThreads = 1; if (env.backends.onnx.webgpu) env.backends.onnx.webgpu.powerPreference = 'high-performance';
let asr; const los = (audio, sprache) => asr(audio, { language: sprache === 'de' ? 'german' : 'english', task: 'transcribe', max_new_tokens: Math.min(200, 14 + Math.ceil(audio.length / 16000 * 9)) });
onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'init') { asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-large-v3-turbo', { device: 'webgpu', dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' } }); await los(new Float32Array(16000)); postMessage({ t: 'da' }); return; }
    const t0 = performance.now(), r = await los(m.audio, m.sprache); postMessage({ t: 'text', id: m.id, text: (r.text ?? '').trim(), ms: performance.now() - t0 });
  } catch (e) { postMessage({ t: 'fehler', init: m.t === 'init', id: m.id, text: String(e?.message ?? e) }); }
};
