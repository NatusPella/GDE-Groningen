// The three screens of the truck career (#1570 to #1576): Beurs (the freight exchange), Wagenpark (the fleet) and Konvooi, in the Loopbanen panel under the
// vak Vrachtwagen. Components of the design system (DESIGN_SYSTEM.md, "Panels"): a segment bar for the tab, `.ds-z-rij` rows with one title line, one status
// line and one value, the one yellow `.ds-z-knop` per screen, `.ds-z-chip` and `.ds-z-balk` for state, `.ds-z-leeg` for the empty and locked states, no
// frame in a frame. The HTML is built from the view models of vrachtmodel.js; the actions change the state of vrachtstaat.js and the money of the world.
// No THREE; the HTML builders and `vrachtActie` run in node (scripts/vrachtui_test.mjs); only `bindVrachtPaneel` touches the DOM.
//
// Samen spelen: every screen shows the state of THIS player (his rank, his money, his fleet); the convoy tab lists the players of the session and
// offers a convoy or a trailer to a mate; nothing here is a host right.
import { escapeHtml as esc } from './htmlescape.js';
import { vracht, chooseOrder, rerollBoard, boardFor } from './vrachtstaat.js';
import { beursModel, parkModel, konvooiModel, TABS, TRUCK_PRICE } from './vrachtmodel.js';
import { buyTruck, buyUpgrade, service, hireDriver, fireDriver, candidates, dispatch, collect, UPGRADES } from './vrachtbedrijf.js';
import { repair, repairCost, refuel } from './vrachtrijden.js';
import { betaalBanenUitgave } from './sidejobwereld.js';
import { noteMoney } from './finance.js';
import { ontvang } from './economy.js';
import { convoyInvite, convoyAnswer, convoyLeave, convoyMembers, trailerOffer, trailerAnswer } from './vrachtkonvooinet.js';
import { rankOf, readOrder } from './vrachtbeurs.js';
import { ASSIST } from './vrachtgedrag.js';

let tab = 'beurs';
export const huidigeTab = () => tab;
export const zetTab = (t) => { if (TABS.some((x) => x.id === t)) tab = t; return tab; };

const CSS = `.vr-kop{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.vr-lijst{list-style:none;margin:8px 0;padding:0;display:grid;gap:6px}.vr-rij{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left}.vr-feiten{display:flex;gap:16px;margin:6px 0}.vr-acts{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.vr-hulp{display:flex;gap:6px;align-items:center;flex-wrap:wrap}`;
export const vrachtCss = () => CSS;

const tabsHtml = () => `<nav class="ds-z-segment ds-z-segment--klein" role="radiogroup" aria-label="Vrachtwagenchauffeur">${TABS.map((t) => `<button type="button" role="radio" class="${tab === t.id ? 'sel' : ''}" aria-checked="${tab === t.id}" data-vr-tab="${t.id}">${esc(t.naam)}</button>`).join('')}</nav>`;
const chip = (t, mod = '') => `<span class="ds-z-chip${mod ? ' ds-z-chip--' + mod : ''}">${esc(t)}</span>`;
const balk = (pct, label, mod = '') => `<div class="ds-z-balk${mod ? ' ds-z-balk--' + mod : ''}" style="--ds-z-w:${Math.max(0, Math.min(100, pct))}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span><span class="ds-z-balk__label">${esc(label)}</span></div>`;
const leegHtml = (l) => `<div class="ds-z-leeg"><h3 class="ds-z-leeg__kop">${esc(l.kop)}</h3><p class="ds-z-leeg__tekst">${esc(l.tekst)}</p>${l.actie === 'ververs' ? '<button type="button" class="ds-z-knop" data-vr-act="ververs">Ververs het bord</button>' : ''}</div>`;
const kopHtml = (k) => `<header class="vr-kop"><div><h3 class="ds-z-tussenkop">${esc(k.titel)}</h3><p class="mut">${esc(k.sub)}</p></div>${chip(k.status, 'primair')}</header>`;
const knop = (act, data, tekst, { kan = true, reden = '', primair = false } = {}) => `<button type="button" class="ds-z-knop${primair ? '' : ' ds-z-knop--secundair'}" data-vr-act="${act}"${data !== null && data !== undefined ? ` data-vr-data="${esc(String(data))}"` : ''}${kan ? '' : ' disabled'}${reden && !kan ? ` title="${esc(reden)}"` : ''}>${esc(tekst)}</button>`;

