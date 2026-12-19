// De soorten activiteit op de kaart (playtest 19-12, docs/KAART-ONTWERP.md): één vaste beeldtaal van VORM + KLEUR + GLYPH per
// soort, zodat je een verhaalmissie, een bijbaan, een minigame en een winkel uit elkaar houdt, ook zonder kleur (kleurenblind:
// de vorm alleen zegt het al). Puur en Node-safe; de kleuren komen uit de DS3-tokens (kaartkleuren.js), gedempt gemengd met het
// glas, op één accent na: de actieve missie in geel. mapview.js en de minikaart tekenen de vorm achter het bestaande icoon
// (activityshapes.js), de legenda en de filters lezen deze tabel. Alle tekst is Nederlands, zonder merken.
import { dsKleur, meng, WATER_BLAUW } from './kaartkleuren.js';

// De vormen. Elke vorm is uniek per soort; de glyph is een betekenisnaam uit iconmap.js (ICON_MAP).
export const SHAPES = Object.freeze(['ruit', 'ruit-open', 'cirkel', 'zeshoek', 'driehoek', 'vierkant', 'vierkant-rond', 'achthoek', 'huis', 'schild', 'capsule', 'ster', 'pijl', 'capsule-klein']);

// De families: één gedempte kleur per familie (zeven), zodat de kaart rustig blijft. De familie is ook de filtergroep.
// k: de kleur bij gewone weergave (gedempt), uit de tokens gemengd.
const FAM = {
  verhaal: () => meng(dsKleur('ink-geel'), dsKleur('glas'), 0.32),
  werk: () => meng(dsKleur('licht-groen'), dsKleur('glas'), 0.3),
  vermaak: () => meng(meng(dsKleur('ink-roze'), WATER_BLAUW, 0.5), dsKleur('glas'), 0.1), // paars: roze over het grachtwater
  winkels: () => meng(dsKleur('amber-tx'), dsKleur('creme'), 0.2), // bruin: de amberinkt opgelicht
  diensten: () => meng(dsKleur('rood-glas'), dsKleur('glas'), 0.12),
  reizen: () => meng(WATER_BLAUW, dsKleur('creme'), 0.18),
  thuis: () => meng(dsKleur('creme'), dsKleur('glas'), 0.12),
};
export const FAMILIES = Object.freeze(Object.keys(FAM));
export const FAMILY_LABEL = Object.freeze({ verhaal: 'Verhaal', werk: 'Werk', vermaak: 'Vermaak', winkels: 'Winkels en eten', diensten: 'Diensten', reizen: 'Reizen', thuis: 'Thuis en spelers' });
export const familyColor = (fam) => (FAM[fam] ? FAM[fam]() : dsKleur('creme'));
// Het ene accent per scherm: wat er nu toe doet (de actieve missie, het doel dat je volgt).
export const accentColor = () => dsKleur('ink-geel');

// minTier: vanaf welk zoomniveau (maptiers.js: 0 provincie, 1 regio, 2 stad, 3 wijk, 4 straat) de soort op de kaart komt.
// belangrijk: telt mee bij het filter "Alleen belangrijk" (standaard aan).
export const ACTIVITY_TYPES = Object.freeze([
  { id: 'verhaal', label: 'Verhaalmissie', fam: 'verhaal', shape: 'ruit', glyph: 'verhaal', minTier: 0, belangrijk: true },
  { id: 'zijverhaal', label: 'Zijverhaal', fam: 'verhaal', shape: 'ruit-open', glyph: 'rol', minTier: 2, belangrijk: true },
  { id: 'bijbaan', label: 'Bijbaan en loopbaan', fam: 'werk', shape: 'cirkel', glyph: 'geldhand', minTier: 2, belangrijk: true },
  { id: 'minigame', label: 'Minigame en sport', fam: 'vermaak', shape: 'zeshoek', glyph: 'spel', minTier: 2, belangrijk: false },
  { id: 'wedstrijd', label: 'Wedstrijd en race', fam: 'vermaak', shape: 'driehoek', glyph: 'vlag', minTier: 2, belangrijk: false },
  { id: 'winkel', label: 'Winkel', fam: 'winkels', shape: 'vierkant', glyph: 'winkel', minTier: 3, belangrijk: false },
  { id: 'horeca', label: 'Horeca', fam: 'winkels', shape: 'vierkant-rond', glyph: 'koffie', minTier: 4, belangrijk: false },
  { id: 'garage', label: 'Garage en tuning', fam: 'winkels', shape: 'achthoek', glyph: 'gereedschap', minTier: 3, belangrijk: false },
  { id: 'huis', label: 'Thuis en woningen', fam: 'thuis', shape: 'huis', glyph: 'thuis', minTier: 0, belangrijk: true },
  { id: 'dienst', label: 'Dienst (tank, zorg, politie, bank)', fam: 'diensten', shape: 'schild', glyph: 'ehbo', minTier: 3, belangrijk: false },
  { id: 'reispunt', label: 'Station, halte en haven', fam: 'reizen', shape: 'capsule', glyph: 'trein', minTier: 1, belangrijk: true },
  { id: 'verzamel', label: 'Uitkijkpunt en vondst', fam: 'vermaak', shape: 'ster', glyph: 'verrekijker', minTier: 1, belangrijk: true },
  { id: 'speler', label: 'Jij en medespelers', fam: 'thuis', shape: 'pijl', glyph: 'speler', minTier: 0, belangrijk: true, altijd: true },
  { id: 'livebus', label: 'Live bus', fam: 'reizen', shape: 'capsule-klein', glyph: 'bus', minTier: 3, belangrijk: false },
]);
export const TYPE_BY_ID = Object.freeze(Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.id, t])));

