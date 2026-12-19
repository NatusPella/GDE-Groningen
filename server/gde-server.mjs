// GDE Groningen: dedicated server (#1460). Een sessie zonder speler: alleen het netwerkknooppunt. De server heeft GEEN hostrechten
// in het spel (kicken is een stem van alle spelers, tijd, reizen en cheats zijn gezamenlijke keuzes); hij laat spelers verbinden,
// synchroniseert en stuurt door. Onder de motorkap is dit de koploze gastheer van scripts/coop/nodehost.mjs (#450), met een
// configuratiebestand, een log zonder adressen en een beheerscherm.
//   node server/gde-server.mjs [--config=server.config.json] [--check] [--versie] [--help]
// Daarna leest hij commando's van het toetsenbord: status, spelers, code, blokkeer <speler-n>, herstart, stop.
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { leesConfig } from './config.mjs';
import { maakLog } from './log.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORTEL = path.resolve(HERE, '..');
const imp = (f) => import(pathToFileURL(path.join(WORTEL, f)).href);

export const COMMANDOS = 'status, spelers, code, blokkeer <speler-n>, herstart, stop';
const labelVan = (slot) => `speler-${slot}`;
// "speler-3" of "3" -> 3; alles anders -> 0 (plek 0 is de server zelf en kan niet geblokkeerd worden)
export const plekUitLabel = (tekst) => { const m = /^(?:speler-)?(\d{1,2})$/i.exec(String(tekst || '').trim()); return m ? Number(m[1]) : 0; };

export function formatUptime(sec) {
  const s = Math.max(0, Math.floor(sec)); const d = Math.floor(s / 86400), u = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return `${d ? d + ' d ' : ''}${u} u ${m} min ${s % 60} s`;
}

// Start de server met een geldige configuratie. Geeft het beheerobject terug (de test en de CLI gebruiken dezelfde).
export async function startServer(config, { log = maakLog({ niveau: config.logNiveau, bestand: config.logBestand }), uit = (r) => console.log(r), pollMs = 1000 } = {}) {
  const { startKoplozeHost } = await imp('scripts/coop/nodehost.mjs');
  const { VERSION } = await imp('game/js/version.js');
  const s = { config, versie: String(VERSION), log, host: null, gestart: 0, gestopt: false, blokkades: 0 };
  const bekend = new Map(); // plek -> label, voor de aansluit- en vertreklogs
  let poller = null;

  const open = async () => {
    const h = await startKoplozeHost({
      max: config.maxSpelers, wachtwoord: config.wachtwoord, port: config.poort, upnp: config.upnp,
      ...(config.adres ? { localIp: config.adres } : null),
      ...(config.openbaar ? { openbaar: true, naam: config.sessienaam } : null), // privé tenzij de beheerder dit kiest (constitution 4)
      staatPad: config.staatBestand || null,
    });
    s.host = h; s.gestart = Date.now(); bekend.clear();
    poller = setInterval(() => {
      if (!s.host || s.gestopt) return;
      let nu; try { nu = s.host.spelers(); } catch (e) { return; }
      const slots = new Set(nu.map((r) => r.slot));
      for (const r of nu) if (!bekend.has(r.slot)) { bekend.set(r.slot, labelVan(r.slot)); log.info(`${labelVan(r.slot)} sloot aan (${slots.size} van ${config.maxSpelers})`); }
      for (const [slot, label] of [...bekend]) if (!slots.has(slot)) { bekend.delete(slot); log.info(`${label} vertrok (${slots.size} van ${config.maxSpelers})`); }
    }, pollMs);
    if (poller.unref) poller.unref();
    return h;
  };
  await open();
  const toonUitnodiging = (h = s.host) => { uit('UITNODIGING: ' + h.code); if (h.lanCode && h.lanCode !== h.code) uit('In het eigen netwerk: ' + h.lanCode); }; // bewust niet door de log: de code bevat het adres

  // de gegevens van `status`: alleen aantallen en anonieme labels
  s.status = () => {
    const h = s.host; const spelers = h ? h.spelers() : [];
    return {
      sessienaam: config.sessienaam, versie: s.versie, poort: h ? h.poort : 0, max: config.maxSpelers, wachtwoord: !!config.wachtwoord,
      openbaar: !!(h && h.publiek()), uptimeSec: h ? (Date.now() - s.gestart) / 1000 : 0,
      spelers: spelers.map((r) => ({ label: labelVan(r.slot), plek: r.slot, verbinding: r.verbinding || '' })),
    };
  };
  s.statusTekst = () => {
    const t = s.status();
    return [
      `Sessie "${t.sessienaam}" · versie ${t.versie} · poort ${t.poort} · aan sinds ${formatUptime(t.uptimeSec)}`,
      `Spelers: ${t.spelers.length} van ${t.max}${t.wachtwoord ? ' · wachtwoord aan' : ''} · ${t.openbaar ? 'in de openbare lijst' : 'privé (niet in een lijst)'}`,
      ...t.spelers.map((p) => `  ${p.label}${p.verbinding ? ` · ${p.verbinding}` : ''}`),
    ];
  };
  // Een misdragende verbinding blokkeren (buiten het spel om, voor de beheerder): de verbinding vliegt eruit en dat token komt er niet
  // meer in. Het label is anoniem; er is geen adres om te blokkeren en geen kickstem nodig (de spelers kicken onderling met een stem).
  s.blokkeer = (tekst) => {
    const plek = plekUitLabel(tekst);
    if (!plek || !s.host || !s.host.verbied(plek)) return { ok: false, tekst: 'Die speler bestaat niet. Gebruik: blokkeer speler-<n> (zie "spelers").' };
    s.blokkades++; log.info(`${labelVan(plek)} is geblokkeerd door de beheerder`);
    return { ok: true, tekst: `${labelVan(plek)} is verwijderd en komt er met deze verbinding niet meer in.` };
  };
  s.toonUitnodiging = toonUitnodiging;
  s.stop = async () => {
    if (s.gestopt) return; s.gestopt = true; if (poller) clearInterval(poller);
    const h = s.host; s.host = null;
    if (h) await h.stop();
    log.info('server gestopt');
  };
  // herstarten in hetzelfde proces: de wereldstaat (als `staatBestand` gezet is) gaat mee, de uitnodigingscode is daarna nieuw
  s.herstart = async () => {
    log.info('server herstart');
    if (poller) clearInterval(poller);
    const h = s.host; s.host = null;
    if (h) await h.stop();
    await open();
    log.info(`server draait weer op poort ${s.host.poort}`);
    return s.host;
  };
  log.info(`server gestart: sessie "${config.sessienaam}", versie ${s.versie}, poort ${s.host.poort}, ${config.openbaar ? 'openbaar' : 'privé'}, hoogstens ${config.maxSpelers} spelers`);
  return s;
}

