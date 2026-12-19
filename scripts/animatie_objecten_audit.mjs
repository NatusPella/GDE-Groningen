// Audit van animaties met voorwerpen (#1460): meet elk voorwerp op de echte modulaire mens (zes lichamen, twee handen, begin/midden/eind van de cyclus)
// en schrijft de tabel. Zonder GPU. Met --write komt de tabel tussen de markeringen <!-- AUDIT:BEGIN --> en <!-- AUDIT:END --> in docs/ANIMATIE-OBJECTEN.md;
// met --json staat het ruwe resultaat op stdout (de galerij gebruikt dezelfde functie).
//   node scripts/animatie_objecten_audit.mjs [--write] [--json]
import fs from 'node:fs';
import * as L from './lib/animobj_meting.mjs';

export function runAudit() {
  const items = L.ALL_ITEMS.map((i) => L.auditItem(i));
  const carry = {}; for (const mode of ['front', 'up', 'low']) carry[mode] = Math.max(...L.measureCarry(mode, L.BODIES.filter((b) => !b.nonUniform)).map((x) => x.reach));
  const hand = L.handedness(400);
  return { items, carry, hand };
}
const f = (v) => (v == null ? '-' : String(v));
export function toMarkdown(a) {
  const rows = ['| animatie | voorwerp | greep (cm) | hand-as (gr) | lip/oor tot mond (cm) | hoofd (cm) | romp (cm) | boog (cm) | slok/hap (s) | kauwen (s) | inhoud en beeld | brede bouw (lip cm / as gr) | oordeel |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of a.items) {
    const st = r.anim === 'stok' ? `punt ${r.tipY} cm van de grond; de stok volgt de pas (tegenovergestelde voet), stilstaand leunen` : r.anim === 'rollator' ? `${r.tris} driehoeken; romp ${r.lean} tot ${r.leanMax} graden voorover; dicht ${r.foldedWidth} tegen open ${r.openWidth} cm breed` : r.anim === 'phone' ? `hand stil (${r.restDrift} cm)` : r.anim === 'bag' ? 'hangt aan de hand, zwaait mee' : `${r.n} ${r.anim === 'eat' ? 'happen' : 'slokken'}; ${r.visibleChange === 100 ? 'ander beeld per stand' : r.visibleChange ? 'korter na elke hap (-' + r.visibleChange + '%)' : 'niet zichtbaar (ondoorzichtig)'}; ${r.after ? 'weg na afloop' : 'BLIJFT'}`;
    const w = `${f(r.wide.lip)} / ${f(r.wide.axis)}`;
    rows.push(`| ${r.anim} | ${r.label} | ${f(r.grip)} | ${f(r.axis)} | ${f(r.lip)} | ${f(r.headPen)} | ${f(r.torsoPen)} | ${f(r.arcBow)} | ${r.contactS ?? '-'} | ${r.chewS ?? '-'} | ${st} | ${w} | ${r.flags.length ? 'afwijking: ' + r.flags.join(', ') : 'ok'}${(r.wide.lip > 2 || r.wide.axis > 8) ? (r.flags.length ? '; ' : ' (') + 'brede bouw wijkt af' + (r.flags.length ? '' : ')') : ''} |`);
  }
  rows.push('', `Dragen (bestaande houding, hoogste afstand handpalm tot doel over de gewone bouwen): voor ${a.carry.front} cm, boven het hoofd ${a.carry.up} cm, laag ${a.carry.low} cm.`);
  rows.push(`Linkshandig: ${(a.hand.share * 100).toFixed(1)}% van ${a.hand.n} zaden, deterministisch per zaad: ${a.hand.stable ? 'ja' : 'NEE'}.`);
  return rows.join('\n');
}
if (process.argv[1] && process.argv[1].endsWith('animatie_objecten_audit.mjs')) {
  const a = runAudit();
  if (process.argv.includes('--json')) console.log(JSON.stringify(a));
  else console.log(toMarkdown(a));
  if (process.argv.includes('--write')) {
    const p = new URL('../docs/ANIMATIE-OBJECTEN.md', import.meta.url);
    const doc = fs.readFileSync(p, 'utf8'), A = '<!-- AUDIT:BEGIN -->', B = '<!-- AUDIT:END -->';
    const i = doc.indexOf(A), j = doc.indexOf(B);
    if (i < 0 || j < 0) { console.error('markeringen ontbreken in docs/ANIMATIE-OBJECTEN.md'); process.exit(1); }
    fs.writeFileSync(p, doc.slice(0, i + A.length) + '\n' + toMarkdown(a) + '\n' + doc.slice(j));
  }
}
