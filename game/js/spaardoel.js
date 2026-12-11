// Een spaardoel in Te doen (audit speelbaarheid 23-11): vanaf akte 2 betaalt het verhaal ruim (tot ruim €20.000) en kent het maar
// één kost (Het Loket, €150), dus geld had geen bestemming. Geen nieuwe economie: het doel wijst naar wat er al te koop is zodra de
// boerderij open is (de machinecatalogus van percelen.js, gekocht via machines.js koopUitCatalogus en dus via de bestaande winkel).
// Het spaardoel is het goedkoopste stuk dat je nog niet hebt en nog niet kunt betalen: altijd iets binnen bereik, nooit iets wat je al
// kunt kopen (dan is het geen sparen). Wie alles heeft of alles kan betalen krijgt geen rij.
//
// Puur: geen DOM, geen wereld, geen opslag. Samen spelen: per speler en per apparaat; een gast spaart in zijn eigen spel voor zijn
// eigen boerderij (boerderijgast.js), er gaat niets over het net. Test: scripts/spaardoel_test.mjs.
import { MACHINE_CATALOGUS } from './percelen.js';
import { SPEC } from './machines.js';

// Te koop is: een werktuig, of een machine met een specificatie (zonder SPEC zegt machines.js "Dat is nog niet te koop").
export const teKoop = (id, catalogus = MACHINE_CATALOGUS, spec = SPEC) => {
  const c = catalogus[id];
  return !!c && !c.nietTeKoop && Number.isFinite(c.koop) && c.koop > 0 && (c.soort !== 'machine' || !!spec[id]);   // nietTeKoop: de balenpers (percelen.js)
};

// { id, naam, prijs, nog, pct, waar } of null. geld: het saldo; eigen: de typen die de speler al gekocht heeft (geen huur).
// S12 (#1482): breder dan de machines. Na veertig uur had je alles van de boerderij (duurste €5.500) en was er niets meer om voor te
// sparen. extra: andere dingen die al te koop zijn, als { id, naam, prijs, waar } (de volgende snackbar van Kroketkoning, die met
// elke bar duurder wordt; zie snackketen.snackSpaardoel). Die tellen ook als de boerderij nog dicht is.
const WAAR_BOERDERIJ = 'Het verhaal betaalt goed. Dit is het volgende dat je voor je land kunt kopen, bij de boerderij onder Land en bedrijf.';
export function kiesSpaardoel({ geld, eigen = [], open = true, catalogus = MACHINE_CATALOGUS, spec = SPEC, extra = [] } = {}) {
  if (!Number.isFinite(geld)) return null;
  const heb = new Set(eigen);
  const kandidaten = [];
  if (open) for (const id of Object.keys(catalogus)) if (teKoop(id, catalogus, spec) && !heb.has(id)) kandidaten.push({ id, naam: catalogus[id].naam, prijs: catalogus[id].koop, waar: WAAR_BOERDERIJ });
  for (const e of extra || []) if (e && e.id && Number.isFinite(e.prijs) && e.prijs > 0) kandidaten.push({ id: e.id, naam: e.naam, prijs: e.prijs, waar: e.waar || '' });
  const open2 = kandidaten.filter((k) => k.prijs > geld);
  if (!open2.length) return null;
  open2.sort((a, b) => a.prijs - b.prijs || (a.id < b.id ? -1 : 1));
  const k = open2[0];
  const nog = k.prijs - Math.max(0, geld);
  return { id: k.id, naam: k.naam, prijs: k.prijs, nog, waar: k.waar, pct: Math.max(0, Math.min(99, Math.floor((Math.max(0, geld) / k.prijs) * 100))) };
}

// De gekochte typen uit een boerderijstand (machines.js: een gehuurde machine heeft bezit 'gehuurd').
export function eigenTypen(bd) {
  const mp = bd && bd.machinepark;
  if (!mp) return [];
  return [...(mp.machines || []), ...(mp.werktuigen || [])].filter((m) => m && m.bezit !== 'gehuurd').map((m) => m.type);
}
