// Beeldregressie per scherm in drie formaten (#994): goedkoop, zonder afhankelijkheden.
//   node scripts/ui/beeldregressie.mjs --lijst                      de schermen en formaten
//   node scripts/ui/beeldregressie.mjs --run [--groep=<id>] [--sizes=...] [--modi=vol,rustig]   maakt de beelden (een Electron per formaat en stand, via ui_shots.mjs)
//   node scripts/ui/beeldregressie.mjs --vergelijk [--uit=<map>]     vergelijkt een uitvoermap met de referenties (geen Electron)
//   node scripts/ui/beeldregressie.mjs --ververs [--only=a,b]        zet de beelden uit de uitvoermap als nieuwe referentie
// Opties: --uit=<map> (standaard .beeldregressie/uit), --tolerantie=<0..255 per kanaal, standaard 8>,
//   --drempel=<aandeel afwijkende pixels, standaard 0.005>, --streng (een ontbrekende referentie telt als fout).
//   Standaard is het oordeel perceptueel (SSIM en slechte blokken, drempel per groep: ssimDrempel); --pixel gebruikt tolerantie en drempel.
// Referenties staan als <formaat>-<scherm>.png (vol) en <formaat>-<scherm>--rustig.png (Rustig drukwerk) BUITEN git, net als de
// camerapunten (scripts/kwaliteit/beeldregressie.mjs): --ref=<map>, anders GDE_BEELDREF_SCHERMEN, anders ~/gde-beeldreferentie/schermen/
// (60 PNG's, waarvan 20 in 4K: te groot voor een publieke repo). Welke referentie goedgekeurd is, staat WEL in git:
// scripts/ui/beeldreferenties.json (sha256 per bestand, F4f #1460). Een referentie met een andere hash is een fout ('niet de
// goedgekeurde referentie'), zodat niemand tegen een verouderde map vergelijkt. Alleen --ververs maakt of wijzigt referenties. Formaten: 1280x800, 1920x1080 en 3840x2160 (4K); andere maten met --sizes.
// Draait in de releasegate (stage visual), niet bij elke agent; een Electron-run gaat via het slot:
//   node desktop/build/slots/slot.mjs run ds -- node scripts/ui/beeldregressie.mjs --run
// Zie docs/RELEASEGATE.md ("Beeldregressie") en docs/TESTEN.md.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePng, encodePng, vergelijk } from '../lib/pngdiff.mjs';
import { vergelijkPerceptueel, oordeel, diffBeeld } from '../kwaliteit/perceptdiff.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
export const REFERENTIEMAP = path.resolve(process.env.GDE_BEELDREF_SCHERMEN || path.join(os.homedir(), 'gde-beeldreferentie', 'schermen'));
export const MANIFEST_BESTAND = path.join(HERE, 'beeldreferenties.json');
export const laadManifest = (f = MANIFEST_BESTAND) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
export const FORMATEN = ['1280x800', '1920x1080', '3840x2160'];
// De twee standen: vol (misdruk, schuinte, raster) en Rustig drukwerk (html.rustig-drukwerk; zelfde woorden, geen stempelbeweging).
export const MODI = ['vol', 'rustig'];
export const RUSTIG_ACHTERVOEGSEL = '--rustig';

