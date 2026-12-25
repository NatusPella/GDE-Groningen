# Voertuigaudit 28-11

Wens van de eigenaar (28-11): "De voertuigen moeten ook beter": uiterlijk en detail, binnenkant en bestuurders, meer soorten en variatie.
Aanpak: nu een audit met beelden en veilige fixes mee in 0.67.0, grote upgrades daarna. Hierbij kwam #1410 (geparkeerde auto's poppen in
beeld, het gedetailleerde LOD komt te laat). Dit document is de bevindingenlijst, de stand van de reparaties en het plan.

## Hoe er gemeten is

- `node scripts/voertuigen_contactvel.mjs <blad,blad,...>` (pagina `scripts/voertuigen_contactvel.page.html`) bouwt per cel een voertuig met de
  echte bouwers (`buildVehicleMesh`), zet er modulaire mensen in met `placeSeated` (de zitplaatsen van het spel), opent deuren met
  `syncVehicleDoors`, zet het LOD vast met `zetLodAfstand` (niveau 0, 1 op 70 m, 2 op 170 m), tekent de wielen via `wheelinstances3d.js` en
  zet de cabine en het stuur zoals het spel per frame (`syncCabins`, `syncAutoStuur`). Eén blad is 1920x1080 met 4x3 cellen; er zijn 40 bladen
  (uitvoer in `.scr/voertuigen-28-11/`, niet in git; de voor/na-bladen staan in `docs/beeld-28-11/voertuigen/`).
- Dit draait in headless Chrome (zoals `docs/beeld-24-11/voertuigen/pagina.html`), niet in Electron en niet in het spel: geen wereld, geen
  weerlicht, geen koplampen- en rookeffecten van `scene3d.js`. De Electron-slots werden door andere agents gebruikt en de schijf is krap
  (67 GB vrij), en de bouwers en de keten zijn dezelfde als in het spel.
- Gezien: auto's, bestelbussen, ambulance, foodtruck, vrachtwagen en tankwagen, trekkers, quad, maaidorser, laadmachine, bus en midibus, alle
  fiets-, step- en motortypen, alle boottypen, helikopter, vliegtuig, trein (stoptrein en intercity); van voren, achter, opzij en schuin; dicht
  en op LOD-afstand; bestuurder en passagiers; deuren open en uit de stoel; nacht (alleen de belichting van het contactvel); deuken en wrak;
  wielen van dichtbij.

## Bevindingen

Status: **R** gerepareerd (in deze branch), **O** open (staat als issue), **G** geen fout (bevestigd goed).

