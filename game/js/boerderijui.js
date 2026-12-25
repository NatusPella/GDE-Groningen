// Eigen boerderij (#415): het onderdeel Boerderij van het pauzemenu. Links vier onderdelen (Perceel, Gewas, Machines, Kasboek), rechts wat
// er te zien en te doen is: de stand van het land en de volgende taak, het teeltplan per perceel (het gewas voor het volgende zaaien), de
// machines die je huurt of koopt, en wat de boerderij tot nu toe opbracht. De gegevens komen uit boerderijlive.js (en boerderij.js); dit
// bestand is alleen DOM. Het werk zelf doe je op het land: de bijbaan "Eigen boerderij" bij Hoogkerk. Niet door een mens in beeld bekeken.
import { blocks, dots, fact, grid, sheet } from './dsvisual.js';
import { pinMapHtml, fitPinMap } from './pinmap.js';
import { picTile, card, headChoices, button, distanceText } from './businesssheet.js';
import { hoofdspeler } from './players.js';
import { holdingRows } from './holdingsmodel.js';
import { overzicht } from './farmmodel.js';
import { LUS, lusKlaar } from './farmstatus.js';
import { icoon as fIcoon } from './icons.js';
import * as B from './boerderij.js';
import { getBoerderij, kiesGewas, koopMachine, getBedrijf, koopPerceel, huurPerceel, zegOpPerceel, verkoopPerceel, betaalSchuldPerceel, zetThuis, zetActief, schuurNaarErf, erfNaarSchuur, koopMachineCat, huurMachineCat, verkoopMachineCat, onderhoudMachine, loonwerk, loonwerkAfleveren, leenGeld, losAf, contracten, neemContract, rangSlotVoor, rangStand, hofwinkelStand, verkoopHofwinkel } from './boerderijlive.js';
import { veilingVandaag, hoeveKudde, dierklusAanbod, doeDierklus } from './bezitlive.js';
import * as CT from './boerderijcontracten.js';
import * as PC from './percelen.js';
import * as M from './machines.js';
import * as WT from './werktuigen.js';
import { fillBars } from './motion.js';
import { setUserWaypoint } from './routing.js';
import { wgsToWorld } from './rdnew.js';
import { dagKeuze, dagKeuzeTekst } from './boerderijdag.js';
import { koopVraag, tweedeDruk } from './tweedruk.js';
import { kaartenBlok, zetUitlegGezien } from './farmcards.js';
import { partnershipHtml, partnershipClick } from './partnershipui.js'; // samen boeren: de maatschap van je medespelers
import { boerHandelHtml, boerHandelKlik } from './loopbaanhandelboerui.js'; // #1380: opslag aanbieden aan een medespeler
import { getBezit } from './bezitlive.js';
import { veldenView, teamView, veldenActie, ui as bezitUi } from './bezitui.js';
import { fpHtml, meerHtml, animalKey } from './farmpicshtml.js';
import { vulPlaatjes, ruimPlaatjes } from './farmpics.js';
import { escapeHtml as esc } from './htmlescape.js';
import { keepFocus } from './focusbehoud.js';
import { bewaarScroll, houInBeeld } from './scrollbehoud.js';

import { euro } from './geldtekst.js'; // #1654: één eurofunctie
const cent = (n) => `€${n.toFixed(2).replace('.', ',')}`;   // een prijs per kilo: twee decimalen met een komma
const nl = (n) => Math.round(n).toLocaleString('nl-NL');

// Heeft de speler al op het land gewerkt? Zo nee, heet het rail-item "Begin je boerderij" en toont het eerste scherm hoe je begint (21-11).
export const boerderijBegonnen = (b) => !!(b && (b.perceel || b.uren > 0));
// The head of the sheet: the five parts with a sign and a word; parcels, crop plan, loan work and management are a step deeper (ADR 0096).
const PARTS = [['velden', 'Velden', 'rooster'], ['machines', 'Machines', 'tractor'], ['erf', 'Erf', 'boerderij'], ['team', 'Team', 'spelers'], ['kas', 'Kasboek', 'bon']].map(([id, label, icon]) => ({ id, label, icon }));
const DEEPER = { percelen: 'velden', gewas: 'velden', loon: 'velden', beheer: 'velden', perceel: 'velden', bank: 'kas' };
const PAGES = [...PARTS.map((p) => p.id), ...Object.keys(DEEPER)];

let gekozen = 'velden';
let getekendOnderdeel = null; // het onderdeel van de vorige tekenbeurt: zelfde onderdeel houdt de scrollstand, een ander begint bovenaan
let gast = false; // samen spelen: de klussen op het land (de trekker) doe je in je eigen spel (#429)
let melding = '';
const bars = new Map();
// what the player picked on each sheet; the pictures and the list follow it
const pick = { group: '', field: '', parcel: '', machine: '', yard: '' };

// De markt (gewasmarkt.js): de prijs van vandaag en of hij stijgt, daalt of gelijk blijft ten opzichte van gisteren.
const TREND_TEKST = { op: 'prijs stijgt', neer: 'prijs daalt', gelijk: 'prijs gelijk' };

function perceel(b, geld) {
  const s = B.samenvatting(b);
  const volgende = s.volgende ? B.TAKEN[s.volgende].naam : null;
  const k = s.volgende ? B.kosten(b, s.volgende) : null;
  const wacht = B.wacht(b);
  const blok = kaartenBlok(b, getBezit()); // de kaart toont al de volgende klus en wat in de schuur ligt (21-11)
  // #985: eerst wat nu te doen valt (kaart met de lus en de velden), daarna de kosten, de schuur en het uitbesteden
  const begin = boerderijBegonnen(b) ? '' : `<article class="ds-z-kaart ds-z-kaart--recht ds-z-kaart--selectie bd-begin"><header class="ds-z-kaart__kop"><h3 class="ds-z-kaart__titel">Begin je boerderij</h3></header><p class="ds-z-kaart__tekst">Je akker ligt bij Hoogkerk. Ga erheen, pak de trekker en ploeg het veld; daarna kies je een gewas en zaai je.</p><footer class="ds-z-kaart__voet"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-bd-weg="1">Zet de akker op de kaart</button></footer></article>`; // één gele hoofdknop per scherm: die zit in de kaart Nu (#1243)
  return begin + blok +
    `<div>${blok ? '' : `<p>${volgende ? `Volgende bijbaan op het actieve perceel: <b>${esc(volgende)}</b>${k && k.totaal ? ` (kost ${euro(k.totaal)})` : ''}.` : wacht ? 'Nu is er niets te doen: het gewas groeit.' : 'Nu is er niets te doen.'}</p>` + (s.schuurKg ? `<p>In de schuur: ${nl(s.schuurKg)} kg ${esc(B.GEWASSEN[s.schuurGewas].naam.toLowerCase())}, klaar om af te leveren.</p>` : '')}` +
    '</div>' +
    (gast ? `${GUEST_NOTE}<p><button type="button" class="ds-z-knop ds-z-knop--secundair" data-bd-weg="1">Zet de akker op de kaart</button></p>`
      : meerHtml('Werk zelf op het land met je eigen trekker en werktuigen, of start de bijbaan Eigen boerderij bij Hoogkerk voor loonwerk met een gehuurde machine.', 'Hoe werk ik?')) +
    loonwerkBlok(b, geld, gast);
}

const GUEST_NOTE = '<p class="mut">Je speelt mee: de bijbanen doe je in je eigen spel.</p>';

// The page in its sheet: title, choices (with the step back on a deeper page), the content and on the right what you picked.
function page({ body, detail = '', foot = '' }) {
  const up = DEEPER[gekozen];
  return sheet({ title: 'Boerderij', tabs: headChoices(PARTS, up || gekozen, { attr: 'data-bd', label: 'Boerderij', back: up ? `data-bd="${up}"` : '' }), body, detail, foot, cls: `bd-pane biz-sheet bd-blad--${gekozen}` });
}
const note = () => `<p class="bd-melding" aria-live="polite">${esc(melding)}</p>`;
const playerAt = () => { const p = wereld && hoofdspeler(wereld); return p && Number.isFinite(p.x) ? p : null; };
const fieldPos = (id) => { const d = PC.perceelDef(id); if (!d) return null; const q = wereldPos(d, getBoerderij()); return { x: q[0], y: q[1] }; };
const distanceTo = (q) => { const p = playerAt(); return p && q ? Math.hypot(q.x - p.x, q.y - p.y) : NaN; };

