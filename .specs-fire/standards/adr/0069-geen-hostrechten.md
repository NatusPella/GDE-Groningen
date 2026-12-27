# 0069 - Geen hostrechten: kicken is een stemming van de anderen

- **Status:** besloten
- **Datum:** 2026-12-13 (aangescherpt dezelfde dag: kicken is een stemming)
- **Spec:** `.specs-fire/standards/multiplayer.md` (Rollen), `.specs-fire/standards/ui-taal.md` (wachtkamer), AGENTS.md ("Multiplayer bij ontwerp", constitution 10), `docs/MULTIPLAYER-VISIE.md`; bouwt voort op [0007](0007-opener-is-geen-baas.md)

## Context

ADR 0007 zei al dat wie het spel opent geen baas is, maar liet drie gaten: "het enige extra recht is kicken en de wachtkamer beheren",
"een filmpje voor iedereen overslaan blijft bij de opener" en "de opener draait de wereld". In de praktijk lekte dat door: nieuwe
functies kregen een "alleen de host" (live bussen, ADR 0063; het overslaan van een scène; het starten in de wachtkamer) en elke
keer moest iemand opnieuw uitleggen waarom dat wel of niet mocht. De eigenaar besliste op 13-12: in Samen spelen mag niets alleen de host
kunnen. Eerst bleef kicken als enige hostrecht staan; later die dag haalde de eigenaar ook dat weg. Op een dedicated server (#450) is er
geen host-speler om te kicken, en een recht dat daar niet bestaat is geen goed recht: wie zich misdraagt moet door de spelers zelf
verwijderd kunnen worden, ongeacht wie of wat de sessie draait.

## Besluit

- **Er is geen enkel hostrecht.** Elke speler is gelijkwaardig. De host is alleen wie de sessie host, en dat kan wisselen (#439).
  Op een dedicated server is er geen host-speler en werkt alles hetzelfde.
- **Een speler uit de sessie verwijderen (kicken) is een stemming van de andere spelers.** Elke speler kan een kickvoorstel doen
  ("Stem om te verwijderen" in de spelerlijst). De spelers die niet de beoogde speler zijn stemmen J of N (zelfde mechaniek als de
  groepsstemmingen: tien seconden, geen antwoord is nee, wie wegvalt telt niet mee). **De speler om wie het gaat stemt niet mee en
  telt niet mee in de noemer.** Een meerderheid van de overige spelers beslist (bij exact evenveel voor als tegen wint de voorsteller, #1701) en het voorstel
  telt als de J van de voorsteller. Twee spelers: de ander (de voorsteller) beslist alleen. Drie spelers: twee van de twee overigen,
  dus de voorsteller en de derde. Vier spelers: twee van de drie overigen, dus de voorsteller en minstens een van de twee anderen.
De gekickte krijgt een duidelijke melding en speelt weer zijn eigen spel; hij verliest niets (constitution 6, ADR 0007).
  **Dit geldt ook voor de speler die de sessie host** (besluit coördinator, 13-12): een geslaagde stemming tegen hem is eerst een hostwissel
  naar de volgende speler (dezelfde overname als bij een host die wegvalt, #439) en daarna verlaat hij de sessie; hij speelt weer solo met zijn
  eigen spel. Met twee spelers beslist de gast alleen. Cooldown en verbod staan in het geheugen van de hub en verhuizen niet mee.
- **Misbruikbeperking.** Een speler kan hooguit **één kickvoorstel per 3 minuten** doen, ook als het voorstel niet slaagde. Een
  gekickte speler kan in **dezelfde sessie 10 minuten niet terug** (het token gaat op de verbodenlijst zoals nu; de kamercode
  rouleert). De waarden staan als constanten in de code en kunnen na een playtest bijgesteld worden zonder nieuwe ADR; de regel
  (een cooldown op voorstellen, een tijdelijk sessieverbod) is het besluit. Een sessie van één speler heeft niets te kicken.
- **Dedicated server: de beheerder houdt een uitweg buiten het spel om.** Wie de server draait (serverconsole, de CLI van
  `scripts/coop/nodehost.mjs`, het wachtwoord, het afsluiten van het proces) kan altijd iemand weren. Dat is een technische
  beheeruitweg, geen spelersrecht en geen onderdeel van Samen spelen: het staat nooit in het spel, de spelerlijst of het protocol
  als een recht, en een spelregel mag er niet van afhangen. Op een server zonder beheerder in de buurt beslist de stemming.
- **Gameplay is nooit een hostrecht.** Tijd, weer, reizen, slapen, laden, cheats, pauzeren, het overslaan van een filmpje voor
  iedereen, winkels, missies, bijbanen en de moeilijkheid zijn eigen keuzes of gezamenlijke keuzes (voorstel, dan J/N van de groep,
  zoals bij de tijd). Het gezocht-niveau (wanted) is per speler. Voortgang en beloning zijn per speler (#429). De wereldtoestand
  (trein, deur, bewoner) synchroniseert voor iedereen gelijk.
- **Uitvoering is geen recht.** Sommige taken draait precies één speler per sessie, omdat twee uitvoerders tegenstrijdige uitkomsten
  geven: de wereldsimulatie, het openen van het hek, één opvraag per sessie van live OV (ADR 0063, 0067). Dat is een uitvoeringsdetail
  van het hosten. Het geeft de uitvoerder geen zeggenschap: de uitkomst is voor iedereen gelijk en elke speler kan het initiatief
  nemen (een gast vraagt, de uitvoerder voert uit zonder eigen akkoord). Een uitvoeringsrol moet bij een hostwissel
  vanzelf overgaan, met dezelfde toestand, en geen ander recht meebrengen. Ook het uitvoeren van een geslaagde kickstemming is
  uitvoering: wie de sessie draait verbreekt de verbinding, zonder eigen akkoord en zonder de uitslag te kunnen tegenhouden.
- **Wat bij het hosten hoort blijft uitvoering of serverinstelling, geen recht:**
  - de sessie openbaar maken in de lobby (de #438-melding; privé blijft de standaard). De sessie is van wie hem host: zijn
    verbinding en naam staan in de lijst. Op een dedicated server is dit een serverinstelling (`--openbaar`);
  - de wachtkamer openen en het hek openen bij het starten (Spel starten). Iedere speler in de wachtkamer kan het starten voorstellen;
    de host voert uit en bevestigt alleen het hosten (sessie, verbinding), niet of het spel mag beginnen. Een dedicated server start
    bij het eerste voorstel van een speler volgens zijn instelling.
  Het onderscheid: een host-handeling raakt de sessie (wie erin zit, waar hij te vinden is, wanneer hij opent) en is uitvoering of
  instelling; een gameplay-handeling raakt de wereld of de voortgang van spelers en is nooit van één speler.

## Afgewezen

- **De host als beheerder (tijd, reizen, winkels, missies):** één speler bepaalt het tempo van de anderen; precies de klacht die #439
  en ADR 0007 oplosten. Verdwijnt de host, dan stopt het spel voor iedereen.
- **De host beslist over tijd, reizen en missies, de anderen mogen vragen:** dezelfde macht met een beleefder gezicht, en elke nieuwe
  functie moet opnieuw bepalen wat de host mag.
- **Kicken blijft een recht van de host (de eerste vorm van dit besluit):** werkt niet op een dedicated server, waar geen host-speler
  is, en geeft één speler macht over de rest: een host kan de speler wegsturen die hem tegenspreekt. Het is ook een hostrecht dat
  bij elke nieuwe functie opnieuw als precedent wordt aangehaald ("de host mag dit ook").
- **De host als enige speler die niet weggestemd kan worden:** dat is een hostrecht in een andere vorm: met twee spelers kan de host de gast wegstemmen en de gast de host niet, en een kwaadwillende host is niet te stoppen. De hostwissel (#439) maakt het wegstemmen van de host mogelijk.
- **Een enkel kickrecht voor de host, verder alles gelijk:** is hetzelfde als de vorige. De uitzondering was het probleem.
- **Kicken zonder stemming, door elke speler alleen:** iedereen kan iedereen verwijderen; één kwaadwillende speler zet de hele
  sessie leeg. Een stemming vraagt een meerderheid.
- **Unanieme stemming van de overigen:** één medespeler (of een vriend van de speler om wie het gaat) kan elk kickvoorstel blokkeren,
  zodat een echt probleemgeval niet weggaat. De meerderheid is de maat van de groepsstemmingen en van gewone verenigingen.
- **Stemrecht voor de gekickte (hij stemt mee, of heeft een veto):** met drie spelers wordt dat 1 tegen 1 of een patstelling, en
  de twee overigen kunnen hem nooit meer wegkrijgen als hij op nee stemt. Een stemming over iemand waarin hij zelf meetelt, beslist
  niets.
- **Een beheerdersrol in het spel voor de serverbeheerder:** een nieuwe rol (en dus een recht) met een eigen UI en eigen misbruik.
  De uitweg buiten het spel (serverconsole, afsluiten) heeft dat niet nodig.
- **Een kickstemming zonder cooldown:** voorstellen kunnen elkaar blijven opvolgen tot de stemming slaagt; een nieuw voorstel direct
  na een mislukte kost niets en kan als pesterij gebruikt worden. De cooldown houdt het een besluit in plaats van een middel.
- **Stemmen over alles, ook over starten en openbaar maken:** gezamenlijke gameplaykeuzes (tijd, scène overslaan) en kicken stemmen
  we wel. Het openen van de eigen verbinding of een openbare vermelding hoort bij wie hem host; daar over stemmen is een extra stap
  die niets oplost, en de privacyregel (constitution 10) vraagt juist dat een openbare vermelding een bewuste keuze van de hostende
  speler is.
- **Een ander hostrecht naast kicken (bijvoorbeeld stopzetten voor iedereen):** stoppen is een voorstel met J/N van de groep (#642).

## Gevolgen

- AGENTS.md ("Multiplayer bij ontwerp", constitution 10), `multiplayer.md`, `ui-taal.md`, `MULTIPLAYER-VISIE.md`, `docs/COOP-GAST.md`
  en de ADR's 0007, 0063 en 0067 noemen dit besluit; "alleen de host vraagt op" heet daar "één speler per sessie vraagt op (nu de host), overdraagbaar".
- Het aanvullende besluit in ADR 0007 ("een filmpje voor iedereen overslaan blijft bij de opener") is vervangen: overslaan voor
  iedereen wordt een voorstel met J/N van de groep, net als de tijd. De uitvoering (de scène en de klok hangen aan de wereld van de
  opener) blijft bij de opener, maar zonder eigen akkoord. De code volgt dit nog: tot dan doet de opener het zelf (open punt).
- Elke nieuwe functie krijgt bij "Samen spelen" de vraag: wat is hier uitvoering en gaat dat bij een hostwissel vanzelf over? Een
  "alleen de host" in een regel, test of tekst is een fout, tenzij het uitvoering of een serverinstelling is zoals hierboven beschreven. Ook een "alleen de host mag kicken" is nu een fout.
- **De code volgt nog** (zie #1569): het huidige pad (`removeGuest` in `coopnet.js`, de knop "Uit het spel zetten" in
  `coopspelersui.js`, `kick` en `verbied` in `nodehost.mjs`) is een hostrecht en wordt vervangen door een stemming (nieuwe soort in
  `STEM_SOORTEN`, berichten `stem`, `stemantwoord`, `stemuitslag`), met de cooldowns en het sessieverbod. Tot dan blijft het oude pad
  werken (open punt). `kick` en `verbied` in de CLI van een dedicated server blijven bestaan als beheeruitweg buiten het spel.
- Het kickvoorstel en de uitslag staan zonder IP-adressen en zonder opslag (constitution 10); de verbodenlijst leeft alleen zolang de sessie.

## Aanvulling 13-12: misbruikbescherming van de kickstemming (audit)

De regels van de stemming blijven; er komen drie remmen bij, in `multiplayerkick.js` en `coopnet.js`:
- **Twee spelers: wachttijd** (#1701, vervangt de verblijfstijd van twee minuten): met twee spelers beslist de voorsteller alleen (1-1, bij gelijk wint hij), dus een kick kan pas `KICK_TWEE_WACHT_S` (60 s) na de laatste stem in de sessie (`KICK_MIN_SPELERS` blijft de grens van drie), en de te kicken speler krijgt meteen een melding. Reden `wacht`.
- **Afkoeling en verbod volgen de identiteit, niet de verbinding.** De sleutels zijn het token en de plek (`kickSleutel`); de host houdt een kort geheugen (`KICK_STAAT_MAX`, verlopen regels worden opgeruimd) dat een herverbinding overleeft. Wie opnieuw verbindt, begint dus niet met een lege afkoeling.
- **Eén stem per verbinding**: kiezers worden op token ontdubbeld (`kickKiezers`), zodat een speler met twee verbindingen niet dubbel telt.
Dezelfde grens als eerder blijft: geen accounts en geen IP-opslag, dus een geheel nieuw token is niet te herkennen (constitution 10).

Afgewezen: een hostrecht om te blokkeren (tegen deze ADR), en een IP-ban (constitution 10).

## Aanvulling 13-12: kamercode-topic is niet gezouten

Het topic van een kamercode is een SHA-256 van de code zonder zout. Dat is bewust zo gelaten: wie de code al kent, kent ook het topic, en iemand die alle topics wil raden moet de code (32^8 mogelijkheden bij de TCP-route, bij de brokerroute een langere code) kunnen raden; het aanbod zelf is end-to-end versleuteld met de code. Een gezout topic zou de handdruk tussen oude en nieuwe clients breken (protocolverhoging) zonder winst tegen iemand die de code heeft. Heroverwegen bij een volgende protocolverhoging. Afgewezen alternatief: nu een zout meesturen, dat vooraf een onversleuteld veld vraagt.

## Aanvulling 13-12: een afwezige host heeft geen aparte kickregel (#1607)

Besluit van de eigenaar (13-12, ja op het voorstel): als de host afwezig is, beslissen de resterende spelers met dezelfde stemming als altijd: minimaal drie spelers, of beide spelers (voorsteller en doel) minstens twee minuten in de sessie. Er komt geen aparte hostregel bij. Een host in een scene of lading telt niet mee als kiezer (`kickAfwezig`); zijn plek is voor de regels een plek als elke andere. Afgewezen: een versnelde regel voor een afwezige host (een hostrecht onder een andere naam).

## Aanvulling 19-12: bevestigd, ook in de wachtkamer (#1460)

De eigenaar bevestigde (19-12): kicken is een democratische keuze van alle spelers en geen hostrecht. Controle van de code: er bestaat geen kickpad zonder stemming in het spel; `removeGuest` (coopnet.js) wordt alleen aangeroepen na een geslaagde stemming (en door de beheer-CLI van een dedicated server, buiten het spel). Iedere speler kan initiëren, iedereen behalve het doel stemt, een strikte meerderheid beslist, het doel stemt niet mee; met twee spelers beslist de voorsteller alleen, mits beiden minstens twee minuten in de sessie zitten (`KICK_MIN_VERBLIJF_S`). De verliezer krijgt de melding `KICK_TEKST.weg`, verliest niets en kan na tien minuten (`KICK_VERBOD_MS`) weer joinen. De eenvoudige regel blijft dus: tien minuten, daarna opnieuw welkom. De wachtkamer van het Samen-spelen-scherm (docs/COOP-LOBBY-FLOW.md) heeft geen eigen kickknop: er staat bij elke medespeler "Stem om te verwijderen". Afgewezen (opnieuw): "de host kickt in de wachtkamer, want het spel is nog niet begonnen" (een hostrecht dat vlak voor de start nog zou bestaan en op een dedicated server niet bestaat).

## Aanvulling 19-12: wat "host" betekent

Het enige wat "host" betekent is: wie het **netwerkknooppunt** is (verbinding, synchronisatie en doorsturen), en dat kan wisselen (#439). De host verzorgt niet het verhaal en niet de voortgang: die zijn per speler of groep (eigen save, eigen opening, groepen met eigen opdrachten). In de UI is "opende de sessie" een kleine technische aanduiding op een spelersregel (`samenoverzicht.js`), niet een kop, geen plek vooraan en geen knop. Afgewezen: de host als "koploper" in de spelerslijst of in de wachtkamer (het is hostrecht in een andere vorm).

## Aanvulling 27-12: de Godot-port

De port volgt de regels van deze ADR, met deze verschillen:
- **Het verbod verhuist mee bij een hostwissel** (in het geheugen van de overdracht, nooit opgeslagen). Anders was een gekickte
  speler na een hostwissel direct weer welkom. De afkoeling op voorstellen verhuist niet mee.
- **De kamercode rouleert na een geslaagde kickstemming**; de overige spelers krijgen de nieuwe code vanzelf.
- **Een nieuwe plek is 60 seconden een vreemde**: die kan geen kickvoorstel doen, haar ja telt niet, en zij begint met de lopende
  afkoeling. Zo levert opnieuw verbinden zonder token niets op, zonder IP-adressen te bewaren.
- **Het kanaalonderwerp wordt uit de PBKDF2-sleutel van de code afgeleid** (vervangt de ongezouten SHA-256 uit de aanvulling van
  13-12; de port heeft een eigen protocol en breekt hiermee niets).
