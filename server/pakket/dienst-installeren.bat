@echo off
rem GDE Groningen: de server bij het inloggen automatisch starten met de taakplanner (geen extra download nodig).
rem   dienst-installeren.bat            maakt de taak "GDE Server" (start bij het inloggen van deze gebruiker)
rem   dienst-installeren.bat verwijder  haalt de taak weg
setlocal
cd /d "%~dp0"
if /i "%1"=="verwijder" (
  schtasks /Delete /TN "GDE Server" /F
  goto :klaar
)
schtasks /Create /TN "GDE Server" /TR "\"%~dp0start-server.bat\"" /SC ONLOGON /RL LIMITED /F
echo.
echo De taak "GDE Server" staat klaar. Starten zonder opnieuw in te loggen: schtasks /Run /TN "GDE Server"
echo Stoppen: schtasks /End /TN "GDE Server"
:klaar
endlocal