// Elke groep is een scenebestand dat per scherm een [capture] <naam> maakt (ui_shots.mjs noemt het bestand <formaat>-<naam>.png).
// De eerste set is klein (vijf schermen); de rest staat klaar zodat de lijst met een vlag kan groeien.
export const GROEPEN = [
  { id: 'eerste-set', scenes: 'scripts/ui/beeldregressie_scenes.js', schermen: ['menu-garage', 'menu-todo', 'menu-verhaal', 'menu-telefoon', 'samen-hub'], eerste: true, ssim: { minSsim: 0.98, maxSlecht: 0.03 } },
  { id: 'momenten', scenes: 'scripts/ui/beeldregressie_momenten_scenes.js', schermen: ['moment-geslaagd', 'moment-mislukt', 'moment-opgepakt', 'moment-gebied', 'moment-wanted'], ssim: { minSsim: 0.95, maxSlecht: 0.06 } },
  { id: 'afronding', scenes: 'scripts/ui/ds_afronding_scenes.js', schermen: ['spullen', 'loopbaan', 'veroverd', 'controls', 'samenkeuze', 'samen-starten-consent', 'telefoon-bericht', 'telefoon-nieuws', 'bord-discgolf', 'bord-kartbaan', 'bord-skatepark', 'bord-stopvenster', 'winkel', 'laadscherm'] },
  { id: 'hud', scenes: 'scripts/ui/shots_scenes.js', schermen: ['hud-voet', 'hud-gezocht', 'hud-trein'] },
  { id: 'kaart', scenes: 'scripts/ui/menukaart_scenes.js', schermen: ['kaart-uitleg', 'kaart-na'] },
  { id: 'samen-gast', scenes: 'scripts/ui/spelers_scenes.js', schermen: ['wachtkamer-host', 'wachtkamer-gast', 'spelers-tab-gast', 'tab-lijst'] },
];
export const SCHERMEN = GROEPEN.flatMap((g) => g.schermen.map((naam) => ({ naam, groep: g.id, scenes: g.scenes })));
// Perceptuele drempel per scherm (F4f #1460), zoals de camerapunten (scripts/kwaliteit/perceptdiff.mjs): SSIM en het aandeel slechte blokken.
// Gemeten ruis tussen twee runs op 1920x1080: menu's SSIM >= 0,993 en <= 1% slechte blokken, momenten >= 0,975 en <= 3% (de grondpijl
// pulseert en de stempel dimt de wereld op de wandklok). De drempels laten daar ongeveer de helft marge boven.
export const STANDAARD_SSIM = Object.freeze({ minSsim: 0.97, maxSlecht: 0.03 });
export const ssimDrempel = (scherm) => { const s = SCHERMEN.find((x) => x.naam === scherm); const g = s && GROEPEN.find((x) => x.id === s.groep); return (g && g.ssim) || STANDAARD_SSIM; };

export const bestandsnaam = (formaat, scherm, modus = 'vol') => `${formaat}-${scherm}${modus === 'rustig' ? RUSTIG_ACHTERVOEGSEL : ''}.png`;

/** Ontleedt <formaat>-<scherm>[--rustig].png; null als het geen beeld van de regressie is. */
export function ontleed(f) {
  const m = /^(\d+x\d+)-(.+?)(--rustig)?\.png$/.exec(f);
  return m ? { formaat: m[1], scherm: m[2], modus: m[3] ? 'rustig' : 'vol' } : null;
}

/** Vergelijkt alle bestanden <formaat>-<scherm>.png in `uit` met `ref`. Geeft { rijen, afwijkend, ontbreekt, nieuw, fouten }.
 * manifest (beeldreferenties.json): een referentie met een andere sha256 dan de goedgekeurde is een fout; ontbreekt een goedgekeurde
 * referentie op deze machine, dan zegt de rij dat (staat geen-referentie, met reden). */
