// Eigen boerderij (#415): percelen met gewassen die groeien in speltijd, werk in vaste stappen (ploegen, cultiveren, zaaien, bemesten, spuiten,
// oogsten, afleveren), machines die je huurt of koopt, en een kasboek met een boekjaar en een lening. Pure regels, geen DOM, geen THREE, geen
// opslag en geen klok (scripts/boerderij_test.mjs); boerderijlive.js houdt de tijd bij en bewaart, sidejob_boerderij.js is het werk op het land
// als loonwerk, en machines.js, werktuigen.js en boerderijwereld.js zijn het werk met je eigen trekker en werktuigen. De dagprijs per
// gewas staat in gewasmarkt.js (#492) en de leveringscontracten in boerderijcontracten.js (#492).
//
// De kern is bewust klein: vijf gewassen (aardappelen, suikerbieten, graan, op weiland gras en uien), drie bijbaanmachines (ploeg, zaai- en
// strooimachine, rooier). Elk perceel heeft zijn eigen teeltplan (`b.plan`): het gewas voor het volgende zaaien. Cultiveren en spuiten zijn
// vrije klussen (`vrij`): alleen met je eigen trekker en werktuig, niet in de bijbaan. Het zomerseizoen is lang genoeg voor meerdere rondes;
// er is geen winter (constitution 3). Eggen en koolzaad zijn de uitbreiding (docs/BOERDERIJ.md).
// De boerderij is van de speler en leeft in zijn eigen opslag (gde-boerderij-v1), nooit in een savegame. Alle namen zijn verzonnen.

import { nieuwBedrijf, normaliseerBedrijf, actiefPerceel, perceelDef, bodemFactor, START_PERCEEL, isPerceelId, opslagVrij, bergOp } from './percelen.js';
import { PRIJS_KG, dagprijs, dagVan, markt } from './gewasmarkt.js';
import * as CT from './boerderijcontracten.js';
import * as MS from './partnership.js';
import { newJournal, normalizeJournal } from './deliveries.js';
import { euro } from './geldtekst.js';
import { nieuweHofwinkel, leesHofwinkel } from './farmshop.js';
import { areaPrice } from './bezithooks.js';

export const VERSIE = 1;
export const MAX_UREN = 1e7;

// groeiUren: speluren tussen zaaien en rijp (een speldag is 24 minuten: 30 uur is ruim een halve speldag). kgBasis: opbrengst van het
// perceel (vier rijen van honderd meter) bij nette arbeid; prijsKg in euro (de basisprijs van de markt, gewasmarkt.js). zaaigoed kost
// per keer zaaien. soort: akker of weiland.
export const GEWASSEN = {
  aardappelen: { naam: 'Aardappelen', zaaigoed: 40, groeiUren: 30, kgBasis: 1800, prijsKg: PRIJS_KG.aardappelen, afnemer: 'Coöperatie Noorderveld', jong: 0x5fa043, rijp: 0x8fb04a, vorm: 'struik', soort: 'akker' },
  bieten: { naam: 'Suikerbieten', zaaigoed: 30, groeiUren: 48, kgBasis: 4000, prijsKg: PRIJS_KG.bieten, afnemer: 'Suikerhal Hoogkerk', jong: 0x4a9a3c, rijp: 0x3d8a34, vorm: 'kegel', soort: 'akker' },
  graan: { naam: 'Graan', zaaigoed: 35, groeiUren: 40, kgBasis: 2600, prijsKg: PRIJS_KG.graan, afnemer: 'Graanzolder Noorderveld', jong: 0x8fb04a, rijp: 0xd9b84a, vorm: 'halm', soort: 'akker' },
  gras: { naam: 'Gras', zaaigoed: 20, groeiUren: 20, kgBasis: 5000, prijsKg: PRIJS_KG.gras, afnemer: 'Hooimarkt Reitdiep', jong: 0x5fb04a, rijp: 0x7fc24f, vorm: 'halm', soort: 'weiland' },
  uien: { naam: 'Uien', zaaigoed: 45, groeiUren: 36, kgBasis: 3000, prijsKg: PRIJS_KG.uien, afnemer: 'Uienloods De Kleihoek', jong: 0x6aa24c, rijp: 0xc9a24f, vorm: 'kegel', soort: 'akker' },
  // Boomgaardfruit (Bezit #1101): het gewas van een boomgaard (soort 'boomgaard'), een korte zomercyclus (pluk in de zomer, nooit winter); zwaardere grond dan akker, dus een hogere prijs per kilo.
  fruit: { naam: 'Boomgaardfruit', zaaigoed: 60, groeiUren: 36, kgBasis: 1500, prijsKg: PRIJS_KG.fruit, afnemer: 'Fruitveiling De Bongerd', jong: 0x6aa24c, rijp: 0xc8503a, vorm: 'boom', soort: 'boomgaard' },
};
export const ALLE_GEWAS_IDS = Object.keys(GEWASSEN);                 // ook de boomgaard; de volgorde staat vast (een gewasindex gaat over het net)
export const GEWAS_IDS = ALLE_GEWAS_IDS.filter((g) => GEWASSEN[g].soort !== 'boomgaard');   // de akker- en weidegewassen van de markt en de contracten
export const STANDAARD_GEWAS = 'aardappelen';
export const standaardVoor = (soort) => (soort === 'weiland' ? 'gras' : soort === 'boomgaard' ? 'fruit' : STANDAARD_GEWAS);
// Op een akker zaai je akkerbouw, op een weiland gras: het gekozen gewas past zich aan het perceel aan.
export const gewasVoor = (gewas, soort) => (GEWASSEN[gewas] && GEWASSEN[gewas].soort === soort ? gewas : standaardVoor(soort));

