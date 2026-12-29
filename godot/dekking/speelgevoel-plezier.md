# Speelgevoel: wat nu niet leuk is (29-12)

Audit van de Godot-versie vanuit een vraag: wat voelt vlak, saai, oneerlijk, te traag of zonder beloning? Gelezen uit code en
data; bedragen en tijden zijn uitgerekend, niet gespeeld. Niets is in beeld bekeken.

## Gedaan op deze branch

| Probleem | Wat goede spellen doen | Nu |
| --- | --- | --- |
| Een huis kopen (het duurste in het spel) gaf alleen muntgeluid | een grote aankoop wordt gevierd | melding met de prijs |
| Huur niet betaald: het contract verviel zonder een woord | waarschuwen vóór het verlies, en zeggen wat er gebeurde | waarschuwing de dag ervoor, en een melding bij het vervallen |
| Voordeel kopen en clubuitkering waren stil | geld en koop zijn zichtbaar, met wat het doet | melding met naam en werking, en het bedrag |
| Tank leeg was de eerste melding (trekker, vrachtwagen) | een reservelampje | melding onder 15% |
| De startkaart van een activiteit noemde medailletijden maar niet wat ze opleveren | de beloning staat vooraf in beeld | bedrag per medaille (of per ronde, of vanaf brons) |
| Een tweede keer goud bij dagprijs of eenmalige prijs gaf niets, zonder uitleg | zeggen waarom er niets komt | "Vandaag al uitbetaald" of "Dit prijzengeld had je al" |

Samen spelen: alle meldingen en bedragen zijn per speler; een gast krijgt de gebeurtenissen via het bestaande netwerkpad.
De bedragen op de startkaart komen bij een gast uit zijn eigen gespiegelde records; of de dagprijs al is geïnd weet alleen de host,
dus een gast kan vooraf nog een bedrag zien dat hij vandaag al had (de uitbetaling zelf klopt).

## Voorstellen voor de eigenaar, op volgorde

Alle getallen hieronder zijn gelijk aan de JavaScript-game. Wijzigen wijkt daarvan af, daarom niet stil aangepast.

1. **Kermisexploitant is een geldkraan (hoog, klein).** Een goede druk slaat de rest van de fase over, dus een ronde van drie
   ritten kan in ongeveer 11 s (negen drukken, elk na 1,2 s). Die ronde betaalt rond €105 zonder bonussen: ruim €500 per minuut,
   met reeks en niveau tot het plafond van 3x nog meer. Een taxirit levert ongeveer €30 tot €45 per minuut op, een huis in een
   wijk kost €1800. In één dienst van 4 minuten is dat huis dus betaald en zijn de andere banen zinloos.
   Voorstel: een goede druk telt, maar de fase loopt gewoon af (ronde 36 s, ongeveer €170 per minuut), en daarnaast €12 per rit
   naar €6 (ongeveer €100 per minuut). De gouden tests van de regels moeten dan mee.
2. **Vissen betaalt bijna niets (midden, klein).** Gemiddeld €0,23 tot €0,46 per vangst, dus €2 tot €4 per minuut, tien keer
   minder dan een bijbaan. Voorstel: prijsschaal 0,6 naar 2,5 (ongeveer €12 per minuut), zodat het rustig blijft maar meetelt.
   Alternatief: zo laten als ontspanning en dat op de startkaart zeggen.
3. **Huur vervalt bij de eerste gemiste dag (midden, klein).** Voorstel: een speldag respijt. De waarschuwing op deze branch
   verzacht het al.
4. **Kantoorklussen lopen ver uiteen (laag, klein).** Loket, rechtbank en de andere balies verschillen een factor 6 per ronde
   (ongeveer €20 tot €150) bij vergelijkbaar werk. Voorstel: naar €40 tot €60 per ronde trekken, na een proefronde.
5. **Kaart en reizen: niet beoordeeld in het spel (laag).** Snel reizen is direct met een laadscherm; er is geen reden gevonden
   om dat te veranderen.

## Bekeken en goed bevonden (geen actie)

- Politie: ontsnappen kan in 10 tot 20 s buiten zicht, hints de eerste keer, boete begrensd op een vijfde van je geld, na
  arrestatie geen verlies tijdens missies.
- Missies: checkpoints, opnieuw met een toets, overslaan als je vastzit.
- Activiteiten: aftellen 3 s, herstarten, record, "nog een keer", volgende medaille op de resultaatkaart.
- Bijbanen: lopend totaal, samenvatting aan het eind van de dienst, waarschuwing op 30 en 10 s.

## Niet beoordeeld

Rijgevoel en richten (andere werkstroom en alleen in beeld te beoordelen), telefoon, reacties van voorbijgangers, voetbal en
padel in het spel zelf, en de eerste vijftien minuten (andere werkstroom). Geen headless speelronde; alleen rekenwerk op de regels.
