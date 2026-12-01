// M17 Open, dicht (4-12, #1452): halen de etappelimieten met minstens 35% marge voor een gewone speler? Rekenmodel op de echte data: de afstand van boot en
// etappedoelen (WGS84 naar wereldmeters), 10% extra voor bochten, een sloep die gemiddeld 9 m/s vaart (top 11), en per brug 4 s voor afremmen en opkijken;
// de bruggen openen vanzelf voor een naderend schip (movablebridges.js AUTO.HEADING_REACH 380 m is bij 9 m/s ruim 40 s vooruit), dus er is geen wachttijd bij.
//   node scripts/bruggen_limiet_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { buildAkte4Defs } = await import('../game/js/missions_akte4.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const MB = await import('../game/js/movablebridges.js');
const def = buildAkte4Defs().find((d) => d.label === 'Open, dicht');
const GEM = 9, BOCHT = 1.1, PER_BRUG = 4, MARGE = 1.35;
const BRUGGEN = [4, 3, 3, 1]; // brug 1-4, 5-7, 8-10, 11
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const gotos = def.stages.filter((s) => s.kind === 'goto');
let van = [def.boatAt.x, def.boatAt.y];
gotos.forEach((s, i) => {
  const naar = wgsToWorld(s.target.ll[0], s.target.ll[1]);
  const L = Math.hypot(naar[0] - van[0], naar[1] - van[1]);
  const nodig = (L * BOCHT) / GEM + BRUGGEN[i] * PER_BRUG;
  t(`etappe ${i + 1} (${Math.round(L)} m, ${BRUGGEN[i]} bruggen): limiet ${s.limit} s tegen ${Math.round(nodig)} s nodig, marge ${Math.round((s.limit / nodig - 1) * 100)}%`, () => assert.ok(s.limit >= nodig * MARGE, `${s.limit} < ${Math.round(nodig * MARGE)}`));
  van = naar;
});
t('een naderend schip krijgt zijn brug ruim vóór aankomst open (geen wachttijd in het model)', () => assert.ok(MB.AUTO.HEADING_REACH / GEM > 30));
t('de totale tijdlimiet is ruimer dan het foutloze minimum van ca. 550 s', () => assert.ok(def.timeLimit >= 550));
console.log(`bruggen_limiet_test: ${n - fails}/${n} ok`);
