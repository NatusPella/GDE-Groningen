// F3i (kwaliteitsronde 0.70, #1460): een oude HUD-kaart van een vorige missie bleef staan ("LET OP Trekker-limo van Jelle" tijdens M27).
// Drie oorzaken, elk met een controle:
//  1. de gevaarkaart van een achtervolger had elke meter een nieuwe sleutel (missionmap.js item: de y-coördinaat kwam ook achter een eigen id);
//  2. de kaartenstapel stond tijdens elke missie stil (hudcards.js: de rust tijdens een missie, MISSIE_HOLD, zat in de bevriezing);
//  3. een kaart wist niet bij welke missie hij hoorde: nu wel (scope), en bij een missiewissel gaat hij weg (hudbus.js missieKaartWeg).
//   node scripts/missiekaarten_test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { buildMissionLayer, layerNotices } from '../game/js/missionmap.js';
import { missieKaartWeg } from '../game/js/hudbus.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };
const P = { x: 0, y: 0, angle: 0 };

t('een rijdende achtervolger geeft één gevaarkaart, niet één per meter', () => {
  const seen = new Set(); let kaarten = 0;
  for (let y = 0; y < 30; y += 0.7) {
    const laag = buildMissionLayer({ player: P, mission: { phase: 'active', marker: { x: 300, y: 0 }, label: 'Een luik erin' }, chasers: [{ x: 40, y, label: 'Trekker-limo van Jelle' }] });
    kaarten += layerNotices(null, laag, P, seen).filter((c) => c.kind === 'gevaar').length;
  }
  assert.equal(kaarten, 1, `${kaarten} gevaarkaarten voor één limo`);
  const laag = buildMissionLayer({ player: P, mission: { phase: 'active', marker: { x: 300, y: 0 } }, chasers: [{ x: 40, y: 3 }] });
  assert.ok(laag.items.some((i) => i.id === 'threat:chaser0'), 'het id van de achtervolger is zijn eigen id: ' + laag.items.map((i) => i.id).join(' '));
  assert.ok(laag.items.some((i) => /^goal:marker$/.test(i.id)), 'ook het missiedoel houdt zijn eigen id');
});

t('een kaart van een vorige missie gaat weg als er een andere missie begint; prestaties en kaarten van buiten een missie blijven', () => {
  const k = (kind, scope) => ({ spec: { kind }, scope });
  assert.equal(missieKaartWeg(k('gevaar', 21), 26, -1), true, 'de gevaarkaart van M22 in M27');
  assert.equal(missieKaartWeg(k('missie', 21), 26, -1), true, 'de missiekaart van M22 in M27');
  assert.equal(missieKaartWeg(k('tip', 21), 26, 21), true, 'een tip van M22 in M27');
  assert.equal(missieKaartWeg(k('missie', 26), 26, -1), false, 'een kaart van de missie die nu loopt blijft');
  assert.equal(missieKaartWeg(k('prestatie', 21), 26, -1), false, 'een prestatie blijft');
  assert.equal(missieKaartWeg(k('tip', -1), 26, -1), false, 'een kaart van buiten een missie blijft');
  assert.equal(missieKaartWeg({ spec: { kind: 'gevaar' } }, 26, -1), false, 'een kaart zonder scope (oud) blijft');
});

t('eindigt een missie, dan gaan alleen haar gevaarkaarten weg; het einde, de uitslag en het geld blijven staan', () => {
  const k = (kind, scope) => ({ spec: { kind }, scope });
  assert.equal(missieKaartWeg(k('gevaar', 21), -1, 21), true, 'de limo is voorbij');
  assert.equal(missieKaartWeg(k('missie', 21), -1, 21), false, 'de eindkaart blijft');
  assert.equal(missieKaartWeg(k('geld', 21), -1, 21), false, 'het geld blijft');
});

t('de kaartenstapel staat tijdens een missie niet stil; elke kaart krijgt zijn missie mee en de wissel draait elk beeld', () => {
  const hc = fs.readFileSync(new URL('../game/js/hudcards.js', import.meta.url), 'utf8');
  const frozen = hc.split('\n').find((l) => l.includes('const frozen ='));
  assert.ok(/'intensity', MISSIE_HOLD\]/.test(frozen), 'MISSIE_HOLD staat in de lijst die de bevriezing negeert: ' + frozen);
  assert.ok(/card\.scope = noticeScope\(\)/.test(hc), 'buildCard zet de scope');
  const upd = hc.slice(hc.indexOf('export function updateCards('));
  assert.ok(upd.indexOf('missieWissel(noticeScope())') < upd.indexOf('if (frozen) return;'), 'de missiewissel loopt vóór de bevriezing');
  assert.ok(/rank: e\.rank, scope: e\.scope \}/.test(hc), 'een kaart die opzij stapt houdt zijn scope');
});
console.log(`missiekaarten_test: ${n}/4`);
