// Het flitsrecord per flitspaal (golf5-h3-racen): elke paal onthoudt de hoogste snelheid waarmee JIJ erdoor werd geflitst. De boete blijft
// (flitspaalrules.js, de grap is dat de gemeente je bedankt); het record is de trofee. Puur: geen DOM, geen wereld, geen opslag.
// Het record staat in de uitdagingsrecords van de speler (achievements.js recordChallengeResult, per apparaat zoals de andere records).
// Samen spelen: per speler. De gastheer boekt zijn eigen records; een gast krijgt met de flitsmelding ook de plek van de paal en boekt zijn eigen.

// Een vaste sleutel per paal: de palen staan per wereld op dezelfde plek (flitspaal.js, G29), dus de plek is de naam.
export const flitsSleutel = (cam) => (cam && Number.isFinite(cam.x) && Number.isFinite(cam.y) ? `flitspaal-${Math.round(cam.x)}_${Math.round(cam.y)}` : '');

// Is dit een nieuw record voor deze paal? vorige = het oude record (km/u) of null.
export function flitsRecordUitslag(vorige, kmh) {
  const k = Number(kmh);
  if (!(Number.isFinite(k) && k > 0 && k < 600)) return { nieuw: false, kmh: 0, eerste: false };
  const rond = Math.round(k);
  const v = Number(vorige);
  const heeft = vorige != null && Number.isFinite(v) && v > 0;
  return { nieuw: !heeft || rond > Math.round(v), kmh: rond, eerste: !heeft };
}

const FLITSRECORD_TEKST = {
  eerste: (kmh) => `Flitsrecord op deze paal: ${kmh} km/u. De gemeente bedankt u.`,
  beter: (kmh, vorige) => `Nieuw flitsrecord op deze paal: ${kmh} km/u (was ${Math.round(vorige)}). De gemeente bedankt u.`,
};
export const flitsRecordTekst = (u, vorige) => (!u.nieuw ? '' : u.eerste ? FLITSRECORD_TEKST.eerste(u.kmh) : FLITSRECORD_TEKST.beter(u.kmh, vorige));

// Hoeveel palen heb je al "gehaald" (een record) van het totaal: voor een latere jaarafrekening van de gemeente.
export function flitsVoortgang(cams, recordVan) {
  const lijst = Array.isArray(cams) ? cams : [];
  const gehaald = lijst.filter((c) => { const r = recordVan(flitsSleutel(c)); return r && Number.isFinite(r.best) && r.best > 0; }).length;
  return { gehaald, totaal: lijst.length };
}

// De medaille bij een flitsrecord (#1629): brons vanaf 100 km/u, zilver vanaf 140, goud vanaf 180. 0 is geen medaille. Het record zelf blijft de hoogste snelheid;
// de medaille volgt die snelheid en wordt nooit teruggezet (recordChallengeResult bewaart de beste).
export const FLITS_MEDAILLE_KMH = Object.freeze([100, 140, 180]);
export function flitsMedaille(kmh) {
  const k = Number(kmh);
  if (!Number.isFinite(k)) return 0;
  let m = 0;
  for (let i = 0; i < FLITS_MEDAILLE_KMH.length; i++) if (k >= FLITS_MEDAILLE_KMH[i]) m = i + 1;
  return m;
}
