// Kleding met meer detail (#1151): de nieuwe stukken, looks en rolpools als pure data, zonder imports (clothingdata.js leest dit bestand).
// Spec: .specs-fire/standards/wereld.md; ontwerp en galerij: docs/KLEDING-DETAIL-19-12.md en docs/kleding-galerij.html.
//
// Geen echte merken, clubs of korpsnamen (constitutie 2): de club is De Stadjers, het uniform van de agent is een algemeen Nederlands
// politie-uiterlijk (donkerblauw, lichtblauw zomeroverhemd, lichte reflectieband, het woord POLITIE in blokletters) zonder het embleem of de
// lettertypes van het korps. Alleen zomerkleding (constitutie 3).
//
// Alles komt achter de bestaande catalogus (append-only): de outfit-code verandert niet voor wat er was, en een stuk telt in de code vier tekens
// zoals elk ander stuk. Er komt dus geen byte bij per speler: wat een medespeler aan heeft zie je aan dezelfde outfitcode (clothing.js).
const R = (s) => s.split(' ');

// [id, slot, soort, naam, basisprijs, zeldzaamheid, afdelingen, kleuren, omschrijving, npc]
export const OUTFIT_ITEMS = [
  // politie (algemeen Nederlands uiterlijk): voor de speler een verkleedset; een nepuniform heeft gevolgen (outfitreact.js)
  ['dienstoverhemd', 'top', 'tee', 'Dienstoverhemd (verkleedset)', 24, 'b', R('feest werk'), R('lichtblauw wit'), 'Lichtblauw met korte mouwen en schouderklepjes. Een verkleedpak, geen legitimatie'],
  ['dienstvest', 'outer', 'bib', 'Dienstvest (verkleedset)', 38, 'z', R('feest'), R('marine zwart'), 'Met een brede reflecterende borstband, een zak en een riem met radio. Echt lijkt het niet. De straat denkt daar het zijne van'],
  ['dienstbroek', 'bottom', 'trousers', 'Dienstbroek', 30, 'b', R('feest werk'), R('zwart marine'), 'Donker en stevig, met zakken aan de zij'],
  ['dienstpet', 'hat', 'polhat', 'Dienstpet (verkleedset)', 22, 'b', R('feest'), R('marine zwart'), 'Met een lichte band en een klein embleem'],
  // supporter van de verzonnen club De Stadjers
  ['supportershirt', 'top', 'tee', 'Supportershirt "De Stadjers"', 36, 'b', R('sport feest'), R('groenwit'), 'Groen-wit verticaal gestreept, met het wapen van De Stadjers op de borst. Zonder sponsor, dus zonder smoes'],
  ['supportersmuts', 'hat', 'beanie', 'Supportersmuts', 14, 'g', R('sport feest'), R('groenwit'), 'Dun katoen met een witte bol. Voor de tribune, ook als het warm is'],
  ['clubvlag', 'back', 'shoulder', 'Clubvlag op stok', 16, 'b', R('sport feest'), R('groenwit'), 'Een groen-witte vlag op een stok. Wie hem draagt, wil gezien worden'],
  // hulpdiensten
  ['brandweerjas', 'outer', 'jacket', 'Brandweerjas', 58, 'b', R('werk'), R('felrood zwart'), 'Stevig, met reflecterende banden om de buik en de mouwen'],
  ['brandweerhelm', 'hat', 'cap', 'Brandweerhelm', 30, 'b', R('werk'), R('felrood wit geel'), 'Met een kam over de kruin en een nekflap'],
  ['brandweerbroek', 'bottom', 'trousers', 'Brandweerbroek', 34, 'b', R('werk'), R('zwart marine'), 'Met brede zakken en een reflecterende streep'],
  ['ambulancejas', 'outer', 'jacket', 'Ambulancejas', 46, 'b', R('werk'), R('geel marine'), 'Opvallend, met reflecterende banden en een algemeen hulpkruis op de rug'],
  ['hivisvest', 'outer', 'bib', 'Veiligheidshesje', 10, 'g', R('werk'), R('geel oranje'), 'Reflecterende banden over de schouders en om het middel. Gezien worden is hier het werk'],
  // beroepen
  ['operatorpet', 'hat', 'cap', 'Chauffeurspet', 16, 'g', R('werk'), R('marine zwart'), 'Een pet met een gele band, voor wie de bus het dorp in rijdt'],
  ['overall', 'outer', 'bib', 'Overall', 40, 'g', R('werk buiten'), R('blauw marine olijf'), 'Met borstzak en bretels, dicht met knopen. De zak is groter dan je plan'],
  ['schipperjas', 'outer', 'raincoat', 'Schipperjas', 44, 'g', R('buiten werk'), R('geel mosterd'), 'Een gele regenjas met een hoge kraag en knopen. Het regent ook in de zomer'],
  ['zuidwester', 'hat', 'cap', 'Zuidwester', 20, 'g', R('buiten'), R('geel mosterd'), 'Met een brede nekflap tegen de bui'],
  ['horecaschort', 'outer', 'bib', 'Horecaschort', 20, 'g', R('werk'), R('zwart wit marine'), 'Met een bandje om het middel en een zak voor het bonnenboekje'],
  ['bouwhelm', 'hat', 'cap', 'Bouwhelm', 16, 'g', R('werk'), R('geel wit oranje'), 'Een kam over de kruin. Geen helm, geen kraan'],
  ['zonnehoed', 'hat', 'flatcap', 'Zonnehoed', 20, 'g', R('strand buiten'), R('creme zand geel'), 'Met een brede rand. Voor wie de stad bekijkt in plaats van de straat'],
  ['cameratas', 'back', 'shoulder', 'Cameratas met toestel', 34, 'b', R('strand buiten'), R('zwart marine'), 'Er hangt een fototoestel aan, dus je hoeft niet te vragen wat je ziet'],
  // sport en feest
  ['wielershirt', 'top', 'tee', 'Wielershirt', 40, 'b', R('sport'), R('rood geel blauw zwart wit'), 'Met korte rits en drie zakken op de rug. Strak, zoals een peloton het wil'],
  ['wielerbroek', 'bottom', 'shorts', 'Wielerbroek', 32, 'g', R('sport'), R('zwart marine'), 'Kort en strak, met een zachte zitting'],
  ['fietshelm', 'hat', 'cap', 'Fietshelm', 30, 'g', R('sport'), R('wit geel rood zwart'), 'Met gleufjes voor de lucht en een band onder de kin'],
  ['bandshirt', 'top', 'tee', 'Bandshirt', 24, 'g', R('feest straat'), R('zwart antraciet bordeaux marine'), 'Met de print van een verzonnen band van het Noorden. Je hoeft ze niet te kennen om mee te zingen'],
];

