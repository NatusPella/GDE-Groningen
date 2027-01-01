// Releasenotities bouwen (#1505): één bron voor release.yml (Actions) en desktop/release.sh (terugval).
// De notities bevatten, in deze volgorde: een korte samenvatting, de installatieregels, de teststand en
// de stand van de releasegate (wat wel en niet getest is), de downloads met sha256 en de VOLLEDIGE
// `## [X.Y.Z]`-sectie uit CHANGELOG.md. GitHub weigert notities boven 125000 tekens (HTTP 422); is de
// sectie daarvoor te lang, dan wordt hij op een regelgrens ingekort met een verwijzing naar de volledige
// log, die dan als bijlage CHANGELOG-X.Y.Z.md op de release staat (`--log-uit`).
// Geen namen of @-vermeldingen: de testers worden alleen in een comment op #116 genoemd.
//
//   node scripts/release/release_notes.mjs --tag=v0.71.0 --dist=<map met bijlagen> --out=notes.md
//        [--bestanden=a,b,c (in plaats van --dist)] [--gate=release/gate-bewijs.json] [--tests=<tekst>|--rapport=<map met run_tests-json>]
//        [--opmerking=<extra regel bij de gate>] [--sums-uit=SHA256SUMS.txt] [--log-uit=<map>] [--changelog=CHANGELOG.md]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { notesFor } from '../release_builds.mjs';
import { leesRapporten } from '../ci/test_summary.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MAX_NOTES = 120000; // GitHub: 125000; marge voor de kop en de verwijzing

/** De sectie van één versie uit de changelog (zonder kopregel); leeg als hij ontbreekt. */
export function changelogSection(text, version) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const from = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (from < 0) return '';
  let to = lines.findIndex((l, i) => i > from && l.startsWith('## ['));
  if (to < 0) to = lines.length;
  return lines.slice(from + 1, to).join('\n').trim();
}

