# Inbreken in woningen (#1401, ADR 0068)

Een woning van een ander die op slot zit, is te openen. Code: `game/js/inbraakregels.js` (puur, getest in `scripts/inbraak_test.mjs`) en `game/js/inbraak.js` (koppeling met `interiors.js`).

- **Openen:** F schopt (kans loopt op met elke poging, de buren horen het soms), een schot op het slot met een vuurwapen in de hand (luid), of E lockpickt: een timingspel met drie pennen, stil; vier missers breken de dietrich.
- **Bewoner:** uit het pandzaad (thuis, slapend, wakker), vaker thuis 's nachts. Na de inbraak is hij een echte voetganger: te slaan en neer te schieten, met getoond geweld volgens de instelling "Geweld en bloed tonen" (constitution 6, ADR 0068).
- **Wakker en ziet je:** na ruim een seconde pakt hij de telefoon, na vier seconden is de politie gebeld: gezocht-niveau 3. Neerslaan voor die tijd voorkomt het. Sluipen (Control) maakt bijna geen lawaai.
- **Geweldloze uitweg:** belt de bewoner (hij zag je), dan praat G je eruit: leges van 30 tot 60 euro plus de helft van je buit tot dan, een kleine deuk in je reputatie, geen ster. Daarna blijft de buit liggen. Te weinig geld: hij belt toch. Code: `game/js/inbraakgesprek.js`.
- **Buit:** 3 tot 5 kleine stukken per woning (E bij de plek), samen ruim onder 500 euro.
- **Buit delen en buren (golf13):** twee inbrekers in één woning pakken niets dubbel (MISC_INBRAAKBUIT); de buren van een buurt herkennen je bij elke ontdekte inbraak en je naam krijgt een diepere deuk (inbraakburen.js, per speler). De uitkijk telt de afstand tot de deur mee.
- **Samen spelen:** elke speler kan inbreken; de open woning en de neergeslagen bewoner worden gedeeld (EXTRA-bericht), het gezocht-niveau is per speler. Een medespeler buiten kan als uitkijk (H, Shift+H waarschuwt) de bewoner afleiden: inbraakuitkijk.js. Bewoners zijn gewoon, schuchter of buurtapp (inbraakgesprek.js typeVan): ander bedrag, andere regel, andere deuk in je naam. Zie docs/COOP-GAST.md.
- **Niet bewaard:** na een herstart is de woning weer dicht.

## Flats (#1401)

Aan de gang van een flat: F bij een dichte voordeur start het slot, F drukt de pennen. Binnen gelden dezelfde regels als in een woning (bewoner, buit, politie), met het zaad van het appartement. Het eigen appartement staat altijd open en kent geen inbraak. Samen spelen: de opengemaakte deur is wereldtoestand (dezelfde lijst als bij woningen), buit en buurtgeheugen zijn per speler. Test: `scripts/inbraak_flat_test.mjs`. Beeld: nog niet bekeken.
