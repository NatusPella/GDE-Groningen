# Kwaliteitsronde 0.70: Vechten en misdaad (#1460)

Pakket: melee, wapens en munitie, richthulp en vizier, werpen en spuiten, wapens oppakken, verkeersruzie, politie en gezocht, warmte en signalement, beroving, geldwagen, omverrijden en vernielen.
Branch `au-vechten-misdaad-09-12` (vanaf origin/main `5caaeda3f`), 09-12.

**Hoe bekeken.** Code gelezen, met bewijs per bestand:regel, en 29 tests gedraaid (`combatfeel`, `meleecombo`, `meleecrime`, `ammorules`, `wantedlevels`, `wanted_flow`, `wanted_een`, `wanted_balance`, `pursuit_sim`, `politie_dichtheid`, `police_tough`, `motorpolice`, `policetips`, `crime_warmte`, `signalement`, `wantedwhy`, `muggings_gast`, `roadrage`, `cashvan_dader`, `omverrules`, `bord_omver`, `coopwapen`, `cooppvp`, `coopbestuur` en meer). Alles is groen. `muggings_test` slaat zichzelf over, want deze worktree heeft geen `data/cache/province`.
**In het spel.** Eén headless Electron-run (slot electron-3, wegwerpprofiel in `.scr/`), met de eigen JS van deze branch (vóór de geldwagenfix) op de wereld van `au-landbouw` (09-12), met een eigen paginascript naar het voorbeeld van `scripts/qa/feature_smoke.page.js`:
- **Gezocht (gezien):** 3 sterren bij de Martinikerk. Na 7 s zijn er 4 politiewagens en 3 agenten. Je ziet de kaart "Achtervolging", de sterren op de minimap, "ZE ZOEKEN JE" en het doel "Ontsnap aan de politie: pak een bak en smeer hem" (`beeld/vechten-misdaad/wanted-3.jpg`). Het statuswoord zegt "Ze zoeken je" tijdens de achtervolging en "Weg uit beeld" tijdens het zoeken (`wantedstate.js wantedStatus`). Dat leest omgekeerd en is een tekstcontrole waard (S).
- **Wapen-HUD (gezien):** toont "MACHINEPISTOOL 90" (fix 2, `wapen-hud.jpg`).
- **Beroving (gezien):** gedwongen om 23:30 in de Binnenstad. De dief neemt 160 van de 800 euro (20%) en roept "Niks aan de hand!", en de fase wordt "chase" (`beroving-chase.jpg`). Een vuistslag in de richting van de dief gaf geen warmte en geen ster. Of die slag raak was, liet de run niet zien, dus fix 1 is in het spel niet hard bewezen. In het beeld staat de ronde knop "HOGE VIJF" van de metgezel prominent midden in beeld tijdens de beroving. Dat leidt af (S, buiten dit pakket).
- **Verkeersruzie en geldwagen: nog niet bekeken (alleen code/test).** De ruzie startte niet: er stond geen geschikte auto binnen 60 m. De geldwagen werd als wrak gemarkeerd, maar de speler bleef bij het rondgaan op zijn plek staan (het teleport-harnas), dus de buit is niet gemeten.
- Al het andere: **nog niet bekeken (alleen code/test)**.

De cijfers lopen van 1 (slecht) tot 5 (af) en gelden ná de fixes in deze branch. De referentie (alleen intern) is het gunplay- en gezocht-systeem van een grote open-wereld-misdaadreeks, en voor "heat" en ontsnappen een hackersgame in San Francisco.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Melee (`combat`, `meleecombo`, `blockregels`, `meleecrime`) | 3 | 4 | 4 | 2 | 3 | 4 | POLISH |
| Wapens en munitie (`weapons`, `ammorules`, `shops`) | 3 | 4 | 4 | 3 | 4 | 4 | POLISH |
| Richthulp en vizier (`aimassist`, `scopeaim`, `combatfeel`) | 4 | 4 | 4 | – | 4 | 4 | POLISH |
| Werpen en spuiten (`throwables`) | 3 | 4 | 4 | 2 | 3 | 2 | POLISH |
| Wapens oppakken (`weapondrops`) | 2 | 4 | 4 | 2 | 2 | 2 | POLISH |
| Verkeersruzie (`roadrage`, `roadragerules`) | 3 | 4 | 4 | 2 | 3 | 1 | POLISH |
| Politie en gezocht (`police`, `police/ommeland`, `policemounts`, `wantedlevels`, `wantedstate`) | 4 | 5 | 4 | 3 | 5 | 4 | POLISH |
| Warmte en signalement (`crime`, `signalement`, `wantedwhy`, `policetips`) | 4 | 4 | 4 | – | 4 | 4 | AF |
| Beroving (`muggings`, `muggingrules`) | 3 | 4 | 4 | 3 | 4 | 4 | AF |
| Geldwagen (`cashvan`) | 2 | 3 | 3 | 2 | 2 | 1 | HALF |
| Omverrijden en vernielen (`omverrijden`, `omverrules`, `breakables`) | 3 | 4 | 4 | 3 | 3 | 2 | POLISH |

