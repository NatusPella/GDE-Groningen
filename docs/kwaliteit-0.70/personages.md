# Scorekaart 0.70: personages en animaties (09-12)

Onderdeel van #1460 (fase 1: meten en bewijzen). Systeem: speler (Tammo en Tessa), voorbijgangers en NPC's, animaties
(Quaternius-mensen, animstate), voorwerpen in de hand, ragdoll en IK, gezichten, kleding, mensen die iets doen in de wereld.
Referentie (intern): de levendigheid en de animatiekwaliteit van een grote open-wereldstad uit de huidige generatie.

**Hoe bekeken.** In het echte spel: `game/` van origin/main (5caaeda3f) over de gestagede wereld van `ux-d-01-12` (01-12),
headless Chrome met de echte GPU (RTX 3060, D3D11), wegwerpprofiel in `.scr/`, met de REPL `scripts/qa/people_qa_repl.mjs`
(eigen kopie met GPU-vlaggen) en een filmcamera via `cinematics.playCinematic`. Geen Electron: de proef is wel het echte spel
en de echte render, maar niet de exe. De machine stond op 100% CPU en 1 GB vrij geheugen (andere agents), dus beeldsnelheden
zijn geen meting. Het geluid stond uit (`?stil`). Klok voor de drukte vastgezet op 13:30.

Unittests die dit systeem dekken, allemaal groen op main: modularpeople (421), animstate (277), actorlife (271), actoranim,
ragdoll_modular (4798), ragdoll_rest (632), handheld (348, nu 351), handobjects_audit (526 gevallen), firstpersonhands (30),
gait_anim (21), cutscene_tpose (288 scènes), crowd (59), clothing (39), lead_skin (39), weapons3d (9), coopfigures, coopwapen,
cooppvp, coopextra.

## Cijfers

