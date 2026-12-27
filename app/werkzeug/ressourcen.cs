// Setzt Symbol und Versionsangaben in Agentenwerk.exe, damit Explorer und Task-Manager nicht "Electron" anzeigen.
// Aufruf: ressourcen.exe <exe> <ico> <version>
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

static class Ressourcen
{
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr BeginUpdateResource(string datei, bool alleLoeschen);
    [DllImport("kernel32", SetLastError = true)] static extern bool UpdateResource(IntPtr h, IntPtr typ, IntPtr name, ushort sprache, byte[] daten, int laenge);
    [DllImport("kernel32", SetLastError = true)] static extern bool EndUpdateResource(IntPtr h, bool verwerfen);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string datei, IntPtr null0, uint flags);
    [DllImport("kernel32", SetLastError = true)] static extern bool FreeLibrary(IntPtr h);
    delegate bool SprachenFn(IntPtr h, IntPtr typ, IntPtr name, ushort sprache, IntPtr p);
    delegate bool NamenFn(IntPtr h, IntPtr typ, IntPtr name, IntPtr p);
    [DllImport("kernel32", SetLastError = true)] static extern bool EnumResourceNames(IntPtr h, IntPtr typ, NamenFn fn, IntPtr p);
    [DllImport("kernel32", SetLastError = true)] static extern bool EnumResourceLanguages(IntPtr h, IntPtr typ, IntPtr name, SprachenFn fn, IntPtr p);

    const int ICON = 3, GRUPPE = 14, VERSION = 16;

    static void Setze(IntPtr h, int typ, int name, ushort sprache, byte[] daten)
    {
        if (!UpdateResource(h, (IntPtr)typ, (IntPtr)name, sprache, daten, daten == null ? 0 : daten.Length)) throw new Win32Exception();
    }

    static byte[] Block(string schluessel, byte[] wert, int wertLaenge, ushort art, params byte[][] kinder)
    {
        var m = new MemoryStream(); var w = new BinaryWriter(m);
        w.Write((ushort)0); w.Write((ushort)wertLaenge); w.Write(art);
        w.Write(Encoding.Unicode.GetBytes(schluessel + "\0")); Auffuellen(w);
        if (wert != null) w.Write(wert);
        foreach (var k in kinder) { Auffuellen(w); w.Write(k); }
        var b = m.ToArray(); BitConverter.GetBytes((ushort)b.Length).CopyTo(b, 0); return b;
    }
    static void Auffuellen(BinaryWriter w) { while (w.BaseStream.Position % 4 != 0) w.Write((byte)0); }
    static byte[] Text(string name, string wert) { return Block(name, Encoding.Unicode.GetBytes(wert + "\0"), wert.Length + 1, 1); }

    static byte[] Versionsblock(string version)
    {
        var t = Array.ConvertAll((version + ".0").Split('.'), uint.Parse);
        var m = new MemoryStream(); var w = new BinaryWriter(m);
        foreach (var x in new uint[] { 0xFEEF04BD, 0x10000, t[0] << 16 | t[1], t[2] << 16 | t[3], t[0] << 16 | t[1], t[2] << 16 | t[3], 0x3F, 0, 0x40004, 1, 0, 0, 0 }) w.Write(x);
        var fest = m.ToArray();
        return Block("VS_VERSION_INFO", fest, fest.Length, 0,
            Block("StringFileInfo", null, 0, 1, Block("040704b0", null, 0, 1,
                Text("FileDescription", "Agentenwerk"), Text("ProductName", "Agentenwerk"), Text("FileVersion", version), Text("ProductVersion", version),
                Text("InternalName", "Agentenwerk"), Text("OriginalFilename", "Agentenwerk.exe"), Text("LegalCopyright", "MIT License. Contains Electron (MIT) and Chromium, see LICENSE files."))),
            Block("VarFileInfo", null, 0, 1, Block("Translation", new byte[] { 0x07, 0x04, 0xb0, 0x04 }, 4, 0)));
    }

    static int Main(string[] a)
    {
        var alt = new List<Tuple<int, IntPtr, ushort>>();
        var lib = LoadLibraryEx(a[0], IntPtr.Zero, 2);
        if (lib == IntPtr.Zero) throw new Win32Exception();
        foreach (var typ in new[] { ICON, GRUPPE, VERSION })
            EnumResourceNames(lib, (IntPtr)typ, (h, t, n, p) =>
            {
                if ((long)n >> 16 != 0) throw new InvalidDataException("Ressource mit Textnamen wird nicht unterstützt");
                EnumResourceLanguages(h, t, n, (h2, t2, n2, sprache, p2) => { alt.Add(Tuple.Create(typ, n2, sprache)); return true; }, IntPtr.Zero); return true;
            }, IntPtr.Zero);
        FreeLibrary(lib);

        var ico = File.ReadAllBytes(a[1]); int anzahl = BitConverter.ToUInt16(ico, 4);
        var u = BeginUpdateResource(a[0], false);
        if (u == IntPtr.Zero) throw new Win32Exception();
        foreach (var r in alt) Setze(u, r.Item1, (int)r.Item2, r.Item3, null);
        var g = new MemoryStream(); g.Write(ico, 0, 6);
        for (int i = 0; i < anzahl; i++)
        {
            int e = 6 + i * 16, laenge = BitConverter.ToInt32(ico, e + 8), pos = BitConverter.ToInt32(ico, e + 12);
            var bild = new byte[laenge]; Array.Copy(ico, pos, bild, 0, laenge);
            Setze(u, ICON, i + 1, 1033, bild);
            g.Write(ico, e, 12); g.Write(BitConverter.GetBytes((ushort)(i + 1)), 0, 2);
        }
        Setze(u, GRUPPE, 1, 1033, g.ToArray());
        Setze(u, VERSION, 1, 1031, Versionsblock(a[2]));
        if (!EndUpdateResource(u, false)) throw new Win32Exception();
        return 0;
    }
}
