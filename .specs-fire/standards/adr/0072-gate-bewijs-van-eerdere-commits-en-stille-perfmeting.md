# 0072 - Gate: bewijs van een eerdere commit per fase, een stille perf-meting en hervatten

- **Status:** besloten
- **Datum:** 2026-12-15
- **Spec:** [testing-standards.md](../testing-standards.md), [publicatie.md](../publicatie.md); bouwt voort op [0071](0071-gate-bewijs-per-sha-en-parallelle-fasen.md) en [0034](0034-ai-releasegate-met-bewijs.md)
- **Gevraagd door:** de eigenaar (releases moeten veel sneller; de gate van 0.71.0 kostte ruim een dag)

## Context

ADR 0071 haalde de dubbele en opeenvolgende tijd weg, maar hield de regel "bewijs geldt voor precies één commit". Daardoor draait bij
elke release na een kleine fix alles opnieuw: wereld (ca. 90 minuten), perf (ca. 75) en alle beeldsets (ca. 65), ook als de fix alleen
een menu raakte. Daarnaast is de perf-meting niet herhaalbaar: andere Electron-processen, een beeldrun van een andere agent of een
zwaar node-script naast de meting verstoren de fps, en niemand ziet dat achteraf. Een onderbroken gate begon bovendien helemaal
opnieuw, ook voor fasen die al groen waren.

## Besluit

1. **Perf weigert op een niet-stille machine.** Vóór de eigen perf-meting (`scripts/release/perf_preflight.mjs`) leest de gate de
   processenlijst en meet de CPU drie keer één seconde. Er is geen meting als er een Electron van het spel draait, een zwaar node-script
   (perf, test_all, run_tests, sweep, beeldregressie, wereldbouw en de andere audits die Electron of veel CPU gebruiken), een bouwer of
   encoder (ffmpeg, esbuild, ...), of als de gemiddelde CPU boven 15% zit. De gate zelf, zijn voorouders en zijn kinderen tellen niet
   mee. Een Electron-app van een ander programma telt niet als zwaargewicht (de CPU-meting vangt hem als hij druk is); een Electron
   zonder leesbaar pad telt wel mee. De weigering is een SKIP (onvolledig, nooit stil groen) met de PID's in het rapport; `--perf-wacht=<min>`
   wacht tot de machine stil is. Is de processenlijst niet te lezen, dan is stilte niet bewezen en weigert de gate ook. **Er komt geen
   nooduitgang**, en de norm en de baseline in `perf_gate.mjs` blijven ongewijzigd.
2. **Bewijs van een eerdere commit per fase en per beeldeenheid (delta-bewijs).** Elke versgemeten PASS van world, perf en een
   beeldeenheid wordt bewaard in `<GDE_RELEASE_DIR>/fase-bewijs/<sha>.json` (buiten git). Een latere run mag die uitslag overnemen als
   - het bewijs een PASS is op een **voorouder** van HEAD, op een schone werkboom;
   - het verschil `basis..HEAD` geen bestand bevat dat de fase of eenheid raakt. De patronen voor world en perf zijn dezelfde als die van
     het planstelsel (`stages.mjs`) plus de aanvullingen in `scripts/release/fase-afhankelijkheid.json`; elk gate-bestand
     (`release_gate.mjs`, `scripts/release/*`, de testrunners) raakt **alles**;
   - voor beeld geldt: docs, tests en geluid (`game/audio`, `game/js/sfx`) raken geen beeld; een scenebestand raakt alleen zijn groep; het
     beeldharnas en elk **onbekend spelbestand** raken alle eenheden. Wat niet bekend is, maakt de gate trager, nooit losser;
   - de omgeving klopt: dezelfde gebouwde wereld (vingerafdruk van paden en groottes, want de wereld staat niet in git), voor perf en beeld
     dezelfde machine, voor perf een meting mét de stille-machine-controle, en een leeftijd binnen 14 dagen (perf) of 30 dagen.
   Een vaste basisset (`camerapunten` en `beeldregressie/eerste-set`) draait altijd als de beeldfase nodig is, als vangnet voor wat de
   afhankelijkheidsdata niet ziet. Static komt **niet** op delta-bewijs: die fase blijft CI-bewijs op dezelfde SHA (ADR 0071). De review
   blijft op de releasecommit (ADR 0034).
