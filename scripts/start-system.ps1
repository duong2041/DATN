param([switch]$SkipWorker)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $projectRoot '.runtime/logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$env:NODE_ENV = 'development'
$env:DB_SYNC = 'false'
$env:PORT = '5000'
$env:CLIENT_ADMIN_URL = 'http://localhost:3003'
$env:CLIENT_PUBLIC_URL = 'http://localhost:3001'
foreach ($key in @('DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_DIALECT','DB_TEST_NAME','WELCOME_EMAIL_ENABLED','FOLLOW_UP_EMAIL_ENABLED','FOLLOW_UP_EMAIL_TRANSPORT','FOLLOW_UP_EMAIL_DAYS_BEFORE','EMAIL_HOST','EMAIL_PORT','EMAIL_USER','EMAIL_PASS')) { Remove-Item -LiteralPath ('Env:' + $key) -ErrorAction SilentlyContinue }
if (-not (Get-NetTCPConnection -State Listen -LocalPort 5000 -ErrorAction SilentlyContinue)) {
 Start-Process -FilePath 'node' -ArgumentList @('index.js') -WorkingDirectory (Join-Path $projectRoot 'dentcare-api') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'main-backend.log') -RedirectStandardError (Join-Path $logDir 'main-backend-error.log')
}
$ready = $false
for ($attempt=0; $attempt -lt 30; $attempt++) { try { $health = Invoke-RestMethod 'http://localhost:5000/api/health'; if ($health.database.dialect -ne 'mysql' -or $health.database.name -ne 'dentcare_db') { throw 'Port 5000 is not the verified MySQL dentcare_db backend.' }; $ready=$true; break } catch { Start-Sleep -Milliseconds 500 } }
if (-not $ready) { throw 'Backend unavailable or wrong runtime database; inspect main-backend-error.log.' }
$env:VITE_API_URL = 'http://localhost:5000/api'
if (-not (Get-NetTCPConnection -State Listen -LocalPort 3003 -ErrorAction SilentlyContinue)) {
 Start-Process -FilePath 'node' -ArgumentList @('node_modules/vite/bin/vite.js','--port','3003','--strictPort','--host','localhost') -WorkingDirectory (Join-Path $projectRoot 'dentcare-admin') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'main-admin.log') -RedirectStandardError (Join-Path $logDir 'main-admin-error.log')
}
$env:VITE_API_URL = '/api'
$env:API_PROXY_TARGET = 'http://localhost:5000'
if (-not (Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction SilentlyContinue)) {
 Start-Process -FilePath 'node' -ArgumentList @('node_modules/vite/bin/vite.js','--port','3001','--strictPort','--host','localhost') -WorkingDirectory (Join-Path $projectRoot 'dentcare-web') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'main-public.log') -RedirectStandardError (Join-Path $logDir 'main-public-error.log')
}
Remove-Item Env:EXPO_PUBLIC_API_URL -ErrorAction SilentlyContinue
if (-not (Get-NetTCPConnection -State Listen -LocalPort 19006 -ErrorAction SilentlyContinue)) {
 Start-Process -FilePath 'node' -ArgumentList @('node_modules/expo/bin/cli','start','--web','--lan','--port','19006') -WorkingDirectory (Join-Path $projectRoot 'dentcare-mobile') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'main-mobile.log') -RedirectStandardError (Join-Path $logDir 'main-mobile-error.log')
}
Write-Output 'Runtime: MySQL localhost:3306/dentcare_db; no seeding or schema synchronization.'
Write-Output 'Admin: http://localhost:3003 | Public: http://localhost:3001 | Mobile: http://localhost:19006 | API: http://localhost:5000/api'
Write-Output 'Existing client processes are not restarted by this script. Use the verified main configuration when launching them.'

# Approved System Admin/follow-up deployment: in-app worker only.
$workerPath=Join-Path $projectRoot 'dentcare-api/scripts/system-worker.cjs'
if(-not $SkipWorker -and (Test-Path -LiteralPath $workerPath)){
 if(-not(Get-CimInstance Win32_Process | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine.Contains($workerPath)})){
  Start-Process -FilePath 'node' -ArgumentList @($workerPath) -WorkingDirectory (Join-Path $projectRoot 'dentcare-api') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'main-system-worker.log') -RedirectStandardError (Join-Path $logDir 'main-system-worker-error.log')
 }
}

# Explicitly enabled customer email is independent of the legacy -SkipWorker switch.
$customerEmailPath=Join-Path $projectRoot 'dentcare-api/scripts/follow-up-email-worker.cjs'
$mainEnvPath=Join-Path $projectRoot 'dentcare-api/.env'
$customerEmailEnabled=@(Get-Content -LiteralPath $mainEnvPath | Where-Object {$_ -match '^\s*(WELCOME_EMAIL_ENABLED|FOLLOW_UP_EMAIL_ENABLED)\s*=\s*["'']?true["'']?\s*(#.*)?$'}).Count -gt 0
if($customerEmailEnabled -and (Test-Path -LiteralPath $customerEmailPath)){
 if(-not(Get-CimInstance Win32_Process | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine -match 'follow-up-email-worker\.cjs'})){
  Start-Process -FilePath 'node' -ArgumentList @($customerEmailPath) -WorkingDirectory (Join-Path $projectRoot 'dentcare-api') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'customer-email-worker.log') -RedirectStandardError (Join-Path $logDir 'customer-email-worker-error.log')
 }
 Write-Output 'Customer email worker enabled by .env; legacy worker remains controlled by -SkipWorker.'
}
