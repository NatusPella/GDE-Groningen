// Eén reputatie met echte gevolgen (#1135, G38): één score van 0 tot 100, de vier oude meters (fame, kind, de wagennaam, de goodwill van
// de buurt en die van het nieuws) migreren één keer, een stand wordt nooit stuk gelezen, de gevolgen (winkelkorting, bijbaanloon,
// politie, voorbijgangers) blijven binnen hun grens, per speler opgeslagen onder een eigen sleutel, nooit in een savegame of over het net.
// node scripts/reputation_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import {
  readReputation, emptyReputation, migrateReputation, adjustReputation, driftReputation, loadReputation, saveReputation, storedLegacyState,
  shopFactor, discounted, jobFactor, heatFactor, greetFactor, stareChance, reputationEffects, tierOf, TIERS, STEP_MAX, NEUTRAL,
  REPUTATION_KEY, reputationLine, reputationView, jelleMirror, CROWD_LINES, JELLE_MIRROR, STARE_LINES,
  winkelierGroet, WINKELIER_LAAG, WINKELIER_HOOG, WINKELIER_VAST,
} from '../game/js/reputation.js';
import { KEYS } from '../game/js/storagekeys.js';
import {
  setReputationStorage, currentReputation, reputationScore, changeReputation, noteReputationDay, mirrorSnack, recordHelp, recordNewsChoice,
  recordMissionDone, recordStar, recordBusted, shopFactorNow, discountedNow, reputationEffectsNow,
} from '../game/js/reputationlive.js';
import { greetOrStare, canGreet } from '../game/js/pedgreet.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

// bereik en stappen
let s = emptyReputation();
ok(s.score === NEUTRAL && s.v === 2, 'een nieuwe speler begint in het midden');
for (let i = 0; i < 40; i++) s = adjustReputation(s, 10);
ok(s.score === 100, 'stopt op 100');
for (let i = 0; i < 40; i++) s = adjustReputation(s, -10);
ok(s.score === 0, 'stopt op 0');
ok(adjustReputation(emptyReputation(), 500).score === NEUTRAL + STEP_MAX, 'één gebeurtenis beweegt hoogstens 5');
const oud = emptyReputation(); const na = adjustReputation(oud, 3);
ok(oud.score === 50 && na.score === 53, 'de oude stand blijft heel');

// lezen overleeft rommel
ok(readReputation(null).score === 50 && readReputation('x').score === 50 && readReputation({ score: 'veel' }).score === 50, 'rommel leest als het midden');
ok(readReputation({ score: 9999 }).score === 100 && readReputation({ score: -4 }).score === 0, 'buiten bereik wordt afgekapt');

// migratie van de oude meters (G38)
ok(migrateReputation({}).score === 50 && migrateReputation({}).migrated === true, 'zonder oude meters: het midden');
ok(migrateReputation({ snackRep: 70 }).score === 70, 'de wagennaam is het anker');
const vol = migrateReputation({ legacy: { fame: 100, kind: 50 }, snackRep: 70, goodwill: 100, newsGoodwill: 100 });
ok(vol.score === 100, 'alles op het hoogst: 100', vol.score);
const slecht = migrateReputation({ legacy: { fame: 0, kind: -50 }, snackRep: 30, goodwill: 0, newsGoodwill: -50 });
ok(slecht.score === 18, 'onvriendelijk en slecht nieuws: lager dan de wagen', slecht.score);
ok(readReputation({ v: 1, fame: 50, kind: 25, buurt: { markt: 5 } }).score === 60, 'een stand van versie 1 wordt bij het lezen omgezet');
ok(migrateReputation({ legacy: { fame: 'veel', kind: NaN }, snackRep: Infinity }).score === 50, 'rommel in de oude meters telt niet');

