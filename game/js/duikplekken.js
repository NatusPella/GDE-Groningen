// Duiken op meer plekken (#1578, #1637): de gemeten duikplekken (game/duikplekken.json, scripts/world/duikplekken.mjs) met per plek vaste
// bodemvondsten en soms een wrak dat je opduikt. Pure regels, zonder DOM en zonder THREE (scripts/duikplekken_test.mjs).
// Alles volgt uit het id van de plek: elke speler vindt dezelfde dingen op dezelfde plek. Wat je vindt is van jou (eigen album,
// per speler #429); er verdwijnt niets uit de wereld en er gaat niets over het net. Een gast duikt en zoekt op zijn eigen scherm.
import { cellHash } from './dive.js';

export const ZOEK_R = 5;          // m: zo dichtbij moet de duiker bij een vondst zijn
export const ZIE_R = 16;          // m: vanaf hier lichten de vondsten op de bodem op
export const WRAK_ZIE_R = 60;     // m: zo ver zie je een opgeduikt wrak
export const PLEK_R = 45;         // m: de duikplek zelf (de bodemschijf van divefx3d is 38 m)
export const BODEM_MARGE = 0.35;  // m: een vondst ligt zo ver boven de bodem

// Verzonnen voorwerpen op de bodem (geen echte merken of personen).
export const VONDSTEN = [
  { id: 'fietsbel', naam: 'Fietsbel', tekst: 'Hij rinkelt nog, onder water, heel zacht.' },
  { id: 'kistje', naam: 'Blikken kistje', tekst: 'Er zit een kaart in van een schat die al lang is opgegraven.' },
  { id: 'anker', naam: 'Klein anker', tekst: 'Van een roeiboot die nooit is teruggekomen.' },
  { id: 'schaats', naam: 'Roestige schaats', tekst: 'Uit een andere tijd, toen het hier nog dik ijs was. Dat zegt het verhaal.' },
  { id: 'theepot', naam: 'Theepot', tekst: 'Geen barst in. Je ruikt de thee bijna.' },
  { id: 'kompas', naam: 'Kompas van koper', tekst: 'De naald wijst nog steeds naar het noorden, koppig.' },
  { id: 'hoed', naam: 'Strohoed', tekst: 'Een zomerhoed, helemaal gaaf. Hij past je ineens wel.' },
  { id: 'fles', naam: 'Fles met briefje', tekst: 'Op het briefje staat: "Groeten uit Grunn, het was hier mooi."' },
  { id: 'lantaarn', naam: 'Scheepslantaarn', tekst: 'Het glas is heel gebleven. Hij brandde ooit voor de nachtvissers.' },
  { id: 'munt', naam: 'Oude gulden', tekst: 'Een zilveren munt met een molen erop, natuurlijk.' },
];
const WRAKNAMEN = ['De Natte Wiebel', 'De Drijvende Kees', 'De Oude Sloep', 'De Zwaan van Zuid', 'De Stille Tjalk', 'De Gele Kano', 'De Karpervanger', 'De Dubbele Bodem'];
export const VONDSTEN_PER_PLEK = 3;
export const WRAK_KANS = 0.34;    // ruim een derde van de plekken heeft een wrak

let lijst = [];
export const setDuikplekken = (l) => { lijst = Array.isArray(l) ? l.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)) : []; return lijst; };
export const duikplekkenLijst = () => lijst;
export function parseDuikplekken(j) { return j && j.v === 1 && Array.isArray(j.plekken) ? setDuikplekken(j.plekken) : []; }
export const plekNaam = (p) => (p && p.naam) || (p && p.soort === 'kanaal' ? 'Diep kanaal' : 'Open water');

// De duikplek waar (x, y) binnen PLEK_R van ligt, of null.
export function duikplekNabij(x, y, r = PLEK_R, plekken = lijst) {
  let best = null, bd = r;
  for (const p of plekken) { const d = Math.hypot(p.x - x, p.y - y); if (d <= bd) { bd = d; best = p; } }
  return best;
}

