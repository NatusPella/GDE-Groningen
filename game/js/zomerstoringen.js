// Zomerse spoorstoringen (#1631, G13): altijd zomer, dus geen gladde rails of sneeuw maar hitte en een tak na een zomerse bui. Twee soorten op een lange etappe:
//  - 'hitte': de rails zetten uit; over een stuk van HITTE_LEN m geldt een snelheidsbeperking (HITTE_LIMIT). Te hard erdoor is een kleine veiligheidsfout (HITTE_PEN);
//  - 'tak': een tak ligt op het spoor; je stopt ervoor, de baanwachter ruimt hem in TAK_WAIT s op en dan mag je door. Erdoorheen rijden is een veiligheidsfout (TAK_PEN).
// Niemand raakt gewond: de tak is een tak (satire zonder leed), de straf is een puntenaftrek in de dienstscore zoals bij het sein en de overweg.
// Puur: geen THREE, DOM of klok. machinistrules.js roept planZomerstoringen aan bij het begin van een dienst (optie `zomer`) en stapZomerStoring per beeld.
// Samen spelen: de storing hoort bij de dienst van de machinist (zijn trein, zijn score); de crew rijdt mee en deelt de uitslag zoals bij het sein; niets in de opslag.
export const HITTE_LEN = 260, HITTE_LIMIT = 18, HITTE_PEN = 15;
const HITTE_NEAR = 220;       // 18 m/s is 65 km/u
export const TAK_WAIT = 6, TAK_PEN = 40;
const TAK_NEAR = 250, TAK_MAX_ROOD = 45;

// plan: de halten ({ s }) van de dienst; c: de plek van de trein; dir: +1 of -1. Zet om en om een hittestuk en een tak op de etappes langer dan 700 m,
// op 0,2 en 0,8 van de etappe (het sein en de overweg staan op 0,45 en 0,62, dus niets valt over elkaar). zaad: bepaalt waar de eerste soort begint.
export function planZomerstoringen(plan, c, dir, zaad = 0) {
  const out = [];
  let prev = c;
  plan.forEach((st) => {
    const d = Math.abs(st.s - prev);
    if (d > 700) {
      const kind = (out.length + (Math.abs(zaad | 0) % 2)) % 2 ? 'tak' : 'hitte';
      out.push({ kind, s: prev + dir * d * (kind === 'tak' ? 0.8 : 0.2), state: 'wacht', trigAt: 0, wait: 0, passed: false, bad: false, fast: false });
    }
    prev = st.s;
  });
  return out;
}

export const isZomerStoring = (g) => !!g && (g.kind === 'hitte' || g.kind === 'tak');

// Eén storing, één beeld. s = { nose, v, time, dt }; svc.dir de rijrichting. rem: de dienstrem (m/s2); fout(kind, straf, tekst): meldt de veiligheidsfout.
// Geeft { limit, tekst } (limit Infinity en tekst null als de storing niets doet).
export function stapZomerStoring(svc, g, s, ev, rem, fout) {
  if (g.passed) return { limit: Infinity, tekst: null };
  const to = (g.s - s.nose) * svc.dir;
  const dt = s.dt || 0;
  if (g.kind === 'tak') {
    if (g.state === 'wacht' && to < TAK_NEAR && to > 0) { g.state = 'tak'; g.trigAt = s.time; ev.push({ kind: 'tak-op-spoor', g }); }
    if (g.state === 'tak') {
      if (to < 90 && s.v < 1) g.wait += dt;
      if (g.wait >= TAK_WAIT || s.time - g.trigAt > TAK_MAX_ROOD) { g.state = 'vrij'; ev.push({ kind: 'tak-weg', g }); }
    }
    let limit = Infinity, tekst = null;
    if (g.state === 'tak') {
      limit = Math.sqrt(2 * rem * Math.max(0, to - 12));
      tekst = to < 90 && s.v < 1 ? `Tak op het spoor: de baanwachter ruimt hem, nog ${Math.max(0, Math.ceil(TAK_WAIT - g.wait))} s` : `Tak op het spoor, over ${Math.max(0, Math.round(to))} m: stop ervoor`;
    }
    if (to < -2) {
      g.passed = true;
      if (g.state === 'tak') { g.bad = true; fout('tak-genegeerd', TAK_PEN, 'Tak op het spoor genegeerd'); }
    }
    return { limit, tekst };
  }
  // hitte: een stuk van HITTE_LEN m na g.s
  if (g.state === 'wacht' && to < HITTE_NEAR && to > -HITTE_LEN) { g.state = 'actief'; ev.push({ kind: 'hitte-beperking', g }); }
  let limit = Infinity, tekst = null;
  if (g.state === 'actief') {
    limit = HITTE_LIMIT;
    tekst = to > 0 ? `Hitte: rails zetten uit, over ${Math.max(0, Math.round(to))} m max ${Math.round(HITTE_LIMIT * 3.6)} km/u` : `Hitte: nog ${Math.max(0, Math.round(HITTE_LEN + to))} m max ${Math.round(HITTE_LIMIT * 3.6)} km/u`;
    if (to < 0 && !g.fast && s.v > HITTE_LIMIT + 2) g.fast = true;
  }
  if (to < -HITTE_LEN) {
    g.passed = true;
    if (g.fast) { g.bad = true; fout('hitte-te-hard', HITTE_PEN, 'Te hard over het hete spoor'); }
    else if (g.state === 'actief') ev.push({ kind: 'hitte-voorbij', g });
  }
  return { limit, tekst };
}
