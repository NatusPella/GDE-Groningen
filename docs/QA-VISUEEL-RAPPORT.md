# Visuele QA-ronde: wat spelers bij release gaan zien

Deze ronde zocht naar visuele en UI/UX-problemen die een speler bij een normale speelsessie
tegenkomt: dingen die door de bestaande tests, de sweep-poort en de audits heen glippen omdat ze
niet als fout tellen (geometrie die door elkaar snijdt, HUD dat net buiten beeld valt,
onlogische scènes). Alles wat hier staat is **in beeld gezien** of met een harde meting in de
echte build aangewezen; codebewijs staat erbij waar de oorzaak vastligt.

**Versie:** branch/worktree `dsh-7539ff6b-37c8` (HEAD `75f0531aa`, versie 0.60.7/0.60.8), gestagede
game = bron-JS van deze commit + de voorgaande wereldbouw.
**Beeldbewijs:** `desktop/build/qa/shots/` (gitignored, niet in de repo opgenomen).
**Meetharnas:** `desktop/build/qa/harness/run.mjs` + pagina-scripts in `desktop/build/qa/pages/`.

## Werkwijze

- Electron met de QA-runner: `--no-sandbox` en een schrijfbaar wegwerpprofiel (op deze machine start
  Electron anders niet), maximaal twee runs tegelijk via de repo-slots, 1600x900/1280x720/1280x800/
  1024x768/1366x768/800x360/360x800. Geen echte opslag, geen geïnstalleerde app, poort 9000 ongemoeid.
- Beeldrondes: wereld-sweeps (seeds 1 en 7, meerdere tijden en weersoorten), verhaalstappen M01-M26
  (65 beelden), alle **100 cutscènes** (stills + een meetsampler op de echte wereld), voertuigmodellen
  rondom, de opening (119 frames van montage + keuken + verhuisdag), HUD per resolutie en toestand,
  alle menu's en de kaart, en de Samen-spelen-schermen.
- Meten én kijken: bounding boxes, overlap, tekstoverloop, effectieve fontgrootte, camera-in-gebouw,
  acteurs in water/props, voertuigen naast de weg, screenshotvergelijkingen (A/B schaduw aan/uit).
  Beelden zijn beoordeeld op contactbladen en op ware grootte.

Ernst: **hoog** = elke speler ziet het, vaak en op elk scherm; **midden** = veel spelers of een
duidelijk lelijk moment; **laag** = polish of kleine groep.

## Top-16 (samenvatting)

| # | Ernst | Vondst | Domein |
|---|---|---|---|
| 1 | hoog | **Vlieg-HUD staat bij elke vlucht linksboven en deels buiten beeld**: paneel `[-36,-36,363,185]` op 1280x720, `[-40,-40,359,181]` op 1280x800; oorzaak: CSS-orde (`position:relative` van de cockpit-rand wint van `position:absolute`) | HUD/vliegen |
| 2 | hoog | **C00.3 (verhuisdag) camerawerk kapot in de eerste minuten**: camera klapt op Tessa's rug (beeld vult het halve scherm), auto-shot staat op ~0,5 m van de Escapade | cutscenes |
| 3 | hoog | **Keuken C00.2: Tessa zit met een stuurhouding** (`arms:'wheel'`): armen wijd, handen zweven; close-ups lezen als uitgerekte mouwen (bbox 1,03 m breed) | cutscenes |
| 4 | hoog | **Vliegtuigmodel: de vleugel snijdt horizontaal door de cockpitkap** (vleugel y 1,94-2,06, kap y 1,90-2,50, overlap gemeten); de kap oogt bovendien opaque. Vrijwel zeker het "horizontale plane door het vliegtuig" van de eigenaar | voertuigen |
| 5 | hoog | **Op aanraak (800x360) dekt de knoppenruit het vliegtuigpaneel** ("Roer links"/"Omhoog"/"Roer rechts" elk 100%), en de paneellabels zijn 8 px | HUD/vliegen |
| 6 | midden | **Zwevende matras** in C00.3: prop heeft geen cue en blijft in de lucht hangen als de Escapade wegrijdt | cutscenes |
| 7 | midden | **Acteurs lopen door geparkeerde voertuigen** (Tinus door de trekker in M22.4, Jelle door de limo in M26.4) | cutscenes |
| 8 | midden | **Cutscene-voertuigen rijden niet over de weg**: vaste rechte lijnen; trekker in M02.intro tot 43 m van de dichtstbijzijnde weg (en politieauto eindigt in een gebouw) | cutscenes |
| 9 | midden | **Losse gebouwen staan 95-100% in het water**: vier Meerstad-huizen in het Woldmeer (vanaf de straat op 23 m te zien), een flat midden in de zee bij Eemshaven, een gebouw in de vaart bij Blauwestad; de plaatsingsaudit meldt dit niet omdat de drempel 0,1% toestaat | wereld |
| 10 | midden | **Doel-HUD (zone G) wordt op 1024x768 128 px breed en kapt de opdracht af**; overlap met straatkolom 54% | HUD |
| 11 | midden | **Vliegschool-bord overlapt de klok/datum** (17% op 1280x720 vliegtuigles, 35% heliles, 90-99% op 800x360) | HUD |
| 12 | midden | **Radio-ondertitel loopt over het vliegtuigpaneel en de linkerkolom/minimap** (tot 40% overlap) | HUD |
| 13 | midden | **Menutekst en kaarthint onder de 12px-vloer** (Loopbanen 11,7, Veroverd/Visboek 25 items 10,8-11,7, kaarthint 10,8) | HUD |
| 14 | midden, ter beoordeling | **Kist Kees staat bij aanvang niet op Eelde** (0 toestellen terwijl de strook er is; vermoedelijk ruimt de despawnregel het toestel op als de speler thuis staat), terwijl de rondvlucht-attractie/velddienst hem nodig heeft | voertuigen |
| 15 | laag, code-bewijs | **Blobschaduw van het vliegtuig staat op vlieghoogte** (wereld y=90,02 bij 90 m; heli doet het goed) en **de vliegtuigwielen zweven** 5/28 cm boven de grond — beide code-bewijs, zichtbaarheid niet overtuigend aangetoond | voertuigen/Lead |
| 16 | hoog (aanraak/klein scherm) | **Samen spelen op een telefoon en met veel spelers**: lobby-invulveld + "Verder" onder de vouw zonder scrollhint (360x800), pauzemenu-chrome vult ~43% van het scherm, spelerslijst (Tab) kapt 14 van 18 elementen af op 800x360, 16-speler wachtkamer heeft 15 kick-knoppen en één lange namenzin; ping-/naamlabels kappen af bij lange namen | samen |

