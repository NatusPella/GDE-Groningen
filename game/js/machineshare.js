// Machines delen en overdragen (Farming: maatschap en samen werken aan één veld). Puur: geen net, geen DOM, geen opslag.
// Een speler kan een trekker of werktuig uitlenen of weggeven aan een maat, en een maat vragen mee te rijden of de aanhanger te koppelen.
// Geen hostrecht: elk verzoek heeft een afzender en een ontvanger, en alleen de ontvanger zegt ja of nee. De eigenaar kan een bruikleen altijd terugnemen.
// Wat er verschuift: bij uitlenen en bijrijden niets in de opslag (een lijst van wie wat mag bedienen); bij geven gaat de machine uit het machinepark van
// de gever naar dat van de ontvanger, één keer per verzoek (`afgehandeld`), dus er verdwijnt of ontstaat geen machine en geen geld.
// Beloning is per speler: wie een stap doet in de keten (veldwerk.js) krijgt die zelf, ook als de machine van een ander is.

export const REQUEST_KINDS = Object.freeze(['uitlenen', 'geven', 'bijrijden', 'koppelen']);
export const REQUEST_S = 60;                   // een verzoek vervalt na een minuut zonder antwoord (geen antwoord is nee)
export const MAX_REQUESTS = 24;
const ID = /^[0-9a-z]{3,16}$/;
const WIE = /^[0-9a-f]{8}$/;
const UID = /^[0-9a-zA-Z_-]{1,24}$/;

export const emptyShare = () => ({ verzoeken: {}, bruikleen: {}, rijders: {}, koppeling: {}, eigenaar: {} });

// Wie bezit welke machine volgens deze sessie (opgebouwd uit de machineparken die spelers melden): eigenaar[uid] = lid-id of 'maatschap:<id>'.
export function reportOwnership(d, wie, uids) {
  if (!WIE.test(wie)) return;
  for (const [uid, w] of Object.entries(d.eigenaar)) if (w === wie && !uids.includes(uid)) delete d.eigenaar[uid];
  for (const uid of uids) if (UID.test(uid)) d.eigenaar[uid] = wie;
}

// Mag deze speler deze machine nu bedienen? Eigenaar, wie hem leent, een lid van de maatschap als de machine van de maatschap is, of de bijrijder
// (die alleen laadt en koppelt, niet rijdt).
export function magBedienen(d, uid, wie, { maatschapLeden = [], rol = 'bestuurder' } = {}) {
  const e = d.eigenaar[uid];
  if (!e) return false;
  if (e === wie) return true;
  if (d.bruikleen[uid] && d.bruikleen[uid].bij === wie) return true;
  if (e.startsWith('maatschap:') && maatschapLeden.includes(wie)) return true;
  const r = d.rijders[uid];
  return rol !== 'bestuurder' && !!r && r.bijrijder === wie;
}

// Een verzoek doen. Geeft { ok, reden, verzoek }.
export function ask(d, { id, van, naar, soort, uid, nu }) {
  if (!ID.test(id || '') || !WIE.test(van || '') || !WIE.test(naar || '') || van === naar) return { ok: false, reden: 'Onbekend verzoek.' };
  if (!REQUEST_KINDS.includes(soort) || !UID.test(uid || '')) return { ok: false, reden: 'Onbekend verzoek.' };
  if (d.verzoeken[id]) return { ok: false, reden: 'Dat verzoek bestaat al.' };
  const e = d.eigenaar[uid];
  if (soort === 'bijrijden') { if (e !== van && e !== naar && !(d.bruikleen[uid] && d.bruikleen[uid].bij === naar)) return { ok: false, reden: 'Je kunt alleen meerijden op een machine van jezelf of van de ander.' }; }
  else if (soort === 'koppelen') { if (e !== van && e !== naar) return { ok: false, reden: 'De aanhanger is van jou of van de ander.' }; }
  else if (e !== van) return { ok: false, reden: 'Dat is niet jouw machine.' };
  if (Object.keys(d.verzoeken).length >= MAX_REQUESTS) opruimen(d, nu, true);
  const request = { id, van, naar, soort, uid, t: nu, status: 'open' };
  d.verzoeken[id] = request;
  return { ok: true, reden: '', verzoek: request };
}

