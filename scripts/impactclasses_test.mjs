// De ene tabel van botsklassen (impactclasses.js): de oude tabellen van breakables.js en streetclutter.js lezen eruit en gedragen
// zich gelijk, elke soort heeft precies één klasse, en de klassen houden hun eigen regels.
//   node scripts/impactclasses_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { IMPACT_CLASSES, KIND_CLASS, propDefaults, kindClass, defaultsOf, impactClassProblems } from '../game/js/impactclasses.js';

const JS = fileURLToPath(new URL('../game/js/', import.meta.url));
const bron = (f) => fs.readFileSync(JS + f, 'utf8');
let n = 0;
const lopend = [];
const fout = (naam, e) => { console.log('FAIL', naam, '\n  ', String(e && e.message).split('\n')[0]); process.exitCode = 1; };
const t = (naam, f) => { n++; try { const r = f(); if (r && r.then) lopend.push(r.catch((e) => fout(naam, e))); } catch (e) { fout(naam, e); } };

// de waarden van vóór de tabel (breakables.js PROP_DEFAULTS en streetclutter.js CLUTTER_PROPS), vastgezet: deze stap veranderde geen gedrag
const OUD = {"prop":{"bench":{"r":0.32,"half":0.7,"h":0.9,"mass":60,"material":"wood","breakSpeed":2.5,"breakCost":0.8},"bin":{"r":0.3,"h":0.9,"mass":10,"material":"metal","breakSpeed":0.3,"breakCost":0.1,"burst":"litter"},"chair":{"r":0.26,"h":0.9,"mass":5,"material":"plastic","breakSpeed":0.2,"breakCost":0},"table":{"r":0.38,"h":0.8,"mass":14,"material":"metal","breakSpeed":0.4,"breakCost":0.2},"parasol":{"r":0.3,"h":2.4,"mass":12,"material":"plastic","breakSpeed":0.6,"breakCost":0.2},"bike":{"r":0.26,"half":0.42,"h":1.05,"mass":18,"material":"metal","breakSpeed":0.3,"breakCost":0.1},"rail":{"r":0.14,"half":1,"h":0.45,"mass":35,"material":"metal","breakSpeed":3,"breakCost":0.6},"stall":{"r":0.95,"half":0.55,"h":2.3,"mass":110,"material":"wood","breakSpeed":3,"breakCost":1.5,"burst":"produce"},"bord":{"r":0.1,"h":2.2,"mass":30,"material":"metal","breakSpeed":3.6,"breakCost":0.3,"topple":true},"lamp":{"r":0.17,"h":5.6,"mass":320,"material":"metal","breakSpeed":5.5,"breakCost":3,"topple":true,"burst":"glass"},"trafficlight":{"r":0.16,"h":3.7,"mass":260,"material":"metal","breakSpeed":5,"breakCost":2.5,"topple":true,"burst":"signal"},"flitspaal":{"r":0.3,"h":3.5,"mass":420,"material":"metal","breakSpeed":6.5,"breakCost":3.5,"topple":true,"burst":"sparks","wanted":true},"tree":{"r":0.28,"h":6,"mass":600,"material":"foliage","breakSpeed":10,"breakCost":4,"topple":true,"burst":"leaves"},"vangrail":{"r":0.14,"half":1,"h":0.8,"mass":90,"material":"metal","breakSpeed":4.5,"breakCost":1.2,"glance":0.25,"minBreakKg":500},"hek":{"r":0.08,"half":1,"h":1.1,"mass":40,"material":"metal","breakSpeed":3.4,"breakCost":0.6,"glance":0.25,"minBreakKg":400}},"clutter":{"scooter":{"r":0.3,"half":0.5,"h":1.15,"mass":95,"material":"metal","breakSpeed":1.5,"breakCost":0.4},"kliko":{"r":0.36,"h":1.1,"mass":25,"material":"plastic","breakSpeed":0.3,"breakCost":0.1,"burst":"litter"},"container":{"r":0.38,"h":1.3,"mass":450,"material":"metal","breakSpeed":4,"breakCost":1.2,"slide":true,"burst":"litter"},"bollard":{"r":0.1,"h":1,"mass":45,"material":"metal","breakSpeed":3.5,"breakCost":0.5},"planter":{"r":0.42,"half":0.5,"h":0.8,"mass":700,"material":"wood","breakSpeed":7,"breakCost":1.8,"slide":true},"zuil":{"r":0.66,"h":3.1,"mass":480,"material":"metal","breakSpeed":7,"breakCost":1.5,"topple":true,"burst":"posters","shotHp":6},"abri":{"r":0.62,"half":1.25,"h":2.5,"mass":450,"material":"metal","breakSpeed":7,"breakCost":2,"burst":"glass"},"elecbox":{"r":0.3,"half":0.3,"h":1.3,"mass":200,"material":"metal","breakSpeed":6,"breakCost":1.5,"burst":"sparks"},"signpost":{"r":0.08,"h":2.8,"mass":30,"material":"metal","breakSpeed":2,"breakCost":0.3,"topple":true},"stoepbord":{"r":0.3,"h":1,"mass":8,"material":"wood","breakSpeed":0.2,"breakCost":0},"kiosk":{"r":1.15,"half":0.25,"h":2.7,"mass":2500,"material":"wood","breakSpeed":99,"breakCost":0},"nietje":{"r":0.08,"half":0.35,"h":0.75,"mass":25,"material":"metal","breakSpeed":3,"breakCost":0.4},"bridgerail":{"r":0.12,"half":1,"h":1.05,"mass":70,"material":"metal","breakSpeed":3.4,"breakCost":0.8,"glance":0.25,"minBreakKg":500}}};

