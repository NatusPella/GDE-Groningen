// Test voor de platformregel van het foutrapport (#1610): app, desktop en browser worden uit elkaar gehouden, zonder volledige user-agent.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { platformNaam } from '../game/js/platformnaam.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const w = (ua, extra = {}) => ({ navigator: { userAgent: ua, maxTouchPoints: 0 }, ...extra });
ok(platformNaam(w('x', { gdeDesktop: { isDesktop: true, platform: 'win32' } })) === 'desktop (win32)', 'desktop');
ok(platformNaam(w('Mozilla/5.0 (Linux; Android 14) Chrome/120', { Capacitor: {} })) === 'Android-app', 'Android-app');
ok(platformNaam(w('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Version/17 Mobile/15E148 Safari/604.1')) === 'browser (Safari op iOS, mobiel)', 'Safari op iPhone');
ok(platformNaam(w('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537 Chrome/120 Mobile Safari/537')) === 'browser (Chrome op Android, mobiel)', 'Chrome op Android');
ok(platformNaam(w('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537 Edg/120')) === 'browser (Edge op Windows)', 'Edge op Windows');
ok(platformNaam(null) === 'onbekend' && platformNaam({}) === 'browser (onbekende browser op onbekend systeem)', 'zonder gegevens');
ok(!platformNaam(w('Mozilla/5.0 (X11; Linux x86_64) Firefox/121.0')).includes('121'), 'geen versienummers of volledige user-agent');
const log = fs.readFileSync(new URL('../game/js/errorlog.js', import.meta.url), 'utf8');
ok(log.includes("from './platformnaam.js'") && log.includes("Platform: ${platformNaam("), 'het foutrapport gebruikt de platformregel');
console.log(`platformnaam_test: ${n} controles in orde`);