**Ook onderzocht, geen bug gebleken:** het NPC-verkeer rijdt wél over de weg (3 plekken, 211 voertuigen,
mediaan marge −0,7 tot −1,25 m binnen het wegdek, 0 voertuigen buiten de weghelft) — de klacht "auto's
rijden niet over wegen" geldt de cutscene-voertuigen (rij 8). Wegdek-pop-in in dorpen bleek laadtijd
(koude start; na ~34 s staat de straat er) en de "kale Grote Markt" was een niet-overgeslagen
intro-cutscene in de QA-pagina, geen spelbug. Beide staan hieronder uitgewerkt.
## Fixronde en eindaudit: status per issue

Na de QA-ronde is alles gefixt (ronde 1) en is de gefixte build opnieuw geaudit; waar de audit liet
zien dat een fix niet of niet volledig werkte, is een tweede fixronde gestart. Stand per issue
(meting/bewijs uit de eindaudit in `desktop/build/qa/shots/audit2/`):

| Issue | Onderwerp | Status na eindaudit |
|---|---|---|
| #849 | vlieg-HUD linksboven/buiten beeld | **gefixt + gemeten**: paneel `[845,463,1244,684]` op 1280x720 (rechtsonder, in beeld) |
| #850 | aanraak: paneel onder de knoppen, labels 8 px | **deels**: paneel gecentreerd en vrij van de roerknoppen op 800x360; labels deels nog 8 px → ronde 2 (#877) |
| #851 | vleugel door cockpitkap | **gefixt + gemeten**: overlap `false`; glas doorzichtiger; modelbeelden opnieuw |
| #852 | blobschaduw op vlieghoogte | **gefixt + gemeten**: schaduw op wereld-y 0,03 (grond) en onzichtbaar hoog; heli idem (audit: `shots/audit2/vliegtuig/result.json`) |
| #853 | vliegtuigwielen zweven | **gefixt + gemeten**: onderkant alle wielen 0,00 |
| #854 | vliegschoolbord over zone C | **gefixt + gemeten in ronde 2**: 0 overlap op 1280x720 (bord ≤542 px) en op 800x360 (bord onder zone C, ook 0 met linkerkolom/minimap); restpunt: bord kan in de lesmenu-fase nog over de doelregel vallen (niet in de vlucht) |
| #855 | radio-ondertitel over paneel/kolom | **deels**: 1280x720 geen overlap meer; op 800x360 nog 35% over zone C → ronde 2 (#877) |
| #856 | Kist Kees niet op Eelde | **gefixt + gemeten**: 1 toestel bij start, na weglopen en op Eelde (op de strook, instappen ok) — `shots/audit2/kist-herkans/result.json` |
| #857 | "VOERTUIG" + auto-icoon in vliegtuig | **gefixt (code)**: "Kist Kees" + vliegtuigicoon; kaart is maar 4,5 s zichtbaar, niet apart in de auditbeelden |
| #858 | C00.3-camera op Tessa/auto | **gefixt + in beeld**: echte opening frame 070 (wide) en 074 (medium) — `shots/audit2/opening/` |
| #859 | keuken: stuurhouding | **gefixt + in beeld**: echte opening frame 024, armen langs het lichaam — `shots/audit2/opening/shots-opening-024.png` |
| #860 | zwevende matras | **gefixt + gemeten**: afstand matras↔auto 0,00 m over de scène |
| #861 | acteurs door geparkeerde voertuigen | **gefixt + gemeten**: actor-in-voertuig 0 monsters (was 26/16) |
| #862 | cutscene-voertuigen niet over de weg | **opgelost in ronde 3**: politie max 0,6 m en `propInBuilding` 0; trekker 9,1 m (alleen het eerste stuk parkeerplek→straat), daarna wegvolgend; M01/M05 gelijk |
| #863 | fietsers water/rijpose | **gefixt + gemeten**: paden 40 m + verbergen; C00.3-fietser verborgen vanaf 20,3 s |
| #864 | zwevende props + kermisauto's | **opgelost in ronde 3**: botsauto's hebben eigen model en gedragen props volgen de pols/palm uit de elbow-bot (met fallback); beeldbewijs in de opening |
| #865 | gebouwen in het water | **gefixt (runtime-mitigatie)**: Meerstad, Blauwestad én Eemshaven droog rond de voet (`shots/audit2/waterhuizen-herkans/*-a-hoog.png`, `shots/fixes/wereld-r2/run2/shots-huis-in-water-c-hoog.png`); onderliggende werelddata-fout blijft → **#878** |
| #866 | mist/olievlekken/bloed | **a+b gefixt + in beeld** (mist zichtbaar tot ~150 m, minder olie-achtige vlekken; `shots/audit2/weer2/`); c = bedoeld gore-decal-systeem, geen kapotte data (afweging/vervolg) |
| #867 | doel-HUD 1024x768 | **gefixt + in beeld**: opdracht volledig leesbaar op 1024x768 |
| #868 | tekst onder 12px | **gefixt (code/tests)**; Loopbanen-beeld toont de grotere regels |
| #869 | besturing-uitleg afgekapt | **gefixt (CSS-wrap)**; auditbeeld toont geen "…" meer in de korte regels |
| #870 | bubbels buiten viewport | **gefixt (code)**; niet apart in beeld (lage ernst) |
| #871 | Samen op klein scherm | **gefixt + in beeld**: hubkeuzes en acties op 800x360 volledig in beeld; sticky/scroll aanwezig |
| #872 | ping-/naamlabels | **gefixt + gemeten**: canvas groeit/krimpt; 16-24 tekens passen |
| #873 | spelerslijst Tab | **gefixt**: lijst scrollt; 800/360-metingen tonen alleen inhoud binnen de scrollcontainer |
| #874 | wachtkamer veel spelers | **gefixt (code/beeld)**: namen als chips, geen 15 kick-knoppen meer in het menu |
| #875 | wedstrijdkaart over HUD | **gefixt + gemeten**: 0 overlap in de audit |
| #876 | paneel over toetshint-regels (nieuw uit audit) | **gefixt + gemeten in ronde 2**: hintregels wijken boven het paneel (0 paren op 1280x720); voertuignaam verborgen in de vlucht |
| #877 | aanraak-vlieg-HUD 800x360 (nieuw uit audit) | **opgelost in ronde 3**: lesbord op 800x360 compact (één regel, 33,5 px), alle paren 0 (paneel/zone C/fcol/minimap/radio); op 360x800-portret blijven bekende overlap-restpunten (geen regressie) |

## Ronde 3: de restpunten afgemaakt (en nieuwe vondsten uit de tweede audit)

Na de tweede audit is een derde ronde gedraaid op de restpunten plus een tweede regressie-audit
(cutscene-sample van 15 scènes op de gefixte build, wereld-sweep met een nieuw seed, HUD-staten op
1366x768, voertuigen/vliegen en Samen spelen).