export function beursHtml(m) {
  const rijen = m.rows.map((r) => `<li><button type="button" class="ds-z-rij vr-rij${r.gekozen ? ' ds-z-rij--selectie' : ''}${r.slot ? ' ds-z-rij--uit' : ''}" data-vr-act="kies" data-vr-data="${esc(r.id)}"${r.slot ? ' disabled' : ''}${r.gekozen ? ' aria-current="true"' : ''} title="${esc(r.reden || r.lijn)}"><span><span class="ds-z-rij__naam">${esc(r.titel)}</span><span class="ds-z-rij__sub">${esc(r.sub)}${r.slot ? ` · ${esc(r.reden)}` : ''}</span></span><span class="ds-z-rij__waarde">${esc(r.waarde)}</span></button><div class="vr-feiten">${r.feiten.map((f) => `<span class="ds-z-feit"><b class="ds-z-feit__n">${esc(f.n)}</b> <span class="ds-z-feit__l">${esc(f.l)}</span></span>`).join('')}${chip(r.klasse)}${r.urgentie ? chip(r.urgentie) : ''}</div></li>`).join('');
  const hulp = `<div class="vr-hulp"><span class="ds-t-label">Achteruithulp</span><span class="ds-z-segment ds-z-segment--klein" role="radiogroup" aria-label="Achteruithulp">${m.assist.opties.map((o) => `<button type="button" role="radio" class="${o.aan ? 'sel' : ''}" aria-checked="${o.aan}" data-vr-act="hulp" data-vr-data="${o.v}">${esc(o.naam)}</button>`).join('')}</span></div>`;
  return kopHtml(m.kop) + `<p class="lb-kan">${esc(m.hero)}</p>` + (m.leeg ? leegHtml(m.leeg) : `<ul class="vr-lijst" aria-label="Opdrachten">${rijen}</ul><div class="vr-acts">${knop('ververs', null, 'Ververs het bord')}</div>`) + hulp;
}

