# Animatie: statemachine, one-shots en gebaren (#1520) en het deurpunten- en instapmodel (#1533)

Ontwerpnotitie voor epic #1540. Naslag bij [ANIMATIE-LAGEN.md](ANIMATIE-LAGEN.md) en ADR 0051; bij tegenspraak wint de code in `game/js/animstate.js`.
Stand: de statemachine bestaat al en is puur (`animstate.js`, test `scripts/animstate_test.mjs`). Deze notitie legt vast wat er nog mist en in welke volgorde.

## 1. Toestanden en prioriteiten (#1520)

Twee soorten toestanden:

| soort | toestanden | regel |
| --- | --- | --- |
| basis (lus) | idle, locomotion, sprint, sit, drive, ride, swim, climb, fall, cutscene | één tegelijk op vol gewicht; wissel altijd met een vaste blend |
| one-shot (`loop: false`, `dur`) | start, stop, turn, jump, land, enter, exit, knockdown, getup, emote | speelt uit of wordt afgebroken door een overgang met blend; daarna terug naar idle of locomotion |

Prioriteit (hoogste wint, een `*`-overgang gaat voor): cutscene (harde knip, 0 s) > knockdown > enter/exit (voertuig) > swim > climb > sit > jump > fall > emote > sprint/locomotion/start/stop/turn > idle.
Bovenlijfacties (carry, phone, talk, gesture, wave, drink, eat, aim, bag) zijn een eigen laag met eigen prioriteit (`UPPER_ACTIONS`) en vallen weg met hun fadeOut zodra de toestand ze niet toestaat.

**Blends.** Elke overgang heeft een vaste duur (0,12 tot 0,5 s; basiswissels 0,15 tot 0,25 s). Alleen de cutscene knipt (0 s). Er staan nooit twee basisclips tegelijk op vol gewicht: de machine mengt `prev` naar `s` met factor `k`.

**Vergrendeling (gedaan in deze ronde).**
- `moveLocked(sm)`: tijdens knockdown en in het eerste deel van getup (`GETUP_ABORT_FROM` = 55 % van 1,2 s) houdt de beller (gameplay, cutscene-regie) het lopen vast.
- Daarna breekt beweging het opstaan af met de overgang getup -> start (0,2 s blend), zodat de opstaaclip niet onder het lopen doorspeelt. Zonder beweging speelt getup uit en gaat naar idle.
- Open (vervolg): de ragdoll (`ragdoll.js`, fase `getup`) houdt de speler al vast zolang hij niet overeind is (`Player.update` keert terug zolang `this.ragdoll` bestaat). Wat nog ontbreekt is de koppeling `moveLocked` -> invoer voor de modulaire mens buiten de ragdoll (voorbijgangers, medespelers) en een beeldcontrole.

**Gebaren en one-shots in cutscenes (vervolg).**
- Een gebaar (wave, cheer, point, clap) is een bovenlijfactie met lease: het speelt één keer (`dur` van de pose-clip) en valt dan terug naar idle of talk. Probleem uit #1515 (Tessa blijft zwaaien): de cue zet de laag zonder einde. Regel: elke cue met een gebaar krijgt een `dur`; na `dur` roept de host `releaseUpper`. Een scène-audit (`cutscenes_anim_audit.mjs`) moet cues zonder einde vangen.
- Een wissel zonder overgang in een cutscene is alleen toegestaan op de harde knip bij het begin en einde van de scène (`cutscene` -> `idle`, 0,3 s blend).
- Netwerk: alleen state-id, snelheid, richting en genormaliseerde tijd (4 bytes) en het bovenlijf-id gaan over; een gast leidt de blend zelf af (`applyRemoteAnimState`).

## 2. Deurpunten en instapmodel per voertuigtype (#1533)

Doel: niemand stapt "magisch" in vanaf afstand; de persoon loopt naar een deur, de deur gaat open, hij stapt in, de deur gaat dicht. Het voertuig rijdt pas weg als de deur dicht is of de passagier valt eruit.

**Wat er al is.** `vehicle/enter.js` (afstandscheck), `vehicledoors.js` en `vehicledoors3d.js` (deurdefinities per model, een rig die deuren echt laat draaien, losse deuren bij schade), `seating3d.js` (stoelen en `instapStoel`: de deur waar de instapper staat), de enter/exit-toestanden in de statemachine (0,8 s) en `vehicledoors3d.vraagVoorAnim` (de deurvraag uit de animatie).

