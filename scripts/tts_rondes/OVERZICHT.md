# TTS-rondes per fase (#1388)

Gemaakt door `node scripts/tts_rondes.mjs` uit `scripts/tts_lines.json`. Kosten zijn een schatting (dezelfde als `tts_lines.py --dry-run`).

| Ronde | Fase | Regels | Tekens | Spraak (s) | Kosten ($) | Nalezing |
|---|---|---|---|---|---|---|
| 1 | 2 Bijbanen en wereld + 3 Loopbanen en hoofdstukken | 328 | 11894 | 1046 | 0.16 | Gronings 16, Fries 1 |
| 2 | 4 Hoofdverhaal en missies + 5 Het slot + 6 Overig + 7 Hints en HUD | 520 | 22376 | 1910 | 0.29 | Gronings 7 |

Totaal: 848 regels, ca. $0.45. Poort per ronde: `node scripts/tts_rondes.mjs --gate=<n>`.
