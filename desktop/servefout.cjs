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

// #1612 (audit-robuustheid B10): een venster dat niet meer reageert werd alleen gelogd. Nu vraagt het hoofdproces de speler wat te doen;
// niets gebeurt zonder keuze (wachten is de standaard) en er komt hooguit een dialoog per hangperiode, nooit een stapel.
const HANG_TEKST = {
  titel: 'GDE Groningen reageert niet meer',
  bericht: 'Het spel reageert even niet. Wachten helpt meestal. Als het blijft hangen kun je het venster opnieuw laden; wat je sinds je laatste save deed kan dan verloren gaan.',
  knoppen: ['Wachten', 'Venster opnieuw laden'],
};
// open: staat er al een dialoog; gekozen: index van de knop (0 wachten, 1 herladen, andere waarden of sluiten = wachten)
function hangKeuze(open, gekozen) {
  if (open) return { toon: false, herlaad: false };
  return { toon: true, herlaad: gekozen === 1 };
}

module.exports = { serveStatusVoor, serveLogRegel, LAADFOUT_TEKST, HANG_TEKST, hangKeuze };
