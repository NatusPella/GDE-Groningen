// De kennismaking (H1 tot en met H3) krijgt speelbare inhoud erbij (29-11, de 40-uurbrief): gewone dagen met echte klusjes en verkenning.
// Eén gegevensbron voor alle lagen, zodat de gedeelde bestanden klein blijven: de stappen (storyarc_nieuw.js), het plan (storysteps.js), het
// doel in de balk (stepdoel.js), de migratieankers (storylegacy.js), de regie (cutscenes_u40_kennismaking.js) en het scriptbestand
// (docs/verhaal/nieuw/09-script-u40-kennismaking.md, gebouwd door scripts/u40_script_export.mjs uit deze lijst).
// Pure data, zonder imports: ook Node-veilig.
//
// De stappen staan NA h3-plantsoen en VOOR N8 (de eerste dertig minuten blijven zoals ze zijn). Soorten:
//   pair:   een kennismakingsstap (reis naar een plek met een korte scène van een bekend figuur) gevolgd door een dienststap
//           (goal sideJob: `rounds` rondes van één bijbaan; `proeverij`: de baan staat open zolang dit de stap is, ook als het vak nog
//           niet in het verhaal is aangewezen; daarna blijft hij open omdat de speler hem gespeeld heeft)
//   padel:  een kleine wedstrijd (goal padel: `n` potjes)
//   egg:    een verstopte eierbal zoeken (goal egg)
//   verken: een verkenningsopdracht (goal landmarks: `n` nieuwe herkenningspunten binnen `r` m van `at`)
// Samen spelen: een verhaalstap is per speler (#429): iedereen loopt hem in zijn eigen spel; de bijbaanrondes zijn de gewone rondes van de baan
// (geld en voortgang per speler), herkenningspunten staan per speler in het eigen album, en niets gaat over het net.

// De duur van een bijbaanronde in seconden [snel, typisch, traag] per soort baan (het model telt rondes x dit)
export const ROUND_SEC = { dienst: [120, 210, 420], keuze: [70, 110, 220] };

// plaatsen die al in beeld gecontroleerd zijn door eerdere scènes (zelfde plek en richting)
const P = {
  herestraat: { to: 'de Herestraat', at: [53.21584, 6.56827], facing: -1 },
  vismarkt: { to: 'de Vismarkt', at: [53.21743, 6.56552], facing: -51 },
  grotemarkt: { to: 'de Grote Markt', at: [53.21860, 6.56760], facing: -52 },
  academie: { to: 'het Academiegebouw', at: [53.21912, 6.56318], facing: -117 },
  noorderhaven: { to: 'de Noorderhaven', at: [53.21987, 6.55875], facing: -26 },
  ebbinge: { to: 'het Ebbingekwartier', at: [53.22348, 6.55808], facing: 20 },
  oosterpoort: { to: 'de Oosterpoort', at: [53.21299, 6.57626], facing: 150 },
  plantsoen: { to: 'het Noorderplantsoen', at: [53.2268, 6.55858], facing: 200 },
};

