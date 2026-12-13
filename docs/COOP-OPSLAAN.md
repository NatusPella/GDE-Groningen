# Samen spelen: welk spel, wat wordt bewaard, de opening samen (#95)

> **Naslag.** De regels staan in de canonieke spec [`.specs-fire/standards/multiplayer.md`](../.specs-fire/standards/multiplayer.md); dit document is uitleg en geschiedenis. Bij verschil wint de spec (en bij twijfel `AGENTS.md`).

Voor wie aan `lobby.js`, `samenpanel.js`, `startscreen.js`, `coopgate.js` of `coopcut.js` werkt.
Over de test: [COOP-TESTBANK.md](COOP-TESTBANK.md) (suite `opening`).

## De menustroom

Pauzemenu (Esc) → **Samen spelen** → een klein scherm (`samenkeuze.js`) met twee keuzes:

- **Een spel openen:** het scherm *Opgeslagen spellen* (`saveslotsui.js`, met eigen titel "Kies jullie spel"). Kies een opgeslagen
  spel en *Dit spel spelen*, of kies een lege plek voor een nieuw spel. Daarna opent het spel met de wachtkamer (de lobby, onderdeel
  *Samen spelen* van het pauzemenu) al op de keuze van de route (kamercode of IP-adres).
- **Meedoen:** het spel opent met de wachtkamer op "Aansluiten" (kamercode of IP-adres van wie het spel opende).
  Met een eigen opgeslagen spel gaat dat verder (het laatst gespeelde spel); zonder begint het een nieuw spel (zie de regel hieronder).

Het pauzemenu kent dezelfde wachtkamer nog steeds (onderdeel *Samen spelen*): midden in een spel iemand uitnodigen of aansluiten werkt zoals
voorheen.

## Welk spel wordt gespeeld

Het spel van **wie het opende** (intern de host). De wereld, het verhaal, de missies, de voertuigen en de klok zijn van hem; een gast speelt mee
in die wereld (`coopworld.js`, `coopnet.js`). Een gast speelt daarom nooit in zijn eigen verhaal tijdens het samen spelen.

## Wat bewaart de gast

De regel (één korte regel in de wachtkamer van de gast, `GAST_BEWAREN` in `lobby.js`):

> Tammo heeft het spel geopend. Je speelt mee in het spel van Tammo. Wat je verdient bewaren we in je eigen spel (<naam van je spel>); het verhaal en de wereld zijn van Tammo.

(In de tekst staat geen rolnaam: de speler die het spel opende heet bij zijn naam, de naam van zijn personage, en voor een onbekende "de ander"; `openerNaam` in `coopplayers.js`, `scripts/text_audit.mjs` regel `rolnaam`.)

Precies:

| Wat | Waar het blijft |
|---|---|
| Geld dat de host de gast geeft (beloningen na een missie) en wat de gast zelf verdient (`world.coopVerdiend`) | In het **actieve opgeslagen spel van de gast** (`saveGuestEarnings` in `savegame.js`, `applyGuestEarnings` in `coopsave.js`). Het geld is een geheel getal en nooit negatief. |
| Je loopbaan (niveaus en titels per vak, `docs/LOOPBAAN.md`) | **Van jou**, op je eigen apparaat (`gde-loopbaan-v1`), nooit in een opgeslagen spel. Wat je als gast verdient rekent met je eigen niveau; de punten gaan mee met de beloning. |
| Je veroverde gebieden (wijken, plaatsen en streken met hun titel, `docs/GEBIEDEN.md`) | **Van jou**, op je eigen apparaat (`gde-gebieden-v1`), nooit in een opgeslagen spel. Elke speler telt wat hij zelf doet; een beloning voor een veroverd gebied is voor je eigen portemonnee en wordt niet gedeeld. |
| Een verhaalopdracht die je meespeelde en die lukte (#429) | In je **eigen opgeslagen spel**: de stap staat als gedaan, in `story` en `missions` (`applyGuestStory` in `coopsave.js`, logica in `coopverhaal.js`), en de opdracht staat in je eigen prestaties als gedaan (`missieKlaarId` in `achievements.js`, `applyGuestAchievements` in `coopsave.js`; zonder tijd of medaille, die zijn van de wereld waar hij liep). Had je hem al gedaan, dan krijg je alleen de beloning. Is je eigen verhaal er nog niet, dan springt het mee: je krijgt eerst een spoilerwaarschuwing met J of N (zonder antwoord doe je niet mee), de stappen ertussen tellen als overgeslagen (met de helft van hun beloning, zoals "Sla deze missie over") en het lopende spel krijgt de sprong bij het terugkeren (`stopCoopNet`). Het schrijven gebeurt één keer, pas bij de uitslag van de host, in één opslagbeurt met teruglezen ter controle en herstelkopie (`writeSlotRaw`): een crash of een weggevallen verbinding ervoor laat je save zoals hij was. Wie nee zei of nooit werd gevraagd krijgt de stap niet. |
| Andere missies, bijbanen, de tijden en medailles van een opdracht, voertuigen, winkelaankopen, de wereld, de klok | Van de **host**. Een gast bewaart niets daarvan (een gast slaat het spel van de host nooit over zijn eigen spel heen). Wat de gast zelf kocht of at (#291) staat wel in zijn eigen save; de schade van de **heldenauto van de gastheer** niet (#566): die auto staat in de wereld van de host en zijn eigen auto (met zijn eigen schade) blijft precies zoals hij was. |
| Je eigen prestaties (#429) | **Van jou**: wat je zelf doet telt op je eigen apparaat (`achievements.js`, `gde-prestaties-v1`) en de prestaties van een meegespeelde opdracht staan in je eigen save (`prestaties`). Nooit die van de host. |
| De rest van de eigen save van de gast (verhaal, woningen, prestaties) | Blijft precies zoals hij was; hij komt na het samen spelen terug waar hij was (`stopCoopNet` zet plek, personage en gezochtniveau terug). |

Een gast die zelf **Spel opslaan** kiest, ziet een eigen bevestiging: "Je verdiensten zijn bewaard; het verhaal van de sessie staat in het opgeslagen spel van wie het spel opende." (#606). Had hij niets nieuws te bewaren (het geld stond er al in), dan is dat een geslaagde opslag en geen foutmelding (#579). Een **lege plek** in Opgeslagen spellen is voor een gast geblokkeerd: zijn eigen save bestaat al en een gast-save kan alleen in een bestaande save samenvoegen (#565). Het spel dat je nu speelt kan niet verwijderd worden, want de autosave zou die plek meteen weer aanmaken (#564).

Heeft de gast nog **geen opgeslagen spel** (een nieuw profiel of een lege plek)? Dan bewaren we bij het aansluiten het begin van zijn eigen
spel (`samenpanel.js` `startClient`), zodat zijn beloningen een plek hebben. Het verhaal van de gast begint dus niet door mee te spelen; het
spel dat zo ontstaat is een gewone nieuwe save.

De host bewaart zoals altijd in zijn actieve opgeslagen spel; wat hij in het scherm *Opgeslagen spellen* koos is dat spel.

## Checkpoints en beloningen per gebeurtenis (#448)

- Elke speler schrijft zijn **eigen** save weg: elke 60 s en meteen na een gelukte opdracht, ook achter het pauzemenu en ook als gast (`coopcheckpoint.js`, `updateSaveGame` in `savegame.js`; een gast schrijft via `saveGuestEarnings`, de host zoals altijd). Dat geldt alleen in een **echte** sessie: Alleen spelen is sinds #554/ADR 0024 intern een gastheer-sessie van één (`coopsolo.js`), maar houdt zijn eigen save-momenten en schrijft geen checkpoint per minuut en geen extra save bij het einde (#569). Bij het aansluiten van een gast wordt eerst zijn eigen spel bewaard (`startClient`, checkpoint bij binnenkomst) en bij het stoppen van een echte sessie volgt nog een laatste verrekening (`verrekenEinde` in `coopdeel.js`, vanuit `stopCoopNet`). Daarnaast zet elke uitbetaling de autosave van de gastheer meteen klaar (`verrekenBeloning`, dezelfde module), zodat zijn eigen save hooguit een paar seconden achterloopt in plaats van een minuut. Het schrijven blijft `writeSlotRaw` (teruglezen, herstelkopie): een crash midden in het schrijven laat de vorige save heel. Wat na de laatste opslagbeurt verdiend is, kan bij een crash weg zijn; een beloning van een gelukte opdracht niet.
- Een beloning hoort bij een gebeurtenis met een id (`gebeurtenisId`, `coopbeloning.js`). `deelMetGasten` zet die id op het bericht `beloning`; een gast telt dezelfde id nooit twee keer (`world.coopBoek`). De ids gaan mee in **zijn eigen save** (`applyGuestChanges` met de ids uit zijn boekhouding) en bij het aansluiten begint zijn boek ermee (`registerGastBoek` in `savehook.js`, `startClient` in `coopnet.js`): ook na een herstart of een nieuwe verbinding geeft een opnieuw gestuurd bericht niets dubbel (`pasGebeurtenisToe` doet hetzelfde in één schrijfbeurt).
- Elke meespelende speler krijgt de **volledige** beloning van een opdracht, bijbaan, loopbaanronde of prijs (besluit eigenaar, #452): `deelMetGasten` stuurt het volle bedrag (en de volle loopbaanpunten) naar elke gast die J zei en verbonden is; wie nee zei, niet antwoordde of wegvalt krijgt niets, de gastheer houdt zijn bedrag. Er is geen samenwerkingsbonus meer (`BONUS_FACTOR` is 1) en geen regel "Samenwerkbonus". Het per-gebeurtenis toekennen met id (hierboven) blijft. `verdeelGelijk` blijft bestaan voor beloningen die wel over plekken gaan (races, golf, #443).
- Tests: `scripts/coopbeloning_test.mjs`, `scripts/coopdeel_test.mjs` (checkpoint bij binnenkomst, meteen verrekenen na een uitbetaling, het einde van de sessie en een gast die later terugkomt zonder dubbele beloning), `scripts/coopsave_test.mjs` (wat een gast bewaart, zijn eigen autoschade en niets te bewaren), `scripts/saveslotsui_test.mjs` (het scherm Opgeslagen spellen), `scripts/coop/stoppen_test.mjs` (host en gast stoppen midden in een opdracht).

## De wachtkamer: het spel begint met minstens twee spelers

Kiest iemand in het pauzemenu Samen spelen (een nieuw spel of een bestaand opgeslagen spel), dan begint het spel **niet**: de wachtkamer
staat open (`coopgate.js`; een gewone variabele, zodat een nieuw spel hem niet wist) en het verhaal wacht (`story.js` stap `opening`). De wereld is geladen,
maar niemand speelt: het pauzemenu met de wachtkamer blijft staan (sluit je het, dan komt het terug, `main.js`), er loopt geen tijd en geen verkeer.

- **Spel starten** is voor degene die het spel opende uitgeschakeld zolang je alleen bent, met de uitleg "Wacht op een medespeler: je kunt het spel starten zodra er minstens twee spelers zijn" (`MIN_SPELERS` in `lobby.js`; een speler met een weggevallen verbinding telt niet mee). Met twee of meer staat de knop aan.
- Een gast leest "Wacht tot Tammo het spel start." (de host stuurt het bericht `hek`, `coopnet.js`; een gast die later aansluit hoort het bij het aansluiten).
- Bij het starten (`openHek`) sluit het menu van iedereen tegelijk, het bericht `hek` (uit) gaat naar de gasten en de opening begint bij iedereen samen (zie hieronder).
- Wie stopt (Stoppen, Iedereen stoppen, Spel verlaten) of het spel herstart (Spel › Spel herstarten), heeft geen wachtkamer meer en speelt weer zijn eigen spel.
- Valt iemand tijdens het spel weg, dan speelt de rest door; alleen een opdracht die hem echt nodig heeft zet het wachtscherm (`coophold.js`, `holdBeleid`, #452); wie later aansluit volgt de gewone aansluitregel: hij hoort dat het spel al begonnen is en speelt mee.

## De opening van een nieuw spel samen

Na **Spel starten** speelt de opening (alleen bij een nieuw spel), en iedereen kijkt mee:

- De host speelt een scène met `playScript` (`cutscenehost.js`). Elke scène die zo gespeeld wordt (de drie openingsscènes, de eindkaart
  van een deel, scènes in missies en bij Eikea) stuurt hij als data mee (`coopcut.js`: de beschrijving, de regels met stemmen, het anker en
  de titelkaart, in stukjes van 800 tekens omdat een bericht klein moet blijven).
- Elke gast speelt precies dezelfde scène in zijn eigen wereld, met zijn eigen camera, balken, ondertitels en stemmen. De laag
  "Tammo kijkt een filmpje. Je wacht even." (`coopscene.js`) staat dan uit.
- **Wachten op iedereen:** het spel begint pas op "Spel starten", dus alle aanwezige spelers zijn er al.
  Wie na het begin van een scène aansluit, ziet de scène niet meer (hij hoort wel dat de host een filmpje kijkt) en speelt vanaf de volgende mee.
- **Overslaan:** alleen de host (Spatie ingedrukt houden). De gast kan niet overslaan; als de host overslaat stopt de scène ook bij de gasten.
- Filmpjes zonder scènebeschrijving (een `playCinematic` met een eigen camerabaan: rondvluchten, de dood, mislukte missies) blijven de
  laag met balken en tekst bij de gast.

## Testen

`node scripts/coopcut_test.mjs` (de scène in stukjes door de echte codec, volgorde, slechte stukjes, wachtrij), `scripts/lobby_test.mjs`,
`scripts/textfield_test.mjs`. In Electron: `node scripts/coop/testbank.mjs --suite=opening` (host en gast in twee Electron-instanties,
zie COOP-TESTBANK.md).

## Snel laden (F9, #1043)

F5 bewaart de snelle savegame van je eigen spel, F9 laadt hem (twee keer drukken, `snelladen.js`, regels in `snelladenregels.js`). Laden in Samen spelen is een gezamenlijke keuze, geen hostrecht (ADR 0069): wie de sessie draait stelt het voor (`groepAkkoord` soort `laden`) en de sessie stopt pas na akkoord van de anderen; een speler die de sessie van een ander verlaat, gaat zonder stemming en kost de anderen niets. Een gast heeft geen snelle savegame (hij bewaart alleen zijn verdiensten), dus voor hem zegt F9 dat er geen is. Test: `scripts/snelladen_test.mjs`.
