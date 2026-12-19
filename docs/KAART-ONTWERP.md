# Kaartontwerp: fog of war, zoomniveaus en activiteitssoorten (playtest 19-12)

Naslag bij de spec `.specs-fire/standards/wereld.md` (kaart) en `ui-taal.md`. Wijkt dit document af van de code, dan is dit document de fout.
Beelden: [kaart-galerij.html](kaart-galerij.html).

## Het hoofdprincipe: minimalisme

**Weinig elementen, hoge informatiewaarde per element, een rustige basis, veel lucht. Alleen tonen wat bij de taak, de zoom en de
ontdekking hoort. Niet leger en niet voller.**

Elke regel hieronder volgt daaruit:

- **Rustige basis.** Drie tot vier tinten (land, water, wegen, mist), een dunne weghiërarchie, geen gebouwcontouren op de lage
  niveaus, geen grenzen behalve een subtiele provinciegrens op ontdekt land. Eén lettertype in hooguit drie maten (18, 14 en 12 px
  bij normale tekstgrootte, nooit onder 12), zonder gloed.
- **Harde budgetten per niveau.** Een vast maximum aan namen plus pictogrammen per scherm. De speler, zijn medespelers en het actieve
  doel tellen niet mee en staan er altijd.
- **Stapsgewijs tonen.** Het filter *Alleen belangrijk* staat standaard aan: winkels, horeca, garages en diensten komen pas als je
  inzoomt tot wijk.
- **Eén accentkleur per scherm:** het geel van de actieve missie. De rest staat in gedempte DS3-tinten.
- **Korte namen** (hooguit 22 tekens) en **geen getallen**, behalve de afstand tot je doel en een telling bij een groep van drie of meer.
- **Bruikbaar voor navigatie.** Wegen, water, je doel en de route blijven altijd leesbaar, ook in de mist.

## 1. Fog of war

### Wat de speler ziet

- Onontdekt land is donker en grauw: ontkleurd en vervaagd (`drawWaas`), met daarover de mistkleur (`FOG_TINT` 0,86). Geen namen,
  geen grenzen, geen pictogrammen. Alleen een paar oriëntatiepunten die niets verklappen (`pinBlijftInMist`: thuis, je doel, je
  medespelers) blijven staan.
- De rand is zacht: het masker wordt op lage resolutie geschilderd en met `blur(5px)` opgeschaald.
- De streek die je al overzag (de oude verkenning, `gde-verkenning-v1`) blijft half zichtbaar (`FOG_LEVEL.overzien`), zodat de vorm van
  de provincie te lezen is zonder dat je details krijgt.
- De minikaart toont hetzelfde masker (`minimapfog.js`, iets lichter: 0,72) en verbergt pins in de mist.

### Hoe het masker vult

Eén raster van 100 m over de provincie (`FOG_BOX`, 820 bij 920 cellen, één byte per cel in het geheugen). Het vult:

| Bron | Straal |
|---|---|
| Lopen | 160 m |
| Fiets | 190 m |
| Auto | 240 m |
| Trein | 260 m |
| Boot | 300 m |
| Vliegend | 750 m |
| Uitkijkpunt | 2.200 m |
| Streekkaart (tabakszaak, € 15) | 3.200 m |
| Doel van een snelreis | 260 m (alleen het doel, niet de route) |

Het masker tikt vier keer per seconde en pas na 30 m beweging; een onthulling raakt alleen het venster rond de speler.

### Opslag en migratie

- In de save als veld `kaart`: run-lengtes, varint, base64 (een lange rit is enkele kilobytes).
- Een oude save zonder veld krijgt een afgeleid masker: de bezochte buurten, de gebruikte uitkijkpunten, het huis en de laatste plek.
  Zijn de buurten nog niet geladen, dan volgt dat bij de eerste tik dat ze er zijn. Een kapot veld laadt nooit stuk: dan volgt dezelfde
  afleiding.
- Een masker op een ander raster wordt overgezet (elke geziene cel onthult de cellen op zijn midden).
- Instelling *Hele kaart tonen* (standaard uit). Een oude instelling met de mist uit wordt *Hele kaart tonen* aan.

