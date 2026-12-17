// Beeldrun #1460: de scene-definities die uit de run als fout kwamen (en niet het spel). Bronscan van scripts/beeld/scenes.json.
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync(new URL('./beeld/scenes.json', import.meta.url), 'utf8'));
const per = new Map(d.scenes.map((s) => [s.id, s]));
let fout = 0, n = 0;
const eis = (ok, t) => { n++; if (!ok) { fout++; console.error('FOUT: ' + t); } };
const evals = (s) => [...(s.acties || []), ...(s.na || [])].map((a) => a.eval || '').join('\n');

// thuis-groei-*: spawnInFlat geeft 'wacht' zolang de scene er niet is; de scene moet lussen tot 'klaar' in plaats van het laadscherm te vangen
for (const id of ['thuis-groei-hoeve', 'thuis-groei-museum']) {
  const s = per.get(id);
  eis(s && /spawnInFlat\(\)\s*!==\s*'klaar'/.test(evals(s)), id + ': wacht niet tot spawnInFlat klaar is');
  eis(s && !/spawnInFlat\(\);/.test(evals(s)), id + ': roept spawnInFlat nog één keer aan zonder te wachten');
}
// duik-kanaal-doorzicht: kiest open water met speelruimte (waterClearance, diepte), niet het eerste natte punt (een slootrand naast een weg)
const dz = per.get('duik-kanaal-doorzicht');
eis(dz && /waterClearance/.test(evals(dz)) && /waterDepthOf/.test(evals(dz)), 'duik-kanaal-doorzicht: kiest geen open water met diepte');
// ui-hud-bericht-tokens: de melding loopt via de meldingenwachtrij en heeft meer dan 20 beelden nodig
const ht = per.get('ui-hud-bericht-tokens');
const m = ht && evals(ht).match(/om te remmen', 30\); await beelden\((\d+)\)/);
eis(m && Number(m[1]) >= 90, 'ui-hud-bericht-tokens: wacht te kort op de meldingenwachtrij');
// verhaalondertitels lekten over latere scenes: een sprong in het verhaal (devJumpTo, ook de beeldharnas-route) stopt het lopende gesprek
const story = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
const k = story.indexOf('export function devJumpTo');
eis(k > 0 && /stopTalk\(\)/.test(story.slice(k, k + 1800)), 'devJumpTo stopt het lopende gesprek niet');
if (fout) process.exit(1);
console.log(`beeld_beeldrun_scenes_test: ${n} controles ok`);
