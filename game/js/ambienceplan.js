// De plaatsing van de sfeerlaag op de echte kaart (v077, docs/SFEER-ONTWERP.md): per plek een deterministische lijst zonder three.
// De kaart komt als argument (roadsNear, buildingsNear, groundHeightAt, de waterpolygonen); dezelfde kaart geeft dezelfde plekken, dus elke speler
// van een sessie ziet dezelfde statische dingen. Elke functie geeft hoogstens een vast aantal items en zoekt alleen in een kleine kring.
import { isInsideBuilding, isOnRoad } from './pedgeom.js';
import { isInWater, inMapWater } from './util.js';
import { buildingAt } from './tileplace.js';
import {
  FESTOEN, FESTOEN_STRATEN, TERRAS, NEON, NEON_TEKSTEN, BEELD, FIETSEN, LICHTMASTEN, DUIF_PLEKKEN, SCHEPEN, RONDVAART, LOOPBRUG, MUZIEKTENT,
  hangLijn, bolletjesLangs, zaad, maakRnd, routeLengtes,
} from './ambiencedata.js';

const CAR = ['major', 'normal', 'minor'];
const grond = (map, x, y) => { try { return map.groundHeightAt ? map.groundHeightAt(x, y, 50) : 0; } catch (e) { return 0; } };
const hoogteBouw = (b) => { const h = b && (b.hmax || b.eave || b.h); return h > 0 ? h : 9; };

// Vrij staan: niet in een gebouw, niet in het water en niet op een rijbaan, ook niet op vier punten op afstand r.
export function vrij(map, x, y, r = 0.6) {
  if (isInWater(map, x, y) || isInsideBuilding(map, x, y) || isOnRoad(map, x, y, 0, CAR)) return false;
  for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    if (isInsideBuilding(map, x + dx, y + dy) || isInWater(map, x + dx, y + dy)) return false;
  }
  return true;
}

// Is de kaart rond een punt geladen? (er staan gebouwen binnen 90 m)
export const kaartKlaar = (map, p) => !!map && !!map.buildingsNear && map.buildingsNear(p.x, p.y, 90).length > 0;

// --- festoen: doorhangende lichtsnoeren tussen de gevels van smalle straten ---------------------------------------------------------

// Eerste afstand langs (nx, ny) vanaf (x, y) waar een gebouw begint; null binnen maxD niet.
function muurAfstand(map, x, y, nx, ny, maxD) {
  for (let d = 0.6; d <= maxD; d += 0.5) if (isInsideBuilding(map, x + nx * d, y + ny * d)) return d < 1.4 ? null : d - 0.25; // een overkapte doorgang (d klein) telt niet
  return null;
}

