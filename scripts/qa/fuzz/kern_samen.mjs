// Toestands-fuzz, de Samen-spelen-kern (QA 13-12): de ECHTE koppeling (coopnet.js met zijn hub, sessies en berichten, en de
// hostwissel van coophostwisselnet.js) over het geheugentransport van scripts/coop/netsessie.mjs, met één speler die het spel opende
// en twee gasten. De acties: tikken, een bericht van een willekeurige plek met willekeurige velden (ook rommel: NaN, reuzen,
// lange teksten, verkeerde typen), J of N drukken, een speler die wegvalt, een nieuwe speler, het spel overdragen.
// De soorten berichten (de sleutels van EVENT_HANDLERS, #1653) en de veldnamen komen uit de bron van coopnet.js: een nieuw bericht doet dus vanzelf mee.
// Keuring: geen bericht mag gooien, elke wereld houdt eindige waarden, en na afloop is er precies één speler die het spel host.
// Niemand is hier bijzonder: elk bericht gaat naar elke wereld, van elke plek (geen host-only).
import '../../node3d.mjs';
import fs from 'node:fs';
import { mulberry } from './fuzzlib.mjs';

const BRON = fs.readFileSync(new URL('../../../game/js/coopnet.js', import.meta.url), 'utf8');
const deel = BRON.slice(BRON.indexOf('const EVENT_HANDLERS = '));
export const SOORTEN = [...new Set([...deel.matchAll(/^  '([a-zA-Z]+)': \(world, body, van, n\) =>/gm)].map((m) => m[1]))];
const VELDEN = [...new Set([...BRON.matchAll(/\b(?:body|b|ev|msg)\.([a-zA-Z]\w{0,14})\b/g)].map((m) => m[1]))].filter((v) => v !== 'k').slice(0, 160);
const WOORDEN = ['open', 'ja', 'nee', 'start', 'stop', 'weg', 'join', 'bod', 'koop', 'hand', 'handja', 'handnee', 'politie', 'vraag', 'antwoord', 'uitslag', 'kick', 'tammo', 'anita', '', 'x'];
// rommel die niet in JSON past staat als tekst in de actie en wordt hier weer een waarde
const SPECIAAL = { $NaN: NaN, $Inf: Infinity, $MinInf: -Infinity, $undefined: undefined, $lang: 'x'.repeat(6000), $min0: -0 };
const ontpak = (v) => (typeof v === 'string' && v in SPECIAAL ? SPECIAAL[v] : Array.isArray(v) ? v.map(ontpak) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ontpak(x)])) : v);

function waarde(r, diep = 0) {
  const s = r();
  if (s < 0.25) return r.int(-2, 8);
  if (s < 0.35) return r.kies([1e9, -1e9, 0.5, 2 ** 31, 1e308, -1, 255, 65536]);
  if (s < 0.45) return r.kies(['$NaN', '$Inf', '$MinInf', '$undefined', '$lang', '$min0']);
  if (s < 0.6) return r.kies(WOORDEN);
  if (s < 0.68) return r.kans(0.5);
  if (s < 0.74) return null;
  if (s < 0.86 && diep < 2) return Array.from({ length: r.int(0, 4) }, () => waarde(r, diep + 1));
  if (diep < 2) return Object.fromEntries(Array.from({ length: r.int(0, 3) }, () => [r.kies(VELDEN), waarde(r, diep + 1)]));
  return 0;
}
function bericht(r) {
  const b = { k: r.kans(0.97) ? r.kies(SOORTEN) : r.kies(['', '$lang', 'onbekend', 7]) };
  if (r.kans(0.8)) b.a = r.kies(WOORDEN);
  for (let i = r.int(0, 6); i > 0; i--) b[r.kies(VELDEN)] = waarde(r);
  return b;
}

export const VOCAB = [
  { naam: 'bericht', gewicht: 60, maak: (r) => ({ a: 'bericht', op: r.int(0, 3), van: r.kies([0, 0, 1, 1, 2, 2, 3, 5, -1, 99]), body: bericht(r) }) },
  { naam: 'tik', gewicht: 20, maak: (r) => ({ a: 'tik', s: +(0.05 + r() * 1.2).toFixed(2) }) },
  { naam: 'toets', gewicht: 8, maak: (r) => ({ a: 'toets', op: r.int(0, 3), k: r.kies(['j', 'n', 'j']) }) },
  { naam: 'geef', gewicht: 3, maak: (r) => ({ a: 'geef', slot: r.int(1, 3) }) },
  { naam: 'weg', gewicht: 2, maak: (r) => ({ a: 'weg', i: r.int(0, 2) }) },
  { naam: 'bij', gewicht: 2, maak: () => ({ a: 'bij' }) },
];

export const MUTANTEN = Object.freeze(['samen-nan', 'samen-gooit']);

