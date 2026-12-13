// De huidtint van de blanke leads en de verhaalcast (melding eigenaar 29-11: "Tessa is blank, maar haar gezicht lijkt te donker").
// Oorzaak was ANITA_APPEARANCE.skin = HABBO_PALETTE.woodMid (0x8a6440, een houtkleur). Deze test bewijst gedrag uit de data:
// de huid die de modulaire mens krijgt (lookFromAppearance) heeft een relatieve luminantie binnen de bandbreedte van de blanke cast,
// en Tessa ligt dichter bij de rest van de verhaalcast dan bij een houtbruin. Geen bronregex: de uitkomst van de echte look telt.
//   node scripts/lead_skin_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const L = await import('../game/js/modularlooks.js');
const P = await import('../game/js/models3d_people.js');
const S = await import('../game/js/storycast.js');
const { HABBO_PALETTE } = await import('../game/js/pixelart3d.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// relatieve luminantie (WCAG, lineair) van een 0xRRGGBB-kleur
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (hex) => 0.2126 * lin(((hex >> 16) & 255) / 255) + 0.7152 * lin(((hex >> 8) & 255) / 255) + 0.0722 * lin((hex & 255) / 255);

const ids = M.modularPartIds();
const skinOf = (a) => { const look = L.lookFromAppearance(a, ids); return look ? look.skin : null; };

// blanke cast: de twee leads en de verhaalfiguren uit storycast.js (Jelle, Rikus, Mem, Beppe, de tweeling, Hilje, Roelf, Rotor)
const CAST = { tammo: P.TAMMO_APPEARANCE, tessa: P.ANITA_APPEARANCE, jelle: S.JELLE_LOOK, rikus: S.RIKUS_LOOK, mem: S.MEM_LOOK, beppe: S.BEPPE_LOOK, durk: S.DURK_LOOK, douwe: S.DOUWE_LOOK, rotor: S.ROTOR_LOOK, roelf: S.ROELF_LOOK, hilje: S.HILJE_LOOK };
const BAND = [0.3, 0.7];   // te donker (houtbruin, 0x8a6440 = 0.15) of spierwit valt eruit; Tammo (0xb8956a = 0.33) blijft er net binnen
const lums = {};
for (const [id, a] of Object.entries(CAST)) {
  if (!a) continue;
  const skin = skinOf(a);
  ok(skin != null, `${id}: de look komt door lookFromAppearance`);
  if (skin == null) continue;
  ok(skin === a.skin, `${id}: de huid van de look is de huid van het uiterlijk`);
  lums[id] = lum(skin);
  ok(lums[id] >= BAND[0] && lums[id] <= BAND[1], `${id}: luminantie ${lums[id].toFixed(3)} binnen ${BAND.join(' tot ')}`);
}

// Tessa: zo licht als de rest van de verhaalcast (zonder Tammo), niet de houtkleur van het gebouwenpalet
const others = ['jelle', 'rikus', 'mem', 'durk', 'douwe'].filter((k) => lums[k] != null).map((k) => lums[k]);
const median = others.sort((a, b) => a - b)[Math.floor(others.length / 2)];
ok(Math.abs(lums.tessa - median) <= 0.1, `Tessa (${lums.tessa.toFixed(3)}) ligt binnen 0,1 van de mediaan van de verhaalcast (${median.toFixed(3)})`);
ok(P.ANITA_APPEARANCE.skin !== HABBO_PALETTE.woodMid, 'Tessa heeft niet de houtkleur woodMid als huid');
ok(lums.tessa > lum(P.TAMMO_APPEARANCE.skin) - 0.001, 'Tessa is niet donkerder dan Tammo');

// Samen spelen: de huid van de eigen Tessa en die van de gast zijn dezelfde tint (coopplayers.js kiest 0xe0b48a voor beide leads)
ok(P.ANITA_APPEARANCE.skin === P.TESSA_SKIN && P.TESSA_SKIN === 0xe0b48a, 'Tessa en haar Samen-spelen-figuur delen één huidtint');

// #1516: Tammo heeft één huidtint (castskin.js) in de wereld, de scènes en bij Samen spelen, en is niet de houtkleur woodLight (0xb8956a)
const CS = await import('../game/js/castskin.js');
const CP = await import('../game/js/coopplayers.js');
ok(P.TAMMO_APPEARANCE.skin === CS.TAMMO_SKIN && P.TAMMO_SKIN === CS.TAMMO_SKIN, 'Tammo gebruikt TAMMO_SKIN als huid in de wereld en de scènes');
ok(CP.figuurLook('tammo').skin === CS.TAMMO_SKIN && CP.figuurLook('anita').skin === CS.TESSA_SKIN, 'Tammo en Tessa gebruiken bij Samen spelen dezelfde constanten');
ok(P.TAMMO_APPEARANCE.skin !== HABBO_PALETTE.woodLight, 'Tammo heeft niet de houtkleur woodLight als huid');
ok(Math.abs(lums.tammo - median) <= 0.1, `Tammo (${lums.tammo.toFixed(3)}) ligt binnen 0,1 van de mediaan van de verhaalcast (${median.toFixed(3)})`);

// het gebouwde mens: een gezicht uit de modulaire bouwer komt zonder gat in kleur uit (de huid gaat door tot in de geometrie)
const mesh = M.buildModularFromAppearance({ ...P.ANITA_APPEARANCE });
ok(!!mesh, 'Tessa wordt als modulaire mens gebouwd');
if (mesh) {
  let found = 0;
  mesh.traverse((o) => {
    const c = o.geometry && o.geometry.attributes && o.geometry.attributes.color;
    if (!c) return;
    for (let i = 0; i < c.count; i++) {   // vertexkleuren zijn lineair; de huid ligt rond de luminantie van de tint (schaduwtonen eronder)
      const y = 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i);
      if (Math.abs(y - lums.tessa) < 0.05) found++;
    }
  });
  ok(found > 100, `het model heeft huidvlakken rond de luminantie van haar tint (${found})`);
}

console.log(`${n - fails}/${n} ok`, Object.entries(lums).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
process.exit(fails ? 1 : 0);
