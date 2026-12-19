// Samen spelen: het register samenStatus (game/js/coopstatus.js): elk bekend onderdeel heeft een status, 'werkt' komt overeen met de code
// (GAST_ACTIVITEITEN, BIJBAAN_REGELS, registreerWedstrijd), en de waarschuwing komt alleen bij twee of meer spelers.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as S from '../game/js/coopstatus.js';
import { GAST_ACTIVITEITEN } from '../game/js/coopgast.js';
import { BIJBAAN_REGELS } from '../game/js/coopbijbaan.js';
import { REGISTRY } from '../game/js/cooproles.js';
import { ververs } from '../game/js/spelersregister.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js');
const lees = (f) => readFileSync(path.join(dir, f), 'utf8');
const alleJs = readdirSync(dir).filter((f) => f.endsWith('.js'));
const woorden = (s) => s.trim().split(/\s+/).length;

function wereld(extra = 0) {
  const w = { player: { x: 0, y: 0 }, coopPartners: [], meldingen: [], addMessage(t) { this.meldingen.push(t); } };
  for (let i = 0; i < extra; i++) w.coopPartners.push({ slot: i + 1, x: 5, y: 5, naam: 'Speler' + (i + 1) });
  ververs(w, 0);
  return w;
}
const samen = () => wereld(1);

let n = 0;
const t = (name, f) => { f(); n++; };

t('elke status in het register is werkt, deels of nee; elke melding past in het meldingenbudget', () => {
  for (const [soort, tabel] of Object.entries(S.REGISTER)) for (const [id, st] of Object.entries(tabel)) assert.ok(S.STATUSSEN.includes(st), `${soort}/${id}`);
  for (const k of [S.SAMEN_TEKST, S.START_TEKST]) for (const tekst of Object.values(k)) assert.ok(woorden(tekst) <= 14, tekst);
  assert.equal(S.SAMEN_TEKST.nee, 'Dit kan alleen in je eigen spel; samen kan hengelen, boeren en de beiaard.');
  // G2 (#1460): de gast stuurt de duif van de eigenaar mee (#525): deels, net als de pigeon-stap van een missie werkt
  assert.equal(S.samenStatus('minigame', 'duif'), 'deels');
  assert.equal(S.SAMEN_TEKST.deels, 'Dit werkt nog maar deels samen.');
});

t('#684: een nee noemt wat wél kan en de positieve lijst komt uit het register', () => {
  assert.match(S.SAMEN_TEKST.nee, /samen kan hengelen/);
  assert.match(S.START_TEKST.nee, /samen kan hengelen/);
  assert.match(S.START_TEKST.nee, /pannenkoeken bakken/);
  const kan = S.samenKan();
  assert.ok(kan.length >= 12, 'de lijst is gevuld: ' + kan.join(', '));
  for (const label of kan) assert.ok(label && label === label.toLowerCase(), 'kleine letters: ' + label);
  // de volledige regel noemt elk onderdeel dat werkt, en niets dat 'nee' is
  assert.match(S.SAMEN_KAN_REGEL, /^Samen kan nu: .+\.$/);
  for (const label of kan) assert.ok(S.SAMEN_KAN_REGEL.includes(label), label);
  assert.doesNotMatch(S.SAMEN_KAN_REGEL, /botsauto|kermis|vliegschool|trein|heli\b/); // G11: zwemmen en het reuzenrad werken wel
  // de korte regel past in het meldingenbudget en noemt de vier lokale activiteiten van een gast
  assert.ok(woorden(S.SAMEN_KAN_KORT) <= 14, S.SAMEN_KAN_KORT);
  for (const w of ['hengelen', 'boeren', 'pannenkoeken', 'beiaard']) assert.match(S.SAMEN_KAN_KORT, new RegExp(w), w);
  assert.equal(S.SAMEN_KAN_TITEL, 'Wat kan samen');
});