// Velden: what there is to do, nearest first. A field of your own farm you work yourself; a parcel you bought through Te koop goes through bezitui.
const GROUPS = [['oogsten', 'Oogsten', 'oogst', 'Zelf oogsten'], ['ploegen', 'Ploegen', 'veld_geploegd', 'Zelf ploegen'], ['zaaien', 'Zaaien', 'blad', 'Zelf zaaien'], ['groeit', 'Groeit nog', 'veld_groeiend', 'Naar het veld']];
const groupOf = (status, ripe) => (ripe ? 'oogsten' : status === 'braak' || status === 'stoppel' ? 'ploegen' : status === 'geploegd' ? 'zaaien' : 'groeit');
const cropKey = (id, soort) => (id ? `gewas:${id}` : soort === 'weiland' ? 'gewas:gras' : 'gewas:graan');

function fieldItems(b) {
  const bezit = getBezit(), o = overzicht(b, bezit);
  const viaTeKoop = (id) => { const r = bezit && bezit.parcels && bezit.parcels[id]; return !!r && !r.lg; };
  const own = o.velden.filter((k) => !viaTeKoop(k.id)).map((k) => ({
    id: k.id, name: k.naam, ha: k.ha, farm: true, active: k.actief, crop: cropKey(k.gewasId, k.soort), cropName: k.gewasNaam || k.planNaam || 'geen gewas',
    group: groupOf(k.statusId, k.klaar), step: lusKlaar({ statusId: k.statusId, klaar: k.klaar }, o.schuurKg),
  }));
  const bought = (bezit && bezit.parcels ? holdingRows(bezit, b, {}) : []).filter((r) => !r.herd && !(bezit.parcels[r.id] || {}).lg && !own.some((f) => f.id === r.id)).map((r) => ({
    id: r.id, name: String(r.name).replace(/\s*\([A-Za-z]?\d+\)\s*$/, ''), ha: r.ha, farm: false, row: r, crop: cropKey(r.crop || r.plan, r.soort), cropName: (B.GEWASSEN[r.crop || r.plan] || {}).naam || 'geen gewas',
    group: r.level === 'self' ? groupOf(r.statusId, r.ripe) : 'groeit', step: 0,
  }));
  return [...own, ...bought].map((f) => ({ ...f, dist: distanceTo(fieldPos(f.id)) })).sort((x, y) => (Number.isFinite(x.dist) && Number.isFinite(y.dist) ? x.dist - y.dist : 0));
}

// The groups, the chosen group and its chosen field.
function fieldState(b) {
  const items = fieldItems(b);
  const count = (id) => items.filter((f) => f.group === id).length;
  const group = count(pick.group) ? pick.group : (GROUPS.find((g) => count(g[0])) || GROUPS[0])[0];
  const list = items.filter((f) => f.group === group);
  return { items, count, group, list, field: list.find((f) => f.id === pick.field) || list[0] };
}

function fieldButton(f, g) {
  if (f.farm) return button(g[3], `data-bd-naar="${esc(f.id)}" data-bd-sluit="1"`, { primary: true });
  if (g[0] === 'oogsten' && !gast) return button('Oogsten', `data-vd="oogst" data-id="${esc(f.id)}"`, { primary: true });
  if (g[0] === 'ploegen' || g[0] === 'zaaien') return button('Zaaien', `data-vd="zaai" data-id="${esc(f.id)}"`, { primary: true });
  return button('Op de kaart', `data-vd="kaart" data-id="${esc(f.id)}"`, { primary: true });
}

function fieldDetail(st) {
  const f = st.field;
  if (!f) return '';
  const g = GROUPS.find((x) => x[0] === st.group);
  const work = st.group === 'oogsten' ? 'oogst' : st.group === 'groeit' ? '' : 'zaai';
  const team = st.list.filter((x) => !x.farm && x.row.level === 'self');
  const facts = [Number.isFinite(f.dist) ? fact('plek', distanceText(f.dist)) : '', fact('gewas', f.cropName)].join('');
  const bezit = getBezit();
  return fpHtml(f.crop, f.cropName, 'l') + `<h3>${esc(f.name)}</h3><div class="biz-facts">${facts}</div>` + (f.farm ? dots(f.step, LUS.length, { next: 1, label: 'Stap van de teelt' }) : '') + fieldButton(f, g) +
    (work && team.length > 1 ? button(`Team doet alle ${team.length}`, `data-bd-alle="${work}"`) : '') +
    button('Percelen', 'data-bd="percelen"') +
    `<div class="biz-row">${f.farm ? button('Kaart', `data-bd-naar="${esc(f.id)}" data-goto="map" aria-label="Markeer ${esc(f.name)} op kaart"`) : ''}` +
    button('Teeltplan', 'data-bd="gewas"') + (f.farm && f.active ? button('Loonwerker', 'data-bd="loon"') : '') +
    (bezit && bezit.parcels && bezit.parcels[f.id] ? button('Beheer', `data-bd="beheer" data-bd-id="${esc(f.id)}"`) : '') + '</div>' + note() + (gast ? GUEST_NOTE : '');
}

function velden(b) {
  const st = fieldState(b);
  if (!boerderijBegonnen(b) && st.items.every((f) => f.farm)) {
    // an empty start has one way forward
    return page({ body: `<article class="ds-z-kaart ds-z-kaart--recht bd-begin"><header class="ds-z-kaart__kop"><h3 class="ds-z-kaart__titel">Begin je boerderij</h3></header>${fpHtml('m:trekker-klein', 'trekker', 'l')}<footer class="ds-z-kaart__voet"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-bd-weg="1">Zet de akker op de kaart</button></footer></article>`, detail: fieldDetail(st) });
  }
  const chips = `<div class="ds-z-keuzes" role="group" aria-label="Wat er te doen is">${GROUPS.filter((g) => st.count(g[0])).map((g) => `<button type="button" class="ds-z-keuze" data-bd-groep="${g[0]}" aria-pressed="${g[0] === st.group}">${fIcoon(g[2])}<span>${g[1]}</span><b class="biz-count">${st.count(g[0])}</b></button>`).join('')}</div>`;
  const tiles = st.list.map((f) => picTile({ picture: fpHtml(f.crop, f.cropName, 'm'), label: f.name, extra: Number.isFinite(f.dist) ? `<small>${distanceText(f.dist)}</small>` : '', selected: f.id === st.field.id, attrs: `data-bd-veld="${esc(f.id)}" data-row="${esc(f.id)}"` }));
  return page({ body: chips + grid(tiles, 3), detail: fieldDetail(st) });
}

// Deeper: the management of bezitvelden.js (multi-select, use, crop, insurance, cattle), with the chosen field picked.
const beheer = () => page({ body: `<div class="bd-beheer">${veldenView(wereld)}</div>${note()}` });
const loon = (b, geld) => page({ body: loonwerkBlok(b, geld, gast) });

// De velden van jou staan als kaarten (farmcards.js). Hieronder wat de loonwerker nu voor je kan doen op het actieve perceel (tegen betaling, met jouw materiaal).
// De plek van een veld: de gevonden rijen als ze er zijn, anders de plek van het perceel op de kaart.
function veldPlek(id) {
  const p = B.veldPositie(getBoerderij(), id);
  if (p && Number.isFinite(p.x)) return { x: p.x, y: p.y };
  const d = PC.perceelDef(id);
  const [x, y] = wgsToWorld(d.lat, d.lon);
  return { x, y };
}

function loonwerkBlok(b, geld, gast) {
  const ha = PC.actiefPerceel(b.bedrijf).ha;
  const taken = B.opties(b, { vrij: true }).filter((o) => M.loonwerkBestaat(o.taak));
  const knoppen = taken.map((o) => {
    const k = B.kosten(b, o.taak, B.actiefGewas(b), { vrij: true });
    const loon = M.loonwerkKosten(o.taak, ha);
    return `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-mc="loon" data-taak="${o.taak}"${geld >= loon + k.totaal ? '' : ' disabled'}>${esc(B.TAKEN[o.taak].naam)} ${euro(loon + k.totaal)}</button>`;
  });
  if (b.schuur.kg > 0 && !gast) knoppen.push(`<button type="button" class="ds-z-knop ds-z-knop--secundair" data-mc="loon-lever">Oogst laten afleveren (${Math.round(M.LOONWERK_AFLEVEREN * 100)}% voor de loonwerker)</button>`);
  const gastLever = gast && b.schuur.kg > 0 ? '<p class="mut">Je oogst lever je in je eigen spel af; hier kan dat niet.</p>' : '';
  return `<div><p class="lb-titel"><b>Loonwerker</b></p><p class="mut">${esc(M.LOONWERKER.naam)} · ${Math.round(M.LOONWERKER.kwaliteit * 100)}%</p>${meerHtml(`${M.LOONWERKER.naam} doet een bijbaan op ${PC.actiefPerceel(b.bedrijf).naam} voor je, met zijn eigen trekker. Het zaaigoed en de mest betaal jij.`, 'Hoe werkt loonwerk?')}${gastLever}` +
    (knoppen.length ? `<div class="bd-acties">${knoppen.join(' ')}</div>` : '<p class="mut">Nu valt er niets uit te besteden.</p>') + `<p class="bd-melding" aria-live="polite">${esc(melding)}</p></div>`;
}