// Eén machine hoort bij een of twee taken. huur: per keer werken; koop: eenmalig (daarna geen huur en een ruimere rij).
export const MACHINES = {
  ploeg: { naam: 'Ploeg', taken: ['ploegen'], huur: 40, koop: 600 },
  zaaimachine: { naam: 'Zaai- en strooimachine', taken: ['zaaien', 'bemesten'], huur: 16, koop: 500 },
  rooier: { naam: 'Rooier', taken: ['oogsten'], huur: 60, koop: 900 },
};
export const MACHINE_IDS = Object.keys(MACHINES);
export const machineVoor = (taak) => MACHINE_IDS.find((m) => MACHINES[m].taken.includes(taak)) || null;

// De taken: naam voor het scherm en wat ze kosten aan materiaal (bemesten kost mest; zaaien het zaaigoed van het gewas).
export const TAKEN = {
  ploegen: { naam: 'Ploegen', rijen: true, mest: 0 },
  zaaien: { naam: 'Zaaien', rijen: true, mest: 0 },
  bemesten: { naam: 'Bemesten', rijen: true, mest: 25 },
  oogsten: { naam: 'Oogsten', rijen: true, mest: 0 },
  afleveren: { naam: 'Afleveren', rijen: false, mest: 0 },
  cultiveren: { naam: 'Cultiveren', rijen: true, mest: 0, vrij: true },   // alleen met je eigen trekker en cultivator: geen bijbaan
  spuiten: { naam: 'Spuiten', rijen: true, mest: 15, vrij: true },        // onkruid en ziekte: de spuitvloeistof kost materiaal
};
export const MEST_BONUS = 0.2;           // meeropbrengst bij een volledig bemest perceel
export const CULT_BONUS = 0.08;          // cultiveren maakt de zaaibedgrond fijn: tot +8%
export const SPUIT_BONUS = 0.08;         // spuiten houdt onkruid weg: tot +8%
export const HA_REF = 1.2;               // De Zonnehoek: opbrengst en loonwerk gaan naar de grootte van het perceel
export const OPSLAG_VERLIES = 0.0;       // de schuur houdt alles vast; de kwaliteit verandert alleen op de weg
export const ROTATIE_BONUS = 0.05;       // drie verschillende gewassen achter elkaar op één perceel: +5% opbrengst en de grond raakt maar half zo moe (#1373)
export const UITPUTTING_MAX = 0.3;       // elke oogst put de grond uit; ploegen, mest en wisselen van gewas herstellen hem

// Het boekjaar telt honderd speldagen (een speldag is 24 minuten); het kasboek bewaart de laatste jaren.
export const BOEKJAAR_UREN = 100 * 24;
export const BOEKJAREN_BEWAARD = 8;
// De bank (verzonnen): een kleine lening met een lage rente per speldag, die bij de schuld komt (geen geld uit je zak, geen beslag).
export const LENING = { bank: 'Boerenbank Noordhoek', max: 25000, renteDag: 0.0008 };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const getal = (x, lo, hi, d = 0) => (Number.isFinite(x) ? clamp(x, lo, hi) : d);

export const nieuwVeld = () => ({ fase: 'braak', gewas: null, bodem: 0, zaai: 0, mest: 0, gezaaidOp: null, cult: 0, spuit: 0 });
const nieuwBoek = () => ({ velden: {}, jaren: {}, lening: { schuld: 0, opgenomen: 0, afgelost: 0, rente: 0, tot: 0 } });

export function nieuweBoerderij() {
  return {
    v: VERSIE, uren: 0, perceel: null, plan: {},                 // plan: per perceel het gewas voor het volgende zaaien (#492)
    veld: nieuwVeld(), veldVan: START_PERCEEL, velden: {},        // veld = het actieve perceel; velden = de overige per perceel (syncVeld)
    schuur: { gewas: null, kg: 0, kwaliteit: 1, veld: null },
    machines: Object.fromEntries(MACHINE_IDS.map((m) => [m, 'huur'])),
    totaal: { oogsten: 0, leveringen: 0, omzet: 0, uitgaven: 0 },
    bodemlog: {},                                                  // per perceel: { u: uitputting 0..0,3, g: laatste gewas }
    posities: {},                                                  // waar de rijen van een ander perceel dan de Zonnehoek liggen: { x, y, a } (eenmaal gevonden)
    boek: nieuwBoek(),                                             // kosten en opbrengsten per veld en per boekjaar, en de lening
    bedrijf: nieuwBedrijf(),                 // percelen, erven, opslag en machinepark (percelen.js, #415 stap 1): oude opslag mist dit en krijgt het leeg
    deliveries: newJournal(),                // leveringen aan een andere opslag (deliveries.js, #1379 X1): wat onderweg is en wat afgerond is; een oude opslag mist dit en krijgt het leeg
    hofwinkel: nieuweHofwinkel(),            // hoeveel de hofwinkel van Zeldenrust vandaag verkocht (farmshop.js, #1373); een oude opslag mist dit en krijgt het leeg
    maatschap: MS.emptyPerson(),            // mijn lid-id en de maatschappen die ik ken (maatschap.js); een oude opslag mist dit en krijgt het leeg, nooit een gedeelde save van een ander
    contracten: CT.leeg(),                   // het aanbod van vandaag, je actieve leveringscontracten en een begrensde historie (#492)
  };
}

