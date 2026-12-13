// De nachtsuite (QA 13-12), één taak per aanroep:  node scripts/ci/nacht.mjs --taak=fuzz|flaky|dekking --uit=<map> [--zaad=<n>] [--runnummer=<n>]
// Draait de taak, zet een samenvatting in GITHUB_STEP_SUMMARY (of op stdout) en bewaart de rapporten in --uit.
// Een bevinding (een schending van de fuzz, een flaky test) is GEEN rode run: de taak eindigt met exit 0 en meldt hem als
// "MISLUKT: ..." in de samenvatting en als ::warning:: bij de run (docs/ACTIONS.md: een meting mailt de eigenaar niet).
// Alleen als het onderliggende script niet draait (exit 2 of hoger, of niets gemeten) is de taak rood.
// Lokaal werkt het ook; --klein maakt de taken kort (voor een proef).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runProces } from '../lib/testloop.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Het eerste zaad van de nacht: de invoer, anders het runnummer x 1000 (elke nacht nieuwe reeksen, en terug te vinden).
export function zaadVan(invoer, runnummer) {
  const z = Number(invoer);
  if (invoer !== '' && invoer != null && Number.isInteger(z) && z >= 0) return z;
  const r = Number(runnummer);
  return Number.isInteger(r) && r > 0 ? r * 1000 : 1;
}

// De commando's per taak. -> [{ naam, args, minuten }]
export function taken(taak, { zaad = 1, uit = 'rapport', klein = false } = {}) {
  const f = (kern, runs, acties) => ({ naam: `fuzz ${kern}`, args: ['scripts/toestand_fuzz.mjs', `--kern=${kern}`, `--seed=${zaad}`, `--runs=${klein ? 5 : runs}`, `--acties=${acties}`, '--budget=200', `--uit=${path.join(uit, 'fuzz')}`], minuten: 18 });
  if (taak === 'fuzz') return [f('solo', 400, 200), f('samen', 200, 150)];
  if (taak === 'flaky') return [{ naam: 'flaky-scan', args: ['scripts/flaky_scan.mjs', '--bekend', '--bron', `--max=${klein ? 3 : 50}`, `--n=${klein ? 2 : 5}`, '--jobs=2', `--md=${path.join(uit, 'flaky.md')}`, `--json=${path.join(uit, 'flaky.json')}`], minuten: 40 }];
  if (taak === 'dekking') return [{ naam: 'testdekking', args: ['scripts/testdekking.mjs', `--md=${path.join(uit, 'testdekking.md')}`, `--json=${path.join(uit, 'testdekking.json')}`, '--check'], minuten: 5 }];
  throw new Error('onbekende taak: ' + taak);
}

// Het oordeel over één commando. code 0: schoon; 1: een bevinding (geen rode run); anders of een time-out: kapot (rood).
export function oordeel(r) {
  if (r.timedOut) return 'kapot';
  return r.code === 0 ? 'schoon' : r.code === 1 ? 'bevinding' : 'kapot';
}

// De regels die uit de uitvoer in de samenvatting komen: de koppen en wat er gevonden is, niet elke run.
export const kernRegels = (out) => String(out || '').split(/\r?\n/).filter((l) => /^(solo|samen|flaky-scan|testdekking):|NIEUW|BEKEND|FLAKY|KAPOT|FOUT|verkleind van|bereikt:|waarschuwingen:|modules uit de basislijn/.test(l.trim())).map((l) => l.replace(/[A-Z]:\\[^ ]*[\\/]/g, '').trim()).slice(0, 40);

async function main() {
  const args = process.argv.slice(2);
  const arg = (k, d = '') => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
  const taak = arg('taak'), uit = arg('uit', 'rapport'), zaad = zaadVan(arg('zaad'), arg('runnummer'));
  fs.mkdirSync(path.join(ROOT, uit), { recursive: true });
  const regels = [`## Nacht: ${taak}`, ''];
  let rood = false;
  for (const t of taken(taak, { zaad, uit, klein: args.includes('--klein') })) {
    const r = await runProces(process.execPath, t.args, { ms: t.minuten * 60e3, cwd: ROOT });
    const o = oordeel(r);
    fs.writeFileSync(path.join(ROOT, uit, t.naam.replace(/\W+/g, '-') + '.log'), r.out || '');
    regels.push(`### ${t.naam}: ${o === 'schoon' ? 'schoon' : o === 'bevinding' ? 'MISLUKT: er is iets gevonden' : 'KAPOT: het script draaide niet'} (${Math.round(r.secs)} s${taak === 'fuzz' ? `, zaad vanaf ${zaad}` : ''})`, '', '```', ...kernRegels(r.out), '```', '');
    if (o === 'bevinding') console.log(`::warning title=Nacht ${t.naam}::${kernRegels(r.out).find((l) => /NIEUW|FLAKY|FOUT/.test(l)) || 'er is iets gevonden, zie de samenvatting'}`);
    if (o === 'kapot') { rood = true; regels.push('```', String(r.out || '').trim().split(/\r?\n/).slice(-15).join('\n'), '```', ''); }
  }
  if (taak === 'dekking') { try { regels.push(fs.readFileSync(path.join(ROOT, uit, 'testdekking.md'), 'utf8').split('\n## Modules zonder')[0]); } catch (e) { /* geen rapport */ } }
  if (taak === 'flaky') { try { regels.push(fs.readFileSync(path.join(ROOT, uit, 'flaky.md'), 'utf8').split('\n## Stabiel\n')[0]); } catch (e) { /* geen rapport */ } }
  const tekst = regels.join('\n') + '\n';
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, tekst); else process.stdout.write(tekst);
  return rood ? 2 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
