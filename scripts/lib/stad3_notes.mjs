// Hero-landmarks stad 3: per gebouw wat gemeten is (bron) en wat geschat is, voor docs/LANDMARKS-STAD-3.md en de vergelijkingspagina.
// De bron van uiterlijk waar die er is: Mapillary-straatbeeld (bijdragers, CC BY-SA 4.0): alleen afgeleide kleuren en beschrijving, geen foto's.
// Per gevel wat op de Mapillary-beelden te zien was (alleen beschrijving en kleurcodes; de beeld-id's staan in data/cache/mapillary-hero/<gebouw>/log*.json, buiten git).
// 'bewezen' = gezien op een beeld, 'geschat' = geen beeld van die kant of te klein om te zien.
export const STAD3_GEVELS = {
  gasdienst: [
    { kant: 'oost en zuidoost (vanaf de oprit en de snelweg, 3 beelden)', zag: 'een massa van ca. 17 verdiepingen in zandoranje tot zalmkleurig (ca. #dc9a6e) gevelmateriaal met een dicht raster van kleine rechthoekige ramen (ca. 1,2 x 1,5 m, een rij per verdieping, ca. 2,5 m tussen de ramen); een top met inkepingen en puntgevels zoals trapgevels (AHN: 68, 77 en 82,5 m); aan de hoeken smalle verticale blauwe glasstroken (ca. #2a4fa0) over de volle hoogte, naar boven iets schuin; donkerder bruine, schuine wanden tussen twee gevelvlakken; aan de voet lagere vleugels met een blauwgroen glazen schuin dak (atrium); een schild op de bovenste gevel (niet overgenomen)', status: 'bewezen' },
    { kant: 'noord (2 beelden)', zag: 'dezelfde puntgevels, de blauwe glasstrook over de volle hoogte en de driehoekige donkerbruine wand tussen twee gevelvlakken; ramen met lichte kozijnen', status: 'bewezen' },
    { kant: 'zuid (3 beelden)', zag: 'alleen een glazen geluidsscherm en roestbruine wanden langs de snelweg: geen gevel te zien', status: 'geen beeld' },
    { kant: 'west', zag: 'geen enkel beeld in een venster van 260 m (geen weg met straatbeeld aan die kant)', status: 'geschat' },
    { kant: 'plint, entree, dak, nacht', zag: 'de entree en de plint zijn nergens in beeld; het dak is vlak met kleine opbouw; in de schemer branden kleine ramen in een raster (teal tot geelwit)', status: 'plint en entree geschat; nacht bewezen (schemerbeeld)' },
  ],
  studiedienst: [
    { kant: 'west en noordwest (3 beelden)', zag: 'witte gebogen verdiepingsranden (ca. 0,5 tot 0,8 m dik, per verdieping) met blauwzwart lintglas ertussen; ronde hoeken van het torenlichaam; een lage donkere plint met groenig glas; witte stijlen in het lintglas op sommige verdiepingen', status: 'bewezen' },
    { kant: 'noord (2 beelden)', zag: 'het gebogen torenlichaam van boven naar beneden met dezelfde witte randen en blauw glas', status: 'bewezen' },
    { kant: 'oost en zuid (4 beelden)', zag: 'alleen de tunnelwand, een geluidswand en bos: geen gevel te zien', status: 'geen beeld' },
    { kant: 'entree, dak, nacht', zag: 'niet in beeld; het dak zit niet in beeld', status: 'geschat' },
  ],
  pensioenbureau: [
    { kant: 'west en zuidwest (straatzijde, 3 beelden)', zag: 'donkerbruine tot zwartpaarse baksteen (ca. #41342f), een toren van 12 tot 13 verdiepingen met onregelmatig geplaatste ramen (staande en liggende) en glazen balkonnissen, bovenin een teruggeplaatste lichte glaskroon; een lagere vleugel met een doorlopende glazen balkonwand langs de straat; een glazen plint met winkelgevels', status: 'bewezen' },
    { kant: 'oost (2 beelden)', zag: 'naastgelegen gebouwen (grijs-natuursteen en bruin), niet dit pand: geen bewijs voor de oostvleugel', status: 'geen beeld' },
    { kant: 'noord', zag: 'geen beeld (de binnenzijde van de open U)', status: 'geschat' },
    { kant: 'bord en naam', zag: 'op geen beeld is een bord van het pensioenbureau te lezen: of dit het pand van het pensioenbureau is, is NIET bewezen (het is het hoogste donkere kantoor op de plek)', status: 'niet bewezen' },
  ],
};
export const STAD3_NOTES = {
  gasdienst: { real: 'Gasuniegebouw', prio: 1, gemeten: 'omtrek (OSM 268619789, BAG 0014100010929941, 9.519 m2, 150 x 80 m), hoogte 89 m en 17 verdiepingen (OSM; 3D BAG max 103,6 m met installaties, mediaan 12,6 m), gevel okergeel (OSM #ffd480; straatfoto: zandoranje) met blauwe glazen hoekstroken', geschat: 'de hoogte per terras (14, 26, 42, 64, 84 m: de lage mediaan van 3D BAG wijst op meer laagbouw), de plek van de entree, de plantkamers, de mast' },
  studiedienst: { real: 'Rijkskantoor Kempkensberg', prio: 1, gemeten: 'omtrek (OSM 95670651, BAG 0014100022187068, 4.213 m2, 145 x 38 m, gebogen), hoogte 92 m (OSM; 3D BAG max 98,9 m, mediaan 48,2 m), witte gebogen verdiepingsranden en blauwzwart glas (straatfoto)', geschat: 'de hoogte van de vier dekken (32, 47, 65, 86 m), de plek van de entree, de raamverdeling' },
  pensioenbureau: { real: '(zonder naam in de data; BAG 0014100010982621)', prio: 1, gemeten: 'omtrek (OSM 106093012, 2.961 m2, open U-vorm), 15 verdiepingen (OSM), 3D BAG max 59,35 m en mediaan 18,6 m, donkerbruine baksteen met regelmatige ramen (straatfoto)', geschat: 'dat dit het pand van het pensioenbureau is (geen bord leesbaar op de foto: het hoogste kantoor op die plek), welk deel de hoge toren is (west), de hoogte van de oostvleugel, de glazen dakdoos' },
  levenswetenschappen: { real: 'Linnaeusborg', prio: 2, gemeten: 'omtrek (OSM 268450359, BAG 0014100022188510, 9.547 m2), 39 m en 10 verdiepingen (OSM), kleur groen (OSM), een glazen blok op kolommen (straatfoto)', geschat: 'de hoogte per deel (35, 14, 25, 35 m; mediaan 3D BAG 15,3 m), de kolommen onder de uitkraging zitten niet in het model' },
  zorgtoren: { real: 'Menzistoren', prio: 2, gemeten: 'omtrek (OSM 47510470, 41 x 41 m, 1.675 m2), 12 verdiepingen en 50 m (OSM; 3D BAG max 55,9 m), glas met koperen banden (#DC9662 in OSM; straatfoto)', geschat: 'de licht schuine gevel (alleen een rechte kolom), bandhoogte per verdieping' },
  cascade: { real: 'Cascade', prio: 2, gemeten: 'omtrek (OSM 269669744, 4.073 m2), 32 m (OSM; 3D BAG max 36,7 m, mediaan 19,4 m), oranjerode baksteen met witte paneelstroken (straatfoto)', geschat: 'de hoogte per deel (32, 22, 26, 16 m)' },
  telecomhuis: { real: 'KPN Borg', prio: 2, gemeten: 'omtrek (OSM 47477427, 5.897 m2), 43 m (OSM; 3D BAG max 47,7 m, mediaan 23,2 m), 1990, rode baksteen met glazen plint (straatfoto)', geschat: 'de hoogte per deel (42, 30, 24, 19 m)' },
  handelshuis: { real: 'Het Groot Handelshuis', prio: 2, gemeten: 'omtrek (OSM 270164745, 2.230 m2), 39 m (OSM; 3D BAG max 40,1 m, mediaan 34,5 m), 1954, rood-bruine baksteen met stenen raamlijsten (straatfoto)', geschat: 'de hoogte per deel (36, 30 m), het glazen atriumdak zit er niet in' },
  brander: { real: 'Brander', prio: 3, gemeten: 'omtrek (OSM 268957093, 661 m2), 80 m en 23 verdiepingen (OSM), grijs #B4B4B4 (OSM)', geschat: 'de raamrijen (gelijke ritmes), de balkons zitten er niet in' },
  stoker: { real: 'Stoker', prio: 3, gemeten: 'omtrek (OSM 268957116, 659 m2), 80 m en 23 verdiepingen (OSM), grijs #B4B4B4 (OSM)', geschat: 'de raamrijen, de balkons zitten er niet in' },
  helix: { real: 'De Helix', prio: 3, gemeten: 'omtrek (OSM 648569358, 530 m2), 70 m en 22 verdiepingen (OSM), groen met wit dak (OSM)', geschat: 'de draaiende vorm van de toren (alleen de omtrek), de groentint' },
  houseofgroningen: { real: 'House of Groningen', prio: 3, gemeten: 'omtrek (OSM 749915414, 1.270 m2), 70 m en 23 verdiepingen (OSM; 3D BAG mediaan 5,4 m: een lage plint onder de toren)', geschat: 'de plint onder de toren zit er niet in, gevelkleur en raamritme' },
  polaris: { real: 'Polaris', prio: 3, gemeten: 'omtrek (OSM 543533743, 521 m2), 65 m en 21 verdiepingen (OSM), beige baksteen met donkere banen en balkons (straatfoto)', geschat: 'de balkons zitten er niet in, de plek van de donkere banen' },
  orion: { real: 'Orion', prio: 3, gemeten: 'omtrek (OSM 47468685, 1.753 m2), 58 m en 18 verdiepingen (OSM), bordeauxrode baksteen (OSM)', geschat: 'de verdeling van toren en lage vleugel (3D BAG mediaan 14 m)' },
  blackbox: { real: 'Black Box', prio: 3, gemeten: 'omtrek (OSM 47470320, 1.364 m2), 55 m en 14 verdiepingen (OSM), 1976', geschat: 'de kleur (zwart naar de naam) en het raamritme' },
  regentes: { real: 'De Regentes', prio: 3, gemeten: 'omtrek (OSM 117689185, 3.469 m2, een kam met drie vleugels), 55 m (OSM; 3D BAG max 63,5 m, mediaan 34 m), 2001, baksteenrood #a47964 (gevelkleurregister)', geschat: 'de hoogte van de vleugels (59, 50, 59 m) en van de lage schijf (20 m)' },
  rokade: { real: 'De Rokade', prio: 3, gemeten: 'omtrek (OSM 268635889, 1.753 m2), 63 m en 20 verdiepingen (OSM), 2007', geschat: 'de kleur en het raamritme' },
  campertoren: { real: 'Campertoren', prio: 3, gemeten: 'omtrek (OSM 47469692, 420 m2), 50 m en 18 verdiepingen (OSM), 1997', geschat: 'de kleur en het raamritme' },
  gerechtsgebouw: { real: 'Gerechtsgebouw', prio: 2, gemeten: 'omtrek (OSM 47469213, 3.932 m2), 1998, 3D BAG max 29,2 m en mediaan 20,1 m, baksteenrood #965546 (gevelkleurregister)', geschat: 'de hoogte per vleugel (22, 26, 18 m)' },
  harmoniegebouw: { real: 'Harmoniegebouw', prio: 2, gemeten: 'omtrek (OSM 898083900, 6.572 m2), 20 m (OSM; 3D BAG max 28,5 m), gebouwd 1850 (OSM), baksteenbruin #70604c (gevelkleurregister)', geschat: 'de hoogte per vleugel, de daken zijn plat (de echte daken zijn schuin)' },
  energyacademy: { real: 'Energy Academy Europe', prio: 2, gemeten: 'omtrek (OSM 450090592, 4.030 m2), 3 verdiepingen, 2017, houten gevel in bruin met wit dak (OSM)', geschat: 'de hoogte per deel (18, 24, 20, 14 m), de schuine daken zijn plat' },
};
