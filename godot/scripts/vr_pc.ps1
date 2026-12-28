# VR-proef op de pc, met een Quest via Steam Link, Air Link of een kabel (godot/VR.md).
# Start eerst de verbinding (de headset moet al in SteamVR of Meta Horizon Link zitten), dan dit script.
param(
    [string]$Wereld,          # map van de gebakken wereld; standaard godot/data/wereld
    [string]$Godot = $env:GODOT,
    [switch]$Proef,           # zonder headset: de VR-scene op het gewone scherm
    [string[]]$Extra = @()    # bijvoorbeeld '--quality=middel' of '--at=233800,582100'
)
$ErrorActionPreference = 'Stop'
$godotDir = Split-Path $PSScriptRoot -Parent
$game = Join-Path $godotDir 'src/Gde.Game'
if (-not $Wereld) { $Wereld = Join-Path $godotDir 'data/wereld' }
if (-not (Test-Path (Join-Path $Wereld 'manifest.json'))) { throw "Geen gebakken wereld in $Wereld (geef -Wereld <map>)." }
if (-not $Godot) {
    $found = Get-ChildItem "$env:USERPROFILE/Downloads" -Recurse -Depth 2 -Filter 'Godot_v4.8*mono*_console.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $found) { throw 'Godot 4.8 (.NET) niet gevonden: geef -Godot <programma>.' }
    $Godot = $found.FullName
}
$config = Join-Path $godotDir 'nuget.config'
if (-not (Test-Path $config)) {
    $packages = Join-Path (Split-Path $Godot) 'GodotSharp/Tools/nupkgs'
    "<?xml version=`"1.0`" encoding=`"utf-8`"?>`n<configuration><packageSources><clear /><add key=`"godot`" value=`"$packages`" /></packageSources></configuration>" | Set-Content $config
}
dotnet build (Join-Path $godotDir 'Gde.slnx') -m:1
if ($LASTEXITCODE -ne 0) { throw 'Bouwen is mislukt.' }
if (-not (Test-Path (Join-Path $game '.godot/imported'))) { & $Godot --headless --path $game --import }
$engine = if ($Proef) { @() } else { @('--xr-mode', 'on') }
$vr = if ($Proef) { '--vr=proef' } else { '--vr' }
& $Godot --path $game @engine '--' $vr "--data=$Wereld" "--world=$Wereld" @Extra
