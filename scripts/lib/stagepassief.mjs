// Passief of actief: de telling van de verhaal-scorekaart (docs/kwaliteit-0.70/verhaal.md, "67% passief") als één pure regel, zodat een
// volgende telling dezelfde maat gebruikt (G17, #1460). Passief zijn goto, hold, scene en board ("ga naar de marker en wacht"), behalve als
// de stap of de missie er spel aan hangt (missions.js updateStage, verhaal-types.md "De gereedschapskist"):
//   goto  `watch` (camera's en bewakers), `limit` (een eigen klok), `pursuer` (een achtervolger), `mud` (modder), `post`/`distract` (bewakers)
//   hold  `fireworks` (knallen die je omgooien en tijd kosten)
//   def   `eggs` { from }: vanaf stap `from` breekbare lading (hard remmen of een klap kost); geldt voor goto en hold vanaf die stap
// De eerste telling (.scr/defsana.mjs, nooit in git) telde deze vlaggen niet mee: M09 stond op 100% passief terwijl het eieren rijdt.
export const PASSIEVE_SOORTEN = new Set(['goto', 'hold', 'scene', 'board']);
export const ACTIEVE_VLAGGEN = { goto: ['watch', 'limit', 'pursuer', 'mud', 'post', 'distract'], hold: ['fireworks'] };

const heeft = (o, k) => o && o[k] != null && o[k] !== false && !(typeof o[k] === 'number' && !(o[k] > 0));

// Waarom een stap actief is (de vlag), of null als hij passief is. Een stap die geen passieve soort is, is altijd actief ('soort').
export function actiefDoor(stage, def = null, index = -1) {
  if (!stage || !PASSIEVE_SOORTEN.has(stage.kind)) return 'soort';
  for (const k of ACTIEVE_VLAGGEN[stage.kind] || []) if (heeft(stage, k)) return k;
  if (def && def.eggs && (stage.kind === 'goto' || stage.kind === 'hold') && index >= (def.eggs.from | 0)) return 'eggs';
  return null;
}
export const isPassief = (stage, def = null, index = -1) => actiefDoor(stage, def, index) === null;

// De telling voor één missie: { stages, passief, aandeel, vlaggen: { vlag: aantal } }.
export function tel(def) {
  const stages = Array.isArray(def && def.stages) ? def.stages : [];
  const vlaggen = {};
  let passief = 0;
  stages.forEach((s, i) => {
    const r = actiefDoor(s, def, i);
    if (r === null) passief++;
    else if (r !== 'soort') vlaggen[r] = (vlaggen[r] || 0) + 1;
  });
  return { stages: stages.length, passief, aandeel: stages.length ? passief / stages.length : 0, vlaggen };
}
