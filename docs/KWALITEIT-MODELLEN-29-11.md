# Kwaliteit van modellen dichtbij (29-11)

Eigenaarsmeldingen van 29-11: "de passagiers in de trein zijn niet echte mensen", "bepaalde dieren zijn veel te low poly" en
"op de Grote Markt staan random dingen die veel te low poly zijn". Dit doc legt de norm vast, de stand voor en na, en wat nog openstaat.
De norm staat als getallen in `game/js/modelquality.js`; de test is `node scripts/modelquality_test.mjs` (dieren, props, merknamen) en
`node scripts/trainpassengers_test.mjs` (reizigers); de dierenmeting is `node scripts/animal_quality_audit.mjs`.

## Norm

- Dieren dichtbij (< 15 m): groot vee en wild (koe, paard, ezel, alpaca, ree, wolf, vos, varken, hond, schaap) minstens 1500 driehoeken met
  kop, oren, ogen, poten met hoeven en een herkenbaar silhouet; middelgrote dieren en vogels minstens 700; kleine 400.
  LOD's voor verder weg: hoog < 15 m, medium 15 tot 60 m, laag vanaf 60 m (een kudde ver weg is het laagste niveau, ca. 860 driehoeken per koe).
- Props dichtbij: kraam 500, stoel 250, tafel 200, parasol 200, bank 200, fietsenrek 200, afvalbak 180 driehoeken, in een gedeelde geometrie per soort.
- Reizigers: echte modulaire mensen (modularpeople.js), gebakken pose op het lichtste niveau (ca. 1500 driehoeken), een draw call per wagen.

## Dieren (driehoeken dichtbij, voor en na)

| Dier | Voor | Na | Bron | Oordeel |
|---|---|---|---|---|
| koe (weide) | 1452 | 2450 | Quaternius Cow, zwartbont herkleurd | goed |
| paard (weide) | 1180 | 2182 | Quaternius Horse en White Horse; pony = paard op 0,72 | goed |
| ezel, alpaca, ree, vos, wolf | 1850 tot 2100 | ongewijzigd | Quaternius (23-11) | goed |
| haas, zeehond, gans, eend, zwaan, reiger, meeuw, kat | 700 tot 2330 | ongewijzigd | eigen bouw | voldoende voor hun grootte |
| duif | 750 | ongewijzigd | pigeonmodel.js | goed |
| schaap | 944 | ongewijzigd | eigen bouw | onder de norm (schuld) |
| hond (NPC's) | 756 | ongewijzigd | eigen bouw | onder de norm (schuld) |
| varken | 562 | ongewijzigd | Quaternius Farm Pig | onder de norm (schuld) |

Koe en paard op de weide (countryside.js) komen uit het pakket zodra `game/models/dieren/koe.json`, `paard.json` en `paard_wit.json`
geladen zijn; tot dan de eigen bouw. De eigen koe- en paardbouw blijft voor het politiepaard, de melkminigame, het erf en de cutscenes
(botten en zitposities hangen eraan). Schuld: schaap (het pakket heeft alleen een schaap van 610 driehoeken), hond (de leiband hangt aan
de eigen bouw: Shiba Inu en Husky uit hetzelfde pakket zijn de kandidaat) en varken. `ANIMAL_DEBT` in modelquality.js mag alleen korter worden.

## Grote Markt (cityprops.js, marketprops.js)

| Prop | Voor | Na |
|---|---|---|
| terrasstoel | 56 | 376 |
| terrastafel | 106 | 266 |
| parasol | 74 | 242 |
| marktkraam | 616 (altijd groente) | 616 groente, 1120 kaas, 804 vis, 1684 bloemen |
| bank, afvalbak, fietsenrek | 380, 344, 300 tot 510 | ongewijzigd (voldeden al) |

Nog niet gedaan: standbeeld en fontein op de Grote Markt, kiosk (134), reclamezuil (176), bloembak (84), bolder (68), het terras van
specifieke zaken uit horecazaken.json en de overige plekken van de provincie. Het terrasstel en de waren gelden voor elke markt of elk
terras dat cityprops.js tekent.

## Treinreizigers

`treininterieur.js` tekende reizigers als blokken (romp, hoofd, benen); nu gebakken modulaire mensen (zittend: `UAL_Sitting_Idle_Loop`,
staand: `Idle`), 8 looks (man en vrouw, vier uiterlijken), samengevoegd tot een geometrie per wagen. Het aantal volgt het uur
(`paxFillAt` in treinlayout.js): hoogstens 7 zittende en 2 staande per wagen in de spits, 5 en 0 of 1 daarbuiten (de kaartjescontrole van de
conducteur heeft vijf reizigers nodig). Alleen de wagens bij de speler zijn gebouwd. Het terugvalpad op het perron zonder
perronvloeren (`stationlife3d.js`) gebruikt dezelfde mensen als instances. De wachtenden en in- en uitstappers op perrons zijn al
sinds 23-11 echte mensen (boarding3d.js).

## Beelden

Voor en na zijn in headless Chrome gemaakt met standalone pagina's (`.scr/kwaliteit-modellen/`, niet in git). Samen spelen: alles is
lokaal beeld, afgeleid van het zaad van de trein, de kalender en de kaart; geen netwerkbericht.
