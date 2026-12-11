// F4m (#1460): de binnensets in een echt doorgespeelde missie. De Spelbot (scripts/bot/run.mjs --mode=missions) speelt de missies met een
// binnenset; de meetlaag scripts/qa/binnenset_doorspeel.page.js kijkt elk beeld mee: de duik naar zwart, de set onder het zwart, het zwart,
// de kamercamera binnen de kamer, de houdplek van de speler, de kamer niet in een gebouw, en of de stap afloopt.
//   node scripts/qa/binnenset_doorspeel.mjs --out=<map> [--only=M03,M18,M20] [--skip-stages=M20:9] [--per-step=600] [--regen] [--bot-<vlag>=..]
//   --regen: een vaste bui (de meetlaag zet de regen vast), om te zien dat het in de kamers niet regent
//   node scripts/qa/binnenset_doorspeel.mjs --rapport=<map>     (alleen het oordeel opnieuw uit <map>/events.jsonl)
// Electron via de Spelbot (slot, --no-sandbox; GDE_ELECTRON_FLAGS=--in-process-gpu op deze machine). Exitcode 0 als elke set goed was.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

// Het oordeel per set (puur, getest in scripts/binnenset_doorspeel_test.mjs). ev: de 'binnenset'-regels uit events.jsonl.
// grootsteStap: de lineaire duik (240 ms) en terugweg (260 ms) zetten per beeld van 16 ms ~0,07; een stap boven 0,5 zonder een traag beeld
// (haperMs) is een sprong van de overgang zelf, met een traag beeld een haper van het spel (gemeld, geen fout van de overgang).
export const GRENS = Object.freeze({ neerDekking: 0.98, grootsteStap: 0.5, haperMs: 120, zwartMaxMs: 3200, holdMax: 0.6 });
export function keurSets(ev) {
  const weg = ev.filter((e) => e.wat === 'set-weg');
  const stappen = ev.filter((e) => e.wat === 'stap');
  return weg.map((s) => {
    const fouten = [], meldingen = [];
    if (s.fade) {
      if (!(s.neerOnderZwart >= GRENS.neerDekking)) fouten.push(`de set kwam neer bij ${s.neerOnderZwart} zwart (niet onder volledig zwart)`);
      if (s.omkeer) fouten.push('de duik keerde om voordat de set stond (flits)');
      if (s.grootsteStap > GRENS.grootsteStap && !(s.traagsteBeeldMs >= GRENS.haperMs)) fouten.push(`een sprong van ${s.grootsteStap} in de dekking in één beeld`);
      if (s.traagsteBeeldMs >= GRENS.haperMs) meldingen.push(`traagste beeld in de overgang ${s.traagsteBeeldMs} ms (stap ${s.grootsteStap})`);
      // het zwart duurt hoogstens maxBlackMs (3 s) plus het laatste trage beeld: onder last loopt de klok een beeld door
      if (s.zwartMs != null && s.zwartMs > GRENS.zwartMaxMs + (s.traagsteBeeldMs || 0)) fouten.push(`${s.zwartMs} ms zwart`);
    }
    // de speler loopt tijdens de duik nog door (de camera ook); onder het zwart zet de set hem op de houdplek: alleen een melding
    if (s.spelerSprongTijdensDuik > 0.5) meldingen.push(`de speler liep ${s.spelerSprongTijdensDuik} m tijdens de duik`);
    if (s.camPose && s.camPose.binnen === false) fouten.push('de kamercamera staat buiten de kamer');
    if (s.camBuiten > 0) fouten.push(`${s.camBuiten} beelden met de kamercamera buiten de kamer`);
    if (s.camPose && !s.take && s.neerOnderZwart != null) fouten.push('de kamercamera (take binnenset) liep geen enkel beeld');
    if (s.holdMax > GRENS.holdMax) fouten.push(`de speler stond tot ${s.holdMax} m van zijn houdplek`);
    if (s.gebouw && !s.gebouw.echt && s.gebouw.inGebouw > 0) fouten.push(`${s.gebouw.inGebouw} van ${s.gebouw.punten} punten van de kamer in een echt gebouw`);
    // liep de stap af: na de stap van deze set kwam een volgende stap (niet terug naar -1 door een mislukking)
    const volg = stappen.find((x) => x.van === s.stap);
    const afgelopen = !!volg && !/^-1:/.test(volg.naar);
    if (!afgelopen) fouten.push(volg ? `de stap liep niet af (naar ${volg.naar})` : 'geen volgende stap gezien');
    return { id: s.id, kind: s.kind, stap: s.stap, fade: s.fade, ok: fouten.length === 0, fouten, meldingen, traagsteBeeldMs: s.traagsteBeeldMs, duik: s.duik, zwartMs: s.zwartMs, neer: s.neerOnderZwart, grootsteStap: s.grootsteStap, holdMax: s.holdMax, take: s.take, gebouw: s.gebouw, naar: volg ? volg.naar : null };
  });
}

