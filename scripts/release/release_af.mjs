// Release-af-controle (#1614, audit2-platforms 3): een release is pas af als elk platform een bestand heeft, de controlesommen kloppen met de
// bijlagen en de notities de Windows-uitleg hebben. De 0.70.0-release stond maanden half (geen uitleg, geen sommen) zonder dat iemand het zag.
// Pure kern (controleerRelease) plus een CLI die de bijlagen van een tag leest via `gh release view` (alleen lezen, geen netwerk in tests).
//   node scripts/release/release_af.mjs --tag=v0.71.0 [--gh=<pad naar gh>]
import { execFileSync } from 'node:child_process';

// Welke bijlagen elke release moet hebben (namen volgen desktop/package.json artifactName); Linux mag ontbreken tot de eigenaar hem aanzet.
export const VERPLICHT = (v) => ({
  'Windows-installer of zip': [`GDE-Groningen-${v}-windows.exe`, `GDE-Groningen-${v}-windows.zip`],
  'Windows portable': [`GDE-Groningen-${v}-windows-portable.exe`],
  'controlesommen': ['SHA256SUMS.txt'],
});
export const OPTIONEEL = (v) => ({
  mac: [`GDE-Groningen-${v}-mac.dmg`],
  linux: [`GDE-Groningen-${v}-x86_64.AppImage`],
  android: [`GDE-Groningen-${v}-android-debug.apk`],
});

// bijlagen: [{ name }]; notities: tekst; sommen: tekst van SHA256SUMS.txt of null. Geeft { ok, fouten, waarschuwingen }.
export function controleerRelease({ versie, bijlagen = [], notities = '', sommen = null, concept = false } = {}) {
  const fouten = [], waarschuwingen = [];
  if (!/^\d+\.\d+\.\d+$/.test(String(versie || ''))) return { ok: false, fouten: ['versie onleesbaar'], waarschuwingen };
  const namen = new Set(bijlagen.map((b) => b && b.name).filter(Boolean));
  if (concept) fouten.push('de release staat nog als concept');
  for (const [wat, opties] of Object.entries(VERPLICHT(versie))) {
    if (!opties.some((o) => namen.has(o))) fouten.push(`bijlage ontbreekt: ${wat} (${opties.join(' of ')})`);
  }
  for (const [wat, opties] of Object.entries(OPTIONEEL(versie))) {
    if (!opties.some((o) => namen.has(o))) waarschuwingen.push(`bijlage nog niet aanwezig: ${wat}`);
  }
  if (!/windows/i.test(notities) || !/(smartscreen|onbekende uitgever|meer info)/i.test(notities)) fouten.push('de notities missen de Windows-uitleg (SmartScreen)');
  if (sommen != null) {
    const regels = String(sommen).split(/\r?\n/).filter(Boolean);
    const ingelist = new Set();
    for (const r of regels) {
      const m = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(r.trim());
      if (!m) { fouten.push(`onleesbare regel in SHA256SUMS: ${r.slice(0, 40)}`); continue; }
      ingelist.add(m[2]);
      if (!namen.has(m[2])) fouten.push(`SHA256SUMS noemt ${m[2]} maar die staat niet bij de release`);
    }
    for (const n of namen) if (n !== 'SHA256SUMS.txt' && /\.(exe|zip|dmg|AppImage|apk|tar\.gz)$/.test(n) && !ingelist.has(n)) fouten.push(`${n} staat niet in SHA256SUMS`);
  }
  return { ok: fouten.length === 0, fouten, waarschuwingen };
}

function cli(argv) {
  const arg = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
  const tag = arg('tag');
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) { console.error('gebruik: --tag=vX.Y.Z'); return 2; }
  const gh = arg('gh') || 'gh';
  const run = (...a) => execFileSync(gh, a, { encoding: 'utf8', timeout: 60000, maxBuffer: 8 * 1024 * 1024 });
  const info = JSON.parse(run('release', 'view', tag, '--repo', 'NatusPella/GDE-Groningen', '--json', 'assets,body,isDraft'));
  let sommen = null;
  try { sommen = run('release', 'download', tag, '--repo', 'NatusPella/GDE-Groningen', '--pattern', 'SHA256SUMS.txt', '--output', '-'); } catch (e) { sommen = null; }
  const r = controleerRelease({ versie: tag.slice(1), bijlagen: info.assets, notities: info.body, sommen, concept: info.isDraft });
  for (const f of r.fouten) console.log(`FOUT ${f}`);
  for (const w of r.waarschuwingen) console.log(`let op: ${w}`);
  console.log(r.ok ? `release ${tag} is af` : `release ${tag} is NIET af (${r.fouten.length} fouten)`);
  return r.ok ? 0 : 1;
}

if (process.argv[1] && /release_af.mjs$/.test(process.argv[1].split(String.fromCharCode(92)).join("/"))) process.exitCode = cli(process.argv.slice(2));