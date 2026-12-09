# Scorekaart 0.70: Samen spelen

Kwaliteitsronde #1460, fase 1 (meten en bewijzen). Branch `kw-samen-spelen-09-12`, vanaf `origin/main` (5caaeda3f) van 09-12.
Gemeten met de pure coöptests (alle `scripts/coop*_test.mjs` en `scripts/coop/*_test.mjs`), code-onderzoek en een echte
sessie met twee Electron-vensters (host + 1 gast, route direct over 127.0.0.1) via `scripts/coop/testbank.mjs`. Gestaged met de
eigen JS en de wereld van de build in `kw-bijsystemen` (09-12 13:42). De machine was zwaar belast (andere agents met drie
Electron-sloten): fps-getallen hieronder zeggen daardoor weinig.

De lat van de eigenaar: het spel moet als "samen boeren met vrienden" en "samen rondrijden en klussen doen" kunnen worden
gespeeld (de referenties zijn intern: een boerderijsimulator in multiplayer en een open-wereld-misdaadspel online).

## Cijfers

| Punt | Cijfer | Kern |
|---|---|---|
| (a) Beeld | 2 | De gast heeft in de echte sessie in geen enkel beeld een HUD (geen minimap, klok, snelheid, spelerspil); de host verschijnt bij de gast als exacte kloon van de gast zelf; werktuigen en aanhangers achter de trekker van de host bestaan niet bij de gast. |
| (b) Geluid | 2 | Niet beoordeeld in beeld: de testbank draait met `--stil`. Alleen pure tests (`coopgeluid_test`, `radiogroup_test`) zijn groen. Nog niet gehoord. |
| (c) Flow / softlock-vrij | 3 | De suite `samenqa` (groepswarp M11/M20/M06-boot, wolf, straatgebeurtenis, bushalte, raakbevestiging, meerijden, stuur geven) slaagt in twee echte vensters; 31/31 tests onder `scripts/coop/` en de tests in `scripts/` groen na één fix. Maar: een hostwissel gooit het lopende landwerk weg, en de gast-rit in de test kwam 1,8 m vooruit. |
| (d) Samen spelen (host/gast/weg/aansluiten, eerlijke voortgang) | 3 | Beloning per gebeurtenis-id, J/N, hostwissel en hervatten zijn goed afgedekt in pure tests. Gevonden en gefixt: landwerk van één gast betaalde elke verbonden gast. Open: opdrachtstand per groep gaat niet mee bij overdracht (#452), werk op het land telt pas bij "klaar". |
| (e) Prestaties / laden | 2 (voorlopig) | Onder zware machinelast: host mediaan 10 fps (p10 2), gast mediaan 18 fps (p10 4), statussen `lag` tijdens de groepswarp. Niet eerlijk te meten op deze machine: opnieuw meten met de machine voor zichzelf. |
| (f) Diepte en plezier t.o.v. de referentie | 2 | Rondrijden en meerijden werkt; samen klussen kan bij 16 bijbanen. Maar "samen boeren" is dun: een gast heeft geen eigen trekker in de wereld (zijn eigen akker is een balk-minigame met SPACE), hij kan alleen de machines van de host besturen, ziet het werktuig niet, en er is geen gedeeld bedrijf. Bus, trein, heli en vliegtuig kan een gast niet besturen. |

## Top-10 problemen (op spelerimpact)

1. **De gast speelt zonder HUD.** Wat: in alle gastbeelden van de echte sessie (lopen, meerijden, zelf sturen, bushalte) staat
   geen minimap, klok, snelheidsmeter of "Spelers"-pil; de host heeft ze wel. Op 21-11 had een gast ze nog
   (`docs/beeld-21-11/samen-vensters/bijbaan-gast-krantenwijk.png`), dus vermoedelijk een regressie. `#hud` is verborgen zolang
   `body` geen `game-started` heeft (`game/index.html:161`), en die klasse zet alleen `main.js` na `waitForStart`; vermoedelijk
   haalt de gast die via het menu aansluit dat punt niet. Waar: `game/js/main.js` (~1183), `game/index.html`. Bewijs:
   `beeld/samen-spelen/02-gast-zonder-hud-host-als-kloon.jpg`, `06-gast-stuurt-auto-geen-hud.jpg`; ruwe beelden in
   `.scr/live-samenqa/gast/` (niet gecommit), en `07-gast-wolfbeet-zonder-gezondheidsbalk.jpg` (58% gezondheid, alleen de rode rand). De oorzaak is niet bevestigd: de meting van `body.className` bij de gast kreeg geen twee Electron-sloten meer. Grootte S-M. **Nieuw: #1465.**
2. **Werktuigen en aanhangers zijn onzichtbaar voor medespelers.** Wat: ploeg, cultivator, zaaimachine, mestverspreider, spuit,
   maaier en de landbouwaanhanger zijn lokale Three.js-groepen bij de host (`boerderijwereld.js` `maakWerktuig`, `werktuigen3d.js`);
   ze gaan niet in de snapshot of in `coopextra.js` (alleen de pinautomaat-aanhanger van #1342 heeft een record). Een gast die
   met de trekker van de host ploegt, ziet zijn eigen ploeg niet, en wie naast een ploegende vriend loopt ziet een trekker
   zonder werktuig. Juist het "samen boeren"-moment. Bewijs: code (`grep werktuig game/js/coop*.js` leeg); niet in beeld bekeken
   (er is geen boerderijstap in de testbank). Grootte M. Nieuw (hoort bij #1380/#1005).
3. **"Samen boeren" is voor een gast een minigame.** Wat: zijn eigen akker bewerkt een gast met een balk en SPACE
   (`boerderijgast.js`), zonder trekker in de wereld; alleen de machines van de host kan hij echt besturen (koppelen, hef en
   aftakas gaan automatisch, `autoBediening`). Geen gedeeld bedrijf of gedeelde percelen met rechten. Dit is de grootste
   afstand tot de referentie. Grootte L, ontwerpkeuze. Bestaand: #1380, #1101.
4. **De host ziet eruit als de gast zelf.** Wat: iedereen is lokaal Tammo, en de host heeft als online-avatar ook `tammo`
   (`qa-mensen-host`: roster slot 0 `char: tammo`). Bij de gast staan dus twee identieke Tammo's naast elkaar (zelfde pet,
   jas en broek); alleen het naamlabel verschilt. Omgekeerd ziet de host de gast wel als eigen avatar (`rik`, gele shirt).
   Bewijs: `02-gast-zonder-hud-host-als-kloon.jpg`, `04-gast-naamlabel-op-bus.jpg`. Grootte S (een standaardavatar voor plek 0
   die niet het verhaalpersonage is). Nieuw.
5. **Hostwissel kost landwerk en opdrachtstand.** Wat: de momentopname neemt voertuigen als model, kleur en schade mee, maar
   niet de boerderijstaat (rig, werktuig, `S.werk`); loon voor landwerk komt pas bij "klaar". Gaat de host weg terwijl een gast
   90% van een veld geploegd heeft, dan krijgt die niets en staat er een kale trekker. Ook de opdrachtstand per groep gaat nog
   niet mee (spec, open punt 2). Bewijs: `coophostwisselnet.js:58-62`, `boerderijwereld.js` `werkStapWereld`. Grootte M. Deels #452.
6. **Bijna alles is alleen puur getest.** `docs/COOP-GAST.md` noemt bij PvP, wedstrijden (ringrace, dijkrace, golf, skatepark),
   radio in het voertuig, de Meedoen?-knoppen, de "samen kan"-kaart en de lijst met sessies "niet in beeld bekeken"; #1061 staat
   open. Echte spelers op twee computers over internet zijn nooit getest (spec, open punt 4). Grootte M (testbank-runs). Bestaand: #1061.
7. **Lobby: toast valt over de knoppenbalk.** Wat: "Gastspeler doet mee." ligt over "MAXIMAAL 8 SPELERS · UITZ…" en
   "Meer info"; de knoptekst zelf is ook afgekapt. Bewijs: `01-lobby-toast-over-knoppen.jpg`. Grootte S. Bestaand: #1001.
8. **De gast kan geen bus, trein, heli of vliegtuig besturen** en een derde of vierde speler heeft geen plek op fiets, scooter of
   in een vliegtuig. Voor "samen rondrijden" betekent dat: een groep van vier past alleen in een auto of bus van de host.
   Grootte L, ontwerpkeuze. Bestaand: #1375 (loopbaan vervoer).
9. **Meerijden en stuur geven komt in de test nauwelijks vooruit.** `gastrit-gereden-door-gast`: 1,8 m met het stuur bij de gast,
   de host daarna 6 m; de auto stond op het fietspad met een rookpluim en zware schade (`05-host-rijdt-gast-stuurt-mee.jpg`).
   Waarschijnlijk een artefact van de testplek en de lage fps, maar niet bewezen dat het in het echt soepel rijdt. Grootte S (meten).
10. **Naamlabels zweven ver boven de figuur.** Bij de bushalte staat "Bouwer" op het dak van de bus, ruim boven de host
    (`04-gast-naamlabel-op-bus.jpg`); bij de host staat "Gastspeler" boven de groep. Leesbaar maar niet duidelijk van wie.
    Grootte S. Nieuw.

## Gefixt in deze branch

- `baa75a089` Landwerk door een gast op de akker van de host betaalde **elke** verbonden gast het loonwerk uit, ook wie elders
  rondliep: `coopDeel` zonder `slots` valt terug op alle gasten van de lopende (of geen) opdracht. Nu alleen de gast die reed
  (`slots: [v.coopBestuurder]`), zelfde patroon als bus en heist. Test uitgebreid in `scripts/boerderijwereld_test.mjs` (11/11).
  Rest: loopt er tegelijk een opdracht waar die gast N op zei, dan krijgt hij nog steeds niets (filter van `deelSlots`).
- `8532ae046` `coop_coverage_audit_test` faalde op main: `game/js/appcount.js` (apptelling) hoorde bij geen systeem. Nu in
  `nietCoopRelevant` met reden; de audit en de test zijn weer groen.

## Wat ik NIET heb kunnen bekijken

- Geluid in een sessie (testbank draait `--stil`).
- Samen boeren in beeld: er is geen testbankstap met een trekker, werktuig of aanhanger; alles daarover is code en `boerderijwereld_test`.
- Drie of vier spelers in echte vensters (maximaal twee sloten toegestaan; de vierspelersgevallen alleen puur).
- PvP, passive mode, de arena, kicken en de openbare sessielijst in beeld.
- Een echte verbinding tussen twee computers, of over de openbare brokers.
- Eerlijke fps: de machine draaide tegelijk drie andere Electron-instanties.
- Weggaan en later terugkomen (`--suite=langweg`) en winkelen/rit van een gast (`--suite=gastacties`) in beeld: beide stonden klaar, maar kregen in 95 minuten geen twee vrije Electron-sloten (andere agents) en zijn afgebroken. Hostwissel en overname alleen puur (`coop/hostwissel_test`, `overname_hard_test`, `viersp_hostwissel_test`: groen).

## Voorgestelde polish-volgorde

1. HUD van de gast terug (S-M, regressie, raakt elke gast elke minuut). Met beeld uit de testbank als bewijs.
2. Standaard online-avatar van de host anders dan het verhaalpersonage (S) en naamlabels lager bij het hoofd (S).
3. Werktuigen en de landbouwaanhanger in de snapshot (`coopextra.js` record per werktuig met pose, hef en lading) (M).
4. Landwerk verdienen per stuk (per gewerkte cel/rij, met gebeurtenis-id) in plaats van alleen bij "klaar", zodat een hostwissel
   of wegvallen niets kost; boerderijstaat mee in de momentopname (M).
5. Een testbankstap "boeren" (host koopt/huurt een trekker en ploeg, gast rijdt, beide vensters fotograferen) en de #1061-suites
   draaien, met geluid aan (M).
6. Lobby-toast en afgekapte knoptekst (#1001) (S).
7. Daarna pas ontwerpwerk: eigen trekker van de gast in de wereld, gedeeld bedrijf met rechten (#1380), gast als chauffeur (#1375).

## Bewijs en commando's

- `node scripts/coop_licht_test.mjs`: 31 geslaagd, 0 mislukt (één herkansing van `regressie_tcp_test` onder last).
- Alle 90 `scripts/coop*_test.mjs` en verwante (`sessionboot`, `samen*`, `multiplayer*`, `pvp*`): groen behalve
  `coop_coverage_audit_test` (gefixt, zie boven).
- `node scripts/coop/testbank.mjs --suite=samenqa --gasten=1`: ALLES OK (host + 1 gast, 09-12 14:11-14:20).
- Beelden: `docs/kwaliteit-0.70/beeld/samen-spelen/` (7 jpg, 1280x720).
- Nieuw issue: #1465 (gast zonder HUD).