**Telling:** AF 2, POLISH 8, HALF 1, KAPOT 0.

**Het grote beeld.** Politie en gezocht is het sterkste systeem van dit pakket en kan zich meten met de referentie. Er zijn vijf niveaus met elk een eigen zoekcirkel, afkoeltijd en eenheden: patrouille, agenten te voet, boten, interceptors, wegblokkades met spijkermatten, motoren, bereden politie en een helikopter. Daarnaast is er een signalement (ander voertuig of overspuiten koelt sneller af), een getuige die belt en een waarschuwing vooraf. Een pand is een schuilplek, bomen en stegen verbergen je voor de helikopter, en elke ster noemt zijn reden. In het Ommeland is het korps dunner bezet. Samen spelen werkt hier echt: elke speler heeft zijn eigen niveau en de politie jaagt op wie het hoogste heeft.

Het vechten zelf werkt, maar mist een *reden*. Melee heeft gewicht (een reeks van drie slagen, blokkeren, hitstop en schudden), vuurwapens hebben terugslag, treffermarkeringen en een kijker. Toch levert vechten niets op, en buiten de politie is er niemand om tegen te vechten: NPC's dragen alleen slapstickspullen (constitutie 6). De enige misdaad die geld oplevert is de geldwagen, en die staat los van alles.

**Balans in één zin.** Doodgaan is gratis (`spelstatus.js:90`, `world.js respawnPlayer` zonder boete), opgepakt worden kost tot 60 euro per ster en hoogstens 20% van je geld (`economy.js:23`). Wie bijna gepakt wordt, kan dus beter doodgaan. Een geldwagen levert 600 tot 1100 euro op (`cashvan.js:11`). Die zit niet in het geldmodel (`scripts/lib/economiesim.mjs` kent geen misdaad), terwijl vrij spelen gemiddeld 1334 euro per uur oplevert (`sideRatePerHour`). Een paar geldwagens per uur is dus meer dan een bijbaan, en vrijwel zonder risico.

## Gefixt in deze branch

Alle fixes zijn klein. `node --check` en de tests die ze dekken zijn groen.

1. **De dief van je portemonnee slaan is zelfverdediging.** Bij een beroving is het doel "Ren hem achterna!". Wie de dief daarbij sloeg of neerschoot, kreeg een gewone misdaad (`pedHit`, met warmte en getuigen), terwijl dezelfde slag tegen een ruziemaker al vrij was. Nu zet `muggings.js` `walletThiefUntil` (oneindig tijdens de achtervolging, en nog een tel nadat hij gepakt is), en `meleecrime.js classifyPlayerHit` telt zo'n treffer niet als misdrijf. Wie de dief daarna nog slaat, pleegt wel een misdrijf. Doden blijft een misdrijf (`combat.js damagePed`, `pedKill`). Er zijn 4 nieuwe controles in `scripts/meleecrime_test.mjs` (16/16).
2. **"Uzi" is een echt merk (constitutie 2).** In de winkel (`shops.js:87`), de HUD (`hud_panel.js` WEAPON_LABELS), de geluidenlijst (`sfx/sfxlist.js`) en het besturingsoverzicht (`pausemenu.js`) heet hij nu machinepistool (de parodienaam "Ratelaar" blijft). De interne sleutel `uzi` blijft, zodat saves niet stukgaan. `shops`, `shoplist`, `sfx`, `cutscene_sfx`, `besturing_overzicht` en `a11y` zijn groen.
3. **Uitleg vechten klopte niet.** De uitleg zei "{RMB} Richten", maar met een slagwapen blokkeert die knop sinds #492. Ook noemde hij alleen de cijfertoetsen 1 tot 3. De extra regel noemt nu slot 4 en het blokkeren (`uitlegdata.js` basis-vechten). `uitleg`, `kaartuitleg` en `verfijn_onboarding` zijn groen.
4. **Geldwagenkaart voor elk wrak.** "De Poen Express is opengeblazen" kwam voor elke geldwagen die ergens in de geladen wereld een wrak werd, ook door verkeer en ver weg. Nu komt de kaart alleen als een speler hem opblies of als hij binnen 120 m gebeurt (`cashvan.js` CARD_NEAR). De buit blijft liggen zoals eerst. `cashvan_dader` is groen.

