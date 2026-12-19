# Besluiten 0.72.0

Besluiten die de agents bij de bouw van 0.72.0 zelf namen volgens de triagevoorstellen (docs/TRIAGE-0.72.0.md), met reden en
waar het in code of test staat. Elk besluit staat ook als comment in het issue. Elke sectie hoort bij één squad.

## S02 Techniek zonder beeld

| Issue | Besluit | Reden | Waar |
| --- | --- | --- | --- |
| #1604 (12) | Het loopbaanprofiel blijft per speler buiten de save; `getStorySave` leidt er stappen uit af. Bewust gedrag, geen bug. | Een speler begint een loopbaan zelf (#431); voortgang is per speler (#429), niet van een opslagplek. | docs/STATEMACHINE-FIXES-13-12.md, "Bewust gedrag" |
| #1604 (19) | Gezocht wordt nooit bewaard; elke lading begint rustig. Bewust gedrag. | Ontwerp "niet te snel politie": een lading mag geen achtervolging herstarten. | `scripts/gezocht_laden_test.mjs` |
| #1612 | De releasegate heeft geen stille nooduitgang meer. `GDE_RELEASE_SKIP_GATE=1` werkt alleen met `GDE_RELEASE_SKIP_AKKOORD="<datum>: <reden>"`, het akkoord van de eigenaar. De poort op haperingen in `norm_check` komt pas na de cijfers van S01. | AGENTS.md zegt al dat de nooduitgang alleen met akkoord van de eigenaar mag; nu dwingt het script dat af en de reden komt in de uitvoer. | `scripts/release/skip_gate.mjs`, `desktop/release.sh`, `scripts/skip_gate_test.mjs` |
| #1587 | Geen versietellers in vijftien bewaarmodules, maar een roulerende controle: elke tik van 2 s / 6 meet één sectie (winkel, verhaal, voortgang, huis, tellers, geld). Een volle ronde duurt nog steeds 2 s; een tik kost ongeveer een zesde. | Versietellers raken vijftien modules en de bewaartests; de roulerende controle verandert alleen `savegame.js` en is puur te testen. De meting in ms blijft voor S01. | `game/js/savecheck.js`, `scripts/savecheck_test.mjs` |
| #1511 | Alle zes wereldtests zijn groen op de huidige main met een gebouwde wereld en `GDE_PROVINCE_SRC` (storyflow_nieuw 3794/3794, akte2_doelen 250, bridge_fixes, roadclosures 1094, underpass_audit 30/30, taxirit_clipping). Er is geen code voor nodig; CI slaat ze zonder wereld over en dat blijft zo. | De rode stand kwam van een ontbrekende wereld, daarna van `storyflow_nieuw` (inmiddels gerepareerd in golf15/golf18). | stand-comment in het issue |
| #1601 | De auditrapporten worden niet gezocht. Per punt: 22 (ongegate `window.__`-haken, 111 stuks): blijft zo, want het is een lokale app en het beeld- en testharnas leest ze; een DEV-vlag zou de beeldservice breken. 24 (dode code): de poort staat groen (4 ongebruikte exports tegen budget 6). 26 (16-bit dier-id): geen protocolwijziging; het id wordt modulo 65.536 verstuurd en zoveel dieren leven nooit tegelijk. 14 en 15: alleen met een echte meting (S01). | Herhaling van de audit op de code, zoals de triage voorstelt. | stand-comment in het issue |
| #1602 | CSP wordt afgedwongen (besluit: ja) zodra de console in Electron en web schoon is; dat is een Electron-run en blijft staan. Gebouwd: punt 13, een rem op het raden van het sessiewachtwoord (vijf fouten in 60 s, dan 30 s geen enkel wachtwoord, één rem per sessie) en een vergelijking zonder tijdsverschil. Punt 12 (join-poort) heeft al `minTussen`; 11, 14, 15, 16 tot 25 blijven open. | Punt 13 is puur en raakt geen protocol. | `game/js/net/wachtwoordrem.js`, `scripts/net_wachtwoordrem_test.mjs` |
| #1298 | Een test die een bron als tekst leest wordt omgezet naar gedrag zodra de code een pure functie kan worden. Dit doet: de vluchtboot na de startscène van de heist (`bootNaScene`). De rest blijft een doorlopende jacht, per systeem een kleine nepwereld. | Een bronscan bewees niet dat de boot een koers kreeg; de gedragstest draait op een echte kaart. | `scripts/heist_onend_test.mjs`, `scripts/statecheck_test.mjs` |

Niet gebouwd, met reden: zie de stand-comments in #1048, #1588, #1591, #1670, #1652, #1653, #1654, #1605, #1606, #1505, #1299, #1450.

## Samen spelen: gelijkwaardige medespeler (branch v072-s04-samen)

Genomen door de agent van pakket S04 volgens de voorstellen in `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Een gast koopt met eigen geld | #1701 punt 1, #1560 | Jacht, garagebox, Pand & Poen en het overspuiten in een werkplaats staan open voor een medespeler, met zijn eigen geld en zijn eigen bezit. Terugdraaien is een regel in `WINKELS_GAST` (`coopgast.js`) en drie testregels. | Alleen voor wie het spel opende: strijdt met "geen host-only". |
| Gelijkspel deelt de plek | #1701 punt 2, #1609 | Gelijke tijden of totalen delen de plek en ieder krijgt de volle prijs van die plek, in zijn eigen portemonnee; de volgende plek schuift door. Vastgelegd met `scripts/coop/gelijkspel_beloning_test.mjs`. | Een winnaar die het alleen krijgt (oneerlijk), het geld in tweeën hakken (geeft minder dan de plek waard is). |
| Kickregel bij een afwezige gastheer | #1701 punt 3, #1607 | De bestaande stemming volstaat (ADR 0069, aanvulling 13-12): een gastheer in een scène of lading telt niet mee, de rest beslist met dezelfde regels (minstens drie spelers, of twee minuten verblijf bij twee spelers). Geen aparte regel. Het weggestemd worden van de gastheer tijdens een wedstrijd stopt die wedstrijd (een hostwissel draagt geen wedstrijd over): bekend, niet opgelost. | Een versnelde regel voor een afwezige gastheer (een hostrecht onder een andere naam); wachten tot de scene klaar is (laat een voorstel hangen). |
| Iedereen stoppen is voor iedereen een voorstel | #1603 punt 27 | Met medespelers in een lopend spel stelt ook wie het spel opende het voor aan de groep (iedereen moet ja zeggen, de voorsteller telt als ja). Stelt een gast het voor, dan stemt de opener mee (voorheen niet). In de wachtkamer of zonder medespelers stopt het meteen. Wie zelf weg wil verlaat het spel of draagt het over. | Stoppen door één speler zonder vraag (de opener had dat alleen: een hostrecht); een meerderheid in plaats van iedereen (laat een speler tegen zijn zin uit zijn spel gaan). |
| Overdragen: eerst het akkoord, dan omschakelen | #1603 punt 16 | De nieuwe gastheer schakelt pas om na `hw-over` van de oude (of als de oude weg is), geeft het na 15 seconden op (gelijk aan de oude) en wordt geen gastheer als de oude annuleert. | Omschakelen zodra de eigen wachtrij leeg is (gaf twee gastheren bij een time-out); een tweede vraag aan de rest. |
| Overgangsscènes spelen in een sessie | #1559 punt 4 | Elke speler ziet ze lokaal in zijn eigen verhaal; het is ondertitelpraat zonder bewegen of klok. | Blokkeren in een sessie (niemand ziet ze dan nog); een gezamenlijke scène (dwingt iedereen tot kijken). |
| De trein blijft een eigen dienst | #1565 | Iedereen start bij de kaartautomaat een eigen dienst; in een trein met een machinist rijd je mee omdat een trein fysiek één bestuurder heeft. Dat is een ontwerpkeuze, geen hostrecht. | Een gedeeld stuur voor de trein. |
| Fjord en foodtruck blijven lokaal | #1564 | De wagen met eigen omzet is van het eigen spel (`DEELS_KEUZE.fjord`, route lokaal). Dat een medespeler hem ook binnen een sessie start is open werk dat twee vensters vraagt. | Een gedeelde wagen (geen gedeelde pot, #675). |

### Wat niet is gebouwd en waarom

- Kleur kiezen bij het overspuiten door een medespeler (#1560): vraagt een keuzemenu en beeld.
- De rondvaartmissie met de toeristenshow, blast en stunt, de politieauto en de bootstap voor een gast (#1565): vragen voertuigfysica per speler en een echt venster.
- Een medespeler die de Fjord start binnen een sessie (#1564, zie hierboven).
- Niets hiervan is met meerdere echte vensters gespeeld; alle tests zijn pure Node-tests of sessies over een geheugentransport.

## Sport, water en lucht (branch v072-s06-sport)

Genomen door de agent van pakket S06 volgens `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien. Niets is in beeld of in Electron bekeken.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Voordeel alleen in de aanvalshelft | #1688 | De scheids geeft voordeel bij een gewone overtreding (geen kaart, geen strafschop, geen blessure) als het team van de neergehaalde de bal houdt en hij voorbij de middenlijn is. De fluit komt alsnog na balverlies binnen twee seconden. Regels: `voordeelMogelijk` en `voordeelStap` in `voetbalvingers.js`. | Voordeel overal (in de eigen helft loont doorspelen niet en de computer verliest dan vaker de bal); voordeel ook bij een kaart (een kaart wordt nooit weggelaten). |
| Ademmeter in de bestaande sim-strook | #1689 | De meter staat in de gedeelde strook (`simhud.js`) en niet in `hud_panel.js`, dat in dezelfde ronde bij Politie en Schermen wordt aangepast. De adem is per speler en blijft buiten de momentopname. | Een eigen balk in `hud_panel.js` (botst met S14 en S16); de adem van een gast naar de host sturen (niets over het net nodig). |
| Zeil klappert uit de regels | #1636 | `zeilFladder` zet `v.sailLuff` in `zeilStap`; het geluid in `audio/water.js` las dat veld al. Geen nieuw geluid, geen nieuw veld in het bericht. | Een apart schootgeluid (nieuwe opname, niet te beoordelen zonder gehoor). |
| Thermiek als pure functie, nog niet gekoppeld | #1693 | `thermiek.js`: bellen als vaste functie van cel, speldag en uur, met lift en wijzer. Er is geen zweefvliegtuig in het spel; de Kist en de heli doen niet mee. Koppelen kan zodra dat voertuig er is. | Thermiek op de Kist (verandert de vliegbalans en de landingstests zonder beeld te kunnen beoordelen); toeval per speler (bellen moeten voor iedereen gelijk liggen). |

### Wat niet is gebouwd en waarom