| Issue | Resultaat ronde 3 |
|---|---|
| #862 | **opgelost + gemeten**: M02-trekker volgt nu de weg (max **9,1 m**, alleen het eerste stuk parkeerplek→straat; 28/207 metingen >6 m), politie max **0,6 m**, `propInBuilding` **0**; M01/M05 ongewijzigd. Het pad is met de echte werelddata en de landrouter berekend en met de hand in `cutscenes_akte1.js` gezet; de politie gebruikt de generieke weg-snap met gebouw-veto. |
| #864 | **opgelost**: `handOf(mesh)` rekent de pols/palm uit de elbow-bot + `PERSON_RIG.FOREARM`; een gedragen prop volgt de hand (koffer/tas/doos −0,08 m, platte dingen +0,03 m), met de oude offset als fallback. Beeldbewijs: koffer naast Tammo's hand en Tessa's klembord in de hand (opening). |
| #877 | **opgelost + gemeten**: op 800x360 is het lesbord één compacte regel (33,5 px hoog, `top` net onder zone C) en zijn alle overlap-paren 0 (instrumentenpaneel was 43-44%). 1280x720 ongewijzigd; op 360x800-portret blijven bekende overlap-restpunten (geen regressie). Regressiewacht toegevoegd in `hud_layout_test`. |
| #880 (nieuw) | **opgelost**: het M15-spandoek toont de hele leus in twee regels (was afgekapt) en hangt bij stilstand/landing net boven de grond i.p.v. eronder (was onzichtbaar). |
| #868 (restpunt) | **opgelost**: op 1366x768 zijn de kleine regels in Veroverd en Visboek nu ≥12 px (meting `klein=0`); de menuvloer is daar toegepast. |
| #878 (werelddata) | **gedeeltelijk**: in de wereldbouw vallen gebouwen die na een tweede schuifpoging (max 60 m) nog ≥50% nat zijn uit de build, met per-pack logging en een pure test (12/12). Droogtest op de echte packcache: **Meerstad: alle 4 bekende huizen droog** (2 weggelaten, 5 verschoven) en **Blauwestad: 2 → 0**. **Eemshaven** blijkt geen werelddata-geval: de zee wordt runtime door `seatiles.js` toegevoegd (daarom de eerdere waterVer-hercontrole) — de runtime-cut blijft daar het vangnet; vervolg: nat-drop ná seatiles of de zeegrens aanpassen. Een volledige wereldbouw is niet gedraaid (release gate bezette de machine); de droogtest gebruikt dezelfde `features()`+`deriveFeatures()` op de echte cache. |
| Samen (r3) | **restpunten opgelost**: het kamercodeveld zat op 800x360 achter de plakkende knoppenbalk (nu velden vóór de uitleg, code vóór wachtwoord, extra onderruimte) en de spelersoverlay stak op 360x800 8 px buiten het scherm (`box-sizing: border-box`). Overige eerdere fixes ongewijzigd. |

