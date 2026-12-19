// Samen spelen (#1560): E van een gast die zelf op een fiets of in een voertuig zit is uitstappen. Vlak bij het startpunt van zijn volgende
// opdracht (40 m) of van een wedstrijd vroeg E een verhaalstart of wedstrijd aan en kreeg de groep een filmpje: p.inVehicle is bij een gast
// altijd leeg (zijn lichaam draait niet mee), hij zit in world.coopInVoertuig (coopnet.js, snapshot).
import assert from 'node:assert/strict';
import { registerMissionQueries } from '../game/js/missionquery.js';
import { missieGastE } from '../game/js/coopglue.js';
import { wedGastE, zetWedGastHaken } from '../game/js/multiplayerwedstrijd.js';

let n = 0;
const t = (name, f) => { f(); n++; };
registerMissionQueries({
  getMissionDefs: () => [{ label: 'Bezorgen', type: 'stages', start: { x: 10, y: 0 } }],
  getMissionList: () => [{ index: 0, label: 'Bezorgen', status: 'volgende', start: { x: 10, y: 0 } }],
});
function gast(extra = {}) {
  const verstuurd = [];
  const player = { x: 12, y: 0, inVehicle: null };
  const world = { coopRole: 'client', coopNet: { role: 'client', joined: true, session: { sendEvent: (e) => { verstuurd.push(e); return true; } } }, player, time: 100, messages: [], addMessage(m) { this.messages.push(m); }, ...extra };
  return { world, verstuurd };
}

t('een gast te voet bij het startpunt vraagt zijn opdracht aan (ongewijzigd)', () => {
  const { world, verstuurd } = gast();
  assert.equal(missieGastE(world), true);
  assert.equal(verstuurd.length, 1);
});
t('een gast op een fiets of in een voertuig (coopInVoertuig) vraagt geen opdracht aan: E is uitstappen', () => {
  const { world, verstuurd } = gast({ coopInVoertuig: true, coopBestuurder: true });
  assert.equal(missieGastE(world), false);
  assert.equal(verstuurd.length, 0, 'geen verhaalstart, dus geen filmpje voor de groep');
});
t('een gast in een voertuig vraagt ook geen wedstrijd aan', () => {
  zetWedGastHaken('kartbaan', { dichtbij: () => true });
  const { world, verstuurd } = gast({ coopInVoertuig: true });
  assert.equal(wedGastE(world), false);
  assert.equal(verstuurd.length, 0);
});
console.log(`coopgast_uitstappen_test: ${n} stappen ok`);
