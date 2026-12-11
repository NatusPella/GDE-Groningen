// Onderdelen en tuning per voertuig (#196): banden, uitlaat, stoel, verlichting
// en geluid, met verzonnen merken, prijzen en kleine effecten. Pure data en
// regels, Node-safe, zonder THREE: garages.js laat er een sectie "Onderdelen"
// van zien, de opslag staat onder één eigen sleutel (storagekeys.js, tuning)
// en raakt de bestaande save en de upgrades van shops.js niet. Kleur blijft
// bij Spuit & Klaar. Bestaande keuzes worden alleen aangevuld, nooit hernoemd.
//
// Een keuze is { part, id }; per onderdeel zit er maar één tegelijk op een voertuig.
// De effecten zijn vermenigvuldigers rond 1 (grip, comfort, zicht, geluid, gewicht, kracht, draai)
// en een `opvallend`-getal: hoe graag de politie ernaar kijkt (alleen uitlaat en geluid).
// G38 (besluit eigenaar 11-12): onderdelen veranderen het rijgedrag merkbaar (banden: grip in de bocht en bij het remmen, ook droog;
// vering: bochtensnelheid tot 15%; uitlaat: trek; gewicht: optrekken), zie driveMultipliers; en ze kosten iets om voor te sparen.

export const PARTS = ['banden', 'uitlaat', 'stoel', 'verlichting', 'geluid', 'ophanging'];
export const PART_LABELS = { banden: 'Banden', uitlaat: 'Uitlaat', stoel: 'Stoel', verlichting: 'Verlichting', geluid: 'Geluid', ophanging: 'Ophanging' };

// kinds: voor welke voertuigsoorten het onderdeel past (tweewieler | auto)
const O = (part, id, label, price, kinds, fx, desc) => ({ part, id, label, price, kinds, fx, desc });
const TW = ['tweewieler'], CAR = ['auto'], BOTH = ['tweewieler', 'auto'];

export const DRAAI_MIN = 0.9, DRAAI_MAX = 1.15, GRIP_MAX = 1.25, KRACHT_MAX = 1.12;
export const OPTIONS = [
  O('banden', 'b-stad', 'Stadsbanden Klinkerhaai', 90, BOTH, { grip: 1.05, gewicht: 1 }, 'Rollen soepel over klinkers'),
  O('banden', 'b-terrein', 'Veenpad-banden', 170, BOTH, { grip: 1.12, gewicht: 1.03 }, 'Grip op grind, gras en veen'),
  O('banden', 'b-race', 'Slick Zuidlaren', 300, BOTH, { grip: 1.2, gewicht: 0.98 }, 'Veel grip op droog asfalt, glad in de plassen'),
  O('uitlaat', 'u-zacht', 'Fluisterpijp Hoogkerk', 110, BOTH, { geluid: 0.8, opvallend: 0 }, 'Je hoort hem pas als hij weg is'),
  O('uitlaat', 'u-sport', 'Sportdemper Haren', 225, TW, { geluid: 1.2, opvallend: 0.2, kracht: 1.06 }, 'Een goed hoorbare brom, en net wat meer trek'),
  O('uitlaat', 'u-sport-auto', 'Sportuitlaat Haren', 350, CAR, { geluid: 1.25, opvallend: 0.2, kracht: 1.06 }, 'Een goed hoorbare brom, en net wat meer trek'),
  O('uitlaat', 'u-knal', 'Knalpijp Appingedam', 275, BOTH, { geluid: 1.5, opvallend: 0.5, kracht: 1.09 }, 'Meer trek, en iedereen draait zich om. De politie ook'),
  O('stoel', 's-plat', 'Zachte zadelhoes Eelde', 70, TW, { comfort: 1.1 }, 'Dikke vulling, minder trillen'),
  O('stoel', 's-sport', 'Sportzadel Noordlaren', 130, TW, { comfort: 0.95, gewicht: 0.98 }, 'Smal en licht'),
  O('stoel', 's-leer', 'Leren bekleding Zernike', 240, CAR, { comfort: 1.15 }, 'Ruikt naar een nieuwe boekenkast'),
  O('stoel', 's-kuip', 'Kuipstoelen Roden', 360, CAR, { comfort: 1.0, grip: 1.02 }, 'Je blijft zitten in de bocht'),
  O('verlichting', 'l-led', 'Heldere koplamp Delfzijl', 120, BOTH, { zicht: 1.2 }, 'Wit licht, ver vooruit'),
  O('verlichting', 'l-warm', 'Warme koplamp Winsum', 80, BOTH, { zicht: 1.08 }, 'Geel licht, zacht voor de ogen'),
  O('verlichting', 'l-fel', 'Zoeklicht Ten Boer', 210, BOTH, { zicht: 1.45, opvallend: 0.1 }, 'Schijnt tot de volgende wijk'),
  // ophanging (epic Autotuning #1155): ruilt comfort tegen bochtensnelheid; 'draai' wint nooit meer dan 8% (zie tuningEffects)
  O('ophanging', 'h-zacht', 'Zachte vering Ten Boer', 150, BOTH, { comfort: 1.15, draai: 0.95 }, 'Dobbert over alles, een beetje wijd in de bocht'),
  O('ophanging', 'h-sport', 'Sportvering Zuidhorn', 275, BOTH, { comfort: 0.9, draai: 1.08 }, 'Strak door de bocht, je voelt elke klinker'),
  O('ophanging', 'h-laag', 'Verlaagd onderstel Delfzijl', 400, CAR, { comfort: 0.8, draai: 1.12, gewicht: 0.97 }, 'Laag en scherp: elke drempel is een gebeurtenis'),
  O('ophanging', 'h-veen', 'Veenpadvering Gieten', 225, CAR, { comfort: 0.97, draai: 1.04 }, 'Houdt het midden tussen stoer en gezellig'),
  O('geluid', 'g-bel', 'Dubbele bel Pieterburen', 45, TW, { claxon: 'bel2' }, 'Twee tonen: kring-kring'),
  O('geluid', 'g-toeter', 'Toeter De Marne', 60, BOTH, { claxon: 'toeter' }, 'Een vrolijke toeter'),
  O('geluid', 'g-melodie', 'Melodietoeter Vlagtwedde', 190, BOTH, { claxon: 'melodie', opvallend: 0.1 }, 'Speelt drie noten van een bekend deuntje (verzonnen)'),
];
export const optionById = (id) => OPTIONS.find((o) => o.id === id) || null;

