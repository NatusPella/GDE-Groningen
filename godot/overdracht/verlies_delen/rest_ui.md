### Data (port / JS)
- Winkeltypen: 17/17 gedefinieerd, 11/17 met een locatie in points.json (601 balies). Zonder locatie: boot, spuit, jacht, garagebox, heli, eikea.
- Items: 30/30 in data (18 wapens, 10 etenswaren, 2 vesten). Wapens te koop te krijgen: 13/18 (jachtgeweer, dubbelloops, revolver, karabijn, mitrailleur niet).
- Voertuigen: 62/62 in data. Via winkels niet te krijgen: 21/62 (13 boten + 1 heli zonder dealer, 7 op slot bij de autodealer; politieboot valt onder de boten).
- Upgrades: 18/18 in data; rij-effect toegepast 0/18.
- Lakkleuren: 0/11. Tuning-uiterlijk: 0 van circa 94 opties. Huurboten 0/8, trekkerhuur 0/1.
- Kledingstukken 262 (export uit JS), sets 73, kapsels 17, haarkleuren 15. Uiterlijkvelden kiesbaar 4/13.
- Meubels 7/9 (prikbord, frituurpan weg); meubelperks 0/9.
- Thuizen: 3 kiesbaar (flat/hoeve/museum); verhaalthuizen 0/6 meewisselend; woningvoordelen 0/6; startflats 4/4 (naam en tekst; huur per dag niet toegepast).
- Bedrijven: premises, snackketen, frietwagen (3 tiers, 3 upgrades, 10 gerechten, 16 plekken), vee 3 soorten, lening, reputatie: aanwezig. Boerderij: gewassen 6/6, machines 3/3, taken 4/7 (afleveren apart; cultiveren en spuiten weg), contracten 0, productieketens 0.
- Vakken 19/19, bijbanen 57 in jobs.json.
- Menu: tabs 7/7, delen 27/27 uit JS in het model (+ meldingen). Instellingen: circa 30 + 14 invoeropties van circa 110 (pausemenu).
- Invoeracties: 112 in actions.json.
- HUD-onderdelen: port heeft 13 (geld, sterren+politie, health, klok, melding, uitnodiging, prompt, doel, snelheid, hulpregel, kompas, lestkaart, minimap) plus ondertitels, geluidstekst en gevechtsbalken; minstens 12 JS-onderdelen ontbreken (zie hud_panel.js).
- Kaartlagen: 13 categorie-schakelaars + namen/plekken/mist van 35 laagsleutels (43 legendaregels).
- Telefoon: apps 3/8, contacten 6/7.

## 3. Grootste verliezen
1. 6 van 17 winkeltypen hebben geen plek: geen botendealer, helidealer, spuiterij, jachtwinkel, garagebox, woonwarenhuis. Gevolg: 21/62 voertuigen en 5/18 wapens onbereikbaar, politie afschudden door overspuiten kan niet.
2. Niet aangesloten events: UnlockEarned, StolenVehiclePawned, VehicleDamaged, VehicleParked en DistanceTravelled worden nergens gepubliceerd. Dus 0/8 vrijspeelvoertuigen, geen heling, voertuigschade komt niet in de garage (reparatie/waarde), geen km-XP.
3. 18 upgrades kosten geld maar veranderen het rijgedrag niet (alleen onderdelen op het model).
4. Winkelinhoud: tabak/loterij (3 kansspelen, spaarkaart 10 stempels, krant, streekkaart), Eikea, botenverhuur (8), trekkerhuur, hengelzaak, pandjeshuis-inkoop, 1414 horecazaken zonder bestellen.
5. Pimp-werkplaats en lak: 0 van circa 94 opties + 11 kleuren, geen presets of showroom.
6. Land en bedrijf: geen gebeurtenissen (circa 14 soorten), nieuws, ketens, contracten, landarbeiders, tevredenheid, woningmarkt, wereldpalen, beheer in het pand; vracht-wagenpark en konvooi.
7. Grote kaart en HUD: geen zoeken, legenda, percelen-/woningenlagen, route-strook, GPS-afslag, locatiekaart, radiokaart, limietbord/meters, iconen (letters).
8. Instellingen en toegankelijkheid: circa 44 van circa 110; o.a. drukte, resolutie, hulp-opties (tijd, schade, QTE, leestijd), meldingsritme (4 niveaus naar 2).
9. Thuis: geen garage, eierbal, meubelperks, 6 verhaalthuizen en voordelen, groeistanden.
10. Telefoon en onboarding/presentatie: 3/8 apps, geen inkomende gesprekken, naamkaarten, recap, eindkaart, uitleg-met-iconen, menu-achtergrond, karaktermaker (4/13).

## 4. Herstelpakketten
| # | pakket | JS-bronnen | doel in godot | omvang |
|---|---|---|---|---|
| P1 | Winkellocaties (6 typen) + heli-pad en steigers | shops.js (RARE_GUN_SHOPS, HELI_DEALER, BOAT_JETTIES, eikea), shopdata.js | data-src/places/export.mjs, places/points.json | S |
| P2 | Economie-events aansluiten + upgrade-effect + gratis arrest missievoertuig | shops.js, economy.js, vehicledamage.js | Gde.Simulation/Economy, Vehicles; GameSession.* | M |
| P3 | Winkelinhoud: tabak, eikea, verhuur, pand, hengelzaak, horeca, lakkeuze | shops.js, hengeltuig.js, horeca.js, furniture.js | data-src/economy, ShopSystem, Ui/Shops/ShopBook.cs, Main.Input.cs | L |
| P4 | Pimp-werkplaats | tuningworkshopui.js, vehiclelook.js, tuningdraft.js | nieuw Ui/Tuning + Simulation/Vehicles (afstemmen met voertuig-agent) | L |
| P5 | Bezit: events, nieuws, ketens, personeel, contracten, tevredenheid, klussen, palen | bezit*.js, boerderij*.js, supplychain.js, farmstaff.js | Gde.Simulation/Business, Gde.Game/Business | L |
| P6 | Woningmarkt en thuis (perks, voordelen, verhaalthuizen, garage, groei) | woning*.js, home*.js, furniture.js | Simulation/Economy/HomeSystem, Gde.Game/Street, Economy/HomeDesignPages | L |
| P7 | Grote kaart en minimap (zoeken, legenda, lagen, iconen, signalen) | mapview.js, mapstyle.js, maptiers.js, mapdeclutter.js | Gde.Game/Map | L |
| P8 | HUD en meldingen (meters, locatie, GPS, radio, categorieën, director) | hud_panel.js, hudrules.js, hudcards.js, notify*.js | Gde.Game/Ui/Hud*, Logic/Notices.cs | L |
| P9 | Instellingen en toegankelijkheid | pausemenu.js, difficulty*.js, a11y*.js, helpoverview.js | Settings/, Ui/SettingsPage.cs | M |
| P10 | Telefoon (apps, gesprekken, Jelle) | phone.js, phonefeed.js, phoneapp.js | Gde.Game/Phone, Transit/PhoneDesk.cs | M |
| P11 | Presentatie en onboarding (naamkaart, recap, eindkaart, uitleg, stopblad, karaktervelden) | namecard, recapcard*, endcardimpact, uitleg*, pausesheet, newgamesetupui | nieuwe bestanden in Gde.Game/Ui | M |
| P12 | Vrachtloopbaan: wagenpark, konvooi, urgentie | vrachtui.js, freighthud.js | Economy/FreightSystem, FreightPages | M |
