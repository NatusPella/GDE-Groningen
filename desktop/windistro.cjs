// Which Windows build is this (ADR 0061)? The release ships three: an installer (NSIS), a zip with the unpacked app and
// the old portable exe. The new-version notice (ADR 0058, game/js/updatecheck.js) links to the same kind of file the player
// already uses, so a zip player gets a zip and a portable player a portable.
//   'setup'    installed by the NSIS installer: its uninstaller sits next to the exe
//   'portable' started from the portable exe: its stub sets PORTABLE_EXECUTABLE_FILE before it starts the unpacked app
//   'zip'      any other packaged Windows app (unpacked from the zip, or win-unpacked)
//   null       not Windows, or a development run (electron . / electron.exe with a stage)
const path = require('path');
const fs = require('fs');

const UNINSTALLER = 'Uninstall GDE Groningen.exe'; // electron-builder: `Uninstall ${productFilename}.exe`

function windowsDistro({ platform = process.platform, env = process.env, execPath = process.execPath, packaged = false, exists = fs.existsSync } = {}) {
  if (platform !== 'win32' || !packaged) return null;
  if (env && env.PORTABLE_EXECUTABLE_FILE) return 'portable';
  try { if (exists(path.win32.join(path.win32.dirname(execPath), UNINSTALLER))) return 'setup'; } catch (e) { /* treat as zip */ }
  return 'zip';
}

module.exports = { windowsDistro, UNINSTALLER };
