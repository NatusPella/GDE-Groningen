// Radiozenders uit de manifestdata (#1432): zonder audio-elementen (menu voor initAudio, geen AudioContext) stond elke zender dicht. De store leest het manifest zelf; dit bewijst de standen met het echte manifest en een lege elementenlijst.
//   node scripts/radiomanifest_test.mjs
import fs from 'node:fs';
import { createManifestStore, tracksFromManifest } from '../game/js/radiomanifest.js';
import { channelStatus, listChannels, openChannels } from '../game/js/radiochannels.js';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('FAIL', m); process.exitCode = 1; } };
const raw = fs.readFileSync(new URL('../game/audio/gmusic/manifest.json', import.meta.url), 'utf8');
const real = JSON.parse(raw);
const fakeFetch = async () => ({ ok: true, json: async () => real });

// de oude weg: lege elementenlijst gaf overal een dichte zender (het gemelde gedrag)
const stand = (tr) => Object.fromEntries(channelStatus(tr, { found: new Set() }).map((s) => [s.id, s.status]));
const leeg = stand([]);
// Stadion FM (#1496) telt zijn eigen voetbalbestanden en heeft geen manifestnummers nodig: dat is de enige die open mag zijn
ok(Object.entries(leeg).every(([id, s]) => s === 'closed' || s === 'hidden' || id === 'stadion'), 'zonder nummers is geen zender open, behalve Stadion FM (de bug)');

// de store: voor het laden leeg, daarna het echte manifest, en luisteraars worden geroepen
const store = createManifestStore({ fetchFn: fakeFetch });
ok(store.tracks().length === 0, 'voor het laden is de store leeg');
let calls = 0; store.onReady(() => { calls++; });
await store.ensure(); await store.ensure();
ok(store.tracks().length === tracksFromManifest(real).length && store.tracks().length >= 30, `het echte manifest is geladen (${store.tracks().length})`);
ok(calls === 1, 'de luisteraar hoort het laden één keer');

const st = stand(store.tracks());
ok(st.gmusic === 'open', 'G-Music is open uit de manifestdata');
ok(openChannels(store.tracks(), { found: new Set() }).includes('gmusic'), 'openChannels bevat G-Music');
ok(listChannels(store.tracks(), { found: new Set() }).some((z) => z.status === 'open' && z.id !== 'gmusic'), 'ook de andere zenders met genoeg nummers zijn open');
ok(channelStatus(store.tracks().slice(0, 8), { found: new Set() }).some((z) => z.status === 'closed') && listChannels(store.tracks().slice(0, 8), { found: new Set() }).every((z) => z.status === 'open'), 'een zender met te weinig nummers bestaat niet en staat niet in de lijst');

// geen manifest (fetch faalt, 404, kapotte JSON): leeg, geen uitzondering, de elementen blijven de terugval
for (const f of [async () => { throw new Error('geblokkeerd'); }, async () => ({ ok: false }), async () => ({ ok: true, json: async () => { throw new Error('json'); } }), null]) {
  const s = createManifestStore({ fetchFn: f }); await s.ensure();
  ok(s.tracks().length === 0, 'een manifest dat niet laadt geeft een lege lijst zonder fout');
}
ok(tracksFromManifest(null).length === 0 && tracksFromManifest({}).length === 0, 'rommel als manifest geeft geen nummers');

console.log(`radiomanifest_test: ${n} controles${process.exitCode ? ', MISLUKT' : ' ok'}`);