/** Korte samenvatting: een openingsalinea van de sectie, anders de eerste kopjes en punten. */
export function summarize(section, max = 6) {
  const lines = String(section).split('\n');
  const intro = [];
  for (const l of lines) {
    if (/^(#|[-*] |\d+\. )/.test(l.trim())) break;
    if (!l.trim() && intro.length) break;
    if (l.trim()) intro.push(l.trim());
  }
  const bullets = lines.filter((l) => /^[-*] /.test(l)).length;
  const kop = intro.length ? intro.join(' ') : '';
  const top = lines.filter((l) => /^[-*] /.test(l)).slice(0, max).map((l) => {
    const t = l.replace(/^[-*]\s+/, '').replace(/\*\*/g, '');
    return `- ${t.length > 170 ? t.slice(0, 167).replace(/\s+\S*$/, '') + '...' : t}`;
  });
  const uit = [];
  if (kop) uit.push(kop);
  if (!kop && top.length) uit.push(`Deze versie heeft ${bullets} punten in de log; de eerste ${top.length}:`, '', ...top);
  else if (kop) uit.push('', `(${bullets} punten in de log hieronder.)`);
  return uit.join('\n').trim() || 'Zie de log hieronder.';
}

/** Kort de sectie op een regelgrens in zodat hij in `budget` tekens past. -> { tekst, ingekort } */
export function fitSection(section, budget) {
  if (section.length <= budget) return { tekst: section, ingekort: false };
  const slice = section.slice(0, Math.max(0, budget));
  // liefst voor een kopje of een punt van het eerste niveau, anders op de laatste regelgrens
  const cut = Math.max(slice.lastIndexOf('\n- '), slice.lastIndexOf('\n#'));
  const tekst = slice.slice(0, cut > slice.length / 2 ? cut : Math.max(0, slice.lastIndexOf('\n'))).replace(/\s+$/, '');
  return { tekst, ingekort: true };
}

export function sha256File(file) {
  const h = createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

const fmtMB = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`);

/** Gate-stand als regels. Een ontbrekend bewijs wordt eerlijk als ontbrekend gemeld. */
export function gateRegels(gate) {
  if (!gate || typeof gate !== 'object') return ['- Releasegate: **geen bewijs bij deze versie** (niet vastgelegd; GDE_RELEASE_SKIP_GATE of een lokale release).'];
  const out = [];
  const v = gate.verdict || {};
  out.push(`- Releasegate: **${v.status || 'onbekend'}** op commit \`${String(gate.commit || '').slice(0, 10)}\`.`);
  const st = gate.stages || {};
  const namen = Object.keys(st);
  if (namen.length) {
    const gedraaid = namen.filter((n) => st[n] && st[n].status === 'PASS');
    const overgeslagen = namen.filter((n) => st[n] && st[n].status !== 'PASS');
    if (gedraaid.length) out.push(`  - Groen: ${gedraaid.join(', ')}.`);
    for (const n of overgeslagen) out.push(`  - **Niet groen of niet gedraaid:** ${n}: ${st[n].status}${st[n].detail ? ` (${String(st[n].detail).slice(0, 160)})` : ''}.`);
  }
  const r = gate.review;
  if (r) out.push(`- AI-code-review: **${r.status}**${r.blocking != null ? `; blokkerend ${r.blocking}, belangrijk ${r.belangrijk ?? 0}, nits ${r.nits ?? 0}` : ''}.`);
  for (const rd of (v.redenen || []).slice(0, 4)) out.push(`  - ${rd}`);
  return out;
}

/** Teststand uit de run_tests-rapporten (map) of uit een vrije tekst. */
export function testRegels({ rapportMap, tekst } = {}) {
  if (tekst) return [`- Tests: ${tekst}`];
  if (rapportMap && fs.existsSync(rapportMap)) {
    const r = leesRapporten([rapportMap]);
    const alle = r.flatMap((x) => x.resultaten || []);
    if (alle.length) {
      const telt = (s) => alle.filter((x) => x.status === s).length;
      const fouten = telt('FAIL') + telt('TIMEOUT');
      return [`- Tests in Actions (Linux en Windows): **${telt('PASS')}** geslaagd, **${fouten}** mislukt, ${telt('SKIP')} overgeslagen (${r.length} deelrapporten).${fouten ? ' Zie de run voor de details.' : ''}`];
    }
  }
  return ['- Tests: niet vastgelegd in deze notities.'];
}

export const NIET_GETEST = [
  'De builds voor macOS, Linux en Android zijn in Actions gebouwd en op bestandsvorm gecontroleerd, maar **niet op echte hardware gespeeld**.',
  'Alle builds zijn **niet ondertekend** (geen betaalde Apple- of Microsoft-certificaten).',
  'De zware wereldaudits (`drive_audit`, `network_drive_test`, `ring_probe`, `province_test`) en de Electron-verhaaltest lopen op `main` in Actions en blokkeren de release niet; kijk bij de run voor de stand.',
  'Wat een mens niet heeft gespeeld staat niet als gespeeld in deze lijst: de playtest-meldingen staan in issue #116.',
];

export function windowsRegels(version) {
  return `**Windows** (64-bit), kies er één:
- **Installer (aanbevolen):** \`GDE-Groningen-${version}-windows-setup.exe\`. Dubbelklik: hij installeert het spel alleen voor jou
  (geen beheerdersrechten nodig), zet een snelkoppeling op het bureaublad en in Start en start het spel. Verwijderen kan via
  Instellingen > Apps; je saves blijven dan staan.
- **Zip, zonder installatie:** \`GDE-Groningen-${version}-windows.zip\`. Rechtsklik > **Alles uitpakken**, open de map en start
  \`GDE Groningen.exe\`.
- **Portable:** \`GDE-Groningen-${version}-windows-portable.exe\`. Eén bestand, maar dat pakt zich bij elke start opnieuw uit:
  het starten duurt daardoor minuten. Neem liever de installer of de zip.

Zegt Windows "Windows heeft uw pc beveiligd"? Klik op **Meer info** en dan **Toch uitvoeren**.`;
}

// Een server hosten (#1460): alleen als er een serverzip bij de release staat (Windows lokaal, Linux en macOS uit Actions).
export function serverRegels(version, names) {
  const zips = ['windows', 'linux', 'macos'].map((p) => `GDE-Groningen-${version}-server-${p}.zip`).filter((n) => names.includes(n));
  if (!zips.length) return [];
  return ['## Een server hosten', '',
    `Wil je een sessie dag en nacht laten draaien, zonder dat iemand het spel open heeft? Download de zip voor jouw systeem (${zips.map((z) => `\`${z}\``).join(', ')}), pak hem uit en start \`start-server\`. Alleen Node.js 22 of nieuwer is nodig. De server is privé tenzij je zelf kiest voor de openbare lijst, logt geen adressen en heeft geen hostrechten in het spel. Uitleg per systeem: [docs/DEDICATED-SERVER.md](https://github.com/NatusPella/GDE-Groningen/blob/v${version}/docs/DEDICATED-SERVER.md).`, ''];
}