let NS = null;
export async function maakSamenKern(opt = {}) {
  if (!NS) NS = await import('../../coop/netsessie.mjs');
  const { checkState } = await import('../../../game/js/invariantswatch.js');
  // De betekenisregels van golf3-p30 (game/js/invariants.js: geld zonder dief, stemming zonder gasten, ...) doen mee zodra dat bestand er is (na de merge); op deze branch bestaat het niet.
  let betekenis = null;
  try { const m = await import('../../../game/js/invariants.js'); if (typeof m.brokenNow === 'function') betekenis = m.brokenNow; } catch (e) { /* nog niet gemerged */ }
  const echt = { random: Math.random, error: console.error, warn: console.warn, log: console.log };
  Math.random = mulberry((opt.seed | 0) ^ 0x51ced);
  const stil = () => {}; console.error = stil; console.warn = stil; console.log = stil;
  try { localStorage.clear(); } catch (e) { /* geen opslag */ }
  const S = await NS.startMem({ gasten: 2, max: 6, wissel: true });
  await S.step(2, () => S.gasten.every((g) => g.coopNet && g.coopNet.joined));
  let weg = 0;
  const bereikt = new Set(), eersteHost = S.host;

  const keur = (uit = []) => {
    S.werelden.forEach((w, i) => { for (const v of checkState(w)) uit.push({ ...v, tekst: `wereld ${i} (${S.rol(w) || 'los'}): ${v.tekst}` });
      if (betekenis) for (const b of betekenis(w)) uit.push({ id: b.id, ernst: 'fout', tekst: `wereld ${i} (${S.rol(w) || 'los'}): ${b.detail}` }); });
    return uit;
  };

  async function pas(a) {
    switch (a.a) {
      case 'tik': await S.step(a.s); break;
      case 'bericht': { const w = S.werelden[a.op % S.werelden.length];
        if (opt.mutant === 'samen-nan' && a.van === 2) w.money = NaN; // ingeplante fouten: bewijzen dat de keuring en de verkleining ook hier werken
        if (opt.mutant === 'samen-gooit' && a.body.k === 'zin' && S.rol(w) === 'host') throw new Error('ingeplante worp');
        if (S.N.handleEvent(w, ontpak(a.body), a.van)) bereikt.add(S.rol(w) === 'host' ? 'bericht-aangenomen-host' : 'bericht-aangenomen-gast'); await S.step(0.05); break; }
      case 'toets': { const w = S.werelden[a.op % S.werelden.length]; if (w.input && w.input.s) w.input.s.add(a.k); await S.step(0.1); break; }
      case 'geef': { const h = S.hostVan(); if (h) { const r = S.W.biedOver(h, a.slot); if (r && r.ok) bereikt.add('overdracht-geboden'); } await S.step(0.3); break; }
      case 'weg': { // een gast valt hard weg (zijn lijn gaat dood); alleen een gast die nog een lijn heeft, en nooit de laatste
        const g = S.werelden.filter((w) => S.rol(w) === 'client')[a.i];
        const lijn = g && g.coopNet && g.coopNet.session && S.links.find((l) => l.b === g.coopNet.session.link || l.a === g.coopNet.session.link);
        if (lijn && S.werelden.indexOf(g) > 0 && S.werelden.length > 2) { S.valWeg(g); weg++; bereikt.add('weggevallen'); }
        await S.step(0.3); break;
      }
      case 'bij': { const h = S.hostVan(); if (h && S.werelden.length < 5) { S.laat('rik', h); bereikt.add('bijgekomen'); } await S.step(0.5); break; }
      default: throw new Error('onbekende actie ' + JSON.stringify(a));
    }
    return keur();
  }

  // na afloop: laat een lopende overdracht uitlopen en tel wie het spel host
  async function eind() {
    await S.step(70, () => S.werelden.filter((w) => S.rol(w) === 'host').length <= 1 && S.werelden.every((w) => !(w.coopWissel && w.coopWissel.fase)));
    const uit = keur();
    if (S.hostVan() && S.hostVan() !== eersteHost) bereikt.add('hostwissel');
    // één speler host het spel. Is de sessie voorbij (gestopt na een stemming, iedereen verwijderd), dan host niemand en is
    // iedereen los: dat mag. Gasten die nog in een sessie zitten zonder host, of twee hosts, mogen niet.
    const rollen = S.werelden.map((w) => S.rol(w) || 'los'), hosts = rollen.filter((r) => r === 'host').length, gasten = rollen.filter((r) => r === 'client').length;
    if (hosts > 1) uit.push({ id: 'twee-hosts', ernst: 'fout', tekst: `${hosts} werelden hosten het spel (rollen: ${rollen.join(', ')})` });
    if (hosts === 0 && gasten > 0) uit.push({ id: 'gasten-zonder-host', ernst: 'fout', tekst: `niemand host het spel maar ${gasten} spelers zitten nog in de sessie (rollen: ${rollen.join(', ')})` });
    if (hosts === 0 && gasten === 0) uit.push({ id: 'sessie-voorbij', ernst: 'waarschuwing', tekst: 'de sessie is gestopt: iedereen speelt weer alleen' });
    else if (rollen.includes('los')) uit.push({ id: 'speler-los', ernst: 'waarschuwing', tekst: `${rollen.filter((r) => r === 'los').length} van ${rollen.length} spelers zitten na afloop niet meer in de sessie` });
    return uit;
  }

  const staat = () => JSON.stringify(S.werelden.map((w) => [S.rol(w) || 'los', Math.round(w.money || 0), Math.round(w.player.x), w.wanted | 0]));
  function sluit() {
    for (const w of [...S.werelden]) { try { S.N.stopCoopNet(w); } catch (e) { /* al gestopt */ } }
    Math.random = echt.random; console.error = echt.error; console.warn = echt.warn; console.log = echt.log;
  }
  return { pas, eind, staat, sluit, sessie: S, weg: () => weg, dekking: () => [...bereikt] };
}
