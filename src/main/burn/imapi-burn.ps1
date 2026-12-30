# Disc Studio: grabación de CDs de audio con IMAPI2 (viene con Windows).
#
# Lo lanza src/main/burn.js con:
#   powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File imapi-burn.ps1 -Action drives
#   powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File imapi-burn.ps1 -Action burn -JobFile <ruta.json>
#
# Habla por stdout con una línea JSON por mensaje (sólo ASCII; lo demás va
# como \uXXXX):
#   {"type":"drives","drives":[...]}
#   {"type":"progress","phase":"preparing|writing|closing|ejecting","track":1,"tracks":12,"percent":40.5,"total":12.3}
#   {"type":"done","tracks":12,"ejected":true,"mode":"dao","verified":"ok|bad|unknown"}
#   {"type":"error","code":"nomedia","message":"...","hresult":"0xC0AA0202"}
#
# El trabajo (JSON en UTF-8) lo escribe el proceso principal:
#   { "version":1, "drive":"<id de IMAPI2>", "tracks":["C:\\...\\01.pcm", ...],
#     "mode":"dao|tao", "verify":true, "speedSectors":0, "eject":true, "cancelFile":"C:\\...\\cancel" }
# Cada pista es PCM crudo de 44,1 kHz, 16 bits, estéreo, little-endian, sin
# cabecera, de un tamaño múltiplo de 2352 bytes. Si aparece cancelFile, se
# para: entre pistas, el CD se cierra con las que ya están; a mitad de una
# pista, el CD-R se queda inservible.
#
# Dos modos: «tao» (Track-At-Once) graba pista a pista y Windows pone siempre 2 s
# entre ellas; «dao» (Disc-At-Once) monta una imagen del disco y la graba del tirón,
# sin pausas. Con -Action check se prueba el montaje de la imagen sin grabadora: lo
# usa .github/workflows/windows-check.yml.
#
# Ojo: Windows PowerShell 5.1 lee los .ps1 sin BOM como ANSI; este archivo se
# guarda en UTF-8 con BOM (lo comprueba test/disc-burn.test.js).

param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('drives', 'burn', 'check')]
  [string]$Action,

  [string]$JobFile = ''
)

Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'

# ------------------------------------------------------------ mensajes

function ConvertTo-AsciiJson([object]$Value) {
  $json = ConvertTo-Json -InputObject $Value -Compress -Depth 6
  return [regex]::Replace($json, '[^\x00-\x7F]', { param($m) '\u{0:x4}' -f [int][char]$m.Value })
}

function Send-Message([hashtable]$Message) {
  [Console]::Out.WriteLine((ConvertTo-AsciiJson $Message))
  [Console]::Out.Flush()
}

# HRESULT de un error de COM (PowerShell lo envuelve en otras excepciones).
function Get-HResult($ErrorRecord) {
  $e = $ErrorRecord.Exception
  while ($null -ne $e) {
    if ($e -is [System.Runtime.InteropServices.COMException]) { return [int]$e.ErrorCode }
    if ($null -eq $e.InnerException) { break }
    $e = $e.InnerException
  }
  return [int]$ErrorRecord.Exception.HResult
}

function Format-HResult([int]$Hr) { return ('0x{0:X8}' -f $Hr) }

function Exit-WithError([string]$Code, [string]$Message = '', $ErrorRecord = $null, [hashtable]$Extra = @{}) {
  $msg = @{ type = 'error'; code = $Code; message = $Message }
  if ($null -ne $ErrorRecord) {
    $msg.hresult = Format-HResult (Get-HResult $ErrorRecord)
    if (-not $Message) { $msg.message = $ErrorRecord.Exception.Message }
  }
  foreach ($k in $Extra.Keys) { $msg[$k] = $Extra[$k] }
  Send-Message $msg
  exit 2
}

# Códigos de IMAPI2 que interesan (imapi2error.h).
$HR_NO_MEDIA = [int]0xC0AA0202
$HR_MEDIA_INCOMPATIBLE = [int]0xC0AA0203
$HR_UPSIDE_DOWN = [int]0xC0AA0204
$HR_BECOMING_READY = [int]0xC0AA0205
$HR_MEDIA_BUSY = [int]0xC0AA0207
$HR_WRITE_PROTECTED = [int]0xC0AA0209
$HR_LOCKED = [int]0xC0AA0210
$HR_TAO_NOT_BLANK = [int]0xC0AA0506
$HR_TAO_NOT_SUPPORTED = [int]0xC0AA0507
$HR_TAO_STREAM = [int]0xC0AA050D
$HR_RAW_NOT_BLANK = [int]0xC0AA0606
$HR_RAW_NOT_SUPPORTED = [int]0xC0AA0607
$HR_NOT_IMPLEMENTED = [int]0x80004001
$HR_TYPE_MISMATCH = [int]0x80020005
$HR_NO_INTERFACE = [int]0x80004002

