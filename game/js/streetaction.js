// Straatscènes aanraakbaar (#1681, vervolg op #1619): vijf tot acht straatscènes (streetevents.js) hebben een handeling met gevolg in je naam
// (reputationlive.js recordStraat, dagplafond per soort), en een tot drie speldagen later komt de wereld erop terug: een passant
// roept wat je deed (via de herkenning van livingworld.js). De regels zijn puur en node-veilig: geen DOM, geen klok, geen Math.random
// (toeval komt van de aanroeper). streeteventlive.js hangt de handeling aan de scène, livingworld.js leest de vervolgen.
//
// Samen spelen: de scène is van de wereld van wie het spel opende (de figuren staan daar); de handeling en de beloning zijn per speler
// (eigen naam, eigen vervolg, #429). Een gast heeft de scènefiguren alleen in de snapshot: de gastheer stuurt hem de kans (soort en plek,
// streetactionlive.js), hij doet de handeling in zijn eigen spel en meldt het terug, zodat de figuur antwoordt.
export const AFSTAND = 2.6;        // m tot de rolfiguur om te kunnen handelen
export const VERVOLG_MAX = 6;      // hooguit zoveel openstaande vervolgen per speler
export const VERVOLG_DAGEN = [1, 3];

// kind (streetevents.js EVENT_KINDS) -> de handeling. rol: de figuur die je aanspreekt; haak: STRAAT_HAKEN (buurtgroet.js).
export const HANDELINGEN = Object.freeze({
  lekkeband: { rol: 'fietser', label: 'Helpen', sub: 'Even de band plakken', haak: 'helpPassant',
    antwoord: ['Dank je! Nu kan ik tenminste weer fietsen.', 'Een plakset! Jij bent een held.'],
    vervolg: ['Hé, {naam}! Mijn band houdt het nog steeds. Dank je!', '{naam}! De fietser van laatst, weet je nog? Nog steeds droog.'] },
  portemonnee: { rol: 'zoeker', label: 'Meezoeken', sub: 'Help met zoeken', haak: 'helpPassant',
    antwoord: ['Hij zat in mijn andere jas! Dank je.', 'Samen zoeken helpt, ik zocht op de verkeerde plek.'],
    vervolg: ['{naam}! Mijn portemonnee was er nog. In mijn andere jas.', 'Hé, {naam}, jij zocht laatst mee! Ik heb alles weer.'],
    zij: 'vismarktkat', zijTip: ['{naam}! Op de Vismarkt zit een kat op een kist makreel. Teun zoekt iemand met geduld.'] },
  toeristen: { rol: 'toerist', label: 'De weg wijzen', sub: 'Wijs de toeristen de weg', haak: 'helpPassant',
    antwoord: ['Dank u! Dan volgen we de toren.', 'Is het echt die kant op? Dan gaan we.'],
    vervolg: ['{naam}! We hebben de toren gevonden, dankzij jou!', 'Hé, {naam}, de gids van laatst! Het was prachtig.'],
    zij: 'trouwfoto', zijTip: ['{naam}! Een trouwfotograaf zoekt de toren en komt er niet uit. Jij weet de weg, toch?'] },
  hond: { rol: 'baasje', label: 'Helpen vangen', sub: 'Help de hond vangen', haak: 'helpPassant',
    antwoord: ['Bello! Dankjewel, hij luistert nooit naar mij.', 'Gevangen! Ik geef hem een koekje.'],
    vervolg: ['Hé, {naam}! Bello zit netjes aan de lijn, dankzij jou.', '{naam}! Bello vraagt naar je, geloof ik.'],
    zij: 'picknickgans', zijTip: ['{naam}! Bello durft niet langs de gans bij het picknickkleed. Jij kunt dat vast regelen.'] },
  muzikant: { rol: 'muzikant', label: 'Applaus', sub: 'Klap voor de muziek', haak: 'groetTerug',
    antwoord: ['Dank je wel! Een verzoeknummer?', 'Dat is de beste klant van de dag.'],
    vervolg: ['{naam}! Jij klapte laatst. Ik speel het nog elke dag.', 'Hé, {naam}, wil je weer een nummer?'] },
  parkeerruzie: { rol: 'bestuurder', label: 'Sussen', sub: 'Probeer ze te sussen', haak: 'helpPassant',
    antwoord: ['Je hebt gelijk. Rij jij maar. Ik zoek wel verder.', 'Goed, goed. Het is maar een parkeerplek.'],
    vervolg: ['{naam}! Wij zijn alweer vrienden, na dat gedoe met de parkeerplek.', 'Hé, {naam}, bedankt voor het sussen van laatst.'],
    zij: 'snackbaroverlast', zijTip: ['{naam}! Bij de snackbar in de Herenstraat hangt gedoe voor de deur. Jij kunt zo goed sussen.'] },
});
export const HANDELING_KINDS = Object.keys(HANDELINGEN);

export const handelingVoor = (kind) => HANDELINGEN[kind] || null;