function leesVeld(v) {
  if (!v || typeof v !== 'object') return nieuwVeld();
  const fase = ['braak', 'geploegd', 'gezaaid', 'geoogst'].includes(v.fase) ? v.fase : 'braak';
  const gewas = GEWASSEN[v.gewas] ? v.gewas : null;
  // een gezaaid veld zonder gewas of zaaitijd is niets: terug naar braak; een geoogst veld is braak
  if ((fase === 'gezaaid' && (!gewas || !Number.isFinite(v.gezaaidOp))) || fase === 'geoogst') return nieuwVeld();
  return { fase, gewas: fase === 'braak' ? null : gewas, bodem: getal(v.bodem, 0, 1), zaai: getal(v.zaai, 0, 1), mest: getal(v.mest, 0, 1), gezaaidOp: fase === 'gezaaid' ? getal(v.gezaaidOp, 0, MAX_UREN) : null, cult: getal(v.cult, 0, 1), spuit: getal(v.spuit, 0, 1), ...(fase === 'braak' && GEWASSEN[v.stoppel] ? { stoppel: v.stoppel } : {}) };
}

// Een boerderij uit opslag (of iets anders): leeg, oud of kapot geeft een geldige, onbekende velden gaan weg, getallen worden begrensd.
export function normaliseer(raw) {
  const b = nieuweBoerderij();
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  if (!d || typeof d !== 'object' || d.v !== VERSIE) return b;
  b.uren = getal(d.uren, 0, MAX_UREN);
  if (d.perceel && typeof d.perceel === 'object' && Number.isFinite(d.perceel.x) && Number.isFinite(d.perceel.y)) {
    b.perceel = { x: d.perceel.x, y: d.perceel.y, a: Number.isFinite(d.perceel.a) ? d.perceel.a : 0 };
  }
  b.veld = leesVeld(d.veld);
  if (isPerceelId(d.veldVan)) b.veldVan = d.veldVan;
  if (d.velden && typeof d.velden === 'object') for (const id of Object.keys(d.velden)) { if (!isPerceelId(id)) continue; const v = leesVeld(d.velden[id]); if (id !== b.veldVan && (v.fase !== 'braak' || v.stoppel)) b.velden[id] = v; }
  const s = d.schuur;
  if (s && typeof s === 'object' && GEWASSEN[s.gewas] && s.kg > 0) b.schuur = { gewas: s.gewas, kg: Math.round(getal(s.kg, 0, 1e6)), kwaliteit: getal(s.kwaliteit, 0, 1, 1), veld: isPerceelId(s.veld) ? s.veld : null };
  if (d.machines && typeof d.machines === 'object') for (const m of MACHINE_IDS) if (d.machines[m] === 'eigen') b.machines[m] = 'eigen';
  if (d.totaal && typeof d.totaal === 'object') for (const k of Object.keys(b.totaal)) b.totaal[k] = Math.round(getal(d.totaal[k], 0, 1e9));
  if (d.bodemlog && typeof d.bodemlog === 'object') for (const id of Object.keys(d.bodemlog)) { const l = d.bodemlog[id]; if (isPerceelId(id) && l && typeof l === 'object') b.bodemlog[id] = { u: Math.round(getal(l.u, 0, UITPUTTING_MAX) * 1000) / 1000, g: GEWASSEN[l.g] ? l.g : null, h: Array.isArray(l.h) ? l.h.filter((x) => GEWASSEN[x]).slice(-2) : [] }; }
  if (d.posities && typeof d.posities === 'object') for (const id of Object.keys(d.posities)) { const q = d.posities[id]; if (isPerceelId(id) && id !== START_PERCEEL && q && Number.isFinite(q.x) && Number.isFinite(q.y)) b.posities[id] = { x: q.x, y: q.y, a: Number.isFinite(q.a) ? q.a : 0 }; }
  leesBoek(b, d.boek);
  b.deliveries = normalizeJournal(d.deliveries);   // tolerant: ontbreekt of is kapot geeft een leeg journaal, de versie blijft 1 (een bump wist de boerderij)
  b.bedrijf = normaliseerBedrijf(d.bedrijf);
  b.hofwinkel = leesHofwinkel(d.hofwinkel);
  b.maatschap = MS.normaliseerPersoon(d.maatschap);
  b.contracten = CT.normaliseer(d.contracten, dagVan(b.uren));   // oud of kapot: een lege stand met het aanbod van vandaag
  leesPlan(b, d);
  syncVeld(b);
  return b;
}

// Het teeltplan per perceel (#492): het gewas voor het volgende zaaien. Een oude opslag kent maar één keuze (`keuze`): die hoort bij het
// perceel waar de boerderij werkt, en past hij niet bij de grond (gras op een akker), dan geldt de standaard van dat perceel.
function leesPlan(b, d) {
  if (d.plan && typeof d.plan === 'object') for (const id of Object.keys(d.plan)) { const g = d.plan[id]; if (isPerceelId(id) && GEWASSEN[g]) b.plan[id] = g; }
  const actief = b.bedrijf.actief;
  if (!b.plan[actief] && GEWASSEN[d.keuze]) b.plan[actief] = gewasVoor(d.keuze, actiefPerceel(b.bedrijf).soort);
}

