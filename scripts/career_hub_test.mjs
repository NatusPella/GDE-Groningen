// Overzicht > Loopbanen, Bedrijven en Bezig (#1393, 29-11): het model per loopbaan uit een gesimuleerde profielstand, de lijst Nog te beslissen,
// de knoppen (Verdiep, Later, keuzekaart) en de bereikbaarheid (alles een echte knop, dus toetsenbord, controller en aanraking).
//   node scripts/career_hub_test.mjs
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { buildCareerOverview, careerOverviewHtml, careerOverviewClick, setCareerChainStarter, CAREER_GROUPS, duurTekst } = await import('../game/js/career_hub.js');
const { loadCareerChoiceProfile, freshCareerChoiceProfile } = await import('../game/js/career_choice_save.js');
const { SCREENS } = await import('../game/js/hintregistry.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info !== '' ? ' (' + JSON.stringify(info) + ')' : '')); } };

const profiel = (vakken, gestart = []) => ({ v: 1, vakken: Object.fromEntries(Object.entries(vakken).map(([k, xp]) => [k, { xp, n: xp ? 1 : 0, uniek: [] }])), gestart, kaarten: [], duizendpoot: false, momenten: [] });
const sim = profiel({ landbouw: 60, taxi: 160, hengelen: 20 }, ['landbouw']);

ok(CAREER_GROUPS.length === 6, 'zes loopbanen: boer, sport, horeca, vervoer, water, lucht');
let m = buildCareerOverview({ loopbaanProfiel: sim, choice: freshCareerChoiceProfile() });
const rij = (id) => m.loopbanen.find((r) => r.id === id);
ok(m.loopbanen.length === 6, 'elke loopbaan heeft een rij');
ok(rij('boer').begonnen && /Zaaier, rang 2/.test(rij('boer').rang), 'boer: rang uit het profiel', rij('boer').rang);
ok(/ca\. 3 uur/.test(rij('boer').volgende), 'boer: volgende stap met uren uit de koppeltabel', rij('boer').volgende);
ok(rij('boer').staat === 'open' && rij('boer').key.includes('landbouw'), 'boer: een open keuze met sleutel');
ok(/Taxi: .*rang 3/.test(rij('vervoer').rang), 'vervoer: het vak met de meeste ervaring', rij('vervoer').rang);
ok(!rij('water').begonnen && rij('water').volgende === 'Nog niet begonnen', 'water: nog niet begonnen');
ok(rij('sport').begonnen && rij('sport').volgende === 'Nog geen volgende stap' && rij('sport').staat === 'geen', 'sport: zonder ketenkoppeling netjes "nog geen volgende stap"', rij('sport'));
ok(duurTekst(45) === 'ca. 45 min' && duurTekst(90) === 'ca. 1,5 uur' && duurTekst(0) === '', 'duurtekst');

let html = careerOverviewHtml(m);
const knoppen = (h, a) => (h.match(new RegExp('data-' + a + '=', 'g')) || []).length;
ok(knoppen(html, 'cc-verdiep') === 2 && knoppen(html, 'cc-later') === 2, 'Verdiep en Later alleen bij loopbanen met een volgende stap', [knoppen(html, 'cc-verdiep'), knoppen(html, 'cc-later')]);
ok(!/Nog te beslissen/.test(html), 'geen lijst Nog te beslissen zolang niets is uitgesteld');
ok(careerOverviewHtml(buildCareerOverview({ loopbaanProfiel: profiel({}), choice: null })) === '', 'een nieuwe speler ziet de sectie niet (niets te beslissen)');

// de knoppen
const camel = (a) => a.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const el = (attr, val) => ({ closest: (sel) => (sel === '[data-' + attr + ']' ? { dataset: { [camel(attr)]: val } } : null) });
const world = { msgs: [], addMessage(t) { this.msgs.push(t); } };
let renders = 0, gesloten = 0, kaart = null; const gestart = [];
const api = { rerender: () => { renders++; }, close: () => { gesloten++; }, showCard: (mm, cb) => { kaart = { mm, cb }; } };
setCareerChainStarter((x) => gestart.push(x.moment.loopbaan));
const sleutelBoer = rij('boer').key;
ok(careerOverviewClick(el('cc-verdiep', sleutelBoer), world, api) && renders === 1, 'Verdiep wordt afgehandeld en ververst het Overzicht');
ok(gestart.join() === 'landbouw', 'Verdiep roept de ketenstarter aan (de trigger vult hem aan)');
let keuzes = loadCareerChoiceProfile();
ok(keuzes.keuzes[sleutelBoer] && keuzes.keuzes[sleutelBoer].keuze === 'dieper', 'Verdiep bewaart de keuze per speler (gde-loopbaan-keuze-v1)');
ok(world.msgs.length === 1 && world.msgs[0].length < 120, 'een korte melding');
m = buildCareerOverview({ loopbaanProfiel: sim, choice: keuzes });
ok(rij('boer').staat === 'bezig', 'na Verdiep staat de loopbaan op bezig');
html = careerOverviewHtml(m);
ok(/Bezig met verdiepen/.test(html) && knoppen(html, 'cc-verdiep') === 1, 'geen Verdiep meer bij een loopbaan die al bezig is');

const sleutelTaxi = rij('vervoer').key;
careerOverviewClick(el('cc-later', sleutelTaxi), world, api);
keuzes = loadCareerChoiceProfile();
ok(keuzes.laterBeslissen.includes(sleutelTaxi), 'Later zet het moment in de lijst Nog te beslissen');
m = buildCareerOverview({ loopbaanProfiel: sim, choice: keuzes });
html = careerOverviewHtml(m);
ok(m.later.length === 1 && /Nog te beslissen/.test(html) && knoppen(html, 'cc-kaart') === 1, 'de lijst Nog te beslissen toont het uitgestelde moment met een klik naar de keuzekaart', m.later);
ok(rij('vervoer').staat === 'later' && knoppen(html, 'cc-later') === 0, 'een uitgestelde loopbaan houdt Verdiep, maar krijgt geen tweede Later');
const voor = gesloten;
careerOverviewClick(el('cc-kaart', sleutelTaxi), world, api);
ok(kaart && kaart.mm.loopbaan === 'taxi' && gesloten === voor + 1, 'een klik op Nog te beslissen sluit het menu en opent de keuzekaart van dat moment');
kaart.cb(kaart.mm, 'verder');
keuzes = loadCareerChoiceProfile();
ok(!keuzes.laterBeslissen.includes(sleutelTaxi) && keuzes.keuzes[sleutelTaxi].keuze === 'verder', 'een keuze op de kaart haalt het moment uit de lijst');
ok(!careerOverviewClick({ closest: () => null }, world, api), 'een andere klik wordt niet opgegeten');

// Bedrijven en Bezig
const view = { rows: [{ incomeDay: 40 }, { incomeDay: -5 }], punten: [{ code: 'rijp', count: 2 }], panden: [{ p: 1, perDay: 12 }], wagens: [{ p: 1, perDay: -3 }] };
m = buildCareerOverview({ loopbaanProfiel: sim, choice: keuzes, bezit: view, sideJob: { active: true, label: 'Taxidienst', progress: 'ronde 2 van 3', id: 'taxi' },
  todoItems: [{ key: 'job:taxi', title: 'Taxidienst', status: 'nu', meta: 'x' }, { key: 'm:3', title: 'Bietenoogst', status: 'nu', meta: 'Missie' }, { key: 'm:9', title: 'Later', status: 'later' }, { key: 'm:0', title: 'Hoofdlijn', status: 'nu', goal: 'story' }],
  gebieden: [{ naam: 'Het Hogeland', klaar: 3, totaal: 9 }] });
ok(m.bedrijven.length === 3 && m.bedrijven[0].status === '2 oogstklaar' && /\+€35 per dag/.test(m.bedrijven[0].omzet), 'Bedrijven: boerderij met status en inkomsten per dag', m.bedrijven[0]);
ok(/−€3 per dag/.test(m.bedrijven[2].omzet), 'Bedrijven: een verlies is zichtbaar');
ok(m.bezig.map((b) => b.titel).join('|') === 'Taxidienst|Bietenoogst|Het Hogeland', 'Bezig: bijbaan, openstaande opdracht en gebied; geen dubbelen, geen hoofdlijn, geen later', m.bezig.map((b) => b.titel));
ok(m.bezig[0].sub === 'ronde 2 van 3', 'Bezig: de voortgang van de dienst');
html = careerOverviewHtml(m);
ok(knoppen(html, 'goto-sub') === 3 && /Beheren/.test(html), 'Beheren opent het bestaande scherm (data-goto-sub)');
ok(/data-ov-verder="job:taxi"/.test(html) && /data-ov-verder="m:3"/.test(html) && /data-goto="veroverd"/.test(html) && /Alle opdrachten/.test(html), 'Verder gaat naar het doel (bestaande data-ov-verder) en de gebieden naar Veroverd');

// bereikbaar: elk bedienbaar element is een echte knop (Tab, D-pad en tik), nooit een klikbare div
ok(!/<(div|span|li)[^>]*\sonclick=/.test(html) && !/<(div|span)[^>]*data-(cc-verdiep|cc-later|cc-kaart|ov-verder|goto)/.test(html), 'alles klikbaars is een <button>');
const woorden = (t) => t.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
const rijTekst = careerOverviewHtml(buildCareerOverview({ loopbaanProfiel: sim, choice: freshCareerChoiceProfile() })).split('class="cc-rij').slice(1).map(woorden);
ok(rijTekst.length >= 6 && Math.max(...rijTekst) <= 25, 'korte tekst: geen rij boven 25 woorden', rijTekst);

// hints
ok(SCREENS.loopbaankeuze && SCREENS.loopbaanoverzicht, 'het hintregister kent de keuzekaart en het Overzicht');
const rollen = (id) => SCREENS[id].actions.map((a) => a.role).join();
ok(/choose/.test(rollen('loopbaankeuze')) && /confirm/.test(rollen('loopbaankeuze')) && /back/.test(rollen('loopbaankeuze')), 'keuzekaart: kiezen, bevestigen en terug (later)');
ok(SCREENS.loopbaankeuze.actions.some((a) => a.role === 'back' && /later/.test(a.label)), 'keuzekaart: terug heet later beslissen');
ok(/confirm/.test(rollen('loopbaanoverzicht')) && /back/.test(rollen('loopbaanoverzicht')), 'Overzicht: bevestigen en terug');

console.log(n - fails + '/' + n + ' ok' + (fails ? ', ' + fails + ' FOUT' : ''));
process.exit(fails ? 1 : 0);
