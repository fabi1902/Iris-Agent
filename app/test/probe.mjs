// Spielt eine Aufnahme aus „Wischen vormachen“ durch die Handlogik. node test/probe.mjs [datei] [-v]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { homedir } from 'node:os'; import { Gesten, Hand } from '../ui/hand/gesten.js';
const D = join(homedir(), '.iris', 'aufnahmen'), arg = process.argv.slice(2), v = arg.includes('-v'), datei = arg.find((x) => x.endsWith('.json')) ?? join(D, readdirSync(D).filter((x) => x.endsWith('.json')).sort().at(-1));
for (const [name, P] of JSON.parse(readFileSync(datei, 'utf8'))) {
  if (!P.length) { console.log(name, 'leer'); continue; } const t0 = P[0][0], L = [], g = new Gesten((a, d) => L.push([(t - t0).toFixed(2), a, d]), { breite: 1920, hoehe: 1080 }), H = [new Hand(), new Hand()]; let t = t0;
  for (const [tt, i, side, score, asp, lm, world] of P) { while (t < tt - 1 / 60) { t += 1 / 60; g.tick(1 / 60, t); } t = tt; const h = { lm, world, side, score }; g.messung(i, h, asp, t); if (v) { const q = H[i].update(h, asp, t); console.log((t - t0).toFixed(2), i, side[0], score, 'hinten', q.hinten.toFixed(2), 'wx', q.wx.toFixed(0), 'wy', q.wy.toFixed(0), 'v', q.v.toFixed(0), q.streck.map((x) => x.toFixed(1)).join(), q.form() ?? '-', q.haengt ? 'hängt' : ''); } }
  const n = (a) => L.filter((x) => x[1] === a).length; console.log(`${name}: ${P.length} Messungen in ${(P.at(-1)[0] - t0).toFixed(1)} s | Tabs:`, L.filter((x) => x[1] === 'tab').map((x) => x[0] + ' ' + x[2].r).join(', ') || '-', '| ab', n('ab'), 'greif', n('greif'), 'paar', n('paar'), 'wisch', n('wisch'));
}