function leesBoek(b, raw) {
  if (!raw || typeof raw !== 'object') return;
  const som = (x) => ({ omzet: Math.round(getal(x && x.omzet, 0, 1e9)), kosten: Math.round(getal(x && x.kosten, 0, 1e9)) });
  if (raw.velden && typeof raw.velden === 'object') for (const id of Object.keys(raw.velden)) if (isPerceelId(id) && raw.velden[id] && typeof raw.velden[id] === 'object') b.boek.velden[id] = { ...som(raw.velden[id]), kg: Math.round(getal(raw.velden[id].kg, 0, 1e9)) };
  if (raw.jaren && typeof raw.jaren === 'object') {
    const jaren = Object.keys(raw.jaren).filter((j) => /^\d{1,4}$/.test(j)).map(Number).sort((x, y) => y - x).slice(0, BOEKJAREN_BEWAARD);
    for (const j of jaren) {
      const r = raw.jaren[j], posten = {};
      if (r.posten && typeof r.posten === 'object') for (const k of Object.keys(r.posten)) if (/^[a-z]{1,16}$/.test(k)) posten[k] = Math.round(getal(r.posten[k], 0, 1e9));
      b.boek.jaren[j] = { ...som(r), posten };
      const v = Math.round(getal(r.verkocht, 0, 1e9));
      if (v > 0) b.boek.jaren[j].verkocht = v;
    }
  }
  const l = raw.lening;
  if (l && typeof l === 'object') b.boek.lening = { schuld: Math.round(getal(l.schuld, 0, 1e7)), opgenomen: Math.round(getal(l.opgenomen, 0, 1e9)), afgelost: Math.round(getal(l.afgelost, 0, 1e9)), rente: Math.round(getal(l.rente, 0, 1e9)), tot: getal(l.tot, 0, MAX_UREN) };
}

// --- het veld per perceel --------------------------------------------------------

// Elk perceel heeft zijn eigen stand; b.veld is die van het actieve perceel. Wisselt het actieve perceel (of valt het weg), dan gaat de oude stand in
// b.velden en komt de stand van het nieuwe perceel (of braak) terug. Geeft true als er iets wisselde.
export function syncVeld(b) {
  const nu = b.bedrijf.actief;
  if (b.veldVan === nu) return false;
  if (b.bedrijf.percelen[b.veldVan] && (b.veld.fase !== 'braak' || b.veld.stoppel)) b.velden[b.veldVan] = b.veld;   // is het perceel weg, dan blijft ook het gewas weg
  b.veld = b.velden[nu] || nieuwVeld();
  delete b.velden[nu];
  b.veldVan = nu;
  return true;
}

// Werk op een ander perceel dan het actieve, zonder dat het actieve perceel verandert (samen boeren, #1476): twee machines op twee percelen
// zetten het bedrijf niet meer om de beurt om. Zet b.veld tijdelijk op perceel `id`, voert fn uit en zet het actieve perceel terug, zonder melding.
// Een onbekend perceel of het actieve perceel zelf: gewoon fn().
export function metVeld(b, id, fn) {
  const was = b.bedrijf.actief;
  if (id === was || !b.bedrijf.percelen[id]) return fn();
  b.bedrijf.actief = id;
  syncVeld(b);
  try { return fn(); } finally { b.bedrijf.actief = was; syncVeld(b); }
}

// De stand van elk perceel van jou, voor het scherm: { id, fase, gewas, groei, plan } met het gewas van het teeltplan erbij.
export function veldenOverzicht(b) {
  const uit = [];
  for (const id of Object.keys(b.bedrijf.percelen)) {
    const v = id === b.veldVan ? b.veld : b.velden[id] || nieuwVeld();
    const groeiVan = v.fase === 'gezaaid' && GEWASSEN[v.gewas] ? clamp((b.uren - v.gezaaidOp) / GEWASSEN[v.gewas].groeiUren, 0, 1) : 0;
    uit.push({ id, fase: v.fase === 'gezaaid' ? (groeiVan >= 1 ? 'rijp' : 'groeit') : v.fase, gewas: v.gewas, groei: groeiVan, plan: planVoor(b, id) });
  }
  return uit;
}

// De plek van de rijen van een perceel: de Zonnehoek heeft b.perceel (de bijbaan vindt hem), de andere percelen b.posities; null als nog niet gevonden.
export const veldPositie = (b, id) => (id === START_PERCEEL ? b.perceel : b.posities[id] || null);

// De stand van een perceel van jou, ook als het niet het actieve is.
// Is dit veld nog helemaal onaangeroerd (braak, geen stoppel, niets gecultiveerd, bemest of gespoten)? Dan mag het nog een andere plek krijgen.
export const veldOnbewerkt = (b, id) => { const v = veldStand(b, id); return v.fase === 'braak' && !v.stoppel && !(v.cult > 0) && !(v.mest > 0) && !(v.spuit > 0); };
export const veldStand = (b, id) => (id === b.veldVan ? b.veld : b.velden[id] || nieuwVeld());

export const actiefGewas = (b) => gewasVoor(b.plan[b.bedrijf.actief], actiefPerceel(b.bedrijf).soort);

// Het teeltplan van een perceel, ook als het niet het actieve is: het gewas voor het volgende zaaien, aangepast aan de grond.
export function planVoor(b, id) {
  const d = perceelDef(id);
  return gewasVoor(b.plan[id], d ? d.soort : 'akker');
}

// --- groei -------------------------------------------------------------------

// Hoeveel van de groei is voorbij (0..1) voor een gezaaid veld, anders 0.
export function groei(b) {
  const v = b.veld;
  if (v.fase !== 'gezaaid' || !GEWASSEN[v.gewas]) return 0;
  return clamp((b.uren - v.gezaaidOp) / GEWASSEN[v.gewas].groeiUren, 0, 1);
}

