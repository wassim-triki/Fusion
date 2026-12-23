#requires -Version 7.0
<#
 How many requests went to an AI provider on a day, and from where (B-824). Reads the file every backend started by
 stack.ps1 writes one line per request to: time, service, feature, provider, how it ended.
   pwsh -File <skill>/scripts/ai-requests.ps1 [-Day 2026-12-22]
#>
param([string]$Day = (Get-Date -Format 'yyyy-MM-dd'))

$Repo = $PSScriptRoot
while ($Repo -and -not (Test-Path (Join-Path $Repo 'AGENTS.md'))) { $Repo = Split-Path -Parent $Repo }
$file = Join-Path $Repo '.local-docs/agents/.work/logs/ai-requests.tsv'
$rows = if (Test-Path $file) {
    Import-Csv $file -Delimiter "`t" -Header Time, Service, Feature, Provider, Outcome | Where-Object { $_.Time.StartsWith($Day) }
}
Write-Host "$(@($rows).Count) AI requests on $Day"
$rows | Group-Object Provider, Service, Feature, Outcome | Sort-Object Count -Descending |
    ForEach-Object { Write-Host ("  {0,4}  {1}" -f $_.Count, $_.Name) }
