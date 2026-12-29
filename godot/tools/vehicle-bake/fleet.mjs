// Brings the fleet of the JavaScript game over to the Godot port: the register entries and Dutch names of every model
// the port did not have yet, and the distribution of the traffic over neighbourhoods as C#. Nothing is typed over.
//
//   node godot/tools/vehicle-bake/fleet.mjs
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const js = (name) => import(new URL(`game/js/${name}`, root));
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');
const { MODELLEN, catalogusModel } = await js('vehicle_catalog.js');
const { BOAT_KINDS } = await js('boattypes.js');
const fleet = await js('fleetdata.js');
const { TRAFFIC_PROFILES, carModel } = await js('trafficfleet.js');

const round = (x) => Math.round(x * 1000) / 1000;
const entries = [],
  names = {},
  own = {};
function add(id, family, name, numbers, colour) {
  if (colour) own[id] = colour;
  entries.push({ id, family, ...numbers, price: 0, shop: null });
  names[`vehicle.${id}.name`] = name;
}
// a player gets half the pull of the model out of a car (vehicle/tuning.js, PLAYER_CAR_ACCEL)
const road = (m, family = 'car') => ({
  length: m.len,
  width: m.wid,
  topSpeed: Math.min(m.maxSpeed, 76),
  accel: m.accel * 0.5,
  brake: m.brake,
  turnRate: m.turnRate,
  turnRadius: round(m.len * (family === 'car' ? 1.25 : 1)),
  ...(m.electric ? { electric: true } : {}),
});

// --- the catalogue --------------------------------------------------------------
const classes = {};
for (const m of MODELLEN) {
  const ids = [false, true].map((old) => {
    const key = m.id === 'sjouwer' ? 'cat-sjouwer' : m.id;
    return old ? `${key}-oud` : key;
  });
  const model = [false, true].map((old) => catalogusModel(m.id, { oud: old }));
  for (let i = 0; i < 2; i++)
    if (ids[i] !== 'nachtbraker')
      add(ids[i], 'car', `${m.merk} ${m.naam}`, road(model[i]), m.klasse === 'politie' ? '#eceae4' : null);
  // biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
  (classes[m.klasse] ||= []).push({ neu: ids[0], old: ids[1], from: m.bouw[0], electric: !!m.elektrisch });
}

// --- the other road vehicles of the bake ------------------------------------------
add('elektrisch', 'car', 'Wadden Stroomer', road(carModel('elektrisch', () => 0.5)), '#2f6b8f');
add('tokkie', 'car', 'Dollard Dreunbak', road(carModel('tokkie', () => 0.5)), '#e8c93a');
add('nieuwsbus', 'car', 'Ommeland Omroepbus', road(carModel('newsvan', () => 0.5)), '#f2f0ea');
add(
  'truck-vuilnis',
  'truck',
  'Afvalhap Klikokramer',
  road(
    carModel('vuilnis', () => 0.5),
    'truck',
  ),
  '#3f8a5a',
);
add(
  'truck-brandweer',
  'truck',
  'Brandweer Tankautospuit',
  road(
    carModel('brandweer', () => 0.5),
    'truck',
  ),
  '#b8201f',
);
add(
  'truck-container',
  'truck',
  'Stapelkist Zeebonk',
  road(
    carModel('container', () => 0.5),
    'truck',
  ),
  '#a8432f',
);
add(
  'bietenrooier',
  'tractor',
  'Bietenbeer B6',
  { length: 10.2, width: 3.0, topSpeed: 6, accel: 1.3, brake: 6, turnRate: 0.8, turnRadius: 10 },
  '#3f7d3a',
);
add(
  'streekbus',
  'bus',
  'Ommelandlijn Streekbus',
  { length: 12, width: 2.55, turnRate: 1.05, turnRadius: 11 },
  '#1f2a3a',
);
add('herenfiets', 'bicycle', 'Herenfiets', { length: 1.85, width: 0.5, turnRate: 4.4 });
add('racefiets', 'bicycle', 'Racefiets', { length: 1.75, width: 0.5, turnRate: 4.4, topSpeed: 9 });
add('mtb', 'bicycle', 'Mountainbike', { length: 1.8, width: 0.55, turnRate: 4.6 });
add('bezorgfiets', 'bicycle', 'Bezorgfiets', { length: 1.8, width: 0.5, turnRate: 4.2 });

