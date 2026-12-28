// Na een release (desktop/release.sh, met --world) de bouwwerk in GitHub Actions starten:
// Windows (installer, zip en portable), macOS-dmg, Linux (AppImage + tar.gz) en Android-debug-APK, wachten tot ze klaar zijn en de
// releasenotities bijwerken met wat er is bijgekomen en hoe je het installeert.
//
//   node scripts/release_builds.mjs                 tag = v<versie in desktop/package.json>; start windows, mac, linux en android,
//                                                   behalve wat als bijlage al op de release staat (lokale Windows-installer, eerdere dmg)
//   node scripts/release_builds.mjs v0.38.1         een bestaande release
//   node scripts/release_builds.mjs --only linux,android   alleen deze (windows|mac|linux|android), ook als de bijlage er al staat
//   node scripts/release_builds.mjs --arm64         ook de ARM64-varianten van Windows en Linux (standaard uit, niet getest
//                                                   op echte ARM-hardware)
//   node scripts/release_builds.mjs --notes-only    geen builds, alleen de notities bijwerken
//   node scripts/release_builds.mjs --droog         alleen tonen: welke workflows er zouden starten, met welke tag,
//                                                   welke bijlagen al op de release staan en hoe de notities worden;
//                                                   er wordt niets gestart, niets geüpload en niets aan de release gewijzigd
//   node scripts/release_builds.mjs --ref <branch>  workflows van een andere branch dan main (alleen als
//                                                   het bestand ook op de standaardbranch staat)
//
// De workflows (.github/workflows/{mac,linux,android}-release.yml) hebben alleen workflow_dispatch en
// halen de wereld uit het release-asset gde-world.tgz. Een run die door een capaciteitsprobleem van de
// runner wordt geannuleerd (kost niets) wordt één keer opnieuw gestart; een mislukte run niet.
// Publiceren mag alleen de eigenaar (#558): de release-taken hebben een owner-guard en hangen aan het
// environment `release`; een run van iemand anders wordt overgeslagen en een run die op de eigenaar
// wacht meldt dat hier.
// Het script gebruikt alleen gh en GITHUB_TOKEN-rechten van de ingelogde gebruiker; geen geheimen.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BUILDS = {
  // Windows (ADR 0061): installer, zip en portable in één run; de installer telt als 'staat er al'
  windows: { workflow: 'windows-release.yml', label: 'Windows (installer, zip, portable)', runner: 'Windows', factor: 2, arm: true, asset: (v) => `GDE-Groningen-${v}-windows-setup.exe` },
  mac: { workflow: 'mac-release.yml', label: 'macOS-dmg', runner: 'macOS', factor: 10, asset: (v) => `GDE-Groningen-${v}-mac.dmg` },
  linux: { workflow: 'linux-release.yml', label: 'Linux', runner: 'Linux', factor: 1, arm: true, asset: (v) => `GDE-Groningen-${v}-x86_64.AppImage` },
  android: { workflow: 'android-release.yml', label: 'Android-APK', runner: 'Linux', factor: 1, asset: (v) => `GDE-Groningen-${v}-android.apk` }, // getekende release (#1610); zonder sleutel-secrets valt de workflow terug op -android-debug.apk
};

export const BLOCK_START = '<!-- builds-na-release:begin -->';
export const BLOCK_END = '<!-- builds-na-release:end -->';

