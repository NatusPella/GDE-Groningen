# F3v: tegenstanders buiten de geladen wereld

Onder #1460. Vervolg op F3r, die in Electron zag dat de racer van M14 (De dijk) op 2,4 km van een stilstaande speler 5 minuten
heen en weer reed over 50 m aan de rand van de geladen wereld, 6,35 km voor de sluis. Wie niets deed, verloor dus nooit.

## Oorzaak

De verkeers-AI kent alleen de wegen van de geladen tegels. F3n gaf een voertuig met een ver doel al een tussendoel over het wegennet
van de provincie (`traffic.js` farGoalVia), maar ook dat tussendoel moet op een geladen weg liggen. Aan de rand van wat er rond de
speler geladen is, hield de weg op en koos de AI per kruising de kant van het doel: heen en weer.

Bestond er al een pad buiten beeld? Nee: `pursuerpace.js` (F3l) is alleen het tempo van een achtervolger dicht bij je, de colonne
(F3r) zet een lid terug op het spoor achter zijn voorganger, en gewoon verkeer wordt ver weg opgeruimd of door de simulatieworker
gereden (alleen langs geladen wegen). Wat wel bestond en hergebruikt is: het wegennet van de provincie (`roadgraph.js`, het net van
de GPS) en `usableRoadPoint`/`attachToNearestRoad` om weer op een geladen weg te komen.

## Wat er veranderd is

| wat | waar |
|---|---|
| een voertuig met `aiOpts.offstage` en een doel gaat verder dan 400 m van iedere speler van de sessie van de verkeers-AI af en schuift op papier langs de weg van de GPS naar zijn doel: op 0,9 x zijn cruise, met remmen voor elke bocht (5 m/s² zijwaarts, minstens 6 m/s), optrekken 2,2 en remmen 4 m/s²; het laatste stuk van de weg naar het doel zelf recht erheen (tot 80 m) | `offstagerun.js` (nieuw), `traffic.js` updateTrafficAI |
| binnen 300 m van een speler weer op een geladen weg onder zijn plek (tot 25 m ernaast, een weg waar hij mag rijden), met zijn snelheid; is er nog geen geladen weg, dan blijft hij op papier | `traffic.js` offstageHost |
| een nieuw doel (de volgende routepost van een chase) geeft een nieuwe rit vanaf zijn plek | `offstagerun.js` offstageTick |
| op papier: geen botsing met andere voertuigen of gebouwen, geen watertoets | `vehicle.js` |
| elke vluchtauto en racer van een chase-stap krijgt `offstage` | `missions.js` spawnChaseVehicle |

De watertoets is in beeld gevonden: na de eerste fix viel de limo op papier na 214 s bij een brug in een niet geladen tegel in het
kanaal (de waterlaag van de provincie is er, de weg en de brug niet), lag in de prak, en de race telde hem niet meer.

Voertuigen worden pas binnen ongeveer 185 m getekend (`viewdist.js` DETAIL_DIST plus de hysterese van `scene3d.js`), dus het
wisselen op 300 en 400 m ziet niemand.

## Gemeten

Simulatie op de echte kaart (`GDE_PREBUILT_WORLD=<doorspeel-28-11>/desktop/build/game/world node scripts/aiopts_sim_test.mjs
--alleen=m14rond,m14`):

| run | racer bij de sluis | gemiddeld over de GPS (10,7 km) |
|---|---|---|
| alle tegels langs de weg geladen, AI rijdt het hele stuk (voor F3v) | 569 s | 18,8 m/s |
| alleen de tegels binnen 2,4 km van de start, speler doet niets (nieuw) | 619 s, 599 s op papier | 17,3 m/s |
| speler rijdt door (85% van zijn top) | speler 482 s, racer 608 s | |

In Electron (gestagede build met de wereld van doorspeel-28-11, `--no-sandbox --in-process-gpu`, eigen paginascript: sprong naar
M14, instappen, niets doen, tempo 4x): **De dijk mislukt na 599 s speltijd** ("Jelles deurwaarder was eerder bij de sluis"), de
racer 598 s op papier (cruise 22 op deze stand, 19,8 m/s op een rechte weg). Uittreksel: [m14-niets-electron.txt](m14-niets-electron.txt).

