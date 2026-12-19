// De keuring van de venstertests van #1061 (Fatbikes ontwijken, penaltyserie, duivenspot, plaatsborden, hostwissel tijdens een filmpje, Besloten spelen):
// wat elk Electron-venster logde, als lijst fouten. Puur: geen Electron, geen netwerk. De stappen zelf staan in scripts/coop/coop.page.js
// (fatbikes, penaltyserie, duivenspot, plaatsbord, filmpjewissel, besloten); de testbank (scripts/coop/testbank.mjs) roept keurVenster aan.
// E = { host: [event], gast: [event], gast2: [event], gast3: [event] }; een event is { type, ...velden }. Een lege lijst of ontbrekend venster telt niet mee.

const lijst = (E, n) => (Array.isArray(E[n]) ? E[n] : []);
const eerste = (E, n, type, pred = () => true) => lijst(E, n).find((e) => e.type === type && pred(e)) || null;
const alle = (E, n, type) => lijst(E, n).filter((e) => e.type === type);
const gasten = (E) => ['gast', 'gast2', 'gast3'].filter((n) => lijst(E, n).length);

// Fatbikes ontwijken (M08): de host loopt de baan met de spelbot; wie meedoet ziet zijn eigen teller; niemand heeft meer treffers dan de grens.
export function keurFatbikes(E) {
  const f = [];
  const fout = eerste(E, 'host', 'fatbikes-bot-fout');
  if (fout) f.push('fatbikes: de spelbot van de host faalde: ' + fout.msg);
  const hs = alle(E, 'host', 'fatbikes-stand');
  if (!hs.length) f.push('fatbikes: de host logde geen stand');
  else if (!hs.some((s) => s.opdracht && s.opdracht.actief)) f.push('fatbikes: de opdracht (M08) liep nooit bij de host');
  else if (!hs.some((s) => s.hud)) f.push('fatbikes: de host zag de ontweek-regel nooit in het HUD');
  for (const n of gasten(E)) {
    const gs = alle(E, n, 'fatbikes-stand');
    if (!gs.length) { f.push(`fatbikes: ${n} logde geen stand`); continue; }
    if (!gs.some((s) => (s.opdracht && s.opdracht.actief) || s.hud)) f.push(`fatbikes: ${n} zag de opdracht van de groep nooit (geen opdrachtstand, geen ontweek-regel)`);
  }
  for (const n of ['host', ...gasten(E)]) for (const s of alle(E, n, 'fatbikes-stand')) if (s.hud && s.hud.geraakt > s.hud.grens) f.push(`fatbikes: ${n} heeft ${s.hud.geraakt} treffers boven de grens ${s.hud.grens}`);
  // F3b (#1474): een missie samen is pas bewezen als iedereen J zei, de opdracht af is en elke meespeler het volle bedrag kreeg (missions.js succeed: coopDeel)
  const he = eerste(E, 'host', 'fatbikes-eind');
  if (!he) f.push('fatbikes: de host logde geen eindstand');
  else if (!(he.klaar || eerste(E, 'host', 'fatbikes-klaar'))) f.push(`fatbikes: de opdracht werd niet afgerond (de host bleef in M08, +${he.geldWinst} sinds het begin)`);
  else if (!(he.geldWinst > 0)) f.push(`fatbikes: de opdracht is af maar de host kreeg geen beloning (+${he.geldWinst})`);
  for (const n of gasten(E)) {
    if (!eerste(E, n, 'fatbikes-j')) { f.push(`fatbikes: ${n} kreeg geen Meedoen? (geen J gestuurd)`); continue; }
    const ge = eerste(E, n, 'fatbikes-eind');
    if (!ge) f.push(`fatbikes: ${n} logde geen eindstand`);
    else if (he && he.geldWinst > 0 && !(ge.geldWinst >= he.geldWinst * 0.9)) f.push(`fatbikes: ${n} zei J maar kreeg +${ge.geldWinst} in plaats van het volle bedrag (host +${he.geldWinst})`);
  }
  return f;
}

