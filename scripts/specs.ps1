# Hardware check for Windows 10/11. Prints one JSON object. Changes nothing.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/specs.ps1
$ErrorActionPreference = "SilentlyContinue"

function GB($bytes) { if ($bytes) { [math]::Round([double]$bytes / 1GB, 1) } else { $null } }
# Graphics that are part of the processor and borrow the computer's RAM
function Integrated($name) {
    if ($name -match '^Intel') { return $name -notmatch 'Arc\(TM\) (A\d|B[57]\d|Pro [AB]\d)' }   # these Arc models are real cards
    if ($name -match '^AMD|^Radeon') { return $name -match '^(AMD )?Radeon(\(TM\))? Graphics|Radeon(\(TM\))? \d{3}M\b|Radeon\(TM\) (RX )?Vega' -and $name -notmatch 'Radeon(\(TM\))? (RX|Pro|HD|R[579]) ?\d' }
    return $name -match 'Adreno'
}
function Ver($exe, [string[]]$argv) {
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { return $null }
    try { $out = (& $exe @argv 2>&1 | Out-String).Trim() } catch { return $null }
    if ($LASTEXITCODE -ne 0 -or -not $out -or $out -match "was not found|Microsoft Store") { return $null }
    return ($out -split "`r?`n")[0]
}

$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$cs = Get-CimInstance Win32_ComputerSystem

# Graphics: the registry has the real memory size (Win32_VideoController stops at 4 GB)
$gpus = @()
$cls = "HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"
Get-ChildItem $cls | Where-Object { $_.PSChildName -match '^\d{4}$' } | ForEach-Object {
    $p = Get-ItemProperty $_.PSPath
    $name = $p.DriverDesc
    if (-not $name) { return }
    $mem = $p.'HardwareInformation.qwMemorySize'
    if (-not $mem) { $raw = $p.'HardwareInformation.MemorySize'; if ($raw -is [byte[]]) { $mem = [BitConverter]::ToUInt32($raw, 0) } else { $mem = $raw } }
    $integrated = [bool](Integrated $name)
    $gpus += [ordered]@{ name = $name; vram_gb = (GB $mem); vram_free_gb = $null; integrated = $integrated }
}
# NVIDIA: exact total and free memory
if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
    $rows = & nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader,nounits 2>$null
    foreach ($r in $rows) {
        $f = $r -split ",\s*"
        $hit = $gpus | Where-Object { $_.name -like "*$($f[0].Replace('NVIDIA ',''))*" } | Select-Object -First 1
        if (-not $hit) { $hit = [ordered]@{ name = $f[0]; vram_gb = $null; vram_free_gb = $null; integrated = $false }; $gpus += $hit }
        $hit.vram_gb = [math]::Round([double]$f[1] / 1024, 1)
        $hit.vram_free_gb = [math]::Round([double]$f[2] / 1024, 1)
    }
}
$gpus = @($gpus | Where-Object { $_.name -notmatch "Basic Display|Remote Display|Virtual" })

$sysDrive = ($env:SystemDrive).TrimEnd(':')
$disk = Get-PSDrive $sysDrive
$projDisk = (Get-Item -LiteralPath (Get-Location).Path).PSDrive
# Models already loaded in Ollama (maybe by another program): name, size, context length, when its timer ends
$loaded = @()
try {
    $ps = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/ps' -TimeoutSec 3
    foreach ($m in $ps.models) { $loaded += [ordered]@{ name = $m.name; size_gb = (GB $m.size); vram_gb = (GB $m.size_vram); context_length = $m.context_length; expires_at = $(if ($m.expires_at -is [datetime]) { $m.expires_at.ToUniversalTime().ToString('o') } else { [string]$m.expires_at }) } }
} catch { $loaded = $null }
# Models already downloaded
$pulled = @()
try {
    $tags = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3
    foreach ($m in $tags.models) { $pulled += [ordered]@{ name = $m.name; size_gb = (GB $m.size) } }
} catch { $pulled = $null }
$battery = Get-CimInstance Win32_Battery | Select-Object -First 1
# False when Windows "Animation effects" is off: apps are then asked to keep still
$animations = $null
try { Add-Type -AssemblyName PresentationFramework -ErrorAction Stop; $animations = [System.Windows.SystemParameters]::ClientAreaAnimation } catch {}
$cams = @(Get-PnpDevice -PresentOnly -Class Camera, Image | Where-Object Status -eq 'OK' | ForEach-Object FriendlyName)
$mics = @(Get-PnpDevice -PresentOnly -Class AudioEndpoint | Where-Object { $_.Status -eq 'OK' -and $_.FriendlyName -match 'Microphone|Mic|Headset' } | ForEach-Object FriendlyName)

$py = Ver "py" @("-3", "--version"); if (-not $py) { $py = Ver "python" @("--version") }
# While its server is off, Ollama prints a warning first and its version on the next line
$ollama = $null
$exe = (Get-Command ollama -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $exe) { $exe = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe" }
if ((Test-Path $exe) -and ((& $exe --version 2>&1 | Out-String) -match 'version is (\S+)')) { $ollama = $Matches[1] }

[ordered]@{
    system       = "Windows"
    os           = $os.Caption
    os_version   = $os.Version
    cpu          = ($cpu.Name).Trim()
    cores        = $cpu.NumberOfCores
    threads      = $cpu.NumberOfLogicalProcessors
    ram_gb       = (GB $cs.TotalPhysicalMemory)
    ram_free_gb  = (GB ($os.FreePhysicalMemory * 1KB))
    gpus         = $gpus
    unified_memory = $false
    disk_free_gb = (GB $disk.Free)
    disk_free_gb_project = (GB $projDisk.Free)
    loaded_models = $loaded
    pulled_models = $pulled
    laptop       = [bool]$battery
    on_battery   = [bool]($battery -and $battery.BatteryStatus -eq 1)
    animations   = $animations
    cameras      = $cams
    microphones  = $mics
    python       = $py
    node         = (Ver "node" @("--version"))
    ollama       = $ollama
    git          = (Ver "git" @("--version"))
} | ConvertTo-Json -Depth 4
