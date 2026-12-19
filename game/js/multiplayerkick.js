// Samen spelen (#1569, ADR 0069): een speler uit de sessie verwijderen is een stemming van de ANDERE spelers, geen hostrecht.
// Pure logica: geen DOM, geen netwerk, geen imports. coopnet.js bedraadt hem aan de bestaande stem-berichten (soort 'kick').
//
// - De speler om wie het gaat stemt niet mee en telt niet mee in de noemer.
// - Een strikte meerderheid van de overige spelers beslist; het voorstel telt als de J van de voorsteller.
//   Twee spelers: de voorsteller beslist alleen. Drie: twee van twee overigen. Vier: twee van drie.
// - Ook de speler die de sessie draait (plek 0) kan het doel zijn: dan is een geslaagde stemming een hostwissel en daarna zijn verwijdering (coopnet.js, coophostwisselnet.js hostWeggestemd).
// - Geen antwoord binnen KICK_SEC is nee. Wie wegvalt tijdens de stemming telt niet meer mee.
// - Bescherming tegen misbruik door één vreemde (audit 13-12): met twee spelers beslist de voorsteller alleen, dus dan mag een stemming
//   pas als BEIDE spelers al KICK_MIN_VERBLIJF_S in de sessie zijn (een net aangesloten vreemde zet niemand eruit); vanaf drie spelers geldt
//   de gewone meerderheid. De afkoeling hangt aan het token én aan de plek en blijft KICK_COOLDOWN_MS in het geheugen van de host staan: wie
//   afsluit en opnieuw aansluit (nieuw token, meestal dezelfde plek) begint niet met een schone lei. Een token telt hooguit één keer mee als
//   kiezer (twee verbindingen met hetzelfde token zijn één stem; coopnet.js kickKiezers).
// - Misbruik: een speler doet hooguit een voorstel per KICK_COOLDOWN_MS (ook als het niet slaagde); een gekickte speler kan
//   KICK_VERBOD_MS niet terug in dezelfde sessie. De waarden mogen na een playtest bijgesteld worden zonder nieuwe ADR.

export const KICK_SEC = 10;
export const KICK_COOLDOWN_MS = 3 * 60 * 1000;
export const KICK_VERBOD_MS = 10 * 60 * 1000;
export const KICK_MIN_SPELERS = 3;     // zoveel spelers (met het doel) om te mogen stemmen zonder verblijfstijd
export const KICK_MIN_VERBLIJF_S = 120; // seconden in de sessie voor beide spelers als er maar twee zijn
export const KICK_STAAT_MAX = 64;
export const KICK_VERBOD_MAX = 64; // onthouden tokens: geen namen of adressen

// ---- de stemming
// st: { id, soort: 'kick', doel, voorsteller, tekst, rest, keuze: { slot: 'wacht'|'ja'|'nee' }, uitslag: null|'ja'|'nee'|'vervallen', reden }
// kiezers: alle verbonden spelers (ook de speler op plek 0, als die meespeelt) behalve het doel. De voorsteller telt als ja.
export function kickBegin({ id, doel, voorsteller, kiezers = [], naam = '', sec = KICK_SEC } = {}) {
  const st = { id, soort: 'kick', doel, voorsteller, tekst: kickTekst(naam), rest: sec, keuze: {}, uitslag: null, reden: '' };
  for (const s of kiezers) if (Number.isInteger(s) && s >= 0 && s !== doel) st.keuze[s] = s === voorsteller ? 'ja' : 'wacht';
  if (!(voorsteller in st.keuze)) { st.uitslag = 'vervallen'; st.reden = 'voorsteller weg'; return st; }
  beoordeel(st);
  return st;
}
export const kickTelling = (st) => {
  const v = Object.values(st.keuze);
  return { ja: v.filter((x) => x === 'ja').length, nee: v.filter((x) => x === 'nee').length, wacht: v.filter((x) => x === 'wacht').length, totaal: v.length };
};
// Strikte meerderheid van wie nog meetelt. Vroeg klaar: genoeg ja, of niet meer genoeg ja haalbaar.
function beoordeel(st) {
  if (st.uitslag) return st.uitslag;
  const t = kickTelling(st);
  if (t.totaal === 0) { st.uitslag = 'vervallen'; st.reden = 'niemand over'; return st.uitslag; }
  if (t.ja * 2 > t.totaal) st.uitslag = 'ja';
  else if ((t.totaal - t.nee) * 2 <= t.totaal) { st.uitslag = 'nee'; st.reden = 'nee'; }
  return st.uitslag;
}
export function kickAntwoord(st, slot, ja) {
  if (!st || st.uitslag || st.keuze[slot] !== 'wacht') return false;
  st.keuze[slot] = ja ? 'ja' : 'nee';
  beoordeel(st);
  return true;
}
// Wie wegvalt of vertrekt telt niet meer mee. Valt de voorsteller weg, dan vervalt het voorstel. Valt het doel weg, dan is er niets meer te kiezen.
export function kickVerval(st, slot) {
  if (!st || st.uitslag) return false;
  if (slot === st.doel) { st.uitslag = 'vervallen'; st.reden = 'doel weg'; return true; }
  if (!(slot in st.keuze)) return false;
  if (slot === st.voorsteller) { st.uitslag = 'vervallen'; st.reden = 'voorsteller weg'; return true; }
  delete st.keuze[slot];
  beoordeel(st);
  return true;
}
// Wie laadt of in een scene zit kan niet antwoorden en telt niet mee (net als wie wegvalt).
export const kickAfwezig = (st, slot) => (slot === (st && st.voorsteller) ? false : kickVerval(st, slot));
// Geen antwoord is nee: na KICK_SEC beslist wat er binnen is (meerderheid van wie meetelt), anders nee.
export function kickTik(st, dt) {
  if (!st || st.uitslag) return st ? st.uitslag : null;
  st.rest -= dt;
  if (st.rest <= 0) { const t = kickTelling(st); if (t.ja * 2 > t.totaal) st.uitslag = 'ja'; else { st.uitslag = 'nee'; st.reden = 'geen antwoord'; } }
  return st.uitslag;
}
export const kickWachtOp = (st) => Object.keys(st.keuze).map(Number).filter((s) => st.keuze[s] === 'wacht');

