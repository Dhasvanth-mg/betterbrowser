#!/bin/bash
# The Mac version of setup.ps1: install, test and check the desktop app.
set -e
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
npm ci
npm test
npm run smoke