Tweede regressie-audit: de cutscene-sample op de gefixte build gaf vier nieuwe `blok`-meldingen
(camera binnen ~1,1 m van een acteur). Visueel gecontroleerd (o.a. M09.outro): dat zijn
over-the-shoulder-shots en ze zijn niet slechter dan vóór de fix; geen actie. De wereld-sweep met
nieuw seed gaf geen nieuwe structurele fouten; de HUD-staten op 1366 gaven alleen de twee
tekstvloer-restpunten die nu gefixt zijn.
**Teststatus na ronde 3.** De volledige lichte selectie (`node scripts/run_tests.mjs`) gaf **867 geslaagd, 1 mislukt**: alleen `hamlet_traffic_test` ("traffic flows through the crossing") is rood. Dat is een tijdafhankelijke flake, geen codefout: dezelfde test faalt op hetzelfde moment op de **ongewijzigde main-checkout** (43 i.p.v. 69 auto's) en slaagde eerder op de dag wel. Alle domeintests van de gewijzigde code (HUD, cutscenes, Samen, wereldbouw-derive, voertuigen) zijn groen, `node --check` is schoon.
### Open restpunten na de fixrondes (eerlijk)

Na ronde 1 en 2 is dit wat nog openstaat; alles is op het bord als issue (kolom Bugs/Review):

- **#862 (gedeeltelijk):** de M02-politieauto is nu op de weg en eindigt niet meer in een gebouw, maar de **trekker** in dezelfde scène blijft op het gemeten anker 43,2 m van de weg (het anker ligt in voetgangersgebied en de generieke weg-snap levert daar wegvakken door gebouwen). Vervolg: wegvak-veto of vast startpunt per missie.
- **#877 (restpunt):** op 800x360 is de aanraak-vlieg-HUD nu schoon op zone C, linkerkolom, minimap, radio en paneellabels, maar in de echte vlucht overlapt het vliegschoolbord de bovenkant van het instrumentenpaneel (43%). Er is op 360 px hoogte geen verticale strook tussen zone C en het paneel die groot genoeg is voor het huidige bord; vervolg: bord op korte schermen compacter maken (één regel) of het paneel tijdelijk verbergen tijdens de lesmenu-fase.
- **#864 (gedeeltelijk):** kermiskarren hebben een eigen model en props hangen lager, maar gedragen props hangen nog niet aan de handen (generieke carry-positie).
- **#878 (nieuw):** de werelddata-fout achter #865 (natte gebouwen, auditdrempel 0,1%) blijft staan; de runtime-mitigatie voorkomt alleen dat spelers water door gebouwen zien.
- **#866c (afweging):** het "bloedtapijt" op de Hoendiep is het bedoelde gore-decalsysteem (splats bij voertuigtreffers), geen kapotte data; sneller laten vervagen is een ontwerpkeuze, geen bugfix.
- **#850/#855 zijn dicht** omdat het hoofddefect weg is; de restpunten zitten in #877.
De rest van dit document beschrijft de oorspronkelijke vondsten, bewijs en code-regels; de
fixstatus hierboven is de stand na de fixrondes.
Daarna in dit document: per domein alle vondsten met bewijs en code-regels, en een lijst met wat
niet is gedekt.

---

## A. Vliegen (expliciete klachten van de eigenaar)

De eigenaar noemde twee dingen: "vliegtuigen hebben een raar horizontaal plane door zich heen" en
"sommige HUD-onderdelen vallen (bijna) buiten beeld, bijv. bij vliegen". Beide zijn reproduceerbaar
en hebben een harde oorzaak.

### A1 (hoog) — Het instrumentenpaneel staat linksboven en is deels buiten beeld

- Bewijs: `desktop/build/qa/shots/hud/vliegen-1280x720/shots-vlieg-instr-1.png` (paneel linksboven,
  "Schoolkist"/"Gas"/cijfers afgeknipt); `.../vliegen-1280x800/...`, `.../vliegen-800x360/...`.
- Meting (`result.json`): `#hud .hud-instr` = **[-36,-36,363,185]** op 1280x720, **[-40,-40,359,181]**
  op 1280x800, **[-18,-18,248,135,6]** op 800x360. Kinderen buiten beeld: "Schoolkist" y=-28..-13,
  "163"/"90" y=-3..23, "Gas" x=-21..-4, toetsenregel x=-21..351.
- Oorzaak: `game/js/instrumenten.js:66` zet `#hud .hud-instr{position:absolute; right/bottom:var(--hud-edge)}`;
  `maakPaneel()` voegt daarna via `mountCockpitCss()` de cockpit-CSS toe (`instrumenten.js:133`) met
  `#hud .cockpit-frame{position:relative;...}` (`game/js/cockpit.js:6`). Het element heeft beide
  klassen (`instrumenten.js:135`); de selectors zijn even specifiek en de cockpit-regel staat later,
  dus `position:relative` wint. Het paneel komt in de normale flow op (0,0) en de `right/bottom`-offsets
  schuiven het als relatieve offset naar links/boven: −hudEdge.
- Bewijs van de CSS-orde: bestuur eerst een bus (dan is de cockpit-CSS al gemount) en start daarna de
  vliegles — hetzelfde paneel staat dan correct rechtsonder ([845,463,1244,684] op 1280x720).
- Fix-idee: `position:relative` uit de cockpit-regel halen (een absoluut paneel is zelf al containing
  block voor de `::before`), of `#hud .hud-instr.cockpit-frame{position:absolute}` toevoegen, plus een
  assertie in `hud_layout_test.mjs` op de paneelrect in een verse sessie.
- Spelerzichtbaarheid: elke speler die vliegt (verhaal M15, vliegschool, rondvlucht), op elk scherm.

### A2 (hoog) — Op telefoonformaat dekt de aanraakbediening het vliegtuigpaneel af; labels 8 px

- Bewijs: `shots/hud/800x360/shots-vliegtuig-lucht.png`, `shots/hud/360x800/shots-vliegtuig-radio-sub.png`.
- Meting: paneel [515.9,188.4,782,342] op 800x360; overlap "Roer links" **78x58 = 100%**, "Omhoog"
  100%, "Roer rechts" 100%, "Omlaag" 17%. Alle paneellabels meten **8 px** (km/u, m hoogte, m/s
  stijgen, wind, Gas, Kleppen, Gestel, toetsenregel); de 12px-vloer van `touch.js:99` dekt ze niet.
- Oorzaak: `touch.js:62-67` centreert `.hud-speedo` en `.hud-heli` op aanraak maar niet `.hud-instr`;
  paneelbreedte 372 px vast (`instrumenten.js:66`).
- Let op: dit is een **tweede, zelfstandig defect** dat pas volledig zichtbaar wordt na de fix van A1
  (dan staat het paneel rechtsonder, midden in de knoppen).
- Fix-idee: `.hud-instr` als `.hud-speedo` behandelen op aanraak (verschuiven/compacter) en de
  paneellabels in de 12px-vloer opnemen.

### A3 (midden/hoog) — Vleugel snijdt door de cockpitkap van het vliegtuig

- Bewijs: `shots/voertuigen/vliegtuig/shots-vliegtuig-los-cockpit-driekwart.png`,
  `-cockpit-zij.png`, `-cockpitpunt.png` (losse model-renders van dichtbij: de vleugel is zichtbaar als
  horizontale plaat dwars door de glazen kap; de kap oogt donker/opaque). Meting uit dezelfde run:
  vleugel y 1,94-2,06, kap y 1,90-2,50, `overlapt: true`.
- Oorzaak: `game/js/plane3d.js:24-25` — vleugel `BoxGeometry(1.5,0.12,10.6)` op y=2.0, glazen kap
  `BoxGeometry(1.5,0.6,1.1)` op y=2.2. De neusaccent-box op x=1.2, y=1.1 ligt volledig ín de romp en
  is onzichtbaar.
- Fix-idee: kap hoger (y≈2,55) of smaller/als twee zijruiten; vleugel iets lager; glasmateriaal/orde
  controleren.
- Dit is vrijwel zeker het door de eigenaar bedoelde "horizontale plane door het vliegtuig".

### A4 (laag, code-bewijs — zichtbaarheid niet aangetoond) — Blobschaduw staat op vlieghoogte

- Feit (gemeten in de echte vlucht): de vehicle-mesh staat op `v.z` = absolute hoogte
  (`game/js/scene3d.js:2693`); `buildVehicleActor` hangt de blobschaduw als kind op local y=0.02
  (`scene3d.js:636-638`). Meting: mesh op y=90, schaduw lokaal 0,02 → wereld 90,02; schaal 9 x 13,8 m.
- De heli maakt die schaduw vlak en laat hem met de hoogte vervangen (`heliflight.js:541-550` +
  `shadowlevel.js`); `planeflight.js`/`planecontrol.js` doen dat niet, dus bij pitch/roll kantelt het
  schaduwvlak mee met de kist.
- **A/B-controle:** met dezelfde camera en een stilstaande kist (`shots/voertuigen/vliegtuig/
  shots-vliegtuig-schaduw-aan-achter.png` vs `-uit-achter.png`, en `-onder`) is visueel vrijwel geen
  verschil te zien; de donkere panelen in de oudere vluchtbeelden zijn de onbelichte vleugelonderkant,
  niet de schaduw. Daarom: code-bewijs, geen bewezen zichtbare bug — wel een inconsistentie met de
  heli die het verdient om te controleren (bijvoorbeeld van boven/onder op grotere hoogte).
- Fix-idee: dezelfde behandeling als de heli in de vliegtuigtak, of de blobschaduw voor `isPlane`
  uitzetten in `buildVehicleActor`.

### A5 (midden) — Vliegschool-bord overlapt de klok/datum (zone C)

- Bewijs: `shots/hud/vliegen-wakker-1280x720/shots-vlieg-instr-1.png` (gele "KIEZELWEEK"-chip half
  achter het bord; crop `...-crop-890-0.png`).
- Meting: `#hud .mg-board <> #hud .hud-top-right` = 67x114 (17%) 1280x720 vliegtuigles, 106x149
  (35%) heliles, 75x114 op 1280x800, 193x99 (90-99%) op 800x360. Oorzaak: `minigamekit.js:95` reserveert
  360 px terwijl `.hud-top-right` in werkelijkheid ~293 px breed is.
- Fix-idee: de top-right-kolom echt meten (zoals `watchRightStack`) of het bord een eigen strook geven.

### A6 (laag/midden) — Radio-ondertitel over paneel en linkerkolom (ook in de vlucht)

- Bewijs: `shots/hud/1024x768/shots-vliegtuig-radio-sub.png` (+ crop), `shots/hud/1280x720/...`.
- Meting: 1024x768 paneel 181x34 (35%), straatkolom 231x30 (40%), minimap 32x34; 1280x720 paneel
  87x44 (15%), straatkolom 185x40 (29%); 1280x800 straatkolom 235x40 (37%).
- Oorzaak: `hud_panel.css:214` (`#banter-sub, #radio-sub` bottom 46px, max-width 56vw) tegen de
  minimap-/straatkolom (`hud_panel.css:217-232`) en het vliegpaneel (`instrumenten.js:66`).
- Fix-idee: in de ondertitelbreedte de kolommen reserveren of hem boven paneel/kolom tillen zodra
  `plane-flying`/`heli-flying` staat.

---

## B. Opening en cutscenes

De opening bestaat uit de trailer-montage (C00.1) + keuken (C00.2) + verhuisdag (C00.3). Iedere
speler ziet die in de eerste ~3 minuten, dus fouten hier wegen zwaar. Daarnaast is een steekproef van
alle 100 scènes op de echte wereld gemeten (camera, acteurs, voertuigen, props).

### B1 (hoog) — C00.3: camera klapt op de acteur/de auto

- Bewijs: `shots/cutscenes/bewijs/c003-tessa-rug-vult-beeld.png` (Tessa's rug/hoofd vult het halve
  beeld, met ondertitel "Eerst geld…" — dit is de echte opening, Lead-frames 081/084/100) en
  `c003-camera-op-auto.png` (camerastand op ~0,5 m van de Escapade).
- Oorzaak: `game/js/cutscenes.js:230-241` (handgemaakte shots) + `game/js/cutscript.js:568-583`
  (`fitCamera`) en `:454-491` (camera-uitwijk). `fitCamera` duwt een camera die in een gebouw staat
  *naar het kijkpunt toe* (max 85% van de afstand) i.p.v. terug; bij het nieuwe thuis staan daar de
  parkeergarage en de toren.
- **Nuance (eerlijk):** de "wide tegen de garagewand" uit de eerste stillrun bleek bij hercontrole een
  anker-/tegel-laadartefact en is géén release-bewijs; de echte opening (Lead-frames) is het harde
  bewijs dat de close-up op de rug optreedt. Een replicatie op het geladen thuis-anker mét fit-radii
  gaf wél een schone wide — het probleem is dus anker/collision-afhankelijk, maar treedt in de echte
  startroute op.
- Fix-idee: bij een blokkade achteruit/zijwaarts wijken langs de kijkas; toets per shot of de camera
  na correctie ≥2,5 m van het dichtstbijzijnde onderwerp staat.
- Spelerzichtbaarheid: elke speler, direct na de keuken.

### B2 (hoog) — Keuken C00.2: Tessa zit met een "stuurhouding"

- Bewijs: `shots/cutscenes/bewijs/keuken-closeup-armen-1.png`/`-2.png`,
  `keuken-tessa-armen-1/2/3.png`, `open1/shots-story-opening-keuken-s07-t19.8.png` en `-s12-t30.0.png`.
- Oorzaak: `game/js/cutscenehost.js:226` (en identiek `game/js/intromontage.js:539`):
  `TABLE_SIT = { recline: 0.02, footX: 0.42, footY: -0.44, arms: 'wheel' }`. `arms:'wheel'` is de
  autohouding (`models3d_people.js:1080-1082`) die de armen ~54° naar buiten zet. Gemeten bbox van de
  zittende Tessa in de echte host: **1,03 x 1,69 x 0,84 m** (Tammo 0,84 breed) — de armen zijn
  zijwaarts gespreid i.p.v. vóór op tafel.
- Fix-idee: `arms:'lap'` of een `'table'`-variant; één definitie voor beide bestanden.
- Spelerzichtbaarheid: elke speler in de eerste minuut.

### B3 (midden) — Zwevende matras in C00.3

- Bewijs: `shots/cutscenes/open3/shots-story-opening-verhuisdag-s06-t22.8.png` (matras nog op het
  dak) en `-s07-t23.5.png` (auto rijdt weg, matras blijft op de startplek hangen).
- Oorzaak: `game/js/cutscenes.js:194` (matras-prop) heeft géén cue; de auto krijgt op `:228` een eigen
  pad (`escapade`) en rijdt 45 m weg.
- Fix-idee: de matras hetzelfde pad als de auto geven of als kind van de auto-prop.
- Zichtbaarheid: code-bug die gegarandeerd optreedt; in de huidige shots valt de matras meestal net
  buiten beeld, dus niet elke speler ziet hem vallen.

### B4 (midden) — Acteurs lopen door geparkeerde voertuigen

- Bewijs/meting: `shots/cutscenes/road/result.json` (M22.4: Tinus 0-6,25 s in de voetafdruk van de
  trekker) en `open3/shots-M22.4-*.png`; M26.4: Jelle door de trekker-limo, gemeten en in beeld.
- Oorzaak: `cutscript.js` heeft geen actor-prop-collisie (alleen camera-prop, `:415-434`).
- Fix-idee: actorpaden langs props leggen of een generieke uitwijk in `cutscript.js`.
- Spelerzichtbaarheid: midden (missies M22 en M26).

### B5 (midden) — Cutscene-voertuigen rijden niet over de weg (eigenaarsklacht bevestigd)

- Meting op de echte wereld: trekker in M02.intro tot **43,2 m** van de dichtstbijzijnde berijdbare
  weg (115 van 207 metingen >6 m; `shots/cutscenes/road2/result.json`); op het startpunt van M01 haalt
  dezelfde trekker 88,7 m. De Escapade in C00.3 staat met de wielen op de verhoogde stoep/fietspad
  (`open3/...-s00-t0.3.png`). De politieauto in M02.intro eindigt op t 45,75-51,5 s **in een
  gebouw** (24 metingen `propInBuilding`).
- Oorzaak: voertuigpaden zijn kaarsrechte lokale lijnen, bijv. `cutscenes_akte1.js:174-176`
  (trekker 82 m recht) en `:194` (politie 57 m recht); `align:'road'` bestaat (`cutscenes_akte1.js:17,
  57-72`) maar wordt alleen door M21.intro gebruikt; `cutscript.js:641-659` interpoleert zonder
  wegtoets.
- Fix-idee: rijdende cutscene-voertuigen `align:'road'`-gedrag geven of per sample de weg volgen via
  `map.nearestRoadPoint`; korte ritten een echt wegpad geven.

### B6 (laag, ter beoordeling) — Fietslogica

- Goed nieuws: fiets en berijder zitten altijd aan elkaar (afstand **0,00 m** over alle scènes; geen
  zwevende/ontbrekende fietsen, geen trap-animatie zonder fiets).
- Fout: de banen zijn vaste rechte lijnen (C00.3-fietser 163 m recht; missie-intro's 54-70 m recht op
  vaste offsets). Op het echte thuis-anker zit de C00.3-fietser op t≈24,5 s **in het water**
  (`open2/result.json`, buiten de shots); op het Grote Markt-anker startte hij in het water.
- Ook: fietsers blijven na hun pad tientallen seconden in rijpose stilstaan (M01.intro: 68 s; geen
  "stap af"-cue). Meestal op ~40 m afstand, dus laag risico.
- Fix-idee: fietsers een kort weg-/fietspadpad rond het anker geven en na het pad laten afstappen of
  verbergen.

### B7 (laag) — Gedragen props zweven voor de borst; kermiskarren zijn auto's

- `shots/cutscenes/bewijs/c003-plan-zweeft.png`: het klembord hangt los voor Tessa's buik, handen
  omlaag; `c003-tammo-armen.png`: koffer niet in de handen. Oorzaak: `cutscript.js:286-293`
  (carry-positie: 1,0 m hoogte, 0,35 m voor de acteur, los van de handpose).
- `cutscenes_akte3.js:193,202`: `botsauto1/botsauto2: { kind:'auto' }` → de prop-soort `auto` is in
  `cutscenemodels.js:13` hard gekoppeld aan de volledige Escapade (4,7 m). Op de kermis staan dus twee
  straatauto's als botsauto (code-bewijs, schaal nog niet volledig in beeld).

---

## C. Open wereld, props en weer

Wereld-sweeps: seed 1 (60 beelden) en seed 7 (40), plus gerichte camerastanden en close-ups
(`shots/wereld/`). Ongeveer 130 beelden zelf bekeken.

### C1 (midden) — Losse gebouwen staan 95-100% in het water

- Na hercontrole is de claim preciezer dan in de eerste run: Meerstad is een **eilandwijk met droge
  straten** (Zwaneneiland, Futeneiland), maar er staan losse gebouwen 95-100% in het water. Bewijs op
  ooghoogte: `shots/wereld/nabrander/shots-meerstad-huis-ooghoogte-vanaf-straat.png` (huizenrij eindigt
  abrupt in open water, geen kade of oever) en `shots-meerstad-huis-dichtbij.png` (water tot de
  vensterbank); hoogbewijs `shots/wereld/waterhuizen/shots-huis-in-water-a-hoog.png`. Eemshaven:
  `shots-eemshaven-flat-zee-12m.png` en `-vanaf-zee.png` (flat met kleurrijke plint midden in de zee,
  tussen de windmolens); hoogbewijs `shots-huis-in-water-c-hoog.png`. Blauwestad/Leeuwerik:
  `waterhuizen/bladen/blad-03.png` links (gebouw ~95% in de vaart).
- Coördinaten en bereikbaarheid: Meerstad-huizen 100% in het Woldmeer op (5995.7,-664.8),
  (6021.2,-1346.0), (6237.8,-1459.7), (6313.4,-1449.6); dichtstbijzijnde droge straat Zwaneneiland
  (6010.5,-644.8) op 23 m — gewoon lopend/rijdend te zien. Eemshaven-flat (16134.9,-26167.6) op 97 m
  vanaf de kade (anders per boot). Blauwestad/Leeuwerik (31397.6,4882.1) op 62 m van de straat
  Watersnip.
- Waarom de audit dit niet vangt: `scripts/world/placement_audit.mjs --world` telt gebouwen ≥20% in
  water, maar de drempel staat 0,1% (≈370 gebouwen) toe, dus het script meldt niets; de 15 gemeten
  gevallen zijn een ondergrens.
- Fix-idee: waterpolygonen rond gebouwen knippen of daar geen waterlaag tekenen; de audit-drempel naar
  0 brengen. De werelddata is de bron (water ligt over de gebouwvoeten), niet de streaming.
- Spelerzichtbaarheid: midden — Meerstad ligt naast de stad en is op loopafstand zichtbaar; Eemshaven
  is een verhaalbestemming/vaargebied.
### C2 (geen bug gebleken) — Wegdek-pop-in was laadtijd

- Eerste meting leek op blijvende pop-in (Julianalaan Leens: gras onder de speler terwijl huizen en
  verkeer er al stonden). Hercontrole met ~34 s wachttijd op dezelfde plek als eerste stop gaf een
  volledig aanwezige straat (klinkers, stoepen, auto's, hoogbeeld hele laan;
  `shots/wereld/lang2/shots-lang2-leens-straat.png` + `-hoog.png`), en `poses2` op ~31 s idem.
- Conclusie: **laadtijd/koude start, geen blijvende bug** — niet in de top-lijst. Wel een signaal voor
  zwakke hardware: de volgorde (eerst huizen/props, later wegdek) verdient een blik op snelle
  hardware, maar het is geen release-blokker.
- De "kale Grote Markt"-meting (wereld-02) is **ingetrokken**: dat was de openings-cutscene die de
  poses-pagina niet oversloeg (letterbox/ondertitels, wereld nog niet getekend). De canary-run toonde
  de gebouwen al. Idem waren de zwarte beelden in seed-1/seed-7 echte laad-/reisschermen.

### C3 (laag) — Weer en decals

- Mist 0.7 maakt het hoogbeeld 100% wit en het straatbeeld <50 m zicht
  (`shots/wereld/seed-1/shots-w04-kust-hoog.png`); natte-wegvlekken lezen als olie
  (`shots/wereld/seed-7/shots-w14-a7-straat.png`); een bloedtapijt op de stoep aan het Hoendiep
  (`shots/wereld/seed-1/shots-w10-stad-straat.png`) — ter beoordeling of dit een decal-bug of bedoeld
  is.

---

## D. HUD, menu's, kaart en tekst (naast het vliegen)

Alle metingen uit `shots/hud/<resolutie>/result.json`; beelden in dezelfde map.

### D1 (midden) — Doel-HUD (zone G) wordt op 1024x768 128 px breed en kapt de opdracht af

- `shots/hud/1024x768/shots-voet.png`: doelregel toont "Nul / kras… / vijf…"; overlap
  `#hud .hud-mission <> #hud .hud-fcol` = 54% op 1024x768, 36% op 1280x800, 19% op 1280x720.
- Oorzaak: `hud_panel.css:166` reserveert 160 px voor zone H én 250 px minimap; op smalle schermen
  blijft bijna niets over.

### D2 (midden) — Menutekst en kaarthint onder de 12px-vloer

- 1280x720/1366x768/1600x900: Loopbanen `.lb-groep` 11,7 px, `.lb-sfeer-klein` 10,8 px;
  Veroverd/Visboek 25 items per paneel 10,8-11,7 px; kaartlegenda `.hint` 10,8 px.
- Oorzaak: `.gm-stage` zoomt met `--mz = ui/1.2` (`menu.css:11-19`), dus bij ui=1 wordt alle menutekst
  ×0,833 gerenderd; er is geen menu-tegenhanger van `--hud-min`.

### D3 (laag) — Besturing: de actie-uitleg wordt met "…" afgekapt

- `shots/hud/1600x900/shots-menu-controls.png`: "Springen, over hek of auto klimmen, uit het water
  klimmen, handrem, klapwie…"; meting `scrollWidth-clientWidth` = 579 px (Springen), 226 px (Samen
  spelen). Oorzaak: `menu.css:173` (`white-space:nowrap; text-overflow:ellipsis`) op regels die
  volledige uitleg bevatten.