// Elk paar: sc = de scène van de kennismaking (npc = het bijfiguur uit missionstory.js), dienst = de dienststap.
export const PAIRS = [
  { key: 'pakketten', plek: P.herestraat, kaart: 'Sjabbe, klusjesman', npc: 'sjabbe', props: [['krat', [3.2, -1.8, 0], 160], ['bord', [5.0, 2.6, 0], 180]],
    titel: 'Vier bestellingen en geen bezorger', doel: 'Ga naar Sjabbe in de Herestraat',
    lead: ['A', 'Sjabbe zit met vier bestellingen en geen bezorger. Hij staat in de Herestraat. Even horen wat hij wil.'],
    sc: [['SJABBE', 'Moi. Ik heb vier bestellingen en geen bezorger.'], ['TESSA', 'En jij kijkt naar ons.'], ['SJABBE', 'Ik kijk naar iedereen. Jullie staan het dichtstbij.'], ['TAMMO', 'Wij bezorgen niet.'], ['SJABBE', 'Vandaag wel. De bezorgpost heeft een fatbike. Eerst het warme, dan de rest.'], ['TESSA', 'En wat krijgen we ervoor?'], ['SJABBE', 'Wat de klant geeft. Rij rustig, de bak staat niet vast.']],
    dienst: { id: 'h3x-bezorgdag', titel: 'Een dag bezorgen', doel: 'Breng vier bestellingen rond met de fatbike', job: 'bezorger', rounds: 4, ronde: 'dienst', vak: 'bezorg', proeverij: true,
      lead: ['A', 'De bezorgpost staat op je kaart. Pak de fatbike en breng vier bestellingen rond, eerst het warme.'], done: ['T', 'Vier bestellingen, geen gemorste bak. Sjabbe zegt dat hij het niet gezien heeft. Dat is zijn manier van bedanken.'] } },
  { key: 'soep', plek: P.noorderhaven, kaart: 'Oma Trijntje', npc: 'trijntje', props: [['krat', [3.4, -1.9, 0], 150], ['paaltje', [5.2, 2.2, 0], 0]],
    titel: 'Soep per fiets', doel: 'Ga naar Oma Trijntje aan de Noorderhaven',
    lead: ['T', 'Oma Trijntje heeft soep over en een soepkeuken zoekt een fietser. Ze wacht aan de Noorderhaven.'],
    sc: [['OMA TRIJNTJE', 'Jong, de soep is klaar en mijn benen zeggen nee.'], ['TESSA', 'Oma, u fietst elke dag.'], ['OMA TRIJNTJE', 'Vandaag niet. Er is een soepkeuken met een fiets, Zoep heet die. Ze zoeken iemand.'], ['TAMMO', 'Soep op een fiets knoeit.'], ['OMA TRIJNTJE', 'Dan rij je als een Fries met een volle kan. Langzaam en trots.'], ['TESSA', 'Hoeveel adressen zijn het?'], ['OMA TRIJNTJE', 'Genoeg. Eet daarna je krentjebrij.']],
    dienst: { id: 'h3x-soepronde', titel: 'De soepronde', doel: 'Rij vier keer soep rond voor Zoep', job: 'fietssoep', rounds: 4, ronde: 'dienst', vak: 'bezorg', proeverij: true,
      lead: ['T', 'Zoep Soepkeuken staat op je kaart. Vier keer soep per fiets, zonder knoeien.'], done: ['A', 'Vier keer soep, en jij hebt nergens gemorst. Oma krijgt dit te horen.'] } },
  { key: 'dobbe', plek: P.vismarkt, kaart: 'Koos Zijlema, visboer', npc: 'koos', props: [['marktkraam', [5.4, 2.8, 0], 180], ['krat', [3.7, 1.7, 0], 200]],
    titel: 'Dobbe is ziek, of doet alsof', doel: 'Ga naar Koos op de Vismarkt',
    lead: ['A', 'Koos zegt dat Dobbe ziek is, of doet alsof. Dobbe heeft een koelkist met vis en geen fietser. Ga even langs de Vismarkt.'],
    sc: [['KOOS', 'Dobbe is ziek. Of hij doet alsof.'], ['TESSA', 'Wie is Dobbe?'], ['KOOS', 'Visboer van de overkant. Hij heeft een koelkist en geen fietser.'], ['TAMMO', 'Vis per fiets?'], ['KOOS', 'Voor de terrassen. Het wordt snel warm. Haast je, maar niet te snel.'], ['TESSA', 'En jij zegt niks over de standplaatsen.'], ['KOOS', 'Over vis zeg ik alles. Over de rest niks.']],
    dienst: { id: 'h3x-viskist', titel: 'De koelkist van Dobbe', doel: 'Fiets vier keer vis naar de terrassen', job: 'vismarktkoerier', rounds: 4, ronde: 'dienst', vak: 'bezorg', proeverij: true,
      lead: ['T', 'Visboer Dobbe staat op je kaart. De koelkist moet vier keer naar de terrassen rond de Vismarkt, per fiets.'], done: ['A', 'Vier keer vis, de koeling hield het. Koos zegt dat hij niks zegt. Hij knikte wel.'] } },
  { key: 'krant', plek: P.plantsoen, kaart: 'Meneer Veldkamp, buurman', npc: 'veldkamp', props: [['krat', [3.4, -1.9, 0], 160], ['paaltje', [5.0, 2.4, 0], 0]],
    titel: 'De wijkkrant moet de deur uit', doel: 'Ga naar Veldkamp in het Noorderplantsoen',
    lead: ['T', 'Veldkamp zit met zijn wijkkranten in het Noorderplantsoen. Zijn knie zegt nee. Even langs.'],
    sc: [['VELDKAMP', 'De wijkkrant moet de deur uit. Mijn knie zegt nee.'], ['TESSA', 'Wij bezorgen ze wel.'], ['VELDKAMP', 'Eén krant per brievenbus. Niet in de plantenbak.'], ['TAMMO', 'Nooit in de plantenbak.'], ['VELDKAMP', 'Vorige keer wel. Mevrouw Wiersma meet het nog steeds na.'], ['TESSA', 'Wij letten op.'], ['VELDKAMP', 'Mijn duiven letten ook op. Ze zeggen niks.']],
    dienst: { id: 'h3x-krantenwijk', titel: 'De wijkkrant', doel: 'Gooi de kranten in drie wijken', job: 'krantenwijk', rounds: 3, ronde: 'dienst', vak: 'bezorg', proeverij: true,
      lead: ['A', 'De krantenwijk staat op je kaart. Gooi de wijkkrant in de brievenbussen, niet in de plantenbak.'], done: ['T', 'Alle kranten bezorgd. Veldkamp belde: Wiersma heeft een bak opgemeten en vond hem goed.'] } },
  { key: 'verhuizing', plek: P.academie, kaart: 'Sjoerd, Kiezelcommissie', npc: 'sjoerd', props: [['krat', [3.2, -1.9, 0], 150], ['krat', [3.9, -2.4, 0], 170]],
    titel: 'Studenten die moeten verhuizen', doel: 'Ga naar Sjoerd bij het Academiegebouw',
    lead: ['A', 'Sjoerd van de Kiezelcommissie zoekt iemand met een bus: studenten moeten verhuizen. Hij staat bij het Academiegebouw.'],
    sc: [['SJOERD', 'Het is eind augustus. Heel Grunn verhuist.'], ['TESSA', 'En wij hebben een bus.'], ['SJOERD', 'Jullie hebben een Escapade. Een bus staat bij de verhuizers.'], ['TAMMO', 'Wat gaat er in de bus?'], ['SJOERD', 'Kasten, een bank en een fiets. Het meeste ongebroken.'], ['TESSA', 'Het meeste?'], ['SJOERD', 'Studenten verhuizen zelden zonder breuk. Doe je best.']],
    dienst: { id: 'h3x-verhuisbus', titel: 'De verhuisbus', doel: 'Rij drie verhuizingen zonder breuk', job: 'verhuizing', rounds: 3, ronde: 'dienst', vak: 'bezorg', proeverij: true,
      lead: ['A', 'De verhuisbus staat op je kaart. Drie studenten, drie verhuizingen, zo min mogelijk breuk.'], done: ['T', 'Drie verhuizingen, één gebroken spiegel. Sjoerd zegt dat dat een record is.'] } },
  { key: 'balie', plek: P.oosterpoort, kaart: 'Mevrouw Boelens, conciërge', npc: 'boelens', props: [['bord', [3.0, -2.0, 0], 150], ['krijtbord', [5.0, 2.4, 0], 180]],
    titel: 'De balie van het studieloket', doel: 'Ga naar mevrouw Boelens bij de Oosterpoort',
    lead: ['T', 'Mevrouw Boelens van de Oosterpoort heeft een collega die ziek is. Het studieloket zoekt iemand voor de balie.'],
    sc: [['BOELENS', 'Tammo, Tessa. Het studieloket heeft een gat in de balie.'], ['TESSA', 'Een gat?'], ['BOELENS', 'Mijn collega is ziek. Er staat een rij. Rekenen kunnen jullie toch?'], ['TAMMO', 'Ik kan rekenen.'], ['BOELENS', 'Dat zeggen ze allemaal. Bij een studiestaat telt elk cijfer.'], ['TESSA', 'Wat krijgen we ervoor?'], ['BOELENS', 'Een bedankje. Het affiche komt dan sneller aan de beurt.']],
    dienst: { id: 'h3x-studiebalie', titel: 'Achter de balie', doel: 'Balie: help vijf studenten, reken na', job: 'studiestaat', rounds: 5, ronde: 'keuze', vak: 'kantoor',
      lead: ['T', 'Het studieloket staat op je kaart. Reken vijf studiestaten na, zonder fouten.'], done: ['A', 'Vijf studiestaten klaar. Mevrouw Boelens zegt dat ze het onthoudt. Dat klinkt als een dreigement.'] } },
  { key: 'kamerkoning', plek: P.ebbinge, kaart: 'Floris Veltman, borrelcommissie', npc: 'floris', props: [['krat', [3.2, -1.9, 0], 160], ['krijtbord', [5.0, 2.6, 0], 180]],
    titel: 'De studentenflat Kamerkoning', doel: 'Ga naar Floris in het Ebbingekwartier',
    lead: ['A', 'Floris van de borrelcommissie heeft een flat waar de verwarming op zomer blijft hangen. Hij wil dat je kijkt. Ebbingekwartier.'],
    sc: [['FLORIS', 'In Kamerkoning is het al een week veertig graden.'], ['TESSA', 'Het is augustus.'], ['FLORIS', 'Binnen is het ook augustus. De verwarming blijft op zomer hangen.'], ['TAMMO', 'Kunnen wij dat oplossen?'], ['FLORIS', 'Nee. Maar jullie kunnen de bewoners helpen kiezen wat ze eerst doen.'], ['TESSA', 'Dat is een baan.'], ['FLORIS', 'Dat is een baan. Dank jullie wel.']],
    dienst: { id: 'h3x-kamerdienst', titel: 'Een dag in Kamerkoning', doel: 'Kamerkoning: help vijf bewoners', job: 'kamerkoning', rounds: 5, ronde: 'keuze', vak: 'klus',
      lead: ['A', 'Studentenflat Kamerkoning staat op je kaart. Help vijf bewoners kiezen wat ze eerst doen.'], done: ['T', 'Vijf bewoners geholpen. De verwarming staat nog steeds op zomer. Floris zegt dat dat bij het huis hoort.'] } },
  { key: 'label', plek: P.grotemarkt, kaart: 'Mevrouw Wiersma, buurvrouw', npc: 'wiersma', props: [['krat', [3.4, -1.8, 0], 150], ['krijtbord', [5.0, 2.4, 0], 180]],
    titel: 'De labelverkoper aan de deur', doel: 'Ga naar mevrouw Wiersma op de Grote Markt',
    lead: ['T', 'Mevrouw Wiersma staat op de Grote Markt met een vergrootglas. Een labelverkoper heeft bij haar aangebeld. Even langs.'],
    sc: [['WIERSMA', 'Er stond een man aan mijn deur met een energielabel.'], ['TESSA', 'Heeft u het gekocht?'], ['WIERSMA', 'Ik heb hem opgemeten. Zijn praatje klopte niet met zijn bord.'], ['TAMMO', 'Wilt u dat wij hem ontmaskeren?'], ['WIERSMA', 'Ik wil dat iemand met een nette stem het gesprek voert.'], ['TESSA', 'Dat kan Tammo.'], ['WIERSMA', 'Dat dacht ik al. Zijn stem is saai genoeg.']],
    dienst: { id: 'h3x-labelwerk', titel: 'De praatjes van Labelwerk', doel: 'Deurpraatjes: ontmasker er vijf', job: 'energielabel', rounds: 5, ronde: 'keuze', vak: 'klus',
      lead: ['A', 'Labelwerk Noord staat op je kaart. Ontmasker vijf praatjes aan de deur, zonder iemand te beledigen.'], done: ['T', 'Vijf praatjes ontmaskerd. Wiersma zegt dat mijn stem saai is. Dat was het compliment.'] } },
];

