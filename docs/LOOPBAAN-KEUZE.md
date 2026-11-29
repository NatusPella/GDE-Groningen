# Loopbaan-keuzemomenten: ontwerp en werking (29-11, #1393)

## Kernidee

Het verhaal voert de speler de loopbanen in, met een expliciete keuze wanneer de speler verder gaat met het verhaal of nog dieper de loopbaan ingaat. Dit document beschrijft het systeem van loopbaan-keuzemomenten: wanneer ze verschijnen, wat ze bieden en hoe ze werken met het speelduurmodel.

Prioriteit van de eigenaar (29-11): "Ik vind het vooral belangrijk dat we in het verhaal de loopbanen ingaan, met de keuze van de speler wanneer die verder gaat of nog dieper de loopbaan ingaat."

## Het systeem

### Drie soorten momenten

Een loopbaan-keuzemoment verschijnt op **natuurlijke punten** in het verhaal:

1. **Na introductie van een loopbaan** - het verhaal heeft net een loopbaan ontgrendeld en de eerste stap gespeeld
2. **Na een loopbaanrang-mijlpaal** - de speler heeft een nieuwe rang bereikt (bijv. van Veldhulp naar Zaaier)
3. **Bij einde van een hoofdstuk waarin een loopbaan een rol speelde** - het hoofdstuk sluit af, de loopbaan is relevant geweest

### De keuzekaart

Een kleine, herkenbare kaart in de huisstijl (DESIGN_SYSTEM.md) met drie opties:

```
Je hebt zojuist [loopbaan-intro/rang/hoofdstuk] gehaald.

Wat nu?

[Verder met het verhaal]  
[Dieper de loopbaan in: Landbouw]  
[Later beslissen]
```

**Uitleg per optie (max ca. 25 woorden):**
- **Verder met het verhaal**: het verhaal loopt gewoon door, de loopbaan blijft beschikbaar
- **Dieper de loopbaan in**: start de loopbaan-diepgangketen van deze loopbaan (meer diensten, rangen, verhaalmomenten)
- **Later beslissen**: sluit de kaart, laat een kaartje in het Overzicht onder "Loopbanen" staan

### De dieper-in-keten

Per loopbaan een geordende lijst van stappen die de speler kan afwerken wanneer hij wil:
- **Landbouw**: diensten, seizoenen, rangritten (oogsten tot rang 6)
- **Vervoer**: bus/taxi/trein-diensten, rangritten
- **Water**: rondvaarten, vracht, rangritten
- **Voetbal**: wedstrijden, seizoenen, transfers
- **Horeca/snackwagen**: standplaatsen, menu's, rangmomenten

Elk onderdeel is een bestaande stap uit de nieuwe u40-stappen (h3x kennismaking, h6x/h7x/h8x/h10x loopbaandiensten) die nu **optioneel** wordt in plaats van verplicht in de hoofdlijn.

### Koppeling met het speelduurmodel

Het speelduurmodel (`scripts/playtime_*.mjs`) krijgt een nieuw veld:

| Categorie | Beschrijving | Speelduur |
|---|---|---|
| Hoofdlijn | Het verhaal uitspelen zonder optionele loopbaanverdieping | X uur |
| Loopbaan-verdieping (optioneel) | Gekozen loopbaanstappen | Y uur |
| **Totaal** | Hoofdlijn + gekozen loopbanen | X + Y uur |

Zo blijven "het verhaal uitspelen" en "alles samen" (≥ 40 uur) apart zichtbaar.

## De keuzemomenten per loopbaan

Zie `game/js/career_choice_data.js` voor de volledige koppeltabel. Elk loopbaanmoment heeft:

```javascript
{
  loopbaan: 'landbouw',           // loopbaanvak-id (loopbaan.js)
  moment: 'intro',                // 'intro', 'rang', of 'hoofdstuk'
  stap: 'h5-erf',                 // verhaalstap waar het moment volgt
  rang: 2,                        // (optioneel) bij 'rang'-moment
  volgendeStappen: ['h6-oogst'],  // stappen in de dieper-in-keten
  duurMin: 20,                    // minuten (minimum)
  duurTyp: 60,                    // minuten (typisch)
  duurMax: 120                    // minuten (maximum)
}
```

