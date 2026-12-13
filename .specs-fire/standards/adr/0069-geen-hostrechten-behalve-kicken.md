# 0069 - Geen hostrechten behalve kicken

- **Status:** besloten
- **Datum:** 2026-12-13
- **Spec:** `.specs-fire/standards/multiplayer.md` (Rollen), `.specs-fire/standards/ui-taal.md` (wachtkamer), AGENTS.md ("Multiplayer bij ontwerp", constitution 10), `docs/MULTIPLAYER-VISIE.md`; bouwt voort op [0007](0007-opener-is-geen-baas.md)

## Context

ADR 0007 zei al dat wie het spel opent geen baas is, maar liet drie gaten: "het enige extra recht is kicken en de wachtkamer beheren",
"een filmpje voor iedereen overslaan blijft bij de opener" en "de opener draait de wereld". In de praktijk lekte dat door: nieuwe
functies kregen een "alleen de host" (live bussen, ADR 0063; het overslaan van een scène; het starten in de wachtkamer) en elke
keer moest iemand opnieuw uitleggen waarom dat wel of niet mocht. De eigenaar besliste op 13-12: in Samen spelen mag niets alleen de host
kunnen, behalve spelers kicken.

## Besluit

- **Het enige hostrecht is een speler uit de sessie verwijderen (kicken).** Elke speler is gelijkwaardig. De host is alleen wie de
  sessie host, en dat kan wisselen (#439).
- **Gameplay is nooit een hostrecht.** Tijd, weer, reizen, slapen, laden, cheats, pauzeren, het overslaan van een filmpje voor
  iedereen, winkels, missies, bijbanen en de moeilijkheid zijn eigen keuzes of gezamenlijke keuzes (voorstel, dan J/N van de groep,
  zoals bij de tijd). Het gezocht-niveau (wanted) is per speler. Voortgang en beloning zijn per speler (#429). De wereldtoestand
  (trein, deur, bewoner) synchroniseert voor iedereen gelijk.
- **Uitvoering is geen recht.** Sommige taken draait precies één speler per sessie, omdat twee uitvoerders tegenstrijdige uitkomsten
  geven: de wereldsimulatie, het openen van het hek, één opvraag per sessie van live OV (ADR 0063, 0067). Dat is een uitvoeringsdetail
  van het hosten. Het geeft de uitvoerder geen zeggenschap: de uitkomst is voor iedereen gelijk en elke speler kan het initiatief
  nemen (een gast vraagt, de uitvoerder voert uit zonder eigen akkoord). Een uitvoeringsrol moet bij een hostwissel
  vanzelf overgaan, met dezelfde toestand, en geen ander recht meebrengen.
- **Wat de host wel blijft doen, omdat het het hosten zelf is en niet de gameplay:**
  - spelers kicken;
  - de sessie openbaar maken in de lobby (de #438-melding; privé blijft de standaard). De sessie is van wie hem host: zijn
    verbinding en naam staan in de lijst;
  - de wachtkamer openen en het hek openen bij het starten (Spel starten). Iedere speler in de wachtkamer kan het starten voorstellen;
    de host voert uit en bevestigt alleen het hosten (sessie, verbinding), niet of het spel mag beginnen.
  Het onderscheid: een host-handeling raakt de sessie (wie erin zit, waar hij te vinden is, wanneer hij opent); een gameplay-handeling
  raakt de wereld of de voortgang van spelers. Het eerste mag bij de host blijven, het tweede nooit.

## Afgewezen

- **De host als beheerder (tijd, reizen, winkels, missies):** één speler bepaalt het tempo van de anderen; precies de klacht die #439
  en ADR 0007 oplosten. Verdwijnt de host, dan stopt het spel voor iedereen.
- **De host beslist over tijd, reizen en missies, de anderen mogen vragen:** dezelfde macht met een beleefder gezicht, en elke nieuwe
  functie moet opnieuw bepalen wat de host mag.
- **Stemmen over alles, ook over starten en openbaar maken:** gezamenlijke gameplaykeuzes (tijd, scène overslaan) stemmen we wel.
  Het openen van de eigen verbinding of een openbare vermelding hoort bij wie hem host; daar over stemmen is een extra stap die niets
  oplost, en de privacyregel (constitution 10) vraagt juist dat een openbare vermelding een bewuste keuze van de hostende speler is.
- **Een ander hostrecht naast kicken (bijvoorbeeld stopzetten voor iedereen):** stoppen is een voorstel met J/N van de groep (#642).

## Gevolgen

- AGENTS.md ("Multiplayer bij ontwerp", constitution 10), `multiplayer.md`, `ui-taal.md`, `MULTIPLAYER-VISIE.md` en de ADR's 0063 en
  0067 noemen dit besluit; "alleen de host vraagt op" heet daar "één speler per sessie vraagt op (nu de host), overdraagbaar".
- Het aanvullende besluit in ADR 0007 ("een filmpje voor iedereen overslaan blijft bij de opener") is vervangen: overslaan voor
  iedereen wordt een voorstel met J/N van de groep, net als de tijd. De uitvoering (de scène en de klok hangen aan de wereld van de
  opener) blijft bij de opener, maar zonder eigen akkoord. De code volgt dit nog: tot dan doet de opener het zelf (open punt).
- Elke nieuwe functie krijgt bij "Samen spelen" de vraag: wat is hier uitvoering en gaat dat bij een hostwissel vanzelf over? Een
  "alleen de host" in een regel, test of tekst is een fout, tenzij het een van de drie host-handelingen hierboven is.
