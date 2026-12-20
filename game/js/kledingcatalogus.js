// Kleding als data (#1151, blok B): badkleding, schoenen met en zonder hak, de studenten-, bejaarden- en sportsets, parodiemerken en het advies per leeftijd.
// Pure data zonder imports (clothingdata.js, volumedefs.js en outfitdetail.js lezen dit bestand). Alles hergebruikt de bestaande bouwers: een stuk is een rij
// (id, slot, soort, naam, prijs, zeldzaamheid, afdelingen, kleuren, omschrijving), een volumedefinitie (kledingvolume.js: torso, broek, rok, schoen, hoed, tas, ...)
// en meta: cat ('heren' | 'dames' | 'uni', alleen om te sorteren: alle kleding past op elk lichaam), a = advies [student, volwassen, bejaard] (0 tot 1: de kans
// voor NPC's, geen filter; de speler, Tammo en Tessa kiezen alles), stof (patroonvak uit de atlas), logo/slogan (parodiemerk), prop (voorwerp in de hand).
// Alles is verzonnen: geen echte merken, logo's of kroegen (constitutie 2). Bron van de silhouetten en lagen van de studenten- en bejaardensets: de referentiebeelden
// van de eigenaar (docs/KLEDING-STUDENTEN.md); er staan geen gezichten, personen of foto's in de repo. Alleen zomer: dikke kleding is dun, gebreid of een dunne jas.
const R = (s) => s.split(' ');
// vaste kleding-details (ronde 5): zakken op de heup en op de borst als reliëf op de romp (kledingvolume.js torso, p.pockets: box = [onder, boven, t0, t1])
const POCKET_SIDE = [{ box: [-0.02, 0.1, 1.2, 1.7], rows: 1 }, { box: [-0.02, 0.1, -1.7, -1.2], rows: 1 }];
const POCKET_CHEST_L = [{ box: [0.55, 0.65, 0.55, 0.85], rows: 1 }];   // één borstzak links, zoals een linnen overhemd

// nieuwe kleuren, achteraan het palet (append-only: de outfit-code gebruikt de volgorde)
export const CAT_PALETTE = {
  koraal: ['Koraal', 0xe0735a], lila: ['Lila', 0xa68bc4], lavendel: ['Lavendel', 0xb9a9d6], perzik: ['Perzik', 0xe9b49a], petrol: ['Petrol', 0x1f5f66],
  terracotta: ['Terracotta', 0xb5583a], goud: ['Goud', 0xc9a24a], zilver: ['Zilver', 0xb8bcc2], camel: ['Camel', 0xa9814f], taupe: ['Taupe', 0x8c7b6e],
  lichtjeans: ['Lichte jeans', 0x8aa4c4],
};

const NEU = 'wit zwart grijs lichtgrijs antraciet creme marine', ZOM = 'wit zwart marine lichtblauw mint roze geel koraal lavendel olijf zand', PAS = 'roze lavendel mint perzik lichtblauw creme geel lila';
const SCHOEN = 'schoenzwart wit donkerbruin cognac creme grijs marine';

// [id, slot, soort, naam, prijs, zeldzaamheid, afdelingen, kleuren, omschrijving, volume, meta]
export const CAT_ROWS = [];
const A = (id, slot, kind, naam, prijs, prof, kleuren, desc, vol, meta = {}) => CAT_ROWS.push([id, slot, kind, naam, Math.max(8, prijs), meta.rar || 'g', R(prof), R(kleuren), desc, vol, { cat: 'uni', a: [0.3, 0.3, 0.1], ...meta }]);
const H = (c, a, o = {}) => ({ cat: c, a, ...o });

// ------------------------------------------------------------------------------------------------ 1. badkleding (context: water, strand, bad)
const TOPSHORT = { sleeve: 'geen', collar: 'geen', ease: 0.006, hemBand: false };
A('zwembroek_boxer', 'bottom', 'shorts', 'Zwembroek (boxer)', 14, 'strand', 'marine blauw turquoise felrood zwart oranje geel mint', 'Kort en strak, voor de Paterswoldsemeer en de plas', ['broek', { wide: 'skinny', len: 'kort', belt: false, waist: 0.14, ease: 0.008 }], H('heren', [0.5, 0.45, 0.2]));
A('zwembroek_board', 'bottom', 'shorts', 'Zwembroek (boardshort)', 18, 'strand', 'marine turquoise groen oranje zwart felrood', 'Tot over de knie, met een trekkoord. Droogt sneller dan het gesprek', ['broek', { wide: 'wijd', len: 'knie', belt: false, waist: 0.14 }], H('heren', [0.55, 0.4, 0.05]));
A('badpak', 'bottom', 'shorts', 'Badpak', 24, 'strand', 'zwart marine felrood turquoise knalroze geel wit', 'Een stuk, van borst tot heup. Voor baantjes en voor de zon', ['broek', { wide: 'skinny', len: 0.15, belt: false, waist: 0.12, ease: 0.006, brief: true, cut: 0.09 }, ['torso', { ...TOPSHORT, hem: 0.0, collar: 'rond' }]], H('dames', [0.4, 0.4, 0.2]));
A('bikinitop_bandeau', 'top', 'tee', 'Bikinitop (bandeau)', 14, 'strand', 'zwart wit koraal turquoise knalroze geel lavendel', 'Een band om de borst, zonder bandjes', ['torso', { bikini: 'bandeau' }], H('dames', [0.6, 0.45, 0.02]));
A('bikinitop_triangel', 'top', 'tee', 'Bikinitop (triangel)', 14, 'strand', 'zwart wit koraal turquoise knalroze geel lavendel', 'Driehoekjes met strikjes. De zon doet de rest', ['torso', { bikini: 'triangel' }], H('dames', [0.6, 0.45, 0.02]));
A('bikinitop_sport', 'top', 'tee', 'Bikinitop (sport)', 18, 'strand sport', 'zwart marine turquoise koraal wit', 'Steviger, met brede bandjes. Voor het volleybal op het strand', ['torso', { bikini: 'sport' }], H('dames', [0.5, 0.4, 0.02]));
A('bikinibroekje', 'bottom', 'shorts', 'Bikinibroekje', 12, 'strand', 'zwart wit koraal turquoise knalroze geel lavendel', 'Klein, laag op de heup', ['broek', { wide: 'skinny', len: 0.15, belt: false, waist: 0.08, ease: 0.006, brief: true, cut: 0.075 }], H('dames', [0.6, 0.45, 0.02]));
A('bikinibroekje_hoog', 'bottom', 'shorts', 'Bikinibroekje (hoge taille)', 14, 'strand', 'zwart wit koraal turquoise knalroze geel lavendel', 'Tot boven het middel, een tikje retro', ['broek', { wide: 'skinny', len: 0.15, belt: false, waist: 0.22, ease: 0.006, brief: true, cut: 0.105 }], H('dames', [0.5, 0.5, 0.1]));
// ondergoed (ook als onderlaag onder kleding gedragen: geen suggestieve snit, gewoon katoen)
A('boxershort', 'bottom', 'shorts', 'Boxershort', 12, 'straat sport', 'wit zwart marine grijs lichtblauw felrood', 'Katoen met een brede elastieken band', ['broek', { wide: 'skinny', len: 0.3, belt: false, waist: 0.1, ease: 0.006, hemBand: true, brief: true }], H('heren', [0.5, 0.5, 0.5]));
A('slip', 'bottom', 'shorts', 'Slip', 10, 'straat sport', 'wit zwart marine grijs lichtblauw', 'Een gewone katoenen slip', ['broek', { wide: 'skinny', len: 0.15, belt: false, waist: 0.1, ease: 0.006, brief: true, cut: 0.05 }], H('uni', [0.4, 0.5, 0.5]));
A('hipster', 'bottom', 'shorts', 'Hipster', 12, 'straat sport', 'wit zwart marine roze lavendel creme', 'Een lage taille en een ruimere pijp', ['broek', { wide: 'skinny', len: 0.2, belt: false, waist: 0.08, ease: 0.006, brief: true, cut: 0.02 }], H('dames', [0.5, 0.5, 0.4]));
A('bh_katoen', 'top', 'tee', 'Katoenen bh', 14, 'straat sport', 'wit zwart creme roze lavendel', 'Zachte kopjes en brede bandjes', ['torso', { bikini: 'sport', top: 0.7 }], H('dames', [0.5, 0.5, 0.5]));
A('bandeau_top', 'top', 'tee', 'Bandeautopje', 12, 'straat sport', 'wit zwart creme roze lavendel', 'Een brede elastieken band', ['torso', { bikini: 'bandeau', top: 0.7 }], H('dames', [0.4, 0.4, 0.2]));
A('zwembril', 'glasses', 'shades', 'Zwembril', 12, 'strand sport', 'zwart marine turquoise', 'Strak om de ogen, voor chloor en kroos', ['bril', { shades: true }], H('uni', [0.3, 0.3, 0.05]));
A('handdoek', 'neck', 'scarf', 'Handdoek over de schouder', 10, 'strand', 'wit turquoise knalroze geel marine', 'Over de schouder, voor als je uit het water komt', ['sjaal', { kind: 'strand', stripe: 0xe8e6e0, stripes: 3 }], H('uni', [0.4, 0.4, 0.2]));
A('teenslippers', 'shoes', 'sneaker', 'Teenslippers', 8, 'strand straat', 'zwart wit turquoise knalroze geel marine koraal', 'Plof, plof. Het geluid van de zomer', ['schoen', { type: 'sneaker', soleH: 0.012, open: [[0.5, 0.62], [0.82, 0.95]] }], H('uni', [0.6, 0.45, 0.1]));

