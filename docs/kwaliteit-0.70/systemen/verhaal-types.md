# Systemen 0.70: missietypes (heist, achtervolging, stunt, zijmissies, OV, post-game)

Kwaliteitsronde 0.70 (issue #1460). Auditor: verhaal-types. Branch `au-verhaal-types-09-12`, gemaakt van `origin/main` (5caaeda3f, v0.69.0). Datum 09-12.
Bouwt voort op de verhaal-scorekaart (`kw-verhaal-09-12`, `docs/kwaliteit-0.70/verhaal.md`): 67% van de stappen in M06-M30 is passief (goto, hold, scene, board) en M13 is in 20 s klaar. Deze audit kijkt per missietype welke actieve speltypes al bestaan en waar bestaande passieve stappen die kunnen hergebruiken, **zonder nieuwe systemen**.

Hoe gemeten: code van de stage-motor (`missions.js` `updateStage`, `enterStage`), de defs (`missions_defs.js`, `missions_nieuw.js`, `missions_akte2/4/5/6.js`, `missionsdata_zij.js`), de defs-dump van de scorekaart, de pure tests (`containerplan_test` 13/13, `akte3_aaa_test` 14/14, `akte34_beats_test` 118/118), en één spelbotrun van M13 na de fix (zie onder). Al het andere: nog niet bekeken (alleen code/test).

## Cijfers

Schaal 1-5. Samen spelen volgens `coopstatus.js`.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Museumheist M06 (heist.js, heistui.js, heistrollen.js) | 5 | 4 | 4 | 4 | 5 | 4 | POLISH |
| Sluipen buiten het museum, M13 (heist `bare`) | 3 | 2 | 3 | 2 | 4 | 4 | HALF |
| Achtervolging (chase: kaping, race, zwerm, trein) | 4 | 4 | 4 | 4 | 4 | 5 | POLISH |
| Colonne M23 (convoy.js) | 4 | 4 | 3 | 3 | 5 | 5 | POLISH |
| Bootjacht M11 (boatchase) | 4 | 3 | 3 | 4 | 4 | 5 | POLISH |
| Stuntavond: de stunt in M01 (stuntavond.js, stuntscore.js) | 4 | 4 | 4 | 3 | 3 | 3 | POLISH |
| Zijmissies (missionsdata_zij.js: één missie) | 2 | 3 | 3 | 2 | 2 | 4 | HALF |
| OV-diensten per halte en station (ovmissie.js, ovhint.js) | 3 | 4 | 3 | 3 | 3 | 3 | POLISH |
| Post-game: uitdagingen van Jelle (postgame.js, pg_*.js) | 4 | 4 | 4 | 4 | 4 | 2 | POLISH |
| Einde, aftiteling en prestigebord (ending.js, prestige.js) | 4 | 4 | 3 | 3 | 4 | 3 | POLISH |

Telling: AF 0, POLISH 8, HALF 2, KAPOT 0. Alle cijfers zijn van code en tests; alleen M13 is in het spel gezien (spelbot). Geluid nergens beoordeeld (bot met `--stil`).

## De gereedschapskist: actieve stage-soorten die er al zijn

Wat de motor (`missions.js` `updateStage`) al kan, en waar het nu gebruikt wordt. Dit is de bron voor alle voorstellen hieronder: geen enkel voorstel vraagt een nieuwe stage-soort.

| Soort of vlag | Wat de speler doet | Nu gebruikt in | Samen |
|---|---|---|---|
| `goto` + `watch` (heist) | sluipen langs camera's en zaklampbewakers; gezien = terug naar het begin van de stap | M06, M13 | werkt |
| `goto` + `post` / `distract` | bewakers met een ronde, E = metgezel tikt op het raam | M06 | werkt |
| `goto` + `limit` | rijden of varen tegen een eigen klok per stuk | M17, M26 | werkt |
| `goto` + `pursuer` | vluchten met een achtervolger op je hielen | M10 | werkt |
| `goto`/`hold` + `mud` | modder remt je af | M22 | werkt |
| `hold` + `fireworks` | standhouden terwijl er iets op je af komt; geraakt = even liggen en tijd kwijt | M20, M26 | werkt |
| `posten` (goto/hold) | met meer spelers lopen de posten tegelijk | M30 | werkt |
| `fuse` / `lock` / `crack` (vol tikspel of `kort`) | zekeringen, slotpinnen, cijferslot | M06 (alleen `kort`, "Houd E") | werkt (rollen) |
| `laser` | lasers ontwijken: bukken, springen, wachten | M06 | werkt |
| `pickpocket` | achter een bewaker blijven staan | M06 | werkt |
| `timing` (+ `ifTag`, `vaultJump`) | drie rondes op de maat drukken; tags kleuren het verslag | M18, M20, M21, M22 | werkt |
| `choice` (+ tags, `remember`) | keuze met gevolg, ook in een latere missie | M03, M18, M21, M23, M26 | werkt (stemmen) |
| `chase` (`hijack`, `block`, `race`, `swarm`, `route`, `toTrain`, `vast`) | kapen, klemrijden, banden plat, wegrace, zwerm | M07, M14, M26 | werkt |
| `boatchase` | langszij bij een vluchtend schip | M11 | werkt |
| `convoy` | een colonne leiden, de limo snijdt af | M23 | werkt |
| `garage` | politie afschudden door om te spuiten | M02 | werkt |
| `escape` / `getaway` | vluchten met sterren, over water | M06 | werkt |
| `def.eggs` | breekbare lading: te hard = schade | M09 | werkt |
| `bake`, `pigeon`, `heli`, `plane`/`airgates`/`landplane`, `rit` | eigen minigames | M24-M26, M04, M12, M15, M19 | werkt, train: nee |
| `def.window` | een klok over een reeks stappen (camera's drie minuten uit) | M06 | werkt |

Ongebruikt maar af: `train` (de goederentrein `updateFjordTrain`) en de oude, volledig geschreven achtervolging "Stop de Escapade" van M21 (`missions_defs.js` regel ~335: `block`, `hijack`, `toTrain`, `hits`), die `applyAkte4` vervangt door een goto en een timing. Ook de volle tikspellen van `fuse`, `lock` en `crack` staan er nog; M06 gebruikt alleen de `kort`-variant.

## Per systeem: wat er moet gebeuren

### Sluipen buiten het museum, M13 (HALF)

Waarom 20 s: drie oorzaken, alle drie in de code.

1. **Gefixt (deze branch).** `enterStage` legde de route van elke `watch`-stap vanaf de start van de missie, niet vanaf het vorige doel. In M13 liggen start, container en Lammert binnen 8 m van elkaar (`containerplan.js`: kade (13,5), container (15,-2), Lammert (7,5)), en `guardRoute` plaatst niets onder 12 m. Stap 3 ("Zoek container 4471", `guards: 2, cameras: 1`) en stap 5 kregen dus **geen enkele bewaker of camera**; alleen de eerste 13 m had wachters. Nu loopt elke route vanaf het doel van de stap ervoor (kraan naar container, ca. 20 m). M06 verandert niet: zijn enige `watch`-stap volgt op `plan` zonder doel en begint dus bij de start, zoals eerst. `missions.js` `enterStage`, ca. 12 regels.
2. **Te klein.** Alles ligt binnen 40 m van de kraan (`M13_MAX_CRANE_DIST`), de terugweg kraan-Lammert is ca. 11 m en krijgt dus nog steeds geen wachters. Grootte M: het containerveld groter of een tweede rij stapels, en Lammert aan de andere kant van de stapels, met de missieprop-audit erbij (`scripts/world/mission_prop_audit.mjs`, `containerplan_test`). Nieuw issue (bij #1035).
3. **"Niet bewegen" wordt niet gecontroleerd.** De kraankooi is een `hold` met straal 8 m zonder wachter: rondlopen in de kooi mag. Voorstel zonder nieuw systeem: vervang die hold door een `timing` zoals de cameragang van M18 ("druk als de bewaker wegkijkt", drie rondes, `tagGood` voor het verslag), of geef de hold `fireworks`-achtige straf. S.

Actieve hergebruik-voorstellen voor M13 (bestaande soorten):
- Stap 4 "Verwissel de papieren" (`hold` 6 s) wordt een `fuse` met het volle tikspel ("drie zegels") of `kort`; `fuse` is de enige heistrol zonder museumplek voor de metgezel (`heistEnterStage` zet bij `lock` en `crack` de metgezel in het museum: niet gebruiken buiten het museum zonder die regel aan te passen). Let op: een `fuse` zet bij het verlaten de camera's op herhaling (`camerasOff`); als verhaal past dat ("de kraanman zet de lampen uit"), anders vraag aan de eigenaar. S.
- Een `def.window` van ca. 90 s van de container tot Lammert ("het schip vertrekt"), net als de drie minuten van M06. S.
- De klok van 8:00 en €900 staan nu tegenover ca. 1 minuut spel; na de punten hierboven opnieuw meten met `missie_haalbaarheid_audit`.

### Museumheist M06 (POLISH)

- De drie handelingen zijn `kort` ("Houd E, het kan niet misgaan", `akte1_plan.js` `KORT_STANDAARD`). De volle tikspellen (`updateFuse`, `updateLock`, `updateCrack`, met hulp van de metgezel na missers en O om over te slaan) staan er nog. Voorstel: `kort` alleen bij de quicktime-stand Makkelijk of Overslaan, het volle spel bij Normaal, zoals `bake` al doet (`bakeRegels(qteStandVan(...))`). S. **Vraag aan de eigenaar**: #962 koos bewust voor "geen tikspel"; mag Normaal het weer hebben?
- Tweede aanpak (sluipen of vermomd) is er al: dit is het voorbeeld voor de rest.

### Achtervolging, colonne en bootjacht (POLISH)

- M21: de geschreven achtervolging "Stop de Escapade" (klemrijden, kapen, voor de trein) is er nog, maar de nieuwe boog speelt hier een goto naar de overweg plus een timing. Voorstel: de `chase` met `toTrain` terug als stap tussen de overweg en de wagons (rij naast de trein tot hij stopt), of als tweede aanpak met een `choice` ervoor ("rijden of springen"). M. **Vraag aan de eigenaar (canon)**: staat de Escapade in de nieuwe boog al op de trein, of mag de speler hem nog inhalen?
- M28 De wisselwoning (board, goto "Rij rustig"): `def.eggs` als breekbare verhuisdozen. De teksten van `updateEggs` gaan nu over eieren; een `cargo`-tekst in de def (label, melding) is ca. 10 regels. S. Toon: Deel 4 (Loppersum, gaswinning) is bewust rustig, dus **vraag aan de eigenaar** of hier spel mag.
- M09 telt in de scorekaart als 100% passief, maar heeft `def.eggs` (breekbare lading). Dat is wel actief; de passief-telling moet `eggs`, `pursuer`, `limit`, `watch`, `mud` en `fireworks` meetellen (scorekaart-script).
- Colonne: de limo-afsnijding is er (`limoAfter`), de feedback op wie achterblijft is alleen tekst. Niet in het spel gezien.
- Bootjacht M11: de bot verdronk bij het instappen (scorekaart); niet opnieuw bekeken.

### Per missietype: passieve stappen die een bestaand actief type kunnen krijgen

| Missie | Stap nu | Voorstel (bestaand type) | Grootte | Canonvraag? |
|---|---|---|---|---|
| M13 containerlabyrint | hold kraankooi | `timing` "druk als de bewaker wegkijkt" (zoals M18) | S | nee |
| M13 | hold papieren | `fuse` (vol tikspel of `kort`) | S | nee |
| M13 | goto terug naar Lammert | `watch` (na grotere plattegrond) + `def.window` | M | nee |
| M20 Het beleg (13 van 16 goto/hold) | de zes "Houd de wal"-holds | de helft `fireworks` geven (zit al op twee), één wal als `timing` | S | nee |
| M20 | goto x7 tussen de wallen | twee daarvan met `limit` ("voor het volgende schot") | S | nee |
| M22 Een luik erin | goto x4 met de Escapade | één met `pursuer` (Jelles mannen) | S | ja: wie zit erachter? |
| M30 Het proefbeleg (100% passief) | hold x3 op de bolwerken | `fireworks` (meel en duiven als kartonnen schoten, zoals M20) | S | nee |
| M30 | goto naar de poort | `limit` of `pursuer` (Berend rijdt binnen, jij moet de poort openhouden) | S | nee |
| M27 Inpakken | hold "De kat wil niet" | `timing` (drie rondes, `tagGood`) | S | ja: toon Deel 4 |
| M28 De wisselwoning | goto "Rij rustig" | `def.eggs` als breekbare dozen | S | ja: toon Deel 4 |
| M29 Terug | hold erf | `choice` (waar zet je de tafel; Willemien reageert) | S | ja |
| M24 De vlag | pigeon, scene | prima zo; wel een `def.window` voor de vijf touwen | S | nee |
| M25 Het bod | bake, scene | `choice` na het bakken (welk bod) | S | ja |
| M21 | goto naar de overweg | de bestaande `chase` "Stop de Escapade" met `toTrain` | M | ja |
| Zijmissie Klassiek in de Herenstraat | hold "zet de zender aan" | `choice` (welke zender; de verkeerde = een grap), zoals het Loket | S | nee |
| Zijmissie | hold "wacht tot ze wegrijden" | `timing` op de maat van de wals | S | nee |

Met alleen de S-regels zonder canonvraag gaat het aandeel passief in M06-M30 van 67% naar ca. 59% (13 van de 109 passieve stappen omgezet, op 162); met de vijf canonregels erbij naar ca. 56%. Het echte winstpunt zit minder in het percentage dan in de spanning per missie: M13, M20 en M30 krijgen elk een moment waarop je iets kunt verliezen.

### Stuntavond: de stunt in M01 (POLISH)

- De oude H3-missie "Iets met de Grote Markt" (`type: 'stunt'`) is uit het verhaal; de stunt leeft alleen nog in M01 (`deliver` + `stunt`, regels `m01`). `stuntavond.js` en de kop van `stuntscore.js` noemen nog H3. Opruimen van comments: S.
- `achievements.js` `MISSION_GOALS` heeft nog de medailles van de acht oude missies ("Iets met de Grote Markt", "Berend telt de krassen"); de prestaties `alle_missies`, `alle_goud` en `alle_uitdagend` zeggen "alle acht missies" terwijl het verhaal er 30 heeft, en `alle_missies` heet ook "Grunn is van jou", dezelfde naam als het prestigebord. Grootte S (tekst) tot M (tellingen per missie van de nieuwe boog). Nieuw.
- Samen: `stunt` is `deels`.
- Hergebruik: de stunt is het enige score-spel op straat; een tweede gebruik (bijvoorbeeld M30 "Berend rijdt binnen" of de post-game) kost geen systeem, alleen een def met `stunt: { center, radius, target }`.

### Zijmissies (HALF)

- Er is er één ("Klassiek in de Herenstraat", €120), drie passieve stappen, geen keuze. Als categorie voelt dat niet af. Binnen de scope: twee stappen actief maken (tabel hierboven) en uit de gereedschapskist twee of drie zijmissies van hetzelfde formaat (data-only, zoals deze). M per missie. **Vraag aan de eigenaar**: mogen er in de feature freeze nieuwe zijmissies bij, of alleen polish van deze?

### OV-diensten per halte en station (POLISH)

- Puur en getest (`ovmissie_test`); E bij elke halte geeft een dienst, met regelkaart. Niet in het spel bekeken. De hint (`ovhint.js`) is netjes begrensd (4 keer, 10 minuten). Samen: bus `werkt`, de lijn en de trein `nee`.

### Post-game en einde (POLISH)

- Vijf uitdagingen (bruggenrace, fierljep, skûtsje, snackwagen, koe), €500/€1.000/€1.500 per medaille. Samen: alleen de bruggenrace `werkt`; fierljep, skûtsje en koe `nee`, snackwagen `deels`. Voor "met vrienden spelen" is dat het grootste gat in dit pakket. M per uitdaging. Bestaand: #675.
- Aftiteling na de epiloog en een slotbeeld als alles af is (`ending.js` `creditsMoment`): logisch. Prestigebord: vier eisen, telt alleen gebouwde missies plus de zijmissie. De `buurtenTotaal: 66` staat hard in `todo.js`.

## Gefixt in deze branch

- `game/js/missions.js` `enterStage`: elke sluiproute (`watch`) begint bij het doel van de stap ervoor in plaats van bij de missiestart. M13 kreeg in stap 3 en 5 geen bewakers en camera's; M06 is ongewijzigd. Tests: `containerplan_test` 13/13, `akte3_aaa_test` 14/14, `akte34_beats_test` 118/118, `node --check`. Spelbot: zie onder.

## Spelbot M13 na de fix

<!--BOT-->
Eigen stage (`desktop/build.mjs` met `GDE_PREBUILT_WORLD` van `au-te-voet`, 09-12), `scripts/bot/run.mjs --mode=missions --only=M13 --speed=2`, `--in-process-gpu`, uitvoer `.scr/bot/m13` (niet in git).

| Run | Wachters in M13 | Ontwijkmomenten van de bot | Actief (s) | Afstand (m) | Uitkomst |
|---|---|---|---|---|---|
| Scorekaart (zonder fix) | niet gelogd; de bot hoefde nergens uit te wijken | 0 | 19,5 | 25 | klaar, geen cheat |
| Deze branch (met fix) | 5 (stap 1: 2, stap 3: 3) | 3 | 22,1 | 50 | klaar, geen cheat, nooit gezien |

De wachters staan er nu, maar de bot (die de bundels uit `window.__heist` leest) liep er zonder één keer gezien te worden omheen: de afstanden blijven te klein voor spanning. Daarom blijft M13 HALF tot punt 2 en 3 hierboven gedaan zijn. Geen beelden bewaard (machine gedeeld; de screenshots van deze run voegen niets toe aan die van de scorekaart).
<!--/BOT-->

## Vragen aan de eigenaar (canon en toon)

1. M06: mag het volle tikspel terug op de quicktime-stand Normaal (en "Houd E" alleen op Makkelijk)?
2. M21: mag de speler de Escapade nog inhalen vóór de trein (de geschreven achtervolging), of staat hij al op de wagon?
3. Deel 4 (M27-M29, Loppersum): mag daar licht spel in (de kat, breekbare dozen, een keuze op het erf), of blijft het bewust stil?
4. M22: wie zit er achter de Escapade aan als een stap een achtervolger krijgt?
5. Zijmissies: nieuwe erbij in de freeze, of alleen deze afmaken?

## Nog niet bekeken

- Alles behalve M13 in het echte spel; geluid nergens.
- Samen spelen met twee instanties.
- OV-diensten, post-game-uitdagingen en de aftiteling in het spel.