// De installatieregels per bijlage. Alleen wat er echt als asset op de release staat komt erin.
export function notesFor(version, assetNames) {
  const has = (n) => assetNames.includes(n);
  const out = [];
  const dmg = `GDE-Groningen-${version}-mac.dmg`;
  const appimage = `GDE-Groningen-${version}-x86_64.AppImage`;
  const targz = `GDE-Groningen-${version}-linux.tar.gz`;
  const apk = `GDE-Groningen-${version}-android.apk`;
  const apkDebug = `GDE-Groningen-${version}-android-debug.apk`;
  const winArm = `GDE-Groningen-${version}-windows-arm64-portable.exe`;
  const linArm = `GDE-Groningen-${version}-aarch64.AppImage`;
  const linArmTar = `GDE-Groningen-${version}-linux-arm64.tar.gz`;
  if (has(dmg)) {
    out.push(`**macOS** (Apple Silicon en Intel): open \`${dmg}\` en sleep GDE Groningen naar Programma's.
De eerste keer: open de app, klik **Gereed** bij de melding, ga naar **Systeeminstellingen > Privacy en beveiliging**
en klik onderaan op **Open toch**. Daarna start hij gewoon. Niet ondertekend.`);
  }
  if (has(appimage) && has(targz)) {
    out.push(`**Linux en Steam Deck** (x64, niet ondertekend): download \`${appimage}\`,
maak hem uitvoerbaar (rechtsklik > Eigenschappen > Uitvoerbaar, of \`chmod +x\`) en start hem. Op de Steam Deck:
download hem in de bureaubladmodus en zet hem met **Aan Steam toevoegen** in de Gamemodus. Liever geen AppImage?
Pak \`${targz}\` uit en start \`gde-groningen\`.`);
  }
  const serverZips = ['linux', 'macos'].map((p) => `GDE-Groningen-${version}-server-${p}.zip`).filter(has);
  if (serverZips.length) {
    out.push(`**Een server hosten (Linux, macOS):** ${serverZips.map((z) => `\`${z}\``).join(' en ')}: pak uit en start \`start-server.sh\`. Alleen Node.js 22 of nieuwer is nodig; zie docs/DEDICATED-SERVER.md.`);
  }
  if (has(apk)) {
    out.push(`**Android:** \`${apk}\` installeer je zelf (sideloaden): zet het bestand op je toestel,
sta **installeren uit onbekende bronnen** toe voor de app waarmee je het opent (Chrome, Bestanden) en tik op het bestand.
Alles zit in de app, dus hij werkt offline; samen spelen (coöp) werkt niet op Android. Getekend met de vaste
eigen sleutel, dus een volgende versie installeert over deze heen en je spel blijft staan. Had je nog de oude
debug-versie? Verwijder die eerst en exporteer je spel vooraf in het spel, want verwijderen wist je spel.
**Nog niet op een echt toestel getest.**`);
  } else if (has(apkDebug)) {
    out.push(`**Android (alleen testen):** \`${apkDebug}\` is een debug-versie die je zelf installeert (sideloaden): zet het bestand op je toestel,
sta **installeren uit onbekende bronnen** toe voor de app waarmee je het opent (Chrome, Bestanden) en tik op het bestand.
Alles zit in de app, dus hij werkt offline; samen spelen (coöp) werkt niet op Android. Draait liggend op een emulator
(Android 15) en met aanraking te spelen, maar **nog niet op een echt toestel getest**. Niet ondertekend met een eigen sleutel.`);
  }
  if (has(winArm)) {
    out.push(`**Windows op ARM** (bijvoorbeeld een laptop met Snapdragon): \`${winArm}\`. Op een gewone pc of laptop (Intel of AMD) neem je de x64-exe hierboven.
Niet ondertekend en **niet op echte ARM-hardware getest**.`);
  }
  if (has(linArm) && has(linArmTar)) {
    out.push(`**Linux op ARM64** (bijvoorbeeld een Raspberry Pi 5 of een ARM-laptop): \`${linArm}\` of \`${linArmTar}\`, starten zoals bij Linux hierboven. De Steam Deck is x64 en neemt de gewone Linux-versie.
Niet ondertekend en **niet op echte ARM-hardware getest**.`);
  }
  return out;
}

const NO_DMG_LINE = /\*\*macOS:\*\* voor deze versie is er nog geen dmg; die volgt later\.\n*/;

