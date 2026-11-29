# Tekstdieet startervaring (29-11)

Aanleiding: de eigenaar over de kaart "Hoe pittig moet het zijn?": "Dit is ook te veel tekst." Een speler kiest in tien seconden; de kaart las als een muur.

## Ontwerp

Drie mockups (`docs/ontwerp/startkaarten-29-11/`, gebouwd met `bouw.mjs`, beelden met `schiet.mjs`):

- **A, grote kaarten (gekozen):** drie kaarten met alleen naam, één korte zin (hooguit 6 woorden) en één compact blokje met drie icoontjes en blokjes. Aanbevolen blijft een badge, het cijfer 1, 2 of 3 blijft sneltoets, Aanpassen is een kleine knop met de toets 4.
- B, rijen onder elkaar: goed op een smal scherm, maar op een breed scherm een lange strook en de meters raken versnipperd.
- C, meters alleen bij focus: nog leger, maar de speler ziet niet wat de niveaus verschillen zonder te bewegen; dat is een verborgen vergelijking.

A wint: alles is in één blik te vergelijken en het past op 390 px breed onder elkaar.

Weg van de kaart: de regel "Later: Instellingen, Moeilijkheid, Toegankelijkheid." (die uitleg staat in Instellingen, Moeilijkheid), de dubbele omschrijving, de woorden en labels per meterrij (nu tooltip en label voor de schermlezer), "Kies zelf per onderdeel" en de toetsregel (Esc kiest nog steeds Standaard). Inhoud en opslag zijn gelijk: relaxed/standard/hard en dezelfde drie onderdelen.

## Woordtelling voor en na (zichtbare woorden, `docs/ontwerp/startkaarten-29-11/tellen.mjs`)

| Kaart | Voor | Na | Wat |
|---|---|---|---|
| Hoe pittig moet het zijn? (niveaus) | 72 | 25 | zie hierboven |
| Zelf aanpassen (opties) | 298 | 124 | uitleg per optie alleen bij de rij met focus; inleiding en toetsregel korter |
| Hoofdmenu zonder save | 52 | 41 | omschrijvingen van Nieuw spel en Samen spelen korter |
| Hoofdmenu met save | 75 | 66 | Doorgaan en Nieuw spel korter |
| Samen spelen: opslagkeuze (hint) | 43 | 11 | per rol één zin plus "Er wordt niets overschreven." |

Niet aangepast, met reden:

- **Je naam voor Samen spelen (toestemming):** wordt door een andere agent herschreven (`fix-samen-toestemming-29-11`); `openToestemming` en `toestemmingHtml` zijn niet aangeraakt.
- **Keuzekaart "Hoe wil je spelen?":** al gedieet (ondertitel hooguit 6 woorden, `tekstdieet_test`), ongemoeid.
- **Recapkaart "Waar waren we?":** de inhoud is verhaaltekst (maximaal 48 woorden, `RECAP_MAX_WORDS`); verhaaltekst en gesproken regels vallen buiten deze opdracht. De omlijsting is al drie woorden.
- **Kaart "Nieuw verhaal" (oude save):** de zin is een zin van de eigenaar (`legacysave_test`), ongemoeid.
- **Eerste onboarding-tips en hints:** elk kaartje is al 8 tot 16 woorden (Je eerste klus, Geld en winkels, Zelf kiezen, enzovoort), ongemoeid.
- **Instellingen, tabblad Moeilijkheid:** opent alleen op verzoek van de speler en draagt nu de uitleg die van de kaart is gehaald; ongemoeid.

## Niet gezien

De kaarten zijn gerenderd als losse pagina's met de echte spel-CSS en de echte HTML-functies (1920x1080, 1280x720, 390x844), niet in Electron: de focus-stand (gele kaart), het laadscherm erachter en de echte toetsplaatjes (lettertekenset) zijn dus niet gezien; in de beelden staat de toetsnaam als tekst.
