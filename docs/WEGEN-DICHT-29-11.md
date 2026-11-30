# Wegen dichtzetten (#1049, 29-11-2026)

> Besluit van de eigenaar (29-11): bij de verkeersbug waar auto's de hoek afsnijden of vastlopen kiezen we voor
> **dichtzetten waar het fout gaat**, niet voor de wereld herbouwen. Branch `wegen-dicht-29-11`, niet gepusht.
> **Niet in beeld bekeken**: alle bewijs is node op de prebuilt wereld (`game/world` als junction); de slagbomen zijn nog
> niet gezien in Electron.

## Wat het is

- `game/js/roadclosuresdata.js`: de lijst. Per regel `id`, `name`, `why` (gebouw, water, gevel, stomp), `a` en `b` (de twee
  uiteinden van de weg in wereldmeters) en `bars` (de slagbomen: `[x, y, hoek van de weg, breedte]`).
- `game/js/roadclosures.js`: pure herkenning. Een weg is dicht als zijn eerste en laatste punt binnen 1,5 m van `a` en `b`
  liggen (in elke richting). Dat is het *knooppuntpaar*: de tegels hebben geen OSM-id, maar de uiteinden zijn OSM-knopen en
  blijven bij een nieuwe tegelbouw op dezelfde plek. Het resultaat wordt op de weg onthouden (`road._closed`).
- Gebruikt door `roadaccess.js` (`roadAllowed` is voor auto en fiets onwaar; lopen mag; `offenceOf` geeft geen overtreding),
  daarmee de stadsgraaf van `routing.js` en de minikaart; door `vehicle/traffic.js` (`canUseRoad`, ook voor fietsen en
  scooters) en door `roadgraph.js` (`setRoadNet` laat dichte rijen weg: provinciegps).
- `game/js/roadclosures3d.js`: de zichtbare afsluiting. Een rood-witte slagboom op twee palen dwars over de rijbaan, met een vast
  botslichaam via `addStaticCollider` (geen onzichtbare muur: je ziet wat je raakt). Hij is zo breed als de rijbaan en staat
  3,5 m of meer van het knooppunt af; voetgangers lopen over het trottoir of de berm erlangs. Slagbomen komen en gaan met hun
  tegel (`map.onTiles`), zoals de luifels.
- `scripts/world/road_closure_scan.mjs`: de generator. `--write` herschrijft de lijst, zonder `--write` alleen een tabel.
  Gescand zijn het centrum, Oostwijk, de zuidring, de Molenstreek en dorp Wildeplaats (straal 700 m, 2186 autowegen).
  Meer plekken: `--spot=naam,x,y`.

## Welke wegen

Alleen korte stukken (tot 100 m; een lange weg met een knelpunt blijft open):

| Reden | Regel | Aantal |
|---|---|---|
| gebouw | hartlijn loopt door een voetafdruk zonder doorgang (`roadfit.js`: `c = 0`) | zie lijst |
| water | hartlijn loopt door open water zonder brug | 0 gevonden |
| gevel | gevel binnen een halve autobreedte (0,95 m) van de hartlijn, stuk tot 30 m | zie lijst |
| stomp | serviceweg of pad van hoogstens 60 m met een doodlopend einde en minder dan 3 m keerruimte | zie lijst |

Een dode woonstraat (een gewone straat met huizen) blijft open: dat is geen stomp.

**Veiligheidstoets** (in de generator en in `scripts/roadclosures_test.mjs`): een stuk gaat niet dicht als
1. het open net daardoor uiteenvalt (de twee uiteinden zijn dan niet meer verbonden), of
2. een woning, station, ziekenhuis, brandweer, politiebureau, veerterminal, woonboot of verhaalplek (`reis`-doel van een
   verhaalstap) binnen 15 m (verhaalplek 40 m) geen andere open weg binnen 40 m overhoudt.

Zo blijven de belangrijkste plekken bereikbaar. In de gescande gebieden vielen 15 kandidaten af op die toets (zie de uitvoer
van de generator).

## Bewust niet gedaan

- **Pelsterstraat/Vismarkt (63,235) en Stalstraat (71,23)** (#1049-commentaar 24-11): de gevel staat op 1,65 tot 1,9 m van de
  hartlijn, een auto past. Het probleem is de bocht, geen onbegaanbare weg; dat zijn echte centrumstraten, dichtzetten maakt
  het centrum slechter bereikbaar. Ze blijven open; de bochtbogen (`turnarcs.js`) blijven de oplossing.
- Havens en snackwagen staan niet als eigen controle in de toets (geen vaste coördinaat in de data); de woonbootbebouwing, de
  stations en de verhaalplekken wel. De snackwagen komt pas laat in het verhaal (`reis`-doelen tellen mee).
- Alleen de vijf gescande gebieden. De rest van de provincie heeft geen regels; de generator kan er later bij.
- Geen Electron-run: slagbomen niet in beeld gezien, geen botsing met een echte auto geprobeerd.
- Het bestaande `drive_audit`, `network_drive_test`, `junction_sim_test` en `verkeer_wereld_test` zijn niet opnieuw gedraaid
  (zwaar; de coördinator draait ze bij de release).

## Samen spelen

De lijst en de slagbomen zijn wereldgeometrie en voor iedereen gelijk: een gast bouwt ze zelf uit dezelfde tegels en data, er is
geen bericht en geen save-veld. Het AI-verkeer dat de dichte wegen mijdt simuleert de host. Test: pure test en wereldtest in
`scripts/roadclosures_test.mjs`, geen testbankstap. Regel: `docs/COOP-GAST.md` (Dichtgezette wegen).

## Raakvlakken met andere agents

`game/js/roadaccess.js`, `roadgraph.js`, `vehicle/traffic.js` en `scene3d.js` hebben elk een paar regels erbij (import plus een
regel). Een agent die die bestanden ook aanraakt, heeft hooguit een triviaal conflict.
