<#
.SYNOPSIS
  Publica Nova Board en GitHub Releases: sube de versión, compila firmado,
  genera latest.json con la firma real y crea/actualiza el release.

USO
  .\scripts\release.ps1 -NewVersion 1.6.0
  .\scripts\release.ps1 -SkipBuild              # reutiliza los artefactos ya compilados
  .\scripts\release.ps1 -NoUpload               # solo prepara latest.json y los archivos

Requiere: GitHub CLI autenticado (gh auth login) y tauri-updater.key en la raíz.
#>
param(
  [string]$NewVersion,
  [string]$Repo = 'DM-droid-afk/nova-board',
  [string]$KeyPath = 'tauri-updater.key',
  [string]$NotesFile,
  [switch]$SkipBuild,
  [switch]$NoUpload
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root

function Write-Step([string]$message) {
  Write-Host "`n==> $message" -ForegroundColor Cyan
}

function Replace-First([string]$path, [string]$pattern, [string]$newValue, [int]$count = 1) {
  $text = Get-Content -Raw -LiteralPath $path
  $script:seen = 0
  $updated = [regex]::Replace($text, $pattern, {
      param($match)
      $script:seen++
      if ($script:seen -le $count) {
        $match.Groups[1].Value + '"' + $newValue + '"'
      } else {
        $match.Value
      }
    })
  if ($updated -eq $text) { throw "No se pudo actualizar $path (patrón: $pattern)" }
  # UTF-8 sin BOM para no alterar el formato de los archivos.
  $encoding = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($path, $updated, $encoding)
}

function Update-VersionFiles([string]$version) {
  Write-Step "Subiendo versión a $version en los archivos de configuración"
  $confPath = Join-Path $root 'src-tauri\tauri.conf.json'
  $current = (Get-Content -Raw -LiteralPath $confPath | ConvertFrom-Json).version
  $oldEsc = [regex]::Escape($current)

  Replace-First (Join-Path $root 'package.json') ('(?m)("version"\s*:\s*)"' + $oldEsc + '"') $version
  Replace-First (Join-Path $root 'package-lock.json') ('(?m)("version"\s*:\s*)"' + $oldEsc + '"') $version 2
  Replace-First $confPath ('(?m)("version"\s*:\s*)"' + $oldEsc + '"') $version
  Replace-First (Join-Path $root 'src-tauri\Cargo.toml') ('(?m)^(version\s*=\s*)"' + $oldEsc + '"') $version
  Replace-First (Join-Path $root 'src-tauri\Cargo.lock') ('(?m)^(name\s*=\s*"nova-board"\r?\nversion\s*=\s*)"' + $oldEsc + '"') $version
}

if ($NewVersion) {
  if ($NewVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'La versión debe tener el formato X.Y.Z' }
  Update-VersionFiles $NewVersion
}

$version = (Get-Content -Raw -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') | ConvertFrom-Json).version
$tag = "v$version"
if (-not $NotesFile) { $NotesFile = Join-Path $root "RELEASE_NOTES_$version.txt" }
if (-not (Test-Path -LiteralPath $NotesFile)) {
  throw "No existe el archivo de notas: $NotesFile"
}
$notes = (Get-Content -Raw -LiteralPath $NotesFile).Trim()
$notesJson = ConvertTo-Json -InputObject $notes -Compress

if (-not $SkipBuild) {
  Write-Step "Compilando e instaladores firmados ($version)"
  if (-not (Test-Path -LiteralPath (Join-Path $root $KeyPath))) {
    throw "No se encontró la clave privada: $KeyPath"
  }
  $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw -LiteralPath (Join-Path $root $KeyPath)
  npm run tauri build
  if ($LASTEXITCODE -ne 0) { throw "La compilación falló (código $LASTEXITCODE)" }
}

$bundleNsis = Join-Path $root 'src-tauri\target\release\bundle\nsis'
$bundleMsi  = Join-Path $root 'src-tauri\target\release\bundle\msi'
$exe = Join-Path $bundleNsis "Nova Board_${version}_x64-setup.exe"
$sig = Join-Path $bundleNsis "Nova Board_${version}_x64-setup.exe.sig"
$msi = Join-Path $bundleMsi "Nova Board_${version}_x64_en-US.msi"
foreach ($file in @($exe, $sig, $msi)) {
  if (-not (Test-Path -LiteralPath $file)) { throw "Falta el artefacto: $file" }
}

Write-Step 'Generando latest.json con la firma del instalador'
$signature = (Get-Content -Raw -LiteralPath $sig).Trim()
$pubDate = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
$latest = @"
{
  "version": "$version",
  "notes": $notesJson,
  "pub_date": "$pubDate",
  "platforms": {
    "windows-x86_64": {
      "signature": "$signature",
      "url": "https://github.com/$Repo/releases/latest/download/Nova.Board_${version}_x64-setup.exe"
    }
  }
}
"@
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $root 'latest.json'), $latest, $encoding)
$null = Get-Content -Raw -LiteralPath (Join-Path $root 'latest.json') | ConvertFrom-Json

# GitHub renombra los espacios de los assets a puntos; preparamos copias con
# esos nombres para que las URLs del manifest coincidan exactamente.
$stage = Join-Path ([System.IO.Path]::GetTempPath()) "nova-release-$version"
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item -LiteralPath $exe (Join-Path $stage "Nova.Board_${version}_x64-setup.exe") -Force
Copy-Item -LiteralPath $msi (Join-Path $stage "Nova.Board_${version}_x64_en-US.msi") -Force
Copy-Item -LiteralPath (Join-Path $root 'latest.json') (Join-Path $stage 'latest.json') -Force

if ($NoUpload) {
  Write-Step "Listo. Archivos preparados en: $stage"
  return
}

Write-Step "Publicando el release $tag en $Repo"
$ghArgs = @('release', 'view', $tag, '-R', $Repo)
& gh @ghArgs 2>$null | Out-Null
$assets = @(
  (Join-Path $stage 'latest.json'),
  (Join-Path $stage "Nova.Board_${version}_x64-setup.exe"),
  (Join-Path $stage "Nova.Board_${version}_x64_en-US.msi")
)
if ($LASTEXITCODE -eq 0) {
  & gh release upload $tag -R $Repo --clobber @assets
} else {
  & gh release create $tag -R $Repo --title "Nova Board v$version" --notes-file $NotesFile @assets
}
if ($LASTEXITCODE -ne 0) { throw "GitHub CLI falló (código $LASTEXITCODE)" }

Write-Step 'Verificando las URLs públicas'
$base = "https://github.com/$Repo/releases/latest/download"
foreach ($name in @('latest.json', "Nova.Board_${version}_x64-setup.exe")) {
  $code = & curl.exe -sS -L -o NUL -w '%{http_code}' "$base/$name"
  if ($code -ne '200') { throw "La URL no responde 200: $base/$name (código $code)" }
  Write-Host "  200  $name" -ForegroundColor Green
}

Write-Step "Publicado: https://github.com/$Repo/releases/tag/$tag"