// --- the other boats (boattypes.js), with what a player gets out of a boat (vehicle/tuning.js) --------
const boatNames = {
  sloepGrijs: 'Sloep Grachtengast',
  sup: 'SUP Rechtop Roelie',
  supWit: 'SUP Plankgast',
  skiff: 'Skiff Eenpitter',
  acht: 'Acht Slagroeier',
  spits: 'Spits Goede Verwachting',
  kempenaar: 'Kempenaar Zuiderzon',
  zeeVracht: 'Vrachtschip Noorderlicht',
  zeeContainer: 'Containerschip Hoop op Zegen',
  zeeTanker: 'Tanker Stille Waters',
  zeeSleper: 'Sleper Trouwe Wacht',
  zeeNieuw: 'Kustvaarder Zomerwind',
  skutsje: 'Skûtsje Us Heit',
};
for (const [key, name] of Object.entries(boatNames)) {
  const b = BOAT_KINDS[key];
  const top = b.playerTop ?? Math.max(b.maxSpeed, 9.5);
  add(
    `boot-${key}`,
    'boat',
    name,
    {
      length: b.len,
      width: b.wid,
      topSpeed: top,
      accel: b.playerAccel ?? Math.max(b.accel, 3.2),
      brake: round(Math.max(b.brake, 3.8) * Math.max(1, top / 14)),
      turnRate: b.turnRate,
      turnRadius: round(Math.max(5.5, b.len * 0.8)),
    },
    b.color,
  );
}