# IMAPI_MEDIA_PHYSICAL_TYPE y IMAPI_PROFILE_TYPE.
$MEDIA_CDROM = 1
$MEDIA_CDR = 2
$MEDIA_CDRW = 3
$PROFILE_CDR = 9
$PROFILE_CDRW = 10

# IMAPI_FORMAT2_DATA_MEDIA_STATE.
$STATE_BLANK = 0x2
$STATE_APPENDABLE = 0x4

# --------------------------------------------------- lector de pistas

# IStream sobre el archivo .pcm que cuenta lo leído (para el porcentaje) y
# mira si hay que cancelar. C# 5: es lo que compila Windows PowerShell 5.1.
$helperSource = @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using STATSTG = System.Runtime.InteropServices.ComTypes.STATSTG; // hay otro STATSTG, antiguo, en InteropServices

namespace DiscStudio
{
    [ComVisible(true)]
    public class PcmStream : IStream
    {
        private readonly FileStream file;
        private readonly long length;
        private readonly int track;
        private readonly int tracks;
        private readonly long before;
        private readonly long all;
        private readonly string cancelFile;
        private readonly object gate = new object();
        private long done;
        private int lastTenth = -1;
        private DateTime lastCheck = DateTime.MinValue;
        public bool Cancelled;

        public PcmStream(string path, int track, int tracks, long before, long all, string cancelFile)
        {
            this.file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20);
            this.length = this.file.Length;
            this.track = track;
            this.tracks = tracks;
            this.before = before;
            this.all = all;
            this.cancelFile = cancelFile;
        }

        public long Length { get { return length; } }
        public bool Started { get { return done > 0; } }

        private bool CheckCancel()
        {
            if (Cancelled) return true;
            DateTime now = DateTime.UtcNow;
            if ((now - lastCheck).TotalMilliseconds < 400) return false;
            lastCheck = now;
            if (!String.IsNullOrEmpty(cancelFile) && File.Exists(cancelFile)) Cancelled = true;
            return Cancelled;
        }

        private void Report()
        {
            double percent = length > 0 ? (100.0 * done / length) : 100.0;
            int tenth = (int)(percent * 2);
            if (tenth == lastTenth) return;
            lastTenth = tenth;
            double total = all > 0 ? (100.0 * (before + done) / all) : percent;
            Console.Out.WriteLine(String.Format(System.Globalization.CultureInfo.InvariantCulture,
                "{{\"type\":\"progress\",\"phase\":\"writing\",\"track\":{0},\"tracks\":{1},\"percent\":{2:0.0},\"total\":{3:0.0}}}",
                track, tracks, percent, total));
            Console.Out.Flush();
        }

        public void Read(byte[] pv, int cb, IntPtr pcbRead)
        {
            lock (gate)
            {
                if (CheckCancel()) throw new COMException("Cancelado", unchecked((int)0x80004004));
                int n = file.Read(pv, 0, cb);
                done += n;
                if (pcbRead != IntPtr.Zero) Marshal.WriteInt32(pcbRead, n);
                Report();
            }
        }

        public void Write(byte[] pv, int cb, IntPtr pcbWritten)
        {
            throw new COMException("Solo lectura", unchecked((int)0x80030005));
        }

        public void Seek(long dlibMove, int dwOrigin, IntPtr plibNewPosition)
        {
            lock (gate)
            {
                long p = file.Seek(dlibMove, (SeekOrigin)dwOrigin);
                if (plibNewPosition != IntPtr.Zero) Marshal.WriteInt64(plibNewPosition, p);
            }
        }