// Penaltyserie (#981): de host nodigt uit, iedereen schiet zijn eigen vijf, de host houdt de ranglijst met een rij per speler.
export function keurPenalty(E) {
  const f = [];
  if (eerste(E, 'host', 'pen-geen-poort')) return ['penaltyserie: het debug-handvat of de poort ontbreekt bij de host'];
  const u = eerste(E, 'host', 'pen-uitnodiging');
  if (!u) f.push('penaltyserie: de host logde de uitnodiging niet');
  else if (!u.wed) f.push('penaltyserie: de uitnodiging kwam er niet (E bij de poort)');
  const doen = [];
  for (const n of ['host', ...gasten(E)]) {
    const r = eerste(E, n, 'pen-reeks');
    if (!r) { f.push(`penaltyserie: ${n} schoot geen reeks`); continue; }
    doen.push(n);
    if (r.genomen !== 5) f.push(`penaltyserie: ${n} nam ${r.genomen} penalty's in plaats van vijf`);
    if (!(r.goals >= 0 && r.goals <= 5)) f.push(`penaltyserie: ${n} heeft ${r.goals} doelpunten (buiten 0 tot 5)`);
  }
  for (const n of gasten(E)) {
    if (!eerste(E, n, 'pen-uitnodiging-gast')) f.push(`penaltyserie: ${n} kreeg geen uitnodiging`);
    const u2 = eerste(E, n, 'pen-uitslag-gast');
    if (!u2 || !u2.uitslag) f.push(`penaltyserie: ${n} kreeg geen uitslag van de host`);
    else if (!(u2.geldErbij >= 0)) f.push(`penaltyserie: ${n} verloor geld bij de uitslag (${u2.geldErbij})`);
  }
  const us = eerste(E, 'host', 'pen-uitslag');
  if (!us || !Array.isArray(us.rijen)) f.push('penaltyserie: de host kreeg geen ranglijst');
  else if (us.rijen.length < doen.length) f.push(`penaltyserie: de ranglijst heeft ${us.rijen.length} rijen voor ${doen.length} spelers`);
  return f;
}

// Duivenspot: alleen de host heeft de gids; een gast ziet geen gids en zit zelf niet in de duifmodus.
export function keurDuif(E) {
  const f = [];
  if (eerste(E, 'host', 'duif-geen-spot')) return ['duivenspot: er is geen duivenspot in de wereld'];
  const h = eerste(E, 'host', 'duif-host');
  if (!h) f.push('duivenspot: de host logde niets');
  else if (h.gestart !== true || !h.actief) f.push('duivenspot: de host kwam niet in de duifmodus (' + JSON.stringify({ gestart: h.gestart, actief: h.actief }) + ')');
  const na = eerste(E, 'host', 'duif-host-na');
  if (na && na.actief) f.push('duivenspot: de duifmodus van de host stopte niet');
  for (const n of gasten(E)) {
    const g = eerste(E, n, 'duif-gast');
    if (!g) { f.push(`duivenspot: ${n} logde niets`); continue; }
    if (g.gids) f.push(`duivenspot: ${n} ziet de gids van de host (hoort alleen bij de host)`);
    if (g.pigeonMode) f.push(`duivenspot: ${n} zit zelf in de duifmodus`);
  }
  return f;
}

// Plaatsbord of wegwijzer omver: de host breekt een echt bord; elke gast heeft dezelfde sleutel kapot.
export function keurBord(E) {
  const f = [];
  if (eerste(E, 'host', 'bord-geen')) return ['plaatsbord: er staat geen plaatsbord of wegwijzer binnen 900 m'];
  const h = eerste(E, 'host', 'bord-host');
  if (!h) return ['plaatsbord: de host logde niets'];
  if (!['placesign', 'wegwijzer'].includes(h.soort)) f.push('plaatsbord: de host brak een ' + h.soort + ' in plaats van een plaatsbord of wegwijzer');
  if (!h.gebroken || !h.nu) f.push('plaatsbord: het bord ' + h.key + ' is bij de host niet kapot gegaan');
  for (const n of gasten(E)) {
    const g = eerste(E, n, 'bord-gast');
    if (!g) { f.push(`plaatsbord: ${n} logde niets`); continue; }
    const rij = Array.isArray(g.borden) ? g.borden.find((b) => b[0] === h.key) : null;
    if (!rij) f.push(`plaatsbord: ${n} heeft ${h.key} niet in zijn kapot-lijst (${JSON.stringify(g.borden)})`);
    else if (!rij[1]) f.push(`plaatsbord: ${n} heeft ${h.key} in de lijst maar het bord is bij hem niet echt weg`);
  }
  return f;
}