// De looks voor de kast en de winkel: een hele look dragen is een uitspraak (outfitreact.js), en telt als vermomming (disguise.js).
export const OUTFIT_LOOKS = [
  { id: 'agent', label: 'Agent (verkleed)', desc: 'Lichtblauw overhemd met donker vest, en een pet. De politie vindt er het hare van', pieces: ['dienstoverhemd.lichtblauw', 'dienstvest.marine', 'dienstbroek.zwart', 'dienstpet.marine', 'veiligheidsschoen.schoenzwart', 'horloge.zwart'] },
  { id: 'supporter', label: 'Stadjers-supporter', desc: 'Groen-wit gestreept shirt met het wapen, muts, sjaal en vlag', pieces: ['supportershirt.groenwit', 'jeans.nachtblauw', 'supportersmuts.groenwit', 'stadssjaal.groenwit', 'clubvlag.groenwit', 'gympen.wit'] },
  { id: 'brandweer', label: 'Brandweer', desc: 'Rode jas met reflectie, helm en werkhandschoenen', pieces: ['brandweerjas.felrood', 'tshirt.zwart', 'brandweerbroek.zwart', 'brandweerhelm.felrood', 'veiligheidsschoen.schoenzwart', 'werkhandschoen.grijs'] },
  { id: 'ambulance', label: 'Ambulance', desc: 'Geel met reflectie, donkere broek en stevige schoenen', pieces: ['polo.marine', 'ambulancejas.geel', 'werkbroek.marine', 'veiligheidsschoen.schoenzwart'] },
  { id: 'gemeente', label: 'Gemeentewerk', desc: 'Oranje hesje, werkbroek en handschoenen: de stad blijft schoon', pieces: ['tshirt.grijs', 'hivisvest.oranje', 'werkbroek.marine', 'veiligheidsschoen.schoenzwart', 'werkhandschoen.oranje'] },
  { id: 'bouwvakker', label: 'Bouwvakker', desc: 'Geel hesje en helm, met werkhandschoenen', pieces: ['tshirt.wit', 'hivisvest.geel', 'werkbroek.olijf', 'veiligheidsschoen.donkerbruin', 'bouwhelm.geel', 'werkhandschoen.mosterd'] },
  { id: 'schipper', label: 'Schipper', desc: 'Gele regenjas en zuidwester, klaar voor het Reitdiep', pieces: ['schipperjas.geel', 'werkbroek.marine', 'laarzen.donkerbruin', 'zuidwester.geel'] },
  { id: 'loonwerker', label: 'Loonwerker', desc: 'Overall en platte pet, op laarzen', pieces: ['zomerhemd.zand', 'overall.blauw', 'werkbroek.olijf', 'laarzen.donkerbruin', 'platpet.kaki', 'werkhandschoen.mosterd'] },
  { id: 'horeca', label: 'Horeca', desc: 'Wit overhemd en een zwarte schort met zak', pieces: ['overhemd.wit', 'horecaschort.zwart', 'pantalon.zwart', 'nette_schoenen.schoenzwart'] },
  { id: 'toerist', label: 'Toerist', desc: 'Zonnehoed en cameratas, op wandelschoenen', pieces: ['blouse.turquoise', 'bermuda.kaki', 'zonnehoed.creme', 'zonnebril.zwart', 'cameratas.zwart', 'wandelschoen.kaki'] },
  { id: 'wielrenner', label: 'Wielrenner', desc: 'Geel shirt met rits, helm en handschoenen', pieces: ['wielershirt.geel', 'wielerbroek.zwart', 'fietshelm.wit', 'fietshandschoen.zwart', 'hardloopschoen.schoenzwart'] },
  { id: 'festivalband', label: 'Bandshirt', desc: 'Zwart bandshirt, korte broek en het bandje van het festival', pieces: ['bandshirt.zwart', 'korte_broek.marine', 'polsbandje.rood', 'gympen.ecru', 'zonnebril.zwart'] },
  { id: 'student', label: 'Student', desc: 'Hoodie, rugzak en gympen, onderweg naar college of de fiets', pieces: ['hoodie.bordeaux', 'jeans.jeans', 'rugzak.zwart', 'gympen.wit'] },
  { id: 'zomerdag', label: 'Zomerdag', desc: 'Geel shirt, korte broek, zonnebril en pet: het is weer zomer in Grunn', pieces: ['tshirt.geel', 'korte_broek.kaki', 'zonnebril.zwart', 'gympen.wit', 'pet.wit'] },
];

