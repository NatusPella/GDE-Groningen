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

// env: { maakSignaler(), versie, verborgen: [ids], nu(), setInterval, clearInterval, onlineTarget, topic (testnaad) }
// onStand({ rijen, bereikbaar, alleFout, herverbinden, sindsMs, nu }). Geeft { ververs(), stop() }.
export function startLijstBron(env, onStand) {
  const nu = env.nu || (() => Date.now());
  const zet = env.setInterval || setInterval, wis = env.clearInterval || clearInterval;
  const onTarget = env.onlineTarget !== undefined ? env.onlineTarget : (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function' ? window : null);
  const lijst = new Serverlijst({ proto: env.proto ?? PROTO, versie: env.versie, verborgen: env.verborgen || [], nu });
  let sig = null, timer = null, gestopt = false, herverbinden = false, topic = env.topic || null, startBezig = false;
  let t0 = nu();
  let vorigeStatus = '';
  const rijen = () => lijst.lijst().map((r) => (r.room ? r : { ...r, room: '@' + r.id })); // een rij draagt geen kamercode (#583): '@<id>' is de ingang
  const stand = () => {
    if (gestopt) return;
    const bereikbaar = !!(sig && sig.bereikbaar && sig.bereikbaar());
    const alleFout = !!(sig && sig.alleFout && sig.alleFout());
    if (bereikbaar || alleFout) herverbinden = false;
    const bezigHerverbinden = !bereikbaar && !alleFout && (herverbinden || !!(sig && sig.herverbindend && sig.herverbindend()));
    vorigeStatus = `${bereikbaar ? 1 : 0}:${alleFout ? 1 : 0}:${bezigHerverbinden ? 1 : 0}`;
    onStand({ rijen: rijen(), bereikbaar, alleFout, herverbinden: bezigHerverbinden, sindsMs: nu() - t0, nu: nu() });
  };
  const bindStatus = (s) => {
    if (!s || typeof s !== 'object') return;
    s.onstatus = () => {
      if (gestopt || s !== sig) return;
      const b = !!(s.bereikbaar && s.bereikbaar());
      const f = !!(s.alleFout && s.alleFout());
      const h = !b && !f && (herverbinden || !!(s.herverbindend && s.herverbindend()));
      if (`${b ? 1 : 0}:${f ? 1 : 0}:${h ? 1 : 0}` !== vorigeStatus) stand();
    };
  };
  const koppel = (tp) => {
    try {
      const s = env.maakSignaler();
      if (gestopt) { try { s.close(); } catch (e) { devWarn('serverbrowserbron', e); } return; }
      sig = s;
      bindStatus(sig);
      sig.luister(tp, (tekst) => lijst.ontvang(tekst));
    } catch (e) { sig = null; }
  };
  const start = async () => {
    if (startBezig || gestopt) return;
    startBezig = true;
    try {
      if (!topic) topic = await topicFor(LIJST.sleutel);
      if (gestopt) return;
      koppel(topic);
    } catch (e) { sig = null; } finally { startBezig = false; }
    stand();
  };
  const herverbind = () => {
    if (gestopt) return;
    // Alleen als er niets antwoordt en er geen poging loopt: Vernieuwen mag een werkende verbinding niet afbreken en de brokers niet bestoken.
    if (sig && ((sig.bereikbaar && sig.bereikbaar()) || (sig.herverbindend && sig.herverbindend()))) { stand(); return; }
    t0 = nu();
    herverbinden = true;
    if (sig && typeof sig.herverbind === 'function') {
      sig.herverbind();
      stand();
      return;
    }
    if (sig) { try { sig.onstatus = null; sig.close(); } catch (e) { devWarn('serverbrowserbron', e); } sig = null; }
    if (topic) koppel(topic);
    else start();
    stand();
  };
  const onOnline = () => { herverbind(); };
  if (onTarget && typeof onTarget.addEventListener === 'function') onTarget.addEventListener('online', onOnline);
  start();
  timer = zet(stand, env.refreshMs || REFRESH_MS);
  return {
    ververs() { herverbind(); },
    stop() {
      gestopt = true;
      if (timer != null) wis(timer);
      timer = null;
      if (onTarget && typeof onTarget.removeEventListener === 'function') onTarget.removeEventListener('online', onOnline);
      try { if (sig) { sig.onstatus = null; sig.close(); } } catch (e) { devWarn('serverbrowserbron', e); }
      sig = null;
    },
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
