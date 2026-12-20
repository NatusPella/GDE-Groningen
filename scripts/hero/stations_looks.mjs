// Stations-hero: wat de stationsgebouwen er in het echt uitzien, als data (docs/STATIONS-HERO.md). Bron: Mapillary-straatbeeld
// (CC BY-SA 4.0, bijdragers; de beelden zijn bekeken en NIET bewaard in git; image-id's staan in data/cache/mapillary-hero/log.json, buiten git).
// `style` stuurt de bouwers (herostations_buildings.js); `seen` zegt of er een beeld bekeken is (anders: een schatting uit het bouwjaar, het
// type en de 3D BAG). Gezichten, kentekens, reclame en echte bedrijfsnamen zijn nooit overgenomen: de borden zijn de verzonnen Noordrail-kleuren.
export const STATION_LOOKS = {
  Baflo: { seen: true, note: 'twee bouwlagen, wit gepleisterd, donker grijs pannendak met overstek, ronde ramen op de begane grond en rechte erboven, kleine glazen portiekkap boven de deur; ernaast een moderne glazen perronhalte', style: { wall: 'stucco', roof: 'hip', arch: true, canopy: 'none', clock: false } },
  Sauwerd: { seen: true, note: 'wit gepleisterd huisvormig stationsgebouw, donker dak, schoorstenen, lijstwerk in crème; geen perronluifel', style: { wall: 'stucco', roof: 'hip', arch: true, canopy: 'none', clock: false } },
  Scheemda: { seen: true, note: 'rode baksteen, lange luifel van staal en glas langs het perron op gietijzeren kolommen, sierlijk hekwerk, klok onder de luifel', style: { wall: 'brick', roof: 'gable', arch: false, canopy: 'cast', clock: true } },
  Zuidbroek: { seen: false, note: 'geen beeld in de kaartlaag gevonden; schatting: stationsgebouw uit 1868 in baksteen met luifel (zusterstation van Scheemda en Winschoten)', style: { wall: 'brick', roof: 'gable', arch: true, canopy: 'cast', clock: true, lantern: true } },
  Delfzijl: { seen: true, note: 'rode baksteen met hoge ramen aan het plein; welk pand het stationsgebouw is staat niet getagd: het oudste openbare pand naast het perron is gekozen (geschat)', style: { wall: 'brick', roof: 'gable', arch: true, canopy: 'cast', clock: true } },
  'Hoogezand-Sappemeer': { seen: true, note: 'jaren-80-gebouw, oranje pleisterwerk, glazen kap met groen kozijn boven de ingang, gebogen glazen fietsenstalling ernaast', style: { wall: 'render', roof: 'flat', arch: false, canopy: 'steel', clock: false } },
  Winschoten: { seen: true, note: 'groot gebouw uit 1868 in rode baksteen met crème gepleisterde rondbogen op pilasters, lange luifel van staal en glas op donkergroene gietijzeren kolommen met spanten, klok onder de luifel', style: { wall: 'brick', roof: 'gable', arch: true, canopy: 'cast', clock: true, lantern: true, pavilion: true } },
  'Groningen Noord': { seen: true, note: 'het perron ligt op een betonnen viaduct boven de weg: betonbalken, een blauwe bandbord, voetgangersdoorgang eronder; de perrondaken zijn twee lange smalle daken erop', style: { cast: false } },
};
