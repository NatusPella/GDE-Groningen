# Speelgevoel: duidelijkheid (verwarrend of makkelijk te missen)

Doorlichting van de Godot-versie op 29-12, met drie vragen per handeling en per toestand: is hij te ontdekken
(knophint, tip, Hulp), is de timing eerlijk en aangekondigd, en wordt de uitkomst uitgelegd.

**Werkverdeling.** Knophints die aan dingen, mensen en voertuigen in de wereld hangen en het keuzewiel (ook groeten)
zijn van `godot/interactie`. De HUD-herindeling is van `godot/hud-volledig`; de eerste vijftien minuten en richten en
geluid hebben eigen agents. Hieronder staat wat daarvoor blijft liggen.

Niet alles is spelend nagelopen: de lijst komt uit de code (invoeracties, events per speler, meldteksten, Hulp).

## Hersteld in deze branch

| Toestand | Was | Nu |
| --- | --- | --- |
| Aanhouding te voet | 1 seconde binnen 1,5 m, geen enkel signaal; de voortgang werd berekend maar nergens getoond | 3 seconden, meteen "Een agent grijpt je vast! Ren weg (Shift)", balk "Aanhouding", controller trilt; wegrennen breekt af |
| Aanhouding in voertuig | 2 seconden, melding pas na 0,6 s, geen balk | 3,5 seconden, melding meteen, balk "Aanhouding · Rij weg!" |
| Gast bij Samen spelen | kreeg geen voortgang van de aanhouding | voortgang in de statussectie (protocol 20) |
| Agent grijpt naar je | je liep opeens traag, zonder uitleg | melding dat je struikelt |
| Buiten adem tijdens achtervolging | stil langzamer | melding |
| Getuige belt | "zeg sorry", zonder toets of prijs | melding noemt de toets en dat het geld kost |
| Groet genegeerd (slechte naam) | niets te zien | melding met de reden |
| Huurhuis opgezegd wegens te weinig geld | stil | melding |
| Tank bijna leeg | pas iets bij leeg | melding bij 12 procent, een keer per tankbeurt |
| G-toets in Besturing en Hulp, Toetsen | heette "Je eruit praten" (groeten was daardoor onvindbaar) | "Groeten, helpen, sorry zeggen" |
| Hulp | niets over mensen op straat of over de politie | kopjes "Mensen op straat" en "Politie" |

## Ontbrekende interacties: voor `godot/interactie`

- **Groeten (G, pad links):** geen hint bij iemand binnen 4 m. Staat alleen 8 seconden in de hulpregel en in het wiel.
- **Iemand overeind helpen (G, 2,5 m):** geen hint; wie op de grond ligt, gaat voor bij dezelfde toets.
- **Sorry zeggen tegen de beller (G, 6 m):** geen hint boven de beller, geen prijs vooraf (80, 100 of 150 euro, minder
  bij bekenden), en de beller is niet gemarkeerd. Zonder genoeg geld gebeurt er niets en hoor je niet waarom.
- **Actiewiel (Q te voet, Y in voertuig, op de controller de kaartknop vasthouden):** nergens aangekondigd.
- **Kusje of high five (K), Zeg Moi (Z), roepen en wijzen (7, 8, 9), doel delen (0):** geen hint.
- **Zakkenroller:** de dief heeft een marker, maar niet dat dichtbij komen genoeg is om de portemonnee terug te pakken.
- Past `godot/interactie` de toets voor groeten aan, pas dan ook `help.mensen.*` en `police.witnessCalling` aan.

## Nagelopen en in orde

