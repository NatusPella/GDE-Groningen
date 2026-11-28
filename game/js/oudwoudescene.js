// Het afscheid van Beppe in Oudwoude (#1397, bijbel 28-11 deel 01 §5.3): een afgesloten set zonder wereld, alleen als cutscene.
// Dit bestand is de pure helft (geen three, geen DOM): de plattegrond, de plaatsen van de figuren en de camerastanden, zodat
// scripts/oudwoudescene_test.mjs ze kan keuren. oudwoude.js bouwt er de set van (zoals radiostudio.js).
// Maten in meters, lokaal aan de set: x oost, y noord, z omhoog; de grond ligt op z = 0, het graf staat op (0, 0).
// Oudwoude ligt in Fryslân en komt als plek niet in de wereld voor: de set hangt hoog boven de stad (SKY_Z), de wereld blijft erbuiten.

export const SKY_Z = 340;

export const SET = {
  ground: { w: 44, d: 36 },
  // de lage kerkhofmuur aan de zuidkant, met een poort in het midden (hout); de camera blijft erbinnen of er ruim buiten
  wall: { y: -7, x0: -13, x1: 13, h: 1.1, t: 0.35, gate: [-0.9, 0.9] },
  church: { x: -10, y: 4, w: 5.5, d: 7, h: 4.2, roof: 1.7 },                  // het witte kerkje; de deur kijkt naar het oosten (de begraafplaats)
  tree: { x: 3.6, y: 1.8, trunkR: 0.34, h: 4.2, crownR: 3.1, crownZ: 6.0 },   // de esdoorn
  stone: { x: 0, y: 0.6, w: 1.1, d: 0.28, h: 0.95 },                           // de steen met bloemen aan de voet
  sign: { x: -3.6, y: -7.7, w: 1.5, h: 0.5, z: 1.45, text: 'OUDWOUDE' },       // het bordje, aan de weg buiten de muur
};

// Wie waar staat. face = de kijkrichting in graden (0 = oost, 90 = noord). Tammo en Tessa staan schouder aan schouder, hun
// handen naast elkaar op heuphoogte: het afscheid is dat zij elkaar vasthouden (de kernscène van de relatieboog).
export const CAST = {
  tammo: { look: 'tammo', x: -0.34, y: -1.7, face: 90 },
  anita: { look: 'anita', x: 0.34, y: -1.7, face: 90 },
  tante_aaltje: { look: 'tante_aaltje', x: -2.4, y: -1.3, face: 80 },
  trijntje: { look: 'trijntje', x: 2.0, y: -1.1, face: 100 },
  mem: { look: 'mem', x: 3.2, y: -1.6, face: 110 },
  jelle: { look: 'jelle', x: -6.1, y: 2.4, face: 0 },       // voor de kerk: hij blijft staan, zonnebril in zijn hand
};
export const HANDS = { x: 0, y: -1.7, z: 0.86 };           // waar hun handen elkaar raken

// De camerastanden: from/to (u 0 tot 1 over de regel) en een lookAt; z is de hoogte boven de grond. Een stand kijkt altijd naar iets
// van het afscheid; de stand van de bordshot en de boom is bewust zonder figuren (de herinnering is een montage).
const L = (from, to, look, fov, lookTo = look, fovTo = fov) => ({ from, to, look, lookTo, fov, fovTo });
export const SHOTS = {
  wide: L([7.5, -11.5, 3.4], [5.8, -9.4, 2.9], [-1.2, 0.6, 1.2], 44),
  group: L([1.6, -6.2, 1.55], [0.2, -5.2, 1.5], [0.2, -1.3, 1.25], 38),
  jelle: L([-3.7, -1.9, 1.6], [-4.0, -1.5, 1.6], [-6.1, 2.4, 1.55], 36),
  tree: L([6.8, -3.6, 0.9], [6.2, -3.2, 1.0], [3.6, 1.8, 5.2], 52, [3.6, 1.8, 6.4]),
  sign: L([-3.0, -11.5, 1.5], [-3.4, -10.2, 1.45], [-3.6, -7.7, 1.45], 34),
  hands: L([0.5, -3.7, 1.05], [0.25, -3.3, 1.0], [0, -1.7, 0.9], 30),
  out: L([0.25, -3.3, 1.0], [0.8, -7.6, 1.9], [0, -1.7, 1.0], 30, [0, -0.5, 1.2], 42),
};

