// Griff: die Hände von IRIS in Windows. Bewegt Maus und Fenster, drückt Tasten, macht Bildschirmfotos für den Kopf.
// Liest JSON-Zeilen von stdin, antwortet auf stdout. Nur Bordmittel, übersetzt vom Compiler, der in Windows steckt (C# 5).
using System; using System.Collections.Concurrent; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Linq; using System.Runtime.InteropServices; using System.Text; using System.Text.RegularExpressions; using System.Threading; using System.Web.Script.Serialization; using System.Windows.Automation;
using D = System.Collections.Generic.Dictionary<string, object>;

static class W {
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X, Y; public PT(int x, int y) { X = x; Y = y; } }
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct U { [FieldOffset(0)] public MI m; [FieldOffset(0)] public KI k; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] public struct LII { public uint size, time; }
  [StructLayout(LayoutKind.Sequential)] public struct MON { public int size; public RC all, work; public uint flags; }
  [StructLayout(LayoutKind.Sequential)] public struct Drossel { public uint Version, Control, State; }
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(PT p);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LII l);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public delegate bool EnumCb(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumCb cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref MON i);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RC v, int s);
  [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint a, bool b, uint pid);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] public static extern bool SetProcessInformation(IntPtr h, int c, ref Drossel d, uint n);
  public static string Text(IntPtr h) { var s = new StringBuilder(300); GetWindowText(h, s, 300); return s.ToString(); }
  public static string Class(IntPtr h) { var s = new StringBuilder(120); GetClassName(h, s, 120); return s.ToString(); }
  public static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
}