// Overige stappen.
export const EXTRA = [
  { id: 'h3x-padel', titel: 'Een potje padel met Sjoerd', kind: 'padel', n: 2, doel: 'Padel: speel twee potjes', lead: ['A', 'Sjoerd belde: de padelbaan is vrij. Twee potjes, winnen hoeft niet, meedoen wel.'], done: ['T', 'Twee potjes. Eén gewonnen, één verloren, dus eerlijk verdeeld.'] },
  { id: 'h3x-eierbal', titel: 'Een eierbal in het wild', kind: 'egg', doel: 'Zoek een verstopte eierbal in de stad', lead: ['T', 'Er schijnen eierballen verstopt te zijn in de stad. Een echte, zegt Veldkamp. Zoek er één.'], done: ['A', 'Een verstopte eierbal gevonden. Dat is een goed teken, of een gek.'] },
  { id: 'h3x-eierbal2', titel: 'Nog een eierbal in het wild', kind: 'egg', doel: 'Zoek nog een verstopte eierbal', lead: ['A', 'Er ligt er nog één ergens, zegt Veldkamp. Dit keer zoek ik mee.'], done: ['T', 'Twee eierballen. Wij zijn nu officieel verzamelaars.'] },
  // verkenning: n nieuwe herkenningspunten (kerken, molens, torens) binnen r meter van de plek
  { id: 'h3x-verkencentrum', titel: 'De bordjes van het centrum', kind: 'verken', n: 10, r: 1600, at: [53.2194, 6.5665], naam: 'het centrum', doel: 'Zoek tien nieuwe plekken in het centrum', lead: ['T', 'Mevrouw Wiersma wil dat wij de bordjes van het centrum lezen: kerken, torens, een toren. Tien nieuwe plekken, zegt ze. Loop of fiets rond.'], done: ['A', 'Tien nieuwe plekken gezien. Mevrouw Wiersma vult haar schrift. Wij zijn nu gekend.'] },
  { id: 'h3x-verkennoord', titel: 'Rond het Noorderplantsoen', kind: 'verken', n: 8, r: 1500, at: [53.2268, 6.5586], naam: 'het Noorderplantsoen', doel: 'Zoek acht nieuwe plekken bij het plantsoen', lead: ['A', 'Bert van de duiven zegt dat er rond het Noorderplantsoen genoeg te zien is. Acht plekken die wij nog niet kenden.'], done: ['T', 'Acht plekken. Bert zegt dat zijn duiven ze al kenden.'] },
  { id: 'h3x-verkenoost', titel: 'De oostkant van de stad', kind: 'verken', n: 8, r: 1700, at: [53.2130, 6.5763], naam: 'de Oostkant', doel: 'Zoek acht nieuwe plekken in het oosten', lead: ['T', 'Wiersma zegt dat de oostkant onderschat wordt. Acht nieuwe plekken rond de Oosterpoort.'], done: ['A', 'De oostkant is niet onderschat, maar wel vergeten. Nu niet meer.'] },
  { id: 'h3x-verkenzuid', titel: 'Zuidwaarts, de ring rond', kind: 'verken', n: 8, r: 1800, at: [53.2050, 6.5650], naam: 'het zuiden', doel: 'Zoek acht nieuwe plekken in het zuiden', lead: ['A', 'Veldkamp wil weten wat er ten zuiden van het station staat. Acht plekken, met je fiets of je Escapade.'], done: ['T', 'Het zuiden bestaat. Acht plekken als bewijs.'] },
  { id: 'h3x-verkenwest', titel: 'De westkant en de singel', kind: 'verken', n: 10, r: 2600, at: [53.2200, 6.5400], naam: 'het westen', doel: 'Zoek tien nieuwe plekken in het westen', lead: ['T', 'Beppe vroeg of wij de westkant al kenden, richting haar huis. Tien nieuwe plekken tussen de stad en de rand.'], done: ['A', 'Tien plekken in het westen. Beppe noemt ze allemaal anders, maar ze kloppen.'] },
  { id: 'h3x-verkenpad', titel: 'Langs Paddepoel en verder', kind: 'verken', n: 10, r: 2800, at: [53.2345, 6.5370], naam: 'Paddepoel en omstreken', doel: 'Zoek tien nieuwe plekken rond Paddepoel', lead: ['A', 'Wij wonen in Paddepoel en kennen er niks van. Tien nieuwe plekken in de buurt, met jouw fiets.'], done: ['T', 'Wij kennen onze eigen buurt. Er staat een kerk die eruitziet als een kantoor.'] },
];

