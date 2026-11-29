# Landelijkheid op niet-gekochte percelen (29-11, #1438)

Wens van de eigenaar: de weilanden zijn kaal als je ze niet gekocht hebt. Opdelen, vullen met landelijkheid, zonder de procedurele randen van vroeger
([PERCEELRANDEN-21-11.md](<PERCEELRANDEN-21-11.md>)), zonder last voor wie koopt, en gewassen die groeien zoals in de boerderij.

## 1. Meting (scripts/world/parcel_ambience_audit.mjs, echte wereld)

- 13.778 percelen in `bezit-percelen.json`; **10.660 zijn groter dan 2 ha** (weide 1.355 met 7.182 ha, akker 9.305 met 105.145 ha). De akkers zijn dus de grote
  kale vlakken: 3.257 akkers boven 10 ha (klasse 10-20 ha: 2.062, boven 20 ha: 1.195) en 127 weilanden boven 10 ha.
- Per streek (percelen > 2 ha): Hogeland 4.292, Veenkoloniën 2.616, Oldambt 1.538, Eemsdelta 1.154, Westerkwartier 748, Stad 312.
- In 24 vensters van 1 km (seed 3) stond in **38 van de 54 percelen > 2 ha niets** (geen dier, geen rekwisiet van de generator, geen kaartobject binnen de
  omtrek; zes streken: Hogeland 18 van 25, Westerkwartier 7 van 11, Veenkoloniën 4 van 7). Na het ontwerp: 0 leeg.
- Wat de speler nu ziet: de plattelandsgenerator (`countryside.js`) zet vee alleen op echte OSM-weide en dan nog met een hash-kans; akker blijft een
  kaal vlak in de grondkleur. Verre percelen zijn kleurloos groen, dichtbij is er niets om op te kijken.
