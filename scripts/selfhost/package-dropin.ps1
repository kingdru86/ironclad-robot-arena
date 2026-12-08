param(
  [Parameter(Mandatory=$true)][string]$SourceFolder,
  [Parameter(Mandatory=$true)][string]$OutputZip
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourceFolder).Path
$output = [System.IO.Path]::GetFullPath($OutputZip)
if (-not (Test-Path -LiteralPath (Join-Path $source 'dist\standalone\server.js'))) {
  throw 'The source is not a built Ironclad folder release.'
}
if (-not (Test-Path -LiteralPath (Join-Path $source 'mysql\install-phpmyadmin.sql'))) {
  throw 'The MySQL installation file is missing.'
}
if (Test-Path -LiteralPath (Join-Path $source '.env')) {
  throw 'A private .env exists in the source folder. Remove it from the release source before packaging.'
}
if (Test-Path -LiteralPath $output) {
  throw 'The output ZIP already exists. Choose a new version name.'
}
if ($output.StartsWith($source + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Put the output ZIP outside the source folder.'
}
Push-Location -LiteralPath $source
try {
  $winRar = 'C:\Program Files\WinRAR\WinRAR.exe'
  if (Test-Path -LiteralPath $winRar) {
    $process = Start-Process -FilePath $winRar -ArgumentList @('a','-afzip','-m1','-r',('"' + $output + '"'),'.\*') -WorkingDirectory $source -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw "ZIP creation failed with exit code $($process.ExitCode)." }
  } else {
    & tar -a -cf $output .
    if ($LASTEXITCODE -ne 0) { throw "ZIP creation failed with exit code $LASTEXITCODE." }
  }
} finally {
  Pop-Location
}
$entries = & tar -tf $output
if ($LASTEXITCODE -ne 0 -or -not ($entries -match '^(\./)?dist/standalone/server\.js$')) {
  throw 'The ZIP layout could not be verified.'
}
if ($entries -match '^(\./)?\.env$') {
  throw 'The ZIP contains a private .env and must not be distributed.'
}
Write-Output "Drop-in release ready: $output"
