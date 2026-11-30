# Nieuwe regels voor stem (29-11): het bijna in de botsauto (M16.4)

Door de bouw genoteerd, niet ingesproken: er is niets opgenomen. Besluit van de eigenaar (29-11): in missie 16 is het een bijna in plaats van een kus (bijbel §5.3). Bron: `docs/verhaal/nieuw/09-script-akte3.md`, scène M16.4; `game/storydata/script.json` is opnieuw gebouwd (`node scripts/build_story_data.mjs`); de regels staan daar als `textOnly` (ondertitel) tot er een opname is.

Opnemen doet de coördinator via OpenRouter (`node scripts/tts_opnameronde.mjs`); de bank zoekt een regel op `speaker|text`. Na het opnemen: `node scripts/build_story_data.mjs` opnieuw, dan staan ze als `rec` in script.json.

De oude opname van "Eruit! Hier wordt gebotst, niet gekust! Wie wil er een lolly?" is vervallen (de tekst is veranderd); het bestand blijft ongebruikt in de repo staan. De regels "Au." (Tammo en Tessa) blijven behouden en ingesproken.

| Id | Spreker | Tekst | Toon |
|---|---|---|---|
| M16.4-eruit | Kermisexploitant | Eruit! Hier wordt gebotst, niet gestaard! Wie wil er een lolly? | luid en geïrriteerd, kermisstem boven het lawaai, de laatste zin bijna vriendelijk |
| M16.4-wat | Tessa | Wat wilde je zeggen? | zacht, een beetje buiten adem, doet alsof het niks is |
| M16.4-niks-tammo | Tammo | Niks. Jij? | te snel, droog, probeert normaal te klinken |
| M16.4-niks-tessa | Tessa | Niks. Lolly? | te snel, lacht half, ontwijkt zijn blik |

Regie (geen stem): beide hoofdpersonen leunen naar elkaar (`lean`), geen kusanimatie; na de stoot een kort `shake`, dan schouderophalen en knikken.
