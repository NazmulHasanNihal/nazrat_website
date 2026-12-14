param(
  [string]$Message = "",
  [switch]$SkipChecks,
  [switch]$DeploySupabaseNow
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$FrontendDir = Join-Path $RepoRoot "frontend"

Write-Host "`n=== NAZRAT Auto-Deploy Pipeline ===" -ForegroundColor Cyan

if (-not $SkipChecks) {
  Write-Host "[1/4] Running Vitest unit tests..." -ForegroundColor Yellow
  Push-Location $FrontendDir
  try {
    npx vitest run
    if ($LASTEXITCODE -ne 0) { throw "Vitest failed. Fix failing tests before deploying." }

    Write-Host "[2/4] Running Astro check..." -ForegroundColor Yellow
    npx astro check
    if ($LASTEXITCODE -ne 0) { throw "Astro check failed. Fix errors before deploying." }
  } finally {
    Pop-Location
  }
}

Push-Location $RepoRoot
try {
  $gitName = git config --get user.name
  $gitEmail = git config --get user.email
  if (-not $gitName -or -not $gitEmail) {
    throw "Git user.name or user.email is not configured. Run: git config user.name 'Your Name' ; git config user.email 'you@example.com'"
  }

  $changes = git status --porcelain
  if ($changes) {
    if (-not $Message) {
      $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"
      $Message = "chore: update nazrat storefront & erp ($timestamp)"
    }
    Write-Host "[3/4] Staging & committing changes..." -ForegroundColor Yellow
    git add -A
    git commit -m $Message
    if ($LASTEXITCODE -ne 0) { throw "Git commit failed." }
  } else {
    Write-Host "[3/4] Working tree clean; pushing existing commits..." -ForegroundColor Yellow
  }

  Write-Host "[4/4] Pushing to origin/main (triggers Vercel + GitHub Actions)..." -ForegroundColor Yellow
  git push origin main
  if ($LASTEXITCODE -ne 0) { throw "Git push failed." }

  if ($DeploySupabaseNow) {
    $projectRef = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF } else { "hnehrjejdpnmbhsjkhot" }
    Write-Host "[Bonus] Deploying Supabase Edge Functions to $projectRef..." -ForegroundColor Yellow
    $fns = @("create-order", "execute-bkash", "recover-abandoned-carts", "send-order-email", "sync-algolia", "delete-account")
    foreach ($fn in $fns) {
      npx --yes supabase functions deploy $fn --project-ref $projectRef
      if ($LASTEXITCODE -ne 0) { throw "Failed to deploy Supabase function: $fn" }
    }
  }

  Write-Host "`nDONE: Changes pushed to main. Vercel + GitHub Actions will auto-deploy!" -ForegroundColor Green
} finally {
  Pop-Location
}