// optiekeuzes voor een deel en voertuigsoort
export const optionsFor = (part, kind) => OPTIONS.filter((o) => o.part === part && o.kinds.includes(kind));

// Voertuigsoort uit de vlaggen van het voertuig (v.isBike, v.isScooter).
export const tuningKind = (v) => (v && (v.isBike || v.isScooter) ? 'tweewieler' : 'auto');

// Schoon een opgeslagen record op: onbekende of niet-passende keuzes gaan eruit.
export function sanitizeTuning(t, kind = null) {
  const out = {};
  if (!t || typeof t !== 'object') return out;
  for (const part of PARTS) {
    const o = optionById(t[part]);
    if (o && o.part === part && (!kind || o.kinds.includes(kind))) out[part] = o.id;
  }
  return out;
}

// De som van wat erop zit. Alles is een vermenigvuldiger (1 = niets veranderd) behalve claxon en opvallend.
export function tuningEffects(t) {
  const fx = { grip: 1, comfort: 1, zicht: 1, geluid: 1, gewicht: 1, draai: 1, kracht: 1, opvallend: 0, claxon: null };
  for (const id of Object.values(sanitizeTuning(t))) {
    const e = optionById(id).fx;
    for (const [k, val] of Object.entries(e)) {
      if (k === 'claxon') fx.claxon = val;
      else if (k === 'opvallend') fx.opvallend += val;
      else fx[k] *= val;
    }
  }
  fx.opvallend = Math.min(1, fx.opvallend);
  fx.draai = Math.max(DRAAI_MIN, Math.min(DRAAI_MAX, fx.draai)); // geen exploit: hoogstens 15% scherper en 10% trager door de bocht
  fx.kracht = Math.min(KRACHT_MAX, fx.kracht);
  fx.grip = Math.min(GRIP_MAX, fx.grip);
  return fx;
}

