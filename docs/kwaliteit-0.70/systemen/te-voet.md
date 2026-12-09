# Kwaliteitsronde 0.70: Te voet (#1460)

Pakket: lopen, springen, klimmen en zwemmen (`player.js`, `vaultkit.js`, `swimrules.js`), zitten (`sitplay.js`, `sitactions.js`, `sitspots.js`), eerste persoon (`firstperson.js`, `firstpersoncam.js`), gezondheid, dood en respawn (`lowhealth.js`, `respawn.js`, `ragdoll.js`), eten en drinken (`eten.js`, `snackautomaat.js`, `interiorbuy.js`) en dronken (`drunk.js`).
Branch `au-te-voet-09-12` (vanaf origin/main `5caaeda3f`), 09-12.

**Hoe bekeken.** Ik heb de code gelezen (bewijs per bestand:regel) en de tests gedraaid. Allemaal groen: vault 32, swim_pose 318, swimcam 66, zwemklim 22, zwemhud, firstperson 328, firstpersonhands 30, lowhealth, respawn_prefetch 6, opslag_dood 22, zitten 177, coopzitten 73, snackautomaat (nu 12), spullen_eten 5 en spelstatus (nu 33). `swim_escape_test` en `minigames2_test` slaan over zonder `data/cache/province`.
Daarnaast één Electron-run: headless, slot 1, eigen stage met de wereld van `au-bijbanen-rijden`. Daarin zag ik lage gezondheid, eerste persoon, de Muurkroket, dood (bon en traumaheli) en opgepakt (bon). Voor zitten en zwemmen kwam er geen bruikbaar beeld: geen bankje gevonden via `furnitureBenchesNear`, en bij zwemmen een laadscherm. Die twee staan dus als **nog niet bekeken (alleen code/test)**.
Ragdoll en animaties staan in de scorekaart `kw-personages-09-12`; het zwembad (`swimrules.js`) in `au-minigames-sport-09-12`. Die doe ik hier niet dubbel.
De cijfers lopen van 1 (slecht) tot 5 (af) en gelden ná de fixes in deze branch.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Lopen, rennen, springen (`player.js`) | 4 | 4 | 4 | 3 | 4 | 4 | AF |
| Vaulten en klimmen (`vaultkit.js`) | 3 | 4 | 3 | 2 | 3 | 3 | POLISH |
| Zwemmen in open water (`player.js` swim) | 2 | 4 | 4 | 1 | 2 | 3 | POLISH |
| Zwembad (`swimrules.js`) | – | – | – | – | – | – | zie minigames-sport (POLISH) |
| Zitten (`sitplay`, `sitactions`, `sitspots`) | 3 | 4 | 4 | 3 | 3 | 4 | POLISH |
| Eerste persoon (`firstperson`, `firstpersoncam`) | 4 | 4 | 4 | 3 | 4 | 3 | AF |
| Gezondheid en lage gezondheid (`lowhealth`, `lowhealthrules`) | 4 | 3 | 5 | 3 | 4 | 2 | POLISH |
| Dood en respawn (`respawn.js`, `world.js` respawnPlayer) | 3 | 4 | 5 | 2 | 4 | 2 | POLISH (besluit eigenaar) |
| Ragdoll (`ragdoll.js`) | – | – | – | – | – | – | zie personages |
| Eten en drinken (`eten`, `snackautomaat`, `interiorbuy`) | 2 | 4 | 3 | 2 | 3 | 4 | POLISH |
| Dronken (`drunk.js`) | 2 | 3 | 4 | 1 | 2 | 2 | POLISH |

**Telling** (zonder de twee systemen die elders staan): AF 2, POLISH 7, HALF 0, KAPOT 0.

**Het grote beeld.** Te voet voelt goed. Bewegen heeft gewicht, lage gezondheid zie en hoor je (rode rand, kleur weg, hartslag, je loopt trager; beeld `laag-leven.jpg`), eerste persoon werkt, en de dood speelt als een kleine film: traumaheli naar het UMCG, de bon, de Escapade bij de voordeur. Wat ontbreekt is **betekenis**:
- **Gezondheid** zakt alleen door vallen, verkeer, explosies, de politie en uitputting in het water. Herstellen kan op veel plekken gratis: elk bankje geeft 1 per seconde (`sitspots.js:26`), een huisbank zelfs 10, aaien geeft +5. Eten is daardoor bijna overbodig.
- **Doodgaan** kost niets en wist je sterren. Opgepakt worden kost een boete (zie hieronder).
- **Dronken** worden kan alleen in twee scripts; een pilsje in de kroeg doet niets.
- **Samen spelen:** een gast kan door de wereld niet neergaan, want hij blijft op 1 staan (`coopnet.js:1361`).

## Dood tegen opgepakt (vervolg op de audit vechten-misdaad)

