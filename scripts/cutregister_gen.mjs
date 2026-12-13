// Audit 13-12 (#1598): het register van scene-id's die een gast mag delen (`game/js/cutregister.js`). De lijst komt uit dezelfde bron als de
// cutscene-linter (alle verhaalscenes en eenheden); een nieuwe scene hoort erin. node scripts/cutregister_gen.mjs [--write|--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadUnits } from './lib/cutscene_data.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js', 'cutregister.js');
export async function bouwIds() {
  const d = await loadUnits(); const ids = new Set();
  for (const u of [...d.units, ...d.kaleUnits]) { for (const s of u.sceneIds || []) ids.add(s); if (u.def && u.def.id) ids.add(u.def.id); }
  for (const s of d.scenes || []) if (s && s.id) ids.add(s.id);
  return [...ids].filter((x) => typeof x === 'string' && /^[\w.:-]{1,80}$/.test(x)).sort();
}
export const render = (ids) => `// GEGENEREERD door scripts/cutregister_gen.mjs --write; niet met de hand bewerken (audit 13-12, #1598).
// Het register van scenes die een gast aan de andere spelers mag opdringen (cutdeel, coopcut.js): een host speelt alleen een scene waarvan
// het id hier staat of een dynamische variant (voorvoegsel hieronder). Wat een gast verder stuurt, wordt genegeerd.
export const DEEL_SCENE_IDS = new Set(${JSON.stringify(ids)});
// scenes die het spel zelf uit een variant bouwt (cutscenes.js flatScene: story-<variant>, terugkeerscenes.js)
export const DEEL_SCENE_VOORVOEGSELS = ['story-', 'terugkeer'];
export const deelSceneBekend = (id) => typeof id === 'string' && (DEEL_SCENE_IDS.has(id) || DEEL_SCENE_VOORVOEGSELS.some((p) => id.startsWith(p)));
`;
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const nieuw = render(await bouwIds());
  if (process.argv.includes('--write')) { fs.writeFileSync(OUT, nieuw); console.log('cutregister.js geschreven'); }
  else { const nu = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''; if (nu.replace(/\r/g, '') !== nieuw) { console.log('cutregister.js is verouderd: draai --write'); process.exit(1); } console.log('cutregister.js klopt'); }
}
