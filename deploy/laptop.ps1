#requires -Version 7.0
<#
 Runs Fusion from its packaged images on this laptop, the way it will run on the server (B-547), at
 http://fusion.localhost, beside the normal development setup and never touching its data.
   pwsh -File deploy/laptop.ps1 -Settings    # new keys and passwords in deploy/settings.env (git-ignored); once
   pwsh -File deploy/laptop.ps1 -Build       # the images, one at a time; -Only shell,gateway for some
   pwsh -File deploy/laptop.ps1 -Owner laptop       # you type the administrator's password and the people's; once
   pwsh -File deploy/laptop.ps1 -PutBack laptop     # its data becomes the demo's companies again (data/live-set.mjs)
   pwsh -File deploy/laptop.ps1 -Up          # start everything and wait until it answers
   pwsh -File deploy/laptop.ps1 -Down        # stop; its data stays
 -Owner and -PutBack do the same to the live server when given its address instead of "laptop".
#>
param([switch]$Settings, [switch]$Build, [string]$Owner, [string]$PutBack, [switch]$Up, [switch]$Down, [string[]]$Only)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$settingsFile = Join-Path $PSScriptRoot 'settings.env'

function Invoke-Compose { & docker compose -f "$PSScriptRoot/compose.yml" --env-file $settingsFile @args; if ($LASTEXITCODE) { throw "docker compose $($args[0]) failed" } }
function New-Secret { [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant() }

if ($Settings) {
    if (Test-Path $settingsFile) { throw 'deploy/settings.env exists. Its database password belongs to the existing database, so it is never replaced.' }
    & git -C $repo check-ignore -q $settingsFile
    if ($LASTEXITCODE) { throw 'deploy/settings.env is not ignored by git; refusing to write keys there.' }
    $rsa = [Security.Cryptography.RSA]::Create(2048)
    $models = (Join-Path $env:LOCALAPPDATA 'Fusion\models\multilingual-e5-small') -replace '\\', '/'
    @(
        'SCHEME=http'
        'FUSION_HOST=fusion.localhost'
        'LISTEN=127.0.0.1'
        'RESTART=no'
        'MAIL_LOGIN='
        "MODEL_DIR=$models"
        "DB_PASSWORD=$(New-Secret)"
        "INTERNAL_KEY=$(New-Secret)"
        "COREHR_UNSUBSCRIBE_KEY=$(New-Secret)"
        "PERFORMANCE_UNSUBSCRIBE_KEY=$(New-Secret)"
        "JWT_PRIVATE_KEY=$([Convert]::ToBase64String($rsa.ExportPkcs8PrivateKey()))"
        "JWT_PUBLIC_KEY=$([Convert]::ToBase64String($rsa.ExportSubjectPublicKeyInfo()))"
    ) | Set-Content $settingsFile
    Write-Host 'Wrote deploy/settings.env.'
}

if (-not (Test-Path $settingsFile)) { throw 'Run deploy/laptop.ps1 -Settings first.' }
# The AI keys stay in this user's variables, as for the development setup.
foreach ($name in 'GEMINI_API_KEY', 'GROQ_API_KEY') { Set-Item "env:$name" ([Environment]::GetEnvironmentVariable($name, 'User') ?? '') }

if ($Build) {
    # One at a time: two builds at once don't fit in this machine's memory.
    foreach ($image in $Only ? $Only : @('gateway', 'identity', 'corehr', 'performance', 'assistant', 'shell', 'core-app', 'performance-app', 'platform-app', 'front')) {
        Write-Host "== $image" -ForegroundColor Cyan
        Invoke-Compose build --progress plain $image
    }
}

# Runs one of deploy's scripts where Fusion is: on the server, or here with Git's bash. Its input comes from the pipeline.
function Invoke-There([string]$Where, [string]$Script, [string[]]$Arguments) {
    if ($Where -eq 'laptop') {
        $env:MSYS_NO_PATHCONV = '1'
        $input | & "$env:ProgramFiles\Git\bin\bash.exe" "$PSScriptRoot/$Script" @Arguments
    }
    else { $input | & ssh $Where "bash /srv/fusion/deploy/$Script $Arguments" }
    if ($LASTEXITCODE) { throw "$Script stopped" }
}

if ($Owner) {
    function Read-Twice([string]$What) {
        while ($true) {
            $first = Read-Host "$What (10 or more characters, a letter and a number)" -MaskInput
            if ($first -eq (Read-Host 'The same again' -MaskInput)) { return $first }
            Write-Host 'They differ. Try again.' -ForegroundColor Yellow
        }
    }
    $administrator = Read-Twice "New password for the platform administrator"
    $people = Read-Twice "New password shared by the demo's people"
    $keys = foreach ($name in 'GEMINI_API_KEY', 'GROQ_API_KEY') { [Environment]::GetEnvironmentVariable($name, 'User') ?? '' }
    if (($keys -ne '').Count -and (Read-Host "Also send this laptop's Gemini and Groq keys to ${Owner}? [y/N]") -ne 'y') { $keys = '', '' }
    @($administrator, $people) + $keys | Invoke-There $Owner 'owner.sh' 'admin@fusionhr.app'
}

if ($PutBack) {
    $pack = "$repo/.local-docs/agents/data/demo-presets/.work/live"
    if (-not (Test-Path "$pack/evidence.tar")) { throw 'Nothing to send yet: node .local-docs/agents/data/live-set.mjs' }
    Write-Host "== sending to $PutBack"
    if ($PutBack -eq 'laptop') { Remove-Item "$PSScriptRoot/incoming" -Recurse -ErrorAction Ignore; Copy-Item $pack "$PSScriptRoot/incoming" -Recurse }
    else {
        & ssh $PutBack 'umask 077; rm -rf /srv/fusion/deploy/incoming; mkdir /srv/fusion/deploy/incoming'
        if ($LASTEXITCODE) { throw 'the server did not answer' }
        & scp -q @(Get-ChildItem $pack | ForEach-Object FullName) "${PutBack}:/srv/fusion/deploy/incoming/"
        if ($LASTEXITCODE) { throw 'sending failed' }
    }
    $null | Invoke-There $PutBack 'restore.sh'
}

if ($Up) { Invoke-Compose up -d --no-build --wait; Write-Host 'Landing page: http://fusion.localhost   Fusion: http://app.fusion.localhost   Inbox: http://mail.fusion.localhost' -ForegroundColor Green }
if ($Down) { Invoke-Compose down }
