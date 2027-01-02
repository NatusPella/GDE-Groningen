# Spec: Samen spelen (multiplayer)

> Canonieke spec. Vervangt de regelinhoud van `docs/MULTIPLAYER-VISIE.md`,
> `docs/COOP-GAST.md`, `docs/COOP-OPSLAAN.md` en `docs/COOP-OVERDRAGEN.md`;
> die blijven als detailnaslag. `AGENTS.md` wint bij twijfel.

## Doel

Eén wereld, meer spelers: één spel draait de wereld, de anderen tekenen snapshots
en sturen invoer. Eenspeler is een sessie van één. Iedereen houdt zijn eigen geld,
verhaal en bezit; elke nieuwe functie krijgt een regel over Samen spelen.
- **PvP-interpolatie:** een gast interpoleert normaal 120 ms achter op de snapshots;
  zodra minstens twee spelers niet-passief zijn (een echt gevecht), wordt dat 60 ms
  (`interpDelayVoorPvp`, `tickCoopNet`, #806), zodat reacties sneller in beeld staan.

## De ingang: altijd een sessie
Sinds #528 is Samen spelen de standaard, niet iets wat je erbij doet (ADR 0022).
- **Bij de eerste start** ziet de speler één scherm: zijn naam (die het spel onthoudt)
  en de vraag of hij met andere spelers meedoet. Ja of nee, en die keuze blijft bewaard
  in `gde-settings` als `onlineMeedoen`.
- **Ja** → het spel opent de expliciete lijst met openbare sessies; de speler kiest daar
  zelf. Sluit hij dat scherm zonder sessie, dan zoekt de automatische terugval alsnog een
  passende sessie en host anders zelf **besloten** (#556): geen aankondiging en geen plek
  in de openbare lijst. Openbaar maken doet de speler die de sessie host zelf in de lobby, met de
  #438-melding (`hub.zetOpenbaar`); dat hoort bij het hosten (uitvoering of serverinstelling) en is geen recht (ADR [0069](adr/0069-geen-hostrechten.md)); het bootpad gaat nooit ongevraagd naar buiten. De
  volgorde staat in ADR [0026](adr/0026-bootorde.md).
  **Nee** → een besloten sessie van één: niets naar buiten, niets in een lijst,
  niemand komt binnen.
- **Enter in het naamveld is geen toestemming** (#556): typen + Enter zet alleen de
  focus op "Meedoen"; de keuze telt pas bij een knop of een tweede, bewuste Enter.
- **Ontbrekende waarde is geen ja.** Is `onlineMeedoen` niet gezet, dan vraagt het spel
  het één keer en zoekt het intussen geen contact. Een oude installatie wordt nooit
  stil openbaar.
- **Aanpasbaar** bij Instellingen > Samen spelen, samen met naam en kleur. Aanzetten
  opent het tabblad Samen spelen, waar de lobby (#95) host of aansluit; uitzetten maakt
  de sessie besloten (bestaande gasten blijven, nieuwe komen er niet bij, de regel
  verdwijnt uit de lijst). De schakelaar staat bij het profiel op het tabblad Spelers,
  dat er sinds #530 ook zonder sessie is: anders is "Alleen spelen" bij de eerste start
  een doodlopende weg.
- **Ontsnappen via Escape** gaat altijd: naar een besloten sessie, alleen of met
  vrienden via een kamercode, zonder de eigen voortgang te verliezen (#527).
- **De sessie van één is gewoon je eigen spel** (#554, ADR [0024](adr/0024-eenspeler-is-een-sessie-van-een.md)):
  `game/js/coopsolo.js` opent een gewone gastheer-sessie met `SOLO_MAX` 1 en alleen plek 0,
  zonder aankondiging, poort of verbinding (`scripts/coopsolo_test.mjs`). Alles wat van een
  gast afhangt valt terug op alleen spelen: de metgezel volgt de volg-AI omdat er geen
  gast-invoer is (`coop.local` staat in elke sessie op `false`; zonder gasten doet de
  volg-AI het werk, #559), de controller houdt de gewone D-pad-functies (#560), de
  uitlegkaart Samen spelen komt na de eerste missie (#568) en 7/8/9 zet zonder gasten geen
  baken (#567). Wie Samen spelen opent, stopt de sessie van één eerst.
- **De openbare lijst** toont naam, aantal spelers, versie en de publieke hostsleutel
  van de sessie (aankondigingsformaat 3, #795). Die sleutel bindt het join-antwoord
  aan de echte host, is geen persoonsgegeven en wordt nergens opgeslagen (ADR
  [0029](adr/0029-hostsleutel-in-aankondiging.md)). Nooit een adres en nooit een
  wachtwoord.
- **Het bootpad** is `game/js/sessionboot.js` en is de terugval na de expliciete lijst
  (ADR [0026](adr/0026-bootorde.md)): zodra de wereld te besturen is (`coopnet.canJoin`)
  en `magOnline()` waar is, haalt het de lijst op (hooguit 2,5 s, daarna zonder lijst
  verder), laat `sessiekeuze.kies()` beslissen en sluit aan, opent zelf een sessie of
  blijft besloten. Mislukt een verbinding, dan volgt `sessiekeuze.volgende()`; na twee
  pogingen opent het spel zelf een sessie. De wereld speelt intussen door en de `reden`
  staat als korte regel in beeld (`scripts/sessionboot_test.mjs`). De sessie van één
  start pas als `sessionBootDone(world)` waar is en `canBootSession` weigert zolang er
  een sessie of overdracht loopt; er komt nooit een tweede hub.

## Rollen

- **Wie het spel opende** (intern `host`) draait de wereld (tijd, weer, verkeer,
  politie, opdrachten), maar is geen baas: iedereen is gelijkwaardig en de rol kan
  wisselen (#439).
- **Gast** is een dunne client: `updateGameplay` doet niets bij
  `coopRole === 'client'`.
- **Lokaal is iedereen de hoofdpersoon** van zijn eigen verhaal en ziet de anderen
  als online-avatar; geen rol per plek (#455).
- **Geen enkel extra recht, ook kicken niet** (ADR [0069](adr/0069-geen-hostrechten.md)). Niets kan alleen de host: gezocht-niveau, voortgang en
  beloning zijn per speler, de wereldtoestand synchroniseert voor iedereen gelijk, en tijd, reizen, slapen, laden, cheats, pauzeren
  en een filmpje overslaan zijn eigen of gezamenlijke keuzes. Wat bij het hosten hoort is uitvoering of serverinstelling, geen recht: de sessie openbaar
  maken in de lobby en de wachtkamer openen. **Een uitvoeringsrol is geen recht:** taken die één speler per sessie doet (de
  wereldsimulatie, de opvraag van live OV, ADR 0063 en 0067) gaan bij een hostwissel vanzelf over met dezelfde toestand.
- **Laden is een groepsstemming (ADR [0137](adr/0137-laden-in-een-sessie.md), #2106).** Iedere speler stelt een eigen opgeslagen spel voor; na ja gaat de wereld terug en alleen de voortgang van de voorsteller komt mee uit dat spel (`GroupLoad.cs`).
- **Kicken is een stemming van de anderen (ADR [0069](adr/0069-geen-hostrechten.md), 13-12).** Elke speler kan een kickvoorstel doen;
  de overige spelers stemmen J of N (zelfde mechaniek als de groepsstemmingen: 10 seconden, geen antwoord is nee, wie wegvalt telt niet
  mee). **De speler om wie het gaat stemt niet mee en telt niet mee in de noemer.** Een meerderheid van de overigen beslist, het
  voorstel telt als de J van de voorsteller en **bij exact evenveel voor als tegen wint de voorsteller** (#1701, eigenaar 19-12; `stemregel.js`, geldt voor elke groepsstemming). Twee spelers: de voorsteller beslist alleen, daarom pas 60 s na de laatste stem (`KICK_TWEE_WACHT_S`) en met een melding aan de te kicken speler; drie: de voorsteller en een overige, bij 1-1 wint hij; vier: twee van drie.
  Misbruikbeperking: één kickvoorstel per speler per 3 minuten (ook na een mislukt voorstel) en een gekickte speler kan 10 minuten niet
  terug in dezelfde sessie (token op de verbodenlijst, kamercode rouleert; per token, niet per persoon, zonder IP-opslag). Het werkt
  zonder host-speler, dus ook op een dedicated server (`nodehost.mjs`); de uitvoering (verbinding verbreken) doet wie de sessie draait
  zonder eigen akkoord. **Ook de speler die de sessie draait kan het doel zijn:** een geslaagde stemming is dan eerst een hostwissel naar de
  volgende speler (`hostWeggestemd`, dezelfde overname als bij een host die wegvalt) en daarna verlaat hij de sessie en speelt hij weer solo;
  met twee spelers beslist de gast alleen. Cooldown en verbod verhuizen niet mee naar de nieuwe host. De beheerder van een dedicated server
  houdt `kick` en `verbied` in de serverconsole als technische uitweg buiten het spel om: geen spelersrecht en niet zichtbaar in het spel.
  Tests: `scripts/coop/kickstem_test.mjs` en `scripts/coop/hostwissel_test.mjs`. Constanten: `KICK_COOLDOWN_MS` (3 min) en
  `KICK_VERBOD_MS` (10 min).
- **Pauzeren is voor jezelf (#687).** Het pauzemenu, de kaart en een winkel zetten
  alleen de invoer van wie ze opent stil; de wereld (en dus de klok en de andere
  spelers) loopt door (`coopnet.js` `coopWereldDoorloop`, `main.js`). Een film die
  iedereen ziet en het wachtscherm pauzeren wél hard (`world.uiHard`, `coopHold`).
- **Starten en stoppen zijn gezamenlijk (#642).** Elke speler start de wachtkamer
  (een gast vraagt het de opener: `vraagStart`/`startverzoek`) en elke speler mag
  "iedereen stoppen" voorstellen; de opener legt dat als stemming aan de groep
  voor (`vraagStop`/`stopverzoek`, J/N, net als de tijd; de opener stemt dan zelf mee) en
  stelt het zelf net zo voor (`stopIedereenVoorstel`, #1603): met medespelers in een lopend
  spel is "iedereen stoppen" voor iedereen een voorstel waar iedereen akkoord mee moet zijn (de
  voorsteller telt als ja); in de wachtkamer of zonder medespelers stopt het meteen. Wie zelf
  weg wil zonder stemming verlaat het spel (gast) of draagt het over (opener). Een filmpje voor
  iedereen overslaan is ook een voorstel met J/N van de groep (ADR 0069, vervangt
  de uitzondering in ADR 0007; de code volgt: nu doet de opener het nog zelf);
  een gast slaat zijn eigen weergave altijd over.
- **De moeilijkheid van de wereld is gezamenlijk (#1169).** Politie en verkeer
  wijzigen vraagt akkoord van de groep. Ook een gast stelt het voor
  (`vraagMoeilijkheid`/`moeilijkheidverzoek`, alleen de wereldopties); de opener
  keurt het voorstel (`difficultyvote.js` `cleanWorldProposal`), legt het de groep
  voor en stemt dan zelf ook met J of N; de vrager telt als ja.
- **Een verhaal-keuze is een stemming van de groep (#686).** De gastheer opent de
  stemming, elke speler (opener op plek 0 en elke gast) stemt met het nummer van
  zijn optie; de meerderheid wint, een gelijkspel beslist de stem van de opener en
  wie niet antwoordt telt niet mee. Zonder stemmen valt de keuze terug op de
  standaardkeuze van de ronde (`coopgroep.js` `stemKeuze`, `stagechoice.js`
  `stemStap`). Berichten `stem` (met `opties`), `stemantwoord` (met `keuze`) en
  `stemuitslag` (met `keuze`); dezelfde JSON-berichten als de tijdstemming, dus
  `PROTO` en `CODEC_VERSION` blijven 2. De gast leest "Jullie kiezen samen" en
  "Stem mee"; de stap en het gevolg blijven van de wereld van de opener.

## Opdrachtstand per groep

- Elke opdracht heeft een id (`<index>|<label>`); stand en deelnemers staan per id
  in `coopmissie.js`, zodat groepen elkaar niet overschrijven. De host stuurt de id
  mee in `missie`; een gast kent alleen zijn eigen id en keuze.
- Een groep heeft een `leider`: de starter, anders de eerste deelnemer (een rol binnen de groep, geen hostrecht). De host kan
  groepen ook buiten de missie boekhouden (`coopGroepStart`/`coopGroepZet`/`coopGroepEind`),
  maar **een groep ontstaat pas bij de start van een activiteit**: zonder activiteit of
  zonder deelnemer maakt de host geen groep, en na afloop verdwijnt ze. De host simuleert,
  maar is inhoudelijk niet de leider. De doelen gaan per slot naar de eigen groep.
- Een gast die een eigen activiteit doet (hengelen, pannenkoeken bakken, de beiaard, boeren)
  is een **groep van één** met hem als leider (`bezig|<plek>|<activiteit>`). Die groep staat
  naast een missiegroep van de host en verdwijnt als hij stopt. Twee door de host
  gesimuleerde missies of bijbanen naast elkaar kunnen nog niet: dat vraagt een keten of
  ctx per groep (open, #492).
- **Meedoen?**: J of N, 10 s, **geen antwoord is nee** (toeschouwer); verplicht bij
  `presence 'beide'`/`needsTwo`; een spoilerwaarschuwing vraagt een eigen J; geen
  late instap bij race, kluisklus of timer (een J later dan 15 s telt niet).
- Meedoen geeft de volledige beloning en de eigen verhaalstap; nee of wegvallen
  geeft niets.
- **1+1=3** (ADR 0020): een tweede deelnemer geeft elk lid 50% meer loon, nooit meer dan 1,5× per
  persoon (`GROEPSBONUS_PER_SPELER` 0,5 en `GROEPSBONUS_MAX` 1,5, besluit #1648;
  `game/js/groepsbonus.js:12-13`); daarboven groeit alleen het totaal. Het aantal spelers
  is niet cap-based begrensd; de verbinding bepaalt de praktische grens. Solo
  blijft factor 1.

## Overdracht

- Elke speler kan gevraagd worden (20 s, J/N); de momentopname gaat in stukken van
  800 tekens over de sessie. Bij mislukken houdt de oude host het spel
  (terugvalkamer, 30 s); bij wegvallen neemt de opvolger (`rangschik`) over na 12 s
  stilte. De aansluittijd is 40 s.
- De nieuwe host schakelt pas om na het expliciete akkoord van de oude host (`hw-over`, alleen aan
  hem) of als de oude host weg is, nooit op een lege wachtrij; een annuleren van de oude host maakt van
  hem geen host. De time-outs zijn gelijk: de nieuwe host geeft het na `TIJD.draait` (15 s) op, net
  als de oude (#1603).  Tests: `scripts/coophostwissel_test.mjs`, `scripts/coop/hostwissel_test.mjs`.
- Mee: klok, dag, weer, gezocht, opdracht met stage en tijd, kapotte objecten,
  bezette voertuigen (model, kleur, schade), zaad en plek. Niet mee: verkeer,
  voetgangers en dieren, geld en voortgang per speler, het verhaal van de nieuwe
  host.
- Elke melding zegt wat er gebeurde, wie het spel heeft en wat de lezer doet.

## Passive mode en PvP

- Iedereen begint passief; schade tussen spelers alleen als beiden actief staan,
  met 10 s afkoel. Een kogel gaat door een passieve speler; wie weggaat is weer
  passief.
- Neergaan door een speler kost niets (volle gezondheid, zelfde plek, 6 s
  bescherming); dood door de wereld blijft zoals hij was.
- PvP alleen buiten passief; bloed en gore mogen daar (constitutie 6) maar worden
  nog niet getekend. Een aanval op een passieve speler meldt dat één keer per 5 s.
- Arena (#454): 2–8 niet-passieve spelers, 2,5 minuut, geen late instap of
  teamwissel.

## Beloningen en bewaren

- Beloning per gebeurtenis met een id, nooit dubbel; `coopbeloning.js` keert het volle
  bedrag één keer per deelnemer uit (`BONUS_FACTOR` 1, `game/js/coopbeloning.js:7`), want
  de oude samenwerkingsbonus bestaat daar niet meer. De 1+1=3-factor is een tweede,
  aparte laag uit `game/js/groepsbonus.js:16` en gaat op de betaalhaak over het bedrag
  van die speler; wedstrijden belonen per plek.
- Alleen wie meedoet krijgt geld (besluit coördinator 09-12): een uitbetaling van de host zonder
  groep, zonder lopende opdracht en zonder deelnemerslijst (`slots`) gaat naar niemand
  (`deelMetGasten` in `coopnet.js`). Een oogst, een kermisprijs of een solo-uitdaging van de host
  is dus van hem alleen; bus, trekker, trein, arena en kraak noemen hun deelnemers zelf.
- Iedere speler schrijft zijn eigen save: elke 60 s, na een gelukte opdracht, bij
  binnenkomst en bij het einde van de sessie. Alleen in een echte sessie: Alleen
  spelen (de sessie van één, #554) houdt zijn eigen save-momenten en schrijft geen
  checkpoint en geen extra verrekening aan het eind (#569).
- Geld, loopbaan, gebieden, prestaties en de eigen verhaalstap gaan naar de eigen
  save; wereld en klok van de wereld. Van de voertuigen gaat alleen de eigen schade
  mee: de gastheerauto uit de momentopname (`shops.hero`) niet (#566). Niets te
  bewaren is een geslaagde opslag (#579), en een gast ziet in de bevestiging dat
  alleen zijn verdiensten bewaard zijn (#606).

## Wat een gast wel en niet kan

**Wel:** lopen, overal op de kaart en op elke afstand van de anderen (geen waarschuwing, geen
terugzetten; elke speler houdt een eigen interessegebied; B brengt je op verzoek naar de anderen), winkelen, eten, bijrijden (E), stuur doorgeven (Y), een vrij
voertuig besturen (ook een vrije heli of een vliegtuig, #525; niet bus of trein), de machines van de boerderij van de ander op diens akker (#415), hengelen, boeren, wapen uit eigen
save, taxi/bezorgen/krant samen, vracht als bijrijder (E helpt laden en lossen), wedstrijd
of opdracht aanvragen met E, passief/PvP, roepen.

**Samen boeren (S2, #1476).** In een machine van de ander laadt, lost, tankt en maakt een gast
los met E (`gastMachineGebruik`). Loonwerk wordt per strook (een rij van het veld) betaald; de
groepsbonus gaat naar wie de laatste 300 s meewerkte (`BOER_SAMEN_S`, `boerderijwereld.js`), en
het afleverloon is 6% (`LOONWERK_AFLEVEREN`) met de groepsbonus. Werktuigen
en rigs gaan als EXTRA-tags 14 en 15 over het net; de veldmaat (rijen en cellen per rij, groeit met de hectares) als tag 16 `MISC_VELDMAAT` (S2c). Bij de kudde kan iedereen E (voeren, melken);
de ervaring gaat naar wie de klus deed. Een gast tikt de activityhub-kinds met `gastTick`
(`tickActivityKindsGast`) en komt bij het erf met B (bij de groep).

**Radio (F3q, #1460).** De radio blijft per speler. In een gedeeld voertuig kiest de
bestuurder de zender; zijn keuze gaat 1,6 s na de laatste tik over het net (na de rate
limit van 1,5 s), zodat de meerijder niet op een tussenzender blijft hangen (`radiogroup.js`).
De meerijder hoort dezelfde zender en ziet de zenderkaart met "de bestuurder kiest"; zijn
eigen N geeft "De bestuurder kiest de zender." Wie later instapt krijgt de keuze van de
bestuurder. Aan of uit is per speler, en achter het zenderwiel vertraagt de wereld in een
sessie niet. Register: `coopstatus.js` activiteit `radio` (werkt). Tests: `radiocard_test`,
`radiogroup_test`.

**Dubbele druk bij vertraging (F3u, F3w, #1460).** Een E of O van een gast binnen 1,5 s plus
zijn rtt na zijn vorige druk die iets omzette, telt als dezelfde druk; de gastheer doet dan
niets (`coopgast.js` `recenteDruk`, `INSTAP_DEMPING_S`). Dat geldt voor in- en uitstappen
als bestuurder, meerijder of in de trein, een E-actie in een boerderijmachine, het laatste
kaartje in de bus en de busdeuren. Een sprong van het voertuig neemt elke meerijder mee
(`stepFigures`), en het loon van een passagiersbaan gaat naar wie bij het afzetten aan boord
zit (`loonSlots`). Tests: `multiplayerdubbeldruk_test`, `coopmeerijsprong_test`.

De snapshot stuurt per speler echte gezondheid en een `down`-vlag (ragdoll) naast
`alive` (dood of gepakt). Tab-lijst, marker en figuur lezen die, zodat een
neergeslagen gastheer of Tessa overal zichtbaar is (#369); `down` laat een opdracht
niet falen.

**Niet:** voertuigen, wapens of tuning voor de wereld kopen, gesprekken met
personages, spuiten en gooien, minigames die een lichaam of voertuig in de wereld
zetten, een heli of vliegtuig van wie het spel opende besturen, een filmpje voor iedereen overslaan (wel de eigen weergave),
snelreizen via de kaart (het safehouse-anker wel), de tijd verzetten, cheats of
testmenu, en de hostrol.
Dit is de lijst van wat de gastkant nog niet kan (een bouwstand), geen lijst van hostrechten: ADR 0069 zegt dat de gast hier
uiteindelijk niets minder mag dan de host.

Een "nee" is geen dood spoor (#684): de melding noemt wat wél kan ("Dit kan alleen in je
eigen spel; samen kan hengelen, boeren en de beiaard."), de wachtkamer en het samen-scherm tonen de
volledige positieve lijst uit het register (`coopstatus.js` `SAMEN_KAN_REGEL`), naast de
eerste "Meedoen?" komt één keer een korte kaart (`samenplan.js` `meldSamenKan`) en bij een
host-only-activiteit krijgt de gast eenmalig de "eigen plan"-kaart met de vier lokale
activiteiten en hun plek (`toonEigenPlan`; de haak zet `main.js`, zodat de netcode geen
HUD laadt).

De figuren van plek 2 en 3 gebruiken dezelfde botsing, water- en terrainregel als
Tessa; een nieuwe of uitgestapte figuur komt op een droge vrije plek of in de boot.
Er is geen afstandsregel tussen spelers (besluit eigenaar 19-12, speeltest 0.70.0: iedereen
moet overal op de kaart kunnen zijn, in freeroam en in missies). Spelers binnen 150 m van
elkaar delen een focus (`SAMENVOEG_M`, `game/js/coopfoci.js`), elke andere speler heeft een
eigen focus (`FOCI_MAX` = 16 = het aantal spelers), dus niemand valt buiten en niemand wordt
gewaarschuwd, geblokkeerd of teruggezet. De oude band (`FIGUUR_BAND`, `FIGUUR_WAARSCHUWING`,
`FIGUUR_TERUG_S`, `LEASH_DIST`, `MAX_AFSTAND`) is vervangen; een eerdere ADR over de band
bestaat niet. Wat blijft is netwerk- en streamingbelang (interessefilters, totaalbudget van
verkeer en voetgangers, kleinere tegelstraal per focus) en het wachten tot de tegels onder je
voeten er zijn (`wachtFiguren`, zonder terugzetten). Een opdracht eist geen nabijheid: meedoen
is vrijwillig (J of N). De verboden afstandsteksten staan in `scripts/coop/afstand_teksten.mjs`;
test `scripts/coop/vrij_rondlopen_test.mjs`.

## Godot-port: voorspellen bij een gast
De gastheer beslist alles; de gast toont alleen vooruit wat van hemzelf is (`godot/`).
- **Zelf rijden, varen en vliegen:** dezelfde voertuigregels draaien lokaal. Elk stuurbericht
  draagt een volgnummer; de gastheer meldt tot welk nummer hij is, en alleen het verschil met
  die stap wordt rustig weggewerkt.
- **Meerijden:** het voertuig wordt vanaf het laatste bericht doorgetrokken, camera en auto samen.
- **Botsen en deuren:** de reactie komt direct; schade, geld en gezocht alleen van de gastheer,
  en een melding klinkt niet twee keer. Een geweigerde deur of zitplaats draait terug.
- **PvP:** de gastheer kijkt bij een klap of schot terug naar waar de schutter de ander zag,
  hooguit 0,4 s.

## Bestanden

Net: `net/hub|session|brokers|codec|protocol|interp.js`, `coopnet.js`,
`coopfoci.js`, `coopextra*.js`. Regels:
`coopmeedoen|missie|gast|gastlokaal|bestuur|gezocht|wapen|pvp|pvpwereld|wedstrijd*|bijbaan|status|hostwissel*|beloning|deel|checkpoint|save|bezit|samenplan.js`,
`spelersregister.js`, `players.js`, `pvparena.js`. Schermen: `lobby.js`, `lobbyui.js`,
`samenpanel.js`, `coopgate.js`, `coopspelersui.js`, `coopscene.js`, `coophold.js`.

De eigen speler lees je via `players.js` (`hoofdspeler`, `isGast`, `medespelers`,
`elkeSpeler`, `spelerMetId`); `world.player` blijft de opslag van het eigen lichaam.
`scripts/player_singleton_audit.mjs` (lichte fase en CI) blokkeert groei van directe
`world.player`-verwijzingen; zie ADR [0018](adr/0018-een-ingang-voor-de-speler.md).

## Tests

Puur (`scripts/*_test.mjs`): per module hierboven, plus `net_*`, `coop_scenarios`,
`coopregressie`, `vrijdag`, `coopduur`, `coopwedstrijd_padel`. `coopsolo_test` dekt de
sessie van één (ADR 0024) en wat daarvan afhangt: metgezel, baken en de overgang naar een
echte sessie; `coopbestuur_test` de bestuurinvoer van de gastheer en de gast;
`onboarding_test` en `gamepad_live_test` de uitlegkaart en de controllerindeling in
alleen spelen; `coopstatus_test` en `samenplan_test` de positieve "samen kan"-lijst, de
concrete tips en de bedrading van de eigen-plan-kaart. De hele stroom van een
gast in een voertuig (instappen, meerijden, uitstappen, weer instappen; auto, meerijden
bij de gastheer en boot) staat in `coopbestuurflow_test`. Electron
(`scripts/coop/testbank.mjs`): `basis`, `net`, `opening`, `gastkant`, `bestuur`,
`wedstrijd`, `uitelkaar`, `gastkant_443`, `gastkant_434`; avondscenario
`playtest_sim.mjs`.

## Open punten (met issue)

1. **Opgelost (#642):** starten kan elke speler (een gast vraagt het de opener;
   `vraagStart`) en "iedereen stoppen" is een stemming over de groep
   (`vraagStop`). Een filmpje voor iedereen overslaan wordt een groepsvoorstel
   (ADR 0069, code volgt; nu nog bij de opener); een gast slaat zijn eigen weergave over.
2. Opdrachtstand per groep gaat nog niet mee bij overdracht (#452); bloed in PvP:
   regel zegt mag, code niet.
3. Chat/voice (#451) en dedicated servers (#450) staan open; de gastenkant van de arena is er (#454, register `werkt` sinds 09-12).
4. Niets met echte spelers op meerdere computers over internet bekeken.

## Communicatie: snelle zinnen en een doel delen (#1159, ADR 0047)

- Alleen een vaste lijst Nederlandse zinnen en emotes (`multiplayerphrases.js`), geen vrije tekst; over het net gaat het id (`{ k: 'zin', z }`), de ontvanger zet de tekst erbij. Opt-in (`samenZinnen`, standaard uit).
- Dempen (zinnen en emotes) en blokkeren (ook pings en gedeelde doelen) per speler, in het geheugen en op naam, zonder opslag; ze blijven na een hostwissel gelden. Rate limit door host en ontvanger.
- Een doel delen (`multiplayergoal.js`) is een voorstel met J of N; in een voertuig deelt de navigator met de bestuurder en de bestuurder met wie meerijdt.
- Elke verhaalstap die geen missie is heeft een regel in `storymultiplayer.js`; zonder regel faalt `multiplayerstorysteps_test.mjs`.