// G38: wat de onderdelen met het rijden doen, als vermenigvuldigers voor vehicle/tuning.js (1 = af fabriek).
// Banden geven ook droog grip in de bocht (60% van hun grip) en remkracht (80%); de vering stuurt de bochtensnelheid; uitlaat en gewicht het optrekken.
// Samen nooit meer dan 25% scherper door de bocht (CORNER_MAX): merkbaar, geen racewagen.
export const CORNER_MAX = 1.25;
export function driveMultipliers(fx) {
  const f = fx && typeof fx === 'object' ? fx : {};
  const num = (x) => (Number.isFinite(x) && x > 0 ? x : 1);
  const grip = num(f.grip), draai = num(f.draai), kracht = num(f.kracht), gewicht = num(f.gewicht);
  const r = (x) => Math.round(x * 1000) / 1000;
  return {
    accel: r(kracht / gewicht),
    brake: r(1 + (grip - 1) * 0.8),
    corner: r(Math.min(CORNER_MAX, draai * (1 + (grip - 1) * 0.6))),
  };
}
// Hoeveel prestatie-onderdelen een voertuig heeft (banden, vering, een uitlaat met trek, en de opvoer-upgrades van de werkplaats).
// Voor races die een getunede auto vragen (tuningpurpose.js). fx = v.tuning (tuningEffects), upgrades = v.upgrades (shops.js).
export const PERFORMANCE_UPGRADES = ['motor', 'remmen', 'grip', 'turbo', 'sperdiff', 'uitlaat', 'schijven', 'plakbanden'];
export function tuneLevel(fx, upgrades = []) {
  const f = fx && typeof fx === 'object' ? fx : {};
  let n = 0;
  if (Number.isFinite(f.grip) && f.grip >= 1.04) n++;   // banden; een kuipstoel (1,02) is geen prestatie
  if (Number.isFinite(f.draai) && f.draai > 1) n++;   // een zachtere vering is comfort, geen tuning
  if (Number.isFinite(f.kracht) && f.kracht > 1) n++;
  for (const id of Array.isArray(upgrades) ? upgrades : []) if (PERFORMANCE_UPGRADES.includes(id)) n++;
  return n;
}

// Wat het kost om part op te bouwen: de prijs van de nieuwe keuze minus de helft van de oude (inruil).
export function installPrice(t, optionId) {
  const o = optionById(optionId);
  if (!o) return null;
  const old = optionById((t || {})[o.part]);
  if (old && old.id === o.id) return null;
  return Math.max(0, o.price - (old ? Math.floor(old.price / 2) : 0));
}

// Zet een keuze op het record (nieuw object terug), of null als het niet past.
export function withOption(t, optionId, kind) {
  const o = optionById(optionId);
  if (!o || !o.kinds.includes(kind)) return null;
  return { ...sanitizeTuning(t, kind), [o.part]: o.id };
}

export function withoutPart(t, part) {
  const out = { ...sanitizeTuning(t) };
  delete out[part];
  return out;
}

// --- opslag -----------------------------------------------------------------------------
// Eén JSON-object { versie: 1, voertuigen: { [id]: { part: optionId } } } onder de sleutel uit storagekeys.js.
// `store` is localStorage-achtig ({ getItem, setItem }); fouten en rommel geven een lege stand.
export const STORE_VERSION = 1;
const MAX_VEHICLES = 64;

export function loadTuning(store, key) {
  try {
    const raw = store && store.getItem(key);
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (!data || data.versie !== STORE_VERSION || typeof data.voertuigen !== 'object' || !data.voertuigen) return {};
    const out = {};
    for (const [id, t] of Object.entries(data.voertuigen).slice(0, MAX_VEHICLES)) {
      const clean = sanitizeTuning(t);
      if (Object.keys(clean).length) out[String(id).slice(0, 40)] = clean;
    }
    return out;
  } catch { return {}; }
}

export function saveTuning(store, key, all) {
  try {
    if (!store) return false;
    const voertuigen = {};
    for (const [id, t] of Object.entries(all || {}).slice(0, MAX_VEHICLES)) {
      const clean = sanitizeTuning(t);
      if (Object.keys(clean).length) voertuigen[id] = clean;
    }
    store.setItem(key, JSON.stringify({ versie: STORE_VERSION, voertuigen }));
    return true;
  } catch { return false; }
}
