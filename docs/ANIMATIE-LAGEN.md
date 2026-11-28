# Bovenlijflagen: een actie op een basisbeweging (#1403, ADR 0051)

Spec: `.specs-fire/standards/adr/0051-een-animatie-state-machine-voor-elke-mens.md` (aanvulling 28-11). Code: `game/js/animstate.js` (tabel, prioriteit, netwerk) en `game/js/modularpeople.js` (de poses).

## Wat het is

De basis (lopen, rennen, zitten, ...) komt van de state-machine. Daarbovenop draait hoogstens **één bovenlijfactie** met een botmasker (`UPPER_MASK`: borst, armen, nek, hoofd; benen en heup blijven van de basis). Zo kan iemand lopen en telefoneren, rennen en richten, staan en zwaaien, of lopen en een bank dragen, zonder dat de benen of de loopcyclus meedoen.

| Actie | Prio | In / uit | Hand | Past op | Pose |
|---|---|---|---|---|---|
| `aim` richten | 5 | 0,12 / 0,2 s | beide | staan, lopen, rennen, start, stop, draai, landen | pistoolclip (UAL), loop waterpas |
| `carry` dragen | 4 | 0,4 / 0,4 s | beide | idem plus zitten | beide handen naar de last (IK) |
| `wave` zwaaien | 3 | 0,2 / 0,3 s | een | staan, lopen (niet rennen), zitten | zwaaiclip van het pack |
| `drink` en `eat` | 3 | 0,5 / 0,5 s | schrijfhand | staan, lopen (niet rennen), zitten | hand naar de mond, glas kantelt, hapje (4 s per ronde) |
| `phone` telefoneren | 2 | 0,45 / 0,45 s | schrijfhand | staan, lopen (niet rennen), zitten | telefoon bij het oor |
| `gesture`, `bag` | 1 | 0,25 tot 0,4 s | | | gebaren; een tas aan de hand |
| `talk` | 0 | 0,25 / 0,25 s | beide | de toestanden met `layers.upper` | praatgebaren |

Schrijfhand: 1 op 10 mensen is linkshandig (uit het zaad, `ud.qLeft`); die doet telefoon, drinken, eten en tas links, gespiegeld.

## Regels

- **Prioriteit**: een aanvraag met een lagere prio dan de lopende actie wordt geweigerd; gelijke prio: de nieuwste wint. Richten verdringt dus dragen, en dragen komt terug zodra het richten stopt.
- **Basis**: een actie die op de nieuwe basis niet past (zwemmen, vallen, instappen, rennen bij telefoneren) valt weg met haar eigen uitfade-tijd.
- **Geen sprongen**: het gewicht loopt zacht (smoothstep) en de IK mengt de doelpositie en de elleboogdraai met dat gewicht (`modularReach`, `modularHoldPose`).
- **Lease**: `modularUpper(mesh, naam, lease = 0,15)` is een aanvraag die vanzelf afloopt; wie elk beeld aanvraagt (`carryPose`, `waveOverlay`, het richten) houdt de actie aan, stopt hij dan loopt ze uit.
- **Afstand**: alleen dichtbij (LOD 0) draait de laag; verder is er alleen de basis (zonder voorwerp).

## Een nieuwe combinatie toevoegen

1. Zet de naam **achteraan** in `UPPER` (`animstate.js`; de volgorde is het netwerk-id) en een regel in `UPPER_ACTIONS` met prio, `fadeIn`, `fadeOut`, `hands` en `bases`.
2. Voeg een `case` toe in `applyUpperAction` (`modularpeople.js`): een clip over het masker (`overlayModularClip`) of een IK-houding (`modularReach`, voorwerp met `holdUp` aan de hand).
3. Roep `modularUpper(mesh, 'naam')` aan vanuit de gameplay (elk beeld zolang de actie duurt).
4. Test in `scripts/animstate_test.mjs` (toegestane basissen, prioriteit) en `scripts/handheld_test.mjs` (voorwerp in de hand, geen sprong, linkshandig).

## Voorwerpen in handen

- `modularHandSocket(mesh, 'R' | 'L')`: een houder op de pols met dezelfde assen links en rechts (+x voor, -y naar de vingers, +z naar rechts). Wapens hangen in de rechter.
- Tweehandige wapens (jachtgeweer, uzi, polsstok): `modularAttack` brengt de linkerhand naar de voorste greep, zo ver als de schouder reikt (`foregripPoint`); hangt de greep te ver weg (stok op de heup), dan blijft de hand vrij.
- Bij het richten wordt de loop waterpas gezet (de clip hield het pistool 11 graden te hoog).
- Dragen: voorwerpen met een smalle vorm krijgen een eigen greeppunt (`grip` in `streetlife3d.js CARRY`); de matras ligt op de bereikbare hoogte.

## Samen spelen

De actie reist als bestaand animatiestatus-veld: één id (0 tot 127) in de **stoelbyte** van het spelersrecord van een speler te voet, met bit 0x80 (`net/codec.js`). Het snapshot blijft even lang en heeft hetzelfde wireformaat. Een oudere ontvanger leest de stoel alleen bij een speler in een voertuig en negeert de byte; een nieuwe ontvanger leest bij een oudere zender nooit bit 0x80. Een onbekend id van een nieuwere zender wordt genegeerd, een actie die op de basis van de ontvanger niet past wordt niet gezet, en zonder nieuw pakket loopt ze na 0,6 s af (lease).

- Wie ziet het: de host stuurt de actie van zijn eigen figuur (slot 0); een gast ziet hem op het lichaam van de gastheer. De actie van een gast zelf gaat nog niet naar de host (de invoerboodschap is niet gewijzigd): die ziet de gast alleen lokaal.
- Beloning en voortgang: geen; het is alleen beeld.
- Wegvallen of later aansluiten: de volgende snapshot zet de actie; er is geen toestand om bij te werken.
- Test: `scripts/handheld_test.mjs` (codec, record, lease, onbekend id) en `scripts/net_codec_test.mjs`.
