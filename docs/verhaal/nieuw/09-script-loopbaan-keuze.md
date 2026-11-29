# Script: loopbaan-keuzemomenten (29-11, #1393)

Dit bestand bevat de scriptteksten voor de loopbaan-keuzemomenten: de keuzekaart die verschijnt op natuurlijke punten in het verhaal.

## Formaat

Elke keuzekaart heeft:
- Een **titel** (afhankelijk van het moment: intro, rang, hoofdstuk)
- Een **vraag** ("Wat nu?")
- Drie **opties** met uitleg

## Algemene teksten (alle momenten)

**Vraag:**
> Wat nu?

**Optie 1: Verder met het verhaal**
- Label: "Verder met het verhaal"
- Uitleg: "Het verhaal loopt gewoon door. De loopbaan blijft beschikbaar."

**Optie 2: Dieper de loopbaan in**
- Label: "Dieper de loopbaan in: [Loopbaan]"
- Uitleg: (dynamisch, zie per loopbaan hieronder)

**Optie 3: Later beslissen**
- Label: "Later beslissen"
- Uitleg: "Een kaartje blijft in Overzicht > Loopbanen staan."

---

## Per loopbaan: intro-momenten

### Landbouw (na M10 "Een trekker-limo op de wierde")

**Titel:**
> Je hebt zojuist Landbouw ontgrendeld.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Landbouw"
- Uitleg: "Start de eerste stappen van Landbouw (ca. 3 uur)."

---

### Taxi (na M06 "Het museum stond er al zo")

**Titel:**
> Je hebt zojuist Taxi ontgrendeld.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Taxi"
- Uitleg: "Start de eerste stappen van Taxi (ca. 45 minuten)."

---

### Bus (na T2 "De streekbus naar Zoutkamp")

**Titel:**
> Je hebt zojuist Bus ontgrendeld.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Bus"
- Uitleg: "Start de eerste stappen van Bus (ca. 50 minuten)."

---

### Water (na M11 "Geleend van de Friezen")

**Titel:**
> Je hebt zojuist Water ontgrendeld.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Water"
- Uitleg: "Start de eerste stappen van Water (ca. 1,5 uur)."

---

### Horeca (na M09 "Heel aankomen is ook een kunst")

**Titel:**
> Je hebt zojuist Horeca ontgrendeld.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Horeca"
- Uitleg: "Start de eerste stappen van Horeca (ca. 1,5 uur)."

---

## Per loopbaan: rang-momenten

### Landbouw rang 2 (na A1 "De bietenoogst bij Hoogkerk")

**Titel:**
> Je hebt Zaaier gehaald.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Landbouw"
- Uitleg: "Werk naar Trekkerrijder (ca. 1,5 uur)."

---

### Taxi rang 2 (na eigen diensten)

**Titel:**
> Je hebt Nachtrijder gehaald.

**Dieper-optie:**
- Label: "Dieper de loopbaan in: Taxi"
- Uitleg: "Werk naar Stadsrijder (ca. 1 uur)."

---

## Overzicht-sectie: Loopbanen

De Overzicht-sectie (nieuw tabblad in het Voortgang-menu) toont per loopbaan:

- **Naam:** [Loopbaannaam]
- **Rang:** [Titel, rang X]
- **Volgende stap:** [Beschrijving, ca. X uur]
- **Knop:** [Verdiep] of [Later]

**Voorbeeldweergave:**

```
╔══════════════════════════════════════════════════════╗
║ LOOPBANEN                                            ║
╠══════════════════════════════════════════════════════╣
║                                                      ║
║ Landbouw                                             ║
║ Rang: Zaaier, rang 2                                 ║
║ Volgende stap: Oogsten, ca. 1,5 uur                  ║
║ [Verdiep]                                            ║
║                                                      ║
║ ──────────────────────────────────────────────────── ║
║                                                      ║
║ Taxi                                                 ║
║ Rang: Meerijder, rang 1                              ║
║ Volgende stap: Eerste dienst, ca. 45 min             ║
║ [Later]                                              ║
║                                                      ║
╚══════════════════════════════════════════════════════╝
```

---

## Implementatienotities

1. **Dynamische teksten:** Titels en uitleg worden gegenereerd op basis van:
   - Loopbaaninfo (`loopbaan.js` VAKKEN)
   - Moment-data (`career_choice_data.js`)
   - Huidige rang en volgende rang

2. **Speelduur:** De "(ca. X uur)" tijden komen uit de `duurTyp` velden in de koppeltabel.

3. **Toegankelijkheid:**
   - Toetsenbord: 1/2/3 of pijltjes + Enter
   - Controller: D-pad + A (nog niet geïmplementeerd in deze versie)
   - Touch: directe klik op knoppen

4. **Geen herhaling:** Een keuzemoment verschijnt maar één keer. Wie "verder" kiest, ziet het niet opnieuw. Wie "later" kiest, krijgt een kaartje in het Overzicht.

5. **Per speler:** In Samen spelen krijgt elke speler zijn eigen keuzekaart bij zijn eigen loopbaanmomenten.