function gewas(b) {
  const s = B.samenvatting(b);
  const gekozen = B.actiefGewas(b);
  const rijen = B.GEWAS_IDS.map((id) => {
    const g = B.GEWASSEN[id];
    const m = s.prijzen[id] || { prijs: g.prijsKg, trend: 'gelijk' };
    const aan = gekozen === id;
    // de feiten van een gewas als kolommen, niet als één lange zin (#609)
    const feiten = [
      `${cent(m.prijs)} per kg vandaag`,
      esc(TREND_TEKST[m.trend] || TREND_TEKST.gelijk),
      `zaaigoed ${euro(g.zaaigoed)}`,
      `rijp na ${g.groeiUren} speluren`,
      `${nl(g.kgBasis)} kg per perceel`,
      esc(g.afnemer),
      g.soort === 'weiland' ? 'alleen op weiland' : 'op akkers',
    ].map((x) => `<span>${x}</span>`).join('');
    return `<div class="bd-rij bd-gewas">${fpHtml(`gewas:${id}`, g.naam, 'm')}<span class="bd-naam"><b>${esc(g.naam)}</b><span class="bd-feiten">${feiten}</span></span>` +
      `<button type="button" class="ds-z-knop ds-z-knop--secundair bd-keus${aan ? ' aan' : ''}" data-bd-gewas="${id}" aria-pressed="${aan}">${aan ? 'Gekozen' : 'Kies'}</button></div>`;
  }).join('');
  // Het plan per perceel: welk gewas er bij het volgende zaaien in de grond gaat en wat het vandaag per kilo opbrengt.
  const plannen = B.veldenOverzicht(b).map((v) => {
    const d = PC.perceelDef(v.id), g = B.GEWASSEN[v.plan], m = s.prijzen[v.plan] || { prijs: g.prijsKg };
    return `<div class="bd-rij">${fpHtml(`gewas:${v.plan}`, g.naam, 's')}<span class="bd-naam"><b>${esc(d.naam)}</b>${v.id === b.bedrijf.actief ? ' · werkt hier' : ''}<span class="mut"> · plan: ${esc(g.naam)} · ${cent(m.prijs)} per kg vandaag${d.soort === 'weiland' ? ' · weiland' : ''}</span></span></div>`;
  }).join('');
  return page({
    body: dagKaart() + meerHtml('Je teeltplan is het gewas dat bij het volgende zaaien de grond in gaat, per perceel. Je verkoopt tegen de dagprijs van de dag dat je aflevert.', 'Uitleg teeltplan') +
      `<p class="lb-titel"><b>Je teeltplan</b></p>${plannen}<p class="lb-titel"><b>Gewassen</b></p>${rijen}`,
    detail: contractenBlok(),
  });
}

// De veilingdag (bezitevents.auctionDay, #1373): één product brengt vandaag 25% meer op; zonder veilingdag staat er niets.
function veilingRegel() {
  const v = veilingVandaag();
  return v ? `<p class="bd-veiling"><b>${esc(v.text)}</b></p>` : '';
}

// De leveringscontracten (#492): het aanbod van deze speldag met Aannemen, en de voortgang van je eigen contracten in kg.
// De kilo's tellen mee bij de gewone verkoop of aflevering; de bonus komt bovenop de dagprijs en verloopt kost niets.
function contractenBlok() {
  const k = contracten();
  const aanbod = k.aanbod.map((a) => {
    const loopt = k.actief.some((c) => c.id === a.id);
    const oud = k.historie.find((c) => c.id === a.id);
    const status = loopt ? 'Loopt' : oud ? (oud.resultaat === 'klaar' ? 'Voldaan' : 'Verlopen') : '';
    return `<div class="bd-rij"><span class="bd-naam"><b>${CT.isCampagne(a) ? 'Bietencampagne' : esc(B.GEWASSEN[a.gewas] ? B.GEWASSEN[a.gewas].naam : a.gewas)}</b><span class="mut"> · ${nl(a.kg)} kg · binnen ${a.deadlineUren} speluren · bonus ${euro(a.bonus)} (${cent(a.bonusPerKg)} per kg)</span></span>` +
      (status ? `<span class="mut">${status}</span>` : knop('contract', 'Aannemen', { id: a.id }, k.actief.length >= CT.MAX_ACTIEF)) + '</div>';
  }).join('') || '<p class="mut">De afnemers vragen vandaag niets.</p>';
  // #626: per contract één kopregel met een voortgangsbalk en de bonus als bedrag; uitleg ingeklapt.
  const actief = k.actief.map((c) => {
    const over = CT.resterend(c, k.uren);
    const pct = c.kg ? Math.round((c.geleverd / c.kg) * 100) : 0;
    return `<div class="bd-contract"><div class="bd-rij"><span class="bd-naam"><b>${esc(B.GEWASSEN[c.gewas].naam)}</b><span class="mut"> · ${nl(c.geleverd)} van ${nl(c.kg)} kg · nog ${over} speluren</span></span><span class="m-num">${euro(c.bonus)}</span></div>` +
      `<span class="m-bar"><i data-bar="ct-${esc(c.id)}" data-w="${pct}"></i></span>` +
      '<details class="bd-uitleg"><summary>Uitleg</summary><p>De kilo\'s tellen mee als je dit gewas aflevert. De bonus komt bovenop de dagprijs; verlopen kost niets.</p></details></div>';
  }).join('') || '<p class="mut">Je hebt nog geen contract aangenomen.</p>';
  return `<div><p class="lb-titel"><b>Contracten</b> <span class="mut">· speldag ${k.dag + 1}</span></p>` +
    '<details class="bd-uitleg"><summary>Hoe werken contracten?</summary><p>De afnemers vragen vandaag om een vracht gewas; de kilo\'s tellen mee als je het aflevert. Een vol contract betaalt een bonus; verlopen kost niets.</p></details>' +
    veilingRegel() +
    `<p class="lb-titel"><b>Aanbod van vandaag</b></p>${aanbod}` +
    `<p class="lb-titel"><b>Lopend</b></p>${actief}` +
    `<p class="bd-melding" aria-live="polite">${esc(melding)}</p></div>`;
}


// Machines (machines.js, werktuigen.js): je machinepark op je thuis, de catalogus om te kopen of per dag te huren, en de machines voor het loonwerk van de bijbaan.
const pct = (x) => `${Math.round(x * 100)}%`;
const knop = (act, tekst, data = {}, uit = false) => `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-mc="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}${uit ? ' disabled' : ''}>${tekst}</button>`;