function hulp() {
  return [
    'Gebruik: node server/gde-server.mjs [--config=server.config.json] [--check] [--versie] [--help]',
    '  --config=<pad>  het configuratiebestand (standaard: server.config.json naast het pakket)',
    '  --check         alleen het configuratiebestand controleren en stoppen',
    '  --versie        de versie van deze server tonen',
    `Commando's tijdens het draaien: ${COMMANDOS}`,
  ];
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (naam) => { const a = args.find((x) => x.startsWith(`--${naam}=`)); return a ? a.slice(naam.length + 3) : ''; };
  if (args.includes('--help') || args.includes('-h')) { console.log(hulp().join('\n')); return; }
  if (args.includes('--versie')) { const { VERSION } = await imp('game/js/version.js'); console.log(String(VERSION)); return; }
  const { schoonNaam } = await imp('game/js/net/serverlijst.js');
  const pad = path.resolve(opt('config') || [path.join(WORTEL, 'server.config.json'), path.join(HERE, 'server.config.json')].find((f) => fs.existsSync(f)) || path.join(WORTEL, 'server.config.json')); // in het pakket naast de start-scripts, in de repo in server/
  const r = leesConfig(pad, { naamFilter: schoonNaam });
  if (!r.ok) { console.error('De configuratie klopt niet:\n- ' + r.fouten.join('\n- ')); process.exit(2); }
  if (args.includes('--check')) { console.log('De configuratie klopt.'); return; }
  const cfg = r.config;
  let s;
  try { s = await startServer(cfg); }
  catch (e) { console.error('De server kon niet starten: ' + (e && e.message ? e.message : e)); process.exit(1); }
  if (cfg.uitnodigingInLog) s.toonUitnodiging(); else console.log('De uitnodigingscode staat niet in de uitvoer (uitnodigingInLog is uit); typ "code" om hem te tonen.');
  console.log(`Commando's: ${COMMANDOS}`);
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  let bezig = false;
  const stoppen = async () => { if (bezig) return; bezig = true; try { rl.close(); } catch (e) { /* al dicht */ } await s.stop(); s.log.sluit(); console.log('Gestopt.'); process.exit(0); };
  let rij = Promise.resolve(); // commando's na elkaar: een herstart is klaar voor het volgende commando
  const verwerk = async (regel) => {
    const [cmd, ...rest] = regel.trim().split(/\s+/); const arg = rest.join(' ');
    if (!cmd) return;
    try {
      switch (cmd.toLowerCase()) {
        case 'status': console.log(s.statusTekst().join('\n')); break;
        case 'spelers': { const l = s.status().spelers; console.log(l.length ? l.map((p) => `${p.label}${p.verbinding ? ` · ${p.verbinding}` : ''}`).join('\n') : 'Er is nu niemand.'); break; }
        case 'code': s.toonUitnodiging(); break;
        case 'blokkeer': console.log(s.blokkeer(arg).tekst); break;
        case 'herstart': { const h = await s.herstart(); console.log('Herstart. De uitnodigingscode is nieuw.'); if (cfg.uitnodigingInLog) s.toonUitnodiging(h); break; }
        case 'stop': case 'quit': case 'exit': await stoppen(); break;
        case 'help': console.log(`Commando's: ${COMMANDOS}`); break;
        default: console.log(`Onbekend commando. Gebruik: ${COMMANDOS}`);
      }
    } catch (e) { console.log('Dat lukte niet: ' + (e && e.message ? e.message : e)); }
  };
  rl.on('line', (regel) => { rij = rij.then(() => verwerk(regel)); });
  process.once('SIGINT', () => { stoppen(); });
  process.once('SIGTERM', () => { stoppen(); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
