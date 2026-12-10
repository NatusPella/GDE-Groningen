// Doelregels in de HUD blijven kort (kwaliteitsronde 0.70, #1460; verhaal.md: "één taak per zin"):
//   - elke speelbare missiestap van alle verhaal- en zijmissies heeft een doelregel (label) van hoogstens MAX_LABEL tekens;
//   - een doelregel noemt één taak: geen ", haal dan" of "; " met een tweede opdracht (M12 had er twee in 107 tekens).
// Labels zijn HUD-tekst, geen spraak: wat de metgezel zegt (say) blijft ongemoeid.
// Puur: de definities worden gebouwd met een kale kaart; M06 (de museumkraak) wordt uit missions.js gelezen.
//   node scripts/doellabels_test.mjs
import './node3d.mjs';
import fs from 'node:fs';

const { buildNieuwDefs, applyNieuw } = await import('../game/js/missions_nieuw.js');
const { buildDefsVoorMuseum, buildDefsNaMuseum } = await import('../game/js/missions_defs.js');
const { buildZijDefs } = await import('../game/js/missionsdata_zij.js');

const MAX_LABEL = 48;
let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };

const kaal = new Proxy({}, { get: (t, k) => (['landmarks', 'buildings', 'roads', 'shops'].includes(k) ? [] : () => []) });
const pt = (x, y) => ({ x, y, road: null });

// M06 uit de bron: dezelfde lezer als akte1_stapdoelen_test
const bron = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
function museum() {
  const a = bron.indexOf("label: 'Het museum stond er al zo'");
  const b = bron.indexOf('\n    },\n    {', a);
  const stages = [];
  for (const regel of bron.slice(a, b > a ? b : a + 20000).split('\n')) {
    if (!/\{ kind: '(\w+)'/.test(regel)) continue;
    const labels = [...regel.matchAll(/label: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
    stages.push({ kind: /kind: '(\w+)'/.exec(regel)[1], label: labels.length ? labels[labels.length - 1] : '' });
  }
  return { label: 'Het museum stond er al zo', stages };
}

// applyNieuw past de echte M06 aan (zijn scènes); hier staat op die plek een lege houder, daarna de stappen uit de bron
const list = [...buildDefsVoorMuseum({ map: kaal, walk: pt, drive: pt }), { label: 'M06', stages: [] }, ...buildDefsNaMuseum({ map: kaal, walk: pt, drive: pt }), ...buildNieuwDefs({ map: kaal, walk: pt, drive: pt })];
applyNieuw(list);
list[list.findIndex((d) => d.label === 'M06')] = museum();
list.push(...buildZijDefs({ map: kaal, walk: pt }));

let labels = 0;
for (const d of list) {
  for (const [i, st] of (d.stages || []).entries()) {
    if (!st || st.kind === 'scene' || !st.label) continue;
    labels++;
    const l = String(st.label);
    ok(l.length <= MAX_LABEL, `${d.label} stap ${i} (${st.kind}): doelregel hoogstens ${MAX_LABEL} tekens`, `${l.length}: ${l}`);
    ok(!/, (haal|ga|rij|breng) dan\b|; /i.test(l), `${d.label} stap ${i}: één taak per doelregel`, l);
  }
}
ok(labels >= 100, 'de doelregels zijn gevonden', labels);
const m12 = list.find((d) => d.label === 'Het staat niet in het rooster');
ok(!!m12 && m12.stages[0].label === "Vlieg Dijkstra's lunch naar het UMCG", 'M12: het doel is de eerste taak; de ballon volgt als etappe in de heli', m12 && m12.stages[0].label);

console.log(bad ? `doellabels_test: ${bad} van ${n} fout` : `doellabels_test: ${n} controles ok (${labels} doelregels)`);
process.exit(bad ? 1 : 0);
