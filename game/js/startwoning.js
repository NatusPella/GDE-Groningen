// De startwoning (#1409): in het begin kiest de speler welk appartement Tammo en Tessa huren. Besluit eigenaar 11-12: dit is de enige keuze in het
// verhaal behalve de M29-tafel, en hij heeft GEEN gevolg voor het verhaal: de openingsscenes, H1 en de ankers (balkon, garage, camerastandpunten)
// blijven dezelfde; de keuze verandert alleen sfeer (kleurpalet, indeling van de meubels), verdieping en huurprijs. Zuiver datamodel: geen DOM,
// geen wereld, geen THREE, geen klok, geen Math.random (scripts/startwoning_test.mjs).
//
// Aanbod: een kleine, gekozen selectie in Paddepoel, elk met een verzonnen naam (geen echte makelaars of merken). De eerste, `toren`, is de flat die het
// spel al had; een speler die niets kiest en elke bestaande save houdt dus precies wat hij had (migratie: geen veld leest als `toren`, niet gekozen).
//
// Opslag: veld `startwoning` in de save ({ v, id, gekozen }). Een save zonder veld, met een vreemd veld of met een id van een nieuwere versie leest
// tolerant als de standaard (niets breekt, niets wordt weggegooid: een onbekend id blijft in `onbekend` staan zodat een nieuwere save terugkeert).
// Samen spelen: de woning is van wie het spel opende (de twee hoofdpersonen, per speler in zijn eigen save, #429); een gast die meedoet houdt zijn
// eigen keuze in zijn eigen spel en heeft geen hostrechten. Wie wegvalt en later aansluit leest zijn eigen save: geen dubbele keuze.

export const STARTWONING_VERSIE = 1;
export const STANDAARD = 'toren';

// palet: de sfeer van het flat-interieur (de bouwer leest dit; dezelfde ankers en dezelfde indeling van de scenes).
// huurPerDag: informatief in de keuzekaart; de huur wordt niet automatisch afgeschreven (geen blijvend verlies, ontspannen geldcurve).
export const STARTWONINGEN = [
  { id: 'toren', naam: 'De torenflat', buurt: 'Paddepoel', verdieping: 11, kamers: 3, huurPerDag: 40, palet: 'warm',
    sfeer: 'Hoog boven het winkelcentrum, met balkon en een garage in de plint. Het huis waar het verhaal mee begint.' },
  { id: 'galerij', naam: 'De galerijflat', buurt: 'Paddepoel', verdieping: 3, kamers: 3, huurPerDag: 32, palet: 'hout',
    sfeer: 'Lager en dichter bij de straat: je hoort de buren en de bakker, en de fiets staat voor de deur.' },
  { id: 'hoek', naam: 'De hoekflat', buurt: 'Paddepoel', verdieping: 7, kamers: 3, huurPerDag: 36, palet: 'koel',
    sfeer: 'Een hoekwoning met ramen aan twee kanten en ochtendzon in de keuken.' },
  { id: 'dak', naam: 'De dakflat', buurt: 'Paddepoel', verdieping: 12, kamers: 2, huurPerDag: 44, palet: 'licht',
    sfeer: 'Klein maar licht, met een groot dakraam en uitzicht tot over de Ommelanden.' },
];

const BY_ID = new Map(STARTWONINGEN.map((w) => [w.id, w]));
export const startwoningen = () => STARTWONINGEN.slice();
export const startwoningOf = (id) => BY_ID.get(id) || BY_ID.get(STANDAARD);
export const isStartwoning = (id) => BY_ID.has(id);

// De stand van een speler. Een lege of vreemde stand leest als de standaard, nog niet gekozen (migratie). Een onbekend id (nieuwere versie) blijft bewaard.
export function readStartwoning(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const bekend = typeof s.id === 'string' && BY_ID.has(s.id);
  const uit = { v: STARTWONING_VERSIE, id: bekend ? s.id : STANDAARD, gekozen: bekend && !!s.gekozen };
  if (typeof s.id === 'string' && !bekend && s.id.length <= 40) uit.onbekend = s.id;
  return uit;
}

// De keuze aan het begin. Eén keer: daarna is de woning gekozen en blijft hij zoals hij is (verhuizen loopt later via Bezit en homebase.js, niet hierlangs).
// Geeft { ok, state } of { ok: false, reden }.
export function kiesStartwoning(state, id) {
  const st = readStartwoning(state);
  if (!BY_ID.has(id)) return { ok: false, reden: 'onbekend', state: st };
  if (st.gekozen) return { ok: false, reden: 'al-gekozen', state: st };
  return { ok: true, state: { v: STARTWONING_VERSIE, id, gekozen: true } };
}

// Voor de opslag: alleen schrijven als er iets te bewaren valt (een speler die niets koos houdt een save zonder veld, zoals vroeger).
export function startwoningSave(state) {
  const st = readStartwoning(state);
  if (!st.gekozen && !st.onbekend) return undefined;
  const uit = { v: st.v, id: st.id, gekozen: st.gekozen };
  if (st.onbekend) uit.onbekend = st.onbekend;
  return uit;
}

// De regels voor de keuzekaart: wat de speler per woning leest (Nederlands, geen echte adressen).
export function keuzeKaarten(state) {
  const st = readStartwoning(state);
  return STARTWONINGEN.map((w) => ({
    id: w.id, naam: w.naam, regel: `${w.buurt} · ${w.verdieping}e verdieping · ${w.kamers === 1 ? '1 kamer' : w.kamers + ' kamers'} · € ${w.huurPerDag} per dag`, sfeer: w.sfeer,
    gekozen: st.gekozen && st.id === w.id, standaard: w.id === STANDAARD,
  }));
}

// Controle voor de tests: unieke ids, een standaard, Nederlandse tekst zonder lege velden.
export function startwoningProblemen() {
  const out = [];
  const ids = new Set();
  for (const w of STARTWONINGEN) {
    if (ids.has(w.id)) out.push(`dubbel id ${w.id}`);
    ids.add(w.id);
    for (const k of ['naam', 'buurt', 'sfeer', 'palet']) if (!w[k]) out.push(`${w.id}: ${k} leeg`);
    if (!(w.verdieping >= 1 && w.verdieping <= 14)) out.push(`${w.id}: verdieping buiten de toren`);
    if (!(w.huurPerDag > 0)) out.push(`${w.id}: huur`);
  }
  if (!ids.has(STANDAARD)) out.push('standaard ontbreekt');
  return out;
}

// ---- de stand van deze speler in het spel (het enige wat niet zuiver is: één waarde, zoals citystate.js) ----
let stand = readStartwoning(undefined);
export const getStartwoning = () => stand;
export const getStartwoningSave = () => startwoningSave(stand);
export function loadStartwoning(raw) { stand = readStartwoning(raw); return stand; }
export function kiesStartwoningNu(id) { const r = kiesStartwoning(stand, id); if (r.ok) stand = r.state; return r; }
export const resetStartwoning = () => { stand = readStartwoning(undefined); };
