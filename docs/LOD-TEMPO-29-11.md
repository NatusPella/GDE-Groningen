# Het goede detailniveau komt te laat op Ultra (29-11)

Melding van de eigenaar: "De LODing voelt nog niet passend, zeker niet op Ultra. Dan laadt hij best laat het goede detailniveau in."
Dit document legt vast wat er gemeten is, wat er is aangepast en wat niet in het echte spel is gemeten.

## Hoe gemeten

`node scripts/perf/lodlate_sim.mjs [--stress=1.6] [--machine=midden] [--seeds=2]` loopt een route van 5 minuten (lopen met bochten en
sprinten, stilstaan en rondkijken, rijden over straten, 60 s snelweg op ca. 30 m/s, twee sprongen) over een synthetische stad (een
gebouw per ca. 600 m²). De echte planner (`streamplanner.js`), de streamregels (`streambudget.js`, `tileready.js leadFor`) en de
ringregels (`lodstable.js`) draaien mee; de bouwkosten (0,7 tot 1,7 ms per gebouw), de wachttijd op shaders en texturen (80 tot 180 ms,
een paar procent koud: 500 ms) en de basisframetijd per stand zijn schattingen. De simulatie bewijst dus de REGELS (volgorde,
budgetten, ring, voorbouw), niet de milliseconden van een echte machine. `--stress=1.6` maakt gebouwen 1,6x duurder en de wachttijd
op shaders 1,8x langer; `--machine=midden` geeft elke stand 3 ms minder frameruimte.

Maten: het percentage frames waarin een gebouw binnen de detailstraal (en de beeldhoek) nog als grove verre kopie staat; de tijd van
binnenkomen in de detailstraal tot het goede niveau staat (p50, p95, max); het herstel na een sprong (95 % van de ring staat).

## Wat er aan de hand was

1. De voorbouw (gebouwen net buiten de ring alvast bouwen en hun shaders linken) stond uit zodra er ook maar een gebouw "wachtte",
   ook een gebouw dat al gebouwd was en alleen op zijn shaders wachtte. Bij snelheid wacht er altijd wel een: de voorbouw kwam dan
   niet meer aan de beurt en elk gebouw werd pas op de ringrand gebouwd, met de wachttijd van zijn shaders erachteraan. Dat is
   de "eerst grof, seconden later fijn" bij rijden. Nu houden alleen gebouwen zonder mesh de voorbouw tegen (alle standen).
2. Elke stand kreeg hetzelfde bouwbudget (planner-plafond 4 ms), dezelfde ringwachttijd (300 ms, 80 m/s) en dezelfde voorbouwmarge
   (30 m, vooruit alleen met een testvlag). Een snelle machine op Ultra liet zijn ruimte ongebruikt.
3. De bouwvolgorde kende alleen de rijrichting; bij stilstand en draaien was het afstand tot de speler, ook voor wat achter je ligt.

## Voor en na (simulatie, 2 seeds, snelle machine, bouwlast 1,6x)

| stand | grof in beeld voor | na | p95 tot goed voor | na | langste voor | na |
|---|---|---|---|---|---|---|
| Laag | 10,4 % | 0,7 % | 267 ms | 0 ms | 1450 ms | 167 ms |
| Midden | 13,4 % | 0,4 % | 300 ms | 0 ms | 1467 ms | 200 ms |
| Hoog | 15,4 % | 0,0 % | 317 ms | 0 ms | 1450 ms | 50 ms |
| Ultra | 15,4 % | 0,01 % | 317 ms | 0 ms | 1451 ms | 50 ms |

Zonder extra bouwlast (stress 1) was het vroeger al 0 % in gewone wandeling en rit; daar zit de winst in het herstel na een sprong
(sneltransport): Hoog 2025 naar 1361 ms, Ultra 2035 naar 1141 ms tot 95 % van de ring staat. Bij bouwlast 1,6 verandert het herstel na
een sprong niet (Ultra 2478 naar 2494 ms): daar bepalen de bouwkosten en de tegelrijen, niet de volgorde. Op een middenmachine
(3 ms minder frameruimte, bouwlast 1,6) blijft Ultra op 0,46 % grove frames (voor: 16 %). Het totale bouwwerk per frame groeit op
Ultra met 4 % (3,53 naar 3,69 ms gemiddeld); het hoogste enkele frame gaat in de simulatie van 14,0 naar 17,6 ms (de sprong).

## Wat er is aangepast

- `game/js/lodpace.js`: een tempoprofiel per stand. Laag en Midden blijven zoals voorheen. Hoog (1,5x) en Ultra (2x) tillen het
  plafond van de planner, alleen zolang de werktijd van de frames onder 11 ms blijft (lineair terug naar 1 bij 14 ms): een trage
  machine of een zwaar beeld krijgt niets extra, dus het gemiddelde blijft onder het budget van `scripts/perf/frame_budget.json`.
  Verder: kortere ringwachttijd en snellere groei, een ruimere voorbouwmarge, voorbouwen in de rijrichting naar snelheid (Hoog 60 m,
  Ultra 120 m, alleen bij ruime frames) en een snellere ped-fade.
- `streambudget.js noteStreamView`: de kijkrichting van de camera telt mee in de rang (tot 30 m Hoog, 45 m Ultra voorrang).
- `scene3d.js` (klein en gescheiden): bedrading van het profiel in de planner, de ring, de voorbouw, wegen en de ped-fade.

## Niet gemeten of aangepast

- Niets is in het echte spel gemeten: geen fps, geen GC, geen echte compiletijden. De drempels in `scripts/lodlate_sim_test.mjs`
  bewaken de regels, niet een machine. Een proefrit op Ultra door de eigenaar blijft nodig.
- (a) De detailstraal op Ultra is niet vergroot (170 m, hetzelfde als Hoog): dat kost met het kwadraat meshes en geheugen (#1039).
  De voorbouwmarge doet het werk van een grotere straal zonder te tekenen.
- (e), (f), (g): de crossfade loopt op afstand (geen tijdsduur), de opwarm en de texturelaadtijd staan niet in de simulatie en
  `prewarm3d.js`/`variantcatalog3d.js` zijn niet aangeraakt. De tegel-klaar-definitie (#1354) is niet gewijzigd.
- Na een sprong komt het goede niveau pas als de tegelrijen er zijn (in de simulatie ca. 1 s); dat is niet de bouwvolgorde.
