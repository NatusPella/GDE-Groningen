// Kennissen met standen (#1618, vervolg op bekenden.js en residents.js). Een vaste bewoner kent je na een paar dagen, maar zei steeds
// hetzelfde en wist niets van hoe het met je ging. Hier staan de standen en wat ze zeggen, puur en zonder DOM, wereld of toeval:
//  - standen op het aantal verschillende dagen dat je hem ontmoette (bekenden.js metCount, zonder meter in beeld):
//      onbekend (0) -> gezicht (1 tot 2: een terugkerend gezicht, hij knikt) -> bekende (3 tot 6) -> goede bekende (7 tot 14) -> vriend (15+);
//  - een terugkerend gezicht heeft nog geen naam voor je, maar jij kent hem van zijn bezigheid: 'de student', 'de winkelmedewerker';
//    wie je beter kent noemt je bij je naam en noem jij hem bij zijn naam;
//  - een reactie op jouw staat (kennisReactie): hij ziet dat je gezocht wordt, gewond bent, rijk bent, nat bent of 's nachts rondloopt, en
//    zegt daar iets bij, alleen tekst (geen nieuwe stem; besluit eigenaar #1679: tekst nu, stem alleen als het TTS-budget over is);
//  - groetKans: bekenden groeten vaker en eerder (een vriend zwaait altijd), een slechte staat maakt hem stiller.
// Samen spelen: per speler en lokaal (de teller is van het apparaat, bekenden.js); een gast hoort zijn eigen stand en zijn eigen naam, de
// bewoner is van de wereld en het rooster is deterministisch uit de kaart. Geen beloning, geen hostrecht.
const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(0.999999, x)) : 0);
const kies = (lijst, roll) => lijst[Math.floor(clamp01(roll) * lijst.length)];

export const STANDEN = Object.freeze(['onbekend', 'gezicht', 'bekende', 'goede-bekende', 'vriend']);
export const GRENZEN = Object.freeze({ gezicht: 1, bekende: 3, 'goede-bekende': 7, vriend: 15 });

export function standVan(dagen) {
  const n = Number.isFinite(dagen) ? dagen : 0;
  if (n >= GRENZEN.vriend) return 'vriend';
  if (n >= GRENZEN['goede-bekende']) return 'goede-bekende';
  if (n >= GRENZEN.bekende) return 'bekende';
  if (n >= GRENZEN.gezicht) return 'gezicht';
  return 'onbekend';
}

// Hoe je hem in gedachten noemt als hij je nog niet bij naam kent: 'de student', 'de zorgmedewerker'.
export const kenNaam = (res) => (res && res.label ? 'de ' + res.label : 'die man of vrouw');

// De staat van de speler, uit de wereld: { sterren, gezondheid (0..100), geld, uur, nat (0..1), naam }. Alles optioneel.
export function kennisContext(w, naam = '') {
  const h = w && w.dayNight && Number.isFinite(w.dayNight.hour) ? w.dayNight.hour : 14;
  return { sterren: (w && w.wanted) | 0, gezondheid: w && Number.isFinite(w.health) ? w.health : 100, geld: (w && w.money) || 0, uur: h, nat: w && w.weather ? w.weather.wet || 0 : 0, naam };
}

// Welke regel van de speler valt hem op? Voorrang: gezocht, gewond, 's nachts, nat, rijk. null als er niets bijzonders is.
export function opvallend(ctx) {
  if (!ctx) return null;
  if ((ctx.sterren | 0) > 0) return 'gezocht';
  if (ctx.gezondheid < 35) return 'gewond';
  if (ctx.uur >= 23 || ctx.uur < 5) return 'nacht';
  if (ctx.nat > 0.4) return 'nat';
  if (ctx.geld >= 5000) return 'rijk';
  return null;
}