// Nieuwe soorten in het model (clothingdata.js KIND_LOOK): de pet van de agent gebruikt de bestaande politiepet van het model.
export const OUTFIT_KIND_LOOK = { polhat: { hat: 'cap' } };   // de dienstpet (verkleedset) is in het eigen model een pet met klep: de politiepet van het model past niet bij elk kapsel (kleding_clipping_test)

// Rolpools (zie clothingdata.js ROLE_POOLS): [stuk, gewicht, kleuren (leeg = alle kleuren van het stuk)]. Een rol met vaste kleuren noemt ze hier,
// zodat een agent altijd lichtblauw en donkerblauw draagt en nooit in een willekeurige stemming.
export const OUTFIT_POOLS = {
  politie: {
    top: [['dienstoverhemd', 100, ['lichtblauw']]],
    outer: [['dienstvest', 100, ['marine']]],
    bottom: [['dienstbroek', 100, ['zwart']]],
    shoes: [['veiligheidsschoen', 100, ['schoenzwart']]],
    hat: [['dienstpet', 70, ['marine']], [null, 30]],
    wrist: [[null, 40], ['horloge', 60, ['zwart']]],
  },
  // Altijd zomer: korte mouwen, korte broek of jeans, pet of muts, zonnebril, sjaal of vlag. Twaalf vaste sets (gewicht, stukken): zo ziet niet elke supporter er hetzelfde uit
  // en blijft de menigte groen-wit. Een set is één geheel (npcOutfit kiest een set uit het zaad), geen losse keuze per slot.
  supporter: {
    sets: [
      [26, ['supportershirt.groenwit', 'jeans.nachtblauw', 'supportersmuts.groenwit', 'stadssjaal.groenwit', 'gympen.wit']],
      [12, ['supportershirt.groenwit', 'korte_broek.marine', 'pet.groen', 'zonnebril.zwart', 'gympen.wit']],
      [8, ['supportershirt.groenwit', 'jeans.wit', 'stadssjaal.groenwit', 'clubvlag.groenwit', 'gympen.ecru']],
      [8, ['supportershirt.groenwit', 'bermuda.creme', 'nekdoek.wit', 'gympen.wit']],
      [8, ['clubshirt.groen', 'jeans.nachtblauw', 'stadssjaal.groenwit', 'gympen.wit']],
      [6, ['clubshirt.wit', 'korte_broek.bos', 'pet.groen', 'gympen.wit']],
      [8, ['tshirt.groen', 'jeans.wit', 'nekdoek.wit', 'zonnebril.zwart', 'gympen.ecru']],
      [6, ['tshirt.wit', 'korte_broek.marine', 'supportersmuts.groenwit', 'gympen.wit']],
      [4, ['polo.bos', 'jeans.antraciet', 'stadssjaal.groenwit', 'gympen.wit']],
      [5, ['tshirt.groen', 'opwarmhesje.wit', 'jeans.nachtblauw', 'pet.wit', 'gympen.wit']],
      [4, ['tshirt.wit', 'trainingsjack.groen', 'trainingsbroek.wit', 'pet.groen', 'gympen.wit']],
      [5, ['hoodie.bos', 'jeans.nachtblauw', 'supportersmuts.groenwit', 'stadssjaal.groenwit', 'gympen.wit']],
    ],
  },
  brandweer: {
    top: [['tshirt', 100, ['zwart', 'grijs']]],
    outer: [['brandweerjas', 100, ['felrood']]],
    bottom: [['brandweerbroek', 100, ['zwart']]],
    shoes: [['veiligheidsschoen', 100, ['schoenzwart']]],
    hat: [['brandweerhelm', 80, ['felrood']], [null, 20]],
    hands: [[null, 40], ['werkhandschoen', 60, ['grijs']]],
  },
  ambulancedienst: {
    top: [['polo', 100, ['marine']]],
    outer: [['ambulancejas', 100, ['geel']]],
    bottom: [['werkbroek', 100, ['marine']]],
    shoes: [['veiligheidsschoen', 100, ['schoenzwart']]],
  },
  gemeentewerker: {
    top: [['tshirt', 100, ['grijs', 'zwart']]],
    outer: [['hivisvest', 100, ['oranje']]],
    bottom: [['werkbroek', 100, ['marine']]],
    shoes: [['veiligheidsschoen', 100, ['schoenzwart']]],
    hands: [[null, 30], ['werkhandschoen', 70, ['oranje']]],
  },
  buschauffeur: {
    top: [['overhemd', 100, ['wit', 'lichtblauw']]],
    outer: [['uniformjas', 100, ['marine']]],
    bottom: [['pantalon', 100, ['zwart']]],
    shoes: [['nette_schoenen', 100, ['schoenzwart']]],
    hat: [['operatorpet', 60, ['marine']], [null, 40]],
  },
  schipper: {
    top: [['visserstrui', 100, ['marine']]],
    outer: [['schipperjas', 100, ['geel']]],
    bottom: [['werkbroek', 100, ['marine']]],
    shoes: [['laarzen', 100, ['donkerbruin']]],
    hat: [['zuidwester', 70, ['geel']], [null, 30]],
  },
  horecamedewerker: {
    top: [['overhemd', 100, ['wit']]],
    outer: [['horecaschort', 100, ['zwart']]],
    bottom: [['pantalon', 100, ['zwart']]],
    shoes: [['nette_schoenen', 100, ['schoenzwart']]],
  },
  marktkoopman: {
    top: [['schort', 100, ['wit', 'creme']]],
    outer: [['koksjas', 40, ['wit']], [null, 60]],
    bottom: [['werkbroek', 70, ['grijs']], ['chino', 30]],
    shoes: [['gympen', 60], ['veiligheidsschoen', 40]],
    hat: [[null, 60], ['pet', 40, ['wit']]],
  },
  wielrenner: {
    top: [['wielershirt', 100]],
    bottom: [['wielerbroek', 100, ['zwart']]],
    shoes: [['hardloopschoen', 100, ['schoenzwart']]],
    hands: [['fietshandschoen', 100, ['zwart']]],
    hat: [['fietshelm', 100]],
  },
  festivalganger: {
    top: [['bandshirt', 70], ['tshirt', 30]],
    outer: [[null, 100]],
    bottom: [['korte_broek', 70, ['marine', 'bos']], ['jeans', 30]],
    shoes: [['gympen', 100]],
    wrist: [['polsbandje', 80], [null, 20]],
    glasses: [[null, 50], ['zonnebril', 50]],
  },
  loonwerker: {
    top: [['zomerhemd', 60, ['zand', 'olijf']], ['tshirt', 40, ['wit', 'grijs']]],
    outer: [['overall', 100, ['blauw', 'olijf']]],
    bottom: [['werkbroek', 100]],
    shoes: [['laarzen', 100, ['donkerbruin']]],
    hat: [['platpet', 60, ['kaki', 'bruin']], [null, 40]],
    hands: [[null, 40], ['werkhandschoen', 60, ['mosterd']]],
  },
};
