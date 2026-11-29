// Waar een kaartklik echt heen gaat (taxi, snelreizen, routepunt): één plek voor de vertaling van "wat de speler aanklikte" naar een
// bestemming en een afzetpunt. Rein: de kaart (mapview.js) geeft de klik, de wereldkaart levert de dichtstbijzijnde weg.
// Aanleiding (29-11): een klik naast Beppes huis in een grote wijk werd een rit naar het ankerpunt van die wijk, ca. 6 km verderop.
// Het gebied is een kaartje met naam en voortgang; de bestemming is altijd het punt dat de speler aanklikte of het gekozen item zelf.
// scripts/mapgoal_test.mjs, de audit over de echte grenzen: scripts/mapgoal_audit.mjs.

export const AFZET_MAX_M = 150;   // een afzetpunt binnen zoveel meter van de plek heet "bij de plek"
export const AFZET_ZOEK_M = 1500; // verder zoeken we niet naar een straat

const eindig = (v) => Number.isFinite(v);

// De bestemming bij een klik in een gebied (wijk, woonplaats): de klik zelf, nooit het ankerpunt of midden van het gebied.
// `klik` is de wereldplek na klikDoel (uit een gebouw gestapt); zonder geldige klik valt hij terug op het gebiedsanker.
export function gebiedBestemming(gebied, klik) {
  if (klik && eindig(klik.x) && eindig(klik.y)) return { x: klik.x, y: klik.y, bron: 'klik' };
  if (gebied && eindig(gebied.x) && eindig(gebied.y)) return { x: gebied.x, y: gebied.y, bron: 'anker' };
  return null;
}

// Het afzetpunt bij een bestemming: de dichtstbijzijnde weg (stoep of rijbaan) binnen AFZET_ZOEK_M.
// -> { x, y, afstand, straat, bijDePlek, melding }  (melding is leeg zolang het afzetpunt bij de plek ligt)
export function afzetpunt(map, dest, opties = {}) {
  const max = eindig(opties.maxM) ? opties.maxM : AFZET_MAX_M;
  const zoek = eindig(opties.zoekM) ? opties.zoekM : AFZET_ZOEK_M;
  if (!dest || !eindig(dest.x) || !eindig(dest.y)) return null;
  let rp = null;
  try { rp = map && map.nearestRoadPoint ? map.nearestRoadPoint(dest.x, dest.y, zoek, true, true) : null; } catch (e) { rp = null; }
  if (!rp || !eindig(rp.x) || !eindig(rp.y)) {
    return { x: dest.x, y: dest.y, afstand: 0, straat: '', bijDePlek: true, geenWeg: true, melding: '' };
  }
  const afstand = Math.hypot(rp.x - dest.x, rp.y - dest.y);
  const straat = (rp.road && rp.road.name) || '';
  const bijDePlek = afstand <= max;
  return { x: rp.x, y: rp.y, afstand, straat, bijDePlek, geenWeg: false, melding: bijDePlek ? '' : dichtstbijMelding(straat, afstand) };
}

export function dichtstbijMelding(straat, afstand) {
  const m = Math.max(1, Math.round(afstand / 10) * 10);
  return `Dichtstbij: ${straat || 'de dichtstbijzijnde straat'} (${m} m lopen)`;
}

// Waar de taxi je afzet als de dichtstbijzijnde straat verder dan AFZET_MAX_M ligt: op die straat (null: de gewone landing bij het doel, open grond of de plek zelf).
export function afzetStraat(afz) {
  return afz && !afz.geenWeg && !afz.bijDePlek && eindig(afz.x) && eindig(afz.y) ? { x: afz.x, y: afz.y } : null;
}
