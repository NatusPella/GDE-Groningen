// Het radiowiel (30-11, de eigenaar: "een radiowiel zoals in GTA, met een duidelijke hint in de HUD hoe je die opent"): de pure regels,
// node-veilig (geen DOM, geen opslag, geen audio). Een cirkel met alle te kiezen zenders als vakken rondom, een vak 'Uit', de gekozen
// zender in het midden met wat er nu draait. actionradial.js houdt de stand (openen, kiezen, bevestigen), actionradialui.js tekent het met
// radiowielview.js, radio.js opent het en radiowielhint.js toont de hint in de HUD. scripts/radiowiel_test.mjs loopt alles in node.
// Alleen zenders die echt te kiezen zijn staan in het wiel (geen Binnenkort-vak: besluit eigenaar 30-11). Alle namen zijn verzonnen.

export const OFF_ID = '__uit';
// de dode zone van de stick (0 tot 1) en van de muis (de straal van het midden gedeeld door die van het wiel)
export const STICK_DEAD = 0.5;
export const MOUSE_DEAD = 0.42;
export const MAX_SEGMENTS = 14;

// Welk vak ligt in deze richting? (x, y) zoals een stick of een muis vanaf het midden: x naar rechts, y omlaag. Vak 0 staat bovenaan, de rest
// loopt met de klok mee. Binnen de dode zone: -1 (er verandert niets).
export function angleToSegment(x, y, n, dead = STICK_DEAD) {
  if (!(n > 0) || !Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) < dead) return -1;
  let ang = Math.atan2(x, -y);
  if (ang < 0) ang += Math.PI * 2;
  return Math.round(ang / (Math.PI * 2 / n)) % n;
}

