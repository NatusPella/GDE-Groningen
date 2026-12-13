# Stand golf3-p29 (verhaalsquad): canonbesluiten 13-12, issues #1596 en #1597

Branch `golf3-p29`, worktree `.claude/worktrees/golf3-p29`, laatste commit `fe1b46c5c`. Bron van de opdracht:
`docs/CANON-BESLUITEN-13-12.md` (15 besluiten), de audit (samengevat in #1596) en #1597. Dit bestand is de overdracht.

LET OP: dit bestand hoort in `docs/golf3-p29-STAND.md` van de worktree golf3-p29. De Write-tool van de sessie weigerde dat
(haak: de sessie hoort bij een andere worktree). Commit `fe1b46c5c` zette de rij al in `docs/README.md`; het bestand zelf moet
er nog bij (kopieer dit bestand erheen en commit), of de rij moet weer weg.

## GEDAAN (bestand, test, commit)

Commits, oudste eerst:

1. `37e2e6198` akte 1-2 en de dieptescènes: besluiten 1, 2, 3, 7, 10, 14; dubbele achternamen; loket zonder Jelle.
2. `e90917d45` akte 3-6 en de slotscènes: besluiten 8, 9, 11, 13, 15; kalender; stoplappen; regiehaken.
3. `db34f8380` naamkaarten, leads, dossiers, aanwijzingen (besluiten 2, 4, 5, 6, 7, 13), MERKENREGISTER, Kiezelweek.
4. `fe1b46c5c` alleen de README-rij voor dit standbestand.

Per besluit: wat is herschreven (scène-id's uit `docs/verhaal/nieuw/09-script-*.md`; `game/storydata/script.json` is gebouwd met
`node scripts/build_story_data.mjs`, nooit met de hand).

| # | Besluit | Gedaan in | Nog open |
|---|---|---|---|
| 1 | Kraak (M06) op stap 222; M05 kondigt hem aan zonder datum | M05.3 (geen "vannacht"), M04.3 (Sjoerd zei het na de fietsrace), M06.3 (Jelle: "Een museum zonder bal zoekt een nieuwe bewaarder"), T1-app, M10.5 (geen zender), M15.5 (de koffer, niet de bal), h12y-bewaking, h12d-joost, h12d-plattegrond (alles "drie minuten", Sjoerds versie is leidend), h12y-omroep (Rikus en Jelle vóór de kraak), N9-lead, d10x-tjeerd (zoekt een oud busje op een dijk, niet "twee Stadjers in het zwart"), M18.1/M18.3/M26.2 (tien dagen vóór de kraak), leads M06 en M18, aanwijzingen M18, R2.0 verplaatst naar de start van M07 | PARTS-recaps ("Dat was akte N") en de titels van R1.3/R3.3 niet nagelopen |
| 2 | Tessa: erf bij Siddeburen, zomers bij Mem; biecht M22.4 is verdieping | N5 ("Zo'n erf ken ik. Ik melk sinds mijn achtste."), M09.1 ("heeft kippen"), O4, O5, M22.4 ("Bij Mem was ik gewoon famke", "het was van mij alleen"), B5, h4x-melken, h5d-melken.2, naamkaart Tessa, aanwijzing M22 ("Famke"), dossier Tessa en haar ouders (Siddeburen) | `docs/personages.md:83` en de canon-docs (zie VOLGENDE STAPPEN 1) |
| 3 | Toeval: alleen "Tammo at Oma's eierballen" en "Oma kocht eieren bij Hindrik" blijven | N5 (Hindrik kent Tessa niet van vroeger: "Kijk haar staan. Dat meisje begrijpt koeien."), O4 (geen "naast haar"), M22.4, h5d-melken.2 (raadsel afgesloten met de grap over Geesje) | Tammo's oudoom: niet gevonden in de speltekst; relaties in het dossier niet nagelopen |
| 4 | Stien: 70, Veendam | dossier `frituurmentor` (was Sietske Haarsma, 63, Haren), relatie | - |
| 5 | Anneke: Siddeburen; Aaltjes bieten naar een ander erf | h10x-bieten en h10x-balen naar hoeve Zeldenrust (`ZELDENRUST` in `storyarc_loopbanen.js`, zelfde coördinaat als h5d-melken), h10x-boerderij gesproken door ANNEKE, regie-cast mee | plek niet in beeld gezien |
| 6 | Klaas schipper in Zoutkamp; Oma aan de Noorderhaven | kaart Klaas (`storyarc_basis.js`, `characters.js`), dossier Oma (Noorderhaven), h3x-soep (Beppe is "in Stad", kaart "Tammo's oma") | Geesje "schoolvriendin" tegen "van de kerk": niet gedaan |
| 7 | Mem is Jelles oma | bio Jelle (kleinzoon/oma), ondertitels `subtitles.js` (Jelle zegt in de vertaling "Oma", Tessa "Mem") | `01-akte1.md:154`, `02-akte2.md:171,177`, `04-akte4.md:124`, `05-akte5.md:126,130` zeggen nog "moeder" |
| 8 | Jelle eerlijke concurrent; "Hij koopt door." blijft | E2 (Hereweg, molen, Oldenhuis eruit; nieuwe opzet: "Vanochtend kocht hij een frituurpan. Eén. Hij noemt het een begin."), M26.18 ("Wat ik kocht, geef ik terug. Maar ik blijf bakken."), O11 ("Ik haal hem zelf."), O12 ("Jelle wil ze ook."), finalekaart | F6 houdt de Hereweg als eerlijke wedstrijd om een standplaats (bewust) |
| 9 | Beste eierbal wint de bal-erkenning; standplaats los (artikel zes) | M25.3 ("Wie wint, krijgt zijn naam bij de bal."), M26.2 (Berend: de Snackprijs is een naam op het bordje; de standplaats staat in het reglement van 1953) | C00.2 ("wij krijgen die standplaats") blijft: het duo denkt dat, M26.2 corrigeert het |
| 10 | Twist is "Tessa wil een wagen" | O1 ("Als het een wagen was…", "Niemand. Het is een tekening."), W1 ("Het is een pannetje, Tammo. Geen plan."), h3-borrel (kraam), h11-inschrijving (kraam, "We hebben een pannetje."), M20.5, M21.3/M21.6, M21.4, F1 ("Ik wil een wagen, Tammo."), mijlpaal `het-recept` | M22 (luik in de Escapade) is ongewijzigd, zie BESLUITEN |
| 11 | F4, F5, gewone vrijdag blijven; F3, bankje, kaart-dubbeling eruit of samen | F3 ingekort van 21 naar 10 regels, h16-bankje zonder "We zijn samen", E1/E2/E3 gesnoeid (finalekaart 35 naar 31 regels), F4 ("Vanaf morgen sta ik daar."), "Kon minder." weg uit M30.6 en h15-brief | de stappen F3 en h16-bankje bestaan nog, zie BESLUITEN |
| 12 | "Grunn" voor de stad alleen Tammo en Rikus | M09.3 (Tessa: "In Stad"), Ypie ("uit Stad"), Sjoerd h3x-verhuizing ("Heel Stad verhuist") | niet elke Tessa-regel met "Grunn" nagelopen (akte1:777 en akte5:179 bedoelen de provincie en blijven) |
| 13 | Verzonnen namen | Traumaheli Noord (was UMCG als werkgever), Loodsdienst Wadden / de loodsdienst (was Loodswezen), de oude tabaksfabriek en Robotkok Pannenkoek 3000 (was Niemeyer), "de stand bij het stadion" (was naast de Euroborg); rijen in `docs/MERKENREGISTER.md` §6 | Euroborg blijft als stadion voor de wedstrijden (decor); "het helidek van het UMCG" blijft (plek) |
| 14 | Duiven en Tammo: één regel | h3-bert: "Je loopt als je opa. Die voerde ze veertig jaar. Een duif vergeet dat niet." | - |
| 15 | Sander krijgt een afloop | E3: "Sander Poelman wacht nog op veertig eierballen. Hij noemt het een pre-order. Tessa noemt het: bovenaan de lijst."; h10x-stand: "Jelle huurt mij per uur." | - |

Auditpunten zonder nieuw besluit: buurvrouw Wiersma heet Sikkema, conciërge Boelens heet Venema (de sprekertabel in
`build_story_data.mjs` houdt de oude clipnaam); h2x-loket gesproken door de LOKETBEDIENDE; h11y-jury door Berend (Hoving "gaat op
reis"); Hindrik is in N5 nog niet weg ("zodra er een kamer vrij is"), h4x-bel is zijn afscheid; "Ik zeg niks" weg bij Koos, Henk
(2x) en vier keer bij Rikus; "een mening" weg in L1 en bij Gea; dagnamen en datums weg uit R3.0, R3.3, R4.0, M16.5, M18.x,
h5-mand, h6-cafe (ankers 14 en 28 augustus blijven); "Dan pas jij erbij."; Kiezelweek in `achievements.js`, `characters.js`,
`missionlanes.js`, `missionrequirements.js`, `sidejob_fietsdepot.js`, `sidejob_verhuizing.js`, `storyarc_basis.js`,
`scripts/tts_sidejobs.json`, `scripts/gronings_spoken.json` (nieuwe sleutels ernaast; de oude blijven voor de bestaande clips).

De controle "M27.2 Mijn oma / Mijn moeder": Willemien (67) spreekt over een foto uit 1953 van haar eigen moeder en Trijntje.
Het gaat niet over Mem en Jelle; "Mijn moeder" is juist en blijft (haar oma kon in 1953 geen tiener zijn).

Gesproken regels: script.json ging van 3541 naar 3465 regels met opname en van 87 naar 147 gesproken regels zonder opname
(64 stille appjes niet meegeteld). Dus ongeveer 60 nieuwe of gewijzigde gesproken verhaalregels wachten op een opname, plus drie
bijbaanregels met Kiezelweek. Het exacte aantal volgt uit stap 2 hieronder.

Tests die groen waren na `db34f8380`: storydata_test, story_names_test, characterdossiers_test, character_consistency_test
(basislijn één regel korter), akte5_test, akte5_slot_test, h11h16_tekst_test, akte3_beats_test, cutscenes_akte4/akte6/h11h16/
h1h3/h4h6/h5h14/kort_test, loopbaandienst_regie_test, regie_diepte_*_test, regie_h7h10/u40/u40_h4h11h12/wadden_test,
verhaal_akte2_perfect_test, storymigratie_*_test, story_pace_test, story_elective_test, calendar_test, keuzewerk_test,
merkenregister_check, gronings_spoken_test, romance_pace_test, openingfilm_test, snackrang_test, career_chains_test.

## BEZIG

Niets half: de werkboom is schoon op `fe1b46c5c`. Gestopt omdat de schrijfhaak van de sessie schrijven in deze worktree weigert.

## VOLGENDE STAPPEN

1. **Dit standbestand plaatsen** als `docs/golf3-p29-STAND.md` en committen (de README-rij staat er al).
2. **TTS-lijst** `scripts/tts_jobs_verhaal_p29.json`: elke regel van `game/storydata/script.json` met `textOnly: true` en
   `channel !== 'app-stil'` die in de versie van commit `76f6b1d1e` een opname had of nog niet bestond. Vorm: zie het ene
   bestaande item en `scripts/tts_lines_list.mjs` (CAST per spreker). Plus drie bijbaanregels met Kiezelweek
   (`sidejob_fietsdepot.js:29`, `missionlanes.js:24`, `sidejob_verhuizing.js:87`). Daarna `docs/verhaal/TTS-RONDE-P29.md`
   bijwerken, `node scripts/voice_coverage.mjs --quiet` draaien en het tekort noteren. GEEN opnames draaien.
3. **Canon-docs bijwerken** (alleen proza): zoek met
   `grep -n -i "zeven plekken\|naast Mem\|steeds verhuisd\|zijn moeder\|Hereweg\|krijgt de bal\|wint de standplaats\|12 augustus\|17 augustus" docs/verhaal/nieuw/0[0-5]*.md docs/personages.md .specs-fire/standards/verhaal.md`
   en zet elke treffer gelijk aan de tabel hierboven. Feitenblad `verhaal.md:94`: de kraak is tien dagen na 12 augustus, niet
   op 17 augustus. Test: `node scripts/spec_check.mjs` (tellers met `--write`).
4. **CHANGELOG** onder `[Unreleased]`: Nederlandse regels voor de speler (verhaal volgt de canon van 13-12; nieuwe namen;
   Kiezelweek), met de regel over Samen spelen: het verhaal is van wie het spel opende, een gast leest dezelfde tekst.
5. **#1597** (nog niets gedaan): gast die gepakt wordt in gepaktinzet (per speler, ADR 0069, begin bij `coopgastneer.js`);
   Bezit-ontgrendelingen (safehouse, snelreis, korting) met de balans in een test; een kleine handeling per reisstap waar dat
   zonder stapverplaatsing kan; p29-beeldscenes in `scripts/beeld/scenes.json`; `icon_sweep_test` (7 spelerteksten met een losse
   toets) nagaan op integratie-0.73 en repareren.
6. **Afsluiten**: comment op #1596 en #1597 bijwerken en het rapport onderaan dit bestand.

## BESLUITEN EN VALKUILEN

**Stem.** Korte zinnen, geen uitleg na de grap. Tammo zegt hooguit acht woorden per nieuwe regel (`character_consistency_test`
toetst dat) en spreekt geen Fries. Tessa regelt en benoemt; ze zegt "Stad", nooit "Grunn" voor de stad. Jelle praat in
vergunningen en juristen en blijft stijf tot F4. Rikus meldt droog en eindigt niet meer standaard op "Ik zeg niks" (alleen nog
waar het de pointe is). De grap zit in de tweede zin: "Een boer mist een schaap. Het schaap mist niks.", "Eén. Hij noemt het een
begin.", "Het is een pannetje, Tammo. Geen plan." Schrap liever dan toevoegen: elke gewijzigde regel verliest zijn opname.

**Open vraag voor de eigenaar (besluit 10).** Mijn lezing: de twist is dat Tessa in F1 toegeeft dat ze een wagen wil; de vroege
verklappers zijn weg. De missie M22 ("Een luik erin": het luik gaat in de Escapade) en Rikus' ingesproken regel in E2 ("een
blauwe frietwagen op een rode Escapade") zijn NIET gewijzigd: dat is spelmechaniek en een 3D-model, geen tekst. Leest de
eigenaar "de Escapade wordt niet de wagen" letterlijk, dan is M22 een bouwklus.

**Open vraag voor de eigenaar (besluit 11).** De stappen F3 en h16-bankje zijn ingekort, niet verwijderd: een stap weghalen
raakt saves, `ELECTIVE_STEP_IDS` (strikt getest), de kalender en een dertigtal bestanden. `akte5_slot_test` eist in F3 de zinnen
"Het recept van 1953", "Hier tekenen. Allebei. Dan is het van jullie." en "De wagen is van jullie"; `h11h16_tekst_test` eist
"De Gerda"; `storymigratie_h11h16_test` eist minstens vier regels in h16-bankje. De aftitelkaart haalt terugblikgrappen uit E1
("met een vinkje", "duiven staan weer in de rij"): die regels moeten in E1 blijven. `PARTS.ontzet.card` moet woordelijk
E1+E2+E3 zijn (`akte5_test`).

**Bouwregels die je anders een uur kosten.**
- Een `[BEHOUDEN]`-regel waarvan de tekst wijzigt moet `[NIEUW]` worden, anders faalt de bouw.
- `game/storydata/humor*.json` hangt aan regels: wijzig je zo'n regel, dan moet een van de varianten in de bron blijven staan
  (M05.3 "Eerst wachten.", M12.4 "Dan weten we waar we vannacht moeten zijn. Hier.", E1).
- Radio-, app- en overgangsscènes hangen aan de stap waar ze in het md-bestand NA staan; tussen twee scènes van dezelfde stap
  geeft dat "start" van die stap (zo is R2.0 naar M07 verhuisd).
- Regiehaken (`on: '...'` in `game/js/cutscenes*.js` en `cutscenesfx.js`; in `cutscenes_depth_h5h6h12.js` als array) moeten het
  begin van een regel in dezelfde scène zijn. Na elke tekstwijziging: de cutscene- en regietests hierboven draaien.
- Een nieuwe spreker in een scène moet in de `cast` van de regie staan (Anneke, loketbediende, Berend zijn zo gewisseld).
- Een opgeloste afwijking moet uit de basislijn: `node scripts/character_consistency_test.mjs --write-baseline`.
- `09-script-u40-kennismaking.md` wordt gegenereerd: wijzig `game/js/u40_kennismaking_data.js` en draai `node scripts/u40_script_export.mjs`.
- Een Friese-ogende regel (ook alleen het woord "Mem") heeft een ondertitel nodig in `game/js/subtitles.js` (FY).
- Backslashes in scripts via Bash worden gemangeld: schrijf scripts met de Write-tool.

**Al rood vóór dit werk (niet van p29):** cutscene_sfx_test (story-M18.8 en M18.9), loopbaandienst_test (h10x-stand: duur per
ronde), playtime_table_test (teller prestaties), text_audit (CHANGELOG en missionsdata_zij2.js), tekst_kwaliteit_audit_test
(sidejob_vracht.js, snackui.js), docs_index_test (drie docs van anderen). Dat ze al rood waren is afgeleid uit wat p29 raakte,
niet gemeten op de basiscommit. `merkenregister_check` was rood op automerk "Lauwers"; dat is opgelost met een rij in het register.

**Niet gedaan, bewust.** De leads met "boerderij De Zonnehoek" (`storyarc_depth_h5h6h12.js:46`, `storyarc_u40_h5h9h15.js:22`):
de klus ligt echt bij de Zonnehoek in Hoogkerk, dus de naam vervangen door Zeldenrust zou de bestemming tegenspreken. De stap-id
`h12y-oogtv` is niet hernoemd (saves; de speler ziet hem niet).

**Niet gemeten of gezien.** Niets is in beeld of geluid bekeken (geen Electron). De nieuwe plek van h10x-bieten en h10x-balen
(Zeldenrust) is alleen als coördinaat gezet. De ingekorte regie van F3 en h16-bankje is alleen door de haaktests gehaald. Geen
volledige suite gedraaid; spec_check en voice_coverage zijn na de laatste commit niet gedraaid.

## RAPPORT

Alle 15 besluiten zitten in de speltekst en de verhaaldata, met twee lezingen die de eigenaar moet bevestigen (10 en 11). Niet
af: de TTS-lijst, de canon-docs, de changelog en alles van #1597.

## STAND NA OVERNAME (volgende sessie)

Gedaan: (1) dit bestand in docs; (2) `scripts/tts_jobs_verhaal_p29.json` met 133 jobs (128 verhaalregels die nu `textOnly` zijn en in
76f6b1d1e een opname hadden of nog niet bestonden, plus 5 bijbaanjobs met Kiezelweek), `docs/verhaal/TTS-RONDE-P29.md` bijgewerkt,
`--dry-run` geeft ca. 633 s en $0,095; 5 regels wachten op een Groningse spreektekst (D1, M09.1, M18.9 x3, zie `tts_waiting.json`);
`voice_coverage --quiet`: nieuw verhaal 3465/3465 ok, 211 alleen tekst, totaal 5555/5583 (28 zonder stem bestonden al: boerenrangen en hints).
(3) canon-docs (00-OVERZICHT, 01, 02, 03, 04, 05, personages.md, verhaal.md-feitenblad) gelijkgezet; `spec_check` 0 fouten.
(4) CHANGELOG-regels onder [Unreleased], tekstaudit terug op 24 bevindingen. Open vragen voor de eigenaar: #1645 (besluit 10) en #1646 (besluit 11).

Zes rode tests, gemeten op basis 76f6b1d1e en op de tip: alle zes waren al rood op de basis (cutscene_sfx_test 4/1576 met M18.8 en M18.9,
loopbaandienst_test h10x-stand, playtime_table_test tellers prestaties, text_audit (24 bevindingen op beide, toegestaan 366 maar exit 1),
tekst_kwaliteit_audit_test (sidejob_vracht.js, snackui.js), docs_index_test: op de tip drie docs van anderen, op de basis ook CANON-BESLUITEN). Niet van p29.

#1597 is kosten-L (reisstap-handelingen, Bezit-ontgrendelingen met nieuwe mechaniek, gepakt voor een gast, eerste-uurbesluit, pittig-punten):
niet klein en niet gedaan; begin bij `coopgastneer.js` (gepakt per gast, ADR 0069) en bij de balanstest voor Bezit-ontgrendelingen.
Nog niet bekeken: niets in beeld of geluid; de bestandsnamen van de TTS-lijst volgen de bestaande hashing en zijn niet opgenomen.
