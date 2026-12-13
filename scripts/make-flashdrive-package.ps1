<#
  BPOReady - Flash Drive Package Builder
  --------------------------------------
  Builds a clean, ready-to-copy folder containing:
    1_Program      -> source code only (NO node_modules, NO backend/vendor, NO .git, NO .env, NO dist, NO logs)
    2_Database     -> fresh PostgreSQL export of the local "bpoready" database
    3_Manuscript   -> empty folder + note (drop your .docx/.pdf here)
    README.txt     -> step-by-step setup guide (opens in Notepad)

  Usage (PowerShell, from the repo root):
    powershell -ExecutionPolicy Bypass -File .\scripts\make-flashdrive-package.ps1
    powershell -ExecutionPolicy Bypass -File .\scripts\make-flashdrive-package.ps1 -OutDir "E:\BPOReady"

  If -OutDir is a flash drive letter folder (e.g. E:\BPOReady) the package is built directly onto it.
#>
param(
  [string]$OutDir = (Join-Path (Split-Path $PSScriptRoot -Parent | Split-Path -Parent) "BPOReady-FlashDrive"),
  [string]$PgBin  = "C:\Program Files\PostgreSQL\17\bin"
)

$ErrorActionPreference = "Stop"
$repo = Split-Path $PSScriptRoot -Parent

Write-Host "Repo   : $repo"
Write-Host "Output : $OutDir"

# ---- 0. Fresh output folder ------------------------------------------------
if (Test-Path $OutDir) { Remove-Item $OutDir -Recurse -Force }
$program = Join-Path $OutDir "1_Program\BPOReady"
$db      = Join-Path $OutDir "2_Database"
$ms      = Join-Path $OutDir "3_Manuscript"
New-Item -ItemType Directory -Force $program, $db, $ms | Out-Null

# ---- 1. Program (source only) ----------------------------------------------
Write-Host "`n[1/4] Copying program source (skipping node_modules, vendor, .git, dist, .env, logs)..."
robocopy $repo $program /E /NFL /NDL /NJH /NJS /NP `
  /XD node_modules vendor dist .git .idea .vscode BPOReady-FlashDrive `
  /XF ".env" ".env.production" "*.log" "*.docx" ".phpunit.result.cache" | Out-Null
# robocopy exit codes 0-7 are success
if ($LASTEXITCODE -ge 8) { throw "robocopy failed with exit code $LASTEXITCODE" }

# Remove stale compiled views / logs that came along (Laravel regenerates them)
Get-ChildItem (Join-Path $program "backend\storage\framework\views") -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -ne ".gitignore" } | Remove-Item -Force
Get-ChildItem (Join-Path $program "backend\storage\logs") -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -ne ".gitignore" } | Remove-Item -Force

# ---- 2. Database export ----------------------------------------------------
Write-Host "[2/4] Exporting PostgreSQL database 'bpoready'..."
$envMap = @{}
Get-Content (Join-Path $repo "backend\.env") | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.*)$') { $envMap[$matches[1]] = $matches[2].Trim('"') }
}
$dbName = if ($envMap['DB_DATABASE']) { $envMap['DB_DATABASE'] } else { "bpoready" }
$dbUser = if ($envMap['DB_USERNAME']) { $envMap['DB_USERNAME'] } else { "postgres" }
$dbHost = if ($envMap['DB_HOST'])     { $envMap['DB_HOST'] }     else { "127.0.0.1" }
$dbPort = if ($envMap['DB_PORT'])     { $envMap['DB_PORT'] }     else { "5432" }

