// Elke geregisseerde scène past als scenepakket in het gastnet (coopcut.js CUT_MAX_CHARS) (#955 #956, #715):
// pose-clips en regiesjablonen zijn extra cues en shots in de definitie, dus ze tellen mee.
// G14 (#1460): gemeten in stukjes (elk één betrouwbaar bericht, door de echte codec) en met ruimte in de wachtrij van de gast:
// M16.outro had 43 stukjes van 800 tekens terwijl de rij er 32 vasthoudt, en kwam zo nooit aan.
//   node scripts/cutscenes_pakket_test.mjs
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../game/js/cutpreview.js';
import { cutPakket, cutPakketMaat, cutStukken, nieuwCutVerzamelaar, CUT_MAX_CHARS, CUT_MAX_CHUNKS, CUT_RIJ, CUT_RIJ_RUIMTE } from '../game/js/coopcut.js';
import { Reliable, T } from '../game/js/net/protocol.js';
import { encodeJson, decodeJson } from '../game/js/net/codec.js';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
const cat = buildCatalog({ script, npcSource }).filter((e) => e.scene && e.def);
const maten = [];
const rij = new Reliable();
ok(CUT_MAX_CHUNKS + CUT_RIJ_RUIMTE <= rij.maxPending && CUT_RIJ === rij.maxPending, `de stukjes van één scène plus ${CUT_RIJ_RUIMTE} andere berichten passen in de wachtrij van een gast (${rij.maxPending})`);
const MARGE = 4; // stukjes ruimte voor de grootste scène: een paar regels of cues erbij mag het net niet breken
const ECHTE_STEM = 'audio/voicelines/story/m16-outro-durk-012.ogg'; // de stemlijst van de gastheer (cutscenehost.js voices) telt mee
for (const e of cat) {
  const pak = cutPakket({ def: e.def, lines: e.lines, duration: e.duration, anchor: { x: 10.5, y: -4, facing: 1.2, z: 0 }, cine: { id: e.id, kicker: 'Deel 3 · Nazomer', title: 'Een titelkaart' }, voices: e.lines.map(() => ({ src: ECHTE_STEM })) });
  const m = cutPakketMaat(pak);
  maten.push([e.id, m.tekens, m.stukken]);
  ok(m.past && m.stukken <= CUT_MAX_CHUNKS - MARGE, `scène ${e.id} past in het net met ruimte (${m.stukken} van ${CUT_MAX_CHUNKS} stukjes, ${m.tekens} tekens)`);
}
maten.sort((a, b) => b[2] - a[2] || b[1] - a[1]);
// de grootste scènes echt door de codec en de verzamelaar van de gast: elk stuk is één bericht en de scène komt gelijk aan
for (const [id] of maten.slice(0, 3)) {
  const e = cat.find((q) => q.id === id);
  const pak = cutPakket({ def: e.def, lines: e.lines, duration: e.duration, anchor: { x: 1, y: 2, facing: 0, z: 0 }, cine: { id: e.id }, voices: e.lines.map(() => ({ src: ECHTE_STEM })) });
  const stukken = cutStukken(5, pak);
  let door = true; const v = nieuwCutVerzamelaar(); let uit = null;
  for (const s of stukken) { let b; try { b = decodeJson(encodeJson(T.EVENT, 1, 0, 0, s)).body; } catch (x) { door = false; continue; } uit = v.voegToe(b) || uit; }
  ok(door, `${id}: elk stuk past in één betrouwbaar bericht`);
  ok(uit && JSON.stringify(uit.def) === JSON.stringify(JSON.parse(JSON.stringify(e.def))), `${id}: de scène komt bij de gast gelijk aan`);
  const r = new Reliable(); let in_rij = 0; for (const s of stukken) if (r.send(s, 0, () => {})) in_rij++;
  ok(in_rij === stukken.length, `${id}: alle ${stukken.length} stukjes passen tegelijk in de wachtrij`);
}
console.log(`cutscenes_pakket_test: ${cat.length} scènes, grootste ${maten.slice(0, 3).map(([id, t, n]) => `${id}=${n} stukjes (${t} tekens)`).join(' ')}; max ${CUT_MAX_CHUNKS} stukjes, ${CUT_MAX_CHARS} tekens`);
if (fails) { console.log(`${fails} of ${n} checks FAILED`); process.exit(1); }
console.log(`cutscenes_pakket_test: ${n} checks ok`);
