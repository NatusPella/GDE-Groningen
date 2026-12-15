// Ritme van een cutscene (#1658): heeft de scène adem? Drie structuurregels op de regeltijden, alle drie 'nit' (smaak is geen
// blokkade): ondertitels die als een blok van drie of meer regels in beeld staan, een scène zonder één stilte tussen twee beurten
// en een einde dat een harde stop is vlak na het laatste woord. Puur, zonder game of wereld; geeft [{ regel, bericht, t?, regelNr? }].

export const RITME_REGELS = {
  'CS-T12': { titel: 'Ondertitelblok', uitleg: 'Een ondertitel past op hooguit twee regels in beeld; drie of meer regels is een blok tekst. Splits de beurt of kort hem in.' },
  'CS-T13': { titel: 'Geen stilte in de scène', uitleg: 'Een scène van acht of meer beurten heeft minstens één stilte van een derde seconde tussen twee beurten, zodat een grap kan landen.' },
  'CS-T14': { titel: 'Harde stop aan het einde', uitleg: 'Na het laatste woord blijft het beeld minstens 0,8 s staan; een einde 0,4 s na de laatste klank is een knip.' },
};

export const RITME_DREMPELS = {
  tekensPerRegel: 62,      // geschat: de filmondertitel is ca. 920 px breed bij 26 px lettergrootte; 62 is ruim voor ui 1,25 en de sprekernaam
  maxOndertitelRegels: 2,
  stilteMinRegels: 8,      // pas vanaf acht beurten verwachten we een stilte
  stilteSeconden: 0.35,
  eindMinRegels: 3,
  eindSeconden: 0.8,
};

const OFF = /^(app-stil)/;

// Hoeveel ondertitelregels een beurt in beeld inneemt (sprekernaam en dubbele punt tellen mee).
export function ondertitelRegels(l, D = RITME_DREMPELS) {
  const tekens = String(l.text || '').length + (l.speaker ? String(l.speaker).length + 2 : 0);
  return Math.ceil(tekens / D.tekensPerRegel);
}

export function checkRitme(unit) {
  const out = [];
  const D = RITME_DREMPELS;
  const regels = (unit.lines || []).filter((l) => !OFF.test(l.channel || ''));
  regels.forEach((l, i) => {
    const n = ondertitelRegels(l, D);
    if (n > D.maxOndertitelRegels) out.push({ regel: 'CS-T12', bericht: `regel ${i} wordt een blok van ${n} ondertitelregels (${String(l.text).length} tekens; max ${D.maxOndertitelRegels} regels)`, regelNr: i, t: l.at });
  });
  // de tijden van een kale scriptscène zijn geschat (leestijd plus een tiende): alleen geregisseerde scènes zeggen iets over adem en einde
  if (unit.kind !== 'staged' || !unit.scene) return out;
  if (regels.length >= D.stilteMinRegels) {
    let gat = false;
    for (let i = 0; i < regels.length - 1; i++) if (regels[i + 1].at - (regels[i].at + regels[i].dur) >= D.stilteSeconden) { gat = true; break; }
    if (!gat) out.push({ regel: 'CS-T13', bericht: `${regels.length} beurten achter elkaar zonder stilte van ${D.stilteSeconden} s` });
  }
  if (regels.length >= D.eindMinRegels && Number.isFinite(unit.duration)) {
    const laatste = regels[regels.length - 1];
    const rest = unit.duration - (laatste.at + laatste.dur);
    if (rest < D.eindSeconden) out.push({ regel: 'CS-T14', bericht: `het beeld stopt ${Math.max(0, rest).toFixed(1)} s na het laatste woord (min ${D.eindSeconden} s)`, t: laatste.at + laatste.dur });
  }
  return out;
}