// De serverzips van de Godot-port: het geëxporteerde spel zonder beeld en geluid, dus zonder Node.js.
export function godotServerRegels(version, names) {
  const zips = ['windows', 'linux', 'macos'].map((p) => `GDE-Groningen-${version}-server-${p}.zip`).filter((n) => names.includes(n));
  if (!zips.length) return [];
  return ['## Een server hosten', '',
    `Wil je een sessie dag en nacht laten draaien, zonder dat iemand het spel open heeft? Download de zip voor jouw systeem (${zips.map((z) => `\`${z}\``).join(', ')}), pak hem uit en start \`start-server\`. De server is privé tenzij je zelf kiest voor internet of de openbare lijst, logt geen adressen en heeft geen rechten in het spel. Uitleg: \`LEESMIJ-SERVER.md\` in de zip.`, ''];
}

// The Godot game (godot-release.yml, ADR 0114). The launcher comes first (ADR 0127): on Windows its installer, on macOS
// and Linux its archive; Android takes the APK. The files of the game itself are the loose files below.
export function godotRegels(version, names = []) {
  const data = names.filter((n) => /-data-\d+\.zip$/.test(n)).sort();
  const list = data.length ? data : [`GDE-Groningen-${version}-data-1.zip`, `GDE-Groningen-${version}-data-2.zip`];
  const apk = names.find((n) => /-android(-debug)?\.apk$/.test(n) && !/-Launcher-/.test(n));
  // the launcher has its own number (ADR 0129)
  const launcher = (end) => names.find((n) => /^GDE-Groningen-Launcher-\d+\.\d+\.\d+-/.test(n) && n.endsWith(`-${end}`));
  const [setup, winZip, dmg, macTar, linux, phone] = ['windows-setup.exe', 'windows.zip', 'mac.dmg', 'mac.tar.gz', 'linux.tar.gz', 'android.apk'].map(launcher);
  const mac = dmg || macTar;
  const first = [
    setup && `- **Windows** (64-bit): \`${setup}\`. Dubbelklik: hij installeert de launcher alleen voor jou, zonder
  beheerdersrechten. Zegt Windows "Windows heeft uw pc beveiligd"? Klik op **Meer info** en dan **Toch uitvoeren**.`,
    mac && `- **macOS:** \`${mac}\`; open het en sleep \`GDE Groningen Launcher\` naar Programma's. macOS houdt hem de eerste keer
  tegen: sta hem toe via Systeeminstellingen > Privacy en beveiliging > **Open toch**.`,
    linux && `- **Linux** (64-bit): \`${linux}\`; uitpakken en \`./gde-groningen-launcher\` starten.`,
    phone && `- **Android** (arm64): \`${phone}\`. Installeer hem; de launcher haalt het spel op, werkt het bij en kan het
  weer verwijderen. Android vraagt daarbij eerst of de launcher apps mag installeren.`,
    apk && (phone ? `- **Android zonder launcher:** installeer \`${apk}\` en start het spel.`
      : `- **Android** (arm64): installeer \`${apk}\` en start het spel.`),
  ].filter(Boolean);
  const intro = first.length
    ? `**Download dit.** De launcher haalt na een klik de nieuwste versie op, controleert, installeert en start haar, en
bewaart oudere versies ernaast. Is er een nieuwere launcher, dan werkt hij zichzelf na een klik bij. Zijn versienummer
is een eigen nummer: dat verandert alleen als de launcher zelf anders is. Op Windows en Linux kun je er ook het oude spel (tot 0.75.0)
mee starten; je oude savegames krijgen eerst een back-up.

${first.join('\n')}
${setup ? `
Had je het spel met de oude Windows-installer? Verwijder die gerust via Instellingen > Apps: je saves blijven staan en de
launcher gebruikt dezelfde.
` : ''}
`
    : '';
  return `${intro}### Losse bestanden

Alleen nodig als je het spel zonder launcher wilt.
- **Windows, zonder installatie:** \`GDE-Groningen-${version}-windows.zip\`. Uitpakken en \`GDE Groningen.exe\` starten.
  Waarschuwt Windows: **Meer info** en dan **Toch uitvoeren**.${winZip ? `
- **Launcher voor Windows zonder installatie:** \`${winZip}\`.` : ''}
- **macOS:** \`GDE-Groningen-${version}-mac.${names.includes(`GDE-Groningen-${version}-mac.dmg`) ? 'dmg' : 'tar.gz'}\`; open het en sleep \`GDE Groningen.app\` naar Programma's.
  Houdt macOS hem tegen: Systeeminstellingen > Privacy en beveiliging > **Open toch**.
- **Linux** (64-bit): \`GDE-Groningen-${version}-x86_64.AppImage\` (uitvoerbaar maken met \`chmod +x\`) of
  \`GDE-Groningen-${version}-linux.tar.gz\` (uitpakken en \`./gde-groningen\` starten).${apk ? '' : `