// Kan dit nu? ev: de actieve scène { id, rollen: [{ rol, ped }], geholpen }, p: { x, y }. Geeft { rolIndex, ped, h } of null.
export function handelingKans(ev, p) {
  if (!ev || !p || ev.geholpen) return null;
  const h = HANDELINGEN[ev.id];
  if (!h || !Array.isArray(ev.rollen)) return null;
  let best = null, bd = AFSTAND;
  ev.rollen.forEach((a, i) => {
    const ped = a && a.ped;
    if (!ped || a.rol !== h.rol || ped.state === 'dead' || ped.ragdoll) return;
    const d = Math.hypot(ped.x - p.x, ped.y - p.y);
    if (d <= bd) { bd = d; best = { rolIndex: i, ped, h }; }
  });
  return best;
}

// De kans die de gastheer aan de gasten stuurt: alleen soort en plek van de rolfiguur. null: niets te doen.
export function straatKans(ev) {
  if (!ev || ev.geholpen || !HANDELINGEN[ev.id] || !Array.isArray(ev.rollen)) return null;
  const a = ev.rollen.find((r) => r && r.rol === HANDELINGEN[ev.id].rol && r.ped && r.ped.state !== 'dead' && !r.ped.ragdoll);
  return a ? { id: ev.id, x: Math.round(a.ped.x * 10) / 10, y: Math.round(a.ped.y * 10) / 10 } : null;
}
// Bij de gast: de ontvangen kans blijft KANS_GELDIG_S gelden (de gastheer herhaalt hem); daarna is de scène voorbij.
export const KANS_GELDIG_S = 4;
export function leesStraatKans(body, nu) {
  if (!body || !HANDELINGEN[body.id] || !Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(nu)) return null;
  return { id: body.id, x: body.x, y: body.y, tot: nu + KANS_GELDIG_S };
}
// De rolfiguur uit een ontvangen kans, als { id, rollen } zodat handelingKans hem gewoon beoordeelt.
export const kansAlsScene = (kans, nu) => (kans && kans.tot > nu && HANDELINGEN[kans.id] ? { id: kans.id, rollen: [{ rol: HANDELINGEN[kans.id].rol, ped: { x: kans.x, y: kans.y } }] } : null);

const pick = (lijst, roll) => lijst[Math.floor(Math.max(0, Math.min(0.999999, Number(roll) || 0)) * lijst.length)];
export const antwoordVan = (kind, roll = 0) => (HANDELINGEN[kind] ? pick(HANDELINGEN[kind].antwoord, roll) : null);

// Plan een vervolg: na 1 tot 3 speldagen roept iemand er iets over. lijst: de openstaande vervolgen van de speler (wordt niet aangepast).
export function planVervolg(lijst, kind, dag, roll = 0) {
  const h = HANDELINGEN[kind];
  const huidig = Array.isArray(lijst) ? lijst : [];
  if (!h || !Number.isFinite(dag)) return huidig;
  const [a, b] = VERVOLG_DAGEN;
  const wacht = a + Math.floor(Math.max(0, Math.min(0.999999, Number(roll) || 0)) * (b - a + 1));
  const nieuw = huidig.filter((v) => v.kind !== kind);   // één vervolg per soort
  nieuw.push({ kind, van: dag + wacht, tot: dag + wacht + 2 });
  return nieuw.slice(-VERVOLG_MAX);
}

// De echo's die nu gelden (de herkenning van worldecho.js leest { id, roep }); verlopen vervolgen vallen weg.
// Zijverhaal-start (#1681): een vervolg kan ook een tip naar een zijverhaal roepen (h.zij, h.zijTip), zolang de speler het ding van dat
// zijverhaal nog niet heeft. gedaan: functie mid => bool (per speler, uit zijdingBezit); zonder gedaan komt de tip altijd mee.
export function vervolgEchoes(lijst, dag, gedaan = null) {
  if (!Array.isArray(lijst) || !Number.isFinite(dag)) return [];
  return lijst.filter((v) => HANDELINGEN[v.kind] && dag >= v.van && dag <= v.tot)
    .map((v) => {
      const h = HANDELINGEN[v.kind];
      const tip = h.zij && h.zijTip && !(typeof gedaan === 'function' && gedaan(h.zij));
      return { id: 'straat-' + v.kind, roep: tip ? [...h.vervolg, ...h.zijTip] : h.vervolg };
    });
}
// Voor de opslag (#1681): alleen bekende soorten met hele dagen, hoogstens VERVOLG_MAX; een oude of kapotte save geeft een lege lijst.
export const bewaarVervolg = (lijst) => (Array.isArray(lijst) ? lijst.filter((v) => v && HANDELINGEN[v.kind] && Number.isInteger(v.van) && Number.isInteger(v.tot) && v.tot >= v.van)
  .map((v) => ({ kind: v.kind, van: v.van, tot: v.tot })).slice(-VERVOLG_MAX) : []);
export const verlopen = (lijst, dag) => (Array.isArray(lijst) ? lijst.filter((v) => v.tot >= dag) : []);
