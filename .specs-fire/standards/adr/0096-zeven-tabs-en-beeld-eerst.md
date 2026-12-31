# 0096 - Zeven tabs, één menu per ding en beeld eerst

- **Status:** besloten (de eigenaar koos op 22-12-2026 deze indeling en liet haar in het spel bouwen)
- **Datum:** 22-12-2026
- **Spec:** [ui-taal.md](../ui-taal.md) ("Menu's"), `DESIGN_SYSTEM.md` ("Version 2: picture first"); bouwt voort op [0040](0040-zomerse-zeefdruk-als-designsysteem.md)

## Context

Het pauzemenu had vijf groepen met veertien onderdelen, veel zinnen en percentages. De boerderij en voetbal zaten diep, en het spel heeft ook treinen, bussen,
vracht en vliegen: een eigen tab per systeem houdt niet op. Het ontwerp was klikbaar (route B); de map `docs/ui-prototype-21-12` is opgeruimd en staat in de git-geschiedenis (`git show 27ee03512:docs/ui-prototype-21-12/route-b.html`).

## Besluit

- Zeven tabs bovenin: Nu, Kaart, Spelen, Bedrijven, Spullen, Samen en Systeem, met de onderdelen links. De opgeslagen onderdeel-id's blijven gelijk.
- Eén ding heeft één menu, met doen en beheren bij elkaar. Spelen en Bedrijven openen hetzelfde menu.
- Tijdens een dienst, rit of wedstrijd geeft Esc een klein pauzeblad. Onder Stoppen staat vooraf wat je houdt en wat vervalt.
- Beeld eerst: hooguit 60 woorden op een keuzescherm en 15 in de HUD, geen procenttekens, één gele knop.

## Afgewezen

- **Een zelf te kiezen (vastgepinde) tab:** verhelpt het zoeken niet en iedere speler krijgt een ander menu.
- **Een tab per systeem (voetbal, boerderij, trein):** groeit door bij elke nieuwe sim.
- **Doen onder Spelen en beheren onder Bezit:** een boer zoekt dan op twee plekken naar dezelfde boerderij.
- **Overal halverwege bewaren:** korte klussen verdienen dat bouwwerk niet; alleen trein, bus en vracht krijgen het later.

## Gevolgen

- Tests die de oude rail, woorden of volgorde vastleggen, veranderen mee met het scherm.
- Bewaren bij een halte bestaat nog niet. Tot het gebouwd is, zegt het pauzeblad dat de dienst eindigt.
- Samen spelen: menu en HUD zijn per speler; er komen geen netwerkberichten bij.