// ---- mag dit voorstel? Elke speler kan tegen elke andere speler, ook tegen wie de sessie draait (plek 0, ADR 0069: geen hostrecht); niet tegen zichzelf en niet te snel na een vorig voorstel.
// staat: { laatste: { sleutel: ms } } (alleen op de host, in het geheugen). sleutel: het token van de voorsteller, anders zijn plek.
export const maakKickStaat = () => ({ laatste: {} });
// sleutel: één sleutel of een lijst (token en plek). sinds: { plek: seconden in de sessie } van de host.
export function kickMag({ staat, sleutel, voorsteller, doel, spelers = [], bezig = false, nu = Date.now(), sinds = null } = {}) {
  if (bezig) return { ok: false, reden: 'bezig', tekst: KICK_TEKST.bezig };
  if (voorsteller === doel) return { ok: false, reden: 'zelf', tekst: KICK_TEKST.zelf };
  if (!spelers.includes(doel)) return { ok: false, reden: 'doel', tekst: KICK_TEKST.doel };
  if (!spelers.includes(voorsteller)) return { ok: false, reden: 'alleen', tekst: KICK_TEKST.alleen };
  if (sinds && spelers.length < KICK_MIN_SPELERS && !(sinds[voorsteller] >= KICK_MIN_VERBLIJF_S && sinds[doel] >= KICK_MIN_VERBLIJF_S)) {
    const rest = Math.max(1, Math.ceil(KICK_MIN_VERBLIJF_S - Math.min(sinds[voorsteller] >= 0 ? sinds[voorsteller] : 0, sinds[doel] >= 0 ? sinds[doel] : 0)));
    return { ok: false, reden: 'weinig', rest, tekst: KICK_TEKST.weinig(rest) };
  }
  let was;
  for (const k of Array.isArray(sleutel) ? sleutel : [sleutel]) { const w = staat && staat.laatste ? staat.laatste[k] : undefined; if (w != null && (was == null || w > was)) was = w; }
  if (was != null && nu - was < KICK_COOLDOWN_MS) { const rest = Math.ceil((KICK_COOLDOWN_MS - (nu - was)) / 1000); return { ok: false, reden: 'cooldown', rest, tekst: KICK_TEKST.cooldown(rest) }; }
  return { ok: true };
}
export function kickNoteer(staat, sleutel, nu = Date.now()) {
  if (!staat || !staat.laatste) return;
  for (const k of Array.isArray(sleutel) ? sleutel : [sleutel]) staat.laatste[k] = nu;
  const ks = Object.keys(staat.laatste); // oude afkoelingen vallen weg: niets blijft langer dan nodig in het geheugen
  for (const k of ks) if (nu - staat.laatste[k] >= KICK_COOLDOWN_MS) delete staat.laatste[k];
  const rest = Object.keys(staat.laatste); for (let i = 0; i < rest.length - KICK_STAAT_MAX; i++) delete staat.laatste[rest[i]];
}