// Zet het beheerde blok onderaan de notities (vervangt een eerder blok) en haalt de regel "nog geen dmg" weg.
export function applyBlock(body, sections, hasDmg) {
  let b = String(body || '').replace(/\r\n/g, '\n');
  const re = new RegExp(`\\n*${BLOCK_START}[\\s\\S]*?${BLOCK_END}\\n*`);
  b = b.replace(re, '\n');
  if (hasDmg) b = b.replace(NO_DMG_LINE, '');
  b = b.replace(/\s+$/, '');
  // wat release.sh zelf al in de notities zette (lokale --linux of Mac-build) niet nog eens noemen
  const fresh = sections.filter((s) => !b.includes(s.match(/^\*\*[^*]+\*\*/)[0]));
  if (!fresh.length) return b + '\n';
  return `${b}\n\n${BLOCK_START}\n${fresh.join('\n\n')}\n${BLOCK_END}\n`;
}

// Gebruikte Actions-minuten (alleen informatief, de repo is publiek): per job naar boven afgerond, vermenigvuldigd met de runnerfactor.
export function billable(jobs, factor) {
  const raw = jobs.reduce((a, j) => a + (j.startedAt && j.completedAt ? Math.max(0, (Date.parse(j.completedAt) - Date.parse(j.startedAt)) / 1000) : 0), 0);
  const minutes = jobs.reduce((a, j) => a + (j.startedAt && j.completedAt ? Math.ceil(Math.max(0, Date.parse(j.completedAt) - Date.parse(j.startedAt)) / 60000) : 0), 0);
  return { seconds: Math.round(raw), minutes, free: minutes * factor };
}

function findGh() {
  const cands = ['gh', 'C:/Program Files/GitHub CLI/gh.exe', 'C:/Program Files (x86)/GitHub CLI/gh.exe'];
  for (const c of cands) {
    try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return c; } catch { /* volgende */ }
  }
  throw new Error('gh (GitHub CLI) niet gevonden: installeer hem of zet hem op PATH');
}

// Welke bestanden een build op de release hoort te zetten. --droog laat hiermee zien wat er nog ontbreekt.
export function expectedAssets(key, version, arm64 = false) {
  const out = [BUILDS[key].asset(version)];
  if (key === 'linux') out.push(`GDE-Groningen-${version}-x86_64.AppImage.zsync`, `GDE-Groningen-${version}-linux.tar.gz`);
  if (key === 'windows') out.push(`GDE-Groningen-${version}-windows.zip`, `GDE-Groningen-${version}-windows-portable.exe`);
  if (arm64 && key === 'windows') out.push(`GDE-Groningen-${version}-windows-arm64-portable.exe`);
  if (arm64 && key === 'linux') out.push(`GDE-Groningen-${version}-aarch64.AppImage`, `GDE-Groningen-${version}-linux-arm64.tar.gz`);
  return out;
}

// De beslissing "wat starten we" staat los van het starten zelf, zodat één plek bepaalt of er iets
// gebeurt. Reden: op 28-10 startte --droog alsnog drie workflows, doordat alleen het bijwerken van de
// notities achter de vlag zat en het startblok erbuiten viel. Hier levert --droog (en --notes-only)
// altijd een lege startlijst op; de test bewijst dat er dan geen gh-aanroep voor een run langskomt.
export function planRuns({ only, explicit, names, version, dry = false, notesOnly = false }) {
  const wanted = explicit ? only.slice() : only.filter((k) => !names.includes(BUILDS[k].asset(version)));
  const skipped = explicit ? [] : only.filter((k) => !wanted.includes(k));
  const start = dry || notesOnly ? [] : wanted;
  return { wanted, skipped, start };
}

