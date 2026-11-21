// Builds a self-contained feedback pack for the owner: one folder with an index.html (works offline by
// double click), downsized JPEGs and a few audio clips. Image first: one item at a time, big picture,
// one line of text, big buttons, keyboard driven, and a button that copies a compact Dutch summary.
//   node scripts/owner_feedback_pack.mjs                 build into <parent of the main checkout>/GDE-feedbackpakket
//   node scripts/owner_feedback_pack.mjs --out=<dir>     choose the folder (keep it outside the repo)
//   node scripts/owner_feedback_pack.mjs --open          open index.html afterwards (Windows: cmd start)
//   node scripts/owner_feedback_pack.mjs --list          only print the item list (no files)
//   node scripts/owner_feedback_pack.mjs --no-resize     copy PNGs as they are (no headless Chrome; can get big)
// Idempotent: a second run refreshes the page and only converts pictures whose source changed. Sources come
// from the working tree first, then from the local branches (git show), so merged branches simply win.
// The page makes no network requests; choices live in localStorage under gde-feedbackpakket-v1 (this file only).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STORAGE_KEY = 'gde-feedbackpakket-v1';
const MAX_W = 1280;
const JPEG_Q = 82;

export const STD_OPTIONS = [
  { v: 'akkoord', l: 'Akkoord' },
  { v: 'aanpassen', l: 'Aanpassen' },
  { v: 'schrappen', l: 'Schrappen' },
  { v: 'weet', l: 'Weet ik niet' },
];
const CAST_OPTIONS = [
  { v: 'akkoord', l: 'Klopt' },
  { v: 'aanpassen', l: 'Klopt deels' },
  { v: 'schrappen', l: 'Klopt niet' },
  { v: 'weet', l: 'Weet ik niet' },
];
const MORE_OPTIONS = [
  { v: 'akkoord', l: 'Genoeg zo' },
  { v: 'aanpassen', l: 'Toon meer' },
  { v: 'schrappen', l: 'Ander onderwerp' },
  { v: 'weet', l: 'Weet ik niet' },
];

// ---------------------------------------------------------------- sources

function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
}
const refCache = new Map();
function resolveRef(ref) {
  if (refCache.has(ref)) return refCache.get(ref);
  let out = null;
  for (const cand of [ref, 'origin/' + ref]) {
    if (git(['rev-parse', '--verify', '-q', cand + '^{commit}'])) { out = cand; break; }
  }
  refCache.set(ref, out);
  return out;
}
// bytes of a repo file: working tree first, then the given refs (branches), then origin/main
export function readSource(rel, refs = []) {
  const wt = path.join(ROOT, rel);
  if (fs.existsSync(wt)) return fs.readFileSync(wt);
  for (const r of [...refs, 'origin/main']) {
    const ref = resolveRef(r);
    if (!ref) continue;
    const b = git(['show', ref + ':' + rel]);
    if (b) return b;
  }
  return null;
}
const readText = (rel, refs) => { const b = readSource(rel, refs); return b ? b.toString('utf8').replace(/\r\n/g, '\n') : null; };

function pngSize(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  return null;
}

// ---------------------------------------------------------------- items

const B = 'docs/beeld-21-11/';
const ECHT = 'echt';
const MOCK = 'mock';
const img = (p, cap, kind = ECHT, ref) => ({ src: B + p, cap, kind, ref });
const NIEUW = 'beeld-nieuw-21-11';
const BR = 'beeldronde/';
const FM = 'feedback-menus/';

