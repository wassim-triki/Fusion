#requires -Version 7.0
<#
 Runs Fusion from its packaged images on this laptop, the way it will run on the server (B-547), at
 http://fusion.localhost, beside the normal development setup and never touching its data.
   pwsh -File deploy/laptop.ps1 -Settings    # new keys and passwords in deploy/settings.env (git-ignored); once
   pwsh -File deploy/laptop.ps1 -Build       # the images, one at a time; -Only shell,gateway for some
   pwsh -File deploy/laptop.ps1 -CopyData    # replaces its databases, photos and evidence with a copy of the local ones
   pwsh -File deploy/laptop.ps1 -CopyTo ubuntu@<server>   # the same copy onto the live server, replacing its data
   pwsh -File deploy/laptop.ps1 -Up          # start everything and wait until it answers
   pwsh -File deploy/laptop.ps1 -Down        # stop; its data stays
#>
param([switch]$Settings, [switch]$Build, [switch]$CopyData, [string]$CopyTo, [switch]$Up, [switch]$Down, [string[]]$Only)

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

if ($CopyData -or $CopyTo) {
    $copy = Join-Path $env:LOCALAPPDATA 'Fusion\server-copy'
    New-Item -ItemType Directory -Force $copy | Out-Null
    $pgDump = Get-ChildItem 'C:/Program Files/PostgreSQL/*/bin/pg_dump.exe' | Sort-Object { [int]$_.Directory.Parent.Name } | Select-Object -Last 1
    $env:PGPASSWORD = $env:FUSION_PG_PASSWORD
    foreach ($database in 'hris_identity', 'hris_corehr', 'hris_performance') {
        Write-Host "== copying $database"
        & $pgDump -h localhost -U postgres -Fc --no-owner --no-privileges -f "$copy/$database.dump" $database
        if ($LASTEXITCODE) { throw "pg_dump $database failed" }
    }
    # Until they have a home of their own, both folders live beside the development build.
    $stores = foreach ($store in @('corehr', 'CoreHR', 'photo-store'), @('performance', 'Performance', 'evidence-store')) {
        $from = "$repo/Backend/EY.HRPlatform.$($store[1])/bin/Debug/net10.0/$($store[2])" -replace '\\', '/'
        if (Test-Path $from) { @{ Service = $store[0]; From = $from } } else { Write-Host "  no $($store[2]) here" }
    }
}

if ($CopyTo) {
    Write-Host "== sending to $CopyTo"
    & ssh $CopyTo 'umask 077; rm -rf /srv/fusion/deploy/incoming; mkdir /srv/fusion/deploy/incoming'
    if ($LASTEXITCODE) { throw 'the server did not answer' }
    & scp -qr @(Get-ChildItem "$copy/*.dump" | ForEach-Object FullName) @($stores.From) "${CopyTo}:/srv/fusion/deploy/incoming/"
    if ($LASTEXITCODE) { throw 'sending failed' }
    & ssh $CopyTo 'bash /srv/fusion/deploy/restore.sh'
    if ($LASTEXITCODE) { throw 'restoring on the server failed' }
}

if ($CopyData) {
    Invoke-Compose stop front shell gateway identity corehr performance assistant
    Invoke-Compose up -d --wait db
    foreach ($database in 'hris_identity', 'hris_corehr', 'hris_performance') {
        Write-Host "== restoring $database"
        Invoke-Compose exec -T db psql -U fusion -d postgres -qc "DROP DATABASE IF EXISTS $database WITH (FORCE)" -c "CREATE DATABASE $database"
        Invoke-Compose cp "$copy/$database.dump" "db:/tmp/$database.dump"
        Invoke-Compose exec -T db pg_restore -U fusion -d $database --no-owner --no-privileges --exit-on-error "/tmp/$database.dump"
        Invoke-Compose exec -T db rm "/tmp/$database.dump"
    }
    foreach ($store in $stores) {
        Invoke-Compose run --rm --no-deps --user root -v "$($store.From):/from:ro" --entrypoint sh $store.Service -c 'find /data -mindepth 1 -delete; cp -r /from/. /data/ && chown -R $APP_UID /data && find /data -type f | wc -l'
    }
}

if ($CopyData -or $CopyTo) { Remove-Item "$copy/*.dump" }   # they hold every account

if ($Up) { Invoke-Compose up -d --no-build --wait; Write-Host 'Landing page: http://fusion.localhost   Fusion: http://app.fusion.localhost   Inbox: http://mail.fusion.localhost' -ForegroundColor Green }
if ($Down) { Invoke-Compose down }
