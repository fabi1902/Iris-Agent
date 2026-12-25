// Iris-Setup.exe: installiert Iris Agent ohne Node.js und ohne Administratorrechte.
// Iris selbst und die kleinen Bibliotheken stecken in dieser Datei, Electron und die Modelle werden geladen und per SHA-256 geprüft.
// Dieselbe Quelle ohne eingebettete Daten ergibt uninstall.exe. Gebaut von setup/bauen.mjs mit dem Compiler aus Windows (C# 5).
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Drawing.Drawing2D; using System.IO; using System.IO.Compression; using System.Linq; using System.Net; using System.Reflection; using System.Runtime.InteropServices; using System.Security.Cryptography; using System.Text; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;

class Abbruch : Exception { }
class Meldung : Exception { public Meldung(string t) : base(t) { } }
class Datei { public string Url, Ziel, Sha; public long Groesse; }

static class T {
  public static bool De;
  public static string S(string en, string de) { return De ? de : en; }
}

static class Orte {
  static string U(string v, Environment.SpecialFolder f) { var s = Environment.GetEnvironmentVariable(v); return string.IsNullOrEmpty(s) ? Environment.GetFolderPath(f) : s; }
  public static readonly string Haus = Path.Combine(U("USERPROFILE", Environment.SpecialFolder.UserProfile), ".iris"), Lauf = Path.Combine(Haus, "laufzeit"), Dist = Path.Combine(Lauf, @"node_modules\electron\dist"), Electron = Path.Combine(Dist, "electron.exe"), Marke = Path.Combine(Lauf, "von-setup.txt");
  public static readonly string Inst = Path.Combine(U("LOCALAPPDATA", Environment.SpecialFolder.LocalApplicationData), @"Programs\Iris Agent"), App = Path.Combine(Inst, "app");
  public static readonly string Startmenue = Path.Combine(U("APPDATA", Environment.SpecialFolder.ApplicationData), @"Microsoft\Windows\Start Menu\Programs\Iris Agent.lnk"), Desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Iris Agent.lnk");
  public const string Schluessel = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\IrisAgent";
}

static class Werk {
  public static volatile bool Stopp;
  public static Action<string> Schritt = delegate { }; public static Action<long, long> Stand = delegate { };
  static readonly Assembly Ich = Assembly.GetExecutingAssembly();
  public static bool HatDaten { get { return Ich.GetManifestResourceNames().Contains("daten.zip"); } }
  public static string Version { get { return Ich.GetName().Version.ToString(3); } }
  static void Pruef() { if (Stopp) throw new Abbruch(); }

  public static List<Process> Laeuft() {
    var l = new List<Process>(); foreach (var p in Process.GetProcessesByName("electron")) try { if (string.Equals(p.MainModule.FileName, Orte.Electron, StringComparison.OrdinalIgnoreCase)) l.Add(p); } catch { } return l;
  }
  public static void Schliessen() { foreach (var p in Laeuft()) try { p.Kill(); p.WaitForExit(5000); } catch { } Thread.Sleep(600); }

  static string Sha(string pfad) { using (var s = SHA256.Create()) using (var f = File.OpenRead(pfad)) { var puffer = new byte[1 << 20]; int n; while ((n = f.Read(puffer, 0, puffer.Length)) > 0) { Pruef(); s.TransformBlock(puffer, 0, n, null, 0); } s.TransformFinalBlock(puffer, 0, 0); return BitConverter.ToString(s.Hash).Replace("-", "").ToLowerInvariant(); } }
  static bool Fertig(Datei d) { return File.Exists(d.Ziel) && new FileInfo(d.Ziel).Length == d.Groesse && Sha(d.Ziel) == d.Sha; }

