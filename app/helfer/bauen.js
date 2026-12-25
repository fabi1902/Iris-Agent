// Übersetzt den Helfer mit dem Compiler, der in Windows steckt. Nur nötig, wenn sich der Quelltext geändert hat.
import { execFileSync } from 'node:child_process'; import { existsSync, readFileSync, readdirSync, unlinkSync, mkdirSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { join } from 'node:path'; import { homedir } from 'node:os';
const quelle = join(import.meta.dirname, 'Griff.cs'), BIN = join(homedir(), '.iris', 'bin');
export function bauen() {
  const ziel = join(BIN, `Griff-${createHash('sha1').update(readFileSync(quelle)).digest('hex').slice(0, 8)}.exe`); if (existsSync(ziel)) return ziel; mkdirSync(BIN, { recursive: true });
  for (const f of readdirSync(BIN)) if (/^Griff.*\.exe$/.test(f)) try { unlinkSync(join(BIN, f)); } catch { /* läuft gerade noch */ }
  const fw = join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319'), wpf = (n) => join(fw, 'WPF', n);
  try { execFileSync(join(fw, 'csc.exe'), ['/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/codepage:65001', '/utf8output', `/out:${ziel}`, ...['System.dll', 'System.Core.dll', 'System.Drawing.dll', 'System.Web.Extensions.dll', wpf('UIAutomationClient.dll'), wpf('UIAutomationTypes.dll'), wpf('WindowsBase.dll')].map((r) => '/r:' + r), quelle], { encoding: 'utf8', windowsHide: true }); }
  catch (e) { throw new Error('Der Windows-Helfer lässt sich nicht übersetzen:\n' + (e.stdout || e.message)); }
  return ziel;
}
if (process.argv[1] === import.meta.filename) console.log(bauen());
