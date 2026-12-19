@echo off
rem GDE Groningen: dedicated server starten (Windows). Dubbelklik, of start dit vanuit een opdrachtprompt.
rem Runtime: eerst Node.js (versie 22 of nieuwer, nodejs.org), anders het geinstalleerde spel zelf (ELECTRON_RUN_AS_NODE).
rem Een eigen pad naar het spel: zet GDE_EXE (bijvoorbeeld set GDE_EXE=D:\Spel\GDE Groningen.exe).
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node --no-warnings server\gde-server.mjs %*
  goto :klaar
)
set "EXE=%GDE_EXE%"
if not defined EXE if exist "%LOCALAPPDATA%\Programs\GDE Groningen\GDE Groningen.exe" set "EXE=%LOCALAPPDATA%\Programs\GDE Groningen\GDE Groningen.exe"
if not defined EXE if exist "%ProgramFiles%\GDE Groningen\GDE Groningen.exe" set "EXE=%ProgramFiles%\GDE Groningen\GDE Groningen.exe"
if defined EXE (
  set ELECTRON_RUN_AS_NODE=1
  "%EXE%" --no-warnings server\gde-server.mjs %*
  goto :klaar
)
echo Er is geen Node.js gevonden en ook geen geinstalleerd spel.
echo Installeer Node.js 22 of nieuwer van https://nodejs.org of zet GDE_EXE op het pad van "GDE Groningen.exe".
exit /b 1
:klaar
endlocal
