// De keuring van de Samen-spelen-suites van de testbank (#1460, #1474): wat host en gasten logden, als lijst fouten. Puur: geen Electron, geen netwerk.
// Zelfde opzet als boeren_check.mjs (#1476): een fase die zelf niet faalt is nog geen bewijs. Voor deze keuring zei de testbank bij samenqa
// "ALLES OK" zonder één controle op wat de gast zag, en bij bijbaan was een gast met +1 euro al goed. Nu faalt elke suite op elke stap die
// in het spel niet echt gebeurde (de gast stond niet bij de host, zat niet in het voertuig, kreeg niet het volle loon, ...).
// De stappen staan in scripts/coop/coop.page.js; de testbank (scripts/coop/testbank.mjs) roept keurSuite aan. Test: samen_check_test.mjs.
// E = { host: [event], gast: [event], gast2: [event], gast3: [event] }; een event is { type, ...velden }. Een lege lijst is een venster dat niets logde.

const lijst = (E, n) => (Array.isArray(E[n]) ? E[n] : []);
const eerste = (E, n, type, pred = () => true) => lijst(E, n).find((e) => e.type === type && pred(e)) || null;
const alle = (E, n, type) => lijst(E, n).filter((e) => e.type === type);
const kort = (x) => JSON.stringify(x == null ? null : x).slice(0, 200);
const gasten = (E) => ['gast', 'gast2', 'gast3'].filter((n) => lijst(E, n).length);
const SLOT = { host: 0, gast: 1, gast2: 2, gast3: 3 };
// liep deze fase in dit venster? (het programma kan een deel van de fasen kiezen, --fasen)
const liep = (E, n, fase) => lijst(E, n).some((e) => e.type === 'fase' && e.name === fase && e.begin === true);
const faseFouten = (E, fase) => ['host', ...gasten(E)].map((n) => [n, eerste(E, n, 'fase-fout', (e) => e.name === fase)]).filter(([, e]) => e).map(([n, e]) => `${fase}: ${n} faalde: ${e.msg}`);

// ---------------------------------------------------------------- vrij rondlopen (samenqa): elkaar zien, groepswarp, wolf, stad, bushalte, treffer, zitten
const DICHTBIJ = 20; // na een warp staat de gast bij de groep (groepwarp.js zet hem op een paar meter; 20 m laat ruimte voor een vrije plek)

export function keurMensen(E) {
  const f = [];
  const h = eerste(E, 'host', 'qa-mensen-host');
  if (!h) return ['mensen: de host logde niets'];
  if (!h.gast) f.push('mensen: de host heeft geen figuur van de gast');
  if (!((h.roster || []).length >= 2)) f.push('mensen: de spelerslijst van de host heeft geen twee spelers: ' + kort(h.roster));
  const g = eerste(E, 'gast', 'qa-mensen-gast'), gh = eerste(E, 'gast', 'qa-mensen-gast-host');
  if (!g) f.push('mensen: de gast logde niets');
  else if (!g.host || !(g.host.afstand < 8)) f.push('mensen: de gast ziet de host niet naast zich (de host zette hem op 3 m): ' + kort(g.host));
  if (gh && (!gh.companion || !(gh.companion.opHost < 2))) f.push('mensen: de gast tekent de host niet op de plek van de host: ' + kort(gh.companion));
  return f;
}

// Bij de groep komen met B: de host staat ver weg, de gast drukt B en staat daarna bij hem (in zijn eigen beeld en bij de host).
export function keurGroep(E) {
  const f = [];
  const hw = eerste(E, 'host', 'qa-groep-host-weg'), h = eerste(E, 'host', 'qa-groep-host'), g = eerste(E, 'gast', 'qa-groep-gast');
  if (!hw || !h) return ['groep: de host logde niets'];
  if (!g) return ['groep: de gast logde niets'];
  if (!(g.voor > 100)) f.push('groep: de gast stond voor B niet ver van de host (de stap bewijst dan niets): ' + kort(g));
  if (!(g.druk >= 1)) f.push('groep: de gast drukte nooit op B');
  if (!(g.na < 30)) f.push('groep: de gast staat na B niet bij de host: ' + kort(g));
  if (!(h.gastAfstand < 30)) f.push('groep: de host ziet de gast na B niet bij zich: ' + kort(h));
  return f;
}

export function keurWarp(E, { alleenBoot = false } = {}) {
  const f = [];
  if (!alleenBoot) {
    const h11 = eerste(E, 'host', 'qa-warp-m11-host'), g11 = eerste(E, 'gast', 'qa-warp-m11-gast');
    if (!h11) f.push('warp M11: de host logde niets');
    else if (!(h11.gastNa < DICHTBIJ)) f.push('warp M11: de host zette de gast niet bij de groep (placeParty): ' + kort(h11));
    if (!g11) f.push('warp M11: de gast logde niets');
    else {
      if (!(g11.afstandHost < DICHTBIJ)) f.push('warp M11: de gast staat na de warp niet bij de host: ' + kort(g11));
      if (h11 && h11.gastVoor > 50 && !(g11.verplaatst > 50)) f.push('warp M11: de gast is in zijn eigen beeld niet verplaatst: ' + kort(g11));
    }
    const h20 = eerste(E, 'host', 'qa-warp-m20-host'), g20 = eerste(E, 'gast', 'qa-warp-m20-gast');
    if (!h20) f.push('warp M20: de host logde niets');
    else if (!(h20.n >= 1) || !(h20.gastAfstand < DICHTBIJ)) f.push('warp M20: warpGasten zette de gast niet bij de landing: ' + kort(h20));
    if (!g20) f.push('warp M20: de gast logde niets');
    else if (!(g20.afstandHost < DICHTBIJ)) f.push('warp M20: de gast staat na de landing niet bij de host: ' + kort(g20));
  }
  const h06 = eerste(E, 'host', 'qa-warp-m06-host');
  if (!h06) f.push('warp M06: de host logde niets');
  else if (h06.geenBoot) f.push('warp M06: geen boot gevonden of gemaakt (de stap bewijst dan niets)');
  else {
    if (!h06.hostInBoot) f.push('warp M06: de host zat niet in de boot: ' + kort(h06));
    if (!h06.gast || !h06.gast.inBoot) f.push('warp M06: de gast ging niet mee aan boord (gastenMeeAanBoord): ' + kort(h06.gast));
    const g06 = eerste(E, 'gast', 'qa-warp-m06-gast');
    if (!g06 || !g06.inVoertuig) f.push('warp M06: de gast weet niet dat hij in de boot zit: ' + kort(g06));
    const hu = eerste(E, 'host', 'qa-warp-m06-uit-host'), gu = eerste(E, 'gast', 'qa-warp-m06-uit-gast');
    if (!hu || !hu.gastUit) f.push('warp M06: de gast stapte aan wal niet mee uit: ' + kort(hu));
    if (!gu || gu.inVoertuig || gu.zwemt) f.push('warp M06: de gast zit na het aanmeren nog in de boot of zwemt: ' + kort(gu));
  }
  return f;
}

export function keurDier(E) {
  const f = [];
  if (eerste(E, 'host', 'qa-wolf-host', (e) => e.geenGast)) return ['wolf: de host had geen figuur van de gast'];
  const h1 = eerste(E, 'host', 'qa-wolf1-host');
  if (!h1) return ['wolf: de host logde niets'];
  const g1 = eerste(E, 'gast', 'qa-wolf1-gast');
  if (!g1) return ['wolf: de gast logde niets'];
  if (!(g1.wolfGezien >= 1)) f.push('wolf: de gast zag de wolf naast zich niet (EXTRA-bericht): ' + kort(g1));
  // de wolf richt zich op de dichtstbijzijnde speler (de gast): beet hij bij de host, dan verloor de gast zelf gezondheid
  if ((h1.beten | 0) >= 1 && !(g1.hpNa < g1.hpVoor)) f.push('wolf: de wolf beet de gast bij de host, maar de gast verloor geen gezondheid: ' + kort({ beten: h1.beten, gast: g1 }));
  if (!((h1.beten | 0) >= 1) && !(g1.aanvalsstand >= 1)) f.push('wolf: de wolf viel de gast niet aan (geen beet, geen aanvalsstand): ' + kort({ host: h1.verloop, gast: g1 }));
  return f;
}

export function keurStad(E) {
  const h = eerste(E, 'host', 'qa-stad-host');
  if (!h) return ['stad: de host logde niets'];
  if (!h.ev) return ['stad: de host kon geen straatgebeurtenis starten: ' + kort(h.geprobeerd)];
  const g = eerste(E, 'gast', 'qa-stad-gast');
  if (!g) return ['stad: de gast logde niets'];
  if (!((g.straat || []).length >= 1) && !((g.spraak || []).length >= 1)) return ['stad: de gast zag geen rekwisiet en geen tekstballon van de straatgebeurtenis ' + h.ev + ': ' + kort(g)];
  return [];
}