**Hoe het nu is:**
- **Dood** (`world.js:85` respawnPlayer, `spelstatus.js:90`): de bon zegt "Ziekenhuis gratis" (beeld `dood-moment.jpg`). Je gezondheid gaat naar 100, zoekniveau en warmte gaan naar 0, een lopende missie of bijbaan faalt (`missions.js:478`, `sidejobs.js:280`), en alleen een total loss van de Escapade kost €50 (`respawn.js:356`).
- **Opgepakt** (`police.js:516`, `economy.js:23`): een boete van €60 per ster, nooit meer dan 20% van je geld (beeld `opgepakt-moment.jpg`: €120 bij 2 sterren). Verder hetzelfde: zoekniveau gewist, missie mislukt.

In het spel nagemeten: met 2 sterren en €800 hield de speler na neergaan €800 en 0 sterren, na opgepakt €680 en 0 sterren. Wie de politie op de hielen heeft, springt dus beter van een viaduct of in een gracht (uitputting) dan zich te laten pakken. Ik beslis hier niets. De opties, van klein naar groot:
- **A. Sterren gaan mee naar het ziekenhuis.** Neergaan met sterren kost dezelfde boete als opgepakt (`bustFine(wanted, money)`), zonder sterren blijft het gratis. Dit dicht precies het lek en verandert niets voor wie gewoon verongelukt. Plek: `cinematics.js:1303` en `police.js`, die de boete al kennen. Grootte S.
- **B. Een kleine ziekenhuisrekening**, altijd. Bijvoorbeeld 10% van je geld met een maximum (zoals de referentie). De bonregel "Ziekenhuis" bestaat al. Nadeel: "geld mag het verhaal nooit stoppen" (`economy.js:1`) vraagt om een plafond en om nul bij weinig geld. Grootte S.
- **C. Opgepakt worden goedkoper**, of een boete die je met een bijbaan kunt "afwerken". Dood blijft gratis. Dit maakt de politie minder spannend. Grootte S tot M.
- **D. Dood kost iets anders dan geld:** een deel van de munitie, of het wapen in je hand. Dat sluit aan bij de referentie, maar raakt de wapenaudit. PvP blijft altijd zonder kosten (constitutie 6). Grootte M.

Voor alle opties geldt: neergaan door een medespeler blijft gratis (`multiplayerpvpwereld.js:5`), net als een arrest in een geleende missieauto (`economy.js:27`).

## Gefixt in deze branch

1. **Muurkroket bij volle gezondheid** (`snackautomaat.js useMachine`). De automaat schreef €3 af en gaf niets, terwijl de toonbank (`shops.js foodItem`) het eten in dat geval meegeeft. Nu gaat de snack in je voorraad (Spullen > Eten), met de melding "Je zit vol: ingepakt voor straks". In het spel nagemeten: `eten: {frikandel: 1}`. Twee controles erbij in `snackautomaat_test` (12/12).
2. **De bon na neergaan met sterren** (`spelstatus.js uitslagBon`, `bigmoment.js`, `cinematics.js playDeath`). Neergaan wist je sterren, maar de bon zei dat alleen bij opgepakt (beeld `dood-moment.jpg`, met 2 sterren). Nu staat er ook bij neergaan de regel "Zoekniveau: gewist" als je sterren had. Twee controles erbij in `spelstatus_test` (33).

## Taken per systeem

### Vaulten en klimmen (POLISH)
- Klimmen stopt bij 1,95 m (`vaultkit.js:5`), en muren, containers en busjes blijven dicht. De referentie laat je op muren en richels tot ongeveer 2,5 m klimmen. Een `ledge` voor lage muren en schuurdaken past in het bestaande `LEDGE_MAX_H`-pad. M, nieuw.
- Geen beloning en geen gebruik: nergens zag ik een prestatie of een missiestap die vaulten of op een autodak staan vraagt (niet volledig gezocht). Een prestatie "Daklopen" (`achievements.js`) kost weinig. S, nieuw.
- Samen spelen: of een gastfiguur via `coopbestuur` dezelfde vault krijgt, heb ik niet nagegaan. Nog niet bekeken.

### Zwemmen in open water (POLISH, nog niet bekeken in beeld)
- Geen doel: na 150 s raak je uitgeput (2 per seconde, `player.js:79`) en je zwemt alleen om ergens uit te klimmen. Er is geen duiken (alleen wrakduiken als activiteit) en geen verzamelobject in het water. Geef zwemmen een plek in Te doen, of noem het een vluchtweg: de politie te voet volgt je niet het water in (nagaan). S, nieuw.
- Uitputting telt als dood en is dus een gratis ontsnapping met sterren: zie optie A. S.

### Zitten (POLISH, nog niet bekeken in beeld)
- Een bankje geneest gratis tot 100 (`sitspots.js:26`, 262). Daardoor heeft eten weinig zin. Voorstel: in rust herstel je tot 50 (zoals de referentie zelf herstelt) en eten of een EHBO-doos doet de rest; de huisbank (`furniture.js:49`) blijft tot 100. S, nieuw (ontwerpkeuze, klein).
- De route bij lage gezondheid ("Opknappen: volg de roze route naar een snackbar of kroeg", `routing.js:597`, beeld `laag-leven.jpg`) noemt niet dat je ook kunt gaan zitten of iets uit Spullen kunt eten. Een zin erbij. S, nieuw.