### D4 (laag) — "VOERTUIG" met auto-icoon in het vliegtuig

- `shots/hud/1280x720/shots-vliegtuig-lucht.png`: rechts de kaart "VOERTUIG" met auto-icoon terwijl
  het toestel "Kist Kees" heet. Oorzaak: `vehiclenames.js:92` kent `plane` niet (valt terug op
  "Voertuig") en `hud_panel.js:518` (`VEH_ICONS`) heeft geen vliegtuig.

### D5 (laag) — Straatpraat-bubbels en naamkaarten kunnen buiten de viewport staan

- Meting: op 800x360 twee bubbels volledig buiten beeld (y=441 en 483 bij hoogte 360); op 1280x720
  idem ver onder de viewport. Oorzaak: `scene3d.js:2534` `projectToScreen()` controleert alleen
  "achter de camera" en klemt x/y niet.

### D6 (laag) — Overige telefoon-HUD-teksten onder de vloer

- 800x360/360x800: `.hud-district` 11,3 px; buskaartje "± 23 min" 8,7 px; minigame-bord `.mg-sfeer`
  8 px; aanraakknoppenlabels `.t-lb` 11,0-11,3 px. De vloer van `touch.js:99` dekt deze selectors
  niet.

---

## E. Voertuigen en verkeer