| Punt | Cijfer | Bewijs |
|---|---|---|
| (a) Beeld | 3 | Gezichten, kleding en variatie van de voorbijgangers zijn goed (beeld 08, 09); zitters op bank en terras kloppen. Maar: gaten in Tammo's pet in het allereerste beeld (01, 02), een klembord dat naast een open hand zweeft in de M01-film (03), voorovergebogen richthouding (06), trapvormige tasband (08), Tessa die door Tammo heen rent (05). |
| (b) Geluid | – | Nog niet bekeken (`?stil`). |
| (c) Flow, geen softlock | 4 | Ragdoll: neer, liggen, opstaan en wegvluchten in 3 s zonder vastlopen of T-pose (07). Verhaalfilm M01 liep door tot het eind. Eén geval per soort; overrijden, helling en trap niet getest. |
| (d) Samen spelen | 2 (3 na de fix) | Een richtende medespeler hield de loop 51 tot 57 graden omhoog met de steunhand 25 tot 29 cm los (gemeten, nu gerepareerd). Een neergeslagen medespeler valt als een plank om (`coopfigures3d.js`: draai 90 graden in 0,3 s, geen ragdoll), terwijl hij bij zichzelf een ragdoll ziet. Geen voeten-IK op medespelers. Alleen met Node en code bekeken, geen tweede client. |
| (e) Prestaties en laden | 3 | Animatie 18 µs per mens per beeld (modularpeople_test). De drukte is klein gehouden (`POP_DAY` 36 lopers rond de speler, 20 tot 30 's nachts), vermoedelijk om de fps. Geen exclusieve fps-meting gedaan. |
| (f) Diepte en plezier tegen de referentie | 2 | Om 13:30 binnen 70 m: Grote Markt 33, station 27, Vismarkt 19, Noorderplantsoen 17 zichtbare mensen, ruim verspreid (04). Van de lopers deed 75 tot 100% alleen `wander`: geen bellers, drinkers of groepjes die praten in de lopende stroom, al bestaan die bovenlijflagen wel. In de M01-film stond niemand binnen 40 m in beeld. |

## Top 10 problemen (op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
|---|---|---|---|---|---|
| 1 | De stad voelt leeg: weinig mensen per straat en bijna alleen rechtdoor lopen, geen kleine bezigheden (bellen, praten in groepjes, drinken, etalage kijken) in de lopende stroom | `pedestrians.js` (`POP_DAY`, staten), `animstate.js` bovenlijflagen worden door voorbijgangers nauwelijks gevraagd | beeld 04; telling hierboven | L | #1314, #1310 (deels); dichtheid nieuw |
| 2 | Gaten (lichte ruitjes) en een kale band op de achterkant van Tammo's pet, al in het eerste beeld van het spel | `modularpeople.js` capFrame/squashHair | beeld 01, 02 | S | #1461 (nieuw) |
| 3 | Voorwerpen in de hand in cutscenes: Berends klembord zweeft verticaal naast een open hand | M01-intro (`missionstory.js`/cutscripthost, procedurele poses) | beeld 03 | M | #1403 |
| 4 | Neergeslagen medespeler valt als een stijve plank om in plaats van een ragdoll; iedereen ziet een andere val | `coopfigures3d.js` (coopDown) | code, regel 65-70 | M | #1350 (ragdoll bij Samen spelen) |
| 5 | Medespeler die richt: loop 50+ graden omhoog, steunhand los | `coopfigures3d.js` | `handheld_test` (faalt zonder fix op 57/52/51 graden) | S | #1403, **gerepareerd** |
| 6 | Richthouding: romp 14 graden voorover met het hoofd omlaag, kolf van shotgun en geweer niet tegen de schouder | `models3d_people.js` modularAttack, UAL-richtclip | beeld 06; gemeten romphelling 13-14 graden (stilstaan 1) | S-M | #1403 |
| 7 | Tessa rent door Tammo heen (benen door elkaar) | volgen van de metgezel | beeld 05 (één beeld; meting niet herhaald door een teleport) | S | nieuw |
| 8 | Trapvormige (pixelachtige) tasband over de borst van voorbijgangers | schoudertas op modulaire mensen | beeld 08 | S | nieuw |
| 9 | Lege straten in verhaalfilms: 0 voorbijgangers binnen 40 m in beeld in de hele M01-intro; de spook-voetganger van #1331 daardoor niet te beoordelen | cinehide/cutscenes | meting tijdens de film (37 s) | M | #1331 (hertest blijft) |
| 10 | Instappen in een auto: op 0,35 s na E zat Tammo al in de auto, geen deur- of instapbeweging gezien | voertuig in- en uitstappen | `.scr/repl/shots/14_car_*` (niet ingecheckt) | onzeker | #1349 |

## Gerepareerd in deze branch

- `a4171bfa4`: een richtende medespeler (Samen spelen) houdt de loop waterpas en de steunhand aan de voorste greep, zoals bij
  de speler zelf. `remoteAim()` in `coopfigures.js` (puur), gebruikt in `coopfigures3d.js`; tests `coopfigures_test` (7) en
  `handheld_test` (351, drie nieuwe controles die zonder de fix falen). Changelog-regel onder [Unreleased].

## Niet bekeken

- Geluid (voetstappen, kleding, stemmen, lipsync #1311).
- Ragdoll door een auto, op een helling, stoeprand of trap; de speler zelf als ragdoll; voeten-IK op trappen.
- Zwemmen, klimmen, fietsen en scooter van de speler, handen aan het stuur van dichtbij (NPC-fietsers niet in beeld gekregen).
- Telefoon, eten, drinken en tas als bovenlijflaag in het spel; kinderen; NPC's in interieurs; de nacht (wel even gezien: zeer
  weinig mensen op straat, niet geteld).
- Samen spelen met een echte tweede client (alleen Node en code); PvP met bloed.
- Electron-exe en een exclusieve fps-meting.
- Kledingpaneel en wisselen van kleding.

## Voorgestelde polish-volgorde

1. #1461 pet (S, eerste indruk) en #8 tasband (S).
2. #1403: grepen in cutscenes (klembord en andere procedurele poses), richthouding rechter en met de kolf aan de schouder.
3. Samen spelen: de val van een medespeler als echte ragdoll (of dezelfde valclip), voeten op de grond.
4. Metgezel: afstand houden bij rennen.
5. Levendigheid: bestaande bovenlijflagen (bellen, drinken, praten) en houdingen (`lean`, `talk`, `phone`) door de lopende
   stroom laten gebruiken, groepjes die stilstaan en praten, en meer mensen op pleinen en bij het station binnen het fps-budget
   (eerst meten wat 10 lopers extra kost). Ook figuranten in verhaalfilms op straat.
6. Hertest #1331 zodra er figuranten in films staan.
