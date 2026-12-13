// P28 (B13): een fout wordt binnen ERROR_WRITE_MS bewaard, een waarschuwing blijft gebundeld.   node scripts/errorlog_snel_test.mjs
import assert from 'node:assert/strict';
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { logError, ERROR_WRITE_MS } = await import('../game/js/errorlog.js');
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const bewaard = () => { try { return JSON.parse(store.get('gde-foutlog') || '[]').map((e) => e.msg); } catch (e) { return []; } };
logError('warn', 'alleen een waarschuwing');
await wacht(ERROR_WRITE_MS + 150);
assert.ok(!bewaard().includes('alleen een waarschuwing'), 'een waarschuwing wacht op de bundeling');
logError('error', 'de laatste fout voor de crash');
await wacht(ERROR_WRITE_MS + 150);
const na = bewaard();
assert.ok(na.includes('de laatste fout voor de crash'), 'een fout staat binnen een kwart seconde in de opslag');
assert.ok(na.includes('alleen een waarschuwing'), 'en neemt de wachtende waarschuwing mee');
assert.ok(ERROR_WRITE_MS <= 300);
console.log('ok: 4 controles');
process.exit(0);
