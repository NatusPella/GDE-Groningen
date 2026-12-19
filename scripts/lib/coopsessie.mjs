// Een echte host en een of meer gasten over geheugenlinks voor gedragstests van de netbedrading (#1298): in plaats van de brontekst van
// coopnet.js met een regex te lezen, stuurt de test een bericht en kijkt wat de andere kant daarmee doet.
//   const s = maakSessie({ gasten: 1 }); s.tik(); s.gasten[0].slot; s.host / s.gasten[0].wereld
import * as N from '../../game/js/coopnet.js';
import { createLink } from '../../game/js/net/memtransport.js';

export const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
export const maakWereld = (money = 100, extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, ...extra });

export function maakSessie({ gasten = 1, geldHost = 500, geldGast = 100, hostOpts = {}, extraHost = {}, extraGast = {}, opwarmen = true } = {}) {
  const host = maakWereld(geldHost, extraHost);
  N.startHost(host, INFO, { seed: 3, ...hostOpts });
  const lijst = [];
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.02, seed: 7 + i });
    N.addGuest(host, link.a);
    const wereld = maakWereld(geldGast, extraGast);
    N.startClient(wereld, link.b, INFO, {});
    lijst.push({ link, wereld, get slot() { return wereld.coopNet && wereld.coopNet.session ? wereld.coopNet.session.slot : 0; } });
  }
  const tik = (k = 60) => { for (let i = 0; i < k; i++) { host.time += 1 / 60; for (const g of lijst) g.wereld.time += 1 / 60; N.tickCoopNet(host, 1 / 60); for (const g of lijst) N.tickCoopNet(g.wereld, 1 / 60); for (const g of lijst) g.link.advance(1 / 60); } };
  if (opwarmen) tik(120);
  return { host, gasten: lijst, tik };
}