// Every machine of the catalogue as a tile with its picture: a tick when you own one, else the price. On the right what you can do with it.
const SIDE_JOB = 'bijbaan';
function sideJobDetail(b, geld) {
  const rows = B.MACHINE_IDS.map((k) => {
    const m = B.MACHINES[k], e = b.machines[k] === 'eigen';
    const facts = [esc(m.taken.map((t) => B.TAKEN[t].naam.toLowerCase()).join(' en ')), e ? 'van jou: geen huur en een ruimere rij' : `gehuurd, ${euro(m.huur)} per keer`].map((x) => `<span>${x}</span>`).join('');
    return `<div class="bd-rij"><span class="bd-naam"><b>${esc(m.naam)}</b><span class="bd-feiten">${facts}</span></span>${e ? '<span class="g">Van jou</span>' : button(`Koop ${euro(m.koop)}`, `data-bd-koop="${k}"`, { off: geld < m.koop })}</div>`;
  }).join('');
  return `<h3>Voor het loonwerk van de bijbaan</h3><div class="biz-list">${rows}</div>${meerHtml('De bijbaan Eigen boerderij huurt een machine per ronde; koop je hem, dan werk je zonder huur en met meer ruimte in de rij.', 'Uitleg loonwerk')}${note()}`;
}
function ownedMachines(b, geld, id) {
  const c = PC.MACHINE_CATALOGUS[id], bd = b.bedrijf;
  return [...bd.machinepark.machines, ...bd.machinepark.werktuigen].filter((m) => m.type === id).map((m) => {
    const staat = `${M.staat(m)} ${blocks(1 - m.slijtage / 100, { label: 'Staat' })}`;
    const owned = m.bezit === 'gehuurd' ? `gehuurd, ${euro(c.huurDag)} per dag${m.achterstand ? ' · <b>achterstand</b>' : ''}` : 'van jou';
    const ob = M.onderhoudKosten(m);
    const facts = [c.soort === 'machine' ? `diesel ${blocks(M.brandstofPct(m), { label: 'Diesel' })}` : '', staat, owned, `op ${esc(PC.erfDef(m.erf).naam)}`].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
    const acts = [ob > 0 ? knop('onderhoud', `Onderhoudsbeurt ${euro(ob)}`, { uid: m.uid }, geld < ob) : '', m.bezit === 'gehuurd' ? knop('terug', 'Breng terug', { uid: m.uid }) : knop('verkoop', `Verkoop ${euro(M.verkoopWaarde(m))}`, { uid: m.uid })].filter(Boolean).join('');
    return `<div class="bd-rij bd-pc"><span class="bd-feiten">${facts}</span><span class="biz-row">${acts}</span></div>`;
  }).join('');
}
function machineDetail(b, geld, id) {
  if (id === SIDE_JOB) return sideJobDetail(b, geld);
  const c = PC.MACHINE_CATALOGUS[id], bd = b.bedrijf, room = PC.vrijePlekken(bd, bd.thuis), mine = ownedMachines(b, geld, id);
  const task = c.soort === 'machine' ? '' : WT.WERKTUIG[c.type].taak;
  const what = c.soort === 'machine' ? [fact('tempo', `${c.pk} pk`), fact('brandstof', `${M.SPEC[id].tank} liter`)] : [fact('gereedschap', task ? B.TAKEN[task].naam : 'Vervoer')];
  const slot = rangSlotVoor('machine', id); // a machine that opens at a higher rank says why, never a bare button (#1373)
  const keys = [['E', 'instappen of koppelen'], ['G', 'aftakas'], ['T', 'heffen'], ['X', 'loskoppelen'], ['R', 'tanken']].map(([k, t]) => `<span><span class="m-kc">${k}</span>${t}</span>`).join('');
  return fpHtml(fpSleutelCat(id), c.naam, 'l') + `<h3>${esc(c.naam)}</h3><div class="biz-facts">${what.join('')}${fact('thuis', `nog ${room} plekken vrij`)}</div>` +
    button(`Koop ${euro(c.koop)}`, `data-mc="koop-cat" data-type="${id}"`, { primary: true, off: !!slot || geld < c.koop || room <= 0 }) +
    button(`Huur ${euro(c.huurDag)} per dag`, `data-mc="huur-cat" data-type="${id}"`, { off: !!slot || geld < c.huurDag || room <= 0 }) +
    (slot ? `<span class="mut bd-slot">${esc(slot.tekst)}</span>` : '') + (mine ? `<div class="biz-list">${mine}</div>` : '') + note() +
    `<details class="bd-meer"><summary class="ds-z-link">Toetsen en onderhoud</summary><div class="bd-toetsen">${keys}</div><p>Een versleten machine rijdt trager en gebruikt meer diesel; een onderhoudsbeurt helpt.</p>${rangRegel()}</details>`;
}

const machineIds = () => [...PC_MACHINES(), ...PC_WERKTUIGEN()];
function machines(b, geld) {
  const all = [...b.bedrijf.machinepark.machines, ...b.bedrijf.machinepark.werktuigen];
  const chosen = pick.machine === SIDE_JOB || machineIds().includes(pick.machine) ? pick.machine : machineIds()[0];
  const tiles = machineIds().map((id) => {
    const c = PC.MACHINE_CATALOGUS[id], mine = all.filter((m) => m.type === id);
    const badge = mine.some((m) => m.bezit !== 'gehuurd') ? `${fIcoon('vinkje')}<span class="ds-alleen-lezer">van jou</span>` : mine.length ? 'gehuurd' : euro(c.koop);
    return picTile({ picture: fpHtml(fpSleutelCat(id), c.naam, 'm'), label: c.naam, badge, selected: id === chosen, attrs: `data-bd-mach="${id}"` });
  });
  tiles.push(picTile({ sign: 'koffer', label: 'Bijbaan', selected: chosen === SIDE_JOB, attrs: `data-bd-mach="${SIDE_JOB}"` }));
  return page({ body: grid(tiles, 4, 'bd-machines'), detail: machineDetail(b, geld, chosen) });
}
const fpSleutelCat = (id) => { const c = PC.MACHINE_CATALOGUS[id]; return c ? (c.soort === 'machine' ? `m:${id}` : `w:${c.type}`) : ''; };
const PC_MACHINES = () => Object.keys(PC.MACHINE_CATALOGUS).filter((id) => PC.MACHINE_CATALOGUS[id].soort === 'machine' && M.SPEC[id]);
const PC_WERKTUIGEN = () => WT.WERKTUIG_TYPES;

// Percelen en erven (percelen.js): aanbod, kopen, leasen, opzeggen. Eén rij per perceel of erf met de knoppen die nu kunnen.
const wereldPos = (d, b) => (d.id === PC.START_PERCEEL && b.perceel ? [b.perceel.x, b.perceel.y] : wgsToWorld(d.lat, d.lon));
// Waar je staat op de ladder van de boer en wat de volgende rang opent (#1373); alleen voor wie de hoeve kreeg, anders niets.
function rangRegel() {
  const s = rangStand();
  if (!s.hoeve) return '';
  const v = s.volgende ? ` Volgende rang: ${esc(s.volgende.titel)}: ${esc(s.volgende.opent)}` : ' Hoogste rang bereikt.';
  return `<p class="mut bd-rang">Je bent ${esc(s.titel)} (Landbouw niveau ${s.niveau}).${v}</p>`;
}
function bedrijfRegel(bd) {
  const dag = PC.huurPerDag(bd), schuld = PC.openSchuld(bd);
  return rangRegel() + `<p class="mut">${PC.totaalHa(bd).toString().replace('.', ',')} ha van jou · huur ${euro(dag)} per speldag${schuld ? ` · <b>achterstand ${euro(schuld)}</b>` : ''}</p>`;
}
function acties(s, soort, id, geld, nu) {
  const d = s.def, bt = (act, tekst, off = false) => button(tekst, `data-pc="${act}" data-soort="${soort}" data-id="${id}"`, { off, primary: !uit.length && !off });
  const uit = [];
  if (s.van === 'jou') {
    if (s.status === 'gehuurd') {
      uit.push(bt('zegop', 'Zeg op'));
      uit.push(bt('wissel', s.betaling === 'week' ? 'Betaal per dag' : 'Betaal per week'));
      if (s.schuld > 0) uit.push(bt('schuld', `Betaal ${euro(s.schuld)}`, geld < s.schuld));
    } else if (id !== PC.START_PERCEEL && id !== PC.START_ERF) uit.push(bt('verkoop', `Verkoop ${euro(Math.round(d.koop * PC.VERKOOP_FACTOR))}`));
    if (soort === 'perceel' && d.soort === 'akker') uit.push(bt('actief', getBedrijf().actief === id ? 'Werkt hier' : 'Werk hier', getBedrijf().actief === id));
    if (soort === 'erf') uit.push(bt('thuis', getBedrijf().thuis === id ? 'Thuis' : 'Maak thuis', getBedrijf().thuis === id));
  } else if (rangSlotVoor(soort, id)) {
    const slot = rangSlotVoor(soort, id);   // pas vanaf een hogere rang van Landbouw (#1373): de reden staat erbij
    uit.push(bt('slot', `Vanaf ${esc(slot.titel)}`, true));
    uit.push(`<span class="mut bd-slot">${esc(slot.tekst)}</span>`);
  } else {
    if (s.kunKopen) uit.push(bt('koop', `Koop ${euro(d.koop)}`, geld < d.koop));
    if (s.kunHuren) {
      uit.push(bt('huur-dag', `Huur ${euro(PC.huurBedrag(d, 'dag'))} per dag`, geld < PC.huurBedrag(d, 'dag')));
      uit.push(bt('huur-week', `Huur ${euro(PC.huurBedrag(d, 'week'))} per week`, geld < PC.huurBedrag(d, 'week')));
    }
  }
  uit.push(bt('kaart', 'Zet op kaart'));
  return uit.join('');
}