// each item: id (stable), tab, title, ask (one line), images or lines, options
function uiItems() {
  const a = [];
  const add = (id, title, ask, images, extra = {}) => a.push({ id, tab: 'UI', title, ask, images, kind: 'beeld', options: STD_OPTIONS, ...extra });
  // 1. start and choice card
  add('UI-start-01', 'Keuzekaart: Hoe wil je spelen?', 'Is meteen duidelijk wat Alleen en Samen doen, en staat de kaart goed op het scherm?',
    [img('nieuw/01-keuzekaart-hoe-wil-je-spelen-1920.png', 'Keuzekaart bij een nieuw spel', ECHT, NIEUW)]);
  add('UI-start-02', 'Naamscherm', 'Is dit scherm eenvoudig genoeg voor de allereerste start?',
    [img('nieuw/02-naamscherm-1920.png', 'Leeg', ECHT, NIEUW), img('nieuw/03b-naamscherm-akkoord-1920.png', 'Ingevuld met akkoord', ECHT, NIEUW)]);
  add('UI-start-03', 'Laadscherm', 'Zijn balk en statusregel leesbaar en kloppen ze bij elkaar?',
    [img('nieuw/08-laadscherm-1-1920.png', 'Laden, deel 1', ECHT, NIEUW), img('nieuw/08-laadscherm-2-1920.png', 'Laden, deel 2', ECHT, NIEUW), img(BR + 'laadbench2/lsave1-laadscherm-echt-1920.png', 'Laden van een bewaard spel')]);
  // 2. HUD
  add('UI-hud-01', 'HUD met doel op de minikaart', 'Zie je in een oogopslag waar je heen moet (route, afstand, doelbalk)?',
    [img('nieuw/20-hud-waypoint-minimap-1920.png', 'Te voet, eigen waypoint', ECHT, NIEUW), img(BR + 'menu/26-minikaart-hud-1920.png', 'Minikaart in de HUD')]);
  add('UI-hud-02', 'Minikaart: pijlen voor doelen buiten beeld', 'Welk ontwerp wil je (A, B of C), of geen?',
    [img('minimap-pijlen/vergelijking.png', 'Vergelijking', MOCK), img('minimap-pijlen/ontwerp-a.png', 'Ontwerp A', MOCK), img('minimap-pijlen/ontwerp-b.png', 'Ontwerp B', MOCK), img('minimap-pijlen/ontwerp-c.png', 'Ontwerp C', MOCK)]);
  add('UI-hud-03', 'Wanted: een systeem', 'Is de nieuwe wanted-balk duidelijker dan de oude?',
    [img('wanted/mock-oud-nieuw.png', 'Eerder en nu', MOCK), img(BR + 'hud3/52-hud-rijden-politie-wanted-minikaartlabel-1920.png', 'Rijden met wanted')]);
  add('UI-hud-04', 'Meldingen met timer', 'Zijn de meldingen rustig genoeg en lang genoeg te lezen?',
    [img('meldingen/meldingen-mock-1500.png', 'Meldingen', MOCK), img('meldingen/meldingen-mock-beweging-beperkt-1500.png', 'Met beperkte beweging', MOCK)]);
  add('UI-hud-05', 'Overslaan met een toetsplaatje', 'Is het toetsplaatje goed te zien en te begrijpen?',
    [img('keycap-skip/na.png', 'Na de fix', MOCK), img('keycap-skip/voor.png', 'Voor de fix', MOCK), img('nieuw/90-overslaan-hint-opening-1920.png', 'In de openingsfilm', ECHT, NIEUW)]);
  add('UI-hud-06', 'HUD te voet en in de auto', 'Staat alles op de goede plek en is het niet te druk?',
    [img(FM + '50-hud-te-voet-1920.png', 'Te voet'), img(FM + '51-hud-rijden-compacte-snelheidsmeter-1920.png', 'Rijden, compacte snelheidsmeter'), img(FM + '55-hud-kaarten-tip-missie-geld-1920.png', 'Kaarten: tip, missie, geld')]);
  // 3. map and popups
  add('UI-kaart-01', 'Kaart met route en legenda', 'Is de grote kaart rustig en zijn route en pins duidelijk?',
    [img('nieuw/31-kaart-route-legenda-pins-1920.png', 'Route, legenda en pins', ECHT, NIEUW), img(FM + '21-kaart-zoom-3-1920.png', 'Niveau 3')]);
  add('UI-kaart-02', 'Reispopup op de kaart', 'Past de popup, en is de keuze trein, bus, taxi of zelf gaan duidelijk?',
    [img('nieuw/33-kaart-reispopup-reis-erheen-1920.png', 'Nieuwe reispopup', ECHT, NIEUW), img('kaart-eerste-keer/nieuw-reis-popup-1920.png', 'Reispopup (eerdere ronde)', MOCK), img('kaart-eerste-keer/oud-reis-uitklap-1920.png', 'Oud: uitklap', MOCK)]);
  add('UI-kaart-03', 'Kaart: uitleg de eerste keer', 'Is de uitleg kort en duidelijk genoeg?',
    [img('nieuw/30-kaart-zo-werkt-de-kaart-1920.png', 'Uitleg in het spel', ECHT, NIEUW), img('kaart-eerste-keer/nieuw-eerste-keer-rustig-drukwerk-1920.png', 'Rustig drukwerk', MOCK), img('kaart-eerste-keer/oud-eerste-keer-1920.png', 'Oud', MOCK)]);
  add('UI-kaart-04', 'Kaartlagen: stad, streek, provincie', 'Is de kaart bij elke zoom mooi en leesbaar?',
    [img('kaart/kaartlagen-na-kaart-z1-1920x1080.png', 'Niveau 1, nu'), img('kaart/kaartlagen-na-kaart-z3-1920x1080.png', 'Niveau 3, nu'), img('kaart/kaartlagen-na-kaart-z6-1920x1080.png', 'Niveau 6, nu'), img('kaart/kaartlagen-voor-kaart-z3-1920x1080.png', 'Niveau 3, eerder')]);
  add('UI-popin-01', 'Pop-in van gebouwen en voertuigen', 'Zie je nog dingen plotseling verschijnen? Vergelijk eerder en nu.',
    [img('popin/na-heli-3.png', 'Helikopter, nu'), img('popin/voor-heli-3.png', 'Helikopter, eerder'), img('popin/na-foot-3.png', 'Te voet, nu'), img('popin/voor-foot-3.png', 'Te voet, eerder')]);
  // 4. Spullen
  add('UI-spullen-01', 'Spullen: alles wat je hebt', 'Is het raster met filters en detail helder en mooi?',
    [img('spullen-ui/alles-nieuw-1920.png', 'Alles, nieuw', MOCK), img('spullen-ui/wapens-nieuw-1920.png', 'Wapens, nieuw', MOCK), img('spullen-ui/detail-kleding-nieuw-1920.png', 'Kleding, detail', MOCK), img('spullen-ui/alles-oud-1920.png', 'Alles, oud', MOCK)]);
  add('UI-spullen-02', 'Spullen met 3D-model', 'Werkt het draaibare model en is de uitleg erbij genoeg?',
    [img('nieuw/41-spullen-detail-3d-model-1920.png', 'Geldstapel als 3D-model', ECHT, NIEUW), img(FM + '06-escape-spullen-1920.png', 'Spullen in het pauzemenu')]);
  // 5. clothes
  add('UI-kleding-01', 'Kleding en kapper', 'Zijn de kapsels, kleuren en pashokjes zoals je ze wilt?',
    [img('kleding/kapper.png', 'Kapper: stijlen en kleuren', MOCK), img('kleding/pashokje.png', 'Pashokje', MOCK), img('kleding/shop.png', 'Winkel', MOCK), img('kleding/kast.png', 'Kast', MOCK), img('kleding/npc.png', 'Voorbijgangers', MOCK)]);
  // 6. tuning
  add('UI-tuning-01', 'Tuning: lak, carrosserie, velgen', 'Is het tuningscherm duidelijk en prettig te bedienen?',
    [img('tuning/ui-lak.png', 'Lak', MOCK, 'epic-tuning-21-11'), img('tuning/ui-carrosserie.png', 'Carrosserie', MOCK, 'epic-tuning-21-11'), img('tuning/ui-velgen.png', 'Velgen', MOCK, 'epic-tuning-21-11')]);
  add('UI-tuning-02', 'Getunede voertuigen en de snackwagen', 'Zien de voertuigen er goed uit bij dag en nacht?',
    [img('tuning/voertuigen-dag.png', 'Voertuigen, dag', ECHT, 'epic-tuning-21-11'), img('tuning/voertuigen-nacht.png', 'Voertuigen, nacht', ECHT, 'epic-tuning-21-11'), img('tuning/snackwagen-dag.png', 'Snackwagen, dag', ECHT, 'epic-tuning-21-11')]);
  // 7. departures board
  add('UI-bord-01', 'Vertrekbord op het station', 'Is het bord leesbaar en is duidelijk wat live is en wat rooster?',
    [img('nieuw/70-station-vertrekbord-1920.png', 'In het spel', ECHT, NIEUW), img('vertrekbord/oud-nieuw-live.png', 'Eerder en nu, live', MOCK), img('vertrekbord/staten.png', 'Alle staten', MOCK)]);
  // 8. interiors
  add('UI-interieur-01', 'Interieurs: horeca en winkels', 'Voelen de binnenruimtes echt en herkenbaar?',
    [img('interieurs/horeca_kroeg.png', 'Kroeg'), img('interieurs/horeca_cafe.png', 'Cafe'), img('interieurs/winkel_bakker.png', 'Bakker'), img('interieurs/winkel_supermarkt.png', 'Supermarkt'), img('interieurs/winkel_kapper.png', 'Kapper')]);
  add('UI-interieur-02', 'Interieurs: publiek en wonen', 'Zijn kerk, politiebureau, kantoor en woning goed gelukt?',
    [img('interieurs/kerk.png', 'Kerk'), img('interieurs/publiek_politie.png', 'Politiebureau'), img('interieurs/kantoor.png', 'Kantoor'), img('interieurs/woning.png', 'Woning'), img('interieurs/garage_werkplaats.png', 'Garage')]);
  // 9. Bezit and football
  add('UI-bezit-01', 'Bezit: de boerderij', 'Is dit scherm een goede basis voor Bezit (boerderij, panden)?',
    [img(FM + '08-escape-boerderij-1920.png', 'Boerderij in het pauzemenu'), img(FM + '07-escape-garage-1920.png', 'Garage')]);
  add('UI-voetbal-01', 'Voetbal: penalty en uitleg', 'Is het duidelijk hoe je richt en schiet?',
    [img(BR + 'missies2/p2-penalty-richten-1920.png', 'Richten'), img(BR + 'wereld2/x1-penalty-uitleg-1920.png', 'Uitleg')]);
  // 10. benchmark, opening, world colour
  add('UI-bench-01', 'Benchmark: start en resultaat', 'Is het resultaatscherm duidelijk (wat is goed, wat kun je doen)?',
    [img(BR + 'hud3/42-benchmark-resultaatscherm-1920.png', 'Resultaat'), img(BR + 'laadbench2/q2-benchmark-na-klik-1920.png', 'Na de klik'), img(FM + '41-benchmark-lopend-1920.png', 'Tijdens de benchmark')]);
  add('UI-kleur-01', 'Wereldkleur: drukwerk-grading', 'Welke sfeer wil je: de wereld als zomers drukwerk?',
    [img('wereldkleur-grading/1-grotemarkt-dag-oud-subtiel-drukwerk-benadering.png', 'Grote Markt, dag', MOCK, 'wereldkleur-ds3-21-11'), img('wereldkleur-grading/3-grotemarkt-avond-oud-subtiel-drukwerk-benadering.png', 'Grote Markt, avond', MOCK, 'wereldkleur-ds3-21-11'), img('wereldkleur-grading/5-binnenstad-regen-oud-subtiel-drukwerk-benadering.png', 'Binnenstad, regen', MOCK, 'wereldkleur-ds3-21-11'), img('wereldkleur-grading/6-ommeland-oud-subtiel-drukwerk-benadering.png', 'Ommeland', MOCK, 'wereldkleur-ds3-21-11')]);
  add('UI-kleur-02', 'Wereldkleur: de wereld nu', 'Is de kleur van de wereld mooi en rustig genoeg?',
    [img('wereldkleur/overzicht.png', 'Overzicht van plekken'), img(BR + 'wereld/w17-wereldkleur-k2-ommeland-1920.png', 'Ommeland')]);
  // 11. menus and Samen
  add('UI-menu-01', 'Pauzemenu: overzicht', 'Is het pauzemenu rustig en vind je wat je zoekt?',
    [img(FM + '01-escape-overzicht-1920.png', 'Overzicht'), img(FM + '02-escape-verhaal-1920.png', 'Verhaal'), img(FM + '04-escape-loopbanen-1920.png', 'Loopbanen')]);
  add('UI-samen-01', 'Samen spelen: keuze en start', 'Zijn de keuzes voor Samen spelen duidelijk en veilig?',
    [img('ds/samen-keuze-menu/1280x720-samenkeuze.png', 'Keuze', MOCK), img('ds/samen-keuze-menu/1280x720-samen-starten.png', 'Starten', MOCK), img('ds/samen-keuze-menu/1280x720-opgeslagen-spellen.png', 'Opgeslagen spellen', MOCK)]);
  add('UI-moeilijkheid-01', 'Moeilijkheid per spel', 'Is dit het niveau en de opties die je wilt (zonder beeld, nog niet bekeken)?', [], {
    kind: 'tekst', lines: [
      'Elk opgeslagen spel heeft een niveau: Ontspannen, Standaard of Uitdagend.',
      'Opties los te zetten: politie, verkeer, schade, rij-assist, quicktime-events, tijd en medailles, voetbal, beloning, hints.',
      'Bij een nieuw spel vraagt het spel eerst: Hoe pittig moet het zijn? Standaard is voorgekozen.',
      'Later aan te passen onder Instellingen, Moeilijkheid.',
    ], src: 'CHANGELOG.md (#1169)',
  });
  a.push({ id: 'UI-meer-01', tab: 'UI', title: 'Meer beelden?', ask: 'Dit is een selectie. Wil je meer zien?', images: [], kind: 'meer', options: MORE_OPTIONS,
    lines: ['Er zijn nog veel meer beelden: de hele pauzemenu-reeks, missies, wereldplekken en de samen-vensters.', 'Kies "Toon meer" en schrijf erbij welk onderwerp (bijvoorbeeld Loopbanen, Prestaties, Garage).'] });
  return a;
}

