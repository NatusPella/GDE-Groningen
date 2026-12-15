// Records van medespelers en sprongrecords (#1672): naast je eigen record staan de records van de anderen in de sessie, alleen met de spelnaam.
// Pure regels, geen DOM, geen netwerk, geen opslag; de aanroeper levert de records (eigen uit achievements.js recordChallengeResult, de anderen
// uit het bestaande protocolkanaal als { slot, naam, waarde }). Er gaat niets naar buiten: geen IP-adres, geen account, geen echte naam
// (constitution 4 en 10). Een record is van de speler zelf; niets hangt aan wie het spel opende.
//
// soort 'laag': een lagere waarde is beter (tijd in seconden); soort 'hoog': een hogere waarde is beter (afstand in meter, snelheid in km/u).

export const MAX_RIJEN = 8;
export const MAX_NAAM = 24;

// Een spelnaam zonder stuurtekens of opmaak, hooguit MAX_NAAM tekens; leeg wordt 'Een speler'.
export const spelnaam = (naam) => String(naam == null ? '' : naam).replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, MAX_NAAM) || 'Een speler';

const geldig = (soort, w) => Number.isFinite(w) && w > 0 && (soort === 'laag' ? w < 36000 : w < 100000);

// De rangtabel van één uitdaging. eigen: { slot, naam, waarde } of null; anderen: [{ slot, naam, waarde }] (een speler komt hooguit één keer voor).
// Ongeldige waarden vallen weg; de beste staat bovenaan, gelijke waarde geeft dezelfde plek (en de lagere slot eerst, zodat de volgorde stabiel is).
export function rangTabel(soort, eigen, anderen, mijnSlot = null) {
  const lijst = [];
  const gezien = new Set();
  for (const r of [eigen, ...(Array.isArray(anderen) ? anderen : [])]) {
    if (!r || gezien.has(r.slot)) continue;
    const w = Number(r.waarde);
    if (!geldig(soort, w)) continue;
    gezien.add(r.slot);
    lijst.push({ slot: r.slot, naam: spelnaam(r.naam), waarde: w, jij: mijnSlot != null ? r.slot === mijnSlot : r === eigen });
  }
  lijst.sort((a, b) => (soort === 'laag' ? a.waarde - b.waarde : b.waarde - a.waarde) || (a.slot ?? 0) - (b.slot ?? 0));
  let plek = 0, vorige = null;
  const rijen = lijst.map((r, i) => { if (r.waarde !== vorige) { plek = i + 1; vorige = r.waarde; } return { ...r, plek }; });
  const top = rijen.slice(0, MAX_RIJEN);
  // staat jouw rij buiten de top, dan komt hij er toch onder (je wilt je eigen plek altijd zien)
  const mijn = rijen.find((r) => r.jij);
  if (mijn && !top.includes(mijn)) top.push(mijn);
  return top;
}

// Sprongrecord (afstand in meter, hoger is beter), zoals flitsrecord.js: is dit een nieuw record en wat zeg je ervan?
export function sprongRecordUitslag(vorige, meter) {
  const m = Number(meter);
  if (!(Number.isFinite(m) && m > 0 && m < 2000)) return { nieuw: false, meter: 0, eerste: false };
  const rond = Math.round(m * 10) / 10;
  const v = Number(vorige);
  const heeft = vorige != null && Number.isFinite(v) && v > 0;
  return { nieuw: !heeft || rond > Math.round(v * 10) / 10, meter: rond, eerste: !heeft };
}
const komma = (x) => String(x).replace('.', ',');
export const sprongRecordTekst = (u, vorige) => (!u.nieuw ? '' : u.eerste ? `Eerste sprong op de lijst: ${komma(u.meter)} meter.` : `Nieuw sprongrecord: ${komma(u.meter)} meter (was ${komma(Math.round(vorige * 10) / 10)}).`);