// De ontvanger antwoordt. Alleen hij mag. Bij ja wordt het verzoek uitgevoerd (lijst van wie wat mag); `gaMachine` in het resultaat zegt wat het machinepark moet doen.
export function reply(d, id, wie, ja, nu) {
  const v = d.verzoeken[id];
  if (!v || v.status !== 'open') return { ok: false, reden: 'Dat verzoek loopt niet meer.' };
  if (v.naar !== wie) return { ok: false, reden: 'Dit verzoek is niet aan jou.' };
  if (nu - v.t >= REQUEST_S) { v.status = 'verlopen'; return { ok: false, reden: 'Dat verzoek is verlopen.' }; }
  if (!ja) { v.status = 'nee'; return { ok: true, uitgevoerd: false, reden: '' }; }
  v.status = 'ja';
  let gaMachine = null;
  if (v.soort === 'uitlenen') d.bruikleen[v.uid] = { eigenaar: v.van, bij: v.naar };
  else if (v.soort === 'geven') { d.eigenaar[v.uid] = v.naar; delete d.bruikleen[v.uid]; gaMachine = { uid: v.uid, van: v.van, naar: v.naar, id: v.id }; }
  else if (v.soort === 'bijrijden') { const r = d.rijders[v.uid] || (d.rijders[v.uid] = { bestuurder: '', bijrijder: '' }); const bestuurder = d.eigenaar[v.uid] === v.van ? v.van : v.naar; r.bestuurder = bestuurder; r.bijrijder = bestuurder === v.van ? v.naar : v.van; }
  else if (v.soort === 'koppelen') d.koppeling[v.uid] = { door: v.naar, t: nu };
  return { ok: true, uitgevoerd: true, reden: '', gaMachine };
}
// De eigenaar neemt een uitgeleende machine terug (geen akkoord van de ander nodig); ook de bijrijder stapt zelf uit.
export function neemTerug(d, uid, wie) {
  const b = d.bruikleen[uid];
  if (b && b.eigenaar === wie) { delete d.bruikleen[uid]; return true; }
  const r = d.rijders[uid];
  if (r && (r.bijrijder === wie || r.bestuurder === wie)) { delete d.rijders[uid]; return true; }
  return false;
}
// Wie wegvalt: zijn bruikleen, zijn plaats als rijder en zijn lopende verzoeken vervallen; wat hij uitleende is weer van hem alleen.
export function valWeg(d, wie) {
  for (const [uid, b] of Object.entries(d.bruikleen)) if (b.bij === wie || b.eigenaar === wie) delete d.bruikleen[uid];
  for (const [uid, r] of Object.entries(d.rijders)) if (r.bijrijder === wie || r.bestuurder === wie) delete d.rijders[uid];
  for (const [uid, k] of Object.entries(d.koppeling)) if (k.door === wie) delete d.koppeling[uid];
  for (const v of Object.values(d.verzoeken)) if ((v.van === wie || v.naar === wie) && v.status === 'open') v.status = 'verlopen';
}
export function opruimen(d, nu, hard = false) {
  for (const [id, v] of Object.entries(d.verzoeken)) {
    if (v.status === 'open' && nu - v.t >= REQUEST_S) v.status = 'verlopen';
    if (v.status !== 'open' && (hard || nu - v.t >= 4 * REQUEST_S)) delete d.verzoeken[id];
  }
}
// De openstaande verzoeken voor jou, voor de J-of-N-vraag.
export const openVoor = (d, wie, nu) => Object.values(d.verzoeken).filter((v) => v.naar === wie && v.status === 'open' && nu - v.t < REQUEST_S);

// De tekst van een verzoek, voor de vraag en de berichtregel.
export function requestText(v, nameOf) {
  const label = nameOf(v.van);
  if (v.soort === 'uitlenen') return `${label} wil je een machine lenen. Wil je hem gebruiken? {J} = ja, {N} = nee.`;
  if (v.soort === 'geven') return `${label} wil je een machine geven. Aannemen? {J} = ja, {N} = nee.`;
  if (v.soort === 'bijrijden') return `${label} vraagt of je meerijdt (laden en koppelen). Meedoen? {J} = ja, {N} = nee.`;
  return `${label} vraagt of je de aanhanger koppelt. Doen? {J} = ja, {N} = nee.`;
}
