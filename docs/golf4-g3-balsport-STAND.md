# Stand golf 4, pakket BALSPORTEN (branch golf4-g3-balsport)

## Gedaan (met bestand en test)
Padel
- Solo padel draait op dezelfde simulatie als online (`padelmatch.js`, `padel.js`); tegenstanders per baan volgen de moeilijkheid (`padelprofielen.js`); partner dekt de achterkant; de gast voorspelt zijn eigen figuur. Tests: `padel_solo_test`, `padelbeweging_test`, `coopwedstrijd_padel_test`.
- Spelgevoel: hit-stop, trilling, toonhoogte naar slagkwaliteit, cameraduw op het glas (`balgevoel.js`, `balgevoel_test`).
- Padelles: de tennis-ballenmachine van Trainer Bouke is nu een padelles met zes ballen (`balles.js`, `balles_test`).

Golf
- Raakmoment met tweede klik (spreiding), deterministisch; verkorte putlijn; wind per hole uit het holenummer; hoge en lage slagen; doordrukken door vlucht en resultaat; scoring voor dichtst bij de vlag als pure regels (`golfslag.js`, `golfslag_test`, `pitchputt_run_test`).

Voetbal pakket A (deels)
- Doorsteek door Pass vast te houden (nu bij loslaten), schothoogte met zoet punt, pure regels voor voordeel, eerste aanraking, aanwijzer volgende speler, Klassiek-indeling en trillingswaarden (`voetbalvingers.js`, `voetbalvingers_test`). Bedraad in `voetbalmatch.js`: doorsteek en schotprofiel. Bestaande `voetbal_test`, `voetbal_botsim`, `voetbal_wedstrijdbalans_test`, `coopwedstrijd_voetbal_test` groen.

Samen spelen: per verbetering een regel in `CHANGELOG.md` onder `[Unreleased]`; dekking in `scripts/coop_coverage.json`. Nieuwe tekst: `scripts/tts_jobs_golf4-g3-balsport.json` (niet opgenomen). Scenes: `golf4g3-padel-potje`, `golf4g3-golf-raakmoment`.

## Niet gedaan, met reden
- Golf, spelmodus "dichtst bij de vlag": alleen de pure score bestaat, geen modekeuze in `pitchputt.js`.
- Voetbal: Klassiek-indeling en trilling zijn niet bedraad in `controls.js` en `haptics.js` (die bestanden raken ook p30 en g1; botsingsrisico). Voordeelregel, eerste aanraking en aanwijzer bestaan alleen als pure functie, nog niet in `foul()`, `carry()` en `tekenNamen()`. Paspijl en adem voor de gast (`voetbal.js` tekenPijlen en updateHud) niet gedaan: de spiegel kent de bal en spelers, dus haalbaar, maar niet uitgewerkt. Schotrichthulp-schakelaar niet gedaan; het zoete punt heeft nog geen balk in beeld (`voetbalstatus.js`).
- Voetbal op elk veld in de wereld: groot; sim en bouwen op willekeurige plek bestaan (`voetbal.js` rond 374 en 385), `sportplekken.js` van f8 kan de plekken leveren.

## Niet in beeld gezien
Niets van dit pakket is in beeld bekeken (padelpotje, raakmoment, padelles, voetbaldoorsteek). De scenes zijn alleen toegevoegd, niet gedraaid. De setlengte van 4 games online is niet echt in een sessie gecontroleerd.

## Bekende falende tests, niet van mij
`loopbaan_balans_test` (heliringwedstrijd.js ontbreekt in de hooklijst), `hud_kleuren_test`, `startkaart_test`, `meshloopscan_test`. `minigames_test` slaat over (geen provinciedata).

## Let op
- Voetbal: Pass werkt nu bij loslaten; dat voelt iets trager dan op indrukken. Beoordelen bij playtest.
- Het testharnas verminkt backslashes in scripts.
