// Dekking van een cutscene (#1659): kijkt of een gesprek gefilmd lijkt door iemand die kijkt. Vijf structuurregels op de
// shotlijst, allemaal 'nit' (smaak is geen blokkade): te veel over-de-schouder, altijd dezelfde maat, snedes alleen op een
// regelbegin, geen totaalshot en geen reactiebeeld. Puur; de hulpfuncties van de linter komen mee als `h`, zodat dit bestand de
// linter niet hoeft te importeren (geen kring). Geeft [{ regel, bericht }].

export const DEKKING_REGELS = {
  'CS-C18': { titel: 'Alleen over de schouder', uitleg: 'Meer dan de helft van de shots is over-de-schouder: wissel met een totaalshot, een close of een reactie.' },
  'CS-C19': { titel: 'Altijd dezelfde maat', uitleg: 'Vijf of meer shots met bijna dezelfde lens (hooguit 4 graden verschil): geen variatie in kader.' },
  'CS-C20': { titel: 'Elke snede op een regelbegin', uitleg: 'Bijna elke snede valt precies op het begin van een regel: knip ook eens op een reactie of midden in een beurt.' },
  'CS-C21': { titel: 'Geen totaalshot', uitleg: 'Een scène met twee of meer figuren en vier of meer shots heeft geen enkel totaalshot: de kijker ziet de plek niet.' },
  'CS-C22': { titel: 'Geen reactiebeeld', uitleg: 'Een gesprek van zes of meer regels met twee sprekers heeft geen reactie- of insertshot.' },
};

export const DEKKING_DREMPELS = { minShots: 4, otsAandeel: 0.5, maatMinShots: 5, maatSpreiding: 4, snedeMin: 5, snedeAandeel: 0.9, snedeMarge: 0.35, gesprekMinRegels: 6 };

export function checkDekking(unit, h) {
  const out = [];
  const D = DEKKING_DREMPELS;
  const def = unit && unit.def;
  if (!def || !unit.scene) return out;
  const shots = def.shots || [];
  const regels = (unit.lines || []).filter((l) => !(l.channel && /^(radio|telefoon|app|voicemail|livestream)/.test(l.channel)));
  if (shots.length >= D.minShots) {
    const ots = shots.filter((s) => s.shot === 'ots').length;
    if (ots / shots.length > D.otsAandeel) out.push({ regel: 'CS-C18', bericht: `${ots} van de ${shots.length} shots zijn over-de-schouder` });
  }
  const fovs = shots.map((s) => s.fov).filter((f) => Number.isFinite(f));
  if (shots.length >= D.maatMinShots && fovs.length === shots.length && Math.max(...fovs) - Math.min(...fovs) <= D.maatSpreiding) {
    out.push({ regel: 'CS-C19', bericht: `${shots.length} shots met een lens tussen ${Math.min(...fovs)} en ${Math.max(...fovs)} graden` });
  }
  const sneden = shots.slice(1).map((s) => h.tijdVan(unit, s.t)).filter((t) => t != null);
  if (sneden.length >= D.snedeMin && regels.length) {
    const opBegin = sneden.filter((t) => regels.some((l) => Math.abs(t - l.at) <= D.snedeMarge)).length;
    if (opBegin / sneden.length >= D.snedeAandeel) out.push({ regel: 'CS-C20', bericht: `${opBegin} van de ${sneden.length} snedes vallen op een regelbegin` });
  }
  const sprekers = new Set(regels.map((l) => l.speaker));
  if (shots.length >= D.minShots && Object.keys(def.actors || {}).length >= 2) {
    const frames = h.sampleScene(unit);
    const types = h.shotsVan(frames).map((s) => h.shotType(s, shots[s.idx]));
    if (types.length && !types.includes('wide')) out.push({ regel: 'CS-C21', bericht: `${types.length} shots, geen enkel totaalshot` });
  }
  if (regels.length >= D.gesprekMinRegels && sprekers.size >= 2 && !shots.some((s) => s.shot === 'reaction' || s.shot === 'insert')) {
    out.push({ regel: 'CS-C22', bericht: `${regels.length} regels tussen ${sprekers.size} sprekers zonder reactie- of insertshot` });
  }
  return out;
}
