// Kleding-generator (#1151, blok C): een outfit uit een recept per rol, met een kleurstrategie, hooguit een patroonstuk, contrast tussen boven en onder en een weerverdeling.
// PUUR en deterministisch (Samen spelen): de keuze hangt alleen af van GEDEELDE invoer: seed, rol, leeftijdscategorie, buurt, speluur en de weerklasse (kledingweer). Geen
// Math.random, geen Date.now, geen lokale instellingen (grafische stand, perfoff, kledingverberg, LOD, menigtegrootte): die veranderen alleen het detailniveau van het model,
// nooit welke stukken of kleuren een figuur draagt. De weerklasse komt NIET uit het lokale weerobject (de gast ontvangt het weer van de host met vertraging, coopweer.js) maar
// uit speldag en uur (weerklasseVan): elke client leidt dezelfde klasse af. Alle kleding past op elk lichaam: de categorie 'heren'/'dames' (meta.cat) is alleen een zacht gewicht.
import { rng } from './clothing.js';
import { ITEM_BY_ID, parsePiece, colorHex } from './clothingdata.js';
import { npcOutfit } from './clothing.js';
import { migreerLeeftijd } from './leeftijd.js';
import { CAT_META } from './kledingcatalogus.js';

// ---- weer: klassen en de kans op dikke of warme kleding (zomer: weinig bij mooi weer, veel bij regen, onweer, wind en koel weer)
export const WEERKLASSEN = Object.freeze(['mooi', 'wolkig', 'koel', 'wind', 'regen', 'onweer']);
const WEER_KANS = { mooi: 0.45, wolkig: 0.2, koel: 0.12, wind: 0.09, regen: 0.1, onweer: 0.04 };   // verdeling over een zomer
const DIK_FACTOR = { mooi: 0.06, wolkig: 0.3, koel: 1.5, wind: 1.7, regen: 1.6, onweer: 1.9 };
const hash = (...p) => { let h = 2166136261; for (const c of p.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
// De weerklasse voor kleding: een geldige gedeelde sleutel ('mooi' ...) geldt zelf; anders afgeleid uit speldag en uur (blokken van 3 uur), gelijk op elke client.
export function weerklasseVan(dag = 0, uur = 12) {
  let r = hash('weer', Math.floor(Number(dag) || 0), Math.floor((Number(uur) || 0) / 3)), s = 0;
  for (const k of WEERKLASSEN) { s += WEER_KANS[k]; if (r < s) return k; }
  return 'mooi';
}
export function kledingweer(weer, uur = 12, dag = 0) {
  const k = typeof weer === 'string' && WEERKLASSEN.includes(weer) ? weer : weerklasseVan(dag, uur);
  return { klasse: k, dik: Math.min(1, DIK_FACTOR[k] * 0.4), nat: k === 'regen' || k === 'onweer', uur };
}
// Dikke of warme stukken: bij mooi weer zelden (5 tot 10%), bij slecht weer vaak (40 tot 70%).
const ACCEPT = { mooi: 0.18, wolkig: 0.35, koel: 0.55, wind: 0.6, regen: 0.6, onweer: 0.65 }, BOOST = { koel: 0.25, wind: 0.3, regen: 0.35, onweer: 0.4, mooi: 0, wolkig: 0 };
export const DIK = new Set(['trench', 'gewatteerde_jas', 'teddy_jas', 'leren_jack', 'regenjas', 'lange_jas', 'colbert', 'cardigan', 'gebreid_vest_kort', 'oversized_sweater', 'oversized_hoodie', 'hoodie', 'vest_gebreid', 'vest_marine', 'lichte_ritsjas', 'olijf_jasje', 'denim_jasje', 'trackjacket', 'trackjacket_dun', 'trui', 'pullover_v', 'werkjack', 'jack', 'korte_jas', 'visserstrui', 'zomerjas']);

// ---- kleuren
const HUE = { felrood: 0, rood: 0, bordeaux: 0, koraal: 0.5, roest: 1, oranje: 1, terracotta: 1, perzik: 1, mosterd: 2, geel: 2, olijf: 2.5, groen: 3, bos: 3, saliegroen: 3, mint: 3.5, turquoise: 4, petrol: 4, lichtblauw: 5, blauw: 5, zeeblauw: 5, jeans: 5, lichtjeans: 5, nachtblauw: 5, marine: 5, lila: 6, lavendel: 6, paars: 6, roze: 7, knalroze: 7 };
const NEUT = new Set(['wit', 'zwart', 'diepzwart', 'inktzwart', 'schoenzwart', 'grijs', 'lichtgrijs', 'antraciet', 'creme', 'ecru', 'marine', 'zand', 'taupe', 'zilver']);
const AARDE = new Set(['olijf', 'kaki', 'zand', 'bruin', 'donkerbruin', 'camel', 'terracotta', 'creme', 'cognac', 'saliegroen', 'espresso', 'bos', 'wit', 'zwart', 'ecru', 'roest']);
const LOUD = new Set(['felrood', 'knalroze', 'geel', 'oranje', 'turquoise', 'mosterd']);
const hueDist = (a, b) => { const d = Math.abs(a - b) % 8; return Math.min(d, 8 - d); };
const luma = (id) => { const h = colorHex(id); return (0.2126 * ((h >> 16) & 255) + 0.7152 * ((h >> 8) & 255) + 0.0722 * (h & 255)) / 255; };
const STRATEGIEEN = ['neutraal', 'mono', 'analoog', 'compl', 'denim', 'aarde'];

// ---- recepten: 'slot:stuk|stuk|-' (een streepje = niets), strategie, rol. Elk stuk heeft zijn gewicht uit het advies van de leeftijd.
const REC = {
  student: [
    ['top:oversized_hoodie|oversized_sweater; bottom:baggy_jeans|cargo_wijd; shoes:dad_sneakers|retro_sneakers|canvas_sneakers; back:rugzak_student; hat:-|sportpet', 'aarde'],
    ['top:henley|breton_shirt|tshirt; outer:-|olijf_jasje|denim_jasje; bottom:wijde_broek|cargo_wijd; shoes:loafers|canvas_sneakers; back:rugzak_student|tote', 'neutraal'],
    ['top:crop_longsleeve|crop_cami; bottom:sweatshort|legging_hoog|baggy_jeans; shoes:canvas_sneakers|slipons; hat:-|haarband', 'analoog'],
    ['top:crop_cami|halter_bloem; bottom:baggy_jeans|rokje_ruches; shoes:slides|teenslippers; hat:bucket_hat|-; back:tote', 'compl'],
    ['top:sportbh_racerback|technisch_shirt; bottom:legging_hoog|bikeshort|sportlegging; shoes:slipons|hardloopschoen; hat:-|haarband', 'mono'],
    ['top:tshirt|slogan_shirt|print_shirt; outer:trackjacket|trackjacket_dun|leren_jack; bottom:baggy_jeans|wijde_broek; shoes:retro_sneakers|loafers', 'neutraal'],
    ['top:oversized_sweater|crop_longsleeve|tshirt; bottom:rokje_plooi|rokje_ruches|tennisrokje; shoes:canvas_sneakers|dad_sneakers|mary_janes; back:tote', 'analoog'],
    ['top:zomerjurkje_bloem|halter_minijurk; shoes:canvas_sneakers|mules|espadrilles; back:tote|-', 'mono'],
    ['outer:trench|olijf_jasje; top:tshirt|henley; bottom:cargo_wijd|wijde_broek|baggy_jeans; shoes:canvas_sneakers|loafers; hat:sportpet|-', 'aarde'],
    ['top:tshirt; outer:cardigan|gebreid_vest_kort; bottom:legging_hoog|baggy_jeans_gescheurd; shoes:slipons|teenslippers; back:tote; hat:haarband|-', 'neutraal'],
    ['top:technisch_shirt|tshirt; bottom:sweatshort|legging_hoog|hardloopshort; shoes:hardloopschoen|mesh_veterschoenen; back:-|rugzak_student; prop:herbruikfles|bidon|-', 'mono'],
    ['top:linnen_overhemd|polo; bottom:linnen_broek|cargo_kort|korte_broek; shoes:espadrilles|sportsandaal|canvas_sneakers; hat:bucket_hat|-; prop:koffiebeker|-', 'aarde'],
  ],
  volwassen: [
    ['top:polo|overhemd; bottom:chino|pantalon; shoes:loafers|nette_schoenen|bootschoenen', 'neutraal'],
    ['top:tshirt|henley; outer:-|lichte_ritsjas|denim_jasje; bottom:jeans|chino; shoes:canvas_sneakers|mesh_veterschoenen; back:schoudertas|-', 'denim'],
    ['top:blouse_bloem|blouse|overhemd; bottom:pantalon|wijde_broek|rokje_plooi_lang; shoes:ballerinas|mules|loafers; back:schoudertas|tote', 'analoog'],
    ['top:zomerhemd|linnen_overhemd; bottom:linnen_broek|bermuda|chino; shoes:espadrilles|bootschoenen|sportsandaal; hat:-|zonnehoed', 'aarde'],
    ['top:overhemd; outer:colbert|-; bottom:pantalon; shoes:nette_schoenen|loafers; wrist:horloge', 'neutraal'],
    ['top:zomerjurkje_bloem|jurk; shoes:ballerinas|sleehak_h4|espadrilles; back:schoudertas', 'mono'],
    ['top:tshirt|lange_mouw; outer:werkjack|-; bottom:werkbroek|jeans; shoes:wandelschoen|veiligheidsschoen|laarzen', 'aarde'],
    ['top:trui|pullover_v; bottom:chino|jeans; shoes:bootschoenen|loafers|comfortschoenen; hat:platte_pet_zomer|-; back:rugzak', 'compl'],
  ],
  bejaard: [
    ['top:overhemd; outer:vest_gebreid|vest_marine; bottom:lichte_broek|pantalon; shoes:comfortschoenen|nette_schoenen; hat:platte_pet_zomer|platpet; prop:wandelstok|-', 'neutraal'],
    ['top:blouse_bloem|blouse_dier; bottom:lichte_broek|rokje_plooi_lang; shoes:witte_instappers|comfortschoenen; neck:sjaaltje|-; back:tote|schoudertas', 'analoog'],
    ['top:polo; outer:lichte_ritsjas; bottom:pantalon|lichte_broek; shoes:nette_schoenen|comfortschoenen; hat:platpet|baret; prop:wandelstok|-', 'neutraal'],
    ['top:pullover_v; bottom:pantalon; shoes:loafers|nette_schoenen; hat:baret|-', 'mono'],
    ['top:zomerjurkje_bloem|jurk; outer:cardigan|-; shoes:witte_instappers|comfortschoenen; back:tote; prop:rollator|-', 'analoog'],
    ['top:overhemd|zomerhemd; bottom:chino|lichte_broek; shoes:bootschoenen|comfortschoenen; hat:zonnehoed|platte_pet_zomer; prop:wandelstok|-', 'aarde'],
  ],
  sport: [
    ['top:singlet|technisch_shirt; bottom:hardloopshort; shoes:hardloopschoen; hat:hoofdband|-; legs:sportsokken; prop:bidon|-', 'mono'],
    ['top:sportbh_racerback|crop_top_sport; bottom:legging_78|sportlegging; shoes:slides|slipons; back:yogamat', 'mono'],
    ['top:wielershirt; bottom:wielerbroek; hat:fietshelm; hands:fietshandschoen; shoes:hardloopschoen; prop:bidon', 'neutraal'],
    ['top:polo; bottom:tennisrokje|voetbalshort_vrij; shoes:tennisschoenen; hat:sportpet|-', 'neutraal'],
    ['top:compressieshirt; bottom:sportlegging|trainingsbroek_dun; shoes:mesh_veterschoenen; back:heupgordel|-; prop:herbruikfles', 'mono'],
  ],
  strand: [
    ['top:-|singlet; bottom:zwembroek_board|zwembroek_boxer; shoes:teenslippers|slides; neck:handdoek|-; glasses:zonnebril|-', 'analoog'],
    ['top:bikinitop_triangel|bikinitop_bandeau|bikinitop_sport; bottom:bikinibroekje|bikinibroekje_hoog; shoes:jelly_sandalen|teenslippers|slides; glasses:zonnebril|-; hat:bucket_hat|-', 'mono'],
    ['bottom:badpak; shoes:teenslippers; glasses:zwembril|zonnebril|-; neck:handdoek|-', 'mono'],
    ['top:tshirt|singlet; bottom:bermuda|zwembroek_board; shoes:slides|sportsandaal; hat:zonnehoed|-; glasses:zonnebril', 'aarde'],
  ],
};
export const ROLLEN_GENERATOR = Object.freeze([...Object.keys(REC), 'supporter', 'politie', 'brandweer', 'ambulance', 'gemeente', 'voetganger']);
export const RECEPT_TELLING = Object.freeze(Object.fromEntries(Object.entries(REC).map(([k, v]) => [k, v.length])));
const parseRecept = (s) => s.split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const [slot, l] = x.split(':'); return [slot, l.split('|')]; });
const SLOT_VOLGORDE = ['top', 'outer', 'bottom', 'shoes', 'hat', 'neck', 'back', 'glasses', 'wrist', 'hands', 'legs', 'prop'];