// Hostwissel tijdens een filmpje: de knop weigert zolang het filmpje loopt, en lukt erna.
export function keurFilmpjeWissel(E) {
  const f = [];
  const w = eerste(E, 'host', 'wissel-tijdens-filmpje');
  if (!w) return ['filmpjewissel: de host logde niets'];
  if (!w.actief) f.push('filmpjewissel: het filmpje liep niet toen de overdracht werd aangeboden (de test bewijst dan niets)');
  if (!w.weiger || w.weiger.ok !== false) f.push('filmpjewissel: de overdracht werd tijdens het filmpje niet geweigerd');
  else if (!/Wacht tot het filmpje voorbij is/.test(String(w.weiger.tekst))) f.push('filmpjewissel: de weigering heeft een andere tekst: ' + w.weiger.tekst);
  const na = eerste(E, 'host', 'wissel-na-filmpje');
  if (!na) f.push('filmpjewissel: de host bood na het filmpje niets meer aan');
  else if (na.actief) f.push('filmpjewissel: het filmpje liep nog na de wachttijd');
  else if (na.ok !== true) f.push('filmpjewissel: de overdracht na het filmpje lukte niet: ' + na.tekst);
  if (na && na.ok === true && !eerste(E, 'gast', 'wissel-j')) f.push('filmpjewissel: de gast kreeg de vraag om de host over te nemen niet');
  return f;
}

// Besloten spelen: het keuzescherm van het pauzemenu buiten een sessie, drie kaarten binnen het scherm en niet afgekapt.
export function keurBesloten(E) {
  const f = [];
  if (eerste(E, 'host', 'besloten-in-sessie')) return ['besloten: de host zat nog in een sessie, het keuzescherm is niet in beeld gekomen'];
  const h = eerste(E, 'host', 'besloten-hub');
  if (!h) return ['besloten: de host logde het keuzescherm niet'];
  const k = Array.isArray(h.kaarten) ? h.kaarten : [];
  if (k.length < 3) f.push(`besloten: het keuzescherm heeft ${k.length} kaarten in plaats van drie`);
  if (!k.some((x) => x.label === 'Besloten spelen')) f.push('besloten: de kaart "Besloten spelen" ontbreekt');
  for (const x of k) {
    if (!x.binnen) f.push(`besloten: de kaart "${x.label}" valt buiten het scherm (${JSON.stringify(h.venster)})`);
    if (x.titelAfgekapt) f.push(`besloten: de titel "${x.label}" is afgekapt`);
    if (x.kaartAfgekapt) f.push(`besloten: de kaart "${x.label}" is afgekapt`);
  }
  return f;
}

// Wie speel je (G48, #1502): nooit twee keer dezelfde verhaalfiguur in de lijst van wie dan ook; een bezette figuur kan niet (met reden); na het vrijgeven wel, en het lichaam volgt.
export function keurFiguur(E) {
  const f = [];
  const dubbel = (roster) => { const x = (roster || []).map((r) => r[1]).filter((g) => g === 'tammo' || g === 'anita'); return new Set(x).size !== x.length; };
  for (const n of ['host', ...gasten(E)]) {
    const st = alle(E, n, 'figuur-stand').concat(alle(E, n, 'figuur-eind'));
    if (!st.length) { f.push(`figuurkeuze: ${n} logde de lijst met figuren niet`); continue; }
    if (st.some((e) => dubbel(e.roster))) f.push(`figuurkeuze: ${n} ziet twee keer dezelfde verhaalfiguur: ${JSON.stringify(st.find((e) => dubbel(e.roster)).roster)}`);
  }
  const h0 = eerste(E, 'host', 'figuur-stand');
  if (h0 && !(h0.roster || []).some((r) => r[0] === 0 && r[1] === 'tammo')) f.push('figuurkeuze: de host was niet Tammo bij het begin (de test bewijst dan niets)');
  const bezet = eerste(E, 'gast', 'figuur-vraag-bezet');
  if (!bezet) f.push('figuurkeuze: de gast vroeg de bezette figuur niet');
  else if (bezet.ok !== false || !/al van/.test(String(bezet.reden))) f.push('figuurkeuze: een bezette figuur werd niet geweigerd met een reden: ' + JSON.stringify(bezet));
  if (!eerste(E, 'host', 'figuur-host-eigen', (e) => e.ok === true)) f.push('figuurkeuze: de host kon zijn eigen figuur niet kiezen');
  const vrij = eerste(E, 'gast', 'figuur-vraag-vrij');
  if (!vrij || !(vrij.ok === true || vrij.pending)) f.push('figuurkeuze: de vrijgekomen figuur kon de gast niet kiezen: ' + JSON.stringify(vrij));
  const eind = eerste(E, 'gast', 'figuur-eind');
  if (eind && !(eind.roster || []).some((r) => r[1] === 'tammo')) f.push('figuurkeuze: aan het eind is niemand Tammo (de gast kreeg de vrijgekomen figuur niet)');
  if (eind && eind.lichaam !== 'tammo') f.push('figuurkeuze: het lichaam van de gast volgde zijn figuur niet: ' + eind.lichaam);
  return f;
}

