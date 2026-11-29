// Fans met de groen-witte stadssjaal (game/js/fansjaal.js, 29-11): op een wedstrijddag ruim meer sjaals, rond de Euroborg en de horeca het meest,
// op een gewone dag weinig; deterministisch; begrensd; geen echte clubnaam; groen en wit; de sjaal is een kledingdeel van het lijf (1 mesh).
import './node3d.mjs';
import fs from 'node:fs';
const F = await import('../game/js/fansjaal.js');
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const W = await import('../game/js/modularwear.js');
const ML = await import('../game/js/modularlooks.js');
const CL = await import('../game/js/clothing.js');

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// de kalender: zaterdagen wisselen thuis en uit, andere dagen geen wedstrijd
const days = Array.from({ length: 40 }, (_, i) => i + 1);
const home = days.filter((d) => F.matchOnDay(d) === 'home'), away = days.filter((d) => F.matchOnDay(d) === 'away');
ok(home.length >= 2 && away.length >= 2, `thuis- en uitwedstrijden in de zomer (${home.length} thuis, ${away.length} uit)`);
ok(days.filter((d) => F.matchOnDay(d)).every((d) => (d - 2) % 7 === 0), 'alleen op zaterdag');
const H = home[0], A = away[0], NORMAL = days.find((d) => !F.matchOnDay(d));
const NEAR = { x: F.EUROBORG.x + 100, y: F.EUROBORG.y }, FAR = { x: F.EUROBORG.x + 3000, y: F.EUROBORG.y - 2500 };
const pre = F.KICKOFF.home - 1, post = F.KICKOFF.home + 2.5;

// de aandelen
const normaal = F.fanShare({ day: NORMAL, hour: 15, ...FAR });
ok(normaal === F.BASE_SHARE && normaal <= 0.08, `gewone dag: klein deel (${normaal})`);
ok(F.fanShare({ day: NORMAL, hour: 18, ...NEAR }) === F.BASE_SHARE, 'gewone dag: ook rond de Euroborg niet meer');
const stadVoor = F.fanShare({ day: H, hour: pre, ...FAR }), euroVoor = F.fanShare({ day: H, hour: pre, ...NEAR }), horecaVoor = F.fanShare({ day: H, hour: pre, ...FAR, horeca: true });
ok(stadVoor >= 0.3 && stadVoor <= 0.4, `thuisdag voor de aftrap: stad ${stadVoor}`);
ok(euroVoor >= 0.5 && horecaVoor >= 0.5 && euroVoor > stadVoor, `rond de Euroborg (${euroVoor}) en bij de horeca (${horecaVoor}) meer dan in de stad`);
ok(F.fanShare({ day: H, hour: post, ...NEAR }) >= 0.5 && F.fanShare({ day: H, hour: post, ...FAR }) >= 0.3, 'ook na de wedstrijd');
ok(stadVoor > normaal * 4, 'wedstrijddag ruim hoger dan een gewone dag');
ok(F.fanShare({ day: H, hour: 8, ...FAR }) < stadVoor, 'de ochtend van een wedstrijddag is rustiger dan vlak voor de aftrap');
ok(F.fanShare({ day: A, hour: F.KICKOFF.away - 1, ...NEAR }) < euroVoor && F.fanShare({ day: A, hour: F.KICKOFF.away - 1, ...FAR, horeca: true }) >= 0.5, 'uitwedstrijd: de kroegen zijn groen-wit, de Euroborg minder');
ok(days.every((d) => [0, 6, 12, 15, 18, 21, 23.5].every((h) => { const s = F.fanShare({ day: d, hour: h, ...NEAR, horeca: true }); return s >= 0 && s <= 0.6; })), 'aandeel altijd tussen 0 en 0,6 (begrensd)');
ok(F.fanShare({}) === F.BASE_SHARE && F.fanShare(null) === F.BASE_SHARE && Number.isFinite(F.fanShare({ day: NaN, hour: NaN, x: NaN })), 'rommelinvoer geeft een geldig aandeel');

