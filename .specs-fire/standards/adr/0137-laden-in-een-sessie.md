# 0137 - Laden in een sessie: de wereld terug, ieders voortgang blijft

- **Status:** besloten
- **Datum:** 2027-01-02
- **Spec:** [multiplayer.md](../multiplayer.md)

## Context

In een sessie kon niemand laden (#2106): het spel zei dat de groep beslist, maar er kwam geen stemming. ADR 0069 zegt dat
laden een gezamenlijke keuze is, voortgang is per speler (#429), en een opgeslagen spel bevat wereld en voortgang samen.

## Besluit

Iedere speler stelt een eigen opgeslagen spel voor; de groep stemt met de gewone stemregel (#1701). Na ja stuurt de
voorsteller het spel naar wie de sessie draait. De wereld komt uit dat spel; van de spelers komt alleen de voortgang van
de voorsteller eruit (`GroupLoad.Merge`). De anderen houden wat ze hadden. Vóór het toepassen wordt automatisch bewaard.

## Afgewezen

- **Alles uit het slot, voor iedereen.** Een medespeler verliest dan geld en verhaal door het spel van een ander, en wie
  er niet in zat zou leeg beginnen.
- **Alleen de host mag laden, of de sessie eerst stoppen.** Een hostrecht, en op een dedicated server onmogelijk.
- **Alleen de voortgang van de voorsteller, de wereld blijft.** Dan is het geen laden: tijd, plek en voertuigen horen erbij.

## Gevolgen

Elk nieuw systeem met een deel per speler moet in `GroupLoad` (of `GuestEarnings`) staan, anders gaat dat deel voor alle
spelers mee met de wereld. Met twee spelers beslist de voorsteller alleen, zoals bij elke stemming.
