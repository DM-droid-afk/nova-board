# Rotacion de MSIs del bundle local.
# Nova Board se actualiza sola via NSIS + updater; los MSI son artefactos
# de la build local. Conserva SIEMPRE los dos mas recientes (actual y
# anterior como backup) y borra el resto.
# Uso: powershell -File scripts\rotate-msi.ps1

$ErrorActionPreference = 'Stop'
$keepCount = 2
$msiDir = Join-Path $PSScriptRoot '..\src-tauri\target\release\bundle\msi'

if (-not (Test-Path $msiDir)) {
  Write-Output 'No hay MSIs en el bundle. Nada que hacer.'
  exit 0
}

$msis = @(Get-ChildItem $msiDir -Filter '*.msi' | Sort-Object LastWriteTime -Descending)
$keep = @($msis | Select-Object -First $keepCount)
$drop = @($msis | Select-Object -Skip $keepCount)

foreach ($item in $keep) {
  Write-Output ("Conservado: " + $item.Name)
}
foreach ($item in $drop) {
  Write-Output ("Borrado:    " + $item.Name)
  Remove-Item $item.FullName -Force
  $sig = "$($item.FullName).sig"
  if (Test-Path $sig) { Remove-Item $sig -Force }
}
