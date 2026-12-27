// Schrijft dialect.json uit game/js/subtitles.js (FY, GRO en INTL): de Nederlandse ondertitel onder een regel in een andere taal.
import { writeFileSync } from 'node:fs';
import { FY, GRO, INTL } from '../../../game/js/subtitles.js';

const all = Object.fromEntries(
  Object.entries({ ...GRO, ...FY, ...INTL }).filter(([k, v]) => k !== v && typeof v === 'string'),
);
writeFileSync(new URL('./dialect.json', import.meta.url), JSON.stringify(all, null, 1) + '\n');
console.log(Object.keys(all).length, 'regels');
