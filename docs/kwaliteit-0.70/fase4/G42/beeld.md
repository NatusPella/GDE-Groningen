# G42 in beeld (11-12, #1460)

Gemaakt met `node scripts/qa/bijbanen_g42_beeld.mjs` (één Electron, wegwerpprofiel, slot electron-1, 4 min), op een stage van
`fase4-bijbanen` met de wereld van een andere recente build. Alle 18 controles van de pagina slaagden, zonder fouten in de console.

| Beeld | Wat je ziet | Oordeel |
|---|---|---|
| `snackwagen-goudbruin.png` | Bakpaneel: bestelling, kroket in het vet met voortgangsbalk, toetsen als keycaps | werkt; rustig begin met één klant |
| `snackwagen-rij.png` | Feestdrukte: 3 in de rij, foutmelding "te vroeg eruit", fooi omlaag, dienst loopt door | werkt |
| `nacht-overdag-dicht.png` | Nachtbezorging om 14:00: bord "Alleen 's nachts" | werkt |
| `melken-paneel.png` | Melken bij Ezinge: rij koeien, emmer, doelring, dienstklok "dienst nog 3:51" | werkt |
| `hooien-veld.png` | Hooien: trekker staat in het dorp Grootegast, "Even wachten" | start, maar de zwaden zijn niet in beeld gezien |

Gecontroleerd in de run: drie klanten gebakken en betaald (€10), een fout laat de dienst lopen, de dienstklok staat in de
voortgang, op een feestdag een rij van 4, Backspace sluit het luik en het geld blijft; de nachtbezorging start om 23:00;
melken, fruit plukken en hooien starten en lopen.

Nog niet bekeken: fruit plukken bij de bomen (het beeld staat in de dorpsstraat, de boomgaard is niet in beeld gekomen),
hooien met de zwaden en de pers, de dienst-zit-erop-kaart na de volle dienstduur, Samen spelen (tweede frituurder,
landhulp) en de minigames die G42-mini oppoetste (fietsronde, Hogelandrit, premies).
