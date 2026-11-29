# TTS-dekking: stand en bevindingen (29-11)

Meldingen van de eigenaar: een playtester hoorde in een missie met Jelle geen stem, en Rikus "mist ook wat TTS".
Audit: `node scripts/audio/spraakdekking.mjs` (registry van alle gesproken regels), regressietest
`node scripts/audio/spraakdekking_test.mjs` (baseline `scripts/audio/spraakdekking_baseline.json`, mag alleen krimpen),
lijst `docs/verhaal/TTS-ONTBREKEND-29-11.md` en `scripts/tts_ontbreekt.json` (herberekenen:
`node scripts/audio/spraakdekking_lijst.mjs`).

## Cijfers (4937 unieke gesproken regels uit script.json, verzamelaar en inline paren)

- Gedekt: alle regels van Rikus (190), Jelle Terpstra (207), Berend Bos, Oma Trijntje, Sjabbe, Mem, Durk en alle NPC's van script.json.
- Stil met reden: 165 appjes (`sms-stil`: de 62 stille appjes van script.json plus de berichten van stappen met `silent: true`
  in `storyarc_nieuw.js`). Ze zijn bewust stil: `storytext.appsAt` zegt "Never read aloud" en `voicelines_collect` slaat ze over.
- Schaduw: 85 oude terugvalteksten in `missionstory*.js`; de speler krijgt de tekst uit script.json.
- Ontbreekt: 74 regels, allemaal Tammo of Tessa: 68 loopbaanmomenten (`careerbeats.js`, "vraag van de dag" en koppelmoment, bewust
  als ondertitel tot de TTS-ronde) en 6 autoritregels (`banterlines.js`; de 158 van 160 uit `banter.js`).

## Wat de twee meldingen verklaart

1. Geen enkele Jelle- of Rikus-regel van het verhaal mist een opname, en geen enkele sleutel wijkt af (leestekens, spaties,
   apostrof, accent: 0 gevallen met een opname onder een bijna-gelijke sleutel). De runtimesleutel in `missionstory.js`
   (`speakerName` uit de NPC-tabel) is voor alle 72 NPC-sleutels gelijk aan de sleutel in het manifest.
2. Wel gevonden: `storytalk.js` (de ondertitelpraat tijdens missies en tussenmomenten) speelde geen opname af voor regels met
   kanaal `radio` (`channel !== 'radio'`). Dat zijn Rikus op de radio en Jelle op de radio in scenes die via `playTalk`
   lopen (o.a. de epiloogscenes E2 en E3 met 19 radioregels, M26.x, M28.2, M29.2, M30.5, F6, h1-vismarkt). Die liepen als
   stille ondertitel. Dit is hersteld (opname speelt nu af op het telefoonkanaal) met een test.
3. Niet vastgesteld, want niet gespeeld: of de tester een telefoonlijn of scène zonder `playTalk` bedoelde. Een bijbaan- of
   hintregel buiten de geregistreerde tabellen kan de audit niet zien; de inline-scan vangt alleen `['sleutel', 'tekst']`-paren.

## Wat niet getest is

Niets gehoord of gespeeld; de audit leest data en bron. De storytalk-wijziging is alleen op tekst en de dialoogvormtest gecontroleerd.