- De procedurele randen (hekken, heggen, draad, bermen, biezen) zijn op 21-11 (#1092) verwijderd: ze volgden het raster en niet de kaart, hadden wisselende
  botsing en leken op sloten. Dit ontwerp voegt daarom **geen enkele rand toe**: de knip tussen kavels is een grasstrook van 3 m (kleurverschil), geen hek of sloot.

## 2. Ontwerp

`game/js/parcelambience.js` (puur): een perceel > 2 ha met omtrek (`bezit-vormen.json`) krijgt `designParcel`: draai naar de lengteas (kleinste omhullende
rechthoek), snijd in stroken van 28 tot 54 m (breder bij grote percelen), houd 8 m van de omtrek (de omtrek is op ca. 8 m nauwkeurig) en 3 m tussen kavels.
Een kavel heeft een rol: akker `crop` (78%), `hay` (12%), `fallow` (10%); weide `hay` (40%), `graze` (38%, minstens een per weide) en `rough` (22%).
Hoogstens 16 kavels per perceel. Een weide krijgt per graasplek een kudde (koe, rode koe, schaap of paard, 2 tot 14 dieren) via de eigen dierenlaag van de
generator (beweging, vlucht, geluid en huiden blijven van `countryside.js`). Verder: balen op hooikavels, een struikenrij (22% van de percelen) in een grasstrook,
een geparkeerde trekker (25% van de akkers vanaf 3 ha). Alles is een pure functie van perceel-id en omtrek; 99,8% van de percelen > 2 ha krijgt een ontwerp
(20 van 10.659 hebben een te scheve omtrek).

`filterDesign` haalt kavels weg waar `edgeBlocked` (weg, water, spoor, huis; dezelfde logica als `prop_conflict_audit`) iets vindt, bemonsterd om de 8 m.

### Gewassen en werk (speltijd)

Speltijd = `(kalenderdag - 1) * 24 + wereldklok`. Een kavel heeft een cyclus van 7 tot 10 dagen en een dagverschuiving uit zijn sleutel. Akker: dag 0 ploegen,
dag 1 zaaien, dag 2 tot N-2 groeien (stadium 0 tot 3 met `stadiumVan` uit `farmstatus.js`: zaailing, groeiend, bijna rijp, rijp), dag N-2 oogsten, dag N-1 stoppel.
Gewassen: aardappelen, bieten, graan en uien uit `boerderij.js` (zelfde vormen als je eigen akker, `farmcrops3d.js`), rotatie per cyclus (nooit twee keer hetzelfde
gewas achter elkaar). Koolzaad en mais bestaan niet in de boerderij en zijn dus niet toegevoegd. Hooikavel: dag 0 maaien, dag 1 hooien, dag 2 persen (balen
blijven liggen tot dag N-2), daarna groeit het gras terug. Het werk loopt overdag (7:30 tot 18:30 wereldklok) in banen van 6 m: het deel dat klaar is heeft
de nieuwe staat, de rest de oude, en de boer rijdt de banen (dus de strook verandert zichtbaar over de dag). Altijd zomer: geen winterfase.

### AI-boeren

`activeFarmers`: hoogstens 3, de dichtstbijzijnde binnen 800 m, alleen overdag, nooit bij `busy` (missie, cutscene, activiteit: `playerBusy`), nooit op een
gekocht perceel. De trekker (`trekker-groot`, boer met outfit uit `farmworkers.js`) en het werktuig (`bouwWerktuig`) zijn dezelfde als bij het personeel van Bezit.
Geen botsing: komt de speler of zijn voertuig binnen 12 m, dan blijft de trekker staan tot hij weg is. Buiten die 3 staat de rest alleen als staat (de
kleurstroken).

### Tekenlaag en budget (`parcelambience3d.js`, koppeling `parcelambiencelive.js`)

- Kavels: één `InstancedMesh` (maaistrepen als vertexkleur in de geometrie, kleur per instantie), hoogstens 1.200, dus één tekencall; tot 720 m.
- Planten: dichtbij (85 m, ruwe planten 42 m) instanced per gewas en stadium, hoogstens 2.400 in totaal, hoogstens 900 per (gewas, stadium)-mesh.
- Balen (300), struiken (500), machines (hoogstens 3 boeren en de geparkeerde trekkers binnen 260 m), vee binnen 420 m.
- Geen nieuw shaderprogramma, geen licht. De stroken en planten worden elke 2,5 s herbouwd (de speltijd loopt langzaam); gemeten in node: 2 tot 6 ms per tik
  (1 per 2,5 s), eerste tik tot 80 ms (machines bouwen). Budget in `scripts/perf/frame_budget.json`: systeem `ambience` (sectie `parcelambience`), 0,3 ms gemiddeld
  en 100 ms voor het langste frame. Niet gemeten in de echte Electron-run.
- Hoogstens 2 nieuwe ontwerpen per tik; ontwerpen ver weg gaan uit het geheugen.

### Bij aankoop (schone lei)

Een gekocht perceel (`ownsParcel`) krijgt geen decor. Wordt het perceel gekocht terwijl het in beeld is, dan krimpt het decor in 0,9 s weg en verdwijnen
het vee, de balen en de machines. Het decor reserveert niets op de kaart en heeft geen opslag, dus er blijven geen resten achter die de bouwvlakken van de
boerderij hinderen (die staan binnen het eigen perceel, het decor staat er nooit). Onderhandelen en kopen gebeurt in het Bezit-scherm (de wereld staat stil);
`decorVisible` kent ook een `negotiating`-haak voor als dat ooit in de wereld gebeurt.

## 3. Samen spelen

Het decor en de boeren zijn een pure functie van perceel-id en speltijd (kalenderdag en wereldklok), zonder bericht, zonder opslag en zonder netwerk. Host en gast
zien hetzelfde; wie later aansluit ziet direct dezelfde stand. Een perceel dat een speler kocht volgt de bestaande bezitregels per speler (#429): voor die speler
verdwijnt het decor, voor een medespeler die het niet bezit blijft het staan. De boeren zijn sfeer: geen beloning, geen voortgang.

## 4. Tests

- `node scripts/parcel_ambience_test.mjs`: gedrag op een synthetisch perceel en op de echte wereld (99,5% van de percelen > 2 ha een ontwerp; kavels binnen hun
  perceel; groei monotoon binnen een cyclus; rotatie; ploegen, zaaien, oogsten komen voorbij; boeren begrensd, overdag, niet bij `busy` of bezit,
  onafhankelijk van de volgorde; tekenlaag begrensd; krimp en verdwijnen bij aankoop; vee gaat weer weg).
- `node scripts/world/parcel_ambience_audit.mjs --strict`: de meting hierboven plus conflicten met het oordeel van `prop_conflict_audit` (`judge`): in 24 vensters
  (44.214 monsters van kavels, balen, struiken, vee, trekkers en 2.202 boerposities op vier dagen) 0 op weg, in water, op spoor of in een huis.

## Raakvlakken en niet gedaan

- `countryside.js`: drie kleine exports (`makeCountryAnimal`, `addCountryAnimals`, `removeCountryAnimals`). `main.js`: één regel (`frameGuard.run('parcelambience', ...)`).
- Niet aangeraakt: audio, gezichten, cutscenes, touch, het wegennet, LOD van bomen en ramen, `waterlevels.js`, `quaywalls.js`.
- Niet gedaan: ganzen, kieviten, reigers en rondvliegende vogels (de generator heeft zwermen, maar geen aansluiting op deze lagen), waterbak, schuilhut,
  elektriciteitspalen en poelen (een schuilhut zonder botsing is een muur waar je doorheen loopt; poelen zijn water, van de slotenagent). Verre percelen krijgen
  kleurstroken uit dezelfde instantiemesh in plaats van een aparte shader-LOD (geen extra programma). Niet gezien in het echte spel: alleen in een losse
  proefpagina (`.scr/weiland-leven/index.html`, niet in git) met een vlak terrein, zonder wegen en de echte tegels, en in node.

## Dieren per streek (weiland-dieren, 29-11)

Wens: "misschien ook weilanden met paarden e.d.?". Het vee van de graasplekken is nu een pure functie van streek en perceelvorm (`parcelambience.js`: `FAUNA`, `herdWeights`,
`pickHerdKind`, `herdMembers`), zonder nieuwe shaders of lichten en zonder netwerkbericht.

- **Soorten:** koe, rode koe, schaap, paard (kudde van 2 tot 6, met een veulen en soms een dekentje: vachten 6 en 7), pony (vacht 5, schofthoogte 0,7), ezel (vacht 4, langere oren), alpaca (model uit
  `animalmodels.js`, zeldzaam, alleen Westerkwartier en Westerwolde) en op kleine weides (tot 3 ha, 12%) kippen en ganzen. Kalfjes en lammeren zijn kleiner en volgen een moeder uit dezelfde kudde (`a.follow`).
- **Per streek:** Hogeland en Hunsingo schapen en koeien, Lauwerskust schapen, Westerkwartier paarden en pony's naast koeien, Veenkoloniën weinig vee (55% van de graasplekken heeft een kudde),
  Oldambt, Eemsdelta en Westerwolde gemengd. Perceelvorm: weides tot 4 ha wegen paarden en pony's driedubbel, boven 8 ha een vijfde; een lange smalle kavel (breedte tot 36 m, lengte minstens vier keer de breedte) is een dijk en krijgt schapen.
- **Gedrag** (alles in `countryside.js`, de bestaande beweging): grazen en staan, de kop volgt de speler (`zetBlik`), drinken bij een waterbak (een lage bak, `parcelambience3d.js`, hoogstens 60, alleen bij paarden, pony's en ezels), wegtrippelen voor een auto die te hard komt
  (bestaande vluchtstraal), rennen bij een knal (`scareByThunder`, dezelfde inslagteller als de donder), jongen volgen hun moeder. Het vee van de landelijkheid is `ambient`: een auto kan het niet doden; het schrikt en wijkt uit.
- **Budget:** hoogstens 150 dieren tegelijk (`ANIMAL_CAP`, de dichtstbijzijnde kudden eerst, binnen 420 m); kippen en alpaca's alleen als huid binnen 90 m, de rest als instanced kudde in dezelfde pools als de generator. De simulatie kost 0,12 ms per beeld voor 150 dieren (node);
  de ontwerpen en de herbouw vallen onder het bestaande budget `ambience` (0,3 ms gemiddeld, 100 ms langste beeld), getest in `scripts/parcel_fauna_test.mjs`.
- **Geluid:** alleen bestaande haken: een paard (`horse`) en een kip (`chicken`) doen mee in `world.countryAudible` (hoogstens een per soort), de opnames bestonden al in `sfx/ambience.js`. Niets nieuws opgenomen.
- **Samen spelen:** pure functie van perceel-id (soort, aantal, vacht, plek, waterbak); geen bericht, geen opslag. De beweging zelf (waar een dier loopt) gebruikt `Math.random` zoals de rest van de generator: host en gast zien dezelfde kudde bij dezelfde start, maar niet precies dezelfde pas. Geen beloning of voortgang.
- **Niet gedaan:** geiten (geen model; niet verzonnen), liggende dieren (geen pose in het skelet), een erf voor de kippen (de kippen staan in een kleine weide, niet bij een boerderij omdat het ontwerp geen erf kent). Kippen en alpaca's zijn alleen dichtbij te zien (binnen 90 m).
- **Tests:** `node scripts/parcel_fauna_test.mjs` (dierkeuze per streek en vorm, samenstelling, determinisme, begrensd, weg bij aankoop, jong volgt moeder, drinken, uitwijken, onweer, budget) naast `parcel_ambience_test` en `parcel_ambience_audit --strict` (waterbak meegemeten).
- **Beeld:** `.scr/weiland-dieren/index.html?view=gallery` (niet in git): alle vachten, dekentjes, veulen, pony, ezel, alpaca, lam en kalf naast elkaar; `?kind=horse&streek=westerkwartier` een echte weide met kudde en waterbak.
