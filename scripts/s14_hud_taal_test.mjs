// S14 (0.72): taal en eerste uur. Besluiten in docs/BESLUITEN-0.72.md.
//  #1617 de zender heet Bonkbeats, nergens meer 'Tokkie' in speltekst; #1674/#1657 een ronde in een bijbaan heet ronde (klus alleen
//  voor het Klusjesbord en Bezit); #1615 het eerste wapen krijgt een kaart; #1616 in de lucht stapt niemand uit het toestel.
//   node scripts/s14_hud_taal_test.mjs
import { readFileSync } from 'node:fs';
import { CHANNELS } from '../game/js/radiochannels.js';
import { checkText } from './text_audit.mjs';
import { HINTS, pickHint, situation, SETTLE } from '../game/js/hintkit.js';
import './node3d.mjs';
const { heliExitBlock } = await import('../game/js/heliflight.js');
const { planeExitBlock } = await import('../game/js/planecontrol.js');
let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

// #1617: de zender
const kanaal = (CHANNELS || []).find((c) => c.id === 'tokkie');
ok(kanaal && kanaal.name === 'Bonkbeats' && kanaal.id === 'tokkie', 'de zender heet Bonkbeats; het id blijft tokkie (opslag en protocol)', kanaal && kanaal.name);
const tekst = [kanaal.name, kanaal.dj, kanaal.sub, kanaal.ident, ...kanaal.lines].join(' ');
ok(!/tokkie/i.test(tekst), 'geen Tokkie in wat de speler ziet of hoort van de zender');
ok(/Bonkbeats/.test(kanaal.ident) && kanaal.lines.some((l) => /^Bonkbeats,/.test(l)), 'de DJ noemt de nieuwe naam');
const bron = readFileSync(new URL('../game/js/radiochannels.js', import.meta.url), 'utf8');
ok(!/Tokkie/.test(bron), 'radiochannels.js noemt Tokkie niet meer (alleen het id in kleine letters)');

// #1674 en #1657: bijbaan of klus
const regel = (t) => checkText(t).some((f) => f.rule === 'bijbaan-klus');
ok(regel('Rond een klus af bij een bijbaantje'), 'een klus in een bijbaan wordt gevonden');
ok(regel('De bijbaan huurt een machine per klus'), 'ook als bijbaan voorop staat');
ok(!regel('Werk een ronde af bij een bijbaantje'), 'een ronde in een bijbaan is goed');
ok(!regel('Het Klusjesbord heeft vandaag drie klussen voor je'), 'klus voor het Klusjesbord is goed');
ok(!regel('Een klusje voor Sjabbe levert dertig euro op.'), 'een klusje is goed');
ok(checkText('Zet Beweging beperken aan').some((f) => f.rule === 'instellingnaam') && !checkText('Zet Minder beweging aan').some((f) => f.rule === 'instellingnaam'), 'de instelling heet Minder beweging');
{ const bl = (t) => checkText(t).some((f) => f.rule === 'beletselteken'); ok(bl('Nou.... daar gaan we') && bl('Even wachten….') && bl('Even wachten.…') && !bl('Even wachten...') && !bl('Even wachten…'), 'een beletselteken heeft geen extra punten (#1657)'); }
for (const f of ['achievements.js', 'bijbaanhulp.js', 'coopbijbaan.js']) ok(!/klus(sen)?\b[^.\n]{0,40}bijbaan|bijbaan[^.\n]{0,40}\bklus(sen)?\b/i.test(readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), `${f}: geen klus in een bijbaan`);

// #1615 (C017): het eerste wapen
const kaart = HINTS.find((h) => h.id === 'wp-eerste');
ok(kaart && kaart.kind === 'wapen', 'er is een kaart voor het eerste wapen');
const ver = (w, extra = {}) => ({ weapon: situation({ weapon: w, ...extra }).weapon });
ok(ver('pistol').weapon === 'ranged' && ver('fists').weapon === null && ver(undefined).weapon === null, 'situation: wapen telt, vuisten niet');
const klok = { playT: 700, lastAt: -Infinity, inT: SETTLE + 1 };
const st = (o) => ({ vehicle: null, minigame: null, wanted: 0, dead: false, paused: false, weapon: null, ...o });
ok(pickHint(st({ weapon: 'ranged' }), new Set(), klok) === kaart, 'met een wapen in de hand komt de kaart');
ok(pickHint(st({ weapon: 'ranged' }), new Set(['wp-eerste']), klok) === null, 'maar een keer');
ok(pickHint(st({ weapon: 'ranged', wanted: 2 }), new Set(), klok) === null, 'niet tijdens een achtervolging');
ok(pickHint(st({ weapon: 'ranged' }), new Set(), { ...klok, playT: 60 }) === null, 'niet in de eerste twee minuten');
ok(pickHint(st({ weapon: 'ranged', vehicle: 'auto' }), new Set(['v-auto']), klok) === null, 'niet in een voertuig');
ok(pickHint(st({ weapon: null }), new Set(), klok) === null, 'zonder wapen niets');
ok(kaart.body.length < 220 && !/\b(the|and|press)\b/i.test(kaart.body) && /deel van je geld/.test(kaart.body), 'korte Nederlandse tekst, zonder getoond geweld');

// #1616: laat zoals het is, met een reden bij de weigering
ok(/landen/i.test(heliExitBlock({ isHeli: true, onGround: false })), 'heli in de lucht: eerst landen');
ok(/landen/i.test(planeExitBlock({ plane: { onGround: false, speed: 40 } })), 'vliegtuig in de lucht: eerst landen');
ok(planeExitBlock({ plane: { onGround: true, speed: 0 } }) === '', 'stilstaand op de baan mag uitstappen');

console.log(fails ? `s14_hud_taal_test: ${fails} fout(en) van ${n}` : `s14_hud_taal_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
