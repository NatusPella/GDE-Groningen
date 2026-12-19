# 0075 - Framebudget per deelsysteem: ms-budget, meetpunt en uitstelbaar werk

- **Status:** besloten (opdracht eigenaar 16-12-2026: een ms-budget per deelsysteem, zodat het totaal per frame de norm niet overschrijdt); de rapportage is nog niet blokkerend
- **Datum:** 16-12-2026
- **Spec:** [mechanica.md](../mechanica.md), sectie "Prestaties en kwaliteitsstanden"; verhoudt zich tot [0037](0037-perf-norm-30fps.md) en `scripts/perf/frame_budget.json` (#1321)
- **Code:** `game/js/framebudget.js`, `scripts/perf/budget_report.mjs`, tests `scripts/framebudget_runtime_test.mjs` en `scripts/budget_report_test.mjs`
- **Meting:** [docs/PERF-FRAMEBUDGET-16-12.md](../../../docs/PERF-FRAMEBUDGET-16-12.md)
- **Nummer:** gekozen na een botsingscheck over alle branches en worktrees (0074 is bezet door het prestatiedoel van de perfdoel-squad); de coördinator reserveert zo nodig opnieuw.

## Context

ADR 0037 zegt wanneer een route faalt (p95 <= 37 ms, werktijd-p95 <= 35 ms), niet wie de milliseconden opmaakt. Elke fix zocht zijn eigen piek;
niemand wist hoeveel ms een deelsysteem mag kosten. Er waren drie losse stukken: de hitchprobe (secties per frame, alleen met `?hitch` of de haperlog),
`frame_budget.json` (#1321: een waakhond op de huidige stand per sectiegroep, geen ontwerpbudget) en `streamplanner.js` (een token bucket, alleen voor streamingwerk).
Niets telde het totaal per deelsysteem in het spel zelf, en vaste intervallen (`makeTick(200)`) gaven geen ruimte terug als een frame al vol zat.

## Besluit

1. **Eén budgettabel** in code (`BUDGET_MS` in `framebudget.js`), som <= `FRAME_BUDGET_MS` = 14 ms werk per frame (bij 60 Hz blijft 2,7 ms voor GPU-wacht en compositor).
   Tien deelsystemen: render, voertuigen, verkeer, streaming en populate, fysica, audio, HUD en minikaart, multiplayer-netwerk, AI en NPC, UI en spelregels; plus `other`
   (secties zonder systeem: rapportage, geen budget). Een test houdt de som, de labelmap en de dekking van elke `probe.mark` in de code in de hand.
2. **Eén meetpunt, geen nieuwe aanroepen:** `probe.setMeter()` laat de bestaande `probe.mark`-secties ook zonder `?hitch` aan het framebudget doorgeven; de labelmap rekent ze op naar
   deelsysteem. Het pad is een Map-opzoeking en een optelling in een `Float64Array` (geen allocatie per frame). Het netwerk had geen sectie en wordt met `frameBudget.timed` gemeten.
3. **Overschrijdingen tellen** per systeem (frames boven het budget, ms erboven) en voor het frame (werktijd boven 14 ms, p95 uit een histogram); `window.__frameBudget.snapshot()` komt per route in de perf-json.
4. **Budgetgestuurd in plaats van vaste intervallen:** `frameBudget.tick(sys, interval)` is `makeTick` zolang er ruimte is en wacht bij een vol budget hoogstens `tickStretch` (3, de politie 2) keer het interval.
   `submit` en `runDeferred` zijn een wachtrij voor stapsgewijs werk: per frame zoveel als het systeem nog mag (budget x schaal, begrensd door wat het frame nog heeft), rang met veroudering,
   hoogstens één duur stuk per frame, en een uitgehongerde taak krijgt na 8 frames altijd een eenheid. Ruimte krimpt tot 25% als de werktijd-EMA boven het budget ligt.
5. **Geen gedragswijziging zonder druk:** zonder levend meetpunt (geen frames, of langer dan 1 s geen frame-einde) en binnen budget is elke tik gelijk aan het vaste interval.
6. **Samen spelen:** alles is lokaal per speler (elke speler meet en spreidt zijn eigen frame); er gaat niets over het net en niets is van de host.
7. **Rapportage:** `scripts/perf/budget_report.mjs` zet per route en systeem budget naast gemeten (uit `hitch.sections`); de perf-fase van de releasegate draait hem naast de norm als rapport (**niet blokkerend**).
   Blokkeren komt pas als een stille meting laat zien dat de budgetten haalbaar zijn.

## Afgewezen

- **De budgetten in `frame_budget.json` uitbreiden:** dat is een waakhond op de gemeten stand (som 84 ms, met tolerantie), geen ontwerp. Beide blijven: het ene bewaakt achteruitgang, het andere is de richting.
- **Alles via `streamplanner.js` laten lopen:** die is gebouwd voor streamingklassen met schuld en token bucket; de andere systemen hebben geen eenheden werk om te verdelen. De planner blijft baas over streaming; zijn plafond hoort onder het streamingbudget te blijven (volgende stap).
- **Een eigen timer per systeem (`performance.now` rond elke aanroep):** tientallen extra klokaanroepen in de hot path en overal aanroepen wijzigen; de probe-secties bestaan al.
- **Direct blokkeren in de gate:** de stand is ~20 ms op een stille machine tegen 14 ms budget; blokkeren zou de gate rood zetten zonder dat iemand weet wat eerst te fixen. Eerst rapport.
- **Budget per frame in plaats van gemiddeld:** pieken (meubilair-tegel 114 tot 1100 ms) horen bij uitstelbaar werk; een gemiddeld budget plus een tel van overschrijdingen en een piekkolom in het rapport meet beide.

## Aanvulling 19-12: de 30-fps-norm (ADR 0079)

De poort is nu "nooit onder 30 fps op de mediane Steam-pc" ([0079](0079-dertig-fps-op-de-mediane-steam-pc.md)): 33,3 ms per frame op het referentieprofiel
(CPU-throttle 1,5x). Het werkbudget van 14 ms blijft de richting op de meetmachine zonder throttle: met de gemeten overreactie van de throttle (2,0 tot 2,4x
werktijd bij 1,5x, ADR 0074) wordt 14 ms ongeveer 28 tot 34 ms op de referentie, net binnen het frame van 33,3 ms. Daarom blijft de som <= 14 ms; een
systeem dat zijn budget overschrijdt is de eerste plek om te kijken als de 30-fps-norm rood is. Het rapport blijft niet blokkerend.

## Gevolgen

- Een nieuwe `probe.mark`-sectie zonder plaats in `LABELS` laat de test falen: elke sectie krijgt een systeem.
- Nieuwe zware taken (tegelopbouw, populate, minikaart) horen via `submit/runDeferred` of `tick` te lopen; de bestaande aanroepers zijn nog niet omgezet (zie docs/PERF-FRAMEBUDGET-16-12.md, "Volgende stappen").
- De budgetten zijn een doel, geen meting: de stand ligt er nu boven (render en streaming het meest). De getallen worden bijgesteld na een stille meting; de som blijft <= 14.