- Er is bij deze versie geen Android-bestand.`}

**De spelgegevens** haalt de launcher zelf op; een los spel doet dat bij de eerste start: kies **Alles downloaden en
installeren** (een paar GB; houd 6 GB vrij, op een telefoon liefst wifi). Een afgebroken download gaat later verder. Na een
update haalt het alleen opnieuw op wat veranderd is. Lukt dat niet, dan kan het met de hand: download ${list.map((n) => `\`${n}\``).join(', ')}${apk ? ` (Android
ook \`GDE-Groningen-${version}-android-audio.zip\`)` : ''} en kies ze in het spel met **Zelf zips kiezen**.

Samen spelen kan alleen met dezelfde versie, niet met 0.74 of ouder en niet met de webversie.`;
}

// The saves of the JavaScript game do not come along by themselves.
export const GODOT_SAVES = `**Speelde je al 0.74 of ouder?** Dit is een nieuw gebouwd spel; je saves komen **niet vanzelf** mee. Start de oude
versie, kies bij Opgeslagen spellen per spel voor **Spel exporteren** en lees dat bestand in het nieuwe spel in. Niet alles wordt
overgenomen. Verwijder de oude versie pas daarna.

**Android: exporteer eerst, installeer dan pas.** De nieuwe app is anders ondertekend dan 0.74 en leest de oude voortgang niet. Open in de
oude app Opgeslagen spellen, kies bij elk spel voor de knop met de puntjes en dan **Spel exporteren**, en bewaar het bestand
buiten de app (bijvoorbeeld in Downloads). Weigert Android de nieuwe APK te installeren, verwijder de oude app dan alleen
als je die bestanden hebt: verwijderen wist de voortgang. Na het installeren lees je ze in bij Opgeslagen spellen.`;

// an automatic release from main (ADR 0124): no local proof, so the notes say what GitHub did and did not check
export const AUTO_REGELS = [
  '- Automatische release van main: statische controles, de tests, de tests van de port op de gebakken wereld, de rookproef van de pakketten en een opname van het titelscherm (Linux, zonder grafische kaart) waren groen.',
  '- **Niet gedaan:** snelheidsmeting (haperingen), beeldreview en AI-code-review.',
];
export const AUTO_NIET_GETEST = [
  'Niemand heeft deze versie gespeeld voor hij uitkwam.',
  'De snelheid is niet gemeten.',
  'macOS en Android zijn **niet op een apparaat gestart**, en de launcher voor macOS en Linux ook niet.',
  'Alle pakketten zijn **niet ondertekend** met een betaald certificaat.',
];

export const GODOT_NIET_GETEST = [
  'De pakketten zijn in Actions gemaakt; alleen het Linux-pakket (zonder venster gestart) en de Windows-installer van de launcher (stil installeren, eroverheen installeren en verwijderen) zijn daar geprobeerd. macOS en Android zijn **niet op een apparaat gestart**, en de launcher voor macOS en Linux ook niet.',
  'De snelheid is gemeten op de pc van de ontwikkelaar, niet op een gemiddelde pc.',
  'Alle pakketten zijn **niet ondertekend** met een betaald certificaat.',
];

/**
 * Bouwt de notities. `assets`: [{ naam, bytes, sha256 }]. Geeft { notes, ingekort, log } terug; `log` is de volledige sectie.
 */
export function buildNotes({ tag, version, section, assets = [], gate = null, tests = {}, proef = false, repo = '', opmerking = '', godot = false, auto = false }) {
  const names = assets.map((a) => a.naam);
  const installs = notesFor(version, names);
  const kop = `## GDE Groningen – Zomer vol misdaad ${version}${proef ? ' (PROEF, geen echte release)' : ''}`;
  const samenvatting = summarize(section);
  const hash = assets.length
    ? ['| bestand | grootte | sha256 |', '|---|---:|---|', ...assets.map((a) => `| \`${a.naam}\` | ${fmtMB(a.bytes)} | \`${a.sha256}\` |`)]
    : ['Er zijn bij deze versie geen bijlagen om te tonen.'];
  const voor = [
    kop, '', samenvatting, '',
    '## Installeren', '',
    '> **Let op: deze bestanden zijn niet ondertekend.** GDE Groningen is een gratis hobbyproject zonder betaalde Apple- of Microsoft-certificaten. Daarom waarschuwen Windows en macOS de eerste keer; de stappen hieronder laten zien hoe je hem toch opent.', '',
    ...(godot ? [godotRegels(version, names), '', ...godotServerRegels(version, names)] : [windowsRegels(version), '', ...installs.flatMap((s) => [s, '']), ...serverRegels(version, names)]),
    godot ? GODOT_SAVES : 'Speelde je al een eerdere versie? Je saves en instellingen blijven gewoon staan.', '',
    '## Wat is getest en wat niet', '',
    ...(auto ? AUTO_REGELS : gateRegels(gate)), ...(opmerking ? [`- **${opmerking}**`] : []), ...testRegels(tests), '',
    '**Niet getest of niet bewezen:**', ...(auto ? AUTO_NIET_GETEST : godot ? GODOT_NIET_GETEST : NIET_GETEST).map((x) => `- ${x}`), '',
    '## Downloads en controlesommen', '',
    ...hash, '',
    `Controleer met \`sha256sum -c SHA256SUMS.txt\` (macOS: \`shasum -a 256 -c SHA256SUMS.txt\`). Herkomst controleren (alleen voor bestanden die in GitHub Actions zijn gebouwd; een lokaal gebouwd bestand heeft geen herkomstbewijs): \`gh attestation verify <bestand> -R ${repo || 'NatusPella/GDE-Groningen'}\`.`, '',
  ];
  const logKop = '## Wijzigingen in deze versie (volledige log)';
  const rest = voor.join('\n').length + logKop.length + 400;
  const fit = fitSection(section, MAX_NOTES - rest);
  const log = [logKop, ''];
  if (fit.ingekort) {
    const link = repo ? ` en [in de repo](https://github.com/${repo}/blob/${tag}/CHANGELOG.md)` : '';
    log.push(`> Deze log is hier ingekort omdat GitHub notities boven 125.000 tekens weigert. De **volledige log** staat als bijlage \`CHANGELOG-${version}.md\` bij deze release${link}.`, '');
  }
  log.push(fit.tekst, '');
  // the marker tells a run on the tag of this release that it is published already
  const merk = auto ? ['<!-- gde-auto-release -->', ''] : [];
  return { notes: [...voor, ...log, ...merk].join('\n'), ingekort: fit.ingekort, log: section };
}