export function keurHalte(E) {
  const h = eerste(E, 'host', 'qa-halte-host');
  if (!h) return ['bushalte: de host logde niets'];
  if (h.geenBus) return ['bushalte: geen lijnbus bij een halte gevonden (de stap bewijst dan niets): ' + kort({ fasen: h.fasen, bussen: (h.bussen || []).length })];
  const g = eerste(E, 'gast', 'qa-halte-gast');
  if (!g) return ['bushalte: de gast logde niets'];
  if (!(g.stilTellen >= 1)) return ['bushalte: de gast zag de bus nooit stilstaan bij de halte: ' + kort((g.verloop || []).slice(0, 6))];
  return [];
}

export function keurTreffer(E) {
  const f = [];
  const h = eerste(E, 'host', 'qa-treffer-host'), g = eerste(E, 'gast', 'qa-treffer-gast');
  if (!h) return ['treffer: de host logde niets'];
  if (!h.auto) return ['treffer: de host vond geen auto om op te schieten'];
  if (!g) return ['treffer: de gast logde niets'];
  if (!(Array.isArray(g.patronen) && g.patronen[1] < g.patronen[0])) f.push('treffer: de gast schoot niet (patronen ' + kort(g.patronen) + ')');
  if (!(h.raakBerichten >= 1)) f.push('treffer: de host stuurde geen raakbevestiging naar de gast');
  if (!g.raakNieuw) f.push('treffer: de gast tekende geen raakstreepjes: ' + kort(g.mark));
  return f;
}

export function keurZit(E) {
  const f = [];
  const h = eerste(E, 'host', 'qa-zit-host');
  if (!h) return ['zitten: de host logde niets'];
  if (h.geenAuto || h.geenGast) return ['zitten: geen auto of geen gast bij de host: ' + kort(h)];
  if (!h.hostIn || !h.gastIn) f.push('zitten: host en gast zitten niet samen in de auto: ' + kort(h));
  const g = eerste(E, 'gast', 'qa-zit-gast');
  if (!g || !g.inVoertuig) f.push('zitten: de gast weet niet dat hij in de auto zit: ' + kort(g));
  const hu = eerste(E, 'host', 'qa-zit-host-uit'), gu = eerste(E, 'gast', 'qa-zit-gast-uit');
  if (!hu || !hu.gastUit || hu.inVeh) f.push('zitten: de gast stapte niet uit: ' + kort(hu));
  if (!gu || gu.inVoertuig) f.push('zitten: de gast zit in zijn eigen beeld nog in de auto: ' + kort(gu));
  return f;
}

// Meerijden met E en het stuur (Y) wisselen (gastrit): gebruikt door samenqa, gastacties en rijden.
export function keurGastrit(E) {
  const f = [];
  const one = (n, t) => eerste(E, n, t);
  const ri = one('host', 'gastrit-host-in'), rw = one('host', 'gastrit-wiel-gegeven'), rg = one('host', 'gastrit-gereden-door-gast'), rt = one('host', 'gastrit-wiel-terug'), rz = one('host', 'gastrit-host-reed-zelf');
  const gi = one('gast', 'gastrit-gast-in'), gw = one('gast', 'gastrit-gast-wiel'), gt = one('gast', 'gastrit-gast-wiel-terug'), gu = one('gast', 'gastrit-gast-uit'), gn = one('gast', 'gastrit-gast-weer-in');
  if (!ri) return ['rit: de host logde niets'];
  if (!ri.host) f.push('rit: de host zat niet in het voertuig: ' + kort(ri));
  if (!gi || !gi.inVoertuig) f.push('rit: de gast stapte niet met E in als passagier: ' + kort(gi));
  const rs = one('host', 'gastrit-host-ziet-gast'); // ingestapt, maar waar? Een gast die in een ander voertuig zit, rijdt niet mee (rijden3: hij stapte in zijn eigen auto ernaast)
  if (rs && !(rs.zit || []).some((z) => Array.isArray(z) && z[0] >= 1)) f.push('rit: de host zag de gast niet in zijn voertuig zitten (stapte de gast ergens anders in?): ' + kort(rs));
  if (!(rw && rw.wielSlot === 1 && gw && gw.wiel && (gw.meldingen || []).some((m) => /geeft je het stuur/.test(m)))) f.push('stuur: de gast kreeg het stuur niet of las er niets over: ' + kort({ rw, gw }));
  if (!(rg && (rg.m > 2 || rg.maxSnelheid > 1.5))) f.push('stuur: het voertuig reed niet op de stick van de gast: ' + kort(rg));
  if (!(gt && !gt.wiel && rt && rt.wielSlot === null)) f.push('stuur: terugdoen met Y werkt niet: ' + kort({ gt, rt }));
  if (!(rz && rz.m > 2)) f.push('stuur: de host reed na het terugnemen zelf niet: ' + kort(rz));
  if (!gu || gu.inVoertuig) f.push('bijrijden: de gast stapte niet uit met E bij stilstand: ' + kort(gu));
  if (!gn || !gn.inVoertuig) f.push('bijrijden: de gast stapte niet weer in met E: ' + kort(gn));
  return f;
}

const SAMENQA = [['qamensen', keurMensen], ['qagroep', keurGroep], ['qawarp', (E) => keurWarp(E)], ['qaboot', (E) => keurWarp(E, { alleenBoot: true })], ['qadier', keurDier], ['qastad', keurStad], ['qahalte', keurHalte], ['qatreffer', keurTreffer], ['qazit', keurZit], ['gastrit', keurGastrit]];
export function keurSamenQa(E) {
  const f = [];
  let n = 0;
  for (const [fase, keur] of SAMENQA) {
    if (!liep(E, 'host', fase) && !liep(E, 'gast', fase)) continue;
    n++;
    f.push(...faseFouten(E, fase), ...keur(E));
  }
  if (!n) f.push('samenqa: er liep geen enkele fase');
  return f;
}

// ---------------------------------------------------------------- samen rijden: elk een eigen auto in hetzelfde gebied (eigenauto)
export function keurEigenAuto(E) {
  const f = [];
  const h = eerste(E, 'host', 'eigenauto-host');
  if (!h) return ['eigen auto: de host logde niets'];
  if (h.geenGast || !(h.autos >= 2)) return ['eigen auto: geen gast of geen twee auto\'s bij de host: ' + kort(h)];
  if (!h.hostIn) f.push('eigen auto: de host zat niet zelf in zijn auto: ' + kort(h));
  const gi = eerste(E, 'gast', 'eigenauto-gast-in');
  if (!gi || !gi.bestuurder) f.push('eigen auto: de gast werd met E geen bestuurder van zijn eigen auto: ' + kort(gi));
  const hr = eerste(E, 'host', 'eigenauto-rijden');
  if (!hr) f.push('eigen auto: de host logde het rijden niet');
  else {
    if (!hr.gastBestuurder) f.push('eigen auto: de host ziet de gast niet als bestuurder van de tweede auto: ' + kort(hr));
    if (!hr.hostBestuurder) f.push('eigen auto: de host zat tijdens het rijden niet achter zijn eigen stuur: ' + kort(hr));
    if (!(hr.hostM > 3)) f.push('eigen auto: de auto van de host reed niet: ' + kort(hr));
    if (!(hr.gastM > 3)) f.push('eigen auto: de auto van de gast reed niet op zijn eigen stick: ' + kort(hr));
    if (!(hr.afstand < 150)) f.push('eigen auto: ze reden niet in hetzelfde gebied (' + hr.afstand + ' m uit elkaar)');
  }
  const gz = eerste(E, 'gast', 'eigenauto-gast-ziet');
  if (!gz || !(gz.hostM > 3)) f.push('eigen auto: de gast zag de host niet rijden: ' + kort(gz));
  const gu = eerste(E, 'gast', 'eigenauto-gast-uit');
  if (!gu || gu.bestuurder || gu.inVoertuig) f.push('eigen auto: de gast stapte niet uit: ' + kort(gu));
  // F3e (#1474): wie in zijn eigen auto rijdt, krijgt geen ster (rijden: 2 van 4 runs 'getuigeDiefstal' door een wachtende bestuurder in de auto)
  const he = eerste(E, 'host', 'eigenauto-host-eind');
  if (he && (he.hostSterren | 0) > 0) f.push('eigen auto: de host kreeg ' + he.hostSterren + ' ster(ren) in zijn eigen auto (' + (he.hostWaarom || '?') + ')');
  if (he && (he.gastSterren | 0) > 0) f.push('eigen auto: de gast kreeg ' + he.gastSterren + ' ster(ren) in zijn eigen auto');
  const leeg = eerste(E, 'host', 'eigenauto-leeg');
  if (leeg && !Number.isFinite(leeg.wachtendeBestuurder)) f.push('eigen auto: de host meldde niet of er iemand in de auto zat: ' + kort(leeg));
  return f;
}

