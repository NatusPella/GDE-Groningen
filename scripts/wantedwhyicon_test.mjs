// Het waarom van een ster als icoon (#1675): elke soort heeft een groep en een bestaand icoon, de sterren raken zichtbaar vol.
//   node scripts/wantedwhyicon_test.mjs
import { WHY_GROEPEN, WHY_GROEP, whyIcoon, sterStanden, wantedWhyModel, MAX_STERREN } from '../game/js/wantedwhyicon.js';
import { WANTED_WHY, WANTED_OWN_CARD, theftWhyKind } from '../game/js/wantedwhy.js';
import { iconBekend } from '../game/js/icons.js';
import { wordCount } from '../game/js/hudtext.js';
let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

for (const k of Object.keys(WANTED_WHY)) {
  const w = whyIcoon(k);
  ok(w && WHY_GROEPEN[w.groep], `elke soort heeft een groep: ${k}`);
  ok(w && w.tekst === WANTED_WHY[k], `de regel blijft die van wantedwhy.js: ${k}`);
}
for (const k of Object.keys(WHY_GROEP)) ok(WANTED_WHY[k], `geen groep voor een soort die niet bestaat: ${k}`);
for (const [g, d] of Object.entries(WHY_GROEPEN)) {
  ok(iconBekend(d.icoon), `icoon van ${g} staat in iconmap.js`, d.icoon);
  ok(wordCount(d.label) <= 3 && /^[A-Z]/.test(d.label), `label van ${g} kort en met hoofdletter`);
  ok(Object.values(WHY_GROEP).includes(g), `groep ${g} wordt gebruikt`);
}
for (const k of [theftWhyKind({}), theftWhyKind({ isBike: true }), theftWhyKind({ isScooter: true }), theftWhyKind({ isBoat: true })]) ok(whyIcoon(k), `diefstalsoort ${k} heeft een icoon`);
for (const k of WANTED_OWN_CARD) ok(whyIcoon(k) === null, `soort met eigen kaart krijgt geen tweede icoon: ${k}`);
ok(whyIcoon('bestaat-niet') === null && whyIcoon(undefined) === null, 'onbekend geeft null');

ok(JSON.stringify(sterStanden(0, 0)) === JSON.stringify(['leeg', 'leeg', 'leeg', 'leeg', 'leeg']), 'geen ster: vijf lege');
ok(sterStanden(2, 0.2).join() === 'vol,vol,leeg,leeg,leeg', 'twee sterren, weinig hitte');
ok(sterStanden(2, 0.8).join() === 'vol,vol,raakt,leeg,leeg', 'de derde raakt vol bij veel hitte');
ok(sterStanden(5, 1).join() === 'vol,vol,vol,vol,vol', 'vijf is het plafond');
ok(sterStanden(9, 1).length === MAX_STERREN && sterStanden(-3, NaN).every((s) => s === 'leeg'), 'rommel wordt begrensd');
const m = wantedWhyModel(1, 0.1, 'getuigeDiefstalFiets');
ok(m.why.groep === 'getuige' && m.why.icoon === 'oog', 'model: getuige als oog');
ok(m.aria === '1 ster: Een getuige heeft de politie gebeld: je stal een fiets', 'aria bevat het aantal en de regel', m.aria);
ok(wantedWhyModel(0, 0, null).aria === 'Niet gezocht', 'aria zonder ster');
ok(wantedWhyModel(3, 0, 'pedHit').aria.startsWith('3 sterren: '), 'meervoud');

// #1675: het icoon staat op de statuskaart van de HUD
{
  const { readFileSync } = await import('node:fs');
  const hud = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
  ok(/whyIcoon\(world\.stats\.lastWantedWhy\)/.test(hud) && /hw-why/.test(hud), 'hud_panel.js tekent het waarom naast de statuskaart');
}
console.log(fails ? `wantedwhyicon_test: ${fails} fout(en) van ${n}` : `wantedwhyicon_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
