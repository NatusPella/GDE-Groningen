// De beeldscenes van het vee en van de binnenkant van hoeve en museum (#1101, #1372): elke scene moet kunnen falen als er niets te zien is, de kudde-animatie
// staat in meerdere stilstaande beelden en de hoeve en het museum hebben een plattegrond-scene. Geen Electron: scenes.json, de harnas en de bronnen.
//   node scripts/kudde_beeld_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateScenes } from './beeld/lib.mjs';
import { HOME_PLANS } from '../game/js/homeplans.js';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const cfg = JSON.parse(rd('scripts/beeld/scenes.json'));
const scene = (id) => { const s = cfg.scenes.find((q) => q.id === id); assert.ok(s, 'scene ' + id); return s; };
const page = rd('scripts/beeld/scenes.page.js');
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };

t('scenes.json klopt en de nieuwe acties zijn bekend bij de validatie', () => assert.deepEqual(validateScenes(cfg), []));

t('bezit-vee-wereld wacht op de kudde en zet de camera bij een dier (faalt zonder dieren, geen leeg weiland)', () => {
  const s = scene('bezit-vee-wereld'), k = s.acties.find((a) => a.kudde);
  assert.ok(k && k.kudde.cam, 'kudde-actie met camera');
  assert.ok(s.acties.find((a) => a.bezitNaarPerceel).paal, 'de speler staat op het binnenpunt van het perceel (waar de kudde is)');
  assert.ok(s.acties.findIndex((a) => a.kudde) > s.acties.findIndex((a) => a.bezitVee));
  assert.match(page, /geen kudde in beeld: /);
});

t('veld-weide-hogeland-avond wacht op het vee van de landelijkheid en faalt zonder', () => {
  const s = scene('veld-weide-hogeland-avond');
  assert.ok(s.acties.findIndex((a) => a.weide) >= 0 && s.acties.findIndex((a) => a.weide) < s.acties.findIndex((a) => a.wacht));
  assert.match(page, /geen vee op de weide: /);
  assert.match(rd('game/js/parcelambiencelive.js'), /export const parcelAmbienceStats/);
});

t('de kudde-animatie staat in vier beelden met de dierenklok ertussen', () => {
  const s = scene('bezit-vee-kudde-animatie');
  const stills = s.acties.filter((a) => a.still).map((a) => a.still);
  assert.deepEqual(stills, ['t0', 't7', 't14']);
  assert.equal(s.acties.filter((a) => a.eval && a.eval.includes('herdAdvance(7)')).length, 3);
  assert.match(rd('game/js/herdview3d.js'), /export const herdAdvance/);
  assert.match(rd('game/js/herdview3d.js'), /export const herdStats/);
  assert.match(page, /png\(huidigId \+ '-' \+ a\.still\)/);
});

t('de eerste tik van de kudde plant meteen (de timing was een mogelijke oorzaak van een leeg weiland)', () => {
  assert.match(rd('game/js/herdview3d.js'), /const S = \{ herds: new Map\(\), sig: new Map\(\), t: TICK_S,/);
});

t('hoeve en museum hebben plattegrond-scenes met een bestaand plan en een opruimstap', () => {
  const ids = ['thuis-binnen-hoeve', 'thuis-plattegrond-hoeve', 'thuis-hoeve-keuken', 'thuis-plattegrond-museum', 'thuis-binnen-museum'];
  for (const id of ids) {
    const s = scene(id), a = s.acties.find((q) => q.planBinnen);
    assert.ok(a && HOME_PLANS[a.planBinnen], id + ': plan');
    assert.ok(a.snapTot === 'A1' || a.snapTot === 'F5', id + ': verhaalstand');
    assert.deepEqual(s.na, [{ planBuiten: true }], id + ': de binnenkant weg na het beeld');
  }
  assert.equal(scene('thuis-plattegrond-hoeve').acties[0].planBinnen, 'hoeve-woonkeuken');
  assert.equal(scene('thuis-plattegrond-museum').acties[0].planBinnen, 'museum-zaal');
});

console.log(`kudde_beeld_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
