# Voertuigen kopen en huren, het loket en de gevelborden (29-11)

Meldingen van de eigenaar: "ik kan geen voertuigen kopen bij de garages", "buiten kon je bij de garage niks kopen, binnen bij de balie kreeg je
ruitenwisservloeistof", "buiten zweeft het loket in Hoogkerk" en "je kunt nu niet farmen, want je kon geen trekker kopen of huren".
De test is `scripts/garage_kopen_test.mjs` (echte kaart, 44 controles, SKIP zonder `game/world`). Aanvulling op [VOERTUIGEN-AUDIT-29-11.md](<VOERTUIGEN-AUDIT-29-11.md>):
die audit vond alle 55 winkelvoertuigen "te koop bij Ome Harm", en dat klopt voor de lijst; de route naar de lijst was stuk.

## Oorzaken

1. **De balie van een landdealer opende de winkel niet.** `interiors.js gameShopOf` nam alleen stadswinkels (`!s.country`). Een dealer op het platteland
   (12 van de 15 Ome Harm-dealers, ook die van Hoogkerk, naast de boerderij) had wel een werkplaats met een balie, maar die verkocht het generieke
   product van een werkplaats (een fles ruitenvloeistof, `interiorbuy.js`), niet de voertuigen. Buiten deed E niets: `markerHasInterior` was wel waar
   (zonder de `country`-regel), dus de buitenprompt ging uit zodra de deur "levend" was ("loop naar binnen").
2. **Een lege koppeling bleef voor altijd lege koppeling.** `buildingOfMarker` onthield ook "geen gebouw" (een pand waarvan de gevel nog niet getekend was). Een
   balie die toen werd gevraagd, bleef het hele spel generiek.
3. **Het gevelbord van elke landwinkel hing op de omhullende doos van het pand, niet op de muur** (`facilities.js countryFace` rekent met `boxOf`, de georiënteerde
   doos op de langste muur). Een pand met een uitsprong of een L-vorm heeft daar geen muur: bord en luifel hingen in de lucht, tot 14,7 m van een muur
   (Ome Harm Hoogkerk 6,7 m, Frituur Bedum 14,7 m; 29 van de 164 gevelborden).
4. **Garage Knalpot verkocht niets.** De garage (R in een voertuig: repareren, tunen) had geen koopfunctie; het bord naast de dealer deed vermoeden dat je er kon kopen.
5. **De trekker had geen huur bij de dealer** (alleen de boerderij zelf: Pauzemenu > Boerderij) en nergens stond waar je een trekker haalde.

## Reparaties

- `shopbind.js countryShopFits(type, plan)`: een landwinkel bindt aan het dichtstbijzijnde pand van het goede soort (auto en tuning: werkplaats; supermarkt, snackbar,
  kapper, kleding, fietsen, kiosk, tweedehands: de bijbehorende winkel). `interiors.js` gebruikt dezelfde regel voor `buildingOfMarker`, `gameShopOf`,
  `markerHasInterior` en `shopEntryAt`, dus deur, balie en buitenprompt zeggen hetzelfde: past het soort niet, dan blijft het buitenpunt de winkel.
- `buildingOfMarker` onthoudt alleen een treffer.
- `facilities.js footprintFace`: het bord op de echte muur (de muur het dichtst bij de weg, minstens 2,5 m, uit de uiteinden, normaal naar buiten); `countryDoor`
  gebruikt het. Gevolg: de deur van de winkel schuift mee, ook voor cafés.
- `garages.js`: elke Garage Knalpot krijgt een **loket** naast de rolpoort (`LOKET_BOXES`: romp op de grond, dak, vensterbank, raam, bord; alleen op een plek zonder
  gebouw of water). Te voet, E: "Voertuigen kopen", het menu van Ome Harm met alle voertuigen en het huren (`loketShop` -> `openShopFromInterior`).
  Het pompdak (Pomp & Poets) stond op één paal en staat nu op twee.
- `shops.js`: **trekker huren** bij elke dealer en elk loket (`hireSections`): €25 per speldag (24 minuten), vooruitbetaald, tot drie dagen vooruit; de trekker
  (Ommelander Trekker "Stuurse Henk") staat bij de deur, is niet van jou (niet in de save, niet in je collectie), telt wel als ontdekt voor de garage (`stockKey`),
  gaat weg als de dag om is (een minuut ervoor een melding; zit je erin, dan pas als je uitstapt), kapot betekent einde zonder verder verlies, "terugbrengen"
  bij de dealer beëindigt de huur. Een opgeslagen spel laden beëindigt de huur. Het dealermenu heeft de regel "Boeren zonder eigen trekker" met alle routes.

## Routes naar een trekker (nooit een softlock)

| Route | Kosten | Waar |
|---|---|---|
| Kopen | €1.500 | Ome Harm (15 dealers) of het loket van elke Garage Knalpot |
| Een dag huren | €25 | idem |
| Boerderij: machine per speldag | vanaf €60 (Wierdetrekker W60, niveau 1 van Landbouw: altijd open) | Pauzemenu > Boerderij > Machines |
| Loonwerker (De Ploegschaar) | per hectare | Pauzemenu > Boerderij > Loonwerker |
| Bijbaan Eigen boerderij | machine inbegrepen | start bij Hoogkerk |

De test controleert dat de eerste trekker op niveau 1 van Landbouw open is (`boerrang.js`), dat de loonwerker ploegwerk doet en dat huren en kopen binnen een beginnersbudget vallen.

## Samen spelen

De dealer, het loket en het huren zijn van wie het spel opende (een gast ziet "Alleen eigen spel", `winkelMagVoorGast`); een gast ziet het gehuurde of gekochte voertuig als gewoon
voertuig van de wereld. Huur en bezit zijn per speler (#429): wie het spel opende betaalt van zijn eigen geld.

## Niet gezien of niet opgelost

- Niets in beeld bekeken (geen screenshot van het loket of de borden): alleen geometrie op de echte kaart.
- De boerderij zelf (`boerderijui.js`, `percelen.js`) is niet aangeraakt (een andere agent werkt daar): een gekochte of gehuurde winkeltrekker is een gewoon voertuig en koppelt
  geen werktuig (dat doen alleen de machines van het machinepark van de boerderij). Voor veldwerk met werktuigen is de boerderijroute de bedoelde.
- Zeven stadswinkels delen hun pand met een andere winkel (de eerste wint bij de balie): bestaand gedrag, niet aangepast.
