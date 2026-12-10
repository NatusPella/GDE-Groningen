# G4: testbank-plan voor de Samen-spelen-punten die alleen live te bewijzen zijn

Kwaliteitsronde 0.70, fase 4, squad G4 (Samen spelen open punten), hoort bij #1460. Stand 11-12.

G4 heeft de punten gebouwd die met pure tests (memtransport, nep-netwerk) te bewijzen zijn: de claim op een pand, reizen via de kaart door een gast,
de trekker bij een hostwissel en de Samen-regel per open activiteit. Wat hieronder staat, is alleen in echte vensters (Electron, `scripts/coop/testbank.mjs`)
of over internet te bewijzen. Per punt een suite-ontwerp voor een testbank-squad: de opzet (spelers, route, sloten), het programma per speler (stappen in
de vorm van de bestaande suites), wat de keuring (`testbank_check.mjs`, `samen_check.mjs` of `vensterstappen_check.mjs`) controleert, en welke beelden
het bewijs zijn. Een groene run gaat met `--bewaar-fixture` naar `scripts/coop/fixtures/<suite>.json.gz`, zodat `scripts/testbank_fixtures_test.mjs`
de keuring daarna zonder Electron opnieuw draait.

Sloten: host + gasten samen hoogstens drie Electron-vensters (`electron-1..3` in `C:\Users\abuis\gde-locks`); een vierde speler is een headless gast
(`--mock=1`). Profielen en uitvoer altijd onder `.scr/` van de eigen worktree; Electron met `--no-sandbox --in-process-gpu` (de testbank geeft die mee).

## 1. G4-werk in beeld (nieuw, eerst)

### 1a. `pandclaim` (host + 1 gast, route direct)
- Opzet: de bezitindex geladen bij beide; host en gast staan in de stad bij dezelfde rij panden (Bedrijven-tab).
- Programma: `[8, 'bezitpand', { wie: 'gast', osm: <eerste koopbare pand>, actie: 'koop' }]`, `[20, 'bezitpand', { wie: 'host', osm: <zelfde>, actie: 'koop' }]`,
  `[32, 'bezitpand', { wie: 'gast', actie: 'verkoop' }]`, `[44, 'bezitpand', { wie: 'host', actie: 'koop' }]`, daarna `uitval` van de gast en een `herverbind`.
- Keuring: de gast heeft het pand, de host leest "Verkocht aan <naam gast>" in `buildingOffer` en zijn geld is gelijk gebleven; na verkopen kan de host kopen;
  na wegvallen en terugkomen meldt de gast zijn panden (`pd-hello`) en ziet de host ze weer. Een gelijktijdige koop (beide in dezelfde tik): wie verliest
  heeft zijn volle koopprijs terug.
- Beeld: het tabblad Bedrijven bij de host met de regel "Verkocht aan ...".

### 1b. `gastreis` (host + 1 gast, route direct)
- Programma: de gast opent de kaart, kiest een plek op ~3 km met de taxi en `Reis nu`; daarna een tweede reis binnen 5 s (moet geweigerd worden),
  daarna een reis terwijl hij als bijrijder in de auto van de host zit (geweigerd: "Stap eerst uit om te reizen.").
- Keuring: na de reis staat het lichaam van de gast bij de host binnen 30 m van de bestemming, de gast heeft de ritprijs betaald (alleen na `reisok`),
  de klok van de host is niet gesprongen, de band zet de gast niet terug (10 s na aankomst nog op de plek; `ONGELADEN_S`), de geweigerde reizen kosten niets.
- Beeld: de reisscène bij de gast, de gast op de bestemming bij de host.

### 1c. `hostwisselboer` (host + 1 gast, route kamer, nep-tracker)
- Programma: zoals `boeren`, maar de gast zit in de trekker van de host met de ploeg eraan; op t=60 `uitvalHost` (proces gedood), de gast wordt host.
- Keuring: bij de nieuwe host staat geen trekker als `missionCar` (geen voertuig met model `tractor` zonder `farm`); de gast leest
  "De trekker hoort bij de boerderij van de vorige speler en rijdt hier niet mee."; het loon voor de stroken tot de uitval is uitbetaald; niemand verloor geld.
- Tweede variant (overdracht in plaats van uitval, oude host blijft als gast): dezelfde keuring, en de oude host vindt zijn trekker later in zijn eigen spel op zijn plek.

### 1d. `carbidgast` (host + 1 gast)
- Programma: beide lopen naar het carbiderf; de gast drukt E bij de melkbus (overdag), schiet vijf keer; de host loopt intussen rond.
- Keuring: de klok van de host verspringt niet; de gast ziet zijn eigen bord en uitslag, krijgt de prijs in zijn eigen geld; de host ziet hem als bezig
  ("Carbid schieten"); het lichaam van de gast staat stil bij de bus.

## 2. Punten uit open-punten-10-12, sectie 2

