# golf8-besluiten-tekst: stand (13-12)

Branch `golf8-besluiten-tekst` (van `integratie-0.73`). Besluiten uit docs/BESLUITEN-NODIG-13-12.md, allemaal JA.

| Besluit | Stand |
|---|---|
| 1 (#1645, M22) | Gedaan: comment op het issue, issue gesloten (niets te bouwen). |
| 2 (#1646, F3 en bankje) | Gedaan: comment op het issue, issue gesloten (niets te bouwen). |
| 3 Tessa Nederlands | Gedaan: `scripts/tts_jobs_golf8-besluiten-tekst.json` heeft 193 jobs (lang own, standaard-Nederlandse stijl; banter 160, hints 30, story 2, lines 1) voor precies de Groningse Tessa-opnames die het manifest nu gebruikt. De bron (`tts_banter.json`, `tts_cast.mjs`, verhaal.md) was al Nederlands; alleen de opnames zijn oud. Droogloop met `tts_lines.py --jobs ... --dry-run` geeft 193 jobs, ca. $0,10. Test: `scripts/tts_tessa_nederlands_test.mjs`. Opnames niet gemaakt (opdracht). Na de ronde loopt `node scripts/spec_check.mjs --write`. |
| 4 FCG en Vera | Gedaan: sticker `DNL`, flyer `Marit` in `game/js/streetclutter.js`. Test: `scripts/besluiten_tekst_13_12_test.mjs`. |
| 5 Meld het op GitHub | Gedaan: "Fout of idee? Meld het ons", knop "Melden", uitleg "Opent de meldpagina in je browser" (reportlink, hoofdmenu, pauzemenu, gpudiag). Bewust gelaten: de privacy-uitleg van "Nieuwe versie melden" (noemt GitHub als bron van de leesopvraag). |
| 6 SPACE en ENTER | Gedaan voor wat de speler zag: het toetsplaatje van Enter staat nu als "Enter" (`keycap.js` KEY_LABELS, `controls.js` KEY_NAMES). SPACE was al "SPATIE" op elk plaatje en in de lopende tekst; de tokens `{SPACE}` en `{ENTER}` blijven (het toets-tokensysteem). `key_tokens_test`, `keycap_maat_test`, `controls_test`, `planecockpit_test` groen. `key_literals_test` meldt 1 fout die al voor mijn wijziging bestond: `snelladenregels.js` noemt "F5" en "F9" als losse woorden (hoort bij het snelladen, #1043; niet aangeraakt). |
| 16 Constitution 8 | Gedaan: constitution 8 in AGENTS.md noemde al "publiek en Pages aan"; de laatste tegenspraak (testregel "De repo is privé op Free") is aangepast. Verder niets veranderd. Test: dezelfde testfile. |

Samen spelen: alles is tekst of lokale opname voor iedere speler gelijk; geen hostrecht.
Niet getest: geen beeld bekeken (de toetsplaatjes en de sticker zijn niet in beeld gezien), geen Electron, geen opnames beluisterd.
