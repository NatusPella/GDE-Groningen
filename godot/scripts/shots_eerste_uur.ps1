# Beelden van het eerste uur: het appartement, de films van de opening en de overgang van film naar spel.
# Gebruik: pwsh shots_eerste_uur.ps1 -Godot <console.exe> -Data <data\provincie> -World <wereld> -Out <map> [-Run flat,films,overgang]
# Draait in een wegwerpprofiel (APPDATA onder -Out) en houdt een vensterslot niet zelf vast: dat doet de aanroeper.
param([Parameter(Mandatory)]$Godot, [Parameter(Mandatory)]$Data, [Parameter(Mandatory)]$World, [Parameter(Mandatory)]$Out, [string[]]$Run = @('flat', 'films', 'overgang'), [int]$Seconds = 150)
$project = Join-Path $PSScriptRoot '..\src\Gde.Game'
New-Item -ItemType Directory -Force "$Out\appdata" | Out-Null
$env:APPDATA = (Resolve-Path "$Out\appdata").Path
$env:LOCALAPPDATA = $env:APPDATA
$home_ = '--at=-1286.46,-1065.23'
$sets = @{
    flat     = @($home_, '--no-films', '--hud', '--open=flat@1,flat:desk@5,flat:fridge@8,flat:bed@11,flat:bed2@14,flat:wardrobe2@17,flat:door@20', '--shot-at=4,7,10,13,16,19,22')
    films    = @($home_, '--no-films', '--film=opening-2,h1x-flat,W1,J1', '--film-shots=3')
    overgang = @($home_, '--hud', '--press=Enter@6', '--shot-at=3,6.1,6.4,6.7,9,16,26,34')
}
foreach ($name in $Run) {
    $dir = Join-Path $Out $name
    New-Item -ItemType Directory -Force $dir | Out-Null
    # met een harde grens: een run die hangt mag het venster niet bezet houden
    $all = @('--path', $project, '--audio-driver', 'Dummy', '--position', '0,0', '--', "--data=$Data", "--world=$World", "--shots=$dir") + $sets[$name]
    $p = Start-Process $Godot -ArgumentList $all -PassThru -NoNewWindow -RedirectStandardOutput "$dir\log.txt" -RedirectStandardError "$dir\err.txt"
    if (-not $p.WaitForExit($Seconds * 1000)) { taskkill /T /F /PID $p.Id | Out-Null; "afgebroken na $Seconds s" }
    Get-Content "$dir\log.txt", "$dir\err.txt" | Select-String -Pattern 'ERROR|Exception|shot |film |ready' | Select-Object -Last 30
}