| # | Voertuig | Bevinding | Ernst | Status |
|---|---|---|---|---|
| 1 | Hybride auto's (hatch, sedan, wagon, suv, sport, taxi, politie) | De kentekenplaat is een grijs blok, voor en achter; onze eigen auto's en bussen hebben een gele plaat. Valt op van achter en bij elk wrak. | midden | R: geel (achter altijd; voor bij sedan, hatch en taxi) |
| 2 | Alle voertuigen met LOD | Op niveau 1 (vanaf 42 m) is het wiel een zwarte schijf: de velg springt er bij de wissel in. | midden | R: lichte velgschijf op beide zijden (+16 driehoeken per wiel) |
| 3 | Alle auto's, dichtbij | Banden en velgen aanwezig en rond op alle 12 wielbeelden (#1340 houdt). Bevestiging, geen fout. | n.v.t. | G |
| 4 | Bestelbus, ambulance, stationwagen op LOD 1 | De vereenvoudiging vervormt: de neus en het wiel van de bestelbus zijn uitgehold, de ambulance heeft een roze veeg, de stationwagen een vlekkerige flank. | midden | O |
| 5 | Alle auto's op LOD 2 | Het silhouet is een blok met zwarte wielplaten die buiten de vorm uitsteken (vanaf 90 m, gezien op 170 m). Lage ernst. | laag | O |
| 6 | Sportmotor | De rijder snijdt door tank en kuip: een grote gele doos voor de borst, de armen erdoor, het stuur is verborgen. De naked en de oude motor zijn beter. | midden | O |
| 7 | Vliegtuig "Kist Kees" | 264 driehoeken: een doos als romp, een zwevende donkere wig als kap, een dunne zwarte propellerstreep. Valt uit de toon naast de helikopter (2.878). | midden | O |
| 8 | Elektrische auto en tokkie-auto | Oudere bouwer: doosvormig en kaal naast de Quaternius-auto's. | laag | O |
| 9 | Sedan en taxi, cabine | In het zicht uit de stoel staat het stuur achter een instrumentenkap van het dashboard; de handen houden iets dat je niet ziet. De andere auto's tonen het stuur goed. | midden | O |
| 10 | Bus en midibus, achterkant | Een kaal grijs vlak met twee lampen: geen ruit, geen nummer, geen motorklep. | laag | O |
| 11 | Taxi | Gele plaat op een gele auto: weinig contrast. | laag | O |
| 12 | Quad | De koplampen zijn grote witte bollen. | laag | O |
| 13 | Foodtruck | De steun van het luifelscherm steekt schuin voor de neus uit. | laag | O |
| 14 | Kajak, rondvaart | Een tweede opvarende zit op een eenpersoonskajak (passagiersstoel "achter"); op de rondvaart zitten de passagiers alleen als het spel ze plaatst. Niet beoordeeld in het spel. | laag | O |
| 15 | Hybride auto's, deuren open | De opening toont het eenvoudige of echte interieur, geen zwart vlak. Het zwarte deurgat van een eerdere Escapade-screenshot is hier niet terug te zien (de stencilopening van `vehicledoors3d.js` is niet in beeld gebracht). | n.v.t. | G (niet reproduceerbaar zonder het spel) |
| 16 | Alle auto's met bestuurder | Hoofd onder het dak, handen aan het stuur, voeten op de vloer: `seat_audit` groen en op de beelden zichtbaar. Bijrijder en achterbank idem. Nummer 9 is de uitzondering. | n.v.t. | G |
| 17 | Fietsen en scooters | Alle twaalf fietstypen, stepen en brom- en motorfietsen hebben twee wielen, een rijder met de handen aan het stuur en een frame met kettingkast en spatborden. | n.v.t. | G |
| 18 | Kentekens en merken | Geen echte kentekens (streepjes in plaats van tekens, `vehiclelook.js` heeft een lijst verboden woorden); geen echte merklogo's of namen in de modellen en teksten (Fjord Escapade, Us Mem Vet, Tam & Tes, Ambulance, 112). Alleen codecommentaar noemt een echte vervoerder voor de kleuren van de bus. | n.v.t. | G |
| 19 | Nacht | In het contactvel hebben de auto's wel koplampblokken en achterlichten; de lichtbundels, het gloeien en de verlichting van de ruimte komen uit `scene3d.js` en zijn niet gezien. | n.v.t. | niet bekeken |
| 20 | Schade | Deuken (spitse scherven op witte lak) en wrakken (zwart, zonder ruiten) werken op alle typen; brand en rook zijn deeltjes in `scene3d.js`: niet gezien. | laag | G (brand niet bekeken) |

Aantallen: 20 punten; 2 gerepareerd (1, 2), 11 open (4 tot en met 14, met een issue of in het plan), 6 bevestigd goed, 1 niet bekeken. Daarnaast de reparaties voor #1410 (zie onder).

## Wat gerepareerd is

1. **Kentekenplaten van de hybride auto's** (`models3d_vehicles.js` `hybridBody`): de platen van het Quaternius-model (rol "grijs", een blok van vier
   driehoeken) krijgen de plaatkleur. Alleen smalle blokken (minder dan 41% van de halve breedte) aan het uiteinde van de auto; voor alleen
   bij sedan, hatch en taxi (bij SUV, sport en politie is het grijs daar een bumperlip of luchtinlaat). De Escapade houdt zijn eigen plaat.
2. **Velg op LOD 1** (`vehiclelod3d.js` `eenvoudigWiel`): een achthoekige lichte schijf op beide zijden van het wiel.
3. **#1410, geparkeerde auto's** (zie onder).
4. Tests: `scripts/voertuigen_audit_test.mjs` (gedrag: gele plaat in de gebouwde romp, velg in de LOD 1-geometrie, zetstraal, bouwvolgorde en
   vooruitbouwpunt).

