// Bronscan: de beeldscenes f4-* (golf3-f4) staan in scripts/beeld/scenes.json, elk met een eigen kwaliteit en zichtafstand,
// en dekken dampkring, wolkenschaduw en boomwind op Hoog plus de uitgezette variant op Laag.
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync(new URL('./beeld/scenes.json', import.meta.url), 'utf8'));
const f4 = d.scenes.filter((s) => s.id.startsWith('f4-'));
let fout = 0;
const eis = (ok, t) => { if (!ok) { fout++; console.error('FOUT: ' + t); } };
eis(f4.length >= 6, 'minstens 6 f4-scenes, gevonden ' + f4.length);
for (const s of f4) {
  eis(['laag', 'middel', 'hoog'].includes(s.quality), s.id + ': quality ontbreekt of onbekend');
  eis(!!s.zicht, s.id + ': zicht ontbreekt');
  eis(Array.isArray(s.acties) && s.acties.some((a) => a.wacht), s.id + ': geen wachtactie');
}
for (const sleutel of ['atmo', 'wolkschaduw', 'boomwind']) eis(f4.some((s) => s.id.includes(sleutel)), 'geen scene voor ' + sleutel);
eis(f4.some((s) => s.id.includes('atmo') && s.quality === 'laag'), 'geen Laag-variant voor de dampkring (gloed niet op Laag)');
eis(new Set(f4.map((s) => s.id)).size === f4.length, 'dubbele id');
if (fout) process.exit(1);
console.log(`f4_scenes_test: ${f4.length} scenes ok`);