export function leesEvents(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } })
    .filter((e) => e && (e.type === 'binnenset' || e.t === 'binnenset' || e.kind === 'binnenset')).map((e) => e.data || e);
}

function rapport(out) {
  const ev = leesEvents(path.join(out, 'events.jsonl'));
  const fout = ev.filter((e) => e.fout);
  const sets = keurSets(ev);
  const r = { sets, fouten: fout.map((e) => e.fout), ok: sets.length > 0 && sets.every((s) => s.ok) && !fout.length };
  fs.writeFileSync(path.join(out, 'binnensets.json'), JSON.stringify(r, null, 1));
  for (const s of sets) console.log(`${s.ok ? 'OK  ' : 'FOUT'} ${s.id.padEnd(16)} stap ${s.stap} -> ${s.naar}  neer ${s.duik} ms bij ${s.neer}, zwart ${s.zwartMs} ms, stap ${s.grootsteStap}, hold ${s.holdMax} m, take ${s.take}${s.fouten.length ? '  | ' + s.fouten.join('; ') : ''}${s.meldingen.length ? '  (' + s.meldingen.join('; ') + ')' : ''}`);
  for (const f of r.fouten) console.log('meetfout: ' + f);
  console.log(`${sets.filter((s) => s.ok).length} van ${sets.length} sets goed`);
  return r.ok ? 0 : 1;
}

async function main(argv) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (opt('rapport')) return rapport(path.resolve(opt('rapport')));
  if (!opt('out')) { console.error('geef --out=<map> (in de worktree)'); return 2; }
  const out = path.resolve(opt('out'));
  fs.mkdirSync(out, { recursive: true });
  const page = path.join(out, '_doorspeel.page.js');
  const pre = argv.includes('--regen') ? 'window.__botCfg = Object.assign(window.__botCfg || {}, { regen: true });\n' : '';
  fs.writeFileSync(page, pre + fs.readFileSync(path.join(HERE, 'binnenset_doorspeel.page.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'scripts', 'bot', 'bot.page.js'), 'utf8'));
  const args = [path.join(ROOT, 'scripts', 'bot', 'run.mjs'), '--mode=missions', `--only=${opt('only', 'M03,M18,M20')}`, `--out=${out}`, `--page=${page}`,
    `--per-step=${opt('per-step', 600)}`, '--invuln', `--shots=${opt('shots', 120)}`];
  if (opt('skip-stages', 'M20:9')) args.push(`--skip-stages=${opt('skip-stages', 'M20:9')}`);
  for (const a of argv) if (a.startsWith('--bot-')) args.push('--' + a.slice(6));
  const env = { ...process.env, GDE_ELECTRON_FLAGS: [process.env.GDE_ELECTRON_FLAGS || '', '--in-process-gpu'].join(' ').trim() };
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: ROOT, env });
  if (!fs.existsSync(path.join(out, 'events.jsonl'))) { console.error('geen events.jsonl (Spelbot stopte met ' + r.status + ')'); return 1; }
  return rapport(out);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(1); });
