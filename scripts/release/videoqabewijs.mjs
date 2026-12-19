// Releasegate-stap 'video-QA van de eerste 30 minuten' (#1302, docs/KWALITEITSMACHINE.md en docs/RELEASEGATE.md).
// De coördinator draait vóór een release `node scripts/videoqa/run.mjs --minuten=30` en laat de uitvoermap beoordelen met
// `node scripts/videoqa/gate_bewijs.mjs --map=<uitvoer> --schrijf=release/videoqa-bewijs.json --commit=<sha>`. Dat schrijft het
// bewijs PER COMMIT:
//   { "datum": "2026-12-19", "commit": "<sha>", "status": "akkoord" | "afgekeurd", "minuten": 30, "delen": 3, "kandidaten": 4, "rapport": "<pad>" }
// `release_gate.mjs --verify` toont deze stap. Wat NIET groen is, blokkeert: een afgekeurd bewijs voor deze commit is een
// echte vondst (zwart beeld, NaN, instorting). Ontbreekt het bewijs, hoort het bij een andere commit of is het ouder dan MAX_DAGEN,
// dan staat er een 'let op'-regel (de 30 minuten vragen Electron en speeltijd; zonder run is de stap nooit stil groen: de samenvatting zegt "ontbreekt").
// Met GDE_VIDEOQA_VERPLICHT=1 blokkeert ook een ontbrekend of verouderd bewijs. Puur: de CLI geeft de ingelezen JSON door.
export const VIDEOQA_FILE = 'release/videoqa-bewijs.json';
export const VIDEOQA_STATUS = ['akkoord', 'afgekeurd'];
export const MAX_DAGEN = 14;
export const MIN_MINUTEN = 30;

const dagen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// Maakt het bewijs uit het oordeel van beoordeelRun (gate_bewijs.mjs).
export function maakBewijs(oordeel, { commit, datum = new Date().toISOString().slice(0, 10), rapport = '' } = {}) {
  const c = (oordeel && oordeel.cijfers) || {};
  return { datum, commit: String(commit || ''), status: oordeel && oordeel.ok ? 'akkoord' : 'afgekeurd', minuten: c.minuten || 0, delen: c.delen || 0, kandidaten: c.kandidatenVoorHetOog || 0, redenen: oordeel && !oordeel.ok ? oordeel.redenen : undefined, rapport };
}

// -> { ok, blokkeert, problemen, waarschuwingen, samenvatting }
export function checkVideoQaBewijs(bewijs, { commit = '', vandaag = new Date().toISOString().slice(0, 10), verplicht = false } = {}) {
  const w = [], p = [];
  if (!bewijs || typeof bewijs !== 'object') {
    const t = `video-QA niet als gedraaid gemeld: ${VIDEOQA_FILE} ontbreekt (node scripts/videoqa/run.mjs --minuten=30, daarna gate_bewijs.mjs --schrijf=${VIDEOQA_FILE})`;
    return { ok: false, blokkeert: verplicht, problemen: verplicht ? [t] : [], waarschuwingen: verplicht ? [] : [t], samenvatting: `videoqa: ontbreekt (${verplicht ? 'blokkeert' : 'let op, blokkeert niet'})` };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(bewijs.datum || ''))) w.push(`${VIDEOQA_FILE}: datum ontbreekt of is geen JJJJ-MM-DD`);
  else if (bewijs.datum > vandaag) w.push(`${VIDEOQA_FILE}: datum ligt in de toekomst`);
  else if (dagen(bewijs.datum, vandaag) > MAX_DAGEN) w.push(`${VIDEOQA_FILE}: gedraaid op ${bewijs.datum}, ouder dan ${MAX_DAGEN} dagen: opnieuw draaien`);
  if (!VIDEOQA_STATUS.includes(bewijs.status)) w.push(`${VIDEOQA_FILE}: status "${bewijs.status}" moet "akkoord" of "afgekeurd" zijn`);
  if (commit && bewijs.commit && !String(commit).startsWith(String(bewijs.commit).slice(0, 10)) && !String(bewijs.commit).startsWith(String(commit).slice(0, 10))) w.push(`${VIDEOQA_FILE}: het bewijs is van commit ${String(bewijs.commit).slice(0, 10)}, niet van ${String(commit).slice(0, 10)}`);
  else if (commit && !bewijs.commit) w.push(`${VIDEOQA_FILE}: geen commit in het bewijs`);
  if (bewijs.status === 'akkoord' && !(Number(bewijs.minuten) >= MIN_MINUTEN - 0.02)) w.push(`${VIDEOQA_FILE}: akkoord met ${bewijs.minuten} minuten, het scenario vraagt ${MIN_MINUTEN}`);
  if (bewijs.status === 'afgekeurd') p.push(`video-QA afgekeurd voor ${String(bewijs.commit || '').slice(0, 10)}: ${(bewijs.redenen || ['zie het rapport']).join('; ')}`);
  const ok = w.length === 0 && p.length === 0;
  const blokkeert = p.length > 0 || (verplicht && w.length > 0);
  return { ok, blokkeert, problemen: blokkeert ? [...p, ...(verplicht ? w : [])] : p, waarschuwingen: blokkeert && verplicht ? [] : w, samenvatting: ok ? `videoqa: akkoord, ${bewijs.minuten} min, ${bewijs.datum}` : `videoqa: ${p.length ? 'AFGEKEURD' : 'let op'}${blokkeert ? ' (blokkeert)' : ' (blokkeert niet)'}` };
}