// ------------------------------------------------------------------------------------------------ 2. schoenen
const FL = (id, naam, prijs, kleuren, desc, def, meta) => A(id, 'shoes', def.type === 'boot' ? 'boot' : def.type === 'leather' ? 'leather' : 'sneaker', naam, prijs, 'straat strand sport chic', kleuren, desc, ['schoen', def], meta);
FL('sportsandaal', 'Sportsandalen (klittenband)', 28, 'zwart marine olijf grijs mint', 'Drie banden met klittenband. Altijd klaar voor de volgende wandeling', { type: 'sneaker', soleH: 0.024, open: [[0.2, 0.34], [0.5, 0.64], [0.78, 0.9]] }, H('uni', [0.3, 0.5, 0.45]));
FL('slides', 'Slides', 14, 'zwart wit marine knalroze lavendel groen', 'Eén brede band en klaar. Aan het zwembad en bij de deur', { type: 'sneaker', soleH: 0.02, open: [[0.5, 0.92]] }, H('uni', [0.7, 0.4, 0.1]));
FL('pantoffels', 'Pantoffels', 16, 'grijs marine bordeaux creme', 'Zacht, voor thuis en voor de bakker op de hoek', { type: 'leather', soleH: 0.008, heel: 0 }, H('uni', [0.3, 0.4, 0.8]));
FL('gladiatorsandaal', 'Gladiatorsandalen', 30, 'cognac donkerbruin zwart creme goud', 'Banden tot over de wreef. Voor wie alles uit de kast haalt', { type: 'sneaker', soleH: 0.012, open: [[0.1, 0.18], [0.3, 0.38], [0.5, 0.58], [0.7, 0.78], [0.9, 1]] }, H('dames', [0.45, 0.4, 0.05]));
FL('ribbelsandaal', 'Ribbelsandalen', 24, 'wit zwart creme lavendel mint zand', 'Dikke ribbelzool, twee brede banden', { type: 'sneaker', soleH: 0.034, open: [[0.3, 0.5], [0.62, 0.9]] }, H('uni', [0.6, 0.4, 0.1]));
FL('espadrilles', 'Espadrilles', 26, 'creme marine felrood zand wit zwart', 'Touwzool en katoen. Voor het terras en de veerboot', { type: 'leather', soleH: 0.03, sole: 0xc9a86a, heel: 0 }, H('uni', [0.4, 0.5, 0.3]));
FL('jelly_sandalen', 'Jelly sandals', 14, 'roze lavendel mint perzik lichtblauw geel', 'Doorzichtig lijkt het, glanzend is het zeker', { type: 'sneaker', soleH: 0.014, open: [[0.2, 0.45], [0.6, 0.95]] }, H('dames', [0.5, 0.2, 0.02]));
FL('klompjes', 'Klompjes met gaatjes', 22, 'geel cognac wit knalroze turquoise', 'Een Nederlandse knipoog: een klomp met gaatjes, ook voor de modder', { type: 'leather', soleH: 0.03, sole: 0xb8905a, heel: 0 }, H('uni', [0.4, 0.4, 0.3]));
FL('mules', 'Mules', 30, 'zwart cognac creme goud wit', 'Open aan de hiel. Geen veters, geen gedoe', { type: 'leather', soleH: 0.014, open: [[0.42, 1]] }, H('dames', [0.5, 0.5, 0.2]));
FL('loafers', 'Loafers', 48, SCHOEN, 'Instappers met een kwastje of een bandje. Netjes zonder moeite', { type: 'leather', heel: 0.012, soleH: 0.012 }, H('uni', [0.6, 0.6, 0.5]));
FL('canvas_sneakers', 'Canvas sneakers', 32, 'wit zwart marine felrood olijf geel', 'Doek en rubber. Gaat mee tot de zool het begeeft', { type: 'sneaker', soleH: 0.018 }, H('uni', [0.8, 0.5, 0.1]));
FL('tennisschoenen', 'Tennisschoenen', 36, 'wit creme lichtgrijs', 'Wit, schoon en klaar voor een dubbelspel', { type: 'sneaker', soleH: 0.02 }, H('uni', [0.4, 0.5, 0.35]));
FL('retro_sneakers', 'Retro-sneakers', 44, 'creme wit marine groen oranje', 'Een gebroken zool en een jaren-tachtigkleur', { type: 'sneaker', soleH: 0.026, sole: 0xe3ddd0 }, H('uni', [0.7, 0.4, 0.1]));
FL('bootschoenen', 'Bootschoenen', 52, 'cognac donkerbruin marine', 'Leer met veters rondom. Voor de brug en het dek', { type: 'leather', heel: 0.01, soleH: 0.014, sole: 0xd8d4cc }, H('uni', [0.3, 0.6, 0.5]));
FL('mesh_veterschoenen', 'Mesh veterschoenen', 40, 'grijs zwart oranje mint lavendel', 'Luchtig gaas, voor wie lang op pad is', { type: 'sneaker', soleH: 0.026 }, H('uni', [0.6, 0.5, 0.2]));
FL('ballerinas', "Ballerina's", 26, 'zwart wit roze creme goud', 'Plat en dun, en toch netjes', { type: 'leather', soleH: 0.006, heel: 0 }, H('dames', [0.5, 0.5, 0.4]));
FL('mary_janes', 'Mary janes', 32, 'zwart wit bordeaux marine', 'Met een bandje over de wreef', { type: 'leather', soleH: 0.012, heel: 0.006 }, H('dames', [0.5, 0.4, 0.2]));
FL('dad_sneakers', 'Chunky dad sneakers', 56, 'wit grijs creme marine', 'Dik en wit, ruim van zool. De zool kan een gesprek aan', { type: 'sneaker', soleH: 0.044, sole: 0xf0ede6 }, H('uni', [0.65, 0.45, 0.15]));
FL('plateau_sneakers', 'Platform sneakers', 50, 'wit zwart roze lavendel', 'Drie centimeter extra, zonder dat iemand het hoeft te merken', { type: 'sneaker', soleH: 0.03, plat: 3, hak: 3 }, H('dames', [0.6, 0.3, 0.02]));
FL('hightops', 'Hi-tops', 46, 'wit zwart rood marine geel', 'Hoog om de enkel, laag in de prijs', { type: 'boot', shaft: 0.07, soleH: 0.02, sole: 0xe8e6e0 }, H('uni', [0.7, 0.35, 0.05]));
FL('comfortschoenen', 'Comfortschoenen', 54, 'wit creme grijs schoenzwart', 'Breed en zacht, toch stevig. Voor de boodschappen en de hele dag', { type: 'leather', soleH: 0.022, heel: 0.01, sole: 0xe8e6e0 }, H('uni', [0.05, 0.3, 0.9]));
FL('witte_instappers', 'Witte instappers', 42, 'wit creme', 'Wit en licht, altijd schoon', { type: 'leather', heel: 0.01, soleH: 0.012 }, H('uni', [0.1, 0.35, 0.7]));
FL('slipons', 'Slip-ons', 30, 'wit zwart marine creme', 'Zonder veters: snel erin, snel eruit', { type: 'sneaker', soleH: 0.016 }, H('uni', [0.7, 0.4, 0.15]));
// met hakken: hakhoogte in cm (0/2/4/6/9/12), de schil buigt om de bal; dichte schoenen hebben een gesloten afgeronde neus
export const HAK_CM = [0, 2, 4, 6, 9, 12];
const HK = (fam, naam, prijs, kleuren, desc, hoogtes, def, meta = {}) => { for (const h of hoogtes) A(`${fam}_h${h}`, 'shoes', def.type === 'boot' ? 'boot' : 'leather', `${naam} (${h} cm)`, prijs + h * 2, 'chic feest', kleuren, desc, ['schoen', { soleH: 0.01, ...def, hak: h, ...(def.wedge ? {} : def.stiletto || h >= 9 ? { stiletto: h >= 9 } : {}), ...(def.block ? { stiletto: false } : {}) }], H('dames', [0.5 - h * 0.01, 0.4, 0.05 + (h <= 4 ? 0.2 : 0)], { hak: h, ...meta })); };
const HKL = 'schoenzwart cognac bordeaux creme felrood roze wit marine';
HK('pumps', 'Pumps', 46, HKL, 'Klassiek, met een gesloten neus', [2, 4, 6, 9, 12], { type: 'leather' });
HK('slingback', 'Slingbacks', 44, HKL, 'Open om de hiel, met een bandje', [2, 4, 6, 9], { type: 'leather', open: [[0.4, 1]] });
HK('blokhaksandaal', 'Sandalen met blokhak', 42, 'cognac creme wit zwart roze', 'Een brede hak die niet wiebelt', [4, 6, 9], { type: 'leather', open: [[0.25, 0.4], [0.55, 1]] });
HK('naaldhaksandaal', 'Sandalen met naaldhak', 52, 'zwart goud zilver creme felrood', 'Dunne hak en dunne bandjes, voor een lange avond', [9, 12], { type: 'leather', open: [[0.3, 0.38], [0.6, 1]], stiletto: true });
HK('plateau', 'Plateauschoenen', 56, 'zwart creme roze lavendel', 'Een zool van drie centimeter en een hak erachter', [6, 9, 12], { type: 'leather', plat: 3 });
HK('sleehak', 'Sleehakken', 40, 'cognac creme zwart roze', 'Hak en zool in één stuk, voor het terras', [4, 6, 9], { type: 'leather', wedge: true, open: [[0.5, 1]] });
HK('enkellaars_blok', 'Enkellaarsjes met blokhak', 60, 'zwart cognac donkerbruin creme', 'Net boven de enkel, met een stevige hak', [4, 6, 9], { type: 'boot', shaft: 0.07 });
HK('western', 'Westernlaarsjes', 68, 'cognac donkerbruin creme zwart', 'Een puntige neus en een schuine hak. Yeehaw, maar dan in Noord-Groningen', [2, 4], { type: 'boot', shaft: 0.1 });
HK('chelsea', 'Chelsea boots', 64, 'zwart donkerbruin cognac', 'Elastiek in de zij, geen veters', [0, 2, 4], { type: 'boot', shaft: 0.08 });
HK('loafer_hak', 'Loafers met hak', 50, 'zwart cognac bordeaux creme', 'Een loafer die iets langer wil lijken', [2, 4, 6], { type: 'leather' });