export function planFestoen(map, zone, straten = FESTOEN_STRATEN) {
  const spans = [];
  const gezien = [];
  for (const naam of straten) {
    const wegen = map.roadsNear(zone.x, zone.y, zone.r).filter((r) => r.name === naam && r.pts && r.pts.length >= 2);
    let perStraat = 0;
    for (const road of wegen) {
      let af = FESTOEN.stap * 0.5;
      for (let i = 1; i < road.pts.length && perStraat < FESTOEN.maxPerStraat; i++) {
        const [ax, ay] = road.pts[i - 1], [bx, by] = road.pts[i];
        const l = Math.hypot(bx - ax, by - ay);
        if (l < 0.5) continue;
        const tx = (bx - ax) / l, ty = (by - ay) / l, nx = -ty, ny = tx;
        while (af <= l && perStraat < FESTOEN.maxPerStraat && spans.length < FESTOEN.maxTotaal) {
          const px = ax + tx * af, py = ay + ty * af;
          af += FESTOEN.stap;
          const dl = muurAfstand(map, px, py, nx, ny, FESTOEN.maxBreed * 0.62);
          const dr = muurAfstand(map, px, py, -nx, -ny, FESTOEN.maxBreed * 0.62);
          if (dl === null || dr === null) continue;
          const breed = dl + dr;
          if (breed < FESTOEN.minBreed || breed > FESTOEN.maxBreed) continue;
          if (gezien.some((g) => Math.hypot(g[0] - px, g[1] - py) < FESTOEN.minAfstand)) continue;
          const rnd = maakRnd(zaad(`festoen|${naam}|${Math.round(px)}|${Math.round(py)}`));
          const bl = buildingAt(map, px + nx * (dl + 0.4), py + ny * (dl + 0.4)), br = buildingAt(map, px - nx * (dr + 0.4), py - ny * (dr + 0.4));
          const maxH = Math.min(hoogteBouw(bl), hoogteBouw(br)) * 0.85;
          const h = Math.max(FESTOEN.hoogteMin, Math.min(maxH, FESTOEN.hoogte[0] + rnd() * (FESTOEN.hoogte[1] - FESTOEN.hoogte[0])));
          const g = grond(map, px, py);
          const a = { x: px + nx * dl, z: py + ny * dl, y: g + h }, b = { x: px - nx * dr, z: py - ny * dr, y: g + h + (rnd() - 0.5) * 0.5 };
          // de punten van de lijn: x en z zijn spelwereld-x en -y (three-z is kaart-y)
          const lijn = hangLijn({ x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }, FESTOEN.doorhang * (0.7 + rnd() * 0.6), 8);
          spans.push({ straat: naam, x: px, y: py, breed, lijn, bol: bolletjesLangs(lijn, FESTOEN.bolletjeStap) });
          gezien.push([px, py]);
          perStraat++;
        }
        af -= l;
      }
    }
  }
  return spans;
}

// --- neon: verzonnen neonborden bij horeca -------------------------------------------------------------------------------------------

// zaken: de rijen van horecazaken.json ([x, y, a, w, soort, naam, pand]); x,y de voordeur op de gevel, a de hoek van de uitwaartse normaal.
export function planNeon(map, zaken, zone) {
  const kand = [];
  for (const z of zaken || []) {
    if (!Array.isArray(z) || !NEON.soorten.includes(z[4]) || z[6] !== 1) continue;
    if (Math.hypot(z[0] - zone.x, z[1] - zone.y) > NEON.reikM) continue;
    kand.push(z);
  }
  // vaste volgorde: op hasj van de plek, zodat een nieuwe zaak niet alles verspringt
  kand.sort((p, q) => zaad(`neon|${p[0]}|${p[1]}`) - zaad(`neon|${q[0]}|${q[1]}`));
  const uit = [];
  for (const z of kand) {
    if (uit.length >= NEON.max) break;
    if (uit.some((u) => Math.hypot(u.x - z[0], u.y - z[1]) < 14)) continue;
    const rnd = maakRnd(zaad(`neon|${z[0]}|${z[1]}`));
    const t = NEON_TEKSTEN[Math.floor(rnd() * NEON_TEKSTEN.length)];
    const nx = Math.cos(z[2]), ny = Math.sin(z[2]);
    const tx = -ny, ty = nx;
    const zij = (rnd() < 0.5 ? -1 : 1) * Math.min(1.9, Math.max(0.9, z[3] * 0.3));
    const x = z[0] + nx * 0.12 + tx * zij, y = z[1] + ny * 0.12 + ty * zij;
    // het bord hangt aan de muur: de muur moet er net achter staan, en voor het bord moet lucht zijn
    if (!isInsideBuilding(map, z[0] - nx * 0.5 + tx * zij, z[1] - ny * 0.5 + ty * zij) || isInsideBuilding(map, x + nx * 0.6, y + ny * 0.6)) continue;
    uit.push({ x, y, a: z[2], h: grond(map, x, y) + NEON.hoogte + rnd() * 0.4, tekst: NEON_TEKSTEN.indexOf(t), kleur: t.kleur, breed: NEON.breed * (0.85 + rnd() * 0.3) });
  }
  return uit;
}

// --- terraslampen: een snoer langs de gevel boven de deur van cafés en restaurants ----------------------------------------------------

