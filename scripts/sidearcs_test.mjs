// De zijbogen per gebied (#1381 Waddenkust en Lauwersmeer, #1382 Hogeland en Veenkoloniën; game/js/sidearcs.js): vorm, veiligheid
// (nooit falen, geen geweld, geen merk, altijd zomer), de volgorde van een boog als poort, de dingen in de verzameling, de iconen en de bedrading.
// Puur: geen wereld, geen opslag.   node scripts/sidearcs_test.mjs
import fs from 'node:fs';
import { SIDE_ARCS, ARC_MIDS, buildArcDefs, arcRequirements, arcOf, arcGateKey, ARC_ITEMS, ARC_ICONS, arcBarksFor } from '../game/js/sidearcs.js';
import { ZIJ_DEFS } from '../game/js/missionsdata_zij.js';
import { ZIJ2_DEFS } from '../game/js/missionsdata_zij2.js';
import { ZIJDINGEN, zijdingVlag } from '../game/js/zijdingen.js';
import { COAST_SPOTS } from '../game/js/sidearc_coast.js';
import { PLAINS_SPOTS } from '../game/js/sidearc_plains.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ` (${info})` : ''}`); } };

const walk = (x, y) => ({ x, y, road: null });
const defs = buildArcDefs({ walk });
ok(SIDE_ARCS.length >= 2 && SIDE_ARCS.every((a) => a.missions.length >= 5 && a.missions.length <= 8), 'elke boog heeft vijf tot acht zijverhalen');
ok(defs.map((d) => d.mid).join() === ARC_MIDS.join(), 'de defs volgen ARC_MIDS');
const alle = [...ZIJ_DEFS, ...ZIJ2_DEFS, ...ARC_MIDS];
ok(new Set(alle).size === alle.length, 'alle zijmissie-id\'s zijn uniek, ook tegen de oude zijmissies');
ok(new Set(SIDE_ARCS.map((a) => a.id)).size === SIDE_ARCS.length, 'elke boog heeft een eigen id');

const SOORTEN = ['goto', 'hold', 'choice', 'timing'];
const VERBODEN = /\b(moord|dood|doodgeschoten|bloed|geweld|wapen|gewond|ziekenhuis|winter|sneeuw|ijs|schaats|kerst|klus|klussen)\b/i;
const MERKEN = /\b(McDonald|KFC|Burger King|Domino|HEMA|Jumbo|Albert Heijn|Google|Facebook|Instagram|Netflix|Coca|Heineken|Ajax|Feyenoord|NS|ProRail|SRV)\b/;
const tags = new Set();
for (const z of defs) {
  const m = z.mid;
  ok(z.side === true && z.type === 'stages' && z.onFoot === true && z.timeLimit === 300, m + ': een zijmissie te voet');
  ok(Number.isFinite(z.reward) && z.reward >= 100 && z.reward <= 200, m + ': een kleine beloning', String(z.reward));
  ok(Number.isFinite(z.start.x) && Number.isFinite(z.start.y), m + ': een start');
  ok(Array.isArray(z.intro) && z.intro.length === 2 && z.intro.every((t) => t.length > 40) && z.outro.length > 30 && z.timeUp.length > 20 && z.costRow.length === 2, m + ': intro, outro, timeUp en costRow');
  ok(z.stages.length >= 2 && z.stages.length <= 4 && z.stages.every((q) => SOORTEN.includes(q.kind)), m + ': bekende stapsoorten', z.stages.map((q) => q.kind).join());
  ok(z.stages[0].kind === 'goto' && z.stages[0].mode === 'foot', m + ': begint met naar de plek lopen');
  ok(z.stages.some((q) => q.kind === 'timing' || q.kind === 'choice'), m + ': minstens één actieve stap');
  ok(z.stages.every((q) => q.label.length > 8 && q.say.length > 20 && q.target !== null), m + ': elke stap heeft doel en hint');
  ok(z.stages.filter((q) => q.kind === 'timing').every((q) => q.failAt === undefined && q.rounds.length === 3 && z.tagRows[q.tagGood] && z.tagRows[q.tagLow]), m + ': een timing faalt nooit, beide uitslagen hebben een rij');
  ok(z.stages.filter((q) => q.kind === 'choice').every((q) => q.rounds.every((r) => r.options.length === 3 && r.options.every((o) => o.ok !== false && !o.tag && o.reply.length > 10))), m + ': een keuze is nooit fout');
  for (const k of Object.keys(z.tagRows)) { ok(!tags.has(k), m + ': tag uniek ' + k); tags.add(k); }
  const t = JSON.stringify(z) + JSON.stringify(ARC_ITEMS[m]) + JSON.stringify(arcBarksFor(m));
  ok(!VERBODEN.test(t) && !MERKEN.test(t) && !/\bde Grunn\b/.test(t), m + ': geen geweld, winter, merk, "klus" of "de Grunn"', (t.match(VERBODEN) || t.match(MERKEN) || [''])[0]);
  ok(!('spot' in z), m + ': de def heeft geen losse plek meer, alleen een start');
}

