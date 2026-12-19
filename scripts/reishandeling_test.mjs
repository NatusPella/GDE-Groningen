// Reisstappen met een handeling aan het eind (fun-audit #1597, reishandeling.js): na aankomst en gesprek doet de speler zelf iets kleins op de
// plek. Keurt de lijst (bestaande reisstappen met een scène, niet aan het water, een werkwoord vooraan, kort, 2 tot 6 s, een meldtekst), het
// tikken (te voet binnen de straal loopt de tijd op, buiten loopt hij terug, in een voertuig staat hij stil tot het vangnet), de balktekst en
// de hele stap via makeReisGoals: eerst de scène, dan de handeling, dan af; één melding, niets over het net.
//   node scripts/reishandeling_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { REIS_HANDELINGEN, MAX_HANDELING_LABEL, handelingVan, tikHandeling, handelingDoel, VANGNET_S } = await import('../game/js/reishandeling.js');
const { makeReisGoals, sceneTriggerR, SCENE_TRIGGER_WATER_R } = await import('../game/js/storyreis.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { STEPS } = await import('../game/js/storyarc_nieuw.js');
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const SCENES = new Map(script.scenes.map((s) => [s.id, s]));

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const WERKWOORD = /^(Draag|Hang|Vouw|Zet|Laad|Pak|Prik|Breng|Weeg|Bekijk|Houd|Leg|Geef|Meld|Teken|Plak|Veeg|Help)\b/;

const ids = Object.keys(REIS_HANDELINGEN);
ok(ids.length >= 15, `minstens vijftien reisstappen met een handeling (${ids.length})`);
for (const id of ids) {
  const h = REIS_HANDELINGEN[id];
  const st = STEPS.find((s) => s.id === id);
  ok(st && st.goal && st.goal.type === 'reis', `${id}: bestaat als reisstap`);
  ok(st.goal.scene && SCENES.has(st.goal.scene), `${id}: heeft een scène in script.json (de handeling volgt de regie)`);
  ok(sceneTriggerR(st) <= SCENE_TRIGGER_WATER_R && !/steiger|sluis|veer|pont|oever|reddingspost|meer\b/i.test(st.goal.to || ''), `${id}: niet op het water (te voet bereikbaar; een kade als de Noorderhaven mag)`);
  ok(WERKWOORD.test(h.label), `${id}: het label begint met een werkwoord ("${h.label}")`);
  ok(h.label.length <= MAX_HANDELING_LABEL, `${id}: label te lang (${h.label.length})`);
  ok(h.secs >= 2 && h.secs <= 6, `${id}: 2 tot 6 s (${h.secs})`);
  ok(typeof h.klaar === 'string' && h.klaar.length > 5 && h.klaar.length <= 60 && /[.!]$/.test(h.klaar), `${id}: een korte meldtekst na afloop`);
  ok(!/\bklus/i.test(h.label + h.klaar) && !/de Grunn/.test(h.label + h.klaar), `${id}: taalregels (bijbaan, Grunn)`);
}
ok(handelingVan({ id: 'h1-vismarkt' }) === null && handelingVan(null) === null, 'een stap zonder handeling geeft null');

// tikken
const h = { label: 'Zet de tafel neer', secs: 2 };
let s = null;
for (let i = 0; i < 4; i++) s = tikHandeling(h, s, { inVehicle: false, dist: 3, r: 25, dt: 0.5 });
ok(s.klaar && s.t === 2, 'te voet binnen de straal: na de tijd klaar');
s = tikHandeling(h, { t: 1 }, { inVehicle: false, dist: 40, r: 25, dt: 0.5 });
ok(!s.klaar && s.t === 0.75, 'buiten de straal loopt de tijd half zo snel terug');
s = tikHandeling(h, { t: 1 }, { inVehicle: false, dist: 3, r: 25, dt: 5 });
ok(s.t === 1.5, 'een haperend beeld telt hoogstens een halve seconde');
s = { t: 0 };
for (let i = 0; i < 10; i++) s = tikHandeling(h, s, { inVehicle: true, dist: 3, r: 25, dt: 0.5 });
ok(s.t === 0 && s.wacht === 5, 'in een voertuig op de plek staat de handeling stil');
for (let i = 0; i < (VANGNET_S * 2) + 4; i++) s = tikHandeling(h, s, { inVehicle: true, dist: 3, r: 25, dt: 0.5 });
ok(s.klaar, `vangnet: na ${VANGNET_S} s in het voertuig op de plek gebeurt het toch (geen softlock)`);

// balktekst
ok(handelingDoel(h, null, true) === 'Stap uit: zet de tafel neer', 'in een voertuig: eerst uitstappen');
ok(handelingDoel(h, { t: 0 }, false) === 'Zet de tafel neer', 'nog niet begonnen: alleen het werkwoord');
ok(handelingDoel(h, { t: 1 }, false) === 'Zet de tafel neer · 50%', 'bezig: met de voortgang');

// de hele stap via makeReisGoals
{
  const stap = STEPS.find((q) => q.id === 'h3-concierge');
  const [x, y] = wgsToWorld(stap.goal.at[0], stap.goal.at[1]);
  const meldingen = [];
  const auto = { x: x + 4, y };
  const w = { player: { x: x + 4, y, angle: 0, inVehicle: auto }, addMessage: (t) => meldingen.push(t) };
  let klok = 0, praat = false; const gesproken = [];
  const goals = makeReisGoals({ getWorld: () => w, busy: () => false, talking: () => praat, playLines: (id) => { gesproken.push(id); praat = true; }, now: () => klok });
  const b = {}; goals.reis.begin(stap, b);
  ok(goals.reis.met(stap, b) === false && gesproken.length === 1, 'aankomst: de scène speelt');
  praat = false;
  ok(goals.reis.met(stap, b) === false, 'gesprek klaar: de handeling staat nog open');
  ok(/^Stap uit: hang het affiche/.test(goals.reis.place(stap, b).doel), 'in de auto zegt de balk: stap uit');
  w.player.inVehicle = null;
  klok += 0.4; goals.reis.met(stap, b);
  ok(/^Hang het affiche op het prikbord · \d+%$/.test(goals.reis.place(stap, b).doel), `te voet: werkwoord met voortgang (${goals.reis.place(stap, b).doel})`);
  let af = false;
  for (let i = 0; i < 40 && !af; i++) { klok += 0.25; af = goals.reis.met(stap, b); }
  ok(af && meldingen.length === 1 && /affiche hangt/.test(meldingen[0]), 'klaar: de stap is af, met één melding');
  ok(goals.reis.met(stap, b) === true && meldingen.length === 1 && gesproken.length === 1, 'daarna blijft hij af zonder tweede melding of scène');
  ok(goals.reis.place(stap, b).doel === undefined, 'na de handeling geen handelingtekst meer');
}

// de bron praat niet over het net en leest geen gasten (Samen spelen: per speler, lokaal)
{
  const bron = fs.readFileSync(new URL('../game/js/reishandeling.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  ok(!/sendEvent|announce\(|coopFigures|world\.player/.test(bron), 'reishandeling.js is puur: geen net, geen gast-lichaam');
  ok(/place && place\.doel/.test(fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8')), 'story.js zet de handeling in de balk');
}

console.log(`reishandeling_test: ok (${n} controles, ${ids.length} handelingen)`);
