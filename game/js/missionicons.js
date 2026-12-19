// One small icon per story mission, in the HUD's icon style (24×24, solid
// shapes in currentColor, a few with round strokes). Shown in Te doen, on
// the map and minimap (inside the yellow mission ring, hud_panel.js), in the
// phone's mission list and on the HUD's mission cards. Keyed by the
// missions.js def id (storyarc.js MISSION_IDS); `fill` is drawn even-odd, so
// shapes inside a shape are holes.
import { MISSION_IDS } from './storyarc.js';
import { ARC_ICONS } from './sidearcs.js'; // #1381 #1382: the side-story arcs per area, after the zij2 missions

const MISSION_ICONS = {
  // H1 Berend telt de krassen: his bakkie
  berend: { fill: 'M2 17v-3a1 1 0 0 1 1-1h1.6l1.6-4.6a1 1 0 0 1 .9-.4H15a1 1 0 0 1 .8.4l2.8 4.6H21a1 1 0 0 1 1 1v3h-2a3 3 0 0 0-6 0h-4a3 3 0 0 0-6 0zM7.3 9.5L6 13h5V9.5zM13 9.5V13h4.4l-2-3.5zM7 15.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM17 15.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z' },
  // M03 Het Loket: a queue ticket
  loket: { fill: 'M3 6h18v4.2a2 2 0 0 0 0 3.6V18H3v-4.2a2 2 0 0 0 0-3.6zM7 9v2h4V9zM7 13v2h6v-2zM15.5 9.5v5H17v-5z' },
  // H3 Iets met de Grote Markt: a terrace parasol going over
  chaos: { fill: 'M3.6 12.6a9 7 -20 0 1 16.9-6.2zM12.4 10.6l1.5-.5 2.6 7.4a2.3 2.3 0 0 1-4.3 1.6l-.2-.5 1.5-.5.2.5a.7.7 0 0 0 1.3-.5z', stroke: 'M3 18.5l2-1M3.6 21.2l2.6-.2' },
  // H5 Wind tegen, beide kanten op: the KEI race bike
  kei: { stroke: 'M6 16m-3.6 0a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M18 16m-3.6 0a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M6 16l3.6-6.5h6.2L18 16M9.6 9.5l4 6.5H6M15.8 9.5l-1-3h2.6M8 7h3.2' },
  // H7 Heel aankomen is ook een kunst: breekbaar
  noorderzon: { fill: 'M7 3h10l-.6 5.2a4.5 4.5 0 0 1-3.6 3.9V18H16v2.4H8V18h3.2v-5.9A4.5 4.5 0 0 1 7.6 8.2zM8.9 4.8l.3 3a2.8 2.8 0 0 0 5.6 0l.3-3z' },
  // H9 Ring Zuid, laatste fase: the chequered flag
  ringweg: { fill: 'M4 3h1.8v18H4zM6.6 4H20v10H6.6zM9.8 4v3.3h3.3V4zM16.4 4v3.3H20V4zM6.6 7.3v3.4h3.2V7.3zM13.1 7.3v3.4h3.3V7.3zM9.8 10.7V14h3.3v-3.3zM16.4 10.7V14H20v-3.3z' },
  // H11 Nog eentje dan: a beer
  kroegentocht: { fill: 'M5 5h11v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM8 8v9h1.4V8zM11.6 8v9H13V8zM4.6 5a2.4 2.4 0 0 1 3.2-2.6 3 3 0 0 1 5.2 0A2.4 2.4 0 0 1 16.4 5zM16 8h2.5A2.5 2.5 0 0 1 21 10.5v3a2.5 2.5 0 0 1-2.5 2.5H16v-2h2.3a.7.7 0 0 0 .7-.7v-2.6a.7.7 0 0 0-.7-.7H16z' },
  // H12 Fatbikes tellen niet als fiets: te voet, ertussendoor
  fatbike: { fill: 'M13.5 2.2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2z', stroke: 'M12.6 8.4L10.6 14l3 2.2V21M10.6 14L8 20.6M12.6 8.4l3.4 3 3-.6M12.6 8.4l-3.8 1.8-1.2 3' },
  // H13 Alles klopt, behalve de papieren: the rondvaartboot
  rondvaart: { fill: 'M2 14h20l-2.5 5h-15zM5 13V9.5A1.5 1.5 0 0 1 6.5 8h11A1.5 1.5 0 0 1 19 9.5V13zM7 9.6v2.2h2.4V9.6zM10.8 9.6v2.2h2.4V9.6zM14.6 9.6v2.2H17V9.6zM10.7 2.6a1.6 1.6 0 0 1 1.3.6 1.6 1.6 0 0 1 2.6 1.3c0 1.1-1.5 1.9-2.6 2.6-1.1-.7-2.6-1.5-2.6-2.6a1.6 1.6 0 0 1 1.3-1.9z' },
  // H2 Even pinnen: the ATM with Tessa's pass
  pinautomaat: { fill: 'M4 2.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1zM6 4.6v5h12v-5zM8 12.6V14h8v-1.4zM9 18h6v3.5H9z' },
  // H4 Kieken van boven: Bert's pigeon
  duifverkenning: { fill: 'M3 13c3-1 5.2-4 9-4 1.6 0 2.6-1.6 3.8-2.6 1.2-.9 2.9-.6 3.7.5l1.5.5-1.6.8c.2 3.7-2.3 7-6.4 7.8L10 20H7.5l1.8-3.4C6.6 16.4 4.4 15 3 13zM17.6 7.8a.7.7 0 1 0 0 1.4.7.7 0 0 0 0-1.4z' },
  // H6 Het museum stond er al zo: the museum
  museumkraak: { fill: 'M12 2.5L22 8H2zM4 9.5h2.5v8H4zM8.5 9.5H11v8H8.5zM13 9.5h2.5v8H13zM17.5 9.5H20v8h-2.5zM2 19h20v2.5H2z' },
  // H8 Al het vet van Grunn: frituurvet
  vetgekaapt: { fill: 'M12 2.5c3.5 4.6 6.5 8.4 6.5 12a6.5 6.5 0 0 1-13 0c0-3.6 3-7.4 6.5-12zM8.6 14.5a3.4 3.4 0 0 0 3.4 3.4v-1.6a1.8 1.8 0 0 1-1.8-1.8z' },
  // H10 Er hangt iets Fries aan d'Olle Grieze: a flag on the tower
  vlag: { fill: 'M11 1.8L13 8H9zM9 8h4v13H9zM13 9h8l-2 3 2 3h-8zM10.3 11v2.4h1.4V11z' },
  // H14 Geleend van de Friezen: the skûtsje
  skutsje: { fill: 'M3 16h18l-3 4.5H6zM11 3h1.4v12.5H11zM12.8 4L20 14.5h-7.2zM10.6 6L5 14.5h5.6z' },
  // H15 Het staat niet in het rooster: the heli
  traumaduif: { fill: 'M8 10h6a5 4 0 0 1 0 8H8a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM14 11.4v3h2.4a2.6 1.5 0 0 0 0-3zM1.5 12H6v1.6H1.5zM1.5 9.5h1.6V12H1.5zM5 6.5h14v1.4H5zM11.3 7.9h1.4V10h-1.4zM9 18h1.3v2H9zM15 18h1.3v2H15zM7 20h11v1.4H7z' },
  // H16 Iedereen heeft een rode auto gezien: zoeken
  fjord: { fill: 'M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 2.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zM14.9 16.5l1.6-1.6 5.3 5.3-1.6 1.6z' },
  // H17 Het bod viel tegen: eieren, breekbaar
  bod: { fill: 'M12 2.5c3.6 0 6.5 6 6.5 10.5a6.5 6.5 0 0 1-13 0C5.5 8.5 8.4 2.5 12 2.5zM9.4 7.6c-.9 1.4-1.4 3-1.5 4.4h1.6c.1-1.1.5-2.4 1.2-3.5z' },
  // H18 Ontzet, net als in 1672: the Gouden Eierbal on its trophy
  ontzet: { fill: 'M12 2.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM10 6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zM13.8 8.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6zM11 10.2a.7.7 0 1 0 0 1.4.7.7 0 0 0 0-1.4zM8 14.5h8l-1.6 3H9.6zM10.8 17.5h2.4v2h-2.4zM7.5 19.5h9v2h-9z' },
};