// De toestand van het veld zoals de speler hem ziet: braak, geploegd, groeit, rijp of (na het oogsten) leeg.
export function fase(b) {
  const v = b.veld;
  if (v.fase === 'gezaaid') return groei(b) >= 1 ? 'rijp' : 'groeit';
  return v.fase;
}

// Speluren erbij (boerderijlive.js, uit de klok van het spel).
export function tikUren(b, uren) {
  if (Number.isFinite(uren) && uren > 0) b.uren = Math.min(MAX_UREN, b.uren + uren);
}

// Nog zoveel speluren tot het gewas rijp is (0 als het al rijp is of niets groeit).
export function urenTotRijp(b) {
  const v = b.veld;
  if (v.fase !== 'gezaaid') return 0;
  return Math.max(0, GEWASSEN[v.gewas].groeiUren - (b.uren - v.gezaaidOp));
}

// --- taken -------------------------------------------------------------------

// Wat kan er nu? { taak, verplicht } voor elke mogelijkheid, of een lege lijst als het gewas groeit en niets te doen valt.
// De eerste is de aanbevolen taak. Wachten is geen taak: wacht() zegt waarop. Met { vrij: true } horen de vrije klussen er ook bij
// (cultiveren en spuiten: eigen trekker en werktuig); de bijbaan en de lijst in het menu kennen ze niet.
export function opties(b, { vrij = false } = {}) {
  const f = fase(b);
  const uit = [];
  // de schuur afleveren staat voorop; een tweede oogst kan alleen als de vorige in de opslag van je erven past (die loopt dan over, zie rondTaakAf)
  if (b.schuur.kg > 0) uit.push({ taak: 'afleveren', verplicht: true });
  if (f === 'braak') uit.push({ taak: 'ploegen', verplicht: true });
  else if (f === 'geploegd') { uit.push({ taak: 'zaaien', verplicht: true }); if (vrij && !(b.veld.cult > 0)) uit.push({ taak: 'cultiveren', verplicht: false, vrij: true }); }
  else if (f === 'groeit') {
    if (b.veld.mest <= 0 && groei(b) < 0.85) uit.push({ taak: 'bemesten', verplicht: false });
    if (vrij && !(b.veld.spuit > 0) && groei(b) < 0.9) uit.push({ taak: 'spuiten', verplicht: false, vrij: true });
  } else if (f === 'rijp' && schuurKanOver(b)) uit.push({ taak: 'oogsten', verplicht: true });
  return uit;
}

export const wacht = (b) => (fase(b) === 'groeit' ? { wat: 'groeit', uren: urenTotRijp(b) } : null);

// Eén schuur voor het hele bedrijf (#1476): ligt er nog oogst in, dan gaat die bij de volgende oogst naar de opslag van je erven (eerst thuis), zodat
// twee spelers op twee percelen niet op elkaars levering wachten. Kan alleen als die oogst er helemaal in past.
export const opslagRuimte = (b) => Object.keys(b.bedrijf.erven || {}).reduce((s, id) => s + opslagVrij(b.bedrijf, id), 0);
export const schuurKanOver = (b) => !(b.schuur.kg > 0) || opslagRuimte(b) >= b.schuur.kg;
function schuurNaarOpslag(b) {
  const s = b.schuur;
  if (!(s.kg > 0)) return null;
  const ids = Object.keys(b.bedrijf.erven || {}).sort((x, y) => (x === b.bedrijf.thuis ? -1 : y === b.bedrijf.thuis ? 1 : 0));
  const uit = [];
  for (const id of ids) {
    if (!(s.kg > 0)) break;
    const r = bergOp(b.bedrijf, id, s.gewas, s.kg);
    if (r.ok && r.kg > 0) { s.kg -= r.kg; uit.push({ erf: id, kg: r.kg }); }
  }
  const kg = uit.reduce((n, x) => n + x.kg, 0);
  return kg > 0 ? { gewas: s.gewas, kg, erven: uit } : null;
}

// De volgende taak zonder keuze: de eerste verplichte, anders de eerste mogelijke.
export function volgendeTaak(b) {
  const o = opties(b);
  return (o.find((x) => x.verplicht) || o[0] || {}).taak || null;
}

// De huur per taak volgt de grootte van het perceel, net als de opbrengst en het werk (#1648): een groter veld is een langere huurbeurt.
// ha mag worden meegegeven (de balanssim); anders uit het actieve perceel van het bedrijf.
// Een iets steilere schaal dan de opbrengst: de huurbeurt van een groot veld is zwaarder dan de oogst alleen zou zeggen (balans in scripts/akker_balans_test.mjs).
export const HUUR_SCHAAL = 1.2;
export function huurFactor(b, ha = null) {
  const h = ha != null ? ha : (b && b.bedrijf ? actiefPerceel(b.bedrijf).ha : HA_REF);
  return Math.pow(clamp(h / HA_REF, 0.5, 4), HUUR_SCHAAL);
}
// Wat een taak nu kost: huur van de machine (niets als die van jou is of als je met je eigen trekker werkt: vrij), zaaigoed of mest.
export function kosten(b, taak, gewas = actiefGewas(b), { vrij = false, ha = null } = {}) {
  const t = TAKEN[taak];
  if (!t) return { huur: 0, materiaal: 0, totaal: 0 };
  const m = machineVoor(taak);
  const huur = !vrij && m && b.machines[m] !== 'eigen' ? Math.round(MACHINES[m].huur * huurFactor(b, ha)) : 0;
  const materiaal = taak === 'zaaien' ? (GEWASSEN[gewas] ? GEWASSEN[gewas].zaaigoed : 0) : t.mest;
  return { huur, materiaal, totaal: huur + materiaal };
}

