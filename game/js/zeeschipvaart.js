// Zeeschepen als eigen loopbaan (#438): loodsen bij Lauwersoog en de Eemshaven.
// Puur: geen three.js, geen wereld, geen DOM. De wereldkant (sidejob_zeeschip.js) zet het
// schip neer en voedt deze regels met de plek en de snelheid van het schip.
//
// Een ronde is een uit-en-terug: van de kade de haven uit naar de boei op de rede, daar
// rustig keren en weer aanleggen bij de kade (langzaam en stil). In de haven geldt een
// lage limiet; te lang te hard kost de fooi en uiteindelijk de klus. Geen geweld, geen
// leed: een misser is een boze havenmeester of een schip dat nog op de rede ligt.
// De punten gaan naar het vak Water (loopbaan.js: BAAN_VAK), met per haven een eigen
// dienst (uniek) zodat Lauwersoog en de Eemshaven allebei tellen.
// Tests: scripts/zeeschipvaart_test.mjs.

export const HAVENS = [
  {
    id: 'zeeschipwad', haven: 'Lauwersoog', bedrijf: 'Loodswezen Wadden', kleur: '#2d6a8f',
    kade: { x: -23882, y: -19952 }, boei: { x: -24157, y: -20142 },
    // kwaliteitsronde 0.70: the round changes buoy (boeiVan). The two extra buoys lie on open water at the same distance from the quay,
    // 58 and 173 m from the first one, with at least 40 m from any shore on the way from the first buoy (waterClearance on the province
    // world, 11-12). The Eemshaven has one: its buoy has 6 m of clearance and there is no second spot with room to turn.
    boeien: [{ x: -24186, y: -20091 }, { x: -24215, y: -19979 }],
    intro: ['Loodswezen Wadden: een kustvaarder wacht aan de kade van Lauwersoog.', 'Breng hem de haven uit naar de boei, keer rustig en leg weer aan. In de haven vaar je stapvoets.'],
  },
  {
    id: 'zeeschipeems', haven: 'Eemshaven', bedrijf: 'Loodswezen Eems', kleur: '#2d4a63',
    kade: { x: 17303, y: -24937 }, boei: { x: 16973, y: -25002 },
    intro: ['Loodswezen Eems: in de Eemshaven ligt een kustvaarder klaar.', 'Naar de boei op de rede en terug naar de kade. Rustig aan: het is er druk.'],
  },
];

// De regels van een ronde. Maten in meters, snelheid in m/s, tijd in seconden.
export const VAART = {
  boeiR: 40,      // zo dichtbij telt de boei als gerond
  aanlegR: 45,    // zo dicht bij de kade mag je aanleggen
  aanlegV: 1.3,   // langzamer dan dit en je ligt stil genoeg
  limiet: 3.0,    // in de haven mag het niet harder
  havenR: 300,    // zo ver rond de kade geldt de havenlimiet
  budget: 260,    // seconden voor de hele ronde op niveau 1
  perNiveau: 10,  // zoveel seconden gaat er per niveau af; bij 25 was niveau 4 en 5 zelfs foutloos niet te halen (#1460)
  tehardMax: 8,   // zoveel seconden te hard en de klus mislukt
  extraV: 4,      // m/s: an other buoy gets extra time for twice its distance to the first one at this speed (out and back)
};

// The buoy of round `ronde` (0, 1, 2, ...): the first one, then the extra ones of the port in turn.
export function boeiVan(h, ronde = 0) {
  if (!h) return null;
  const alle = [h.boei, ...(h.boeien || [])];
  return alle[Math.abs(Math.floor(Number.isFinite(ronde) ? ronde : 0)) % alle.length];
}

export const havenById = (id) => HAVENS.find((h) => h.id === id) || null;

const clampNiveau = (level) => Math.max(1, Math.min(5, Math.round(Number.isFinite(level) ? level : 1)));

// Een schone ronde; null bij een onbekende haven.
export function maakVaart(id, level = 1, ronde = 0) {
  const h = havenById(id);
  if (!h) return null;
  const boei = boeiVan(h, ronde);
  const extra = Math.round((2 * Math.hypot(boei.x - h.boei.x, boei.y - h.boei.y)) / VAART.extraV);
  return {
    id: h.id, haven: h.haven, fase: 'uit', t: 0,
    budget: VAART.budget - (clampNiveau(level) - 1) * VAART.perNiveau + extra,
    tehard: 0, stoten: 0, klaar: false, mislukt: false, uitkijk: false, trossen: false,
    boei: { x: boei.x, y: boei.y },
    koers: Math.atan2(h.boei.y - h.kade.y, h.boei.x - h.kade.x), // the ship lies along the harbour channel (towards the first buoy)
  };
}

// Waar de volgende stap heen gaat: eerst de boei, dan de kade.
export function doelVan(s) {
  const h = havenById(s && s.id);
  if (!h) return null;
  return s.fase === 'uit'
    ? { x: (s.boei || h.boei).x, y: (s.boei || h.boei).y, label: `de boei bij ${h.haven}` }
    : { x: h.kade.x, y: h.kade.y, label: `de kade van ${h.haven}` };
}

export const afstandTotDoel = (s, x, y) => {
  const d = doelVan(s);
  return d && Number.isFinite(x) && Number.isFinite(y) ? Math.hypot(d.x - x, d.y - y) : Infinity;
};

