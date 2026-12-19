# Wereldsfeer en detail (v077)

Aanleiding: een AI-video "Hoe Groningen zou moeten voelen" (19-12; andere artstijl, veel meer detail). Wij nemen over wat in onze stijl past: iconische plekken
herkenbaar, nachtlicht, concertlicht, lucht en leven, kramen en schepen. Geen echte merken, altijd zomer, alles in het Nederlands.

Norm (ADR 0074/0075): stabiel 30 fps op mediane Steam-hardware, geen frame > 33,3 ms. Daarom alles gebakken of emissief, geïnstanced of per zone samengevoegd,
geen dynamisch licht, geen nieuw shaderprogramma en een budgettest per onderdeel. Een eigen laag, geen refactor van bestaande lagen.

## Opbouw

| Bestand | Rol |
| --- | --- |
| `game/js/ambiencedata.js` | Tabellen en pure regels: zones (uit `stad.json` meta.landmarks), neonteksten, budgetten, nachtgewichten, de hangende lijn, duiven, rondvaartroute. Geen three, geen kaart. |
| `game/js/ambienceplan.js` | Deterministische plaatsing op de echte kaart (`roadsNear`, `buildingsNear`, water). Zelfde kaart geeft dezelfde plekken. |
| `game/js/ambiencemodels.js` | Low-poly geometrie met vertexkleuren: paard, fiets, schepen, rondvaartboot, loopbrug, muziektent, duif, neonatlas. |
| `game/js/ambience3d.js` | Zonebeheer, bouwen per stap (één stap per rustig frame), nachtgewichten, duiven, rondvaartboten, census, prewarm-stand-ins. |
| `game/js/concertlight3d.js` | Rig voor het podium van het Openluchtconcert: kegels, spots, waas. |

`scene3d.js` roept alleen `initAmbience` en `updateAmbience` aan (twee regels). Schakelaars: `?perfoff=sfeer` (alles) of `?perfoff=<onderdeel>`:
festoen, terras, neon, uplight, duiven, beeld, fietsen, lichtmasten, schepen, rondvaart, loopbrug, muziektent, concert.
Census: `ambienceCensus()` en `window.__ambienceCensus()` (meshes, knopen, driehoeken, instanties per zone).

## Wat er staat

- **Binnenstad** (zone rond de Grote Markt): lichtsnoeren tussen de gevels van smalle straten (Poelestraat, Peperstraat, Kleine Peperstraat, Oosterstraat, Herestraat, Folkingestraat,
  Haddingestraat, Pelsterstraat; hooguit 40 snoeren, 5 per straat), terraslampen langs cafégevels (18), neonborden bij horeca (verzonnen teksten MOI, OPEN, BAR, BIER, NACHTHAP, FRITES,
  GEZELLIG, TAP in roze, blauw en amber, met een halo), verlichte torens (Martinitoren, Martinikerk, Der Aa-kerk, Goudkantoor: lichtvlakken van onderaf), duiven op de Grote Markt,
  de Martinikerk en de Vismarkt, en een rondvaartboot met kielzog op de Turfsingel.
- **Stationsplein**: het Witte Paard (Ome Loeks, grazend paard met veulen op een sokkel), fietsenstalling-velden (tot 252 fietsen in vakken met een looppad ertussen, één draw call),
  zes hoge lichtmasten met gloed, duiven.
- **Noorderhaven**: negen afgemeerde historische schepen (tjalk, botter, klipper; zeilen opgerold, tuigage, zwaarden), bolders langs de kade en een rondvaartboot.
- **Museum**: de H.N. Werkmanbrug (bestaande fietsbrug, dus begaanbaar) krijgt een blauw dek, leuningen en een rood-wit gestreepte paal met tuien.
- **Noorderplantsoen**: een muziektent (gloriette) bij de vijver.
- **Kramen**: marktkramen met worst (hangende trossen) en ontbijtkoek onder een rood-wit gestreepte luifel naast groente, kaas, vis en bloemen (`marketprops.js`, `cityprops.js`).
- **Nacht en lucht**: het blauwe uur (zenith, horizon en mist tussen -3 en -12 graden zonshoogte zijn blauwer verzadigd: `daynight.js`) en meer verlichte woonramen in de avond
  (`nightrules.js`, curve `wonen`: 70% om 20 uur).
- **Concertlicht**: het podium van het Openluchtconcert krijgt zes kleurwisselende kegels, spotschijven en rookwaas (`evenementen3d.js`).

Het nachtlicht volgt de bestaande nachtwaarde (`lightState.night`): de snoeren en neonborden gaan aan in de schemering, de uplight iets later.

## Budget (gemeten op de echte kaart, `scripts/ambience_world_test.mjs`)

Per zone hooguit 14 meshes en 16 knopen; alle zones samen hooguit 40 draw calls; 560 bolletjes, 252 fietsen, 48 duiven. Gemeten: binnenstad 7 meshes en 434 instanties,
stationsplein 4 meshes, Noorderhaven 2, museum 1, plantsoen 1; samen 15 meshes plus 5 duivenmeshes, twee boten en 14 stand-ins. Een zone bouwt als de speler binnen `r + 120 m` komt en de
tegels er staan, en gaat weg voorbij `r + 240 m`. De plantijd per onderdeel is 1 tot 40 ms (koud), één onderdeel per frame, alleen in een frame korter dan 34 ms.
De materialen hebben stand-ins zodat de prewarm-scan hun programma's in het laadscherm compileert.

## Samen spelen

Wereld, niet speler: de plaatsing hangt alleen van de kaart af (gezaaid), dus iedere speler bouwt dezelfde statische dingen zelf, ook een gast en wie later aansluit. Er gaat niets over
het net, er is geen beloning of voortgang en geen hostrecht. Het nachtlicht en de rondvaartboten volgen de gezamenlijke speelklok (`world.clock`); de duiven schrikken van de eigen speler
(cosmetisch, bewust lokaal). Tests: `scripts/ambience_test.mjs`, `scripts/ambience_world_test.mjs`; regel in `docs/COOP-GAST.md` (Levende wereld) en `scripts/coop_coverage.json`.

## Niet gedaan (volgende stappen)

- Nog niet in het spel in beeld bekeken: geen Electron gebruikt (opdracht). De modellen zijn wel op een losse modelpagina bekeken; de nachtlook, de neonhalo's en de snoeren in de straat nog niet.
- Rolkoffers en reizigers op het station en marktbezoekers met manden: vragen een draagprop in het voetgangerssysteem.
- Natte kinderkoppen: het wegdek en het terrein hebben al een natheid (`terrain3d.js`, plassen en ruwheid bij regen); geen aparte gloss-map toegevoegd.
- Spoelende kielzoggolven aan de kade, railings en kinderkoppen langs de Noorderhaven, een beweegbaar bruggedeel (de bestaande brug is een gewone weg; een kantelend deel zou niet kloppen met de botsing).
- Concertlicht in een poppodium-interieur: er is geen poppodium-soort in `interiorkinds.js`; de rig is klaar om er binnen het budget van ADR 0078 (hooguit 2 dynamische lichten, deze rig gebruikt er 0) in te hangen.
- Treurwilgen bij de muziektent komen van de bomenbranch (v077-g-bomen).
- Verzonnen club in groen-wit voor de Euroborg: er staat geen clublogo of -shirt in het spel; niets te vervangen.
