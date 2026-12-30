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

## Balans, akkoord van de eigenaar (29-12) en gedaan

- **Kermisexploitant:** betaalde ruim €500 per minuut doordat een goede druk de rest van de fase oversloeg. De fase loopt nu af,
  het loon is €3 plus €3 per rit (maal de vaste 1,5) en tot €6 fooi: ongeveer €37 per minuut op niveau 1 en €44 op niveau 5.
  Een dienst zonder misser is foutloos. Een helper geeft nog steeds €4 per keer.
- **Vissen:** prijsschaal 0,6 naar 1,8, ongeveer €10 tot €20 per minuut (meer met een vol visboek). Onder de taxi.
- De JavaScript-game is niet aangepast; de gouden test van de regels slaat de kermis over.

## Voorstellen voor de eigenaar, op volgorde

Niet goedgekeurd of niet beoordeeld. Alle getallen hieronder zijn gelijk aan de JavaScript-game. Wijzigen wijkt daarvan af, daarom niet stil aangepast.

1. **Huur vervalt bij de eerste gemiste dag (midden, klein).** Voorstel: een speldag respijt. De waarschuwing op deze branch
   verzacht het al.
2. **Kantoorklussen lopen ver uiteen (laag, klein).** Loket, rechtbank en de andere balies verschillen een factor 6 per ronde
   (ongeveer €20 tot €150) bij vergelijkbaar werk. Voorstel: naar €40 tot €60 per ronde trekken, na een proefronde.
3. **Kaart en reizen: niet beoordeeld in het spel (laag).** Snel reizen is direct met een laadscherm; er is geen reden gevonden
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
