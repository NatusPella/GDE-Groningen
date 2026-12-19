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
};
export const STAD3_NOTES = {
  gasdienstbijgebouw: { real: '(bijgebouw van het Gasuniegebouw, zonder naam)', prio: 1, gemeten: 'omtrek (OSM 268620507, BAG 0014100010960580, 380 m2), 12,6 m (3D BAG max; mediaan 8,5 m), twee dakniveaus uit AHN (6 en 10,5 m), gebouwd 1994, bij het hoofdpand 100 m naar het westen', geschat: 'de kleur (die van het hoofdpand) en alle gevelrijen; geen beeld van dit pand' },
  gasdienst: { real: 'Gasuniegebouw', prio: 1, gemeten: 'omtrek (OSM 268619789, BAG 0014100010929941, 9.519 m2, 150 x 80 m), hoogte 89 m en 17 verdiepingen (OSM; 3D BAG max 103,6 m met installaties, mediaan 12,6 m), gevel okergeel (OSM #ffd480; straatfoto: zandoranje) met blauwe glazen hoekstroken, het volume per dakniveau uit AHN (8, 15,5, 68, 77 en 82,5 m; GEMETEN, vervangt de eerdere schatting van terrassen: de hoge massa is een band van 1.835 m2, de rest is laagbouw)', geschat: 'de plek van de entree, de plint (niet in beeld), de vorm van de glasdaken aan de voet (de plaats volgt uit AHN-gaten, de vorm uit de foto\'s), de verdeling van de ramen binnen een gevel, de plantkamers, de mast; het bijgebouw (OSM 268620507) is een eigen model' },
  studiedienst: { real: 'Rijkskantoor Kempkensberg', prio: 1, gemeten: 'omtrek (OSM 95670651, BAG 0014100022187068, 4.213 m2, 145 x 38 m, gebogen), hoogte 92 m (OSM; 3D BAG max 98,9 m, mediaan 48,2 m), witte gebogen verdiepingsranden en blauwzwart glas (straatfoto), het volume per dakniveau uit AHN (4,5, 12, 28,5, 42 en 85 m; GEMETEN)', geschat: 'de plek van de entree, de raamverdeling, het dak en de installaties' },
  zorgtoren: { real: 'Menzistoren', prio: 2, gemeten: 'omtrek (OSM 47510470, 41 x 41 m, 1.675 m2), 12 verdiepingen en 50 m (OSM; 3D BAG max 55,9 m), glas met koperen banden (#DC9662 in OSM; straatfoto), het volume per dakniveau uit AHN (27,5, 46 en 50,5 m; GEMETEN)', geschat: 'de licht schuine gevel (alleen een rechte kolom), bandhoogte per verdieping' },
  cascade: { real: 'Cascade', prio: 2, gemeten: 'omtrek (OSM 269669744, 4.073 m2), 32 m (OSM; 3D BAG max 36,7 m, mediaan 19,4 m), oranjerode baksteen met witte paneelstroken (straatfoto)', geschat: 'de hoogte per deel (32, 22, 26, 16 m)' },
  telecomhuis: { real: 'KPN Borg', prio: 2, gemeten: 'omtrek (OSM 47477427, 5.897 m2), 43 m (OSM; 3D BAG max 47,7 m, mediaan 23,2 m), 1990, rode baksteen met glazen plint (straatfoto)', geschat: 'de hoogte per deel (42, 30, 24, 19 m)' },
};
