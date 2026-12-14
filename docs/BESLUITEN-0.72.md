# Besluiten voor release 0.72.0

Een kort overzicht per kopje; elk besluit staat ook als comment op het issue. Regel: niets is alleen voor wie het spel opende, kicken is het enige hostrecht (ADR 0069, AGENTS.md).

## Sport, water en lucht (branch v072-s06-sport)

Genomen door de agent van pakket S06 volgens `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien. Niets is in beeld of in Electron bekeken.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Voordeel alleen in de aanvalshelft | #1688 | De scheids geeft voordeel bij een gewone overtreding (geen kaart, geen strafschop, geen blessure) als het team van de neergehaalde de bal houdt en hij voorbij de middenlijn is. De fluit komt alsnog na balverlies binnen twee seconden. Regels: `voordeelMogelijk` en `voordeelStap` in `voetbalvingers.js`. | Voordeel overal (in de eigen helft loont doorspelen niet en de computer verliest dan vaker de bal); voordeel ook bij een kaart (een kaart wordt nooit weggelaten). |
| Ademmeter in de bestaande sim-strook | #1689 | De meter staat in de gedeelde strook (`simhud.js`) en niet in `hud_panel.js`, dat in dezelfde ronde bij Politie en Schermen wordt aangepast. De adem is per speler en blijft buiten de momentopname. | Een eigen balk in `hud_panel.js` (botst met S14 en S16); de adem van een gast naar de host sturen (niets over het net nodig). |
| Zeil klappert uit de regels | #1636 | `zeilFladder` zet `v.sailLuff` in `zeilStap`; het geluid in `audio/water.js` las dat veld al. Geen nieuw geluid, geen nieuw veld in het bericht. | Een apart schootgeluid (nieuwe opname, niet te beoordelen zonder gehoor). |
| Thermiek als pure functie, nog niet gekoppeld | #1693 | `thermiek.js`: bellen als vaste functie van cel, speldag en uur, met lift en wijzer. Er is geen zweefvliegtuig in het spel; de Kist en de heli doen niet mee. Koppelen kan zodra dat voertuig er is. | Thermiek op de Kist (verandert de vliegbalans en de landingstests zonder beeld te kunnen beoordelen); toeval per speler (bellen moeten voor iedereen gelijk liggen). |

### Wat niet is gebouwd en waarom

- Voetbal (#1688, #1634): eerste aanraking met richting, de wisselaanwijzer en de gast-paspijl; ze veranderen het spelgevoel en vragen beeld en een proefspeler. De regels staan klaar in `voetbalvingers.js`.
- Golf (#1673, #1666): het raakmoment, hoog en laag en doordrukken staan al in `pitchputt.js` (stond nog open in het issue). Open: dichtst bij de vlag op de driving ranges en midgetgolf, nieuwe plekken en banen die beeld vragen.
- Duiken (#1689, #1578, #1579, #1580): geluid onder water, caustics en doorzichtig water, wrakken echt opduiken en vissen vragen render en gehoor.
- Vliegen (#1693, #1635, #1038): baan met lampen en PAPI en naamvlaggetjes vragen beeld.
- Varen (#1037, #1700): de bouw staat; wat open staat is varen in beeld langs woonboten.
- Voetbalcarrière (#1114, #1115, #1117, #1157, #1374, #1179) en padel (#1665): niets gebouwd; wat open staat is controle in beeld of met twee vensters.
