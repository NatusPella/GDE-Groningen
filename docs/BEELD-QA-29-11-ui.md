# Beeld-QA 29-11, groep UI

Echt spel in Electron (wegwerpprofiel, prebuilt wereld, eigen JS), scenes in `scripts/ui/qa_ui_menus_scenes.js`, `qa_ui_hud_scenes.js` en `qa_ui_taal_scenes.js` (draaien via `scripts/ui_shots.mjs`, zie de kop van elk bestand). Elk beeld is met de hand bekeken. Beelden: `docs/beeld-29-11/qa-ui/`.

## Gerepareerd

- Pauzemenu op een staande telefoon (390x844): de railbalk was onleesbaar (groepskoppen stapelden), Overzicht stond in twee smalle kolommen, Loopbanen had een leeg gat tussen lijst en detail, het blad lag over de balk. Nu een balk van 56 px, alles in een kolom, het blad scrolt. Beeld: `telefoon-loopbaan-na.jpg`.
- Overzicht op desktop met veel blokken (Nu al beginnen, Loopbanen): blokken werden samengedrukt en vielen over elkaar (Nu al boeren over Voortgang). Nu scrolt het blad.
- Kaart op een telefoon: het Lagen-paneel stond de eerste keer open en dekte de halve kaart. Nu dicht. Beeld: `telefoon-kaart-na.jpg`.
- Winkel en dealer op een telefoon: titel over het bedrag, lijst afgekapt. Nu een blad over het hele scherm, lijst en voorbeeld onder elkaar.
- Winkel: het vinkje van de gekozen rij viel over het bedrag; het voorbeeld van de gehuurde trekker was bovenaan afgekapt.
- Besturing: het voorbeeld in het zoekveld werd afgekapt door de toetsenbordknop. Beeld: `desktop-besturing-na.jpg`.

## Bekeken en goed

Pauzemenu-onderdelen op 1280x800 (Spel, Activiteiten, Loopbanen, Kaart, Garage, Instellingen, Besturing): leesbaar, niets afgekapt. Wanted-balk met eenmalige politie-uitleg, meldingen (komen na elkaar, "en N meer"), dealer met trekker huren, de wachtstap ("Ga naar huis en wacht tot het donker is" op de doelkaart, "Tot die tijd wachten we thuis" in Overzicht), treinhud met hintbalk. Touch-HUD (`telefoon-hud-*.jpg`).

## Nog niet goed of niet te testen

- Op een telefoon is de politiemelding links smal (vijf regels) en overlapt de doelkaart kort bij de eerste ster; niet gerepareerd.
- Telefoon: de chip "0 van 8 streken ontdekt" op de kaart zit achter de knop Lagen.
- Hoofdmenu: via de test niet te zien (het spel start direct door); `scripts/qa/menufoto.mjs` doet dat apart. Niet bekeken.
- Percelen met randen op de kaart en het minimap-pling met gele rand: op het geprobeerde punt (7222, -5787) geen percelen zichtbaar; niet vast te stellen of dat de coordinaten of de laag is. Niet bekeken.
- Voetbal-hintbalk en controller-glyphs: niet getest (een wedstrijd opzetten kost te veel). Boerderijoverzicht: het onderdeel is zonder akker verborgen, dus niet bekeken.
- Taalcontrole (tekstdump van 28 onderdelen): geen Engelse zinnen of placeholders. Een bewuste uitzondering: de hulptekst bij Besturing noemt Windows (firewallvraag).
