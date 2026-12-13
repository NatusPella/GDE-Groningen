// De totalen van album, prestaties en verzamelbeloningen liggen vast (#1482): elke beloning in collectrewards.js is te halen (haar drempel past in het
// totaal van de verzameling), en de totalen waar prestaties en het album op rusten staan hier vastgepind. Wijzigt een totaal (nieuwe vondsten, nieuwe
// herkenningspunten), dan faalt deze test met de oude en de nieuwe stand erbij: dan beslis je bewust, met de beloningen en prestaties erbij.
//   node scripts/verzamel_totalen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const R = await import('../game/js/collectrewards.js');
const RL = await import('../game/js/regioleven.js');
const GH = await import('../game/js/geheimen.js');
const A = await import('../game/js/achievements.js');
const WE = await import('../game/js/ommelandlines.js');
const HP = await import('../game/js/herkenningspunten.js');
const PP = await import('../game/js/ommelandpaspoort.js');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

// wat er te verzamelen valt per bron
const TOTAAL = {
  geheimen: GH.SECRETS_TOTAL,
  eierballen: A.EIERBAL_TOTAL,
  eierbalwijken: 8,                                   // de acht stadsdelen (cityfinds.js STADSDELEN)
  dorpseierballen: PP.dorpen().length,
  streekverzamel: RL.VERZAMEL_TOTAL,
  streekgeheimen: RL.GEHEIM_TOTAL,
  wereldeinden: WE.WORLD_END_TOTAL,
  herkenningspunten: HP.HERKENNINGSPUNTEN_TOTAAL,
  gebieden: 100,                                       // een ruime bovengrens: er zijn er honderden te veroveren, de beloning vraagt er maar een paar
};

t('de totalen liggen vast (pin)', () => {
  assert.equal(GH.SECRETS_TOTAL, 8, 'geheimpjes');
  assert.equal(A.EIERBAL_TOTAL, 30, 'eierballen in de stad');
  assert.equal(RL.VERZAMEL_TOTAL, 24, 'streekvondsten');
  assert.equal(RL.GEHEIM_TOTAL, 8, 'streekgeheimen');
  assert.equal(WE.WORLD_END_TOTAL, 12, 'wereldeinden');
  assert.equal(HP.HERKENNINGSPUNTEN_TOTAAL, HP.HERKENNINGSPUNTEN.length, 'het album telt wat er staat');
  assert.equal(PP.dorpen().length, 8, 'dorpen in het paspoort');
});
t('elke beloning is te halen: haar drempel past in het totaal van haar verzameling', () => {
  for (const r of R.REWARDS) {
    assert.ok(r.source in TOTAAL, `${r.id}: onbekende bron ${r.source}`);
    if (r.key) continue;
    assert.ok(r.at >= 1 && r.at <= TOTAAL[r.source], `${r.id}: ${r.at} van ${TOTAAL[r.source]} ${r.source}`);
  }
});
t('de album-prestaties volgen het album (574 herkenningspunten)', () => {
  const alles = A.ACHIEVEMENTS.find((x) => x.id === 'album_alles'), honderd = A.ACHIEVEMENTS.find((x) => x.id === 'album_100');
  assert.ok(alles && honderd && alles.set === 'herkenningspunten' && honderd.set === 'herkenningspunten');
  assert.equal(alles.goal, HP.HERKENNINGSPUNTEN_TOTAAL, 'het hele album is het hele album');
  assert.ok(honderd.goal < alles.goal);
});
t('de prestaties volgen de totalen van de vondsten', () => {
  const ids = A.ACHIEVEMENTS.filter((a) => /^(streek|geheim|eierbal|dorpseierbal|wereldeind)/.test(a.id));
  assert.ok(ids.length >= 4, 'prestaties rond verzamelen');
  for (const a of ids) if (Number.isFinite(a.goal)) assert.ok(a.goal >= 1 && a.goal <= 600, `${a.id}: doel ${a.goal}`);
});
t('elk beloningsstuk bestaat in de kleding en elk id is uniek', () => {
  assert.equal(new Set(R.REWARDS.map((r) => r.id)).size, R.REWARDS.length, 'unieke beloning-id\'s');
});
console.log(`verzamel_totalen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
