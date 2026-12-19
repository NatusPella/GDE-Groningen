// The screen of goods between careers (#1379): what a carrier sees (offers to take along, the chains, the hold), what a consignee answers and what a shipper offers. Every player sees the same
// block, in the snack screen (Feesten en kermis, en handel) and in the card of the water career; whoever has the goods, a ship or a truck uses it (nobody is the host, ADR 0069).
import * as FL from './freightlive.js';
import * as FC from './freightchain.js';
import * as SL from './snacklive.js';
import { sectionCard, holdingButton } from './holdingcards.js';
import { escapeHtml as esc } from './htmlescape.js';
import { euro } from './geldtekst.js';
import { GOODS } from './deliveries.js';

const btn = (act, text, extra = '', uit = false) => holdingButton('data-sn', 'vracht', text, ` data-vr="${act}"${extra}`, uit, false);
const label = (g) => (GOODS[g] ? GOODS[g].label.toLowerCase() : g);
const eenheid = (g) => (GOODS[g] && GOODS[g].unit === 'pcs' ? 'stuks' : 'kg');
const naam = (partners, slot) => { const p = partners.find((x) => x.slot === slot); return p ? p.naam : 'een medespeler'; };

// The HTML block; '' when there is nothing to show and nobody to trade with.
// kind: 'water' or 'truck' when the screen sits in that career (then a leg-1 offer can be taken along); null in the snack screen (carrying needs a career).
export function vrachtHtml(w, kind = null) {
  const v = FL.view(), partners = SL.handelPartners(w), stock = SL.handelView(w).voorraad.filter((g) => g.kg >= 10);
  if (!partners.length && !v.waiting.length && !v.chains.length && !v.hold.length) return '';
  const wacht = v.waiting.map((o) => o.leg === 'laden'
    ? `<div class="bz-rij-tussen" data-vracht-laden="${esc(o.id)}"><span>${esc(o.naam || 'Een medespeler')} vraagt je ${o.aantal} ${eenheid(o.goed)} ${esc(label(o.goed))} mee te nemen (waarde ${euro(o.prijs)}, jij betaalt die en krijgt het vrachtloon bij de aflevering${kind === 'water' ? '; je vaart haar zelf met een binnenvaartschip' : ''})</span><span>${!kind ? '<span class="bz-hulp">Open Loopbanen, Binnenvaart of Vrachtwagen, om haar mee te nemen.</span>' : partners.filter((p) => p.slot !== o.van).map((p) => btn('neem', `${kind === 'water' ? 'Vaar' : 'Breng'} naar ${esc(p.naam)}, ${euro(FC.feeFor(o.prijs))}`, ` data-id="${esc(o.id)}" data-to="${p.slot}" data-fee="${FC.feeFor(o.prijs)}" data-kind="${kind}"`)).join('') || '<span class="bz-hulp">Geen andere speler om naartoe te brengen.</span>'}${btn('nee', 'Nee', ` data-id="${esc(o.id)}"`)}</span></div>`
    : `<div class="bz-rij-tussen" data-vracht-lever="${esc(o.id)}"><span>${esc(o.naam || 'Een medespeler')} brengt je ${o.aantal} ${eenheid(o.goed)} ${esc(label(o.goed))} voor ${euro(o.prijs)}</span><span>${btn('ja', 'Ja', ` data-id="${esc(o.id)}"`)}${btn('nee', 'Nee', ` data-id="${esc(o.id)}"`)}</span></div>`).join('');
  const ketens = v.chains.map((c) => `<div class="bz-rij-tussen" data-vracht-keten="${esc(c.id)}"><span><b>${c.amount} ${eenheid(c.good)} ${esc(label(c.good))}</b>: ${esc(c.text)}</span>${c.phase === 'stranded' ? `<span>${partners.map((p) => btn('om', `Aanbieden aan ${esc(p.naam)}`, ` data-id="${esc(c.id)}" data-to="${p.slot}"`)).join('')}</span>` : ''}</div>`).join('');
  const ruim = v.hold.length ? `<p class="bz-hulp" data-vracht-ruim>In je ruim: ${v.hold.map((h) => `${h.amount} ${eenheid(h.good)} ${esc(h.label.toLowerCase())}`).join(', ')}</p>` : '<p class="bz-hulp" data-vracht-ruim>Je ruim is leeg.</p>';
  const bied = partners.length ? stock.map((g) => `<div class="bz-rij-tussen" data-vracht-bied="${esc(g.id)}"><span>Laat ${esc(g.label.toLowerCase())} brengen (10 kg, waarde ${euro(FC.valueOf(g.id, 10))})</span><span>${partners.map((p) => btn('bied', esc(p.naam), ` data-id="${esc(g.id)}" data-to="${p.slot}"`)).join('')}</span></div>`).join('') : '<p class="bz-hulp">Vracht laten brengen kan zodra je met anderen speelt.</p>';
  return sectionCard('vracht', 'vlag', 'Vracht tussen spelers', `${wacht}${ketens}${ruim}<h4 class="m-h3">Een lading laten brengen</h4>${bied}`, { count: v.chains.filter((c) => c.phase === 'offered' || c.phase === 'sent' || c.phase === 'loaded').length || '' });
}

// A click on one of the buttons above (dataset of the button). Returns { ok, text }.
export function vrachtKlik(w, d) {
  const a = d.vr, id = d.id, to = Number(d.to);
  if (a === 'neem') return FL.takeLoad(w, id.replace(/-1$/, ''), d.kind === 'truck' ? 'truck' : 'water', to, Number(d.fee) || 0, d.kind !== 'truck');   // een lading op het water vaar je zelf (#1376)
  if (a === 'nee') return FL.refuse(w, id);
  if (a === 'ja') return FL.takeDelivery(w, id);
  if (a === 'om') { const r = FL.reroute(w, id, to); return r.ok ? { ok: true, text: 'De lading wordt aan een ander aangeboden.' } : { ok: false, text: 'Dat kan nu niet.' }; }
  if (a === 'bied') return FL.offer(w, to, id, 10);
  return { ok: false, text: '' };
}

// The buttons of the block outside the snack screen (the career panels): one delegated listener per root. getWorld() gives the world, done() redraws.
export function bindVrachtKnoppen(root, getWorld, done) {
  if (!root || root.dataset.vrachtBound) return;
  root.dataset.vrachtBound = '1';
  root.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-sn="vracht"]');
    if (!b || b.disabled) return;
    const w = getWorld(), r = vrachtKlik(w, b.dataset);
    if (r.text && w && w.addMessage) w.addMessage(r.text, 3);
    if (done) done();
  });
}

