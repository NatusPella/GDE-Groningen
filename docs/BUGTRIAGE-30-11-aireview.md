# Bugtriage 30-11, AI-codereview van 0.67.0 (de 25 belangrijke bevindingen)

Branch `ai-review-30-11` vanaf origin/main 3615f3b1d. Bron: `AI-REVIEW-2026-11-30` (diff v0.66.0..3615f3b1d, 25 belangrijke bevindingen). Elke bevinding is tegen de code gelegd. Geen Electron of Chrome gestart; niets in beeld of gehoord. Geen push of merge.

De niet geverifieerde chunk c029 (tegenlezing mislukt) bevat twee bevindingen (lobbyui `watch()` en loopbaanhandel `zetTerug`); beide zijn dezelfde als nummers 2 en 3 hieronder en beide zijn echt gebleken.

| Nr | Bestand | Oordeel | Wat gedaan |
| --- | --- | --- | --- |
| 1 | `cutscenes.js` 596, regex `/^L(d+)/` | echt | Backslash hersteld (`\d`). Test in `cutscene_shots_test`: een kortere flatScene (mem, brief) houdt geen shot voorbij de laatste regel. |
| 2 | `lobbyui.js` 604, gestapelde `onstatus` | echt | `koppelHandler` vervangt een eerdere handler van dezelfde lobby (de externe handler eronder blijft), ook voor `onevent`. Test in `lobbyui_consent_test`. |
| 3 | `loopbaanhandel.js` 94, betaling na `zetTerug` | echt | Bij heropenen blijft de oude poging staan onder `id@koper`; `afrekenen` en `totalen` zoeken daar ook. Twee tests (late betaling, en met een tweede koper op het heropende aanbod). |
| 4 | `missionstory.js` 173, dubbele sleutels `joost` en `eppo` | echt | Beide waren dezelfde persoon: `joost` (agent Joost Ensing) en `eppo` (de variant met `age: old` won al). De verdwenen eerste definities zijn verwijderd, het uiterlijk dat al gold blijft (geen wijziging voor saves of dossiers). Test: dubbele sleutels in het NPC-register falen. |
| 5 | `modularpeople.js` 317, `EYE_V` | echt | `EYE_V` telt de iris met middelpunt (4 + IRIS_SEG + 2 + 4). Test `modularpeople_warm_test`: warm gezicht = 36 extra vertices, ook met pet. |
| 6 | `notifydirector.js` 132, regex `/s+/g` | echt | `\s+`. Test met een `s` in de tekst in `notifydirector_test`. |
| 7 | `notifydirector.js` 87, minuutlimiet ook voor belangrijk | weerlegd (commentaar was fout) | `docs/MELDINGEN-21-11.md` en de test zeggen: de limiet geldt voor alle niet-kritieke categorieen. Alleen het commentaar bij `PROFILES` is gelijkgetrokken. |
| 8 | `parcelambiencelive.js` 26, decor bij een medespeler | echt | `isOwned` telt ook de claim van een medespeler (`claimOfKey`): geen decor op percelen van een medespeler, host en gast zien hetzelfde. Test `parcelambiencelive_test`. |
| 9 | `planecockpit.js` 103, toetstokens in de hint | echt | `toetsTekst` zet `{W}` om in de toetsnaam van de speler (planeflight geeft de naamfunctie mee). Test `planecockpit_test`. |
| 10 | `story.js` 321, rangscene van een dienst | echt | `dienstRang` (nieuw `dienstrang.js`): de scene wacht tot het kalm is en speelt precies een keer. Test `dienstrang_test`. |
| 11 | `stuntavond.js` 266, slalomstand gedeeld | echt | `slalomStap` houdt `seen` en `passed` per rijder bij. Test in `stuntscore_test`. |
| 12 | `buspop.js` 100, dienstbus verdwijnt | echt | `lijnBezet` wordt gecontroleerd voordat de dienstbus wordt weggehaald. Test in `busspawn_test` (faalde eerst). |
| 13 | `script.json` 9440, `Grunn` in M09.3 | echt, niet gewijzigd | Beide regels zijn ingesproken (`manifest.json`, `tts.json`); de opdracht is alleen niet-ingesproken tekst te wijzigen. Voorstel voor een volgende TTS-ronde: `Stad` in plaats van `Grunn` in beide regels (bron: `docs/verhaal/nieuw/09-script-akte2.md` 312 en 313, `gronings_spoken.json`). Blijft open. |
| 14 | `reviewcache.mjs` 37, `cache.put` gooit | echt | `reviewChunks` vangt de weigering af (waarschuwing, review gaat door). Test in `ai_review_test`. |
| 15 | `bike_wheels_test.mjs` 1, voornaam in commentaar | echt | Naam verwijderd. Elders in scripts, game en docs staat die naam niet (alleen de kerknaam Pauluskerk). Git-geschiedenis blijft zoals hij is (herschrijven vraagt akkoord van de eigenaar). |
| 16 | `gemini_tts.py` 214, 429 zet de run op Flash | echt | Het slagende model staat per clip in een thread-local; `CURRENT` blijft Lite. Test `gemini_tts_test` (met nepnetwerk, slaat over zonder Python). |
| 17 | `gemini_tts.py` 137, dialectterugval gelogd als Gronings | echt | `logged` zet `lang: nl` bij de terugval (met de markering `dialect-nog-te-doen`), zodat de test en een volgende run de clip als nog te doen zien. |
| 18 | `onscreenkeyboard_test.mjs` 326 | echt | Na het ingevoegde blok opent A het toetsenbord opnieuw, dus de controle op de echte toets bewijst weer iets. |
| 19 | `visual_qa.mjs` 113, `--goud-bijwerken --only` | echt | `behoud` wordt meegegeven bij `--only` (of `--goud-behoud`): de gouden punten van andere scenes blijven. Geen automatische test (vraagt een echte run). |
| 20 | `storymigratie_diepte_erf_veld_test.mjs` 36 | echt | Regex hersteld (`\bijs\b`, `\b\d{1,2} (augustus\|september)\b`); de oorzaak was een backspace in plaats van `\b`. |
| 21 | zelfde bestand 37 en 38, `split(/s+/)` | echt | `\s+`. De herstelde telling toonde twee Tammo-beurten van 9 en 11 woorden (twee korte zinnen); de eis is nu "hooguit 8 woorden per zin". De tekst is niet gewijzigd. |
| 22 | `tts_dayroutine_extract.mjs` 2 | echt | Het script schrijft nu precies het gecommitte bestand (bestandsnaam uit spreker en md5, alles standaard-Nederlands). Test `tts_dayroutine_extract_test`. |
| 23 | `building_road_overlap_audit.mjs` 84 | echt | `fileURLToPath`; dezelfde fout stond in `ds3_tokeniseer.mjs`. `building_on_road_audit.mjs` 15 was al goed (alleen `/C:` wordt aangepast): niet gewijzigd. |
| 24 | `horecazaken_audit.mjs` 45 | echt | De duplicaatcontrole loopt over 3 cellen in elke richting. Test `horecazaken_audit_test`. De juiste audit vindt 2 paren dubbele namen binnen 150 m in `game/horecazaken.json` (deur ligt tot 28 m van de plek, de bouwer dedupliceert op de plek). Niet aangepast: het register moet uit de bouwer komen (`--check`) en dat vraagt de echte wereld. Open. |
| 25 | `web.js` 212, merknamen in de geluidsmelding | echt | Melding zonder merknamen; dezelfde merknaam stond op de startpagina (`web/start/index.html`). Test `web_opus_notice_test` aangepast. Het blokkerende item over `oudwoude.js` (three van de CDN) is een valse melding en blijft staan. |

