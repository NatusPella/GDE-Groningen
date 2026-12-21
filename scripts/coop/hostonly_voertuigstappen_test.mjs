// Samen spelen (#1565): de voertuigrollen en stappen van de audit werken voor elke speler, en de weggehaalde registerregels (stap blast,
// missiesoort stunt en boat) komen in geen enkele missie voor. Voegt iemand er een toe, dan faalt deze test en moet de regel per speler zijn.
//   node scripts/coop/hostonly_voertuigstappen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../../game/js/coopstatus.js';
import { cutGastDoorspelen, cutGastStop } from '../../game/js/coopcut.js';

let n = 0;
const t = async (naam, f) => { try { await f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const dir = new URL('../../game/js/', import.meta.url);
const missies = fs.readdirSync(dir).filter((f) => /^missions.*\.js$/.test(f)).map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');

await t('geen missie gebruikt de stap blast of de soort stunt of boat', () => {
  // knockDown(..., { kind: 'blast' }) is de soort van een klap, geen missiestap
  assert.doesNotMatch(missies.split('\n').filter((r) => !r.includes('knockDown')).join('\n'), /\bkind: *'blast'/);
  assert.doesNotMatch(missies, /\btype: *'(stunt|boat)'/);
});
await t('politie en ballon zijn van elke speler, bus en lijndienst ook', () => {
  for (const id of ['politie', 'ballon', 'boot']) assert.equal(S.samenStatus('voertuig', id), 'werkt', id);
  for (const id of ['bus', 'lijn']) assert.equal(S.samenStatus('bijbaan', id), 'werkt', id);
});
await t('een scène overslaan is van wie kijkt: slaat de opener over, dan kijkt de gast verder', async () => {
  const w = { coopCutBezig: 7, coopCutHost: { id: 7 } };
  assert.equal(await cutGastStop(w, 7, true), false);
  assert.equal(w.coopCutBezig, 7, 'de kopie van de gast blijft lopen');
  assert.equal(cutGastDoorspelen(w, 7), true);
  assert.equal(w.coopCutHost, null);
});
console.log(`hostonly_voertuigstappen_test: ${n} controles ok`);
