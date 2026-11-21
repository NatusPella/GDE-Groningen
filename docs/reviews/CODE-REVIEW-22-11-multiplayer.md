# Code-review 22-11: Samen spelen en netwerk

Basis: `origin/main` = `3a1fa5b615788e05410c21f5ef2f3ceb1d16f02e`, diff `v0.64.0..origin/main` (game, desktop, scripts, web, .github).
Reviewer: alleen lezen; er is geen gamecode aangepast. Bevindingen zijn gereproduceerd met kleine node-scripts (alleen pure modules, geen Electron). De wegwerpscripts staan niet in de commit; de reproductie staat bij elke bevinding.

Gelezen: `coopnet.js` (diff), `net/codec.js`, `net/hub.js`, `net/rtcroom.js`, `net/serverlijst.js`, `bezitnet.js`, `bezitcoop.js`, `bezitlive.js` (attachCoop), `multiplayerphrases.js`, `multiplayergoal.js`, `coophostwisselnet.js` en `coophostwissel.js`, `coopsave.js`, `lobby.js`, `coopspelersui.js` (escapen), `voetbalsamen.js` en de Samen-kant van `voetbal.js`.
Niet bekeken: de rest van de voetbalcarriere, `bezitlive.js` buiten de koppeling, de Electron-kant. Niets in beeld bekeken.

Positief: de hostwissel-berichten controleren `van` en `id` (`coophostwissel.js:111` en `:166`); een gast kan een overdracht niet kapen. De IP-code (`GDE2-`) wordt niet meer bewaard of getoond (`coopsave.js`, `lobby.js:391`, `samenhub.js:146`). De spelerslijst-UI escapet namen consequent. `zin` gaat alleen als id over het net (Map-opzoeking, geen prototype-sleutels).

## Belangrijk

### B1. De outfit in de spelerslijst laat het lijst-bericht en het welkom boven MAX_JSON uitkomen (vanaf ca. 14 spelers)
- Plek: `game/js/coopplayers.js:123` (`zetAvatar` neemt nu `outfit` mee), `:163` (`lijstEvent`), `game/js/net/hub.js:111` (welkom met dezelfde lijst), `game/js/net/codec.js:11` (`MAX_JSON = 2048`).
- Oorzaak: elke speler kreeg een `avatar.outfit` van tot 80 tekens (typisch 26, volle kast 54) in de lijst die naar iedereen gaat. `lijstEvent` en het welkom (`extra.lijst`) kennen geen groottebudget; `encodeJson` gooit bij meer dan 2048 bytes.
- Falend scenario (gemeten met `createRoster(16)`, `zetAvatar` met naam, kleur en outfit): 16 spelers, namen van 10 tekens, typische outfitcode (26 tekens): 2331 bytes. Zonder outfit 1723. Met 12 spelers 1756 (typisch). Met 16 spelers, naam van 24 tekens en een kast met alle 12 stukken: 2987 bytes. `encodeJson(...)` gooit `bericht te groot`.
  - `HostHub._announceList()` (`hub.js:149`) wordt aangeroepen vanuit `ses.onjoin`, `onlost`, `onstatus` en `onRelease` zonder try/catch. De uitzondering loopt door in de sessie-afhandeling van de host: de 14e tot 16e speler kan niet (goed) aansluiten, of het welkom zelf gooit.
  - Elke volgende `outfit`-gebeurtenis (`coopnet.js:1630`) roept `_announceList()` opnieuw aan en gooit opnieuw.
- Fix (kort): de outfit niet in `lijstEvent` en het welkom, maar in een eigen gebeurtenis per speler, of de lijst in brokken sturen en `_announceList` met try/catch omringen. Een test: `lijstEvent` bij `ABS_MAX` spelers met maximale naam en outfit moet onder `MAX_JSON` blijven.

### B2. Een gast bepaalt zelf de tijd van een claim en wint daarmee elk conflict (Bezit)
- Plek: `game/js/bezitnet.js:86` (hello, `body.t`) en `:98` (claim, `t: Number.isFinite(body.t) ? body.t : 0`); winregel `game/js/bezitcoop.js:35`.
- Oorzaak: de claimregel is "laagste (tijd, speler-id) wint", maar de tijd komt ongecontroleerd van de afzender (elk eindig getal, ook negatief).
- Falend scenario (gereproduceerd): de host koopt perceel `p0123456789ab` (t = 1000). Een gast stuurt `{k:'bezit', a:'claim', id:'p0123456789ab', t:-1e12}`. Resultaat van `claims.apply`: `{ok:true, lost:true, replaced:'s0'}`. De claim van de host is weg, de host krijgt via `releaseLostClaim` zijn geld terug en verliest het perceel; de gast heeft het. Dat geldt voor elk perceel dat iemand in de sessie koopt, en voor alle standplaatsen (`sp:`). Het breekt de regel "de eerste koper wint".
- Fix: de host stempelt de tijd zelf bij ontvangst (eigen klok of teller van de host) en negeert `body.t` van gasten; bij het doorsturen gaat alleen de host-tijd mee.