export function parkHtml(m) {
  const trucks = m.trucks.map((t) => `<li class="vr-truck"><div class="ds-z-rij"><span><span class="ds-z-rij__naam">${esc(t.titel)}</span><span class="ds-z-rij__sub">${esc(t.sub)}</span></span><span class="ds-z-rij__waarde">${esc(t.waarde)}</span></div>${balk(100 - t.slijtage, `Conditie ${Math.round(100 - t.slijtage)}%${t.pech ? ` · kans op pech ${t.pech}%` : ''}`, t.slijtage > 50 ? 'laag' : '')}<div class="vr-acts">${t.ups.map((u) => knop('onderdeel', `${t.id}|${u.id}`, `${u.naam} ${u.klaar ? `${u.trap}/${u.max}` : `naar ${u.trap + 1}: €${u.kost}`}`, { kan: u.kan, reden: u.reden })).join('')}${knop('onderhoud', t.id, `Onderhoud €${t.onderhoud}`, { kan: t.kanOnderhoud, reden: t.slijtage <= 0 ? 'Niets te doen' : 'Te duur' })}</div></li>`).join('');
  const koop = m.koop.map((k) => `<li class="ds-z-rij">${`<span><span class="ds-z-rij__naam">${esc(k.naam)}</span><span class="ds-z-rij__sub">${esc(k.reden || 'Trekt een oplegger')}</span></span>`}${knop('koop', k.model, `Koop €${k.prijs}`, { kan: k.kan, reden: k.reden, primair: m.trucks.length === 0 && k.kan })}</li>`).join('');
  const ch = m.chauffeurs.map((c) => `<li class="ds-z-rij"><span><span class="ds-z-rij__naam">${esc(c.naam)}</span><span class="ds-z-rij__sub">Vaardigheid ${c.skill}% · houdt ${c.cut}% van de rit</span></span>${c.bezig ? chip('Onderweg', 'primair') : knop('stuur', c.id, 'Op rit sturen', { kan: c.kanSturen, reden: c.redenSturen }) + knop('ontslag', c.id, 'Afscheid nemen')}</li>`).join('');
  const kand = m.kandidaten.map((c) => `<li class="ds-z-rij"><span><span class="ds-z-rij__naam">${esc(c.name)}</span><span class="ds-z-rij__sub">${esc(c.slot || !c.kan ? c.reden : `Vaardigheid ${Math.round(c.skill * 100)}% · ${Math.round(c.cut * 100)}% van de rit`)}</span></span>${knop('huur', c.id, 'Inhuren', { kan: c.kan, reden: c.reden })}</li>`).join('');
  const dr = m.dr ? `<div class="vr-feiten"><span class="ds-z-feit"><b class="ds-z-feit__n">${m.dr.tank}%</b> <span class="ds-z-feit__l">tank</span></span><span class="ds-z-feit"><b class="ds-z-feit__n">${m.dr.moe}%</b> <span class="ds-z-feit__l">moe</span></span><span class="ds-z-feit"><b class="ds-z-feit__n">€${m.dr.boetes}</b> <span class="ds-z-feit__l">boetes</span></span><span class="ds-z-feit"><b class="ds-z-feit__n">${m.dr.schade}%</b> <span class="ds-z-feit__l">schade</span></span></div>${m.dr.tekort > 0 ? knop('tank', null, `Tanken (${m.dr.tankLiter} van ${m.dr.tankMax} liter)`) : ''}${m.dr.schade > 0 ? knop('repareer', null, `Repareer €${m.dr.reparatie}`) : ''}${m.dr.hint ? `<p class="mut">${esc(m.dr.hint)}</p>` : ''}` : '';
  return kopHtml(m.kop) + dr + (m.leeg ? leegHtml(m.leeg) : `<ul class="vr-lijst" aria-label="Je trucks">${trucks}</ul>`) +
    `<h4 class="ds-z-tussenkop">Truck kopen</h4><ul class="vr-lijst">${koop}</ul>` +
    (ch ? `<h4 class="ds-z-tussenkop">Je chauffeurs</h4><ul class="vr-lijst">${ch}</ul>` : '') + (kand ? `<h4 class="ds-z-tussenkop">Chauffeurs inhuren</h4><ul class="vr-lijst">${kand}</ul>` : '');
}

export function konvooiHtml(m) {
  const leden = m.leden.map((l) => `<li class="ds-z-rij"><span class="ds-z-rij__naam">${esc(l.naam)}</span></li>`).join('');
  const over = m.over.map((o) => `<li class="ds-z-rij"><span><span class="ds-z-rij__naam">${esc(o.naam)}</span><span class="ds-z-rij__sub">${esc(o.kan ? 'Staat dichtbij' : o.reden)}</span></span>${knop('overdragen', o.slot, 'Oplegger aanbieden', { kan: o.kan, reden: o.reden })}</li>`).join('');
  return kopHtml(m.kop) + (m.vraag ? `<p class="lb-kan">${esc(m.vraag.tekst)} ${knop('konvooi-ja', null, 'Ja, J', { primair: true })}${knop('konvooi-nee', null, 'Nee, N')}</p>` : '') +
    (m.aanbod ? `<p class="lb-kan">${esc(m.aanbod.tekst)} ${knop('oplegger-ja', null, 'Overnemen, J', { primair: true })}${knop('oplegger-nee', null, 'Nee, N')}</p>` : '') +
    (m.leeg ? leegHtml(m.leeg) : `<div class="vr-acts">${m.meedoen ? knop('konvooi-weg', null, 'Konvooi verlaten') : knop('konvooi-begin', null, 'Konvooi beginnen', { kan: m.kanBeginnen, reden: m.redenBeginnen, primair: true })}</div>` +
    (leden ? `<h4 class="ds-z-tussenkop">Rijdt mee</h4><ul class="vr-lijst">${leden}</ul>` : '') + (over ? `<h4 class="ds-z-tussenkop">Oplegger overdragen</h4><ul class="vr-lijst">${over}</ul>` : ''));
}

