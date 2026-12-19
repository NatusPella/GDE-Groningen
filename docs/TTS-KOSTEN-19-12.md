# TTS-kosten 19-12 (opdracht eigenaar: "alle TTS gemaakt")

Budget: totaal van deze ronde maximaal $30 (stemronde #1650, goedgekeurd 19-12). Herkomst van alle opnames: TTS via de LiteLLM-gateway van de eigenaar
(`google/gemini-3.8-flash-lite-tts`, `scripts/gemini_tts.py`); de sleutel is alleen door de TTS-scripts gelezen. Kosten zijn de teller van de gateway
(`spent` van het script), niet de schatting.

| Batch | Lijst | Regels | Tekens | Kosten ($) | Cumulatief ($) |
|---|---|---|---|---|---|
| 1 | `tts_jobs_ronde_19_12.json`: Tessa-bijbaanregel (tekst veranderd van klus naar bijbaan), 16 taxi- en studentenbubbels (~m/~f), 14 vrachtnavigatieregels (`tts_vrachtnav.json`) | 31 | 1.171 | 0,014 | 0,014 |
| 2 | `tts_jobs_nl_heropname_19_12.json`: Tammo en Tessa opnieuw in standaard Nederlands waar de opname nog Gronings was (#1510, #1650) | 240 | 9.447 | 0,099 | 0,113 |
| 3 | `tts_v077_rest.json`: politie v2 tot v4 (18) en straatzinnen phrase_10 tot 33 met drie stemmen (72) (#1650) | 90 | 2.667 | ca. 0,03 (teller 0,024 plus twee afgebroken pogingen door een 429-cooldown, bovengrens 0,05) | ca. 0,16 |

Totaal ruim onder het budget: **ca. $0,16 van $30** voor 361 clips. Eén opname kost ongeveer een halve cent of minder; de budgetgrens is dus niet de beperking.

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