// ------------------------------------------------------------------------------------------------ 3. studentenset (bron: eigenaar-referentie)
const STU = (cat = 'uni', a = [0.7, 0.4, 0.05], o = {}) => H(cat, a, o);
A('legging_hoog', 'bottom', 'jeans', 'Legging (hoge taille)', 24, 'sport straat', 'zwart antraciet marine bordeaux olijf', 'Strak en zwart, de taille tot boven de navel', ['broek', { wide: 'skinny', len: 'lang', belt: false, waist: 0.3, ease: 0.006 }], STU('uni', [0.85, 0.5, 0.1]));
A('legging_78', 'bottom', 'jeans', 'Legging 7/8', 22, 'sport straat', 'zwart antraciet marine olijf mint', 'Net boven de enkel', ['broek', { wide: 'skinny', len: 'driekwart', belt: false, waist: 0.28, ease: 0.006 }], STU());
A('bikeshort', 'bottom', 'shorts', 'Bike short', 20, 'sport straat', 'zwart antraciet marine bordeaux olijf lavendel', 'Strak tot boven de knie', ['broek', { wide: 'skinny', len: 'bermuda', belt: false, waist: 0.28, ease: 0.006 }], STU());
A('sportbh_racerback', 'top', 'tee', 'Sport-bh (racerback)', 18, 'sport straat', 'zwart wit grijs marine bordeaux mint lavendel', 'Gekruiste bandjes op de rug', ['torso', { bikini: 'sport' }], STU('dames', [0.8, 0.5, 0.02], { logo: 'dollart', plek: 'borst' }));
A('crop_longsleeve', 'top', 'longsleeve', 'Crop longsleeve', 20, 'straat sport', 'roze wit zwart lavendel creme olijf', 'Lange mouwen, korte romp', ['torso', { hem: 0.4, sleeve: 'lang', cuff: false, collar: 'rond', ease: 0.012, hemBand: false }], STU('dames', [0.8, 0.4, 0.02]));
A('crop_cami', 'top', 'tee', 'Crop cami', 14, 'straat feest', 'zwart wit roze creme lavendel', 'Smalle bandjes, kort van lengte', ['torso', { sleeve: 'geen', hem: 0.42, collar: 'rond', ease: 0.01, hemBand: false }], STU('dames', [0.8, 0.4, 0.02]));
A('halter_bloem', 'top', 'tee', 'Halter-top (bloemetjes)', 20, 'straat feest strand', 'roze lavendel geel koraal mint', 'Gebloemd, met de bandjes in de nek', ['torso', { sleeve: 'geen', hem: 0.35, collar: 'rond', ease: 0.01, hemBand: false }], STU('dames', [0.75, 0.4, 0.03], { stof: 'print_bloem' }));
A('technisch_shirt', 'top', 'tee', 'Technisch shirt', 24, 'sport', 'oranje wit zwart blauw mint geel', 'Licht en luchtig, het zweet is zijn zorg', ['torso', { hem: 0.06, sleeve: 'kort', collar: 'rond', ease: 0.012, hemBand: false }], STU('uni', [0.7, 0.5, 0.1], { stof: 'stof_rib' }));
A('singlet', 'top', 'tee', 'Singlet', 12, 'sport strand', 'wit zwart grijs marine felrood turquoise', 'Zonder mouwen, met veel lucht', ['torso', { hem: 0.04, sleeve: 'geen', collar: 'rond', ease: 0.014, hemBand: false }], STU('heren', [0.6, 0.45, 0.05]));
A('henley', 'top', 'longsleeve', 'Henley', 26, 'straat', 'creme wit grijs marine olijf bordeaux zand', 'Een knoopsgat zonder kraag', ['torso', { hem: 0.06, sleeve: 'lang', cuff: false, collar: 'rond', buttons: 3, ease: 0.016, hemBand: false }], STU('uni', [0.7, 0.55, 0.3], { stof: 'stof_rib' }));
A('breton_shirt', 'top', 'longsleeve', 'Gestreept shirt', 24, 'straat', 'marine zwart rood olijf', 'Smalle strepen in de breedte, de klassieke zeemanslook', ['torso', { hem: 0.08, sleeve: 'lang', cuff: false, collar: 'rond', ease: 0.016, hemBand: false, bands: [[0.1, 0.16, 0xe8e6e0], [0.24, 0.3, 0xe8e6e0], [0.38, 0.44, 0xe8e6e0], [0.52, 0.58, 0xe8e6e0], [0.66, 0.72, 0xe8e6e0]] }], STU('uni', [0.65, 0.6, 0.4]));
A('print_shirt', 'top', 'tee', 'Shirt met print', 22, 'straat', 'wit zwart grijs creme mint geel', 'Een grafische print, zonder merk', ['torso', { hem: 0.1, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false }], STU('uni', [0.8, 0.4, 0.05], { stof: 'print_dier' }));
A('oversized_sweater', 'top', 'sweater', 'Oversized sweater', 34, 'straat', 'grijs creme zand olijf marine bordeaux lavendel', 'Ruim, zacht en dun genoeg voor een koele avond', ['torso', { hem: -0.02, sleeve: 'lang', cuff: true, collar: 'rol', ease: 0.05, hemBand: 0.05, hemEase: 0.02, cuffEase: 0.012 }], STU('uni', [0.85, 0.45, 0.15], { stof: 'stof_gebreid' }));
A('oversized_hoodie', 'top', 'hoodie', 'Oversized hoodie', 38, 'straat sport', 'grijs zwart creme olijf bordeaux marine mint', 'Zakken voor je handen en een capuchon voor de regen', ['torso', { hem: -0.04, sleeve: 'lang', cuff: true, hood: true, collar: 'geen', cord: true, ease: 0.052, hemBand: 0.05, hemEase: 0.02, pockets: [{ box: [0.08, 0.3, -0.75, 0.75], rows: 1, cols: 2, lift: 0.012 }] }], STU('uni', [0.9, 0.4, 0.05], { logo: 'grunnlab', plek: 'borst' }));
A('linnen_overhemd', 'top', 'rolled', 'Linnen overhemd', 34, 'straat strand chic', 'wit creme zand lichtblauw olijf', 'Gekreukt hoort erbij, de mouwen alvast omhoog', ['torso', { hem: 0.04, sleeve: 'elleboog', collar: 'kraag', buttons: 5, ease: 0.012, hemBand: false, pockets: POCKET_CHEST_L }], STU('uni', [0.5, 0.65, 0.8], { stof: 'stof_linnen' }));
A('halter_minijurk', 'top', 'dress', 'Halter-minijurk', 36, 'feest straat', 'zwart wit felrood koraal lavendel', 'Kort, met de bandjes in de nek', ['torso', { sleeve: 'geen', hem: 0.3, collar: 'rond', ease: 0.012, hemBand: false }, ['rok', { len: 'kort', flare: 0.25, waist: 0.22 }]], STU('dames', [0.8, 0.45, 0.02]));
A('zomerjurkje_bloem', 'top', 'dress', 'Gebloemd zomerjurkje', 38, 'straat strand chic', 'roze creme lichtblauw geel mint lavendel', 'Lichte stof met bloemen, en een rok die meebeweegt', ['torso', { sleeve: 'kort', hem: 0.2, collar: 'rond', ease: 0.014, hemBand: false }, ['rok', { len: 'knie', flare: 0.4, waist: 0.2 }]], STU('dames', [0.8, 0.6, 0.35], { stof: 'print_bloem' }));
A('rokje_plooi', 'bottom', 'skirt', 'Geplooid minirokje', 24, 'straat sport', 'zwart marine creme bordeaux olijf terracotta', 'Plooien en korte lengte, met een strakke band', ['rok', { len: 'kort', flare: 0.3, waist: 0.24, pleats: true }], STU('dames', [0.85, 0.35, 0.02]));
A('rokje_ruches', 'bottom', 'skirt', 'Ruches-rokje', 26, 'straat feest', 'zwart wit roze lavendel koraal', 'Laag op laag, met een zachte val', ['rok', { len: 'kort', flare: 0.55, waist: 0.22, pleats: true }], STU('dames', [0.8, 0.35, 0.02]));
A('rokje_plooi_lang', 'bottom', 'skirt', 'Plooirok (tot de knie)', 30, 'chic straat', 'marine creme olijf grijs bordeaux', 'Rustige plooien tot over de knie', ['rok', { len: 'knie', flare: 0.35, waist: 0.2, pleats: true }], STU('dames', [0.2, 0.6, 0.8]));
A('tennisrokje', 'bottom', 'skirt', 'Tennisrokje', 26, 'sport', 'wit marine zwart roze lichtblauw', 'Kort en plooibaar, voor de tweede set', ['rok', { len: 'kort', flare: 0.3, waist: 0.24, pleats: true }], STU('dames', [0.6, 0.4, 0.1]));
A('baggy_jeans', 'bottom', 'jeans', 'Baggy jeans', 38, 'straat', 'jeans lichtjeans nachtblauw zwart antraciet wit', 'Ruim en laag, over de schoen', ['broek', { wide: 'wijd', len: 'lang', belt: false, waist: 0.18, ease: 0.07, pockets: [{ t0: 0.75, t1: 1.25 }, { t0: -1.25, t1: -0.75 }] }], STU('uni', [0.9, 0.4, 0.1], { stof: 'stof_denim' }));
A('baggy_jeans_gescheurd', 'bottom', 'jeans', 'Baggy jeans (gescheurd)', 40, 'straat', 'jeans lichtjeans nachtblauw zwart', 'Een gat in de knie, een verhaal erachter', ['broek', { wide: 'wijd', len: 'lang', belt: false, waist: 0.18, ease: 0.07 }], STU('uni', [0.85, 0.3, 0.02], { stof: 'stof_denim' }));
A('cargo_wijd', 'bottom', 'trousers', 'Wijde cargobroek', 36, 'straat buiten', 'olijf kaki zand zwart grijs marine', 'Zakken aan de zij, wijd over de schoen', ['broek', { wide: 'wijd', len: 'lang', belt: true, thighPocket: true, ease: 0.06, cuff: true }], STU('uni', [0.85, 0.4, 0.1]));
A('wijde_broek', 'bottom', 'trousers', 'Wijde broek', 34, 'straat chic', 'zwart creme marine grijs zand olijf', 'Valt soepel, met een vouw', ['broek', { wide: 'wijd', len: 'lang', belt: true, ease: 0.055 }], STU('uni', [0.7, 0.6, 0.4]));
A('linnen_broek', 'bottom', 'trousers', 'Linnen broek', 34, 'straat strand chic', 'creme wit zand olijf lichtblauw', 'Luchtig linnen, de taille met een koord', ['broek', { wide: 'wijd', len: 'lang', belt: false, ease: 0.045 }], STU('uni', [0.5, 0.65, 0.6], { stof: 'stof_linnen' }));
A('cargo_kort', 'bottom', 'shorts', 'Cargo short', 26, 'straat buiten', 'olijf kaki zand zwart marine', 'Kort, met zakken op de dij', ['broek', { wide: 'wijd', len: 'bermuda', belt: false, thighPocket: true }], STU('uni', [0.7, 0.5, 0.2]));
A('sweatshort', 'bottom', 'shorts', 'Sweatshort', 22, 'sport straat', 'oranje grijs zwart marine wit olijf', 'Zacht en ruim, met een trekkoord', ['broek', { wide: 'wijd', len: 'kort', belt: false, ease: 0.05 }], STU('uni', [0.8, 0.4, 0.1]));
A('trench', 'outer', 'coat', 'Trenchcoat (dun)', 70, 'straat chic', 'zand camel creme olijf marine', 'Dun katoen met een riem en schouderkleppen, voor een bui', ['torso', { hem: -0.45, sleeve: 'lang', cuff: true, collar: 'kraag', lapel: true, buttons: 6, ease: 0.034, flare: 0.08, hemBand: false, pad: 0.008, pockets: POCKET_SIDE }], STU('uni', [0.5, 0.7, 0.5]));
A('olijf_jasje', 'outer', 'jacket', 'Olijfgroen jasje', 44, 'straat buiten', 'olijf kaki zand marine', 'Kort en stevig, met vier zakken', ['torso', { hem: -0.02, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 4, ease: 0.026, pockets: POCKET() }], STU('uni', [0.7, 0.5, 0.2]));
A('gewatteerde_jas', 'outer', 'jacket', 'Gewatteerde jas (licht)', 54, 'straat buiten', 'zwart olijf marine zand lavendel', 'Gewatteerd, maar dun genoeg voor een koele zomeravond', ['torso', { hem: -0.02, sleeve: 'lang', cuff: false, collar: 'opstaand', zip: true, ease: 0.045, hemBand: 0.03, bands: [[0.1, 0.12, 0x101010], [0.3, 0.32, 0x101010], [0.5, 0.52, 0x101010], [0.7, 0.72, 0x101010]] }], STU('uni', [0.7, 0.5, 0.3], { stof: 'stof_quilt' }));
A('teddy_jas', 'outer', 'jacket', 'Teddyjas', 56, 'straat', 'creme zand grijs camel roze', 'Pluizig als een knuffel, dun gevoerd voor een frisse avond', ['torso', { hem: -0.02, sleeve: 'lang', cuff: false, collar: 'opstaand', zip: true, ease: 0.055, hemBand: false }], STU('uni', [0.8, 0.4, 0.1], { stof: 'stof_teddy' }));
A('leren_jack', 'outer', 'jacket', 'Leren jack', 90, 'straat', 'zwart cognac donkerbruin', 'Gladde leren jack met rits. Je hoort hem kraken', ['torso', { hem: 0.0, sleeve: 'lang', cuff: false, collar: 'kraag', zip: true, ease: 0.026, hemBand: 0.03, pockets: POCKET() }], STU('uni', [0.7, 0.6, 0.2], { stof: 'stof_leer', rar: 'b' }));
A('denim_jasje', 'outer', 'jacket', 'Denim jasje', 48, 'straat', 'jeans lichtjeans nachtblauw zwart wit', 'Korte spijkerjas, de mouwen een tikje opgestroopt', ['torso', { hem: 0.04, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 5, ease: 0.026, pockets: POCKET() }], STU('uni', [0.75, 0.5, 0.15], { stof: 'stof_denim' }));
A('gebreid_vest_kort', 'outer', 'jacket', 'Gebreid vest (cropped)', 40, 'straat', 'creme roze lavendel mint zand olijf', 'Kort gebreid vest met knopen', ['torso', { hem: 0.3, sleeve: 'lang', cuff: true, collar: 'v', buttons: 6, ease: 0.02, hemBand: 0.04 }], STU('dames', [0.8, 0.4, 0.1], { stof: 'stof_gebreid' }));
A('cardigan', 'outer', 'jacket', 'Cardigan', 38, 'straat chic', 'grijs creme marine bordeaux olijf zand', 'Zacht en open, met knopen die je nooit gebruikt', ['torso', { hem: -0.06, sleeve: 'lang', cuff: true, collar: 'v', buttons: 5, ease: 0.026, hemBand: 0.04, pockets: POCKET_SIDE }], STU('uni', [0.6, 0.6, 0.7], { stof: 'stof_gebreid' }));
A('trackjacket', 'outer', 'jacket', 'Retro trackjacket', 58, 'sport straat', 'zwart marine bordeaux olijf groen', 'Opstaande kraag, rits, een brede streep langs de mouw. Een parodie, geen echt merk', ['torso', { hem: 0.02, sleeve: 'lang', cuff: true, collar: 'opstaand', zip: true, ease: 0.022, hemBand: 0.04, hemEase: 0.006, sleeveStripe: { c: 0xe8e6e0, w: [-1, 0] } }], STU('uni', [0.8, 0.5, 0.2], { logo: 'hunebed', plek: 'borst' }));
A('trackjacket_dun', 'outer', 'jacket', 'Trackjacket (twee strepen)', 54, 'sport straat', 'zwart marine bordeaux olijf rood', 'Twee dunne strepen langs de mouw, de rits tot de kin', ['torso', { hem: 0.02, sleeve: 'lang', cuff: true, collar: 'opstaand', zip: true, ease: 0.022, hemBand: 0.04, sleeveStripe: { c: 0xe8e6e0, w: [-2, 0] } }], STU('uni', [0.75, 0.5, 0.2], { logo: 'wadloop', plek: 'borst' }));
A('lichte_ritsjas', 'outer', 'jacket', 'Lichte ritsjas', 46, 'straat buiten', 'marine zand lichtgrijs olijf creme', 'Dun nylon, past in een tas', ['torso', { hem: 0.0, sleeve: 'lang', cuff: false, collar: 'opstaand', zip: true, hood: true, ease: 0.026, hemBand: 0.03, pockets: POCKET_SIDE }], STU('uni', [0.4, 0.6, 0.7]));
A('vest_gebreid', 'outer', 'jacket', 'Gebreid vest', 40, 'chic buiten', 'marine grijs bordeaux olijf creme camel', 'Met knopen en een V-hals, voor onder de jas of op het terras', ['torso', { hem: -0.04, sleeve: 'lang', cuff: true, collar: 'v', buttons: 5, ease: 0.026, hemBand: 0.045, pockets: POCKET_SIDE }], STU('uni', [0.1, 0.55, 0.95], { stof: 'stof_gebreid' }));
A('vest_marine', 'outer', 'jacket', 'Marinevest', 42, 'chic', 'marine', 'Donkerblauw, met gouden knopen. Dun genoeg voor juli', ['torso', { hem: -0.04, sleeve: 'lang', cuff: true, collar: 'v', buttons: 5, ease: 0.026, hemBand: 0.045, pockets: POCKET_SIDE }], STU('uni', [0.05, 0.45, 0.9], { stof: 'stof_gebreid' }));
A('pullover_v', 'top', 'sweater', 'V-hals pullover', 34, 'chic', 'grijs marine bordeaux creme olijf camel', 'Over een overhemd, met de kraag eruit', ['torso', { hem: 0.04, sleeve: 'lang', cuff: true, collar: 'v', ease: 0.024, hemBand: 0.045, hemEase: 0.01, cuffEase: 0.01 }], STU('uni', [0.1, 0.55, 0.9], { stof: 'stof_gebreid' }));
A('blouse_bloem', 'top', 'tee', 'Bloemenblouse (dun)', 32, 'chic strand', 'roze creme lichtblauw geel mint lavendel', 'Fijne bloemetjes op luchtige stof', ['torso', { hem: 0.06, sleeve: 'driekwart', collar: 'kraag', buttons: 5, ease: 0.026, hemBand: false }], STU('dames', [0.3, 0.55, 0.9], { stof: 'print_bloem' }));
A('blouse_dier', 'top', 'tee', 'Blouse met dierenprint', 32, 'chic', 'creme zand lichtgrijs roze', 'Zachte vlekken op dunne stof', ['torso', { hem: 0.06, sleeve: 'driekwart', collar: 'kraag', buttons: 5, ease: 0.026, hemBand: false }], STU('dames', [0.2, 0.45, 0.6], { stof: 'print_dier' }));
A('lichte_broek', 'bottom', 'trousers', 'Lichte broek met vouw', 42, 'chic', 'creme zand lichtgrijs wit lichtblauw', 'Een vouw en een licht kleurtje, voor de terrastafel', ['broek', { wide: 'recht', len: 'lang', belt: true }], STU('uni', [0.1, 0.55, 0.95]));
// hoofd, hals, tas, voorwerpen
A('bucket_hat', 'hat', 'cap', 'Bucket hat', 18, 'straat strand', 'wit zwart zand olijf lavendel mint', 'Een zachte rand om het hoofd, tegen de zon', ['hoed', { type: 'zonnehoed' }], STU('uni', [0.8, 0.3, 0.05]));
A('haarband', 'hat', 'band', 'Haarband', 6, 'straat sport', 'zwart wit roze lavendel mint geel', 'Houdt het haar uit het gezicht', null, STU('dames', [0.75, 0.4, 0.2]));
A('haarclip', 'hat', 'band', 'Haarclip', 6, 'straat', 'zwart goud creme roze lila', 'Een clip aan de zijkant', null, STU('dames', [0.8, 0.4, 0.2]));
A('bandana', 'hat', 'band', 'Bandana', 8, 'straat sport', 'rood marine zwart wit olijf', 'Om het hoofd gebonden, het zweet blijft buiten', null, STU('uni', [0.55, 0.3, 0.05]));
A('sjaaltje', 'neck', 'scarf', 'Sjaaltje', 10, 'straat chic', 'roze creme zand marine lavendel mint', 'Luchtig om de hals geknoopt', ['sjaal', { kind: 'nekdoek' }], STU('uni', [0.6, 0.5, 0.5]));
A('baret', 'hat', 'cap', 'Baret', 18, 'chic', 'zwart marine bordeaux creme grijs', 'Plat en rond, een tikje scheef', ['hoed', { type: 'platpet' }], STU('uni', [0.1, 0.45, 0.8]));
A('platte_pet_zomer', 'hat', 'flatcap', 'Platte pet (licht)', 20, 'chic buiten', 'grijs creme kaki marine zand', 'Dun katoen, voor de wandeling langs het kanaal', ['hoed', { type: 'platpet' }], STU('uni', [0.15, 0.5, 0.95]));
A('sportpet', 'hat', 'cap', 'Sportpet', 16, 'sport', 'wit zwart marine felrood oranje mint', 'Licht, met een brede klep', ['hoed', { type: 'pet' }], STU('uni', [0.7, 0.5, 0.2], { logo: 'pekela', plek: 'pet' }));
A('hoofdband', 'hat', 'band', 'Hoofdband (sport)', 6, 'sport', 'wit zwart oranje roze mint', 'Een brede band tegen het zweet', null, STU('uni', [0.5, 0.35, 0.05]));
A('sportbril', 'glasses', 'shades', 'Sportbril', 28, 'sport', 'zwart marine oranje', 'Strak om het hoofd, met donkere glazen', ['bril', { shades: true }], STU('uni', [0.5, 0.45, 0.1]));
A('tote', 'back', 'shoulder', 'Tote bag', 14, 'straat', 'creme zwart olijf marine roze zand', 'Een katoenen draagtas met een grote opening', ['tas', { type: 'tote' }], STU('uni', [0.85, 0.6, 0.4]));
A('rugzak_student', 'back', 'backpack', 'Studentenrugzak', 32, 'straat', 'zwart marine olijf grijs bordeaux mosterd', 'Twee vakken en een laptopvak', ['tas', { type: 'rugzak' }], STU('uni', [0.9, 0.4, 0.05]));
A('heupgordel', 'back', 'shoulder', 'Heupgordel', 16, 'sport straat', 'zwart marine olijf oranje', 'Klein tasje om het middel, voor sleutel en kaart', ['tas', { type: 'camera' }], STU('uni', [0.5, 0.35, 0.1]));
A('yogamat', 'back', 'shoulder', 'Yogamat', 20, 'sport', 'lavendel mint zwart roze petrol', 'Opgerold op de rug, op weg naar de les', ['tas', { type: 'sport' }], STU('dames', [0.6, 0.4, 0.05]));
A('sportsokken', 'legs', 'kitsocks', 'Sportsokken', 6, 'sport', 'wit zwart grijs marine', 'Kort en dun, tot net boven de schoen', null, STU('uni', [0.7, 0.6, 0.4]));
// voorwerpen in de hand (propgrips.js: dezelfde sleutels)
const PR = (id, naam, prijs, prop, kleuren, desc, a) => A(id, 'prop', 'prop', naam, prijs, 'sport straat buiten', kleuren, desc, null, STU('uni', a, { prop }));
PR('bidon', 'Bidon', 6, 'bidon', 'wit', 'Voor onderweg, met een drinkdopje', [0.5, 0.4, 0.05]);
PR('herbruikfles', 'Herbruikbare drinkfles', 10, 'herbruikfles', 'wit', 'Water uit de kraan, de planeet bedankt', [0.85, 0.6, 0.2]);
PR('koffiebeker', 'Koffiebeker', 3, 'beker', 'wit', 'Een kartonnen beker met een wikkel. Merkloos', [0.8, 0.7, 0.3]);
PR('blikje', 'Blikje', 2, 'blikje', 'wit', 'Frisdrank, merkloos', [0.7, 0.4, 0.05]);
PR('wandelstok', 'Wandelstok', 18, 'stok', 'donkerbruin', 'Een stevige stok met een rubber dop', [0.02, 0.08, 0.7]);
PR('rollator', 'Rollator', 60, 'rollator', 'grijs', 'Vier wielen en een zitje, voor een rondje door het park', [0.02, 0.02, 0.4]);