- Voetbal (#1688, #1634): eerste aanraking met richting, de wisselaanwijzer en de gast-paspijl; ze veranderen het spelgevoel en vragen beeld en een proefspeler. De regels staan klaar in `voetbalvingers.js`.
- Golf (#1673, #1666): het raakmoment, hoog en laag en doordrukken staan al in `pitchputt.js` (stond nog open in het issue). Open: dichtst bij de vlag op de driving ranges en midgetgolf, nieuwe plekken en banen die beeld vragen.
- Duiken (#1689, #1578, #1579, #1580): geluid onder water, caustics en doorzichtig water, wrakken echt opduiken en vissen vragen render en gehoor.
- Vliegen (#1693, #1635, #1038): baan met lampen en PAPI en naamvlaggetjes vragen beeld.
- Varen (#1037, #1700): de bouw staat; wat open staat is varen in beeld langs woonboten.
- Voetbalcarrière (#1114, #1115, #1117, #1157, #1374, #1179) en padel (#1665): niets gebouwd; wat open staat is controle in beeld of met twee vensters.

## S07 Voertuigen, vracht en openbaar vervoer

| Issue | Besluit | Reden | Waar |
| --- | --- | --- | --- |
| #1629 | "Iedereen dezelfde baanwagen" (#443) blijft: eerlijk en eenvoudig. "Eigen auto" komt later als losse tijdrit ernaast, niet in de wedstrijd zelf. | Triagevoorstel; een wedstrijd tegen elkaar met verschillende auto's is geen eerlijke uitslag. | docs/TRIAGE-0.72.0.md, besluitenlijst |
| #1686 | De racebalans (alles opvoeren 4.755 euro tegen 120 tot 250 per race) is al opgelost met besluit 15 van 13-12: racebeloningen verdubbeld, prijzen niet omlaag. Niets bijgebouwd. | De tabel staat in `economy.js` en wordt door een test tegen de oude waarden gelegd. | `game/js/economy.js` |
| #1686 | Bij de driftzones is geen herkansing met een toets nodig: een zone start vanzelf zodra je erin rijdt, dus "nog een keer" is gewoon de rotonde weer op. De toets komt wel bij de ringrace en de Hogelandrit (bestond al). | Een toets die niets toevoegt is ruis op de uitslagkaart. | `game/js/driftzone.js`, `game/js/herkansing.js` |
| #1686 | Het spook (je beste rit als doorzichtige auto) komt bij de ringrace en de Hogelandrit, in je eigen opslag en alleen voor wie zelf reed. De bruggenrace (boot) en de heli-ringen (heli) krijgen geen spook zolang er geen spookboot of spookheli bestaat: de spookmesh is een auto. | Een spookauto op het water of in de lucht leest als een fout; de mesh is beeldwerk. | `game/js/spookrit.js`, `scripts/spookrit_test.mjs` |
| #1686 | Driftzones buiten Stad worden niet blind bijgezet: de plekken komen uit de gebouwde wereld (rotondes in de tegels) en dat vraagt een wereldbouw. Open voor een ronde met wereld. | Een zone op een verzonnen plek kan midden in een weiland of huis liggen. | geen |
| #1696 | Een wrak in open water zakt weg en verdwijnt, ook als het er pas na het wrakken kwam (wat van een speler is, blijft). Een wrak aan de kant of op een brug blijft staan. | Het zinken was er voor gewone auto's, een wrak werd altijd overgeslagen. | `game/js/wrakopruim.js` (`kiesWrakkenInWater`), `scripts/wrakopruim_test.mjs` |
| #1696 | De gedragstest voor garage, afleveren en treinreis staat er (verkopen, bevestigen, prijs, reis). Daarbij gevonden en gerepareerd: het landschap in de treinreisscène sprong bij elke wissel van opname terug of vooruit. | `scroll` was p keer de snelheid van het huidige shot; nu de som van de stukjes. | `game/js/trainride.js`, `scripts/voertuigen_gedrag_test.mjs` |
| #1696 | De uitkering voor een gast in zijn eigen voertuig: schadevrije kilometers en de preek bij een rokende auto gaan al naar de gast zelf (`world.coopMeld`); er is geen tweede uitkering gevonden die alleen de speler van het spel krijgt. | Gecontroleerd in de code en `scripts/schadevrij_test.mjs`. | geen code nodig |
| #1687 | Etappes zitten in de rit zonder dwang: op elke etappegrens komt een melding die naar een pauze wijst, de verplichte pauzes blijven die van de tachograaf. Het ritkaartje is de bestaande klusregel plus een regel over de etappes bij een lange rit. | Een tweede pauzeregel naast de tachograaf zou botsen. | `game/js/freighthud.js`, `game/js/sidejob_vracht.js`, `scripts/freighthud_test.mjs` |
| #1687 | Het insteken krijgt een cijfer van 1 tot 10 (afstand tot de deur, scheefstand, klappen, inklappers) als de lading begint te lossen. Het beïnvloedt het loon niet. | Een cijfer zonder geldstraf geeft terugkoppeling zonder frustratie. | `insteekBeoordeling` in `game/js/freighthud.js` |
| #1687 | Konvooiklok, geluid en beeld bij vermoeidheid en de niet-aangesloten regels blijven open (geluid en beeld). | Vraagt beeld en gehoor. | geen |
| #1631 | De uitslag van een lijndienst (medaille, gehaalde halten, gemiddeld halte-oordeel, gemiste halten) staat op de bijbaankaart. De deuren in bus en trein zitten al op dezelfde toets (O). B12 (wat een gast in de bus ziet) blijft open tot een bekijk met twee vensters. | Bevindingen G1 en de toetsen; B12 is alleen in beeld te beoordelen. | `busUitslagTekst` in `game/js/busride.js`, `scripts/busdienst_test.mjs` |
| #1632, #1695 | De seinpalen en de stopmarker als 3D langs het spoor, het gele licht in het cabinebord en de baanvaksnelheden blijven open: het is beeldwerk. | De plekken en het sein zijn er als pure regels. | geen |
| #1570 tot en met #1576, #1630 | Gecontroleerd op main: alles uit de wens staat er al (golf2-p19), plus de Realistischer-schakelaar van `v072-vrachtwagen`. Niets dubbel gebouwd. | Zie de stand-comments in de issues. | `scripts/vracht*_test.mjs` |
| #833, #1155, #1533, #1558, #1628, #922, #1085, #1493, #1540 | Geen nieuwe code in deze ronde: wat zonder beeld kon staat er al, de rest vraagt Electron, een live bron of een gebouwde wereld. Stand per issue staat in de comments. | Geen beeld in deze ronde. | geen |

## HUD, besturing, toegankelijkheid en taal (branch v072-s14-hud)

Genomen door de agent van pakket S14 volgens de voorstellen in `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Twee keuzeschermen bij de start | #1595, #1615 | Het eigenaarsbesluit van 21-11 geldt: scherm 1 is Alleen of Samen (elke start, zoals nu), scherm 2 is alleen voor een nieuw spel en bundelt moeilijkheid, toegankelijkheid en, als het past, besturing en het beeldadvies. Elke vraag heeft een standaard, dus Verder werkt altijd. De Samen-stappen (naam, toestemming, sessie) tellen niet mee: ze zijn het vervolg van de keuze Samen. Het plan staat als data in `game/js/startschermen.js` (test `startschermen_test`); het aansluiten op `startscreen.js` vraagt beeld. | Een keuzescherm per onderwerp (vier of meer): te veel drempels in de eerste minuut. Alles in een scherm: Alleen of Samen moet apart blijven omdat er bij Samen toestemming en een naam achteraan komen. |
| 'Tokkie Beats' heet Bonkbeats | #1617 | De zender heet Bonkbeats (DJ Bonkie blijft). Het id `tokkie` blijft staan in opslag, protocol en code; alleen wat de speler ziet of hoort verandert. De ingesproken regels van die zender gaan mee in de TTS-ronde #1388. | Een naam met 'Tokkie': het woord komt van een echte televisiefamilie (constitution 2). |
| Bijbaan voor het werk, ronde binnen een bijbaan, klus voor Klusjesbord en Bezit | #1657, #1674 | Eén woordenlijstregel (docs/WOORDENLIJST.md) en een regel `bijbaan-klus` in `scripts/text_audit.mjs`: een tekst die klus en bijbaan dicht bij elkaar noemt, wordt afgekeurd. Negen plekken omgezet (prestaties, boerderijkaart, hulp voor de bijrijder, meubelperk, Te doen, verhaalstap N1). 'Klusje' voor het Klusjesbord blijft. | 'Klus' ook voor een ronde in een bijbaan laten staan: twee woorden voor een ding. |
| 'Minder beweging' is de enige naam van de instelling | #1657 | De regel `instellingnaam` in `text_audit.mjs` keurt 'Beweging beperken' af in speltekst; in code-commentaar en changelog-geschiedenis mag de oude naam blijven. | Beide namen: de speler zoekt de instelling onder een naam. |
| Eerste wapen krijgt één kaart | #1615 | Een kaart 'Een wapen in de hand' (richten, aanvallen, wapens wisselen; berovingen kosten een deel van je geld) via hintkit.js, één keer per apparaat, te voet, niet in de eerste twee minuten, niet tijdens een achtervolging. | Een kaart bij elk wapen: te veel kaarten. |
| Uitstappen in de lucht: laten zoals het is | #1616 | Met een heli of vliegtuig in de lucht stapt niemand uit: `heliExitBlock` en `planeExitBlock` weigeren met een reden ('Eerst landen'). Een aparte bevestiging bij hoogte is dus niet nodig; de test borgt de weigering. Y uit het vliegtuig blijft zoals in #1664. | Een bevestigingsknop bij hoogte: er is niets om te bevestigen als uitstappen daar niet kan. |
| Het waarom van een ster als icoon: acht groepen | #1675 | `game/js/wantedwhyicon.js` zet elke soort uit `wantedwhy.js` op een groep (voetganger, getuige, schade, schieten, verkeer, inbraak, politie, dronken) met een bestaand icoon en een korte naam; sterren zijn leeg, vol of 'raakt vol' (hitte vanaf de helft). Per speler, lokaal. Het tekenen naast de politiekaart vraagt beeld. | Een eigen iconenset voor de politie: de iconenset van ADR 0041 is genoeg. |

## Economie, Bezit en kleding (v072-s15-economie)

### #1648: geldnorm per speler, groepsbonus hoogstens x1,5

- **Besluit:** elke speler verdient zijn eigen norm (game/js/moneynorm.js, MONEY_NORM). De groepsbonus van Samen spelen (1+1=3) blijft, maar de factor per speler stopt op x1,5 (GROEPSBONUS_MAX, was 3). Twee spelers samen verdienen dus nog altijd 3 keer het bedrag van één speler (1+1=3); een derde, vierde of tiende speler tilt het bedrag per persoon niet verder, alleen het totaal groeit mee. normVoorGroep (de norm per speler bij een groep) volgt dezelfde factor, dus de herhaalbare bron en het passieve deel blijven verhoudingen van dezelfde norm.
- **Reden:** de groepsbonus is tempo (samen sneller klaar), geen extra geld. Met x3 kon een groep van vijf het eindspel 3 keer zo snel leegverdienen als de norm toelaat (loonstapel, kraslot, akker) en breken twee spelers de economie. Past bij ADR 0069 (voortgang per speler) en "geen host-only": de factor kent alleen het aantal spelers, geen plek.
- **Afgewezen:** (a) x3 laten staan en de norm per speler verlagen: dan voelt alleen spelen straf. (b) geen groepsbonus: Samen spelen verliest zijn beloning. (c) een tweede plafond per dag: extra regel zonder winst boven het plafond per persoon.
- **Test:** scripts/groepsbonus_norm_test.mjs en groepsbonus_test.mjs falen zonder de wijziging. Wat nog meting vraagt: de akker huren tegenover eigen machines en de 34 banen zonder normtest (spelmeting).

### #1639: per speler en per figuur een eigen kast

- **Besluit:** Tammo en Tessa hebben elk een eigen kast (clothing.js, W(ch)), en elke speler heeft zijn eigen kast in zijn eigen opslag. Wat Tammo koopt, heeft Tessa niet; wat een medespeler draagt komt nooit in jouw kast. Een figuur of medespeler kan een stuk lenen via de outfit-code (encodeOutfit, decodeOutfit, cleanOutfitCode): dat is alleen lezen en kopieert niets in een kast.
- **Reden:** dit is wat de code al deed; vastleggen voorkomt dat iemand een gedeelde kast gaat bouwen. Past bij ADR 0069 en "geen host-only".
- **Afgewezen:** één gedeelde kast voor beide figuren (een koop zou voor het andere personage verdwijnen en de winkel kan niet meer weten wat past); een kast die mee verhuist met de host.
- **Test:** scripts/kast_per_speler_test.mjs. Werkkleding per baan, vermomming als keuze en reacties blijven open (hangen aan beeld, #1611).

### #1647: slapen is geen tijdmachine, zonder harde grens op speluren

- **Besluit:** er komt geen harde grens op de speluren per echte minuut. Wel geldt de bestaande regel: wat de klok in één keer vooruit zet (slapen, trein, cheat) telt niet als speeltijd (speeltijd.js speelUren), dus de akker rijpt niet, het passieve inkomen tikt niet door en de dagquota verversen pas na 180 seconden speeltijd (quotumVandaag). Kalender, kasboek, meubels en voetbalagenda tellen een nacht op dezelfde drempel (dagwissel.js).
- **Reden:** een harde grens zou ook de kalender, de verhaaltijd en de reizen raken en maakt slapen tot een rem op het verhaal. "Geen inkomen tijdens een sprong" lost het misbruik (vier keer slapen in een minuut) op zonder dat. Bewezen in bezit_exploits_test (vier nachten in twaalf seconden is minder dan een half speluur).
- **Afgewezen:** een harde grens van speluren per minuut op de klok zelf; slapen alleen 's avonds toestaan.
- **Test:** speeltijd_test, dagwissel_test, bezit_exploits_test, finance_test (al aanwezig en groen). Nog niet gedaan: een proef met een echt perceel in het spel (vraagt Electron).

## Bijbanen, politie, straat en telefoon (branch v072-s16-bijbanen)

Genomen door de agent van pakket S16 volgens de voorstellen in `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Een getuige geeft hooguit twee sterren, alleen bij een schot | #1680, #1684 | Een tweede getuige tijdens één ster geeft een tweede ster, maar alleen bij een schot of een ontploffing, nooit bij diefstal of schade, en nooit meer dan twee. Eén ster per getuige blijft de regel bij de eerste ster (G40). Pauze van 20 seconden per speler; het niveau en de pauze horen bij de dader (`coopgezocht.js` `tweedeGetuigeSter`). Test: `scripts/getuigesterren_test.mjs`. Het zicht door muren is niet getoetst (zie het issue). | Twee sterren bij elke getuige (rondrennen zou te snel politie geven), een getuige bij diefstal of schade (juist de dingen waar G40 mild voor wil zijn). |
| De zweefstand schuift naar na 0.72 | #1667 | Geen ADR voor een nieuwe spelertoestand in 0.72.0: zweven vraagt eerst hoge plekken en klimtorens (#1641) en het is duur om terug te draaien. De polsstok als vrije oversteek hangt aan dezelfde hoge plekken. Het issue blijft open als wens na 0.72. | Nu een ADR schrijven zonder dat hoge plekken bestaan (het ontwerp zou raden). |
| Inbreken: de bewoner is per speler, de buit is direct geld | #1625, #1677 | Wat de bewoner doet (slaap, gezien, bellen) staat per speler en per woning in de eigen wereld van die speler; de buit blijft direct geld, geen tas (geen ADR). Bewonersregels zijn tekst, zonder stem. De deur vertelt wat je kunt weten, maar een op de zes hints klopt niet. | Eén gedeelde bewoner voor de hele sessie (twee spelers zouden elkaars klus verpesten), een tas die je eerst naar huis moet dragen (grote nieuwe mechaniek, eigen ADR). |
| Reputatieregels zijn tekst, zonder stem | #1642, #1679 | De burgemeestersgroet in een veroverde buurt en de haken op straat zijn tekst; stem komt alleen als het TTS-budget over is, in ronde #1388. De haken hebben een dagplafond per soort en per speler, zodat niemand zijn naam kan opkrikken door hetzelfde steeds te doen. | Alles inspreken in deze ronde (kost opnames voor een bijzaak). |
| Taxi: de klant is dichtbij, de fooi loopt, de Soepel-teller telt foutloze ritten | #1622, #1676 | De volgende klant wordt vier keer zo vaak gekozen als de ophaalplek binnen 450 m ligt; nooit twee keer dezelfde. De fooi komt uit één tabel (`taxiklanten.js`) en staat tijdens de rit op de strook. Vier nieuwe klanten, dus elf soorten. Alles lokaal per speler. | Altijd de dichtstbijzijnde klant (voorspelbaar en saai), een fooi die tijdens de rit al wordt uitbetaald (de afrekening blijft bij het afzetten). |
| Dagstaat bij het bed, safehouse als spaardoel | #1623, #1683 | Bij elke nacht die een dag toevoegt toont het bed wat je die dag deed (geld, later verhaalstappen en prestaties via een haak). Elke speler heeft zijn eigen ochtendmeting op zijn eigen wereld. Een safehouse dat je nog niet hebt is een kandidaat voor het spaardoel in Te doen. Of dagelijkse dingen echt bevriezen binnen een verhaalstap is niet onderzocht: dat vraagt spelen. | Een kaart bij een dutje (komt elke keer), een spaardoel dat de prijs van de eigen woning toont terwijl de deur het ook al zegt (de prijs komt uit dezelfde bron, `gebieden.js`). |
| Telefoon- en fotoregels als pure regels | #1626, #1685, #1678, #1640 | Auto, boot, heli en taxi laten komen en foto als speldoel staan als pure regels klaar (`phonediensten.js`, `fotodoel.js`); de contacten en het bijplaatsen van een boot of heli zijn beeldwerk. Boot en heli komen bij een steiger of een platform en kosten meer dan een auto. | Boot en heli voor de deur zetten (op straat gaat dat mis). |

### Wat niet is gebouwd en waarom

- Zichtkegels tekenen op de minimap, de boetevraag aan het raam, de limiet in de HUD en het taxi-strookje met de fooi in het echt: de regels staan klaar met tests (`police/zichtkegel.js`), het tekenen vraagt beeld en `hud_panel.js` (niet tegelijk met S06 en S14).
- #1501 (fiets, tegenwindzin, 3D-busrit), #1286 (dienstkaart met slotregel), #944 (klap op een fietser): alleen te beoordelen in beeld.
- #1597 (reisstap-handelingen, Bezit-ontgrendelingen, eerste uur): nieuwe mechaniek en een besluit over de stapvolgorde; geen balanstest zonder spelen.
- #1641: hoge plekken, frase per streek en bankjesboek zijn nog niet gebouwd.

## S12 Gebieden, slot, stemmen en TTS

| Issue | Besluit | Reden | Waar |
| --- | --- | --- | --- |
| #1650 | Alles wat je hoort is Nederlands: Tessa en Tammo zonder Gronings. Het besluit stond al in de triage; de test zegt dat er geen Groningse Tessa-opname meer is die nog vervangen moet worden. | Constitution 1: Gronings alleen met zorg. | `scripts/tts_tessa_nederlands_test.mjs` (193 jobs, 0 Groningse opnames over) |
| #1650 | Elke DJ-zender met eigen regels krijgt er twaalf (was 2 tot 8) en de DJ-regels en zender-idents zoeken eerst een opname voordat ze terugvallen op ondertitel met mompelstem. Tot de TTS-ronde draait klinkt alles zoals voorheen. | De DJ's waren stil en herhaalden na twee, drie regels; de terugval houdt het spel werkend zonder ronde. | `game/js/radiochannels.js`, `game/js/radio.js` (`djSpeaker`, `announceChannel`), `scripts/radiodj_stemmen_test.mjs` |
| #1650 | De 20 reclames in `radioads.js` (`RADIO_ADS`) worden niet ingesproken. | Ze worden nergens afgespeeld: het spel speelt de reclames uit `radiospotsdata.js` (al ingesproken) en, bij een gat, een Radio Proat-regel. Opnemen kost geld voor stilte. Voorstel voor later: de lijst schrappen of aansluiten op `planAdBlock`. | `game/js/radioads.js` |
| #1650 | Politie (6 zinnen x 5 stemmen) en straatstemmen (30 tot 40 zinnen) blijven open. | Nieuwe clips staan op vaste paden in `audio.js` (`POLICE_BARK_AUDIO`, `NPC_PHRASE_AUDIO`): de code uitbreiden vóór de opnames bestaan zou stille regels geven. Eerst de TTS-ronde, dan in één commit de lijst en de paden. | `scripts/tts_barks_lines.mjs`, `game/js/audio.js` |
| #1649 | Niets bij te bouwen: gespreksduck 12 dB, binnenfilter alleen op de radiobus, binnengalm, voorladen van stemmen, willekeurige startmaat en vluchtmuziek per ster staan al op main (audit 13-12, pakketten A1 tot A11). Open blijft alleen de luistersessie van de eigenaar (G066). | Zie `git log --grep "audit 13-12"`. | `scripts/audio_mix_test.mjs`, `scripts/scenariomusic_test.mjs` |
| #1389 | Niets bij te bouwen: 19 loopbanen x 6 niveaus x 32 zinnen staan er als tekst (`loopbaanbarks_data.js`, meer dan de 30 van het besluit). De stem hangt aan de TTS-ronde #1388; de lijst staat in `scripts/tts_loopbaanbarks.json`. | Besluit triage: begin met 30 zinnen per set, tekst-only. | `scripts/loopbaanbarks_test.mjs` |
| #1043 | De 21 radioregels staan klaar als job (`tts_jobs_golf7-wens-8.json`) en wachten niet meer op een besluit: opnemen in de ronde van #1388. | Besluit triage. | `scripts/radio_ttsjobs_test.mjs` |
| #1388 | Eén blik op wat nog moet: `node scripts/tts_wachtrij.mjs` telt per lijst de regels die nog niet in het manifest staan, met tekens en kosten. Nu wachten 99 regels (ca. 0,08 dollar), vooral de DJ-lijst van #1650. | De rondes uit `scripts/tts_rondes/` zijn al opgenomen; de coördinator wil per ronde de rest zien zonder te rekenen. | `scripts/tts_wachtrij.mjs` |
| #1381 #1382 #1383 #1384 #1387 | Geen nieuwe gebiedsstappen: Waddenkust (`h9-*`), Hogeland en Veenkoloniën (`h5-*`, `h6-*`, `h7-*`, `h14-*`), stad (`h3-*`), het slot (H11 tot H16) staan op main; het Westerkwartier staat op `v072-verhaal`. Wat de acceptatie nog vraagt is beeld: te voet en op rijsnelheid, pop-in, doorvallen, z-fight. Niets daarvan is zonder Electron te beoordelen. | Geen dubbel werk met de verhaal-squad; de beeldrun is aan S03. | zie de stand-comments |

Besluiten die tijdens het 0.72.0-werk zijn genomen (de beslis-zelf-regel: alleen canon, constitution en veto gaan naar de eigenaar).

## S05 Samen spelen: gelijken, voorspelling en echte vensters

1. **De vaste groet valt binnen de opt-in van de snelle zinnen (#1690).** Besluit: Moi is een vaste zin zonder vrije tekst en volgt `samenZinnen`, dempen en blokkeren; er komt geen tweede opt-in. Zonder opt-in krijgt de speler één keer een uitleg. Afgewezen: de groet altijd tonen (een speler die geen zinnen wil, ziet ze dan toch) en een aparte instelling (twee schakelaars voor hetzelfde). Raakt constitution 10 niet: dat gaat over tekst- en voicechat.
2. **Toets Z voor Moi.** Z is vrij in het spel; T opent het wiel, 7 8 9 zijn pings. Op een controller blijft Moi op de pagina Groet van het wiel.
3. **Reizen naar een speler kost niets en laat de klok staan (#1690).** Dezelfde regel als reizen via de kaart voor een gast (nooit verlies, geen hostrecht); de plek wordt naast de speler gekozen met een eigen kant per plek.
4. **De gast voorspelt zijn eigen lopen, niet zijn voertuig (#1697).** De eerste stap is te voet, met dezelfde beweging als de host. Een voertuig voorspellen vraagt de kartpatroon-afstemming en een meting over een echte verbinding en blijft open.
5. **Het avondoverzicht blijft per speler en in het geheugen (#1690).** Stemmen telt als moment met vaste teksten; een kick-stemming staat er bewust niet in. Een hostwissel toont het overzicht niet, het wordt bij het echte einde getoond.
6. **Vluchten is rennen (5,2 m/s basis, #1627).** Sneller dan lopen en trager dan de sprint van de speler (6,8); of dat in beeld goed voelt (loopanimatie) is nog niet bekeken.

## S05b Samen spelen: gelijken, ronde 2 (branch v072-s05b-gelijken)

Genomen door de agent van ronde 2; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Het voertuig van een gast voorspellen we met een eigen vereenvoudigd model, niet met het echte `Vehicle` | #1697 | Het echte rijmodel hangt aan het spel (wereld, schade, drift, schakelen) en kan niet in een tekening van de gast draaien. Het vereenvoudigde model (gas, rem, handrem, sturen, draaicirkel) is in de test naast het echte `Vehicle` gelegd: rechtdoor gelijk, in bochten en bij 150 ms vertraging duidelijk beter dan de kale stand. Alleen wegvoertuigen; uitzetter `coopVoertuigVoorspelUit`. Niet aan het beeld gekoppeld tot een latency-run het goedkeurt. | Het echte `Vehicle` bij de gast draaien (kopieert de hele wereld) en een voertuig in de eerste ronde ook voorspellen. |
| Bijtrekken van een voertuig is een eigen zachte lus, niet `herstel` | #1697 | `herstel` neemt alles boven 3 m meteen over (voor lopen). Een voertuig ligt bij 25 m/s met 0,2 s vertraging al 5 m uit elkaar en zou dan elke frame springen; de eigen lus trekt zacht bij en neemt pas boven 8 m of een hoek van 1,1 rad over. | `SNAP_M` voor voertuigen verhogen (raakt het lopen). |
| Reizen naar een speler: de haak `coopReisPlek` zet `coopnet.js` voor wie het spel draait | #1690 | Elke speler reist voor zichzelf met dezelfde regels (te voet, niet neer, geldige plek, wachttijd 5 s); een gast gebruikt het bestaande reisverzoek. Niets is een hostrecht (ADR 0069). | Een nieuw bericht voor reizen naar een speler (protocolwijziging). |
| Het avondoverzicht krijgt een kaartmodel naast de regels | #1690 | `world.coopToonAvond(regels, kaart)`: het scherm kiest zelf; zonder kaartscherm blijven het meldingen. | De regels ontleden op het scherm. |
| De boerderij gaat als eigen veld `boer` mee in de momentopname | #1474, #1476 | Een veld in de bestaande momentopname (oude host: veld ontbreekt, dan blijft alles zoals voorheen; begrensd op 12 rigs en 24 werktuigen zodat de herstelmomentopname erbij past). Alleen voor de eigen boerderij van de nieuwe host; van een ander komt niets mee (bezit per speler, #429). | De machines van de oude host overnemen (hoort bij zijn boerderij). |
| Prijsgeld van een oogstwedstrijd is nieuw geld per plek | #1380 | 60, 35, 20 en 10 euro voor plek 1 tot 4, elke speler boekt zijn eigen deel één keer (zoals de kartrace); niemand legt in. Gelijkspel deelt de plek. | Inzet van eigen geld of verlies bij de laatste plek (constitution 6, geen verlies). |
| De teambonus van een erflevering gaat naar wie het erf recent bewerkte | #1380 | `boerDeelnemers` (laatste 300 s) plus altijd de eigenaar; wie meedeed aan het gezelschap maar niet werkte krijgt niets zolang een ander wel werkte, en verliest niets. | Gelijk delen over alle leden (beloont wie niets deed). |

## S08 Gebouwen en interieurs

| Issue | Besluit | Reden | Waar |
|---|---|---|---|
| #1409 | Geen begin-keuze van het appartement in 0.72.0: de opening blijft in de vaste Paddepoel-flat. Huren, kopen en verhuizen loopt via de Woningen-tab. | Canon, ankerprops en cameras van de opening staan vast; het woningbord (woningbord.js) levert de keuze later in het spel. | docs/TRIAGE-0.72.0.md, startwoning.js |
| #1504 | Niet gebouwd in deze ronde: BAG-lagen vragen een wereldbouw met netwerk (constitution 4). Blijft staan voor de coördinator. | Geen wereldbouw en geen netwerkstappen voor agents. | - |
| #1554 | Ingangsaudit gedraaid op de echte wereld (17.830 ingangen, 368 bevindingen = 2,1%): 76 marker-ver, 30 voorkant-geblokkeerd, 252 achterzijde, 10 overlap. Geen wijziging van de regels: de overgrote meerderheid is landelijke achterzijde of een zaak diep in een groot pand. Een basislijn, geen blokkade. | De regels in entrancecheck.js zijn bewust streng; de bevindingen zijn randgevallen, geen fout in de koppeling icoon-deur. | scripts/interior_entrance_audit.mjs --world=... |

## Designsysteem en menuschermen (branch v072-s13-menus, pakket S13)

Genomen door de agent van pakket S13; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Wie pauzeert: geen nieuw netwerkveld | #997 | Bij Samen spelen pauzeert het menu de wereld niet (onder de klok staat "De wereld loopt door"); een gast die wegvalt zet het spel stil via `coophold.js`, en dat scherm noemt hem al. Een veld "pauzeert" in het netwerkbericht is dus niet nodig; het zou ook een hostrecht naar een gedeelde keuze tillen zonder dat iets het gebruikt. | Een nieuw veld `pauzeert` in snapshot of EXTRA-bericht (protocolwijziging, testbankstap, geen gebruik). |
| HUD-proef blijft bij de eigenaar | #993 | De proef (binnenstad overdag en schemer, Hogeland, vol en Rustig drukwerk, 1280x800, 1920x1080 en 4K) is een keuring van de eigenaar. Deze ronde zijn alleen de pauzemenu- en schermbeelden bekeken; de HUD-beelden in 4K en op het Hogeland zijn niet gemaakt. Het issue blijft open en wacht op de eigenaar; de hexwaarden blijven voorlopig. | De hexwaarden nu vastzetten zonder keuring. |
| Eigen identiteit per context: proefset blijft de proefset | #1004 | Golf en farming staan met `ctxidentiteit_test`; de overige 20 tot 30 contexten volgen pas na keuring van de proefset door de eigenaar. | De rest alvast bouwen. |
| Opruimen van de oude set wacht op het glas van `.gm` | #1006 | `ds_versies_test` staat op nul verwijzingen naar v1, v2 of v3 buiten de allowlist. De oude componentenset staat nog in vier bestanden (de galerij, de rolvariabelen van glas en de kopnotitie) omdat `.gm` in `menu.css` en `pausemenu.css` het glas nog gebruikt (ratel: glas 111). Eerst die schermen omzetten, dan de definities weghalen. | De definities nu weghalen (breekt het menu). |
| Beeldscenes zijn onderdeel van het werk | #1001, #998, #1174 | Een scène die op een oude opzet leunt telt als een fout in de beeldservice, niet als een bevinding in het spel: nepsessie met `tick` en `removing`, hub pas na naam en akkoord, telefoonkaart pas na de rij. De scenes zijn bijgewerkt in `scripts/beeld/scenes.json`. | De scenes laten zoals ze waren (de foutkaart bedekte het beeld). |

## S03 Releasesnelheid (branch v072-s03-releasesnelheid)

Genomen door de agent van pakket S03 op eigenaarseis "releases veel sneller" (ADR 0072, 0073); de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Bewijs van een eerdere commit mag, per fase en per beeldeenheid | #1460 | World, perf en beeldeenheden komen uit een groene meting op een voorouder van HEAD als het verschil de fase niet raakt, de wereld (vingerafdruk) en voor perf en beeld de machine gelijk zijn; `--verify` rekent het na. Dat draait de regel "bewijs geldt voor één commit" van ADR 0071 niet om voor andere soorten bewijs: static blijft CI-bewijs op dezelfde SHA en de review blijft op de releasecommit. | Alleen op dezelfde SHA (0071: te traag na elke fix); statische import-analyse voor beeld (de bootgrafiek bereikt 2185 van 2232 modules, dus elke module raakt elke scène) |
| Een bestand dat de data niet kent raakt alles | #1460 | `scripts/release/fase-afhankelijkheid.json` geeft alleen vrij (docs, tests, audio, scenebestanden per groep); een nieuw gate-bestand of spelbestand maakt de gate trager, nooit losser. | Een witlijst van "raakt de fase" (een vergeten bestand zou stil groen geven) |
| Vaste basisset in het beeld | #1460 | `camerapunten` en `beeldregressie/eerste-set` draaien altijd als beeld nodig is, als vangnet voor wat de data niet ziet. | Geen basisset (sneller, maar blind voor fouten in de data) |
| Perf weigert op een niet-stille machine, zonder nooduitgang | #1460, #1613 | Weigering = SKIP (onvolledig) met PID's; drempel 15% CPU; `--perf-wacht` om te wachten. Perf-bewijs telt alleen na een stille meting en binnen 14 dagen op dezelfde machine. | Een uitzetter (maakt de weigering vrijblijvend); de norm versoepelen (verbergt echte achteruitgang) |
| Relatieve perf-norm met ijkrun alleen als voorstel | #1613 | ADR 0073 (voorgesteld): eerst vijf herhaalruns meten voor de marges; de absolute norm blijft gelden naast een relatieve lat. | Meteen invoeren zonder meting; de absolute norm vervangen |
| Reviewpakket start vroeg, review zelf blijft op de releasecommit | #1460 | De reviewers beginnen terwijl perf en beeld meten; ADR 0034 blijft ongewijzigd. | De review vervangen door per-merge-reviews (reeds afgewezen in 0071) |

## S10 Cutscenes, regie en opening (branch v072-s10-cutscenes)

| Issue | Besluit | Reden | Waar |
| --- | --- | --- | --- |
| #1658 | De ritmeregels CS-T12 (ondertitelblok, drie of meer regels bij 62 tekens per regel), CS-T13 (acht of meer beurten zonder stilte van 0,35 s) en CS-T14 (einde minder dan 0,8 s na het laatste woord) zijn nits in de regiebaseline, die alleen mag dalen. | Smaak blijft geen blokkade; de regels meten structuur. De baseline houdt de stand vast en laat nieuwe vondsten falen. | `scripts/lib/cutscene_ritme.mjs`, `scripts/cutscene_ritme_test.mjs`, `scripts/release/cutscene-regie-baseline.json` |
| #1658 | De voorvertoning (`cutpreview.js linesOf`) eindigt met dezelfde adempauze als het spel (`SCENE_END_BREATH` 0,8 s). Een test bewaakt dat de twee gelijk blijven. | De linter las 279 scènes als harde stop terwijl het spel de pauze al speelt; meten op een andere lengte geeft valse vondsten. | `game/js/cutpreview.js`, `scripts/cutscene_ritme_test.mjs` |
| #1658 | De stiltes en overlappen uit de dialoogvorm (`form.pause`, `form.ov`) zitten nog niet in de voorvertoning. | Ze verschuiven de regeltijden en zetten bij M30.intro de camera op het verkeerde moment (Klaas achter de camera); dat moet in beeld beoordeeld worden voor de shots worden aangepast. | docs/TRIAGE-0.72.0.md, vraagt beeld |
| #1146 | `h12y-omroep` krijgt `tail: -0.2` (alleen de voorvertoning). | Elke extra camerastand op de laatste regel gaf een achterhoofd of een as-sprong; zonder beeld kies ik geen nieuw kader. De echte lengte volgt de stemduur. | `game/js/cutscenes_u40_h4h11h12.js` |
| #1325 | Samen spelen per rol van de sleutelscènes staat in de lijst zelf, niet in een apart document. | Eén bron naast de scènes; de test bewaakt dat elke rol een regel heeft. | `scripts/regie/sleutelscenes_20.json` |

## S08b Gebouwen en interieurs, vervolg (branch v072-s08b-gebouwen)

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Liftportaal op heuphoogte, uit een puur datamodel | #1408, #1402 | De twee liften, het belpaneel en het trappenhuis staan in `game/js/flathal.js` (flatframe, geen THREE) en `home3d.js buildLiftHall` bouwt ze op heuphoogte, net als de blokken van de buren. Het trappenhuis krijgt een eindmuur en de blokken van de buren worden bij het trappenhuis gesplitst. Samen spelen: geen gedeelde toestand, elke speler bouwt zijn eigen flat. | Liftdeuren op plafondhoogte (de volgcamera hangt boven de gang bij aankomst en de speler verdwijnt achter de gevel) |
| Daglicht in de nepkamers niet blind verhogen | #1076 | Een winst van 2,2 op het daglicht liet de beeldrun ongewijzigd; de donkere ramen hebben een andere oorzaak. Teruggedraaid. | Het getal verder opschroeven zonder beeld van de oorzaak |
| Beeldscenes beginnen bij de deur van een pand | #1400 | `seatsNear` biedt de zitplekken van een pand alleen aan binnen 40 m van zijn deur (`interiorSeatProvider`); de scène zet de speler daarom eerst voor de deur en dan op de aanloopplek van het anker. | De aanbieder verruimen (40 m is bewust: een hal is hoogstens 26 m breed) |

## Designsysteem en menuschermen, vervolg (branch v072-s13b-menus, pakket S13b)

Genomen door de agent van pakket S13b; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Samen spelen: het wizardscherm is de enige ingang, de oude hub niet meer | #1001 | De beeldscenes zoeken de keuzekaarten Meedoen en Open je spel nu met `data-act="kies-gast"` en `"kies-host"` (de wizard van #1011); de oude `data-hub-keuze` bestaat in het pauzemenu niet meer. Vooraf zetten ze naam en akkoord in het geheugen, anders staat er eerst de kaart voor de eerste keer. De stap Kamercode (Meedoen, stap 2) heeft een eigen scene. | De scene laten zoeken naar de hub (die er niet meer is) |
| De sessielijst wordt niet in beeld gezet | #1001 | De lijst met openbare sessies praat met de openbare brokers (constitution 4). Een beeldscene hoort dat niet te doen, ook niet met een nep-akkoord; de lijst blijft alleen in de tests (`lobbyui_serverlijst_test`). | Een scene die de echte lijst opent |
| Telefoonscenes zijn handelingen (`direct: true`) | #998 | Een bericht of gesprek zonder `direct` of `story` is vrij spel en wacht in de rustige rij (G41, uren). De scenes zijn een handeling, dus `direct`; ze zetten de telefoonrij en de meldingenrij terug voor elke scene (MIN_GAP_S van 4 s) en zetten Nieuws in beeld aan voor de Kiekdoar-kaart (#995). | De wachttijd van de rij afwachten (minuten per scene) |
| HUD-proef (#993): beelden gemaakt, keuring blijft bij de eigenaar | #993 | Elf scenes `hud-proef-*`: binnenstad dag en schemer, Hogeland dag, schemer en Rustig drukwerk, binnenstad met Samen spelen (spelerslijst), op 1280x800, 1920x1080 en 4K. Het oordeel en het vastzetten van de hexwaarden blijven bij de eigenaar. Op het Hogeland staat de camera niet goed op de spelers. | De hexwaarden zelf vastzetten |
| Galerij in twee standen | #992 | `ds_galerij` fotografeert elke sectie normaal en met Rustig drukwerk (`html.rustig-drukwerk`) en gebruikt profiel en TEMP in de uitvoermap. Een losse hex in een CSS-bestand van de diff blokkeert de regelscan (geprobeerd: 3 blokkerend). | Alleen papier en glas |

## S09 Wereld levend, aankleding en stijl (branch v072-s09-wereld)

| Issue | Besluit | Reden | Waar |
| --- | --- | --- | --- |
| #1661 | `footKicks` loopt over elke speler van het register, met een eigen vorige plek per speler; een gast schopt alleen op de host (`coopRole !== 'client'`), `byPlayer` blijft voor het eigen lichaam. | Eén rekenplek voor de wereld, geen dubbele schop op de gast; wanted-niveau blijft aan de eigen speler. Samen spelen: wereld = wie het spel opende, de gast schopt mee, beloning is er niet. | `game/js/breakables.js`, `scripts/breakables_spelers_test.mjs` |

## Bugsquad A (v072-bugsa)

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Laden ruimt het leenvoertuig op | #1605 | `applySideJobSave` haalt het leenvoertuig van de vorige dienst (host en gasten) uit `world.vehicles`; `removeVehicle` laat een voertuig met een bestuurder staan. Een eigen truck (`ownVehicle`) blijft. | Het voertuig laten staan als gewoon verkeer |

## Bugsquad B: UI, geluid, wereld en cutscenes (branch v072-bugsb)

Genomen door de agent van bugsquad B; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Een neergeslagen bewoner krijgt dezelfde `deadUntil` als elke dode voetganger | #1702 | `legNeer` (inbraak.js) zette `deadUntil` op nu + 60, maar scene3d.js rekent de val uit `deadUntil - DEAD_DURATION` (20). Het gaf een negatieve val: de figuur zakte onder de grond of kreeg een absurde draaiing. Nu `DEAD_DURATION`. Test: scripts/inbraak_legneer_test.mjs. | Een eigen valtijd per soort dood: twee bronnen voor dezelfde klok. |
| Rest van de open bugs in dit gebied: niets gebouwd zonder beeld | #1507, #1509, #1529, #1552, #1554, #1557, #1558, #1660, #1661, #1700, #1703, #1705 | De code staat al in de integratie; wat overblijft is een beeldcontrole of een keuze van de eigenaar (zie de stand-comments). | Blind aan de koppeling of de botsklassentabel zitten. |

## Epic Levende stad (milestone 21, branch v072-e21-stad)

Genomen door de agent van epic 21; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Niets nieuw gebouwd: code gecontroleerd tegen de criteria | #1313, #1315, #1316 | Haltes met in- en uitstappers (bushalte, boarding, haltepos, perrons), verkeersreacties (trafficreact, hornreact, politie bij overtreding) en 15 algemene plus 14 gebiedsscènes met geluid staan al in de integratie. Tests groen: trafficreact 94, hornreact 44, streetevents 517, boarding, boarding3d, busstopai, haltepos, perrons 55, politie_verkeer 26. Samen spelen: haltes, verkeer en scènes zijn van de wereld, een gast ziet bussen en scènes via het snapshot, beloning en voortgang van ov-diensten zijn per speler. | Het boze gebaar van AI-bestuurders voor een gast: vraagt een nieuw snapshotveld en bestuurdersfiguren bij gasten, niet te verifiëren zonder twee vensters. |

## Pakket bezit (branch v072-pc-bezit)

Genomen door de agent van dit pakket; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd. Niets in beeld bekeken, geen Electron gedraaid.

| Besluit | Issue | Wat | Samen spelen | Afgewezen |
|---|---|---|---|---|
| Klanten en personeel horen bij het Bedrijven-scherm, als schatting van de dag | #1102 | `bezitbedrijven.klantenCijfers` laat `business.stepDay` een gemiddelde dag rekenen (zonder event) en toont klanten in beeld (hoogstens 6), de klantenpot van de plaats, de verzadiging door eigen winkels van hetzelfde soort, personeel ten opzichte van wat nodig is en het loon; boven de lijst een totaal. `bezitlive.myBusinesses` geeft daarvoor `houses` en `sameType` mee. Tevredenheid blijft weg: het spel houdt hem niet bij. | Bezit is per speler (#429): je ziet alleen je eigen panden; een medespeler ziet alleen de naam op je pand (pd:-claim). Niets host-only (ADR 0069). Wegvallen: de dag wordt bij laden bijgewerkt (`advanceDays`), dus er gaat niets verloren. Test: `bezitkoop_test`. | Een eigen klantenteller bijhouden (verzonnen getallen) |
| Dieren bewegen met een pure cyclus, alleen dichtbij | #1101 | `herdview.herdMotion` (staan, rondkijken, kop zakt, kauwen; kippen pikken) vast per dier en tijd; `movingAnimals` kiest de dichtstbijzijnde 24 binnen 70 m; `herdview3d` zet het op de botten head, body en tail op 15 Hz en laat bij Minder beweging alles stilstaan. Het blok Vee in het Overzicht (`herdview.kuddeBeheer`, `bezitui.kuddeHtml`) toont elke kudde met dieren in beeld, vulling van de weide, waarde, dierenarts bij ziekte, Route en Verkopen. | Vee is eigenaarstoestand per speler; een gast ziet zijn eigen vee. Beweging is lokaal decor (geen netwerk). Wegvallen: niets te synchroniseren. Tests: `herdview_test`, `bezitui_test`. | Poten laten lopen (vraagt een looprichting en botbewegingen per dier, niet zonder beeld te beoordelen); het raam van 1 s van de kudde-tik verkleinen |
| Werkgeluid onderweg met bestaande clips, randpijl naar het dichtstbijzijnde oogstklaar veld | #1005 | `boerderijwereld.WERK_GELUID` koppelt ploegen, cultiveren, zaaien, oogsten en bemesten aan clips die al in sfxmap staan, hoogstens elke 1,2 s per veld; spuiten blijft stil. `perceelmap.oogstRandMarkers` en `oogstklaarSpots` (1 s cache) voeden de kompasboog van de minikaart (`hud_panel`) met een plantje-icoon. | Het werkgeluid klinkt alleen voor wie zelf aan het stuur zit (slot 0); de pijl wijst alleen naar eigen velden. Tests: `boerderijwereld_test`, `farmstatus_test`. | Nieuwe audiobestanden (ADR 0039 vraagt toestemming); een pijl per veld (de rand zou volstaan met pijlen) |
| Voetbalmeting zonder beeld als CPU-hulp | #1115 | `scripts/perf/voetbal_cpu_meet.mjs` meet in node de herschrijving van het publiek (140 figuren), de trainende ploegen en een wedstrijdstap met 22 spelers, tegen het budget uit docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 13; `voetbal_cpu_test` bewaakt een ruime grens. Dit is CPU-tijd, geen fps. | Publiek en trainers zijn lokaal decor (geen netwerk), zoals in het issue. | De fps-fase van `fpslaad` vervangen: de fps met beeld blijft een exclusieve meting |

## Verhaal en cast, pakket D (branch v072-pd-verhaal)

Genomen door de agent van pakket D; de eigenaar kan elk besluit terugdraaien. Canon: alleen verzonnen figuren, geen echte personen of merken; de verhaalkern (Tam & Tes, Jelle-redemption) blijft ongemoeid.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Elk NPC-figuur draagt een eigen romp (`look.top`); wat het blad niet noemt vult een met de hand gekozen terugvaltabel (`FALLBACK_OUTFITS`) aan | #1366 | 21 figuren stonden zonder outfit. Regels voor jasje, keepersjack, badge en werkplaats kwamen erbij; de rest (stem-alleen-figuren, het ontbrekende dossier) staat in een tabel met de reden per regel. `cast_figuren_audit_test` bouwt alle 99 figuren op LOD 0, 1 en 2 (5 en 20 m zijn LOD 0, 60 m is LOD 1 of 2). | Het blad aanpassen voor figuren die alleen een stem zijn |
| Euroborg-terreinknecht Siebe Lubbers en schipper Wobbe Reitsma als twee H3-stappen na het plantsoen | #1383 | Elk één nieuw bijfiguur met een echte plek (Euroborg, Oosterhaven), zonder beloning, met migratieanker; dezelfde stempel van de Commissie als rode draad. Samen spelen: per speler, lokale scène (#429). | Een eigen bijbaan of minigame (past niet bij een gewone dag) |
| Twee nieuwe regiescènes komen met acht nits op de regiebaseline | #1383 | De dekkingsregels C22 (reactiebeeld) en C16 (reactie tijdens spreken) sluiten elkaar uit in een scène zonder stilte; de hele familie H1-H3 staat om die reden in de baseline. De totaalshots (C21) zijn wel opgelost met een kraanbeeld. | De scènes los van het patroon regisseren zonder beeld te kunnen controleren |
| De hoeve en het museum krijgen een plan in dezelfde vorm als de flat, in een eigen module (`homeplans.js`), zonder homebase aan te passen | #1372 | `homebase.js` laat de actieve woning na A1 al wisselen; de hoeve als extra thuis zou dat veranderen. Het plan is daarom een register naast de varianten, met `interiorOpen` als enige regel voor wanneer een binnenkant open is. | De hoeve als vaste thuisstap in `BASE` (de flat zou niet meer bezoekbaar blijven) |


## Loopbanen, pakket v077 (branch v077-s-loopbaan)

Genomen door de agent van de loopbaanronde; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Uien op de grootste percelen met huurmachines blijven tot €3.600 per actief uur toegestaan | #1476 | De uitschieter is €3.517 (hoge akker, huurmachines), 11% boven de bijbaanlijst van €3.150. Het kost de speler pacht per taak, het kan alleen op de duurste percelen en de rangeisen sluiten de grootste pas bij een hoge rang. De grens in `akker_balans_test` blijft dus staan. | De uienprijs omlaag (raakt ook de kleine akkers die onder de norm zitten) en het perceel kleiner maken (breekt de bestaande kaart). |
| Handel tussen boeren gaat uit de opslag van de erven in partijen van 10 kg tegen de handelswaarde van de vrachtketens | #1380 | Eén prijsbron (`freightchain.valueOf`), geen vrij prijsveld dat misbruikt kan worden voor geld doorsluizen; een koper met te weinig opslagruimte zegt automatisch nee zodat niemand betaalt voor kilo's die nergens heen kunnen. | Een vrij ingevulde prijs (te veel UI en een route voor geldoverdracht) en kilo's die verdwijnen als de opslag vol is. |
| Een oogstwedstrijd kan door elke speler worden gestart en duurt vijf speelminuten; de prijzen (60, 35, 20, 10) zijn nieuw geld | #1380 | Geen hostrecht (ADR 0069); iedere speler rekent de uitslag zelf uit dezelfde standen en boekt zijn eigen prijs één keer. | Een uitslag door de host (een hostrecht en een enkel punt van uitval). |
| Begin-keuze van het appartement (#1409): de keuzekaart en de vier woningen staan; de keuze verandert alleen sfeer, verdieping en huur, niet het verhaal; het kleurpalet in het flat-interieur volgt zodra het interieur in beeld gekeurd kan worden | #1409 | `startwoning.js`, `startwoningui.js` en `woonpalet.js` staan, het woningbord (Woningen-tab, kaartlaag) doet de rest van "alles te koop of te huur". Het label eigenaar kan weg. | Een keuze met gevolgen voor het verhaal (de openingsscenes en ankers blijven gelijk). |
| Een lading op het water vaar je zelf; ze gaat pas na de overtocht naar de ontvanger | #1376, #1379 | `freightchain` kreeg `vaart` en `gevaren` (alleen voor kind water, opt-in vanuit de loopbaankaart Binnenvaart), zodat een bijbaan echt iets doet met de keten; een vrachtwagenlading en alle oude saves lopen ongewijzigd door. | De lading meteen doorsturen en het varen alleen als sfeer (dan is de vervoerder een wisselkantoor). |
| De competitieronde duurt vijftien speelminuten en telt alleen echt gespeelde wedstrijden van je eigen club | #1380 | Hergebruikt het bericht van de oogstwedstrijd (`wedstrijdnet.js`); geen tweede protocol. | Een ronde van een vast aantal wedstrijden (spelers spelen niet even snel). |
| Een bod van een andere club is een gesprek met twee keuzes; blijven is een vlag `trouw`, geen bonus | #1374 | Geen verkeerde keuze en geen economie die verschuift. | Een trouwbonus op de clubkas (raakt de balans van de geldcurve). |
| De hoeve en het museum zijn kiesbaar als thuis, de flat blijft het thuis tot je kiest | #1372, #1373 | Een schenking of verhaalstap overschrijft nooit je thuis; `thuiskeuze.js` is de zuivere laag, het scherm volgt na beeldcontrole. | De hoeve automatisch thuis na de schenking. |
| De vaste lijn leest de bussen van het verkeer maar stuurt ze niet | #1375 | `lijnbussen.js` zet het rooster naast de echte bussen op de lijn zonder de verkeerslus te raken; de aansluiting in het spel vraagt een meting. | Een eigen bus per rooster spawnen (extra verkeer, onmeetbaar zonder beeld). |


## Lucht, water en zeilen, pakket v077 (branch v077-r-lucht)

Genomen door de agent van de lucht-en-water-ronde; de eigenaar kan elk besluit terugdraaien. Alles hieronder is gebouwd zonder Electron: niets is in beeld gezien of gehoord.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Het zweefvliegtuig is een nieuw voertuigmodel (`glider`) op de bestaande vliegtuigcode: `stepPlane` blijft, een extra `vzExtra` in de invoer draagt de zinksnelheid en de thermiek | #1693 | `glider.js` heeft een eigen toestelspec zonder motor, een lier die tot 260 m trekt (W) en een zinkpolair rond het glijgetal 30; de Kist verandert niet (test). Het toestel Wolkje staat op Neerwold, gratis, met de bestaande `thermiek.js` als rekenkern. | Een los vliegmodel naast `arcadeplane.js` (twee sets regels om te onderhouden); thermiek op de Kist (verandert de vliegbalans zonder beeld). |
| De lier is de manier om op te stijgen; er is geen gas | #1693 | W zet de lier aan op de grond, op 260 m ontkoppelt hij vanzelf (of met S na 4 s). De toets blijft die van het gas, dus geen nieuwe toets. | Een motorzweefvliegtuig (maakt de thermiek overbodig). |
| De thermiek is zichtbaar als een cumuluswolkje boven elke bel en hoorbaar-leesbaar als variometer en wijzer | #1693, #1635 | `thermiek3d.js` tekent de wolken op de top van de bel; de melding toont stijgen of dalen in m/s en de richting naar de dichtstbijzijnde bel. | Een symbool op de kaart (de speler moet in de lucht kijken). |
| Naamvlaggetjes zijn de vlaggen van de verzonnen clubs bij de ingang van een veld, elk met een naam | #1693 | `airfield.js` VELD_NAMEN (Vliegclub De Windwijzer, Zweefclub De Thermiek, De Kievit, ...): geen echte clubs of merken. Eelde heet zoals het is. | Namen van echte clubs (constitutie 2). |
| Een vliegveld heeft lampen, een middellijn, een PAPI en een windzak, voor elk veld uit `w.planeVelden` | #1635 | Alles volgt uit de baan (`makeStrip`) en de wind; de PAPI toont wat de eigen camera ziet met `papi.js`; de lampen branden bij schemering. De echte baan van Eelde ligt niet in de tegels: het veld staat op de vaste strook van `planeclear.js` (open vraag blijft). | Eerst de echte baan in de tegels zetten (wereldwerk, buiten deze ronde). |
| De aanvlucht langs het PAPI-pad komt als regel op de landingskaart | #1635 | `aanvluchtStap` telt hoe lang twee lampen wit zijn; vanaf 6 s aan het pad komt "Aanvlucht 82% op het PAPI-pad" op de kaart. Geen nieuw cijfer in `landinggrade.js`, dus geen oude records die verschuiven. | Het PAPI-cijfer in het landingscijfer (verandert bestaande records). |
| Elke derde vlucht van de vluchtdienst vanaf Eelde is een examenvlucht | #1635, #1693 | Een tocht Eelde, het dichtstbijzijnde veld, het volgende veld, Eelde, met poorten en een zachte landing op elk veld. Geslaagd geeft eenmalig EUR 250 en 40 punten in het vak Lucht en de lijst `vliegexamen`. Teller `vluchtdienst_start` per speler. | Een aparte activiteit (zes tabellen: startkaart, thema, sfeer, unlock, kaartsymbool, coopstatus; blind te riskant). |
| Duikplekken komen uit de waterkaart van de tegels, niet uit een lijst met de hand | #1578 | `scripts/world/duikplekken.mjs` meet per watervlak het punt met de meeste ruimte tot de oever bij minstens 2,0 m diepte en 9 m vrij: 64 plekken (44 meer, 20 kanaal), minstens 700 m uit elkaar, genoemde meren eerst. Duiken zelf kan al overal waar het water diep genoeg is (`dive.js`). | Alleen de drie wrakplekken uitbreiden met de hand. |
| Op elke duikplek liggen drie bodemvondsten en soms een wrak dat je opduikt | #1578, #1637 | Vast per plek-id (`divespots.js`): elke speler vindt hetzelfde; je pakt een vondst op door er onder water overheen te zwemmen (geen toets); het album is `duikvondsten` in de eigen prestatieset. Een wrak is "opgeduikt" als je het onder water vindt: de naam en de vondst erin. | Een berging met een kraan of takel (geen spelregel voor bekend). |
| Vissen onder water zijn de bestaande vismodellen van het visboek | #1637 | Zes soorten (voorn, baars, brasem, karper, snoek, paling) zwemmen in een cirkel rond de duiker; als de modellen niet bouwen blijven de kegels. | Nieuwe vismodellen. |
| De zeilboot krijgt een eigen tuig: mast, grootzeil, fok en wimpel | #1636 | Het bleek echt: de zeilboot was een bijboot met een buitenboordmotor, zonder mast. `zeilwimpel3d.js` bouwt het tuig aan het voertuigmodel; de giek volgt de schoot en de wind, de wimpel de echte wind, het zeil klappert met `sailLuff`. | Het tuig in `models3d_vehicles.js` (een enorm bestand; dit past de bestaande rolfunctie). |
| Een regatta heeft een startlijn met vrije aanloop, een straf van 5 s voor te vroeg en vlagen | #1636 | `zeilwedstrijd.js`: 12 s aanloop waarin iedereen vaart; te vroeg over de lijn kost 5 s (eenmalig per overtreding, terug achter de lijn mag); de vlagen zijn een vaste functie van plek en tijd en tekenen zich als donkere banen. De eigen schoot telt, behalve in Ontspannen: een gast heeft geen schootstoetsen en krijgt de beste trim. | Een stilstaande start (de wedstrijdlaag hield alle boten vast); willekeurige vlagen (verschillen per speler). |
## Sport, racen en bewegen, pakket v077 (branch v077-r-sport)

Genomen door de agent van de sportronde; de eigenaar kan elk besluit terugdraaien. Alles is zonder beeld gebouwd (alleen pure tests): nog niet bekeken of gehoord.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Vier driving ranges liggen naast de vier grootste golfbanen uit `golfVenues`; elke ronde loopt de vlaggen (45, 70, 95, 120 m) langs in een volgorde die de plek bepaalt | #1673 | Geen met de hand bijgehouden plek die niet bestaat; de punten komen uit `dichtbijRonde` (golfslag.js). | Vaste coördinaten van echte ranges (niet te controleren zonder wereld). |
| Drie midgetgolfplekken (plantsoen, meer, sportpark) met elk zes banen in een vaste tijdstapsimulatie, zes slagen is het maximum, medaille op het verschil met par | #1673 | Een molen schuift met een vaste periode (geen kans), dus elke slag heeft één uitkomst. | Een willekeurige molen en onbeperkt slaan. |
| De polsstok is een vaste boog die op het eerste geblokkeerde punt stopt en alleen op vaste grond landt (opstapgrens 0,6 m); bij een mislukte sprong zet hij de speler terug op de afzet | #1667 | Nooit door een muur of brug; geen natuurkundige botsing die kan glitchen. | Een vrij vliegende speler met echte physics. |
| Zweven (`zweefstand.js`) is een korte glijvlucht vanaf minstens 4 m boven de grond: vaste daalsnelheid, geen valschade, maximaal 25 s, stopt bij een wand of dak. Het is een lokale toestand van de eigen speler; anderen zien de val-pose | #1667 | Dit schuift het eerdere besluit "zweven na 0.72" naar een kleine, veilige mechaniek zonder nieuwe spelertoestand in de save of het netwerk; de aansluiting op een toets en de animatie volgen na beeldcontrole. | Een nieuwe netwerktoestand (duur om terug te draaien). |
| Herstart in een race is Delete vasthouden (0,8 s) en alleen in de solo-ringrace; niet voor een gast of in een wedstrijd | #1629 | R is al de lak- en garagetoets. Vasthouden voorkomt een per ongeluk herstart. | R of een enkele druk. |
| Driftzones buiten de stad komen uit de rotondes van de gebouwde wereld (straal 22 tot 90 m, buiten 2,5 km, 700 m uit elkaar) | #1629 | `driftrotondes.js`; de zones zelf worden pas gekozen als de wereld ze levert, geen verzonnen coördinaten. | Rotondes met de hand intikken. |
| Padel krijgt een clubavond: drie paren, 2 punten voor winst, prijs 240, 140, 60 en 0 euro, de eerste ronde in de kantine is gratis | #1665 | De prijzen blijven onder de wedstrijdprijzen van de races. | Een prijs per game (te veel boekingen). |
| De rollenbank en de kaart van de werkplaats krijgen op lage schermen twee kolommen en scrollen | #1686 | Het paneel overlapt anders de camerakeuze op 1280x720. | Het paneel verkleinen (de tekst wordt onleesbaar). |

| Polsstok op X (te kiezen of uit in Instellingen) en zweven door Spatie vast te houden in de lucht; geen controllerknop voor de polsstok | #1667 | Elke knop van de voetgangerskaart heeft al een taak; zweven gebruikt de springknop die op de controller al bestaat. De polsstok hergebruikt de bestaande sprongtoestand (vault) en dus de pose en het geluid van het klimmen. | Een nieuwe spelertoestand of netwerkbericht; Shift+Spatie als polsstok. |
| De oefenranges en midgetgolf zijn onderdeel van de activiteit Pitch & putt (zelfde id, bord, kaartpictogram en startkaartthema), niet een nieuwe activiteit | #1673 | Een nieuw activiteit-id raakt de sfeertabel, de startkaarten, Te doen en de legenda; hergebruik houdt de audits groen en geeft de speler één golfplek-soort op de kaart. De prompt en E-toets van de nieuwe plekken lopen via `golfplekkenlive.js`. | Een eigen activiteit `golfplekken` (vier tabellen erbij zonder beeldcontrole). |
| De padelclubavond loopt via de bestaande solo-wedstrijd: het eerste potje op een baan begint een avond, de standkaart verschijnt na elk potje, een opgegeven potje blijft staan | #1665 | Geen extra menu; de tegenstander van het volgende potje staat in de prompt van de baan. | Een apart avondmenu voor het starten. |
| Driftzones buiten de stad worden ontdekt zodra een auto binnen 220 m van een ruime rotonde rijdt; het id komt uit de plek (records blijven kloppen) | #1629 | Geen vooraf bepaalde lijst die niet bij de gebouwde wereld hoeft te passen. | Een vaste lijst van coördinaten. |
## Toegankelijkheid, geluid en kast, pakket v077-r (branch v077-r-toegang)

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| De tikstand krijgt twee standen erbij: Lopen en Alles | #1655 | Lopen houdt een looprichting vast; een tik op dezelfde toets zet hem uit, een tik op de tegenovergestelde richting stopt alleen (geen omkeer, zo schiet je niet achteruit). Alles is lopen, rennen, richten en sluipen. Een voertuig, menu of pauze wist de stand. Springen blijft houden: een vastgehouden sprong springt voortdurend. | Een aparte tikstand per toets (te veel keuzes); Spatie vasthouden (voortdurend springen). |
| Geen timer bij gesprekken: de scène wacht op Enter of een tik, alleen buiten Samen spelen | #1655 | `gesprekspoort.js` houdt de scèneklok aan het eind van een regel zonder stem vast; een regel met stem loopt met zijn stem mee, een flits (onder 0,8 s) wacht niet. In Samen spelen is de scène van iedereen: niemand houdt de scène van de anderen vast. Spatie is overslaan (houden), dus een korte tik op Spatie telt ook als doorgaan. | Alleen Enter (de speler die op Spatie tikt verwacht dat); de wachtpoort ook in Samen spelen (een speler zou de groep vasthouden). |
| Muishandelingen als bron `knop0..4` of `toets:<toets>`; Alleen toetsenbord kiest vrije toetsen | #1656 | `muisbinds.js`: schieten, achterom kijken en richten; een toets met een toetsactie kan geen muishandeling worden en omgekeerd valt een binding weg als de toets later een actie krijgt. De voorinstelling kiest de eerste vrije toetsen van B ; / ' \ = (in de browser is B van de dienstactie). | Muisknoppen als gewone toetsacties in KEY_ACTIONS (de muis heeft geen toets); vaste toetsen voor Alleen toetsenbord (botsen met de herbindlijst van de speler). |
| Camera laten deinen is een eigen schakelaar naast Minder beweging; de vaste stip is een eigen aan/uit | #1656 | `cameraDeinen` zet alleen cameraSway uit (helling, zwaai met snelheid), niet het schudden; `middenstip` is een 6-pixelstip in het midden, weg in menu's en scènes. | Het deinen aan Schermschudden koppelen (twee verschillende klachten). |
| Ultrabreed schuift de HUD vanzelf: 2:1 tot 96 HUD px | #1617 | `ultrabreedExtra`: een kwart tiende van de hoogte per tiende beeldverhouding boven 2:1, tot 96. Aan standaard, uit te zetten; de eigen keuze Afstand tot de schermrand komt erbovenop. | Alleen horizontaal schuiven (de CSS kent één --hud-edge voor alle zijden; een tweede variabele raakt 48 plekken). |
| Foutvertaaltabel in één module met eerste-treffer-wint | #1617 | `foutvertaling.js`: oorzaak en vervolgstap voor WebGL, opslag vol of geblokkeerd, geheugen, wereldbestand, netwerk, Samen spelen, geluid, bewaarstand en controller; een onbekende fout houdt de oude tekst. Het technische bericht blijft onder Details en in het foutrapport. | Elke aanroeper een eigen tekst (liep uiteen). |
| Wijkgeluid tilt de bestaande lagen op in plaats van eigen opnamen | #1651 | `wijkklank.js` (uit v077-q-spel, die tak is niet gemerged) geeft per wijk en uur de niveaus; ambience.js neemt per laag het maximum met het bestaande bed (terras, menigte, vogels, kabbelen, industrie). Buiten de stad en in een pand verandert niets. | Nieuwe opnamen per wijk (muziekbudget en luisteren). |
| De parkeergarage is een kamer met galm en tegelvloer | #1651 | `world.insideParkeergarage` (parkeergarage.js) geeft ambience.js de kamertoon 'garage' en de stappen de tegelvloer, ook met een auto om je heen. | Een eigen sfx-set voor de garage (geen opnamen beschikbaar). |
| Ongebruikte opnamegroepen: alle behalve `fence_hammer` hangen aan een moment | #1651 | Menu (press, hover, tick_soft, page_turn, popup_open, bag_open, notify_pop), lift (ding, doors), lijnbus (tram_doors, tot er een tram is), vloeren (tile, parquet, carpet), scène (cutscene_hit bij een titelkaart, cutscene_riser bij het wachten). `fence_hammer` blijft open: er is nog geen moment waarop de speler een paal plaatst. `sfx_koppelingen_test` bewaakt dat een nieuwe groep een moment krijgt. | De hamer aan het zichtbare perceelsdecor hangen (geen speleractie). |
| Vermomming als keuze: de kast zegt per outfit wat de politie merkt | #1639 | `kledingkeuze.js` naast `disguise.js`; werkkleding (`werkkleding.js`, automatisch aan bij een dienst) en reacties (`outfitreact.js`) bestonden al, een tweede loonbonus voor werkkleding is afgewezen (het pak gaat vanzelf aan). | Een loonbonus voor werkkleding (dubbel met het automatische pak); een eigen vermommingsknop (de kast is de keuze). |
| De afleverroute zit in de HUD-strook, niet als lijn | #1005 | Met een lading noemt de strook de afnemer en de afstand; de route zelf is het bestaande kaartdoel (klik op de afnemerpin). | Een tweede routelijn naast het kaartdoel. |
| UI-kritiekharnas zonder browser: pure fragmenten met een kleine HTML-lezer | #1260, #1236, #1213 | `scripts/ui_critic/purefixtures.mjs` en `ui_critic_pure_test.mjs`: acht schermen als fixture, gekeurd op structuur, code in de tekst en eigen CSS. De opmaak in beeld blijft het werk van de browser-run. | jsdom of happy-dom als afhankelijkheid (niet in de repo). |
## Voertuigen, bezit en straatleven, pakket v077-r (branch v077-r-voertuig)

Genomen door de agent van deze ronde; de eigenaar kan elk besluit terugdraaien. Geen beeld gezien, geen Electron: alleen pure tests.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Taximijlpalen betalen eenmalig nieuw geld uit (30, 60, 100, 200, 400, 750 euro bij 10, 25, 50, 100, 250, 500 ritten) en een oude save krijgt de al behaalde mijlpalen niet terugbetaald | #1622 | Eén getal `mijl` in de voortgang van de baan; de bedragen zijn anderhalf tot twee gewone ritten per mijlpaal, dus de geldnorm (#1648) verschuift niet. Zonder migratie-regel kon je geld kopiëren door te laden. | Een groter bedrag of een terugbetaling van de oude stand (geldkraan) |
| Binnendoor-bonus van 4 euro bij minstens 400 m en 60 procent buiten de hoofdweg; de voertuigkeuze blijft eigen taxi of leentaxi | #1622 | De weg onder de taxi wordt elke halve seconde bemonsterd (`road.cat`). Een derde voertuigklas met eigen tarief zou de balans raken zonder dat het beeld te keuren is. | Een voertuigklas met tariefverschil |
| De meeuwenzwerm is beeld alleen: tot zeven vogels, drie InstancedMeshes, binnen 90 m, trager en hoogstens twee bij beperkte beweging | #1633 | Dezelfde voorwaarde als de meeuwenroep (ploegen of cultiveren, na een stuk werk). De roep bleef zoals hij was. | Een eigen geluid per vogel (ADR 0039 vraagt toestemming voor nieuwe audio) |
| Kaartverkoop solo: toets 3 bij open deuren, 1,20 euro per kaartje, 1,5 s extra deuropen per kaartje tot 20 s; wat je niet verkoopt rijdt gratis mee | #1631 | Een keuze tussen dienstregeling en kaartgeld, geen straf. De conducteur van Samen spelen houdt zijn eigen teller (treincontrole.js). | Een boete voor zwartrijders (leed) |
| Zomerstoringen: hitte (65 km/u over 260 m) en een tak op het spoor; geen gladde rails of sneeuw | #1631 | Op 0,2 en 0,8 van een etappe langer dan 700 m, zodat ze niet over het sein (0,45) en de overweg (0,62) vallen. De tak is een tak: de baanwachter ruimt hem. | Een storing met gewonden of een botsing |
| De dienstplanner is een tip in het halte-menu: drukte, verwachte opbrengst en één aanbevolen dienst, zonder extra loon | #1631 | De drukte komt uit `drukteFactor` (busservice.js). Het loon blijft dat van de rit. | Een bonus voor de aanbevolen dienst (geldkraan) |
| De aanhanger is een kale kar zonder botsvorm op X voor trekker en quad buiten het boerenwerk; met aanhanger 82 procent van de topsnelheid | #1628 | Hergebruikt de kinematica van de pinautomaat-aanhanger (towkinematics.js). X was al "werktuig ontkoppelen" op de boerderijtrekker: de twee sluiten elkaar uit (`v.farm`). Een gast ziet de kar nog niet (de snapshot kent hem niet). | Een aanhanger met eigen botsvorm en schade; een nieuwe toets |
| Host en gast op 7 km: pure test op de echte breekregels en de berichtverzamelaar | #1661 | Eén test dekt breekmelding, valrichting, voetgangers, bomen en herstel per speler (`multiplayer_verreplekken_test`). | Een test met echte netwerkvensters (Electron, niet in deze ronde) |
| De boete aan het raam: stoppen betaalt, doorrijden is weigeren (één ster), wachten 12 s laat hem per post komen; alleen voor rood en te hard met een agent binnen 15 m en hooguit één ster | #1624 | Gebruikt `boeteTerPlekke`. Een gast houdt de directe boete van `coopVerkeersboete` (open). Weigeren is geen getoond geweld. | Een toets om te betalen (de bestuurder heeft zijn handen aan het stuur) |
| Door rood rijden zonder agent geeft toeters en een zin, geen geld en geen ster | #1624 | Het kruisende verkeer (binnen 28 m, opzij van je) toetert; het is een grap. | Een aanrijding met kruisend verkeer (schade en leed) |
| De zoekcirkel van de heli overdag is een ring op de grond: 24 m als hij zoekt, 11 m en scherp als hij je ziet; 's nachts doet de bundel dat | #1624 | Kleur is niet de enige betekenis (maat en dekking verschillen). | Een kegel van de heli zelf in de lucht |
| Kleding per plek: de winkel begint met de stijl van de wijk (toon van de wijk naar afdeling); twee stukken in die stijl geven een compliment | #1671 | Zonder wijk blijft het aanbod en de prijs precies zoals voorheen. Geen straf voor anders gekleed. | Een uitgesloten winkelaanbod per wijk |
| Elk gerecht heeft een eigen smaakzin en bonusduur; de verkoper in supermarkt en snackbar raadt per tijdstip iets aan | #1671 | De bonus van hunger.js is gemaximeerd op 1,5 speluur; de duur verschilt per gerecht (0 tot 1,5). Geen korting. | Een nieuwe stat per gerecht (balans onmeetbaar zonder spelen) |
| Spontane tellers: een zin bij 10, 25, 50, 100 en elke honderd van acht statistieken, zonder beloning | #1671 | Hangt aan de bestaande statistieklistener. | Een nieuwe prestatie per teller (loopbaan- en geldbalans) |