// ---------------------------------------------------------------- een bijbaan samen (samenbaan: taxi; de host rijdt, de gast zegt J en rijdt mee)
// Elke meespeler krijgt het volle loon van de rit (coopbijbaan.js punt 5): de gast evenveel als de basis die de host deelde, de host zijn eigen loon.
export function keurSamenbaan(E) {
  const f = [];
  const st = eerste(E, 'host', 'samenbaan-start');
  if (!st) return ['samenbaan: de host logde geen start'];
  if (!st.gestart) return ['samenbaan: de taxidienst begon niet bij de host: ' + kort(st)];
  if (!st.voertuig) f.push('samenbaan: de taxidienst heeft geen taxi');
  const hi = eerste(E, 'host', 'samenbaan-in');
  if (!hi || !hi.hostIn) f.push('samenbaan: de host zat niet in de taxi: ' + kort(hi));
  const r = eerste(E, 'host', 'samenbaan-rit');
  if (!r) f.push('samenbaan: de host logde de rit niet');
  else {
    if (!r.opgehaald) f.push('samenbaan: de klant stapte niet in (ophalen aan de stoeprand): ' + kort(r));
    if (!(r.rondes >= 1)) f.push('samenbaan: de rit werd niet afgerond (geen ronde): ' + kort(r));
    if (!(r.hostGeld > 0)) f.push('samenbaan: de host kreeg geen loon voor de rit: ' + kort(r));
  }
  for (const n of gasten(E)) {
    const j = eerste(E, n, 'samenbaan-j');
    if (!j) { f.push(`samenbaan: ${n} kreeg geen Meedoen? (geen J)`); continue; }
    const mee = eerste(E, 'host', 'samenbaan-meedoen');
    if (!mee || !(mee.ja || []).includes(SLOT[n])) f.push(`samenbaan: ${n} zei J maar staat bij de host niet als meespeler: ` + kort(mee));
    const gi = eerste(E, n, 'samenbaan-gast-in');
    if (!gi || !gi.inVoertuig) f.push(`samenbaan: ${n} stapte niet met E in de taxi: ` + kort(gi));
    if (hi && !(hi.gastIn || []).includes(SLOT[n])) f.push(`samenbaan: de host ziet ${n} niet in de taxi: ` + kort(hi.gastIn));
    const ge = eerste(E, n, 'samenbaan-gast-eind');
    if (!ge) { f.push(`samenbaan: ${n} logde geen eindstand`); continue; }
    if (!ge.zagBaan) f.push(`samenbaan: ${n} zag de baan (doel of voortgang) nooit`);
    if (r && r.rondes >= 1) {
      if (!(ge.geldWinst > 0)) f.push(`samenbaan: ${n} reed mee maar kreeg geen loon (+${ge.geldWinst})`);
      else if (r.deelBasis > 0 && ge.geldWinst < r.deelBasis) f.push(`samenbaan: ${n} kreeg +${ge.geldWinst}, minder dan het volle loon ${r.deelBasis}`);
    }
  }
  return f;
}

// ---------------------------------------------------------------- bijbanen door een gast (bijbaan, vier, alles)
// rondes: [[starter, baan-id, ronde afronden?], ...] in de volgorde van het programma. Elke meespeler (de starter en wie J zei) krijgt
// het volle loon, dus allemaal hetzelfde bedrag (coopbijbaan.js punt 5); wie niet meedeed niets.
export function keurBijbaan(E, rondes) {
  const f = [];
  for (const [i, [starter, baan, afronden]] of rondes.entries()) {
    const eindVan = (n) => alle(E, n, 'gastbijbaan-eind')[i] || null;
    const eind = eindVan(starter);
    if (!eind || !eind.deelde) f.push(`bijbaan ${baan}: ${starter} startte de baan niet (${kort(eind)})`);
    const begin = alle(E, 'host', 'gastbijbaan-begin')[i];
    if (begin && !begin.spot) f.push(`bijbaan ${baan}: de host vond het startpunt niet`);
    if (alle(E, 'host', 'gastbijbaan-stand').some((e) => e.sideJob && e.sideJob.actief)) f.push(`bijbaan ${baan}: de host kreeg zelf een baan opgedrongen`);
    if (!afronden) continue;
    const bel = alle(E, 'host', 'gastbijbaan-beloning')[i] || alle(E, 'host', 'gastbijbaan-beloning').find((e) => e.id === baan);
    if (!bel || !bel.ok) { f.push(`bijbaan ${baan}: de host kon de ronde niet afronden (${kort(bel)})`); continue; }
    const ja = bel.ja || [];
    const bedragen = [];
    for (const n of gasten(E)) {
      const e = eindVan(n);
      const doetMee = n === starter || ja.includes(SLOT[n]);
      const zeiJ = !!eerste(E, n, 'gastbijbaan-j', (x) => x.uitn && (!x.baan || x.baan === baan));
      if (n !== starter && zeiJ && !ja.includes(SLOT[n])) f.push(`bijbaan ${baan}: ${n} zei J maar staat niet bij de meespelers van de host (${kort(ja)})`);
      if (!e) { f.push(`bijbaan ${baan}: ${n} logde geen eindstand`); continue; }
      if (doetMee && !(e.geldWinst > 0)) f.push(`bijbaan ${baan}: ${n} deed mee maar kreeg geen loon (+${e.geldWinst})`);
      if (doetMee && e.geldWinst > 0) bedragen.push([n, e.geldWinst]);
      if (!doetMee && e.geldWinst > 0) f.push(`bijbaan ${baan}: ${n} deed niet mee maar kreeg +${e.geldWinst}`);
    }
    if (new Set(bedragen.map(([, b]) => b)).size > 1) f.push(`bijbaan ${baan}: de meespelers kregen niet hetzelfde volle loon: ${kort(bedragen)}`);
    const he = eindVan('host');
    if (he && he.geldWinst > 0 && !ja.includes(0)) f.push(`bijbaan ${baan}: de host (zonder J) kreeg geld (+${he.geldWinst})`);
  }
  return f;
}

// ---------------------------------------------------------------- de host valt hard weg (overname, failover)
export function keurOvername(E) {
  const f = [];
  const gs = gasten(E);
  if (!gs.length) return ['overname: geen gasten'];
  const rol = (n) => { const l = alle(E, n, 'gastbijbaan-stand'); return l.length ? l[l.length - 1].rol : null; };
  const hosts = gs.filter((n) => rol(n) === 'host');
  if (hosts.length !== 1) f.push('overname: er moet precies één opvolger host zijn (' + kort(gs.map((n) => [n, rol(n)])) + ')');
  for (const n of gs) if (!hosts.includes(n) && rol(n) !== 'client') f.push(`overname: ${n} is niet bij de nieuwe host (rol ${rol(n)})`);
  for (const n of gs) {
    const l = alle(E, n, 'sample').slice(-6);
    if (!l.some((x) => (x.partners || []).length >= gs.length - 1)) f.push(`overname: ${n} ziet na de overname niet alle medespelers`);
    const x = l[l.length - 1]; const namen = ((x && x.partners) || []).map((p) => p[1]);
    if (namen.length !== new Set(namen).size) f.push(`overname: ${n} ziet een dubbele speler`);
    const st = alle(E, n, 'gastbijbaan-stand'), eerst = st[0], laatst = st[st.length - 1];
    if (eerst && laatst && laatst.geld < eerst.geld) f.push(`overname: ${n} verloor geld (${eerst.geld} -> ${laatst.geld})`);
  }
  // na de overname speelt de groep door: de klok van de opvolger loopt en niemand hangt in een wachtscherm
  for (const n of hosts) {
    const l = alle(E, n, 'sample').filter((x) => Number.isFinite(x.clock)).slice(-8);
    if (l.length >= 2 && !(l[l.length - 1].clock > l[0].clock)) f.push(`overname: de klok van de opvolger ${n} staat stil`);
  }
  for (const n of gs) { const l = alle(E, n, 'sample'); const x = l[l.length - 1]; if (x && (x.hold || x.uiPaused)) f.push(`overname: ${n} hangt aan het eind in een wachtscherm of pauze`); }
  return f;
}