## Taken per systeem

Grootte: S (uren), M (een dag), L (meerdere dagen).

### Melee (POLISH)
- **Beloning en doel:** buiten een ruzie, een beroving of PvP heeft vechten geen doel. Een kleine bounty bij een opgeloste ruzie (de agent bedankt je, een paar euro) of een prestatie "Zelfverdediging" sluit aan zonder nieuw systeem. `roadrage.js yieldFight` en `achievements.js`. S, nieuw.
- **Doden blijft gratis voor jezelf:** zie de balansregel hierboven. Dit is een ontwerpkeuze voor de eigenaar: een kleine ziekenhuisrekening, of een kleinere boete bij opgepakt worden. `world.js respawnPlayer`, `economy.js bustFine`, `spelstatus.js:90`. S, nieuw (eigenaar).
- **PvP zonder bloed:** in PvP toont geen enkele treffer bloed (`combat.js:380`, `multiplayerpvpwereld.js:2`), terwijl het sinds het besluit van 24-10 mag (constitutie 6, ADR 0057). Beslis of het zo blijft. Als het mag, gebruikt het dezelfde `bloodSpray` achter de instelling "Geweld en bloed tonen". S, #454.

### Wapens en munitie (POLISH)
- **Geen magazijn en geen herladen.** Munitie is één voorraad: je schiet door tot hij leeg is. De referentie leunt op herladen als ritme en als risicomoment. Binnen de scope kan het met een magazijngrootte per wapen in `weapons.js`, een herlaadtijd in `combat.js updateCombat` en een R-toets, zonder nieuwe UI (het getal in de HUD wordt "12/36"). M, nieuw.
- **Geen tegenstanders met een vuurwapen behalve de politie** (bewust, constitutie 6, `roadragerules.js:48`). Vuurgevechten bestaan dus alleen tegen de politie vanaf 3 sterren (`police.js:439` FIRE_WANTED). Dat is geen fout, maar de wapenwinkel verkoopt vijf vuurwapens voor wat in de praktijk missiedoelen en politie zijn. Zet in de winkeltekst waar je ze voor gebruikt. S, nieuw.

### Richthulp en vizier (POLISH)
- **Geen test.** `aimassist.js` (290 regels: lockkegel, Tab-wissel, flick, hip-bocht) en `scopeaim.js` hebben geen eigen test. De doelkeuze (`LOCK_CONE`, `KEEP_CONE`, nooit door een muur) is puur genoeg voor een regeltest zonder THREE. S, nieuw.