// Geldt hier de havenlimiet?
export function inHaven(s, x, y) {
  const h = havenById(s && s.id);
  if (!h || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  return Math.hypot(h.kade.x - x, h.kade.y - y) <= VAART.havenR;
}

export const faseTekst = (s) => (s && s.fase === 'terug' ? 'Terug naar de kade' : 'Op weg naar de boei');

// Eén stap. Geeft de gebeurtenissen: 'tehard', 'boei', 'klaar' of 'fail' (met `why`).
export function stapVaart(s, { x, y, speed = 0, bump = 0 } = {}, dt = 0) {
  const ev = [];
  if (!s || s.klaar || s.mislukt || !(dt > 0)) return ev;
  s.t += dt;
  if (bump > 0) s.stoten += bump;
  if (inHaven(s, x, y) && speed > VAART.limiet) {
    s.tehard += dt;
    ev.push({ type: 'tehard', rest: Math.max(0, VAART.tehardMax - s.tehard) });
    if (s.tehard >= VAART.tehardMax) { s.mislukt = true; ev.push({ type: 'fail', why: 'te vaak te hard gevaren in de haven' }); return ev; }
  }
  if (s.t > s.budget) { s.mislukt = true; ev.push({ type: 'fail', why: 'de loodsploeg staat niet langer te wachten' }); return ev; }
  const d = doelVan(s);
  const dist = Math.hypot(d.x - x, d.y - y);
  if (s.fase === 'uit') {
    if (dist <= (s.uitkijk ? BEMANNING.boeiR : VAART.boeiR)) { s.fase = 'terug'; ev.push({ type: 'boei' }); }
  } else if (s.trossen ? dist <= BEMANNING.aanlegR && speed <= BEMANNING.aanlegV : dist <= VAART.aanlegR && speed <= VAART.aanlegV) {
    s.klaar = true;
    ev.push({ type: 'klaar' });
  }
  return ev;
}

// Wat de ronde oplevert: op tijd, rustig in de haven en zonder stoten geeft de fooi.
export function uitslagVan(s) {
  if (!s || !s.klaar) return { base: 0, tip: 0, flawless: false, text: 'Het zeeschip ligt nog op de rede.', failed: true };
  const opTijd = Math.max(0, 1 - s.t / s.budget);
  const schoon = s.tehard === 0 && s.stoten < 0.2;
  return {
    base: Math.round(Math.max(0, 90 + opTijd * 70 - s.tehard * 4)),
    tip: (schoon ? 30 : 0) + (s.uitkijk ? BEMANNING.fooi : 0) + (s.trossen ? BEMANNING.fooi : 0),
    flawless: schoon,
    text: schoon ? 'Netjes geloodst: de havenmeester knikt.' : 'Het schip ligt vast, maar de havenmeester keek even.',
    failed: false,
  };
}

// Samen spelen (kwaliteitsronde 0.70 S4b, #1481): de bemanning van een meespeler aan boord (sidejob_zeeschip.js helperActie).
// Uitkijk: op weg naar de boei meldt hij met E "boei vrij"; de boei telt dan al op 60 m (keren mag ruimer). Bootsman: terug bij de kade
// gooit hij met E de trossen vast; dan ligt het schip al stil genoeg bij 2 m/s en op 60 m (korter aanleggen). Elk een fooi, één keer per ronde.
export const BEMANNING = { boeiR: 60, aanlegR: 60, aanlegV: 2.0, bereik: 140, fooi: 10 };
// Waarom de bemanning nu niets kan doen (een tekst), of null als het kan. x, y, speed: het schip.
export function bemanningWaarom(s, { x, y, speed = 0 } = {}) {
  if (!s || s.klaar || s.mislukt) return 'Het schip ligt al aan de kade.';
  const d = afstandTotDoel(s, x, y);
  if (s.fase === 'uit') {
    if (s.uitkijk) return 'Je hebt de boei al vrij gemeld.';
    return d <= BEMANNING.bereik ? null : 'Uitkijk: meld de boei als die in zicht komt.';
  }
  if (s.trossen) return 'De trossen liggen al klaar.';
  if (d > BEMANNING.bereik) return 'Bootsman: gooi de trossen vast bij de kade.';
  return speed > 3 ? 'Eerst vaart minderen, dan de trossen.' : null;
}
// Doe de hulp: { ok, tekst }.
export function bemanningHelpt(s, schip = {}) {
  const waarom = bemanningWaarom(s, schip);
  if (waarom != null) return { ok: false, tekst: waarom };
  if (s.fase === 'uit') { s.uitkijk = true; return { ok: true, tekst: 'Uitkijk: "Boei vrij!" Je mag nu ruimer keren.' }; }
  s.trossen = true;
  return { ok: true, tekst: 'Bootsman: de trossen liggen klaar. Leg rustig aan, het schip wordt vastgehaald.' };
}

// Voor het scherm: de regel onder de titel.
export const voortgangTekst = (s) => {
  if (!s || !s.klaar) return `${faseTekst(s)} \u00b7 nog ${Math.max(0, Math.ceil((s ? s.budget - s.t : 0)))} s`;
  return 'Aan de kade';
};