$sqlFile = Join-Path $db "bpoready_database.sql"
$env:PGPASSWORD = $envMap['DB_PASSWORD']
try {
  & (Join-Path $PgBin "pg_dump.exe") -h $dbHost -p $dbPort -U $dbUser -d $dbName `
      --no-owner --no-privileges --encoding=UTF8 -f $sqlFile
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit $LASTEXITCODE)" }
} finally {
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

# Also ship the clean schema-only file and ERD docs for reference
Copy-Item (Join-Path $repo "docs\BPOReady-postgresql-schema.sql") (Join-Path $db "schema_only_reference.sql") -ErrorAction SilentlyContinue

# ---- 3. Manuscript placeholder --------------------------------------------
Write-Host "[3/4] Creating manuscript folder..."
Set-Content -Path (Join-Path $ms "PUT_MANUSCRIPT_HERE.txt") -Encoding ASCII -Value @"
Copy the final thesis manuscript here (e.g. BPOReady_Manuscript.docx and BPOReady_Manuscript.pdf).
"@

# ---- 4. README.txt ---------------------------------------------------------
Write-Host "[4/4] Writing README.txt..."
$readme = @"
==============================================================================
 BPOReady - AI Speech Coaching and Assessment System
 FLASH DRIVE SETUP GUIDE (open with Notepad)
==============================================================================

WHAT IS ON THIS FLASH DRIVE
---------------------------
  1_Program\BPOReady     The system (React frontend + Laravel backend), source code only
  2_Database             bpoready_database.sql  = the full PostgreSQL database (tables + data)
  3_Manuscript           The thesis manuscript
  README.txt             This file

  NOTE: node_modules and backend\vendor are NOT included on purpose (they are
  hundreds of MB and are re-created automatically by the commands in STEP 3 and 4).
  The computer needs INTERNET for those two install commands.


STEP 0 - INSTALL THESE PROGRAMS FIRST (one time only)
-----------------------------------------------------
  1. Node.js 20 or newer (LTS)         https://nodejs.org
  2. PHP 8.3 or newer (we used 8.4)    https://windows.php.net/download   (Thread Safe, x64)
       - Add the PHP folder to the Windows PATH.
       - In php.ini, REMOVE the semicolon in front of these lines:
            extension=pdo_pgsql
            extension=pgsql
            extension=curl
            extension=mbstring
            extension=openssl
            extension=fileinfo
            extension=zip
  3. Composer 2.x                      https://getcomposer.org/download
  4. PostgreSQL 14 or newer (we used 17) https://www.postgresql.org/download/windows
       - Remember the password you set for the user "postgres".
  5. Google Chrome or Microsoft Edge   (needed for microphone + speech recognition)

  Check they work - open Command Prompt and type each, you should see a version:
        node -v        php -v        composer --version        psql --version


STEP 1 - COPY THE PROGRAM TO THE COMPUTER
-----------------------------------------
  Copy the folder   1_Program\BPOReady   to the computer, e.g.   C:\BPOReady
  (Do NOT run it directly from the flash drive - it is slow and node/composer need to write files.)


STEP 2 - RESTORE THE DATABASE
-----------------------------
  Option A - Command Prompt:
        cd /d "C:\Program Files\PostgreSQL\17\bin"
        psql -U postgres -c "CREATE DATABASE bpoready;"
        psql -U postgres -d bpoready -f "<FLASH DRIVE>:\2_Database\bpoready_database.sql"
     (type your postgres password when asked; change 17 to your installed version)

  Option B - pgAdmin 4:
        1. Right-click Databases > Create > Database...   name: bpoready  > Save
        2. Right-click the new "bpoready" database > Restore... or Query Tool
        3. Query Tool: open 2_Database\bpoready_database.sql  > press F5 (Execute)

  Check:   psql -U postgres -d bpoready -c "\dt"     (you should see about 18 tables)


STEP 3 - SET UP AND START THE BACKEND (Laravel, port 8000)
----------------------------------------------------------
  Open Command Prompt:
        cd /d C:\BPOReady\backend
        copy .env.example .env
        notepad .env

  In the .env that opens, set these lines (ADD any line that is missing), then save:
        DB_CONNECTION=pgsql
        DB_HOST=127.0.0.1
        DB_PORT=5432
        DB_DATABASE=bpoready
        DB_USERNAME=postgres
        DB_PASSWORD=<your postgres password>
        GEMINI_API_KEY=<the team's Google Gemini API key>

  Then run:
        composer install
        php artisan key:generate
        php artisan serve

  Leave this window OPEN. Test: open http://127.0.0.1:8000/api/paragraphs in a browser -
  you should see JSON text.


STEP 4 - SET UP AND START THE FRONTEND (React + Vite, port 5173)
----------------------------------------------------------------
  Open a SECOND Command Prompt:
        cd /d C:\BPOReady
        npm install
        npm run dev

  Then open   http://localhost:5173   in Chrome or Edge and allow the MICROPHONE when asked.
  (No frontend .env file is needed - it talks to http://127.0.0.1:8000 by default.)


DEFAULT ACCOUNTS
----------------
  Super Admin :  superadmin@bpoready.com     password: ____________ (write it here)
  Company Admin: admin@bpoready.com          password: ____________ (write it here)
  Applicants  :  register a new account from the Register page.


TROUBLESHOOTING
---------------
  "could not find driver"           -> enable extension=pdo_pgsql and extension=pgsql in php.ini, reopen the window.
  "password authentication failed"  -> DB_PASSWORD in backend\.env does not match your postgres password.
  Page loads but shows no data      -> the backend (STEP 3) is not running, or the DB was not restored (STEP 2).
  Port already in use               -> close the old window, or run: php artisan serve --port=8001
                                       (then create a file C:\BPOReady\.env with: VITE_API_URL=http://127.0.0.1:8001)
  No microphone / speech            -> use Chrome or Edge and click Allow on the microphone prompt.
  AI scoring not working            -> check GEMINI_API_KEY in backend\.env and that the PC has internet.


TO STOP THE SYSTEM
------------------
  Press Ctrl + C in both Command Prompt windows.
"@
Set-Content -Path (Join-Path $OutDir "README.txt") -Value ($readme -replace "`r?`n", "`r`n") -Encoding ASCII

# ---- Summary ---------------------------------------------------------------
$bytes = (Get-ChildItem $OutDir -Recurse -File | Measure-Object Length -Sum).Sum
Write-Host "`nDONE. Package size: $([math]::Round($bytes/1MB,1)) MB"
Write-Host "Folder: $OutDir"
