// De eerste rit (23-11, akte 1 op eindniveau): van de flat in Paddepoel naar Berend bij het Martinikerkhof praten Tammo en Tessa
// onderweg. Het script heeft pas na M04 een autogesprek; de verhaalloze praat over plekken, wijken en het weer (banterlines.js) staat
// weer in de pool van banter.js. Deze test houdt dat zo: de wijken en plekken langs de route hebben een wisseling die kan spelen
// (geen poort op een oude H-code) en die is opgenomen, en banter.js neemt ze op in de pool.
//   node scripts/eerste_rit_test.mjs
import fs from 'node:fs';
import { BANTER } from '../game/js/banterlines.js';

let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };
const manifest = JSON.parse(fs.readFileSync(new URL('../game/audio/voicelines/banter/manifest.json', import.meta.url), 'utf8'));
const WIE = { T: 'Tammo', A: 'Anita' };
const opgenomen = (ex) => ex.lines.every((l) => manifest[`${WIE[l[0]]}|${l[1]}`]);
const kanSpelen = (ex) => ![].concat(ex.needs || []).some((id) => /^H\d+$/.test(id)); // een poort op een oude H-code gaat nooit open

const bron = fs.readFileSync(new URL('../game/js/banter.js', import.meta.url), 'utf8');
ok(/export const PLEK_PRAAT = BANTER\.filter\(\(ex\) => \/\^\(place\|wijk\|situation\):\/\.test\(ex\.trigger\)\)/.test(bron), 'banter.js neemt plek-, wijk- en situatiepraat uit banterlines.js');
ok(/indexPool\(\[\.\.\.banterExchanges\(\), \.\.\.PLEK_PRAAT, \.\.\.rideExchanges\(\)\]\)/.test(bron), 'de pool is het script plus de plekpraat plus het ritgesprek uit de opening');

// V2 (kwaliteitsronde 0.70): het middendeel van het keukengesprek uit de openingsfilm is het gesprek onderweg naar de Vismarkt geworden.
// Het speelt op de eerste rit (een van RIDE_STEPS is de volgende stap), meteen en niet pas na de pauze van 75 s, met de opnames van de film,
// en een onderbroken ritgesprek komt terug zoals een nabespreking.
{
  const film = await import('../game/js/openingfilm.js');
  const lines = JSON.parse(fs.readFileSync(new URL('../game/audio/voicelines/lines/manifest.json', import.meta.url), 'utf8'));
  const { STEPS } = await import('../game/js/storyarc.js');
  const ex = film.rideExchanges();
  ok(ex.length === film.RIDE_STEPS.length && ex.every((e) => e.id === 'opening-rit' && e.soon), 'één ritgesprek (één id, dus één keer gehoord) op elke stap van de eerste rit');
  ok(film.RIDE_STEPS[0] === 'h1-vismarkt' && film.RIDE_STEPS.every((id) => STEPS.some((s) => s.id === id)), 'de ritstappen bestaan en de eerste is de rit naar de Vismarkt', film.RIDE_STEPS.join(','));
  const i0 = STEPS.findIndex((s) => s.id === 'M00'), iM01 = STEPS.findIndex((s) => s.id === 'M01'), iV = STEPS.findIndex((s) => s.id === 'h1-vismarkt');
  ok(iV > i0 && iV < iM01, 'de rit naar de Vismarkt komt direct na de opening, voor M01');
  ok(ex[0].lines.length >= 5 && ex[0].lines.every((l) => lines[l[4] + '|' + l[1]] && l[3] === 'lines'), 'elke regel van het ritgesprek heeft zijn opname uit de film', ex[0].lines.filter((l) => !lines[l[4] + '|' + l[1]]).map((l) => l[1]).join(' / '));
  ok(ex[0].lines.every((l, k) => k === 0 || l[0] !== ex[0].lines[k - 1][0]), 'Tammo en Tessa wisselen elkaar af');
  ok(!film.RIDE_LINES.some((r) => film.LINES.some((l) => l.id === r.id || l.text === r.text)), 'een regel staat in de film of in de rit, niet in beide');
  ok(/if \(ex && ex\.soon\) \{ start\(ex, ex\.lines, 'story'\); return; \}/.test(bron) && bron.indexOf('ex.soon) { start') < bron.indexOf('if (since < GLOBAL_CD) return;'), 'het ritgesprek wacht niet op de algemene pauze');
  ok(/tk\.kind === 'after' \|\| \(tk\.ex && tk\.ex\.soon\)/.test(bron), 'een onderbroken ritgesprek komt terug');
  // F3g (0.70): de oude opening (de terugval voor de film) speelt de hele keuken, L16-L21 erbij; wie die hoorde, hoort ze niet nog eens in de auto
  const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
  const keuken = script.scenes.find((sc) => sc.id === 'C00.2');
  ok(film.RIDE_LINES.every((r) => keuken.lines.some((l) => l.text === r.text)), 'de oude keuken (C00.2) bevat de regels van het ritgesprek nog');
  const story = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
  ok(story.includes("m.markBanterHeard('opening-rit')") && story.includes("act.def.set === 'keuken' && !skipped && !replaced) rideTalkHeard()") && story.includes('onEnd: (skipped) => { if (!skipped) rideTalkHeard(); openingKlaar(); }'), 'na de oude keuken (of de oude baan) geldt het ritgesprek als gehoord');
  ok(bron.includes('export function markBanterHeard(id)') && /const fresh = all\.filter\(\(ex\) => !heard\[ex\.id\]\);\n  if \(fresh\.length\) return [^\n]+\n  if \(!repeat\) return null;/.test(bron), 'een gehoord ritgesprek komt niet terug (pick zonder herhaling)');
}

// de route van de eerste rit: Paddepoel, via Selwerd of de Professorenbuurt en de Noorderplantsoenbuurt de binnenstad in, langs d'Olle Grieze
const ROUTE = ['wijk:Paddepoel', 'wijk:Selwerd', 'wijk:Noorderplantsoenbuurt', 'wijk:Binnenstad', 'place:Martinitoren'];
for (const trig of ROUTE) {
  const ex = BANTER.filter((e) => e.trigger === trig && kanSpelen(e));
  ok(ex.length >= 1, `${trig}: er is praat die kan spelen`);
  ok(ex.some(opgenomen), `${trig}: en die is opgenomen`);
}
const plek = BANTER.filter((e) => /^(place|wijk|situation):/.test(e.trigger));
const regels = plek.flatMap((e) => e.lines);
const metStem = regels.filter((l) => manifest[`${WIE[l[0]]}|${l[1]}`]).length;
ok(metStem / regels.length >= 0.95, 'de plekpraat is (bijna) helemaal opgenomen', `${metStem}/${regels.length}`);
ok(plek.every((e) => e.lines.every((l) => !/\bde Grunn\b/i.test(l[1]))), 'nooit "de Grunn"');

console.log(bad ? `eerste_rit_test: ${bad} van ${n} fout` : `eerste_rit_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
