# PowerShell Script to Create All Files with Content
# Save this as setup-all-files.ps1 and run it

# Ensure we're in the right directory
if (!(Test-Path "cf_ai_chatbot")) {
    New-Item -ItemType Directory -Force -Path cf_ai_chatbot
}
Set-Location cf_ai_chatbot

# Create directories
New-Item -ItemType Directory -Force -Path pages, workers, utils | Out-Null

Write-Host "Creating files with content..." -ForegroundColor Green

# package.json
@'
{
  "name": "cf_ai_chatbot",
  "version": "1.0.0",
  "description": "AI-powered chatbot using Cloudflare Workers AI with Llama 3.3",
  "main": "workers/worker.js",
  "type": "module",
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy"
  },
  "keywords": ["cloudflare", "workers", "ai", "chatbot"],
  "author": "",
  "license": "MIT",
  "devDependencies": {
    "wrangler": "^3.82.0"
  }
}
'@ | Out-File -FilePath "package.json" -Encoding utf8

# wrangler.toml
@'
name = "cf_ai_chatbot"
main = "workers/worker.js"
compatibility_date = "2025-10-04"

[assets]
directory = "./pages"
binding = "ASSETS"

[ai]
binding = "AI"
'@ | Out-File -FilePath "wrangler.toml" -Encoding utf8

# .gitignore
@'
node_modules/
.wrangler/
dist/
.env
.dev.vars
'@ | Out-File -FilePath ".gitignore" -Encoding utf8

Write-Host "✓ Configuration files created" -ForegroundColor Green
Write-Host "Now copy the remaining code from the artifacts manually" -ForegroundColor Yellow
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Copy code from artifacts into these files:" -ForegroundColor White
Write-Host "   - workers/worker.js" -ForegroundColor Gray
Write-Host "   - workers/workflow.js" -ForegroundColor Gray
Write-Host "   - workers/memory.js" -ForegroundColor Gray
Write-Host "   - pages/index.html" -ForegroundColor Gray
Write-Host "   - pages/chat.js" -ForegroundColor Gray
Write-Host "   - pages/chat.css" -ForegroundColor Gray
Write-Host "   - utils/helpers.js" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Run: npm install" -ForegroundColor White
Write-Host "3. Run: wrangler dev" -ForegroundColor White