function arg(argv, k, d = '') {
  const a = argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
}

export function main(argv = process.argv.slice(2)) {
  const tag = arg(argv, 'tag');
  const godot = argv.includes('--godot');
  if (!(godot ? /^(godot-)?v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/ : /^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/).test(tag)) { console.error('--tag=vX.Y.Z[-proef.N] is verplicht'); return 2; }
  const version = tag.replace(/^(godot-)?v/, '').replace(/-.*$/, '');
  const proef = /-/.test(tag.replace(/^godot-/, ''));
  const changelog = path.resolve(arg(argv, 'changelog', path.join(ROOT, 'CHANGELOG.md')));
  const section = changelogSection(fs.readFileSync(changelog, 'utf8'), version);
  if (!section) { console.error(`CHANGELOG.md heeft geen (gevulde) sectie "## [${version}]"`); return 1; }
  const dist = arg(argv, 'dist');
  const assets = [];
  const lijst = arg(argv, 'bestanden').split(',').filter(Boolean);
  if (!lijst.length && dist && fs.existsSync(dist)) {
    for (const naam of fs.readdirSync(dist).sort()) {
      if (fs.statSync(path.join(dist, naam)).isFile() && !/^(SHA256SUMS.*|CHANGELOG-.*|releasenotities.*)$/.test(naam)) lijst.push(path.join(dist, naam));
    }
  }
  for (const p of lijst) assets.push({ naam: path.basename(p), bytes: fs.statSync(p).size, sha256: sha256File(p) });
  let gate = null;
  const gatePad = arg(argv, 'gate');
  if (gatePad && fs.existsSync(gatePad)) { try { gate = JSON.parse(fs.readFileSync(gatePad, 'utf8')); } catch { /* onleesbaar: telt als geen bewijs */ } }
  const r = buildNotes({ godot, auto: argv.includes('--auto'), tag, version, section, assets, gate, proef, repo: arg(argv, 'repo'), opmerking: arg(argv, 'opmerking'), tests: { tekst: arg(argv, 'tests'), rapportMap: arg(argv, 'rapport') } });
  const out = arg(argv, 'out');
  if (!out) { process.stdout.write(r.notes); } else fs.writeFileSync(out, r.notes);
  const sums = arg(argv, 'sums-uit');
  if (sums) fs.writeFileSync(sums, assets.map((a) => `${a.sha256}  ${a.naam}`).join('\n') + '\n');
  const logUit = arg(argv, 'log-uit');
  if (logUit) { fs.mkdirSync(logUit, { recursive: true }); fs.writeFileSync(path.join(logUit, `CHANGELOG-${version}.md`), `# Wijzigingen in GDE Groningen ${version}\n\n${section}\n`); }
  console.error(`notities: ${r.notes.length} tekens, ${assets.length} bijlagen${r.ingekort ? ', log ingekort (volledige log als bijlage)' : ', volledige log erin'}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