// Een kaartsoort (de `kind` van mapview.js en de minikaart) naar zijn activiteitsoort, of null (route, politie, gevaar: die hebben
// hun eigen tekening en horen niet bij een activiteit).
export function activityOf(kind) {
  if (typeof kind !== 'string') return null;
  if (kind === 'player' || kind === 'partner') return 'speler';
  if (kind === 'missionIdle' || kind.startsWith('mi-') || kind.startsWith('ma-') || kind === 'missionActive') return 'verhaal';
  if (kind === 'waypoint' || kind.startsWith('pg-') || kind === 'dorp' || kind === 'dorpKlaar') return 'zijverhaal';
  if (kind.startsWith('sj-') && kind !== 'sj-target' && kind !== 'sj-dot') return 'bijbaan';
  if (kind === 'padel' || kind === 'pigeon' || kind === 'ballon' || kind === 'heli' || kind === 'onderdeel' || kind === 'wrakduik') return 'minigame';
  if (kind.startsWith('act-')) return kind === 'act-safehuis' ? 'huis' : 'minigame';
  if (kind === 'streekuitdaging') return 'wedstrijd';
  if (kind === 'horeca') return 'horeca';
  if (kind === 'garage' || kind === 'shop-auto' || kind === 'shop-tuning') return 'garage';
  if (kind.startsWith('shop-')) return 'winkel';
  if (kind.startsWith('home') || kind === 'own' || kind.startsWith('perceel-eigen')) return 'huis';
  if (kind === 'hospital' || kind === 'politiebureau') return 'dienst';
  if (kind === 'station' || kind === 'ov-halte') return 'reispunt';
  if (kind === 'livebus' || kind === 'kaapbus' || kind === 'roosterbus') return 'livebus';
  if (kind === 'uitkijkpunt' || kind === 'landmark' || kind === 'monument' || kind === 'wereldeinde' || kind === 'beppe' || kind === 'eierbalTip') return 'verzamel';
  return null;
}

// De kleur van een soort: het accent als hij nu actief is (de missie die loopt, het doel dat je volgt), anders de gedempte familie.
// Een gedane of slapende plek (gedaan) is nog stiller: half doorzichtig in mapview.js (DONE_ALPHA).
export const DONE_ALPHA = 0.45;
export function typeColor(id, { actief = false } = {}) {
  const t = TYPE_BY_ID[id];
  if (!t) return dsKleur('creme');
  return actief ? accentColor() : familyColor(t.fam);
}

// --- filters ("Alleen belangrijk" standaard aan) ---------------------------------------------------------------
// Het filter per familie staat in de bestaande lagen (mapfilters.js); dit is de ene extra schakelaar: met "Alleen belangrijk" aan
// tonen ver uitgezoomd alleen de belangrijke soorten (verhaal, bijbaan, huis, reispunten, uitkijkpunten), plus wat je zelf als doel
// koos; de rest komt pas vanaf de wijk.
export function typeVisible(id, { alleenBelangrijk = true, tier = 4, isGoal = false } = {}) {
  const t = TYPE_BY_ID[id];
  if (!t) return true;
  if (isGoal || t.altijd) return true;
  // "Alleen belangrijk" schuift de kleine soorten op naar de wijk (horeca naar de straat): ver uitgezoomd blijft de kaart rustig,
  // dichtbij, waar je ze nodig hebt, komen ze toch
  const from = alleenBelangrijk && !t.belangrijk ? Math.max(t.minTier, 3) : t.minTier;
  return tier >= from;
}

// De legenda: per familie de soorten, in vaste volgorde.
export function legendRows() {
  return FAMILIES.map((fam) => ({ fam, label: FAMILY_LABEL[fam], kleur: familyColor(fam), types: ACTIVITY_TYPES.filter((t) => t.fam === fam) }));
}