// --- the register, the names --------------------------------------------------------
const mine = new Set(entries.map((e) => e.id));
const file = 'godot/data-src/vehicles/vehicles.json';
const lines = read(file)
  .split('\n')
  .filter((l) => !mine.has(l.match(/"id": "([^"]+)"/)?.[1]));
const end = lines.lastIndexOf('  ]');
lines[end - 1] = lines[end - 1].replace(/,?$/, ',');
const json = (e) =>
  '{' +
  Object.entries(e)
    .map(([k, v]) => `"${k}": ${JSON.stringify(v)}`)
    .join(', ') +
  '}';
lines.splice(end, 0, ...entries.map((e, i) => `    ${json(e)}${i < entries.length - 1 ? ',' : ''}`));
fs.writeFileSync(new URL(file, root), lines.join('\n'));

const textFile = 'godot/text/vehicles.nl.json';
const texts = { ...JSON.parse(read(textFile)), ...names };
fs.writeFileSync(new URL(textFile, root), JSON.stringify(texts, null, 2) + '\n');

// --- the traffic distribution ---------------------------------------------------------
const profiles = Object.keys(fleet.KIND_GEWICHT);
const source = read('game/js/trafficfleet.js');
const wijk = Function(`return (${source.match(/const WIJK_PROFILE = (\{[\s\S]*?\n\});/)[1]})`)();
const areas = JSON.parse(read('godot/data-src/places/areas.json')).areas;
const places = JSON.parse(read('godot/text/places.nl.json'));
const lengths = JSON.parse(read(file)).vehicles.map((v) => [v.id, v.length]);
const byArea = areas
  .filter((a) => /^(bu:BU|wk:WK)0014/.test(a.id) && wijk[places[`places.name.${a.name}`]])
  .map((a) => [a.id, profiles.indexOf(wijk[places[`places.name.${a.name}`]])]);

const hex = (c) => '0x' + c.slice(1);
const colours = [
  ...new Set([
    ...Object.values(fleet.KLEUR_TINTEN).flat(),
    '#f1d21c',
    '#5b625d',
    '#f2f0ea',
    '#b8201f',
    '#3f8a5a',
    '#c9541e',
    '#e0701e',
    '#a8432f',
    '#2f6f8f',
    '#3f7a52',
    '#c98a22',
    '#1f6fd0',
    '#b01c1c',
    '#7a2fa0',
    '#eceae4',
    '#e8c93a',
    '#d9d9d9',
    '#2f5a8f',
    '#6b6e70',
    '#2f6b8f',
    '#3d7a5a',
  ]),
];
const str = (s) => `"${s}"`;
const table = (t) =>
  `[${Object.entries(t)
    .map(([k, v]) => `(${str(k)}, ${v})`)
    .join(', ')}]`;
const list = (xs, f = str) => `[${xs.map(f).join(', ')}]`;
const cs = `// Generated by godot/tools/vehicle-bake/fleet.mjs from game/js (fleetdata.js, vehicle_catalog.js, trafficfleet.js).
// Do not edit by hand: change the JavaScript data and run it again.
namespace Gde.Vehicles;

internal static class FleetData
{
    public const int Year = 2026;
    public static readonly string[] Profiles = ${list(profiles)};
    public static readonly (string Kind, double Weight)[][] Kinds =
    [
        ${profiles.map((p) => table(fleet.KIND_GEWICHT[p])).join(',\n        ')},
    ];
    public static readonly (string Class, double Weight)[][] Hatches = [${profiles.map((p) => table(fleet.HATCH_MIX[p])).join(', ')}];
    public static readonly (double Bakfiets, double Old)[] BikeShares = [${profiles.map((p) => `(${TRAFFIC_PROFILES[p].bakfiets}, ${TRAFFIC_PROFILES[p].oldBike})`).join(', ')}];
    public static readonly (string Family, double Weight)[] Colours = ${table(fleet.KLEUR_AANDEEL)};
    public static readonly Dictionary<string, (string Family, double Weight)[]> ColoursOfKind = new()
    {
        ${Object.entries(fleet.KLEUR_PER_SOORT)
          .map(([k, t]) => `[${str(k)}] = ${table(t)}`)
          .join(',\n        ')},
    };
    public static readonly Dictionary<string, double>[] Leanings = [${profiles
      .map(
        (p) =>
          `new() { ${Object.entries(fleet.KLEUR_NEIGING[p] || {})
            .map(([k, v]) => `[${str(k)}] = ${v}`)
            .join(', ')} }`,
      )
      .join(', ')}];
    public static readonly Dictionary<string, int[]> Tints = new()
    {
        ${Object.entries(fleet.KLEUR_TINTEN)
          .map(([k, t]) => `[${str(k)}] = ${list(t, hex)}`)
          .join(',\n        ')},
    };
    /// <summary>Every colour of the fleet; the paints of TrafficLooks end with these.</summary>
    public static readonly int[] Paints = ${list(colours, hex)};
    public static readonly (int Upto, double Share)[] Ages = ${list(fleet.LEEFTIJD, ([a, b]) => `(${a}, ${b})`)};
    public static readonly string[] NotParked = ${list(fleet.PARKEER_UIT)};
    public static readonly Dictionary<string, (string New, string Old, int From, bool Electric)[]> Classes = new()
    {
        ${Object.entries(classes)
          .map(
            ([k, ms]) =>
              `[${str(k)}] = [${ms.map((m) => `(${str(m.neu)}, ${str(m.old)}, ${m.from}, ${m.electric})`).join(', ')}]`,
          )
          .join(',\n        ')},
    };
    /// <summary>The paint of a model of its own, where the JavaScript game gives it one.</summary>
    public static readonly Dictionary<string, int> OwnColours = new()
    {
        ${Object.entries(own)
          .map(([id, c]) => `[${str(id)}] = ${hex(c)}`)
          .join(',\n        ')},
    };
    /// <summary>Lengths of the register, for the rigs of the traffic.</summary>
    public static readonly Dictionary<string, double> Lengths = new()
    {
        ${lengths.map(([id, l]) => `[${str(id)}] = ${l}`).join(',\n        ')},
    };
    /// <summary>Districts and neighbourhoods of the city with a profile of their own.</summary>
    public static readonly Dictionary<string, int> Areas = new()
    {
        ${byArea.map(([id, p]) => `[${str(id)}] = ${p}`).join(',\n        ')},
    };
}
`;
fs.writeFileSync(new URL('godot/src/Gde.Simulation/Vehicles/FleetData.g.cs', root), cs);
console.log(`${entries.length} models added to the register, ${byArea.length} areas with a profile`);