De voertuigronde fotografeerde alle modellen van meerdere kanten (113 beelden), deed een aparte
vliegtuigrun met losse model-renders en A/B-schaduwen, en mat het NPC-verkeer 75 s op drie drukke
plekken. De eigenaarsklacht "auto's rijden niet over wegen" blijkt **niet** te gelden voor het
NPC-verkeer, maar **wel** voor cutscene-voertuigen (zie B5).

### E1 (hoog/midden) — Vliegtuigmodel: vleugel snijdt door de cockpitkap

Zie A3: vleugel y 1,94-2,06, kap y 1,90-2,50, overlap gemeten; bewijs in
`shots/voertuigen/vliegtuig/shots-vliegtuig-los-cockpit-*`. Dit is het "horizontale plane door het
vliegtuig" dat de eigenaar noemde.

### E2 (laag, code-bewijs) — Blobschaduw op vlieghoogte

Zie A4: gemeten dat de schaduw op wereld-y 90,02 staat bij een vlieghoogte van 90 m; de A/B-beelden
laten vanaf de achtercamera geen zichtbaar verschil zien. Dus code-bewijs, geen bewezen zichtbare
bug; de heli doet het wél goed (`heliflight.js:541-550`), het vliegtuig niet.

### E3 (midden, functioneel) — Kist Kees staat bij aanvang niet op Eelde