  /// Lädt mit Fortsetzen: Reißt die Verbindung ab, geht es an derselben Stelle weiter.
  static void Laden(Datei d, long vorher, long gesamt) {
    Directory.CreateDirectory(Path.GetDirectoryName(d.Ziel)); var teil = d.Ziel + ".part"; Exception letzte = null; var puffer = new byte[1 << 17]; int kaputt = 0;
    for (int versuch = 0; versuch < 8; versuch++) {
      Pruef(); if (versuch > 0) for (int i = 0; i < Math.Min(versuch, 5) * 10; i++) { Pruef(); Thread.Sleep(100); }
      try {
        long da = File.Exists(teil) ? new FileInfo(teil).Length : 0; if (da > d.Groesse) { File.Delete(teil); da = 0; }
        if (da < d.Groesse) {
          var q = (HttpWebRequest)WebRequest.Create(d.Url); q.UserAgent = "Iris-Setup"; q.Timeout = q.ReadWriteTimeout = 30000; if (da > 0) q.AddRange(da);
          using (var a = (HttpWebResponse)q.GetResponse()) using (var von = a.GetResponseStream()) {
            if (da > 0 && a.StatusCode != HttpStatusCode.PartialContent) da = 0;
            using (var nach = new FileStream(teil, da > 0 ? FileMode.Append : FileMode.Create)) { int n; while ((n = von.Read(puffer, 0, puffer.Length)) > 0) { Pruef(); nach.Write(puffer, 0, n); da += n; versuch = 0; Stand(vorher + da, gesamt); if (da > d.Groesse) break; } }
          }
          if (da != d.Groesse) throw new IOException("incomplete");
        }
        if (Sha(teil) == d.Sha) { if (File.Exists(d.Ziel)) File.Delete(d.Ziel); File.Move(teil, d.Ziel); return; }
        File.Delete(teil); letzte = new IOException("checksum"); if (++kaputt == 2) break;
      } catch (WebException e) { letzte = e; } catch (IOException e) { letzte = e; if ((e.HResult & 0xFFFF) == 112) throw new Meldung(T.S("Your disk is full. Free up some space and try again.", "Die Festplatte ist voll. Mach etwas Platz und versuch es noch mal.")); }
    }
    if (kaputt == 2) throw new Meldung(T.S("A download arrived damaged twice. Please try again later.", "Eine Datei kam zweimal beschädigt an. Versuch es bitte später noch mal."));
    throw new Meldung(T.S("The download stopped. Check your internet connection and try again, it continues where it left off.", "Der Download ist abgebrochen. Prüf deine Internetverbindung und versuch es noch mal, es geht an derselben Stelle weiter.") + (letzte == null ? "" : "\n\n" + letzte.Message));
  }

