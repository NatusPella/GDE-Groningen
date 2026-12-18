// #1610 (audit2-platforms 17): het bureaubladspel bewaart een crashdump lokaal en stuurt nooit iets op (constitution 4).
//   node scripts/desktop_crashdump_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8');
const m = src.match(/crashReporter\.start\(\{([^}]*)\}\)/);
assert.ok(m, 'main.js start de crashReporter');
assert.match(m[1], /uploadToServer:\s*false/, 'uploadToServer staat uit');
assert.match(m[1], /submitURL:\s*''/, 'geen submitURL');
assert.ok(!/https?:\/\//.test(m[1]), 'geen adres in de crashReporter-opties');
assert.ok(src.indexOf('crashReporter.start') > src.indexOf("app.setPath('userData'"), 'pas na het kiezen van de gebruikersmap');
console.log('desktop_crashdump_test: ok');
