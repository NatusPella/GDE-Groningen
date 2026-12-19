// The cases of the province landmarks (game/js/provincelandmarks.js): one kit item per type, found deterministically. Used by
// scripts/provincelandmarks_test.mjs, the census and the gallery (scripts/provincelandmarks_galerij.mjs).
import fs from 'node:fs';

const K = await import('../../game/js/landmarkkit.js');
const data = JSON.parse(fs.readFileSync(new URL('../../game/landmarkkits.json', import.meta.url)));
const rect = (L, W) => [-L / 2, -W / 2, L / 2, -W / 2, L / 2, W / 2, -L / 2, W / 2];
const named = (n) => data.items.find((i) => i.n === n);

// the same item at shifted coordinates until the kit's own hash picks what we want (the hash is of the rounded position)
function search(base, ok) {
  for (let i = 0; i < 4000; i++) {
    const it = { ...base, x: base.x + i * 3, y: base.y + i * 7 };
    const p = K.landmarkParams(it);
    if (p && ok(p)) return it;
  }
  throw new Error('geen item gevonden voor ' + base.n);
}

export const CASES = [];
const add = (id, group, item, note = '') => CASES.push({ id, group, item, note, type: id.split(':')[1] });

// churches: the four types
add('church:romaans', 'church', search({ k: 'church', n: 'Kerk van Proefdorp', x: 5000, y: 5000, o: rect(19, 8.5), t: { start_date: '1180', building: 'church' } }, (p) => p.ctype === 'romaans'), 'tufstenen kerkje met lisenen en rondboogfries');
add('church:gotisch', 'church', search({ k: 'church', n: 'Martinuskerk', x: 5200, y: 5000, o: rect(33, 13), t: { start_date: '1420', building: 'church' } }, (p) => p.ctype === 'gotisch'), 'luchtbogen-loze steunberen met pinakels');
add('church:klokkenstoel', 'church', search({ k: 'church', n: 'Kerk van Wierdeveld', x: 5400, y: 5000, o: rect(15, 7.5), t: { start_date: '1200', building: 'church' } }, (p) => p.ctype === 'klokkenstoel'), 'kerkje met losstaande houten klokkenstoel');
add('church:saalkerk', 'church', search({ k: 'church', n: 'Hervormde kerk Proefzijl', x: 5600, y: 5000, o: rect(21, 12), t: { start_date: '1856', building: 'church' } }, (p) => p.ctype === 'saalkerk'), 'negentiende-eeuwse zaalkerk met dakruiter en fronton');
// mills
add('mill:stellingmolen', 'mill', search({ k: 'mill', n: 'Molen Proef', x: 6000, y: 5000, t: { 'windmill:type': 'smock' } }, (p) => p.mstyle === 'stellingmolen'), 'stellingmolen met stelling, trap, steert');
add('mill:grondzeiler', 'mill', search({ k: 'mill', n: 'Molen De Eendracht', x: 6200, y: 5000, t: {} }, (p) => p.mstyle === 'grondzeiler'), 'grondzeiler met aarden wal en rietbanden');
add('mill:wipmolen', 'mill', search({ k: 'mill', n: 'Polder Wipmolen', x: 6400, y: 5000, t: {} }, (p) => p.mstyle === 'wipmolen'), 'wipmolen op een bok');
add('mill:windmotor', 'mill', search({ k: 'mill', n: 'Windmotor Proef', x: 6600, y: 5000, t: {} }, (p) => p.mstyle === 'windmotor'), 'windmotor op een roosterwerk');
// borgen: the four named and a generic one, from the real items
for (const [id, n] of [['menkema', 'Menkemaborg'], ['fraeylema', 'Fraeylemaborg'], ['verhildersum', 'Borg Verhildersum']]) add(`borg:${id}`, 'borg', named(n), n);
add('borg:nienoord', 'borg', { k: 'castle', n: 'Nienoord', x: -11500, y: 6500, o: rect(30, 14), t: { historic: 'castle', start_date: '1800', castle_type: 'manor' } }, 'witte landhuis met zuilen en lage vleugels');
add('borg:generiek', 'borg', named('Borg Ewsum'), 'borg zonder eigen ontwerp: gracht, brug, dakkapellen');
// farms (the three typical Groninger types)
for (const fs2 of ['kophalsromp', 'stolp', 'langhuis']) add(`farm:${fs2}`, 'farm', search({ k: 'farm', n: fs2 === 'stolp' ? 'Stolpboerderij Proef' : fs2 === 'langhuis' ? 'Langhuisboerderij Proef' : 'Kop-hals-romp Proef', x: 7000, y: 5000, o: rect(fs2 === 'stolp' ? 22 : 42, fs2 === 'stolp' ? 22 : 17), t: { building: 'farm' } }, (p) => p.fstyle === fs2), fs2);
// new kits
add('fort:bolwerk', 'fort', { k: 'fort', n: 'Bolwerk Bourtange', x: 42574, y: 22729, a: -0.4, t: {} }, 'schutterstorentje en kruitmagazijn op een bolwerk');
add('sluis:oever', 'sluis', { k: 'sluis', n: '', x: 8000, y: 5000, a: 0.3, kolk: 22, w: 8, t: {} }, 'sluiswachtershuis en kadeuitrusting');
add('pub:dorpshuis', 'pub', { k: 'pub', n: 'Dorpshuis Proef', x: 8200, y: 5000, o: rect(16, 9), t: { building: 'yes' } }, 'dorpshuis met terras');
for (const g of ['klinker', 'lang', 'toren']) add(`gemaal:${g}`, 'gemaal', search({ k: 'gemaal', n: 'Gemaal Proef', x: 8400, y: 5000, o: rect(9, 6), t: { building: 'industrial' } }, (p) => p.gtype === g), g);
add('sporthal:hal', 'sporthal', { k: 'sporthal', n: 'Kardinge Proef', x: 8600, y: 5000, o: rect(70, 35), t: { building: 'yes' } }, 'sporthal met tongdak');
add('sporthal:zwembad', 'sporthal', { k: 'sporthal', n: 'Zwembad Proef', x: 8800, y: 5000, o: rect(55, 30), t: { building: 'yes' } }, 'zwemhal met glijbaan');
add('opvang:zeehond', 'opvang', { k: 'opvang', n: 'Zeehondenopvang', x: 9000, y: 5000, o: rect(28, 14), t: { building: 'yes' } }, 'opvang met bassins');
// industry and stations
add('industry:centrale', 'industry', { k: 'factory', n: 'Eemshavencentrale', x: 19275, y: -24974, o: rect(260, 90), t: { building: 'industrial' } }, 'centrale-silhouet zonder bedrijfsnaam');
add('industry:visafslag', 'industry', { k: 'factory', n: 'Visafslag Proef', x: -24429, y: -20611, o: rect(60, 24), t: { building: 'industrial' } }, 'afslag met luifel en kisten');
add('industry:scheepslift', 'industry', { k: 'factory', n: 'Ship Lift 250 Ton', x: -24001, y: -20765, o: rect(30, 14), t: { building: 'industrial' } }, 'scheepslift met portaal');
add('station:streekstation', 'hall', { k: 'station', n: 'Proefstation', x: 9400, y: 5000, o: rect(24, 8), t: { building: 'train_station' } }, 'klein baksteenstation met luifel');
add('station:halte', 'hall', { k: 'station', n: 'Proefhalte', x: 9600, y: 5000, o: rect(10, 4), t: { building: 'train_station' } }, 'halte met kap');

export function paramsOf(c) { return K.landmarkParams(c.item); }
export { K };