  /// Packt aus. Einträge, die aus dem Zielordner hinausführen, werden abgelehnt.
  static void Auspacken(ZipArchive z, string ziel, string nur) {
    var wurzel = Path.GetFullPath(ziel).TrimEnd('\\') + "\\"; foreach (var e in z.Entries) {
      Pruef(); var name = e.FullName.Replace('\\', '/'); if (name.StartsWith("./")) name = name.Substring(2); if (nur != null) { if (!name.StartsWith(nur)) continue; name = name.Substring(nur.Length); } if (name == "" || name.EndsWith("/")) continue;
      var p = Path.GetFullPath(Path.Combine(wurzel, name)); if (!p.StartsWith(wurzel, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException(name); Directory.CreateDirectory(Path.GetDirectoryName(p)); e.ExtractToFile(p, true);
    }
  }
  static void Weg(string ordner) { for (int i = 0; ; i++) try { if (Directory.Exists(ordner)) Directory.Delete(ordner, true); return; } catch (Exception e) { if (i >= 8 || !(e is IOException || e is UnauthorizedAccessException)) throw; Thread.Sleep(400); } }
  static void Tauschen(string neu, string alt) { Weg(alt); for (int i = 0; ; i++) try { Directory.Move(neu, alt); return; } catch (IOException) { if (i >= 10) throw; Thread.Sleep(400); } }
  static byte[] Roh(string name) { using (var s = Ich.GetManifestResourceStream(name)) using (var m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); } }

  public static void Installieren(bool desktop) {
    ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12; ServicePointManager.DefaultConnectionLimit = 8;
    if (!Environment.Is64BitOperatingSystem) throw new Meldung(T.S("Iris Agent needs 64-bit Windows.", "Iris Agent braucht ein 64-Bit-Windows."));
    Schritt(T.S("Checking what is already there …", "Ich schaue, was schon da ist …"));
    var alle = Encoding.UTF8.GetString(Roh("dateien.txt")).Split('\n').Where(x => x.Trim() != "").Select(x => x.Trim().Split('|')).Select(x => new Datei { Ziel = Path.Combine(Orte.Lauf, x[0].Replace('/', '\\')), Url = x[1], Sha = x[2], Groesse = long.Parse(x[3]) }).ToList();
    var el = alle[0]; var elVersion = Path.GetFileName(el.Ziel).Split('-')[1].TrimStart('v'); var vf = Path.Combine(Orte.Dist, "version");
    bool elDa = File.Exists(Orte.Electron) && File.Exists(vf) && File.ReadAllText(vf).Trim().TrimStart('v') == elVersion, neu = !Directory.Exists(Orte.Lauf);
    var offen = alle.Where(d => d == el ? !elDa && !Fertig(d) : !Fertig(d)).ToList(); long gesamt = offen.Sum(d => d.Groesse), da = 0;
    long braucht = offen.Sum(d => d.Groesse - (File.Exists(d.Ziel + ".part") ? Math.Min(d.Groesse, new FileInfo(d.Ziel + ".part").Length) : 0)) + (elDa ? 0 : 400L << 20) + (200L << 20), frei = new DriveInfo(Path.GetPathRoot(Orte.Haus)).AvailableFreeSpace;
    if (frei < braucht) throw new Meldung(string.Format(T.S("Not enough disk space: {0:0.0} GB are needed, {1:0.0} GB are free.", "Zu wenig Speicherplatz: {0:0.0} GB werden gebraucht, {1:0.0} GB sind frei."), braucht / 1e9, frei / 1e9));
    Directory.CreateDirectory(Orte.Lauf); if (neu) File.WriteAllText(Orte.Marke, "Installed by Iris-Setup.exe\r\n");
    foreach (var d in offen) { Schritt(d == el ? T.S("Downloading the app framework …", "Ich lade das Grundgerüst …") : d.Groesse > 50 << 20 ? T.S("Downloading the speech recognition …", "Ich lade die Spracherkennung …") : T.S("Downloading the hand tracking …", "Ich lade die Handerkennung …")); Laden(d, da, gesamt); da += d.Groesse; Stand(da, gesamt); }
    Schritt(T.S("Setting everything up …", "Ich richte alles ein …")); Stand(1, 1);
    if (Laeuft().Count > 0) throw new Meldung(T.S("Iris is running. Quit it and try again.", "Iris läuft gerade. Beende sie und versuch es noch mal."));
    if (!elDa) { var n = Orte.Dist + ".neu"; Weg(n); Directory.CreateDirectory(n); using (var z = ZipFile.OpenRead(el.Ziel)) Auspacken(z, n, null); Tauschen(n, Orte.Dist); }
    if (File.Exists(el.Ziel)) File.Delete(el.Ziel);
    Directory.CreateDirectory(Orte.Inst); using (var z = new ZipArchive(Ich.GetManifestResourceStream("daten.zip"))) {
      var n = Orte.App + ".neu"; Weg(n); Auspacken(z, n, "app/"); Tauschen(n, Orte.App); Auspacken(z, Path.Combine(Orte.Lauf, "node_modules"), "npm/"); Auspacken(z, Orte.Inst, "dazu/");
    }
    var weg = Path.Combine(Orte.Inst, "uninstall.exe"); File.WriteAllBytes(weg, Roh("uninstall.exe"));
    var einst = Path.Combine(Orte.Haus, "einstellungen.json"); if (!File.Exists(einst)) File.WriteAllText(einst, "{\"sprache\":\"" + (T.De ? "de" : "en") + "\"}");
    Verknuepfen(Orte.Startmenue); if (desktop) Verknuepfen(Orte.Desktop);
    using (var k = Registry.CurrentUser.CreateSubKey(Orte.Schluessel)) { k.SetValue("DisplayName", "Iris Agent"); k.SetValue("DisplayVersion", Version); k.SetValue("Publisher", "fabi1902"); k.SetValue("URLInfoAbout", "https://github.com/fabi1902/Iris-Agent"); k.SetValue("DisplayIcon", Path.Combine(Orte.Inst, "iris.ico")); k.SetValue("InstallLocation", Orte.Inst); k.SetValue("UninstallString", "\"" + weg + "\""); k.SetValue("QuietUninstallString", "\"" + weg + "\" /quiet"); k.SetValue("EstimatedSize", 1150000, RegistryValueKind.DWord); k.SetValue("NoModify", 1, RegistryValueKind.DWord); k.SetValue("NoRepair", 1, RegistryValueKind.DWord); }
  }
  static string Ziel(string pfad) { var typ = Type.GetTypeFromProgID("WScript.Shell"); var l = typ.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, Activator.CreateInstance(typ), new object[] { pfad }); return l.GetType().InvokeMember("TargetPath", BindingFlags.GetProperty, null, l, null) as string; }
  static void Verknuepfen(string pfad) {
    Directory.CreateDirectory(Path.GetDirectoryName(pfad)); var typ = Type.GetTypeFromProgID("WScript.Shell"); var sh = Activator.CreateInstance(typ); var l = typ.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { pfad }); Action<string, object> setz = (n, w) => l.GetType().InvokeMember(n, BindingFlags.SetProperty, null, l, new[] { w });
    setz("TargetPath", Orte.Electron); setz("Arguments", "\"" + Orte.App + "\""); setz("WorkingDirectory", Orte.Inst); setz("IconLocation", Path.Combine(Orte.Inst, "iris.ico")); setz("Description", "Iris Agent"); l.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, l, null);
  }
  public static void Starten() { Process.Start(new ProcessStartInfo(Orte.Electron, "\"" + Orte.App + "\"") { UseShellExecute = false, WorkingDirectory = Orte.Inst }); }

  /// Entfernt nur, was das Setup angelegt hat. Notizen, Shortcuts und Einstellungen nur auf Wunsch.
  public static void Entfernen(bool alles) {
    Schritt(T.S("Removing Iris …", "Ich entferne Iris …")); bool eigen = File.Exists(Orte.Marke);
    foreach (var l in new[] { Orte.Startmenue, Orte.Desktop }) if (File.Exists(l) && string.Equals(Ziel(l), Orte.Electron, StringComparison.OrdinalIgnoreCase)) File.Delete(l);
    Weg(Orte.App); Weg(Orte.App + ".neu"); foreach (var f in new[] { "iris.ico", "LICENSES.txt", "uninstall.exe" }.Concat(alles ? new[] { "Gemerkt.md", "Shortcuts.md" } : new string[0])) { var p = Path.Combine(Orte.Inst, f); for (int i = 0; File.Exists(p); i++) try { File.Delete(p); } catch { if (i > 8) throw; Thread.Sleep(400); } }
    if (eigen) { foreach (var o in new[] { "laufzeit", "bin", "daten" }) Weg(Path.Combine(Orte.Haus, o)); var p = Path.Combine(Orte.Haus, "protokoll.txt"); if (File.Exists(p)) File.Delete(p); }
    if (eigen && alles) { Weg(Path.Combine(Orte.Haus, "aufnahmen")); var p = Path.Combine(Orte.Haus, "einstellungen.json"); if (File.Exists(p)) File.Delete(p); }
    foreach (var o in new[] { Orte.Inst, Orte.Haus }) if (Directory.Exists(o) && !Directory.EnumerateFileSystemEntries(o).Any()) Directory.Delete(o);
    bool unser; using (var k = Registry.CurrentUser.OpenSubKey(Orte.Schluessel)) unser = k != null && string.Equals(k.GetValue("InstallLocation") as string, Orte.Inst, StringComparison.OrdinalIgnoreCase); if (unser) Registry.CurrentUser.DeleteSubKeyTree(Orte.Schluessel, false);
  }
}