const ONBEKEND = { 0: (res, w) => `Moi! ${res.name} hier. ${w || ''}`.trim() };
const REACTIE = Object.freeze({
  gezocht: {
    gezicht: ['Hé, daar heb je die man weer. Ik zie niks, hoor.', 'Ik heb je niet gezien, niemand heeft je gezien.'],
    bekende: ['{naam}, de politie zoekt je. Ik heb niks gezien.', 'Loop maar door, {naam}. Ik ken je niet.'],
    'goede-bekende': ['{naam}! Verstop je maar, ik zeg niks.', 'Ik hou voor je de straat in de gaten, {naam}.'],
    vriend: ['{naam}, kom, hier is het veilig. Ik dek je.', 'Als ze vragen: je was hier nooit, {naam}.'],
  },
  gewond: {
    gezicht: ['Gaat het wel? Je ziet er pips uit.', 'Zit daar een pleister op?'],
    bekende: ['{naam}, wat zie jij eruit. Ga even zitten.', 'Dat ziet er pijnlijk uit, {naam}.'],
    'goede-bekende': ['{naam}! Wat is er gebeurd? Kom, ik haal thee.', 'Je ziet bleek, {naam}. Neem rust.'],
    vriend: ['{naam}, jij moet naar huis en slapen. Nu.', 'Ik loop met je mee, {naam}, je ziet er niet uit.'],
  },
  nacht: {
    gezicht: ['Laat nog, hè?', 'Ook nog wakker.'],
    bekende: ['Nog zo laat op straat, {naam}?', '{naam}, het is middernacht, hè.'],
    'goede-bekende': ['{naam}! Slaap je nooit?', 'Weer zo laat, {naam}. Het is toch geen werk?'],
    vriend: ['{naam}, naar bed jij. Ik ben ook al bijna weg.', 'Kom je ook nog even een nachtkoffie halen, {naam}?'],
  },
  nat: {
    gezicht: ['Lekker weertje, hè.', 'Nat, hè?'],
    bekende: ['Je bent doorweekt, {naam}!', 'Zonder paraplu, {naam}?'],
    'goede-bekende': ['{naam}, kom onder mijn paraplu staan.', 'Ik leen je mijn jas, {naam}, jij verzuipt.'],
    vriend: ['{naam}, binnen! Ik zet koffie.', 'Je bent zo nat als een eend, {naam}.'],
  },
  rijk: {
    gezicht: ['Je ziet er welvarend uit.', 'Mooie jas heb je aan.'],
    bekende: ['De zaken gaan goed, {naam}?', 'Zo te zien loopt het, {naam}.'],
    'goede-bekende': ['{naam}! Mag ik een lening? Grapje.', 'Jij hebt het goed voor elkaar, {naam}.'],
    vriend: ['{naam}, jij trakteert vandaag, toch?', 'Als jij het niet doet, wie dan, {naam}?'],
  },
});
const GEWOON = Object.freeze({
  gezicht: ['Moi! Jou zag ik gisteren ook al.', 'Hé, jou ken ik van gezicht.', 'Moi, ik zie je hier vaker.'],
  bekende: ['Moi {naam}!', 'Dag {naam}, alles goed?', '{naam}! Moi moi!'],
  'goede-bekende': ['Daar is {naam} weer!', 'Moi {naam}! Lang niet gezien?', '{naam}! Alles goed?'],
  vriend: ['{naam}! Mijn favoriete mens van de straat!', 'Moi {naam}, ouwe makker!', 'Daar is {naam}, de beste!'],
});
const metNaam = (s, naam) => (naam ? s.replaceAll('{naam}', naam) : s.replaceAll(', {naam}', '').replaceAll(' {naam}', '').replaceAll('{naam}! ', '').replaceAll('{naam}, ', '').replaceAll('{naam}', ''));

// De reactie van een bewoner op een speler met deze staat: de regel die hij zegt. res: { name, label }, dagen: metCount, ctx: kennisContext, roll 0..1.
// Onbekend: zijn eigen naam en wat hij doet (werk). Een bewoner reageert alleen op je staat als hij je kent (gezicht of beter).
export function kennisReactie(res, dagen, ctx, roll = 0.5, werk = '') {
  if (!res || !res.name) return null;
  const stand = standVan(dagen);
  if (stand === 'onbekend') return ONBEKEND[0](res, werk);
  const naam = ctx && ctx.naam ? ctx.naam : '';
  const bij = opvallend(ctx);
  // met de staat van de speler erbij: iets over hoe het met je gaat in iets meer dan de helft van de keren, anders de gewone groet
  const gebruik = bij && roll < 0.55 ? REACTIE[bij][stand] : GEWOON[stand];
  return metNaam(kies(gebruik, (roll * 7.31) % 1), naam);
}

