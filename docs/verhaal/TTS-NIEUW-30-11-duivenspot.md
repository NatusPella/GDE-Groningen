# Nieuwe regel voor stem (30-11): de duivenspotmissie (Kieken van boven, #1025)

Door de bouw genoteerd, niet ingesproken: er is niets opgenomen. De oude ingesproken opdrachtregel van de eerste duivenfase noemde W en S, de muis en Shift ("Eerst even wennen: W en S hoger en lager, muis sturen, Shift sneller. ..."). Die toetsen staan niet meer zo in het spel (duivenmodus: WASD sturen, Spatie klapwieken, Shift duiken; op een controller andere knoppen) en het spel toont de toetsen zelf in het paneel onderaan, in de gekozen invoer. De regel in `game/js/missions_defs.js` (stage `pigeon`, `spot: 'station'`) is daarom toetsvrij gemaakt. Een toetsvrije regel blijft waar bij elke invoer en bij een herbinding van de toetsen.

De tekst hieronder is de regel zoals hij in het spel staat. Pas hem NIET aan na de opname: de bank zoekt een regel op `speaker|text`. Zonder opname toont het spel de regel als ondertitel (nooit stilte of een fout).

Opnemen doet de coördinator via `node scripts/tts_opnameronde.mjs`. Taal: Nederlands (`lang: nl`), geen Gronings.

| Id | Spreker | Tekst | Toon |
|---|---|---|---|
| M04-duif-wennen | Tessa | Eerst even wennen: zweef boven het plein, dan door naar het museum. De toetsen staan onderaan. | rustig en bemoedigend, kijkt mee op haar telefoon, een beetje geamuseerd dat Tammo een duif is |

De oude opname ("Eerst even wennen: W en S hoger en lager ...") vervalt; het bestand blijft ongebruikt in de repo staan.