- Bewijs: `shots/voertuigen/lucht/result.json` (`vliegtuigProbe`): bij paginastart 0 vliegtuigen
  terwijl `planeStrip: true` (dus `initPlanes` heeft het toestel gemaakt) en de speler thuis stond
  (~11,5 km van Eelde); in de modelcampagne gaf `PF.planeKind.init(w)` op de gestreamde strook
  0 toestellen (findStrip vond geen baan meer).
- Oorzaak: `game/js/planeflight.js:87-102` maakt het toestel één keer bij de start;
  `game/js/vehicle.js:840-851` ruimt alles verder dan ~260 m van de speler op, en `isPlane`/
  `playerOwned` staat niet in de uitzonderingenlijst; `planeflight.js:33-55` (`findStrip`) weigert
  een strook zodra er gebouwen in de geladen kaart staan.
- Gevolg: de rondvlucht-attractie/velddienst ("Zoek eerst een veld met de Kist") heeft dit toestel
  nodig; een speler die naar Eelde gaat voor de attractie vindt hem niet.
- Fix-idee: `isPlane` (en eigen heli/boten) uitsluiten in de despawnregel, en `findStrip` niet
  afhankelijk maken van toevallig geladen tegels (strook uit de werelddata halen).

### E4 (negatief resultaat, wel belangrijk) — NPC-verkeer rijdt wél op de weg

- Meting: 3 plekken (Damsterdiep/Grote Markt, Brailleweg/Hereweg, Boumaboulevard/Beneluxweg),
  75 s per plek, 72/69/70 unieke voertuigen (211 totaal). Per voertuig afstand tot de dichtstbijzijnde
  weg-as min de halve wegbreedte: mediaan −1,25/−0,71/−0,70 m (binnen het wegdek), maximum +0,45 m,
  **0 voertuigen** verder dan 1,5 m buiten de weghelft; 0 in water, 0 in gebouwen. Overzichtsbeelden
  (`shots/voertuigen/verkeer/`) bevestigen het beeld.
- Kanttekening: de meting gebruikt deels dezelfde wegdata als de AI (deels circulair); 13 metingen
  weken tijdelijk >108° van de wegvakrichting af ("spookrijden") maar dat zijn vrijwel zeker
  bocht-/segmentovergangen — niet als fout opgevoerd zonder dubbelcheck.
- Conclusie: klacht "auto's rijden niet over wegen" hoort bij **cutscene-voertuigen** (B5), niet bij
  het gewone verkeer.

### E5 (laag) — Overige modelpunten

- Neuswieltjes en staartwiel van het vliegtuig hangen 5 cm resp. 28 cm boven de grond
  (`game/js/plane3d.js:33-34`, code-bewijs; in de M15-les staat de kist op de grasstrook).
- De eigen vliegtuigmodellen/auto's die de QA-pagina zelf spawnde misten in de meetrun hun
  carrosserie; dat is vermoedelijk een QA-artefact (`parked`/`missionCar` in de testpagina), geen
  spelbug — ter controle bij geparkeerde missievoertuigen in het spel.

---

## F. Samen spelen

De co-op-ronde bekeek de echte UI-modules en 3D-markers met een **nep-sessiestaat** (lobby, hub, spelerslijst,
wedstrijdkaart, hostwissel, ping- en naamlabels) op 1280x720, 800x360 en 360x800. Een echte host+gast-sessie over
loopback is **niet** gedraaid: alle Electron-slots waren tijdens deze ronde bezet door parallelle QA-/testsessies op
deze machine (een gepatchte testbank-kopie staat klaar voor een follow-up). De vondsten gaan dus over layout, tekst
en CSS, niet over netwerkgedrag.

### F1 (hoog, aanraak/klein scherm) — Samen-hub en wachtkamer vallen achter de onderrand, zonder scrollbalk

- Gemeten op 800x360: paneel `.pm-samen` is 198,8 px hoog; de hubkeuzes lopen tot y=551 (scherm is 360), dus
  "Meedoen" is afgekapt en keuze 2/3 onzichtbaar; de host-16-wachtkamer heeft 1306 px inhoud, de knoppenbalk begint
  op y=878 en de kamercode staat op y=738 — alle acties buiten beeld. Er is geen scrollbalk
  (`pausemenu.css`: `.pm-samen { overflow-y:auto; scrollbar-width:none }`).