### Gezondheid en lage gezondheid (POLISH)
- Er is geen eigen herstel, ook niet tot een drempel. Na een gevecht loop je dus trager (`lowhealthrules.js` SLOWEST 0,7) tot je ergens gaat zitten of eet. Dat werkt (de zorgroute wijst de weg), maar het is een andere keuze dan de referentie. Hangt samen met het punt bij Zitten. S.
- Samen spelen: een gast verliest gezondheid alleen door politiekogels en de trein, en blijft dan op 1 staan (`coopnet.js:1361`, `docs/COOP-GAST.md` "neergaan door kogels is nog niet gedaan"). Vallen, verdrinken en verkeer raken hem niet. Met 1 gezondheid ziet hij blijvend de rode rand. Voor de visie "elke speler is gelijkwaardig" is dit een gat. Een gast moet kunnen neergaan en via dezelfde respawn terugkomen (eigen ziekenhuis, eigen bon). M tot L, nieuw (aanvulling op #452).

### Dood en respawn (POLISH, besluit eigenaar)
- De balans dood tegen opgepakt: zie de opties A tot D. S, nieuw (eigenaar).
- De DOOD-film en de rit zijn host-only (`docs/COOP-GAST.md:207`). Een gast ziet alleen dat de host neergaat. Dat is goed zo, maar hangt aan het punt hierboven.
- In beeld klopt alles: de bon, de UMCG-kaart, "Tessa staat klaar met de Escapade" en het bureau met de boete. Geen taak.

### Eten en drinken (POLISH)
- Het doel is dun: eten geneest alleen, en geld is na het eerste uur geen drempel meer (kroket €3 voor 8 gezondheid, kapsalon €8 voor 30, EHBO €25 voor 45; `shops.js:213-224`, tegen ruim €1300 per uur vrij spel). Geen honger: dat is bewust en past bij de scope. De echte waarde is genezen midden in een gevecht. Zet die in de toonbanktekst ("voor onderweg: in Spullen eet je hem op"). S, nieuw.
- De voorraad heeft geen plafond (999 per soort, `eten.js:43`). Wie 50 EHBO-dozen koopt, is in een gevecht vanuit het menu vrijwel onkwetsbaar. Of dat menu de tijd stilzet heb ik niet nagegaan. Een plafond van bijvoorbeeld 5 per soort (zoals de referentie) is S, nieuw.
- `interiorbuy.js buyProduct` rekent bij volle gezondheid af en geneest niets (Dagschotel €16). De melding toont dan geen "+gezondheid", dus het klopt als tekst, maar het eten is weg. Het verschil met de toonbank en de Muurkroket blijft: ofwel meegeven (dan moeten de producten in `eten.js TOONBANK`), ofwel "Je zit vol" en niet afrekenen. S, nieuw.
- Muurkroket: de prompt toont tijdens het wachten "De automaat is" en breekt daar af (beeld `muurkroket-na.jpg`). De ondertitel "De automaat is nog aan het rammelen" lijkt af te knippen in de gedimde prompt. De oorzaak heb ik niet gezocht. Verder staat de Muurkroket niet op de kaart of de minimap (`mapview.js`). S, nieuw.

### Dronken (POLISH, geen test)
- Je wordt alleen dronken in de kroegentocht (`missions.js:1785`, `def.drunk`) en bij de Tjalke (`sidejob_tjalke.js:61`). Een "Pilsje" aan de bar (`interiorbuy.js` kroeg, €4) doet niets aan `world.drunk`. Een kleine `addDrunk(w, 0.15)` bij dat product past de rest aan. S, nieuw.
- Geen beloning of gevolg, behalve politiewarmte als je zo rijdt (`drunk.js:63`). Er is geen prestatie en geen grap in de wereld. Optioneel. S.
- Samen spelen: `world.drunk` is lokaal en het effect zien alleen jij en de host. Een gast die stuurt is niet dronken van wat de host dronk (`player.js:1180`). Wat een medespeler van jouw dronkenschap ziet (zwalkend figuur), heb ik niet nagegaan. Nog niet bekeken.
- De opmerkingen van voorbijgangers zijn Gronings (`drunk.js:16`). Volgens het besluit van de eigenaar van 29-11 ("Gronings niet verder") blijven bestaande regels staan; er komen geen nieuwe bij.
- Er is geen test: een pure `drunkMove`/`addDrunk`-test (verval, vasthouden, wissen bij respawn) is S, nieuw.

## Nog niet bekeken
- Zitten en zwemmen in beeld (alleen toestand en code). Vaulten in beeld.
- Samen spelen met een echte tweede client voor zitten, eten, dronken en lage gezondheid. Ik had maar één slot en heb het alleen in de code nagelezen.
- Of het Spullen-menu het spel stilzet terwijl je eet.

## Beelden
`beeld/te-voet/`: `laag-leven.jpg`, `eerste-persoon.jpg`, `muurkroket-prompt.jpg`, `muurkroket-na.jpg`, `dood-moment.jpg`, `opgepakt-moment.jpg`.