function storyItems() {
  const a = [];
  const add = (id, title, ask, lines, extra = {}) => a.push({ id, tab: 'VERHAAL', title, ask, images: [], kind: 'tekst', options: STD_OPTIONS, lines, ...extra });
  add('VH-kern-01', 'De kern van het verhaal', 'Is dit het verhaal dat je wilt vertellen?', [
    'Tammo en Tessa (24, net afgestudeerd, werkloos) zijn vijf jaar vrienden en bang elkaar kwijt te raken.',
    'Hun echte doel is een plek in de wereld; de frietwagen is pas rond akte 4 en 5 de twist.',
    'Tammo is vijf jaar stiekem verliefd, Tessa is er een beetje blind voor. Zoet en komisch.',
    'Jelle Terpstra, een bureaucratische Friese snackbaron, koopt Grunn plakje voor plakje op.',
    'Hij wordt verslagen met bureaucratie en vette snacks, nooit met geweld.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md en RUGGENGRAAT.md' });
  add('VH-slogan-01', 'De slogan', 'Welke slogan gebruiken we voor trailer, winkelpagina en titelkaart?', [
    'A: Ontdek jezelf in Grunn (met vette snacks).',
    'B: Twee afgestudeerden. Eén frietwagen. Geen plek.',
    'De trailer en de test gebruiken voorlopig nog B; jij kiest.',
  ], { options: [{ v: 'a', l: 'A: Ontdek jezelf in Grunn' }, { v: 'b', l: 'B: Twee afgestudeerden...' }, { v: 'c', l: 'Anders (schrijf erbij)' }, { v: 'weet', l: 'Weet ik niet' }], src: 'VERHAALCANON-21-11.md §5' });
  add('VH-akte1-01', 'Akte 1: Moi, Grunn (Stad, 14 tot 17 aug)', 'Klopt dit als begin?', [
    'Doel: 150 euro verdienen en inschrijven voor de Noordelijke Snackprijs, de enige weg naar een standplaats.',
    'Jelle koopt de markt op; in het Loket koopt hij zelfs de rij.',
    'Hoogtepunten: openingsparodie, de stunt zonder kras, de duif voor het museum, de lege vitrine.',
    'Einde: de Gouden Eierbal is al weg; Jelle zegt het zelf op de radio.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §2' });
  add('VH-akte2-01', 'Akte 2: Het Noorden is groot (18 tot 20 aug)', 'Klopt dit als midden?', [
    'Oma Trijntje geeft het recept van 1953, met vijf ingrediënten van vijf vrienden.',
    'Tessa de boerendochter haalt het recept binnen met haar kennis; op de zandplaat volgt een lange blik.',
    'Jelle koopt de eieren, het zout en het vet: het recept lijkt verloren.',
    'Tessa en Tammo openen samen de boerderij.',
  ], { src: 'FILMSCRIPT-21-11.md, beat sheet' });
  add('VH-akte3-01', 'Akte 3: Aan de Eems (21 tot 23 aug)', 'Is dit een goede wending?', [
    'Bezit gaat open en de wagen krijgt een stek.',
    'De kus valt in de botsauto\'s op de kermis.',
    'Nog niet in beeld gespeeld door een mens.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §7' });
  add('VH-akte4-01', 'Akte 4: Zuidwaarts (23 tot 26 aug)', 'Is dit het juiste dieptepunt?', [
    'Voetbal en regio-reizen gaan open.',
    'Het beleg van Bourtange en de ruzie zijn het dieptepunt.',
    'Deze akte is nog niet gebouwd in de verhaal-epic.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §2 en §6' });
  add('VH-akte5-01', 'Akte 5: Ontzet (26 tot 28 aug)', 'Is dit een goede finale?', [
    'De finale is een echte wedstrijd: Ontzet, met de beste eierbal en alle bondgenoten.',
    'Tammo zegt zijn vijf woorden: "Ik wil bij jou blijven." Tessa: "Dat bedoelde ik ook." Ze zijn een stel.',
    'Jelle valt met zijn eigen vergunning en een formulier in drievoud, niet met geweld.',
    'Epiloog: standplaats op de Vismarkt; Jelle geeft uit eigen beweging drie plakjes terug.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §2' });
  add('VH-deel4-01', 'Deel 4: Nazomer en de open wereld', 'Past een stil, warm deel na de finale?', [
    'Kort en warm, zonder falen of tijdslimiet: inpakken, de wisselwoning en terug naar Loppersum.',
    'Slotscène bij de Fjord Frituur: "Thuis is waar de kar staat."',
    'Daarna is er geen hoofdlijn meer: Bezit, boerderij, voetbal, de frietwagenketen en de provincie staan open.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §2' });
  add('VH-relatie-01', 'Tammo en Tessa: hun taal', 'Zijn dit de juiste zinnen en rituelen voor het paar?', [
    '"Voor de grip." begint als excuus en wordt een liefdesverklaring.',
    '"Ik zeg niks. Dat is ook een antwoord." en "Kon minder." (het Groningse understatement).',
    '"Rijden, niet praten." en "Dat bedoelde ik ook."',
    'Hij maakt de thee, zij kiest de muziek; het kaartje van de Kiezelweek hangt aan de koelkast.',
  ], { src: 'VERHAAL-RELATIE-21-11.md §2' });
  add('VH-jelle-01', 'Jelle Terpstra, de rivaal', 'Is dit de tegenstander die je wilt?', [
    'Rijk, lang, bureaucratisch, arrogant en tegelijk lief ("Foar mem").',
    'Hij doet het voor zijn moeder Mem (91), die dat eigenlijk niet nodig vindt.',
    'Aan het eind komt de verzoening: Groningers en Friezen komen weer samen.',
  ], { src: 'RUGGENGRAAT.md, lijn C' });
  add('VH-opening-01', 'De openingsfilm', 'Is dit een goede opening voor een nieuw spel?', [
    'Ongeveer 3 minuten (maximaal 4), vóór je eerste stap in het spel.',
    'Opent met Rikus op de radio: "Augustus. In Grunn heet dat zomer."',
    'Alleen Tammo en Tessa krijgen een naamkaart; de rest volgt later.',
    'Titelkaart met de slogan; houd Spatie ingedrukt om over te slaan.',
  ], { src: 'OPENING-FILMSCRIPT-21-11.md' });
  add('VH-trailer-01', 'De verhaaltrailer (75 seconden)', 'Verkoopt dit het spel zoals jij het wilt?', [
    'Zonder spoilers: twee vrienden zonder plan, een stad in de zomer, een Fries in een blauw colbert, een man met duiven.',
    'De snackwagen komt er bewust niet in voor.',
    'Komische beat vlak voor het einde: een stilte, dan "...Kon minder."',
  ], { src: 'TRAILER-FILMSCRIPT-21-11.md' });
  add('VH-samen-01', 'Het verhaal bij Samen spelen', 'Klopt deze verdeling voor Samen spelen?', [
    'Iedereen is lokaal de hoofdpersoon (Tammo of Tessa); de ander is een partner-NPC.',
    'De wereld is van wie het spel opende; voortgang en beloning zijn per speler. Niemand verliest iets.',
    'Open punt: een gezamenlijke romantische scène voor twee spelers is niet ontworpen. Voorstel: lokaal tonen, de ander als avatar op de achtergrond.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §4 en §6' });
  add('VH-bezit-01', 'Wanneer gaat Bezit open?', 'Na welke akte ontgrendelt Bezit (boerderij, panden)?', [
    'Het ontwerp zegt: na akte 1 (de eerste akte van het notariaat).',
    'De poort in de code staat op akte 3.',
    'Dit is een besluit dat jij moet nemen.',
  ], { options: [{ v: 'akte1', l: 'Na akte 1' }, { v: 'akte3', l: 'Na akte 3' }, { v: 'anders', l: 'Anders (schrijf erbij)' }, { v: 'weet', l: 'Weet ik niet' }], src: 'VERHAAL-SYNOPSIS-21-11.md §6.2' });
  add('VH-dieptepunt-01', 'Dieptepunt (M20) te zwaar?', 'Laten we M20 zo, of splitsen we hem?', [
    'M20 draagt het beleg, de fierljep, Mems afname, het vasthouden van de bal en de ruzie.',
    'Dat is meer dan 15 minuten speeltijd; splitsen is een optie.',
  ], { options: [{ v: 'zo', l: 'Zo laten' }, { v: 'splitsen', l: 'Splitsen' }, { v: 'anders', l: 'Anders (schrijf erbij)' }, { v: 'weet', l: 'Weet ik niet' }], src: 'VERHAAL-SYNOPSIS-21-11.md §6.8' });
  add('VH-beppe-01', 'Beppe: een warme maar zachte afscheidslijn', 'Is dit de juiste omgang met Beppe?', [
    'Tammo\'s Friese oma: eerst een hartelijk huisbezoek waarin ze Tessa voor het eerst ziet.',
    'Een paar missies later overlijdt ze; de herinnering blijft (Beppes huis).',
    'Ze heeft geen stem. Rustig, zonder getoond leed.',
  ], { src: 'VERHAAL-SYNOPSIS-21-11.md §1' });
  add('VH-inspiratie-01', 'Inspiratie uit vier duo-relaties', 'Mag dit als gereedschapskist dienen (niets is canon zonder jouw ja)?', [
    'Vier duo-relaties uit jeugd- en comedyseries: wat werkt voor humor, archetypes en tempo. Niets is letterlijk overgenomen.',
    'Open vraag: één titel kon niet worden gevonden. Klopt de schrijfwijze, of weet je de omroep of het jaar?',
  ], { src: 'VERHAAL-INSPIRATIE-21-11.md §1 en §6' });
  return a;
}