function parcelDetail(b, geld, x) {
  const d = x.def, bd = b.bedrijf;
  const what = x.van === 'jou' ? (x.status === 'gehuurd' ? `gehuurd per ${x.betaling}` : 'van jou') : 'van ' + d.eigenaar;
  const biggest = Math.max(...PC.PERCEEL_IDS.map((id) => PC.perceelDef(id).ha));
  const rank = (label, n) => `<span class="biz-dots"><span>${label}</span>${dots(Math.max(1, Math.round(n * 5)), 5, { label })}</span>`;
  const dag = PC.huurPerDag(bd), schuld = PC.openSchuld(bd);
  return fpHtml(d.soort === 'akker' ? 'gewas:graan' : 'gewas:gras', d.naam, 'l') + `<h3>${esc(d.naam)}</h3><div class="biz-facts">${fact('plek', d.plaats)}${fact('sleutel', what)}</div>` +
    rank('Grootte', d.ha / biggest) + rank('Bodem', d.bodem) + `<div class="biz-row biz-row--col">${acties(x, 'perceel', d.id, geld)}</div>` + note() +
    `<details class="bd-meer"><summary class="ds-z-link">Over dit land</summary><p>${d.soort === 'akker' ? 'Akker' : 'Weiland'} · ${String(d.ha).replace('.', ',')} ha · bodem ${PC.bodemNaam(d.bodem)}</p><p>${String(PC.totaalHa(bd)).replace('.', ',')} ha van jou · huur ${euro(dag)} per speldag${schuld ? ` · <b>achterstand ${euro(schuld)}</b>` : ''}</p>${rangRegel()}<p>Betaal je de huur te laat, dan gaat het perceel terug naar de verhuurder.</p></details>`;
}
function percelen(b, geld) {
  const all = PC.overzichtPercelen(b.bedrijf);
  const chosen = all.find((x) => x.def.id === pick.parcel) || all.find((x) => x.van !== 'jou') || all[0];
  const pins = all.map((x) => { const q = fieldPos(x.def.id); return { id: x.def.id, x: q.x, y: q.y, icon: x.def.soort === 'akker' ? 'oogst' : 'blad', label: x.def.naam, own: x.van === 'jou' }; });
  return page({ body: pinMapHtml(pins, chosen.def.id, { attr: 'data-bd-plek', label: 'Percelen' }), detail: parcelDetail(b, geld, chosen) });
}

// De hofwinkel van Hoeve Zeldenrust (farmshop.js, #1373): alleen als de hoeve van jou is; dicht met de reden, nooit een leeg blok.
function hofwinkelBlok() {
  if (!rangStand().hoeve) return '';
  const h = hofwinkelStand();
  const kop = `<p class="lb-titel"><b>Hofwinkel ${esc(h.merk)}</b> <span class="mut">· klanten nemen vandaag nog ${nl(h.over)} van ${nl(h.dagKg)} kg</span></p>`;
  if (!h.open) return kop + `<p class="mut">${esc(h.reden)}</p>`;
  const rijen = h.rijen.map((r) => `<div class="bd-rij"><span class="bd-naam"><b>${esc(r.naam)}</b><span class="mut"> · ${nl(r.kg)} kg op het erf · ${cent(r.prijsKg)} per kg</span></span>` +
    `<span class="bd-acties"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-pc="hofwinkel" data-gewas="${r.gewas}" data-kg="${Math.min(50, r.max) || 50}"${r.max > 0 ? '' : ' disabled'}>Verkoop ${nl(Math.min(50, r.max) || 50)} kg</button></span></div>`).join('');
  return kop + `<p class="mut">Wat op het erf van de hoeve ligt, verkoop je hier tegen een betere prijs dan de markt. Bewaar je oogst op Zeldenrust: maak de hoeve thuis.</p>` + rijen;
}
// De kudde van de hoeve en haar verzorging (herdchores.js, #1373): een klus per soort per speldag, een kleine bonus en ervaring, nooit een plicht.
function kuddeBlok() {
  const k = hoeveKudde();
  if (!k) return '';
  const kop = `<p class="lb-titel"><b>Kudde van de hoeve</b> <span class="mut">· ${nl(k.n)} ${esc(k.naam.toLowerCase())} op Weide Zeldenrust${k.sick > 0 ? ' · ziek: bel de dierenarts in Bezit' : ''}</span></p>`;
  const knoppen = dierklusAanbod(k.id).map((a) => `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-pc="dierklus" data-id="${k.id}" data-klus="${a.id}"${a.gedaan ? ' disabled' : ''}>${a.gedaan ? esc(a.naam) + ': gedaan' : esc(a.naam)}</button>`).join(' ');
  return kop + `<div class="bd-rij"><span class="bd-naam"><span class="mut">Verzorg de kudde zelf: een beetje meer opbrengst en ervaring in Landbouw. Het hoeft niet; de kudde leeft ook zonder.</span></span><span class="bd-acties">${knoppen}</span></div>`;
}
// Erf: every building, herd and counter as a card with a picture and at most one button; on the right everything about the chosen card.
function yardCards(b, geld) {
  const bd = b.bedrijf, cards = [];
  const all = PC.overzichtErven(bd);
  for (const x of all.filter((y) => y.van === 'jou')) {
    const d = x.def, used = PC.opslagGebruikt(bd, d.id), stored = Object.keys(bd.opslag[d.id] || {}).filter((g) => B.GEWASSEN[g]);
    const action = bd.thuis === d.id && b.schuur.kg > 0 ? button('Opslaan', 'data-pc="inschuur"') : stored.length ? button('Naar de schuur', `data-pc="uitschuur" data-id="${d.id}" data-gewas="${stored[0]}"`) : '';
    cards.push({ key: `erf:${d.id}`, picture: d.silo ? 'gebouw:silo' : 'gebouw:schuur', name: d.naam, extra: blocks(d.opslagKg ? used / d.opslagKg : 0, { label: 'Opslag' }), action, detail: () => yardDetail(b, geld, x) });
  }
  const herd = hoeveKudde();
  if (herd) {
    const todo = dierklusAanbod(herd.id).find((a) => !a.gedaan);
    cards.push({ key: 'herd', picture: animalKey(herd.sp) || 'dier:koe', name: herd.naam, extra: blocks(herd.n ? 1 - herd.sick / herd.n : 0, { label: 'Gezond' }), action: todo ? button(esc(todo.naam), `data-pc="dierklus" data-id="${herd.id}" data-klus="${todo.id}"`) : '', detail: () => kuddeBlok() + note() });
  }
  const bezit = getBezit();
  for (const r of bezit && bezit.parcels ? holdingRows(bezit, b, {}).filter((y) => y.herd && !(herd && y.id === herd.id)) : []) {
    const name = String(r.name).replace(/\s*\([A-Za-z]?\d+\)\s*$/, '');
    cards.push({
      key: `vee:${r.id}`, picture: animalKey(r.herd.sp) || 'dier:koe', name, extra: blocks(r.herd.n ? 1 - r.herd.sick / r.herd.n : 0, { label: 'Gezond' }),
      action: r.herd.sick > 0 ? button('Dierenarts', `data-vd="arts" data-id="${esc(r.id)}"`) : '',
      detail: () => `<h3>${esc(name)}</h3><div class="biz-facts">${fact('koe', `${r.herd.n} dieren`)}${r.herd.sick > 0 ? fact('waarschuwing', `${r.herd.sick} ziek`) : ''}</div>${button('Beheer', `data-bd="beheer" data-bd-id="${esc(r.id)}"`, { primary: true })}${note()}`,
    });
  }
  if (rangStand().hoeve) cards.push({ key: 'shop', sign: 'winkel', name: 'Hofwinkel', action: '', detail: () => hofwinkelBlok() + note() });
  const forSale = all.filter((y) => y.van !== 'jou');
  if (forSale.length) cards.push({ key: 'buy', sign: 'plus', name: 'Meer erven', action: '', detail: () => `<h3>Meer erven</h3><div class="biz-list">${forSale.map((x) => yardDetail(b, geld, x, true)).join('')}</div>${note()}` });
  if (handelBlok(bd) || maatschapBlok()) cards.push({ key: 'trade', sign: 'handdruk', name: 'Samen', action: '', detail: () => handelBlok(bd) + maatschapBlok() + note() });
  return cards;
}