## Opslag (per speler)

Sleutel: `gde-loopbaan-keuze-v1`

```javascript
{
  v: 1,
  keuzes: {
    'h5-erf-landbouw-intro': {
      keuze: 'dieper',      // 'verder', 'dieper', 'later', of null (nog niet gezien)
      gekozenOp: 1234567890, // timestamp
      voltooid: false       // heeft de speler de dieper-keten afgemaakt?
    }
  },
  laterBeslissen: [
    'h5-erf-landbouw-intro'   // momenten waar de speler "Later beslissen" koos
  ]
}
```

**Migratie:** oude saves laden zonder dit veld, alles blijft werken (tolerante loaders).

## Samen spelen

- **Keuzes en voortgang zijn per speler** (#429)
- Een **gast** kiest voor zichzelf (eigen keuzekaart bij eigen loopbaanmomenten)
- **Host-wissel** verandert niets aan keuzes
- Regel in changelog onder `[Unreleased]`:
  > "Loopbaan-keuzemomenten: elk eigen keuze verder of dieper, per speler eigen voortgang"

## UI

### Keuzekaart
- In huisstijl (DESIGN_SYSTEM.md): cream/green, Bebas Neue, kaart met ring
- Max ca. 25 woorden uitleg per optie
- Werkt met toetsenbord (1/2/3 of pijltjes + Enter), controller (D-pad + A) en touch
- Past op 390x844 (mobiel)
- Niet tijdens cutscene/missie
- Eén keer per moment (geen herhaling na "verder")

### Overzicht-sectie "Loopbanen"
Nieuw tabblad in het Overzicht (Voortgang-menu) met per loopbaan:
- **Rang** (bijv. "Zaaier, rang 2")
- **Volgende stap** (bijv. "Oogsten, ca. 1,5 uur")
- Knop: **[Verdiep]** of **[Later]** (als er een "later beslissen"-moment is)

## Tests

1. **Pure simulatie** over de echte stappenlijst:
   - Elk loopbaanmoment biedt beide keuzes
   - "Verder"-keuze laat het verhaal ongehinderd doorlopen
   - "Dieper"-keuze start de juiste keten
   - Geen blokkade, geen herhaling

2. **Tolerante save**:
   - Oude saves laden zonder `gde-loopbaan-keuze-v1`
   - `save_migration_test.mjs`, `compat_saves_test.mjs` blijven groen

3. **Per-speler voortgang**:
   - Gasten krijgen eigen keuzekaart
   - Keuzes tellen per speler
   - Host-wissel verandert niets

4. **Beeld** (.scr/loopbaan-keuze/index.html):
   - Standalone pagina met de keuzekaart
   - Toetsenbord/controller/touch werkend
   - Past op 390x844

## Bestanden

| Bestand | Wat |
|---|---|
| `game/js/career_choice_data.js` | Koppeltabel stap-IDs → loopbanen + momenten |
| `game/js/career_choice.js` | Logic: wanneer tonen, keuze afhandelen |
| `game/js/career_choice_ui.js` | UI: keuzekaart en Overzicht-sectie |
| `game/js/career_choice_save.js` | Opslag: laden, bewaren, migratie |
| `docs/verhaal/nieuw/09-script-loopbaan-keuze.md` | Nieuwe teksten per loopbaan |
| `docs/verhaal/TTS-NIEUW-29-11-loopbaan-keuze.md` | TTS-lijst (opnemen doet coördinator) |
| `.scr/loopbaan-keuze/index.html` | Visuele test: standalone keuzekaart |
| `scripts/career_choice_test.mjs` | Gedragstest: simulatie over stappenlijst |

## Wat er niet in zit (buiten scope)

- Wijzigen van bestaande ingesproken regels
- Audio opnemen (alleen TTS-lijst schrijven)
- Touch-knoppen buiten de keuzekaart
- Pausemenu buiten de Overzicht-sectie
- Kompas-wijzigingen
- Gezichten, cutscenes-regie
