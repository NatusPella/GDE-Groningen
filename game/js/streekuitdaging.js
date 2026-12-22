// #835: één streekuitdaging op het Hogeland: met een voertuig van Warffum via Usquert naar
// Uithuizen, over de wierdenpaden. Puur: geen DOM, geen three en geen klok.
export const STREEKUITDAGING = {
  id: 'hogelandrit',
  naam: 'Hogelandrit',
  start: { x: -638.9, y: -19173.8, naam: 'Warffum, Pastorieweg' },
  checkpoints: [
    { x: 2779.1, y: -20401.5, naam: 'Usquert, kerk' },
    { x: 6946.3, y: -21282.8, naam: 'Uithuizen, station' },
  ],
  radius: 32,
  startRadius: 28,
  time: { goud: 180, zilver: 240, brons: 330 },
  beloning: 200,
};

export const checkpoints = () => STREEKUITDAGING.checkpoints.map((q) => ({ ...q }));
export const startpunt = () => ({ ...STREEKUITDAGING.start });
export const doelBij = (x, y, index) => {
  const q = STREEKUITDAGING.checkpoints[index];
  return q && Math.hypot(q.x - x, q.y - y) <= STREEKUITDAGING.radius;
};
export const startBij = (x, y) => Math.hypot(STREEKUITDAGING.start.x - x, STREEKUITDAGING.start.y - y) <= STREEKUITDAGING.startRadius;
export function medailleVoor(seconden) {
  const t = Number(seconden);
  if (!Number.isFinite(t)) return 0;
  if (t <= STREEKUITDAGING.time.goud) return 3;
  if (t <= STREEKUITDAGING.time.zilver) return 2;
  if (t <= STREEKUITDAGING.time.brons) return 1;
  return 0;
}

// G42 (kwaliteitsronde 0.70): de rit had geen klok in beeld, geen uitslag en geen eind. Een rit van langer dan
// een kwartier stopt (dan is er geen medaille meer te halen); de strook en de uitslag komen uit deze pure regels.
export const TIME_LIMIT_S = 900;
const MEDAL_NAME = ['', 'brons', 'zilver', 'goud'];
export const clock = (s) => {
  const t = Math.max(0, Math.floor(Number(s) || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

// De medaille die nog te halen is, met de tijd die er nog voor over is; null als ook brons voorbij is.
export function medalWithinReach(t) {
  const tijden = [[3, STREEKUITDAGING.time.goud], [2, STREEKUITDAGING.time.zilver], [1, STREEKUITDAGING.time.brons]];
  for (const [m, grens] of tijden) if (t <= grens) return { medal: m, naam: MEDAL_NAME[m], grens, over: grens - t };
  return null;
}

export const isOverTime = (t) => Number(t) >= TIME_LIMIT_S;

// Het model voor de gedeelde strook (simhud.js). run: { t, index }.
export function hogelandHudModel(run) {
  if (!run) return null;
  const etappes = STREEKUITDAGING.checkpoints;
  const stappen = [{ label: 'Warffum', icoon: 'vlag', stand: 'klaar' }, ...etappes.map((c, i) => ({ label: c.naam.split(',')[0], icoon: i === etappes.length - 1 ? 'vlag' : 'route', stand: i < run.index ? 'klaar' : i === run.index ? 'nu' : 'straks' }))];
  const doel = medalWithinReach(run.t);
  const meter = doel
    ? { pct: Math.max(0, Math.min(100, (doel.over / doel.grens) * 100)), naam: `Tijd voor ${doel.naam}`, label: `${doel.naam} nog ${clock(doel.over)}`, staat: doel.medal === 1 && doel.over <= 30 ? 'laag' : '', toon: true }
    : { pct: 0, naam: 'Tijd', label: 'Geen medaille meer', staat: 'laag', toon: true };
  const volgende = etappes[run.index];
  return {
    id: 'hogelandrit', titel: 'Hogelandrit', icoon: 'route', plek: 'Hogeland', stappen,
    primair: { icoon: 'tijd', waarde: clock(run.t), naam: 'Tijd' }, meter,
    cijfers: [{ label: 'Etappe', waarde: `${Math.min(run.index + 1, etappes.length)} van ${etappes.length}`, icoon: 'route' }],
    nu: volgende ? `Rij naar ${volgende.naam}: volg de vlag` : 'Finish!',
    slecht: !doel,
    hulp: '{BACKSPACE} stopt · {DELETE} vasthouden: opnieuw', // #1629
  };
}

// De uitslag (pure gegevens voor showBanner). prev: het oude record in seconden (of null).
export function hogelandResult(t, medal, geld, { prev = null } = {}) {
  const stats = [['Tijd', clock(t)]];
  if (medal) stats.push(['Medaille', MEDAL_NAME[medal]]);
  const beter = medal < 3 ? [[3, STREEKUITDAGING.time.goud], [2, STREEKUITDAGING.time.zilver], [1, STREEKUITDAGING.time.brons]].filter(([m]) => m > medal).pop() : null;
  if (beter) stats.push(['Volgende', `${MEDAL_NAME[beter[0]]} binnen ${clock(beter[1])}`]);
  if (prev == null || t < prev) stats.push(['Record', 'Nieuw!']);
  return {
    kind: medal ? 'pass' : 'fail',
    title: medal === 3 ? 'SNELSTE OP HET HOGELAND' : medal ? 'HOGELANDRIT GEREDEN' : 'TE LAAT IN UITHUIZEN',
    reason: medal ? `Van Warffum via Usquert naar Uithuizen in ${clock(t)}` : `Brons vraagt ${clock(STREEKUITDAGING.time.brons)}: neem de kortste weg over de wierden`,
    reward: geld || 0, stats,
  };
}