// Is de taak nu toegestaan? { ok } of { ok: false, reden }.
export function magTaak(b, taak, geld = Infinity, { vrij = false } = {}) {
  if (!TAKEN[taak]) return { ok: false, reden: 'Die taak bestaat niet.' };
  if (!opties(b, { vrij }).some((o) => o.taak === taak)) {
    const w = wacht(b);
    return { ok: false, reden: w ? `Het gewas groeit nog ${Math.ceil(w.uren)} uur.` : 'Dat kan nu niet.' };
  }
  const k = kosten(b, taak, actiefGewas(b), { vrij });
  if (k.totaal > geld) return { ok: false, reden: `Je hebt ${euro(k.totaal)} nodig.` };
  return { ok: true, kosten: k };
}

// --- kasboek ---------------------------------------------------------------------

export const boekjaar = (b) => Math.floor(b.uren / BOEKJAAR_UREN) + 1;

// Een bedrag in het kasboek: per boekjaar (met de post) en per veld. omzet en kosten zijn euro's; kg wat er werd geoogst of verkocht.
// `verkocht` is geld uit de verkoop van een machine of perceel: kasstroom, geen omzet (anders lijkt de boerderij winst te maken als je hem leegverkoopt).
export function boek(b, { omzet = 0, kosten: k = 0, veld = null, kg = 0, post = null, verkocht = 0 } = {}) {
  const o = Math.round(omzet), c = Math.round(k), v = Math.round(verkocht);
  if (!(o > 0 || c > 0 || kg > 0 || v > 0)) return;
  const j = boekjaar(b);
  const jr = b.boek.jaren[j] || (b.boek.jaren[j] = { omzet: 0, kosten: 0, posten: {} });
  jr.omzet += o; jr.kosten += c;
  if (v > 0) jr.verkocht = (jr.verkocht || 0) + v;
  if (post && c > 0) jr.posten[post] = (jr.posten[post] || 0) + c;
  for (const oud of Object.keys(b.boek.jaren).map(Number).sort((x, y) => y - x).slice(BOEKJAREN_BEWAARD)) delete b.boek.jaren[oud];
  if (veld && isPerceelId(veld)) {
    const f = b.boek.velden[veld] || (b.boek.velden[veld] = { omzet: 0, kosten: 0, kg: 0 });
    f.omzet += o; f.kosten += c; f.kg += Math.round(kg);
  }
}

// Kosten die bij het bedrijf horen en niet bij een perceel (brandstof, onderhoud, machinehuur): ook in b.totaal.
export function uitgaven(b, bedrag, post, veld = null) {
  const c = Math.round(bedrag);
  if (!(c > 0)) return;
  b.totaal.uitgaven += c;
  boek(b, { kosten: c, post, veld });
}

// --- de bank ----------------------------------------------------------------------

export const schuldBank = (b) => b.boek.lening.schuld;
export const leenRuimte = (b) => Math.max(0, LENING.max - b.boek.lening.schuld);

// Een lening opnemen: het geld komt bij de speler (de aanroeper), de schuld stijgt. { ok, bedrag } of { ok: false, reden }.
export function leen(b, bedrag) {
  const n = Math.round(bedrag);
  if (!(n >= 100)) return { ok: false, reden: 'De bank leent vanaf €100.' };
  if (n > leenRuimte(b)) return { ok: false, reden: `Je kunt nog ${euro(leenRuimte(b))} lenen bij ${LENING.bank}.` };
  const l = b.boek.lening;
  if (l.schuld <= 0) l.tot = b.uren;
  l.schuld += n; l.opgenomen += n;
  return { ok: true, bedrag: n };
}

// Aflossen: hooguit de schuld, hooguit wat je hebt. { ok, bedrag } of { ok: false, reden }.
export function los(b, bedrag, geld) {
  const l = b.boek.lening;
  if (!(l.schuld > 0)) return { ok: false, reden: 'Je hebt geen lening.' };
  const n = Math.min(Math.round(Number.isFinite(bedrag) ? bedrag : 0), l.schuld, Math.floor(Number.isFinite(geld) ? geld : 0));
  if (!(n > 0)) return { ok: false, reden: 'Je hebt te weinig geld om af te lossen.' };
  l.schuld -= n; l.afgelost += n;
  return { ok: true, bedrag: n };
}

// De rente loopt per volle speldag, over de schuld (op rente). Geeft de rente van deze stap.
export function renteTik(b) {
  const l = b.boek.lening;
  if (!(l.schuld > 0)) { l.tot = b.uren; return 0; }
  const dagen = Math.min(400, Math.floor((b.uren - l.tot) / 24));
  if (dagen < 1) return 0;
  let rente = 0;
  for (let i = 0; i < dagen; i++) { const r = Math.ceil(l.schuld * LENING.renteDag); rente += r; l.schuld += r; }
  l.tot += dagen * 24; l.rente += rente;
  boek(b, { kosten: rente, post: 'rente' });
  b.totaal.uitgaven += rente;
  return rente;
}

