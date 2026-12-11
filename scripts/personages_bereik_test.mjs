// Verhaal > Personages (G3 C, kwaliteitsronde 0.70, #1460): kan elk personage in één spel iets tegen je zeggen (characters.js noteSpoken)?
// Pas als dat zo is, kan er een prestatie "iedereen ontmoet" bij. Deze test zoekt per personage een bron die noteSpoken voedt: de
// verhaalscènes (game/storydata/script.json), de losse regels van de missies (missions_defs.js, NPC-sleutel naar naam), de carbid-intro
// (carbidintro.js, gespeeld via cinematics.js) en de rondvaartachtervolging (rondvaartchase.js). Stand 11-12: alleen Harm zegt nergens iets
// (hij fietst als figurant door akte 1); hij heeft een ingesproken regel nodig (TTS, coördinator) voordat "iedereen" kan.
// Samen spelen: de verzameling is per speler (eigen opslag), wat een gast in zijn eigen beeld hoort telt voor hem.
//   node scripts/personages_bereik_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHARACTERS } from '../game/js/characters.js';
import { PERSONAGES_TOTAL, ACHIEVEMENTS } from '../game/js/achievements.js';

const lees = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// missionstory.js storySpeakerName, zonder THREE te laden: de NPC-tabel als tekst (sleutel: { name: '...' })
const NPC = Object.fromEntries([...lees('game/js/missionstory.js').matchAll(/^  ([a-z]+): { name: '([^']+)'/gm)].map((m) => [m[1], m[2]]));
const storySpeakerName = (k) => NPC[k] || k;
const sprekers = new Set();
const script = JSON.parse(lees('game/storydata/script.json'));
(function loop(x) { if (Array.isArray(x)) x.forEach(loop); else if (x && typeof x === 'object') { if (typeof x.speaker === 'string') sprekers.add(x.speaker); Object.values(x).forEach(loop); } })(script.scenes);
for (const k of Object.keys(script.speakers || {})) if (JSON.stringify(script.scenes).includes(JSON.stringify(k))) sprekers.add(k);
for (const m of lees('game/js/missions_defs.js').matchAll(/\[\s*'([a-z]+)',\s*'/g)) sprekers.add(storySpeakerName(m[1]));
for (const m of lees('game/js/carbidintro.js').matchAll(/speaker: '([^']+)'/g)) sprekers.add(m[1]);
const rv = lees('game/js/rondvaartchase.js');
if (/SCENE_NAME = \{ W: WIEBE/.test(rv)) sprekers.add(rv.match(/const WIEBE = '([^']+)'/)[1]);
const tekst = JSON.stringify(script);

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

const bijHoofd = (c) => c.id === 'tammo' || c.id === 'anita';
const zwijgend = CHARACTERS.filter((c) => !bijHoofd(c) && !c.speakers.some((s) => sprekers.has(s) || tekst.includes(`"${s}"`))).map((c) => c.id);

t('elk personage behalve Harm zegt ergens iets tegen je', () => {
  assert.deepEqual(zwijgend, ['harm'], `zwijgend: ${zwijgend.join(', ')}`);
});
t('zolang iemand zwijgt, is er geen prestatie voor alle personages', () => {
  const alle = ACHIEVEMENTS.filter((a) => a.set === 'personages' && a.goal >= PERSONAGES_TOTAL);
  if (zwijgend.length) assert.equal(alle.length, 0, 'een prestatie die niet te halen is');
  assert.ok(ACHIEVEMENTS.filter((a) => a.set === 'personages').every((a) => a.goal <= PERSONAGES_TOTAL - zwijgend.length), 'elke personagesprestatie is haalbaar');
});

console.log(`personages_bereik_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
