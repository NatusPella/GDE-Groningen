// Hostwissel en wegvallen: de tijden en de teksten die de spelers zien (#1474, S3). Puur: geen net, geen DOM.
// De regels zelf (wie volgt op, hoe lang wacht de groep) staan in coophostwissel.js en coophostwisselnet.js; hier staat
// de rekening eroverheen: hoe lang duurt een overname in het slechtste geval, wat zeggen we erbij en wat moet na afloop nog
// kloppen (niemand verliest geld, voortgang of beloning, wie terugkomt is gast met zijn eigen spel).
// Samen spelen: elke speler rekent dit lokaal uit dezelfde lijst, dus er gaat niets extra over het net.
import { STILTE_S, BEURT_S, EERSTE_EXTRA_S, MAX_RANG, beurtOp } from './coophostwissel.js';

// De duur van de beurt van opvolger i: de eerste krijgt extra tijd (zijn kamer moet nog open), de rest BEURT_S.
export const beurtDuur = (i) => (i === 0 ? BEURT_S + EERSTE_EXTRA_S : BEURT_S);

// De begroting van een overname, gerekend vanaf het laatste bericht van wie het spel opende: eerst STILTE_S stilte, dan de beurten van de
// opvolgers achter elkaar. `lijst` is de rangorde van opvolgers ([{ slot }]). eerste: wanneer de eerste opvolger uiterlijk klaar moet
// zijn; totaal: wanneer de laatste beurt voorbij is (daarna speelt iedereen weer zijn eigen spel).
export function failoverBegroting(lijst) {
  const rang = (Array.isArray(lijst) ? lijst : []).slice(0, MAX_RANG);
  let t = STILTE_S;
  const beurten = rang.map((r, i) => { const van = t; t += beurtDuur(i); return { slot: r.slot, van, tot: t, duur: beurtDuur(i) }; });
  return { stilte: STILTE_S, beurten, eerste: beurten.length ? beurten[0].tot : STILTE_S, totaal: t };
}

// Welke opvolger is `sinds` seconden na het laatste bericht aan de beurt? index -1: nog in de stilte; beurten.length: voorbij.
export function beurtBij(begroting, sinds) {
  if (!(sinds >= begroting.stilte)) return -1;
  return beurtOp(begroting.beurten.map((b) => ({ duur: b.duur })), sinds - begroting.stilte);
}

// Hoeveel seconden hooguit nog, afgerond omhoog op vijf (geen valse nauwkeurigheid), of null als de overname voorbij is of niet kan.
export function resterend(begroting, sinds) {
  if (!begroting.beurten.length || !(sinds >= 0)) return null;
  const i = beurtBij(begroting, sinds);
  if (i >= begroting.beurten.length) return null;
  const tot = i < 0 ? begroting.eerste : begroting.beurten[i].tot;
  return Math.max(5, Math.ceil((tot - sinds) / 5) * 5);
}

// De melding als de beurt naar de volgende opvolger gaat (de vorige kreeg zijn kamer niet open of niemand kon aansluiten).
export function beurtWisselTekst({ naam, ik = false, beurt = 1, totaal = 1 } = {}) {
  const wie = ik ? 'Jij neemt het nu over' : `${naam || 'De ander'} neemt het nu over`;
  return `Het duurde te lang. ${wie} (opvolger ${beurt + 1} van ${Math.max(totaal, beurt + 1)}). Even wachten.`;
}

// De regel in de pauze: wie neemt over en hoe lang het hooguit duurt.
export function wachtRegel({ naam, ik = false, hooguit = null } = {}) {
  const wie = ik ? 'Jij neemt het spel over' : `${naam || 'De ander'} neemt het spel over`;
  return hooguit ? `${wie}. Nog hooguit ${hooguit} seconden.` : `${wie}.`;
}

// Wat nog klopt na een wissel. voor en na: { [naam]: { geld, missies: [id], prestaties: [id], beloningen: [id] } } per speler (de eigen
// voortgang, #429). Geeft de verliezen als lijst teksten; leeg = niets verloren. `toegestaan.geld[naam]`: een bedrag dat de speler
// bewust uitgaf tijdens de wissel (een koop). Een speler die uit `na` ontbreekt is een verlies (zijn voortgang is weg).
export function voortgangVerlies(voor, na, toegestaan = {}) {
  const uit = [];
  for (const naam of Object.keys(voor || {})) {
    const a = voor[naam], b = (na || {})[naam];
    if (!b) { uit.push(`${naam}: de voortgang ontbreekt na de wissel`); continue; }
    const mag = (toegestaan.geld && toegestaan.geld[naam]) || 0;
    if (Number.isFinite(a.geld) && Number.isFinite(b.geld) && b.geld < a.geld - mag) uit.push(`${naam}: ${a.geld - mag - b.geld} geld kwijt`);
    for (const [sleutel, woord] of [['missies', 'missie'], ['prestaties', 'prestatie'], ['beloningen', 'beloning']]) {
      const nu = new Set(b[sleutel] || []);
      for (const id of a[sleutel] || []) if (!nu.has(id)) uit.push(`${naam}: ${woord} ${id} kwijt`);
    }
  }
  return uit;
}

// Een beloning komt nooit twee keer bij dezelfde speler (een wissel mag een uitbetaling niet herhalen): elk beloningsid staat hooguit een keer.
export function dubbeleBeloning(na) {
  const uit = [];
  for (const naam of Object.keys(na || {})) {
    const teller = new Map();
    for (const id of (na[naam] && na[naam].beloningen) || []) teller.set(id, (teller.get(id) || 0) + 1);
    for (const [id, k] of teller) if (k > 1) uit.push(`${naam}: beloning ${id} staat ${k} keer`);
  }
  return uit;
}

// Wie terugkomt na een wegval (de vorige host, of een gast die even weg was): altijd gast bij wie het spel nu heeft, nooit een tweede host,
// met zijn eigen voortgang. nieuweHost: de naam van wie het spel nu heeft (of null als er niemand meer is).
export function terugkeerPlan({ wasHost = false, nieuweHost = null } = {}) {
  if (!nieuweHost) return { rol: 'eigen', tekst: 'Er is niemand meer in het gezamenlijke spel. Je speelt weer in je eigen spel met je eigen geld en voortgang.' };
  return {
    rol: 'gast',
    tekst: wasHost
      ? `Je was even weg. ${nieuweHost} heeft het spel nu; je speelt mee met je eigen geld en voortgang. Wil je het spel terug, vraag het dan zelf.`
      : `Je bent terug. Je speelt mee in het spel van ${nieuweHost}, met je eigen geld en voortgang.`,
  };
}