// de live-kant migreert één keer uit de eigen sleutel en het bezit, en bewaart daarna alleen de eigen sleutel
{
  const st = mem();
  st.setItem(KEYS.reputatie, JSON.stringify({ v: 1, perSpeler: { lokaal: { v: 1, fame: 50, kind: 0, buurt: {} } } }));
  st.setItem(KEYS.bezit, JSON.stringify({ x: { snack: { rep: 60, gw: { goodwill: 50 } }, news: { goodwill: 25 } } }));
  const bezitVoor = st.getItem(KEYS.bezit);
  setReputationStorage(st);
  ok(reputationScore() === 69, 'migratie: wagen 60 + bekendheid 5 + buurt 3 + nieuws 1', reputationScore());
  ok(storedLegacyState(st) === null || Number.isFinite(storedLegacyState(st).score), 'daarna staat de nieuwe vorm in de opslag');
  ok(loadReputation(st).score === 69 && st.getItem(KEYS.bezit) === bezitVoor, 'bewaard onder de eigen sleutel; het bezit blijft heel');
  setReputationStorage(st);
  ok(reputationScore() === 69, 'een tweede lezing migreert niet opnieuw');
  // de wagen spiegelt: wat hij verdient gaat de ene score in, daarna staat S.rep gelijk aan de score
  const S = { rep: 60 };
  mirrorSnack(S);
  ok(S.rep === 69 && !Object.keys(S).includes('_repMirror'), 'de wagen rekent met dezelfde score (het spiegelveld gaat niet in de opslag)');
  S.rep += 12;
  mirrorSnack(S);
  ok(S.rep === 81 && reputationScore() === 81, 'een sprong van de wagen telt in stappen van 5', S.rep);
  ok(JSON.stringify(Object.keys(JSON.parse(JSON.stringify(S)))) === '["rep"]', 'het bezit bewaart alleen rep');
  setReputationStorage(null);
}
{
  // gebeurtenissen en een kaartje bij een andere trede
  const st = mem(); setReputationStorage(st);
  const msgs = []; const w = { addMessage: (t, d, o) => msgs.push([t, o && o.kicker]) };
  ok(reputationScore() === 50, 'geen oude meters: het midden');
  for (let i = 0; i < 4; i++) recordHelp('markt', 3, w);
  ok(reputationScore() === 62 && msgs.length === 1 && /^Reputatie: Gewaardeerd\. /.test(msgs[0][0]) && msgs[0][1] === 'Reputatie', 'helpen tilt de naam, een nieuwe trede krijgt één kaartje', JSON.stringify(msgs));
  recordMissionDone(w);
  ok(reputationScore() === 63.5, 'een missie: +1,5');
  recordNewsChoice(-9, w);
  ok(reputationScore() === 61.5, 'een nieuwskeuze beweegt hoogstens -2 tot +3');
  recordStar(w); recordBusted(w); recordStar(w);
  ok(reputationScore() === 54.5 && msgs.length === 2 && /Gewoon/.test(msgs[1][0]), 'sterren en opgepakt worden kosten; terug naar Gewoon', reputationScore());
  ok(changeReputation(0) === null, 'niets veranderd: null');
  // herstel per dag onder het midden
  changeReputation(-5); changeReputation(-5); changeReputation(-5);
  ok(reputationScore() === 39.5, 'onder het midden', reputationScore());
  noteReputationDay(10);
  noteReputationDay(12);
  ok(reputationScore() === 41.5, 'twee dagen later: twee punten terug', reputationScore());
  noteReputationDay(40);
  ok(reputationScore() === 46.5, 'een lange sprong herstelt hoogstens 5', reputationScore());
  ok([...st.m.keys()].join() === KEYS.reputatie, 'alleen de eigen sleutel, geen savegame');
  setReputationStorage({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } });
  ok(reputationScore() === 50 && recordHelp('markt') !== undefined, 'een kapotte opslag is geen fout');
  setReputationStorage(null);
}
ok(driftReputation({ score: 70, day: 1 }, 9).score === 70 && driftReputation({ score: 30, day: 5 }, 3).score === 30, 'boven het midden blijft hij staan; een oudere dag verandert niets');

