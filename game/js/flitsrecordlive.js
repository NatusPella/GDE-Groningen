// Het flitsrecord van een paal bijwerken en melden (#1629): voor de gastheer (flitspaal.js) en voor een gast (coopnet.js, 'flits'), elk in zijn
// eigen uitdagingsrecords. Los van flitspaal.js, dat THREE nodig heeft.
import { getChallengeRecord, recordChallengeResult, MEDALS } from './achievements.js';
import { flitsSleutel, flitsRecordUitslag, flitsRecordTekst, flitsMedaille } from './flitsrecord.js';

export function noteFlitsRecord(world, cam, speedKmh) {
  const sleutel = flitsSleutel(cam);
  if (!sleutel) return;
  const oud = getChallengeRecord(sleutel);
  const u = flitsRecordUitslag(oud ? oud.best : null, speedKmh);
  if (!u.nieuw) return;
  const medaille = flitsMedaille(u.kmh);
  recordChallengeResult(world, sleutel, { value: u.kmh, medal: medaille });
  const tekst = flitsRecordTekst(u, oud ? oud.best : null) + (medaille ? ` ${MEDALS[medaille]}medaille.` : '');
  if (tekst && world.addMessage) world.addMessage(tekst, 5);
}
