@echo off
rem VR-proef op de pc: dubbelklik, met de Quest al verbonden. Uitleg: godot\VR.md
pwsh -NoProfile -ExecutionPolicy Bypass -File "%~dp0vr_pc.ps1" %*
if errorlevel 1 pause
