# TTS-rondes per fase (#1388)

Gemaakt door `node scripts/tts_rondes.mjs` uit `scripts/tts_lines.json`. Kosten zijn een schatting (dezelfde als `tts_lines.py --dry-run`).

| Ronde | Fase | Regels | Tekens | Spraak (s) | Kosten ($) | Nalezing |
|---|---|---|---|---|---|---|
| 1 | 2 Bijbanen en wereld + 3 Loopbanen en hoofdstukken | 326 | 11802 | 1039 | 0.16 | Gronings 15 |
| 2 | 4 Hoofdverhaal en missies + 5 Het slot + 6 Overig + 7 Hints en HUD | 577 | 24445 | 2092 | 0.31 | Gronings 20, Fries 13 |

Totaal: 903 regels, ca. $0.47. Poort per ronde: `node scripts/tts_rondes.mjs --gate=<n>`.
