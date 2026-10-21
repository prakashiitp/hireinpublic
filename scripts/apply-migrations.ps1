<#
.SYNOPSIS
  Applies every pending HireInPublic migration, in order.

.DESCRIPTION
  Resolves the connection string from, in order:
    1. -DatabaseUrl
    2. the DATABASE_URL environment variable
    3. a DATABASE_URL= line in .env.local

  The value is never printed. Applied migrations are recorded in
  supabase_migrations.schema_migrations (the same schema name the Supabase CLI
  uses, which PostgREST does not expose), so re-running the script only applies
  what is still pending.

  Do NOT point this at production without a backup first.

.PARAMETER DatabaseUrl
  Postgres connection string, for example a Supabase session-pooler URI.

.PARAMETER RunTests
  Also run the SQL security suites (m4_rls.sql, m5_rls.sql, m6_rls.sql).
  All suites are transactional and roll back. m2_rls.sql is intentionally not
  included: it asserts the twelve-column M2 view and only runs on a database
  stopped at M1-M3.

.PARAMETER DryRun
  Print the plan without touching the database.

.EXAMPLE
  npm run db:apply

.EXAMPLE
  ./scripts/apply-migrations.ps1 -DatabaseUrl "postgresql://..." -RunTests
#>
param(
  [string]$DatabaseUrl = "",
  [switch]$RunTests,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$ledgerSchema = "supabase_migrations"
$ledgerTable = "$ledgerSchema.schema_migrations"

function Resolve-DatabaseUrl {
  param([string]$Explicit)

  if ($Explicit) { return $Explicit.Trim() }

  if ($env:DATABASE_URL) { return $env:DATABASE_URL.Trim() }

  $envFile = Join-Path $repoRoot ".env.local"

  if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
      if ($line -match '^\s*DATABASE_URL\s*=\s*(.+)$') {
        $value = $matches[1].Trim().Trim('"').Trim("'")
        if ($value) { return $value }
      }
    }
  }

  return ""
}

function Resolve-Psql {
  $command = Get-Command psql -ErrorAction SilentlyContinue

  if ($command) { return $command.Source }

  $candidates = @(
    "C:\Program Files\PostgreSQL\18\bin\psql.exe",
    "C:\Program Files\PostgreSQL\17\bin\psql.exe",
    "C:\Program Files\PostgreSQL\16\bin\psql.exe"
  )

  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) { return $candidate }
  }

  return ""
}

# psql writes NOTICEs to stderr. PowerShell would promote those to errors and
# abort the script, so every helper relaxes the preference locally and forwards
# the text. client_min_messages keeps expected "does not exist, skipping"
# notices quiet.
function Invoke-PsqlFile {
  param([Parameter(Mandatory)][string]$FilePath)

  $ErrorActionPreference = "Continue"
  & $script:psql $script:DatabaseUrl -v ON_ERROR_STOP=1 -q `
    -c "set client_min_messages to warning" `
    -f $FilePath 2>&1 |
    ForEach-Object { Write-Host $_ }

  return $LASTEXITCODE
}

function Invoke-PsqlCommand {
  param([Parameter(Mandatory)][string]$Sql)

  $ErrorActionPreference = "Continue"
  & $script:psql $script:DatabaseUrl -v ON_ERROR_STOP=1 -q `
    -c "set client_min_messages to warning" `
    -c $Sql 2>&1 |
    ForEach-Object { Write-Host $_ }

  return $LASTEXITCODE
}

function Get-PsqlScalar {
  param([Parameter(Mandatory)][string]$Sql)

  $ErrorActionPreference = "Continue"
  $output = & $script:psql $script:DatabaseUrl -v ON_ERROR_STOP=1 -t -A -q `
    -c "set client_min_messages to warning" `
    -c $Sql 2>&1

  if ($LASTEXITCODE -ne 0) {
    $output | ForEach-Object { Write-Host $_ }
    return $null
  }

  return (($output | Where-Object { $_ -is [string] } | Select-Object -Last 1) + "").Trim()
}

$DatabaseUrl = Resolve-DatabaseUrl -Explicit $DatabaseUrl

