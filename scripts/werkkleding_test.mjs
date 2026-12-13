// Werkkleding bij een dienst (golf4-g2-npc): aan bij het begin, de eigen kleren terug bij het einde, nooit in de save.
import fs from 'node:fs';
import { WERKKLEDING, heeftWerkkleding, werkWornVoor, werkkledingAan, werkkledingUit, draagtWerkkleding } from '../game/js/werkkleding.js';
import { cleanOutfitCode, encodeOutfit, resetClothing, effectiveWorn, wornPieces, setKit, kitActive, getClothingSave, localOutfitCode, decodeOutfit, onKitChange } from '../game/js/clothing.js';
import { BAAN_IDS, vakVanBaan } from '../game/js/loopbaan.js';
import { parsePiece, pieceSlot } from '../game/js/clothingdata.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

// elk uniform bestaat: elk stuk is een echt stuk in de goede kleur, geen slot dubbel, en broek en schoenen zijn er
for (const [vak, def] of Object.entries(WERKKLEDING)) {
  const slots = def.worn.map((p) => { const x = parsePiece(p); ok(!!x, `${vak}: ${p} bestaat`); return x ? x.item.slot : null; });
  ok(new Set(slots).size === slots.length, `${vak}: elk slot één keer`);
  ok(slots.includes('bottom') && slots.includes('shoes'), `${vak}: broek en schoenen`);
  ok(!!def.label && !/winter|sneeuw/i.test(def.label), `${vak}: een label`);
}
// banen met werkkleding en zonder
ok(heeftWerkkleding('lijn') && heeftWerkkleding('taxi') && heeftWerkkleding('boerderij') && heeftWerkkleding('kamerkoning') && heeftWerkkleding('snackwagen'), 'de bekende banen hebben kleding');
ok(!heeftWerkkleding('cabaret') && !heeftWerkkleding('kermisdraai'), 'een podium of de kermis heeft een eigen kostuum');
const metKleding = BAAN_IDS.filter((b) => heeftWerkkleding(b));
ok(metKleding.length >= 40, 'de meeste bijbanen hebben kleding', String(metKleding.length));

// aan en uit, de eigen kleren blijven heel
resetClothing();
const eigen = JSON.stringify(wornPieces('tammo'));
let kitwissels = 0; const stop = onKitChange(() => { kitwissels++; });
ok(werkkledingAan('tammo', 'lijn') === 'Dienstkleding', 'de dienst begint: dienstkleding aan');
ok(kitwissels === 1, 'het uiterlijk wordt vernieuwd (de luisteraar van shops.js)');
const nu = effectiveWorn('tammo');
ok(nu.outer === 'uniformjas.marine' && nu.top === 'overhemd.wit', 'het uniform is te zien', JSON.stringify(nu));
ok(JSON.stringify(wornPieces('tammo')) === eigen, 'de eigen kleren in de kast zijn niet aangeraakt');
ok(draagtWerkkleding('tammo') && !draagtWerkkleding('anita'), 'alleen Tammo draagt het');
const code = decodeOutfit(localOutfitCode());
ok(code && (code.outer === 'uniformjas.marine' || Object.values(code).includes('uniformjas.marine')), 'de anderen zien het uniform in de outfitcode');
ok(!JSON.stringify(getClothingSave()).includes('uniformjas'), 'het staat nooit in de save');
ok(werkkledingUit('tammo') && !kitActive('tammo') && JSON.stringify(wornPieces('tammo')) === eigen, 'einde van de dienst: je eigen kleren terug');
ok(kitwissels === 2, 'en het uiterlijk wordt weer vernieuwd');
ok(!werkkledingUit('tammo'), 'uitdoen zonder werkkleding doet niets');
stop();

// een clubtenue blijft: werkkleding legt zich er niet overheen en haalt het niet weg
setKit('tammo', { worn: { top: 'tshirt.groen', bottom: 'korte_broek.marine', shoes: 'gympen.wit' }, extras: { nummer: 9 } });
ok(werkkledingAan('tammo', 'lijn') === null, 'tijdens een wedstrijd geen werkkleding');
ok(!werkkledingUit('tammo') && kitActive('tammo'), 'en het einde van een dienst haalt het clubtenue niet weg');
setKit('tammo', null);
// een baan zonder kleding, en rommel
ok(werkkledingAan('tammo', 'cabaret') === null && !kitActive('tammo'), 'een baan zonder kleding laat je zoals je was');
ok(werkkledingAan(null, 'lijn') === null && werkkledingAan('tammo', 'bestaatniet') !== undefined, 'rommel breekt niets');
werkkledingUit('tammo'); setKit('tammo', null);
ok(werkWornVoor('lijn', () => null).worn && Object.keys(werkWornVoor('lijn', () => null).worn).length === 0, 'een onbekend stuk valt weg');

// een medespeler ziet het: elk werkpak past in de outfitcode die over het net gaat (coopplayers.js cleanOutfitCode: hoogstens 80 tekens)
const BAAN_VAN_VAK = { bus: 'lijn', taxi: 'taxi', bezorg: 'bezorger', vracht: 'vracht', water: 'rondvaart', handhaving: 'boa', kantoor: 'loket', horeca: 'snackwagen', landbouw: 'boerderij', klus: 'tjalke' };
for (const vak of Object.keys(WERKKLEDING)) {
  const worn = werkWornVoor(BAAN_VAN_VAK[vak], (p) => pieceSlot(p));
  const code = encodeOutfit({ hair: 'kort.zwart', body: 'normaal', ...worn.worn });
  ok(typeof code === 'string' && code.length <= 80 && cleanOutfitCode(code) === code, `${vak}: de outfitcode past op de lijn (${code && code.length} tekens)`);
}

// de bedrading
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(src('sidejobs.js').includes('werkkledingAan(p.character, job.id)') && src('sidejobs.js').includes('werkkledingUit(hoofdspeler(world).character)'), 'sidejobs: aan bij de start, uit bij het einde');
ok(src('shops.js').includes('Je draagt je werkkleding'), 'shops: toets 6 legt uit waarom je niet wisselt');
console.log(`werkkleding_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
