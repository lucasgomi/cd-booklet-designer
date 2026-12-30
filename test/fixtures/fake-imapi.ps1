# Grabadora de mentira para probar imapi-burn.ps1 sin hardware. Cumple las reglas de IMAPI2
# sobre qué se puede pedir antes y después de PrepareMedia: saltárselas da el mismo código de
# error que en Windows. Lo que «graba» queda en $Out para compararlo con las pistas.
#   -Rules: fallos a provocar, separados por comas: nospeed, nostream, busy, late (los sectores, tras preparar)
param([string]$Script, [string]$Action = 'burn', [string]$JobFile, [string]$Out, [string]$Rules = '')

Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
public static class FakeDisc
{
    public static string Out; public static string Rules = ""; public static int Tries;
    public static bool Rule(string r) { return ("," + Rules + ",").Contains("," + r + ","); }
    public static void Fail(uint hr) { throw new COMException("IMAPI", unchecked((int)hr)); }
    public static void Note(string s) { File.AppendAllText(Out + ".log", s + "\n"); }
    public static long Copy(object source)
    {
        IStream s = (IStream)source; byte[] b = new byte[2352 * 8]; IntPtr n = Marshal.AllocCoTaskMem(8); long all = 0;
        using (FileStream f = new FileStream(Out, FileMode.Append))
            for (;;) { s.Read(b, b.Length, n); int k = Marshal.ReadInt32(n); if (k <= 0) break; f.Write(b, 0, k); all += k; }
        return all;
    }
}
public class FakeMaster { public bool IsSupportedEnvironment { get { return true; } } public int Count { get { return 1; } } public string Item(int i) { return "fake"; } }
public class FakeRecorder
{
    public string VendorId = "MARCA"; public string ProductId = "Grabadora"; public string ProductRevision = "1";
    public string[] VolumePathNames = new string[] { "" }; public int[] SupportedProfiles = new int[] { 9, 10 };
    public void InitializeDiscRecorder(string id) { }
    public void EjectMedia() { FakeDisc.Note("eject"); }
}
public class FakeData
{
    public object Recorder; public int CurrentPhysicalMediaType { get { if (FakeDisc.Rule("reading")) FakeDisc.Fail(0xC0AA0205); return 2; } }
    public int CurrentMediaStatus = 2; public int FreeSectorsOnMedia = 359849; public int[] SupportedWriteSpeeds = new int[] { 750, 1800 };
}
public class FakeTao
{
    bool ready; int tracks; public object Recorder; public string ClientName;
    public bool IsRecorderSupported(object r) { return true; }
    public bool IsCurrentMediaSupported(object r) { return true; }
    void Need() { if (!ready) FakeDisc.Fail(0xC0AA0502); }
    public bool DoNotFinalizeMedia { get { return false; } set { if (ready) FakeDisc.Fail(0xC0AA0503); } }
    public void SetWriteSpeed(int s, bool cav) { Need(); if (FakeDisc.Rule("nospeed")) FakeDisc.Fail(0xC0AA020F); FakeDisc.Note("speed " + s); }
    public void PrepareMedia()
    {
        if (Recorder == null) FakeDisc.Fail(0xC0AA050A);
        if (ClientName == null) FakeDisc.Fail(0xC0AA050F);
        if (FakeDisc.Rule("busy") && FakeDisc.Tries++ < 1) FakeDisc.Fail(0xC0AA0207);
        if (FakeDisc.Rule("used")) FakeDisc.Fail(0xC0AA0506);
        if (FakeDisc.Rule("odd")) FakeDisc.Fail(0xC0AA02FF);
        ready = true; FakeDisc.Note("prepare");
    }
    public int NumberOfExistingTracks { get { Need(); return tracks; } }
    public int FreeSectorsOnMedia { get { Need(); return 359849; } }
    public void AddAudioTrack(object s)
    {
        Need(); if (FakeDisc.Rule("nostream")) FakeDisc.Fail(0xC0AA050D);
        FakeDisc.Note("track " + FakeDisc.Copy(s)); tracks++;
    }
    public void ReleaseMedia() { Need(); ready = false; FakeDisc.Note("release"); }
}
public class FakeRaw
{
    bool ready; int type; public object Recorder; public string ClientName;
    public bool IsRecorderSupported(object r) { return true; }
    public bool IsCurrentMediaSupported(object r) { return true; }
    public int[] SupportedSectorTypes { get { if (Recorder == null) FakeDisc.Fail(0x80004003); return new int[] { 2, 3 }; } }
    void Need() { if (!ready) FakeDisc.Fail(0xC0AA0602); }
    public int RequestedSectorType { get { return type; } set { Need(); type = value; FakeDisc.Note("sectors " + value); } }
    public void SetWriteSpeed(int s, bool cav) { Need(); FakeDisc.Note("speed " + s); }
    public void PrepareMedia() { if (Recorder == null) FakeDisc.Fail(0xC0AA060A); if (ClientName == null) FakeDisc.Fail(0xC0AA0604); ready = true; FakeDisc.Note("prepare"); }
    public int LastPossibleStartOfLeadout { get { Need(); return 359849; } }
    public void WriteMedia(object s) { Need(); if (type == 0) FakeDisc.Fail(0xC0AA060E); FakeDisc.Note("image " + FakeDisc.Copy(s)); }
    public void ReleaseMedia() { Need(); ready = false; FakeDisc.Note("release"); }
}
'@
[FakeDisc]::Out = $Out
[FakeDisc]::Rules = $Rules

# Lo de IMAPI2, de mentira; la imagen del disco (sólo en Windows) y lo demás, de verdad.
function New-Object {
  param([Parameter(Position = 0)][string]$TypeName, [Alias('Args')][Parameter(Position = 1)][object[]]$ArgumentList, [string]$ComObject)
  switch ($ComObject) {
    'IMAPI2.MsftDiscMaster2' { return [FakeMaster]::new() }
    'IMAPI2.MsftDiscRecorder2' { return [FakeRecorder]::new() }
    'IMAPI2.MsftDiscFormat2Data' { return [FakeData]::new() }
    'IMAPI2.MsftDiscFormat2TrackAtOnce' { return [FakeTao]::new() }
    'IMAPI2.MsftDiscFormat2RawCD' { return [FakeRaw]::new() }
  }
  if ($ComObject) { return Microsoft.PowerShell.Utility\New-Object -ComObject $ComObject }
  if ($null -ne $ArgumentList) { return Microsoft.PowerShell.Utility\New-Object -TypeName $TypeName -ArgumentList $ArgumentList }
  return Microsoft.PowerShell.Utility\New-Object -TypeName $TypeName
}

if ($Action -eq 'drives') { & $Script -Action drives } else { & $Script -Action burn -JobFile $JobFile }
exit $LASTEXITCODE
