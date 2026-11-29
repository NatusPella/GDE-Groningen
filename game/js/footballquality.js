// Vaste caps per kwaliteitsstand voor het voetbalbeeld (29-11): puur, geen DOM en geen THREE (scripts/footballquality_test.mjs). Alles wat extra is bovenop de sim (deeltjes, spoor,
// confetti, scheidsrechter, assistenten, reservespelers, camera-standaarden) heeft hier een vast maximum per stand van Instellingen (laag, middel, hoog), en verminderde beweging
// zet bewegende effecten uit. Ook de niveaus van detail per speler: wie ver van de camera staat, krijgt zijn animatie minder vaak bijgewerkt (de houding blijft zichtbaar goed).

export const QUALITY = Object.freeze({
  laag: Object.freeze({ fx: 40, dust: 14, grass: 8, confetti: 30, trail: 0, officials: 1, subs: 0, standCams: 0, flags: 4, sprites: 2, strideNear: 14, strideFar: 30, netSegs: 4 }),
  middel: Object.freeze({ fx: 96, dust: 32, grass: 20, confetti: 70, trail: 8, officials: 3, subs: 2, standCams: 1, flags: 4, sprites: 3, strideNear: 20, strideFar: 40, netSegs: 6 }),
  hoog: Object.freeze({ fx: 180, dust: 56, grass: 36, confetti: 120, trail: 12, officials: 3, subs: 4, standCams: 2, flags: 4, sprites: 4, strideNear: 28, strideFar: 56, netSegs: 8 }),
});
export const quality = (name) => QUALITY[name] || QUALITY.hoog;
// Verminderde beweging: geen deeltjes die rondvliegen, geen spoor; wel vaste dingen (borden, vlaggen, banken).
export const withMotion = (q, reduced) => (reduced ? { ...q, fx: 0, dust: 0, grass: 0, confetti: 0, trail: 0 } : q);

// Het niveau van detail van een speler op afstand d (m) van de camera: 0 = elke frame, 1 = om de tweede, 2 = om de vierde; hoger niveau = ook de bijsturing van de botten weg.
export function lodLevel(d, q) {
  return d < q.strideNear ? 0 : d < q.strideFar ? 1 : 2;
}
// Werkt deze speler op dit frame bij? De spelers worden verspreid over de frames (index) zodat niet alles tegelijk gebeurt.
export function updatesNow(level, index, frame) {
  return level === 0 ? true : level === 1 ? ((frame + index) & 1) === 0 : ((frame + index) & 3) === 0;
}
// Het hoogste aantal deeltjes dat tegelijk mag leven voor een bron.
export const cap = (q, kind) => (q && q[kind] > 0 ? q[kind] | 0 : 0);