### Werpen en spuiten (POLISH)
- **Samen spelen:** een gast kan geen carbidbus, vuurwerk of waterpistool gebruiken (`coopwapen.js gastWapenKan`). Hij krijgt wel de duidelijke melding "Dit wapen werkt alleen in je eigen spel". Voor een carbidbus en vuurwerk, die dingen in de wereld van de opener zetten, is dat een terechte "N". Het waterpistool doet geen schade en kan over hetzelfde pad als een kogel (`gastAanvalUitvoeren`). S/M, nieuw.
- **Tekst:** "Brand geblust! Dat scheelt n boel" (`throwables.js:94`) mist het weglatingsteken ('n). De zin heeft een ingesproken clip (`voicelines/hints`), dus pas hem aan met de TTS-ronde. S, nieuw.

### Wapens oppakken (POLISH)
- **Er valt maar op één plek iets te pakken:** alleen een opgegeven ruziemaker laat iets vallen (`weapondrops.js`, de enige aanroeper is `roadrage.js:105`). Een agent die je neerslaat, laat niets vallen. Vanwege constitutie 6 hoeft dat geen pistool te zijn, maar zonder drops voelt het systeem als een toevalstreffer. Kies bewust: zo laten, of een kleine set ("een wapenstok in beslag"). S, nieuw (eigenaar).
- **Samen spelen:** een gast ziet de drop (`coopbronnen.js:12`), maar oppakken gebeurt via `hoofdspeler` op het scherm van de opener. Of een gast hem kan oppakken is nog niet bekeken. S, nieuw.

### Verkeersruzie (POLISH)
- **Samen spelen: alleen de opener.** `roadrage.js` gebruikt `hoofdspeler(w)` voor de botsing, het doelwit en de afstand. Een gast die een auto ramt, krijgt nooit een ruzie, en een ruzie bij de opener negeert een gast die ernaast staat. De status ontbreekt ook in `coopstatus.js`. Kies "lokaal" (zoals de beroving van #1160) of zet het als N in het register. M, nieuw.
- **Een ruziemaker die is opgepakt laat de auto voor altijd staan** (`releaseCar(f, false)` zet `v.road = null`, `roadrage.js:83`). Dat is bewust ("de auto blijft staan"), maar het blijft een obstakel midden op de weg tot het opruimen hem weghaalt. Controleer in het spel of de verkeersopruiming (`stuckClearable`) hem echt weghaalt. S, nog niet bekeken.

### Politie en gezocht (POLISH)
- **Helikopter overdag:** de zoeklamp brandt alleen 's nachts (`police.js:675`), terwijl het zoeken (`anyUnitSees`) altijd op de lampplek werkt. Overdag zie je dus niet waar de helikopter kijkt. Een lichte schaduwcirkel op de grond overdag (dezelfde `updatePoliceHeliMesh3D`) geeft de speler wat de referentie ook geeft: weten waar je niet moet zijn. S, nieuw.
- **Opgepakt kost weinig en neemt niets af:** wapens blijven, de boete is laag (zie balans). Dat is een ontwerpkeuze (satire, geen leed), maar zet hem in de spec `mechanica.md` (er is nog geen sectie Politie of Misdaad) met de getallen, zodat de keuze vastligt. S, nieuw.
- **Spec ontbreekt:** `mechanica.md` heeft een sectie Gevecht, maar niets over politie, gezocht, warmte, beroving, ruzie of de geldwagen. Een korte sectie met doel, regels, bestanden en tests sluit aan bij de rest. S, nieuw.

### Geldwagen (HALF)
- **Doel en uitleg:** de geldwagen staat als icoon op de kaart en de minimap (`mapview.js:2090`), maar nergens staat wat je ermee kunt. De eerste kaart verschijnt pas als hij al open is. Een tip bij de eerste geldwagen in beeld ("Een Poen Express: opblazen levert geld op, maar de politie komt") sluit de lus. S, nieuw.
- **Balans:** 600 tot 1100 euro, buiten `economiesim.mjs`, en de enige straf is maximaal 60 euro per ster (zie boven). Neem de geldwagen op in het geldmodel met een realistische frequentie (aandeel 0,08 in het centrum, `trafficfleet.js:50`) en kies een plafond per speldag, of schaal de buit naar het aantal sterren dat je op dat moment hebt. M, nieuw.
- **Kasboek:** de buit gaat zonder `noteMoney` naar `w.money` (`cashvan.js:40`), dus hij staat in het kasboek als "Overig inkomsten". S, nieuw.
- **Samen spelen: N zonder registratie.** De buit pakt alleen `hoofdspeler` (`cashvan.js:33`), het buitlijstje staat in een modulevariabele en reist niet mee. Een gast ziet het icoon (via de wereld van de opener), maar kan niets pakken. Zet het in `coopstatus.js` en kies: de buit voor wie hem pakt (per speler, #429), of gedeeld. M, nieuw.

### Omverrijden en vernielen (POLISH)
- **Samen spelen:** `omverrijden.js:14` stopt bij `coopRole === 'client'`. Een gast verdient dus nooit het omverrijgeld, ook niet in zijn eigen auto. Dat is een klein gat: de regel is per speler en begrensd (`omverrules.js`). S/M, nieuw.

## Samen spelen per systeem

| Systeem | Status | Toelichting |
|---|---|---|
| Melee en vuurwapens | J | De gast slaat en schiet vanuit zijn eigen lichaam (`gastAanvalUitvoeren`), met zijn eigen reeks, munitie en gezocht-niveau. PvP alleen buiten passive mode. |
| Werpen en spuiten | N (terecht voor carbid/vuurwerk) | Duidelijke melding; het waterpistool kan wel. |
| Wapens oppakken | deels | Zichtbaar voor de gast, oppakken alleen bij de opener (niet bekeken). |
| Verkeersruzie | N (niet geregistreerd) | Alleen rond de opener. |
| Politie en gezocht | J | Niveau per speler (`coopgezocht.js`), de politie jaagt op het hoogste, en een gast kan worden opgepakt (`coopGepakt`). |
| Warmte en signalement | J (warmte), deels (signalement) | Een gast heeft zijn eigen warmte en getuigen. Het signalement (`profileOf`) leest alleen `hoofdspeler`, maar dat is tijdens `updatePolice` het doelwit. |
| Beroving | J (lokaal) | De gast krijgt een eigen variant met de portemonnee op een plek (#1160). |
| Geldwagen | N (niet geregistreerd) | Zie taken. |
| Omverrijden | N | Zie taken. |