// ---------------------------------------------------------------- winkelen en een rit door een gast (gastacties, #291)
// De wachtkamer zoals de hub hem nu toont (F3x): alleen de opener ziet 'Wachten op spelers…' (multiplayerwizard.js) of de hint van
// playerstatus.startKnop ('minstens twee spelers'); de gast leest 'Wachten tot <naam van de opener> het spel start.' (zijn spelersnaam, niet Tammo).
export const WACHT_ALLEEN = /minstens twee spelers|Wachten op spelers/;
export const WACHT_GAST = /Wacht(en)? tot \S.* het spel start/;
export function keurGastacties(E) {
  const f = [];
  const one = (n, t) => eerste(E, n, t);
  const alleen = one('host', 'start-alleen'), hw = one('host', 'wachtkamer'), hg = one('gast', 'hek-gast'), hgo = one('gast', 'hek-open-gast'), st0 = one('host', 'spel-gestart');
  if (!(alleen && alleen.knop && alleen.uit && WACHT_ALLEEN.test(alleen.tekst))) f.push('wachtkamer: alleen jij: Spel starten moet uit staan met uitleg: ' + kort(alleen));
  else f.push(...keurStartAlleen(E)); // F3z: en de grijze knop zegt waarom (als de run de hint logde)
  if (!(hw && hw.gateKnop && !hw.gateKnopUit && /Spel starten/i.test(hw.tekst))) f.push('wachtkamer: met twee spelers staat Spel starten niet aan: ' + kort(hw && hw.tekst));
  if (!(hg && WACHT_GAST.test(hg.tekst) && !hg.cam)) f.push('wachtkamer: de gast leest niet dat hij wacht tot de opener start: ' + kort(hg && hg.tekst));
  if (!(hgo && st0 && hgo.wall >= st0.wall - 300 && !hgo.menu)) f.push('wachtkamer: het menu van de gast sluit niet op het moment van starten: ' + kort(hgo));
  const wh = alle(E, 'host', 'winkel-host'), wg = one('gast', 'winkel-gast-voor'), wo = one('gast', 'winkel-gast-open'), wi = one('gast', 'winkel-gast-items'), wn = one('gast', 'winkel-gast-na'), wv = one('gast', 'winkel-gast-verboden');
  if (!(wh.length >= 2 && wh.every((e) => !e.fout))) f.push('winkel: de host vond geen winkels: ' + kort(wh.map((e) => e.fout || e.winkel)));
  if (!(wg && wg.near && wg.rol === 'client')) f.push('winkel: de gast staat niet bij een winkel: ' + kort(wg));
  if (!(wo && wo.open)) f.push('winkel: een gast kan met E geen winkel openen: ' + kort(wo));
  if (!(wi && wi.n >= 1)) f.push('winkel: geen artikelen in het menu van de gast: ' + kort(wi));
  if (!(wn && wn.gekocht && wn.gekocht.uitgegeven > 0 && wg && wn.money < wg.money)) f.push('winkel: de gast kocht niets of zijn geld daalde niet: ' + kort({ wg, wn }));
  if (!(wn && wn.save && wn.save.money === wn.money)) f.push('winkel: de aankoop staat niet in de eigen save van de gast: ' + kort(wn && wn.save));
  if (!(wv && !wv.open && (wv.meldingen || []).some((m) => /alleen in je eigen spel/.test(m)))) f.push('winkel: bij een wapenwinkel of autodealer hoort een melding en geen menu: ' + kort(wv));
  f.push(...keurGastrit(E));
  return f;
}

// ---------------------------------------------------------------- bus en trein met een echte gast (ovgast, F3z)
// De wachtkamer met alleen de opener: de grijze Spel starten zegt waarom (de hint van playerstatus.startKnop staat in de hub, F3z).
// Oudere runs logden de hint nog niet (veld ontbreekt): dan alleen de tekstcontrole van keurGastacties.
export const START_HINT = /minstens twee spelers/;
export function keurStartAlleen(E) {
  const a = eerste(E, 'host', 'start-alleen');
  if (!a) return ['wachtkamer: de host logde de wachtkamer met alleen hem niet'];
  if (!(a.knop && a.uit)) return ['wachtkamer: alleen jij: Spel starten moet er grijs staan: ' + kort(a)];
  if (a.hint === undefined) return [];
  return START_HINT.test(a.hint || '') ? [] : ['wachtkamer: de grijze Spel starten zegt niet waarom (geen hint met minstens twee spelers): ' + kort({ hint: a.hint, tekst: a.tekst })];
}

// De lijnbus: de gast zegt J, stapt in, wordt hulpje, valideert de kaartjes (E) en doet de deuren (O) bij twee haltes, krijgt het haltegeld en stapt uit.
const ovStap = (lijst, re) => Array.isArray(lijst) && lijst.some((m) => typeof m === 'string' && re.test(m));
export function keurOvBus(E) {
  const f = [];
  const st = eerste(E, 'host', 'ovbus-start');
  if (!st) return ['bus: de host logde geen start'];
  if (!st.gestart || !st.bus) return ['bus: de Streekbus begon niet bij de host: ' + kort(st)];
  const hi = eerste(E, 'host', 'ovbus-in'), gj = eerste(E, 'gast', 'ovbus-j'), gi = eerste(E, 'gast', 'ovbus-gast-in');
  if (!gj) f.push('bus: de gast kreeg geen Meedoen? (geen J)');
  if (!hi || !hi.hostIn) f.push('bus: de host zat niet in de bus: ' + kort(hi));
  if (!gi || !gi.inVoertuig) return [...f, 'bus: de gast stapte niet met E in de bus: ' + kort(gi)];
  if (!hi || !hi.gastIn) f.push('bus: de host ziet de gast niet in de bus: ' + kort(hi));
  if (!hi || hi.rol !== 'hulpje' || !(hi.deelnemers || []).includes(1)) f.push('bus: de gast doet niet mee als hulpje (rol ' + (hi && hi.rol) + '): ' + kort(hi));
  if (!/hulpje/.test(gi.rol || '')) f.push('bus: de gast las niet dat hij hulpje is: ' + kort(gi.meldingen));
  const h1 = eerste(E, 'host', 'ovbus-halte1'), g1 = eerste(E, 'gast', 'ovbus-gast-halte1');
  if (!g1 || !ovStap(g1.valideer, /Kaartje gevalideerd/)) f.push('bus: de gast valideerde bij de eerste halte geen kaartje met E: ' + kort(g1));
  if (!h1 || !(h1.gevalideerd >= 1) || h1.wacht !== 0) f.push('bus: bij de host zijn de kaartjes van de eerste halte niet allemaal gevalideerd: ' + kort(h1));
  if (!g1 || !/Deuren open/.test(g1.deuren[0] || '') || !/Deuren dicht/.test(g1.deuren[1] || '')) f.push('bus: de deuren gingen met O van de gast niet open en dicht: ' + kort(g1 && g1.deuren));
  if (!h1 || !(h1.deuren || []).some((d) => d[0] === 'open')) f.push('bus: de host zag de deuren niet opengaan: ' + kort(h1 && h1.deuren));
  const w = eerste(E, 'host', 'ovbus-weg');
  if (!w || !(w.snelheid > 3) || !w.gastIn) f.push('bus: de bus reed niet weg met de gast erin: ' + kort(w));
  const gr = eerste(E, 'gast', 'ovbus-gast-rit');
  if (!gr || !gr.bleefIn || !(gr.maxM > 30)) f.push('bus: de gast reed niet mee naar de volgende halte: ' + kort(gr));
  const h2a = eerste(E, 'host', 'ovbus-halte2-aan'), h2 = eerste(E, 'host', 'ovbus-halte2'), g2 = eerste(E, 'gast', 'ovbus-gast-halte2');
  if (!h2a || h2a.fase !== 'dwell') f.push('bus: de bus stopte niet bij de volgende halte: ' + kort(h2a));
  const eind = !!(h2 && h2.eindhalte); // een lijn met twee haltes: de tweede is de eindhalte (deuren open, iedereen eruit, de dienst betaalt)
  if (!g2 || !/Deuren open/.test(g2.deuren[0] || '') || (!eind && !/Deuren dicht/.test(g2.deuren[1] || ''))) f.push('bus: bij de tweede halte gingen de deuren niet ' + (eind ? 'open' : 'open en dicht') + ' met O: ' + kort(g2 && g2.deuren));
  if (!h2 || (eind ? !h2.klaar : h2.fase !== 'drive')) f.push('bus: ' + (eind ? 'de dienst werd bij de eindhalte niet afgerond: ' : 'de bus vertrok niet van de tweede halte: ') + kort(h2));
  if (!h2 || !(h2.deel || []).some((d) => d.bedrag > 0 && (d.slots || []).includes(1))) f.push('bus: de halte betaalde de gast geen deel (coopDeel): ' + kort(h2 && h2.deel));
  const ge = eerste(E, 'gast', 'ovbus-gast-eind');
  if (!g2 || !(g2.haltePlus > 0 || (eind && ge && ge.geldWinst > 0))) f.push('bus: de gast kreeg bij de halte geen geld: ' + kort({ g2, eind: ge && ge.geldWinst }));
  const hu = eerste(E, 'host', 'ovbus-uit'), gu = eerste(E, 'gast', 'ovbus-gast-uit');
  if (!gu || gu.inVoertuig) f.push('bus: de gast stapte niet uit met E bij stilstand: ' + kort(gu));
  if (!hu || !hu.gastUit || !(hu.afstand < 10)) f.push('bus: de host ziet de gast niet naast de bus staan: ' + kort(hu));
  return f;
}

