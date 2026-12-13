# Plan 13-12, golf3-f5-fun: game feel en fun, per speler

Branch `golf3-f5-fun` (vanaf `integratie-0.73`). Dimensie: de moment-tot-moment-speelervaring. De eigenaar vroeg daarbij om een
review van alle activiteiten in Samen spelen; dit plan legt die twee op elkaar: **voelt het spel voor een gast hetzelfde als voor
wie het spel opende?**

## Wat er al is (niet opnieuw doen)

Snelheids-FOV, lean, snelheidsstrepen, hit-stop, schermschudden, sprongbuffer en coyote time, gewicht te voet, landingsstof,
haptiekprofielen, raakbevestiging, rakelings met reeks, sprongbonus, tempobonus bij bijbanen (`gamefeel.js`, `landfeel.js`,
`footfeel.js`, `combatfeel.js`, `haptics.js`, `sidejobfeel.js`; zie `docs/AAA-JUICE-23-11.md`). De bouwstenen zijn er.

## De hefboom

Bijna elke feel-regel vraagt `v.driver === 'player'` of leest `world.lastImpact`. In Samen spelen rijdt de host het voertuig van
een gast, en dat voertuig heeft ook `driver === 'player'` (`coopbestuur.js`, met `coopBestuurder = plek`). Gevolg, uit de code
gelezen:

| Moment | Gastheer | Gast (tot 13-12) |
|---|---|---|
| Botsing met je voertuig | schudden, hit-stop, trilling | niets; het beeld van de gastheer schudde, zijn tijd vertraagde en zijn controller trilde |
| Harde landing | camerazakking, trilling, stof | niets; de camera van de gastheer zakte |
| Ontploffing dichtbij | schudden naar afstand | niets |
| Rakelings, reeks, sprongbonus | geld, chip, tellers | niets (een gast draait `updateGameplay` niet) |

## Volgorde (impact, kosten)

1. **Klap per speler** (hoog, S): wie in het voertuig zit voelt de klap, niemand anders. Bericht `klap`. Gedaan.
2. **Rakelings en sprong voor elke bestuurder** (hoog, M): de regels uit `achievementtracker.js` naar een pure module
   (`rakelings.js`), de host draait ze per gast, bericht `rijbonus`. Gedaan.
3. **Landing en ontploffing per speler** (middel, S). Gedaan.
4. **Review van de beloningsmomenten per activiteit bij een gast** (middel, M): zie de tabel onderaan.

## Samen spelen

Iedereen is gelijk: de klap is van wie in het voertuig zit, de bonus van wie stuurt, elk in zijn eigen geld en tellers. De host
rekent uit (zijn simulatie), de gast begrenst wat hij aanneemt. Geen opslag, geen hostrecht. Regel: `docs/COOP-GAST.md`,
"Game feel per speler". Tests: `scripts/multiplayerfeel_test.mjs`, `scripts/rakelings_test.mjs`.

## Review: alle activiteiten en missies in Samen spelen (13-12)

Bron: `game/js/coopstatus.js` (het register dat de kaart en de startmelding voedt), de missiebestanden, `coopnet.js`,
`coopbestuur.js`, `groepsbonus.js`. Geteld met kleine alleen-lezen scripts; **niets hiervan is in een sessie gespeeld**.

### Het register in cijfers (gemeten)

| Soort | werkt | deels | nee | Wat niet 'werkt' is |
|---|---|---|---|---|
| Missiestap | 28 | 1 | 0 | `blast` (in geen enkele missie gebruikt) |
| Missiesoort zonder stappen | 3 | 1 | 1 | `stunt` deels, `boat` nee (beide in geen enkele missie gebruikt) |
| Bijbaan | 57 | 0 | 0 | een baan die niet in het register staat valt terug op 'nee' |
| Activiteit | 29 | 7 | 0 | vaardienst, safehuis, thuis, geheimen, wandeling, snackketen, evenementen |
| Minigame | 10 | 2 | 0 | pg_foodtruck, duif |
| Voertuig | 13 | 3 | 0 | politie, trein, ballon |

Voor deze ronde stond `train` op 'nee': daardoor stond één verhaalopdracht (de Escapade op de trein) grijs op de kaart zodra
je met meer was. Dat is nu 'werkt' (zie boven). Elke stapsoort die een missie gebruikt en `missions.js` afhandelt heeft een
status en geen enkele is nog 'nee' (`coopstatus_test.mjs` bewaakt het).

### Bevindingen, op impact

1. **Feel-effecten gingen naar de verkeerde speler** (opgelost in deze branch): klap, hit-stop, trilling, landing, ontploffing,
   rakelings, reeks en sprongbonus. Zie de tabel bovenaan.
2. **De uitslag van een opdracht was voor een gast één regel tekst** (opgelost): nu het grote moment met zijn eigen deel.
3. **Bijbaan en wedstrijd eindigen voor een helper met "De baan is klaar."** (open). De host krijgt de dienstkaart; de helper
   niet, en hij ziet nergens wat de dienst hem opleverde. Voorstel: de host stuurt bij `eind` het totaal per meespeler mee en de
   helper krijgt dezelfde dienstkaart. Kosten S tot M.