export function planTerras(map, zaken, zone) {
  const kand = (zaken || []).filter((z) => Array.isArray(z) && TERRAS.soorten.includes(z[4]) && z[6] === 1 && Math.hypot(z[0] - zone.x, z[1] - zone.y) <= TERRAS.reikM);
  kand.sort((p, q) => zaad(`terras|${p[0]}|${p[1]}`) - zaad(`terras|${q[0]}|${q[1]}`));
  const uit = [];
  for (const z of kand) {
    if (uit.length >= TERRAS.max) break;
    const nx = Math.cos(z[2]), nz = Math.sin(z[2]), tx = -nz, tz = nx, half = Math.min(3.4, Math.max(1.6, z[3] * 0.42));
    const rnd = maakRnd(zaad(`terras|${z[0]}|${z[1]}`));
    const h = grond(map, z[0], z[1]) + TERRAS.hoogte + rnd() * 0.25;
    const ends = [-1, 1].map((s) => [z[0] + tx * half * s + nx * 0.18, z[1] + tz * half * s + nz * 0.18]);
    // beide uiteinden hangen aan de gevel: de muur staat er net achter en voor het uiteinde is lucht (geen gebouw)
    if (!ends.every(([x, y]) => isInsideBuilding(map, x - nx * 0.5, y - nz * 0.5) && !isInsideBuilding(map, x + nx * 0.3, y + nz * 0.3))) continue;
    const lijn = hangLijn({ x: ends[0][0], y: h, z: ends[0][1] }, { x: ends[1][0], y: h, z: ends[1][1] }, 0.28, 6);
    uit.push({ straat: 'terras', x: z[0], y: z[1], breed: half * 2, lijn, bol: bolletjesLangs(lijn, TERRAS.stap) });
  }
  return uit;
}

// --- stationsplein: Witte Paard, fietsenstalling, lichtmasten ----------------------------------------------------------------------

// Een spiraal van kandidaten rond een punt (vaste volgorde, dichtstbij eerst).
function kring(c, maxR, stap, seed) {
  const out = [];
  for (let r = 0; r <= maxR; r += stap) {
    const n = r === 0 ? 1 : Math.max(6, Math.round((2 * Math.PI * r) / stap));
    const f = (zaad(seed + r) % 628) / 100;
    for (let k = 0; k < n; k++) { const a = f + (k / n) * Math.PI * 2; out.push([c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]); }
  }
  return out;
}

export function planBeeld(map) {
  for (const [x, y] of kring(BEELD.zoekRond, BEELD.zoekM, 4, 'beeld')) {
    if (!vrij(map, x, y, BEELD.vrijM)) continue;
    // het beeld kijkt naar het station (zuid): de sokkel krijgt de voorkant naar +y
    return { x, y, g: grond(map, x, y), hoek: Math.PI / 2 };
  }
  return null;
}

// Rijen fietsen in vakken van rijBreed x rijDiep m, op vrije grond rond het plein, dichtst bij het beeld/station eerst.
export function planFietsen(map, beeld) {
  const boxen = [];
  const c = beeld || FIETSEN.zoekRond;
  for (const [x, y] of kring(FIETSEN.zoekRond, FIETSEN.zoekM, 2.6, 'fietsen')) {
    if (boxen.length >= FIETSEN.maxBoxen) break;
    if (beeld && Math.hypot(x - beeld.x, y - beeld.y) < 7) continue;
    const ok = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([u, v]) => vrij(map, x + u * FIETSEN.rijBreed / 2, y + v * FIETSEN.rijDiep / 2, FIETSEN.vrijM));
    if (!ok) continue;
    if (boxen.some((b) => Math.abs(b.x - x) < FIETSEN.rijBreed + 1.4 && Math.abs(b.y - y) < FIETSEN.rijDiep + 2.0)) continue; // looppad tussen de vakken
    boxen.push({ x, y });
  }
  // de fietsen zelf: twee rijen per vak, om en om een kleur en een hoek, deterministisch
  const fietsen = [];
  for (const b of boxen) {
    const rnd = maakRnd(zaad(`fiets|${Math.round(b.x)}|${Math.round(b.y)}`));
    const rijen = [-FIETSEN.rijDiep * 0.28, FIETSEN.rijDiep * 0.28];
    for (const rz of rijen) {
      for (let u = -FIETSEN.rijBreed / 2 + 0.5; u <= FIETSEN.rijBreed / 2 - 0.4 && fietsen.length < FIETSEN.max; u += FIETSEN.stap) {
        if (rnd() < 0.12) continue; // een gat in de rij
        fietsen.push({ x: b.x + u + (rnd() - 0.5) * 0.1, y: b.y + rz + (rnd() - 0.5) * 0.14, hoek: Math.PI / 2 + (rnd() - 0.5) * 0.35, kant: (rnd() - 0.5) * 0.28, kleur: Math.floor(rnd() * 5) });
      }
    }
  }
  return { boxen, fietsen };
}

