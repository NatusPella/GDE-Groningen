// Samen spelen: het avondoverzicht (#1638).   node scripts/avondoverzicht_test.mjs
import { nieuweAvond, noteActiviteit, noteMoment, avondRegels, avondKaart, toonAvond, KAART_TITEL, MAX_ACTIVITEITEN } from '../game/js/avondoverzicht.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(avondRegels(nieuweAvond(0), 600) === null && avondRegels(null) === null, 'zonder activiteiten geen overzicht');
const a = nieuweAvond(100);
noteActiviteit(a, { titel: 'Ringrace', namen: ['Tessa', 'Jelle'], wint: 'Tessa' });
noteActiviteit(a, { titel: 'Ringrace', namen: ['Tessa', 'Jelle'], wint: 'Tessa' });
noteActiviteit(a, { titel: 'Botsauto\u2019s', namen: ['Jelle'], wint: 'Onbekend' });
noteActiviteit(a, { titel: '', namen: ['x'] }); noteActiviteit(a, { titel: 5 }); noteActiviteit(null, { titel: 'x' });
ok(a.activiteiten.length === 3 && a.activiteiten[2].wint === null, 'onzin en een winnaar die niet meedeed vallen weg');
const r = avondRegels(a, 100 + 45 * 60);
ok(r[0] === 'Jullie speelden 45 minuten samen: Tessa en Jelle.' && r[1] === 'Ringrace: 2 keer' && r[2].endsWith('één keer') && r[3] === 'Meeste winsten: Tessa (2)', 'de regels', JSON.stringify(r));
ok(r.length <= 6 && r.every((x) => x.length < 90), 'kort en niet meer dan zes');
const b = nieuweAvond(0); for (let i = 0; i < MAX_ACTIVITEITEN + 10; i++) noteActiviteit(b, { titel: 'Race ' + i, namen: ['A'] });
ok(b.activiteiten.length === MAX_ACTIVITEITEN, 'het geheugen is begrensd');
{
  const { noteBeloning, avondVan } = await import('../game/js/avondoverzicht.js');
  const fs = await import('node:fs');
  const w = { time: 50 };
  noteBeloning(w, { titel: 'Dijkrace', uitslag: [{ naam: 'Tessa', plek: 1 }, { naam: 'Jelle', plek: 2 }] });
  noteBeloning(w, { titel: 'Leeg', uitslag: [] }); noteBeloning(null, null);
  if (avondVan(w).activiteiten.length !== 1 || avondVan(w).activiteiten[0].wint !== 'Tessa') { console.log('FAIL noteBeloning'); process.exitCode = 1; }
  if (!/noteBeloning\(world, kaart\)/.test(fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8'))) { console.log('FAIL main.js onthoudt de beloningskaart'); process.exitCode = 1; }
}

// het kaartmodel (#1690): dezelfde inhoud als de regels, als gegevens met vaste vakken
{
  const k = avondKaart(a, 100 + 45 * 60);
  ok(k && k.titel === KAART_TITEL && k.duurMin === 45, 'kaart: titel en duur', JSON.stringify(k));
  ok(JSON.stringify(k.medespelers) === JSON.stringify(['Tessa', 'Jelle']), 'kaart: medespelers');
  ok(k.activiteiten.length === 2 && k.activiteiten[0].titel === 'Ringrace' && k.activiteiten[0].aantal === 2 && k.activiteiten[0].tekst === 'Ringrace: 2 keer', 'kaart: activiteiten op aantal');
  ok(k.winnaar && k.winnaar.naam === 'Tessa' && k.winnaar.wins === 2, 'kaart: winnaar');
  ok(JSON.stringify(k.regels) === JSON.stringify(r), 'kaart: dezelfde regels voor schermlezers');
  ok(avondKaart(nieuweAvond(0), 600) === null && avondKaart(null) === null, 'kaart: zonder activiteiten geen kaart');
  const m = nieuweAvond(0); noteMoment(m, 'slapen', true); noteMoment(m, 'reizen', true); noteMoment(m, 'cheats', false); noteMoment(m, 'kick', true); noteMoment(m, 'slapen', true);
  const km = avondKaart(m, 120);
  ok(km && km.activiteiten.length === 0 && km.winnaar === null && km.medespelers.length === 0, 'kaart: alleen momenten is genoeg');
  ok(JSON.stringify(km.besloten) === JSON.stringify(['samen slapen', 'samen reizen']) && km.afgewezen === 1, 'kaart: besloten en afgewezen, een onbekende soort (kick) valt weg', JSON.stringify(km));
  const vol = nieuweAvond(0); for (const t of ['A', 'B', 'C', 'D', 'E']) noteActiviteit(vol, { titel: t, namen: ['x'] });
  ok(avondKaart(vol, 60).activiteiten.length === 3, 'kaart: hooguit drie activiteiten');
  // het scherm krijgt de regels en het kaartmodel; zonder kaartscherm blijven het meldingen
  const gezien = []; const w = { time: 100 + 45 * 60, coopAvond: a, coopToonAvond: (regels, kaart) => gezien.push([regels, kaart]) };
  toonAvond(w);
  ok(gezien.length === 1 && gezien[0][0].length === r.length && gezien[0][1] && gezien[0][1].duurMin === 45 && w.coopAvond === null, 'toonAvond geeft regels en kaart en wist de avond');
}
console.log(fails ? `avondoverzicht_test: ${fails} fout(en)` : 'avondoverzicht_test: ok'); process.exitCode = fails || process.exitCode ? 1 : 0;
