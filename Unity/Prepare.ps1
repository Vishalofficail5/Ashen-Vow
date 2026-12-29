param(
    [string]$HeroZip = (Join-Path $HOME 'Downloads\Hero.zip'),
    [string]$MotionZip = (Join-Path $HOME 'Downloads\A.zip')
)
$ErrorActionPreference = 'Stop'
$localPath = Join-Path $PSScriptRoot 'Local'
function Import-VowArchive([string]$path,[string]$digest,[string]$subfolder) {
    $item = Get-Item -LiteralPath $path
    if ((Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash -ne $digest) {
        throw "Different archive than the supplied Drive file: $path. No files extracted from it."
    }
    $target = Join-Path $localPath $subfolder
    if (Test-Path -LiteralPath $target) { throw "Move the existing $target aside before extracting again." }
    Expand-Archive -LiteralPath $item.FullName -DestinationPath $target
}
$null = Get-Command node -ErrorAction Stop
Import-VowArchive $HeroZip '69600a75079e1846a6cfa66dc51d903215f397c0cb4b725a760959facaac1a3d' 'Hero'
Import-VowArchive $MotionZip '37d41db72a8325d930a14b13f935a409edae095272afd446c86af44fc94efd90' 'Motions'
Get-ChildItem -LiteralPath $localPath -Recurse -File |
    Select-Object FullName,Length | Export-Csv -NoTypeInformation -Path (Join-Path $localPath 'Inventory.csv')
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'Dependency install failed' }
    node Unity/bake.mjs Unity/Local/Motions
    if ($LASTEXITCODE -ne 0) { throw 'Animation export failed. See Unity/Local/Inventory.csv for available source files.' }
    Write-Host 'Open Unity and choose Ashen Vow > Import humanoid from D drive. The extracted local folder takes precedence.'
} finally { Pop-Location }