// The state around the screens: everything the models need, read from the world and the career.
export function vrachtContext(world, rank) {
  const s = vracht();
  const me = world && world.coopNet && world.coopNet.role === 'client' && world.coopNet.session ? world.coopNet.session.slot : 0;
  const names = {}; for (const r of (world && world.coopRoster) || []) if (r && Number.isInteger(r.slot)) names[r.slot] = String(r.naam || r.name || `Speler ${r.slot}`).slice(0, 24);
  return { world, s, rank: rankOf(rank), me, names };
}
export function vrachtPaneelHtml(world, rank) {
  const c = vrachtContext(world, rank), s = c.s, money = Math.floor((world && world.money) || 0);
  const here = 'groningen';
  let body;
  if (tab === 'park') body = parkHtml(parkModel({ fleet: s.fleet, rank: c.rank, money, driver: s.driver, seed: s.boardSeed, chosen: s.chosen }));
  else if (tab === 'konvooi') body = konvooiHtml(konvooiModel({ members: convoyMembers(world || {}), me: c.me, names: c.names, ask: world && world.vkAsk, offer: world && world.vkOffer, job: world && world.vrachtJob, players: (world && world.players) || [], rank: c.rank }));
  else body = beursHtml(beursModel({ rank: c.rank, board: boardFor(c.rank, here), chosen: s.chosen, assist: s.assist, here, takeover: s.overname }));
  return `<style>${CSS}</style><section class="lb-blok vr-paneel" aria-label="Vrachtwagenchauffeur">${tabsHtml()}${body}</section>`;
}