t('propDefaults geeft voor elke oude soort exact de oude waarde', () => {
  for (const [bronNaam, tabel] of Object.entries(OUD)) {
    for (const [kind, d] of Object.entries(tabel)) {
      assert.deepEqual(propDefaults(kind), d, kind);
      assert.equal(KIND_CLASS[kind].bron, bronNaam, kind + ' bron');
    }
  }
  const nieuw = ['heg', 'lattenhek', 'schutting', 'bermpaal', 'brievenbus', 'pallets', 'dranghek', 'kist', 'ruit'];
  assert.equal(Object.keys(KIND_CLASS).length, Object.keys(OUD.prop).length + Object.keys(OUD.clutter).length + nieuw.length, 'geen extra of verloren soort');
  for (const k of nieuw) assert.ok(KIND_CLASS[k] && !OUD.prop[k] && !OUD.clutter[k], k + ' is nieuw');
});

t('de oude tabellen lezen uit de module', async () => {
  for (const k of Object.keys(OUD.prop)) assert.deepEqual(defaultsOf('prop')[k], OUD.prop[k], k);
  assert.deepEqual(defaultsOf('clutter'), OUD.clutter);
  const { PROP_DEFAULTS } = await import('../game/js/breakables.js');
  for (const k of Object.keys({ ...OUD.prop, ...OUD.clutter })) assert.deepEqual(PROP_DEFAULTS[k], { ...OUD.prop, ...OUD.clutter }[k], k);
  assert.deepEqual(Object.keys(PROP_DEFAULTS).sort(), Object.keys(KIND_CLASS).sort(), 'makeProp kent alle soorten');
  assert.match(bron('breakables.js'), /PROP_DEFAULTS = defaultsOf\(\)/);
  assert.match(bron('streetclutter.js'), /CLUTTER_PROPS = defaultsOf\('clutter'\)/);
});

t('elke soort heeft één bestaande klasse, en geen soort heeft er twee', () => {
  for (const k of Object.keys(KIND_CLASS)) assert.ok(IMPACT_CLASSES[kindClass(k)], k);
  const src = bron('impactclasses.js');
  for (const k of Object.keys(KIND_CLASS)) assert.equal(src.split('\n').filter((l) => l.trim().startsWith(k + ': E(')).length, 1, k + ' staat precies één keer in de tabel');
});

t('klasse L: tot 25 kg en breekt vanaf een tik; klasse Z is vast', () => {
  for (const [k, e] of Object.entries(KIND_CLASS)) {
    if (e.klasse === 'L') { assert.ok(e.mass <= 25 && e.breakSpeed <= 1, k); assert.ok(!e.topple && !e.slide || e.mass <= 25, k); }
    if (e.klasse === 'Z') assert.ok(e.breakSpeed >= 99, k);
    if (e.klasse === 'M') assert.ok(e.breakSpeed < 99 && e.breakSpeed > 1, k);
  }
});

t('impactClassProblems is leeg en vangt een fout', () => {
  assert.deepEqual(impactClassProblems(), []);
  assert.ok(impactClassProblems({ x: { klasse: 'L', r: 1, h: 1, mass: 100, breakSpeed: 0.2 } }).length > 0, 'te zware lichte prop');
  assert.ok(impactClassProblems({ x: { klasse: 'Q', r: 1, h: 1, mass: 1, breakSpeed: 1 } }).length > 0, 'onbekende klasse');
});

t('volwassen bomen boven 8 m houden stand, lagere breken nog', async () => {
  const { treeBreakSpeed, TREE_SOLID_H } = await import('../game/js/treeprops.js');
  assert.equal(TREE_SOLID_H, 8);
  for (const s of [0, 0.5, 0.99]) {
    assert.equal(treeBreakSpeed(20, s), Infinity, '20 m');
    assert.equal(treeBreakSpeed(8.5, s), Infinity, '8,5 m');
    const v = treeBreakSpeed(6, s);
    assert.ok(v >= 3 && v <= 12, '6 m gaf ' + v);
  }
  assert.ok(treeBreakSpeed(3, 0) < treeBreakSpeed(8, 0), 'een jonge boom geeft eerder mee');
  assert.match(bron('treeprops.js'), /makeMesh: d\.h > TREE_SOLID_H \? null/, 'een vaste boom heeft geen losse kopie');
});

