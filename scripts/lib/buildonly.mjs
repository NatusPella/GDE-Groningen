// Modules in game/js die het spel zelf nooit laadt (alleen bouwscripts en tests): ze
// worden niet in de app- en webbouw meegeleverd (desktop/build.mjs). #103
// De lijst wordt bewaakt door scripts/buildonly_test.mjs tegen scripts/dead_code.mjs.
export const BUILD_ONLY = [
  'builderhooks.js', // wereldbouwer-haken (greenery, meubilair) voor build_corridor/build_province
  'treeplacement.js', // #1460: bomen op hun echte plek (gebiedsregels, AHN-kronen) voor de groenhaak; het spel leest de tegels
  'buildingheights.js', // hoogteketen 3dbag > osm > default, alleen in de tegelbouw
  'worldbuilder.js', // de tegelbouwer zelf
  'floatingorigin.js', // zwevende oorsprong, nog niet aangesloten
  'marinas.js', // jachthavenplanner; het spel leest alleen marinas.json
  'padscreens.js',
  'sportplekken.js', // echte sportplekken als kaartdata voor scripts/world/build_sportplekken.mjs en de test; het spel leest alleen het resultaat
  'randaudit.js', 'streekaudit.js', 'terrainaudit.js', // wereldaudits (scripts/world)
  'missioncurve.js', // #829: branch-aware missiecurve voor audit/tests, niet in het spel
  'haarkleur.js', // haarkleuren voor de figuurmakers en de galerij (kleding_haar_test); het spel kleurt haar uit look.hair
  'volumebody.js', // het eigen model als lichaam voor de kledingvolume-tests (kleding_volume_test, kleding_supporter_test); niet in het spel
  'entrancecheck.js', // #1554: ingangsregels voor scripts/interior_entrance_audit.mjs en de test; het spel zelf draait ze niet
  'mapillarysigns.js', // afgeleide Mapillary-data (docs/ECHTE-DATA-STRAATBEELD.md): alleen de Mapillary-scripts en de laadtest importeren hem
  'streetviewfacade.js', // afgeleide gevelkleuren uit straatbeeld: alleen scripts/data/mapillary_gevel.mjs en de laadtest importeren hem
];
