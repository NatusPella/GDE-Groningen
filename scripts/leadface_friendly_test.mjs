// Het gezicht van Tammo en Tessa (melding eigenaar 29-11: "Tammo kijkt een beetje sneaky, mag blijer kijken, net als Tessa").
// Oorzaak: het pack-oog is een donker vierkantje zonder wit, de pack-wenkbrauwen staan vlak boven het oog en schuin naar binnen omlaag.
// Deze test meet de gebouwde geometrie van de echte look (geen bronregex): de leads hebben een wit oogvlak met iris, hun brauwen staan
// hoger dan bij een bijrol en de binnenkant staat niet lager dan de buitenkant; mokkend en verbaasd blijven meetbaar anders dan vrolijk.
//   node scripts/leadface_friendly_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const L = await import('../game/js/modularlooks.js');
const P = await import('../game/js/models3d_people.js');
const S = await import('../game/js/storycast.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

const rigs = { man: JSON.parse(fs.readFileSync(new URL('../game/models/mensen/man.json', import.meta.url))), vrouw: JSON.parse(fs.readFileSync(new URL('../game/models/mensen/vrouw.json', import.meta.url))) };
// meet de wenkbrauwzone en de ogen uit de geometrie van de gebouwde mens (vertices boven het oog, in de ruimte van het hoofd)
function measure(a, mood) {
  const m = M.buildModularFromAppearance(a);
  if (mood) M.setModularMood(m, mood);
  const look = m.userData.qLook, face = rigs[look.rig].parts.find((p) => p.id === look.parts.hoofd).face;
  const pos = m.userData.body.geometry.attributes.position, col = m.userData.body.geometry.attributes.color, e0 = face.eyes[0], e1 = face.eyes[1];
  const zm = (e0.c[2] + e1.c[2]) / 2, ey = (e0.c[1] + e1.c[1]) / 2;
  // onder een pet (Tammo): wat boven de rand ligt, zit onder de stof en is geen zichtbare brauw (dat is het haar van de pony, dat
  // squashHair binnen de koepel duwt; #1461 telde dat eerst mee en mat 7 mm schuinte die in beeld niet bestaat, F3f 10-12)
  const cf = look.cap ? M.capFrame(face, look.cap) : null;
  const underCap = (x, y, z) => !!cf && y - cf.cy >= M.capRimDy(cf, x - cf.cx, z - cf.zc);
  // het hoofdhaar zelf (exact de haarkleur; brauwen zijn 0,8 of 0,55 daarvan) is geen brauw: de pony van Tammo hangt aan de buitenkant
  // tot 5 cm boven het oog en telde eerst als hoge buitenbrauw (7,7 mm schuinte, ook zonder pet; in beeld zijn de brauwen recht)
  const hairLin = new THREE.Color(look.hair ?? 0x3b2a1e), isHair = (r, g, b) => Math.abs(r - hairLin.r) < 1e-3 && Math.abs(g - hairLin.g) < 1e-3 && Math.abs(b - hairLin.b) < 1e-3;
  let white = 0, iris = 0, sum = 0, cnt = 0, inner = 0, ni = 0, outer = 0, no = 0, hidden = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (x < e0.x - 0.0045 || x > e0.x + 0.004 || Math.abs(y - ey) > 0.06) continue;
    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    if (Math.abs(y - ey) < 0.02 && Math.abs(Math.abs(z - zm) - Math.abs(e0.c[2] - zm)) < 0.02) {
      if (r > 0.9 && g > 0.88 && b > 0.8 && x > e0.x + 0.001) white++;
      if (r < 0.2 && g < 0.12 && b < 0.08 && x > e0.x + 0.0015) iris++;
    }
    // brauwvertices: donker haar boven het oog (alleen in een smalle strook van x vlak voor het gezicht)
    if (y > ey + 0.006 && y < ey + 0.075 && Math.abs(Math.abs(z - zm) - Math.abs(e0.c[2] - zm)) < 0.022 && r < 0.45 && g < 0.4 && x > e0.x - 0.03) {
      if (isHair(r, g, b)) continue;
      if (underCap(x, y, z)) { if (y < ey + 0.042) hidden++; continue; }   // de brauwzone zelf (tot 4,2 cm boven het oog) hoort vrij te zijn
      sum += y - ey; cnt++;
      const off = Math.abs(z - zm) - Math.abs(e0.c[2] - zm);
      if (off < -0.006) { inner += y - ey; ni++; } else if (off > 0.006) { outer += y - ey; no++; }
    }
  }
  return { white, iris, brow: cnt ? sum / cnt : 0, tilt: ni && no ? outer / no - inner / ni : 0, hidden, look };
}
for (const [id, a] of [['tammo', P.TAMMO_APPEARANCE], ['tessa', P.ANITA_APPEARANCE]]) {
  const rust = measure(a), blij = measure(a, 'vrolijk'), verbaasd = measure(a, 'verbaasd'), ernstig = measure(a, 'mokkend');
  ok(rust.look.warm === true && rust.look.mood === 'vrolijk', `${id}: de lead heeft de open, vriendelijke look in rust`);
  ok(rust.white >= 8 && rust.iris >= 9, `${id}: wit oogvlak (${rust.white}) en ronde iris (${rust.iris}) aanwezig`);
  ok(rust.tilt <= 0.006, `${id}: de buitenkant van de brauw staat niet merkbaar hoger dan de binnenkant, vroeger ruim 10 mm bij Tessa (${(rust.tilt * 1000).toFixed(1)} mm): geen sneaky schuine blik`);
  // F3f (10-12): in beeld viel de rand van Tammo's pet over zijn wenkbrauwen (rand 1,5 cm boven het oog); de brauwen blijven onder de rand zichtbaar
  ok(rust.hidden === 0 && blij.hidden === 0, `${id}: geen wenkbrauw onder de rand van de pet (${rust.hidden} punten in rust)`);
  ok(rust.brow >= 0.018 && rust.brow <= 0.05, `${id}: de brauwen staan in een open band boven het oog (${(rust.brow * 1000).toFixed(1)} mm)`);
  // het emotieverschil blijft: verbaasd hoger dan blij, ernstig lager of schuiner dan blij, en de mond verschilt
  ok(verbaasd.brow > blij.brow + 0.004, `${id}: verbaasd (${(verbaasd.brow * 1000).toFixed(1)}) hoger dan blij (${(blij.brow * 1000).toFixed(1)})`);
  ok(ernstig.brow < blij.brow - 0.004 || ernstig.tilt > blij.tilt + 0.003, `${id}: ernstig is lager of schuiner dan blij`);
  ok(ernstig.look.mood !== blij.look.mood && blij.look.mood === rust.look.mood, `${id}: blij is de rust, ernstig een andere stemming`);
}
// een bijrol houdt zijn eigen gezicht (geen wit oogvlak, geen lead-brauwen): de gedeelde basis is niet veranderd
const jelle = measure(S.JELLE_LOOK);
ok(jelle.look.warm === false && jelle.white < 4, `bijrol Jelle houdt het pack-oog (wit ${jelle.white})`);
// de geometrie blijft geldig: alle indices wijzen naar bestaande vertices, geen NaN
for (const a of [P.TAMMO_APPEARANCE, P.ANITA_APPEARANCE]) for (const mood of ['neutraal', 'vrolijk', 'mokkend', 'verbaasd']) {
  const m = M.buildModularFromAppearance(a); M.setModularMood(m, mood);
  const g = m.userData.body.geometry, nv = g.attributes.position.count;
  let bad = 0; for (const v of g.attributes.position.array) if (!Number.isFinite(v)) bad++;
  let maxI = 0; for (const v of g.index.array) if (v > maxI) maxI = v;
  ok(bad === 0 && maxI < nv, `${a.character} ${mood}: geometrie geldig (index ${maxI} < ${nv}, ${bad} NaN)`);
}
console.log(`leadface_friendly_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