t('het gemapte paaltje en bushokje zijn dezelfde breekbare soorten als in de stad, met een losse kopie', async () => {
  const { furnitureColliders } = await import('../game/js/streetfurniture.js');
  const cs = furnitureColliders([
    { k: 'bollard', x: 1, y: 2, a: 0, s: 1, key: 'bollard@10,20' },
    { k: 'shelter', x: 5, y: 6, a: 0.5, s: 1, key: 'shelter@50,60' },
  ]);
  assert.equal(cs.length, 2);
  for (const c of cs) {
    assert.ok(!c.static, c.kind + ' is niet meer vast');
    assert.ok(KIND_CLASS[c.kind] && KIND_CLASS[c.kind].klasse === 'M', c.kind + ' komt uit de tabel als klasse M');
  }
  assert.deepEqual(cs.map((c) => c.kind), ['bollard', 'abri']);
  const pieces = bron('streetfurniture3d.js').match(/const PIECE_GEO = \{[^}]*\}/)[0];
  assert.match(pieces, /bollard: 'bollard'/); assert.match(pieces, /abri: 'shelter'/);
});

t('elke soort die breekt gaat in de kapotlijst naar de gasten (Samen spelen)', async () => {
  const { KAPOT_SOORTEN } = await import('../game/js/coopextra.js');
  // de lijst gaat op de sleutelnaam (soort@x,y): 'bord' heet in de kaartdata placesign en wegwijzer; kaartstukken met een andere sleutelnaam dan hun soort staan er ook in
  const sleutelnaam = { bord: ['placesign', 'wegwijzer'], rail: ['bikerack'], vangrail: ['guardrail'], hek: ['fence'], abri: ['shelter'], heg: ['hedge'],
    kliko: ['klikogrijs', 'klikogroen', 'klikoblauw'], bike: ['fietszwart', 'fietsrood', 'fietsblauw'], elecbox: ['kabelkast'], planter: ['plantenbak'], container: ['afvalzuil'], signpost: ['bord30', 'voorrangsbord'], dranghek: ['dranghek'], kist: ['kist'] };
  for (const [k, e] of Object.entries(KIND_CLASS)) if (e.klasse !== 'Z') { assert.ok(KAPOT_SOORTEN.includes(k) || (sleutelnaam[k] || []).every((nm) => KAPOT_SOORTEN.includes(nm)) && (sleutelnaam[k] || []).length, k + ' ontbreekt in KAPOT_SOORTEN'); }
  for (const nm of Object.values(sleutelnaam).flat()) assert.ok(KAPOT_SOORTEN.includes(nm), nm);
  assert.ok(KAPOT_SOORTEN.length < 256, 'de index is één byte');
  assert.ok(KAPOT_SOORTEN.includes('wegwijzer'));
  assert.equal(new Set(KAPOT_SOORTEN).size, KAPOT_SOORTEN.length, 'geen soort twee keer (de index gaat over de draad)');
  assert.deepEqual(KAPOT_SOORTEN.slice(0, 16), ['bench', 'bin', 'chair', 'table', 'parasol', 'bike', 'rail', 'stall', 'lamp', 'trafficlight', 'flitspaal', 'tree', 'vangrail', 'hek', 'placesign', 'wegwijzer'], 'de oude indexen blijven');
});

t('grens per kwaliteitsniveau: 12, 24, 40 lichamen; 80, 160, 260 deeltjes; schaduw alleen op hoog', async () => {
  const { BODY_BUDGET, bodyBudget } = await import('../game/js/impactclasses.js');
  assert.deepEqual(Object.keys(BODY_BUDGET), ['laag', 'middel', 'hoog']);
  assert.deepEqual(['laag', 'middel', 'hoog'].map((q) => BODY_BUDGET[q].maxBodies), [12, 24, 40]);
  assert.deepEqual(['laag', 'middel', 'hoog'].map((q) => BODY_BUDGET[q].partMax), [80, 160, 260]);
  assert.deepEqual(['laag', 'middel', 'hoog'].map((q) => BODY_BUDGET[q].bodyShadow), [false, false, true]);
  assert.equal(bodyBudget('onbekend'), BODY_BUDGET.hoog, 'een onbekend niveau valt terug op het oude gedrag');
  const src = bron('breakables.js');
  assert.ok(!/MAX_BODIES/.test(src) && /bud\.maxBodies/.test(src) && /bud\.bodyShadow/.test(src) && /budget\(\)\.partMax/.test(src), 'breakables.js leest de grenzen uit de tabel');
  assert.ok(!/castShadow = true/.test(src), 'geen schaduw meer op elk lichaam');
});

await Promise.all(lopend);
console.log('impactclasses_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
