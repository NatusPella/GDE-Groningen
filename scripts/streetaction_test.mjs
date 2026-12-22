// Straatscènes aanraakbaar (#1681): handelingen, vervolg na 1 tot 3 dagen, plafond en verlopen. Puur, geen Electron.
import * as A from '../game/js/streetaction.js';
import { EVENT_KINDS } from '../game/js/streetevents.js';
import { STRAAT_HAKEN } from '../game/js/buurtgroet.js';
let fails = 0;
const ok = (c, m, x = '') => { if (!c) { fails++; console.log('FAIL', m, x); } };
const kinds = A.HANDELING_KINDS;
ok(kinds.length >= 5 && kinds.length <= 8, 'vijf tot acht scènes met een handeling', kinds.length);
for (const k of kinds) {
  const h = A.HANDELINGEN[k];
  ok(EVENT_KINDS[k], 'bestaat als straatscène', k);
  ok(EVENT_KINDS[k] && EVENT_KINDS[k].rollen.some((r) => r.rol === h.rol), 'de rol bestaat in de scène', k);
  ok(STRAAT_HAKEN[h.haak], 'de haak bestaat', k);
  ok(h.antwoord.length && h.vervolg.length && h.vervolg.every((t) => t.includes('{naam}')), 'regels aanwezig', k);
}
// geen winter, geen echte merken (grove steekproef) en alleen Nederlands
ok(!JSON.stringify(A.HANDELINGEN).match(/sneeuw|winter|ijzel/i), 'altijd zomer');
const ped = (x, y, st = 'idle') => ({ x, y, state: st });
const ev = { id: 'lekkeband', rollen: [{ rol: 'fietser', ped: ped(1, 0) }] };
ok(A.handelingKans(ev, { x: 0, y: 0 }) && A.handelingKans(ev, { x: 0, y: 0 }).rolIndex === 0, 'dichtbij kan het');
ok(!A.handelingKans(ev, { x: 9, y: 0 }), 'te ver kan niet');
ok(!A.handelingKans({ ...ev, geholpen: true }, { x: 0, y: 0 }), 'één handeling per scène');
ok(!A.handelingKans({ id: 'ijscokar', rollen: [] }, { x: 0, y: 0 }), 'andere scènes hebben geen handeling');
ok(!A.handelingKans({ ...ev, rollen: [{ rol: 'fietser', ped: ped(1, 0, 'dead') }] }, { x: 0, y: 0 }), 'een dode figuur telt niet');
// vervolg
let l = A.planVervolg([], 'lekkeband', 10, 0);
ok(l[0].van === 11 && l[0].tot === 13, 'roll 0 = één dag later', JSON.stringify(l));
l = A.planVervolg(l, 'hond', 10, 0.99);
ok(l.find((v) => v.kind === 'hond').van === 13, 'roll bijna 1 = drie dagen later');
ok(A.vervolgEchoes(l, 10).length === 0, 'dezelfde dag nog niets');
ok(A.vervolgEchoes(l, 11).length === 1 && A.vervolgEchoes(l, 11)[0].roep.length, 'na een dag het eerste vervolg');
ok(A.vervolgEchoes(l, 13).length === 2, 'beide');
ok(A.vervolgEchoes(l, 20).length === 0 && A.verlopen(l, 20).length === 0, 'verlopen vervolgen vallen weg');
ok(A.planVervolg(l, 'lekkeband', 12, 0).filter((v) => v.kind === 'lekkeband').length === 1, 'één vervolg per soort');
let many = []; for (const k of kinds) many = A.planVervolg(many, k, 1, 0);
ok(many.length <= A.VERVOLG_MAX, 'plafond openstaande vervolgen');
ok(A.planVervolg(null, 'onbekend', 1).length === 0 && A.vervolgEchoes(null, 1).length === 0, 'rommel in, niets uit');
ok(typeof A.antwoordVan('hond', 0) === 'string' && A.antwoordVan('onbekend') === null, 'antwoord');
// zijverhaal-start: de tip wijst naar een bestaand zijverhaal en valt weg als het ding al van de speler is
import { ZIJDINGEN } from '../game/js/zijdingen.js';
const metZij = kinds.filter((k) => A.HANDELINGEN[k].zij);
ok(metZij.length >= 3, 'minstens drie scènes wijzen naar een zijverhaal', metZij.length);
for (const k of metZij) {
  const h = A.HANDELINGEN[k];
  ok(ZIJDINGEN[h.zij], 'zijverhaal bestaat', h.zij);
  ok(h.zijTip.every((t) => t.includes('{naam}')), 'tip noemt de naam', k);
}
const lz = A.planVervolg([], metZij[0], 5, 0);
ok(A.vervolgEchoes(lz, 6)[0].roep.length === A.HANDELINGEN[metZij[0]].vervolg.length + A.HANDELINGEN[metZij[0]].zijTip.length, 'tip erbij zonder gedaan');
ok(A.vervolgEchoes(lz, 6, () => false)[0].roep.length > A.HANDELINGEN[metZij[0]].vervolg.length, 'tip erbij als het ding ontbreekt');
ok(A.vervolgEchoes(lz, 6, () => true)[0].roep.length === A.HANDELINGEN[metZij[0]].vervolg.length, 'geen tip als het ding er al is (per speler)');
console.log(fails ? `${fails} FOUT` : 'streetaction_test OK');