const patroonStuk = (id) => { const m = CAT_META[id]; return !!(m && m.stof && m.stof.startsWith('print_')) || id === 'breton_shirt' || id === 'bandshirt' || id === 'visserstrui'; };
const catLabel = (id) => (CAT_META[id] ? CAT_META[id].cat : 'uni');
const gewichtVan = (id, lft, klasse, lijf) => {
  const it = ITEM_BY_ID[id]; if (!it) return 0;
  let w = it.advies ? Math.max(0.03, it.advies[lft] ?? 0.5) : 0.5;
  if (DIK.has(id)) w *= DIK_FACTOR[klasse];
  if (lijf && catLabel(id) !== 'uni' && catLabel(id) !== lijf) w *= 0.3;   // alleen een zacht gewicht: alles past op elk lichaam
  return w;
};
const kies = (lijst, r) => { const t = lijst.reduce((a, e) => a + e[1], 0); let x = r() * t; for (const e of lijst) { x -= e[1]; if (x < 0) return e[0]; } return lijst[lijst.length - 1][0]; };

// De outfit: { worn (slot -> 'stuk.kleur'), recept (index), strategie, klasse }. Dezelfde invoer geeft altijd dezelfde uitkomst.
// rol: student | volwassen | bejaard | sport | strand | supporter | politie | brandweer | ambulance | gemeente | voetganger (= volwassen); weer: klasse of null; uur 0 tot 24;
// buurt: tekst (alleen als zaad: dezelfde straat, dezelfde sfeer); leeftijd: student | volwassen | bejaard; opts.lijf: 'heren' | 'dames' (zacht gewicht), opts.dag: speldag.
export function outfitGenerator(rol, seed = 1, weer = null, uur = 12, buurt = '', leeftijd = 'volwassen', opts = {}) {
  const lft = ['student', 'volwassen', 'bejaard'].includes(leeftijd) ? leeftijd : (() => { const m = migreerLeeftijd(leeftijd); return m === 'kind' ? 'student' : m; })();
  const kw = kledingweer(weer, uur, opts.dag || 0), klasse = kw.klasse;
  if (['supporter', 'politie', 'brandweer', 'ambulance', 'gemeente'].includes(rol)) {   // vaste uniformen: de pool met zijn kleurvarianten (outfitdefs.js)
    const pool = rol === 'gemeente' ? 'gemeentewerker' : rol === 'ambulance' ? 'ambulancedienst' : rol;
    return { worn: npcOutfit(seed, pool, { hot: klasse === 'mooi', rain: kw.nat, area: buurt }), recept: 0, strategie: 'uniform', klasse };
  }
  const groep = rol === 'voetganger' ? 'volwassen' : REC[rol] ? rol : lft;
  const zomerRol = rol === 'sport' || rol === 'strand', r = rng(`gen|${seed}|${groep}|${lft}|${buurt}|${klasse}|${Math.floor(uur)}`);
  const lijst = REC[groep], ri = Math.floor(r() * lijst.length), [tekst, strat0] = lijst[ri];
  const strategie = r() < 0.25 ? STRATEGIEEN[Math.floor(r() * STRATEGIEEN.length)] : strat0;
  const slots = parseRecept(tekst);
  const baseHue = Math.floor(r() * 8), accentHue = (baseHue + 4) % 8, kandidaten = slots.filter(([s]) => ['top', 'outer', 'hat', 'back', 'shoes'].includes(s)), accent = kandidaten.length ? kandidaten[Math.floor(r() * kandidaten.length)][0] : 'top';
  const worn = {}, gekozen = {};
  for (const [slot, ids] of slots) {
    let lijst2 = ids.map((id) => [id, id === '-' ? (slot === 'outer' ? 0.6 * (1 - kw.dik * 0.5) + 0.2 : 0.9) : gewichtVan(id, lft, klasse, opts.lijf)]).filter((e) => e[1] > 0);
    // bij slecht weer vaker een jas (regenjas) als het recept er geen heeft
    const id = kies(lijst2, r);
    if (id === '-') { if (slot === 'outer' && kw.nat && r() < 0.35) gekozen.outer = 'regenjas'; continue; }
    // dikke of warme stukken: bij mooi weer 5 tot 10%, bij slecht weer 40 tot 70% (de kans na de keuze, zodat een recept met alleen dikke stukken ook luchtig kan zijn)
    if (DIK.has(id) && r() > ACCEPT[klasse]) { if (slot === 'top') gekozen.top = ids.find((x) => x !== '-' && !DIK.has(x)) || 'tshirt'; continue; }
    gekozen[slot] = id;
  }
  if (!zomerRol && ACCEPT[klasse] >= 0.5 && !Object.values(gekozen).some((x) => DIK.has(x)) && r() < BOOST[klasse] && !gekozen.outer) gekozen.outer = kw.nat ? 'regenjas' : ['lichte_ritsjas', 'denim_jasje', 'cardigan', 'olijf_jasje'][Math.floor(r() * 4)];
  // een recept met een jurk heeft geen onderstuk; zonder onderstuk (en zonder badpak) een jeans
  const dress = gekozen.top && ITEM_BY_ID[gekozen.top].kind === 'dress';
  // hooguit één patroonstuk: het tweede wordt het eerste effen alternatief uit het recept (anders het stuk weg als het een accessoire is)
  let patronen = 0;
  for (const slot of SLOT_VOLGORDE) {
    const id = gekozen[slot]; if (!id || !patroonStuk(id)) continue;
    if (++patronen > 1) { const alt = (slots.find(([s]) => s === slot) || [0, []])[1].find((x) => x !== '-' && !patroonStuk(x)); if (alt) gekozen[slot] = alt; else delete gekozen[slot]; }
  }
  const kleurVan = (slot, id) => {
    const it = ITEM_BY_ID[id], cols = it.colors, isAcc = slot === accent;
    let ok = cols;
    if (strategie === 'neutraal') ok = cols.filter((c) => (isAcc ? HUE[c] !== undefined && hueDist(HUE[c], accentHue) <= 1.5 && !NEUT.has(c) : NEUT.has(c)));
    else if (strategie === 'mono') ok = cols.filter((c) => NEUT.has(c) || (HUE[c] !== undefined && hueDist(HUE[c], baseHue) <= 1));
    else if (strategie === 'analoog') ok = cols.filter((c) => NEUT.has(c) || (HUE[c] !== undefined && hueDist(HUE[c], baseHue) <= 1.5));
    else if (strategie === 'compl') ok = cols.filter((c) => (isAcc ? HUE[c] !== undefined && hueDist(HUE[c], accentHue) <= 1.5 : NEUT.has(c) || (HUE[c] !== undefined && hueDist(HUE[c], baseHue) <= 1)));
    else if (strategie === 'denim') ok = cols.filter((c) => (slot === 'bottom' ? /jeans/.test(c) : slot === 'top' ? c === 'wit' || c === 'creme' : NEUT.has(c)));
    else if (strategie === 'aarde') ok = cols.filter((c) => AARDE.has(c));
    if (!ok.length) ok = cols.filter((c) => NEUT.has(c));
    if (!ok.length) ok = cols;
    return ok[Math.floor(r() * ok.length)];
  };
  for (const slot of SLOT_VOLGORDE) if (gekozen[slot]) worn[slot] = `${gekozen[slot]}.${kleurVan(slot, gekozen[slot])}`;
  if (!worn.bottom && !dress) worn.bottom = `jeans.${['jeans', 'nachtblauw', 'antraciet', 'zwart'][Math.floor(r() * 4)]}`;
  if (!worn.shoes) worn.shoes = 'gympen.wit';
  // contrast tussen boven en onder: te weinig verschil in helderheid, dan de broek of rok een andere kleur van dezelfde soort (behalve een bewuste mono-look)
  const hoofd = (worn.outer || worn.top) && parsePiece(worn.outer || worn.top), onder = worn.bottom && parsePiece(worn.bottom);
  if (hoofd && onder && strategie !== 'mono' && Math.abs(luma(hoofd.color) - luma(onder.color)) < 0.12) {
    const beter = onder.item.colors.filter((c) => Math.abs(luma(hoofd.color) - luma(c)) >= 0.12 && (strategie !== 'aarde' || AARDE.has(c)) && (strategie !== 'denim' || /jeans|zwart|antraciet/.test(c)));
    if (beter.length) worn.bottom = `${onder.item.id}.${beter[Math.floor(r() * beter.length)]}`;
  }
  // geen schreeuwende combinaties: hooguit één felle kleur; de volgende wordt een neutrale of rustige kleur van hetzelfde stuk
  let fel = 0;
  for (const slot of SLOT_VOLGORDE) {
    const x = worn[slot] && parsePiece(worn[slot]); if (!x || !LOUD.has(x.color)) continue;
    if (++fel > 1) { const rustig = x.item.colors.filter((c) => !LOUD.has(c) && (NEUT.has(c) || AARDE.has(c))), zacht = rustig.length ? rustig : x.item.colors.filter((c) => !LOUD.has(c)); if (zacht.length) worn[slot] = `${x.item.id}.${zacht[Math.floor(r() * zacht.length)]}`; }
  }
  return { worn, recept: ri, strategie, klasse };
}

// Zes tot acht startlooks voor Tammo of Tessa (karaktermaker, v077-x-maker): vaste zaden, studentenleeftijd, mooi weer, zacht gewicht naar het lijf. De speler kiest altijd alles.
export function startLooks(karakter = 'tammo', n = 8) {
  const lijf = karakter === 'tessa' || karakter === 'anita' ? 'dames' : 'heren', out = [], gezien = new Set();
  for (let z = 1; out.length < Math.min(8, Math.max(6, n)) && z < 400; z++) {
    const g = outfitGenerator('student', (hash('start', karakter, z) * 1e9) | 0, 'mooi', 14, 'start', 'student', { lijf });
    const sleutel = g.recept + '|' + g.strategie;
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel); out.push({ id: `${karakter}_start_${out.length + 1}`, seed: z, ...g });
  }
  return out;
}