export function vergelijkMappen(uit, ref, { tolerantie = 8, drempel = 0.005, diffMap = null, alleen = null, manifest = null, perceptueel = false } = {}) {
  const rijen = [];
  const namen = fs.existsSync(uit) ? fs.readdirSync(uit).filter((f) => ontleed(f)) : [];
  for (const f of namen.sort()) {
    const scherm = ontleed(f).scherm;
    if (alleen && !alleen.includes(scherm)) continue;
    const refPad = path.join(ref, f);
    const goed = manifest && manifest.bestanden && manifest.bestanden[f];
    if (!fs.existsSync(refPad)) { rijen.push({ bestand: f, staat: 'geen-referentie', ...(goed ? { reden: `de goedgekeurde referentie (${goed.datum}, sha256 ${goed.sha256.slice(0, 10)}) ontbreekt op deze machine` } : {}) }); continue; }
    const refBuf = fs.readFileSync(refPad);
    if (goed && goed.sha256 !== sha256(refBuf)) { rijen.push({ bestand: f, staat: 'fout', reden: `de referentie is niet de goedgekeurde (sha256 wijkt af van beeldreferenties.json, ${goed.datum})` }); continue; }
    if (perceptueel) { // SSIM per blok (perceptdiff.mjs) met de drempel van het scherm, zoals de camerapunten
      const nieuwImg = decodePng(fs.readFileSync(path.join(uit, f)));
      const pr = vergelijkPerceptueel(decodePng(refBuf), nieuwImg);
      const o = oordeel(pr, ssimDrempel(scherm));
      if (!o.ok && diffMap && pr.kaart) { fs.mkdirSync(diffMap, { recursive: true }); fs.writeFileSync(path.join(diffMap, f), encodePng(diffBeeld(nieuwImg, pr))); }
      rijen.push({ bestand: f, staat: o.ok ? 'gelijk' : 'afwijking', ssim: +pr.ssim.toFixed(4), aandeelSlecht: +pr.aandeelSlecht.toFixed(4), gelijkMaat: pr.gelijkMaat, ...(o.ok ? {} : { reden: o.redenen.join('; ') }) });
      continue;
    }
    const r = vergelijk(decodePng(refBuf), decodePng(fs.readFileSync(path.join(uit, f))), { tolerantie, maakDiff: !!diffMap });
    const slecht = r.aandeel > drempel;
    if (slecht && r.diff && diffMap) { fs.mkdirSync(diffMap, { recursive: true }); fs.writeFileSync(path.join(diffMap, f), encodePng(r.diff)); }
    rijen.push({ bestand: f, staat: slecht ? 'afwijking' : 'gelijk', aandeel: r.aandeel, gelijkMaat: r.gelijkMaat });
  }
  // referenties zonder nieuw beeld: het scherm is niet gemaakt
  const ontbreekt = fs.existsSync(ref) ? fs.readdirSync(ref).filter((f) => ontleed(f) && !namen.includes(f) && (!alleen || alleen.includes(ontleed(f).scherm))) : [];
  return {
    rijen,
    afwijkend: rijen.filter((r) => r.staat === 'afwijking').length,
    nieuw: rijen.filter((r) => r.staat === 'geen-referentie').length,
    fouten: rijen.filter((r) => r.staat === 'fout').length,
    ontbreekt,
  };
}

/** Zet de beelden uit `uit` als referentie (alleen de gevraagde schermen, of alles). Geeft de lijst met bestanden terug.
 * manifestBestand: werk daar de goedgekeurde sha256 per bestand bij (de releasegate gebruikt scripts/ui/beeldreferenties.json). */