function yardDetail(b, geld, x, short = false) {
  const d = x.def, bd = b.bedrijf, mine = x.van === 'jou';
  const buildings = ['huis', d.schuur ? 'schuur' : null, d.silo ? 'silo' : null].filter(Boolean).join(', ');
  const picture = d.silo ? 'gebouw:silo' : 'gebouw:schuur';
  const stored = mine ? Object.entries(bd.opslag[d.id] || {}).filter(([g]) => B.GEWASSEN[g]) : [];
  const store = mine ? (bd.thuis === d.id && b.schuur.kg > 0 ? button('Oogst uit de schuur opslaan', 'data-pc="inschuur"') : '') + stored.map(([g]) => button(`${esc(B.GEWASSEN[g].naam)} naar de schuur`, `data-pc="uitschuur" data-id="${d.id}" data-gewas="${g}"`)).join('') : '';
  const what = mine ? (x.status === 'gehuurd' ? `gehuurd per ${x.betaling}` : 'van jou') : 'van ' + d.eigenaar;
  const lines = `<p>${esc(buildings)} · ${d.machinePlekken} plekken voor machines</p>` +
    (mine ? `<p>Opslag ${nl(PC.opslagGebruikt(bd, d.id))} van ${nl(d.opslagKg)} kg${stored.length ? ': ' + stored.map(([g, kg]) => `${nl(kg)} kg ${esc(B.GEWASSEN[g].naam.toLowerCase())}`).join(', ') : ''}</p><p>Machineplekken ${PC.machinesOp(bd, d.id).length} van ${d.machinePlekken}</p>` : '');
  const more = `<details class="bd-meer"><summary class="ds-z-link">Over dit erf</summary>${lines}<p>Een erf heeft een huis, een schuur, soms silo's en plekken voor machines. De Zonnehoek blijft altijd van jou.</p></details>`;
  const body = `<h3>${esc(d.naam)}</h3><div class="biz-facts">${fact('plek', d.plaats)}${fact('sleutel', what)}${bd.thuis === d.id ? fact('thuis', `Je thuis is ${d.naam}`) : ''}</div><div class="biz-row biz-row--col">${acties(x, 'erf', d.id, geld)}${store}</div>${more}`;
  return short ? `<div class="bd-rij">${body}</div>` : fpHtml(picture, d.naam, 'l') + body + note();
}

function erf(b, geld) {
  const cards = yardCards(b, geld);
  const chosen = cards.find((c) => c.key === pick.yard) || cards[0];
  const tiles = cards.map((c) => card(picTile({ picture: c.picture ? fpHtml(c.picture, c.name, 'm') : '', sign: c.sign, label: c.name, extra: c.extra || '', selected: c.key === chosen.key, attrs: `data-bd-erf="${esc(c.key)}"` }), c.action));
  return page({ body: grid(tiles, 3, 'bd-erven'), detail: chosen.detail() });
}


const POST_NAAM = { zaaigoed: 'Zaaigoed', mest: 'Mest en spuitmiddel', machines: 'Machines en machinehuur', brandstof: 'Diesel', onderhoud: 'Onderhoud', huur: 'Huur van land en erf', loonwerk: 'Loonwerker', rente: 'Rente', aankoop: 'Aankopen' };

