# Plan 13-12, golf3-f5-fun: game feel en fun, per speler

Branch `golf3-f5-fun` (vanaf `integratie-0.73`). Dimensie: de moment-tot-moment-speelervaring. De eigenaar vroeg daarbij om een
review van alle activiteiten in Samen spelen; dit plan legt die twee op elkaar: **voelt het spel voor een gast hetzelfde als voor
wie het spel opende?**

## Wat er al is (niet opnieuw doen)

Snelheids-FOV, lean, snelheidsstrepen, hit-stop, schermschudden, sprongbuffer en coyote time, gewicht te voet, landingsstof,
haptiekprofielen, raakbevestiging, rakelings met reeks, sprongbonus, tempobonus bij bijbanen (`gamefeel.js`, `landfeel.js`,
`footfeel.js`, `combatfeel.js`, `haptics.js`, `sidejobfeel.js`; zie `docs/AAA-JUICE-23-11.md`). De bouwstenen zijn er.

## De hefboom

Bijna elke feel-regel vraagt `v.driver === 'player'` of leest `world.lastImpact`. In Samen spelen rijdt de host het voertuig van
een gast, en dat voertuig heeft ook `driver === 'player'` (`coopbestuur.js`, met `coopBestuurder = plek`). Gevolg, uit de code
gelezen:

| Moment | Gastheer | Gast (tot 13-12) |
|---|---|---|
| Botsing met je voertuig | schudden, hit-stop, trilling | niets; het beeld van de gastheer schudde, zijn tijd vertraagde en zijn controller trilde |
| Harde landing | camerazakking, trilling, stof | niets; de camera van de gastheer zakte |
| Ontploffing dichtbij | schudden naar afstand | niets |
| Rakelings, reeks, sprongbonus | geld, chip, tellers | niets (een gast draait `updateGameplay` niet) |

## Volgorde (impact, kosten)

1. **Klap per speler** (hoog, S): wie in het voertuig zit voelt de klap, niemand anders. Bericht `klap`. Gedaan.
2. **Rakelings en sprong voor elke bestuurder** (hoog, M): de regels uit `achievementtracker.js` naar een pure module
   (`rakelings.js`), de host draait ze per gast, bericht `rijbonus`. Gedaan.
3. **Landing en ontploffing per speler** (middel, S). Gedaan.
4. **Review van de beloningsmomenten per activiteit bij een gast** (middel, M): zie de tabel onderaan.

## Samen spelen

Iedereen is gelijk: de klap is van wie in het voertuig zit, de bonus van wie stuurt, elk in zijn eigen geld en tellers. De host
rekent uit (zijn simulatie), de gast begrenst wat hij aanneemt. Geen opslag, geen hostrecht. Regel: `docs/COOP-GAST.md`,
"Game feel per speler". Tests: `scripts/multiplayerfeel_test.mjs`, `scripts/rakelings_test.mjs`.

## Stand

Zie het eind van dit bestand; bijgewerkt bij elke commit.