static class Griff {
  static readonly object Out = new object(), Js = new object(); static readonly JavaScriptSerializer J = new JavaScriptSerializer { MaxJsonLength = 50000000 };
  static readonly BlockingCollection<Action> Work = new BlockingCollection<Action>(); static Stream stdout; static uint mich, nur;       // nur: Testbetrieb, fasst ausschließlich Fenster dieses Prozesses an
  static void Send(string t, params object[] kv) { var d = new D { { "t", t } }; for (int i = 0; i + 1 < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1]; var b = Encoding.UTF8.GetBytes(J.Serialize(d) + "\n"); lock (Out) { stdout.Write(b, 0, b.Length); stdout.Flush(); } }
  static double F(D m, string k, double e = 0) { object v; return m.TryGetValue(k, out v) && v != null ? Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture) : e; }
  static int I(D m, string k) { return (int)Math.Round(F(m, k)); }
  static string S(D m, string k) { object v; return m.TryGetValue(k, out v) && v != null ? v.ToString() : ""; }
  static IntPtr H(D m) { return new IntPtr((long)F(m, "hwnd")); }

  static void Main(string[] a) {
    W.SetProcessDpiAwarenessContext(new IntPtr(-4)); stdout = Console.OpenStandardOutput();
    foreach (var s in a) { if (s.StartsWith("--ich=")) mich = uint.Parse(s.Substring(6)); if (s.StartsWith("--nur=")) nur = uint.Parse(s.Substring(6)); }
    W.GetCursorPos(out cur); var wt = new Thread(() => { foreach (var w in Work.GetConsumingEnumerable()) try { w(); } catch (Exception e) { Send("err", "text", e.Message); } }) { IsBackground = true }; wt.SetApartmentState(ApartmentState.MTA); wt.Start();
    new Thread(() => { while (true) { try { Watch(); } catch { } Thread.Sleep(15); } }) { IsBackground = true }.Start();
    Neben(MagnetSchleife); var arb = Arbeit(IntPtr.Zero); Send("hallo", "w", W.GetSystemMetrics(0), "h", W.GetSystemMetrics(1), "x", cur.X, "y", cur.Y, "arbeit", new[] { arb.L, arb.T, arb.R, arb.B });
    var r = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); string l;
    while ((l = r.ReadLine()) != null) { D m; try { lock (Js) m = J.Deserialize<D>(l); } catch { continue; } try { Do(m); } catch (Exception e) { Send("err", "text", e.Message); } }
    if (unten) Mouse(0, 0, 4, 0);                          // Verbindung weg: nie mit gedrückter Taste enden
  }

  static bool unten;
  static void Do(D m) {
    switch (S(m, "t")) {
      // sofort, damit sich die Hand direkt anfühlt
      case "maus": if (held <= 0) Mouse(I(m, "x"), I(m, "y"), 0x8001, 0); break;
      case "ab": if (held <= 0 && Darf(m)) { unten = true; Mouse(I(m, "x"), I(m, "y"), 0x8001, 0); Mouse(0, 0, 2, 0); } break;
      case "auf": if (unten) { unten = false; Mouse(0, 0, 4, 0); } break;
      case "rad": if (held <= 0) Rad(F(m, "d"), m.ContainsKey("quer")); break;
      case "unter": Unter(I(m, "x"), I(m, "y")); break;
      case "rect": Setzen(H(m), I(m, "x"), I(m, "y"), I(m, "w"), I(m, "h")); break;
      // der Reihe nach
      case "klick": { var c = m; Work.Add(() => Klick(I(c, "x"), I(c, "y"), S(c, "art"), F(c, "id"))); break; }
      case "was": { var c = m; Work.Add(() => Was(I(c, "x"), I(c, "y"), F(c, "id"))); break; }
      case "taste": { var c = m; Work.Add(() => Taste(S(c, "k"), F(c, "id"))); break; }
      case "tippe": { var c = m; Work.Add(() => Tippe(S(c, "text"), F(c, "id"))); break; }
      case "fenster": { var c = m; Work.Add(() => Fenster(H(c), S(c, "tu"), F(c, "id"))); break; }
      case "liste": { var c = m; Work.Add(() => Send("liste", "id", F(c, "id"), "items", Oben().Select(Info).ToArray(), "vorn", Info(W.GetForegroundWindow()))); break; }
      case "magnet": { lock (MagL) { magX = I(m, "x"); magY = I(m, "y"); magDa = true; Monitor.Pulse(MagL); } break; }
      case "feld": { var c = m; Neben(() => Feld(I(c, "x"), I(c, "y"), F(c, "id"))); break; }
      case "elemente": { var c = m; Neben(() => Elemente(H(c), F(c, "id"))); break; }
      case "tabs": { var c = m; Neben(() => { var l = Tabs(); Send("ok", "id", F(c, "id"), "ok", true, "items", l.Select(t => new D { { "hwnd", t.Item1.ToInt64() }, { "name", t.Item3 }, { "app", App(t.Item1) } }).ToArray()); }); break; }
      case "tab": { var c = m; Work.Add(() => { var z = Tabs().FirstOrDefault(t => t.Item1 == H(c) && t.Item3 == S(c, "name")); if (z == null) { Send("ok", "id", F(c, "id"), "ok", false, "text", "Den Tab gibt es nicht mehr."); return; } Vorn(z.Item1); object p; if (z.Item2.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p)) ((SelectionItemPattern)p).Select(); Send("ok", "id", F(c, "id"), "ok", true, "f", Info(z.Item1)); }); break; }
      case "neu": { var c = m; Neben(() => Neu(c)); break; }
      case "bild": { var c = m; Neben(() => Bild(H(c), F(c, "id"))); break; }
      case "foto": { var c = m; Work.Add(() => Foto(c)); break; }
      case "kraft": { object v; if (m.TryGetValue("pids", out v)) foreach (var p in (System.Collections.IEnumerable)v) Kraft(Convert.ToUInt32(p)); break; }
    }
  }
  static void Neben(Action a) { var t = new Thread(() => { try { a(); } catch (Exception e) { Send("err", "text", e.Message); } }) { IsBackground = true }; t.SetApartmentState(ApartmentState.MTA); t.Start(); }
  /// Windows drosselt Hintergrundprogramme. IRIS muss auch dann flüssig sehen, wenn ein anderes Fenster vorn ist.
  static void Kraft(uint pid) { var p = W.OpenProcess(0x0200, false, pid); if (p == IntPtr.Zero) return; var d = new W.Drossel { Version = 1, Control = 1 }; W.SetProcessInformation(p, 4, ref d, 12); W.CloseHandle(p); }

  // ---- Eingaben ----
  static W.PT cur; static int ours, held; static uint ownInput;
  static bool Put(params W.INPUT[] a) { lock (Js) ours = Environment.TickCount; bool ok = W.SendInput((uint)a.Length, a, Marshal.SizeOf(typeof(W.INPUT))) == a.Length; ownInput = (uint)Environment.TickCount; if (!ok) Send("err", "text", "Dieses Fenster läuft mit Administratorrechten, da darf ich nicht ran."); return ok; }
  static void Mouse(int x, int y, uint flags, int data) {
    var i = new W.INPUT { type = 0 }; i.u.m.flags = flags; i.u.m.data = data;
    if ((flags & 1) != 0) { int vw = W.GetSystemMetrics(0), vh = W.GetSystemMetrics(1); x = Math.Max(0, Math.Min(vw - 1, x)); y = Math.Max(0, Math.Min(vh - 1, y)); i.u.m.dx = (int)Math.Ceiling(x * 65536.0 / vw); i.u.m.dy = (int)Math.Ceiling(y * 65536.0 / vh); lock (Js) { cur = new W.PT(x, y); ours = Environment.TickCount; } }
    Put(i);
  }
  static double rest, restQ; static void Rad(double d, bool quer) { if (quer) { restQ += d; int q = (int)restQ; if (Math.Abs(q) < 8) return; restQ -= q; Mouse(0, 0, 0x1000, q); return; } rest += d; int n = (int)rest; if (Math.Abs(n) < 8) return; rest -= n; Mouse(0, 0, 0x800, n); }
  static bool Darf(D m) { if (nur == 0) return true; var h = Wurzel(I(m, "x"), I(m, "y")); return W.Pid(h) == nur || W.Pid(h) == mich; }

  /// Bewegt der Mensch die echte Maus oder tippt er, hat er sofort Vorrang. Ohne Mitlesen: nur Zeigerlage und Zeitpunkt der letzten Eingabe.
  static void Watch() {
    W.PT p; if (!W.GetCursorPos(out p)) return; var l = new W.LII { size = 8 }; W.GetLastInputInfo(ref l); int now = Environment.TickCount; string who = null;
    lock (Js) { if (now - ours > 120) { if (Math.Abs(p.X - cur.X) + Math.Abs(p.Y - cur.Y) > 14) who = "maus"; else if ((int)(l.time - ownInput) > 60 && now - (int)l.time < 400) who = "tasten"; if (who != null) { cur = p; ownInput = l.time; } } }
    if (who != null) { if (held <= 0) { if (unten) { unten = false; Mouse(0, 0, 4, 0); } Send("mensch", "an", true, "wer", who); } held = 900; }
    else if (held > 0 && (held -= 15) <= 0) Send("mensch", "an", false, "x", p.X, "y", p.Y);
  }

  static void Klick(int x, int y, string art, double id) {
    if (held > 0) { Send("ok", "id", id, "ok", false, "text", "Maus oder Tastatur haben Vorrang."); return; } var h = Wurzel(x, y); if (nur != 0 && W.Pid(h) != nur) { Send("ok", "id", id, "ok", false, "text", "Testbetrieb: fremdes Fenster."); return; }
    uint d = art == "rechts" ? 8u : 2u, u = art == "rechts" ? 16u : 4u; Mouse(x, y, 0x8001, 0); Thread.Sleep(35);
    for (int i = 0; i < (art == "doppelt" ? 2 : 1); i++) { Mouse(0, 0, d, 0); Thread.Sleep(25); Mouse(0, 0, u, 0); Thread.Sleep(45); } Send("ok", "id", id, "ok", true);
  }
  static readonly Dictionary<string, ushort> VK = new Dictionary<string, ushort> { { "strg", 0x11 }, { "ctrl", 0x11 }, { "alt", 0x12 }, { "shift", 0x10 }, { "umschalt", 0x10 }, { "win", 0x5B }, { "enter", 0x0D }, { "tab", 9 }, { "esc", 0x1B }, { "rück", 8 }, { "backspace", 8 }, { "entf", 0x2E }, { "delete", 0x2E }, { "leer", 0x20 }, { "space", 0x20 }, { "links", 0x25 }, { "left", 0x25 }, { "hoch", 0x26 }, { "up", 0x26 }, { "rechts", 0x27 }, { "right", 0x27 }, { "runter", 0x28 }, { "down", 0x28 }, { "pos1", 0x24 }, { "home", 0x24 }, { "ende", 0x23 }, { "end", 0x23 }, { "bildauf", 0x21 }, { "pageup", 0x21 }, { "bildab", 0x22 }, { "pagedown", 0x22 }, { "druck", 0x2C }, { "lauter", 0xAF }, { "leiser", 0xAE }, { "stumm", 0xAD }, { "nächstes", 0xB0 }, { "voriges", 0xB1 }, { "pause", 0xB3 } };
  static W.INPUT Vk(ushort k, bool up) { var i = new W.INPUT { type = 1 }; i.u.k.vk = k; i.u.k.flags = (up ? 2u : 0) | ((k >= 0x21 && k <= 0x2E) || k == 0x5B || k >= 0xAD ? 1u : 0); return i; }
  static void Taste(string s, double id) {
    var k = new List<ushort>(); foreach (var t in s.ToLowerInvariant().Split('+')) { ushort v; int n; var q = t.Trim(); if (VK.TryGetValue(q, out v)) k.Add(v); else if (q.Length == 1 && char.IsLetterOrDigit(q[0]) && q[0] < 128) k.Add((ushort)char.ToUpperInvariant(q[0])); else if (q.StartsWith("f") && int.TryParse(q.Substring(1), out n) && n > 0 && n < 13) k.Add((ushort)(0x6F + n)); else { Send("ok", "id", id, "ok", false, "text", "Taste " + q + " kenne ich nicht."); return; } }
    if (held > 0 || (nur != 0 && W.Pid(W.GetForegroundWindow()) != nur && k[0] < 0xAD)) { Send("ok", "id", id, "ok", false, "text", "Maus oder Tastatur haben Vorrang."); return; }
    Put(k.Select(x => Vk(x, false)).Concat(k.AsEnumerable().Reverse().Select(x => Vk(x, true))).ToArray()); Send("ok", "id", id, "ok", true);
  }
  static void Tippe(string s, double id) {
    string why = null; if (held > 0) why = "Maus oder Tastatur haben Vorrang."; else if (nur != 0 && W.Pid(W.GetForegroundWindow()) != nur) why = "Testbetrieb: fremdes Fenster.";
    else try { var f = AutomationElement.FocusedElement; if (f != null && f.Current.IsPassword) why = "In Passwortfelder schreibe ich nicht."; } catch { }
    if (why != null) { Send("ok", "id", id, "ok", false, "text", why); return; } s = Regex.Replace(s, @"[\x00-\x1f\x7f]+", " "); if (s.Length > 4000) s = s.Substring(0, 4000);          // nie Enter: das würde in Chats abschicken
    for (int i = 0; i < s.Length; i++) { if (held > 0) { Send("ok", "id", id, "ok", false, "text", "Du hast übernommen."); return; } var a = new W.INPUT { type = 1 }; a.u.k.scan = s[i]; a.u.k.flags = 4; var b = a; b.u.k.flags = 6; Put(a, b); if (i % 12 == 11) Thread.Sleep(8); } Send("ok", "id", id, "ok", true);
  }

  // ---- Fenster ----
  /// Eigenes Fenster, das nicht angefasst werden soll. Die Zentrale ist ein normales Fenster und zählt nicht dazu.
  static bool Eigen(IntPtr h) { return W.Pid(h) == mich && W.Text(h) != "Iris Zentrale" && W.Text(h) != "Iris Hub"; }
  static IntPtr Wurzel(int x, int y) { var h = W.WindowFromPoint(new W.PT(x, y)); return h == IntPtr.Zero ? h : W.GetAncestor(h, 2); }
  static bool Echt(IntPtr h) {
    if (h == IntPtr.Zero || !W.IsWindow(h) || !W.IsWindowVisible(h) || Eigen(h) || (nur != 0 && W.Pid(h) != nur)) return false; long ex = W.GetWindowLongPtr(h, -20).ToInt64(); if ((ex & 0x80) != 0 || (ex & 0x8000000) != 0) return false;
    int c; W.DwmGetWindowAttribute(h, 14, out c, 4); if (c != 0) return false; var k = W.Class(h); return k != "Progman" && k != "WorkerW" && k != "Shell_TrayWnd" && k != "Shell_SecondaryTrayWnd" && k != "Windows.UI.Core.CoreWindow" && W.Text(h).Length > 0;
  }
  static List<IntPtr> Oben() { var l = new List<IntPtr>(); W.EnumWindows((h, _) => { if (Echt(h) && W.GetWindow(h, 4) == IntPtr.Zero) l.Add(h); return true; }, IntPtr.Zero); return l; }
  static W.RC Rahmen(IntPtr h) { W.RC r; if (W.DwmGetWindowAttribute(h, 9, out r, 16) != 0) W.GetWindowRect(h, out r); return r; }
  static W.RC Arbeit(IntPtr h) { var i = new W.MON(); i.size = Marshal.SizeOf(typeof(W.MON)); W.GetMonitorInfo(W.MonitorFromWindow(h, 1), ref i); return i.work; }
  static string App(IntPtr h) { try { using (var p = System.Diagnostics.Process.GetProcessById((int)W.Pid(h))) return p.ProcessName; } catch { return ""; } }
  static D Info(IntPtr h) { if (!Echt(h)) return null; var r = Rahmen(h); return new D { { "hwnd", h.ToInt64() }, { "titel", W.Text(h) }, { "app", App(h) }, { "x", r.L }, { "y", r.T }, { "w", r.R - r.L }, { "h", r.B - r.T }, { "voll", W.IsZoomed(h) }, { "klein", W.IsIconic(h) } }; }
  static void Unter(int x, int y) { Send("unter", "f", Info(Wurzel(x, y))); }
  /// Sichtbaren Rahmen genau auf das Rechteck setzen; Windows rechnet unsichtbare Ränder mit, die gleichen wir aus.
  static void Setzen(IntPtr h, int x, int y, int w, int t) {
    if (!Echt(h) || held > 0) return; W.RC a, r = Rahmen(h); W.GetWindowRect(h, out a); bool gleich = w <= 0;
    if (!W.SetWindowPos(h, IntPtr.Zero, x - (r.L - a.L), y - (r.T - a.T), gleich ? 0 : w + (r.L - a.L) + (a.R - r.R), gleich ? 0 : t + (r.T - a.T) + (a.B - r.B), 0x4214u | (gleich ? 1u : 0))) Send("err", "text", "Dieses Fenster lässt sich nicht bewegen.");
  }
  static void Vorn(IntPtr h) { if (W.IsIconic(h)) W.ShowWindowAsync(h, 9); for (int i = 0; i < 5 && W.GetForegroundWindow() != h; i++) { var n = new W.INPUT { type = 0 }; n.u.m.flags = 1; Put(n); W.SetForegroundWindow(h); Thread.Sleep(30); }
    if (W.GetForegroundWindow() != h) { W.SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x4013); W.SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x4013); Put(Vk(0x12, false), Vk(0x12, true)); W.SetForegroundWindow(h); } }      // leere Eingabe: nur wer zuletzt etwas eingegeben hat, darf wechseln
  static void Fenster(IntPtr h, string tu, double id) {
    if (!Echt(h)) { Send("ok", "id", id, "ok", false, "text", "Das Fenster gibt es nicht mehr."); return; }
    switch (tu) {
      case "vorn": Vorn(h); break; case "voll": Vorn(h); W.ShowWindowAsync(h, 3); break; case "klein": W.ShowWindowAsync(h, 6); break; case "zu": W.PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); break;
      case "normal": if (W.IsZoomed(h) || W.IsIconic(h)) { W.ShowWindowAsync(h, 9); for (int i = 0; i < 20 && (W.IsZoomed(h) || W.IsIconic(h)); i++) Thread.Sleep(10); } break;
      case "links": case "rechts": case "mitte": {
        if (W.IsZoomed(h) || W.IsIconic(h)) { W.ShowWindowAsync(h, 9); for (int i = 0; i < 20 && W.IsZoomed(h); i++) Thread.Sleep(10); } Vorn(h); var a = Arbeit(h); int w = a.R - a.L, t = a.B - a.T;
        if (tu == "mitte") Setzen(h, a.L + w / 6, a.T + t / 12, w * 2 / 3, t * 10 / 12); else Setzen(h, tu == "links" ? a.L : a.L + w / 2, a.T, w / 2, t); break; }
    }
    Thread.Sleep(30); Send("ok", "id", id, "ok", true, "f", Info(h));
  }

  /// Nach dem Öffnen: auf das neue Fenster warten und es nach vorn holen. Windows lässt es sonst gern im Hintergrund aufgehen.
  static void Neu(D m) {
    var vor = new HashSet<long>(); foreach (var x in (System.Collections.IEnumerable)m["vor"]) vor.Add(Convert.ToInt64(x)); bool web = S(m, "art") == "web"; int start = Environment.TickCount, bis = start + (web ? 2500 : 12000); IntPtr gut = IntPtr.Zero; int gutT = 0;
    while (Environment.TickCount < bis) {
      Thread.Sleep(70); if (held > 0 && gut != IntPtr.Zero) break; var n = Oben().FirstOrDefault(h => !vor.Contains(h.ToInt64()) && !W.IsIconic(h)); int now = Environment.TickCount;
      if (n != IntPtr.Zero && n != gut) { gut = n; gutT = now; if (W.GetForegroundWindow() != n) Vorn(n); } else if (gut != IntPtr.Zero && now - gutT > 1500) break; else if (gut != IntPtr.Zero && now - gutT > 350 && W.IsWindow(gut) && W.GetForegroundWindow() != gut) Vorn(gut);      // manche Programme zeigen erst ein Startbild
      if (web && gut == IntPtr.Zero && now - start > 500) { var b = Oben().FirstOrDefault(h => Regex.IsMatch(App(h), "^(chrome|msedge|firefox|brave|opera|vivaldi|arc|zen)$", RegexOptions.IgnoreCase)); if (b != IntPtr.Zero) { gut = b; if (W.GetForegroundWindow() != b) Vorn(b); break; } }
    }
    Send("ok", "id", F(m, "id"), "ok", gut != IntPtr.Zero, "f", Info(gut));
  }

  // ---- Kleine Ziele: der nächste Knopf in der Nähe des Zeigers ----
  static readonly object MagL = new object(); static int magX, magY; static bool magDa;
  static readonly HashSet<int> KNOPF = new HashSet<int> { ControlType.Button.Id, ControlType.Hyperlink.Id, ControlType.TabItem.Id, ControlType.MenuItem.Id, ControlType.ListItem.Id, ControlType.CheckBox.Id, ControlType.RadioButton.Id, ControlType.Edit.Id, ControlType.ComboBox.Id, ControlType.TreeItem.Id, ControlType.SplitButton.Id, ControlType.Thumb.Id, ControlType.DataItem.Id };
  static readonly CacheRequest Cr = MachCache(); static CacheRequest MachCache() { var c = new CacheRequest(); c.Add(AutomationElement.ControlTypeProperty); c.Add(AutomationElement.BoundingRectangleProperty); c.Add(AutomationElement.IsEnabledProperty); c.Add(AutomationElement.ProcessIdProperty); c.Add(AutomationElement.NameProperty); return c; }
  static readonly int[][] RING = { new[] { 0, 0 }, new[] { 0, -24 }, new[] { 24, 0 }, new[] { 0, 24 }, new[] { -24, 0 }, new[] { 34, -34 }, new[] { 34, 34 }, new[] { -34, 34 }, new[] { -34, -34 } };
  static System.Windows.Rect? KnopfBei(int x, int y, out int typ) {
    typ = 0; AutomationElement e; using (Cr.Activate()) e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); if (e == null) return null;
    for (int i = 0; i < 4 && e != null; i++) { var c = e.Cached; var q = c.BoundingRectangle; if ((uint)c.ProcessId == mich && !q.IsEmpty && Eigen(Wurzel((int)(q.X + q.Width / 2), (int)(q.Y + q.Height / 2)))) return null; if (q.IsEmpty || q.Width > 900 || q.Height > 420) return null; if (KNOPF.Contains(c.ControlType.Id) && c.IsEnabled && q.Width >= 6 && q.Height >= 6 && q.Height <= 170) { typ = c.ControlType.Id; return q; } e = TreeWalker.ControlViewWalker.GetParent(e, Cr); } return null;      // Beschriftung im Knopf: der Knopf darüber zählt
  }
  /// Die Taskleiste verrät per Punktabfrage nichts, wohl aber als Liste. Die ändert sich selten, darum kurz merken.
  static List<System.Windows.Rect> leiste = new List<System.Windows.Rect>(); static int leisteT; static IntPtr leisteH;
  static List<System.Windows.Rect> Leiste(IntPtr h) {
    if (h == leisteH && Environment.TickCount - leisteT < 2500) return leiste; var l = new List<System.Windows.Rect>(); AutomationElementCollection a; using (Cr.Activate()) a = AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button));
    foreach (AutomationElement e in a) { var q = e.Cached.BoundingRectangle; if (!q.IsEmpty && q.Width > 8 && q.Width < 400) l.Add(q); } leiste = l; leisteT = Environment.TickCount; leisteH = h; return l;
  }
  static void MagnetSchleife() {
    while (true) {
      int x, y; lock (MagL) { while (!magDa) Monitor.Wait(MagL); magDa = false; x = magX; y = magY; } System.Windows.Rect? best = null; double wert = 1e9; int art = 0;
      try { var wu = Wurzel(x, y); if (W.Class(wu).StartsWith("Shell_") && W.Class(wu).EndsWith("TrayWnd")) { foreach (var b in Leiste(wu)) { double dx = Math.Max(0, Math.Max(b.Left - x, x - b.Right)), dy = Math.Max(0, Math.Max(b.Top - y, y - b.Bottom)), w = Math.Sqrt(dx * dx + dy * dy); if (w < wert && w < 40) { wert = w; best = b; } } }
        else foreach (var d in RING) { lock (MagL) if (magDa && (Math.Abs(magX - x) + Math.Abs(magY - y) > 60)) break; int ty; var q = KnopfBei(x + d[0], y + d[1], out ty); if (q == null) continue; var b = q.Value; double dx = Math.Max(0, Math.Max(b.Left - x, x - b.Right)), dy = Math.Max(0, Math.Max(b.Top - y, y - b.Bottom)), w = Math.Sqrt(dx * dx + dy * dy); if (w < wert) { wert = w; best = b; art = ty; } if (w == 0) break; } } catch { }
      if (best == null) Send("magnet", "x", x, "y", y); else Send("magnet", "x", x, "y", y, "r", new[] { (int)best.Value.X, (int)best.Value.Y, (int)best.Value.Width, (int)best.Value.Height }, "feld", art == ControlType.Edit.Id);
    }
  }

  /// Offene Browser-Tabs. Nur echte Tabs des Browsers, nicht die Reiter auf Webseiten.
  static List<Tuple<IntPtr, AutomationElement, string>> Tabs() {
    var l = new List<Tuple<IntPtr, AutomationElement, string>>(); var tab = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.TabItem);
    foreach (var h in Oben()) if (Regex.IsMatch(App(h), "^(chrome|msedge|firefox|brave|opera|vivaldi)$", RegexOptions.IgnoreCase)) try { foreach (AutomationElement e in AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants, tab)) { string k = e.Current.ClassName ?? "", n = Regex.Replace(e.Current.Name ?? "", @"\s+", " ").Trim(); if (n != "" && (k.EndsWith("Tab") || k.StartsWith("tabbrowser"))) l.Add(Tuple.Create(h, e, n)); } } catch { } return l;
  }

  // ---- Textfelder: Ist nach dem Klick ein Feld zum Schreiben aktiv? ----
  static bool Schreibbar(AutomationElement e, out bool pw) {
    var c = e.Current; pw = c.IsPassword; if (pw) return true; object v; bool wert = e.TryGetCurrentPattern(ValuePattern.Pattern, out v); bool lesen = wert && ((ValuePattern)v).Current.IsReadOnly; var t = c.ControlType;
    if (t == ControlType.Edit) return !lesen; if (t == ControlType.ComboBox) return wert && !lesen; if (t == ControlType.Document) { object tx; return wert ? !lesen : e.TryGetCurrentPattern(TextPattern.Pattern, out tx) && c.ClassName.IndexOf("Rich", StringComparison.OrdinalIgnoreCase) >= 0 || c.ClassName == "_WwG"; } return false;
  }
  static void Feld(int x, int y, double id) {
    string grund = "nichts"; foreach (int warte in new[] { 120, 200, 350, 600 }) {                                // Webseiten brauchen einen Moment, bis das Feld aktiv ist
      Thread.Sleep(warte); try {
        var e = AutomationElement.FocusedElement; bool pw = false; if (e == null || ((uint)e.Current.ProcessId == mich && Eigen(W.GetForegroundWindow())) || !Schreibbar(e, out pw)) { grund = e == null ? "kein Fokus" : e.Current.ControlType.ProgrammaticName.Replace("ControlType.", "") + " in " + App(W.GetForegroundWindow()); e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); for (int i = 0; i < 3 && e != null && !Schreibbar(e, out pw); i++) e = TreeWalker.ControlViewWalker.GetParent(e); if (e == null || !Schreibbar(e, out pw)) continue; } var q = e.Current.BoundingRectangle; if (q.IsEmpty) continue; string n = (e.Current.Name + " " + e.Current.AutomationId + " " + e.Current.HelpText).Trim(); bool kurz = q.Height < 90 && Regex.IsMatch(n, "adress|address|url|such|search|omnibox", RegexOptions.IgnoreCase), drin = x > q.Left - 40 && x < q.Right + 40 && y > q.Top - 40 && y < q.Bottom + 40;
        if (!drin && !kurz) { grund = "Feld woanders"; continue; } Send("ok", "id", id, "ok", true, "pw", pw, "suche", kurz, "adresse", Regex.IsMatch(n, "adress|address|url|omnibox", RegexOptions.IgnoreCase), "r", new[] { (int)q.X, (int)q.Y, (int)q.Width, (int)q.Height }, "f", Info(W.GetForegroundWindow())); return;
      } catch { }
    }
    Send("ok", "id", id, "ok", false, "text", grund);
  }

  /// Bedienbare Teile eines Fensters mit Namen: Damit trifft Claude genau, statt auf dem Foto zu schätzen.
  static void Elemente(IntPtr h, double id) {
    var l = new List<object>(); if (Echt(h)) { var fertig = new ManualResetEvent(false); Neben(() => { try {
      var wurzel = AutomationElement.FromHandle(h); var sicht = Rahmen(h); var arten = KNOPF.Select(k => (Condition)new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.LookupById(k))).ToArray(); AutomationElementCollection a; using (Cr.Activate()) a = wurzel.FindAll(TreeScope.Descendants, new AndCondition(new OrCondition(arten), new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new PropertyCondition(AutomationElement.IsEnabledProperty, true)));
      foreach (AutomationElement e in a) { var c = e.Cached; var q = c.BoundingRectangle; string n = Regex.Replace(c.Name ?? "", @"\s+", " ").Trim(); bool feld = c.ControlType == ControlType.Edit || c.ControlType == ControlType.ComboBox; if (q.IsEmpty || q.Width < 5 || q.Height < 5 || (n == "" && !feld)) continue; int cx = (int)(q.X + q.Width / 2), cy = (int)(q.Y + q.Height / 2); if (cx < sicht.L || cx > sicht.R || cy < sicht.T || cy > sicht.B) continue; lock (l) { if (l.Count >= 140) break; l.Add(new object[] { n.Length > 60 ? n.Substring(0, 60) : n, c.ControlType.ProgrammaticName.Replace("ControlType.", ""), cx, cy }); } }
    } catch { } fertig.Set(); }); fertig.WaitOne(1500); } lock (l) Send("ok", "id", id, "ok", true, "items", l.ToArray());
  }

  // ---- Sehen ----
  static void Was(int x, int y, double id) {
    string n = "", ty = ""; bool pw = false; try { var e = AutomationElement.FromPoint(new System.Windows.Point(x, y)); var c = e.Current; n = string.IsNullOrWhiteSpace(c.Name) ? c.HelpText : c.Name; ty = c.ControlType.ProgrammaticName.Replace("ControlType.", ""); pw = c.IsPassword; } catch { }
    n = Regex.Replace(n ?? "", @"\s+", " ").Trim(); Send("ok", "id", id, "ok", true, "name", n.Length > 120 ? n.Substring(0, 120) : n, "art", ty, "pw", pw, "f", Info(Wurzel(x, y)));
  }
  /// Kleines Vorschaubild eines Fensters, auch wenn es verdeckt ist
  static void Bild(IntPtr h, object id) {
    try {
      W.RC g, r = Rahmen(h); W.GetWindowRect(h, out g); int w = g.R - g.L, z = g.B - g.T; if (w < 20 || z < 20 || W.IsIconic(h)) throw new Exception("klein"); double k = Math.Min(1, Math.Min(620.0 / (r.R - r.L), 360.0 / (r.B - r.T)));
      using (var b = new Bitmap(w, z)) { using (var q = Graphics.FromImage(b)) { var dc = q.GetHdc(); bool ok = W.PrintWindow(h, dc, 2); q.ReleaseHdc(dc); if (!ok) throw new Exception("leer"); }
        using (var a = new Bitmap(Math.Max(1, (int)((r.R - r.L) * k)), Math.Max(1, (int)((r.B - r.T) * k)))) { using (var q = Graphics.FromImage(a)) { q.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.Bilinear; q.DrawImage(b, new Rectangle(0, 0, a.Width, a.Height), new Rectangle(r.L - g.L, r.T - g.T, r.R - r.L, r.B - r.T), GraphicsUnit.Pixel); }
          using (var s = new MemoryStream()) { a.Save(s, System.Drawing.Imaging.ImageFormat.Jpeg); Send("ok", "id", id, "ok", true, "bild", Convert.ToBase64String(s.ToArray()), "hell", a.GetPixel(a.Width / 2, a.Height / 2).GetBrightness()); } } }
    } catch (Exception e) { Send("ok", "id", id, "ok", false, "text", e.Message, "icon", Symbol(h)); }
  }
  static string Symbol(IntPtr h) { try { using (var p = System.Diagnostics.Process.GetProcessById((int)W.Pid(h))) using (var i = Icon.ExtractAssociatedIcon(p.MainModule.FileName)) using (var b = i.ToBitmap()) using (var s = new MemoryStream()) { b.Save(s, System.Drawing.Imaging.ImageFormat.Png); return Convert.ToBase64String(s.ToArray()); } } catch { return null; } }
  static void Foto(D m) {
    int x = I(m, "x"), y = I(m, "y"), w = I(m, "w"), h = I(m, "h"), max = Math.Max(400, I(m, "max")); if (w <= 0) { w = W.GetSystemMetrics(0); h = W.GetSystemMetrics(1); } double k = Math.Min(1, (double)max / w); int zw = (int)(w * k), zh = (int)(h * k);
    using (var b = new Bitmap(w, h, PixelFormat.Format24bppRgb)) using (var z = new Bitmap(zw, zh, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(b)) g.CopyFromScreen(x, y, 0, 0, new Size(w, h)); using (var g = Graphics.FromImage(z)) { g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBilinear; g.DrawImage(b, 0, 0, zw, zh); }
      var s = new MemoryStream(); var q = new EncoderParameters(1); q.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 72L); z.Save(s, ImageCodecInfo.GetImageEncoders().First(c => c.MimeType == "image/jpeg"), q); Send("ok", "id", F(m, "id"), "ok", true, "bild", Convert.ToBase64String(s.ToArray()), "w", zw, "h", zh, "k", k);
    }
  }
}
