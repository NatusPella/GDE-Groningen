# G16: voortgang, vrije tijd, minigames en menu (fase 4, kwaliteitsronde 0.70)

Hoort bij #1460. Branch `fase4-rest16`, vanaf origin/main 155811219. Bron: `open-punten-11-12.md` sectie 1, "Voortgang, vrije tijd en minigames" en "UI".
Alleen pure tests, geen Electron: alles hieronder is **nog niet in beeld bekeken**.

## Gebouwd

| Punt | Wat | Test |
|---|---|---|
| Te doen "Kies een loopbaan in het pauzemenu" | De loopbaanrij zegt "Kies een vak onder Loopbanen" en heeft een knop "Naar Loopbanen"; het boerderij-spaardoel een knop "Naar Land en bedrijf" (`goto` op een rij, `data-goto` in het detail) | `todo_ui_test` |
| Hoofdmenu toont geen nieuwe versie | Kleine rij "Nieuwe versie X" achteraan; komt de opvraag pas na het openen binnen, dan schuift de rij er later bij | `hoofdmenu_test` |
| Vrijzetten alleen met Backspace | Ook de claxon (H, op de pad X) vasthouden zet je vrij; met een controller noemt de hint {H} | `vastlopen_test` |
| Evenementen "gezien" in localStorage | Saveveld `evenementen`, migratie uit `gde-evenementen-v1` voor saves zonder veld, de oude sleutel wordt alleen nog gelezen; gast: samengevoegd in zijn eigen save | `evenementen_gezien_save_test` |
| Brevet ontgrendelt niets | 25% korting op een eigen helikopter bij de dealer, met één melding bij het brevet | `vliegschool_test` |
| Vechten levert niets op | Een ruziemaker die opgeeft laat €20-40 schadevergoeding achter (+€20 als hij gewapend was), hoogstens 3 keer per speldag | `roadrage_test` |
| Records zonder markering "aangepast" | Record met een aangepast moeilijkheidsprofiel krijgt `aangepast: true`; Te doen, medaillelijst en recordregel tonen " · aangepast" | `record_aangepast_test` |
| Kleding geen beloning voor verzamelen/veroveren | Eierbalkoning, dorpseierballen, Gemeentebaas en Provinciebaas leggen een stuk in de kast | `achievementsmilestones_test` |
| Eigen Maaksel-commentaar "wervelwind" | Commentaar rechtgezet (het model zelf: zie B4 hieronder) | geen |

## Gepland (niet gebouwd)

### P1. Eigen Maaksel als eigen voertuig (M, daarna beeldcontrole)
Plan G3 B4 blijft staan: een eigen model uit het assetregister in plaats van een gekleurde Mug, registratie in `ownedvehicles.js`
(garage, eigen voertuigen), `vehicleregister.js` en `vehicles_complete_test` (sleutel `knutselwagen` alleen aanvullen, nooit schrappen).
Samen spelen: het voertuig is van wie het bouwde; een gast ziet het via de voertuigsnapshot (`coopworld.js voertuigUiterlijk`).

### P2. Dorpsuitjes herhaalbaar, evenementen met een moment (M)
- Specials (molen, toren, boot) herhaalbaar met een afkoeltijd en een eigen record; nu een scène van 7-14 s. Eén `herhaal`-veld per special in `dorpsuitjes.js`, record via `recordChallengeResult`.
- Evenementen: een kleine opdracht per soort (kermis: één attractie; markt: iets kopen; optocht: foto), met een eenmalige beloning per evenement en een prestatie. Het saveveld `evenementen` is er nu; een tweede veld `evenementenGedaan` volgt hetzelfde migratiepatroon.
- Samen spelen: DEELS blijft; "gezien" en "gedaan" per speler, het evenement zelf van de wereld.

### P3. Ringrace en kart (S-M)
- Ringrace: prestaties `ring_klaar`/`ring_goud` (raakt ook `steam/achievements.json` en `playtime_extra.mjs`), commentaar zoals Wubbe bij de kart (alleen bestaande opgenomen regels, of nieuwe TTS via de coördinator), en de geest van de beste race met `ghostreplay.js`.
- Kart: een beker van drie races met een puntenstand; online een geest van de winnaar van de vorige race (`beginOnline` zet nu `ghostRun: null`).

### P4. Geheimpjes en album (S-M)
- Geheimpjes geven geld; liever een ding (lak, zender, kledingstuk) via hetzelfde `ACHIEVEMENT_PIECES`-patroon.
- Album zonder fotohandeling: een herkenningspunt telt pas als je het met de fotomodus vastlegt (`fotomodus.js`), met een migratie die bestaande vondsten laat staan.
- Ommelandpaspoort vol heeft geen eigen prestatie; een prestatie `paspoort_vol` met een stuk in `ACHIEVEMENT_PIECES`.

### P5. Fotomodus: controller en opdrachten (M)
Padbediening in `fotomodusui.js` (eigen `PAD_MAPS`-situatie) en een knop in het pauzemenu; 8-12 foto-opdrachten van herkenbare plekken met een stempel en een prestatie. Samen spelen: lokaal per speler.

### P6. Rollende autosave (M, saves)
Een tweede plek per slot (`gde-save-v1` slot + `:vorige`): de autosave schuift de vorige stand door voordat hij schrijft, en "Laatste opslag terugzetten" kiest daaruit. Raakt `saveslots.js` en de ruimtecontrole (`saveslots_ruimte_test`); een migratietest is verplicht. Ook: de chip "Automatisch opgeslagen" tegenover "Opgeslagen" bij handmatig (`savegame.js:794`, S).

### P7. Telefoonapps (M)
Knipbank (geld en laatste betalingen uit het kasboek), Waarzit (maat en doel op de kaart), Samenspul (sessie en spelers) elk een echt scherm in `phoneapp.js`; Mam meer zinnen (alleen bestaande opgenomen regels hergebruiken of nieuwe via TTS). Kiekdoar: positieve soorten en "Krant van vandaag" in Verhaal › Nieuws & meldingen. Samen spelen: een gast ziet nu geen meldingen (#1473); eerst dat.

### P8. Kasboek overal en een duur einddoel (S-M)
Knipbank (P7) is de plek voor het kasboek buiten de flat (`finance.js summary`). Een duur einddoel na uur 10: een groot spaardoel in `spaardoel.js` (bijvoorbeeld de hele snackketen of een tweede helikopter), zonder nieuwe economie.

## Samen-spelen-regels (voor de coördinator, `coopstatus.js`/`COOP-GAST.md`)
- `evenementen`: blijft DEELS; nieuw: "gezien" staat in de save per speler en gaat voor een gast via `applyGuestChanges` (samengevoegd) in zijn eigen save.
- Vliegschool: blijft NEE; het brevet en de korting zijn van het eigen profiel.
- Verkeersruzie: draait alleen bij de opener; de schadevergoeding gaat naar die speler.
- Records "aangepast", kleding als beloning, Te doen-knoppen, hoofdmenu-updaterij, vrijzetten met de claxon: lokaal per speler, niets over het netwerk.
