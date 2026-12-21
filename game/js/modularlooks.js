// Van een bestaande look (buildPersonMesh-opties: shirt, skin, hair, variant, pants, shoes, hairStyle, look.top/bottom/shoeType/hat,
// character) naar een modulaire look (modularpeople.js, ADR 0052): welk hoofd, welke romp, benen en voeten van de rig, in welke
// kleuren, en een pet als die erbij hoort. Zo houden Tammo, Tessa, Jelle en de bijrollen hun kleding-identiteit op de nieuwe mensen.
// Pure data en logica, zonder three.js. Ontbreekt een deel in de rig, dan kiest de mapper het eerstvolgende uit de lijst.
import { BASE_UNDER } from './kledingvolume.js';
import { ensureCoverage, hideSpec } from './volumedefs.js';


// Per rig: per kledingsoort de delen in volgorde van voorkeur (deel-id's uit game/models/mensen/<rig>.json).
// Dekt de hele kledingcatalogus (clothing.js KIND_LOOK: top, bottom, shoeType, hat; clothinghair.js HAIR_STYLE_IDS); scripts/modularlooks_test.mjs
// controleert dat elk stuk, elk kapsel en elk lichaam een geldige modulaire look geeft.
// Casual2_Head heeft een paardenstaart in het pack (haar tot 12 cm achter en 11 cm onder de kruin): een kort kapsel krijgt hem dus niet (Tammo had ineens een staart, #1351)
const MAN_SHORT = ['Suit_Head', 'Casual_Head', 'Beach_Head'], MAN_CURLY = ['Beach_Head', 'Casual_Head'], MAN_LONG = ['Casual_Head', 'Beach_Head'];
const VR_LONG = ['Casual_Head', 'Suit_Head', 'Formad_Head'], VR_SHORT = ['Formad_Head', 'Casual_Head', 'Suit_Head'];
export const PART_MAP = {
  man: {
    hoofd: { short: MAN_SHORT, buzz: ['Suit_Head', 'Casual_Head'], bald: ['Suit_Head', 'Worker_Head'], quiff: MAN_SHORT, undercut: MAN_SHORT, fringe: MAN_SHORT,
      curly: MAN_CURLY, afro: MAN_CURLY, wavy: MAN_CURLY, long: MAN_LONG, ponytail: MAN_LONG, braid: MAN_LONG, bun: MAN_LONG, pigtails: MAN_LONG,
      bob: MAN_LONG, pixie: MAN_SHORT, mohawk: ['Punk_Head'], default: ['Suit_Head', 'Casual_Head', 'Beach_Head', 'Casual2_Head'] },
    romp: { police: ['Suit_Body'], blazer: ['Suit_Body'], suit: ['Suit_Body'], coat: ['Suit_Body'], raincoat: ['Suit_Body'], jacket: ['Casual_Body'], hoodie: ['Casual_Body'],
      sweater: ['Casual_Body'], longsleeve: ['Casual_Body'], cardigan: ['Casual2_Body'], tee: ['Casual2_Body'], tshirt: ['Casual2_Body'], shirt: ['Casual2_Body'],
      dress: ['Casual2_Body'], swim: ['Beach_Body'], default: ['Casual2_Body'] },
    // Casual_Legs (de hoodie-figuur) is een korte broek; een spijkerbroek is Casual2_Legs
    benen: { jeans: ['Casual2_Legs', 'Worker_Legs'], trousers: ['Suit_Legs'], shorts: ['Casual_Legs', 'Beach_Legs'], skirt: ['Casual2_Legs'], dress: ['Casual2_Legs'], swim: ['Beach_Legs'], default: ['Casual2_Legs'] },
    voeten: { sneaker: ['Casual2_Feet', 'Casual_Feet'], cleat: ['Casual2_Feet', 'Casual_Feet'], leather: ['Suit_Feet'], boot: ['Worker_Feet'], sandal: ['Beach_Feet'], default: ['Casual_Feet'] },
  },
  vrouw: {
    hoofd: { long: ['Casual_Head', 'Suit_Head'], wavy: VR_LONG, ponytail: VR_LONG, pigtails: VR_LONG, braid: VR_LONG, curly: ['Formad_Head', 'Casual_Head'], afro: ['Formad_Head'],
      bun: ['Adventurer_Head'], short: VR_SHORT, bob: VR_SHORT, pixie: VR_SHORT, fringe: VR_SHORT, quiff: VR_SHORT, undercut: VR_SHORT, buzz: VR_SHORT, bald: VR_SHORT,
      mohawk: ['Punk_Head'], default: ['Casual_Head'] },
    // Formal_Body en Casual_Body zijn topjes zonder mouwen; een jas, vest, trui of colbert is Suit_Body (in de kleur van de look)
    romp: { police: ['Suit_Body'], blazer: ['Suit_Body'], suit: ['Suit_Body'], coat: ['Suit_Body'], raincoat: ['Suit_Body'], jacket: ['Suit_Body'], hoodie: ['Suit_Body'], sweater: ['Suit_Body'],
      longsleeve: ['Suit_Body'], cardigan: ['Suit_Body'], tee: ['Casual_Body'], tshirt: ['Casual_Body'], top: ['Formal_Body'], dress: ['Formal_Body'], default: ['Casual_Body'] },
    benen: { jeans: ['Casual_Legs'], trousers: ['Suit_Legs', 'Formal_Legs'], skirt: ['Casual_Legs'], dress: ['Casual_Legs'], shorts: ['Casual_Legs'], default: ['Casual_Legs'] },
    voeten: { sneaker: ['Casual_Feet'], cleat: ['Casual_Feet'], leather: ['Suit_Feet', 'Formal_Feet'], boot: ['Adventurer_Feet', 'Worker_Feet'], default: ['Casual_Feet'] },
  },
};
// Hoeden die als pet op het hoofd komen (modularpeople.js bouwt een lage koepel met klep op het hoofdbot).
// Kapsels die het pack niet als hoofd heeft: ze komen als staart, vlecht of knot op het hoofdbot (modularpeople.js tailGeometry).
const TAIL_KINDS = new Set(['ponytail', 'braid', 'pigtails', 'bun', 'long']);   // long: een lange haarlaag tot halverwege de rug (het pack-haar reikt maar tot de schouders)
const CAPS = new Set(['cap', 'tammo', 'beanie', 'flatcap', 'police']);
// het blauw van het uniform (zelfde tint als models3d_people.js COP_NAVY)
export const COP_NAVY = 0x1d2433;

