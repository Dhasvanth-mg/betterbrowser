$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
npm ci
if ($LASTEXITCODE) {throw "npm ci failed"}
npm test
if ($LASTEXITCODE) {throw "Tests failed"}
npm run smoke
if ($LASTEXITCODE) {throw "Electron smoke test failed"}
