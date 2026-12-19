# Farming samen: audit, maatschap en samen werken aan één veld

Opdracht van de eigenaar (19-12): "Farming kan nog steeds beter, zeker in de samenmodus." Hij speelde met vrienden en voelt dat boeren te weinig samen werkt.
Dit document is de audit van wat een speler nu alleen en samen op het erf kan, het ontwerp van wat erbij kwam, en wat nog in beeld gecontroleerd moet worden.
Issues: #1476 (samen boeren), #1005 (kaart en HUD), #1438 (loonwerk en machines), kwaliteit #1460, en het nieuwe issue "Farming: maatschap en samen werken aan één veld".
Spelregels: niets is alleen de host (de host zorgt voor het netwerk), kicken is een stem, voortgang en beloning zijn per speler (#429), groepen volgen hun eigen verhaal
([MULTIPLAYER-VISIE.md](MULTIPLAYER-VISIE.md)). Altijd zomer, alleen Nederlands voor de speler, verzonnen merken.

## 1. Audit: wat kon een speler voor deze ronde

| Stap | Alleen | Samen (voor deze ronde) | Probleem |
| --- | --- | --- | --- |
| Percelen kopen of huren | Eigen geld, eigen erf (`percelen.js`, pauzemenu) | Per speler; de claims van Bezit laten zien wie wat heeft | Niets gezamenlijk: twee vrienden konden niet samen een perceel kopen |
| Grondbewerking, zaaien, bespuiten | Trekker met werktuig op je eigen akker | Een gast reed mee op de trekker van de host (bijrijder, loon per strook) of speelde de minigame op zijn eigen akker | Een gast kon de boerderijbaan op andermans erf niet zelf starten (B13); de trekker bestaat alleen in de wereld van wie hem zette |
| Oogsten | Maaidorser | Meerijden op de maaidorser, loon per strook | Eén werker per taak; geen verdeling over de vakken van een veld |
| Transport | Aanhanger, laadmachine, vrachtwagen | Meerijden | Geen eigen beloning voor wie laadt of afvoert; de keten maaidorser, kar en afnemer was voor één speler |
| Verkoop | Afnemers en hofwinkel, eigen geld | Elke speler zijn eigen verkoop | Geen gezamenlijke verkoop met verdeling van de winst |
| Personeel | Landarbeider per speler (`farmstaff.js`) | Niet gedeeld (bewust per speler) | n.v.t. |
| Vee | `livestock`, weidegang | Per speler | Ga er niet van uit: de omgevingsagent doet de dieren in de wereld |
| Loonwerk en contracten | Contracten per boerderij (`boerderijcontracten.js`) | Per speler; de bonus gaat niet naar gasten | Geen gezamenlijk contract |
| Wedstrijd | Oogstwedstrijd (`wedstrijdnet.js`), iedereen mag starten | Elke speler boekt zijn eigen prijs | Goed zo |
| Handel | `loopbaanhandelboer.js`: handel tussen twee spelers aan de erfvoorraad | Per speler, akkoord van de ontvanger | Goed zo |
| Machines | Eigen machinepark per speler | Alleen meerijden | Niet uit te lenen, weg te geven of aan een maat te koppelen |
| Wachten op elkaar | n.v.t. | De gast wachtte tot de host de baan begon | De B13-beperking: de gast heeft geen eigen start |

Samengevat: boeren was in de samenmodus hoofdzakelijk "meerijden met iemand": één erf, één baan, één speler die de wereld bezit. Er was geen gezamenlijk bedrijf,
geen werk per vak en geen eigen start voor een gast.

## 2. Wat erbij kwam

### Eigen erf en maatschap (`partnership.js`)

Elke speler houdt zijn eigen erf en percelen (per speler, #429, `gde-boerderij-v1`). Daarnaast kunnen spelers een **maatschap** vormen: een gedeeld bedrijf met
gezamenlijke percelen, machines en een kas. Alles is een verzameling **ops die alleen groeit** (oprichten, lid, besluit, stem, sluit, kas, uitkering, werk, verlaat). Elke deelnemer bewaart de
hele verzameling in zijn eigen boerderijopslag (`b.maatschap`, met migratie: een oude opslag krijgt een lege) en voegt ontvangen ops samen met `pasOp` (idempotent, de
volgorde van aankomst maakt niet uit). De afgeleide stand (kas, percelen, machines, leden) volgt uit de ops op logische tijd. Daarom heeft de maatschap geen host en geen
vaste eigenaar van de stand, en gaat er niets verloren bij een hostwissel, wegvallen of het stoppen van de sessie.

- **Rollen:** oprichter, maat (stemt, heeft aandeel), loonwerker (stemt niet, werkt voor loon per vak).
- **Beslissingen** (kopen en verkopen van een perceel of machine, contract, verdeling, rol, nieuw lid, lid verwijderen, naam) gaan per stemming met
  `stemregel.js`: meer ja dan nee wint, wie niet antwoordt telt als nee zodra iemand de stemming sluit, en bij gelijk wint de voorsteller. Een lid verwijderen is een stem
  van alle maten (kicken is geen hostrecht). Een aankoop die niet kan (te weinig kas) vervalt voor iedereen gelijk.
- **Geld:** inleg en opname zijn per maat (alleen je eigen inleg). Een gezamenlijke verkoop is nieuw geld van de markt dat elke maat zelf boekt, één keer (`persoon.geboekt`,
  `w.coopBoek`), dus er verhuist geen geld tussen spelers en er ontstaat geen geld-glitch bij overdracht.
- **Winstverdeling:** gelijk, naar werk (het werk sinds de vorige uitkering telt) of afgesproken (percentages per maat). Het bedrag wordt exact verdeeld in hele euro's.
- **Vertrek:** wie weggaat (of via een stem wordt verwijderd) krijgt zijn aandeel in de waarde van het bedrijf (hoogstens zijn inleg), zo nodig door bezit tegen de
  verkoopfactor te verkopen; de rest blijft. Wie wegvalt zonder te groeten houdt zijn aandeel en boekt zijn gemiste deel zelf bij de volgende sessie.
- **Privé:** een maatschap gaat alleen naar de leden en de uitgenodigden; de rest van de sessie ziet hem niet.

### Samen werken aan één veld (`fieldwork.js`)

Een perceel is 16 vakken (4 rijen bij 4). Elk vak doorloopt: braak, geploegd, gezaaid, (gespoten), geoogst, geladen, afgeleverd, met een eigen taak, machine en rol
(`KETEN`): ploegen of cultiveren, zaaien, spuiten (optioneel), maaien of maaidorsen (pas als het gewas rijp is), laden, afleveren. Meerdere spelers werken tegelijk op
hetzelfde veld met verschillende machines.

- **Geen dubbel werk:** een claim per vak (één teken in het net) die na 20 s zonder werk vervalt; wie werkt houdt hem vers (`keepField`). Bij twee claims tegelijk wint de
  laagste lid-id, op elke client hetzelfde.
- **Geen dubbele uitbetaling:** een afgeronde stap telt eenmaal per (vak, taak, cyclus); melden twee spelers tegelijk, dan telt de laagste. Uitbetalen gebeurt pas 3 s na de
  melding, door de werker zelf, in zijn eigen geld. Het loon per vak is een deel van het loonwerk van de taak (`machines.loonwerkKosten`); op je eigen veld of dat van je
  maatschap krijg je geen loon maar werkpunten, waar de verdeling naar werk op rekent. Beloning naar bijdrage is dus per vak en per speler (de uitbreiding van `rowPayout`).
- **Veldstand voor iedereen:** de fase per vak is 3 bits (12 hex-tekens voor het hele veld) plus 16 tekens claims; elke 6 s gaat een veranderde stand nog eens rond, dus een
  verloren bericht heelt zichzelf. De fase van een vak gaat alleen vooruit, samenvoegen is `max`.
- **Wie doet wat:** `farmView` en `fieldmaplayer.js` leveren per taak hoeveel vakken af zijn, wie er bezig is en wat elke speler deed.
- **Prestatie:** er zijn geen nieuwe draw calls per vak; de data is een stuk of twaalf tekens per veld, het beeld blijft bij de bestaande veldrenderer.

### Een gast start zelf (B13 opgelost)

Elke speler start zelf het werk: bij een gedeeld veld staat de prompt "Samen werken" (E), ook voor een gast en zonder dat de host iets doet. De werkgang van de
minigame (Boerenwerk, `boerderijgast.js`) is een vak van het veld; mis je de baan, dan laat je het vak los. De trekker uit de wereld van de host is daarvoor niet nodig. Wie
op een erf een baan van een ander ziet draaien kan nog steeds meedoen (J of N), met zijn eigen loon.

### Machines delen (`machineshare.js`)

Uitlenen, weggeven, meerijden (laden en koppelen) en de aanhanger koppelen gaan met een verzoek en het akkoord van de ontvanger (J of N, geen antwoord is nee, vervalt na een
minuut). De host kan niet antwoorden voor een ander. Bij weggeven gaat de machine van de ene naar de andere speler (één keer, `reportOwnership`); er ontstaat niets en er verdwijnt niets.
De eigenaar neemt een bruikleen altijd terug. Wie wegvalt laat zijn leningen en rijplaatsen vallen.

### Echte gewassen en seizoen (`cropcalendar.js`, `gewasmarkt.js`)

BRP-gewassen vallen op de gewassen van het spel (graan voor tarwe, gerst, haver, maïs en koolzaad; aardappelen; bieten; zaaiuien en bloembollen als uien; gras en kuilgras). Per gewas staat een zomerkalender met
vier periodes (juni, juli, augustus, begin september; altijd zomer): klus, machine en tip. De marktprijs krijgt een rustig seizoensverloop (hoogstens 3% over het boekjaar, binnen
de band van 20% die er al was; dag nul is de basisprijs). **Niet gedaan:** nieuwe gewassen als eigen id (maïs, koolzaad, bollen) met eigen groeitijd en model: dat raakt
de gewasindex in het net, de contracten en de modellen. Dat is een vervolg, samen met de dieren (melken, weidegang) van de omgevingsagent.

### Zichtbaar werk (`fieldmaplayer.js`)

De kaartlaag Land toont een gedeeld veld met de fase als kleur, letter en patroon (dezelfde taal als je eigen akker, via `farmstatus.zetSamenVeldPlekken` en `perceelmap.js`).
`sharedStrip` geeft de voortgangsstrook (titel, percentage, wie bezig is, wie wat deed) en `summaryLines` het Boerderij-overzicht van de maatschap (kas, verdeling, per maat
aandeel, werk, waar hij bezig is, open stemmingen). **Nog niet gedaan:** het DOM-paneel van de strook en het overzicht (de modellen staan klaar), en de kaarttypen: voeg bij de kaart-agent
(`git show v077-k-kaart:game/js/activitytypes.js`) een type `land` toe (familie werk, vorm vierkant-rond, glyph veld) en laat `activityOf` de soorten `perceel-eigen-*` ernaar wijzen. Veldstanden in de wereld
(stoppels, werkstroken, balen, bandensporen) volgen uit `fasen` met de bestaande veldrenderer en zijn nog niet in beeld bekeken.

## 3. Samen spelen: de zes vragen (ook in COOP-GAST.md en `scripts/coop_coverage.json`)

1. **Van wie:** het erf en de akker zijn van de speler; de maatschap en een gedeeld veld zijn van de maten (geen host).
2. **Wat ziet een gast:** de maatschap alleen als hij erbij hoort; een veld via `vx` (aanmelding), `vf` (stand) en de claims; de kaartlaag Land.
3. **Beloning en voortgang:** per speler (#429): loon per vak, eigen deel van een verkoop, eigen werkpunten, eigen Landbouw-punten.
4. **Wegvallen, later aansluiten, hostwissel:** de stand staat bij iedereen; een claim verloopt; een nieuwe speler krijgt velden en (als hij erbij hoort) de maatschap.
5. **Enkelspeler-aanname:** geen: de slots worden nergens opgeslagen; de lid-id (`b.maatschap.lid`) is stabiel per speler.
6. **Test:** `partnership_test`, `farm_multiplayer_test` (host en twee gasten over TCP, plus een hostwissel in het geheugennet), `farm_chain_sim_test`, `farmyardwork_test`, `akker_balans_test`.

## 4. Balans

`akker_balans_test` blijft groen: de solo-economie is niet veranderd. Het loon van het samen werken is een deel van het bestaande loonwerk: een volledig veld alleen
doen levert het sololoon (geen winst boven de oogst), samen is per actief uur precies de groepsbonus (hoogstens 1,5x), en transport (laden, afleveren) kreeg een vaste
vergoeding per hectare zodat het loont. De maatschap maakt geen geld: een verkoop is nieuw geld van de markt, een overdracht verplaatst alleen eigendom.

## 5. Wat in Electron met een host en twee gasten gecontroleerd moet worden

1. Maatschap oprichten bij het sessiebord of de telefoon (de UI hiervoor is nog niet gebouwd: `createPartnership`, `nodigUit`, `answerShare` en de stemming staan klaar in `farmmultiplayer.js`).
2. Het prompt "Samen werken" bij een gedeeld veld, ook voor een gast; de minigame, de claim per vak, en dat de beloning pas na enkele seconden verschijnt.
3. De kaartlaag Land: kleur per fase van een gedeeld veld.
4. Een hostwissel midden in het werk: velden en maatschap blijven staan.
5. Prestaties: een veld met drie werkers mag de frametijd niet veranderen (er is geen nieuwe tekening).
6. Alles wat hier "nog niet bekeken" heet staat ook zo in de issues.
