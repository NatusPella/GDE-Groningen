// Berichtentabel van Samen spelen (#1653): per soort bericht (`k`) wie het verwerkt, wie het stuurt en wie het bewaakt.
// De tabel (scripts/coop/berichten_tabel.json) komt uit de code: `node scripts/coop/berichten_tabel.mjs --schrijf` ververst hem,
// scripts/coop/berichten_tabel_test.mjs keurt dat hij klopt en dat elk verstuurd bericht een ontvanger heeft.
// bewaking: 'host' = de handler in EVENT_HANDLERS (coopnet.js) weigert alles behalve de speler die de wereld draait (technische routering, geen recht: ADR 0069),
//           'gast' = het blok weigert de speler die de wereld draait, 'beide' = allebei, 'handler' = de aangeroepen functie bewaakt zelf.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TABEL_PAD = path.join(root, 'scripts', 'coop', 'berichten_tabel.json');
// Soorten die niet in handleEvent zitten maar in de sessielaag (net/session.js) of alleen nog ontvangen worden.
export const BUITEN_HANDLEEVENT = { resync: 'net/session.js', vlzet: 'multiplayerprelobby.js (de wachtkamer vóór het laden: eigen wereldloze hub, #1709)', vlstart: 'multiplayerprelobby.js (de wachtkamer vóór het laden: eigen wereldloze hub, #1709)', vlstaat: 'multiplayerprelobby.js (de wachtkamer vóór het laden: eigen wereldloze hub, #1709)', vlstop: 'multiplayerprelobby.js (de wachtkamer vóór het laden: eigen wereldloze hub, #1709)', laadvoortgang: 'multiplayerprelobby.js (de wachtkamer vóór het laden: eigen wereldloze hub, #1709)' };
export const ALLEEN_ONTVANGST = { gebruik: 'oud bericht (docs/COOP-GAST.md): nieuwe spelers sturen trek' };

function lijst(dir, uit = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) lijst(p, uit); else if (e.name.endsWith('.js')) uit.push(p);
  }
  return uit;
}

export function bouw() {
  const src = fs.readFileSync(path.join(root, 'game', 'js', 'coopnet.js'), 'utf8');
  // #1653: sinds de dispatchtabel staat elke soort als handler in EVENT_HANDLERS (coopnet.js), niet meer als case in een switch
  const s = src.indexOf('const EVENT_HANDLERS = ');
  const e = src.indexOf('\n}));', s);
  if (s < 0 || e < 0) throw new Error('EVENT_HANDLERS niet gevonden in coopnet.js');
  const delen = src.slice(s, e).split(/^  '(?=[^']+': \(world, body, van, n\) =>)/m).slice(1);
  const soorten = {};
  for (const d of delen) {
    const k = d.slice(0, d.indexOf("'"));
    const h = /role [!=]== 'host'/.test(d), c = /role [!=]== 'client'/.test(d);
    soorten[k] = { bewaking: h && c ? 'beide' : h ? 'host' : c ? 'gast' : 'handler', stuurt: [] };
  }
  const gameDir = path.join(root, 'game', 'js');
  const zonder = [];
  for (const f of lijst(gameDir)) {
    const t = fs.readFileSync(f, 'utf8');
    const verstuurt = /sendEvent|\.announce\(|sendTo\(|stuurNaar/.test(t); // zonder die woorden bouwt het bestand hooguit het bericht (een bouwfunctie als bezigEvent)
    const rel = path.relative(gameDir, f).split(path.sep).join('/');
    for (const m of t.matchAll(/\bk:\s*'([a-z0-9_]+)'/gi)) {
      const k = m[1];
      if (soorten[k]) { if (!soorten[k].stuurt.includes(rel)) soorten[k].stuurt.push(rel); } else if (verstuurt && !BUITEN_HANDLEEVENT[k]) zonder.push({ k, bestand: rel });
    }
  }
  for (const v of Object.values(soorten)) v.stuurt.sort();
  const gesorteerd = Object.fromEntries(Object.keys(soorten).sort().map((k) => [k, soorten[k]]));
  return { tabel: gesorteerd, zonderOntvanger: zonder };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { tabel, zonderOntvanger } = bouw();
  if (process.argv.includes('--schrijf')) {
    fs.writeFileSync(TABEL_PAD, JSON.stringify(tabel, null, 1) + '\n');
    console.log(`berichten_tabel.json: ${Object.keys(tabel).length} soorten geschreven`);
  } else console.log(JSON.stringify({ soorten: Object.keys(tabel).length, zonderOntvanger }, null, 1));
}
