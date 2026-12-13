// Samen spelen (#95, #377): de lijst met spelers. Pure logica: per speler de online-avatar (#455: naam en kleur, met het
// personage als terugval), vorm, verbinding (met ping in ms waar bekend), wat die speler doet (te voet, in een voertuig, aan
// het stuur, in een opdracht) en de afstand. De lijst staat in het scherm als je Tab ingedrukt houdt en in het onderdeel
// Spelers van het pauzemenu (coopspelersui.js); er staat niets permanent in beeld.

import { charInfo } from './coopplayers.js';
import { verbindingNiveau } from './samensignaal.js';
import { pvpInSpel, isPassief } from './cooppvp.js';
import { groepen as groepenLijst } from './coopmissie.js';
import { richtingVan } from './playerstatus.js';

export const VORM_TEKEN = { driehoek: '▲', ruit: '◆', vierkant: '■', cirkel: '●', vijfhoek: '⬟', ster: '★', plus: '✚', kruis: '✖', maan: '☾', hart: '♥', bliksem: 'ϟ', druppel: '◖', blok: '▮', golf: '≈', schild: '⬢', bloem: '✿', zeshoek: '⬣' };
export const VERBINDING_TEKST = { ok: 'goed', lag: 'hapert', lost: 'weg' };

// Een spelerskleur komt in een style-attribuut (coopspelersui.js rijHtml): alleen '#rrggbb' komt door,
// ook als een (aangepaste) host iets anders meestuurt (#592). Escapen alleen is niet genoeg: `;` en `(`
// overleven esc() en zouden CSS (en daarmee een externe url) kunnen injecteren.
const HEX_KLEUR = /^#[0-9a-f]{6}$/i;
export const veiligeKleur = (kleur, terug = '#cccccc') => (HEX_KLEUR.test(String(kleur || '')) ? String(kleur) : terug);

