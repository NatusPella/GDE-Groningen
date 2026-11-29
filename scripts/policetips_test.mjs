// De uitleg over het kwijtraken van de politie komt één keer per speler (29-11, game/js/policetips.js): eerst getoond, daarna niet meer;
// opslag in het bestaande uitleg-register; een gast heeft zijn eigen stand; een oude save zonder sleutel ziet hem één keer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TIPS, TIP_IDS, TIP_SEEN_S, tipText, tipOnce, createTipTracker, localStore } from '../game/js/policetips.js';
import { KEYS } from '../game/js/storagekeys.js';
import { parseNietMeer } from '../game/js/uitleg.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const geheugen = () => { const s = new Set(); return { s, gezien: (id) => s.has(id), zet: (id) => s.add(id) }; };

t('de eerste keer staat de uitleg er, na de gezien-tijd niet meer', () => {
  const st = geheugen(); const tr = createTipTracker(st);
  assert.equal(tr.tekst(TIPS.voet, 'Pak een bak en smeer hem'), 'Pak een bak en smeer hem');
  for (let i = 0; i < Math.ceil(TIP_SEEN_S / 0.15) + 2; i++) tr.tick(TIPS.voet, 0.15, 2);
  assert.ok(st.gezien(TIPS.voet));
  assert.equal(tr.tekst(TIPS.voet, 'Pak een bak en smeer hem'), '');
});

t('te kort in beeld is niet gezien, en een andere uitleg telt niet mee', () => {
  const st = geheugen(); const tr = createTipTracker(st);
  for (let i = 0; i < 10; i++) tr.tick(TIPS.voet, 0.15, 1);
  assert.ok(!st.gezien(TIPS.voet) && !st.gezien(TIPS.voertuig));
});

t('een ster die afgaat telt als gezien voor alle politie-uitleg; de status (de titel) blijft los daarvan', () => {
  const st = geheugen(); const tr = createTipTracker(st);
  tr.tick(TIPS.zoek, 0.15, 3);
  tr.tick(TIPS.zoek, 0.15, 2);
  for (const id of TIP_IDS) assert.ok(st.gezien(id), id);
});

t('een sprong in de tijd (laden, pauze) telt hooguit een halve seconde', () => {
  const st = geheugen(); const tr = createTipTracker(st);
  tr.tick(TIPS.trein, 600, 1);
  assert.ok(!st.gezien(TIPS.trein));
});

t('een melding of kaart komt één keer (tipOnce) en wordt daarna bewaard', () => {
  const st = geheugen();
  assert.equal(tipOnce(TIPS.teVoet, 'Te voet ben je moeilijker te vinden', st), 'Te voet ben je moeilijker te vinden');
  assert.equal(tipOnce(TIPS.teVoet, 'Te voet ben je moeilijker te vinden', st), '');
  assert.equal(tipText(TIPS.kaartZoek, '', st), '', 'lege tekst blijft leeg en wordt niet bewaard');
  assert.ok(!st.gezien(TIPS.kaartZoek));
});

t('een gast en de opener hebben elk hun eigen stand (eigen opslag)', () => {
  const opener = geheugen(); const gast = geheugen();
  tipOnce(TIPS.voertuig, 'x', opener);
  assert.equal(tipText(TIPS.voertuig, 'x', opener), '');
  assert.equal(tipText(TIPS.voertuig, 'x', gast), 'x');
});

t('de echte opslag: oude save zonder sleutel toont één keer, schrijft in het bestaande uitleg-register en past in parseNietMeer', () => {
  const data = {};
  globalThis.localStorage = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
  try {
    assert.equal(localStore.gezien(TIPS.zoek), false, 'geen sleutel: nog niet gezien');
    assert.equal(tipOnce(TIPS.zoek, 'uitleg'), 'uitleg');
    assert.equal(tipOnce(TIPS.zoek, 'uitleg'), '');
    assert.ok(KEYS.uitlegNietMeer in data && !Object.keys(data).some((k) => /save|settings|prestaties/.test(k)));
    assert.ok(parseNietMeer(data[KEYS.uitlegNietMeer]).has(TIPS.zoek));
    data[KEYS.uitlegNietMeer] = 'kapot{';
    assert.equal(localStore.gezien(TIPS.zoek), false, 'een kapotte sleutel is geen crash');
    delete data[KEYS.uitlegNietMeer]; // "Uitleg opnieuw tonen"
    assert.equal(tipOnce(TIPS.zoek, 'uitleg'), 'uitleg');
  } finally { delete globalThis.localStorage; }
});

t('zonder opslag (node, privé-modus) blijft de uitleg zichtbaar en gaat er niets stuk', () => {
  assert.equal(tipOnce(TIPS.voet, 'a'), 'a');
  assert.equal(tipOnce(TIPS.voet, 'a'), 'a');
});

t('de HUD, de politie en de kaartkaart gebruiken de module (de herhaling is overal weggehaald)', () => {
  const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.match(lees('game/js/hud_panel.js'), /createTipTracker/);
  assert.match(lees('game/js/police.js'), /tipOnce\(/);
  assert.match(lees('game/js/missionmaplive.js'), /tipOnce\(/);
});

console.log(`${n} tests ok`);
