// Het run-schema van de 40-uurtest (#1392, bouwt op scripts/bot/doorloop_plan.mjs): de blokken van het plan als één geordende rij runs met een
// vaste uitvoermap per blok, een oordeel per blok uit wat run.mjs achterliet (result.json, run.log) en de eerstvolgende te draaien run, zodat een
// doorloop van 40 uur in stukken kan en na een stop (of een blokkade) precies verder gaat waar hij was. NaN-waarschuwingen laten een blok falen
// (AGENTS.md: de verhaaltest). Puur voor zover mogelijk; dit bestand start nooit Electron.
//   node scripts/bot/doorloop_schema.mjs --basis=<map> [--toon | --volgende | --rapport] [--snelheid=4]
//   --toon      het schema met per blok de stand (gehaald, geblokkeerd, niet gedraaid)
//   --volgende  het commando van het eerste blok dat nog niet gehaald is (een geblokkeerd blok eerst: dat is de bevinding), exit 0; exit 4 als alles gehaald is
//   --rapport   de tekst voor de comment op de mijlpaalissue, met wat niet is gezien
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const NAN_REGEL = /Computed radius is NaN|attribute is likely to have NaN|NaN[- ]waarschuwing|NaN[- ]geometrie/i;
export const STANDEN = ['gehaald', 'geblokkeerd', 'niet gedraaid'];

// De uitvoermap per blok onder de basis: <basis>/<volgnr>-<fase>.
export const blokMap = (basis, volgnr, fase) => path.join(basis, `${String(volgnr).padStart(2, '0')}-${fase.toLowerCase()}`);

// Het schema uit het plan van maakPlan(): geordend, met commando (scripts/bot/doorloop_plan.mjs commando()) en de Samen-variant per blok.
export function maakSchema(plan, commandoVan, basis, { snelheid } = {}) {
  return plan.map((f, i) => {
    const out = blokMap(basis, i + 1, f.fase);
    return { volgnr: i + 1, fase: f.fase, eerste: f.eerste, laatste: f.laatste, out, minutenTypisch: f.minuten.typisch, cmd: commandoVan(f, { out, ...(snelheid ? { snelheid } : {}) }), samen: f.samen && f.samen.suite ? `testbank-suite '${f.samen.suite}' (host + gast)` : 'nog geen suite: Samen-variant is een opzet' };
  });
}

// Het oordeel over één blok uit wat run.mjs achterliet. result = result.json (of null), log = run.log (tekst of ''), -> { stand, reden }
export function beoordeelBlok(result, log = '') {
  if (!result) return { stand: 'niet gedraaid', reden: 'geen result.json: het blok is niet (tot het eind) gedraaid' };
  if (NAN_REGEL.test(String(log))) return { stand: 'geblokkeerd', reden: 'NaN-waarschuwing in de geometrie (laat de doorloop falen)' };
  if (result.result !== 'KLAAR') return { stand: 'geblokkeerd', reden: `${result.result || 'onbekend'}${result.reason ? ': ' + result.reason : ''}` };
  return { stand: 'gehaald', reden: '' };
}

const leesJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const leesTekst = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

// De stand per blok van een schema, gelezen uit de uitvoermappen.
export function leesStand(schema) {
  return schema.map((b) => ({ ...b, ...beoordeelBlok(leesJson(path.join(b.out, 'result.json')), leesTekst(path.join(b.out, 'run.log'))), gameSeconds: (leesJson(path.join(b.out, 'result.json')) || {}).gameSeconds || 0 }));
}

// Het eerstvolgende blok: een geblokkeerd blok vóór een niet gedraaid blok (de bevinding eerst), anders het eerste niet gehaalde.
export function volgende(stand) {
  return stand.find((b) => b.stand === 'geblokkeerd') || stand.find((b) => b.stand === 'niet gedraaid') || null;
}

// De comment voor de mijlpaalissue. Eerlijk: wat niet gedraaid is, is "niet gedraaid", en een gehaald blok is alleen het oordeel van de bot, geen oog.
export function rapportTekst(stand, { datum = new Date().toISOString().slice(0, 10) } = {}) {
  const tel = (s) => stand.filter((b) => b.stand === s).length;
  const typisch = Math.round(stand.reduce((s, b) => s + b.minutenTypisch, 0) / 60);
  const gehaaldMin = Math.round(stand.filter((b) => b.stand === 'gehaald').reduce((s, b) => s + b.minutenTypisch, 0) / 60);
  const regels = stand.map((b) => `| ${b.volgnr} | ${b.fase} | ${b.eerste} tot ${b.laatste} | ${b.stand}${b.reden ? ': ' + b.reden : ''} | ${b.samen} |`);
  return [`Doorloop van het verhaal door de spelbot, stand van ${datum}: ${tel('gehaald')} van ${stand.length} blokken gehaald (${gehaaldMin} van ${typisch} typische uren uit de speelduurtabel), ${tel('geblokkeerd')} geblokkeerd, ${tel('niet gedraaid')} niet gedraaid.`, '',
    '| # | Blok | Stappen | Stand | Samen spelen |', '|---|---|---|---|---|', ...regels, '',
    'Nog niet bekeken: de beelden van elk blok (de bot beoordeelt alleen of hij doorkomt, zonder NaN-waarschuwingen) en de Samen-variant voor blokken zonder testbank-suite.'].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const flag = (k) => process.argv.includes(`--${k}`);
  const basis = arg('basis');
  if (!basis) { console.error('gebruik: --basis=<map met een uitvoermap per blok> [--toon | --volgende | --rapport] [--snelheid=4]'); process.exit(2); }
  const HERE = path.dirname(fileURLToPath(import.meta.url));
  const D = await import(pathToFileURL(path.join(HERE, 'doorloop_plan.mjs')).href);
  const plan = await D.maakPlan(arg('snelheid') ? { snelheid: Number(arg('snelheid')) } : {});
  const schema = maakSchema(plan, D.commando, path.resolve(basis), arg('snelheid') ? { snelheid: Number(arg('snelheid')) } : {});
  const stand = leesStand(schema);
  if (flag('volgende')) {
    const v = volgende(stand);
    if (!v) { console.log('alle blokken gehaald'); process.exit(4); }
    console.log(`# blok ${v.volgnr} ${v.fase} (${v.stand}${v.reden ? ': ' + v.reden : ''})\n${v.cmd.join(' ')}`);
  } else if (flag('rapport')) console.log(rapportTekst(stand));
  else for (const b of stand) console.log(`${String(b.volgnr).padStart(2)} ${b.fase.padEnd(8)} ${b.eerste}-${b.laatste} ${b.stand}${b.reden ? ' (' + b.reden + ')' : ''}`);
}