Voor/na: `docs/beeld-28-11/voertuigen/voor-auto-achter.png` tegen `na-auto-achter.png` (platen) en `voor-lod-a.png` tegen `na-lod-a.png` (velgen en platen op niveau 0 en 1).

## #1410: pop-in van geparkeerde auto's en late LOD's

**Gemeten** (door de code en de beelden; de Electron-meting met `scripts/qa/popin.mjs` is niet gedraaid, zie "Niet gezien"):

- `scene3d.js` tekent de geparkeerde auto's binnen de detailring (`viewdist.js`: laag 140 m, middel 160, hoog 170, als vierkant, zwak 100), maar
  `parkedcars.js` zette ze alleen binnen een cirkel van 135 m (wegzetten op 165 m). Op Hoog verschenen de auto's tussen 135 en 170 m dus
  in beeld, in de hoeken van het vierkant nog verder. Dit is de hoofdoorzaak van "geparkeerde auto's poppen in beeld".
- De auto's van een blok van 64 m worden samen gebakken (`parked3d.js`, 0,9 ms per frame) in de volgorde waarin de blokken ontstonden, niet
  van dichtbij naar ver. Een nieuw model kostte één prototype per frame.
- Geparkeerde auto's hebben geen LOD (ze zijn gebakken op niveau 0). Rijdende voertuigen wisselen van niveau op 35 en 90 m (soort `vehicle`),
  geschaald met de stand: op Laag staat het volle niveau pas binnen 21 m, op Middel 28 m, Vlot 31 m. De wissel zelf kost niets
  (alle niveaus staan klaar); wat "te laat" voelt is dat het volle niveau (velg, cabine, losse delen) zo dichtbij begint.
- De cabine heeft eigen afstanden (`cabin3d.js` 14, 38, 64 m, met een bouwbudget van 3 per frame).

**Gerepareerd**:

- Zetstraal volgt de detailring: `setParkedRadius(DRAW_DIST)` (zetstraal = ring + 12 m, ondergrens de oude 135 m; wegzetten 30 m daarbuiten).
  Op Hoog is dat 182 m. Kosten: meer slapende auto's in de sim (Hoog: ca. 1,8x), de bakstap blijft beperkt tot wat getekend wordt.
- Vooruitbouw: wie rijdt krijgt een extra focuspunt in de rijrichting (`vooruitFocus`, de kijktijd van `tileready.js` `leadFor`: 4 s,
  maximaal 200 m, alleen vanaf 12 m vooruit; achteruit kijkt achteruit; in een filmpje niet).
- Bakvolgorde en budget: de dichtstbijzijnde blokken eerst; met meer dan twee openstaande blokken groeit het budget tot 2x (1,8 ms), alleen zolang er iets openstaat.
- Het volle LOD-niveau begint 20% eerder: soort `vehicle` van 35/90 m naar 42/100 m (`lodregistry.js`). Sinds #1548 is dat 50/105 m, en de schermfactor komt voor voertuigen niet onder 1 (`schermMin`).

**Open voor #1410**: meten in het spel met `popin.mjs` (voor/na op dezelfde route); een snelheidsafhankelijke LOD-wissel
(schalen van de grenzen met de snelheid en de kijkhoek) en een zachte overgang (fade) voor geparkeerde auto's; het voorverwarmen van de
modellen per soort voor ze de eerste keer spawnen; en het geparkeerde-auto-LOD (nu alles op niveau 0 binnen de ring, ca. 6.000 driehoeken
per auto).

**Samen spelen**: de plekken zijn per tegel deterministisch (hetzelfde voor host en gast); alleen het tekenen en wanneer een lokale sim een
plek vult hangt van de eigen stand en snelheid af, zoals al het geval was. Een gast die rijdt bouwt zijn eigen straat vooruit.

## Plan voor de grote upgrades (geordend)

