param(
  [string]$Endpoint = '/api/builds?serverId=vanguard',
  [ValidateSet('GET', 'POST')][string]$Method = 'GET',
  [string]$BodyFile,
  [string]$PasswordFile
)

$ErrorActionPreference = 'Stop'
$origin = 'https://ironclad-robot-arena.drewpeters1986.chatgpt.site'
$base = [Uri]$origin
if (-not $Endpoint.StartsWith('/api/') -or $Endpoint.StartsWith('//') -or $Endpoint.Contains('\')) {
  throw 'Endpoint must be a relative /api/ path on the Ironclad Site.'
}
$target = [Uri]::new($base, $Endpoint)
if ($target.GetLeftPart([UriPartial]::Authority) -ne $origin) {
  throw 'Endpoint must stay on the Ironclad Site.'
}
if ($Method -eq 'POST' -and -not $BodyFile) { throw 'POST requires a JSON BodyFile.' }
if ($BodyFile -and $Method -ne 'POST') { throw 'BodyFile is only supported for POST.' }

if (-not $PasswordFile) { $PasswordFile = $env:IRONCLAD_QA_PASSWORD_FILE }
if (-not $PasswordFile) { $PasswordFile = Join-Path $PSScriptRoot '../qa/qa-account-password.dpapi' }
if (-not (Test-Path -LiteralPath $PasswordFile -PathType Leaf)) {
  throw 'Encrypted QA password file is missing. See docs/QA-ACCESS.md.'
}

$secure = (Get-Content -LiteralPath $PasswordFile -Raw).Trim() | ConvertTo-SecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $loginBody = @{ identifier = 'codexqa1129'; password = $password } | ConvertTo-Json -Compress
  $login = Invoke-WebRequest -Uri "$origin/api/credentials/login" -Method POST -ContentType 'application/json' `
    -Headers @{ Origin = $origin } -Body $loginBody -SessionVariable qaSession -SkipHttpErrorCheck -TimeoutSec 30
  if ($login.StatusCode -ne 200) { throw "QA login failed with HTTP $($login.StatusCode)." }

  $request = @{ Uri = $target.AbsoluteUri; Method = $Method; WebSession = $qaSession;
    Headers = @{ Origin = $origin }; SkipHttpErrorCheck = $true; TimeoutSec = 30 }
  if ($BodyFile) {
    $jsonBody = Get-Content -LiteralPath $BodyFile -Raw
    $null = $jsonBody | ConvertFrom-Json -ErrorAction Stop
    $request.ContentType = 'application/json'
    $request.Body = $jsonBody
  }
  $response = Invoke-WebRequest @request
  Write-Output "HTTP $($response.StatusCode)"
  if ($response.Content) { Write-Output $response.Content }
  if ($response.StatusCode -ge 400) { exit 1 }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Variable password,loginBody,qaSession -ErrorAction SilentlyContinue
}