const sleutel = (id) => { let h = 7; for (const c of String(id)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };

// De bodemvondsten van een plek: vast per plek, op de bodem binnen de schijf. Geeft { id, vondst, x, y, diepte } met een uniek id.
export function bodemvondsten(plek) {
  if (!plek) return [];
  const s = sleutel(plek.id), uit = [];
  const bodem = Math.min(plek.diepte || 2, 12);
  const gekozen = new Set();
  for (let i = 0; i < VONDSTEN_PER_PLEK; i++) {
    let k = Math.floor(cellHash(s, i, 31) * VONDSTEN.length);
    while (gekozen.has(k)) k = (k + 1) % VONDSTEN.length;
    gekozen.add(k);
    const a = cellHash(s, i, 32) * Math.PI * 2, r = 6 + cellHash(s, i, 33) * 26;
    uit.push({ id: `${plek.id}:v${i}`, vondst: VONDSTEN[k], x: plek.x + Math.cos(a) * r, y: plek.y + Math.sin(a) * r, diepte: Math.max(0.5, bodem - BODEM_MARGE) });
  }
  return uit;
}

// Het wrak van een plek, of null: vast per plek. Het wrak ligt op de bodem (diepte van de plek) en heeft één vondst in zich.
export function wrakVanPlek(plek) {
  if (!plek) return null;
  const s = sleutel(plek.id);
  if (cellHash(s, 0, 41) > WRAK_KANS || (plek.diepte || 0) < 2.4) return null;
  const a = cellHash(s, 0, 42) * Math.PI * 2, r = 12 + cellHash(s, 0, 43) * 14;
  const v = VONDSTEN[Math.floor(cellHash(s, 0, 44) * VONDSTEN.length)];
  return { id: `${plek.id}:wrak`, naam: WRAKNAMEN[Math.floor(cellHash(s, 0, 45) * WRAKNAMEN.length)], x: plek.x + Math.cos(a) * r, y: plek.y + Math.sin(a) * r, diepte: Math.min(plek.diepte, 12), vondst: v, hoek: cellHash(s, 0, 46) * 6.28 };
}

// Alles wat op een plek te vinden is, met de afstand tot de duiker; `gevonden(id)` zegt wat al in het album staat.
export function zoekLijst(plek, px, py, gevonden = () => false) {
  const items = bodemvondsten(plek).map((q) => ({ ...q, soort: 'vondst', naam: q.vondst.naam }));
  const wrak = wrakVanPlek(plek);
  if (wrak) items.push({ ...wrak, soort: 'wrak' });
  return items.map((q) => ({ ...q, d: Math.hypot(q.x - px, q.y - py), gevonden: !!gevonden(q.id) })).sort((a, b) => a.d - b.d);
}

// Mag de duiker dit nu doorzoeken: onder water, dicht genoeg, nog niet gevonden. Voor een wrak telt de ruimere straal.
export function kanZoeken(item, duikDiepte, bodemDiepte) {
  if (!item || item.gevonden) return false;
  if (!(duikDiepte > 0.8)) return false;
  const straal = item.soort === 'wrak' ? ZOEK_R * 2 : ZOEK_R;
  return item.d <= straal && Math.abs(duikDiepte - (item.diepte ?? bodemDiepte)) <= 3.5;
}

// De melding bij een vondst, in het Nederlands.
export function vondstRegel(item, nieuw = 0, totaal = 0) {
  if (!item) return '';
  const wat = item.soort === 'wrak' ? `Opgeduikt: ${item.naam}. ${item.vondst.naam}: ${item.vondst.tekst}` : `${item.vondst.naam}: ${item.vondst.tekst}`;
  return totaal ? `${wat} (${nieuw} van ${totaal} in je album)` : wat;
}

export const VONDST_SET = 'duikvondsten';   // prestatieset (achievements.js recordUnique), per speler
export const maxVondsten = (plekken = lijst) => plekken.reduce((n, p) => n + VONDSTEN_PER_PLEK + (wrakVanPlek(p) ? 1 : 0), 0);
