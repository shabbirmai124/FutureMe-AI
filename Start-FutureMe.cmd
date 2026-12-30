@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo Node.js 24 or later is required. Check node --version.
  pause
  exit /b 1
)
if not exist "dist\FutureMe.cjs" if not exist "FutureMe.cjs" if exist "scripts\build.mjs" (
  node.exe scripts\build.mjs --offline
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
set "APP=dist\FutureMe.cjs"
if not exist "%APP%" set "APP=FutureMe.cjs"
if not exist "%APP%" (
  echo Download FutureMe.cjs next to this file or run npm ci and npm run build in the source project.
  pause
  exit /b 1
)
if /I "%~1"=="--headless" (
  node.exe "%APP%" --sandbox
  if errorlevel 1 exit /b 1
  exit /b 0
)
node.exe "%APP%" --open --sandbox
if errorlevel 1 pause