**Deurpunten per model** (data, bij de deurdefinities in `vehicledoors.js`):
- `door`: scharnierpunt, openingshoek en zwaairichting (bestaat al als `soort`, `side`, `x`, `y0`, `h`, `w`).
- `approach`: een punt op de grond 0,6 m buiten de deur, loopdoel van de instapper.
- `seat`: de zitpositie (bestaat: `vehicleSeatAt`).
- `handle`: de plek van de klink, doel van de hand-IK (de bestaande `modularReach`).

**Toestanden van de instapketen** (nieuwe one-shots, achter elkaar met vaste blend 0,15 tot 0,25 s):
`naderen` (lopen naar `approach`) -> `deur-open` -> `instappen` -> `zitten` -> `deur-dicht`; uitstappen omgekeerd: `deur-open` -> `uitstappen` -> `deur-dicht` (of open laten).
Afbreken: als het voertuig gaat rijden voordat `deur-dicht` klaar is, gaat de passagier naar `vastgrijpen` (kort, 0,3 s) of valt hij eruit (bij hoge snelheid, zonder blijvend letsel: een val als het flauwvallen elders); nooit klippen of in de lucht hangen. De bestuurder kan pas optrekken als zijn eigen deur dicht is.

**Per voertuigtype** (eerst auto's en de speler, dan NPC's en cutscenes, dan de rest):
| type | deuren | beweging |
| --- | --- | --- |
| auto, taxi, bestelwagen | links/rechts voor, achter | naderen, deur open, instappen, deur dicht |
| bus, tram, trein | dubbele schuifdeuren, halte | naderen, instappen zonder deuranimatie van de speler (de deur is van de halte), zie `busstopai.js` |
| vrachtwagen, trekker | hoge cabinedeur met opstap | opklimmen (klimclip) in plaats van instappen |
| fiets, scooter | geen | opstappen (been over het zadel) |
| boot | geen | instappen vanaf de wal over de rand |
| helikopter, vliegtuig | cabinedeur of trap | eigen deur en trap per model |

**NPC's en cutscenes.** Dezelfde keten, aangestuurd door de regisseur: een cutscene gebruikt de echte deuranimatie en geen teleport. Auto's in de wereld wachten op een zichtbaar instappende NPC (`trafficstuck.js` krijgt een `wacht`-vlag zolang `enter`/`exit` loopt).

**Samen spelen.** De deur, de fase en de zitplaats horen bij het voertuig van de host. Een EXTRA-bericht (nieuwe tag in `coopextra.js`; een oudere gast slaat hem over) met `{ voertuig, deur, fase, stoel }` zodat elke speler iemand ziet instappen; de plek en de fase van wie instapt bepaalt de host. Beloning en voortgang blijven per speler (#429). Als de instapper wegvalt midden in de keten ruimt de host hem op naar de stoel of de stoep. Test: een pure coöptest op berichten en fases, en een testbankstap met twee spelers.

**Test.** Een pure test op de toestanden en onderbrekingen (naderen -> ... -> zitten; afbreken bij wegrijden), en een geometrietest per voertuig dat het lichaam in elke fase buiten de carrosserie blijft (zoals `taxipassagier_test.mjs` voor de zitplek).

**Stand (13-12).** Gedaan: `game/js/instapketen.js` (puur: soort per voertuig, `instapPunten` met approach, deur en klink, de fasen, `onderbreking` en `kanOptrekken`, het bericht `MISC_INSTAP` = 20), de keten in `seating3d.js` (deur-open en deur-dicht als fasen, opstap voor vrachtwagen en trekker) voor speler en Tessa, de gast die de deur van de instapper open houdt (`coopentities3d.js`), `scripts/instapketen_test.mjs` en `scripts/cutscenes_instap_audit.mjs`. Nog niet: het lichaam van een medespeler dat naar de deur loopt bij de gast (alleen de deur gaat open), `kanOptrekken` in de voertuigfysica (pakket 11), NPC-chauffeurs die zichtbaar instappen, het wachten van het verkeer, de opening-cutscene (Tessa en Tammo verdwijnen in de Escapade), en alles in beeld.

## 3. Volgorde van het vervolg

1. Beweging vasthouden bij `moveLocked` voor alle mensen (voorbijganger, medespeler) en de cue-einden van gebaren (#1520).
2. Deurpunten (`approach`, `handle`) als data voor auto en taxi; de keten naderen tot deur-dicht voor de speler (#1533).
3. Afbreekregels bij wegrijden; NPC's en bus/taxi-gedrag; cutscene-integratie.
4. EXTRA-bericht met deur en fase; coöptest en testbank.
5. Overige voertuigtypes (trekker, fiets, boot, helikopter, vliegtuig, trein).
