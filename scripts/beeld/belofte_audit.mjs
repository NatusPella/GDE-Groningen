// Belofte-audit van de beeldscenes (#1703): een scene die in zijn id of titel iets belooft ("binnen", "publiek", "helis", "ringen", "vaarlijn",
// "uitzending", "veldje") moet dat in de scene ZELF afdwingen (een eval met `throw new Error(...)`), anders kan hij een mooi beeld van iets anders
// opleveren zonder dat iemand het merkt: de Euroborg-scène die buiten het stadion stond, het veldje dat een plein was, de heli-gast tegen een muur.
// Puur: leest scenes.json en (voor de data-controles) de registers van belofte_data.mjs. De lijst zonder bewaking staat in scripts/beeld/belofte_baseline.json en mag alleen kleiner worden.
//   node scripts/beeld/belofte_audit.mjs [--json] [--schrijf-baseline] [--alles]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { databewaakt, dataControles, laadRegisters } from './belofte_data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BASELINE_FILE = path.join(HERE, 'belofte_baseline.json');

// belofte -> patroon in id of titel. Alleen woorden die een controleerbare inhoud beloven (geen "overzicht" of "sfeer").
export const BELOFTEN = [
  { naam: 'binnen', re: /\bbinnen\b|interieur/i },
  { naam: 'publiek', re: /publiek|supporters|tribune/i },
  { naam: 'helikopters', re: /heli|\bringen\b/i },
  { naam: 'veld', re: /veldje|veldvoetbal|voetbalveld/i },
  { naam: 'water', re: /vaarlijn|\bboot\b|sloep/i },
  { naam: 'uitzending', re: /uitzending/i },
];

// Een scene bewaakt zijn belofte als er ergens (acties, na, voor, scene) code staat die kan falen: `throw new Error`, of een assert in een eval.
export function heeftBewaking(scene, reg = null) {
  const tekst = JSON.stringify([scene.acties, scene.na, scene.voor, scene.scene, scene.opts]);
  if (/throw new Error|assert\(/.test(tekst)) return true;
  return !!(reg && databewaakt(scene, reg).bewaakt); // data en geometrie (belofte_data.mjs): kan het, zonder te renderen
}

// -> { beloften: [{ id, belooft: [..], bewaakt }], zonderBewaking: [id], totaal }
export function auditScenes(cfg, reg = null) {
  const lijst = Array.isArray(cfg) ? cfg : (cfg.scenes || []);
  const beloften = [];
  for (const s of lijst) {
    const tekst = `${s.id || ''} ${s.titel || ''}`;
    const belooft = BELOFTEN.filter((b) => b.re.test(tekst)).map((b) => b.naam);
    if (belooft.length) beloften.push({ id: s.id, belooft, bewaakt: heeftBewaking(s, reg) });
  }
  return { beloften, zonderBewaking: beloften.filter((b) => !b.bewaakt).map((b) => b.id).sort(), totaal: lijst.length };
}

// De bewaking mag alleen groeien: een scene die er niet in de baseline staat en geen bewaking heeft, is nieuw en moet bewaakt worden.
export function vergelijkBaseline(uitslag, baseline) {
  const toegestaan = new Set((baseline && baseline.zonderBewaking) || []);
  const nieuw = uitslag.zonderBewaking.filter((id) => !toegestaan.has(id));
  const verbeterd = [...toegestaan].filter((id) => !uitslag.zonderBewaking.includes(id));
  return { ok: nieuw.length === 0, nieuw, verbeterd };
}

// Een data-controle die FAALT (een boot die niet bestaat, een tab zonder plek) is altijd rood, ook voor een scene die in de baseline staat.
export function dataFouten(cfg, reg) {
  const lijst = Array.isArray(cfg) ? cfg : (cfg.scenes || []);
  return lijst.flatMap((s) => dataControles(s, reg).filter((c) => !c.ok).map((c) => ({ id: s.id, ...c })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'scenes.json'), 'utf8'));
  const reg = await laadRegisters();
  const u = auditScenes(cfg, reg);
  for (const f of dataFouten(cfg, reg)) { console.log(`FAIL ${f.id}: ${f.melding}`); process.exitCode = 1; }
  if (process.argv.includes('--schrijf-baseline')) {
    fs.writeFileSync(BASELINE_FILE, JSON.stringify({ opmerking: 'Scenes met een belofte in id of titel zonder bewaking in de scene zelf (scripts/beeld/belofte_audit.mjs, #1703). Alleen verkleinen: bewaak de scene en haal hem hier weg.', zonderBewaking: u.zonderBewaking }, null, 1) + '\n');
    console.log(`baseline geschreven: ${u.zonderBewaking.length} scenes zonder bewaking`);
  } else {
    let baseline = null; try { baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')); } catch { /* geen baseline */ }
    const v = vergelijkBaseline(u, baseline);
    if (process.argv.includes('--json')) console.log(JSON.stringify({ ...u, ...v }, null, 1));
    else {
      console.log(`${u.beloften.length} van ${u.totaal} scenes beloven iets controleerbaars; ${u.beloften.length - u.zonderBewaking.length} bewaken dat zelf, ${u.zonderBewaking.length} niet`);
      if (process.argv.includes('--alles')) for (const id of u.zonderBewaking) console.log('  zonder bewaking: ' + id);
      for (const id of v.nieuw) console.log(`FAIL ${id}: belooft iets maar bewaakt het niet (voeg een eval met throw new Error toe of verklein de belofte)`);
      if (v.verbeterd.length) console.log(`${v.verbeterd.length} scene(s) zijn nu bewaakt: haal ze uit belofte_baseline.json (--schrijf-baseline)`);
    }
    process.exit(v.ok ? 0 : 1);
  }
}
