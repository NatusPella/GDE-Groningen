// De agenten van het verhaal (Hoofdagent Wolthuis, Wijkagent Bolhuis, Agent Joost) dragen hetzelfde uniform als de agenten in de wereld (#1521):
// het model herkent een agent aan het korpsblauwe shirt (models3d_people.js COP_BLUE), dan volgen uniformjas, broek, pet met verzonnen
// embleem, koppel, badge en reflectiebanden (modularwear.js en het eigen model). Het korps en het embleem zijn verzonnen (constitutie 2).
//   node scripts/agent_uniform_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './node3d.mjs';
const { personPalette, COP_BLUE } = await import('../game/js/models3d_people.js');
const msrc = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
// missionstory.js haalt three van het net (geen import in de test): de NPC-regel van elk personage uit de bron
const NPC = {};
for (const m of msrc.matchAll(/^ {2}(\w+): \{ name: '([^']+)', shirt: (\w+|0x[0-9a-f]+),.*?seed: (\d+)/gim)) NPC[m[1]] = { name: m[2], shirt: m[3] === 'COP_UNIFORM' ? COP_BLUE : Number(m[3]), skin: 0xd0a080, seed: Number(m[4]), line: m[0] };
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
for (const key of ['hilda', 'tjeerd', 'joost']) {
  const a = NPC[key];
  ok(a && /agent/i.test(a.name), `${key} is een agent`);
  ok(a.shirt === COP_BLUE, `${key}: het shirt is het korpsblauw van de agenten in de wereld`);
  const pal = personPalette(a.shirt, a.skin, a.seed);
  ok(pal.cop === true, `${key}: het model maakt er een agent van`);
  ok(pal.hat !== null, `${key}: met een pet`);
}
ok(/hilda: \{.*hairStyle: 'bun'/.test(msrc), 'Wolthuis houdt haar knot onder de pet (eigen kenmerk)');
const pers = readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
ok(pers.includes(`COP_CLOTHING = '#${COP_BLUE.toString(16)}'`), 'de agenten in de wereld dragen dezelfde kleur');
const wear = readFileSync(new URL('../game/js/modularwear.js', import.meta.url), 'utf8');
ok(/embleem/.test(wear) && /politiepet/.test(wear) && /holster/.test(wear), 'pet met embleem, koppel en holster staan in het uniform');
// geen echt embleem, korps of logo in de speltekst (constitutie 2)
const src = msrc;
ok(!/politie ?nederland|korps ?landelijk/i.test(src), 'geen echte korpsnaam');
console.log(`agent_uniform_test: ${n} checks ok`);
