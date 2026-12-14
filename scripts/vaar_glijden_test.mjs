// Een boot glijdt langs een wal of woonboot in plaats van stil te staan (#1699, #1700): schuin tegen een kade of een afgemeerde woonboot
// aan (smal stuk, romp in de oeverband) was elke stap vooruit "dieper in de wal", dus de boot bleef staan en de speler kwam er niet langs
// ("door een woonboot varen wil echt niet"). Op een nepkaart met een kade (x > 0 is land) en een woonboot in het water:
//  - een boot die schuin op de kade aanvaart schuift er langs en komt vooruit;
//  - een boot die schuin op een woonboot aanvaart komt aan de andere kant van de woonboot uit;
//  - recht tegen de wal komt de boot wel tot stilstand (de wal blijft een wal) en de romp komt niet het land of de woonboot in.
//   node scripts/vaar_glijden_test.mjs
import './node3d.mjs';
const { keepBoatOffShore } = await import('../game/js/util.js');
const { addWaterObstacle, insideWaterObstacle, waterClearance } = await import('../game/js/waterindex.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

function maak() {
  const water = { pts: [[-300, -300], [0, -300], [0, 300], [-300, 300]], bounds: [-300, -300, 0, 300] };
  return { water: [water], waterNear: () => [water] };
}
const nieuweBoot = (x, y, a) => ({ x, y, angle: a, speed: 6, driftX: 0, driftY: 0, model: { len: 4.4, wid: 1.7 }, halfLen: 2.2, halfWid: 0.85 });
// vaar zoals drivePlayerBoat: een stap in de vaarrichting, dan de walregel
function vaar(map, v, stappen, dt = 1 / 60, glijden = true) {
  let geblokkeerd = 0;
  for (let i = 0; i < stappen; i++) {
    const px = v.x, py = v.y, pa = v.angle;
    v.x += Math.cos(v.angle) * v.speed * dt; v.y += Math.sin(v.angle) * v.speed * dt;
    if (!keepBoatOffShore(map, v, px, py, pa, glijden)) geblokkeerd++;
    v.speed = Math.min(6, v.speed + 3 * dt); // de speler houdt gas
  }
  return geblokkeerd;
}

// 1. schuin op de kade (wal op x = 0): 15 graden
{
  const map = maak();
  const v = nieuweBoot(-30, -20, 0.26);
  vaar(map, v, 60 * 12);
  ok(v.y > 10, 'schuin op de kade: de boot schuift langs de wal en komt vooruit', `y=${v.y.toFixed(1)}`);
  ok(v.x < -1.5, 'de boot blijft op afstand van de kade', `x=${v.x.toFixed(2)}`);
}
// 2. schuin op een woonboot (rechthoek 14 x 4 m, midden x=-30, y=0, langs de y-as: de spleet naar de kade is 12 m)
{
  const map = maak();
  addWaterObstacle(map, [[-32, -7], [-28, -7], [-28, 7], [-32, 7], [-32, -7]]);
  const v = nieuweBoot(-34 - 40, -20, 0.5); // schuin op de woonboot af, zuidwest van het midden
  const startY = v.y;
  vaar(map, v, 60 * 14);
  ok(v.y > 9, 'schuin op een woonboot: de boot schuift erlangs en komt aan de andere kant uit', `y=${v.y.toFixed(1)} (start ${startY})`);
  ok(!insideWaterObstacle(map, v.x, v.y), 'de boot komt niet in de woonboot');
  ok(v.x < -1, 'en niet op het land', `x=${v.x.toFixed(1)}`);
}
// 3. recht tegen de wal: stilstand, niet erdoor
{
  const map = maak();
  const v = nieuweBoot(-30, 0, 0);
  const geb = vaar(map, v, 60 * 12);
  ok(geb > 0 && v.x < -1.5 && v.x > -4, 'recht tegen de kade: de boot staat stil voor de wal', `x=${v.x.toFixed(2)} geblokkeerd=${geb}`);
  ok(Math.abs(v.y) < 1, 'en schuift niet zijwaarts weg', `y=${v.y.toFixed(2)}`);
}
// 4. in open water blijft het glijden uit de weg
{
  const map = maak();
  const v = nieuweBoot(-200, 0, 0.3);
  const geb = vaar(map, v, 60);
  ok(geb === 0 && v.speed > 5.9, 'in open water remt niets', `geb=${geb} v=${v.speed.toFixed(2)}`);
}
// 5. een zelfvarende boot (updateBoatAI, glijden uit) schuift niet langs de wal maar blijft schuin voor de kade hangen: de boot-watchdog ziet dan
// "vast" (te weinig verplaatst) en laat hem achteruit en een nieuw doel kiezen. Met glijden kroop hij onder de wal door op volle snelheid, de
// watchdog sprong nooit aan en binnenvaartschepen in de Reitdiephaven kwamen niet weg (barge_test, #1699).
{
  const map = maak();
  const v = nieuweBoot(-30, -20, 0.26);
  vaar(map, v, 60 * 12, 1 / 60, false);
  ok(v.y < -5, 'AI-boot zonder glijden: schuin op de kade komt hij niet langs de wal (de watchdog ziet hem vast)', `y=${v.y.toFixed(1)}`);
  ok(v.x < -1.5, 'en de AI-boot blijft op het water', `x=${v.x.toFixed(2)}`);
  const g = nieuweBoot(-30, -20, 0.26);
  vaar(maak(), g, 60 * 12);
  ok(g.y > 10, 'dezelfde aanvaring mét glijden (speler, standaard) komt wel langs de wal', `y=${g.y.toFixed(1)}`);
}
console.log(`vaar_glijden_test: ${n - bad}/${n} ok`);
if (bad) process.exitCode = 1;
