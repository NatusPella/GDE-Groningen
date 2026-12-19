// #1683: de dagmeting leest verhaalstappen, prestaties en kilometers uit de echte tellers.
//   node scripts/dagmetingbron_test.mjs
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { dagMetingExtra } = await import('../game/js/dagmetingbron.js');
const D = await import('../game/js/dagstaatbed.js');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FOUT: ' + m); } };
const e = dagMetingExtra();
ok(Number.isFinite(e.missies) && Number.isFinite(e.prestaties) && Number.isFinite(e.km), 'alle drie de tellers zijn getallen');
ok(D.dagMetingHook.extra === dagMetingExtra, 'de haak is bedraad');
const m = D.meetDag({ money: 10 });
ok(m.geld === 10 && 'missies' in m && 'km' in m, 'meetDag neemt geld en de bronnen mee');
console.log(`dagmetingbron_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