// de gevolgen blijven binnen hun grens
ok(shopFactor(50) === 1 && shopFactor(60) === 1 && shopFactor(80) === 0.95 && shopFactor(100) === 0.9 && shopFactor(0) === 1, 'winkels: vanaf 60 korting tot 10%, laag nooit duurder');
ok(discounted(200, 100) === 180 && discounted(0, 100) === 0 && discounted(1, 100) === 1, 'een korting op de prijs, nooit gratis');
ok(jobFactor(50) === 1 && jobFactor(100) === 1.15 && jobFactor(0) === 0.9 && jobFactor(30) === 1, 'bijbanen: +15% tot -10%');
ok(heatFactor(40) === 1 && heatFactor(0) === 1.5 && heatFactor(90) === 1, 'politie: onder 40 tot x1,5');
ok(greetFactor(100) === 2 && greetFactor(50) === 1 && greetFactor(10) === 0.3, 'groeten: vaker bij een goede naam, zelden bij een slechte');
ok(stareChance(50) === 0 && stareChance(0) === 0.6 && stareChance(29) > 0.25, 'nakijken alleen onder 30, hoogstens 0,6');
for (let x = 0; x <= 100; x += 5) {
  const fx = reputationEffects(x);
  ok(fx.lines.length >= 1 && fx.lines.every((l) => typeof l === 'string' && l.length > 4 && !/NaN|undefined/.test(l)), 'altijd een regel', x);
  ok(tierOf(x).id === fx.tier && TIERS.some((t) => t.id === fx.tier), 'een bekende trede', x);
}
ok(reputationEffects(100).next === null && reputationEffects(50).next.label === 'Gewaardeerd' && reputationEffects(50).next.at === 60, 'de volgende trede');
ok(/korting/.test(reputationEffects(90).lines.join()) && /politie/.test(reputationEffects(10).lines.join()) && /kijken je na/.test(reputationEffects(10).lines.join()), 'de regels noemen wat nu geldt');

// voorbijgangers: groeten of nakijken
ok(greetOrStare(0.01, { greetMul: 1, stare: 0 }) === 'groet' && greetOrStare(0.99, { greetMul: 1, stare: 0 }) === null, 'gewoon: soms een groet');
ok(greetOrStare(0.08, { greetMul: 0.3, stare: 0.6 }) === 'nakijken', 'slechte naam: wie zou groeten, kijkt je na');
ok(typeof canGreet === 'function' && STARE_LINES.every((l) => l.length < 60), 'korte zinnen');

// opslag per speler
{
  const st = mem();
  ok(saveReputation(st, { score: 70 }, 'speler-1') && saveReputation(st, { score: 20 }, 'speler-2'), 'opslaan per speler');
  ok(loadReputation(st, 'speler-1').score === 70 && loadReputation(st, 'speler-2').score === 20 && loadReputation(st, 'niemand') === null, 'elke speler heeft zijn eigen reputatie (ook een gast)');
  const kapot = mem(); kapot.setItem(REPUTATION_KEY, '{kapot');
  ok(loadReputation(kapot) === null && saveReputation(kapot, emptyReputation()) === true, 'een kapotte opslag leest als niets en wordt overschreven');
  ok(KEYS.reputatie === REPUTATION_KEY && REPUTATION_KEY === 'gde-reputatie-v1', 'de sleutel staat in storagekeys.js');
}

// kleur bij de wagen
ok(reputationView({ score: 20 }).line === CROWD_LINES[0] && reputationView({ score: 50 }).line === CROWD_LINES[1] && reputationView({ score: 90 }).line === CROWD_LINES[2], 'een bijpersoon zegt een andere zin');
ok(jelleMirror({ score: 50 }) === '' && jelleMirror({ score: 70 }) === JELLE_MIRROR[0] && jelleMirror({ score: 85 }) === JELLE_MIRROR[1], 'Jelle spiegelt pas bij een goede naam');
ok(reputationLine({ score: 60 }, ['nee', 'ja']) === 'ja' && reputationLine({ score: 50 }, []) === '', 'twee varianten en een lege lijst');
ok(reputationView({ score: 64.6 }).score === 65 && reputationView({ score: 64.6 }).label === 'Gewaardeerd', 'de wagenpagina toont een heel getal en de trede');

