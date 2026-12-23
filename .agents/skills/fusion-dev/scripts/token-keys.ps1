#requires -Version 7.0
<#
 The key pair user tokens are signed with (B-827), written to the git-ignored appsettings.Development.json files:
 the private key to Identity only, the public key to every other service.
   pwsh -File <skill>/scripts/token-keys.ps1          # keeps Identity's key if it has one, and gives the others its public half
   pwsh -File <skill>/scripts/token-keys.ps1 -New     # a new pair; restart every backend together after it
 Prints no key. Services read their key at start.
#>
param([switch]$New)

$ErrorActionPreference = 'Stop'
$Repo = $PSScriptRoot
while ($Repo -and -not (Test-Path (Join-Path $Repo 'AGENTS.md'))) { $Repo = Split-Path -Parent $Repo }
if (-not $Repo) { throw 'Could not locate the Fusion repo root (no AGENTS.md above this script).' }

function Get-SettingsPath([string]$Service) { Join-Path $Repo "Backend/EY.HRPlatform.$Service/appsettings.Development.json" }

# Edits the one line, so the rest of a hand-kept file stays as it is.
function Set-JwtValue([string]$Service, [string]$Name, [string]$Value) {
    $path = Get-SettingsPath $Service
    & git -C $Repo check-ignore -q $path
    if ($LASTEXITCODE -ne 0) { throw "$path is not ignored by git; refusing to write a key there." }
    $text = (Test-Path $path) ? (Get-Content $path -Raw) : "{`n}`n"
    $line = "`"$Name`": `"$Value`""
    if ($text -match "`"$Name`"\s*:\s*`"[^`"]*`"") { $text = [regex]::Replace($text, "`"$Name`"\s*:\s*`"[^`"]*`"", $line) }
    elseif ($text -match '"Jwt"\s*:\s*\{') { $text = ([regex]'"Jwt"\s*:\s*\{').Replace($text, "`"Jwt`": {`n    $line,", 1) }
    else {
        $comma = ($text -match '^\s*\{\s*\}\s*$') ? '' : ','
        $text = ([regex]'\{').Replace($text, "{`n  `"Jwt`": {`n    $line`n  }$comma", 1)
    }
    $null = $text | ConvertFrom-Json   # never leave a file the service can't read
    Set-Content $path $text -NoNewline
    Write-Host "  $Service  $Name"
}

$rsa = [Security.Cryptography.RSA]::Create(2048)
$identity = Get-SettingsPath 'Identity'
$current = (Test-Path $identity) ? (Get-Content $identity -Raw | ConvertFrom-Json).Jwt.PrivateKey : $null
if ($current -and -not $New) {
    $read = 0
    $rsa.ImportPkcs8PrivateKey([Convert]::FromBase64String($current), [ref]$read)
} else {
    Set-JwtValue 'Identity' 'PrivateKey' ([Convert]::ToBase64String($rsa.ExportPkcs8PrivateKey()))
}
$public = [Convert]::ToBase64String($rsa.ExportSubjectPublicKeyInfo())
foreach ($service in 'Gateway', 'CoreHR', 'Performance', 'Assistant', 'Interview', 'Training') { Set-JwtValue $service 'PublicKey' $public }
Write-Host 'Done. Restart the backends together: stack.ps1 -Force -Only Gateway,Identity,CoreHR,Performance,Assistant'