// #1681: het vervolg overleeft de opslag en een gast hoort dat hij erbij stond.
{
  const { bewaarVervolg } = await import('../game/js/streetaction.js');
  const { readFileSync } = await import('node:fs');
  const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const goed = { kind: 'hond', van: 3, tot: 5, x: 1 };
  const uit = bewaarVervolg([goed, { kind: 'onzin', van: 1, tot: 2 }, null, { kind: 'hond', van: 5, tot: 1 }]);
  if (uit.length !== 1 || uit[0].x !== undefined || bewaarVervolg(undefined).length !== 0) { console.log('FOUT vervolg in de opslag', uit); process.exitCode = 1; }
  if (!/straatVervolg/.test(src('savegame.js')) || !/coopErbij\(f\.slot, ev\.id\)/.test(src('streeteventlive.js')) || !/'erbij': \(world, body/.test(src('coopnet.js'))) { console.log('FOUT bedrading erbij/opslag'); process.exitCode = 1; }
}
// Samen spelen: de gast krijgt de kans van de gastheer en de figuur antwoordt hem.
{
  const ped = { x: 10.04, y: 2 };
  const scene = { id: 'muzikant', rollen: [{ rol: 'muzikant', ped }] };
  const kans = A.straatKans(scene);
  ok(kans && kans.id === 'muzikant' && kans.x === 10, 'kans met soort en plek');
  ok(A.straatKans({ ...scene, geholpen: true }) === null && A.straatKans(null) === null, 'geen kans na de handeling');
  const bij = A.leesStraatKans(kans, 100);
  ok(bij && A.handelingKans(A.kansAlsScene(bij, 101), { x: 10, y: 2 }), 'de gast kan handelen');
  ok(A.kansAlsScene(bij, 100 + A.KANS_GELDIG_S + 1) === null, 'de kans verloopt');
  ok(A.leesStraatKans({ id: 'raar', x: 1, y: 1 }, 1) === null && A.leesStraatKans({ id: 'hond', x: 'a', y: 1 }, 1) === null, 'rommel wordt genegeerd');
  const { readFileSync } = await import('node:fs');
  const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const net = src('coopnet.js');
  ok(/'straatkans': /.test(net) && /'straatdeed': /.test(net) && /coopStraatKans\(straatKans\(ev\)\)/.test(src('streeteventlive.js')) && /tryStraatHandeling\(world\)/.test(src('coopgastlokaal.js')), 'bedrading gast');
}
if (fails) process.exitCode = 1;
