import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { beoordeelSkipGate } from './release/skip_gate.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(beoordeelSkipGate({}).ok && !beoordeelSkipGate({}).skip, 'zonder nooduitgang is er niets te beoordelen');
ok(!beoordeelSkipGate({ GDE_RELEASE_SKIP_GATE: '1' }).ok, 'overslaan zonder akkoord wordt geweigerd');
ok(!beoordeelSkipGate({ GDE_RELEASE_SKIP_GATE: '1', GDE_RELEASE_SKIP_AKKOORD: 'ja' }).ok, 'een te korte reden telt niet');
ok(!beoordeelSkipGate({ GDE_RELEASE_SKIP_GATE: '1', GDE_RELEASE_SKIP_AKKOORD: 'eigenaar zegt het mag zo' }).ok, 'zonder datum telt het niet');
const r = beoordeelSkipGate({ GDE_RELEASE_SKIP_GATE: '1', GDE_RELEASE_SKIP_AKKOORD: '14-12: hotfix, eigenaar akkoord in chat' });
ok(r.ok && r.skip, 'met datum en reden mag het');
ok(beoordeelSkipGate({ GDE_RELEASE_SKIP_GATE: '0', GDE_RELEASE_SKIP_AKKOORD: '' }).ok, 'andere waarde dan 1 slaat niets over');

// de CLI die release.sh aanroept
const bin = (env) => spawnSync(process.execPath, ['scripts/release/skip_gate.mjs'], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
ok(bin({ GDE_RELEASE_SKIP_GATE: '1' }).status === 1, 'CLI weigert zonder akkoord (exitcode 1)');
ok(bin({}).status === 0, 'CLI is stil zonder nooduitgang');
ok(bin({ GDE_RELEASE_SKIP_GATE: '1', GDE_RELEASE_SKIP_AKKOORD: '14-12: hotfix, eigenaar akkoord' }).status === 0, 'CLI laat een akkoord door');
import fs from 'node:fs';
ok(/skip_gate.mjs/.test(fs.readFileSync('desktop/release.sh','utf8')), 'release.sh roept de akkoordcontrole aan');
console.log(`skip_gate_test: ${n}/${n} ok`);