// ---- humor: the veto list, parsed from docs/verhaal/HUMOR-KEUZELIJST.md
const HUMOR_REFS = ['epic-verhaal-21-11', 'opening-trailer-benchmark-21-11', 'epic-bezit-21-11'];
export function parseHumor(md) {
  if (!md) return [];
  const sens = [];
  const top = md.split('## Lage zekerheid')[0];
  for (const m of top.matchAll(/^- \*\*([A-Z0-9-]+)\*\* \(([^)]*), ([^)]*)\)/gm)) sens.push({ id: m[1], scene: m[2], speaker: m[3] });
  const alt = md.split('## De alternatieven per beat')[1] || '';
  const blocks = alt.split(/\n(?=\*\*[A-Z0-9-]+\*\* \()/);
  const byId = new Map();
  for (const b of blocks) {
    const h = b.match(/^\*\*([A-Z0-9-]+)\*\* \(([^)]*)\): (.*)$/m);
    if (!h) continue;
    const vars = [];
    let neutral = '';
    let chosen = -1;
    for (const l of b.split('\n')) {
      const v = l.match(/^- variant (\d)( \(gekozen\))?: (.*)$/);
      if (v) { vars.push(v[3]); if (v[2]) chosen = vars.length - 1; continue; }
      const n = l.match(/^- neutraal( \(gekozen\))?: (.*)$/);
      if (n) { neutral = n[2]; if (n[1]) chosen = -2; }
    }
    byId.set(h[1], { id: h[1], scene: h[2], context: h[3], vars, neutral, chosen });
  }
  return sens.filter((s) => byId.has(s.id)).map((s) => ({ ...s, ...byId.get(s.id) }));
}
function humorItems(limit) {
  const beats = parseHumor(readText('docs/verhaal/HUMOR-KEUZELIJST.md', HUMOR_REFS)).filter((b) => b.vars.length >= 2 && b.chosen >= 0).slice(0, limit);
  return beats.map((b) => {
    const others = b.vars.filter((_, i) => i !== b.chosen);
    const options = [
      { v: 'behouden', l: 'Behouden', t: b.vars[b.chosen] },
      { v: 'b', l: 'Variant B', t: others[0] },
      { v: 'c', l: 'Variant C', t: others[1] || others[0] },
      { v: 'neutraal', l: 'Neutraal', t: b.neutral },
    ];
    return {
      id: 'VH-humor-' + b.id, tab: 'VERHAAL', title: `Grap ${b.id} (${b.speaker})`, ask: 'Welke versie van deze grap blijft in het spel?', images: [], kind: 'humor',
      lines: [b.context], options, src: 'HUMOR-KEUZELIJST.md, lage zekerheid',
    };
  });
}

