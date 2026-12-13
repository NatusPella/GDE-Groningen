# golf9-voetbaltv: stand (#1179, voetbal als uitzending)

Branch `golf9-voetbaltv`, vanaf `integratie-0.73`. Niets gepusht of gemerged.

## GEDAAN
- Slice 1: de wedstrijd kijken zonder te spelen. Knop **Uitzending** op de wedstrijdkaart bij de Euroborg (`footballkickoffflow.js`, `footballkickoffui.js`, toets 3 op de kaart), `launchKijkMatch` in `voetbal.js`.
- `game/js/voetbalkijken.js` (puur): Terpzender Sport zendt in blokken van 330 s een wedstrijd uit tussen twee verzonnen clubs; de wedstrijd hangt alleen van het bloknummer af (seed, vaste stap 1/30 s, geen mensen in de sim). Host en gast die nu kijken zien dezelfde wedstrijd zonder netverkeer; wie halverwege afstemt wordt stil naar het juiste moment gespoeld. Is de wedstrijd van het blok voorbij, dan komt er een melding met de tijd tot de volgende.
- Volledige tv-regie voor de kijker (cuts `uitzending`, tenzij de speler camerawissels heeft uitgezet), herhaling na een doelpunt terwijl de uitzending doorloopt, commentaar van Hilbrand en Roelie (bestaande regels, zelfde seed bij iedereen).
- Balk onderin beeld met kaarten, wissels en doelpunten (ook in gewone wedstrijden): `balkVan`, `balkVoeg`, `balkTik`, `balkHtml`; laag en stijl in `voetbaltvlayer.js` en `voetbaltv.css`; omroepkop "Terpzender Sport · live · minuut".
- Geen beloning, geen voortgang, geen opslag; Esc stopt.
- Test: `scripts/voetbal_kijken_test.mjs` (11 groepen, incl. gelijke stand bij andere framerate, afstemmen halverwege, 60 blokken passen in het blok, balk, kaartflow, bronscan). Groen erbij: `football_kickoff_test`, `voetbal_uitzending_test`, `voetbal_test`, `voetbal_samen_test`, `coop_coverage_audit(_test)`, `ds_tokens_test`, `lineendings_test`, `spec_check`, `undef_check`, `import_cycles_test`.
- Docs: `docs/COOP-GAST.md` (Samen-regel), `scripts/coop_coverage.json` + matrix, changelog `[Unreleased]`, beeldscene `golf9-uitzending-zijlijn` in `scripts/beeld/scenes.json`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Kijken als de host met gasten in de sessie: E nodigt dan iedereen uit voor spelen en de kaart komt niet; een eigen toets of prompt voor kijken naast de uitnodiging (`voetbal.js` `interact`, `wedNodigUit`). Test: bronscan plus pure keuzefunctie.
2. Kijkoverzicht: een regel "Volgende uitzending over mm:ss" op de wedstrijdkaart of poort (`voetbalkijken.js` `kijkTotVolgende`, `footballkickoffflow.js` kaartModel). Test: uitbreiding `football_kickoff_test`.
3. Eigen commentaar voor de uitzending (aanloop, "u kijkt naar blok ..."), nieuwe regels in `scripts/tts_jobs_golf9-voetbaltv.json` (geen opnames) en in `voetbalcommentaaromroep.js`; `voice_coverage` en `voetbal_uitzending_test` erbij.
4. Kaarten en wissels in de snapshot voor een gast in een gewone Samen-wedstrijd, zodat de balk daar compleet is (`voetbalmatch.js` snapshot, `guestEvents`); test in `coopwedstrijd_voetbal_test`.
5. Totaalshot en herhaling in de kijkregie aanscherpen na beeldronde (camerawissels op herhaling, extra herhaling na rode kaart).
6. Beeldronde: scene `golf9-uitzending-zijlijn` draaien en de balk, de kop en de knop beoordelen.

## BESLUITEN EN VALKUILEN
- Eén gedeelde klok in plaats van netwerkverkeer: de blok-uitzending is bewust een wandklok (Date.now). Klokken van machines kunnen een paar seconden verschillen; dat is acceptabel voor een uitzending.
- De sim loopt in vaste stappen (`KIJK_STAP`); `tikWedstrijd` begrenst dt op 0,1 maar dt maakt in kijkTik niet uit. De sim heeft geen `Math.random`; blijft zo, anders breekt "iedereen ziet dezelfde wedstrijd" (de test bewaakt het).
- Bestanden in deze repo zijn CRLF in de werkboom; edits via scripts moeten dat bewaren.
- `docs_index_test` faalt al op andere STAND-documenten van de golven (niet van deze branch).
- Wat canon of constitution raakt is niet aangeraakt (verzonnen clubs en omroep, geen leed, geen opslag).

## Niet in beeld gezien
Alles: de knop, de camera's in kijkmodus, de balk, de kop, het afstemmen halverwege en het commentaar. Geen Electron gedraaid; alleen pure tests.