if (-not $DatabaseUrl -and -not $DryRun) {
  Write-Host "No database connection string found." -ForegroundColor Yellow
  Write-Host ""
  Write-Host "Set DATABASE_URL in .env.local (gitignored), for example:"
  Write-Host "  DATABASE_URL=postgresql://postgres.<project>:<password>@<host>:5432/postgres"
  Write-Host ""
  Write-Host "Use the Supabase dashboard's 'Connect' panel for the exact string,"
  Write-Host "then re-run: npm run db:apply"
  exit 1
}

$psql = Resolve-Psql

if (-not $psql -and -not $DryRun) {
  Write-Host "psql was not found. Install PostgreSQL client tools or add psql to PATH." -ForegroundColor Yellow
  exit 1
}

$migrations = Get-ChildItem (Join-Path $repoRoot "supabase\migrations\*.sql") | Sort-Object Name

if ($migrations.Count -eq 0) {
  Write-Host "No migration files found under supabase/migrations." -ForegroundColor Yellow
  exit 1
}

Write-Host "HireInPublic migrations" -ForegroundColor Cyan
Write-Host ("  psql:       " + $psql)
Write-Host ("  migrations: " + $migrations.Count)
Write-Host ""

if ($DryRun) {
  foreach ($migration in $migrations) {
    Write-Host ("  would check " + $migration.Name)
  }
  Write-Host ""
  Write-Host "Dry run complete. Nothing was applied." -ForegroundColor Green
  exit 0
}

$ledger = Invoke-PsqlCommand @"
create schema if not exists $ledgerSchema;
create table if not exists $ledgerTable (
  version text primary key,
  applied_at timestamptz not null default now()
);
"@

if ($ledger -ne 0) {
  Write-Host "Could not create the migration ledger." -ForegroundColor Red
  exit $ledger
}

$appliedCount = 0
$skippedCount = 0

foreach ($migration in $migrations) {
  $version = $migration.Name

  $already = Get-PsqlScalar "select 1 from $ledgerTable where version = '$version'"

  if ($null -eq $already) {
    Write-Host "Could not read the migration ledger." -ForegroundColor Red
    exit 1
  }

  if ($already -eq "1") {
    Write-Host ("Skipping " + $version + " (already applied)") -ForegroundColor DarkGray
    $skippedCount++
    continue
  }

  Write-Host ("Applying " + $version + " ...") -NoNewline
  $code = Invoke-PsqlFile -FilePath $migration.FullName

  if ($code -ne 0) {
    Write-Host " FAILED" -ForegroundColor Red
    Write-Host ""
    Write-Host "Migration halted. Fix the error above, then re-run; successfully" -ForegroundColor Yellow
    Write-Host "applied migrations have already been recorded and will be skipped." -ForegroundColor Yellow
    exit $code
  }

  $record = Invoke-PsqlCommand @"
insert into $ledgerTable (version) values ('$version')
on conflict (version) do nothing;
"@

  if ($record -ne 0) {
    Write-Host " applied, but could not record it in the ledger" -ForegroundColor Yellow
    exit $record
  }

  Write-Host " ok" -ForegroundColor Green
  $appliedCount++
}

Write-Host ""
Write-Host ("Applied " + $appliedCount + ", skipped " + $skippedCount + ".") -ForegroundColor Green

if (-not $RunTests) {
  Write-Host "Run the security suites with: npm run db:apply:verify"
  exit 0
}

$suites = @(
  "supabase\tests\m4_rls.sql",
  "supabase\tests\m5_rls.sql",
  "supabase\tests\m6_rls.sql"
)

Write-Host ""
Write-Host "Security suites" -ForegroundColor Cyan

foreach ($suite in $suites) {
  $path = Join-Path $repoRoot $suite

  if (-not (Test-Path $path)) { continue }

  Write-Host ("  " + (Split-Path -Leaf $suite) + " ...") -NoNewline
  $code = Invoke-PsqlFile -FilePath $path

  if ($code -ne 0) {
    Write-Host " FAILED" -ForegroundColor Red
    Write-Host "Run ROLLBACK; in that session before retrying." -ForegroundColor Yellow
    exit $code
  }

  Write-Host " ok" -ForegroundColor Green
}

Write-Host ""
Write-Host "Migrations and security suites passed." -ForegroundColor Green
