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
  // een woonhuis, havenhuis of sluiswachtershuis: rode baksteen, zadeldak met pannen en een schoorsteen
  huis: { house: true, brick: 0xa5523a, pitch: 0.42, roofColor: 0x8f3f2c },
  // de suikersilo's van Hoogkerk: lichtgrijs beton met een donkerder voet
  silo: { shell: 0xcdcbc3, base: 0x9a968a },
  // de havenloodsen van Lauwersoog: lichtblauw-groene geprofileerde beplating, witte sectionaalpoort met een glasband, witte dakrand (beeld van 2021)
  'hall-lauwersoog-*': { clad: 0x8fb0b8, rib: 0xe6ece8 },
  // Hoogkerk: bleke witgrijze industriebouw met stalen leidingbruggen langs de weg (beeld van 2020, 100 m)
  'hall-hoogkerk-*': { clad: 0xd2d3cd, rib: 0xbfc2bd },
};
// the look of a model: the family's, then the model's own, then a pattern ('hall-lauwersoog-*' matches every id with that start)
export function lookFor(id, fam) {
  const out = { ...(LOOKS[fam] || {}), ...(LOOKS[id] || {}) };
  for (const k of Object.keys(LOOKS)) if (k.endsWith('*') && id.startsWith(k.slice(0, -1))) Object.assign(out, LOOKS[k]);
  return out;
}
// the sources, as the log keeps them (image ids stay outside git in data/cache/mapillary-hero/log.json)
export const LOOK_BRON = 'Mapillary-bijdragers, CC BY-SA 4.0';
