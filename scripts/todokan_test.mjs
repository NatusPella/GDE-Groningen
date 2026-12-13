// Te doen: kan-stappen beginnen met "Als je wilt:" (#1620).   node scripts/todokan_test.mjs
import fs from 'node:fs';
import { kanTitel } from '../game/js/todokan.js';
let fails = 0; const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };
ok(kanTitel('Visje vangen') === 'Als je wilt: Visje vangen', 'voorvoegsel erbij');
ok(kanTitel('Als je wilt: Visje vangen') === 'Als je wilt: Visje vangen', 'niet dubbel');
ok(kanTitel('') === '' && kanTitel(null) === '', 'leeg blijft leeg');
const src = fs.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
ok(/title: kanTitel\(o\.title\)/.test(src), 'electiveItems gebruikt kanTitel');
console.log(fails ? `todokan_test: ${fails} fout(en)` : 'todokan_test: ok'); process.exit(fails ? 1 : 0);
