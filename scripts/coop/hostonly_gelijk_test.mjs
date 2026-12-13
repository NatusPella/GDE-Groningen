// Samen spelen (besluit eigenaar 13-12, nr. 11: niets alleen voor de host): de vijf activiteiten die alleen de host kon starten.
//   safehuis (deur voor elke speler, gastDeur), geheimen, wandeling, snackketen en evenementen (GAST_ACTIVITEITEN: elke speler op zijn eigen scherm).
//   node scripts/coop/hostonly_gelijk_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../node3d.mjs';
const G = await import('../../game/js/coopgast.js');
const S = await import('../../game/js/coopstatus.js');
const B = await import('../../game/js/coopbezig.js');
const E = await import('../../game/js/evenementenact.js');
const src = (p) => fs.readFileSync(new URL('../../game/js/' + p, import.meta.url), 'utf8');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('  ok ' + naam); } catch (e) { fails++; console.error('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); } };

const VIER = ['geheimen', 'wandeling', 'snackketen', 'evenementen'];

t('geheimen, wandeling, snackketen en evenementen zijn voor elke speler: lokaal toegestaan en werkt in het register', () => {
  for (const id of VIER) {
    assert.ok(G.GAST_ACTIVITEITEN.has(id) && G.activiteitMagLokaal(id), id + ' mag een gast lokaal doen');
    assert.equal(S.samenStatus('activiteit', id), 'werkt', id);
    assert.equal(S.deelsKeuzeVan(id), null, id + ': geen host-only-keuze meer');
  }
});

t('het safehuis: de deur werkt op het scherm van een gast (gastDeur) en de route is lokaal, niet host-only', () => {
  assert.match(src('safehuizen.js'), /gastDeur: true/);
  assert.equal(S.deelsKeuzeVan('safehuis').route, 'lokaal');
  assert.notEqual(S.deelsKeuzeVan('thuis').route, 'host-only');
});

t('de vier staan in de activiteitenlijst en worden bij een gast getikt, ook de kassa van de snackketen in een voertuig (tickAlways)', () => {
  const a = src('activities.js');
  for (const k of ['GEHEIMEN', 'WANDELING', 'SNACKKETEN', 'EVENEMENTEN']) assert.ok(a.includes(k + ','), k + ' staat in LIST');
  assert.match(a, /GAST_ACTIVITEITEN\.has\(a\.id\) && \(a\.active\(\) \|\| a\.tickAlways \|\|/, 'tickActivitiesGast laat tickAlways ook een gast tikken');
  assert.match(src('snackketen.js'), /tickAlways: true/);
});

t('een gast in het geheime kamertje is voor de anderen bezig met een naam', () => {
  assert.equal(B.bezigId('geheimen'), 'geheimen');
  assert.equal(B.BEZIG_NAAM.geheimen, 'In het geheime kamertje');
  assert.equal(G.bezigEvent('wandeling').a, 'wandeling');
});

t('evenementen: de dag van de groep is die van de gastheer, zonder die dag de eigen kalender', () => {
  assert.equal(E.evenementDag({ coopDag: 42 }), 42);
  assert.equal(E.evenementDag({ coopDag: 0 }), 0);
  const eigen = E.evenementDag({});
  assert.ok(Number.isInteger(eigen));
  assert.equal(E.evenementDag({ coopDag: 'x' }), eigen);
  assert.match(src('evenementenact.js'), /evenementDag\(world\)/, 'spots gebruiken die dag');
});

t('voortgang per speler: vondsten, keten, evenementen en wandelrecord staan in de eigen opslag van de speler', () => {
  assert.match(src('snackketen.js'), /gde-snackketen-v1/);
  assert.match(src('geheimen.js'), /addToSaveSet\(w, 'geheimen'/);
  assert.match(src('wandeling.js'), /recordChallengeResult/);
  assert.match(src('coopsave.js'), /G16: de evenementen die de gast meemaakte/);
});

console.log(`hostonly_gelijk_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