// Het kasboek: het resultaat sinds het begin, per veld, en per boekjaar (honderd speldagen) met de posten.
function kas(b) {
  const s = B.samenvatting(b);
  const velden = Object.entries(b.boek.velden).map(([id, v]) => `<span>${esc(PC.perceelDef(id).naam)}</span><span>${euro(v.omzet)} · ${euro(v.kosten)} · <b class="${v.omzet - v.kosten >= 0 ? 'g' : ''}">${euro(v.omzet - v.kosten)}</b> · ${nl(v.kg)} kg</span>`).join('');
  const jaren = Object.keys(b.boek.jaren).map(Number).sort((x, y) => y - x).slice(0, 4).map((j) => {
    const r = b.boek.jaren[j];
    const posten = Object.entries(r.posten).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${esc(POST_NAAM[k] || k)} ${euro(v)}`).join(' · ');
    return `<p><b>Boekjaar ${j}${j === B.boekjaar(b) ? ' (loopt)' : ''}</b>: omzet ${euro(r.omzet)}, kosten ${euro(r.kosten)}, resultaat <b class="${r.omzet - r.kosten >= 0 ? 'g' : ''}">${euro(r.omzet - r.kosten)}</b>${r.verkocht > 0 ? `, verkocht (geen omzet) ${euro(r.verkocht)}` : ''}<br><span class="mut">${posten || 'Nog geen kosten.'}</span></p>`;
  }).join('');
  const sb = b.boek.lening.schuld;
  const big = (sign, label, value) => `<div class="ds-z-tegel biz-tile">${fIcoon(sign)}<span class="ds-z-tegel__naam">${value}</span><small>${label}</small></div>`;
  return grid([big('pijl_omhoog', 'Omzet', euro(s.omzet)), big('pijl_omlaag', 'Uitgaven', euro(s.uitgaven)), big('geld', 'Winst', euro(s.winst))], 3, 'bd-cijfers') +
    `<details class="bd-meer"><summary class="ds-z-link">Per veld</summary><p class="mut">Omzet, kosten, resultaat en oogst</p>${velden ? `<div class="bd-kas">${velden}</div>` : '<p class="mut">Nog geen oogst of kosten per veld.</p>'}</details>` +
    `<details class="bd-meer"><summary class="ds-z-link">Per boekjaar</summary><p class="mut">Een boekjaar is honderd speldagen; aankopen staan erbij als kasstroom.</p>${jaren || '<p class="mut">Nog niets geboekt.</p>'}</details>` +
    `<details class="bd-meer"><summary class="ds-z-link">Meer cijfers</summary><div class="bd-kas"><span>Oogsten</span><span>${nl(s.oogsten)}</span><span>Leveringen</span><span>${nl(s.leveringen)}</span>${sb > 0 ? `<span>Schuld bij de bank</span><span>${euro(sb)}</span>` : ''}</div><p class="mut">Uitgaven zijn huur, zaaigoed, mest, machines, diesel en onderhoud. De opbrengst komt bij het afleveren, met de loonfactor van je loopbaan.</p></details>`;
}

// De bank (verzonnen): een kleine lening met een lage rente per speldag.
function bank(b, geld) {
  const l = b.boek.lening;
  const ruimte = B.leenRuimte(b);
  const stap = [1000, 5000, 10000];
  const pay = stap.map((x) => knop('los', `Los ${euro(x)} af`, { bedrag: x }, l.schuld <= 0 || geld < Math.min(x, l.schuld))).join('');
  return `<h3>Bank</h3><div class="biz-facts">${fact('bank', `Schuld ${euro(l.schuld)}`)}${fact('plus', `Te lenen ${euro(ruimte)}`)}</div>` +
    `<div class="biz-row">${stap.map((x) => knop('leen', `Leen ${euro(x)}`, { bedrag: x }, x > ruimte)).join('')}</div>` +
    `<div class="biz-row">${pay}${l.schuld > 0 ? knop('los', `Los alles af (${euro(l.schuld)})`, { bedrag: l.schuld }, geld < l.schuld) : ''}</div>${note()}` +
    `<details class="bd-meer"><summary class="ds-z-link">Uitleg lening</summary><p>${esc(B.LENING.bank)}, tot ${euro(B.LENING.max)}, rente ${(B.LENING.renteDag * 100).toFixed(2).replace('.', ',')}% per speldag. De rente komt bij je schuld; een lening is een keuze, geen noodzaak.</p><div class="bd-kas"><span>Opgenomen tot nu toe</span><span>${euro(l.opgenomen)}</span><span>Afgelost</span><span>${euro(l.afgelost)}</span><span>Rente betaald</span><span>${euro(l.rente)}</span></div></details>`;
}

let wereld = null;
// Handel met medespelers (#1380): zonder sessie of medespelers leeg; elke speler handelt met zijn eigen erven.
const maatschapBlok = () => { try { return partnershipHtml(wereld); } catch (e) { return ''; } };
const handelBlok = (bd) => { try { return boerHandelHtml(wereld, bd); } catch (e) { return ''; } };
function detail(b, geld) {
  switch (gekozen) {
    case 'percelen': return percelen(b, geld);
    case 'machines': return machines(b, geld);
    case 'erf': return erf(b, geld);
    case 'gewas': return gewas(b);
    case 'loon': return loon(b, geld);
    case 'beheer': return beheer();
    case 'team': return page({ body: teamView(wereld) });
    case 'kas': case 'bank': return page({ body: kas(b), detail: bank(b, geld) });
    case 'perceel': return page({ body: perceel(b, geld), detail: dagKaart() });
    default: return velden(b);
  }
}

// QoL (#985): een aankoop van €1.000 of meer vraagt een tweede druk, zoals de gewone winkel.
let geWapend = null;
function koopBevestiging(data) {
  let item = null;
  if (data.mc === 'koop-cat') item = PC.MACHINE_CATALOGUS[data.type];
  else if (data.pc === 'koop') item = PC.perceelOfErf(data.soort, data.id);
  else if (data.bdKoop) item = B.MACHINES[data.bdKoop];
  return item ? koopVraag(item.naam, item.koop) : '';
}
function tweedeDrukStap(data) {
  const vraag = koopBevestiging(data);
  const stap = tweedeDruk(geWapend, JSON.stringify(data), vraag, Date.now());
  geWapend = stap.armed;
  if (!stap.uitvoeren) melding = vraag;
  return stap.uitvoeren;
}

// Een knop in Percelen of Erf: doe het en geef de melding terug. Alles gaat via boerderijlive.js (geld en opslag).
function percelenActie(d, world) {
  const soort = d.soort, id = d.id, naamVan = (PC.perceelOfErf(soort, id) || {}).naam;
  const klaar = (r, tekst) => (r.ok ? tekst : r.reden);
  switch (d.pc) {
    case 'koop': { const r = koopPerceel(world, soort, id); return klaar(r, naamVan + ' gekocht voor ' + euro(r.prijs) + '.'); }
    case 'huur-dag': case 'huur-week': { const r = huurPerceel(world, soort, id, d.pc === 'huur-week' ? 'week' : 'dag'); return klaar(r, naamVan + ' gehuurd: ' + euro(r.bedrag) + ' betaald.'); }
    case 'zegop': return klaar(zegOpPerceel(soort, id), 'Je huur van ' + naamVan + ' is opgezegd.');
    case 'verkoop': { const r = verkoopPerceel(world, soort, id); return klaar(r, naamVan + ' verkocht voor ' + euro(r.opbrengst) + '.'); }
    case 'schuld': { const r = betaalSchuldPerceel(world, soort, id); return klaar(r, 'Achterstand betaald: ' + euro(r.bedrag) + '.'); }
    case 'wissel': { const x = (soort === 'erf' ? getBedrijf().erven : getBedrijf().percelen)[id]; return PC.wisselBetaling(getBedrijf(), soort, id, x && x.betaling === 'week' ? 'dag' : 'week') ? 'De betaling is aangepast na de huidige periode.' : 'Dat kan niet.'; }
    case 'actief': return zetActief(id) ? 'De boerderij werkt nu op ' + naamVan + '.' : 'Dat kan niet.';
    case 'thuis': return zetThuis(id) ? naamVan + ' is nu je thuis.' : 'Dat kan niet.';
    case 'dierklus': { const r = doeDierklus(world, d.id, d.klus); return r.text; }
    case 'hofwinkel': { const r = verkoopHofwinkel(world, d.gewas, Number(d.kg)); return r.ok ? `${nl(r.kg)} kg ${(B.GEWASSEN[d.gewas] || { naam: d.gewas }).naam.toLowerCase()} verkocht in de hofwinkel voor ${euro(r.betaald)}.` : r.reden; }
    case 'inschuur': { const r = schuurNaarErf(); return klaar(r, nl(r.kg) + ' kg opgeslagen op je thuis.'); }
    case 'uitschuur': { const r = erfNaarSchuur(id, d.gewas); return klaar(r, nl(r.kg) + ' kg staat weer in de werkschuur, klaar om af te leveren.'); }
    case 'kaart': {
      const x = soort === 'erf' ? PC.erfDef(id) : PC.perceelDef(id);
      const q = wereldPos(x, getBoerderij());
      setUserWaypoint(q[0], q[1], x.naam);
      return x.naam + ' staat op je kaart.';
    }
    default: return '';
  }
}

// Een knop bij Machines, het loonwerk, de Bank of de contracten: doe het en geef de melding terug (alles via boerderijlive.js: geld en opslag).
function machineActie(d, world) {
  const naam = (type) => (PC.MACHINE_CATALOGUS[type] || { naam: 'Machine' }).naam;
  const bd = getBedrijf();
  const m = d.uid ? M.vind(bd, d.uid) : null;
  switch (d.mc) {
    case 'contract': {
      const r = neemContract(d.id);
      return r.ok ? `Contract aangenomen: ${nl(r.contract.kg)} kg ${B.GEWASSEN[r.contract.gewas].naam.toLowerCase()} binnen ${CT.resterend(r.contract, getBoerderij().uren)} speluren.` : r.reden;
    }
    case 'koop-cat': { const r = koopMachineCat(world, d.type, bd.thuis); return r.ok ? `${naam(d.type)} gekocht voor ${euro(r.prijs)}. Hij staat op je erf met een volle tank.` : r.reden; }
    case 'huur-cat': { const r = huurMachineCat(world, d.type, bd.thuis); return r.ok ? `${naam(d.type)} gehuurd: ${euro(r.prijs)} voor de eerste dag. Daarna elke speldag; te laat betalen en hij gaat terug.` : r.reden; }
    case 'verkoop': { const nm = m ? naam(m.type) : ''; const r = verkoopMachineCat(world, d.uid); return r.ok ? `${nm} verkocht voor ${euro(r.bedrag)}.` : r.reden; }
    case 'terug': { const nm = m ? naam(m.type) : ''; const r = verkoopMachineCat(world, d.uid); return r.ok ? `${nm} is teruggebracht.` : r.reden; }
    case 'onderhoud': { const r = onderhoudMachine(world, d.uid); return r.ok ? `Onderhoudsbeurt klaar voor ${euro(r.kosten)}: de slijtage is weg.` : r.reden; }
    case 'loon': {
      const r = loonwerk(world, d.taak);
      return r.ok ? `${M.LOONWERKER.naam}: ${B.TAKEN[d.taak].naam.toLowerCase()} gedaan (${Math.round(M.LOONWERKER.kwaliteit * 100)}%) voor ${euro(r.kosten)}.` : r.reden;
    }
    case 'loon-lever': { const r = loonwerkAfleveren(world); return r.ok ? `${nl(r.kg)} kg afgeleverd: +${euro(r.betaald)} (de loonwerker kreeg ${euro(r.fee)}).` : r.reden; }
    case 'leen': { const r = leenGeld(world, Number(d.bedrag)); return r.ok ? `Je leende ${euro(r.bedrag)} bij ${B.LENING.bank}.` : r.reden; }
    case 'los': { const r = losAf(world, Number(d.bedrag)); return r.ok ? `Je loste ${euro(r.bedrag)} af.` : r.reden; }
    default: return '';
  }
}

// #669: bij aankomst bovenaan het scherm de keuze van vandaag (gewas, contract, verwachte winst), zodat de speler
// eerst plant en kiest en niet eerst drie tabbladen hoeft te lezen. De lange uitleg blijft in de tabbladen/Hulp.
function dagKaart() {
  const k = dagKeuze(getBoerderij());
  if (!k) return '';
  const machine = k.machine ? ` Machine: ${esc(k.machine.naam)}${k.machine.eigen ? ' (van jou)' : ` (huur ${euro(k.machine.huur)}/dag)`}.` : '';
  return `<div class="bd-dag" style="margin:0 0 8px"><p class="lb-titel"><b>Vandaag</b> <span class="mut">speldag ${k.dag + 1}</span></p><p class="mut">${esc(dagKeuzeTekst(k).replace(/^Vandaag: /, ''))}${machine}</p></div>`; // de kop zegt al Vandaag (#1244)
}

// Het menuonderdeel sluit of een ander onderdeel opent: plaatjes terug, live voorbeeld weg (geen GL-context, geen geheugen vast).
export const ruimBoerderijPlaatjes = ruimPlaatjes;

let actueelSluit = null;
const scrollBox = (el) => el.querySelector && el.querySelector('.ds-z-blad__hoofd');
// A tile picks something: the page keeps its scroll position and focus stays on the picked tile.
export function renderBoerderijPanel(el, world, sluit = null) {
  if (!el) return;
  const b = getBoerderij();
  gast = !!(world && world.coopRole === 'client');
  const geld = (world && world.money) || 0;
  wereld = world;
  if (sluit) actueelSluit = sluit;
  if (!PAGES.includes(gekozen)) gekozen = 'velden';
  const restore = keepFocus(el);
  const oudPane = scrollBox(el);
  const herstelScroll = bewaarScroll(oudPane, getekendOnderdeel === gekozen);
  getekendOnderdeel = gekozen;
  el.innerHTML = detail(b, geld);
  fillBars(el, bars);
  fitPinMap(el);
  vulPlaatjes(el);
  const nieuwPane = scrollBox(el);
  herstelScroll(nieuwPane);
  restore();
  // de selectie blijft in beeld: een focus die op een buur terechtkwam, scrolt alleen het blad, nooit het menublad
  if (nieuwPane && typeof document !== 'undefined' && document.activeElement && nieuwPane.contains(document.activeElement)) houInBeeld(nieuwPane, document.activeElement);
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    const opnieuw = () => renderBoerderijPanel(el, wereld, actueelSluit);
    el.addEventListener('click', (e) => {
      const cur = wereld, curSluit = actueelSluit;
      const o = e.target.closest('[data-bd]');
      const g = e.target.closest('[data-bd-gewas]');
      const k = e.target.closest('[data-bd-koop]');
      const w = e.target.closest('[data-bd-weg]');
      const naar = e.target.closest('[data-bd-naar]');
      const uitleg = e.target.closest('[data-bd-uitleg]');
      const pc = e.target.closest('[data-pc]');
      const mc = e.target.closest('[data-mc]');
      const vd = e.target.closest('[data-vd]');
      const bh = e.target.closest('[data-bh]');
      const ms = e.target.closest('[data-ms]');
      const tegel = e.target.closest('[data-bd-groep], [data-bd-veld], [data-bd-mach], [data-bd-erf], [data-bd-plek]');
      const alle = e.target.closest('[data-bd-alle]');
      // what you just bought, hired or rented stays on screen
      if (mc && mc.dataset.type) pick.machine = mc.dataset.type;
      if (pc && pc.dataset.soort === 'perceel') pick.parcel = pc.dataset.id;
      if (pc && pc.dataset.soort === 'erf') pick.yard = `erf:${pc.dataset.id}`;
      if (tegel) {
        const [attr, key] = [['bdGroep', 'group'], ['bdVeld', 'field'], ['bdMach', 'machine'], ['bdErf', 'yard'], ['bdPlek', 'parcel']].find(([a]) => tegel.dataset[a] !== undefined);
        pick[key] = tegel.dataset[attr]; melding = ''; opnieuw();
        const nu = el.querySelector(`[data-${attr.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${tegel.dataset[attr]}"]`);
        if (nu && nu.focus) nu.focus({ preventScroll: true });
        return;
      }
      if (alle) { teamWork(cur, alle.dataset); opnieuw(); return; }
      if (ms && !ms.disabled) { const r = partnershipClick(cur, ms.dataset); melding = r.text || ''; opnieuw(); const nu = el.querySelector(`[data-bd="${gekozen}"]`); if (nu && nu.focus) nu.focus({ preventScroll: true }); }
      else if (bh && !bh.disabled) { const r = boerHandelKlik(cur, bh.dataset, getBedrijf()); melding = r.text || ''; opnieuw(); const nu = el.querySelector(`[data-bd="${gekozen}"]`); if (nu && nu.focus) nu.focus({ preventScroll: true }); return; }
      if (vd) {
        // the sheet picks the field first: bezitui works on what it has picked
        if (vd.dataset.id && (vd.dataset.vd === 'oogst' || vd.dataset.vd === 'zaai')) veldenActie(cur, { vd: 'kies', id: vd.dataset.id });
        veldenActie(cur, vd.dataset); melding = bezitUi.msg || ''; opnieuw(); const nu = el.querySelector(`[data-vd="${vd.dataset.vd}"][data-id="${vd.dataset.id}"]`) || el.querySelector(`[data-vd="${vd.dataset.vd}"]`); if (nu && nu.focus) nu.focus({ preventScroll: true }); }
      else if (mc && !tweedeDrukStap(mc.dataset)) {
        const mcSel = `[data-mc="${mc.dataset.mc}"]${mc.dataset.id ? `[data-id="${mc.dataset.id}"]` : mc.dataset.type ? `[data-type="${mc.dataset.type}"]` : ''}`;
        opnieuw();
        const nu = el.querySelector(mcSel) || el.querySelector(`[data-bd="${gekozen}"]`);
        if (nu && nu.focus) nu.focus({ preventScroll: true });
      }
      else if (mc) { melding = machineActie(mc.dataset, cur); opnieuw(); const nu = el.querySelector(`[data-mc="${mc.dataset.mc}"]:not([disabled])`) || el.querySelector(`[data-bd="${gekozen}"]`); if (nu) nu.focus({ preventScroll: true }); }
      else if (pc && !tweedeDrukStap(pc.dataset)) {
        const pcSel = `[data-pc="${pc.dataset.pc}"]${pc.dataset.id ? `[data-id="${pc.dataset.id}"]` : ''}`;
        opnieuw();
        const nu = el.querySelector(pcSel) || el.querySelector(`[data-bd="${gekozen}"]`);
        if (nu && nu.focus) nu.focus({ preventScroll: true });
      }
      else if (pc) { melding = percelenActie(pc.dataset, cur); opnieuw(); const nu = el.querySelector(`[data-pc="${pc.dataset.pc}"][data-id="${pc.dataset.id}"]:not([disabled])`) || el.querySelector(`[data-pc][data-id="${pc.dataset.id}"]:not([disabled])`) || el.querySelector(`[data-bd="${gekozen}"]`); if (nu) nu.focus({ preventScroll: true }); }
      else if (uitleg) { zetUitlegGezien(); opnieuw(); }
      else if (naar) { const q = veldPlek(naar.dataset.bdNaar); setUserWaypoint(q.x, q.y, PC.perceelDef(naar.dataset.bdNaar).naam); if (cur && cur.addMessage) cur.addMessage(naar.dataset.bdSluit ? "Op weg naar je veld. Het doel staat op je kaart." : "Het veld staat op je kaart.", 3); if (naar.dataset.bdSluit && typeof curSluit === "function") curSluit(); }
      else if (w) { const q = getBoerderij().perceel || (([x, y]) => ({ x, y }))(wgsToWorld(53.2336, 6.4977)); setUserWaypoint(q.x, q.y, 'Eigen akker'); if (cur && cur.addMessage) cur.addMessage('De akker staat op je kaart.', 3); }
      else if (o) {
        gekozen = o.dataset.bd; melding = '';
        if (o.dataset.bdId) veldenActie(cur, { vd: 'kies', id: o.dataset.bdId });
        opnieuw(); const nu = el.querySelector(`[data-bd="${gekozen}"]`) || el.querySelector('[data-step-back]'); if (nu) nu.focus({ preventScroll: true });
      }
      else if (g) { kiesGewas(g.dataset.bdGewas); opnieuw(); const nu = el.querySelector(`[data-bd-gewas="${g.dataset.bdGewas}"]`); if (nu) nu.focus({ preventScroll: true }); }
      else if (k && !tweedeDrukStap(k.dataset)) {
        const kId = k.dataset.bdKoop;
        opnieuw();
        const nu = el.querySelector(`[data-bd-koop="${kId}"]`) || el.querySelector(`[data-bd="${gekozen}"]`);
        if (nu && nu.focus) nu.focus({ preventScroll: true });
      } else if (k) {
        const kId = k.dataset.bdKoop;
        const r = koopMachine(cur, kId);
        melding = r.ok ? `${B.MACHINES[kId].naam} gekocht voor ${euro(r.prijs)}.` : r.reden;
        opnieuw();
        const nu = el.querySelector(`[data-bd-koop="${kId}"]:not([disabled])`) || el.querySelector(`[data-bd="${gekozen}"]`);
        if (nu && nu.focus) nu.focus({ preventScroll: true });
      }
    });
  }
}

// Team does every parcel of the group in one go: it costs seed and loan work, so it takes a second press.
function teamWork(world, data) {
  const ids = fieldState(getBoerderij()).list.filter((x) => !x.farm && x.row.level === 'self').map((x) => x.id);
  const stap = tweedeDruk(geWapend, `alle:${data.bdAlle}:${ids.join()}`, `Team ${data.bdAlle === 'oogst' ? 'oogst' : 'zaait'} ${ids.length} velden. Zeker? Druk nog een keer.`, Date.now());
  geWapend = stap.armed;
  if (!stap.uitvoeren) { melding = `Team ${data.bdAlle === 'oogst' ? 'oogst' : 'zaait'} ${ids.length} velden. Zeker? Druk nog een keer.`; return; }
  bezitUi.sel.clear();
  for (const id of ids) bezitUi.sel.add(id);
  veldenActie(world, { vd: data.bdAlle });
  bezitUi.sel.clear();
  melding = bezitUi.msg || '';
}
