// Regenerates courses.json, collections.json and fish.json from the JavaScript game (run from anywhere with node).
import { writeFileSync, readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [
  { courseHoles },
  { ppHoles },
  { routePoints, STAMP_R },
  { RING_ROUTE },
  ring,
  { STREEKUITDAGING: HL },
  { KARTBAAN_TRACK, KARTBAAN_ORIGIN, KARTBAAN_ROT },
  vis,
  { KUNSTWERKEN },
  wrak,
  verken,
  { HERKENNINGSPUNTEN },
  { CITY_EGGS, eggId, eggHash, eggAnchor },
] = await Promise.all(
  [
    'discgolfrules',
    'puttinglogic',
    'wandelrules',
    'ringroute',
    'ringbaan',
    'streekuitdaging',
    'kartbaanspoor',
    'visdata',
    'kunst/artworks',
    'wrakduiken',
    'verkenpunten',
    'herkenningspunten',
    'cityfinds',
  ].map(js),
);
const r = (v) => Math.round(v * 100) / 100;
const pt = (p) => ({ x: r(p.x), y: r(p.y) });
const out = (name, data) => writeFileSync(new URL(name, here), JSON.stringify(data) + '\n');

const c = Math.cos(KARTBAAN_ROT),
  s = Math.sin(KARTBAAN_ROT);
const kart = [];
for (let i = 1; i <= 8; i++) {
  const k = Math.floor(((i % 8) * KARTBAAN_TRACK.N) / 8),
    u = KARTBAAN_TRACK.u[k],
    v = KARTBAAN_TRACK.v[k];
  kart.push({ x: r(KARTBAAN_ORIGIN.x + c * u - s * v), y: r(KARTBAAN_ORIGIN.y + s * u + c * v) });
}
out('courses.json', {
  discgolf: courseHoles().map((h) => ({ tee: pt(h.tee), basket: pt(h.basket), par: h.par })),
  pitchputt: ppHoles().map((h) => ({
    tee: pt(h.tee),
    cup: pt(h.cup),
    par: h.par,
    slopeDir: h.slope.dir,
    slopeMag: h.slope.mag,
    bunkers: h.bunkers.map((b) => ({ ...pt(b), r: b.r })),
    water: h.water.map((b) => ({ ...pt(b), r: b.r })),
  })),
  routes: {
    wandeling: { radius: STAMP_R, points: routePoints().map(pt) },
    ringrace: {
      radius: ring.POORT_REACH,
      points: ring.POORTEN.map((_, i) => pt(ring.poortPunt(i))).concat([
        pt({ x: RING_ROUTE[0][0], y: RING_ROUTE[0][1] }),
      ]),
    },
    hogelandrit: { radius: HL.radius, points: HL.checkpoints.map(pt) },
    // the eleven bridges of the Diepenring and the finish at the Spilsluizen (rondvaartchase.js CHECKPOINTS)
    bruggen: {
      radius: 26,
      points: [
        [224.09, -280.18],
        [454.24, -58.47],
        [513.04, 103.64],
        [606.08, 275.25],
        [728.05, 498.73],
        [365.39, 756.36],
        [73.05, 840.68],
        [-196.58, 781.67],
        [-373.44, 324.51],
        [-451.86, 125.46],
        [-273.74, -139.16],
        [-62.93, -241.26],
      ].map(([x, y]) => ({ x, y })),
    },
    kartbaan: { radius: 12, points: kart },
  },
});

out('fish.json', {
  waters: vis.WATERTYPE_IDS,
  tables: vis.TABELLEN,
  species: vis.SOORTEN.map((f) => ({
    id: f.id,
    kg: f.kg,
    window: f.venster,
    rarity: f.zeldzaam,
    time: f.tijd === 'nacht' ? 'night' : f.tijd === 'schemer' ? 'dusk' : null,
    rain: !!f.regen,
  })),
});

const landmarks = JSON.parse(readFileSync(new URL('../../../game/landmarkkits.json', here), 'utf8'));
const marks = Array.isArray(landmarks) ? landmarks : landmarks.kits || landmarks.landmarks || [];
const texts = {};
const item = (set, id, naam, extra) => {
  texts[`activities.item.${set}.${id}`] = naam;
  return { id, ...extra };
};
const sets = {
  kunstwerken: {
    radius: 22,
    items: KUNSTWERKEN.map((k) =>
      item('kunstwerken', k.id, k.naam, { ...pt(k), radius: r(Math.max(14, Math.min(40, 22 + (k.b || 0) * 0.8))) }),
    ),
  },
  wrakvondsten: {
    radius: wrak.DUIK_R,
    dive: true,
    items: wrak
      .duikplekken()
      .map((p) => item('wrakvondsten', p.vondst.id, p.vondst.naam, { x: p.x, y: p.y, depth: p.wrak.diepteM - 1 })),
  },
  herkenningspunten: {
    radius: 40,
    items: HERKENNINGSPUNTEN.map((h) => item('herkenningspunten', h.id, h.naam, pt(h))),
  },
  uitkijkpunten: {
    radius: 30,
    items: verken.uitkijkpunten(marks).map((u) => item('uitkijkpunten', u.streek, u.naam, pt(u))),
  },
};
// eggs lie off a landmark or a neighbourhood point of the city (achievementtracker.js eggSpots); the game moves
// each one to the nearest open spot, so the anchor goes along
const meta = JSON.parse(readFileSync(new URL('../../../game/stad.json', here), 'utf8')).meta;
sets.eierballen = {
  radius: 2.5,
  allBonus: 1000,
  items: CITY_EGGS.map((e) => {
    const at = eggAnchor(e, meta),
      angle = ((eggHash(e.key) % 3600) / 3600) * Math.PI * 2;
    const spot = at ? pt({ x: at.x + Math.cos(angle) * at.off, y: at.y + Math.sin(angle) * at.off }) : {};
    return item('eierballen', eggId(e.key), e.title || e.titel || eggId(e.key), {
      reward: 50,
      anchor: e.at || e.key,
      ...spot,
    });
  }),
};
sets.geheimen = {
  radius: 4,
  items: [
    ['kamer', 'Het kamertje onder de Martinitoren', 215.34, -0.6, 100],
    ['ufo', 'UFO boven Zernike', -1917.64, -2032.32, 50, 190, 'night'],
    ['peerd', 'Het Peerd op de Martinitoren', 214.32, 10.4, 50, 150, 'night'],
    ['jelle', 'Een Fries tuintje', 284.55, -205.31, 25],
    ['automaat', 'De geheime eierbalautomaat', 103.16, 149.63, 25],
    ['bankje', 'Het bankje', 246.64, -65.94, 25],
    ['eendjes', 'De badeendjesrace', 105.79, -710.1, 25],
    ['fiets', 'Een fiets in een boom', -1980.48, -2015.21, 25, 18],
  ].map(([id, naam, x, y, reward, radius, time]) =>
    item('geheimen', id, naam, { x, y, reward, ...(radius ? { radius } : {}), ...(time ? { time } : {}) }),
  ),
};
// the measured dive spots (#1578): three finds on the bottom of each, and a wreck at some of them
const dive = await js('divespots');
const spots = JSON.parse(readFileSync(new URL('../../../game/duikplekken.json', here), 'utf8')).plekken;
for (const v of dive.VONDSTEN) {
  texts[`activities.find.${v.id}`] = v.naam;
  texts[`activities.find.${v.id}.text`] = v.tekst;
}
const finds = [];
for (const p of spots) {
  for (const q of dive.bodemvondsten(p))
    finds.push(item('duikvondsten', q.id.replace(':', '-'), q.vondst.naam, { ...pt(q), depth: r(q.diepte) }));
  const w = dive.wrakVanPlek(p);
  if (w)
    finds.push(
      item('duikvondsten', w.id.replace(':', '-'), `${w.naam}: ${w.vondst.naam}`, {
        ...pt(w),
        radius: 10,
        depth: r(w.diepte - 1),
      }),
    );
}
sets.duikvondsten = { radius: 5, dive: true, items: finds };
out(
  'divespots.json',
  spots.map((p) => ({ x: p.x, y: p.y })),
);
out('collections.json', sets);

// tangible rewards for collecting; labels and hints are player text
// the line of the art route booklet, without names of people (kunstdata.js)
const { ontdekTekst } = await js('kunst/kunstdata');
for (const k of KUNSTWERKEN) texts[`activities.item.kunstwerken.${k.id}.about`] = ontdekTekst(k);

const { REWARDS } = await js('collectrewards');
out(
  'rewards.json',
  REWARDS.map((r) => {
    texts[`activities.reward.${r.id}`] = r.label;
    texts[`activities.reward.${r.id}.hint`] = r.hint;
    return {
      id: r.id,
      source: r.source,
      key: r.key ?? null,
      at: r.at ?? 0,
      kind: r.kind,
      value: r.piece ?? r.paint ?? r.souvenir ?? `${r.field}:${r.value}`,
    };
  }),
);

const textFile = new URL('../../text/activities.nl.json', here);
const hand = JSON.parse(readFileSync(new URL('text.base.nl.json', here), 'utf8'));
writeFileSync(textFile, JSON.stringify({ ...hand, ...texts }, null, 2) + '\n');
console.log(Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.items.length])));
