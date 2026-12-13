// Samen spelen, gelijk (golf 4 g4, audit samenspelen B4, B5, B6): de poort voor het startverzoek van een gast kijkt naar de gast en niet naar de host.
//  B5: het gezocht-niveau van de VRAGER telt (gezocht is per speler), niet dat van de host.
//  B4: wat de host zelf in zijn eigen spel doet (hengelen, padel, duif, trein) is geen wereldslot: de gast mag starten, de host telt als N.
//  B6: een gast die moet wachten op een opdracht van de groep leest dat ook, niet "maak eerst je missie af".
// Pure test: geen sessie, geen THREE.
//   node scripts/coop/verzoek_gelijk_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('../../game/js/coopmissie.js');
const W = await import('../../game/js/multiplayerwedstrijd.js');
const B = await import('../../game/js/busy.js');
const G = await import('../../game/js/playergate.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.equal(a, b, m); };

// B5: de sterren van de host blokkeren een gast niet, de eigen sterren van de gast wel
const host1ster = { wanted: 1, coopWanted: {} };
eq(M.verzoekBlok(host1ster, 1), null, 'missie: de host heeft een ster, de gast vraagt: geen blok');
eq(W.verzoekBlok(host1ster, 1), null, 'wedstrijd: idem');
const gast3ster = { wanted: 0, coopWanted: { 1: 3 } };
eq(M.verzoekBlok(gast3ster, 1), M.MISSIE_TEKST.politie, 'missie: de gast heeft zelf sterren: blok');
eq(W.verzoekBlok(gast3ster, 1), W.WED_TEKST.politie, 'wedstrijd: idem');
eq(M.verzoekBlok(gast3ster, 2), null, 'de sterren van gast 1 houden gast 2 niet tegen');
eq(M.verzoekBlok({ wanted: 2 }), M.MISSIE_TEKST.politie, 'zonder vrager (de host zelf) blijft zijn eigen ster een blok');
eq(W.verzoekBlok({ wanted: 2 }), W.WED_TEKST.politie, 'idem bij de wedstrijd');

// B4: de eigen bezigheid van de host
const hengelt = { challenge: { id: 'hengelen' }, coopWanted: {} };
ok(B.hostEigenBezig(hengelt), 'een host die hengelt is met iets eigens bezig');
eq(M.verzoekBlok(hengelt, 1), null, 'missie: de host hengelt, de gast mag vragen');
eq(W.verzoekBlok(hengelt, 1), null, 'wedstrijd: idem');
eq(M.verzoekBlok(hengelt), M.MISSIE_TEKST.activiteit, 'de host zelf die iets start terwijl hij hengelt blijft geblokkeerd');
ok(!B.hostEigenBezig({}) && !B.hostEigenBezig(null), 'een lege wereld is niet bezig');
// wat wel een wereldslot blijft: een filmpje, een wereldmissie, een eigen baan van de host
eq(M.verzoekBlok({ mission: { phase: 'active' } }, 1), M.MISSIE_TEKST.bezig, 'een lopende opdracht blijft een blok');
eq(M.verzoekBlok({ sideJob: { active: true } }, 1), M.MISSIE_TEKST.bijbaan, 'de bijbaan van de host blijft een blok');
eq(M.verzoekBlok({ pendingRespawn: {} }, 1), M.MISSIE_TEKST.wacht, 'een respawn blijft een blok');
// de host krijgt een automatische N als hij met iets eigens bezig is
{ const w = { challenge: { id: 'x' }, coopWanted: {} }; M.gastheerVraag(w, 'm1', 'Het Loket'); ok(w.coopGastVraag.rest < 0.5, 'de vraag aan een bezige host is meteen nee (de tijd loopt vrijwel af)');
  const w2 = { coopWanted: {} }; M.gastheerVraag(w2, 'm1', 'Het Loket'); ok(w2.coopGastVraag.rest >= 1, 'een vrije host krijgt zijn tijd'); }
const wedSrc = readFileSync(new URL('../../game/js/multiplayerwedstrijd.js', import.meta.url), 'utf8');
ok(/hostEigenBezig\(world\)\) \{ W\.u\.keuze\[0\] = 'nee'/.test(wedSrc), 'de uitnodiging zet een bezige host op nee');
const glueSrc = readFileSync(new URL('../../game/js/coopglue.js', import.meta.url), 'utf8');
ok(/verzoekBlok\(world, van\)/.test(glueSrc) && /verzoekBlok\(world, van\)/.test(wedSrc), 'de host-aanroepen geven de vrager mee');

// B6: een gast leest dat de opdracht van de groep is
const missieAan = { mission: { phase: 'active' } };
eq(G.gateWhy(missieAan, 'bijbaan', { owner: 0 }), 'Niet nu: maak eerst je missie af', 'de speler van het spel leest zijn eigen missie');
const gastReden = G.gateWhy(missieAan, 'bijbaan', { owner: 2 });
ok(/opdracht van de groep/.test(gastReden) && !/je missie/.test(gastReden), 'een gast leest dat het de groep is: ' + gastReden);
console.log(`coop/verzoek_gelijk_test: ${n} controles ok`);