function POCKET() { return [{ box: [-0.02, 0.1, 1.2, 1.7], rows: 1 }, { box: [-0.02, 0.1, -1.7, -1.2], rows: 1 }]; }

// ------------------------------------------------------------------------------------------------ 5. sport en zomer
const SP = (cat = 'uni', a = [0.4, 0.5, 0.1], o = {}) => H(cat, a, o);
A('crop_top_sport', 'top', 'tee', 'Croptop (sport)', 16, 'sport', 'zwart wit grijs roze mint oranje', 'Kort en luchtig, voor het hardlopen', ['torso', { sleeve: 'geen', hem: 0.4, collar: 'rond', ease: 0.01, hemBand: false }], SP('dames', [0.7, 0.4, 0.02]));
A('compressieshirt', 'top', 'longsleeve', 'Compressieshirt', 30, 'sport', 'zwart antraciet marine wit', 'Strak als een tweede huid', ['torso', { hem: 0.04, sleeve: 'lang', cuff: false, collar: 'rond', ease: 0.004, hemBand: false }], SP('uni', [0.5, 0.45, 0.02]));
A('hardloopshort', 'bottom', 'shorts', 'Hardloopshort', 20, 'sport', 'zwart marine oranje mint grijs', 'Kort, licht en met een zijsplit', ['broek', { wide: 'wijd', len: 'kort', belt: false, ease: 0.035 }], SP('uni', [0.6, 0.5, 0.05]));
A('wielershort', 'bottom', 'shorts', 'Wielershort (bretels)', 36, 'sport', 'zwart marine', 'Een zachte zitting en bretels', ['broek', { wide: 'skinny', len: 'driekwart', belt: false, waist: 0.2, ease: 0.006 }], SP('uni', [0.3, 0.4, 0.05]));
A('sportlegging', 'bottom', 'jeans', 'Sportlegging', 26, 'sport', 'zwart antraciet marine bordeaux olijf lavendel', 'High waist, zonder naden', ['broek', { wide: 'skinny', len: 'lang', belt: false, waist: 0.3, ease: 0.006 }], SP('uni', [0.8, 0.5, 0.05], { logo: 'dollart', plek: 'heup' }));
A('voetbalshort_vrij', 'bottom', 'shorts', 'Voetbalshort', 16, 'sport', 'wit zwart groen blauw rood oranje', 'Wijd en kort, zonder clubkleuren', ['broek', { wide: 'wijd', len: 'kort', belt: false, ease: 0.04 }], SP('heren', [0.6, 0.4, 0.02]));
A('trainingsbroek_dun', 'bottom', 'trousers', 'Trainingsbroek (dun)', 28, 'sport straat', 'zwart grijs marine olijf bordeaux', 'Dun en zacht, met een band om de enkel', ['broek', { wide: 'recht', len: 'lang', belt: false, hemBand: true, ease: 0.03, stripe: 0xe8e6e0 }], SP('uni', [0.7, 0.5, 0.3], { logo: 'pekela', plek: 'heup' }));
A('hoodie_merk', 'top', 'hoodie', 'Hoodie met opdruk', 42, 'straat sport', 'zwart grijs bordeaux marine olijf creme', 'Een slogan op de borst: lees maar mee', ['torso', { hem: 0.0, sleeve: 'lang', cuff: true, hood: true, collar: 'geen', cord: true, ease: 0.03, hemBand: 0.05, hemEase: 0.012, pockets: [{ box: [0.08, 0.3, -0.75, 0.75], rows: 1, cols: 2, lift: 0.012 }] }], SP('uni', [0.9, 0.4, 0.05], { logo: 'boerkool', plek: 'borst' }));
A('slogan_shirt', 'top', 'tee', 'Shirt met slogan', 22, 'straat', 'wit zwart grijs creme mint geel', 'Een grappige tekst op de borst', ['torso', { hem: 0.1, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false }], SP('uni', [0.9, 0.4, 0.05], { logo: 'fietsbel', plek: 'borst' }));

