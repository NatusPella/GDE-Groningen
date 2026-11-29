// Overzicht-kompas (29-11): de pijl wijst naar de echte doelcoordinaat en de afstand klopt met de getoonde meters.
import { richtingNaarDoel, kompasSvg } from '../game/js/overview_compass.js';
let fout = 0;
const ok = (c, m) => { if (!c) { fout++; console.log('FOUT', m); } else console.log('ok', m); };
const van = { x: 1000, y: 2000 };
const n = richtingNaarDoel(van, { x: 1000, y: 2500 });
ok(n.graden === 0 && n.windstreek === 'noord' && n.meters === 500, 'doel recht naar het noorden: 0 graden, 500 m');
ok(richtingNaarDoel(van, { x: 1300, y: 2000 }).graden === 90, 'oost is 90 graden');
ok(richtingNaarDoel(van, { x: 1000, y: 1000 }).graden === 180, 'zuid is 180 graden');
ok(richtingNaarDoel(van, { x: 700, y: 2000 }).windstreek === 'west', 'west');
const d = richtingNaarDoel(van, { x: 1300, y: 2400 });
ok(d.meters === 500 && d.windstreek === 'noordoost', 'schuin noordoost (3-4-5): ' + d.windstreek + ' ' + d.graden);
ok(Math.abs(d.graden - 36.87) <= 1, 'hoek volgt atan2(dx, dy)');
const svg = kompasSvg(d, '500 m');
ok(svg.includes(`rotate(${d.graden} 100 100)`) && svg.includes('500 m'), 'de pijl draait mee en het label noemt dezelfde afstand als de tekst');
ok(kompasSvg(richtingNaarDoel(van, { x: 1003, y: 2004 }), '10 m').includes('Je staat bij het doel'), 'binnen 15 m: geen pijl maar "Je staat bij het doel"');
ok(richtingNaarDoel(van, null) === null && richtingNaarDoel(van, { x: NaN, y: 1 }) === null, 'zonder geldig doel geen kompas');
console.log(fout ? `${fout} fout(en)` : 'alles ok'); process.exit(fout ? 1 : 0);