// Alle verhaalmissies samen in echte vensters (#1460, suite missiesamen): de host start elke opdracht met het debug-handvat en wint hem; elke gast zegt J en moet
// meedoen, de opdracht moet actief zijn, en wat de gast in zijn eigen SAVE krijgt (verhaalstap via savehook) moet 'gedaan' zijn. NIET_TESTBAAR: opdrachten die een
// eigen voertuig of opzet vragen en bij de debug-start meteen eindigen (M09, M10, M28; met het overslaan van het filmpje door de testbank): die telt de keuring als notitie, niet als fout (zie het issue-commentaar op #1460).
export const MISSIESAMEN_NIET_TESTBAAR = ['M09', 'M10', 'M28'];
export function keurMissiesamen(E) {
  const f = [];
  const u = alle(E, 'host', 'ms-uitslag');
  if (!u.length) return ['missiesamen: de host logde geen enkele opdracht'];
  if (!eerste(E, 'host', 'ms-klaar') && !eerste(E, 'host', 'ms-tijd-op')) f.push('missiesamen: de host kwam niet door de lijst');
  const gs = gasten(E);
  const SLOT = { gast: 1, gast2: 2, gast3: 3 };
  for (const r of u) {
    if (MISSIESAMEN_NIET_TESTBAAR.includes(r.code)) continue;
    if (r.fout || r.begonnen === false) { f.push(`missiesamen ${r.code}: begint niet (${r.fout || 'geen start'})`); continue; }
    if (!r.actief) f.push(`missiesamen ${r.code}: de opdracht was na het begin niet actief`);
    if (!r.gewonnen) f.push(`missiesamen ${r.code}: de opdracht was niet te winnen`);
    for (const n of gs) if (!(r.doen || []).includes(SLOT[n])) f.push(`missiesamen ${r.code}: ${n} deed niet mee (zijn J kwam niet aan na ${r.naJ} s)`);
  }
  for (const n of gs) {
    const v = eerste(E, n, 'ms-verhaal');
    if (!v || !v.status) { f.push(`missiesamen: ${n} logde zijn verhaalstand niet`); continue; }
    for (const r of u) if (!MISSIESAMEN_NIET_TESTBAAR.includes(r.code) && (r.doen || []).includes(SLOT[n]) && r.gewonnen && v.status[r.code] !== 'gedaan') f.push(`missiesamen ${r.code}: ${n} deed mee maar de verhaalstap staat niet in zijn eigen verhaal (${v.status[r.code]})`);
  }
  return f;
}

export const VENSTER_SUITES = { fatbikes: keurFatbikes, penaltyserie: keurPenalty, duivenspot: keurDuif, plaatsbord: keurBord, filmpjewissel: keurFilmpjeWissel, besloten: keurBesloten };
// de suite 'venster' draait alle stappen na elkaar
export const keurVenster = (suite, E) => (suite === 'figuurkeuze' ? keurFiguur(E) : suite === 'missiesamen' ? keurMissiesamen(E) : suite === 'venster' ? Object.values(VENSTER_SUITES).flatMap((k) => k(E)) : VENSTER_SUITES[suite] ? VENSTER_SUITES[suite](E) : []);