**Speler rijdt (spelbot, `--mode=missions --only=M14`): verloren.** De bot reed de 8,1 km hemelsbreed in 680 s tot 1,85 km voor de
sluis (gemiddeld ruim 9 m/s: rustig door de dorpen, en de laatste 100 s klem tegen een kade bij (22812, -13623), "De kade houdt je
tegen"); de limo was eerder. Dat zegt meer over de bot dan over de race: in de simulatie wint een speler die op 85% van zijn top
de AI-route rijdt ruim (482 tegen 608 s). Een mens moet over de GPS gemiddeld boven ongeveer 18 m/s blijven; dat is hetzelfde tempo
als de limo had toen hij het hele stuk over geladen tegels reed (569 s), dus de moeilijkheid is niet veranderd, alleen eindelijk
echt. Of dat voor een gewone speler te halen is, is niet in beeld bevestigd (zie hieronder).

## Vervolg: het elastiek (besluit coördinator)

18 m/s gemiddeld over de GPS was te zwaar. `pursuerpace.js` rivalShare/rivalCruise, elk beeld in `missions.js` updateChaseRace op
`aiOpts.cruise` (dus in de AI en op papier). Voorsprong = jouw afstand tot de finish min de zijne (de voorste meespeler telt).

| stand | voor of tot `back` achter | ver achter (2 x `back`) | back |
|---|---|---|---|
| Ontspannen | 0,48 x cruise | 1,0 | 200 m |
| Normaal | 0,55 | 1,05 | 150 m |
| Uitdagend | 0,65 | 1,12 | 100 m |

Wie niets doet (gemiddeld onder 3 m/s, tijdconstante 4 s) krijgt geen elastiek: volle cruise, bij de sluis na 619 s, ruim voor de
stilstand-stop van een opdracht. Het besluit noemde ~0,75: de verkeers-AI houdt op de dijk zijn cruise (22 m/s) vrijwel vast, en met
0,75 reed de limo 15,5 m/s gemiddeld en verloor een speler met 13,4 m/s. 0,55 is ongeveer 12 m/s.

Gemeten op de echte kaart (Normaal, speler langs de GPS zoals de spelbot, `aiopts_sim_test.mjs`):

| speler (top) | speler gemiddeld | speler | limo | uitslag |
|---|---|---|---|---|
| doet niets | - | - | 619 s | verloren |
| 12 m/s | 10,9 m/s | 985 s | 952 s | verloren |
| 13 m/s | 11,8 m/s | 907 s | 914 s | gewonnen |
| 14 m/s | 12,7 m/s | 842 s | 851 s | gewonnen |
| 15,5 m/s | 14,1 m/s | 762 s | 773 s | gewonnen |

De marge is klein (7 tot 11 s): wie sneller is dan het voor-tempo komt erlangs, en de limo blijft dan rond `back` m achter je
hangen. Dat is de bedoeling (spannend tot de sluis); een grotere `back` geeft een ruimere marge.

Spelbot met het elastiek (`--mode=missions --only=M14`, Electron): de bot lag na 556 s chase op 1,85 km van de sluis nog in de race
(de limo was er nog niet), maar reed toen, net als in de eerste run, vast tegen **de kade bij (22813, -13624)** ("De kade houdt je
tegen"), en na 100 s duwen viel de auto erin ("Plons! Je auto zinkt"). Uitslag dus niet gezien. Die plek ligt op de route van de bot,
ca. 350 m naast de GPS-lijn van de simulatie; niet uitgezocht of het de botroute of de kaart is.

## Samen spelen

De race hoort bij wie het spel opende (de host rijdt de AI). "Ver weg" en "dichtbij" tellen vanaf de dichtstbijzijnde speler van de
hele sessie (`elkeSpeler`), dus een gast die bij de limo is ziet hem gewoon rijden en niemand ziet hem verdwijnen. Gasten zien de limo
via de snapshot (alleen x, y en hoek; op papier verandert daar niets). Met gasten is de dijkrace een wedstrijd tegen elkaar
(`coopwedstrijdbaan.js`, ongewijzigd); daar staat de limo stil. Wie wegvalt of later aansluit: de limo rijdt door op papier en komt
op een geladen weg zodra iemand binnen 300 m is. Test: pure test `offstagerun_test.mjs`; geen coöptest (het gedrag hangt alleen af
van de afstand tot de dichtstbijzijnde speler).

## Nog niet bekeken

- M14 gewonnen in Electron: niet gezien (de spelbot verloor, zie boven). Voorstel aan de coördinator: een mens of een snellere
  rijder (spelbot in de chase op 30+ m/s buiten de dorpen) laten proberen; is het te zwaar, dan de cruise van de limo (24) omlaag
  of een rubber-band zoals de achtervolger (`pursuerpace.js`), niet het papier sneller of trager dan de AI.

- De andere chases (M07 tankwagen, de Escapade naar de trein, de trekker-limo van H18): die falen al op 380 m afstand (escape), dus
  op papier komen ze niet; wel met `offstage`, voor als die grens ooit groter wordt.
- Races van `racers.js` (de ringrace, de KEI-race) rijden hun eigen middenlijn zonder wegennet en hebben dit probleem niet; niet in
  beeld gecontroleerd buiten de geladen tegels.
- De colonne (M23) heeft al zijn eigen terugzetten (F3r); geen `offstage` gegeven, want haar doel is jouw spoor en niet een vast punt.
- Het moment dat de limo op 300 m weer op de weg komt (bv. als je hem inhaalt) is niet in beeld gezien, alleen in de pure test.