// Hoge lichtmasten langs de rand van het plein: op open grond rond het beeld, verspreid.
export function planLichtmasten(map, beeld, boxen = []) {
  const c = beeld || BEELD.zoekRond;
  const uit = [];
  for (const [x, y] of kring(c, 90, 6, 'mast')) {
    if (uit.length >= LICHTMASTEN.aantal) break;
    if (Math.hypot(x - c.x, y - c.y) < 30) continue;
    if (!vrij(map, x, y, 0.8)) continue;
    if (boxen.some((b) => Math.abs(b.x - x) < FIETSEN.rijBreed / 2 + 1 && Math.abs(b.y - y) < FIETSEN.rijDiep / 2 + 1)) continue;
    if (uit.some((u) => Math.hypot(u.x - x, u.y - y) < 36)) continue;
    uit.push({ x, y, g: grond(map, x, y) });
  }
  return uit;
}

// --- duiven ----------------------------------------------------------------------------------------------------------------------------

export function planDuiven(map, ids = null) {
  const uit = [];
  for (const p of DUIF_PLEKKEN) {
    if (ids && !ids.includes(p.id)) continue;
    const rnd = maakRnd(zaad('duif|' + p.id));
    const thuis = [];
    for (let k = 0; k < 40 && thuis.length < Math.max(3, Math.round(p.n / 2)); k++) {
      const a = rnd() * Math.PI * 2, r = 3 + rnd() * p.r;
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (vrij(map, x, y, 0.8)) thuis.push({ x, y });
    }
    if (thuis.length < 2) continue;
    const duiven = [];
    for (let i = 0; i < p.n; i++) { const t = thuis[i % thuis.length]; duiven.push({ x: t.x + (rnd() - 0.5) * 4, y: t.y + (rnd() - 0.5) * 4, thuis: t, kleur: Math.floor(rnd() * 3), fase: rnd() * 6 }); }
    // een duif die midden op de rijbaan of in een gebouw begint, schuift naar zijn thuisplek
    for (const d of duiven) if (!vrij(map, d.x, d.y, 0.3)) { d.x = d.thuis.x; d.y = d.thuis.y; }
    uit.push({ id: p.id, thuis, duiven });
  }
  return uit;
}

// --- Noorderhaven: schepen, bolders, rondvaartboot --------------------------------------------------------------------------------

// De kade: langs de straat 'Noorderhaven' het eerste water naast de weg, per kant. Geeft de kadepunten { x, y, nx, ny } (nx, ny wijst het water in).
export function kadePunten(map, zone, straatNaam = 'Noorderhaven') {
  const uit = [];
  let gi = 0;
  for (const road of map.roadsNear(zone.x, zone.y, zone.r).filter((r) => r.name === straatNaam && r.pts && r.pts.length >= 2)) {
    gi++;
    let af = 0;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, ay] = road.pts[i - 1], [bx, by] = road.pts[i];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 0.5) continue;
      const tx = (bx - ax) / l, ty = (by - ay) / l;
      for (; af <= l; af += 2) {
        const px = ax + tx * af, py = ay + ty * af;
        for (const s of [-1, 1]) {
          const nx = -ty * s, ny = tx * s;
          for (let d = 2; d <= 16; d += 0.5) {
            if (isInWater(map, px + nx * d, py + ny * d)) {
              if (isInWater(map, px + nx * (d + 2), py + ny * (d + 2))) uit.push({ x: px + nx * (d - 0.3), y: py + ny * (d - 0.3), nx, ny, tx: tx * s, ty: ty * s, g: gi * s });
              break;
            }
            if (isInsideBuilding(map, px + nx * d, py + ny * d)) break;
          }
        }
      }
      af -= l;
    }
  }
  return uit;
}

