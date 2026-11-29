# Toestemmingskaart Samen spelen: korter (29-11)

Aanleiding: de eigenaar over de kaart "Je naam voor Samen spelen": "Dit is veel te veel tekst." Het was een vinkzin, een tabel met vijf partijen en een voetnoot (ruim 120 woorden zichtbaar). Constitutie 4 en 10 blijven gelden: de speler moet kunnen weten dat zijn IP-adres met medespelers en goedgekeurde diensten gedeeld wordt, dat sessies standaard privé zijn en dat de makers niets opslaan. Dat moet bereikbaar blijven, niet noodzakelijk standaard in beeld.

Mockups: [varianten.html](samen-toestemming-29-11/varianten.html) (statisch, alleen `ds-tokens.css`).

## Varianten

- **A. Alles korter.** De tabel krimpt tot drie regels onder de schakelaar. Zichtbaar nog ca. 70 woorden. Verliest de eerlijke opsomming per partij; "hulpservers" en "postbussen" moeten dan alsnog ergens kort genoemd worden. Afgewezen: nog steeds een tekstblok.
- **B. Eén zin, één geruststelling, uitklapper (gekozen).** Zichtbaar: titel, naamveld, schakelaar met één zin, één geruststellende regel, "Wie ziet wat?" als uitklapper, twee knoppen: ca. 40 woorden. De tabel en de voetnoot blijven ongewijzigd, ingeklapt. Bediening: Tab en Enter of spatie (ook met controller), `aria-expanded`.
- **C. Tweede kaart.** "Meer weten" opent een aparte kaart met de tabel. Rustigste eerste kaart, maar een extra scherm, een extra terugweg met de controller en een tweede focusval. Afgewezen: B geeft hetzelfde zonder een nieuw scherm.

## Besluit

B. Dezelfde bouwstenen in beide toestemmingskaarten (de naamkaart en de akkoordkaart): `wieZietWatHtml({ ingeklapt: true })`; in Instellingen blijft de tabel open staan (daar komt de speler om dit te lezen). De opgeslagen toestemming is ongewijzigd: sleutel `gde-settings`, `onlineMeedoen`, standaard geen akkoord, Terug is geen akkoord. Samen spelen: lokaal scherm, niets over het netwerk.

## Bewijs

`.scr/toestemming/index.html` (niet in git): voor en na, op 1920x1080, 1280x720 en 390x844, ingeklapt en uitgeklapt. Statisch gerenderd met de echte kaartcode en CSS; de toetsplaatjes in de knoppen tonen daar een vraagteken omdat de toetsenfont-laag ontbreekt, niet in het spel.
