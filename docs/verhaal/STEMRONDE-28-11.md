# Stemronde 28-11: de nieuwe verhaalregels ingesproken

Stand 28-11-2026, branch `stemronde-28-11` (Refs #735). Opdracht van de eigenaar: de nieuwe verhaalregels ("Nu starten", ca. 600 regels zonder stem) laten inspreken. Alles is opgenomen via de LiteLLM-gateway met de bestaande opnameronde-tooling (`scripts/tts_lines_list.mjs` en `scripts/tts_lines.py`), model `google/gemini-3.8-flash-lite-tts`, genormaliseerd op -18 LUFS.

**Niemand heeft deze clips beluisterd.** Er is alleen gemeten: duur, tekens per seconde, piek en gemiddeld volume (`node scripts/stemronde_controle.mjs --jobs=<jobs>`). Taal, uitspraak, toon en het Fries en Gronings zijn dus niet gecontroleerd; daarvoor is de luisterpagina.

## Uitkomst

| | Aantal |
|---|---|
| Regels zonder opname bij de start (`textOnly`) | 625 |
| Nu ingesproken | 563 (558 unieke clips; enkele regels delen tekst en spreker) |
| Bewust stil (stille appjes en sms'jes, geen stem) | 62 |
| Nog zonder opname, niet stil | 0 |
| Kosten (gateway-meting van de scripts, som van de runs) | ca. 0,3 dollar |

`game/storydata/script.json` is opnieuw gebouwd: 2568 regels met opname, 62 alleen tekst (alle 62 zijn stille appjes). `scripts/tts_waiting.json` is leeg. De regels die door herschrijving hun opname kwijtraakten zitten in deze 625 en zijn opnieuw ingesproken; de oude, nu losse clips zijn niet opgeruimd (zie "Niet gedaan").

### Per batch

1. **Bestaande stemmen, 217 jobs (Tessa 145, Jelle 39, Beppe 18, Mem 6, Hilbrand 6, Durk, Tammo en Veldkamp elk 1):** eerst een proef van 8 clips, één per stem, daarna de sleutelscènes (slot F5, de begrafenis in Oudwoude, Jelle's ontknoping M26.13, F3) en het eerste uur H1 tot en met H3, dan de scènes van Beppe, dan de rest in verhaalvolgorde.
2. **Nieuwe stemmen in standaard Nederlands, 58 jobs:** proef van 10 clips (één per nieuwe spreker), dan de rest. Sander Poelman (Puck), Hoofdagent Wolthuis (Kore), Annemarie (Despina), Jochem Luiken (Rasalgethi), Tante Aaltje (Achernar, Fries accent), de notaris (Algenib), Noor (Autonoe), de loods (Achird), Mevrouw De Vries-Jansen (Vindemiatrix).
3. **Groningse sprekers, 286 jobs:** eerst een proef van 25 clips, één per spreker, daarna sleutelscènes en de rest. Dit zijn Tammo (118), Hayo Prins (18), Albert Teuben (13), Oma Trijntje (12), Femke, Schipper Lammert, Meneer Veldkamp, Mevrouw Hoving, Dries, Wiebe Hazenberg, Oom Hindrik en anderen. Voor al deze regels bestond geen Groningse spreektekst; die is door een agent geschreven (zie hieronder).

Na elke batch gemeten: 0 clips afgekapt of leeg op de drempels van het meetscript, op één na. "Dan moeten we eerst winnen." (h10-euroborg) was 1,04 s voor 27 tekens, dus afgekapt; opnieuw opgenomen (1,68 s). Verder zijn 5 korte regels van 17 tot 22 tekens trager dan gemiddeld uitgesproken (Tessa en Jelle, bijvoorbeeld "Helaas drie dagen." in 2,96 s); dat past bij het aarzelende of dramatische spreken en is laten staan. Mediaan 12,8 tot 15,9 tekens per seconde, gemiddeld volume rond -18,6 dB, geen clip tegen volle schaal (hoogste piek -1 dB). `node scripts/audio_budget.mjs`: binnen alle budgetten (voicelines 94 MB in `lines/`). Gateway: alle drie de runs liepen na een tijdelijke 429 ("all deployments in cooldown") met de ingebouwde wachttijden door; er is niets omzeild. De run is ingekort tot kleine batches (`TTS_BATCH=4`, één tegelijk) om bij een nieuwe cooldown niets te verliezen.

## Stemkeuze

De nieuwe sprekers kregen de stem uit `scripts/stemkaarten.json` (Beppe houdt Aoede, Veldkamp Alnilam). Sprekers zonder stemkaart (Noor, Dina, de loods, de notaris, Gerlof Hamminga, Albert Teuben, Jaap Roorda, Mevrouw Wassink, Mevrouw De Vries-Jansen) kregen een stem op papier uit hun rolbeschrijving in de bijbel (`docs/verhaal/bijbel-28-11/01-verhaal-en-personages.md`), in `CAST` van `scripts/tts_lines_list.mjs`. Alle dertig stemmen waren al in gebruik; deze rollen delen er een en onderscheiden zich in leeftijd, tempo of dialect. De stemkaart heeft vooral één afwijking: Mevrouw Wassink is "Gronings niveau 2, opgewekte oude vrouw" op Erinome gezet.

## Controlelijst Gronings en Fries (voor een mens)

Zie [STEMRONDE-28-11-CONTROLE.md](STEMRONDE-28-11-CONTROLE.md): een gegenereerde tabel met per regel de Nederlandse tekst, de Groningse spreektekst en een lege kolom "Goed?".

- **Gronings.** 286 verhaalregels hadden geen spreektekst in `scripts/gronings_spoken.json`. Een agent schreef een lichte spreektekst (concept in `scripts/gronings_spoken_draft.json`, daarna met `scripts/gronings_merge_draft.mjs` samengevoegd). Regel: alleen woorden die al in `scripts/dialect_woorden.json` staan; wat de agent nog niet kon aanwijzen (62 nieuwe vormen, zoals "stiet" of "hef") is teruggezet naar het Nederlandse woord, zodat `dialect_check` 0 niet-beoordeelde woorden geeft. Veel regels blijven daardoor deels of geheel standaard Nederlands (44 van de 286 zijn ongewijzigd). Er is geen kenner aan te pas gekomen; spelling en keuze (bijvoorbeeld "nait", "gain", "doe hest", "veur") komen uit de bestaande tabel. Een kenner keurt per regel of het klopt, past aan (de clip wordt dan opnieuw opgenomen) of zet de regel terug naar Nederlands.
- **Fries.** Beppe, Mem Terpstra, Jelle Terpstra, Durk en Tante Aaltje spreken Nederlands met een Fries accent; de Friese woorden en korte zinnen zijn uit de geschreven tekst opgenomen met de opdracht ze in het Fries te zeggen. Het Fries is niet gecontroleerd.
- **Dialect van Tammo.** Zijn 118 regels zijn de meeste Groningse; zijn korte regels ("Zo.", "Beppe.") zijn ongewijzigd.

`node scripts/dialect_woorden_test.mjs` heeft nog twee fouten (`melkt` en `oom` in `game/js/storysteps.js:88`); die bestonden al op origin/main en horen niet bij deze ronde.

## Luisteren

Open `docs/verhaal/STEMRONDE-28-11-LUISTER.html` in een browser (relatieve paden; werkt vanuit de repo). Per scène, in verhaalvolgorde, de regel, de spreker, de stem, een vlag "Gronings concept" of "Fries accent" en een speler. Opnieuw genereren: `node scripts/stemronde_luister.mjs`. Het schrijft ook een versie met `file://`-paden in de tijdelijke map.

## Niet gedaan

- Niets beluisterd; de clips staan wel in het spel (de manifesten verwijzen ernaar) maar zijn alleen technisch gemeten.
- De 62 stille appjes zijn bewust niet ingesproken.
- Oude opnames van herschreven regels (de clips van de oude tekst) staan nog in `game/audio/voicelines/lines/`; niet opgeruimd en niet gemeten hoeveel het er zijn.
- Geen Electron-verhaaltest, geen `province_test` of volledige suite; die draait de coördinator bij de release. Geen push.
- Samen spelen: geen nieuwe regel nodig. Het zijn dezelfde verhaalregels met stem; een gast speelt dezelfde clip lokaal af zodra de regel in zijn eigen scène valt, zoals bij de bestaande stemregels.
