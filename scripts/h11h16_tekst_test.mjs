// De tekst van H11 tot en met H16 en het slot (28-11, #1380 tot en met #1387, #1397): de eisen van de eigenaar aan wat de speler leest en hoort.
//   - Tammo zegt hoogstens acht woorden per beurt in de nieuwe scènes (zijn vijf woorden in de stille scène zijn er precies vijf)
//   - geen datum en geen dagnaam voor de speler: niet in de regels, niet in de lead van de stap en niet in de aanwijzingen van de nieuwe stappen
//   - elke nieuwe scène is kort en heeft een spreker die al een stem of een plek heeft (geen spreker zonder dossier)
//   - de ontknoping staat in de ene scène waar hij hoort: Jelles eigen verordening, Oma Trijntje die Mem erkent, de bezwaartermijn, De Gerda op de kaart
//   - het afscheid van Beppe is warm en zonder getoond leed; "Dag, beppe." is het enige Friese woord van Tammo
// node scripts/h11h16_tekst_test.mjs
import fs from 'node:fs';
import { STEPS, CLUES } from '../game/js/storyarc.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const scene = (id) => script.scenes.find((s) => s.id === id);
const words = (t) => String(t).replace(/[.,!?…:;"“”()–-]/g, ' ').split(/\s+/).filter(Boolean).length;
const text = (id) => (scene(id).lines || []).map((l) => l.text).join(' ');

const NIEUW = ['h11-mem', 'h11-inschrijving', 'h12-hoving', 'h12-henk', 'h13-bankje', 'h14-perron', 'h15-horloge', 'h15-jas', 'h15-brief', 'h16-oudwoude', 'h16-oudwoude.2'];
const HERSCHREVEN = ['M03.4', 'M26.13', 'M26.7', 'M26.17', 'F3', 'F4', 'F5', 'E1'];
const DAG = /\b(\d{1,2}\s+(augustus|september)|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\b/i;

for (const id of NIEUW) {
  const sc = scene(id);
  ok(!!sc, `${id}: de scène bestaat`);
  if (!sc) continue;
  const lines = sc.lines.filter((l) => l.channel !== 'app-stil');
  ok(lines.length >= 2 && lines.length <= 24, `${id}: kort genoeg`, String(lines.length));
  for (const l of lines) {
    ok(l.textOnly === true || l.rec, `${id}: elke regel is alleen tekst of heeft een opname`, l.text);
    if (l.speaker === 'Tammo' && !l.rec) ok(words(l.text) <= 8, `${id}: Tammo zegt hoogstens acht woorden`, l.text);
    if (l.speaker === 'Tessa') ok(!/\b(ik ben ut|nait|hest|gaan wij)\b/i.test(l.text), `${id}: Tessa spreekt standaard Nederlands`, l.text);
    ok(l.text.split(/[.!?…]\s/).every((z) => words(z) <= 28), `${id}: geen beurt boven de ca. 25 woorden`, l.text);
  }
  ok(!sc.lines.some((l) => DAG.test(l.text)), `${id}: geen datum of dagnaam in de regels`);
  ok(!(sc.regie || []).some((r) => DAG.test(r)), `${id}: geen datum of dagnaam in de regie`);
}
for (const id of HERSCHREVEN) {
  const sc = scene(id);
  ok(!!sc, `${id}: de scène bestaat`);
  if (!sc) continue;
  ok(!sc.lines.some((l) => DAG.test(l.text)), `${id}: geen datum of dagnaam in de regels`);
}

// de leads en aanwijzingen van de stappen van het slot
for (const id of NIEUW.map((x) => x.replace(/\.2$/, '')).filter((v, i, a) => a.indexOf(v) === i)) {
  const st = STEPS.find((s) => s.id === id);
  ok(st && st.lead ? !DAG.test(st.lead[1]) : true, `${id}: geen datum of dagnaam in de lead`);
  ok(CLUES.filter((c) => c.step === id).every((c) => !DAG.test(c.title + ' ' + c.text)), `${id}: geen datum of dagnaam in de aanwijzingen`);
}
for (const id of ['M26', 'F4', 'F6', 'T4', 'M18']) {
  const st = STEPS.find((s) => s.id === id);
  ok(!st.lead || !DAG.test(st.lead[1]), `${id}: geen dagnaam in de lead`, st.lead && st.lead[1]);
}

// de ontknoping, de erkenning en De Gerda
{
  const t = text('M26.13');
  ok(/Verordening Eerste Aanvraag/.test(t) && /1953/.test(t) && /samen/i.test(t), 'M26.13: Jelles eigen verordening (de oudste aanvraag, gelijke aanvragen werken samen)');
  const hilda = scene('M26.13').lines.filter((l) => l.speaker === 'Hoofdagent Wolthuis');
  ok(hilda.length >= 4, 'M26.13: Hoofdagent Wolthuis, de enige die de stukken las, leest voor', String(hilda.length));
  ok(/Gerda\. Jouw eierbal was beter/.test(t) && /Ik hoef geen prijs/.test(t), 'M26.13: Oma Trijntje erkent Mem hardop en Mem hoeft geen prijs');
  ok(/Bezwaartermijn: zes weken/.test(t) && /Helaas drie dagen/.test(t), 'M26.13: de bezwaartermijn, zes weken, helaas drie dagen');
  ok(/zonnebril/.test((scene('M26.13').regie || []).join(' ')), 'M26.13: Jelles zonnebril gaat af');
  ok(/De Gerda/.test(text('M26.18')) && /De Gerda/.test(text('F3')) && /De Gerda/.test((scene('F4').regie || []).join(' ')), 'De Gerda staat op de kaart: de uitslag, de soep, de rij');
  ok(/Verzoek tot herziening/.test(t) && /nooit|niet te vragen|durfde/i.test(t), 'M26.13: het verzoek tot herziening lag onbehandeld op zijn eigen bureau, en hij durfde het haar niet te vragen');
  // geen kus op de Markt: die is voor later
  ok(!/Kus!/.test(text('M26.13')) && /Kus!/.test(text('M26.7')) && /Straks/.test(text('M26.7')), 'M26.7: iemand roept Kus! en Tessa zegt Straks');
}
// de stille scène
{
  const f5 = scene('F5').lines;
  const i = f5.findIndex((l) => l.speaker === 'Tammo' && /^Ik wil bij jou blijven\.?$/.test(l.text));
  ok(i >= 0 && words(f5[i].text) === 5, 'F5: Tammo zegt zijn vijf woorden (precies vijf)');
  ok(f5.length <= 16, 'F5: weinig tekst', String(f5.length));
  ok(/koeienbel/.test((scene('F5').regie || []).join(' ')) && /handschoen/.test(text('F5')), 'F5: de koeienbel en de handschoen');
}
// het afscheid
{
  const sc = scene('h16-oudwoude');
  const t = text('h16-oudwoude');
  ok(/Houd elkaar vast/.test(t) && /Dag, beppe\./.test(t), 'h16-oudwoude: het briefje en "Dag, beppe."');
  ok(sc.lines.filter((l) => l.speaker === 'Tammo').length === 1, 'h16-oudwoude: Tammo zegt alleen "Dag, beppe."');
  ok(!/\b(bloed|lijk|kist|stervend|doodstrijd|gore|ziekenhuis)\b/i.test(t + ' ' + (sc.regie || []).join(' ')), 'h16-oudwoude: geen getoond leed');
  ok(!/zonnebril|Jelle|Mem/.test((sc.regie || []).join(' ')) && /hand/.test((sc.regie || []).join(' ')), 'h16-oudwoude: Tessa pakt zijn hand; Mem en Jelle staan er niet meer (canon eigenaar 11-12)');
  ok(/Oudwoude/.test(t), 'h16-oudwoude: de plek wordt genoemd (Oudwoude)');
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `h11h16_tekst_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
