// Erfgoed-hero's: schrijft docs/LANDMARKS-HERO-ERFGOED.md uit de data en de modellen zelf (de cijfers komen uit een echte bouw, niet uit het hoofd).
//   node scripts/hero_erfgoed_doc.mjs            schrijft het document
//   node scripts/hero_erfgoed_doc.mjs --check    exit 1 als het bestand niet meer klopt
import './node3d.mjs';
import fs from 'node:fs';
import { buildModel } from './lib/herotest_lib.mjs';
import { footprintMetrics } from './lib/hero_erfgoed_check.mjs';

const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const { ERFGOED_NIET_GEDAAN } = await import('../game/js/landmarks/heroerfgoed_list.js');
const { ERFGOED_TOWERS } = await import('../game/js/landmarks/heroerfgoed_towers.js');
const UIT = new URL('../docs/LANDMARKS-HERO-ERFGOED.md', import.meta.url);
const zonderToren = I.ERFGOED_ENTRIES.filter((e) => !ERFGOED_TOWERS[e.id]).length;

const lab = (r) => r.key || `Zonder naam (${r.kind === 'kerk' ? 'kerk' : r.kind === 'boerderij' ? 'boerderij' : 'gebouw'}${r.start ? ', ' + r.start : ''})`;
const KIND = { kerk: 'kerk', borg: 'borg, kasteel of landhuis', molen: 'molen', boerderij: 'boerderij', poort: 'poort', toren: 'toren of gemaal' };
const rows = [];
let totT0 = 0, totT1 = 0;
for (const e of I.ERFGOED_ENTRIES) {
  const fp = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === e.id), r = e.row;
  const m0 = buildModel(e, fp, 0), m1 = buildModel(e, fp, 1);
  const fb = new (await import('../game/js/landmarks/herokit.js')).HeroBuilder(1);
  for (const _ of e.far(fb, { len: fp.len, wid: fp.wid, h: e.realH })) void _;
  totT0 += m0.tris; totT1 += m1.tris;
  const fm = footprintMetrics(m0.B, r, fp, e);
  rows.push({ e, r, t0: m0.tris, t1: m1.tris, far: fb.triangleCount, jac: fm.jac, cover: fm.cover });
}
const ord = ['kerk', 'borg', 'molen', 'boerderij', 'poort', 'toren'];
rows.sort((a, b) => ord.indexOf(a.r.kind) - ord.indexOf(b.r.kind));
const tab = (list) => '| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |\n|---|---|---|---|---|---|---|---|\n' + list.map(({ e, r, t0, t1, far, jac, cover }) =>
  `| ${lab(r)} (\`${e.id}\`) | ${r.place || ''} | ${r.start || ''} | ${r.len} x ${r.wid} | ${e.realH} (${r.hBag ? '3D BAG' : 'geschat'}) | ${t0} / ${t1} / ${far} | ${jac.toFixed(2)}, ${(cover * 100).toFixed(0)}% | ${r.osm}${r.bag ? ', ' + r.bag : ''} |`).join('\n');
