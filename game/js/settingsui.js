// The look of Systeem > Instellingen (ADR 0096): at most seven groups with a sign, one sign per row, a slider shown as blocks and a short list
// as a segment. Pure string builders and tables, no DOM and no settings: pausemenu.js applies them, scripts/settingsui_test.mjs checks them.
import { blocks } from './dsvisual.js';
import { escapeHtml as esc } from './htmlescape.js';

/** [id, icon, name, panes]. The id is the first pane; the stored sub ids of the other panes stay valid and open their group. */
export const SETTING_GROUPS = [
  ['video', 'camera', 'Beeld', ['video']],
  ['sound', 'geluid', 'Geluid', ['sound']],
  ['spel', 'dobbelsteen', 'Spel', ['spel', 'moeilijkheid']],
  ['camera', 'verrekijker', 'Kijken', ['camera']],
  ['display', 'thuis', 'Scherm', ['display', 'hints']],
  ['a11y', 'lopen', 'Toegang', ['a11y']],
  ['online', 'samen', 'Samen', ['online']],
];
// "besturing" is a pane without a group button: it is opened from Systeem > Besturing (Afstellen).

export const groupOf = (pane) => SETTING_GROUPS.find(([, , , panes]) => panes.includes(pane)) || null;
export const panesOf = (pane) => {
  const g = groupOf(pane);
  return g ? g[3] : [pane];
};

/** The picture next to a group. */
export const GROUP_PICTURES = {
  video: 'img/laad/vismarkt.jpg',
  sound: 'img/laad/kermis.jpg',
  spel: 'img/laad/ringrace.jpg',
  camera: 'img/laad/luchtfoto.jpg',
  display: 'img/laad/rondvaart.jpg',
  a11y: 'img/laad/vismarkt.jpg',
  online: 'img/laad/kermis.jpg',
  besturing: 'img/laad/rondvaart.jpg',
};

/** A sign per row, by setting key (or by the name of a row without a setting). Unique within a group. */
const ROW_ICONS = {
  preset: 'schilderij',
  brightness: 'zon',
  shadows: 'maan',
  bloom: 'ster',
  fullscreen: 'puntjes',
  zuinig: 'blad',
  worldColor: 'spuit',
  remeasure: 'herstart',
  bench: 'tempo',
  diagnose: 'klembord',
  resolution: 'oog',
  autoResolution: 'toerental',
  drawDistance: 'verrekijker',
  worldDensity: 'auto',
  interieurDetail: 'stoel',
  quality: 'idee',
  profile: 'telefoon',
  verreSkyline: 'wereldbol',
  gebakkenLicht: 'gebouw',
  masterVolume: 'geluid',
  musicVolume: 'muziek',
  sfxVolume: 'bel',
  voiceVolume: 'speler',
  mute: 'geluid_uit',
  radio: 'koptelefoon',
  channels: 'lijst',
  showSubtitles: 'tekst',
  subtitleSize: 'plus',
  subtitleBox: 'bericht',
  subtitleVlak: 'rooster',
  subtitleContrast: 'ronde',
  soundCaptions: 'waarschuwing',
  omgevingsgeluid: 'boom',
  monoGeluid: 'aan_uit',
  ruzie: 'waarschuwing',
  drunkFx: 'bier',
  gore: 'hart',
  shiftMode: 'toerental',
  speedFeel: 'tempo',
  driftAssist: 'stuur',
  bikeAssist: 'motor',
  truckRealistic: 'vrachtwagen',
  liveBussen: 'bus',
  liveTreinen: 'trein',
  levendeVignetten: 'koffie',
  parkeerbeleid: 'bon',
  vliegstand: 'vliegtuig',
  luchtverkeersleiding: 'mail',
  startBinnen: 'thuis',
  lijstActiviteit: 'lijst',
  winkelsAltijdOpen: 'winkel',
  alleDeurenOpen: 'sleutel',
  haperlog: 'zandloper',
  webTelling: 'wifi',
  updateControle: 'download',
  mouseSensitivity: 'doel',
  invertY: 'omdraaien',
  cameraTerug: 'camera',
  heliCurve: 'helikopter',
  heliDood: 'kruis',
  bukMode: 'pijl_omlaag',
  invertPadY: 'herstart',
  binds: 'besturing',
  overview: 'lijst',
  padLayout: 'puntjes',
  padLookSensitivity: 'oog',
  padDeadzone: 'ronde',
  padSteerCurve: 'route',
  rumble: 'bel',
  rumbleStrength: 'energie',
  padButtons: 'instellingen',
  padTest: 'vinkje',
  touchControls: 'hand',
  touchGrootte: 'plus',
  touchDoorzicht: 'oog_uit',
  steerSensitivity: 'stuur',
  polsstokToets: 'vlag',
  zweven: 'parachute',
  voetbalIndeling: 'voetbal',
  hintsLink: 'info',
  practice: 'hulp',
  firstPersoon: 'oog',
  fov: 'verrekijker',
  cameraDistance: 'plek',
  autoAim: 'doel',
  footballCameraCuts: 'voetbal',
  cinematicMoments: 'afspelen',
  terugkeerScene: 'herstart',
  hudMode: 'rooster',
  nieuwsInBeeld: 'nieuws',
  showMinimap: 'kaart',
  minimapZoom: 'zoek',
  minimapRoute: 'route',
  routeArrows: 'pijl_rechts',
  minimapNorth: 'kompas',
  heleKaart: 'wereldbol',
  over: 'over',
  showHints: 'info',
  hintSource: 'besturing',
  onboardingTips: 'idee',
  uitlegIconen: 'schilderij',
  qteStand: 'zandloper',
  readingTime: 'tijd',
  notifyLevel: 'bel',
  textLog: 'notitie',
  missed: 'mail',
  legend: 'vlag',
  resetHints: 'herstart',
  colorBlind: 'oog',
  markerVormen: 'ster',
  uiScale: 'zoek',
  hudAutoBreed: 'pijl_rechts',
  hudMarge: 'puntjes',
  textSize: 'tekst',
  reduceMotion: 'pauze',
  screenShake: 'energie',
  rustigDrukwerk: 'rol',
  stapAnimatie: 'auto',
  cameraDeinen: 'boot',
  middenstip: 'doel',
  reduceFlash: 'zon',
  screenNarration: 'speler',
  tikStand: 'hand',
  helpTime: 'tijd',
  helpDamage: 'schild',
  helpGates: 'vliegtuig',
  helpOffer: 'handdruk',
  mapShiftTeleport: 'kaart',
};

export const rowIcon = (key) => ROW_ICONS[key] || 'instellingen';

/** A slider value as ten blocks of rising height; the lowest value still shows one. */
export function levelBlocks(value, min, max, label = '') {
  const span = Number(max) - Number(min);
  const f = span > 0 ? (Number(value) - Number(min)) / span : 0;
  return blocks(Math.max(0.1, f), { total: 10, label });
}

/** The segment of a short list (up to four choices): one button per value inside the picker, so the picker keeps its own keys. */
const SEGMENT_MAX = 4;
export function segmentHtml(options, name = '') {
  if (options.length > SEGMENT_MAX) return '';
  return `<span class="pm-segset">${options.map(([v, l]) => `<button type="button" class="pm-segset__k" data-pick-set="${esc(v)}" aria-pressed="false" aria-label="${esc((name ? name + ': ' : '') + l)}">${esc(l)}</button>`).join('')}</span>`;
}