const hashf = (seed, k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
// Natuurlijke haarkleuren (donkerbruin tot blond en rossig) en huidtinten (licht tot donker, gewogen naar de straat), per zaad.
const HAIRS = [0x2a1d14, 0x3b2a1e, 0x5a3d26, 0x7a5636, 0x9c7a4c, 0xb08f5c, 0xcdb485, 0x93462a, 0x1b1b1d, 0x4a3022];
const TONES = [0xf1cfae, 0xe8c09a, 0xe0b48a, 0xd9a47a, 0xcb946a, 0xb07c54, 0x8f5f3e, 0x6e4a32];
const TONE_W = [1, 1.4, 1.4, 1.2, 0.8, 0.5, 0.35, 0.25];
function pickTone(u) { const tot = TONE_W.reduce((x, y) => x + y, 0); let k = u * tot; for (let i = 0; i < TONES.length; i++) { k -= TONE_W[i]; if (k < 0) return TONES[i]; } return TONES[3]; }
const OLD_HAIR = [0x8a8580, 0xb4afa6, 0xd2cec6, 0x6e6a66];
const pick = (rigParts, list) => { for (const id of list) if (rigParts.has(id)) return id; return null; };

// Eén van de passende delen: de eerste twee zijn de beste (de rest is een minder passende terugval), dus hash over de eerste twee.
const pickVary = (rigParts, list, u, wide) => { const ok = [...new Set(list)].filter((id) => rigParts.has(id)); if (!ok.length) return null; const n = wide ? Math.min(ok.length, 4) : Math.min(ok.length, 2); return ok[Math.floor(u * n) % n]; };
// appearance = wat buildPersonMesh krijgt (een vaste look zoals TAMMO_APPEARANCE of JELLE_LOOK). partIds = Set van de deel-id's van
// de rig (modularpeople.js levert ze). Geeft { rig, parts, skin, shirt, hair, pants, cap, capColor, old } of null als het niet kan.
export function lookFromAppearance(a, partIds) {
  if (!a) return null;
  const L = a.look || {};
  const female = a.variant === 'female';
  const rig = female ? 'vrouw' : 'man';
  const M = PART_MAP[rig];
  const ids = partIds && partIds[rig];
  if (!ids) return null;
  // politie: uniformjas, pantalon en nette schoenen in het blauw van het korps, de politiepet en de uniformdetails (modularwear.js)
  // (het eigen model herkent een agent aan het shirt in het korpsblauw, models3d_people.js COP_BLUE en COP_CAR_BLUE)
  const cop = !a.character && !!(a.cop || L.top === 'police' || a.shirt === 0x1c3fae || a.shirt === 0x1f3f8f);
  let top = cop ? 'police' : L.top || (a.character === 'tammo' ? 'jacket' : a.character === 'anita' ? 'coat' : null);
  let bottom = cop ? 'trousers' : L.bottom || (a.character ? 'jeans' : null);
  let shoe = cop ? 'leather' : L.shoeType || (a.character === 'tammo' ? 'sneaker' : a.character === 'anita' ? 'boot' : null);
  const hairStyle = a.hairStyle || L.hairStyle || (cop && !female ? 'buzz' : null);
  if (L.bottom === 'dress') top = 'dress';
  // a.vary (gewone figuren, geen verhaalfiguur): kies uit de passende delen op het zaad, zodat niet elke 'korte haar' hetzelfde hoofd is
  const SLOT_K = { hoofd: 61, romp: 62, benen: 63, voeten: 64 };
  const choose = (slot, kind) => (a.vary && !cop ? pickVary(ids, [...((kind && M[slot][kind]) || []), ...(slot === 'hoofd' && kind && M[slot][kind] ? [] : M[slot].default)], hashf(a.seed ?? 1, SLOT_K[slot]), slot === 'hoofd') : pick(ids, [...((kind && M[slot][kind]) || []), ...(slot === 'hoofd' && kind && M[slot][kind] ? [] : M[slot].default)])) || [...ids].find((id) => id.endsWith(slot === 'benen' ? '_Legs' : slot === 'voeten' ? '_Feet' : slot === 'hoofd' ? '_Head' : '_Body'));
  const parts = { hoofd: choose('hoofd', hairStyle), romp: choose('romp', top), benen: choose('benen', bottom), voeten: choose('voeten', shoe) };
  if (!parts.hoofd || !parts.romp || !parts.benen || !parts.voeten) return null;
  // voetbalshirt met patroon, rugnummer en sponsor (footballkit.js): het patroon komt als kledingdeel op de romp (modularwear.js)
  const sb = a.shirtBands, kit = sb && ((sb.bands && sb.bands.length) || (sb.cells && sb.cells.length) || sb.number || sb.sponsor) ? sb : null;
  // kleding die het pack mist (modularwear.js): bril, sjaal, rugzak en schoudertas; de kleur komt uit de look
  const extras = kit ? ['voetbalshirt'] : [], wearParams = {};
  // kleding met volume (#1151, kledingvolume.js): wat een volumemodel heeft vervangt de platte bril, sjaal, tas en handschoen; de rest van de look blijft
  // elke figuur is gekleed: de outfit levert de stukken met volume, wat ontbreekt (bovenstuk, onderstuk, schoenen) komt uit de soorten van de look (volumedefs.js ensureCoverage)
  const covColors = { top: cop ? COP_NAVY : L.topColor ?? a.shirt ?? 0x3f6ea8, bottom: cop ? COP_NAVY : a.pants ?? 0x2f3b52, shoes: a.shoes ?? (cop ? 0x16171a : 0x2a2a2e) };
  const vol = ensureCoverage(!cop && L.volume && L.volume.length ? L.volume : null, cop ? { top: 'police', bottom: 'trousers', shoeType: 'leather' } : L, covColors), volHas = (m) => !!vol && vol.some((e) => e[0] === m);
  if ((L.glasses || L.shades) && !volHas('bril')) { extras.push('bril'); wearParams.bril = { shades: !!L.shades }; }
  if (L.scarf && !volHas('sjaal')) { extras.push('sjaal'); wearParams.sjaal = { color: L.scarfColor, ...(Number.isFinite(L.scarfStripe) ? { stripe: L.scarfStripe, stripes: L.scarfStripes, long: L.scarfLong } : {}) }; }
  if (!volHas('tas') && L.bag === 'backpack') { extras.push('rugzak'); wearParams.rugzak = { color: L.bagColor }; }
  else if (!volHas('tas') && L.bag === 'shoulder') { extras.push('schoudertas'); wearParams.schoudertas = { color: L.bagColor }; }
  // kleding met detail (#1151, outfitdetail.js): patronen, banden, kragen, zakken en helmranden; gewone voorbijgangers (a.vary) krijgen alleen de grote kleurblokken
  if (!cop && L.detail && L.detail.length) { extras.push('outfitdetail'); wearParams.outfitdetail = { detail: L.detail, level: a.vary ? 0 : 1, ...(vol ? { pieces: vol.filter((e) => e[0] === 'torso'), lift: Math.max(0, ...vol.filter((e) => e[0] === 'torso').map((e) => (e[1].ease ?? 0.016) + 0.010)) } : {}) }; }
  // sieraden en kleine kleding (#1611): wat de speler koopt komt als kledingdeel op het lijf (modularwear.js)
  if (!cop) {
    const acc = L.acc || {};
    if (acc.j) { extras.push('ketting'); wearParams.ketting = { kind: acc.j[0], color: acc.j[1] }; }
    if (acc.w) { extras.push('polsband'); wearParams.polsband = { kind: acc.w[0], color: acc.w[1] }; }
    if (acc.h && !volHas('handschoen')) { extras.push('handschoen'); wearParams.handschoen = { kind: acc.h[0], color: acc.h[1] }; }
    if (L.socks != null || L.guard != null) { extras.push('kousen'); wearParams.kousen = { socks: L.socks, guard: L.guard }; }
    if (L.captain != null) { extras.push('aanvoerdersband'); wearParams.aanvoerdersband = { color: L.captain }; }
  }
  // de hoed van de look gaat voor (een uitgeklede Tammo draagt zijn pet niet); zonder look.hat draagt Tammo zijn eigen pet
  // personen uit een zaad (a.vary) krijgen een eigen kop: haarkleur, huidtint (a.skinVary), kaal, baard, uitdrukking en gezichtsvorm
  const vary = !!a.vary && !cop, sd = a.seed ?? 1;
  let hairColor = a.hair, skinColor = a.skin, mood = a.character ? 'vrolijk' : 'neutraal', faceScale = null;
  if (vary) {
    const old = L.age === 'old';
    if (a.hair == null) hairColor = old ? OLD_HAIR[Math.floor(hashf(sd, 20) * OLD_HAIR.length)] : HAIRS[Math.floor(hashf(sd, 70) * HAIRS.length)];
    if (a.skinVary) skinColor = pickTone(hashf(sd, 71));
    const m = hashf(sd, 72);
    mood = m < 0.5 ? 'neutraal' : m < 0.82 ? 'vrolijk' : 'mokkend';
    faceScale = L.age === 'child' ? null : [0.95 + 0.1 * hashf(sd, 73), 0.96 + 0.1 * hashf(sd, 74), 0.94 + 0.12 * hashf(sd, 75)];
    const style = hairStyle || 'default';
    if (!female && !old && style === 'default' && hashf(sd, 76) < 0.06) hairColor = skinColor;   // kaal: het haar in de kleur van de huid
    const wantBeard = L.facial === 'beard' || L.facial === 'moustache' || L.facial === 'goatee' || (!female && (a.role || !a.look) && L.age !== 'child' && hashf(sd, 77) < 0.17);
    if (wantBeard && !female) { const kind = L.facial === 'moustache' ? 'snor' : L.facial === 'goatee' ? 'sik' : hashf(sd, 78) < 0.55 ? 'baard' : hashf(sd, 78) < 0.8 ? 'snor' : 'sik'; extras.push('baard'); wearParams.baard = { kind, color: hairColor }; }
  }
  if (!vary && !cop && (L.facial === 'beard' || L.facial === 'moustache' || L.facial === 'goatee' || L.facial === 'stubble')) {
    extras.push('baard'); wearParams.baard = { kind: L.facial === 'moustache' ? 'snor' : L.facial === 'goatee' ? 'sik' : L.facial === 'stubble' ? 'stoppels' : 'baard', color: hairColor };
  }
  const lvl = a.vary ? 0 : 1, skinHex = skinColor ?? 0xd9a47a;
  const child = L.age === 'child';
  wearParams.basislaag = { skin: skinHex, under: BASE_UNDER[Math.floor(hashf(a.seed ?? 1, 90) * BASE_UNDER.length)], female, child, shirt: covColors.top, shorts: covColors.bottom, level: lvl, hide: child || a.noHide ? null : hideSpec(vol) };   // een kind draagt zijn kleding in de basislaag: daar wordt niets verborgen
  extras.unshift('basislaag');
  if (vol) { extras.push('kledingvolume'); wearParams.kledingvolume = { pieces: vol.map((e) => [e[0], e[0] === 'schoen' ? { ...e[1], skin: skinHex } : e[1], e[2]]), level: lvl }; }   // als laatste: de punten staan achteraan in het lijf-mesh
  const hat = 'hat' in L && !cop ? L.hat : a.character === 'tammo' ? 'tammo' : cop ? 'police' : L.hat;
  return {
    seed: a.seed ?? 1, rig, parts,
    skin: skinColor ?? 0xd9a47a, shirt: cop ? COP_NAVY : L.topColor ?? a.shirt ?? null, hair: a.vary && L.age === 'old' ? OLD_HAIR[Math.floor(hashf(a.seed ?? 1, 20) * OLD_HAIR.length)] : hairColor ?? 0x3b2a1e, pants: cop ? COP_NAVY : a.pants ?? 0x2f3b52,
    capVolume: volHas('hoed'),
    wear: a.noWear ? null : cop ? ['basislaag', 'kledingvolume', 'politiepet', 'politieuniform'] : extras.length ? extras : null, kit, wearParams: cop ? { basislaag: wearParams.basislaag, kledingvolume: wearParams.kledingvolume } : wearParams,
    shoes: a.shoes ?? null,   // schoenkleur uit de kleding (clothing.js outfitToLook), op het voetdeel
    hairStyle: hairStyle || null,
    tail: TAIL_KINDS.has(hairStyle) ? hairStyle : null, cap: CAPS.has(hat) ? hat : null, capColor: hat === 'tammo' ? (a.cap ?? L.capColor ?? 0xc8621e) : (L.hatColor ?? L.capColor ?? 0x2b2f36),
    old: L.age === 'old', child: L.age === 'child', scale: null, body: a.body || null, mood, face: faceScale, warm: !!a.character,   // de leads (Tammo, Tessa) kijken open en vriendelijk: groter oog, hogere brauwen
  };
}

// De kleding van een voorbijganger uit een zaad (modularpeople.js modularLook): het pack levert zijn kleding niet meer in de delen (het basismodel is onderkleding), dus
// de soort van het pack-deel (Suit, Worker, Beach...) bepaalt welk stuk met volume erbij hoort; de kleur is die van het pack-deel. Menigte: niveau 0.
const PED_KINDS = {
  Casual: { top: 'tee', bottom: 'jeans', shoeType: 'sneaker' }, Casual2: { top: 'tee', bottom: 'jeans', shoeType: 'sneaker' }, Suit: { top: 'blazer', bottom: 'trousers', shoeType: 'leather' },
  Worker: { top: 'jacket', bottom: 'trousers', shoeType: 'boot' }, Farmer: { top: 'longsleeve', bottom: 'jeans', shoeType: 'boot' }, Punk: { top: 'jacket', bottom: 'jeans', shoeType: 'boot' },
  Beach: { top: 'tee', bottom: 'shorts', shoeType: 'sneaker' }, Formal: { top: 'dress', bottom: 'dress', shoeType: 'leather' }, Adventurer: { top: 'jacket', bottom: 'trousers', shoeType: 'boot' },
};
export function pedestrianWear(parts, colors, { female = false, child = false, seed = 1, skin = 0xd9a47a } = {}) {
  const kind = PED_KINDS[String(parts.romp).split('_')[0]] || PED_KINDS.Casual;
  const kinds = { ...kind, top: child ? 'tee' : kind.top, bottom: child ? 'shorts' : kind.bottom };
  const vol = ensureCoverage(null, kinds, colors);
  return {
    wear: ['basislaag', 'kledingvolume'],
    wearParams: {
      basislaag: { skin, under: BASE_UNDER[Math.floor(hashf(seed, 90) * BASE_UNDER.length)], female, child, shirt: colors.top, shorts: colors.bottom, level: 0, hide: child ? null : hideSpec(vol) },
      kledingvolume: { pieces: vol.map((e) => [e[0], e[0] === 'schoen' ? { ...e[1], skin } : e[1], e[2]]), level: 0 },
    },
  };
}
