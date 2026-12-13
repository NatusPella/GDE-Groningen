// Eén voordeel per woning (#1671, deel "Thuis geeft per woning één voordeel"): wie in een ander huis wakker wordt, krijgt daar
// een eigen ontbijt of dutje mee. Zuiver (geen DOM, geen opslag): home.js past het toe bij het wakker worden. Geen geld, geen
// voortgang, geen verlies. Samen spelen: per speler, lokaal; een gast past alleen zijn eigen pantser aan en niemand heeft er
// een hostrecht voor.
export const HOME_PERKS = {
  paddepoel: { id: 'eigen-bed', armor: 50, msg: '' },
  oma_noorderhaven: { id: 'oma-ontbijt', armor: 75, msg: 'Oma Trijntje zet een ontbijt klaar: stevig pantser mee de dag in.' },
  havenkantoor: { id: 'lammert-koffie', armor: 40, msg: 'Lammert heeft koffie laten staan. Net genoeg om door te komen.' },
  schuur_tinus: { id: 'hooibed', armor: 60, msg: 'Slapen in het hooi: je wordt stevig wakker.' },
  oma_keuken: { id: 'oma-pannenkoek', armor: 80, msg: 'Oma bakt een pannenkoek voor je. Dat vult de pantserbalk flink.' },
  paddepoel_stel: { id: 'stel-bed', armor: 60, msg: '' },
};
export const DEFAULT_PERK = HOME_PERKS.paddepoel;

export const homePerk = (homeId) => HOME_PERKS[homeId] || DEFAULT_PERK;

// Past het voordeel toe op één speler (w.armor); geeft de melding terug (leeg: niets te melden). Nooit omlaag.
export function applyHomePerk(w, homeId) {
  const p = homePerk(homeId);
  const before = Number.isFinite(w.armor) ? w.armor : 0;
  w.armor = Math.max(before, p.armor);
  return w.armor > before ? p.msg : '';
}
