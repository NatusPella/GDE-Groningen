// P28 (B21, B22): wat de app-server (main.js serve) bij een leesfout teruggeeft, en de Nederlandse tekst bij een venster dat niet laadt.
// Alleen "bestaat niet" is een 404; een tijdelijke fout (EMFILE, EBUSY van een virusscanner, EIO) is een 503, zodat de tegelwinkel
// (tilestore.js) het opnieuw probeert in plaats van het pakket voorgoed kapot te noemen.
'use strict';

const NIET_AANWEZIG = new Set(['ENOENT', 'ENOTDIR', 'EISDIR', 'ENAMETOOLONG']);

function serveStatusVoor(err) {
  const code = err && err.code;
  return NIET_AANWEZIG.has(code) || !code ? 404 : 503;
}

function serveLogRegel(file, err) {
  return `serve leesfout ${err && err.code ? err.code : 'onbekend'} bij ${file}`;
}

const LAADFOUT_TEKST = 'Het spel kon niet starten: de bestanden ontbreken of zijn beschadigd. Installeer het spel opnieuw.';

module.exports = { serveStatusVoor, serveLogRegel, LAADFOUT_TEKST };
