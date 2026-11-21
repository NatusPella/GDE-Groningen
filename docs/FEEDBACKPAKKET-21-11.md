# Feedbackpakket voor de eigenaar (21-11)

Vraag van de eigenaar: *"Maak het makkelijk voor mij."* Koersaanpassing: open een lading afbeeldingen en geef feedback, of stel vragen via de UI; niet "lees 600 regels markdown". Het pakket is dus **beeld eerst**: één onderdeel tegelijk, groot beeld, hoogstens één regel tekst, grote knoppen.

Dit is een intern hulpmiddel (geen spelfunctie, geen changelog). Het script maakt een map **buiten de repo** met één `index.html` die offline werkt (dubbelklik, geen netwerk).

## Draaien

```
node scripts/owner_feedback_pack.mjs            map GDE-feedbackpakket naast de hoofdmap van de repo
node scripts/owner_feedback_pack.mjs --out=<map>   eigen map (houd hem buiten git)
node scripts/owner_feedback_pack.mjs --open     opent daarna index.html (Windows)
node scripts/owner_feedback_pack.mjs --list     alleen de itemlijst met ID's
node scripts/owner_feedback_pack.mjs --no-resize   PNG's ongewijzigd kopiëren (geen Chrome nodig, wel groot)
```

Het script is **idempotent**: opnieuw draaien ververst de pagina en zet alleen beelden om waarvan de bron veranderde (een tweede run duurt enkele seconden). Bronnen komen eerst uit de werkboom en dan uit de lokale branches (`git show`); zodra een branch gemerged is, wint de nieuwere versie vanzelf. Beelden worden met een eigen headless Chrome (wegwerpprofiel, alleen de eigen PID wordt gestopt) verkleind tot maximaal 1280 px breed als JPEG; het pakket blijft ruim onder 60 MB (nu ongeveer 9 MB), zonder video. Chrome vinden lukt via `CHROME_PATH` of de standaardplekken.

## Gebruik door de eigenaar (drie regels)

1. Dubbelklik `index.html`. Bladeren met de pijltjestoetsen; kies met **1 Akkoord**, **2 Aanpassen**, **3 Schrappen**, **4 Weet ik niet**; typ bij Aanpassen kort wat je anders wilt (toets **N**). Pijltje omhoog of omlaag wisselt van beeld binnen een item, **Z** of een klik op het beeld maakt het beeld schermvullend (Esc sluit), **O** toont het overzicht, **Tab** wisselt tussen UI en VERHAAL.
2. De voortgang staat bovenaan ("12 van 65 beoordeeld"); je kunt onderbreken en later doorgaan (de keuzes staan in `localStorage` onder `gde-feedbackpakket-v1`, alleen voor deze pagina) en met "alleen onbeoordeeld" sla je af wat je al deed.
3. Klik onderaan of rechtsboven op **Kopieer mijn feedback**: een compacte Nederlandse samenvatting (alleen items met een keuze, gegroepeerd UI en VERHAAL) staat op het klembord (en in een tekstvak als kopiëren niet lukt). Plak hem in de chat.

## Wat erin zit

Volgorde is prioriteit: eerst de nieuwe kernschermen, dan details.

| Sectie | Items | Inhoud |
|---|---|---|
| UI | 31 | start en keuzekaart, naamscherm, laadscherm, HUD (minikaart-doel, pijlen, wanted, meldingen, toetsplaatje), kaart en popups, Spullen, kleding en kapper, tuning, vertrekbord, interieurs, Bezit, voetbal, benchmark, wereldkleur, pauzemenu, Samen spelen, Moeilijkheid, "meer…" |
| VERHAAL | 34 | kern en slogan, akte 1 t/m 5 en Deel 4, het paar, Jelle, opening, trailer, Samen spelen, twee besluiten (Bezit, dieptepunt), zes grappen met varianten (Behouden, Variant B, Variant C, Neutraal), zes castingkaarten (Klopt, Klopt deels, Klopt niet, Weet ik niet), vier geluidslijsten met een speler per clip (Behouden of Anders), "meer…" |

Elk item heeft een stabiel ID (`UI-kaart-02`, `VH-humor-H3-04`, `VH-cast-jelle`), zodat je in de chat kunt terugzoeken. Elk beeld draagt een label: **ECHT SPELBEELD** (schermafdruk uit het draaiende spel of een modelrender) of **MOCK, BENADERING** (nagemaakt scherm met de echte code, of een drukwerk-benadering). Die indeling volgt de map waaruit het beeld komt (mappen met een `mock.html` zijn mock); wie twijfelt, vraagt het in de chat.

## Wat bewust niet zit in het pakket

- De volledige verhaaldocs (synopsis, filmscripts, ruggengraat, relatiebijbel): de kern staat in drie tot vijf regels per kaart, met de bron erbij.
- De overige 59 grappen en de overige personagekaarten: de "meer…"-kaart vraagt of je meer wilt zien.
- Video en de volledige geluidenlijst (SFX-LUISTER): alleen enkele clips per sectie.

## Test

`node scripts/owner_feedback_pack_test.mjs`: unieke ID's, vier knoppen op elke kaart, vorm van de samenvatting, geen externe URL's of netwerkaanroepen in de pagina, tekst minstens 15 px, de regels van `text_audit` op alle kaartteksten, een echte bouw in een tijdelijke map (kleiner dan 60 MB, alle verwijzingen bestaan, tweede run gelijk).