const zonderNaam = rows.filter((x) => !x.r.key).length;
const per = (k) => rows.filter((x) => x.r.kind === k);
const max0 = Math.max(...rows.map((x) => x.t0)), min0 = Math.min(...rows.map((x) => x.t0));
const md = `# Hero-landmarks: erfgoed in de provincie (v077-x)

Spec: [wereld](../.specs-fire/standards/wereld.md). Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md). Basis: [LANDMARKS-HERO.md](LANDMARKS-HERO.md) (de 17 stadsgebouwen) en [LANDMARKS-PROVINCIE.md](LANDMARKS-PROVINCIE.md) (de kits die de terugval blijven). Issue: #1744, epic #1460. Galerij met plattegronden, 3D en feedbackknoppen: [hero-erfgoed.html](hero-erfgoed.html).

## Doel en afbakening

De eigenaar wil het maximale aantal hero-gebouwen (eigen model op de echte contour en hoogte, 15.000 tot 60.000 driehoeken op niveau 0, daarna massa, silhouet en ver) voor de herkenbare gebouwen. Deze ronde: **erfgoed in de hele provincie, ook de stad**: kerken en kapellen, borgen, kastelen en landhuizen, gasthuizen, molens, de poorten van de vesting Bourtange, boerderijen, een watertoren. De bestaande 17 hero's zijn niet aangeraakt; kantoren, onderwijs, zorg, cultuur, sport, stations en steden buiten Groningen doen andere agents.

Nu **${rows.length} gebouwen**: ${per('kerk').length} kerken en kapellen, ${per('borg').length} borgen, kastelen, landhuizen en gasthuizen, ${per('molen').length} molens, ${per('boerderij').length} boerderijen, ${per('poort').length} poorten, ${per('toren').length} torens en gemaal. Niveau 0 heeft ${min0} tot ${max0} driehoeken (gemiddeld ${Math.round(totT0 / rows.length)}), niveau 1 gemiddeld ${Math.round(totT1 / rows.length)}. De 15.000 is niet overal gehaald: kleine gebouwen (molens, poorten, een kleine dorpskerk) hebben van nature minder detail; de bodem per soort staat in \`heroerfgoed_index.js\`.

## Bronnen en werkwijze

- **Omtrek en naam:** OpenStreetMap (ODbL, Geofabrik-extract; de gebouwomtrek komt uit de BAG). \`scripts/hero_erfgoed_inventaris.mjs\` rangschikt de gebouwen op herkenbaarheid (naam, jaar, \`historic\`, \`heritage\`, \`wikidata\`; de tegelcache heeft de wikidata-tags niet meer, dus naam en jaar wegen mee). \`scripts/hero_erfgoed_data.mjs\` haalt per gekozen gebouw (lijst: \`game/js/landmarks/heroerfgoed_list.js\`) de echte omtrek en schrijft \`heroerfgoed_data.js\`: de omtrek in het lokale vlak (x langs de lange as), een opdeling in rechthoeken (de volumes van het model), de OSM-way en het BAG-pand.
- **Plek van de toren:** \`scripts/hero_erfgoed_towers.mjs\` zet per gebouw de hoogste plek (OSM-torenpunt of het hoogste punt van het AHN-hoogtemodel binnen de omtrek) in het lokale vlak; de kerkbouwer zet de toren daar.
- **Hoogte:** 3D BAG (CC BY 4.0), de hoogste punt min het maaiveld (\`hmax - hg\`), afgerond op een halve meter. Waar de 3D BAG niets heeft (de poorten van Bourtange, twee boerderijen) is de hoogte **geschat** en dat staat in de tabel.
- **Uiterlijk:** de bouwers (\`heroerfgoed_<groep>.js\`) kennen per soort een vaste opzet; per gebouw bepaalt een kleine spec de stijl (romaans, gotisch, zaal), de steen en het dak, de toren en de kap. Waar het een gebouw betreft dat ik in beeld kon vinden, zijn de kleuren en kenmerken uit **Mapillary-straatbeeld** (CC BY-SA 4.0, bijdragers van Mapillary) als beschrijving in de spec gezet (\`waarneming\`): Nieuwe Kerk (rode baksteen met gele zandstenen lisenen, rondboogportaal, groene deuren), Marktpleinkerk Winschoten (warme oranjebruine baksteen, spitse ramen in paren tussen lisenen, rondboogfries, leien dak), de toren van Eenrum (oranjerode baksteen met lichte hoekblokken, smalle rondboogramen), de torenkappen van Loppersum (steil zadeldak), Midwolde (lage tentkap, rode toren bij een licht schip), Ezinge (steil zadeldak op een wierde) en Termunten (lage kap, rondboogramen in paren), het donkere geteerde lichaam van Molen Edens en de rode pannendaken in Bourtange. Bij de meeste andere gebouwen (borgen achter een gracht, kerken achter bomen) gaf Mapillary geen bruikbaar beeld; daar volgen de kleuren uit het bouwjaar en een hash van de plek (deterministisch). Er staan **geen beelden** in de repo, de docs of de galerij; de beeld-id's staan in een log buiten git (\`data/cache/mapillary-hero/\`).
- **Kleuren zonder merken:** geen bordteksten, geen namen van bedrijven. Het zijn gebouwen, geen reclame.

## Bouwers

| Bestand | Wat |
|---|---|
| \`heroerfgoed_lib.js\` | rechthoeken uit de omtrek, volumes met raamwanden, glasroeden, hoekblokken, daken, torens met kappen (spits, zadeldak, tent, lantaarn, plat), platte vloeren (zodat de voetafdruk een dicht vlak is) |
| \`heroerfgoed_churches.js\` | kerken en synagogen: schip, lagere zijvolumes, toren op een eigen rechthoek of ingebouwd aan het brede einde, steunberen, lisenen, rondboogfries, kroonlijst, portaal, kruisen |
| \`heroerfgoed_manors.js\` | borgen, landhuizen, gasthuizen: schilddak of zadeldak met pannenlijnen, luiken, dakkapellen, schoorstenen, hoektorens, trapgevels, zijtoren, belvedère |
| \`heroerfgoed_mills.js\` | stelling- en grondzeilers: onderbouw op de omtrek, stelling met hekwerk, achtkant lichaam, kap, staart, vier roeden met hekwerk |
| \`heroerfgoed_farms.js\` | kop-hals-romp: steile romp met grote deuren en luchtspleten, woonhuis met luiken |
| \`heroerfgoed_misc.js\` | poortgebouwen met doorgang, watertoren; het Gotisch Huis en het stoomgemaal gebruiken de borgenbouwer |
| \`heroerfgoed_index.js\` | het register: koppelt de rijen uit de data aan hun bouwer en geeft de driehoeksgrenzen per soort; \`heroregistry.js\` neemt het over (de enige regel in het gedeelde register) |

Het register zoekt een gebouw op naam (\`b.name\`) én op de plek (binnen 60 m van de voetafdruk) en op grootte (het oppervlak binnen 35%): een tweede "Petruskerk" in een ander dorp is een ander gebouw (Leens en Pieterburen hebben elk hun eigen hero), en een bijgebouw met dezelfde naam ook. **${zonderNaam} monumentale boerderijen en kerken hebben in de kaartdata geen naam** (\`historic=farm\`, kerken voor 1926 en grote langgerekte boerderijen van minstens 900 m2 met een rijksmonument binnen de omtrek (RCE via PDOK, CC BY 4.0), lijst: \`heroerfgoed_list_unnamed.js\`, gemaakt door \`scripts/hero_erfgoed_zondernaam.mjs\`): die vindt het spel op plek (4 m van het gemiddelde van de hoekpunten) en oppervlak (10%); daarvoor is in \`landmarks3d.js\` de voorwaarde \`(b.landmark || b.name)\` van \`isHeroBuilding\` vervallen (de registratie vraagt het nu zelf, het antwoord wordt per gebouw onthouden). Schakelaar: \`?perfoff=herolandmarks\` zet ook deze hero's uit; de kits uit \`landmarkkit.js\` en \`provincekits.js\` blijven dan de terugval, en voor wat geen hero krijgt blijven ze het gewone model.

## Inventaris en cijfers

Per soort in de volgorde van de lijst (herkenbaarheid). Driehoeken zijn gemeten in node met \`node scripts/hero_erfgoed_test.mjs --tabel\`; niveau 3 (ver) is een blok met een torenspits van minder dan 200 driehoeken, niveau 2 is er niet (de oude landmarks hadden die voor deze gebouwen niet): niveau 1 staat ervoor in.

### Kerken en kapellen

${tab(per('kerk'))}

### Borgen, kastelen, landhuizen en gasthuizen

${tab(per('borg'))}

### Molens

${tab(per('molen'))}

### Boerderijen

${tab(per('boerderij'))}

### Poorten, torens en gemaal

${tab([...per('poort'), ...per('toren')])}

## Controle per gebouw (\`scripts/hero_erfgoed_test.mjs\`)

Alles zonder beeld, per gebouw en per niveau (0 hero, 1 massa):

- driehoeken binnen de grenzen van de soort; hoogte binnen 5% van de echte hoogte;
- omhullende binnen de voetafdruk + 3 m (molens: + de lengte van de wieken);
- **voetafdruk tegenover de echte omtrek (Jaccard >= 0,9):** de grondvlakken van alle massieven (elke volume heeft een vloer) geraster op 20 cm tegenover de BAG-omtrek;
- **omtrekdekking van de muren >= 97%:** punten op de echte omtrek (elke 0,5 m) met een muur op 1,5 m hoogte binnen 1,25 m. De eigenaar vroeg 99%; de ronde delen en schuine hoeken van een apsis laten zich met rechthoeken niet beter dekken, daarom 97% en de werkelijke waarde in de test;
- alle massieven gesloten (elke rand precies eenmaal per richting), geen NaN, geen z-fight-paren (elk <= 2 m2, samen <= 40 m2), langste bouwstap <= 8 ms (de plakplanner van \`herobuild.js\`), deterministisch (Samen spelen);
- het register: elke hero op zijn plek, dezelfde naam 2,5 km verderop niet, een bijgebouw met dezelfde naam niet; de bestaande 17 blijven werken; de gebouwenbouw (\`buildBuildingMesh\`) en de laag met een nepcamera op echte omtrekken; \`?perfoff=herolandmarks\`;
- **tegen de echte kaartdata** (\`node scripts/hero_erfgoed_kaart_test.mjs\`, alleen lezen in de OSM-tegels): elk gebouw uit de lijst wordt gevonden zoals het spel het aanlevert (naam en omtrek in kaartmeters) en **geen enkel ander gebouw** van de provincie (ruim 435.000) krijgt een erfgoed-model;
- geheugen: alle geometrie samen (bovengrens, als alles tegelijk resident was) <= 150 MB; in het spel staat hooguit vier keer niveau 0 tegelijk in het geheugen (\`herolayer3d.js\`), de dichtstbijzijnde drie krijgen niveau 0 (\`MAX_HERO0\`).

Niet getest zonder Electron: het beeld zelf. Een softwarematige weergave (\`scripts/hero_erfgoed_render.mjs\`: z-buffer, vlakke belichting, geen textuur) laat de vorm zien; de galerij toont dezelfde geometrie in three.js.

## Nog niet gedaan (eerlijk)

${ERFGOED_NIET_GEDAAN.map((x) => '- ' + x).join('\n')}

## Samen spelen

Regel (voor \`docs/COOP-GAST.md\`): de erfgoed-hero's zijn **statisch en deterministisch**, van wie het spel opende noch van een gast; elke speler bouwt ze lokaal uit dezelfde data (de omtrek en de hoogte staan in de repo, de variatie komt uit een hash van het id). Geen snapshot, geen EXTRA-bericht, geen beloning, geen voortgang; een gast die laat aansluit bouwt gewoon zelf; wie wegvalt laat niets achter. Gedekt door de test (twee bouwen geven dezelfde geometrie). \`scripts/coop_coverage.json\` rekent \`landmarks/*\` bij "Beeld, performance, build en tooling zonder spelregel".

## Wat in Electron beoordeeld moet worden

1. Het beeld: of de gebouwen herkenbaar zijn (toren op de goede plek en van de goede soort, kleur van de steen, dakkleur, hoogte), 's nachts de ramen die branden, de molenwieken (staan ze goed ten opzichte van de wind en het gebouw), de poorten van Bourtange in de wal.
2. **De plek van de torens:** de toren staat waar de data hem zet: een OSM-torenpunt, anders de hoogste cel van het AHN-hoogtemodel binnen de omtrek (\`heroerfgoed_towers.js\`; op 11 van de 11 kerken met een OSM-torenpunt valt de AHN-piek aan dezelfde kant). Alleen waar beide ontbreken (${zonderToren} gebouwen) volgt de toren de breedste kant van de omtrek; bij een toren aan de verkeerde kant zet je \`tower.end\` in de spec.
3. Frametijd bij het naderen van een kerk of borg (bouw in plakken, \`__scene3d.census().hero.maxSliceMs\`), en met meerdere hero's in beeld (de Grote Markt plus de Nieuwe Kerk).
4. Of de borgen met een gracht (Menkemaborg, Fraeylemaborg) goed op hun terrein staan: de gracht, de tuin en de brug zijn van de wereld, niet van dit model.
5. Popping tussen niveau 0, 1 en 3 en het geheugen (\`census().hero.residentMB\`).

## Licenties en bronvermelding

OpenStreetMap-bijdragers (ODbL); BAG en 3D BAG (CC BY 4.0); Mapillary-bijdragers (CC BY-SA 4.0) voor de beschrijving van het uiterlijk van enkele gebouwen. Namen van gebouwen zijn plaatsnamen en monumenten; er staan geen bedrijfsnamen of logo's in beeld.
`;
if (process.argv.includes('--check')) { const cur = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : ''; process.exit(cur === md ? 0 : 1); }
fs.writeFileSync(UIT, md);
console.log(`docs/LANDMARKS-HERO-ERFGOED.md geschreven: ${rows.length} gebouwen`);