// M01 of the new story is Berend's bakkie again, with the stunts first
MISSION_ICONS.bakkiestunt = MISSION_ICONS.berend;
// act 2: M09 the sixty eggs (the egg of "Het bod"), M10 the quad against the tractor-limo (a car)
MISSION_ICONS.eieren = MISSION_ICONS.bod;
MISSION_ICONS.wierde = MISSION_ICONS.berend;

// Icon spec for a mission index (missions.js), or null.
// Zijmissies buiten het verhaal (#400) staan achter de laatste MISSION_IDS-plek; missionicons kent ze aan hun
// eigen id, in dezelfde volgorde als missionsdata_zij.js ze aan buildDefs toevoegt.
const ZIJ_ICONS = {
  // Klassiek in de Herenstraat: een speaker die een wals laat horen
  snackbaroverlast: { fill: 'M3 9h4l5-4v14l-5-4H3z', stroke: 'M16 8.5a4.5 4.5 0 0 1 0 7M18.8 6a8 8 0 0 1 0 12' },
  // V3f (#1460): een gans op de picknick (kop, hals en lijf) en een trouwfoto (een camera)
  picknickgans: { stroke: 'M7 6a2 2 0 1 1 3 1.7V12c0 2 1.5 3 4 3h3a3 3 0 0 1-3 3H9a4 4 0 0 1-4-4M5 6.5H3.5' },
  trouwfoto: { fill: 'M4 7h3l1.5-2h7L17 7h3v12H4z', stroke: 'M12 10a3 3 0 1 0 0 6a3 3 0 1 0 0-6' },
  // golf 3 (p29): twaalf zijmissies uit missionsdata_zij2.js, in dezelfde volgorde (eenvoudige lijnfiguren)
  vismarktkat: { stroke: 'M4 18c0-5 3-8 8-8s8 3 8 8zM6 9l1-4 3 3M18 9l-1-4-3 3' },
  hangendekeuken: { stroke: 'M5 10h14l-1.5 8h-11zM9 6c0-2 3-2 3-4M14 6c0-2 3-2 3-4' },
  schansbeleg: { stroke: 'M3 19V9l3 2 3-2 3 2 3-2 3 2v10zM8 19v-4h8v4' },
  kwelderselfie: { fill: 'M4 8h3l1.5-2h7L17 8h3v11H4z', stroke: 'M12 11a3 3 0 1 0 0 6a3 3 0 1 0 0-6' },
  kanoinhaven: { stroke: 'M2 14c6 4 14 4 20 0M5 13l14-3M2 19c3 1.5 6 1.5 9 0s6-1.5 9 0' },
  havenmeeuw: { stroke: 'M2 11c4-5 8-5 10 0 2-5 6-5 10 0M12 11v8' },
  veenwagen: { stroke: 'M3 15h18v-5H8l-2 5M7 18a2 2 0 1 0 0 .1M17 18a2 2 0 1 0 0 .1' },
  zernikeusb: { stroke: 'M8 4h8v6H8zM9 10v10h6V10M10 6h4' },
  stationskoffer: { stroke: 'M5 8h14v11H5zM9 8V5h6v3M5 13h14' },
  pauwbijnienoord: { stroke: 'M12 20V9M12 9c-5-1-8-4-9-7 5 0 8 3 9 7zM12 9c5-1 8-4 9-7-5 0-8 3-9 7z' },
  koefietspad: { stroke: 'M5 9h14v8H5zM5 9L3 6M19 9l2-3M8 17v3M16 17v3M9 12h.1M15 12h.1' },
  aakerkklok: { stroke: 'M12 3l7 5v3H5V8zM7 11v9h10v-9M12 14v3' },
  // the side-story arcs per area (sidearcs.js), in the order missions.js appends them
  ...ARC_ICONS,
  // #1383 en #1384: de bogen van de stad en van het Westerkwartier en Gorecht (missionsdata_zij_gebied2.js), in dezelfde volgorde
  stkaasweger: { stroke: 'M4 20h16M12 20V6M5 9h14M5 9l-2 5h4zM19 9l-2 5h4z' },
  stwoonboot: { stroke: 'M3 15h18l-2 4H5zM6 15v-5h8v5M10 10V4M10 4l8 3M12 5.5l-1 2M15 6.4l-1 2' },
  stspandoek: { stroke: 'M3 5v15M21 5v15M3 7h18v7H3zM7 10.5h10' },
  stzonnewijzer: { stroke: 'M12 13a8 8 0 1 0 0 .1M12 13l5-5M12 13V6' },
  stlampionnen: { stroke: 'M2 5c6 3 14 3 20 0M7 7v2M12 8v2M17 7v2M7 13a2 2.5 0 1 0 0-4a2 2.5 0 1 0 0 4M12 14a2 2.5 0 1 0 0-4a2 2.5 0 1 0 0 4M17 13a2 2.5 0 1 0 0-4a2 2.5 0 1 0 0 4' },
  strondleiding: { stroke: 'M4 11a6 6 0 0 1 12 0zM10 11v8a2 2 0 0 0 4 0M18 8l3-2M18 12h3' },
  wkkloostertuin: { stroke: 'M12 21V11M12 11c-4 0-6-3-6-7 4 0 6 3 6 7zM12 14c3 0 5-2 5-5-3 0-5 2-5 5z' },
  wktoerclub: { stroke: 'M6 17a3 3 0 1 0 0 .1M18 17a3 3 0 1 0 0 .1M6 17l4-7h5l3 7M10 10l-1-3M14 4h6l-2 2 2 2h-6' },
  wkmolen: { stroke: 'M9 21l1.5-9h3L15 21M12 12l-6-6M12 12l6-6M12 12l-6 6M12 12l6 6' },
  wkstilleles: { stroke: 'M3 18c3 1.5 6 1.5 9 0s6-1.5 9 0M6 15h12l-2 2H8zM12 15V4l5 9h-5' },
  wkcourgette: { stroke: 'M5 17c0-4 6-10 12-12 2 1 2 3 1 5-3 5-9 9-13 7zM17 5l2-2' },
  wkvlieger: { stroke: 'M12 2l6 7-6 7-6-7zM12 16c-1 2 1 3 0 5M11 18h-2M13 20h2' },
};
const ZIJ_IDS = Object.keys(ZIJ_ICONS);
function missionIcon(i) {
  const id = i < MISSION_IDS.length ? MISSION_IDS[i] : ZIJ_IDS[i - MISSION_IDS.length];
  return MISSION_ICONS[id] || ZIJ_ICONS[id] || null;
}