// De volgorde van alle nieuwe stappen in het blok (voor N8).
export const ORDER = [
  'h3x-pakketten', 'h3x-bezorgdag', 'h3x-padel', 'h3x-soep', 'h3x-soepronde', 'h3x-verkencentrum', 'h3x-dobbe', 'h3x-viskist', 'h3x-eierbal', 'h3x-krant', 'h3x-krantenwijk', 'h3x-verkennoord',
  'h3x-verhuizing', 'h3x-verhuisbus', 'h3x-verkenoost', 'h3x-balie', 'h3x-studiebalie', 'h3x-eierbal2', 'h3x-kamerkoning', 'h3x-kamerdienst', 'h3x-verkenzuid', 'h3x-label', 'h3x-labelwerk', 'h3x-verkenwest', 'h3x-verkenpad',
];

const introId = (p) => 'h3x-' + p.key;

// Alle nieuwe stappen in volgorde, als platte lijst met de velden die de lagen nodig hebben.
export function u40List() {
  const byId = new Map();
  for (const p of PAIRS) {
    byId.set(introId(p), { id: introId(p), kind: 'intro', pair: p });
    byId.set(p.dienst.id, { id: p.dienst.id, kind: 'dienst', pair: p, d: p.dienst });
  }
  for (const e of EXTRA) byId.set(e.id, { id: e.id, kind: e.kind, e });
  return ORDER.map((k) => byId.get(k)).filter(Boolean);
}

