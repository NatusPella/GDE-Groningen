# Invarianten voor de fuzz-test (afstemming pakket 30 en golf3-f2-qa)

`game/js/invariants.js` is puur (geen DOM, geen THREE) en bedoeld om vanuit een fuzz-test te importeren.

```js
import { INVARIANTS, brokenNow, createInvariantChecker } from '../game/js/invariants.js';
import { trackedMachines } from '../game/js/statemachine.js';

brokenNow(world, ctx);            // -> [{ id, detail }]: alles wat op dit moment niet klopt, zonder grace
const c = createInvariantChecker();
c.check(world, ctx);              // -> [{ id, detail, holders, checks }]: pas na de grace van de regel (in beelden)
c.reset();
```

`ctx` is optioneel; elk veld mag ontbreken:

| Veld | Betekenis |
| --- | --- |
| `player` | het lichaam van dit apparaat (standaard `world.player`) |
| `screens` | `{ pauzemenu, kaart, winkel, wachtscherm, wiel }`, elk waar of onwaar |
| `cinematic` | er speelt een filmpje |
| `machines` | lijst machines van `statemachine.js` (bijvoorbeeld `trackedMachines()`) |
| `wisselBezig` | er loopt een overdracht (`coophostwissel.js wisselBezig`) |
| `mugging` | de stand van de beroving |

De regels (`INVARIANTS[i].id`): bestuurder-en-stoel, voertuig-en-zwemmen, activiteit-en-neer, duif-en-voertuig,
dood-zonder-respawn, pauze-zonder-houder, pauze-houder-zonder-pauze, wachtscherm-zonder-sessie, geld-onderweg-zonder-jacht,
jacht-zonder-geld, twee-schermen, stemming-zonder-gasten, stemvraag-zonder-stemming, sessieresten, machine-over-tijd.

In het spel (dev-modus) staat de checker op `window.__invariants`; hij meldt met `console.warn`, hoogstens één keer per seconde per regel.

Resetmomenten voor de fuzz: `runReset('load' | 'respawn' | 'sessionEnd' | 'stuck', world)` uit `game/js/lifecycle.js`;
`resetNames(soort)` geeft wie er is aangemeld. Na een reset hoort `brokenNow` leeg te zijn.

Voorbeelden van gebruik staan in `scripts/statemachine_test.mjs` en `scripts/state_reset_behavior_test.mjs`.
