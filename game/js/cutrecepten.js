// Camerarecepten (#1659): kleine, met naam te noemen ingrepen boven op de automatische dekking van een scène (cutscenes_akte1.js
// missionScene, spec.recepten). Elk recept is per scène gekozen en in beeld beoordeeld; een scène zonder `recepten` blijft zoals hij was.
//   { soort: 'samen', on, met, dt? }        een snede midden in regel `on` naar een tweeshot van opzij: de spreker blijft in beeld en je
//                                           ziet tegelijk hoe `met` het opneemt, aan dezelfde kant van de as als de over-de-schoudershots
//   { soort: 'totaal', on, dt?, from, to, look?, fov? }  een totaalshot: ver en ruim (brandpunt boven de 50), de plek en iedereen erin; niet te hoog, anders staat een gevel in de weg
//   { soort: 'stap', on, wie, naar, dt?, speed? }  blocking: `wie` loopt tijdens regel `on` naar `naar` [f, s] (naar de ander toe of weg)
// Een reactieshot met alleen de luisteraar zit er bewust niet in: de regels volgen elkaar zonder stilte en de regieregel CS-C16 staat
// zo'n shot niet toe terwijl iemand praat.
// Puur: geen three.js, geen wereld. Samen spelen: de scène is data; wie meekijkt ziet dezelfde shots.
export const RECEPT_SOORTEN = ['samen', 'totaal', 'stap'];
export const RECEPT_MIN = 1.2;   // s: geen shot korter dan dit
const SAMEN_HOLD = 2.4;          // s: zo lang (ongeveer) staat het tweeshot voor het einde van de regel

const r2 = (n) => Math.round(n * 100) / 100;

// De camera van een tweeshot: opzij van het midden tussen spreker en luisteraar, aan de kant waar de over-de-schoudershots staan.
export function samenShot(actors, spreker, met, { dist, h = 1.62, fov = 36 } = {}) {
  const [af, as] = actors[spreker].at, [bf, bs] = actors[met].at;
  const len = Math.hypot(af - bf, as - bs) || 1, uf = (af - bf) / len, us = (as - bs) / len;
  const teken = [spreker, met].sort()[0] === spreker ? 1 : -1;
  const d = dist ?? Math.max(2.8, len * 1.7);
  return { shot: 'cut', at: [r2((af + bf) / 2 - us * teken * d), r2((as + bs) / 2 + uf * teken * d), h], look: `mid:${spreker},${met}@1.45`, fov };
}

// shots en cues worden aangevuld. ctx: { lines, tspec(i, dt), tijd(t) (seconden van 'L<n>+x'), resolveOn(on), speakerActor(naam), actors }
// -> een lijst van redenen waarom een recept niet is toegepast (voor de tests)
export function pasRecepten(recepten, shots, cues, ctx) {
  const { lines, tspec, tijd, resolveOn, speakerActor, actors } = ctx;
  const niet = [];
  for (const r of recepten || []) {
    const i = resolveOn(r.on);
    if (i == null || i < 0 || !lines[i]) { niet.push(`${r.soort}: regel niet gevonden`); continue; }
    const l = lines[i];
    if (r.soort === 'stap') {
      if (!actors[r.wie]) { niet.push(`stap: onbekende figuur ${r.wie}`); continue; }
      cues.push({ t: tspec(i, r.dt ?? 0.3), actor: r.wie, walk: [r.naar], speed: r.speed ?? 0.7 });
      continue;
    }
    let dt, shot;
    if (r.soort === 'samen') {
      const spreker = speakerActor(l.speaker);
      if (!spreker || !actors[r.met] || r.met === spreker) { niet.push(`samen: geen spreker en luisteraar op regel ${i}`); continue; }
      dt = r.dt ?? r2(Math.max(RECEPT_MIN, l.dur - SAMEN_HOLD));
      shot = samenShot(actors, spreker, r.met, r);
    } else if (r.soort === 'totaal') {
      dt = r.dt ?? 0;
      shot = { shot: 'dolly', from: r.from, to: r.to, look: r.look || 'mid:tammo,tessa@1.1', fov: r.fov ?? 54 };
    } else { niet.push(`onbekend recept ${r.soort}`); continue; }
    const at = l.at + dt;
    // het vorige shot blijft minstens RECEPT_MIN staan; wat binnen RECEPT_MIN na de snede begon, maakt plaats
    const eerder = shots.filter((s) => tijd(s.t) < at - 0.01).reduce((m, s) => Math.max(m, tijd(s.t)), 0);
    if (at - eerder < RECEPT_MIN - 0.01 && at > 0.05) { niet.push(`${r.soort} op regel ${i}: te kort na de vorige snede`); continue; }
    for (const s of shots.filter((q) => tijd(q.t) >= at - 0.01 && tijd(q.t) < at + RECEPT_MIN)) shots.splice(shots.indexOf(s), 1);
    shots.push({ t: tspec(i, dt), ...shot });
    shots.sort((a, b) => tijd(a.t) - tijd(b.t));
  }
  return niet;
}
