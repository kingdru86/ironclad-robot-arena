param(
  [switch]$Clear,
  [string]$PasswordFile = (Join-Path $PSScriptRoot '../qa/qa-account-password.dpapi')
)

$ErrorActionPreference = 'Stop'
if ($Clear) {
  Set-Clipboard -Value ''
  Write-Output 'Clipboard cleared.'
  exit 0
}
$secure = (Get-Content -LiteralPath $PasswordFile -Raw).Trim() | ConvertTo-SecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  Set-Clipboard -Value $password
  Write-Output 'QA password copied to the clipboard. Paste it into the Codex Personal vault, then run this script with -Clear.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Variable password -ErrorAction SilentlyContinue
}
