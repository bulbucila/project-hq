<# :
@echo off
rem Proiecte HH: deschide folderele de pe NAS in Explorer, dintr-un clic in aplicatie.
rem Se ruleaza o data pe fiecare calculator, din contul obisnuit (nu ca administrator).
setlocal
set "HHPS=%TEMP%\hh-foldere-instalare.ps1"
copy /y "%~f0" "%HHPS%" >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%HHPS%" %*
set "HHREZ=%ERRORLEVEL%"
del "%HHPS%" >nul 2>&1
if not "%HHREZ%"=="0" (
  echo.
  echo Instalarea nu a reusit. Fa o poza la mesajul de mai sus.
  if "%~1"=="" pause
)
exit /b %HHREZ%
#>
# Fisierul are doar caractere ASCII: diacriticele din mesaje sunt scrise \uXXXX in codul C#.
param([switch]$FaraMesaj)
$ErrorActionPreference = 'Stop'
$sursa = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

/* hh-folder:<calea, codata ca intr-o adresa web>
   Calea poate avea litera de pe alt calculator: litera se ignora, iar restul se cauta pe toate unitatile de retea de aici.
   Se deschid doar foldere gasite pe unitatile de retea ale calculatorului; un fisier doar se arata in folderul lui, nu se porneste.
   Un \\server din link nu se acceseaza niciodata direct, deci un link strain nu poate trimite calculatorul la alt server. */
public class HhRadacina { public string Cale; public string Unc; public HhRadacina(string c, string u) { Cale = c; Unc = u; } }
public class HhGasit { public string Cale; public int Taiate = int.MaxValue; public int Ordine; }

public static class HhFolder {
  const string Titlu = "Proiecte HH";

  [DllImport("mpr.dll", CharSet = CharSet.Unicode)]
  static extern int WNetGetConnection(string local, StringBuilder remote, ref int lungime);

  public static string CaleDinLink(string link) {
    int i = link.IndexOf(':');
    string c = Uri.UnescapeDataString(i < 0 ? link : link.Substring(i + 1));
    return c.Trim().Trim('"').Replace('/', '\\');
  }

  /* bucatile caii, fara litera; null = cale nepermisa */
  public static string[] Bucati(string cale) {
    if (cale.Length > 1000) return null;
    if (cale.Length > 1 && cale[1] == ':') cale = cale.Substring(2);
    string[] b = cale.Split(new char[] { '\\' }, StringSplitOptions.RemoveEmptyEntries);
    foreach (string x in b) if (x.Trim(' ', '.') == "" || x.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) return null;
    return b;
  }

  static bool Exista(string c) { return Directory.Exists(c) || File.Exists(c); }

  /* Intai calea intreaga, apoi fara primele foldere: pe alt calculator unitatea poate incepe mai jos (Z: = \\NAS\Proiecte\2026). */
  public static HhGasit CautaIn(HhRadacina r, string cale, string[] b) {
    HhGasit g = new HhGasit();
    string unc = r.Unc == null ? null : r.Unc.TrimEnd('\\');
    if (unc != null && (cale.TrimEnd('\\') + "\\").StartsWith(unc + "\\", StringComparison.OrdinalIgnoreCase)) {
      string c = Path.Combine(r.Cale, cale.Substring(Math.Min(unc.Length, cale.Length)).Trim('\\'));
      if (Exista(c)) { g.Cale = c; g.Taiate = -1; return g; }
    }
    if (b.Length == 0) { if (Directory.Exists(r.Cale)) { g.Cale = r.Cale; g.Taiate = 0; } return g; }
    if (!Directory.Exists(r.Cale)) return g;
    for (int k = 0; k < b.Length; k++) {
      string c = Path.Combine(r.Cale, String.Join("\\", b, k, b.Length - k));
      if (Exista(c)) { g.Cale = c; g.Taiate = k; return g; }
    }
    return g;
  }

  /* Toate unitatile se incearca deodata, ca una deconectata (NAS-ul de la birou, de acasa) sa nu le tina pe loc pe celelalte. */
  public static string Cauta(string cale, List<HhRadacina> rad, int msMax) {
    string[] b = Bucati(cale); if (b == null) return null;
    object lacat = new object(); HhGasit bun = new HhGasit(); int gata = 0;
    for (int i = 0; i < rad.Count; i++) {
      HhRadacina r = rad[i]; int ord = i;
      Thread t = new Thread(delegate() {
        HhGasit g = new HhGasit(); try { g = CautaIn(r, cale, b); } catch (Exception) { }
        g.Ordine = ord;
        lock (lacat) { gata++; if (g.Cale != null && (g.Taiate < bun.Taiate || g.Taiate == bun.Taiate && g.Ordine < bun.Ordine)) bun = g; Monitor.PulseAll(lacat); }
      });
      t.IsBackground = true; t.Start();
    }
    Stopwatch s = Stopwatch.StartNew();
    lock (lacat) {
      while (gata < rad.Count) {
        long max = bun.Cale == null ? msMax : Math.Min(msMax, 1500);       /* am gasit ceva: celelalte mai au putin timp sa dea ceva mai bun */
        long ramas = max - s.ElapsedMilliseconds; if (ramas <= 0) break;
        Monitor.Wait(lacat, (int)ramas);
      }
      return bun.Cale;
    }
  }

  static string Unc(string litera) {
    int n = 1024; StringBuilder sb = new StringBuilder(n);
    int e = WNetGetConnection(litera, sb, ref n);
    return (e == 0 || e == 1201) && sb.Length > 0 ? sb.ToString() : null;
  }