// De trein: de host is machinist, de gast stapt met E in (conducteur of passagier), rijdt één station mee en stapt daar bij stilstand uit.
export function keurOvTrein(E) {
  const f = [];
  const st = eerste(E, 'host', 'ovtrein-start');
  if (!st) return ['trein: de host logde geen start'];
  if (!st.trein || !st.ingestapt) return ['trein: de host vond geen stilstaande trein of stapte niet in: ' + kort(st)];
  const hi = eerste(E, 'host', 'ovtrein-in'), gi = eerste(E, 'gast', 'ovtrein-gast-in');
  if (!gi || !gi.aan) return ['trein: de gast stapte niet met E in de trein van de host: ' + kort(gi)];
  if (!hi || !['conducteur', 'passagier'].includes(hi.rol)) f.push('trein: de host heeft de gast niet in de crew: ' + kort(hi));
  if (hi && !(hi.opWagen < 20)) f.push('trein: de host zet de gast niet op de wagen (' + hi.opWagen + ' m)');
  if (!['conducteur', 'passagier'].includes(gi.rol)) f.push('trein: de gast kent zijn rol niet: ' + kort(gi));
  const r = eerste(E, 'host', 'ovtrein-rit'), gr = eerste(E, 'gast', 'ovtrein-gast-rit');
  if (!r || !r.station) f.push('trein: geen volgend station op de lijn: ' + kort(r));
  else {
    if (!(r.gastM > 100)) f.push('trein: de gast reed bij de host niet mee naar het volgende station (' + r.gastM + ' m)');
    if (!(r.opWagen < 20) || !r.rolNu) f.push('trein: de gast staat bij het station niet meer op de wagen: ' + kort(r));
  }
  if (!gr || !gr.bleefIn || !(gr.maxM > 100)) f.push('trein: de gast reed in zijn eigen beeld niet mee: ' + kort(gr));
  const hu = eerste(E, 'host', 'ovtrein-uit'), gu = eerste(E, 'gast', 'ovtrein-gast-uit');
  if (!gu || gu.aan) f.push('trein: de gast stapte bij stilstand niet uit met E: ' + kort(gu));
  if (!hu || !hu.gastUit || !(hu.naastWagen < 12) || hu.water) f.push('trein: de gast staat na het uitstappen niet naast de wagen: ' + kort(hu));
  f.push(...keurTreinBeeld(E));
  return f;
}

// F4e (#1460): de camera van de gast in de trein en zijn figuur in de wagen. Eerst stond de camera van de gast tegen de
// buitenkant van het rijtuig en was de gast nooit in de trein te zien (zijn lichaam stond op de grond onder de vloer).
export function keurTreinBeeld(E) {
  const f = [];
  const cams = lijst(E, 'gast').filter((e) => e.type === 'ovtrein-gast-cam');
  const binnen = cams.find((e) => e.stand === 'binnen');
  if (!binnen) f.push('treinbeeld: de gast logde zijn camera in de trein niet');
  else {
    if (!binnen.cam || !binnen.binnen || !binnen.oog) f.push('treinbeeld: de gast heeft in de trein geen camera binnen: ' + kort(binnen));
    else if (!(Math.abs(binnen.lz) < 1.0) || !(Math.abs(binnen.lx) < binnen.half)) f.push('treinbeeld: het oog van de gast staat niet binnen de romp: ' + kort(binnen));
    else if (!(binnen.boven > 1.3 && binnen.boven < 2.0)) f.push('treinbeeld: het oog van de gast staat niet op ooghoogte boven de vloer: ' + kort(binnen));
  }
  const buiten = cams.find((e) => e.stand === 'buiten'), terug = cams.find((e) => e.stand === 'terug');
  if (buiten && (!buiten.cam || buiten.binnen || buiten.oog)) f.push('treinbeeld: C geeft de gast geen camera van buiten: ' + kort(buiten));
  if (terug && (!terug.binnen || !terug.oog)) f.push('treinbeeld: C nog eens zet de camera niet weer binnen: ' + kort(terug));
  const rit = cams.find((e) => e.stand === 'rit');
  if (rit && (!rit.binnen || !(Math.abs(rit.lz) < 1.0) || !(Math.abs(rit.lx) < rit.half))) f.push('treinbeeld: tijdens de rit staat de camera van de gast niet in de wagen: ' + kort(rit));
  const ziet = eerste(E, 'host', 'ovtrein-host-ziet');
  if (!ziet) f.push('treinbeeld: de host keek niet in de wagen');
  else {
    if (!ziet.gangpad) f.push('treinbeeld: de figuur van de gast staat bij de host niet in het gangpad: ' + kort(ziet));
    if (!(Math.abs(ziet.z - ziet.vloer) < 0.2)) f.push('treinbeeld: de figuur van de gast staat bij de host niet op de vloer van de wagen: ' + kort(ziet));
    if (ziet.wagen !== ziet.cabineWagen) f.push('treinbeeld: de eerste gast staat niet in de wagen van de cabine: ' + kort(ziet));
    if (!ziet.loopt || !(ziet.inBeeldGraden <= 35)) f.push('treinbeeld: de host ziet de gast niet als hij in de wagen opstaat: ' + kort(ziet));
  }
  return f;
}

