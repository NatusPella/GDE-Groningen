# golf7-wens-14: stand (13-12)

Branch `golf7-wens-14`, vanaf `integratie-0.73`. Gericht getest met node; geen Electron, geen beeld, geen fps-meting.
Bijna elk punt van deze twaalf issues staat al in de integratie; wat open staat vraagt Electron, beeld, meting of een eigenaarsbesluit.

| Issue | Status | Commit of bewijs | Test | Niet gezien / wacht op |
|---|---|---|---|---|
| #1533 | gedeeltelijk: de gastkant van de wacht is nieuw | zie `git log --grep "#1533"` op deze branch | scripts/coop/instapdeur_test.mjs (20 controles, faalt zonder de wijziging) | NPC-chauffeurs hebben nog geen eigen keten; uitstappen van een gast als wandeling bij medespelers; passagier via meerijden; alles in beeld |
| #1482 | al gebouwd: album-prestaties, kleding voor veroverde gebieden en eierballen, Ommeland-reservetaken (Pekela), uitkijkpunt met pan (`viewpointPanYaw`), Eigen Maaksel (garages.js) | 8cb2c663d, 4c7f9ce79, 8cac4c8d5 | verken_ontdekking_test, personagekaart_bron_test | Stien en Anneke: canon, staat onder #1596; niet in beeld bekeken |
| #1474 | al gebouwd (punt 5: hostwissel met boerderij en werktuig, figuur blijft) | 82079070b e.a. | hostwissel_keten, coophostwisselwereld, figuur_net_test | overdracht met 2 gasten en hostwissel in landwerk in echte vensters |
| #1476 | al gebouwd (punt 8 en 10 in de sim) | 836589ed6, 0705ae5c7 | akker_balans_test, coop/boeren_hostwissel_test | testbankfase met echte vensters (Actions) |
| #1483 | grotendeels al gebouwd (1, 3, 6, 8, 9, cues en scenegaten gekoppeld) | 3aa5ca7d5, 4d8ed3078, 24ce31af3 | streetevents_test, dailyrhythm_test | drukte Grote Markt fps, mastering naar -1 dBTP en audiograaf vragen meting en luisteren |
| #1501 | al gebouwd (fiets, verzamelen per stadsdeel, snelreizen, gast bij taxistandplaats en halte, treindienst voor gast via #1584) | e862cf42a, 6b5bc52b5 | fasttravel_test, coop/ov_gast_test | fiets in Electron bijstellen, tegenwindzin en 3D-busrit in beeld |
| #1503 | al gebouwd | 58a33f730 e.a. | wapens_g47_test, wapens_g47_wereld_test | beeld staat in docs/kwaliteit-0.70/fase4/G47 |
| #1504 | al gebouwd in de code (BAG-typering, gevelstijl, monumenten, audit) | 98024e314, 7da7509c8 | gebouwtype- en stijltests | wereldbouw, wereldchecks, fps en beeld; 3D BAG-bouwlagen na een nieuwe ophaalronde |
| #1438 | al gebouwd (veld- en dierendecor, gewassen per streek, NPC-boeren) | b0929f6a2 | parcel_field_audit, ruralarea-tests | beeld en fps niet gemeten |
| #1490 | al gebouwd waar mogelijk (#1071, #1427, #1390, #1428 deels) | 552ce53b3, bbab9e843, 7fe4cbbcd | voice_lookup_audit_test e.a. | #1072 en #1074 vragen Electron en een leaksoak; #1048 loopt in een andere sessie |
| #1434 | epic: meetharnas en geluidswerk staan er | 92c534b76 | audio_eerste_uren | luisterlijst, beeld per scene |
| #1460 | epic: dient als paraplu | 693 commits | - | doorspelen met bot en echte vensters |

## Aanvulling (13-12, tweede squad)
- #1533: gastkant van de wacht staat nu in `gastInstapWacht(world, v)` (instapketen.js), aangeroepen door bestuurTick; test in instapketen_test (104 controles) en coop/instapdeur_test (20).
- #1504: de pure laag (buildingtype.js: typeFromBag, eraOf, gevelstijl) en haar tests bestaan al (buildingtype_test, buildingtype_render_test groen); vervolgstap: wereldbouw, wereldchecks en beeld vragen Electron/bouw, niet hier.
- Overig (#1434 #1438 #1460 #1474 #1476 #1482 #1483 #1490 #1501 #1503): stand-comment op elk issue; wat wacht staat in de tabel hierboven.
