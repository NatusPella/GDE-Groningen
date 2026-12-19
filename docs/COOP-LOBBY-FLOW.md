# Samen spelen: van hoofdmenu tot in de wereld (Serverbrowser, savegame, wachtkamer)

> Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md) en [ui-taal.md](../.specs-fire/standards/ui-taal.md). Dit document beschrijft de stroom die de speler doorloopt en waarom. Bij tegenspraak wint de spec.
> Aanleiding: playtest met drie spelers (19-12): "Het samen spelen voelde totaal niet intuïtief, vanaf het hoofdmenu tot we samen in een sessie zaten." Issue #1460 (kwaliteitsronde), vervolg hieronder.

## Wat de speler zei, en wat er aan de hand was

| Wat de speler zei | Wat de code deed (voor deze wijziging) |
|---|---|
| Intuïtief? Nee. | Hoofdmenu → eerst een savegame kiezen → naam en akkoord → "Een spel openen / Meedoen / Openbare sessies" (drie keuzes, nog zonder lijst) → laden → pas in het spel een wizard van vier stappen (Wie ben jij, Kiezen, Verbinden) met de echte lijst en het codeveld. De speler moest dus drie keer opnieuw kiezen wat hij al gekozen had. |
| Serverbrowser met hosten of joinen met een code, auto-refresh. | De lijst en het codeveld bestonden, maar pas na het laden, verstopt in het pauzemenu. |
| Pas daarna de savegame. | Het savegame kwam als allereerste stap, nog vóór bekend was of je host of gast werd. |
| Mensen konden pas na het laden joinen. | Een sessie bestaat pas als de wereld van de host geladen is (zie "Wat nog niet kan"). |
| De openingsscènes niet gezien. | Zie "Oorzaken van de ontbrekende opening". |

## De stroom

```
Hoofdmenu
  └─ Samen spelen
       (de eerste keer: naam en akkoord, bestaand scherm; er gaat niets naar buiten vóór dat akkoord)
       └─ SERVERBROWSER  (één scherm)
            ├─ Openbare sessies   naam · spelers · versie · leeftijd van de regel
            │                     auto-refresh elke 4 s, knop Vernieuwen (en R / F5), zoekveld
            │                     staten: zoeken · leeg · brokers onbereikbaar · vol · andere versie
            ├─ Hosten            naam · Openbaar (standaard UIT = privé) · hoeveel spelers (4 t/m 16)
            └─ Aansluiten met een code   één veld; plakken mag ("Kamercode: K3J9D-8F2MN." werkt); duidelijke fouten
       └─ KIES SAVEGAME  (pas nu; het bestaande scherm Opgeslagen spellen, nu met een uitleg van wat je kiest)
            ├─ host:  de wereld waarin de anderen meespelen, of een nieuw spel (met moeilijkheid en startwoning)
            └─ gast:  je EIGEN spel (geld en voortgang blijven van jou, #429), of een nieuw spel
       └─ Laden  →  WACHTKAMER in de wereld (hostnaam, spelerslijst, "Spel starten")  →  de opening  →  spelen
```

Terug werkt overal één stap terug: uit het savegame naar de Serverbrowser, uit de Serverbrowser naar het hoofdmenu. Niets wordt overschreven (Nieuw spel neemt een vrije plek; een bestaande plek blijft de plek, `markStay`).

### Wat de Serverbrowser doet met je keuze

De keuze (`{ soort: 'host' | 'code' | 'lijst', … }`) gaat mee naar de wachtkamer (`requestOpenSamen({ keuze })`). Zodra de wereld laadt en de wachtkamer opent, **voert die zelf uit wat je koos** (`lobbyui.js begin()`): de host opent zijn kamer met zijn naam, privé of openbaar en zijn spelerslimiet; een gast sluit aan met de code of de gekozen rij. Je kiest dus nooit twee keer. Een gast probeert het tot tien keer (elke vijf seconden) met de melding "De sessie wordt nog geopend", omdat de wereld van de host de sessie pas opent als hij geladen is.

