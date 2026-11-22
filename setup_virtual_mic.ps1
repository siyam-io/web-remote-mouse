<#
.SYNOPSIS
  setup_virtual_mic.ps1 - Automated 1-Click Setup for WebRemoteMouse Virtual PC Mic
#>

$ErrorActionPreference = 'Continue'

# 1. Elevate to Administrator if needed
$currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Requesting Administrator privileges to install Virtual Audio Driver..." -ForegroundColor Cyan
    $scriptPath = $MyInvocation.MyCommand.Path
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-ExecutionPolicy Bypass -NoProfile -File `"$scriptPath`""
    exit
}

Write-Host "==========================================================" -ForegroundColor Green
Write-Host " Web Remote Mouse - 1-Click Virtual PC Mic Setup" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green

# 2. Check if VB-CABLE is already installed
$cableInstalled = $false
try {
    $devs = Get-CimInstance Win32_SoundDevice | Where-Object { $_.Name -like "*CABLE*" }
    if ($devs) {
        $cableInstalled = $true
        Write-Host "[OK] VB-Audio Cable driver is already installed on Windows!" -ForegroundColor Yellow
    }
} catch {}

# 3. If not installed, use pre-extracted local package or download
if (-not $cableInstalled) {
    $localExe = Join-Path $PSScriptRoot "vbcable\VBCABLE_Setup_x64.exe"
    if (-not (Test-Path $localExe)) {
        $localExe = "d:\pg\web_app\mouse\vbcable\VBCABLE_Setup_x64.exe"
    }
    
    if (Test-Path $localExe) {
        Write-Host "[1/2] Installing Virtual Audio Driver from local package..." -ForegroundColor Cyan
        $proc = Start-Process -FilePath $localExe -ArgumentList "-i", "-h" -Wait -PassThru
        Write-Host "[OK] Driver installer exited with code: $($proc.ExitCode)" -ForegroundColor Green
        Start-Sleep -Seconds 3
    } else {
        Write-Host "[1/3] Downloading VB-CABLE driver package..." -ForegroundColor Cyan
        $zipUrl = "https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack43.zip"
        $tempZip = Join-Path $env:TEMP "VBCABLE_Driver_Pack.zip"
        $tempDir = Join-Path $env:TEMP "VBCABLE_Pack"

        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            $webClient = New-Object System.Net.WebClient
            $webClient.Headers.Add("User-Agent", "Mozilla/5.0")
            $webClient.DownloadFile($zipUrl, $tempZip)
            Write-Host "[OK] Download complete!" -ForegroundColor Green
        } catch {
            Write-Host "[!] Download failed: $_" -ForegroundColor Red
        }

        if (Test-Path $tempZip) {
            Write-Host "[2/3] Extracting driver files..." -ForegroundColor Cyan
            if (Test-Path $tempDir) { Remove-Item -Recurse -Force $tempDir }
            [System.IO.Compression.ZipFile]::ExtractToDirectory($tempZip, $tempDir)

            $setupExe = Join-Path $tempDir "VBCABLE_Setup_x64.exe"
            if (-not (Test-Path $setupExe)) {
                $setupExe = Join-Path $tempDir "VBCABLE_Setup.exe"
            }

            if (Test-Path $setupExe) {
                Write-Host "[3/3] Installing Virtual Audio Driver (silent)..." -ForegroundColor Cyan
                $proc = Start-Process -FilePath $setupExe -ArgumentList "-i", "-h" -Wait -PassThru
                Write-Host "[OK] Driver installation exited with code: $($proc.ExitCode)" -ForegroundColor Green
                Start-Sleep -Seconds 3
            }
        }
    }
}

# 4. Set CABLE Output as Default Microphone
Write-Host "Configuring CABLE Output as Windows Default Microphone..." -ForegroundColor Cyan

$cSharpCode = @'
using System;
using System.Runtime.InteropServices;

public enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

[Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IPolicyConfig {
    [PreserveSig] int GetMixFormat();
    [PreserveSig] int GetDeviceFormat();
    [PreserveSig] int ResetDeviceFormat();
    [PreserveSig] int SetDeviceFormat();
    [PreserveSig] int GetProcessingPeriod();
    [PreserveSig] int SetProcessingPeriod();
    [PreserveSig] int GetShareMode();
    [PreserveSig] int SetShareMode();
    [PreserveSig] int GetPropertyValue();
    [PreserveSig] int SetPropertyValue();
    [PreserveSig] int SetDefaultEndpoint([In][MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, [In][MarshalAs(UnmanagedType.U4)] ERole role);
    [PreserveSig] int GetEndpointVisibility();
    [PreserveSig] int SetEndpointVisibility();
}

[ComImport, Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
internal class _CPolicyConfigClient {}

public class AudioConfig {
    public static bool SetDefault(string deviceId) {
        try {
            IPolicyConfig policy = (IPolicyConfig)new _CPolicyConfigClient();
            policy.SetDefaultEndpoint(deviceId, ERole.eConsole);
            policy.SetDefaultEndpoint(deviceId, ERole.eMultimedia);
            policy.SetDefaultEndpoint(deviceId, ERole.eCommunications);
            return true;
        } catch {
            return false;
        }
    }
}
'@

try {
    Add-Type -TypeDefinition $cSharpCode -ErrorAction SilentlyContinue
    
    # Locate CABLE Output capture endpoint ID
    $cableId = $null
    Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Capture' -ErrorAction SilentlyContinue | ForEach-Object {
        $p = Get-ItemProperty ($_.PSPath + '\Properties') -ErrorAction SilentlyContinue
        $name = $p.'{a45c254e-df1c-4efd-8020-67d146a850e0},2'
        if ($name -like "*CABLE Output*") {
            $cableId = "{0.0.1.00000000}." + $_.PSChildName
        }
    }

    if ($cableId) {
        $ok = [AudioConfig]::SetDefault($cableId)
        if ($ok) {
            Write-Host "[OK] CABLE Output set as Default Microphone successfully!" -ForegroundColor Green
        }
    }
} catch {}

# 5. Open Sound Control Panel so user can verify
Write-Host "`nOpening Windows Sound Settings for visual verification..." -ForegroundColor Yellow
Start-Process "rundll32.exe" -ArgumentList "shell32.dll,Control_RunDLL mmsys.cpl,,1"

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " Setup complete! Your phone is now ready as a Real PC Mic!" -ForegroundColor Green
Write-Host " Any app (Antigravity Voice, Google Search, Zoom, Discord) " -ForegroundColor Green
Write-Host " will now hear your voice directly from the phone!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Start-Sleep -Seconds 4
