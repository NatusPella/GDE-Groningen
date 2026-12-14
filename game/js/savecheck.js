// De wijzigingsdetector van de autosave (#1587): in plaats van elke 2 s alle bewaarsecties in één keer te
// serialiseren, krijgt elke controletik één sectie (roulerend). Een volledige ronde duurt even lang als
// de oude vaste controle, maar een tik kost ongeveer 1/N. Puur: geen opslag, geen three.
//
// Een sectie is { naam, geld?, sig(w) }: sig geeft een tekst voor die sectie. De sectie met geld: true
// (geld en grootboek) krijgt een langere debounce, zie savegame.js (golf3-p27).

/** Eerste meting van alle secties; een sectie die gooit krijgt de oude waarde (of null). */
export function basisSigs(secties, w, oud = null) {
  return secties.map((s, i) => { try { return s.sig(w); } catch (e) { return oud ? oud[i] : null; } });
}

/**
 * Meet één sectie. `sigs` is de stand van de vorige metingen (of null: de eerste ronde legt alleen de
 * basis vast, zonder te melden). Geeft { sigs, volgende, verdict } met verdict 'geen' | 'geld' | 'andere'.
 */
export function volgendeTik(secties, sigs, idx, w) {
  const n = secties.length;
  const i = ((idx % n) + n) % n;
  const volgende = (i + 1) % n;
  let nieuw;
  try { nieuw = secties[i].sig(w); } catch (e) { return { sigs, volgende, verdict: 'geen' }; }
  if (sigs === null) {
    const basis = new Array(n).fill(null);
    basis[i] = nieuw;
    return { sigs: basis, volgende, verdict: 'geen' };
  }
  const oud = sigs[i];
  sigs[i] = nieuw;
  if (oud === null || oud === undefined || oud === nieuw) return { sigs, volgende, verdict: 'geen' };
  return { sigs, volgende, verdict: secties[i].geld ? 'geld' : 'andere' };
}