// The actions. `world` carries the money; the state is vrachtstaat.js. Returns { ok, melding } and never throws on bad input.
export function vrachtActie(world, act, data, rank) {
  const s = vracht(), r = rankOf(rank), geld = () => Math.floor((world && world.money) || 0);
  const betaal = (n) => betaalBanenUitgave(world, n, 'Vracht', noteMoney);
  const meld = (ok, melding) => ({ ok, melding });
  switch (act) {
    case 'kies': { const o = boardFor(r, 'groningen').find((x) => x.id === data); if (!o) return meld(false, 'Die opdracht ligt er niet meer.'); chooseOrder(o); return meld(true, 'Opdracht gekozen. Start je dienst bij Hunze Vrachtvervoer.'); }
    case 'ververs': rerollBoard(); s.chosen = null; return meld(true, 'Nieuw bord.');
    case 'hulp': { const v = Math.round(Number(data)); if (![0, 1, 2].includes(v)) return meld(false, ''); s.assist = v; return meld(true, v === ASSIST.off ? 'Achteruithulp uit.' : v === ASSIST.hints ? 'Achteruithulp: tips.' : 'Achteruithulp: stuurhulp.'); }
    case 'koop': { const p = TRUCK_PRICE[data]; if (!p) return meld(false, ''); const res = buyTruck(s.fleet, data, p, geld(), r); if (!res.ok) return meld(false, res.reason); betaal(res.cost); return meld(true, 'Truck gekocht.'); }
    case 'onderdeel': { const [tid, uid] = String(data).split('|'); const res = buyUpgrade(s.fleet, tid, uid, geld(), r); if (!res.ok) return meld(false, res.reason); betaal(res.cost); return meld(true, `${UPGRADES[uid].name} verbeterd.`); }
    case 'onderhoud': { const res = service(s.fleet, data, geld()); if (!res.ok) return meld(false, 'Dat kan nu niet.'); betaal(res.cost); return meld(true, 'Onderhoud klaar.'); }
    case 'tank': { const res = refuel(s.driver, 1, null, geld()); if (res.litres <= 0) return meld(false, s.driver.fuelL >= s.driver.tankL ? 'De tank zit vol.' : 'Te weinig geld om te tanken.'); betaal(res.cost); return meld(true, `Getankt: ${res.litres} liter voor €${res.cost}.`); }
    case 'repareer': { const kost = repairCost(s.driver); const res = repair(s.driver, geld()); if (!res.ok) return meld(false, 'Te duur.'); betaal(kost); return meld(true, 'Gerepareerd.'); }
    case 'huur': { const c = candidates(s.boardSeed, 3).find((x) => x.id === data); if (!c) return meld(false, ''); const res = hireDriver(s.fleet, c, r); return res.ok ? meld(true, `${c.name} werkt nu voor je.`) : meld(false, res.reason); }
    case 'stuur': {
      const d = s.fleet.drivers.find((x) => x.id === data), t = s.fleet.trucks.find((x) => !s.fleet.jobs.some((j) => j.truck === x.id));
      if (!d || !t || !s.chosen) return meld(false, 'Kies eerst een opdracht en zorg voor een vrije truck.');
      const res = dispatch(s.fleet, d.id, t.id, s.chosen, (world && world.time) || 0, r);
      if (!res.ok) return meld(false, res.reason);
      s.chosen = null; return meld(true, `${d.name} rijdt de opdracht.`);
    }
    case 'ontslag': return fireDriver(s.fleet, data) ? meld(true, 'Afscheid genomen.') : meld(false, 'Hij is onderweg.');
    case 'konvooi-begin': return convoyInvite(world) ? meld(true, 'Je vraagt de anderen om mee te rijden.') : meld(false, 'Dat kan alleen in Samen spelen.');
    case 'konvooi-ja': return meld(convoyAnswer(world, true), '');
    case 'konvooi-nee': return meld(convoyAnswer(world, false), '');
    case 'konvooi-weg': convoyLeave(world); return meld(true, 'Je rijdt niet meer mee.');
    case 'oplegger-ja': return meld(trailerAnswer(world, true), '');
    case 'oplegger-nee': return meld(trailerAnswer(world, false), '');
    case 'overdragen': { const job = world && world.vrachtJob; return job ? meld(trailerOffer(world, Math.round(Number(data)), job), '') : meld(false, 'Je hebt geen oplegger achter je truck.'); }
    default: return meld(false, '');
  }
}

// Collect the runs of the hired drivers that are done (call before drawing): the net pay goes into the wallet, once. Returns the euros.
export function vrachtOogst(world) {
  const s = vracht(), res = collect(s.fleet, (world && world.time) || 0);
  if (res.total > 0 && world) { noteMoney('Vracht'); ontvang(world, res.total); if (world.coopNet && world.coopNet.role === 'client') world.coopVerdiend = (world.coopVerdiend || 0) + res.total; if (world.addMessage) world.addMessage(`Je chauffeurs leverden €${res.total} op.`, 4); }
  return res.total;
}

// The DOM side: one delegated click handler on the host element. `rerender()` draws the panel again; `rank()` is the current rank of the player.
export function bindVrachtPaneel(el, world, rank, rerender) {
  if (!el || el.dataset.vrBound) return;
  el.dataset.vrBound = '1';
  el.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-vr-tab]');
    if (t) { zetTab(t.dataset.vrTab); rerender(); return; }
    const a = e.target.closest && e.target.closest('[data-vr-act]');
    if (!a || a.disabled) return;
    const res = vrachtActie(world, a.dataset.vrAct, a.dataset.vrData, rank());
    if (res.melding && world && world.addMessage) world.addMessage(res.melding, 3);
    rerender();
  });
}
