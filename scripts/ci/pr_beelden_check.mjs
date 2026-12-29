// Regel "geen branch zonder bekeken beelden" (#1304): een pull request die iets raakt wat de speler ziet, moet in zijn beschrijving
// bewijzen dat de beelden zijn bekeken: het vakje "Beelden gecontroleerd" aangevinkt plus een beeld, een video of een link naar de
// beeldservice-run, of het vakje "Geen visuele wijzigingen" aangevinkt. Raakt de diff niets zichtbaars, dan is er niets nodig.
//   node scripts/ci/pr_beelden_check.mjs --body=<bestand> --files=<bestand met een pad per regel>   (exit 0 goed, 1 afgekeurd)
// Pure kern (checkPrBody) getest door scripts/pr_beelden_test.mjs.
import fs from 'node:fs';

/** Paden waarvan een wijziging zichtbaar kan zijn voor de speler (beeld, HUD, wereld, personages, kleur, licht, tekst op het scherm). */
export const VISUEEL = [/^game\/(index\.html|css\/|img\/|models\/)/, /^game\/js\/(?!.*_test)/, /^game\/(storydata|textures|world)\//, /^game\/[^/]+\.(json|html)$/, /^desktop\/(main|preload)\.js$/, /^scripts\/(world|trailer)\/.*\.(mjs|js)$/,
  /^godot\/(src\/Gde\.(Game|Launcher\.App)|text|data-src|tools\/Gde\.(Baker|WorldBuilder))\//];
const NIET = [/^game\/audio\//, /^godot\/src\/Gde\.Game\/Audio\//, /^game\/js\/.*(audio|sound|voice|tts)/i];

export const raaktBeeld = (files) => (files || []).some((f) => VISUEEL.some((r) => r.test(f)) && !NIET.some((r) => r.test(f)));

const vink = (body, tekst) => new RegExp(`^\\s*[-*]\\s*\\[[xX]\\]\\s*.*${tekst}`, 'm').test(body || '');
const BEWIJS = /!\[[^\]]*\]\([^)]+\)|<img\s|user-attachments|\.(png|jpe?g|gif|webp|mp4|webm)\b|youtu\.?be|actions\/runs\/\d+|beeldservice|overzicht\.html/i;

/** Geeft { ok, reden } voor een PR-beschrijving en de lijst gewijzigde bestanden. */
export function checkPrBody(body, files) {
  if (!raaktBeeld(files)) return { ok: true, reden: 'de diff raakt niets wat de speler ziet' };
  if (vink(body, 'Geen visuele wijzigingen')) return { ok: true, reden: 'aangevinkt: geen visuele wijzigingen' };
  if (!vink(body, 'Beelden gecontroleerd')) return { ok: false, reden: 'vink "Beelden gecontroleerd" aan (en voeg beelden toe), of "Geen visuele wijzigingen"' };
  const zonderVakjes = String(body || '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/).filter((l) => !/^\s*[-*]\s*\[[ xX]\]/.test(l)).join('\n');
  if (!BEWIJS.test(zonderVakjes)) return { ok: false, reden: 'geen beeld, video of link naar de beeldservice-run in de beschrijving (scripts/beeld/run.mjs, docs/ACTIONS.md)' };
  return { ok: true, reden: 'beelden gecontroleerd en bewijs aanwezig' };
}

if (process.argv[1] && process.argv[1].endsWith('pr_beelden_check.mjs')) {
  const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  const body = arg('body') ? fs.readFileSync(arg('body'), 'utf8') : '';
  const files = arg('files') ? fs.readFileSync(arg('files'), 'utf8').split(/\r?\n/).filter(Boolean) : [];
  const r = checkPrBody(body, files);
  console.log(`${r.ok ? 'OK' : 'AFGEKEURD'}: ${r.reden}`);
  process.exit(r.ok ? 0 : 1);
}