### De wachtkamer (in de wereld, vóór de opening)

Hostnaam en spelerslijst met kleur en vorm, "Spel starten" voor iedere speler (een gast vraagt het, de host voert uit: ADR 0069, #642), en voor iedere medespeler **"Stem om te verwijderen"** (geen eigen kickknop voor de host: ADR 0069, aangevuld 19-12). Een nieuwe speler mag tot en met de start aansluiten; daarna ook later (late join, `canJoin`) zonder dat een lopend filmpje of laadwerk van een ander hem blokkeert. Ready-status heet hier "klaar om te starten": wie het hek ziet staan, wacht; de host opent het hek pas met minstens twee spelers (`genoegSpelers`).

## Samen of je eigen verhaal (richting van de eigenaar, 19-12)

Het doel van Samen spelen is dat je alles samen kunt doen, een deel samen, of dat elke speler of groep volledig zijn eigen verhaal volgt alsof hij alleen speelt, met de anderen alleen in dezelfde wereld. Twee of meer groepen kunnen tegelijk totaal verschillende dingen spelen. Daaruit volgt voor deze flow:

1. **De host is het netwerkknooppunt, niets meer.** Hij verzorgt verbinding, synchronisatie en doorsturen; verhaal en voortgang zijn per speler of groep. Op het scherm is hij alleen een kleine aanduiding ("opende de sessie") op zijn spelersregel, nooit vooraan, nooit een kop, nooit een eigen knop (ADR 0069). Kicken is een stemming.
2. **Elke speler kiest zelf zijn savegame** (nieuw of bestaand, de stap Kies savegame) en heeft zijn **eigen opening**: wie zijn eigen verhaal volgt ziet zijn eigen opening (een gast speelt hem lokaal, #1559); een groep die samen begint ziet de opening samen (de host speelt hem voor de groep nadat in de wachtkamer op Spel starten is gedrukt, per speler over te slaan).
3. **Groepen vormen en verlaten** ("Samen met …", "Mijn eigen verhaal") bestaat in de wereld als opdracht-, bijbaan- en wedstrijdgroepen (J/N bij Meedoen?, `coopmissie.js`). Een groep vormen of verlaten in de wachtkamer zelf, voor het eerste moment in de wereld, is **nog niet gebouwd**.
4. **"Wie speelt wat"** (`samenoverzicht.js`, getest in `scripts/samenoverzicht_test.mjs`) zet speler → groep → opdracht of activiteit op één regel per groep en zet wie in geen groep zit onder "Eigen verhaal". Het is de basis voor het sessiebord van #1638 en #1690; de host staat er op naam gesorteerd tussen de anderen.

Gebouwd in deze ronde: 1 en 2 voor zover ze bij de flow horen, en het overzicht (pure laag). Sinds de ronde van 19-12 (#1708) bestaat de pure en netwerklaag voor groepen (`storygroups.js`, `storygroupsnet.js`; zie docs/COOP-GAST.md): uitnodigen, "Mijn eigen verhaal", splitsen, samenvoegen, scenes en klok per groep, hostwissel. De keuze staat in de wachtkamer in de wereld (Spelers, onder Wie speelt wat: "Samen met ..." en "Mijn eigen verhaal"); de Serverbrowser vóór het laden heeft nog geen register. Niet gebouwd (scherm): groepen vormen en verlaten in de wachtkamer, een eigen opening per groep terwijl anderen al spelen, en volledig parallelle verhalen (twee groepen tegelijk in verschillende verhaalstappen met hun eigen wereldstaat). Dat staat als epic in de issues (zie het eindverslag), met als ontwerpschets: een groep is een verzameling spelers met één opdrachtstand (`world.coopGroepen`, #452) die ook een verhaalstap en een eigen opening kan dragen; "Samen met …" is een uitnodiging (J/N) om lid te worden, "Mijn eigen verhaal" een groep van één; de wereldtoestand (tijd, weer, verkeer) blijft gedeeld, de verhaalstand wordt per groep bijgehouden.

## Privacy en veiligheid (constitution 4 en 10)

- Een sessie is **standaard privé**. Openbaar maken is een bewuste keuze van de hostende speler (vinkje in de Serverbrowser, naam door het filter van `net/serverlijst.js`), en gaat pas in de lijst als de kamercode er is (`maakOpenbaar`, #438).
- De lijst bevat **naam, aantal spelers en versie** (en de publieke hostsleutel voor het aansluiten), nooit een IP-adres of wachtwoord. De Serverbrowser leest alleen (`LijstSignaler.luister`) en alleen na het akkoord.
- Geen echte persoonsnamen in sessienamen (filter), het spel is 18+, kicken is een stemming van de anderen.
- De bestaande netcode (`game/js/net/*`, `coopnet.js`) is niet veranderd; de coöp-uitzondering van constitution 4 blijft zoals ze was.

## Modules

| Module | Taak |
|---|---|
| `serverbrowser.js` | puur: toestand, lijststatus, codecontrole, hostkeuze, toetsen, rol voor het savegameplan |
| `serverbrowserbron.js` | de lijstbron met een inplugbare signaler (tests: nagebootste brokers) en de echte brokers |
| `serverbrowserui.js` | het scherm: toetsenbord, muis en controller (de pijlen en A/B komen als toetsen binnen) |
| `launchchoice.js` / `launchchoiceui.js` | de volgorde (`askLaunchChoice`: Serverbrowser, dan `opslag`, dan de wachtkamer) en `kiesSamenSpel` (het savegame) |
| `samenpanel.js` / `lobbyui.js` | de wachtkamer; `begin(keuze)` voert de keuze uit na het laden |
| (verwijderd) `samenkeuze.js` | het oude scherm met drie knoppen; de Serverbrowser vervangt het, er staat geen derde scherm naast |

## Afgewezen alternatieven

- **Alles in het pauzemenu laten en alleen de teksten verbeteren.** Het probleem was de volgorde en de verstopping, niet de woorden; een speler zoekt Samen spelen in het hoofdmenu.
- **Het savegame eerst laten, zoals voorheen.** Je weet dan nog niet of je host of gast bent: een host kiest een wereld, een gast zijn eigen voortgang. Dezelfde vraag betekent iets anders.
- **De lijst en het codeveld op twee schermen.** De speler weet vooraf niet welke van de twee hij nodig heeft; één scherm laat hem de lijst zien en tegelijk de code plakken (dit was al de les van het oude "Meedoen", #527).
- **Een eigen netwerklaag voor een lobby vóór het laden (zie hieronder).** Te groot voor deze ronde; de keuze vooraf vastleggen en na het laden automatisch uitvoeren haalt de meeste wrijving weg zonder de netcode te raken.
- **Een kickknop voor de host in de wachtkamer.** Tegen ADR 0069: geen enkel hostrecht.
- **Openbaar als standaard.** Tegen constitution 10.

## Wat nog niet kan (eerlijk)

**Gebouwd (#1709, 20-12): de wachtkamer vóór het laden, als module.** `multiplayerprelobby.js` draait een wereldloze `HostHub` (lege sim): de sessie met kamercode, spelerslijst en plekken bestaat zodra de host Hosten kiest. Per speler: klaar, savegame-keuze (een korte id of `nieuw`, nooit een pad) en moeilijkheid. Iedereen kan Spel starten vragen; het laden begint als iedereen die verbonden is klaar is. Daarna laadt elke speler zijn eigen wereld en meldt zijn voortgang (`laadvoortgang`) en `geladen`; de staat (`vlstaat`, met versieveld `v`) laat iedereen zien op wie er gewacht wordt. Een oudere ontvanger kent de berichten niet en negeert ze.

- **Overdracht.** Is de wereld van de host geladen, dan neemt `startHost` dezelfde hub over (`opts.voorHub`, `HostHub.neemOver`): dezelfde sessie, code en plekken. Een gast sluit zijn bestaande sessie niet opnieuw aan maar hervat met zijn token (`startClient` met `opts.voorToken`): hij krijgt dezelfde plek terug.
- **Late join.** Joinen kan tijdens het laden en na de start; wie na het begin van de gezamenlijke wachttijd aansluit is laat en houdt niets tegen (`multiplayerloadsync.js`).
- **Geen halve wereld.** Een gast mag zijn wereld pas in als zijn eigen wereld geladen is én de sessie speelt (`magWereldIn`).
- **Host valt weg tijdens het laden.** Er is nog geen wereld om over te nemen: de gasten merken het na `HOST_WEG_S` (20 s) en gaan terug naar de Serverbrowser. Een gast die wegvalt telt niet meer mee en kan terugkomen met zijn token.
- **Privacy.** Geen adressen in de staat, sessies blijven standaard privé, de lijst en de sessienamen volgen de bestaande filters (constitution 4 en 10).

**Bedrading (20-12).** Na het savegame opent `multiplayerprelobbyui.js` de wachtkamer van `lobbyui.js` op de sessie vóór de wereld (`multiplayerprelobbyflow.js` levert de hooks: `startHost` maakt de hub zonder wereld, `addGuest` laat de gast binnen, `startClient` maakt een gast-sessie zonder wereld). De wereld laadt intussen gewoon door; het laadscherm meldt zijn voortgang (`startscreen.js zetVoortgangHaak`). Zodra iemand Spel starten kiest en iedereen klaar is, sluit de wachtkamer en laadt iedereen. `main.js` roept `voorTick` elk beeld aan: zodra de eigen wereld gebouwd is, gaat de host met zijn hub naar `startHost(voorHub)` en de gast met zijn eigen sessie naar `startClient(voorSessie)` (zonder nieuwe kennismaking). `askLaunchChoice` gaat bij `false` terug naar de Serverbrowser, met de melding erbij (`zetServerbrowserMelding`).

**Host valt weg of stopt tijdens het laden.** Er is nog geen wereld om aan een ander door te geven (de hub draait in het proces van wie het spel opende). Daarom eindigt de sessie netjes: stopt de host zelf, dan krijgen de gasten de reden (`vlstop`); valt hij weg, dan merken ze het na 20 s (`HOST_WEG_S`) of meteen bij een afscheid. Vóór het laden begint gaat de gast terug naar de Serverbrowser met een duidelijke melding; is zijn wereld al aan het laden, dan speelt hij verder op zijn eigen spel met dezelfde melding. Een overname van de hub door een andere speler is pas zinvol zodra de wereld bestaat (dan geldt de gewone hostwissel, #439).

**Een gast die nog laadt is stil (#1719).** Zodra de wereld van de host bestaat, krijgt een gast uit de wachtkamer (hello-veld `voor`) alleen nog de wachtkamerberichten (`vlstaat`, `vlstop`, de spelerslijst) en een snelle hartslag; geen snapshots, geen extra wereld, geen gebeurtenissen. Zijn komst in de wereld (figuur, melding) volgt pas als hij met `wereld` bevestigt dat hij in zijn wereld staat (`HostHub.bevestigWereld`). Zo hoeft een gast die op fps 1 tot 4 bouwt geen duizenden berichten te verwerken, loopt zijn betrouwbare wachtrij niet vol, valt hij niet weg en pauzeert de host niet (`onLost` en `onResumed` blijven voor hem uit). Een gast die 'lost' staat maar de host weer hoort, herstelt zichzelf (`ClientSession`), waarna de host hem op zijn invoer weer als aanwezig ziet. Test: `scripts/coop/voorlobby_overdracht_test.mjs` (met de echte `session.js`, hub, codec en `coopnet.js`, in de echte volgorde).

**Als de verbinding zelf sterft (Electron-hertest 19-12, #1719).** In de hertest viel de WebRTC-verbinding tijdens het laden (ICE `disconnected`, daarna `failed`, beide kanten op fps 1) en kwam hij niet terug: het wachtscherm (`coophold.js`) kan alleen onder dezelfde kamercode een nieuw aanbod doen, en de code was nooit bewaard (de voorlobby riep `onCode` niet door naar `coopsave.js`). Nu bewaart `multiplayerprelobbyflow.js` de code zoals `samenpanel.js`, geeft het wachtscherm van de host een `addGuest`-hook (zonder faalde zijn aanbod), en zet de wachtkamer van de host zelf elke 8 s een nieuw aanbod klaar zolang een gast weg is (`lobbyui.js heraanbod`; de gewone lus doet dat alleen bij een vrije plek). Gast en host hervatten dan met hetzelfde token op dezelfde plek. Test: `scripts/coop/voorlobby_overdracht_test.mjs` (transport dood na de overdracht, daarna herstel met een nieuw transport). Wat dit niet voorkomt: dat de verbinding bij een overbelaste machine wegvalt; dat is nog niet onderzocht.

**Opening overslaan** is een knop per speler in de wachtkamer. Een gast die hem aanvinkt ziet zijn eigen kopie niet en wordt niet afgewacht; de host speelt de opening alleen niet als iedereen die er is hem overslaat (`openingVoorIedereenOver`), anders blijft hij een scène van de groep (de host kan zijn eigen weergave met Spatie overslaan).

**Ready** is per speler in de logica; in het scherm zet een gast zichzelf klaar zodra hij in de wachtkamer zit (een eigen knop Klaar bestaat nog niet).

Test van de hele keten zonder Electron: `scripts/coop/voorstroom_integratie_test.mjs`.

## Oorzaken van de ontbrekende opening

Gemeten in een echte Electron-run (host plus twee gasten, BelowNormal, wegwerpprofielen, nep-tracker en nep-MQTT op 127.0.0.1, `testbank.mjs --suite=opening --hoofdmenu --gemengd --gasten=2`); de beelden staan in één pagina (zie het eindverslag).

1. **De opening van wie het spel opende speelde nooit voor een groep (gerepareerd).** `groepInSpel` (#1060) liet de opening wachten zodra er medespelers in het spel zaten; bij een start vanuit de wachtkamer zitten die er per definitie. De host zag dus niets, en omdat een gast de scènes van de host naspeelt (`coopcut.js`), kreeg ook niemand iets te zien. Test eerst rood: `scripts/coop/opening_samen_test.mjs`. Oplossing: `openHek` markeert de start als gezamenlijk (`coopgate.js startSamenAan`), `groepInSpel(world, { startSamen })`; een overname of overdracht blijft een blokkade.
2. **Een gast begint de opening laat en mist de eerste scène (gerepareerd in de logica, #1711).** In de run begon de opening bij de host twee seconden na Spel starten, bij beide gasten pas ca. 54 seconden later (`opening-begin`, `wachtte: 53.8`): de gast speelt de scène van de host na zodra zijn eigen wereld bij het ankerpunt geladen is. Hij ziet dan scène 2 en 3 (en 6 tot 9 van de 27 regels, waar de host er 27 telt), niet de trailer. Oplossing: een `geladen`-bericht per speler (`multiplayerloadsync.js`); de opening van een groep die samen start wacht tot iedereen geladen heeft of 25 s (`LAAD_WACHT_S`) voorbij zijn (`openingBlockers` kent `LAAD_REDEN`). Zo geven de fixes van #1460 (`groepInSpel` met `startSamen`, de 8 s overslag voor een host die zijn groep wacht) één gedrag: de groep is geen blokkade, wachten op laden is begrensd en nooit stil overgeslagen, en overslaan blijft per speler. Test: `scripts/coop/openingsync_test.mjs`.
3. **De gast kan zijn eigen opening overslaan, de host die van de groep niet (zo bedoeld).** Besluit 13-12: overslaan is per speler. De testbank-keuring eiste nog het oude gedrag en is bijgewerkt.
4. **Joinen kon pas na het laden (gedeeltelijk opgelost).** De sessie bestaat pas als de wereld van de host geladen is. In de run probeerden de gasten het meerdere keren ("gast-probeert-over") en kwamen er vanzelf in; een echte lobby vóór het laden is #1709.