// ------------------------------------------------------------------------------------------------ 6. parodiemerken (verzonnen; geen echte naam, geen echt logo)
// logo = het atlasvak (outfitatlas.js logo_*), woord = het atlasvak met de naam (tekst_*), kleur = het palet-id van het merk. Nooit een swoosh, drie gelijke strepen,
// klaverblad, zeemeeuw of berg: scripts/merkparodie_test.mjs keurt het.
export const merkparodieen = [
  { id: 'dollart', naam: 'Dollart', logo: 'logo_dollart', woord: 'tekst_dollart', kleur: 'petrol', slogan: 'Wij houden het droog, bijna altijd' },
  { id: 'hunebed', naam: 'Hunebed', logo: 'logo_hunebed', woord: 'tekst_hunebed', kleur: 'antraciet', slogan: 'Sinds de steentijd op de been' },
  { id: 'wadloop', naam: 'Wadloop', logo: 'logo_wadloop', woord: 'tekst_wadloop', kleur: 'zeeblauw', slogan: 'Laag water, hoge pret' },
  { id: 'grunnlab', naam: 'Grunnlab', logo: 'logo_grunnlab', woord: 'tekst_grunnlab', kleur: 'groen', slogan: 'Straatwerk uit Grunn' },
  { id: 'fietsbel', naam: 'Fietsbel', logo: 'logo_fietsbel', woord: 'tekst_fietsbel', kleur: 'oranje', slogan: 'Ring ring, ik kom eraan' },
  { id: 'pekela', naam: 'Pekela', logo: 'logo_pekela', woord: 'tekst_pekela', kleur: 'bordeaux', slogan: 'Doorlopen, het is nog maar een eindje' },
  { id: 'boerkool', naam: 'Boerkool', logo: 'logo_boerkool', woord: 'tekst_boerkool', kleur: 'bos', slogan: 'Stevig, groen en niet te stoppen' },
];
export const SLOGANS = [
  'Ik fiets, dus ik ben', 'Koffie eerst, college later', 'Tentamenstress? Nooit gehoord', 'Ik was er al voor de bus', 'Fietsen tegen de wind in, dat is training',
  'Mooi weer voor een plas', 'Op de fiets naar het einde van de maand', 'Zonder koffie zeg ik niets', 'Ik heb ook een mening, maar eerst lunch', 'Tot ziens op de brug',
  'Het Hogeland is mijn tweede huis', 'Elke dag een beetje beter, behalve maandag', 'Ik ben niet te laat, de bus was vroeg', 'De Hunze doet het hele jaar mee', 'Vandaag geen plannen, morgen ook niet',
  'Studeren is ook maar een mening', 'Eerst een boterham, dan de wereld', 'Zomer in de stad, geen zorgen op het pad', 'Noord blijft dapper', 'Een hond met een fiets, dat is geluk',
  'Groen is mijn favoriete kleur van de Stadjers', 'Die wind blaast je zo naar de overkant', 'Alles komt goed, behalve de fietsband', 'Plan B is ook een plan', 'Rustig aan, dan breekt het lijntje niet',
  'Ik ga zo even weg, echt', 'De koffie is op, de moed ook bijna', 'Het is hier altijd gezellig, ook buiten', 'Wie fietst er nou zonder licht?', 'Boterham met pindakaas, daar kom je ver mee',
  'Kom er maar in, de plas is fris', 'Een goede dag begint met uitslapen', 'Wie niet waagt, die fietst', 'De zomer duurt hier gewoon langer', 'Geen paniek, ik heb een tas',
  'Zo gezellig als een kampvuur in de zomer', 'Bijna op tijd is ook op tijd', 'Mijn fiets heeft een naam', 'Ik fiets liever dan dat ik loop', 'Zonder paraplu de bui in',
  'De dag is jong, de studie ook', 'Waddenwind in mijn haar', 'Heerlijk niksen aan het water', 'Het kan altijd erger, of fietsen',
];

