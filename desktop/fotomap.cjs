// Fotomodus (#1640): een foto gaat zonder bewaarvenster naar een vaste map in Afbeeldingen. Puur en zonder Electron,
// zodat de padregels testbaar zijn; main.js doet alleen het schrijven en het openen van de map.
const path = require('path');

const MAP_NAAM = 'GDE Groningen';
const MAX_BYTES = 40 * 1024 * 1024;

// Alleen een kale bestandsnaam .png: geen pad, geen mapwissel, geen vreemde tekens.
function veiligeFotoNaam(naam) {
  const kaal = path.basename(String(naam || '')).replace(/[^A-Za-z0-9._-]/g, '-');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.png$/.test(kaal)) return null;
  return kaal;
}

// Het doelpad binnen de fotomap, of null als de naam of de grootte niet klopt.
function fotoDoelpad(fotoMap, naam, bytes) {
  const n = veiligeFotoNaam(naam);
  if (!n || !Number.isFinite(bytes) || bytes <= 0 || bytes > MAX_BYTES) return null;
  return path.join(fotoMap, n);
}

module.exports = { MAP_NAAM, MAX_BYTES, veiligeFotoNaam, fotoDoelpad };
