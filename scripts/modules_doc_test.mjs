// docs/MODULES.md (#1654): node scripts/modules_doc_test.mjs
import fs from 'node:fs';
import { kopZin, maakDoc, UIT } from './modules_doc.mjs';
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };
ok(kopZin('// Dit doet iets nuttigs. En nog meer.\nexport const a = 1;') === 'Dit doet iets nuttigs.', 'de eerste zin van de kop');
ok(kopZin("import x from './x.js';\n// Na de imports. Rest\n") === 'Na de imports.', 'een kop na de imports telt ook');
ok(kopZin('export const a = 1;') === '', 'geen kop: leeg');
ok(kopZin('// ' + 'woord '.repeat(60)).length <= 160, 'lange kop wordt afgekapt');
const doc = maakDoc();
ok(/\| achievements\.js \|/.test(doc) && /\| net\/session\.js \|/.test(doc) && /\| wegdekklank\.js \|/.test(doc), 'top- en submodules staan erin');
ok(!/\|[^|]*\|[^|]*\|[^\n]*\|[^|\n]*\|\s*$/m.test(doc.split('\n').slice(5, 8).join('\n').replace(/\| [^|]+ \| \d+ \| [^|]* \|/g, '')), 'drie kolommen per rij');
ok(fs.existsSync(UIT), 'docs/MODULES.md bestaat; draai node scripts/modules_doc.mjs');
console.log(fails ? `${fails} gefaald` : 'modules_doc_test OK');
process.exit(fails ? 1 : 0);