t('elke bijbaan uit de code heeft een status; de coöp-bijbanen werken, de bussen deels', () => {
  const ids = new Set();
  for (const f of alleJs.filter((q) => /^sidejob_/.test(q))) for (const m of lees(f).matchAll(/^ {2}id: '([a-z]+)'/gm)) ids.add(m[1]);
  assert.ok(ids.size >= 15, 'de bijbanen zijn gevonden: ' + [...ids].join());
  for (const id of ids) assert.ok(S.samenStatus('bijbaan', id), 'bijbaan zonder status: ' + id);
  for (const id of Object.keys(BIJBAAN_REGELS)) assert.equal(S.samenStatus('bijbaan', id), 'werkt', id);
  // kwaliteitsronde 0.70: de buscoöp hangt aan de streekbus (sidejob_lijn.js roept coopbus.js aan), niet aan lijn 3; sinds S4b werken beide, met een toelichting
  assert.equal(S.samenStatus('bijbaan', 'bus'), 'werkt'); // S4b (#1481): Meedoen? en loon voor wie J zei
  assert.equal(S.samenStatus('bijbaan', 'lijn'), 'werkt');
  assert.match(lees('sidejob_lijn.js'), /busCoopStart/);
  assert.doesNotMatch(lees('sidejob_bus.js'), /busCoop/);
  for (const id of ['bus', 'lijn']) assert.ok(S.toelichtingVan('bijbaan', id), id + ': toelichting');
  // #492: de vrachtbijbaan werkt samen met een bijrijder; de status volgt de regel in coopbijbaan.js
  assert.equal(BIJBAAN_REGELS.vracht.rol, 'bijrijder');
  assert.equal(S.samenStatus('bijbaan', 'vracht'), 'werkt');
  for (const id of ['boa', 'fietsdepot', 'herstelploeg', 'oogtv', 'telefoonrave']) assert.equal(S.samenStatus('bijbaan', id), 'werkt', id + ' (G11)');
  // #819: de ontspannen rondvaart is een passagiersrol en werkt samen
  assert.equal(S.samenStatus('bijbaan', 'rondvaarttour'), 'werkt');
  assert.equal(BIJBAAN_REGELS.rondvaarttour.rol, 'passagier');
  assert.ok(S.samenKan().includes('de ontspannen rondvaart'));
  // #683: de drie nieuwe banen hebben een eigen helper-rol en staan op werkt
  for (const [id, rol] of [['rondvaart', 'passagier'], ['veerdienst', 'passagier'], ['rechtbank', 'tweede jurylid']]) {
    assert.equal(S.samenStatus('bijbaan', id), 'werkt', id);
    assert.equal(BIJBAAN_REGELS[id].rol, rol, id + ': rol');
    assert.ok(BIJBAAN_REGELS[id].hulp.length > 20, id + ': hulp');
  }
  assert.ok(S.samenKan().includes('de rondvaart') && S.samenKan().includes('de ontspannen rondvaart') && S.samenKan().includes('de veerdienst') && S.samenKan().includes('de rechtbank'));
  for (const [id, st] of Object.entries(S.REGISTER.bijbaan)) if (st === 'werkt') assert.ok(id in BIJBAAN_REGELS, 'werkt zonder coöp-regel: ' + id);
});

