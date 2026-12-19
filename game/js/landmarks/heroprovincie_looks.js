// Hero-landmarks provincie: wat het echte gebouw eruit ziet, als gegevens (docs/LANDMARKS-HERO-PROVINCIE.md, "Mapillary").
// Bron: straatbeeld van Mapillary-bijdragers (CC BY-SA 4.0), in de ontwikkeling bekeken en uitgeschreven; de beelden zelf staan nergens in de repo,
// alleen deze regels (kleur, vorm, ritme). Geen gezichten, kentekens, bedrijfsnamen of logo's: wat een bord zou zijn blijft leeg of krijgt een
// verzonnen naam. Per modelfamilie of per model-id; een model leest ze via P.look.
export const LOOKS = {
  // witte tanks met een koepeldak, ca. 36 m hoog, in een rij langs de Eemshavenweg (beeld van 2021, 500 m)
  tank: { roof: 'dome', shell: 0xe9e8e2, seam: 0xd6d5cd },
  // de visafslag: een lage baksteenhal (bruinrood) met een rij ronde, crèmekleurige schaaldaken, stalen buitentrap, grijze rolpoorten,
  // en ernaast een paviljoen met puntgevels in groen, geel, rood en blauw
  visafslag: { wall: 0x8c5a46, roof: 0xe8e2cf, scallops: true },
  // gemaal Rozema: een hoge, oranjerode baksteendoos met een laag dak met stalen rand en een rij ramen hoog onder de dakrand
  'gemaal-gemaal-rozema': { brick: 0xb4472f, pitch: 0.16, roofColor: 0xa83a28 },
  // de suikersilo's van Hoogkerk: lichtgrijs beton met een donkerder voet
  silo: { shell: 0xcdcbc3, base: 0x9a968a },
};
// the sources, as the log keeps them (image ids stay outside git in data/cache/mapillary-hero/log.json)
export const LOOK_BRON = 'Mapillary-bijdragers, CC BY-SA 4.0';