class Knopf : Button {
  public bool Haupt, An; bool drauf;
  public Knopf() { SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true); Cursor = Cursors.Hand; }
  protected override void OnMouseEnter(EventArgs e) { drauf = true; Invalidate(); base.OnMouseEnter(e); } protected override void OnMouseLeave(EventArgs e) { drauf = false; Invalidate(); base.OnMouseLeave(e); }
  public static GraphicsPath Rund(RectangleF r, float k) { var p = new GraphicsPath(); k = Math.Min(k * 2, Math.Min(r.Width, r.Height)); p.AddArc(r.X, r.Y, k, k, 180, 90); p.AddArc(r.Right - k, r.Y, k, k, 270, 90); p.AddArc(r.Right - k, r.Bottom - k, k, k, 0, 90); p.AddArc(r.X, r.Bottom - k, k, k, 90, 90); p.CloseFigure(); return p; }
  protected override void OnPaint(PaintEventArgs e) {
    var g = e.Graphics; g.Clear(Parent.BackColor); g.SmoothingMode = SmoothingMode.AntiAlias; float f = Height / 44f; var r = new RectangleF(2 * f, 2 * f, Width - 4 * f, Height - 4 * f);
    using (var p = Rund(r, 12 * f)) { using (var b = new SolidBrush(Haupt ? (drauf ? Fenster.Hex(0xff8a55) : Fenster.Glut) : drauf ? Fenster.Hex(0x2c3757) : Fenster.Hex(0x222b45))) g.FillPath(b, p); if (An || (Focused && ShowFocusCues)) using (var s = new Pen(Haupt ? Fenster.Hell : An ? Fenster.Glut : Fenster.Hell, 2 * f)) g.DrawPath(s, p); }
    TextRenderer.DrawText(g, Text, Font, ClientRectangle, Haupt ? Fenster.Hex(0x1a0d05) : Fenster.Hell, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
  }
}
class Balken : Control {
  double w; public double Wert { get { return w; } set { w = Math.Max(0, Math.Min(1, value)); AccessibleName = (int)(w * 100) + " %"; Invalidate(); } }
  public Balken() { SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true); AccessibleRole = AccessibleRole.ProgressBar; }
  protected override void OnPaint(PaintEventArgs e) { var g = e.Graphics; g.Clear(Parent.BackColor); g.SmoothingMode = SmoothingMode.AntiAlias; using (var p = Knopf.Rund(new RectangleF(0, 0, Width - 1, Height - 1), Height / 2f)) using (var b = new SolidBrush(Fenster.Hex(0x222b45))) g.FillPath(b, p); if (w > 0) using (var p = Knopf.Rund(new RectangleF(0, 0, Math.Max(Height, (float)((Width - 1) * w)), Height - 1), Height / 2f)) using (var b = new SolidBrush(Fenster.Glut)) g.FillPath(b, p); }
}