        public void SetSize(long libNewSize) { throw new COMException("Solo lectura", unchecked((int)0x80030005)); }
        public void CopyTo(IStream pstm, long cb, IntPtr pcbRead, IntPtr pcbWritten) { throw new NotImplementedException(); }
        public void Commit(int grfCommitFlags) { }
        public void Revert() { }
        public void LockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("No admitido", unchecked((int)0x80030001)); }
        public void UnlockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("No admitido", unchecked((int)0x80030001)); }

        public void Stat(out STATSTG pstatstg, int grfStatFlag)
        {
            pstatstg = new STATSTG();
            pstatstg.type = 2; // STGTY_STREAM
            pstatstg.cbSize = length;
            pstatstg.grfMode = 0; // STGM_READ
        }

        public void Clone(out IStream ppstm) { ppstm = null; throw new NotImplementedException(); }

        public void Close() { file.Dispose(); }
    }

    // La imagen del disco mientras se graba: cuenta lo leído y mira si hay que cancelar.
    [ComVisible(true)]
    public class ImageStream : IStream
    {
        private readonly IStream inner;
        private readonly long length;
        private readonly long[] ends; // byte de la imagen donde acaba cada pista
        private readonly string cancelFile;
        private readonly IntPtr count = Marshal.AllocCoTaskMem(8);
        private readonly object gate = new object();
        private long done;
        private int lastTenth = -1;
        private DateTime lastCheck = DateTime.MinValue;
        public bool Cancelled;
        public bool Started { get { return done > 0; } }

        public ImageStream(object source, long[] ends, string cancelFile)
        {
            this.inner = (IStream)source;
            STATSTG st;
            this.inner.Stat(out st, 1);
            this.length = st.cbSize;
            this.ends = ends;
            this.cancelFile = cancelFile;
        }

        public long Length { get { return length; } }

        public void Read(byte[] pv, int cb, IntPtr pcbRead)
        {
            lock (gate)
            {
                DateTime now = DateTime.UtcNow;
                if ((now - lastCheck).TotalMilliseconds >= 400)
                {
                    lastCheck = now;
                    if (!String.IsNullOrEmpty(cancelFile) && File.Exists(cancelFile)) Cancelled = true;
                }
                if (Cancelled) throw new COMException("Cancelado", unchecked((int)0x80004004));
                inner.Read(pv, cb, count);
                int n = Marshal.ReadInt32(count);
                done += n;
                if (pcbRead != IntPtr.Zero) Marshal.WriteInt32(pcbRead, n);
                double total = length > 0 ? (100.0 * done / length) : 100.0;
                int tenth = (int)(total * 5);
                if (tenth == lastTenth) return;
                lastTenth = tenth;
                int t = 0;
                while (t < ends.Length - 1 && done > ends[t]) t++;
                long from = t > 0 ? ends[t - 1] : 0;
                double percent = Math.Max(0, Math.Min(100, 100.0 * (done - from) / Math.Max(1, ends[t] - from)));
                Console.Out.WriteLine(String.Format(System.Globalization.CultureInfo.InvariantCulture,
                    "{{\"type\":\"progress\",\"phase\":\"writing\",\"track\":{0},\"tracks\":{1},\"percent\":{2:0.0},\"total\":{3:0.0}}}",
                    t + 1, ends.Length, percent, total));
                Console.Out.Flush();
            }
        }

        public void Seek(long dlibMove, int dwOrigin, IntPtr plibNewPosition) { lock (gate) { inner.Seek(dlibMove, dwOrigin, plibNewPosition); } }
        public void Stat(out STATSTG pstatstg, int grfStatFlag) { inner.Stat(out pstatstg, grfStatFlag); }
        public void Write(byte[] pv, int cb, IntPtr pcbWritten) { throw new COMException("Solo lectura", unchecked((int)0x80030005)); }
        public void SetSize(long libNewSize) { throw new COMException("Solo lectura", unchecked((int)0x80030005)); }
        public void CopyTo(IStream pstm, long cb, IntPtr pcbRead, IntPtr pcbWritten) { throw new NotImplementedException(); }
        public void Commit(int grfCommitFlags) { }
        public void Revert() { }
        public void LockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("No admitido", unchecked((int)0x80030001)); }
        public void UnlockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("No admitido", unchecked((int)0x80030001)); }
        public void Clone(out IStream ppstm) { ppstm = null; throw new NotImplementedException(); }

        // Un sector de la imagen, para la prueba sin grabadora.
        public byte[] Peek(long offset, int size)
        {
            byte[] b = new byte[size];
            inner.Seek(offset, 0, IntPtr.Zero);
            inner.Read(b, size, count);
            return b;
        }
    }

    // Índice (TOC) de un CD: dónde empieza cada pista y dónde acaba el disco.
    public static class Toc
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool DeviceIoControl(Microsoft.Win32.SafeHandles.SafeFileHandle device, uint code, IntPtr input, int inputSize, byte[] output, int outputSize, out int returned, IntPtr overlapped);

        public static int[] Read(string letter)
        {
            using (var h = CreateFile("\\\\.\\" + letter.Substring(0, 1) + ":", 0x80000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero))
            {
                if (h.IsInvalid) return null;
                byte[] b = new byte[804];
                int n;
                if (!DeviceIoControl(h, 0x24000 /* IOCTL_CDROM_READ_TOC */, IntPtr.Zero, 0, b, b.Length, out n, IntPtr.Zero)) return null;
                int tracks = b[3] - b[2] + 1;
                if (tracks < 1 || tracks > 99 || n < 4 + (tracks + 1) * 8) return null;
                int[] starts = new int[tracks + 1];
                for (int i = 0; i <= tracks; i++)
                {
                    int o = 4 + i * 8 + 4;
                    starts[i] = (b[o + 1] * 60 + b[o + 2]) * 75 + b[o + 3];
                }
                return starts;
            }
        }
    }

    public static class ShellStream
    {
        [DllImport("shlwapi.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
        private static extern void SHCreateStreamOnFileEx(string pszFile, uint grfMode, uint dwAttributes,
            [MarshalAs(UnmanagedType.Bool)] bool fCreate, IStream pstmTemplate, out IStream ppstm);

        // Plan B si IMAPI no acepta el IStream de .NET: el de Windows (sin porcentaje).
        public static object Open(string path)
        {
            IStream s;
            SHCreateStreamOnFileEx(path, 0x20 /* STGM_READ | STGM_SHARE_DENY_WRITE */, 0x80, false, null, out s);
            return s;
        }
    }
}
'@

# ------------------------------------------------------------- unidades

function Get-MediaInfo($Recorder) {
  $info = @{ state = 'unknown'; type = $null; dao = $false; freeSectors = $null; freeSeconds = $null; speeds = @(); audio = $false }
  $tao = New-Object -ComObject IMAPI2.MsftDiscFormat2TrackAtOnce
  try { $info.audio = [bool]$tao.IsRecorderSupported($Recorder) } catch { $info.audio = $false }
  $data = New-Object -ComObject IMAPI2.MsftDiscFormat2Data
  try {
    $data.Recorder = $Recorder
    $type = [int]$data.CurrentPhysicalMediaType
    $info.type = $type
    if ($type -ne $MEDIA_CDR -and $type -ne $MEDIA_CDRW) {
      $info.state = 'notCd'
      return $info
    }
    $status = [int]$data.CurrentMediaStatus
    if ($status -band $STATE_BLANK) {
      $supported = $false
      try { $supported = [bool]$tao.IsCurrentMediaSupported($Recorder) } catch { $supported = $false }
      if ($supported) {
        $info.state = 'blank'
        $free = [int]$data.FreeSectorsOnMedia
        $info.freeSectors = $free
        $info.freeSeconds = [int][Math]::Floor($free / 75)
      } else {
        $info.state = 'unsupported'
      }
    } elseif ($type -eq $MEDIA_CDRW) {
      $info.state = 'rewritableUsed'
    } elseif ($status -band $STATE_APPENDABLE) {
      $info.state = 'appendable'
    } else {
      $info.state = 'full'
    }
    try {
      $speeds = @()
      foreach ($s in @($data.SupportedWriteSpeeds)) {
        $x = [int][Math]::Round([double]$s / 75)
        if ($x -gt 0 -and -not ($speeds -contains $x)) { $speeds += $x }
      }
      $info.speeds = @($speeds | Sort-Object)
    } catch { $info.speeds = @() }
    # ¿Del tirón? Lo tienen que admitir la grabadora y el disco metido.
    if ($info.state -eq 'blank') {
      try {
        $raw = New-Object -ComObject IMAPI2.MsftDiscFormat2RawCD
        $info.dao = [bool]($raw.IsRecorderSupported($Recorder) -and $raw.IsCurrentMediaSupported($Recorder))
      } catch { $info.dao = $false }
    }
  } catch {
    $hr = Get-HResult $_
    if ($hr -eq $HR_NO_MEDIA) { $info.state = 'none' }
    elseif ($hr -eq $HR_BECOMING_READY) { $info.state = 'busy' }
    elseif ($hr -eq $HR_UPSIDE_DOWN) { $info.state = 'upsideDown' }
    elseif ($hr -eq $HR_MEDIA_INCOMPATIBLE) { $info.state = 'notCd' }
    else { $info.state = 'unknown'; $info.hresult = Format-HResult $hr }
  }
  return $info
}

function Invoke-Drives {
  try {
    $master = New-Object -ComObject IMAPI2.MsftDiscMaster2
  } catch {
    Exit-WithError 'noimapi' '' $_
  }
  if (-not $master.IsSupportedEnvironment) { Exit-WithError 'nodrives' } # hay IMAPI2, pero ninguna unidad
  $drives = @()
  for ($i = 0; $i -lt $master.Count; $i++) {
    $id = [string]$master.Item($i)
    $d = @{ id = $id; letters = @(); vendor = ''; product = ''; revision = ''; cdr = $false; cdrw = $false; media = $null }
    try {
      $rec = New-Object -ComObject IMAPI2.MsftDiscRecorder2
      $rec.InitializeDiscRecorder($id)
      $d.vendor = ([string]$rec.VendorId).Trim()
      $d.product = ([string]$rec.ProductId).Trim()
      $d.revision = ([string]$rec.ProductRevision).Trim()
      $d.letters = @(@($rec.VolumePathNames) | ForEach-Object { [string]$_ })
      $profiles = @()
      try { $profiles = @(@($rec.SupportedProfiles) | ForEach-Object { [int]$_ }) } catch { $profiles = @() }
      $d.cdr = $profiles -contains $PROFILE_CDR
      $d.cdrw = $profiles -contains $PROFILE_CDRW
      $d.media = Get-MediaInfo $rec
    } catch {
      $d.error = $_.Exception.Message
      $d.hresult = Format-HResult (Get-HResult $_)
    }
    $drives += $d
  }
  Send-Message @{ type = 'drives'; drives = $drives }
}

# ------------------------------------------------------------ grabar

function Read-Job {
  if (-not $JobFile) { Exit-WithError 'job' 'Falta -JobFile' }
  if (-not (Test-Path -LiteralPath $JobFile -PathType Leaf)) { Exit-WithError 'job' 'No existe el archivo del trabajo' }
  try {
    $job = Get-Content -LiteralPath $JobFile -Raw -Encoding UTF8 | ConvertFrom-Json
  } catch {
    Exit-WithError 'job' 'El trabajo no es JSON' $_
  }
  if ($job.version -ne 1) { Exit-WithError 'job' 'Versión del trabajo desconocida' }
  if (-not ($job.drive -is [string]) -or $job.drive.Length -lt 1 -or $job.drive.Length -gt 512) { Exit-WithError 'job' 'Grabadora no válida' }
  $tracks = @($job.tracks)
  if ($tracks.Count -lt 1 -or $tracks.Count -gt 99) { Exit-WithError 'job' 'Número de pistas no válido' }
  $mode = 'tao'
  if ($job.mode -is [string]) { $mode = $job.mode }
  if ($mode -ne 'tao' -and $mode -ne 'dao') { Exit-WithError 'job' 'Modo de grabación no válido' }
  $speed = 0
  if ($null -ne $job.speedSectors) { $speed = [int]$job.speedSectors }
  if ($speed -lt 0 -or $speed -gt 7500) { Exit-WithError 'job' 'Velocidad no válida' }
  $sizes = @()
  foreach ($t in $tracks) {
    if (-not ($t -is [string]) -or -not (Test-Path -LiteralPath $t -PathType Leaf)) { Exit-WithError 'track' 'Falta una pista' }
    $len = (Get-Item -LiteralPath $t).Length
    if ($len -lt (300 * 2352) -or ($len % 2352) -ne 0) { Exit-WithError 'track' 'Una pista no tiene un tamaño de sector de CD' }
    $sizes += [long]$len
  }
  $cancel = ''
  if ($job.cancelFile -is [string]) { $cancel = $job.cancelFile }
  return @{ drive = [string]$job.drive; tracks = [string[]]$tracks; sizes = $sizes; speed = $speed; eject = [bool]$job.eject; cancel = $cancel; mode = $mode; verify = [bool]$job.verify }
}

function Test-Cancel([hashtable]$Job) {
  return ($Job.cancel -and (Test-Path -LiteralPath $Job.cancel))
}

# Imagen del disco entero, con las canciones seguidas. La documentación se contradice
# sobre qué valor de DisableGaplessAudio quita la pausa, así que se mira en el resultado:
# la pista 2 tiene que empezar justo donde acaba la 1.
function New-DiscImage([string[]]$Tracks, [long[]]$Sizes, [int]$SectorType) {
  foreach ($disable in @($false, $true)) {
    $img = New-Object -ComObject IMAPI2.MsftRawCDImageCreator
    $img.ResultingImageType = $SectorType
    $img.DisableGaplessAudio = $disable
    foreach ($t in $Tracks) { [void]$img.AddTrack(0, [DiscStudio.ShellStream]::Open($t)) }
    $starts = @()
    for ($i = 1; $i -le $Tracks.Count; $i++) { $starts += [int]$img.TrackInfo($i).StartingLba }
    $seamless = $true
    for ($i = 1; $i -lt $Tracks.Count; $i++) {
      if (($starts[$i] - $starts[$i - 1]) -ne [int]($Sizes[$i - 1] / 2352)) { $seamless = $false }
    }
    if ($seamless) { return @{ image = $img; starts = $starts; leadout = [int]$img.StartOfLeadout; disable = $disable } }
  }
  return $null
}

$SECTOR_BYTES = @{ 1 = 2368; 2 = 2448; 3 = 2448 }
# La imagen empieza en 95:00:00: 5 minutos de entrada y 2 segundos antes de la pista 1.
$IMAGE_LEADIN = 22650

# Compara el índice del CD con lo que se ha mandado grabar.
function Test-Disc($Recorder, [hashtable]$Job) {
  $letter = [string](@($Recorder.VolumePathNames)[0])
  if (-not $letter) { return 'unknown' }
  $toc = $null
  for ($k = 0; $k -lt 20 -and $null -eq $toc; $k++) {
    $toc = [DiscStudio.Toc]::Read($letter)
    if ($null -eq $toc) { Start-Sleep -Seconds 2 }
  }
  if ($null -eq $toc) { return 'unknown' }
  if ($toc.Length -ne ($Job.tracks.Count + 1)) { return 'bad' }
  for ($i = 0; $i -lt $Job.tracks.Count; $i++) {
    $extra = ($toc[$i + 1] - $toc[$i]) - [int]($Job.sizes[$i] / 2352)
    if ($extra -lt -4 -or $extra -gt 160) { return 'bad' } # en Track-At-Once se cuentan los 2 s
  }
  return 'ok'
}

function Complete-Disc($Recorder, [hashtable]$Job, [int]$Written) {
  $n = $Job.tracks.Count
  $verified = $null
  if ($Job.verify) {
    Send-Message @{ type = 'progress'; phase = 'verifying'; track = $n; tracks = $n; percent = 100; total = 100 }
    try { $verified = Test-Disc $Recorder $Job } catch { $verified = 'unknown' }
  }
  Send-Message @{ type = 'done'; tracks = $Written; ejected = (Close-Drive $Recorder $Job $Written); mode = $Job.mode; verified = $verified; speedIgnored = $script:speedIgnored }
}

# Un fallo antes de grabar: sólo se culpa al disco si Windows dice que es el disco.
function Exit-BeforeBurn($ErrorRecord) {
  $hr = Get-HResult $ErrorRecord
  $disc = @($HR_NO_MEDIA, $HR_MEDIA_INCOMPATIBLE, $HR_UPSIDE_DOWN, $HR_WRITE_PROTECTED, $HR_TAO_NOT_BLANK, $HR_TAO_NOT_SUPPORTED, $HR_RAW_NOT_BLANK, $HR_RAW_NOT_SUPPORTED)
  if ($disc -contains $hr) { Exit-WithError 'media' '' $ErrorRecord }
  if ($hr -eq $HR_LOCKED) { Exit-WithError 'drive' '' $ErrorRecord }
  Exit-WithError 'prepare' '' $ErrorRecord
}

# PrepareMedia, con paciencia: recién metido el disco, la grabadora aún lo está leyendo.
function Initialize-Media($Format) {
  for ($k = 0; ; $k++) {
    try { $Format.PrepareMedia(); return } catch {
      $hr = Get-HResult $_
      if ($k -ge 10 -or ($hr -ne $HR_BECOMING_READY -and $hr -ne $HR_MEDIA_BUSY)) { throw }
    }
    Start-Sleep -Seconds 2
  }
}

# La velocidad se pide con el disco ya preparado: antes, Windows la rechaza (0xC0AA0502).
# Si la grabadora no la admite se graba a la suya, y se dice al terminar.
$script:speedIgnored = $false
function Set-Speed($Format, [int]$SectorsPerSecond) {
  if ($SectorsPerSecond -le 0) { return }
  try { $Format.SetWriteSpeed($SectorsPerSecond, $false) } catch {
    $script:speedIgnored = $true
    Send-Message @{ type = 'log'; text = ('Velocidad no admitida: ' + (Format-HResult (Get-HResult $_))) }
  }
}

function Close-Drive($Recorder, [hashtable]$Job, [int]$Written) {
  if (-not $Job.eject) { return $false }
  Send-Message @{ type = 'progress'; phase = 'ejecting'; track = $Written; tracks = $Job.tracks.Count; percent = 100; total = 100 }
  try { $Recorder.EjectMedia(); return $true } catch { return $false }
}

# Disc-At-Once: el disco entero de una vez.
function Invoke-BurnDao($Recorder, [hashtable]$Job) {
  $n = $Job.tracks.Count
  $raw = New-Object -ComObject IMAPI2.MsftDiscFormat2RawCD
  $type = 0
  try {
    if (-not $raw.IsRecorderSupported($Recorder) -or -not $raw.IsCurrentMediaSupported($Recorder)) { Exit-WithError 'nodao' }
    $raw.Recorder = $Recorder
    $raw.ClientName = 'Disc Studio'
    $types = @(@($raw.SupportedSectorTypes) | ForEach-Object { [int]$_ })
    foreach ($t in @(1, 2, 3)) { if ($type -eq 0 -and $types -contains $t) { $type = $t } }
    if ($type -eq 0) { Exit-WithError 'nodao' }
    # Según la documentación, sólo se puede pedir con el disco preparado (se repite luego).
    try { $raw.RequestedSectorType = $type } catch { }
  } catch { Exit-BeforeBurn $_ }

  $made = $null
  try { $made = New-DiscImage $Job.tracks $Job.sizes $type } catch { Exit-WithError 'image' '' $_ }
  if ($null -eq $made) { Exit-WithError 'image' 'Windows no deja unir las pistas sin pausa' }
  $stream = $null
  try {
    $ends = [long[]]@($made.starts | ForEach-Object { 0 })
    for ($i = 0; $i -lt $n; $i++) {
      $end = if ($i -lt $n - 1) { $made.starts[$i + 1] } else { $made.leadout }
      $ends[$i] = ([long]$end + $IMAGE_LEADIN) * $SECTOR_BYTES[$type]
    }
    $stream = New-Object DiscStudio.ImageStream -ArgumentList $made.image.CreateResultImage(), $ends, $Job.cancel
  } catch { Exit-WithError 'image' '' $_ }

  if (Test-Cancel $Job) { Exit-WithError 'cancelled' '' $null @{ written = 0 } }
  try { Initialize-Media $raw } catch { Exit-BeforeBurn $_ }
  $failure = $null
  try {
    if ([int]$raw.RequestedSectorType -ne $type) { $raw.RequestedSectorType = $type }
    Set-Speed $raw $Job.speed
    $room = [long]$raw.LastPossibleStartOfLeadout
    if ($made.leadout -gt $room) {
      $failure = @{ code = 'nospace'; message = ''; record = $null; extra = @{ needed = [long]$made.leadout; free = $room } }
    } else {
      $raw.WriteMedia($stream)
    }
  } catch {
    if ($stream.Cancelled) { $failure = @{ code = 'cancelled'; message = 'A mitad del disco'; record = $null; extra = @{ midTrack = $stream.Started } } }
    else { $failure = @{ code = 'write'; message = ''; record = $_; extra = @{ started = $stream.Started } } }
  } finally {
    Send-Message @{ type = 'progress'; phase = 'closing'; track = $n; tracks = $n; percent = 100; total = 100 }
    try { $raw.ReleaseMedia() } catch {
      if ($null -eq $failure) { $failure = @{ code = 'write'; message = 'Al cerrar el CD'; record = $_; extra = @{} } }
    }
  }
  if ($null -ne $failure) {
    $extra = $failure.extra
    $extra.written = 0
    $extra.ejected = Close-Drive $Recorder $Job 0
    Exit-WithError $failure.code $failure.message $failure.record $extra
  }
  Complete-Disc $Recorder $Job $n
}

# Prueba sin grabadora: tres pistas de mentira, su imagen y lo que hay dentro.
function Invoke-Check {
  Add-Type -TypeDefinition $helperSource -Language CSharp
  $dir = Join-Path ([IO.Path]::GetTempPath()) ('disc-studio-check-' + [Guid]::NewGuid().ToString('N'))
  [void](New-Item -ItemType Directory -Path $dir)
  try {
    $sectors = @(300, 450, 375)
    $paths = @(); $sizes = @(); $datas = @()
    for ($i = 0; $i -lt 3; $i++) {
      $b = New-Object byte[] ($sectors[$i] * 2352)
      (New-Object Random ($i + 1)).NextBytes($b)
      $p = Join-Path $dir ('pista-{0}.pcm' -f $i)
      [IO.File]::WriteAllBytes($p, $b)
      $paths += $p; $sizes += [long]$b.Length; $datas += , $b
    }
    $results = @()
    foreach ($type in @(1, 2, 3)) {
      $made = New-DiscImage $paths $sizes $type
      if ($null -eq $made) { $results += @{ type = $type; seamless = $false }; continue }
      $size = $SECTOR_BYTES[$type]
      $s = New-Object DiscStudio.ImageStream -ArgumentList $made.image.CreateResultImage(), ([long[]]@(1, 2, 3)), ''
      $same = $true
      for ($i = 0; $i -lt 3; $i++) {
        foreach ($k in @(0, ($sectors[$i] - 1))) {
          $got = $s.Peek(([long]$IMAGE_LEADIN + $made.starts[$i] + $k) * $size, 2352)
          $want = New-Object byte[] 2352
          [Array]::Copy($datas[$i], $k * 2352, $want, 0, 2352)
          if ([Convert]::ToBase64String($got) -ne [Convert]::ToBase64String($want)) { $same = $false }
        }
      }
      $results += @{ type = $type; seamless = $true; disable = $made.disable; starts = $made.starts; leadout = $made.leadout; bytes = $s.Length; sectors = ($s.Length / $size); same = $same }
    }
    Send-Message @{ type = 'check'; results = $results }
  } finally {
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
    Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-Burn {
  $job = Read-Job
  $n = $job.tracks.Count
  Send-Message @{ type = 'progress'; phase = 'preparing'; track = 0; tracks = $n; percent = 0; total = 0 }

  try {
    Add-Type -TypeDefinition $helperSource -Language CSharp
  } catch {
    Exit-WithError 'helper' '' $_
  }

  try {
    $master = New-Object -ComObject IMAPI2.MsftDiscMaster2
    if (-not $master.IsSupportedEnvironment) { Exit-WithError 'noimapi' }
    $rec = New-Object -ComObject IMAPI2.MsftDiscRecorder2
    $rec.InitializeDiscRecorder($job.drive)
  } catch {
    Exit-WithError 'drive' '' $_
  }

  if ($job.mode -eq 'dao') { Invoke-BurnDao $rec $job; return }

  $tao = New-Object -ComObject IMAPI2.MsftDiscFormat2TrackAtOnce
  try {
    if (-not $tao.IsRecorderSupported($rec)) { Exit-WithError 'noaudio' }
    if (-not $tao.IsCurrentMediaSupported($rec)) { Exit-WithError 'media' }
    $tao.Recorder = $rec
    $tao.ClientName = 'Disc Studio'
    $tao.DoNotFinalizeMedia = $false
  } catch { Exit-BeforeBurn $_ }

  if (Test-Cancel $job) { Exit-WithError 'cancelled' '' $null @{ written = 0 } }

  try { Initialize-Media $tao } catch { Exit-BeforeBurn $_ }

  $written = 0
  $failure = $null
  $cancelled = $false
  try {
    Set-Speed $tao $job.speed
    if ($tao.NumberOfExistingTracks -gt 0) {
      $failure = @{ code = 'notblank'; message = ''; record = $null; extra = @{} }
    } else {
      $needed = [long]0
      foreach ($s in $job.sizes) { $needed += [long]($s / 2352) + 150 }
      $free = [long]$tao.FreeSectorsOnMedia
      if ($needed -gt $free) {
        $failure = @{ code = 'nospace'; message = ''; record = $null; extra = @{ needed = $needed; free = $free } }
      }
    }

    if ($null -eq $failure) {
      $all = [long]0
      foreach ($s in $job.sizes) { $all += $s }
      $before = [long]0
      $useShell = $false
      for ($i = 0; $i -lt $n; $i++) {
        if (Test-Cancel $job) { $cancelled = $true; break }
        $path = $job.tracks[$i]
        Send-Message @{ type = 'progress'; phase = 'writing'; track = ($i + 1); tracks = $n; percent = 0; total = [Math]::Round(100.0 * $before / $all, 1) }
        $stream = $null
        try {
          if ($useShell) {
            $tao.AddAudioTrack([DiscStudio.ShellStream]::Open($path))
          } else {
            $stream = New-Object DiscStudio.PcmStream -ArgumentList $path, ($i + 1), $n, $before, $all, $job.cancel
            try {
              $tao.AddAudioTrack($stream)
            } catch {
              $hr = Get-HResult $_
              # IMAPI no ha aceptado el IStream de .NET: no se ha escrito nada, se
              # prueba con el de Windows.
              if ($i -eq 0 -and -not $stream.Started -and @($HR_TYPE_MISMATCH, $HR_NO_INTERFACE, $HR_NOT_IMPLEMENTED, $HR_TAO_STREAM) -contains $hr) {
                $useShell = $true
                Send-Message @{ type = 'log'; text = 'IStream de .NET no admitido; se usa SHCreateStreamOnFileEx' }
                $tao.AddAudioTrack([DiscStudio.ShellStream]::Open($path))
              } else {
                throw
              }
            }
          }
        } catch {
          if (($null -ne $stream -and $stream.Cancelled) -or (Test-Cancel $job)) {
            $cancelled = $true
            $failure = @{ code = 'cancelled'; message = 'A mitad de una pista'; record = $null; extra = @{ midTrack = $true } }
          } else {
            $failure = @{ code = 'write'; message = ''; record = $_; extra = @{ track = ($i + 1) } }
          }
          break
        } finally {
          if ($null -ne $stream) { $stream.Close() }
        }
        $written++
        $before += $job.sizes[$i]
      }
    }
  } finally {
    Send-Message @{ type = 'progress'; phase = 'closing'; track = $written; tracks = $n; percent = 100; total = 100 }
    # Sin ninguna pista escrita se intenta no cerrar el disco. IMAPI2 puede no dejar
    # cambiarlo con el disco preparado: entonces se suelta sin más.
    if ($written -eq 0) { try { $tao.DoNotFinalizeMedia = $true } catch { } }
    try { $tao.ReleaseMedia() } catch {
      if ($null -eq $failure) { $failure = @{ code = 'write'; message = 'Al cerrar el CD'; record = $_; extra = @{} } }
    }
  }

  if ($null -eq $failure -and -not $cancelled) { Complete-Disc $rec $job $written; return }
  $ejected = Close-Drive $rec $job $written
  if ($null -ne $failure) {
    $extra = $failure.extra
    $extra.written = $written
    $extra.ejected = $ejected
    Exit-WithError $failure.code $failure.message $failure.record $extra
  }
  Exit-WithError 'cancelled' '' $null @{ written = $written; ejected = $ejected }
}

try {
  if ($Action -eq 'drives') { Invoke-Drives } elseif ($Action -eq 'check') { Invoke-Check } else { Invoke-Burn }
  exit 0
} catch {
  Exit-WithError 'write' '' $_
}
