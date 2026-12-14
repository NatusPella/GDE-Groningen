# Releasegate 0.71.0: stand (14-12)

Gate gedraaid op `210161308` (origin/main, `--from=v0.70.0`), daarna kleine fixes op `integratie-0.73` (tot `1c6e66750`, als `ci/integratie` gepusht). **Uitslag: ROOD, niet release-klaar.** Het bewijs staat in `.scr/gate/run` van de worktree `integratie-0.67` (buiten git).

Belangrijkste voorbehoud: de eerste run gebruikte de prebuilt wereld uit de hoofdmap (`game/world`, van 16-11, met enkele bestanden van 13-12). Dat is te oud: world, de wereldchecks van de verhaaltest en de beeldregressie wijken daardoor af. Perf, verhaaltest en beeldscenes zijn herdraaid met `golf3-f6-schermen/desktop/build/game/world` (13-12 18:22). Voor een eerlijke uitslag van world en visual is een verse wereldbouw nodig.

## Uitslag per fase

| fase | uitslag | toelichting |
|---|---|---|
| static | ROOD | `run_tests --gate`: 2486 geslaagd, 6 mislukt (5 gefixt, barge open), 3 overgeslagen (wereld/cache). `rules_audit`: 22 BLOKKEREND, door de reviewers beoordeeld als valse positieven. 54 min. |
| world | ROOD | `kruising_water_audit`, `vaarnet_province_test` (3555 vs 3560 gaten) en `vaarnet_na_wereld` lopen achter op de wereld (wereld te oud); niet herdraaid met een verse wereld. Fasen licht en electron niet gedraaid. |
| perf | ROOD (2 normovertredingen) | De eerste run liep tegelijk met mijn testwerk en is ongeldig (11 blokkerend). Herhaald op een stille machine: 12 routes oke, `a7` p95 50 ms > 37 en `spoor` werktijd-p95 35,8 ms > 35. De baseline is leeg, dus geen vergelijking met 0.70.0. Verdachten (niet bewezen): boomwind-shader en horizon-mesh; meet met `?perfoff=boomwind` en `?perfoff=horizon`. |
| visual | ROOD | Beeldregressie: 48 van 60 beelden wijken af van `~/gde-beeldreferentie` (andere wereld of bouw; de oude wereld speelt mee). Niet herdraaid. |
| review | ONVOLLEDIG | 9 aspecten ingevuld (zie onder), maar `--finalize` geeft 12 blokkerend (de ongefilterde auto-bevindingen van regels, design en perf) en de review staat op `210161308`, niet op HEAD. `--verify`: niet groen. |

## Reviewers (AI, parallel, op 210161308)

Alles is een steekproef: het pakket is 2 MB en de diff erin is begrensd op 4000 regels, dus de reviewers lazen gericht met `git diff`. De dekking staat in `.scr/gate/run/reviews/*.json`.