// ---------------------------------------------------------------- een echte treinrit met gasten (treinrit, F4n)
// De host rijdt als machinist echt van Groningen naar Zuidhorn (geen verplaatsing langs het spoor zoals in ovgast). Gast 1 staat in
// het cabinerijtuig, gast 2 in het rijtuig erachter (geen motorwagen); beide blijven de hele rit in hun wagen, zonder sprongen van
// de figuur of de camera; het vertrekbord van het perron ligt niet over hun beeld; in Zuidhorn stappen ze bij stilstand uit.
export const TREINRIT_MIN_M = 9000;   // m: Groningen - Zuidhorn is ruim 10 km over het spoor
export const TREINRIT_PERRON_M = 40;  // m: zo dicht bij de halte staat de trein stil
export const TREINRIT_DRIFT_M = 0.25; // m: zoveel mag een figuur of oog per beeld in zijn wagen verschuiven (snapshot-ruis); meer is een schok
export const TREINRIT_SPRONG_MAX = 3; // beelden waarin de camera verder sprong dan de trein kon rijden (een laadhaper telt soms één keer)
export function keurTreinRit(E) {
  const f = [];
  const st = eerste(E, 'host', 'treinrit-start');
  if (!st) return ['treinrit: de host logde geen start'];
  if (!st.trein || !st.ingestapt) return ['treinrit: geen trein van ' + (st.van || 'Groningen') + ' naar ' + (st.naar || 'Zuidhorn') + ' of de host stapte niet in: ' + kort(st)];
  const dst = eerste(E, 'host', 'treinrit-dienst'); // de dienst start na het instappen
  if (!(dst ? dst.dienst : st.dienst)) f.push('treinrit: de host rijdt geen dienst (zoals het stationsmenu): ' + kort(st));
  if (!(st.afstand >= TREINRIT_MIN_M)) f.push('treinrit: de lijn is korter dan een echte rit naar Zuidhorn: ' + kort(st));
  const gs = gasten(E);
  if (!gs.length) return [...f, 'treinrit: geen gast in de run'];
  const hi = eerste(E, 'host', 'treinrit-in');
  if (!hi) return [...f, 'treinrit: de host logde de instap niet'];
  const wagenVan = {};
  for (const n of gs) {
    const slot = SLOT[n], gi = eerste(E, n, 'treinrit-gast-in');
    if (!gi || !gi.aan) { f.push(`treinrit: ${n} stapte niet met E in de trein van de host: ` + kort(gi)); continue; }
    if (gi.bord) f.push(`treinrit: ${n} heeft in de trein het vertrekbord van het perron over zijn beeld`);
    const fig = (hi.figuren || []).find((x) => x.slot === slot);
    if (!fig || !fig.rol) { f.push(`treinrit: de host heeft ${n} niet in de crew: ` + kort(fig)); continue; }
    if (fig.soortWagen !== 'car' || !fig.gangpad) f.push(`treinrit: ${n} staat bij de host niet in het gangpad van een rijtuig: ` + kort(fig));
    if (!(Math.abs(fig.z - fig.vloer) < 0.2)) f.push(`treinrit: ${n} staat bij de host niet op de vloer van zijn wagen: ` + kort(fig));
    wagenVan[n] = fig.wagen;
    if (slot === 1 && fig.wagen !== hi.cabineWagen) f.push('treinrit: gast 1 staat niet in het cabinerijtuig: ' + kort(fig));
    if (gi.cam && (!gi.cam.binnen || gi.cam.wagen !== fig.wagen)) f.push(`treinrit: de camera van ${n} staat niet binnen in zijn eigen wagen: ` + kort({ cam: gi.cam, wagen: fig.wagen }));
  }
  if (wagenVan.gast != null && wagenVan.gast2 != null && wagenVan.gast === wagenVan.gast2) f.push('treinrit: gast 2 staat in dezelfde wagen als gast 1 (hoort in het rijtuig erachter)');
  const ziet = eerste(E, 'host', 'treinrit-host-ziet');
  for (const n of gs) {
    const z = ziet && (ziet.zie || []).find((x) => x.slot === SLOT[n]);
    if (!z) { f.push(`treinrit: de host keek ${n} niet aan in de wagen`); continue; }
    if (!z.loopt || !(z.inBeeldGraden <= 35) || !(z.afstand < 12)) f.push(`treinrit: de host ziet ${n} niet in zijn wagen als hij erheen loopt: ` + kort(z));
  }
  const r = eerste(E, 'host', 'treinrit-rit');
  if (!r) return [...f, 'treinrit: de host logde de rit niet'];
  if (!(r.meters >= TREINRIT_MIN_M)) f.push('treinrit: de trein reed geen echte rit naar Zuidhorn (' + r.meters + ' m)');
  if (!r.stil || !(Math.abs(r.totPerron) <= TREINRIT_PERRON_M)) f.push('treinrit: de trein stond niet stil bij het perron van Zuidhorn: ' + kort({ stil: r.stil, totPerron: r.totPerron }));
  if (!(r.vMax > 10)) f.push('treinrit: de trein reed niet op snelheid (' + r.vMax + ' m/s)');
  if (r.bordRit > 0) f.push('treinrit: de host had tijdens de rit het vertrekbord in beeld (' + r.bordRit + ' keer)');
  for (const n of gs) {
    const fs = (r.figuren || {})['s' + SLOT[n]];
    if (!fs) { f.push(`treinrit: de host volgde de figuur van ${n} niet tijdens de rit`); continue; }
    if (fs.uit > 0) f.push(`treinrit: ${n} viel tijdens de rit uit de crew (${fs.uit} keer)`);
    if (fs.wagens.length !== 1) f.push(`treinrit: de figuur van ${n} wisselde tijdens de rit van wagen bij de host: ` + kort(fs.wagens));
    if (!(fs.maxDrift <= TREINRIT_DRIFT_M)) f.push(`treinrit: de figuur van ${n} schokt bij de host in zijn wagen (${fs.maxDrift} m in één stap)`);
    if (!(fs.maxZ < 0.2)) f.push(`treinrit: de figuur van ${n} staat bij de host niet op de vloer tijdens de rit (${fs.maxZ} m)`);
  }
  for (const n of gs) {
    const slot = SLOT[n], gr = eerste(E, n, 'treinrit-gast-rit');
    if (!gr) { f.push(`treinrit: ${n} logde de rit niet`); continue; }
    if (!gr.bleefIn || gr.meting.uitTrein > 0) f.push(`treinrit: ${n} bleef niet de hele rit in de trein: ` + kort({ bleefIn: gr.bleefIn, uitTrein: gr.meting.uitTrein }));
    if (!(gr.maxM >= TREINRIT_MIN_M - 1500)) f.push(`treinrit: ${n} reed in zijn eigen beeld niet mee naar Zuidhorn (${gr.maxM} m)`);
    const m = gr.meting || {};
    if (!(m.n > 100)) f.push(`treinrit: ${n} mat te weinig beelden tijdens de rit: ` + kort(m));
    if (m.geenCam > 0) f.push(`treinrit: ${n} had tijdens de rit ${m.geenCam} beelden zonder treincamera`);
    if (m.buitenRomp > 0) f.push(`treinrit: de camera van ${n} stond binnen ${m.buitenRomp} beelden buiten de romp`);
    if (!(m.maxOogDrift <= 0.05)) f.push(`treinrit: het oog van ${n} verschoof in zijn wagen (${m.maxOogDrift} m in één beeld)`);
    if (!(m.maxLijfDrift <= TREINRIT_DRIFT_M)) f.push(`treinrit: de eigen figuur van ${n} schokt in zijn wagen (${m.maxLijfDrift} m in één beeld)`);
    if (!(m.maxCamDrift <= TREINRIT_DRIFT_M)) f.push(`treinrit: de camera binnen van ${n} schokt in de wagen (${m.maxCamDrift} m in één beeld)`);
    if (m.sprongen > TREINRIT_SPRONG_MAX) f.push(`treinrit: de camera van ${n} sprong ${m.sprongen} keer verder dan de trein reed (max ${m.maxSprong} m)`);
    if (m.wagenWissel > 2) f.push(`treinrit: de camera van ${n} wisselde ${m.wagenWissel} keer van wagen`); // C buiten en terug: twee wissels van stand
    const cams = alle(E, n, 'treinrit-gast-cam');
    const bp = cams.find((e) => e.stand === 'buiten-perron'), br = cams.find((e) => e.stand === 'buiten-rit'), tg = cams.find((e) => e.stand === 'terug');
    if (!bp || !bp.cam || bp.binnen || bp.oog) f.push(`treinrit: C op het perron geeft ${n} geen camera van buiten: ` + kort(bp));
    else if (bp.bord) f.push(`treinrit: het vertrekbord ligt over de buitencamera (C) van ${n} op het perron`);
    if (br && (!br.cam || br.binnen)) f.push(`treinrit: C tijdens de rit geeft ${n} geen camera van buiten: ` + kort(br));
    if (tg && (!tg.binnen || !tg.oog)) f.push(`treinrit: C nog eens zet de camera van ${n} niet weer binnen: ` + kort(tg));
    const ritCam = cams.find((e) => e.stand === 'rit');
    if (ritCam && (!ritCam.binnen || !(Math.abs(ritCam.lz) < 1.0) || !(ritCam.boven > 1.3 && ritCam.boven < 2.0))) f.push(`treinrit: tijdens de rit staat het oog van ${n} niet in het gangpad op ooghoogte: ` + kort(ritCam));
    const gu = eerste(E, n, 'treinrit-gast-uit');
    if (!gu || gu.aan) f.push(`treinrit: ${n} stapte in Zuidhorn niet uit met E: ` + kort(gu));
    else if (!(gu.totZuidhorn < 150) || gu.water) f.push(`treinrit: ${n} staat na het uitstappen niet op het perron van Zuidhorn: ` + kort(gu));
    void slot;
  }
  const hu = eerste(E, 'host', 'treinrit-uit');
  for (const n of gs) {
    const u = hu && (hu.gasten || []).find((x) => x.slot === SLOT[n]);
    if (!u || !u.uit || !(u.naastWagen < 12) || u.water) f.push(`treinrit: de host ziet ${n} na het uitstappen niet naast de trein: ` + kort(u));
  }
  return f;
}

// De wachtkamer op 1920x1080 (F4n): bij scrollen schoof de regel "Spelers (3 van 8)" naast en onder de plakkende kamercode door.
// De host scrolt de wachtkamer en kijkt (elementFromPoint) of de regel op de hoogte van de code nog te zien is. Oudere runs: niets.
export function keurWachtkamerScroll(E) {
  const ms = alle(E, 'host', 'wachtkamer-scroll');
  if (!ms.length) return [];
  const f = [];
  const gemeten = ms.filter((w) => w.gevonden && w.gevonden.code && w.gevonden.regel);
  if (!gemeten.length) return ['wachtkamer: in geen enkele meting de code en de regel Spelers (n van m) gevonden: ' + kort(ms.map((w) => [w.waar, w.gevonden, w.fout]))];
  for (const w of gemeten) {
    // een code die niet plakt (de stappen van de wizard: position static, de wachtkamer past zonder scrollen) kan niet over de regel schuiven
    if (!(w.max > 0) && w.gevonden.plakt === 'sticky') { f.push(`wachtkamer (${w.waar || '?'}): scrolde niet (de meting bewijst dan niets): ` + kort({ venster: w.venster, max: w.max })); continue; }
    const door = (w.res || []).filter((x) => x.door > 0);
    if (door.length) f.push(`wachtkamer (${w.waar || '?'}): bij scrollen staat de regel Spelers (n van m) naast of onder de plakkende kamercode: ` + kort(door));
  }
  return f;
}

// ---------------------------------------------------------------- de radio in een gedeeld voertuig (samenradio, F4j)
// Beide vensters loggen elke wissel ('radio-st': zender, aan/uit, zenderkaart, met de wandklok); de host logt zijn stappen ('radio-stap').
// Op dezelfde machine is de wandklok gedeeld: zo ligt wat de meerijder zag naast wat de bestuurder deed.
export const RADIO_VOLG_MIN_S = 1.0;  // de keuze gaat pas 1,6 s na de laatste tik over het net (radiocard.js SHARE_SETTLE_S); de stap logt ~0,4 s na de tik
export const RADIO_VOLG_MAX_S = 10.0; // 1,6 s rust in speltijd + hooguit één tik tot de groepscontrole + net en beeld; op de wandklok, en met twee vensters
// op één machine loopt het spel op 4 tot 12 fps (samenradio radio4), waar de speltijd per frame begrensd is: 1,6 s speltijd is dan tot 6 s wandklok
export const RADIO_KAART = /de bestuurder kiest/;
export const RADIO_MEERIJDER = /De bestuurder kiest de zender/;
const radioSt = (E, n) => alle(E, n, 'radio-st').filter((e) => Number.isFinite(e.wall)).sort((a, b) => a.wall - b.wall);
const radioStap = (E, n, stap) => eerste(E, n, 'radio-stap', (e) => e.stap === stap);
// de stand van een venster op een moment (de laatste wissel ervoor)
const radioOp = (st, t) => { let x = null; for (const e of st) { if (e.wall <= t) x = e; else break; } return x; };
// wanneer kwam venster n na moment t op zender id (null: niet binnen max s)
const radioVolgt = (st, t, id, max = RADIO_VOLG_MAX_S) => { const x = radioOp(st, t); if (x && x.st === id && x.wall <= t) return 0; const e = st.find((q) => q.wall > t && q.wall <= t + max * 1000 && q.st === id); return e ? (e.wall - t) / 1000 : null; };
const radioKaartBinnen = (st, t, s, re = RADIO_KAART) => st.some((e) => e.wall >= t && e.wall <= t + s * 1000 && e.kaart && re.test(e.kaart.boven || '') && e.kaart.naam);