// ---- de verbodenlijst met een einde: tokens die er tijdelijk niet in mogen. Zelfde gebruik als een Set (has, add, delete, size, values).
export function maakVerbod(nu = () => Date.now()) {
  const m = new Map();
  const schoon = () => { const t = nu(); for (const [k, tot] of m) if (tot <= t) m.delete(k); };
  return {
    add(token, duur = KICK_VERBOD_MS) { m.delete(String(token)); m.set(String(token), nu() + duur); while (m.size > KICK_VERBOD_MAX) m.delete(m.keys().next().value); return this; },
    has(token) { const tot = m.get(String(token)); if (tot == null) return false; if (tot <= nu()) { m.delete(String(token)); return false; } return true; },
    delete(token) { return m.delete(String(token)); },
    get size() { schoon(); return m.size; },
    values() { schoon(); return m.keys(); },
  };
}

// ---- teksten (alleen Nederlands). Namen komen van de avatar die de speler zelf kiest (door dezelfde lijst verboden woorden als sessienamen);
// hier alleen nog schoonmaken tot een korte, zichtbare naam.
export const schoonNaam = (naam) => String(naam || '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 24) || 'Een speler';
export const kickTekst = (naam) => `Stem om ${schoonNaam(naam)} uit de sessie te verwijderen.`;
export const KICK_TEKST = {
  kop: 'Stemming: iemand verwijderen',
  uitleg: 'De anderen beslissen: een meerderheid is genoeg. Geen antwoord is nee. De speler zelf stemt niet mee.',
  voorstel: (voorsteller, doel) => `${schoonNaam(voorsteller)} stelt voor ${schoonNaam(doel)} te verwijderen.`,
  gedaan: 'Je voorstel is gedaan. Wie niet antwoordt telt als nee.',
  bezig: 'Er loopt al een stemming. Wacht even.',
  zelf: 'Je kunt jezelf niet verwijderen. Wil je weg, verlaat dan de sessie.',
  doel: 'Die speler zit niet meer in de sessie.',
  alleen: 'Er is niemand om over te stemmen.',
  weinig: (sec) => `Met twee spelers kan een stemming pas als jullie allebei al twee minuten in de sessie zijn. Nog ${sec > 60 ? `${Math.ceil(sec / 60)} minuten` : `${sec} seconden`}.`,
  cooldown: (sec) => `Je deed net een voorstel. Over ${sec > 60 ? `${Math.ceil(sec / 60)} minuten` : `${sec} seconden`} mag dat weer.`,
  geenReactie: 'Niemand reageerde op je voorstel. Misschien heeft de ander een oudere versie van het spel.',
  ja: (doel) => `De groep koos: ${schoonNaam(doel)} is uit de sessie gezet. De anderen spelen door.`,
  nee: (doel) => `De groep koos niet voor het verwijderen van ${schoonNaam(doel)}. Alles blijft zoals het was.`,
  geenAntwoord: (doel) => `Er kwam te weinig antwoord: ${schoonNaam(doel)} blijft in de sessie.`,
  vervallen: 'De stemming is vervallen: de speler of de voorsteller is al weg.',
  // wat de verwijderde speler ziet; hij verliest niets en speelt weer zijn eigen spel (constitutie 6, ADR 0007)
  weg: 'De andere spelers hebben gestemd: je bent uit deze sessie gezet. Je speelt weer in je eigen spel, waar je gebleven was. Je geld en je voortgang zijn niet aangeraakt. Over tien minuten kun je weer meedoen.',
  // de stemming slaagt tegen wie de sessie draait: het spel gaat eerst over naar de volgende speler (hostwissel), daarna is hij uit de sessie
  wegHostWacht: 'De andere spelers hebben gestemd dat je uit deze sessie gaat. Er loopt nog een wedstrijd: die maak je eerst af, daarna gaat het spel over naar de volgende speler.',
  hostWeg: 'De groep heeft gestemd: het spel gaat over naar de volgende speler.',
  wegHost: 'De andere spelers hebben gestemd: je bent uit deze sessie gezet en het spel gaat verder zonder jou. Je speelt weer in je eigen spel, waar je gebleven was. Je geld en je voortgang zijn niet aangeraakt.',
  knop: 'Stem om te verwijderen',
  knopHulp: 'De andere spelers stemmen mee: een meerderheid beslist. Er verdwijnt niets uit zijn eigen spel.',
  bevestigTitel: (naam) => `Stemming starten om ${schoonNaam(naam)} te verwijderen?`,
};
export const kickUitslagTekst = (ok, reden, doel) => (ok ? KICK_TEKST.ja(doel) : reden === 'vervallen' ? KICK_TEKST.vervallen : reden === 'geen antwoord' ? KICK_TEKST.geenAntwoord(doel) : KICK_TEKST.nee(doel));