  public static List<HhRadacina> Unitati() {
    SortedDictionary<string, string> u = new SortedDictionary<string, string>();
    foreach (DriveInfo d in DriveInfo.GetDrives()) if (d.DriveType == DriveType.Network) { string l = d.Name.Substring(0, 2).ToUpperInvariant(); u[l] = Unc(l); }
    using (RegistryKey k = Registry.CurrentUser.OpenSubKey("Network"))      /* si cele aratate cu X rosu in Explorer */
      if (k != null) foreach (string l in k.GetSubKeyNames()) using (RegistryKey x = k.OpenSubKey(l)) {
        string lit = l.ToUpperInvariant() + ":";
        if (l.Length == 1 && (!u.ContainsKey(lit) || u[lit] == null)) u[lit] = x.GetValue("RemotePath") as string;
      }
    List<HhRadacina> r = new List<HhRadacina>();
    foreach (KeyValuePair<string, string> x in u) r.Add(new HhRadacina(x.Key + "\\", x.Value));
    foreach (KeyValuePair<string, string> x in u) if (x.Value != null) r.Add(new HhRadacina(x.Value.TrimEnd('\\') + "\\", x.Value));   /* litera deconectata: adresa ei din retea o reconecteaza */
    return r;
  }

  static void Spune(string t, MessageBoxIcon i) { MessageBox.Show(t, Titlu, MessageBoxButtons.OK, i, MessageBoxDefaultButton.Button1, MessageBoxOptions.DefaultDesktopOnly); }

  [STAThread]
  public static void Main(string[] a) {
    if (a.Length == 0) return;
    if (a[0] == "/instalat") {
      Spune("Gata. De acum, un clic pe un folder din \u201EDocumente \u0219i linkuri\u201D \u00EEl deschide \u00EEn Explorer.\n\nLa primul clic, browserul \u00EEntreab\u0103 dac\u0103 deschide \u201EFoldere HH\u201D: bifeaz\u0103 s\u0103 permit\u0103 mereu, apoi apas\u0103 pe Deschide.", MessageBoxIcon.Information);
      return;
    }
    string cale = CaleDinLink(a[0]);
    List<HhRadacina> rad = Unitati();
    if (rad.Count == 0) { Spune("Calculatorul acesta nu are nicio unitate de re\u021Bea (network drive).\n\nConecteaz\u0103 NAS-ul \u00EEn Explorer, apoi \u00EEncearc\u0103 din nou.", MessageBoxIcon.Warning); return; }
    string g = Cauta(cale, rad, 15000);
    if (g == null) {
      List<string> l = new List<string>(); foreach (HhRadacina r in rad) if (r.Cale.Length == 3) l.Add(r.Cale);
      Spune("Nu g\u0103sesc folderul:\n" + cale + "\n\nAm c\u0103utat pe: " + String.Join(", ", l.ToArray()) + "\n\nVerific\u0103 dac\u0103 NAS-ul e conectat (de acas\u0103, \u0219i VPN-ul) \u0219i dac\u0103 folderul nu a fost mutat sau redenumit.", MessageBoxIcon.Warning);
      return;
    }
    string exp = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
    Process.Start(exp, Directory.Exists(g) ? "\"" + g + "\"" : "/select,\"" + g + "\"");
  }
}
'@
$dir = Join-Path $env:LOCALAPPDATA 'FoldereHH'
$exe = Join-Path $dir 'FoldereHH.exe'
New-Item -ItemType Directory -Force $dir | Out-Null
if (Test-Path $exe) { Remove-Item -Force $exe }
Add-Type -TypeDefinition $sursa -ReferencedAssemblies System.Windows.Forms -OutputAssembly $exe -OutputType WindowsApplication
if (-not (Test-Path $exe)) { throw 'FoldereHH.exe nu a fost creat.' }

$p = 'HKCU:\Software\Classes\hh-folder'
New-Item -Force "$p\shell\open\command" | Out-Null
Set-Item $p 'URL:Foldere HH'
New-ItemProperty -Force $p -Name 'URL Protocol' -Value '' | Out-Null
Set-Item "$p\shell\open\command" ('"{0}" "%1"' -f $exe)
New-Item -Force "$p\Application" | Out-Null
New-ItemProperty -Force "$p\Application" -Name ApplicationName -Value 'Foldere HH' | Out-Null

# apare in Setari > Aplicatii, de unde se poate dezinstala
$d = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\FoldereHH'
New-Item -Force $d | Out-Null
New-ItemProperty -Force $d -Name DisplayName -Value 'Foldere HH (Proiecte HH)' | Out-Null
New-ItemProperty -Force $d -Name DisplayVersion -Value '1.0' | Out-Null
New-ItemProperty -Force $d -Name Publisher -Value 'HH Architects' | Out-Null
New-ItemProperty -Force $d -Name NoModify -Value 1 -PropertyType DWord | Out-Null
New-ItemProperty -Force $d -Name NoRepair -Value 1 -PropertyType DWord | Out-Null
New-ItemProperty -Force $d -Name UninstallString -Value ('cmd.exe /c reg delete HKCU\Software\Classes\hh-folder /f & reg delete HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\FoldereHH /f & rd /s /q "{0}"' -f $dir) | Out-Null

Write-Host 'Instalat.'
if (-not $FaraMesaj) { Start-Process $exe '/instalat' }
exit 0
