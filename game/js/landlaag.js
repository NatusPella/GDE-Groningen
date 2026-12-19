// Zichtbaar werk bij samen boeren (Farming: maatschap en samen werken aan één veld): de kaartlaag Land (kleur per fase van een gedeeld veld), de voortgangsstrook
// en het Boerderij-overzicht van de maatschap. Puur: leest alleen de stand van farmsamennet.js (w.farmSamen), geen DOM, geen THREE, geen nieuwe tekening.
// De kaart tekent dezelfde veldstanden als de eigen akker (perceelmap.js, KAART_STIJL: kleur, lijnpatroon en letter, nooit alleen kleur); een gedeeld veld is
// één gekleurd vlak per perceel en geen tekening per strook, dus er komt geen draw call bij. De vakken zitten als 12 tekens in het net en als cijfers in de
// stand; het beeld in de wereld (stoppels, werkstroken, balen, bandensporen) volgt uit `fasen` met de bestaande veldrenderer (farmcrops3d.js).
import { perceelDef } from './percelen.js';
import { wgsToWorld } from './rdnew.js';
import { stadiumVan, STADIA } from './farmstatus.js';
import * as VW from './veldwerk.js';
import * as MS from './maatschap.js';
import { speelUren } from './farmsamennet.js';

// De kaartstatus van een gedeeld veld: dezelfde namen als farmstatus.STATUS, zodat kleur, letter en patroon vanzelf gelijk zijn.
export function veldStatusId(v, uren) {
  const f = VW.veldFase(v), hoog = Math.max(...v.fase);
  if (f >= VW.FASE.GEOOGST) return 'stoppel';
  if (hoog >= VW.FASE.GEZAAID && Number.isFinite(v.zaaiUren)) {
    if (f >= VW.FASE.GEZAAID) { const groei = Math.max(0, Math.min(1, (uren - v.zaaiUren) / v.groeiUren)); return groei >= 1 ? 'rijp' : STADIA[stadiumVan(groei)]; }
    return 'zaailing';
  }
  return f >= VW.FASE.GEPLOEGD ? 'geploegd' : hoog >= VW.FASE.GEPLOEGD ? 'geploegd' : 'braak';
}
export function veldPlek(v) { const d = perceelDef(v.perceel); if (!d || !Number.isFinite(d.lat)) return null; const [x, y] = wgsToWorld(d.lat, d.lon); return { x, y }; }

// De gedeelde velden voor de kaart: { x, y, statusId, naam, sub, id }.
export function samenKaartPlekken(w) {
  const f = w && w.farmSamen;
  if (!f) return [];
  const uren = speelUren(w), uit = [];
  for (const v of Object.values(f.velden)) {
    const p = veldPlek(v);
    if (!p) continue;
    const d = perceelDef(v.perceel) || { naam: v.perceel };
    uit.push({ x: p.x, y: p.y, statusId: veldStatusId(v, uren), naam: d.naam, sub: `Samen boeren · ${Math.round(VW.voortgang(v) * 100)}% van de ronde`, id: `samen-${v.key}` });
  }
  return uit;
}

// De strook (HUD) voor het veld waar je bij staat of het laatste waar je aan werkte: { titel, voortgang 0..100, regels }.
export function samenStrook(w, key = null) {
  const f = w && w.farmSamen;
  if (!f) return null;
  const v = (key && f.velden[key]) || Object.values(f.velden).sort((a, b) => b.rev - a.rev)[0];
  if (!v) return null;
  const nu = Number.isFinite(w.time) ? w.time : 0, naamVan = (lid) => { const m = Object.values(f.persoon.stand).map((s) => MS.afgeleid(s).leden[lid]).find(Boolean); return lid === f.persoon.lid ? 'Jij' : m ? m.naam : 'Maat'; };
  const wie = VW.wieDoetWat(v, nu);
  const huidig = wie.find((r) => r.af < VW.VAKKEN) || wie[wie.length - 1];
  const bezig = Object.entries(huidig.bezig).map(([l, n]) => `${naamVan(l)} ${n}`).join(', ');
  const bijdrage = Object.entries(VW.bijdragen(v)).map(([l, r]) => `${naamVan(l)} ${r.vakken}`).join(' · ');
  return { key: v.key, titel: `${(perceelDef(v.perceel) || { naam: v.perceel }).naam}: ${huidig.naam} ${huidig.af}/${VW.VAKKEN}`, voortgang: Math.round(VW.voortgang(v) * 100), regels: [bezig ? `Bezig: ${bezig}` : 'Niemand bezig', bijdrage ? `Gedaan: ${bijdrage}` : 'Nog niets gedaan'], wie };
}

// Het Boerderij-overzicht van de maatschap, als regels voor het sessiebord of de telefoon (wie werkt waar, kas, verdeling, openstaande stemmingen).
export function overzichtRegels(w) {
  const f = w && w.farmSamen, s = f && f.persoon.actief ? f.persoon.stand[f.persoon.actief] : null;
  if (!s) return ['Je zit in geen maatschap. Richt er een op bij het sessiebord of de telefoon.'];
  const o = MS.overzicht(s);
  const uit = [`Maatschap ${o.naam}`, `Kas: €${o.kas} · verdeling: ${{ gelijk: 'gelijk', werk: 'naar werk', instelbaar: 'zoals afgesproken' }[o.modus]}`, `Percelen: ${o.percelen.length || 'geen'} · machines: ${o.machines.length || 'geen'}`];
  for (const l of o.leden) uit.push(`${l.naam} (${l.rol}): ${l.aandeel}% van de winst · werk ${l.werk}${l.bezigOp ? ` · bezig op ${(perceelDef(l.bezigOp) || { naam: l.bezigOp }).naam}` : ''}`);
  if (o.open.length) uit.push(`Open stemmingen: ${o.open.length}`);
  return uit;
}
