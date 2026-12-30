# Speeltest 0.75.0

Voor de eigenaar. Dit is de Godot-versie; de oude [SPEELTEST.md](SPEELTEST.md) is voor nieuwe spelers.

## Meld dit (F10)

Zie je iets, druk dan meteen op **F10** (of kies "Meld dit" in het pauzemenu, ook met de controller).

1. Het spel maakt eerst een schermafbeelding.
2. Kies een soort: Werkt niet, Ziet er raar uit, Hapert, Onduidelijk, Leuk of Idee.
3. Typ zo nodig een paar woorden en kies Bewaren.

Plek, verhaalstap, voertuig, beeldinstellingen, beeldtijden, fouten en een kopie van je spel gaan vanzelf mee. Alles blijft op je eigen computer. Het spel pauzeert niet. Meld liever te veel dan te weinig.

Werkt F10 niet, dan heb je een build zonder deze knop: maak een schermafbeelding en noteer de plek en de tijd.

Andere toetsen: E gebruiken, M kaart, T telefoon, F5 snel opslaan, F9 snel laden, F8 foto, Esc pauze.

## Blok 1: nieuw spel tot de eerste opdracht (ongeveer 30 minuten)

Kies **Nieuw spel**. Sla niets over, ook de films niet.

- Vliegtuig, uitzicht, landing, taxi en aankomst: zwarte gaten, haperingen, camera door een muur, stemmen die ontbreken of niet passen.
- Tammo en Tessa maken: zie je de gekozen kleren daarna ook in de films en op straat?
- Dozen naar binnen dragen en verder tot de eerste opdracht klaar is: weet je steeds waar je heen moet?
- Uitleg: te vroeg, te laat, dubbel of over iets anders heen?

## Blok 2: vrij rijden en lopen (ongeveer 20 minuten)

- Stap in en uit bij een personenauto, vrachtwagen, bus, trekker en motor, ook vlak naast een muur.
- Rijd door het centrum, over de ringweg en een stuk het Ommeland in. Rijd ook een keer heel hard.
- Loop over de Grote Markt en ga een winkel of woning binnen.
- Open de kaart en zet een doel.
- Let op haperingen (beeld staat stil), zwevende of flikkerende dingen, gekke waterbeweging en tekst die buiten beeld valt.

## Blok 3: doe wat leuk lijkt

Kies zelf. Meld ook wat wel goed voelt (soort "Leuk").

## Wat je noteert

- Wat je deed, wat je verwachtte en wat er gebeurde.
- Waar je langer dan een minuut niet wist wat je moest doen.
- Haperingen: hoe lang ongeveer en bij welke handeling.
- Na afloop in een paar regels: wat was het leukst, wat het vervelendst, zou je doorspelen?

## Nog niet in beeld bekeken

Volgens de opmerkingen bij gesloten issues is dit niet of maar half gecontroleerd. Kom je er langs, kijk dan extra goed.

| Onderdeel | Let op |
|---|---|
| Kaart en minikaart (#1972) | ringweg, nacht, heel snel rijden |
| Boeren (#1969) | verkeer op buitenwegen, maaier, spuit, bietenrooier |
| Voertuigen en aanpassingen (#1893, #1887) | spoilers, zwevende daken, uitlaten, bus van binnen, vrachtwagens op bedrijventerreinen |
| Instappen en inzittenden | machinist achter de treinruit, passagier achterop de motor |
| Eten en drinken (#1756) | zit het voorwerp in de hand? |
| Politie, inbreken (#1684, #1677) | zichtkegels, getuigen, de gezien-meter |
| Races, busdienst, brengdiensten (#1629, #1686, #1631, #1685) | opnieuw starten, haltes, boot of helikopter laten brengen |
| Voetbal (#1179, #1117) | een hele wedstrijd, ook op een dorpsveld |
| Flats, stations, parkeren (#1556, #1740, #1741) | liften en gangen, stationsborden, parkeerplekken |
| Vliegen (#1635) | baanlampen en glijpad bij Eelde |
| Flikkeren (#917) | gevels van dichtbij en ver weg |
| Haperingen (#1534, #1613) | lange stilstand is nog niet uitgesloten |
| Laden | loopt de laadbalk door bij de eerste start? |
| Samen spelen (#1565, #1969) | alleen te testen met twee spelers |

## Meldingen bundelen

In de map van het project:

```
node scripts/playtest/meldingen.mjs
```

Dit leest `%APPDATA%\Godot\app_userdata\GDE Groningen\meldingen` en schrijft daar `overzicht.md`: een tabel met plaatjes en per melding de gegevens. Een andere map of uitvoer kan met `node scripts/playtest/meldingen.mjs <map> --uit=<bestand.md>`. Geef `overzicht.md` en de map aan de coördinator. Elke melding bevat een kopie van je spel; zet de map niet in git.
