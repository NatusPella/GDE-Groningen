// De ruiten van voertuigen (#1460, eigenaar 19-12: "de ramen van auto's zijn niet doorzichtig, dus je kunt niet naar binnen kijken").
// Pure getallen, zonder three.js, zodat scripts/voertuig_ruiten_test.mjs ze in Node toetst. models3d_vehicles.js (vehicleMaterials,
// syncDamageMaterials), cabin3d.js (syncCabins: dekking volgt de dag) en parked3d.js (geparkeerde auto's) gebruiken dit.
//
// Eén dekking per materiaal (de romp heeft één glasgroep voor voorruit, zij- en achterruiten); de tint zit in de vertexkleur
// (models3d_vehicles.js GLASS). Per variant dus een dekking overdag, een dekking 's nachts en een tint (materiaalkleur, vermenigvuldigd):
//   standaard  gewone personenauto, vrachtwagen, bus: helder glas, het interieur is goed te zien
//   getint     bestelbus, ambulance: geblindeerd, de laadruimte is vaag te zien, de cabine blijft leesbaar
//   donker     geldwagen: bijna dicht, alleen de omtrek van de cabine
// Een gedeelde waarde per variant, nooit een eigen waarde per voertuig: alleen de dekking van een beschadigd of een wrakruit verschilt.

export const GLAS_VARIANTEN = Object.freeze({
  standaard: Object.freeze({ dag: 0.3, nacht: 0.62, tint: 0xffffff }),
  getint: Object.freeze({ dag: 0.56, nacht: 0.78, tint: 0xc2cad0 }),
  donker: Object.freeze({ dag: 0.84, nacht: 0.9, tint: 0x9aa0a6 }),
});
// Een ruit die barst wordt dichter, maar nooit ondoorzichtig (#1536): de bovengrens houdt passagiers en bestuurder zichtbaar
export const DAMAGED_GLASS_MAX_OPACITY = 0.82;
export const GLAS_SCHADE_STAP = 0.4;   // extra dekking bij volledig gebarsten glas
export const GLAS_DAGSTAP = 0.1;       // de daglichtfactor wordt op dit raster afgerond: het glas wijzigt hooguit 10 keer per dag-nachtovergang

const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);

// Welke variant bij dit voertuig hoort (pure functie van de voertuigvelden die al over het net gaan: model.name en de vlaggen).
export function glasVariant(v) {
  if (!v || !v.model) return 'standaard';
  const n = v.model.name;
  if (n === 'cashvan') return 'donker';
  if (v.isAmbulance || n === 'van') return 'getint';
  return 'standaard';
}

// De daglichtfactor op het raster van GLAS_DAGSTAP (NaN telt als dag): één waarde dekt een heel bereik, dus het glas hoeft zelden bij te werken.
export function glasDaglicht(daylight) {
  const d = Number.isFinite(daylight) ? clamp01(daylight) : 1;
  return Math.round(d / GLAS_DAGSTAP) * GLAS_DAGSTAP;
}

// De dekking van het glas: tussen dag en nacht (daylight 1 = dag), plus de schade (0..1); begrensd, nooit ondoorzichtig.
export function glasDekking(variant = 'standaard', daylight = 1, schade = 0) {
  const V = GLAS_VARIANTEN[variant] || GLAS_VARIANTEN.standaard;
  const d = clamp01(Number.isFinite(daylight) ? daylight : 1);
  const basis = V.nacht + (V.dag - V.nacht) * d;
  const grens = Math.max(DAMAGED_GLASS_MAX_OPACITY, V.nacht);
  return Math.min(grens, basis + clamp01(schade) * GLAS_SCHADE_STAP);
}

// Past een glasmateriaal aan op de daglichtstap (en de schade), alleen als er iets verandert; geeft true bij een wijziging.
export function zetGlasDaglicht(mat, daylight, schade = 0) {
  if (!mat || !mat.userData) return false;
  const stap = glasDaglicht(daylight);
  const s = Math.round(clamp01(schade) * 20) / 20;
  const u = mat.userData;
  if (u.glasStap === stap && u.glasSchade === s) return false;
  u.glasStap = stap; u.glasSchade = s;
  mat.opacity = glasDekking(u.glasVariant || 'standaard', stap, s);
  return true;
}

// De voorruit is donkerder dan de zij- en achterruiten (#1739). De romp heeft één glasgroep en één materiaal, dus dit zit in de vertexkleur:
// geen extra materiaal of drawcall. Voorruit = een glasdriehoek die vooruit kijkt (+x), niet opzij en niet recht omhoog (schuifdak).
export const VOORRUIT_TINT = 0.55;
export const VOORRUIT_MIN_NX = 0.3;
export const VOORRUIT_MAX_NZ = 0.5;

// Eén keer per (gedeelde) geometrie; geeft het aantal verdonkerde driehoeken. Alleen voor geometrie zonder index, met kleur per hoekpunt.
export function verdonkerVoorruit(geo, glasGroep = 1) {
  const pos = geo?.attributes?.position, col = geo?.attributes?.color;
  if (!pos || !col || geo.index || geo.userData.voorruitDonker) return 0;
  geo.userData.voorruitDonker = true;
  let n = 0;
  for (const g of geo.groups) {
    if (g.materialIndex !== glasGroep) continue;
    for (let i = g.start; i + 2 < Math.min(g.start + g.count, pos.count); i += 3) {
      const ux = pos.getX(i + 1) - pos.getX(i), uy = pos.getY(i + 1) - pos.getY(i), uz = pos.getZ(i + 1) - pos.getZ(i);
      const wx = pos.getX(i + 2) - pos.getX(i), wy = pos.getY(i + 2) - pos.getY(i), wz = pos.getZ(i + 2) - pos.getZ(i);
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz);
      if (!len || nx / len < VOORRUIT_MIN_NX || Math.abs(nz) / len > VOORRUIT_MAX_NZ) continue;
      for (let k = i; k < i + 3; k++) col.setXYZ(k, col.getX(k) * VOORRUIT_TINT, col.getY(k) * VOORRUIT_TINT, col.getZ(k) * VOORRUIT_TINT);
      n++;
    }
  }
  if (n) col.needsUpdate = true;
  return n;
}
