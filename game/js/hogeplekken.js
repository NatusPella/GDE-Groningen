// Hoge plekken in het vlakke land (#1641): een terp, een dijk, een heuvel, een duin, waar je op staat en vanaf kijkt. Pure speurder: kijkt met een
// hoogtevraag (surfaceAt, een functie (x, y) => meter) een raster af en houdt de plekken over die duidelijk boven hun omgeving uitsteken. De uitkomst
// voedt de uitkijkpunten van verkenpunten.js; het zoeken zelf gebeurt bij het bouwen van de wereld, niet per beeld. Geen netwerk, niets per speler.
export const HOOG_MIN_BOVEN = 2.5;   // m: zoveel boven het gemiddelde van de ring eromheen telt als hoge plek
const HOOG_RING_M = 120;      // m: de ring waartegen we meten
export const HOOG_AFSTAND_M = 350;   // m: twee hoge plekken liggen zo ver uit elkaar, de hoogste wint

const RING_HOEKEN = 8;
export function bovenOmgeving(hoogte, x, y, ring = HOOG_RING_M) {
  let som = 0;
  for (let i = 0; i < RING_HOEKEN; i++) {
    const a = (i / RING_HOEKEN) * Math.PI * 2;
    som += hoogte(x + Math.cos(a) * ring, y + Math.sin(a) * ring);
  }
  return hoogte(x, y) - som / RING_HOEKEN;
}

// Een naam voor wat je ziet, uit hoe hoog en hoe breed de plek is (geen echte plaatsnaam: die komt van de aanroeper).
export function hogePlekSoort(boven) {
  return boven >= 12 ? 'heuvel' : boven >= 6 ? 'duin' : boven >= 3.5 ? 'terp' : 'dijk';
}
export const HOGE_PLEK_ZIN = Object.freeze({
  heuvel: 'Een echte heuvel, hier zie je ver.',
  duin: 'Boven op het duin waait het en het land ligt plat voor je.',
  terp: 'Een terp: hier woonde men droog toen het water kwam.',
  dijk: 'Boven op de dijk kijk je over het land en het water.',
});

// Zoek in het gebied { x0, y0, x1, y1 } met een raster (stap in m). Geeft [{ x, y, boven, soort }], hoogste eerst, onderling minstens HOOG_AFSTAND_M uit elkaar.
export function zoekHogePlekken(hoogte, gebied, { stap = 60, min = HOOG_MIN_BOVEN, max = 40 } = {}) {
  if (typeof hoogte !== 'function' || !gebied) return [];
  const kand = [];
  for (let y = gebied.y0; y <= gebied.y1; y += stap) {
    for (let x = gebied.x0; x <= gebied.x1; x += stap) {
      const h = hoogte(x, y);
      if (!Number.isFinite(h)) continue;
      const b = bovenOmgeving(hoogte, x, y);
      if (Number.isFinite(b) && b >= min) kand.push({ x, y, boven: b, soort: hogePlekSoort(b) });
    }
  }
  kand.sort((a, b) => b.boven - a.boven || a.x - b.x || a.y - b.y);
  const uit = [];
  for (const k of kand) {
    if (uit.length >= max) break;
    if (uit.every((u) => Math.hypot(u.x - k.x, u.y - k.y) >= HOOG_AFSTAND_M)) uit.push(k);
  }
  return uit;
}

// Terwijl je loopt (explorationlive.js): sta je op een hoge plek die je nog niet kende, dan hoor je wat voor plek het is. gezien: Set van sleutels
// (een vak van HOOG_AFSTAND_M); de aanroeper bewaart hem per speler. Negen hoogtevragen, dus goedkoop genoeg voor de gewone controle.
export function hogePlekHier(hoogte, x, y, gezien) {
  if (typeof hoogte !== 'function' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const key = Math.round(x / HOOG_AFSTAND_M) + ':' + Math.round(y / HOOG_AFSTAND_M);
  if (gezien.has(key)) return null;
  const boven = bovenOmgeving(hoogte, x, y);
  if (!(boven >= HOOG_MIN_BOVEN)) return null;
  gezien.add(key);
  return { key, soort: hogePlekSoort(boven), zin: HOGE_PLEK_ZIN[hogePlekSoort(boven)] };
}
