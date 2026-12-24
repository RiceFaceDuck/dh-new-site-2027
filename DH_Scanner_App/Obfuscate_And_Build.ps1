$ErrorActionPreference = "Stop"

$srcPath = Join-Path $PSScriptRoot "DH_Scanner.cs"
$tmpPath = Join-Path $PSScriptRoot "_DH_Scanner_Obf.tmp.cs"
$outExe = Join-Path $PSScriptRoot "DH Hardware Scanner.exe"
$webExe = Join-Path $PSScriptRoot "..\dh-frontend\public\downloads\DH-Hardware-Scanner.exe"

$code = Get-Content -Path $srcPath -Raw -Encoding UTF8

# 1. Mangle internal symbols (namespace, class, methods, fields)
$symbolMap = [ordered]@{
    "DHScanner" = "_N0"
    "MainForm" = "_F0"
    "startButton" = "_b0"
    "statusLabel" = "_l0"
    "targetBaseUrl" = "_u0"
    "ScannerVersion" = "_v0"
    "StartButton_Click" = "_m0"
    "CleanHardwareValue" = "_m1"
    "IsMeaningfulVersion" = "_m2"
    "BuildDeviceModel" = "_m3"
    "IsLikelyInternalPanelHwId" = "_m4"
    "GetMonitorInfo" = "_m5"
    "GetSpecificFanInfo" = "_m6"
    "GetSpecificKeyboardInfo" = "_m7"
    "GetSpecificSpeakerInfo" = "_m8"
    "ExtractMonitorHwId" = "_m9"
    "DecodeUInt16Array" = "_ma"
    "GetWmiData" = "_mb"
}

foreach ($k in $symbolMap.Keys) {
    $code = [regex]::Replace($code, "\b$([regex]::Escape($k))\b", $symbolMap[$k])
}

# 2. XOR-encode sensitive string literals (URL, WMI queries, scopes, query params, keywords)
function Encode-StringExpr([string]$plain, [int]$key) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($plain)
    $xored = @()
    foreach ($b in $bytes) {
        $xored += ($b -bxor $key)
    }
    return "_x(new byte[]{" + ($xored -join ",") + "},$key)"
}

$sensitiveStrings = @(
    "https://dh-servicehub.com/hardware-scanner",
    "SELECT Manufacturer FROM Win32_ComputerSystem",
    "SELECT Model FROM Win32_ComputerSystem",
    "SELECT Version FROM Win32_ComputerSystemProduct",
    "SELECT Product FROM Win32_BaseBoard",
    "SELECT Model FROM Win32_DiskDrive",
    "SELECT PartNumber FROM Win32_PhysicalMemory",
    "SELECT Name FROM Win32_Battery",
    "SELECT InstanceName, VideoOutputTechnology FROM WmiMonitorConnectionParams",
    "SELECT InstanceName, UserFriendlyName, ManufacturerName, ProductCodeID FROM WmiMonitorID",
    "SELECT PNPDeviceID FROM Win32_DesktopMonitor",
    "SELECT Name FROM Win32_Fan",
    "SELECT Description FROM Win32_Keyboard",
    "root\wmi",
    "root\cimv2",
    "Manufacturer",
    "SystemSKUNumber",
    "ProductCodeID",
    "UserFriendlyName",
    "ManufacturerName",
    "VideoOutputTechnology",
    "PNPDeviceID",
    "PartNumber",
    "?v={0}&brand={1}&model={2}&monitor={3}&fan={4}&keyboard={5}&speaker={6}&board={7}&disk={8}&ram={9}&battery={10}"
)

$kIdx = 0
foreach ($s in $sensitiveStrings) {
    $escapedLiteral = '"' + ($s -replace '\\', '\\') + '"'
    $key = 0x37 + (($kIdx * 13) % 0x70)
    $kIdx++
    $expr = Encode-StringExpr -plain $s -key $key
    # Replace exact C# string literal occurrences (except default parameter value in method signature)
    if ($s -eq "root\cimv2") {
        $code = $code.Replace('string scope = "root\\cimv2"', 'string scope = null')
        $code = $code.Replace('ManagementObjectSearcher searcher = new ManagementObjectSearcher(scope, query);', "if (scope == null) scope = $expr; ManagementObjectSearcher searcher = new ManagementObjectSearcher(scope, query);")
        $code = $code.Replace($escapedLiteral, $expr)
    } else {
        $code = $code.Replace($escapedLiteral, $expr)
    }
}

# Inject decoder helper inside class _F0
$decoderHelper = @"
        private static string _x(byte[] d, int k)
        {
            byte[] r = new byte[d.Length];
            for (int i = 0; i < d.Length; i++) r[i] = (byte)(d[i] ^ k);
            return Encoding.UTF8.GetString(r);
        }
"@

$code = $code.Replace("public class _F0 : Form`r`n    {", "public class _F0 : Form`r`n    {`r`n$decoderHelper")
if ($code -notmatch "private static string _x") {
    $code = $code.Replace("public class _F0 : Form`n    {", "public class _F0 : Form`n    {`n$decoderHelper")
}

Set-Content -Path $tmpPath -Value $code -Encoding UTF8

# 3. Compile optimized release binary without debug symbols
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    $csc = "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
}

& $csc /target:winexe /optimize+ /debug- /out:"$outExe" /reference:System.Management.dll "$tmpPath"
$exitCode = $LASTEXITCODE

Remove-Item $tmpPath -Force -ErrorAction SilentlyContinue

if ($exitCode -ne 0) {
    Write-Error "Compilation failed with exit code $exitCode"
    exit $exitCode
}

Copy-Item $outExe $webExe -Force

# 4. Verify obfuscation (ensure sensitive plaintext strings are NOT present in compiled binary)
$rawBytes = [System.IO.File]::ReadAllBytes($outExe)
$ascii = [System.Text.Encoding]::ASCII.GetString($rawBytes)
$unicode = [System.Text.Encoding]::Unicode.GetString($rawBytes)
$leaks = @()
foreach ($probe in @("dh-servicehub.com", "Win32_ComputerSystem", "WmiMonitorID", "GetMonitorInfo", "StartButton_Click")) {
    if ($ascii.Contains($probe) -or $unicode.Contains($probe)) {
        $leaks += $probe
    }
}

$info = Get-Item $outExe
Write-Output "BUILD_OK Size=$($info.Length) Leaks=$($leaks.Count) [$($leaks -join ',')]"
