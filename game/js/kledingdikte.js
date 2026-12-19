// Dikte en pasvorm per kledingstuk (besluit eigenaar 19-12: "veel kleding lijkt heel erg dik, zelfs de dunne trui"). Puur.
// Twee gescheiden eigenschappen: `d` is de dikte van de stof (mm: hoe ver het oppervlak van het stuk van het lichaam ligt als het strak zit) en `fit` de pasvorm
// (hoeveel ruimte er om het lichaam zit: strak, normaal, ruim, oversized). De afstand tot het lichaam (de ease van kledingvolume.js) is dikte plus de ruimte van de pasvorm:
// een oversized hoodie ziet er ruim uit door zijn pasvorm, niet dik door zijn stof. Het lichaam is de basislaag (kledingvolume.js BODY_SHIFT).
export const FIT_MM = Object.freeze({ strak: 0, normaal: 5, ruim: 11, oversized: 40 });
// dikte-klassen (mm) die de test bewaakt: [min, max]
export const DIKTE_BANDEN = Object.freeze({
  tshirt: [2, 4], overhemd: [3, 5], dunneTrui: [5, 8], dikkeTrui: [9, 14], jas: [8, 12], winterjas: [18, 30], jeans: [3, 5], jogger: [4, 7], cargo: [5, 8], kortebroek: [3, 5], legging: [1, 2],
});
const T = (klasse, d, fit = 'normaal') => ({ klasse, d, fit });
export const DIKTE = Object.freeze({
  tshirt: T('tshirt', 3), clubshirt: T('tshirt', 3), supportershirt: T('tshirt', 3), bandshirt: T('tshirt', 3), lange_mouw: T('tshirt', 4), polo: T('tshirt', 4), wielershirt: T('tshirt', 2, 'strak'),
  overhemd: T('overhemd', 4), zomerhemd: T('overhemd', 3), blouse: T('overhemd', 3), dienstoverhemd: T('overhemd', 4), jurk: T('tshirt', 3),
  trui: T('dunneTrui', 7), visserstrui: T('dunneTrui', 8), hoodie: T('dikkeTrui', 11),
  jack: T('jas', 9), korte_jas: T('jas', 10), werkjack: T('jas', 10), uniformjas: T('jas', 10), colbert: T('jas', 9), zomerjas: T('jas', 8), trainingsjack: T('jas', 8),
  regenjas: T('jas', 12), koksjas: T('jas', 10), veiligheidsjas: T('jas', 12), ambulancejas: T('jas', 12), schipperjas: T('jas', 12),
  lange_jas: T('jas', 12, 'ruim'), brandweerjas: T('winterjas', 20, 'ruim'),
  opwarmhesje: T('jas', 8), dienstvest: T('jas', 9), hivisvest: T('jas', 8), overall: T('cargo', 7),
  jeans: T('jeans', 4), chino: T('jeans', 4), pantalon: T('jeans', 4), werkbroek: T('cargo', 7, 'ruim'), korte_broek: T('kortebroek', 4), bermuda: T('kortebroek', 5, 'ruim'),
  voetbalbroekje: T('kortebroek', 3, 'ruim'), trainingsbroek: T('jogger', 5), dienstbroek: T('jeans', 5), brandweerbroek: T('winterjas', 18, 'ruim'), wielerbroek: T('legging', 1.5, 'strak'),
});
// de afstand tot het lichaam in meters; null voor een stuk zonder dikte (schoenen, hoeden, tassen: eigen maat)
export const easeOf = (id) => { const x = DIKTE[id]; return x ? (x.d + FIT_MM[x.fit]) / 1000 : null; };
export const dikteOf = (id) => DIKTE[id] || null;