// ---- cast cards, from game/js/characterdossiers*.js (personagebijbel branch or main)
const CAST_REFS = ['personagebijbel-21-11', 'opening-trailer-benchmark-21-11', 'epic-verhaal-21-11'];
const CAST_IDS = ['tammo', 'anita', 'rikus', 'jelle', 'trijntje', 'mem'];
async function castItems() {
  const files = ['characterdossiers', 'characterdossiers_base', 'characterdossiers_leads', 'characterdossiers_minor', 'characterdossiers_relations', 'characterdossiers_story'];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-fbp-cast-'));
  try {
    fs.mkdirSync(path.join(dir, 'game', 'js'), { recursive: true });
    for (const f of files) {
      const b = readSource(`game/js/${f}.js`, CAST_REFS);
      if (!b) return [];
      fs.writeFileSync(path.join(dir, 'game', 'js', f + '.js'), b);
    }
    const D = await import(pathToUrl(path.join(dir, 'game', 'js', 'characterdossiers.js')));
    const out = [];
    for (const id of CAST_IDS) {
      const d = (D.DOSSIER_BY_ID && D.DOSSIER_BY_ID[id]) || (D.dossierOf && D.dossierOf(id));
      if (!d) continue;
      const lines = [];
      if (d.tagline) lines.push(d.tagline);
      lines.push(`${d.age} jaar, woont in ${d.homePlace}.`);
      if (d.look) lines.push('Uiterlijk: ' + d.look + '.');
      if (d.want) lines.push('Wil: ' + d.want + '.');
      if (d.fear) lines.push('Bang voor: ' + d.fear + '.');
      out.push({ id: 'VH-cast-' + id, tab: 'VERHAAL', title: `Castingkaart: ${d.nick || d.name}`, ask: 'Klopt dit personage?', images: [], kind: 'cast', lines: lines.slice(0, 5), options: CAST_OPTIONS, src: 'personagedossiers (castingboekje)' });
    }
    return out;
  } catch (e) {
    console.warn('castingkaarten overgeslagen: ' + e.message);
    return [];
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}
const pathToUrl = (p) => 'file:///' + p.replace(/\\/g, '/');

// ---- sound: a few clips per section of docs/SFX-LUISTER.html
const SFX_REFS = ['sfx-uitbreiding-21-11'];
const SFX_SECTIONS = ['Menu en meldingen', 'Winkels, bar en snackwagen', 'Kleding en kapper', 'Dieren'];
export function parseSfx(html, sections = SFX_SECTIONS, perSection = 5) {
  if (!html) return [];
  const out = [];
  const parts = html.split('<h2>').slice(1);
  for (const part of parts) {
    const name = part.slice(0, part.indexOf('</h2>'));
    if (!sections.includes(name)) continue;
    const seen = new Set();
    const clips = [];
    for (const m of part.matchAll(/<tr><td><code>([a-z0-9_]+)<\/code><\/td><td><audio[^>]*src="[^"]*\/([a-z0-9_]+\.ogg)"[^>]*><\/audio><\/td><td>([^<]*)/g)) {
      const ev = m[3].trim();
      if (seen.has(ev)) continue;
      seen.add(ev);
      clips.push({ name: m[1], file: m[2], event: ev });
      if (clips.length >= perSection) break;
    }
    if (clips.length) out.push({ section: name, clips });
  }
  return out;
}
function sfxItems() {
  const html = readText('docs/SFX-LUISTER.html', SFX_REFS);
  return parseSfx(html).map((s, i) => ({
    id: 'VH-sfx-0' + (i + 1), tab: 'VERHAAL', title: 'Geluiden: ' + s.section, ask: 'Luister: klinkt elk geluid goed bij de gebeurtenis?', images: [], kind: 'sfx', options: STD_OPTIONS,
    clips: s.clips.map((c) => ({ ...c, src: 'game/audio/sfx/' + c.file })), src: 'SFX-LUISTER.html (nog door niemand beluisterd)',
  }));
}

export async function buildItems() {
  const ui = uiItems();
  const story = storyItems();
  const humor = humorItems(6);
  const cast = await castItems();
  const sfx = sfxItems();
  const more = { id: 'VH-meer-01', tab: 'VERHAAL', title: 'Meer verhaal?', ask: 'Dit is een selectie. Wil je meer zien?', images: [], kind: 'meer', options: MORE_OPTIONS,
    lines: ['Er zijn nog 59 grappen met een veto-optie, 70 personagekaarten, alle scènes per akte en de muzieklijst.', 'Kies "Toon meer" en schrijf erbij welk onderwerp.'] };
  // priority: core story first, then the jokes with the most doubt, cast, sound, then "more"
  const verhaal = [...story.slice(0, 9), ...humor, ...story.slice(9), ...cast, ...sfx, more];
  return [...ui, ...verhaal];
}

// ---------------------------------------------------------------- summary (also runs inside the page)
export function buildSummary(items, state) {
  const c = (state && state.c) || {};
  const tabs = ['UI', 'VERHAAL'];
  const done = (it) => !!(c[it.id] && c[it.id].c);
  const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const parts = tabs.map((t) => { const a = items.filter((i) => i.tab === t); return t + ' ' + a.filter(done).length + ' van ' + a.length; });
  const out = ['# Feedback op het feedbackpakket', '', 'Beoordeeld: ' + items.filter(done).length + ' van ' + items.length + ' (' + parts.join(', ') + ').'];
  for (const t of tabs) {
    const lines = [];
    for (const it of items.filter((i) => i.tab === t)) {
      const e = c[it.id];
      if (!e) continue;
      const clips = Object.keys(e.k || {}).filter((k) => e.k[k] === 'anders');
      const note = flat(e.n);
      if (!e.c && !note && !clips.length) continue;
      const opt = (it.options || []).find((o) => o.v === e.c);
      let line = '- ' + it.id + ' ' + it.title + ': ' + (e.c ? (opt ? opt.l : e.c) : 'geen keuze');
      if (opt && opt.t && opt.v !== 'behouden') line += ' ("' + flat(opt.t) + '")';
      if (note) line += '. Opmerking: ' + note;
      if (clips.length) line += '. Geluiden anders: ' + clips.join(', ');
      lines.push(line);
    }
    if (lines.length) { out.push('', '## ' + t, ...lines); }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- image conversion (headless Chrome via DevTools)

function findChrome() {
  const c = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  return c.find((p) => fs.existsSync(p)) || null;
}

async function startChrome() {
  const exe = findChrome();
  if (!exe || typeof WebSocket === 'undefined') return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-fbp-chrome-'));
  const child = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--allow-file-access-from-files',
    '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(dir, 'DevToolsActivePort');
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (fs.existsSync(portFile)) port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) || 0;
  }
  const stop = async () => {
    try { child.kill(); } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 600));
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  if (!port) { await stop(); return null; }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  if (!page) { await stop(); return null; }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method) for (const w of waiters.slice()) if (w.method === m.method) { waiters.splice(waiters.indexOf(w), 1); w.res(); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const once = (method, ms = 15000) => new Promise((res, rej) => { const w = { method, res }; waiters.push(w); setTimeout(() => rej(new Error('timeout ' + method)), ms); });
  await send('Page.enable');
  return {
    async shrink(srcFile, w, h, tmpDir) {
      const tw = Math.min(MAX_W, w);
      const th = Math.max(1, Math.round((h * tw) / w));
      const wrap = path.join(tmpDir, 'wrap-' + crypto.randomBytes(4).toString('hex') + '.html');
      fs.writeFileSync(wrap, `<!doctype html><body style="margin:0;background:#000"><img src="${pathToUrl(srcFile)}" style="display:block;width:${tw}px;height:${th}px">`);
      await send('Emulation.setDeviceMetricsOverride', { width: tw, height: th, deviceScaleFactor: 1, mobile: false });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url: pathToUrl(wrap) });
      await loaded;
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: JPEG_Q, captureBeyondViewport: false });
      fs.rmSync(wrap, { force: true });
      return Buffer.from(shot.data, 'base64');
    },
    stop: async () => { try { ws.close(); } catch { /* ignore */ } await stop(); },
  };
}

// ---------------------------------------------------------------- page