// De stap zoals storyarc_nieuw.js hem wil (A: de maker van een activiteit).
export function u40Steps(A) {
  const base = { built: true, added: true, mootAfter: 'N8' };
  return u40List().map((x) => {
    if (x.kind === 'intro') {
      const p = x.pair;
      return A(x.id, 'kop', p.titel, { type: 'reis', to: p.plek.to, at: p.plek.at, r: 200, scene: x.id }, { ...base, scenes: [x.id], lead: p.lead });
    }
    if (x.kind === 'dienst') {
      const d = x.d;
      return A(d.id, 'kop', d.titel, { type: 'sideJob', job: d.job, rounds: d.rounds, ...(d.proeverij ? { proeverij: true } : {}) }, { ...base, lead: d.lead, done: d.done });
    }
    const e = x.e;
    if (e.kind === 'padel') return A(e.id, 'kop', e.titel, { type: 'padel', n: e.n }, { ...base, lead: e.lead, done: e.done });
    if (e.kind === 'egg') return A(e.id, 'kop', e.titel, { type: 'egg' }, { ...base, lead: e.lead, done: e.done });
    return A(e.id, 'kop', e.titel, { type: 'landmarks', at: e.at, r: e.r, n: e.n, to: e.naam }, { ...base, lead: e.lead, done: e.done });
  });
}