// de volgorde van een boog: het eerste verhaal is open, elk volgend wacht op het ding van het vorige
for (const a of SIDE_ARCS) {
  a.missions.forEach((m, i) => {
    const d = defs.find((x) => x.mid === m.mid);
    ok(d.arc === a.id && arcOf(m.mid).index === i && arcOf(m.mid).arc === a, `${m.mid}: hoort bij boog ${a.id} op plek ${i + 1}`);
    ok(i === 0 ? !d.requires : d.requires === arcGateKey(m.mid), `${m.mid}: ${i === 0 ? 'open vanaf het begin' : 'wacht op het vorige zijverhaal'}`);
  });
}
{
  const vlaggen = new Set();
  const eisen = arcRequirements((v) => vlaggen.has(v), zijdingVlag);
  ok(Object.keys(eisen).length === ARC_MIDS.length - SIDE_ARCS.length, 'een eis per zijverhaal behalve het eerste van elke boog');
  for (const a of SIDE_ARCS) {
    const [eerste, tweede] = a.missions;
    const eis = eisen[arcGateKey(tweede.mid)];
    ok(eis && eis.met() === false, `${a.id}: het tweede verhaal is dicht zolang het eerste niet gespeeld is`);
    ok(/Speel eerst "/.test(eis.text()) && eis.text().includes(eerste.label) && eis.text().includes(a.title), `${a.id}: de tekst noemt het vorige verhaal en de boog`, eis.text());
    vlaggen.add(zijdingVlag(eerste.mid));
    ok(eis.met() === true, `${a.id}: het tweede verhaal gaat open met het ding van het eerste`);
    ok(!eisen[arcGateKey(eerste.mid)], `${a.id}: het eerste verhaal heeft geen eis`);
  }
}

// de dingen: elk zijverhaal heeft omkering, hart, ding en bericht in zijdingen.js, achter de oude, in dezelfde volgorde
ok(Object.keys(ARC_ITEMS).join() === ARC_MIDS.join(), 'een ding per zijverhaal, in de volgorde van de bogen');
ok(Object.keys(ZIJDINGEN).slice(Object.keys(ZIJDINGEN).indexOf(ARC_MIDS[0])).slice(0, ARC_MIDS.length).join() === ARC_MIDS.join(), 'zijdingen.js zet de dingen van de bogen achter de eigen');
for (const a of SIDE_ARCS) {
  ok(new Set(a.missions.map((m) => ARC_ITEMS[m.mid].soort)).size >= 3, `${a.id}: minstens drie soorten dingen in de boog`);
  ok(a.missions.some((m) => (ARC_ITEMS[m.mid].bericht.tekst + ARC_ITEMS[m.mid].omkering + m.intro.join(' ')).includes(a.figure.split(' ')[0])), `${a.id}: de bijfiguur ${a.figure} komt in de boog voor`);
  ok(a.missions.every((m) => m.intro[0].split(/[.:]/).length >= 2), `${a.id}: elke intro heeft een aanleiding`);
  const laatste = a.missions[a.missions.length - 1];
  ok(Array.isArray(laatste.nasleep) && laatste.nasleep.some((t) => /Bijbanen/.test(t)), `${a.id}: het slot van de boog wijst naar een bijbaan`);
}
// een bijfiguur wordt in elke missie waarin hij een rol speelt met zijn achternaam of functie ingeleid
for (const z of defs) {
  const tekst = z.intro[0];
  for (const [voornaam, inleiding] of [['Aukje', /jutter Aukje|Aukje Dijkema/], ['Okke', /Okke Bakker/], ['Reinder', /Reinder Smeenge/], ['Annechien', /Annechien Lanting/], ['Klaas', /Kapitein Klaas/]]) {
    if (JSON.stringify(z).includes(voornaam)) ok(inleiding.test(tekst), `${z.mid}: ${voornaam} wordt in de intro ingeleid`);
  }
}

// de plekken liggen in de provincie Groningen en in hun gebied
for (const [k, [la, lo]] of Object.entries({ ...COAST_SPOTS, ...PLAINS_SPOTS })) ok(la > 52.8 && la < 53.5 && lo > 6.1 && lo < 7.3, k + ': ligt in de provincie', `${la},${lo}`);
ok(Object.values(COAST_SPOTS).every(([la]) => la > 53.3), 'de kustboog ligt aan de kust (noordelijk van 53,3)');
ok(Object.values(PLAINS_SPOTS).some(([la]) => la > 53.3) && Object.values(PLAINS_SPOTS).some(([la]) => la < 53.1), 'de landboog loopt van het Hogeland naar de Veenkoloniën');

// iconen en praat
ok(Object.keys(ARC_ICONS).join() === ARC_MIDS.join() && Object.values(ARC_ICONS).every((ic) => ic.stroke || ic.fill), 'een icoon per zijverhaal, in dezelfde volgorde');
ok(ARC_MIDS.every((mid) => { const b = arcBarksFor(mid); return Array.isArray(b) && b.length >= 2 && b.every((l) => l.length > 10 && l.length < 90); }), 'elk zijverhaal heeft minstens twee korte regels voor voorbijgangers');
ok(arcBarksFor('vismarktkat') === null, 'een oude zijmissie heeft geen boogpraat');

// de bedrading: missions.js voegt de bogen achter de zij2-missies toe en registreert de eisen, missionicons en flavour kennen ze
const read = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const mis = read('missions.js');
ok(mis.indexOf('buildZij2Defs({ map, walk })') < mis.indexOf('buildArcDefs({ walk })') && mis.indexOf('buildArcDefs({ walk })') > 0, 'missions.js voegt de bogen achter de zij2-missies toe');
ok(/Object\.assign\(REQUIREMENTS, arcRequirements\(/.test(mis), 'missions.js registreert de eisen van de bogen');
ok(/\.\.\.ARC_ICONS,/.test(read('missionicons.js')), 'missionicons.js zet de iconen van de bogen achter de eigen');
ok(/arcBarksFor\(d\.mid\)/.test(read('flavour.js')), 'flavour.js laat voorbijgangers praten bij een gespeeld zijverhaal');
// niets gaat over het net: geen import van netwerk- of opslagcode in de boogmodules
for (const f of ['sidearcs.js', 'sidearckit.js', 'sidearc_coast.js', 'sidearc_plains.js']) {
  const src = read(f);
  ok(!/localStorage|import .*coop|import .*net|import .*save/i.test(src), f + ': puur, geen opslag of netwerk');
}

console.log(bad ? `${bad} van ${n} mislukt` : `sidearcs_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