4. **Vijf activiteiten zijn bewust "host-only"** (`DEELS_KEUZE`: safehuis, geheimen, wandeling, snackketen, evenementen) en het
   register noemt die route letterlijk `host-only`. Dat botst met "geen host-only" (eigenaar, 13-12). Elk heeft al een
   `kandidaat: 'lokaal'` en een `nodig`-regel; het zijn vijf losse klussen van S tot M. Voorleggen: is "van wie het spel opende
   (de wereld)" hier een toegestane uitzondering, of moeten ze alle vijf lokaal per speler?
5. **Een gast mag geen politieauto besturen** (`coopbestuur.js` `weigerReden`: `v.isPolice` geeft 'niet'), wie het spel opende
   wel (er is een prestatie voor). Hetzelfde geldt voor een bus buiten een eigen dienst en een ambulance. Dat is een hostrecht
   zonder besluit erachter. Kosten M (gezocht-niveau per speler bestaat al; de regel voor een gekaapte politieauto moet per
   plek).
6. **Een verhaalstap overslaan (O) is alleen voor wie het spel opende** (`coopgastlokaal.js`: "... bepaalt of de verhaalstap
   wordt overgeslagen", #434). Een scène overslaan is sinds 13-12 geen hostrecht meer; de stap zelf nog wel. Voorstel: dezelfde
   stemming als bij een tijdsprong. Kosten S tot M. Raakt een besluit: voorleggen.
7. **1+1=3 gaat ruim over de geldnorm** (gemeten uit `groepsbonus.js` en `moneynorm.js`): de bovenkant van actief werk is
   €2.500 per uur en het plafond €3.000. Met 2 spelers wordt de bovenkant €3.750 per persoon, met 3 €5.000, met 4 €6.250, vanaf
   5 €7.500. Wie vaak samen speelt loopt in zijn eigen save ver voor op de prijzen. Voorstel: aftoppen op 1,5 keer, of de rest
   uitkeren als iets anders dan geld (loopbaanpunten, een groepsmedaille). Economiebesluit: voorleggen.
8. **Verouderde teksten in het register** (deels opgelost): de toelichting bij de trein zei "zelf de trein besturen niet"
   terwijl elke speler sinds #1584 machinist kan zijn (aangepast). De toelichting bij de ballon zegt "de brander bedient wie het
   spel opende", terwijl `multiplayerballon.js` een gast als piloot kent (niet aangepast: eerst in een sessie nakijken).
   `blast`, `stunt` en `boat` staan in het register maar in geen enkele missie.
9. **Een gast draait `updateGameplay` niet.** Alles wat daar per frame voor de speler loopt en niet apart naar
   `coopgastlokaal.js` is gehaald, bestaat voor een gast niet. Deze ronde vond er vier (rakelings, reeks, sprongbonus,
   topsnelheid). Niet nagelopen: de andere tellers van `achievementtracker.js` (gereden kilometers, gestolen voertuigen,
   treinen gezien, politie-achtervolgingen), de driftscore en de stuntavond. Voorstel: een lijst van alle `update*`-aanroepen
   in `updateGameplay` met per regel "wereld" of "speler", als test (dan kan er geen nieuwe bijkomen zonder keuze).

### Niet in deze branch

- Hit-stop: opgelost door hem in een sessie uit te zetten voor iedereen (de dip vertraagde bij de host de wereld van alle
  spelers). Een puur visuele hit-stop per speler (alleen het eigen beeld bevriest) is de nettere vervolgstap.
- Een passagier-gast krijgt de botsklap, maar niet het landingsbericht (alleen de bestuurder).
- Een gast te voet die wordt aangereden houdt de oude regel (`player.js` meldt de klap van het lichaam van het apparaat).

## Stand

- Gedaan en getest met pure tests: klap, landing en ontploffing per speler; rakelings, reeks en sprong voor elke bestuurder; de
  overweg voor elke meespeler; het uitslagmoment voor elke meespeler.
- Tests: `multiplayerfeel_net_test` 31 (gastheer en gast in één proces met de echte `coopnet.js`: de klap komt bij de gast aan en niet
  bij de gastheer, de bonus in het geld van de gast), `multiplayerfeel_test` 81/81, `rakelings_test` 34/34, `crossingblock_test` 16/16, `gamefeel_test` 701/701,
  `coopstatus_test` 13 groepen, `coop_coverage_audit` 0 blokkerend, `import_check` en `import_cycles_test` schoon.
- `run_tests.mjs` is een keer gestart en na 25 minuten afgebroken (gedeelde pc): `node --check` op 5.531 bestanden zonder fout;
  de audits die faalden op eigen werk (world_eigenaar, text_audit, dead_code) zijn daarna schoongemaakt. Op de basis falen
  ook: `hudbus_surfaces_test`, `startkaart_test`, `loopbaan_balans_test`, `sidejobcontext_test`, `undef_check` (scene3d.js:578).
- **Niet bekeken:** niets hiervan is in Electron of in een sessie met twee spelers gezien of gevoeld. Geen beeldscene (er is geen
  beeldscene met twee spelers in `scripts/beeld/scenes.json`), geen fps-meting (de wijziging voegt per frame een lus over de
  rijdende gasten toe, leeg zonder sessie; niet gemeten). De testbank voor Samen spelen is niet gedraaid.
