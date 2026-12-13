// Vermomming telt alleen met een ander bovenstuk of een hele set (golf4-g2-npc, game/js/disguise.js, signalement.js).
import fs from 'node:fs';
import { disguiseStars, outfitSignature, pieceDisguises, COVER_SLOTS } from '../game/js/disguise.js';
import { SETS, LOOKS, pieceSlot } from '../game/js/clothingdata.js';
import { profileOf, fitsProfile, decayFactor, hintFor, OUTFIT_HINT, MISMATCH_DECAY } from '../game/js/signalement.js';
import { resetClothing, wearPiece, givePiece, setKit } from '../game/js/clothing.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const wornOf = (pieces) => Object.fromEntries(pieces.map((p) => [pieceSlot(p), p]));

const base = { hat: 'stadjerspet.roest', outer: 'jack.blauw', bottom: 'jeans.nachtblauw', shoes: 'gympen.ecru' };
// accessoires zijn geen vermomming
ok(disguiseStars(base, { ...base, wrist: 'polsbandje.rood' }, { ch: 'tammo' }) === 0, 'een polsbandje telt niet');
ok(disguiseStars(base, { ...base, glasses: 'zonnebril.zwart' }, { ch: 'tammo' }) === 0, 'een bril telt niet');
ok(disguiseStars(base, { ...base, shoes: 'laarzen.espresso' }, { ch: 'tammo' }) === 0, 'andere schoenen tellen niet');
ok(disguiseStars(base, { ...base, hat: 'pet.wit' }, { ch: 'tammo' }) === 0, 'een andere pet telt niet');
ok(disguiseStars(base, { ...base, bottom: 'jeans.antraciet' }, { ch: 'tammo' }) === 0, 'een andere broek telt niet');
ok(disguiseStars(base, base, { ch: 'tammo' }) === 0, 'niets veranderd, niets gewonnen');
// een ander bovenstuk wel
ok(disguiseStars(base, { ...base, outer: 'jack.groen' }, { ch: 'tammo' }) === 1, 'een andere jas telt');
ok(disguiseStars(base, { ...base, top: 'tshirt.geel' }, { ch: 'tammo' }) === 1, 'een shirt erbij telt');
ok(disguiseStars(base, { ...base, outer: undefined }, { ch: 'tammo' }) === 1, 'de jas uit telt');
// een hele set, ook als het bovenstuk gelijk bleef
const corps = SETS.find((s) => s.id === 'tammo:corps'), inc = SETS.find((s) => s.id === 'tammo:incognito');
ok(disguiseStars(base, wornOf(corps.pieces), { ch: 'tammo' }) === 1, 'een hele set telt');
ok(disguiseStars(base, wornOf(inc.pieces), { ch: 'tammo', stealth: 2 }) === 2, 'zwart incognito houdt zijn twee sterren');
ok(disguiseStars(wornOf(inc.pieces), wornOf(inc.pieces), { ch: 'tammo', stealth: 2 }) === 0, 'dezelfde set nog eens telt niet');
const strand = LOOKS.find((l) => l.id === 'strandmiddag');
ok(disguiseStars({ ...base, outer: undefined, top: 'blouse.turquoise' }, wornOf(strand.pieces), { ch: 'tammo' }) === 1, 'een hele look telt ook als set');
ok(disguiseStars(null, base) === 1 || disguiseStars(null, base) === 0, 'zonder voorgaande kleren geen fout');
ok(disguiseStars(base, null) === 0, 'zonder kleren erna niets');
// hulpfuncties
ok(pieceDisguises('outer') && pieceDisguises('top') && !pieceDisguises('wrist') && !pieceDisguises('hat'), 'bovenstuk is jas of shirt');
ok(COVER_SLOTS.length === 2 && outfitSignature(base) === '-|jack.blauw' && outfitSignature({ ...base, top: 'tshirt.geel' }) === 'tshirt.geel|jack.blauw' && outfitSignature(null) === '', 'signatuur van het bovenstuk');

// het signalement te voet: je kleren kloppen, of niet
resetClothing();
const world = { player: { inVehicle: null, character: 'tammo' } };
const prof = profileOf(world);
ok(typeof prof.outfit === 'string' && prof.vehicle === null, 'het signalement onthoudt je bovenstuk te voet');
ok(fitsProfile(prof, world) && decayFactor(prof, world) === 1, 'zelfde kleren: de politie herkent je');
givePiece('tammo', 'jack.groen'); const w = wearPiece('tammo', 'jack.groen');
ok(w.ok, 'een andere jas aan');
ok(!fitsProfile(prof, world) && decayFactor(prof, world) === MISMATCH_DECAY, 'andere jas: ze zoeken iemand anders, sneller vergeten');
ok(hintFor(prof, world, false) === OUTFIT_HINT && hintFor(prof, world, true) === null, 'één melding over andere kleren');
ok(/kleren/.test(OUTFIT_HINT) && !/winter|sneeuw/.test(OUTFIT_HINT), 'de melding is gewoon Nederlands');
ok(fitsProfile({ vehicle: null, color: null }, world), 'een oud signalement zonder kleren blijft kloppen');
// een voertuig blijft zoals het was: de kleren doen er niet toe
const car = { color: '#7a1f1f', model: { name: 'sedan' } };
const pc = profileOf({ player: { inVehicle: car, character: 'tammo' } });
ok(fitsProfile(pc, { player: { inVehicle: car, character: 'tammo' } }), 'zelfde auto blijft kloppen, wat je ook aanhebt');

// de bedrading
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(src('shops.js').includes('disguiseStars(voor, wornPieces(ch)') && src('shops.js').includes('if (!(stars > 0)) return false;'), 'shops: de snelwissel telt het bovenstuk en geen ster is geen afkoeltijd');
ok(src('clothingpanel.js').includes('pieceDisguises(x.item.slot)') && src('clothingpanel.js').includes('disguiseStars(voor'), 'kast en winkel: alleen een bovenstuk');
ok(src('spullen.js').includes('heleSet: true'), 'Spullen: een hele set telt als set');
ok(src('police.js').includes('OUTFIT_HINT'), 'police: de melding over andere kleren');
console.log(`vermomming_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
