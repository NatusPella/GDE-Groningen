@echo off
rem GDE Groningen: de server bij het inloggen automatisch starten met de taakplanner.
rem   dienst-installeren.cmd            maakt de taak "GDE Server"
rem   dienst-installeren.cmd verwijder  haalt de taak weg
setlocal
cd /d "%~dp0"
if /i "%1"=="verwijder" (
  schtasks /Delete /TN "GDE Server" /F
  goto :klaar
)
schtasks /Create /TN "GDE Server" /TR "\"%~dp0start-server.cmd\"" /SC ONLOGON /RL LIMITED /F
echo Starten zonder opnieuw in te loggen: schtasks /Run /TN "GDE Server"
echo Stoppen: schtasks /End /TN "GDE Server"
:klaar
endlocal