// Het wiel met de muis terwijl de muis gevangen is (pointer lock: de cursor staat stil, alleen de beweging telt, #1518): een onzichtbare
// cursor start in het midden en volgt de beweging; buiten de straal blijft hij op de rand. Geeft de nieuwe stand (x naar rechts, y omlaag,
// in wielstralen: 1 is de rand) voor angleToSegment / radialAim.
export const POINTER_RADIUS_PX = 130;
export function wheelPointerStep(v, dx, dy, radiusPx = POINTER_RADIUS_PX) {
  let x = (v && Number.isFinite(v.x) ? v.x : 0) + (Number.isFinite(dx) ? dx : 0) / radiusPx;
  let y = (v && Number.isFinite(v.y) ? v.y : 0) + (Number.isFinite(dy) ? dy : 0) / radiusPx;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

// De vakken uit de zenderlijst van radio.js (channelList: { id, name, dj, sub, status, icon, frequency }). Alleen een zender met status 'open'
// komt erin. Het laatste vak is Uit.
export function segmentsFromList(list, { currentId = null, on = true } = {}) {
  const items = [];
  for (const z of list || []) {
    if (!z || z.status !== 'open') continue;
    if (items.length >= MAX_SEGMENTS - 1) break;
    items.push({
      id: 'zender-' + z.id, radio: z.id, label: z.name, dj: z.dj || '', sub: z.sub || '', freq: z.frequency ? `${z.frequency} FM` : '',
      icon: z.icon || 'muziek', disabled: false, active: !!on && z.id === currentId,
    });
  }
  items.push({ id: 'zender-uit', radio: OFF_ID, label: 'Uit', dj: '', sub: 'Even stilte', freq: '', icon: 'geluid_uit', disabled: false, active: !on });
  return items;
}

// De pagina's voor actionradial.js openRadialPages.
export const wheelPages = (list, opts = {}) => [{ id: 'zenders', title: 'Radio', layout: 'wiel', items: segmentsFromList(list, opts) }];

// Het vak waar het wiel op opent: de huidige zender (of Uit), anders het eerste.
export function startSegment(items) {
  const i = (items || []).findIndex((it) => it.active);
  return i >= 0 ? i : (items || []).length ? 0 : -1;
}

// Wat een gekozen vak doet: { type: 'uit' } | { type: 'zender', channel } | null.
export function segmentResult(it) {
  if (!it || it.disabled || typeof it.radio !== 'string') return null;
  return it.radio === OFF_ID ? { type: 'uit' } : { type: 'zender', channel: it.radio };
}

// Eén stap met pijlen of de D-pad: rechts en omlaag naar het volgende vak, links en omhoog naar het vorige; rond.
export function stepSegment(sel, dir, n) {
  if (!(n > 0)) return -1;
  const fwd = dir === 'right' || dir === 'down';
  if (sel < 0 || sel >= n) return fwd ? 0 : n - 1;
  return (sel + (fwd ? 1 : -1) + n) % n;
}

// Loslaten bevestigt (zoals GTA), maar alleen als je iets anders koos: wie het wiel opent en de toets loslaat zonder te kiezen laat de radio
// zoals hij is (anders zette een korte houd-en-laat-los een uitgezette radio aan).
export function releaseDecision({ moved = false, sel = -1, count = 0 } = {}) {
  return moved && sel >= 0 && sel < count ? 'choose' : 'close';
}

// --- de tekst in het midden ---------------------------------------------------------------------------------------------------------------
// now: { kind: 'muziek' | 'praatje' | 'reclame' | 'uit' | 'stil', title, artist } (radio.js radioNowInfo).
export function nowLabel(now) {
  if (!now) return '';
  if (now.kind === 'praatje') return 'Praatje';
  if (now.kind === 'reclame') return 'Reclame';
  if (now.kind === 'uit') return 'Radio uit';
  if (now.kind === 'muziek' && now.title) return now.artist ? `${now.title} · ${now.artist}` : now.title;
  return 'Even stilte';
}

// De drie regels in het midden voor het gekozen vak. Wat er draait staat er alleen bij de zender die nu speelt: een andere zender laat zijn
// DJ en zijn omschrijving zien.
export function centerInfo(item, now) {
  if (!item) return { title: 'Radio', line1: 'Kies een zender', line2: '' };
  if (item.radio === OFF_ID) return { title: 'Radio uit', line1: 'Even stilte', line2: item.active ? '' : 'Laat los om uit te zetten' };
  return { title: item.label, line1: [item.freq, item.dj].filter(Boolean).join(' · '), line2: item.active ? nowLabel(now) : item.sub };
}

// --- de meetkunde van het wiel (voor radiowielview.js en de test) -------------------------------------------------------------------------
const pt = (cx, cy, r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
const f = (v) => Math.round(v * 10) / 10;

// Per vak: de ringvorm (path) en het midden voor het label en het icoon. Vak i staat op hoek i * 2π / n.
export function wheelGeometry(n, { cx = 300, cy = 300, r0 = 128, r1 = 290, gap = 0.014 } = {}) {
  const out = [];
  const step = Math.PI * 2 / Math.max(1, n);
  const rm = (r0 + r1) / 2;
  for (let i = 0; i < n; i++) {
    const mid = step * i;
    let path;
    if (n < 2) {
      path = `M${f(cx)} ${f(cy - r1)}A${r1} ${r1} 0 1 1 ${f(cx)} ${f(cy + r1)}A${r1} ${r1} 0 1 1 ${f(cx)} ${f(cy - r1)}ZM${f(cx)} ${f(cy - r0)}A${r0} ${r0} 0 1 0 ${f(cx)} ${f(cy + r0)}A${r0} ${r0} 0 1 0 ${f(cx)} ${f(cy - r0)}Z`;
    } else {
      const a0 = mid - step / 2 + gap, a1 = mid + step / 2 - gap;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const [x0, y0] = pt(cx, cy, r1, a0), [x1, y1] = pt(cx, cy, r1, a1), [x2, y2] = pt(cx, cy, r0, a1), [x3, y3] = pt(cx, cy, r0, a0);
      path = `M${f(x0)} ${f(y0)}A${r1} ${r1} 0 ${large} 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r0} ${r0} 0 ${large} 0 ${f(x3)} ${f(y3)}Z`;
    }
    const [lx, ly] = pt(cx, cy, rm, mid);
    out.push({ i, path, lx: f(lx), ly: f(ly), arc: f(rm * step) });
  }
  return out;
}

// --- de hint in de HUD: hoe open je het wiel? ---------------------------------------------------------------------------------------------
// De eerste HINT_STRONG keer dat de speler een radio-moment meemaakt (instappen, of het eerste moment te voet) is de hint groot en opvallend
// (HINT_STRONG_S seconden), daarna een kleine chip zolang de speler in een voertuig zit, tot hij het wiel één keer opende: dan is de hint weg.
// De tellers staan in de bestaande lijst gde-hints-gezien (hintkit.js, ids w-radiowiel-1 tot -3 en w-radiowiel-gebruikt): geen nieuwe sleutel.
export const HINT_STRONG = 3;
export const HINT_STRONG_S = 9;
export const HINT_IDS = Object.freeze({ shows: ['w-radiowiel-1', 'w-radiowiel-2', 'w-radiowiel-3'], used: 'w-radiowiel-gebruikt' });
const asSet = (seen) => (seen instanceof Set ? seen : new Set(seen || []));

// Geeft { shows (hoe vaak groot getoond), used }.
export const hintProgress = (seen) => ({ shows: HINT_IDS.shows.filter((id) => asSet(seen).has(id)).length, used: asSet(seen).has(HINT_IDS.used) });

// Het id dat bij de volgende grote vertoning hoort, of null als alle drie geweest zijn.
export const nextShowId = (seen) => HINT_IDS.shows.find((id) => !asSet(seen).has(id)) || null;

// De regel per apparaat. {N} wordt door glyphs.js op een controller de juiste knop (D-pad omhoog te voet, anders Overzicht); routeViaWheel:
// geen eigen knop, het acties-wiel is de weg (radiocontrol.js radioPaths): dan "Houd {N} vast, kies Radio".
export function hintText(device, { routeViaWheel = false } = {}) {
  if (device === 'touch') return 'Tik hier: radiowiel';
  if (device === 'pad' && routeViaWheel) return 'Houd {N} vast, kies Radio';
  return 'Houd {N} vast: radiowiel';
}

// De stand van de hint nu: null of { mode: 'groot' | 'klein', device, text }.
// st: { enabled (Toetshints en Uitleg aan), blocked (menu, filmpje, wiel open, pauze, passagier), inVehicle, strongLeft (s die de grote
// vertoning nog loopt, 0 = geen), device, routeViaWheel }; seen: de gezien-lijst.
export function hintPlan(st, seen) {
  if (!st || !st.enabled || st.blocked) return null;
  const p = hintProgress(seen);
  if (p.used) return null;
  const text = hintText(st.device, { routeViaWheel: !!st.routeViaWheel });
  if (st.strongLeft > 0) return { mode: 'groot', device: st.device, text };
  // alle grote vertoningen geweest: een kleine chip, alleen in een voertuig (te voet blijft het scherm leeg)
  if (p.shows >= HINT_STRONG && st.inVehicle) return { mode: 'klein', device: st.device, text };
  return null;
}

// Begint er nu een grote vertoning? Op een radio-moment (net ingestapt, of het eerste moment te voet) en zolang er nog een van de drie over is.
// Geeft het id dat daarbij hoort, of null.
export function hintShouldStart(st, seen) {
  if (!st || !st.enabled || st.blocked || !st.moment) return null;
  const p = hintProgress(seen);
  return p.used || p.shows >= HINT_STRONG ? null : nextShowId(seen);
}