Eigenaar: meer polygonen dan eerst gebruikt maakt de modellen "flink beter"; de CC0-modellen van Quaternius (en Kenney) zijn het
referentieniveau. Beschikbaar volgens de zoekronde (alleen gelezen, niets gedownload): het [Cars Pack en de Cars Bundle van Quaternius](https://quaternius.com/packs/cars.html) (al gebruikt: sedan, hatch, SUV, sport, taxi, politie), losse CC0-vrachtwagens, pickup en pantserwagen op [Poly Pizza](https://poly.pizza/m/qn4grQgHm8) en [Kenney, Quaternius en Kay Lousberg via Cinevva](https://app.cinevva.com/game-assets/free-3d-vehicle-models). Een Quaternius-motor, -boot of -trekker is niet gevonden; die blijven eigen bouw met de stijl van de pakketten (afgeronde vlakken, geometrie in plaats van textuur). Elke bron krijgt een regel in `docs/MODEL-LICENTIES.md`.

| Volgorde | Upgrade | Omvang | Opmerking |
|---|---|---|---|
| 1 | LOD 1 van bestelbus, ambulance en stationwagen herbouwen (eigen eenvoudige romp zoals de bus) | S | bevinding 4, lage kans op nieuwe fouten |
| 2 | Cabine van sedan en taxi: stuur vrij van de dashboardkap | S | bevinding 9, `cabin3d.js` indeling |
| 3 | Sportmotor: kuip en tank afstemmen op de rijder (verlagen, stuurclip-ons zichtbaar) | S | bevinding 6 |
| 4 | Vliegtuig (Kist Kees) opnieuw bouwen: afgeronde romp, vleugelprofiel, ruiten, propeller met schijf (ca. 1.500 driehoeken) | M | bevinding 7 |
| 5 | Elektrische auto en tokkie-auto op de Quaternius-romp ("hybride") met eigen kleur- en kenmerkenset | M | bevinding 8, Quaternius Cars Pack heeft er nog niet in gebruikte modellen |
| 6 | Meer soorten auto: pickup (Quaternius, CC0), stationwagen met dakbox, kleine bestelbus (Poly Pizza), pantserwagen vervangen | M | nieuwe `qcars`-sleutels, deurdata en zitplaatsen per soort, registerregel |
| 7 | Motoren en bromfietsen: toermotor, enduro, scooter met koffer, bakbrommer | M | nu 3 motoren, 1 snor en 1 scooter |
| 8 | Boten: watertaxi, motorboot met kajuit, sleepboot-klein, visserskotter, kanaalpont; supboard met roeier is er al, waterfiets ook | M | een bouwer per kind in `vehicle_boat.js` |
| 9 | Bus en midibus: achterkant met ruit, motorklep en nummer; interieur met meer variatie | S | bevinding 10 |
| 10 | Trekker en aanhangers: oplegger, kiepwagen, hooiwagen, mesttank, bijpassende koppeling | L | nu alleen de limo-aanhanger en de vettruck; boerenwerk (#415) gebruikt ze |
| 11 | Bakkiestunt-varianten en hulpdiensten: brandweer, ambulance in twee maten, takelwagen | L | missiegebonden |
| 12 | Kleur- en slijtagevariatie per voertuig (lak, roest, vuil, stickers) via `vehiclelook.js`, deterministisch per id | M | geen nieuwe modellen, grote winst per euro |
| 13 | Geparkeerde auto's met LOD en zachte overgang | M | uit #1410 |
| 14 | Snelheidsafhankelijke LOD-wissel | S | uit #1410 |

Elk stuk krijgt een regel voor Samen spelen voordat het af is: voertuigen zijn voor iedereen gelijk (van wie het spel opende, een gast
ziet dezelfde bouw via het snapshot), geen nieuw netwerkgedrag.

## Niet gezien

- Alles in het echte spel (Electron): de pop-in van #1410 is niet gemeten, brand en rook, koplampen en nachtbelichting, de stencilopening van
  de portieren, het stuurwiel in beweging en de remlichten.
- De rondvaart met passagiers en de bus met reizigers (het contactvel zet er maximaal vier mensen in).
- LOD 1 en 2 van fietsen, boten en de trein (die gebruiken het centrale systeem met eigen afstanden).
- Het hele pakket is op de gebouwde bladen beoordeeld; de beelden staan in `.scr/voertuigen-28-11/` en zijn niet in git behalve de voor/na-bladen.