function inlineTokens() {
  let css = readText('game/js/ds-tokens.css') || '';
  css = css.replace(/https?:\/\/[^\s)'"]*/g, '');
  return css;
}

const PAGE_CSS = `
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{background:var(--ds-c-papier-2);color:var(--ds-c-inkt);font:18px/1.4 var(--ds-font-tekst);display:flex;flex-direction:column;overflow:hidden}
button{font:inherit;color:inherit;cursor:pointer}
button:focus-visible,input:focus-visible,textarea:focus-visible,audio:focus-visible{outline:4px solid var(--ds-c-inkt);outline-offset:2px}
header{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:8px 14px;background:var(--ds-c-bord);color:#fff}
header h1{margin:0;font:700 30px/1 var(--ds-font-kop);letter-spacing:1px}
.tabs{display:flex;gap:6px}
.tab{padding:6px 18px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-papier);color:var(--ds-c-inkt);font:700 24px/1.1 var(--ds-font-kop);letter-spacing:1px;box-shadow:3px 3px 0 var(--ds-c-inkt)}
.tab[aria-selected=true]{background:var(--ds-c-inkt);color:var(--ds-c-papier)}
.prog{display:flex;flex-direction:column;gap:3px;min-width:220px;flex:1}
.prog b{font:400 22px/1 var(--ds-font-kop);letter-spacing:1px}
.bar{height:12px;background:#fff3;border:2px solid #fff;border-radius:6px;overflow:hidden}
.bar i{display:block;height:100%;width:0;background:var(--ds-c-geel);transition:width .2s}
.hbtn{padding:6px 14px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-papier);color:var(--ds-c-inkt);font-size:17px;font-weight:700;box-shadow:3px 3px 0 var(--ds-c-inkt)}
.hbtn.go{background:var(--ds-c-geel)}
label.chk{display:flex;align-items:center;gap:6px;font-size:17px}
label.chk input{width:20px;height:20px}
#stage{flex:1;min-height:0;display:flex;flex-direction:column}
#view{position:relative;flex:1;min-height:0;background:#1d1b17;display:flex;align-items:center;justify-content:center;overflow:auto}
#view.txt{background:var(--ds-c-papier-2)}
#view img.main{width:100%;height:100%;object-fit:contain;cursor:zoom-in;display:block}
.nav{position:absolute;top:0;bottom:0;width:64px;border:0;background:#0000;color:#fff;font:400 54px/1 var(--ds-font-kop);opacity:.55;z-index:2}
.nav:hover,.nav:focus-visible{opacity:1;background:#0006}
.nav.l{left:0}.nav.r{right:0}
.badge{position:absolute;top:10px;left:76px;padding:4px 12px;border:3px solid var(--ds-c-inkt);font:400 22px/1.1 var(--ds-font-kop);letter-spacing:1px;z-index:2;box-shadow:3px 3px 0 var(--ds-c-inkt)}
.badge.echt{background:var(--ds-c-groen-vlak);color:var(--ds-c-groen-tx)}
.badge.mock{background:var(--ds-c-geel);color:var(--ds-c-inkt)}
.cap{position:absolute;left:76px;bottom:10px;padding:4px 12px;background:var(--ds-c-papier);border:3px solid var(--ds-c-inkt);font-weight:700;font-size:17px;z-index:2;max-width:calc(100% - 160px)}
.thumbs{position:absolute;right:76px;bottom:10px;display:flex;gap:6px;z-index:2}
.thumbs button{width:84px;height:52px;padding:0;border:3px solid var(--ds-c-papier);background:#000;overflow:hidden}
.thumbs button[aria-current=true]{border-color:var(--ds-c-geel);box-shadow:0 0 0 2px var(--ds-c-inkt)}
.thumbs img{width:100%;height:100%;object-fit:cover;display:block}
.card{margin:auto;width:min(980px,calc(100% - 160px));background:var(--ds-c-papier);border:4px solid var(--ds-c-inkt);box-shadow:8px 8px 0 var(--ds-c-inkt);padding:22px 28px;max-height:calc(100% - 24px);overflow:auto}
.card h2{margin:0 0 10px;font:700 46px/1.05 var(--ds-font-kop);letter-spacing:1px}
.card ul{margin:0;padding-left:26px;font-size:23px;line-height:1.45}
.card li{margin:6px 0}
.card .src{margin-top:12px;font-size:15px;color:var(--ds-c-inkt-zacht)}
.clip{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:8px 0;border-top:2px dashed var(--ds-c-inkt-zacht)}
.clip:first-of-type{border-top:0}
.clip .nm{min-width:260px;flex:1;font-size:19px}
.clip .nm small{display:block;font-size:15px;color:var(--ds-c-inkt-zacht)}
.clip audio{height:40px;width:300px}
.cb{padding:6px 14px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-wit);font-weight:700;font-size:17px}
.cb[aria-pressed=true]{background:var(--ds-c-inkt);color:var(--ds-c-papier)}
#panel{background:var(--ds-c-papier);border-top:4px solid var(--ds-c-inkt);padding:8px 14px 10px}
.hd{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px}
.hd .id{font:700 16px/1 var(--ds-font-code);background:var(--ds-c-inkt);color:var(--ds-c-papier);padding:3px 8px}
.hd h2{margin:0;font:700 32px/1.05 var(--ds-font-kop);letter-spacing:1px}
.hd .pos{margin-left:auto;font-weight:700}
.ask{margin:2px 0 8px;font-size:19px}
.opts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.opt{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;min-height:66px;padding:8px 12px;border:4px solid var(--ds-c-inkt);background:var(--ds-c-wit);box-shadow:4px 4px 0 var(--ds-c-inkt);text-align:left}
.opt .k{display:inline-block;margin-right:8px;padding:0 8px;background:var(--ds-c-inkt);color:var(--ds-c-papier);font:400 22px/1.3 var(--ds-font-kop)}
.opt .l{font:700 28px/1.1 var(--ds-font-kop);letter-spacing:1px}
.opt .t{font-size:16px;line-height:1.25;font-weight:400}
.opt:hover{background:var(--ds-c-geel-hover)}
.opt[aria-pressed=true]{background:var(--ds-c-geel);transform:translate(2px,2px);box-shadow:2px 2px 0 var(--ds-c-inkt)}
.opt[aria-pressed=true] .l::before{content:"\\2713  "}
.note{display:flex;gap:10px;align-items:center;margin-top:8px}
.note label{font-weight:700;white-space:nowrap}
.note input{flex:1;font:inherit;font-size:18px;padding:8px 10px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-wit)}
.keys{margin-top:6px;font-size:15px;color:var(--ds-c-inkt-zacht)}
.keys kbd{font:700 14px var(--ds-font-code);background:var(--ds-c-toets-vlak);border:2px solid var(--ds-c-toets-rand);border-bottom-width:4px;padding:0 5px;border-radius:4px;color:var(--ds-c-inkt)}
dialog{border:4px solid var(--ds-c-inkt);background:var(--ds-c-papier);color:var(--ds-c-inkt);box-shadow:8px 8px 0 var(--ds-c-inkt);padding:18px 22px;max-width:min(1000px,94vw);width:min(1000px,94vw)}
dialog::backdrop{background:#000a}
dialog h2{margin:0 0 8px;font:400 36px/1 var(--ds-font-kop)}
dialog textarea{width:100%;height:46vh;font:16px/1.4 var(--ds-font-code);padding:10px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-wit)}
dialog .row{display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:8px;max-height:60vh;overflow:auto;padding:4px}
.cell{min-height:56px;border:3px solid var(--ds-c-inkt);background:var(--ds-c-wit);font-weight:700;font-size:16px;padding:2px}
.cell[data-s=ok]{background:var(--ds-c-groen-vlak)}
.cell[data-s=edit]{background:var(--ds-c-amber-vlak)}
.cell[data-s=cut]{background:var(--ds-c-rood-vlak)}
.cell[data-s=unk]{background:var(--ds-c-papier-2)}
.cell[aria-current=true]{outline:4px solid var(--ds-c-inkt)}
#lb{position:fixed;inset:0;background:#000e;display:none;align-items:center;justify-content:center;z-index:50;cursor:zoom-out}
#lb.on{display:flex}
#lb img{width:100vw;height:100vh;object-fit:contain}
#lb .hint{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);background:var(--ds-c-papier);padding:4px 14px;border:3px solid var(--ds-c-inkt);font-weight:700}
.empty{margin:auto;font:400 36px var(--ds-font-kop);color:#fff;text-align:center;padding:30px}
@media (max-width:900px){.opts{grid-template-columns:repeat(2,1fr)}.card{width:calc(100% - 140px)}}
`;

// the page script; buildSummary is spliced in by toString()
const PAGE_JS = `
const DATA = JSON.parse(document.getElementById('data').textContent);
const KEY = ${JSON.stringify(STORAGE_KEY)};
const ITEMS = DATA.items;
let S = { c: {}, tab: 'UI', cur: {}, only: false, auto: true };
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) { /* no storage: keep in memory */ }
let imgIdx = 0;
const $ = (id) => document.getElementById(id);
const el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
const tabItems = (t) => ITEMS.filter((i) => i.tab === t);
const done = (it) => !!(S.c[it.id] && S.c[it.id].c);
function curItem() { const l = tabItems(S.tab); return l.find((i) => i.id === S.cur[S.tab]) || l[0]; }
function visible() { const cur = curItem(); return tabItems(S.tab).filter((i) => !S.only || !done(i) || (cur && i.id === cur.id)); }
function entry(it) { return S.c[it.id] || (S.c[it.id] = { c: '', n: '', k: {} }); }

function go(step) {
  const l = visible(); const cur = curItem(); if (!l.length) return;
  let i = l.findIndex((x) => x.id === cur.id); i = Math.max(0, Math.min(l.length - 1, i + step));
  S.cur[S.tab] = l[i].id; imgIdx = 0; save(); renderAll();
}
function jump(id) { const it = ITEMS.find((x) => x.id === id); if (!it) return; S.tab = it.tab; S.cur[it.tab] = id; imgIdx = 0; save(); renderAll(); }

function choose(v) {
  const it = curItem(); const e = entry(it); const was = e.c === v;
  e.c = was ? '' : v; save(); renderHeader(); renderPanel(true);
  if (!was && S.auto) {
    if (v === 'aanpassen' || v === 'anders' || v === 'b' || v === 'c' || v === 'neutraal') { /* stay: the owner may add a note */ if (v === 'aanpassen') $('note').focus(); }
    else setTimeout(() => go(1), 220);
  }
}

function renderHeader() {
  document.querySelectorAll('.tab').forEach((b) => {
    const t = b.dataset.tab; const a = tabItems(t);
    b.setAttribute('aria-selected', String(t === S.tab));
    b.textContent = t + ' (' + a.filter(done).length + '/' + a.length + ')';
  });
  const n = ITEMS.filter(done).length;
  $('progText').textContent = n + ' van ' + ITEMS.length + ' beoordeeld';
  $('barFill').style.width = (100 * n / ITEMS.length) + '%';
  $('only').checked = !!S.only; $('auto').checked = !!S.auto;
}

function renderView() {
  const v = $('view'); v.textContent = ''; const it = curItem(); v.className = it && it.images && it.images.length ? 'img' : 'txt';
  if (!it) { v.append(el('div', 'empty', 'Niets in deze lijst.')); return; }
  const l = visible();
  const prev = el('button', 'nav l', '<'); prev.setAttribute('aria-label', 'Vorige'); prev.onclick = () => go(-1);
  const next = el('button', 'nav r', '>'); next.setAttribute('aria-label', 'Volgende'); next.onclick = () => go(1);
  v.append(prev, next);
  if (it.images && it.images.length) {
    imgIdx = Math.max(0, Math.min(it.images.length - 1, imgIdx)); const im = it.images[imgIdx];
    const i = el('img', 'main'); i.src = im.file; i.alt = it.title + ': ' + im.cap; i.onclick = openLb; v.append(i);
    v.append(el('div', 'badge ' + im.kind, im.kind === 'echt' ? 'ECHT SPELBEELD' : 'MOCK, BENADERING'));
    v.append(el('div', 'cap', im.cap + (it.images.length > 1 ? '  (' + (imgIdx + 1) + ' van ' + it.images.length + ')' : '')));
    if (it.images.length > 1) {
      const th = el('div', 'thumbs');
      it.images.forEach((m, k) => { const b = el('button'); b.setAttribute('aria-label', m.cap); if (k === imgIdx) b.setAttribute('aria-current', 'true'); const t = el('img'); t.src = m.file; t.alt = ''; b.append(t); b.onclick = () => { imgIdx = k; renderView(); }; th.append(b); });
      v.append(th);
    }
  } else {
    const c = el('div', 'card'); c.append(el('h2', '', it.title));
    if (it.kind === 'sfx') {
      it.clips.forEach((cl) => {
        const row = el('div', 'clip'); const nm = el('div', 'nm', cl.event); nm.append(el('small', '', cl.name));
        const a = el('audio'); a.controls = true; a.preload = 'none'; a.src = cl.file;
        const keep = el('button', 'cb', 'Behouden'); const other = el('button', 'cb', 'Anders');
        const paint = () => { const k = (entry(it).k || {})[cl.name]; keep.setAttribute('aria-pressed', String(k === 'behouden')); other.setAttribute('aria-pressed', String(k === 'anders')); };
        const set = (val) => { const e = entry(it); e.k = e.k || {}; e.k[cl.name] = e.k[cl.name] === val ? '' : val; save(); paint(); };
        keep.onclick = () => set('behouden'); other.onclick = () => set('anders'); paint();
        row.append(nm, a, keep, other); c.append(row);
      });
    } else {
      const ul = el('ul'); (it.lines || []).forEach((t) => ul.append(el('li', '', t))); c.append(ul);
    }
    if (it.src) c.append(el('div', 'src', 'Bron: ' + it.src));
    v.append(c);
  }
}

function renderPanel(keepNote) {
  const it = curItem(); const p = $('panel'); if (!it) { p.textContent = ''; return; }
  const e = S.c[it.id] || { c: '', n: '' };
  const old = keepNote && $('note') ? $('note').value : null;
  p.textContent = '';
  const l = visible(); const idx = l.findIndex((x) => x.id === it.id);
  const hd = el('div', 'hd'); hd.append(el('span', 'id', it.id), el('h2', '', it.title), el('span', 'pos', (idx + 1) + ' van ' + l.length + ' in ' + S.tab));
  p.append(hd, el('p', 'ask', it.ask));
  const ops = el('div', 'opts');
  it.options.forEach((o, k) => {
    const b = el('button', 'opt'); b.setAttribute('aria-pressed', String(e.c === o.v));
    const top = el('div'); top.append(el('span', 'k', String(k + 1)), el('span', 'l', o.l)); b.append(top);
    if (o.t) b.append(el('span', 't', o.t));
    b.onclick = () => choose(o.v); ops.append(b);
  });
  p.append(ops);
  const nt = el('div', 'note'); const lab = el('label', '', 'Wat wil je anders?'); lab.htmlFor = 'note';
  const inp = el('input'); inp.id = 'note'; inp.type = 'text'; inp.maxLength = 400; inp.placeholder = 'Kort, in je eigen woorden (toets N)'; inp.value = old != null ? old : (e.n || '');
  inp.oninput = () => { entry(it).n = inp.value; save(); };
  inp.onkeydown = (ev) => { if (ev.key === 'Enter') { inp.blur(); if (S.auto) go(1); } if (ev.key === 'Escape') inp.blur(); };
  nt.append(lab, inp); p.append(nt);
  const k = el('div', 'keys'); k.innerHTML = '<kbd>\\u2190</kbd> <kbd>\\u2192</kbd> bladeren &nbsp; <kbd>1</kbd>-<kbd>4</kbd> kiezen &nbsp; <kbd>\\u2191</kbd> <kbd>\\u2193</kbd> ander beeld &nbsp; <kbd>Z</kbd> groot &nbsp; <kbd>N</kbd> opmerking &nbsp; <kbd>O</kbd> overzicht &nbsp; <kbd>Tab</kbd> wisselt UI/VERHAAL';
  p.append(k);
}

function renderAll() { renderHeader(); renderView(); renderPanel(false); }

// big picture
function openLb() { const it = curItem(); if (!it || !it.images || !it.images.length) return; const lb = $('lb'); lb.classList.add('on'); lbPaint(); }
function lbPaint() { const it = curItem(); const im = it.images[imgIdx]; $('lbimg').src = im.file; $('lbimg').alt = im.cap; $('lbhint').textContent = im.cap + ' (' + (imgIdx + 1) + ' van ' + it.images.length + ')  |  pijltjes: volgend beeld  |  Esc: sluiten'; }
function closeLb() { $('lb').classList.remove('on'); renderView(); }
$('lb').onclick = closeLb;

// overview
function openOverview() {
  const g = $('grid'); g.textContent = ''; const cur = curItem();
  tabItems(S.tab).forEach((it, i) => {
    const b = el('button', 'cell', String(i + 1)); const c = (S.c[it.id] || {}).c;
    b.dataset.s = c === 'akkoord' || c === 'behouden' ? 'ok' : c === 'aanpassen' || c === 'b' || c === 'c' || c === 'anders' ? 'edit' : c === 'schrappen' ? 'cut' : c ? 'unk' : '';
    b.title = it.id + ' ' + it.title + (c ? ' [' + c + ']' : ' [nog niet beoordeeld]');
    if (cur && cur.id === it.id) b.setAttribute('aria-current', 'true');
    b.onclick = () => { $('ov').close(); jump(it.id); };
    g.append(b);
  });
  $('ov').showModal();
}

// summary
async function copySummary() {
  const text = buildSummary(ITEMS, S);
  $('sumText').value = text; $('sumState').textContent = '';
  $('sum').showModal();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  if (!ok) { try { $('sumText').focus(); $('sumText').select(); ok = document.execCommand('copy'); } catch (e) { ok = false; } }
  $('sumState').textContent = ok ? 'Gekopieerd. Plak het nu in de chat (Ctrl+V).' : 'Kopiëren lukte niet vanzelf: de tekst staat hierboven geselecteerd, druk Ctrl+C.';
  $('sumText').focus(); $('sumText').select();
}

document.querySelectorAll('.tab').forEach((b) => { b.onclick = () => { S.tab = b.dataset.tab; imgIdx = 0; save(); renderAll(); }; });
$('only').onchange = (e) => { S.only = e.target.checked; save(); renderAll(); };
$('auto').onchange = (e) => { S.auto = e.target.checked; save(); };
$('ovBtn').onclick = openOverview;
$('copyBtn').onclick = copySummary;
$('sumClose').onclick = () => $('sum').close();
$('sumAgain').onclick = copySummary;
$('ovClose').onclick = () => $('ov').close();

document.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target; const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
  if ($('lb').classList.contains('on')) {
    const it = curItem();
    if (ev.key === 'Escape') { closeLb(); ev.preventDefault(); }
    else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { imgIdx = Math.min(it.images.length - 1, imgIdx + 1); lbPaint(); ev.preventDefault(); }
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { imgIdx = Math.max(0, imgIdx - 1); lbPaint(); ev.preventDefault(); }
    return;
  }
  if (typing || document.querySelector('dialog[open]')) return;
  const k = ev.key;
  if (k === 'ArrowRight' || k === 'PageDown') { go(1); ev.preventDefault(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { go(-1); ev.preventDefault(); }
  else if (k === 'ArrowDown' || k === 'ArrowUp') { const it = curItem(); if (it.images && it.images.length > 1) { imgIdx = (imgIdx + (k === 'ArrowDown' ? 1 : -1) + it.images.length) % it.images.length; renderView(); } ev.preventDefault(); }
  else if (k >= '1' && k <= '4') { const it = curItem(); const o = it.options[Number(k) - 1]; if (o) choose(o.v); }
  else if (k === 'n' || k === 'N') { $('note').focus(); ev.preventDefault(); }
  else if (k === 'o' || k === 'O') openOverview();
  else if (k === 'z' || k === 'Z' || k === 'Enter') openLb();
  else if (k === 'Tab') { S.tab = S.tab === 'UI' ? 'VERHAAL' : 'UI'; imgIdx = 0; save(); renderAll(); ev.preventDefault(); }
});
renderAll();
window.__feedbackpakket = { summary: () => buildSummary(ITEMS, S), state: () => S, items: ITEMS };
`;

export function renderPage(items, { built = '' } = {}) {
  const data = JSON.stringify({ items, built }).replace(/</g, '\\u003c');
  const nUi = items.filter((i) => i.tab === 'UI').length;
  const nVh = items.length - nUi;
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GDE Groningen: feedbackpakket</title>
<style>
${inlineTokens()}
${PAGE_CSS}
</style></head>
<body>
<header>
  <h1>FEEDBACKPAKKET</h1>
  <div class="tabs" role="tablist" aria-label="Onderdeel"><button class="tab" role="tab" data-tab="UI">UI (${nUi})</button><button class="tab" role="tab" data-tab="VERHAAL">VERHAAL (${nVh})</button></div>
  <div class="prog" aria-live="polite"><b id="progText"></b><div class="bar" role="progressbar" aria-label="Voortgang"><i id="barFill"></i></div></div>
  <label class="chk"><input type="checkbox" id="only"> alleen onbeoordeeld</label>
  <label class="chk"><input type="checkbox" id="auto"> na keuze door</label>
  <button class="hbtn" id="ovBtn">Overzicht (O)</button>
  <button class="hbtn go" id="copyBtn">Kopieer mijn feedback</button>
</header>
<main id="stage">
  <div id="view"></div>
  <section id="panel" aria-live="off"></section>
</main>
<div id="lb"><img id="lbimg" alt=""><div class="hint" id="lbhint"></div></div>
<dialog id="ov"><h2>Overzicht</h2><div class="grid" id="grid"></div><div class="row"><button class="hbtn" id="ovClose">Sluiten</button><span>Groen: akkoord of behouden. Oranje: aanpassen. Rood: schrappen. Grijs: weet ik niet.</span></div></dialog>
<dialog id="sum"><h2>Jouw feedback</h2><textarea id="sumText" readonly aria-label="Samenvatting van jouw feedback"></textarea><div class="row"><span id="sumState"></span><button class="hbtn go" id="sumAgain">Kopieer opnieuw</button><button class="hbtn" id="sumClose">Sluiten</button></div></dialog>
<script type="application/json" id="data">${data}</script>
<script>
${buildSummary.toString()}
${PAGE_JS}
</script>
</body></html>
`;
}

// ---------------------------------------------------------------- build

function sha1(buf) { return crypto.createHash('sha1').update(buf).digest('hex'); }
const slug = (s) => path.basename(s).replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

function dirSize(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    n += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return n;
}

function defaultOut() {
  const common = git(['rev-parse', '--git-common-dir']);
  let main = ROOT;
  if (common) { const c = path.resolve(ROOT, common.toString().trim()); main = path.dirname(c); }
  return path.join(path.dirname(main), 'GDE-feedbackpakket');
}

export async function buildPack({ out = defaultOut(), resize = true, quiet = false } = {}) {
  const log = (...a) => { if (!quiet) console.log(...a); };
  const items = await buildItems();
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });
  fs.mkdirSync(path.join(out, 'audio'), { recursive: true });
  const manifestFile = path.join(out, '.manifest.json');
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')); } catch { /* first run */ }
  const next = {};
  const used = new Set();
  const warnings = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-fbp-work-'));
  let chrome = null;
  const converted = new Map(); // src|ref -> relative file
  try {
    for (const it of items) {
      const kept = [];
      for (const im of it.images || []) {
        const key = im.src + '|' + (im.ref || '');
        if (converted.has(key)) { kept.push({ file: converted.get(key), cap: im.cap, kind: im.kind }); continue; }
        const buf = readSource(im.src, im.ref ? [im.ref] : []);
        if (!buf) { warnings.push(`${it.id}: beeld ontbreekt (${im.src})`); continue; }
        const sz = pngSize(buf);
        const digest = sha1(buf);
        const base = slug(im.src) + '-' + digest.slice(0, 6);
        let rel;
        if (resize && sz) {
          rel = 'img/' + base + '.jpg';
          if (!(manifest[rel] === digest + ':v1' && fs.existsSync(path.join(out, rel)))) {
            if (!chrome) chrome = await startChrome();
            if (!chrome) throw new Error('Geen headless Chrome gevonden (zet CHROME_PATH, of gebruik --no-resize)');
            const srcFile = path.join(tmp, base + '.png');
            fs.writeFileSync(srcFile, buf);
            fs.writeFileSync(path.join(out, rel), await chrome.shrink(srcFile, sz.w, sz.h, tmp));
            fs.rmSync(srcFile, { force: true });
          }
          next[rel] = digest + ':v1';
        } else {
          rel = 'img/' + base + path.extname(im.src).toLowerCase();
          fs.writeFileSync(path.join(out, rel), buf);
        }
        used.add(rel);
        converted.set(key, rel);
        kept.push({ file: rel, cap: im.cap, kind: im.kind });
      }
      it.images = kept;
      if (it.kind === 'beeld' && !kept.length) {
        it.kind = 'tekst';
        it.lines = ['Voor dit onderdeel was geen beeld beschikbaar. Beoordeel het met je eigen kennis van het spel.'];
        warnings.push(`${it.id}: zonder beeld (tekstkaart)`);
      }
      if (it.kind === 'sfx') {
        const keptClips = [];
        for (const c of it.clips) {
          const buf = readSource(c.src, SFX_REFS);
          if (!buf) { warnings.push(`${it.id}: geluid ontbreekt (${c.file})`); continue; }
          fs.writeFileSync(path.join(out, 'audio', c.file), buf);
          used.add('audio/' + c.file);
          keptClips.push({ name: c.name, event: c.event, file: 'audio/' + c.file });
        }
        it.clips = keptClips;
      }
    }
  } finally {
    if (chrome) await chrome.stop();
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  const final = items.filter((i) => i.kind !== 'sfx' || i.clips.length);
  // remove stale files from an earlier run
  for (const dir of ['img', 'audio']) for (const f of fs.readdirSync(path.join(out, dir))) if (!used.has(dir + '/' + f)) fs.rmSync(path.join(out, dir, f), { force: true });
  fs.writeFileSync(manifestFile, JSON.stringify(next, null, 1));
  fs.writeFileSync(path.join(out, 'index.html'), renderPage(final, { built: new Date().toISOString().slice(0, 10) }));
  const bytes = dirSize(out);
  log(`pakket: ${path.join(out, 'index.html')}`);
  log(`items: ${final.length} (UI ${final.filter((i) => i.tab === 'UI').length}, VERHAAL ${final.filter((i) => i.tab === 'VERHAAL').length}); beelden ${used.size}; ${(bytes / 1048576).toFixed(1)} MB`);
  for (const w of warnings) log('let op: ' + w);
  return { out, items: final, bytes, warnings };
}

async function main() {
  const arg = (n) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
  const flag = (n) => process.argv.includes('--' + n);
  if (flag('list')) {
    for (const it of await buildItems()) console.log(it.id.padEnd(22), it.tab.padEnd(8), (it.images || []).length, it.title);
    return;
  }
  const res = await buildPack({ out: arg('out') ? path.resolve(arg('out')) : defaultOut(), resize: !flag('no-resize') });
  if (flag('open') && process.platform === 'win32') spawn('cmd', ['/c', 'start', '""', path.join(res.out, 'index.html')], { stdio: 'ignore', detached: true }).unref();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
