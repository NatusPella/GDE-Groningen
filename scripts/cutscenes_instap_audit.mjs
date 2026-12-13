// Instap-audit van alle geregisseerde scènes (#1533): wie in een voertuig verdwijnt (`hide`) of eruit verschijnt (`show`) moet er een
// zichtbare stap voor of na hebben (lopen naar of van de deur), geen teleport.
//   node scripts/cutscenes_instap_audit.mjs [--json] [--strict]
// Een acteur die verdwijnt binnen DEUR_RING van een voertuig-prop, en die in de 0,6 s ervoor niet liep of een instap-clip speelde, telt als
// teleport. De keten (instapketen.js) is de bedoeling: naderen naar het approach-punt, deur open, instappen, dicht. Zie de ontwerpnotitie.
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../game/js/cutpreview.js';

const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
const ANCHOR = { x: 500, y: -300, facing: 1.1, z: 0 };
const args = process.argv.slice(2);
// Bekend en nog niet opgelost: de opening laat Tessa en Tammo aan het eind in de Escapade verdwijnen; de loop naar de deur moet met beeld
// worden afgesteld (beeldservice, pakket 18).
const BEKEND = new Set(['story-opening-verhuisdag']);
const DEUR_RING = 3.2, VOOR = 0.6, STEP = 0.1;

const cat = buildCatalog({ script, npcSource }).filter((e) => e.scene && e.duration > 0);
const bevindingen = [];
let hides = 0, shows = 0;
for (const e of cat) {
  const sc = e.scene;
  const cues = (sc.cues || []).filter((c) => c.actor && (c.hide !== undefined || c.show !== undefined));
  for (const c of cues) {
    const isHide = c.hide !== undefined;
    const t = c.t;
    if (isHide && t < 0.3) continue;   // al binnen bij de start van de scene: een beginstand, geen instap
    const nu = sc.sample(Math.max(0, t), ANCHOR);
    const a = nu.actors[c.actor];
    if (!a) continue;
    const voertuigen = Object.values(nu.props || {}).filter((p) => p && /car|auto|van|bus|truck|tractor|bike|police|escort|taxi|vehicle|snack/i.test(String(p.kind)));
    const dichtbij = voertuigen.find((p) => Math.hypot((p.x ?? p.pos?.[0] ?? 1e9) - (a.x ?? a.pos?.[0] ?? -1e9), (p.y ?? p.pos?.[1] ?? 1e9) - (a.y ?? a.pos?.[1] ?? -1e9)) < DEUR_RING);
    if (!dichtbij) continue;
    if (isHide) hides++; else shows++;
    // liep de acteur vlak voor (hide) of vlak na (show) het moment?
    const tt = isHide ? Math.max(0, t - VOOR) : t + VOOR;
    const ander = sc.sample(tt, ANCHOR).actors[c.actor];
    const beweegt = (ander && (ander.speed > 0.2 || (ander.clips && ander.clips.length))) || (a.speed > 0.2);
    if (!beweegt) bevindingen.push({ scene: e.id, t: +t.toFixed(1), actor: c.actor, soort: isHide ? 'verdwijnt bij voertuig zonder stap' : 'verschijnt bij voertuig zonder stap' });
  }
}
if (args.includes('--json')) console.log(JSON.stringify({ hides, shows, teleports: bevindingen.length, bevindingen }, null, 1));
else {
  console.log(`cutscenes_instap_audit: ${cat.length} scenes, ${hides} verdwijnt en ${shows} verschijnt bij een voertuig, ${bevindingen.length} zonder zichtbare stap`);
  for (const b of bevindingen.slice(0, 40)) console.log(`  ${b.scene} t=${b.t} ${b.actor}: ${b.soort}`);
}
if (args.includes('--strict') && bevindingen.some((b) => !BEKEND.has(b.scene))) process.exit(1);