### 2a. `drie-vier` (3 Electrons + 1 headless, route kamer): 3 tot 4 echte spelers
- Bestaat deels als `vier`; uitbreiden met: een ping en een doel van elke speler, een outfitwissel, een bijbaan van gast2 met J van gast en N van de host,
  een kick door de host (`weg`) en de ban op het token, en een terugkeer van een andere gast.
- Keuring: iedereen ziet dezelfde spelerslijst (namen, kleuren), de gekickte gast komt niet terug met hetzelfde token, betalingen kloppen per speler.

### 2b. `brokers` (2 machines, internet): de openbare brokers en STUN
- Niet op één machine te bewijzen: twee computers op verschillende netwerken, route kamer met de echte brokers (constitutie 4 en 10: alleen STUN en de
  brokers, berichten versleuteld). Handmatig met een draaiboek of met de testbank op beide machines en een gedeelde kamercode.
- Keuring: verbinden binnen 30 s, de sessielijst toont alleen naam, aantal en versie (geen IP), een openbare sessie verdwijnt als de host hem privé maakt.

### 2c. `pvp` (host + 1 gast): PvP, arena en passieve stand
- Programma: beide zetten passief uit, de gast slaat en schiet de host, de host zet passief aan (afkoeling), daarna de arena (turf shooter) met twee teams.
- Keuring: schade alleen als beiden niet passief zijn, neergaan door een medespeler kost niets, de arena beloont per team, geen leeg scherm bij de gast.

### 2d. `voetbalsamen` (host + 1 gast, #1114) en `wedstrijden` (#1061)
- Programma: een vriendschappelijke wedstrijd met de gast als medespeler; daarna de ringrace, de dijkrace en golf met J van de gast.
- Keuring: de bal en de stand zijn bij beiden gelijk (desync-hash), de uitslag per plek, het instapvenster (geen late instap).

### 2e. `verhaalsessie` (host + 1 gast, spelbot als host): het verhaal in een sessie
- Programma: de spelbot speelt M20/M30, M22/M10 en M23 als host; de gast zegt J; daarna een binnenset (kamer van een missie), de opwarm en de vloersnede.
- Keuring: de gast krijgt de verhaalstap in zijn eigen opslag, de cutscenepoort laat hem niet hangen, de binnenset bouwt bij de gast, geen NaN.

### 2f. `overdracht2` (host + 2 gasten, route kamer): overdracht met twee gasten
- Bestaat als `overdracht` met één gast in beeld; uitbreiden naar drie vensters: de host draagt over aan gast, gast2 volgt; daarna valt de nieuwe host weg.
- Keuring: gast2 volgt de nieuwe host zonder sprong, de opdracht hervat bij beiden, de meedoen-stand blijft (geen nieuwe J/N-vraag).

### 2g. `rollen-s4b` (host + 1 gast): trekkerbaan, museumbus, verhuizing, zeeschip en de S10-wijzigingen
- Programma per baan: de host start, de gast zegt J en doet zijn E-rol (tweede sjouwer, bijrijder die meelaadt, rondleider, uitkijk en bootsman);
  verder neergaan door verkeer, loon bij streekbus en taxi, ticker en aaien bij de gast, het 12-rijenveld.
- Keuring: per baan de rol bij de gast zichtbaar en het volle loon voor wie J zei.

### 2h. `boeren-lang` (host + 1 gast): de akker van de host komt niet verder dan ~30%
- Programma: `boeren` met 600 s en een vaste route over het perceel; eerst nagaan of de tijdsgrens van de testbank de oorzaak is.
- Keuring: het perceel van de host haalt 100% ploegen, de gast ziet de losplek bij de afnemer en de koeien van de host.

### 2i. `samenbaan2` (host + 2 gasten): samenbaan en de dubbele-E-demping onder last
- Keuring: geen dubbele E bij twee gasten tegelijk, het loon één keer per gast.

### 2j. `ballongast` (host + 1 gast): ballon met gast
- Programma: de host vaart de ballon op, de gast stapt in; de host stapt uit (moet `balloonPilotLeft` aanroepen); de gast drukt F op land.
- Keuring: de gast komt veilig neer, uitstappen met F werkt ook op land.

### 2k. `meespeler-voeten` (host + 1 gast): metgezel en voeten
- Keuring: de metgezel loopt om een meespeler heen (geen duw door hem heen), voeten op de grond op een helling (IK); de auto die de gast stuurt
  schuift niet meer dan 0,5 m vooruit bij het overnemen van het stuur (meting opnieuw, open punt "1,8 m").

## 3. Volgorde

1. Eerst 1a tot en met 1d: die bewijzen het G4-werk en zijn kort (elk < 3 minuten, twee sloten).
2. Dan 2f en 2c (twee sloten, bestaande stappen), daarna 2a (drie sloten + headless).
3. 2b vraagt twee machines en is een handmatig draaiboek; 2e is lang (spelbot) en hoort in een eigen run.