// Een schip past als zijn romp (lengte x breedte) helemaal in het water ligt.
function pastInWater(map, x, y, ang, len, wid) {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const [u, v] of [[0, 0], [len / 2, 0], [-len / 2, 0], [len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, wid / 2], [-len / 2, -wid / 2], [len / 2 + 0.6, 0], [-len / 2 - 0.6, 0]]) {
    if (!isInWater(map, x + c * u - s * v, y + s * u + c * v)) return false;
  }
  return true;
}

export function planSchepen(map, zone) {
  const kade = kadePunten(map, zone);
  const schepen = [], bolders = [];
  const rnd = maakRnd(zaad('schepen'));
  for (const k of kade) {
    if (schepen.length >= SCHEPEN.max) break;
    const len = SCHEPEN.minLengte + rnd() * (SCHEPEN.maxLengte - SCHEPEN.minLengte), wid = 3.2 + rnd() * 1.2;
    const ang = Math.atan2(k.ty, k.tx);
    const x = k.x + k.nx * (wid / 2 + 0.4), y = k.y + k.ny * (wid / 2 + 0.4);
    if (!pastInWater(map, x, y, ang, len, wid)) continue;
    if (schepen.some((s) => Math.hypot(s.x - x, s.y - y) < (s.len + len) / 2 + 1.2)) continue;
    schepen.push({ x, y, hoek: ang, len, wid, type: Math.floor(rnd() * 3), romp: SCHEPEN.kleuren[Math.floor(rnd() * SCHEPEN.kleuren.length)], zeil: SCHEPEN.zeilen[Math.floor(rnd() * SCHEPEN.zeilen.length)], mast: 0.8 + rnd() * 0.25 });
  }
  // bolders langs de kade, dichtbij de waterkant
  let laatste = null;
  for (const k of kade) {
    if (laatste && Math.hypot(laatste.x - k.x, laatste.y - k.y) < SCHEPEN.bolderStap) continue;
    const x = k.x - k.nx * 0.5, y = k.y - k.ny * 0.5;
    if (isInsideBuilding(map, x, y) || isOnRoad(map, x, y, 0, CAR)) continue;
    bolders.push({ x, y, g: grond(map, x, y), hoek: Math.atan2(k.ny, k.nx) });
    laatste = k;
  }
  return { schepen, bolders, kade: kade.length };
}

