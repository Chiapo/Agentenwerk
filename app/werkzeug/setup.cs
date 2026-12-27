// Setup und Deinstallation in einer Datei. Mit /define:DEINSTALLIEREN entsteht das kleine Löschprogramm.
// Alles landet beim angemeldeten Benutzer, deshalb sind keine Administratorrechte nötig.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

static class Werk
{
    public const string Name = "Agentenwerk", Liste = "dateien.txt";
    const string Eintrag = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Agentenwerk";
    const string Start = @"Software\Microsoft\Windows\CurrentVersion\Run", StartFrei = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    public static readonly string Ordner = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Name);
    public static readonly string Exe = Path.Combine(Ordner, Name + ".exe");
    static readonly string Menue = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk");
    static readonly string Tisch = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk");

    static List<Process> Laufende()
    {
        var l = new List<Process>();
        foreach (var p in Process.GetProcessesByName(Name))
        {
            string pfad;
            try { pfad = p.MainModule.FileName; } catch (System.ComponentModel.Win32Exception) { continue; } catch (InvalidOperationException) { continue; }
            if (string.Equals(pfad, Exe, StringComparison.OrdinalIgnoreCase)) l.Add(p);
        }
        return l;
    }

    public static void AppSchliessen()
    {
        foreach (var p in Laufende()) if (p.MainWindowHandle != IntPtr.Zero) p.CloseMainWindow();
        for (int i = 0; i < 50 && Laufende().Count > 0; i++) Thread.Sleep(100);
        if (Laufende().Count > 0) throw new IOException("Agentenwerk läuft noch. Bitte schließe es und versuche es noch einmal.");
    }

    // Gelöscht wird nur, was das Setup selbst angelegt und in der Liste vermerkt hat.
    static void DateienEntfernen(string ordner)
    {
        var liste = Path.Combine(ordner, Liste);
        if (!File.Exists(liste)) return;
        var pfade = File.ReadAllLines(liste).Where(z => z.Length > 0).Select(z => Innen(ordner, z)).ToList();
        foreach (var p in pfade) if (File.Exists(p)) File.Delete(p);
        File.Delete(liste);
        LeereOrdner(ordner, pfade);
    }
    // Ein leerer Ordner, in dem noch ein Terminal steht, lässt sich nicht löschen. Er stört aber auch nicht.
    static void LeereOrdner(string ordner, IEnumerable<string> pfade)
    {
        foreach (var d in pfade.Select(Path.GetDirectoryName).SelectMany(p => Eltern(ordner, p)).Distinct().OrderByDescending(d => d.Length))
            try { if (Directory.Exists(d) && !Directory.EnumerateFileSystemEntries(d).Any()) Directory.Delete(d); }
            catch (IOException) { } catch (UnauthorizedAccessException) { }
    }
    static IEnumerable<string> Eltern(string ordner, string d) { for (; d != null && d.Length >= ordner.Length; d = Path.GetDirectoryName(d)) yield return d; }
    static string Innen(string ordner, string teil)
    {
        var p = Path.GetFullPath(Path.Combine(ordner, teil));
        if (!p.StartsWith(Path.GetFullPath(ordner) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Ungültiger Pfad: " + teil);
        return p;
    }

    static void Verknuepfe(string datei)
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
        dynamic l = shell.CreateShortcut(datei);
        l.TargetPath = Exe; l.WorkingDirectory = Ordner; l.IconLocation = Exe + ",0"; l.Description = "Zeigt, woran deine Claude-Code-Agents arbeiten"; l.Save();
    }

    public static void Installieren(bool tisch, Action<int> fortschritt)
    {
        long summe = 0, fertig = 0;
        // Erst vollständig daneben entpacken, dann tauschen. Bricht das Entpacken ab, bleibt die alte Version heil.
        var neu = Ordner + ".neu";
        DateienEntfernen(neu);
        try
        {
            List<string> namen;
            using (var zip = new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"), ZipArchiveMode.Read))
            {
                var teile = zip.Entries.Where(x => x.Name.Length > 0).ToList();
                namen = teile.Select(x => x.FullName).ToList();
                if (!File.Exists(Path.Combine(Ordner, Liste)))
                {
                    var fremd = namen.FirstOrDefault(n => File.Exists(Innen(Ordner, n)));
                    if (fremd != null) throw new IOException("In " + Ordner + " liegt schon eine fremde Datei " + fremd + ". Es wurde nichts verändert.");
                }
                foreach (var x in teile) summe += x.Length;
                Directory.CreateDirectory(neu);
                File.WriteAllLines(Path.Combine(neu, Liste), namen);
                foreach (var x in teile)
                {
                    var ziel = Innen(neu, x.FullName);
                    Directory.CreateDirectory(Path.GetDirectoryName(ziel));
                    x.ExtractToFile(ziel, true);
                    fertig += x.Length; fortschritt((int)(fertig * 100 / summe));
                }
            }
            AppSchliessen(); DateienEntfernen(Ordner);
            Directory.CreateDirectory(Ordner);
            File.Copy(Path.Combine(neu, Liste), Path.Combine(Ordner, Liste), true);
            foreach (var n in namen)
            {
                var ziel = Innen(Ordner, n);
                Directory.CreateDirectory(Path.GetDirectoryName(ziel));
                File.Move(Innen(neu, n), ziel);
            }
        }
        finally { DateienEntfernen(neu); }
        Verknuepfe(Menue);
        if (tisch) Verknuepfe(Tisch);
        using (var k = Registry.CurrentUser.CreateSubKey(Eintrag))
        {
            var weg = Path.Combine(Ordner, "Deinstallieren.exe");
            k.SetValue("DisplayName", Name); k.SetValue("DisplayVersion", FileVersionInfo.GetVersionInfo(Exe).ProductVersion); k.SetValue("DisplayIcon", Exe); k.SetValue("InstallLocation", Ordner);
            k.SetValue("UninstallString", "\"" + weg + "\""); k.SetValue("QuietUninstallString", "\"" + weg + "\" /still");
            k.SetValue("EstimatedSize", (int)(summe / 1024), RegistryValueKind.DWord); k.SetValue("NoModify", 1, RegistryValueKind.DWord); k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
    }

    public static void Deinstallieren()
    {
        AppSchliessen(); DateienEntfernen(Ordner);
        foreach (var l in new[] { Menue, Tisch }) if (File.Exists(l)) File.Delete(l);
        foreach (var s in new[] { Start, StartFrei }) using (var k = Registry.CurrentUser.OpenSubKey(s, true)) if (k != null) k.DeleteValue(Name, false);
        Registry.CurrentUser.DeleteSubKeyTree(Eintrag, false);
    }
}

#if DEINSTALLIEREN
static class Programm
{
    [STAThread]
    static void Main(string[] a)
    {
        bool still = a.Contains("/still");
        // Ein laufendes Programm kann sich nicht selbst löschen, deshalb arbeitet eine Kopie im Temp-Ordner weiter.
        if (!a.Contains("/kopie"))
        {
            if (!still && MessageBox.Show("Agentenwerk von diesem PC entfernen?\n\nDeine Claude-Code-Daten bleiben unberührt.", Werk.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            var kopie = Path.Combine(Path.GetTempPath(), "Agentenwerk-Deinstallieren.exe");
            File.Copy(Assembly.GetExecutingAssembly().Location, kopie, true);
            Process.Start(new ProcessStartInfo(kopie, "/kopie" + (still ? " /still" : "")) { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
            return;
        }
        Thread.Sleep(800);
        try { Werk.Deinstallieren(); if (!still) MessageBox.Show("Agentenwerk wurde entfernt.", Werk.Name); }
        catch (Exception e) { Environment.ExitCode = 1; if (still) Console.Error.WriteLine(e.Message); else MessageBox.Show(e.Message, Werk.Name, MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }
}
#else
class Fenster : Form
{
    readonly Label text = new Label(); readonly CheckBox tisch = new CheckBox(); readonly Button los = new Button(); readonly ProgressBar balken = new ProgressBar();
    readonly Bitmap bild; bool fertig, laeuft;
    static readonly Color Nacht = Color.FromArgb(28, 20, 44), Creme = Color.FromArgb(243, 227, 192), Gold = Color.FromArgb(255, 177, 74);

    public Fenster()
    {
        AutoScaleDimensions = new SizeF(96, 96); AutoScaleMode = AutoScaleMode.Dpi;
        Text = "Agentenwerk Setup"; ClientSize = new Size(500, 236); FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
        BackColor = Nacht; ForeColor = Creme; Font = new Font("Segoe UI", 10f); Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        bild = new Icon(Icon, 16, 16).ToBitmap();
        var titel = new Label { Text = Werk.Name, Font = new Font("Segoe UI", 20f, FontStyle.Bold), ForeColor = Gold, AutoSize = true, Location = new Point(150, 24) };
        text.SetBounds(154, 70, 326, 62); text.Text = "Zeigt deine Claude-Code-Agents als Retro-Fabrik.\nBraucht rund 330 MB, keine Administratorrechte.";
        tisch.SetBounds(156, 134, 320, 26); tisch.Text = "Verknüpfung auf dem Desktop"; tisch.Checked = true;
        balken.SetBounds(156, 138, 320, 16); balken.Visible = false;
        los.SetBounds(336, 182, 140, 34); los.Text = "Installieren"; los.FlatStyle = FlatStyle.Flat; los.BackColor = Gold; los.ForeColor = Nacht; los.FlatAppearance.BorderSize = 0; los.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
        los.Click += Klick; AcceptButton = los;
        Controls.AddRange(new Control[] { titel, text, tisch, balken, los });
        FormClosing += (s, e) => { if (laeuft) e.Cancel = true; };
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        float f = ClientSize.Width / 500f;
        e.Graphics.InterpolationMode = InterpolationMode.NearestNeighbor; e.Graphics.PixelOffsetMode = PixelOffsetMode.Half;
        e.Graphics.DrawImage(bild, 24 * f, 30 * f, 104 * f, 104 * f);
    }

    async void Klick(object s, EventArgs e)
    {
        if (fertig) { Process.Start(new ProcessStartInfo(Werk.Exe) { WorkingDirectory = Werk.Ordner }); Close(); return; }
        laeuft = true; los.Enabled = false; tisch.Visible = false; balken.Visible = true; text.Text = "Wird installiert ...";
        var melder = new Progress<int>(p => balken.Value = p); bool aufTisch = tisch.Checked;
        try { await Task.Run(() => Werk.Installieren(aufTisch, ((IProgress<int>)melder).Report)); fertig = true; text.Text = "Fertig. Du findest Agentenwerk im Startmenü."; los.Text = "Starten"; }
        catch (Exception x) { text.Text = "Das hat nicht geklappt:\n" + x.Message; los.Text = "Nochmal"; tisch.Visible = true; }
        balken.Visible = false; laeuft = false; los.Enabled = true;
    }
}

static class Programm
{
    [STAThread]
    static int Main(string[] a)
    {
        if (a.Contains("/still"))
        {
            try { Werk.Installieren(a.Contains("/desktop"), p => { }); return 0; }
            catch (Exception e) { File.WriteAllText(Path.Combine(Path.GetTempPath(), "Agentenwerk-Setup-Fehler.txt"), e.ToString()); return 1; }
        }
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Fenster()); return 0;
    }
}
#endif
