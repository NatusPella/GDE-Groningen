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
];

// Ontwikkelpagina's en hun modules (#1614 punt 21): in een ontwikkelbouw horen ze erbij (testmenu, beeldtooling), in een
// spelersbouw niet. Paden relatief aan game/. Geen spelmodule importeert ze (scripts/buildonly_test.mjs).
export const DEV_ONLY = ['cutpreview.html', 'ds-galerij.html', 'js/cutpreview.js', 'js/cutpreviewui.js', 'js/ds-galerij.js'];
