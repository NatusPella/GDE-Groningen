// Samen spelen: het avondoverzicht (#1638).   node scripts/avondoverzicht_test.mjs
import { nieuweAvond, noteActiviteit, avondRegels, MAX_ACTIVITEITEN } from '../game/js/avondoverzicht.js';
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
console.log(fails ? `avondoverzicht_test: ${fails} fout(en)` : 'avondoverzicht_test: ok'); process.exit(fails ? 1 : 0);
{
  const { noteBeloning, avondVan } = await import('../game/js/avondoverzicht.js');
  const fs = await import('node:fs');
  const w = { time: 50 };
  noteBeloning(w, { titel: 'Dijkrace', uitslag: [{ naam: 'Tessa', plek: 1 }, { naam: 'Jelle', plek: 2 }] });
  noteBeloning(w, { titel: 'Leeg', uitslag: [] }); noteBeloning(null, null);
  if (avondVan(w).activiteiten.length !== 1 || avondVan(w).activiteiten[0].wint !== 'Tessa') { console.log('FAIL noteBeloning'); process.exitCode = 1; }
  if (!/noteBeloning\(world, kaart\)/.test(fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8'))) { console.log('FAIL main.js onthoudt de beloningskaart'); process.exitCode = 1; }
}
