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
#   {"type":"done","tracks":12,"ejected":true}
#   {"type":"error","code":"nomedia","message":"...","hresult":"0xC0AA0202"}
#
# El trabajo (JSON en UTF-8) lo escribe el proceso principal:
#   { "version":1, "drive":"<id de IMAPI2>", "tracks":["C:\\...\\01.pcm", ...],
#     "speedSectors":0, "eject":true, "cancelFile":"C:\\...\\cancel" }
# Cada pista es PCM crudo de 44,1 kHz, 16 bits, estéreo, little-endian, sin
# cabecera, de un tamaño múltiplo de 2352 bytes. Si aparece cancelFile, se
# para: entre pistas, el CD se cierra con las que ya están; a mitad de una
# pista, el CD-R se queda inservible.
#
# Ojo: Windows PowerShell 5.1 lee los .ps1 sin BOM como ANSI; este archivo se
# guarda en UTF-8 con BOM (lo comprueba test/disc-burn.test.js).

param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('drives', 'burn')]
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
$HR_BECOMING_READY = [int]0xC0AA0203
$HR_MEDIA_INCOMPATIBLE = [int]0xC0AA0204
$HR_UPSIDE_DOWN = [int]0xC0AA0205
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
  $info = @{ state = 'unknown'; type = $null; freeSectors = $null; freeSeconds = $null; speeds = @(); audio = $false }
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
  if (-not $master.IsSupportedEnvironment) { Exit-WithError 'noimapi' }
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
  return @{ drive = [string]$job.drive; tracks = [string[]]$tracks; sizes = $sizes; speed = $speed; eject = [bool]$job.eject; cancel = $cancel }
}

function Test-Cancel([hashtable]$Job) {
  return ($Job.cancel -and (Test-Path -LiteralPath $Job.cancel))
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

  $tao = New-Object -ComObject IMAPI2.MsftDiscFormat2TrackAtOnce
  try {
    if (-not $tao.IsRecorderSupported($rec)) { Exit-WithError 'noaudio' }
    if (-not $tao.IsCurrentMediaSupported($rec)) { Exit-WithError 'media' }
    $tao.Recorder = $rec
    $tao.ClientName = 'Disc Studio'
    $tao.DoNotFinalizeMedia = $false
    if ($job.speed -gt 0) { $tao.SetWriteSpeed($job.speed, $false) }
  } catch {
    $hr = Get-HResult $_
    if ($hr -eq $HR_NO_MEDIA) { Exit-WithError 'media' 'No hay disco' $_ }
    Exit-WithError 'media' '' $_
  }

  if (Test-Cancel $job) { Exit-WithError 'cancelled' '' $null @{ written = 0 } }

  try {
    $tao.PrepareMedia()
  } catch {
    Exit-WithError 'media' '' $_
  }

  $written = 0
  $failure = $null
  $cancelled = $false
  try {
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
              if ($i -eq 0 -and ($hr -eq $HR_TYPE_MISMATCH -or $hr -eq $HR_NO_INTERFACE)) {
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
    # Sin ninguna pista escrita no se cierra el disco: así un CD-R vacío no se
    # pierde (ya grabado, sin sitio o cancelado antes de la primera pista).
    if ($written -eq 0) { try { $tao.DoNotFinalizeMedia = $true } catch { } }
    try { $tao.ReleaseMedia() } catch {
      if ($null -eq $failure) { $failure = @{ code = 'write'; message = 'Al cerrar el CD'; record = $_; extra = @{} } }
    }
  }

  $ejected = $false
  if ($job.eject) {
    Send-Message @{ type = 'progress'; phase = 'ejecting'; track = $written; tracks = $n; percent = 100; total = 100 }
    try { $rec.EjectMedia(); $ejected = $true } catch { $ejected = $false }
  }

  if ($null -ne $failure) {
    $extra = $failure.extra
    $extra.written = $written
    $extra.ejected = $ejected
    Exit-WithError $failure.code $failure.message $failure.record $extra
  }
  if ($cancelled) { Exit-WithError 'cancelled' '' $null @{ written = $written; ejected = $ejected } }
  Send-Message @{ type = 'done'; tracks = $written; ejected = $ejected }
}

try {
  if ($Action -eq 'drives') { Invoke-Drives } else { Invoke-Burn }
  exit 0
} catch {
  Exit-WithError 'write' '' $_
}
