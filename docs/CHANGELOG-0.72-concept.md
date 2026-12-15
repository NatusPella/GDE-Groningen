# Changelog 0.72.0, concept

Regels voor de `[Unreleased]`-sectie van 0.72.0, per werkstroom onder een eigen kopje. De coördinator zet ze bij het maken van de release over naar `CHANGELOG.md`.

## Ontwerp en beeld (v072-ontwerp)

- Prestaties: de framebudgetten per systeem staan nu ook als leesbaar document (`docs/PERF-BUDGETS.md`), gemaakt uit dezelfde data als de waakhond, met het doel van 60 beelden per seconde naast wat nu is toegestaan. Een test faalt als document en data uit elkaar lopen. Het document zegt eerlijk dat 60 beelden per seconde nog niet is aangetoond (#1321). Samen spelen: de budgetten gelden voor iedere speler lokaal; er verandert niets in berichten of voortgang.
- Regie: de twintig belangrijkste scènes (opening, eerste missie, de begindelen van de akten, de finale) staan vast in een lijst met een beeldscène per scène voor de beeldronde. Een test bewaakt dat elke scène shots, een regienoot en geen blokkerende regievondst heeft, en dat geen scène boven de 90 seconden zonder regienoot blijft of nog langer wordt (#1325). Samen spelen: scènes zijn voor iedereen gelijk en het spel dat opende bepaalt de wereld; dit raakt geen spelgedrag. Niet in beeld bekeken en niet door de eigenaar goedgekeurd.

## Designsysteem en menuschermen (v072-s13-menus)

- Loopbanen: de wissel Tour of Vakken stond tegen de rand van het paneel en werd daar afgesneden; hij krijgt dezelfde zijmarge als de lijst eronder (#999, #997). Samen spelen: lokaal beeld, geen verschil tussen spelers.
- Foutkaart: bij een onderdeel zonder eigen naam stond er "Een onderdeel (een onderdeel van het spel) is gestopt"; nu staat er "Een onderdeel van het spel is gestopt" (P28). Samen spelen: lokaal, geen bericht.
- Beeldscenes voor de UI-controle bijgewerkt: de Samen-spelen-scenes (wachtkamer, spelerslijst, sessie) hadden een nepsessie zonder `tick` en `removing`, waardoor er een foutkaart over het beeld kwam; de hub-scenes (Hosten en Meedoen) geven eerst naam en akkoord, de telefoonscenes wachten tot de kaart er echt staat, en er is een nieuwe scene voor Spullen > Wapens (#1001, #998, #1174).
- Beeldronde S13 in Electron (1280x720 en 1280x800): pauzemenu, kaart, Verhaal, Activiteiten, Loopbanen, Spullen, Land en bedrijf, Besturing, Instellingen (Toegankelijkheid met Rustig drukwerk), Samen spelen (Spelers), telefoonkaart, minigamebord, stopvenster en winkel zijn bekeken op de agent-kant; zie docs/BESLUITEN-0.72.md voor wat open blijft. Niet door de eigenaar gekeurd.
