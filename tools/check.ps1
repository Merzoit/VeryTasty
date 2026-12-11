param([switch]$Build)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$python = Join-Path $root '.venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw 'Create .venv and install requirements/base.txt first.' }
function Invoke-Checked($Program, $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Check failed: $Program $Arguments" }
}
Push-Location (Join-Path $root 'apps/api')
$previousSettings = $env:DJANGO_SETTINGS_MODULE
try {
    $env:DJANGO_SETTINGS_MODULE = 'api.settings.local'
    Invoke-Checked $python @('manage.py', 'check')
    Invoke-Checked $python @('manage.py', 'makemigrations', '--check', '--dry-run')
    Invoke-Checked $python @('manage.py', 'test', 'apps.auth.test_browser_demo', 'apps.auth.test_demo_otp', 'apps.orders.test_delivery_zones', '--noinput')
} finally {
    $env:DJANGO_SETTINGS_MODULE = $previousSettings
    Pop-Location
}
Push-Location (Join-Path $root 'apps/web')
try {
    Invoke-Checked 'node' @('node_modules/typescript/bin/tsc', '--noEmit', '--incremental', 'false')
    if ($Build) { Invoke-Checked 'node' @('node_modules/next/dist/bin/next', 'build') }
} finally { Pop-Location }
Write-Output 'All requested checks passed.'