- Beeld: `shots/samen/800x360/shots-verbonden-host-16.png`, `shots-hub-waar.png`, `shots-hub-metwie-besloten.png`
  (en op 360x800 `shots-lobby-gast-typt.png`: codeveld + "Verder" onder de vouw).
- Fix-idee: scrollbar of fade tonen, kamercode + "Spel starten" sticky bovenaan, namen als chips, beheer naar het
  tabblad Spelers; op portrait het avatarblok inklappen en één compacte tabrij (de twee tabrijen + kop vullen
  anders ~43% van een 800 px hoog scherm).

### F2 (midden) — Ping-label wordt afgekapt bij normale online namen

- `cooppings3d.js:10-20,30`: canvas 384x72, tekstvlak 372 px, `bold 38px`, geen `measureText`/verkleining; tekst is
  `naam · tekst` met namen tot 16 tekens (protocol staat 24 toe). Gemeten: "Willem-Alexander · Kom hier" = **424 px**,
  "Tamboerijn Timo · Kom hier" = 411 px → valt weg. Beeldbewijs van het label zelf ontbreekt (baken buiten de
  kijkhoek), de tekstmeting is hard.
- Fix-idee: `measureText` + fontgrootte verkleinen, canvas breder, of de naam in dit label tot 12 tekens inkorten.

### F3 (midden) — Spelerslijst (Tab) kapt af op lage schermen

- `coopspelersui.js:65`: `#coop-spelers { max-height: calc(100vh - 124px); overflow: hidden }`. Op 800x360 beginnen
  de rijen op y=344 (scherm 360) → **14 van de 18** gemeten elementen buiten beeld, geen scroller: alleen de kop en
  de voetregel zijn zichtbaar. Op 360 px breed vragen de minimumkolommen ~212 px terwijl er ~191 px overblijft → de
  netstatus valt buiten de rand. Met 16 spelers zijn de rijen ~195 px hoog en is de lijst 9× zo hoog als het paneel,
  met verborgen scrollbalk.
- Fix-idee: `overflow-y:auto` op de lijst, netstatus onder de naam op smalle schermen, rijen inkorten.

### F4 (midden) — Wachtkamer met veel spelers: 15 "eruit zetten"-knoppen en één lange namenzin

- `lobby.js:456-465` maakt per gast een eigen knop `${naam} eruit zetten` onder de spelerslijst (bij 16 spelers 15
  knoppen, plus maxima/openbaar/overdragen/stoppen) in een paneel met verborgen scrollbalk; `lobby.js:442-459` zet
  alle namen in één doorlopende zin (`Spelers (16 van 16): naam, naam, …`, tot ~250 tekens) plus 5-6 alinea's vóór
  de knoppen.
- Fix-idee: beheer per speler in de lijst (zoals `coopspelersui.js` al doet) en namen als chips/korte lijst.

### F5 (laag, ter beoordeling) — Naamlabels en wedstrijdkaart

- `coopfigures3d.js:20-30`: canvas 256x64, tekstvlak 240 px, `bold 34px`, geen passing — 16 tekens = 234 px (past
  nét), 18 = 247 px (buiten het vlak), 24 ≈ 330 px (afgekapt).
- `.wed-kaart` (`coopwedstrijd3d.js:112-114`) staat met `position:fixed; top:18%` midden boven in beeld en dekt de
  HUD-strook linksboven; op 800x360 begint hij op ~65 px en raakt bij 4 regels bijna de onderrand. Beelden:
  `shots/samen/1280x720/shots-wedstrijd-uitnodiging.png` en `-uitslag.png`.
- Hostwissel-dialoog: tekst en knoppen passen op 1280x720; alleen wordt de secondenteller elk beeld in dezelfde
  alinea herschreven (geen flikkering waargenomen in stil beeld) — aandachtspunt, geen bewezen bug.

**Wel gecontroleerd en goed (of bewust):** gast ziet geen kamercode/beheer-knoppen (privacy/rolverdeling klopt),
wachtkamerteksten kloppen met de rol, wachtwoordlabels verschillen correct host/gast, hostwissel-overlay past op
1280x720, wedstrijduitslag past (562 px kaart, geen overloop), en pings/kleuren/vormen komen uit de bestaande
statuskleuren (geen eigen rood/blauw).
## Wat niet is gedekt (eerlijk)

- **Electron/venster:** 1920x1080 en 2560x1080 zijn door Electron afgekapt tot 1904x993 (venster kan
  niet groter dan het scherm); echte 1080p/ultrawide-layouts zijn dus niet bewezen. 1366x768,
  1024x768, 800x360 en 360x800 zijn wél gemeten.
- **Snelheid/laadtijd:** deze machine draait het spel op ongeveer een kwart van realtime (meerdere
  Electron-runs naast elkaar); laadtijden zijn daardoor strenger dan bij een speler. De gemeten
  wegdek-pop-in bleek na langere wachttijd geen blijvende bug (C2); op snelle hardware is dat beeld
  niet opnieuw gemeten.
- **Niet gedraaid** (te zwaar naast de Electron-rondes): de volledige zware auditfase (`zfight_audit`
  over de stad, `seat_audit`, `drive_audit`, `clearance_audit`, `province_test`), de
  `water_layers_audit` (SKIP: geen `data/cache/province`), en de volledige `test_all`-run.
- **Samen spelen:** een echte host+gast-sessie over loopback is niet gedraaid (alle Electron-slots bezet
  door parallelle QA-/testsessies, plus tijdslimiet); de co-op-beoordeling is gedaan met de echte
  UI-modules en een nep-sessiestaat, dus lay-out/tekst/CSS wel, netwerkgedrag niet. Een gepatchte
  testbank-kopie staat klaar in `desktop/build/qa/harness/coop/testbank.mjs` voor een follow-up.
- **Niet in beeld gekregen:** boot (geen waterpolygoon in de meetruns) en trein (E gaf geen cabine);
  ping-bakens in de co-op niet in de camera (tekstbreedte wel exact gemeten).
- **Bewust niet als bug opgevoerd:** place cards over bijna-zwart beeld bij nacht/overgangen
  (crossfade/laadmoment), grote boom voor de lens bij de Grote Markt-place-card (kan camerastand zijn),
  en de QA-ruis van sprongen die in water/gebouwen landen.

## Aanbevolen volgorde voor de release

1. **A1** (één CSS-regel; raakt elke speler die vliegt) en **B1/B2** (opening, eerste minuten).
2. **A3** (vliegtuigmodel) en **B5** (cutscene-voertuigen op de weg) — expliciete eigenaarsklachten.
3. **A2** (aanraak + vliegen), **C1** (gebouwen in water) en **B6** (zwevende matras) — duidelijk zichtbaar.
4. **D1/D2/D3** (kleine schermen, leesbaarheid) en de midden-vondsten uit E/F zodra die ronde klaar is.
