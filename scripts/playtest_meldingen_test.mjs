// The overview of the "Meld dit" reports (scripts/playtest/meldingen.mjs):
//   node scripts/playtest_meldingen_test.mjs
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaultFolder, overview, readReports } from './playtest/meldingen.mjs';

let fails = 0,
  n = 0;
const ok = (c, name, extra = '') => {
  n++;
  if (!c) {
    fails++;
    console.log('FAIL', name, extra);
  }
};

const root = mkdtempSync(join(tmpdir(), 'gde-meldingen-'));
const report = (name, data) => {
  mkdirSync(join(root, name));
  writeFileSync(join(root, name, 'melding.json'), typeof data === 'string' ? data : JSON.stringify(data));
};
report('2026-07-01_12-00-00', {
  categoryLabel: 'Hapert',
  note: 'bij de brug | <b>',
  reportedAt: '2026-07-01 12:00:00',
  district: 'Binnenstad',
  vehicle: null,
  frameTimes: {
    seconds: 60,
    frames: 3000,
    medianMs: 16.7,
    p99Ms: 40,
    maxMs: 220,
    slowFrames: 2,
    hitches: [{ ms: 220, secondsAgo: 3 }],
  },
  errors: ['oeps'],
});
report('2026-07-02_09-00-00', { categoryLabel: 'Leuk', note: '', reportedAt: '2026-07-02 09:00:00' });
report('2026-07-03_09-00-00', 'geen json');
report('2026-07-04_09-00-00.tmp', {});
writeFileSync(join(root, '2026-07-01_12-00-00', 'screenshot.png'), 'x');

const read = readReports(root);
ok(read.reports.map((r) => r.data.categoryLabel).join() === 'Leuk,Hapert', 'newest first, unfinished ones left out');
ok(read.broken.join() === '2026-07-03_09-00-00', 'an unreadable one is named');
const text = overview(read);
ok(text.includes('2 meldingen: Leuk 1, Hapert 1.'), 'count per category');
ok(text.includes('<img src="2026-07-01_12-00-00/screenshot.png" width="200"'), 'thumbnail');
ok(!text.includes('2026-07-02_09-00-00/screenshot.png'), 'no picture, no broken image');
ok(text.includes('bij de brug \\| \\<b\\>'), 'the note cannot break the table');
ok(text.includes('220 ms (3 s ervoor)') && text.includes('Voertuig: te voet'), 'facts');
ok(overview({ reports: [], broken: [] }).includes('Nog geen meldingen.'), 'empty folder');
ok(
  defaultFolder('win32', { APPDATA: 'A' }, 'H').replaceAll('\\', '/') ===
    'A/Godot/app_userdata/GDE Groningen/meldingen',
  'Windows folder',
);

rmSync(root, { recursive: true, force: true });
console.log(`${n - fails}/${n} geslaagd`);
process.exit(fails ? 1 : 0);
