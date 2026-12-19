// De opening bij een nieuw spel samen (docs/COOP-LOBBY-FLOW.md, hertest 19-12): drie spelers kozen Nieuw spel en zagen de openingsscènes niet.
// Oorzaak 1: groepInSpel (#1060) hield de opening van wie het spel opende tegen zodra er medespelers in zaten; bij een start vanuit de
// wachtkamer zitten die er per definitie al, dus de opening speelde nooit. Een groep die samen begon is geen groep die in een lopend spel
// aansloot.   node scripts/coop/opening_samen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { groepInSpel, openingBlockers } from '../../game/js/openingstart.js';
import { setGate, gateOn, startSamenAan } from '../../game/js/coopgate.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 5).join('\n  ')); } };
const hostMet = (n) => ({ coopNet: { role: 'host', hub: { roster: { spelers: [{ slot: 0, verbinding: 'ok' }, ...Array.from({ length: n }, (_, i) => ({ slot: i + 1, verbinding: 'ok' }))] } } } });
const rustig = { started: true, client: false, dataReady: true, sinceCinematicS: 99 };

t('een host met medespelers in een lopend spel wacht met de opening (zoals sinds #1060)', () => {
  assert.equal(groepInSpel(hostMet(2)), true);
  assert.equal(openingBlockers({ ...rustig, groep: groepInSpel(hostMet(2)) }).length, 1);
});
t('na een start vanuit de wachtkamer is de groep geen blokkade: de opening speelt voor iedereen', () => {
  assert.equal(groepInSpel(hostMet(2), { startSamen: true }), false, 'de host speelt de opening met zijn groep');
  assert.deepEqual(openingBlockers({ ...rustig, groep: groepInSpel(hostMet(2), { startSamen: true }) }), []);
});
t('een overname of overdracht blijft een blokkade, ook na een gezamenlijke start', () => {
  const w = { ...hostMet(2) }; w.coopWissel = { val: {} };
  assert.equal(groepInSpel(w, { startSamen: true }), true);
  const net = hostMet(1).coopNet; assert.equal(groepInSpel({ coopNet: net, coopWissel: { groepNet: net } }, { startSamen: true }), true);
});
t('het hek openen (Spel starten) markeert de start als gezamenlijk; een nieuwe wachtkamer wist dat', async () => {
  setGate(true); assert.equal(startSamenAan(), false);
  const { openHek } = await import('../../game/js/coopnet.js');
  openHek({ coopNet: null }); assert.equal(gateOn(), false); assert.equal(startSamenAan(), true);
  setGate(true); assert.equal(startSamenAan(), false, 'een nieuwe wachtkamer begint weer zonder');
  setGate(false);
});
t('story.js geeft de gezamenlijke start door aan de opening', () => {
  const s = fs.readFileSync(new URL('../../game/js/story.js', import.meta.url), 'utf8');
  assert.ok(/groepInSpel\(world, \{ startSamen: startSamenAan\(\) \}\)/.test(s));
});
await new Promise((r) => setTimeout(r, 50));
console.log(`opening_samen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