// De route van de rondvaartboot: de langste doorlopende kade (een weg en een kant), een eind het water in, zo lang het water de romp draagt,
// op een lengte die bij de snelheid en de periode past (heen en terug in RONDVAART.periodeS).
export function planRondvaart(map, zone, schepen = []) {
  const kade = kadePunten(map, zone, zone.rondvaartStraat || 'Noorderhaven');
  const groepen = new Map();
  for (const k of kade) (groepen.get(k.g) || groepen.set(k.g, []).get(k.g)).push(k);
  const maxLen = RONDVAART.snelheid * RONDVAART.periodeS / 2;
  let beste = null;
  for (const lijst of groepen.values()) {
    const lijn = [];
    for (const k of lijst) {
      for (let d = 7; d >= 4.5; d -= 0.5) {
        const x = k.x + k.nx * d, y = k.y + k.ny * d;
        if (pastInWater(map, x, y, Math.atan2(k.ty, k.tx), RONDVAART.lengte, RONDVAART.breedte) && !schepen.some((sc) => Math.hypot(sc.x - x, sc.y - y) < sc.len / 2 + RONDVAART.lengte / 2 + 1)) { lijn.push({ x, y }); break; }
      }
    }
    // een doorlopend stuk: een gat van meer dan 6 m breekt de lijn; neem het langste stuk
    let stuk = [], langste = [];
    for (const p of lijn) {
      if (stuk.length && Math.hypot(stuk[stuk.length - 1].x - p.x, stuk[stuk.length - 1].y - p.y) > 6) { if (stuk.length > langste.length) langste = stuk; stuk = []; }
      stuk.push(p);
    }
    if (stuk.length > langste.length) langste = stuk;
    const uit = [];
    for (const p of langste) if (!uit.length || Math.hypot(uit[uit.length - 1].x - p.x, uit[uit.length - 1].y - p.y) >= 3) uit.push(p);
    if (!beste || uit.length > beste.length) beste = uit;
  }
  if (!beste || beste.length < 3) return null;
  const r = routeLengtes(beste);
  if (r.lengte > maxLen) { // kort in tot wat de boot in de periode vaart
    const route = r.route.filter((p) => p.s <= maxLen);
    return { route, lengte: route[route.length - 1].s };
  }
  return r;
}

// --- loopbrug en muziektent -------------------------------------------------------------------------------------------------------

// De blauwe loopbrug is een bestaande voet- of fietsbrug bij het museum (de weg is er al, dus de brug blijft begaanbaar): het sfeerdek ligt er
// vlak overheen. Voorkeur voor de H.N. Werkmanbrug, anders de langste smalle brug in de zone.
export function planLoopbrug(map, zone) {
  let best = null, bs = -1;
  for (const r of map.roadsNear(zone.x, zone.y, zone.r)) {
    if (!r.bridge || !r.pts || r.pts.length < 2 || !['foot', 'cycle'].includes(r.cat) || (r.width || 2) > 4.2) continue;
    const [ax, ay] = r.pts[0], [bx, by] = r.pts[r.pts.length - 1];
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 12 || l > 80) continue;
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    if (!inMapWater(map, mx, my)) continue; // de ruwe watertoets: een brug is zelf droog
    const score = l + (r.name === 'H.N. Werkmanbrug' ? 1000 : 0);
    if (score > bs) { bs = score; best = { x: mx, y: my, hoek: Math.atan2(by - ay, bx - ax), lengte: l, g: grond(map, mx, my), naam: r.name || '', eind: 1, zij: 1 }; }
  }
  if (best) { // de paal staat op het land naast een uiteinde: kies de eerste vrije hoek
    const c = Math.cos(best.hoek), sn = Math.sin(best.hoek);
    for (const [e, z] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const lx = e * (best.lengte / 2 + 1.2), lz = z * (LOOPBRUG.breedte / 2 + 1.0);
      if (vrij(map, best.x + c * lx - sn * lz, best.y + sn * lx + c * lz, 0.7)) { best.eind = e; best.zij = z; break; }
    }
  }
  return best;
}

export function planMuziektent(map) {
  for (const [x, y] of kring(MUZIEKTENT.zoekRond, MUZIEKTENT.zoekM, 5, 'tent')) {
    if (!vrij(map, x, y, MUZIEKTENT.vrijM)) continue;
    // liefst naast water (de vijver)
    let water = false;
    for (let a = 0; a < 8 && !water; a++) for (let d = 8; d <= 30; d += 4) if (isInWater(map, x + Math.cos(a * Math.PI / 4) * d, y + Math.sin(a * Math.PI / 4) * d)) { water = true; break; }
    if (!water) continue;
    return { x, y, g: grond(map, x, y) };
  }
  for (const [x, y] of kring(MUZIEKTENT.zoekRond, MUZIEKTENT.zoekM, 5, 'tent2')) if (vrij(map, x, y, MUZIEKTENT.vrijM)) return { x, y, g: grond(map, x, y) };
  return null;
}
