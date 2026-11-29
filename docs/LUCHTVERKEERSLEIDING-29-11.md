# Luchtverkeersleiding (29-11)

Naslag voor de gesproken meldingen van de toren tijdens het vliegen (wens eigenaar 29-11: "meer ATC-teksten via TTS"). Code: `game/js/atcdata.js` (de regels), `game/js/atcflow.js` (de planner, puur), `game/js/atccontext.js` (de vlucht uit de wereld, puur), `game/js/atc.js` (afspelen en ondertitel; één aanroep `updateAtc` in `main.js`). Test: `scripts/atc_test.mjs`. Opnamelijst voor de coördinator: `docs/verhaal/TTS-NIEUW-29-11-atc.md` en `scripts/tts_atc_nieuw_29_11.json` (opnieuw maken met `node scripts/atc_tts_list.mjs`).

## Wat het doet

- **Twee vaste stemmen, verzonnen personen:** Verkeersleider Wessel (Groningen Toren, het UMCG-dek, de ballonjacht) en Verkeersleidster Marit (Groningen Informatie onderweg, de graslandingsstrips, Lauwersoog, Eemshaven, de ballon). Andere roepnamen zijn verzonnen: Noordwind Een-Twee, Kiezel Zeven, Zeelucht Vier-Drie, Wierde Negen. Geen echte maatschappij of vliegtuigmerk (de test keurt het af).
- **Situaties (sets):** per vliegveld of plek een eigen set: `eelde.*` (klaar, vrij voor opstijgen, na het opstijgen, naderen, vrij voor landing, afronden, geland; heli: klaar en geland), `route.*` (koers, weer, buien, verkeer van ballon, heli en vliegtuig, gebied verlaten en terug), `nood.*` (te laag, overtrek, te snel, onweer), de strips Neerwold, Glimmen, Tupi en Noordlaren (geen toren: "meld je zelf"), de heli-plekken Lauwersoog, Eemshaven en het UMCG-dek (M12: "Het UMCG-dek is vrij"), `ballonjacht.*` en `ballon.*`. 156 regels, 3 tot 6 varianten per set.
- **Triggers** komen uit de staat van de vlucht (aan de grond, snelheid, hoogte boven de grond, zinksnelheid, overtrek, afstand tot elk station, weer, verkeer in de buurt), niet uit de besturing: `atccontext.js` leest alleen, `plane*` en de HUD blijven onaangeroerd.
- **Nooit twee keer dezelfde regel achter elkaar** (en niet een van de laatste zes), elke set heeft een afkoeltijd (25 s; verkeer 120 s; onderweg-informatie elk 80 tot 140 s, in Ontspannen 1,4 keer zo lang).
- **Wachtrij:** routineregels lopen via de radioklasse van het spraakkanaal (elke andere stem snijdt ze af, ze wachten op stilte), maximaal twee wachtend en een regel die 20 s te laat is vervalt. Noodmeldingen gaan via de job-klasse, wissen wachtende routineregels, vervallen na 6 s en mogen direct op een regel volgen.
- **Zonder opname** toont het spel de regel als ondertitel met een korte radiopiep (`playRadioJingle('tussen')`): nooit een fout, nooit stilte zonder aanwijzing. De radiokleur zit in de opname (de stijlregel vraagt om een vliegveldradio); er is geen nieuw filter of audiobestand bijgemaakt en geen audiomotor aangeraakt. "Zacht" in Ontspannen betekent daarom: minder vaak (langere pauzes onderweg), niet een lager volume.
- **Uitzetter:** Instellingen, Spel: "Luchtverkeersleiding" (`settings.luchtverkeersleiding`, standaard aan). Uit: geen melding en geen ondertitel. Ondertitels volgen verder "Ondertitels aan".

## Samen spelen

Lokaal per speler: `atc.js` kijkt naar het lichaam van dit apparaat (`hoofdspeler`), er is geen bericht en geen opgeslagen toestand. Elke vliegende speler hoort zijn eigen toren; een gast hoort zijn eigen vlucht. De heli- en vliegtuigmissie van de opener blijft van de wereld. Valt iemand weg of sluit hij later aan, dan begint zijn planner leeg en zegt de toren pas weer iets bij de volgende situatie.

## Nog niet getest

Niet in beeld gezien en niet gehoord: de test dekt de data, de planner en de wereld-naar-context-stap met een verzonnen wereld, niet de echte vlucht in het spel. De drempels (te laag: 16 m en sneller dan 2,5 m/s zakken; te snel: 68 m/s; naderen: 2200 m rond Eelde) komen uit `arcadeplane.js` en zijn nog niet afgesteld op het gevoel.