// Hoe vaak hij je groet ten opzichte van een vreemde: bekenden eerder, een vriend altijd; een gezochte speler maakt iedereen stiller.
export function groetKans(stand, ctx = null) {
  const basis = { onbekend: 1, gezicht: 1.25, bekende: 1.6, 'goede-bekende': 2.2, vriend: 3 }[stand] || 1;
  return (ctx && (ctx.sterren | 0) > 0 ? basis * 0.6 : basis);
}

// Zwaait hij terug als jij hem groet? Een vriend altijd, een goede bekende bijna, een bekende vaak, de rest soms.
export function zwaaitTerug(stand, roll) {
  const k = { onbekend: 0.15, gezicht: 0.4, bekende: 0.7, 'goede-bekende': 0.9, vriend: 1 }[stand] || 0.15;
  return clamp01(roll) < k;
}

// Een getuige die je kent laat zich makkelijker ompraten ("Sorry, hier", praatterug.js): het bedrag wordt een deel van de gewone som.
// Een vreemde vraagt het volle bedrag, een vriend maar een kwart. Een gezochte speler (al sterren) krijgt geen korting: dan is het te laat.
export function sorryKorting(stand, sterren = 0) {
  if ((sterren | 0) > 0) return 1;
  return { onbekend: 1, gezicht: 0.95, bekende: 0.8, 'goede-bekende': 0.5, vriend: 0.25 }[stand] || 1;
}

// Een groepje passanten groet samen: de regel komt van wie je het best kent, "allemaal" als er meer dan twee zijn. standen: de standen van de groepsleden.
// Geeft null bij een groep van één (dan geldt de gewone groet) of als niemand je kent.
export const GROEP_LIJNEN = Object.freeze({
  gezicht: ['Moi!', 'Moi, hè?'],
  bekende: ['Moi, daar is hij weer!', 'Moi! Zo ken ik je wel.'],
  'goede-bekende': ['Hé, moi! Kom er even bij staan!', 'Moi! Mooi dat we je zien.'],
  vriend: ['Hé, daar is onze vriend! Moi!', 'Moi, maat! Alles goed?'],
});
export const GROEP_ALLEMAAL = 'Moi allemaal!';
export function groepsGroet(standen, roll = 0.5) {
  if (!Array.isArray(standen) || standen.length < 2) return null;
  let best = 0;
  for (const s of standen) best = Math.max(best, STANDEN.indexOf(s));
  if (best <= 0) return null;
  if (standen.length > 2 && best <= 1) return GROEP_ALLEMAAL;
  const lijst = GROEP_LIJNEN[STANDEN[best]];
  return lijst[Math.min(lijst.length - 1, Math.floor(clamp01(roll) * lijst.length))];
}

// Wie ken je? [[bewoner-id, dagen], ...] voor de bewoners die je al eens zag (hoogstens 80): een gast stuurt dit mee met zijn sorry, want de
// teller staat op zijn eigen apparaat en de getuige is van de wereld van de host. teller(id) = aantal ontmoetingsdagen.
export const KENNIS_MAX = 80;
export function kennisLijst(roster, teller) {
  const uit = [];
  for (const res of roster || []) {
    if (!res || uit.length >= KENNIS_MAX) continue;
    const n = teller(res.id);
    if (n > 0) uit.push([res.id, n]);
  }
  return uit;
}
// De dagen die een (mogelijk kapot of vijandig) lijstje over deze bewoner zegt; 0 als hij er niet in staat.
export function dagenUitLijst(lijst, id) {
  if (!Array.isArray(lijst) || id === undefined || id === null) return 0;
  for (const e of lijst.slice(0, KENNIS_MAX)) if (Array.isArray(e) && e[0] === id && Number.isFinite(e[1])) return Math.max(0, e[1]);
  return 0;
}

// Wie loopt er met deze voorbijganger mee (binnen GROEP_M, niet vluchtend, neer of aan de telefoon)? De groeter zelf staat voorop.
export const GROEP_M = 3.5;
export function groepRond(p, peds, reach = GROEP_M) {
  const uit = [p];
  for (const q of peds || []) {
    if (!q || q === p || uit.length >= 6 || q.isCop || q.agent || q.scene || q.ragdoll || q.state === 'dead' || q.state === 'flee' || q.state === 'call' || q.state === 'knockedDown') continue;
    if (Math.hypot(q.x - p.x, q.y - p.y) <= reach) uit.push(q);
  }
  return uit;
}
