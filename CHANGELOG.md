# Changelog

Alle noemenswaardige wijzigingen in GDE Groningen, per versie. Nieuwste bovenaan.
Versies volgen SemVer: `0.x.y` tot de echte release (1.0.0); `x` voor
nieuwe functies, `y` voor alleen bugfixes.
**Navigatie:** de nieuwste release staat direct onder `[Unreleased]`; oudere
versies staan op datum op volgorde. Er zijn geen aparte kopstijlen per sectie:
elke versie is één `## [x.y.z]`-blok met Nederlandse regels.

## [Unreleased]
- Reizen vanaf de kaart is voorzichtiger en eerlijker. Tijdens een missie, een filmpje, met de politie achter je, vanaf het water of in een helikopter kun je niet meer met de taxi of het OV weg: het reisvenster zegt waarom en "Reis nu" blijft uit (net als bij de kaartsprong). Ligt de dichtstbijzijnde straat meer dan 150 m van je bestemming, dan staat dat vooraf in het venster en zet de taxi je op die straat af, niet ergens in het veld. Samen spelen: lokaal per speler, een gast reist nog steeds alleen zijn eigen figuur.

- Voorwerpen in je handen: de hengel heeft nu ook de linkerhand erom, de gitaar van de straatmuzikant wordt met beide handen vastgehouden (tokkelen en hals), de carbidbus hangt aan zijn oren in plaats van in je hand, de kolf van het jachtgeweer, de uzi en het vuurwerk steken niet meer door je onderarm en de plant wordt aan de potrand gedragen. Een nieuwe controle meet voor elk voorwerp en elke animatie de afstand van de handpalm tot het voorwerp. Samen spelen: zo ziet elke speler ze, lokaal berekend uit dezelfde stand; er verandert niets aan voortgang of beloningen.
- Bomen verdwijnen niet meer even tussen twee detailniveaus: in een bos blijft de kroon staan terwijl de hele boom (stam en bladeren) uitdooft en de verre kroon aanvullend inkomt, ook als je met een grote auto of bus rijdt of ver uitgezoomd bent, en bij de lichte grafische standen. Samen spelen: lokaal per speler, geen spelstaat. (test: scripts/tree_lod_crossfade_test.mjs)
- Gewone dagen: tussen de missies door heeft elke dag vaste, korte dagdelen: 's ochtends een praatje van Tammo en Tessa, overdag een buurtpraatje en een klein verzoekje, 's avonds een rustige afsluiting. 26 fragmenten die pas komen als het verhaal zover is, nooit twee keer en nooit tijdens een missie. 's Avonds spelen er ook korte herinneringen (7 flashbacks, bijvoorbeeld het bierviltje, de pen na de Kiezelweek en Veldkamp op het duivendak). Samen spelen: per speler en lokaal; een gast ziet de dressing van de wereld van wie het spel opende en speelt zijn eigen dagdelen in zijn eigen spel; bij wegvallen of later aansluiten krijg je niets dubbel. De regels zijn tot de stemronde ondertitel.
- De stad reageert op wat je deed: er komen negen nieuwe aangekondigde veranderingen bij (een nieuwe winkelnaam voor de fietsenwinkel, een buurtfeest, een eierkraam in Warffum, een extra bus naar Winsum, posters en zinnen van buren en chauffeurs). Altijd eerst een bericht, pas bij de volgende dag of reis te zien, en per speler bijgehouden.
- De aanraakbediening op een telefoon of tablet is prettiger: alle knoppen zijn minstens 48 px groot (voorheen 44), blijven weg van de notch en de thuisbalk, en de hoogste knop rechts zakt zodat hij in liggend niet tegen Pauze en Meer aan komt. Het Meer-paneel opent naast Pauze en Meer in plaats van eroverheen, en de "Draai je toestel"-wenk staat onder de notch, links van de knoppen en verdwijnt na 8 seconden. In een auto of bus staat geen Rennen-knop meer (die deed daar niets); op een fiets heet die knop Sprint en op een motor Wheelie. Een korte trilling bij elke knop en bij botsingen, schade en winst (navigator.vibrate waar de telefoon dat kent; uit bij Trillen uit en Beweging beperken, de sterkte volgt de instelling). Lang indrukken opent geen menu meer, en een tekstveld blijft boven het schermtoetsenbord. Een telefoon die voor het eerst start zet Tikken in plaats van ingedrukt houden op Rennen en richten (een eigen keuze of een bestaande telefoonspeler blijft ongemoeid). Samen spelen: alles lokaal per speler, er gaat niets over het net en er verandert niets aan beloning of voortgang. (tests: scripts/touch_mobiel_test.mjs en scripts/touch_browser_test.mjs, echte aanrakingen in headless Chrome)
- Webversie: het spel laadt sneller bij de eerste start (de programmabestanden zijn een derde kleiner) en een browser zonder ondersteuning voor het geluidsformaat (Safari van voor 18.4) krijgt nu een korte melding in beeld in plaats van stilte zonder uitleg. Samen spelen: niet van toepassing (laden en lokaal geluid, per speler in de eigen browser).
- Hoofdmenu: het paneel is nu zo hoog als zijn inhoud (ruim een derde van de breedte, ca. 55% van de hoogte op 1920x1080), zodat de levende stad rond de Martinitoren de rest van het beeld krijgt. De toetsuitleg onderin (kiezen, doen) is groter en dikgedrukt, met een scheidingslijn en een contrast van ruim 14 op 1 (AA is 4,5).
- Hoofdmenu: de achtergrond is nooit meer een zwart of donkergroen vlak. Zolang de luchtfoto nog laadt staat er een warme zomerlucht met het silhouet van Grunn, en bij een trage verbinding (de webbouw laadt 16 MB) of tegels die niet komen blijft de luchtfoto staan tot de stad er echt is, in plaats van een lege wereld.
- Het versielabel in het hoofdmenu en het pauzemenu zegt 'ontwikkelbouw' achter het nummer bij een bouw van een commit zonder release-tag; releasebouwen tonen alleen het nummer. Alleen de weergave verandert: opslag en Samen spelen blijven op het echte versienummer.
- Samen spelen: het hoofdmenu en de achtergrond zijn lokaal en van elke speler zelf; er verandert niets aan sessies, gasten of voortgang.
- De stad is meer dan een decor: vijf gewone dagen in Groningen met elk een nieuw gezicht, ongeveer twintig minuten extra speeltijd in de eerste dagen. Koos de visboer op de Vismarkt weet alles en zegt niets (onder zijn weegschaal ligt dezelfde brief met dezelfde stempel), Hidde de fietsenmaker aan de Rademarkt zet Tammo's trapper recht en wijst naar het fietsendepot, Floris van de borrelcommissie in het Ebbingekwartier bestelt tweehonderd eierballen voor een wagen die er nog niet is, mevrouw Boelens van de Oosterpoort hangt het eerste affiche van het duo op, en mevrouw Wiersma met het vergrootglas meet in het Noorderplantsoen hoe dicht Tammo en Tessa bij elkaar zitten. Elke scène staat op een echte plek in de stad, begint met een voorstelling van de nieuwe naam en toont wie er praat. Samen spelen: de stappen zijn per speler (voortgang en scène lokaal, zoals de andere reisstappen), een gast speelt mee zonder de gesprekken van een ander en wie later aansluit krijgt de dagen die hij nog niet had; er is geen beloning. Een oude opgeslagen stand voorbij deze plek slaat de nieuwe dagen over. De nieuwe stemmen zijn nog niet ingesproken: tot de stemronde leest de speler ondertitels.
- Hogeland en Veenkoloniën krijgen negen nieuwe verhaalstappen met elk één nieuw bijfiguur dat bij de eerste ontmoeting wordt voorgesteld: buurboer Ypie die al een week meemelkt, weerboer Foppe die elke vraag met het weer beantwoordt, loonwerker Eelko met zijn machines met een naam, bietenkoningin Mintje en het Oogstfeest op het erf van Zeldenrust, scheidsrechter Marten die het niet zag, caféhoudster Harmke in Baflo, torenvoorzitter Jantina in Bedum (een boete voor een scheve toren), bietenbaas Jurrien op het kanaalfeest in Stadskanaal en terreinbeheerder Gea op het dorpsveld bij Ter Apel. Samen spelen: de scènes zijn verhaalstappen en dus per speler (eigen voortgang); de plekken zijn gewone plekken in de wereld van wie het spel opende, een gast speelt ze in zijn eigen spel, wie later aansluit slaat ze over als zijn voortgang verder is, en niemand krijgt beloning of voortgang voor een ander. Oude saves raken niets kwijt: wat ze al voorbij waren telt als gedaan. De nieuwe regels zijn nog tekst (geen stem) tot de stemronde. (#1382)
- Tammo en Tessa kijken blijer en opener: een wit oog met een ronde iris die recht naar voren kijkt (eerst een donker vierkantje), hogere wenkbrauwen met een zachte boog in plaats van laag en schuin naar binnen omlaag (de sneaky blik van Tammo), en een iets bredere glimlach in rust. Ernstig en verbaasd blijven duidelijk anders dan blij; de rest van de cast, hun kleding, de huidtint van Tessa en je opgeslagen spel blijven zoals ze waren. Samen spelen: lokaal per speler, iedereen ziet de leads met dit gezicht (geen netwerkbericht, geen voortgang).
- De eerste missie ('Nul krassen, vijftienhonderd punten') klopt nu met zijn naam: de stunt op de Grote Markt gaat over precies rijden, niet over alles omver rijden. Schoon langs een parasol of kliko scheren levert het meeste op (slalom), er licht doorheen rijden mag ook en kost geen kras; een harde klap tegen muur, auto of paal kost je 75 punten en je reeks, een mens raken ook (nooit meer dan 225 per avond), en de punten zakken nooit onder nul. Driften en rakelings langs mensen zijn nog maar een kleine bijverdienste met een grens, de reeks loopt tot x3 en dooft na 2,5 seconde. De 1500 punten kosten een gewone speler zo'n 3 tot 4 minuten (voorheen een halve minuut, met driften enkele seconden), de tijd voor stunt en bezorging samen is 7 minuten, en het doel schaalt met de moeilijkheid: 1200 bij Ontspannen (halve straf, langere reeks) en 1900 bij Uitdagend. De uitleg op het scherm zegt het nu ook, en de gesproken tekst is niet veranderd. Samen spelen: de gast rijdt mee op het plein en scoort voor de avond van de opener; de beloning en voortgang blijven per speler zoals ze waren. De Escapade-stuntavond (H3) telt als vanouds. (test: scripts/stuntscore_test.mjs)
- Taxi en Reis erheen brengen je nu naar de plek die je op de kaart aanklikt. Een klik naast een huis, bijvoorbeeld dat van Beppe, opende een kaartje van de hele wijk en de rit ging naar het midden van die wijk, soms kilometers verderop. Nu is de bestemming altijd de aangeklikte plek, en ligt de dichtstbijzijnde straat meer dan 150 m weg, dan staat vooraf in het reisvenster "Dichtstbij: straat (x m lopen)". Prijzen, regels en de rit zelf blijven zoals ze waren. Samen spelen: lokaal per speler, een gast reist nog steeds alleen zijn eigen figuur.
- Het motorgeluid blijft niet meer doorlopen tijdens een filmpje: zodra een scène de wereld stilzet, zwijgen alle voertuiggeluiden (je eigen motor, het verkeer, sirenes, de rotor van een helikopter, een vliegtuig en een bootmotor), en na het einde of overslaan klinken ze weer zoals het voertuig er echt voor staat. Een scène zonder pauze (een treinrit) houdt het geluid. Samen spelen: lokaal per speler, een gast hoort zijn eigen scène zonder voertuiggeluid, er gaat niets over het net.
- Na het gesprek met Berend (M01) zit je in Berends bakkie in plaats van in de auto waarmee je kwam: je eigen voertuig blijft geparkeerd staan (niet weg, niet dubbel), Tessa of Tammo gaat mee. Een kapotte of ontbrekende bakkie laat alles zoals het was, en oude saves werken gewoon. Samen spelen: de regel geldt voor wie de missie opende; een gast die in het oude voertuig zat stapt uit en blijft niet in de geparkeerde auto hangen (de stoelcodes in het netwerkbericht blijven gelijk).
- Pand & Poen staat niet meer midden in de straat: in de scène met Sjabbe en de kopieermachine (N1) stond de pui op een vaste afstand van het scèneanker, dat naar vrije grond kan schuiven, en niet tegen een huis. Een decorpui zoekt nu bij het begin van de scène de dichtstbijzijnde echte gevel, met de treden naar de straat en buiten de rijbaan. Het bord van Pand & Poen bij de missie Even pinnen hangt tegen de gevel van de winkel in plaats van 12 m voor je in de straat. Samen spelen: de plek volgt de kaart, dus een gast die de scène naspeelt ziet dezelfde pui op dezelfde gevel; er verandert niets aan beloning of voortgang.
- Technische info: omgevingsgeluiden (wind, stad, vogels, insecten en de rest) meldden na een door de browser gepauzeerde audio "2 tegelijk", terwijl de oude lus al stil was; de telling klopt nu direct bij het stoppen van een lus. Het geluid zelf is niet veranderd. Samen spelen: lokaal per speler, geen netwerkbericht en geen voortgang.
- Spel › Overzicht: de nagetekende kaartjes naast "Volgende stap" (een beige vlak met een raster, dat niets over de echte straten zei) is vervangen door een kompas: een pijl die naar het echte doel wijst, met de afstand, de windstreek en de plaatsnaam, en "Je staat bij het doel" als je er bent. Het kost niets bij het openen en past op een telefoon (onder de tekst) en op een groot scherm (ernaast). De echte kaart staat achter "Op de kaart". Samen spelen: lokaal per speler, een gast ziet het kompas naar het doel van de opener.
- Tessa is blank en dat zie je nu ook: haar gezicht was te donker (een houtbruine tint uit het gebouwenpalet, onder daglicht en filmlicht bijna bruin). Ze heeft nu dezelfde warme huidtint als in Samen spelen en als de rest van het verhaalcast; in daglicht is haar gezicht ruim twee keer zo licht. Haar kleding, haar en je opgeslagen spel blijven zoals ze waren. Samen spelen: iedereen ziet Tessa lokaal met dezelfde tint (geen netwerkbericht, geen voortgang).
- "Laatste klus? Voor vandaag." klinkt niet meer bij bijna elke missie. De zin kwam bij elke missie die een speeldag afsluit (16 van de 30, al in het eerste uur), en nu hoor je hem hoogstens één keer per speler, pas na de eerste paar klussen en alleen bij een missie die de dag echt afsluit; de speler onthoudt dat in zijn eigen voortgang (oude saves laden gewoon, en wie al voorbij zo'n missie is hoort hem niet meer). Een missie die je te vroeg start hoort nooit twee keer hetzelfde Tammo-en-Tessa-paar binnen de laatste drie missies. Samen spelen: de regel is van elke speler zelf (een gast hoort hem één keer in zijn eigen voortgang) en een hostwissel laat hem niet opnieuw klinken. De gesproken tekst is niet veranderd. (test: scripts/duo_klus_test.mjs)
- Openingsfilm: het shot "Het is vrijdag 14 augustus" (de man in het blauwe colbert bij het kiosk) kijkt nu echt door een zolderraam: een witte raamrand in beeld, een zomerse ochtend met licht in de ramen en de gevel (niet meer donker), het kiosk met het luik naar de straat en de stikker VERKOCHT leesbaar, de man naast het kiosk en niet erbovenop, geen halve auto in beeld. In de keuken erna ligt Tessa's telefoon helder in beeld op tafel (de camera hing eerst in of boven de tafel) en volgt de camera haar als ze "Kom. Werk." zegt. Gesproken tekst en volgorde zijn niet veranderd. Samen spelen: de opening is lokaal per speler; niets verandert voor gasten of in de sessie.
- Achteruit rijden op aanraakbediening: de knop Rem was ook de achteruitversnelling, maar dat stond er niet. Staat je voertuig stil of rijd je al achteruit, dan heet dezelfde knop nu "Achteruit" (met een pijl omlaag); rol je vooruit, dan blijft het "Rem". Geen extra knop en dezelfde plek, dus normaal rijden blijft rustig, en je komt los als je tegen een muur zit. Samen spelen: de invoer is lokaal per speler.
- Voorwerpen in de handen van personages in filmpjes zitten nu goed vast: één plek bepaalt per soort hoe iets wordt gedragen (een tas of koffer aan het hengsel, een brief of klembord schuin voor de borst, een kop of stempel in één hand, een doos, krat of schaaltje met twee handen). De handen gaan naar het voorwerp, ook zittend en tijdens het praten, het voorwerp hangt niet meer boven de hand of in de vloer, een gedragen duif slaat niet meer met zijn vleugels en een voorwerp verdwijnt mee met een drager die uit beeld gaat. De Eikea-handleiding is nu een map in plaats van een bord. Samen spelen: lokaal per speler, een gast ziet dezelfde scène met dezelfde greep.
- Fout of idee? Het hoofdmenu, Instellingen › Beeld › Technische info en Over › Problemen hebben een rustige knop "Melden op GitHub". Die opent het meldformulier van het project in je browser; er gaat niets uit het spel mee (geen versie, geen instellingen). Plak de technische info (nu met de versie erin) zelf in het formulier. Werkt met toetsenbord en controller. Samen spelen: lokaal, iedere speler meldt zelf; er verandert niets in de sessie.
- Nieuw: de webversie op GitHub Pages telt anoniem hoeveel mensen de pagina openen, als de eigenaar daarvoor een teller instelt. Er gaat alleen één verzoek met het pad en een vaste titel weg: geen cookies, geen naam, geen IP-adres opgeslagen, en niet bij Do-Not-Track. Uitzetten kan onder Instellingen, Spelregels, Privacy ("Anoniem bezoek tellen (webversie)"). In de desktop-app en op Android gebeurt dit nooit. Samen spelen: de telling staat los van sessies; iedereen beslist lokaal, er is geen beloning of voortgang en bij wegvallen of later aansluiten verandert niets.
- Nieuw spel: de kaart "Hoe pittig moet het zijn?" is veel korter. Elk niveau toont alleen de naam, één korte zin en drie pictogrammen met blokjes (tijd, politie, verkeer); de woorden staan in de tooltip. De uitleg "Later: Instellingen..." en de toetsregel zijn weg, Aanpassen is een kleine knop. In Zelf aanpassen staat de uitleg alleen bij de gekozen rij. Het hoofdmenu en de keuze voor een opgeslagen spel bij Samen spelen hebben kortere omschrijvingen. Alles blijft met het toetsenbord en de controller te bedienen (1, 2, 3, 4, Esc). Samen spelen: lokaal, per speler; niets verandert voor gasten.

- Minder haperingen in de eerste minuut van een nieuw spel: de schaduwprogramma's voor bomen, hekken, pools en personages worden nu tijdens het laadscherm klaargezet (een vaste lijst in plaats van pas bij het eerste beeld). Na het laadscherm linken er zo veel minder shaders tijdens het spelen (#1428).
- Instellingen uit het hoofdmenu blijven gelden in het spel dat je daarna begint: bij de allereerste start mat het spel je beeld opnieuw en zette Kwaliteit, Schaduwen, Zichtafstand en Resolutie op "gekozen op basis van je pc", ook als jij precies de standaardstand had gekozen of Beeld had hersteld. Een eigen beeldkeuze telt nu altijd; de automatische meting beslist alleen als jij niets koos. Samen spelen: lokaal, niets verandert voor medespelers.
- Geluid in het eerste halfuur: twee stemclips klonken te lang of te kort in het gesprek (de duur in het manifest klopte niet met de opname, bij "Er komt een politieauto aan. Instappen." en "Gips."), en de opname van Jelle bij "Met papier." was ruim 4 dB zachter dan de rest. De reisscènes van H1 tot en met H3 hebben nu hun stadsgeluid en voetstappen in de regie.
- Thuisscènes van het eerste uur (Half drie, Een duif op de gang, Post van de gemeente): de eerste beelden stonden achter een muur van de flat; de camera begint nu boven de muren. Lange scenetitels staan kleiner en vullen het beeld niet meer. Elke scène laat zien wat de tekst noemt: Tessa met het schaaltje frietjes en de lege mosterdpot van Oma, de duif van Bert op de tafel, de stapel brieven met thee op tafel, in plaats van een voetbal. Samen spelen: een gast ziet dezelfde scène lokaal, per speler, zoals voorheen.
- Scooters op de stoep en Een eerste ronde (station): Tessa wordt bij haar regels niet meer door een rug of haar eigen haar bedekt.
- Soep bij Beppe: de scène staat niet meer in een straatboom (de stam vulde de beelden en Tessa stond erin). Een stam of kroon tussen de filmcamera en het onderwerp verdwijnt nu in elke scène.
- Cutscènes: de pakket- en winkelbadges (winkeldeuren, bijbaanplekken) hangen niet meer in beeld tijdens een scène, zoals bij Berend op het Martinikerkhof.
- De Vismarkt: de radio van Rikus staat nu in beeld als hij praat, de straat is helderder (geen schemerlicht meer) en Sjabbe staat bij de trap in het midden van het beeld.

- Radiozenders: in het menu stonden alle zenders op Binnenkort, ook als ze er wel waren. De zenderlijst komt nu uit het nummermanifest zelf en niet meer uit de afspeelelementen die pas na het opstarten van het geluid bestaan; een zender die je buiten een voertuig kiest blijft bewaard en speelt zodra je instapt (#1432). Samen spelen: lokaal, niets verandert voor medespelers.
- De kaarten voor Samen spelen ("Je naam voor Samen spelen" en de akkoordkaart) zijn veel korter: één zin bij de schakelaar, één geruststellende regel (wij slaan niets op, sessies zijn standaard privé) en "Wie ziet wat?" als uitklapper met de volledige uitleg. Je akkoord wordt precies hetzelfde bewaard. Samen spelen: een lokaal scherm, niets over het netwerk.

- Technische info (Instellingen > Beeld): de regel met de instellingen toont nu de echte stand (kwaliteit, schaduwen, kijkafstand, resolutie) in plaats van "undefined" zolang je niets had gewijzigd (#1428).
- Opening: bij een nieuw spel speelde na de openingsfilm de hele oude opening (montage, keuken en verhuisdag) nog een keer erachteraan. De film brak op zijn laatste shot, de zweefvlucht naar het nieuwe thuis, en dan nam de oude opening het over. Nu speelt de film één keer helemaal uit (koude opening, titel, keuken, verhuisdag, zweefvlucht) en begint daarna meteen de eerste wandeling. Samen spelen: de opening blijft lokaal en voor iedere speler hetzelfde; overslaan geldt alleen voor jezelf.
- Opening: de film liep ongeveer een achtste te snel, waardoor de volgende zin de stem van de vorige afkapte (de lange zin over de Snackprijs verloor ruim een seconde). De filmklok volgt nu de echte tijd, elke stem krijgt 0,3 s lucht erna en de film wacht (hoogstens 1,5 s) op een stem die te laat begint.
- Opening: overslaan met spatie kan pas na een halve seconde en alleen met een verse druk.
- Hoofdmenu en Instellingen op een telefoon of tablet: de menukaart past binnen het scherm (staand en liggend, geen horizontaal scrollen), de omschrijvingen slaan om in plaats van afgeknipt te worden, de knoppen zijn minstens 44 pixels hoog en liggend staat het menu in twee kolommen. Op aanraakbediening verdwijnen het toetsenbordplaatje ENTER en de hint met pijltjes. Instellingen staat boven het menu met een werkende knop Terug (#1425). Samen spelen: niet van toepassing (alleen het startscherm).

## [0.67.0] - 2026-11-29

**Een zomer in Grunn**: het nieuwe verhaal van 16 hoofdstukken is er. Tammo en Tessa maken kennis met de stad, proberen vijf loopbanen (boer, voetbal, vervoer, water en lucht), en dat leidt naar de snackwagen en een warm slot. Alles is ingesproken, met een aftiteling.

- Nieuw verhaal: de opening, 16 hoofdstukken, vijf loopbanen met rangen, de snackwagen en het recept van 1953, het slot met Oudwoude en de aftiteling.
- Vijf loopbanen die je zo lang kunt spelen als je wilt: boer, voetbal, vervoer (Noorderspoor), water en lucht.
- Meer huizen zijn te betreden (ca. 85% van de woningen), kerken, borgen, molens en belangrijke gebouwen, gangen in grote gebouwen, etage-indicator en zitten op bankjes en stoelen.
- Betere cutscenes: sprekers in beeld, vaste scèneplekken, camera die niet door gebouwen kijkt en muziek die onder spraak wegvalt.
- Ontdekmeldingen in één rustige stijl bovenin beeld, duiven op schaal, nette naamkaarten en een Instellingen-venster dat vanuit het hoofdmenu goed werkt.
- Minder pop-in van geparkeerde auto's en betere auto-onderdelen.
- Bekend: een aantal scènes en schermen is nog niet in beeld bekeken. Zie je iets vreemds? Meld het als issue op GitHub, dan pakken we het op.

Alle wijzigingen hieronder.


- Releasecontrole 0.67 (gate): "Vastgelopen? Zet me vrij" haalt je nu ook uit een ballon die met een lege tank op het water ligt (daar werkte E niet en de brander niet meer); het hoofdmenu houdt de camera stil als Beweging beperken aan staat; de reisdoelen van Beppe's bankje, de nieuwe jas en het horloge in de Herestraat wijzen naar dezelfde plek als de eerdere stappen daar; na de aftiteling zegt de telefoon niet meer dat de aftiteling nog moet komen; Reisbeat voor M18: tussen Veendam en de Stad kies je weer hoe je reist. Samen spelen: de noodknop en de menu-instelling gelden per speler in het eigen spel; er komt geen nieuw bericht bij en niemand krijgt een extra recht.

- Verhaal: de reisdoelen "de flat in Paddepoel" (de lamp, de lijst op de koelkast, de eerste bestelling) wezen naar een andere wijk, 2 km van de echte flat; ze wijzen nu allemaal naar het portiek aan de Pleiadenlaan (één plek in de code). Bij de lobbydeur van de flat gaat E bij een thuisstap naar binnen in plaats van je weer op de scooter naast je te zetten. Vier andere doelen (Loket, Stadskanaal, twee keer de Vismarkt) lagen in een gebouw en liggen nu op straat. Samen spelen: ongewijzigd, het doel en de deur gelden per speler lokaal (#1430, #1431).
- Afhandeling van de AI-review van 28-11 (docs/reviews/AI-REVIEW-AFHANDELING-28-11.md): een levering waarvan het doel niet werd weggeschreven wordt bij hervatten alsnog bewaard, het infobord van het Stadhuis zegt niets onjuists meer, de bermpalen en boomspiegels zien gebouwen ook schuin of verder weg, de stopvraag in minigames laat de pijltjes door naar het spel, een rangmoment gaat niet meer verloren als de haak faalt, de aftiteling zegt geen "0 km gereden" meer, Dokter Dijkstra werkt in het verzonnen Noorderziekenhuis en een vervangen wanted-tag rondt zijn eigen afhandeling toch af.
- Samen spelen (afhandeling AI-review, loopbaan samen): wie te laat ja zegt op een uitnodiging van een club of erf krijgt een stop van de eigenaar en blijft niet in wacht hangen (een lid in wacht vervalt ook na 30 seconden); een nieuw gezelschap van een andere soort laat de leden van het oude eerst weten dat het stopt. Per speler eigen voortgang en uitkering blijft zoals het was; weggevallen of later aangesloten spelers merken er niets van.
- Privacy: geen enkele plek in de repo bevat nog een pad met een gebruikersnaam (scripts, documenten); een nieuwe regel in de regelsaudit en een test (repo_thuispad_test) weigeren zulke paden voortaan.
- Beeld, drie schermen die door elkaar lagen (speeltest van het eerste uur, #1405 #1407 #1412): de grote titel van een binnenscène in de flat ("Half drie", "Een duif op de gang", "Post van de gemeente") verdwijnt zodra de eerste regel begint en staat niet meer de hele scène over de gezichten; de plaatskaart (Bisschopskwartier) wacht in het begin van een missie tot de missiekaart weg is, en dat geldt ook voor de wijkkaart en de personagenaam; op het mislukscherm staat de knop "Sla deze missie over" rechtsonder, naast de uitslagrij, en dekt de verliesregel niet meer af (1280x720 en 1920x1080). Samen spelen: alleen weergave in je eigen spel; een gast ziet de film en de kaarten zoals wie het spel opende ze afspeelt, zonder nieuwe voortgang of beloning.
- Verhaal, regie van hoofdstuk 4 tot en met 6 (speeltest 28-11, #1404 #1406): de stappen van het eerste Noorden, het erf en het veld spelen nu als echte scène in plaats van als kale ondertitelregels onderin. Het besluit op het dorpsplein van Warffum (de omroeper met zijn bakfiets en Geesje bij haar poort), de aankomst op het station, het land achter de pastorie, de dag op het water bij Klaas, hoeve Zeldenrust met de koe, de akte bij de notaris, de twee stoelen op de dijk, koffie bij Tessa's ouders (een bank van drie kratten), het bord van De Hoekers en de eerste training in Veendam hebben sprekers in beeld, de voorwerpen uit de tekst, een vaste plek op een echte weg of plein (gecontroleerd tegen de kaart: niet in een gebouw, water of veld) en een camera die niet door een gebouw kijkt. De thuisavond met de mand soep heeft een eigen flatvariant (Veldkamp met zijn duif, Beppe belt Tammo). De bus naar Zoutkamp, de rit met de eieren, de achtervolging van Jelle, de bietenoogst en de rangmomenten van het voetbal blijven bewust gesprek tijdens de rit of stille ondertitel. Gesproken tekst is niet gewijzigd. Samen spelen: elke scène is per speler lokaal (eigen voortgang, #429); de plek is gewone wereld van de host, een gast die later aansluit speelt hem op zijn eigen voortgang en niemand krijgt voortgang of beloning voor een ander.
- Regie H7 tot en met H10 (speeltestbevinding #1404, #1406: de nieuwe reisstappen speelden als kale ondertitelregels terwijl de speler stond waar hij stond): de laatste bus met Dries en mevrouw Wassink (D1), Dries op de bank en Annemarie aan de telefoon (D2), de streekbus naar Winsum (N7), Jelle en het gele bord op de halte (h7-wijziging), het bezorgrondje bij Bedum met koeien, vat vet en zak mosterd (N11), de stationschef Jochem (D3), de steiger aan de Diepenring met Wiebe, Noor en de pet aan de haak (Z1), De Drie Zusters aan de kade bij het Rustpunt (Z2), de sluis bij Zoutkamp met Dina en de marifoon (Z3), de kade in de ochtend (K2), stuurboord en bakboord met Klaas en Jelles klembord (h8-rubberboot), Gerlof bij zijn ballon op de weide van Eelde (L1), de ballon boven de Dollard met Jelle in zijn gele ballon en het schaap op de landingsplek (L2), de dubbele date aan het Oosterdiep (J4), de nacht op de dijk met het schaap en de sok (N9), de lamp in de kamer met Veldkamp (h10-lamp), de lijst op de koelkast (N12), de openingswedstrijd voor de Euroborg met Hilbrand en Jelle (h10-euroborg) en de eerste bestelling van Sander voor het portiek (h10-bestelling) spelen nu als echte scènes: de sprekers staan in beeld en kijken elkaar aan, de genoemde props staan er (een streekbus, een luchtballon en een schaap als nieuwe cutscene-voorwerpen), de camera filmt de spreker van voren en blijft uit gebouwen, en elke scène begint op een vaste plek op een weg, plein of kade (`place` in de regie), gecontroleerd tegen de kaart. Reisdoelen die in een gebouw, in het water of 110 m van het water lagen (Winsum, het station, De Drie Zusters, de sluis, het terras, de Euroborg) staan nu op die plek zelf; stapnummers, volgorde en saves blijven zoals ze waren en er is geen gesproken tekst gewijzigd. Samen spelen: een reisstap is per speler (#429); de scène is lokaal en speelt voor wie het doel bereikt, een gast ziet hem alleen als hij zelf bij het doel komt, en er gaat niets over het net. Nog niet in beeld gezien (Electron).

- Regie H1 tot en met H3 (#1404 #1406): de tien nieuwe reisstappen van het eerste uur (de Vismarkt, een klus voor Sjabbe, soep bij Beppe, scooters op de stoep, een bon voor de Escapade, de omroeper, Bert en zijn duiven, een middag op het terras, de Kiezelweek, een avond bij Oma) spelen niet meer als kale ondertitelregels onderin: elke stap is een opgebouwde scène met de sprekers in beeld (Sjabbe, Beppe, Sander Poelman, Hoofdagent Wolthuis, Hayo Prins, Bert, Oma Trijntje en de terrasgast), met de props uit de tekst (kramen en het bord VRIJE STANDPLAATS, een kopieermachine op een steekkar, zes neon-oranje scooters, een balie met belletje, de koperen bel en de duiven, tafels met parasol, het huisje van Beppe) en een camera die de spreker van voren over de schouder van de ander laat zien. Elke scène staat op een vaste plek op de weg of het plein (de Vismarkt, de Herestraat, de Zijlvesterweg, het plein voor de flat, het plein voor het politiebureau, de passage tussen de markten, voor het station, de Grote Markt, voor het Academiegebouw, de Noorderhaven) en de doelcoördinaten van de stappen liggen op die echte plek (op de kaart gecontroleerd: niet in een gebouw, steeg of veld). Samen spelen: een reisstap is per speler; de scène speelt lokaal bij elke speler die de stap heeft, op dezelfde plek. Nog niet in beeld gezien (geen Electron-ronde).
- Regie van het slot (H11 tot en met H16, #1404 #1406, speeltest 28-11): de nieuwe reisstappen speelden als kale ondertitels terwijl je gewoon stond; ze spelen nu als scène op een vaste plek van de kaart (op het plein, aan de weg of op het perron, op de echte kaart gecontroleerd) met de sprekers in beeld en de voorwerpen uit de tekst. Het Loket met Jelle en de stempel (inschrijving), mevrouw Hoving bij de bal onder het doek, Henk met zijn krijtbord en ladder, Beppe op haar tuinbankje met thee en duiven (twee keer), het perron van Veendam met het kaartje van een koe en de trein die optrekt, Sjabbe met het horloge, en het havenkantoor, de brug in Appingedam, het havenhuis in Delfzijl en de wielklem in Stadskanaal. De twee avonden in de flat (de appjes van Mem, de brief van de Commissie) hebben een eigen opstelling: Tessa op de bank, Tammo die uit zijn kamer komt; de brief aan de keukentafel. De stille scène aan de Noorderhaven toont het horloge, de handschoen en de koeienbel. Nieuwe voorwerpen: koepel met doek, zakhorloge, handschoen, koeienbel, theekop, ladder, krijtbord, pandkraam en stoptrein. Niets aan de gesproken tekst of de volgorde van de stappen is veranderd. Samen spelen: de scènes zijn per speler en lokaal (een stap is per speler, #429); een gast die ver van de plek staat speelt de scène waar hij staat; er gaat niets over het net. Nog niet in beeld gezien (Electron is niet gestart): de plekken zijn op de kaartdata gecontroleerd, de camera's met de lint en de audit zonder wereld.
- Geluid, de opening (bug van de eigenaar 28-11: het openingsnummer en de radio moeten niet tegelijk met de stem in een cutscene spelen): het openingsnummer valt in de openingsfilm helemaal weg onder een regel (40 dB in plaats van 14 dB, het klonk er nog onder), speelt in de stiltes en op de titelkaart op volle sterkte, en valt niet in onder een regel die er al aan komt (Rikus bij de eerste kraanopname). Tijdens de hele film blijven de radio en de scenarioloop uit en komen ze na de film terug; zonder klik of afknippen. Een autoradio die doorloopt in een cutscene met stem volgde al de cutscenemix (uit of 16 dB lager). Gemeten, niet beluisterd (docs/AUDIO-CUTSCENEMIX-28-11.md). Samen spelen: elke speler rekent de mix lokaal uit de eigen film en scène; er gaat niets over het net.
- Voertuigen, audit (wens van de eigenaar, #1410): geparkeerde auto's staan er nu al voor ze in beeld komen (ze worden buiten de detailring gezet en langs je rijrichting vooruit gebouwd), het volle detailniveau van auto's begint een stuk eerder en de straal van de bouwstap gaat eerst naar de dichtstbijzijnde auto's. De auto's hebben een gele kentekenplaat (eerder een grijs blok) en op afstand een velg op het wiel. De audit met alle bevindingen en het plan voor grotere verbeteringen staat in docs/VOERTUIGEN-AUDIT-28-11.md.
- Samen spelen (voertuigaudit): voertuigen zijn voor iedereen gelijk en er is geen nieuw netwerkgedrag; de plekken van geparkeerde auto's blijven per tegel vast, wie het spel opende en de gast zien dezelfde auto's, en een gast die rijdt bouwt zijn eigen straat vooruit.
- Groninger Museum: wat buiten is, is nu ook buiten (bug van de eigenaar, 28-11: "delen van het Groninger Museum zijn binnen die eigenlijk buiten zijn"). De twee binnenplaatsen met een vijver (samen zo'n 200 m2) tellen niet meer als gebouw: je kunt er niet meer "in de muur" geduwd worden, de camera tilt er niet meer boven een dak, en voertuigen, props en routes behandelen ze als open grond. De twee fietspassages over het water zijn overdekt (dak, open zijkanten): een rand van 1,1 m in plaats van wanden tot het plafond, en daglicht in plaats van lampen. Elk paviljoen heeft een tabel met etages en wat daar binnen, overdekt of buiten is (`MUSEUM_LEVELS`, `game/js/openair.js`): daken, het stalen dek op 8 m en de bovenkant van de toren zijn buiten. Boven twee etages bouwt de interieurketen niets: de toren heeft daar alleen een vlag. Samen spelen: de indeling staat vast in de kaartdata, dus elke speler krijgt dezelfde zones; niets gaat over het net, er is geen hostrecht en voortgang, beloningen en later aansluiten veranderen niet. Test: `scripts/museum_zones_test.mjs`. Nog niet in beeld bekeken in het spel zelf (alleen plattegrond en meetcontroles).
- Duiven en meeuwen op echte maat (#1413, feedback 28-11): de duif die je zelf bestuurt was 0,9 m (kniehoogte naast een mens), de zwerm om je heen net zo, de meeuw 1,3 m en een duif in een filmpje (de intro, de trailer) zelfs 1,4 m. Nu is de duif 0,42 m, de meeuw 0,6 m en de duiven in de filmpjes net zo groot als in de wereld; de camera van de duif komt mee naar binnen, zodat je hem nog goed ziet. Eenden, zwanen, ganzen, reigers, weidevogels en de LOD-versies van de duif zijn nagemeten (scripts/dierschaal_test.mjs, scripts/pigeonmodel_test.mjs) en klopten al. Samen spelen: lokaal per speler (een gast ziet zijn eigen duif op dezelfde maat; niets over het net).
- Naamkaart bij de eerste ontmoeting netjes uitgelijnd (#1414, feedback 28-11): de kaart van Tammo, Tessa en alle anderen zweefde links in het beeld op een plek die bij niets aansloot en raakte de radiokaart. Nu staat hij als lage derde in het midden, op de as van de doelbalk en de ondertitel, met naam, streepje en regel onder elkaar op een as; de naam breekt nooit midden in een woord en past ook bij lange namen (Duivenmelker Bert) op 1280x720 en 1920x1080. Samen spelen: lokaal per speler, zoals de rest van de meldingen.
- Ontdekmeldingen in een stijl (#1415, wens van de eigenaar): een nieuwe buurt, streek, woonplaats, uitkijkpunt, bezienswaardigheid, dorp, het buitengebied of een nieuw voertuig komt nu als een regel tekst bovenin beeld, zonder kader of kaart, dezelfde manier als de plaatsnaam die je al kende. De oude varianten zijn weg: de wijkkaart linksonder met het begroetingsstempel, de HUD-kaarten "Nieuw gebied", "Verkend" en "Garage" en het pauzerende filmpje "Ontdekt" bij een bezienswaardigheid. Meer meldingen na elkaar komen als een rij (een tegelijk), dezelfde plek krijgt niet twee meldingen, de tekst blijft 4,6 tot 7 s staan en fadet zacht in en uit onder de doelbalk. Niet tijdens een cutscene, een gesprek, het laadscherm of een open menu: dan wacht de melding en komt erna. Een eerste ontdekking gaat nooit verloren. Samen spelen: lokaal per speler; een gast en wie het spel opende zien elk hun eigen ontdekkingen, er gaat niets over het net, wie later aansluit of wegvalt begint met een lege rij.
- Verdiepingen binnen (#1150, wens van de eigenaar): in een pand met een tweede verdieping staat onder de minimap bij de straat waar je bent: "Begane grond" of "1e verdieping" (de etage wisselt op de trap, op dezelfde plek waar je boven bent). In een smalle woning (hal smaller dan 5,2 m) hangt de camera niet meer tegen de trap, de leuning en het meubilair: hij blijft alleen binnen de muren en het plafond van de etage waar je op staat. Bredere panden blijven zoals ze waren. Samen spelen: alleen eigen weergave (tekst en camera), niets gaat over het net en er is geen extra recht voor wie het spel opende mee gemoeid; een gast op een andere etage dan wie het spel opende ziet de eigen etage. Nog niet: meer dan twee verdiepingen, een lift, dakterras of balkon (zie docs/INTERIEURS-STAND-22-11.md).
- Voorwerpen in handen en gecombineerde animaties (#1403, wens van de eigenaar): een telefoon, glas, hapje of tas in de hand, een bank, eend of matras dragen en zwaaien lopen nu als laag op het bovenlijf mee met lopen, rennen en stilstaan, met zachte in- en uitmenging en een vaste voorrangsregel (richten gaat voor dragen). Wapens: de loop staat waterpas bij het richten, bij een jachtgeweer of uzi ligt de andere hand op het wapen, en de handen pakken de eend en de matras op de goede plek. Een op de tien mensen is linkshandig. Zie docs/ANIMATIE-LAGEN.md. Samen spelen: wie het ziet: gasten zien de actie van de gastheer op zijn figuur (één getal in het bestaande spelersrecord, het formaat en oudere versies blijven werken); beloning en voortgang: geen; wie wegvalt of later aansluit: de volgende update zet de actie; de actie van een gast zelf is voorlopig alleen lokaal te zien.
- Webversie: een bezoeker zonder WebGL (videokaart uit of oude stuurprogramma's) krijgt meteen een Nederlandse uitleg met wat te doen, in plaats van eerst 16 MB te laden en dan een Engelse foutmelding over de WebGL-context te zien. Zonder JavaScript staat er een korte Nederlandse melding en de pagina heeft een beschrijving voor gedeelde links. Samen spelen: niet van toepassing (alleen de laadpagina).
- Webversie: de simulatiewerker (voetgangers ver weg) startte door een niet te klonen wegobject nooit en viel stilletjes terug op de hoofdthread; hij start nu weer als werker. Samen spelen: niet van toepassing (lokale simulatie, per speler eigen).
- Zitten op bankjes, stoelen en banken (#1400, wens van de eigenaar): loop naar een bankje, een terrasstoel, een stoel, een barkruk, een bank of een kerkbank en druk op E ("Gaan zitten"). Je wordt op de plek gezet en gedraaid, zit in zit-houding, de camera zakt een tikje en komt dichterbij. Zit je rustig, dan herstel je langzaam gezondheid en laat T (alleen als je alleen speelt) de tijd verstrijken, bijvoorbeeld tot het avond is. Opstaan doe je met E, een bewegingstoets of een sprong, op een vrije plek vlak voor de zitplek. Dit kan niet tijdens een achtervolging, een missie, bijbaan of minigame, in een voertuig, in het water of vlak na een gevecht, en je staat op als dat begint. Zonder gevolgen of straf. Op een bankje buiten is plek voor twee. Samen spelen: elke speler zit lokaal op zijn eigen plek en ziet een medespeler in zijn zit-houding (nieuw veld `sit` in het bestaande spelerbericht, een oudere versie laat hem gewoon staan); een gast vraagt het aan de gastheer (nieuw bericht `zit`), die de bezetting bijhoudt: één bezetter per zitplek, ook voor mensen uit het pand en wandelaars op het terras, en een gast die wegvalt laat zijn plek los; dat is geen hostrecht, de host zit precies zo. De tijd laten verstrijken met T kan niet in Samen spelen (tijd is van iedereen) en met een controller is er geen T.
- Verhaal, begrijpelijkheid (koude lezer, docs/verhaal/KOUDE-LEZER-28-11.md): een lezer zonder voorkennis liep het hele script door en 23 kleine herstellen zijn doorgevoerd. Het Loket levert in het begin alleen het werkbewijs (de inschrijving voor de Snackprijs opent later), de brieven staan op naam van Wierenga en Mulder en noemen Jelles Verordening Eerste Aanvraag, "plakjes", het Ontzet, de pompeblêden, de complimentenladder en het Beleg van Bourtange worden in de scène zelf uitgelegd, Oma Trijntje is niet meer "je oma" voor Tammo, Jelle heeft geen onbekende moeder meer (zijn bank wil omzet), het horloge van Tammo's opa is gepand in plaats van verkocht, de bal ligt voor de kraak nog onder het doek, Beppe zet hen "naast elkaar", op het perron in Veendam staat waarheen Tessa gaat en Klaas verwijst niet meer naar een zandplaat die nog moet komen. Aangepaste regels zijn tekst met ondertitel tot de volgende opnameronde (docs/verhaal/TTS-NIEUW-28-11.md). Samen spelen: alleen tekstwijzigingen in bestaande verhaalscènes; het verhaal blijft per speler lokaal (eigen voortgang, #429), niemand krijgt voortgang of beloning voor een ander en een gast die later aansluit speelt ze op de eigen stand.
- Kerken en belangrijke gebouwen waar je naar binnen kunt (#1150 #1162, wens van de eigenaar): bijna alle kerken staan nu open (307 van 310 in de kaartdata, was 148): de deur zit op de kopgevel met de grootste hal, ook een kerk die op de kaart geen kerk heet maar “Ontmoetingskerk”, en een klein dorpskerkje is van binnen een kapel. Het Academiegebouw heeft een aula met banken, katheder en studenten; het Stadhuis, het Provinciehuis en andere raadhuizen hebben balies en een raadzaal; acht borgen en de burcht van Wedde hebben een hal met kaartjesbalie, vitrines en een eetzaal; de musea van Bourtange, Winschoten, Stadskanaal en Ter Apel en 18 molens zijn open (een molenaar bij de maalstenen). Bij kerken, raadhuizen, borgen, musea en molens hangt een infobordje: E leest een waar feit voor. Grote scholen, universiteitsgebouwen, ziekenhuizen en kantoren hebben een gang met deuren naar lokalen, afdelingen en kamers; het kantoor van Wiebelwerk blijft een open kantoortuin. Het Forum, de Martinikerk en het Hoofdstation (eigen plannen) kregen een feitenbordje. Samen spelen: de binnenwereld is van wie het spel opende en elke speler bouwt hem zelf uit het pand (type, naam en voetafdruk), dus wie het spel opende en de gast zien dezelfde deur, dezelfde gang en hetzelfde bordje; een gast kan mee naar binnen zoals bij elk pand; het bordje is alleen tekst (geen beloning, geen voortgang) en wie wegvalt of later aansluit hoeft niets te herstellen. Nog niet in beeld in het echte spel gezien (docs/INTERIEURS-KERKEN-LANDMARKS-28-11.md).
- Meer huizen waar je naar binnen kunt (#1150 #1162, wens van de eigenaar): van de woningen met een kamer staat nu 85% open (was 22%: bijna elke voordeur zat op slot); een paar blijven "niemand thuis". Je eigen huis blijft altijd open. Elk soort huis heeft zijn eigen inrichting: een smal rijtjeshuis met een fiets en laarzen in de gang, een hoekhuis met een werkhoek, een twee-onder-een-kap en een vrijstaand huis met een piano en een werkkamer, een boerderij met een fornuis, laarzen en een boer. Soms zit er een oma in de stoel; kijk je rond (E) dan zegt een bewoner iets, of vertelt de kamer wat voor huis het is. Samen spelen: de binnenwereld is van wie het spel opende en elke speler bouwt hem zelf uit het zaad van het pand, dus host en gast zien dezelfde huizen, dezelfde deuren en dezelfde bewoners; een gast kan mee naar binnen zoals bij elk pand; bewoners en praatregels zijn lokaal decor, er gaat niets over het net en wie wegvalt of later aansluit hoeft niets te herstellen.
- Plaatskaart: een lange plaatsnaam (Bisschopskwartier, Concordiabuurt) breekt op een smal scherm niet meer middenin het woord af; de naam krijgt een kleinere letter (speeltest van het eerste uur, 28-11). Samen spelen: geen verandering, dit is alleen beeld.
- Verhaal, hoofdstuk 4 tot en met 6 (het eerste Noorden, het erf en het veld, #1382 #1373 #1374): de trein naar Warffum, Geesjes eieren, het land achter de pastorie, de bus naar Zoutkamp, een dag op het water en het bezoek aan hoeve Zeldenrust staan nu bij elkaar; daarna volgen de koffie bij Tessa's ouders, de trekker-limo op de wierde, de bietenoogst en de voetbalaanloop (schoenen, training in Veendam, de eerste wedstrijd). Nieuw: de stadsomroeper leest in Warffum een besluit voor ("het Warffum-gebied wordt in beheer genomen", ondertekend door J. Terpstra in viervoud), Tante Aaltje zet twee stoelen op de dijk ("We zijn collega's." "Natuurlijk.") terwijl Beppe Tammo opbelt, een mand soep van Beppe staat voor de deur in Paddepoel (Tammo geeft Tessa de sleutel van de Escapade), De Hoekers mogen geen bord langs de weg ophangen (de omroeper, een bordvergunning die op een bord wacht) en in Veendam ontmoet Tessa haar oude keeper Femke. In de trekker-limo leunt Jelle nu zelf uit het raam met zijn brief; hij komt niet meer uit de auto en praat niet meer over het museum of de bal. Nieuwe regels zijn stil (tekst met ondertitel) tot de volgende opnameronde. Samen spelen: het verhaal is per speler; de scènes spelen lokaal bij elke speler op de eigen voortgang (gewone plekken in de wereld van wie het spel opende), niemand krijgt voortgang of beloning voor een ander, en een gast die later aansluit speelt ze op de eigen stand.
- Saves: een bestaande save raakt niets kwijt en loopt nooit vast. Wat hij al deed blijft gedaan; een verplaatste activiteit die hij nog voor zich had (de bus naar Zoutkamp, het water, het land achter de pastorie, de voetbalaanloop) speelt hij nog, een die hij al voorbij was telt als gedaan (zonder beloning, kosten of vlag). De koffie bij Tessa's ouders telt voor een save voorbij de trekker-limo als gedaan. De dag van de trekker-limo is donderdag (de dagen lopen niet terug); een heel oude (v:1) save die bij de bus naar Zoutkamp stond, krijgt het bord van De Hoekers en de bezorgrondjes nu vóór de kustmissie te spelen.
- Releasecheck 0.67 (28-11): de opening zegt waar het werkbewijs te halen is (het stadsloket) en Tessa verwijst niet meer naar een onuitgelegde complimentenladder; de opening duurt een seconde langer aan het eind zodat de Escapade zichtbaar wegrijdt, en een stilstaand shot van 11,8 s is een trage camerabeweging; Oma Trijntje krijgt in het recept een korte reactie van Tammo tussen haar lange beurten; in het hoofdmenu heet de keuze bij Samen spelen "Kies in welke wereld de anderen meespelen"; de tip bij de ballonrit is korter en toetsen staan als pictogram (binnenvaart-rollen, slaan); H11 tot en met H16 hebben een kort doel in de doelbalk; Hilbrand, Eppo, mevrouw De Vries-Jansen en Jaap Roorda hebben een gezicht in het spel. Samen spelen: alleen beeld en tekst, geen voortgang, beloning of snapshot geraakt; iedereen ziet het op het eigen scherm.
- Verhaal, begrijpelijkheid (koude lezer, docs/verhaal/KOUDE-LEZER-28-11.md): een lezer zonder voorkennis liep het hele script door en 23 kleine herstellen zijn doorgevoerd. Het Loket levert in het begin alleen het werkbewijs (de inschrijving voor de Snackprijs opent later), de brieven staan op naam van Wierenga en Mulder en noemen Jelles Verordening Eerste Aanvraag, "plakjes", het Ontzet, de pompeblêden, de complimentenladder en het Beleg van Bourtange worden in de scène zelf uitgelegd, Oma Trijntje is niet meer "je oma" voor Tammo, Jelle heeft geen onbekende moeder meer (zijn bank wil omzet), het horloge van Tammo's opa is gepand in plaats van verkocht, de bal ligt voor de kraak nog onder het doek, Beppe zet hen "naast elkaar", op het perron in Veendam staat waarheen Tessa gaat en Klaas verwijst niet meer naar een zandplaat die nog moet komen. Aangepaste regels zijn tekst met ondertitel tot de volgende opnameronde (docs/verhaal/TTS-NIEUW-28-11.md). Samen spelen: alleen tekstwijzigingen in bestaande verhaalscènes; het verhaal blijft per speler lokaal (eigen voortgang, #429), niemand krijgt voortgang of beloning voor een ander en een gast die later aansluit speelt ze op de eigen stand.
- Verhaal, hoofdstuk 4 tot en met 6 (het eerste Noorden, het erf en het veld, #1382 #1373 #1374): de trein naar Warffum, Geesjes eieren, het land achter de pastorie, de bus naar Zoutkamp, een dag op het water en het bezoek aan hoeve Zeldenrust staan nu bij elkaar; daarna volgen de koffie bij Tessa's ouders, de trekker-limo op de wierde, de bietenoogst en de voetbalaanloop (schoenen, training in Veendam, de eerste wedstrijd). Nieuw: de stadsomroeper leest in Warffum een besluit voor ("het Warffum-gebied wordt in beheer genomen", ondertekend door J. Terpstra in viervoud), Tante Aaltje zet twee stoelen op de dijk ("We zijn collega's." "Natuurlijk.") terwijl Beppe Tammo opbelt, een mand soep van Beppe staat voor de deur in Paddepoel (Tammo geeft Tessa de sleutel van de Escapade), De Hoekers mogen geen bord langs de weg ophangen (de omroeper, een bordvergunning die op een bord wacht) en in Veendam ontmoet Tessa haar oude keeper Femke. In de trekker-limo leunt Jelle nu zelf uit het raam met zijn brief; hij komt niet meer uit de auto en praat niet meer over het museum of de bal. Nieuwe regels zijn stil (tekst met ondertitel) tot de volgende opnameronde. Samen spelen: het verhaal is per speler; de scènes spelen lokaal bij elke speler op diens eigen voortgang (de plekken staan gewoon in de wereld van wie het spel opende), niemand krijgt voortgang of beloning voor een ander, en een gast die later aansluit speelt ze op de eigen stand.
- Savegames: een bestaande savegame raakt niets kwijt en loopt nooit vast. Wat hij al deed blijft gedaan; een verplaatste activiteit die hij nog voor zich had (de bus naar Zoutkamp, het water, het land achter de pastorie, de voetbalaanloop) speelt hij nog, een die hij al voorbij was telt als gedaan (zonder beloning, kosten of vlag). De koffie bij Tessa's ouders telt voor een save voorbij de trekker-limo als gedaan. De dag van de trekker-limo is donderdag (de dagen lopen niet terug); een heel oude (v:1) save die bij de bus naar Zoutkamp stond, krijgt het bord van De Hoekers en de bezorgrondjes nu vóór de kustmissie te spelen.
- Verhaal, hoofdstuk 7 tot en met 10 (de dienst, het water, de lucht en de stad reageert, #1375 #1376 #1377 #1371 #1372 #1385 #1386): de bestaande stappen staan nu in de volgorde van de hoofdstuklijn (bezorgrit, bus, rooster en trein; de kade en de rubberboot; de traumaheli, het graan en de ballon; de dubbele date, de nacht op de dijk, de flat en het Euroborg-feest) en er zijn vijf korte scènes bij: Jelle plakt een bord TIJDELIJKE WIJZIGING bij de halte in Winsum (Mevrouw Wassink telt de meters), Klaas leert stuurboord en bakboord in de rubberboot (na de zandplaat van M11) terwijl Jelle de aanlegplaats weigert en Klaas een rood-blauw touwtje om Tessa's pols knoopt, samen een lamp ophangen in de kale flat, de openingswedstrijd in de Euroborg onder Jelles bord Us Mem Snacks en de eerste bestelling van Sander (veertig eierballen, een pre-order). De bezorgrit bij Bedum laat Tammo een vat vet en een zak mosterd afleveren zonder te weten waarvoor. Tammo en Tessa weten nog niet wat ze willen; anderen zien het al, zonder ruzie en zonder bekentenis.
- Savegames: een bestaande savegame raakt niets kwijt en loopt nooit vast (scripts/storymigratie_h7h10_test.mjs, elke oude stand doorgespeeld). Wat hij al deed blijft gedaan; een activiteit die hij nog voor zich had speelt hij nog; de nieuwe stappen tellen als gedaan voor een savegame die verder is. De kermisrit (A2) blijft bij zijn oude plek zodat het tussenstuk van oude v:1-savegames gelijk blijft.
- Samen spelen (H7 tot en met H10): verhaalstappen zijn per speler (eigen voortgang, #429); de wereld blijft van wie het spel opende, een gast speelt de scènes in zijn eigen spel, een speler die later aansluit slaat ze over als zijn eigen voortgang al verder is, er is geen beloning en geen voortgang voor een ander en niemand blokkeert een ander. Dekking: scripts/storymigratie_h7h10_test.mjs en scripts/multiplayerstorysteps_test.mjs.
- Thuis: de privégarage is gecontroleerd op de melding "de flat gaat door de garage heen, je kunt niet de garage inrijden" (oude versie 0.66.0, poort 5,3 m). Op de huidige versie staat de gevel van de flat 1,5 m naast de poort en rijden de Escapade, een hatchback en een bestelbus zonder haperen in en uit; een test (home_poort_flat_test) bewaakt dat de gevel de poort nooit insluit en dat elk voertuig dat thuis kan staan erdoor past. Samen spelen: de wereld en dus de poort zijn van wie het spel opende; elke speler heeft een eigen thuis, de poort van een gast staat zoals die van wie het spel opende (zetGaragePoortVanHost) en niets verandert voor gasten.
- Hoofdmenu: Instellingen opent nu echt. Het venster lag eerder onder het hoofdmenu en was onzichtbaar, waardoor het leek alsof er niets gebeurde. Escape, de pijltjes en Q en E werken er nu ook, en Escape brengt je terug in het hoofdmenu op Instellingen. In de rail staat alleen nog Instellingen: het onderdeel Spel gaf vóór de start een leeg paneel en een fout. Samen spelen: geen verandering (dit is lokaal, vóór het spel begint).
- Lucht: de ballon is een eigen verhaalstuk. Op zondagochtend leert Gerlof Hamminga, ballonvaarder op de weide naast het vliegveld van Eelde, je dat je een ballon niet stuurt: de brander kiest de hoogte, de wind kiest de richting. Daarna hangt Jelle boven de Dollard met zijn ballon te zwaaien en staat er een schaap op de landingsplek, net als Tammo iets wil zeggen. Nieuwe verhaalstappen L1 en L2 in hoofdstuk 9 voor wie voorbij de kermisrit is.
- Lucht: je kunt in een ballon stappen en meevaren. Bij de weide naast Eelde, de Dollarddijk bij Termunten en grote open velden staat een mand klaar; E zet je erin, spatie is de brander (stijgen), shift de klep (dalen), de wind voert je mee en E stapt uit zodra je op de grond staat, behalve op het water. Een zachte, hoge en lange vlucht betaalt loon en punten in Lucht. Tammo en Tessa staan in de mand en de camera hangt erachter.
- Lucht: elk niveau omhoog toont een kort verhaalmoment met Dijkstra, Roelfien of Gerlof, eenmaal per speler en pas als het rustig is. De Dienstkaart in het Loopbanen-scherm legt Lucht uit; wie de loopbaan opent zonder de verhaalstappen te spelen hoort in twee regels wie Gerlof is.
- Lucht: de ballonplek bij de Dollard lag op het luchtpunt van het heli-rooster, buiten de kaart; hij staat nu op de dijk bij Termunten. De landing bij Lauwersoog en de kade van de Eemshaven zijn op de echte kaart gecontroleerd (droog, ruimte voor de rotor).
- Samen spelen (lucht): een gast zit in de heli of de ballon als passagier, nooit als piloot, en krijgt zijn eigen loon en punten; uitstappen alleen op de grond; valt de piloot weg in de lucht, dan blijft de gast aan boord en landt de ballon zacht. De verhaalstappen, de terugblik en de rangmomenten zijn per speler en lokaal. De gast ziet de ballon nog niet in zijn eigen beeld.
- Verhaal, het eerste uur en de eerste uren (hoofdstuk 1 tot en met 3, #1368 #1369 #1370): een nieuw spel begint met de opening, een korte wandeling langs de Vismarkt (een radiospotje van Us Mem Snacks en een bord "Vrije standplaats", Tessa zou daar wel willen staan), dan Berends bakkie, een klus voor Sjabbe en de soep bij Beppe, die voor het eerst "Jim binne freonen" zegt en Tammo een stiekeme hint geeft; de nacht met de friet (Half drie) sluit het uur af, met de eerste regel van "Wat weten we?" (ze willen elkaar niet kwijt) en een pot mosterd van Oma als eerste zaadje van het recept. Hoofdstuk 2, de straat: Veldkamp en zijn duif, Sander Poelman met zijn scooters op de stoep, de eerste brief van J. Terpstra (voorzitter van de Commissie Standplaatsen Noord), een bon van Hoofdagent Wolthuis, pinnen, een eerste taxironde en het Loket, waar Jelle zelf het werkbewijs stempelt ("Bezwaar: zes weken. Helaas drie dagen."). Hoofdstuk 3: de stadsomroeper op de Grote Markt, Bert en zijn duiven op het dak bij het station, de fietsrace, een middag op het terras, een terugblik naar de Kiezelweek van vijf jaar geleden (Tammo ontdekt dat de "Oma van de straat" Tessa's oma is) en de avond bij Oma Trijntje, die 1953 en de Snackprijs uitlegt. De nieuwe regels zijn tekst met ondertitel tot de volgende stemronde (docs/verhaal/TTS-NIEUW-28-11.md). Het museum (Kieken van boven en de kraak) volgt voorlopig nog direct na hoofdstuk 3 en verhuist later naar hoofdstuk 12; het Loket schrijft nog in voor de Snackprijs (dat gaat later naar hoofdstuk 11).
- Savegames: een bestaande savegame raakt niets kwijt en loopt nooit vast. Wat hij al deed blijft gedaan; een activiteit die hij nog voor zich had (de klus, de soep, Half drie, het terras, de avond bij Oma) speelt hij nog, ook al staat die in de nieuwe volgorde eerder; een activiteit die hij al voorbij was telt als gedaan, zonder beloning, kosten of vlag. De zes nieuwe stappen zijn toegevoegde stappen zonder beloning. Samen spelen: het verhaal is per speler; een gast speelt zijn eigen eerste uur (de scènes zijn lokaal, zonder de verhaalgesprekken van een ander), de nieuwe plekken (Vismarkt, dak bij het station, politiebureau, Academiegebouw) zijn gewone plekken in de wereld van wie het spel opende, en wie later aansluit krijgt de recap en de naamkaarten op de eigen voortgang.
- Overgangsscène O1 (het kaartje van de Kiezelweek, Beppe aan de telefoon) speelt nu na Berends bakkie in plaats van na het pinnen, zodat Beppe is aangekondigd voor de soep; O2 (Rikus belt) speelt na de fietsrace en zegt "sinds de Kiezelweek" in plaats van "vijf jaar".
- Samen spelen (loopbanen): een speler kan medespelers uitnodigen in de eigen club of op het eigen erf ("Meedoen in mijn club?", J of N; geen antwoord is nee). Samen werken geeft een teambonus van 15% per extra meewerkende mens (hooguit drie) als nieuw geld, zonder dat iemand eigen geld inlegt of dat de eigenaar iets van de eigen opbrengst kwijtraakt; bij een club gaat 40% naar de gedeelde clubkas en de rest naar de meewerkenden naar rato van hun inzet, op de cent. Wie later aansluit doet vanaf de volgende ronde mee; wie wegvalt houdt wat hij kreeg. Rang, geziene momenten en geld blijven bij elke speler apart, ook na een hostwissel. Nog niet gekoppeld aan het clubhuis en het erf in de wereld en niet met twee echte spelers bekeken (#1380).
- Vervoer: de chauffeur valt weg. Nieuwe verhaalstappen in hoofdstuk 7: je rijdt mee in de laatste bus naar Winsum met chauffeur Dries Oltmans (zijn koffiekan, mevrouw Wassink die vraagt of jullie al getrouwd zijn), de volgende ochtend belt Annemarie van de centrale dat Dries met zijn rug op de bank ligt en neemt Tammo zijn dienst over (Tessa doet het rooster), en op perron 1 laat stationschef Jochem Luiken zien hoe je een trein rijdt. De stappen zijn zonder beloning; een oud opgeslagen spel speelt ze mee als het nog voor het invoegpunt staat en slaat ze over als het er voorbij is. De scènes hebben nog geen stem: ze lezen als ondertitel tot de volgende opnameronde.
- Vervoer: elk niveau omhoog bij bus, taxi en trein toont een kort verhaalmoment (Annemarie, mevrouw Wassink, Dries en Jochem), eenmaal per speler en pas als het rustig is. Wie vervoer opent zonder de verhaalstappen te spelen (via het Loopbanen-scherm, of een gast) hoort eerst in twee regels wie Dries is en wat er gebeurde. Het Loopbanen-scherm toont bij bus, taxi en trein de Dienstkaart: de kernlus (kies een dienst, rij hem op tijd, haal loon en punten, stijg in rang) en wat je rang nu is en straks wordt.
- Vervoer: het bedrijf heet Noorderspoor, ook bij de buslijndienst en op het bestemmingsbord (eerder Hunzedal). De lijn die langs Winsum rijdt heet voortaan Lijn van Dries.
- Samen spelen (vervoer): de verhaalstappen, de terugblik en de rangmomenten zijn per speler en lokaal; wie omhoog gaat ziet zijn eigen moment, niemand krijgt het geld of de punten van een ander, en bij wegvallen of later aansluiten is er niets te herstellen (het moment speelt bij de eigen volgende stijging). De bus en de trein blijven die van de bestaande dienst: elk eigen dienst, een gast rijdt mee (coopbus, cooptrein) en stapt niet halverwege een dienst in als bestuurder.

- Snackwagen: een nog dichte snackwagen verklapt niets meer. De hint noemt geen wagen, personage of plek, en de fasehints in het wagenscherm ook niet; je leest alleen dat dit onderdeel later in het verhaal opengaat (#1378). Samen spelen: tekst, voor iedereen hetzelfde.
- Snackwagen: je bedrijf heeft nu zes rangen (Beginnend bakker, Standplaatshouder, Wagenbaas, Eierbalmeester, Teambaas, Baas van het Snackimperium), afgeleid uit wat je opbouwde (vergunning, verkoop, het recept, een team, vijf wagens en een overname). Elke rang omhoog geeft een kaartje en een kort gesprek via de rangmomenten; het wagenscherm toont je rang en wat de volgende vraagt. Een oude save krijgt zijn rang stil afgeleid. Samen spelen: de rang staat in je eigen snackbedrijf (per speler); het gesprek speelt alleen op je eigen scherm en niemand anders krijgt er geld of voortgang van (#1378).
- Snackwagen: het recept van 1953 staat als product op je menu (Oma Trijntjes eierbal, het hart van de wagen met een eigen aantrekkingskracht) zodra het verhaal het je geeft, en De Gerda (de eierbal van Mem, die in 1953 net niet won) komt er als tweede recept bij na de erkenning in het verhaal. Met allebei op de kaart trekt de wagen nog iets meer klanten; ook je medewerkers-wagens verkopen het recept. Samen spelen: de recepten zijn per speler (in je eigen snackbedrijf); wie bij een ander meewerkt verandert diens recepten niet (#1378).
- Snackwagen: aardappelen (friet) en graan (de eierballen van de recepten) van het erf van je boerderij vervangen inkoop. Je haalt ze in het paneel Rang en voorraad van het erf in de wagen (via de gedeelde levering van je boerderij, hoogstens 2.000 kg per goed); ze gaan op naarmate je verkoopt. De goederen gaan eerst van het erf af en komen daarna in de wagen; mislukt het bewaren, dan gaat alles terug, zodat er nooit oogst dubbel of kwijt is. Een oudere opslag in de wagen wordt bij het laden bij de voorraad opgeteld. Samen spelen: je eigen boerderij en je eigen wagen; een gast die bij jou meewerkt gebruikt jouw voorraad niet (#1378).
- Loopbaan: bij een nieuw niveau kan een loopbaan nu een kort verhaalmoment tonen (een gesprekje, een kaart met een personage of een scène), eenmaal per speler en pas als het rustig is; nog zonder inhoud, de loopbanen vullen het per rang. Samen spelen: lokaal per speler; een gast speelt zijn eigen moment bij zijn eigen niveau, er gaat niets over het netwerk en wie wegvalt of later aansluit mist niets (R1, B1, docs/RANKMOMENTS.md).
- Voetbal: het verhaal van de carrière heeft verhaaldata: de dorpsclub De Hoekers in Warffum (daar begint een nieuwe carrière nu, op het Hogeland), de topclub De Noorderlichters in de Euroborg (in de plaats van De Domtorenaars), de bijfiguren (de voorzitter, de trainer, de rivaal, de scout, de bakker en de manager van de Euroborg), zes rangen en de invalbeurt als aanleiding. Per rang komt een stil appje en Jelle stuurt vanaf seizoen 2 één brief per seizoen. Samen spelen: alles staat per speler in het eigen profiel; een gast die zijn eigen carrière start begint zelf bij De Hoekers en niets verandert voor de rest van de groep.
- Ballon (datalaag, nog niet in beeld, #1377): het vliegmodel van een heteluchtballon (branden is stijgen, de wind voert je mee, je kiest alleen je hoogte) en de ballon als voertuig bij een lanceerplek of de Dollard, met plaats voor een piloot en een passagier. Samen spelen: de brander bedient wie het spel opende, een gast zit mee als passagier en krijgt zijn eigen loon en punten; uitstappen kan alleen op de grond, valt de piloot in de lucht weg dan blijft de gast aan boord en landt de ballon zacht, wie later aansluit stapt na de landing in.
- Water: een schipper valt weg (#1376). Nieuwe verhaalstappen na de dag in Zoutkamp: Wiebe Hazenberg ligt na een struikelpartij over zijn eigen megafoon met zijn heup thuis en Noor, de gids-student, staat met veertig toeristen op de steiger; Tammo vaart de rondvaartboot en Tessa vertelt de stad. Daarna geeft Lammert Veenstra je een week De Drie Zusters, een binnenvaartschip van Noorderspoor Water, en bij de sluis bij Zoutkamp leer je van Dina dat wachten het spel is, terwijl de loods van Lauwersoog meeluistert. Een spel dat al verder is speelt deze stappen niet meer; wie ze niet speelde hoort een korte terugblik bij het openen van het vak Water.
- Water: De Drie Zusters is nu een baan van het vak Water (het provinciespoor, vanaf Kapitein; het stadsspoor, Dekhulp tot Schipper, is de rondvaart). Elke overtocht is een contract met lading (bieten, graan, aardappelen, uien, zand of kisten), een klant aan de kade, een tarief per kilometer en een laad- en lostijd; brandstof en kadegeld gaan van het loon af en een schone overtocht geeft fooi. Het eerste Loopbanen-scherm van water toont per spoor wat je doet en wat de volgende rang geeft.
- Water: elk niveau omhoog bij het vak Water toont een kort verhaalmoment (Noor, Wiebe, Lammert, Tjalling, Dina en de loods), eenmaal per speler en pas als het rustig is.
- Samen spelen (water): een gast vaart mee als bemanning op De Drie Zusters, na een Meedoen? J of N. Aan de kade helpt E bij het laden en lossen (dekhulp), tijdens het varen vertelt E iets (gids, één keer per overtocht, extra fooi voor iedereen). Elke deelnemer krijgt het volle loon per overtocht in zijn eigen portemonnee en loopbaan, zonder delen of dubbel. Is wie het spel opende even van het roer, dan ligt het schip voor anker: de overtocht staat stil en niets mislukt. Valt een gast weg, dan verliest niemand iets; wie later komt kijkt mee tot de volgende baan. De verhaalstappen, de terugblik en de rangmomenten zijn per speler en lokaal.
- Boerderij: de hoeve Zeldenrust tussen Warffum en Usquert bestaat als schenking (Oom Hindrik de Jong gaat naar Huize Waddenzicht en schenkt de hoeve, Tante Aaltje zet de akte klaar): een erf met schuur en silo, een akker en een weide. De schenking voegt alleen toe en laat je eigen boerderij, kasboek en opslag zoals ze zijn; je kunt haar niet kopen, huren of verkopen. Het verhaal laat de schenking vallen in de akte bij de notaris (zie hieronder). Samen spelen: per speler en lokaal; een gast zonder schenking boert gewoon op De Zonnehoek (#1373)
- Verhaal, de boer (#1373): het bezoek aan hoeve Zeldenrust bij Warffum is herschreven tot een echte kennismaking (Oom Hindrik de Jong stelt zich voor, wijst naar de dijk, geeft Tessa de koeienbel en gaat met een zwaai naar Huize Waddenzicht; hij overlijdt niet; Tante Aaltje komt in beeld). Daarna volgt de akte bij de notaris (nieuwe scène N5.2): de hoeve wordt een schenking aan Tammo en Tessa en komt, zodra de scène klaar of overgeslagen is, echt in je Boerderij-menu: erf, akker, weide en een kudde van twaalf koeien (veertig passen niet op vijf hectare). Een oude save die al voorbij het bezoek is, krijgt de akte op het eerstvolgende rustige moment. Samen spelen: de schenking is per speler en lokaal; tijdens een sessie of voor een meespeler wordt de hoeve stil bijgeschreven met één regel. Een gast of speler zonder de schenking boert gewoon op De Zonnehoek, de hoeve is voor een gast niet zichtbaar in de wereld van wie het spel opende. Wie wegvalt, verliest niets (de vlag staat pas na het bijschrijven); wie later aansluit krijgt de akte bij zijn eigen volgende rustige moment. Nog niet in beeld bekeken
- Boer, rangen (#1373): elk niveau van Landbouw heeft een kort verhaalmoment (Ypie Boekema de buurboer, Lutje de melkrijder, mevrouw Hofstra van de coöperatie, Jorrit Tilma de loonwerker) en opent iets: vanaf Zaaier koop of huur je de eerste percelen, vanaf Trekkerrijder de grote trekker en de balenpers, vanaf Loonwerker de maaidorser, vanaf Akkerbouwer de grote erven, en de Bietenbaron krijgt een wekelijkse Bietencampagne. Een dichte koop zegt waarom (de rang en de titel) en het scherm toont de volgende rang. Dit geldt alleen voor wie de hoeve kreeg en alleen voor kopen of huren; wat je al hebt, blijft van jou. Samen spelen: de rang is per speler
- Boer, de grond en het vee (#1373): drie verschillende gewassen achter elkaar op een perceel geven 5% meer opbrengst en vermoeien de grond maar half zo veel; de veldkaart toont de vruchtbaarheid en een advies. De kudde van de hoeve kun je elke speldag voeren en melken (een kleine klus: melken telt als de melkrobot, voeren geeft 5% meer, en je krijgt ervaring in Landbouw; het hoeft niet). Vanaf Trekkerrijder opent de Hofwinkel Hoeve Zeldenrust (150 kg per speldag, 30% boven de markt) en het Gewas-tabblad toont de veilingdag. Samen spelen: het vee, de klus en de winkel zijn van de speler zelf en een gast ziet ze niet
- Snackwagen: aardappelen van je eigen erf kun je naar je wagen brengen; ze gaan eerst op als de friet verkocht wordt en scheelt inkoop. Dit gaat in één stap over de boerderij en de wagen, zonder dat het spel iets dubbel telt of kwijtraakt als het tussendoor stopt (nog zonder knop in het scherm). Samen spelen: per speler, een gast gebruikt zijn eigen boerderij en wagen en nooit de goederen van wie het spel opende; handel tussen spelers volgt later (#1379)
- Verhaalpoort: de hint van de gesloten boerderij noemt geen naam meer die je nog niet kent (Beppe zegt dat een boerderij van jezelf later via de familie komt)
- Voetbal: het verhaal van de carrière heeft verhaaldata: de dorpsclub De Hoekers in Warffum (daar begint een nieuwe carrière nu, op het Hogeland), de topclub De Noorderlichters in de Euroborg (in de plaats van De Domtorenaars), de bijfiguren (de voorzitter, de trainer, de verslaggever, de keeper, de scout en de bakker), zes rangen en de invalbeurt als aanleiding. Per rang komt een stil appje en Jelle stuurt vanaf seizoen 2 één brief per seizoen. Samen spelen: alles staat per speler in het eigen profiel; een gast die zijn eigen carrière start begint zelf bij De Hoekers en niets verandert voor de rest van de groep.
- Voetbal: een nieuwe carrière bij De Hoekers begint met de invalbeurt, een scène in drie delen: een trainingsavond waar je de voorzitter Albert Teuben en de trainer Eppo Rozema leert kennen, de zondag waarop de linksbuiten eruit ligt en Tessa invalt, en het clubhuis met het bord (haar naam in potlood) en de eerste wedstrijdfoto. Daarna volgt de eerste training. De scène is overslaanbaar en speelt eenmaal per speler. Samen spelen: de scène is van wie de carrière start; wie de carrière start stuurt hem als data naar de gasten, een gast die hem mist krijgt alleen de terugblik van Albert; er is geen geld of voortgang voor een ander (#1374, V2). Niet in beeld bekeken: camera, licht en de nieuwe voorzitter-acteur.
- Voetbal: elke rang van de carrière heeft nu een verhaalmoment: bij een stijging in rang (debuut, selectie, doorbraak, kapitein, de Euroborg) volgt een korte ondertitelpraat met de figuren van die rang (de verslaggever en de keeper, de trainer en de voorzitter, de scout van De Stadjers, de bakker Jaap Roorda), eenmaal per speler en pas als het rustig is. Een oude carrière krijgt de momenten van lagere rangen niet achteraf. Samen spelen: lokaal per speler, in het eigen profiel; niets over het netwerk en niemand mist iets door wegvallen of later aansluiten (#1374, V3).
- Verhaal: het doorlopende stappenplan van hoofdstuk 1 tot en met 16 (plus de nazomer) staat als gegevens klaar, met per stap het gebied, het doel, wat de speler dan weet en één nieuw bijfiguur, en met per bestaande missie het besluit (behouden, herschrijven of verplaatsen). Het huidige verhaal speelt nog hetzelfde en savegames veranderen niet. Samen spelen: het is van wie het spel opende; voortgang en beloning zijn per speler; een gast speelt mee zonder de verhaalgesprekken van een ander (#1359, #1360).
- De stad reageert langzaam en aangekondigd (datalaag, nog niet in beeld): elke verandering (een bankje, een poster, een bordje, een taxistandplaats met je naam) wordt eerst aangekondigd door een kaartje, krantje, bericht of bord en pas bij de volgende dagwissel of reis zichtbaar; niets verdwijnt ooit weer. Ook de vier thuisstanden (kale flat, opgeknapt, een groter huis dat nooit verplicht is, thuis als verzameling) hangen eraan; de eerste stap is nog data, de bouw in beeld volgt. De stand staat per speler in de savegame (veld `stad`, een oude savegame laadt gewoon leeg). Samen spelen: de stand is van de speler zelf; de wereld blijft van wie het spel opende, een gast krijgt eigen aankondigingen en toont zijn verandering lokaal als herinnering, niet als wereldwijziging; wie wegvalt en later aansluit houdt zijn eigen stand, zonder dubbele aankondiging (#1371, #1372)

- Personages: Oma Trijntje is Tessa's oma (Pa's moeder) en voor Tammo de buurvrouw, "Oma van de straat"; Beppe blijft Tammo's oma. De personagekaarten (Verhaal > Personages) volgen dat, en er zijn kaarten bij voor de nieuwe figuren uit de verhaalbijbel (onder andere Sander Poelman, Hayo Prins, Meester Eppo, Dries, de drie agenten). Femke is de keeper en vriendin van Tessa. Samen spelen: alleen kaarttekst; voor elke speler gelijk, geen voortgang of beloning, niets te synchroniseren.
- De speler ziet geen datum meer: geen dagregel in het HUD, geen datum op de deelkaarten, in het pauzemenu, bij foto's of in de agenda (die zegt nu, vandaag, morgen of binnenkort), en geen aftelling naar het Ontzet. De zomerkalender loopt intern door voor licht, zon en evenementen. Samen spelen: de interne tijd blijft gedeeld, er is niets zichtbaars meer om te synchroniseren (#1396).
- Verhaalpoort: een wereld kan nu op een bepaalde verhaalstap opengaan in plaats van aan het begin van een akte (voor het doorlopende verhaal); de bestaande werelden en alle oude saves blijven precies zoals ze waren. Samen spelen: de poort is per speler en lokaal, een gast ziet zijn eigen stand (#1131).
- Slaan: geen popup meer bij een voorbijganger in het bereik; een muisklik (of de controllerknop) volstaat. "Klik om te slaan" staat alleen nog als kleine eerste-keer-hint in de besturingshulp (#1355).
- Politie: alleen een echte treffer telt als misdrijf. Zwaaien in de lucht, tegen een muur of tegen je eigen auto geeft geen sterren en geen getuigen meer, ook niet als een voorbijganger op dat moment door iets anders gewond raakt. Een treffer op een voorbijganger of agent blijft strafbaar; je eigen auto sla je niet meer kapot (#1356).
- Samen spelen: de zwaai of treffer van een gast telt voor zijn eigen gezocht-niveau, niet meer voor dat van wie het spel opende; een speler op passief kan niet geraakt worden en PvP-treffers tussen spelers geven geen sterren (#1356).
- Neergeslagen, geschoten, weggeblazen of overreden worden valt een mens nu echt om en staat weer op: het lichaam volgt de ragdoll op de nieuwe mensen (voorheen bleef het bovenlijf rechtop in de grond staan), met een zachte overgang terug naar lopen en staan. Samen spelen: het lijf wordt lokaal uit positie en botsing berekend, een gast ziet hetzelfde als eerder.
- Tammo en andere mannen met kort haar hebben geen staart meer: het hoofd met de paardenstaart uit het pack wordt alleen nog gekozen voor wie dat kapsel wil. Samen spelen: de keuze volgt uit het kapsel in de kledingcode, een gast ziet hetzelfde.
- Tessa heeft weer echt lang haar: een gordijn tot halverwege de rug dat met hoofd, nek en rug meebeweegt, ook onder een pet en op afstand. Dit geldt voor elk lang kapsel. Samen spelen: het kapsel zit in de kledingcode, een gast ziet hetzelfde.
- Paardenstaart, vlecht, twee staartjes en knot zijn terug op de nieuwe mensen (ook op afstand en in scenes), ook onder een pet. Samen spelen: het kapsel zit in de kledingcode, een gast ziet hetzelfde.
- Openingsfilmpje: de werkboot die een fiets uit de gracht vist, stond op de kade en was onzichtbaar (de camera filmde een lege weg); nu ligt de sloep met de opgeviste fiets in het water. Bij Samen spelen speelt ieder de opening lokaal in zijn eigen spel, dat verandert niet.
- Rakelings geldt alleen nog voor rijdend verkeer: een auto die langs de weg geparkeerd staat (of stilstaat) geeft geen bonus meer. Bij Samen spelen geldt dit voor ieders eigen rit.
- Thuis (de flat): de muren staan op een gewone plafondhoogte van 2,5 m en de camera blijft erboven, dus het voelt niet meer laag en leeg. Het grote donkere vlak naast de flat (de daken van de buren) is nu gesloten buurflats in baksteen. Er is een echt balkon buiten de glasgevel, met balustrade, schuifdeur, stoelen, tafeltje en plant. De voordeur van de flat is een rode deur in een wit kozijn met huisnummer, bel en lamp, en de voordeur van de toren heeft een groen kozijn, nummerbord, bel en lamp. Samen spelen: elke speler heeft een eigen flat, dit is alleen uiterlijk.
- Thuis: de Fjord Escapade kan weer uit de privégarage. De poort liep precies tot de zijkant van zijn vak, waardoor hij met zijn zijkant tegen de poortstijl bleef steken. De poort is nu breder (7,1 m). Samen spelen: de garage en de poort zijn van de wereld van wie het spel opende, voor iedereen gelijk.
- Thuis: Eierbal pakken doet nu iets zichtbaars. Je ziet hoeveel gezondheid en pantser je erbij krijgt. Zit je gezondheid al vol, dan staat er waarom er niets gebeurt (en kost dat niets), en bij de wachttijd staat hoeveel seconden nog. Samen spelen: de eierbal is lokaal, iedereen eet uit de eigen vriezer.
- Het verhoogde spoor (viaduct) bij de Moesstraat loopt nu door: het dek hield 100 m voorbij de straat op en het spoor zakte naar maaiveld om verderop weer te stijgen. Een kuil korter dan 600 m tussen twee dekken wordt nu opgevuld tot een doorlopend dek met pijlers, tenzij er een perron, overweg, weg op maaiveld of gebouw in de weg zit. Het viaduct naar het Hoofdstation en bij de Hereweg blijft zoals het was (perron en aanloop op maaiveld) (#1339).
- Treinen rijden niet meer met duizend meter per seconde: de spelklok loopt 60 keer sneller dan de wereld en het rooster rekende in spelseconden. Een trein staat nog precies op zijn perron tussen aankomst en vertrek (het bord klopt), maar rijdt alleen kort na zijn vertrek en voor zijn aankomst, met een echte optrek- en remcurve (nooit boven 22 m/s), en is daartussen niet in de wereld. Op het open spoor rijden daarnaast ambient treinen op echte tijd (hooguit 26 m/s, optrekken en afremmen, een halte van 30 tot 60 seconden), alleen binnen 800 m van jou. Samen spelen: de ambient treinen volgen uit lijn, seed en de gezamenlijke klok, dus er gaat niets over het netwerk; iedereen rekent de treinen uit dezelfde gezamenlijke klok uit, dus gasten zien dezelfde treinen als wie het spel opende (#1339, #1348).
- Station: het vertrekbord is kleiner (drie treinen) en vervaagt zodra je loopt of rijdt; het komt terug als je stilstaat. Het bord is lokaal bij elke speler (#1345).
- Station Noord: de drempel over de Kastanjelaan is weg. Een oud perronkit (een plaat van 0,9 m op de grond) lag onder het hoge perron dwars over de weg; waar een echt perron staat of een plaat over een weg loopt, komt het kit niet meer (#1346).
- Stations: het perron van een landhalte volgt het spoor in een bocht en stopt bij het eindstation (de rechte plaat lag bij Winsum en Hoogezand tot 7 m naast het spoor, bij Sauwerd dwars op een tweede spoor). Een audit controleert van alle stations de perronvloer, de hoogte en de afstand tot het spoor (#1348).
- Auto's, bestelbussen, tractoren en fietsen hebben van dichtbij weer banden: na een voertuig op afstand tekende het spel de wielen niet meer (#1340, #1337).
- Op je eigen fiets trappen de voeten en de pedalen nu vooruit in plaats van achteruit, en achteruit rollen draait ze terug (#1336).
- Fietsers in het verkeer en op straat trappen weer: hun benen volgen de pedalen die met de wielen meedraaien (#1337). Samen spelen: wat een speler ziet is lokaal per speler, de fietsers van anderen volgen de snelheid van hun fiets in het eigen spel, zonder extra bericht.
- De limousine achter de trekker van Jelle heeft grotere wielen (38 cm in plaats van 34 cm) die onder de wielkast uitkomen, zodat de zwarte auto in de cinematic niet meer lijkt te zweven; ook de wielen van auto's van dichtbij blijven zichtbaar (wielinstancing erfde het verbergen op afstand, #1340). Samen spelen: alleen beeld, elke speler ziet het op het eigen scherm; geen voortgang of snapshot geraakt (#1201, #1340).
- Samen spelen: in een heel lange sessie kreeg een voertuig geen id meer dat botste met een trein, voetganger of het missiedoel; een gast zag dan het verkeerde voertuig of een auto die ineens 'geen voertuig' was. Voertuig-id's blijven nu binnen hun eigen bereik.

- Eerste minuten: tussen het laadscherm en de openingsfilm stond even de hele HUD (kaartje, geld, doelmarkering) boven een leeg beeld; die blijft nu weg tot de film begint. De toetsenregel bij het eerste doel (WASD lopen, Shift rennen, E gebruiken) telt zijn zes seconden nu pas zodra de HUD er is, ook na een film. De rode Slaan-kaart bij een voorbijganger naast je beginplek komt pas na je eerste missie (slaan zelf werkt altijd), en het aanbod Even oefenen is korter. Een bericht van Tessa kopte nog met haar codenaam Anita; het staat nu overal als Tessa. Samen spelen: alles lokaal per speler, een gast ziet zijn eigen HUD.
- Het startbeeld bij de voordeur is netter: er staat geen steunpaal meer midden voor het Privégarage-bord (het afdak hangt aan de gevel), en het afdak, het garagedak en de daken van de buurflats zijn lichter in plaats van bijna zwart. Samen spelen: geen verschil, het is de eigen wereld van de flat voor elke speler.
- De rode schermrand na een klap kan niet meer blijven hangen als de klok even terugspringt (de rand is nu altijd binnen 0,6 seconde weg). Samen spelen: geen verschil, het is een lokale schermlaag per speler.
- Muziek onder spraak in cutscenes: zodra iemand praat zakt de muziek 16 dB (in 0,15 s) en blijft laag tot er 1,2 s stilte is, dus geen gepomp tussen twee regels. In scènes waarin vooral gepraat wordt is de muziek helemaal uit en komt na de scène zacht terug. De clue-tik van een aanwijzing valt niet meer midden in een zin maar in de stilte erna. De regie kan per scène `music: 'vol' | 'laag' | 'uit'` zetten. Samen spelen: een gast rekent dezelfde mix uit zijn eigen scène, lokaal.
- Cutscenes van het eerste halfuur (de intro's en outro's van M01 tot en met M05): wie praat staat van voren of over de schouder van de luisteraar in beeld (geen achterhoofden meer), de focus ligt niet meer op de luisteraar en de camera gaat niet meer door de bakkie, het loketscherm of andere dingen in de scène. De cutscene-camera heeft een bescherming die hem tijdens een beweging nooit door een gebouw, boom of geparkeerd voertuig laat gaan en hem van muren weghoudt (geen opengeknipte wand meer). In de verhuisdag stapt Tessa pas in nadat ze haar regel heeft uitgesproken. Samen spelen: de bescherming draait lokaal per speler op dezelfde scènedata en stuurt niets over het netwerk; de regie is data in de scènedefinitie die een gast ook speelt.
- De opening van een nieuw spel is een echte filmopening: de stad bij zonsopgang (een kraan langs de Martinitoren, een zweefvlucht over de daken, een lage dolly over de Grote Markt, de fietsers en de meeuw), dan de titelkaart "GDE Groningen: Zomer vol misdaad" met "Een zomer in Grunn. Kon minder.", en pas daarna Tammo en Tessa. Overslaan blijft met SPATIE vasthouden; één vastgehouden toets slaat hooguit de opening over (#1341). Met `?oudeopening` speel je de oude opening; valt de film uit, dan komt die vanzelf terug. De opening wordt niet meer na 150 seconden afgekapt (de zweefvlucht naar je startplek speelt nu mee), een reactie komt pas als de regel uit is en wie praat zie je van voren. Samen spelen: de opening is lokaal en voor iedereen gelijk, overslaan geldt per speler.
- Minder pop-in: een stuk wereld geldt pas als klaar voor je als ook de afbeeldingen en schaduwen, de verre gebouwen en de mensen en auto's er staan, niet alleen de gebouwen en wegen. Het laadscherm wacht daar nu op (met een maximumtijd en een nette melding). Mensen en chauffeurs verschijnen pas als hun modellen geladen zijn, dus nooit meer een tijdelijk model dat blijft. Afbeeldingen van nieuwe gebouwen gaan vooraf naar de videokaart, en bij hogere snelheid (auto, trein, helikopter) bouwt het spel verder vooruit.
- Cutscenes beginnen pas als de wereld rond alle camerastanden en acteurs klaar is. Duurt dat even, dan duikt het beeld kort naar zwart in plaats van dat je dingen ziet verschijnen. Bij Samen spelen laadt elke speler de eigen wereld; een gast wacht niet op de poort maar volgt de klok van wie het spel opende.

- Wijken en dorpen zijn minder kaal: voortuinen met hagen en lattenhekjes met een tuinpad naar de deur, kliko's in drie kleuren, fietsen bij de deur en in rijen tegen flats, plantenbakken vol zomerbloemen, kabelkasten, zone-30- en voorrangsborden, boomspiegels, afvalzuilen, hekwerk bij bedrijven, bermpalen langs landwegen, riet langs sloten en hooibalen bij erven. Alles staat per gebouw vast (bij Samen spelen zien wie het spel opende en de gast hetzelfde) en niets staat op een weg, in een huis of in het water.
- Het hoofdmenu heeft weer een levende achtergrond: een rustige vlucht rond de Martinitoren en de Grote Markt in het ochtendlicht. Eerst staat de luchtfoto er, zodra de eerste straten er zijn vervaagt die naar de stad. Het laden gaat er niet door trager en er gaat niets over het netwerk. Samen spelen (regel 28-11): dit is lokaal en van iedereen zelf; wie meespeelt ziet hem in het eigen hoofdmenu.
- Samen spelen begint nu met de keuze van een opgeslagen spel: "Kies welke wereld je host" (Nieuw spel staat vooraan), of "Kies je eigen spel" als je met een code meedoet; dat spel bewaart jouw eigen geld, voortgang en kleding. Er wordt niets overschreven: een nieuw spel krijgt een lege plek. Samen spelen (regel 28-11): van elke speler zelf, per speler (#429); zonder opgeslagen spel is Nieuw spel de keuze, ook voor een gast.
- De game staat nu op de hoofdpagina van de webversie (GitHub Pages); de marketingpagina is weggehaald. De oude link /play/ stuurt door naar de hoofdpagina.
- Voertuigen: lampen, interieur en deurgaten van voertuigen verdwijnen niet meer door een shaderfout bij het uitdoven op afstand (de fadeshader miste de afstandsvariabele voor onverlichte materialen).
- Voertuigen: bij lichte auto's (hatch, suv, stationwagen) staken donkere rechthoeken door portieren en achterspatbord en een donkere rand boven het dak uit: het interieur (dashboard, achterbank, dakhemel) lag buiten de gebogen huid. Het interieur blijft nu binnen de carrosserie.
- Quad: de berijder grijpt nu de handvatten van het stuur in plaats van met gebalde vuisten voor de borst te hangen, en zit iets verder naar voren op de zitting. Samen spelen: alles is lokaal beeld, een gast ziet hetzelfde model en dezelfde pose; geen netwerkwijziging.
- Even pinnen: je rijdt nu in een bestelbus met de pinautomaat op een aanhanger erachter (die zwenkt mee door de bocht), en de pijl bij "rij een garage in" wijst naar de deur aan de straatkant in plaats van dwars door de muur. Samen spelen: de aanhanger is beeld van het spel dat de opdracht draait; een gast ziet hem nog niet, stappen, beloning en voortgang hangen er niet van af.
- Cutscenes overslaan werkt nu met een losse druk op Spatie (de hint zegt "Spatie om over te slaan"): één druk slaat precies één scène over. Een vastgehouden toets doet niets en slaat nooit meer scènes of een missiestap over, ook niet als er een nieuwe scène begint terwijl je de toets nog vasthoudt; eerst loslaten. Zelfde regel bij het overslaan van een reis. Samen spelen: geldt voor wie het spel opende en voor de gast.

- Verhaal, hoofdstuk 11 tot en met 16 en het slot (#1380 tot en met #1387): het recept, de bal, de provincie rond, zuidwaarts, de wagen en het Ontzet staan nu in de volgorde van het verhaal, na de loopbanen. Hoofdstuk 11: het vet van Grunn en het recept van Oma Trijntje ("Wat jullie de hele zomer droegen, is mijn recept"), de eerste appjes van Mem op Tessa's telefoon (een klein geheim, geen ruzie) en de inschrijving voor de Snackprijs, die van het Loket naar hier verhuisde: Jelle stempelt hem zelf, met een kleine zucht. Het Loket in hoofdstuk 2 geeft alleen nog het werkbewijs.
- Verhaal, de bal (hoofdstuk 12): mevrouw Hoving met de Gouden Eierbal onder een doek, het plan bij Henk Pol in Haren (Tammo houdt de ladder, Tessa de plattegrond), daarna Kieken van boven en de kraak zelf, die blijft zoals hij was.
- Verhaal, hoofdstuk 13 tot en met 15: Beppe's bankje ("Zeg het niet te laat, jonge"), het perron in Veendam waar ze elkaar op één minuut missen (een kaartje van een koe, een raamgebaar, geen ruzie), Tessa die het horloge van Tammo's opa stiekem terugkoopt, Beppe's nieuwe jas en een brief van Jelle aan "de heer en mevrouw Wierenga-Mulder".
- Verhaal, het slot in drie delen: de actie (de colonne tot het bod), het feest met Jelles bureaucratische ontknoping en de stille scène. Op het Gronings Ontzet leest Hoofdagent Wolthuis Jelles eigen Verordening Eerste Aanvraag voor: de oudste aanvraag is van 1953 en staat op naam van Oma Trijntje en Mem, en bij gelijke aanvragen werken de aanvragers samen op één standplaats. Oma Trijntje zegt hardop dat Mems eierbal beter was, Jelle tekent zijn eigen verzoek tot herziening, zijn zonnebril gaat af ("Bezwaartermijn: zes weken. Helaas drie dagen") en De Gerda komt als tweede eierbal op de kaart van de wagen. Iemand roept "Kus!"; Tessa zegt "Straks." In de stille scène aan de Noorderhaven ligt het horloge in zijn pet, krijgt zij haar handschoen terug, zegt hij zijn vijf woorden en antwoordt zij "Kon veel minder."
- Beppe leeft nu tot na het slot (#1397): haar overlijden is verhuisd van na de kraak naar de nacht na het Gronings Ontzet. De bezoeken, de soep en de hints lopen tot en met hoofdstuk 15; de herinnering met het kaarsje, de foto en de lege stoel begint pas in de nazomer. Het afscheid in Oudwoude is alleen een scène (Tante Aaltje leest het briefje "Houd elkaar vast, B." voor, Oma Trijntje en Mem komen, Jelle blijft voor de kerk staan met zijn zonnebril af, Tammo en Tessa houden elkaars hand vast en Tammo zegt: "Dag, beppe."): geen speelbaar gebied en geen getoond leed.
- Aftiteling (#1387): ze rolt nu direct na de epiloog, eenmalig, met een terugblik op de grappen, de cijfers van jouw spel (speeltijd, gereden kilometers, uitgedeelde porties en meer; alleen lokaal, nooit verstuurd), een korte muzikale finale en na afloop een scène: Jelles brief op de mat (met onderaan "Kom koffie, M."). Het oude "alles gehaald"-moment is nu een kort slotbeeld. Daarna lopen de wereld en alle loopbanen door.
- Savegames: een bestaande savegame raakt niets kwijt en loopt nooit vast. De stappen van het slot (M07 tot en met M26 en de nieuwe) worden één keer gelezen in de volgorde van de vorige versie: wat de savegame al voorbij was telt als gedaan (zonder geld, ontgrendeling of mijlpaal), wat hij nog voor zich had blijft open. Een savegame die Beppe al als herinnering kende, laat haar weer leven tot het slot.
- Samen spelen (hoofdstuk 11 tot en met 16 en het slot): de nieuwe stappen en het afscheid zijn per speler en lokaal; wie het spel opende bepaalt de reisstappen met zijn eigen lichaam, een gast speelt de scènes in zijn eigen verhaal en houdt zijn eigen voortgang. Beloning en voortgang zijn per speler (#429); wie wegvalt of later aansluit speelt de stap op zijn eigen moment, en geen scène kan het verhaal blokkeren. De aftiteling, het slotbeeld en de cijfers zijn lokaal bij iedere speler; er gaat niets over het net.

## [0.66.0] - 2026-11-24

- **Let op, pre-release:** deze versie is uitgebracht zonder de volledige releasegate, met akkoord van de eigenaar (24-11). Er is geen volledige serietest, geen AI-code-review, geen stille fps-meting en geen volledige beeldregressie gedraaid. Wel gedraaid: gerichte tests per onderdeel en een Electron-rooktest.
- **Bekend:** 60 fps op Ultra is nog niet gehaald (gemeten rond 47 fps op de ontwikkelmachine). Wereldtests die de provinciedata nodig hebben, zijn niet gedraaid in de integratie. Niet in een echte sessie met meerdere spelers getest: Samen spelen (stemmen, hostwissel, wachtkamer).
- **Bekend, na de nieuwe ontwerpen:** het Spel-overzicht toont geen agenda met komende evenementen meer; in Velden vraagt vee kopen niet meer om een tweede druk en de regels "Zeker?" bij bulk en "Loon per dag" zijn weg; Q en E werken mogelijk niet meer in de segmentbalk van Velden; de laatste detailniveaus van de nieuwe voertuigen en de samenkeuze-kaarten bij Samen spelen zijn niet in een echte sessie bekeken.
- **Nog niet in beeld bekeken:** de nieuwe voertuigen en mensen in een rit of menigte op volle schermgrootte, de Kaart-tab met de nieuwe Doorgaan-knop en het controllergedrag van vasthouden.

- Samen spelen: één tabrij in Spel. Zonder sessie staat er Samen spelen; in een sessie vervangen Spelers, Uitnodigen en Sessie dat tabblad (de tweede tabrij is weg). Spelers is een tabel met een detailpaneel: Ga erheen, Spel overdragen, Gewoon of Gedempt of Geblokkeerd, en voor wie het spel opende Uit het spel zetten (met wat je verliest en wat blijft, en vasthouden). Uitnodigen toont de kamercode groot met Kopieer; Sessie toont de instellingen en hoe jullie samen kiezen. Samen spelen-regel: de tabbladen zijn van jezelf; wat je ziet komt uit de sessie, niets verandert voor een andere speler.
- Samen spelen: de verbinding staat in woorden (Goed, Matig, Slecht, Weg) met drie streepjes, ook in de Tab-lijst; geen milliseconden meer. Bij Matig of Slecht staat één zin wat het betekent en wat je kunt doen. De drempels zijn voorlopig (docs/SAMEN-VERBINDING-MEETNOTITIE.md).
- Samen spelen: de toestemming zegt in een tabel wie wat ziet (medespelers, hulpservers, postbussen, de lijst met openbare sessies, en wij: niets), in gewone woorden zonder STUN of brokers; bij de eerste keer, bij de startkeuze en bij Instellingen. Er verandert niets aan wat er naar buiten gaat.
- Voertuigen: de foodtruck (Tam & Tes) heeft de nieuwe cabine en romp van de bestelbus en een nieuwe opbouw: serveerluik met kader en planken, toonbank met rand, gestreept zonnescherm met rand en lichtsnoer, een menubord, frietzakjes, broodjes, kassa en bel, afzuigkap met schoorsteen en een gasfles; bord en eierbal blijven. Samen spelen: voor iedereen gelijk.
- Voertuigen: de bakwagen is opnieuw gebouwd: een afgeronde kantelcabine met raked voorraam, echte wielkast, deur met zijraam (echt deurgat met stoelen en dashboard erachter), grille, rechthoekige koplampen, bumper met mistlampen, opstap, handgreep, grote spiegels en dakspoiler; een chassis met tanks en assen; een afgeronde laadbak met aluminium kaders en persribben, dubbele achterdeuren met sluitstangen, onderrijbeveiliging en achterlichten; dikke wielen met velg. De deur zit nu boven de wielkast. Samen spelen: voor iedereen gelijk.
- Voertuigen: de stationwagen is opnieuw gebouwd op de Quaternius-romp van de SUV (CC0), op wagenhoogte: afgeronde carrosserie met echte deurgaten, interieur achter de open deur, dakrails met dwarsdragers, een dakspoiler met remlicht en een antenne, en dikke wielen met velg. Samen spelen: voor iedereen gelijk.
- Voertuigen: de bestelbus en de ambulance zijn opnieuw gebouwd in de vormtaal van de Quaternius-auto's: een afgeronde romp met een ronde neus, een raked voorraam met stijlen, een zijraam dat met de cabinedeur meegaat (echt deurgat met cabine, stoelen en dashboard erachter), een kap met ribben, grille met embleem, koplampen in behuizingen, bumpers die om de hoek lopen, wielkastranden, spiegels op armen, persribben en rails van de schuifdeur, achterlichten en achterruiten met kader, dikke wielen met velg en spaken. De ambulance heeft een afgeronde dakkap met airco, lichtbalk, flitsers en een verzonnen embleem (blauwe schijf met een witte ster). Samen spelen: voor wie het voertuig bestuurt of meerijdt verandert er niets; het voertuig is voor iedereen gelijk.
- Voertuigen: de modulaire mens (Quaternius) zit op fiets, bakfiets en snorscooter met de heup op het zadel, de voeten op de trappers of de vloerplaat en de handen aan de handvatten, en staat met beide handen aan het stuur van de step; man en vrouw in drie lichaamsmaten (scripts/rijpose_modulair_test.mjs). De krukken draaien mee met de voeten, en de voorvork met het voorspatbord en de lamp draaien nu mee met het stuur. Alleen beeld.
- Voertuigen: de step en de snorscooter zijn opnieuw gebouwd (vehicle_scooter.js): afgeronde panelen, een beenschild, een stuurkap met koplamp, spiegels, uitlaat met demper, kentekenplaat en dikke wielen; de step heeft een dek met accu, scharnierklem en display. De rijder zit op het zadel of staat op het dek met de handen aan het stuur. Alleen beeld.
- Voertuigen: de kleine boten hebben een romp met dichtere stations en een bolle kimming, een dolboord, een schuurlijst met stootkussens, kikkers, een boegoog, spanten, reddingsboeien en een bootshaak; de kano heeft een juk en een peddel, de rubberboot een vloer en een buitenboordmotor met schroef. Alleen beeld.
- Voertuigen: de helikopter heeft een gebogen staartboom, een kielvin met onderste vin, een stabilisator met eindplaten, een rotorkop met stuurplateau, kapbogen, een kruisbuisonderstel met schoenen, een zoeklicht en versmallende rotorbladen; de romp krijgt lichtere niveaus. Alleen beeld.
- Voertuigen: alle fietsen zijn opnieuw gebouwd (vehicle_bike.js): achtkantige buizen, een frame met kettingkast, spatborden als gebogen stroken, bagagerekken met klem, een zadel met naden en veren, wielen met zestien spaken, ringslot, bel en remkabels, een lamp en een dynamo; de krukken met het kettingblad draaien met de trapfase mee. Nieuwe soorten voor het verkeer: racefiets, mountainbike en e-bike (met accu); gewone fietsen krijgen af en toe een mand of fietstassen, een oude fiets roest en heeft een afwijkend spatbord. De bakfiets heeft een houten bak met planken, bankje en dubbele standaard. De rijder zit met de heup op het zadel (ook voorovergebogen), de voeten staan op de trappers en de handen aan het stuur. Fietsen krijgen lichtere niveaus via het centrale LOD-systeem. Alleen beeld: elke speler ziet zijn eigen fietsen en die van medespelers via het gewone voertuigbeeld, er verandert niets aan het rijgedrag of aan Samen spelen.
- Treinen: de stoptrein (twee uitvoeringen) en de intercity met dubbeldekkers zijn opnieuw gebouwd: afgeronde cabine met schuine voorruit, koplampen, bumperkast en koppeling, ruiten en deuropeningen als echte gaten in de wand met dichte schuifdeuren, koepeldak met airco-units, gangpadkap tussen de rijtuigen, een pantograaf op de tussenmodule en de intercity, en draaistellen met wielstellen. De vervoerder is verzonnen: de stoptrein is wit met oranje, de intercity crème met groen en oranje. Samen spelen: niets verandert (zelfde treinlogica, deurplekken en interieur).
- Voertuigen: de maaidorser (Korenwolf M3) en de laadmachine (Laadkabouter L45) zijn opnieuw gebouwd: afgeronde profielen, een maaitafel met haspel, deelsnuiten en messenbalk, een cabine met rondom glas en stoel, graantank met lospijp en trap; bij de laadmachine een knikgewricht, laadarmen met cilinders en een bak met tanden, dikke noppenbanden. Samen spelen: niets verandert.
- Voertuigen: de stadsbus, de gelede bus en de midibus zijn opnieuw gebouwd: een afgeronde neus met gebogen voorruit en koepeldak, echte wielkasten met flarderanden, ruiten als gaten in de flank met glas erachter (de stoelen en haltestangen zijn van buiten te zien), en deuropeningen die echt door de romp gaan met schuifdeuren die open en dicht gaan. Dikkere wielen, spiegels, dakunits, bestemmingsbord, bestuurdersplek en een balg met draaitafel. Samen spelen: niets verandert (zelfde deurplekken en haltedeuren, de beloning blijft per speler).
- Voertuigen: de Fjord Escapade is opnieuw gebouwd op een Quaternius-romp (een kleine hatchback, CC0) met echte deurgaten, een interieur achter de open deur en eigen karakter: sleten en roest op drempels en wielkasten, een deuk in het rechter voorspatbord, een dakdrager met opgerold zeil, een trekhaak, een verzonnen geel kenteken, zwart-geel plakband op de linker koplamp, een kapot knipperlicht, een wieldop kwijt en een bijrijdersdeur in een andere tint rood. Kleur, tuning en opslag blijven werken. Samen spelen: iedereen ziet dezelfde Escapade (het model hangt aan het voertuig, niet aan de speler).
- Voertuigen: de quad is opnieuw gebouwd met een afgeronde neus en tank, spatborden als bogen over de wielen, een gebogen zitting, stuur met handvatten en dashboard, ronde koplampen, bagagerekken voor en achter, een demper en een trekhaak. Samen spelen: iedereen ziet dezelfde quad.
- Voertuigen: de trekker heeft een afgeronde, aflopende motorkap met grille, ronde koplampen, frontgewichten en luchtfilter, echte spatborden om de wielen, noppenbanden, spiegels, een uitlaatpijp, een zwaailicht en een hefinrichting achter. Samen spelen: iedereen ziet dezelfde trekker.
- Mensen: alle figuren in de wereld zijn de nieuwe mensen, ook zitters op bankjes en terrassen, de kraamhouder op de markt, de visser op de kade, de sjouwer, de straatmuzikant met gitaar, wie belt of appt, wie in een groepje praat, wie hurkt en de boze automobilist; kinderen zijn kleiner met een groter hoofd. Alleen zwemkleding blijft het oude model. Samen spelen: de figuren volgen uit zaad en houding, dus een gast ziet dezelfde mensen op dezelfde plek.
- Mensen: elke inwoner heeft een eigen lengte (man 1,70 tot 1,88 m, vrouw 1,60 tot 1,74 m) en bouw uit een eigen zaad, ouderen lopen iets gebogen met grijs haar, ongeveer een op de tien draagt een pet of platte pet, en kapsels kiezen uit meer hoofden. Voorbijgangers kleden zich naar de buurt, het uur en het weer (regenjas bij regen, luchtig bij warmte). Samen spelen: lengte, bouw en kleding volgen uit het zaad.
- Mensen: wie stilstaat doet na een tijd iets kleins (even de telefoon, een blik op het horloge, achter het hoofd krabben, rondkijken), elk in zijn eigen ritme, nooit synchroon. De verre menigte heeft hetzelfde geslacht als dezelfde voorbijganger dichtbij. Samen spelen: puur beeld, lokaal per speler.
- Kleding: de voorbeelden van losse stukken (kast, Spullen-tegel, voetbalkleding), van haarstijlen (kapper) en de stukhelft van het winkelvoorbeeld waren leeg op de nieuwe mensen; ze komen weer in beeld. De schoenen van de kleding (kleur) komen nu ook op de nieuwe mensen. Samen spelen: per speler.
- Mensen: elke figuur heeft een eigen kop: haarkleur, huidtint (licht tot donker), meer hoofden per kapsel, een eigen gezichtsvorm, soms kaal of met baard, snor of sik, en een uitdrukking (neutraal, vrolijk of mokkend; verbaasd bij schrikken, vrolijk bij praten of muziek, mokkend bij boos). Het voetbalshirt heeft het sponsorpaneel en een klein clubembleem op de borst en het nummer op de rug; een platte pet of muts heeft geen losse punt meer. Samen spelen: alles volgt uit het zaad en de kledingcode, dus een gast ziet dezelfde koppen.
- Kleding op de nieuwe mensen: bril, zonnebril, sjaal, rugzak en schoudertas zitten er nu op (eerst ontbraken ze), een uitgekleed personage draagt de pet niet meer van zichzelf en Tammo draagt de pet of muts die de kast kiest. Samen spelen: alles komt uit de kledingcode, de gast ziet dezelfde outfit.
- Voetbal en padel: het voetbalshirt met strepen, helften, rugnummer, naamstrook en sponsor zit ook op de nieuwe mensen; de padelslag en het juichen van de nieuwe mensen komen uit de clips van het pack. Samen spelen: het tenue reist als kledingcode, de gast tekent het zelf.
- Minimap: tijdens een voetbalwedstrijd toont hij het veld (lijnen, doelen, strafschopgebieden, beide ploegen in hun clubkleuren, de bal en jouw pijl; je valt altijd omhoog aan), bij padel de baan met net en glazen wanden, bij karten alleen het circuit met start/finish en de karts. Eindigt het spel (ook afbreken of sterven) dan staat de wereldkaart er weer; de volledige kaart (M) blijft de wereldkaart. Samen spelen: elke speler ziet een eigen lokale kaart met mede- en tegenspelers als stippen; wie niet meedoet ziet de wereldkaart.
- Samen spelen: één tabrij in Spel. Zonder sessie staat er Samen spelen; in een sessie vervangen Spelers, Uitnodigen en Sessie dat tabblad (de tweede tabrij is weg). Spelers is een tabel met een detailpaneel: Ga erheen, Spel overdragen, Gewoon of Gedempt of Geblokkeerd, en voor wie het spel opende Uit het spel zetten (met wat je verliest en wat blijft, en vasthouden). Uitnodigen toont de kamercode groot met Kopieer; Sessie toont de instellingen en hoe jullie samen kiezen. Samen spelen-regel: de tabbladen zijn van jezelf; wat je ziet komt uit de sessie, niets verandert voor een andere speler.
- Samen spelen: de verbinding staat in woorden (Goed, Matig, Slecht, Weg) met drie streepjes, ook in de Tab-lijst; geen milliseconden meer. Bij Matig of Slecht staat één zin wat het betekent en wat je kunt doen. De drempels zijn voorlopig (docs/SAMEN-VERBINDING-MEETNOTITIE.md).
- Samen spelen: de toestemming zegt in een tabel wie wat ziet (medespelers, hulpservers, postbussen, de lijst met openbare sessies, en wij: niets), in gewone woorden zonder STUN of brokers; bij de eerste keer, bij de startkeuze en bij Instellingen. Er verandert niets aan wat er naar buiten gaat.
- Samen spelen: iedereen kan een gezamenlijke keuze voorstellen: slapen, de tijd, reizen met tijdverlies, een ander spel laden (voor wie het spel opende, want dat stopt de sessie), cheats en stoppen. Iedereen stemt in een kaart Samen kiezen met een aftelbalk; geen antwoord is nee; wie weg is, laadt of in een scène zit telt niet mee; cheats aan vraagt een eenstemmig ja en geldt dan voor iedereen. Samen spelen-regel: de uitslag is voor iedereen gelijk; het eigen deel van de voorsteller wordt pas uitgevoerd bij ja. Oude spelversies lezen de nieuwe stemsoorten als een oude soort en blijven werken.
- Samen spelen: valt iemand weg, dan ziet iedereen "Wachten op Liv" met de knop "Nu zonder Liv verder"; dat verwijdert niemand, de speler houdt de eigen plek en kan terugkomen met een hervatkaart ("Je bent weer verbonden"). Alleen wie het spel opende kan iemand uit het spel zetten, bij Spelers.
- Samen spelen: na een gezamenlijke bijbaan krijgt elke speler een beloningskaart met de uitslag, het eigen bedrag en de groepsbonus (1+1=3), en de zin dat het in het eigen spel is bewaard; wie meekeek staat erbij. De naamplaat boven een speler heeft de vorm voor de naam.
- Land en bedrijf heeft een vaste kop met je geld, je totale waarde, je dagbedrag en wat aandacht vraagt, en een strook met wat je nu moet doen; het overzicht toont je bezit als kaarten met een kaartje van je velden. Je bezit en je beheer blijven van jezelf, ook bij Samen spelen.
- Spel > Overzicht: bovenaan je geld, je gezondheid en je zoekniveau; daaronder één heldkaart met je volgende stap en de gele knop "Verder met deze stap" (die het doel op de stap zet, het menu sluit en het spel laat doorgaan). De vier tegels, de vier even zware knoppen en de dichte vouw zijn weg; een strook "Aandacht" toont hoogstens drie dingen (een bericht, het evenement van vandaag, een spel dat lang niet is opgeslagen); "Vastgelopen?" staat altijd zichtbaar onderaan. Bij Samen spelen is het verhaal van wie het spel opende ("Verhaal van ...", alleen kijken), geld en voortgang blijven van jezelf.
- Spel > Opslaan en stoppen: de kaart "Dit spel" met beeld, naam, speeltijd en of je opgeslagen bent, en de gele knop "Nu opslaan". "Opnieuw beginnen" is twee dingen geworden: "Nieuw spel" (je huidige spel blijft staan) en "Laatste opslag terugzetten". Elke vraag zegt wat je verliest en wat blijft; terugzetten, een opgeslagen spel overschrijven en verwijderen vragen vasthouden (600 ms). Bij overschrijven staat het oude spel naast het nieuwe, en laden met niet-bewaarde voortgang vraagt eerst om op te slaan.
- De rail: een groep van één onderdeel (Spel, Instellingen) heeft geen kop meer, de tijd staat groot naast het logo en de dag klein eronder, en Doorgaan is secundair zodra het paneel zelf een gele knop heeft. Op 1280x720 blijven logo, tijd en versie in beeld (de regel die ze op lage vensters weghaalde is weg).
- Hoofdmenu bij de start: Doorgaan met je laatste spel als held (beeld, plek, speeltijd, geld), Nieuw spel, Opgeslagen spellen, Samen spelen, Instellingen en Afsluiten; het vervangt de kaart "Hoe wil je spelen?" met dezelfde uitkomst (alleen Samen spelen gebruikt het netwerk). Nieuw spel vraagt daarna "Hoe pittig moet het zijn?"; een bestaand spel wordt nooit gewist of overschreven.
- Opgepakt en buiten westen: de uitslagkaart toont een bon met wat het kost, wat verdwijnt (zoekniveau, missie) en wat je overhoudt. De recapkaart "Waar waren we?" noemt de gekozen hoofdpersoon (Tammo of Anita) in plaats van de spreker van de verhaalregel, heeft de gele knop met toets en een link naar het Overzicht.
- Samen spelen-regel (Spel-UI): het Overzicht, Opslaan en stoppen, het hoofdmenu, de uitslagkaarten en de recap zijn van jezelf; het verhaal is van wie het spel opende, laden en nieuw spel kunnen niet tijdens een sessie (de kaart zegt dat en biedt "Sessie verlaten"); de boete van opgepakt gaat van je eigen geld.
- Garage: "Nog 55 te ontdekken" is een lege tegel in het raster (met een stippelrand, even groot als een voertuigkaart) in plaats van een losse regel naast je eerste auto. Samen spelen: per speler.
- Prestaties: de kop heet "Je stand" (niet nog een keer Prestaties) en herhaalt "0 van 238 behaald" niet meer in een zin en een tweede balk; de vier getallen en de balk bovenaan blijven. Samen spelen: per speler.
- Samen spelen: de vraag of je meedoet is een gewone kaart met de vraag als kop en de knoppen op één regel; Ja is de gele knop, Nee secundair (eerst waren het twee gele knoppen onder elkaar in een gestippeld vak). Het naamveld voor Samen spelen herhaalt zijn label niet meer als voorbeeldtekst ("Zo zien de anderen je") en de knop Toetsenbord staat naast het veld. Samen spelen: ieder ziet en beantwoordt de eigen vraag.
- Veroverd: "Gebieden: 0 van 72 veroverd" staat niet meer in de kop én in de eerste tegel eronder. Samen spelen: per speler.
- Loopbanen: de kaart van een vak dat je nog niet begon heeft nu de eerste klus als kop (eerst een groen vlak met zes zinnen), de plek op één regel, chips voor de verhaalstap, wie hier goed is en of het samen kan, en het waarom achter een uitklapper. Samen spelen: per speler.
- Startkaart van een activiteit (kartbaan, discgolf, vissen en de rest): een kort overzicht met een label per regel (Doel, Toetsen, Medailles, Beloning, Daarna) in plaats van negen zinnen onder elkaar; de medailles zijn drie plaatjes met B, Z en G en de eis, de stand, samen en je record staan als chips onderaan. De kaart is daardoor korter en staat samen met een melding als "Nieuwe streek" in de linkerkolom. Samen spelen: ieder ziet de eigen kaart; de chip Samen zegt of de activiteit met de groep kan.
- Activiteiten: de filters (soort en Dichtbij) staan bovenaan in plaats van onder de kaarten, en de telling staat er nog één keer (in de kopregel) in plaats van drie keer; Begin hier heeft geen zin meer die de eerste kaart naleest. Verhaal > Opdrachten: de zin over de huidige missie staat niet meer links én rechts. Samen spelen: alleen weergave, per speler.
- Etalages: achter de winkelruiten staat een echte winkel in plaats van een wand vol hetzelfde patroon tot aan het plafond: vakken met kasten, rekken en een kaal stuk muur of een poster, een fries in de kleur van de winkel, en een meubel tegen de achterwand (een schappenkast, een koeltoonbank, een frituurkast, een werkbank, een kaptafel of een vitrine). De fietsenwinkel hangt losse fietsen, banden en gereedschap op in plaats van een behang van fietswielen. Elk pand is anders ingericht. Samen spelen: alleen beeld, bij iedereen hetzelfde.
- Bomen: geen roze bloesembomen meer (het is altijd zomer). Een sierkers uit de kaart staat er als linde, esdoorn of plataan, en een enkele kers in donkergroen zomerblad. Samen spelen: alleen beeld, bij iedereen hetzelfde.
- Gevels aan de Grote Markt, de Vismarkt en het Natalini-blok: de crème lijsten, speklagen, lateien en hoekstroken flikkeren niet meer zaagtandvormig door de baksteen; ze steken een paar centimeter uit de gevel. Samen spelen: alleen beeld, bij iedereen hetzelfde.
- M13, het containerlabyrint: de containers zijn niet meer bijna zwart; ze hebben hun lakkleur, ribbels en deuren die ook in de schaduw te zien zijn. Samen spelen: alleen beeld, bij iedereen hetzelfde.
- Voetbal: het scherm is opnieuw opgezet. Bovenin staan je clubwapen, de klasse, je plek, je vorm (W, G of V) en je geld; de tabs zijn echte tabs met een onderstreping (Overzicht, Selectie, Tactiek, Stand, Kalender, Training, Club). Op Overzicht staat de volgende wedstrijd met twee wapens, wanneer en waar, sterkte tegen sterkte en een gele knop Speel de wedstrijd; Laat uitrekenen staat eronder met wat het oplevert. De sponsors staan nu op Club. Samen spelen: het Clubhuis is van jezelf; een gast kan niet zelf een wedstrijd starten, coachen of transfers doen, en tijdens een gedeelde wedstrijd is uitrekenen dicht.
- Voetbal: Selectie is een tabel met een zijpaneel (vaardigheden tegen het teamgemiddelde en je plafond), Tactiek heeft een formatieveld met klikbare plekken, vorming en speelstijl als keuze met uitleg en een bank met kandidaten, en Stand heeft kolommen, wapens en kleurzones: promotie bovenin en degradatie onderin, in de laagste klasse alleen promotie. Elke club heeft een eigen wapen.
- Voetbal: de opstelling bij de aftrap is één kaart met een veld voor beide teams en twee lijsten met vaste kolommen. Tijdens de wedstrijd spreken hoogstens een scorebalk, één melding en je spelerskaart; de toetsregel staat in groepen en het commentaar overlapt de plaatsnaam niet meer.
- Menu: de onderstreping van de tabbladen staat weer onder het gekozen tabblad, ook als een tabblad ervoor later breder wordt (bijvoorbeeld Club onder Land en bedrijf). Samen spelen: alleen beeld.
- Land en bedrijf: de plaatjes van dieren, gewassen, werktuigen en gebouwen worden weer getekend; ze vielen door naar de voertuigbouwer en gaven een leeg vak en waarschuwingen over kapotte geometrie. Samen spelen: alleen beeld.
- Menu: de onderstreping van de tabbladen staat weer onder het gekozen tabblad (bijvoorbeeld Club onder Land en bedrijf); bij een andere UI-schaal dan 100% schoof hij naar links en werd hij te kort. Samen spelen: alleen beeld.
- Voetbalcarrière: in het tabblad Trainer zijn de gekozen vorming en speelstijl gemarkeerd. Samen spelen: alleen beeld, per speler.
- Voetbal: het commentaar bij een carrièrewedstrijd op een sportpark heet je niet meer welkom "in de Euroborg" en juicht niet meer voor de Stadjers als die niet meespelen. Samen spelen: per speler, zoals het commentaar al was.
- Voetbalcarrière: in het Voetbal-scherm staan de lijsten weer in beeld (je vaardigheden, de selectie, de stand, de kalender, de sponsors en de trainingskaarten); ze bleven onzichtbaar omdat hun intro-animatie nooit startte. Samen spelen: alleen beeld, per speler.
- Voetbal: het publiek langs de lijn van een sportpark en de trainende ploegen op de velden van je club zijn echte mensen (in rust, juichend bij een doelpunt, joggend in het clubshirt) in plaats van gekleurde paaltjes; de trainende ploeg loopt nu een ruime ronde in plaats van als bosje op de middenstip te staan. Samen spelen: lokaal decor, per speler.
- Voetbalcarrière: een trainingsoefening speel je op het trainingsveld van je club; eerder lag ze naast je, ook op straat of in huis, met hoepels door de gevel. Samen spelen: lokaal en per speler, zoals de training al was.
- Voetbal: de balk bovenin noemt bij een carrièrewedstrijd de plaats van het sportpark en het formaat (11 tegen 11) in plaats van "Voetbal Euroborg, vijf tegen vijf". Samen spelen: alleen beeld.
- Samen spelen, voetbalderby: wie in de andere ploeg speelt, kijkt nu vanaf zijn eigen kant en valt ook naar boven in beeld aan; vooruit op de stick is voor iedereen richting het doel van de tegenstander. Samen spelen: wie het spel opende rekent de stick van een gast in de andere ploeg om; geen protocolwijziging.
- Voetbal: op de opstellingskaart bij de aftrap lopen de rollen in de rechterkolom (de uitploeg) niet meer over de namen heen, en de kaart zegt waar de aftrap is: op het sportpark van de thuisclub, of in de Euroborg. Samen spelen: alleen beeld, per speler.
- Voetbalcarrière: Te doen heeft een rij voor je club met de stand en de volgende wedstrijd; kies hem en de route wijst naar het park waar gespeeld wordt. Samen spelen: per speler, uit de eigen carrière; een gast ziet zijn eigen club.
- Voetbalcarrière: de kaartlaag Voetbal toont de sportparken uit de provincie met hun (verzonnen) club, gedimd naast je eigen club en je volgende tegenstander; alleen in gebied dat je al kent. Samen spelen: lokaal, uit de eigen carrière.
- Heli-opdrachten (Ballonjacht, Het staat niet in het rooster): de routekaart bovenin valt niet meer achter de heli-gids, en meldingen en de missiekaart staan onder het heli-paneel in plaats van erachter. Samen spelen: alleen beeld, per speler.
- Samen spelen: jaagt de politie op een medespeler, dan raak je je eigen sterren kwijt als er geen politie bij jou in de buurt is; de afkoeltijd van de een schuift die van de ander niet meer door. Alleen bij wie het spel opende; een gast ziet de sterren van het doelwit zoals voorheen.
- Safehuis: wie overdag gaat slapen tot de ochtend of de middag, wordt net als thuis de volgende dag wakker; de datum en de stek van de plant gaan mee. Samen spelen: slapen blijft een gezamenlijke keuze; de datum volgt de wereld van wie het spel opende.
- Wapens: een slag met uithaal (knuppel, hockeystick, klomp) landt niet meer als je doodgaat, wordt opgepakt of in een voertuig stapt voordat de slag terechtkomt. Samen spelen: lokaal, geen invloed op andere spelers.
- Opslaan: een wijziging van vlak voor een taxi- of treinrit wordt na de rit alsnog automatisch bewaard (het automatisch bewaren was tijdens de rit al verbruikt), en na het laden van een ander spel komt bij een haperend onderdeel nooit meer een stuk van het vorige spel in het opgeslagen spel. Samen spelen: alleen de opener bewaart zo; een gast ongewijzigd.
- Dorpskerken: de ramen zijn glas in lood (blauwgrijs met een middenstijl) in plaats van egaal zwarte gaten in de gevel. Samen spelen: alleen beeld, bij iedereen hetzelfde.
- Verhaal: Rikus zegt in het telefoontje na Veendam geen twee keer meer dat je het niet van hem hebt ("Bewaar het. En trek morgen iets kleurigs aan."), het slot van Deel 4 eindigt droog bij meneer Veldkamp in plaats van op een dubbel "Samen.", Mem zegt "een Friese mat", en Tessa's kaart bij Personages verklapt de snackwagen niet meer. Vijf regels zijn daardoor tot de volgende opnameronde alleen ondertitel. Samen spelen: alleen tekst, per speler lokaal.
- Bijbanen in een nieuw spel komen vrij met het verhaal (#1131): een bijbaan uit een latere akte heeft een gedimd startpunt en een gedimd icoon op de kaart, en bij E zegt het personage dat het vak inleidt waar je moet zijn ("Kapitein Klaas leent je een boot."). Een vak dat je al begon, een bijbaan die je al deed en een spel van vóór deze versie blijven open. Samen spelen: de poort is per speler; een gast die bij wie het spel opende een bijbaan start, wordt niet tegengehouden (die kent zijn verhaal niet), en wie later aansluit of wegvalt verliest niets.
- Cutscenes klinken meer zoals het spel zelf: een portier, motor en gordel als ze instappen, een telefoon die gaat of trilt, voetstappen op klinkers, grind, gras of een steiger, applaus van het terras, een stempel aan het Loket, de frituur, een kat, de klok van de Martinitoren. Het zijn dezelfde geluiden die het spel bij die momenten speelt, en elke scène heeft de omgeving van zijn plek (stad, haven, weiland of binnen) onder de stemmen, die er zoals in het spel bovenuit komen. Samen spelen: een gast hoort dezelfde geluiden, want hij speelt dezelfde scène lokaal na; er gaat geen geluid over het net.
- Verkeer: AI-auto's houden op een smalle straat het midden aan als de gevel dicht bij de weg staat, en rijden geen doodlopend weggetje meer in waar ze alleen langs een gevel kunnen keren. Een kwart minder geschaaf langs gevels. Samen spelen: het verkeer is van wie het spel opende; een gast ziet het in de momentopname, geen nieuw bericht.
- Fiets uit een stalling: een rekfiets met zijn voorwiel tegen de gevel staat na het pakken met zijn voorwiel naar de straat, zodat je meteen kunt wegfietsen. Samen spelen: de fiets is van de wereld; geen nieuw bericht.
- Meerijden op een autodak: een auto die vanaf een paar km/u stopt (een rij, een licht) gooit je er niet meer af; een harde rem op snelheid nog wel. Samen spelen: lokaal per speler.
- Taxirit: de taxi van de rit rijdt geen voetgangers meer omver (hij duwt ze opzij) en het verkeer botst er niet meer tegenaan, dus geen deuken onderweg. Samen spelen: de rit is lokaal per speler; geen nieuw bericht.
- Straatpraat: twee mensen die vlak bij elkaar iets zeggen, krijgen hun tekstbellen boven elkaar in plaats van over elkaar heen. Samen spelen: alleen beeld, per speler.
- Duiven: het blauwe duivenplaatje boven een duivenplek is kleiner (het vulde van dichtbij een zesde van het scherm), en de vraag 'Fluit een duif' houdt een vaste afstand tot de doelbalk in plaats van er tegenaan te plakken; als hij daarvoor is opgeschoven, loopt er geen lijntje meer dwars door de tekst. Samen spelen: alleen beeld, per speler.
- Doelbalk: bij 'Ontsnap aan de politie' steken de toetsplaatjes (W A S D, Shift, E) niet meer omhoog in de regel 'Pak een bak en smeer hem'. Samen spelen: alleen beeld, per speler.
- Land en bedrijf > Boerderij: de naam van de boerderij en 'Boerenzakdoek' liggen niet meer over elkaar in de band, en de veldkaart toont de hele naam van het veld (het gewasplaatje in de kop is kleiner, de standchip mag eronder). Samen spelen: alleen beeld, per speler.
- Samen spelen: de eerste keuze (Meedoen of Open je spel) toont twee tegels met een groot icoon en een duidelijke kop in plaats van twee lege vlakken met een klein tekentje. Samen spelen: alleen menubeeld, niets aan het netwerk.
- Menu: op een kleiner scherm (1280x720) staat de groene streep onder het tabblad dat open is, en niet meer twee tabbladen verderop. Samen spelen: alleen beeld, per speler.
- Eindkaart: bij een mislukte missie staat er nooit een beloning op de kaart. Samen spelen: de kaart is per speler.
- Voetbal: tijdens een wedstrijd hangt er geen lege witte balk meer midden over het veld. Samen spelen: alleen beeld, per speler.
- Marktdagen en evenementen: de mensen op de Vismarkt, de Grote Markt en in het Noorderplantsoen zijn echte mensen in plaats van gekleurde cilinders met een bol, staan op de grond en lopen met een looppas. Samen spelen: iedere speler ziet dezelfde mensen (vast per zaad), puur beeld.
- Eerste persoon: de mouwen van je armen zijn gewoon mouwen, ook met een wapen in de hand, in plaats van gescheurde puntige vlakken. Samen spelen: alleen je eigen beeld.
- Filmpjes: voorbijgangers die net verschijnen of verdwijnen staan niet meer de hele scène halfdoorzichtig in beeld. Samen spelen: alleen beeld.
- Fietsenrekken langs een straat met stoep en de fietsnietjes van een voetgangersstraat staan helemaal op de stoep, zodat de wielen niet meer in de stoeprand zakken (zwarte "spinnen" bij de Vismarkt). Samen spelen: decor, op elke client gelijk.
- M13, het containerlabyrint: de Eemshaven is een echte loskade met een havenkraan, containers met ribben en deuren, hekken, lichtmasten, een heftruck, een vrachtwagen, kabelhaspels en bolders, op betonverharding die in het gras overloopt. Samen spelen: decor van de wereld, elke client bouwt hem zelf op dezelfde plek.
- Samen spelen: ook als meespeler zie je bij de bushaltes de paal, de wachtenden en wie in- en uitstapt als een bus van wie het spel opende stopt. Eerder stond een meespeler bij een halte zonder paal en zonder reizigers. Samen spelen: alleen beeld bij de gast, de bussen komen al uit de momentopname; geen nieuw bericht.
- Samen spelen: valt wie het spel opende weg en neem jij het over, dan speelt niet meer de opening van je eigen nieuwe spel voordat de anderen er weer zijn. Eerder sprong de klok dan naar de ochtend, stond je ineens bij je nieuwe thuis en kwam de groep daar binnen. Samen spelen: alleen bij wie het spel overneemt; geen nieuw bericht.
- Samen spelen: een gast die terugkomt nadat de verbinding even haperde, krijgt geen dubbele meldingen meer en blijft niet hangen op een oud bericht van voor de hapering. Een gast die blijft aankloppen krijgt nog maar één welkom per seconde in plaats van één per bericht. Samen spelen: alleen de netlaag aan beide kanten, geen nieuw bericht; een oudere tegenspeler merkt niets anders.
- Carbidschieten: het veld van boer Roelf aan de Beijumerweg is nu een herkenbaar carbiderf in plaats van een kaal weiland: een rij melkbussen op houten bokken met het deksel erin, emmers water en blikken carbid, een weidehek met toeschouwers op afstand (een paar met gehoorkappen), Hiljes koffietafel met thermoskan, een trekker met een balenwagen, een werktuigenloods met licht en gereedschap achter de half open deur, een Groningse kop-hals-rompboerderij en bomen. De doelen zijn echte ronde balen en vaten. De eerste keer per sessie laat een korte intro op een zomeravond zien hoe het gaat: Roelf houdt de brandende lontstok bij de bus, een knal met vlam en rookwolk, het deksel vliegt het veld in, Tammo en Tessa juichen (overslaan kan). Ook de carbidshot in de trailer en de benchmark speelt nu op dit erf. Samen spelen: de intro is alleen voor wie de activiteit start (carbid blijft van wie het spel opende); het erf zelf staat bij iedereen in de buurt, ook bij een gast (#1326).
- Snackwagen: Jelles bedrijf heet overal Us Mem Snacks (op het tabblad Snackwagen, de kaartlaag Standplaatsen, de prestatie en het bord op zijn wagens stond nog Usmem). Samen spelen: alleen tekst, per speler.
- Land en bedrijf: het icoon van een lege staat (Overzicht, Te koop) heeft een vaste maat en vult niet meer het hele paneel; Te koop toont een wegwijzerbord in plaats van een gestippeld vakje. Samen spelen: per speler.
- Visboek: de wateren staan in één kolom met hun volle naam in plaats van drie smalle kolommen met afgekapte namen. Samen spelen: per speler.
- Bijbanen: het startvlak op straat, de badge erboven en het icoon op de kaart hebben weer de kleur van hun vak, in plaats van een witte zeshoek op de klinkers. Samen spelen: beeld per speler.
- Viaduct: de liggers onder het dek zijn van onderen dicht en donkerder dan de onderkant, zodat je balken ziet in plaats van een egaal vlak. Samen spelen: alleen beeld.
- Tessa (of Tammo als metgezel) loopt na het flat en na het uitstappen gewoon mee. Samen spelen: de metgezel is van wie het spel opende; een gast ziet hem al via de snapshot.
- Samen spelen, moeilijkheid: ook een gast kan politie en verkeer van de wereld aanpassen. Zijn eigen deel (schade, hulp, tijd en de rest) verandert meteen; politie en verkeer gaan als voorstel naar wie het spel opende, die ziet wat er voorgesteld wordt en samen met de anderen J of N kiest. Wie het vroeg telt als ja; geen antwoord is nee. Samen spelen: nieuw bericht van gast naar opener met alleen de drie wereldopties; een oudere opener kent het niet en dan blijft het bij de oude melding.
- Land en bedrijf: elke sectie (Percelen, Personeel, Vee, Ketens, Prijzen, Jouw bedrijven, In de buurt, Woningen en op het tabblad Snackwagen ook Standplaatsen, Buurt en klanten en Doelen) is een kaart met een kop, een icoon en een getal. De uitleg staat achter een info-knop in plaats van als alinea. Een knop die niet kan, toont een slot en waarom ("Je mist nog €25", "Komt later in het verhaal"). Een pand in orde en je huidige standplaats zijn een vinkje in plaats van een grijze knop, en het pand van een schakel in een keten kies je met een chip in plaats van een keuzelijst. Samen spelen: per speler, niets over het net.
- Eerste persoon: de handen en het wapen worden als laatste getekend, na de wereld. De gele routestrook ligt niet meer over je vuisten, de arm dekt de achterkant van de vuist af in plaats van een donker vlak eroverheen te tonen, en de vuisten hebben vingers. Muren knippen de handen nog steeds niet af. Samen spelen: de handen zijn alleen in je eigen scherm.
- Lijnbussen: een bus die van zijn lijn af raakt, kruipt niet meer een minuut met knipperlicht op slakkentempo naar een halte die hij nooit haalt; hij slaat de halte over en rijdt door. Samen spelen: het verkeer is van wie het spel opende; een gast ziet het gewoon in de momentopname, geen nieuw bericht.
- Samen spelen: wie mee aan boord gaat in de vluchtboot (of door de groep in een boot wordt gezet) zit nu op een eigen bank achterin in plaats van in de bestuurder. Samen spelen: de stoel is van wie het spel opende en reist mee in de momentopname; geen nieuw bericht.
- Samen spelen: als gast zie je wie het spel opende nu als zijn eigen avatar, met zijn naam erboven en in zijn eigen kleding, in plaats van als Tessa zonder naam. Samen spelen: dit is beeld bij iedere gast; de avatar staat al in de lijst met spelers, er is geen nieuw bericht.
- Samen spelen: je medespelers zijn nu ook de nieuwe mensenmodellen in hun eigen kleding (te voet en zittend in een voertuig), in plaats van het oude figuurtje in een effen shirt. Samen spelen: dit is beeld bij iedere speler; de kledingcode reist al mee, er is geen nieuw bericht.
- Levende stad, dagritmes: voetgangers hebben een dag. Op een werkdag lopen ze 's ochtends met haast naar werk, school, station en bushalte, tussen de middag naar winkels, horeca en het terras, 's avonds slenterend naar horeca en park, en 's nachts is de stad stil behalve het uitgaanspubliek in de uitgaanskernen (donderdag tot en met zaterdag het drukst). In het weekend begint de dag later en gaat het meer om winkels en park. Bij aankomst gaan ze naar binnen, zitten ze op een vrije terrasstoel of een bankje, zetten ze hun fiets op slot, bellen ze even of praten ze met elkaar. Terrassen zijn 's ochtends leeg en tussen de middag en 's avonds vol, minder bij regen; wie opstapt terwijl je kijkt, staat op en loopt weg. Samen spelen: van de wereld van wie het spel opende; een gast ziet dezelfde voetgangers in de snapshot (zitten, bellen en praten tekent alleen wie het spel opende).
- Levende stad, verkeer: AI-bestuurders reageren op hoe jij rijdt. Snij je vlak voor een auto in, dan krijg je een toeter; rij je op de verkeerde weghelft op een auto af, dan wijkt die uit naar de stoeprand met een lange toeter; scheur je er rakelings langs, dan zie je een vuist achter het stuur en soms een opmerking. Elke auto heeft een eigen temperament aan het stuur; politie, bus en fietsers doen niet mee. Rij je met de auto over de stoep, dan springen voetgangers en terrasgasten geschrokken opzij. Samen spelen: geldt voor elke speler achter het stuur; een gast hoort de toeter en ziet de uitwijkende auto, de opmerking en de schrikkende voetgangers.
- Levende stad, straatgebeurtenissen: af en toe gebeurt er iets kleins op straat: een straatmuzikant met een open gitaarkoffer, een kraampje met limonade of boeken, een ijscokar met een rijtje wachtenden, twee mensen die ruziën over een parkeerplek, een loslopende hond met een baasje erachteraan, een fietser met een lekke band of toeristen die de weg kwijt zijn. Zeldzaam (gemiddeld drie tot vijf per speeluur, nooit twee tegelijk) en kort; rij je weg, dan is het voorbij. Samen spelen: van de wereld van wie het spel opende; een gast ziet de figuren, de hond, de tekstballonnen en de kraam, kar of koffer ook. Geen beloning.
- Land en bedrijf: een lege sectie (nog geen land, geen vee, geen keten) is nu een icoon met een korte kop en een knop naar de volgende stap ("Koop je eerste perceel", "Koop een weiland", "Naar Bedrijven") in plaats van een lap uitleg; zonder personeel staat er één korte regel en de tegels hebben een icoon. Op het tabblad Boerderij zijn de onderdelen een segmentbalk in plaats van een tweede tabrij, en de lage band met de naam van de boerderij vervangt de losse koppen, zodat de hoofdactie hoger staat. Samen spelen: per speler, niets over het net.
- Eindkaart van een missie: de Nederlandse regel komt binnen met een veeg en is nooit meer geel op geel tijdens de animatie; beloning en tijd staan rechts als grote cijfers, zodat er geen leeg geel vlak meer is (op een smal scherm één kolom). Samen spelen: de eindkaart is lokaal per speler.
- Voetbal en Loopbanen: de brede kaarten in het Voetbal-scherm liggen recht en schuiven niet meer over de chips en de kop eronder; in Loopbanen staan kicker, titel en ondertitel onder elkaar. Samen spelen: per speler.
- Politie: tijdens Blijf uit het zicht staat de tijd tot een ster minder als aftelring onder de doelregel; de regel zegt alleen nog wat je doet. Samen spelen: de teller staat alleen in je eigen scherm.
- Samen spelen (oude wachtkamer): de kleurknoppen zijn stippen zonder naam (de naam is er voor de voorlezer) en het profiel is één regel. Niets over het net.
- Beeld: straatmeubilair, bomen, boten en treinen hebben nu lichtere versies op afstand, met een zachte overgang zonder plop; verre boomkronen in bossen en parken zijn eenvoudiger. Op een lichtere grafische stand wisselen ze eerder. Samen spelen: alleen beeld, per speler; niets gedeeld.
- Missiestart: wie te voet bij de start van de KEI-weekrace staat en daar op zijn fiets stapt, start de race meteen (eerst moest je wegrijden en terugkomen).
- Voetbal: de uitnodiging van de club ("Ik heb jou opgegeven") komt pas als het verhaal de voetbalcarrière opent, niet meer al bij de start van een nieuw spel of in Samen spelen.
- Winkel van het verhaal (zoals de fiets voor de KEI-weekrace bij Trap & Toeter): de prompt staat nu bij de deur én bij de marker, binnen wijst de route naar de kassa, en wie tien tellen bij de deur staat krijgt de winkel vanzelf; je kunt daar niet meer vastlopen.
- Missie mislukt: Enter op de kaart start meteen een nieuwe poging, zoals de kaart zegt (eerst moest je wachten tot hij weg was en nog eens drukken).
- Eindkaart: de cijfers van de uitslag staan nu leesbaar onder de kaart in plaats van half erachter.
- In de flat hoor je nu een zachte kamertoon, de koelkast in de keuken en de stad gedempt door het glas.
- Autorijden: Tammo en Tessa praten onderweg weer over de plekken, wijken en het weer waar je langs rijdt; de eerste rit naar Berend is niet meer stil.
- Tammo en Tessa worden niet meer aangereden door het verkeer van de stad terwijl ze naast je lopen.
- Akte 1: de zolderkeuken van de opening en de flat van Tammo en Tessa zijn echt ingericht (keukenkastjes, fornuis, koelkast, houten stoelen, een bank tegenover de tv, boekenkast, bureau met laptop, verhuisdozen, een droogrek met was), met warm licht per kamer. Achter de keukendeur ligt nu een verlichte gang in plaats van een zwart gat.
- Missiestart: zolang je nog naar het missievoertuig loopt, staat alleen je doel in beeld; de klok, het puntenpaneel en de korte introkaart komen pas als je instapt, en de introkaart staat onder de doelbalk in plaats van midden over de actie. Tijdens een missie staan er geen bijbaantjes meer in beeld.
- Beeld bij de eerste start: het spel meet een paar seconden op Ultra en kiest zelf de mooiste stand die op jouw pc 60 fps haalt (Laag, Midden, Hoog of Ultra, met marge). In Instellingen › Beeld staat dan "Gekozen op basis van je pc", met een knop Opnieuw meten. Wie al eigen instellingen had, houdt die. Samen spelen: de meting en de keuze zijn alleen van je eigen spel; niets wordt gedeeld.
- Hoog: een ruimere zichtafstand (350 m in plaats van 150 m) met de goedkope verre laag, en zachte mist die pas ver weg begint in plaats van een muur die het landschap wegsnijdt. Ultra heeft dezelfde zachtere mist en houdt zijn verste zichtafstand ook als de automatische resolutie omlaag gaat (alleen een computer die het echt niet bijhoudt, gaat terug naar ver). Hoog houdt een schaduwkaart van 2048, dus het blijft lichter dan Ultra. Wie nog op de oude Hoog stond, gaat vanzelf mee; eigen keuzes blijven.
- Benchmark en cutscenes: de camera van een cutscene rekent niet meer door elke gebouwdriehoek (een groot deel van het frame in de benchmark, vooral bij vlucht- en vaarshots), en de benchmark wacht onder zwart tot de plek van het volgende shot geladen is (tegels, gebouwen, wegen) voordat de klok doorloopt: geen pop-in meer in beeld; de wachttijd telt niet mee in de fps.
- Doelbalk en herinnering: een verhaalstap toont nu een korte opdracht met de plek erin ("Praat met Berend bij het Martinikerkhof", "Ga naar het museum: pak de bal") in plaats van de grappige titel van de stap ("Ga naar: Het museum stond er al zo"). Het lange appje blijft zoals het was.
- Uitleg: "De weg kwijt?" komt nu bij elke verhaalstap, niet alleen bij het eerste doel: wie 200 m van het doel afdwaalt of anderhalve minuut niet opschiet krijgt één korte kaart per stap (de eerste stap houdt er twee), ook als alle uitlegkaarten al gezien zijn. Staat uit met de schakelaar Uitleg-tips.
- Open, dicht (M17): de regelkaart zei zeven minuten voor alle elf bruggen, terwijl elk deel een eigen klok heeft (190, 130, 130 en 100 s). De kaart noemt nu die eigen klok en de eerste klok staat goed.
- Samen spelen: als het spel jou verplaatst (de oversteek naar Noordpolderzijl in M11, een reisscène, opnieuw beginnen na een mislukte missie, afmeren, de finale op de Grote Markt), reizen de andere spelers mee naar een vrije plek naast je. Eerder bleef een medespeler in Zoutkamp achter.
- Samen spelen: de vluchtboot na de museumkraak (M06) neemt je medespelers mee aan boord, en na de fierljepsprong in Bourtange (M20) staan ze mee aan de overkant.
- Lange ritten: de doelbalk van het verhaal zegt hoe ver de volgende stap is (vanaf 300 m), en de korte OV- of taxihint van je metgezel geldt nu ook voor de start van de volgende verhaalmissie. Ligt die meer dan 20 km weg (tot bijna 60 km), dan hoor je de hint altijd één keer.
- Balans: Het museum stond er al zo (M06) betaalt nu €550 en Een luik erin (M22) €500, passend bij hun vele stappen; Het staat niet in het rooster (M12) betaalt €1.200. In Te doen staat zodra de boerderij open is een spaardoel: het eerstvolgende stuk uit de machinecatalogus dat je nog niet kunt betalen.
- Rondvaartboot: Tammo en Tessa staan niet meer bovenop het glazen dak. Een gesprek of scène in de boot speelt nu zittend op de bank onder het dak, met de camera op zithoogte onder het glas; het dekmoment aan de reling staat verder naar voren en de camera houdt de hoofden in beeld. Zittend kijken ze naar elkaar met alleen hun hoofd (geen hand in hand).
- Kleine boten (kano, kajak, SUP, roeiboot, skiff, acht): een scène zet het paar op hun eigen zitplaatsen in plaats van naast de boot in het water.
- Cutscenes: niemand loopt of staat meer in een voertuig. Berend loopt langs de bakkie (begin en einde van Berend), Tinus loopt om de snackwagen heen, Jelle, Durk en Douwe stappen aan de zijkant uit de limo, de jurylid loopt voor de limo langs en buurman Aldert haalt koffie naast zijn trekker.
- Rondvaartboot: een reling langs het voordek, en een scène in de boot begint meteen bij het paar in plaats van seconden lang uit de lucht te zakken (dat geldt voor elk filmpje dat ver van de camera begint).
- Opening: achter de keukendeur ligt nu een verlichte gang; Tammo komt niet meer in losse delen uit een zwart vlak. Bij "Moi. De bank?" staat zijn hoofd in beeld.
- Het slot van het verhaal: bij "Thuis is waar de kar staat" staat de snackwagen Tam & Tes in beeld.
- Cutscenes: wie praat, kijkt naar wie hij aanspreekt, ook na een paar passen (Jelle tegen Mem aan het eind van Oma's keuken).
- Bus: in de buurtbus staat een reiziger bij de deur niet meer half in de wand.
- Ondertitels: overal dezelfde. Films, het verhaalgesprek, de rondvaart, de autopraat, de radio, de introfilm en de trailer gebruiken nu één ondertitelvak: een papieren plaatje met inktrand, onderaan het midden, met het sprekerlabel vooraan. Het verhaalgesprek stond nog als losse witte tekst; dat is nu hetzelfde vak. De instellingen Grootte, Donker vlak, Contrast hoog en Ondertitels uit werken op alle vakken, en het vak blijft binnen de veilige rand van het scherm.
- Game feel: een landing na een sprong voelt nu als een landing. Je voeten stuiven op (bruin stof op gras, grijs op straat), het beeld zakt even mee en de controller geeft een klein tikje. Opstijgen, aanzetten tot rennen en rennen over gras laten ook een lichte stofsliert achter.
- Game feel: een auto die hard landt na een sprong werpt een ring van stof op, geeft op verharding vonken van de bodem en een dreun in beeld en op de controller; je ziet ook de landing van auto's in de buurt. Bij Beweging beperken blijft het beeld stil.
- Game feel: bij hoge snelheid krijgt de rand van het beeld een lichte streep naar het midden (alleen op Middel, Hoog en Ultra), zodat snelheid voelt zonder dat de weg onscherp wordt. Gaat uit met Beweging beperken en met Snelheidsgevoel uit.
- Dieren: koe, schaap, paard, kat en hond hebben nu oren die bewegen (vliegen wegschudden, naar voren bij iets nieuws, plat op de vlucht), een stap waarin de poot van de grond komt, een galop als ze schrikken, ademhaling, een zwiepende staart, af en toe een schuddende kop, en ze kijken je na als je dichtbij komt. De koe heeft een oormerk, het paard een bles, neusgaten en manen die meezwaaien, eenden en de reiger hebben een gevouwen vleugel, de reiger een kuif, en elke koe, elk schaap en elke kat heeft een iets andere maat. Ver weg blijft het bij stappen en grazen. Samen spelen: lokaal in ieders eigen spel, niets nieuws over het net.
- Hemel: echte, zachte wolken in plaats van witte blokjes. Ze krijgen licht en schaduw van de zon, zilveren randen, een warme gloed bij zonsondergang, een donker dek bij onweer, en trekken langzaam met de wind mee. Het water spiegelt de wolken mee.
- Wereld: bomen zijn geen gladde bollen meer maar hebben bobbelige kronen met een donkerder onderkant, en elke boom heeft een eigen tint groen. Gevels en daken hebben zachte verweringsvlekken, zodat lange muren en dakvlakken niet meer uit één egale kleur bestaan.
- Laadschermen bewegen: net als het opstartscherm stempelen logo en bestemming binnen, het beeld drijft traag, er loopt een glans over de balk en een nieuwe statusregel schuift vloeiend in. Bij Beweging beperken of Rustig drukwerk staat alles stil.
- Minder ruis in HUD en menu's: tijdens een achtervolging verdwijnt een knophint die toch niet kan; de regel Volg de gele route staat alleen bij de eerste drie verhaaldoelen; het verhaaloverzicht heeft één gele Doorgaan (in de rail).
- De kaart opent de eerste keer zonder uitlegvenster: de tip komt pas als je in het zoekveld klikt. De Hulp-knop toont de hele uitleg.
- Besturing > Controller toont per knop kolommen Te voet, Rijden en Menu. Standaard herstellen staat onderaan Instellingen.
- Spullen: een vinkje op wat je aanhebt, het geld achteraan (het bedrag staat bovenin). Het laadscherm toont het evenement van vandaag met een kalendericoon.
- Missie mislukt: de eindkaart zegt met welke toets je meteen opnieuw probeert.
- Menu's opgeruimd na een UX-audit (docs/AUDIT-UXUI-23-11.md): de knop Toetsenbord naast een invulveld heeft een rand en leest niet meer als kop; Land en bedrijf toont zonder bezit alleen de volgende stap; de tour bij Loopbanen toont de dichte stops als één regel; in het pashokje heten de winkeltabbladen Winkel; Q en E heten overal tabblad en staan ook in de toetsregel van het Overzicht.
- Personages: mensen knipperen nu met hun ogen (elk in eigen ritme, soms twee keer kort na elkaar, ook in cutscenes), hebben handen met vingers, blosjes op de wangen en een eigen gezicht in rust (neutraal, vriendelijk of nors, met lachlijnen bij ouderen). Elke voorbijganger heeft een tikje andere kleuren in shirt, broek en huid, een breder bereik in lengte en postuur en soms een geverfd kapsel, zodat twee mensen in hetzelfde shirt niet meer als kopieën naast elkaar lopen.
- Personages: Tessa's lange haar hangt niet meer als een zwart vlak voor haar gezicht in close-ups (de lokken beginnen achter de slaap, bijna zwart haar heeft een warme ondertoon en de binnenkant van een lok is niet meer pikzwart); dat geldt voor iedereen met lang of golvend haar. De hand loopt taps uit de pols en steekt niet meer als blok uit de mouw van Tammo's jack.
- Lopen: wie begint te lopen duikt kort naar voren en wie stopt wiegt even terug; de ademhaling bij stilstaan is beter te zien.
- Samen spelen: niets hiervan staat in een snapshot of bericht; elke speler rekent het lokaal uit hetzelfde zaad en dezelfde loopsnelheid, dus iedereen ziet dezelfde looks. Het knipperen is puur visueel en per scherm eigen.
- Vogels en zeehond: duiven en meeuwen slaan sneller neer dan op, zweven (de duif met de vleugels in een V, de meeuw met de geknikte vleugel), hellen in de bocht met een staart die meestuurt, landen met de poten naar voren en een open staart, en trekken in de lucht hun poten in. Op de grond knikt de duif met zijn kop bij het lopen, kijkt hij met schokjes rond, pikt hij en koert hij af en toe (hals op, buigen, draaien); de meeuw roept en strekt zijn vleugels. In de duivenmodus doen jij en je zwerm hetzelfde, en glanst de nek van groen naar paars. De gans heeft eigen poten met zwemvliezen en vleugels die hij uitslaat, waggelt, rukt aan het gras en blaast met een lage hals als je te dichtbij komt. De zeehond heeft voorflippers, vlekken, snorharen en grote ogen, zwemt met zijn achterflippers, steekt zijn kop omhoog en ligt soms op de kant, vanwaar hij bij schrik naar het water kruipt. Samen spelen: lokaal in ieders eigen spel; alleen of een zeehond op de kant ligt gaat mee naar de gast (in een bestaand veld van het dierenbericht).
- Voertuigen: elk voertuig met openende deuren heeft nu een zichtbare naad rond het deurpaneel en een handvat, ook als de deur dicht is. Een open deur heeft dikte en een bekleding aan de binnenkant, en je kijkt in het interieur in plaats van in een zwart vlak. Hoge cabinedeuren (vrachtwagen, trekker) hebben een dicht onderpaneel met de ruit erboven.
- Trekker-limo van Jelle: opnieuw gebouwd met een echte trekkerkop (kap, grille, ronde koplampen, noppenbanden), een limousine met wielkasten, witte flanken, glanzende lak, chroom, een rode loper over de kofferklep en achterin twee banken met een barkastje en gouden glazen. De voorwielen sturen, de wielen draaien met de juiste snelheid en er zijn deuren om in en uit te stappen.
- Helikopter: afgeronde motorkap, interieur met stoelen en dashboard, schuifdeur met naad en raampje, bladen met gele tippen.
- Auto's: de gewone personenauto's, de politieauto en de taxi hebben een nieuwe, rondere carrosserie (uit een vrij te gebruiken modelpakket) met alles wat het spel al had: deuren, interieur, sturende wielen, lichten, schade en kleuren. Ze zijn op echte maten gebracht (hoogte 1,42 tot 1,50 m, SUV 1,70) en botsen nu precies zo groot als ze eruitzien.
- Deuren: de carrosserie heeft een echte opening waar de deur zit. Open kijk je de auto in (stoelen, vloer, dashboard), dicht vult de deur het gat. Ook bij de vrachtwagen, de trekker en de trekker-limo. Alle portieren scharnieren aan de voorkant.
- Auto-interieur: achter een open deur staan echte autostoelen (zitting met zijwangen, schuine rugleuning, hoofdsteun) en een dashboard met meters, roosters, middenconsole en stuur. De uitlaat zit nu klein onder de achterbumper en de hybride auto's hebben geen dubbele spiegel meer.
- Voertuigen worden op afstand eenvoudiger getekend (twee niveaus, met een zachte overgang), zodat drukke straten lichter zijn.
- Straatmeubilair: parkbank met latten en gietijzer, afvalbak met deksel en klep, fietsenrek met beugels, bushokje met glas, bank en lijnkaart, paaltje met reflectiebanden. Ze komen uit één register (`propregister.js`) en staan in de stad, het buitengebied en de cutscenes.
- Bussen in het verkeer stoppen bij hun haltes: ze remmen rustig af, gaan met het knipperlicht rechts naar de stoeprand, staan met open deuren een paar seconden stil en voegen links knipperend weer in. Voor een rood licht blijven de deuren dicht. Een auto achter een staande bus haalt in als dat kan en wacht anders netjes. Een live bus (Instellingen) stopt waar en zo lang de echte bus stilstaat.
- Bij de haltes en op de perrons in de buurt wachten nu mensen (gewone stadsbewoners met hun eigen kleren). Komt er een bus of trein, dan lopen ze naar de dichtstbijzijnde deur en stappen in; uitstappers komen uit de deur en lopen weg. Na een tijdje loopt de halte weer vol. Op het perron volgt de drukte het vertrekbord; de oude blokpoppetjes op het perron zijn weg. De aantallen blijven bescheiden.
- Samen spelen: het verkeer, de bussen en hun haltes zijn van wie het spel opende. Een gast ziet de bus stoppen, knipperen en de deuren openen, en tekent de reizigers zelf zodra een bus van wie het spel opende een seconde bij een halte stilstaat; treinen ziet iedereen uit de eigen dienstregeling. Wie er instapt is alleen beeld en kan per speler verschillen; de reizigers van je eigen bus- of treindienst tellen zoals altijd.
- Herkenbare gebouwen in de stad: de Martinikerk heeft nu een hoog koor met veelhoekige koorsluiting, een dwarsschip met kruisgevels, traceerramen tussen steunberen, een leien dak in banen met nokken, goten en dakkapellen, en een koperen dakruiter. De Der Aa-kerk volgt dezelfde opzet. Nieuw met een eigen model: de Sint-Jozefkathedraal (hoge spitse toren, roosvensters), de Synagoge in de Folkingestraat (twee koepeltorens), de Stadsschouwburg (middenrisaliet en toneeltoren) en het Pepergasthuis (rij kleine woningen met poortgebouw en trapgevel). Het Hoofdstation heeft ramen op alle gevels en het dak van het Prinsenhof is opgeschoond.
- 's Avonds branden in deze gebouwen een deel van de ramen. Op afstand worden ze eenvoudiger getekend (en de Martinitoren met 6 in plaats van 70 tekenopdrachten), zodat de stad vloeiend blijft; de kathedraal houdt ook van ver zijn torenspits. Samen spelen: de gebouwen zijn bij iedereen hetzelfde, lokaal getekend.
- Minimap: strakker en scherper. De kaart wordt niet meer door het scherm verkleind (de lijnen waren wazig), de route die je volgt springt eruit met een papieren rand en chevrons, andere plekken worden stil zodra je een doel hebt en het zijn er minder als je hard gaat. Een strakke spelerpijl, een papieren N met een puntje naar noord, rustigere gebouwen en een smallere lijst. Zoomen en draaien gaan vloeiend; met Beweging beperken springt de zoom in twee standen. Samen spelen: alles is lokaal in je eigen spel, er wordt niets verstuurd.
- Titelkaart en trailers: de slogan is nu "Een zomer in Grunn. Kon minder.", met eronder "Tammo en Tessa zijn net afgestudeerd en hebben samen geld voor één patatje."
- Tekst: minder zinnen die als machinetaal lezen. Liedtitels op de radio krijgen alleen een hoofdletter waar het hoort ("Rood licht is een mening"), de Politieboot is één woord, twee Engelse prestatienamen zijn Nederlands (Even lachen, Opgepimpt), drie puntjes zijn overal één teken, meldingen hebben geen gedachtestreepjes meer en een paar winkel- en personageteksten zeggen iets concreets ("Weegt meer dan jij en gaat langer mee").
- Gebouwen kijken naar de straat: de voordeur en de winkelpui zitten aan de gevel die naar een straat kijkt, niet meer aan de langste muur. In de stad stonden ruim 7.400 panden met hun deur of etalage aan de tuinkant of in een steeg terwijl de straat aan de andere kant lag. Samen spelen: elke speler bouwt dezelfde gevels uit dezelfde kaart, er gaat niets over het netwerk.
- Deuren en markiezen op mensenmaat: geen voordeur meer van 1,65 m (een verdieping is nooit lager dan 2,6 m), winkeldeuren zijn minstens 2,05 m en de onderkant van een markies hangt minstens 2,1 m boven de stoep, zodat je er niet meer met je hoofd tegenaan loopt.
- Winkelborden: de letters worden niet meer uitgerekt of samengeperst; het bord krijgt een canvas in zijn eigen verhouding en een smal bord toont hele woorden in plaats van een afgekapt woord.
- Bomen in een laan met een gemapte hoogte verschillen een paar procent in hoogte, zodat een rij niet meer als gekopieerd oogt.
- Geld en politie: de grote blauwe tas telt nog steeds als pantser, maar het pandjeshuis koopt hem niet meer als vest terug (tien tassen voor een tientje leverden zestig euro op). Een geldwagen die vanzelf in het verkeer verongelukt geeft je geen ster meer, na DOOD of OPGEPAKT begin je zonder opgebouwde warmte van kleine overtredingen, en sluit je het spel terwijl een zakkenroller met je portemonnee wegrent, dan ben je dat geld niet kwijt. Samen spelen: per speler.
- Opslaan: wie het spel sluit op het DOOD- of OPGEPAKT-scherm betaalt de boete toch; een wapen met oneindige munitie blijft na het laden in je hand; een nieuwe kalenderdag of een andere moeilijkheid wordt meteen bewaard; de duifrecords van de ene saveplek lekken niet meer naar een andere.
- Missies: na hervatten bij een hervatpunt loopt de medailletijd door (bewust mislukken maakte 'snel' makkelijker), en Opnieuw beginnen verplaatst je niet meer als er tijdens het overvloeien een bijbaan, activiteit of filmpje begon.
- Slapen: een middagdutje tot de volgende ochtend schuift nu ook de datum op.
- De tuningwerkplaats houdt de wereld stil zolang hij open is (de pauze duurde één beeld).
- Spraakbubbels staan boven het hoofd van de spreker, ook op een dijk of in een kuil; duiven bij een voerplek staan op de stoep in plaats van half in de stenen.
- HUD: de toetsregel in de doelkaart schuift niet meer in de doelregel. Instellingen: de kop Hulp heeft lucht, de uitleg onder een rij is beter leesbaar en de focusrand om een tab is dunner.
- Laadscherm: je rijdt pas weg als het scherm helemaal weg is, niet al tijdens het vervagen. Samen spelen: een gast die nog op de eerste wereldstand van wie het spel opende wacht, ziet het scherm niet meer na 12 seconden sluiten; het wacht tot de wereld er is (hooguit 45 seconden).
- Nieuwe dieren in de provincie: reeën, vossen en hazen op de akkerranden (de haas gehurkt met een ronde, hoge achterhand, lange achtervoeten plat op de grond, oren met zwarte punten en een wit staartje, die wegspringt als je te dichtbij komt), ezels, alpaca's en varkens op erven aan de dorpsrand, en zeldzaam, 's nachts in de grensstreek, een wolf. Eerst hoor je hem huilen en zie je sporen; op 30 m blijft hij staan en kijkt hij je aan, kom je dichterbij, dan valt hij aan en bijt hij (schade zoals elke klap, zonder bloed). Een auto of hard op hem afrennen verjaagt hem, en zonder mensen in de buurt kan hij een schaap uit de wei halen. De modellen en bewegingen komen van Quaternius (CC0). Alle dieren hebben nu de echte maat (schofthoogte uit het dierenregister): de reiger en de kat zijn kleiner, de gans en de zeehond groter, het schaap minder hoog. De dieren in de wereld en het weidegebied tekenen op afstand een lichtere versie met een vloeiende overgang, en de kuddes buiten het dichtbij-bereik ook. Poten blijven op afstand gewoon zichtbaar. Een gevangen vis heeft nu zijn eigen vorm, kleur en echte lengte: een snoek van 70 cm met een eendensnavel, een kronkelende paling, een groene baars met oranje vinnen, een zilveren blankvoorn met rode vinnen, een hoge grijze brasem en een bronzen karper; hij spartelt aan de lijn. Dezelfde vissen zwemmen ook in de grachten en sloten. Het dierenboek telt nu twintig dieren. Samen spelen: de dieren leven in de wereld van wie het spel opende; een wolfsbeet komt alleen aan in het spel van wie gebeten wordt.
- Instellingen › Beeld: de rij Benchmark heet nu Prestatietest, net als het scherm erachter, met de knop Test starten. Samen spelen: lokaal in je eigen menu; de test zelf kan tijdens Samen spelen nog steeds niet.
- Pauzemenu › Overzicht: één bron per cijfer. Het voortgangsblok zegt "nog niets van 71" in plaats van "0 van 71 · 0%", en de tegel Prestaties staat er niet meer naast als het blok de prestaties al telt. Samen spelen: lokaal in je eigen menu, met je eigen voortgang.
- Einde van een missie: de kaart heeft de naam van de missie als titel ("Het museum stond er al zo"), met Missie geslaagd of Missie mislukt als label en de reden en de beloning eronder. Een minigame houdt zijn eigen uitroep. Samen spelen: de kaart is van wie de missie speelt; een gast leest de uitslag zoals voorheen in zijn eigen melding met de missienaam.
- Rijden met een controller: het stuur volgt de stick nu directer (volle uitslag in een tiende seconde in plaats van een vijfde); met het toetsenbord stuurt het wiel zoals voorheen. Samen spelen: lokaal per speler; een gast aan het stuur stuurt zijn stickwaarde mee en wie het spel opende past dezelfde regel toe, zonder nieuw bericht.
- Pauzemenu › Cheats: geen lege kop Acties meer, de groep schakelaars heet Aan of uit, de drie tegels die de badge herhaalden zijn weg en de zin bovenaan zegt "Prestaties tellen gewoon mee zolang je geen cheat aanzet." Samen spelen: ongewijzigd; met meer spelers blijven cheats uit.
- Bijbanen: de slotregel van een dienst kijkt naar het aantal betaalde klussen, niet naar de reeks. Vijf klussen met een aanrijding halverwege is nu een goede dienst in plaats van een magere. Samen spelen: de slotregel is van wie de dienst draait; geen nieuw bericht.
- Instellingen › Moeilijkheid: de kiezer voor het niveau staat bovenaan, met daaronder alleen de uitleg van het gekozen niveau. De drie niveaus naast elkaar staan in het zijpaneel, de regel over Samen spelen is een label in plaats van een alinea. Samen spelen: ongewijzigd; politie en verkeer kies je samen, de rest is van jezelf.
- Moeilijkheidskaart bij een nieuw spel: elk niveau toont met een icoon, een woord en blokjes hoe het zit met tijd, politie en verkeer (Ontspannen: ruim, rustig, rustig; Uitdagend: krap, scherp, druk). Samen spelen: de kaart is van wie een nieuw spel begint; er gaat niets over het net.
- Instellingen › Geluid: Geluid in één keer uit is één schakelaar, met de toets U in de uitleg in plaats van een losse luidspreker en letter ernaast. Het ondertitelvoorbeeld staat op een plaatje van de Vismarkt in plaats van op een groene vlek. Samen spelen: lokaal in je eigen menu.
- Kaartlaag Te koop: de perceelkaart toont bovenaan de vorm van het perceel zelf (noorden boven) en zet oppervlakte, bodem en verwachte opbrengst voorop. Zonder bekende omtrek komt er geen plaatje. Samen spelen: lokaal; een perceel van een medespeler toont dezelfde vorm.
- Winkels: de toetsbalk onderin gebruikt dezelfde toetsplaatjes als het pauzemenu (gevulde pijlen, een Enter-plaatje in plaats van het woord), en de toetshint in de gele koopknop is groter. Samen spelen: lokaal in je eigen scherm.
- Laadscherm: de statusregel onder de balk is op een groot scherm groter en iets vetter, zodat hij naast het logo en het bord te lezen is. Samen spelen: ongewijzigd; een gast ziet dezelfde regel als hij wacht op wie het spel opende.
- Samen spelen, kaart Je naam: het akkoord is een schakelaar zoals in de menu's in plaats van een standaard vinkje, Doorgaan en Terug tonen hun toets (Enter, Esc) in de knop en Meer info is beter leesbaar. Samen spelen: de kaart is van wie Samen spelen kiest; er verandert niets aan wat er gedeeld wordt.
- Samen spelen: raakt je kogel als gast iemand of een voertuig, dan zie je nu ook de vier streepjes van de raakbevestiging. Wie het spel opende stuurt alleen jou een klein bericht met de plek; de andere spelers zien niets extra.
- Tankwagen van Us Mem Vet (M07, de cutscenes, de trailer en de winkel): opnieuw gebouwd. Een blauwe kantelcabine met wielkast, grille, zonneklep, dakspoiler, spiegels en opstap, en een ronde rvs-tank met gebolde koppen, spanbanden, een loopbrug met dekselputten, een ladder, een aftapkraan met rood handwiel, slangkokers, een pompkast en dubbellucht achter. De belettering ligt gebogen op de tank. Dichtbij, halverwege en ver heeft hij elk een eigen detailniveau, met een zachte overgang.
- Tankwagen rijdt zwaar: hij trekt traag op, remt lang (uit 80 km/u ongeveer 39 m), rolt lang door, neemt bij snelheid wijde bochten, stuurt trager, helt over in de bocht en duikt bij het remmen. De camera staat iets verder weg. Een volle tank duw je ook minder makkelijk opzij. De AI-tankwagen die in M07 vlucht, rijdt zoals eerst. Samen spelen: het rijgedrag hangt aan het model (de tank reist al mee in het voertuigbericht), het model en de detailniveaus ziet een gast ook; de belettering reist niet mee, dus een gast ziet een kale rvs-tank (zoals eerst).
- Vrachtwagens klinken als een lage diesel in plaats van als een gewone auto.
- Trailer en benchmark: de tros gele bollen boven de tankwagen op de Europaweg is weg. Uit de aftapkraan lekt nu een spoor frituurvet op het asfalt. De tekst is *Dertienduizend liter frituurvet.* (Europaweg) in plaats van *Al het vet van Grunn.*
- M07 Al het vet van Grunn: bij de groothandel staan vaten frituurvet naast de tankwagen en de snackbarhouders hebben jerrycans bij zich; bij de Oosterpoort staan de eerste gevulde jerrycans en een vat op de grond. Vat en jerrycan komen uit het centrale register, met drie detailniveaus.
- Personages die leven: wie praat beweegt zijn mond mee met de stem (in cutscenes en aan tafel; zonder geluid op een eigen ritme), een lach of schrik is aan de mond te zien, en wie luistert kijkt de spreker ook omhoog of omlaag aan.
- Personages die leven: voeten staan op de grond op hellingen en trappen (de heup zakt mee naar de lage voet), de handen van een bestuurder draaien mee aan het stuur en een fietser houdt de handvatten vast, ook als het stuur draait.
- Cutscenes: een acteur die rent zwaait verder met zijn armen en helt naar voren, met een vloeiende overgang van lopen naar rennen; wie stilstaat wisselt af en toe van houding.
- Samen spelen: voeten, handen, blik en mond rekent elke speler lokaal uit wat hij al ziet (positie, snelheid, grond, stuurstand); er gaat niets extra over het netwerk.
- Mensen: alle mensen zijn nu de nieuwe, modulaire mensen van Quaternius (CC0): voorbijgangers, in cutscenes en als speler, met hun eigen animaties en die uit de Universal Animation Library: zitten, rijden, zwemmen, springen, hurken, praten en een val zonder bloed. Iedereen behoudt de eigen kleding; ogen knipperen en de mond beweegt met de stem. Aan het stuur en op de fiets sluiten hun handen zich om het stuur. Ze houden wapens in een gesloten hand, richten, schieten en slaan met hun eigen bewegingen en dragen een bank of matras met beide handen; in eerste persoon zie je je eigen onderarmen met mouw en vuist. Verre voorbijgangers (vanaf 75 m) lopen als lichte menigte mee, zodat een drukke straat ver weg niet leeg is en het spel er niet zwaarder van wordt. Met `?mensen=oud` komen de oude mensen terug, als noodschakelaar.
- Binnencamera in voertuigen: de camera kijkt per soort voertuig iets omlaag, zodat het stuur onderin beeld staat in plaats van eronder te verdwijnen.

## [0.65.0] - 2026-11-22

Samen spelen met vier echte vensters getest, een ronde zeefdruk-menu's (Spullen, Loopbanen, Boerderij, zoeken), echte voetstappen en weergeluid, AAA-aankleding van de missies van akte 1 tot en met 4 en een snellere start. Pre-release voor de speeltest.
- Meldingen: geen eindeloze rij meer bij snel doorspelen. Tips en uitlegkaarten die te lang wachten verdwijnen (na 20 s, belangrijke na 45 s), meer dan twee wachtende prestaties worden één kaart "N nieuwe prestaties" (ze blijven gewoon bij Prestaties staan), de rij houdt hooguit 12 meldingen vast en er komt nooit meer dan één melding per 4 seconden. Gevaar, politie en missies gaan altijd door.
- Benchmark: hij begint meteen. De keuzekaart Alleen of Samen, de Samen-wizard en de naamkaart komen er niet meer tussen, ook niet als je de benchmark uit Instellingen > Beeld start; een benchmark is altijd lokaal en solo, en je laatste keuze blijft staan.
- Benchmark: na afloop (of met Esc) ga je terug naar je eigen spel. Je spel wordt eerst bewaard en precies die plek wordt weer geopend; er komt geen kaart Nieuw verhaal of Hoe pittig meer tussendoor en je voortgang per opgeslagen spel verandert niet. Lukt bewaren niet, dan start de benchmark niet.
- Benchmark: tijdens Samen spelen (voor wie het spel opende én wie meedoet) is hij niet beschikbaar, want hij herlaadt het spel en zou de sessie voor iedereen verbreken. Is je spel niet echt bewaard (bewaren staat uit of je zit in een reis), dan meldt het spel "Bewaar eerst je spel" en start de benchmark niet.
- Desktopversie: het klembord is alleen nog bereikbaar voor het eigen spelvenster.
- Benchmark: de meting begint pas als de wereld rond de eerste plek klaar is (tegels, gebouwen, wegen en plaatsing), voor elke grafische stand. Daardoor is de eerste stand niet meer zwaarder bestraft dan de rest door gebouwen die nog verschenen.
- Technische info en foutrapport kopiëren werkt ook in de desktopversie (via het klembord van de app, met terugval), en de benchmarkknop zegt of het gelukt is.
- Doorgaan: een opgeslagen spel van buiten komt binnen in het appartement uit als het verhaal daar verdergaat (een avond thuis), zodat de scene niet speelt terwijl je buiten staat. De opening haalt je eerst netjes uit de flat en brengt je daarna, na Doorgaan, weer naar boven. Een scene in de woning start nooit zonder dat je erin staat. Samen spelen: lokaal per speler; een gast blijft bij wie het spel opende buiten.
- Jouw steiger: het water achter de flat in Paddepoel is een doodlopende vijver, waar je boot aan de kant bleef haperen en niets te varen was. De boten liggen nu aan een steiger op open water van de vaart ten noordwesten van Paddepoel, met ruim water rond de romp en een vaarroute naar de binnenstad en het Lauwersmeer; de marker op kaart en minikaart blijft stil staan.
- Toetsenbordknop naast zoekvelden: een klik op Toetsenbord (kaart, Spullen, Prestaties, Samen spelen) maakte het hele scherm onzichtbaar of kapot, omdat de knop dezelfde klassenaam had als de staat van het schermtoetsenbord. De knop is nu klein, werkt met de muis en laat het veld met rust. Samen spelen: het toetsenbord is van de speler zelf (lokaal), niets gaat naar anderen.
- Samen spelen: de eerste keuze (Meedoen of Open je spel) is twee grote kaarten met hun uitleg, en Toestemming intrekken staat achter Meer acties. Gasten en hosts zien dezelfde stappen als eerst.
- Kaart: de voortgangsregel hangt onder het zoekveld in plaats van onder de titel, en de legenda staat boven de bronvermelding met lucht tot de rand.
- Garage: opent op Alles en onthoudt je eigen tabkeuze tijdens het spel. Kop, tabs en lijst delen nu dezelfde paginamarge (ook in Spullen, Land en bedrijf en Loopbanen); het paneel rechts houdt ruimte tot de scrollbalk.

- Achtervolgers: Jelles limo in De colonne was een gewone auto (een model dat niet bestond) en is nu de herkenbare trekker-limo, ook voor een medespeler bij Samen spelen. Achtervolgers die jou aanvallen staan als gevaar op de kaart, hun snelheid blijft eerlijk begrensd en een achtervolger telt nooit als ontdekt voertuig in de garage.
- Scrollbalken zijn overal gelijk: dun, met een ronde inktduim op een lichte baan en een duidelijke hover. De grijze standaardbalk is weg en lijsten waar de balk eerder verborgen was (menulijsten, Samen-spelen, nieuws, dialogen) tonen hem nu wel. Waar nog meer inhoud boven of onder staat, vervaagt die rand. Met de rechterstick scrolt het eerste scrollgebied met meer inhoud, ook als de focus ernaast staat.

- Het menu toont pas wat je in het verhaal hebt tegengekomen. In een nieuw spel staan Land en bedrijf, Voetbal, het Visboek, de percelen en standplaatsen op de kaart en de snackketen er nog niet: de boerderij komt met Tessa, panden en ondernemen met Sjabbe, voetbal in Veendam en de snackwagen als laatste. Vakken die nog dicht zijn staan niet meer in de lijst. Opent het verhaal een onderdeel, dan meldt het spel dat rustig (Nieuw in je menu: Land en bedrijf). Heb je al een akker, pand of club, of een bestaand spel, dan zie je alles meteen. In Samen spelen volgt het menu per speler zijn eigen verhaal.
- De volledige kaart loopt soepeler bij het zoomen en slepen: de namen en vaste pictogrammen worden tijdens het bewegen als beeld meegeschoven en pas na een korte stilstand weer scherp getekend, in plaats van elke frame helemaal opnieuw. Het uiterlijk blijft hetzelfde. Alleen je eigen weergave; Samen spelen verandert niet.

- Twee nieuwe filmpjes van Tammo en Tessa bij het begin van een carrière, elk van ongeveer anderhalve minuut en over te slaan. Voetbal: bij je eerste training op het sportpark van je club staat Tessa in het clubtenue van de Talentenklasse, regelt Tammo de zaken als zaakwaarnemer (met een map) en heeft trainer Eppo een scherpe tong. Landbouw: bij je eerste perceel staan Tessa en Tammo aan de weg met de akte, geeft buurman Aldert de sleutel van de schuur en leent hij zijn trekker uit, terwijl Tammo zegt dat hij geen verstand van koeien heeft. Ze starten pas als het rustig is (geen menu, geen melding, geen missie) en één keer per speler; overslaan telt als gezien. Bij Samen spelen ziet wie de carrière start of het perceel koopt de scène, en kijken de meespelers hem lokaal mee.
- Nieuw spel begint echt leeg: prestaties, verkende kaart, veroverde gebieden, ontdekte voertuigen, loopbanen, bezit, boerderij, visboek, hengeltuig, voetbalcarrière, reputatie, tuning, het recapkaartje en de hulpstand horen nu bij je save in plaats van bij het apparaat. Een nieuw spel toont dus 0% verkend en geen veroverde gemeenten, en de opening speelt weer. Een bestaande save behoudt wat het apparaat al had (de laatst bewaarde save erft het, niets gaat verloren); een andere save kiezen in een lopend spel laadt het spel opnieuw. Instellingen, toegankelijkheid, tutorials, foto's en radio blijven bij het apparaat.
- Garage: bij een nieuw spel stond de politieauto meteen in je garage en gold hij als ontdekt, omdat de prestatie "Foetsie" van een eerder spel meetelde. Voertuigen die aan een prestatie hangen (politieauto, politieboot) tellen nu alleen als je de prestatie in dit spel haalt; een bestaand spel behoudt wat hij al had.
- Missies: begin je na een mislukking opnieuw bij een hervatpunt, dan tellen je keuzes van daarvoor nog mee (de bondgenoot in De colonne, de bakscore, een overgeslagen stuk van de inbraak). Eerder was je die kwijt.
- Missies: mislukt of stop je een achtervolging, dan wordt het vluchtende voertuig weer gewoon verkeer. Het bleef eerder als missiedoel rondrijden en bij elke nieuwe poging kwam er een bij.
- Samen spelen: wie langer dan twee minuten weg was en daarna opnieuw aansluit, ziet de wereld weer bewegen en krijgt de spelerslijst en de opdrachten weer binnen (de wereld bleef eerst stilstaan).
- Pandjeshuis: een vol waterpistool levert niet meer op dan het kost (geen gratis geld meer door kopen en verkopen).
- Samen spelen: blaast een gast de geldwagen op, dan krijgt hij de ster en niet meer wie het spel opende.
- Opslaan: sluit je het spel (of druk je op F5) terwijl je dood of opgepakt bent, dan begin je de volgende keer met volle gezondheid in plaats van met 1. Bij het eenmalig overzetten van oude prestaties blijven je missierecords op de andere moeilijkheidsniveaus bewaard. Samen spelen: geen verschil, elke speler bewaart de eigen gezondheid. Nog niet in beeld bekeken.
- Tikstand rennen: het rennen laat pas los na driekwart seconde stilstaan, op elk scherm even lang (op een snel scherm was dat al na een kwart seconde).
- Besturing: een omgezette toets werkt nu ook terwijl je Ctrl (bukken) ingedrukt houdt, en blijft niet meer hangen als je hem loslaat met Ctrl of Alt nog ingedrukt.
- Gelede bus: wie achter een rijdende bus de aanhanger aantikt, krijgt geen frontale klap op volle snelheid meer; de botsing telt het snelheidsverschil met de bus. Een achteruitrijdende bus duwt een auto nu ook echt weg. Nog niet in beeld bekeken.
- Laadscherm: de wereld staat nu echt stil achter het laadscherm en de reisscène (de klok, het verkeer en de politie liepen na één beeld gewoon door en je kon ongezien sturen); een tweede sprong terwijl het scherm openstaat wacht op de nieuwe plek, en de buurt wordt achter het scherm sneller opgebouwd.

- Twee nieuwe filmpjes van Tammo en Tessa bij het begin van een carrière, elk van ongeveer anderhalve minuut en over te slaan. Voetbal: bij je eerste training op het sportpark van je club staat Tessa in het clubtenue van de Talentenklasse, regelt Tammo de zaken als zaakwaarnemer (met een map) en heeft trainer Eppo een scherpe tong. Landbouw: bij je eerste perceel staan Tessa en Tammo aan de weg met de akte, geeft buurman Aldert de sleutel van de schuur en leent hij zijn trekker uit, terwijl Tammo zegt dat hij geen verstand van koeien heeft. Ze starten pas als het rustig is (geen menu, geen melding, geen missie) en één keer per speler; overslaan telt als gezien. Bij Samen spelen ziet wie de carrière start of het perceel koopt de scène, en kijken de meespelers hem lokaal mee.
- Voetbalcarrière: als Trainer of Manager kies je zelf de opstelling. Bij Trainer en Manager staat bij elke speler een knop om hem vast in de basis te zetten of op de bank te houden (hooguit acht per lijst); "Los" of "Laat het spel de beste elf kiezen" zet het terug. De keuze telt voor je eigen wedstrijd en de coachwedstrijd. Samen spelen: de keuze is van je eigen carrière, een medespeler ziet haar niet. Nog niet in beeld bekeken.

### Radio
- Veenvuur FM: een metalzender (106,6, DJ Zware Dieuwke, doodshoofdje bij de zender in Instellingen > Geluid en bij de snelheidsmeter) met zes nieuwe metalnummers (Zware Klei, Kleimonster, Terpdonder, Stalen Stuur, Ridder Roelof en de Roestbak, Hemelhoog Hendrik en het Weidse Orkest). De nummers draaien alleen op deze zender, nooit tussen de G-Music-hits; met minder dan zes staat hij als "Binnenkort" in de lijst. Vrachtwagen, bestelbus en kluiswagen zetten hem op; is hij Binnenkort, dan blijft de wereldradio zoals hij was. Samen spelen: de zender is van de speler zelf; in een gedeeld voertuig kiest de bestuurder en volgt een passagier (of stemt), en een gast voor wie de zender Binnenkort is valt terug op G-Music. Geen beloning en geen voortgang. Nog niet beluisterd of in beeld bekeken (docs/MUZIEK-METAL-22-11.md).
- Radio Noordkust en Nachtjazz Radio: twaalf kustteksten en zes jazzprompts staan klaar voor Gemini (docs/MUZIEK-NOORDKUST-22-11.md); er zijn nog geen nieuwe nummers gemaakt, dus Noordkust blijft "Binnenkort" tot er minstens 12 nummers zijn (nog niet beluisterd).
### Stabiliteit
- Het spel toonde de rode kaart "Er ging iets mis" (TypeError bij het opbouwen van een gebouw) als het geheugen voor gebouwonderdelen vol zat met gebouwen die nog in beeld waren: het gebouw dat net gebouwd werd, raakte dan zijn eigen onderdelen kwijt. Dat gebouw blijft nu altijd staan (#1283).
### Cheats vrijgespeeld in het verhaal
- Cheats zijn niet meer vanaf het begin beschikbaar: Bert op het Stationsplein stopt Tammo na "Kieken van boven" (missie 4, akte 1) een valsspeelbon in de jaszak. Een kaart meldt "Cheats vrijgespeeld" en daarna staat Cheats in het pauzemenu. Daarvoor bestaat het onderdeel niet, ook niet via de kaart of een sneltoets. De schakelaar "Cheats in het menu" in Instellingen is weg, en de koppen Acties en Cheats verschijnen alleen als er iets onder staat.
- Per speler: het vrijspelen zit in je eigen opgeslagen spel (`streken.open`, opslagversie 11) en volgt je eigen verhaal. Een bestaand opgeslagen spel voorbij missie 4 heeft Cheats meteen open, een eerdere krijgt ze bij die missie; niets gaat stuk en niets wordt aangezet. Cheats blijven prestaties uitzetten zoals eerder (uiterlijk-cheats, teleporteren en Voertuig hier niet).
- Samen spelen: de regels van #452 blijven: met meer spelers zijn cheats uit voor iedereen, dus niets raakt een ander zonder dat iedereen erin zit. Het vrijspelen zelf is van jezelf; een gast die het mist, krijgt het in zijn eigen verhaal. Bediening: toetsenbord en controller als de rest van het pauzemenu.

### Garage
- Garage: een voertuig staat pas in de garage als je het kent. Ontdekt is wat je ooit bestuurd of ingestapt bent, of gekocht of in bezit hebt (winkel, Bezit, beloning, tuning). De rest blijft verborgen, zonder naam, met "x van y ontdekt" bovenaan en "Nog n te ontdekken" onderaan de lijst. De eerste keer instappen geeft de melding "Nieuw voertuig ontdekt", pas nadat het laadscherm weg is. Wie al voertuigen bezit, houdt die zichtbaar: geen savebreuk. De Escapade is altijd ontdekt. Samen spelen: ontdekt is per speler en blijft lokaal (gde-garage-ontdekt-v1, nooit in een savegame); alleen jouw eigen instappen telt, en een gast kent het model van een voertuig van de opener niet, dus die telt pas na kopen of zelf bezorgen. Test: scripts/garageknown_test.mjs.
### Prestaties op Normaal (perf-60-normaal, 22-11)
- Minder werk bij elke tegelwissel: de lijst van alle wegen en gebouwen uit het ruimteraster wordt per rasterwijziging één keer opgebouwd in plaats van door elke lezer opnieuw (wegen, kruispunten, routes, gras), en het dichtstbijzijnde wegstuk (straatmeubilair, plaatsing) rekent zonder tussenobjecten (1,6x sneller in de microbench, dezelfde uitkomst). Geen zichtbare wijziging; de 60 fps op Normaal is hiermee nog niet gehaald (zie docs/PERF-60-NORMAAL-22-11.md).
### Moeilijkheid
- Het hoofdpad van elke missie is op elk niveau te halen: een nieuwe haalbaarheidsaudit (`node scripts/missie_haalbaarheid_audit.mjs`) vergelijkt elke tijdslimiet en medailletijd met de duur van de gesprekken, de wachttijden en de reistijd, en keurt doelen af die krapper zijn dan een foutloze poging. Een strak doel blijft een optionele uitdaging (medaille), nooit een voorwaarde voor het verhaal. Het Loket en Kieken van boven eisten een medaille binnen een minuut; dat is nu drie minuten, op de kaart en in de uitslag. Open, dicht (de elf bruggen) had met 10 minuten te weinig tijd voor wie geen brug mist en kreeg 16 minuten en 40 seconden.
- Boete bij aanhouding: een nieuwe optie bij Instellingen > Moeilijkheid. Ontspannen vraagt de helft, Uitdagend anderhalf keer zoveel (nooit meer dan een vijfde van wat je bij je hebt); Standaard blijft zoals het was.
- Samen spelen: de moeilijkheid van de wereld (politie en verkeer) is een gezamenlijke keuze en geen hostrecht. Met meer spelers vraagt een wijziging van het niveau of van een wereldoptie akkoord van de groep (J of N, geen antwoord is nee); een gast krijgt een melding en vraagt het wie het spel opende. Wat van jezelf is (schade, hulp, tijd, medailles, beloning, boete) kies je zelf; je voortgang blijft per speler. Je bewaarde spellen veranderen niet.
### Lopen en schieten
- Lopen heeft gewicht: je zet aan en loopt een halve stap uit in plaats van in één beeld van stilstaan naar vol tempo te springen (vanuit een sprint ongeveer 35 cm uitloop, binnen een kwart seconde stil). De loopcyclus volgt de echte snelheid, dus de voeten glijden niet.
- Schieten: gebukt en stilstaand schiet je vaster en met minder terugslag, sprintend wilder; stilstaand is het zoals het was. Raakt je kogel iemand of een voertuig, dan zie je daar kort vier witte streepjes als bevestiging (geen beweging bij Minder beweging). Samen spelen: de vaste hand geldt ook voor het schot van een gast; de streepjes ziet alleen wie het spel opende, een gast nog niet. Er gaat niets extra over het net.

### Taal
- Stad, Ommeland en Grunn: wat de stad Groningen zelf is heet nu "de Stad" (de Martinitoren, bruggen en grachten, de wijken, de rondvaart), de rest van de provincie "Ommeland", en "Grunn" blijft voor het geheel, de slogans en het gevoel, zonder lidwoord. De locatieregel toont "wijk · Stad", het straatpraatkaartje "Opgevangen in de Stad" en het onweerbericht in de stad "Onweer boven de Stad". Het station heet overal Station Groningen. 20 gesproken regels (Tammo, Tessa, Rikus, Berend, Jelle en de rondvaartgids) zijn aangepast en wachten op een nieuwe opname (scripts/voice_wacht.json). De regel staat in docs/TAALREGEL-STAD-OMMELAND-22-11.md en wordt bewaakt door scripts/stad_grunn_test.mjs.
### Het Loket (M03), opgeruimd
- De hal van het Loket is netter en leesbaarder: het glas staat nu echt voor de loketten (het stond dwars), de palen staan tussen de ramen in plaats van voor de bediende, het nummerscherm hangt onder het plafond boven de rij (het stak half door de zijwand), het plafond is licht, de borden A, B en C zeggen ook LOKET, en de rode touwen zijn dikker. De bediende staat achter de balie, de wachtenden staan in de hal en niet tussen de bedienden, de bewaarder staat niet meer in de balie en Jelle loopt via de hal naar de deur in plaats van door de muur.
- De medaille van Het Loket vraagt binnen 3:00 in plaats van 1:00: de gesprekken lopen op de klok mee en één minuut haalde niemand.
- Samen spelen: de missie is van wie het spel opende (de wereld); een gast die meedoet (J bij Meedoen) staat mee in de hal en ziet dezelfde scènes en de balie. Voortgang en beloning zijn per speler (#429); valt iemand weg, dan gaat de rest door, en wie later aansluit stapt bij de eerstvolgende stap in. Dekking: binnenset_test, interior_scene_test en cutscenes_akte1_test (geen nieuwe Samen-spelen-test nodig, de regels zijn niet veranderd).

### Pauzemenu en instellingen
- Toetsen in het menu staan als toetsplaatje in plaats van ruwe {ACCOLADES}: bij Instellingen (radio, schakelen, camera, vaste toetsen), de bindnotities, de benchmarkvraag en de fototips (#1257). Overzicht zegt "Stap 1 van 12" in plaats van "Stap 0" en toont geen tegel "0/0 Missies klaar" (#1259).
- Prestaties, Foto's en Voetbal: de brede kopkaart staat recht en schuift niet meer over de tabs en de teller (#1263). Loopbanen: geen negen keer "Open voor je", geen dubbele kop, een herkenbaar racket en trekker (#1264). Garage: geen tab "Alles" bij één categorie en geen "0" bij categorieën zonder eigen voertuig (#1282). Visboek: een pictogram per water (#1270).
- Snackwagen: de tegel heet "Reputatie" en toont "50 van 100" (#1273). Over: ook zonder wijzigingenlijst staan versie, credits en licenties er; Wissen vraagt eerst om bevestiging (#1271). Veroverd zegt niet meer "alles gedaan" als de gebieden nog niet geladen zijn (#1269). Opslaan en stoppen: "Opslagplek" in plaats van "Savegame", en Missie stoppen alleen bij een lopende missie (#1281).
- Instellingen: de omschrijving van Bloed en ledematen en van de kaartrichting past bij de keuze (#1276), Binnenkort in de zenderlijst is een etiket (#1277), de uitleg bij Moeilijkheid staat op dezelfde rand als de rijen (#1275). Activiteiten: overal "Op de kaart" en "Meer details" (#1267). Verhaal > Opdrachten toont zonder open missie het verhaalitem, geen minigame (#1265).
- Samen spelen: alle schermen hierboven zijn per speler; niets verandert aan wat gasten zien of krijgen.
### Kaarten en overlays (UI-kritiek 22-11)
- Reisvraag en reispopup (#1214, #1215): geen "NaN km" of lege afstand meer, een getal (de duur) per optie in plaats van "gratis" bij elke regel, de winst alleen bij Zelf gaan; een reisrij zonder icoon krijgt het icoon van haar vervoerswijze en een kaal getal wordt een bedrag.
- Foutmelding (#1210): één korte zin ("Kopieer het foutrapport en stuur het ons.") en Kopieer als hoofdknop; de technische details zijn er alleen in een ontwikkelrun.
- Missie geslaagd of mislukt (#1204, #1205, #1206, #1217): de donkere titel wordt niet meer dof door de glans, het label raakt de titel niet en "Opdracht geslaagd" staat niet nog eens naast het label.
- Opgepakt (#1208, #1218): het woord boete staat één keer, het bedrag is groot en de stempel blijft binnen de kaart. Nieuw gebied (#1219): een plekicoon in het zegel in plaats van een leeg vierkant.
- Heist-notitie (#1209): het lettertype van het spel en een kopje alleen als het iets toevoegt. Meldingen (#1211): een inktrand om het icoon, een geel icoon op papier is weer te zien.
- Samen spelen, Verbinding weg en spel overnemen (#1220): een papieren kaart met knoppen met de toets erin, zoals de rest van het spel.
- Kaartuitleg (#1212, #1231): een schermlezer zegt "linkermuisknop" in plaats van "LMB". De kaart voor een oud spel (#1226): "Je oude spel blijft bewaard." en een toets (N) op Nieuw spel. Moeilijkheidskaart (#1227): de hulpregel zegt dat Esc Standaard kiest.
- Opgeslagen spellen (#1229): met een of twee kaarten is het paneel zo hoog als zijn inhoud en staat het in het midden. Prestatietest (#1230): Nederlandse titel, koppen boven Route en Lengte en geen dubbele voetregel.
### Gameplay- en inhoudsbugs uit de beeldrondes (22-11)
- Missie mislukt: de eindkaart toont geen beloning meer; falen kost niets maar levert ook niets op (#1187). Achter de eindkaart verdwijnen de doelbalk en de sleutelhints (zoals "Fluit een duif"), zodat de missie echt voorbij leest (#1188, #1189).
- Reis-vraag: geen "NaN km", "gratis" of "€ 0" meer, één getal per keuze (duur, en bij zelf gaan wat het oplevert) en een voetregel die niet meer zegt dat snel reizen tijd kost (#1214).
- Kaart: de schaalbalk staat naast de bronvermelding en niet erover, dus "2 km" wordt niet meer afgekapt (#1190).
- Spraakbubbels van voorbijgangers blijven ook van de nieuwskaart af als de sleutelhints zwijgen (#1198).
- Dichte mist laat de wereld tot 220 m zichtbaar, zodat de Martinitoren niet meer vervaagt tot niets (#1202).
- Geen lantaarnpaal meer voor het Privégarage-bord: een bordvrije zone houdt de kijkkegel vrij (#1196). Een duivenspot is een dunne ring in plaats van een halfdoorzichtige blauwe schijf die op een plas leek (#1194). De onderkant van viaducten en bruggen heeft wat eigen licht en is geen zwart vlak meer (#1192).
- Samen spelen: alles hier is lokaal per speler (eindkaart, hints, kaart, mist); alleen de bordvrije zone en de duivenring zijn wereldgegevens en voor iedereen gelijk. Geen nieuwe berichten, geen test in de testbank nodig.
### Binnenruimten blijven vrij van de wereld
- Straatmeubilair, bomen, stadsprops (banken, bakken, fietsen) en lantaarns steken niet meer door een binnenruimte heen: in een pand, in de binnenset (loket, kantoor, kroeg...) en in Beppe's huis tekent de wereld niets binnen de hal, en voetgangers, verkeer en losse spullen die er stonden of er inliepen worden eruit gezet. Bij naar buiten gaan is alles weer zoals het was.
- Samen spelen: iedere speler bouwt de eigen binnenruimten, dus wie binnen is verbergt de wereld alleen in zijn eigen spel; een medespeler buiten ziet niets veranderen. Wie binnen laadt of binnen verschijnt krijgt de ruimte (en de vrije hal) mee. Niets gaat over het net of in een opgeslagen spel.
### Licht en kleur
- In dichte mist blijft de Martinitoren (en elke andere toren op de skyline) leesbaar: de mist die hem vervaagt wordt minder dicht naarmate de mist zwaarder is (#1202).
- Schaduwen worden zachter naarmate de zon zakt: in het gouden uur zijn de randen tot een derde breder.
- Weilanden in de verte en op streamtegels hebben rustige kleurvariatie in plaats van één egale groene kleur (#1203, #1193).
- Wolken vangen bij zonsopkomst en zonsondergang het gouden licht.
- Samen spelen: alles is lokale weergave per speler; niets wordt gesynchroniseerd.

### Graphics: materialen en detail (sprint 22-11)
- De onderkant van bruggen en viaducten is geen egaal zwart vlak meer: een lichter betonmateriaal met een beetje eigenlicht leest als beton in de schaduw (#1192, #919). Alleen lokaal beeld: bij Samen spelen zien alle spelers het in het eigen spel, er gaat niets over het net.
- Schuin geziene teksturen blijven scherper: elke canvastextuur krijgt standaard anisotropie 4 (borden, gevelversiering, grondtekens) en de wegmarkering 8, zodat zebrapaden, fietssymbolen en putten ver weg niet vervagen. Alleen lokaal beeld.
### Mensen, voertuigen en dieren (sprint 22-11)
- Vier soorten schaap (witte met zwart gezicht, crème met witte kop, grijsbruin, donker met licht gezicht) in de weilanden en op je eigen weide, zodat een kudde niet uit klonen bestaat. Het zaad van elk dier bepaalt zijn soort; geen wijziging in Samen spelen of in opslag.
- Meer kleur in het verkeer: tussen al het grijs, zwart en wit rijden nu ook blauwe, rode, champagnekleurige, groene en zilverblauwe auto's (grijs blijft de meerderheid, zoals op straat).
- De bestuurder van een rijdende auto knippert niet meer aan en uit als de auto rond 70 meter van je rijdt: aan en uit lopen nu met een marge (hysterese), zoals de gevels. Alleen beeld; Samen spelen is niet geraakt.
- Kippen op je weide zijn nu echte kippen (vier kleuren, hennen en hanen met kam, lellen en staart) in plaats van eenden. Het vee op een weide staat niet meer als een rij standbeelden: elk dier krijgt een vaste houding (rechtop, opzij kijkend of grazend). Samen spelen: het vee is per speler (#429); een gast ziet het niet, er verandert niets aan het net.
### Beleving en sfeer (sprint 22-11)

- Ren je rakelings langs een passant (zonder aan te raken), dan roept die je geschrokken na ("Hé, kijk uit!"), met afkoeltijd per persoon en niet als je gezocht wordt. Samen spelen: lokaal.
- Een beschadigde motor sputtert: onder de 40% gezondheid hoest hij af en toe als je gas geeft, vaker naarmate het erger wordt, met een ondertitel ("motor sputtert"). Samen spelen: lokaal geluid van het voertuig dat jij bestuurt.
- Toeter je naar iemand die voor je auto loopt, dan draait die zich om en moppert terug ("Ja, ja, ik loop al!"), met afkoeltijd per persoon zodat het geen geklets wordt. Samen spelen: lokaal, passanten zijn per spel.
- Passanten groeten je nu ook als je rustig te voet langs loopt: soms een zwaai, soms een "Moi!". Nooit als je rent, rijdt, een wapen op hebt of gezocht wordt, en nooit een heel koor tegelijk. Samen spelen: lokaal per speler, een gast ziet de zwaai al via de bestaande groetvlag.
### Een levende wereld
- Zonnige dagen klinken anders (sprint 22-11): op een helder uur tussen 11 en 19 uur praten voorbijgangers over volle terrassen, zwemmen in de Hoornseplas, picknicken in het Noorderplantsoen en het warme zand op de Wadden, in elke streek. Bij regen, mist of onweer blijft het bij de weerpraat van die dag. Samen spelen: decor per speler, zonder voortgang of beloning; het weer en de klok zijn die van de gezamenlijke game.
- Voorbijgangers merken het weer op: als het begint te regenen, onweert, de mist inrolt of de zon doorbreekt, roepen een of twee wandelaars in je buurt na een paar seconden iets ("Daar komt het! Wie heeft er een paraplu?"). Hoogstens eens per 75 seconden, en niet bij het weer waarmee je een spel laadt. Samen spelen: decor per speler, zonder voortgang of beloning; de reactie volgt de eigen lucht.
- Meer nachtpraat: elke streek heeft in de nacht drie of meer gesprekjes en de stad zes (de laatste bus, de snackbar die bijna sluit, de sterren boven het Hogeland, de vuurtoren die maar blijft draaien).
### Flow en bediening (sprint 22-11)
- Samen spelen aansluiten: het scherm Een spel openen / Meedoen / Openbare sessies onthoudt je laatste keuze en zet de focus daar meteen op. Een terugkerende gast drukt dus één keer Enter in plaats van omlaag en Enter. Terug verandert niets. De rol blijft per speler en lokaal (alleen een voorselectie, gde-settings samenRol).
- Reiskeuze: met het toetsenbord kun je nu net als met de controller de markering verplaatsen (Tab, met Shift terug), Enter of spatie bevestigt de markering en 1, 2 en 3 kiezen meteen. Eerder kon alleen de controller door de opties lopen. Pijlen en WASD blijven bij het spel, want het paneel hangt in het spel en je kunt er ondertussen rijden. Samen spelen: de reiskeuze is lokaal, per speler.

### Leesbaarheid en taal (sprint 22-11)
- Kaart en hulp: het Engelse leenwoord voor het punt dat je op de kaart zet heet in alle spelertekst nu "routepunt" (Zet routepunt, Haal routepunt weg, Jouw routepunt, de uitleg, de hints, de besturingslijst en het eerste-keer-scherm). Het routepunt is een het-woord, dus "haalt het weg" in plaats van "haalt hem weg". Lokaal per speler, zoals voorheen: een gast kan een routepunt zetten.
- HUD: de korte melding "opgeslagen" linksonder had geen schaduw en was op een lichte achtergrond (zand, een wit dak) moeilijk te lezen; hij heeft nu dezelfde halo als de rest van de HUD. De toetsen in het wasd-plaatje van het pauzemenu zijn 13 px in plaats van 10,5 px.
- Straatmeubilair: op het krijtbord van het café staat de tijd met een dubbele punt, zoals de klok in het spel (16:00 uur), niet met een punt.
- Getallen: duizendtallen krijgen overal een punt, ook in de prestaties (Verdien €1.000, Haal 5.000 punten), de stuntmissie (1.500 stuntpunten) en de loterij (hoofdprijs €2.500), zoals €10.000 al deed.
- Bezit-uitleg: een kapotte opslag heet "een waarde die geen getal is", niet met een codeterm.
- Nieuwe bewaking (`scripts/tekst_kwaliteit_audit.mjs`, test `tekst_kwaliteit_audit_test.mjs`): speltekst op dubbele spaties, ruwe placeholders, afgekapte zinnen, Engelse restanten (kaartpunt, muisknop en laden in het Engels), Engelse eenheden (het is km/u en meter), Engelse getalnotatie (1.000 en 3,5 km), 12-uursklok en tijden met een punt, kleine letters na een punt, en CSS: tekst onder 12 px en HUD-tekst zonder halo of vlak. Uitzonderingen staan met reden in `scripts/tekst_kwaliteit_allow.json`. Voor Samen spelen verandert er niets: alleen tekst en stijl, per speler lokaal.
### Een levende wereld
- Zonnige dagen klinken anders (sprint 22-11): op een helder uur tussen 11 en 19 uur praten voorbijgangers over volle terrassen, zwemmen in de Hoornseplas, picknicken in het Noorderplantsoen en het warme zand op de Wadden, in elke streek. Bij regen, mist of onweer blijft het bij de weerpraat van die dag. Samen spelen: decor per speler, zonder voortgang of beloning; de tekst hangt aan het eigen weer en de klok van wie het spel opende.

### Spelplezier (sprint 22-11)
- Rakelings-reeks: meerdere echte rakelings binnen 9 seconden tellen steeds zwaarder mee (x1,5, x2 tot x3 van de gewone bonus) en de melding toont de stand ("Rakelings x3"). Een botsing breekt de reeks. Samen spelen: de reeks is per speler, lokaal, net als de rakelings-bonus zelf (geen nieuw bericht).
- Nieuwe prestatie "Op een haar, vijf keer": vijf rakelings achter elkaar in een reeks (voortgang per speler, lokaal).
- Sprongbonus: een echte sprong met een voertuig (oprit, dijk, brugkop: minstens 0,7 seconde in de lucht en 8 meter ver) die je netjes landt, levert een kleine bonus met de afstand ("Sprong van 20 m", €5 tot €30, 4 seconden afkoeling tegen stuiteren). Kleine hobbels en een wrak tellen niet. Samen spelen: per speler, lokaal, zonder nieuw bericht.
### Kwaliteit
- Samen spelen: een fout bij het opzetten van de openbare joinpoort (bijvoorbeeld een verbinding die niet te maken is) geeft geen onafgehandelde fout meer; wie de sessie opende speelt gewoon door, alleen zonder joinpoort. Hetzelfde in de GPU-waarschuwing van het pauzemenu. Samen-regel: dit raakt alleen degene die de sessie opende en de lijst met openbare sessies, geen spelregel.
- Onder de motorkap: fuzz- en eigenschappentests op de netwerkcodec, de outfit-code, de migratie van bewaarde spellen, de economie en de verhaalstappen, een mutatiecontrole (31 bewust gebroken regels, elke moet een test laten falen) en een lichte testfase waarvan de module-check tien minuten sneller is (docs/KWALITEIT-22-11.md).
### Samen spelen
- De filter "Vrienden" in de Samen-spelen-wizard heet nu overal "Favorieten" (knop, foutmelding, handleiding); de lijst werkt als voorheen op de sterren van je favoriete sessies. Protocol en opslagsleutels blijven ongewijzigd.

### Kleding
- Kledingwinkel: het voorbeeld toont het stuk links en rechts Tammo of Tessa met dat stuk aan, naast elkaar; slepen draait allebei. Voor een set staan de stukken links. De kast blijft alleen het stuk tonen, het pashokje het personage. Bediening met de controller is ongewijzigd (kiezen, kopen, weglopen).

### Taal
- Stad, Ommeland en Grunn: wat de stad Groningen zelf is heet nu "de Stad" (de Martinitoren, bruggen en grachten, de wijken, de rondvaart), de rest van de provincie "Ommeland", en "Grunn" blijft voor het geheel, de slogans en het gevoel, zonder lidwoord. De locatieregel toont "wijk · Stad", het straatpraatkaartje "Opgevangen in de Stad" en het onweerbericht in de stad "Onweer boven de Stad". Het station heet overal Station Groningen. 20 gesproken regels (Tammo, Tessa, Rikus, Berend, Jelle en de rondvaartgids) zijn aangepast en wachten op een nieuwe opname (scripts/voice_wacht.json). De regel staat in docs/TAALREGEL-STAD-OMMELAND-22-11.md en wordt bewaakt door scripts/stad_grunn_test.mjs.
- Stad of Grunn, twijfelgevallen beslist: bij twijfel blijft het Grunn; drie regels over de stad zelf zeggen nu "de Stad" (de verhuizer-bijbaan, de reklametaxi, een regieregel van de openingsfilm). De nieuwe stemregel van de verhuizer wacht op opname.

### Muziek
- Voetbalmuziek: tijdens de wedstrijd, de penalty's, de training en het clubscherm (tabblad Voetbal) speelt eigen muziek in plaats van de radio. De opkomst heeft een opzwepend nummer, de wedstrijd een rustig-spannende lus die in de slotfase van de tweede helft overgaat in een nummer met hoog tempo, een doelpunt en een winst krijgen een korte sting, na verlies of gelijkspel klinkt een troostend nummer en het clubscherm heeft zacht achtergrondgeluid. Eén nummer, een clublied met hoefjes en trommels, is nog niet gemaakt; tot dan valt de rust terug op het opkomstnummer. Bij een doelpunt en rond de fluit gaat de muziek zachter zodat het commentaar en het publiek erdoorheen komen. Aan of uit en het volume staan in Instellingen, Geluid. Alle nummers moeten nog door de eigenaar beluisterd worden.
- Samen spelen: de voetbalmuziek is lokaal. Wie meespeelt (wie het spel opende, of een gast die J koos bij Meedoen) hoort de fasemuziek van zijn eigen scherm; wie niet meedoet houdt de radio. Er gaat niets over het netwerk en er is niets om op te slaan; wie wegvalt of later aansluit hoort gewoon de fase van zijn eigen wedstrijd.
### Politie
- Een kogel van de politie raakt je te voet nu even betrouwbaar op een trage als op een snelle computer (de kogel stapte bij weinig beelden per seconde over je heen). Bij Samen spelen geldt hetzelfde voor een meespeler, ook als die op een viaduct of dijk staat; de schade blijft per speler.
### Sfeer en licht
- Zonsopgang en zonsondergang verlopen vloeiend: het licht, de hemelkleur en de gloed glijden door de dag in plaats van op vaste momenten van tempo te wisselen.
- Drie streken hebben een eigen lucht, ook bij helder weer: zilverblauwe zoute nevel en een bredere gloed aan de Waddenkust, zachtgroene vochtige lucht met een ochtendsluier boven het Lauwersmeer, en warm amber veenstof in de Veenkoloniën. In de Stad verandert niets. Samen spelen: elke speler ziet de lucht van de eigen plek; er gaat niets over het net.
### Eerste tien minuten
- Nieuw spel: de regel met de loop- en rijtoetsen onder je eerste doel verdwijnt zodra je een stukje hebt gelopen of gereden; hij blijft niet meer staan tot je eerste missie klaar is. Tijdens een missie, bijbaan of achtervolging staat hij er nog altijd.
- Nieuw spel: dwaal je ver van je eerste doel af of schiet je anderhalve minuut niet op, dan krijg je een korte kaart "De weg kwijt?" met waar je de gele route en je doel vindt. Hooguit twee keer, nooit tijdens een filmpje, een missie of met een eigen doel, en uit met "Uitleg voor nieuwe spelers".
- Samen spelen: beide zijn lokaal per speler en per apparaat; er gaat niets over het net en er wordt niets opgeslagen. Een gast krijgt de kaart niet (hij draait de uitlegkaarten niet), wel de wijkende toetsregel.

### Taal
- Stad, Ommeland en Grunn: wat de stad Groningen zelf is heet nu "de Stad" (de Martinitoren, bruggen en grachten, de wijken, de rondvaart), de rest van de provincie "Ommeland", en "Grunn" blijft voor het geheel, de slogans en het gevoel, zonder lidwoord. De locatieregel toont "wijk · Stad", het straatpraatkaartje "Opgevangen in de Stad" en het onweerbericht in de stad "Onweer boven de Stad". Het station heet overal Station Groningen. 20 gesproken regels (Tammo, Tessa, Rikus, Berend, Jelle en de rondvaartgids) zijn aangepast en wachten op een nieuwe opname (scripts/voice_wacht.json). De regel staat in docs/TAALREGEL-STAD-OMMELAND-22-11.md en wordt bewaakt door scripts/stad_grunn_test.mjs.
### Verkeer en straatleven
- Toeteren heeft zin: de auto vlak voor je gaat langs de stoeprand rijden zodat je erlangs kunt. Niet iedereen is zo meegaand: sommige bestuurders toeteren terug en een enkeling doet alsof hij niets hoort. Politie en lijnbus blijven op hun baan.
- Voetgangers die voor je op de rijbaan lopen stappen opzij als je toetert of belt, soms met commentaar.
- Scheur je rakelings langs iemand die loopt, dan krijg je een boze blik na.
- Samen spelen: de straat reageert op elke speler die rijdt, wie het spel ook opende; iedereen ziet en hoort hetzelfde verkeer.
### Besturing met een controller
- Acties-wiel (controller-review 22-11, #495, #1011): houd Overzicht een halve seconde ingedrukt en een wiel toont alles wat in die situatie geen eigen knop heeft: de radio in een auto (sinds #495 weg van het pad), de volgende zender, andere kleren, de filmcamera, eerste persoon, het routepunt naar je doel, de directe wapenkeuze, de alarmlichten, het lakmenu, het kusje, de busdienst overnemen (G) en in Samen spelen de roepjes en snelle zinnen in een voertuig. Kies met de linkerstick of de D-pad, A bevestigt, B sluit, LB en RB bladeren. Een korte tik op Overzicht is nog steeds de kaart (die gaat nu bij het loslaten open). Wie niet kan houden zet de tikstand aan: dan opent een tik het wiel. Herbinden werkt gewoon door. Een toets die alleen in het wiel zit, toont in de hints de knop Overzicht met "houd". Invoer is lokaal; er gaat niets over het net.
- Rijden met een controller: de triggers doseren nu echt. Een half ingedrukte gastrigger geeft half gas en houdt een kruissnelheid (ongeveer 70% van de top) in plaats van altijd vol gas; een lichte remtrigger remt zacht, een volle remt vol. Het pedaal begint na de dode zone bij nul, zonder sprong. De stuurstick stuurt rond het midden fijner, zodat je op snelheid van baan wisselt zonder te zagen; vol uitslaan is nog steeds vol stuur. Het toetsenbord rijdt zoals het deed. Samen spelen: lokaal per speler; een gast aan het stuur doseert net zo (wie het spel opende past dezelfde regel toe op zijn invoer), zonder nieuw bericht (`scripts/pedalfeel_test.mjs`).
- Acties-wiel (controller-review 22-11, #495, #1011): houd Overzicht een halve seconde ingedrukt en een wiel toont alles wat in die situatie geen eigen knop heeft: de radio in een auto (sinds #495 weg van het pad), de volgende zender, andere kleren, de filmcamera, eerste persoon, het routepunt naar je doel, de directe wapenkeuze, de alarmlichten, het lakmenu, het kusje, de busdienst overnemen (G) en in Samen spelen de roepjes en snelle zinnen in een voertuig. Kies met de linkerstick of de D-pad, A bevestigt, B sluit, LB en RB bladeren. Een korte tik op Overzicht is nog steeds de kaart (die gaat nu bij het loslaten open). Wie niet kan houden zet de tikstand aan: dan opent een tik het wiel. Herbinden werkt gewoon door. Een toets die alleen in het wiel zit, toont in de hints de knop Overzicht met "houd". Invoer is lokaal; er gaat niets over het net.
- Samen spelen aan de waterkant: de roepjes (Kom hier, Help!, Kijk daar) en "bij de groep komen" staan op de D-pad zoals te voet; X blijft hengelen. Het wiel met snelle zinnen opent niet meer in de trein en op de trekker, waar T al het lopen door de trein en de hef is.
- Besturing: de uitleg bij X en Z noemde de trekker verkeerd (aftakas en ploeg); X ontkoppelt het werktuig, Z is alleen het zeil van de boot. De volledige indeling staat als tabellen en als printbare cheatsheet in docs/CONTROLLER-INDELING-22-11.md en docs/CONTROLLER-CHEATSHEET-22-11.html.
### Winkels, garage en Land en bedrijf (UI-kritiek 22-11)
- Winkels (#1232, #1235, #1252, #1253, #1255): de naam van een auto of ding past op twee regels in plaats van op puntjes, het detailkader houdt zijn onderrand, "Kan ik kopen" staat niet meer op elke rij (alleen Te duur, Heb ik al of Op slot), de prijs staat een keer op de rij en een keer op de knop, de kop van de kaart is de afdeling, het eten toont zijn winst alleen in de gezondheidsbalk en het jachtgeweer toont de rechtermuisknop als toetsplaatje in plaats van "{RMB}".
- Standplaats- en Te-koopkaart (#1233, #1234, #1256): "Vergunning kopen" heeft een spatie voor de prijs, de drukte staat in woorden (Rustig, Gewoon druk, Druk, Erg druk) en de bodem is een echte balk.
- Garage (#1239, #1240, #1241, #1242, #1261): de Escapade heet ook als hij is afgeschreven Fjord Escapade (niet "Voertuig"), Afgeschreven staat een keer en kleurt de kaart niet meer rood, tabs zonder eigen voertuig tonen geen 0, Toon en Sorteren zijn chips en de detailkolom heeft een zichtbare scrollbalk.
- Land en bedrijf (#1243 tot en met #1251): Sorteren, Streek, Soort, Beheer en Product zijn chips die bij een klik doorschakelen (met een controller: A), de knoppen hebben een vorm (kopen is geel, een uitgeschakelde knop is gestippeld in plaats van vervaagd), de tegel Naam heet Reputatie, Doel heet Route, de prijs van een standplaats staat niet meer dubbel, Bedrijven verwijst voor de snackwagen naar het tabblad Snackwagen, Te koop onderscheidt Percelen laden van Niets te koop in de buurt en de Boerderij heeft minder kopniveaus (eerste subtab heet Werk, "Vandaag" staat een keer).
- Samen spelen: geen nieuwe spelregel; alles blijft lokaal in je eigen scherm. De snackwagen blijft per speler (#429).
### Binnenscènes in echte panden
- Scènes en missies die binnen spelen, spelen nu in een echt pand van de wereld, met de gevel, de deur en de ramen naar de straat, in plaats van in een los decor in de lucht (#1022, #1161, #1150): het Loket in het gemeentepand bij het Stadhuis, de intake en de serverkamer van Wiebelwerk in het glazen pand aan het Julianapark, Oma's keuken aan de Noorderhaven, het huis van Willemien in Loppersum, en de toast, de werkplaats en een woonkamer in het nabijste pand van het juiste soort. De keuze is vast per verhaalplek en voor iedereen gelijk. Past er geen pand, is het interieur niet te bouwen of ontbreekt de wereld, dan speelt de scène in zijn losse kamer zoals voorheen; de keuken van de opening, de terugkeerscènes van Tammo en Tessa en het gewelf onder Bourtange blijven bewust een eigen kamer. Samen spelen: de scène is lokaal per speler; wie het spel opende en een gast kiezen hetzelfde pand, en je ziet niemand in andermans scène-interieur. Beeld nog niet bekeken.
- Scènes en missies die binnen spelen, spelen nu in een echt pand van de wereld, met de gevel, de deur en de ramen naar de straat, in plaats van in een los decor in de lucht (#1022, #1161, #1150): het Loket in het gemeentepand bij het Stadhuis, de intake en de serverkamer van Wiebelwerk in het glazen pand aan het Julianapark, Oma's keuken aan de Noorderhaven, het huis van Willemien in Loppersum, en de toast, de werkplaats en een woonkamer in het nabijste pand van het juiste soort. De keuze is vast per verhaalplek en voor iedereen gelijk. Past er geen pand, is het interieur niet te bouwen of ontbreekt de wereld, dan speelt de scène in zijn losse kamer zoals voorheen; de keuken van de opening, de terugkeerscènes van Tammo en Tessa en het gewelf onder Bourtange blijven bewust een eigen kamer. Samen spelen: de scène is lokaal per speler; wie het spel opende en een gast kiezen hetzelfde pand, en je ziet niemand in andermans scène-interieur. Beeld nog niet bekeken.
### Interieurs: Wiebelwerk, grote hallen, drempel
- Wiebelwerk zit op een echt adres (#1022, #1150): het verzonnen bedrijf zit nu in het kantoorpand aan de Laan Corpus den Hoorn 200 in de Stad (Hoornse Meer), niet meer in Veendam. De intake, de serverkamer en de scènes van M18 spelen in de hal van dat pand; de startplek, de serverkamerplek en de uitgang liggen op de stoep voor de deur. Het pand is voor wie het binnenloopt ook een kantoor. Tessa en de missietekst zeggen "in de Stad"; één regel wacht op een nieuwe opname. De reis van Veendam naar de Stad en terug is ca. 24 km (M17 en M19 blijven in Veendam).
- Grote hallen zijn niet meer leeg: een hal van 110 m2 en meer krijgt meubels en figuranten bij de functie (bureaus met typende medewerkers, servers, printers, wachthoeken, kasten, planten, bedden, vitrines, werkbanken en liften), binnen de muren en zonder in elkaar te staan, met een looppad en hooguit 8 figuranten. Gemeente-, politie- en apotheekhallen van 22 x 15 m zijn van 7 naar 11 tot 12 procent bezet. Grote winkelhallen houden hun eigen indeling en blijven onder 12.000 driehoeken.
- Betreedbaar vanaf een bruikbare maat: een schuur, garagebox of kas heeft een kamer van minstens 3 x 3 m nodig; kleiner blijft dicht. Een woning blijft betreedbaar vanaf 2,6 x 3,2 m. Daarmee is 67,8 procent van de panden betreedbaar (was 81,7; het verschil zijn bijna alleen schuurtjes en garageboxen; zonder bijgebouwen blijft het 56,5 procent).
- Zittende figuranten die in een plant of kast zouden staan, vallen weg.
- Samen spelen: de vulling komt uit het zaad van het pand, dus alle spelers bouwen dezelfde hal; de figuranten zijn per speler decor. Wiebelwerk is één vast pand voor iedereen; scène en stap blijven lokaal, beloning per speler. Niets over het net. Beeld nog niet bekeken.
### Nepinterieurs
- Nepinterieurs in de ramen (#1076): de kamer achter het glas klopt weer voor elke hoek van de gevel. De gebouwbatch maakte van de richting van het glas een nulvector, waardoor alle ruiten reageerden alsof hun gevel recht op de wereldas stond; dat is hersteld. Ver weg (vanaf ca. 100 m) gaat een ruit zacht over in één kamertoon, zonder flikkerend meubilair. Lokaal, niets over het net (Samen spelen).
### Controller en menu
- Controller (#1011, #495): de keuzelijsten in Bezit (filter, sorteren, product, pand) zijn met een controller te bedienen: A kiest de volgende optie, X de vorige. Het wachtwoord van een sessie vul je in met het schermtoetsenbord. B gaat uit een tekstveld en daarna een niveau terug; in de sessielijst wist B eerst de zoektekst. Zoekvelden in Spullen en Besturing zijn met de D-pad te bereiken. Na dempen, blokkeren, kopen of een stap in Samen spelen blijft de focus op dezelfde knop staan in plaats van bovenaan te beginnen. Bij Loopbaan en Foto's staat bij een controller geen toetsenbordplaatje meer. Invoer is lokaal; er verandert niets aan Samen spelen.
### Duiven
- Duiven: de hokkerige duiven zijn weg. Eén gladde duif met een ronde romp, een borst die vooruitsteekt, een kleine kop met snavel en oog, een iriserende hals, een waaier als staart, vleugels van losse veren en poten met tenen, in drie niveaus (dichtbij, middel, ver). De duif die je speelt, de duiven op de pleinen, de zwermen in de opening, de trailer en de duivenmissie, de duiven in de filmpjes, de meeuwen, de dieren van het wereldleven en de vogels boven de weilanden zijn nu allemaal dat model: geen dozen met vleugels meer, ook niet in screenshots.
- Duiven: stadsduiven komen in vier kleuren (grijs, wit, bruin, gevlekt) en een zittende duif legt zijn vleugels langs de flank. Een duif in een filmpje is het hoogste niveau.
- Samen spelen: de duif van een medespeler is hetzelfde model; het is lokaal en er is niets aan het netwerk veranderd.
- Eerste persoon: als duif (of in een andere niet-menselijke stand) zie je geen handen of wapen; word je weer mens, dan zijn ze terug.
- Radio met alleen een controller (#988, #495): een zender kiezen kan nu zonder het menu, in elk voertuig en te voet. In het acties-wiel (houd Overzicht) staat een pagina Radio met aan of uit, volgende zender, vorige zender en Zenders kiezen; dat laatste opent een lijst met elke zender met een icoontje en zijn naam, de huidige gemarkeerd, geheime zenders die je nog niet vond verborgen en Binnenkort grijs en niet te kiezen. De D-pad of de stick kiest, A bevestigt, B sluit; het voertuig blijft rijden (de stick stuurt dan even niet). Te voet is D-pad omhoog nog steeds de radio aan of uit en houd je hem ingedrukt, dan opent het zenderwiel. Op het toetsenbord blijft N de radio aan of uit (nu bij het loslaten), Shift+N de volgende zender, nieuw is Alt+N de vorige zender en N vasthouden het zenderwiel (pijlen kiezen, Enter bevestigt, Esc sluit). Na een wissel komt dezelfde melding als bij het instappen (zender en DJ, titel en artiest) en de keuze wordt per voertuigsoort onthouden. Samen spelen: de bestuurder kiest de zender van het voertuig, een passagier volgt en kan niet wisselen; aan of uit blijft ieders eigen keuze. Alle knoppen volgen de herbinding van Besturing (docs/RADIO-BEDIENING-22-11.md). Niet met een echte controller bekeken.
### Geluid
- De wind volgt nu de plek, het uur en het weer van de dag: een kalme vroege ochtend, meer wind in de middag, een hoorbare bries op open land en aan de kust, en luwte in een straat tussen huizen.
- Tijdens een gesprek pompt het geluid niet meer: omgeving en motor blijven gedempt in de korte pauze tussen twee regels en komen pas na het laatste woord rustig terug. Voetstappen stappen onder een gesproken regel een stukje terug, je eigen stap minder dan die van een voorbijganger.
- Na een bui is de straat nog nat: stappen plonsen nog een kleine minuut zacht na in plaats van meteen droog te klinken. Binnen op een vloer plonst een stap niet meer mee met de regen buiten.
- Samen spelen: dit is lokaal geluid per speler (eigen plek, gedeeld uur en weer); er is geen bericht of opslag bij gekomen (test: scripts/sfxfeel_test.mjs).
- Geluid: een klank met een onbekende afstand, een voetstap met een rare snelheid of een melding zonder tijd valt niet meer stil of blijft niet voorgoed hangen; het volume uit een tekst als 50% wordt gelezen; de radio herhaalt zich op lange duur niet.
### Bezit en economie
- Dagrapport: elke speldag zie je in één korte melding wat er binnenkwam en uitging (percelen, bedrijven, snackwagen, ketens, verzekering) en of je personeel heeft gewerkt; het laatste rapport blijft in Overzicht staan. Is je geld op, dan zegt de melding dat. Lokaal per speler.
- Een perceel met vee verkopen betaalt de kudde nu uit (net als Vee verkopen); voorheen ging die gratis mee. De kaart noemt het bedrag.
- Vee kopen, een schakel uitbreiden en een pand of wagen renoveren vragen nu een tweede druk, met wat je overhoudt; de renovatieknop toont de prijs. Mieren bestrijden, wespen weghalen en alles zaaien in één keer vragen ook een tweede druk met een schatting.
- Grijze koopknoppen zeggen waarom ("Je mist nog ..."), een mislukte koop geeft een eigen reden, en de lijst Te koop onderscheidt "nog aan het laden" van "niets in de buurt".
- Meer velden tegelijk oogstklaar? Eén melding in plaats van een stoet. In Overzicht staat het loon per dag naast de opbrengst.
- Snackwagen: een wagen die nog thuis staat krijgt uitleg over de eerste vergunning, en een leeg menu een waarschuwing.
### Thuis
- Thuis beginnen in de woning (#1022, #1161): laad je een spel dat bij je huis stond, of kies je Naar huis, dan sta je binnen in de flat in Paddepoel, in de woonkamer en kijkend naar het raam, in plaats van beneden voor de deur; de lift en de voordeur zijn je uitweg. Het laadscherm wacht tot de flat staat (na hooguit 6 seconden sta je alsnog voor de deur). Een spel die buiten stond blijft buiten, een spel midden in een missie houdt zijn plek, en een oud spel begint boven. Een nieuw spel en de openingsfilm beginnen nog voor de deur. In Instellingen > Spelregels staat Start binnen (thuis), standaard aan. Lokaal per speler: een gast die aansluit komt naast de wie het spel opende, en staat de wie het spel opende boven, dan wordt niemand in het torengebouw gezet. Niets hiervan is in beeld bekeken.
### Samen spelen (sweep 22-11)
- De radiozender in een gedeeld voertuig: de bestuurder kiest, wie meerijdt volgt hem (of kiest zelf en stemt), wie later instapt hoort de zender van het voertuig; te voet is het weer je eigen zender.
- Spel overdragen wacht nu ook op een lopende wedstrijd of race; de eigen bijbaan van wie het spel overdraagt stopt met een melding.
- De melding van een nieuw gebied of een nieuwe streek komt pas nadat het laadscherm weg is.
### Voetbal verfijnd
- Voetbalcarrière: een grijze knop doet niets meer als je er toch op klikt, maar zegt waarom hij grijs is (bijvoorbeeld "Nog niet aan de beurt"). Zo kon je geen seizoen meer op dag nul laten uitrekenen.
- Voetbalcarrière: na een koop, verkoop, verlenging, sponsor, bod of training krijg je een korte melding met het bedrag of de reden van een weigering. Een wedstrijd die niet kan beginnen zegt dat nu ook.
- Voetbalcarrière: een aandeel kopen of verkopen en een speler verkopen vragen een tweede druk ("Zeker?"), zoals het tabblad Club al deed.
- Voetbalcarrière: als manager kun je de selectie niet meer leegverkopen: er blijven minstens 14 spelers, een keeper en genoeg spelers per positie.
- Voetbalcarrière: de selectie toont iedereen met het echte aantal (ook na aankopen boven de 18) en bij de manager zijn alle spelers te verlengen of te verkopen. De spelersmarkt toont de beste bovenaan en Training laat je energie zien.
- Wedstrijd: het eindverslag, de rust en de herhaling sla je pas over na een korte leestijd, zodat een pass of schot op de laatste seconde ze niet per ongeluk wegdrukt.
- Wedstrijd: de veldradar draait mee als je in een derby voor team 2 speelt (jouw aanval wijst altijd omhoog) en de computerploeg is een vierkantje en geen bolletje, zodat kleur niet het enige verschil is.
- Wedstrijd: in een derby zien spelers in team 2 de stand, "jullie" en het balbezit nu vanuit hun eigen kant; bij buiten adem staat er een hint om rustig te lopen.
- Wedstrijd: na een carrièrewedstrijd noemt het uitslagbord wat je verdiende, en een blessure staat erbij.
- Coachen: de melding na een wissel zegt hoeveel wissels je nog hebt.
- Training: Esc tijdens het resultaat meldt niet meer "geen winst" terwijl de groei al is uitgekeerd.
### Wereld en verkeer (verfijning)
- Een geparkeerde fiets, scooter of boot heet in de hint nu ook zo ("Fiets jatten"), niet meer "Auto jatten".
- Taxi: stap je bij de bestemming zelf uit, dan rekent de klant gewoon af in plaats van te wachten tot de tijd om is. De taxistrook toont geen vreemde getallen meer.
- Wereldleven: mensen op de markt en het plantsoen herhalen hun zin niet meer direct, twee mensen naast elkaar roepen nooit hetzelfde en bij een aardbeving roept iedereen iets anders.
- Kaart: de pijl springt niet meer heen en weer tussen twee doelen van de groep die even ver weg liggen. Enter of spatie vasthouden op de minikaart opent hem maar één keer.
- Stabiliteit: weer, busdeuren, camerabeeld en de "Zit je vast?"-hint raken niet meer verstoord door een enkele ongeldige waarde of een korte hapering.
### Spullen, wapens en winkels
- Spullen: de gekozen tegel blijft staan als je iets opeet of zoekt (hij sprong terug naar het geld), en na het laatste stuk eten kies je de tegel ernaast. Een wapen zonder patronen heet nu Leeg, op de tegel, in het detail en in de HUD. De EHBO-doos gebruik je, die eet je niet op. Eten klinkt nu ook in het menu.
- Wapens: het muiswiel slaat lege wapens over, een cijfertoets op een leeg slot zegt dat, en een wissel klikt even. Gooi je het laatste stuk, dan pak je automatisch het volgende wapen. Samen spelen: wapen en munitie blijven per speler.
- Winkels: een pak patronen dat nog maar deels past kost een evenredig deel en zegt wat het echt toevoegt. Een dubbelklik bevestigt een duur ding niet meer, Esc trekt eerst de bevestiging in, en bij het verkopen staat het bedrag dat je krijgt. Het wapen in je hand verkopen in het pandjeshuis vraagt een tweede druk, en elke verkoop klinkt als biljetten.
### Samen spelen: stap voor stap

- Samen spelen (#1011): Spel > Samen spelen > Sessie is nu een duidelijke stap-voor-stap-flow in plaats van één lang scrollend formulier. Stap 0: kies Meedoen of Open je spel (bij een lopende sessie zie je in plaats daarvan een statuskaart met de spelers en Verlaat sessie). Stap 1, Wie ben jij: naam, kleur en figuur met een live voorbeeld; de naam geef je maar één keer op. Stap 2, Kiezen: wie meedoet kiest Kamercode, Openbare sessies of Vrienden; wie het spel opent kiest Privé (standaard) of Openbaar maken. Stap 3, Verbinden: één voortgangsregel met Terug en Verbinding testen. Bovenaan staan de stappen (1 Wie ben jij, 2 Kiezen, 3 Verbinden); onderaan staat altijd één vaste knoppenbalk met de hoofdactie rechts in geel (met Enter in de knop) en niets overlapt. Terug (B of Esc) gaat één stap terug. Geen alinea's meer: korte regels, de rest staat achter Meer info.
- Samen spelen, veiligheid: een sessie blijft standaard privé. Openbaar maken kan pas na een vinkje dat je ziet wat er openbaar komt (naam, aantal spelers en versie) en een sessienaam die door het filter komt; een wachtwoord vul je alleen in als de sessie er een vraagt. Een IP-adres staat nooit in beeld en het wachtwoordveld van een gast staat dicht tot hij het opent. Wie het spel opende ziet in de wachtkamer altijd of de sessie privé of openbaar is. Het netwerkprotocol en de beveiligingsregels zijn niet veranderd.
- Spelers (Spel > Samen spelen > Spelers): de spelers staan als kaartjes met avatar, naam, kleur en status, zonder tekstmuur (de uitleg zit achter Meer info). Dempen en Blokkeren zijn pictogrammen met een tooltip en een toets (M en B, als het kaartje de focus heeft); Eruit zetten (X) en Spel overdragen zijn er alleen voor wie het spel opende en nooit bij jezelf.

### Besturing
- Controller (#1011, #495): een schermtoetsenbord voor elk tekstveld, zodat je ook alleen met een controller je naam, een sessienaam, een kamercode, een wachtwoord, een zoekterm of de naam van een opgeslagen spel invult. A op een veld of de knop Toetsenbord ernaast opent het; D-pad en stick lopen over de toetsen, A typt, B wist, X is spatie, Y is hoofdletter, LB en RB zetten de cursor, LT en RT wisselen tussen letters, cijfers en accenten, Start is Klaar en Overzicht annuleert. Bij een naam kies je een verzonnen Groningse bijnaam of Willekeurig, bij een kamercode Plakken of een van de laatste drie, bij een zoekveld een vast woord en bij opslaan een naam als Spel van 22 nov. Een afgekeurde naam krijgt meteen een reden. Met toetsenbord, muis of aanraking blijft het gewone veld. Lokaal; er gaat niets naar het netwerk. Samen spelen: elke speler vult het eigen veld in op het eigen scherm.
### Onboarding en voortgang
- Voortgang: bijna klaar staat niet meer als "100% klaar" en net begonnen niet meer als "0% klaar"; 100% krijg je pas als alles echt gedaan is.
- Hulp: het doel staat bovenin beeld en dat zeggen de hulppagina's nu ook.
- Uitleg: de kaarten van trekker en vliegtuig zijn korter; fatbike, vrachtwagen, discgolf, pitch & putt en de kartbaan krijgen uitleg met plaatjes.
- Uitleg: wie een bestaand spel laadt krijgt de tip over de kaart ook; "Uitleg opnieuw tonen" zegt eerlijk dat je de uitleg eerst aan moet zetten als die uit staat.
- Toetsen in meldingen (kaart, Zitmoi, brandende auto, trein kapen) volgen nu je eigen toets of controllerknop.
- Reiskeuze: met pijl omhoog en omlaag kies je ook met het toetsenbord, net als met een controller.
- Terugblik "Waar waren we?" knipt niet meer midden in een afkorting; de moeilijkheidskaart zegt waar je Toegankelijkheid vindt.
### Cutscenes
- Ondertitels knipperen niet meer tussen twee regels en vervagen met de tekst erin, zonder leeg vakje.
- Houd je de spatie vast om een scène over te slaan, dan zie je de ring meteen, ook vlak na het begin van de scène.
- Een scène die niet goed kan starten (of een kapotte camerastand heeft) laat je niet meer vastzitten in een leeg beeld: het spel gaat door.
- "Opening opnieuw bekijken" zegt in gewone woorden waarom het nu niet kan.

### Thuis
- Thuis beginnen in de woning (#1022, #1161): laad je een spel dat bij je huis stond, of kies je Naar huis, dan sta je binnen in de flat in Paddepoel, in de woonkamer en kijkend naar het raam, in plaats van beneden voor de deur; de lift en de voordeur zijn je uitweg. Het laadscherm wacht tot de flat staat (na hooguit 6 seconden sta je alsnog voor de deur). Een spel dat buiten stond blijft buiten, een spel midden in een missie houdt zijn plek, en een oud spel begint boven. Een nieuw spel en de openingsfilm beginnen nog voor de deur. In Instellingen > Spelregels staat Start binnen (thuis), standaard aan. Lokaal per speler: een gast die aansluit komt naast de speler die het spel opende, en staat die speler boven, dan wordt niemand in het torengebouw gezet. Niets hiervan is in beeld bekeken.
- Thuis beginnen in de woning (#1022, #1161): laad je een spel dat bij je huis stond, of kies je Naar huis, dan sta je binnen in de flat in Paddepoel, in de woonkamer en kijkend naar het raam, in plaats van beneden voor de deur; de lift en de voordeur zijn je uitweg. Het laadscherm wacht tot de flat staat (na hooguit 6 seconden sta je alsnog voor de deur). Een spel dat buiten stond blijft buiten, een spel midden in een missie houdt zijn plek, en een oud spel begint boven. Een nieuw spel en de openingsfilm beginnen nog voor de deur. In Instellingen > Spelregels staat Start binnen (thuis), standaard aan. Lokaal per speler: een gast die aansluit komt naast de speler die het spel opende, en staat die speler boven, dan wordt niemand in het torengebouw gezet. Niets hiervan is in beeld bekeken.
### Prestaties
- Prestaties: bovenaan staat een zoekveld. Typ een woord en je ziet alleen de prestaties waar het in voorkomt; geheime prestaties blijven geheim. Esc wist je zoekopdracht.
- Prestaties, Loopbaan en Veroverd: een percentage staat niet meer op 100% zolang er nog iets ontbreekt (99,6% werd afgerond tot 100%). Een prestatie van meer dan een jaar geleden toont het jaartal.
- Loopbaan: "Nog 1 punt" in plaats van "1 punten", en "1 klus", "1 oogst" en "1 activiteit" in de teller. Een plek die je al deed telt ook bij een volle lijst niet nog eens mee.
- Veroverd: na een aankoop in de Beleidswinkel blijven je plek in het scherm en het gekozen gebied kloppen. De knop "Zet als doel" meldt zelf dat het gelukt is.
- Foto's: een foto weghalen kun je ongedaan maken, een korte flits laat zien dat de foto genomen is (niet bij Beweging beperken), en als de fotomodus niet start zegt het spel waarom. Een nieuwe foto krijgt geen bestandsnaam meer van een eerdere foto.
- Benchmark: het advies voor de grafische stand kijkt ook naar de proefmetingen per stand. Je krijgt geen stap omhoog als de hogere stand in de proef maar 55 fps of minder haalt, en bij een te trage meting ga je meteen naar de stand die wel draait in plaats van eerst een halve stap en dan nog eens (#1184). Zonder proefmetingen blijft het advies zoals het was.
- Tegelbouw en kaartquery's: "dichtstbijzijnde weg" (`nearestOnRoadList`) rekent zonder een object per wegsegment (1,6 maal sneller in de microbench, zelfde uitkomsten bit voor bit) en "alle wegen, gebouwen of gras" (`gridItems`) bewaart zijn lijst tot het raster verandert (4 tot 16 ms per aanroep op 12.000 wegen, daarna 0,01 ms); ook `nearestRoadPoint` (spawns, plaatsing) rekent zonder object per segment (ca. 25% sneller op de echte kaart); minder haperingen en minder afval tijdens het streamen (#1184).
- Snellere routes en kaart (sprint 22-11): een route over het provincienet rekent niet meer het hele net door maar stopt zodra het stuk dat hij nodig heeft vaststaat (een route van dorp naar dorp is ruim tien keer goedkoper), de minimap zoekt de sporen alleen onder het beeld, en het bord in een bus en de halte-aankondiging zoeken niet meer langs elke lijn. De uitkomst is gelijk; de microbenchmarks staan in docs/SPRINT-22-11-GEBIED.md. Lokaal per speler (Samen spelen: geen snapshot of bericht, geen beloning).
- Prestaties (#1074, #1067): als het spelvenster verborgen of op de achtergrond is, doen de vaste controles van de overlays, het Samen-paneel en het aanraakscherm niets meer; de kartmotor wordt bij het verlaten van de baan echt stopgezet. Samen spelen: lokaal per speler, geen netwerkwijziging; testsessies met `?stil` blijven gewoon tikken. Voor de metingen staan er twee A-schakelaars (`?perfoff=boomfade`, `?perfoff=gevelfade`).
### Controller en bediening
- Controllerreview van kaarten en popups (#1011, #495): de uitleg-uitklapper op de toestemmings- en naamkaart en tekstvakken zijn nu met de D-pad te bereiken, en na het sluiten van die kaarten gaat de focus terug naar de knop waar je vandaan kwam.
- Winkel en tuningwerkplaats: LB en RB wisselen de afdeling (eerder deden ze niets). Lokaal per speler.
- Samen spelen, spel overnemen: de knoppen Ja en Nee hebben de toets IN de knop (J en N, op de controller A en B) in plaats van "(J)" in de tekst.
- Voetbal, keuzescherm: met E (Y op de controller) kom je op een tweede pagina waar de D-pad de opties stijl, duur, kaarten en blessures, camera en derby kiest; die vier waren alleen met het toetsenbord te kiezen.
- Klimtoren: met Tikken in plaats van ingedrukt houden (Instellingen) klikt een tik op A of D die hand vast of los, zodat je niet beide toetsen tegelijk vast hoeft te houden. Standaard uit.
### OV en reizen
- Reizen: lange ritten staan nu in uren en minuten ("1 u 18 min") in het keuzevenster, de briefing, de kaart en het aankomstbericht, en het vertrekbord noemt een lange wachttijd ook zo. De briefing noemt een trekkerrit geen autorit meer.
- Reis erheen: een taxi die niet kan, noemt zijn eigen reden (te dichtbij, achtervolging). Is een goedkopere rit bijna even snel als de taxi, dan raadt het spel die aan.
- Reisscène: geen vastlopers meer bij een kapotte rit, een mislukte rit in het verhaal laat je direct aankomen, en een geladen spel wordt niet meer naar de bestemming gezet. De hint voor taxi en OV zwijgt niet meer voor altijd na een teruggezette klok of een ouder spel, en het vertrekbord laat geen trein meer verdwijnen als twee rijen op elkaar lijken.
### Samen spelen
- Aansluiten: plak de hele regel uit je chat ("Kamercode: K3J9D-8F2MN.") en het spel vindt de code zelf. Na geen antwoord of een gesloten verbinding staat Opnieuw proberen klaar, met de code nog in het veld.
- Wachtkamer: je ziet nu de naam en kleur die je koos, niet steeds "je figuur". Een mislukte start laat Spel starten niet meer grijs staan, en Annuleren laat geen spookscherm achter.
- Spelerslijst: nooit twee dezelfde namen of figuren, ook niet voor een gast zonder eigen naam. Een nieuwe gast op een vrijgekomen plek erft het Meedoen-antwoord, de pings en de zinnen van zijn voorganger niet meer.
- Foutrapport: het spel zegt eerlijk of het kopiëren lukte. De afstand in de spelerslijst springt niet meer van "1000 m" naar "1,0 km".
### Stabiliteit en opslag
- Opslaan: als je opslag bijna vol zit, maakt het spel eerst de kleine plaatjes bij je opgeslagen spellen vrij zodat je voortgang zelf altijd past.
- Opslaan: als één onderdeel van het spel niet bewaard kan worden, worden de andere onderdelen gewoon bewaard en blijft de oude stand van dat onderdeel staan.
- Foutrapport: dezelfde fout met een ander getal erin komt nog maar één keer in de lijst, en het rapport vertelt nu ook hoeveel opgeslagen spellen er zijn, hoe ze ervoor staan en waarom opslaan eventueel mislukte (zonder namen).
- Instellingen: een kapotte of met de hand aangepaste instellingenfile levert altijd werkende instellingen op; de naam die anderen van je zien kan geen vreemde tekens meer bevatten, en een volle opslag meldt zich in het Foutrapport.
- Opgeslagen spellen: een kapot bewaarde lijst met gelezen uitleg of toetshints herstelt zichzelf, en een verkeerd plekkennummer verspringt niet meer stilletjes naar plek 1.
### Toegankelijkheid en instellingen
- Instellingen: "Standaard herstellen" kan nu ook alleen het tabblad dat openstaat terugzetten, met erbij hoeveel instellingen er afwijken; achteraf staat er hoeveel er is teruggezet, met Ongedaan maken. Je toetsen, je naam en je keuze voor Samen spelen blijven altijd staan. Lokaal per speler.
- Instellingen: op elk tabblad staat een klein getal zodra er iets afwijkt van de standaard, zodat je ziet waar je iets veranderd hebt.
- Instellingen: een instelling die nu niets doet zegt waarom (bijvoorbeeld "Dichtheid van het vlak" zonder donker vlak, "Schermschudden" bij Beweging beperken, de trilsterkte zonder trillen, de zoom van het kaartje zonder kaartje) en staat gedimd, maar blijft instelbaar.
- Geluid: staat alles op nul, dan zegt een regel onder de volumes dat je niets hoort, en of de ondertitels dan nog meelezen.
- Toegankelijkheid: "Proef het schudden" laat meteen zien hoe sterk het beeld schudt bij Aan, Minder, Uit of Beweging beperken. Het proefvak blijft stil als het schudden uit staat.
- Toegankelijkheid: de kleurenstanden heten nu "Groen zwak", "Rood zwak" en "Blauw en geel", met de vaktaal erachter.
- Zoeken in het menu vindt instellingen nu ook met gewone woorden: "epilepsie" bij Flitsen beperken, "lettergrootte" bij Tekstgrootte, "misselijk" bij Beweging beperken, "harder" bij de volumes en meer.
- Cheats: het onderdeel Cheats staat niet meer standaard in het menu. Zet het aan onder Instellingen, Spelregels, Cheats in het menu; staat er een cheat aan, dan blijft het onderdeel zichtbaar om hem uit te zetten. Lokaal per speler; ook bij Samen spelen beslist iedereen dat voor zichzelf.
- Instellingen: een kapot of met de hand bewerkt instellingenbestand kan geen vreemde waarde meer laten staan bij dronken effecten, trilsterkte en de hulpopties; elke keuze valt terug op de standaard.
### Kaart en HUD
- Meldingen (#990, #1069): een nieuwe streek ontdekken (de gele gloed om de minimap, de onthulling op de kaart), de wijkkaart, prestaties en HUD-kaarten wachten tot het laadscherm weg is, en ook tijdens het opstartscherm of een cutscene komt er niets bij. Daarna komen ze een voor een met dezelfde duur en het aflopende balkje; meerdere ontdekkingen worden één melding, oude (na 20 s) vallen weg, prestaties gaan nooit verloren. Een savegame laden geeft geen "nieuw"-melding voor een streek die je al kende. Samen spelen: lokaal per speler, geen netwerkverkeer.
- Laadscherm (#1069, #1002): "Naar" lag over de tagline onder het logo en de bestemming, de tag en het logo zaten op elkaar, vooral bij een grotere interface of een lage hoogte. Nu staan het logo, de bestemming (één bord: de groene strook "Naar", de plaats, de tag) en het gekantelde plaatje in vaste kolommen met ademruimte en een vaste zone onderaan voor de balk en de ene statusregel. Een lange plaatsnaam krimpt en eindigt in een ellips. Het bootscherm schaalt mee met de hoogte. Gemeten in een echte browser op 720p tot 1440p en interfacegrootte 1 tot 1,5 (docs/LAADSCHERM-LAYOUT-22-11.md); nog niet in het spel zelf bekeken.
- Verfijning: HUD-balken en kaartjes schuiven in 250 ms in plaats van 300 ms; een lange melding in het pauzemenu blijft langer staan zodat je hem kunt lezen; Enter op de afsluitvraag doet altijd iets veiligs; een kapotte instelling of een heel klein venster geeft geen vreemde HUD-maten meer. Lokaal per speler.
- Kaart: de kaart zelf is nu een gedrukt kaartje in de kleuren van het nieuwe design: crème papier, inktlijnen, bordgroen voor groen en bos, grachtwater voor water; namen in inkt met een papieren rand. Minikaart en grote kaart gebruiken hetzelfde palet; Wereldkleur (uit, subtiel, drukwerk) bepaalt hoe sterk de kleurvlakken zijn (#1009).
- Kaart: alle plekken tonen hun eigen Phosphor-icoon op een badge; station, Ommeland en flitspaal hebben een eigen vorm, zodat ze ook met kleurenblindheid uit elkaar te houden zijn. Je woning, voertuig, geld en Betreedbaar volgen dezelfde stijl. Het doel dat je volgt zwelt één keer 250 ms bij het verschijnen en blijft daarna stil (#1009).
- Kaart: een nieuwe streek ontdekt, ook onderweg met de kaart dicht? Dan gloeit de rand van de minimap even zomers geel op (zonder beweging blijft de gele rand even staan). Ontdekking is per speler; wie meespeelt ziet alleen de eigen gloed (#990).
- Gebiedsnaam: de prestatie voor wijken, de telefoonpraatjes en de duif noemen alleen nog een stadswijk als je er echt in staat, niet meer vanaf een weg net buiten de stad. Lokaal per speler (#1077).
- Hulp: het aanbod na twee mislukkingen laat met drie icoontjes zien wat de hulp verandert (tijd, schade, poorten) in plaats van een lap tekst. De schermlezer hoort nog steeds de hele tekst. Elke speler ziet het eigen aanbod (#989).
### Wereldranden
- Alleen echte kaartdata (#1092): buiten wat de tegels dekken is de grond nu neutraal gras. Weg zijn de verzonnen polderwegen en het verkeer erop, de boerderijen en erven, de wierdedorpen met hun dorpsnamen en bordjes, de gashuisjes, de hooibalen, de kieviten op kavels, de kleurvlakken per perceel (maaien, hooi, ploegen, gewas, weide) en de randen daartussen. Het verloop naar de echte kaart blijft zacht, dus er is geen gat of harde rand. Vee staat alleen nog op een echte weide uit de kaart (OSM-landgebruik). Wat de kaart wel heeft, blijft: panden, sloten, heggen, hekken, wegen en paden, landgebruikvlakken en windturbines uit de tegels. De herkomst van elk element staat in docs/RANDEN-HERKOMST-22-11.md. Samen spelen: de wereld blijft van wie het spel opende en is deterministisch; elke speler ziet dezelfde kudden op dezelfde echte weiden, er is niets in snapshots of opslag dat naar een verzonnen polderweg of erf verwees, dus een bestaand spel blijft heel. Een gast doet niets anders dan wie het spel opende: dit is lokaal terrein, zonder netwerkbericht.
- Verzonnen randen (#1092): op de minimap en de grote kaart stonden in het groene land lichtblauwe lijnen in een raster van rechthoeken. Dat waren geen sloten uit de kaart maar een verzonnen slotenrooster; het is weg, net als de bomenrijen langs polderwegen, het geschilderde slotenrooster op de grond, de verzonnen bruggen, het riet en de boten op de maaren, en het verzonnen perceelvlak van je eigen veld en van percelen zonder echte omtrek in Te koop. Een rand, sloot, heg, hek of boomrij is er nu alleen waar de kaart er een heeft; de echte sloten blijven. Een randrij zonder bron in een oude wereld wordt niet meer geladen. Samen spelen: de wereld blijft van wie het spel opende en is voor iedereen gelijk.
- Bourtange als monument (#953): in het vestingdorp voelt alles nu als een monument en niet als een modern dorp. De straten zijn rood klinker en de paden zandpad (geen asfalt of markeringen), er rijdt en parkeert geen auto, er staan geen lantaarnpalen, bushokjes of verkeersborden, en de huizen zijn van rode en bruine baksteen met pannendaken, kleine ramen, witte of groene kozijnen en veel schoorstenen. De wallen blijven hoog met een grashelling in plaats van vlak. Op de bolwerken staan kanonnen, kogelstapels en tonnen, rond het Marktplein veertien linden en banken, bij de poorten vlaggen en langs de straten historische lantaarns die 's avonds warm branden. Er lopen wandelaars in zomerkleding en een paar figuranten in historische kleding, de vestingmolen is een kleine zwarte molen en je hoort vogels en wind in plaats van verkeer. Het dorp staat met een eigen icoon, naam en korte tekst op de kaart. Samen spelen: de wereld is van wie het spel opende en de regel is voor iedereen gelijk; de aankleding bouwt elk spel zelf uit dezelfde vaste plekken, er gaat niets over het net. De regel is een lijst monumentgebieden, zodat een volgende plek hetzelfde kan krijgen.
- Bourtange (#953): voet- en fietspaden op de wallen die als brug getekend stonden, hoog boven een vlak veld zonder water, spoor of weg eronder, liggen nu gewoon op de grond. Je valt niet meer van een dek op pijlers naast de gracht; de wallen zijn beloopbaar. Echte bruggen over water, spoor of weg houden hun dek. De wereld is van wie het spel opende en geldt voor iedereen (Samen spelen).
- Parken in de streek (#1030): ook zonder geladen wegennet (de webversie) vallen bomen en heggen van een parkkit op het wegdek weg; de kit kijkt dan naar de wegen van de tegelkaart. Wereldregel van wie het spel opende, voor iedereen gelijk (Samen spelen).
### Uitleg
- Uitleg: de hulppagina's op de website hebben een nieuwe pagina "Wat kun je doen?" en bij Spelen en besturing staan nu Schermschudden, Vormen bij kleur, Tikken in plaats van ingedrukt houden, de Dichtheid van het vlak, de moeilijkheid en de radiozenders; in de repo staat een korte spelersgids (docs/SPELERSGIDS.md). Het foutrapport staat onder Over › Problemen. Samen spelen: geen nieuwe regel, het is alleen uitleg.
### Verhaalsystemen
- Een dichte Bezit-tak noemt het hoofdstuk waarin hij opengaat (bijvoorbeeld "Aan de Eems") in plaats van een aktenummer.
- Na het einde van het verhaal ziet de snackwagen Jelles teruggetrokken offerte (zijn oma had gelijk) in plaats van niets.
### Verkeer
- **Verkeer: auto's nemen bochten in een boog (#1049, #1047):** op kruispunten en bij knikken in de weg rijdt een AI-auto langs een afgeronde bocht in plaats van de hoek te snijden; een lange auto haalt ruimer uit als er een gevel dichtbij staat. Gemeten over 24 verkeersrondes: een derde minder schaafjes langs gevels (1053 naar 700), minder auto's in een gebouw (21 naar 4), geen extra files. Samen spelen: het verkeer is van wie het spel opende (ongewijzigd), de bogen zijn lokaal rijgedrag.

### Luchtroute

- Luchtroute (#1038): in het vliegtuig, de helikopter, als duif en in de luchtballon is er nog maar één routekaart. Regel 1 is de plaats waar je heen vliegt (Vliegveld Eelde, Winsum), nooit meer de voorwaarde van een missie. Regel 2 zegt wat je doet: Draai om, Links aanhouden, Stijg naar 75 m. De pijl draait mee met je koers; bij een bocht van meer dan 120 graden staat er een omdraai-icoon. Afstand en tijd staan groter rechts. De bovenste balk toont in de lucht alleen de naam van de opdracht, zonder Vlieg naar. De gids is lokaal per speler (Samen spelen).

### Bijbanen

- Vier nieuwe korte bijbaantjes in Grunn. Vismarktkoerier: breng verse vis in een koelkist per fiets van de Vismarkt naar de restaurants; de kist wordt warm in de zon, schudden kost koeling en de koks leggen een vers koelelement terug. Studentenfeest: de gast zegt wat hij wil, jij kiest met 1, 2 of 3 het juiste drankje, alles zonder alcohol. Boerenmarktkraam: weeg kaas, aardappelen en bessen af op de gram (1 minder, 3 meer, 2 afrekenen) en pas op voor de kip op de weegschaal. Toeristengids: loop met een groep langs de stops rond de Martinitoren en vertel het verhaal dat ze willen horen.
- De nieuwe bijbanen horen bij de loopbanen Bezorging, Horeca, Landbouw en Podium en komen pas vrij als het verhaal dat vak opent (of als je de loopbaan al begonnen bent); tot dan zegt de baas waar je terecht kunt. Bestaande saves blijven alles houden wat al open was.
- Samen spelen: het studentenfeest, de boerenmarktkraam en de toeristengids doe je samen (tweede barkeeper, kraamhulp, mede-gids: E geeft extra fooi, ieder krijgt de volle beloning in eigen geld en loopbaan); de vismarktkoerier doe je in je eigen spel.

### Verhaal en personages
- Verhaal > Personages (eigenaar-screenshot): het dossier rechts heeft weer een vaste kop met portret, naam, rol en de status Ontmoet of Nieuw. De lege balk met een los groen vlak bovenaan was de kop zelf, die door de kolom werd platgedrukt. Korte feiten met een icoon (Leeftijd, Woont, Werk, Komt uit, Voor Tessa), de bio in een korte alinea en de rest achter Meer (Enter). Samen in staat per akte, met gedaan, nu (geel) en nog niet gespeeld (stippellijn) als vorm én woord; het dossier toont alleen je eigen voortgang. De kaart Kletsmaar heeft een knop Praat met de toets erin en verdwijnt als er niets in staat. Overig heet Nieuws & meldingen en heeft een envelop in plaats van drie puntjes.
- Menu: de lijsten en panelen van het pauzemenu hebben de smalle DS3-scrollbalk zonder pijltjes (scrollbar-color schakelde in Chromium de eigen opmaak uit). Cheats staat alleen nog in het menu in een dev- of testrun, of na Instellingen > Spelregels > Cheats in het menu (standaard uit).
- Verhaal (verfijnronde): lange ondertitels blijven langer in beeld (tot 12 seconden in plaats van 8), en met Leestijd op Ruim blijven ook de ondertitels van scènes en gesprekken 1,5 keer zo lang staan.
- Missies (verfijnronde): mislukt een missie voor de eerste keer, dan zie je de korte scène; probeer je het opnieuw en mis je weer, dan volgt alleen de uitslagkaart. De reden van het mislukken blijft langer staan als hij lang is.
- Missies (verfijnronde): na een gehaalde achtervolging of timingproef begin je bij mislukken in de volgende stap verder, niet meer helemaal vooraan.
- Verhaal (verfijnronde): lig je lang stil bij een doel, dan komt na vijf minuten het bekende appje en daarna nog twee keer een vriendelijke herinnering (na een kwartier en na een half uur), nooit tijdens een filmpje of een missie.
- Doelbalk (verfijnronde): een opdracht die al met een werkwoord begint ("Houd de tweede deur tegen", "Naar de serverkamer") krijgt geen "Bezig:" of tweede werkwoord ervoor.
- Verhaal (verfijnronde): de terugkeerkaart "Waar waren we?" past ook bij een ongewoon lange titel of eerste zin altijd binnen zijn woordenbudget; een beschadigde opslag kan geen negatief of absurd aantal mislukkingen meer geven.
- Missies (verfijnronde): een foutieve afstand of tijd (geen getal) kon een achtervolging, de dijkrace of de vastzit-hint laten vastlopen; dat is opgevangen.

- Verhaal, schrijfkwaliteit (sprint 22-11): 25 zwakke regels in akte 1 tot en met 5 zijn herschreven na een lees- en kiesronde (droog, absurd of warm, zie docs/verhaal/SPRINT-HUMOR-22-11.md). Tammo bevestigt minder en grapt meer ("Ik heb er acht." bij honderdvijftig euro, "Oogcontact gemaakt. Hij gaf voorrang." bij het schaap op de dijk), Jelle maakt van zijn nederlaag papierwerk ("Een nederlaag is een bijlage.") en laat in Oma's keuken voor het eerst iets los ("Zeg het maar. Ik schrijf het niet op."). De warme slotregels laten de romantiek zoet blijven ("De mooiste stoet die Grunn ooit zag. Niemand viel weg."). Samen spelen: gewone scènetekst, een gast ziet dezelfde variant mee. 18 al ingesproken regels wachten nu op een nieuwe opname.
- Twee nieuwe verhaalmomenten (#1124, #1139): Half drie, een nacht in de flat waarin Tessa friet bakt en Tammo zegt dat hij rijdt, en Verkocht, zegt het bord, waarin Durk en Douwe in Delfzijl een bord ophangen voor het pand echt verkocht is. Wie al verder is, mist ze niet en verliest niets. Samen spelen: van de speler die ze speelt, een gast speelt ze lokaal en er gaat niets over het net.
- Verhaal akte 3 (Aan de Eems): Jelles kantoor op wielen (TERPSTRA MOBIEL KANTOOR) staat nu echt achter zijn trekker-limo op de kermis, de duif van Tammo landt op zijn schouder en laat iets vallen op Daans jasje, en er klinken geluiden bij de stempel van de overdracht, het weglopen van de jury, de bots in de botsauto en de kermisexploitant. Dijkstra noemt Jelle bij zijn naam en op de helikopterhelling staan geen koeien meer.
- Verhaal akte 3: de dijkrace begint op de Bredeweg bij Bierum in plaats van in een weiland, Sjabbe vertelt over het havenkantoor op Lammerts kade (waar de container-missie eindigt), Jelle belt na de container nog in de nacht, en Anneke staat in het karakterboek vanaf de koffie bij Tessa's ouders.
- Eindkaart van een missie: "Missie geslaagd" stond twee keer op de kaart; nu staat er het Gronings "Mooi, dat gaait!" onder het kleine label. Een lange regel (20 missies) werd midden in een zin afgekapt en verloor "Nieuw doel: ..."; nu wordt er op een zin geknipt en blijft het doel staan.
- Recapkaart "Waar waren we?": als er ruimte is, blijft de hele opdracht staan in plaats van alleen de eerste zin ("Eerst de mosterd." werd "Eerst de mosterd. Vaar voor Jelles mosterdschip uit, dan sluit hij de bruggen achter je."); het "waar het om draait" gaat eerst weg.
- Een nieuw weetje meldt zich als "Opgevallen", "Onthouden" of "Gronings geleerd" en belooft geen lijst Aanwijzingen meer die er niet is.
- Aftitels: Beppe krijgt een naamkaart en de verzoening van Grunn en Fryslân een terugblikkaart (soep met een eierbal).
- Opening: de zucht van Tammo als de duif op zijn schouder landt en de klap van de stikker VERKOCHT hebben nu geluid (alleen met `?openingfilm`).
- Verhaal: humorronde met een paneel van drie beoordelaars voor de nieuwe stappen N1-N8 (Sjabbe, Veldkamp, Oma Trijntje, Klaas en anderen kregen een andere pointe); ook de winnaars voor de eerste 40 voetbalregels.
- Verhaal: het slot krijgt zes extra scènes. Tessa ontdekt de snackwagen langs een zandweg, Tammo en Tessa bouwen hem samen, Beppe en Oma Trijntje delen een keuken (Grunn en Fryslân verzoend), Jelle sluit achteraan de rij aan voor een eierbal van zijn oma en ze worden een stel op de kade. Na het proefbeleg legt Tessa de kaart op het luik: wedstrijd met Jelle, de wereld blijft open. De aftiteling begint met korte terugblikgrappen. Oude spelstanden spelen de nieuwe stappen niet opnieuw.
- Verhaal: de zes slotscènes (een wagen langs de weg, de eerste bak, soep en eierbal met Beppe en Oma Trijntje, Jelle achteraan de rij met Mem, een avond voor twee, de kaart op het luik) zijn nu geregisseerd: met de snackwagen, een rij, een deken, een soepketel, de mosterdpot van 1953 en een kaart met eenenveertig stippen. Beppe speelt zelf mee. Het luik van de aanhanger is nu de inspiratie voor het luik in de Escapade, Tessa telt in de avond voor twee wat Tammo echt zei, en de slotstappen staan op hun eigen dag (donderdag 27, zaterdag 29 en zondag 30 augustus). Het logboek kent elke slotstap.
- Verhaal: de dialoog van 15 bestaande scènes (onder meer Berend en het bakkie, Sjabbe, het Loket, Oma Trijntjes kamer, Klaas, Wubbo, Mem en de bal, de jurytafel, het krijgsberaad) is herschreven naar korte beurten met reacties die door elkaar heen praten, stiltes na de pointe en meer emotie op de sleutelmomenten; de nieuwe regels worden opnieuw ingesproken.
- Verhaal › Personages: onder elke personagekaart staat nu "Wie is dit?" met leeftijd, woonplaats, werk, herkomst en wat iemand voor Tammo en Tessa is. Je ziet alleen wat je al weet: een veld komt erbij als je iemand ontmoet of als een verhaalstap klaar is. Achter de kaarten staan nu 82 personagedossiers (ook wonen per akte en relaties).
- **Het verhaal draait om een plekje in de wereld:** Tammo en Tessa weten na hun studie niet wat ze willen en zijn bang elkaar kwijt te raken. De opening laat dat zien (een tekening op een bierviltje, "Ik weet nog niet wat ik wil"); de snackwagen is pas later een ontdekking (het luik in de Escapade, bij het herstel na de knuffel). De trailer eindigt op "Ontdek jezelf in Grunn".
- **Twaalf korte overgangsscènes** tussen missies, in de auto, in de flat of aan de telefoon: Tammo en Tessa zeggen zelf wat er net gebeurde en wat nu komt (onder andere het kaartje van de eerste studieweek, Rikus die belt, "Eerlijk winnen" na de kraak, "Over zaterdag"). Overslaan kan met Backspace of Escape. Na vier ervan maak je een kleine keuze (het kaartje, de jas, de zaterdag, de weg) die alleen de toon van dat moment verandert, nooit het verloop.
- **Wie is dit?** Berend, Sjabbe, Bert, Henk, Oma Trijntje, Dijkstra, Geert en Tinus worden eerst door iemand anders genoemd en dan pas ontmoet; Rikus is hoorbaar Tammo's jeugdvriend. De spelregel van de gouden bal is één zin: wie de bal heeft, zit de jury voor.
- **Jelle is vaker in beeld** en legt zijn koopboek zelf uit: bij Nachtstreek, aan de telefoon, in de ballon boven de Dollard, bij zijn kantoorwagen op de kermis en bij de juryleden in de stoomtrein. In de overgangsscène na de haven biedt hij dertigduizend euro voor Oma's recept.
- **Meer tijd om te zoeken naar een plekje (akte 2) en een nacht op een dijk (akte 4):** vier nieuwe activiteiten zonder beloning, die je kunt overslaan. In akte 2 proberen Tammo en Tessa een middag het terras aan de Grote Markt (de gast vraagt of ze al samen zijn en bedoelde de rekening), rijdt Tammo een bezorgrondje bij Bedum terwijl Tessa de kaart in koeien leest, en vullen ze samen de lijst op de koelkast aan met wie wat kan. In akte 4, na het logboek in Veendam, slapen ze in het oude busje van Rikus op een dijk bij de Dollard: sterren, een bijna-moment en een schaap. Een oud spel voorbij zo'n stap speelt hem niet; een oud spel ervoor krijgt hem nog. Samen spelen: de voortgang is per speler; een gast speelt deze stappen lokaal in zijn eigen spel, wie het spel opende ziet niets van de scène van een gast en niemand krijgt er geld, een vlag of een wagen-mijlpaal door.
- **Oma's recept in korte beurten**, de vijf vrienden aan het prikbord, Tessa blijkt boerendochter, Mem belt Tessa hoorbaar ("Jas aan") en laat in de kist op het skûtsje een briefje achter. In akte 4 komt de juryregel van Berend in korte beurten, heeft het bewijs uit het logboek een aanleiding en ruziën twee vrienden van Oma in Tinus' schuur terwijl Tammo zijn woorden niet vindt.
- **Het Ontzet:** Jelle verliest op zijn eigen vergunning in drievoud en op een warme eierbal van Tammo, niet alleen door Mem. Na de vijf woorden kust Tessa Tammo midden op de Grote Markt; Berend telt mee. De epiloog toont dat ze een stel zijn en dat Jelle intussen panden blijft kopen.
- **Nieuwe gezichten:** meneer Veldkamp met zijn duiven op de gang, Daan de kermiszanger, Stien de frituurmentor, Tessa's moeder en haar nichtje Lieke (een familiediner in Oma's keuken). Op de koelkast groeit een lijst "Tammo vindt, Tessa vindt, wij vinden"; in de Escapade nieuwe gesprekken (vraag van de dag, een onvoltooide zin, een autoduet op de radio).
- **Jelle dwarsboomt, de romantiek groeit (akte 3 en 4):** zes korte verhaalstappen zonder beloning, die je kunt overslaan. Jelle probeert het met bureaucratie (zeven brieven van de gemeente, een wielklem op artikel 4a), omkoping (een envelop met gratis frikandellen voor Lammert, een betaalde tafel) en Tessa leert zijn papier lezen. Ondertussen: Tammo en Tessa vullen samen een kasboekje, koffie bij Tessa's ouders (Tammo's onvoltooide zin), een dubbele date met Rikus en Femke, en Beppe die in het Fries vraagt wanneer ze trouwen (met Tammo's dagdroom). Durk en Douwe laten een zachte kant zien en Jelle krijgt van zijn oma een warme eierbal in een broodtrommel mee. Een bewaard spel dat al voorbij zo'n stap is, speelt hem niet meer. Samen spelen: de stappen zijn van wie het spel opende; Tammo en Tessa zijn de lokale hoofdpersonen, een andere speler is partner en NPC, en de voortgang telt per speler (net als N1 tot en met N8). De regels hebben nog geen stem en staan als ondertitel tot de volgende opnameronde.
- **Gaswinning en aardbevingen zijn uit het verhaal:** Willemien in Loppersum laat haar huis gewoon verbouwen, de nieuwsregels over trillingen noemen geen gaswinning meer en de bijbaan Herstelploeg heet nu Dorpshuis Noord.
- **Geen Aanwijzingen meer in het pauzemenu:** het tabblad Verhaal > Aanwijzingen, het blokje "Wat weten we?" bij de opdrachten en de kaart Aanwijzingen bij Spullen zijn weg; ze voegden niets toe. Het verhaal moet duidelijk worden door wat mensen vertellen. "Waar het om draait" per hoofdstuk blijft bij de opdrachten staan. Je voortgang en je opgeslagen spel veranderen niet. Een oude keuze voor het tabblad opent gewoon Opdrachten.
- **Waar waren we? (nieuw):** laad je een opgeslagen spel (Doorgaan), dan staat er eerst een korte kaart met waar het verhaal om draait, wat je het laatst deed en wat nu het doel is. Overslaan met Enter, Esc, spatie of een klik; hij sluit ook zelf na veertien seconden. Een tweede keer opnieuw laden bij dezelfde stap binnen tien minuten laat hem weg. Uit te zetten via Instellingen > Camera > Terugkeerscène (die gaat nu over de terugblik en de flatscène samen). Samen spelen: de kaart is van wie zelf Doorgaan kiest (een spel laden kan niet in een sessie); er gaat niets over het net en niets in je spel. De laatst geziene stap wordt per apparaat bewaard.
- Tammo en Tessa zijn net afgestudeerd en trekken de wijde wereld in: ze leerden elkaar vijf jaar geleden kennen tijdens de studie in Groningen (Rikus blijft Tammo's jeugdvriend). Tammo is vierentwintig ("Ik ben vierentwintig, oma."), Tessa geloofde zijn zeegrap vijf jaar en Tammo zweeg vijf jaar. Bio's, naamkaarten en prestatiekaarten volgen. Ze zijn werkloos en hun eerste klusjes komen uit het spel; de slotkaart van de trailer zegt nu "Twee afgestudeerden. Eén frietwagen. Geen plek." Vier gesproken regels tonen tot de volgende opnameronde alleen ondertitels.

### Opening, trailer en benchmark

- **Benchmark opnieuw ontworpen:** voor de meting kies je een route ("Grunn in een dag", een mini-film door stad, polder, water, kermis, storm en nacht, of Klassiek voor vergelijking met oude metingen), een lengte (volledig of kort) en of Tammo en Tessa commentaar geven. Tijdens de meting staat bovenin "Scène n van m". Het resultaat is een rapportkaart met een cijfer van 1 tot 10, de vakken Vlotheid, Stabiliteit en Haperingen, een grafiek van de fps, de laagste 1% en 0,1%, de frametijden, de scènes waar het hapert, de fps per grafische stand en de aanbeveling. Je bewaart het resultaat als tekstbestand op je eigen computer; er gaat niets over het netwerk.
- **Nieuwe opening (nog achter een schakelaar):** een film van ca. 3 minuten: zwart met Rikus op de radio, zonsopgang boven de Martinitoren, fietsers en een meeuw, Tammo met zijn koffie en zijn duiven (naamkaart), de keuken met Tessa (naamkaart) en het gesprek over de bank, de wedstrijd, de tekening en samen blijven, een man in een blauw colbert die aan de overkant een stikker VERKOCHT plakt, verhuisdag met honderdvijftig euro en een lekke band, de titelkaart en de landing bij jou. Geen flitsen; overslaan houd je Spatie ingedrukt. Gaat er iets mis, dan speelt het spel de oude opening.
- **Opening en trailer voor het nieuwe verhaal:** de titelkaart van de opening zegt nu "Ontdek jezelf in Grunn." (geen frietwagen meer als belofte). De nieuwe verhaaltrailer (75 s) laat twee vrienden zonder plan, de duiven, een Fries in een blauw colbert en heel Groningen in de zomer zien; de oudere trailers dragen dezelfde slogan.

### Voetbal

- Voetbal: na een wedstrijd geven het veld, de doelen, het bord, de bal en de spelers hun geheugen weer terug (geen groeiend geheugen meer bij een carrière met veel wedstrijden).
- Voetbal: Tessa is de ster en Tammo helpt haar shinen. In akte 4 komen drie korte stappen (schoenen kopen, de eerste training in Veendam, een rondje voor het team); oude saves krijgen ze als gedaan of nog te spelen. Samen spelen: per speler, in zijn eigen verhaal.
- Voetbal: clubaandelen. In het Manager-scherm koop je een deel van je club (10, 25, 51 of 100 procent); elke competitieronde keert dividend uit en je kunt het aandeel voor 75 procent terugverkopen. Een sponsor kiest voortaan een echt bedrijfspand uit de Bezit-pandindex; wie dat pand bezit, krijgt hooguit tien procent meer klanten op thuisdagen.
- Voetbal: het commentaar kent het seizoen. Hilbrand en Roelie praten over de ronde, de plek in de stand, de laatste ronde, de beker, de Waddenbeker, een debuut, een doelpunt van de ster en de sponsor (82 nieuwe vaste regels staan op de wachtlijst voor de stemmen).
- Voetbal: de hele wedstrijd staat voorop. De poort in de Euroborg heet nu "Wedstrijd spelen" (elf tegen elf of vijf tegen vijf, vorming, stijl, competitie) en het keuzescherm opent met die knop; de penalty's blijven een minigame bij de poort ernaast.
- Voetbal: een wedstrijd als uitzending. Je ziet de opstelling bij de aftrap, een scorebord met clubembleem (verzonnen), klok, stand en kaart- en blessure-icoontjes, een rustpauze met statistieken (balbezit, schoten, hoekschoppen) en een eindsignaal met samenvatting en Man van de match. Boven je speler staat zijn naam, met een passpijl, een schotpijl en een veldradar.
- Voetbal: camera-regie en herhaling. De camera wisselt bij een dode bal naar de zijlijn, de doelcamera, de viering of de hoekschop; {3} (of de D-pad omlaag) kiest automatisch, achter je speler, tv-uitzending of hoog. Na een doelpunt of een grote kans zie je een korte herhaling (alleen als je alleen speelt; overslaan met {F}).
- Voetbal: twee commentatoren, Hilbrand en Roelie, praten mee met aftrap, kansen, reddingen, doelpunten, kaarten, blessures, wissels, strafschoppen, rust, einde, comebacks en derby's, afwisselend en zonder herhaling, met ondertitels (de stemmen volgen in een opnameronde).
- Voetbal: meer spelregels. Gele en rode kaarten, blessures (zonder beeld) met wissels, strafschoppen en vrije trappen op doel; buitenspel is optioneel. Kaarten en blessures zet je uit met {6} in het keuzescherm.
- Samen spelen (voetbal): kaarten, blessures en statistieken zijn van wie het spel opende; het commentaar, de camera-regie en de radar zijn lokaal bij elke speler; een herhaling is er alleen solo.
- **Voetbalcarrière (nieuw, nog niet in beeld bekeken, #1106):** na akte 4 kun je als Tessa of Tammo een carrière beginnen bij een lokale club bij jou in de buurt, met de ander als teamgenoot. Elk seizoen heeft zeven rondes, een ronde per drie speldagen: speel een ronde zelf (meer geld en ervaring) of laat hem uitrekenen. Je traint per speldag, groeit in tempo, schot, pass, uithouding en verdedigen en stijgt via Talentenklasse en Terpklasse naar de Kroonklasse, met de Dijkbeker en de Waddenbeker. Later word je kapitein, trainer en manager (transfers en clubkas). Alle clubs en spelers zijn verzonnen. Je vindt het onder Loopbanen bij het vak Buiten.
- Voetbalcarrière: een wedstrijd speel je op het echte sportpark van de thuisploeg (281 parken in de provincie), sponsors zijn verzonnen bedrijven en blessures zijn zonder beeld, uit te zetten en nooit blijvend.
- Er zijn elf nieuwe prestaties voor de voetbalcarrière (Debuut op het sportpark tot en met Manager).
- Voetbal: clubs met een streep of in twee helften spelen nu echt in dat shirt (de tweede kleur als laag op het shirt, nooit een logo); de keeper blijft effen. Samen spelen: lokaal beeld, iedereen ziet de shirts van het team op zijn eigen scherm (nog niet in beeld bekeken).
- Voetbal: langs de zijlijnen staan reclameborden met de verzonnen namen van je sponsors (hooguit drie), op het sportpark en in de Euroborg; zonder sponsor geen borden. Samen spelen: de sponsors zijn van jouw carrière, dus alleen in je eigen spel (nog niet in beeld bekeken).
- Voetbal: de trainende teams op de velden trappen hoorbaar tegen de bal, zacht en alleen binnen 60 meter, met het bijschrift van de bal (Bal trappen). Samen spelen: lokaal decor, geen netwerk (nog niet beluisterd).
- Land en bedrijf heeft een tabblad Club: je clubaandelen, het dividend per ronde, een nieuw aandeel in je eigen club (je geld blijft voor een kwart over, verkopen levert 75% op) en je sponsors. Samen spelen: een aandeel is van jouw profiel en komt mee in andermans wereld; ieder ziet alleen de eigen aandelen (nog niet in beeld bekeken).

### Bezit en snackwagen
- Boerderij (#1013, #1005): de boerderijschermen zijn beeld-eerst. Trekkers, maaidorser, laadmachine en werktuigen staan als 3D-plaatje bij Machines, schuur en silo bij Erf, een gewasveld bij Gewas, Percelen en Overzicht, en koe, schaap en kip bij Dieren; het gefocuste item draait langzaam. Eén WebGL-context voor het hele menu, plaatjes komen lui en gaan weg als je het menu sluit; bij Minder beweging draait niets. Uitleg zit achter een i-knop, de veldkaarten tonen kilo's en euro's als grote getallen en lege lijsten hebben een plaatje en één zin. Zo’n 16% minder tekst op de boerderijtabs. Samen spelen: de plaatjes zijn lokaal, de data blijft per speler. Niet door een mens in beeld bekeken.

- Bezit: je kunt je percelen verzekeren tegen stortbuien (3 euro per ha per speldag, dekt 80% van het verlies, geldt vanaf de dag erna) en mieren en wespen bestrijden (houdt tien speldagen stand); de knoppen staan bij de bulkacties in Land en bedrijf. Het dagrapport meldt de premie.
- Bezit: de perceelkaart toont je buren (percelen binnen 300 m, hoeveel van jou en van medespelers) en bij een eigen perceel hoe het beheerd wordt. Het verzonnen Notariaat De Zegelhoek meldt het zodra Land of Bedrijven opengaat.
- Samen spelen: verzekering, bestrijding en het bericht van het Notariaat zijn van de speler zelf (eigen bezit, geen netwerkverkeer); een gast regelt ze alleen voor zijn eigen percelen.

- Snackwagen: de wagen groeit mee met het verhaal. Het menu samenstellen opent na Oma Trijntjes recept, vergunningen kopen na Lammerts kade en de kermis, medewerkers-wagens na het team van Berend, Tinus en Wubbo, je eigen wagen op een standplaats zetten na de Vismarkt, en een tweede wagen en plekken van Usmem overnemen aan het eind van de zomer. Een dichte stap laat een hint zien; de belettering is eerst SNACKWAGEN en wordt TAM & TES zodra de wagen zijn naam heeft. Een opgeslagen spel van voor deze wijziging houdt alles open.
- Samen spelen: een gast kan meewerken in de snackwagen van een medespeler (ook van de host); de eigenaar verkoopt die dag 8% meer en de gast verdient zijn uurloon uit nieuw geld.
- Bezit: de eigen snackwagen levert ongeveer twee keer en een groot snackimperium ongeveer vier keer zoveel als actief werk; passief inkomen buiten de snackwagen blijft binnen drie keer.
- Bezit: je ketens hebben zichtbare vrachtwagens: een chauffeur rijdt overdag grondstof van je percelen naar je verwerker en de producten naar je winkel (hoogstens vier tegelijk binnen 230 m).
- Bezit: een sponsor van de voetbalcarrière krijgt een eigen pand in de wereld (een bakkerij, bouwmarkt, snackbar of ander bedrijfspand dichtbij de club) dat je gewoon kunt kopen; het pand krijgt de verzonnen naam van de sponsor, en als eigenaar verdien je op thuiswedstrijddagen hooguit 10% extra omzet, nooit een tweede sponsorbedrag. Samen spelen: de sponsorstand is van je eigen carrière.
- Bezit: in je eigen zaak lopen klanten rond naar je omzet (hoogstens zes), E bij de toonbank opent het menu Land en bedrijf, en een eigen woning of kantoor krijgt een eigen kleurenstel. De naam van je voetbalsponsor hangt als bord op het sponsorpand, met op thuiswedstrijddagen hooguit 10% meer omzet. Ketens met een schakel zonder eigen pand laten toch hun wagens rijden. Samen spelen: alles blijft per speler; een medespeler ziet "Van <naam>" en de gewone figuranten.
- Bezit: in een pand van jezelf is de toonbank nu je beheerpunt (E): de omzetregel van vandaag, hoogstens zes klanten en altijd open; een medespeler ziet "Van <naam>" en kan niets sturen.
- **Snackwagen en Usmem Snacks (eindgame van Bezit):** de frietwagen heet nu Snackwagen. Vanaf akte 5 opent in Land en bedrijf het tabblad Snackwagen: zestien standplaatsen (Grote Markt, station, Reitdiephaven, de kust en meer) met een vergunning van 40 speldagen, een menu uit je eigen keten, een grotere wagen, koeling, eigen sauzen en medewerkers-wagens. Het beste plekje van de stad is van Jelle Terpstra's Usmem Snacks: neem het over, ontmoet zijn bod, prijzenoorlog en valse recensies en bouw je Snackimperium (score 0 tot 100).
- De kaart heeft een laag Standplaatsen (blauw vrij, groen van jou, rood van Usmem, een andere kleur van een medespeler); je snackwagens en die van Usmem staan geparkeerd in de wereld. Drie nieuwe prestaties: Eerste standplaats, Tien standplaatsen en Usmem overtroefd.
- Jelle Terpstra speelt met formulieren, een enveloppe voor de Gemeentelijke Vergunningsdienst Noord en lage prijzen; jij wint met tevreden klanten, vaste klanten, hulp aan de buurt (gratis porties, schoonmaakdag, buurtavond) en bondgenoten die je eerder hielp. Een omkoping van Jelle kan mislukken, en verliezen kost nooit je standplaats. Het blok Buurt en klanten staat in het tabblad Snackwagen.
- Een prijzenoorlog drukt ook de prijs van friet en kaas bij je ketens, en je menu gebruikt de voorraad van je eigen verwerker. Panden en wagens blijven altijd toegankelijk: openingstijden raken alleen de omzet.
- Samen spelen: iedere speler bouwt een eigen imperium met eigen voortgang; een standplaats die een medespeler heeft is voor jou niet te koop (net als percelen), en verliest hij de claim, dan krijg je je geld terug.
- **Bezit (epic #1095), in opbouw:** bij het bouwen van de wereld komen er twee kleine indexbestanden met de koopbare percelen (13.664, met een stabiel ID, toegangsklasse en soort) en de bedrijfspanden; het spel laadt ze pas als je iets met Bezit doet.
- De claims van Samen spelen lopen nu echt over het netwerk: koopt een medespeler een perceel, dan zie je dat meteen, wie wegvalt laat zijn claims los en een late gast krijgt de claims van de sessie. Oudere versies negeren het bericht.
- Samen spelen met Bezit: een perceel dat een medespeler in de sessie koopt, zie je als "van <naam>" in zijn kleur en is voor jou deze sessie niet te koop; kopen twee spelers tegelijk, dan wint de eerste en krijgt de ander zijn geld terug. Een perceel is nu minstens 2.400 waard, en passief inkomen (pacht, personeel, winkels) vlakt zacht af naar een plafond, zodat actief spelen het meest blijft opleveren.
- Wat je koopt zie je terug in de wereld: een paal met een bord (naam en "Van jou") op je percelen en panden, en een pin met de stand van het veld op de kaart en de minikaart. Een medespeler krijgt zijn eigen kleur en naam op zijn percelen.
- Het menu Boerderij heet nu Land en bedrijf, met vier onderdelen: Overzicht (aandachtspunten, al je percelen, sorteren en filteren, bulkacties en personeel), Boerderij (zoals je hem kent), Bedrijven (panden in de buurt kopen, renoveren en verkopen; de omzet komt elke speldag binnen) en Te koop (de dichtstbijzijnde percelen met Doel en Koop). Kopen en verkopen vraagt altijd eerst een bevestiging.
- Kaartlaag Te koop: op de kaart zie je de percelen van de provincie met een prijs, groen als ze van jou zijn en grijs met een slotje als ze niet te koop zijn (geen toegang tot een weg). Klik een perceel voor de kaart met bodem, ligging, verkoper, verwachte oogst en Koop met een bevestiging; het veld verschijnt daarna bij je boerderij. Wie veel land heeft, betaalt meer voor het volgende perceel.
- **Bezit, tak Percelen (#1101), in opbouw:** een gekocht perceel werkt als veld van je boerderij, en een grote akker vraagt meer rondes in plaats van meer opbrengst per ronde.
- Landarbeiders en voormannen werken je percelen af voor een loon per speldag (70 tot 80% van de opbrengst van handwerk: handwerk levert minstens 25% meer); verpachten levert 0,9% van de koopprijs per speldag; hoe meer je beheert, hoe minder elk extra perceel oplevert.
- Vee op je weide (melkvee, schapen, kippen), boomgaardfruit als gewas, een beheerscherm-model met sorteren, filteren en bulkacties, en korte boerenregels van Tessa.
- Bezit, in de wereld: je personeel rijdt zichtbaar de rijen van je percelen (een boer op een trekker met het werktuig van de taak, hoogstens vier tegelijk binnen 230 m), het vee staat op je weide (hoogstens twaalf dieren per kudde), boomgaardfruit heeft een boompje en een afnemer (Fruitveiling De Bongerd bij Zuidhorn), en Tessa laat af en toe een korte regel horen bij je eerste perceel per streek, je eerste oogst, vee, personeel en pacht (alleen tekst).
- Bezit: je percelen krijgen een echte omtrek. Op de kaart Te koop zie je de vorm van het perceel in plaats van een schets en in de wereld ligt een dunne lijn rond je eigen percelen (en die van een medespeler). Het vormbestand is 311 KB gzip en wordt pas geladen als je iets met Bezit doet.
- Bezit, tak Bedrijven (nog niet zichtbaar in het spel): regels voor de omzet van winkels per speldag met vier beheerknoppen (prijs, voorraad, personeel en openingstijd), een dagrapport met de reden ("Brood uitverkocht om 14:00: meer voorraad"), verhuur van woningen, belasting en onderhoud, de lijst van wat niet te koop is met de reden erbij, personeel (de kassier die er stond blijft) en de frietwagen als eigen bedrijf.
- Bezit, productieketens: melk naar kaas, aardappelen naar friet, graan naar brood, eieren, gras naar hooi en bieten naar de Suikerhal met een voorraadbuffer per schakel, wagens met een chauffeur en extra marge voor een eigen keten (tot 35%); een prijs per streek per dag die zakt als je te veel in één streek levert; en gebeurtenissen als droogte, stortbui, mieren, wespen, een machine die kapot gaat, ziek vee, een controle van de Inspectiedienst Noordrand, staking, veiling, veilingdag, landbouwbeurs, buren en kermis.
- **Bezit, ketens, streekprijzen en nieuws (#1103), nog niet door een mens gespeeld:** in Land en bedrijf > Overzicht staat per keten (melk naar kaas, aardappelen naar friet, graan naar brood, eieren, gras naar hooi, bieten naar de Suikerhal) wat de schakels doen: voorraadbalken, doorvoer, de zwakste schakel en wat je kunt doen (een eigen pand als verwerker of verkooppunt koppelen, een wagen met chauffeur erbij, een schakel uitbreiden, de bron kiezen). Een eigen schakel geeft extra marge (+15%, samen +35%); binnen 500 m is geen wagen nodig. Sluit je een keten van eigen grondstof tot eigen verkooppunt, dan krijg je de prestatie Van akker tot toonbank.
- Elke oogst en elke levering krijgt de prijs van de streek van het perceel op de dag van de wereld: wie veel in één streek levert, drukt de prijs daar (3% per 1.000 kg, herstel 25% per dag). In het Overzicht staat het bord Prijzen vandaag per streek met de beste streek, per product.
- Nieuws van het land (hoogstens vijf regels): droogte, stortbui, mieren en wespen drukken de oogst van je percelen (ook van personeel en pacht, en bij handwerk met een melding); een machine met veel slijtage kan stilvallen, vee kan ziek worden (de dierenarts kost geld), de Inspectiedienst Noordrand geeft een boete of lof, de koeling van je keten kan uitvallen, en een buurman komt met een keuze. Bij een dorpsfeest of kermis staat de trekkertrek als aanbod in het nieuws (de wedstrijd zelf is nog niet te spelen).
- Frietwagen als bezit: in Bedrijven kun je de frietwagen kopen (zonder pand), een standplaats kiezen (Grote Markt, station, Noorderplantsoen, dorp, kust of de kermis), renoveren en verkopen; de dagomzet komt elke speldag binnen. Hij kan ook de snackbar van je frietketen zijn.
- Woningen: het aantal woningen per plaats komt nu uit de wereld (geen schatting van 1.500 meer; de stad Groningen blijft een schatting) en in Bedrijven staan woningen in de buurt te koop. Een gekochte woning wordt verhuurd en kan een paar dagen leeg staan als de huurder verhuist.
- Snackwagen: vergunningen die tijdens een lange slaap of rit aflopen worden verlengd met het geld dat er op dat moment nog is; eerder werd per dag het hele saldo opnieuw gerekend en verdween het tekort
- Snackwagen: een bod van Usmem aannemen nadat de vergunning is vervallen telt niet meer als weigeren; het aanbod blijft staan tot het verloopt
- Frietwagen als verhaalcadeau levert bij verkoop niets op (een gekochte wagen nog steeds driekwart van de prijs)
- Verhaal: een oud opgeslagen spel dat bij de reis T4 stond krijgt de voetbalstappen V1 tot en met V3 alle drie nog te spelen

### Autotuning en kapper

- Nieuw: de Pimp-werkplaats. In elke garage, op de werf, bij de fietsenmaker en bij de tuningwinkel staat bovenaan "Pimp-werkplaats" voor je eigen voertuig. Je ziet elke keuze meteen op je auto (draaien met de muis) en betaalt pas bij Installeren: lak en afwerking (glans, metallic, parelmoer, mat), tweede kleur, strepen en stickers (Frituur Zonnedijk, Kwark Racing, Grunn Drift Team en meer), velgen en banden, spoiler, bodykit, diffuser, dakdrager, uitlaat, koplampen, underglow die 's nachts brandt, raamfolie, een verzonnen nummerbord en een hanger. Drie builds per voertuig, voor en na naast elkaar, volledig met controller.
- De Pimp-werkplaats is nu een showroom: je voertuig staat groot op een draaitafel met studiolicht, spiegelende vloer en een wand met neon, per werkplaats een eigen sfeer. Kies een camerastand (schuin, voor, zij, achter, wiel, detail, hoogte), zie voor en na naast elkaar en kijk hoe een wijziging even oplicht, een spuitbus de lak aanbrengt of de velgen draaien. Alle keuzes zijn grote tegels met een echt voorbeeld en een icoon per onderdeel. De snackwagen draagt standaard de naam TAM & TES.
- Nieuw: Ophanging bij Onderdelen: scherper door de bocht of zachter, nooit meer dan een paar procent. Niet elke garage heeft alles (grote garages hebben meer) en elke dag zijn er drie dagaanbiedingen met 25% korting.
- Nieuw: de snackwagen is te tunen met luifel, uitstalling (krijtbord, klaptafel, vlaggenlijn), bakkenlicht, frituurdamp, geurpakket, bijtjes en een eigen belettering.
- Soms rijdt of staat er een gepimpte auto in de stad (hoogstens ongeveer drie op de honderd, in de polder nooit). Heel af en toe is er een autotreffen op een parkeerplaats: kijk rond en neem een frietje. Een gepimpte auto is nooit een reden voor de politie.
- Samen spelen: medespelers zien jouw gepimpte voertuig, ook als je het laat bezorgen. Tuning kopen kan alleen in je eigen spel.
- Autotreffen: soms, op een gewone dag ongeveer een op de twintig en in het weekend vaker, staan er 's avonds gepimpte auto's bij Haren of aan het Reitdiep. Loop erheen, kijk rond en blijf bij een auto staan: de eigenaar vertelt over zijn lak, velgen of underglow. Geen racen, geen beloning, geen politie. Bij Samen spelen is dezelfde dag voor iedereen hetzelfde treffen.
- De Pimp-werkplaats heeft per categorie een kop met icoon en een zin uitleg, de toetsen staan in de knoppen (Terugdraaien, Voor en na, tabbladen) en met toetsenbord of controller kom je overal (Home en End springen naar de eerste en de laatste rij). Er klinkt een geluid bij elke wissel en bij Installeren: spuitbus bij lak, ratelsleutel bij velgen en carrosserie, slagmoersleutel bij onderdelen, neon bij verlichting.
- Kapper: de kapsels staan in groepen (kort, halflang en lang, krullen, opgestoken en gevlochten) en de kapper knipt: schaar, tondeuse of föhn, met een regel erbij.
- Nieuw in de Pimp-werkplaats: een finishvlag-band langs de zijkant, draaivelgen en schotelvelgen, een eendenstaart, een rallykit met modderflappen en beugel, een fietsendrager en een surfplank op het dak, strenge koplampen, schoorsteenpijpen, en een badeendje of frietpunt aan de spiegel. Ze staan in de tegels met een eigen voorbeeld, en soms rijdt er een rallyauto met een fiets of surfplank op het dak rond. Samen spelen: medespelers zien ze op jouw auto (oudere spellen tonen de gewone versie); kopen blijft in je eigen spel.
- Prestaties: Pimp my Ride, Garagebaas en Hele show.
- Pimp-werkplaats: bij te weinig geld zegt Installeren hoeveel je nog mist.
- Kassa in een winkel of café: te weinig geld noemt het tekort en bedragen staan met duizendtallen (€1.250).

### Kleding

- Voetbalkleding: Tammo en Tessa voetballen in echte voetbalkleding die via de kast werkt: voetbalshirt (korte en lange mouw, zes patronen), keepersshirt, voetbalbroekje, kousen, scheenbeschermers, noppenschoenen, keepershandschoenen, aanvoerdersband, trainingsjack, trainingsbroek en opwarmhesje (25 stukken, afdeling Sport, in de kast onder Sport). Bij een wedstrijd, training en penaltyserie trekken ze het tenue van hun club aan en daarna krijgen ze hun eigen kleren exact terug, ook als het spel midden in een wedstrijd stopt. Bij de spelerspoort dragen ze het trainingspak van hun club.
- Voetbalkleding: het tenue groeit mee met je carrière: een simpel katoenen dorpsshirt met een handgeschreven nummer in de Talentenklasse, rugnummer, naam en een lokale sponsor in de Terpklasse, een technisch shirt met het sponsorpaneel in de Kroonklasse en een speciale editie met derde tenue in de Waddenbeker. Bij promotie of degradatie volgt "Nieuw tenue: <niveau>" en liggen de nieuwe stukken in de kast.
- Voetbalkleding: in het tabblad Club zie je je tenue met een 3D-voorbeeld van het shirt en kies je thuis, uit of derde en je rugnummer (toetsen 1, 2, 3, - en +). De wedstrijdfiguren (teamgenoten en tegenstanders) dragen hun clubkleuren uit hetzelfde kledingsysteem; zonder club draag je een neutrale trainingsset.
- Voetbalkleding bij Samen spelen: de anderen zien jouw tenue als gewone outfit (geen nieuw bericht); je rugnummer en sponsorpaneel zie je alleen zelf. Een hostwissel midden in een wedstrijd laat het tenue staan.
- Kleding: elk kledingstuk heeft in Spullen, de kledingwinkel en de kast een eigen voorbeeld van alleen dat stuk, niet meer van Tammo met zijn hele outfit. Een pet, bril, schoen of ketting staat los in beeld; een shirt, jas of broek hangt aan een neutrale etalagevorm zonder gezicht, huid of haar; een baard staat op een kale kop, een sjaal, tas of ketting op een buste, een horloge of handschoen op een onderarm. Een set (Stadjer classic) is een rekje van zijn stukken in plaats van een poppetje. Het stuk heeft zijn eigen kleur en de tegel krijgt een zachte tint van die kleur. Slepen draait het stuk in het detail; bij Minder beweging staat het stil. Het pashokje, de outfits, de bewaarplekken en het postuur tonen nog wel jezelf: daar draait het om hoe iets staat.
- Kleding: bij de kapper zie je het kapsel op een neutrale kop in de gekozen haarkleur, niet meer het gezicht van Tammo of Tessa.
- Kleding: ambulancebroeders zitten in een opvallende jas en werkbroek, en buschauffeurs en taxichauffeurs dragen een net overhemd of poloshirt met nette schoenen. Elke speler ziet een eigen versie (lokaal, zonder netwerkverkeer).
- Kleding: de pet van Tammo steekt niet meer door zijn hoofd. Het haar zit onder de pet, de pet ligt boven de wenkbrauwen en de oren, en het plaatje van de Stadjer ligt op de pet. Een knot zit onder een pet laag in de nek, een staart komt onder de achterrand uit, staartjes hangen op oorhoogte en een hanenkam past er niet onder (de zijkanten blijven). Hetzelfde geldt voor de baseballpet, de platte pet en het zomermutsje, met elk van de 17 kapsels.
- Kleding: een bloemenkrans, feestoren, sluier of kroontje past om het haar (ook een afro of krullen) in plaats van erin te zitten.
- Kleding: ketting, parels, kralen en hanger liggen op de schouders en de borst, ook bij smal en breed postuur (voorheen zat een deel in het shirt). De sjaal volgt de schouders en blijft buiten de kraag en de revers; het horloge en de handschoenen zitten recht om de pols (de arm stak er een paar millimeter doorheen); met handschoenen aan zit het horloge boven de manchet.
- Kleding: het overhemd in een open jas, de revers, de rits en de buidelzak van de hoodie liggen op de romp in plaats van als plank ervoor; de schoudertas hangt tussen romp en arm en de band loopt schuin over borst en rug.
- Kleding: de kleding-clippingaudit (`scripts/kleding_clipping_audit.mjs`) meet 6.100 combinaties van personage, lichaamsvorm, kapsel en kledingstuk en `scripts/kleding_clipping_test.mjs` bewaakt dat in de lichte suite; zie docs/KLEDING-CLIPPING-22-11.md. Samen spelen: medespelers zien dezelfde, gerepareerde kleding via de bestaande outfit-code; er is geen netwerkwijziging.
- Kleding: de mensen op straat zijn meer gemengd: ambtenaren in het centrum en wandelaars komen erbij, elke figuur heeft een eigen kleurstemming (aardetinten, pastel, fel, donker of koel, met af en toe een accent) en een lichaamsvorm die bij zijn beroep past, zonder extra meshes.
- Kleding: het pashokje in een kledingwinkel werkt echt: gordijn dicht, je past wat de winkel vandaag heeft over je eigen outfit, trekt aan wat je al hebt, bewaart de look in een van de vijf outfits en kunt de code ervan delen (outfit-code 3: stukken, kapsel en postuur). Een kledingwinkel zonder eigen menu heeft nu ook een eigen aanbod bij de kassa.
- Kleding: een bewaarde outfit onthoudt ook je postuur; toets 6 wisselt dus ook van vorm. Elk kledingstuk heeft een pictogram per soort (pet, bril, shirt, jas, broek, schoenen, tas, sieraad, horloge, handschoen) en het winkelmenu springt met Home, End en de cijfertoetsen 1 tot 9 naar een rij.
- Kleding: kleding ritselt bij aan- en uittrekken, een jas gaat dicht met een rits en het pashokje heeft een gordijn (alleen jijzelf hoort het; de opnames volgen met de SFX-ronde).
- **Kleding is een eigen systeem:** losse kledingstukken (63 soorten in 12 slots: hoofd, bril, gezicht, hals, sieraad, shirt, jas, broek, schoenen, tas, pols en handen, in tientallen kleuren) koop je in de kledingwinkel en doe je aan of uit. Het aanbod wisselt per winkel en per dag, op vrijdag is er uitverkoop, en je past elk stuk in de 3D-preview op je eigen personage. Tammo en Tessa hebben elk hun eigen kast met vijf outfits om snel te wisselen; Spullen > Kleding laat stukken en complete sets zien en je trekt ze daar ook onderweg aan of uit. Je oude sets blijven bestaan als stukken en je draagt wat je aanhad. Alleen het zwarte incognito-stel geeft nog een bonus (de politie raakt je sneller kwijt). Nieuwe prestaties: Nieuwe look, Past als gegoten en Hele kast. Samen spelen: medespelers zien elkaars kleding (optioneel veld, een oudere versie negeert het); NPC's krijgen hun kleding uit rolpools, nu klaar voor gebruik. De kapper hoort bij je outfit: stijl en kleur worden bewaard per personage, zitten in je outfits en worden door medespelers gezien; Tammo of Tessa reageert na het knippen en er is een prestatie Nieuw kapsel. Met toets 6 wissel je te voet naar de volgende outfit. Voetgangers, halte-wachters en publiek kleden zich per buurt en uur uit dezelfde stukken. Wie in Samen spelen andere kleren of haar krijgt, wordt meteen opnieuw gezien. Kleding en haar zijn voor iedereen: elk stuk is los te kiezen en te combineren (sets zijn een snelkoppeling), alle personages en NPC's dragen alles, en alleen de pasvorm hangt van de lichaamsvorm af (Postuur in je kast: gemiddeld, smal, breed, lang, kort). Er zijn 17 nieuwe, mooiere kapsels met lokken, volume en een lichte highlight, voor iedereen.
- Kast en outfits: toets 6 blijft niet meer hangen als twee outfits er hetzelfde uitzien en slaat een outfit over die je niet kunt dragen. Een outfit met een ander kapsel of postuur is nu aan te trekken. Een outfit overschrijven kun je met één keuze terugzetten, een look die je al bewaard hebt bewaar je niet nog eens, een lege plek krijgt de naam van je set, en de melding noemt welk stuk je mist.
- Winkel: bij een stuk staat wat eruit gaat als je het aantrekt, bij uitverkoop de gewone prijs, en bij een set wat hij scheelt tegenover losse stukken.
- Kapper: een kaal hoofd kun je niet meer laten verven (geen geld voor niets).

### Interieurs

- Veel meer panden zijn te betreden (#1150, #1162, #1165): van ruim vier op de tien naar ruim acht op de tien panden in de provincie (meting 22-11 op de echte kaart, de audit rekent het uit). Rijtjeshuizen met de voordeur dicht bij de hoek hadden nooit een hal gekregen; nu wel. Lage huizen van twee verdiepingen (plafond 2,1 m) kun je ook in.
- Nieuwe plekken om in te lopen: de schuur (planken, een fiets, een emmer), de garagebox, de stal (hooibalen, een trog, soms een boer die voert) en de kas (tafels vol planten), ook voor panden zonder type op de kaart. Een appartementencomplex heeft een portiek met brievenbussen, fietsen en een deur naar de woning op de begane grond. Een pand zonder deur in de gevel krijgt een gemaakte deur.
- Wat dicht blijft heeft een reden: bouwplaatsen, caravans, woonboten, torens, molens, silo's, tanks, gemalen en transformatorhuisjes hebben geen kamer. Het soort van een pand volgt alleen uit het pand zelf (maat, vorm, hoogte), dus bij Samen spelen ziet iedereen hetzelfde pand met dezelfde indeling.
- Interieurs: de mensen in een winkel, café of kantoor verschijnen een voor een in plaats van allemaal tegelijk, zodat het spel niet hapert als je een pand nadert; zittende klanten blijven zitten in plaats van na twee seconden op te staan.
- Panden zijn echt te betreden: loop te voet door de voordeur naar binnen, zonder menu, laadscherm of teleport. De deur zwaait open, de gevel gaat bij de deur open en je staat in het pand zelf. Winkels (twaalf soorten), cafés, kroegen, restaurants, kantoren, woningen, kerken, stationshallen, bibliotheken, garages, magazijnen, politiebureaus, apotheken, scholen en hotels hebben elk een eigen inrichting, met winkelier, klanten en gasten
- Bij de kassa of de bar druk je op E: een winkel van het spel opent zijn eigen menu, een andere winkel of een café verkoopt een klein product; in de kledingwinkel pas je in het pashokje, in een kerk steek je een kaarsje aan
- Winkels, cafés, kantoren en andere bedrijven zijn altijd open; de woningen van anderen zitten meestal op slot (niet te betreden), een op de vijf staat open
- Het interieur komt overeen met het raam: dezelfde wandkleur, vloer en meubelsoort, en bij winkels de kleuren van het winkeltype
- Woningen, kantoren, hotels en grotere winkels hebben soms een tweede verdieping met een trap die je gewoon oploopt; klanten en gasten lopen rond en de mensen dragen kleding bij hun beroep
- Binnen klinkt de straat gedempt en elk soort pand heeft zijn eigen kamertoon (druk in een café, stil in een kerk), met deurgeluid, winkelbel, kassa en bar
- Op de volledige kaart staat een laag Betreedbaar met een deurbadge bij winkels, cafés en andere panden waar je naar binnen kunt
- De mensen in winkels, cafés, kantoren, kerken, bibliotheken en andere panden doen dingen: de winkelier rekent af en vult schappen aan, klanten kijken, pakken en staan in de rij, de bediening brengt bestellingen, kantoormensen typen en halen koffie, bezoekers van een kerk zitten, knielen en steken een kaarsje aan
- De panden zijn voller ingericht (schilderijen, klokken, prikborden, posters, planten, hangende lampen, een deurmat) en vanaf ongeveer 24 meter kijk je door de ramen in de echte winkel of het café
- In een winkel of café met een binnenkant koop je aan de balie; de marker op straat verdwijnt daar
- De kappersstoel en het pashokje openen het menu van de winkel
- Binnen in een pand zien alleen agenten vlakbij je nog: een open winkel is een schuilplek voor de politie
- Nieuwe panden om in te lopen: een sportschool (loopbanden, gewichten, een spiegelwand, een trainer en sporters, aan de balie een dagkaart) en een studentenkamer of studentenflat (bed, bureau, keukentje, een student die studeert, kookt of 's nachts gamet); de kapper heeft nu een kapper met een klant in de stoel en een wachtende op de bank, de bakker een bakker bij de oven, en de supermarkt meer klanten
- Het is drukker op het ene uur dan op het andere: de bakker 's ochtends, de kroeg 's nachts, het kantoor overdag, de sportschool na het werk, een woning in de avond; personeel is er altijd. Wat mensen doen hangt ook van het uur af (een bewoner kookt overdag en kijkt 's nachts tv)
- Door de ramen naar binnen kijken kost niets extra: wie je niet door het glas of de deur kunt zien blijft achter de muur en wordt niet getekend
- Geluid in een pand: kassa, scanner, koffie en kappersschaar klinken bij het kopen en knippen (via de geluidskaart, zodra die in dit spel zit)
- Interieurs: meer panden zijn te betreden. Een huis met een bekend type mag klein zijn (een hal vanaf 2,6 bij 3,2 meter), boerderijen, villa's en chalets zijn woningen, een hangaar of manege een magazijn, een rekencentrum een kantoor, en moskeeën, synagogen, kloosters en tempels een gebedshuis zonder banken en altaar maar met een tapijt, lage banken langs de muur en boeken. Schuurtjes, tanks, bunkers, molens en andere bijgebouwen blijven bewust dicht. De audit telt nu ca. 157.800 van 370.144 panden betreedbaar (42,6%, eerder 40,0%).
- Nieuwe mensen met iets te doen: een agent op het politiebureau (typt een dossier, kijkt rond, overlegt), een apotheker achter de balie van de apotheek (maakt een recept klaar, vult het schap aan) en een hotelgast op de bank in de hal.
- Kopen aan de balie: de apotheek verkoopt pleisters, het hotel een ontbijt op de kamer, de werkplaats een fles ruitenvloeistof en het magazijn een rol tape. Het hotel, de politie, de apotheek, de sportschool, het gemeentehuis, de werkplaats en het magazijn hebben eigen regels van de medewerker, en elke winkel, elk café en elke andere variant heeft zijn eigen drukte per uur.
- De bibliotheek met een heel grote hal is lichter gemaakt (hooguit negen losse kasten), zodat een interieur ook daar onder het budget van driehoeken blijft.
- Samen spelen: de panden, de nieuwe mensen en wat je aan de balie koopt blijven lokaal per speler (eigen geld, eigen gezondheid); welke panden betreedbaar zijn volgt uit het pandtype en de maat en is dus voor iedereen gelijk.
- Samen spelen: het interieur blijft lokaal per speler; wie er op dat uur zijn (en wat ze doen) volgt uit het pandzaad en de spelklok, dus iedereen met dezelfde klok ziet dezelfde mensen. Een andere speler zie je binnen of door het raam, zoals alles in de wereld. Niets nieuws over het net

### Pauzemenu

- Pauzemenu (#1010, #980): alle tabbladen zijn nagelopen op overgangen (hooguit 250 ms; de kaartnaam, de voortgangsbalk en de personagefoto waren trager), tekst onder 13 px, lege staten, toetsen en controller. Veroverd kreeg een eigen voetregel (Esc zei ten onrechte "doorgaan" in plaats van terug) en de teksten onder Land en bedrijf zijn korter. De Garage-lijst past nu ook bij een grote interface (ui-schaal 1,5): het paneel naast de lijst werd 60 px breed.
- Samen spelen: lokaal menu: iedereen heeft een eigen pauzemenu, er is geen snapshot of netwerkbericht en geen beloning of voortgang die per speler verschilt.

### Moeilijkheid

- **Moeilijkheid per spel (#1169):** elk opgeslagen spel heeft een eigen niveau: Ontspannen, Standaard of Uitdagend, met opties eronder die je los kunt zetten: politie kwijtraken en politiemacht, verkeersdrukte, schade aan jezelf en aan je voertuig, rij-assist, het tempo van tegenstanders in races, quicktime-events, tijd en medailles, het voetbal, de beloning van missies, hints en een Verhaalmodus zonder tijdsdruk. Standaard speelt precies zoals het spel tot nu toe speelde; je bestaande opgeslagen spellen blijven dus zoals ze waren.
- Bij een nieuw spel en bij de allereerste start vraagt het spel eerst "Hoe pittig moet het zijn?", met Standaard voorgekozen en "Aanpassen" voor de opties; de toets staat in de knop en alles werkt met toetsenbord en controller. Je kunt het later aanpassen onder Instellingen, Moeilijkheid (het pauzemenu); sommige wijzigingen gaan pas bij de volgende missie, race of wedstrijd in.
- Samen spelen en moeilijkheid: de wereld (politie en verkeer) volgt het niveau van wie het spel opende; schade, rij-assist, quicktime-events, hints, tijd, medailles en de beloning van missies zijn van jezelf. Het niveau van de wereld staat in de wachtkamer, de sessielijst niet (die toont alleen naam, spelers en versie) en het sessiepaneel, ook nadat je meedoet; Opgeslagen spellen toont het niveau van elk spel als klein label. Nieuwe prestatie "Geen genade": speel alle acht missies uit op Uitdagend.
- Bij de allereerste start krijg je alleen de keuzekaart: Alleen spelen is direct spelen, zonder naam of akkoord. Doe je voor het eerst iets met Samen spelen, dan vult het spel eenmalig één kaart "Je naam voor Samen spelen" met je naam en het akkoord (STUN, brokers, IP-adres); dat wordt onthouden. Terug of Escape op die kaart brengt je terug naar de keuze. Wie al een naam en akkoord had, merkt niets.

### Geluid en radio

- Radio in het voertuig (#988): als je instapt, hoor je de zender die bij het voertuig past en zie je 'zendernaam · DJ-naam' met eronder de lopende titel en artiest. Trekker en landbouwmachine: Wierde Radio; sportwagen, suv en taxi: de nieuwe zender Nachtjazz Radio (Meneer Fluweel, de zachtste ballads; echte jazz of klassiek komt zodra er nummers voor zijn); fatbike, step, brommer, motor en opgevoerde auto: de nieuwe zender Tokkie Beats (DJ Bonkie, hiphop en dance); bus, trein, helikopter en vliegtuig: G-Music; boot: Nachtstreek tot Radio Noordkust genoeg nummers heeft; een gewone auto, politie en ambulance laten je radio staan. Kies je in een voertuig zelf een zender (Shift+N of het menu), dan onthoudt het spel dat voor die soort voertuig. Stap je uit, dan komt de radio terug zoals je hem buiten had. Een verborgen zender of een zender die nog Binnenkort is, krijg je nooit. De zender staat ook als klein icoon met naam bij de snelheidsmeter en licht kort op bij een wissel; de radiokaart heeft nu het aflopende balkje. Samen spelen: de radio blijft lokaal per speler; in een gedeeld voertuig geldt de zender van de bestuurder voor het voertuig en volgt een passagier hem (de pure regel kent nu ook de voertuigstart); het bericht dat die zender naar de passagiers brengt is nog niet gebouwd. Controller: in een voertuig is er geen vrije knop, dus daar kies je de zender in het menu (D-pad links en rechts).
- Geluid: 37 van de nieuwe opnames klinken nu bij echte acties (76 van de 100 gekoppeld, was 39). Kleding aan of uit ritselt (een jas ritst), de kapper knipt, trimt of föhnt, het pashokje heeft een gordijn, aan de balie hoor je de scanner, het tasje, de kassalade, de koffie, het schenken en de glazen, in een woning klikt 's avonds het licht en een dichte voordeur rammelt, op de trap klinken de treden. De werkplaats heeft een slagmoersleutel, ratel, spuitbus en koffie, de handrem ratelt bij stilstand, de gordel klikt na het instappen, een akte wordt gestempeld, een werktuig klikt vast aan de trekker, een buspassagier drukt op de stopknop, het publiek zingt bij de aftrap, een snackwagen frituurt en pakt in, en bij regen vallen druppels. Menu en telefoon: kaartspeld, zoom, sms-tik, trillen, keuze bevestigd, wapen oppakken of in de hand nemen en de verhaalreis hebben een eigen klank (de oude synth blijft de terugval). Samen spelen: wat bij een speler zelf hoort (kleding, akte, reis, menu) klinkt alleen op dat scherm; balie, trap, licht en handrem zijn wereldgeluiden voor spelers in de buurt.
- Radio: vier nieuwe nummers met zang over Grunn en de provincie in G-Music (nu 38 nummers): Zunne op de Ring (Zomerzoet Soezen), Kapsalon Kees en de Vismarkt (MC Zoutkorrel), Klompendans bij de Sloot (Jelle en de Natte Voeten) en Rood Licht Is Een Mening (De Ringweg Drillers), met grappen en hints naar plekken en missies. De radio blijft één zender. Samen spelen: de radio speelt per speler lokaal, er is niets te synchroniseren.
- Geluiden vervangen na het oordeel van de eigenaar: nieuw blijven munten, kassalade (houten lade), een tasje (variant 2), gordijn, schaar en schaap; terug zijn het oude bevestigen (variant 2), bladzijde omslaan, tasje (variant 1) en kip (variant 1 en 2); nieuw gekozen: bevestigen (variant 1, een korte ping), biljetten (klinkt als muntjes, maar het duidelijkst) en kassalade (variant 2, een gewone lade). Samen spelen: niets verandert (zelfde sleutels, lokaal of wereld zoals voorheen).
- Meer geluid: 221 nieuwe opnames voor menu en meldingen, winkels en bar, interieurs, kleding en kapper, tuning, boerderij, voetbal, natuur, dieren, reacties van voorbijgangers, openbaar vervoer en de telefoon. Je hoort nu munten bij het betalen en biljetten bij het verkopen, binnendeuren, de tik van je richtingaanwijzer, een korte toeter, een kip, een uil en kikkers 's nachts, een windvlaag door de bomen, soms een echte kerkklok, de bal, de paal en het net bij voetbal met publiek en scheidsrechtersfluit, en het rinkelen van de telefoon. Elk geluid heeft een paar varianten (nooit dezelfde twee keer achter elkaar), volgt de schuiven Effecten en Omgeving en de dempknop, en bij Samen spelen hoor je alleen je eigen handelingen en wat een medespeler dichtbij doet. De namen van de makers staan in de credits.

### Kaart, HUD en route

- Wegen rond de speler (#1007): een wegtaak bij de geometriewerker die nooit antwoordt hield zijn plek in de rij vast, waardoor weg en fietspad rond de auto bleven ontbreken. Na 8 seconden geldt de taak als verloren en bouwt het spel de weg zelf. Samen spelen: lokaal per speler, de wereld wordt per speler gestreamd; geen netwerkbericht.
- Technische info (Ctrl+Shift+G, #1036): een regel Routestrook toont hoe vaak de waakhond de gele routelijn moest herstellen en waarom. Samen spelen: lokaal per speler.
- Kaart: op zoom 6 overspoelen de restaurants in het centrum de kaart niet meer: horeca staat nu in groepen met een aantal (klik om in te zoomen), met een maximum per beeld dat vloeiend meegroeit met de zoom; winkels, diensten en doelen gaan voor, en er staan nooit meer dan 80 iconen tegelijk.
- Kaart: bij Zet routepunt en Reis erheen staat nu in de ondertitel wat het verschil is: zelf gaan, of met trein, bus, taxi of boot.
- HUD: de snelheidsmeter blijft in beeld zolang je een voertuig bestuurt (hij verdween in de rustige stand van Slim-HUD als je een tijd geen toets raakte, bijvoorbeeld stilstaand of bij het cruisen) en is groter (52 px). Te voet staat er geen meter (#1175).
- HUD: de doelbalk zegt wat je moet doen: "Ga naar: Haven Delfzijl", "Rij naar: ...", "Vaar naar: ..." of "Vlieg naar: ..." (naar je manier van reizen) voor een plek waar je nog heen moet, en "Bezig: ..." voor een opdracht die al loopt (#1175).
- Prestatiemelding: opnieuw ontworpen in het designsysteem (zeefdruk): een papieren kaart met inktrand en harde schaduw, het icoon in een vak in de kleur van de zeldzaamheid (goud geel, geheim roze, anders bord of inkt), de titel, de regel, de voortgangsbalk en onderaan het aflopende balkje. Geen glans, stralen of vonken meer; de inslag blijft (#1175).
- Minimap: het doelicoon en de afstand nemen ca. een kwart minder ruimte in: het icoon is kleiner (straal 10) en zit half op de rand, de afstand staat in een krappe tag ernaast (hooguit 40 x 16 px, tekst 13 px) en wijkt voor de N, het windschijfje en andere punten; wachtende doelen en medespelers zijn kleiner (straal 7).
- Overslaan-hint in de openingsfilm: de toets staat op het midden van de tekstregel en is even groot als overal (gemeten bij 1280x720 en 1920x1080 en bij schaal 1 tot 1,5); een oudere bouw zonder de toetsmaten zette hem te laag en te klein.
- Route: de routelijn in de wereld loopt niet meer door gebouwen. Wegstukken door een gevel zijn voortaan alleen de laatste keus, en de rechter rijbaan van de auto schuift de lijn niet meer een gevel in.
- Route: de route geeft de snelste weg voor je voertuig, ook over wegen die je daar officieel niet mee mag (tegen de richting in, een voetpad, fietspad of buslaan, te voet de snelweg), met een lichte toeslag zodat een weg voor jouw voertuig bij gelijke afstand wint.
- Kaart: Reis erheen gaat nu alleen over hoe je reist: met de trein, de bus, de taxi of per boot, elk met prijs, duur en aanbevolen, en als iets niet kan staat de reden in de rij (te dichtbij, geen verbinding, te weinig geld). De optie 'Zelf gaan' en de zin 'Dat kan ook in Samen spelen' zijn weg: Zet routepunt is de manier om zelf te gaan.
- Kaart: de toets staat voortaan IN de knop (Enter in Reis nu en Begrepen, Esc in Terug en Sluiten, een cijfer in elke vervoersrij en op de drie acties van de plekkaart), niet meer ernaast. Op een controller wordt dat de A- of B-knop van jouw controller en een cijfer verdwijnt.
- Kaart: alle kaartpopups werken hetzelfde met toetsenbord en controller: Enter of A bevestigt, Esc of B gaat één laag terug (venster, plekkaart, kaart), pijlen en D-pad lopen door de knoppen, de eerste focus staat op de hoofdactie en de focus blijft binnen een open venster.
- Kaart: de uitleg 'Zo werkt de kaart' houdt de vier genummerde rijen, zonder 'Meer uitleg' en zonder de regel over Instellingen; een nieuwe Hulp-knop (?) bij de zoomknoppen opent hem opnieuw. Q en E staan er niet meer in: ze wisselen alleen de pagina van het menu.
- Minimap en grote kaart: je driehoekje en de kaart draaien nu mee met wat je bestuurt. Bij een duif, helikopter, vliegtuig en trein draait de kaart op de eigen richting in plaats van op de camera (een filmstand of scènecamera liet de kaart tollen), en bij een scène of de fotomodus blijft de kaart rustig. In- en uitstappen draait de driehoek zacht in plaats van te springen (#1141).
- Eén wanted-systeem: de sterren staan alleen op de minimap (linksboven op de kaart), en alleen als je gezocht wordt (geen rij lege sterren meer; de grote sterren rechtsboven zijn weg, rechtsboven blijft het statuskaartje), met het statusje "Ze zoeken je" of "Weg uit beeld" in dezelfde kaart. De minimap heeft geen schild-chip met cijfer, geen n/5 en geen ring meer: de politie staat als iconen op de kaart en de rand is rood tijdens een achtervolging. De kaart "Weg uit beeld / Vrij" is een kort statuskaartje zonder sterren. (#1142)
- **Vertrekbord als tijdlijn:** de eerstvolgende treinen staan op het perronbord niet meer als vier losse blokjes maar als één kaart met een tijdlijn: bovenaan "NU" met de tijd, daaronder per trein een punt op de as met vertrektijd, bestemming, spoor, Live of Rooster, vertraging (+3 met de nieuwe tijd) en "over 4 min" met een balk. De eerstvolgende trein is groot en groen, een trein die vervalt staat doorgestreept met het woord Vervalt. Nieuwe treinen schuiven in en de minuten tikken; onder "Beweging beperken" blijft het stil.
- Meldingen blijven ongeveer even lang in beeld en laten zien wanneer ze weggaan: onderaan loopt een balkje leeg (bordgroen, rood bij gevaar en politie). Kaarten, prestaties, telefoonberichten, naamkaarten en meldingen in het menu hebben nu allemaal een van vier duren (4, 6, 9 of 10 seconden, naar de lengte van de tekst), zodat je de tijd hebt om te lezen. De tijd stopt bij pauze, menu, filmpjes en als je met de muis boven de prestatiekaart staat. Bij Beweging beperken loopt het balkje in tien stappen in plaats van vloeiend. Meldingen zijn lokaal per speler.

### Menu's en schermen

- Oude spelstanden: een spel van een eerdere versie (zonder het nieuwe verhaal) toont eenmaal de kaart 'Nieuw verhaal': "Dit spel komt van een eerdere versie. Voor het nieuwe verhaal werkt een nieuw spel het best." Doorgaan laadt het spel zoals het was (alles blijft open, niets gaat verloren); Nieuw spel begint een nieuwe plek en wist niets. De kaart werkt met toetsenbord en controller en komt per spel maar één keer. In Opgeslagen spellen staat bij zo'n spel een kleine tag 'Oude versie'. Alles gebeurt lokaal; bij Samen spelen verandert er niets.
- Tekstdieet: de keuzekaart 'Hoe wil je spelen?' houdt zijn uiterlijk maar heeft geen inleiding meer en een korte ondertitel per knop. De naamkaart 'Je naam voor Samen spelen' heeft nog een titel, het naamveld, een vinkje met één zin en Doorgaan; de uitleg over je IP-adres staat achter 'Meer info' (een uitklapper). Het akkoord vóór het netwerk blijft verplicht. De toestemmingskaart en de moeilijkheidskaart zijn op dezelfde manier ingekort.
- Laadscherm: nog maar één statusregel onder de balk (geen tipregel en geen verhaalterugblik meer, geen 'Stap n van m').
- Opgeslagen spellen: ruimere rijen in twee brede kolommen met naam, speeltijd, plek en datum, een kleine niveau-tag en een Laden-knop die altijd zichtbaar is; geen verhaaldeel, balkje of tip meer per rij.
- Spullen: Vuisten staan niet meer in de lijst: je hebt ze niet, het zijn gewoon je handen. Onbewapend blijft de standaard; een wapen dat je in de hand hebt kun je in Spullen weer wegleggen.
- Spullen: geen vraagtekens meer in beeld. Elk tabblad, elke soort (wapen, slagwapen, werpspul, kleding, vis, eten, thuis, verzameling, upgrade) heeft een passend pictogram, ook als het 3D-plaatje er nog niet is; tijdens het laden staat een rustig, neutraal vlak.
- Wapens: alle dertien wapens zijn opnieuw gemodelleerd, met een eigen silhouet en veel meer detail (pistoolschuif en korrel, houten kolven, richtkijker, ribbels, tapewikkels, borstels, manometer, vinnen aan de raket). Je ziet ze in de hand, in de eerste persoon, als gevallen wapen en in het 3D-voorbeeld van Spullen en de winkel. Geen merken of tekst op wapens. Samen spelen: alleen weergave, niets verandert in het netwerk of in de voortgang.
- Pauzemenu: de omschrijving rechts van de kop is overal weg en de kop is compact (titel, datum en plek op één regel, de tabs er direct onder), zodat de inhoud meer ruimte krijgt; de lijst van Activiteiten en Verhaal groeit mee met het blad. Samen spelen: geen nieuwe regel, het blijft lokaal in je eigen menu.
- Loopbanen: de vakken staan als kaarten in een raster over de beschikbare ruimte, met niveau, voortgangsbalk, wie er goed in is (Tammo of Tessa) en of je het vak al probeerde; het gekozen vak heeft een ruim detail met de hoofdknop (Doorgaan of Nu starten) direct bij de kop in plaats van rechtsonder, en de ladder en de volgende stap in twee kolommen.
- Spullen: twaalf dingen die eerst een kaal blokje waren hebben nu een eigen 3D-model met meerdere kleuren: spaarkaart, kauwgom, pakket, televisie, EHBO-doos, koek, drop, accu, remschijf, bureau, frituurpan en bed. De hockeystick heeft een gebogen blad en de klomp een zool en een opkrullende punt. Boven het Spullen-raster staan de toetsen Q en E (op de controller zijn bumperknoppen) als hint voor het wisselen van soort. Samen spelen: wat je in je hand hebt zien de anderen als precies hetzelfde model; je spullen zijn van jezelf.
- Ontwerp: nieuwe DS3-regels 'Toets in de knop' en 'Navigatie met controller en toetsenbord' (menu-patroon), met bewaking in de DS3-dekkingstest.
- Nieuw: Instellingen, Samen spelen. Daar pas je je naam aan (met dezelfde controle op verboden woorden en echte namen) en trek je je akkoord in; bij Samen spelen vraagt het spel dan alleen het akkoord opnieuw, je naam blijft.
- Spullen toont je spullen als een galerij van 3D-plaatjes, net als de Garage: elk ding heeft zijn eigen model in beeld (met het aantal, de toestand en op het tabblad Alles de soort), geen pictogrammen meer. Het raster krijgt de meeste ruimte; het detail rechts is een compact paneel van hooguit ongeveer een derde van de breedte, met een kleiner draaibaar model, de omschrijving, de knoppen (Opeten, In de hand nemen, Weggooien) direct eronder en daarna de cijfers. De plaatjes verschijnen vanzelf, eerst bij wat je ziet. Met de pijltjes of de D-pad loop je over het raster (ook Home, End en PageUp/PageDown), Enter doet de actie, Q en E wisselen van tabblad en Esc gaat terug. Zonder 3D toont een tegel zijn pictogram. Met Beweging beperken staan de tegels stil. Spullen blijven per speler (#1147).
- Het naamscherm heet nu "Hoe heet je?" en vraagt alleen een naam, ook voor wie Alleen speelt; het akkoord met de online diensten (STUN en brokers, je IP-adres) komt pas als je Samen spelen kiest, en weigeren brengt je terug naar de keuze zonder iets te verliezen.
- De keuzekaart en het naamscherm staan onderaan, zodat het GDE-logo zichtbaar blijft, en de laadstatus eronder is verborgen. De knop met focus is de gele hoofdknop (standaard Alleen spelen).
- Het opstartscherm toont geen "Stap n van m" meer: één doorlopende balk met een statusregel die zegt wat het spel doet.
- De hint "Houd SPATIE ingedrukt om over te slaan" is groter en beter leesbaar; de regel onder het doel bij je eigen routepunt zegt "je verhaalmissie wacht: ..." en de kaart "Weg uit beeld" toont geen rij lege sterren meer; de uitleg bij Zelf gaan op de kaart is natuurlijker verwoord.
- De uitleg bij de cheats toont {ENTER} als toetsplaatje in plaats van een tekstkeycap, en de startkaarten van de activiteiten tonen de spatie als toetsplaatje.
- Sessiecodes en het nieuws op het startscherm gebruiken één vast lettertype voor codes.
- Schermschudden Uit, Minder en Beweging beperken gelden nu ook voor de camerazwaai in verhaalscènes en de mislukscène; eerder bleef die staan.
- De melding bij een outfit waar stukken van ontbreken klopt grammaticaal: "maar 1 stuk ontbreekt", "maar 2 stukken ontbreken".
- Op de startkeuze, de toestemmingskaart voor Samen spelen en de moeilijkheidskaart blijft Tab binnen de kaart: voorbij de laatste knop ga je terug naar de eerste, niet naar het scherm eronder.
- Over › Privacy zegt eerlijk dat live bussen en live treinen standaard aan staan, ook bij Alleen spelen, elk met een eigen uitzetter in Instellingen. Live treinen worden niet meer opgevraagd in Samen spelen en alleen als je binnen 400 meter van een station bent.
- Over › Geluiden: bij elk geluid onder CC BY staan nu de titel van de maker als link naar de bron en de licentie als link.
- Een ingestelde keuze zoals Schermschudden of tekstgrootte die met de hand in het instellingenbestand is verknoeid ("toString") valt terug op de standaard.

### Wereld, weer en verkeer

- Sneller starten: de webversie en de app laden geen losse hulpmodules meer vooraf (ca. 320 kB minder); garagekaartjes en portretten houden hoogstens 200 plaatjes in het geheugen.
- Weer: elke kalenderdag is net anders, maar het blijft altijd zomer. Er zijn hete dagen, bewolkte dagen, zomerbuien met soms onweer, ochtendmist boven de weilanden, een regenboog na een bui, bries aan de kust en warme avonden met vliegjes en gloed. Bij Samen spelen is het voor iedereen gelijk, ook voor wie later aansluit. Voetgangers dragen vaker een zonnebril als het heet is.
- Ramen: kozijnen en glas staan dichtbij altijd volledig, niet meer half doorzichtig. Binnen 40 m is elk raam opaak; bij snelheid of op een drukke machine zakt de kozijnafstand niet meer onder 60 m (die kon naar 36 m zakken); een groot gebouw krijgt zijn ramen op de afstand van zijn gevel in plaats van van zijn middelpunt; en gebouwen met hun gevel binnen 60 m worden eerst gebouwd, ook boven het frame-budget (hoogstens vier per frame).
- Nieuw: Instellingen, Beeld, Wereldkleur (Uit, Subtiel, Drukwerk). De wereld krijgt een subtiele kleurtaal van het drukwerk van het spel: warm papierachtig licht, inktblauwe schaduwen, een tikje gedempt, op Hoog en Ultra een lichte papierkorrel en een rasterhint in de diepste schaduw. Subtiel is de standaard; Laag past alleen de materiaalkleuren aan. Rustig drukwerk zet korrel en raster uit; wie een kleurenblindmodus kiest, krijgt geen demping. Per speler, bij Samen spelen niet gedeeld. Gevels, gras en straat volgen de nieuwe stand na een herstart. Gele en roze accenten van de wereld blijven achter de gele 'volg dit'-markers, en donkerrode stenen houden hun contrast met markers. Nog niet in het spel bekeken (alleen berekend en getest).
- Boten van het omgevingsverkeer: de kanaalscan kan op verzoek eerst af zijn voor er een plek gekozen wordt (alleen voor tests en audits; in het spel blijft het tijdbudget van 3 ms), zodat dezelfde seed altijd dezelfde plekken geeft. De test van de bootplekken is stabiel (20 van 20 keer groen).

### Samen spelen

- Samen spelen: wat je in het pashokje kiest (stukken, kapsel, postuur) zien medespelers meteen; kast, geld en codes van andere outfits blijven van jezelf. Valt een speler weg, dan verdwijnt de figuur met de code; wie later aansluit, krijgt de codes uit de spelerslijst.
- **Samen spelen:** een gast speelt de overgangsscènes niet zelf en loopt er niet in vast; iedere speler ziet zichzelf als de hoofdpersoon die de stap nodig heeft en de ander als partner. De nieuwe verhaalregels hebben nog geen stem en staan als ondertitel tot de volgende opnameronde.
- Samen spelen: de krantenwijk, de rondvaart, de rondvaarttour en het keuzepaneel van bijbanen rekenen nu met het lichaam van de speler die de baan speelt, niet met dat van wie het spel opende. Een gast die een bijbaan doet krijgt dus de juiste afstand, tijd en stem. De kaartkijkanker en de voetbalcarrière lezen ook de eigen speler.
- Samen spelen: bij 14 tot 16 spelers met lange namen en volle kleding past de spelerslijst niet meer in één bericht; de kleding komt nu in een eigen bericht, zodat iedereen kan aansluiten en iedereen elkaars kleding blijft zien. Wie steeds van kleding wisselt, ziet de rest die wissels hoogstens een keer per seconde.
- Samen spelen: bij twee kopers van hetzelfde perceel wint wie het eerst zijn claim doorgeeft; een zelfverzonnen tijd telt niet meer. Een gast kan niet meer duizenden percelen of standplaatsen claimen (hoogstens 500 percelen en 16 plekken per speler) en niet meer dan een paar berichten per seconde sturen.
- Samen spelen: na het verlaten van een sessie staan er geen palen van medespelers meer en is alles weer te koop. Wat je al bezat voor de sessie, melden je medespelers vanaf het begin als van jou; je raakt het in je eigen spel nooit kwijt.

### Webversie en intern

- Webversie: er komt een handmatige workflow om het spel op GitHub Pages te zetten (onder /play/, naast de marketingpagina), met alleen Opus-geluid (ca. 300 MB kleiner; Safari vóór 18.4 speelt dan zonder geluid), de wereld uit de release en een klein wegklikbaar label "Webversie (preview)". Livebussen en live treinen worden in de webversie niet opgevraagd (geen CORS), het spel rijdt dan het eigen rooster. Geen telemetrie.
- Intern: de dekkingsaudit voor Samen spelen (`scripts/coop_coverage_audit.mjs`, matrix in docs/COOP-DEKKING-21-11.md) en de rooktest `alles` van de testbank voor Samen spelen, met het draaiboek in docs/COOP-SWEEP-21-11.md.
- Intern: de naamtaalpoort (`scripts/naamtaal_check.mjs`, ADR 0027) ziet nu ook coop als achtervoegsel, de Nederlandse stammen van de nieuwe modules en `scripts/`; de bestaande overtreders staan vast in een allowlist, een nieuwe overtreding faalt.
- Regelaudit op de release-diff: telt netto per bestand (een herschreven regel is geen nieuwe overtreding), kent de goedgekeurde treinfeed, en keurt merken alleen in tekst; zie docs/DESIGN-AUDIT-UI-21-11.md.

### Overig (na het ordenen aan de hand van de laatste merges)

- Radio: je kiest nu je zender. G-Music blijft de hoofdzender; Nachtstreek (Rikus, rustige muziek), Wierde Radio (Boer Harm, streekmuziek) en een geheime zender komen erbij. Kiezen kan in Instellingen > Geluid (lijst, D-pad of pijlen, Enter of A) of in het spel met Shift+N. Elke zender draait uit een eigen pool nummers en herhaalt niet: nooit een van de laatste nummers, nooit binnen een kwartier opnieuw, en wisselen van zender geeft niet hetzelfde nummer. Een zender met te weinig nummers (Radio Noordkust) staat als "Binnenkort" in de lijst. De geheime zender (Ruisradio 108,7) komt vrij zodra je het geheimpje met de lichtjes boven Zernike vindt.
- Samen spelen: de radiozender is van jezelf, er gaat niets over het net. In een gedeeld voertuig kiest de bestuurder de zender; een passagier volgt hem of kiest voor zichzelf en kan stemmen, en de bestuurder beslist. Het bericht dat de zender van de bestuurder naar de passagiers brengt is nog niet gebouwd.
- Wereld: een kerk heeft geen gang meer door het gebouw heen. In Usquert liepen twee voetpaden van de west- naar de oostgevel van de Petrus en Pauluskerk en kon je het midden van de kerk in lopen, waar je de binnenkant van het gebouw als zwarte zuilen zag (#1057). De deuren blijven deuren; je loopt om de kerk heen. Samen spelen: de wereld is van wie het spel opende, iedereen botst op dezelfde muren; geen eigen voortgang.
- Geluid: een vliegtuig of motorboot liet na het eerste gebruik zijn lussen (zes bij het vliegtuig, twee bij de boot) de hele sessie doorlopen op volume nul; die stem wordt nu na 20 seconden stilte afgebroken en bij nieuw gebruik opnieuw gebouwd. Geluid blijft lokaal per speler (Samen spelen). Nog niet beluisterd.
- Laden: lukt het laden van een opgeslagen spel niet, dan zet het spel je vorige stand terug en blijft je opgeslagen spel heel. Lukt zelfs dat terugzetten niet, dan zegt het spel dat er niets meer wordt bewaard tot je opnieuw laadt, zodat een half geladen spel nooit over je vorige opgeslagen spel heen gaat. (Samen spelen: lokaal per speler; een gast laadt alleen zijn eigen opgeslagen spel.)
- Laden: na het laden van een opgeslagen spel, en zolang een missie, bijbaan, wedstrijd of minigame loopt, verschijnen faciliteiten en winkels in de buurt sneller in plaats van achteraan in de wachtrij te staan. (Samen spelen: lokaal per speler, niets gedeeld.)
- Kaart: de plek onder je cursor en "Waar je staat" noemen een stadswijk alleen nog als je echt in de stad staat, niet meer Paddepoel-Noord midden in Winsum of op de A7. Samen spelen: lokaal, elke speler ziet de eigen kaart (#1077).
- Missie Nul krassen: de uitleg zegt niet meer dat mensen je punten kosten (dat klopte niet; mensen blijven buiten de puntentelling), alleen dat krassen geld kosten (#989).
- Geluid: een vliegtuig of motorboot liet na het eerste gebruik zijn lussen (zes bij het vliegtuig, twee bij de boot) de hele sessie doorlopen op volume nul; die stem wordt nu na 20 seconden stilte afgebroken en bij nieuw gebruik opnieuw gebouwd. Geluid blijft lokaal per speler (Samen spelen). Nog niet beluisterd.
- Zeefdruk: de Opgeslagen spellen, het inbraakspel, de veldkaarten van de boerderij, de simulatiemeter en de bakrondebalk gebruiken de tokens en dezelfde papieren voortgangsbalk als de rest; geen harde kleuren of glas meer. Samen spelen: niets verandert, alles blijft lokaal per speler.
- Beeldregressie (#994): de testlaag vergelijkt elk omgebouwd scherm in 1280x800, 1920x1080 en 4K, vol en in Rustig drukwerk, met goedgekeurde referenties en meldt een afwijking boven de drempel; de releasegate laat de stage Beeld daarop falen. Samen spelen: de gastweergave is een eigen groep; niets over het netwerk, het draait alleen in de testomgeving.
- Jelle als eindbaas: aan het begin van elke akte komt zijn offerte in de berichten van je snackwagen, en bij zijn streken (storing, pechdag, valse recensie, prijzenoorlog, een verkoper wegkopen, gedoe met de vergunning) staat zijn handlanger erbij: Durk en Douwe, in akte 4 alleen Durk, in akte 5 doet hij het zelf. Samen spelen: lokaal per speler, volgens de eigen akte.
- Voetbal: de voetbalcarrière opent nu echt met de ontgrendelpoort van het verhaal (akte 4); wie al speelde of een oud spel heeft, houdt alles. Tessa en Tammo regelen de papieren naast hun klusjes: ze zijn net afgestudeerd en werkloos.
- Verhaal akte 2: drie nieuwe korte scènes. Bij de pastorie in Warffum biedt Geesje Tessa het land achter de kerk aan (de boerderij- en Landbouwwereld), en de ochtend na de sterren zegt Tammo op de kade van Zoutkamp dat hij het al lang wist, zonder het woord.
- Verhaal akte 3: Sjabbe komt in eigen persoon naar Lammerts havenkantoor in de Eemshaven en geeft Tammo en Tessa de sleutel van hun eerste pand: Jelle koopt, zij beheren.
- Verhaal akte 4: het doel in "Wat weten we?" is nu de bal terughalen van Jelle voordat hij hem in Bourtange aan zijn oma geeft.
- Samen spelen: de drie nieuwe verhaalstappen (K1 tot en met K3) zijn van de speler die ze speelt, met eigen voortgang (#429). Een gast speelt ze niet voor wie het spel opende, wie later aansluit mist hooguit een zin, en er gaat niets over het net dat er niet al was. Een bewaard spel slaat ze over als het al voorbij het invoegpunt is.
- Snackwagen: je naam bij de mensen. Klanten bedienen en de buurt helpen geven bekendheid en vriendelijkheid (en een bult in je eigen buurt); op de wagenpagina zegt een bijpersoon een andere zin, spiegelt Jelle het en wordt de rij langer. Het is alleen kleur, nooit een slot. Samen spelen: elke speler heeft zijn eigen reputatie op zijn eigen apparaat, ook een gast; er gaat niets over het net en niets in het opgeslagen spel.
- Verhaal: Berend (M01), de loketbediende (M03) en de accountmanager van Wiebelwerk (M18) krijgen een naamkaart bij hun eerste optreden, en de naamkaarten van Oma Trijntje (M08) en Durk en Douwe (M10) staan nu echt in beeld (ze werden eerder niet getoond). In de kruitkelder (M20) is Mems lange antwoord in twee zinnen gesplitst, met een reactie van Jelle ertussen, en bij de Melkweg (M11) staat een close-up op Tammo bij de laatste zin. Samen spelen: de naamkaarten horen bij de scène van wie het spel opende; een gast ziet ze mee, wie later aansluit mist alleen een kaart, voortgang blijft per speler.
- Afsluiten in het hoofdmenu vraagt nu eerst "Weet je het zeker?", met de melding dat je voortgang al is opgeslagen; Annuleren staat voorgeselecteerd, dus een verdwaalde Enter sluit niets (#915). Samen spelen: lokaal, het sluit alleen je eigen venster.
- Voortgangsbalken (loopbaan, prestaties, garage, doellijst en drift) lopen vloeiender: de vulling schuift in plaats van te groeien, en blijft stil bij Beweging beperken en Rustig drukwerk (#1093). Dit is een weergave, per speler lokaal.
- Boerderij: het overzicht toont je dieren (soort, aantal, gezond of ziek en wat ze per dag geven) in plaats van de zin dat er geen dieren zijn. In Land en bedrijf, Overzicht, staat een blok Vee: op een weiland van jou koop je een volle kudde (melkvee, schapen of kippen, het aantal past bij de grootte), verkopen levert 70 procent op en vraagt een tweede druk. Samen spelen: het vee is van je eigen bezit (per speler, #429); een gast beheert alleen zijn eigen weilanden en de dieren in de wereld ziet wie het spel opende.
- Kaart: in de legenda staat een filter "Alleen oogstklaar" (standaard uit): dan blijven op de kaart en de minikaart alleen je velden die nu te oogsten zijn, je machines en de afnemers van je oogst staan. Samen spelen: het filter is een lokale kaartkeuze per speler (laag `oogstklaarAlleen`), niets wordt verstuurd.
- Quicktime-events: mis je een balk voor de tweede keer, dan staat onder de balk dat je Quicktime-events in Instellingen op Overslaan kunt zetten; het verhaal gaat dan vanzelf door.
- Missies: ook bij de muziekkar in de Herenstraat staat nu een toeschouwer te wachten; elke lange wachtstap buiten een binnenset heeft zo iets te zien.
- Samen spelen: de vraag Meedoen? is nu een korte vraag met twee knoppen, Ja en Nee, met de toets J en N erin; je kunt dus ook met muis of aanraking antwoorden. Het antwoord geldt alleen voor jezelf (#1001). Test: meedoenvorm_test.
- Laadscherm (Samen spelen): een gast die nog op de eerste wereldstand wacht ziet onder de balk "Wachten op <naam>" met de naam van wie het spel opende; wie alleen speelt of het spel opende wacht op niemand en ziet de gewone stappen (#1002, #1001). Test: loadgate_test.
- Minigames (Samen spelen): de tussenstand van de kartbaan en de klimtoren is één gedeelde tabel; wie wegvalt blijft staan met het woord "weg" in de laatste cel en niet alleen met een doorgestreepte kleur, en pitch & putt zet "weg" achter de naam. Per speler lokaal, er gaat niets over het net (#1000). Test: standtabel_test.
- Golf en boerderij: de kopband van het bord heeft een eigen motief, maaistrepen bij golf en voren bij de boerderij, een lichte laag van de tekstinkt (8 en 10 procent) die de tekst op de band boven 4,5:1 houdt; Rustig drukwerk laat het motief vallen. Per speler lokaal (#1004). Test: ctxidentiteit_test.
- Merk: het woordmerk bestaat nu ook als los bestand in zeefdruk (kleur, één inkt en een rustige variant zonder misdruk), met een socialkaart en alle winkelmaten (header, capsules, bibliotheekhero en -logo) als vlakke SVG zonder lettertype of extern verzoek. Samen spelen: n.v.t. (alleen bestanden voor de winkel en de website).
- Benchmark: een lage score op een sterke computer leidt niet meer tot een lagere stand als een lagere stand niet sneller is, of als maar een paar scènes haperen. Je krijgt dan de uitleg dat de grafische stand niet de oorzaak is en het advies om opnieuw te starten en te meten (#1015).
- Minder pop-in na optrekken en bij snel rijden of vliegen: het spel kijkt sneller vooruit en houdt het vooruitkijken langer vast bij een korte rem of bocht (#1016). Samen spelen: lokaal per speler.
- Nieuwe opening (achter `?openingfilm`): de film begint stil, met alleen straatgeluid en Rikus op de radio; het thema valt pas in bij de eerste kraanbeweging langs de Martinitoren. Samen spelen: de muziek speelt lokaal op elk apparaat, voor een gast verandert er verder niets.
- Benchmark: een keuzescherm dat je commentaar-schakelaar onthoudt, ook als je even de klassieke route bekijkt (die heeft geen commentaar), en pijltjes of Tab die ook rondlopen als er nog geen knop gekozen is. Samen spelen: de benchmark is lokaal en raakt geen spelstaat.
- Samen spelen: een beroving treft nu iedereen en kost je eigen geld. Een gast wordt 's nachts in de gevaarlijke wijken ook beroofd: een deel van zijn eigen geld is weg en zijn portemonnee ligt op een plek op de kaart; haal hem binnen 75 seconden op en je krijgt het terug. Geen geweld, alleen een deel van het geld. Wie het spel opende houdt de dief die je kunt achterna rennen (#1160).
- Wereld levend: elke dag heeft zijn eigen leven in Groningen. Op dinsdag, vrijdag en zaterdag is er markt op de Vismarkt, op sommige dagen speelt een straatartiest op de Grote Markt en fotograferen toeristen de toren, in het Noorderplantsoen lopen wandelgroepen en hardlopers, in het weekend is er studentenfeest tot diep in de nacht, en soms staat er een kermis op de Nieuwe Markt. Eenden, schapen, duiven en zwaluwen horen er ook bij. Bij regen is het rustiger. De figuranten roepen af en toe iets grappigs (hoogstens twee bubbels tegelijk, alleen dichtbij). Samen spelen: iedereen ziet dezelfde evenementen op dezelfde plekken, zonder extra bericht (pure functie van dag en klok). (#1181, nog niet in beeld bekeken)
- Pakket: ongeveer 85 MB kleiner. De muziek staat op 128 in plaats van 192 kbps en de korte stemclips (barks, jingles) zijn ogg in plaats van WAV; de mix en de bestandsnamen blijven. Ook 979 ongebruikte stemclips (ca. 24 MB) zijn opgeruimd. Voor Samen spelen verandert er niets: alle spelers hebben dezelfde bestanden lokaal (#1070, #1071). Nog niet in het gehoor getest.
- Opstart: twee modules die het spel zelf start (skatestatus en de controllertest) stonden ten onrechte buiten de lijst die alles in een golf voorlaadt; nu doen ze mee (#1072).
- Bezit: een sponsorpand zonder winkelpui (een zuivelhoeve of kantoor) krijgt toch zijn bord boven de voordeur, een sponsor die je tekende voordat de kaart van panden geladen was krijgt zijn pand alsnog, de kleuren van een net gekocht pand verschijnen zonder te herladen en een thuiswedstrijddag telt ook na slapen of reizen. De melk, eieren en wol van je vee verkoop je nu tegen de streekprijs met verzadiging, niet meer tegen een vaste prijs. Een kapotte opslag of vorm (een waarde die geen getal is) levert geen geld of omzet meer op. Samen spelen: alles blijft per speler, alleen jouw eigen spel verandert.
- Voetbal op het dorpspark: supporters langs de lijn (meer in een hogere klasse, en ze springen bij een doelpunt), trainende figuren op de velden van je club binnen 150 meter, en op de kaart staan je thuispark, je trainingsveld en bij een uitwedstrijd het park van de tegenstander. Samen-regel: publiek en trainers zijn lokaal decor, niets gaat over het net. Niet in beeld bekeken.
- Voetbal Trainer en Manager: als Trainer kun je een wedstrijd coachen in plaats van spelen. Je kijkt toe, alleen computerspelers voetballen, en je past onderweg de speelstijl (toets 1) en de vorming (toets 2) aan, met 40 seconden rust tussen twee wissels. Een gecoachte wedstrijd telt voor de stand en de clubkas, maar niet als speeltijd of ervaring voor jezelf. Als Manager hebben gekochte spelers een contract van 1 tot 3 seizoenen (verlengen kost hun salaris uit de clubkas, daarna vertrekken ze zonder opbrengst) en geeft Tammo als zaakwaarnemer een voorstel voor je zwakste positie. Samen-regel: coachen en beheren zijn van de speler zelf; een gast kan het niet starten. Niet in beeld bekeken.
- Voetbal samen: de gast die meedoet (J bij Meedoen?) speelt met de vaardigheid uit zijn eigen carrière, maar wie het spel opende klemt die ook op zijn eigen klasse, dus een opgevoerde rating telt niet. Na afloop krijgt de eigen carrière van de gast het verschil in geld met de standaardbeloning en 60% ervaring, nooit competitiepunten. Samen-regel: de carrière is van de speler zelf, niets reist verder dan wie het spel opende; wie wegvalt verliest niets. Niet in beeld bekeken. (#1157)
- Voetbal samen: vrienden kunnen nu ook tegen elkaar spelen. Zet in het keuzescherm bij de poort Derby aan (toets 8): wie het spel opende speelt in het ene team, de eerste gast in het andere, hooguit vier mensen per team, de computer vult aan. Je krijgt je uitslag en je beloning vanuit je eigen team. Een gast neemt bij J (Meedoen) zijn eigen ratings mee, maar wie het spel opende klemt die op het niveau van de klasse; wie wegvalt wordt door de computer vervangen. Samen-regel: de wedstrijd is van wie het spel opende, de carrière en de beloning blijven per speler. Niet in beeld bekeken: de camera is voor het team aan de andere kant niet gedraaid.
- Voetbal: trainen is nu een korte minigame. In Voetbal > Training kies je een vaardigheid en start je de oefening met Enter (of de A-knop): dribbelslalom (tempo), schotprecisie (schot), pass-parcours (pass), conditiesprint (uithouding) of een tegen een dekken (verdedigen), met kegels, hoepels en een doeltje op het gras naast je. Je score (0,5 tot 1,5) bepaalt hoeveel je groeit; wie liever niet speelt kiest Snel trainen. Eén training per speldag, nooit verlies, Esc stopt zonder winst. Samen spelen: de oefeningen zijn lokaal en per speler (dribbelslalom, schotprecisie, pass-parcours, conditiesprint en dekken: geen ranglijst, niets over het net, groei alleen voor jezelf); een gast krijgt de snelle training. (#1109)
- Toegankelijkheid (21-11): Instellingen > Toegankelijkheid heeft vier nieuwe opties, allemaal per speler en bewaard op dit apparaat. **Schermschudden** (Aan, Minder, Uit) schakelt het schudden van het beeld bij klappen, botsingen, aardbevingen en scènes los van Beweging beperken. **Vormen bij kleur** geeft de wantedsterren een cijfer en een zwaardere rand en de kaart een gestreepte rand tijdens de zoektocht, ook zonder kleurenstand (elke kleurenblindmodus doet het vanzelf). **Tikken in plaats van ingedrukt houden** (Rennen, Richten of beide): één tik houdt het aan, een tweede tik zet uit; alleen te voet, het rennen komt los als je stilstaat. Onder Geluid & ondertitels bepaalt **Dichtheid van het vlak** (Vol, Zacht, Licht) hoe doorzichtig het vlak achter ondertitels is; bij Contrast Hoog blijft het vol.
- Flitsen beperken raakt nu ook de rode flits na een zware klap, de kloppende rand bij weinig gezondheid en de rode flits in de inbraakbalk.
- Loopbanen: het scherm is rustiger. Bovenaan staat één kop (je titel en hoeveel eerste klussen je deed) met een wissel tussen **Tour** en **Vakken** (toets **T**, ook met de controller). De Tour is een tijdlijn van de carrière van Tammo en Tessa: gedaan, nu en volgende, in de volgorde van het verhaal. Een stop die het verhaal nog niet opent staat als slot en verklapt niets. De kaarten bij Vakken tonen alleen icoon, naam, niveau en voortgang; de uitleg staat in het detail. Dit is jouw eigen voortgang: bij Samen spelen ziet een gast zijn eigen loopbaan en niets van een ander.
- Cutscenes: sprekers kijken in bestaande scènes naar degene tegen wie ze praten (een draai naar een voorwerp of figurant komt aan het eind van de regel, wie wegloopt draait daarna terug) en de camera blijft in de automatische dekking aan één kant van de gesprekslijn (nog niet in beeld gezien, #1146). Samen spelen: alleen scènedata; een gast speelt dezelfde shots lokaal na, geen aparte regel.
- Cutscenes: de camera en de regie van tientallen bestaande scènes zijn rustiger en logischer (nog niet in beeld gezien, #1146): geen flitsende shots van een derde seconde meer in de keuken, geen shot dat langer dan zeven seconden stilstaat (lange beurten krijgen een tweede hoek), de spreker draait mee naar wie hij antwoordt en staat bij de slotbeelden in beeld, reactie- en voice-overshots zijn als zodanig gemarkeerd, en de rit van Berend in M21 heeft een inzetshot op de bakkie. Berend, Durk, Douwe, Veldkamp, Klaas en Tinus krijgen een naamkaart in de regie. Samen spelen: alleen scènedata; een gast speelt dezelfde shots lokaal na, geen aparte regel.
- Radio: twaalf nieuwe nummers met zang over Grunn en de provincie in G-Music (nu 46 nummers): Zunne op de Ring (Zomerzoet Soezen), Kapsalon Kees en de Vismarkt (MC Zoutkorrel), Klompendans bij de Sloot (Jelle en de Natte Voeten) en Rood Licht Is Een Mening (De Ringweg Drillers) Elfde Verdieping (De Fietstunnels), Net te dichtbij (Tessa & Tammo), Kroket in de zon (DJ Frituurpan), Grunn is nooit klaar (Wierde Wind en de Bietenbende) en Laagwater om middernacht (Wad en Wolk) Zon op de gracht (Lil Polder), Brugwachter Wacht Niet (Orgel Oosterhaven) en Naar Boven, Nooit Naar Beneden (De Martinitoren Ensemble), met grappen en hints naar plekken en missies. De radio blijft één zender. Samen spelen: de radio speelt per speler lokaal, er is niets te synchroniseren.
- **Nieuwe opening (nog achter een schakelaar, `?openingfilm`):** een film van ca. 3 minuten: zwart met Rikus op de radio, zonsopgang boven de Martinitoren, fietsers en een meeuw, Tammo met zijn koffie en zijn duiven (naamkaart), de keuken met Tessa (naamkaart) en het gesprek over de bank, de wedstrijd, de tekening en samen blijven, een man in een blauw colbert die aan de overkant een stikker VERKOCHT plakt, verhuisdag met honderdvijftig euro en een lekke band, de titelkaart en de landing bij jou. Geen flitsen; overslaan houd je Spatie ingedrukt. Gaat er iets mis, dan speelt het spel de oude opening.
- Nieuwe panden om in te lopen: een museum (vitrines, schilderijen, een rode loper, een suppoost en bezoekers die rondkijken; aan de balie koop je een museumkaartje), een bioscoop (een foyer met kassa en popcorn, een zaal met een lichtgevend scherm en rode stoelen, aan de kassa een filmkaartje met popcorn), een school (kluisjes, een klaslokaal met bureaus en een bord, een leraar en leerlingen), een ziekenhuis (wachtkamer met koffieautomaat, een afdeling met bedden en een arts) en een kapel (een klein kerkje met een altaar, banken en kaarsen). Een sporthal is nu ook een sportschool
- De muziek (radio, G-Music) klinkt binnen gedempt door de muren, per soort pand anders: dof in een kerk, kapel, bibliotheek, museum en bioscoop, helderder in een woning en een sportschool; een garage en een magazijn hebben een zachte machinebrom, een school en een sportschool een gedempt gemurmel
- Woningen met de voordeur vlak bij de rand van het pand kregen soms geen binnenkant (de wand van de slaapkamer sloot de keuken af); dat is opgelost, ongeveer een op de vijfhonderd huizen
- Samen spelen: museum, bioscoop, school, ziekenhuis en kapel zijn lokaal per speler, uit het pandzaad, zoals de rest van de interieurs: niets over het net, kaartje en popcorn komen uit het eigen geld en de eigen gezondheid, en een gast die later aansluit bouwt de ruimte zelf. De muziekdemping en de kamertoon hoor je alleen op je eigen machine
- Intern: de dekkingsaudit van de interieurs (`node scripts/interieur_dekking_audit.mjs`, `--typen` zonder wereld): per bouwtype hoeveel panden betreedbaar zijn en waarom de rest niet, en het dekkingsplan in vier fasen; tests `scripts/interieur_dekking_test.mjs`, `scripts/interior_pandtypes_test.mjs` en `scripts/binnenklank_test.mjs`
- **Samen spelen: valt wie het spel opende hard weg, dan blijft de groep samen (#1059):** een poging om bij de opvolger aan te sluiten die blijft hangen wordt na 12 s losgelaten en opnieuw gedaan (met groeiende wachttijd), de eerste opvolger krijgt 15 s extra, een mislukte verbinding laat de kamer niet meer dood (vers aanbod) en een tweede antwoord op hetzelfde aanbod sloopt de lopende verbinding niet meer. Kon de opvolger zijn afgesproken kamer niet openen, dan zet hij een verwijzing (`verhuisd-naar`) onder de oude code. Wie toch zelf een sessie opende terwijl een rechtmatiger opvolger bestaat, zoekt die op en voegt zich met zijn eigen gasten bij hem (geld en voortgang blijven per speler). Samen spelen: iedereen doet mee in dezelfde sessie, de opvolger is de eerste van de lijst die wie het spel opende elke ~10 s stuurt (langst verbonden, dan laagste ping, dan laagste plek).
- **Een bijbaan of opdracht die bij een wissel stopt, meldt dat (#1059, #1060):** "De bijbaan is gestopt, want het spel wisselt van speler." of "De opdracht van de vorige speler kon niet verder." in plaats van een stille stop; je geld en voortgang blijven van jezelf.
- **De opening van wie het spel overnam speelt niet voor de groep (#1060):** de openingsfilm is van wie hem zelf start. Zitten er medespelers in zijn spel of is hij midden in een overname, dan wacht de opening; een lopende opening of vlucht-in stopt bij het overnemen.
- **Uitleg met iconen en animatie (#989):** een nieuw component .ds-uitleg toont uitleg als twee tot vier stappen met een groot toetsplaatje of icoon, een korte lus (toets zakt, balk vult, pijl schuift, muisklik, stick) en hooguit acht woorden. Het toetsplaatje volgt je herbinding en toont op een controller de knop. De lus staat stil bij Beweging beperken en Rustig drukwerk. Je ziet het bij de eerste-keer-uitleg van de light sims (hengelen, krantenwijk, bezorger, rondvaart, kartbaan, padel, discgolf, zwembad, skatepark, klimtoren, reuzenrad, botsauto's en meer), bij de kaarten van voertuigen en minigames, in Hulp (Zo werkt het: lopen, pakken, rijden, vechten, kaart, telefoon, boerderij), bij de boerderij en bij Zo werkt de kaart. De volledige tekst blijft onder Meer uitleg staan. Instellingen › Hints & uitleg › Uitleg met iconen en animatie zet het uit (dan zie je weer de oude tekst); Uitleg opnieuw tonen wist ook de Niet meer tonen-vlaggen (gde-uitleg-niet-meer, alleen dit apparaat). Samen spelen: per speler, lokaal; wie het spel opende en een gast zien elk hun eigen uitleg en niets gaat over het netwerk.
- **Testbank: een echte vierspelerssessie (#1011):** nieuwe suite `vier` (wie het spel opende + 3 Electron-gasten): spelerslijst met Tab, het Spelers-tabblad, rondlopen, een bijbaan door een gast, een gast die wegvalt en terugkomt. De derde Electron-gast kreeg in de oude suites geen programma en viel meteen weg; dat is gerepareerd. Daarnaast meet `multiplayerlaunchtiming.js` na Spel starten welke lange taken en frames de spelopener ophouden (met de scripts erin), zodat het stilstaan van 10 tot 57 seconden een oorzaak krijgt in plaats van een gok.
- **De muis heeft dezelfde iconen als de toetsen:** linker- en rechterknop, middelste knop, wiel, bewegen en slepen (`{LMB}`, `{RMB}`, `{MMB}`, `{WHEEL}`, `{MOUSE}`, `{DRAG}`).
- **Plaatsing wacht op voltooide tegels en vensters delen één budget (#1052, code-review):** `tilesIn` meldt een tegel pas binnen als zijn rijen in de kaart zitten (padel, dorpsuitjes, spotcheck en teleports konden op een half gevulde kaart plaatsen); de M13-verschuiving beslist alleen als alle tegels rond het plan klaar zijn en over de hele zoekstraal, zodat een gast die later laadt hetzelfde kiest als de host; alle plaatsingsvensters delen één pomp (vijf vensters kostten 15 ms per frame); poorten die op een lege tegelwachtrij wachtten (straatmeubilair, verkeerslichten, voetgangersroutes, plekken) kijken nu ook naar de achtergrondwachtrij en bouwen hoogstens eens per twee seconden; de gebouwlijst voor de routing en de wachttijd voor zware wegen zijn begrensd (wegen blijven bij de speler niet weg).
- **De toets in de uitleg van een light sim ontbrak (beeldronde 21-11):** bij de penaltyserie stond "Houd , laat los bij het streepje" zonder toetsplaatje: een uitlegstap met een pictogram en een toets in de tekst haalde de toets uit de tekst maar toonde hem nergens. De toets is nu het grote beeld van de stap (zoals het onderdeel bedoeld is); alle light sims met één of twee toetsen in een uitlegregel profiteren mee.
- **Wereldaudit 21-11: props en gebouwen over de hele provincie (#1044):** één audit (`scripts/world/world_audit.mjs`) telt wat er op een rijbaan, op het spoor, in water of in een gebouw staat, in de tegels en in de kits; hij draait mee in `--fase=zwaar` met drempels die alleen kunnen dalen. Rapport met voor- en nacijfers: docs/WERELD-AUDIT-21-11.md.
- **Wereldkleuren:** standaard staat de menging op 0,3; verder dan 0,5 is niet bekeken. `?dswereld=0` zet het oude palet terug.

### Reviewfixes en stabiliteit (22-11, #1082, #1065, #915)

- Treinbord: de live vertragingen blijven staan als je je even meer dan 400 m van een station verwijdert, in plaats van meteen te verdwijnen.
- Samen spelen: het leven in de stad (markt, kermis, studentenfeest, dieren) volgt bij een gast dezelfde dag en klok als bij wie het spel opende, dus iedereen ziet dezelfde evenementen. Het blijft decor: geen voortgang en geen bericht.
- Samen spelen, beroving: de tekst bij een verlopen portemonnee zegt niet meer dat iemand anders hem pakte; het geld is per speler.
- Benchmark-keuzevenster: Shift met pijl rechts of omlaag gaat niet meer achteruit; alleen Shift+Tab doet dat.
- De wijknaam-stempel, de naamkaart en de plaatsnaam wachten als het pauzemenu, de kaart of de tuningwerkplaats open is, in plaats van er overheen te hangen.
- Pauzemenu: het onderdeel heet in de rail Land en bedrijf, net als de kop van het scherm.
- Voetbaluitzending: geen lege balk meer midden in beeld zolang er geen commentaar is.
- Meldingen die je met Enter wegdrukt tonen de toets als toetsteken.
- Afsluiten op het startscherm: de toets staat in de knop (Esc voor Annuleren, J voor Ja) en de vraag meldt dat je voortgang bewaard is.
- Penaltyserie: de verzonnen club heet Grunn-achtig, zonder voorvoegsel.
- Credits: bij een geluid met naamsvermelding verdwijnt de naam van de opnameapparatuur uit de titel.
- Stabiliteit: de helikopterronde, de duivenmodus en de plekken van de nabeschouwing geven hun geheugen terug; een geheugentelling per gebouwde duif of patatje gaat niet meer omhoog.

### Minigames en bijbanen verfijnd (22-11)
- Een tijd net onder de minuut staat niet meer als 0:60.00 op het bord, de uitslag of bij de kart.
- Een ace bij discgolf springt op als ace, en een baan die twee keer wordt afgerond telt niet dubbel.
- Een gestopt padelpotje meldt dat, in plaats van een punt voor de tegenstander.
- Duivenspot, klimtoren, kart, padel en de bijbanen blijven leesbaar en lopen niet vast bij een haperende beeldsnelheid of een late stand van een medespeler.
- De tussenstand bij Samen spelen zegt Nog niemand zolang er geen deelnemers zijn.
### Meldingen: rustig en gebundeld
- Meldingen komen nu rustig en een voor een: er staat hooguit een melding tegelijk in beeld (kaart, prestatie, telefoonbericht, naamkaart, radiokaart, nieuw gebied, nieuwe streek, voertuig ontdekt, Nieuw tenue, ontgrendelingen en tips). De rest wacht in volgorde van belang: gevaar en politie eerst, dan missie en bijbaan, dan prestaties, daarna de rest.
- Nooit een melding tijdens het laadscherm, een filmpje, een gesprek, het begin of einde van een missie of een schermvullende kaart. Wat dan binnenkomt wacht en komt erna, een voor een. Wat te lang wacht, verdwijnt; prestaties gaan nooit verloren. Zijn het er te veel, dan vouwen de minst belangrijke samen tot "en 2 meer" op de volgende melding.
- Een melding wegdrukken kan met Delete, of op de controller met LB en RB tegelijk; de volgende komt dan meteen. Gevaar en politie onderbreken wel een rustige melding die al in beeld staat.
- Samen spelen: elke speler heeft een eigen meldingenwachtrij op het eigen apparaat; er gaat niets over het net. Wie wegvalt of later aansluit begint met een lege rij, en een gast ziet alleen zijn eigen meldingen.
### Bijbanen: tempo en reeks
- Bijbanen: wie een ronde ruim binnen de tijd afmaakt krijgt een tempobonus bovenop het loon: "Vlot" (8%) met 30% van de tijd over, "Bliksemsnel" (15%) met de helft over. De bonus staat achter het loon in de melding. De lijndienst rijdt op de dienstregeling en geeft hem niet. Samen spelen: de bonus telt als fooi, dus iedereen die meedoet krijgt hem in eigen geld; een eigen dienst van een gast krijgt hem over de eigen ronde.
- Bijbanen: je reeks overleeft pech. Is er even geen ronde (geen akker, geen overtreder, geen wijk) of rond je een boerderijtaak af, dan blijft de reeks staan. Een aanrijding halveert de reeks in plaats van hem te wissen, en de melding zegt wat er over is. Weglopen kost de reeks nog steeds. Samen spelen: de reeks hoort bij de dienst van de speler die hem draait.
- Bijbanen: het eindbord en de regel tussen twee klussen tellen bij "Klussen" nu alle betaalde rondes van de dienst, ook als je reeks onderweg brak.


### Nieuw

- **De Spatie-toets in de overslaan-hint staat op de tekstregel en is leesbaar (#1075):** lage toetsen (Spatie, Shift, Tab) en de muis zijn nu even hoog als een gewone toets en hun label leest. Het toetsplaatje staat op elk platform op de halve letterhoogte, ook in HUD-hints, de hold-ring en de menuvoet; de ring links van "Houd Spatie ingedrukt om over te slaan" staat op dezelfde lijn. Gemeten in een echte render: binnen 1,5 px van het midden van de tekst.
- **Minikaart: compacter doelicoon (#1078):** het doel dat je volgt is nu één rond icoon direct tegen de rand van de minikaart (3 px inzet) met een kleine afstandstag er direct naast aan de binnenkant: geen lijn, boog of grote plaat meer. De afstand is in meters onder 1 km ("420 m"), daarboven in kilometers ("4,7 km", vanaf 10 km hele kilometers). Wachtende doelen, medespelers en voertuigen zijn kleine ronde iconen op dezelfde rand. De markering wijkt voor de N-badge, het windschijfje en de hitte-chip. Dezelfde tag staat op de grote kaart. Nog niet in beeld gezien.
- **Lekbewaking in de technische info (#1065):** Ctrl+Shift+G toont een blok Lekbewaking met geometrieën, texturen, shaders, DOM-knopen, luisteraars, timers, audioknopen, verbindingen en de fouten die de updatelus opving, met een alarm als er na drie minuten een teller blijft stijgen. Handig bij een melding van een traag wordend spel: plak het blok erbij.
- **Minder haperingen na het wisselen van tegels en bij nieuwe shaders (nog niet in Electron gemeten, #1008, #1046, #1015):** de routegraaf (de kaart voor routes en de pijl) wordt na een tegelwissel in porties van 4 ms per beeld herbouwd in plaats van ca. 250 ms achter elkaar (dezelfde graaf, bewezen met een test); de minikaart zoekt zijn pins vier keer per seconde in plaats van bij elk getekend beeld; de sets die lampen van de nachtrig lenen (keuken, loket, kantoor, kamers en nu ook de radiostudio van Rikus) worden gecompileerd zoals ze straks getekend worden, zodat hun shaders niet bij het eerste beeld linken. In **Kopieer technische info** staat nu een blok **Shaderprogramma's na de start**: hoeveel shaders er na het laden nog bij het tekenen werden gelinkt, met het verschil met hun tweeling (bijvoorbeeld het aantal lichten of instancing).
- **De straat en plaats naast de minikaart staan onderin en gaan alleen omhoog als er iets onder komt (#1079):** zolang het blok met je meters eronder verborgen is, zakt de locatiekaart naar de onderkant, gelijk met de minikaart; komt er iets onder (je meters, een ondertitel), dan gaat hij precies zoveel omhoog, met een korte glijbeweging (uit bij Rustig drukwerk en Beweging beperken). Een item dat maar even zichtbaar is laat de kaart niet bewegen.
- **Geen "0/5" meer op de minikaart (#1079):** de politiechip toont het schild met het aantal eenheden alleen als er politie in beeld is, en de ster met "n/5" alleen vanaf één ster; zonder politie en zonder sterren verdwijnt de chip. Ook de uitleg leest geen "0 van 5 sterren" meer voor.
- **De luchtlijn ligt boven de gebouwen (#1080, #1038):** in de helikopter, het vliegtuig en als duif volgt de rechte lijn naar je doel nu een hoogteprofiel: hij klimt vóór een gebouw, toren of windturbine, blijft er (heli 25 m, vliegtuig 40 m) boven en daalt erachter weer, vloeiend en met een hellingshoek die het toestel aankan (heli 17 graden, vliegtuig 10). De navigatiekaart zegt het ook: "Stijg naar 120 m: Martinitoren voor je". Zolang de tegels langs de lijn nog laden, ligt de lijn veilig op 150 m. De ringen van Ballonjacht en Traumaduif hangen nooit meer in een gebouw: een ring onder een dak gaat omhoog, een te hoge tussenring valt weg. Samen spelen: lokaal per speler (ieder vliegt de eigen route).
- **Toetsplaatjes staan in de zin (#1075):** een toets, muisknop of controllerknop is nu een factor van de tekst eromheen (1,25 keer de letterhoogte, nooit lager dan 18 px) en staat op de halve letterhoogte van de regel, zodat hij als een woord van de zin leest en de regel niet hoger maakt. Een groep als "A / D" of "Shift + klik" en het woord vlak voor een toets breken niet meer halverwege (de D sprong in de Kist Kees-tip naar een nieuwe regel). De WASD-toetsen staan naast elkaar in plaats van in een blokje. Hintrijen (onderbalk, doelregel, pauzemenu) gebruiken 1,5 keer, in de HUD minstens 26 px. Samen spelen: lokaal.
- Microanimaties op elk scherm (DS3, #1093): knoppen, klikbare kaarten, tabs en kiesbare rijen bewegen mee bij hover, focus en druk (1 tot 2 px, binnen 150 ms, zonder dat er iets verspringt) in elk scherm dat de DS3-componenten gebruikt, en staan stil bij Beweging beperken, Rustig drukwerk en prefers-reduced-motion. Prestaties blijven per speler: een medespeler ziet of hoort jouw prestatiemoment niet. Nog niet in beeld bekeken.
- **Microanimaties (DS3, #1093):** Design System 3 heeft nu regels en een catalogus voor beweging: microtijden van 80, 150 en 250 ms, drie easings (waaronder een lichte overshoot als een stempel) en een staffel; een prestatie, de eindkaart en een level-up mogen als moment tot 1,6 s. Vaste patronen voor kaart, knop (de schaduw verspringt 2 px bij een druk), lijstrij, teller, chip, balk met glans, tab met glijdende streep, schakelaar, tooltip, scrollrand, selectie en nieuwe-melding-stip. Eén animatie per gebeurtenis, alleen transform en opacity, nooit blokkerend, en uit bij Beweging beperken, Rustig drukwerk en prefers-reduced-motion. Samen spelen: lokaal per speler. Nog niet in beeld of gehoor bekeken.
- **Prestaties voelen als een prestatie (#1093):** de prestatiekaart slaat in met een zeefdruk-schaduw in de kleur van de zeldzaamheid (goud geel, geheim roze, anders de kleur van de categorie), het icoon ploft, titel en beschrijving komen gestaffeld, een balkje "x/y prestaties" loopt op en een glans veegt over de kaart. Geluid: een korte slag, een tik per teller-stap en een muntje, naast de bestaande prestatie-sting. Komen er meer tegelijk, dan is de eerste een volle kaart, de volgende twee zijn kort en de rest wordt één samenvatting ("Nog 3 prestaties"). In het prestatiemenu komen rijen gestaffeld binnen, glanst een net-ontgrendelde rij één keer, tikt de categorie-teller op en vult een balk vanaf wat hij was. Ook: de pauzemenu-tabs hebben een glijdende streep, nieuwe-melding-stippen poppen, HUD-kaarten landen met een lichte overshoot, het geldgetal tikt mee en de wissel van de missiekaart loopt op de beweging-tokens. Bij Beweging beperken en Rustig drukwerk staat alles stil met dezelfde woorden. Samen spelen: prestaties en animaties zijn lokaal per speler. Nog niet in beeld of gehoor bekeken.
- **Eindkaart van een missie met impact (#1081):** het gele vlak van "Missie geslaagd" (en "Missie mislukt") slaat in beeld met een kleine overshoot en een lichte schok; titel, regel, beloning en tijd komen gestaffeld binnen, de beloning telt hoorbaar op, sterren slaan één voor één in en een glans sluit af, in hooguit 1,6 s. Geluid: whoosh, zware inslag, oplopende tikjes, een munt en een korte fanfare-stoot (bij mislukt dof en laag). Een toets of klik slaat over en toont direct de eindstand. Bij Beweging beperken en Rustig drukwerk blijft het bij de snelle fade. Samen spelen: de eindkaart is lokaal per speler. Nog niet in beeld gezien.
- **Beppe is een verhaalboog: je ontmoet haar, Tessa ook, en na M06 blijft de herinnering (#1063, nog niet in beeld bekeken):** het eerste bezoek aan het huis is een korte scène met Beppe in persoon (een figuur in de kamer, zonder stem: haar tekst staat in een warm gesprekspaneel): ze knuffelt Tammo, ziet Tessa voor het eerst, vraagt waar ze vandaan komt (de boerderij, de koeien: ze klikken meteen), zegt dat Tammo en Tessa vrienden zijn, Tammo is verlegen en Tessa antwoordt. Daarna zijn er korte gesprekjes bij elk bezoek (groet naar hoe vaak je kwam en wie je speelt, een opmerking per akte, dagdeel en weer, soms een tip) en soep eens per speeldag. Na M06 (als je haar kent, uiterlijk na M08) overlijdt ze rustig: een bericht van Tante Aaltje, geen beeld van leed. Het huis blijft als herinnering (kaarsje, foto, lege stoel, briefjes "Wat Beppe zou zeggen"); Tammo en Tessa denken er zeer sporadisch aan terug. Alles is afgeleid uit je verhaalstand: een bestaande save voorbij M06 is meteen in de herinnering, een save ertussen heeft Beppe nog. **Samen spelen:** lokaal per speler (eigen verhaalstand en merken), niets over het netwerk. Alleen tekst, geen TTS.
- **Beppes huis staat al na de eerste missie open, met een binnenkant (#1063, nog niet in beeld bekeken):** zodra M01 klaar is (ook in een bestaande save die al verder is: het huis wordt afgeleid uit je verhaalstand, er is niets opgeslagen of gemigreerd) stuurt Tammo een bericht en staat de deur aan de westgrens open; de kaartmarker en Te doen zeggen het ook. Binnen loop je echt binnen (vaste kamercamera binnen de wanden, geen pan): soep op het fornuis (eens per speeldag, +30 gezondheid, of een koek met €10 als je al fit bent), een briefje van Beppe op de keukentafel en een prikbord met een tip of gerucht (eierballen, bankjes met een plaatje, het deurtje in de Martinitoren, de eendjesrace, de bieten). Elk bezoek is er iets nieuws, per akte, speler (Tammo of Tessa), dagdeel en regen, en nooit een spoiler van een latere akte. Beppe blijft zonder stem: alles is alleen tekst (geen TTS nodig). **Samen spelen:** het huis is van de wereld van wie het spel opende, iedere speler loopt lokaal naar binnen en heeft zijn eigen soep en cooldown (#429); anderen zien alleen een figuur door de deur gaan.
- **Tessa komt van het platteland: boeren en voetballen doe je als Tessa (nog niet in beeld gezien, #1062, #1005, #981):** ergens op het platteland in Nederland, met een boerderij en een voetbalveldje achter de schuur. Stap je in een machine van de boerderij, begin je een boerderijklus of start je de penaltyserie in de Euroborg, dan neemt Tessa het over ("Tessa neemt het over: dit is haar terrein.", korte fade) en wisselt het spel terug als je klaar bent; een spel opslaan midden in zo'n activiteit bewaart wie je was. Haar achtergrond komt af en toe terloops terug in een regel (soms van Tammo over haar, soms van een voorbijganger; niet elke klus). Als Tessa werkt de boerderij 15% sneller (je mag harder rijden zonder slordig te zijn), geeft de oogst 5% meer en gaan er minder dingen mis bij zaaien en oogsten, zichtbaar in de boerderijstrook en de uitleg. Nieuwe regels zijn alleen tekst, niet ingesproken; de prestatie Boerendochter komt bij de eerste oogst. Voor het voetbal staan de wissel en de bonus (sprint, schot, aanname) klaar. Samen spelen: de wissel is per speler; bij vaste personages blijft het model, maar gelden de Tessa-regels tijdens de activiteit. Opgeslagen spellen veranderen niet.
- **Geen ruis en geen plof meer in stemclips (#735):** een deel van de ingesproken regels (vooral Tessa, ook Geesje, Rikus en de autoritbanter) had een korte klik aan het begin en een stoot witte ruis vlak voor het einde. Die zijn uit ruim 230 bestaande clips geknipt (met een korte fade-in en fade-out, de stemniveaus zijn gelijkgetrokken), en nieuwe opnames krijgen dezelfde nabewerking automatisch.
- **Bij elke start kies je: Alleen spelen of Samen spelen (eigenaarsbesluit 21-11):** na het laadscherm vraagt het spel "Hoe wil je spelen?" met twee grote knoppen (pijlen, 1 en 2, Enter, controller; Escape kiest Alleen). Alleen spelen gebruikt het netwerk niet; Samen spelen ("Speel met vrienden in een eigen, besloten sessie") vraagt zo nodig eerst opnieuw het akkoord en toont dan Een spel openen of Meedoen. De naamkaart komt nog maar één keer, op de eerste start; wie al een naam heeft ziet alleen de keuzekaart. De laatste keuze staat voorgeselecteerd maar de kaart verschijnt altijd. Testruns slaan de kaart over. Nog niet in beeld gezien.
- **Echte vertrektijden en live vertragingen op de stationsborden (#1085):** de vertrekborden van de stations in en rond Groningen tonen nu de echte dienstregeling (vertrektijden, treinnummers, sporen en bestemmingen uit open gegevens, gebouwd bij de ontwikkeling; de lijnnamen en de omroep blijven die van het spel). Het bord zegt in woorden of het **Live** of **Rooster** is, toont "Vertrekt over 4 min · 3 min vertraagd" voor de eerstvolgende trein, een bronregel ("Bron: open OV-gegevens") en "vervalt" bij een rit die niet rijdt. De vertragingen worden eens per minuut opgehaald uit een openbare bron zonder gegevens van jou; uitzetten kan onder Instellingen, Spel ("Live treinen"). Zonder bron of met de optie uit toont het bord het rooster zonder vertraging. Samen spelen: ieder heeft een eigen bord. Nog niet in een draaiend spel bekeken.
- **Het spoor volgt het bord (#1085):** de treinen in de wereld zijn de ritten van het bord: een trein staat op de vertrektijd op het perron van het station, vertrekt op tijd (of met de vertraging van het bord) de goede kant op en rijdt de haltes en eindpunt van zijn rit; er rijden geen willekeurige treinen meer op lijnen met een rooster, en elke bordregel heeft een trein. Ver weg gelegen treinen verschijnen op de juiste plek als je in de buurt komt. Stap je in een trein, dan rijd je de rit van het bord. In Samen spelen zien alle spelers dezelfde treinen (uit de gezamenlijke klok, zonder live vertraging). Lijnen en stations zonder rooster houden hun eigen dienst ("Rooster (eigen dienst)"). Nog niet in een draaiend spel bekeken.
- **Geen keuzescherm meer bij een lange reis, maar een hint (#1091):** het scherm met 1, 2 en 3 (Meerijden, Zelf, Overslaan) dat uit zichzelf opende bij een ver doel is weg. In plaats daarvan zegt het andere personage een korte zin, zoals dat het ook met de taxi of de bus kan, met de kaarttoets in beeld. Dat gebeurt alleen bij een echt ver doel, niet tijdens een missie, bijbaan, achtervolging of filmpje, hoogstens eens per tien minuten en nooit voor wie het OV of de taxi al gebruikt. Uit te zetten met Instellingen > Uitleg voor nieuwe spelers. Reizen via de kaart (Reis erheen) werkt zoals altijd. Samen spelen: de hint is per speler; een gast krijgt hem niet omdat een gast niet kan reizen
- **Spullen in 3D (#1086):** bij elk ding in Spullen zie je nu een draaibaar 3D-model, net als bij de voertuigen in de Garage: wapens en vuisten, de kledingsets op je personage, eten (ook 29 soorten vis), meubels, kaarten, geld en de upgrades van je auto, fiets, scooter en Fjord Frituur. Slepen of de pijltjes (of de D-pad) draaien het model, het wiel zoomt, Terugzetten zet het weer recht; het draait rustig vanzelf, behalve bij Beweging beperken. Zonder 3D blijft het icoon staan. Het model is lokaal: spullen blijven per speler (#429) en er gaat niets over het netwerk. Eén gedeelde renderer, dus geen extra WebGL-context. Nog niet in beeld gezien.
- **Laadschermen gaan zelf door, zonder Enter (#1069):** één doorlopende balk, en eronder een korte regel die zegt wat het spel nu doet (bijvoorbeeld "De wereld wordt opgebouwd", "Wegen en gebouwen rond je worden geladen", "Wegen en voertuigen worden klaargezet", "Het geluid wordt klaargemaakt"), gevoed door de echte laadstappen. De Enter- en Verder-knop zijn weg: zodra het laden klaar is, vervaagt het scherm in hooguit 0,4 seconde (met Beweging beperken direct). Duurt een stap langer dan 8 seconden, dan staat in die regel eerlijk waar het spel mee bezig is; een meespeler die op de wereld wacht ziet "Wachten op ...". Geluid start in de app vanzelf en in de browser bij je eerstvolgende toets of tik, zonder prompt.
- **Minikaart: de kompasboog wijst het doel aan (#1078):** een stippellijn loopt langs de rand van de minikaart. Het doel dat je volgt is een dikke boog met een icoon en de afstand: geel is de route van het verhaal of de lopende missie, paars is je eigen doel, een klus oranje. Wachtende doelen (hooguit twee), medespelers en je eigen voertuigen zijn kleine ronde iconen op dezelfde lijn, zonder pijl, en schuiven uit elkaar. Twee doelen op dezelfde plek zijn één doel; een afgerond doel of een doel waar je al bent verdwijnt. Met Beweging beperken pulseert de boog niet. De kaart met de bocht (HUD) krijgt een rand in de kleur van zijn route en Zo werkt de kaart legt het uit. Samen spelen: doelen zijn per speler; medespelers staan als punt. Nog niet in beeld gezien.
- **Doelen: één geel, geen cyaan meer en een grote kaart in dezelfde taal (#1078):** het geel van de missie en de route is overal het hoofdgeel van het ontwerpsysteem. De bakens in de wereld (doel, controlepunt, jouw eigen doel) volgen dezelfde kleuren: geel is wat je volgt, paars is jouw doel, oranje een klus; het doel van een lopende missie is niet meer cyaan. Op de grote kaart is de route die je volgt dik en geel, de andere routes zijn dun en gedempt; het doel dat je volgt is een rond icoon met de afstand, wachtende doelen zijn kleine iconen, en de legenda legt het uit. Nog niet in beeld gezien.
- **Voetbal in de Euroborg is nu ook een volledige wedstrijd (#981, eigenaar 21-11):** naast vijf tegen vijf speel je **elf tegen elf** op een volledig veld (twee helften van 150 seconden, of 75 kort), met **tactiek** en een **competitie**. Voor de aftrap kies je (alleen) op het keuzescherm het formaat, de vorming (vijf tegen vijf: 2-2, 3-1, 1-3; elf tegen elf: 4-4-2, 4-3-3, 3-5-2), de speelstijl (verdedigend, evenwichtig, aanvallend) en de duur; tijdens de wedstrijd wisselt 1 de stijl en 2 de vorming (controller: D-pad omhoog en links). Een competitie is een seizoen met zes verzonnen clubs (Stadjers, Hunebedders, Wadlopers, Ommelanders, Veenpiraten, Kleibijters): vijf rondes elf tegen elf, drie punten voor winst en één voor gelijkspel, jouw plek en de stand na elke ronde, en een prestatie en een premie als kampioen. De andere duels worden uitgerekend. Samen spelen kan ook elf tegen elf (twee tot vier spelers in één team); de tactiek komt van wie het spel opende, een competitie speel je alleen. Nog niet in beeld bekeken.
- **Voetbal in de Euroborg (#981, Voetbal Sim Light):** bij de spelerspoort aan de zuidkant (E, naast die van de penaltyserie) speel je een echte, korte wedstrijd vijf tegen vijf, in de speelstijl van een voetbalgame: twee helften van 90 seconden (of 45, kort; je keuze blijft staan op dit apparaat), aftrap, uitbal met inworp, hoekschop en doelschop, doelpunten met een korte viering en een slow-motionflits, een bord met stand en klok. De teams zijn verzonnen (jouw Stadjers tegen onder meer de Hunebedders en de Wadlopers), met commentaar van Verslaggever Hilbrand en een opmerking van Oma Trijntje op de tribune. Lopen en sprinten (je adem raakt op), korte pass, lange pass of voorzet en schot (houd vast voor kracht), tackle en wisselen van speler (bij verdedigen vanzelf naar wie het dichtst bij de bal staat), als keeper duiken. De bal rolt, stuit en raakt paal en lat; een zachte bal neem je aan, een kogel ketst af. De computerspelers hebben rollen (keeper, verdediger, aanvaller), een vorming die met de bal meeschuift, druk en aanname; de moeilijkheid bepaalt hun reactietijd, snelheid, schotnauwkeurigheid en keeper, je eigen maatjes spelen altijd gelijk. Regels licht: geen buitenspel, omver lopen of van achteren tackelen is een vrije bal voor de ander, geen kaarten. Medailles voor winst, winst met de nul en een hattrick; record per stand; een klein bedrag en loopbaanpunten per uitslag; twee prestaties (Winst in de Euroborg, Hattrick op het Euroborggras); een marker op de kaart, de startkaart, Te doen en een hint. Uitleg met animaties (vier stappen), alle toetsen als toetsplaatje, ook voor de controller (A korte pass, B lange pass, X schot, Y wisselen, LB tackle, LT sprint). De penaltyserie blijft als bonusmodus. Samen spelen: twee tot vier spelers spelen samen in één team tegen de computer; de bal en de computerspelers zijn van wie het spel opende, een gast stuurt zijn invoer en krijgt zijn eigen beloning, record en medaille; wie wegvalt wordt door de computer vervangen en krijgt niets (). De speler voetbalt als Tessa zodra de aansluiting van de Tessa-tak is gemerged (nu een dunne laag zonder effect). Nog niet in beeld bekeken.
- **Drift-HUD in zeefdruk (#1064, #1006):** de driftscore is een papieren kaart met de multiplier als groot cijfer, de score met tabelcijfers, een balkje tot de volgende multiplier en een bordgroene rand die per niveau zwaarder wordt; een korte pop bij een multiplier-sprong (uit bij Rustig drukwerk en Beweging beperken). Vaste plek boven de ondertitel.
- **"Beweging beperken" werkt nu voor de hele HUD (#1064):** één gedeelde regel zet lussen, vertragingen en overgangen uit, ook voor de HUD-kaarten, prompts, telefoon en regelwidget die alleen de instelling van het besturingssysteem volgden. Lussen (knipperen, pulseren, glans) zijn weg of spelen hooguit twee of drie keer; beweging boven 250 ms is korter, behalve verblijftijden en scènes.
- **Scrollbalken zijn zichtbaar op papier (#1064):** één inktkleurige balk van 12 px in het pauzemenu, het verhaalscherm, Samen spelen en de winkel (was crème op crème).
- **Duivenspot, helirit, postgame en padel in zeefdruk (#1064, #1006):** papier met inktrand en harde schaduw in plaats van donker glas; tekst minstens 13 px; roze tekst in het verhaalscherm is donkerrood (leesbaar), Rustig drukwerk haalt 7:1; geen emoji meer in de HUD (Phosphor-iconen voor de mute-chip, het bijbaanpaneel en het hart in de credits).
- **Regelaudit streng op lettertype en tekstmaat (#1064):** nieuwe regels mogen alleen Barlow, Atkinson en de toetsfonts voorop zetten en geen tekst onder 13 px (toetsplaatje 12 px); nieuwe lussen, lange animaties, emoji en eigen svg's worden geblokkeerd; een bewaking telt ze mee.
- **Alle UI via het designsysteem (#1064, #1006, #1002, #997):** het benchmarkresultaat is een zeefdrukpaneel: de cijfers (fps gemiddeld, p95-frametijd, laagste 1%, fps in het spel, JS-heap) staan als tegels, het advies in een bordgroene kaart, Toepassen is de ene gele hoofdknop en de hints zijn toetsplaatjes; de stopknop en de fps tijdens de meting zijn papieren plaatjes, en de ondertitels zwijgen tijdens de meting en op het resultaat. De rode foutbalk is een papieren kaart met rode rand, een korte Nederlandse zin, Kopieer foutrapport en de technische tekst onder Details. De technische info (Ctrl+Shift+G) is een zeefdrukkaart. Niet in beeld gezien; de metingen zijn ongewijzigd. Samen spelen: alleen presentatie; elk scherm is lokaal, er verandert niets aan wat gedeeld wordt.
- **Eén bron voor kleur en letter (#1006):** 808 harde kleuren en 223 lettertypestapels in de UI-CSS en de schermen in JS zijn tokens (uiterlijk gelijk), een oude kleurnaam is weg, 25 teksten zijn van 12 naar 13 px en er is een bewaking en een regelcontrole die een nieuwe harde kleur, glas of oude klasse blokkeert.
- **Twee fouten uit de foutbalk (#1064):** "Cannot read properties of undefined (reading 'opdracht')" (de meedoen-stand van Samen spelen ontbrak bij een gast) en "idx.inWater is not a function" (een waterindex zonder functies bij boten, kades of gras) geven geen foutmelding meer; getest, de exacte bron is niet in een draaiend spel gezien.
- **Boerderij, bakronde en strook van de light sims in zeefdruk (#1006, #999):** de kaarten, knoppen en chips van de HUD-strook, de bakronde en het Boerderij-scherm zijn omgezet naar de zeefdrukset; de oude papieren set staat alleen nog in de definitie, de galerij en de rolvariabelen. Nog niet in beeld gezien.
- **Kaart en minikaart volgen de wereldkleuren (#1006):** het land en de gebouwen op de kaart gaan door dezelfde kleurrollen als de 3D-wereld, met behoud van helderheid (dus hetzelfde contrast). De wereldmenging staat nu standaard op 0,4 (was 0,3): iets zichtbaarder, nog steeds rustig. In Instellingen zie je met Uit het oude palet. Nog niet in beeld gezien.
- **Kleine tekst in minigames en Samen spelen is nu minstens 13 px (#1000, #1001):** golfbord, treincabine, wedstrijdkaart, keuzepaneel en de heistschermen.
- **Duivenspot (Kieken van boven): de kaarten liggen niet meer over elkaar (#955):** de spotopdracht, de uitleg van de eerste vlucht en de hoogtekaart staan nu in één compacte stapel onder elkaar met een vaste tussenruimte. Is er weinig ruimte, dan wordt de uitleg eerst compact (alleen titel en toetsen) en valt daarna de kaart met de laagste prioriteit weg; de opdracht blijft altijd. De stapel eindigt boven de pijl naar het doel. Samen spelen: lokaal beeld bij de duif-speler, niets over het net. Bewezen met pure tests; ondertitel en naamplaten (sprites in de wereld) zijn niet in de stapel opgenomen en het beeld is nog niet bekeken.
- **Binnenmissies gecontroleerd en aangevuld (M03 Het Loket, #956):** een nieuwe test loopt alle stappen die in een kamer spelen na (Loket, serverkamer, kruitkelder, woonkamer en de nieuwe kamers): de speler staat nooit in een meubel, bij elke figuur kun je komen, de vloer hangt aan elkaar, en de kamercamera zit nooit in een wand, een meubel of een figuur. Inpakken (M27) kreeg een korte beat in elke inpakstap en een nasleep; elke binnenmissie heeft nu een beat en een nasleep. Samen spelen: lokaal beeld bij wie de stap draait, ongewijzigd. Bewezen met pure tests (96 controles); nog niet in beeld bekeken.
- **Laag over het graan (M15) heeft nu een eigen vliegverhaal rond Kist Kees (#955):** bij de strook kijkt een korte camera naar het toestel voor je instapt en Roelfien waarschuwt dat het een gewasspuiter is en geen taxi; in de lucht komt Roelfien twee keer over de radio (de paal, en een sleutelmoment: neus omhoog met {SPACE}, omlaag met {CTRL}), en bij de landing zegt ze hoe je gas terugneemt en met {SHIFT} remt. Na de uitslag tikt Kist Kees af in de zon. Alleen beeld en tekst: doel, tijd en beloning zijn niet veranderd. **Samen spelen:** lokaal beeld bij wie de missie draait; geen netwerkverkeer. Bewezen met een pure test; de luchtroute (rechte lijn) zat al in de basis; nog niet in beeld bekeken.
- **Fatbikes ontwijken is nu een echte uitdaging (M08, #955):** de fatbikes komen in golven: tegemoet, kruisend over de baan op wisselende afstanden, in een rij en een colonne van achteren die elke golf een tikje sneller loopt. Je ziet **Ontweken: 7 · Geraakt 1/2** in beeld; bij twee keer geraakt val je even om (zonder letsel), sta je weer op en begin je het stuk opnieuw (de baan is in drie stukken verdeeld, een herstart geeft 15 seconden terug). Wie blijft staan krijgt een extra golf van achteren. Halverwege roept een fatbike-koerier, op de uitslagkaart staat Ontweken en reageert Oma Trijntje (en de koerier na een val). De toetsen staan als toetsplaatjes ({A} en {D}). **Samen spelen:** de groep loopt de baan samen; teller en raakgrens zijn per speler, wie als eerste te voet bij Oma Trijntje is laat de missie slagen; alleen het lichaam van dit apparaat wordt bij een herstart teruggezet. Bewezen met een pure test (golven, teller, herstart, tempo, slagen, determinisme); nog niet in beeld bekeken.
- **De Duizendpoot betaalt nu €2.000 in plaats van €750 (#985 punt 45):** wie alle negentien loopbanen met een echte eerste klus begint, krijgt eenmalig €2.000: ongeveer het netto inkomen van de twee uur die die jacht kost. Alleen het bedrag verandert; wie de beloning al had, houdt zijn vlag en krijgt niets extra. Niet in beeld bekeken.
- **Meer stemmen in de nieuwe missies (#735, #924):** de partner leest de doelkaarten van de nieuwe missies voor (de eerste 28 van ca. 330 regels zijn ingesproken: de zoutkuipen, Geesjes eieren en de trekkerrit; de rest volgt zodra de stemdienst weer sneller is), de vragen in de keuzegesprekken (Loket, Wiebelwerk, Berend, Jelle) klinken als er een opname is, en de drie regels van Rikus over wat je ontdekt, een krak en vijf sterren zijn ingesproken. De terugkeerscène bij de flat vindt Tessa's opnames nu ook onder haar eigen naam. Tammo's Groningse spreektekst voor deze regels is nog niet door een kenner nagelopen.
- **Samen spelen: bezorgen met verdeelde adressen (#983, #452, #429):** doen er naast de bezorger van Hap & Rap een, twee of drie spelers mee (J bij de baan), dan heeft de bestelling na het ophalen één adres per bezorger. Jullie verdelen de stad onderling: wie het eerst bij een deur staat geeft dat adres af, het dichtstbijzijnde open adres is de marker en de andere adressen staan als puntjes op de kaart, ook bij de gasten, en de regel onder het doel noemt de rest. De ronde is klaar als elk adres bezorgd is; elk extra adres geeft iedereen € 9 extra basisloon en 14 seconden extra warmtebudget. Alleen bezorgen blijft precies zoals het was. **Samen spelen:** van wie het spel opende (de baan); gasten doen mee met J of N bij het begin van de baan; iedereen krijgt de volle beloning in zijn eigen portemonnee en loopbaan (geen delen); valt iemand weg, dan geeft een van de anderen zijn adres af; wie later aansluit kijkt mee tot de volgende baan. Bewezen met pure tests en de echte baan op een platte kaart met één tot vier bezorgers; nog niet met echte instanties of in beeld bekeken.
- **Samen spelen: de pannenkoekenwedstrijd op het Pannenkoekenschip (#983, #443, #429):** met meer spelers in de sessie krijgt iedereen "Meedoen?" (J of N) als er iemand E drukt bij de loopplank; wie ja zegt bakt twee minuten op zijn eigen scherm met precies dezelfde bestellingen, en de hoogste punten winnen: €90, €55, €30 en €15 per plek in je eigen portemonnee en je eigen loopbaan Horeca. Wie nee zegt kijkt mee op het scorebord. Alleen spelen blijft de gewone minigame (eigen stand, eigen tijd). **Samen spelen:** iedereen kan hem starten (ook een gast, E bij de loopplank), wie het spel opende houdt het scorebord en hoeft zelf niet mee te doen; wie wegvalt of stopt telt niet meer mee en krijgt niets, de rest loopt door; wie later aansluit kijkt mee tot de volgende ronde; je persoonlijke record, dienst en prestatie tellen in je eigen opslag. Bewezen met pure tests en een nephub en met 2 en 4 spelers over echte TCP-verbindingen, inclusief wegvallen en een late gast; nog niet met Electron-instanties of in beeld bekeken.
- **Samen spelen: het proefbeleg bij Bourtange (M30) bezet je met z'n allen tegelijk (#983, #429, #439):** met twee, drie of vier spelers in de opdracht neemt elke speler een eigen bolwerk en loopt de klok van elke vlag door zodra er iemand staat, dus drie spelers zijn in ongeveer één vlag klaar in plaats van drie. Elke speler hoort welk bolwerk hij neemt (de gast als melding, de gastheer in beeld) en de open bolwerken staan als punten op de kaart. Alleen of met iemand die niet meedoet verandert er niets: dezelfde volgorde en dezelfde tijden. **Samen spelen:** het is van wie het spel opende (de opdracht) en iedereen die J zei doet mee; de beloning blijft per speler zoals altijd; valt iemand weg, dan maken de overblijvers de bolwerken af; wie later aansluit kijkt mee. Bewezen met pure regeltests, de echte missie-motor met één tot vier spelers en 2 en 4 spelers over echte TCP-verbindingen met wegvallen en een late gast; nog niet met Electron-instanties of in beeld bekeken.
- **Vier vastlopers uit de proefspeler-doorloop gerepareerd (M20, M18, M30, M13; #955):** het Beleg van Bourtange (M20) stuurt je voor de noordwal niet meer over de gracht (76 m lopen in plaats van 790 m), bij Wiebelwerk (M18) ligt de serverkamer aan de kant van de ingang in plaats van 23 m achter de glasgevel (147 m omlopen), de bolwerken 1 en 3 van het Proefbeleg (M30) staan op hun gemeten plek en niet meer aan de overkant van de gracht (339 m in plaats van 930 m lopen), en bij de start van het Containerlabyrint (M13) verdwijnen twee onzichtbare kabelrollen-meshes met een NaN-fout. Samen spelen: niets veranderd, de missies blijven van wie het spel opende. Beeld van M20 en M18 gezien, M30 alleen in een looptest.
- **Missie-aankleding staat op het droge, het perron bij Stoom blijft staan (in beeld gezien, #955, #963):** tenten, kanonnen, vlaggen en toeschouwers die in de gracht of in een huis zouden staan (Bourtange: tot 15 van 19 onderdelen, de proefbeleg-stappen: 2 van 5) schuiven naar het doel toe of vervallen; de wachtkring bij de tweede en derde deur van het beleg ligt op het brugdek in plaats van op het water eronder; bij M19 Stoom staat het perron met reizigers nu ook tijdens het instappen (de eerste stap was door de startplek meteen klaar). Samen spelen: decor van wie het spel opende, de gast ziet het niet; de beloning verandert niet.
- **Boerderij: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** elk veld heeft nu één stand die overal hetzelfde heet en eruitziet: braak, stoppel, geploegd, zaailing, groeiend, bijna rijp en oogstklaar. In de wereld krijgt een veld een vlag op de hoek (kleur en vorm per stand) en een zachte gele lichtkolom zodra het oogstklaar is; achter je ploeg komen voren omhoog, het gewas heeft per gewas en per groeistadium een eigen vorm (aardappelloof dat geel wordt, bieten met een wortel die boven de grond komt, graan met een aar die goud wordt, kort gras, uien met een bol) en na het maaien blijft een stoppelveld staan tot je ploegt. Tijdens het werk staat er een strook met klus, voortgang, snelheid in de groene band, diesel, lading en één zin wat nu; afronden geeft een opspringend getal en het bekende geluid. Pauzemenu › Boerderij › Perceel toont "Nu: Oogsten", de vijf stappen van de lus als chips, elk veld als kaart met voortgang en een knop naar de kaart, de legenda en de eerste keer een uitlegkaart. De kaart kleurt je velden per stand met een letter (B, S, P, Z, G, O) en een lijnpatroon, met een legenda. Samen spelen: de velden zijn van wie het spel opende en een gast ziet ze nu ook (status en groei, 12 bytes per veld); de eigen boerderij van een gast blijft zijn eigen spel.
- **Vierkante vlakken in afgeronde hoeken weg (#985, #980):** de groene kop van de Samen spelen-kaart stak op lage schermen buiten de afgeronde kaart, de tijdbalk onder een HUD-kaartje liep door zijn ronde hoek en het groene balkje op de startknop volgde de afronding niet. De QA-sweep heeft nu een hoekdetector die dit op alle schermen meet. Samen spelen: geen verschil, het is alleen opmaak.
- **Echte voetstappen, regen, onweer en zomerklank (nog niet beluisterd, #988):** voetstappen klinken met opnames voor tien ondergronden (stoep, asfalt, gras, grind, zand, hout, metaal, water, binnen en rennen) met zes varianten, links en rechts afwisselend en nooit twee gelijke achter elkaar; anderen zijn veel zachter en dof op afstand. Motregen, bui en plensbui lopen in elkaar over, op een dak of in een auto klinkt de regen gedempt, de wind gaat door gras, de donder komt met vertraging naar afstand, en overdag zijn er vogels en insecten. Een echte driftlus en een stationaire motorlaag klinken onder de bandenpiep en de motorsynth. De opnames zijn van Freesound (CC0 en CC-BY) en staan met auteur en licentie bij Geluiden onder Over; zonder de bestanden blijft het oude synthgeluid. Samen spelen: lokaal, ieder speler hoort de stappen en het weer in het eigen spel.
- **Samen spelen: tegelijk aansluiten en spelers die ver uit elkaar lopen (#983, #429):** twee gasten die tegelijk met dezelfde kamercode aansluiten krijgen hetzelfde aanbod; de tweede doet nu zelf een nieuwe poging in plaats van "Er kwam geen verbinding tot stand" te tonen. Een speler die ver van wie het spel opende loopt zag soms geen enkele voetganger omdat die plekken in het bericht aan de gasten door de voetgangers rond wie het spel opende werden ingenomen; ze worden nu eerlijk verdeeld over de groepen. Samen spelen: geldt voor iedere gast; de wereld blijft van wie het spel opende, de beloning en voortgang per speler.
- **De radio blijft je standaardmuziek; eigen muziek alleen bij verhaalmomenten (#988):** bijbanen en gewone missies hebben geen eigen muziek meer, dus aan het werk hoor je gewoon de radio (of niets als je die uitzette). De algemene spanningsloop van missies is er niet meer bij elke missie. Drie nieuwe tracks, goedgekeurd door de eigenaar, spelen alleen bij een kleine lijst momenten: een bassige, jazzy loop bij de kennismakingsmissies (M01 tot M05) en een warme, jazzy sluiploop bij de sluipmissies (M06, M13, M14, M20, M21) en een feestloop bij de kermis (M16), het plein van M26 en de bruggenrace. Een verhaalmoment wint ook in een voertuig met de radio aan. Samen spelen: muziek blijft lokaal per speler, elke speler hoort de eigen radio of het eigen verhaalmoment; er gaat niets over het netwerk en wie het spel opende beslist niets.
- **Opslaan en laden blijft heel (compat-controle, #983):** een save of een bestand met instellingen dat veel te hoge of onmogelijke getallen bevat laadt nu netjes (geld boven de biljoen wordt begrensd; beeldhoek, camera-afstand, muisgevoeligheid, helderheid en interfacegrootte buiten hun schuif vallen terug op de standaard); een reisrit die nog loopt schrijft geen halve rit weg als je dan afsluit of snelopslaat, en een save die je tijdens een rit laadt wordt daarna niet nog naar de bestemming van die rit gezet. De oude opslagstanden en beschadigde saves staan nu in een vaste test.
- **Helikopter, vliegtuig en motorboot klinken echt (nog niet beluisterd):** de rotor loopt hoorbaar op en uit met het toerental en krijgt meer wop-wop bij dalen en snelheid; het vliegtuig heeft een motorstart, stationair en hoge toeren die het gas volgen, wind bij snelheid, rollende wielen op baan en gras, een overtrekzoemer, een klank voor het landingsgestel en een schroef die uitloopt; de motorboot krijgt een buitenboordmotor die met het gas meegaat. Alles uit CC0-opnames, zonder naamsvermelding. Samen spelen: elke speler hoort de eigen cabine, een bezet toestel in de buurt klinkt met doppler.
- **De openingsfilm hapert minder: het laadscherm warmt ook het nacht- en dageraadlicht voor (#985):** bij een nieuw spel compileert het laadscherm de wereld nu ook in de andere lichtstand en wacht tot alle shaderprogramma's gelinkt zijn (hoogstens twaalf seconden), zodat de cuts van de film ze niet meer synchroon hoeven te linken. Je wacht daardoor langer op het laadscherm (gemeten zestien tot achttien seconden meer op deze machine) maar de film loopt soepeler: in de eerste 25 seconden van de film verdubbelde het aantal getekende frames, het aantal frames boven 100 ms daalde van 65 tot 71 naar 31 tot 55 en de langste hapering van twee tot drie seconden naar een halve seconde tot twee en een halve seconde. De film is er nog niet glad van: er blijven tientallen frames tussen 100 en 250 ms. Een opgeslagen spel heeft geen film en laadt niet langer.
- **Eén gele hoofdknop per scherm, selectiekleur bordgroen (#980):** de Begin-hier-kaarten en "Waar je nu bent" in Activiteiten hebben omlijnde "Zet als doel"-knoppen, de gele knop staat in het detail; in de winkel is de oplossing bij een te hoge prijs omlijnd naast de gele koopknop. De selectiekleur van het designsysteem is vastgelegd als bordgroen (niet blauw).
- **Prestaties, Foto's, de kaartuitleg en de hub van Samen spelen op papieren kaarten (#980):** Prestaties toont per categorie een papieren kaart met een chip (Bijna binnen, Alles gehaald) en een streep "n van m"; de kop is een kaart met de vier getallen; Foto's heeft een kaart als kop, een galerij van papieren kaarten met een omlijnde Weghalen-knop en een uitnodigende lege staat; de eenmalige uitleg van de kaart heeft één gele knop (Begrepen); bij Samen spelen zijn de drie keuzes (Meedoen, Zelf een sessie openen, Besloten spelen) papieren kaarten met een chip. Voor Samen spelen verandert er niets aan wie wat kan: dit is alleen opmaak, geen netwerkgedrag.
- **First person: je ziet je handen en wapens bij het vechten (#943):** in eerste persoon hangen twee armen aan je camera, in de kleding en huid van je personage. Ze deinen rustig als je stilstaat, wiebelen bij lopen en rennen, zakken bij een sprong, reiken naar voren bij E (pakken, deur), slaan om en om met blote vuisten, blokkeren met rechts en dragen elk wapen met een eigen houding (pistool, geweer, knuppel, gereedschap, werpwapen en vuurwerk). Een schot geeft een kleine terugslag en een kort lichtje aan de loop, zonder bloed of geweld. De handen worden bovenop het beeld getekend, dus ze steken nooit in een muur, en verdwijnen in een voertuig, bij een filmpje, op de trein en als duif. Samen spelen: het viewmodel is alleen voor jezelf; anderen zien je gewone figuur met zijn aanvalsanimaties. Bewezen met pure tests (, 27 checks, alle wapens uit de lijst); nog niet in beeld bekeken.
- **Live bussen: duidelijk Live of Rooster (#922, #395):** de kaart en de minikaart tonen een echte bus met zijn lijn, de richting en hoe oud de positie is ("Live bus · positie 14 s geleden"). Zijn er geen live gegevens (uit in Instellingen, bron niet bereikbaar, te oud of geen bussen), dan staan op de kaart de bussen van het spel zelf als "Rooster" (grijsgroene bus met een klokje, met het woord erbij); met live gegevens staan er alleen echte bussen, geen verzonnen erbij. De legenda legt beide uit. De eerste live bus die in de buurt rijdt geeft één rustige melding ("Live bus: lijn 3 rijdt hier nu echt, richting ..."), en valt de bron weg, dan staat er één keer een zin dat het rooster rijdt. De opvraag krijgt ±15% spreiding, een 429 of 503 geeft meteen de lange rust, en er gaat niets van de speler naar de bron. Samen spelen: elke speler heeft zijn eigen opvraag, kaart en melding; de bussen in de wereld blijven van wie het spel opende. Niet in beeld bekeken.
- **Penaltyserie in de Euroborg (#981, Voetbal Sim Light):** bij de spelerspoort aan de zuidkant van de Euroborg (E) neem je vijf penalty's op het doel van FC Grunn-achtig, een verzonnen club zonder echte spelers. Richt met A, D, W en S in het vlak van het doel, houd Spatie en laat los bij het streepje: te zacht of te hard geeft meer kans op naast, over of tegen de paal. De keeper duikt en raadt soms jouw hoek; hoe hoger de stand, hoe vaker hij meeleest. Je ziet de strook met stappen, de krachtmeter, het aantal doelpunten en één zin wat nu, een toetsplaatje per toets, de uitleg met iconen bij de eerste keer, medailles bij 2, 3 en 5 doelpunten (de drempels volgen de moeilijkheidsstand), een record per stand, een kaartpictogram, een plek in Te doen en in de loopbaan (vak Buiten). Samen spelen: de serie is een uitnodiging aan iedereen (Meedoen? J of N); iedereen schiet zijn eigen vijf op zijn eigen scherm, wie het spel opende houdt de ranglijst en betaalt per plek, medaille en record zijn per speler en wie wegvalt telt niet mee. Nog niet in beeld bekeken.
- **Uitleg met iconen en animatie (#989):** een nieuw component.ds-uitleg toont uitleg als twee tot vier stappen met een groot toetsplaatje of icoon, een korte lus (toets zakt, balk vult, pijl schuift, muisklik, stick) en hooguit acht woorden. Het toetsplaatje volgt je herbinding en toont op een controller de knop. De lus staat stil bij Beweging beperken en Rustig drukwerk. Je ziet het bij de eerste-keer-uitleg van de light sims (hengelen, krantenwijk, bezorger, rondvaart, kartbaan, padel, discgolf, zwembad, skatepark, klimtoren, reuzenrad, botsauto's en meer), bij de kaarten van voertuigen en minigames, in Hulp (Zo werkt het: lopen, pakken, rijden, vechten, kaart, telefoon, boerderij), bij de boerderij en bij Zo werkt de kaart. De volledige tekst blijft onder Meer uitleg staan. Instellingen › Hints & uitleg › Uitleg met iconen en animatie zet het uit (dan zie je weer de oude tekst); Uitleg opnieuw tonen wist ook de Niet meer tonen-vlaggen (alleen dit apparaat). Samen spelen: per speler, lokaal; wie het spel opende en een gast zien elk hun eigen uitleg en niets gaat over het netwerk.
- **Quicktime-events: Normaal, Makkelijk of Overslaan (#962):** nieuw in Instellingen › Hints & uitleg, standaard Makkelijk. Makkelijk maakt de naald langzamer en de groene zone ruimer, laat bij drie rondes de middelste weg, geeft een poging extra en laat de metgezel bij de museumheist (zekeringen, slot) eerder helpen; de bakronde krijgt vijf missers en een ronde minder. Overslaan speelt één ronde als gebaar en laat het verhaal vanzelf doorgaan. Een misser kost nooit de missie, alleen de goede uitkomst (de kleine, komische uitkomst volgt). De prompt is nu een toetsplaatje dat zakt, met de voortgang als stippen (gedaan, nu, nog te gaan). Samen spelen: de stand is een instelling van het apparaat, geen onderdeel van de savegame; de stap draait bij wie het spel opende, dus de stand van wie het spel opende bepaalt rondes en gevolg en een gast drukt mee op zijn balk (niet getest met een echte gast).
- **Akte 1 en 2 meer als AAA (#955, #963):** elke missie van M01 tot en met M11 heeft nu een korte gebeurtenis halverwege (een meeuw, een fatbiker met een meloen, Durk en Douwe die ruziën, een limo die vriendelijk zwaait) en na afloop een reactie onder je beloning op de uitslagkaart (Sjabbe, Bert, Oma Trijntje, Klaas en anderen). Pand & Poen, de groothandel van het vet, het Stationsplein van Bert, de wierdemarkt, de kerkkelder in Usquert, het erf van de quad, de sloot bij Uithuizen en de steiger van Klaas zijn aangekleed met bord, spullen en figuren die iets doen. Wachten in een cirkel is minder leeg: wachtenden bellen of praten, er staat een A-bord, en bij de laatste zoutkuip van M11 kletst Klaas met een boer. Samen spelen: lokaal beeld bij wie de missie draait; de beloning en voortgang blijven per speler, niets gaat over het net.
- **AAA voor de missies van akte 3 en 4: openingsbeeld, tussenbeats en nasleep (#955, #963):** elf missies (M12 Het staat niet in het rooster, M13 Het containerlabyrint, M14 De dijk, M15 Laag over het graan, M16 Nog eentje dan, M17 Open, dicht, M18 Wie draaide de camera's uit?, M19 Stoom, M20 Het beleg van Bourtange, M21 Iedereen heeft een rode auto gezien) krijgen een rustig openingsbeeld van 3,6 seconden (geen pan, alleen te voet), een tussenbeat halverwege (de bewaker die vals meezingt in M13, de schapen op de dijk in M14, Wubbo's fluit en de eend in M17, de printer in M18, de kartonnen kogel in M20) en een nasleep na de beloning (Lammert die "niets heeft gezien", de deurwaarder met zijn leeg gegeten dossier, het mosterdschip midden in de diep). Vijf nieuwe aankleedplannen: de brugwachter met zijn fanfare (M17), de gevel van Wiebelwerk (M18), de overweg bij Zuidhorn (M21), de startlijn van de dijk (M14) en Dijkstra's heliplek met lunchkisten (M12). Alles is alleen beeld; stappen, klok en beloning veranderen niet. **Samen spelen:** lokaal beeld bij wie de stap speelt (de camera alleen voor de hoofdspeler te voet); wie meedoet of later aansluit mist hooguit beeld, niets gaat over het net en niets verandert aan beloning of voortgang (per speler, #429).
- **Wachten in een kring heeft meer te doen (#963):** drie nieuwe wachtspullen: een radio op een kist (de bewaker in de kraankooi van M13 luistert mee), een landkaart op een statief (bij container 4471) en een klaptafel met een kaartspel (de wacht op de noordwal van Bourtange in M20). **Samen spelen:** lokaal beeld bij de speler die de stap draait.
- **Toetsplaatjes in de regelkaarten van akte 3 en 4 (#955):** "Toeter met H", "Instappen met E", "Gas met W", de heli-besturing en de bediening van de stoomtrein tonen nu de toetsplaatjes en volgen een herbinding of het pad. **Samen spelen:** niets, alleen tekst.
- **Bijbanen hebben een begin en een eind (#955):** elke dienst opent met een regel over het vak (taxi: de meter op nul, krantenwijk: mik op de brievenbus met {E}, bus en lijn: op de tijd, rondvaart: touwen los), na elke betaalde klus zegt de klant of passagier iets eigens (verzonnen, komisch en kort), en de dienst eindigt met een slotregel die bij de lijn past, in het eindbord. De reeks is zichtbaar: "reeks 4 (+24%)" achter elke klus en een melding bij 3, 5, 8 en 10 klussen op rij met wat de volgende klus extra betaalt (dezelfde 6% per klus als altijd, maximaal 60%; het loon verandert niet). Voor taxi, bus, lijn, bezorger, krantenwijk, rondvaart, rondvaarttour, verhuizing, vracht en veerdienst. Samen spelen: elke speler draait zijn eigen dienst en ziet zijn eigen begin, praatjes en reeks; een gast met een eigen bijbaan speelt die lokaal, loon en voortgang blijven per speler (#429); er gaat niets over het net.
- **Een slot voor het verhaal (#955):** het proefbeleg (M30) eindigt op de wal bij de Fjord Frituur met een slotfeest (de vrienden van Oma met eierballen, vaandels, een spandoek), een groot beeld na de poort ("Gewonnen. Het voelt verkeerd."), een groot slotakkoord en een nasleep van twee regels; de uitslag van Gronings Ontzet (M26) krijgt een groot beeld, hetzelfde slotakkoord en een nasleep. Alleen beeld en geluid: stappen, volgorde en beloning blijven (opslagen). Samen spelen: een verhaalmissie is van wie het spel opende; een gast kiest bij Meedoen? (J of N), beloning en voortgang per speler; het slotfeest, het grote beeld en de nasleep zijn lokaal beeld en geluid bij elke speler zelf.
- **Menu: Loopbanen als kaarten (#1010, #980):** elke loopbaan is een kaart met pictogram, titel en niveau, een voortgangsbalk naar het volgende niveau, de volgende beloning ("Machinist: +8% loon") en een label Doorgaan of Nu starten. In het detail staat de ene gele hoofdknop (Nu starten, of Doorgaan naar de volgende klus), daaronder de voortgang en drie feiten: eis, wat het nu betaalt en de volgende beloning. De groepskoppen hebben geen tellers meer en zonder voortgang opent het scherm met een uitnodiging. **Samen spelen:** per speler, je eigen profiel.
- **Menu: Spullen als raster (#1013, #980):** je spullen staan als tegels met pictogram, naam en een aantal-badge (×3) in plaats van een lijst met groepskoppen. Bovenaan kies je een soort (Alles, Wapens, Kleding, Voedsel, Upgrades, Thuis, Verzamelingen, met Q en E) en een volgorde (standaard, op naam, op aantal); een lege soort zegt waar je het vindt. Eten kun je weggooien (één stuk of de hele stapel) na de vraag "Weggooien? Dit kan niet terug."; Esc of "Nee, houden" annuleert, en dat is de standaardfocus. Gewicht, sleutels en missie-items bestaan niet in dit spel en staan er dus niet. **Samen spelen:** je eigen voorraad.
- **Menu: Boerderij als veldkaarten, onder Bezit (#1013):** de eigen boerderij heeft een plek naast Spullen en Garage in plaats van onder Doen. Elk veld is een kaart met de stand (kaal, bewerkt, gezaaid, groeit, rijp, geoogst), gewas, volgende stap, de verwachte opbrengst en twee knoppen: Naar veld (zet de route en sluit het menu) en Markeer op kaart. Daaronder de machines met status (klaar, bijna leeg, versleten, huur achter) en een kaart Meer land met de weg naar huren en kopen. Dieren bestaan niet in het spel en het scherm zegt dat. **Samen spelen:** je eigen boerderij.
- **Verkeer: auto's mijden straten waar ze niet tussen de gevels passen (#1047):** een auto neemt geen smalle straat of doorgang meer waar de gevel dichterbij staat dan de halve autobreedte, en geen landpad dat bij een sloot ophoudt; minder schaven langs huizen en minder auto's in het water. Een vastzittende auto verdwijnt niet meer voor je ogen (uit beeld na 25 s, in beeld pas na 90 s).
- **Drukte volgt het tijdstip en het weer:** spits 's ochtends en 's middags met meer auto's in de stad, een rustige avond en een bijna lege nacht, en minder auto's en vooral minder voetgangers in de regen. Samen spelen: verkeer en voetgangers zijn van wie het spel opende en gaan mee in de snapshot; geen nieuw protocol, de regen is die van wie het spel opende.
- **Golf en de boerderij krijgen een eigen kop (#1004):** de borden van discgolf en pitch & putt en de boerderij-HUD dragen een eigen band en stempel: groen met GOLF, geel met BOERDERIJ. Het is een proef van twee; de eigenaar keurt hem voor de rest volgt. Rustig drukwerk zet de stempel recht.
- Beeldregressie per scherm (#994): een script vergelijkt schermen in 1024x600, 1280x720 en 1920x1080 met goedgekeurde beelden en meldt een afwijking boven een drempel (alleen voor de releasegate; nog zonder eerste referenties).
- In de garage worden de plaatjes van wat in beeld staat het eerst getekend, ook als je naar beneden scrolt; "Te koop" blijft geen silhouet staan (#999).
- Het kaartje "Zo werkt de kaart" en de hub van Samen spelen (Waar speel je) staan in de zeefdruk-stijl van de rest van het menu (#1001).
- **Farming: de afnemers van je oogst staan op de kaart:** zodra je een veld of machine hebt, laat de laag Percelen de afnemers zien (blauw vierkant met een A, ook met je veld ver uitgezoomd); klik voor een doel. Je hoeft de aanhanger niet meer te laden om te zien waar je heen moet. Het getal dat opspringt als een klus klaar is blijft zichtbaar als je direct uitstapt. Samen spelen: de velden zijn van wie het spel opende; wie meedoet ziet de afnemers op de eigen kaart en houdt zijn eigen bedrijf, geld en opslag (per speler, #429).
- **Technische info kopiëren:** bij Instellingen › Beeld staat onder Diagnose de knop "Kopieer technische info" (ook op het benchmarkscherm en met Ctrl+Shift+G). Eén blok met je videokaart, de manier waarop die tekent (ANGLE), de schermverversing, de snelheid in rust, wat de stad per beeld kost, de haperingen van de laatste minuut en de stand van de videokaartfuncties. Het blijft op je computer: je plakt het zelf in een bericht.
- **Waarschuwing bij de ingebouwde videokaart:** tekent het spel met de processor of op de ingebouwde videokaart, dan zegt Instellingen › Beeld dat, met een knop Uitleg voor het kiezen van de snelle videokaart in het besturingssysteem.
- **De benchmark toont "fps in het spel":** het gemiddelde zonder de cutscenes, naast het gemiddelde van de hele route en per categorie. Een lage uitkomst wordt eerst één keer opnieuw gemeten (de beste telt) en de eerste seconden na het laden tellen niet mee.
- De kaarten op de HUD (tips, muziek, telefoon en nieuws, prestaties, activiteit) hebben nu allemaal dezelfde lettergroottes: kleine kop, titel, tekst en hulpregel. Een lange nieuws- of telefoontekst wordt niet meer groter gezet.
- Een nieuwsbericht van Kiekdoar op de telefoon staat er nu helemaal op en wordt niet meer midden in de zin afgekapt (de kaart groeit mee tot ongeveer dertig woorden).
- De ondertitel hangt op een laag venster (1024x600) boven de locatiekaart in plaats van erover.
- Toetsplaatjes van Esc, Enter en Spatie in het pauzemenu zijn groter, zodat de letters erin leesbaar zijn.
- In Spullen worden groepskoppen niet meer afgekapt en heeft het zoekveld lucht onder de kop.
- Samen spelen: de grijze knop Spelerslijst rechtsonder is een hint geworden: een kleine chip met het Tab-toetsicoon en Spelers · n, boven de minimap links. Hij staat even volledig in beeld na het aansluiten en bij elke verandering in het aantal spelers, en dimt daarna tot pictogram en aantal. Alleen met de muis vrij (menu, aanraken) of een open lijst is hij klikbaar. De Besturing-lijst noemt de spelerslijst (controller: rechterstick indrukken). Lokaal per speler.
- Samen spelen: het spelersmenu is rustiger en duidelijker. Elke speler heeft een status in woorden met een pictogram: wie het spel opende, verbinding en ping, in de wachtkamer, passief of actief, en bovenaan de versie.
- Samen spelen: Spel starten is pas actief als er minstens twee spelers zijn en niemand is weggevallen, en zegt waarom het uit staat. Na een klik staat er "Spel wordt gestart…" en doet een tweede klik niets.
- Samen spelen: de kamercode staat groot in beeld met een knop die meldt "Gekopieerd"; de uitleg staat in een vouw en de gele hoofdknop heeft een toetshint (Enter).
- Samen spelen: foutmeldingen zeggen in gewone taal wat er mis is en wat je doet (andere versie, kamer vol, verbinden mislukt, verbinding verbroken met Opnieuw verbinden). Een speler eruit zetten vraagt eerst "… eruit zetten?" met Annuleren.
- Samen spelen: de Tab-lijst in het spel is compact (naam, kleur, ping, afstand met richting, klaar), met pictogrammen voor dempen en blokkeren die later werken. Samen-spelen-regel: dit is een weergave; wie het spel opende ziet Overdragen en Eruit zetten, elke speler ziet dezelfde lijst.
- Pauzemenu: Doorgaan staat nu in elk tabblad bovenaan de rail, met een zoekknop ernaast.
- Pauzemenu: typ / (of kies de zoekknop) om een scherm, onderdeel, instelling of actie te vinden, zoals Geluid, Opslaan of Afsluiten. Enter springt erheen en laat de rij even oplichten; zonder woord staat er een beginlijst, ook voor de controller.
- Pauzemenu: Opslaan staat nu ook in het Overzicht, met een melding in beeld.
- Pauzemenu: Spullen toont de groepskoppen helemaal en het zoekveld raakt de titel niet meer; Boerderij herhaalt de volgende klus niet meer en heeft uitleg en legenda in één opklapregel.
- Samen spelen: het zoekvenster werkt alleen in je eigen menu; er gaat niets over het net.
- Pauzemenu: Boerderij heeft een eigen plek in de zijbalk onder Doen ("Begin je boerderij" zolang je nog niet op het land hebt gewerkt). Percelen, Erf, Gewas, Machines, Kasboek en Bank staan als tabs in het scherm zelf, en Spel heeft een regel "Naar mijn boerderij".
- Boerderij: je velden staan als één rustige lijst, met per veld een icoon, de stand, de oppervlakte en de knop "Zet op de kaart".
- Spullen: pictogrammen uit de vaste set, de hoofdactie toont de toets (Enter) en Q en E wisselen tussen Alles, Uitrusting, Thuis en Verzamelingen.
- Loopbanen: de stand staat op één regel en elke loopbaan in de lijst heeft twee regels met het niveau rechts, zonder balk per rij.
- Het laadscherm aan het begin laat alle stappen van het opstarten zien: de balk staat pas vol als het spel echt klaar is, niet meer op 92% terwijl er nog shaders, openingsbeelden en geluid volgen.
- Onder de balk staat "Stap 5 van 7", de streepjes in de balk markeren de stappen, en elke stap zegt in gewone taal wat er gebeurt (onder andere "De shaders worden klaargezet (dit duurt even)" en "Het geluid wordt klaargemaakt").
- Tijdens een lange stap beweegt de balk rustig door, en bij de shaders telt hij de klaar gelinkte programma's mee.
- Het laadscherm bij laden en snel reizen telt zijn stappen ook ("Stap 2 van 4").
- **Eerste kaart zegt één ding (#987):** de eerste uitlegkaart zegt alleen nog je doel; waar je de uitleg uitzet staat op de tweede kaart (Zelf kiezen).
- **Minder quicktime-events (#962):** de fierljep in Bourtange (M20) en de sprong over de wagons (M21) hebben geen naald en geen vak meer: je drukt op spatie voor de volgende stap (of ze lopen vanzelf door) en het gaat altijd goed. De korte timing van de gang in M18 en het loswippen in de modder (M22) blijven. Samen spelen: de druk van een gast telt ook mee.
- **Inpakken bij Willemien speelt binnen (M27):** boeken, servies en de kat pak je nu in haar woonkamer in, met Willemien erbij, in plaats van in de open lucht (#956). Past de kamer niet op die plek, dan speel je buiten zoals eerst. Samen spelen: de missie is van wie het spel opende; wie meedoet ziet de kamer lokaal.

### Verbeterd

- **Meer geluid in de wereld, met bestaande opnames (#988, #353, #358):** in een haven (water bij loodsen en kades, en langs de Eemsdelta) klinkt een verre scheepsbrom en af en toe een scheepshoorn; langs het spoor hoor je soms een treinhoorn in de verte (zachter 's nachts, niet bij onweer); overdag klinkt in een drukke stad het verkeer op afstand. Alle lagen kruisen zacht, ademen een heel klein beetje en starten met een iets andere toonhoogte, zodat een lus niet steeds hetzelfde klinkt. In de flat en in een gesloten auto klinkt het buitengeluid dof; het binnengeluid (kamer, dak, autoregen) blijft.
- **De muziek zakt onder een gesprek:** de scenariomuziek (race, achtervolging, missie, thuis) wordt tot de helft gedempt zolang iemand praat of een ondertitelde scène loopt, zacht in en trager uit; de radio deed dat al. Samen spelen: geluid is lokaal per speler, ieders eigen mix klinkt apart.
- **Spel starten haperde 10 tot 57 s (#1046, eerste deel):** de shaders van de scène (ook die van het filmlicht van een nieuw spel) werden in één blokkerende aanroep gecompileerd; nu in porties van 4 ms met een beeld ertussen, dus de laadbalk loopt echt en de laadtijd is niet meer één lange stilstand. Wat na 12 s nog niet klaar is, compileert tijdens het spel, 2 ms per frame. De eerste 30 s van de opening telt een haperend beeld (> 100 ms) niet mee voor de adaptieve kwaliteit, zodat de renderschaal en de schaduwkaart niet midden in de film wisselen. Gemeten (één meting, nieuw spel): 34,7 naar 31,1 s tot de spelstart en 354 naar 243 frames boven 50 ms in de eerste 60 s; de opening linkt nog ca. 47 eigen programma's bij de eerste draw (volgende stap). Samen spelen: de start is lokaal per speler, dus dit geldt ook voor gasten.
- **Samen spelen: een directe code met een IP-adres wordt niet meer bewaard of getoond (#1011, constitutie 10):** de laatste code van een speler die via "IP-adres (direct)" meedeed, bleef op schijf staan en stond als "de code waar je het laatst mee meedeed" in de hub en in het codeveld. Nu blijft hij alleen in het geheugen van deze sessie (Opnieuw verbinden werkt dus nog), en wat een eerdere versie al bewaarde wordt bij het openen gewist. Een kamercode (zonder adres) blijft bewaard. Samen spelen: dit is lokaal per speler; geen netwerkwijziging.
- **Samen spelen: afkap in de wachtkamer en de hub (#1011):** het wachtwoordveld van de wachtkamer was op een gewoon venster zo smal dat de plaatshouder werd afgekapt; het veld staat nu op een eigen regel als het label te lang is. Op een laag venster (onder 560 px) staat de status-chip van de drie keuzes in de hub onder de titel, zodat "Besloten spelen" niet meer wordt afgebroken.
- **Testbank: een echte vierspelerssessie (#1011):** nieuwe testreeks met vier vensters (wie het spel opende + 3 gasten): spelerslijst met Tab, het Spelers-tabblad, rondlopen, een bijbaan door een gast, een gast die wegvalt en terugkomt. De derde Electron-gast kreeg in de oude suites geen programma en viel meteen weg; dat is gerepareerd. Daarnaast meet het spel na Spel starten welke lange taken en frames de spelopener ophouden (met de scripts erin), zodat het stilstaan van 10 tot 57 seconden een oorzaak krijgt in plaats van een gok.
- **Na een mislukte missie kun je opnieuw beginnen vanuit Overzicht (#985):** het aanbod met Enter verloopt na 40 seconden, maar bij Overzicht staat nu een rij Mislukt met Opnieuw beginnen. Op een telefoon noemt de hint de knop Gebruik in plaats van Enter. Samen spelen: alleen voor wie de missie zelf startte; gasten doen dit lokaal in hun eigen spel.
- **Een detail bij een prestatie zegt wat er ontbreekt (#985):** in plaats van alleen Nog niet behaald staat er onder welke categorie hij valt en of hij in één keer gaat of een tussenstand heeft. Lokaal per speler.
- **Slim laat je geld even zien na het sluiten van het menu (#985):** wie net Overzicht of Spullen bekeek, ziet het saldo nog een paar seconden in beeld, ook zonder transactie. Lokaal per speler.
- **Donkere savekaartjes worden lichter (#985):** een nachtbeeld gaf een zwart kaartje bij je opgeslagen spel; het kaartje wordt nu opgetild tot je kunt zien waar je was.
- **Rustiger beeld in de stad (#804, #937):** het spel decodeert bij het starten alleen nog de korte, vaak gebruikte geluiden (ca. 7 MB in plaats van ca. 100 MB werkgeheugen); lussen van het weer, vliegtuigen en dieren laden pas als je ze nodig hebt, één tegelijk. Zware wegen die het spel zelf moet bouwen krijgen rust tussen twee bouwbeurten, zodat het niet meer meerdere beelden achter elkaar haperkt, en de kaartjes, de HUD van de bijbanen en de boerderij doen niet meer elk beeld werk dat alleen bij een wijziging nodig is
- **Elke toets- en knophint is een icoon:** menuvoetregels, het stopvenster, Doorgaan en Begrepen, de garage, de fotomodus, de Besturing-tabellen, de hulp, de bijbaan- en vliegregels en de hints in de wereld tonen toetsen, pijltjes, de muis en het muiswiel als icoon in plaats van als woord. Met een controller staat overal de knop van jouw controller en die wisselt meteen als je een ander apparaat pakt. De toetsen zijn groter (minstens 26 px in het beeld, 28 px in menu's).
- **De muis heeft dezelfde iconen als de toetsen:** linker- en rechterknop, middelste knop, wiel, bewegen en slepen (zes nieuwe toetsplaatjes).
- **De kamer is echt binnen:** in een binnenstap (het Loket, het kantoor, de woonkamer, de kruitkelder en de andere kamers) staan geen voetgangers, auto's, fietsenstallingen of andere losse spullen meer in de kamer, de camera blijft in de kamer onder het plafond (geen dak of buitenwereld meer in beeld) en de speler staat altijd binnen: past de kamer niet op die plek, dan zoekt het spel de dichtstbijzijnde plek die wel past, en wie in een voertuig zit stapt eerst uit. Samen spelen: het is lokaal bij wie de stap speelt; een gast ziet de kamer van de stap niet, zoals eerst.
- **Rustiger camera in scènes:** hooguit één zichtbare pan per scène (nooit twee achter elkaar); de andere schuivers zijn een bijna-vaste drift. Camera's in een kamer blijven 0,3 m onder het plafond. Dit geldt voor alle scènes (100 van de 115 hadden meer dan één pan).
- **Minder pop-in van bomen, grasvlakken en ramen (#1016):** bomen doven in een korte band vóór hun tekenafstand uit (schermdeurpatroon) in plaats van in één keer te verdwijnen of te verschijnen, en de boomlijst wordt een herbouwstap verder geladen dan getekend. Grasvlakken worden net buiten het zicht alvast klaargezet en pas op hun afstand getoond, auto's blijven iets langer staan op de rand van het zicht en op een drukke machine tekent het spel de raamkozijnen en gevelversiering op grotere afstand (140, 90 en 60 m in plaats van 100, 70 en 45 m).md.
- **Eerste persoon: niet meer door dingen heen kijken:** het near-vlak van de camera is in de eerste persoon (te voet, in een auto en in de helikopter) 0,08 m in plaats van 0,5 m, zodat muren, kozijnen, dashboard en voorruit, armen en wapens vlak bij je ogen niet meer wegvallen. De derde persoon en de luchtbeelden houden hun near.
- **De taxi staat er altijd bij Reis erheen, soms uitgeschakeld met een reden (#1019, #882):** eerst verscheen de taxi alleen vanaf 300 m en soms wel en soms niet. Nu is hij er altijd; kan hij niet, dan staat er waarom: 'Te dichtbij: loop of rij zelf', 'Niet tijdens een achtervolging: wacht tot de politie weg is' (nieuw) of 'Je hebt € x te weinig'. Tabeltest met alle voorwaarden; de kaartkeuze is niet in beeld bekeken. Samen spelen: een gast reist nog steeds niet (bestaande melding).
- **De taxi rijdt niet meer door gebouwen (#1020, #882):** het ritpad wordt gecontroleerd tegen de gebouwvoetafdrukken (ook op de rechterbaan) en zakt zo nodig terug naar een lichtere bocht; ligt je startplek of het doel in een gebouw, dan start en stopt de taxi aan de straatkant. Pure test op nagebouwde straten; gemeten op de echte wereld voor een aantal ritten (zie het issue).
- Een rijdende auto voert je mee: sta je op het dak van een auto, bus of vrachtwagen die rijdt (ook een auto met een NPC-bestuurder), dan ga je mee tot ongeveer 65 km/u, ook door bochten. Een harde rem, een scherpe bocht op snelheid of een te hoge snelheid gooit je eraf, en stap je af dan houd je een deel van de snelheid (#1023).
- Een fiets uit een stalling pakken lukt altijd: een fiets tegen een gevel start buiten het gebouw, een fiets die niet te pakken is geeft de volgende vrije en anders de melding "Deze fiets staat vast, probeer een andere." (#1018).
- Een beschadigde fiets of scooter rijdt trager (hoe meer schade, hoe lager de topsnelheid). Een fiets zonder rijder die een flinke klap krijgt valt om en ligt op de grond tot je hem met E rechtzet (#1018).
- Laden zet je terug waar je opsloeg: sloeg je ergens in de provincie op, dan sta je na het laden daar weer en niet meer buiten je flat. Sloeg je bij je flat op, dan begin je nog steeds in de flat (#984).
- Hooibalen op de erven van boerderijen: je klimt er nu ook op (en staat erop zonder eraf geduwd te worden), net als op de balen in de velden (#959).
- Bourtange: vijf waterstukken van het vaarnet die op droge wal en weg lagen (bij de vesting) zijn weggehaald, zodat de wal daar niet meer onder water staat (#953).
- **Politie op de minikaart is uitgelegd:** zodra er politie in beeld is, staat linksboven op de minikaart een label met een schild en het aantal eenheden, en een ster met je gezochtniveau (bijvoorbeeld 3/5). Houd de aanwijzer erop voor de uitleg. De tekst is minstens 13 px.
- **Kaart ontdekken (nog niet in beeld gezien, #990):** een snelle auto of een vliegtuig sloeg smalle buurten over omdat de tracker maar één keer per seconde keek; nu telt elke buurt langs de route mee (een sprong door reizen of laden telt alleen het eindpunt). Een nieuwe woonplaats of gemeente op je kaart krijgt één rustige melding met de teller ("x van y buurten verkend"); de zachte onthulling op de kaart zelf was er al. Veroverd gebied is lichtgroen.
- **Nieuwsmelding wordt niet meer afgekapt (nog niet in beeld gezien, #1012):** een lange Kiekdoar-melding (zoals Kiezelweek) breekt op de kaart af op de breedte, een lange kop houdt zes regels in plaats van vier, en de telefoon (Overig) bewaart nu de volle tekst in plaats van de ingekorte kaart.
- **Samen spelen: opnieuw verbinden als een ander het spel overneemt (#983, #982):** een gast die bij de speler aansluit die het spel overneemt (na overdragen of overname) bewaart de kamer van die speler als laatste code. Valt hij daarna even weg, dan kan hij met Opnieuw verbinden weer bij dezelfde sessie, ook als hij oorspronkelijk via de openbare lijst binnenkwam. Samen spelen: geldt voor iedere gast; de wereld blijft van wie het spel opende, beloning en voortgang per speler, zelfde plek terug binnen 2 minuten. Getest met pure coöptests; niet over echt internet geprobeerd.
- Stations (o.a. Veendam) zien er niet meer uit als een kerk: een laag stationsgebouw met plat dak, luifel en een klokpaal in plaats van een puntdak met zadeldaktoren (#1026).
- De wereld heeft een stap gezet richting het designsysteem, subtiel: gevels, straatstenen en stoepen een warmere papiertoon, gras en bomen gedempter en consistenter richting bordgroen, het water een rustiger inktblauwgroen en bijna zwart wordt inkt. Wegen, stoepen en gevaren houden hun contrast en herkenbare plekken blijven herkenbaar. Het verschil tussen oud en volledig is te vergelijken met de standen in Instellingen.

### Sneller

- **Soepeler streamen: één tijdbudget voor al het laadwerk (#1016, #1052, #1008):** tegels, gebouwen, wegen, water, gras, de verre laag en voertuigen en voetgangers vroegen elk hun eigen tijd per frame en wisten niets van elkaar. Nu is er één emmer die met de frametijd meebeweegt (hoogstens 4 ms per frame, bij een sprong of als er dichtbij nog detail ontbreekt meer, bij een trage frame bijna niets): een stuk werk dat te duur is voor zijn beurt mag af, maar de volgende frames krijgen dan minder, en niets blijft ooit uitgehongerd. Werk dat de speler nu nodig heeft (een faciliteit dichtbij, een lopende activiteit, een herstel) is urgent en wordt niet meer vastgehouden door een film of cutscene. Taxi- en treinritten vragen de tegels langs de hele route vooraf aan.
- **Ramen en kozijnen komen niet meer pas laat (#1016):** een gebouw dat nog op zijn bouwbeurt of het linken van zijn shaders wacht, trekt de ring met detail niet meer naar zich toe: tot 24 wachtende gebouwen blijven even als kale massa staan terwijl hun buren al ramen hebben. De ring krimpt direct maar groeit pas na een stille poos terug (geen geflikker), de kozijnen doven zacht uit in plaats van op één afstand te springen (met verminderde beweging een harde rand) en schakelen met hysterese. Bij hoge snelheid zijn de kozijnen korter in beeld en bouwt de verre laag in de rijrichting eerder. Gras en verre tegels blijven na het verdwijnen nog een paar seconden staan, zodat heen en weer lopen niets opnieuw bouwt.
- **Duivenspot en technische info lezen niet meer elk beeld (review 21-11):** de spotopdracht vraagt de maten van de HUD en de kleuren nog maar een paar keer per seconde (minder haperingen met de volle HUD), en de geheugenmeting loopt elke 5 s in plaats van elk beeld.
- **Kleiner pakket (#1066):** het installatiepakket neemt alleen nog de taalbestanden van de spelvenster-software voor Nederlands en Engels mee (55 bestanden, 49 MB uitgepakt, werden nooit gebruikt).
- **Minder geheugen bij lange ritten (#1066):** de wijkindeling per plek (bewoningsprofiel van het verkeer en de fotomodus) houdt een grens van 8.192 plekken aan in plaats van door te groeien met elke gereden kilometer.
- **Dode code opgeruimd (#1066):** 121 ongebruikte exports weg of intern gemaakt; de drempel van de dode-code-controle gaat van 221 naar 119.
- **Geen haperingen meer van seconden door tegelwerk op de achtergrond (#1052):** de plaatsing van garages, cafés, winkels, kits, de koeminigame, padel en de dorpjes in de Ommelanden werkte tientallen tot 187 tegels in één klap af, midden in het beeld (4 tot 6 s stilstand in de eerste minuut). Dat werk heeft nu de laagste prioriteit, gaat per frame in 3 ms en wacht tijdens de benchmark, een film of een cutscene; de tegels om je heen gaan voor. In de benchmark op Hoog komen de eerste vier scenes van 26 naar 35 fps (opwarmfase; 0.54: 35), gemiddeld 45,5 naar 48,9 fps, met minder geheugen.
- **Minder geheugen (#1040):** de geluiden van het weer, vliegtuig en dieren worden na vijf minuten ongebruikt (of boven 48 MB samen) weer losgelaten en komen terug als je ze weer hoort; het spel laat tegels buiten het beeld eerder los en houdt minder tegels vast bij een lange rit; de borden van de bussen en de dorpen onthouden niet meer onbeperkt. Bewezen met pure tests (geheugengrenzen en terugladen);
- **Korter laden bij een nieuw spel (#1040):** het laadscherm wachtte bij de stap Geluid steeds de volle vijf seconden, ook als de korte geluiden al klaarstonden; nu stopt het zodra ze geladen zijn. De filmlicht-shaders krijgen hoogstens 6 in plaats van 12 seconden; wat dan nog niet gelinkt is, linkt tijdens de eerste beelden.
- **Geheugen in de technische info (#1040):** Ctrl+Shift+G toont nu ook de heap (nu, piek, bodem en trend per minuut), de geladen tegels, de gedecodeerde geluiden en het aantal texturen en geometrieën, zodat je een hoog geheugengebruik met cijfers kunt melden.
- **Minder drawcalls in de stad (#1039, GPU-kant):** duiven en meeuwen waren 31 aparte meshes per vogel en bij een voerplek ruim honderd drawcalls; ze zijn nu 11 (één per bewegende groep, poses ongewijzigd). De paaltjes en masten van de perrons zijn één InstancedMesh in plaats van een mesh per stuk (ruim 50 drawcalls bij een station). De detailring van Ultra gaat van 190 naar 170 m: een vijfde minder losse gebouwen, wegen en gevels; de verre laag neemt het over. Hoog (zichtafstand kort) gebruikt een schaduwkaart van 2048 in plaats van 4096 (dezelfde 3,1 cm per texel, 50 MB minder, een kwart van de texels); alleen Ultra houdt 4096.
- **Videokaart-schakelaars (#1039):** het spel negeert de blokkadelijst van Chromium (een nieuwe videokaart of een nieuw stuurprogramma viel daardoor terug op software) en zet de vensterbedekkingscontrole uit. ANGLE/D3D11 en vsync blijven zoals ze waren. Een schakelaar voor ontwikkelaars zet het uit;
- **Benchmarkadvies voor snelle videokaarten op een 60 Hz-scherm (#1039):** een vergrendelde 60 fps met alle beelden op tijd telt nu als ruimte, zodat het advies een hogere stand voorstelt. Eerder haalde het gemiddelde nooit 75 fps op zo'n scherm en kreeg een snelle GPU nooit een hoger advies.
- **Minder haperen tijdens het lopen en rijden (CPU-profiel):** de routegraaf en de wegen- en verkeersindex worden na elke nieuwe tegel opnieuw opgebouwd; die herbouw is nu goedkoper (gebouwtoets zonder kopieën, knooppunten als getal), en het gras gooit niet meer al zijn stukken weg zodra een tegel met groen binnenkomt.
- **Geen halve-seconde-haperingen meer bij een nieuwe tegel (#1042):** de wegenindex voor wegdek, verkeerslichten en verkeer staat nu één keer in het geheugen en past zich per tegel aan (alleen de wegen van de tegel erbij of eraf) in plaats van vijf keer over alle wegen opnieuw. Ook het gras werkt alleen de stukken bij waar groen bijkomt, en de route onthoudt per weg of hij door een gebouw gaat. Op de echte tegels: een tegelwissel kost voor deze indexen 0,4 ms in plaats van ongeveer 270 ms (uitschieters 800 ms), en er gaat ongeveer 85 MB aan indexgeheugen af. Gemeten met node-benchmarks en pure tests; nog niet in het spel gemeten of in beeld bekeken ().

### Opgelost

- **Geheugenlekken en stabiliteit (#1065, nog niet in een echt spel gemeten):** een padelwedstrijd, een Fierljep-duel, een minigolfbaan-wissel, een politiehelikopter, de missiemarker en de haltebordjes van een OV-rit gaven hun geometrie niet meer terug; een lange sessie liep daardoor langzaam vol. Het uitzonderlijke geval dat een gebouw dat nog getekend werd zijn geometrie kwijtraakte (en daarna blijvend in het geheugen bleef) is er ook uit. Eén fout in een systeem (een auto met een rare waarde, een missie) legt het beeld niet meer stil: de rest van het beeld, de kaart en de vastloop-bewaking lopen door. Auto's en voetgangers met een ongeldige positie worden opgeruimd, live bussen blijven na een fout opvragen, en de Samen-spelen-poort gaat dicht als het venster zich herstelt.
- **Plaatsing wacht op voltooide tegels en vensters delen één budget (#1052, code-review):** Een tegel telt pas als geladen als zijn rijen in de kaart zitten (padel, dorpsuitjes, spotcheck en teleports konden op een half gevulde kaart plaatsen); de M13-verschuiving beslist alleen als alle tegels rond het plan klaar zijn en over de hele zoekstraal, zodat een gast die later laadt hetzelfde kiest als de host; alle plaatsingsvensters delen één pomp (vijf vensters kostten 15 ms per frame); poorten die op een lege tegelwachtrij wachtten (straatmeubilair, verkeerslichten, voetgangersroutes, plekken) kijken nu ook naar de achtergrondwachtrij en bouwen hoogstens eens per twee seconden; de gebouwlijst voor de routing en de wachttijd voor zware wegen zijn begrensd (wegen blijven bij de speler niet weg).
- **Reviewfixes 21-11 (Opgelost):** Opnieuw beginnen in Overzicht blijft staan zolang de laatste missie nog open staat (alleen de Enter-hint verloopt na 40 seconden) en wacht tot een bijbaan, activiteit of filmpje klaar is. Een binnenkamer die tot 48 m is verschoven, telt de hold-stap mee (Inpakken kon blijven hangen). Op Makkelijk is de goede tag niet meer strenger dan op Normaal. Spullen markeert de gekozen tegel weer goed voor schermlezers. De uitleg van de light sims tekent opnieuw na een wissel van Uitleg met iconen of een herbonden toets. Boerderij-veldknoppen noemen hun veld. Technische info houdt de Tab-toets binnen het venster, geeft de focus terug en overschrijft je klembord niet meer zelf. De duivenmodus krimpt zijn kaarten mee bij Grootte interface 1,2 tot 1,5. Tekst in het minigamebord en de loopbaanknop is 13 px. De instellingstekst bij Live bussen zegt eerlijk dat de bron alleen ziet dat er een verzoek komt.
- **Reviewfixes 21-11, Samen spelen (Opgelost):** bij de penaltyserie en het Pannenkoekenschip kan een gast geen onmogelijk aantal punten meer melden: de uitslag klemt op het maximum (penalty: 5 doelpunten; pannenkoek: wat in de verstreken tijd kan). Bij Fatbikes ontwijken krijgt een geraakte gast zijn eigen melding, en wie het spel opende ziet die niet meer als de zijne (de gast loopt na twee keer geraakt zelf terug; hij wordt niet verplaatst). Het klantpraatje van een bijbaan van een gast verschijnt niet meer op het scherm van wie het spel opende. Namen van medespelers in het bord worden veilig getoond.
- **Samen spelen: wie meedoet aan de baan van een gast hoort het einde ook (#1011, gevonden in vier echte vensters):** het einde van een bijbaan van een gast ging alleen naar de gast die hem startte. De anderen die J zeiden bleven "meedoen" en konden daarna hun eigen baan niet meer starten. Nu hoort iedereen die meedeed het einde. Beloning per speler en de lege baanstrook van wie het spel opende zijn in echte vensters bevestigd (krantenwijk 150, bezorger 200 voor alle drie de gasten, wie het spel opende en geen J zei niets).
- **Reddingsvlucht: een haperende afsluiting laat de heli-missie niet meer wachten (review 21-11):** ruimt het einde van de vlucht ergens iets op dat misgaat, dan krijgt de missie het resultaat toch en loopt het verhaal door.
- **Technische info (Ctrl+Shift+G): geen klembord meer na sluiten (review 21-11):** sluit je het venster tijdens het meten, of open je het twee keer, dan overschrijft een late meting je klembord niet meer.
- **Verkeer: water dat later komt telt mee voor de wegtoets (review 21-11):** een weg die pas na het laden van een watertegel door een sloot blijkt te lopen, wordt door auto's gemeden.
- **Geen stadswijk meer buiten de stad (#1077):** het spel zei soms dat je in Paddepoel-Noord (of een andere stadswijk) kwam, terwijl je in Winsum, op de A7 of bij de Eemshaven stond. De naam linksonder, de kaart Nieuwe buurt, de praatjes van Tammo en Rikus, de savekaart en Te doen kiezen nu alleen een wijk waar je echt in staat; buiten de stad is dat het dorp of Ommeland. Samen spelen: lokaal per speler.
- **Ramen met een nepinterieur verliezen hun kamer niet meer op afstand in de eerste persoon (#1076):** met het nieuwe near van 0,08 m (#1024) werd de dieptebuffer zes keer grover en won de kozijnplaat vanaf ~80 m van het glas, waardoor het raam de kozijnkleur toonde of flikkerde. Het glas wint nu van zijn kozijn op elke afstand en de dwarsbalken liggen 2,5 cm voor het glas. Nog niet in beeld gezien (3 gevels, dag en nacht, dichtbij en ver, 1280x720 en 1920x1080).
- **Witte ruis die kon blijven hangen (#1084, melding eigenaar 21-11):** een fout in één geluidsonderdeel (bijvoorbeeld een ongeldige waarde in de bandenpiep) hield alle onderdelen erna op hun laatste stand, zodat een wind-, regen- of schuurbed nooit meer uitging. Elk onderdeel wordt nu apart bijgewerkt; een ongeldige waarde in een geluidsbed of een ruisklank wordt afgevangen; en een doorlopende ruisstem (helikopter, schuren, banden, rommel) die uit hoort te staan maar open blijft, wordt na een paar seconden dichtgezet. De technische info (Ctrl+Shift+G) telt nu de levende ruislussen en meldt ruis die bleef hangen. Niets beluisterd. Een luisterpaneel van de verdachte opnames ligt klaar voor de eigenaar.
- **Geen foutmelding meer "idx.inWater is not a function" (#1089):** de index van een gestroomde waterrij werd bewaard onder dezelfde naam als het bouwnummer van die rij; een rij met nummer 1 of hoger gaf dat getal terug als index en de kade-, wegen- of vaarroutecode brak daarop (zichtbaar tijdens de openingsfilm van de webversie). De index heeft nu een eigen naam, de vaarroutes en Samen-uitnodigingen slaan een ontbrekende index over in plaats van te falen, en een regressietest dekt het. Nog niet in beeld gezien.
- **Geen verzonnen randen meer om akkers en weilanden; heg, hek, boomrij en sloot komen alleen nog van de kaart (#1092):** de heggen, draadhekken, palen, poorten, bermen, biezen en rijen bomen langs perceelgrenzen die het spel zelf bedacht zijn verwijderd (33.315 stuks in 24 steekproefkilometers, met 31.324 loopmuren die voertuigen toch negeerden). Een rand staat er alleen nog waar de kaart een heg, een hek, een boomrij of een sloot heeft; die hebben nu overal dezelfde hoogte, kleur en botsing (heg vast, hek dun en breekbaar, boom met stam, sloot is echt water waar een auto niet overheen komt). Ook de heggen om parken en grasvlakken en de rietkragen langs geschilderde percelen zijn weg. Samen spelen: de randen komen uit de wereldgegevens en zijn voor iedereen gelijk. Nog niet in beeld bekeken.
- **Kaart, de uitleg de eerste keer (#1088):** 'Zo werkt de kaart' is een compacte kaart van 460 px met tekst van 15 px en vier genummerde rijen: zoeken, Lagen, een plek aanklikken en de toetsen (Q en E: onderdeel, M of Esc: sluiten) als echte toetskappen in de zin. De rijen 1 en 2 hebben een ring met cijfer op het zoekveld en de knop Lagen. Het Lagen-paneel blijft dicht en de kaart is rustig gedimd zolang de uitleg openstaat. Begrepen is de enige knop, met de Enter-toets ernaast (geen icoon in de knop); Meer uitleg klapt uit op 15 px en de hulplink staat onderaan. De rijen van elke eerste-keer-uitleg beginnen nu onder elkaar. In Samen spelen is dit per apparaat; wie de uitleg al zag, ziet hem niet opnieuw.
- **Kaart, Reis erheen als eigen venster (#1088):** de plekkaart wordt niet meer groter. Reis erheen opent een popup met de keuzes (kosten, duur, aanbevolen), Reis nu (Enter) en Terug (Esc, ook B). Kan het niet, dan staat de reden erin (te weinig geld, geen verbinding, of in Samen spelen alleen in je eigen spel). De focus blijft in het venster; pijltjes lopen langs de keuzes.
- De Koe van Ome Jan (Ommeland): de uitdaging liep vast bij het neerzetten van het bord bij de schuur van Durk en Douwe en startte daardoor niet. Het bord staat er nu en de uitdaging begint weer.
- De terugkeerscène (een korte scène in de keuken na het laden) wacht nu ook tot een activiteit of minigame klaar is, in plaats van er midden in te beginnen.
- **Boten liggen en varen alleen waar dat logisch is (#1083):** geen boot meer op een sloot, vijver of smal grachtje en niet meer midden in een polderkanaaltje. Een boot staat aan een kade, steiger of haven, of op bevaarbaar water (het vaarnet of een breed meer) met genoeg breedte voor zijn soort: een sloep minstens 4 m, een rondvaartboot 9 m, een binnenvaartschip 24 m. De sierbootjes op de polderslootjes zijn weg, een bijbaan- of missieboot schuift zo nodig naar de dichtstbijzijnde steiger of vaargeul en Reis nu met boot kiest eerst een haven of vaarweg. Samen spelen: de wereld van wie het spel opende bepaalt de plekken, dus iedereen ziet dezelfde boten.
- **Samen spelen: het wachtscherm Verbinding weg toont op aanraking niet meer "Kies" op de gele knop (#1011):** de regel die de Enter-toetshint op aanraking verbergt, raakte het wachtscherm niet (dat is een andere klasse dan de regel noemde). Nu verdwijnt de hint ook daar.
- **Testbank: bijbaan, hostwissel en de eigenaar van het spel die hard wegvalt in vier echte vensters (#982, #983, #1011):** nieuwe testreeksen voor bijbaan, overdracht (route kamer, nep-tracker) en overname (die is rood: de eigenaar van het spel die hard wegvalt splitst de groep, #1059), met controle op de beloning per speler, de rollen na de wissel, dubbele spelers, geld en een directe code in de opslag.
- **Duivenmodus: kaarten, naamplaten en toetsuitleg liggen niet meer over elkaar (#1053):** de opdrachtkaart staat in één stapel, de richtingspijl blijft in een vrije band (nooit meer over het paneel linksboven), de naamplaten vallen weg als ze elkaar of een kaart raken (alleen het dichtstbijzijnde doel is groot, hooguit drie tegelijk), de prestatiekaart, de missiekaart en de nieuwsregel delen één plek links onder het paneel (de prestatiekaart gaat voor), de ondertitel zakt boven de toetsbalk en de toetsbalk staat rechts van de plaatsnaam. De toetsen staan nog maar op één plek: de balk onderaan (de uitlegkaart "Je bent de duif" en de toetsen in de missietekst zijn weg). Vaste zones, getest bij 1280x720 en 1920x1080. Samen spelen: lokaal beeld, niets verandert voor een gast.
- **Heli-ronde: de missiekaart ligt niet meer onder het paneel (#1058):** de missiekaart staat onder het paneel linksboven, op dezelfde plek als in de duivenmodus.
- **Kaart: de kaart "Reis erheen" is niet meer boven afgesneden (#1054):** de kaart past binnen het scherm, scrolt als hij te hoog is en dekt de knop Lagen niet meer.
- **Loopbanen: de knop Nu starten blijft in beeld en het vinkje ligt niet meer over de pill (#1055):** de hoofdactie blijft onderaan het detail staan terwijl je scrolt; het vinkje van de gekozen rij staat rechtsonder.
- **Penaltyserie: de kop toont weer "0 van 5" (#1056):** de stappen (Richten, Schieten, Uitkomst) staan onder de waarde in plaats van ernaast; dat geldt voor alle light-sim-strookjes.
- **Usquert: de zwarte zuilen (#1057):** de zuilen bleken de binnenkant van de kerkkit van de Petrus en Pauluskerk: de QA-plek stond precies in het midden van de kit. De QA-plek staat nu 45 m ernaast; een hoogtetag buiten 1 tot 150 m (bijvoorbeeld "3300") geeft een kit geen toren van kilometers meer. Niet in het spel zelf nagelopen of een speler het midden van een kerk kan bereiken.
- **Menu: Verhaal toont geen getal meer in de rail, Spel heeft geen losse kop meer rechtsboven, het Samen-spelen-kader scrolt zichtbaar (beeldronde 21-11):** alleen het bolletje bij nieuw; de herhaalde titel "Spel" en de ondertitel zijn weg; de scrollbalk in het zeefdruk-menu is niet meer crème op crème.
- **De toets in de uitleg van een light sim ontbrak (beeldronde 21-11):** bij de penaltyserie stond "Houd, laat los bij het streepje" zonder toetsplaatje: een uitlegstap met een pictogram en een toets in de tekst haalde de toets uit de tekst maar toonde hem nergens. De toets is nu het grote beeld van de stap (zoals het onderdeel bedoeld is); alle light sims met één of twee toetsen in een uitlegregel profiteren mee.
- **Een toets in de tip op het laadscherm staat weer op de regel (beeldronde 21-11):** een tip als "{V} wisselt tijdens het rijden tussen filmcamera's" kreeg de kopstijl van "Wist je dat" (kleine vette hoofdletters) en het toetsplaatje hing onder de tekst; de kopstijl geldt nu alleen voor het kopje. In de uitleg van een light sim staat ook geen losse spatie meer voor de komma na het weghalen van een toets.
- **Schuurtjes op de weg, gebouwen in water en bomen in water of in een huis verdwijnen bij het laden van de tegel (#1045):** een ongenoemd klein gebouw (tot 150 m2) waarvan het midden op een rijbaan ligt, een ongenoemd gebouw in water en een boom in water of in een gebouw worden bij het laden van de tegel weggelaten (geen beeld, geen botsing, ook niet in de verre laag); grote en benoemde gebouwen blijven. Op de echte tegels zijn dat 128 van de 146 gebouwen op een weg en 5 van de 7 in water; de rest is groot of benoemd (de poort- of tunnelpanden en Gemaal Rozema). Een herbouw is hiervoor niet nodig. Nog niet in beeld bekeken.
- **Korte verhoogde brugdekken hangen niet meer zonder pijler (#919):** een brugdek van minder dan 24 m boven 2,2 m kreeg zijn eerste pijler pas op 12 m en dus soms geen; nu staat hij in het midden. Een nieuwe test loopt alle 146 verhoogde dekken van de provincie langs (steun tot bij de grond, geen doorzichtig of dieptewrite-loos materiaal); de brugaudit telt per weg en splitst vlak (onschuldig, dek op de grond) van verhoogd. Nog niet in beeld bekeken.
- **Overal toetsplaatjes in plaats van losse letters (Kist Kees en daarbuiten):** in het vliegtuig, de vliegles, de helikopter, de trein, de bus, de boerderij, de zwem- en klimbanen, de duif, Samen spelen, het pauzemenu en de winkels stond nog "met E", "A en D", "W vooruit" of "rechtermuisknop" als gewone tekst. Dat zijn nu toetsplaatjes en muisiconen die meebewegen met herbinden en met de controller. Ook de ingesproken regels ("Spatie omhoog, W vooruit, A/D draaien") tonen hun toetsen als icoon in de ondertitel; de clip zelf blijft ongewijzigd.
- **Missiestarts niet meer in water, gevel of weg (#1035):** de zes grensgevallen van de missieprop-audit zijn naar de dichtstbijzijnde vrije plek geschoven (1 tot 8 m): de sloep-start van Open, dicht stond in het water, de start van Wie draaide de camera's uit? in de gevel, Stoom, Inpakken en Terug op de weg en de finish van De dijk in het sluiswater. De audit op de echte wereld meldt nu nul grensgevallen. **Samen spelen:** niets, dezelfde plek voor iedereen.
- **Geluid tikt minder (#1021):** losse klanken krijgen een snelle fade in en uit (4 en 8 ms) tegen tikken bij het begin en einde, en elke categorie (voetstappen, dieren, deuren, stings) heeft een eigen stemlimiet, zodat een menigte stappen of een zwerm dieren de stemmen van een knal niet opeet. Na een tabwissel start het geluid zacht op in plaats van met een stoot.
- **Wereldaudit 21-11: props en gebouwen over de hele provincie (#1044):** één audit telt wat er op een rijbaan, op het spoor, in water of in een gebouw staat, in de tegels en in de kits; hij draait mee in de zware testronde met drempels die alleen kunnen dalen.
- **Geen masten, zuilen en perrondelen meer op de weg, het spoor of in een huis (#1044):** alle streekplekken, niet alleen de parken, gaan door de tegelkaart (247 onderdelen op de weg, 671 in een gebouw en 354 op het spoor vielen er voorheen niet af).
- **Havens, jachthavens en pieren aan water (#1044):** een kade, kraan, loods of pier ver van het water (1.972 onderdelen) valt weg, net als onderdelen op een weg of in een gebouw (126 en 57); de cel wordt opnieuw gebouwd als er tegels bij komen.
- **Stations naast het spoor in plaats van erover (#1044):** 20 van de 21 stations zonder eigen omtrek stonden met een willekeurige hoek midden op het spoor. Het gebouw staat nu evenwijdig aan het spoor, ernaast, met de perronzijde naar de sporen; een station dat de tegels al tekenen krijgt geen tweede.
- Straatmeubilair (bankje, lantaarn) staat niet meer op het spoor.
- Uit het water klimmen: wie na het klimmen de richting van het water vasthoudt, wisselt niet meer seconden lang tussen klimmen en weer te water vallen; de waterkant staat na het klimmen even dicht (0,7 s).
- Luifels (perronkappen): twee luifels met dezelfde omtrek of op dezelfde hoogte bij een tegelgrens flikkeren niet meer tegen elkaar.
- **Minder glitches en ruis in het geluid (melding Nikky):** het geluid krijgt een snelle limiter als laatste schakel, zodat opgetelde geluiden (muziek, sirenes, schoten) niet meer hard knippen. De ruisbedden van de stad, regen en krekels hebben geen gelijkspanning meer (geen bonk bij het in- of uitfaden), en een ongeldige waarde in een geluidsregeling kan de rest van het beeld niet meer overslaan.
- **Het spel merkt geluidsonderbrekingen op:** het telt hoe vaak de uitvoer even stilvalt. Had de vorige sessie er veel, dan kiest het spel nu een ruimere geluidsbuffer (iets later geluid, geen gaten). Het blok Geluid met de stand van het geluid komt in de technische info; een schakelaar voor ontwikkelaars zet de limiter uit voor een vergelijking.
- **Het benchmarkscherm leek niet te klikken:** de muisaanwijzer was op het resultaatscherm onzichtbaar. Hij staat er nu weer, en de knoppen werken zoals bedoeld.
- **Het benchmarkadvies noemde Ultra "Hoog":** het advies sprak van "Hoog" en paste daarmee de stand Ultra toe, de zwaarste. Het advies kent nu dezelfde vier standen als de knoppen (Laag, Midden, Hoog, Ultra), stapt pas naar Ultra met veel ruimte en legt uit dat Ultra onder 60 fps een zware stand is.
- **Geen stellig advies na een drukke meting:** bij zeer lange beelden (de pc was druk) vraagt de benchmark om opnieuw te meten in plaats van een stand aan te raden.
- **Nieuwe videokaarten:** de nieuwe losse kaarten van de Arc B-serie worden als sterk herkend.
- **Samen spelen: een bijbaan van een medespeler stoort jouw scherm niet meer.** Rijdt, vaart of bezorgt een medespeler in jouw spel, dan blijven jouw lichte strook onderin en je uitlegvlag ongemoeid.
- **Samen spelen: geen spookvelden meer na afloop.** Zodra een sessie voorbij is, verdwijnen de velden van de ander uit jouw wereld.
- **De kruitkelder van Bourtange (M20) bouwt nu ook tussen de huizen:** de kamer werd afgekeurd als er een gebouw in de voetafdruk stond, en dan speelden de drie deurstappen toch buiten.
- **De bietenoogst bij Hoogkerk (A1) wijst nu naar Hoogkerk:** de marker liep eerst naar een tijdelijke plek in de stad, waar geen akker is, zodat de klus nooit startte. Nu rijd je naar de suikerhal, laden de tegels en komt het startpunt daar.
- **De duivenmissie "Kieken van boven" is nu in de wereld te volgen:** bij elk ding dat je moet spotten staat een gele lichtkolom met een naamplaat en de afstand, op de grond ligt de zone waarin je moet hangen, en boven het gebouw staat de naam ("Het Groninger Museum", "De Martinitoren"). Bovenin staat een kaart met "Gespot 2 van 6", het dichtstbijzijnde doel met afstand en richting in woorden, en een balk terwijl je erboven hangt. Een pijl aan de rand van het scherm wijst erheen. De eerste vlucht begint met een korte uitleg met toetsplaatjes. Een gespot ding krijgt een ring om de duif, een flits van de kolom en een belletje, en na het laatste ding is er een eindmoment. De duif-opdracht is van de speler die het spel opende; wie meedoet ziet de duif vliegen. De toetsen onderin beeld zijn nu toetsplaatjes, en "Fluit een duif" zegt dat je zelf als duif vliegt.
- Fatbikes ontwijken: de routelijn en de marker wijzen nu eerst naar de Ebbingebrug en dan naar Oma Trijntje, dus de route die het spel voorstelt loopt door de fatbikes in plaats van er omheen.
- Plaatsnaamborden en wegwijzers zijn niet meer onverwoestbaar: vanaf ongeveer 13 km/u rijd je ze omver (de paal klapt om met een metalen tik, kleine schade die met de snelheid meegroeit); langzamer stop je er gewoon tegen. Een omgevallen bord is ook omver bij je medespelers (bestaande kapotmelding) en komt na een tijd en afstand terug, zoals een kapotte bank. Ook een omgereden bank, prullenbak of fietsenrek verdwijnt nu uit het beeld in plaats van als spookobject te blijven staan.
- Pauzemenu: de groepskoppen in de zijbalk (Doen, Bezit, Voortgang, Systeem) tonen geen aantallen meer; alleen een melding laat nog een badge zien.
- In een vliegtuig (en helikopter of als duif) loopt de route nu als een rechte lijn door de lucht naar het doel, niet meer langs de wegen: een zachte gele lijn met chevrons vanaf de neus, een kolom en ring op het doel en een pijl omhoog of omlaag als je moet stijgen of dalen. De navigatiekaart zegt "Rechtdoor naar ..." of "Draai naar rechts", met koers, links of rechts voor je, afstand, tijd en hoogteadvies; de minimap toont de rechte lijn; je krijgt een melding bij aankomst; bij landen en uitstappen is de wegroute er meteen weer. Iedere speler ziet de eigen lijn.
- De gele routelijn in de wereld verdwijnt niet meer ineens terwijl de minimap de route nog toont: een strook die helemaal van de verharding af ligt (route over gras, wegen nog niet geladen) kreeg overal doorzichtigheid 0 en krijgt nu een bodem; een mislukte bouw liet een lege strook staan tot je 2 m verder was en wordt nu na een seconde opnieuw geprobeerd; en een waakhond controleert een paar keer per seconde of de lijn bestaat, in de scene staat, zichtbaar is en op de grond ligt, herstelt hem anders en telt de herstelacties.
- De kaart en de minikaart staan nu ook met het land in de nieuwe kleuren: glasgroen land, bordgroen voor parken en bos, een rustig blauw voor water, crème wegen en papieren gebouwen. De markers (diensten, winkels, politie, vervoer) gebruiken vijf kleurrollen met een crème rand; geel blijft voor je doel en je route. De oude kaartplaat wordt bij het laden herkleurd, dus er is geen nieuwe wereld nodig.
- Je kunt Zo werkt de kaart altijd sluiten: met Begrepen, Enter, Escape (of B op de controller) of door ernaast te klikken, en hij komt niet terug na heropenen.
- **Een sloot houdt de auto tegen:** een auto die er te snel overheen reed, kwam er soms zonder rem overheen. De auto wordt nu over het hele stuk dat hij reed, en over zijn hele breedte, getoetst. Een sloot ingaan of oversteken remt hard af (tot kruiptempo, met een plons) en dat geldt voor iedereen gelijk, ook bij Samen spelen. Een brug of weg over de sloot blijft gewoon droog.
- **Slootranden minder kartelig:** het gat dat een sloot of beek in de grond maakt volgt de oever nu op een meter nauwkeurig in plaats van op 2,5 m (tot 3,3 m breed voor een sloot van 1,5 m, was tot 5 m). Een bestaand gebakken terrein wordt daarvoor opnieuw gebouwd.
- **Geen flits meer als het beeld even wegvalt:** valt de beeldkaart even uit (stuurprogramma-reset, geheugendruk), dan kleurt het scherm rustig donker in plaats van wit. Er verschijnt een korte melding, het beeld komt terug met een kijkafstand die in een paar seconden groeit, en de lucht- en schaduwkaart worden opnieuw gemaakt. Een kwaliteitswissel midden in het spel krijgt dezelfde zachte overgang.
- **Technische beeldinfo (Ctrl+Shift+G):** laat zien hoe vaak het beeld wegviel, hoe lang geleden de wereld voor het laatst opnieuw is opgebouwd en waarom. Dezelfde regels staan bovenaan het Foutrapport (Instellingen).
- **Desktop:** een weggevallen GPU- of renderproces komt in het Foutrapport en in een logbestand; een weggevallen renderproces laadt de pagina hoogstens twee keer per minuut opnieuw.
- In de derde persoon zie je in de trekker weer wat: de camera hangt boven het cabinedak, kijkt een stukje vooruit en de bestuurder, de motorkap en de weg zijn in beeld. Hetzelfde geldt voor de maaidorser, vrachtwagen en ambulance; gewone auto's veranderen niet (#1029).
- **Geen bomen en heggen meer op de weg in parken buiten de stad:** het park in de streek kreeg een rechthoek om het hele park en liet bomen en heggen ook op de rijbaan staan (140 bomen en 169 van 410 heggen op de provincie). Een boom op de weg valt nu weg en een heg wordt alleen op het stuk over de weg geknipt.
- Ballonjacht (E bij het UMCG): de vlucht mislukte halverwege met "De ballon is weg…", omdat de ringenronde tot 1,8 km van de ballon komt en dat de grens was. De grens volgt nu de ronde zelf, dus de ronde is af te maken.
- Heli-opdrachten: een fout in één beeld van de vlucht laat het spel niet meer vastlopen met een stilstaand beeld en zonder HUD; de vlucht wordt dan afgebroken met een melding. Ook de opruiming na de vlucht zet de HUD, de camera en de spelervlaggen altijd terug.
- Samen spelen: vliegt een gast de heli-opdracht, dan stapt die gast na afloop uit en blijft wie het spel opende staan waar die stond.
- De vlucht eindigt op de dichtstbijzijnde open plek (Eemshaven, Eelde) in plaats van op een vast punt dat in water of tegen een gebouw kon liggen.
- M12: de hint en de melding noemen Dokter Dijkstra in plaats van Rotor Roelf.
- **Je wordt niet meer ten onrechte teruggestuurd naar de grens (nog niet in beeld gezien, #1034):** bij scherpe knikken in de grenslijn rekende het spel een heel stuk Groningen (o.a. ten zuiden en oosten van de stad en bij Ter Apel) als "buiten", zodat je zonder waarschuwing een scène kreeg ("Drenthe is dicht") en daarna op een plek werd gezet die zelf nog in dat stuk lag, steeds opnieuw. De grens kijkt nu bij zo'n knik naar beide kanten, een lijneinde is geen grens, de Dollard telt niet als open zee, de terugzetplek ligt altijd binnen de grens (anders verder naar binnen of de laatste veilige plek) en een scène vervalt als je zelf omdraait. Tijdens een filmpje, sterven of treinrit grijpt de grens niet in; een duif telt als luchtruim. De waarschuwing zegt nu ook "Je verlaat het speelgebied: keer om." Samen spelen: lokaal per speler, niets wordt gesynchroniseerd.
- Het containerlabyrint (M13): de kraan staat nu op de kade van de Eemshaven en de container op open terrein achter de kaderweg, niet meer in een weiland of op de weg. De plekken hangen aan één anker en vallen terug op de dichtstbijzijnde vrije plek; voor iedereen in Samen spelen is dat dezelfde plek.
- Varen: je vaarroute is nu een doorlopende lijn op het water (gele chevrons met donkere rand, in vaarrichting) in plaats van een rij boeien. De lijn volgt de berekende vaarroute, loopt zacht uit na 240 m en staat stil bij verminderde beweging. Is er geen vaarroute, dan zie je een gestippelde lijn en de melding 'Geen vaarroute gevonden'. Boeien blijven alleen echte markeringen. Samen spelen: lokaal per speler.

### Bekende beperkingen

- **Samen spelen:** een sessie met vier echte vensters is gedraaid (basis, vier spelers, net, bijbaan door een gast, hostwissel via de kamerroute). Niet in vensters getest: Fatbikes ontwijken, de penaltyserie, duivenspot, een wissel tijdens een filmpje en spelen over internet. Valt wie het spel opende hard weg (proces beëindigd, geen nette afsluiting), dan kiezen de gasten wel dezelfde opvolger, maar sluiten ze niet bij hem aan: de groep splitst en iedereen belandt in een eigen lege sessie (#1059, open). Iedereen moet op dezelfde versie zitten; verbind één voor één.
- **Stemmen:** 302 gesproken regels van de nieuwe missies en bijbanen wachten nog op de spraakdienst; die regels verschijnen voorlopig alleen als tekst ().
- **Usquert:** de route bij de kerk van Usquert loopt nog over het grasveld en het kerkhof (#1057).
- **Niet door een mens gespeeld of beluisterd:** de nieuwe menu's (Spullen als raster, Loopbanen als kaarten, Boerderij onder Bezit, het zoekvenster), de nieuwe kaartlagen, het ontdekken van buurten, de taxi-kaartkeuze en het ritpad, de trekkercamera, de eerste-persoonshanden, de heli- en vaarlijnen, de AAA-aankleding van akte 1 tot en met 6 en alle nieuwe geluiden (voetstappen, regen, onweer, heli, vliegtuig, motorboot). Ze zijn met tests bewezen, niet met oren of ogen.
- **Wereldkleuren:** standaard staat de menging op 0,3; verder dan 0,5 is niet bekeken. De stand Uit zet het oude palet terug.
- **Uitleganimaties:** de pijltjes en toetsen in de uitleg bewegen een seconde per ronde, langer dan het designsysteem voor beweging toestaat; dat is een ontwerpkeuze die nog beslist moet worden.
- **Prestaties:** er is voor de GPU-ronde, de wegenindex en het geheugen geen 10-minuten-meting gedaan; het herstel na een verloren beeldcontext is alleen nagebootst getest.
- **Niet samengevoegd:** een deel van de gesproken regels (TTS-ronde) en een eerdere menu-ronde (Spullen-lijst en Loopbanen-kruimelpad) zijn bewust niet meegekomen.

## [0.64.0] - 2026-11-20

Samen spelen met vier, een nieuwe opening, een echte taxi en trein en een flinke ronde aankleding van de missies. Eerste build voor de speeltest met vier spelers.

### Nieuw

- **Samen spelen met een kamercode:** je opent het spel, deelt de kamercode, en je vrienden doen mee. Een gast die via de kamercode of de openbare lijst binnenkomt blijft verbonden, ook in de wachtkamer en als het spel wordt overgenomen. Wie even wegvalt, kan opnieuw verbinden; de sessie blijft twee minuten staan. Er is een korte speelgids voor vier spelers (docs/SPEELGIDS-VIER-SPELERS.md).
- **Samen spelen zegt wat er gebeurt:** er komt één regel als iemand erbij komt of weggaat, "Verbinden..." zegt waar het spel mee bezig is, er zijn geen dubbele namen of kleuren meer, en een foute kamercode zegt wat er mis is. Op een klein scherm of een telefoon blijven de hub, de wachtkamer en de spelerslijst (Tab) te bedienen en passen lange namen op hun label.
- **Een nieuwe opening:** een nieuw spel begint altijd met de opening (de trailer, de keuken, de verhuisdag). Houd spatie (of A op de controller) ingedrukt om hem over te slaan; je kunt hem later opnieuw bekijken via Verhaal > Personages.
- **De taxirit heeft een echte cabine:** je zit voorin rechts in de taxi van Gele Gans (een verzonnen taxibedrijf), met een taxameter, een chauffeur met pet en de straat door de voorruit. In de trein kijk je door het raam van een coupé en na de rit sta je op het perron, met je rug naar de trein. De rit is lokaal: de anderen zien hun eigen wereld.
- **De kaart opent zich zichtbaar:** onbekende streken zijn eerst grijs en onthullen zich als je erheen gaat, zonder dat de kaart iets verklapt. De kaart is aanklikbaar, legt zichzelf één keer uit en is rustiger in het centrum.
- **Nieuwe schermen in de nieuwe vormgeving:** Winkel, Beleidswinkel en Garage als papieren bon; Te doen, Loopbanen (de ladder als een trap met het loon per niveau), Verhaal, Veroverd en Prestaties (elf categorieen als kaarten) krijgen elk een kop die iets zegt en passen op 1280x720.
- **Aankleding van de missies:** bijna elke missie heeft nu een regelkaart die de regel uitlegt, een kaartje op de kaart, wachtende figuren of publiek op de plek en een startsein of ontvangst. Onder meer de stuntavond, de Kei-race, het Loket (met een echte wachtrij in het Stadhuis), de bietenoogst, het containerlabyrint, de dijk, de kermisrit, de skutsje-sprint, het Ontzet met publiek op het plein en het beleg van Bourtange met tenten, vaandels en kostuumacteurs. De binnenscenes (kantoor, serverhal, Oma's keuken) spelen echt binnen met eigen licht en camerawerk.
- **Meer geluid in de wereld:** negen stille plekken hebben geluid (reuzenrad, schotel, garage, pannenkoekenschip, cabaret, botsauto's en meer), missies en de winkelkassa klinken, er zijn ondertitels voor meer geluiden en de radio herhaalt zich minder.
- **Uitleg met iconen en animaties**, een waarschuwing als de tijd van een missie bijna op is, en evenementen die vooruit in de agenda staan.
- **Een eigen voertuig verkopen of slopen**, en een pijl aan de rand van de minikaart voor een eigen voertuig dat buiten beeld staat.
- **Klimmen:** over een hooibaal, een vaste kist, lage keermuren en perronwanden kun je springen of klimmen; uit het water klimmen gaat niet meer door de kade. Klimmen werkt met toetsenbord en controller (LB en RB).

### Verbeterd

- **De opening en de eerste drie missies** leggen eerst uit en benoemen dan; de verhaalregels zijn herschreven.
- **Minder hapering en kortere laadtijd:** het spel start en loopt soepeler, na een reis is de wereld meteen soepel, de minikaart kost minder en het laadscherm is te onderbreken. Hoog in de lucht flikkeren verre gevels en daken minder.
- **Duidelijker menu's en meldingen:** de uitleg wijst naar de goede plek, nieuwskaarten stoppen niet midden in een zin, tellers kloppen met wat er echt is, geldbedragen hebben een duizendscheiding, en de Beleidswinkel toont je saldo. Een lekke band wordt uitgelegd, de schadebalk noemt de fase en Spullen toont een teller bij Upgrades.
- **Eerlijker missies en bijbanen:** de loonschatting van de bijbanen klopt, de doellijn toont de afstand bij een bijbaan, en de eerste stap van Even pinnen begint met een ster minder. Minder verhaal in quicktime-events: wat daar werd verteld, gebeurt nu in de wereld.
- **Geleend van de Friezen, Stoom en Laag over het graan** leggen hun regels uit; het instappen in de rubberboot, de museumtrein en het vliegtuig is helderder.
- **Opslaan:** je eten en je gevangen vis blijven bewaard, een nieuw spel erft niets van een vorig spel, en prestaties staan stil bij een cheat.
- **Het herkenningspuntenalbum** toont geen echte bedrijven of personen meer en geen dubbelen.
- **Instellingen:** de benchmark staat bij de beeldinstellingen, geluid dempen kan ook in het menu, "Toetshints uit" verbergt ook de bedieningsregel en onder Hints & uitleg zet je de uitleg opnieuw aan.

### Laatste ronde van 20-11

- **Het escape-menu heeft vijf groepen en een rustiger beeld (nog niet door een mens gespeeld, #997, #985):** de zijbalk is nu Spel, Doen (Verhaal, Activiteiten, Loopbanen, Kaart), Bezit (Spullen, Garage), Voortgang (Veroverd, Prestaties, Foto's) en Systeem (Instellingen, Cheats); Q en E volgen die volgorde, de tellers rechtsboven in een paneel passen zich aan en een groep met één onderdeel toont geen teller. De rail past ook op 1080p. De vignette op de kaart ligt onder alle kaart-UI, dus legenda, schaalbalk en kompas worden niet meer gedimd. Tekst in het menu is minstens 13 pixels op het scherm, ook op 1280x720. In Besturing staan zoekveld, lijst en knop- of toetskolom op dezelfde marge en de knopplaatjes worden vooraf geladen, zodat er geen vakje met een vraagteken meer staat. Samen spelen, Opgeslagen spellen, de startkaart en de menumelding staan op papier. Spel > Overzicht past zonder scrollen op 1280x720 en 1024x600: het verhaaldoel met de knoppen, één compacte voortgangsregel en de vijf tegels in één rij; Dichtbij, Bijna binnen, de drie lussen en de agenda staan niet meer op dat scherm en Vastgelopen? is één dichte regel. De uitleg Zo werkt de kaart heeft één knop, Begrepen met de Enter-hint erin (A op een controller), en geen kruisje meer naast die knop.
- **Het doel staat bovenin beeld, in het midden (nog niet door een mens gespeeld, #985):** de doelkaart ("Nul krassen, vijftienhonderd punten", afstand) hangt nu in zone B, onder de rand en tussen de berichtkolom links en klok, sterren en geld rechts; de routekaart (volgende bocht, tijd) staat er direct onder en de plaatsnaam en de plaatskaart eronder. De hulpregel met toetsen staat alleen de eerste seconden van een nieuw doel; de titel heeft hooguit twee regels. Een minigamebord, een filmlaag of een cutscene verbergt de doelkaart; onderin is meer ruimte bij de minikaart en de locatiekaart.
- **De snelheidsmeter is één compact blok (nog niet door een mens gespeeld, #985):** rechtsonder staat nu één papieren kaartje van ca. 150 x 66 px met de snelheid als hoofdgetal, een klein "km/u", de versnelling als klein getal rechts en het toerental als dunne balk onderin het blok (rood in de rode zone); dat is ruim 60% kleiner dan het grote getal met de aparte boog. Fiets, scooter en boot tonen alleen de snelheid; de toetshints staan direct boven het blok. De aria-labels (Versnelling, Toerental) blijven.
- **Toetsplaatjes in de hints zijn groter (nog niet door een mens gespeeld, #985):** de toetsplaatjes in de HUD (doelkaart, kaarten, prompts) zijn minstens 26 px met leesbare tekst (Esc, Enter, Spatie); de controllerglyphs zijn 26 px in de HUD en 28 tot 30 px in het menu en het stopvenster. Op een laag venster (1024x600) hangen het keuzepaneel en het minigamebord onder de klokkolom, staan ondertitels boven de locatiekaart en schuift een spraakbel uit de HUD-kaarten.
- **Elke balk bij je naam heeft een icoon (nog niet door een mens gespeeld, #985):** een hartje voor je gezondheid, een schild voor pantser en een voertuigicoon (auto, fiets, boot, vliegtuig, scooter) voor de staat van je voertuig, 16 px, met de naam als tooltip en voor schermlezers; de balken lijnen uit.
- **De totale voortgang staat niet meer in de HUD (#985):** het chipje "N% klaar" bij je naam en het welkom-terugbericht met dat cijfer zijn weg; de voortgang staat nog in Spel > Overzicht en in het savegame-overzicht. Het kaartje bij de minikaart toont alleen het personage dat jij speelt (ook bij Samen spelen je eigen figuur); de metgezel ("Tessa loopt mee") blijft alleen voor schermlezers. Het kaartje met je gezondheid verschijnt zoals eerder in de standaard-HUD alleen als er iets te zien is.
- **Minder UI over UI (overlap-audit 20-11, #985):** de "Gezocht"-tag hangt onder de rechterkolom in plaats van over het wapenchip; wereldlabels als "Fluit een duif" schuiven onder of boven een kaart, de minikaart of het doel in plaats van eroverheen; het minigamebord wordt niet breder dan de vrije strook naast de klok; de "nieuw gebied"-kaart hangt in de vrije middenzone. Nieuw: een overlapdetector die in het draaiende spel meet (`scripts/qa/overlap.mjs`).
- **Het escape-menu heeft vijf groepen en een rustiger beeld (nog niet door een mens gespeeld, #997, #985):** de zijbalk is nu Spel, Doen (Verhaal, Activiteiten, Loopbanen, Kaart), Bezit (Spullen, Garage), Voortgang (Veroverd, Prestaties, Foto's) en Systeem (Instellingen, Cheats); Q en E volgen die volgorde, de tellers rechtsboven in een paneel passen zich aan en een groep met één onderdeel toont geen teller. De rail past ook op 1080p. De vignette op de kaart ligt onder alle kaart-UI, dus legenda, schaalbalk en kompas worden niet meer gedimd. Tekst in het menu is minstens 13 pixels op het scherm, ook op 1280x720. In Besturing staan zoekveld, lijst en knop- of toetskolom op dezelfde marge en de knopplaatjes worden vooraf geladen, zodat er geen vakje met een vraagteken meer staat. Samen spelen, Opgeslagen spellen, de startkaart en de menumelding staan op papier. De uitleg Zo werkt de kaart heeft één knop, Begrepen met de Enter-hint erin (A op een controller), en geen kruisje meer naast die knop.
- **"Nieuw gebied" en "Gezocht" zijn tijdens het rijden compact (nog niet door een mens gespeeld, #985):** rijd je in een voertuig, boot of vliegtuig, of sneller dan 3 m/s, dan is de plaatsnaamkaart zo'n 40% kleiner, staat hij boven in beeld uit de weg van doelkaart en minimap en blijft hij korter staan; het wanted-labeltje wordt ook kleiner. Dezelfde woorden en dezelfde landing van 250 ms; te voet blijft de ruime variant. Opgepakt en de einde-missie-band blijven vol.
- **Meldingen en grote momenten bewegen rustiger en op één maat (microinteracties, nog niet door een mens gespeeld, #985):** een HUD-kaart, de telefoonmelding, de prestatie en de naamkaart schuiven 8 px in vanaf de rand waar ze horen en faden in 200 ms weer weg zonder te bewegen; de volgende kaart schuift soepel naar de vrije plek in plaats van te springen. De vijf grote momenten (missie geslaagd of mislukt, opgepakt, nieuw gebied, wanted) landen één keer in 250 ms en blijven dan staan; het bedrag in de HUD loopt in hooguit 250 ms op. Bij Beweging beperken en Rustig drukwerk staat alles direct op zijn plek met dezelfde woorden. Bij Samen spelen zijn meldingen lokaal per speler: elke speler ziet ze in de eigen HUD.
- **Farming: elk veld een eigen toestand, en een rustiger HUD-strook (#985):** een veld laat zijn stand nu op vier plekken in dezelfde taal zien als de gebieden op de kaart, nooit alleen met kleur: elke stand (braak, stoppel, geploegd, zaailing, groeit, bijna rijp, oogstklaar) heeft een eigen pictogram, letter en lijnpatroon. Op de kaart krijgt je veld een schijf met dat pictogram, een ring die met het gewas meegroeit en een vulling die voller wordt; de kleuren volgen de gebieden: groen is klaar (oogstklaar, met een vlag), geel is bezig (het gewas groeit), dof grijs is leeg (braak, stoppel); in de wereld staat een meetlat naast de veldpaal die van een afstand laat zien hoever het gewas is; het paneel Perceel toont bij één veld één kaart (de dubbele kaart met dezelfde knop is weg). De laag Je velden in de kaartlegenda heeft nu een schakelaar (hij hoort bij Percelen, stond eerst als altijd aan). De HUD-strook tijdens het werk ligt niet meer over het doel van je missie en de straatnaamkaart, maar in de vrije band onderin tussen die kaart en de snelheidsmeter. Samen spelen: de toestand komt uit het eigen bedrijf van elke speler (#429), een gast ziet de velden van de gastheer met dezelfde markering en meetlat. Getest met pure tests (farmstatus_test) en beelden uit Electron op 1280x720; niet door een mens gespeeld.
- **Menu's als zomerse zeefdruk (nog niet door een mens gespeeld, #997, #985):** het pauzemenu met zijbalk en subtabs, de winkel, de telefoon, de kaartpanelen, de garage, de loopbanen en het Samen spelen-scherm staan op papier met inkt en harde schaduw in plaats van donker glas. Groepskoppen (zoals Geld, Van jou en Begin hier) waren onzichtbaar op papier en zijn nu leesbaar, toetsplaatjes in het menu zijn minstens 13 px, de voorbeeldstrepen onder Toegankelijkheid hebben Nederlandse namen, en onder Samen spelen heet het eerste subtabblad nu Sessie in plaats van nogmaals Samen spelen.
- **Kaart: veroverd is groen, minder detail in onbezocht gebied, en rustiger (nog niet door een mens gespeeld, #985):** een veroverd gebied heeft nu een lichtgroene vulling met een dikke rand en een vlag; aan het veroveren blijft geel. Waar je nog nooit was, zie je alleen grove vormen: geen straatnamen en geen markers, behalve jijzelf, medespelers, je doel en je routepunt, ook op de minikaart. Winkels, bijbanen en haltes hebben een icoon uit de iconenset. De kop van de kaart is één chip met icoon en getal, de voortgangsstrook één regel, en de knop Lagen heeft een eigen icoon. Samen spelen: de kaart is lokaal en per speler; er gaat niets over het netwerk.
- **Nergens meer een letterlijk {TOKEN} in beeld (nog niet door een mens gespeeld, #1003):** een toets in een tekst ({E}, {ESC}, {SPATIE}, {WASD}) wordt ook een toets-icoon als de tekst via een gewoon tekstveld of toast op het scherm komt, en in een label of titel de naam van de toets; een controller toont zijn knop. De tips, prestatieteksten, heli-meldingen en de uitleg bij het snelle reizen noemen hun toets nu als icoon.
- **Toetsen als echte toets-iconen, één locatie bij de minimap, leesbaar minigamebord (nog niet door een mens gespeeld, #985, #1003):** een toets op het toetsenbord (pijltjes, Enter, Esc, spatiebalk, letters, Shift, Tab) is nu een icoon uit de Kenney Input Prompts-set in plaats van een woord in een doosje, in de HUD-hints, het stopvenster en de voetregel van het pauzemenu; met een controller blijft het de knop van jouw familie, en een toets zonder icoon houdt zijn naam. Het glyph-font wordt bij het opstarten geladen en toont niets (geen leeg vakje) tot het er is. Het stopvenster heeft knoppen "Doorgaan" (geel) en "Stoppen" met hun toets erin. Bij de minimap staat de buurt nog maar één keer: het donkere label eronder is weg en de kaart ernaast blijft. Op het minigamebord staat het grote watermerk zacht in de marge, de sfeernaam in de kop wordt niet meer afgekapt, en bij de filmtitelkaart staat de naamchip boven de titel terwijl de HUD verborgen is.
- **Overal de nieuwe zeefdruk-stijl (nog niet door een mens gespeeld, #985, #980):** ook buiten de menu's staat nu papier met inkt en een harde schaduw in plaats van donker glas: het minigamebord en het stopvenster (met één gele knop), het keuzepaneel van de tekstklusjes, de ondertitels (cutscene, auto, radio en rondvaart) als papieren plaatje met de sprekernaam in bordgroen, de filmlaag met titelkaart, naam en "Houd ingedrukt om over te slaan", de knop "Sla deze missie over", de naamkaart, de treincabine, de ritoverlay van taxi en trein, de helikopter- en vliegtuiginstrumenten, de museumklus, de duivenmodus, het stuntbord, het uitjepaneel, de verhaaltelefoon, de aanraakknoppen en het hoofdmenu. Het laadscherm, de HUD, de toasts, de regelmeters en de grote momenten stonden al op het systeem. Wat bewust blijft (fades naar zwart, tekeningen, de grote filmtitel) staat in docs/UI-INVENTARIS-OUD-20-11.md.
- **De kaart krijgt het nieuwe kleurenpalet en vier duidelijke toestanden per gebied (nog niet door een mens gespeeld, #985, #980):** de kleuren van kaart en minikaart komen uit het designsysteem (papier, inkt, bordgroen, geel en roze) en niet meer uit losse tinten. Elk gebied heeft nu een eigen uiterlijk: nog onzichtbaar (een donker vlak met een fijn puntraster en geen naam), zichtbaar maar nog niet veroverd (een stippellijn en een zachte vulling), aan het veroveren (een gele rand, een vulling die meegroeit en een voortgangsring) en veroverd (een volle vulling, een dikke rand en een vlag). Ook zonder kleur te zien: elke toestand heeft zijn eigen lijnsoort en icoon. De legenda toont alle vier, de minikaart tekent ze kleiner zonder tekst. Samen spelen: de kaart is lokaal en de veroverde voortgang is van elke speler zelf; er gaat niets over het netwerk.
- **Alle aangeleverde muziek staat nu in het spel (nog niet beluisterd):** drie lichtvoetige tracks die nog ongebruikt waren, krijgen een eigen verhaalmoment: een kaperstrack bij Heel aankomen is ook een kunst en Wie draaide de camera's uit, een statige wandeltrack bij de trekker-limo en de vlag van d'Olle Grieze, en een branietrack bij de fatbikes en het traumaduif. Overal anders blijft de radio de standaard.
- **Kaarten linksboven lopen niet meer over elkaar (#985):** een lange kaart linksboven (zoals de startkaart van de kartbaan) en een melding boven de minimap ("Nieuwe streek") staan niet meer tegelijk over elkaar heen: de melding wacht tot hij onder de kaart past, en een kaart die erbij komt zet de melding even terug in de rij. Samen spelen: alleen het eigen scherm, niets gedeeld; de test is hud_linkerkolom_test. Nog niet in het echte spel bekeken.
- **Light sims: een rustiger, duidelijker strook (nog niet door een mens gespeeld, #985, #980):** de strook onderin die kartbaan, padel, discgolf, pitch & putt, zwembad, skatepark, klimtoren, taxi, stadsbus, wandeling, reuzenrad en botsauto's gebruiken heeft nu een duidelijke volgorde: een kleine kop, de stappen (alleen de huidige met woord), één grote waarde met pictogram in een badge, de meter, één vette zin wat nu (bij een probleem op een rood vlak, met woorden en niet alleen kleur) en daaronder de rest klein en gedempt met een pictogram bij elk getal. Samen spelen: niets veranderd, de strook is lokaal. Beelden voor en na: docs/beeld-20-11/sims/.
- **Botsauto's op de kermis: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** in de botsauto's staat onderin nu de gedeelde strook met de stappen Bel, Botsen en Afstappen, een meter met de tijd van het ritje, je punten groot met je reeks en een zin wat nu, elk met een pictogram. Boven de dichtstbijzijnde tegenstander staat een gele lichtkolom (je maat niet), elke botsing springt op ("In de flank! +6 · reeks 2") met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Het oude bord is vervangen door de strook. Samen spelen: de botsauto's blijven bij wie het spel opende (de kermis staat in zijn wereld); de strook en de lichtkolom zijn lokaal. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Reuzenrad Hoogvlieger: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** in het rad staat onderin nu de gedeelde strook met de stappen Omhoog, Uitzicht en Omlaag, een meter met hoe ver je ritje is (ronde 1 of 2), je hoogte groot met de tijd die je nog hebt, elk met een pictogram, en één zin wat nu ("Op de top: wat een uitzicht! Kijk rond", "Je bent beneden: Backspace om uit te stappen"). Bij de instap staat een gele lichtkolom als het rad open is en je in de buurt bent, de top van elke ronde springt op ("Op de top: 17 m") met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Het oude bord is vervangen door de strook. Samen spelen: het rad blijft bij wie het spel opende (het zet je lichaam en de camera in de wereld); de strook en de lichtkolom zijn lokaal. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Wandeling Winsum: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** onderin staat nu de gedeelde strook met de stappen Lopen, Stempelen en Klaar, een meter met je stempels, de afstand tot de volgende post groot met je tempo en je tijd, elk met een pictogram, en één zin wat nu ("Loop naar Op de dijk (noordoost)", "Bijna bij de molen: nog 38 m voor de stempel", "Stap uit: in een voertuig telt niets"). Boven de volgende post staat een gele lichtkolom, elke stempel springt op met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: de wandeling blijft bij wie het spel opende (hij zet je lichaam en de camera in de wereld); de strook en de lichtkolom zijn lokaal. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Stadsbus lijn 3: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** onderin staat nu de gedeelde strook met de stappen Rijden, Halte en Vertrek, een meter met de haltes die je gehaald hebt, het schema groot ("Op tijd", "41 s te laat", "20 s vroeg") met je comfort, elk met een pictogram, en één zin wat nu ("Rem af: stop bij de halte", "Voor op schema: wacht nog 13 s"). Boven de volgende halte staat een gele lichtkolom, elke halte springt op ("Oosterpoort: op tijd") met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: de bijbaan is van wie het spel opende; een gast die meerijdt houdt de bijbaankaart, de strook en de lichtkolom zijn voor de eigen dienst. De lijndienst op een echte buslijn en de treinbijbaan hebben hun eigen paneel en zijn hier niet veranderd. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Taxi-bijbaan: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** onderin staat nu de gedeelde strook met de stappen Ophalen, Meerijden en Afzetten, een meter voor het comfort van je klant ("Klant is boos" als je te hard rijdt of botst), de afstand tot het doel groot met je ritnummer en je tijd, elk met een pictogram, en één zin wat nu ("Stop naast de klant", "Rustig aan"). Bij de klant en later bij de bestemming staat een gele lichtkolom, de fooi springt op na elke rit met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: de bijbaan is van wie het spel opende; een gast die meerijdt als passagier houdt de bijbaankaart, de strook en de lichtkolom zijn voor de eigen dienst. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Klimtoren: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** in je eigen klim staat onderin de gedeelde strook met de stappen Start, Klimmen en Top, een meter voor je armen ("Bijna leeg" vlak voor je valt), je hoogte groot met je pogingen en je tijd, elk met een pictogram, en één zin wat nu ("Houd A en D allebei vast", "Pak de volgende greep met de ring"). Boven de top van de wand staat een gele lichtkolom, magnesium en de top springen op met het bestaande UI-geluid, en voor de start staat een kleine uitleg met vier pictogrammen. Samen spelen: de klim is van de speler zelf; in de wedstrijd tegen elkaar blijft het bord met de tabel van de klimmers staan, de strook is er alleen in je eigen klim. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Skatepark: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** in je eigen ronde staat onderin de gedeelde strook met wat je nu doet (Duwen, Truc of Grind), een meter met de tijd van de ronde (tijdens een grind je balans, met "Bijna gevallen" vlak voor een val), je score groot en de lopende keten met pictogram, en één zin wat nu ("Je leunt rechts: stuur links"). Boven de rail die het dichtst bij je ligt staat een gele lichtkolom. Elke truc en elke opgeslagen keten springt op met het bestaande UI-geluid, en voor de start staat een kleine uitleg met vier pictogrammen. Samen spelen: de ronde is van de speler zelf; in de wedstrijd tegen elkaar blijft het bord met de stand en de beurten staan, de strook is er alleen in je eigen ronde. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Zwembad: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** de honderd meter heeft nu de gedeelde strook onderin met de stappen Duiken, Zwemmen en Finish, een duikbalk met een woord bij het streepje ("Nu!") en daarna een meter voor je armen ("Moe" als je te hard gaat), de tijd (groot), de baan en de afstand met een pictogram, en één zin wat nu ("Nu Spatie: keerpunt" vlak voor de muur). Aan het eind van het bad staat een gele lichtkolom op de keerwand. Een mooie duik en een mooi keerpunt springen op met het bestaande UI-geluid, en voor de start staat een kleine uitleg met vier pictogrammen. Samen spelen: het zwembad blijft zoals het was, bij wie het spel opende (je lichaam staat in zijn wereld); de strook en de lichtkolom zijn lokaal. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Pitch & putt: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** met één speler staat er onderin de gedeelde strook met de stappen Richten, Slaan en Uitkomst, een krachtmeter met het doel dat de vlag haalt, de afstand tot de vlag (groot), je slag en par, elk met een pictogram, de baan en je stok in een chipje en één zin wat nu (op de green hoe de helling valt). Boven de vlag staat een gele lichtkolom, elke baan springt op met je slagen en het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: met 2 tot 4 spelers op één scherm en in de wedstrijd tegen elkaar blijft het bord met de scoretabel; de strook is voor één speler op dit scherm. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Discgolf: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** in het Stadspark staat nu onderin de gedeelde strook met de stappen Richten, Gooien en Uitkomst, een krachtmeter met het doel dat de mand haalt, de afstand tot de mand (groot), je worp, par en de wind, elk met een pictogram, de baan in een chipje en één zin wat nu. Boven de mand van de baan staat een gele lichtkolom, zodat je hem van ver ziet. Elke baan springt op met je worpen ("Birdie: 2 worpen") en het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Ook de ronde dichtst bij de mand gebruikt de strook. Samen spelen: de wedstrijd tegen elkaar houdt zijn bord met de stand van de anderen; de strook en de lichtkolom zijn voor je eigen ronde. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Padel: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** onderin staat nu de gedeelde strook met de stappen Serveren, Rally en Punt, een meter met de tijd die je nog hebt om te serveren, de games (groot), het punt en de rally, elk met een pictogram, en één zin wat nu ("Nu Spatie: de ring is groen", "Zij serveren: sta klaar"). Elk punt van jullie springt op met het bestaande UI-geluid ("Punt na 9 slagen", "Game voor jullie!") en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. De kaart bij de start zei dat je naar 2 games speelde terwijl het er 4 zijn: dat klopt nu. Samen spelen: het potje tegen de AI is lokaal; de wedstrijd met vier spelers houdt zijn bord en loopt zoals eerst (de strook is er alleen solo). Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Kartbaan: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** de kartbaan heeft nu de gedeelde strook onderin met de stappen Start, Racen en Finish, een driftmeter die vol loopt (geladen of supergeladen), vier cijfers met een pictogram (je plaats groot, dan ronde, tijd en tempo) en één zin wat nu ("Laat Spatie los voor de versnelling", "Je zit in het gras"). Op de baan staat een gele lichtkolom boven de volgende poort. Elke ronde en elke versnelling springt op met het bestaande UI-geluid, en voor de start staat een kleine uitleg met vier pictogrammen. Samen spelen: de race tegen elkaar blijft zoals hij was en houdt het bord met de tussenstand; de strook en de lichtkolom zijn lokaal en tonen alleen je eigen kart. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Rondvaartgids: je ziet waar je moet vertragen (nog niet door een mens gespeeld, #985, #980):** de gedeelde strook onderin toont de stappen Instappen, Varen en Aanleggen, een balk voor het verhaal dat je vertelt, de tevredenheid van de toeristen, je tempo en één zin wat nu ("Gas eraf bij de Herebrug: ze willen het verhaal horen"). Op het water staat een gele lichtkolom boven de steiger of de volgende bezienswaardigheid, een verteld of gemist verhaal laat een getal opspringen met het bestaande UI-geluid, en bij de eerste keer staat er een uitleg met vier pictogrammen. Samen spelen: de bijbaan is van wie het spel opende; de strook is voor de eigen dienst. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Oma's bakronde: het paneel in het ontwerpsysteem (nog niet door een mens gespeeld, #985, #980):** het paneel van de eierballen (M25, M26) is een kaart met dezelfde plek en taal als de andere light sims, in plaats van een eigen donkerbruin vlak met vaste kleuren. Er staat een balk met de klare ballen bij, een gelukte bal geeft de melding "Eierbal klaar!" met het bestaande UI-geluid, en er staat altijd wat je nu moet doen. Oma's volgorde blijft verborgen. Samen spelen: de bakronde is van wie het spel opende, een gast drukt mee zoals eerst. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Maaltijdbezorger: je ziet het eten afkoelen (nog niet door een mens gespeeld, #985, #980):** de gedeelde strook onderin toont de stappen Ophalen, Bezorgen en Klaar, een warmtemeter die leegloopt (onder 40% staat er "Snel, het eten wordt koud!"), de afstand, de tijd en de wind, en één zin wat je nu doet. Boven de zaak en daarna boven de deur van de klant staat een gele lichtkolom (dezelfde als bij de krantenwijk), ophalen en afleveren laten een getal opspringen ("Warm bezorgd · fooi €8") met het bestaande UI-geluid, en bij de eerste keer staat er een uitleg met vier pictogrammen. Samen spelen: de bijbaan is van wie het spel opende, een gast die bij de plek staat kan ophalen en afleveren zoals eerst; de strook is voor de eigen dienst. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Krantenwijk: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** onderin staat nu de gedeelde strook met de stappen Naar de wijk, Bezorgen en Klaar, een balk met bezorgde brievenbussen, je stapel, wat in de bus, op de mat of mis ging, de tijd en één zin wat je nu moet doen ("Nu E" of "Rustig aan"). In de straat staat een gele lichtkolom boven de volgende brievenbus en een brievenbus met een krant erin krijgt een omhoog gezet vlaggetje. Elke worp laat het loon opspringen met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: de bijbaan is van wie het spel opende; een gast gooit mee zoals eerst, de strook is voor de eigen dienst. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Hengelen: je ziet wat je doet (nog niet door een mens gespeeld, #985, #980):** een nieuwe strook onderin (de eerste van de light sims, `simhud.js`) toont de stappen Uitgooien, Wachten, Beet en Binnenhalen met pictogram, een beetmeter die leegloopt, je vangsten, soorten, gewicht en wat de visboer betaalt en één zin wat je nu moet doen. Bij een beet staat er een geel uitroepteken boven het dobbertje, een vangst springt op in de strook met het bestaande UI-geluid, en bij de eerste keer staat er een kleine uitleg met vier pictogrammen. Samen spelen: hengelen draait lokaal op het eigen scherm, vangst en geld horen bij de speler zelf; in de wedstrijd tegen elkaar blijft de stand van de anderen op het bord. Zie docs/LIGHT-SIMS-AUDIT-20-11.md.
- **Eén iconenset in het hele spel (Phosphor, #985):** het pauzemenu, de HUD (voertuig, route-afslag, doel, muziek), de kaart (zoeken, in- en uitzoomen, de acties bij een plek), Te doen, winkel, garage, telefoon, prestaties, Samen spelen en het boerderijmenu gebruiken nu dezelfde iconen in één lijndikte en één maat per plek. De set zit in het spel zelf en vraagt niets op; de naamsvermelding staat bij de credits. De sim-strook, de kaartmarkeringen op de kaart zelf en een paar eigen tekeningen (wapens, toerental) volgen nog. Nog niet in het echte spel bekeken, alleen in een los galerijscherm.
- **Meer geluid bij de missie-polish (nog niet beluisterd, #988):** een regelkaartje verschijnt met zacht papier, een race begint met een toeter en eindigt met gejuich (en applaus bij een medaille), de laatste tien seconden van een klok tikken mee, het skutsje en de bruggenrace krijgen een startsein en het brugsein een fluitje, pannenkoeken geven een balie-belletje, eierkratten kletteren en eieren breken, de oplegger sist en de weegbrug klikt, de krant zwiept en de brievenbus klept, de stoomtrein fluit bij het perron met een omroepbel, de haspel draait bij een vangst en geld uitgeven klinkt als muntjes. 25 korte opnames (CC0 en één CC BY, ca. 0,4 MB), bronnen in de credits en in docs/AUDIO-LICENTIES.md. Samen spelen: alles is lokaal, elke speler hoort de geluiden op het eigen scherm, zonder beloning of voortgang; de test is sfx_haken_test.
- **Marketingpagina verhaal-eerst (#1003):** de pagina begint met belofte, download en trailer, dan Wat je kunt doen, Echt Groningen, Samen spelen met kamercode en een nieuw blok Het team (een klein team van makers, testers en spelers, eerlijk over AI-hulp). Het losse deelblok is een regel in de footer geworden en de dubbele kopjes zijn weg.
- **HUD op echt beeld rechtgezet (#993):** het prompt-plaatje boven een plek ("Jouw ouwe Escapade / Loop erheen, dan E") is een papieren plaatje met inktrand en harde schaduw in plaats van donker glas; de buurtnaam staat nog maar een keer (het label onder de minimap; de kaart naast de minimap blijft weg voor stadswijken en komt alleen voor oriëntatiepunten en dorpen); het losse groene bolletje naast de metgezel verschijnt pas als het portret er is; de regelwidget is een papieren plaatje; op 720p heeft de voortgangsbalk van het bootscherm marge onder de logosticker.
- **De camera leunt mee in bochten en opent bij driften (nog niet in beeld gezien, #985):** in een auto rolt de camera een klein stukje de bocht in (op een fiets of scooter meer), en tijdens een slip opent het beeld tot 3 graden extra. Uit bij Beweging beperken en bij het uitzetten van de snelheidsbeleving; niet in cutscenes. Samen spelen: lokaal, de camera is per speler.
- **Je controller trilt mee met het spel (nog niet op een echte controller gevoeld, #985):** klappen en landingen trillen naar de klap, gras en sloot geven een zachte rumble naar snelheid, heli en vliegtuig hebben motor- en rotortrilling, driften stapelt op met de slip, een schot, een melee-raak, in- en uitstappen, geld binnen, de bus die optrekt of remt, een missie die slaagt of mislukt en een beet bij het hengelen hebben elk een eigen patroon, en bij politie in de buurt klopt een hartslag die sneller gaat met meer sterren. Onder Instellingen > Controller staat naast Trillen nu ook de sterkte; Beweging beperken zet alles uit en bestaande instellingen blijven werken. Samen spelen: alles is lokaal per speler, er gaat niets over het netwerk.
- **Een treindienst starten op elk station en een busdienst bij elke bushalte (nog niet door een mens gespeeld, #985):** bij de kaartautomaat van een station kies je onder "Zelf de trein besturen" een dienst van Noorderspoor (een richting, de haltes onderweg op de kaart); een trein staat klaar op het perron, je zit in de cabine, een regelkaart met pictogrammen legt uit wat je doet (stoppen bij het perron, op de tijd wachten, zacht remmen) en de bestaande machinistdienst met loon en medailles loopt. Bushaltes staan nu in de wereld als paal met bord, haltenaam en bij elke tweede halte een abri (een vaste groep instances rond je, dus geen extra last in de provincie); bij elke halte start E een busdienst met een keuze uit de lijnen en richtingen daar, een bus staat bij de halte klaar en de lijndienst begint daar. Op de kaart staan de haltes rond je als busicoon onder hetzelfde OV-filter als de stations. Samen spelen: de wereld is van wie het spel opende; wie E drukt bij een halte of automaat start de dienst voor zichzelf als machinist of chauffeur (loon en voortgang per speler); een gast draait de wereld niet en start geen dienst, hij rijdt mee als passagier of conducteur zoals altijd; de prompt blijft bij een gast weg.
- **Aanraak in het vliegtuig: Roer links staat links (#850):** op het scherm stonden de knoppen Roer links en Roer rechts gespiegeld (links rechts van rechts). Ze staan nu aan de goede kant. Op 800x360 ligt het instrumentenpaneel bovendien niet meer over de knoppen en zijn de labels 12 px of groter (gemeten, `ht850-vliegtuigpaneel-touch`).
- **Landen bij Laag over het graan (M15) uitgelegd (#955):** de hint zei "Gas eraf", maar met het gas helemaal dicht zakt de kist onder zijn overtreksnelheid en valt hij voor de strook; nu staat er "Gas terug, niet eraf" met ongeveer 90 km/u. In een nagebootste menselijke landing (reactietijd, handruis, wind tot 7 m/s) haalt een geoefende piloot de strook in 98% van de pogingen en een rommelige speler in ongeveer de helft.
- **Kei-fietsrace (M05) noemt de sprint (#955):** de regelkaart zegt nu dat je met Shift ingedrukt 2,5 seconden sprint. De vier rivalen fietsen 6,4 tot 6,85 m/s en de fiets doet zonder sprint 7 m/s, dus zonder sprint is het podium nauwelijks te halen; met sprint (gemiddeld 7,8 m/s) ruim.
- **Zachtere overgangen in het weer (nog niet in beeld gezien, #985):** bewolking en mist schuiven mee als je een regiogrens oversteekt in plaats van in een keer om te slaan, regen en wolken lopen zacht in, een inslag geeft een donderslag (niet drie) en een flits ver weg is zwakker. Tijd en weer blijven gezamenlijk bij Samen spelen: iedereen volgt dezelfde klok en hetzelfde weer, gedekt door een pure test.
- **Taxi- en treinrit: kies je camera (C of Y; taxi in beeld gezien, trein nog niet, #882, #926):** tijdens de rit wissel je met C (controller: Y) tussen cabine (je zit er zelf in), buiten achter het voertuig, filmisch voor-zijkant en hoog van boven. Bij de trein zijn dat het raam van de coupé, achter de trein, naast de trein en van boven. De keuze blijft bewaard in de instellingen (`ritCamera`, standaard cabine; oude instellingen blijven werken), de ritbalk toont de toets en de camera, en de toets staat in de besturingshulp. Samen spelen: de camera is lokaal per speler (de rit is een eigen scène; de wereld van de anderen loopt door); gasten en host zien elkaars keuze niet.
- **Taxi- en treinrit: lichter, levendiger (in beeld gezien, #882, #926):** de cabine van de Gele Gans is lichter en leest beter (warm grijs dashboard en paneel, lichte hemel, het licht dimt mee 's avonds), je kijkt iets hoger zodat de straat meer van het beeld vult, het stuur draait en de handen van de chauffeur gaan mee met de bocht, de camera kijkt in een bocht mee en leunt een klein beetje, knikt naar voren bij remmen en trilt zacht van het wegdek, het portier gaat dicht bij het instappen en open bij het uitstappen, en de treincoupé rammelt zacht over het spoor. Nog niet gezien: nacht en regen in de cabine; het geluid (portier) is niet beluisterd.
- **Terugkeerscène bij Doorgaan (nieuw, #986 #987):** kom je terug in een opgeslagen spel, dan speelt er eerst een korte flatscène (6 tot 12 s) van Tammo en Tessa in de keuken of op de bank, met ondertitels en een filmische camera. Het vignet past bij waar hun relatie staat: huisgenoten (akte 1 en 2: de pan, de badkamer, de yoghurt), vrienden met een vonk (M12 tot en met M22: ontbijt, een kruimel, een dinsdag), samen (vanaf de knuffel bij M23: de bank, dansen in de keuken, een kopje koffie) en na het slot (de vijf woorden komen terug). Zes vignetten per fase, nooit twee keer hetzelfde achter elkaar (de laatste staat per apparaat onder `gde-terugkeer-v1`, geen veld in je opgeslagen spel). Overslaan met Spatie of A vasthouden; daarna sta je waar je stond, met dezelfde klok en telefoon. Geen scène bij een eerste nieuw spel (daar speelt de opening), in een missie, bij politie, in een voertuig, vlak na de dood of in een sessie met anderen; een gast speelt hem nooit zelf. Uit te zetten via de instelling `terugkeerScene` (standaard aan). Zonder opnames: alleen ondertitels. Samen spelen: de scène is van wie het spel opende; een spel laden kan niet in een sessie, dus er is niets om te delen (docs/COOP-GAST.md). Test: `scripts/terugkeer_test.mjs`.
- **Tammo en Tessa: gaten in het model gerepareerd (#985):** de muts van Tammo (en elke pet, muts of flatcap) heeft een binnenkant en is van onderaf niet meer doorzichtig, de capuchon van zijn jas is geen losse doorzichtige vin meer maar een kom met voering, en de haarschil van Tessa (en ander haar) zakt niet meer in het voorhoofd, waardoor de zwarte punten over haar gezicht weg zijn (haarlijn iets lager). Alleen de modelcode is veranderd (geen extra assets, geen extra draw calls; een pet heeft ongeveer zeventig driehoeken meer). Samen spelen: iedereen bouwt dezelfde modellen lokaal, niets over het netwerk. Getest in scripts/model_dicht_test.mjs; beeld nog niet bekeken, zie docs/MENSEN-ANIMATIE-AUDIT-20-11.md.
- **Wie stilstaat staat niet stijf stil (#985):** na 5 tot 10 seconden stilstaan kijkt je personage rond, kijkt op zijn horloge of wipt even op zijn tenen, en daarna weer een tijdje niets; hetzelfde geldt voor voetgangers en andere spelers die blijven staan (elk op zijn eigen moment). Niet bij bukken, met een paraplu of in een vaste pose. Samen spelen: dit is beeld op elk toestel apart (idle-kleur, geen spelstaat), niets over het netwerk. Getest in scripts/gait_test.mjs en scripts/gait_anim_test.mjs; beeld nog niet bekeken.
- **Je hoort je medespelers lopen, en een claxon trekt koppen (#985):** bij Samen spelen hoor je de stappen van de andere spelers als ze binnen 20 m lopen (zachter en dofer met afstand, links en rechts om en om, op het oppervlak waar ze lopen), en voetgangers voor je voertuig kijken om als je toetert (tot 28 m, ongeveer anderhalve seconde). Samen spelen: lokaal geluid en beeld, geen bericht erbij; de stappen volgen de getekende figuur van de ander. Getest in scripts/gait_test.mjs; geluid en beeld nog niet beluisterd of bekeken.
- **Levendiger publiek (#985):** wie bij een evenement of stunt langs het publiek komt, ziet nu naast juichen en zwaaien ook mensen die klappen (de handen komen voor de borst bij elkaar), en het wachtende publiek staat niet meer allemaal hetzelfde stil: een deel kijkt op een telefoon of staat met de handen in de zij. Nieuwe acteer-anim `clap` voor de regietaal. Samen spelen: het publiek wordt lokaal opgebouwd uit spec en seed, niets gaat over het netwerk, dus gasten zien op hun eigen toestel dezelfde verdeling (de keuze volgt het figuurnummer). Getest in scripts/crowd_test.mjs; beeld nog niet bekeken.
- **Soepeler lopen, stap bij stap (#985):** de stapgeluiden komen nu precies op het moment dat de hiel van de getekende voet de grond raakt, voor jou en voor voetgangers vlakbij (links en rechts om en om, zoals je het ziet); in een bocht helt de romp mee en kijkt het hoofd de bocht vooruit; mensen die dichtbij langslopen kijken je even aan als je voor hen staat. Geen extra assets of lichten, de rekenkosten zijn een paar vermenigvuldigingen per mens. Samen spelen: niets over het netwerk erbij; een gast rekent dezelfde functies met de snapshot die hij al heeft (zie docs/COOP-GAST.md, "Loopcyclus, bocht en blik"). Getest in scripts/gait_test.mjs; beeld nog niet bekeken.
- **Filmischer verhaal: veel meer gebaren, ook voor kat Sien (nog niet in het spel gezien, #955, #956):** de scènes gebruikten een handjevol standaardanimaties (bijna een derde van alle acteurtijd was knikken of stilstaan). Er is nu een bibliotheek van 47 gebaren en handelingen voor figuren (wijzen, zwaaien, schouderophalen, schrikken, gieren, juichen, verontwaardigd, aarzelen, aanraken, pakken, geven, deur openen, telefoneren, typen, eten, drinken, koken, kloppen, knielen, hurken, omhelzen, high-five, handen schudden, struikelen, omvallen, dansen, muziek maken, dirigeren, applaus, wiegen en meer) en 11 voor de kat (lopen, zitten, poetsen, springen, kopje geven, spinnen, schrikken, slapen, op schoot), allemaal uit sleutelstanden zonder mocap of extra bestanden. Bij elke regel kiest het spel nu een gebaar dat bij de tekst past (een vraag, een uitroep, een aarzeling, een luisteraar die nadenkt of zucht). De opening (straat, keuken, verhuisdag) heeft eigen gebaren per moment, en de camera kan nu schouder-tegenschouder, langzaam inzoomen, schrikkend naderen en laag kijken. Samen spelen: de gebaren zijn een vaste functie van de scènetijd en staan in de scènebeschrijving die de gast al krijgt, dus gasten zien hetzelfde zonder extra netwerkverkeer; de scènepakketten blijven onder de grens (grootste 23 van 32 duizend tekens). Zie docs/CUTSCENE-ANIMATIE-20-11.md.
- **Nog eentje dan (M16): de toast speelt weer in de kroegkamer (#955):** de kamer van 11 bij 7 meter paste bij de drie toastplekken in Winschoten nooit naast de huizen (alle drie vielen in de beeldrun terug op de straat); hij mag nu in een gebouw staan en wordt alleen door water afgekeurd.
- **Inpakken (M27) en de Elf Bruggenrace (#955):** de kring, de spullen en de wachtfiguur bij de inpakstappen staan nu bij je neus in plaats van op 17 meter (de kring blijft maximaal 7 meter groot, het slagen verandert niet); de HUD van de Elf Bruggenrace telt elf bruggen ("Bruggen 0/11") in plaats van twaalf, want de twaalfde controlepost is de finish.
- **Pauzemenu en kaart als zeefdruk (nog niet in beeld gezien, #997):** de rail en het blad van het pauzemenu zijn papieren plaatjes met inktrand en harde schaduw boven een gedimde wereld, met Barlow Condensed voor titels, tabs en knoppen en Atkinson Hyperlegible voor de zinnen. Selectie is bordgroen met een dikke rand, de ene hoofdknop is zomergeel, uitgeschakeld is raster. De kaart houdt zijn donkere land, maar de zoekbalk, legenda, kaartjes, tooltip en routeregel zijn papier met inktrand, en de missieroute is een zomergele lijn met inktrand (de stippellijn voor de ideale lijn is nu lichtgroen). Rustig drukwerk haalt misdruk en schuinte weg. Het land van de kaart zelf (de voorgebakken provinciepiramide) is nog donker.
- **Telefoon als zeefdruk met verzonnen apps (nog niet in beeld gezien, #998):** meldingen en gesprekken zijn papieren kaartjes met inktrand; de apps heten Kletsmaar (berichten), Knipbank, Hoorndoar (bellen), Klusjesbord en Waarzit (kaart). Knoppen zijn gewone werkwoorden (Zoek op kaart, Zet op kaart, Andere klus) en een lege berichtenlijst heeft een eigen regel.
- **Winkel, garage, Te doen, loopbanen, Verhaal, Veroverd, Prestaties, Foto's en het minigamebord als zeefdruk (nog niet in beeld gezien, #999, #1000):** de kassabon en het donkere glas zijn papier met inkt, harde schaduw en raster voor wat leeg is: de winkel en de beleidswinkel hebben een bon met dubbele streep en balkjes op raster, de borden van de minigames zijn papieren platen met een bordgroene kopband. Een minigame herken je aan zijn embleem en bordvorm, niet meer aan een eigen kleur. Eén gele hoofdknop per scherm en Rustig drukwerk werkt overal mee. Samen spelen: niets verandert, het is alleen opmaak.
- **Samen spelen als zeefdruk (nog niet in beeld gezien, #1001):** de wachtkamer, het wachtscherm, de sessielijst, de spelerslijst bij Tab en Meedoen? staan op papier met inkt, een gele hoofdknop per scherm en grote knoppen voor controller en aanraking. Elke speler heeft een identiteitskleur plus een vorm in een inktschijf, naast de naam; de netstand is een vorm en een woord. Samen spelen: alleen weergave, geen gedragswijziging; lokaal en gasten zien hetzelfde.
- **HUD als zeefdruk (nog niet in beeld gezien, #993, #995):** geld, wapen, sterren, klok, doel en kaarten staan op papieren plaatjes met inktrand en harde schaduw, met Barlow Condensed voor de cijfers. De minikaart is een afgerond vierkant op papier met de buurtnaam als label eronder. Wanted zijn roze sterren met inktrand, een lege ster is een raster. Misdruk verschijnt alleen als een waarde net veranderde. Geld, gezondheid, wapen en sterren verschijnen bij een verandering of gevaar en gaan na 4 seconden weg; de kaart en het doel blijven. De HUD-stand "Altijd alles" heet nu "Altijd tonen". Rustig drukwerk (html.rustig-drukwerk) laat misdruk, schuinte en raster weg.
- **Bootscherm en laadscherm als zeefdruk (nog niet in het spel bekeken, #1002):** het bootscherm is papier en inkt vanaf de eerste paint, met lokale lettertypen, een gele voortgangsbalk met inktrand en de logo-stempel; het laadscherm toont de render als ingelijste afdruk en zegt bij de balk in woorden wat er gebeurt (de plek wordt klaargezet, gebouwen en straten komen binnen, de tegels worden gelegd). Ook het venstertje "nu al spelen?" en het hulpaanbod zijn papieren kaarten. Met Rustig drukwerk staat alles stil en recht, met dezelfde woorden.
- **Vier grote momenten staan in het spel (nog niet in beeld gezien, #996):** een missie geslaagd of mislukt komt als gele band met je beloning, opgepakt (boete) en buiten westen (rekening van het ziekenhuis) als stempel, een eerste bezoek aan een buurt, dorp of de Ommelanden als plaatsnaamstempel, en meer of minder sterren als kort kaartje aan de rand. Samen spelen: een gast ziet een moment alleen als het hem zelf overkomt of bij een gezamenlijke missie waaraan hij meedoet; het wanted-niveau van de spelopener is geen moment van de gast.
- **Vier grote momenten als zeefdruk (module klaar, nog niet gekoppeld, #996):** een gele band onder 1,2 graden met een Groningse uitroep voor missie geslaagd of mislukt, een stempel op een boete bij opgepakt (zonder geweld), een plaatsnaamstempel voor een nieuw gebied en een korte tag aan de rand voor wanted, nooit meer dan drie flitsen per seconde. Zie bigmoment.js.
- **Nieuwe huisstijl in zeefdruk voor logo, app-icoon, website en winkelplaatjes (nog niet in een build gezien, #1003):** het logo is een papieren sticker met inktrand en harde schaduw, een bordgroene GDE met roze misdruk en een gele plaat voor Groningen. Het app-icoon op elk apparaat is een vlakke tegel in dezelfde vijf inkten, met een eenvoudiger variant op 16 tot 48 px. De website, de winkelplaatjes en de titelkaarten van de trailer volgen dezelfde stijl; de website laadt de lettertypen nu zelf en haalt niets meer van buiten. Samen spelen: niet van toepassing, het is alleen vormgeving.
- **Samen spelen klinkt:** een speler die binnenkomt, een speler die vertrekt of wegvalt en een uitnodiging voor een opdracht krijgen elk een eigen zacht geluid, zachter dan de missiegeluiden (alleen berekend en gemeten, nog niet beluisterd). Lokaal: ieder hoort ze van het eigen scherm bij de melding die al kwam. Voetstappen: er staan banken voor grind, zand en metaal klaar (nog niet aan een ondergrond gekoppeld: het spel meldt alleen klinkers, asfalt, fietspad en gras) en dezelfde stap klinkt nooit twee keer achter elkaar.
- **AAA voor akte 6 (Nazomer, nog niet in beeld bekeken):** Inpakken, De wisselwoning, Terug en Het proefbeleg leggen hun regel uit met een kaartje met pictogrammen (eerst wat er misgaat, dan een regel tegelijk), geven een sting bij elke voltooide stap en hebben een wachtfiguur bij het inpakken, het neerzetten van de tafels en het planten van de vlaggen. Bij de wisselwoning staan de buren te zwaaien, het buurtfeest op het erf heeft tafels, slingers en een klein publiek, en het proefbeleg in Bourtange is een lichte variant van de naspeling: wat karton en een toeschouwer, "waar niemand het ziet". Stappen, beloning en volgorde zijn niet veranderd. Samen spelen: een verhaalmissie is van wie het spel opende; een gast kiest bij Meedoen? (J of N, geen antwoord is nee); kaart, figuur, aankleding en sting zijn lokaal beeld en geluid bij de speler die de stap draait, niets gaat over het net en beloning en voortgang blijven per speler (#429). Een binnenset woonkamer voor Inpakken en een camerashot bij de poort zijn er niet.
- **Bijbanen leggen zichzelf uit (nog niet in beeld bekeken):** bij de eerste twee diensten van een bijbaan (taxi, bezorger, krantenwijk, verhuizing, vracht, bus, lijn, rondvaart, BOA, rechtbank, cabaret, fietsdepot, snackbar, boerderij, veerdienst en de rit naar Tjalke) komt een kaartje met het doel, de afloop en de regel in pictogrammen, en een betaalde ronde klinkt met een korte sting. De Elf Bruggenrace heeft publiek langs de kade bij de start en de laatste brug, een startsein, een sting bij elke brug en een waarschuwing in de laatste minuut. Loon, niveau en regels zijn niet veranderd. Samen spelen: de kaart en de stings zijn lokaal bij de speler die zelf de dienst draait; het publiek en de stings van de bruggenrace horen bij wie de race opende; er gaat niets over het net en loon en voortgang blijven per speler.
- **Samen spelen legt zichzelf uit, ook voor een gast:** zodra je met anderen speelt komt er één kaart die zegt wie het spel opende en dat je eigen geld van jou blijft, met Tab voor wie er meespeelt; anderhalve minuut later volgt een kaart met de roepjes (7, 8 en 9). Elke kaart komt één keer, nooit tegelijk met een andere en niet bij politie of pauze; uit te zetten met "Uitleg voor nieuwe spelers". Eerst kreeg alleen wie het spel opende uitleg, dus de drie gasten kregen nergens te horen wat Tab doet. Samen spelen: voor wie het spel opende én voor gasten, per speler één keer per apparaat; wie wegvalt of later aansluit krijgt de kaart bij het eerste samen-moment; getest met een pure test (hintkit_test).

### Opgelost

- **De weg ligt weer onder je voeten:** wegen in dorpen kwamen niet aan de beurt en misten hun wegdek.
- **Wegen, bruggen en spoor:** een tweede weg op een brugdek gaat mee omhoog, de Kastanjelaan loopt vrij onder station Noord door, je komt op het perron van een landhalte aan, de kaart houdt kavelgrenzen buiten de bebouwde kom en Beppes huis is te vinden en staat goed.
- **De opening loopt weer door** en hij stond niet meer stil na een prestatie-aanpassing.
- **Missies die vastliepen:** een vastgelopen tankwagen houdt de jacht niet meer op, er rijdt maar een trekker in de opening, het perron van Stoom ligt langs het spoor, de rubberboot, de museumtrein en het vliegtuig zijn weer te betreden, het spandoek van het Ontzet leest goed en de bolwerken van het proefbeleg liggen op de wal in plaats van in de gracht.
- **De taxi:** je kijkt weer naar buiten.
- **Samen spelen:** een gekickte gast krijgt geen vervallen kamercode meer, lading zit niet meer in andermans laadruimte, een gast betaalt de ritkosten niet meer van het geld van wie het spel opende en de verbinding valt niet meer weg na een korte netwerkhik.
- **De eierrit** zegt hoeveel eieren er nog heel zijn, en de eierregel staat duidelijk op de kaart.
- **Het museum (M06):** geen tikspellen meer bij het kraken; een cutscene staat niet meer in een boom.
- **Kleine fouten in het menu:** de menukaart past op 1280x720, lange feiten wikkelen niet meer over drie regels, de zoekbalk van de politie klopt met de cirkel, de klok van een missie blijft staan en leest als een klok, een blijvende uitlegkaart is echt aanklikbaar en rijen zonder actie lichten niet meer op.
- **Spel > Overzicht:** de grote kop blijft onder de tabs staan.
- **Winkelen:** eten kopen met een volle maag levert iets op, verkopen vraagt net als kopen om een tweede druk, en aas kopen waarschuwt vooraf.
- **Radio:** opgenomen praatblokken zijn ondertiteld.

### Bekende beperkingen

- **Samen spelen met vier is niet met vier echte vensters getest.** De lobby, het wisselen van wie het spel opent, het wegvallen en het later aansluiten zijn met de tests bewezen. Druk pas op Spel starten als alle vier de spelers in de lijst staan, verbind één voor één en gebruik allemaal dezelfde versie. De Samen-missies (bolwerken per speler, de pannenkoekenwedstrijd en het bezorgteam) zitten niet in deze versie.
- **Een bijbaan van een gast** kan de lichte strook van wie het spel opende beïnvloeden (de uitleg en het verbergen van de strook), en velden van die speler kunnen na het einde van een sessie als spookveld bij de gast blijven staan. Dit volgt in een volgende versie.
- **Niet door een mens gespeeld:** de nieuwe zeefdruk-menu's en -meldingen, de light sims, farmen met perceelstoestanden, de terugkeerscène, de cutscene-gebaren, de taxi- en treincamera, de OV-missies en de nieuwe muziek en geluiden. Ze zijn gebouwd, getest en in beeld gecontroleerd, maar niet beluisterd of uitgespeeld.
- **Visuele puntjes:** op een klein venster (1024x600) kan een ondertitel van drie regels over de locatiekaart staan. De Boerderij rechts, de Spullen-lijst en een paar kleine menuregels kunnen nog beter. De toetsplaatjes zijn nog klein, en de Garage toont bij "Te koop" soms even een silhouet in plaats van een 3D-miniatuur.
- **Prestaties:** er is in deze versie geen fps-meting gedaan, en een nieuw spel laadt ongeveer 16 tot 18 seconden langer door het voorcompileren van het filmlicht.
- **Releasegate:** dit is een verkorte gate (besluit van de eigenaar). De statische fase en de AI-review zijn gedaan zonder blokkerende bevindingen; de fasen wereld, prestaties en beeld zijn niet gedraaid.

## [0.63.0] - 2026-11-15

- **Fast travel komt aan waar je klikte (#932):** de taxi, bus en trein zochten na de rit een open plek binnen 400 m en zetten je soms in een ander buitengebied neer; nu land je op de bestemming zelf of binnen 90 m daarvan (bij de boot 40 m).
- **De politie op de mini-map heeft een heat-ring (#952):** geen los cijfer meer naast het schild, maar een ring met een segment per ster (rood = gezocht, feller = heter) en stippen voor extra eenheden; de legenda legt het uit.
- **Timing-balken zijn ruimer en vergevingsgezinder (#957):** de groene zone is standaard 30% breder en groeit mee met de ontspannen stand en de hulp uit de instellingen; op uitdagend blijft hij iets smaller.
- **Geen toetsenhints meer voor radio en dempen in de HUD (#966):** die staan in de instellingen en in Besturing; het luidsprekertje blijft als dempindicator.
- **De grijze knop rechtsonder heet nu Spelerslijst (#971)** met het aantal spelers en een uitleg, zodat duidelijk is wat hij doet.
- **De landbouw is uitgelegd en je eigen percelen staan op de kaart (#972):** het Loopbanen-scherm zegt wat een missie is en wat je eigen boerderij is; je akkers en weilanden hebben een groene omtrek met hover en een klikbaar kaartje.
- **Een game van een ander joinen gaat sneller (#973):** de openbare lijst en het kamercodeveld staan op één scherm, met de favorieten (vrienden) en de status per sessie erbij.
- **De aardbeving voelt zwaarder (#974):** meer camera-schud, stofwolken rond de speler, meer geschudde fietsen en een diepere, langere dreun met meer geratel.
- **Radiomeldingen blijven langer in beeld (#975):** een nummer met titel, artiest en zender staat nu ruim zes seconden (en langer bij meer tekst) in plaats van vier.
- **De bietencampagne rijdt met een vrachtwagen en bietenoplegger (#976):** geen bestelbusje meer, maar een zware truck met een zichtbare oplegger waarvan de bietenberg groeit bij het laden en slinkt als er bieten wegrollen.

- **Geen gras meer over het water op het platteland (#918):** een groenvlak knipt zijn driehoeken weg waar water ligt, ook als dat water bij een gestroomde tegel hoort; dat water stond niet in de index van de stad, waardoor er gras in sloten en vaarten stond. Graspollen, bloemen, struiken en heggen komen daar nu ook niet meer te staan.
- **Geen graslaag meer over de rijbaan (#883):** een groenvlak dat over de verharding valt, wordt op de weg weggeknipt. Binnen ca. 70 m won de graslaag (op 1,5 cm) van de polygon-offset van de weg, waardoor de rijbaan bij Usquert en Visvliet groen werd en verderop niet.
- **Geen plaat meer door het interieur van een auto (#923):** de bovenkant van het koetswerk en de onderkant van de glasband lagen als één vlak op de raamlijn over de hele cabine; bij de Knakker (hatch) sneed die plaat door het interieur dat je door de ruiten ziet. De raamband staat nu open en de vloer, het dak, de motorkap en de bagagedeur blijven.
- **Een stadsdeel wordt niet meer opnieuw ingeladen als er een tegel bijkomt (#921):** de verre laag gooide bij elke tegel die erbij kwam of wegging al zijn tegels weg en bouwde alles opnieuw op; nu houden gestroomde tegels hun mesh en tekent de basisindex de rijen van een gestroomde tegel niet nog een keer.
- **Het Escape-menu opent altijd precies één keer (#920):** het menu kent nog maar één instantie en een tweede open-verzoek doet niets meer, dus na het wisselen tussen schermen en terug naar de game komt er geen tweede laag meer over het spel. Sluiten ruimt een open vraag en de oude herkomst op.
- **De afsluitvraag houdt de focus vast (#915):** zolang "Weet je het zeker?" of de melding dat opslaan mislukte openstaat, is de rest van het menu inert en blijven Tab, Shift+Tab en de pijlen binnen de twee knoppen. Ook andere menutoetsen doen dan niets.
- **De railkoppen en de plek-aanduiding in het menu zijn weer leesbaar:** de groepsnamen, hun teller en "Spelen · 2 van 5" halen nu 4,5:1 op de donkere menukaart in plaats van 2,5 tot 4:1.
- **De garageknoppen liggen niet meer over de gegevens:** "Kopen" en "Laten afleveren" hebben hun eigen ruimte onder WAAR, CIJFERS en UITVOERING; het kopje WAAR verschijnt alleen als er ook iets staat.
- **De hulp en de privacytekst wijzen weer naar de juiste menuplekken:** Shift+klik en live bussen staan onder Instellingen › Spel, de uitleg onder Spel › Hints & uitleg en de volumes onder Instellingen › Geluid & ondertitels.
- **De kop van de Spelers-lijst belooft niets meer wat niet klopt:** de wereld en de tijd zijn samen, maar je geld, spullen en voortgang blijven van jou; alleen de speler bij wie de sessie draait, kan iemand eruit zetten.
- **"Terug naar standaard" ververst de toetsen- en knoppenlijst meteen**, zodat er geen oude toetsen meer onder de melding staan.
- **De kleine savekaarten zeggen nu dat hun percentage over het verhaal gaat**, zodat het cijfer niet meer verward wordt met het samengestelde percentage van de HUD en het Overzicht.
- **Eerste persoon staat op echte ooghoogte (#941):** in een auto of machine zit het oog op de zithoogte van je figuur, altijd onder de hemel en mee met de vering; in het water zakt de camera mee met de zwemstand in plaats van met je nek mee te kantelen.
- **Het interieur van een auto beweegt mee met de carrosserie (#942):** dashboard, stuur, stoelen en de inzittenden volgen de vering en de klap, ook na schade; eerst bleef het interieur recht staan terwijl de auto danste.
- **Je ziet je eigen handen en wapen in eerste persoon (#943):** met C zie je je vuisten, je knuppel of pistool en de uithaal of het schot beweegt mee; met rechts blokkeren zet je de handen omhoog.
- **Een klap raakt nu ook de berijder (#944):** met vuist of wapen raak je de persoon op de fiets in plaats van alleen de fiets; hij valt eraf als voetganger en de fiets blijft staan.

## [0.62.0] - 2026-11-15

- **De taxi-rit is weer een echte rit (#882):** je ziet de taxi met dakbord, wielen en een weg meerijden met de voortgang, in plaats van alleen een balk en een skip-knop.
- **Gras wint niet meer van het asfalt (#883):** de diepte-offsets van de gras-LOD's blijven onder de verre weglaag, zodat er bij Visvliet en elders geen groene laag meer over de rijbaan valt.
- **De brug naar Friesland bij Visvliet houdt zijn dek (#884):** een brug over water wordt niet meer als 'weg op straatniveau' weggeknipt; het wegdek blijft dicht.
- **Een veroverde gevaarlijke buurt is niet meer gevaarlijk (#888):** de berovingen, waarschuwingen en risico's vervallen zodra de buurt of wijk van jou is.
- **De chaosmissie op de Grote Markt is eerlijker (#914):** drift, straatmeubilair en waterwagen leveren meer punten en de bakkie krijgt tijdens de stunt een schadevloer, zodat een paar paaltjes de missie niet meer laten mislukken.
- **De schermen Verhaal, Loopbanen, Veroverd, Activiteiten, Spullen en Samen spelen hebben een rustiger, rijker opbouw (#903, #904, #905, #906, #907, #908):** elk scherm begint met een kop die zegt waar je staat, dezelfde stand- en voortgangsstrook en dezelfde kaarten- en rijen­taal; de spelregels, definities en Nederlandse teksten zijn ongewijzigd.
- **Het missie-overzicht is één rustige hoofdstukkenlijst (#912) en de missienummers zijn uit het menu (#913):** het hoofdstuk waar je bent staat open, afgeronde hoofdstukken zijn één regel en wat nog komt staat op slot; "Akte 3" en "Deel 4" zijn gewone hoofdstuknamen geworden en een missie heet in de UI alleen nog bij zijn titel.
- **De kaart grijst nu echt uit wat je nog niet zag (#899).** Onbezochte buurten van de provincie liggen onder één zachte, doorlopende grijze waas; de plaats- en wijknamen wachten tot je er geweest bent en een net ontdekte buurt gloeit rustig uit. De buurt waar je staat blijft altijd helder, ook bij het openen van de kaart of een QA-start, en de wegen, het water en de iconen houden hun contrast. De kaart leest daarvoor dezelfde bezochte buurten als de prestatie "de kaart verkend"; de instelling "Verkende gebieden op de kaart" blijft. Samen spelen: iedere speler ontdekt het op het eigen scherm, de wereld en de wegen zijn voor iedereen gelijk.
- **Het laagjespaneel rechts op de kaart past weer op 720 px.** De titel "Op de kaart" blijft staan, de laagjes scrollen in hun eigen vak naast de zoomknoppen en de onderrand loopt zacht weg in plaats van een regel hard af te kappen; "Te doen" staat weer volledig in beeld.
- **De kaart opent een gebied nu altijd op hetzelfde niveau (#900).** Aanwijzen en klikken pakken de wijk onder de cursor, ook als de kaart ver uit gemeenten of dichtbij buurten tekent; de strook rechtsboven toont de stand van alle gebieden waar je al iets deed, op elk zoomniveau. Die stand is per speler, net als Veroverd zelf; de wereld en de grenzen zijn voor iedereen gelijk.
- **De kaart houdt op bij de randen van de provincie (#901).** Je kunt niet meer voorbij het einde van de kaart pannen of zoomen: het beeld blijft binnen het kader en buiten de kaart ligt hetzelfde donkere buurland, met de grenzen en namen van Friesland, Drenthe en Duitsland erbij. De rand van het scherm loopt zacht weg.
- **De uitkijkpunten hebben een rond icoon en een hover die zegt wat je er haalt (#886, #902).** Het platgedrukte ovaal is een scherp, rond oog geworden; de hover noemt de streek die je ermee opent en waarom je erheen gaat (ontdekken, de stempel en 10% sneller reizen).
- **Het eerbetoonbankje staat weer op de kaart (#916).** De westelijke overgang naar Friesland bij Visvliet wordt nu op de weg zelf gevonden, ook als de wereldeinden aan de tegelrand geen westpunt opleveren; het bankje, het bord en Beppes huis staan weer op de bekende droge, vrije berm en de kaart-marker is er ook voordat je er geweest bent.
- **De kaart-hover geeft logische context (#887).** Bij een weg zie je de straatnaam met de plaatsnaam, bij een buurdorp of Waddeneiland de naam van dat object zelf; op zee en in een buurprovincie verschijnt nooit meer het dichtstbijzijnde Groningse dorp.
- **De buurtgrenzen op de minikaart staan stil (#885).** Ze liggen op een vast wereldraster en worden als één doorlopende lijn getekend, zodat ze niet meer met de speler mee trillen; de provinciegrens op de minikaart is doorgetrokken in plaats van gestreept.
- **Het Escape-menu vertelt zelf waar je bent (#911).** De rail heeft drie groepen met een kop en het aantal onderdelen erachter (Spelen, Jij, Systeem) en de kop van het blad zegt in welke groep en op welke plek je staat; elke sectie heeft één korte zin die zegt wat je er doet. Dezelfde twaalf onderdelen, alleen gegroepeerd en benoemd.
- **Spelen is een instelling geworden (#897) en het Overzicht is een rustig beeld (#896).** Verkeer, geweld, rijden en de kaart staan nu onder Instellingen > Spelregels, naast de moeilijkheid; de volumes en de losse luidsprekerhint zijn van Spel > Overzicht naar Geluid verhuisd. Wat overblijft op Overzicht is waar je bent, hoe ver je bent, wat er in de buurt is en wat je bijna haalt.
- **Hoe moeilijk het spel is, staat nu bovenaan Instellingen > Spelregels, met de gevolgen van elke stand ernaast (#891).** Ontspannen, Standaard en Uitdagend noemen hun tijd, hun medailledrempels en hun schade; de stand licht op en werkt meteen. De keuze stond verstopt onder Toegankelijkheid > Hulp.
- **De voorinstellingen zijn één heldere reeks Laag, Midden, Hoog en Ultra, als segmented control (#893).** De verwarrende namen Gemiddeld en Vlot zijn weg, de volgorde loopt van licht naar zwaar en onder de keuze staat in gewone taal wat die stand doet. De sleutels in de instellingen blijven gelijk, dus bestaande voorkeuren en de benchmark werken zoals ze deden.
- **Instellingen > Besturing is opgeruimd (#894):** muis, toetsenbord, controller, aanraken en in het spel staan als vijf blokken onder elkaar, met één rij die zegt hoeveel toetsen en knoppen je aangepast hebt (en één knop om alles terug te zetten), een lijst van de toetsen die vastliggen, en één blok met de toetsen die in meer dan één situatie iets doen (E is gebruiken, instappen, uitstappen en pikken).
- **Je ziet nu hoe ver je bent, overal met hetzelfde cijfer (#898):** een stil chipje naast je naam op de HUD, een blok onder de hero van Spel > Overzicht, een balkje op elke savekaart (daar telt het verhaal van dat spel) en een melding bij het hervatten van een spel dat al liep. Het cijfer op de HUD en het Overzicht komt uit het verhaal, de prestaties, de kaart en de gebieden samen; er is geen nieuwe teller en geen nieuwe opslagsleutel. Samen spelen: iedere speler heeft een eigen voortgang en ziet dat alleen op het eigen scherm, er gaat niets over het net.
- **De eerste-persoonstand blijft na in- en uitstappen (#890).** De camera op de ogen van je figuur is één voorkeur van de speler: stap je uit, dan kijk je niet ineens weer achter je figuur. Wie in de BINNENIN-filmcamera zat, houdt bij het uitstappen dezelfde blik. De trein houdt zijn eigen cabinecamera. Samen spelen: de stand is per speler en lokaal.
- **De garage zegt het duidelijker (#892):** onder het 3D-model staan drie blokken met een eigen kop (waar hij staat, de cijfers, de uitvoering) en de draaihint staat op een eigen strook onder het model in plaats van erachter, zodat geen enkele auto er meer overheen schuift.
- **Prestaties zegt nu iets en laat iets zien (#909):** bovenaan een kop met het percentage, een balk en vier getallen die iets betekenen (behaald, nog te gaan, bijna binnen, nog geheim); een rij die bijna is krijgt een eigen balkje en een categorie zegt in woorden hoe ver hij is. De definities en doelen zijn ongewijzigd.
- **De cheats zeggen meteen wat ze doen (#895):** elke rij draait zijn uitleg direct mee in plaats van pas in het paneel als je hem kiest, de prestatiesregel staat boven de lijst en bij een cheat die prestaties uitzet staat dat er in woorden bij. Een tweede klik blijft nodig voordat zo'n cheat aangaat.
- **Foto's heeft een echte lege staat (#910):** in plaats van een kaal "Meer opties"-blok met alleen uitleg staat er een uitnodiging met een icoon, één zin, de drie toetsen die je nodig hebt en één duidelijke knop om de fotomodus te starten.
- **Afsluiten vraagt eerst of je het zeker weet, met de melding dat je voortgang wordt opgeslagen (#915).** "Ja, opslaan en sluiten" sluit het spel; Annuleren of Esc laat alles staan. Mislukt het opslaan, dan blijft de bestaande keuze met "Toch sluiten" staan.
- **HUD- en menutekst is niet meer te selecteren (#889).** Slepen over het scherm gaf een blauwe highlight midden in het spel; alleen een echt invoerveld (zoeken, een naam typen, de coopcode) houdt zijn selectie.

## [0.61.0] - 2026-11-14

- **De koude start is verder teruggebracht: het laadscherm rijdt nu een ruimere ring rond het startpunt voor (320 m i.p.v. 200 m) en tekent de warm-up-palette echt één keer onder beide lichtstanden.** Daardoor verdwijnen de eerste-draw-piek en de oude Canvas2D-kosten uit het koude pad; de JS-heap bij de start is meetbaar lager.
- **De warm-up-objecten worden na de opening betrouwbaar opgeruimd, ook als er tijdens het tekenen iets misgaat.** De palette-groep wordt niet meer dubbel opgeruimd en de verwijzingen op de wereld blijven niet hangen; dat scheelt geheugen in lange sessies.
- **De routegraaf wordt niet meer elke seconde herbouwd terwijl de wereld nog stroomt: hij wacht tot de wegen- en gebouwenlagen een seconde stil zijn, met een bovengrens van 4 s.** In een stilstaand profiel verdween de graafopbouw uit de top en zakte de gemiddelde frametijd van 37,6 naar 17,5 ms (p95 83 → 17 ms); de routekwaliteits- en ribbontests blijven groen (#804).
- **De HUD- en aanraaklayout is op de gemelde schermen opgelost (#881, #877, #876, #867, #869, #870, #868):** vliegpaneel en lesbord botsen niet meer op 360×800 en 800×360, het doel heeft op 1024×768 weer breedte, actie-uitleg wrapt, straatpraatbellen en naamkaarten blijven binnen beeld en menu-/HUD-tekst zakt niet onder 12-13 px.
- **De minimap ververst op een dure kaart (spoor of ver uitgezoomd) op 20 fps in plaats van 30 fps; lichte kaarten houden hun 30 fps.** In de HUD-submeting halveerde de minimapkost op spoor van 6,2 naar 2,9 ms per frame en zakte de p95 van 66,7 naar 33,4 ms; de gewone HUD-fasen kosten samen ~0,25 ms. (#804)
- **Samen spelen is altijd online en vraagt bij de eerste start om een verplichte naam én een verplicht, niet vooraf aangevinkt toestemmingsvinkje voor de onlineverbinding (STUN/brokers); de kaart is met Tab en Enter te bedienen (#530, eigenaarsopdracht, ADR 0038).** Na Doorgaan staat `onlineMeedoen` op true en start automatisch een eigen online sessie (ook met één speler); de speler wordt niet bij een onbekende openbare sessie ingedeeld.
- **Een prestatie komt nu binnen als een grotere badge met stralen, vonken, een gouden gloed bij medailles en een oplopende titel, met een eigen synthesizer-fanfare in plaats van een gewoon piepje (#840).** De kaart respecteert "Beweging beperken" en `prefers-reduced-motion`, blijft in de bestaande HUD-zone en het bestaande budget, en de Nederlandse teksten en prestatiedefinities zijn ongewijzigd; het geluid volgt de Effecten-volume-instelling en de mute-knop.
- **De disclaimer noemt geen andere games of uitgevers meer.** README, NOTICE.md en het Over-scherm zeggen nu generiek dat GDE een gratis fanparodie is en niet gelieerd aan een andere gameontwikkelaar of -uitgever. De oude merknamen zijn uit de speltekst, de publieke documentatie en de releasenotes verdwenen; onderzoeks- en archiefdocumenten blijven als bron en historie (#72).
- **De credits noemen nu alle mensen die meehielpen, op volgorde van bijdrage, inclusief iedereen die toegang had maar niets in de commits deed.** AI-assistenten staan niet bij de credits maar bij de tech-stack. Zie [docs/CREDITS.md](docs/CREDITS.md).
- **Door de ramen van voertuigen zie je nu een interieur, ook als ze verder weg staan (#833).** Auto's, bestelbussen en vrachtwagens hebben hun cabine in drie detailniveaus: dichtbij het volledige interieur met dashboard, stuur, hemel en spiegel, halfverwege de stoelen en het dashboard, en in de verte alleen de vulling. De buspassagiersruimte heeft dezelfde trap, met reizigers alleen dichtbij. Elk niveau is één gedeelde geometrie per voertuigsoort en er worden per beeld hooguit een paar nieuwe interieurs gebouwd, zodat een straat vol geparkeerde auto's geen hapering geeft.
- **Eerste persoon in de hele game (#833).** Met C (in de browser G) speel je door de ogen van je figuur: te voet en in elk voertuig, vrij rondkijken met de muis, en in een auto zie je dashboard, stuur en de wereld door de ruiten; je eigen lichaam staat dan niet in beeld. De stand staat onder Camera & richten en wordt per apparaat bewaard. De filmcamera's (V) blijven zoals ze waren.
- **Samen spelen: de camera is per speler en lokaal (#833).** Iedere speler kiest zelf de eerste-persoonstand; de interieurs blijven alleen beeld en gaan niet over het net, dus een gast ziet ze in de eigen wereld en het snapshot verandert niet.
- **Ook de rest van de voertuigen heeft nu een interieur (#847).** De trekker, helikopter, het vliegtuig, de maaidorser en de laadmachine hebben een eigen cabine of cockpit met dashboard, stuur of yoke en stoelen; boten met een roef of stuurhut zijn van binnen ingericht; de gelede bus heeft ook in de achterwagen stoelen en reizigers; andere treinen tonen hun rijtuigen van binnen; een wrak heeft een kapot interieur (verkoold, scheef, met opengebroken glas); en laadruimtes en kofferbakken zijn gevuld en te zien als de deur of klep open of los is. Alles met dezelfde afstandsniveaus en gedeelde geometrie als de eerdere interieurs, zodat het niet aan de frametijd knaagt.
- **Samen spelen: ook de nieuwe interieurs zijn alleen beeld (#847).** Ze worden per client uit het voertuigmodel gebouwd en gaan niet over het net, dus elke speler ziet ze in de eigen wereld.
- **Kaart en minikaart laden weer schoon: de streekfilter werd op twee plekken gebruikt vóór hij bestond (#848).** De fout kwam pas boven bij de beeldcontrole; de kaart, minikaart en Te doen werken daarna zonder consolefouten.
- **De Hogelandrit, de wrakduikplekken en de vijf onderdelen zijn nu vindbaar (#848).** Ze hebben een eigen icoon op de kaart en minikaart, een E-prompt waar dat past, en een rij in Te doen met de dichtstbijzijnde plek. De wrakduik krijgt bovendien een korte visuele duikscène.
- **De eerste dag heeft nu een korte checklist in de hulp en een eenmalige kaart na de eerste missie (#841).** Kleding, spuiterij, garage, waypoint en uitkijkpunten staan bij elkaar; geen nieuwe teller.
- **Nieuw: de Hogelandrit, één streekuitdaging met een voertuig van Warffum via Usquert naar Uithuizen (#835).** De rit gebruikt de bestaande waypoint, HUD en medailles; onderweg uitstappen stopt de rit.
- **Vijf onderdelen liggen verspreid over de provincie; wie ze allemaal vindt, laat bij de garage een Eigen Maaksel bouwen (#837).** De auto wordt per save bewaard en heeft een eigen naam; bij een slotwissel past de garage zich aan. De onderdelen zijn per speler, de auto is een bestaand model met een eigen kleur en naam; geen nieuwe munteenheid.
- **Drie wrakken in de Wadden en het Lauwersmeer zijn nu te bezoeken; elke duik levert een vondst voor je album (#839).** Je kunt ook vanaf een boot of zwemmend naar het wrak duiken, zodat het Lauwersmeerwrak zonder droge oever bereikbaar is. Eén per plek, per speler opgeslagen in de bestaande prestatieset.
- **Spuiterij en garage hebben nu een cooldown voordat ze je sterren weer wissen (#838).** De kledingkast had al een eigen cooldown; nu geldt voor platen, spuiten en de garage dezelfde wachttijd.
- **Reizen: met 5 zet of wis je je routepunt naar je eigen doel, en de kaart biedt nu een taxi met prijs en aankomsttijd (#836).** Een verhaalmissie houdt zijn eigen route; de taxi is een gewone reisoptie en geen menuteleport.
- **Een onbekende streek verbergt nu ook zijn bijbanen, vondsten en overige spots (#834).** Eerder bleven die iconen op de kaart en minikaart staan terwijl alleen de activiteiten verborgen waren; nu ontdek je ze samen met de streek. Wegen, water, je positie en de missies blijven zichtbaar.
- **Na een bui verschijnt een zachte regenboog in de bestaande sky-shader (#840).** Geen nieuwe weersoort, geen extra mesh en geen orkanen; de regenboog fadet vanzelf uit.
- **Een stil eerbetoon aan de westrand van de kaart (#832):** op de laatste Groningse plek aan de weg naar Kollum staat een houten bankje met een koperen plaatje ("Goed ite!" — "Eet goed."); net over de grens staat een klein verzonnen Fries huisje met een tuin, een vogelhuisje met duiven en een tuinbankje. Het tuinbankje is een rustpunt: volle gezondheid, je eigen voertuigen in de wereld gerepareerd en alle wapens. Het bankje heeft een eigen icoon op de kaart en de minikaart, en bij aankomst komt de verborgen prestatie "Goed eten". Het plekje staat ook in Te doen onder Ommeland; een klik op het icoon zet het als doel en route, en de cheat "Overal en nergens" brengt je er vanaf het begin. Samen spelen: de plek komt uit dezelfde weg- en grensdata en is voor iedereen zichtbaar; kaartjes, prestatie en gift zijn per speler.
- **De aftiteling eindigt met een in-herinnering-kaart (#832):** haar hoop in het Fries met de Nederlandse regel, en een warm antwoord dat haar steun eert — twee stemmen naast elkaar, zonder echte naam of persoonsgegevens. Alles verzonnen.
- **Na het verhaal wijst de automatische route één keer naar het huis van Tammo's beppe (#832), vóór de uitdagingen.** Zo krijgt het eerbetoon aan de westgrens een plek in de geleide route; de kaart en Te doen wijzen er ook heen. Tammo noemt haar in één korte regel. Samen spelen: de gids draait bij de opener, zoals het hele verhaal; de plek is voor alle spelers zichtbaar en de kaartjes zijn per speler.
- **Begin hier toont alleen dingen die nu te doen zijn (#844):** doelen die nog moeten wachten ('later') of nog op slot zitten ('slot') komen niet meer in de drie suggesties, en lekken daardoor ook geen verhaal.
- **De automatische navigatie wisselt weer missie en side-activiteit af (#845):** na M10 volgt een bietenoogst bij Hoogkerk en na M16 een kermisrit op de Grote Markt; allebei stil (geen stem) en over te slaan. Een oude opgeslagen stand blijft staan waar hij stond: het verhaalformaat is v2 en een v1-stand wordt bij het laden op de juiste plek gezet; een gast met een oude stand verliest zijn verhaal niet.
- **Alle negentien loopbanen met een echte eerste klus beginnen geeft de blijvende titel "De Duizendpoot" en eenmalig €750 (#846).** Bij de verhaalstap die een loopbaan noemt verschijnt eenmalig een stil kaartje met de eerste klus en de startplek; Te doen heeft een rij Loopbanen (dus ook in Begin hier) en het Loopbanen-scherm toont "x van 19 eerste klussen". Een gestart vak zonder eerste klus telt niet mee; de #431-poort blijft zoals hij was. Samen spelen: loopbanen, kaartjes, teller en beloning zijn per speler en per apparaat; de €750 wordt nooit gedeeld.

## [0.60.7] - 2026-11-12

- **De desktop-app draait op Electron 45.2.3 (was 44.9.3).** Die versie bevat de beveiligings- en stabiliteitsfixes van de nieuwere Chromium/Node-basis; de app, de packaging en de verhaaltest zijn opnieuw getest.
- **Zonder geometry-worker (fallback) crasht het terrein niet meer: het terreinmateriaal zit nu consequent in `userData` i.p.v. op een Group.** Daarmee blijven ook de oeveropbouw en de weer-/lichtupdate werken als de worker niet beschikbaar is.
- **De vaste opening-assets worden nu echt tijdens het laadscherm voorgecompileerd.** Acteurs, keuken en props gingen via de warm-upqueue door beide lichtstanden, zodat de eerste montageshot ze niet alsnog hoeft te linken.

- **De opening-assets worden nu tijdens het laadscherm echt getekend (onder beide lichtstanden) in plaats van alleen gecompileerd.** Daarmee verdwijnt de eerste-draw-shaderpiek in de openingsfilm: de grootste frames in de filmmeting zakten van ~2,7-3,1 s naar ~0,9-1,1 s, en er kwamen in de pieken geen nieuwe shader-programma's meer bij. Het laadscherm wordt er ~10-20 s langer van (de eerder gekozen ruil); de getekende assets blijven tot de film en worden daarna opgeruimd.

- **Shaders worden nu écht vóór de start gecompileerd: een Group met een los materiaal liet `renderer.compile()` crashen, waardoor de hele voorcompileerstap stilletjes werd overgeslagen en de film per shot alsnog shaders linkte.** Het terrein bewaart zijn materiaal nu in `userData` en `precompilePrograms` slaat niet-draw-objecten tijdelijk over. In de geforceerde filmmeting ging het eerste blok van ~10 naar ~55 fps en het laatste van ~30 naar ~57 fps; de load compileert nu 433 ms shaders in plaats van 14 ms (en de openingsfilm start sneller: introWarm ~20 s, gameStart ~47 s).

- **De trailer-montage is terug als opening (C00.1), maar met performance-vangnet.** De montage draait weer als eerste bedrijf van het verhaal. Om hem soepel te houden worden de montagetegels en gebouwen al tijdens het laadscherm voorgereden en de vaste opening-assets voorgecompileerd; tijdens de film blijven fijn straatmeubilair, landleven, perronpubliek, evenementen, werven en de parkeerlaag weg (verhaalcontent en hoofdbeeld blijven); en een shader die voor het eerst linkt blokkeert de spellus niet meer (#804). Het laadscherm duurt daardoor langer — de eerder gekozen ruil — en de film hapert niet meer met frames van seconden.

## [0.60.6] - 2026-11-11

- **Geen secondenlange freeze meer als een nieuw shaderprogramma voor het eerst in beeld komt (#804).** De spellus wacht niet meer synchroon op het linken van een shader; in de meting zakte de blokkerende `getProgramParameter`-piek van 1,5 s naar vrijwel nul.

## [0.60.5] - 2026-11-10

- **Minder haperingen als je door de stad rijdt: de straatmeubel-streamer bouwt per beurt hoogstens twee nieuwe tegels in plaats van alle tegels in één keer (#804).** In de hitchprobe zakte de piek van 261 naar 32 ms en de p95 op de a7-route van 50 naar 33 ms.

- **De openingsfilm is lichter gemaakt: tijdens de montage blijven fijn straatmeubilair, landleven, perronpubliek, evenementen, werven en de parkeerlaag weg.** Die systemen kostten per shot shader-links en bouwwerk. In de meting ging het aantal frames in de eerste 30 s van de film van ~819 naar ~1206 (+47%) en draaiden de meeste 5 s-blokken op 37-60 fps in plaats van 3-44 fps; na de film komen alle systemen direct terug. Twee shaderpieken (3,0 s op ~11 s en 1,3 s op ~15 s) blijven nog over — volgende stap.

## [0.60.4] - 2026-11-10

- **Mobiel landschap: de voertuignaam wijkt boven de rechterknoppen (niet meer onder "Instappen") en de wapentekst is minstens 12 px op het scherm (#828).** Gemeten op 360×800, 800×360 en 390×844: `issues: []`, `hud: []`, `smallText: {}` voor voet, gezocht en de menu's.
- **De moeilijkheidscurve van de late missies is gelijkmatiger (#829).** M06 telt alleen de gekozen inbraaktak en heeft een rustpunt na de entree; M20 hervat na het fierljep-duel en heeft kortere verdedigings-houdmomenten; M26 en M30 hebben iets kortere houdmomenten. Missie-ID's, beloningen, medailles en records blijven ongewijzigd; de cijfers en ontwerpregel staan in `docs/MISSIEBALANS.md`.
- **De diensten volgen nu de moeilijkheidsstand (#800).** Bij de vluchtdienst en rondvaart schuift de extra tijd in de dienstregeling mee en komen de medailles uit de geschaalde drempels; bij de machinist schuiven de scoremedaille, de perrontolerantie en het perronvenster mee. Standaard is exact het oude gedrag; de beloning volgt de medaille die je in die stand haalt.
- **Het laadscherm zet nu ook de openingsfilm klaar: de tegels van de montageplekken worden geladen en vastgehouden, de gebouwen daar voorgebouwd en de vaste opening-assets (acteurs, keuken, duiven, props) één keer gecompileerd.** Dat kost op een gewone machine ~25-30 s extra laadtijd; de montage hapert daardoor veel minder (het aantal frames in de eerste 30 s meer dan verdubbelde) en na de film begint het spel op volle kwaliteit. De laatste shaderpiek bij een enkele shotwissel is nog in onderzoek.
- **Tijdens de openingsfilm en cutscenes worden de wegdek-knooppuntindex, het kruispuntmodel, de routegraaf en de verkeersgraaf niet meer per wijkwissel herbouwd.** De oude versie blijft tot de scène klaar is; daarna halen de gewone, over frames gespreide herbouwen het in. In het profiel verdwenen `fillNodes` (~0,35 s) en `junctionModel` (~0,1 s) uit de top, en de p95-frame van de eerste 5 s zakte naar ~330 ms.
- **Herhaalmissies betalen naar inhoud: korte missies leveren minder klusloon op dan lange (#830).** Films, plannen en keuzes tellen niet mee en een getimede stap telt zwaarder; de lange verhaalmissies houden hun 50%, korte missies zakken naar de vloer van 25%. Zo is "herhaal de kortste missie" niet meer automatisch de beste geldroute.

## [0.60.3] - 2026-11-09

- **Mobiel: de contextchip blijft op 360×800 binnen het scherm, en de mobiele meting telt verborgen screenreadertekst (`.hud-mate-txt`) niet meer als kleine HUD-tekst (#826, regressiecontrole 0.60.2).**
- **De spellus vraagt het volgende beeld nu vóór het werk van dit beeld aan (#804).** Een lange staart of een fout in de staart kan de cadans daardoor niet meer laten stoppen; de perf-meting geeft voortaan ook de frame-emmers en de CPU-druk per beeld mee, zodat een volgende meting wachten van werk kan scheiden.
- **De startkaart noemt de medaille-eisen nu per moeilijkheidsstand, uit dezelfde schaalbron als het spel (#800).** Op Ontspannen en Uitdagend staan de eisen die de activiteit echt vraagt (punten, seconden, kilo's en procenten, met dezelfde afronding); Standaard blijft exact de oude tekst en de hoverregel/Te-doen gebruiken dezelfde bron.

## [0.60.2] - 2026-11-09

- **Moeilijkheid werkt nu ook buiten het skatepark: zwembad, klimtoren, carillon, hengelen, pannenkoekenschip, waterski en de fietsronde schalen hun tijdslimiet en medailles per stand, en verhaalmissies hun tijdslimiet, vensters en medaille-eisen (#800).** Standaard is exact het oude gedrag; records staan per stand apart en oude opgeslagen spellen blijven werken.
- **Samen spelen gebruikt geen eigen tweede rood/blauw meer: pings en passieve stand komen uit de bestaande statuskleuren en vormen, en alle invoer heeft één crème focusring (#809).**
- **Input-latentie is gemeten en vastgelegd: p50 15-16 ms en p95 17-21 ms op de testmachine, dus binnen het budget van één frame wachten; de meting warmt eerst op zodat streamingspieken niet als inputlag tellen (#827).**

- **Mobiel: aanraakknoppen zijn minstens 44×44 en Pauze/Meer staan in één rij, HUD-blokken en kleine tekst wijken voor de aanraaklaag, en de contextchip blijft binnen het scherm (#826).** Op 360×800 en 800×360 zijn de knop-issues en de HUD-overlap weg; de nowplaying-tekst is minstens 12 px. De contextchip blijft nu ook op 360×800 binnen het scherm.
- **De kaart verbergt per speler de streken die je nog niet kent: van een onbekende streek blijven alleen de streeknaam, het streeklabel en de activiteiten-iconen weg; wegen, water, je eigen positie en de missies zie je gewoon (#825).** Kom je in een streek of kijk je vanaf een uitkijkpunt (E), dan staat de streek meteen op je kaart; zijn alle missies en uitkijkpunten van die streek gedaan, dan krijg je een stempel en reis je er op de kaart 10% sneller heen. De ontdekking en de stempel zijn per speler opgeslagen (`gde-verkenning-v1`, nooit in een savegame): een gast ontdekt op zijn eigen scherm en kan niets van de opener kapotmaken; de wereld en de uitkijkpunten staan voor iedereen op dezelfde plek.
- **De openingsfilm slaat de fijnste straatmeubels (OSM-hekken, heggen en geluidsschermen) even over.** Die regel kost per nieuwe wijk de meeste rekentijd (`pieceOnWayOrWater` was ~0,37 s in het profielvenster); na de film worden ze gewoon opgebouwd.

- **De openingsfilm hapert minder: tijdens de montage wachten de wegennetwerk-opbouw, de verkeerslichten, de pedestriasites en de plaatsnaamborden op nieuwe tegels.** Die werden per wijkwissel midden in de film opnieuw opgebouwd en zorgden voor frames tot een seconde; nu blijven de bestaande versies staan tot de film klaar is en wordt de wegenindex over frames gespreid. In de profielmeting gingen de openingsframes van 18 naar 44 in dezelfde 5 s (gemiddeld frame 278 naar 114 ms).

- **De vraag "alleen of samen spelen" staat nu al boven het laadscherm en legt het laden niet meer stil.** Het antwoord wordt pas vlak voor de start afgewacht (met dezelfde time-out en Escape), het laadscherm blijft ondertussen zichtbaar met een duidelijke statusregel, en na de keuze zegt het wat er nog gebeurt.

- **De openingsfilm loopt soepeler: de kleurcorrectie zit weer in de overlay in plaats van in een CSS-filter op het 3D-beeld.** Dat filter kostte op de echte GPU meetbaar fps tijdens de montage (ongeveer 5 -> 11 fps aan het begin en 11 -> 28 fps richting het eind in de test); de montage houdt zijn kleurtoon via de bestaande grade-laag.

## [0.60.1] - 2026-11-09

- **Een trekker in het Ommeland stopt je niet meer zonder botsing (#823).** De onzichtbare contactdoos van de aanhangwagen stond op de trekker zelf in plaats van 6,4 m erachter; langsrijden in de andere baan en achter de trekker blijven nu vrij, de echte aanhanger stopt je nog wel.
- **De eierenmissie is eerlijk: vol gas op de trekker (bijna 40 km/u) breekt niets meer (#824).** De grens ging van 30 naar ruim 40 km/u, de missie-HUD toont je snelheid met "max 40", waarschuwt boven 38 en een vaste regel op het scherm legt gas, remmen en uitstappen uit.
- **Op een MacBook Air M1 start het spel nu op de preset Vlot (Hoog's look, korte zichtafstand) en heet de hoog-stand niet meer op 2x Retina-resolutie te draaien (#804).** Het advies zet een basis-M1 als Gemiddeld in plaats van Hoog; Gemiddeld, Vlot met 75% resolutie en Laag zijn de zuiniger trappen.

- **De vluchtboot bij de museumroof kan weer vooruit varen (#822).** De boot kiest zijn aanlegplaats en koers pas als de kaart rond het water geladen is, vaart niet meer tegen kadebebouwing op en draait na de startscène zo nodig naar vrij water; de missie wacht daar kort op in plaats van de bootstap zonder boot af te ronden.
- **De kerken, molens, borgen en andere herkenningspunten in de provincie hebben nu een album: kom binnen zeventig meter en het punt komt eenmalig in je verzameling, met een korte melding en de stand per soort (#820).** "Te doen" toont hoeveel van de 583 punten je gezien hebt en wijst de route naar het dichtstbijzijnde open punt; de teller is per speler en er is geen nieuwe werelddata voor nodig.
- **Onder Spel > Overzicht staat één inklapbaar blok "Je voortgang": loopbaan, bijbanen en Veroverd naast elkaar in gewone taal, uit de bestaande systemen (#821).** Eén zin legt het verschil uit: herhalen maakt één baan beter, variëren maakt je loopbaan breder, en alles in een gebied maakt je wijkheld. Geen nieuwe teller of opslagsleutel.
## [0.60.0] - 2026-11-09

- **De stad wordt bij het starten gestreamd in plaats van in één keer opgebouwd.** De productiewereld is weer sparse; de benchmark op een schone machine zakt daardoor van 3,5 naar 2,9 GB JS-heap en wint enkele fps, terwijl de tests een dichte kaart blijven gebruiken.
- **Minder lange frame-hitches als de ring en viaducten binnenstromen (#804).** De wegopbouw is per frame gecapt (4 wegen, 8 tijdens streamen) en respecteert de tijdslimiet ook voor koude wegen; de road-piek in de hitchprobe daalde van 0,9-1,7 s naar 0,27-0,84 s.
- **Samen spelen legt 1+1=3 uit vóór de start (#811).** In de wachtkamer en op de startkaart staat één regel: elke extra speler geeft alle spelers 50% meer loon, tot 3×; de bedragen zijn ongewijzigd.
- **De ontspannen rondvaart is een passagiersrol met gedeelde fooi, en een gast bij een bijbaan die alleen de speler die het spel opende kan doen krijgt de eigen-plan-tip (#819).**
- **Moeilijkheid: Ontspannen, Standaard of Uitdagend in de instellingen, met de stand op de startkaart en per stand gescheiden records (#800).** Standaard is exact het oude gedrag; het skatepark volgt de stand al, de andere activiteiten volgen later.

- **Te doen begint met "Begin hier": de telling en de drie dichtstbijzijnde dingen (#813).** Bovenaan staat hoeveel er nog te doen is en wat de eerstvolgende aanbeveling is; de drie dichtstbijzijnde missies, activiteiten of bijbanen zijn gewone, klikbare rijen. De keuze is een pure functie met een Node-test.
- **Een mislukte missie zegt nu dat je niets verliest (#814).** In de faalbanner staat "Verlies: geen — je geld en voortgang blijven van jou", solo en in Samen spelen, zonder bedragen of verzekeringen.
- **De kaart-hover van een activiteit noemt het doel, de bronzen eis en de beloning (#815).** De regel komt uit dezelfde startkaarttabel, blijft binnen het tekenbudget en valt bij een te lange regel terug op doel plus brons.
- **De eierrit van Geesje is eerlijk: vol gas mag tot 40 km/u (#824).** De tractor rijdt op topsnelheid onder de breekgrens, de HUD toont je snelheid en de limiet, waarschuwt ruim vóór de grens en de rij- en remhint blijven tijdens de rit permanent in beeld.
- **Kiekdoar meldt ontsnappen en topsnelheid (#812).** Ben je na een achtervolging van minstens twee sterren ontsnapt, dan komt er één Kiekdoar-melding; een nieuw topsnelheidsrecord boven 120 km/u haalt hoogstens één keer per vijf minuten de krant. De twee koppen zijn tekst-only (geen opname), de bestaande berichten en cooldowns blijven zoals ze waren.
- **Kiekdoar reageert op overvallen en gewonnen races (#818).** Een geslaagde heistmissie en een eerste plaats in de kart-, ring- of solo-zeilrace tellen in je eigen opgeslagen spel (ook na laden) en leveren één lokale telefoonmelding op, via dezelfde cooldowns. Nieuwe koppen hebben geen stem; de volgorde blijft sterren, ontsnappen, snelheid, overval, race, schade, kills, missie.

- **De uitslag van negen attracties noemt nu de volgende medaille-trede: "nog 0:04 tot zilver", "nog 0,3 kg tot zilver" of "nog 1 slag tot brons" (#816).** Discgolf, pitch & putt, carbid, botsauto's, hengelen, klimtoren, zwembad, pannenkoekenschip en waterskiën gebruiken dezelfde regel; bij goud staat er geen "alle drie gehaald"-regel meer in de uitslag.
- **Ook carillon, wandeling en regatta noemen de volgende trede, in hun eigen eenheid: "nog 5% tot zilver", "nog 0,3 m/s tot zilver" en "nog 0:12 tot zilver" (#817).**
- **De eerste minuten lopen nu vrijwel op volle snelheid: de routegraaf, de verkeerslichten, de straatmeubels en borden en de pedestriasites worden niet meer bij elke gestroomde tegel opnieuw opgebouwd.** Die vier netwerken bouwen pas opnieuw als de tegelstroom rustig is. In de browsertest op een schone machine draaiden de eerste seconden na de opening op ~59 fps in plaats van ~14; de opening zelf blijft het zwaarste stuk.
- **Schermnarratie: met de instelling onder Toegankelijkheid leest een schermlezer doelwijzigingen, lage gezondheid, politie-sterren en plaatsnamen voor (#802).** Hooguit één boodschap per 1,2 seconde; menu's en de kaartzoeklijst waren al bedienbaar.
- **In de PvP-arena reageert een gast sneller: zodra twee spelers niet-passief zijn, gaat de interpolatievertraging van 120 naar 60 ms (#806).** Buiten een gevecht blijft de gewone 120 ms staan.
- **De HUD-statuschips zijn 12 px en de TV-overlay gebruikt eigen kleurtokens in plaats van losse hexen (#803).** Op een telefoon hebben de vaste HUD-teksten nu een vloer van 12 px op het scherm (was 11). De overlay blijft een bewuste HUD-uitzondering qua typografie.
- **Zoekresultaten op de kaart zijn op een touchscreen aantikbaar, en de aanraakbedrading van winkel, telefoon, kaart, minigames en spelstanden is met een test vastgelegd (#805).**
- **Op een telefoon opent Besturing meteen op het tabblad Aanraken en het pauzemenu heeft in staand een eigen smalle indeling; de oude "Draai je toestel"-banner is weg (#805).**
- **Uitlegkaarten hebben een instelbare leestijd en voertuigen een stuurgevoeligheid (#801).** Onder Spel > Hints & uitleg kies je Normaal, Ruim of Geen timer; bij "Geen timer" blijft een uitleg- of leskaart staan tot je klikt of Enter geeft. Onder Instellingen > Besturing staat een schuif "Stuurgevoeligheid". In het pauzemenu onder Hulp lees je de laatste uitleg en tips terug in het tekstlog. Op een touchscreen tonen bevestigingsvensters en knoppen geen toetsnamen meer.
- **Het spel bouwt de grond onder Groningen niet meer bij elke start opnieuw op.** De build bakt die grond één keer (2,8 MB); het opstarten scheelt op een gewone machine ruim twee seconden, op een trage computer meer. De webversie haalt dat bestand eenmalig op en daarna uit de eigen cache; zonder het bestand bouwt het spel de grond zoals voorheen.
- **Het spel begint meteen na het laadscherm; de garage-, café- en winkeldeuren in de Ommelanden verschijnen even later (#750).**
- **De vraag over Samen spelen bij de eerste start heeft nu een knop Later en Escape (#751).** Het spel blijft niet meer op 100% hangen en slaat niets op zonder bewuste keuze.
- **Als het laden écht vastloopt, toont het laadscherm na verloop van tijd een fout met Opnieuw laden (#749).** Een geminimaliseerd venster haalt de start niet meer onderuit.
- **De webversie laadt de spelbestanden niet meer twee keer bij de eerste start (#757).** Alleen de pagina en de lettertypen worden nog vooraf bewaard; de ruim 900 spelscripts komen pas in de tijdelijke opslag wanneer het spel ze nodig heeft. Dat scheelt bij een nieuwe versie bijna 900 extra verzoeken en enkele megabytes data.
- **De stadswagen worden weer in de geometrie-worker opgebouwd in plaats van op de hoofdthread (#753).** Minder haperingen en sneller wegen in beeld.
- **De verre stad blijft na het streamen van een tegel zichtbaar (#755).** Cutscene, luchtfoto en wijde zichtafstand houden hun gebouwen.
- **Minder haperingen na het streamen van tegels: de routegraaf en de waterindex worden niet meer bij elke tegel opnieuw opgebouwd (#754).** Kruispuntmarkering en -aansluitingen kloppen daarna weer.
- **Water blijft niet meer permanent dicht op een trage computer of in de zuinig-stand (#756).** Het watermasker ververst nu ook als alle beelden traag zijn.
- **Bomen van een zojuist gestroomde tegel verschijnen nu meteen, ook als je stil staat (#786).**
- **Boomcontrole in bosrijke gebieden draait alleen nog als er echt iets kan veranderen (#760).** Minder haperingen bij stilstand.
- **De verkeers-AI, voetgangers en dieren zoeken elkaars buren één keer per frame (#752).** Dat scheelt honderden zoekopdrachten per frame.
- **De schaduwkwaliteit past zich rustiger aan (#792), en mensen en voertuigen gebruiken na veel wissels minder videogeheugen (#787, #788).**
- **Politieauto's tijdens een achtervolging blijven rijden in plaats van af en toe stil te vallen (#785).**
- **Auto's beginnen een inhaalmanoeuvre niet meer te vroeg als er nog een tegenligger op ongeveer 30 m aankomt (#791).**
- **Nieuwe propjes in de Ommelanden (wereldeinden, dorpen, stadsleven) zijn meteen botsbaar zodra ze verschijnen (#794).**
- **Op snelle schermen (120/144 Hz) zakt de automatische kwaliteit in de zuinige modus niet meer onnodig naar beneden (#793).**
- **Als je iemand uit een sessie zet, krijgt de sessie een nieuwe kamercode (#779).** Die speler kan niet met de oude code opnieuw binnenkomen; de andere spelers blijven gewoon zitten.
- **Openbare sessies kunnen niet meer overlopen door join-verzoeken (#778).** Er staan hoogstens vier aanbiedingen tegelijk open en elk verloopt na 30 seconden als er niemand komt.
- **Sluit je aan via de openbare lijst, dan controleert het spel na het verbinden of je bij de sessie bent die je koos (#777).** Klopt dat niet, dan stopt de verbinding met een waarschuwing.
- **Aansluiten bij een sessie lukt nu ook als jouw klok en die van de andere speler enkele minuten verschillen (#782).**
- **De openbare sessielijst en het join-verzoek hebben een nieuwe indeling (#795).** Gebruik dezelfde versie als de andere spelers; dat was al de regel voor Samen spelen. Onder water is het join-antwoord nu aan een sleutel van de sessie gebonden, zodat een derde je niet naar diens kamer kan sturen.
- **De kaart blijft soepel in Samen spelen (#759).** Bewegende medespelers en politie laten de labels en straatnamen niet meer elke frame opnieuw tekenen.
- **De vraag bij Nieuw spel met een volle opslag zegt nu eerlijk dat ook de herstelkopie van het oude spel wordt gewist (#780).**
- **Een nieuwe wijkkaart wordt nu meteen bewaard, ook als er verder niets verandert (#790).**
- **Na het laden van een opgeslagen spel staat de missie-HUD er meteen goed op (#789).** Triggerring, checkpointteller en samen-indicator verschijnen zonder dat de missie eerst hoeft te wisselen.
- **Het verhaal loopt na een loopbaan of andere afgeleide stap meteen door (#758).** De volgende stap bleef soms staan.
- **G-Music houdt na een lange radiosessie nog steeds maar drie nummers klaarstaan (#761).** De rest wacht tot het aan de beurt is, wat op lange sessies mediabuffer-geheugen scheelt.
- **Een scène die op je wacht — bijvoorbeeld als je even wegloopt — wordt niet meer na twintig seconden overgeslagen (#771).**
- **De Skûtsje-sprint begint altijd op de kade van de Oosterhaven (#766).** Ook op een wereld die net iets anders is opgebouwd.
- **Ruim 550 ontbrekende stemregels zijn ingesproken.** De verhaalregels die nog alleen tekst waren (en de wachtrij die daarop stond) hebben nu een opname; 20 regels wachten nog op een Groningse spreektekst en blijven tekst.

## [0.58.0] - 2026-11-07

- **De verhaaleindkaart en de mist zijn gerepareerd.** De eindkaart van Deel 3 wist de verhaalstand zodat Deel 4 niet doorstartte; de mist-ontdekking rondt posities af en slaat NaN over.
- **Het Over-scherm opent met een samenvatting van deze release (#612).** De nieuwste versie staat bovenaan; de rest van de changelog zit achter Alles.
- **Een cutscene die tijdens het laden stopt, laat geen openstaande tegelpromise meer achter (#729).**
- **Racers vallen niet meer om als hun projectie leeg is (#312).**

- **Een helikopter of vliegtuig besturen werkt weer in Alleen spelen en als wie het spel opende (#555).** De bestuurinvoer zocht de gasten in een lijst die sinds de sessie van één een leeg object is, en gooide elke frame een fout.
- **Alleen spelen: de metgezel volgt weer (#559).** Zonder gast neemt de volg-AI Tessa over in plaats van het toetsenbord van plek 2; na stoppen komt de oude stand terug.
- **Alleen spelen: de controller houdt de gewone indeling (#560).** D-pad omhoog is weer de radio (en in een voertuig de alarmlichten), niet het stuur geven aan een gast die er niet is; de roepjes 7/8/9 staan uit.
- **Alleen spelen: 7/8/9 zet geen baken meer (#567).** Zonder medespelers verschijnt er geen zuil of HUD-regel meer als je roept.
- **De uitlegkaart Samen spelen verschijnt weer (#568).** Nieuwe spelers krijgen na de eerste missie weer de uitleg, ook in de standaardmodus Alleen spelen.
- **Samen spelen: je leest niet meer alleen wat niet kan (#684).** In de wachtkamer en bij de eerste "Meedoen?" staat wat samen wél kan (bijbanen, hengelen, boeren, pannenkoeken bakken, de beiaard, padel, karten, golf en meer); bij een activiteit die alleen de opener kan krijg je eenmalig een "eigen plan"-kaart met vier dingen die je zelf kunt doen.
- **Sessie starten is altijd besloten (#556).** Wie "Meedoen" kiest en zelf een sessie opent, staat niet meer ongevraagd in de openbare lijst; openbaar maken is een eigen keuze in de wachtkamer. Enter in het naamveld geldt niet meer als toestemming.
- **Zuinige modus maakt het beeld niet meer onscherp (#561).** De bewuste 30 fps-grens telt niet langer als trage GPU, dus de resolutie blijft staan; het tegelbudget en de solo-politie-optimalisatie doen weer mee.
- **Samen spelen-hub en het hart in de aftiteling werken beter met een schermlezer (#571).** De hubstappen zijn een wizard met een aangekondigde stapwissel in plaats van tabs zonder panelen; het hart is een afbeelding met een Nederlandse naam.
- **De testrunner toont bij een falende test weer de echte foutregel (#570).** De foutregel staat bovenaan in plaats van achter de laatste 25 regels.
- **Je nieuwe spel laadt na de herlaad niet meer het oude opgeslagen spel (#562).**
- **Een mislukt opslaan bij Afsluiten of Herstarten wordt niet meer genegeerd (#563).** Het spel waarschuwt en bewaart eerst.
- **Een spel dat je nu speelt kun je niet meer per ongeluk verwijderen (#564).** De autosave maakt het niet meteen weer aan.
- **Een gast die niets te bewaren heeft krijgt geen valse foutmelding meer (#579).** En een gast op een lege plek houdt geen dode schrijfplek meer over (#565).
- **Een controlepunt van een gast schrijft geen schade van de heldenauto van wie het spel opende meer in het eigen opgeslagen spel (#566).**
- **Alleen spelen schrijft niet elke minuut een volledig opgeslagen spel meer (#569).**
- **Instellingen uit een nieuwere versie worden niet meer bij de eerste wijziging teruggezet (#578).**
- **Opgeslagen spellen: verwijderen, autosave en wat een gast bewaart zijn duidelijker (#606).**
- **Laadscherm eerlijker (#600).** De bootbalk noemt de echte laadstappen en zegt op de laatste stap waarop hij wacht; bestemming, verhaal en tip zijn leesbare tekst voor schermlezers, de foto past bij de plek en de logo-ondertitel klopt weer.
- **Pauzemenu opgeruimd (#601).** De rail heeft drie vaste groepen zonder Over (Over staat onder Instellingen > Interface, met gevouwen nieuws en credits), Q/E en [ ] wisselen altijd het tabblad dat je ziet en de voetregel zegt wat er gebeurt.
- **Kaart op menuformaat (#602).** De actiebalk gebruikt de gewone menumaten en -kleuren, de eerste-keer-uitleg staat in de kaartkolom, de legenda is weer bereikbaar via Lagen en de zoemknoppen zijn groot genoeg voor touch.
- **Telefoon: één berichtenlijst met ongelezen berichten en gesprekken om terug te lezen (#603).** Verhaal > Personages begint met alle ongelezen berichten; een gemist gesprek staat regel voor regel in de geschiedenis en Esc opent het ook als de kaart al weg is.
- **Instellingen: herstellen vraagt eerst en is ongedaan te maken (#604).** Cheats staat alleen nog in de rail en het foutrapport heet nu Problemen onder Over, met een Nederlandse samenvatting en de technische details gevouwen. Elke rij heeft uitleg en Toegankelijkheid toont een proef van kleuren, lijnen en tekst.
- **Besturing: kort Toetsenoverzicht, uitleg in Hulp en een tabblad Aanraken (#605).** Zoeken zegt overal "niets gevonden" en de wachtstand bij het opnieuw indelen houdt de actienaam in beeld.
- **Activiteiten: één lijst met een Dichtbij-filter (#607).** Een rij opent altijd het detail, getallen hebben één vaste opmaak en de medaille staat met naam en al in de rij.
- **Verhaal: Personages toont alleen de mensen die je al kent (#608).** Daaronder staat één rustige regel met de rest; Veroverd begint met "Gebieden: 7 van 22 veroverd" en de statuskleuren volgen de kleurenblind-instelling.
- **Visboek en Boerderij dragen nu dezelfde sfeerband als Loopbanen (#609).** De boerderijschermen leggen de toetsen als toetsplaatje neer en lezen als kolommen in plaats van lange alinea's.
- **De Garage draait op elk apparaat (#610).** De draaitafel volgt naast slepen nu ook de pijltjes en de D-pad, met een hint die het laatst gebruikte apparaat volgt; de lijst toont meteen het silhouet van elk voertuig in plaats van een leeg vlak.
- **Prestaties en Foto's rustiger (#611).** Prestaties toont de voortgang nog maar één keer, als balk met het getal ernaast, met een icoon bij de cijfers en de medaille-naam als tekst; Foto's opent met de galerij en zet de uitleg achter "Meer opties".
- **Over blijft leesbaar (#612).** Het Over-scherm toont de nieuwste twee versies binnen het tekstbudget; de rest van de changelog zit achter "Alles", credits en licenties zijn aparte vouwen en de nieuwmarkering werkt weer in het pauzemenu.
- **Het startvangnet heeft weer een eigenaar en de CI-controle op ongedefinieerde namen is groen (#635).**

- **Scènes op dijken, viaducten en wierden staan weer op de grond (#730).** De handgemaakte camera's van missie-intro, dood, crash, vijf sterren en de Ommelanden rekenen met de hoogte onder de speler in plaats van met z=0.
- **Stem en ondertitels lopen gelijk met de scène (#731).** De voice-duren worden vóór het compileren van de scène verwerkt, zodat shots, cues en stemmen dezelfde duur houden; de stemmenbank probeert een mislukte download opnieuw in plaats van de rest van de sessie stil te blijven (#733).
- **Een scène met pause:true pauzeert nu echt (#729), en een gast stopt zijn oude scène netjes als wie het spel opende hem vervangt (#727).** De polsstok- en duifcamera bezetten geen scènewachtrij meer (#728), en de losse momenten starten niet meer tijdens een race, in duifmodus of op snelheid (#732).
- **Het laadscherm blijft niet meer op 92% hangen (#557).** De geometry-worker levert zijn resultaten tijdens de boot direct af, in plaats van te wachten op een spellus die nog niet loopt.
- **Thuiskomst in een geliefde buurt (#736).** Kom je terug in een buurt waar je herinneringen hebt, dan krijg je een korte thuiskomstfilm in plaats van alleen de wijkkaart.
- **Eén toestemmingsoverlay voor Samen spelen (#639).** De identiteit en de toestemming voor de openbare lijst staan in één overlay, zodat je niet per scherm opnieuw hoeft te bevestigen.
- **De wijknaam staat in titel, HUD en safehouse (#710).** Geen "Wijk 00" of "Wijk 14" meer in beeld.
- **Elke verovering eindigt in een intocht (#704/#705/#706/#708).** Een veroverd gebied levert geen los kaartje meer maar een skipbare tocht door de wijk van 20-40 s: overzicht, 3-5 stops op ooghoogte en een eindbeeld achter de speler met titel, vlag en geld. De film wacht op een rustig moment (geen missie, race, filmpje, menu of politie) en is één keer per speler te zien; terugkijken kan via Loopbaan › Veroverd en in de cutscene-preview.
- **Acht handgeschreven intochten (#707).** Centrum, Oud-Zuid, Oud-Oost, Oud-West, Nieuw-Noord, Zuidwest, Hoogkerk en Oud-Noord hebben elk een eigen scène met ankers, camera en drie regels; een veroverd gebied zonder eigen scène krijgt de korte generieke variant.
- **Veroverd heeft een eigen rij in het pauzemenu (#676).** Met de eerstvolgende drie taken, de titelregel en een catalogusregel die naar Te doen verwijst.
- **Het eerste bezoek aan een wijk is weer een kaart (#709/#725/#726).** De oude flyover is weg: je krijgt de korte kaart met een Rikus-regel en highlights binnen de echte buurtgrens, en de gezien-lijst gaat mee in je opgeslagen spel.
- **Buurten en wijken hebben elk één naam (#716/#710).** De 66 plekken van kaart en HUD heten voortaan buurt; de veroverlaag heet wijk (CBS-naam), en de prestaties en het kaartje volgen die keuze.
- **Cockpit en toetsen op één rand (#622).** De cockpit-rand en de toetsplaatjes gebruiken dezelfde vorm in elke HUD.
- **Vliegschool: rapportkaart en touchbediening (#623/#151).** De vliegschool heeft een rapportkaart per les en de aanraakbediening noemt de juiste knoppen.
- **Vluchtdienst: torenbord (#624).** Het vluchtdienstbord toont de toren en de dienst in één overzicht.
- **PvP: teamkleuren met een vorm (#625).** Teams zijn ook zonder kleur te onderscheiden; de teamkleur en -vorm staan in de HUD.
- **Boeren: keycaps, thema en contractkaarten (#626).** Het boerenwerk leest als één bord met dezelfde toetsen en een contractkaart per klus.
- **Heist: sfeerband en Esc-terugweg (#629).** De inbraak heeft een eigen sfeerband en Esc brengt je terug naar de vorige stap.
- **Machinist: twee borden in één (#632).** De machinist ziet dienst en trein in twee gescheiden borden naast elkaar.
- **Duiven-HUD (#630).** De duivenmodus heeft een eigen sfeer en een gastregel.
- **Kermis en reuzenrad op het bord (#627).** Kermis en reuzenrad gebruiken hetzelfde activiteitenbord en thema als de andere uitjes.
- **Carbid met gasfase en windregel (#628).** Het carbidschieten noemt de gasfase en de wind in de HUD.
- **Rustiger minimap (#638).** Hooguit tien iconen, politie als badge en maximaal drie cash- of plaatsnamen; Minimaal houdt kaart en snelheidsmeter.
- **Voertuignaam, dempchip en telefoonkaarten (#643).** De voertuignaam wijkt voor het racepaneel, de dempchip is 44 px op touch, meldingen blijven in hun zone en telefoonkaarten hebben een woordbudget.
- **Ondertitels blijven staan tot je ze gelezen hebt (#644).** De ratel voorkomt dat een regel te snel verdwijnt.
- **Attracties hebben duidelijke doelen (#679).** Elke attractie noemt wat je moet doen en wat je ervoor krijgt.
- **Eén gedeelde uitje-kaart (#633).** Uitjes gebruiken dezelfde kaart met sfeer, regel en hint.
- **Vier nieuwe onthullingen (#720/#721).** Klimtoren, zwembad, kartbaan en kermis krijgen een onthullingsscène; Kardinge, Suikerfabriek, Eemshaven en Bourtange zijn als landmark toegevoegd.
- **Activiteiten: startkaarten, sfeer en HUD (#595-#621).** Nieuwe startkaarten per activiteit, één sfeerdrager voor de borden, een golf-HUD met vier toetsen, padel met profielnaam, een standtabel voor de klimtoren en een kadeband voor de rondvaart.
- **Bijbanen: sfeerprofiel, variatiebeloning en dienst/kantoorklus (#631/#667/#668).** Elke baan heeft één profiel met sfeer, accent en familie; de eerste ronde telt dubbel voor je niveau en Te doen splitst diensten en kantoorklussen.
- **Alle acht bijbaanrollen samen speelbaar (#683).** Rondvaart, veerdienst en rechtbank doen nu mee in Samen spelen, met de rol, de uitnodiging en de beloning per speler.
- **Boerderij: dagkeuze (#669); machinist: conducteurskeuze en fooi (#670).** De boerderij laat je de dag kiezen en de machinist leest 1/2 voor de conducteur en telt de fooi mee.
- **Loopbaan: de eerstvolgende stap en waar (#671).** De loopbaan zegt hoeveel punten je nog nodig hebt, via welke baan of ronde, en je kunt die baan als Te-doen-doel zetten.
- **Voortgang: varianten, loopbaanvoordeel en endgame-economie (#673/#674/#675).** Drie activiteitvarianten met eigen record en medaille, het hoogste loopbaanniveau geeft een titel op de kaart plus garagekorting en gratis kermis, en het postgame heeft goud, Fjord-passief en een prestigebord met vier eisen.
- **Lichte loopbanen: missieketen-pub en beleidswinkel (#492).** Elke keten heeft een pub met de volgende stap en de beleidswinkel verkoopt drie eenmalige maatregelen, met eigen opslag per speler.
- **Ommeland-paspoort per dorp (#681).** Te doen toont per dorp één regel met voortgang (uitje, eierbal, vondst, evenement), een 80%-hint en een treinknop; de kaart leest dezelfde lijst.
- **Hengelen: nieuwe prijsschaal (#680).** De vangsten en de loopbaan gaan uit van 70-160 per uur.
- **Eén stopconventie en aantallen uit de bron (#688/#682).** Stoppen werkt overal met E, Backspace of Esc (op de aangegeven uitzondering na); de vliegschool zegt nu overal twintig lessen (elf vliegtuig, negen heli) en de Ommeland-aantallen komen uit de bron.
- **De opening duurt nu 147,7 s (#662/#663).** Het eerste speelbare moment blijft onder de drie minuten; M09 krijgt een tussenstop op de wierde en een tweede kans, en de M10-achtervolging is in twee stukken geknipt.
- **M00 gebruikt de trailerbeelden (#717/#738).** De opening begint met de opgenomen montage (zon, fietsers, meeuw, werkboot) en loopt van dageraad naar ochtend, met naam- en titelkaart.
- **Cutscene-regie strakker (#737/#739/#740/#741/#742/#743/#745/#718/#719/#722/#734).** De M16-outro is gesplitst, M21.4 is een stage-outro, M11.5/6 hebben eigen scènes, M18.3 is een gesprek geworden, de finale stapt netjes uit het voertuig en vijf missies hebben een gedocumenteerde outro.
- **Vier lange scènes ingekort (#744).** De vier uitschieters in het script zijn compacter en `script.json` en de tellers zijn bijgewerkt.
- **Reisbeat M13, kalenderteller en wagonkeuze (#664/#665/#666).** De reis Lauwersoog-Eemshaven is een reisbeat, de Ontzet-countdown staat in de HUD en de wagonkeuze in M21 geeft in M22 een extra stage.
- **Verhaal-keuzes zijn een groepsstemming (#686).** Iedere speler stemt met zijn cijfertoets; de meerderheid wint, een gelijkspel beslist de stem van wie het spel opende en wie niet antwoordt telt niet mee.
- **Samen spelen: bonus zichtbaar, eigen menu pauzeert alleen jou, gezamenlijk starten en stoppen (#685/#687/#642).** De groepsbonus splitst basis, niveau, groep en totaal; het pauzemenu, de kaart en de winkel pauzeren alleen je eigen invoer; een gast kan het starten aanvragen en iedereen-stoppen voorstellen via een stemming.
- **Wachtkamer en spelerslijst netter (#634/#636).** Profiel- en wachtwoordvelden, de kleurenrij en de chip gebruiken gewone klassen; de identiteitskleur volgt de coop-kleur.
- **Lange films van wie het spel opende speelt een gast lokaal na (#712).** Die films reizen compact mee (maximaal tien regels) en de gast speelt ze zelf af in plaats van naar een lange balk te kijken.
- **Een server zonder venster kan de wereld draaien (#450).** De wereld zonder speler heeft een vaste poort, wachtwoord, een wereldstaat die een herstart overleeft en een CLI voor status, spelers, kicken, verbieden en openbaar maken; zie docs/SERVER-HOSTING.md.
- **Soepeler op drukke plekken (#650/#651/#652/#653/#654).** Tegels worden in stukken gebouwd, politie en Ommeland scannen minder vaak, verkeerspaden worden hergebruikt, het watermasker verandert alleen als het moet en de publicatie-sync en state-handtekening kosten minder per frame.
- **Minder geheugen en snellere start (#655/#656/#657/#658/#660).** De service worker laadt vooraf, de webversie start direct, G-Music laadt alleen het spelende nummer plus twee wachtenden (118 MB minder), voetgangersmeshes komen uit een LRU en een migratie van een opgeslagen spel kopieert niet onnodig diep.
- **Kaart, mist en HUD-geld zuiniger (#654/#661).** De kaart tekent bij stilstand op 15 Hz, mist uploadt alleen de geraakte cel, HUD-geld formatteert alleen bij een wijziging en de discgolf-streefstreep gebruikt weer een echte template.
- **De smalle letter in de HUD breekt niet meer af bij aanhalingstekens (#645).**
- **Doorzichtiger namen in de HUD en de Beleidswinkel (#595/#492).** Twee activiteitensferen heten nu in het Nederlands (Skateboard in de beton, Wakeboard en water) en het beleid voor lagere boetes heet Soepel flitsbeleid in plaats van Flitspalen madera.

## [0.57.5] - 2026-11-06

- **Je save herstelt nu echt (#590).** Een mislukte autosave wordt na 20 s opnieuw geprobeerd en gelogd; een beschadigde save meldt dat de vorige goede versie is hersteld en schrijft die meteen terug; de reservekopie is leesbaar en te herstellen via de save-UI. Handmatig opslaan forceert een thumbnail.

- **In de inbraak is de O-skip eerlijk (#591).** Een overgeslagen stuk levert de halve beloning op en geen rolpunt; de chip zegt dat ook.

- **Flitsen beperken dekt nu ook de schermflits (#592).** Met die instelling aan flitst het beeld niet meer bij dorpsuitjes, storyfun en de trailer.

- **De dubbele waterlaag van de gepinde stad wordt niet meer dubbel getekend (#314).** De tweede rij blijft in de kaartdata voor alle queries, maar terrein en watermeshes slaan haar over.

- **Netwerk: kicken is blijvend en een weggevallen gast kan gewoon hervatten (#589).** Na een kick komt hetzelfde token er niet meer in; een late reconnect wordt niet meer genegeerd. De openbare lijst blijft een vindplaats (geen identiteit).

## [0.57.4] - 2026-11-06

- **Laaddeadlock tijdens de boot opgelost (#582).** De geometry-worker-resultaten werden sinds de perf-fix pas in de spellus geledigd; vóór de eerste gameplay wachtte het laadscherm daardoor eeuwig op de terrain. Tijdens de boot worden die resultaten nu direct afgeleverd. Als vangnet wordt een opening die de eerste seconde gameplay 30 s tegenhoudt overgeslagen.

## [0.57.3] - 2026-11-06

- **Sessie en online-zoektocht wachten tot het laadscherm weg is (#582).** Anders kon het starten van de sessie van één of het zoeken naar een openbare sessie tijdens het laden de wereld laten wachten.

## [0.57.2] - 2026-11-06

- **Laadscherm op koude portable start niet meer stuk door tegel-time-outs (#582).** Tijdens de boot wachten de nieuwe read- en decode-guards zonder time-out; vanaf het spel bewaken ze weer tegen een hangende bron of dode decoder.
- **Alleen spelen: 'Meedoen' uitzetten noemt geen kamercode meer (#580).** In een sessie van één krijg je de gewone uitleg; een echte host houdt de sessie-uitleg.

## [0.57.1] - 2026-11-06

- **De laadscherm-time-outs van #582 staan tijdens de boot uit.** Een koude portable start of langzame schijf mag niet op de nieuwe tegel-time-outs stuklopen; vanaf het spel bewaken ze wel tegen een hangende bron of dode decoder.

- **Openbare sessies lekken je IP niet meer via de kamercode (#583).** De lijst draagt alleen nog een willekeurig sessie-id; wie via de lijst aansluit, vraagt wie de sessie opende om een eenmalige kamercode, die met ECDH + AES-GCM alleen voor die gast versleuteld wordt. Een derde met alleen de lijst kan het aanbod niet vinden of ontsleutelen. Test: `net_joingate_test`.

- **Sluiten bewaart je spel (#584).** Naast de bestaande verberg-tik bewaren `pagehide` en `beforeunload` nu synchroon als het spel gestart is; met "Nieuw spel" wordt dat tijdelijk uitgezet zodat de oude wereld niet in de nieuwe plek belandt. Test: `savegame_test`.

- **Geld uit de geldwagen of portemonnee gaat mee in de autosave (#585).** `money` en het kasboek zitten nu in de autosave-signatuur; een geldwijziging zonder andere status wordt binnen ~2,5 s bewaard. Test: `savegame_test`.

- **Een lopende toetsen- of controller-rebind stopt als het pauzemenu sluit (#586).** Rail-Terug, Doorgaan, Afsluiten, Escape en een tabwissel geven de capture vrij; een volgende toets verandert de besturing niet meer stil. Test: `spelmenu_test`.

- **De desktop-app opent alleen nog http(s)-links in de systeembrowser (#587).** `file:`, `ms-msdt:`, `search-ms:`, `javascript:`, `data:` en andere schema's worden geweigerd; `app://game/`-vensters blijven in de app. Test: `externurl_test`.

- **Een hangende tegel of dode tegel-decoder bevriest de wereld niet meer (#582).** Elke tegel-read heeft nu een time-out van 10 s, inclusief het binnenhalen van de body; de store bewaakt de hele read en de decode met een ruimere grens (12 s en 15 s), zodat ook een eigen bytebron die zijn annuleersignaal negeert de vier laadslots vrijmaakt. Een decoder-worker die sterft of blijft zwijgen wordt beëindigd en vervangen; zijn werk gaat naar de hoofdthread en zonder levende worker decodeert de store daar verder. Test: `tilestore_timeout_test`.
- **De kaart markeert geen "niet voor jou"-wegen meer (#594).** De rode streeplijn voor wegen waar je met je reismodus niet mag komen, en de legendaregel "Rood gestreept: niet voor jou.", zijn weg van de volledige kaart en de minimap. De rest van de kaart blijft gelijk (wijken, winkels, doelen en de echte afsluitingen); de wegen die niet bij je reismodus horen dimmen nog steeds. De wereld- en verkeersregels veranderen niets. Test: `mapstyle_test`.

## [0.57.0] - 2026-11-06

- **Alleen spelen is een sessie van één (#554).** Elke start is nu een sessie waarin je zelf de opening doet: alleen spelen draait dezelfde code als Samen spelen, met alleen plek 0, zonder andere spelers, aankondiging of poort. Open je Samen spelen, dan stopt die sessie en neemt het Samen-scherm het over. Zonder andere spelers slaat de hostlus foci, figuren, hostView en snapshots over, zodat dit geen netwerkwerk per frame kost. Besluit van de eigenaar (6-11), draait #486 om.

- **Solo doet geen multiplayer-werk.** De politie-doelwitkeuze maakte ook zonder sessie elk frame een array en een Object.entries(); nu slaat hij dat over als er geen coop-wanted is. Alleen als je een sessie opent draait de netwerklaag (#553).

## [0.56.2] - 2026-11-06

- **De twee prestatie-wijzigingen van 0.56.1 zijn teruggedraaid (#553).** De wegenlaag-cache en de bevroren gebouwenmatrix bleken de laadhang op koude schijven te veroorzaken; de bewezen route staat weer aan. De meting en het veilige voorstel staan in `docs/PERF-LAADHANG-0.56.1.md`. Latere prestatie-ideeën komen pas terug met een bewaakte test.

## [0.56.1] - 2026-11-06

- **Prestatie-experiment: minder CPU-werk per frame (#553).** De wegenlaag werd niet meer elke frame opnieuw bevraagd en gebouwen kregen een bevroren modelmatrix. **Deze twee wijzigingen zijn in 0.56.2 teruggedraaid** wegens de laadhang; zie `docs/PERF-LAADHANG-0.56.1.md`. Ze tellen dus niet als blijvende verbetering.

## [0.56.0] - 2026-11-06

- **Fiets- en stepronde in het skatepark (#537).** Rijd op je eigen fiets of step naar de ingang van het skatepark en druk E: een minuut lang tellen wheelies (meters), sprongetjes en stoppies, met een medaille en een record. De skateboard-activiteit blijft ernaast bestaan. Regels: `skatefietsrules.js`; test: `skatefiets_test`.
- **Fietsen leunen de bocht in (#537).** De fiets krijgt een eigen leunregel (`fietsLeun`): in een bocht helt hij mee, met de fietshulp gecapt op 0,28 rad en zonder hulp op 0,45; de vering dempt die leun niet meer weg. Test: `fietsleun_test`.
- **Een gast bestuurt de duif (#525).** In de duifmodus van M04 en M24 vliegt een gast: de as, Spatie en Shift komen van zijn invoer, terwijl kijken, stoppen en de camera bij wie het spel opende blijven. De coop-audit gaat hierdoor van 25 naar 27 van de 30 missies volledig samen. Test: `pigeon_sync_test`.
- **De museumrollen tellen als samen (#525).** Elke meespeler krijgt een eigen rol (uitkijk, loper, kluisspecialist, schipper) en de rolhouder doet zijn stap; de plan- en slotscènes ziet de groep samen en de vlucht is een controlepunt dat de groep leest. De coop-audit gaat hierdoor van 24 naar 25 van de 30 missies volledig samen. Tests: `heistrollen_test`, `coopmissie_test`.
- **De stoomtrein wacht op de hele groep (#525).** Bij de rit van M19 begint de machinist pas als iedereen op het perron staat; wie achterloopt krijgt "Wacht even: iedereen moet erbij zijn" en de trein blijft staan. De coop-audit gaat hierdoor van 23 naar 24 van de 30 missies volledig samen. Test: `coopmissie_test`, `train_ride_test`.
- **De polsstokscène wacht op de hele groep (#525).** Bij de vault van M10 begint de scène pas als iedereen bij de gracht staat; wie achterloopt krijgt "Wacht even: iedereen moet erbij zijn" in plaats van de scène te missen. De coop-audit gaat hierdoor van 22 naar 23 van de 30 missies volledig samen. Test: `coopmissie_test`.
- **Een gast wordt ook geschept door de fatbikes (#525).** In de fatbikestraat van M08 kiest elke fiets nu de dichtstbijzijnde meespeler te voet als doel, en elke meespeler houdt zijn eigen gezondheid: een gast gaat neer met zijn eigen lichaam, wie het spel opende met de wereldgezondheid. De coop-audit gaat hierdoor van 21 naar 22 van de 30 missies volledig samen. Tests: `coopmissie_test`, `coopmissie_audit`.
- **Een gast bestuurt ook de missieauto (#525).** De opdrachtauto van een missie is niet langer alleen voor wie het spel opende: een gast stapt in en rijdt hem, en de aflevermissie telt de groep via `teamActor`, dus de rit en de stops gelden voor iedereen. De coop-audit gaat hierdoor van 20 naar 21 van de 30 missies volledig samen. Tests: `coopbestuur_test`, `coopmissie_test`, `coopbestuurflow_test`.
- **Onderhoud:** de speler-singleton is verder teruggebracht. `world.player` wordt nog op 70 plekken direct gelezen (was 1.239); de rest gaat via `hoofdspeler(world)` uit `players.js`, en de audit in de lichte testfase houdt de teller vast (#500). Het eigenaarschap van `World` is nu een keuring met een ADR-exitcriterium (#498), en twee echt dode velden (`lastBlast`, `teleported`) zijn verwijderd (#552).
- **Een gast haalt het skûtsje ook in (#525).** Bij de bootachtervolging van M11 bepaalt nu de dichtstbijzijnde meespeler de afstand, en elke boot van de groep telt langszij; de achtervolging mislukt dus niet meer omdat wie het spel opende ver weg is. De coop-audit gaat hierdoor van 19 naar 20 van de 30 missies volledig samen.
- **Een gast leidt de colonne (#525).** Bij de colonnestappen van M23 volgt de stoet nu de meespeler die in de missieauto zit, en de teller "bij elkaar" telt vanaf hem; zonder gast blijft de hoofdspeler de leider. De coop-audit gaat hierdoor van 18 naar 19 van de 30 missies volledig samen. Test: `convoy_test`.
- **Een gast schudt de politie ook af in de garage (#525).** Bij de garage-stap van M02 kiest de missie nu uit de groep de meespeler met een stilstaande auto in de bay (`garageInside` met een actor), in plaats van alleen de auto van wie het spel opende; die auto krijgt een nieuwe kleur en de politie is hem kwijt. De coop-audit gaat hierdoor van 17 naar 18 van de 30 missies volledig samen. Test: `garage_zone_test`.
- **Een gast bakt mee aan de eierballen (#525).** Bij de oefenronde in Oma's keuken (M25) en de wedstrijd op de Grote Markt (M26) telt nu de hele groep: staat een gast bij het fornuis of de kraam, dan loopt de bakronde door, ook als wie het spel opende wegloopt. De gast ziet dezelfde ingrediënten (1-6), de eierbal, de stap en het aantal missers, en zijn toets telt als de zijne; de bakstand gaat mee zodat een druk uit een oude stand niet op de volgende ronde landt. Een verkeerde toets van een gast telt als een mis, net als bij wie het spel opende. De coop-audit gaat hierdoor van 15 naar 17 van de 30 missies volledig samen. Tests: `bakeround_test`, `cooppaneel_test`.

## [0.55.0] - 2026-11-05

- **De klok van een gast springt niet meer terug na een pauze van de ander.** Stond het spel van wie het spel opende stil (pauzemenu, kaart, winkel), dan bleef de klok bij de gast op de oude snelheid doorlopen en sprong hij bij het hervatten minuten terug. De gast rekent nu hoogstens één melding vooruit en staat stil zodra de ander stil staat (#520).
- **Samen spelen begint met één hub van drie stappen.** Escape > Spel > Samen spelen opent nu eerst de vraag *waar* je speelt (meedoen met een openbare sessie, zelf openen, of besloten), met daaronder wat de keuze doet. De bestaande wachtkamer, het spelersoverzicht en het kamercodescherm blijven erachter zitten en worden met die keuze geopend; Terug en Escape komen weer bij die eerste vraag uit in plaats van bij het oude beginscherm met vier knoppen. Escape beëindigt nooit een sessie: daarvoor is er de knop *Ontsnappen naar besloten*. De hub haalt zelf niets op en stuurt niets: de toestemming voor online spel vraag je pas op het aansluitscherm van de wachtkamer, en de hub zegt dat er ook (#527, #528, ADR 0022).
- **De eerste start vraagt één keer je naam en of je meedoet.** Wie het spel voor het eerst opent, ziet één scherm met zijn naam en de vraag "Meedoen met andere spelers?", met eerlijke uitleg: je IP-adres gaat naar je medespeler en naar de openbare servers die jullie bij elkaar brengen, niet naar een server van ons. **Meedoen** of **Alleen spelen**; na die keuze gaat het spel gewoon verder en de vraag komt niet terug. Bij Instellingen > Samen spelen > Spelers staat dezelfde vraag als schakelaar, naast je naam en kleur, en die is er nu ook zonder sessie. Kiezen voor alleen spelen stuurt niets naar buiten (ADR 0022, #530).
- **Het spel zoekt zelf een sessie als je dat wilt (#528).** Wie bij de eerste start "ja" zei op samen spelen, staat na het laden meteen in een sessie: het spel haalt de openbare lijst op, sluit aan bij de drukste sessie met ruimte en dezelfde versie, en opent er zelf een als er niets past of de lijst niet bereikbaar is. Mislukt een verbinding (de sessie raakte intussen vol of weg), dan probeert het de volgende, en na twee pogingen opent het zelf een sessie. De wereld blijft gewoon doorspelen: de lijst heeft een time-out van een paar seconden en er wordt niets verstuurd zonder toestemming. Waarom je zelf een sessie opent, staat als korte regel in beeld ("De sessie van Tammo is vol"), zodat dat nooit stil gebeurt. Wie zo een sessie opent, zet hem in de openbare lijst op dezelfde manier als #438 al deed. Wie in het titelscherm of het pauzemenu zelf iets kiest, houdt het bestaande scherm.
- **Samen spelen vraagt nog maar één keer om toestemming.** Wie akkoord gaat op het toestemmingsscherm komt daarna in diezelfde sessie meteen door: de kamercode, de openbare lijst, verbinden, herstel en een hostwissel vroegen het elk apart, met elk een eigen uitleg. Nu is er één scherm en één uitleg, met een vinkje "Niet meer vragen op dit apparaat" en een knop om die keuze terug te draaien.
- **"Niet meer vragen" geldt alleen waar je het aanvinkt.** Een vinkje dat je op het scherm van de openbare lijst of de verbindingstest aanzette en daarna wegklikte, hing door op het toestemmingsscherm van een route: één keer Akkoord en het apparaat vroeg het nooit meer, zonder dat je dat daar koos. Annuleren laat het vinkje nu vallen, en de opgeslagen keuze verandert alleen nog bij een echt akkoord.
- **Een gast die meerijdt kan niet meer crashen bij in- en uitstappen.** De crash van 31-10 (
ull.isPlane`) kwam uit een proxy die één methode miste. Elke proxy erft nu één gedeelde basis, en een test bewaakt dat een nieuwe haak in de besturing ook een methode krijgt.
- **Een missieketen blijft bij zijn sessie.** Twee sessies na elkaar deelden dezelfde keten, waardoor een gast de opdracht van de vorige sessie erfde.
- **Een gast drukt mee op een keuze of timing van het verhaal (#525).** Stond er bij wie het spel opende een gesprek met een vraag en antwoorden op het paneel, dan leest de gast de vraag en de opties mee en telt zijn toets (1, 2 of 3) als antwoord; bij een timing ziet hij de balk met de streep en het groen, en telt zijn Spatie, E of F. De gastheer noemt in het scènebericht welke stap en welke toetsen er gelden (alleen die komen door, hoogstens een druk per gast per 0,2 seconde), en leest de druk aan het begin van het volgende beeld: de berichten komen na de spellus binnen en de toetsen worden daarna gewist, dus zonder die wachtrij kwam er niets aan. Een keuze is nu helemaal samen te doen (geen tijdsdruk). Test: `scripts/cooppaneel_test.mjs`.
- **Een gast kan een timing nu echt meedoen (#525).** Bij een verhaallus waarin je op het groen moet drukken, beoordeelt de ander je druk op de balk die jij zag, niet op zijn eigen latere beeld: netwerklatentie maakt van een goede druk dus geen mis meer. Een druk die bij een ronde hoort die al voorbij is valt weg in plaats van op de volgende ronde te landen, zodat je de opdracht van de ander ook niet meer per ongeluk kunt laten mislukken. Daarmee staat `timing` op "werkt" naast `choice`.
- **Een gast kan weer omhoog en omlaag kijken (#434).** De camera draait bij een gast pas na het einde van het beeld, en daar was de muisbeweging al opgeruimd: alleen links en rechts werkte, omhoog en omlaag stond stil. De gast telt de beweging nu zelf op, binnen dezelfde grens als de camera van de ander, met dezelfde richting als de instelling "omgekeerd" en dezelfde demping door de kijker. In een voertuig blijft de camera zelf om de auto heen draaien, net als bij de ander.
- **Controlepunten, races en stuntavond tellen voor de hele groep (#525).** Haalt een gast een controlepunt, rijdt hij de missieauto of scoort hij op de markt, dan telt dat voor iedereen; de motor leest de groep via `groepsActeurs()` in plaats van één lichaam. Alleen spelen verandert er niets.
- **Een gast ziet de duif van de ander vliegen (#525).** Vliegt of zit de duif uit de duifmodus (M04, M24) bij wie het spel opende, dan tekent een gast hem op dezelfde plek, met klappende vleugels in de lucht en stilgevouwen op de grond; stopt de ander, dan verdwijnt de duif ook bij de gast. De duif blijft van wie het spel opende: een gast bestuurt hem nog niet, dus die missies staan nog op "niet samen".
- **De namen op de kaart en in de HUD zijn weer leesbaar.** In de stadsdata stonden 68 namen met een kapot teken, waaronder bijna elke kroeg met "Café" en garages met een autodealernaam: het bestand was ooit met de verkeerde tekencodering geschreven. Ze staan weer goed, en `tekst_encoding_test` keurt vanaf nu elk bestand in de repo op zo'n dubbel gecodeerde reeks, zodat de fout niet terugkomt. De generator-scripts (`osmfetch.py`, `add_facilities.py`, `extract_province.py`, `fetch_*.py`) schrijven en lezen nu uitdrukkelijk UTF-8; met de oude systeemcodering (cp1252) verminkten ze elke naam met een accent.

- **De spec-teller haalt zichzelf op bij de bron.** `spec_check` keurde de getallen in de specs al, maar bijwerken was handwerk: na een TTS-ronde stond `verhaal.md` op 808 terwijl de bron 706 zei, en dat moest iemand toevallig opmerken. 
ode scripts/spec_check.mjs --write` zet elk getal nu gelijk aan de bron, laat de notatie staan (`1.450` blijft `1.450`) en raakt een spec die al klopt niet aan. Vastgelegd in `AGENTS.md` en bewaakt door `spec_check_test`.
- **Een geheim komt niet meer in de geschiedenis.** `scripts/secrets_scan.mjs` bestond al (werkboom én alle commits) maar draaide nergens mee. De repo is privé op een Free-plan, dus GitHub's push protection staat hier niet aan. De scan draait nu in CI, en 
ode scripts/install_hooks.mjs` zet een pre-commit-haak die een commit met een sleutel tegenhoudt vóór hij bestaat. `install_hooks_test` bewaakt dat de haak uitvoerbaar is: een haak zonder +x slaat git stil over.

## [0.54.0] - 2026-10-27

### Nieuw
- **Openbare sessies zijn nu te doorzoeken.** In de lijst Openbare sessies kun je zoeken op naam, filteren op aansluitbaar, favorieten, vers, vrij of vol, en sorteren op spelers, naam of laatst gezien; elke regel toont hoe lang geleden de sessie zich meldde, je kunt meer dan twintig sessies laden en een ster zet een favoriet bovenaan. Alles blijft op je eigen apparaat; de speler die de sessie opende merkt er niets van.
- **Het spel start meteen in je laatste savegame.** Het hoofdmenu met Alleen spelen en Samen spelen is weg; je laadt de savegame die je het laatst hebt opgeslagen, of je begint direct aan het verhaal. Een andere savegame laden en Samen spelen staan in het pauzemenu. Bij het laden van een andere savegame wordt je huidige voortgang eerst bewaard.
- **De eerste start kiest zelf de grafische stand.** Een korte meting op het laadscherm kiest de best mogelijke stand voor je computer; met Esc of Spatie sla je de meting over.
- **Over staat in het pauzemenu.** Nieuws, credits, versie en licenties staan nu onder Esc › Over, ook nu het hoofdmenu weg is.
- **Eenmalige hint over Samen spelen.** Na je eerste missie zie je één keer waar je Samen spelen vindt; daarna nooit meer.
- **Milder startbudget en flitswaarschuwing.** Je begint met €500; de eerste keer bij een flitspaal krijg je een waarschuwing, daarna een boete van €10-25. De camera flitst pas vanaf 35 km/u boven de limiet.
- **Samen meerijden.** Een gast kan als passagier mee in het vliegtuig, de helikopter of de trein van de ander; besturen blijft bij wie het spel opende, en uitstappen kan alleen op de grond of bij stilstand.
- **Treinconducteur.** De eerste gast in de trein bedient de deuren en de waakzaamheid; alle crewleden krijgen het volle loon en de punten in hun eigen spel.
- **Dienstrooster voor de machinist.** De machinist rijdt een vaste dienst per lijn, richting en speldag; de halten en vertrektijden komen uit het rooster, en zonder dienst blijft de oude route werken.
- **Sfeer per loopbaan.** Elk vak heeft een eigen kleurvlak, patroon en icoon in de loopbaanlijst en boven zijn detail, met een droge satirische naam ("Altijd vertraging", "Loket gesloten", "Weer een laars"); rood blijft de gevarenkleur.
- **Treinblokseinen.** Een bezet baanvak geeft rood op het bord en in de cabine; één sein geeft hooguit één veiligheidsfout, ook als je heen en weer rijdt.
- **Vliegen tussen velden.** De rondvlucht is nu een etappe Eelde → een tweede veld; landen op de baan geeft loon, overvliegen niet, en de terugvlucht is de volgende dienst.
- **Hengels, aas en lijnsterkte.** Vier hengels, zes aassoorten en lijnverbeteringen; een sterke lijn geeft een ruimer beetvenster, aas lokt zijn eigen soorten. Te koop bij de Avondwinkel en de botenverhuur.
- **Melee-blok.** Met een slagwapen blokkeer je met rechts: maximaal twee seconden, daarna een korte herstelperiode; een opgevangen slag doet een vijfde schade, kogels gaan erdoor.
- **Samen: leider en groepen zichtbaar.** De spelerslijst toont wie een opdracht leidt, en de kaart/minimap toont de eigen groep vol en andere groepen gedempt.
- **Samen: een eigen activiteit is een groep.** Een gast die hengelt, pannenkoeken bakt, de beiaard speelt of boert staat als eigen groep van één in de spelerslijst; de groep verdwijnt als hij stopt of aan een missie meedoet.
- **1+1=3: meer spelers, meer loon.** Elk extra groepslid geeft iedereen 50% meer loon, tot 3× per persoon; daarboven groeit alleen het totaal. Solo blijft hetzelfde, en de eigen loopbaanfactor komt er nog overheen.
- **Lopen en kaartjes controleren in de trein.** De conducteur loopt met T door de wagen, ziet het interieur en de reizigers, en controleert met E kaartjes voor eigen loon en punten.
- **Eigen truck en ritkosten.** Rijd je vrachtrit met je eigen truck, dan betaal je per rit brandstof, tol en onderhoud; het nettoloon staat in de melding.
- **Teeltplan per perceel en uien.** Elk perceel houdt zijn eigen volgende gewas; uien komen er als vijfde gewas bij.
- **Vluchtdienst bij Eelde.** De rondvlucht betaalt nu per medaille (€18/€28/€40) en de toren geeft één vertrek- en één naderingsregel.
- **Boerderijcontracten.** Afnemers vragen per speldag een vracht van een gewas; je neemt een contract aan, levert de kilo's bij de verkoop en krijgt de bonus bovenop de dagprijs. Verlopen kost niets.
- **Vracht samen.** Een gast kan de vrachtbaan met E aanvragen, als bijrijder meerijden en met E laden en lossen versnellen; iedere deelnemer krijgt het volle loon.
- **Reeksen in het gevecht.** De tweede slag binnen een seconde doet meer schade, de derde nog meer; een misser of een wapenwissel zet de reeks terug.
- **Treinpassagiers.** Een machinistendienst telt nu echte reizigers: ze stappen per halte in en uit, betalen een kaartje en staan op het bord.
- **Dagprijzen op de boerderij.** Elk gewas heeft per speldag een eigen prijs, hooguit twintig procent boven of onder de basis; je verkoopt tegen de prijs van de dag dat je aflevert.
- **Het nieuwe verhaal krijgt stemmen.** 642 van de 1.450 regels zijn ingesproken; wat nog geen opname heeft lees je als ondertitel met leestijd, en die komen er in latere rondes bij.
- **Kropswolde heeft een tweede dorpsuitje.** Naast de strandtent aan het Zuidlaardermeer kun je er nu een roeibootje huren voor een rondje over het meer.
- **De museumkraak kan samen of tegen elkaar.** Wie het spel opende kiest in de planfase; bij "tegen elkaar" houdt wie de meeste rolstappen deed de grootste buit, en krijgt iedereen het eigen deel in de eigen portemonnee.
- **De controller werkt bijna overal.** Bijbanen en tekstpanelen (1-4 op de D-pad), de "Meedoen?"-vraag (A = ja, B = nee), het wacht- en overdrachtsscherm, hengelen (X), de trekker (aftakas, ontkoppelen, tanken) en de zeilboot hebben nu een knop; de reispanelen en de hintglyphs volgen de pad en je eigen indeling.
- **Een sessie zonder venster.** Wie het spel opende kan op een vaste poort draaien en de sessie in de openbare lijst zetten (naam, aantal spelers en versie; nooit een adres of wachtwoord), en het wachtscherm heeft een wachtwoordveld voor het aanmaken en het joinen.

### Opgelost

- **De provincie rond de stad was deels leeg.** Bij het laden werd de nieuwste wereldlaag weggelaten zodra een oude laag dezelfde rij-id had; water en gebouwen ontbraken daardoor in de gestreamde tegels. De wereldbouw zet de overlay nu één keer in de stadstegel.

- **De kanalen lopen niet meer vol met binnenvaart.** Er mogen hooguit twee schepen per waterlichaam varen (en vier in de wereld), met ruim afstand ertussen; bij Nieuwbrug lagen er vijf tot acht van 39-50 m over elkaar.
- **De gele routelijn stopt bij de stoeprand.** De chevronstrook naar je doel liep over gazons en akkers door tot tegen een gevel; hij is nu vol zichtbaar tot 2,5 m van de verharding en weg vanaf 5 m.
- **De routelijn begint bij je, ook buiten de stad.** Stond je op een landweg vlak bij de stad, dan begon de lijn soms tientallen meters verderop op een stadstrap; dat eerste stuk ontbrak dan in de route en in de afstand. Nu begint de lijn waar je staat.
- **Geen boot meer in een plas of een sloot.** Een sloep, zeilboot of rondvaartboot verschijnt alleen nog op water waar hij past (diepte, waterklasse en ruimte); een kano of sup mag daar wel liggen.
- **Geen wegwijzer meer naar het Hoofdstation in de provincie.** De stadsdistricten (Centrum, Hoofdstation, Zernike, Noorderplantsoen) staan alleen nog op borden binnen 2,5 km van het centrum; daarbuiten wijzen de borden naar Haren en Hoogkerk.
- **Onder het perron van Groningen Noord kun je weer doorlopen en doorrijden.** De rand van een perron op het viaduct stond op straatniveau in de weg: voetgangers en auto's liepen tegen een onzichtbare muur en op de Kastanjelaan botsten auto's ermee; een perronrand telt nu alleen tot de grond waar het perron zelf op staat.
- **Vee en wandelaars blijven van de rijbaan.** Een koe of schaap graast niet meer de weg op waar zijn perceel tot de rand van de strook loopt, ook niet als een auto het dier opjaagt; en op een provinciale weg zonder trottoir staan geen wandelaars meer midden in de rijstrook (bij een kruising lag de berm van de zijweg op de rijbaan van de hoofdweg).
- **Tekst op borden is van beide kanten leesbaar.** Een bord dat aan twee kanten tekst had, liet de achterkant in spiegelbeeld zien; dat geldt nu voor het doek boven de kartbaan, het SKATEPARK-bord, de borden bij discgolf, het podium en de badeendjes.
- **De kartstart begint met een rustig beeld.** De camera zweeft niet meer door het starthek (dwarsbalk en paal midden in beeld) maar komt van hoog achter het startveld naar je kart; de prestatiekaart die je onderweg verdient zakt tijdens een minigame naar de onderkant in plaats van over de toetshulp te vallen.
- **De bewaarder van de Gouden Eierbal stelt zich niet twee keer voor.** Haar eerste regel begon met haar eigen naam, vlak onder de naamkaart die dat al deed.
- **Het spoor wordt in en om de stad niet meer dubbel getekend.** Het oude Ommeland-spoor werd over de hele provincie aan het landspoor toegevoegd en het spoor van de provincie werd nooit op de stadse track geknipt; buiten de stad stond daardoor 176 km spoor een tweede keer, 16 cm ernaast.
- **Geen boom meer op de rijbaan.** Bomen uit de overlays van de stadstegels gaan er bij het samenvoegen uit als ze op het asfalt staan, en de opruiming houdt vijftien centimeter van de rand aan.
- **Ook buiten de stad geen boom of heg meer op de rijbaan.** De vulbomen van bos en kerkhof in de provincietegels stonden soms op het asfalt waar de weg net in de buurtegel lag; zo'n boom gaat nu bij het laden van de tegel naast de weg staan. Een heg die een weg kruist houdt op bij de rand in plaats van eroverheen te lopen.
- **Voorrang, rotondes en verkeerslichten werken ook buiten de stad.** Het kruispuntmodel leest nu de kruispuntgegevens uit de gestreamde tegels in plaats van alleen de wegen van de stad.
- **Het Plataanlaan-viaduct laat genoeg ruimte boven het Jaagpad.** Waar het viaduct op zijn aanloop neerkomt, hing het dek met zijn rand 2,28 m boven het fietspad. Het viaduct landt daar nu een stukje hoger en de aanloop loopt mee, zodat een fietser er met het hoofd vrij onderdoor kan.
- **De afrit van de N46 over de Roeierspad is geen lage balk meer.** Waar de afrit en de Roeierspad elkaar kruisen, stonden ze in de hoogteberekening op hetzelfde punt; de afrit zakt nu niet meer tot een halve meter boven het fietspad, en de Roeierspad heeft geen bult meer.
- **Het Emmaviaduct laat genoeg ruimte boven de dienstlaan langs zijn rand.** Het dek zakte daar naar 3,88 m; het blijft nu boven de 4,2 m die de overspanningsaudit vraagt.
- **De GPS springt niet meer over het veld bij de stadsrand.** Waar een wandel- of fietsroute van de provinciewegen de stad in gaat, kiest hij een overgang die bij die manier van reizen past; bij de Beneluxweg sprong de lijn 205 m over het veld naar het dichtstbijzijnde voetpad.
- **Een onvolledige build gaat niet meer de deur uit.** Bij het stagen wordt nu gecontroleerd dat elk tegelpakket uit de wereldindex bestaat met de juiste grootte en dat alle scenariomuziek en radiostationnummers in de map staan; een half geschreven wereld-cache wordt opnieuw gebouwd. Dat voorkomt de 404's op tegels en op de menumuziek uit het foutrapport van 0.50.0.
- **Het foutrapport toont alleen de versie die je draait.** Meldingen uit een eerdere versie reizen niet meer mee met een upgrade, dus een allang gefixte fout lijkt niet meer open te staan.
- **Een lange treinrit wordt niet meer na 2,5 minuut afgekapt.** De waakhond respecteert de duur die de rit zelf opgeeft in plaats van een vaste grens van 150 seconden.
- **De gelede bus draait mee de hoek om.** De aanhanger heeft nu een eigen hoek die de beweging volgt in plaats van een vaste stand, dus hij staat niet meer rechtop in een bocht en klapt niet meer af op 43 graden; de midibus laat zijn voorwielen meekijken.
- **Het vliegtuig stuurt zoals je verwacht.** Pijltje omhoog en omlaag doen de neus, Q en E zijn het roer (los van het rollen op A en D), en tijdens het vliegen kijkt Q niet meer achterom. De HUD zegt er nu bij dat remmen alleen op de baan is.
- **De helikopter heeft een camerakeuze.** Met V kies je tijdens de Ballonjacht tussen achter, zij, tele en neus, in plaats van altijd star achter de kist.
- **De toeter zakt onder de motor.** Hij stond met afstand het hardst van alles wat er te horen is.
- **De radio gaat altijd uit.** N doet het nu ook in een missie, een minigame of de helikopter, en de vier voertuigdeuntjes (bus, trekker, vliegtuig, fiets) zwijgen mee als de radio uit staat in plaats van erdoorheen te spelen.
- **Je zit ín het vliegtuig.** De piloot zat 1,8 m naast de romp en een halve meter te laag; de stoel rekent nu met de rompmaat in plaats van met de spanwijdte.
- **Rakelings tellen weer.** De detectie eiste 90 cm vrije ruimte, wat op een stadsweg nooit voorkomt, en 50 km/u lag net onder de snelheidsdrempel; nu telt een pass op een normale rijstrook en blijft een auto die naast je blijft rijden stil.
- **De padelspeler maalt niet meer door tegen het glas.** De loopsnelheid volgt de werkelijke verplaatsing, dus tegen de wand staan de benen stil, en een gast glijdt niet meer naar zijn plek.
- **Het missiedoel blijft staan.** In de ruststand verdween de doelregel na acht seconden stilzitten; die blijft nu altijd in beeld en dimt onder een gesprek nog maar tot 70% in plaats van 35%.
- **Een scène slaat niet meer spontaan over.** De waakhond telde de wandklok, dus een scène die langzamer liep dan de tijd (een gast met een eigen tempo, een hapering) werd er na zijn duur plus twintig seconden uitgegooid. Hij telt nu de voortgang van de scène zelf en houdt een harde grens van twee minuten extra voor een echte vastloper.
- **Een vervangen scène is geen overgeslagen scène.** Nam een scène met hogere prioriteit het over, dan stopten de gasten en zagen ze de nieuwe scène niet meer; ze gaan nu mee.
- **De busmissie zegt wat je moet doen.** De haltenaam stond onder het kopje "Tip"; dat is nu "Volgende halte", de aftelling loopt echt af (hij sprong elk beeld terug naar 5 seconden, dus je zag nooit hoe lang je nog had), en het buskaartje valt op een klein scherm niet meer over het doel.
- **Een schot van de politie gaat niet meer door je auto heen.** De kogel vertrok op een vaste hoogte van 1,25 m; op een brug of viaduct vloog hij onder de auto door en kreeg de inzittende de klap. Hij vertrekt nu bij het raam aan de chauffeurskant en telt de hoogte van de auto mee, en de flits staat niet meer bij de voorbumper.
- **Verkeer maakt ruimte voor een jagende politieauto.** Dat gebeurde alleen als het zwaailicht van die auto aan stond, en een AI-politieauto zet dat nooit aan; nu telt een jagende politieauto ook, en burgers schuiven naar de stoeprand in plaats van midden op de weg te stoppen.
- **Je auto houdt zijn schade.** Na een respawn, na "Naar huis" en na opslaan kwam er een verse auto met alles heel terug, ook als je hem als wrak achterliet; alleen een echte wrak kost nu de vaste vervangingsprijs, en een betaalde reparatie blijft staan in plaats van terug te springen.
- **Je kunt eten uit je spullen.** Er is een categorie Eten met een eetactie die dezelfde gezondheid geeft als de toonbank, Enter op een kaart voert die actie uit in plaats van alleen te focussen, en de melding staat in het paneel in plaats van achter het pauzemenu in de HUD. Een gevangen vis gaat nu ook je voorraad in.
- **Een wegwijzer of waypoint landt waar je klikt.** Elke klik binnen dertig meter van een weg werd stilletjes naar die weg geschoven (143 van 200 klikken, tot 30 m verkeerd), en een route kon midden in een gebouw eindigen of er met een rechte lijn doorheen gaan; de klik is nu het doel en er loopt geen lijn meer door een gevel.
- **Geen hooibaal of dorpsboom meer op de rijbaan, geen verf onder water, geen zwevende woonboot.** Losse props (balen, dorpsbomen, terpheggen) hadden geen enkele rand tegen de echte wegen en gebouwen; die houden nu 15 cm van de verharding. Wegmarkering wordt overgeslagen waar het waterpeil boven het wegdek staat, en een woonboot zakt mee met het waterpeil van die plek in plaats van op een vaste hoogte te liggen.
- **Een hek of leuning telt alleen op straatniveau.** Een zwemmer onder de kade en een speler op een viaduct werden er ook door tegengehouden; een boot zoekt bij het uitstappen nu een droge kant in plaats van onder een brug te blijven hangen.
- **De aanraakbediening kent de nieuwe situaties.** Ja en nee bij "Meedoen?", hengelen op X, aftakas, ontkoppelen en tanken op de trekker, en de cijfers bij bijbanen — met dezelfde indeling als de controller, en zonder dat "Overslaan" meer in beeld staat zodra er een paneel open is.
- **De missiecode leest de speler via de abstractie.** Alle 74 directe `world.player`-lezers in `missions.js` gaan nu via `hoofdspeler(world)`; de basislijn van de keuring zakt van 775 naar 701 (#500).
- **`scene3d.js` is 187 regels lichter.** De route-ribbon en het waypoint-baken staan in `scene3d/routeribbon3d.js`, met een setter op de naad zodat de modulecyclus op nul blijft (#497).
### Onderhoud
- **Eén ingang voor de speler.** Nieuwe code leest de eigen speler via `game/js/players.js` in plaats van `world.player`; een audit met basislijn (`scripts/player_singleton_audit.mjs`, in de lichte fase en in CI) blokkeert groei. Deze ronde gingen de hotpaths mee — de verhaalschermen, cinematics, audio, politie, coop, heist, dorpen, minigames en voertuigen — en zakte de telling van 1184 naar 775 verwijzingen in 194 bestanden (ADR 0018, #500).
- **De grootste kernbestanden zijn geknipt.** De Ommeland-kant van de politie, alle bootcode, de voertuigstemmen en de missieketen staan nu in eigen modules; de publieke API blijft gelijk en het aantal modulecycli blijft nul (`import_cycles_test`), zodat de bestanden weer leesbaar zijn (#497, #492).
- **Wie schrijft welk wereldveld?** 
ode scripts/world_eigenaar.mjs` legt per `world`-veld vast wie het schrijft en wie het leest: 293 velden, 244 met een schrijver, en 28 die niemand meer leest staan als opruimkandidaat in de lijst (#498).
- **De overspanningsaudit ziet ook fietspaden onder de rand van een dek.** Met 
ode scripts/clearance_audit.mjs --paden` telt hij naast de rijbanen ook de as van een fiets- of voetpad dat onder de rand van een viaductdek door loopt, met dezelfde meetmethode en de norm van een pad.
- **De documentatie is opgeschoond en de specs zijn de basis.** De levende regels staan nu in elf specs onder `.specs-fire/standards/` (Samen spelen, wereld, mechanica, verhaal, UI en taal, publicatie, plus de vijf standaarden); 23 vervallen of dubbele documenten gingen naar `docs/archief/2026-10/`, de gegenereerde verhaal- en opnamelijsten staan niet meer in git, en de verwijzingen in README, AGENTS en ARCHITECTURE kloppen weer. De veertien keuzes die het project dragen staan met hun afgewezen alternatieven in `.specs-fire/standards/adr/`. Begin bij `docs/SPECS-FIRE.md`.
- **De specs worden tegen de code gehouden.** 
ode scripts/spec_check.mjs` controleert elke `bestand.js:regel`-verwijzing in de specs en telt de getallen die ze noemen opnieuw uit de code en de verhaaldata; hij draait mee in de lichte fase en in CI. De eerste ronde repareerde de scèneteller en het aantal regels zonder opname in `verhaal.md` en zes regelverwijzingen die op een lege regel wezen.

## [0.53.0] - 2026-10-25

### Nieuw
- **Garage: de auto's staan weer in 3D.** Het rechterpaneel gebruikt één gedeelde preview in plaats van een eigen canvas per keuze, met een stilstaand beeld als terugval, en **Kopen** zet een routepunt naar de winkel waar dat voertuig te koop is. Auto's staat vooraan.
- **Prestaties: de hele kaart verkend.** Het spel telt de bezochte buurten (geen onbereikbare zee of mist meer) en de prestaties van buurt tot provincie tonen hun voortgang als ring; Prestaties heeft een vak Gebieden.
- **Beeldinstellingen: vier klikbare standen** (Laag, Gemiddeld, Vlot, Hoog) met de geldende stand gemarkeerd; bij eigen instellingen staat dat eronder.
- **Spelerslijst als tabblad onder Samen spelen**, met naam, kleur, passieve stand en kicken; de oude losse knop is weg.
- **Samen spelen: de kalenderdag van de gastheer** gaat mee, zodat evenementen en hun aankondiging bij een gast kloppen.

### Opgelost
- De wandeling stopt nu ook met de controller en wanneer je een save laadt, in plaats van te blijven doorlopen.
- Een wrak stopt met doorschieten na een botsing (ook een busaanhanger) en wrakken ruimen per speler op, zodat er naast een gast geen wrak blijft staan.
- Een gast kan geen missie meer uit het telefoonmenu starten; hij wordt naar het startpunt verwezen, waar E werkt.
- De keukenscène in de opening heeft geen kat meer als grap: de cut kijkt naar de radio, de ingesproken regel blijft.

## [0.52.0] - 2026-10-25

### Nieuw
- **Samen spelen: een gast kan boeren.** Bij je eigen akker (of de vaste akker bij Hoogkerk) start je met E een klus van vier werkgangen, met je eigen materiaal, oogst en punten; vissen kon al.
- **Samen spelen: instappen bij een geparkeerde auto.** Auto's aan de stoep bestaan nu rond elke speler, dus een gast kan naast de gastheer gewoon in- en uitstappen; de trein loopt bij de gast vloeiender mee in plaats van te stotteren.
- **Samen spelen: betere beelden van de wereld.** Boten en het vliegtuig komen meteen met hun echte model in plaats van een blok, en vogels vliegen bij de gast op de echte hoogte.
- **Samen spelen: de dijkrace als wedstrijd** met een gezamenlijke start, tussenstand, uitslag en beloning, plus een toeschouwerskaart voor wie niet meedoet.
- **Samen spelen: overdragen vanuit het paneel Samen spelen**, ook in de wachtkamer.
- **Kaart: elk gebied is hoverbaar en klikbaar.** Gemeenten, woonplaatsen, wijken en buurten geven voortgang en waypoint-acties, ook zonder label.
- **Fotomodus: H zet je terug bij Tammo** en wist de kanteling.
- **Treinloopbaan: kaartjes knippen bij de conducteursstop**, met een teller en punten voor het vak Spoor.
- **Boten: een gast kan zeilen en roeien**, met de wind en het roeiritme zoals solo.

### Opgelost
- Een containerschip verdwijnt niet meer uit beeld: het schip telt met boeg en achtersteven of het in zicht is.
- Elk dier en elke vogel heeft een harde schaalgrens, zodat er geen reuzenvogel meer kan ontstaan.
- De horeca en de garages lezen nu de POI-laag van de tegels, met de oude kaart als terugval.

## [0.51.0] - 2026-10-25

### Nieuw
- **Samen spelen: elke groep zijn eigen opdracht.** Twee groepen kunnen tegelijk verschillende opdrachten doen; stappen, doelen en beloningen blijven bij de eigen groep. Meedoen met een opdracht (J/N) geldt per opdracht, niet meer voor de hele sessie.
- **Samen spelen: de host kan overdragen.** Valt wie het spel opende weg, dan neemt een ander het over met de wereld, de voertuigen en de opdrachtstand; niemand wordt teruggezet naar de plek waar hij binnenkwam.
- **Samen spelen: je eigen rol.** Je speelt lokaal Tammo of Tessa en anderen zien je als je eigen figuur met je eigen naam; in een scène speelt iedereen de eigen rol en staat de metgezel er één keer.
- **Samen spelen: eigen voortgang en beloningen.** Een gast betaalt nooit dubbel na een herstart en een meegespeelde opdracht telt mee in zijn eigen prestaties.
- **Samen spelen: je eigen voertuig bezorgen.** Je kunt je eigen auto in de sessie van een ander laten bezorgen en delen; hij staat niet in de save van de ander.
- **Samen spelen: trein en boot kloppen.** Een gast ziet de trein, de trein duwt hem niet meer door zich heen en het treinpaneel hangt op deurhoogte; een gast op een boot blijft op zijn plek.
- **Samen spelen: wedstrijd met scorebord.** Skatepark en hengelen hebben een puntenwedstrijd met beurten, een live stand en een uitslag per speler.
- **Samen spelen: melding bij een aanval.** Wie een passieve speler raakt, ziet dat het niet telt; de passieve speler krijgt één melding per paar seconden.
- **Voertuigen: instappen aan de kant van de deur.** Je komt binnen via de deur waar je staat (links de bestuurder, rechts de bijrijder) en een wagen met iemand achter het stuur levert die bestuurder eruit, met de bestaande reacties.
- **Loopbanen: zelf beginnen.** Elk vak toont de eerste klus en waar die is, met een knop om te starten; in het verhaal telt een begonnen loopbaan als gedaan.
- **Loopbanen: één overzicht.** Het pauzemenu toont per vak de bezigheden (vissen, boeren, taxi, bus, krant, vracht) met hun stand, zonder dubbele regels; de besturing staat per situatie bij elkaar.
- **Vliegschool op een controller.** Het lesmenu en de lessen zijn met een pad te bedienen, ook het toestel kiezen.
- **Bus: de dienst overnemen.** Stap in een gekaapte bus en rijd de lijn, keer aan de eindhalte en rijd terug; de reizigers die al binnen zitten blijven zitten.
- **Safehouses in bestaande panden.** Een safehouse staat waar het kan in een bestaand woonpand, met de deur en het bord op de gevel; alleen als er niets past komt het losse huisje terug.
- **Touch-knoppen met iconen.** De knoppen op een telefoon of tablet hebben een icoon in de HUD-stijl, met het Nederlandse label erbij.
- **Parkeergarages: de poort komt er.** De planner wacht tot de kaart klaar is met streamen en probeert het opnieuw in plaats van voorgoed zonder poort te blijven.
- **Kerken zien eruit als kerken.** Kerk-, kapel- en kathedraalgebouwen krijgen een schip met zadeldak, een koor en een toren in plaats van een doos met een lange toren.
- **Water: kielzog en deining.** Een hard varende boot tilt het water op met een kielzog en laat boten en suppers in de buurt deinen, met een vaste bovengrens.
- **Geluid: je volume geldt meteen.** Een opgeslagen volumeniveau (ook als tekst bewaard) geldt vanaf de eerste klank, op het startscherm en in een nieuw spel, en een te hoge waarde wordt netjes afgekapt.
- **Kaart: duidelijker wat een klik doet.** Een klik geeft de keuze Zet routepunt, Reis erheen (met kosten en duur) of Info; hoveren op jezelf zegt waar je staat en een gast ziet wat hij wel en niet kan.

### Opgelost
- De bietenoogst-bijbaan bij Hoogkerk valt onder de eigen boerderij zodra je akker vastligt, in plaats van ernaast te staan.
- De ploeg-uitleg komt wanneer je echt in rij 1 rijdt, met de juiste toets en een duidelijke stopknop; de rijen tellen niet meer één opgeschoven.
- Het pauzemenu bewaart geen scène meer over je laatste savegame als je vanaf het hoofdscherm afsluit, en de nieuw-bolletjes bij Verhaal en Prestaties zijn weer zichtbaar.
- De verhaaltest wacht niet meer blind op een app-tekst: hij zet de wereld eerst in rust en zegt in de foutmelding welke poort de kaart tegenhield.

- **Samen spelen: wapen en schotbeeld van een medespeler.** Je ziet welk wapen iemand vasthoudt en waar hij schiet; een leeg wapen blijft in de hand.
- **Samen spelen: dempen is terug te draaien.** Een knop met de toets erbij zet het geluid weer aan, ook bij een gast; pratende mensen staan zachter dan de effecten.
- **Samen spelen: je eigen naam en kleur.** In de lobby vul je een online naam (max. 16 tekens) en een kleur; anderen zien die bij je figuur en in de spelerslijst.
- **Samen spelen: je eigen pand.** Je kunt je safehouse-deur in de sessie van een ander laten zetten, zonder dat er iets in iemands save verandert.
- **Vissen: hengelhouding en vanuit een boot.** Uitwerpen, een ruk bij beet en binnenhalen zijn te zien, en je kunt ook vissen als je op een boot staat.
- **Voertuigen: de deur waar je staat.** De hint noemt de bestuurders-, bijrijders- of achterdeur, je stapt alleen bij een deur in en je stapt uit aan de kant van je stoel.
- **Live bussen.** De busdienst kan de echte posities van de bussen volgen via een openbare bron, met een uitzetter in Instellingen en de eigen dienst als terugval.
- **Geluid: foley voor de sportminigames.** Discgolf, skatepark en klimtoren hebben nu eigen effecten, met een audit van wat er nog ontbreekt in docs/GELUID-AUDIT.md.
- Delfzijl: de winkelborden staan om het echte winkelmidden in plaats van om het profielhart, honderden meters verderop.
- Dieren en voetgangers kijken naar de dichtstbijzijnde speler, ook in Samen spelen.

- **Minigames: eigen HUD-thema.** Discgolf, pitch & putt, skatepark, kart en golf hebben een eigen titel, accentkleur en icoon op het bord, en golf een klassenmotief in de scorekaart.
- **De midibus heeft een interieur.** Stoelen in rijen, haltestangen en reizigers die zitten of staan, zichtbaar door de ramen.
- **Schepen varen een rechte koers.** Het vaarnet geeft een stabiele koers (60% minder roeractiviteit), een schip verschijnt alleen buiten je blikveld en grote schepen varen bij een haperend beeld nog even door.
- **Benchmark toont het geheugen.** De resultaatkaart noemt de piek van de JS-heap (als je browser dat geeft), de controller kan de run annuleren en er is een doorlopende balansrun.

- **Vlucht en vaart als dienst.** Vliegen heeft een route tussen twee velden, poorten, een checklist, een harde en een zachte landing en een uitslag met medaille; een schip moet per kade aanleggen en verliest punten bij een gemiste halte of te hard varen.
- **Samen spelen: PvP-arena.** Op het veld in het Stadspark vechten twee teams om drie zones, met een scorebord, respawn en een uitslag; alleen buiten passive mode, en dood kost niets.
- **Samen spelen: een gastheer zonder speler.** Een sessie kan zonder lokale speler draaien en bij wegvallen neemt de langst verbonden speler over, met de wereld en de opdrachtstand.
- **Nieuwe zijmissie: Klassiek in de Herenstraat.** Jaag de fatbikes bij de snackbar weg met klassieke muziek, in drie stappen, met een beloning en een hint per stap.
- **Streamen kijkt vooruit.** Gebouwen, wegen en water worden in de rijrichting voorgeladen en de geometrie-worker werkt de taken af die de speler nodig heeft, in plaats van een golf oude taken.

- **Samen spelen: een gast start zelf een opdracht.** Bij het startpunt van je eigen volgende opdracht kun je met E vragen om te beginnen; de rest van de groep krijgt "Meedoen?" en de opdrachtstand van een bestaande groep blijft intact.
- **Samen spelen: niets kwijt aan het einde.** Bij binnenkomst en bij het einde wordt het spel van host en gast verrekend, met een sessie-id zodat een beloning nooit twee keer betaald wordt.
- **Safehouse: je eigen kamer.** Achter de deur van je pand in een bestaand gebouw zit nu een kamer met bed, kast en uitgang; slapen, omkleden en naar buiten werken, en een laadbeurt zet je weer netjes bij de deur.
- **Samen spelen: dezelfde markers.** Een gast ziet het doel en het beginpunt met dezelfde wereldmarker als de gastheer, inclusief het garageteken bij een garage of pomp.
- **Loopbanen: vaardigheden per niveau.** Het loopbanenscherm noemt wat je op het hoogste niveau kunt (zoals kaartjes knippen bij de trein) en de winkel zet de wapens vooraan.
- **Kartrace: tussenstand per speler.** Het bord toont per deelnemer de plek, de ronde of de finishtijd, en wie ja zei maar geen gridplek had krijgt een melding.

- **Samen spelen: inzittenden zijn te zien.** Van andermans voertuig zie je nu wie er op welke stoel zit, ook tijdens het rijden en zonder door de carrosserie te steken.
- **Voertuigen: animaties en instappen.** De instap- en uitstapanimatie is uit te zetten bij Toegankelijkheid, en je kunt een passagier uit een voertuig trekken, ook als je een gast bent.
- **Interieurs: auto en trein.** Een gewone auto heeft een dashboard, stuur en hemel op de echte raamlijn; de treincoupé kreeg stoelen met hoofdsteun, bagagerekken en schuifdeuren.
- **Ringrace terug als activiteit.** Solo met de oude H9-regels en samen als wedstrijd met tussenstand en beloning per plek.
- **Reuzenrad op de kaart en bij Activiteiten**, met een eigen icoon en een regel bij de bezigheden.
- **Samen spelen: de gastheer kiest mee.** Start een gast een opdracht, dan krijgt wie het spel opende dezelfde vraag en verliest hij niets als hij nee zegt.
- **Samen spelen: elke speler een eigen rol in de scène**, en de metgezel staat er één keer.
- **Samen spelen: een vaste sessieregel** in de serverlijst, zodat je een openbare sessie terugvindt, met naam, spelers en versie.
- **Reizen met een boot** zet je aan de aanlegplaats en een sprong naar een boot zoekt water in plaats van land.

## [0.50.0] - 2026-10-24

### Nieuw
- Eigen muziek bij het boerenwerk (trekker, maaidorser, laadmachine), het vliegen (vliegtuig en helikopter), een lopende verhaalmissie het fietsen, je safehouse (het menu van je huis), de fotomodus en het pauzemenu: zolang je het doet, vervangt een eigen loop de radio. Een achtervolging gaat voor.
- Eigen muziek voor de PvP-arena staat klaar (wordt gekoppeld zodra de PvP-minigame er is, #454).
- Zes nieuwe nummers op de radio voor overdag, in andere stijlen dan de rest (Proat in de ochtend, De hits en Avondproat).

## [0.49.0] - 2026-10-24

### Nieuw
- Samen spelen: een sprong van wie het spel opende (snelreizen of herstel) haalt niemand meer bij; iedereen speelt vrij door de wereld. Alleen als er meer dan acht groepen uit elkaar zijn (geheugen) of iemand vastzit, wordt hij nog bij de groep gezet.
- De acht Freesound-geluiden zitten nu in het spel: autodeuren, bandenslip, handrem, remmen op grind en treindeuren. Bij het in- en uitstappen van auto's, bestelwagens en taxi's hoor je de portiergreep, de deur open en de deur dicht (ook bij andere spelers in Samen spelen, zachter op afstand); bandenslip in bochten en bij driften piept mee met de synth, de handrem klinkt bij het pakken boven ongeveer 25 km/u en remmen op gras knarst. De treindeuren in de machinistdienst hebben een eigen open-, piep- en dichtgeluid dat de deurstatus volgt. Valt een opname weg, dan klinkt het oude synthgeluid (#460).
- Korte geluidjes bij de afteller, de finish, de uitslag, Meedoen?, het vertrek van de trein en een halte: de afteller en de finish van de kartrace, een vrolijk of komisch motief voor winnaar en verliezer (bij een teamuitslag het eigen team), een zachte uitnodiging bij Meedoen?, een welkom-ping als een speler verbindt, belletjes en een fluitje als de trein vertrekt en drie zachte tonen bij een halte van trein en bus. Ze zijn in het spel zelf gemaakt (geen opnames), horen bij het effectenvolume, dempen de radio even en spelen nooit twee tegelijk.
- Zes nieuwe nummers op de radio, vooral voor de nacht (Nachtstreek).
- Samen een bus rijden: medespelers stappen in de lijnbus en zitten op een stoel of staan in het gangpad, voor iedereen te zien, met de reizigers van het spel eromheen. De chauffeur rijdt (het stuur geven kan met Y), een tweede speler is hulpje: die opent en sluit de deuren met O en valideert met E de kaartjes van wie instapt. Elke halte wordt gelijk verdeeld met samenwerkingsbonus; tevredenheid telt voor allen. Wie na het begin van de dienst instapt rijdt mee zonder rol en deel. Valt de chauffeur weg, dan neemt een medespeler het stuur of remt de bus veilig af.
- Op een controller en met aanraking bedien je in een bus de deuren (LB) en de kneel (RB); de radio staat daar niet.
- Buslijn rijden met een echte bediening (#444, #396): in de bus van de bijbaan Streekbus bedien je de deuren zelf met O (alleen bij stilstand, open deuren slaan onderweg dicht) en laat je de bus knielen met K voor een lage instap. Reizigers stappen pas in en uit als de deuren open staan, en de bus vertrekt pas met dichte deuren. Wie met dichte deuren de halte voorbijrijdt laat de reizigers staan.
- Een reiziger drukt onderweg op de halteknop: het lampje STOP in het busbalkje licht op en de melding noemt de halte. Het balkje toont ook afstand, verwachte tijd en vertraging ten opzichte van de dienstregeling.
- Passagierstevredenheid in de lijndienst: rustig optrekken en remmen, op tijd rijden, geen bumperklever en geen open deuren onderweg. De sterren staan in het busbalkje en tellen mee in het loon, de fooi bij een perfecte rit en de loopbaanpunten voor Bus.
- **Samen spelen: iedereen die meedoet krijgt de volledige beloning (#452):** bij een verhaalmissie, bijbaan, loopbaanronde of prijs krijgt elke speler die J zei het volle bedrag en de volle loopbaanpunten (net zoveel als wie het spel opende); wie nee zei of niet antwoordde kijkt mee en krijgt niets. Zonder antwoord op "Meedoen?" kijk je mee (de vraag blijft in beeld), wie te laat aansluit bij een race, kluisklus of iets tegen de klok kijkt mee tot de volgende opdracht, en een opdracht faalt voor iedereen pas als alle meespelers neer zijn. Laden, een nieuw spel en het verwijderen van het huidige spel kunnen niet terwijl een sessie loopt. Niet in beeld bekeken.
- Samen spelen (#439): Spel overdragen werkte niet vanuit het pauzemenu: wie het spel opende kreeg 'Wacht tot het filmpje voorbij is.', omdat de eigen pauze als filmpje telde. Nu telt alleen een echt filmpje, regel of keuze.
- Eigen muziek voor kart, padel, golf, de klimtoren en voor de trein en de bus: zolang je meedoet (ook in Samen spelen, op je eigen scherm) vervangt een eigen loop de radio. Een politieachtervolging blijft belangrijker dan padel, golf, klimtoren, trein en bus; de kartrace en de autorace gaan voor de achtervolging. Niet gehoord of in beeld bekeken.
- Golf (#453): de bal van Pitch & putt rolt nu echt. Hij valt met zwaartekracht, stuitert, rolt met een eigen wrijving op de green, in het gras en in het zand (daar blijft hij liggen), volgt de hellingen en valt in de put of tikt de rand en rolt eroverheen. Op baan 4 ligt een vijver: een bal in het water kost een strafslag en gaat terug naar waar je sloeg. Je ziet je baan vooruit en de krachtbalk toont een percentage. Nieuwe iconen (vlag, wedge, putter, zand, beurt) en geluiden voor slag, putt, stuiter, rol, zand, plons en de rand van de put. Met meer spelers om de beurt op één scherm staat er een scorebord per speler in de balk. In de wedstrijd tegen elkaar (#443) rekent iedereen op dezelfde vaste hellingen en dezelfde spreiding per slag, dus dezelfde slag geeft op elk scherm dezelfde uitkomst. Niet in beeld bekeken.
- **Samen spelen: wat nog niet samen werkt:** met twee of meer spelers is een onderdeel dat nog niet samen werkt (skatepark, botsauto's, waterskiën, trekker, rondvaart, trein, de meeste andere bijbanen) grijs op de kaart, en een onderdeel dat deels werkt (zoals een kraak) heeft een klein markeringsbolletje. Bij aanwijzen of klikken staat er "Dit werkt nog niet samen." of "Dit werkt nog maar deels samen.", ook bij het zetten van een routepunt. Vóór de start van zo'n onderdeel krijgen jullie dezelfde waarschuwing, maar je mag het gewoon proberen. Met één speler verandert er niets.
- Samen spelen: bij een verhaalopdracht tellen nu alle meespelers mee, niet alleen wie het spel opende. Een gast die meedoet kan het doel bereiken, een plek bezetten, instappen of de achtervolging bijhouden, en de opdracht loopt door als wie het spel opende neergaat of wordt opgepakt zolang een meespeler nog staat.
- **Samen spelen: bijbanen samen doen (#452):** Grunn Taxi, de Hap & Rap bezorger en de krantenwijk kun je samen doen. Druk als gast E bij het startpunt: wie het spel opende start de baan voor je. De anderen krijgen Meedoen? (J of N, zonder antwoord kijk je mee; wie later komt kijkt mee tot de volgende baan). Je ziet het doel en de marker, rijdt mee als passagier, bezorgt als tweede bezorger (wie het eerst bij de deur staat haalt op en geeft af) of gooit kranten mee (E). Iedereen die meedoet krijgt bij elke ronde de volledige beloning in het eigen geld en de eigen loopbaan, ook als iemand anders wegvalt. De andere bijbanen blijven bij wie het spel opende.
- **Samen spelen: iedereen kan een wedstrijd starten (#452):** ook een gast start de kartbaan, discgolf, pitch en put, de klimtoren of padel met E bij het startpunt; de anderen krijgen "Meedoen?" en wie startte doet mee. Wie het spel opende krijgt dezelfde vraag en mag N zeggen: dan loopt de wedstrijd zonder hem door, ook als hij een menu of de kaart open heeft. Kan een verzoek niet (een opdracht, bijbaan of filmpje loopt, politie achter je aan), dan krijgt de gast een duidelijke melding.
- **Samen spelen: discgolf, padel en de klimtoren tegen elkaar (#443):** wie het spel opende drukt E bij de eerste tee van het Stadspark, bij de deur van een padelbaan of bij de mat van de klimtoren; iedereen krijgt "Meedoen?" (J of N, geen antwoord is nee). Discgolf: iedereen speelt dezelfde negen banen tegelijk op het eigen scherm, met dezelfde wind en dezelfde spreiding; het scorebord toont de stand en de beloning per plek gaat naar ieders eigen geld. Padel: twee tegen twee (met twee of drie spelers vult de computer de lege stoel als maatje) op één baan; wie het spel opende rekent de bal, de gasten sturen alleen hun toetsen, teams en stand staan in het bord. Klimtoren: iedereen klimt tegelijk dezelfde muur op het eigen scherm; wie boven is wint op tijd (een val kost vier seconden), wie niet boven kwam telt daarna op hoogte, en de beloning gaat per plek. Wie wegvalt of stopt wordt vervangen door de computer en krijgt niets; valt een hele ploeg weg, dan wint de andere ploeg.
### Opgelost
- Samen spelen (#388, #434): rijdt wie het spel opende snel weg, dan zet het spel een medespeler te voet niet meer terug; alle spelers zijn gelijkwaardig. Met B kom je weer bij de groep.
- Samen spelen (#428): je eigen voertuigen (auto, boten) staan niet meer vast in beeld in de wereld van een ander terwijl je meespeelt; ze gaan opzij en staan er na het verlaten van de sessie weer, ook na het overdragen van het spel.
- Samen spelen (#434): na het overdragen van het spel toont het paneel Samen spelen bij iedereen de sessie (kamercode voor wie het spel nu draait, Iedereen stoppen of Spel verlaten) en springt het niet meer terug naar het beginscherm.
- Samen spelen (#434): wie door wie het spel draait uit het spel is gezet ziet de kamercode in de melding en heeft hem klaar staan in het invoervak om opnieuw aan te sluiten.
- Muis na een menu (#435): sluit je het pauzemenu, de kaart of de winkel met een klik of een toets, dan pakt het spel de muis meteen weer; je hoeft niet eerst nog eens in het spel te klikken. Opent de vraag "nu al spelen?" of het hulpaanbod terwijl je de muis vast hebt, dan komt het pauzemenu er niet meer overheen (je hoefde soms meerdere keren Escape te drukken).

## [0.48.0] - 2026-10-24

### Nieuw
- Muis omhoog en omlaag voelt nu hetzelfde als links en rechts: met de kijker van het jachtgeweer ging de hoogte te snel en de camera volgde omhoog en omlaag met vertraging.
- Samen spelen: het jachtgeweer werkt nu ook als gast: houd de rechtermuisknop vast om door de kijker te richten, het schot gaat precies waar het richtkruis is en iedereen ziet het schot.uw
- **Samen spelen: passieve stand en spelers tegen elkaar (#447):** onder Pauzemenu, Spelers staat de knop Passieve stand. Iedereen begint op passief: geen schade tussen spelers, zoals het was. Zetten twee spelers de stand bewust uit, dan kunnen ze elkaar slaan en beschieten (geen bloed). Omschakelen kan niet binnen 10 seconden. Neergaan door een medespeler kost niets: je staat meteen weer op en bent 6 seconden beschermd. De lijst toont wie passief is en het kaarticoon van een passieve speler is grijs zodra er iemand actief is. Niet in beeld bekeken.
- **Samen spelen: gezamenlijke keuzes (#452):** alle spelers zijn gelijkwaardig. Slapen (bed, bank, "slaap tot de avond") en onderduiken vragen de anderen om akkoord: J of N, 10 seconden, geen antwoord is nee; wie alleen speelt beslist zelf. Een snelreis voor jezelf mag zonder akkoord en zet de anderen niet mee neer, maar verzet de klok niet. Een speler die wegvalt houdt de rest niet meer op (alleen een opdracht die hem echt nodig heeft zet het wachtscherm). De afspeel-vooruit-dialoog, snelreis, laadscherm, fotomodus en het hulpaanbod laten de wereld voor de anderen doorlopen. Cheats en het testmenu staan uit zodra er een tweede speler is.
- **Samen spelen: de melding "X heeft het spel op pauze" is weg:** als wie het spel opende een menu of de kaart opent, loopt de wereld door of staat hij stil zonder dat een gast een melding krijgt (wensen van de eigenaar, playtest 23-10).
- Hogere golven en kielzog (#417, deel 1): op open water, ruim van de kust, wordt de golfhoogte groter met de wind (meer bij regen en onweer), in het water en voor de boten. Een boot die hard vaart (vanaf ongeveer 18 km/u) trekt een V-vormig kielzog dat uitdooft met de afstand; suppers, kano's, kajaks en waterfietsen in het kielzog wiebelen mee en lege vaartuigen drijven er langzaam van weg. Blijft de golf te hoog voor jouw supper of kano, dan zie je hem eerst flink wiebelen (met een tip) en val je daarna van de plank in het water: nat, zonder schade, en met E klim je er weer op. De golfhoogte op zee is lokaal (geen gast-sync). Niet in beeld bekeken.
- Overlast bij de snackbar (#400): nieuwe bijbaan in de Herenstraat. De Kroketkoning belt: de Dikke Banden hangt voor de deur met fatbikes. Loop erheen en kies per poging (hooguit drie) een grappige actie: een gesprek, een bord, een wedstrijdje om de Grote Markt, een dweil of een wals uit de speaker (alleen tekst). Wissel van soort voor een bonus; sommige acties werken niet. Ze fietsen lachend weg, of vertrekken vanzelf, en het loon is altijd positief. Eigen kaarticoon, onder het vak Horeca. Niet in beeld bekeken.
- Voertuigen, stuur en bediening (#442): het stuur van een auto draait zichtbaar mee met je bocht, ook door de ruiten van buiten gezien; fiets, step en brommer krijgen een stuurstang en voorwiel die meedraaien; de trekker heeft een cabine met stoel, stuur en dashboard, en een ploeg die je met Z aankoppelt en omhoog of omlaag zet, met X zet je de aftakas aan of uit; boten hebben een roer dat meedraait en de rondvaartboot, de open sloep en de binnenvaartbrug een stuurwiel. Alles verschijnt alleen binnen 25 meter. Met C schakel je in de auto tussen de volgcamera en het binnenzicht (de V-toets blijft de filmcamera). Bij het instappen staat per soort een korte uitleg, nu ook voor de quad en de foodtruck.
- Vliegschool, eerste lessen (#397): zeven nieuwe lessen vooraan in het menu, naast de dertien die er al waren (nu twintig). Vliegtuig: Opstijgen (gas, optrekken en klimmen naar 60 meter, recht op de baan), Rechtdoor, Hoogte houden, Bochten (vier koersen aanvliegen en vasthouden) en Rondje om de vliegplek (twaalf ringen in een cirkel). Helikopter: Naar voren (laag en recht) en Landen op een plek (op de gele cirkel in het veld). Instructeur Wolkje geeft bij elke goede of foute poging een regel in de balk; sterren, geld en Loopbaanpunten werken zoals bij de andere lessen.
- Vliegtuig, instrumenten (#444): onderin beeld een paneel met kunstmatige horizon, kompas, hoogte, snelheid, stijgen of dalen, gas, kleppen, landingsgestel en de wind, met de toetsen eronder. Bij het instappen krijg je een korte uitleg in tekst.
- Vliegtuig, kleppen en landingsgestel (#444): K zet de kleppen een stand verder (0 tot 3: lagere start- en landingssnelheid, meer weerstand; boven 210 km/u klappen ze vanzelf in), G haalt het landingsgestel in of zet het uit (met de controller LB en X). Landen zonder gestel is een crash.
- Vliegtuig, landing en wind (#444): een landing is zacht als je rustig zakt, niet te snel bent en de neus niet omlaag staat; anders is hij hard. Er staat een zomerse bries (0 tot 7 m/s, uit de windrichting van het weer) die je in de lucht laat driften en bij start en landing meetelt als tegenwind of rugwind; in de lessen staat hij zachter.
- Samen spelen, races (#443): een race tegen elkaar op de kartbaan in Ulrum. Wie het spel opende drukt E bij de kassa en elke speler krijgt "Meedoen?" (J of N, 10 seconden; zonder antwoord kijk je mee). Wie ja zegt rijdt mee in dezelfde kart op dezelfde baan, met AI-rijders op de lege plekken (vier karts), een gezamenlijke start met aftellen (3, 2, 1), plaats, ronde en tijd live op het scherm en een tijdslimiet. Aan het eind staat de eindstand en krijgt elke speler een beloning per plek in het eigen geld en de eigen loopbaan; met J vraag je een rematch, waarin de pole een plek opschuift. Valt een speler weg of stopt, dan rijdt de kart door onder de AI en loopt de race gewoon door voor de anderen.
- Samen spelen, golf (#443): pitch & putt tegen elkaar. Wie het spel opende nodigt uit (Meedoen? met J of N); iedereen speelt dezelfde zes banen tegelijk op zijn eigen scherm, met dezelfde spreiding per slag. De stand staat in het bord, wie het spel opende houdt het scorebord en na de laatste baan komt de uitslag met een winnaar en een beloning per plek in het eigen geld en de eigen loopbaan. Er is een tijdslimiet, banen die niet af zijn tellen als par plus vier, en wie wegvalt of stopt telt niet meer mee zonder dat het de anderen ophoudt. Pass-and-play op één scherm (1 tot 4 spelers) blijft zoals het was.
- Eigen machines (#415, stap 2): kies onder Loopbanen > Boerderij > Machines een trekker (Wierdetrekker W60 of Kleibijter K140), de maaidorser Korenwolf M3 of de laadmachine Laadkabouter L45 en koop of huur hem per speldag. Ze staan op je erf (het erf heeft nu een huis, schuur, silo en een dieselvat in beeld) en je stapt gewoon in met E. Een machine verbruikt diesel (tank bij met R bij het dieselvat op je erf of bij een pomp) en slijt: boven de 40% slijtage rijdt hij trager en drinkt hij meer, en een onderhoudsbeurt zet hem weer op nul. Een lege tank of een versleten machine kruipt nog naar het erf. Een gehuurde machine betaal je elke speldag; te laat betalen en hij gaat terug.
- Werktuigen (#415, stap 2): ploeg, cultivator, zaaimachine, mestverspreider, spuit, maaier en aanhanger. Rij met je trekker naast een werktuig en druk E om het achter je te koppelen (of loop erheen en druk E); X koppelt los, G zet de aftakas aan of uit, T hef omhoog of omlaag. De prompt boven de trekker toont de stand en wat er nog nodig is om te werken. De maaidorser oogst zelf, met maaitafel omlaag en dorsen aan.
- Veldwerk met je eigen machines (#415, stap 2): ploegen, cultiveren, zaaien, bemesten, spuiten en oogsten doe je nu zelf op je percelen met het juiste werktuig. De rijen veranderen zichtbaar terwijl je werkt (kleur en strepen per fase, gewassen die groeien en verdwijnen bij het oogsten). Elk perceel houdt zijn eigen stand; het werk begint op het perceel waar je werktuig staat. Nieuw: graan, en gras op weiland (met de maaier). Cultiveren en spuiten geven elk tot 8% meer opbrengst, de opbrengst volgt de grootte en bodem van het perceel, en de grond wordt moe van dezelfde teelt achter elkaar. Oogst die in de schuur ligt laad je met E op de aanhanger bij je erf en breng je rustig naar de afnemer (hard remmen en te hard rijden morst).
- Loonwerker en economie (#415, stap 2): Loonbedrijf De Ploegschaar doet een klus op je actieve perceel tegen een bedrag per hectare (netjes, niet perfect; het zaaigoed en de mest betaal jij), ook het wegbrengen van de oogst. Het kasboek toont omzet, kosten en resultaat per veld en per boekjaar (honderd speldagen) met de posten, en bij Bank leent Boerenbank Noordhoek je tot €25.000 tegen een kleine rente per speldag; de rente komt bij de schuld en niemand neemt iets af. De bijbaan Eigen boerderij blijft werken als loonwerk met een gehuurde machine.
- Machinist, cabine (#444): een trein bestuur je nu met een tractiehendel in plaats van gas. W en S schuiven de hendel een stand (Tractie 1 tot 4, Rollen, Rem 1 tot 3), met de trekkers van een controller kan het ook; Spatie blijft de noodrem. Onderin beeld staat het cabinebord: snelheid, het snelheidsbord, de hendel, het volgende station met afstand en tijd, de deuren en storingen. Bij het instappen legt een kaartje de bediening uit.
- Machinist, waakzaamheid en deuren (#444): rij je een tijd zonder iets aan te raken, dan vraagt de trein om de waakzaamheidsknop (K); reageer je niet, dan remt hij zelf (een veiligheidsfout in je dienst). Op een halte doet O de deuren open of dicht: te vroeg dicht, voor de vertrektijd, kost punten.
- Machinist, dienstregeling en eindstand (#444): elke halte heeft een aankomst en een vertrektijd. Op lange stukken komt een storing: een rood sein (stoppen en wachten) of een overweg met dichte slagbomen (maximaal 54 km/u). De eindstand toont punctualiteit, comfort en veiligheid, de medaille en je beloning; een rit zonder fouten betaalt extra.
- Trein, binnenin (#442): een wagen met rijen stoelen, ramen, deuren die op een halte opengaan, haltestangen, lampen en een machinistencabine, met reizigers die zitten of staan. C zet de camera in de cabine, T laat je opstaan en rondlopen in de rijdende trein (op de vloer, door het gangpad, van wagen naar wagen); bij een open deur stap je met E uit. Alleen dichtbij gebouwd.
- Live bussen (#395): bussen rijden waar ze in het echt rijden. Het spel haalt eens per minuut de publieke buslocaties rond Groningen op (open data, zonder account) en laat een bus op een lijn de echte bus volgen, met gladgestreken beweging en snelheid; alleen dichtbij jou, hooguit drie tegelijk. Is er geen data, geen verbinding of rijdt de echte bus niet meer, dan rijdt de bus zijn eigen dienst, zoals voorheen. Er worden geen gegevens van jou verstuurd. Uit te zetten bij Instellingen, Spel, Live bussen.
- Samen spelen, verhaal (#429): een verhaalopdracht die je als gast meespeelt en die lukt, telt ook in je eigen verhaal en opgeslagen spel. Had je hem al gedaan, dan krijg je alleen de beloning. Is je eigen verhaal er nog niet, dan zie je bij "Meedoen?" eerst een spoilerwaarschuwing en kies je J of N (zonder antwoord doe je niet mee): bij J springt je verhaal mee naar die stap, de stappen ertussen tellen als overgeslagen (met de helft van hun beloning) en je speelt daarna in je eigen spel verder. Het opslaan gebeurt pas bij de uitslag, in één keer, zodat een crash je spel niet half laat.
- Percelen en erven (#415, stap 1): bij Hoogkerk, Zuidhorn, Winsum, Bedum, Sauwerd en Leek liggen akkers en weilanden die je kunt kopen of huren (per speldag of per week, vooruit betaald), met grootte, bodemkwaliteit (goede grond geeft meer oogst) en een verzonnen verhuurder. Betaal je de huur twee periodes te laat, dan gaat het perceel terug naar de verhuurder. Je kunt ook een erf (huis, schuur, silo en plekken voor machines) kopen of huren als thuis en je oogst daar bewaren; Boerderij De Zonnehoek blijft de eerste. Onder Loopbanen > Boerderij staan de nieuwe onderdelen Percelen en Erf, en op de kaart is er een laag Percelen (geel te koop, blauw te huur, groen van jou) met een doel naar elk perceel. Machines en werktuigen en samen spelen volgen later (nog niet in beeld bekeken).
- Kaart (#445): een klik op een plek of een icoon opent een balk met drie keuzes met een icoon: Zet routepunt, Reis erheen (met de kosten en de duur) en Info. Er is één waypoint tegelijk, met een lijn, de afstand en een baken in de wereld; klik er nog eens op of kies Haal weg (Del, of X op de controller) en het is weg. Reis erheen is een eigen stap: Snel reizen kost tijd en geld (de aanbevolen vervoerswijze staat gemarkeerd), Zelf gaan zet een routepunt en je rijdt of loopt zelf. De eerste keer staat er een korte uitleg bij de kaart, te sluiten en terug te vinden onder Besturing, Hulp; onder de kaart staan de toetsen of knoppen. Een gast bij Samen spelen kan een routepunt zetten; Reis erheen kan alleen in zijn eigen spel en zegt dat ook. Niet in beeld bekeken.
- Reiskeuze (#445): het keuzevenster bij een reisstap heet nu Snel reizen, Zelf gaan en Overslaan, met een zin per keuze, de kosten en de duur en de aanbevolen keuze gemarkeerd. Het kaartjesmenu op het station zegt Zelf de trein besturen of Als passagier meegaan in plaats van vertrekken en meerijden.
- Dieren (#437): katten en honden aaien. Sta je te voet binnen 2 meter van een tamme kat of een hond aan de lijn, dan staat er een tip (E, Aaien). Je zakt door de knieën en strijkt over de vacht, de kat gaat zitten en spint, de hond kwispelt en piept blij; je krijgt +5 gezondheid en een punt voor de nieuwe prestaties Zachte hand, Poezenpraatje en Knuffelkampioen (5, 25 en 100 keer). Een schuwe kat loopt nog gewoon weg. Het spinnen en piepen zijn zelf gemaakt van de bestaande toon- en ruisbouwstenen, geen nieuwe opname (nog niet in beeld bekeken).
- Pitch & putt (#438): met 1 tot 4 spelers op één scherm, om de beurt. Druk voor de eerste slag op 2, 3 of 4. De verste bal slaat, op de tee heeft de eer wie de vorige baan het beste speelde, het scorebord en wie er aan de beurt is staan in de balk, de camera volgt wie slaat, en na zes banen komt een uitslag (met gelijkspel). Een persoonlijk record en medaille zijn er alleen als je alleen speelt (nog niet in beeld bekeken).
- Loopbaan (#438): vanaf Kaartjesknipper (spoor, niveau 3) kun je op het perron kaartjes controleren: loop naar een reiziger, druk E, en na een ronde van vijf reizigers betaalt het loon van het vak en tellen de punten mee. Per station hooguit een ronde per kwartier. In de trein zelf kan het nog niet (nog niet in beeld bekeken).

### Veranderd
- Opening: de poes in de keuken springt nu van de vensterbank op de vloer en blijft ver van Tessa; de camera blijft bij Tessa en houdt de poes uit beeld bij haar (#434).
- Verhaalberichten aan het eind van het verhaal wijzen nu naar het menu onder Activiteiten, niet meer naar de telefoon onder Te doen (#273).
- Delfzijl: kaartlabel, bord en Reis erheen (safehouse) staan nu in het winkelmidden in plaats van 843 m ten westen daarvan; de wereld zelf is niet veranderd (#422).
- Gedenktekens in de streek houden hun type en plaats maar tonen geen persoonsnaam meer (#419).
- Winkel (#437): het tabblad Alles staat nu achteraan in plaats van voorop, en een winkel opent bij de eerste afdeling (bij Pang Wapens & munitie).
- Ommeland (#437): Pootje baden bij Kropswolde is geen dorpsuitje meer, het had geen doel; de strandtent De Natte Voet blijft.
- Samen spelen: een gast met een wapen. Het wapen en de patronen komen uit zijn eigen spel; hij kiest ze met 1 tot 4 of het muiswiel en slaat of schiet met de muisknop. Wie het spel opende rekent de slag of het schot uit vanuit het lichaam van de gast, met de schade, de kogels en de patronen van dat wapen. Schade en misdaad tellen bij de gast, de anderen zien het wapen in zijn hand en zijn zwaai of schot.
- Samen spelen: de politie schiet ook op een gezochte gast. Een kogel raakt hem, de schade komt van zijn eigen gezondheid en hij valt er niet door om.
- Samen spelen: een gast die in een stilliggende boot zit (als bestuurder of bijrijder) kan vanaf het water hengelen, net als wie het spel opende.
- Samen spelen: het geluid bij een gast klinkt zoals bij wie het spel opende. In een dichte auto of bus dempt de cabine het gemurmel van de menigte, de wind en het verkeer ook bij de gast, en de menigte bij de gast is die van wie het spel opende.
- Samen spelen: alleen wie het spel opende bepaalt of een filmpje of verhaalstap voor iedereen wordt overgeslagen. Een gast kan zijn eigen weergave van een filmpje wel overslaan (Spatie vasthouden), de scène loopt bij de ander door. O doet bij een gast niets en geeft een melding.
### Opgelost
- Grote Markt (#327): het vijvertje op het plein ligt weer op straatniveau in plaats van als put op het niveau van de gracht, zodat er geen gat of water meer is waar een auto in verdwijnt. Een kleine vijver naast een weg of onder een brug blijft zoals hij was.
- Samen spelen (#433): een dier dat een gast ziet, wordt nooit groter dan zijn eigen bouw, en een dier van een onbekende soort wordt niet getekend.
### Opgelost
- Perrons (#436): de perrons van Groningen Noord, Hoofdstation en Europapark zijn nu een echte vlakke vloer op de hoogte van het spoor plus 1,02 m (op Noord, op de dijk, dus 6,62 m hoog), met een gele rand en een gemetselde zijkant. Je loopt erop, je rijdt er niet doorheen en een auto komt er nooit op; de rand is alleen bij de trap open.
- Perrons (#436): een trap (hoog perron, zoals Groningen Noord) of een helling (laag perron) van straatniveau naar het perron, op de plek waar OSM de trap tekent of anders waar niets in de weg staat, met een blauw bord Naar perron en paaltjes aan de voet: een fiets past ertussen, een auto niet.
- Perrons (#436): een trein raakt niemand die op het perron staat, wel wie op het spoor staat. In Electron bij Noord (trap op gelopen tot 6,62 m) en Europapark bekeken en gemeten; de landelijke haltes houden hun eigen perron.
### Gerepareerd

## [0.47.0] - 2026-10-24

### Nieuw
- Samen spelen (#429): wie hengelt, pannenkoeken bakt of de beiaard speelt als gast is nu te zien voor wie het spel opende en voor de andere gasten: een staande speler met hengel, pan of klepels in de hand (nog niet in beeld bekeken).
- Samen spelen (#434): wordt een gast gezocht, dan staan zijn sterren ook in het scherm van wie het spel opende. Zijn twee spelers gezocht, dan jaagt de politie op het hoogste niveau, bij gelijk niveau op wie al gejaagd werd of anders op wie het dichtst bij de politie staat; verdwijnt dat doelwit, dan komt de ander aan de beurt.
- Samen spelen (#429): een gast die aansluit terwijl een opdracht loopt krijgt ook de vraag 'Meedoen met ...?' (J of N) en hoort wat er speelt.
- Samen spelen (#429): aansluiten terwijl je eigen opening of een filmpje nog loopt stopt dat filmpje en sluit meteen aan, in plaats van 'Wacht tot het filmpje of het herstel klaar is.'
- Samen spelen (#438): openbare sessies. Wie het spel opent kan in de wachtkamer kiezen voor Maak deze sessie openbaar, na een melding die uitlegt wat er openbaar wordt (de naam van de sessie, het aantal spelers, de versie en de kamercode; geen IP-adres) en hoe je het weer uitzet. Spelers openen de lijst via Openbare sessies, in het hoofdmenu bij Samen spelen en in de wachtkamer, ook na een melding, en sluiten met een klik aan. Een sessie is standaard privé en alleen met de kamercode te bereiken. De lijst ververst zichzelf, laat een andere versie als niet aan te sluiten zien en kent Melden om een sessie op jouw apparaat te verbergen.
- Samen spelen (#439): valt wie het spel opende weg (12 seconden niets gehoord, zonder afscheid), dan neemt de speler met de beste verbinding het over. Iedereen krijgt elke ~10 seconden een compacte herstelstand; de groep kiest samen dezelfde opvolger (laagste ping, bij gelijk de laagste plek), die de kamer opent waar de anderen vanzelf aansluiten, met de lopende opdracht, de tijd, het weer en de kapotte objecten. Lukt het niet, dan is de volgende aan de beurt. Alleen met een kamercode en alleen als er gasten zijn.
- Samen spelen (#439): bij het spel overdragen wordt de lopende opdracht echt hervat, gaan kapotte objecten en voertuigen van spelers mee en komt de nieuwe speler op de plek waar het spel stond. Lukt het aansluiten bij de nieuwe speler niet, dan neemt wie het spel opende het weer over.
- Fotomodus (#435): een nette knoppenbalk onderin met alle toetsen en de knoppen Foto maken en Terug, een vrije camera (WASD, muis slepen of pijlen) die los staat van Tammo en over de hele wereld kan, en Escape sluit de fotomodus zonder dat het pauzemenu eroverheen komt.
- Kaart (#435): de grens met Friesland, Drenthe en Duitsland staat weer in een eigen kleur op de kaart, met de naam van het buurgebied in dezelfde kleur.
- Spullen (#435): pictogrammen bij elke categorie en elk ding, en een lege categorie (Werpspul, Thuis, Upgrades) legt uit waar je het vindt.
- Prestaties (#435): De hele kaart verkend (en een kwart en de helft), en prestaties voor het veroveren van buurten, wijken, woonplaatsen, gemeenten en de provincie: ze volgen de gebiedenvoortgang.
- Verhaal > Aanwijzingen (#435): per opdracht gegroepeerd, het deel waar je nu in zit bovenaan.
- Shift zonder sprint (#435): op de fiets of in het water zegt het spel nu waarom er niets gebeurt (even uitpuffen, buiten adem).
- Garage (#435): de 3D-voorbeelden van de voertuigen worden opnieuw getekend als de grafische kaart de verbinding even kwijt was, en lege plaatjes blijven niet hangen.
- Meerijden in de trein (#436): de camera volgt de trein nu per seconde in plaats van per beeld, zodat het beeld niet meer stottert als een beeld langer duurt.
- Treinen (#436): een trein rijdt niet meer dwars door een auto of speler heen die onder een brug op het spoor staat; alleen wat echt op de brug (hoger dan het spoor) rijdt blijft heel.
- Verkeer (#436): een wesp of fiets glipt niet meer door een bus heen als twee wachtende voertuigen elkaar moeten laten voorgaan.
- Dieren (#436, #433): een dier wordt nooit groter dan zijn eigen model, alleen de duif bij de cheat Reuzenduif; de gans heeft poten en slaat met zijn vleugels als hij schrikt.
- Reclametaxi (#436): het dakbord blijft aan zijn taxi hangen.

## [0.46.0] - 2026-10-23

### Nieuw
- Samen spelen (#429, #434): een gast kan nu zelf hengelen (I aan het water, E bij de steiger in Meerstad), pannenkoeken bakken en de beiaard spelen, op zijn eigen scherm en met zijn eigen vangst, visboek, loopbaan en geld. Er verdwijnt niets uit de wereld van wie het spel opende; je lichaam blijft staan zolang je speelt. Bij discgolf, pitch en put, skatepark, kartbaan en de andere minigames die iets in de wereld neerzetten staat nu "Alleen bij wie het spel opende".
- Samen spelen (#429): je eigen akker groeit ook door terwijl je meespeelt, en in het pauzemenu (Boerderij) zet je de akker op je kaart. De klussen met de trekker doe je in je eigen spel.
- Samen spelen (#434): een gast stapt met E zelf in een vrije auto, fiets, scooter of boot en bestuurt hem; met E stap je uit zodra je bijna stilstaat. Wie meerijdt of toekijkt ziet de bestuurder in het voertuig. Valt de gast weg, dan staat het voertuig stil en is de stoel vrij. Een helikopter of vliegtuig besturen kan alleen in je eigen spel.
- Samen spelen (#434): ook een gast kan door de politie gezocht worden. Een voetganger aanrijden of een geparkeerde auto stelen terwijl iemand toekijkt levert eigen sterren op. De politie jaagt op wie de meeste sterren heeft en pakt die gast: de boete gaat van het eigen geld af en het voertuig blijft staan. Wie het spel opende wordt er niet voor gepakt. De politie jaagt nog op één speler tegelijk.
- Samen spelen (#439): in het onderdeel Spelers staat bij elke speler de knop 'Spel overdragen'. Het overdragen zelf werkt nog niet: je krijgt de melding 'Nog niet beschikbaar' en je houdt het spel.
- Samen spelen (#439): wie het spel opende kan het overdragen aan een andere speler (Spel, Spelers, knop 'Spel overdragen'). Die speler krijgt de vraag met J of N (zonder antwoord is het nee), daarna staat het spel bij iedereen heel even stil. Tijd van de dag, weer, gezocht niveau, de lopende opdracht en kapotte dingen gaan mee; verkeer, voetgangers en dieren ontstaan opnieuw. De anderen en wie het spel opende sluiten vanzelf aan bij de nieuwe speler, zonder nieuwe code. Ieders eigen geld en voortgang blijven van zichzelf. Lukt het niet (nee, geen antwoord, niet bereikbaar, speler valt weg), dan zie je 'Jij houdt het spel.' en gaat het spel gewoon door. Alleen met een kamercode; getest met nepverbindingen, nog niet over echt internet en nog niet in beeld bekeken.

## [0.45.0] - 2026-10-23

### Opgelost
- Boerderij (#437): de bietenoogst bij Hoogkerk heet nu 'Loonwerk: bietenoogst' en staat onder Boerderij, met een verwijzing naar je eigen akker. Bij het ploegen, zaaien, bemesten en oogsten staat uitgelegd wat je moet doen: de machine werkt vanzelf zodra je in de rij rijdt (geen knop nodig), welke snelheid in km/u de rij wil en dat harder rijden slordig werk is. Stoppen kan altijd via Esc, en na je dienst staat je akker met de volgende klus als doel op de kaart.
- Hengelen (#437): de hengel zwiept uit, de lijn hangt door, het dobbertje dobbert, trilt en zakt bij een beet, er komt een plons en een gevangen vis springt even op voordat hij terug het water in gaat. Werkt ook vanuit een boot.
- Pitch en put (#436): de bal is veel kleiner dan het hol, en de camera staat altijd over de schouder van de speler. Er is een beurtmodel voor meer spelers klaar (wie het verst van het hol ligt slaat); het koppelen aan meerdere spelers volgt.
- Wapens (#437): een gekocht wapen blijft van jou als de patronen op zijn, en een net gekocht wapen neem je meteen in de hand. Een leeg wapen klikt alleen.
- Pootje baden (#437): bij het strand staat nu wat het oplevert (+30 gezondheid en een poosje fit).
- Discgolf (#436): de schijf springt niet meer van de boom of de mand naar de grond, en de voorbeeldlijn bij de mand knippert niet meer.
- Samen spelen (#434): zodra er een gast in het spel is, loopt de wereld van wie het spel opende door achter het pauzemenu, de kaart en de winkel (alleen je eigen invoer staat stil). Solo blijft pauzeren zoals altijd.
- Samen spelen (#434): een gast ziet de garages en safehouses waar zijn lichaam tegenaan botst, dus geen onzichtbaar huisje meer midden op de weg.
- Samen spelen (#434): een gast ziet waar de volgende opdracht van wie het spel opende begint (gele zuil, kaart en minimap) en leest dat hij meedoet zodra die speler bij de marker staat.
- Samen spelen (#434): boten bewegen bij een gast glad zonder sprongen of slingerende koers, grote schepen verdwijnen niet meer zodra hun midden te ver weg is, en een speler die bij de groep wordt gezet terwijl de ander op het water zit komt in de boot in plaats van in zee.
- Samen spelen (#434): treinen zijn voor een gast al van ver te zien, het vertrekbord van het station verschijnt ook bij een gast, en een trein rijdt niet meer door de derde en vierde speler heen.
- **Playtest 23-10 (#436), treinen:** G (dienst rijden) werkte niet als je bij de kop van de lijn instapte: er was dan geen halte meer voor je. De cabine draait nu om als de trein stilstaat en de dienst gaat de andere kant op. Het kaartjesmenu heet nu "Snel reizen (kaartje)" en "Als passagier meerijden" en zegt erbij dat je zelf rijdt door een stilstaande trein te nemen (E, daarna G). De balk op het machinistenbord heeft een uitleg (remweg tegenover de afstand tot de halte). Een trein raakt ook wie op een perron of dijk op dezelfde hoogte staat. Niet in beeld bekeken.
- **Bussen (#436):** elke rijdende bus draagt een lijn en bestemming op het bord, ook een bus buiten zijn dienst (de dichtstbijzijnde lijn). Niet in beeld bekeken.
- **Grens (#436):** bij een terugzetting aan de rand van de wereld sta je (te voet, in de auto of op de fiets) op de weg, niet in een weiland. De wegwijzers met stadsnamen (Centrum, Hoofdstation, Noorderplantsoen) staan niet meer ver van Stad, dus ook niet in Friesland.
- **Safehouse (#436):** een huisje staat niet meer op de rijbaan, ook niet op de rand ervan; het koopmenu toont een huisje in plaats van een bed. Alleen met nepdata gemeten (`safehuisweg_test`); de echte plekken zijn niet opnieuw bekeken.
- **Voertuigen (#436):** een sportmotor heeft een groter en breder achterwiel dan voorwiel; de wielen van de bakfiets draaien op hun eigen maat en niet meer door elkaar. Niet in beeld bekeken.
- **Doodgaan (#436):** een zware klap geeft een korte rode flits, een lichte schok van het beeld en zwaar ademen; bij gezondheid 0 blijft het scherm rood tot de herstart. Zonder getoond geweld: alleen een rode rand en geluid. `lowhealth_test`.
- **Water (#436):** de zon in het water geeft een kleinere, witte weerkaatsing in plaats van een brede gele gloed. Niet in beeld bekeken.
- Samen spelen (#434): bij elke speler in Spel > Spelers staat de knop "Eruit zetten" (met een vraag erachter) voor wie het spel opende. De weggestuurde speler keert terug naar zijn eigen spel met een duidelijke melding en Tessa loopt weer zelf mee.
- Samen spelen (#434): de vier knoppen "Tot 4, 8, 12, 16 spelers" zijn één instelling geworden en "Spel starten" verdwijnt zodra het spel loopt.
- Menu (#435): Afsluiten staat ook in het pauzemenu, de teller bij Spel heeft een poppetje, de voorinstellingen bij Beeld zijn weer knoppen en Cheats staan ook onder Spel > Spelen.
- Menu (#435): meldingen over waarom iets niet mag staan direct in beeld terwijl het menu of de kaart open is, niet pas na Escape.
- Menu (#435): het bolletje bij Personages en Aanwijzingen verdwijnt per personage, of zodra je het tabblad verlaat, en niet meer bij het openen.
- Loopbanen (#435): Veroverd is een tabblad onder Verhaal, Hengelen heet Vissen en heeft een knop naar het visboek (Landbouw naar de boerderij), en bij elke loopbaan staat een knop naar de volgende klus.
- Verhaal en Activiteiten (#435): Opdrachten begint met de volgende stap en een knop naar het doel; Activiteiten bevat geen verhaalmissies meer.
- Kaart (#435): legenda en lagen staan de eerste keer open, ook een gemeente zonder voortgang heeft zijn naam en is aan te wijzen en de provinciegrens staat op elke zoom.
- Garage (#435): het tabblad Auto's staat vooraan en Alles achteraan; bij een voertuig dat te koop is zet "Naar de winkel" een route uit.
- Fotomodus (#435): kantelen kan nu met C en V, want E is instappen. Besturing: zoeken werkt ook bij Toetsenbord en Controller en de dempknop (U) staat met uitleg in beeld.
- Uitleg (#435): de besturing van een nieuw voertuig komt sneller in beeld en de trekker heeft uitleg.
- Samen spelen (#434): voertuigen, mensen, boten en treinen bewegen bij een gast vloeiend in plaats van "een meter en dan stil". De gast tekent tussen twee berichten van wie het spel opende, loopt door met de laatste snelheid als er even een bericht ontbreekt, en springt alleen als er echt iemand wordt verplaatst. Ook een trage computer van wie het spel opende geeft nu een gelijkmatig beeld.
- Samen spelen (#434): een gast kan springen (Spatie) en bukken (Ctrl) en iedereen ziet dat. Het bukken maakt je langzamer, net als in je eigen spel.
- Samen spelen (#434): wie meerijdt zit nu voor iedereen zichtbaar op een eigen stoel: de bestuurder, de bijrijder voorin en de andere spelers achterin; een bestuurder op een fiets trapt zichtbaar mee.
- Samen spelen (#434): de gast ziet het wapen in de hand van wie het spel opende en ziet de slag of het schot.

## [0.44.0] - 2026-10-23

### Nieuw
- Samen spelen (#429): jullie mogen in kleinere groepen los van elkaar door de wereld lopen, bijvoorbeeld twee in de stad en twee in Delfzijl. Wie het spel opende laadt de wereld en het verkeer, de voetgangers en de dieren ook rond elke groep, en wie los loopt wordt niet meer bij de groep gezet. Is de wereld rond een speler nog niet geladen, dan wacht die speler even. Staan er te veel groepen uit elkaar voor het geheugen (meer dan acht), dan zegt het spel dat. Met B kom je altijd weer bij de groep.
- Samen spelen (#429, eerste stap): bij het begin van een opdracht van wie het spel opende vraagt het spel elke gast "Meedoen met ...?": J is ja, N is nee, en wie niets zegt doet na 10 seconden mee. Wie niet meedoet loopt vrij rond (geen "Je kijkt even mee", de opdracht houdt hem niet op zijn plek) en krijgt geen deel van de beloning; waar het verhaal jouw rol nodig heeft is meedoen verplicht.
- **Samen spelen: boten, schepen en treinen van wie het spel opende bij de gast (#428; in Electron met een gescripte wie het spel opende in beeld bekeken, niet met twee echte spelers):** een sloep, een rondvaartboot, een zeilboot, een binnenvaartschip en een groot zeeschip liggen bij de gast op het water zoals bij wie het spel opende, in de juiste richting en met een rustige deining. Een trein van wie het spel opende rijdt langs bij de gast met al zijn wagons, ook op een viaduct; treinen die wie het spel opende niet heeft, tekent de gast niet meer (die stonden stil op een verzonnen plek), en de slagbomen van een overweg gaan dicht als er een trein van wie het spel opende aankomt.
- **Samen spelen: deuren, poorten en bruggen (#428):** een deur van een voertuig die bij wie het spel opende open staat (in- en uitstappen, een bus bij de halte, een bestelbus) staat ook bij de gast open. Een brug die opengaat (met de slagbomen) en een sluis met zijn deuren en zijn waterpeil volgen wie het spel opende, en de poort van de privégarage staat open of dicht zoals bij wie het spel opende. Schuifdeuren van winkels en gewone gebouwdeuren hebben geen toestand die wie het spel opende deelt en doen niets nieuws.
- **Samen spelen: gevallen en dode mensen, wapens en gevechten, dode dieren (#428):** een dode of omgevallen voetganger ligt ook bij de gast op de grond, iemand met een knuppel of ander wapen in de hand heeft dat wapen ook bij de gast en slaat; wie een klap krijgt, schrikt mee. Dode dieren liggen er ook.
- **Samen spelen: toeter en sirene als geluid bij de gast (#428):** de toeter van een voertuig van wie het spel opende klinkt bij de gast (diep bij een boot, laag bij een bus) en de sirene van de politie of een ambulance klinkt als die bij wie het spel opende aan staat, met de geluiden die er al zijn.

### Opgelost
- Samen spelen (#428, duurtest): na een wegval van een gast van meer dan een paar seconden kwamen er van wie het spel opende geen meldingen meer aan (de lijst met spelers, opdrachten, het weer); de verbinding leek gewoon goed. Dat is hersteld: de berichten beginnen na het terugkomen opnieuw te tellen.
- Samen spelen: een gast die weg is, kreeg vijf keer per seconde dezelfde berichten nogmaals. Dat is nu eens per twee seconden, zodat een slechte verbinding niet nog slechter wordt.
- Samen spelen: afgewezen verbindingen (andere versie, spel vol) bleven bij wie het spel opende staan en een speler die vaak terugkwam liet luisteraars achter. Die worden nu opgeruimd, en een nieuwe speler op een vrijgekomen plek ziet de voetgangers en voertuigen direct goed.
- Samen spelen: voertuigen, het doelbaken en de figuren van andere spelers geven hun geheugen weer vrij als ze verdwijnen of opnieuw worden gebouwd, zodat een lange sessie niet steeds trager wordt.
- Samen spelen via een kamercode: een broker die wegvalt terwijl je op een medespeler wacht, wordt opnieuw geprobeerd. Lukt het voorbereiden van de verbinding niet, dan zie je een Nederlandse melding in plaats van een systeemmelding.
- Samen spelen: antwoordt de ander na 30 seconden niet (bijvoorbeeld omdat het spel nog laadt), dan zie je "De ander antwoordt niet" in plaats van eindeloos te wachten. Bij een andere versie van samen spelen staan nu beide versienummers in de melding.
- Pauzemenu (#430): nieuwe indeling. Spel (met het oude Overzicht: waar je bent, Samen spelen, opslaan, laden, opnieuw beginnen, stoppen), Verhaal (Opdrachten, Personages, Aanwijzingen), Loopbanen, Activiteiten (het oude Te doen), Kaart, Spullen, Garage, Prestaties, Foto's en Instellingen. Onder elke titel staat één korte zin over wat erin zit.
- Pauzemenu (#430): Loopbanen heeft bovenaan de sectie Bezigheden met grote tegels voor Vissen en Boerderij. Bijbanen staan alleen nog bij hun loopbaan (met Zet als doel) en niet meer dubbel onder Activiteiten.
- Pauzemenu (#430): alle besturing staat onder Instellingen > Besturing: muis en toetsenbord, controller (indeling, knoppen indelen, Controller testen) en aanraakbediening, met knoppen naar het Toetsenoverzicht, de toetshints en de Hulp met oefenronde. Cheats zijn nu een tabblad van Instellingen.
- Pauzemenu (#430): de telefoon is geen eigen onderdeel meer. Berichten, sms'jes en gesprekken staan bij het personage onder Verhaal > Personages (nieuwste eerst, met bellen als je die persoon kunt bellen). Nieuws, meldingen en contacten zonder personage staan onder Overig. Samen spelen en het speleroverzicht (Spelers, alleen als je samen speelt) zijn tabbladen van Spel; de rijknop Spel toont dan het aantal spelers.
- Samen spelen: de tests voor drie en vier spelers volgen nu het nieuwe meerijden (naast wie het spel opende gezet, zelf instappen met E) en dekken wegvallen en terugkomen van een speler.
- **Samen spelen: wie praat en mensen van een opdracht (#428):** iemand die praat zonder voetganger te zijn (een kermisbaas, een opdrachtgever) heeft bij de gast een tekstballon met zijn naam. Mensen die bij een opdracht horen, een baan doen, een wapen dragen of op de grond liggen komen tot 110 m mee, ook als er veel gewone voetgangers dichterbij zijn.

## [0.43.0] - 2026-10-23

### Nieuw
- Samen spelen (#428): een gast ziet voertuigen precies zoals de gastheer ze heeft: hetzelfde model en dezelfde kleur, deuken en een lekke band, richtingaanwijzers en gevaarlichten, het zwaailicht van de politie, draaiende en sturende wielen, een helikopter met draaiende rotor, boten, schepen en vliegtuigen als echt model, en de treinen van de dienstregeling rijden mee met de gastheer. De gast en de gastheer moeten wel dezelfde versie hebben (het netwerkformaat is vernieuwd, oude versies weigeren elkaar netjes). Nog niet in beeld bekeken: boten op het water en de treinen.
- **Samen spelen: een gast ziet dezelfde mensen, dieren, verkeerslichten en kapotte spullen als de gastheer (#428; in Electron met een gescripte gastheer in beeld bekeken, niet met twee echte spelers):** voetgangers hebben precies de kleding, huidskleur, het haar en de last van de gastheer (ook de agenten), lopen of rennen op dezelfde snelheid, zwaaien, juichen en praten met een tekstballon. Koeien, schapen, honden, katten, eenden en vogels binnen 90 m van een speler staan er ook, met dezelfde soort en kleur. De verkeerslichten lopen gelijk met die van de gastheer. Een bank, bak, lantaarn of boom die bij de gastheer kapot is, is het bij de gast ook (en weer heel als het bij de gastheer weer heel is). De kermis staat als de gastheer hem heeft, de dingen van de stuntavond (parasols, klikos, borden, stoelen en tafels) staan er en vallen weg als ze omver zijn, en de volgende punten van een opdracht zijn te zien. Wat een gast zelf bij het laden aan mensen en dieren kreeg, is weg: hij ziet alleen die van de gastheer. Dit gaat in een eigen, zuinig bericht (ongeveer 1 tot 6 kB/s per gast); beide spelers moeten dezelfde versie hebben (protocol 2). Nog niet: dode of omgevallen dieren en mensen met een wapen of een vechtbeweging worden niet getoond, en geparkeerde auto's uit de eigen wereld van de gast staan nog stil in beeld (de voertuigen komen in een apart deel van #428).
- **Controllerindeling kiezen (#151; niet met een echte controller of in beeld bekeken):** onder Instellingen › Muis & controller kies je nu bij Controllerindeling "Rechterknop bevestigt". Dat helpt als je controller zich anders meldt dan hij is (bijvoorbeeld via Steam): A en B en X en Y wisselen dan echt van plek, in de menu's en in het spel, en de knopsymbolen in beeld volgen je keuze. Automatisch blijft de standaard.

### Opgelost
- **Minigames en nagesprek: de oude zwarte toetsknoppen met groene tekst zijn weg (#151; niet in beeld bekeken):** de hints bij de duivenmodus en het scherm na het spel hebben nu dezelfde witte toetskap als de rest van het spel.

## [0.42.0] - 2026-10-23

### Nieuw
- **Parkeergarages (#418):** in 36 van de 48 gekarteerde parkeergarages (en bij de garages die alleen als punt bekend zijn, zoals in de binnenstad, op de plek van de ingang) staan nu geparkeerde auto's om te stelen, en je eigen auto kan er ook parkeren. Alleen op vrije grond, nooit in een gebouw of in het water. Niet in beeld bekeken; de verdiepingen van de garage zelf zijn niet nagebouwd.
- **Parkeergarages onder het Forum en de Ossenmarkt (#418):** een inrit met slagboom en bord op straat (gewoon op de opening af rijden of lopen, zonder iets in te drukken) brengt je met een korte zwarte overgang met je auto in een ondergrondse hal met ruim vijftig geparkeerde auto's om te jatten, met garagelicht; bij de uitrit sta je weer voor de inrit. Te grote voertuigen (bus, trailer) mogen er niet in. In Electron bekeken: inrit, hal, in- en uitrijden en te voet.

### Opgelost
- Controller: de knop onderin het pauzemenu voor de kaart (M) toont nu de juiste knop (Overzicht/Min) in plaats van Y.
- **Samen spelen: een gast wordt nooit vanzelf in een voertuig gezet (playtest 22-10):** blijft een gast ver achter terwijl de gastheer wegrijdt, dan wordt hij naast de gastheer gezet en stapt hij zelf in met E; vroeger zat hij na een paar seconden vanzelf in het voertuig.
- **Samen spelen: een gast ziet echte voertuigen (auto, bakkie, politie, bus, vrachtwagen, fiets, scooter en motor) in plaats van blokken (playtest 22-10; nog niet in beeld bekeken, boten, helikopters en treinen blijven blokken):** de gast bouwt het echte model van de soort met dezelfde bouwer als de host, met een vaste variatie in model en kleur per voertuig; lukt dat niet, dan valt hij terug op het blok.
- **Machinist: de weg naar een treinrit is uitgelegd en de kaping is vergeven (#424; door een bot gespeeld, niet door een mens):** bij een stilstaande trein zegt de aanwijzing nu "Daarna G: de dienst rijden", de melding na het instappen zegt "Druk G: dan rijd je de dienst en is het geregeld", en de station-icoontjes op de kaart noemen de machinist-dienst. G in een gekaapte trein haalt de twee sterren van de kaping weg ("Je staat als machinist genoteerd"): eerder bleef de politie je tijdens de dienst opjagen, waardoor het voor niemand een dienst leek. Stap je aan het eind van de lijn aan de verkeerde kant in, dan staat er "Einde van de lijn: stap aan de andere kant van de trein in" in plaats van "Geen halte meer vooruit".
- **Gebieden op de kaart zijn per zoomniveau duidelijk (#423; in Electron door Claude in beeld bekeken, niet door een mens):** de kaartlaag Veroverd toont per zoom één laag: ver uit de gemeenten (met de provinciegrens erom), daarna de woonplaatsen, dan de wijken en helemaal dichtbij de buurten, telkens met de grens van de laag erboven dikker. Onveroverd, bezig en veroverd zijn ook zonder kleur te zien: een stippellijn zonder vulling, een doorgetrokken lijn met vulling van oker naar groen en "6 van 80 · 8%", en vulling en lijn in de kleur van de vlag met een vlag en "veroverd". De grenslijnen hebben een donkere onderlijn voor contrast en worden dikker naarmate je inzoomt; namen met voortgang worden op belang gezet (veroverd, bezig, dan onveroverd) en vallen weg als ze een ander label raken. Linksonder staat een legenda met de laag die je ziet en de drie toestanden. De minikaart toont dezelfde grenzen en toestanden zonder labels. Test: `gebieden_kaart_test.mjs`.
- **Geen boete bij een arrestatie in een geleende missie-auto (#306):** word je gepakt in de auto die een missie je leende (bijvoorbeeld de wagen met de pinautomaat in Even pinnen), dan kost dat geen boete meer; de missie begint gewoon opnieuw. In je eigen auto, de Escapade of te voet blijft de boete. Niet in beeld gespeeld; alleen de rekenregel is getest.
- **Je kunt het Forum in lopen (gemeld door een playtester; gemeten in Node met `forum_ingang_test`, nog niet in beeld bekeken):** de twee straatdeuren van het Forum lagen maar 10 cm over de foyer en de expo heen, waardoor je 0,4 m voor het einde van de deur werd vastgehouden en er een onzichtbare muur stond. Een doorgang tussen twee overlappende kamers is nu altijd begaanbaar, hoe dun de overlap ook is.
- **Samen spelen: een gast die midden in een spel aansluit bij een gastheer in de wachtkamer wacht ook in de wachtkamer (#388):** kwam je via het pauzemenu in plaats van via het hoofdmenu, dan liep je al rond terwijl het spel van de ander nog stilstond, en begon het openingsfilmpje pas na het spelen. Nu opent de wachtkamer ook bij jou, en sluit hij samen met die van de gastheer zodra die Spel starten kiest; daarna volgt meteen het filmpje.
- **Samen spelen: de lobby zegt eerlijk welk personage je speelt (#388):** de eerste gast speelt altijd Tessa, omdat zij bij het verhaal hoort; een gekozen figuur krijg je alleen als je als derde of later meedoet. Het scherm Aansluiten zegt dat nu vooraf, en na het verbinden staat er wie jij speelt, met de reden als je een andere figuur koos (of als die al bezet was).
- **De Oosterpoort heeft ramen aan de lange straatgevel (#421; in Electron door Claude in beeld bekeken, niet door een mens):** een groot gebouw had een vast budget van 420 ramen en de eerste muren van de omtrek namen dat op, zodat de lange muur langs de Trompsingel kaal bleef. Het budget groeit nu mee met de gevel (tot 1300 ramen) en lange gevels van grote publieksgebouwen krijgen bredere en hogere ramen.
- **De grote grijze zuil midden in de Folkingestraat is weg (#419; in Electron door Claude in beeld bekeken, niet door een mens):** het waren twee gedenktekens uit de kaartdata (puntjes zonder hoogte) die als monument van vijf meter op een plein van acht meter werden getekend. Een gedenkteken zonder hoogte, een plaquette of een struikelsteen is nu een laag steentje.
- **Prinsentuin en Martinikerkhof: geen heggen en bomen meer over de weg (#324; in Electron met de echte tegels door Claude in beeld bekeken, niet door een mens):** de stad had van deze twee parken naast de echte tegels nog een tweede, losse parkkit uit het landschap (een rechthoek met heggen, zandpad, vijvertje en willekeurige dennen, op de plaats van het park maar niet op zijn vorm). Die rechthoek liep over de Turfsingel, voetpaden en klinkers en zette dennen midden op de rijbaan en een heg dwars over het pad. Binnen de stad wordt dat kit niet meer getekend; het park komt uit de tegels.
- **Politie: een achtervolging komt niet meer uit het niets (#391):** een getuige van een autodiefstal waarschuwt je nu eerst met een korte regel ("Een getuige belt de politie"), zodat je nog weg kunt komen. De ster komt alleen als je dan nog in die auto zit: je krijgt geen achtervolging meer om een auto die je al hebt verlaten. En de kaart noemt de reden: de getuige zag je een auto stelen, of de bestuurder meldde de gestolen auto. Niet in beeld bekeken.
- **Een auto die bij je missie hoort is nooit autodiefstal:** instappen in de auto die een missie of bijbaan je geeft of aanwijst gaf soms toch een getuige, ster of achtervolging. Is er geen vlag meer op zo'n voertuig (bijvoorbeeld een auto die niet kon verschijnen en een andere die er staat), dan telt een voertuig bij de missiemarker tijdens een actieve missie ook niet als gestolen, zolang er geen voorbijganger in zat. Een auto met een bestuurder erin blijft een carjack. Geen wijziging in boetes of sterren.

### Intern
- **Delfzijl heeft wel winkelgevels en winkelborden, alleen niet rond de plaatsknoop (#422; in Node op de echte tegels gemeten, niet in beeld bekeken):** de winkels van Delfzijl staan in `shopplaces.json` (35 winkels met een verzonnen naam) en 103 panden krijgen een winkelgevel, net als in Appingedam, Winschoten en Zoutkamp; de winkelstraat ligt alleen 840 m oostelijk van de plaatsknoop van de index (binnen 300 m daarvan geen enkele gevel, binnen 700 m zes). Er is dus niets stuk in de bouw; de beeldscene `delfzijl` en het nieuwe `scripts/shopfront_audit.mjs` meten nu rond het midden van de winkels.

## [0.41.1] - 2026-10-23

### Nieuw
- **Pauzemenu: alle spel-acties staan onder Spel, Instellingen is alleen voor het systeem (#416; in Electron op 1280x720 door Claude in beeld bekeken, niet door een mens):** Spel opslaan, Opgeslagen spellen, Doorgaan, Naar het hoofdmenu, Afsluiten en Opnieuw beginnen (met de vraag Laatste spel laden, Nieuw spel of Annuleren) stonden links in de rail; ze staan nu in het nieuwe eerste tabblad **Opslaan & stoppen** van Spel, in drie groepen (Opslaan en laden, Stoppen, Opnieuw beginnen). Missie stoppen staat er ook, als verwijzing naar Overzicht, waar de vraag bij staat. Spelen, Camera & richten en Hints & uitleg blijven de tabbladen met de spelopties, en Instellingen houdt beeld, geluid, muis & controller, interface en toegankelijkheid. In het hoofdmenu voor de start is het tabblad Opslaan & stoppen er niet. De knoppen hebben dezelfde namen en acties als voorheen en de opslagsleutels veranderen niet, dus een bestaand spel of instellingenbestand blijft zoals het was. Toetsenbord en controller werken met pijltjes en Q en E voor de tabbladen, met dezelfde menugeluiden.

## [0.41.0] - 2026-10-23

### Opgelost
- **Het poortje van Portal Groningen bij de H.N. Werkmanbrug is begaanbaar (#420; gemeten in Node met `passage_thin_test` en `passage_open_audit`, nog niet in beeld bekeken):** het poortje is een gebouwtje van 4 bij 1 m met een voetpad erdoor dat OSM als doorgang markeert, maar het spel hield een voetpad dat een metertje in een gevel steekt voor een stoep in de muur, dus je kon er niet doorheen. Een door OSM gemapte doorgang telt nu altijd als doorgang, ook door een dunne gevel (zeven gemapte doorgangen in de stad gingen open, de andere korte poortjes ook).
- **Geen willekeurige rijen zwarte palen meer langs de straat (#419; niet in beeld bekeken):** in de Folkingestraat stonden rijen van vier tot negen palen voor de winkelruiten; die kwamen uit een toevalsregel voor straatspullen en bestaan nergens. De palen aan de mond van een voetgangersstraat en de gemapte palen blijven.

### Nieuw
- **Hengelen overal in de provincie, met een visboek en een eigen vak in de loopbaan (#412; in Electron met de echte toetsen gespeeld door Claude, niet door een mens, en op een oudere wereldbouw):** aan elk water waar je aan de kant staat (binnen drie meter) of waar je met een boot stilligt, verschijnt het prompt **I Hengelen**; vrij hengelen werkt zoals de steiger in Meerstad (Spatie uitgooien, bij Beet weer Spatie), maar zonder klok. Elk water heeft zijn eigen vis: stadsgracht, plas, meer, kanaal, rivier, sloot en Waddenzee met Dollard hebben samen 29 echte Nederlandse soorten (blankvoorn, baars, snoek, zeelt, snoekbaars, paling, bot, schol, zeebaars, houting, meerval en meer), van gewoon tot legendarisch; paling, snoekbaars en meerval bijten 's nachts en in de schemer beter, regen helpt de brasem en de zeeforel. Alles wat je vangt komt in het nieuwe **Visboek** in het pauzemenu (per water en voor alle vis, met de zwaarste vangst, de zeldzaamheid en een aanwijzing waar en wanneer een ontbrekende soort bijt). Het geld van de visboer groeit met het aantal soorten en wateren dat je kent (hooguit +80%) en loopt via het nieuwe vak **Hengelen** in de loopbaan, met titels van Dobbertjeskijker tot Visbaas van het Noorden en de loonfactor van je niveau. Veertien nieuwe prestaties: tien, twintig en alle soorten, vijf en vijftien wateren, honderd vissen, per watertype alle soorten en de meerval. Het boek is van jou en zit in je eigen opslag (ook bij samen spelen: een gast hengelt niet zelf en krijgt er niets van mee). De wedstrijd van negentig seconden aan het meer in Meerstad blijft zoals hij was; de vis die je daar vangt komt ook in je visboek, en je rondes tellen mee voor je loopbaan. Nog niet gezien: de plekherkenning op de Waddenzee en in de Ommelanden in beeld, en 's nachts of in de regen.
- **Fietsers met een Bluetooth-speakertje (#401; in de audiograaf gemeten met de nieuwe `bikespeaker_check`, nog niet door een mens gehoord):** af en toe heeft een fietser in het verkeer een speakertje bij zich met een nummer uit de G-Music-bibliotheek (het radionummer van dat moment slaat hij over). Je hoort het aankomen; als hij voorbijrijdt zakt de toonhoogte (Dopplereffect, zo'n anderhalve tot twee halve tonen) en wordt het zachter. Hooguit twee tegelijk, alleen binnen ongeveer 55 m van jou, door de muziekbus: het volume schaalt mee met het muziekvolume en het is stil in menu's, filmpjes en met de muziek uit.

## [0.40.0] - 2026-10-23

### Opgelost (samen spelen, regressie op 2, 4, 8 en 16 spelers; door bots en tests op één computer, niet door mensen gespeeld)
- **Samen spelen: "Missie stoppen" zegt "voor iedereen" in plaats van "voor jullie allebei" (#390):** de melding klopte alleen bij twee spelers; met meer spelers las iedereen "allebei".

### Nieuw (niet door een mens in beeld bekeken; in Electron door Claude gespeeld en bekeken)
- **Reclames op de radio (#409):** G-Music heeft er nu af en toe een reclameblok tussen de nummers, met 20 korte, satirische reclames voor verzonnen bedrijven: een energielabelbedrijf dat u belt, uw buren belt en u nog een keer belt, de Kroketkoning, een makelaar met gezellige kleine kamers, het golfcentrum De Pendule, de bietenbond, een fietsverzekering die in de volgende eeuw uitkeert, een reclametaxi en nog meer. Een blok opent met een korte jingle, toont de reclame als ondertitel onderin beeld (grootte, donker vlak en contrast volgen de ondertiteltoegankelijkheid) met een zacht gemurmel als stationsstem, en sluit met een jingle. Er zijn geen nieuwe opnames en geen nieuwe muziekbestanden: de jingle komt uit de synthesizer. Een blok komt niet vaker dan eens per acht minuten spelen en niet vaker dan na twee praatpauzes, nooit bij Nachtstreek, en niet tijdens een missie, een gesprek of een belletje; geen reclame herhaalt zich binnen tien blokken. Als het blok er nog niet mag, klinkt de oude opgenomen reclame. Test: `radioads_test.mjs`; spelcontrole: 
ode scripts/qa/tester_bugs.mjs --check=radioads`.
### Nieuw
- **Zeilwedstrijd op de Hoornse Plas (#399, deel 2; gemeten op de tegels, in Electron door Claude bekeken, niet door een mens):** naast de regatta van de stad een lange baan op het open water van het Hoornsemeer (117 ha, 260 m open water rondom het midden, geen gebouw erop of eraan): vijf tonnen op een vijfhoek van 130 m straal, twee ronden (1,5 km, 2,5 keer zo lang als de regatta in de stad), vier tegenstanders. Zelfde regels en dezelfde minigame-flow als de regatta (E in een zeilboot binnen 330 m van het midden, tijdbord, medailles op de richttijd, Backspace stopt), met een eigen record en een eerlijke beloning naar de lengte: brons €35, zilver €60, goud €100 plus loopbaanpunten (de stad: 15, 25 en 40). Staat ook als plek op de kaart. De windpijl op de minikaart is deel 1 (andere branch). Tests: `regattaplas_test`, `regattaplas_wereld_test`.
- **Scheepswerf De Kielhaal bij Zoutkamp: drie keer deze zomer wordt een zeeschip te water gelaten (#398; in Electron op de echte tegels door Claude in beeld bekeken, niet door een mens; er is nog geen eigen geluid voor de sirene en de plons):** op 23 augustus, 6 en 20 september om 15:00 uur, met een evenement van 14:00 tot 16:30 (kaartmarker, aankondiging binnen 650 m, afgesloten weg, een menigte en hekken achter de golf). Het schip ligt klaar op de helling, glijdt op zijn zij naar de kade, tipt over de rand en slaat in de basin; de golf spoelt over de kade en duwt wie daar staat landinwaarts (de speler te voet of in een voertuig, auto's en voetgangers): nooit het water in, nooit door een gebouw, zonder schade. Boten in de basin varen vooraf weg. Daarna is het een echt schip (MS Wadmeeuw) dat over het vaarnet naar de Waddenzee vaart. De plek is gekozen op de tegels: een rechte oever aan 75 m diep water, vrij land achter de kade, route naar zee (`werf_wereld_test`).
- **Zeeschepen op de Waddenzee (#398):** vrachtschip, containerschip, tanker en sleper in verschillende kleuren en vijf lengtes, als laag-poly modellen (`zeeschip3d.js`, één samengevoegde geometrie per uitvoering, onder de 3.000 driehoeken); hooguit drie tegelijk op de zee rond de speler, klasse 4 van het vaarnet, met de voorrang van de grote schepen. Tests: `werf_test`, `werflive_test`, `zeeschepen_test`.
### Verbeterd (opstarten; gemeten in Electron)
- **Het opstarten blokkeert niet meer 15 tot 22 s op één frame (#247; gemeten in Electron op een volle machine, niet door een mens bekeken):** de shaders van de wereld werden bij het eerste beeld een voor een gelinkt en elke tekenopdracht wachtte erop (18 van de 44 s van de opstart). Nu lopen alle links tegelijk en komt wat nog niet klaar is er na een paar seconden bij. In vier afwisselende koude starts: langste frame 4,4 tot 6,6 s in plaats van 14 tot 22 s, de wegen van de wereld-worker 5 tot 7 s in plaats van 14 tot 23 s na het titelscherm.

### Nieuw
- **Vrijgezellenfeestjes (#403; in Electron door Claude in beeld bekeken, niet door een mens gespeeld):** vooral op vrijdag- en zaterdagavond (en een beetje donderdagavond, zondagmiddag) loopt in het centrum en de studentenwijken soms een vrolijk groepje door de stad: een bruid in wit met een sluiertje en drie of vier gasten die allemaal in hetzelfde thema verkleed zijn (hawaï met bloemenkransen en zonnebrillen, konijnenoren of tutu's met een kroontje). Ze lopen waggelend en wat trager, juichen om de zoveel seconden met de armen omhoog (de hele groep na elkaar) en praten vriendelijk onder elkaar ("Nog één keer vrij!", "Op de aanstaande bruid!"). Maximaal één groepje tegelijk, op een drukke avond twee. Ze lopen als gewone voetgangers en blijven bij elkaar.

### Nieuw
- **De reclametaxi (#404; in Electron door Claude bekeken en een bot-/pure test, niet door een mens gehoord of gezien):** af en toe (de eerste na een à twee minuten, daarna elke twee tot vijf minuten) rijdt een van de gewone taxi's rond als **Taxi Rinkelbel** (verzonnen naam, nepnummer 050-555 01 23): een dakbord met een lopende tekstband, een eigen goedkoop chiptune-deuntje (een lus van vier maten uit vierkante golven, op de plek van de taxi, zachter met afstand en met Doppler terwijl hij langsrijdt) en een megafoon die in een tekstballon reclame omroept ("Goedkoop! Snel! Schoon! Bijna altijd!"), met een kraakje en een regel in de geluidsondertitels. Hooguit één tegelijk; hij stopt als de taxi te ver weg is, gekaapt of gesloopt wordt. Geen opname, geen stem en geen overgenomen tekst: alles is voor dit spel geschreven.
- **Lijnbus: de dienst overnemen, ook van een gekaapte bus (#396; door een bot gespeeld en in Electron door Claude in beeld bekeken, niet door een mens):** rij je een lijnbus, dan staat onder het kaartje "volgende halte" nu ook **G Dienst overnemen**. G start de bijbaan Streekbus op de lijn, de richting en de eerstvolgende halte van die bus: de rit loopt meteen, reizigers die al aan boord zitten blijven zitten en tellen niet voor het loon, en de klok gaat mee met het stuk dat de bus al gereden heeft. Wie de bus kaapte en daarna G drukt, krijgt geen aangifte van de bestuurder meer: je rijdt als buschauffeur. Zonder G rij je gewoon rond. Op een controller is er nog geen knop voor.
- **Krantenwijk: kranten en folders bezorgen door te mikken (#405; in Electron door een scriptcheck gespeeld en door Claude in beeld bekeken, niet door een mens):** een nieuw bijbaantje bij Drukkerij De Natte Inkt aan de Folkingestraat. Je krijgt een stapel kranten en folders voor een wijk van Grunn (de plaats volgt de buurten van de kaart), op de fiets of lopend. Druk E om de krant naar de dichtstbijzijnde brievenbus te gooien: dichtbij en langzaam is raak, in volle vaart over de stoep wordt het de deurmat of de border. Raak betaalt het meest, de mat de helft, een misser niets, en wie alles in de brievenbus krijgt, krijgt fooi. In sommige wijken lezen ze niks: dan staat bij een vijver of gracht een papiercontainer en mag je de hele stapel daar in gooien. Je wordt toch betaald, met een grapje van de opdrachtgever, maar minder dan netjes bezorgen; de stapel gaat in de container en niet in het water. Het werkt als de andere bijbaantjes (niveaus, reeks, prestatie "Elke bus raak") en telt voor het vak Bezorgen van de loopbaan. Kranten, folders en bedrijven zijn verzonnen. Getest: `krantenrules_test` (de worp, het loon, de route, een gesimuleerde bot die rondes fietst: netjes bezorgen betaalt meer dan de luie weg) en `feature_smoke --only=krantenwijk` (start, wijk, elke brievenbus met E, de container). Nog niet gedaan: de baan is niet door een mens gespeeld, het fietsen langs de route is niet getest (alleen de worpen vanaf stilstand), en er is geen stem opgenomen (alleen tekst).

### Opgelost (samen spelen, playtest 22-10 met meerdere mensen, #388; getest met bots en één Electron-gast tegen een gescripte gastheer, niet door mensen gespeeld)
- **Samen spelen: de camera van een gast draait weer met de muis:** een gast draait de wereld niet zelf, en daarmee ook niet het stukje dat de camerahoek bijhoudt; de camera stond dus vast. Nu draait hij mee, ook ingezoomd (langzamer).
- **Samen spelen: niemand deelt nog een camera:** de camera keek vanuit het midden tussen twee spelers en stond daardoor verder weg en scheef. Elke speler heeft een eigen camera.
- **Samen spelen: Tessa kan verder dan 38 m van wie het spel opende:** een onzichtbare lijn hield haar vast, zodat je na een doel op de kaart of het paarse lijntje alleen nog terug kon lopen. Nu waarschuwt het spel op 80 m ("Blijf bij de groep") en zet het je op 110 m bij de groep, of laat je meerijden als het voertuig wegrijdt; bij een sprong (teleport, snelreizen) ga je meteen mee.
- **Samen spelen: de pauze van wie het spel opende bevriest de gast niet meer:** de gast blijft lopen in het pauzemenu, de kaart of een winkel van de ander; alleen het wachtscherm bij een weggevallen speler pauzeert iedereen.
- **Samen spelen: Tessa gaat niet meer vanzelf mee als de ander instapt:** ze leest "Tammo zit in een voertuig. Druk bij het voertuig op E om mee te rijden" en stapt zelf in. E bij een geparkeerd voertuig zegt nu waarom het niet kan. Een gast kan op de kaart geen ritje of teleport meer doen (dat verplaatste alleen zijn eigen figuur).
### Opgelost
- **Kerken zonder kerkvorm: een hoge doos met een doostoren is nu een echte kerk (#406; in Electron door Claude in beeld bekeken, niet door een mens):** kerken die in de kaartdata alleen als gewoon gebouw met een naam staan ("Kerk van Eenum", "Liudgerkerk", "Gereformeerde Kerk Stedum", "Het Kerkje" en vijf andere: negen kerken en kapellen in totaal) werden een kale doos van 10 tot 21 m hoog met woonhuisramen. Ze krijgen nu een kerkkit op hun eigen contour: schip met zadeldak, toren met spits of zadel, spitse of ronde ramen, de hoogte van de data; een kapel of kerkje een kapel. Een kerk die de kit uit het kerkenbestand al tekent, blijft aan die kit. Drie tegelgebouwen van het type kerk of kapel met een andere contour dan de kit ernaast (drie in de hele provincie) en de stadskerken met een eigen model blijven zoals ze waren. `scripts/world/kerk_audit.mjs` telt de kerken zonder kit; `scripts/kerknaam_test.mjs` controleert 103 namen en de kit.
- **De ambulance ziet er Nederlands uit (#407; in een testscène met de echte code bekeken, niet in het echte spel en niet door een mens):** geel met een witte hoge dakkap, een band van rode en witte blokken langs de zijkant (twee rijen op de laadruimte, één op de portieren, boven de wielkasten in plaats van erover), een lichtbalk op het cabinedak, blauwe flitsers in de grille en op de achterdeuren, rode en witte blokken over de achterdeuren en het opschrift AMBULANCE: in spiegelschrift voorop, langs beide zijkanten en achterop, met 112 op de achterdeur. Geen regionamen of logo's; het bestaande bestelbusmodel is hergebruikt.
- **Roeien: het ritme loont en de boot vaart echt (#28, #348; in Electron gemeten en bekeken):** de roeiboot volgde de snelheid van je ritme niet en stond na een tik op W zo goed als stil (0,5 m/s bij een top van 2,5). Hij trekt nu naar die snelheid: in een goed ritme van ongeveer een tik per seconde vaar je binnen vijf slagen 2,5 m/s. Op de toets hameren gaf zelfs een hogere topsnelheid dan het ritme; een te snelle tik geeft nu geen kracht en laat de riemen haperen. De zeilen van de bots in de zeilregatta zijn helderder rood in plaats van bijna zwart.
- **Zeilregatta: elke jachthaven heeft weer een baan (#384, #197; gemeten op de tegels met de waterregel van het spel, niet in Electron of in beeld bekeken):** na de gebouwcontrole van #362 vond de regatta bij geen enkele van de 8 jachthavens een baan, omdat de ronde baan van vier tonnen een open water van 80 m nodig heeft en de havens vooral smal water hebben. `kiesBaan` zoekt nu op een raster van 10 m tot 400 m van de haven (kleinste straal 30 m), en valt dan terug op een heen-en-weer-baan van vier tonnen op 55 m langs een gracht of vaart met minstens 12, 9 of 6 m water rondom. Vijf havens krijgen een ronde baan, drie (Noorderhoek, Het Hoofd, De Brede Vaart) een lijnbaan, geen enkele op een gebouw. Ligt de baan een eind van de haven (De Brede Vaart 391 m), dan telt de aanloop mee in de richttijd en wachten de bots even. Nieuwe test: \`regattabaan_haven_test.mjs\`.
- **Stuntavond (#392; in Electron door Claude in beeld bekeken, niet door een mens):** de uitleg is nu één korte kaart van zes seconden (het doel in één zin en één regel over wat telt) in plaats van een lange lijst; mensen raken kost geen punten meer (ze worden nog steeds omver gestoten zonder letsel, met sterretjes); alles wat je op het plein omver rijdt telt: bankjes, fietsen, bakken, tafels, stoelen, parasols, kramen, hekjes, lantaarns en stoplichten, ook wat er al stond. De spullen die de avond zelf neerzet (parasols, kliko's, borden) kwamen op de Grote Markt nooit te staan door een verkeerde plaatsingscontrole; ze staan er nu wel.
### Opgelost
- **De politie zegt waarom ze komt (#391; door een bot gespeeld, niet door een mens):** elke weg naar een ster zonder eigen kaart noemt nu zijn oorzaak op de berichtenkaart ("Een voetganger geraakt: de politie zag het", "Politiewagen geraakt", "Een agent geraakt", "Te veel overlast", "Dronken achter het stuur", "Auto op het fietspad", "Op de snelweg"). In een botronde van 25 minuten stonden aanrijding, politiewagen en agent als reden op de kaart; de eenmalige regel van de kaart zelf is niet door een mens gezien.
- **Geen ster meer van een verkeersovertreding zonder agent (#391):** een auto op een voet- of fietspad kreeg na 12 s een ster, ook als er niemand in de buurt was, onder de kaart "Een agent heeft je gezien". De ster komt nu alleen als een agent of politiewagen binnen 80 m staat.
- **"Politiewagen geraakt" telt alleen nog bij een botsing met een politiewagen (#391):** elke knal binnen 5 m van een politiewagen (een lantaarnpaal, een muur, een geparkeerde auto) gold als aanrijding met de politie, dubbel zwaar omdat de politie het zag.
- **De schaduw van de helikopter ligt vlak en recht onder hem (#391; berekend en met een test op vijf standen gecontroleerd, niet in beeld bekeken):** de schaduw hing aan de scheefstaande heli en schoof zijdelings weg met hoogte keer de hoek (30 m hoog, 20 graden gerold: 10 m ernaast) en kantelde mee.
### Nieuw
- **Vliegschool De Windwijzer op Eelde (#397; in Electron door een script met echte toetsen gevlogen, alle dertien lessen met goud, en door Claude in beeld bekeken; niet door een mens):** naast de baan en Rotor Roelf staat een balie met een bordje en een windzak. Kies met 1 of 2 het vliegtuig (Kist Kees) of de helikopter (de Wieken Wubbo) en dan een van dertien lessen: door de ringen, landen op de markering (de baan van Eelde, het helidek), laag over het water, een slalom om en om langs echte molens, een noodlanding (de motor haperst, of rookt: het weiland met de gele rand in), door de opening tussen twee hoge gebouwen (drie keer, steeds krapper) en, voor de helikopter, twaalf seconden stil boven een cirkel. De plekken zijn op de tegels gemeten (`game/vliegplekken.json`: water bij De Tip, weilanden bij Glimmen, Peize en Neerwold, de molens De Witte Molen, De Hoop, De Helper en Helpermolen, en drie openingen van 65, 39 en 26 m tussen gebouwen van 14 m en hoger). Elke les begint met een laadscherm (het toestel start ver weg) en dan een aftelling. Per les een medaille en een beloning van 25, 40 en 60 euro voor brons, zilver en goud, alleen de eerste keer per medaille, plus punten in het vak Lucht van de Loopbaan. Een crash kost niets: het toestel is van de school. Instructeur Wolkje praat in tekst, zonder stem. Door een mens is het nog niet gevlogen, en de beelden van de openingen tussen de gebouwen heb ik maar deels gezien (een laadscherm lag eroverheen).
- **Menugeluiden: de navigatiegeluiden van het hoofdmenu in alle menu's (#413; in Electron met de geluidsgraaf gemeten, niet door een mens gehoord):** een zacht tikje bij bewegen, een bevestiging bij kiezen en een terug-geluid horen nu ook in Opgeslagen spellen, Samen spelen en de winkels en kledingkasten, naast het hoofdmenu en het pauzemenu (waar de kaart, de telefoon, loopbaan, garage en instellingen onderdeel van zijn); de keuzes in een gesprek-missie klinken als een keuze. Dezelfde geluiden, dezelfde UI-volume-bus; toetsenbord en controller geven ze op dezelfde manier. Eén handeling is één geluid: de muis erover is hooguit één tikje, Enter of A is één keuze (niet nog eens bij de klik van de knop), Escape of B geeft terug zonder tikje van het focus dat terugkomt. Een nieuw menu krijgt het vanzelf met de klasse `gm` (of als onderdeel van het pauzemenu); een menu zonder focus roept `menuSound('select')` aan. De regels staan puur in `sfx/menunav.js` (`scripts/menugeluid_test.mjs`, 83 checks, ook 20000 willekeurige handelingen zonder dubbel geluid).
- **Pauzemenu: een eigen Spel-menu naast Instellingen (#416; in Electron op 1280x720 door Claude in beeld bekeken, niet door een mens):** in de rail staat Spel nu vóór Instellingen (ook in het hoofdmenu, bij Instellingen) met drie tabbladen: **Spelen** (verkeersruzie, dronken effecten, bloed en ledematen, schakelen, snelheidsgevoel, driften en motor met hulp, Shift+klik op de kaart, en een verwijzing naar Missie stoppen bij Overzicht), **Camera & richten** (beeldhoek, camera-afstand, automatisch richten, filmische momenten, filmpje bij nieuwe wijken) en **Hints & uitleg** (toetshints, hints voor toetsen of controller, uitleg voor nieuwe spelers). Instellingen is nu voor het systeem: beeld, geluid, muis & controller (voorheen Camera & controller), interface en toegankelijkheid. Alle 52 opties staan er nog, op één plek, met dezelfde instelling en dezelfde opslagsleutel (`gde-settings`, `gde-menu-v1`): een bestaand instellingenbestand of savegame verandert niet. Toetsenbord en controller werken zoals bij de andere onderdelen (pijltjes, Q en E voor de tabbladen) in dezelfde stijl; de rail is op een laag venster iets compacter.
- **Windpijl op de minikaart tijdens het zeilen (#399):** in een zeilboot (open water en de zeilregatta) en in de Skûtsje-sprint staat linksonder op de minikaart een rondje met een pijl die wijst waarheen de wind waait, een tot drie streepjes die met de windkracht meegroeien en de snelheid in m/s eronder. De pijl draait mee met de kaart en klopt met de wind die de zeilcode gebruikt (bij het skûtsje een vaste middenkracht, want dat kent geen windsterkte). Zonder zeilen is hij weg. Als plaatje en met tests bekeken, niet in het spel zelf.
- **Gebieden veroveren: de hele provincie, van buurt tot gemeente (#414; in Electron door Claude in beeld bekeken, niet door een mens):** de gebieden volgen de echte grenzen: de provincie Groningen, haar 10 gemeenten, 202 woonplaatsen, 123 wijken en 644 buurten (Kadaster en CBS, via PDOK; de grenzen zijn vereenvoudigd en staan in `game/grenzen.json`, het spel gebruikt geen netwerk). Elk gebied "doe je" door alles te doen wat er ligt: de missies, bijbanen, minigames, vondsten en geheimen (151 dingen). Pauzemenu › Loopbaan › **Veroverd** toont per gebied een balk en wat er nog te doen is, met waar het gebied in ligt (Groningen › Centrum › Binnenstad); op de kaart toont de laag **Veroverd** de echte grenzen, kleurt elk gebied mee met je voortgang en krijgt een veroverd gebied een vlag. Helemaal gedaan geeft een titel (Buurtheld, Wijkheld, Burgemeester, Gemeentebaas van …), een grapje en geld (€80 tot €1500), eenmaal per gebied; alles in de provincie gedaan is de hele kaart veroverd: Provinciebaas van Grunn (€10000). Veroveren is satire: werk en service, geen geweld. De voortgang is van jou (`gde-gebieden-v1`, niet in een opgeslagen spel); wie al lang speelt begint niet bij nul maar krijgt zijn titels, zonder geld. Niet gedaan: eierballen, de acht geheimen van de geheimenkamer en de uitdagingen na het verhaal tellen nog niet mee, en de minimap kent de laag niet. Het fetch-script (`scripts/world/fetch_grenzen.mjs --haal-op`) en de licenties (CC BY 4.0, Public Domain) staan in `docs/GEBIEDEN.md` en `docs/LICENTIES.md`; tests: `gebieden_test.mjs` en `grenzen_test.mjs`.
- **Safehouse in elke wijk en woonplaats die je kunt veroveren (#414):** een verzonnen huisje (adres en makelaar verzonnen) dat je koopt (€1800 voor een wijk, €4200 voor een woonplaats, tot de helft goedkoper naarmate je meer in dat gebied deed) of cadeau krijgt als het gebied helemaal veroverd is. Bij de deur (E): slapen en opslaan, de kledingkast van thuis, je voertuigen voor de deur laten zetten, en onderduiken als de politie je zoekt (gezocht-niveau naar nul; hoe beter ingericht, hoe korter). Vanuit Loopbaan › Veroverd reis je met **Reis erheen** naar je eigen safehouse (met dezelfde bewakers als de kaartteleport). De inrichting groeit mee met wat je in het gebied doet, en het huisje buiten groeit mee. Per speler: in Samen spelen heeft elke speler een eigen sleutel. Een safehouse heeft geen binnenkant en medespelers kunnen er niet binnen kijken (nog niet gedaan).
- **Studentenfietsen: niet elke fiets is nieuw (#402; in Electron door Claude in beeld bekeken, niet door een mens):** de oude fietsen in het verkeer (de "Studentenbarrel", vooral in studentenwijken en het centrum) hebben nu kleine afwijkingen: een scheef voorspatbord, geen voorlicht (dan zijn ze 's nachts ook onverlicht), blauwe banden (de goedkope blauwbandige leenfiets, zonder merknaam) en een rammelend geluid dat je alleen vlakbij hoort. Per fiets zijn het er één of meer; hoe vaak een fiets oud is volgt de wijk (65% in een studentenwijk, 50% in het centrum, 20% gewoon, 5% chic). Het zit in het schademodel: een klap voorop maakt het voorspatbord scheef en breekt bij een harde klap het voorlicht af, en het garagemenu noemt de staat ("Fiets: scheef voorspatbord en rammelt"). Alleen uiterlijk en geluid, het rijden verandert niet. Niet gedaan: de geparkeerde fietsen in de rekken en tegen de muur (de vaste rekwisieten) hebben de staat nog niet; een fiets die je daar pakt is dus een gewone.
- **Zijmissie "Aan de deur: het label" (#408; door een script in Electron gespeeld, niet door een mens):** een verzonnen labelverkoper, Meneer Wattje van Wattje & Zoon Labelwerk, belt aan bij de Archipelflat met een praatje dat officieel klinkt ("gratis, alleen het formulier kost €149", "uw tent wordt A++++", "noem even uw rekeningnummer"). Je beantwoordt drie van acht praatjes met 1, 2 of 3 en kiest het antwoord dat de truc ontmaskert: een legitimatie vragen, geen haast, niets tekenen, niets noemen. Een fout antwoord kost alleen een handtekening en betaalt iets minder; de verkoper vertrekt ongedeerd met zijn map. Alles is verzonnen: geen echt bedrijf, geen echte persoon.
- **Een lopende missie stoppen uit het pauzemenu (#390, playtest 22-10; in Electron door een scriptcheck en de spelbot gespeeld en op beeld vastgelegd, niet door een mens bekeken):** Esc › Overzicht toont tijdens een missie bovenaan "Missie bezig" met de knop **Missie stoppen**. Eerst komt de vraag "Missie stoppen?" (Ja, stoppen / Nee, doorgaan; Esc doet hetzelfde als Nee). Stoppen is geen mislukking: geen Sikkom-scherm, geen telling als gefaald in het verhaal en dus geen hulpaanbod, geen beloning en geen verlies, en de missie telt niet als gehaald. Alles wat de missie neerzette wordt opgeruimd (scène, voertuig, duif, helikopterrit) en de opslag blijft zoals hij was. Je kunt de missie opnieuw starten bij zijn start of met Enter, en begint dan bij de eerste stap. In Samen spelen stopt wie het spel opende voor iedereen en krijgen de gasten de melding "{naam} heeft {missie} gestopt, voor jullie allebei". De oude knop "Missie afbreken" (zonder vraag en als mislukking geteld) in "Vastgelopen?" is vervangen. Getest: `coopgaten_test` (gasten met 3, 7 en 15 en de bron), `feature_smoke --only=missiestop` en de spelbot met `--annuleer=<s>`.
- **Losse dingen omver rijden in de stad geeft een paar euro (#392):** een bak, stoel, bord, fiets, tafeltje, parasol of bankje dat je buiten een missie met een voertuig omver rijdt levert €1 tot €3 op (een klein chipje in beeld), met een bovengrens van €25 per tien minuten; tijdens een missie, bijbaan of de stuntavond doet het niets, en mensen tellen nooit mee.
- **Bietenoogst (#393): een nieuwe bijbaan in Hoogkerk, en de vakken Landbouw en Vrachtwagen in de loopbaan (in Electron door een scriptbot gespeeld en door Claude in beeld bekeken, niet door een mens):** Akkerbouw Zonnehoek heeft op een akker bij Suikerhal Hoogkerk vier rijen bieten staan. Rooi ze met de trekker, recht door de rij en niet te hard of te langzaam (de bieten verdwijnen terwijl je rooit), en breng de oogst daarna rustig naar de bietenhoop: hard remmen of scherp sturen strooit de kar leeg. Een zonnige oogstdag, geen modder. De bijbaan telt mee in het nieuwe loopbaanvak Landbouw (met de balenrit); de vracht-bijbaan, de melkrit en Suikerbieten staan in het nieuwe vak Vrachtwagen. Ploegen en zaaien zijn er niet: dat past niet bij altijd zomer.
- **Een eigen boerderij (#415; in Electron door een scriptbot gespeeld en door Claude in beeld bekeken, niet door een mens):** Boerderij De Zonnehoek heeft één akker bij Hoogkerk. Het werk gaat in vaste stappen: ploegen, zaaien (je kiest aardappelen of suikerbieten en betaalt het zaaigoed), eventueel bemesten, het gewas laten groeien in speltijd, oogsten en afleveren bij Coöperatie Noorderveld of Suikerhal Hoogkerk. Je huurt de machines per klus (ploeg, zaai- en strooimachine, rooier) of koopt ze: dan geen huur en een ruimere rij. De bijbaan Eigen boerderij doet zelf de volgende taak en laat de machine achter de trekker zien; Pauzemenu › Boerderij toont het perceel, het gewas, de machines en het kasboek. Een volle ronde levert ongeveer net zoveel op als een bijbaan, met de loonfactor van Landbouw. De boerderij is van jou en staat in je eigen opslag, niet in een opgeslagen spel: ook in Samen spelen heeft ieder een eigen boerderij. Altijd zomer. Graan, uien, koolzaad, gras, eggen, meer percelen en vee zijn er nog niet.
- **Pitch & putt: Wolfie en Sir Cedric, twee eigenzinnige figuren met golfetiquette als grapje (#394; in Electron door Claude in beeld bekeken (Wolfie bij het hutje alleen via de spelstand), niet door een mens gespeeld):** bij het hutje bij de eerste tee zegt Wolfie, de baanmedewerker met zijn eigen manier van praten ("ja-nee", "net nou"), nu en dan een woord, en na een misser "laat de pendule maar doen". Sir Cedric, de hoogdravende golfer, vraagt of je nog moet huren en doet nederig over beginners zonder eigen kluppen. Twee spelregels als grapje: de speelvolgorde (wie de laagste score had op de vorige baan heeft de eer; Sir Cedric houdt zijn eigen score bij) en stil staan bij een slag. Draai je de volgorde om of beweeg je tijdens zijn slag, dan komt er een kleine reactie van beiden en verder niets: geen strafslag. Alleen tekstballonnen, geen nieuwe stem. Beide figuren zijn verzonnen karikaturen, niet herleidbaar tot een echt persoon of beroep.
### Opgelost
- **Bijbaan Streekbus: het kaartje "volgende halte" en het bord op de bus volgen de rit (#386; in Electron door Claude in beeld bekeken, niet door een mens):** het kaartje onderin nam de dichtstbijzijnde lijn, en op de A28 lopen er meerdere over dezelfde weg: het kaartje noemde "lijn 312 naar Groningen" terwijl de rit "Lijn 027" was. De bijbaanbus onthoudt nu zijn lijn en richting, en krijgt zelf ook een bord.

## [0.39.0] - 2026-10-22

### Opgelost
- **Auto's hebben een cabine en een echte opening bij een open portier, en de botsauto's op de kermis zijn echte autootjes (#389; in een testscène met de echte code bekeken, niet in het echte spel en niet door een mens):** bij een open portier lag er een zwart vlak op een dichte carrosserie. Nu zie je daar de cabine: vloer, wand, stoelen, dashboard en stuur, ook door de ruiten van auto's, bestelbussen, de ambulance, politie, de Ford Escort en vrachtwagens binnen 25 m (één samengevoegd model per soort, één draw call per auto). De botsauto's zijn niet langer zeven blokken maar een ovaal chassis met rubberen rand, motorkap met koplampen, stoel, stuur en paal, in zes kleuren. Voor de opening krijgt het scènedoel een stencilbuffer (zelfde geheugen als de diepte van voorheen). Nog niet gedaan: de trekker en de quad, bussen houden hun eigen stoelen.
- **Bus bij een halte: de open deuren zijn niet meer zwart en er hangt geen grijs vlak meer langs de bus (#385; in een testscène met de echte deurcode bekeken, niet in het echte spel en niet door een mens):** de open deur van een stilstaande bus keek in een zwart gat, en de twee bladen schoven buitenlangs over het wiel en bij de voordeur voorbij de neus als doorzichtig grijs vlak. De bladen verdwijnen nu achter de romp en de opening is grijsblauw, als een verlichte bus. De tram schuift zijn deuren nog buitenlangs.
- **Pauzemenu: Spel opslaan, Opgeslagen spellen, Naar het hoofdmenu en Afsluiten stonden op een scherm van 900 pixels hoog buiten beeld (in Electron op 1600x900 door Claude in beeld bekeken, niet door een mens):** sinds de rij Loopbaan erbij kwam was de linkerkolom te hoog; de onderste knoppen werden afgekapt (Afsluiten stond helemaal buiten beeld), ook voor wie met de controller speelt. De kolom krimpt nu op schermen lager dan 1000 pixels en scrolt als hij toch niet past.
- **Controllerhints hebben dezelfde witte keycap als de toetsenbordhints (in Electron met een nep-controller naast de toetsenbordhints door Claude in beeld bekeken, niet door een mens):** de knopjes voor de controller waren donkergrijs met groene tekst en vielen uit de toon naast de witte toetsen. Ze zijn nu wit met donkere tekst en een grijze rand eronder, in de HUD, bij de hints voor instappen en andere acties, in de uitleg en in de menu's; het D-pad is een wit kruis en de knopjes onderin de menu's zijn net zo groot als de toetsen. Het hoofdmenu toont onderin nu ook "kiezen" en "ok" met controllerknoppen zodra je de controller gebruikt.
- **Vracht-bijbaan: tijdens het koppelen van de oplegger kwamen de koppelmarkering en het doel niet in beeld (statische naamcontrole, niet in beeld bekeken):** de weergave van de bijbaan gebruikte een voertuig dat daar niet bestond; de fout werd stil opgevangen, dus je zag alleen een leeg bord. Een nieuwe controle (`undef_check`) zoekt voortaan elke naam die gebruikt maar nergens geïmporteerd of gedefinieerd is, zoals de oorzaak van de dode controller in 0.36 tot 0.38.1.
- **Geen meldingen meer over het Peerd van Ome Loeks** (telefoon en radionieuws); het standbeeld, zijn roepjes en het geheim op de Martinitoren blijven.
- **Kaarticonen die niemand snapte zijn leesbaar (#383):** het icoon met de bult was een symbool dat zijn gekleurde delen kwijt was. Carbid is nu een melkbus, de kartbaan een geblokte vlag, de Kroketkoning een kroon, de pannenkoek een koekenpan, hengelen een vis, klimtoren een berg, evenementen een tent, het dorpsuitje een wimpel, Jelle's uitdaging een hart en de Fjord Frituur een frietzak. De brug op de missiekaart is een brug met pijlers en het karretje van de tegenstander een kart. Politie te paard en per fiets is gewoon een schild. De vormen van medespelers (maan, hart, bliksem, druppel, blok, golf, schild, bloem) zijn echte vormen in plaats van stekelige blobs. In headless Chrome bekeken op minikaart- en grote-kaartformaat, niet in het spel zelf.
- **Borden op bussen flikkeren niet meer door elkaar (#382; gemeten met een audit en in een testscène op 5, 20 en 60 m bekeken, nog niet in het echte spel gezien):** het bord op de zijkant van de bus lag precies op het deurblad (beide 1,295 m van het midden), dus de pixels wisselden op afstand af en de deurstijlen staken door de tekst heen; het bord hangt nu 4 cm voor de romp en het voorbord 7 cm voor de romp, dus voor de ruit (het hing erachter en de ruit maakte het donker). Ook kentekens, bandstrips, lampen en daklijsten van de taxi, trekker, trekker-limo, quad, foodtruck, geldtransporter en de gewone auto's lagen op hetzelfde vlak en zitten nu 5 mm tot 1,5 cm ernaast. Audit: 211 samenvallende vlakken in alle voertuigen, nu 26 (alleen haar en kleren van fietsers en scooterrijders).
- **Platen en gevels: minder vlakken op dezelfde hoogte (#382):** twee luifels die in de kaart over elkaar liggen (stationsdaken) schuiven 1 cm op, de rand van de woonboten ligt 1,5 cm boven de plint, de plint van het Stadhuis en de lijst van het Academiegebouw vallen niet meer samen met het glas en de middenrisaliet, en de kozijnen, dorpels, deuren en daklijsten van de gebouwen, de straatnaamborden en de winkelborden kregen een kleine diepteverschuiving die met de afstand meegroeit. Audit over alle 2230 gebouwen: 730 m² samenvallend vlak naar 218 m² (de rest is vooral dubbele panden in de kaartdata), 487.000 paren naar 211.000; de camera zelf (near 0,5, 24-bit) blijft zoals ze was: far verkleinen helpt niet (de resolutie hangt van z² en near af), near verdubbelen halveert alleen de fout.
- **De politie-iconen op de kaart en de minikaart knipperen alleen nog als je gezocht wordt**; zonder sterren staan ze rustig stil.
- **Bus: het bord met lijn en bestemming zit nu op het bestemmingsvlak voorop en in het raam achter de voordeur (#160, #360; in Electron door Claude in beeld bekeken, niet door een mens):** voorop hing het bord achter het glas, naast een leeg geel vlak; op de zijkant lag het bord half achter de deur en de kozijnen, zodat er "WIN" van WINSUM stond. Nu staat "36 WINSUM" voorop leesbaar op het gele vlak en op beide zijkanten volledig in het raam.
- **Kaart: het bijschrift van een laag (bv. "Treinrit: 1,6 km richting zuidoosten · ± 1 min") ligt boven de pictogrammen op een donkere band (#180, #360; in Electron door Claude in beeld bekeken, niet door een mens):** de pictogrammen werden erboven getekend en kapten de tekst af.

### Nieuw (niet door een mens in beeld bekeken; in Electron door Claude bekeken)
- **Loopbaan (#381): per soort werk een vak met niveaus, functietitels en meer loon:** pauzemenu › Loopbaan toont zestien vakken in drie groepen: vervoer (Spoor, Bus, Taxi, Bezorging, Water, Lucht), werk (Handhaving, Kantoor, Podium, Horeca, Kermis, Klussen) en sport en spel (Padel, Golf, Racen, Buiten). Elk vak telt zijn eigen eenheid (kilometers, ritten, potjes) en heeft zes niveaus met verzonnen titels, van Perronstaander tot Spoorbaas van het Noorden en van Beginner op de baan tot Padelkoning van Grunn. Een niveau omhoog komt als kaartje; elk niveau betaalt wat meer (tot 30% op het hoogste). Een nieuwe plek of baan (een ander station, een andere padelbaan) geeft extra punten. De treinreis, de dienst als machinist, bus- en bootkilometers, alle bijbanen, padel, drift, kart, de regatta, de kermis en de uitdagingen na het verhaal tellen mee; vaste treinreizigers krijgen korting op het kaartje; kart, regatta en een paar andere vakken die niets uitbetaalden geven een kleine premie. Wie al lang speelt begint niet bij nul maar hooguit op niveau 3. Missies, winkels en vondsten blijven zoals ze waren.
- **Samen spelen: ieder heeft een eigen loopbaan (#381, #95):** de loopbaan staat per speler in de eigen opslag van dat apparaat (`gde-loopbaan-v1`), niet in een opgeslagen spel. Wie het spel opende en elke gast verdient volgens het eigen niveau: de beloning die gasten toch al krijgen draagt het vak en de helft van de punten mee, zonder nieuw bericht. Een gast neemt de loopbaan mee naar elke wereld. Getest met 4, 8 en 16 spelers met verschillende niveaus; de titel bij de naam en punten voor kilometers als passagier zijn niet gedaan.

### Verbeterd (samen spelen met vier, nalopen voor vrijdag 23-10; door bots en tests op één computer, niet door vier mensen gespeeld of in beeld bekeken)
- **Samen spelen: ook bij knock-out, arrestatie of afbreken van een opdracht lezen de anderen dat de opdracht mislukt is (#371):** tot nu toe hoorden ze dat alleen als de opdracht zelf mislukte (tijd op, doel kwijt). Nu staat er ook "mislukt: opgepakt door de politie" of "mislukt: neergeslagen".
- **Samen spelen: bij "gelukt!" staat wat jouw deel was (#371, #365):** "Het Loket gelukt! Tammo en jij hebben het samen gedaan. Jouw deel: €200."
- **Samen spelen met meer dan vier spelers: de laatste speler kon niet meer aansluiten en roepjes verdwenen (#367, #95):** met ongeveer 14 tot 16 spelers werd het welkomstbericht te groot, zodat wie het spel opende een fout kreeg; het bericht bevat nu de korte lijst. Een ping van de een duwde bij vier spelers de ping van een ander weg; er passen nu 16 roepjes tegelijk (twee per speler). De spelerslijst bij Tab past ook onder elkaar op een laag scherm. Getest tot en met 16 spelers; de 17e wordt geweigerd.
- **Samen spelen: een roepje van een ander laat een korte pling horen (#367):** het bestaande meldingsgeluid, geen nieuwe opname; wie zelf roept hoort het niet.
- **Samen spelen: de figuur van elke extra speler (plek 2 en hoger, tot 16 spelers) loopt niet meer door muren en water, op het ringdek blijft hij achter de wanden en loopt hij op de juiste hoogte (#366; gemeten met een nepkaart en in Electron met vier spelers, niet in beeld bekeken):** de figuren van plek 2 en hoger gebruiken dezelfde botsingen als Tessa (gebouwen, hekken, rekwisieten, voetgangers, water) en nu ook de wanden en hoogte van de ring. Zit zo'n figuur na een sprong van wie het spel opende in het water of in een muur, of dwaalt hij verder dan ongeveer 110 m weg, dan zet wie het spel opende hem na een paar seconden terug op de eerste droge plek naast zich, met een korte melding.
### Verbeterd
- **De stadskaart gebruikt ongeveer 30 % minder geheugen en kaartvragen zijn 30 tot 55 % sneller (#314; gemeten in Node op de wereld van 0.38.2, niet in beeld bekeken):** gebouwen, wegen, water en groen van de tegels waren door één `delete` per rij trage objecten geworden (204 naar 142 MB voor de stad, 327 naar 231 MB met de overlaytegels, per thread). Er verandert niets aan wat u ziet.
### Nieuw
- **Hoofdmenu: bij elke start een andere keuze oriëntatiepunten uit de hele provincie als achtergrond (#380; in Electron door Claude in beeld bekeken, niet door een mens):** achter Alleen spelen en Samen spelen zie je nu kerken op wierden, molens, borgen, het dorp Oudeschans en de vesting Bourtange, naast het stadsbeeld van voorheen, met een rustige cameramove (om het punt heen, inzoomend, omhoog of zijwaarts), zomerlicht dat van achter de camera komt en geen regen of nacht meer. Elke start begint met een andere plek dan de vorige, een reeks komt uit verschillende streken, en het menu onthoudt wat je zag. De wereld laadt rond de eerste plek mee tijdens het opstarten, een volgende plek wordt alvast ingeladen en de camera wisselt pas als die er is. Het menu wacht nog steeds tot de wereld getekend en rustig is.

### Verbeterd
- **Hoofdmenu: geen uitlegzinnetjes meer onder de knoppen (#380; in Electron op 1920x1080 en 1280x720 door Claude in beeld bekeken, niet door een mens):** Alleen spelen, Samen spelen en de rest tonen alleen pictogram en naam; de zinnetjes zijn uit het menu en de stijl verwijderd. De knoppen houden hun naam voor schermlezers.
- **Water van het vaarnet ligt niet meer over huizen (#362, #5; gemeten op de tegels van de wereld, niet in beeld bekeken):** de stukken water die het vaarnet toevoegt waar de kaart het water onderbreekt lagen op 416 van 1.435 plekken over minstens één gebouw (de regattabaan bij Zuiderstrand en Eendracht lag in een woonblok, een boot kon door een huis varen). `closeGaps` vult nu geen cel onder een gebouw meer in, een rechthoek die er toch een raakt wordt in stukken gedeeld (1.299 gaten werden 3.739 kleinere), de verbinding naar de zee loopt om een dorp heen en twee handgemaakte stukken zijn smaller (Eemskanaal 42 m, een sluisgat 11,1 m). Nu 0 van 3.970 over een gebouw (`gaten_gebouwen_audit.mjs --max=0`, `vaarnet_huizen_test`); het vaarnet is opnieuw gemaakt (ook de cellen onder een gebouw zijn er dicht) en telt 29 takken en 17 km (0,5 %) minder, alle 17 havens en zeetoegangen blijven. Bij de brug over het Reitdiep (Electraweg) loopt de route nu langs de oever in plaats van over water dat het vaarnet over huizen had verzonnen: de romp-controle met een strook van 40 m meldt daar een extra dichte plek (met 120 m strook, zoals in de testronde, 0). Bij Zuiderstrand is er geen vrije regattabaan meer (alleen nog water tussen huizen), bij Eendracht ligt de baan op open water.
### Nieuw
- **Fietser zonder handen en een echte houding bij fietstrucs (#207; in Electron door Claude in beeld bekeken, niet door een mens):** Ctrl vasthouden en snel doortrappen boven driekwart van de topsnelheid, rechtdoor: de fietser steekt beide armen de lucht in. In een bocht, bij remmen of als je Ctrl loslaat pakt hij het stuur weer; de fiets rijdt hetzelfde. Bij een wheelie zit de fietser nu achterover met gestrekte armen aan het stuur, bij een stoppie voorover. Het staat in de pauzepagina.

### Verbeterd
- **Uit het water klimmen gebruikt de klimstand (#207; niet in beeld bekeken, de camera in de gracht werkte niet):** tot nu toe bleef de speler tijdens de klim de zwemstand houden; nu gaan de armen hand over hand omhoog.
- **Zwemmen, klimmen en springen over een hek zonder nieuwe objecten per beeld (#207):** de standen worden elk beeld in dezelfde pose geschreven in plaats van in een nieuw object, zodat de speler niets extra's alloceert.
### Nieuw
- **Deel 4: Nazomer, een korte vervolgreeks na het Ontzet in Loppersum en Vesting Bourtange (#361; de Electron-verhaaltest speelt het door, 36 stappen; de spelbot speelt M27-M29 zonder cheat en had bij M30 cheats nodig (hij blijft in het dorp van Bourtange haken); niet door een mens bekeken):** na de finalekaart van akte 5 bellen Oma Trijntje en Berend nog één keer, tussen maandag 14 en zaterdag 19 september (nog zomer). Willemien, familie van Oma, moet even uit haar huis in Loppersum omdat het wordt versterkt: Inpakken (boeken, servies, een foto uit 1953, de kat in de mand), De wisselwoning (de verhuisbus rustig rijden, Rikus draait één nummer zonder praatje) en Terug (tafels op het erf, buurtfeest, "Voor de grip."). Het bedrijf heet alleen Delfstof Noord en is nergens een schurk; geen cijfers, geen tijdslimiet, geen falen. Daarna de reisstap naar Bourtange en Het proefbeleg: Berend wil één keer weten hoe winnen voelt, de vrienden van Oma (Lammert, Klaas, Roelfien, Wubbo, Tinus, Geesje, Bert) helpen met gracht, ophaalbrug en drie bolwerken, hij wint en vindt dat verkeerd. Slot: "Thuis is waar de kar staat." "Zes." "Kon minder." Alleen tekst en ondertitels, niets nieuws ingesproken; de aftiteling en de uitdagingen van Jelle blijven van akte 5. Ontwerp en keuzes: docs/verhaal/nieuw/DEEL4.md. De plaatsen komen uit het OSM-uittreksel; de regie, de camerastanden en de plaatsen zijn nog niet in beeld bekeken.

### Verbeterd (snel reizen en geheugen; gemeten in Node en Electron, niet door een mens in beeld bekeken)
- **De wegen na het opstarten zijn gemiddeld 8 s eerder klaar (#247):** de geometrie-worker laadt zijn wegenkaart al tijdens het opstarten in plaats van pas bij de eerste weg (vier afwisselende koude starts: 28,0 tegen 19,6 s na het titelscherm).
- **Lange reizen houden niet meer elke tegel vast (#379):** het geheugenbudget van de kaarttegels rekende met ruwe bytes terwijl een tegel 26 keer zo groot in het geheugen is; er werd nooit een tegel losgelaten. Een rit van 172 km (A7 en spoor, heen en terug, 33 m/s) eindigt met 255 in plaats van 499 tegels en 481 in plaats van 785 MB, zonder één te late tegel; een tegel loslaten kost 1,5 in plaats van 24 ms.

## [0.38.2] - 2026-10-22

### Opgelost
- **Kroeg 't Scheve Toorntje stond in het water (verhaaltest, "all spots reachable"; gemeten op de stadstegels, niet in beeld bekeken):** de watergaten en -koppelingen van het vaarnet komen na de start in de wereld en dekten de plek van het café (2164,6, -758,1). Na het laden van die patches stappen cafés in het water naar de dichtstbijzijnde open grond (`refitHoreca`, vaarload.js); 1 van de 470 stadscafés. `water_spots_test` controleert cafés en garages.
- **Hoofdmenu op 1280x720 en 1366x768: Afsluiten staat weer in beeld (gemeten in Electron, door Claude in beeld bekeken, niet door een mens):** het nieuwe hoofdmenu met twee grote keuzes en vier kleine liep op een laag scherm onder de rand (Afsluiten stond voor een deel buiten beeld en de regel 'Made with' lag over Over). Onder 820 px hoogte zijn de rijen kleiner en begint het menu hoger.

### Nieuw
- **Drie streken erbij: Jelle's trekker-limo, Disco-zwaailicht en Spiegelstad (#61; in Electron door Claude in beeld bekeken, niet door een mens):** de trekker-limo maakt van elke nieuwe auto in het verkeer Jelles trekker met een lange zwarte limousine erachter (het verkeer sterft er in 45 s naartoe uit, zoals bij de andere verkeerstreken); Disco-zwaailicht zet op elk voertuig een draaiend lichtje in alle kleuren met een schijfje glans; Spiegelstad spiegelt de 3D-weergave, waarbij de HUD en de menu's leesbaar blijven en de besturing blijft zoals ze was. Alle drie zijn cosmetisch en werken ook tijdens een missie. Daarmee bestaan alle negen streken die het issue noemde.
- **Fiets: het sprongetje (#207; in Electron door Claude in beeld bekeken, niet door een mens):** Ctrl vasthouden en de rem (Spatie) kort aantikken boven 2,5 m/s: beide wielen komen van de grond (bijna een halve meter, zachte landing). Lang remmen blijft een stoppie. Zwemmen, uit het water klimmen, over een hek springen, de wheelie en de stoppie bestonden al.
- **Twee nieuwe radionummers van Gemini (niet gehoord door een mens in het spel):** "Fietsend door de Ochtend" (blaaskapel, overdag) en "Zonlicht in het Noorderplantsoen" (zomerhit, overdag) draaien op G-Music. Nieuwe nummers komen op de radio eerst aan bod, zodat je de oude niet zat wordt.

### Verbeterd (samen spelen met vier, voor vrijdag 23-10; door bots en in één Electron-venster op één computer getest, niet door vier mensen gespeeld)
- **Samen spelen: het weer is voor iedereen hetzelfde (#364):** wie het spel opende meldt de weerstaat; de anderen stappen hun eigen weermachine niet meer.
- **Samen spelen: beloningen komen bij de gasten (#365, #371):** na een missie, bijbaan of prijs van wie het spel opende krijgt elke verbonden speler de helft in zijn eigen portemonnee, en leest of de opdracht gelukt of mislukt is.
- **Samen spelen: speler 3 en 4 lopen niet meer door gebouwen en water en blijven bij de groep (#366), en rijden mee in het voertuig van wie het spel opende (#372):** auto drie extra plekken, bus zes; wie meerijdt is niet meer als poppetje in het blok te zien.
- **Samen spelen: roepjes (#367):** 7 = Kom hier, 8 = Help!, 9 = Kijk daar, met een lichtzuil in jouw kleur, een punt op minimap en kaart en een regel; knoppen in het spelerslabel (nu boven de minimap, met afstand, #374).
- **Samen spelen: het doel van de opdracht staat op minimap en kaart van een gast (#368), iedereen hoort als wie het spel opende neergaat of gepakt wordt (#369), wie Tessa bestuurt leest waarom lopen even niet kan (#375) en in een menu loopt de figuur niet weg (#373).**
- **Samen spelen: de lijst met spelers staat niet meer permanent in beeld (#377; met een Electron-gast en 2 of 4 spelers op 1280x720 en 1920x1080 door Claude in beeld bekeken, niet door een mens):** houd Tab ingedrukt voor een compacte lijst met naam, kleur, vorm, wat iedereen doet, verbinding met ping en afstand; in het pauzemenu staat zolang je samen speelt het onderdeel Spelers met dezelfde gegevens, de roepknoppen en 'Ga erheen'. Op minimap en kaart staat per speler alleen een klein gekleurd punt.
- **Samen spelen: bij een gast loopt het weer en de dagstand echt mee (#378):** een gast ziet dezelfde bui, regen en tijd als wie het spel opende (de weerstaat kwam al binnen, maar werd bij een gast nooit gestapt).
- **Samen spelen: een gast ontgrendelt geen 'ontsnapt_5' door het gezochtniveau van wie het spel opende (#370).**

### Verbeterd
- **De benchmark is in Electron gemeten met echte cijfers (#159; door Claude bekeken, niet door een mens, op een computer die door meerdere sessies tegelijk werd gebruikt, dus de fps zelf zeggen niets):** vanaf het titelscherm met hetzelfde event als de knop gestart: de route van de speler draait (stad, provincie, spoor, water, drukke scène, cutscene), de resultaatkaart toont de zes categorieën, het advies en de knoppen, Escape stopt de benchmark zonder kaart en een tweede ronde ('Nog een keer') meldt "Sneller dan de vorige keer (+48% fps)". Niet getest: annuleren met een controller (B).
- **Balans en tempo van de missies zijn met de spelbot gemeten (#147; geen mens speelde):** `docs/verhaal/BALANS-TEMPO.md` zet per akte de cutscene-duur, de nominale routes, de tijdlimieten, de mislukkingen en de variatie naast elkaar. Er is geen spelgetal aangepast: de bot-gegevens bewijzen geen te hoge of te lage waarde.
- **De schaduwhaak scande de scène 16 keer per frame, nu één keer (#246; gemeten op een drukke machine met afwisselende vensters in één proces, door Claude en niet door een mens in beeld bekeken; de 60 fps zijn niet gehaald):** de haak van de schaduwpas liep bij elke `renderer.render()`-aanroep, en een frame op Hoog heeft er 16 (de scène en 15 fullscreen-quads van de bloom en de grade). Elke aanroep scande de bovenste laag van de scène en verborg en toonde groepen, ook voor quads zonder licht. Hij slaat die aanroepen nu over; de schaduwkaart en de hoofdpas van de scène zijn ongewijzigd. Gepaard gemeten: hoofdthread-CPU -4,1 ± 1,4 ms per frame (11 van 14 paren lager, mediaan -3,8 ms, op een belaste machine van 28 tot 43 ms per frame), de schaduwscan zelf van 2,5 naar 0,3 ms (14 van 14 paren). Met `?perfoff=schaduwhaak` is het oude gedrag terug.
- **Flat inrichten: ook de bank en de bedden zijn te verplaatsen (#359; in Electron door Claude in beeld bekeken: de bank tegen de zuid- en de westmuur met Tammo en Tessa erop, de bedden met de kop naar het noorden en gemengd; niet door een mens):** via de pc (Flat inrichten) kan de Zitmoi naar vier plekken (midden, zuidmuur bij de gang of bij de keuken, westmuur) en gaan de twee Sloapstee-bedden samen naar vier standen (koppen naar het zuiden, naar het noorden, of per kamer anders). Het zitpunt, de plek van de ander, de kijkrichting, de plek waar je opstaat en de slaapplek (E) gaan mee; de losse blokjes van de standaardbank en -bedden vallen weg zodra de nieuwe er staan. Het kleed en het salontafeltje blijven staan.
- **Winkels: bloemist, souvenirwinkel en een eigen kermiskraam (#356; in Electron door Claude in beeld bekeken: een bloemist ('Zonnebloem & Blad'), een souvenirwinkel ('Molen Herinnering'), een fietsenwinkel ('Ketting Rijwielen') en de kraam, niet door een mens):** de extractie van het provincie-OSM miste de winkelsoorten florist, gift, garden_centre, greengrocer, deli, pastry, confectionery, seafood, jewelry, boutique, electronics, mobile_phone, computer, antiques en charity; ze staan er nu in, zodat er 90 bloemisten en 33 souvenirwinkels op echte plekken staan (2.183 winkels en horeca tegenover 1.959; 110 elektronicazaken tegenover 1). De kermiskraam is geen pui meer maar een kraam van hoogstens zes meter tegen de gevel (gestreept zeildoek met schulprand, toonbank met geblokt schort, slinger gloeilampjes) met een eigen ruitinterieur (poffertjes met poedersuiker, suikerspin, gloeilampjes).
- **Een pakhuis is een pakhuis, ook als OSM het een ander gebouw noemt (#348):** de pakhuis-kit eiste building=warehouse; met 'Pakhuis' in de naam komt hij nu ook op building=yes, apartments en commercial. In de hele provincie zijn dat twee gebouwen; Delfzijl, Eemshaven, Zoutkamp en Appingedam hebben in OSM geen gebouw met een pakhuisnaam, dus daar komt hij niet voor.
- **Samen spelen met een controller (#151, #291; alleen met een nep-controller geprobeerd, niet op twee computers):** in een voertuig geeft D-pad omhoog het stuur aan je bijrijder (of vraagt erom, of geeft het terug): de Y van het toetsenbord, die op de controller geen knop had. De meldingen noemen dan "D-pad omhoog". Zolang er een sessie loopt zijn de alarmlichten op de controller niet bereikbaar (te voet blijft D-pad omhoog de radio).
- **Controller testen: zelf de indeling kiezen (#151; niet in beeld bekeken):** staat er op je onderste knop een B terwijl het spel A zegt (een controller met wisselende letters die zich als letterknoppen meldt, bijvoorbeeld via een programma dat controllers nabootst), kies dan in het testscherm met de pijlen en A "Onderste knop B"; het spel herkent zo'n controller niet aan zijn naam.
- **Verhaal ronde 3: de hele keten M01-M26 opnieuw gelezen en bijgewerkt (door lezers gecontroleerd, niet gespeeld, #93):** vijf lezers (koude lezer, humor en Groningse couleur locale, continuïteit en geografie, spelontwerp, taaltoegankelijkheid) lazen de keten in drie rondes; de koude lezer kon het verhaal daarna navertellen (13,5 van 15 vragen). De regel over de bewaarder en de notaris is overal dezelfde (wie de bal bewaart, zit de jury voor en tekent de uitslag), mevrouw Hoving heet niet meer Tuinstra, de HUD-doelen zijn één taak per zin met Doel:, M10 heeft een haalbaar doel, het vet van 1953 komt van Lammert, en tegenspraken over de kalender, de jury en de ladder zijn weg. Gewijzigde regels hebben geen nieuwe opname en staan als tekst met ondertitel; wat nog stem nodig heeft staat in docs/verhaal/OPNAMELIJST.md en de samenvatting in docs/verhaal/REVIEWS-RONDE3.md. Niet gedaan: tempo en volgorde van M26, M11 en M20 splitsen, een speelbare opening.
- **Het hoofdmenu heeft twee grote keuzes: Alleen spelen en Samen spelen (#34, #92, #208; in Electron door Claude in beeld bekeken op 1280x720 en 1920x1080 met 0, 1 en 8 opgeslagen spellen, niet door een mens):** de losse items Nieuw spel en Doorgaan zijn weg. Alleen spelen opent Opgeslagen spellen (zonder opgeslagen spel begint het meteen een nieuw spel): bovenaan Doorgaan met het laatst gespeelde spel (Enter is genoeg), als eerste kaart Nieuw spel, daaronder je andere spellen; een kaart kiezen laadt dat spel. Zijn alle acht plekken in gebruik, dan vraagt Nieuw spel eerst of het de plek van het actieve spel mag overnemen (de herstelkopie blijft). Het menu staat nu aan de onderkant, zodat Afsluiten niet meer over het credit valt, en het pauzemenu heet Naar het hoofdmenu. Het toetsenbord (pijlen, Enter, Esc) is met een script gecontroleerd; de controller stuurt dezelfde toetsen en aanraking gebruikt dezelfde knoppen, maar een echte controller of telefoon is niet geprobeerd.
- **Samen spelen: een gast kan winkelen, in- en uitstappen en het stuur krijgen (#291; in twee Electron-vensters op één computer gedraaid met een echte wachtkamer, winkel en rit; niet door een mens bekeken en niet op twee computers):** wie meedoet kan nu zelf winkelen bij kleding, kapper, tabak en loterij, avondwinkel, snackbar en woonwarenhuis en eten bij de muurkroket en horeca, met zijn eigen geld; wat hij koopt staat in zijn eigen opgeslagen spel. Bij een wapenwinkel of autodealer krijgt hij een melding ('alleen in je eigen spel'). Met E stapt Tessa als bijrijder uit (als het voertuig bijna stilstaat) en weer in. Met Y geeft de bestuurder het stuur aan de bijrijder, die met de stick en Spatie (handrem) rijdt; de bijrijder kan erom vragen en het teruggeven. Zelf een voertuig nemen, gesprekken met voorbijgangers en bijbanen of minigames meedoen kunnen nog niet (docs/COOP-GAST.md). Y heeft geen knop op een controller.
- **De stad is wat lichter om te tekenen (#246; gemeten op een drukke machine, door Claude en niet door een mens in beeld bekeken; de 60 fps zijn niet gehaald):** de gebouw-, gevel- en wegcellen en de tegels van de verre laag worden nu per materiaal met één multi-draw-aanroep getekend in plaats van één mesh per cel (`?perfoff=pool` zet het terug): in de stad 746 tegen 404 draw calls per frame (-46%) en 0,7 ms minder CPU per scene-render (11,0 tegen 10,3 ms); een hele frame te voet 1,3 en 3,9 ms korter (twee reeksen afwisselende paren: 25,0 tegen 23,4 ms, 6 van 6 lager, 3 standaardfouten; en 27,8 tegen 22,6 ms, 6 van 8 lager, 2,5 standaardfouten), staand binnen de ruis (22,7 tegen 22,3 ms, -1,6 ± 1,3). De dekkende tekenlijst sorteert eerst op programma (programmawissels 164 naar 94, ~270 GL-aanroepen minder), streek- en waterplekken stellen hun geometrie niet meer bij elke tekenaanroep opnieuw in (164 GL-aanroepen per frame), en de wachttijd op het linken van shaders vraagt nog maar elke 25 ms (en niet meer per tekenaanroep) of een programma klaar is. Een GL-aanroep blijkt 25 tot 300 ns te kosten en een draw call in three ongeveer 2 µs: minder aanroepen alleen brengt de 60 fps dus niet. Voetgangers ver weg (meer dan ~55 m) krijgen hun pose om de 2e of 4e frame (`?perfoff=pedtier`). Onderweg bleek de kopie van een materiaal zijn `defines` kwijt te raken (alle wegen effen grijs); dat is opgelost en heeft een test. De kademuren blijven los omdat een beeld aan het water er met de pool anders uitzag (oorzaak niet gevonden). Niet gehaald: 60 fps te voet op deze machine (20 tot 23 ms); wat daarvoor nodig is staat in docs/PERF-METING-2026-10-19.md, Vervolg 9.
- **Cutscenes: de solo-rit van M21, de vlag van M24, de blokkade van M26 en meer zijn geregisseerd (#352; in Electron door Claude gemeten en bekeken, niet door een mens; er is niets ingesproken):** de rit van Tessa en Berend in de bakkie (M21.intro) is een scène waarin de bakkie over de weg rijdt en de camera meerijdt, zonder Tammo (hij zit in zijn eigen missie); bij de vlag (M24.3) staan Bert en zijn duif naast het paar en klapt het plein; in de blokkade van M26 (regels 7 t/m 13) steken Durk en Douwe het vuurwerk aan, staat Jelle bij zijn limo en volgt de plons; bij de lege vitrine van M06.3 kijkt het paar mee terwijl de inschuif op de vitrine blijft. Ook de herhaalde vraag van een missie, de ene regel van een herhaling en het paar op het dek van een boot (voorheen de oude scène) hebben nu regie. De gesprekken tijdens het rijden (M01.2, M01.4, M02.2, M03.3, M04.2, M05.2) blijven ondertitels onder het spelen: ze mogen het spel niet blokkeren, zo is het ontworpen. M21, de korte scènes en het dek zijn in echte tijd gespeeld, de blokkade in een bot-run; M24.3 en M06.3 zijn alleen in de cutscene-preview-opnamen op de Grote Markt bekeken.
- **Zijmissies uit de speeltest: Promotie met toga en hoedje en eigen pictogrammen (#26; de negen keuze-missies door een script gespeeld en in beeld bekeken door Claude, niet door een mens):** een nieuwe zijmissie in het Academiegebouw (pedel Vlinderstrik, drie vragen over toga, hoedje en stoet); de borrel van Vigilantia is verhuisd naar het Harmoniegebouw zodat twee missies niet op één plek starten; de negen keuze-missies hebben een eigen kaartpictogram (stempel, munten, glas, mortarboard, kroon, wolk, spiraal, robotkop, paraplu) in plaats van de standaardschijf. De Bourtange-finale en de NAM-zijlijn als verhaal zijn Deel 4 en staan in #361.

### Opgelost
- **Skateboarders, kennismakingsgroepjes en verhuizers verschijnen weer (#348, #24; in Electron door Claude in beeld bekeken in het centrum en in Paddepoel, niet door een mens):** ze kwamen uit het populatiebudget (wat de straten nog aan voetgangers missen), en dat is 0 waar het al druk is: in vier wijken gaven 14 spawnpogingen geen enkele. Ze tellen niet meer mee (`spawnPedestriansNear(..., free)`) en worden niet meer weggepoetst als ze buiten beeld staan; in het centrum nu 2 skateboarders en een groepje van drie na 14 pogingen, in Paddepoel 1 en 3. `specialpeds_test`.
- **Bomen in de provincie stonden op de rijbaan (#324; getest op alle tegels, niet in beeld bekeken):** 979 van 982.797 bomen in de gestreamde tegels stonden op een rijbaan (tot 2,5 m erin, langs Gaykingastraat, Oudeschanskerweg en Pamaweg), 823 binnen 0,4 m van de rand. De pack-bouw (`scripts/world/tegel_schoon.mjs`) zet ze nu 0,7 m naast de weg (2.455 verplaatst, 99 weg), zoals de stad bij het laden al deed; in een wereld die zo gebouwd is meet `tegel_afstand_audit` 0 op een rijbaan. Heggen: in de hele stad (217.639 cellen van `grass.js`, 31.701 heginstanties) staat geen heg op een rijbaan en bij het Prinsentuin en het Martinikerkhof ligt geen gemapte heg; de melding is dus niet meer te reproduceren.
- **Een kerkheuvel (wierde) ligt niet meer over een straat (#5; de heuvel op het Uithuizer Kerkplein in Electron door Claude in beeld bekeken, de oplossing nog niet):** bij de zichtcontrole stond de speler bij Uithuizen (en eerder bij Appingedam) tot zijn heupen in een grasheuvel: de wierde van de kerk (1,4 m hoog, alleen een mesh) lag over de straat, die eronder verdween. Volgens de kitlijst hebben 70 kerken een wierde en liggen er bij 42 wegen in de heuvel (de wierde is een willekeurige 55 % van de kerken zonder eigen uiterlijk, ook in dorpen waar de kerk midden in de straten staat). `ommelandlandmarks.js` zet nu geen wierde meer als er een weg in de voet van de heuvel loopt (`wierdeOnRoad`, `wierde_test`); alleen de heuvels zonder weg erin blijven, dus vooral die van kerken in het open land. Een heuvel waar je over kunt lopen (de grondhoogte volgt hem) is er niet; de wierde die blijft is dus nog steeds alleen een beeld.
- **De regattabaan ligt niet meer op een gebouw (#348, #362):** een vaarnet-gat tekende water over een woonblok bij Jachthaven Zuiderstrand en de baan kreeg daar tonnen op huizen. `regatta.js` kiest geen ton meer op een gebouw; de gaten zelf staan in #362.
- **De controller doet weer iets in het spel (#151; in Electron met een nep-controller gemeten: de linkerstick loopt vooruit, A ingedrukt slaat de opening over, Start en Terug openen het pauzemenu en de kaart; niet opnieuw met een echte controller geprobeerd):** sinds 0.36 gaf het spel bij elk beeld een fout in `gamepad.js` (de lijst met indelingen voor het klokkenspel en de pannenkoeken werd niet ingeladen), zodat een controller wel de menu's bediende maar in het spel niets deed, zoals een tester met twee verschillende controllers meldde. Een nieuwe test (`gamepad_live_test`) laat dit voortaan falen.
- **Kerken, molens en de borg zijn geen flat meer (#338; in Electron door Claude in beeld bekeken bij de Ontmoetingskerk, molen De Leeuw, de Ludgeruskerk en de Allersmaborg, niet door een mens):** waar een kerk-, molen- of borgkit staat, tekende het spel er ook het tegelgebouw op dezelfde voetafdruk bij: de Ontmoetingskerk (gemapt als gewoon gebouw) werd een gele flat van zeven verdiepingen met de kerk erachter, molen De Leeuw een flat met wieken, de Ludgeruskerk een okergeel blok tegen de toren en de Allersmaborg een bakstenen blok met flikkerende vlakken. Dat tegelgebouw wordt nu verborgen zolang de kit er staat; in een steekproef van 77 kits verdwijnt er bij 67 een tegelgebouw.
- **Kerkinterieurs hebben een donker balkenplafond met kroonluchters (#340; in Electron door Claude in beeld bekeken in de Martinikerk en de Der Aa-kerk, niet door een mens):** de Martinikerk, de Der Aa-kerk, de Jozefkathedraal en de Remonstrantse Kerk hadden het kantoorplafond met verzonken lichtpanelen van de andere interieurs. Ze krijgen een donker houten plafond met dwarsbalken, een nokbalk en kroonluchters met kaarsvlammen; het Forum, het Hoofdstation en de Korenbeurs houden hun panelen. Een gewelf is het niet. Dat de Der Aa-kerk niet gespiegeld is (de toren staat in het interieur en op de buitenkant aan de westkant) is uit de plannen gerekend, niet in beeld gezien.
- **Picknickers in het Noorderplantsoen zijn mensen (#342; in Electron door Claude in beeld bekeken, niet door een mens):** de figuren op de dekens waren een blok met een bol; het zijn nu de gewone mensmodellen, zittend op de deken (achterover leunend op de handen of met de armen om de knieën). Alleen de tien dichtstbij worden getoond.
- **Zoutkamp ligt op het dorp (#346; in Electron gemeten en door Claude in beeld bekeken, niet door een mens):** het hart van het stadsprofiel lag in het water bij het Reitdiep, zodat er geen bord of prop werd gebouwd (34 items, 0 opgelost); het ligt nu op het dorp: 18 van de 34 items zijn opgelost, 13 gebouwd. Nieuw: een test dat het hart van geen enkel profiel in een waterpolygoon ligt. De winkelborden van andere steden zijn niet apart bekeken, en waarom Delfzijl en Winschoten weinig bouwen is niet uitgezocht.
- **De zomerkermis ligt binnen de wereld (#345; getest met de randregel van de wereld, niet in beeld bekeken):** de kermis stond 2,6 km buiten de Drentse grens en was niet te bezoeken; hij is nu de Zomerkermis in Zuidbroek. Nieuw: een test dat het middelpunt van elk evenement binnen de rand ligt.
- **De bijbaan Brugwachter staat bij een echte brug (#341; de plek in Electron gemeten en door Claude in beeld bekeken, de baan zelf niet gespeeld):** de post stond in een woonstraat in Gersteland; hij staat nu aan de weg bij de beweegbare brug Midscheeps in Delfzijl, met het kanaal en de slagbomen in beeld.
- **Het vertrekbord op het Hoofdstation heeft oplopende tijden (#339; getest, niet in beeld bekeken):** een trein die in het echt tien minuten van het station was, stond op de spelklok tien uur later op het bord (10:12, 22:10, 04:18, 08:44 om tien uur). Het bord toont nu alleen echte treinen binnen 90 spelminuten en vult aan met het rooster, in tijdvolgorde.
- **Vaarroute: de dijken bij Lauwersoog zijn geen vaarwater meer (#349; gemeten met de romp-audit en de vaarnet-tests, niet in beeld bekeken):** het raster van het vaarnet zette twee dijken met een weg tot water, zodat de route dwars door de havendijk liep en een sloep er vast kwam. Die dijken staan nu als `dammen` in `vaarnet_fixes.json`, de graaf is opnieuw gemaakt en de route naar het zeewater loopt door de Robbengatsluis; `hull_route_audit.mjs --half=120` geeft 0 plekken. De twee vijvers achter de dijk zijn nu losse eilanden in het net.
- **Vuurwerk: de burst is in beeld en gloeit (#347; in Electron 's nachts bekeken door Claude op 330 m, niet door een mens):** het vuurwerk ontbrak echt, het was geen headless-artefact: de wolkjes van een burst waren gewone, belichte rookpuffen, 's nachts bijna zwart en op 100 tot 800 m een paar pixels groot. Ze gloeien nu in hun eigen kleur, zijn ruim twee keer zo groot en elke burst begint met een grote flits; in de beelden staan rode, blauwe en paarse bursts boven de stad.
- **Pauzemenu, overzicht: lange tegelwaarden lopen niet meer over de buurtegel (#351; in Electron op 1280x720 gemeten en bekeken):** 'NET BEGONNEN' van de tegel Speeltijd liep over het getal van de tegel ernaast; een lange waarde (en een groot bedrag) krimpt nu mee met de breedte van de tegel.

### Hulpmiddelen
- **Waar de 20 ms te voet blijft, gemeten met een profiel (#246, #247, #58, #4; docs/PERF-METING-2026-10-19.md Vervolg 10):** nieuwe route `r46` met varianten zonder render, schaduwpas, simulatie of HUD in afwisselende vensters, GL-tijd per functie, allocaties per frame en een Chromium-trace (`scripts/perf/trace.mjs`). Uitkomst op een belaste machine: de hoofdthread is 95% bezet door JS; render ongeveer 60%, simulatie ongeveer 30%; DOM, layout, GC (0,7%) en GL-aanroepen (7%) zijn het niet; vsync is de rem niet maar kwantiseert wel het gemiddelde; `?simauto` en een allocatie-arme persoonsbouw winnen niets. De 60 fps blijven open.
- **Controles en beeldscenes van de wereld- en beeldronde (#324, #314, #5, #348, #356, #359, #360, #61, #207):** `tegel_afstand_audit.mjs` (bomen en gemapte heggen tegen de wegen over alle tegels), `hedge_audit.mjs --stad`, `tegel_schoon_test`, `tileworld_pinned_test` (de gepinde set bouwt het perceel- en heggenraster zoals `addTile`: de voorwaarde voor C2 van #314; waarom C2 vastliep staat in docs/ARCHITECTUUR-STAD-NAAR-TEGELS.md), `discolight_test`, `gaten_gebouwen_audit.mjs` (234 van 1.429 watergaten van het vaarnet liggen over gebouwen: de regattabaan lag in een woonblok), `province_shots.mjs --ronde=3` (kust, A7-knooppunten, havens) en `ui/shots_scenes_r43.js` (flat, kraam, winkels, kaartlagen, bus, streken, bewegingen, leven en regatta).
- **Controllers: de echte code met een nep-controller (#151):** `scripts/gamepad_live_test.mjs` draait `gamepad.js` zonder browser tegen elke situatie van `PAD_MAPS` (menu, lopen, rijden, handmatig schakelen, skûtsje, heli, duif, trein, frituur, klokken, pannenkoeken, minigame): 516 controles op knoppen, sticks, triggers, herbinden, hotplug, Samen spelen en trillen. `tester_bugs --check=pad` speelt in Electron de opening, loopt, kijkt, rijdt en opent het pauzemenu met een nep-controller; `--check=padscreens` loopt met alleen D-pad, A en B door elk titelscherm, elke pauzesectie en het schermtoetsenbord en meldt wat nooit focus krijgt. `padscreens` kent nu ook Samen spelen, de wachtkamer, de garage en Controller testen.
- **Publiceren (#62, #83, #60):** `audio_herkomst.mjs` controleert dat elke stemclip (3123) in een `tts.json` staat met een Gemini-model en telt de muziek (20 nummers); thuispaden zijn uit zes scripts gehaald (`publish_check` weer 0 FAIL); `IARC-ANTWOORDEN`, `LEEFTIJD`, `LICENTIES` en de checklist zijn bijgewerkt voor 0.38.1.
- **Controles voor de beeldbugs (#324, #349, #117):** `hedge_audit.mjs` (de echte heginstanties tegen de wegen: bij het Prinsentuin, het Martinikerkhof, het Noorderplantsoen en de Vismarkt staat geen heg op een weg, dus #324 is niet te reproduceren), `hull_route_audit.mjs --profiel`, `cutaudio_live.mjs` (de gestuurde scènes met rijdende voertuigen echt afgespeeld met de geluidstap) en `ui/tegels_scenes.js`.
- **Inclusievere speltekst (alleen tekst, niet in beeld bekeken):** aanspreekvormen voor een gemengde groep, beroepen op -man en een onbekende persoon met 'hij' zijn neutraler gemaakt, en een mens wordt niet meer als aandoening uitgemaakt. De lijst en de redenen staan in docs/INCLUSIEVE-TAAL.md.
- **Winkels zien er niet meer allemaal hetzelfde uit (#156; door Claude in Electron bekeken op de gevels van supermarkt, bakker, slager, snackbar, kleding, kapper, tweedehands, elektronica en kiosk, niet door een mens):** een pand met een echte winkel erin krijgt de gevel en het interieur van dát winkeltype (voorheen kwam het type uit een willekeurige rang, dus ook een snackbar toonde boekenkasten). Elk type heeft een eigen inrichting achter de ruit (broden, koelvitrine, menubord, T-shirts op rekken, fietswielen, bloemen, spiegels, tv-wand, rommelwand, kaartenrek, tijdschriften), een eigen prop op de stoep (emmers, winkelwagens, kapperspaal, fietsrek, krantenrek) en een uithangbord met de verzonnen naam van de winkel. Nog niet bekeken: de bloemist en souvenirwinkel (er staan er geen in de echte plekken), een eigen kraam voor de kermis.
- **De bus laat lijnnummer en bestemming zien (#160; door Claude in Electron bekeken bij Winsum op lijn 36, niet door een mens):** het bord op de zijkant van de bus toont "36 Oldenhove" en de bus-HUD toont "Hunzedal Vervoer · lijn 36 naar Oldenhove" met de volgende halte en de afstand. Gevonden en opgelost: bussen die al reden voordat de lijnen geladen waren (zonder lijn) bleven het quotum vullen, waardoor er bij een lijn nooit een lijnbus verscheen; die maken nu plaats. Het bord op de voorkant is nog niet bekeken.
- **Voorbijgangers praten tegen elkaar (#190; in Electron gemeten en een bel boven een voorbijganger op de Grote Markt bekeken door Claude, niet door een mens):** twee wandelaars die dicht bij elkaar lopen wisselen een gesprek uit in tekstbellen boven hun hoofd (ook tijdens een missie, niet in een filmpje), een enkele wandelaar mompelt een regel. De tekst hangt aan de streek, het dagdeel en het weer; er zijn 54 gesprekken bij (nu 126), ook van één regel. Zonder stem, ondertiteld in de bel; er is niets ingesproken.
- **Geluid: negen effecten die te dun klonken zijn opnieuw gebouwd (#173; offline gerenderd en getest, niet beluisterd door een mens):** het zwaaien met een wapen, het lege klikje, huisdeuren open en dicht, de motor die afslaat, het alarm en de camera zijn nu gerenderde effecten met een begin, een lichaam en een staart (met variaties per effect); het oude synthgeluid blijft als terugval zolang een effect nog rendert. In `?sfxtest` te vinden.
- **Straten met een eigen 3D-aanpassing (#61; "Alles is een kliko" door Claude in Electron bekeken als kleine groene auto, de schaal van de mensjes en duiven alleen gemeten, "Altijd groen" niet in beeld bekeken):** vier cheats erbij: "Alles is een kliko" (alle auto's zijn grijs, groen of blauw en klein), "Kleine mensjes" (voetgangers half zo groot), "Reuzenduif" (duiven zes keer zo groot) en "Altijd groen" (alle stoplichten staan voor de auto's op groen).
- **Zijmissies: de keuze-opdrachten staan op hun eigen plek (#26):** Het Loket, StudieStaat, Kamerkoning, Wolkenhal, Helix en Niemeyer vielen terug op de Grote Markt zodra het gebouw niet bij naam in de geladen kaart stond; ze hebben nu een eigen (ongeveer echte) plek in de stad. Niet in beeld bekeken.
- **Cutscenes: meer variatie in de camera en geen lens vol bord of rug meer (#136, #147; 76 scènes met 786 shots in Electron gemeten en door Claude bekeken, niet door een mens):** de dekking van gesprekken wisselt nu tussen vijf hoeken (achter de schouder, inschuiven, rondom, hoog over de straat en een langzame inzoom op het gezicht) in plaats van drie. Een bord, pinautomaat, zuil of duiventil houdt de camera op afstand (in M01.3 vulde een wit bord de lens), een camera die langs een gevel naast iemand wordt getrokken wijkt uit naar vrije grond (in de test stond hij op 0,45 m van een acteur) en de langzame inschuif bij een lange shot loopt verder door, zodat de camera niet stilstaat. In echte tijd gespeeld (M01 t/m M03) komt de camera nergens dichter dan 1,1 m bij iemand, op twee beeldjes bij een wisseling na. De tas die Jelle draagt heeft een klep en een hengsel.
- **Opening en thuisavonden: regels zonder opname hebben een zacht gemurmel onder de ondertitel (#326, #117; in Electron gemeten, nog niet beluisterd door een mens):** de missiescènes deden dat al, de opening en de twee avonden in de flat niet; ze hebben nu hetzelfde. In Electron gemeten (de opening en de introductie en afloop van M01 t/m M03): 71 van de 73 tekstregels hebben het gemurmel, twee niet (een regel op de grens met een opname). Het blijft een gok in toon en niveau. De ontbrekende opnames zelf staan in `docs/verhaal/OPNAMELIJST.md` (952 regels, de eerste 112 zijn de opening en M01 t/m M03); de ondertitel is de terugval en blijft staan. De politieauto-scène (M02.intro) is in echte tijd gemeten: de trekker, de sirene met de politieauto en de piepende banden komen alle vier in de geluidsgraaf, het niveau stijgt boven de basis van de mix uit.
- **Cutscene-preview toont ook wat de camera ziet (#209; de pagina in Electron geopend en bekeken door Claude):** naast het bovenaanzicht staat het camerabeeld met de acteurs als zuilen en de props als blokken (zonder gebouwen), met een waarschuwing als de spreker niet in beeld is; de PNG per shot bevat beide.
- **Cutscene-preview: de thuisavonden staan erin (#355; in Electron bekeken door Claude, niet door een mens):** M06.0 (wachten tot middernacht) en de twee andere varianten van `flatScene` staan in de lijst, en `cutscene_shots --spot=<x>,<y>,<hoek>` zet elke scène op een plek naar keuze in de echte wereld voor de botsing met gebouwen. Nieuw in de QA: `tester_bugs --check=kort` speelt de korte en generieke scènes in echte tijd (solo-rit, herhaalde vraag, herhaling, dek van een boot).
- **Spelbot: ontwijken, bochten en een startroute die ver weg begint (#354, #312, #186; door een bot gespeeld, nog niet in beeld bevestigd):** in een achtervolging stuurt de bot om fietsers, voetgangers en verkeer heen en remt hij voor bochten in de route; een route die meer dan 35 m van de bot begint wordt niet gevolgd (de M26-limojacht begint in een straat die voor auto's gesloten is, de planner begon op een weg 130 m verder en de bot reed daar dwars door de huizen heen op af). In een achtervolging plant hij over de loopgraaf, zoals een speler die tegen het eenrichtingsverkeer in keert: de legale route nam hem meer dan 380 m van de limo en de achtervolging eindigde als ontsnapt. Nieuw: `--skip-stages` om een latere stage los te testen, `--watch` om cutscenes te kijken in plaats van over te slaan, een stuntprop waar de auto omheen draait wordt overgeslagen (M01) en een proefronde die niet start wordt één keer herhaald.

## [0.38.1] - 2026-10-21

### Opgelost
- **De pijl wijst naar de winkel als je eerst iets moet kopen (#350; door een bot gespeeld, niet door een mens):** stond er "Eerst: Koop een fiets bij Trap & Toeter" bovenin, dan wees de route toch naar de start van de missie en moest je zelf de winkel zoeken. Nu wijst de route naar de fietsenwinkel (of een wapen-, kleding- of botenverhuur), en bij "wachten tot het donker is" naar huis; pas daarna naar de missiestart.

### Verbeterd
- **Een brug gaat pas open als er niemand meer op het dek staat (#302, getest met een gesimuleerde brug en voertuigen, niet in beeld bekeken):** een auto of voetganger die bij het sluiten van de slagbomen nog op het dek stond, viel eerder na 12 seconden in het water. Nu wacht de brug; staat de speler er nog na 6 seconden, dan meldt het spel "Van de brug af: hij moet open". Na 40 seconden wordt de opening afgeblazen (slagbomen weer omhoog) en vraagt een schip pas na 25 seconden opnieuw. Gaan de slagbomen omhoog en vraagt een schip meteen weer, dan komen ze eerst weer omlaag en wordt het dek opnieuw bekeken.
- **Rondvaartboten varen over het vaarnet (#296, in een simulatie met een sluis, niet in beeld bekeken):** een rondvaartboot kiest een haven of kruising binnen 12 km (stad, havens, Reitdiep) en vaart er over de kanalen heen, met wachten voor een dichte sluisdeur of een brug die open moet. De waakhond die een boot na zes seconden stilstaan weer een andere kant op stuurde, telt wachten op een sluis of brug niet meer als vastzitten (ook voor binnenvaartschepen).
- **Het Lauwersmeer ligt hoger dan de Waddenzee (#299; in Electron gemeten en bij de Robbengatsluis bekeken door Claude, niet door de eigenaar):** het meer ligt op eigen peil, 1,3 m boven de zee bij Lauwersoog: de watervlakken, boten, het kielzog en een zwemmende speler liggen mee omhoog. De kolk van de Robbengatsluis tekent zijn eigen water en tilt de boot mee met het schutten, zonder terugval als de deur opengaat. Andere sluizen schutten nog wel (de cyclus), maar daar ligt het water aan beide kanten even hoog. Gemeten: het meer op -1,0 m, de zee op -2,3 m, de boot 1,3 m omhoog in de kolk; de trede is op de beelden (mist) slecht te zien, een zwemmer en het kielzog zijn niet in beeld bekeken. Getij is er niet. NPC-zwemmers en dieren op het Lauwersmeer liggen nog niet mee.
- **Bruggen en viaducten van de provincie hebben een hoogte (#300, #295; in Electron bekeken door Claude op de Friesestraatweg over het Van Starkenborghkanaal, de Woldweg over het Eemskanaal en de Beneluxweg, niet door de eigenaar):** de tegels bevatten nu de hoogteprofielen van de provinciebruggen en viaducten (voorheen lag elke brug plat op de straat) en het spel neemt ze mee in het hoogtemodel van de streamende tegels: je rijdt en loopt over het dek, de straat eronder blijft de straat, er zijn taluds, vangrails, keermuren en pijlers. Een gesimuleerde auto over 499 provinciebruggen springt nergens meer dan 1 m; de bot reed de Friesestraatweg-viaduct met een sprong van 0,11 m. Er zakt nergens een weg onder de grond (de provincie tekent geen bak): een tunnel onder een weg blijft op straatniveau en de weg erover stijgt. Bruggen over de vaarwegen (Eemskanaal, Van Starkenborghkanaal, Winschoterdiep, Reitdiep, Lauwers) liggen minstens 5,25 m boven het water (AANNAME: de kaart heeft geen echte dekhoogtes; CEMT-klasse IV), zodat een binnenvaartschip eronder kan. Met `?vlakbruggen` zijn ze weer plat. Nog niet gedaan: een viaduct waarvan de weg eronder in een nog niet geladen tegel ligt, krijgt zijn abutment pas later; het spoor van de provincie heeft nog geen profiel; het verkeer is niet apart over de viaducten bekeken. De drie afwijkingen van de bruggenbot (Emmaviaduct, Plataanlaan, Noordzeeweg: sprongen van 1,3 tot 1,7 m in de stad) zijn dezelfde als voor deze wijziging.
- **Binnenvaart komt de stad uit (#295):** de audit rekent met de echte doorvaarthoogte van een brug met dekprofiel (de ringweg-bruggen Plataanlaan, Beneluxweg, Europaweg en Antwerpenweg zijn hoog genoeg), een beweegbare brug gaat voor een vaste in dezelfde plek (de Ulsderweg was een beweegbare brug met een vaste oprit), en een binnenvaartschip begint in de Oosterhaven: de binnenstad binnen de Kattenbrug (lage vaste bruggen) is voor binnenvaart bewust dicht. Van de Oosterhaven vaart een schip naar het Lauwersmeer, de Waddenzee, de Eems en de Dollard.
- **Samen spelen: een echte menustroom, een gekozen spel, een wachtkamer en de opening samen (#316, #317, #318; alleen lokaal getest met twee Electron-vensters op één computer, niet op twee computers of via een echte router):** Samen spelen in het hoofdmenu opent een eigen scherm met 'Een spel openen' en 'Meedoen'. Wie het spel opent kiest daarna in 'Opgeslagen spellen' het spel waarin jullie spelen, of een lege plek voor een nieuw spel; wie meedoet leest in de wachtkamer in korte regels dat Tammo het spel heeft geopend, dat hij meespeelt in dat spel en dat wat hij verdient in zijn eigen opgeslagen spel wordt bewaard (docs/COOP-OPSLAAN.md; had hij nog geen spel, dan maken we er een). Het spel (de wereld, de scènes, de eerste missie) begint pas als er minstens twee spelers in de wachtkamer zijn en de speler die het spel opende op 'Spel starten' drukt: tot dan staat alles stil, de knop staat uit zolang je alleen bent (met de uitleg 'Wacht op een medespeler') en wie meedoet leest 'Wacht tot Tammo het spel start'. Daarna zien alle spelers de openingsscène en de andere scènes (de eindkaart van een deel, scènes in missies) samen op hun eigen scherm; overslaan kan alleen de speler die het spel opende. Gemeten met twee vensters op één computer: dezelfde regel op hetzelfde moment (mediaan 0,3 s verschil, 28 van 31 regels binnen 1 s); op een zwaar belaste computer begint een scène bij de tweede speler soms enkele seconden later (het opbouwen van de keuken) en springt hij dan bij. Filmpjes met een eigen camerabaan (rondvluchten, de dood) blijven voor de tweede speler een laag met balken en tekst. In de teksten staat geen rolnaam meer ('gastheer'): ze noemen de speler bij naam, of 'de ander'.
- **Tekstvelden in de wachtkamer nemen alle toetsen en plakken aan (#315; in twee Electron-vensters gecontroleerd met echte toetsaanslagen, niet op een Mac):** de kamercode of het IP-adres typen met W, A, S, D en spatie werkte niet omdat de spelbesturing de toetsen opving; plakken (Ctrl+V of Cmd+V, Shift+Invoegen, het contextmenu op de rechtermuisknop met Knippen, Kopiëren, Plakken en Alles selecteren) deed niets omdat het venster geen menu heeft. De spelbesturing valt stil zolang een invoerveld de focus heeft, ook bij een controller of het schermtoetsenbord. Het menu van de app op een Mac heeft een Bewerken-menu gekregen.
### Opgelost
- **Nieuw spel: de camera flipt in de introductie niet meer in het gebouw (#321; elk frame gemeten in Electron, de beelden door Claude bekeken, niet door een mens):** de speler begint naast de woontoren en de straatscène van de opening had geen draai waarin camera en cast buiten het gebouw bleven. De camerabewaking tilde de camera dan 70 m naar het dak en liet hem recht omlaag kijken. De opening zoekt nu de dichtstbijzijnde open grond met een schone draai, en de kraanshot aan het eind van het eerste deel kijkt naar de straat in plaats van naar een gevel die er niet altijd staat. Gemeten: camera onder een dak in 35 tot 42 frames voor, in 0 frames na, over de hele opening van 190 seconden; de draaien die overblijven zijn geplande cuts.
- **Voiceover in de opening en missie 1 t/m 3 (#326; in Electron gemeten met een geluidsgraaf zonder uitvoer, nog niet door een mens beluisterd):** de opnames zelf kloppen (alle bestanden aanwezig, alle duren juist) en elke regel mét opname start, in de opening 16 van 16. Wat ontbreekt, zijn opnames: 112 van de 193 regels in de opening en missie 1 t/m 3 hebben er geen (in missie 3 zijn het er 46 van 52) en worden als ondertitel getoond, zoals bedoeld. Er zijn geen nieuwe opnames gemaakt; `docs/verhaal/OPNAMELIJST.md` (
ode scripts/opnamelijst.mjs`) zegt per regel welke stem hem moet opnemen. Wel gevonden en opgelost: een opname met een "…" vooraan (de pauze) werd niet gevonden onder de tekst zonder die puntjes (Tessa in M02: "Er komt een politieauto aan. Instappen."), en elke gespeelde regel in de missiescènes werd twee keer gestart (de scène zelf en daarna de cinematic-laag), waarbij de eerste aanvraag werd afgebroken.
- **Het Forum en andere grote gebouwen: de landmark-cinematic staat buiten het gebouw en toont weer de naam (#329; in Electron gemeten en bekeken door Claude):** de cinematic bij een eerste bezoek draaide met een straal van 28 m om het punt van het Forum, een gebouw van 85 m breed, en de camera zat daardoor boven en in het gebouw; de kaart "Ontdekt" met de naam was bij de HUD-plaatskaart blijven staan en ontbrak in de cinematic. De baan is nu de reikwijdte van het gebouw plus 18 m (hooguit 80 m) en de kaart staat er weer. In Electron gemeten bij het Forum, de Martinitoren, het Museum, de Euroborg, het station en de Der Aa-kerk: camera niet meer onder een dak, naam in beeld. De Martinikerk, het Academiegebouw en het Goudkantoor startten in de meting niet en zijn niet bekeken.
- **Muis blijft in het spelvenster (#328; de oorzaak in Electron gemeten, het draaien van 360 graden met meerdere monitoren niet door een mens geprobeerd):** het spel vroeg zelf om de muisvergrendeling toen de wereld geladen was, lang na de klik op Nieuw spel; Electron weigert dat zonder gebaar (Pointer Lock vraagt een gebruikersgebaar) en het spel schakelde daarop voor de hele sessie over op een vrije cursor, die bij meerdere monitoren het venster verliet. Een weigering telt nu niet meer bij een aanvraag van het spel zelf, en pas drie geweigerde gebaren op rij schakelen terug. Pauze, kaart, telefoon en winkel laten de muis los zoals voorheen.
- **De sloep blijft op de vaarroute niet meer hangen bij woonboten en naden in het water (#343, met de echte bootfysica over de echte tegels gemeten en door een bot in Electron gevaren, niet door een mens bekeken):** de speelcheck van de route Stad-Lauwersoog liet de sloep stilstaan terwijl de route-audit doorvaren zei. Er waren drie oorzaken. (1) De bot stuurde in een rechte lijn naar het punt acht routepunten verder en sneed zo over de wal; hij volgt nu de route zelf. (2) De route liep door woonboten: 50 van de 206 woonboten in de provincie lagen op de lijn van een tak van het vaarnet, en een woonboot van een streamtegel was geen obstakel voor de romp (alleen die van de stad), dus de boot botste tegen de gebouwmuur. Een woonboot is nu een afgemeerd obstakel zolang zijn tegel er is, en het vaarnet loopt er niet door of binnen 1,5 m langs (0 van 206). (3) Een gatenstuk van de vaarweg-fixes sloot niet aan op het kanaal: tussen een stuk en het kanaal lag een strook land van enkele decimeters tot 4 m, en elke romp die erin viel telde als droog, een muur dwars door het kanaal. Haarlijnen zijn nu water en een strook tot 4 m na een gatenstuk wordt dichtgelast voor de romp (het beeld blijft zoals het was). Het vaarnet laat de route ook het midden van de vaargeul houden en splitst een lijn die over land of een woonboot zou lopen. Gemeten met `scripts/hull_route_audit.mjs` op de route Stad-Lauwersoog (45 tot 48 km, nieuwste wereld): in een strook van 40 m om de lijn 14 plekken waar de romp niet door kan voor, 5 erna; in een strook van 120 m 17 voor (een stuk van 160 m in de havenmond van Lauwersoog) en 4 erna, alle in die havenmond (een smalle hals in de kaart, apart te bekijken). `vaarnet.json` en `vaarnet_fixes.json` zijn opnieuw gemaakt op de nieuwste wereld. In Electron (het vaarscript (`--wait=40 --leg=30`), een bot, de nieuwste wereld) vaart de sloep 19 stukken van de route van 48 km zonder vast te lopen (11 m/s waar het water vrij is), ook bij de twee plekken uit het issue; de koers noordwest van Lauwersoog loopt over de dijk en telt niet meer als zee.
- **De garage toont van elk voertuig een plaatje in plaats van een icoon (#196, #170; in Electron bekeken op 1080p door Claude, niet door de eigenaar):** elke kaart laat het echte model zien (dezelfde bouwer als de wereld en de cutscenes) schuin van voren, in de eigen lak, met een zachte schaduw op de grond; op slot staat grijs. Met de muis erop, met de toetsen of de controller erop gericht, of (aanraking) aangetikt draait het voertuig rond; bij weggaan, bij 'Beweging beperken' en bij het sluiten van het menu stopt dat. De plaatjes worden een voor een in rustige momenten gemaakt; zonder WebGL blijft het oude silhouet staan. Tuningonderdelen zijn nog niet te zien: die veranderen alleen de cijfers, het model heeft er geen onderdelen voor. Op een echt touchscherm en met een echte controller nog niet geprobeerd.
- **De GPS-route maakt geen grote omwegen meer (#320; op de minimap en de grote kaart in Electron bekeken door Claude, niet door de eigenaar of de tester):** van het Goudkantoor naar de Eemskanaal-zone ging de gele/paarse lijn eerst 5,0 km via het station terug naar het oosten, nu 1,3 km (hemelsbreed 1,1 km); van het station naar de Hereweg 3,0 km tegen 0,9 km. De oorzaak: stadsstraten die ook in het provincienet staan telden als land, waardoor de route eerst naar een poort aan de rand van de stad liep; verder koos de route bij een kruispunt altijd één wegstuk, en soms een afrit die de verkeerde kant op leidde. De planner neemt nu de kortste van de stads- en de landroute, start en eindigt op elk wegstuk dat bij het punt hoort, probeert het provincienet voordat hij tegen een eenrichtingsweg in rijdt, en rijdt voor een autovrij doel (een plein) niet meer ver om om dichterbij te komen. Dit geldt ook voor lopen en fietsen. Een nieuwe test (`route_quality_test`) vergelijkt 311 vaste paren met de kortste weg in de graaf: voor de fix 59 autoroutes meer dan 1,3 keer zo lang (de langste 22,6 keer), nu twee (1,33 en 1,38 keer, waar de stadsgraaf een gat heeft en alleen het provincienet de weg kent; de mediaan is 1,00).
- **Spoor op de kaart krijgt het nachtpalet (#286; door Claude in beeld bekeken op de grote kaart en de minimap van de stad en het dorp, dag en nacht, niet door de eigenaar):** het spoor op de grote kaart en de minimap las een vaste dagkleur; het volgt nu het kaartpalet, dus 's nachts iets donkerder en nog leesbaar. De markerkleuren van de missie-, Ommeland- en reiskaart komen uit dezelfde kleurentabel als de rest van de kaart. Nog niet bekeken: een dag-nacht-overgang op de kaart en de minimap vlak bij het spoor.
- **Wegen die naast elkaar liggen overlappen niet meer (#268, in de wereldbouw gemeten, nog niet in beeld bekeken):** bij dubbele rijbanen en woonstraten naast een doorgaande weg lagen de wegvlakken over elkaar (135 plekken in de stad, flikkering bij het wegdek); de wegen worden nu in de bouw smaller gemaakt tot ze elkaar net raken (nog 10 plekken waar de kaart meer rijstroken tekent dan er ruimte is) en wegeinden die naast een andere weg ophielden zijn aan elkaar geknoopt (17 gaten naar 0).
### Opgelost
- **Bussen rijden niet meer door woonstraten, over paden of waar hun lijn niet loopt (#322; geteld op de 252 echte lijnen in een bus-simulatie en in Electron: in een minuut stond er geen bus op het Wilgenpad, in de Oude Kijk in 't Jatstraat of in de Oude Boteringestraat; door Claude in beeld bekeken in de Oude Kijk in 't Jatstraat, niet door de eigenaar):** een bus mag nooit over een voet- of fietspad, een straat die voor bussen dicht is, een woonerf, zandweg of te smalle straat. Zonder lijn in de buurt rijdt hij alleen over het busnet (hoofdwegen, tertiaire wegen, busbanen); met een lijn ook over de woonstraten waar die lijn echt loopt, en nergens anders. Een bus begint op de weg van zijn lijn, niet op het straatje ernaast, en een bus die 200 m van zijn lijn raakt verdwijnt als niemand kijkt. In de simulatie van alle lijnen over de stadskaart (204 ritten) stonden bussen 58.097 beelden op een weg waar ze niet horen (31 stukken: een dienstweg die voor bussen dicht is, woonstraten, een woonerf); nu 0, en 3 keer minder beelden op een omweg van meer dan 35 m van de lijn. Nieuw: 
ode scripts/bus_audit.mjs [--sim]`.
- **Geen koeien en schapen meer in de stad en tussen de huizen in dorpen (#330; getest op regels en in Electron geteld: na een halve minuut 0 koeien, schapen en ganzen in het Noorderplantsoen en het Stadspark; door Claude in beeld bekeken in het Stadspark):** vee kwam in elk groen vlak, ook in parken in de stad. Het dierenregister zegt nu waar vee voorkomt: op weide en dijk, niet in de bebouwde kom en niet in de stad. De schapen als dorpsversiering staan aan de rand van het dorp.
- **Een politiepaard is geen muur meer (#331; getest met een botsingstest, nog niet in beeld bekeken):** een auto die er met een flinke klap op rijdt gooit de ruiter eraf en het paard slaat op hol, zonder wrak en zonder getoond geweld. De auto krijgt minder schade van het paard dan van een muur of een andere auto.

### Nieuw
- **Schaapontvoering (#333; getest op de toestandsmachine en de koppeling; door Claude in beeld bekeken: schotel, straal en optillen, het schaap zelf is op 70 m te klein om te zien):** de straal boven een schaap die nergens heen leidde, bestond als losse zaak niet; het is nu een echte gebeurtenis. Soms, 's nachts op het platteland, daalt een schotel neer boven een grazend schaap, een straal van de schotel tilt het omhoog en de schotel schiet weg; de boer mist een schaap (een Kiekdoar-bericht). Hoogstens een keer per nacht, alleen met een schaap binnen 150 m, en zonder getoond leed.
### Nieuw
- **M22: vastzitten in de modder is een ritme (nog niet in beeld bekeken, #218):** in plaats van negen seconden wachten wip je de wagen los op het ritme terwijl Tinus trekt, drie rondes zoals de andere timing-stappen.
- **Duidelijkere kaartregels en intro's in akte 2-5 (#93):** een koude lezer per akte las alle teksten; 23 stille teksten (kaartregels, intro's, outro's en stap-labels van o.a. M07, M09, M10, M11, M12, M13, M14, M16, M17, M18, M19, M20, M22, M24, M25 en M26) zijn aangescherpt. Ingesproken scènes zijn niet aangeraakt.
### Opgelost
- **Hoogvlieger:** tijdens de rit hing de camera tussen de spaken en randen van het reuzenrad, waardoor dikke buizen en lampjes het hele beeld vulden; de camera hangt nu buiten het rad en kijkt vrij uit over de Grote Markt (#344).
### Opgelost
- **Station Noord staat niet meer te laag (#323; door Claude in beeld bekeken na de fix, niet door een mens):** de perronkappen hingen op straatniveau plus 5,2 m, maar het spoor van Groningen Noord ligt 5,6 m hoog op een dijk: de kap zat op en onder het perron, "zowat in de Kastanjelaan". Een kap bij spoor dat hoger ligt staat nu op de hoogte van dat spoor (`canopyBase`, met de palen mee; die palen hebben geen botsvlak op straat meer). `canopy_base_test`.
- **Garage-ingangen blijven vrij (#332; de bay van Garage Knalpot Damsterkwartier door Claude in beeld bekeken, de boom en de auto uit de melding niet nagebouwd):** een garage of pomp reserveert de bay en de strook tot het midden van de straat voor geparkeerde auto's, straatprops en bomen, en een kaartboom daarbinnen verdwijnt. In de stadstegels had 1 van de 57 garages en pompen zo'n boom in de zone (Vogelbuurt). `garage_zone_test`.
- **Dieren staan niet meer op de rijbaan of midden op een kruispunt (#334; gemeten met de echte `wildlife.js` bij de 12 drukste kruispunten van de stad, niet in beeld bekeken):** 46.227 van de ongeveer 150.000 waarnemingen stonden op de weg, nu geen enkele. Een nieuw `wegvlak.js` kent naast de rijbaan ook de asfaltvlek van een kruispunt. Duiven, katten, koeien, schapen en ganzen kiezen alleen open grond; een dier dat er toch terechtkomt verdwijnt. `wildlife_road_test`.
- **Bomen op de band of in de rijbaan (#324, #334; Kwinkenplein door Claude in beeld bekeken, niet door een mens):** 443 van de 17.529 bomen van de stad stonden op de band of binnen de halve breedte van een rijbaan; ze worden bij het laden (en in de kaartbouw) 0,7 m buiten de rand gezet (mediaan 0,5 m verschoven, hoogstens 1,05 m), 22 zonder plek verdwijnen. `treeclear_test`. De heggen van de Prinsentuin en het Martinikerkhof liepen in de metingen en in beeld niet over de weg (134 heginstanties uit de echte scene, de dichtstbijzijnde 3 m van een rijbaan): daar is niets aan veranderd.
- **Grote Markt (#327; de fietsmarkering en de kermis door Claude in beeld bekeken na de fix, de sloot niet gevonden):** de kraampjes en de pootjes van het reuzenrad van de kermis hadden altijd een botsvlak, ook overdag als ze er niet staan: onzichtbare obstakels. Ze zijn nu alleen vast als de kermis er staat (`kermis_solid_test`). De fietsroute-markering over het plein liep door alle terrassen en door de botsautotent; ze slaat nu stukken binnen 9 m van een horecaplek en de tent over (`marktfiets_test`). Water of een gat op de markt bestaat in de tegels niet (geen enkel punt van `waterAt` op 330 x 360 m rond het plein), en een auto die op volle snelheid de tent in rijdt, stopt tegen de rand: de sloot uit de melding is niet na te bouwen.
- **Slagboom- en seinpalen van beweegbare bruggen staan niet meer op een andere rijbaan (#325; Europaweg door Claude in beeld bekeken, de Pleiadenbrug zelf niet):** van de 156 palen bij de 39 beweegbare bruggen van de stad stonden er 15 op een naastliggende rijbaan of een zijweg; ze schuiven nu naar buiten en langs de oprit, of naar de andere kant van het dek (de arm sluit dan van die kant). `bridge_posts_test`. De Pleiadenbrug is in de tegels geen beweegbare brug (in OSM wel: `bridge:movable=bascule`), en bij het dek zijn in beeld alleen een brugwachtershuisje, een ronde toren en fietsen te zien: de slagboom uit de melding is niet gereproduceerd.
- **Missie 3, Het Loket (#335; de doelen met `missiongoals_audit` en `akte1_doelen_test` gecontroleerd, de route door Claude in beeld bekeken):** de rij en de loketten stonden rond het Goudkantoor, een restaurant. Ze staan nu bij het Stadhuis aan de Grote Markt, een echt kantoor; de tekst zegt dat de rij buiten staat.

## [0.38.0] - 2026-10-20

### Nieuw
- **Android-testversie met touch (nog niet op een echt toestel getest, #227, #96):** een debug-APK bouwt met `cd android && npm run build` en draait op een Android-emulator, met aanraking gespeeld: nieuw spel, de opening overslaan, camera, lopen, instappen en rijden, het pauzemenu en opslaan en laden na een herstart van de app. Tijdens een cutscene staat er één knop **Overslaan** (vasthouden); overslaan met aanraking werkte eerder helemaal niet. Sturen en gas tegelijk met aanraking werkte ook niet (een auto stond stil zodra je stuurde); dat is hersteld. De toetsenhints liggen niet meer onder de rechter duim, de app bewaart je spelstand zodra hij naar de achtergrond gaat. Voor een telefoon met weinig geheugen of kernen is er een lichter profiel (`telefoonZwak`). De stuntmissie M01 is met touch gestart en bereden maar niet uitgespeeld; geluid is niet beluisterd; zie `docs/ANDROID.md`.
### Verbeterd
- **De stad komt nu uit dezelfde kaartbron en bouwer als de rest van de provincie (#90, #76; in beeld vergeleken met de oude stad op 67 plekken bij dag en nacht door Claude, niet door de eigenaar):** gebouwen, wegen, spoor, water, groen en bomen van Groningen komen uit de OSM-tegelbouw met dezelfde hoogteprofielen, kruispunten en rijstroken als voorheen; alleen de handgemaakte plekken (Martinitoren, Academiegebouw, Paddepoel, Museum, Euroborg, flat) staan nog in een kleine handlaag (`game/stad.json`, 0,2 MB in plaats van 17 MB). Je merkt het aan: gebouwen met de echte hoogte en daken uit 3D BAG waar de oude kaart een kale doos had, iets meer voetpaden en wegen aan de rand van de stad, meer bomen en een vol kerkhof, perronkappen en het glazen dak van Paddepoel (zoals vroeger), en het Hoofdstation-startpunt blijft bij het stationsgebouw. De binnenvaart (rondvaart, Elf Bruggenrace, skûtsje-sprint) vaart nog dezelfde Diepenring. De oude stadskaart en de Python-keten zijn uit de repo gehaald (ruim 60 MB minder).
- **Overkappingen terug in de stad (#90, in de wereldbouw gemeten, nog niet in beeld bekeken):** de stad uit de OSM-tegelbouw verloor 63 van de 65 open daken en overkappingen: de perronkappen van Groningen Europapark en Noord, de glazen straat boven winkelcentrum Paddepoel, marktdaken en het benzinestation. De stadsbouw las alleen de gebouwen uit de tegels en niet de overkappingen. Ze komen nu terug (75 tegenover 65 in de oude stad; 63 van de 65 oude plekken zitten erin, twee op het Hoofdstation hebben een iets andere vorm).
- **Kerkhofbomen terug (#90, in de wereldbouw gemeten, nog niet in beeld bekeken):** de kerkhoven in de stad hadden 2,4 bomen per hectare en hebben er nu weer 21,5 (oude stad 22,6), met open plekken. De tegelbouw vult nu naast bossen ook kerkhoven (18 m tussen de bomen), ook in de provincie na een nieuwe bouw. Parken en bossen waren al gelijk of voller dan in de oude stad (bossen 105,6 tegenover 106,0 bomen per hectare).
- **Nieuwe voorinstelling Vlot, de 60 fps-stand (#246, nog niet in beeld bekeken):** Hoog met een korte zichtafstand (150 m, geen verre gebouwen, terrein en platteland): in de stad ongeveer 400 aanroepen per frame minder en 3 tot 4 ms minder CPU-tijd (-16% staand, -13% lopend, alle zes de meetvensters sneller, tegen heel ver). Je kiest het bij Instellingen › Beeld › Voorinstelling; het kaartje op het titelscherm stelt het voor als je computer net niet op 60 beelden per seconde komt (17,5 tot 22 ms per beeld). De standaard (Hoog met ver) is bijna even zwaar als heel ver.
- **Snel reizen (auto op de A7, heli, trein) hapert veel minder (#247, nog niet in beeld bekeken):** de minimap tekent bij uitgezoomde schalen gebouwen, groen en water per kleur in één pad en vraagt de kaart minder vaak (in de heli 18% van de rekentijd, nu ruim de helft minder); een nieuw gebouw of een samengevoegd blok gebouwen wordt pas getekend als zijn shaders klaar zijn, en andere dingen waarvan de shader nog niet klaar is wachten een paar beelden in plaats van het spel 0,3 tot 1 seconde stil te zetten (op de A7 3 stallen van 335 tot 406 ms en een beeld van 2,1 s weg); personen verder dan 90 m krijgen boven 12 m/s geen model meer; en de geometrie-worker is er twee: wegen en oevers apart van props en terrein, zodat die niet 9 tot 13 s wachten op het opstarten van het wegennet. Gemeten met de route A7 en een heli langs het spoor: beelden boven 100 ms op het spoor 21 tot 114 voor, 3 tot 52 na; gemiddeld 67 tot 89 ms voor, 35 tot 62 ms na (de machine was niet leeg, de runs verschillen 20 tot 40%).
- **Missiemarkers, doeltekst en menurust (#115, #293, #92; in Electron bekeken):** overdag is de lichtkolom een normaal gemengde, donkerdere kolom die op de lichte lucht zichtbaar blijft (op 120 m verdween hij), en hij wordt tot 14 keer breder met de afstand (op 400 m was hij een haar); getest in de polder op 30, 120 en 400 m, dag, nacht en regen. De doeltekst in de onderste HUD-regel mag op drie regels en het blok laat de straatnaam vrij (op 1280x720 werd hij afgekapt). In Menurust (DESIGN_SYSTEM.md) staan meetbare criteria; 21 menuschermen zijn gemeten en voldoen. De QA-scripts sweep en province_shots wachten tot het titelmenu opent en drukken door tot het weg is.
- **Doeltekst in het HUD op twee regels (#293, door een bot gespeeld op 1280x720, nog niet door een mens bekeken):** op 720p werd bijna elk doel afgekapt met een puntje ('Stap in de auto: de pinautomaat ligt a…'); het label mag nu twee regels vullen voor de ellipsis komt.
- **Eén disclaimer in het Over-scherm (#72, nog niet in beeld bekeken):** de tekst is zorgvuldiger geformuleerd en gelijk aan README en NOTICE; de aftiteling zegt nu alleen "Fanparodie: alles verzonnen".
- **Minder tekenaanroepen in stad en dorp (nog niet door een mens in beeld bekeken, #246):** wolken, blobschaduwen onder mensen, auto's en dieren, de sierdoppen op de wielen en de oevers van het water worden samengevoegd of geinstanced; verborgen groepen doen niet mee aan de matrixberekening en de shaderwarm-scan loopt na twee stille rondes op een tiende van de snelheid. Samen 10 tot 16 procent minder tekenaanroepen (water in de straatstand 175 en 181 naar 61 en 59); een frametijdwinst is niet aangetoond en de 60 fps te voet in de stad is niet gehaald. Zie docs/PERF-METING-2026-10-19.md.
- **Zwakke computers (gesimuleerd, niet op echte hardware, #56):** de automatische kwaliteit negeerde frames van meer dan 250 ms, waardoor een machine die maar 3 beelden per seconde haalde nooit terugschakelde; dat is rechtgezet en er is een extra stand (cpuniveau 3: kortste zicht en detailring van 100 m, schaduwkaart een frame op vier, dunnere stad). Onder 4x CPU-throttling met Hoog: 2,3 naar 3,3 fps en 446 naar 283 tekenaanroepen; speelbaar is het daar niet. Zonder throttle haalt Laag op 720p ongeveer 30 fps. Cijfers en reden in docs/PRESTATIES-ZWAK.md.
- **Meldingen liggen niet meer over elkaar (#292, #294; in Electron bekeken op 720p en 1080p):** de grote wijkkaart wacht onder de resultaatkaart, het keuzepaneel en de duelbalk en deelt zijn plek met de personagenaam; hij staat rechts van de minimap. Een geheimpje (prestatie) staat boven de minimap in plaats van erover. Het keuzepaneel valt niet meer over de missiekaart linksboven en de klok. De spel-HUD van een minigame begint op smalle schermen rechts van de uitlegkaart. Gemeten: geen overlappende vlakken bij carillon, discgolf, hengelen, pannenkoek, zwembad en klimtoren. Nog niet gezien: heli-ballonjacht en een echte missie (M09 tot M23). De doeltekst mag op twee regels (#293) en het QA-script drukt Enter tot het titelscherm weg is (#290).
- **Kleine tekst op het telefoonscherm, de kraakkaart en de heist-notitie is iets groter (12 px, voor het kleine scherm van de een handheld; nog niet in beeld bekeken en niet op een echte Deck, Refs #64).**
- **Stad te voet: 2 tot 3 ms minder CPU-tijd per frame, de 60 fps zijn niet gehaald (#246, beeld-gelijk bedoeld, niet door een mens in beeld bekeken):** de schaduwpas liep door alle ~9000 knopen van de scene; groepen zonder schaduwwerper (terrein, losse wegen, verre LOD) en mensen, voertuigen en dieren buiten het schaduwbereik doen daar niet meer aan mee. Actoren en gebouwen, wegen en water buiten beeld blijven uit de hoofdpas, de schaduwkaart wordt op een rustige straat om het andere frame bijgewerkt (de schaduw van iets dat beweegt loopt dan een frame achter), de wielen van voertuigen buiten beeld krijgen geen dubbele matrixupdate, terreintegels worden per twee bij twee samengevoegd en `syncBuildings`, de verre LOD en de voertuig-gebouwbotsingen doen in rust niets of minder. Gemeten op de echte videokaart met varianten die in één proces afwisselen (16 vensters van 4 s; CPU-tijd van de hoofdthread per frame): alles aan tegen alles uit 31,4 tegen 33,7 ms staand en 36,6 tegen 40,4 ms lopend (mediaan van het verschil per paar 3,5 en 3,4 ms, 9 tot 10%); vijf van zulke runs geven 1,2 tot 3,6 ms. Matrixwandelingen per frame -21% staand en -34% lopend, frustumtests -20%. Controle dat niets dat zichtbaar is wordt weggelaten: 0 missers in 431.662 controles van afgekapte actoren en groepen en 11,9 miljoen controles van groepen buiten de schaduwpas. Machine niet leeg tijdens het meten, dus op een rustige pc is de winst ongeveer 1,5 tot 2 ms. Tellers en tabellen: `docs/PERF-METING-2026-10-19.md` Vervolg 7; `?perfoff=<stap>` zet een stap uit voor een A/B.
- **Alle kaarticons opnieuw ontworpen (#180, #92; in Electron bekeken op minimap en grote kaart in stad, dorp en Ommeland, dag en nacht, niet door de eigenaar):** elke plek is een badge met een eigen vorm per soort naast de kleur (zorg een rode cirkel, politie een blauw schild, garage een zeshoek, station een paarse afgeronde balk, bijbaan een ruit, winkel een roze vierkant, activiteit een groene cirkel), een groter symbool in crème of donker, een lichtere rand, een zachte schaduw en een dunne lichte lijn voor contrast op elke ondergrond. Jij bent een groene pijl met gloed en lichte rand. Zeldzame soorten komen zacht in beeld bij het inzoomen. Een plek kan aanwezig, ontdekt of vergrendeld zijn (nog nergens aangesloten). `scripts/ui/kaarticons_scenes.js` maakt het iconenblad en de kaartbeelden.
- **Shift+klik op de kaart verplaatst je weer (#180, nog niet in beeld bekeken):** op de grote kaart en de provinciekaart zet shift+klik je op begaanbare grond bij die plek, met je voertuig mee en met dezelfde bewakers als de cheat Overal en nergens (niet tijdens een missie of filmpje, niet met de politie achter je aan, niet op het water). Uit te zetten onder Instellingen › Interface; een regel staat in Hulp.

### Opgelost
- **Suikerbieten naar de fabriek mislukte meteen (#337, door een bot gespeeld, niet door een mens):** de plek lag buiten de geladen wegen, de vrachtwagen stond 100 m weg en de baan eindigde met 'je liet je voertuig staan'. Zonder weg bij de plek start het baantje niet meer half, en de plek verplaatst zich naar de weg zodra die geladen is.
- **Verkeer op kruispunten in dorpen en gehuchten (nog niet in beeld bekeken):** wegen die met een provinciegebied meekomen kenden geen kruispuntregels voor het verkeer (afslaan, voorrang, route); die doen nu mee. Auto's die elkaar op een kruising kruisen worden uit elkaar geduwd in plaats van in elkaar te blijven staan. In een headless simulatie bij Wildeplaats gaan 70 in plaats van 32 auto's door het kruispunt en blijft overlap alleen kortdurend bestaan (#265).
- **Samen spelen: een gast die het spel verlaat meldt zich nu af (#310):** de gastheer houdt de plek van Tessa niet meer vast en toont geen wachtscherm meer na een bewuste stop; bij opnieuw aansluiten krijgt de gast zijn plek terug. Alleen lokaal getest.
- **Samen spelen met kamercode: de uitnodiging verloopt niet meer na 30 seconden (#313):** de gastheer wacht nu tot 15 minuten op een medespeler; de verbindingstijd telt pas als de vriend antwoordt. In Electron getest met een lokale nep-tracker op één computer, niet met de openbare brokers en niet over internet.
- **Samen spelen: het wachtscherm onthoudt de code van wie het spel opende (#95)** en het partnerlabel ligt niet meer over het pauzemenu (#308). Alleen lokaal getest.
- **Stad uit de OSM-bouw: wegen en bruggen hersteld naar de oude stad (#90, in de wereldbouw en met de audits gemeten, nog niet in beeld bekeken):** de N46-afrit bij de Kluiverboom heeft geen dal meer in het wegdek waar auto's op 50 km/u sprongen; de oprit op de wal van een grachtbrug is geen tweede brugdek meer naast het echte dek (dubbele bruggen 4 naar 1, z-fight-kandidaten 12 naar 6); een fietsbrug over de ring ligt echt boven de ring in plaats van op straatniveau (Beneluxweg bij de Kardingerweg: de ring blijft vlak, beide bruggen op 5,6 m, waar de oude kaart de ring 5,6 m liet zakken zonder tunnel in OSM); de vangrail van een afrit onder een viaduct houdt het verkeer op het viaduct niet meer tegen; de Rijstebrijgang is ook in de OSM-stad een steeg van 3,6 m met huizen op 1,9 m; eenrichtingsstraten in stukken (Turfsingel, Schuitendiep) hebben weer één breedte; wegeinden die net naast een andere weg ophielden sluiten aan (gaten 30 naar 17); het station staat weer bij het stationsgebouw en de wegdekmenging bij de Atensheerd werkt weer. Eén haarspeld (Bekemaheerd) blijft een rit die van de rijbaan wordt geduwd: de oude kaart heeft hetzelfde als de rit 1 m langer is.
- **Binnenvaart kan weer door de stad (#90, in de bouw gemeten, nog niet in beeld bekeken):** met het water uit de OSM-bouw werden de Diepenring, de havens en de kanalen 'diep' in plaats van 'kanaal', waardoor een spits of kempenaar vanuit de binnenstad nergens kwam (84 cellen bereikbaar). Een kanaalpolygoon die uit meer packs komt lag meermaals over zichzelf en een lint van een kanaallijn nam hem zijn breedste cellen af; nu telt elke polygoon één keer, een lint dat geheel in een kanaal ligt hoort erbij, en de vaarwegen zijn weer klasse 4. Klasse-4-water in de stad 4,80 miljoen cellen (oude stad 4,80), het stuk van de binnenstad 2,48 miljoen (oud 2,45); `vaarnet.json`, `vaarnet_fixes.json` en `marinas.json` opnieuw gemaakt.
- **De Waddenzee, de Eems en de Dollard zijn open water in plaats van polder (#233; in Electron voor en na bekeken door Claude, niet door een mens):** buiten drie smalle zeestroken tekende de grond overal een polder (weiland met sloten) over de zee, de boot lag 2,3 m onder die grond en verdween: "je vaart op land". De zee is nu water rond de speler (de zeering uit de regio's, per kilometertegel, `seatiles.js`): open water tot de horizon, met de schepen erop.
- **Geen gespiegelde kadehuizen meer op open water (#231):** de nagebootste weerspiegeling van kadehuizen (bruine zuilen) lag over elk water; nu alleen nog in de grachten met kades. Een dubbel gemapt meer (twee keer dezelfde plas, bv. het Hoeksmeer) wordt één keer getekend.
- **Minder gebouwen in het water in de provincie (#297; nieuwe provinciebouw, in beeld bekeken door Claude, niet door een mens):** een huis in het water schuift tot 25 m naar de wal (was 12 m; niet over een weg of spoor), en een klein laag schuurtje dat nergens heen kan wordt een woonboot. Gebouwen in water (zonder echte woonboten): 36 naar 9 van 383.925.
- **Verre gebouwen zijn geen grijze platen meer (#259, #260):** de verre laag toont dezelfde begrensde hoogtes als het gebouw dichtbij, verre muren hebben overdag donkere ramen en platte daken hebben naden en tintverschil per vlak, zodat een grote hal in Eemshaven of een flat bij Delfzijl niet meer als een egaal grijs vlak in beeld staat. In beeld bekeken door de agent (sweep w04 en w19), niet door een mens.
- **Losse witte paal tussen de bomen op de Grote Markt (#266):** het was een berk met een spierwitte stam tussen de lindes en esdoorns; de berkenstam is nu grijsbruin. In de cutscene M08 bekeken met een tussenkleur, de definitieve tint niet opnieuw gerenderd.
- **Bijbanen die op elkaar stonden zijn weer te starten (#309, door een bot gespeeld, niet door een mens, nog niet in beeld bekeken):** acht regionale en stadsbanen (Balenrit, Bergingsdienst, Schoolbus, Melkrijder, Strandwacht, Nachttaxi, Live bij Radio Noordkust, Stille levering) stonden op één punt in de stad en alleen de eerste startte. Elke baan schuift nu naar een eigen wegpunt, en een regionale baan verhuist naar zijn streek zodra de tegels daar geladen zijn.
- **'Met de trein' bij een lange reis deed niets (#307, door een bot gespeeld, niet door een mens):** het reispaneel (T1 tot en met T4) sloot bij keuze 1 zonder reisscène of aankomst; de ride-functie kreeg haar argumenten in de verkeerde volgorde. De speler komt nu aan bij Meerijden (de scène zelf nog niet door een mens gezien).
- **M07 Al het vet van Grunn was niet te winnen (#288, door een bot gespeeld, niet door een mens):** de tankwagen vluchtte na 6 s terwijl hij 750 m van de start stond, dus de missie mislukte altijd met 'ontsnapt'. Hij wacht nu 6 s plus de rijtijd naar de 60-metercirkel.
- **Herstel na een val of arrestatie (nog niet in beeld bekeken):** je wordt niet meer naar een huisarts of politiebureau over de provinciegrens in Drenthe gestuurd (Paterswolde, De Punt), waar geen weg is voor je auto (#285). De Rijstebrijgang is een echte smalle steeg (3,6 m) met huizen op 1,9 m van het midden (#284).
- **De beweegbare bruggen van de provincie werken nu (#235, #184; in Electron bekeken door Claude, niet door een mens):** alleen de bruggen van de stad werden aangemaakt; de 293 beweegbare bruggen buiten de stad (draai-, hef-, ophaal- en klapbruggen) kwamen met de tegels binnen maar openden nooit, hadden geen slagbomen of bootseinen en lieten geen boot door. Nu komen ze mee met de tegels en gaan ze weer weg als de tegel verdwijnt. Gezien: twee hefbruggen in de stad (het dek omhoog, een binnenvaartschip eronderdoor), de klapbrug bij de Meerweg met een boot eronderdoor en de draaibrug bij Hoofdstraat. De bootseinpalen staan op meer plekken op de oever: nog 8 van 654 op een andere weg (was 140), 15 in het water (was 56).
- **Minder gebouwen in het water in de provincie (#297; werkt pas na een nieuwe provinciebouw, niet in beeld bekeken):** de bouw schuift een huis dat in het water staat nu maximaal 25 m naar de wal (was 12 m; voorbij 12 m niet op een weg of spoor), en een klein laag schuurtje dat nergens heen kan en geheel in het water staat (de jachthaven bij 9900,8770 heeft er 38) wordt een woonboot die op het water ligt. Op de gebouwde tegels van 20 oktober scheelt dat 69 gebouwen in water naar 10; de audit telde 240 omdat de echte woonboten meetelden, die zijn nu uitgesloten (`house_water_audit_test`: 36 echte, grens 0,015 %).
- **Prestaties: geen onbereikbare missie-prestaties meer (#187, nog niet in beeld bekeken):** de medailles en prestaties van de vijf missies die het verhaal niet meer speelt (Berend, Chaos, Noorderzon, Ringweg, Rondvaart) tellen niet meer mee in het totaal en staan niet meer in het overzicht, tenzij je ze in een oudere spelvoortgang al had verdiend. Daardoor is 100% weer haalbaar.
- **Samen spelen: het wachtscherm bij wegvallen pauzeert nu echt (#304):** het scherm "Verbinding weg" stond er wel, maar het spel liep door omdat een andere vlag de pauze steeds terugzette. Nu pauzeert het spel voor de gastheer en de gast zolang het scherm openstaat, en het scherm sluit zodra de verbinding terug is, ook bij een gast (#281). Alleen lokaal getest met Electron-instanties op één computer.
- **Samen spelen: een gast speelt weer in zijn eigen spel na een stop van wie het spel opende of een afwijzing (#305):** daarvoor bleef hij in de gastrol hangen (stilstaande wereld, zijn spel werd niet meer bewaard). Een beloning komt niet meer dubbel in zijn savegame (#278). Alleen lokaal getest.
- **Samen spelen: een gast die als passagier meerijdt ziet zijn auto rijden (#287):** de snapshot stuurde de oude plek van de passagier, waardoor de camera van de gast bleef staan terwijl de auto wegreed. Alleen lokaal getest.
- **Samen spelen: betere verbindingen (#272, #274, #275, #276):** een gast mist niet meer soms een medespeler door een verouderde lijst; een gast bij een volle sessie of een gesloten verbinding krijgt een Nederlandse melding in plaats van eindeloos "verbinden"; een dode verbinding houdt de plek van een terugkerende gast niet meer bezet; en de gastheer hervat een gast die van wie het spel opende nog bleef horen maar zelf niet merkte dat de verbinding weg was. Getest met een nepnetwerk (vertraging en verlies) en echte TCP-verbindingen op één computer, niet met twee echte computers.
- **Samen spelen: de wachtkamer is opgemaakt (#277, in beeld bekeken op de gastheer):** knoppen in de menustijl met ruimte ertussen, kop en code in een kader.
- **Beweegbare bruggen bleven open staan of gingen steeds open en dicht (#235, #154; in Electron beeld voor beeld bekeken door Claude, niet door een mens):** een binnenvaartschip dat stilligt bij de brug telde als een boot die wacht, dus de Herebrug, de Europaweg en de Eltjo Ruggeweg gingen open en bleven open (het dek was weg, het verkeer stond stil). Nu laat een brug een schip los dat 20 seconden stilligt, een schip dat erdoor is en daarna stilligt roept hem niet opnieuw, een schip dat een haar achteruit drijft telt niet als teruggedraaid, en een brug blijft nooit langer dan 90 seconden open. In dezelfde ronde bleven 3 van 6 beweegbare bruggen open; nu sluiten alle 5 die ik opnieuw draaide (`bridge_auto_test`, 29 controles).
- **Voetpaden naast een beweegbare brug gaan mee open (#235):** bij de Herebrug, de Westerhaven, het Damsterdiep en de Sint-Petersburgweg (zes paden in de stad) bleef het voetpad of fietspad naast het wegdek dicht liggen terwijl de brug openging (OpenStreetMap markeert alleen het wegdek). Een parallel pad binnen 12 m neemt nu de bewegingssoort van het wegdek over, ook in de geometrie-worker, zodat er geen vast dekplaatje onder het open blad blijft.
- **Geen dubbele figuren meer in de slotscène van M08 (#264, door Claude in een beeldrun bekeken, niet door een mens):** tijdens een scène met eigen cast blijven de echte spelers verborgen; bij M08 stonden twee Tammo's en twee Tessa's naast Oma Trijntje.
- **Sprong naar een verhaalstap (dev-cheat) landt op een ruime plek (#261, #267, door Claude in een beeldrun bekeken, niet door een mens):** de landingsplek is vrij van gebouwen en water in een ring van 4 m, een lopende cinematic stopt, de tegels worden ruim geladen en bij een verre sprong staat het laadscherm over de wereld tot de straten er zijn.
- **Minder verkeersknopen in gehuchten (#265, door Claude in een beeldrun bekeken, niet door een mens):** het aantal auto's om je heen volgt nu de lengte weg in de buurt; bij Wildeplaats stonden dertig auto's op één kruising en reden ze door elkaar. In de stad blijft het aantal gelijk.
- **Eemshaven: geen blinde grijze plaat meer (#260, door Claude in een beeldrun bekeken, niet door een mens):** de grote dakplaat is een zonnepanelendak met palen eronder, een groot bouwterrein is een zandvlakte met containers, hopen zand en lampen, en grote platte daken hebben daklichten, naden en meer luchtunits.
- **Cutscenes: de camera zit niet meer in de auto (#263, door Claude in een beeldrun bekeken, niet door een mens):** in M22.4 (en M22.2, M02.intro en M01.intro) stond de camera in de Escapade of de bakkie; een rode band en een blauwe ruit liepen dwars door het beeld.
- **Verre kerken en molens vervagen mee in regen en mist (#259, door Claude in een beeldrun bekeken, niet door een mens):** bij Delfzijl hingen losse grijze vormen in de lucht; de horizonlaag van torens en molens neemt nu de nevel van het weer over.
- **Groene stroken over open water op de tegelranden zijn weg (nog niet in beeld bekeken, #185):** een groenvlak dat bij het knippen van de wereld op een tegelrand helemaal in het water van die tegel viel, werd nog getekend als een groene streep over het water (21 plekken in de provincie, zoals bij de Lindt en de Oude AE). De wereldbouw laat die stukjes nu weg; de placement-audit controleert het. Alleen zichtbaar na een nieuwe stage.
- **De testsuite is weer betrouwbaar (geen speleffect):** een timer in de overlay-laag hield testprocessen open, waardoor zes tests een tijdslimiet kregen; de spraakdekking, de prestatiebestanden voor de winkel, de vaarnet-gaten, de stoelaudit en enkele verouderde wereldtests zijn gerepareerd.
- **Der Aa-kerk van binnen stond verkeerd om (nog niet in beeld bekeken, #22):** de torenhal lag aan de oostkant, terwijl de toren in de kaartdata aan de westkant staat. Torenhal en koor, de portalen en de kansel zijn gespiegeld; `interieurs_test` controleert nu dat de torenhal bij de echte toren ligt (1045 checks).

### Nieuw
- **Samen spelen: de gast ziet filmpjes, ondertitels, keuzes en voetgangers van wie het spel opende (#279, #280):** bij een filmpje van wie het spel opende verschijnen zwarte balken en de tekst "De gastheer kijkt een filmpje. Je wacht even.", met de regel die iemand zegt en de opties van een keuze (de gastheer beslist); ook een pauze van wie het spel opende wordt gemeld. Tot 20 voetgangers en agenten dicht bij de spelers zijn te zien als eenvoudige poppetjes. Een gast kan nog alleen lopen en rennen (#291). Het scherm van de gast is nog niet in beeld bekeken.
- **Testbank voor samen spelen (#95):** `scripts/coop/testbank.mjs` met suites voor vier spelers op een slecht netwerk, de kamercode-route met een lokale nep-tracker, de spelbot als gastheer en aanraakbediening, plus `coop_scenarios_test` en `coop_tcp_test` zonder Electron (zie docs/COOP-TESTBANK.md). Alleen lokaal; geen twee echte computers, NAT, UPnP of echte brokers.
- **Samen spelen staat nu in het hoofdmenu en het pauzemenu (#95):** zonder speciale vlag. Kies "Samen spelen" in het hoofdmenu: het spel start zoals altijd (Doorgaan, of een nieuw spel) en de wachtkamer staat open om iemand uit te nodigen (kamercode of IP-adres met poort, tot 4 spelers; jij bent Tammo, de eerste gast Tessa) of aan te sluiten. Voor het versturen van een signaal of het gebruik van een openbare STUN-server vraagt het spel eerst toestemming. Valt iemand weg, dan pauzeert het spel met een wachtscherm. Nog niet getest met twee echte computers.
- **Dierenregister, dierenboek en dierenhoek (nog niet in beeld bekeken):** elk dier (koe, schaap, paard, gans, eend, zwaan, meeuw, reiger, vis, zeehond, duif, kat, hond) heeft één definitie met model, streek, biotoop en tijd van de dag. Een dier dat je van dichtbij ziet, komt in je dierenboek (prestatie Dierenvriend). In de dierenhoek van de Avondwinkel adopteer je huisdieren en vee, en verzorg, train of rust je ze uit; zeehond, reiger, zwaan en meeuw zijn niet te koop. De duif en de kat in de cutscenes hebben nu dezelfde modellen als in de wereld. Het bezit staat los van je save (gde-dieren-v1); de dieren lopen nog niet zichtbaar bij je thuis rond. (Refs #193)
- **Roeicoach zoekt ruimer (nog niet in beeld bekeken):** als er geen rustige weg binnen 22 m langs de acht ligt, zoekt de coach tot 45 m. (Refs #28)
- **Interceptors bij de politie (nog niet in beeld bekeken):** vanaf drie sterren is elke derde patrouillewagen een interceptor met een sterkere motor (12% sneller). (Refs #204)
- **Voertuigregister (nog niet in beeld bekeken):** alle voertuigmodellen staan nu in één register (`vehicleregister.js`) met hoe ze te koop zijn, te upgraden, te spawnen en in cutscenes mogen. Nieuw: de Ommelander Trekker is te koop bij Ome Harm, zeilboten hebben upgrades (diep roer, zeillier) en het verkeer verandert met de tijd van de dag: 's nachts meer taxi's en opgevoerde auto's, overdag meer bestelbussen en vrachtwagens, 's avonds meer bezorgbussen. Jelles limo, de bakkie en de aanhanger in de colonne en de sloep van Wiebe gebruiken nu de gewone modellen.
- **Tv verplaatsen in de flat (nog niet in beeld bekeken, #206):** de Kiekkast kan via de pc (Flat inrichten) naar drie plekken aan de noordmuur van de woonkamer; het zitpunt en de plek vanwaar je kijkt gaan mee. Bank en bedden blijven op hun plek.
- **Wolken aan de hemel (nog niet in beeld bekeken, #194, #195):** bij helder weer hangen een paar losse wolkjes, bij bewolkt weer vult de lucht zich, bij onweer wordt de laag grijs en trekt sneller. 's Nachts zijn de wolken donker en doorzichtig, zodat sterren en maan zichtbaar blijven.
- **Fotomodus (nog niet in beeld bekeken, #199):** kantelen met Q en E en scherptediepte met Z en X (zachte randen, scherp in het midden); beide staan ook op de opgeslagen foto.
- **Opgeslagen spellen hernoemen met een controller (nog niet in beeld bekeken, #208):** in het hernoemscherm staan snelle namen die je met de richtingen en A kiest.
- **Bushalte met reizigers (nog niet in beeld bekeken, #225):** bij een halte van de buslijn lopen wachtende reizigers naar de deur en stappen in, en wie uitstapt komt uit de deur en loopt de stoep op. Alleen beeld; de telling van reizigers is ongewijzigd.
- **Interieur per voertuigklasse (nog niet in beeld bekeken, #51):** in de Binnenin-camera hebben sportauto, taxi (taxameter), politie (portofoon, laptophouder, tussenschot), ambulance, bestelwagen, vrachtwagen (groot stuur, slaapbank) en bus (groot plat stuur, kaartjesautomaat) een eigen inrichting.
- **Schade (nog niet in beeld bekeken, #205):** sierdoppen en uitlaat zijn losse delen van het model en verdwijnen bij een klap; een scheve motorkap met flinke deuken laat de motor al eerder roken.
- **Stoppie op de fiets (nog niet in beeld bekeken, #207):** Ctrl vasthouden en remmen tilt het achterwiel een beetje op; het zakt vanzelf terug.
- **Het vertrekbord volgt de echte treinen (nog niet in beeld bekeken, #198):** de tijden op het stationsbord en de omroep komen nu uit de treinen die je ziet rijden (aankomst uit afstand en snelheid, oponthoud per halte, keren aan het eindstation), omgerekend naar de spelklok. Het rooster blijft de terugval als er geen trein op de lijn rijdt. Alleen de logica is getest (`dienstregeling_test`, `stationlife_test`); in het spel niet bekeken.
- **Pakhuizen in de havens (nog niet in beeld bekeken, #164):** gebouwen met pakhuis, loods of haven in de naam (en een passende grootte) krijgen een langgerekte baksteenhal onder een zadeldak met een hijsbalk en laaddeuren boven elkaar. Alleen getest op synthetische gebouwen (`landmark_everyday_test`), nog niet op de echte tegels.
- **Parkaankleding (nog niet in beeld bekeken, #23):** het Noorderplantsoen (14 banken) en de Prinsentuin (5) krijgen banken met het gezicht naar het midden en hier en daar een prullenbak (`parkplekken.js`, test groen; `streetlife_test` 92/92).
- **Voetgangers die wegtrekken blijven bestaan (nog niet in beeld bekeken, #18):** wie uit beeld wordt weggehaald, blijft als getal per cel in de abstracte laag (`AbstractPool`); komt je terug in de buurt, dan verschijnen die mensen weer in hun eigen cel. Niet getest in het spel, alleen `simlagen_test` en een syntaxcheck.
- **Elke profielstad heeft nu een garage, schuilplaats, bijbaanbord en racebord (nog niet in beeld bekeken, #67):** in Delfzijl, Appingedam, Veendam, Winschoten, Hoogezand-Sappemeer, Leek, Uithuizen, Stadskanaal, Zoutkamp en Winsum staan in het centrum borden met verzonnen namen die iets zeggen als je erlangs loopt. Het zijn borden met een tekst; de bijbaan en race zelf zijn er nog niet.
- **Koplampen bij regen en mist (nog niet in beeld bekeken, #19):** auto's zetten overdag hun lampen aan bij regen of dichte mist, met een zachte overgang (`weerlook.koplampenFactor`, test groen).
- **Samen spelen volgt de stappen van wie het spel opende (#95):** een gast ziet welke opdracht de gastheer speelt en elke volgende stap als melding. Keuzes in gesprekken worden nog niet doorgegeven. Alleen met tests in het geheugen en twee tot drie Electron-instanties op één computer getest.
- **Samen spelen: gedeelde speelklok en desync-controle (#95):** de tijd van de dag van een gast volgt die van de host, en de host controleert om de paar seconden of de gast hetzelfde ziet (verhaalstap, opdracht, wanted, spelers); bij een afwijking vraagt de gast zijn toestand opnieuw. Alleen met pure tests en in-memory getest, nog niet getest met twee echte computers of met een telefoon.
- **Spelbot (#186, #255):** `--speed=N` speelt tot 8 spelstappen per beeld; de minigame-ronde stopt zelf op de echte-tijdbegroting en bij een vastgelopen speltijd, en bewaart bij een onderbreking de uitvoer (`uitvoer.log`, `result.json` met de lijst minigames).
- **Rottum en Schiermonnikoog als randen (nog niet in beeld bekeken, #6):** de kustketens rond Rottumeroog en Rottumerplaat sturen je terug met een bord "verboden natuur" en zeehonden op de plaat; rond Schiermonnikoog vaart de veerboot dwars voor je langs. Alleen getest op de logica (`randaudit_test`), niet in het spel.
- **Streek Alleen trekkers (nog niet in beeld bekeken, #61):** geen fietsen of brommers meer, de auto's die overblijven zijn grote, groene en rode bakbeesten. Sterft net als de andere verkeerstreken in 45 s uit.
- **Eigenaar loopt terug naar zijn auto (nog niet in beeld bekeken):** laat je een gestolen auto achter, dan loopt de eigenaar die weer terugpakken als hij binnen 45 m staat en er niemand in zit. Staat de auto buiten beeld, dan rijdt hij weg. Een klap van een boze bestuurder klinkt nu ook. (Refs #49, #44)
- **Reigers, zeehonden en vissen (nog niet in beeld bekeken):** aan het water staat soms een reiger (vliegt weg als je dichtbij komt), in de kustwateren liggen zeehonden (duiken weg) en in grachten en sloten zwemmen vissen onder het oppervlak (schieten weg). Koeien en schapen stappen opzij voor jou en voor voertuigen. Reiger, zeehond en vis hebben een eigen geluid. Aantallen volgen de streek en de kwaliteit. (Refs #193)
- **Bijbanen buiten de stad starten altijd (nog niet in beeld bekeken):** als er bij het hart van de streek nog geen weg is geladen (strandwacht, balenrit, melkrit, bergingsdienst), zoekt de baan eerst ruimer en valt dan terug op de dichtstbijzijnde weg in de stad, zodat het voertuig er altijd staat. (Refs #192)
- **Tuning werkt door (nog niet in beeld bekeken):** een heldere koplamp laat 's nachts verder en feller schijnen, een zachte stoel dempt de camera-schok bij een botsing, de onderdelen van de Escapade komen terug als ze verschijnt, en opvallende onderdelen (knalpijp) laten de politie je tot 40% langer zoeken. (Refs #196)
- **Zeilregatta met tegenstanders, omslaan en roeiritme (nog niet in beeld bekeken):** in de zeilregatta varen drie verzonnen zeilers mee (Wiebe, Marrit, Tjeerd) en je ziet je plaats in het bord en in de uitslag. Een zeilboot slaat om bij storm met een strak zeil dwars op de wind: even drijven, nat maar verder niets. De roeiboot vaart op ritme: tik W ongeveer elke seconde voor een hogere topsnelheid. (Refs #197)
- **Evenementen trekken voetgangers (nog niet in beeld bekeken):** bij een lopende kermis, markt, optocht of concert komen er groepjes voetgangers bij tot de drukte van dat evenement, buiten beeld gespawnd. (Refs #203)
- De radio draait nieuwe nummers eerst: een nummer met "nieuw": true in het muziekmanifest komt vaker langs tot het drie keer is gespeeld, en na het aanzetten van de radio begint een nog niet gehoord nieuw nummer. Instellen in één plek (NIEUW in musicpick.js). Nog niet gehoord.
- Vuurwerk klinkt nu als een echte bom: harde tik, dreun en knetterend glitter (gerenderd, drie varianten); de overwegbel is een staalslag met nagalm. Offline gecontroleerd op spectrum, niveau en duur; nog niet gehoord.
- Fietsen en scooters hebben kleine knipperlichtjes aan de stuuruiteinden (scooters ook achter) in plaats van grote blokken. Nog niet in beeld bekeken.
- Als iemand praat, worden motorgeluid en omgeving nu zachtjes gedempt (eerder alleen de nieuwe effecten). Nog niet gehoord.
- Het nieuws meldt een kermis in jouw buurt nu als eigen kop met de plaats. Nog niet in het spel gezien.
- Veertien opgevangen gesprekken van drie regels erbij, voor elke streek twee. Nog niet in het spel gezien.
- **Fierljep-duel in Bourtange (M20, nog niet in beeld bekeken, #218):** na de drie timingrondes maak je zelf de polsstoksprong over de gracht, met de zijcamera: een landing als je het duel won, een plons als je verloor.
- **Snelheids-FOV nu zichtbaar (#216):** het beeld werd pas wijder vanaf 70 m/s, terwijl auto's maximaal 33 m/s halen; nu loopt het van 12 tot 36 m/s (tot 8 graden). In het spel gemeten met de bot (+2,7 graden binnen een seconde); het afstellen van het gevoel zelf is niet gespeeld. Nieuwe instelling **Snelheidsgevoel** (Spel) zet dit en de korte botsvertraging uit; Beweging beperken zet het ook uit.
- **Duidelijker doel op de kaart (#93):** de kaartregels van M08, M16 en M24 noemen nu het doel van de missie.
- **Hulp bij schade (nog niet in beeld bekeken, #215):** de optie "minder schade" werkt nu ook bij kogels, klappen en valschade, niet alleen bij voertuigen.

### Opgelost
- **De hele 3D-wereld was zwart (#256, #257):** de wolkenlaag gooide elk frame een fout in `updateSunAndSky` (ontbrekende `world` en `L`), waardoor alleen de HUD in beeld stond. Opnieuw gezien: de wereld rendert weer (beeld van Delfzijl in de sweep).
- **Regenstrepen vlak bij de camera (#258):** streepjes die dichter dan vier meter bij de lens komen worden korter en dunner en verdwijnen op een meter; eerder werden het witte palen door het beeld. In beeld gezien bij drie regenplekken van de sweep, nog niet door een mens bekeken.
- **Sprong naar een verhaalstap (#261, #262):** de dev-sprong kiest een plek buiten gebouwen en water. Bij Zoutkamp (M16) staat de speler nu op de kade (in beeld gezien); bij M11 staat de camera nog tegen een muur (niet opgelost).

### Intern
- **Visuele sweep (`scripts/qa/sweep.mjs`):** willekeurige plekken, tijden, weersoorten en verhaalstappen met een vaste seed, minstens 150 beelden per ronde, automatische checks (zwart, leeg, NaN, textures, HUD buiten beeld of overlappend, speler in water of gebouw) en contactbladen (`scripts/qa/montage.mjs`). Zie docs/TESTEN.md. Alle beelden zijn alleen door een agent bekeken.
- **Overlays wachten op elkaar (#239, gezien in Electron op 1080p en 720p):** de plaatsnaam wacht nu ook onder de resultaatkaart, een keuzepaneel en een duelbalk; de personagenaam staat hoger en niet meer over de minimap of de straatnaam; een prestatie wacht in de rij tot de resultaatkaart weg is.
- **Duif en wandeling (#241, gezien):** een lopende wandeling stopt netjes zodra je de duif start (de wandeling meldde zich als 'niet actief', waardoor hij werd overgeslagen). De telefoonkaarten schuiven onder de duif-HUD in plaats van eroverheen.
- **Aanwijzingen (#92, #34):** de nog niet gevonden aanwijzingen staan als één regel ('12 nog te ontdekken') in plaats van twaalf keer '???'. In Electron bekeken: Aanwijzingen, Personages, Besturing met Controller, de Mislukt-kaart en de Dood- en Opgepakt-kaarten; de garage, prestaties en winkels (#170, drie typen) zagen er rustig uit. Nog niet gezien: touch, een echte controller en 4K.
- **Reisprompt:** Esc en B op de controller sluiten het paneel met de standaardkeuze (#92; nog niet met een echte controller geprobeerd).
- **Nagekeken, niets aangepast:** de resultaatkaart met lange waarden (#250), het richtingbord bij Winsum met een effen achterkant (#228) en het ene laadbalkje op het eerste laadscherm in Electron (#226) zijn in beeld bekeken en kloppen. De winkelinterieurs (#156) tonen nog steeds overal boekenkasten.

## [0.37.1] - 2026-10-19

### Nieuw
- **Twee zijmissies erbij, benchmark met de controller (nog niet gespeeld):** Cabaretgeluid bij de Schouwburg (een geluidswagen op drie hoeken, de portier noteert klachten bij te hard rijden) en Bernhards karretje (rustig naar twee bankjes rijden). De benchmark stopt ook met B of Start op de controller. (Refs #26, #159)
- **Cutscene-camera's netter (nog niet in beeld bekeken):** alle 25 bevindingen van de cutscene-audit zijn opgelost: geen camera meer in een personage of prop, de spreker is in beeld en personages lopen niet door elkaar. (Refs #136)
- **Cutscenes tonen echte voertuigen en dieren (deels in beeld bekeken):** auto's, bestelbus, bakkie, trekker, politieauto, fietsen, duif en kat komen nu uit dezelfde modellen als in de wereld in plaats van blokjes. De aanhanger (bestaat niet in het spel) is uit Even pinnen gehaald en de validatie weigert zo'n placeholder voortaan. (Refs #136)
- **Naamkaarten in de opening, spoor in de benchmark (nog niet in beeld bekeken):** Tessa en Tammo krijgen een naamkaart linksonder zodra ze in de keuken in beeld komen. De benchmarkroute heeft een nieuw shot langs het spoor met een eigen categorie in de resultaten. (Refs #159)
- **Verkeer en voetgangers rond de cutscene-camera (nog niet in beeld bekeken):** tijdens een cutscene vullen auto's, fietsers en voetgangers zich rond waar de camera kijkt, niet rond de verborgen speler. (Refs #157)
- **Sluizen-audit:** 
ode scripts/world/sluizen.mjs [--raster] [--write] [--strict]` controleert voor elke sluis dat het water aan beide kanten doorloopt (ook in het vaarnetraster) en schrijft `game/sluizen.json`; `scripts/sluizen_test.mjs` test de deuren per fase, de seinen, schutten in beide richtingen, een wachtrij en geen deadlock.
- **Sluizen werken (nog niet in beeld bekeken, #236):** elk van de 62 sluizen in de provincie heeft deuren die open en dicht gaan, seinlichten (rood, geel, groen) vóór de deur en een schutcyclus. Vaar je op een sluis aan, ligt je boot stil of toeter je, dan vraagt de boot de sluis; bij groen vaar je in, de deur sluit, het water gaat omhoog of omlaag (je boot gaat mee) en de andere deur gaat open. Boten van de computer doen mee en een deur sluit nooit op een boot. Bij Lauwersoog liep een onzichtbare muur dwars door de kolk van de Robbengatsluis (een lange waterrand telde als oever); die is weg. De kolk van de Robbengatsluis en twee kolken van het Reitdiep waren geen vaarwater voor grotere boten of ontbraken in de kaart; dat is gerepareerd.

### Intern
- **Spelbot, testpijplijn en prestaties (niet door een mens bekeken):** de spelbot speelt verder (akte 1 t/m 5 is nog niet achter elkaar gehaald), 
ode scripts/test_all.mjs` krijgt een coöp-stap, en een nieuwe test `scripts/storyallies_test.mjs` controleert de gevolgen van de M23-keuze. De 60 fps te voet in de stad is nog niet gehaald (45 tot 49 fps).
- **Vaarnettest:** `vaarnet_province_test` hield geen rekening met de gatenpatches die binnenvaartschepen sinds #234 nodig hebben; dat is rechtgezet (26 van 26 groen).

## [0.37.0] - 2026-10-19

### Nieuw
- **Het begin van het verhaal is herbouwd (nog niet gespeeld, wel door onafhankelijke lezers gecontroleerd):** opening en missies 1 t/m 6 hebben nu één doel per missie, een reden vóór de actie, minder personages tegelijk en kortere dialogen. Missies eindigen met het volgende doel.
- **Opnieuw proberen kost niet meer de hele missie (nog niet in beeld bekeken):** na falen begin je bij het laatste checkpoint, met een Opnieuw-knop die je met voertuig en metgezel bij de start zet. Uit je voertuig stappen is niet meteen mislukt: je krijgt een paar seconden om terug te gaan.
- **Hulp en toegankelijkheid (nog niet in beeld bekeken):** een Hulp-tab met meer tijd, minder schade en ruimere vliegpoorten, een aanbod na twee mislukkingen, een oefenronde, bewegingsreductie voor camerabeving en flitsen en nieuwe prestaties (Rookwolk, Raampje open).
- **Voertuigdeuren, motorkap en kofferbak (nog niet in beeld bekeken door een mens):** deuren gaan open bij in- en uitstappen, bussen hebben dubbele deuren, en bij schade raken deuren, kap en kofferbak beschadigd en gaan ze los, met rook en vuur bij zware schade. In de garage kun je ze laten repareren.
- **Autointerieur, lekke band en schade (nog niet in beeld bekeken door een mens):** dakhemel, stijlen en portierbekleding, een kleiner wiel bij een lekke band, deuken per zone, gebarsten glas en een zichtbaar wrak.
- **Zwemmen en klimmen uit het water, en je flat inrichten:** de speler zwemt en klimt uit het water, en in de flat zijn kast en bureau te verplaatsen naar vaste wandplekken.
- **Zeilregatta, evenementen en bijbanen (nog niet in beeld bekeken door een mens):** een regatta met tonnen, rondes en medailles met een windwijzer in beeld (Q en Z voor het zeil), zomerevenementen met kaartmarkers waarvoor de routeplanner afsluitingen mijdt, en de veerdienst, strandpost, kermisdraai en brugdienst als bijbaan.
- **Fotomodus met touchbesturing en een compacte indeling voor een telefoon liggend (nog niet op een echt toestel getest):** slepen kijkt, knijpen zoomt; de linkerknoppen staan naast de minimap en het pauzemenu is compacter.
- **Meer herkenbare plekken (nog niet in beeld bekeken door een mens):** perrons met lantaarns, bankjes en overkappingen, fabrieksschoorstenen, zendmasten met platform en schotel, monumenten met plein en paaltjes en parken met heggen, vijver en lantaarns.
- **Varen (nog niet in beeld bekeken door een mens):** een routepunt op water geeft nu een vaarroute via het vaarnet, binnenvaartschepen varen alleen op hoofdvaarwegen en havens, en het water ligt niet meer dubbel over elkaar.
- **Kaart:** het slotenlabyrint over zee en buiten de grens is weg. Op minimap en kaart staan de grenzen met Friesland, Drenthe en Duitsland, met de landnamen. De procedurele weide wordt alleen nog op provincieland getekend.
- **Sloten en weilandranden uit echte data (nog niet in beeld bekeken door een mens):** echte sloten, greppels en beken uit OSM staan in de tegels, onderbroken waar ze een weg of spoor kruisen; waar het spoor een hek knipt staat aan beide kanten een hekpoort; er staan geen hekken of vee meer op akkerland.
- **Geluid (nog niet gehoord):** sluisgeluiden, een geluid voor het einde van een minigame en harder gemaakte zwakke effecten (deur, motor, fietsbel, overweg, treinhoorn, vuurpijl, camera, alarm, melding). Alle samples worden bij de start voorgerenderd, zodat het eerste effect niet meer stil is.
- **De muziek die door ons zelf was gemaakt is weg:** de gesynthetiseerde nummers, het kermisorgel en het zendersignaal van Nachtstreek zijn verwijderd; de muziek van Gemini en alle geluidseffecten blijven staan.
- **Prestaties:** de provinciekaart vreet geen kwart van de hoofdthread meer (de minimap ververst maximaal elke 33 ms), de gebouw- en wegbatchers mogen 3 ms per frame samenvoegen (de ring ging ongeveer 20 % sneller) en wegen bij snel reizen laden eerst wat voor je ligt. Te voet in de stad haalt een sterke pc nu ongeveer 47 tot 49 fps; dat is nog niet genoeg.
- Bijrijders: sommige auto's hebben een passagier naast de bestuurder; bij autodiefstal stappen zij uit en rennen weg. In een enkele geparkeerde auto wacht iemand, die bij diefstal uit de auto wordt gehaald.
- **Waddenzee, Eems en Dollard zijn open water voor boten (nog niet in beeld bekeken):** je botste op open zee tegen een onzichtbare wal, omdat de kaart daar alleen een kustlijn heeft en geen water. Binnen de zeegrens vaar je nu overal vrij; de kust blijft een oever.
- **Keuzes met gevolg in akte 4 en 5 (nog niet in beeld bekeken):** in M23 kies je wie naast de Fjord Frituur rijdt (Wubbo's bus, Tinus' trekker of Geesjes scooter); dat bepaalt hoe lang Jelles limo wegblijft en keert terug in de finale, met meer tijd bij de limo en een bredere timing voor zijn straat. De intake bij Wiebelwerk (M18) heeft drie vragen: elk fout antwoord maakt de accountmanager argwanender, tot de camerahal sneller wordt en de beveiliging meeloopt. In de finale sluit de colonne van M23 eerst de straten af, daarna volgt de jacht op de limo.
- **Verhaalteksten gevarieerd (nog niet in beeld bekeken):** replay-regels en binnenkomsten per persoon in plaats van één formule, de Krolbrug-grap krijgt een slot in de epiloog, geen gasregel meer bij Loppersum, fietsknooppunten, het Leugenbankje en Appingedam in de autogesprekken.
- **Stijlgids en gelijkenistest voor het verhaal:** `docs/verhaal/STIJLGIDS.md` (stemmen, verboden zinsbouw, feitenblad) en `scripts/story_similarity_test.mjs`, die identieke en bijna-identieke regels en de verboden zinsbouw vlagt.
- **Perrons, schoorstenen, zendmasten, monumenten en parken uit de kaartdata:** bij stations liggen perrons met lantaarns, bankjes en overkappingen, fabrieksschoorstenen en zendmasten steken boven het land uit, wegkruisen en monumenten staan op hun plek en parken hebben bomen, een zandpad en banken. Per cel is er een vast budget.

### Opgelost
- **De spelklok stond stil na twee mislukkingen:** het hulpaanbod bleef open staan en pauzeerde de wereld; bots en spelers kunnen er nu altijd doorheen.
- **Laadschermen toonden twee laadbalken (#226):** er is nu één balk per fase.
- **Overlays over elkaar, een kapot teken in de HUD bij discgolf en wandelen, de wandel-HUD onder de duif en een lege Hulp-tab:** gerepareerd; lange waarden op de resultaatkaart wrappen netjes.
- **Auto's zonken op 19 brugovergangen en op open zee voer je tegen een onzichtbare wal (nog niet in beeld bekeken door een mens):** de waterstukken die over wegen lagen zijn weg en de Waddenzee, Eems en Dollard zijn open water voor boten.
- **Plekken in water of op onbereikbare grond:** de kroegentocht, bruggen, Wiebelwerk, het beleg van Bourtange, de Museumbus en vier evenementen staan een paar meter naar vrije grond, en een groot los wegenstuk in het noordwesten hangt nu aan het net.

### Intern
- **Eén commando voor alle tests:** 
ode scripts/test_all.mjs` met een rapport, een spelbot die de hele game speelt (de verhaaltest van missie 1 t/m 26 slaagt), een prestatieopname per route, beeldrondes met automatische controle en een coöp-testbank waarin twee echte instances via de lobby verbinden. De speelklok in coöp is nog niet gedeeld.
- **Android:** het spel start op een emulator en je kunt een nieuw spel starten; echt spelen met touch na de openingsscène is nog niet getest. Er is geen APK om te installeren.
- **Minder importcycli en opruiming:** de grootste cyclusgroep ging van 169 naar ongeveer 139 modules; een stijlgids met een test voor het verhaal.

## [0.36.0] - 2026-10-18

### Nieuw
- **Weilandranden en vee houden zich aan wegen, water en spoor:** hekken, heggen en koeien staan niet meer op het spoor (ook ver van de stad), niet in water en niet op wegen; de draad loopt door over de tegelnaden zonder gat, hangt niet over sloten en gemapte hekken lopen niet door voetpaden, spoor en huizen. Een audit (`prop_conflict_audit`) telt dit per streek.
- **Stille levering voor Kliniek Van der Meden (nog niet gespeeld of in beeld bekeken):** een zachte zijmissie: kussens en thee zo rustig naar de verzonnen kliniek rijden dat niets rammelt, en bij de poort wachten tot de portier knikt. (Refs #26)
- **Cutscenes: geen kaal lang shot meer in Even pinnen en Mems poederkelder (nog niet in beeld bekeken):** M02.intro en M20.3 krijgen camerabeweging, ook met de echte stemduren. (Refs #224)
- **Cutscenes laden de omgeving langs het camerapad vooraf (nog niet in beeld bekeken):** verhaalscènes bouwen en houden de tegels rond hun shots, en geparkeerde auto's volgen waar de camera kijkt. (Refs #157, #20)
- **Gerepareerd: tabblad Hulp en prestatiepictogrammen (#201, #191, in beeld bekeken in Electron):** Besturing › Hulp was leeg en toont nu de oefenronde en de uitleg. In Prestaties had elke prestatie dezelfde trofee; nu hebben ze het pictogram van hun categorie. Het pauzemenu op een staande telefoon is een balk bovenaan met het blad eronder (in beeld bekeken op 390x844, niet op een echt toestel).
- **Hints volgen wat je gebruikt (#151, #200, nog niet met een echte controller of toestel getest):** het spel merkt zelf of je toetsenbord en muis, een controller of aanraking gebruikt en wisselt tussen toetsletters en knopsymbolen, zonder instelling. Ook bij gemengd gebruik wint de laatste echte invoer; een muisrimpel of een toets die de controller zelf maakt telt niet. Met een controller verdwijnt de muiscursor tot je de muis beweegt.
- **Geluiden beschrijven (#200, nog niet in beeld bekeken):** onder Instellingen › Geluid › Ondertitels staat 'Geluiden beschrijven' (standaard uit). Aan: bij belangrijke geluiden staat kort wat het is, bijvoorbeeld [sirene], [claxon], [explosie] of [alarm, in de verte]. Zelfde geluid niet vaker dan eens per ruim twee seconden, hooguit drie tegelijk.
- **Zuinige modus en notch (#96, niet op een echt toestel getest):** Instellingen › Beeld heeft 'Zuinige modus': 30 beelden per seconde in plaats van het maximum, voor minder batterijgebruik en warmte. De HUD-hoeken (speler, tijd en geld, minimap) blijven buiten de uitsparing van een telefoonscherm.
- **Schermtoetsenbord voor de controller (#151, niet met een echte controller of in beeld getest):** druk met de onderste knop op een tekstveld (spelnaam, coöpcode, zoeken) en er opent een toetsenbord dat je met het D-pad bedient: onderste knop typt, linker knop wist, bovenste knop spatie, LB/RB verplaatst de cursor, rechter knop sluit. De schermgraaf voor de controller kent nu ook het reuzenrad en het toetsenbord.
- **Spijkermat van de politie:** vanaf vier sterren ligt er voor een wegblokkade een spijkermat dwars over de weg. Rijd je er overheen, dan krijg je meestal een lekke band (naar de garage). Verder niets.
- **Akte 1 duidelijker, appjes op de goede stap (nog niet in beeld bekeken):** Gronings Ontzet wordt in de opening uitgelegd, de complimentenladder van Berend begint in de eerste missie, de hoedgrap en het slot van missie 1 zijn helderder, Jelle is in akte 1 één persoon, en 'stelen om te bewaken' heeft een reden. Mem-appjes en andere stille berichten komen op de stap waar ze over gaan, zonder dubbele bezorging. Akte 3 en 5 krijgen een terugblik, Jelle en de Zitmoi komen vrij in het verhaal, de reisbeats beginnen op de goede plek.
- **Eén nacht, volgens de zon:** de straatverlichting, de nachtzender, de rustige straten, de beroving en de missies die 's nachts moeten, gebruiken nu allemaal dezelfde nacht: wanneer de zon laag genoeg staat. In de zomer begint de nacht later en is hij korter, en alles schakelt tegelijk.
- **Politie let op opgevoerde brommers in het verkeer (niet in beeld bekeken):** rijdt een opgevoerde AI-brommer langs een politiewagen, dan staat er één keer per bestuurder een korte melding in de berichten. Geen ster en geen boete. (Refs #17)
- **Bord voor het verlaten van de plaats, aanvaringsmelding en schepen op de grote wateren (nog niet in beeld bekeken):** bij het uitrijden van een plaats staat een bord met de naam doorgestreept, plaatsnamen staan gecentreerd, een schip dat een brug raakt geeft een korte melding, en het Eemskanaal, het Reitdiep, de Dollard en de Waddenzee zijn vaarwater voor binnenvaartschepen.
- **Laadschermen scherper en rustiger (#188):** de achtergrond is niet meer vervaagd of te donker, de beelden zoomen minder, de overlay is rustiger en bij het laden van een missie kan het beeld van die missiesoort worden gekozen. Op het allereerste laadscherm staat nu alleen het 18-pictogram, zonder tekst.
- **Wegdekken lopen soepel in elkaar over (nog niet in beeld bekeken):** waar asfalt, klinkers, fietspad of grind op elkaar aansluiten (ook asfalt van een hoofdweg tegen dat van een gewone weg) lopen de kleuren over een paar meter in elkaar over in plaats van met een rand. Op de kartbaan in Ulrum lopen de rood-witte biezen aan het begin en einde smal uit in het asfalt.
- **Meer leven in de provincie (nog niet in beeld bekeken):** drie streken erbij (Westerwolde, Lauwerskust en Hunsingo) met een zomerevenement, ontmoetingen onderweg en elk drie vondsten en een geheim, en stadsprofielen voor Stadskanaal, Zoutkamp en Winsum. Straatnamen en vondstplekken zijn gecontroleerd tegen de kaart; vier vondsten lagen in een gebouw of in het water en liggen nu langs een weg. De prestaties voor streekvondsten en streekgeheimen vragen nu 24 en 8.
- **Laad- en startscherm weer in de stijl van het spel (nog niet in het echte spel bekeken):** achter het laadscherm en het startscherm staan weer echte beelden uit het spel (de gracht, de markt, de ringweg, de kermis bij nacht, Grunn van boven) in plaats van de losse getekende scène, met het echte logo.
- **Varen van de stad tot de Waddenzee (nog niet in beeld bekeken):** er is nu een vaarnetwerk van de Groninger grachten, het Reitdiep en het Eemskanaal tot Lauwersoog, de Eems bij Delfzijl en de Dollard bij Termunterzijl, en tot het Lauwersmeer. Beweegbare bruggen gaan voor je open, voor een sluis reken je een wachttijd, en gaten in het water onder bruggen en bij sluizen zijn gedicht. De grote kanalen (Reitdiep, Eemskanaal, Van Starkenborghkanaal, Winschoterdiep, Noord-Willemskanaal) en het Lauwersmeer zijn vaarwater voor binnenvaartschepen; die kiezen een route zonder te lage brug. Voor de kust ligt een stuk zee tot de omkeerlijn, waar de Grenswacht of de Kustwacht je terugstuurt. De tegels langs je route laden vroeg.
- **Varen van de stad tot de Waddenzee (nog niet in beeld bekeken):** er is nu een vaarnetwerk van de Groninger grachten, het Reitdiep en het Eemskanaal tot Lauwersoog, de Eems bij Delfzijl en de Dollard bij Termunterzijl, en tot het Lauwersmeer. Beweegbare bruggen gaan voor je open, voor een sluis reken je een wachttijd, en gaten in het water onder bruggen en bij sluizen zijn gedicht. De grote kanalen (Reitdiep, Eemskanaal, Van Starkenborghkanaal, Winschoterdiep, Noord-Willemskanaal) en het Lauwersmeer zijn vaarwater voor binnenvaartschepen; die kiezen een route zonder te lage brug. Voor de kust ligt een stuk zee tot de omkeerlijn, waar de Grenswacht of de Kustwacht je terugstuurt. De tegels langs je route laden vroeg. Al het bevaarbare water van de provincie zit in het net (duizenden kilometers vaarten, kanalen en meren); sloten en kleine vijvers bewust niet. De kaartroute voor een boot loopt over dat net, langs bruggen en sluizen en onder de hoogte van je boot.
- **Kaart en minimap volgen je missie (nog niet in beeld bekeken):** tijdens een missie zoomt de minimap in op het gebied dat telt en laat de rest weg. Bij een kartrace zie je het parcours met de controlepunten en de tegenstanders, bij een achtervolging het zoekgebied en de politie, bij de duif het volgende voerplekje, bij boten de bruggen met hun doorvaarthoogte en bij de heli de ringen en de landingsplek. Op de kaart staan afstand, richting en aankomsttijd van het doel, met een waarschuwing bij een te lage brug of een gevaar vlakbij.
- **Nieuw verhaal, akte 2 "Het Noorden is groot" (proefversie):** Fatbikes en Oma's lijstje, de trein naar Winsum, zestig eieren heel over de wierdepaden naar de kerkkelder in Usquert, een achtervolging met Jelles trekker-limo op een quad (met Jelle in de sloot bij Uithuizen), de streekbus naar Zoutkamp en de kustmissie: Jelles skûtsje inhalen over het Reitdiep en het Lauwersmeer, een nacht op de zandplaat en zout halen op de kwelder bij Noordpolderzijl, terwijl het zoeklicht van de kustwacht heen en weer gaat (bukken met Ctrl) en het water komt. Daarna wacht akte 3. De plekken zijn nog niet in beeld bekeken.
- **Nieuw verhaal, akte 5 "Ontzet" (nog niet in beeld bekeken):** Een luik erin (de modder in, Tinus trekt je eruit, de avond in de schuur), de colonne van Oma's vrienden naar de Grote Markt, de vlag van d'Olle Grieze, het bod in Oma's keuken en de finale met bakken, blokkade bij de notaris en de jury. Bakken doe je met de toetsen 1 tot en met 6 in Oma's volgorde. De nieuwe regels zijn nog niet ingesproken en verschijnen als ondertitel.
- **Nieuw verhaal, akte 4 (Zuidwaarts, proefversie):** elf bruggen in Veendam met de sloep, een intake bij een webbureau en het logboek van 12 augustus, een stilstaande stoomtrein bij Stadskanaal, het Beleg van Bourtange met de kruitkelder, en de twee solodelen bij Zuidhorn (Tessa en de wagon, Tammo en de vrienden). De plekken zijn nog niet in beeld bekeken; de akte is pas speelbaar als akte 2 en 3 zijn gebouwd.
- **Padel voelt als padel:** je serveert nu onderhands (bal laten stuiteren, onder de heup raken, schuin in het servicevak; twee fouten zijn een punt), de bal mag tegen glas en gaas terugspelen met eigen geluid, je speelt met een pala en een potje is een korte set tot vier games met 15-30-40 en een golden point.
- **Padel en Pitch & putt op de echte plekken:** padelbanen staan nu waar ze echt zitten, in de stad en in het Ommeland, met de echte stand van de banen. Pitch & putt heeft zes holes op de echte golfbanen (onder meer Pitch & Putt Groningen bij het Hunzepark); loop naar de eerste tee en druk E. Alles staat ook als icoon op de kaart.
- **Tammo in de mand:** bij de ballonvlucht in het verhaal staat Tammo nu op de vloer van de mand, kijkt naar de heli en schommelt mee met de ballon, in plaats van op heli-hoogte te hangen.
- **Rustigere HUD:** de melding "x prestaties wachten" is weg uit beeld. Nieuwe prestaties zie je als stille stip bij Prestaties in het pauzemenu.
- **Rustiger winkelscherm:** elk product heeft een eigen laagpoly-icoon, een korte eigenschap en een duidelijk label (Kan ik kopen, Heb ik al, Te duur, Op slot). Winkels met meerdere afdelingen krijgen tabs (pijltjes links/rechts, of de knoppen op het scherm). Als je te weinig geld hebt, zie je hoeveel je nog mist. Bediening met toetsen, muis, controller en aanraking; de hints onderin zijn witte toetsknoppen of controllerknoppen.
- **Nieuw verhaal, akte 3 "Aan de Eems":** vijf missies tussen Lauwersoog, de Eemshaven, Delfzijl en Winschoten. In de heli van Dokter Dijkstra naar het UMCG en de gele ballon boven de Dollard (Tammo hangt aan de lier), een sluipmissie tussen de containers van de Eemshaven met een kraankooi, een race over de dijk naar de sluis van Delfzijl tegen Jelles trekker-limo, een treinreis naar Winschoten, een vlucht in Roelfiens gewasspuiter met een spandoek laag over de kermis, en een kroegentocht langs drie kermistenten, en dan een scène bij de botsauto's met de eerste kus en de stille dijk. Alle nieuwe regels zijn tekst, zonder stem.
- **Betere benchmark:** de benchmark rijdt nu een vaste route van ongeveer een halve minuut door stad, provincie, water, een drukke scène en een cutscene. De resultaatkaart toont gemiddelde fps, p95-frametijd, laagste 1% en geheugen (als je computer dat geeft), per situatie, de vergelijking met de vorige keer en een aanbevolen stand (Laag, Gem. of Hoog) met uitleg. Esc stopt de benchmark; de knop staat in beeld.
- **Reizen met het openbaar vervoer:** kies je op de kaart een bestemming, dan zie je naast zelf rijden ook de trein-, bus- en bootopties, met lijnkleuren, haltes, overstappen, prijs en reistijd, en de lijnen op de kaart. Meerijden speelt een korte reisscène; houd je niet van wachten, dan sla je hem over met Spatie en sta je meteen op je bestemming.
- **Geen magisch snelreizen meer:** Shift-klikken op de kaart om te teleporteren is weg. Reizen kan zelf rijden of meerijden.
- **Beweegbare bruggen met stoplicht:** bij elke brug die open kan staat nu aan beide waterkanten een bootstoplicht (rood tot de brug open ligt, dan groen), en je krijgt een korte melding als de brug open gaat en als hij openligt. Ook de wegmarkering gaat nu mee met het brugdek.
- **Drie nieuwe zijmissies in de stad:** "Het Loket" (formulier, wachtrij en stempel), de "StudieStaat-balie" (rekenen aan een verzonnen studieloket) en "Borrel bij Vigilantia" (tafelspeech van een verzonnen studentenvereniging). Telkens drie vragen aan een balie; een fout antwoord betaalt alleen minder.
- **Low-poly beeld op de laadschermen:** het startscherm en alle laadschermen tonen nu een rustige low-poly scène (stad, nacht, platteland of gracht met boot) met langzame wolken, zon en een draaiende molen, in plaats van een foto.
- **Radio valt niet meer stil:** als de muziek hoort te spelen maar stil staat (vastgelopen nummer, een gemist einde, een pauze die nooit eindigt), probeert de radio het eerst opnieuw en kiest daarna zelf het volgende nummer; N hoeft niet meer.
- **Zeven nieuwe radionummers:** G-Music draait nu ook donkere drill, post-punk, hardstyle, phonk, een levenslied, smooth R&B en een zomerhit, helemaal door het spel zelf gemaakt. Ze verschijnen een paar seconden na het opstarten één voor één in de afspeellijst.
- **Rustiger laadschermen:** de voortgang van het laden staat nu als twaalf tegels die oplichten, met korte tips van één regel. Een korte sprong (snelreizen in de buurt) krijgt een klein scherm met alleen de plaatsnaam, en het scherm dekt direct, zodat je de nieuwe plek niet even ziet verschijnen.
- **Brommers en motoren in het verkeer:** er rijden nu brommers en motoren rond, meer in studentenwijken en het centrum, minder 's nachts. Ze blijven op de weg en nooit op het fietspad; een gewone brommer houdt zich aan 45 km/u, een enkele is opgevoerd.
- **Spookrijder op de kartbaan en in de driftzones:** je beste race bij Kardinge en je beste ronde per driftzone worden bewaard en rijden de volgende keer als doorzichtige spook mee.
- **Machinist:** in een gekaapte of geparkeerde trein start G een dienst: halte voor halte stoppen op de streep, op tijd en onder de snelheidsborden. Het bord toont snelheid, maximum, remweg en je vertraging; je krijgt punten en een medaille. Backspace stopt de dienst.
- **Binnenvaartschepen:** op de brede vaarten varen nu spitsen en Kempenaars met een stuurhut, luiken en eigen namen. Ze trekken langzaam op en draaien ruim. Ze varen niet onder lage vaste bruggen door en blijven ervoor stilstaan.
- **Jachthavens:** acht jachthavens met vingersteigers en afgemeerde sloepen, kano's en andere pleziervaartuigjes langs de kades van de stad.
- **Meer variatie in het verkeer:** elektrische auto's (Wadden Stroomer, Hunze Zoemer, Reitdiep Voltje) met een stille zoemende motor, en opgevoerde tokkie-auto's (Dollard Dreunbak, Eemshaven Knalpot, Hunze Bonkerd) met vleugel, dikke uitlaat, blauw licht onder de auto en een luide, schelle motor. Elektrisch rijdt vooral in de rijkere buurten, tokkie vooral bij de studenten.
- **Lekke band:** na een harde klap kan een band van je eigen auto, fiets of scooter lek gaan. Je rijdt dan trager en de wagen trekt scheef. De garage (of fietsenmaker) plakt hem, tegen een kleine meerprijs. Een lekke band blijft bewaard in je savegame.
- **Vier nieuwe minigames:** pannenkoeken bakken op het pannenkoekenschip De Gouden Pan (afgemeerd bij de Noorderhaven), hengelen aan het Meerstad-meer, de stempelwandeling door Winsum (je blijft vrij om te lopen) en discgolf met keuze uit de achterste negen, alle achttien holes of een dichtstbij-de-mand-wedstrijd. In de Martinitoren speel je op het carillon.
- **Kroketkoning:** een verzonnen snackbarketen door de provincie: koop de snackbars een voor een, verbeter ze en leeg de kassa's zelf.
- **Zeven steden met eigen karakter:** Delfzijl, Appingedam, Veendam, Winschoten, Hoogezand-Sappemeer, Leek en Uithuizen krijgen eigen straten, sfeer, props en winkels en een regel onder de plaatsnaam. Per streek zijn er zomerevenementen, toevalsontmoetingen, verzamelspullen en geheimen.
- **Hoogvlieger:** rijd mee in het reuzenrad op de kermis.
- **Politie let op meer dan sterren:** de politie beschrijft je voertuig; wissel van voertuig of verf het en de zoektocht stopt sneller. Rood licht, tegen het verkeer in en te hard rijden kosten een boete, maar alleen met een agent in zicht en zonder ster. Bij schieten vanaf drie sterren geldt een vaste grens. Wie een auto steelt, merkt dat de bestuurder reageert: hij zwaait, rent mee, klopt op het raam, belt of wijst een agent aan.
- **Busdienst:** buslijnen met haltes, een dienstregeling, op tijd rijden, in- en uitstappen en een score per rit. Daarnaast een bijbaan met een vrachtwagen met oplegger die je koppelt en aflevert, en een arcade-vliegtuig met opstijgen, overtrek, landen en crash.
- **Rand van de wereld:** bij de rand van de kaart staat nu een reden om om te keren: een grenspost met slagboom, een patrouilleboot, mist of een hunebed op de weg. Je wordt teruggezet met je gezicht naar binnen.
- **Rustigere wereldmarker:** een zachte gloeiende marker met een dunne kolom en ring en een trage puls.
- **Kaart bij nacht:** de minimap en de grote kaart krijgen 's nachts een donker palet, met lijndikte die meeschaalt.
- **Duidelijker bij kleurenblindheid:** de HUD toont meters met vorm naast kleur, en de minimapring, tijd en sterren volgen het gekozen palet.
- **Nieuw HUD-uiterlijk:** het voertuig-HUD toont per voertuigsoort wat erbij hoort; randen en afstand schalen van 720p tot 4K.
- **Controller en aanraakbediening:** een betere dode zone, keuze van het pad, menunavigatie met de richtingspijlen, een indeling met wisselende letters, de radio op het kruis te voet; de toetsknoppen veranderen op het scherm in knopsymbolen als je de controller gebruikt. Op telefoon en tablet is er een virtuele stick, camerabeweging met een veeg en knoppen per situatie, met veilige randen, zonder zoomen of doorveren en met grafische profielen voor mobiel.
- **Eén verhaal (nog niet in beeld bekeken):** het oude verhaal is weg; het nieuwe verhaal is nu het enige. De keuze tussen Klassiek en Nieuw is verdwenen uit Instellingen en van het startscherm: Nieuw spel begint gewoon bij het begin. Had je een savegame van het oude verhaal, dan gaat die door in het nieuwe verhaal: je geld, spullen, voertuigen, kleding, prestaties, streken en instellingen blijven, het verhaal begint opnieuw bij het begin. Dat meldt het spel één keer als je laadt. Je oude savegame blijft op je apparaat staan.
- **Garage en prestaties:** de garage is een kaartenraster met een silhouet per voertuig; bij de prestaties staan voortgangsringen.
- **Nieuwe verhaaldelen:** reisbeats in het nieuwe verhaal (meerijden, zelf rijden of overslaan bij een lange sprong, met aankomsttijd; nog achter een schakelaar) en een lokale co-op voor twee spelers (nog achter een schakelaar). De thuisavonden en de huisopening zijn opnieuw geregisseerd, met acteurs die lopen, gebaren en kijken.

### Opgelost
- **Bussen rijden hun lijn (nog niet in beeld bekeken):** als er een echte buslijn in de buurt is, zijn de bussen om je heen die van die lijnen (meerdere lijnen per plek) en niet meer willekeurige bussen op de hoofdwegen (#80).
- **Plaatsnaamborden op de grens van het bebouwde gebied (nog niet in beeld bekeken):** de afstand van het bord tot het dorpscentrum volgt nu uit het aantal inwoners (een geschatte straal) in plaats van één vaste afstand per soort. Echte bebouwde-komgrenzen blijven een schatting (#73).
- **Dubbele voertuigen (nog niet in beeld bekeken):** een voertuig dat tweemaal in de lijst staat of twee identieke voertuigen op één plek (bijvoorbeeld een busje van een missie dat dubbel gespawnd is) worden samengevoegd, zodat een botsing er geen drie busjes van maakt. De oorzaak van de melding is niet gereproduceerd (#211).
- **Rijstrookstrepen bij wisselend aantal stroken (nog niet in beeld bekeken):** waar een weg meer rijstroken heeft dan de weg waarmee hij doorloopt, buigt de overtollige strook over 35 m naar de streep van de andere weg in plaats van abrupt te stoppen (#130).
- **Minimap en kaart in het Ommeland (nog niet in beeld bekeken):** het platteland wordt nu ook getekend op kaarttegels ver buiten de proefstrook en zonder provinciebestanden, in plaats van een leeg vlak (#244).
- **Opgeslagen spellen:** het scherm en menu-item heten "Opgeslagen spellen"; de knoppen heten Spel opslaan, Spel laden, Spel verwijderen, Spel exporteren en Spel importeren. De plekken heten standaard "Opgeslagen spel 1", "Opgeslagen spel 2" (#150). Je bestaande savegames en namen blijven werken.
- **Samen spelen, foutmelding:** als de verbinding met de gastheer mislukt, praat de melding nu Nederlands over de gastheer (#150).
- **Verhaal, akte 1:** M12 begint op het UMCG-dak en eindigt in de Eemshaven, M13 slaapt in het havenkantoor, de Mem-aftelling klopt met de kalender; het Loket krijgt een wachtbeat en doelen worden hardop gezegd. Een vluchtende tankwagen met vet remt niet meer voor je: inhalen of stukschieten. Een geheime deur zit op de gevel van de Martinitoren. Zonder stem krijgen regels in een scène een zacht gemurmel.
- **Routes en wandelen:** bruggen tellen niet meer als dwars door een gebouw, zodat de route van het station naar de Kerk de goede brug neemt; voetgangers mogen tweerichtingsviaducten oversteken (Hereweg); de route verdwijnt als het doel binnen bereik is.
- **Wereld:** huizen, hekken en heggen staan niet meer in water, op wegen of in huizen; steigers van dorpen blijven van wegen en gebouwen af; naast elkaar liggende rijbanen van een dubbele weg nemen elkaars breedte over; geen verkeer of politie in de privégarage van Tammo en Tessa.
- **Kleine dingen:** de duif schopt geen fietsen meer om; Jelle springt niet meer over een gracht waar een brug in de buurt is; je eigen boot bij het huis verdwijnt niet bij het opruimen van het verkeer; een fatbike telt als fiets voor missies; de automatische versnelling schakelt niet meer heen en weer; schaduwen slaan geen beeld over als de camera snel beweegt; de rondvaartfiguren gaan mee met een zinkende boot.
- **Kaart en berichten:** open water in de Ommelanden is even vol als stadswater op kaart en minimap; kaart-iconen zijn groter met een gekleurde rand per categorie; in het pauzemenu zijn de legenda-, lagen- en routebalken weg; telefoonberichten hebben geen Esc-hint meer.
- **Radio:** stilte en te korte bestanden komen niet meer in de keuze.
- **Viaducten bij het Emmaviaduct:** het viaduct en de Brailleweg gaan nu hoog genoeg over de Zaanstraat-busbaan (die lag eerder bijna onder het dek). Schuine kruisingen met fietspaden houden de vrije hoogte over de hele breedte van het pad.
- De meldingen van de politie dat je ergens niet mag rijden, lopen of fietsen zijn weg. Blijf je lang op zo'n plek, dan krijg je nog wel een ster.
- **Verkeersruzie:** na een harde botsing of lang getoeter stapt een boze bestuurder soms uit, scheldt en deelt kleine klappen uit (nooit het laatste stukje gezondheid, geen bloed). Sommigen hebben een klomp, bezem, fietspomp of waterpistool bij zich (slapstick, geen knuppels of echte wapens). Een agent te voet in de buurt komt erop af. Instelbaar onder Instellingen › Meer opties › Verkeersruzie (uit, weinig, normaal, veel).
- **Wapens oppakken:** sla een ruziemaker neer, of tot hij het opgeeft, dan laat hij zijn spullen vallen. Loop erheen en pak ze op met E.

- **Meer leven op straat:** skateboarders rollen door de studentenwijken en het centrum. Een kennismakingsweek-groepje (Dispuut De Gulle Gans) loopt met pluche ganzen door de stad. Wijken hebben nu ook eigen kleding en tassen voor voetgangers. Er zijn meer bezorgers op de fiets, een vierde keten (Pakkie Pronto) en bezorgers te voet met een grote tas.
- Het weer is nu per streek van de provincie verschillend: zon, bewolking, mist in de ochtend, motregen, buien en onweer. Altijd zomer.
- **Binnenin-camera in de auto:** druk op V tot 'Binnenin': je zit achter het stuur, met dashboard, stuur dat meedraait, instrumenten, stoelen en een achterbank in laag-poly stijl. Alleen voor personenauto's; bussen, vrachtwagens en trekkers houden de gewone camera.

## [0.35.0] - 2026-10-18

### Nieuw
- **Nieuw verhaal, nu standaard (proefversie, alleen akte 1):** een nieuw verhaal in vijf akten door de hele provincie. Akte 1 (de stad, M01 tot en met M07) is speelbaar; daarna zie je 'Akte 2 volgt' en wacht het verhaal op de volgende versie. Het nieuwe verhaal is de standaard voor iedereen, ook voor wie al een save had. Je oude save is niet weg: die staat onaangeroerd onder Klassiek. Op het startscherm staat 'Doorgaan met Klassiek' als je een oude spelstand hebt; onder Instellingen › Verhaal (en op het startscherm) wissel je tussen Klassiek en Nieuw. De nieuwe tekst is nog niet ingesproken: die verschijnt als ondertitel.
- **Tekst zonder stem:** regels die nog niet zijn ingesproken verschijnen als ondertitel met naam en kleur, en appjes worden niet voorgelezen. Rikus praat op de radio niet tijdens een missie.

### Opgelost
- **Lantaarns verdwijnen niet meer na het opnieuw laden van een tegel:** een weg die opnieuw wordt geladen, krijgt zijn lantaarns terug in plaats van ze als te dichtbij af te wijzen.
- **Geen deuren en automaten meer in gebouwen:** de kaartautomaat van station Uithuizen, de frituur aan de stadsrand bij Ulgersmaborg en de winkels aan de rand van het gebied waar winkels, cafés en garages een deur krijgen stonden in een pand. Ze stappen eruit zodra de tegels eromheen binnen zijn.
- **Scrollen in 'Wat is er nieuw':** met het muiswiel scrol je nu in de lijst met wijzigingen en in 'Over' op het startscherm.
### Verbeterd
- **Eén waterpad voor de hele provincie:** de oude Ommeland-waterlaag (`countrywater.js`, `countrywatergeo.js`, de watergeometrie in de worker) is weg. Het water van de tegels is overal de enige bron: boten, zwemmers, waden, zinkende auto's, politieboten en het geluid van klotsend water gebruiken dezelfde `waterAt`. De grondshader opent de grond boven het tegelwater en tekent het water zelf waar de grond nog niet open is (`tilewatermask.js`).
### Verbeterd
- **Huizen in smalle straten:** woningen die in oude straten tot op een meter van het wegmidden stonden, houden nu 1,5 m afstand, zodat je auto er niet meer tegenaan botst (`scripts/world/building_clearance.mjs`).
### Verbeterd
- **Kaart en minimap kennen de hele provincie:** een lijn op de provinciegrens (gestippeld, per buurland een eigen kleur), buiten Groningen een donkerder tint, en de namen FRIESLAND, DRENTHE, DUITSLAND, WADDENZEE, EEMS, DOLLARD en NOORDZEE in de kaart. De grote kaart zoomt uit tot de hele provincie past. Nieuw: `regions.js`, `regiondata.js`, `scripts/regions_test.mjs`.
- **De zee is te zien:** de Waddenzee, de Eems, de Dollard en de zee om de eilanden zijn water in dezelfde kleur als het stadswater, met een oeverlijn, op de kaart en op de minimap. OSM heeft alleen de kustlijn; het zeevlak wordt daaruit getekend.
- **Plaatsnamen op de kaart en minimap:** steden, plaatsen, dorpen en buurtschappen uit de provinciegegevens, per zoomniveau en zonder dat namen over elkaar vallen. Op de minimap staan de grote plaatsen ook als ze net buiten beeld liggen, aan de rand.
- **Echte gebiedsnaam in plaats van "Ommeland":** onder de muis op de kaart en op het HUD staat de plaats, de wijk of de streek (Friesland, Drenthe, Duitsland, Waddenzee, Eems, Dollard). "Ommeland" blijft alleen voor open Gronings land, met "bij <plaats>" eronder.
- **Scherpe kaart bij inzoomen:** bij inzoomen in de provincie laadt de kaart de tegels onder het beeld, zodat wegen, gebouwen en water als vectoren scherp zijn in plaats van de grove 20 m-pixels van de basiskaart.
- **Het hele oude Ommeland loopt over de tegels:** de 27 tegels in de zuidwesthoek (Peize, Foxwolde, Winde: voorbij de strook van het OSM-extract) worden uit de oude gegevens gebouwd, en elke stadstegel met een restje buiten de stadsdata krijgt een overlay. Elk gebouw, elke weg en elk spoorpunt van het oude gebied ligt nu in een tegel (`scripts/ommelandtegels_test.mjs`).
- **Oude Ommeland-lagen weg:** de gebouwdozen en wegen van het oude Ommeland, de dorpslaag (`countryvillage.js`), de huizen in de verre skyline, de gebouw-, weg- en boomdekken van het platteland en het schilderen van wegen op de grond bestaan niet meer; alles wat daar stond, komt uit de tegels.
- **Het Ommeland is helemaal weg, de provincie is één systeem:** buiten de stad zijn de tegels het enige: `countryreal.js`, `ommeland.json` en `ommeland.bin`, het oude waterveld, de wegen en kanalen van `countryedge.js` (met de gokstroken en randbebouwing van 500 regels), `countrybake.js` en `countryskyline.js` bestaan niet meer. Water, plaatsen, spoor, treinroutes, stations en molens komen uit de provinciegegevens; de grond toont het water van de tegels zo ver als er tegels zijn (een tweede, grovere watermasker van ~4 km), ook voorbij de oude 700 m. Alles buiten de stad werkt nu op dezelfde regels: respawn, helikopter, verkeer, boten en winkels hoeven de oude kaart niet meer te kennen.
- **Echte windmolens en hoogspanningsmasten:** de turbines en masten aan de horizon staan op de plekken waar OSM ze heeft (457 turbines, 1.121 masten, verbonden tot lijnen) in plaats van op een verzonnen rooster; ze zijn massief aan hun voet. De verzonnen poldermolens, gaswinning-vlammen, boomgordels en boerderijsilhouetten aan de horizon zijn weg: molens en kerken komen uit de landmarkkits.
- **Treinen en spoor overal:** de zes treinroutes uit de stad lopen over het echte spoor door naar elk station van de provincie (bakken bij de bouw: `provincie-land.json`), en het spoor buiten de stad is overal te zien, niet alleen in het oude gebied.
- **Plaatsing leest de tegels:** winkels, cafés, garages, dorpsuitjes, eierballen en De Koe van Ome Jan zoeken hun plek op de gebouwen en wegen van de tegels (`tileplace.js`). Wat ver van je vandaan vastligt laadt eerst zijn tegels: de deuren van winkels, cafés en garages achter het titelscherm (het spel wacht alleen als je eerder start), de dorpen en de schuur van Ome Jan op de achtergrond erna, een teleport via de kaart en de plekkencontrole voor ze te controleren.
- **Landverkeer op de tegelwegen:** trekkers, fietsers, quads en auto's rijden over de wegen van de tegels (voorheen alleen over de oude Ommeland-wegen en het polderrooster).
- **Geparkeerde trekkers bij schuren:** de schuren van de tegels krijgen hun trekker op het erf; auto's langs dorpsstraten zijn de gewone geparkeerde auto's.
### Verbeterd
- **Kaart-iconen groter en duidelijker (#114):** op de grote kaart en de minimap zijn de iconen 15 tot 24 px, op een donkere schijf met lichte rand, met per categorie een eigen vorm en kleur. Uitgezoomd blijven alleen de belangrijkste categorieën (jij, doel, missie, thuis, station); inzoomen brengt garages, ziekenhuis en politiebureau (nieuw), bijbaantjes, minigames, winkels en eten. Waar iconen over elkaar vallen wint de belangrijkste. De legenda is een korte lijst van icoon en naam.
- **Rustiger HUD (#92):** de verhaaltelefoon is kleiner (geen statusbalk, geen tweede kopregel), de sleutelhint op berichten is weg, het doel krimpt na een paar seconden tot doel en afstand, de GPS-kaart noemt alleen de straat, de afstand staat maar één keer, het toerental heeft geen woorden meer, het zoekvak van de politie is een rode balk zonder tekst en een metgezel is een klein portret in plaats van een zin. Van bericht, radio of prestatie en ondertitel staan er hooguit twee tegelijk; het plafond van losse onderdelen is 6.
- **Rustiger menu's en laadschermen (#92):** de rail van het pauzemenu heeft pictogrammen, Prestaties herhaalt zijn telling niet meer, het laadscherm toont de plaats groot met één voortgangsbalk en één korte regel, en het opstartscherm laat de twee disclaimers rusten.
- **Missiemarkers in de wereld (#115):** één markervorm per soort (start: ruit, doel: pijl, optioneel: kubus, deur of winkel: zeshoek, voertuig: piramide, checkpoint: ring), een dunne lichtkolom van vaste hoogte met een ring op de grond, de afstand erbij, in de kleuren van de kaart. Icoon en afstand groeien mee met de afstand maar vullen het beeld nooit; muren verbergen de marker.
### Toegevoegd
- **Kruispunten en verkeerslichten in de tegels van de provincie:** de kruispuntregels van de stad (rotonde, voorrang, rechts voor links, stoplijnen) zijn voor 53.000 kruispunten in de tegels uitgerekend, met 780 verkeerslichten uit OSM op hun weg gezet en 455 erbij volgens de regel voor drukke kruisingen. Het spel leest ze nog niet.
- **Boomrijen, kerkbomen en echte lantaarns in de provincie:** langs lanen en dijken staat een boom om de 6 m (OSM `tree_row`, zo'n 24.000 bomen), een rij heeft één soort, en lantaarns staan op de plek waar OSM ze kent (7.500 in de provincie) met de regellantaarns ertussen. Stopborden, voorrangsborden, zebra's, hekken en brievenbussen staan in de tegels klaar (nog niet getekend).
- **Provinciegebouwen krijgen de afleiding van de stad:** perrondaken en open daken (`building=roof`) zijn luifels in plaats van massieve blokken, dubbele voetafdrukken zijn samengevoegd, een voetafdruk binnen een andere stapt 0,4 m omhoog, paadjes eindigen aan de gevel van een massief blok en huizen houden 1,5 m afstand tot het wegmidden (`js/derive.js`, `scripts/world/derive_tiles.mjs`).
- **Echte gebouwhoogtes en daken in heel Groningen:** huizen, schuren en flats buiten de stad hebben nu de hoogte en dakvorm van het echte gebouw (3D BAG, CC BY 4.0) in plaats van een standaardhoogte.

## [0.34.0] - 2026-10-17

### Toegevoegd
- **Regen, eerder groen voor fietsers:** bij regen lopen de autofases van de verkeerslichten sneller, zodat het fietsgroen eerder komt.
- **Fietsers aan de telefoon:** een deel van de fietsers in de stad scrolt tijdens het fietsen op de telefoon.
- **Esc in een minigame vraagt eerst "Stoppen?":** Esc of Enter bevestigt, Spatie gaat door. Backspace en B op de controller stoppen nog direct.
- **Cutscene-camera laadt vooruit:** een scène die ver van je vandaan speelt, laadt de tegels rond haar shots vooraf en houdt ze vast tot de scène klaar is. Bij een camerasprong kijkt het laden niet meer de verkeerde kant op.
- **Geldwagen overvallen:** blaas een Poen Express uit het verkeer open (total loss), pak de geldzak en de politie zit je achterna. Geldwagen en geldzak staan op de minimap en de kaart.
- **Water in de hele provincie (eerste stap):** meren, plassen, sloten en kanalen buiten de stad hebben nu soort, diepte en peil, net als in het Ommeland. Boten, zwemmen en waden zien dat water zodra de provincie opnieuw is gebouwd.
- **Water in de provincie, tweede stap:** water krijgt per watergang een eigen lichaam (sloten aan een kanaal horen erbij), grote open meren een eigen peil (`meer`), en kades of natuurlijke oevers per stuk. Sluizen uit OSM staan in de provincielaag, beweegbare bruggen (`bridge:movable`) worden bij de volgende extract meegenomen. Nieuw: `scripts/province_water_audit.mjs` telt soorten, vaarklassen, bruggen en sluizen van een gebouwde provincie.
- **Water in de provincie, derde stap:** het water van de provinciegegevens gaat door dezelfde regels als het stadswater. Vrij water voor boten en zwemmers wordt ook over tegelgrenzen heen berekend (een kanaal dat op de tegelrand is afgesneden loopt gewoon door, zonder kade of oever op de rand). Kades en natuurlijke oevers volgen wat de gegevens zeggen (`kade` of `oever`). Een sluis splitst het water in aparte lichamen. Auto's zinken in diep water en rijden door ondiepe sloten (`ondiep water`). Nieuw: `scripts/tilewater_test.mjs`.

### Verbeterd
- **Routes, GPS en politie rijden over de tegelwegen:** de routegraaf (`roadgraph.js`) komt uit de wegen van de provinciegegevens (`provincie-roads.json.gz`, een uitvoerbestand van `build_province.mjs`) in plaats van uit de oude Ommeland-wegen en het polderrooster. Routes lopen nu over de hele provincie, ook tussen stad en Eemshaven of Ter Apel; `countryroute.js` is weg en `country_route_test` is `road_route_test` geworden.
- **De provinciegegevens zijn nu overal de bron, ook in het oude Ommeland:** de tegels staan standaard aan en de schakelaars `?legacy`, `?provincie`, `?corridor` en `?ommelandtegels` (desktop `--legacy`, `--provincie`, `--corridor`) bestaan niet meer. Waar een gebouwde tegel ligt, tekenen de oude gebouwdozen, wegen en skyline niet meer; wegen die helemaal in tegels liggen verdwijnen uit het oude verkeer, de geparkeerde auto's en de kaarten. Plaatsing (winkels, deuren, spawnplekken) houdt nog rekening met de oude dozen.
- **Overlaytegels vullen de randen van de stad:** waar de stadsdata ophoudt (de randen van de 54 stadstegels, 37 daarvan) bouwt `build_province.mjs` tegels met alleen wat buiten die data ligt (sleutel `o` + tegelsleutel, vlag 64). Ze laden bij het starten en blijven staan; zo hoeven de oude Ommeland-lagen daar niets meer te tekenen. De geometrie-worker laadt dezelfde overlays.
- **Bewegwijzering op de snelweg:** de blauwe portalen boven afritten noemen nu steden en dorpen uit de hele provincie in plaats van alleen die rond de stad, en kiezen er een in de goede richting.
- **Even pinnen:** de opdrachtregels zeggen nu duidelijk dat de pinautomaat achterin de auto ligt.
- **Stuntavond op de Grote Markt:** het doel staat nu in de uitleg, en terrasstoelen en -tafels leveren ook punten op.
- **Water onder gras:** waar een groenvlak over water ligt, wint nu het water. Geen gras meer boven plekken waar je zwemt.
- **Bejaarden op de e-bike:** sommigen fietsen nu aarzelend: even nadenken bij een kruispunt, traag optrekken en een beetje slingeren.
- **Politie is niet meer zo tolerant:** een agent aanrijden, te voet of in zijn auto, kost meteen een ster.
- **Fatbikers schelden terug:** toeter je naar een fatbiker in de missie, dan krijg je een Gronings antwoord in een tekstbubbel.

### Opgelost
- **Groninger Museum:** de paviljoenen stonden na de RD-omzetting 12 m naast het gebouw, waardoor je tegen onzichtbare muren botste en vanuit de hal het water in kon. Muren, vloer en voetafdruk vallen weer samen en de H.N. Werkmanbrug loopt niet meer door het gebouw (#79).

## [0.33.0] - 2026-10-16

### Nieuw
- **De hele provincie.** Voorbij het oude Ommeland ligt nu het echte
  Groningen: elke weg, elk huis, elke boerderij en elk dorp van Lauwersoog
  tot Ter Apel en van Grijpskerk tot Bad Nieuweschans, met een strookje
  Friesland en Drenthe langs de grens. Waar de echte wegen liggen zijn de
  verzonnen polderwegen, maren en dorpjes weg. Het water is daar voorlopig nog
  plat: varen en zwemmen kan er nog niet. Wie de oude wereld wil houden start
  met `--legacy`.
- **Plaatsnamen overal.** De locatie noemt elke stad, elk dorp en elk gehucht
  in de provincie, met de wijk erbij.
- **Treinen naar alle stations.** De stoptreinen rijden door over het echte
  spoor naar Grijpskerk, Hoogezand-Sappemeer, Zuidbroek, Scheemda,
  Winschoten, Bad Nieuweschans, Appingedam, Delfzijl, Baflo, Warffum,
  Usquert, Uithuizen, Uithuizermeeden, Roodeschool en Eemshaven, en er is een
  nieuwe lijn naar Veendam. Met de kaartautomaat reis je naar elk station.
- **De kaart van de hele provincie.** De grote kaart laat heel Groningen
  zien, van de Wadden tot Westerwolde.

### Veranderd
- **Voorzieningen** (ziekenhuizen, politie, tankstations, winkels, parkeren)
  komen nu uit één verse kaart van de hele provincie, plus een strook over
  de grens.

## [0.32.0] - 2026-10-16

### Nieuw
- **Events in de zomer.** Soms trilt de grond even: een lichte aardbeving met een
  korte rommel, een trillend beeld, rammelende fietsen, verbaasde voorbijgangers
  en een rustig Kiekdoar-berichtje zonder schade. Op sommige dagen zit er
  blauwalg in de grote plassen: groene vlekken op het water, borden "Niet
  zwemmen" langs de kant, en wie er toch doorheen zwemt wordt trager, moe en
  een beetje ziek. Op Gronings Ontzet gaat 's avonds vuurwerk op boven de stad,
  te zien en te horen vanaf de hele binnenstad en aan het eind een slotsalvo. En
  op de bloemetjesmarkt (12 september) lopen er veel Duitse toeristen met
  rugzak en pet rond, die in het Duits om zich heen praten.
- **Minigames, deel 2.** Drie nieuwe dingen om tussendoor te doen, gratis,
  overslaanbaar (Backspace) en met medailles, records en prestaties:
  - **Zwembad Het Natte Papier** aan de Papiermolenlaan. Vier banen van
    vijfentwintig meter: duik vanaf het blok als de balk in het groen is, zwem
    met A en D om en om in een rustig ritme en draai vlak voor de muur om met
    Spatie. Wie spartelt wordt moe; de badmeester geeft commentaar.
  - **Klimtoren Zernike.** Twaalf meter klimwand tegen de klok. Houd A (linker)
    en D (rechter hand) vast om een greep te pakken en laat steeds één hand los
    om hem hoger te zetten. Rust op de grote grepen, anders geven je armen het
    op; vallen kan, op de mat, en kost vier seconden.
  - **Waterskibaan bij het Grunopark.** Een boot trekt je over het meer. Leun uit
    met A en D, zwaai ruim om de boeien, spring met Spatie over de golven en
    draai of grab in de lucht voor extra punten. Drie valpogingen.
- **Drie zijmissies met tekst.** Overslaan mag altijd en geld blokkeert nooit:
  - **BOA voor een dag** (bij het Stadhuis). Loop op een overtreder af, lees de
    regel uit het dikke boekje van onzin en reken de boete uit: kies met 1, 2 of
    3 het goede bedrag. Een foute boete betaalt minder en de overtreder
    protesteert; Backspace laat de zaak rusten.
  - **Dossier naar de rechtbank** (bij het Politiebureau). Lees de drie feiten
    van een verzonnen zaak, breng het dossier naar het Gerechtsgebouw en
    beantwoord drie vragen van de griffier. Met Tab lees je de feiten nog eens.
  - **Cabaret in de Stadsschouwburg.** De Friese cabaretier Ype Tjaarda speelt;
    jij roept op de maat iets terug. Druk Spatie als de balk in het groen is.
- **Berovingen na donker.** In een paar wijken (het station en de uitgaansstraten
  van de binnenstad, en de lege bedrijventerreinen) kan je 's avonds en 's nachts
  je portemonnee kwijtraken: iemand botst tegen je op en je verliest een deel van
  je geld, zonder geweld. Ren hem achterna en pak het terug. Op de kaart krijgen
  die wijken na donker een oranje naam en een driehoek, en bij het binnenlopen
  waarschuwt een kaartje je.
- **Fietsen over de Grote Markt is duidelijk.** De fietsroute over het plein heeft
  nu witte streeplijnen en een fietssymbool op de klinkers, en bij elke ingang
  staat een bord "Fietsroute, stapvoets". De eerste keer dat je erop fietst zegt
  een kaartje dat het mag; op marktdag (dinsdag, vrijdag, zaterdag, overdag) stap
  je af en loop je met je fiets.
- **Het spoor ligt zoals het hoort.** Elke spoorlijn heeft een eigen
  hoogteprofiel: flauwe hellingen en lange bogen, dus een trein schiet niet
  meer vlak na het perron steil omhoog. Perrons liggen vlak, overwegen precies
  op de hoogte van de weg, station Noord ligt op een verhoogde baan met de
  straten eronderdoor, en het Emmaviaduct en de Hereweg gaan over het spoor
  heen, zoals in het echt.
- **Bruggen gaan open.** De ophaal- en draaibruggen van Stad (33 stuks, van de
  Sint Jansbrug tot de Europaweg) gaan open als je in een boot ervoor toetert:
  rode lichten, slagbomen omlaag, het val gaat omhoog en het verkeer wacht.
  Ben je net te laat met de auto, dan sta je voor de slagboom; rijd je erdoor,
  dan lig je in het kanaal.
- **Vangrails, portalen en hectometerpaaltjes.** Langs de snelwegen, de
  N-wegen en hun op- en afritten staan vangrails (ook in de middenberm), met
  een opening waar een weg aansluit; ram je er hard tegenaan, dan vliegt een
  stuk eruit. Voor elke afrit hangt een blauw portaal met echte plaatsnamen,
  en langs de berm staan hectometerpaaltjes. Hekken en drempels die op de kaart
  staan, staan nu ook in het spel. Lantaarnpalen verschillen per soort weg: hoge
  palen met een arm langs de grote wegen, lagere lantaarns in de woonstraten.
- **Meer soorten bomen, en bossen vol bomen.** Linden, platanen, eiken,
  beuken, essen, esdoorns, kastanjes, berken, dennen, wilgen langs het water,
  hoge populieren en hier en daar een roze Japanse sierkers: elke soort met zijn
  eigen kleur, hoogte en kroon. Volwassen straatbomen zijn 12 tot 20 meter hoog
  en een rij langs een laan is één soort. De bossen rond de stad (Kardinge, het
  Stadspark en meer) staan nu echt vol bomen, ook van verder weg te zien.
- **Echte gebouwhoogtes en daken.** Bijna elk gebouw in Stad heeft nu zijn
  echte hoogte en dakvorm uit de 3DBAG (TU Delft en 3DGI): rijtjeshuizen met
  een zadeldak, platte daken waar ze plat zijn, en torens als het Cruiseschip
  aan de Kempkensberg en de Tasmantoren op hun echte hoogte. De skyline is van
  ver te herkennen.
- **Sloten liggen dieper.** In het Ommeland zie je dat een sloot echt diep
  ligt, en als je erdoorheen loopt sta je tot je knieën in het water en ga je
  langzamer.
- **Meerijden met de trein.** Bij de kaartautomaat staat nu ook "Meerijden":
  je zit de hele rit in de stoptrein, halte voor halte (naar Loppersum stopt hij
  in Bedum en Stedum), met uitzicht door het raam, naast de trein of van boven.
  Een bord laat de volgende halte zien en hoe lang het nog duurt. Houd Spatie
  ingedrukt om naar je halte te springen: de trein rolt het station binnen en
  de klok loopt door. Snel reizen zoals eerst kan nog steeds.
- **Plaatsnamen verder de provincie in.** Voorbij de dorpen rond de stad weet
  de locatie nu ook waar je bent: Appingedam, Delfzijl, Winsum, Uithuizen,
  Eemshaven en de dorpen ertussen, en in een wijk van zo'n plaats "wijk ·
  plaats".

### Veranderd
- **Eén bouwer voor stad en dorp.** De straten en huizen van de dorpen rond de
  stad worden nu door dezelfde bouwer gemaakt als de stad zelf (je ziet
  hetzelfde, maar het is de basis voor de hele provincie). De eerste strook
  naar Delfzijl en Eemshaven is als proef gebouwd; die komt in het spel zodra
  de kaartgegevens ervan binnen zijn.

## [0.31.0] - 2026-10-16

### Nieuw
- **Wegen kloppen beter.** Elke weg heeft nu zijn eigen hoogteprofiel, dus
  bruggen, viaducten en afritten liggen op de goede hoogte en je blijft op het
  dek waar je rijdt. De viaductrand bij het Julianaplein (de N7) waar de auto
  van de weg viel, is opgelost. Rijstroken kloppen met de kaart: de A7 heeft
  twee stroken per richting in plaats van vier, met de juiste belijning en
  voorsorteerpijlen, en het verkeer houdt rechts en gaat links staan voor een
  linksaf. Kruispunten hebben een eigen regel (voorrang, rotonde, lichten) en
  auto's stoppen netjes voor de haaientanden. Een controle rijdt elke weg in
  beide richtingen af (7.084 ritten). In de dev-modus laat F8 het hoogteprofiel
  zien.
- **Minigames, deel 1.** Vier nieuwe dingen om tussendoor te doen, allemaal
  gratis, overslaanbaar (Backspace, B op een controller) en met medailles,
  records en prestaties:
  - **Discgolf in het Stadspark.** Negen holes met manden en vlaggen. Richt met
    A en D, kies de hoek met W en S, wissel met E tussen hyzer, vlak en anhyzer
    en met F van disc, houd Spatie om te laden en laat los om te gooien. Let op
    de wind, de bomen en het water (kost een worp). Een scorekaart telt tegen par.
  - **Pitch & putt aan de Concourslaan.** Zes korte holes op de open grond in het
    Concoursterrein: pitchen naar de green, daar putten. De pijltjes op de green
    laten zien waar de bal heen loopt, en het witte streepje op de meter is de
    kracht voor een rechte slag.
  - **Skatepark Stadspark.** Negentig seconden op een skateboard tussen
    quarterpipes, kickers, een box en rails: ollie, kickflip, heelflip, spins,
    grabs en grinds. Een keten van verschillende tricks telt zwaarder; een val
    kost je de keten.
  - **Karten bij Kardinge.** Drie ronden tegen drie rijders op een eigen
    kartbaan naast Kardinge: gas, rem en handrem. Een lange drift geeft een
    boost. Eerste is goud, tweede zilver, derde brons; er zijn records voor de
    racetijd en de snelste ronde.
- **Meer leven op straat.** Roeiers in een skiff en soms een acht op het brede
  water, vaker iemand op een SUP, studenten die verhuizen met een bankstel,
  matras of plant (op de bakfiets of lopend), bezorgers met een grote kubustas
  (drukker rond etenstijd), Wisselwiel-deelfietsen met een gekleurd voorwiel
  en gammele studentenfietsen die 's nachts geen licht voeren. Een busje van
  Noord-Nieuws rijdt door de stad.
- **Op straat gebeurt iets.** Verkopers van De Reep (E: een krant, twee euro),
  iemand met een bekertje (E: een muntje geven) en Bernhard met de Karretje
  bij de Grote Markt, die graag een praatje maakt. Aan de kade staan
  magneetvissers: help mee trekken en haal van alles uit het water. Soms zit
  er een oude granaat aan: laat hem liggen en meld hem bij de politie voor een
  beloning.

## [0.30.1] - 2026-10-16

### Nieuw
- **Richtingaanwijzers en alarmlichten.** [ en ] zetten de knipperlichten links
  en rechts aan (nog eens: uit), P de alarmlichten; op een controller zijn het
  links, rechts en omhoog op het D-pad. Na de bocht gaat de richtingaanwijzer
  vanzelf uit. Oranje lampjes knipperen op alle voertuigen, ook bij andere
  auto's en fietsers die een bocht maken.
- **Je merkt het als je zwaar gewond bent.** Onder een kwart gezondheid wordt
  het beeld rood aan de randen en grauw, het klopt mee met je hartslag (je hoort
  hem ook) en je loopt trager. Bij beterschap is het meteen voorbij.
- **Muurkroket.** Een snackautomaat bij de snackbars en de stations: drie euro,
  en er rolt een eierbal, kroket of frikandel uit die je een beetje opknapt.
- **Boetes.** Een agent in de buurt ziet het als je de telefoon openvouwt op de
  fiets of achter het stuur, en als je 's nachts zonder licht fietst.
- **Hintbron.** Onder Instellingen kies je of de hints toetsenbord, controller
  of automatisch tonen, in de hele HUD en in het menu.
- **Politiepaarden** laten af en toe een hoopje achter. Er rijden meer fietsen
  in het centrum, en op een reclamebord vraagt iemand of u uit Steden komt of
  naar Stedum gaat.

### Aangepast
- **Een nieuwe wijk** krijgt standaard een korte naamkaart met de stem van Rikus
  en wat er te zien is. De volledige rondvlucht staat onder Instellingen als
  Filmpje bij nieuwe wijken.
- **Eén keycap-stijl:** overal waar een toets staat is het dezelfde witte,
  heldere knop (HUD, hints, kaarten, menu en de kraak-schermen).
- **Het laadscherm** toont steeds één korte regel tegelijk.
- **De Herestraat en andere voetgangersstraten** zijn minder volgestouwd met
  fietsen, rekken en mensen.
- De kaartlabel bij de Apenrots noemt geen echt bedrijf meer.

### Opgelost
- **De minimap stond scheef.** Op gewone schermen (zonder retina, bij 1080p) werd
  hij twee keer zo hoog uitgerekt en stond je onderaan in plaats van in het
  midden; bij het draaien leek de kaart te vervormen. Dat is hersteld en
  wordt voortaan getest.
- De teller "+N in de wacht" bovenin is weg, en "Missie geslaagd" komt
  maar één keer in beeld.
- "Missie geslaagd" verschijnt maar één keer.

## [0.30.0] - 2026-10-15

### Nieuw
- **Handmatig schakelen, driften en motoren.** Onder Instellingen kies je
  Schakelen: Automaat (zoals altijd), Handmatig (. en , of de bumpers van je
  controller) of Handmatig + koppeling (J of L3: zonder koppeling kraakt het
  en de motor kan afslaan). Auto's, bestelbussen, vrachtwagens, de bus en de
  trekker hebben elk hun eigen versnellingen, toerenbegrenzer en motorrem;
  de HUD toont de versnelling (N ook), een schakellampje en MOTOR AF. Driften
  gaat met de handrem: een tegenstuurhulp houdt de slip beheersbaar (uit =
  realistischer), punten en combo's tellen mee en op drie rotondes zijn
  driftzones met medailles. Nieuw in Trap & Toeter: de sportmotor Wadden
  Stormvogel, de naked Hunze Knetter, de Dollard Klassieker en de brommer
  Tweetakt Pruttelaar met koppeling en vier versnellingen (45 km/u; opvoeren
  trekt de aandacht van de politie). Motoren leunen in de bocht, doen
  wheelies en stoppies (Shift) en je vliegt eraf bij een harde klap.
- **Nieuwe HUD, laadscherm en opstartscherm.** De HUD toont alleen wat nu
  telt (instelling HUD: Slim, Altijd alles of Minimaal): sterren alleen als je
  gezocht wordt, geld bij een wijziging, een afslagkaart met de GPS vlak voor
  een bocht, de naam van een nieuwe wijk groot in beeld. De minimap is een
  vierkant linksonder en past zich aan hoe je reist. De kaart heeft een
  keuze voor lopen, fiets, auto, boot, OV en lucht; wegen die niet voor jou
  zijn staan rood gestreept. Bij Doorgaan en lange sprongen komt een
  laadscherm met je verhaal tot nu toe. Het spel opent donkergroen, met
  "Druk op een toets".
- **Routes per reiswijze.** De GPS kent nu lopen, fiets, auto, boot, trein
  en lucht. Te voet en op de fiets blijf je van de snelweg af, een auto van
  fiets- en voetpaden; "Snelwegen vermijden" staat op de kaart bij Auto. Een
  doel klikt vast op de juiste weg, op de brug of eronder. Een boot krijgt een
  route over het water met boeien, de trein een route met "Uitstappen bij" en
  een stationsbord, een heli een lijn om verboden gebied met hoogteadvies en
  een landingsplek. Loop of fiets je toch op de snelweg, of rij je met een
  auto over een fietspad, dan krijg je eerst een waarschuwing en na twaalf
  seconden een ster.
- **Nieuwe menu's.** Alle menu's hebben een rustige, nieuwe stijl: een
  zijbalk met alleen tekst, links de lijst en rechts wat je geselecteerd
  hebt, één hoofdknop per scherm. Het pauzemenu opent met je verhaal en
  "Doorgaan"; Instellingen heeft zes tabs met "Meer opties"; winkel,
  garage, station, telefoon, prestaties, besturing en cheats volgen
  dezelfde indeling. Het hoofdmenu toont je opgeslagen spel en
  verhaalvoortgang.
- **Een spelkalender.** De game speelt in de zomer van 2026: dag 1 is
  vrijdag 14 augustus en Gronings Ontzet valt op vrijdag 28 augustus. Na
  22 september blijft het nazomer. De datum staat onder de klok, speciale
  dagen krijgen een kaartje "Vandaag in Grunn", en KEI-week, Noorderzon,
  de kermis en de markten volgen de kalender. De zon gaat in augustus
  steeds eerder onder.
- **Echte plekken.** Na een val of arrestatie kom je bij het dichtstbijzijnde
  echte ziekenhuis, de dichtstbijzijnde echte huisartsenpost of het
  dichtstbijzijnde echte politiebureau, ook in het Ommeland. Ambulances
  wachten bij echte posten. In het Ommeland staan tankstations, garages,
  winkels en cafés op echte plekken (met verzonnen namen), en parkeerplaatsen
  en parkeerstroken zijn echt: 37.866 vakken waar auto's staan en jij ook
  kunt parkeren.
- **Dorpen en landmarks.** Dorpsstraten en huizen in het Ommeland worden
  met dezelfde bouwers gemaakt als de stad. Kerken, molens, torens en
  borgen hebben een eigen model, 's nachts aangelicht; Bedum heeft zijn
  scheve toren en Garmerwolde zijn kerkruïne.

### Veranderd
- **Realistischer tempo.** Te voet 3 m/s (sprint 6,8), een fiets 25 km/u, de
  fatbike 50, een brommer 45. Auto's trekken rustiger op: 0 naar 100 in
  ongeveer 7,5 seconden. Springen is een halve meter, normale zwaartekracht.
  Missietijden, medailles, de politie en de tegenstanders zijn daarop
  afgestemd. Straatbomen zijn 10 tot 19 meter, de harmonicabus 18 meter, de
  rondvaartboot 14 en het skûtsje 15 meter; de trekker, vrachtwagen,
  ambulance, sloep en het perron zijn bijgewerkt.
- **Onder de motorkap:** de kaart is nu in de Nederlandse RD-meters en in
  tegels die onderweg worden geladen. Je merkt het aan een snellere start
  (de kaart staat 1 seconde eerder klaar) en iets minder geheugen. Je
  opgeslagen spel wordt vanzelf omgezet.

### Opgelost
- Het winkelcentrum Paddepoel had bij de nieuwe coördinaten kapotte
  glazen luifelhoeken; dat is hersteld en wordt voortaan getest.

## [0.29.0] - 2026-10-15

### Nieuw
- **Het Ommeland werkt nu net als de stad.** De politie rijdt er over de
  wegen, zet wegblokkades op en komt met boten op het water. Bruggen hebben
  railings waar je tegenaan botst, dorpsmeubels en wereldeinden zijn massief
  voor iedereen. Verkeer verdwijnt niet meer vlak voor je neus bij de
  stadsrand. Op de kaart staat een Ommeland-laag met dorpsuitjes en gevonden
  wereldeinden. "Waar staat hij?" in de garage noemt het dorp.
- **Klinkt als platteland:** vogels, krekels 's nachts, kabbelend water en
  meer wind; boerenverkeer is te horen en trekkers klinken als een diesel.

### Veranderd
- **Gras remt minder.** Een auto houdt op gras zo'n driekwart van zijn
  topsnelheid en slingert minder. Het geldt nu voor iedereen, ook voor de
  politie.
- **Water in het Ommeland** heeft één duidelijke regel: diep water = zinken
  of zwemmen, de rand van een meer = waden, een sloot = een kuil.
- **Ook de interne namen heten nu GDE.** Saves, instellingen en prestaties
  staan onder nieuwe sleutels (`gde-*`); bij de eerste start worden ze
  eenmalig gekopieerd, je verliest niets. De desktopapp bewaart alles
  voortaan in de map `GDE Groningen` (eenmalig gekopieerd uit de oude
  app-map; die blijft staan, zodat terug naar 0.28 ook nog kan).
- **Licenties.** De code valt onder de GPL-3.0 (of later), de eigen inhoud
  (stemmen, muziek, verhaal) onder CC BY-NC-SA 4.0; de naam GDE en het logo
  niet. *Over* in het startmenu zegt het ook.
- **De aftiteling** noemt Tammo en Tessa nu als personages.

## [0.28.0] - 2026-10-05

### Veranderd
- **De stemmen praten nu Gronings.** Tammo, Tessa, Rikus, de Stadjers op straat, de agenten, het nieuws, de radio en alle bijbaantjes zeggen hun regels in het Gronings (de Friezen en de toeristen blijven zoals ze waren). De ondertitels veranderen niet: die blijven Nederlands tot je de streek *Gronings ondertiteld* aanzet. Alle opnames zijn opnieuw gemaakt; de gesproken spelling staat in `scripts/gronings_spoken.json`.
- **Cheats kritisch bekeken.** *Voertuig hier* heeft geen eigen plaatsing meer: het is dezelfde bezorging als "Laten afleveren" (garage en telefoon), alleen gratis, meteen en pal naast je (nooit in een gebouw, boten alleen op water, de heli met ruimte voor de rotor). Je stapt er niet meer automatisch in. *Geld uit de muur* is weg (verdienen kan genoeg, en het zette je prestaties voor de hele sessie uit); oude saves worden bijgewerkt. Teleporteren en Voertuig hier werken niet meer met de politie op je hielen. Slow-mo en Zomer? Ja. lekken niet meer door na uitzetten of laden. Hints bij op-slot-cheats noemen nu de verhaalstap bij naam.
- **Het Escape-menu is weer gewoon een menu.** De vouwtelefoon-rand eromheen (rand, scharnier, cameragaatje, statusbalk en de uitvouw-animatie) is weg. Telefoon en Spullen blijven als onderdelen van het menu; oproepen en berichten verschijnen nog steeds op de dichtgevouwen telefoon.
- **Het Escape-menu noemt het nu "Cheats"** in plaats van "Streken".

### Opgelost
- **De kaart stond uitgerekt.** Het menu bepaalde zijn afmetingen pas na het
  openen, waardoor het kaartbeeld in een andere verhouding werd getoond.
- **De harde piep.** Het geluid van "doel gezet" werd elk beeld opnieuw
  afgespeeld zolang je een doel had. Nu hooguit eens per 2 seconden, en zachter.
- **Minder stotteren op "Heel ver":** nieuw landschap hoeft de grafische
  buffers niet meer opnieuw aan te maken.
- **De GPS in het Ommeland** raakt de route niet meer kwijt: wegen met een
  fietsstrook, wegen binnen de stadsgrens en eenrichtingswegen ontbraken of
  werden verkeerd gelezen. Alle 10.711 wegen zijn in een simulatie nagereden.
- **Voertuigen botsen in het Ommeland** zoals in de stad (schade en geluid) en
  rijden niet meer door schuren en boomstammen. Ook de camera kijkt er niet
  meer dwars door gebouwen heen. Boomstammen zijn massief en AI-auto's stappen
  uit.
- **Cheats:** Slow-mo loopt niet meer door na uitzetten en wacht tijdens
  missies, "Zomer? Ja." laat de storm niet meer hangen na laden, en teleporteren
  en Voertuig hier werken niet terwijl de politie je zoekt.

## [0.27.1] - 2026-10-05

### Nieuw
- **Dark trap op G-Music:** "Koplampen in de Mist" van Lil Polder, 's nachts
  (ook op Nachtstreek).

### Opgelost
- **Wisselen tussen Tammo en Tessa blijft niet meer hangen.** Na hooguit
  8 seconden wisselt het op een veilig moment, ook als het spel traag loopt
  of er nog een melding in beeld staat.
- **Een overgeslagen missie telt pas als je hem wint.** Hij gaf stilletjes de
  prestatie "klaar", waardoor de aftiteling te vroeg kon komen.
- **De skûtsje kan niet meer vastlopen** als je W vasthoudt bij "SEIL LOS!".
- **Zwemmen in smalle sloten:** je kunt er altijd weg zwemmen. Op 17 plekken in
  de stad zat je vast.
- **Over een reling het water in springen** teleporteert je niet meer.
- **De geheime kamer in de Martinitoren** sluit na 9 seconden echt, ook bij
  slow motion, en de camera wordt altijd losgelaten.
- **Laden zet alles netjes terug:** een lopende quiz, missie of treinrit, de
  winkel, de camera, en je tellers beginnen bij nul als de save ze niet kent.
  Ook zwemmen, klimmen, springen en op een autodak staan worden gewist.
- **Fjord Frituur:** als je tijdens een dienst doodgaat of wordt gearresteerd,
  krijg je wat je al verdiend had.
- **Kleding klopt na laden:** een oudere save hield outfits uit je huidige
  sessie vast, zoals de incognito-outfit voor H6.
- **Opslaan:** de garagevolgorde, de Streken en de radio zorgen nu ook voor een
  autosave.
- **Duiven als Tessa:** de intro noemt de juiste naam.
- **Dood of gearresteerd tijdens een duivenvlucht:** de vlucht stopt eerst.
- **Een missiemarker gaat niet meer af midden in padel of een activiteit.**
- **Ome Jans bromfiets** is na de koeienmissie weer gewoon verkeer.
- **Een telefoongesprek** wordt niet meer twee keer afgesloten.

## [0.27.0] - 2026-10-04

Een grote speeltestronde met Maus. De hoogtepunten:
- **De telefoon is een vouwtelefoon:** de Pixie Vouw 11. Opengevouwen is het
  het Escape-menu, dichtgevouwen zie je oproepen en berichten. De oude
  telefoon onder T is weg.
- **Spullen:** een inventaris in het menu met alles wat je hebt.
- **Springen en klimmen:** over hekken en heggen, en op het dak van auto's.
- **Het Ommeland leeft:** echte auto's, trekkers, fietsers en een quad,
  navigatie over de landwegen, wegen zoals in de stad, en weilanden met randen.
- **De game is 18+:** bloed, burgers en agenten die doodgaan, en de krasloten
  zijn terug.
- **Streken:** een cheat-onderdeel in het menu.
- **Natuurlijkere dialogen**, een kortere koeienmissie, en de aftiteling pas
  helemaal aan het eind.
- **Snelle boten** met upgrades bij de werf, en een skûtsjerace die te winnen is.
- **Meer muziek op G-Music:** drill, punk, eurodance en Grunneger rock.

### Nieuw
- **De Pixie Vouw 11.** Tammo en Tessa hebben een vouwtelefoon. Esc vouwt
  hem open: dat is het menu, met de stad wazig erachter, gedempt geluid en
  G-Music zacht door. Een binnenkomende oproep of een bericht staat op de
  dichtgevouwen buitenkant; Esc opent dat gesprek. Contacten (Berend, Henk,
  Mam, Jelle, je maat) en Berichten staan onder Telefoon. De oude telefoon
  onder T is weg; wat erin zat staat nu in het menu (Te doen, Kaart, Garage).
- **Spullen.** Een inventaris in het menu: geld, wapens met munitie,
  werpspul, kleding, meubels thuis met hun voordeel, kaarten en
  verzamelingen, en upgrades. Wat je nog niet hebt blijft verborgen; per
  soort zie je hoeveel je er hebt ("12 van 40").
- **Springen en klimmen.** Met Spatie spring je over hekken, heggen, lage
  muurtjes en paaltjes, en klim je op het dak van een auto. Van een rijdende
  auto val je af. Busjes, bussen en muren houden je tegen.
- **Snelle boten en de werf.** De speedboot haalt 90 km/u, de rubberboot 58.
  Bij de botenverhuur zit nu een werf: met R koop je een snellere motor,
  een raceschroef, een groter roer of laat je de romp maken.
- **Het politiepaard is te berijden.** Je zit in het zadel, met een
  paardicoon en galop onder Shift.
- **Quad.** Bij boerderijen in het Ommeland staan quads die je kunt
  meenemen, en boeren rijden er soms op over de landwegen. Hij rijdt
  makkelijk door de wei. Te koop bij de autodealer als Wierde Quad.
- **Zichtafstand "Heel ver"** (Instellingen › Beeld): op een sterke
  videokaart kijk je nu anderhalf keer zo ver over de stad en het Ommeland:
  900 meter in plaats van 600. Kies je de voorinstelling Hoog, dan krijg je
  hem meteen; standaard blijft de zichtafstand Ver.
  Hapert het beeld, dan gaat de zichtafstand vanzelf even terug naar Ver.
- **Wegen in het Ommeland zien eruit als in de stad**: hetzelfde asfalt met
  steentjes, slijtsporen en vlekken, dezelfde witte strepen (de
  middenstreep van een provinciale weg doorgetrokken, kleinere wegen 3 m
  streep en 6 m gat) en een grindberm langs de weg; in de dorpen een
  stoeprand met tegels.
- **Streken: een beetje vals spelen.** Een nieuw onderdeel in het
  pauzemenu, tussen Prestaties en Instellingen, met 21 streken. Vanaf het
  begin: *Overal en nergens* (kies een plek op de kaart en je staat er, op de
  dichtstbijzijnde weg, in de stad en in het Ommeland, met je auto als je
  erin zit), *Voertuig hier* (je eigen voertuig meteen naast je, of een
  stukje opzij als het daar niet past; een boot alleen op het water, de heli
  alleen met ruimte voor de rotor), lage zwaartekracht, grote koppen,
  Gronings ondertiteld, altijd zomeravond, nachtstad en geen verkeer. Het
  verhaal speelt er meer vrij (Fietsenstad, Slow-mo bij botsingen,
  Duivenstorm, *Zomer? Ja.*, Geen politie, Eeuwige eierbal, Frituurvet-wegen,
  Turbo-Escapade), prestaties nog een paar (Stuiterwagens, De dag vliegt, Vol
  magazijn), en na het verhaal Geld uit de muur en Showroom (elk voertuig via
  Voertuig hier). Wat nog op slot zit, staat er als ??? met een hint; een
  nieuwe streek krijgt een kaartje. Wat je vrijspeelt blijft in je save en
  ook voor een nieuw spel.
- **Streken en missies.** Streken die het spel veranderen, wachten tijdens
  missies, filmpjes, uitdagingen, bijbaantjes en minigames, en gaan daarna
  vanzelf weer door. Grote koppen, Gronings ondertiteld en Duivenstorm blijven
  aan.
- **Streken en prestaties.** Zolang er een streek aan staat die het spel
  verandert, kun je geen prestaties halen en tellen je totalen niet door.
  Het menu zegt dat er ook bij. Teleporteren, Voertuig hier en de streken
  die alleen het uiterlijk veranderen laten prestaties aan. Na Geld uit de
  muur staan prestaties uit tot je een save laadt.
- **Grunneger rock op G-Music:** "Trots op mien grond" van Wierde Wind, overdag.
- **Eurodance op G-Music:** "Zomerse droom in de Stad" van DJ Dageraad feat. MC Zernike.
- **Punk op G-Music:** "Hatchback op de Ring" van De Uitlaatjes, overdag.
- **Twee drillnummers op G-Music:** "Geen stoplicht houdt ons tegen" (Ringweg Drillers) en "Goud in de Nacht" (Nachtbus Nino, 's nachts ook op Nachtstreek).

### Veranderd
- **De bus rijdt als een bus**: kleinere draaicirkel, betere remmen, stabiel
  in de bocht en een camera verder naar achteren. De busdienst rijdt een
  rondje zonder keren, en je wacht hooguit een halve minuut bij een halte.
- **De toeter is harder.**
- **Duiven met Tessa:** druk E bij de duiven en Tammo neemt het over.
- **De skûtsje klinkt als een zeilboot**, met kraken, boeggolf en klapperende
  zeilen in plaats van een motor.
- **De game is 18+: alles wat voor PEGI 16 weg moest, is terug.** Bloed en
  rondvliegende ledematen in Carmageddon-stijl, met de instelling "Bloed en
  ledematen" (standaard aan). Burgers gaan weer dood door auto's, treinen,
  wapens en explosies, kogels en de richthulp raken iedereen, en agenten
  gaan dood in plaats van "uitgeschakeld". De uitslag van een missie toont
  weer de kills; een save met knock-outtellers wordt omgezet naar kills.
  Rook & Geluk verkoopt weer kraskaarten en loten met de kras-animatie; de
  spaarkaart blijft. Kiekdoar zegt weer "gewond". De stuntavond van H3
  blijft non-letaal, met sterretjes. Verwachte leeftijd: PEGI 18 / USK 18
  (docs/LEEFTIJD.md).
- **Natuurlijkere dialogen.** Maus vond dat sommige verhaalregels nergens
  op sloegen. Daarom zijn ongeveer 120 regels herschreven, ingesproken met
  dezelfde stemmen. Regels die vóór een missie klinken, verklappen niets
  meer uit de scène erna. Niemand antwoordt nog op iets wat niet gezegd is.
  Tammo houdt geen betogen meer. Het geforceerde Gronings is eruit, en
  grappen komen niet meer drie keer achter elkaar terug. De feiten kloppen
  weer: ze wonen in Paddepoel met een garage, het verhaal duurt twee weken,
  en Rikus wil de eerste friet en krijgt de tweede. Wat er veranderde en
  waarom staat in `docs/verhaal/DIALOOG-REVIEW.md`.
- **Elke wijk klinkt anders.** Als je een wijk voor het eerst binnenkomt,
  zegt Rikus een van twee à drie regels die bij die wijk passen. 38 wijken
  en buurten hebben nu een eigen regel; de andere buurten krijgen de regels
  van hun wijk. Een regel komt niet terug zolang je hem pas gehoord hebt.
  Tammo en Tessa hebben acht nieuwe wijkgesprekken.
- **De Koe van Ome Jan is te volgen.** Jelle legt aan de telefoon uit
  waarom Durk en Douwe Geertje meenamen: ze wilden hem toch nog iets laten
  winnen, op de keuring in Ljouwert. Het slot vertelt hoe het met de
  tweeling afloopt. De missie is ook eenvoudiger en
  korter: de schuur ligt op een minuut rijden van het erf, je maakt Geertje
  los met E (ook vanuit de auto) en rijdt haar naar huis. Ze rent mee met
  wat je ook rijdt, en als je wegloopt wacht ze op je. Rammen hoeft niet:
  na een minuut rijden Durk en Douwe vanzelf de sloot in. De HUD geeft elke
  stap met een marker, laat zien of Geertje meeloopt, telt de rammen (0/3)
  en waarschuwt als de trekker vlak achter haar zit.
- **Na een gewonnen uitdaging weet je wat je nu moet doen.** Je krijgt
  een bericht, en de GPS wijst meteen naar de dichtstbijzijnde uitdaging
  zonder medaille (niet naar de uitdaging die je net deed). Zijn ze allemaal
  gedaan, dan zegt het bericht dat ook. Dit geldt voor alle uitdagingen na
  het verhaal.
- **De aftiteling komt pas aan het eind.** Na het verhaal zie je de epiloog,
  "Wij tweeën vóór Grunn." en de Fjord Frituur. De aftiteling, het logo en
  "Einde" wachten tot alle 18 missies gehaald zijn en alle uitdagingen na het
  verhaal gedaan zijn. Een overgeslagen missie telt pas als je hem alsnog
  haalt. Overzicht en Te doen tellen af ("Nog 3 uitdagingen van Jelle tot het
  einde"). De aftiteling speelt één keer en staat daarna onder Overzicht
  (Aftiteling bekijken). Wie het verhaal al uit had houdt alles en krijgt de
  aftiteling bij de eerstvolgende kans als alles al gedaan is.
- **Onderduiken met de trein gaat echt het Ommeland in.** De kaartautomaat
  zet de dorpen bovenaan ("Onderduiken"), een ritje binnen Stad telt niet
  meer, en in het dorp lopen Tammo en Tessa eerst even naar het eerste
  dorpsuitje. Daar, tussen de koeien, speelt hun scène.
- **Eén radiozender: G-Music.** Geen lijst met zenders meer, maar één
  station met korte programma's die de klok in het spel volgen: *Proat in
  de ochtend* (06:00-10:00, vlot, elke twee nummers Geesje met het nieuws,
  het verkeer of het weer), *De hits* (10:00-18:00, vooral muziek met af en
  toe Kiekdoar-nieuws), *Avondproat* (18:00-22:00) en vanaf 22:00
  *Nachtstreek*, met Rikus en zijn rustigere streekmuziek door een oude
  radio. Alle praatjes zijn bestaande opnames. N zet de radio aan of uit, te
  voet en in elk voertuig; op de controller is dat LB in een voertuig, en
  Instellingen › Geluid heeft een knop Aan/Uit naast het volume. B doet
  niets meer. De melding bij een nieuw nummer noemt de zender en het
  programma. Rikus' telefoontjes onderbreken een praatje net als eerst. Een
  save met een oude zender zet de radio aan; stond hij op uit, dan blijft
  hij uit.
- **Grotere knoppen onderin het pauzemenu.** Hoofdmenu, Afsluiten en
  Opnieuw beginnen zijn nu echte knoppen in plaats van kleine linkjes.
  Opnieuw beginnen staat apart onder een rode lijn en vraagt nog steeds
  eerst om bevestiging. Op een Steam Deck (1280×800) past het hele menu
  zonder scrollen.

### Opgelost
- **De skûtsjerace is te winnen.** Jelle liep altijd uit; met een goede
  koers win je nu. Beide skûtsjes liggen al klaar bij de start, en onder een
  brug kruip je niet meer.
- **Geen vreemde piep meer** bij radio-jingles en oproepen.
- **Achterom kijken (Q) werkt ook bij hoge snelheid.**
- **Het hoofdmenu toont de Pleiadenlaan zoals in de game**, met bomen,
  straatmeubels en naambordjes.
- **Voetstappen klinken altijd**, op elke ondergrond, met een landingsgeluid na
  een sprong.
- **Een overgespoten politieauto krijgt echt de nieuwe kleur.**
- **De kaart flikkert niet meer bij inzoomen.**
- **Navigatie in het Ommeland volgt de wegen.** De route op de minikaart,
  de kaart en de lijn op de weg loopt nu over de landwegen en sluit netjes
  aan op de straten van Stad, ook naar boerderijen ver in de polder. Geen
  rechte strepen meer dwars door de weilanden, geen routes die ineens
  ophouden, en wie van de route afwijkt krijgt meteen een nieuwe. Sta je
  midden in een weiland, dan wijst de lijn je eerst naar de dichtstbijzijnde
  weg.
- **Geen plotselinge noodstops meer in de wei.** Over gras rijd je wat
  langzamer, maar je remt niet meer ineens af; een smalle sloot is een hobbel
  in plaats van een muur. Alleen in een maar of kanaal kom je echt vast.
- **Echte voertuigen in het Ommeland.** Auto's, bestelbussen, trekkers en
  fietsers op de landwegen zijn dichtbij echte voertuigen: je kunt ze kapen,
  van de fiets duwen, rammen en in elkaar rijden, net als in de stad. In de
  dorpen staan auto's langs de stoep en bij de boerderijen staan trekkers
  die je kunt meenemen.
- **Laten afleveren werkt nu ook in het Ommeland.** De bezorger zet je auto
  in de berm van de dichtstbijzijnde landweg neer, in plaats van te melden
  dat hij nergens kan parkeren.
- **Geen huizen en schuren meer midden op de weg in het Ommeland.** Een
  gebouw dat op een weg uitstak wordt aan die kant ingekort, en een aanbouw
  of gebouw dat er echt op stond is weg.
- **De ringweg ziet er weer heel uit.** Waar de ring een tunnel of verdiepte
  bak in duikt, flikkerde het gras en de grond door het asfalt heen; dat is
  weg. De grasbermen van de dijken en viaducten liggen niet meer over een
  weg ernaast, en hun voet knippert niet meer met het gras eromheen.
- **Geen bomen, heggen, hekken en riet meer op de wegen in het Ommeland.**
  Alles in het buitengebied blijft nu van de weg, de berm, fietspaden en
  opritten af; ook de bomenrijen in de verte stoppen waar een weg ze kruist.
- **Je kunt in het Ommeland weer rakelings langs tegenliggers rijden.** Auto's,
  trekkers en fietsers daar botsten al op meer dan een meter naast hun
  carrosserie; nu tellen ze, net als in de stad, alleen nog hun echte vorm.
- **Koplampen en achterlichten blijven aan de auto vast.** In verdiepte en
  verhoogde stukken van de ring en op hellingen hing de lichtbundel niet meer
  op straatniveau of in de lucht, maar volgt hij de hoogte en helling van de
  auto. Verkeer uit het Ommeland keert nu om voor het de stad in rijdt.
- **Uit het water klimmen doe je nu met Spatie** (A op de controller). E is
  voor instappen: zwem je naast een boot langs de kade, dan klim je met Spatie
  de kade op en met E aan boord, in plaats van per ongeluk in de boot.
- **H6: allebei in het zwart.** Koop je zwart incognito, dan trekken Tammo
  en Tessa het meteen allebei aan (ook na het laden van een spel), niet pas
  als je in een voertuig stapt.
- **H6, de kraak, is eerlijker en duidelijker.** In zaal 3 staat boven je
  hoofd wat de volgende laser vraagt (bukken met Ctrl, springen met Spatie,
  wachten of met het gat meelopen), de lasers zijn iets minder streng en na
  twee keer piepen zet Tessa er al één uit. De drie minuten lopen niet door
  terwijl je teruggestuurd wordt, en zijn ze toch om, dan zet Tammo de
  camera's nog één keer anderhalve minuut op herhaling. Een tweede poging
  slaat het hele plan-gesprek over en gaat meteen naar de keuze. Op de
  vlucht over het water zit er twee sterren politie achter je in plaats van
  drie.
- **De camera's bij het museum staan weer op de kaart.** Ze werden
  geplaatst langs de route vanaf waar je de missie toevallig startte, en
  konden zo buiten de bouwtekening of in het kanaal belanden. Nu staan ze
  altijd op droge grond langs de route vanaf het startpunt. De verhaaltest
  controleert dat, en ook dat geen enkele filmcamera buiten de wereld staat.
- **Je auto laten afleveren werkt nu ook in het Ommeland.** De bezorger
  zocht alleen een parkeerplek in de stad en gaf het buiten de stad op; nu
  zet hij je auto in de berm van de dichtstbijzijnde landweg. Een auto die
  je in het Ommeland hebt geparkeerd staat er na het laden ook nog.
- **"US MEM VET" zit vast op de tankwagen.** De letters op de tank deinden
  niet mee met de vering; nu kantelen en veren ze mee met de wagen.
- **H11: ze drinken echt.** Bij het proosten houden Tammo en Tessa hun glas
  rechtop bij het klinken, brengen het daarna naar hun mond en nemen een
  flinke slok met het hoofd achterover, in plaats van het glas naast hun
  wang te houden.
- **H16: de Escapade terugpakken telt.** Stap je zelf in de gestolen
  Escapade, of zet je hem klem zodat hij een paar tellen stilstaat met jou
  ernaast, dan is hij gestopt: Durk en Douwe vluchten en de trein gaat
  zonder hem. Klem zetten vlak bij de trein laadt hem niet meer alsnog in.
- **H18, de finale, is te winnen.** Het vuurwerk bij de kraam raakt minder
  vaak en kost minder tijd. De trekker-limo van Jelle bleef soms eindeloos
  staan aan het eind van een straat waar zijn route niet verder kwam; nu rijdt
  hij door. Tammo fluit de duiven al als je een derde van de meter hebt
  geramd, als je 25 seconden vlak achter de trekker blijft of als je hem
  klemzet, en dat staat in de opdracht. Geen politie meer tijdens de
  achtervolging, meer tijd en ruimte om bij te blijven, en vier in plaats van
  tweeënhalve minuut terug naar de kraam.
- **H13: de zoen op het voordek, niet op het dak.** Op de rondvaartboot
  stonden Tammo en Tessa midden onder de glazen kap, met hun hoofd erdoorheen.
  Nu staan ze in de open punt voor de kap, op de vloer van de boot, en daar
  leunen ze ook samen over de reling.
- **Fierljeppen reageert weer op Spatie.** Tijdens het mikken liep er een
  camerashot, en dat slikte elke Spatie in alsof je een filmpje wilde
  overslaan (daarom werkte het pas weer na "Zet me vrij"). Dat shot laat
  Spatie nu door. En een knop die nog focus had van een kaartje of menu
  maakt van Spatie of Enter geen klik meer zolang je speelt.
- **De ringweg-race (H9) vraagt een snelle auto.** Starten in de
  frituurvet-tankwagen of op de fiets kan niet meer: je hebt een
  sportwagen nodig, of een auto die 200 km/u haalt. De Escapade haalt dat
  pas na een tuning-upgrade bij Knal & Kolder. De stap ervoor wijst de weg:
  de Escapade halen en opvoeren, of een sportwagen kopen. Kom je in het
  verkeerde voertuig aan, dan zegt Tessa wat er mis is ("Met die vetwagen
  win je geen race. Haal je snelste auto.").
- **De KEI-weekrace (H5) rijd je op een gewone fiets**, niet op een
  fatbike of te voet. Bij de rondvaart (H13) stap je uit je eigen boot en
  in de rondvaartboot; de route wijst nu ook echt naar die boot.
- **Geleende voertuigen gaan terug.** Na H1 rijdt Berend zelf weg in zijn
  bakkie. De decorauto (H7) en de tankwagen (H8) blijven op hun plek, en
  de rondvaartboot (H13) blijft aan de kade. Je loopt verder, en de route
  gaat eerst langs je eigen vervoer als de volgende stap ver weg is.
- **Vuurwerk en de jachtgeweer maken weer geluid.** Een drukke frame
  (schoten, voetstappen, vogels) gooide alle geluiden na de eerste acht
  weg; die spelen nu een frame later. Elk schot is een eigen geluid, ook
  als de kogel meteen raakt. Vuurpijlen fluiten bij de lancering, het
  vuurwerk van H18 fluit naar beneden en knalt. Vuisten en een leeg
  magazijn hebben nu ook een geluid. 
ode scripts/weapon_audio_test.mjs`
  controleert dat elk wapen zijn geluiden heeft.
- **Het jachtgeweer schiet waar het vizier staat.** Door de scope vliegt
  de kogel vanaf het oog, recht langs het kruisje: zonder hand-afwijking,
  spreiding of aim assist, en het vizier kijkt waterpas.

### Verbeterd
- **Heggen en hekken in het Ommeland houden je tegen.** Je loopt er niet
  meer dwars doorheen; met Spatie spring je eroverheen, net als over de
  hekjes in de stad. Door een hek op de dam loop je gewoon het land op.
- **De weilanden in het Ommeland hebben echte randen.** Langs de sloten
  ligt een lage, donkere grasrand met hier en daar een pol pitrus, de
  weiden staan achter prikkeldraad op houten palen, langs de polderwegen
  loopt een afrastering achter de berm met af en toe een hek naar het
  land, en soms staat er een heg of een houtwal tussen twee percelen.
  Op Laag is het wat kaler, zodat het spel net zo soepel blijft lopen.
- **Twee kamers in de flat.** Tammo en Tessa huren de flat als huisgenoten,
  dus nu heeft elk een eigen kleine slaapkamer met een eenpersoonsbed:
  Tammo's kamer naast de gang, die van Tessa achter de keuken. Lift, gang,
  woonkamer en de glazen gevel zitten waar ze zaten. Je slaapt in je eigen
  bed, als Tammo of als Tessa; het andere bed zegt beleefd dat het niet jouw
  kamer is. Elke kamer heeft een kledingkast. EIKEA's Sloapstee is nu een
  setje van twee eenpersoonsbedden, met dezelfde bonus.
- **Je garage laat zien wat je hebt.** De garage onder de flat heeft 18
  vakken voor auto's (plus het eigen vak van de Escapade). Heb je er meer,
  dan wachten de rest in de parkeerlift. Het paneel bij de deur heet nu
  "Kies welke auto's in de garage staan": je ziet welke auto in welk vak
  staat en welke in de lift wachten, en je haalt er een naar voren. Die
  keuze blijft in je save. Een vreemde auto in een vak blokkeert dat vak
  niet meer voor de rest: de volgende auto krijgt een vrij vak. In het
  Garage-menu staat bij elk eigen voertuig waar het thuis staat: "vak 7",
  "in de parkeerlift", "langs de stoep", "in het fietsenrek", "aan jullie
  steiger" of "op het helidek". Voertuigen die nog niet van jou zijn, heten
  nu duidelijk "Te koop · €…", vrijgespeelde specials "Vrijgespeeld", en de
  kop telt van jou, te koop en op slot apart.
- **Minder herhaling op de radio.** Een nummer dat je net hoorde, komt pas
  terug als ruim de helft van de andere nummers is geweest, ook in een
  nieuwe sessie. Nummers die lang niet speelden, komen eerder. 's Nachts
  draaien de nachtnummers vaker, en Nachtstreek heeft een eigen, rustigere
  lijst. Er zit niet meer tussen elk nummer een jingle, en nooit twee keer
  dezelfde achter elkaar.

### Verhaal
- **Het verhaal brengt je weer thuis.** Wachten tot middernacht voor de
  museumkraak doe je nu in de flat in Paddepoel, niet meer bij Henk in de
  garage. Ga naar huis, met de lift naar boven, en even later volgt een
  kort scènetje op de bank. Even slapen tot de avond mag ook: de scène komt
  als je wakker wordt. Henk belt tijdens het wachten: hij heeft een zender
  in de Escapade gezet (die heb je in H16 nodig), vraagt niet waarom jullie
  nog op zijn en gunt je één koekje. Een missie die het donker nodig heeft,
  stuurt je voortaan ook naar huis in plaats van naar een garage.
- **Nieuw: de flat inrichten bij EIKEA.** Na Berend (H1) slapen Tammo en
  Tessa nog op een luchtbed. Rij met de Escapade (of een andere auto) naar
  EIKEA aan de Sontweg. Bij het laadperron volgt een scène: het lijstje, de
  kast die niet in de lift past, en wie de kamer met uitzicht krijgt. Daarna
  staan er drie dozen op je dak. Een flinke klap onderweg kost een doos:
  eerst de lamp, dan de boekenkast, de bedden als laatste. Thuis gaan de
  dozen met de lift naar boven en zet je alles in elkaar ("Er blijft één
  schroefje over"). Wat heel aankomt, staat in de flat met zijn bonus:
  Sloapstee, Buukenkaas en Lichtje Tjoek. Overslaan geeft ze ook. Een oude
  save die al verder is, slaat deze stap over. Alle nieuwe zinnen zijn
  ingesproken.
- **Een avond thuis.** Tussen de fatbikes (H12) en de rondvaartboot (H13)
  zit een nieuwe, rustige stap: Tessa vraagt of Tammo naar huis komt, en op
  de bank overhoort ze haar gids voor morgen. Met nieuwe stemmen. Een oude
  save die al verder is, slaat hem over.
- **Een klein lampje in september.** In het slot van het verhaal heeft
  Rikus één zin meer over de elfde verdieping in Paddepoel.

## [0.26.1] - 2026-10-04

### Opgelost
- **De kaart in het pauzemenu flikkert niet meer bij het zoomen.** Zolang
  de tegels van de nieuwe zoomstap nog niet klaar waren, zag je alleen het
  grove stadsoverzicht op een kale weide, en in het Ommeland helemaal niets.
  Op een groot scherm met een hoge resolutie paste één beeld niet eens in de
  tegelcache, waardoor zichtbare tegels elk frame opnieuw getekend werden. Nu
  blijft het laatste complete beeld eronder liggen, verschoven en geschaald
  naar de nieuwe stand, en worden zichtbare tegels nooit weggegooid.
- **Geen zwarte flitsen meer.** Als de automatische resolutie een stap
  zette, was het scherm één frame helemaal zwart. Dat gebeurt niet meer.
- **De automatische resolutie blijft rustig** op een snelle videokaart: hij
  schakelt alleen nog terug als de videokaart echt een paar seconden achter
  elkaar te druk is, en springt niet meer heen en weer.
- **Geen grote hapering meer bij de eerste luchtballon**: die wordt nu al
  tijdens het laden voorbereid.
- **De minimap draait weer vloeiend mee** in plaats van te stotteren.
- Een verloren grafische context komt nu in het foutrapport.

## [0.26.0] - 2026-10-04

### Veranderd
- De kaartautomaat op het station toont alleen nog stations waar je echt
  heen kunt; de grijze "Verder weg"-lijst buiten het speelgebied is weg.

### Verbeterd
- De uitlegkaartjes voor nieuwe spelers tonen de knop van je controller als
  je die het laatst gebruikte, en anders je eigen toetsindeling, net als de
  andere toetshints.
- Geen haperingen meer in de HUD na een sprong of bij snel rijden over de
  ring: de minimap tekent nieuwe stukken Ommeland in de rusttijd tussen
  frames, en instappen, een nieuwe melding, een ander wapen of doel en een
  nieuw nummer op de radio dwingen geen extra opmaakberekening meer af.
- Het spel is 17 MB kleiner: 746 stemopnames die nergens meer werden
  gebruikt zijn weg (`scripts/audio_unused.mjs`).
- Minder haperingen op de ring: viaducten, taluds, keermuren, vangrails en
  tunneldaken worden nu in de achtergrond opgebouwd. Na een sprong over de
  ring kost het wegennet de helft minder tijd per frame en geen frames
  meer van 8 ms of langer.
- De portretjes van Tammo en Tessa in de HUD worden bewaard, zodat het spel
  ze bij een volgende start niet opnieuw tekent (alleen na een nieuwe outfit
  of een nieuwe versie).
- Geen hapering meer als je voor het eerst instapt: het plaatje van je
  voertuig bij de snelheidsmeter wordt vooraf en in de rusttijd tussen
  frames gemaakt (je eigen Escapade bij de start, en elk voertuig waar je
  naartoe loopt).
- De toetsen onder de heli-HUD volgen je eigen toetsindeling.

- **Netter Grunn**: een stoep op een oprit hangt niet meer boven de rijbaan
  van een lagere oprit, minder gaten langs het water, en de galerijflats in
  Paddepoel en het tankstation flikkeren niet meer.

### Opgelost
- In de browser sloot Ctrl+W het tabblad als je bukte of met de heli
  omlaag ging terwijl je W vasthield. In de webversie zitten bukken, heli
  omlaag en pikken nu standaard op C (koeren op G); de desktopversie houdt
  Ctrl. Besturing en alle toetshints tonen de toets van jouw versie, en de
  drie ingesproken tips die "Ctrl" zeiden noemen geen toets meer.
- Kiekdoar meldt niet meer dat een agent of voetganger "gewond" is: ze gaan
  tegen de vlakte of van de sokken, en staan weer op (opnieuw ingesproken).
- Je eigen boot liep vast net buiten de stad in het smalle kanaal aan de
  noordkant; nu vaar je uit alle zeven kanalen het Ommeland in en weer
  terug (
ode scripts/boat_edge_sim.mjs`).

## [0.25.0] - 2026-10-04

### Nieuw
- **Uitleg voor nieuwe spelers:** korte tips op het moment dat je ze nodig
  hebt, één tegelijk en elk maar één keer: je eerste klus en waar je heen
  moet, geld en winkels, zelf een doel kiezen op de kaart, en Te doen. Speel
  je vaker zulke games, zet ze dan uit onder Instellingen › Weergave ›
  "Uitleg voor nieuwe spelers".
- **Foutrapport** onder Instellingen: gaat er iets mis, dan schrijft het spel
  dat op in een logboek op je eigen apparaat. Je kunt het kopiëren of, in de
  desktopversie, als bestand opslaan om mee te sturen met een melding. Er
  wordt niets verstuurd.
- **Save-garantie:** elke save heeft nu een versienummer, en oudere saves
  worden stap voor stap bijgewerkt als je ze laadt. Saves vanaf 1.0 blijven
  werken in elke latere versie. Voor de eerste bijwerking bewaart het spel
  een kopie van je oude save.
- **Twee Steam-trailers.** `--trailer-cut=gameplay` (~63 s) begint met het
  logo en laat in shots van twee seconden zo veel mogelijk missies zien, met
  de echte HUD: van Berends bakkie en de pinautomaat tot het skûtsje,
  sterren en politie, de heli door de ringen, de stuntavond met zijn score,
  een bijbaantje, Ubbo op de telefoon, dag en nacht, met droge kaarten
  ("Een hele stad. Een heel Ommeland.", "18 missies.", "Gratis ·
  Nederlands gesproken"). `--trailer-cut=verhaal` (~80 s) vertelt het
  verhaal tot de geplande kraak, met echte regels uit de game: de Fjord
  Frituur, de Gouden Eierbal, Jelle, en Rikus over het Ontzet.

### Gewijzigd
- **Anita heet nu Tessa.** Het duo is nu Tammo en Tessa, overal waar je het
  ziet of hoort: dialogen, ondertitels, naamkaarten, HUD, het Verhaal-menu,
  prestaties, besturing, aftiteling en trailer. De zinnen waarin haar naam
  valt zijn opnieuw ingesproken. Je opslag blijft gewoon werken.
- De disclaimer staat niet meer op het laad- en startscherm, alleen nog in
  Over, de aftiteling en de README.
- **Minder toetshints:** lopen, rondkijken, rennen, springen, bukken,
  zwemmen, en gas, handrem, toeter, radio en filmcamera in voertuigen wijzen
  zichzelf. De hints linksonder gaan nu alleen nog over in- en uitstappen,
  je telefoon, de kaart, het pauzemenu (nieuw), kusjes, wapens en de
  helikopter en de trein.
- **Trailer: geen lege vitrine meer.** Shot 11 toont de Gouden Eierbal in
  zijn vitrine, gloeiend, ook in de benchmark. De tankwagen laat dikkere
  druppels vet vallen, Durk zingt in de Poelestraat onder een terraslamp, en
  ondertitels en naamkaarten zijn groter. De fades naar en van zwart staan
  nu ook in de video-export (dat waren harde cuts).
- **H6: de lege vitrine is nu een echte onthulling.** De koepel is van
  matglas met een gouden gloed, dus je ziet pas wat er (niet) op het kussen
  ligt als je het slot gekraakt hebt: de camera schuift in stilte naar binnen,
  de koepel gaat omhoog, een leeg kussen, het kaartje in close-up. Kort en
  wegklikbaar. Het kaartje is nu getekend "– J.", en na Jelles telefoontje
  naar Nachtstreek valt bij Tessa het kwartje: "J. Van Jelle. Natuurlijk."
- Oude saves nemen de tellers mee van vóór 0.24 ("kills" heten nu
  knock-outs), in plaats van ze te laten vallen.
- Een save van een nieuwere versie van het spel wordt niet meer
  overschreven zonder kopie.

### Verbeterd
- **Netter Grunn**: stoepen flikkeren niet meer in scherpe bochten, de
  Osloweg sluit aan, gaten bij kademuren en in verdiepte wegen zijn dicht,
  geen zwevende gebouwtjes meer aan het water, en minder flikkerende banden
  op het Stadhuis, de Korenbeurs, het Groot Handelshuis en de A-kerk.

## [0.24.0] - 2026-10-03

### Nieuw
- **De game heet nu GDE Groningen – Zomer vol misdaad.** GDE staat voor
  Grootste Diefstal Ever. Het nieuwe logo zet GRONINGEN op een groen
  plaatsnaambord, op het laadscherm, het titelscherm, in het pauzemenu, de
  trailer, de aftiteling en het app-icoon. De oude naam en de Engelstalige
  werktitel zijn overal weg. Je saves, instellingen en prestaties blijven gewoon staan.
- **H15 is één vlucht: "Het staat niet in het rooster"** (was "Spoedeisende
  duif"). Je stijgt op bij Rotor Roelf op Eelde, onderweg belt Dokter
  Dijkstra met een spoedje (de nachtdienst heeft honger), je landt op de H
  van het UMCG, Dijkstra stapt in met de lier, en dan door de ringen naar
  Jelles ballon in het Oosterpark. Tammo haalt de Eierbal uit de mand en je
  zet de heli netjes terug op de H. Geen tweede heli meer; de proefvlucht is
  nu kennismaken met Roelf op Eelde. Nieuwe zinnen, ingesproken.
- **Padel tegen Durk en Douwe heeft een reden:** bij de baan dagen ze Tammo
  uit, want Jelle wil dat ze jullie een uur bezighouden. Dat had Douwe niet
  moeten zeggen.
- **Samen gaan wonen** in de opening: de zolder in de Korenbloemstraat is te
  klein (en te duur voor één), dus huren Tammo en Anita samen een flat in de
  House of Groningen in Paddepoel. "Als huisgenoten." Met een verhuisdag bij
  de toren, en daarna is Paddepoel thuis. Nieuwe autogesprekken over de lift
  en de afwas.
- **Even onderduiken** na de kraak heeft nu een duidelijke bestemming en drie
  keuzes, allemaal op de kaart: de trein vanaf het Hoofdstation, een ijsje in
  het Noorderplantsoen of de zonsondergang aan de Hoge der A. Elke keuze heeft
  een korte scène waarin ze naar elkaar toe groeien.
- **Een eigen icoon per missie** in Te doen, op de kaart en minimap, in de
  telefoon en op de missiekaart in de HUD.
- **De complimentenladder** staat uitgelegd in "Wat weten we?" (Ow, Goud,
  Valt mie nait of, Braid noar de zin, Kon minder en de stilte).
- **Controllersupport** voor Xbox-, PlayStation- en Steam Deck-controllers:
  lopen, rennen, springen, bukken, de camera, rijden met gas en rem op de
  triggers, de handrem, in- en uitstappen, richten en schieten, wapens
  wisselen, telefoon, kaart, pauzemenu, filmpjes overslaan en kusjes. Ook de
  helikopter, de duif, de trein, het skûtsje, de Fjord Frituur, padel,
  carbid, de botsauto's en de andere minigames. Alle menu's werken met de
  D-pad of de stick: kiezen met A, terug met B, onderdelen op de bumpers en
  tabbladen op de triggers. Op de kaart zet A een doel onder het kruis.
- **De hints wisselen vanzelf** tussen toetsen en controllerknoppen, naar wat
  je het laatst gebruikte. Xbox en Steam Deck krijgen letters, PlayStation de
  vormen.
- **Trillen** bij klappen, schoten en botsingen (als de controller dat kan),
  uit te zetten onder Instellingen › Controller.
- **Toetsen en knoppen opnieuw indelen** onder Besturing › Toetsenbord en
  Besturing › Controller. Zit een toets al op iets anders, dan ruilen ze; met
  "Standaard herstellen" staat alles weer zoals het was.
- **Toegankelijk** onder Instellingen: ondertitels klein, normaal, groot of
  extra groot (filmpjes, gesprekken in de auto, de intro, telefoon, radio en
  naamkaarten), met een donker vlak erachter als je wilt; kleurenblinde
  paletten (deuteranopie, protanopie, tritanopie) voor markers, routes, de
  kaart en de HUD.
- **Meer leven op het water**: suppers (stand-up paddle), meer kano's,
  kajaks en waterfietsen tussen de sloepen, en hier en daar een paar zwanen.
  Op Laag varen er wat minder.
- **Zwemmers in zwemkleding** (zwembroek, badpak of bikini). Ze zwemmen een
  rustige schoolslag, drijven op hun rug of watertrappelen kalm, en soms zit
  er iemand op de oever met de voeten in het water. Ze zwaaien niet meer.
- **Stuntavond (H3) met een scorebord**: vooraf zie je wat punten oplevert
  en hoeveel je nodig hebt. Daarna toont een paneel je punten tegen het doel
  met een voortgangsbalk en je combo. Elke actie geeft een pop-up ("+120
  parasol", "combo x2", "-250 iemand geraakt"), en tegen het eind staat er
  "nog X punten".
- **Een proost in elke kroeg (H11)**: een kort, overslaanbaar moment waarin
  Tammo en Anita klinken en drinken. Elke kroeg heeft een ander glas, een
  ander shot en één zin of geen.
- **Meer op de rondvaart (H13)**: een scène waarin Schipper Wiebe zegt
  waarom hij zo boos is (één biertje, en zijn boot met betalende toeristen
  was weg), een scène als hij zijn hoofd stoot onder de H.N. Werkmanbrug,
  en daarna gaat Tammo gewoon verder als gids. Onderweg groeit er iets
  tussen hen (een blik, hun handen op de reling, "praat straks eens tegen
  mij") tot aan de kus. Na de intro zie je vanaf het water hoe ze aan boord
  zijn.
- **"US MEM VET"** staat in Friese stijl op de tankwagen (H8): de banen en
  pompeblêden, en Us Mem de koe.
- **Een Linux-versie, ook voor de Steam Deck** (nog niet op het toestel
  getest): een AppImage en een tar.gz voor x64, niet ondertekend, net als de
  Mac- en Windows-versie. Saves en instellingen staan in de configuratiemap
  van de app.
  Het releasescript bouwt hem mee met `--linux`, en met `--web` de webzip
  (alleen lokaal, die wordt nergens geüpload). Voor Steam staan er
  SteamPipe-sjablonen en een kopieerscript klaar in `steam/`; er wordt nog
  niets naar Steam gestuurd.

### Verbeterd
- **Nieuwe heli-besturing:** W/S vooruit en remmen, A/D draaien, Shift
  sneller, Spatie omhoog en Ctrl omlaag. In Besturing, de hints en op de
  controller (de linkerstick vliegt, A of RT omhoog, B of LT omlaag, RB
  sneller). Alles blijft aan te passen.
- **De ballonjacht is te doen:** je vliegt de heli zelf, met grote ringen, een
  pijl met afstand en hoogte naar het volgende doel, een lichtzuil op de H,
  een beetje stuur- en hoogtehulp en een ruimere zone naast de mand. Tegen de
  ballon botsen kost voortgang, geen mislukte vlucht meer.
- **Routes het Ommeland in:** de weg naar carbid bij boer Roelf en naar Rotor
  Roelf op Eelde, en vanaf daar terug de stad in, ook naar een padelbaan.
- **H6: allebei in het zwart.** Tijdens de kraak dragen Tammo en Anita
  allebei zwart incognito, wie het ook kocht. In de trein bij het onderduiken
  trekken ze hun eigen kleren weer aan.
- **H6: de vlucht eindigt bij het station.** Na de kraak wijst de waypoint
  niet meer naar het museum maar naar een kade bij het Hoofdstation. Schud
  de politie af en leg daar aan.
- **H8: de tankwagen staat waar het verhaal zegt**, bij de groothandel aan
  de Bornholmstraat, en rijdt pas weg als je dichtbij komt. Erin springen is
  de bedoelde route: dan rij je meteen door naar de Oosterpoort. Banden plat
  schieten kan nog steeds.
- **H5: ieder op een eigen fiets.** Anita fietst niet meer achterop, dus het
  oogcontact op het kruispunt waar alles groen is klopt weer.
- **H13: een eerlijke medaille.** Goud vroeg een snellere tijd dan de boot
  kan varen, dus je kreeg bijna altijd brons. Goud en zilver zijn nu haalbaar
  (nog steeds met blije toeristen), en de uitslag toont ook hoeveel verhalen
  je hebt verteld.
- **H14: aan boord van het skûtsje** filmt de camera vanaf de boeg, zodat
  het zeil niet meer voor de scène hangt.
- **Durk en Douwe fietsen niet meer door muren** na Jelles polsstoksprong
  (H8, H14): ze nemen de vrije kant op, of slaan buiten beeld de hoek om.
- **Niet meer alles tegelijk**: één wachtrij voor het verhaal. Telefoontjes,
  "Bel Rikus" op de radio, autogesprekken, berichten, prestaties en HUD-kaarten
  komen na elkaar, met een korte pauze ertussen, en nooit tijdens een filmpje.
  Autogesprekken wachten tot het verhaal klaar is. Kaarten gaan even opzij als
  er een ondertitel of de radio in beeld is. Een "Bel Rikus" die door een
  filmpje werd onderbroken, speelt de rest later.
- **De delen hebben gewone namen**: "Deel 1: KEI-week", "Deel 2: Noorderzon" en
  "Deel 3: Kermis en Ontzet", in Te doen, het Overzicht, het Verhaal-menu en
  op de titelkaarten.
- **"Huur een boot"** in plaats van "koop een huurboot"; boten en dorpsfietsen
  hebben een knop "Huren voor".
- **De treden** worden duidelijk: Anita zegt "trede twee van de
  complimentenladder", en Tammo telt ze in de auto op.

- **Minder haperingen en minder geheugen**: wegen, terrein, straatobjecten,
  oevers en het water in het Ommeland worden in een aparte thread gebouwd. Op
  de ring zijn de laatste pieken weg, en de game gebruikt ongeveer 170 MB
  minder geheugen. Heeft je computer het druk, dan tekent de minimap minder
  vaak.
- **De ring ziet er netter uit**: geen zwarte laag meer tussen de straat en de
  verdiepte rijbanen, minder losse randen naast verhoogde wegen, en een
  gebouw aan de Expositielaan zakt niet meer weg.
- **Boten kunnen de stad uit varen**, het Ommeland in en weer terug.

### Opgelost
- De minimap draaide niet mee tijdens de heli-missie en de ringen stonden er
  niet goed op; nu draait de kaart met de heli en staan de ringen, de H en de
  ballon op hun plek. In een heli is de route een rechte lijn.
- Tijdens padel waren de tegenstanders niet te horen. Tijdens padel, carbid
  en de botsauto's stonden er waypoints en een missiebaken naar de volgende
  missie; die zijn nu weg tot het spel klaar is.
- Kusjes konden te vroeg als je "Alles klopt, behalve de papieren" vooruit
  speelde vanuit Te doen. Nu pas als het verhaal er echt is.

- **Voertuigbadge**: het merk en de naam van je voertuig staan erbij, en de
  staat ervan is een hartje met een balk die leegloopt bij schade (rood als
  het slecht gaat), in plaats van "Schade".
- **"Prestatie wacht" en "meldingen wachten"** staan nog maar een paar
  seconden in beeld na iets nieuws en vervagen dan. Na het pauzemenu komt
  "prestatie wacht" nog even terug zolang je hem niet bekeken hebt.
- **De brommer klinkt prettiger**: zachter, ronder en minder schel, een
  tweetakt zonder zaaggeluid. De Snorscooter klinkt nu ook als brommer en
  niet meer als een e-step.
- **Boten drijven echt**: ze deinen op dezelfde golven als het water,
  kantelen bij snelheid, remmen en bochten, en hun boord komt nooit meer
  onder water (ook de achterkant van de rondvaartboot niet).
- **Hekgolf en boeggolf**: langere zogen achter grote boten, de golfjes in
  de V, een lichte sliert tussen de armen, en een boeggolf die met de boot
  meedeint.
- **Remsporen** volgen het wegdek onder elke band (ook op bruggen, op- en
  afritten en de verhoogde en verdiepte ring), liggen boven de wegmarkering
  en blijven veel langer liggen.
- **Cutscenes, de trailer en het titelscherm** laden de stad rond de camera
  in plaats van rond de speler: gebouwen, wegen, water, bomen, gras,
  schaduwen en het Ommeland. De wijkvlucht en de volgende trailershot worden
  vooraf opgebouwd.
- **De minimap in het Ommeland** lijkt op die in de stad: wegen in dezelfde
  kleuren en breedtes, fietspaden rood, gebouwen in de stadskleuren en de
  namen van dorpen. Tijdens het in- en uitzoomen valt er geen leeg weiland
  meer in.
- Routes en markers verschillen nooit alleen in kleur: de verhaalroute is
  doorgetrokken, je eigen doel gestreept, een klus gestippeld en opknappen
  streep-punt; de pijlen aan de rand van de minimap dragen een ring, punt of
  vierkant, en de 3D-missiemarker is een bol als hij wacht en een pijl als de
  missie loopt.

### Veranderd
- **Geschikt voor 16 jaar (PEGI 16).** Er is geen bloed meer en er vliegen
  geen ledematen meer rond. Ook de instelling "Bloed en ledematen" is weg.
  Wie neergaat, krijgt een stofwolkje en sterretjes boven het hoofd.
- **Niemand gaat meer dood in Grunn.** Wie door een auto of trein wordt
  geraakt, of naast een ontploffende auto staat, ligt een paar seconden
  knock-out. Daarna staat hij suf op en scheldt of rent weg. Wie in de
  gracht belandt, klimt er weer uit.
- **Wapens zijn alleen voor de politie.** Kogels gaan langs voorbijgangers,
  en de richthulp kiest alleen agenten. Een klap tegen een voorbijganger is
  een duw. Je eigen carbidbus blaast mensen alleen omver. Het blijft wel
  strafbaar: getuigen bellen en je krijgt sterren.
- **Agenten worden uitgeschakeld** in plaats van doodgeschoten. Na een
  seconde of negen staan ze weer op en doen ze weer mee.
- **Dieren die je aanrijdt**, vallen even om en lopen dan weg. Vogels
  fladderen op en laten een paar veren achter.
- In de uitslag van een missie staat geen regel "Kills" meer.
- De downloads heten nu `GDE-Groningen-<versie>-mac.dmg` en
  `GDE-Groningen-<versie>-windows-portable.exe`. Op de Mac kun je de oude
  app weggooien nadat je de nieuwe hebt geïnstalleerd.
- **De nieuwssite heet nu Kiekdoar** ("kijk daar"), een eigen parodienaam:
  de telefoon-app, de pushberichten, Kiekdoar TV en het journaal, de
  nieuwslezers en wat voetgangers en personages erover zeggen. Het scherm
  "Sikkom." bij een net mislukte missie blijft: dat is het Groningse woord
  voor "bijna".
- **De praatzender heet nu Radio Proat**, met nieuwe idents van Geesje.
- **Geen kraskaarten en loten meer.** De winkel Rook & Geluk heet nu
  **Krant & Kauwgom** (kranten, strips, snoep en een eierbal uit de muur).
  In plaats van gokken krijg je een **spaarkaart**: elke aankoop daar is een
  stempel, en een volle kaart van 10 stempels lever je in voor €10. Geen
  inzet en geen geluk nodig. Nieuwe prestatie: "Stempeltje erbij".
- Alle regels met de oude namen zijn opnieuw ingesproken. De oudere clips
  van voetgangers, politie, het nieuws en de G-Music-jingles zijn ook
  opnieuw ingesproken, met dezelfde stemmen als de rest. Nu is van elke
  stem vastgelegd hoe hij gemaakt is.
- Cafés heten in meldingen en bij het bestellen nu naar verzonnen zaken,
  zoals Café De Lallende Koe; de kaart toont nog de echte namen. Ook de
  kroegentocht doet verzonnen kroegen aan.
- Na een ziekenhuisrit word je opgelapt bij een "Huisartsenpost" in de wijk,
  niet meer bij een echte praktijk.
- De gevels van Kruidvet, Albert Hijgt, DUMBO, Blokkie en Wiebel en het bord
  van Bakkie Prut hebben eigen kleuren, niet meer die van de echte ketens.

## [0.23.0] - 2026-10-03

### Nieuw
- **Over** in het hoofdmenu: credits, licenties en privacy. De kaartdata
  komt van OpenStreetMap; dat staat nu ook op het laadscherm, linksonder op
  de grote kaart en in de aftiteling.
- Duidelijke disclaimer: de game is een fanparodie en heeft niets met een
  andere gameontwikkelaar of -uitgever te maken. Namen en gebeurtenissen zijn verzonnen.

### Veranderd
- **Kusjes geven kan pas na de eerste kus** in "Alles klopt, behalve de
  papieren". Daarvoor staat de optie nergens: geen K-hint, niet in
  Besturing en geen kusjes-prestaties. Op dat moment meldt de game "Nieuw:
  geef elkaar een kusje met K".
- Het tankstation aan de Pleiadenlaan heet nu Bakkie Prut.

### Verbeterd
- **Boerderijen en huizen in het Ommeland hebben hun echte vorm.** Een
  L-vormig huis of een boerderij met een aanbouw was één doos; nu zijn het
  twee of drie delen met daken die netjes in elkaar overlopen.
- **Echte fietspaden in het Ommeland**: rode fietspaden en fietsstroken
  liggen waar ze in het echt liggen, niet meer op elke smalle landweg.
- **Winkelpuien in de dorpen** staan niet meer voor een geschilderde deur of
  een raam.
- **Dorpskerken** hebben bakstenen muren en rondboogramen, en zijn lichter
  om te tekenen.
- **Maren en smalle vaarten zijn echt water**, net als de brede kanalen; de
  oevers van smalle vaarten lopen niet meer in trapjes.
- **Rond de House of Groningen en Atlas** staan nu bomen en hagen langs het
  water, bankjes met uitzicht op de vaart, parklantaarns, jonge bomen in
  bakken langs de garagegevel en lantaarns aan de kant van de Pleiadenlaan.
- **Grote Markt en Vismarkt kloppen beter.** Mutua Fides (Vindicat) is nu
  het okergele bakstenen gebouw met grote ramen, een balkon op de markt en
  een penthouse. Merckt heeft zijn slanke bogen, lichte baksteen met gouden
  lijnen en een kroon. Van Gend & Loos op de Vismarkt 34 staat er met zijn
  trapgevels en de leeuw. De Drie Gezusters hebben hun schilddak, en een
  zijgevel die boven een lagere buurman uitsteekt heeft nu ramen.
- **De galerijflats van Paddepoel** (Pollux-, Castor- en Morgensterflat)
  hebben hun galerijen, raamstroken, balkons en dichte kopgevels.
- **Het Groninger Museum** heeft een gouden toren van panelen, Mendini's
  gekleurde stippen op het oostpaviljoen en naden in de pastelvleugels.
- **Winkelcentrum Paddepoel heeft weer daglicht.** Het glazen dak over de
  winkelstraten is nu echt glas: je ziet de lucht erdoor en de straten
  eronder zijn niet meer donker. De winkelblokken zijn voor helikopter en
  camera even hoog als ze eruitzien (6,6 m, het nieuwe blok 10,8 m).

- **Sneller opstarten**: van het laden tot het titelmenu duurt nu ongeveer
  6 seconden in plaats van 10.
- **Soepeler rijden**: vangrails en muren langs de ring, de horeca-bordjes en
  de gebouwen worden samengevoegd getekend, ook als je hard rijdt.
- **Minder flikkerende gevels**: ramen, luifels, lijsten en panelen liggen
  niet meer precies op de muur, en rijtjeshuizen in het Ommeland vechten
  niet meer om dezelfde voorgevel.
- **Minder flikkerende wegen**: stoepen die elkaar net raken op kruispunten,
  water tegen water en de markering flikkeren niet meer. De Griffeweg sluit
  netjes aan op de brug, en er zijn minder gaten en naden in spoor en oever.

### Opgelost
- **Je garage staat er weer.** Kwam je thuis met de helikopter, als duif of
  na padel of een uitje, dan ontbrak de garage onder de House of Groningen.
  Hij staat er nu altijd, en van ver zie je zijn gevel en dakrand ook.

- Chauffeurs zitten weer in de cabine. In de vrachtwagens (ook de
  vettankwagen uit H8 en de tankwagen van de stuntavond) zat de bestuurder
  laag in de laadbak, in de trekker-limo in de dichte limo en in de
  geldwagen achter in de laadruimte; nu zitten ze achter het stuur, op
  hoogte, met het hoofd achter de ruiten. De trekker heeft een glazen
  cabine gekregen, met een bijrijdersstoeltje. Buschauffeurs en de SUV
  zitten hoger, met het hoofd in de ruiten in plaats van eronder.
- In de trailer zit er geen tweede, onbekende bestuurder meer door Tammo
  heen in de Escapade.
- De race op de ringweg in de trailer (ook achter het titelscherm) rijdt
  weer als een race: de auto's draaien vloeiend door de bochten in plaats
  van bij elk wegstuk een ruk te maken en zijwaarts te verspringen, rijden
  op de oprit en het viaduct op de weg in plaats van erboven of erin, en
  kantelen mee met de helling. De trekker rijdt niet meer dwars door twee
  auto's heen. Ook de trekker-limo op Ring Zuid in de opening van Nieuw
  spel volgt de weg vloeiend.
- In de ringweg-race (H9) komt een vastgelopen tegenstander na het
  terugzetten weer op het viaduct of in de verdiepte ligging terecht, en
  niet meer op de straat eronder of erboven.

## [0.22.0] - 2026-10-03

### Nieuw
- **Het definitieve verhaal: een zomer in Grunn.** Twee weken augustus, van
  de KEI-week via Noorderzon naar de kermis en Gronings Ontzet, met een
  epiloog in september. Alle cutscènes, telefoontjes en berichten zijn
  herschreven en opnieuw ingesproken. Jelle wil de Gouden Eierbal eerlijk
  winnen op de Noordelijke Snackprijs, "foar mem", en Oma Trijntje heeft in
  1953 iets nooit gezegd.
- **Nieuw spel** opent als een trailer, met naamkaarten voor Anita en Tammo,
  en daarna de keukentafel in de Oosterparkwijk, met Nachtstreek op de radio.
- **Bel Rikus.** Elke missie begint op Nachtstreek: een Stadjer met een
  probleem belt in. Na missies de rubrieken: de fietstunnel-update, het
  storingsbericht, de torenwachter en de peiling "Woist ja wel?".
- **Naamkaarten** in misdaadgame-stijl bij elke eerste ontmoeting, met één droge regel.
- **Berend telt de krassen** heeft een nieuwe Berend: Berend Bos, die al
  veertig jaar Bommen Berend speelt. Hij zit in de finale ook in de jury.
- **Iets met de Grote Markt** is een zomerse stuntavond: punten voor
  parasols, kliko's, borden, duiven en de waterwagen, strafpunten als je
  iemand raakt. Er vallen geen slachtoffers meer.
- Missies die mislukken eindigen met "Sikkom.".
- Elke missie heeft een korte afsluiter voor als je hem opnieuw speelt als klus.

- **Nieuwe trailer: "Een zomer in Grunn".** Anderhalve minuut
  zomer: terrassen op de Vismarkt, kleedjes in het Noorderplantsoen, de
  kermis op de Grote Markt bij nacht, een tankwagen vol frituurvet op de
  Europaweg, carbid in het Ommeland. Met naamkaarten voor Anita, Tammo,
  Jelle Terpstra en Durk & Douwe, Rikus op de radio en Berend na het logo.
  Het is ook de benchmark onder Instellingen › Beeld.
- **Desktop: de trailer als video.** `--trailer-video` maakt er een MP4 van
  (1080p60, met muziek en stemmen) in je Downloads, plus een thumbnail.
- **Verhaal in het pauzemenu**: alle personages die je gesproken hebt, met
  hun 3D-model om rond te draaien, hun bekendste uitspraak, wie ze zijn en
  welke missies je samen speelt. Wie je nog niet sprak, is een silhouet.
  Daarnaast alle aanwijzingen per deel van het verhaal.
- **Kies zelf je doel.** Zet een missie, minigame, bijbaantje of plek als
  doel en de route gaat erheen; het verhaal wacht. Bovenin staat dan
  "Doel: …". Klaar of gewist? Dan pakt de route vanzelf het verhaal weer op.
- **Te doen** in het pauzemenu: het hele verhaal per deel, alles wat er te
  doen is per soort, en wat er dichtbij is. Met medailles, records en
  "Zet als doel".
- **Overzicht**: Esc opent op je verhaalstap, wat er dichtbij te doen is en
  welke prestaties bijna binnen zijn.
- **Overzicht laat de plek zien** van de huidige stap: een plaatje uit de
  stad, met de gele marker, zodra je er in de buurt bent geweest.
- **Een dag en datum in Grunn.** Overzicht en de telefoon zeggen welke dag
  het is ("Vrijdag 14 augustus"): elk deel begint op zijn eigen datum, de
  stappen lopen door de dagen heen tot Gronings Ontzet op vrijdag 28
  augustus, en na het verhaal is het september. Wie een nacht doorspeelt,
  gaat een dag verder.
- **Missies opnieuw spelen** levert klusloon op, en de eerste keer brons,
  zilver of goud een bonus.
- **Vooruit spelen mag**, maar het spel vraagt eerst of je dat echt wilt.
- **HUD: echte gezichten.** Linksboven zie je Tammo of Anita zoals ze er
  nu bij lopen, en je maat met een eigen fotootje zolang die meerijdt of
  meeloopt. Tijd, sterren, geld en wapen staan rechtsboven in één blok; in
  een voertuig staan snelheid en schade onder de minimap. Wachtende
  meldingen tellen mee onder de kaartjes, en "opgeslagen" staat bij je
  locatie. Niks in de HUD is klikbaar.
- **"1 prestatie wacht"** in de HUD tot je Prestaties opent; daar staan de
  nieuwe dan bovenaan bij Onlangs behaald.
- **Garage** opnieuw: elk voertuig met een plaatje van het echte model,
  balkjes voor snelheid en trekkracht, en één viewer die draait.
- **Prestaties** opnieuw: een overzicht bovenaan, de categorieën links met
  Bijna binnen eerst, en wat je onlangs behaalde.
- **Ubbo** opnieuw: wat nu loopt, je verhaalstap, wat er dichtbij te doen
  is en de bijbaantjes, dichtstbij eerst.
- **Ballonjacht heeft zilver**: brons voor de ballon, zilver vanaf 2.600 en
  goud vanaf 3.300 punten, met B/Z/G in Te doen.
- **Eén klik naar een stand die past.** Merkt de game bij de eerste start
  dat je computer het zwaar heeft, dan stelt hij rechtsonder een lichtere
  stand voor: één keer op Toepassen en alles staat goed. Bij Instellingen ›
  Beeld kies je nu Laag, Gemiddeld of Hoog in één keer, en de benchmark
  vertelt welke stand het best past, met de fps die je ermee haalt.
- **Wat is er nieuw na een update.** Open je een nieuwe versie, dan begint
  het startscherm bij "Wat is er nieuw", met de versies sinds je vorige keer
  gemarkeerd. De allereerste keer niet.
- **Het startscherm klinkt als de stad**: gedempt verkeer, meeuwen en
  fietsbellen, zonder muziek. De themesong begint pas bij Doorgaan of Nieuw
  spel en speelt één keer de game in.
- **Geen intro meer vóór het menu**: je ziet meteen de levende stad. De
  trailer blijft als benchmark onder Instellingen.
- **Beweging beperken** onder Instellingen › Weergave: geen animaties in
  menu's en tellers.
- **Tammo en Anita wonen nu in echte gebouwen.** De House of Groningen aan
  de Pleiadenlaan en buurtoren Atlas zijn goudgeel gecementeerd metselwerk
  met Franse balkons, echte balkons op de lagere verdiepingen en een kroon
  rond het helidek. De parkeergarage ertussen is van dezelfde steen, met een
  borstwering op het parkeerdek. Het tankstation ernaast heet Bakkie Peut:
  groen-witte luifel, pompeilanden, prijsmast en winkel. In de opening staat
  de Korenbloemstraat er nu uit zoals Bouma hem bouwde: rode baksteen, rode
  pannen, dakkapellen en één verlicht zolderraam.
- **De Grote Markt en de Vismarkt lijken nu echt.** De gevelwanden zijn
  opgedeeld in panden van 5 tot 9 meter, elk met een eigen gevel:
  lijstgevels, gepleisterde gevels met consoles, trapgevels, klokgevels,
  winkelpanden van rond 1900 en de wederopbouw aan de noordkant. Ze hebben
  hoge schuiframen, winkelpuien en markiezen. Nieuw of herbouwd:
  - het Stadhuis met zijn vier zuilen en fronton op de markt;
  - het Goudkantoor met drie topgevels;
  - het Waagstraatcomplex van Natalini;
  - Het Groot Handelshuis in grijs mozaïek;
  - De Drie Gezusters, het Market Hotel en Merckt;
  - de Korenbeurs met Mercurius, Neptunus en Ceres;
  - het zwarte Calmershuis;
  - een glazen kiosk.
- **Dorpskernen in het Ommeland**: bij de kerk ligt een brink met bankjes,
  linden, een pomp en een fietsenrek, langs de straten een snackbar, een
  café met terras, een bakker en meer, met lantaarnpalen, wandelende mensen
  en geparkeerde auto's.

### Veranderd
- **Ontzet, net als in 1672:** de achtervolging volgt het script. Jelle scheurt
  vanaf de hoek van de Grote Markt de Oude Boteringestraat in, over de
  Boteringebrug, langs de Spilsluizen en de Oude Ebbingestraat weer terug naar
  de markt, en de torenwachter meldt elke straat. Blijf erbij (rammen helpt):
  dan fluit Tammo en vliegen de duiven van d'Olle Grieze door het vuurwerk op de
  voorruit van de trekker.
- **Wind tegen, beide kanten op:** het oogcontact is een echte scène. Op het kruispunt waar alles groen is komt Anita op haar eigen
  fiets van de andere kant, ze kijken elkaar aan en remmen allebei.
- **Fatbikes tellen niet als fiets** loopt nu zoals in het script: van de Grote
  Markt de Oude Ebbingestraat uit, over de Ebbingebrug en langs het water naar
  Oma Trijntje aan de Noorderhaven. De fatbikes komen overal om je heen, niet
  alleen aan de uiteinden; de klok en de medailletijden zijn langer.
- Minder verplichte aankopen: alleen een fiets, kraakspullen (zwart of een
  bootje) en een huurboot. De eierbal, het pistool, de uzi, de auto, de bank
  en de bijbaantjes zijn geen verhaalstap meer (te koop blijven ze). Tuning
  van de Escapade blijft aanbevolen. Oude saves lopen gewoon door.
- De Escapade is vanaf het begin van Tammo, en die wordt in H16 gejat (niet
  "Anita's Fjord"). Anita haalt hem alleen terug.
- H2: Durk en Douwe trekken de pinautomaat uit de muur, met Anita's pas erin.
- H6: na de stroomkast heb je drie minuten.
- H18: kraam heel houden, Jelle inhalen en terug naar de jury voordat de
  eierballen koud zijn.
- De autogesprekken volgen het nieuwe verhaal.
- **Zomerweer tijdens het verhaal**: langere droge periodes en geen zware
  stormen meer.
- H1 levert nu de vijftig euro op die Berend belooft.

### Verbeterd
- **Het water in het Ommeland is nu hetzelfde water als in de stad.** De
  kanalen, diepen en meren buiten de stad liggen op dezelfde hoogte als de
  grachten, met dezelfde golfjes, weerspiegeling van de lucht, regen,
  nachtlichtjes en kroos, tussen modderige oevers. Waar een gracht de stad
  uit loopt, stroomt hij nu zonder dijkje door het Ommeland in. Je kunt erin
  vallen en zwemmen, en een auto die erin rijdt zinkt, net als in de stad.
  Sloten en maren hebben de kleur van het stadswater en glanzen mee.
- **Winkelcentrum Paddepoel lijkt nu op het echte.** Vanuit je flat kijk je
  uit op lage winkelblokken met donkere gevels, een glazen kapdak over de
  winkelstraten en een glazen piramide boven het binnenplein. De ingangen
  zijn hoge glazen puntgevels met witte "Paddepoel"-letters, langs de
  buitenkant hangt een glazen luifel met bolle lantaarns en bloembakken.
  Aan de Eikenlaan wonen mensen boven de winkels, en aan de zuidkant staat
  het nieuwe blok van aluminium met een supermarkt en een sportschool erop.
- **De game draait veel soepeler op laptops zonder losse videokaart** en
  op een drukke computer: resolutie en details gaan vanzelf even omlaag
  als het beeld hapert en komen terug als er weer ruimte is.
- **De stad achter het pauzemenu en het hoofdmenu kost minder**: hij loopt
  gewoon door, maar je computer wordt minder warm.
- Het pauzemenu heeft één vaste kolom links die niet meer verspringt.
- Op de kaart staan alleen nog je verhaalmissie en je doel; gespeelde
  missies kun je aanzetten als Klussen. Klik op iets voor een kaartje met
  "Zet als doel", en zoek ook op missies en minigames.
- De kaartlegenda heet nu "Op de kaart", met Diensten en Onderweg ingeklapt.
- Kleine animaties als iets verandert: tellers lopen op, balkjes vullen
  zich en je ziet wat je aan gezondheid verloor.
- De missies hebben nieuwe, drogere namen.
- **Alle stemmen zijn opnieuw ingesproken** met een nieuwer spraakmodel.
  Iedereen klinkt natuurlijker en de emotie per zin komt beter over.
- **Tammo heeft een nieuwe stem** en praat nu als een echte Stadjer, met
  hier en daar een Gronings woord ("Mien droom"). Douwe en de
  taxicentralist hebben Tammo's oude stem gekregen.
- **Het Ommeland ziet er net zo goed uit als de stad.** Rijtjeshuizen zijn
  één rij met één hoogte, één baksteen en de nok langs de straat;
  boerderijen hebben een schilddak. Gevels hebben ramen op maat, een
  voordeur aan de straatkant, metselwerk en dakpannen, en 's avonds brandt
  hier en daar licht, ook in dorpen ver weg. Dorpslantaarns en erven geven
  een plas licht op de grond, auto's en trekkers rijden met koplampen.
  Kerken staan op hun echte plek en maat, met een kruiskerk en een kerkje
  met dakruiter erbij. Wegen hebben middenstrepen en op de smalle
  polderwegen rode fietsstroken.
- **Snelheid en schade met je voertuig erbij**: het badge onder de minimap
  toont een plaatje van de auto, fiets of boot waar je in zit. Hoe meer
  schade, hoe grauwer hij wordt.
- Zonder bescherming verdwijnt het lege schildbalkje uit je kaartje
  linksboven; het komt terug zodra je weer bescherming hebt.
- **Minder haperingen boven het Ommeland**: de minimap tekent het platteland
  niet meer elk frame opnieuw. Wielen, gevels, wegen en winkelborden in de
  dorpen worden samengevoegd getekend, en heeft je computer het druk, dan
  rijdt er tijdelijk wat minder verkeer en lopen er minder mensen.
- **Wegen sluiten beter aan**: geen kieren meer naast verhoogde wegen en
  bij op- en afritten, geen flikkerend asfalt op kruispunten, en kademuren
  steken niet meer door de straat.
- Gebouwen aan het water staan op een fundering in plaats van te zweven,
  woonboten liggen in het water in plaats van op de kant, en wegen lopen
  niet meer dwars door gebouwen.
- **Laptops met twee videokaarten** gebruiken nu de snelle.
- **Nieuwe stukken stad en Ommeland laden in kleine stapjes**, zodat het
  beeld niet meer hapert als je rijdt of vliegt. Verre boerderijen en
  dorpen zijn eenvoudiger tot je dichterbij komt.

### Opgelost
- Telefoontjes, voicemails en Bel Rikus vallen niet meer over het blok
  rechtsboven (tijd, sterren, geld, wapen): de telefoon schuift eronder,
  en ook onder het racepaneel. Is er te weinig ruimte, dan wordt hij
  compacter of gaat hij ernaast staan, vrij van de minimap.

## [0.21.0] - 2026-10-01

### Nieuw
- **Het escape-menu is helemaal nieuw**: één menu als overlay over het
  gepauzeerde spel. Kaart, Missies, Garage, Prestaties, Instellingen en
  Besturing schuiven er als paneel naast. Esc of Backspace gaat een stap
  terug, Q/E wisselt van onderdeel, en het menu onthoudt waar je was.
  Missies is opgedeeld in Verhaal, Missies en Bijbaantjes, zonder
  overlappende kolommen. Het startscherm gebruikt hetzelfde menu.
- **Drie nieuwe verhaalstappen**:
  - Tammo rijdt Durk en Douwe klem in de botsauto's op de kermis.
  - Anita maakt een gratis proefvlucht met Rotor Roelf.
  - Tammo schiet carbid bij boer Roelf aan de Beijumerweg.

  Ze kosten niks en zijn over te slaan.
- De **Bloemetjesmarkt** is nu echt te zien: kramen over de hele Grote
  Markt, een spandoek en een kaartje "Vandaag in Grunn".

### Verbeterd
- De intro van de eerste missie is half zo lang en de camera beweegt mee.
- Een missie overslaan kan pas als je hem een keer hebt geprobeerd.
- Toetshints komen één voor één, maximaal drie tegelijk, en vooral als
  icoontje.
- "Missie mislukt" verdwijnt na een paar seconden of zodra je iets doet.
- De wissel tussen Tammo en Anita wacht tot je het resultaat hebt gezien.
- Na een aankoop voor het verhaal zie je meteen "Gelukt! Terug naar het
  verhaal".
- Tips raken niet meer kwijt voordat je ze hebt gezien.

### Opgelost
- Een opgeslagen spel laden stopte een heli-rit, padel, dorpstennis, carbid
  of de botsauto's niet: je werd teruggetrokken.
- "Naar huis" deed niets tijdens padel, dorpsspelletjes, carbid of de
  botsauto's.
- De dorpsquiz ging door met een nieuwe vraag terwijl je al weg was.
- Bij de ballonjacht verschenen Tammo en Anita ineens onder de heli.

## [0.20.0] - 2026-10-01

### Nieuw
- **Je eigen helikopter**: koop de Wieken Wubbo (€5500) bij Rotor Roelf op
  vliegveld Eelde. Stijgen en dalen met W/S, vooruit met de pijltjes, Shift
  voor extra vaart, Spatie om stil te hangen. Landen kan op vlakke grond,
  platte daken en helipads. Op het dak van je flat ligt nu een eigen
  helidek met een trap vanuit de hal, en je boten liggen voortaan aan
  **Jouw steiger**. Allebei staan ze op de kaart. In de garage zit een
  nieuwe tab Luchtvaart, met drie nieuwe prestaties.
- **Carbid schieten** bij boer Roelf aan de Beijumerweg: richt de melkbus,
  giet water bij, steek hem op tijd aan en schiet het deksel zo ver
  mogelijk. Vijf schoten, medailles en een record.
- **Kermis op de Grote Markt**: de botsauto's zijn altijd open. 's Avonds
  en in de Meikermis-weken staat de hele kermis er, met reuzenrad,
  kraampjes en een draaiorgel.
- **Autoradio**: wissel met N/B tussen G-Music, Radio Nachtstreek, Radio
  Grunn (praatradio met Geesje) en uit. Elk voertuig onthoudt zijn zender.
- **Acht geheimen** verstopt in de stad, met een geheime prestatie. Ga maar
  zoeken.
- **Einde van de wereld**: op twaalf plekken waar de weg in het Ommeland
  ophoudt, wacht iets op je. Vind ze allemaal voor een prestatie.
- **Dorpsuitjes**: bij elk treinstation in het Ommeland is nu wat te doen,
  zoals tennis, een rondvaart, de Groningse quiz, de molen, de scheve toren
  of het strand. Er is ook een plek om te eten of een fiets te huren, met
  een verstopte eierbal en een wegwijzer op het perron.
- **Nieuwe missie na het verhaal: De Koe van Ome Jan.** Durk en Douwe
  hebben koe Geertje gestolen. Haal haar terug over de velden, met de
  tweeling achter je aan in Jelles trekker-limo.

### Opgelost
- Een tankstation in het Ommeland stond deels in een gebouw.

## [0.19.1] - 2026-10-01

### Opgelost
- **Vijftien winkels in de buitenwijken waren niet binnen te komen**, waaronder
  de snackbar voor de eierbal, de fietsenwinkel en de supermarkt voor de
  finale. Ook een paar cafés en een padelbaan.
- **Padel** is eerlijker en leuker: tegenstanders maken fouten, het
  slagmoment is ruimer, en klikken schiet niet meer met je wapen.
- De ontspannen rondvaart: de boot voer weg voordat je kon instappen.
- Het bed in de flat liet "Kledingkast" zien, en de boekenkast liet zich
  niet in elkaar zetten.
- Bij het skûtsje draaide de camera om als je je zeil aantrok.
- Toetsen staan overal als duidelijke icoontjes in beeld.

## [0.19.0] - 2026-09-30

### Nieuw
- **De Museumkraak is helemaal nieuw**: maak een plan aan de hand van een
  plattegrond en kies je aanpak (via de achterdeur of vermomd als
  schoonmakers). Zet de camera's op herhaling, kraak een slot, pik een pasje,
  sluip langs bewakers met zaklampen, kom door een lasergrid, draai de code
  van de vitrine (1953) en ontsnap met Tammo in een speedboot. Vergevingsgezind:
  mis je iets, dan begin je alleen dat stukje opnieuw.

### Verbeterd
- **Je weet altijd wat je moet doen**: missies zeggen precies wat de opdracht
  is, en tussen missies door staat de volgende verhaalstap bovenin beeld.
- **Rustiger begin**: de openingsscène loopt vloeiend over in het spel, geen
  wijk-filmpje direct na een missie en berichten komen niet allemaal tegelijk.
- **Thuis**: de ingang zit nu aan de kant van de garage, de woonkamer kijkt
  uit op het winkelcentrum, en de camera blijft binnen.
- Het pauzemenu en de kaartlegenda schalen mee met "Grootte interface".

### Opgelost
- Je kon uit de flat naar beneden vallen en langzaam wegglijden.
- Ondergrondse garages en fietskelders stonden als dichte blokken op straat,
  en paden liepen door dichte gebouwen. Waar een pad bij een gebouw eindigt,
  is nu een deur.
- Gaten langs de verdiepte ringweg en ontbrekende tunnelmonden.
- Zwart gras, zwarte struiken en heggen.
- Na opgepakt worden keek de camera tegen een muur.

## [0.18.0] - 2026-09-29

### Nieuw
- **Nieuwe landmarks**: het Stadhuis aan de Grote Markt met zijn zuilengalerij,
  het Prinsenhof met klokkentorentje, het Gasuniegebouw ("de Apenrots") en het
  DUO-kantoor aan de Kempkensberg ("het Cruiseschip"), waar je onderdoor kunt
  rijden.

## [0.17.0] - 2026-09-29

### Nieuw
- **EIKEA-meubels in je flat**, elk met een eigen voordeel: bank "Zitmoi"
  (zitten geneest), bed "Sloapstee" (kies je wektijd, pantser terug), tv
  "Kiekkast" (Sikkom TV en cutscenes terugkijken), boekenkast "Buukenkaas"
  (verstopte eierballen op de kaart), wandkaart, frituurpan, plant, bureau
  met pc (+10% bij bijbaantjes) en een lamp die 's avonds echt licht geeft.
  Bezorgd "tussen 8 en 18 uur", en de boekenkast zet je zelf in elkaar
  (met één schroefje te weinig).
- **Padel** op acht echte padelbanen rond Grunn: een dubbelpotje tegen een
  Gronings kletsend duo, met volle gezondheid en een tijdje "Padelfit" als
  beloning, medailles en prestaties.
- **Ontspannen rondvaart**: een los rondje Diepenring met toeristen en de
  rondleiding, zonder Schipper Wiebe en zonder tijdsdruk.
- Nieuwe verhaalstappen: onderduiken met een bank van de EIKEA, en stoom
  afblazen met een potje padel tegen Durk en Douwe.
- **Sms'jes en hints worden voorgelezen** in de stem van wie ze stuurt,
  en Sikkom krijgt een eigen nieuwslezer.

### Verbeterd
- **De rondvaartmissie** gaat nu met een echte rondvaartboot vol toeristen,
  met twee keer zoveel rondleiding. Tammo vertelt, Anita verbetert hem.
- **Winkels in het verhaal** zijn veel duidelijker: een balk "Voor het
  verhaal: …", het juiste artikel bovenaan met "Nodig voor je missie", een
  gouden ring om de winkel op de kaart, en daarna "Gelukt!".
- Eten kun je ook met volle gezondheid kopen (om mee te nemen).
- Sikkom-berichten komen veel minder vaak.
- Bij de stroomkast in de museumkraak spring je niet meer mee met de
  spatiebalk, en de toets staat duidelijk in beeld.

## [0.16.0] - 2026-09-28

### Nieuw
- **Nieuw pauzemenu**: Esc opent een compacte kaart met Doorgaan bovenaan, en
  de game blijft zichtbaar. De Besturing is ingedeeld in groepen met
  toetsiconen en een zoekvak.
- **Garage met tabbladen** per soort voertuig, filters (van jou, te koop, op
  slot) en sorteren op naam, prijs of snelheid.
- **Alle winkels als de autoshop**: eerst bekijken in 3D, dan pas kopen.
  Wapens met schade en bereik, kleding en kapsels op Tammo of Anita zelf,
  snacks en producten in 3D, upgrades op je eigen auto met voor/na, en
  kraslotjes om te krassen. Bij het pandjeshuis staat kopen bovenaan.
- **Nieuwe HUD linksboven**: portret van wie je speelt, hart en schild met
  duidelijke balken. Ook de autonaam, de straat en wijk en de duif-modus
  hebben de nieuwe stijl.
- Eigen kaarticonen voor thuis en je garage, en een grotere legenda.
- Vangrails en hekken langs de ring breken als je er hard tegenaan rijdt.

### Verbeterd
- **Minder haperingen**, vooral op de laagste stand en tijdens het rijden
  langs het Ommeland, en de flitspaal is niet meer zwaar.
- Bij het aftellen van een race sta je echt stil tot GO.
- De Fjord Frituur staat stil tijdens een dienst en klanten wachten netjes
  op de stoep.
- Geen automatische paarse route meer naar je garage.

### Opgelost
- Je gleed opzij in de flat.
- Overlappende kolommen bij Missies in het menu.
- Geld dat door de NaN-bug kwijt was, wordt bij het laden hersteld.

## [0.15.0] - 2026-09-28

### Nieuw
- **Een thuis voor Tammo en Anita**: een appartement aan de Pleiadenlaan in
  Paddepoel, met een eigen garage waar al je voertuigen echt geparkeerd staan.
  Instappen en wegrijden, en terugzetten slaat hem weer op. Slapen, een
  eierbal uit de frituur en je kledingkast. Een nieuw spel begint thuis.
- **De Ommelanden op de echte kaart**: echte wegen, spoorlijnen, kanalen en
  dorpen tot zo'n 12 km rond de stad, met Groningse dorpsnamen op de borden.
  De trein stopt nu ook in Haren, Zuidhorn, Sauwerd, Winsum, Bedum, Stedum,
  Loppersum en Kropswolde.
- **Tien nieuwe wapens**: honkbalknuppel, hockeystick, bezem, fietspomp,
  klomp en polsstok, plus een jachtgeweer met vizier, de carbidbus,
  vuurwerkpijlen en een waterpistool (waarmee je ook brandjes blust).
- **Na het einde** krijg je de Fjord Frituur te zien en rijd je er meteen
  mee weg, en wijst de route je naar de volgende uitdaging.

### Opgelost
- Een crash ("Cannot read properties of undefined") door de traumaheli.
- Het geld kon "NaN" worden. Dat kan niet meer, en een kapotte save krijgt
  geld terug.
- Soms viel al het geluid weg en kwam niet meer terug.
- De legenda van de kaart is in logische groepen ingedeeld.

## [0.14.0] - 2026-09-28

Een grote bundel: mooiere opening, rustiger beeld, levendiger personages.

### Nieuw
- **Nieuwe openingsscène**: een filmpje van anderhalve minuut met een echt
  verhaal. Grunn bij zonsopgang, de Gouden Eierbal, Tammo en Anita met hun
  droom, een schim van Jelle, en zo door naar de eerste missie.
- **Rikus**, Tammo's jeugdvriend en nacht-dj van Radio Nachtstreek, vertelt
  het verhaal, belt af en toe en juicht mee in de finale.
- **Tammo is duivenfluisteraar**: hij stuurt de duiven. Anita heeft een
  geheim Fries contact, en Tammo is daar niet blij mee.
- **Gekleurde namen** in alle ondertitels, per personage een eigen kleur.
- **Automatisch richten** met de rechtermuisknop, met richtkruis en
  wisselen met Tab. Schoten raken nu ook echt.
- **Politie te paard** patrouilleert door de binnenstad en de parken.
- **Dronken** tijdens de kroegentocht, per kroeg erger (instelbaar).
- **Het Groninger Museum van binnen**, met de vitrine in zaal 3.
- **Nieuw Escape-menu** met iconen en een 3D-garage om je voertuigen te
  bekijken.
- **Routes in kleuren**: paars voor je eigen bestemming, geel voor missies en
  roze als je moet opknappen of je eigen auto moet laten repareren.
- **Fietsen**: met Shift even flink doortrappen, en de fatbike is sneller.
- De trailer speelt bij elke start (overslaan met de spatiebalk ingedrukt).

### Verbeterd
- **Veel rustiger beeld**: de witte teksten bovenin zijn weg. Meldingen komen
  als één duidelijke kaart tegelijk, met één doelregel, en telefoon en Sikkom
  schuiven netjes in beeld. Toetshints zijn iconen die vanzelf verdwijnen.
- **Stemmen lopen niet meer door elkaar**; jingles worden overgeslagen als
  iemand praat.
- Wijk-flyovers en andere onderbrekingen hooguit eens per paar minuten.
- Teksten passen beter bij wie ze zegt (Tammo eigenwijs, Anita weet beter).
- Winkels: eerst kiezen, dan pas kopen, met een voorbeeld van je nieuwe lak.
- De legenda van de kaart is ingedeeld in duidelijke onderdelen.
- Jelle springt met zijn polsstok nu echt over het water.
- Wielen draaien in cutscenes, en de minimap draait mee als duif.

### Opgelost
- Missies die niet te starten waren omdat de start in een gebouw lag, en
  winkels en horeca die in gebouwen zaten.
- Het UMCG en het Groninger Museum zagen er kapot uit.
- Wegen en fietspaden door gebouwen: nu een echte doorgang, of dicht.
- Een blokkade op de ringweg tijdens de ringrace, een dubbel zwart plafond in
  de verdiepte ligging, en rook boven straatniveau.
- Het spoor kon je niet altijd omhoog volgen.
- Bij de spuiterij kreeg je auto een andere kleur dan gekozen.
- Met de auto aankomen bij de fatbike-missie liet hem meteen mislukken.
- Bij het fietsdepot werden het steeds meer fietsen (nu hooguit vijf).

## [0.13.0] - 2026-09-27

Het verhaal komt tot leven.

### Nieuw
- **Jelle, Durk en Douwe in beeld**: de Friese schurk en zijn tweeling-
  handlangers zie je nu echt, met hun trekker-limo, een livestream, de
  tweeling op één fatbike en een dronken Durk die zich verspreekt.
- **Jelle neemt contact op** met telefoontjes, voicemails, een livestream op
  je telefoon, Sikkom-posts en handgeschreven kaartjes, allemaal ingesproken.
- **De verteller** vat bij het begin van elk deel samen wat er eerder
  gebeurde en komt terug bij de grote keerpunten.
- **Wat weten we?** in het menu bij Missies: alle aanwijzingen en keerpunten
  tot nu toe, zonder spoilers. Aanwijzingen vallen ook op in cutscenes.
- **Wissel tussen Tammo en Anita** met een eigen overgang en een reden waarom
  juist die het beste past bij de volgende stap.
- De vlag op d'Olle Grieze krijgt eerst een eigen shot, en valt als echt doek
  naar beneden.

### Verbeterd
- Cutscenes met bewegende camera's, personages die gebaren en naar elkaar kijken.
- Minder duivenmissies: de vliegles zit in de verkenning van het museum, en
  in "Waar is de Fjord?" vraag je een getuige en volg je een tracker.
- Rustige momenten tussen Tammo en Anita in de auto bij de belangrijkste
  gebeurtenissen.

### Opgelost
- Aan het einde van het verhaal kon je missies niet overslaan. Nu kan dat bij
  elke stap, ook tijdens de finale.
- Een duivenstap stuurde je eerst naar het verkeerde duivenbord.

## [0.12.0] - 2026-09-27

Minder Fries, meer Grunnegers.

### Nieuw
- **Dubbele ondertitels**: alle Friese tekst krijgt de Nederlandse vertaling
  eronder, en moeilijke Grunneger uitdrukkingen ook. Overal: in cutscenes,
  tekstwolkjes, de telefoon, Sikkom en meldingen.
- **Meer Grunnegers op straat**: voetgangers, politie, marktkooplui,
  buspassagiers, taxiklanten en klanten van de Fjord Frituur praten nu
  echt Gronings, en ingesproken.

### Verbeterd
- Jelle praat vooral Nederlands met een Fries sausje, Durk en Douwe gewoon
  Nederlands. Het blijft een Grunneger game.

## [0.11.1] - 2026-09-27

### Verbeterd
- **Meer geld, lagere kosten**: missies en bijbaantjes betalen flink beter,
  en repareren, spuiten, tunen, wapens, munitie, vesten, boetes en
  kentekens zijn goedkoper. Na zo'n half uur spelen kun je een auto of een
  wapen plus reparaties betalen, en de duurste voertuigen zijn haalbaar na
  de Romp.
- Verstopte eierballen leveren €50 op (en een bonus voor alle 30), en de
  Fjord Frituur betaalt na het verhaal een dagloon.
- Te weinig geld in een winkel? Je krijgt nu de tip om via Ubbo bij te
  verdienen.

## [0.11.0] - 2026-09-27

### Nieuw
- **De Museumkraak is een echte kraak**: sluip langs bewakers met
  zaklampen en draaiende camera's (bukken helpt), zet met een timing-spelletje
  de stoppenkast uit, en ontdek de lege vitrine met het kaartje van Jelle.
  Word je gezien, dan begin je dat stukje opnieuw; na drie keer leidt
  Tammo iedereen af.
- **Waar is de Fjord?** met een echte goederentrein: je gestolen Fjord rijdt
  een autowagon op. Ram hem op tijd tot stilstand, of ga bij de overweg aan
  de Peizerweg staan zodat de machinist moet stoppen.
- Jelle's ontsnappingen gebruiken nu de echte fierljep-sprong over het water.

### Opgelost
- Auto's maken geen sprongen meer over toppen en opritten van de ringweg, en
  springen niet meer naar een andere rijbaan waar wegen over elkaar lopen.

## [0.10.1] - 2026-09-27

### Opgelost
- **Geheugenlek**: de game hield onderweg steeds meer grafisch geheugen vast
  (vooral bij voetgangers en vonken), waardoor hij na een tijdje trager werd.
  Dat blijft nu stabiel, ook na lang spelen.
- De trailer en **Benchmark draaien** lopen zo'n 40 tot 60% soepeler, met
  mooiere shots van de traumaheli en de ringweg-race en een goed leesbaar logo.

## [0.10.0] - 2026-09-27

Na het einde is het nog lang niet klaar.

### Nieuw
- **Uitdagingen tegen Jelle Terpstra**, vrij te spelen na het einde van het
  verhaal, met medailles en records:
  - **Elf Bruggenrace**: een rondje Diepenring onder elf bruggen door, per
    speedboot tegen Jelle.
  - **Fierljep-duel** bij het Hoornsediep: aanloop, stok pakken en klimmen,
    op tijd, anders lig je in het water.
  - **Skûtsje-sprint** van de Oosterhaven naar de Hoge der A, met je zeil
    op de wind.
- **De Fjord Frituur** is van jou: Anita's foodtruck. Parkeer op drukke
  plekken (Grote Markt, Vismarkt, Noorderplantsoen, Euroborg op wedstrijddagen,
  de Poelestraat 's nachts), serveer eierballen en frikandellen en verdien
  bij met fooien en upgrades.
- **Een echt skûtsje** met zwaarden, gaffel en bruinrood zeil, ook in de
  skûtsje-missie van het verhaal.

## [0.9.0] - 2026-09-27

Grunn voelt nog meer als Grunn.

### Nieuw
- **Reclameborden** langs de grote wegen met *"Er … niets boven Groningen"*-
  varianten, die meeveranderen met je voortgang in het verhaal.
- **De Gerrit Krolbrug** meldt elke keer een andere storing, en de
  omleiding wordt steeds indrukwekkender dan de brug zelf.
- **Bijnamen**: d'Olle Grieze, de Kiekdeuse, de Apenrots en het Cruiseschip
  hoor je op straat en zie je op de kaart.
- **"Kon minder."**: het hoogste compliment na een perfecte missie.
- **Het Noorderplantsoen** loopt vol met kleedjes, speakers en barbecues
  zodra het warm en droog is.
- **Aaltje en Grietje**, twee droge koeien met commentaar op je chaos, op
  het laadscherm en in Sikkom.
- **Evenementen**: de Bloemetjesmarkt (vol touringcars en kamerplanten),
  Bommen Berend met vlaggen op de Grote Markt en KEI-week, soms ook als
  verrassingsdag.
- Het **Peerd van Ome Loeks** staat elke nacht op een andere rotonde.
- 's Nachts buiten de stad: **Radio Nachtstreek**.
- Een plaquette waar het Oosterpark-stadion stond, en supporters die blijven
  zingen.
- Fietsers nemen voorrang, en gestolen fietsen duiken later ergens anders op.
- De navigatie heeft bij Ring Zuid zo zijn eigen mening.

## [0.8.0] - 2026-09-27

**Het verhaal is compleet**: deel 3, de Staart. Speel *Alles voor één
eierbal* van begin tot eind.

### Nieuw
- **De Staart**:
  - Kaap Jelle's skûtsje op de Diepenring (met een huurboot).
  - Vlieg met de traumaheli achter zijn luchtballon aan.
  - Zoek als duif je gestolen Fjord en ram hem tot stilstand voordat de
    trein vertrekt.
  - Haal mosterd, eieren en stoetbrood voor het beslissende bod, en
    verdedig je kraam op **Gronings Ontzet** in de grote finale, met
    Bommen Berend in de jury.
- **Een echt einde**, met epiloog en aftiteling. Daarna speel je gewoon
  verder in Grunn.
- Nieuwe gesprekjes van Tammo en Anita in de auto over de finale.
- Alle nieuwe teksten zijn ingesproken, met twee nieuwe stemmen.

## [0.7.0] - 2026-09-27

Maus' tweede speelsessie verwerkt, en een grote schoonmaak van bekende bugs.

### Nieuw
- **Elk voertuig is te koop of vrij te spelen**: 46 voertuigen, van
  studentenbarrel tot midibus, taxi en speedboot. Speciale voertuigen (de
  Poen Express, ambulance, tankwagen, Jelles trekker-limo, stadsbus,
  politieauto en politieboot) speel je vrij via het verhaal, bijbaantjes en
  prestaties. Alles staat in de Garage in het Escape-menu, met prijs of hoe
  je hem vrijspeelt.
- **Steel de trein**: stap in de cabine van een stilstaande trein en rijd
  over het spoor. De politie vindt dat minder leuk.
- **Ubbo**: bijbaantjes op afroep in je telefoon, met verdienste en afstand.
- **Grootte interface** in Instellingen → Weergave. De hele HUD schaalt nu
  mee met je scherm (1080p, 1440p en 4K), en berichten blijven lang genoeg
  staan om ze te lezen.

### Verbeterd
- De politie komt minder snel achter je aan: een klein ongelukje zonder
  getuigen levert niet meteen een ster op.
- Reclamezuilen vliegen om als je er hard tegenaan rijdt, en je kunt ze
  kapotschieten.
- Bij de bushalte gaan de deuren snel weer dicht, en de dienstregeling is
  ruimer.
- Paraplu's worden gewoon boven het hoofd gehouden, en Anita's benen gaan
  niet meer door haar jas.
- De Poen Express is herkenbaar als gepantserde geldwagen, en geparkeerde
  scooters zijn echte scooters om mee weg te rijden.
- Doorzichtige ramen in alle auto's, busjes, bussen en vrachtwagens.
- Geparkeerde auto's, straatmeubilair en bomen verschijnen verder weg.
- De camera gaat niet meer door bomen en bushokjes.
- Kano's en waterfietsen klinken als peddelen in plaats van als een motor.
- Kortere wachttijden bij stoplichten.
- Personages zonder naden bij schouders en heupen, en zonnebrillen waar je
  doorheen kunt kijken.

### Opgelost
- Er zaten mensen in geparkeerde auto's.
- Opstoppingen in het Gasthuisstraatje en rijders die vastliepen bij de Waag
  tijdens de KEI-race.
- Voetgangers liepen door elkaar heen en over het spoor zonder overgang.
- Tammo of Anita bleef hangen bij doorgangen door gebouwen.
- Te lage doorrijhoogtes rond het Julianaplein, en opritten van de ringweg
  die niet aansloten op de rijbaan.
- Brokstukken van een ontploffing op een viaduct vielen naar de straat.
- De crash-replay speelde af bij elke ontploffing in de buurt.
- De driehoekige inham bij de kade met een verkeerde rand, en steigers bij
  woonboten waar je doorheen zakte.
- De wijk-flyover direct na een treinreis.

## [0.6.0] - 2026-09-27

Het verhaal gaat verder: deel 2, **de Romp**. En Grunn praat nu echt.

### Nieuw
- **De Romp**: Jelle Terpstra's plan ontvouwt zich. Kaap een tankwagen vol
  frituurvet, race tegen Jelle in zijn zwarte trekker-limousine op de
  ringweg, pik als duif de Friese vlag van d'Olle Grieze los, en ontdek waar
  de Gouden Eierbal is. Tot en met de kus op de rondvaartboot. Wordt vervolgd…
- **Tammo en Anita om de beurt**: het verhaal bepaalt wie je speelt, passend
  bij het moment. Zelf wisselen met C kan niet meer.
- **Een verteller** opent het verhaal, en tussendoor-activiteiten hebben nu
  een reden in het verhaal (onderduiken met de trein, verkennen als duif…).
- **Gesprekjes in de auto**: Tammo en Anita praten onderweg over de missies,
  het verhaal, plekken in de stad en het weer. Meer dan 140 ingesproken
  gesprekjes.
- **Alles ingesproken**: elk tekstwolkje en elke ondertitel heeft nu een stem,
  van voetgangers en klanten tot de duiven-modus.
- **Ballonjacht**: vlieg met de gele traumaheli van het UMCG achter een
  luchtballon aan, door ringen over de stad. Starten bij het UMCG.
- **Trailer**: bij de eerste start (ook één keer voor wie de game al had)
  speelt een korte trailer van Grunn. Later terug te zien als
  **Benchmark draaien** onder Instellingen → Beeld, met je fps als uitslag.
- **Vastgelopen? Zet me vrij** en **Missie afbreken** in het menu, zodat je
  nooit meer vast komt te zitten.

### Verbeterd
- Cutscenes, doodgaan en opgepakt worden kunnen niet meer blijven hangen;
  vastzittende toetsen worden losgelaten.
- Laden zet je nooit meer in het water of midden in een oude cutscene.

## [0.5.0] - 2026-09-27

Het verhaal begint: deel 1, **de Kop**.

### Nieuw
- **Alles voor één eierbal**: Tammo en Anita willen de Gouden Eierbal uit
  het Groninger Museum, en Anita droomt van haar eigen frietwagen, de
  *Fjord Frituur*. Drie nieuwe missies: pinnen met de hele automaat, als
  duif het museum verkennen, en de museumkraak. Maar de vitrine is leeg,
  op een kaartje na: *"Tige tank! – W."* Maak kennis met de Friese
  snackbaron **Jelle Terpstra**. Wordt vervolgd…
- **Je hoeft nooit te zoeken wat je kunt doen**: de route wijst steeds de
  volgende stap aan, afwisselend missies en andere dingen (een eierbal
  halen, een wapen of fiets kopen, duif worden, wachten tot het donker is),
  met een berichtje van Tammo of Anita. Je eigen routepunt gaat altijd voor.
- **Geld is geen probleem**: het verhaal levert ruim genoeg op voor alles
  wat een volgende stap vraagt, en komt je toch iets tekort, dan schiet
  iemand het voor.
- **Missie overslaan**: lukt een missie niet, dan kun je hem overslaan en
  verder met het verhaal (knop na het mislukken, of in het menu bij Missies).

### Opgelost
- **Ringweg**: geen zwart blok, zwevend hek of gaten naast de taluds meer,
  geen hokken en losse daken op de weg, pijlers naast de wegen eronder,
  en een vangrail waar een oprit langs de verdiepte ring omhoog komt. Auto's
  blijven op hun eigen rijbaan waar wegen over elkaar lopen, en de
  lijnmarkeringen lopen niet meer dwars over andere rijbanen.
- Voetgangers lopen niet meer over de ringweg.
- Het verhoogde spoor is berijdbaar in plaats van dat je door de kaart zakt.

## [0.4.0] - 2026-09-26

Een grote ronde op basis van de speelsessie van Maus.

### Nieuw
- **Wat is er nieuw** in het hoofdmenu: de volledige changelog van alle
  versies, gewoon over de stad heen.
- **Nieuwe muziek**: zeven nieuwe nummers op G-Music, elk met een verzonnen
  artiest, en na elk nummer een jingle. Eigen muziek tijdens races en
  politieachtervolgingen; G-Music pauzeert en gaat daarna verder waar hij was.
- **Garages**: 56 werkplaatsen en tankstations met een rolluik dat opengaat.
  Repareren (ook de deuken), spuiten, nieuwe kentekens en upgrades. Monteur
  Henk belt als je auto beschadigd is. Schade aan je eigen auto's wordt onthouden.
- **Verkeer**: stoplichten met een eigen fase voor fietsers, voorsorteren,
  haaientanden en voorrangsborden, echte busbanen, en ambulances, taxi's en
  een geldtransport die gewoon rondrijden. Met **L** zet je zwaailichten en
  sirene aan in een gestolen politieauto of ambulance, en het verkeer gaat
  voor je aan de kant.
- **Meer voertuigen en boten**: midibus, SUV, roestbak, bakfiets,
  bestelbus, vrachtwagen, e-step, en zeven soorten boten van kano tot
  rondvaartboot. Boten hebben schippers, passagiers en 's nachts lichten.
- **De EIKEA** aan de Sontweg, het complete UMCG en zwerfvuil op straat.
- **Politie op de fiets en te paard**, die afstapt om je op te pakken.
- **Race-info in beeld**: positie, tijd, resterende tijd en checkpoints.
- Achterom kijken in een voertuig met **Q** of de middelste muisknop.
- Schuiven voor helderheid en voor stemmen (los van muziek en effecten).
- Wisselen tussen volledig scherm en venster met **Alt+Enter** of **F11**
  (op de Mac ook Ctrl+Cmd+F).
- Ingesproken bazen bij de bijbaantjes, en Tammo of Anita vertelt echte
  feitjes tijdens de rondvaart.

### Verbeterd
- **Rijden**: auto's veren en hellen over, halen hogere topsnelheden (een
  sportwagen 230 km/u), wielen draaien en sturen mee, en in plassen verlies
  je grip. Een kapotte auto vliegt eerst in brand en ontploft dan, met een
  flinke explosie. Uit een rijdende auto duik je eruit.
- **Schieten** voelt als schieten: vuurflits, terugslag, inslagen per
  oppervlak en kogelgaten die blijven zitten.
- **Minder haperingen**, vooral bij de overgang naar de avond en het eerste schot.
- **Missies**: KEI-week is een fietsrace tegen studenten, de ringrace heeft
  eerlijkere tegenstanders, Noorderzon is lastiger, schade telt goed mee,
  en een aangereden voetganger laat een missie of bijbaantje niet meer mislukken.
- **Politie** ramt je, stapt uit om je op te pakken en zet grotere wegblokkades neer.
- **Cutscenes**: wijk-flyovers vliegen laag door een echte straat en komen
  niet meer tijdens missies; overslaan doe je door de spatiebalk even
  ingedrukt te houden. Mooiere scènes bij doodgaan en opgepakt worden, en een
  duidelijkere openingsscène.
- **Beeld**: grotere minimap, een nieuwe klok, een grotere "Nu op G-Music"
  en één kleur voor stad en Ommeland op de kaart. Eén vinkje per categorie
  in de legenda, voor kaart en minimap samen.
- Tammo en Anita rijden altijd samen, ook achterop de fiets of step, en er
  zijn animaties voor in- en uitstappen en iemand uit een auto trekken.
- Mensen zitten echt op de boot, zwemmen bij mooi weer bij bruggen en
  zwaaien als je langsvaart. Anita's haar is netter.
- Over lage hekjes springen, brugleuningen breken makkelijker en de toeter
  is veel harder.

### Opgelost
- Je werd een NPC als je op een fiets stapte, en er verscheen een
  voetganger als je afstapte.
- Door woonboten lopen, en voertuigen die vlak voor je neus verschenen.
- Geparkeerde auto's hadden hun lampen aan.
- De rondvaartboot ligt nu aan de kade.

## [0.3.0] - 2026-09-26

### Nieuw
- **Nieuwe bootmissie**: een heel rondje Diepenring onder twaalf bruggen door.
  Rustig beginnen, en dan komt Schipper Wiebe met zijn megafoon achter je aan
  in zijn sloep. Hou de toeristen tevreden (botsingen maken ze bang, verhalen
  bij de bezienswaardigheden maken ze blij) en schud Wiebe af — bij het
  museum weet hij de brug niet zo goed.
- **Doodgaan en opgepakt worden als in een misdaadgame**: de traumaheli brengt je naar
  het UMCG (of de ambulance naar een dichtere huisartsenpraktijk), of de
  politie brengt je naar het dichtstbijzijnde bureau. Daar staat je partner
  met je rode auto al klaar.
- **Je eigen voertuigen**: gekochte voertuigen blijven van jou, met hun lak
  en upgrades. Laat ze via de telefoon-app *Voertuigen* of het nieuwe
  tabblad **Garage** in het Escape-menu afleveren: ze staan dan om de hoek
  op een veilige plek, buiten beeld. In je eigen voertuig stappen is nooit
  meer diefstal.

### Verbeterd
- **Flink hogere framerate** (zo'n 1,6 tot 1,8 keer sneller), zonder dat het
  beeld er minder mooi van wordt.
- **Kaart**: waypoints zetten werkt weer (rechtermuisklik of Del om te
  wissen), en de route is nu ook op de grote kaart goed te zien, in paars,
  geel (missie) of oranje (bijbaantje).
- **Minimap**: veel rustiger, verder ingezoomd en met pictogrammen in plaats
  van stippen. Per categorie kies je in de legenda of die ook op de minimap
  staat.
- **Geen gratis spullen meer op straat**: geld, wapens, gezondheid en vesten
  koop je nu in de winkels. Een nieuwe game begint met €250.
- Kusjes geven doe je nu met **K**, zodat je niet meer per ongeluk Anita of
  Tammo kust als je in je auto wilt stappen.
- De naam van je voertuig verschijnt groter en langer rechtsonder in beeld
  als je instapt.
- Brugleuningen zijn stevig, maar breken af (en plonzen het water in) als je
  er hard tegenaan rijdt.

### Opgelost
- Boten voeren door de kademuren, en zwemmend kon je onder de kaderand door.
- In je eigen auto stappen telde soms als autodiefstal.

## [0.2.0] - 2026-09-26

### Nieuw
- **De hele ringweg**, rondom de stad en op de echte hoogte: de Zuidelijke
  Ringweg ligt verdiept (tot 8 meter onder het Winschoterdiep door, via het
  aquaduct), elders rijd je over taluds en viaducten met soepele opritten.
  De kaart is daarvoor flink groter geworden.
- **Ringrace** over de volledige ring van 17,5 km, met getunede raceauto's.
- **Zes bijbaantjes**: Hap & Rap bezorger, Grunn Taxi, stadsbus lijn 3,
  rondvaartgids, fietsdepot-handhaver en KEI-week verhuizer. Met levels,
  streaks, records en een eigen prestatie-categorie.
- **Duif-modus in de stad**: bij zes duivenborden (o.a. Vismarkt met Opa
  Geert en de duiventil bij de volkstuinen) word je met E een duif; met X
  land je weer als Tammo of Anita, precies waar je stopt.
- **Fast travel met de trein** tussen Hoofdstation, Noord en Europapark,
  inclusief vertrekbord met Groningse vertragingen.
- **57 winkels** door de hele stad, plus nieuwe soorten: avondwinkel,
  snackbar, fietsenmaker, tuning-garage, pandjeshuis en bootverhuur.
- **Naadloze overgang naar de Ommelanden**, ook op de kaart en minimap:
  doorlopende wegen, volkstuinen, sportparken, lintbebouwing, kanalen en
  dorpen met naambordjes.

### Verbeterd
- Elke nieuwe game begint met de openingsscène (de knop is uit het menu).
- Rustigere wijk-flyovers die de hele wijk in beeld brengen.
- Muziek dipt niet meer mee met auto- en sirenegeluid; rijker motorgeluid.

### Opgelost
- De rondvaartboot zat vast tussen een woonboot en de kade.
- Bomen op de weg en auto's die bij het aquaduct in het water zakten tijdens
  de ringrace.

## [0.1.1] - 2026-09-26

### Opgelost
- Ringrace: geen bomen meer midden op de weg, en bij het Europaplein rijd je
  over het water in plaats van erin (geldt voor 18 van zulke plekken).

## [0.1.0] - 2026-09-25

### Nieuw
- **Voertuigen**: snellere (fat)bikes, scooters en boten, veel beter
  remmen, auto's stelen met één druk op E, geparkeerde auto's en fietsen
  die je kunt meenemen, en voertuigen die voor je remmen.
- **Politie** met echte zwaailichten en een zoeklicht in de heli; ze
  spawnen buiten beeld en arresteren je niet meer door je aan te rijden.
- **Ringrace met tegenstanders**, winkels (wapens, kleding, kapper,
  fietsen, auto's, loterij), 80 prestaties met medailles en 30 verstopte
  verzamelobjecten.
- **Carmageddon-stijl** spetters (uit te zetten bij Weergave).
- **Nieuwe landmarks**: Martinikerk, Der Aa-kerk, Forum, Groninger Museum,
  Hoofdstation, Academiegebouw, Goudkantoor en Euroborg.
- **Ommelanden** vol boerderijen, wierdedorpen, windmolens en kanalen.

### Verbeterd
- Botsingen tussen alle soorten objecten, loopbare doorgangen door gebouwen
  en stevige brugleuningen.
- Tammo en Anita lopen naast elkaar in plaats van achter elkaar.
- Rustigere camera's in cutscenes, te voet en in de auto.

### Opgelost
- Muur op een brug waar je doorheen kon, zwevende woonboten, en je hoofd
  dat door bruggen ging in een boot.
- Spawnen in een afgesloten binnenplaats bij het Academiegebouw.

## [0.0.0] - 2026-09-25

De eerste versie: alles wat er tot de eerste desktop-release gebouwd is.

### Wereld
- **Groningen op echte schaal**, gebouwd uit OpenStreetMap-data: zo'n 35.000
  echte gebouwen, wegen met stoepen en fietspaden, bruggen, de Diepenring en
  kanalen, parken, bomen en een terrein met echte gaten voor het water.
- **Landmarks** met een echt 3D-model van de Martinitoren en eigen modellen
  voor andere herkenningspunten; ramen met nep-interieurs die 's avonds
  oplichten, en straatnaambordjes op de gevels en op de weg.
- **Dag- en nachtritme** met straatverlichting, natte straten na een bui,
  gevarieerd weer (vooral motregen en buien, zelden een echte storm), echte
  3D-regen en post-processing met bloom.
- **Spoorwegen** met treinen tussen Hoofdstation, Noord en Europapark,
  spoorwegovergangen met slagbomen, en viaducten waar het spoor over wegen gaat.
- **Verkeerslichten** op alle echte kruispunten uit OSM, waar het verkeer
  netjes voor stopt en in de rij aansluit.
- **Straatmeubilair**: massa's fietsen, kliko's, ondergrondse containers,
  paaltjes, bloembakken, reclamezuilen, bushokjes en bordjes, en platte daken
  met luiken, zonnepanelen en installaties.
- **De Ommelanden** voorbij de stadsrand: eindeloos weiland met sloten,
  boerderijen en koeien, schapen en paarden, plus een eenmalige cutscene.

### Leven in de stad
- Verkeer met auto's, bussen, fietsers, scooters en boten; voetgangers die
  lange routes lopen, oversteken bij zebrapaden en op bankjes gaan zitten.
- Meeuwen, eenden en duiven, luchtballonnen, en de UMCG-traumaheli die af en
  toe op het dak van het ziekenhuis landt.
- Ragdolls voor iedereen, en losse objecten die wegvliegen als je ze raakt.

### Rijden en lopen
- Misdaadgame-achtige besturing: de muis draait de camera om je personage heen,
  WASD beweegt ten opzichte van de camera.
- Auto's, bussen, fietsen, scooters en boten met botsingen, schade, wrakken
  die blijven liggen en roken, en je eigen rode auto.
- Springen, bukken (met een echte sluip-animatie), zwemmen en uit het water
  klimmen, slaan en schieten met animaties, en wapens wisselen met het
  scrollwiel.
- Tammo en Anita samen: wissel met C, en ze lopen met je mee.

### Politie en misdaad
- Wanted-level met politieauto's, agenten te voet, een politieboot en een
  helikopter.
- Sikkom-nieuwsberichten en telefoonmeldingen over wat je in de stad uitspookt.

### Missies en verhaal
- Acht missies met een eigen verhaal rond Tammo en Anita, grappige lokale
  teksten en ingesproken tussenfilmpjes.
- Een openingsmontage in de stijl van de trailers van grote misdaadgames, ook ingesproken.
- Wijk-flyovers als je voor het eerst in een nieuwe wijk komt.
- Horeca waar je met E iets bestelt om op te knappen.

### Duif-modus
- Vlieg als duif over Grunn, poep op alles en verzamel punten en prestaties.

### Kaart en interface
- Grote kaart met routeplanner, waypoints, zoeken, fog of war en een legenda
  met filters; draaiende minimap in misdaadgame-stijl.
- Contextuele toetshints (open-wereldgame-stijl), wapenicoon, de naam van je
  voertuig bij het instappen, en een Escape-menu met instellingen in tabbladen.
- Opslaan en laden.

### Geluid
- G-Music met echte nummers en jingles, het themanummer in het
  hoofdmenu, ruimtelijk 3D-geluid, gesynthetiseerde motoren en effecten, en
  ingesproken stemmen voor Tammo, Anita, NPC's, politie en Sikkom.

### Speelbaar op elke computer
- Standalone desktop-app voor macOS (Apple Silicon en Intel) en Windows,
  volledig offline, standaard op volledig scherm.
- Voor wie het liever zonder app doet: een ZIP met `START DE GAME.bat` die op
  Windows zelf Python regelt en de game in de browser opent.























