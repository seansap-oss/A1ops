# A1Ops Windows PowerShell Setup Script
# Target Folder: D:\Oneapp Ai assistant
# GitHub Repo:   https://github.com/seansap-oss/A1ops

$TargetDir = "D:\Oneapp Ai assistant"
$RepoUrl   = "https://github.com/seansap-oss/A1ops.git"

Write-Host "=== A1Ops Setup Script ===" -ForegroundColor Cyan

if (!(Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
    Write-Host "Created folder: $TargetDir" -ForegroundColor Green
}

Set-Location $TargetDir

if (!(Test-Path ".git")) {
    git init
    git branch -M main
    git remote add origin $RepoUrl
    Write-Host "Initialized Git and linked remote: $RepoUrl" -ForegroundColor Green
} else {
    Write-Host "Git repository already initialized." -ForegroundColor Yellow
}

Write-Host "`nChecking Node.js..." -ForegroundColor Cyan
node -v
npm -v

Write-Host "`nNext steps:" -ForegroundColor Green
Write-Host "1. Copy apps\api\.env.example to apps\api\.env and add your Supabase keys."
Write-Host "2. Run 'cd apps\api && npm install && npm run dev' in Terminal 1."
Write-Host "3. Run 'cd apps\web && npm install && npm run dev' in Terminal 2."
Write-Host "4. Push to GitHub: git add . ; git commit -m 'init: A1Ops scaffold' ; git push -u origin main"
