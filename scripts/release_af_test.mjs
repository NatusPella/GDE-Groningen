// Test voor de release-af-controle (#1614): een halve release (zoals 0.70.0) wordt afgekeurd, een complete niet. Geen netwerk.
import assert from 'node:assert/strict';
import { controleerRelease } from './release/release_af.mjs';

const V = '0.71.0';
const namen = [`GDE-Groningen-${V}-windows.exe`, `GDE-Groningen-${V}-windows-portable.exe`, 'SHA256SUMS.txt'];
const h = 'a'.repeat(64);
const sommen = namen.filter((n) => n !== 'SHA256SUMS.txt').map((n) => `${h}  ${n}`).join('\n');
const notities = 'Windows: kies bij SmartScreen "Meer info" en dan "Toch uitvoeren".';
const bij = (l) => l.map((name) => ({ name }));
let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

const goed = controleerRelease({ versie: V, bijlagen: bij(namen), notities, sommen });
ok(goed.ok && goed.fouten.length === 0, 'complete release is af');
ok(goed.waarschuwingen.length === 3, 'mac, linux en android ontbreken als waarschuwing, niet als fout');

const half = controleerRelease({ versie: V, bijlagen: bij([`GDE-Groningen-${V}-mac.dmg`]), notities: 'kale notities', sommen: null });
ok(!half.ok, 'half afgewerkte release (0.70.0) faalt');
ok(half.fouten.some((f) => /Windows-installer/.test(f)) && half.fouten.some((f) => /SHA256/.test(f)) && half.fouten.some((f) => /SmartScreen/.test(f)), 'noemt de drie gaten');
ok(!controleerRelease({ versie: V, bijlagen: bij(namen), notities, sommen, concept: true }).ok, 'concept is niet af');
const vals = controleerRelease({ versie: V, bijlagen: bij(namen), notities, sommen: sommen + `\n${h}  weg.exe` });
ok(!vals.ok && vals.fouten.some((f) => /weg\.exe/.test(f)), 'som van een bestand dat er niet is faalt');
const mist = controleerRelease({ versie: V, bijlagen: bij(namen), notities, sommen: `${h}  ${namen[0]}` });
ok(!mist.ok && mist.fouten.some((f) => /portable/.test(f) && /niet in SHA256SUMS/.test(f)), 'bijlage zonder som faalt');
ok(!controleerRelease({ versie: 'x', bijlagen: [] }).ok, 'onleesbare versie faalt');
console.log(`release_af_test: ${n} controles in orde`);