const ease = (u) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
const lerp = (a, b, e) => a + (b - a) * e;
const mix = (a, b, e) => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];

// De stand van een shot op u (0 tot 1), lokaal aan de set.
export function poseOf(name, u = 0) {
  const s = SHOTS[name] || SHOTS.wide;
  const e = ease(u);
  const p = mix(s.from, s.to, e), l = mix(s.look, s.lookTo, e);
  return { position: { x: p[0], y: p[1], z: p[2] }, lookAt: { x: l[0], y: l[1], z: l[2] }, fov: lerp(s.fov, s.fovTo, e) };
}

// Welke stand bij welke regel: de sprekers komen uit het script (h16-oudwoude): Aaltje opent wijd, de twee oma's en de rest als
// groep, Jelle apart, de drie herinneringen van Beppe als montage (boom, bordje, de handen), Tessa en Tammo op de handen.
// lines: [{ speaker, manner? }]; geeft een shotnaam per regel.
export function shotNames(lines) {
  const montage = ['tree', 'sign', 'hands'];
  let m = 0;
  return (Array.isArray(lines) ? lines : []).map((l, k) => {
    const s = String((l && l.speaker) || '');
    if (/Beppe/i.test(s)) return montage[Math.min(m++, montage.length - 1)];
    if (/Jelle/i.test(s)) return 'jelle';
    if (/Aaltje/i.test(s)) return k === 0 ? 'wide' : 'group';
    if (/Tammo/i.test(s)) return 'out';
    if (/Tessa/i.test(s)) return 'hands';
    return 'group';
  });
}

// De vaste blokken van de set (voor de camerakeuring en de bouw): rechthoeken [x0, y0, x1, y1] en hun hoogte.
export function blockers() {
  const { wall, church, tree, stone, sign } = SET;
  const h = wall.t / 2;
  const out = [
    { id: 'muur-w', box: [wall.x0, wall.y - h, wall.gate[0], wall.y + h], h: wall.h },
    { id: 'muur-o', box: [wall.gate[1], wall.y - h, wall.x1, wall.y + h], h: wall.h },
    { id: 'kerk', box: [church.x - church.w / 2, church.y - church.d / 2, church.x + church.w / 2, church.y + church.d / 2], h: church.h + church.roof },
    { id: 'boom', box: [tree.x - tree.trunkR - 0.1, tree.y - tree.trunkR - 0.1, tree.x + tree.trunkR + 0.1, tree.y + tree.trunkR + 0.1], h: tree.h },
    { id: 'steen', box: [stone.x - stone.w / 2, stone.y - stone.d / 2, stone.x + stone.w / 2, stone.y + stone.d / 2], h: stone.h },
    { id: 'bord', box: [sign.x - sign.w / 2, sign.y - 0.1, sign.x + sign.w / 2, sign.y + 0.1], h: sign.z + sign.h / 2 },
  ];
  for (const [k, c] of Object.entries(CAST)) out.push({ id: 'figuur:' + k, box: [c.x - 0.3, c.y - 0.3, c.x + 0.3, c.y + 0.3], h: 1.9 });
  return out;
}

// Ligt punt p (set-lokaal) in een blok? Een camera in een blok zit in een muur of een figuur.
export function insideBlock(p, blocks = blockers()) {
  return blocks.find((b) => p.x >= b.box[0] && p.x <= b.box[2] && p.y >= b.box[1] && p.y <= b.box[3] && p.z <= b.h) || null;
}