// exec is er voor de test: die geeft een nep-gh mee, zodat er niets wordt gezocht, gestart of verstuurd.
export async function main({ argv = process.argv.slice(2), exec = null, log = console.log, logErr = console.error } = {}) {
  const flag = (n) => argv.includes(n);
  const val = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  const valueArgs = new Set([val('--only'), val('--ref')].filter(Boolean));
  // #576: een tag die niet aan vX.Y.Z voldoet (zoals de tag "0.55.0" zonder v) werd
  // stil door de versie uit package.json vervangen. Nu is dat een fout.
  const tagArg = argv.find((a) => !a.startsWith('--') && !valueArgs.has(a));
  if (tagArg && !/^v\d+\.\d+\.\d+$/.test(tagArg)) throw new Error(`ongeldige tag "${tagArg}": gebruik vX.Y.Z (de release van 0.55.0 staat zonder v en hoort niet zo te blijven)`);
  if (tagArg && !/^v0\.([0-9]|[1-6][0-9]|7[0-4])\./.test(tagArg)) throw new Error(`${tagArg}: vanaf 0.75.0 maakt godot-release.yml alle builds (ADR 0114)`);
  const tag = tagArg
    || 'v' + JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8')).version;
  const version = tag.slice(1);
  const explicit = val('--only');
  const only = (explicit || Object.keys(BUILDS).join(',')).split(',').map((s) => s.trim()).filter(Boolean);
  for (const o of only) if (!BUILDS[o]) throw new Error(`onbekende build "${o}": kies uit ${Object.keys(BUILDS).join(', ')}`);
  const arm64 = flag('--arm64');
  const ref = val('--ref');
  const dry = flag('--droog');
  const notesOnly = flag('--notes-only');
  const gh = exec ? null : findGh();
  const run = (args, opts = {}) => {
    const out = exec
      ? exec(args, opts)
      : execFileSync(gh, args, { encoding: 'utf8', cwd: ROOT, env: { ...process.env, MSYS_NO_PATHCONV: '1' }, ...opts });
    return String(out == null ? '' : out).trim();
  };
  const json = (args) => JSON.parse(run(args));

  const release = json(['release', 'view', tag, '--json', 'assets,body,isPrerelease']);
  const names = release.assets.map((a) => a.name);
  log(`Release ${tag}: ${names.join(', ') || '(geen assets)'}`);
  const hasWorld = names.includes('gde-world.tgz');
  // Bij --droog niet afbreken op een ontbrekende wereld: dan juist tonen wat er ontbreekt. De gewone
  // route stopt hier wel, want zonder gde-world.tgz kunnen de workflows niets bouwen.
  if (!hasWorld && dry) log(`Let op: geen gde-world.tgz; de gewone route stopt hier (eerst release met --world).`);
  else if (!hasWorld && !notesOnly) {
    throw new Error(`${tag} heeft geen gde-world.tgz: release met --world maken, of: tar czf gde-world.tgz -C desktop/build/game world && gh release upload ${tag} gde-world.tgz`);
  }

  const plan = planRuns({ only, explicit, names, version, dry, notesOnly });
  if (plan.skipped.length) log(`Al als bijlage aanwezig, niet opnieuw gebouwd (--only ${plan.skipped.join(',')} om toch te bouwen): ${plan.skipped.map((k) => BUILDS[k].label).join(', ')}`);
  if (dry) {
    log(`\n--- droog: tag ${tag}; er wordt niets gestart, niets geüpload en niets aan de release gewijzigd ---`);
    if (notesOnly) log('--notes-only: geen builds.');
    else if (!plan.wanted.length) log('Geen workflows nodig: alle bijlagen staan er al.');
    else for (const key of plan.wanted) {
      const b = BUILDS[key];
      const arm = b.arm && arm64 ? ' arm64=true' : '';
      const op = ref ? ` op ${ref}` : '';
      log(`  zou starten: ${b.workflow} (${b.label}) met tag=${tag}${arm}${op}`);
      const missing = expectedAssets(key, version, b.arm && arm64).filter((n) => !names.includes(n));
      log(`    ontbrekende bijlagen: ${missing.join(', ') || '(geen)'}`);
    }
  }
  const results = {};
  if (plan.start.length) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const dispatch = async (key) => {
      const b = BUILDS[key];
      const since = new Date(Date.now() - 5000).toISOString();
      const args = ['workflow', 'run', b.workflow, '-f', `tag=${tag}`];
      if (b.arm && arm64) args.push('-f', 'arm64=true');
      if (ref) args.push('--ref', ref);
      run(args);
      for (let i = 0; i < 30; i++) { // de run verschijnt binnen enkele seconden
        await sleep(4000);
        const runs = json(['run', 'list', '--workflow', b.workflow, '--event', 'workflow_dispatch', '--limit', '10', '--json', 'databaseId,createdAt,status']);
        const mine = runs.filter((r) => r.createdAt >= since).sort((a, c) => (a.createdAt < c.createdAt ? 1 : -1))[0];
        if (mine) return mine.databaseId;
      }
      throw new Error(`${b.workflow}: geen run gevonden na het starten`);
    };
    const wait = async (id) => {
      let wachtGemeld = false;
      for (;;) {
        const r = json(['run', 'view', String(id), '--json', 'status,conclusion,jobs']);
        // #558: het environment `release` kan een verplichte beoordelaar hebben; zeg waar de run op wacht.
        if (r.status === 'waiting' && !wachtGemeld) { wachtGemeld = true; log(`${id}: wacht op goedkeuring van de eigenaar (environment release, #558)`); }
        if (r.status === 'completed') return r;
        await new Promise((res) => setTimeout(res, 20000));
      }
    };
    await Promise.all(plan.start.map(async (key) => {
      const b = BUILDS[key];
      let attempt = 0;
      for (;;) {
        attempt++;
        const id = await dispatch(key);
        log(`${b.label}: run ${id} gestart (poging ${attempt}) - https://github.com/${run(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'])}/actions/runs/${id}`);
        const r = await wait(id);
        const used = billable(r.jobs, b.factor);
        if (r.conclusion === 'skipped') logErr(`${b.label}: overgeslagen - alleen de eigenaar mag publiceren (owner-guard en environment release, #558)`);
        results[key] = { id, conclusion: r.conclusion, attempt, ...used };
        log(`${b.label}: ${r.conclusion} - ${Math.round(used.seconds / 60 * 10) / 10} min, ${used.minutes} ${b.runner}-min = ${used.free} factor-minuten (informatief: standaard runners zijn gratis op een publieke repo)`);
        if (r.conclusion === 'cancelled' && attempt < 2) { log(`${b.label}: geannuleerd (runner?), nog één keer`); continue; }
        break;
      }
    }));
  }

  const after = json(['release', 'view', tag, '--json', 'assets,body']);
  const assetNames = after.assets.map((a) => a.name);
  const sections = notesFor(version, assetNames);
  const body = applyBlock(after.body, sections, assetNames.includes(`GDE-Groningen-${version}-mac.dmg`));
  if (dry) {
    log('\n--- notities (droog, niet opgeslagen) ---\n' + body);
  } else if (body.replace(/\s+$/, '') !== String(after.body || '').replace(/\r\n/g, '\n').replace(/\s+$/, '')) {
    const tmp = path.join(fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'gde-notes-')), 'notes.md');
    fs.writeFileSync(tmp, body);
    run(['release', 'edit', tag, '--notes-file', tmp]);
    fs.rmSync(tmp, { force: true });
    log('Releasenotities bijgewerkt.');
  } else log('Releasenotities waren al bijgewerkt.');

  // update/latest.json (ADR 0058): de nieuwe bijlagen (macOS, Linux, Android) komen erbij in de links die het spel toont
  if (!dry) { try { execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'update_manifest.mjs'), tag, '--push'], { cwd: ROOT, stdio: 'inherit' }); } catch (e) { logErr('update/latest.json bijwerken mislukt: ' + e.message); } }
  const total = Object.values(results).reduce((a, r) => a + r.free, 0);
  if (Object.keys(results).length) log(`Samen ${total} factor-minuten (informatief; geen maandlimiet op een publieke repo, wel max 20 gelijktijdige jobs, 5 macOS).`);
  const failed = Object.entries(results).filter(([, r]) => r.conclusion !== 'success');
  if (failed.length) {
    logErr('Mislukt: ' + failed.map(([k, r]) => `${BUILDS[k].label} (${r.conclusion}, run ${r.id})`).join(', '));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
