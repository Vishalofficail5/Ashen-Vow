param(
    [switch]$BuildGame,
    [string]$HeroZip = (Join-Path $HOME 'Downloads\Hero.zip'),
    [string]$MotionZip = (Join-Path $HOME 'Downloads\A.zip'),
    [string]$EditorPath = "$env:ProgramFiles\Unity\Hub\Editor\2022.3.62f1\Editor\Unity.exe"
)
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $EditorPath -PathType Leaf)) {
    throw 'Install Unity 2022.3.62f1 or specify -EditorPath with your Unity.exe path.'
}
& (Join-Path $PSScriptRoot 'Prepare.ps1') -HeroZip $HeroZip -MotionZip $MotionZip
if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'Temp\UnityLockfile')) {
    throw 'Close this Unity project before running Record.ps1.'
}
$entry = if ($BuildGame) { 'WarriorImport.BuildAndRecord' } else { 'WarriorImport.Record' }
$arguments = '-buildTarget Win64 -projectPath "' + $PSScriptRoot + '" -executeMethod ' + $entry
Start-Process -FilePath $EditorPath -ArgumentList $arguments
Write-Host 'Keep the Game view open during capture. A completed MP4 opens in Explorer.'