// ------------------------------------------------------------------------------------------------ looks (kast en winkel)
export const CAT_LOOKS = [
  // studenten
  { id: 'stud_legging_bh', label: 'Studente: legging en sport-bh', desc: 'Hoge-taille legging, racerback en slip-ons', pieces: ['legging_hoog.zwart', 'sportbh_racerback.zwart', 'slipons.wit', 'haarband.zwart'] },
  { id: 'stud_crop_short', label: 'Studente: roze crop en short', desc: 'Roze crop longsleeve met sweatshort', pieces: ['crop_longsleeve.roze', 'sweatshort.grijs', 'canvas_sneakers.wit', 'haarclip.goud'] },
  { id: 'stud_festival', label: 'Studente: festival', desc: 'Cami, jeans en een gebloemde halter-top', pieces: ['crop_cami.zwart', 'baggy_jeans.lichtjeans', 'slides.zwart', 'bucket_hat.zand', 'tote.creme'] },
  { id: 'stud_picknick', label: 'Student: picknick in het park', desc: 'Linnen overhemd met linnen broek, plus een tote', pieces: ['linnen_overhemd.creme', 'linnen_broek.zand', 'espadrilles.creme', 'tote.zwart'] },
  { id: 'stud_roeier', label: 'Student: roeitraining', desc: 'Zwart shirt en legging, of oranje technisch shirt met sweatshort', pieces: ['technisch_shirt.oranje', 'sweatshort.zwart', 'hardloopschoen.schoenzwart'] },
  { id: 'stud_cafe', label: 'Student: terras in de stad', desc: 'Trench, cargobroek, jasje en pet', pieces: ['trench.zand', 'cargo_wijd.olijf', 'canvas_sneakers.zwart', 'sportpet.zwart'] },
  { id: 'stud_academie', label: 'Student: bij het Academiegebouw', desc: 'Henley, gestreept shirt, rugzak', pieces: ['henley.creme', 'baggy_jeans.zwart', 'retro_sneakers.creme', 'rugzak_student.zwart'] },
  { id: 'stud_straat', label: 'Student: straat', desc: 'Oversized sweater met baggy jeans, op sneakers', pieces: ['oversized_sweater.grijs', 'baggy_jeans.jeans', 'dad_sneakers.wit'] },
  { id: 'stud_hoodie', label: 'Student: hoodie en loafers', desc: 'Hoodie met wijde broek, op loafers', pieces: ['oversized_hoodie.olijf', 'wijde_broek.zwart', 'loafers.schoenzwart', 'rugzak_student.marine'] },
  { id: 'stud_quilt', label: 'Student: gewatteerd', desc: 'Dunne gewatteerde jas, jeans en sneakers', pieces: ['henley.wit', 'gewatteerde_jas.zwart', 'baggy_jeans.lichtjeans', 'canvas_sneakers.wit'] },
  { id: 'stud_teddy', label: 'Student: teddy', desc: 'Teddyjas met wijde jeans', pieces: ['tshirt.wit', 'teddy_jas.creme', 'baggy_jeans.jeans', 'retro_sneakers.creme'] },
  { id: 'stud_leer', label: 'Student: leren jack', desc: 'Leren jack over een zwart shirt, met wijde broek', pieces: ['tshirt.zwart', 'leren_jack.zwart', 'wijde_broek.zwart', 'loafers.schoenzwart'] },
  { id: 'stud_linnen', label: 'Student: linnen op de bank', desc: 'Linnen set op een stenen bank', pieces: ['linnen_overhemd.wit', 'linnen_broek.creme', 'espadrilles.creme'] },
  { id: 'stud_plooi', label: 'Studente: geplooid mini', desc: 'Plooirokje met sweater, op sneakers', pieces: ['oversized_sweater.creme', 'rokje_plooi.zwart', 'canvas_sneakers.wit', 'tote.creme'] },
  { id: 'stud_ruches', label: 'Studente: ruches', desc: 'Ruches-rokje met crop en slides', pieces: ['crop_cami.wit', 'rokje_ruches.roze', 'slides.wit'] },
  { id: 'stud_halterjurk', label: 'Studente: halter-minijurk', desc: 'Kort en zwart, voor de avond', pieces: ['halter_minijurk.zwart', 'mules.zwart', 'haarclip.goud'] },
  { id: 'stud_zomerjurk', label: 'Studente: zomerjurkje', desc: 'Gebloemd jurkje en sneakers', pieces: ['zomerjurkje_bloem.roze', 'canvas_sneakers.wit', 'sjaaltje.creme'] },
  { id: 'stud_cardigan', label: 'Studente: cardigan', desc: 'Cardigan, wit shirt, legging en slip-ons', pieces: ['tshirt.wit', 'cardigan.creme', 'legging_hoog.zwart', 'slipons.zwart', 'tote.creme'] },
  { id: 'stud_gebreid', label: 'Studente: gebreid vest', desc: 'Cropped vest, gescheurde baggy jeans, slippers en haarband', pieces: ['gebreid_vest_kort.creme', 'baggy_jeans_gescheurd.lichtjeans', 'teenslippers.zwart', 'haarband.roze'] },
  { id: 'stud_trackjack', label: 'Student: retro trackjacket', desc: 'Zwart met een brede streep en rechtopstaande kraag', pieces: ['tshirt.wit', 'trackjacket.zwart', 'baggy_jeans.zwart', 'retro_sneakers.creme'] },
  { id: 'stud_trackjack2', label: 'Student: trackjacket, twee strepen', desc: 'Marine met twee dunne strepen', pieces: ['tshirt.wit', 'trackjacket_dun.marine', 'trainingsbroek_dun.zwart', 'canvas_sneakers.wit'] },
  { id: 'stud_sportbh', label: 'Studente: sport-bh en short', desc: 'Voor de sportschool en de plas', pieces: ['sportbh_racerback.wit', 'bikeshort.zwart', 'hardloopschoen.oranje', 'bandana.rood'] },
  { id: 'stud_tennis', label: 'Studente: tennis', desc: 'Tennisrokje en polo', pieces: ['polo.wit', 'tennisrokje.wit', 'tennisschoenen.wit', 'sportpet.wit'] },
  { id: 'stud_boot', label: 'Student: bootschoenen', desc: 'Breton met korte broek, op bootschoenen', pieces: ['breton_shirt.marine', 'cargo_kort.kaki', 'bootschoenen.cognac', 'zonnebril.zwart'] },
  { id: 'stud_slogan', label: 'Student: slogan-shirt', desc: 'Een grappige tekst en een fiets', pieces: ['slogan_shirt.wit', 'korte_broek.blauw', 'mesh_veterschoenen.grijs', 'rugzak_student.zwart'] },
  { id: 'stud_denim', label: 'Student: denim op denim', desc: 'Denim jasje met lichte baggy jeans', pieces: ['tshirt.wit', 'denim_jasje.jeans', 'baggy_jeans.lichtjeans', 'canvas_sneakers.wit'] },
  { id: 'stud_olijf', label: 'Student: olijfgroen', desc: 'Olijfgroen jasje over een shirt, met cargobroek', pieces: ['henley.wit', 'olijf_jasje.olijf', 'cargo_wijd.zwart', 'dad_sneakers.wit'] },
  // badkleding
  { id: 'bad_zwembroek', label: 'Strand: zwembroek', desc: 'Boardshort en teenslippers, met een handdoek', pieces: ['zwembroek_board.turquoise', 'teenslippers.zwart', 'handdoek.wit', 'zonnebril.zwart'] },
  { id: 'bad_bikini', label: 'Strand: bikini', desc: 'Triangeltop met hoge taille, onder een zonnehoed', pieces: ['bikinitop_triangel.koraal', 'bikinibroekje_hoog.koraal', 'jelly_sandalen.roze', 'zonnebril.zwart'] },
  { id: 'bad_badpak', label: 'Strand: badpak', desc: 'Voor baantjes, met zwembril', pieces: ['badpak.marine', 'zwembril.zwart', 'teenslippers.marine'] },
  // bejaarden
  { id: 'oud_heer_vest', label: 'Bejaarde heer: vest en platte pet', desc: 'Vest, overhemd en nette broek, met een stok', pieces: ['overhemd.lichtblauw', 'vest_gebreid.marine', 'lichte_broek.zand', 'comfortschoenen.wit', 'platte_pet_zomer.grijs', 'wandelstok.donkerbruin'] },
  { id: 'oud_dame_blouse', label: 'Bejaarde dame: bloemenblouse', desc: 'Bloemenblouse met lichte broek, op witte instappers', pieces: ['blouse_bloem.roze', 'lichte_broek.creme', 'witte_instappers.wit', 'sjaaltje.creme', 'tote.creme'] },
  { id: 'oud_pullover', label: 'Bejaarde: pullover over overhemd', desc: 'V-hals over een lichtblauw overhemd', pieces: ['pullover_v.grijs', 'pantalon.grijs', 'nette_schoenen.schoenzwart', 'baret.marine'] },
  { id: 'oud_rollator', label: 'Bejaarde dame: rollator', desc: 'Marinevest met lichte rok, achter een rollator', pieces: ['blouse_dier.creme', 'vest_marine.marine', 'rokje_plooi_lang.creme', 'comfortschoenen.wit', 'rollator.grijs'] },
  { id: 'oud_ritsjas', label: 'Bejaarde heer: lichte ritsjas', desc: 'Dun, met platte pet en een stok', pieces: ['polo.lichtblauw', 'lichte_ritsjas.zand', 'lichte_broek.creme', 'nette_schoenen.donkerbruin', 'platpet.kaki', 'wandelstok.donkerbruin'] },
  // sport
  { id: 'sport_hardloop', label: 'Hardloper', desc: 'Singlet met hardloopshort, en een bidon erbij', pieces: ['singlet.felrood', 'hardloopshort.marine', 'hardloopschoen.oranje', 'hoofdband.wit', 'sportsokken.wit', 'bidon.wit'] },
  { id: 'sport_yoga', label: 'Yogales', desc: 'Sport-bh, 7/8-legging en yogamat', pieces: ['sportbh_racerback.lavendel', 'legging_78.zwart', 'slides.zwart', 'yogamat.lavendel'] },
  { id: 'sport_compressie', label: 'Sportschool', desc: 'Compressieshirt en sportlegging', pieces: ['compressieshirt.zwart', 'sportlegging.zwart', 'mesh_veterschoenen.grijs', 'heupgordel.zwart', 'herbruikfles.wit'] },
];

