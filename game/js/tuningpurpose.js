// Tuning met een doel (G38, besluit eigenaar 11-12): sommige races vragen een getunede auto, en een mooie auto levert meer fooi en
// respect op bij taxi- en vrachtklussen (de showroom-reputatie, die meetelt in de ene reputatie van reputation.js).
// Zuiver: geen DOM, geen wereld. Het tuningniveau komt uit tuningplan.tuneLevel (banden, vering, een uitlaat met trek en de
// opvoer-upgrades van de werkplaats); de uitstraling uit vehiclelook.flashiness (lak, velgen, spoiler, stickers, gloed).
// Samen spelen: alles lokaal per speler (#429): wie rijdt, eist en verdient met zijn eigen voertuig. Test: scripts/tuningpurpose_test.mjs.
import { tuneLevel } from './tuningplan.js';
import { flashiness } from './vehiclelook.js';

// Welke races een getunede auto vragen, en hoeveel prestatie-onderdelen.
export const TUNE_REQUIREMENTS = {
  driftzone: { level: 2, label: 'Driftzone' },
  hogelandrit: { level: 1, label: 'Hogelandrit' },
  stoplichtsprint: { level: 1, label: 'Stoplichtsprint' }, // #1155: drag vraagt trek
};
export const levelOf = (v) => (v ? tuneLevel(v.tuning, v.upgrades) : 0);

// Mag dit voertuig meedoen? { ok, have, need, text }. Zonder eis altijd ok.
export function tuneCheck(id, v) {
  const r = TUNE_REQUIREMENTS[id];
  const have = levelOf(v);
  if (!r) return { ok: true, have, need: 0, text: '' };
  if (have >= r.level) return { ok: true, have, need: r.level, text: '' };
  const mist = r.level - have;
  const text = `${r.label}: alleen met een getunede auto. Nog ${mist} ${mist === 1 ? 'onderdeel' : 'onderdelen'} voor trek, grip of vering (banden, vering, uitlaat of opvoeren in de werkplaats).`;
  return { ok: false, have, need: r.level, text };
}

// De uitstraling van een eigen voertuig (0..1); een leenauto of een kale auto heeft er geen.
export const showroomOf = (v, own = true) => (own && v && v.look ? flashiness(v.look) : 0);
// De fooi met een mooie auto: tot 80% erbij, en vanaf een beetje glans altijd een paar euro. Een kale auto: de fooi blijft gelijk.
export function showroomTip(tip, flash) {
  const t = Math.max(0, Math.round(Number(tip) || 0));
  const f = Math.max(0, Math.min(1, Number(flash) || 0));
  if (f <= 0) return t;
  return Math.round(t * (1 + 0.8 * f)) + Math.round(10 * f);
}
// Vanaf deze glans zegt de klant er iets van en telt de rit voor je reputatie.
export const SHOWROOM_RESPECT = 0.35;
export const SHOWROOM_LINES = ['Klant: "Wat een bak! Hier mag ik wel wat extra voor geven."', 'Klant: "Ik voel me net een filmster. Hou het wisselgeld maar."', 'Klant: "Mooie lak. Mijn buurman gaat jaloers zijn."'];
export const showroomLine = (roll = 0) => SHOWROOM_LINES[Math.floor(Math.max(0, Math.min(0.999, roll)) * SHOWROOM_LINES.length)];