// Inline <svg> for the DOM (Te doen, phone, HUD card); '' for an unknown mission.
function missionIconSvg(i, cls = '') {
  const ic = missionIcon(i);
  if (!ic) return '';
  return `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>` +
    (ic.fill ? `<path fill="currentColor" fill-rule="evenodd" d="${ic.fill}"/>` : '') +
    (ic.stroke ? `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${ic.stroke}"/>` : '') +
    '</svg>';
}

// Inner SVG markup only (hudcards.js wraps it in its own <svg>).
export function missionIconInner(i) {
  const s = missionIconSvg(i);
  return s ? s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') : '';
}

const paths = new Map();
function path2d(d) {
  if (typeof Path2D === 'undefined') return null;
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  return p;
}

// Draws mission i's icon centred on the canvas origin, `size` pixels wide.
export function drawMissionGlyph(ctx, i, size, color) {
  const ic = missionIcon(i);
  if (!ic) return false;
  ctx.save();
  ctx.scale(size / 24, size / 24);
  ctx.translate(-12, -12);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (ic.fill) { const p = path2d(ic.fill); if (p) ctx.fill(p, 'evenodd'); }
  if (ic.stroke) {
    const p = path2d(ic.stroke);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (p) ctx.stroke(p);
  }
  ctx.restore();
  return true;
}