Deuren, winkels, automaat, tanken, spuiten, garage, in- en uitstappen, trein, bus, taxi, fietsenrek, lijndienst,
onderdelen oprapen, dieren aaien (allemaal een knophint); missie starten (hint en marker); activiteiten en bijbanen
(eigen paneel met toetsen); boten en vliegtuigen (eigen regels); aanhouding afgerond (scherm met boete, melding over
ingenomen buit); ziekenhuis (scherm met rekening); beroving (waarschuwing per wijk, melding met bedrag en afloop);
gezocht (sterren, reden per overtreding, tips om te ontkomen, zoekcirkel); boetes en flitsers (eerst een
waarschuwing, daarna bedrag en reden); honger (tips en niveaus); missie mislukt (reden en opnieuw); tijdklok
(waarschuwing bij 30 en 10 seconden); vermoeidheid in de vrachtwagen (rand in beeld).

## Niet hersteld

| Punt | Waarom niet |
| --- | --- |
| Verborgen toetsen: springen (spatie), sluipen (Ctrl), eerste persoon (C), passieve stand (P), uitkijkseintje (H), outfit (6), routepunt op doel (5), snel opslaan en laden (F5, F9), foto (F8), prestaties (I), bedrijven (B) | staan alleen in Hulp, Toetsen en Besturing; een hint per toets maakt het beeld vol. Kandidaat voor een les op het eerste zinvolle moment (agent eerste vijftien minuten) |
| Voertuigtoetsen: aanhanger (X), andere zitplaats (Z), grootlicht (L), alarmlichten (P), richtingaanwijzers, schakelen (J, punt, komma), snelheid vasthouden (-), vrijzetten (Backspace), aftakas (G), hef (N) | zelfde reden; de uitleg per voertuigsoort kan ze noemen |
| Geen brandstofmeter in de HUD, alleen nu de waarschuwing | HUD is van `godot/hud-volledig` |
| Passieve stand (PvP) heeft geen blijvend teken in beeld | HUD, `godot/hud-volledig` |
| Aanhoudscherm toont alleen de boete; "sterren gewist", "spullen houd je" en het bureau worden gemaakt en niet getoond | het laadscherm is van de HUD-kant; staat nu wel in Hulp, Politie |
| Getuigentelefoontje heeft geen aftelling | hoort bij de marker op de beller (`godot/interactie`) |
| Huur: geen waarschuwing de dag ervoor | vraagt een nieuwe gebeurtenis in de economie |
| Wapens, richten, schade van politiekogels | agent richten en geluid |
| Controller: de toetsnaam in een melding volgt het apparaat bij het maken van de tekst | bestaand gedrag van alle meldingen |
| JavaScript-game: aanhouding blijft daar 1 en 2 seconden | deze opdracht is de Godot-versie; besluit voor de eigenaar |

## Restpunten van #1615

| Punt | Stand in de Godot-versie |
| --- | --- |
| Kaartje bij een vak dat stil opengaat | gebouwd: "Nieuw voor je open" met de naam van het vak; vervangt de meldregel; wacht op zijn beurt en komt niet tijdens een achtervolging; blijft ook met uitleg uit |
| Een kaart tegelijk | gebouwd: de kaart met bewegende stappen, de lessen, de tips en het oefenkaartje wachten op elkaar (altijd, niet alleen de eerste minuut) |
| Toegankelijkheidskeuze bij de eerste start | stond al in deze branch op het scherm na "Nieuw spel" (grotere tekst, rustig beeld, voorlezen); niets gewijzigd |
| Unlock-tabel | de gegevens stonden in `data-src/progress/unlock.json`; nu `StoryGate.Table` en een kopje Vrijspelen in de Hulp (wat open is, en de eerstvolgende vier met wie ze opent); een test eist een naam en een regel per vak |

Niet gedaan uit #1615: meting van wanneer elk vak opengaat (speeluren), de klok in M01, de betaling van M03 en tips
voor de gast (raken missiedata of het netwerk).

## Niet in beeld bekeken

Zie het commitbericht voor wat wel als beeld bestaat. De balk bij een gast en in een voertuig, de meldingen voor
struikelen, buiten adem, huur en tank, en het trillen van de controller zijn niet in het spel gezien.
Ook niet gezien: het kaartje van een nieuw vak en het kopje Vrijspelen. De unittests zijn niet gedraaid.
