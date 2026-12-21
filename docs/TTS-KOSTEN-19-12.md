# TTS-kosten 19-12 (opdracht eigenaar: "alle TTS gemaakt")

Budget: totaal van deze ronde maximaal $30 (stemronde #1650, goedgekeurd 19-12). Herkomst van alle opnames: TTS via de LiteLLM-gateway van de eigenaar
(`google/gemini-3.8-flash-lite-tts`, `scripts/gemini_tts.py`); de sleutel is alleen door de TTS-scripts gelezen. Kosten zijn de teller van de gateway
(`spent` van het script), niet de schatting.

| Batch | Lijst | Regels | Tekens | Kosten ($) | Cumulatief ($) |
|---|---|---|---|---|---|
| 1 | `tts_jobs_ronde_19_12.json`: Tessa-bijbaanregel (tekst veranderd van klus naar bijbaan), 16 taxi- en studentenbubbels (~m/~f), 14 vrachtnavigatieregels (`tts_vrachtnav.json`) | 31 | 1.171 | 0,014 | 0,014 |
| 2 | `tts_jobs_nl_heropname_19_12.json`: Tammo en Tessa opnieuw in standaard Nederlands waar de opname nog Gronings was (#1510, #1650) | 240 | 9.447 | 0,099 | 0,113 |
| 3 | `tts_v077_rest.json`: politie v2 tot v4 (18) en straatzinnen phrase_10 tot 33 met drie stemmen (72) (#1650) | 90 | 2.667 | ca. 0,03 (teller 0,024 plus twee afgebroken pogingen door een 429-cooldown, bovengrens 0,05) | ca. 0,16 |

Totaal na ronde 1: **ca. $0,16 van $30** voor 361 clips (ronde 2 hieronder). Eén opname kost ongeveer een halve cent of minder; de budgetgrens is dus niet de beperking.

## Controle (automatisch, niet beluisterd)

- Per clip: bestand bestaat, grootte boven 2,5 kB (kleinste 5,5 kB), duur 0,4 s of langer, tekens per seconde tussen 3 en 30 (geen stilte, geen afbreking).
- `tts_lines.py` doet zelf `voice_tailfix` (plof/ruis), trim en loudnorm op -18 LUFS; `tts_barks.py` idem.
- `voice_coverage --quiet` 5810/5810, `tts_tessa_nederlands_test`, `tts_tessa_test`, `voice_lookup_audit_test`, `cutscenes_voicedur_test`, `streetbarks_test`, `tts_v077_rest_test` groen.
- Niets beluisterd: **nog niet gehoord**. De Tammo- en Tessa-heropnames zijn in hetzelfde bestand vervangen (zelfde bestandsnaam, `lang` is nu `own` in `tts.json`).

## Niet gedaan

- De politie- en straatclips (batch 3) staan op schijf maar zijn nog niet verbonden met `audio.js` (POLICE_BARK_KEYS v2 tot v4 en NPC_PHRASE_AUDIO phrase_10 tot 33): dat zit op branch `v077-t-rest`; zonder die bedrading zijn ze stil.
- 66 bestaande opnames die `tts_lines_list.mjs` als heropname meldt (alleen een `lang`-verschil nl/own of een andere logvorm; de clips bestaan en zijn Nederlands) zijn niet opnieuw gemaakt.
- Zijverhaaltekst (#1621: bewust zonder stem) en gebabbel (305 regels, bewust alleen tekst) niet.
- Tweede ronde: tekst van de branches `v077-v-gebied1`, `v077-v-gebied2` en `v077-v-slot` (nog niet af).

## Ronde 2 (19-12, 16:00): slotfeest, zijbogen, gebied 2

Branches `v077-v-slot`, `v077-v-gebied1`, `v077-v-gebied2`, `v077-q-spel` en `v077-t-rest` zijn in `v077-tts` samengevoegd (conflicten: beide kanten behouden; `script.json` en `MODULES.md` opnieuw gebouwd uit hun bronnen).

| Batch | Lijst | Regels | Tekens | Kosten ($) | Cumulatief ($) |
|---|---|---|---|---|---|
| 4 | `tts_jobs_ronde2_19_12.json`: slotfeest M26.19 en M26.20 (16, Wubbo, Tessa, Geesje, Tinus, Tammo, Bert), zijbogen h9g-jutter, h9g-donker, h7g-winkel, h7g-pieper (51: Aukje Zephyr, Okke Achird, Reinder Umbriel, Annechien Despina), gebied 2 h7w-voortuin, h7w-carnaval, h10s-straatkrant, h10s-beiaard (60: Wietske Kore, Gosse Achird, Ria Zephyr, Sieger Algieba) | 127 | 6.066 | 0,068 | ca. 0,23 |

- De stemmen zijn de vastgelegde keuzes van de coordinator; Achird (Okke, Gosse) en Zephyr (Aukje, Ria) worden gedeeld door telkens twee verschillende figuren uit verschillende gebieden, Sulafat (Oma Trijntje) is vermeden.
- Na de ronde bouwt `build_story_data.mjs` de regels als ingesproken: 3802 met opname, nog 64 stille appjes. `voice_coverage` 5962/5962.
- Automatische controle van alle 127 clips: bestand, grootte, duur en tekens per seconde in orde. Niets beluisterd.
- Politie- en straatclips van batch 3 zijn nu bedraad: `audio.js` (NPC_PHRASE_AUDIO 34 zinnen, politie v0 tot v4), `streetbarks.js` (STRAAT_PHRASES, weer- en dagregels), `voicelines_collect.mjs` en `audio_unused.mjs` kennen ze, `streetbarks_test` dekt ze.
- Samengevoegde pins en tests aangepast (`voice_lookup_audit_test` 3802 en 2160, `zijdingen`-volgorde, `sidearcs_test`, `missionsdata_zij_gebied2_test`); de achternaam Lanting van Annechien en Fokko is met een familierelatie (neef en nicht) vastgelegd.

Zijverhalen zelf blijven stil (#1621). Wat nog wacht: 73 verhaalregels zonder Groningse spreektekst (`scripts/gronings_spoken.json`) en gebabbel (bewust alleen tekst).

## Opnieuw opnemen nodig: geen kinderen (20-12, `v077-v-geenkinderen`)

De categorie kind/tiener vervalt (besluit eigenaar 19-12). Deze 23 ingesproken regels zijn herschreven en staan als wachtend in `scripts/voice_wacht.json`; de oude clips blijven op schijf tot de nieuwe er zijn. Niet zelf opgenomen.

- Story (`script.json`): Tessa over Lieke (nu negentien), de foto van Willemien (twee jonge vrouwen), Rikus (jongeman van het bankje), Tinus (studenten op de trekker), Annemarie (zomercursus, twee regels).
- Loopbaanbarks (8 regels, elk voor Tammo en Anita): `scripts/tts_loopbaanbarks.json` is bijgewerkt, dus een nieuwe ronde pakt ze op.
- Radio: nieuwslezeres Maaike (Kardinge, studenten); `scripts/tts_radio_nieuw_29_11.json` bijgewerkt.

## Geen-kinderen opnieuw ingesproken (21-12, `scripts/voice_wacht.json` leeg)

| Batch | Lijst | Regels | Tekens | Kosten ($) | Cumulatief ($) |
|---|---|---|---|---|---|
| 5 | wachtlijst van `v077-v-geenkinderen`: 6 verhaalregels (Lieke negentien, Willemien, Rikus, Tinus, Annemarie 2), 16 loopbaanbarks (Tammo en Anita, `tts_loopbaanbarks.json`), 1 radiobericht (Maaike), 18 taxi- en studentenbubbels (~m/~f) die nog op de lijst stonden, 1 Kiezelweek-regel van het verhuisbedrijf (opnieuw, het oude clip zei "KEI-week") | 42 | ca. 2.200 | 0,022 (teller van de gateway: 0,0211 plus 0,0009) | ca. 0,25 |

- Nieuwe clips staan in dezelfde map en met dezelfde naamconventie; de loopbaanclips overschrijven hun oude bestand, de zes verhaalclips en de radioclip hebben een nieuw bestand (hash van de nieuwe tekst) en de oude sleutels en bestanden zijn uit manifest en `tts.json` gehaald.
- De verhaalbron `docs/verhaal/nieuw/09-script-*.md` liep achter op `script.json` (de vorige commit paste alleen de JSON aan); dezelfde wijzigingen staan nu in de bron, zodat `build_story_data.mjs` ze niet terugdraait.
- Automatisch gecontroleerd: `voice_coverage --quiet` 5962/5962, `voice_lookup_audit_test`, `cutscenes_voicedur_test`, `voicetiming_test`, `tts_tessa_test`, `tts_tessa_nederlands_test`, `loopbaanbarks_test`, `radio_ttsjobs_test`, `streetbarks_test`, `build_story_data --check`, `spec_check`. De audio is niet beluisterd.