export function keurSamenRadio(E) {
  const f = [];
  const hi = eerste(E, 'host', 'radio-host-in'), hz = eerste(E, 'host', 'radio-host-ziet-gast'), gi = eerste(E, 'gast', 'radio-gast-in');
  if (!hi) return ['radio: de host logde niets'];
  if (!hi.in) return ['radio: de host zat niet in een voertuig: ' + kort(hi)];
  if (!gi || !gi.inV) return ['radio: de gast stapte niet in bij de host: ' + kort(gi)];
  if (!hz || !hz.gastIn) f.push('radio: de host ziet de gast niet in zijn voertuig: ' + kort(hz));
  if (!hi.on) f.push('radio: de radio van de host stond niet aan bij het instappen');
  const H = radioSt(E, 'host'), G = radioSt(E, 'gast');
  if (!G.length) return [...f, 'radio: de gast logde zijn radio niet'];
  // de bestuurder kiest (N, snel doortikken, Alt+N, het wiel): de meerijder volgt na de rust, met de kaart "de bestuurder kiest"
  for (const naam of ['n', 'doortikken', 'alt', 'wiel']) {
    const s = radioStap(E, 'host', naam);
    if (!s) { f.push(`radio ${naam}: de host logde de stap niet`); continue; }
    if (!s.st || s.st === s.voor) { f.push(`radio ${naam}: de zender van de bestuurder wisselde niet: ` + kort(s)); continue; }
    const d = radioVolgt(G, s.wall, s.st);
    if (d == null) f.push(`radio ${naam}: de meerijder kreeg ${s.st} niet binnen ${RADIO_VOLG_MAX_S} s: ` + kort(G.filter((e) => e.wall >= s.wall - 500 && e.wall <= s.wall + 6000).map((e) => e.st)));
    else if (d < RADIO_VOLG_MIN_S) f.push(`radio ${naam}: de meerijder wisselde al na ${d.toFixed(1)} s (de keuze hoort pas na de laatste tik te komen)`);
    if (!radioKaartBinnen(G, s.wall, RADIO_VOLG_MAX_S + 2)) f.push(`radio ${naam}: de meerijder zag geen zenderkaart met "de bestuurder kiest"`);
    if (naam === 'doortikken') {
      const tussen = (s.tussen || []).slice(0, -1).filter((id) => id !== s.st);
      // tot de volgende stap van de host (Alt+N): wat de meerijder daarna hoort, is die keuze (samenradio radio6), geen tussenzender
      const na = eerste(E, 'host', 'radio-stap', (e) => e.wall > s.wall), eind = Math.min(s.wall + RADIO_VOLG_MAX_S * 1000, na ? na.wall : Infinity);
      const gezien = [...new Set(G.filter((e) => e.wall >= s.wall - 2500 && e.wall <= eind).map((e) => e.st))].filter((id) => id !== s.voor && id !== s.st);
      const hing = gezien.filter((id) => tussen.includes(id));
      if (hing.length) f.push('radio doortikken: de meerijder kreeg een tussenzender: ' + kort(hing));
    }
    if (naam === 'wiel') {
      if (!s.open) f.push('radio wiel: N vasthouden opende het zenderwiel niet: ' + kort(s));
      if (!(s.slow === 1)) f.push('radio wiel: achter het wiel vertraagde de wereld in een sessie (' + s.slow + ')');
    }
  }
  // de N van de meerijder wisselt niet (kort, Alt, vasthouden) en zegt waarom
  for (const naam of ['gast-n', 'gast-alt', 'gast-wiel']) {
    const s = radioStap(E, 'gast', naam);
    if (!s) { f.push(`radio ${naam}: de gast logde de stap niet`); continue; }
    if (s.st !== s.voor) f.push(`radio ${naam}: de N van de meerijder wisselde de zender (${s.voor} -> ${s.st})`);
    if (naam === 'gast-wiel' && s.open) f.push('radio gast-wiel: het zenderwiel ging open bij de meerijder');
    if (!(s.meldingen || []).some((m) => RADIO_MEERIJDER.test(m))) f.push(`radio ${naam}: de meerijder las niet dat de bestuurder kiest: ` + kort(s.meldingen));
  }
  // aan of uit is per speler: Shift+N bij de gast zet alleen zijn radio uit; een keuze van de bestuurder zet hem niet aan
  const gu = radioStap(E, 'gast', 'gast-uit'), ga = radioStap(E, 'gast', 'gast-aan'), hn = radioStap(E, 'host', 'n-gast-uit');
  if (!gu || !ga) f.push('radio aan/uit: de gast logde Shift+N niet');
  else {
    if (gu.on !== false) f.push('radio aan/uit: Shift+N zette de radio van de gast niet uit: ' + kort(gu));
    if (H.some((e) => e.wall > gu.wall && e.wall < ga.wall && e.on === false) || (radioOp(H, gu.wall + 500) || {}).on === false) f.push('radio aan/uit: Shift+N van de gast zette ook de radio van de host uit');
    if (hn && G.some((e) => e.wall > hn.wall && e.wall < ga.wall - 600 && e.on)) f.push('radio aan/uit: een keuze van de bestuurder zette de uitgezette radio van de gast aan');
    if (ga.on !== true) f.push('radio aan/uit: Shift+N zette de radio van de gast niet weer aan: ' + kort(ga));
    else if (hn && hn.st) { const d = radioVolgt(G, ga.wall, hn.st, 4); if (d == null) f.push(`radio aan/uit: de gast zette zijn radio weer aan maar volgt de bestuurder niet (${hn.st}): ` + kort(radioOp(G, ga.wall + 4000))); }
  }
  const hu = radioStap(E, 'host', 'host-uit'), ha = radioStap(E, 'host', 'host-aan');
  if (!hu || !ha) f.push('radio aan/uit: de host logde Shift+N niet');
  else {
    if (hu.on !== false) f.push('radio aan/uit: Shift+N zette de radio van de host niet uit');
    if (G.some((e) => e.wall > hu.wall && e.wall < ha.wall && e.on === false)) f.push('radio aan/uit: Shift+N van de host zette ook de radio van de gast uit');
    if (ha.on !== true) f.push('radio aan/uit: Shift+N zette de radio van de host niet weer aan');
  }
  // wissel van bestuurder: de gast krijgt het stuur en kiest; de host (nu meerijder) volgt en kan zelf niet wisselen
  const sg = radioStap(E, 'host', 'stuur-gast'), gb = radioStap(E, 'gast', 'gast-bestuurder-n'), hm = radioStap(E, 'host', 'n-host-meerijder');
  if (!sg || sg.wiel !== 1) f.push('radio bestuurderswissel: de host gaf het stuur niet aan de gast: ' + kort(sg));
  else if (!gb) f.push('radio bestuurderswissel: de gast logde zijn keuze als bestuurder niet');
  else {
    if (!gb.wiel) f.push('radio bestuurderswissel: de gast had het stuur niet');
    if (!gb.st || gb.st === gb.voor) f.push('radio bestuurderswissel: de gast als bestuurder kon niet wisselen: ' + kort(gb));
    else {
      const d = radioVolgt(H, gb.wall, gb.st);
      if (d == null) f.push(`radio bestuurderswissel: de host (meerijder) kreeg de zender van de gast (${gb.st}) niet: ` + kort(H.filter((e) => e.wall >= gb.wall && e.wall <= gb.wall + 6000).map((e) => e.st)));
      if (!radioKaartBinnen(H, gb.wall, RADIO_VOLG_MAX_S + 2)) f.push('radio bestuurderswissel: de host (meerijder) zag geen kaart met "de bestuurder kiest"');
    }
    if (!hm) f.push('radio bestuurderswissel: de host logde zijn N als meerijder niet');
    else {
      if (hm.st !== hm.voor) f.push(`radio bestuurderswissel: de N van de host als meerijder wisselde de zender (${hm.voor} -> ${hm.st})`);
      if (!(hm.meldingen || []).some((m) => RADIO_MEERIJDER.test(m))) f.push('radio bestuurderswissel: de host als meerijder las niet dat de bestuurder kiest: ' + kort(hm.meldingen));
    }
  }
  // het stuur terug: het voertuig houdt zijn zender, de host kiest weer en de gast volgt
  const gt = radioStap(E, 'gast', 'gast-stuur-terug'), nt = radioStap(E, 'host', 'n-terug');
  if (!gt || gt.wiel) f.push('radio stuur terug: de gast gaf het stuur niet terug: ' + kort(gt));
  if (!nt) f.push('radio stuur terug: de host logde zijn keuze niet');
  else {
    if (gb && gb.st && gb.st !== gb.voor && nt.voor !== gb.st) f.push(`radio stuur terug: het voertuig hield zijn zender niet (de gast koos ${gb.st}, de host draaide daarna ${nt.voor})`);
    if (!nt.st || nt.st === nt.voor) f.push('radio stuur terug: de host kon als bestuurder niet weer wisselen');
    else if (radioVolgt(G, nt.wall, nt.st) == null) f.push(`radio stuur terug: de gast volgt de host niet meer (${nt.st})`);
  }
  // uitstappen: de gast hoort zijn eigen radio weer
  const ge = radioStap(E, 'gast', 'gast-uitgestapt');
  if (!ge) f.push('radio uitstappen: de gast logde het uitstappen niet');
  else if (ge.inVoertuig) f.push('radio uitstappen: de gast stapte niet uit');
  else if (ge.st !== ge.eigen) f.push(`radio uitstappen: de gast hoort na het uitstappen niet zijn eigen zender (${ge.st}, eigen ${ge.eigen})`);
  return f;
}

