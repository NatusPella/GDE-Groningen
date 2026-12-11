// Eén luisteraar (G46, #1499): audio.js had sinds de opsplitsing van audio/spatial.js (#497) een eigen kopie van listenerPos en listenerVel
// die nooit bewoog. Alles in audio.js dat de plek van de luisteraar las, rekende alsof je in de oorsprong stond: de kroegmuziek koos de
// kroeg bij de Grote Markt-oorsprong (in beeld: een stem op 265 m, volume 0, naast een open kroeg), de fietsspeakers en de Doppler van
// sirenes idem. Nu lezen ze de objecten die updateListener bijwerkt.
//   node scripts/audio_luisteraar_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const S = await import('../game/js/audio/spatial.js');
let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// updateListener beweegt de geëxporteerde objecten (camera en zonder camera)
{
  const cam = { position: { x: 120, y: 3, z: -45 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } };
  const lis = { positionX: { value: 0, setTargetAtTime() {} }, positionY: { value: 0, setTargetAtTime() {} }, positionZ: { value: 0, setTargetAtTime() {} }, forwardX: { value: 0, setTargetAtTime() {} }, forwardY: { value: 0, setTargetAtTime() {} }, forwardZ: { value: 0, setTargetAtTime() {} }, upX: { value: 0, setTargetAtTime() {} }, upY: { value: 0, setTargetAtTime() {} }, upZ: { value: 0, setTargetAtTime() {} } };
  let camera = cam;
  S.setSpatialHost({ ctx: () => ({ currentTime: 0, listener: lis }), getCamera: () => camera, muted: () => false, voiceOk: () => true, sfxBus: () => null });
  const world = { player: { x: 7, y: 9, angle: 0, vx: 1.5, vy: -2, inVehicle: null } };
  try { S.updateListener(world); } catch (e) { /* de schrijfkant naar WebAudio is niet volledig nagebootst; de plek is al gezet */ }
  ok(S.listenerPos.x === 120 && S.listenerPos.z === -45, `de camera is de luisteraar: ${JSON.stringify(S.listenerPos)}`);
  ok(S.listenerVel.x === 1.5 && S.listenerVel.y === -2, 'de snelheid van de speler');
  ok(Math.abs(S.distToListener(120, -45, 3)) < 1e-9, 'distToListener rekent met dezelfde plek');
  camera = null;
  try { S.updateListener(world); } catch (e) { /* idem */ }
  ok(S.listenerPos.x === 7 && S.listenerPos.z === 9, 'zonder camera: de speler');
}

// audio.js heeft geen eigen kopie meer en leest die van spatial.js
{
  const a = fs.readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
  ok(!/^const listenerPos\b/m.test(a) && !/^const listenerVel\b/m.test(a), 'audio.js: geen eigen listenerPos of listenerVel');
  ok(/import \{[^}]*\blistenerPos\b[^}]*\blistenerVel\b[^}]*\} from '\.\/audio\/spatial\.js'/.test(a), 'audio.js importeert de luisteraar uit audio/spatial.js');
  ok(/const lis = \{ x: listenerPos\.x, y: listenerPos\.z \};/.test(a), 'de kroegmuziek kiest rond de echte luisteraar');
}

console.log(`audio_luisteraar_test: ${n} controles ok`);