class Fenster : Form {
  public static Color Hex(int c) { return Color.FromArgb(255, c >> 16 & 255, c >> 8 & 255, c & 255); }
  public static readonly Color Glut = Hex(0xff7a3c), Hell = Hex(0xf2f5fd), Matt = Hex(0xa9b4d0), Grund = Hex(0x0b0f1a);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int w, int n);
  readonly bool weg; readonly float d; string seite = "start", fehler; Label titel, text, stand; Balken balken; Knopf ja, nein, en, de; CheckBox haken; PictureBox auge; readonly Stopwatch uhr = new Stopwatch(); readonly Queue<KeyValuePair<double, long>> tempo = new Queue<KeyValuePair<double, long>>(); double gemalt; long schonDa = -1;
  int P(double x) { return (int)Math.Round(x * d); }
  public Fenster(bool entfernen) {
    weg = entfernen; using (var g = Graphics.FromHwnd(IntPtr.Zero)) d = g.DpiX / 96f;
    AutoScaleMode = AutoScaleMode.None; FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(P(640), P(400)); BackColor = Grund; ForeColor = Hell; Font = new Font("Segoe UI", 11 * d * 96 / 72, GraphicsUnit.Pixel);
    try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
    auge = new PictureBox { Bounds = new Rectangle(P(40), P(34), P(92), P(92)), SizeMode = PictureBoxSizeMode.Zoom }; using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("iris.png")) if (s != null) auge.Image = new Bitmap(s);
    titel = new Label { Bounds = new Rectangle(P(152), P(40), P(450), P(48)), Font = new Font("Segoe UI Semibold", 23 * d * 96 / 72, GraphicsUnit.Pixel), UseMnemonic = false };
    text = new Label { Bounds = new Rectangle(P(155), P(96), P(445), P(126)), ForeColor = Matt, UseMnemonic = false };
    haken = new CheckBox { Bounds = new Rectangle(P(157), P(230), P(445), P(30)), ForeColor = Hell, Checked = !entfernen };
    balken = new Balken { Bounds = new Rectangle(P(155), P(240), P(440), P(12)) }; stand = new Label { Bounds = new Rectangle(P(152), P(262), P(446), P(26)), ForeColor = Matt, UseMnemonic = false };
    ja = new Knopf { Haupt = true, Bounds = new Rectangle(P(450), P(330), P(150), P(46)) }; nein = new Knopf { Bounds = new Rectangle(P(318), P(330), P(122), P(46)) };
    en = new Knopf { Text = "English", Bounds = new Rectangle(P(36), P(332), P(92), P(42)) }; de = new Knopf { Text = "Deutsch", Bounds = new Rectangle(P(132), P(332), P(92), P(42)) };
    Controls.AddRange(new Control[] { haken, ja, nein, en, de, titel, text, stand, balken, auge });
    en.Click += delegate { T.De = false; Zeig(); }; de.Click += delegate { T.De = true; Zeig(); }; ja.Click += delegate { Ja(); }; nein.Click += delegate { if (seite == "arbeit") Stoppen(); else Close(); };
    FormClosing += (s, e) => { if (seite == "arbeit") { e.Cancel = true; Stoppen(); } }; Werk.Schritt = t => Ui(() => text.Text = t); Werk.Stand = Fortschritt; Zeig();
  }
  protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); int an = 1; try { DwmSetWindowAttribute(Handle, 20, ref an, 4); } catch { } }
  void Ui(Action a) { if (IsHandleCreated && !IsDisposed) BeginInvoke(a); }
  void Stoppen() { if (weg) return; Werk.Stopp = true; nein.Enabled = false; stand.Text = T.S("Stopping …", "Ich halte an …"); }
  public void Seite(string s, string f) { seite = s; fehler = f; Zeig(); }
  void Zeig() {
    Text = weg ? T.S("Uninstall Iris Agent", "Iris Agent entfernen") : T.S("Iris Agent Setup", "Iris Agent installieren"); en.An = !T.De; de.An = T.De; en.Visible = de.Visible = seite != "arbeit"; en.Invalidate(); de.Invalidate(); haken.Visible = seite == "start"; balken.Visible = stand.Visible = seite == "arbeit" && !weg; nein.Visible = seite != "fertig" && !(weg && seite == "arbeit"); ja.Visible = seite != "arbeit"; nein.Enabled = true;
    nein.Text = T.S("Cancel", "Abbrechen"); haken.Text = weg ? T.S("Also delete my notes, shortcuts and settings", "Auch meine Notizen, Shortcuts und Einstellungen löschen") : T.S("Create a desktop shortcut", "Symbol auf dem Desktop anlegen");
    if (seite == "start") { titel.Text = weg ? T.S("Remove Iris Agent?", "Iris Agent entfernen?") : "Iris Agent"; text.Text = weg ? T.S("Iris and everything it downloaded will be removed from this PC.", "Iris und alles, was sie heruntergeladen hat, wird von diesem PC entfernt.") : T.S("Control your PC with your hands and your voice.\n\nSetup downloads about 0.9 GB and uses about 1.2 GB on your disk. You need a webcam, a microphone and a recent graphics card.", "Steuere deinen PC mit Händen und Stimme.\n\nEs werden etwa 0,9 GB geladen und 1,2 GB auf der Festplatte belegt. Du brauchst eine Webcam, ein Mikrofon und eine neuere Grafikkarte."); ja.Text = weg ? T.S("Remove", "Entfernen") : T.S("Install", "Installieren"); }
    if (seite == "arbeit") { titel.Text = weg ? T.S("One moment", "Einen Moment") : T.S("Installing Iris", "Iris wird installiert"); text.Text = ""; stand.Text = ""; balken.Wert = 0; }
    if (seite == "fertig") { titel.Text = weg ? T.S("Iris is gone", "Iris ist entfernt") : T.S("Iris is ready", "Iris ist bereit"); text.Text = weg ? T.S("Thanks for trying it.", "Danke fürs Ausprobieren.") : T.S("A short introduction starts by itself. Later you’ll find Iris in the start menu.\n\nCtrl+Alt+I pauses Iris at any time.", "Eine kurze Einführung startet von selbst. Später findest du Iris im Startmenü.\n\nStrg+Alt+I pausiert Iris jederzeit."); ja.Text = weg ? T.S("Close", "Schließen") : T.S("Start Iris", "Iris starten"); }
    if (seite == "fehler") { titel.Text = T.S("That didn’t work", "Das hat nicht geklappt"); text.Text = fehler; ja.Text = T.S("Try again", "Noch mal"); }
    AcceptButton = ja; if (ja.Visible) ActiveControl = ja;
  }
  void Fortschritt(long da, long gesamt) {
    double t = uhr.Elapsed.TotalSeconds; if (gesamt > 1 && da < gesamt && t - gemalt < 0.2) return; gemalt = t; if (schonDa < 0) schonDa = da; tempo.Enqueue(new KeyValuePair<double, long>(t, da)); while (tempo.Count > 60) tempo.Dequeue(); var a = tempo.Peek(); double je = t - a.Key > 2 ? (da - a.Value) / (t - a.Key) : 0; string s = "";
    if (gesamt > 1) { s = string.Format(T.S("{0:0} of {1:0} MB", "{0:0} von {1:0} MB"), da / 1e6, gesamt / 1e6); if (je > 1000 && da < gesamt) { double r = (gesamt - da) / je; s += "  ·  " + (r < 60 ? T.S("less than a minute left", "weniger als eine Minute") : string.Format(T.S("about {0:0} min left", "noch etwa {0:0} Min."), Math.Ceiling(r / 60))); } }
    Ui(() => { balken.Wert = gesamt > 0 ? (double)da / gesamt : 1; if (!Werk.Stopp) stand.Text = s; });
  }
  void Ja() {
    if (seite == "fertig") { if (!weg) try { Werk.Starten(); } catch (Exception e) { Seite("fehler", e.Message); return; } Close(); return; }
    if (Werk.Laeuft().Count > 0) { if (MessageBox.Show(this, T.S("Iris is running. Close it and continue?", "Iris läuft gerade. Schließen und weitermachen?"), Text, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return; Werk.Schliessen(); }
    bool h = haken.Checked; Werk.Stopp = false; tempo.Clear(); gemalt = 0; uhr.Restart(); Seite("arbeit", null);
    new Thread(() => { string s = "fertig", f = null; try { if (weg) Werk.Entfernen(h); else Werk.Installieren(h); } catch (Abbruch) { s = "start"; } catch (Exception e) { s = "fehler"; f = e.Message; } Ui(() => Seite(s, f)); }) { IsBackground = true }.Start();
  }
  /// Nur zum Prüfen des Aussehens: malt alle Seiten in Bilddateien, ohne ein Fenster zu zeigen
  public void Fotos(string ordner) {
    var h = Handle; foreach (var sp in new[] { false, true }) foreach (var s in new[] { "start", "arbeit", "fertig", "fehler" }) { T.De = sp; Seite(s, s == "fehler" ? T.S("The download stopped. Check your internet connection and try again, it continues where it left off.", "Der Download ist abgebrochen. Prüf deine Internetverbindung und versuch es noch mal, es geht an derselben Stelle weiter.") : null); if (s == "arbeit") { text.Text = T.S("Downloading the speech recognition …", "Ich lade die Spracherkennung …"); balken.Wert = 0.42; stand.Text = T.S("375 of 893 MB  ·  about 2 min left", "375 von 893 MB  ·  noch etwa 2 Min."); }
      using (var b = new Bitmap(ClientSize.Width, ClientSize.Height)) { using (var g = Graphics.FromImage(b)) g.Clear(BackColor); foreach (Control c in Controls) if (An(c)) c.DrawToBitmap(b, c.Bounds); b.Save(Path.Combine(ordner, (weg ? "weg-" : "setup-") + s + (sp ? "-de" : "-en") + ".png")); } }
  }
  bool An(Control c) { if (c == haken) return seite == "start"; if (c == balken || c == stand) return seite == "arbeit" && !weg; if (c == ja) return seite != "arbeit"; if (c == nein) return seite != "fertig" && !(weg && seite == "arbeit"); if (c == en || c == de) return seite != "arbeit"; return true; }
}

static class Start {
  [STAThread] static int Main(string[] a) {
    Func<string, bool> hat = x => a.Any(y => y.Equals(x, StringComparison.OrdinalIgnoreCase)); bool weg = !Werk.HatDaten; T.De = hat("/de");
    if (weg && !hat("/hier") && !hat("/fotos")) {      // Das Programm kann sich nicht selbst löschen: aus dem Temp-Ordner weitermachen
      var o = Path.Combine(Path.GetTempPath(), "Iris-Uninstall"); Directory.CreateDirectory(o); var z = Path.Combine(o, "uninstall.exe"); File.Copy(Application.ExecutablePath, z, true); Process.Start(new ProcessStartInfo(z, string.Join(" ", a.Concat(new[] { "/hier" }))) { UseShellExecute = false, WorkingDirectory = o }); return 0;      // nicht warten: Solange dieses Programm läuft, lässt sich seine Datei nicht löschen
    }
    if (weg && T.De == false) try { T.De = File.ReadAllText(Path.Combine(Orte.Haus, "einstellungen.json")).Replace(" ", "").Contains("\"sprache\":\"de\""); } catch { }
    if (hat("/quiet")) {
      var log = Path.Combine(Path.GetTempPath(), weg ? "iris-uninstall.log" : "iris-setup.log"); File.WriteAllText(log, ""); var uhr = Stopwatch.StartNew(); Action<string> schreib = s => File.AppendAllText(log, uhr.Elapsed.TotalSeconds.ToString("0.0") + " " + s + "\r\n"); Werk.Schritt = schreib;
      try { if (Werk.Laeuft().Count > 0) throw new Meldung("Iris is running."); if (weg) Werk.Entfernen(hat("/all")); else Werk.Installieren(hat("/desktop")); schreib("done"); return 0; } catch (Exception e) { schreib("failed: " + e); return 1; }
    }
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); int i = Array.FindIndex(a, x => x.Equals("/fotos", StringComparison.OrdinalIgnoreCase)); if (i >= 0) { new Fenster(weg).Fotos(a[i + 1]); return 0; }
    Application.Run(new Fenster(weg)); return 0;
  }
}
