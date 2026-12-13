// The delivery statement (golf4-g1, audit vracht #8 and #2): after unloading, one card with the lines of settle() instead of a stream of
// separate messages: the price, late, damage, bonus, convoy, fines and the net. Pure: the result of vrachtbeurs settle() and the extras in,
// rows and one sentence out; the side job shows it as one message block and the board screen can show the same rows.
import { euro } from './geldtekst.js'; // #1654: één eurofunctie

// uitslag: settle() { pay, late, lateCut, damageCut, bonus, fines, net }; extra: { prijs, kbonus, controle (euro), schadePct, urgentie }
export function afleverStaat(uitslag, { prijs = 0, kbonus = 0, controle = 0, schadePct = 0, urgentie = 'gewoon' } = {}) {
  const u = uitslag || { pay: 0, late: 0, lateCut: 0, damageCut: 0, bonus: 0, fines: 0, net: 0 };
  const rijen = [{ l: 'Prijs van de opdracht', n: euro(prijs || u.pay + u.lateCut + u.damageCut - u.bonus) }];
  if (urgentie && urgentie !== 'gewoon') rijen[0].l += urgentie === 'vandaag' ? ' (vandaag nog)' : ' (spoed)';
  if (u.late > 0) rijen.push({ l: `Te laat: ${u.late} min`, n: '-' + euro(u.lateCut) });
  if (u.damageCut > 0) rijen.push({ l: `Schade aan de lading: ${Math.round(schadePct)}%`, n: '-' + euro(u.damageCut) });
  if (u.bonus > 0) rijen.push({ l: 'Ruim op tijd en heel', n: '+' + euro(u.bonus) });
  if (kbonus > 0) rijen.push({ l: 'Konvooibonus', n: '+' + euro(kbonus) });
  const boetes = (u.fines || 0) + (controle || 0);
  if (boetes > 0) rijen.push({ l: 'Boetes onderweg', n: '-' + euro(boetes) });
  const netto = Math.max(0, u.pay + (kbonus || 0) - (controle || 0));
  rijen.push({ l: 'Op je rekening', n: euro(netto), totaal: true });
  return { rijen, netto, zin: afleverZin(u, schadePct, boetes) };
}
// one sentence of Reinder (the dispatcher): the first thing that stands out
export function afleverZin(u, schadePct = 0, boetes = 0) {
  if (u.late > 0 && schadePct > 0) return 'Reinder: te laat en met een deuk. Daar word ik niet blij van.';
  if (u.late > 0) return 'Reinder: de klant heeft op je gewacht. Dat staat in het boekje.';
  if (schadePct > 0) return 'Reinder: de lading was minder heel dan ze was. Hij ziet het aan de klant.';
  if (boetes > 0) return 'Reinder: de controle heeft je gevonden. De rest ging goed.';
  return u.bonus > 0 ? 'Reinder: op tijd en heel. Zo hoort het.' : 'Reinder: afgeleverd. Netjes.';
}
export const staatTekst = (st) => st.rijen.map((r) => `${r.l}: ${r.n}`).join(' · ');
