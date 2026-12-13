# Muziekaanvraag C19: de Elf Bruggen, één maat, elf slagen (akte 4, M17)

Stand: 13 december 2026 (#1128). Voor de eigenaar. Naslag: [verhaal/MUZIEKLIJST-21-11.md](verhaal/MUZIEKLIJST-21-11.md) (rij C19), [MUZIEK-OPDRACHT-GEMINI.md](MUZIEK-OPDRACHT-GEMINI.md), [MUZIEK-FLOW-30-11.md](MUZIEK-FLOW-30-11.md).

## Afspraak (wat er al besloten is)

- Het spel krijgt geen muziek die Claude zelf maakt (besluit 18-10, #66). De eigenaar levert tracks uit Gemini of Google Flow Music (sinds 30-11); dit is de aanvraag daarvoor.
- Geluiden (geen muziek), zoals een kerkklok, mogen volgens ADR 0039 tijdens de ontwikkeling uit CC0- of CC-BY-bronnen (Freesound, Kenney, OpenGameArt); de handle van de maker komt in de credits en in [AUDIO-LICENTIES.md](AUDIO-LICENTIES.md).
- C20 (de kruitkelder, alleen een druppel) is geen nummer meer: de muziek valt weg in M20.3 (`SCENE_MUSIC` in `game/js/sfx/cutmuziek.js`, rij C20 staat op "bestaat"). Alleen de plek klinkt.

## Wat er nodig is

| Veld | Waarde |
|---|---|
| Moment | M17, de Elf Bruggen (akte 4, Edzo de brugwachter): het ritme van de elf bruggen, één slag per brug |
| Titel (werktitel, verzonnen) | De Elf Bruggen / Eén Maat, Elf Slagen |
| Sfeer | plechtig en trots, een beetje komisch door de ernst; één rustig ritme, geen melodie die er bovenuit steekt |
| Tempo | 66 bpm, 4/4, elf maten of elf slagen over ca. 10 seconden per slag |
| Instrumenten | kerkklok (de elf slagen), pauken, eventueel een zachte bastuba; geen zang |
| Lengte | ca. 1 minuut, eenmalig (geen lus), met een duidelijk einde na de elfde slag |
| Formaat | mp3, 44,1 kHz, instrumentaal |

## Prompt voor Gemini of Flow Music (kopieer en plak)

> Maak een instrumentaal stuk van ongeveer een minuut, 66 bpm in 4/4, voor een komische maar plechtige scène in een spel over Groningen: een brugwachter laat een sloep door elf bruggen varen. Eén ritme: een lage pauk en een kerkklok die precies elf keer slaat, zacht beginnend en elke slag een beetje voller. Geen melodie, geen zang, geen elektronische drums. Eindig met een korte stilte na de elfde slag. Zonnige zomerochtend, droog, een beetje trots.

## Waar het naartoe moet

1. Zet de mp3 in `game/audio/scenario/` als `missie_bruggen.mp3` (of in `game/audio/gmusic/` als het een radionummer moet worden; dat is hier niet de bedoeling).
2. Koppel het aan M17 in `game/js/missiesfeer.js` (`BESCHIKBARE_SFEREN` en `MISSIE_EIGEN_MUZIEK`), zet de rij C19 in `docs/verhaal/MUZIEKLIJST-21-11.md` op "bestaat" met koppeling `sfeer:missie_bruggen` en draai `node scripts/muziekdekking_test.mjs`, `node scripts/muziek_telling_test.mjs` en `node scripts/missiesfeer_test.mjs`.
3. Noteer de bron en de herkomst (Gemini of Flow, aangeleverd door de eigenaar) in `docs/LICENTIES.md` en `docs/MUZIEK.md`.

Tot dan speelt in M17 de radio (de standaard) en blijft de rij op "ontbreekt".

## Samen spelen

Muziek speelt op elk apparaat zelf af; er is geen netwerkbericht. Een gast hoort de sfeer van zijn eigen moment, ook in M17.

## Niet beluisterd

Er is niets beluisterd of gemaakt door de agent die deze aanvraag schreef.