### B3. Geen quotum en geen snelheidsgrens op claims per gast: een gast vult de claimlaag voor iedereen
- Plek: `game/js/bezitnet.js:82-95` (`hello` mag onbeperkt vaak, elke keer tot 5000 ID's via `decodeIds`), `game/js/bezitcoop.js:7` en `:52` (`CLAIM_MAX = 5000`, daarna `ignored: 'vol'`).
- Falend scenario (gereproduceerd met `adopt`): een gast stuurt ca. 27 `hello`-berichten met elk ca. 190 willekeurige geldige ID's (`^p[0-9a-f]{12}$`). `claims.adopt` geeft 5000, `size() === 5000`. Daarna geeft elke eerlijke claim van een andere speler `{ok:false, ignored:'vol'}`: niemand kan nog een perceel claimen en de kaart toont duizenden valse "van <naam>"-palen. Elke `hello` laat de host bovendien de claims van de sessie (tot 34 brokken) terugsturen naar de afzender en de nieuwe ID's naar alle gasten; er is geen begrenzing.
- Fix: maximaal N claims per speler (bijv. 500 percelen plus 16 plekken), `hello` maar een keer per verbinding toestaan (vlag per slot aan de hostkant), en een eenvoudige rate limit op `bezit`-berichten per slot.

### B4. `stopCoopNet` ruimt de Bezit-claims niet op: na het verlaten van een sessie blijven percelen "van een medespeler"
- Plek: `game/js/coopnet.js:1935` (`world.coopNet = null`) en `game/js/bezitnet.js:131` (`stopBezitNet`). `stopBezitNet` wordt nergens aangeroepen (zoekopdracht over `game/js` en `scripts`: alleen de definitie). `bezitLeave` (`coopnet.js:371`) dekt alleen een gast die vertrekt, niet het einde van de eigen sessie.
- Falend scenario: een gast sluit aan en ziet via `sync` claims van twee medespelers. Hij stopt met samen spelen (of de host stopt, of de hostwissel start een nieuwe sessie). `world.bezitNet` blijft bestaan, `setClaimLookup` blijft naar de oude map wijzen (`bezitlive.js:701`). In zijn eigen spel geeft `parcelOffer` (`bezitlive.js:145`) voor die ID's nog steeds `claim` terug: `koopPerceel` weigert met `geclaimd`, en `bezitClaims()` tekent nog steeds de palen van mensen die er niet meer zijn. Het ontwerp zegt letterlijk "Buiten een sessie is er geen claim" (`docs/BEZIT-21-11.md`, 10).
- Fix: `stopBezitNet(world)` aanroepen in `stopCoopNet` (en bij het starten van een nieuwe sessie, zodat de hostwissel met een schone map begint).

### B5. Reeds bezeten percelen worden nooit als claim gemeld: `snapshot()` is bij het aansluiten altijd leeg
- Plek: `game/js/bezitnet.js:28-32` en `game/js/bezitlive.js:699-711` (`attachCoop` maakt een lege `createClaims`); `bezitcoop.js` `snapshot()` geeft alleen claims met `from === selfId`.
- Oorzaak: claims ontstaan alleen bij een koop tijdens de sessie (`bezitlive.js:177`). De bestaande percelen uit de eigen save worden nergens in de map gezet, terwijl het ontwerp zegt dat een gast bij het aansluiten "zijn ID-verzameling" stuurt. De `hello` is dus altijd leeg (de test `bezitnet_test.mjs` stuurt zelf ID's mee en dekt dit niet). Het net wordt bovendien pas aangemaakt bij het eerste bezit-bericht of de eerste koop (`setCoopEnsure`), dus er is geen vast aansluitmoment.
- Falend scenario: speler A bezit al perceel P (eigen save). Speler B sluit aan en kan P deze sessie kopen: geen claim, geen "van A", en B krijgt een eigen claim erop. Hostwissel: de nieuwe host maakt een lege map, de claims van de oude sessie zijn weg.
- Zekerheid: middel (de bedoeling is afgeleid uit het ontwerpdocument). Fix: bij het aanmaken van het net de eigen percelen uit `getBezit().parcels` (zonder `lg`) en de eigen `sp:`-plekken als eigen claims in de map zetten voor het `hello`, en `ensureBezitNet` bij het aansluiten aanroepen in plaats van lui.

## Nit

### N1. Prototype-sleutel in de ping-tekst: een kwaadwillende gast laat elke speler `function Object() { [native code] }` zien
- Plek: `game/js/coopnet.js:1312` (`PING_TEKST[body.soort] ? body.soort : 'hier'`), `game/js/coopping.js:17` en `:48-50` (`pingRegel`).
- Oorzaak: `PING_TEKST` is een gewoon object (`Object.fromEntries`). `body.soort = 'constructor'` is waarheidswaardig. `addPing` zet de soort wel op `hier`, maar de tekstregel gebruikt de ruwe `body.soort`.
- Reproductie: `pingRegel(1, 'constructor', [{slot:1,naam:'Kwaad'}], 0)` geeft `Kwaad: function Object() { [native code] }`; met `'__proto__'` komt `Kwaad: [object Object]`. De host relayt de ruwe body naar alle gasten (`coopnet.js:387`), dus iedereen ziet het in zijn berichtenlog. Geen uitvoering van code, wel een verkeerde tekst.
- Fix: `Object.hasOwn(PING_TEKST, body.soort)` (of de soort uit het resultaat van `addPing` nemen) en dezelfde controle in `pingRegel`.

### N2. De host relayt `ping` en `outfit` zonder eigen limiet (alleen `zin` en `doel` hebben er een)
- Plek: `game/js/coopnet.js:387` (relay van `{...body, van: slot}` vooraf aan elke controle, ook als `addPing` hem verwerpt of de afzender geblokkeerd is) en `:1630` (`outfit` roept bij elke nieuwe code `hub._announceList()` aan).
- Er is in `net/session.js` geen algemene snelheidsgrens per gast voor gebeurtenissen. Een gast die twee geldige outfitcodes afwisselt zet bij elke wijziging de volledige spelerslijst (tot 2 KB) bij alle gasten in de betrouwbare wachtrij (limiet 32, `protocol.js:43`); een volle wachtrij kost een trage gast na 5 s zijn verbinding (`session.js:227`). Idem voor een ping-stroom met een opgeblazen body (tot 2048 bytes, alle extra velden gaan mee).
- Fix: ping relayen met alleen de bekende velden (`x`, `y`, `soort`, `van`) en na `addPing`-goedkeuring; `outfit` en `bezit` met een eenvoudige limiet per slot (bijv. 1 per seconde).

### N3. De tuning-code in het uiterlijkrecord wordt aan de leeskant niet op tekenset gecontroleerd
- Plek: `game/js/net/codec.js` `readLook` (nieuwe regels onder de deuken): bytes gaan met `String.fromCharCode` in `l.tune`, terwijl `writeLook` alleen `[\x21-\x7e]` toestaat. Een afwijkende host kan onleesbare tekens leveren; `parseLook` moet daar zelf tegen kunnen. Niet getest. Fix: dezelfde regex bij het lezen.

### N4. `hw-aangesloten` wordt van elke gast geaccepteerd
- Plek: `game/js/coophostwisselnet.js:509`. De controle is `body.id === w.aansluit.id && van > 0`; elke gast kent die id (hij gaat in `hw-verbind` naar iedereen, regel 493). Een andere gast kan dus melden dat wie het spel opende is aangesloten, zodat de nieuwe host de terugval niet start. Beperkte schade; fix: `van` vergelijken met de bedoelde gast.

### N5. Gedempt op naam: wie op dezelfde naam terugkomt erft de demping
- Plek: `game/js/multiplayerphrases.js` `keyOf`. Ontwerpkeuze (staat in de commentaar), alleen vermeld; de naam is wel uniek binnen een sessie (`maakUniek`).

## Geen bevinding (gecontroleerd)
- Hostwissel (`coophostwissel.js`): `van` en `id` worden gecontroleerd, een tweede gast kan `hw-draait` of de kamer niet kapen. Kamers uit `moved` gaan door `KAMER_RE` (`rtcroom.js`).
- Constitution 10: de directe code verdwijnt uit opslag, invoerveld en samenhub (`coopsave.js`, `lobby.js:391`, `samenhub.js:146`), en `diagnose.js:75` maskeert hem in logs. De wachtkamer toont de eigen code aan de host zelf, dat is bedoeld.
- Prototype pollution: `decodeJson` gebruikt `JSON.parse`; de relay `{...body}` maakt een eigen eigenschap, geen prototype-wijziging. `Object.assign(model, b, ...)` in `coopworld.js` krijgt geen netwerkdata.
- `voetbalsamen.js`: `decodeRatings` klemt op het niveau van de klasse; de host gebruikt alleen de eerste regel (`voetbal.js:936`) en de slot van de afzender, niet het slot uit de tekst.

## Wat niet is getest
- Geen Electron, geen echte verbinding; B1 is gemeten op de pure lijst, het gedrag bij het echte welkom is afgeleid uit de code (`hub.js:111`, `encodeJson` gooit).
- B5 is afgeleid uit de code en het ontwerpdocument, niet in een echte sessie bekeken.