// Het doel in de balk per stap (stepdoel.js): hoogstens 44 tekens, werkwoordelijk.
export const U40_DOEL = Object.fromEntries(u40List().map((x) => [x.id, x.kind === 'intro' ? x.pair.doel : x.kind === 'dienst' ? x.d.doel : x.e.doel]));

// Het plan (storysteps.js): hoofdstuk 3, gebied stad.
export function u40Plan(s) {
  return u40List().map((x) => {
    if (x.kind === 'intro') return s(x.id, 3, 'stad', x.pair.doel + '.', 'Een gewone dag: ' + x.pair.titel.toLowerCase() + '. ' + x.pair.kaart + ' stelt de volgende baan voor.', null, 'De stad heeft werk voor wie meehelpt.', {});
    if (x.kind === 'dienst') return s(x.id, 3, 'stad', x.d.doel + '.', 'Een gewone dag met een echte bijbaan: ' + x.d.titel.toLowerCase() + '.', null, 'Dit werk kan de speler later zelf herhalen.', {});
    return s(x.id, 3, 'stad', x.e.doel + '.', x.e.titel + ': een gewone dag zonder haast.', null, 'De stad is groter dan de eerste dagen deden vermoeden.', {});
  });
}

// Migratieankers: de stappen zouden in de oude volgorde vlak voor N8 hebben gestaan (een oude save kent ze niet).
export const U40_ANCHOR = Object.fromEntries(u40List().map((x, i) => [x.id, ['N10', 0.9 + i * 0.001]]));

// Alle intro-scenes voor het scriptbestand en de regie.
export const u40Scenes = () => PAIRS.map((p) => ({ id: introId(p), titel: p.titel, plek: p.plek, kaart: p.kaart, npc: p.npc, props: p.props, regels: p.sc }));