// De taak is gedaan: fractie 0..1 is hoe netjes het werk was. Verandert de boerderij; geeft wat er te melden valt.
// Betalen doet de aanroeper (boerderijlive.js) met kosten().
// overloop: de vorige oogst in de schuur gaat naar de opslag van je erven (de speler en de loonwerker); personeel (parcelfarm.workField) houdt de schuur zelf apart.
export function rondTaakAf(b, taak, fractie, { gewas = actiefGewas(b), vrij = false, opbrengst = 1, overloop = false } = {}) {
  const f = clamp(Number.isFinite(fractie) ? fractie : 0, 0, 1);
  const v = b.veld;
  const k = kosten(b, taak, gewas, { vrij });
  b.totaal.uitgaven += k.totaal;
  const veldId = b.veldVan;
  boek(b, { kosten: k.huur, post: 'machines' });
  boek(b, { kosten: k.materiaal, post: taak === 'zaaien' ? 'zaaigoed' : 'mest', veld: veldId });
  const log = b.bodemlog[veldId] || (b.bodemlog[veldId] = { u: 0, g: null, h: [] });
  const herstel = (x) => { log.u = Math.max(0, Math.round((log.u - x) * 1000) / 1000); };
  if (taak === 'ploegen') { herstel(0.02); b.veld = { ...nieuwVeld(), fase: 'geploegd', bodem: f }; return { taak, fractie: f }; }
  if (taak === 'cultiveren') {
    if (v.fase !== 'geploegd') return { taak, fractie: 0 };
    v.cult = f;
    return { taak, fractie: f };
  }
  if (taak === 'zaaien') {
    if (!GEWASSEN[gewas]) return { taak, fractie: 0 };
    b.veld = { ...nieuwVeld(), fase: 'gezaaid', gewas, bodem: v.bodem, zaai: f, cult: v.cult, gezaaidOp: b.uren };
    return { taak, fractie: f, gewas };
  }
  if (taak === 'bemesten') { v.mest = f; herstel(0.03); return { taak, fractie: f }; }
  if (taak === 'spuiten') { v.spuit = f; return { taak, fractie: f }; }
  if (taak === 'oogsten') {
    const kg = opbrengstKg(b) * f * (Number.isFinite(opbrengst) && opbrengst > 0 ? opbrengst : 1);   // opbrengst: de karakterbonus (karakterbonus.js), 1 voor wie die niet heeft
    const opgeslagen = overloop ? schuurNaarOpslag(b) : null;                       // de vorige oogst loopt over naar de opslag van je erf
    b.schuur = { gewas: v.gewas, kg: Math.round(kg), kwaliteit: 1, veld: veldId };
    // de grond wordt moe van dezelfde teelt achter elkaar: wisselen van gewas put hem minder uit
    const wissel = rotatieBonus(b, veldId, v.gewas) > 0;      // drie verschillende gewassen achter elkaar: de grond raakt maar half zo moe
    log.u = Math.min(UITPUTTING_MAX, Math.round((log.u + (log.g === v.gewas ? 0.08 : wissel ? 0.02 : 0.04)) * 1000) / 1000);
    log.g = v.gewas;
    log.h = [...(Array.isArray(log.h) ? log.h : []), v.gewas].slice(-2);   // de laatste twee oogsten: de rotatie telt over drie
    b.veld = { ...nieuwVeld(), stoppel: v.gewas };   // het stoppelveld blijft staan tot je ploegt (alleen het beeld: #985)
    b.totaal.oogsten++;
    return { taak, fractie: f, kg: b.schuur.kg, gewas: v.gewas, ...(opgeslagen ? { opgeslagen } : {}) };
  }
  return { taak, fractie: f };
}

// De uitputting van de grond van een perceel (0..0,3) en wat dat de opbrengst kost (factor 0,7..1).
export const uitputting = (b, id = b.veldVan) => (b.bodemlog[id] ? b.bodemlog[id].u : 0);

// De rotatie (#1373): zijn de laatste twee oogsten van dit perceel en het gewas dat nu groeit alle drie verschillend, dan is er een bonus van ROTATIE_BONUS.
export function rotatieBonus(b, id, gewas) {
  const h = b.bodemlog && b.bodemlog[id] && Array.isArray(b.bodemlog[id].h) ? b.bodemlog[id].h : [];
  return h.length >= 2 && gewas && new Set([...h.slice(-2), gewas]).size === 3 ? ROTATIE_BONUS : 0;
}
// Hoe vruchtbaar is de grond van dit perceel? 100 = nooit geoogst, de ondergrens is 70 (uitputting van 0,3).
export const vruchtbaarheid = (b, id = b.veldVan) => Math.round((1 - uitputting(b, id)) * 100);
// Een advies in één zin voor het perceel (leeg als er niets te zeggen valt): wat de grond nodig heeft en welk gewas de rotatie zou belonen.
export function bodemAdvies(b, id = b.veldVan) {
  const log = b.bodemlog && b.bodemlog[id];
  if (!log) return '';
  const h = Array.isArray(log.h) ? log.h : [];
  const naam = (x) => (GEWASSEN[x] ? GEWASSEN[x].naam.toLowerCase() : x);
  if (log.u >= 0.2) return 'De grond is moe: ploegen en bemesten herstellen hem, en een ander gewas put minder uit.';
  if (h.length >= 2 && h[0] !== h[1]) return `Zaai nu niet ${naam(h[0])} of ${naam(h[1])}: drie verschillende gewassen achter elkaar geven ${Math.round(ROTATIE_BONUS * 100)}% meer.`;
  if (h.length >= 1) return `Wissel van gewas: ${naam(h[h.length - 1])} twee keer achter elkaar put de grond twee keer zo hard uit.`;
  return '';
}