### Samen spelen

Het masker is per speler en staat in zijn eigen save (ook in `GAST_VELDEN`). Delen is een eigen keuze: *Kaart delen met de groep* in
de legenda stuurt één bericht `kaartdeel` (versie 1, alleen de cellen). Ontvangers leggen er alleen bij. Zie
[COOP-GAST.md](COOP-GAST.md#de-ontdekte-kaart-en-kaart-delen-playtest-19-12).

## 2. Vijf zoomniveaus

Zoom 1 is de stad in beeld; de hele provincie is ongeveer 0,2. Bron: `game/js/maptiers.js`.

| Niveau | Vanaf zoom | Budget | Pictogrammen | Namen |
|---|---|---|---|---|
| Provincie | 0 | 12 | 5 | provincie, steden, streken, buurprovincies, water |
| Regio | 0,45 | 22 | 10 | steden, dorpen, streken, water |
| Stad en dorp | 1,0 | 32 | 14 | steden, dorpen, gehuchten, wijken |
| Wijk | 2,0 | 45 | 22 | dorpen, gehuchten, wijken, straten |
| Straat | 4,0 | 55 | 30 | gehuchten, wijken, straten |

- **Keuze binnen het budget:** kandidaten in volgorde van belang, zonder overlap (`selectElements`). Wat niet past, valt weg.
- **Overgang:** 200 ms tussen twee niveaus (`FADE_MS`, smoothstep).
- **Getallen:** een telling alleen bij drie of meer (`CLUSTER_MIN`); nooit tegels, coördinaten of schaal als losse cijfers. De schaalbalk
  en het kompas bleven.
- **Pictogrammen per niveau:** elke soort heeft een `minTier` (zie hieronder); met *Alleen belangrijk* aan begint een onbelangrijke soort
  pas bij wijk.

### Dichtheidstest: voor en na

`scripts/maptiers_test.mjs` bouwt een vast schermmodel (1920 bij 1080) op vier plekken uit de echte wereld-data en meet het aantal
elementen en de inktdekking (het deel van een raster van 8 px dat onder tekst of een pictogram valt). Grens: `INK_MAX` 4% tot en met
stad, 6% bij wijk en straat. *Oud* is de kaart van vóór deze ronde (alle grenzen, de oude labelregels).

| Plek | Provincie | Regio | Stad | Wijk | Straat |
|---|---|---|---|---|---|
| Groningen-centrum | 109 / 26,8% → 8 / 2,7% | 55 / 18,9% → 22 / 2,3% | 63 / 12,5% → 25 / 2,3% | 67 / 9,3% → 45 / 3,0% | 71 / 5,6% → 48 / 3,2% |
| Delfzijl | 92 / 23,3% → 9 / 2,3% | 26 / 13,8% → 13 / 1,7% | 41 / 11,5% → 21 / 2,3% | 55 / 10,1% → 45 / 3,0% | 47 / 5,9% → 45 / 2,8% |
| Stadskanaal | 55 / 14,1% → 4 / 1,8% | 17 / 9,4% → 5 / 1,4% | 21 / 5,4% → 6 / 1,3% | 43 / 5,1% → 33 / 2,7% | 28 / 1,7% → 32 / 2,1% |
| Lauwersoog | 61 / 16,0% → 7 / 1,9% | 10 / 7,1% → 5 / 1,3% | 6 / 6,7% → 3 / 1,2% | 17 / 7,2% → 14 / 1,4% | 7 / 3,6% → 7 / 0,3% |

Eén scherm wordt niet rustiger: Stadskanaal op straatniveau (2,1% tegen 1,7%), omdat daar nu straatnamen komen die er eerst niet
stonden. Het blijft onder de helft van de grens; de test staat dat toe. Opnieuw meten: `node scripts/maptiers_test.mjs --tabel`.

## 3. Activiteitssoorten

Elke soort heeft een **vorm**, een **kleur** en een **symbool** (Phosphor), zodat hij ook zonder kleur te herkennen is.
Bron: `game/js/activitytypes.js` en `activityshapes.js`.

| Soort | Vorm | Familie | Vanaf niveau | Belangrijk |
|---|---|---|---|---|
| Verhaal | ruit | verhaal (geel, het accent bij de actieve missie) | provincie | ja |
| Zijverhaal | open ruit | verhaal | stad | ja |
| Bijbaan | cirkel | werk | stad | ja |
| Minigame | zeshoek | vermaak | stad | nee |
| Wedstrijd | driehoek | vermaak | stad | nee |
| Winkel | vierkant | winkels | wijk | nee |
| Horeca | afgerond vierkant | winkels | straat | nee |
| Garage | achthoek | winkels | wijk | nee |
| Huis | huisje | thuis | provincie | ja |
| Dienst | schild | diensten | wijk | nee |
| Reispunt | capsule | reizen | regio | ja |
| Uitkijkpunt en vondst | ster | vermaak | regio | ja |
| Speler | pijl | (altijd) | provincie | altijd |
| Live bus | kleine capsule | reizen | wijk | nee |

- **Kleuren:** zeven families, gemengd uit DS3-tokens (geen eigen hex). De test eist een CIEDE2000-afstand van minstens 12 tussen
  families. Na een simulatie van protanopie, deuteranopie en tritanopie (Machado) mogen twee families dichter bij elkaar komen; dan
  draagt de vorm het verschil (elk paar vorm plus symbool is uniek) en blijft het accent van de actieve missie zichtbaar (ΔE minstens 8).
- **Actieve missie:** bovenop en pulserend, in het enige accent. **Gedaan of slapend:** gedimd (`DONE_ALPHA` 0,45).
- **Legenda en filters:** de groepen *Weergave* (Alleen belangrijk) en *Soorten* in de legenda van de kaart; de schakelaars gelden
  voor kaart en minikaart.

## 4. Prestaties

- Niets tekent als de kaart dicht is; de mistlaag is één canvas op lage resolutie, opnieuw opgebouwd hooguit één keer per seconde en
  alleen als het masker veranderde (`fogDirty`). De minikaart vult zijn mistdoek alleen als de speler een cel opschuift of het
  masker groeit; verder één `drawImage` per beeld.
- De save-codering wordt per stempel gecachet.
- `kaart_perf_test` en `kaart_perf_run_test` blijven groen.

## Afgewezen alternatieven

- **Buurtpolygonen als mist** (de oude aanpak): gaf harde, herkenbare grenzen in de mist, precies wat de playtest stoorde. Een raster
  met zachte rand toont geen grens.
- **Een tekenaanroep per cel:** te duur (een miljoen cellen). Het masker gaat als één beeld naar een klein canvas en wordt opgeschaald.
- **Eén gedeeld masker voor de groep:** botst met voortgang per speler (#429) en met wie later aansluit. Delen is een eigen keuze.
- **Vrije zoom zonder niveaus:** elke zoom een eigen set regels gaf precies de klacht (soms te veel, soms te weinig). Vijf vaste
  niveaus zijn te toetsen en te beschrijven.
- **Alleen kleur per soort:** niet kleurenblindveilig. Vorm plus symbool draagt de betekenis; kleur helpt alleen.
- **Grenzen van gemeenten en wijken op de kaart:** veel inkt, weinig betekenis voor een speler. Alleen de provinciegrens blijft, subtiel.

## Open en nog niet bekeken

- De weghiërarchie per niveau (`ROAD_TIERS`) geldt voor de vectorwegen van de stad (fiets- en voetpaden pas op straatniveau, behalve
  voor wie fietst of loopt); buiten de stad toont de provinciekaart ver uitgezoomd nog zijn eigen rasterbeeld. Gebouwcontouren staan
  er pas vanaf zoom 2,8 (wijk), zoals al in `mapstyle.js`.
- Nog niet in Electron bekeken: de donkerte en de rand van de mist, de overgang tussen niveaus, de vormen in de legenda, de minikaart
  met mist, de instelling *Hele kaart tonen* en de tijd van de eerste maskeropbouw bij het openen van de kaart.
