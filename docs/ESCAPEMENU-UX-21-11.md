# Escapemenu: UX-notitie Loopbanen en Spullen (21-11)

Opdracht van de eigenaar na de eerste speelsessie: de submenu's onder Loopbanen en Spullen kunnen beter. Dit is de audit per submenu, wat er is gebouwd en wat nog open staat. Naslag; de regels voor menu's staan in [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/ui-taal.md) en [`DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md). Beelden: `docs/beeld-21-11/menu/` (voor en na, 1280x720 en 1920x1080).

## Loopbanen (`game/js/loopbaanui.js`)

**Audit.** Een smalle lijst links (19 vakken in drie groepen) en rechts een lang paneel: kop, ladder, twee getallen, de stap, de start, de bezigheden en de uitleg. Problemen: de volgende stap stond pas onder de ladder en de getallen, op 720p vaak buiten beeld; je zag niet waar je zat in het menu; "wat vergrendeld is en waarom" ontbrak (een niveau zei alleen "Nog niet", een bezigheid "Nog niet gedaan"); er was geen samenvatting van wat je al gedaan had.

**Gebouwd.**
- Kruimelpad boven het paneel: Loopbanen › groep › vak.
- Overzichtschips direct onder de kop: niveau, aantal bezigheden gedaan (n van m) en hoeveel niveaus nog vergrendeld zijn (of "Alles ontgrendeld").
- De volgende stap is de hoofdactie: een eigen kaart direct onder het overzicht, met de stap in gewone taal, waar je die doet en de knop Zet als doel. Een vak dat je nog niet begon opent met zijn ene knop Loopbaan starten, zoals eerst.
- Vergrendeld met reden: een niveau dat nog niet bereikt is zegt "Vergrendeld: nog N punten"; een bezigheid in een vak dat je niet begon zegt "Vergrendeld: begin eerst deze loopbaan", anders "Nog niet gedaan, nu niet te kiezen".
- De stap staat niet meer dubbel (de oude regel onder de ladder blijft alleen voor een vak dat nog niet begon).

**Toetsen.** Pijlen en de controller kiezen een vak (de focus toont het paneel), Q en E wisselen het onderdeel van de rail, Esc gaat terug. Ongewijzigd.

**Open.** De lijst links blijft een smalle lijst: een volledig raster met 19 vakken was meer werk dan dit uur. Een eigen sublijst per loopbaan (Boerderij: Perceel, Percelen, Erf, Gewas, Machines, Kasboek, Bank) staat al als eigen scherm (Boerderij) met zijn tabs; de kruimel noemt het vak, maar de Boerderij-tabs zijn niet aangepast.

## Spullen (`game/js/spullen.js`)

**Audit.** Er waren al zoeken en vier filterknoppen (Alles, Uitrusting, Thuis, Verzamelingen) en een detailpaneel. Problemen: de groepen volgden de wensen niet (Werpspul, Kaarten & verzamelingen), de filterknoppen waren geen echte tabs (Q en E wisselden de rail, niet de groep), namen werden afgekapt met een ellips, aantallen stonden alleen in de ondertitel, er was geen Weggooien, geen toetshint bij de actie, en een lege groep Wapens of Kleding zei niets.

**Gebouwd.**
- Groepen heten Geld, Wapens, Werpspullen, Kleding, Eten, Thuis, Verzamelingen en Uitrusting: upgrades.
- De filterknoppen zijn een tablijst met een teller per deel; **Q en E wisselen de groep**, pijlen lopen binnen de lijst (de voetregel zegt het).
- Namen in de lijst breken af in plaats van een ellips, dus geen afgekapte koppen.
- Aantallen staan als `×3` op de kaart (nu bij eten).
- Het detailpaneel heeft de hoofdactie (Enter: In de hand nemen, Opeten, Route naar huis) en bij eten **Weggooien (X)**, allebei met een toetsplaatje. X op een kaart doet hetzelfde.
- Lege toestanden zeggen waar je het vindt, ook voor Wapens, Kleding en Verzamelingen.

**Toetsen.** Q/E groep, pijlen kiezen, Enter gebruiken, X weggooien, Esc terug. De controller doet Q/E via de schouderknoppen zoals eerder.

**Open.** Het blijft een lijst met Phosphor-achtige pictogrammen (de bestaande lijntekeningen), geen tegelraster; Weggooien bestaat alleen voor eten (wapens en kleding weggooien zou spelstaat verliezen en vraagt een bevestiging die nog ontbreekt). Een pictogramwissel naar de Phosphor-set via `icons.js` is niet gedaan.

## Samen spelen

Spullen en Loopbanen zijn per speler (eigen profiel, #429); niets hiervan is een netwerkveld of gaat naar een gast. Een gast ziet zijn eigen Spullen en Loopbanen.

## Tests

`scripts/spullen_test.mjs` (Q/E-tabs, X, aantal, toetshint, lege toestanden), `spullen_eten_test.mjs`, `loopbaan_test.mjs`, `loopbaanstart_test.mjs`, `controller_nav_test.mjs`, `menupanel_smoke_test.mjs`. Beelden: `scripts/ui/menu_submenus_scenes.js` met `scripts/ui_shots.mjs`.