export function afstandTekst(d) {
  if (!Number.isFinite(d)) return '';
  if (d < 15) return 'bij je';
  const m = Math.round(d / 10) * 10; // eerst afronden: 996 m werd "1000 m" terwijl 1004 m "1,0 km" werd
  return m >= 1000 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`;
}

// De groepen die deze speler kent (#492): de gastheer alle groepen uit het register, een gast alleen de groep waar hij bij hoort.
// Een gast kent de leider uit het missie-bericht van de host (coopworld.js leesMissieBericht); een ouder bericht zonder leider
// laat hem weg, dan staat er alleen de groep zonder "leidt". Een toeschouwer (deelnemer: false) hoort bij geen groep en ziet niets.
export function groepenVoor(world, mijnSlot = 0) {
  if (!world) return [];
  if (world.coopRole === 'host') {
    return world.coopGroepen ? groepenLijst(world.coopGroepen).map((g) => ({ id: g.id, label: g.label, leider: g.leider, deelnemers: g.deelnemers })) : [];
  }
  const g = world.coopGroep;
  if (!g || !g.id || g.deelnemer === false) return [];
  const m = world.coopMissie || world.coopHostMissie;
  const leider = m && m.id === g.id && Number.isInteger(m.leider) ? m.leider : null;
  return [{ id: g.id, label: g.label || (m && m.id === g.id ? m.label : '') || '', leider, deelnemers: [...(leider != null ? [leider] : []), mijnSlot] }];
}

// Wat de spelerslijst bij deze speler zet (#492): de leider "leidt <label>", een deelnemer zijn groep, een niet-deelnemer niets.
// De leider telt altijd als deelnemer, ook als de deelnemerslijst van de host hem (nog) niet noemt.
export function groepTekstVoor(g, slot) {
  if (!g) return '';
  if (g.leider === slot) return `leidt ${g.label || 'de groep'}`;
  if (!(g.deelnemers || []).includes(slot)) return '';
  return g.label || '';
}

// opts: { mijnSlot, roster (world.coopRoster), partners (world.coopPartners), mijn: { x, y, inVoertuig, rijdt }, rtt: (slot) => ms | null, opdracht: label | null, groepen }
export function spelersRijen({ mijnSlot = 0, roster = [], partners = [], mijn = null, rtt = () => null, opdracht = null, pvp = null, groepen = [] } = {}) {
  const rijen = [];
  for (const r of roster || []) {
    if (!r || !Number.isInteger(r.slot)) continue;
    const jij = r.slot === mijnSlot;
    const p = (partners || []).find((x) => x.slot === r.slot) || null;
    let doet;
    if (jij) doet = mijn && mijn.rijdt ? 'aan het stuur' : mijn && mijn.inVoertuig ? 'in een voertuig' : 'te voet';
    else doet = p ? p.tekst : 'onbekend';
    // je eigen opdracht (#452, #455): die van jou, niet die van een andere groep of van een vaste plek
    if (opdracht && jij && !(p && p.status === 'neer')) doet += ' · in opdracht';
    let afstand = null;
    if (!jij && p && p.zichtbaar && mijn && Number.isFinite(mijn.x) && Number.isFinite(p.x)) afstand = Math.hypot(p.x - mijn.x, p.y - mijn.y);
    const ms = rtt(r.slot);
    const c = charInfo(r.char) || {}; // terugval zonder online-avatar: naam, kleur en vorm van het personage (een gast krijgt van wie het spel opende alleen plek en personage)
    const av = r.avatar && typeof r.avatar === 'object' ? r.avatar : {}; // (#455) de eigen online-avatar gaat voor de naam en kleur van het personage
    const g = (groepen || []).find((x) => x && (x.leider === r.slot || (x.deelnemers || []).includes(r.slot))) || null; // de groep van deze speler (#492)
    rijen.push({
      slot: r.slot, naam: av.naam || r.naam || c.naam || '?', kleur: veiligeKleur(av.kleur, veiligeKleur(r.kleur, veiligeKleur(c.kleur))), vorm: r.vorm || c.vorm || 'cirkel', jij,
      verbinding: r.verbinding || 'ok', verbindingTekst: VERBINDING_TEKST[r.verbinding || 'ok'] || 'goed', ms: Number.isFinite(ms) ? Math.round(ms) : null, niveau: verbindingNiveau({ verbinding: r.verbinding || 'ok', ms }),
      passief: isPassief(pvp, r.slot), pvpInSpel: pvpInSpel(pvp), // #447: wie passief is; de stand telt als zichtbaar zodra iemand bewust op actief staat
      groep: groepTekstVoor(g, r.slot), leidt: !!(g && g.leider === r.slot), // "leidt <label>" of alleen de groep; een niet-deelnemer niets (#492)
      doet, afstand, afstandTekst: afstandTekst(afstand), richting: afstand != null ? richtingVan(mijn, p) : null, x: p && p.zichtbaar ? p.x : null, y: p && p.zichtbaar ? p.y : null,
    });
  }
  // jij bovenaan, daarna op plek
  return rijen.sort((a, b) => (a.jij ? -1 : b.jij ? 1 : a.slot - b.slot));
}

// Een regel in de lijst als platte tekst (tests, schermlezers): "Tessa · te voet · leidt Het Loket · goed 34 ms · 40 m"
export function rijTekst(r) {
  const naam = r.jij ? `${r.naam} (jij)` : r.naam;
  return [naam, r.doet, r.groep, r.verbindingTekst + (r.ms != null ? ` ${r.ms} ms` : ''), r.afstandTekst, r.pvpInSpel ? (r.passief ? 'passief' : 'actief') : ''].filter(Boolean).join(' · ');
}

// Eruit zetten (#434): alleen wie het spel opende, en nooit zichzelf of plek 0. Daarna speelt iedereen gewoon door:
// een plek heeft geen verhaalrol die terug moet (#455).
export const kanEruitZetten = (rol, r) => rol === 'host' && !!r && !r.jij && r.slot !== 0;
// Het spel overdragen (#439): de knop bij een speler (coophostwisselnet.js doet de overdracht, coophostwissel.js is de pure basis).
export const kanOverdragen = (rol, r) => kanEruitZetten(rol, r);
export const overdragenKnopTekst = 'Spel overdragen';
// #1566: een gast kan het niet zelf overdragen (het spel loopt op de computer van wie het opende), maar wel vragen: de host beslist alleen of hij het doet.
export const kanOverdrachtVragen = (rol, r) => rol !== 'host' && !!r && !r.jij && r.slot === 0;
export const vraagOverdrachtKnopTekst = 'Vraag het spel over te dragen';
export const vraagOverdrachtVerstuurd = (naam) => `Je hebt ${naam} gevraagd het spel aan jou over te dragen. ${naam} beslist zelf.`;
export const vraagOverdrachtBinnen = (naam) => `${naam} vraagt of jij het spel wilt overdragen. Open de spelerslijst en kies Spel overdragen bij ${naam}, of doe niets.`;
export const eruitKnopTekst = (bevestig) => (bevestig ? 'Zeker weten?' : 'Eruit zetten');
export const eruitGezetTekst = (r) => `${r.naam} is uit het spel gezet. De anderen spelen door.`;
// #971: de grijze knop rechtsonder heette alleen "Spelers" en niemand wist wat hij deed.
// Een duidelijke naam plus uitleg; de teller staat erbij zodat je ziet dat het een lijst is.
export const SPELERS_KNOP = { label: 'Spelerslijst', title: 'Bekijk wie er meespeelt (of houd Tab ingedrukt)' };
export function spelersKnopTekst(aantal = 0) {
  const n = Number.isFinite(aantal) ? Math.max(0, Math.round(aantal)) : 0;
  return n > 1 ? `${SPELERS_KNOP.label} · ${n}` : SPELERS_KNOP.label;
}
// wat de weggestuurde gast ziet; 'spel gestopt' is stoppen voor iedereen
// Geen kamercode meer in de melding (#QoL): de host laat bij het eruit zetten meteen een nieuwe kamer
// rouleren (coopnet.js removeGuest), dus de code die de gast hier kreeg was al ongeldig en hij wachtte
// 30 s op een verbinding die nooit kwam. Alleen een koppelcode van de IP-route komt hier nooit in beeld:
// die bevat een adres.
export const wegMelding = (reden, opener) => (reden === 'spel gestopt'
  ? `${opener} heeft het spel gestopt. Je speelt weer in je eigen spel.`
  : `${opener} heeft je uit het spel gezet. Je speelt weer in je eigen spel, waar je gebleven was. Vraag ${opener} om de nieuwe kamercode als je weer mee wilt doen.`);