// nooit een savegame of het net; de gevolgen in het menu op één plek
const src = fs.readFileSync(new URL('../game/js/reputation.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
ok(!/gde-save|savegame\.|coopNet|fetch\(|WebSocket|markDone/.test(src), 'geen savegame, geen net');
ok(!/world\.player/.test(src), 'geen enkelspeler-aanname (geen world.player)');
{
  const todo = fs.readFileSync(new URL('../game/js/todoui.js', import.meta.url), 'utf8');
  ok(/reputatieBlokHtml/.test(todo) && /reputationEffectsNow/.test(todo), 'het overzicht toont de reputatie op één plek');
  const { reputatieBlokHtml } = await import('../game/js/todoui.js');
  const h = reputatieBlokHtml(reputationEffects(85));
  ok(/sp-reputatie/.test(h) && /85/.test(h) && /Geliefd/.test(h) && /korting/.test(h) && !/NaN|undefined/.test(h), 'het blok toont score, trede en gevolgen', h.slice(0, 200));
  // G45: de opsomming in het blok heeft dezelfde tekstmaat als de alinea's van het menu (ook onder de 900 px hoog, pausemenu.css)
  const spel = fs.readFileSync(new URL('../game/js/ds-spel.css', import.meta.url), 'utf8');
  const pm = fs.readFileSync(new URL('../game/js/pausemenu.css', import.meta.url), 'utf8');
  const alinea = pm.match(/@media \(max-height: 900px\) \{ #pause-menu\.gm\.gm\.gm\.gm\.gm :is\(p,[^)]*\) \{ font-size: ([^;]+); \} \}/);
  const lijst = spel.match(/@media \(max-height: 900px\) \{ #pause-menu\.gm\.gm\.gm\.gm\.gm \.sp-reputatie__lijst li \{ font-size: ([^;]+); \} \}/);
  ok(!!alinea && !!lijst && alinea[1] === lijst[1], 'opsomming even groot als de menualinea', JSON.stringify([alinea && alinea[1], lijst && lijst[1]]));
  ok(spel.includes('.sp-reputatie .sp-hulp, .sp-reputatie__lijst li { font-size: max(17px, var(--menu-min, 17px))'), 'boven de 900 px: opsomming en uitleg gelijk, met de 13 px-vloer (--menu-min)');
  const ui = fs.readFileSync(new URL('../game/js/snackui.js', import.meta.url), 'utf8');
  ok(!/reputatie\.queue|reputatie\.price/.test(ui), 'snackscherm belooft geen rij of prijs');
  const van = fs.readFileSync(new URL('../game/js/snackvan.js', import.meta.url), 'utf8');
  ok(/gewonnen geschil/.test(van), 'buurtdoel noemt het geschil');
}
// de korting werkt via de live-kant
{
  const st = mem(); setReputationStorage(st);
  for (let i = 0; i < 10; i++) changeReputation(5);
  ok(reputationScore() === 100 && shopFactorNow() === 0.9 && discountedNow(100) === 90 && reputationEffectsNow().label === 'Geliefd', 'de winkels vragen de korting van nu');
  setReputationStorage(null);
}

// #1642: de winkelier kent je
ok(winkelierGroet(50, 1) === '' && winkelierGroet(50, 3) === '', 'gewone naam en een eerste bezoeken: geen regel');
ok(WINKELIER_LAAG.includes(winkelierGroet(10, 1)) && WINKELIER_LAAG.includes(winkelierGroet(29.9, 7)), 'een slechte naam krijgt de wantrouwige regel, al bij het eerste bezoek');
ok(WINKELIER_HOOG.includes(winkelierGroet(85, 1)) && WINKELIER_HOOG.includes(winkelierGroet(70, 2)), 'een goede naam krijgt de hartelijke regel');
ok(WINKELIER_VAST.includes(winkelierGroet(50, 4)) && winkelierGroet(35, 9) === '', 'vaste klant vanaf het vierde bezoek bij een gewone naam, niet bij een matige');
ok(winkelierGroet(10, 1) !== winkelierGroet(10, 2), 'de regel wisselt per bezoek');
ok(winkelierGroet(NaN, NaN) === '' && winkelierGroet(undefined, -5) === '', 'kapotte invoer geeft geen regel en geen fout');
ok([...WINKELIER_LAAG, ...WINKELIER_HOOG, ...WINKELIER_VAST].every((x) => x.length < 90 && !/winter|sneeuw/i.test(x)), 'regels kort en zomers');
ok(fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8').includes('winkelierGroetNow(shopVisits[s.type])'), 'de winkel roept de groet bij het openen');

console.log(`reputation_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