## Extra: verdwenen backslashes en backspaces

Op verzoek is gezocht naar hetzelfde patroon (tooling-valkuil: een backslash verdween of `\b` werd een backspace-teken). Gevonden en hersteld:

- `\s+` zonder backslash in `notifydirector.js`, `hoofdmenu_test`, vier `scripts/qa/*.page.js` (de QA-pagina's plakten letters s weg uit hun uitvoer) en de erf-veld-test.
- `\d` en punten in IP-regexen van `lobbyui_consent_test`, `samenspelers_test` en `scripts/coop/coop.page.js` (de test "geen IP-adres in het rapport" bewees niets).
- 46 backspace-tekens (0x08) in 22 testbestanden waar `\b` hoorde; ze zijn terug naar `\b`. Daarmee werden controles weer echt (o.a. `hud_test`, `hud_kleuren_test`, `tekstdieet_test`, `snackstory_test`). Twee ervan faalden pas daarna: `hud_test` en `hud_kleuren_test` keurden commentaar (`#998`) als losse hexkleur; ze strippen nu eerst CSS-commentaar.
- Een scan van alle bron- en documentbestanden op stuurtekens (behalve tab en regeleinde) vindt er nu geen meer.

## Niet getest of niet bekeken

- Niets in beeld of gehoord; de regressies zijn alleen met de genoemde node-tests bewezen.
- `visual_qa` (nr 19) en `horecazaken_audit` op de echte wereld (nr 24) zijn niet gedraaid.
- De waarschuwing in het rapport over TTS-regels (nr 13) is een voorstel, geen wijziging.