// ---------------------------------------------------------------- Beppe's huis met twee spelers (samenbeppe, F4j)
// docs/COOP-GAST.md (#1063): het huis is van de wereld van wie het spel opende, de binnenkant is lokaal per speler; wie E bij de deur
// drukt gaat in zijn eigen spel naar binnen, de ander ziet alleen een figuur door de deur gaan; soep, briefje, tip en opening zijn van de
// speler zelf (#429); een gast krijgt de kamer niet opgedrongen.
const beppeStap = (E, n, stap) => eerste(E, n, 'beppe-stap', (e) => e.stap === stap);
export function keurSamenBeppe(E) {
  const f = [];
  const hp = eerste(E, 'host', 'beppe-plek'), gp = eerste(E, 'gast', 'beppe-plek');
  if (!hp) return ['beppe: de host logde niets'];
  // gebouwd: bij het eerste log of uiterlijk bij de voordeur (de host bouwt het huis een paar tellen na aankomst; samenbeppe beppe3)
  const gebouwdBij = (n, p) => !!(p && p.gebouwd) || !!(beppeStap(E, n, 'bij-de-deur') || {}).gebouwd;
  if (!hp.site || !gebouwdBij('host', hp)) return ['beppe: de plek staat niet bij de host: ' + kort(hp)];
  if (!gp) return ['beppe: de gast logde niets'];
  if (!gebouwdBij('gast', gp)) f.push('beppe: de gast ziet het huis van Beppe niet (de plek is niet gebouwd in zijn beeld): ' + kort(gp));
  if (!hp.open || !gp.open) f.push('beppe: de deur is niet open in het eigen verhaal (na M01): ' + kort({ host: hp.open, gast: gp.open }));
  const hd = beppeStap(E, 'host', 'bij-de-deur'), gd = beppeStap(E, 'gast', 'bij-de-deur');
  if (!hd || hd.prompt !== 'beppe-deur') f.push('beppe: de host krijgt bij de voordeur geen E-prompt: ' + kort(hd && hd.prompt));
  if (!gd || gd.prompt !== 'beppe-deur') f.push('beppe: de gast krijgt bij de voordeur geen E-prompt: ' + kort(gd && gd.prompt));
  // de host gaat naar binnen; de gast niet
  const hb = beppeStap(E, 'host', 'host-binnen'), gbu = beppeStap(E, 'gast', 'host-binnen-gast-buiten');
  if (!hb || !hb.binnen || hb.cam !== 'beppe-huis' || !hb.kamer) f.push('beppe: de host is niet binnen (kamer en kamercamera): ' + kort(hb));
  if (!gbu) f.push('beppe: de gast logde niet wat hij zag toen de host binnen was');
  else if (gbu.binnen || gbu.kamer || gbu.cam) f.push('beppe: de gast kreeg de kamer opgedrongen toen de host naar binnen ging: ' + kort(gbu));
  // de gast gaat zelf door de deur: zijn kamer, zijn camera; de host zet zijn lichaam binnen
  const gb = beppeStap(E, 'gast', 'gast-binnen'), bb = beppeStap(E, 'host', 'beiden-binnen'), zg = eerste(E, 'host', 'beppe-host-ziet-gast');
  if (!gb || !gb.binnen || !gb.seenIn) f.push('beppe: de gast kwam niet binnen (E bij de deur): ' + kort(gb));
  else if (gb.cam !== 'beppe-huis' || !gb.kamer) f.push('beppe: de gast is binnen maar ziet de kamer niet (camera of kamer): ' + kort(gb));
  if (!zg || !zg.binnen) f.push('beppe: bij de host staat het lichaam van de gast niet in de kamer: ' + kort(zg));
  if (!bb || !bb.binnen) f.push('beppe: de host was niet meer binnen toen de gast binnenkwam: ' + kort(bb));
  // soep per speler: de gast eet in zijn eigen profiel, de host daarna in het zijne
  const gs = beppeStap(E, 'gast', 'gast-soep'), hs0 = beppeStap(E, 'host', 'na-soep-gast'), hs = beppeStap(E, 'host', 'host-soep');
  if (!gs || !gs.voor || gs.voor.prompt !== 'beppe-soep') f.push('beppe soep: de gast stond niet bij het fornuis (prompt): ' + kort(gs && gs.voor));
  else if (gs.voor.soep || !gs.soep) f.push('beppe soep: de gast at geen soep in zijn eigen profiel: ' + kort(gs));
  if (hs0 && hs0.soep) f.push('beppe soep: de soep van de gast telde ook voor de host');
  if (!hs || !hs.soep) f.push('beppe soep: de host at zelf geen soep: ' + kort(hs));
  // het gesprek met Beppe: alleen bij wie aan tafel E drukt
  const gg = beppeStap(E, 'gast', 'gast-gesprek'), hg = beppeStap(E, 'host', 'gast-praat');
  if (!gg || gg.promptVoor !== 'beppe-praten' || !gg.gesprek) f.push('beppe gesprek: de gast praatte niet met Beppe aan tafel: ' + kort(gg));
  if (hg && hg.gesprek) f.push('beppe gesprek: het gesprek van de gast liep ook bij de host');
  // de host gaat naar buiten, de gast blijft binnen; daarna gaat de gast naar buiten
  const hbu = beppeStap(E, 'host', 'host-buiten-gast-binnen'), gbi = beppeStap(E, 'gast', 'host-buiten-gast-binnen');
  if (!hbu || hbu.binnen || hbu.kamer || hbu.cam) f.push('beppe: de host kwam niet naar buiten: ' + kort(hbu));
  if (!gbi || !gbi.binnen || !gbi.kamer) f.push('beppe: de gast moest mee naar buiten toen de host de kamer verliet: ' + kort(gbi));
  if (hbu && hbu.gastFig && !hbu.gastFig.binnen) f.push('beppe: bij de host staat de gast niet meer in de kamer: ' + kort(hbu.gastFig));
  const gu = beppeStap(E, 'gast', 'gast-buiten'), hu = beppeStap(E, 'host', 'gast-buiten');
  if (!gu || gu.binnen || gu.kamer || gu.cam) f.push('beppe: de gast kwam niet naar buiten (E bij de deur): ' + kort(gu));
  if (!hu || !hu.gastFig || hu.gastFig.binnen) f.push('beppe: bij de host staat de gast na het naar buiten gaan nog binnen: ' + kort(hu && hu.gastFig));
  return f;
}

// ---------------------------------------------------------------- per suite (suites met een eigen keuring elders: boeren_check.mjs, vensterstappen_check.mjs, bezitstap_check.mjs)
export const SAMEN_SUITES = {
  samenqa: keurSamenQa,
  gastacties: keurGastacties,
  rijden: (E) => [...faseFouten(E, 'eigenauto'), ...keurEigenAuto(E), ...faseFouten(E, 'gastrit'), ...keurGastrit(E)],
  samenbaan: (E) => [...faseFouten(E, 'samenbaan'), ...keurSamenbaan(E)],
  bijbaan: (E) => keurBijbaan(E, [['gast', 'krantenwijk', true], ['gast2', 'bezorger', true]].filter(([n]) => lijst(E, n).length)),
  vier: (E) => keurBijbaan(E, [['gast', 'krantenwijk', false]]),
  overname: keurOvername,
  ovgast: (E) => [...keurStartAlleen(E), ...faseFouten(E, 'ovbus'), ...keurOvBus(E), ...faseFouten(E, 'ovtrein'), ...keurOvTrein(E)], // F3z: bus en trein met een echte gast
  treinrit: (E) => [...keurWachtkamerScroll(E), ...faseFouten(E, 'treinrit'), ...keurTreinRit(E)], // F4n: een echte rit Groningen - Zuidhorn met een of twee gasten, en de wachtkamer op 1920x1080
  samenradio: (E) => [...faseFouten(E, 'samenradio'), ...keurSamenRadio(E)], // F4j: de radio in een gedeeld voertuig
  samenbeppe: (E) => [...faseFouten(E, 'samenbeppe'), ...keurSamenBeppe(E)], // F4j: Beppe's huis met twee spelers
};
export const keurSuite = (suite, E) => (SAMEN_SUITES[suite] ? SAMEN_SUITES[suite](E) : []);