3. **Het rapport laat zien en `--verify` rekent na.** Een hergebruikte fase of eenheid heeft `bewijs: {soort: 'delta', commit: <basis>}`;
   `--verify` rekent `basis..gatecommit` opnieuw uit met de dan geldende afhankelijkheidsdata en keurt het rapport af (rood) als een
   geraakt bestand zijn bewijs ongeldig maakt, of als het verschil niet na te rekenen is (bijvoorbeeld een ondiepe kloon). `release.yml`
   heeft `fetch-depth: 0`. De eerdere regel dat bewijs van een andere commit het rapport rood maakt blijft staan voor elk ander soort bewijs.
4. **Hervatten.** Elke fase die klaar is schrijft een checkpoint in de runmap (`fasen/<fase>.json`). `--stage=auto --resume` hervat de
   nieuwste run van dezelfde commit en neemt alleen een PASS over met dezelfde `--from`; de review is nooit te hervatten.
5. **Het reviewpakket start vroeg.** Bij `--stage=auto` loopt het reviewpakket mee met static en world, zodat de reviewers kunnen
   beginnen terwijl perf en beeld meten; het beeldreviewpakket komt achteraf in hetzelfde pakket. De triage (`--finalize`) blijft
   ongewijzigd.
6. **Vooraf zegt de gate wat er gebeurt.** `--stage=auto` en `--plan` tonen per fase en per beeldeenheid wat draait en wat uit bewijs komt (met
   reden en basis), plus een tijdschatting uit standaardduren en eerder gemeten duur.

## Gevolgen

- Een release na een kleine fix (menu, geluid, docs, een scene) draait world en perf niet opnieuw en van het beeld alleen de basisset en
  de geraakte eenheden. Een wijziging aan de wereld, de renderer of de gate zelf draait alles, zoals nu.
- De eerste release na deze wijziging heeft nog geen bewijs en draait volledig; die run bouwt het bewijs op voor de volgende. Het bewijs
  staat per machine: een tweede machine begint met niets.
- De afhankelijkheidsdata is bewust grof. Wie een eenheid sneller wil maken, schrijft bestanden bij als `eigen` van die eenheid; de
  test (`scripts/release_delta_test.mjs`) bewaakt dat elke set en elke beeldregressiegroep een eenheid heeft.
- Een perf-meting kan nu weigeren. Dat is bedoeld: een weigering met PID's is beter dan een groen of rood dat niemand kan herhalen.
- `--geen-delta` draait alles volledig; `--force=<fase|eenheid|alles>` dwingt één fase of eenheid af.

## Afgewezen

- **Alleen bewijs uit een tag of een vaste "laatste groene SHA".** Het bewijs is een verzameling per SHA, de gate zoekt de nieuwste
  voorouder waarvoor het verschil de fase niet raakt; één vast punt maakt een eerdere, bruikbare basis onbereikbaar.
- **Statische import-analyse voor beeldeenheden.** Gemeten op 15-12: de bootgrafiek (`main.js`) bereikt 2185 van de 2232 bestanden in
  `game/js`; elke module raakt daarmee elke scène. Een afhankelijkheid die niets uitsluit is geen afhankelijkheid.
- **De perf-norm verlagen of een nooduitgang voor de voorcontrole.** Ruimte in de norm verbergt echte achteruitgang; een uitgang maakt de
  weigering vrijblijvend.
- **Delta-bewijs voor static of review.** Static heeft het CI-bewijs per SHA, de review hoort bij de releasecommit.
- **De wereld en de machine buiten het bewijs laten.** Dan geldt bewijs van een andere bouw of een andere videokaart voor deze release.
- **Een relatieve perf-norm met een ijkrun nu invoeren.** Zie [0073](0073-relatieve-perfnorm-met-ijkrun.md): voorgesteld, niet besloten.
