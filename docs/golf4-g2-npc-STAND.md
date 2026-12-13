# golf4-g2-npc: stand (NPCs en kleding)

Branch `golf4-g2-npc`, basis `integratie-0.73`. Alleen gerichte tests gedraaid (geen volledige suite, geen Electron). Niets in beeld bekeken.

## Gedaan (met bestand en test)
- Ze kennen je: vast uiterlijk en naam van de 72 bewoners (`pedlooks.js`, `residents.js`, `pedroutes.js`, `scene3d.js`), bezoektellers voor winkeliers (`bekenden.js`, `bekendenlive.js`; `bekenden_test`), reputatie bij alle ster-plekken en bij een gast (`reputationlive.js recordStarSafe`, `gastnaam.js`; `sterrenplekken_test`), reacties op je kleren (`outfitreact.js`; `outfitreact_test`).
- Vermomming telt alleen met een ander bovenstuk of een hele set (`disguise.js`, `signalement.js`; `vermomming_test`).
- Praat terug: toets 0 (`praatterug.js`, `praatteruglive.js`; `praatterug_test`), sorry tegen een bellende getuige, gast praat lokaal.
- Werkkleding bij een dienst, automatisch aan en uit (`werkkleding.js`, `sidejobs.js`; `werkkleding_test`).
- Outfit weggooien in de kast (`clothingpanel.js`; `outfitwissel_test`). Wisselen kon al met toets 6.
- Een medespeler ziet je outfit: bestond al (`coopnet.js stuurOutfit`); werkkleding past in de code (test in `werkkleding_test`).
- Telefooncontacten reageren op wanted, naam en uur (`bellenreactie.js`; `bellenreactie_test`).
- Verhaalwinkel herkent zwart incognito uit de kledingwinkel (`storyshop.js`; `storyshop_incognito_test`).

## Overgeslagen, met reden
- Straattafereel met een E-actie en gevolg: niet gedaan (tijd; zonder Electron niet te controleren).
- Omkeer en beloning als ding voor de drie bijbanen (`missionsdata_zij.js`): niet gedaan (raakt verhaalvolgorde, hoort bij de coordinator).
- Taxi bellen via de telefoon: niet gedaan; auto laten brengen kan al bij Henk (garage).
- Snelwissel-naamgeving en een actiewiel-ingang voor outfits: niet gedaan.
- Touchknop voor toets 0 en een eigen controllerknop: niet gedaan (alleen het actiewiel).
- Werkkleding voor de eigen dienst van een gast: open (de dienst loopt op de host).
- Beeldscenes in `scripts/beeld/scenes.json` en `scripts/tts_jobs_golf4-g2-npc.json`: geen nieuwe ingesproken tekst, geen scenes toegevoegd.

## Nog niet bekeken
Alles wat een speler ziet: uiterlijk van bewoners, reactieballonnen, werkkleding, kast, telefoonregels.

## Bekende testuitslagen die niet van mij zijn
`key_literals_test` (F5, F9 e.d.) en de verhaal.md-teller (85 tegen 64) faalden al; `sidejobcontext_test` faalt op een bron-scan (regel 124) die ook in `integratie-0.73` al niet klopt.
