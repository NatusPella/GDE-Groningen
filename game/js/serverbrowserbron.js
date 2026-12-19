// De bron van de Serverbrowser: luistert op de openbare lijst-onderwerpen (dezelfde brokers als de lobby, alleen LEZEN, constitution 4)
// en geeft elke REFRESH_MS een nieuwe stand aan het scherm. Geen DOM. De signaler wordt meegegeven, zodat scripts/serverbrowser_test.mjs
// met nagebootste brokers draait zonder netwerk. Zonder toestemming (magOnline) wordt deze bron niet gemaakt: er gaat dan niets naar buiten.
import { Serverlijst, LIJST } from './net/serverlijst.js';
import { topicFor } from './net/sigcrypto.js';
import { PROTO } from './net/protocol.js';
import { REFRESH_MS } from './serverbrowser.js';
import { LijstSignaler } from './net/brokers.js';
import * as CONFIG from './net/netconfig.js';
import { KEYS } from './storagekeys.js';
import { devWarn } from './devwarn.js';

// env: { maakSignaler(), versie, verborgen: [ids], nu(), setInterval, clearInterval, topic (testnaad) }
// onStand({ rijen, bereikbaar, alleFout, sindsMs, nu }). Geeft { ververs(), stop() }.
export function startLijstBron(env, onStand) {
  const nu = env.nu || (() => Date.now());
  const zet = env.setInterval || setInterval, wis = env.clearInterval || clearInterval;
  const lijst = new Serverlijst({ proto: env.proto ?? PROTO, versie: env.versie, verborgen: env.verborgen || [], nu });
  let sig = null, timer = null, gestopt = false;
  const t0 = nu();
  const rijen = () => lijst.lijst().map((r) => (r.room ? r : { ...r, room: '@' + r.id })); // een rij draagt geen kamercode (#583): '@<id>' is de ingang
  const stand = () => {
    if (gestopt) return;
    const bereikbaar = !!(sig && sig.bereikbaar && sig.bereikbaar());
    const alleFout = !!(sig && sig.alleFout && sig.alleFout());
    onStand({ rijen: rijen(), bereikbaar, alleFout, sindsMs: nu() - t0, nu: nu() });
  };
  const start = async () => {
    try {
      sig = env.maakSignaler();
      const topic = env.topic || await topicFor(LIJST.sleutel);
      if (gestopt) { try { sig.close(); } catch (e) { devWarn('serverbrowserbron', e); } return; }
      sig.luister(topic, (tekst) => lijst.ontvang(tekst));
    } catch (e) { sig = null; }
    stand();
  };
  start();
  timer = zet(stand, env.refreshMs || REFRESH_MS);
  return {
    ververs() { stand(); },
    stop() { gestopt = true; if (timer != null) wis(timer); timer = null; try { sig && sig.close(); } catch (e) { devWarn('serverbrowserbron', e); } },
  };
}

// De echte brokers (alleen lezen, na toestemming): dezelfde route als de lijst in de lobby en de startzoektocht (sessionboot.js).
export function echteSignaler() {
  const socket = (url) => { const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; return ws; };
  return new LijstSignaler(CONFIG, { socket }, { brokerTimeout: CONFIG.TIMEOUTS.broker, interval: LIJST.interval });
}
// De sessies die de speler meldde blijven op dit apparaat verborgen (#438), ook hier.
export function verborgenIds() {
  try {
    const a = JSON.parse(localStorage.getItem(KEYS.serverlijstVerborgen) || '[]');
    return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(-50) : [];
  } catch (e) { return []; }
}