// de telling over een bevolking: gemeten aandeel volgt het aandeel, deterministisch en monotoon
const seeds = Array.from({ length: 4000 }, (_, i) => (i + 1) * 0.7311);
const frac = (ctx) => seeds.filter((s) => F.fanLookFor(s, ctx)).length / seeds.length;
const fNormaal = frac({ day: NORMAL, hour: 15, ...FAR }), fStad = frac({ day: H, hour: pre, ...FAR }), fEuro = frac({ day: H, hour: pre, ...NEAR });
ok(Math.abs(fNormaal - 0.06) < 0.02, `gewone dag: ${(fNormaal * 100).toFixed(1)}% met sjaal`);
ok(Math.abs(fStad - stadVoor) < 0.03 && Math.abs(fEuro - euroVoor) < 0.03, `wedstrijddag: stad ${(fStad * 100).toFixed(1)}%, Euroborg ${(fEuro * 100).toFixed(1)}%`);
ok(fEuro > fStad * 1.3 && fStad > fNormaal * 4, 'Euroborg > stad > gewone dag');
ok(seeds.every((s) => !F.fanLookFor(s, { day: NORMAL, hour: 15, ...FAR }) || !!F.fanLookFor(s, { day: H, hour: pre, ...FAR })), 'wie op een gewone dag een sjaal draagt, draagt hem ook op een wedstrijddag (monotoon)');
ok(JSON.stringify(seeds.slice(0, 300).map((s) => F.fanLookFor(s, { day: H, hour: pre, ...NEAR }))) === JSON.stringify(seeds.slice(0, 300).map((s) => F.fanLookFor(s, { day: H, hour: pre, ...NEAR }))), 'deterministisch: dezelfde invoer geeft dezelfde sjaal');
const looks = seeds.map((s) => F.fanScarf(s));
ok(looks.every((l) => (l.scarfColor === F.CITY_COLORS.green && l.scarfStripe === F.CITY_COLORS.white) || (l.scarfColor === F.CITY_COLORS.white && l.scarfStripe === F.CITY_COLORS.green)), 'elke sjaal is groen en wit');
ok(new Set(looks.map((l) => l.scarfStripes)).size >= 3 && looks.every((l) => l.scarfStripes >= 3 && l.scarfStripes <= 5) && new Set(looks.map((l) => l.scarfLong)).size === 2, 'variatie in strepen en lengte');
const gr = F.CITY_COLORS.green, [gR, gG, gB] = [(gr >> 16) & 255, (gr >> 8) & 255, gr & 255];
ok(gG > gR * 1.5 && gG > gB * 1.5 && F.CITY_COLORS.white > 0xe0e0e0, 'het groen is groen en het wit is wit');

// geen echte merknaam in de tekst en de code
const src = fs.readFileSync(new URL('../game/js/fansjaal.js', import.meta.url), 'utf8') + F.HOME_MATCH_LINE + F.CLUB_NAME;
ok(!/FC\s*Groningen|Groningen\s*FC|\bFCG\b/i.test(src.replace(/\/\/.*$/gm, (m) => (/echte clubnaam/.test(m) ? '' : m))), 'geen echte clubnaam in code of tekst');
ok(!/FC\s*Groningen|\bFCG\b/i.test(F.HOME_MATCH_LINE + F.CLUB_NAME) && F.CLUB_NAME === 'De Noorderlichters', 'de speltekst noemt alleen de verzonnen club');
const clubs = fs.readFileSync(new URL('../game/js/voetbalclubs.js', import.meta.url), 'utf8');
ok(clubs.includes(`'noorderlichters', '${F.CLUB_NAME}'`), 'de club bestaat in voetbalclubs.js');

// de sjaal als kledingdeel: gestreept op beide rigs, binnen de norm, groen en wit, hangt in het lijf-mesh
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)).buffer.slice(0));
for (const variant of ['male', 'female']) for (const long of [true, false]) {
  const look = { ...F.fanScarf(5), scarfLong: long };
  const m = M.buildModularFromAppearance({ skin: 0xd9a47a, seed: 77, variant, shirt: 0x3f6ea8, look });
  ok(m && m.userData.qLook.wear && m.userData.qLook.wear.includes('sjaal'), `${variant} fan: sjaal als kledingdeel`);
  if (!m) continue;
  const w = [...m.userData.qRig.wearCache.values()].find((x) => x && x.id === 'sjaal'), e = W.WEAR_REGISTER.sjaal;
  ok(!!w && w.tris >= e.norm.tris[0] && w.tris <= e.norm.tris[1], `${variant} sjaal ${long ? 'lang' : 'kort'}: ${w && w.tris} driehoeken binnen de norm`);
  ok(w && new Set(w.col).size === 2 && w.col.includes(F.CITY_COLORS.green) && w.col.includes(F.CITY_COLORS.white), `${variant} sjaal: precies groen en wit`);
  ok(w && w.pos.every(Number.isFinite) && w.bone.every((b) => b >= 0), `${variant} sjaal: eindig`);
  let meshes = 0; m.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) meshes++; });
  const plain = M.buildModularFromAppearance({ skin: 0xd9a47a, seed: 77, variant, shirt: 0x3f6ea8, look: {} });
  let plainMeshes = 0; plain.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) plainMeshes++; });
  ok(meshes === plainMeshes, `${variant} sjaal: geen extra mesh of draw call (${meshes} tegen ${plainMeshes})`);
}
// de gewone gekleurde sjaal blijft zoals hij was
const eff = M.buildModularFromAppearance({ skin: 0xd9a47a, seed: 77, variant: 'male', shirt: 0x3f6ea8, look: { scarf: true, scarfColor: 0xc9a227 } });
const we = [...eff.userData.qRig.wearCache.values()].find((x) => x && x.id === 'sjaal' && x.col.includes(0xc9a227));
ok(we && new Set(we.col).size === 1, 'een effen sjaal blijft effen');

// de speler kan de stadssjaal kopen en dragen (kledingwinkel, outfit)
const piece = 'stadssjaal.groenwit';
ok(CL.validPiece(piece), 'stadssjaal.groenwit is een geldig stuk');
const look = CL.outfitToLook({ neck: piece }, {}).look;
ok(look.scarf && look.scarfColor === F.CITY_COLORS.green && look.scarfStripe === F.CITY_COLORS.white, 'outfitToLook geeft de gestreepte sjaal');
ok(CL.outfitToLook({ neck: 'sjaal.rood' }, {}).look.scarfStripe == null, 'een gewone sjaal heeft geen streep');

console.log(`${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
