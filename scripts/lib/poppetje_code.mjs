// De codes van docs/kleding-poppetje.html (#1151): de outfit-code is die van het spel (clothing.js encodeOutfit en decodeOutfit: kleding, haar en lichaamsvorm); de volledige code van de
// pagina zet daar geslacht, leeftijd, huid, zaad, gezicht en lengte voor. Zonder import: de pagina en de test geven de spelmodules mee (G = { C: clothing, CH: clothinghair, M: modularpeople }).
// Zo kan de test dezelfde code tegen de module van de repo en tegen de module uit de pagina laten lopen (rondreis in beide richtingen).

// de acht huidtinten van het spel (modularlooks.js TONES), als palet van de pagina
export const TONES = [0xf1cfae, 0xe8c09a, 0xe0b48a, 0xd9a47a, 0xcb946a, 0xb07c54, 0x8f5f3e, 0x6e4a32];

// leeftijd in de code: s student, v volwassene, o bejaarde (de oude codes kenden alleen v en o: ze blijven kloppen)
export const AGE_CHAR = { student: 's', volwassen: 'v', bejaard: 'o' }, CHAR_AGE = { s: 'student', v: 'volwassen', o: 'bejaard' };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// De kleding van de pagina (slot -> stuk, plus haar en lichaam) als worn-lijst zoals het spel hem kent.
export function wornOf(S) {
  const w = { ...S.worn };
  if (S.hairStyle) w.hair = `${S.hairStyle}.${S.hairColor}`;
  if (S.body && S.body !== 'gemiddeld') w.body = S.body;
  return w;
}
export const outfitCode = (G, S) => G.C.encodeOutfit(wornOf(S));

// 'p1.<m|v><v|o>.<huid>.<zaad>.<gezicht>.<lengte>.<outfit-code>'
export function fullCode(G, S) {
  const ti = TONES.indexOf(S.skin);
  return `p1.${S.female ? 'v' : 'm'}${AGE_CHAR[S.age] || 'v'}.${ti >= 0 ? ti : S.skin.toString(36)}.${S.seed.toString(36)}.${Math.max(0, G.M.MOODS.indexOf(S.mood)).toString(36)}.${Math.round(S.height * 100)}.${outfitCode(G, S)}`;
}

// Leest een outfit-code (k3...) of een volledige code (p1...). Geeft { ok, patch, worn } met patch = de velden van de toestand die de code zet, of { ok: false, error }.
export function decodeAny(G, text) {
  text = String(text || '').trim();
  let worn = null;
  const patch = {};
  if (text.startsWith('p1.')) {
    const parts = text.split('.');
    if (parts.length < 7 || parts[1].length < 2) return { ok: false, error: 'Onbekende code' };
    patch.female = parts[1][0] === 'v'; patch.age = CHAR_AGE[parts[1][1]] || 'volwassen';
    const sk = parts[2];
    patch.skin = /^\d$/.test(sk) && TONES[+sk] ? TONES[+sk] : parseInt(sk, 36) || TONES[3];
    patch.seed = clamp(parseInt(parts[3], 36) || 5, 1, 99);
    patch.mood = G.M.MOODS[parseInt(parts[4], 36)] || 'neutraal';
    patch.height = clamp((+parts[5] || 100) / 100, 0.92, 1.08);
    worn = G.C.decodeOutfit(parts.slice(6).join('.'));
  } else worn = G.C.decodeOutfit(text);
  if (!worn) return { ok: false, error: 'Geen kleding in deze code' };
  const w = { ...worn };
  if (w.hair) { const p = G.CH.parseHair(w.hair); if (p) { patch.hairStyle = p.style; patch.hairColor = p.color; } delete w.hair; }
  patch.body = w.body && G.CH.BODY_TYPES[w.body] ? w.body : 'gemiddeld'; delete w.body;
  return { ok: true, patch, worn: w };
}
