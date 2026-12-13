# Missiefeedback: één component voor missies, bijbanen en minigames

Bij #1544 (soepbezorging: je weet niet of je het goed doet), #1546 (padel: potje 2 blokkeert zonder uitleg) en de HUD-wensen #1547, #1551 en #1552 (12-12, playtest 0.70.0).
Code: `game/js/missiefeedback.js` (puur), de strook `game/js/simhud.js` en `game/js/sim.css`. Test: `scripts/missiefeedback_test.mjs`.

## De regel

Elke opdracht met een tijd, een telling of een kwaliteitsmaat zegt in vaste volgorde:

1. **Doel**: wat moet ik doen (de titel van de strook, kort).
2. **Voortgang**: hoeveel is er al (de ene grote waarde, bijvoorbeeld `1/2`).
3. **Wat nu**: één zin die opvalt, nooit een stille blokkade.
4. **Waarom wachten**: de reden en de resterende tijd (`Volgend potje over 0:30`), met een meter die leegloopt.
5. **De maat**: hoe sta ik ervoor (soepniveau, geduld van de klant) als meter met een woord erbij en groen, oranje of rood. Kleur is nooit de enige betekenis.

Wachten wint van de maat: de meter heeft één taak tegelijk. Drempels staan op één plek (`MAAT_DREMPELS`: goed vanaf 60 procent, let op vanaf 30, daaronder laag) en zijn testbaar.

## Aansluiten

```js
import { missieFeedbackModel, maatStaat, wachtRegel, bezetRegel, deelKlaarTekst } from './missiefeedback.js';
import { simHudTik } from './simhud.js';

// elk beeld, alleen voor de eigen speler (een gast heeft zijn eigen strook):
simHudTik(0, missieFeedbackModel({
  id: 'mijnsim', titel: 'Wat moet ik doen', icoon: 'doel', plek: 'Potje 2 van 2',
  voortgang: { n: 1, van: 2, eenheid: 'potjes' },
  wacht: { reden: 'Even bijkomen', wat: 'Volgend potje', restS: 30, totaalS: 60 }, // of null
  maat: { naam: 'Soep in de pan', fractie: 0.5 },                                    // of weglaten
  nu: 'Rustig remmen', slecht: false,
}));
// bij het einde: simHudTik(0, null)
```

- Heeft je sim al een eigen model (padel, bezorger, hengelen), zet dan alleen `plek` of `nu` uit dit component erbij, zoals padel doet met "Potje 2 van 2".
- Een melding na een deel van de opdracht: `world.addMessage(deelKlaarTekst({ n, van }), 6, { kind: 'missie', key: '...' })`. Het kind `missie` gaat door de ene meldingenwachtrij (`notifyqueue.js`), dus geen eigen toast-laag.
- Een baan, plek of persoon die nog niet kan: `bezetRegel('Baan', restS)` in de prompt, en laat de navigatie alleen naar iets wijzen dat nu kan (zie `kiesBaan` in `padelstatus.js`).
- Een stap met herhalingen in het verhaal telt vanaf zijn begin (`storyStepBase(id)` in `storyquery.js`). Een cooldown mag zo'n stap nooit blokkeren (`baanRest` met `stapActief`).
- Stijl: alleen `ds-`-tokens uit `sim.css` (`--ds-succes`, `--ds-waarschuwing`, `--ds-probleem`). Geen eigen kleuren.

## Voorbeelden

- **Padel** (#1546): een stap met meer potjes (`goal { type: 'padel', rounds }`) wordt niet geblokkeerd door de cooldown van de baan; de navigatie wijst naar een baan die kan; na potje 1 komt de melding "Potje 1 van 2 gespeeld. Nog 1 te gaan: ga direct door."; de prompt zegt "1 van 2 potjes · potje 2 kan nu"; tijdens het potje staat "Potje 2 van 2" in de strook. Buiten een stap blijft de cooldown (4 minuten) gelden, nu met uitleg en tijd: "Baan bezet: nog 3:59", en de navigatie kiest een vrije baan, anders die met de kortste wachttijd.
- **Soepkoerier** (#1544, `soepstatus.js`): een soepmeter (groen, oranje, rood met woord) die tijd en morsen samen telt (de slechtste van de twee, soepMaat; de naam van de meter zegt wat nu weegt), `1/3 bezorgd`, een zin per staat, "Gemorst!" bij een knoeier, en een eindoordeel dat zegt hoeveel er wegging en waarom.

## Samen spelen

Het model en de strook zijn per speler en lokaal; er gaat niets over het net. De voortgang komt uit het eigen verhaal van de speler (#429), de cooldown uit de eigen baanstand. Een gast ziet zijn eigen strook; wie meerijdt als hulp (soepkoerier) ziet de strook van de koerier niet.

## Open (nog niet gedaan)

- #1547: focusniveaus sidebar en scherm in hoofdmenu en escape-menu, met een hintregel per niveau en een pure test op de overgangen.
- #1551: de vasthouden-om-over-te-slaan met voortgangsring voor cutscenes, en de gedeelde hintlaag per context met glyphs.
- #1552: een HUD-budget per hoek (maximum aantal meldingen linksboven, groeperen rechtsonder) en een beeldcontrole in een missie.
- Taxi, balans en andere missies met een maat sluiten nog niet op `missieFeedbackModel` aan; de rest van de padel-stappen (kermis, voetbal) hebben dezelfde cooldownvraag als er herhalingen in een stap staan.
- Niet gezien in beeld: de strook met een lopende soepmeter in Electron.