t('elke activiteit uit activities.js heeft een status; GAST_ACTIVITEITEN en de wedstrijden werken', () => {
  const bron = lees('activities.js');
  const bestanden = [...bron.matchAll(/^import \{ [A-Z_]+ \} from '\.\/([a-z]+)\.js';/gm)].map((m) => m[1]).filter((f) => !['shopui', 'cinematics', 'scene3d', 'hudcards', 'minigamekit', 'busy'].includes(f));
  const ids = [];
  for (const f of bestanden) { const m = lees(f + '.js').match(/^ {2}id: '([a-z]+)',/m); if (m) ids.push(m[1]); }
  // de diensten staan in activities.js zelf (dienstActiviteit): vluchtdienst en vaardienst (#1460: de vaardienst ontbrak)
  const diensten = [...bron.matchAll(/dienstActiviteit\((?:DIENST_CFG\.[a-z]+ = )?\{\s*id: '([a-z]+)'/g)].map((m) => m[1]);
  assert.ok(diensten.length >= 2, 'de diensten zijn gevonden: ' + diensten.join());
  ids.push(...diensten);
  assert.ok(ids.length >= 18, 'de activiteiten zijn gevonden: ' + ids.join());
  for (const id of ids) assert.ok(S.samenStatus('activiteit', id), 'activiteit zonder status: ' + id);
  for (const id of GAST_ACTIVITEITEN) assert.equal(S.samenStatus('activiteit', id) || S.samenStatus('minigame', id), 'werkt', id); // de duels van Jelle (pg_*) zijn minigames (golf2 p22b)
  // elke coöp-wedstrijd (registreerWedstrijd) werkt samen
  const wed = new Set();
  for (const f of alleJs) for (const m of lees(f).matchAll(/registreerWedstrijd\('([a-z]+)'/g)) wed.add(m[1]);
  assert.ok(wed.size >= 5, 'de wedstrijden zijn gevonden: ' + [...wed].join());
  for (const id of wed) assert.equal(S.samenStatus('activiteit', id) || S.samenStatus('minigame', id), 'werkt', 'wedstrijd: ' + id);
  for (const id of ['kermis', 'drift', 'waterski', 'vliegschool']) assert.equal(S.samenStatus('activiteit', id), 'werkt', id);
});

// #1643 (c9): 'werkt' betekent dat een gast het zelf kan starten. Wat niet in GAST_ACTIVITEITEN staat en geen coöp-wedstrijd is, wijst hier
// de test aan waarin een gast het start (of zegt dat er niets te starten valt); een nieuw 'werkt' zonder bewijs valt hier op.
t('werkt vereist dat een gast het kan starten: elke activiteit en minigame heeft een eigen route of een test', () => {
  const wed = new Set();
  for (const f of alleJs) for (const m of lees(f).matchAll(/registreerWedstrijd\('([a-z_]+)'/g)) wed.add(m[1]);
  const GAST_BEWIJS = {
    vluchtdienst: 'scripts/coop/dienst_test.mjs', vaardienst: 'scripts/coop/dienst_test.mjs', hogelandrit: 'scripts/coop/dienst_test.mjs', drift: 'scripts/coop/drift_gast_test.mjs',
    racers: 'scripts/coop/racers_gast_tcp_test.mjs', heli: 'scripts/coop/heli_gast_tcp_test.mjs', pvparena: 'scripts/cooppvp_test.mjs',
    kartrace: 'scripts/coopwedstrijd_test.mjs', pg_bruggenrace: 'scripts/coopwedstrijd_test.mjs',
    wrakduik: 'game/js/coopgastlokaal.js', // de gast duikt zelf op zijn eigen scherm
    telefoon: null, radio: null, // geen start: ze zijn van jezelf en lokaal
  };
  const root = path.join(dir, '..', '..');
  for (const soort of ['activiteit', 'minigame']) {
    for (const [id, st] of Object.entries(S.REGISTER[soort] || {})) {
      if (st !== 'werkt' || GAST_ACTIVITEITEN.has(id) || wed.has(id)) continue;
      assert.ok(id in GAST_BEWIJS, `${soort} ${id} staat op werkt, maar een gast start hem niet (GAST_ACTIVITEITEN, wedstrijd) en er is geen bewijs aangewezen`);
      const bewijs = GAST_BEWIJS[id];
      if (bewijs) assert.ok(readFileSync(path.join(root, bewijs), 'utf8').length > 200, `bewijs voor ${id} ontbreekt: ${bewijs}`);
    }
  }
  assert.ok(readFileSync(path.join(root, 'game/js/coopgastlokaal.js'), 'utf8').includes('wrakduik'), 'wrakduik: de gast start hem zelf');
});

t('elke minigame en elk voertuig uit cooproles.js heeft een status', () => {
  for (const id of REGISTRY.minigame.keys()) assert.ok(S.samenStatus('minigame', id), 'minigame zonder status: ' + id);
  for (const id of REGISTRY.voertuig.keys()) assert.ok(S.samenStatus('voertuig', id), 'voertuig zonder status: ' + id);
  assert.equal(S.samenStatus('minigame', 'padel'), 'werkt');
  assert.equal(S.samenStatus('voertuig', 'trein'), 'deels');
  assert.equal(S.samenStatus('voertuig', 'trekker'), 'werkt', 'een gast rijdt, laadt, lost en tankt op de akker van de ander (#415, S2 #1476)');
  assert.equal(S.samenStatus('bijbaan', 'boerderij'), 'werkt', 'loonwerk per strook samen (S2 #1476)');
  assert.equal(S.samenStatus('voertuig', 'heli'), 'werkt', 'een vrije heli bestuurt een gast sinds #525');
  assert.equal(S.samenStatus('activiteit', 'pvparena'), 'werkt', 'de gastenkant van de arena is er (#454)');
  assert.ok(S.toelichtingVan('voertuig', 'trekker'), 'de trekker zegt wat wel en niet kan');
});

t('elke stap die missions.js kent heeft een status; goto, hold, board, escape en chase werken', () => {
  const bron = lees('missions.js');
  const stap = new Set([...bron.matchAll(/^ {4}case '([a-z]+)':/gm)].map((m) => m[1]));
  for (const k of ['goto', 'hold', 'board', 'escape', 'chase', 'laser', 'train']) assert.ok(stap.has(k), 'stap gevonden: ' + k);
  // de stappen die een missie echt gebruikt (kind: in de missiebestanden) en die missions.js afhandelt, hebben allemaal een status
  const kinds = new Set();
  for (const f of alleJs.filter((q) => /^missions/.test(q))) for (const m of lees(f).matchAll(/\bkind: '([a-z]+)'/g)) kinds.add(m[1]);
  const gebruikt = [...kinds].filter((k) => stap.has(k));
  assert.ok(gebruikt.length >= 8, 'de stappen zijn gevonden: ' + gebruikt.join());
  for (const k of gebruikt) assert.ok(S.samenStatus('stap', k), 'stap zonder status: ' + k);
  for (const k of ['goto', 'hold', 'board', 'escape', 'chase']) assert.equal(S.samenStatus('stap', k), 'werkt', k);
  for (const k of ['laser', 'crack', 'vault', 'plan']) assert.equal(S.samenStatus('stap', k), 'werkt', k);
  assert.equal(S.samenStatus('stap', 'train'), 'werkt', 'de overweg blokkeren kan elke meespeler (crossingblock.js, 13-12)');
  assert.ok(/groepsActeurs\(world\)/.test(lees('fjordtrain.js')) && /crossingBlock\(actors/.test(lees('fjordtrain.js')), 'fjordtrain.js leest de groep');
  for (const k of gebruikt) assert.notEqual(S.samenStatus('stap', k), 'nee', 'geen missiestap is nog alleen voor wie het spel opende: ' + k);
});

t('een missie krijgt de slechtste status van zijn stappen', () => {
  assert.equal(S.missieStatus({ type: 'stages', stages: [{ kind: 'goto' }, { kind: 'hold' }, { kind: 'chase' }] }), 'werkt');
  assert.equal(S.missieStatus({ type: 'stages', stages: [{ kind: 'goto' }, { kind: 'crack' }] }), 'werkt');
  assert.equal(S.missieStatus({ type: 'stages', stages: [{ kind: 'crack' }, { kind: 'train' }, { kind: 'goto' }] }), 'werkt');
  assert.equal(S.missieStatus({ type: 'stages', stages: [{ kind: 'crack' }, { kind: 'blast' }, { kind: 'goto' }] }), 'deels');
  assert.equal(S.missieStatus({ type: 'stages', stages: [{ kind: 'iets-nieuws' }] }), 'deels', 'een onbekende stap telt als deels');
  assert.equal(S.missieStatus({ type: 'boat' }), 'deels');
  assert.equal(S.missieStatus({ type: 'checkpoint' }), 'werkt', 'sinds #525 leest de motor de groep: elke meespeler haalt zelf de controlepunten');
  assert.equal(S.missieStatus(null), null);
});

t('de vliegschool werkt voor elke speler, de andere nee-onderdelen houden de gewone tekst (#1568)', () => {
  assert.equal(S.samenStatus('activiteit', 'vliegschool'), 'werkt', 'elke speler volgt de lessen');
  assert.equal(S.toelichtingVan('activiteit', 'vliegschool'), null, 'geen uitzonderingstekst meer');
  assert.equal(S.toelichtingVan('activiteit', 'kermis'), null, 'de andere nee-onderdelen houden de gewone tekst');
  assert.equal(S.toelichtingVan('activiteit', 'toString'), null);
  assert.equal(S.toelichtingVan('activiteit', null), null);
  assert.equal(S.samenWaarschuwing(samen(), 'minigame', 'pg_foodtruck'), null, 'de Fjord werkt per speler (#1564): geen waarschuwing meer');
});

t('onbekende onderdelen: geen status en geen waarschuwing', () => {
  assert.equal(S.samenStatus('activiteit', 'bestaat-niet'), null);
  assert.equal(S.samenStatus('bestaat-niet', 'x'), null);
  assert.equal(S.samenStatus('activiteit', 'toString'), null, 'geen sleutels van Object.prototype');
  assert.equal(S.samenStatus('bijbaan', 'loket-nieuw'), 'nee', 'een bijbaan die niet in BIJBAAN_REGELS staat blijft bij wie het spel opende');
  assert.equal(S.samenStatus('bijbaan', ''), null);
  assert.equal(S.samenStatus('missie', 7), null);
  assert.equal(S.samenWaarschuwing(samen(), 'activiteit', 'bestaat-niet'), null);
});

t('eenspeler: nooit een waarschuwing, ook niet bij een nee-onderdeel', () => {
  const w = wereld(0);
  assert.equal(S.meerdereSpelers(w), false);
  for (const [soort, id] of [['activiteit', 'skatepark'], ['bijbaan', 'vismarktkoerier'], ['missie', 'boat'], ['bijbaan', 'bestaatniet']]) {
    assert.equal(S.samenWaarschuwing(w, soort, id), null, id);
    assert.equal(S.waarschuwVoorStart(w, soort, id), null, id);
  }
  assert.equal(w.meldingen.length, 0);
  assert.equal(S.samenWaarschuwing(null, 'activiteit', 'skatepark'), null, 'zonder wereld ook niet');
  assert.equal(S.samenWaarschuwing({}, 'activiteit', 'skatepark'), null, 'een leeg wereldobject is een speler');
});

t('#683: elke deels-activiteit heeft een bewuste keuze en het groeipad noemt echte, nog niet-samen banen', () => {
  const deels = Object.entries(S.REGISTER.activiteit).filter(([, st]) => st === S.DEELS).map(([id]) => id);
  assert.ok(deels.length >= 2, 'de deels-activiteiten (safehuis, thuis; de vaardienst werkt sinds #1563): ' + deels.join(', '));
  for (const id of deels) {
    const k = S.deelsKeuzeVan(id);
    assert.ok(k, id + ' heeft een keuze');
    assert.ok(S.DEELS_ROUTES.includes(k.route), id + ': route ' + k.route);
    assert.ok(k.rol && k.reden && k.reden.length > 20, id + ': rol en reden');
    assert.ok(['lokaal', 'wedstrijd', 'host-only'].includes(k.route), id);
    // een volgende stap is pas geldig als er iets te bouwen is; host-only noemt wat er nu niet kan
    if (k.route === 'host-only') assert.ok(k.kandidaat && k.nodig, id + ': wat een volgende stap zou zijn');
  }
  // S3 (#1474): telefoon en meldingen lopen lokaal bij een gast; S15: de nieuwsticker ook (coopgastlokaal.js updateNieuws, nieuwslink_test)
  assert.equal(S.samenStatus('activiteit', 'telefoon'), 'werkt');
  assert.equal(S.deelsKeuzeVan('telefoon'), null, 'telefoon werkt: geen deels-keuze meer');
  // F3q (#1460): de radio werkt samen (de bestuurder kiest, radiogroup.js; radiocard_test, radiogroup_test)
  assert.equal(S.samenStatus('activiteit', 'radio'), 'werkt', 'de radio staat in het register');
  // vliegen en de duif werken voor een gast sinds #525; de overweg blokkeren sinds 13-12
  for (const k of ['plane', 'airgates', 'landplane', 'heli', 'pigeon']) assert.equal(S.samenStatus('stap', k), 'werkt', 'stap ' + k);
  assert.equal(S.samenStatus('stap', 'train'), 'werkt');
  assert.equal(S.deelsKeuzeVan('discgolf'), null, 'een werkende activiteit heeft geen deels-keuze');
  assert.equal(S.deelsKeuzeVan('bestaatniet'), null);
  assert.equal(S.deelsKeuzeVan(null), null);
  // het groeipad: banen die het spel kent, nu nog host-only (geen BIJBAAN_REGELS), met een helper-rol en de haak
  // het groeipad is leeg: alle acht banen die erin stonden zijn gebouwd en hebben een regel (#683)
  assert.equal(S.BIJBAAN_GROEIPAD.length, 0, 'het groeipad is gesloten');
  // #683: de vijf banen uit het groeipad hebben een eigen E-hulp en staan op werkt
  for (const [id, rol] of [['cabaret', 'mede-optreder'], ['loket', 'tweede balie'], ['snackoverlast', 'handhaver'], ['tjalke', 'bemanning'], ['bietenoogst', 'helper']]) {
    assert.equal(S.samenStatus('bijbaan', id), 'werkt', id);
    assert.equal(BIJBAAN_REGELS[id].rol, rol, id + ': rol');
    assert.equal(BIJBAAN_REGELS[id].actie, true, id + ': E-hulp');
    assert.ok(S.samenKan().some((l) => l.includes(id === 'bietenoogst' ? 'bietenoogst' : id)), id + ' staat in de positieve lijst');
  }
  const RB = BIJBAAN_REGELS;
  assert.equal(RB.cabaret.positie, true); assert.equal(RB.tjalke.positie, false);
});

t('twee of meer spelers: nee grijs, deels met markering, werkt niets; de start meldt maar blokkeert niet', () => {
  for (const extra of [1, 2, 3]) {
    const w = wereld(extra);
    assert.equal(S.meerdereSpelers(w), true, 'spelers ' + (extra + 1));
    const nee = S.samenWaarschuwing(w, 'bijbaan', 'bestaatniet');
    assert.deepEqual([nee.status, nee.grijs, nee.deels, nee.tekst], ['nee', true, false, 'Dit kan alleen in je eigen spel; samen kan hengelen, boeren en de beiaard.']);
    const deels = S.samenWaarschuwing(w, 'activiteit', 'safehuis');
    assert.deepEqual([deels.status, deels.grijs, deels.deels, deels.tekst], ['deels', false, true, 'Dit werkt nog maar deels samen.']);
    for (const [soort, id] of [['activiteit', 'discgolf'], ['bijbaan', 'taxi'], ['stap', 'goto'], ['minigame', 'padel']]) assert.equal(S.samenWaarschuwing(w, soort, id), null, id);
  }
  const w = samen();
  const r = S.waarschuwVoorStart(w, 'bijbaan', 'bestaatniet');
  assert.equal(r.status, 'nee');
  assert.deepEqual(w.meldingen, ['Dit kan alleen in je eigen spel; samen kan hengelen, boeren of pannenkoeken bakken.']);
  assert.equal(S.waarschuwVoorStart(w, 'bijbaan', 'taxi'), null);
  assert.equal(w.meldingen.length, 1, 'een onderdeel dat werkt meldt niets');
  assert.equal(S.waarschuwVoorStart(w, 'stap', 'x', 'deels').status, 'deels', 'een bekende status (missieStatus) mag meegegeven worden');
  assert.match(w.meldingen[1], /deels/);
});

t('een gast ziet hetzelfde: alleen de host-partner telt als tweede speler', () => {
  const w = { player: { x: 0, y: 0 }, coopPartners: [{ slot: 0, x: 3, y: 3, naam: 'Host' }], meldingen: [], addMessage(t) { this.meldingen.push(t); } };
  ververs(w, 1);
  assert.equal(S.meerdereSpelers(w), true);
  assert.equal(S.samenWaarschuwing(w, 'bijbaan', 'bestaatniet').status, 'nee');
  w.coopPartners = []; // de host viel weg: weer een sessie van één
  assert.equal(S.meerdereSpelers(w), false);
  assert.equal(S.samenWaarschuwing(w, 'bijbaan', 'bestaatniet'), null);
});

console.log(`coopstatus_test: ${n} groepen ok`);