- correctness: 0 blokkerend, 1 nit (`net/brokers.js:275`, een aanbod op de tweede broker valt weg tijdens rommelaanbod).
- rules: 0 blokkerend, 4 nit. De 22 regelaudit-bevindingen zijn valse positieven (voertuigkleuren, lokale fetches, commentaarregels).
- design: 0 blokkerend, 2 nit (terugval-hex in hud_panel.css en de windwijzer-css).
- perf: 0 blokkerend, 1 belangrijk (a7 en spoor boven de norm), 1 nit.
- gameplay: 1 nit (vrachtrit met lege tank). ux: 0.
- multiplayer: 1 belangrijk (hostonly-audit 13-12: voertuigen kopen, veilig huis, laden en overdragen nog open, #1560-#1566). privacy: 1 nit (IP-adres van de host in een sessie zonder wachtwoord, bekend restrisico).
- cutscenes: 3 belangrijk (M20.outro en M30.outro: spreker niet in beeld; d10x-tjeerd en h13-bankje: ondertitel bedekt de spreker), 1 nit.

De auto-bevindingen blijven blokkerend omdat de triage ze niet aan het reviewerswerk koppelt. Voorstel: een `ds3-uitzondering`-markering of toegestane lijst voor voertuigkleuren in data en lokale `fetch`. Niet gedaan.

## Gefixt (lokaal groen)

- `storyflow_nieuw_test`: kan-stappen uit (story.js zet ze aan) en `document.body` in de stub; 3794/3794.
- `garage_kopen_test`: een gast koopt sinds 13-12 bij het loket; de test volgt dat.
- `keuzewerk.js`, `sidejob_keuze.js` en `keuzewerk_test`: de verzonnen naam "De oude tabaksfabriek" staat niet in de kaartdata; de plek wordt op de OSM-naam gevonden (`osmName`, nooit getoond).
- `trafficpath_test`: meerdere spawnbeurten (sinds golf3-p27 geeft een beurt op na 16 missers of 1,5 ms).
- Verhaaltest (#1704): na `quietDown` startte de akte bij de notaris (boerstoryrun.js) zichzelf opnieuw. Backspace slaat hem over en markeert hem als gespeeld. De radio-duck-check slaagt nu. De discgolf-check wacht op het laadscherm.

## Open

- `barge_test` (wereldtest, CI slaat hem over): 4 van 9 binnenvaartschepen varen 150 m; zeven spawnen in de Reitdiephaven en blijven staan. Bisect: eerste slechte commit `d5329ee27` (boot glijdt langs een wal, #1699/#1700); op `41420d5f0` slaagt hij met 7 schepen. Niet gefixt; bepaal of spawnen in de haven of het glijden de oorzaak is.
- Verhaaltest, wereldchecks (3 rood, wereldafhankelijk): `all 1627 spots reachable` (missie-starts hangendekeuken in het water, kwelderselfie in een gebouw), `ways through buildings` (2 gaten, terras service) en `ring roads free of solid obstacles` (keerwand/vangrail bij 12957,7151). Niet bekeken of ze met een verse wereld verdwijnen.
- Beeldregressie: referenties verversen na een verse wereldbouw (`--ververs`) en `release/beeldregressie-bekeken.json` schrijven.
- Perf: a7 en spoor (zie boven) en de baseline invullen.

## Verhaaltest (Electron, wegwerpprofiel in `.scr`)

Run 3 (`.scr/story071c`): 45 stappen, geen NaN-waarschuwingen, radio-duck-check (#1704) en discgolf geslaagd. 3 rood, alle wereldchecks (zie Open). Run 1 had er 5 (met de radio-check en discgolf).

## Beeldronde #1702, #1703, #1705 (beeldservice lokaal, 1280x720, door mij bekeken)

12 scenes gemaakt in `.scr/beeld071/beelden`.

- #1705 woningbord: opgelost. De lijst toont verschillende oppervlakten en kamers (131, 150, 142, 154 en 220 m2; 4 en 6 kamers).
- #1702 inbraak: `p07-inbraak-bewoner` en `p07-inbraak-neer` tonen nog steeds een leeg grijs vlak met alleen de speler en een deurkruk, geen kamer en geen bewoner. NIET opgelost. `p07-inbraak-deurprompt` geeft nu wel een beeld (de straat voor de deur), maar met een onpassende "Nieuw voertuig"-melding en zonder zichtbare deurprompt.
- #1703: `voetbal-euroborg-binnen-noord` toont het stadion van binnen (veld, doelen, scorebord; tribunes als vlakke groene vlakken zonder zitplaatsen). `voetbal-euroborg-binnen-oost` staat binnen maar kijkt tegen de tribune, met alleen de veldrand in beeld. `scene-veldvoetbal` toont een kade met paaltjes en een gracht, geen veldje: NIET opgelost. `samen-heli-gast` toont een dak van boven, zonder helikopters of ringen: NIET opgelost. `p12-vaarlijn` slaagt nu (geen "geen boot gemaakt") maar toont een brug met HUD en geen boot in beeld. `golf9-uitzending-zijlijn` toont voetballers; de uitzendbalk is niet te zien.
- Niet bekeken: `p07-inbraak-lockpick` en `woningbord-huren`.

## Niet getest

Beeldregressie en world met een verse wereld; `--verify` groen; volledige `test_all` (licht en electron); de Electron-sweeps; de Windows-exe. De reviews zijn een steekproef.

## CI

`ci/integratie` (`1c6e66750`): Tests geslaagd en beeld geslaagd (run 49371245444 en 49371245147). Het standdocument zelf staat in een latere lokale commit, niet gepusht.

## Vervolg (15-12, integratie-0.73 op 45fe2ee6f)

Gemerged: golf19-regelaudit, golf19-vaarnet, golf19-scenes en v072-gate-sneller (ADR 0071, geen botsing; geen conflicten). Lokaal groen: import_cycles, empty_catch (389), spec_check, text_audit, hostonly_audit, docs_index, kanalen, release_ci_bewijs, vaar_glijden, levendestad_wereld en `barge_test` (19/19, 7 schepen: de vaarnet-fix lost het open punt op). CI op `ci/integratie` (45fe2ee6f): Tests en beeld groen.

Wereld: een verse bouw zonder netwerk lukt (`npm run stage` in desktop, 82 packs, 3221 tiles, 30 min). Voorbehoud: de corridor meldt 385 tegels zonder lokale cache (`fetch_corridor.py` is netwerk en is niet gedraaid).

Perf: NIET gehaald en niet opgelost. De machine meet sinds 23:55 ruim twee keer trager dan bij de eerste gate-run (foot avg 53-56 ms, gpu 38-41 ms, tegen 27,9 en 22,7), ook met de oude bouw van golf19-scenes en de oude wereld: dus geen coderegressie maar de machine (GPU blijft op 430-600 MHz in P5, 20-50% belasting). De cijfers (a7 p95 83 ms) zijn daarom niet bruikbaar voor de norm. A/B (ronde 1 van 3, a7): `perfoff=boomwind` en `perfoff=horizon` veranderen de hoofdthread-CPU per frame niet (36,4 / 36,2 / 35,5 / 36,1 ms): de twee verdachten uit de review zijn niet bewezen. Er is geen perf-wijziging gedaan en de baseline is niet vastgelegd.

Niet gedraaid: visual (48 afwijkende beelden beoordelen), de gate zelf, de AI-review op de definitieve HEAD en `--verify`. Status: nog ROOD/onvolledig.
