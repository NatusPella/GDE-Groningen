// #1683: de dagstaat bij het bed (per speler) en het safehouse als spaardoel.
//   node scripts/dagstaatbed_test.mjs
import fs from 'node:fs';
const D = await import('../game/js/dagstaatbed.js');
const { kiesSpaardoel } = await import('../game/js/spaardoel.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');

// meting: alleen echte getallen
ok(JSON.stringify(D.dagMeting({ geld: 120, missies: NaN, km: undefined })) === '{"geld":120}', 'ongeldige tellers vallen weg');
// bed: verschil tussen ochtend en nacht, per wereld (speler)
const a = { money: 100 }, b = { money: 100 };
ok(D.slaapDagStaat(a) === null, 'de eerste nacht heeft geen ochtendmeting: geen kaart');
a.money = 460; b.money = 90;
const sa = D.slaapDagStaat(a), sb = D.slaapDagStaat(b);
ok(sa && /Je verdiende €360\./.test(sa.tekst) && /^Je dag:/.test(sa.tekst), 'verdiend geld staat op de kaart', sa && sa.tekst);
ok(sb === null || /uit/.test(sb.tekst), 'de ander gaf 10 uit (of eerste nacht), op zijn eigen kaart', JSON.stringify(sb));
ok(b.dagBegin.geld === 90 && a.dagBegin.geld === 460, 'elke wereld houdt zijn eigen ochtendmeting bij (per speler)');
a.money = 460; ok(D.slaapDagStaat(a) === null, 'niets gedaan: het bed zegt niets');
// de haak voor extra tellers
D.dagMetingHook.extra = () => ({ missies: 5, prestaties: 2 });
const c = { money: 0, dagBegin: { geld: 0, missies: 3, prestaties: 2 } };
const sc = D.slaapDagStaat(c);
ok(sc && /2 verhaalstappen/.test(sc.tekst) && !/prestatie/.test(sc.tekst), 'extra tellers tellen mee', sc && sc.tekst);
D.dagMetingHook.extra = () => { throw new Error('kapot'); };
ok(D.meetDag({ money: 5 }).geld === 5, 'een kapotte haak breekt de meting niet');
ok(D.bedStaat({ begin: null, nu: { geld: 1 } }) === null, 'zonder begin geen kaart');
// safehouse als spaardoel
const huizen = [{ id: 'h1', naam: 'Huisje aan de Diep', adres: 'Diepstraat 3', prijs: 4200 }, { id: 'h2', naam: 'Pand in Selwerd', adres: 'Selwerdweg 9', prijs: 2600 }, { id: 'h3', naam: 'Gratis', prijs: 0 }];
const doelen = D.safehuisDoelen({ huizen, eigen: ['h1'] });
ok(doelen.length === 1 && doelen[0].id === 'safehuis:h2' && doelen[0].prijs === 2600, 'alleen wat je nog niet hebt en wat geld kost', JSON.stringify(doelen));
ok(/Selwerdweg 9/.test(doelen[0].waar) && !/[A-Za-z]*\bsafe house\b/i.test(doelen[0].waar), 'uitleg in het Nederlands');
const d = kiesSpaardoel({ geld: 1000, open: false, extra: D.safehuisDoelen({ huizen, eigen: [] }) });
ok(d && d.id === 'safehuis:h2' && d.nog === 1600 && d.pct === 38, 'het goedkoopste huis wordt het spaardoel', JSON.stringify(d));
ok(kiesSpaardoel({ geld: 9000, open: false, extra: D.safehuisDoelen({ huizen, eigen: [] }) }) === null, 'kun je het betalen, dan is het geen sparen');
// bedrading
ok(/slaapDagStaat\(w\)/.test(lees('calendarday.js')), 'de kalender toont de dagstaat bij een nacht');
ok(/safehuisDoelHook\.haal = /.test(lees('safehuizen.js')) && /safehuisDoelHook\.haal\(\)/.test(lees('todo.js')), 'safehuizen vult de haak en Te doen leest hem');
console.log(`dagstaatbed_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