// Wat het perceel nu zou opleveren als je het op dit moment oogstte (bij een perfecte oogst): afhankelijk van hoe goed er geploegd,
// gecultiveerd, gezaaid, bemest en gespoten is, van hoe ver de groei is, van de grootte en de bodem van het perceel en van hoe moe de grond is.
export function opbrengstKg(b) {
  const v = b.veld;
  const g = GEWASSEN[v.gewas];
  if (!g) return 0;
  const bodem = 0.6 + 0.4 * v.bodem, zaai = 0.5 + 0.5 * v.zaai, mest = 1 + MEST_BONUS * v.mest;
  const p = actiefPerceel(b.bedrijf);
  const ha = clamp(p.ha / HA_REF, 0.5, 4);
  return g.kgBasis * bodem * zaai * mest * (1 + CULT_BONUS * (v.cult || 0)) * (1 + SPUIT_BONUS * (v.spuit || 0)) * groei(b) * bodemFactor(p.bodem) * ha * (1 - uitputting(b)) * (1 + rotatieBonus(b, b.veldVan, v.gewas));
}

// Het afleveren: de lading wordt verkocht tegen de prijs van het gewas, met de kwaliteit die de rit overleefde (0..1). Geeft het
// bedrag voor de loonfactor van de loopbaan; de schuur is daarna leeg. De kg en het gewas gaan mee terug, zodat
// boerderijlive.js ze aan een leveringscontract kan toevoegen (#492).
export function lever(b, kwaliteit) {
  const s = b.schuur;
  const r = leverVracht(b, s, kwaliteit);
  if (r.kg > 0) b.schuur = { gewas: null, kg: 0, kwaliteit: 1, veld: null };
  return r;
}

// Een vracht (de schuur, of de lading op een aanhanger: { gewas, kg, kwaliteit, veld }) verkopen tegen de dagprijs van de
// speldag van de boerderij (b.uren); de kwaliteit van de lading telt mee. Een onbekend gewas of een rare dag valt terug op de
// basisprijs. De prijs en de dag gaan mee terug voor het scherm.
export function leverVracht(b, vracht, kwaliteit) {
  if (!vracht || !(vracht.kg > 0) || !GEWASSEN[vracht.gewas]) return { bedrag: 0, kg: 0, gewas: null };
  const q = clamp(Number.isFinite(kwaliteit) ? kwaliteit : 0, 0, 1) * clamp(Number.isFinite(vracht.kwaliteit) ? vracht.kwaliteit : 1, 0, 1);
  const dag = dagVan(b.uren);
  const basis = GEWASSEN[vracht.gewas].prijsKg;
  const prijs0 = dagprijs(vracht.gewas, dag) || (basis > 0 ? basis : 0);
  const prijs = prijs0 > 0 ? areaPrice(vracht.gewas, vracht.kg, dag, vracht.veld, prijs0) : 0;   // de streekmarkt van Bezit (bezithooks.js), zonder haak de dagprijs
  if (!(prijs > 0)) return { bedrag: 0, kg: 0, gewas: null };
  const bedrag = Math.round(vracht.kg * prijs * q);
  const r = { bedrag, kg: vracht.kg, gewas: vracht.gewas, kwaliteit: q, prijs, dag };
  boek(b, { omzet: bedrag, veld: vracht.veld, kg: vracht.kg });
  b.totaal.leveringen++;
  b.totaal.omzet += bedrag;
  return r;
}

// Een machine kopen: daarna geen huur meer. { ok, prijs } of { ok: false, reden }.
export function koop(b, machine, geld) {
  const m = MACHINES[machine];
  if (!m) return { ok: false, reden: 'Die machine bestaat niet.' };
  if (b.machines[machine] === 'eigen') return { ok: false, reden: 'Die machine is al van jou.' };
  if (!(geld >= m.koop)) return { ok: false, reden: `Je hebt ${euro(m.koop)} nodig.` };
  b.machines[machine] = 'eigen';
  b.totaal.uitgaven += m.koop;
  boek(b, { kosten: m.koop, post: 'machines' });
  return { ok: true, prijs: m.koop };
}

// Welk gewas bij het volgende zaaien op het perceel waar je werkt (alleen een bekend gewas). Het plan van een ander perceel blijft staan;
// past het gewas niet bij de grond, dan komt de standaard van dat perceel erin.
export function kiesGewas(b, gewas) {
  if (!GEWASSEN[gewas]) return false;
  b.plan[b.bedrijf.actief] = gewasVoor(gewas, actiefPerceel(b.bedrijf).soort);
  return true;
}

// Een snelle blik voor het scherm en de tests. dag en prijzen komen uit de markt (gewasmarkt.js): per gewas de dagprijs van
// vandaag en de trend, zodat het Gewas-tabblad ze kan tonen. Er wordt niets van bewaard.
export function samenvatting(b) {
  const f = fase(b);
  const o = opties(b);
  const dag = dagVan(b.uren);
  return {
    fase: f, gewas: b.veld.gewas, groei: groei(b), urenTotRijp: urenTotRijp(b), schuurKg: b.schuur.kg, schuurGewas: b.schuur.gewas,
    volgende: volgendeTaak(b), opties: o.map((x) => x.taak), eigen: MACHINE_IDS.filter((m) => b.machines[m] === 'eigen'),
    dag, prijzen: Object.fromEntries(GEWAS_IDS.map((id) => [id, markt(id, dag)])),
    winst: b.totaal.omzet - b.totaal.uitgaven, ...b.totaal,
  };
}