export function ververs(uit, ref, alleen = null, { manifestBestand = null, datum = new Date().toISOString().slice(0, 10), commit = '?' } = {}) {
  fs.mkdirSync(ref, { recursive: true });
  const gezet = [];
  for (const f of fs.readdirSync(uit).filter((x) => ontleed(x))) {
    const scherm = ontleed(f).scherm;
    if (alleen && !alleen.includes(scherm)) continue;
    fs.copyFileSync(path.join(uit, f), path.join(ref, f)); gezet.push(f);
  }
  if (manifestBestand && gezet.length) {
    const man = laadManifest(manifestBestand) || { schema: 1, beschrijving: 'Goedgekeurde referentiebeelden van de beeldregressie per scherm (scripts/ui/beeldregressie.mjs): sha256 per bestand. De beelden zelf staan buiten git (~/gde-beeldreferentie/schermen/); --ververs werkt dit bestand bij.', bestanden: {} };
    man.bestanden = man.bestanden || {};
    for (const f of gezet) man.bestanden[f] = { sha256: sha256(fs.readFileSync(path.join(ref, f))), datum, commit };
    man.bestanden = Object.fromEntries(Object.entries(man.bestanden).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(manifestBestand, JSON.stringify(man, null, 1) + '\n');
  }
  return gezet;
}

/** Verplaatst <formaat>-<scherm>.png uit `van` naar `naar` als <formaat>-<scherm>--rustig.png. */
export function zetRustigNaast(van, naar) {
  const gezet = [];
  for (const f of fs.existsSync(van) ? fs.readdirSync(van) : []) {
    const o = ontleed(f);
    if (!o || o.modus !== 'vol') continue;
    fs.copyFileSync(path.join(van, f), path.join(naar, bestandsnaam(o.formaat, o.scherm, 'rustig')));
    gezet.push(f);
  }
  fs.rmSync(van, { recursive: true, force: true });
  return gezet;
}

function main() {
  const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
  const vlag = (n) => process.argv.includes('--' + n);
  const uit = path.resolve(arg('uit', arg('out', path.join(ROOT, '.beeldregressie', 'uit')))); // --out: zo roept de releasegate het aan (visual-sets.json)
  const modi = arg('modi', MODI.join(',')).split(',').filter((m) => MODI.includes(m));
  const tolerantie = Number(arg('tolerantie', 8));
  const drempel = Number(arg('drempel', 0.005));
  const alleen = arg('only', '') ? arg('only', '').split(',') : null;
  const sizes = arg('sizes', FORMATEN.join(',')).split(',');
  const refMap = path.resolve(arg('ref', REFERENTIEMAP));
  if (vlag('lijst')) {
    for (const g of GROEPEN) console.log(`${g.id}${g.eerste ? ' (eerste set)' : ''}: ${g.schermen.join(', ')}`);
    console.log('formaten:', sizes.join(', '));
    console.log('standen:', modi.join(', '));
    return 0;
  }
  if (vlag('run')) {
    const gevraagd = arg('groep', '').split(',').filter(Boolean); // --groep=a,b of --groep=alle
    const groepen = GROEPEN.filter((g) => (gevraagd.length ? gevraagd.includes('alle') || gevraagd.includes(g.id) : g.eerste));
    fs.mkdirSync(uit, { recursive: true });
    for (const g of groepen) for (const modus of modi) {
      // Rustig drukwerk: eigen tijdelijke map, daarna met het achtervoegsel naast de volle beelden gezet
      const doel = modus === 'rustig' ? path.join(uit, '_rustig') : uit;
      fs.mkdirSync(doel, { recursive: true });
      const args = [path.join(ROOT, 'scripts', 'ui_shots.mjs'), '--out=' + doel, '--sizes=' + sizes.join(','), '--scenes=' + path.join(ROOT, g.scenes), '--args=--in-process-gpu', '--timeout=' + arg('timeout', 480), ...(modus === 'rustig' ? ['--rustig'] : [])];
      if (alleen) args.push('--only=' + alleen.join(','));
      console.log('== groep', g.id, '(' + modus + ')');
      const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: ROOT });
      if (r.status !== 0) { console.error('ui_shots eindigde met', r.status); return 2; }
      if (modus === 'rustig') zetRustigNaast(doel, uit);
    }
  }
  if (vlag('ververs')) {
    const c = spawnSync('git', ['rev-parse', '--short=10', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
    const gezet = ververs(uit, refMap, alleen, { manifestBestand: MANIFEST_BESTAND, commit: c.status === 0 ? c.stdout.trim() : '?' });
    console.log(`${gezet.length} referenties bijgewerkt in ${refMap}; hashes in ${path.relative(ROOT, MANIFEST_BESTAND)} (commit dit bestand)`);
    return gezet.length ? 0 : 1;
  }
  if (vlag('vergelijk') || vlag('run')) {
    // standaard perceptueel (SSIM, drempel per groep); --pixel vergelijkt zoals vroeger per pixel (--tolerantie, --drempel)
    const res = vergelijkMappen(uit, refMap, { tolerantie, drempel, diffMap: uit + '-diff', alleen, manifest: laadManifest(), perceptueel: !vlag('pixel') });
    for (const r of res.rijen) console.log(`${r.staat === 'gelijk' ? 'ok      ' : r.staat === 'afwijking' ? 'AFWIJKT ' : r.staat === 'fout' ? 'FOUT    ' : 'nieuw    '} ${r.bestand}${r.ssim !== undefined ? ` (SSIM ${r.ssim}, ${(r.aandeelSlecht * 100).toFixed(1)}% slechte blokken${r.reden ? ': ' + r.reden : ''})` : ''}${r.aandeel !== undefined ? ` (${(r.aandeel * 100).toFixed(2)}% van de pixels${r.gelijkMaat === false ? ', ander formaat' : ''})` : ` (${r.reden || 'geen referentie; maak er een met --ververs'})`}`);
    for (const f of res.ontbreekt) console.log('ONTBREEKT ' + f + ' (referentie zonder nieuw beeld)');
    console.log(`${res.rijen.length} beelden, ${res.afwijkend} afwijkend, ${res.fouten} fout, ${res.nieuw} zonder referentie, ${res.ontbreekt.length} ontbrekend (referenties: ${refMap})`);
    return res.afwijkend || res.fouten || res.ontbreekt.length || (vlag('streng') && res.nieuw) ? 1 : 0;
  }
  console.log('Gebruik: --lijst | --run | --vergelijk | --ververs (zie de kop van dit bestand)');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main());
