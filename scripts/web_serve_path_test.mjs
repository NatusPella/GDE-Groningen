// web/serve.mjs: mapgrens (geen buurmap met dezelfde prefix) en een kapotte %-code geeft 400 (security-review 22-11).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolveRequest } from '../web/servepath.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-servepath-'));
const dir = path.join(root, 'web-dist');
fs.mkdirSync(dir);
const P = '/gde/';

assert.equal(resolveRequest('/gde/index.html', dir, P).file, path.join(dir, 'index.html'));
assert.equal(resolveRequest('/gde/', dir, P).file, dir);
assert.equal(resolveRequest('/gde/sub/../a.js', dir, P).file, path.join(dir, 'a.js'));
assert.equal(resolveRequest('/gde/../web-dist-oud/geheim.txt', dir, P).status, 403, 'buurmap met dezelfde prefix');
assert.equal(resolveRequest('/gde/../../etc/passwd', dir, P).status, 403);
assert.equal(resolveRequest('/gde/%2e%2e/web-dist-oud/x', dir, P).status, 403);
assert.equal(resolveRequest('/gde/%', dir, P).status, 400, 'URIError wordt een 400');
assert.equal(resolveRequest('/gde/%E0%A4%A', dir, P).status, 400);
assert.equal(resolveRequest('/', dir, P).status, 302);
assert.equal(resolveRequest('/elders', dir, P).status, 404);

// De echte server: een slecht verzoek mag hem niet stoppen.
const fixtureBody = '0123456789abcdef';
fs.writeFileSync(path.join(dir, 'index.html'), fixtureBody);
fs.writeFileSync(path.join(dir, 'empty.txt'), '');

const serve = fileURLToPath(new URL('../web/serve.mjs', import.meta.url));
const port = 20000 + Math.floor(Math.random() * 20000);
const child = spawn(process.execPath, [serve, String(port), `--dir=${dir}`], { stdio: ['ignore', 'pipe', 'inherit'] });
const request = (p, headers = {}) => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, path: p, method: 'GET', headers }, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
  });
  r.on('error', reject); r.end();
});
const get = async (p) => (await request(p)).status;
try {
  await new Promise((resolve, reject) => { child.stdout.on('data', (d) => /web-dist on/.test(String(d)) && resolve()); child.on('exit', () => reject(new Error('server gestopt'))); setTimeout(() => reject(new Error('time-out')), 8000); });
  assert.equal(await get('/gde/%'), 400);
  assert.equal(await get('/gde/../web-dist-oud/x'), 403);
  assert.equal(await get('/gde/bestaat-niet.txt'), 404, 'server leeft nog na de %-fout');

  const oobRange = await request('/gde/index.html', { Range: 'bytes=999999999-' });
  assert.equal(oobRange.status, 416, 'out-of-bounds Range geeft 416');
  assert.equal(oobRange.headers['content-range'], `bytes */${fixtureBody.length}`);

  const invertedRange = await request('/gde/index.html', { Range: 'bytes=10-5' });
  assert.equal(invertedRange.status, 416, 'omgekeerde Range geeft 416');
  assert.equal(invertedRange.headers['content-range'], `bytes */${fixtureBody.length}`);

  const emptyRange = await request('/gde/empty.txt', { Range: 'bytes=0-' });
  assert.equal(emptyRange.status, 416, 'Range op leeg bestand geeft 416');
  assert.equal(emptyRange.headers['content-range'], 'bytes */0');

  const validRange = await request('/gde/index.html', { Range: 'bytes=0-3' });
  assert.equal(validRange.status, 206, 'geldige Range geeft 206');
  assert.equal(validRange.headers['content-range'], `bytes 0-3/${fixtureBody.length}`);
  assert.equal(validRange.headers['content-length'], '4');
  assert.equal(validRange.body, '0123');

  const followup = await request('/gde/index.html');
  assert.equal(followup.status, 200, 'server leeft nog na ongeldige Range-verzoeken');
  assert.equal(followup.body, fixtureBody);
} finally {
  child.kill();
  fs.rmSync(root, { recursive: true, force: true });
}
console.log('web_serve_path_test: ok');
