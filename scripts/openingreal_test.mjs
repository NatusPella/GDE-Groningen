// Test van de echte openingstijden (game/js/openingreal.js): de index op plek en soort, de typestandaard, altijd-open en de data van game/data/openingstijden.json.
import fs from 'node:fs';
import { laadOpeningstijden, createOpeningIndex, standardSpec, TYPE_STANDAARD, isOpenAt, closedLine, openingOf, setOpeningIndex, sourceOf, todayHours } from '../game/js/openingreal.js';
import { parseOpeningHours } from '../game/js/openinghours.js';
let fails = 0, n = 0;
const check = (naam, ok, extra = '') => { n++; if (!ok) { fails++; console.error('FOUT', naam, extra); } };
const SU = 0, MO = 1, SA = 6;
// 1: elke typestandaard is leesbaar
for (const [kind, subs] of Object.entries(TYPE_STANDAARD)) for (const sub of Object.keys(subs)) {
  const s = standardSpec(kind, sub === '_' ? null : sub);
  check(`standaard ${kind}/${sub} leesbaar`, s.ok, s.reason);
}
// 2: de typestandaarden uit de opdracht
setOpeningIndex(createOpeningIndex({ rijen: [], uren: [] }));
check('supermarkt 08-21 ma', isOpenAt('winkel', 'supermarkt', 8.5, { day: MO }) && !isOpenAt('winkel', 'supermarkt', 21.5, { day: MO }) && !isOpenAt('winkel', 'supermarkt', 7.5, { day: MO }));
check('bakker 07-17', isOpenAt('winkel', 'bakker', 7.2, { day: MO }) && !isOpenAt('winkel', 'bakker', 17.2, { day: MO }));
check('kapper di-za 09-18, maandag dicht', !isOpenAt('winkel', 'kapper', 12, { day: MO }) && isOpenAt('winkel', 'kapper', 12, { day: 2 }) && isOpenAt('winkel', 'kapper', 12, { day: SA }));
check('café 11-02, 1 uur nog open', isOpenAt('horeca', 'cafe', 1, { day: MO }) && !isOpenAt('horeca', 'cafe', 10, { day: MO }) && isOpenAt('horeca', 'cafe', 23, { day: MO }));
check('kantoor 09-17 doordeweeks, weekend dicht', isOpenAt('kantoor', null, 10, { day: MO }) && !isOpenAt('kantoor', null, 10, { day: SA }) && !isOpenAt('kantoor', null, 17.5, { day: MO }));
check('politie altijd', isOpenAt('publiek', 'politie', 3, { day: SU }));
check('woning altijd (geen regel)', isOpenAt('woning', null, 3, { day: SU }));
check('schuur altijd', isOpenAt('garage', 'schuur', 4, { day: SA }));
// 3: altijd open (eigen pand, scene, missie)
check('ctx.always: dicht pand toch open', isOpenAt('kantoor', null, 3, { day: SU, always: true }));
check('ctx.always: openingOf', openingOf('kantoor', null, { always: true }).join() === '0,24');
// 4: de echte tijden van een zaak winnen van de standaard, op plek en soort
const idx = createOpeningIndex({ uren: ['Mo-Su 10:00-22:00', 'Mo-Fr 06:00-14:00'], rijen: [[100, 100, 'winkel', 'supermarkt', 0], [500, 500, 'winkel', 'bakker', 1]] });
setOpeningIndex(idx);
check('index grootte', idx.size === 2);
check('osm-tijden op de plek', isOpenAt('winkel', 'supermarkt', 21.5, { day: SU, x: 102, y: 99 }) && !isOpenAt('winkel', 'supermarkt', 22.5, { day: MO, x: 102, y: 99 }));
check('bron osm', sourceOf('winkel', 'supermarkt', { x: 102, y: 99 }) === 'osm');
check('te ver weg: standaard', !isOpenAt('winkel', 'supermarkt', 21.5, { day: MO, x: 160, y: 100 }) && sourceOf('winkel', 'supermarkt', { x: 160, y: 100 }) === 'standaard');
check('andere soort telt niet', sourceOf('horeca', 'cafe', { x: 100, y: 100 }) === 'standaard');
check('bakker osm: za dicht', !isOpenAt('winkel', 'bakker', 8, { day: SA, x: 500, y: 501 }) && isOpenAt('winkel', 'bakker', 8, { day: MO, x: 500, y: 501 }));
check('zonder plek: standaard', sourceOf('winkel', 'supermarkt', {}) === 'standaard');
// 5: de melding met de echte tijden
check('melding echte tijden', closedLine('winkel', 'supermarkt', { day: MO, hour: 23, x: 100, y: 100 }) === 'Gesloten. Morgen open van 10:00 tot 22:00.', closedLine('winkel', 'supermarkt', { day: MO, hour: 23, x: 100, y: 100 }));
check('melding vroeg', closedLine('winkel', 'supermarkt', { day: MO, hour: 6, x: 100, y: 100 }) === 'Gesloten. Open van 10:00 tot 22:00.');
check('melding standaard', closedLine('kantoor', null, { day: MO, hour: 7 }) === 'Gesloten. Open van 09:00 tot 17:00.', closedLine('kantoor', null, { day: MO, hour: 7 }));
check('todayHours', todayHours('kantoor', null, { day: SA }) === '' && todayHours('kantoor', null, { day: MO }) === 'Open van 09:00 tot 17:00');
// 6: de echte data
const data = JSON.parse(fs.readFileSync(new URL('../game/data/openingstijden.json', import.meta.url), 'utf8'));
const idx2 = createOpeningIndex(data);
check('data heeft duizend zaken', idx2.size > 1000, String(idx2.size));
check('data: geen namen of contactgegevens', !/"(naam|name|phone|website|email|contact|addr)/i.test(JSON.stringify(data).slice(0, 4000)));
check('data: elke tijdtekst leesbaar', data.uren.every((u) => parseOpeningHours(u).ok));
const soorten = new Set(data.rijen.map((r) => r[2]));
check('data: winkel, horeca en publiek', soorten.has('winkel') && soorten.has('horeca') && soorten.has('publiek'));
check('data: rij is x, y, soort, variant, index', data.rijen.every((r) => Number.isFinite(r[0]) && Number.isFinite(r[1]) && typeof r[2] === 'string' && data.uren[r[4]]));
// de eerste supermarkt met echte tijden is open op een tijd waarop zijn eigen tijden dat zeggen
const sm = data.rijen.find((r) => r[2] === 'winkel' && r[3] === 'supermarkt');
if (sm) { setOpeningIndex(idx2); const s = parseOpeningHours(data.uren[sm[4]]); check('data: plek geeft zijn eigen tijden', isOpenAt('winkel', 'supermarkt', 12, { day: MO, x: sm[0], y: sm[1] }) === (s.always || s.week[MO].some(([a, b]) => 12 >= a && 12 < b))); }
// de lader haalt het eigen bestand van het spel (een nepfetch, geen netwerk)
globalThis.fetch = async (u) => ({ ok: true, json: async () => data });
const geladen = await laadOpeningstijden('file:///spel/index.html');
check('lader', geladen.size === idx2.size);
if (fails) { console.error(`${fails} van ${n} fout`); process.exit(1); }
console.log(`openingreal_test: ${n} gevallen ok`);