// ------------------------------------------------------------------------------------------------ onderscheid
// Elk stuk een eigen vorm (kleding_uniek_test.mjs): extra volumeparameters per stuk bovenop de rij hierboven (veters, bandjes, kwastjes, neuskappen, zijstrepen, kragen, spitse neuzen,
// panelen, maten van brillen en handschoenen). Alleen vorm en detail; prijs, kleuren en advies blijven in de rij.
const OND = {
  // schoenen
  canvas_sneakers: { lace: 5, toecap: true }, tennisschoenen: { lace: 3, stripe: true }, slipons: { strap: 0.5 }, retro_sneakers: { lace: 4, stripe: true, heelTab: true },
  mesh_veterschoenen: { lace: 5, heelTab: true }, hightops: { lace: 6, collar: true }, loafers: { strap: 0.6 }, witte_instappers: { toecap: true, pointed: true }, bootschoenen: { lace: 2, heelTab: true },
  mary_janes: { strap: 0.5, ankleBand: true }, ballerinas: { tassel: true }, pantoffels: { collar: true }, espadrilles: { ankleBand: true, strap: 0.45 }, klompjes: { soleH: 0.045, toecap: true, pointed: true },
  teenslippers: { thong: true }, gladiatorsandaal: { ankleBand: true, heelStrap: true }, jelly_sandalen: { strap: 0.3, thong: true },
  pumps_h2: { pointed: true }, pumps_h4: { pointed: true }, pumps_h6: { pointed: true }, pumps_h9: { pointed: true }, pumps_h12: { pointed: true },
  slingback_h2: { heelStrap: true }, slingback_h4: { heelStrap: true }, slingback_h6: { heelStrap: true }, slingback_h9: { heelStrap: true },
  blokhaksandaal_h4: { ankleBand: true, stiletto: false }, blokhaksandaal_h6: { ankleBand: true, stiletto: false }, blokhaksandaal_h9: { ankleBand: true, stiletto: false },
  naaldhaksandaal_h9: { ankleBand: true, heelStrap: true }, naaldhaksandaal_h12: { ankleBand: true, heelStrap: true },
  loafer_hak_h2: { tassel: true }, loafer_hak_h4: { tassel: true }, loafer_hak_h6: { tassel: true },
  // hoeden, brillen, sjaals, tassen, handschoenen, rok, vest, jasje
  baret: { type: 'baret' }, platte_pet_zomer: { type: 'platpet', peak: 0.075, seams: true }, zwembril: { shades: false, hwK: 1.3, hhK: 1.3, rimK: 2, templeK: 2 }, sportbril: { hwK: 1.7, hhK: 0.8, rimK: 1.4 },
  sjaaltje: { kind: 'nekdoek', knot: true, long: 0.2 }, tote: { type: 'tote', big: true },
  yogamat: { type: 'mat' }, tennisrokje: { len: 'kort', flare: 0.1, waist: 0.24, pleats: true },
  vest_marine: { collar: 'rond', buttons: 6, hem: -0.06 }, olijf_jasje: { hem: -0.06, buttons: 4, collar: 'opstaand' },
  lichte_broek: { len: 'driekwart', wide: 'recht', belt: true },
};
for (const r of CAT_ROWS) { const o = OND[r[0]]; if (o && r[9]) r[9] = [r[9][0], { ...r[9][1], ...o }, ...r[9].slice(2)]; }

// ------------------------------------------------------------------------------------------------ afgeleiden
export const CAT_ITEMS = CAT_ROWS.map((r) => r.slice(0, 9));
export const CAT_VOLUME = Object.fromEntries(CAT_ROWS.filter((r) => r[9]).map((r) => [r[0], r[9]]));
export const CAT_META = Object.fromEntries(CAT_ROWS.map((r) => [r[0], r[10]]));
// advies per leeftijd (kans voor NPC's; geen filter): { student, volwassen, bejaard }
export const adviesVan = (id) => { const m = CAT_META[id]; return m ? { student: m.a[0], volwassen: m.a[1], bejaard: m.a[2] } : null; };
