// Regel "geen branch zonder bekeken beelden" (#1304) voor de merge van een branch (de coördinator merget zonder pull request, dus
// pr_beelden_check.mjs ziet die niet). Raakt een branch iets wat de speler ziet, dan moet hij bewijzen dat het beeld is bekeken:
//   - een regel "Beelden: <pad, link of beeldservice-run>" in een commitbericht, of
//   - een beeld of video in de diff (png, jpg, gif, webp, mp4, webm, overzicht.html onder docs/), of
//   - een regel "Geen visuele wijzigingen: <reden>" in een commitbericht.
//   node scripts/ci/branch_beelden_check.mjs --from=<basis> [--to=HEAD]   (exit 0 goed, 1 afgekeurd)
// Pure kern (checkBranch) getest door scripts/branch_beelden_test.mjs.
import { execFileSync } from 'node:child_process';
import { raaktBeeld } from './pr_beelden_check.mjs';

const BEELDBESTAND = /^docs\/.*\.(png|jpe?g|gif|webp|mp4|webm)$|^docs\/.*overzicht\.html$/i;
const BEELDREGEL = /^\s*Beelden:\s*(\S.*)$/im;
const GEENREGEL = /^\s*Geen visuele wijzigingen:\s*(\S.*)$/im;

/** files: gewijzigde paden; berichten: de commitberichten van de branch. -> { ok, reden } */
export function checkBranch(files, berichten) {
  if (!raaktBeeld(files)) return { ok: true, reden: 'de branch raakt niets wat de speler ziet' };
  const tekst = (berichten || []).join('\n');
  if (GEENREGEL.test(tekst)) return { ok: true, reden: 'commitregel: geen visuele wijzigingen (met reden)' };
  if (BEELDREGEL.test(tekst)) return { ok: true, reden: 'commitregel "Beelden:" aanwezig' };
  if ((files || []).some((f) => BEELDBESTAND.test(f))) return { ok: true, reden: 'beeld of video in de diff' };
  return { ok: false, reden: 'de branch raakt iets zichtbaars zonder bewijs: zet "Beelden: <pad of link>" of "Geen visuele wijzigingen: <reden>" in een commitbericht, of voeg het beeld toe onder docs/' };
}

if (process.argv[1] && process.argv[1].endsWith('branch_beelden_check.mjs')) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const from = arg('from', null), to = arg('to', 'HEAD');
  if (!from) { console.error('gebruik: --from=<basis> [--to=HEAD]'); process.exit(2); }
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 });
  const files = git('diff', '--name-only', `${from}...${to}`).split(/\r?\n/).filter(Boolean);
  const berichten = git('log', '--format=%B%x00', `${from}..${to}`).split('\0').map((s) => s.trim()).filter(Boolean);
  const r = checkBranch(files, berichten);
  console.log(`${r.ok ? 'OK' : 'AFGEKEURD'}: ${r.reden}`);
  process.exit(r.ok ? 0 : 1);
}
