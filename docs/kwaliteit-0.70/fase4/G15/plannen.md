# G15: plannen voor de M-punten die niet in één ronde passen (kwaliteitsronde 0.70, #1460)

Squad G15 (verhaal, bijbanen, landbouw en bezit), branch `fase4-rest15`, stand 11-12 vanaf origin/main 155811219.
Wat gebouwd is staat in het eindcomment op #1460. Hieronder de punten uit `open-punten-11-12.md` sectie 1 (Verhaal, Bijbanen en loopbaan,
Landbouw en bezit) die een ontwerp of meer dan een paar uur vragen. Elk plan heeft een Samen-spelen-regel (per speler, #429).

## 1. Harm een regel geven, daarna "iedereen ontmoet" (S, TTS)
**Stand.** `scripts/personages_bereik_test.mjs`: 23 van de 24 personages zeggen in één spel iets tegen je (script.json, de losse regels van
M21 voor Hilly, de carbid-intro voor Roelf en Hilje, de rondvaartachtervolging voor Wiebe). Harm (wegwerker Ring Zuid) is alleen figurant.
**Hoe.** Eén ingesproken regel voor Harm, bij voorkeur in M14 (de race op de ringweg, oude H9) of als telefoontje na M14 (phonefeed `startCall`
telt via `noteSpoken`). Daarna faalt `personages_bereik_test` (verwacht `['harm']`): zet de verwachting op `[]` en voeg in `achievements.js`
`{ id: 'personages_alle', cat: 'sociaal', set: 'personages', goal: PERSONAGES_TOTAL }` toe, met de Steam-bestanden en tellers (zie commit sj_lijn).
**Samen spelen.** De verzameling is per speler; wat een gast in zijn eigen beeld hoort, telt voor hem.

## 2. Oogstfeest op de Hoeve (#1379) (M)
**Wat.** Een evenement na de eerste oogst van het jaar op een eigen erf: een avond op het erf met een kraam, de buren en een kleine opdracht.
**Hoe.** 1) Trigger in `boerderijlive.js` bij de eerste geslaagde `oogsten` per speldag-seizoen (`b.totaal` krijgt `oogstfeest: dag`); 2) een
`todaySpecial`-achtig item in de agenda (dorpsuitjes) op het eigen erf, met een prompt; 3) de opdracht: lever 500 kg van je eigen oogst aan de
kraam (bestaande `leverVracht`, prijs x1,5) of laat de buren een ritje op de trekker maken (bestaande werktuigen, geen nieuwe spraak);
4) beloning: een kledingstuk of erfdecor (geen geld bovenop, S1-norm). Pure test op trigger en eenmaligheid.
**Samen spelen.** Gezamenlijk (iedereen in de wereld kan naar het erf), beloning per speler; het feest hoort bij de boerderij van wie het spel
opende; een gast die later aansluit kan nog meedoen zolang de avond loopt.

## 3. Veldwerkcontracten voor buren (M)
**Wat.** Loonwerk op het perceel van een buurboer (verzonnen namen), via de bijbaankaart: ploeg of oogst zijn akker met je eigen machines.
**Hoe.** Een contract `{ buur, perceel, taak, loon, deadline }` in `contracten.js` naast de leveringscontracten; het perceel is een niet-eigen
perceel uit `percelen.js` (Wierdehoeve, Kleiplaats) dat tijdelijk als `werkOp` mag; `werkOpVeld` kent al werk per perceel en loon per strook
(G11), dus het loon kan via dezelfde strook-betaling. Prijs naar S1-norm (€1.500-2.500 per uur bij goed spel). Pure test: contract maken,
cellen werken, loon per strook, verlopen.
**Samen spelen.** De gastheer neemt het contract aan; gasten die meerijden krijgen hun strookloon (bestaande `betaalStrook`), voortgang per speler.

## 4. Reputatie: één bron en `priceFactor` in de wereld (M, ontwerpkeuze)
**Stand.** Vier meters: `S.rep` (snackvan), `goodwill.js` (sat, goodwill, loyal), `reputation.js` (fame, kind, buurt) en de goodwill in
`bezitnews.js`. `priceFactor` (reputation.js) wordt nergens gebruikt en geeft bij een goede naam een LAGERE prijs, wat op de omzet van je
wagen (snackvan.js `out.revenue = sold * mn.ticket * war.pr`) een straf zou zijn.
**Keuze voor de coördinator.** Of `priceFactor` is wat de speler als klant betaalt (winkels, garage: goede naam = korting), of hij wordt
omgedraaid en gaat op het kaartje van de wagen (goede naam = 5% duurder verkopen). Daarna: UI terug naar twee balken, Naam (fame + kind) en
Buurt; `goodwill.js` en de bezitnews-goodwill lezen uit dezelfde bron. Migratie: de oude sleutels blijven gelezen (gde-*).
**Samen spelen.** Reputatie is per speler (eigen opslag, `playerId`); een gast bouwt zijn eigen naam op.

## 5. Tuning, garage en boetes duurder en tuning met een doel (M)
**Stand.** `tuningplan.js` OPTIONS kosten €9-80 per onderdeel, alles samen ~€400 en volledig opvoeren €1.585; snelheidsboete €45
(`economy.js SPEED_FINE`). Met het S1-loon (€1.500-2.500 per uur) is dat minuten werk.
**Hoe.** 1) Prijzen x8-10 naar de S1-norm (een volledige opbouw ~2-4 uur werk), met `economie_sim` als bewijs; 2) tuning als eis: ringrace
en drift krijgen een klasse (bijv. "minstens motor 2") die in het menu staat, zodat opvoeren iets ontgrendelt; 3) boetes schalen met het
loonniveau (bijv. 2% van het geld, min €150), de factor van de moeilijkheid (`fineFactor`) blijft. Test: economie_bronnen, een pure test
op de klasse-eis.
**Samen spelen.** Tuning is per voertuig van de speler (eigen garage); een boete gaat van wie hem kreeg (coopnet bust al per speler).

## 6. Panden-plakje van #1139 (M, ontwerp)
**Wat.** Jelles panden per akte (de bureaucratische eindbaas): welke panden, wat ze doen en wanneer de speler ze overneemt.
**Hoe.** Eerst het ontwerp in `docs/verhaal/` (welke drie tot vijf panden, per akte één), dan per pand een `bezit`-record met eigenaar Jelle
en een overname via Land en bedrijf na de bijbehorende missie. Raakt verhaal en bezit; eerst akkoord van de coördinator op de lijst.
**Samen spelen.** Panden zijn per speler (Bezit, eigen opslag); de overname volgt de eigen verhaalvoortgang.

## 7. Een breder werktuig te koop (S-M)
**Stand.** Sinds G15 tellen pk en werkbreedte (`werktuigen.machineBonus`). Maar er is één werktuig per soort, dus "een bredere kopen" kan
alleen bij de spuit en de mestwaaier (12 m). **Hoe.** Een variant "Egaliseur 6m" en "Zaaiwagen 6m" in de catalogus, met een model in
`werktuigen3d.js`/`farmmodel.js` en de tests van de catalogus (machines_test, farmmodel_test, werktuigen_test zegt al dat elk werkend
werktuig een breedte heeft). **Samen spelen.** Per machine, zoals de bonus nu.
