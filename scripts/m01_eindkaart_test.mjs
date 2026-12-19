// De eindkaart van M01 klopt met de outro en met de echte volgende stap (S8c, #1484). De kaart zei "Nieuw doel: Berend wil het bakkie nog
// een keer, op de Vismarkt", terwijl Tessa in de outro (M01.6) zegt "Eerst pinnen en inschrijven" en in M01.5 "Die pin ik morgenochtend".
// De volgende stap van het verhaal is sinds #1368 de soep bij Beppe (N3; daarvoor de rit voor Berend, h1x-bakkie). De kaart (bigmoment.js kaartRegel, 14 woorden) moet
// beide dragen: pinnen is voor morgen, nu de Vismarkt. Puur: de bron van missions_nieuw.js (die importeert three), storyarc en script.json.
//   node scripts/m01_eindkaart_test.mjs
import fs from 'node:fs';
import { kaartRegel, MAX_WOORDEN } from '../game/js/bigmoment.js';
const { STEPS } = await import('../game/js/storyarc_nieuw.js');

let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };

const bron = fs.readFileSync(new URL('../game/js/missions_nieuw.js', import.meta.url), 'utf8');
const blok = bron.slice(bron.indexOf('// M01 Nul krassen'));
const outro = (/outro: (?:'([^']+)'|"([^"]+)")/.exec(blok) || []).slice(1).find(Boolean) || '';
ok(outro, 'de outro van bakkiestunt gevonden');

const i = STEPS.findIndex((s) => s.id === 'M01');
const volgende = STEPS[i + 1];
ok(volgende && volgende.goal && volgende.goal.type === 'reis', 'na M01 komt een reisstap', volgende && volgende.id);
const plek = volgende ? String(volgende.goal.to).replace(/^de /, '') : '?';

const kaart = kaartRegel(outro);
const woorden = kaart.split(' ').filter(Boolean).length;
ok(kaart === outro.replace(/\s+/g, ' ').trim(), 'de hele outro past op de kaart (niets valt weg)', `${woorden} van ${MAX_WOORDEN} woorden: ${kaart}`);
ok(/Nieuw doel:/.test(kaart) && kaart.includes(plek), `de kaart noemt het nieuwe doel en de plek van de volgende stap (${plek})`, kaart);
// #1368 (19-12): na M01 komt de soep bij Beppe (N3); de kaart noemt wie in de lead van die stap belt
ok(/Beppe/.test(kaart) && /Beppe/.test(volgende.lead[1]), 'de kaart noemt Beppe, net als de lead van de volgende stap', kaart);

const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const tekst = (id) => ((script.scenes.find((s) => s.id === id) || {}).lines || []).map((l) => l.text).join(' ');
ok(/pinnen/i.test(tekst('M01.6')) && /morgen/i.test(tekst('M01.5')), 'de outro zegt eerst pinnen, M01.5 zegt morgenochtend');
ok(/pinnen/i.test(kaart) && /morgen/i.test(kaart), 'de kaart zegt dat pinnen pas morgen kan, dus geen tegenspraak met de outro', kaart);

console.log(bad ? `m01_eindkaart_test: ${bad} van ${n} fout` : `m01_eindkaart_test: ${n} controles ok`);
process.exitCode = bad ? 1 : 0;
