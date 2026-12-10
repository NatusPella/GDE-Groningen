// De linkwacht van scene3d.js vraagt de GPU of een programma gelinkt is (linkpoll.js). F3m (kwaliteitsronde 0.70): met één vraag per 25 ms
// voor alle programma's samen bleef een nieuw gebouwde kamer seconden lang onzichtbaar (de kantoorset, en Beppe's kamer bij F3k). Deze test
// bootst een beeld na waarin de wacht elk nog niet gelinkt programma van een nieuwe set vraagt, en telt hoeveel beelden de set onzichtbaar blijft.
//   node scripts/linkpoll_test.mjs
import { readFileSync } from 'node:fs';
const { createLinkPoll, LINK_POLL_MS, LINK_POLL_BATCH } = await import('../game/js/linkpoll.js');

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

// Een set met `count` nieuwe programma's die na `linkMs` klaar zijn; `frameMs` per beeld; in elk beeld vraagt de wacht ze één voor één
// (in vaste volgorde, zoals de programmasortering) en elk materiaal ook nog `shared` keer extra (gedeelde programma's). Geeft het aantal
// beelden tot alles gelinkt gemeld is, en het grootste aantal vragen in één pollmoment.
function simulate(turn, { count = 30, linkMs = 30, frameMs = 250, shared = 3, frames = 400 } = {}) {
  const progs = Array.from({ length: count }, () => ({ linked: false }));
  let asked = 0, maxPerWindow = 0, winStart = -1e9, inWin = 0;
  for (let f = 0; f < frames; f++) {
    const t0 = f * frameMs;
    let k = 0;
    for (const p of progs) {
      for (let r = 0; r <= shared; r++) {
        if (p.linked) continue;
        const now = t0 + (k++ / (count * (shared + 1))) * frameMs * 0.8; // de draws liggen verspreid over het beeld
        if (!turn(p, now)) continue;
        asked++;
        if (now - winStart >= LINK_POLL_MS) { winStart = now; inWin = 0; }
        inWin++; maxPerWindow = Math.max(maxPerWindow, inWin);
        if (now >= linkMs) p.linked = true;
      }
    }
    if (progs.every((p) => p.linked)) return { frames: f + 1, asked, maxPerWindow };
  }
  return { frames: Infinity, asked, maxPerWindow };
}

// het oude gedrag: één vraag per 25 ms voor alle programma's samen
function oldTurn() {
  let at = 0;
  return (p, now) => { if (now < at) return false; at = now + LINK_POLL_MS; return true; };
}

{
  const nieuw = simulate(createLinkPoll(), {});
  const oud = simulate(oldTurn(), {});
  if (process.env.VERBOSE) console.log({ nieuw, oud });
  ok(oud.frames >= 10, 'tegenproef: het oude gedrag laat een set van 30 programma\'s bij 4 beelden per seconde lang onzichtbaar', JSON.stringify(oud));
  ok(nieuw.frames <= 2, 'een nieuwe set staat binnen twee beelden in beeld', JSON.stringify(nieuw));
  ok(nieuw.maxPerWindow <= LINK_POLL_BATCH, `hoogstens ${LINK_POLL_BATCH} vragen per pollmoment`, JSON.stringify(nieuw));
  ok(nieuw.asked <= 2 * 30, 'een gedeeld programma kost geen extra vragen', JSON.stringify(nieuw));
  // bij 60 beelden per seconde ook
  const snel = simulate(createLinkPoll(), { frameMs: 16, linkMs: 40 });
  ok(snel.frames <= 8, 'bij 60 fps staat hij er binnen een paar beelden (de link zelf duurt 40 ms)', JSON.stringify(snel));
}
{
  // een programma dat nooit klaar meldt, neemt niet elke beurt: de andere komen gewoon aan de beurt
  const turn = createLinkPoll();
  const stuck = {}, others = Array.from({ length: 20 }, () => ({}));
  let got = 0;
  for (let f = 0; f < 3; f++) { const now = f * 250; turn(stuck, now); for (const p of others) if (!p.done && turn(p, now + 1)) { p.done = true; got++; } }
  ok(got === 20, 'een programma dat blijft hangen, houdt de rest niet tegen', String(got));
  // binnen één pollmoment niet twee keer hetzelfde programma
  const t2 = createLinkPoll(), p = {};
  ok(t2(p, 0) === true && t2(p, 1) === false && t2(p, LINK_POLL_MS) === true, 'eenzelfde programma hoogstens eens per pollmoment');
  const t3 = createLinkPoll({ batch: 2 }), a = {}, b = {}, c = {};
  ok(t3(a, 0) && t3(b, 1) && !t3(c, 2) && t3(c, LINK_POLL_MS + 1), 'de rij per pollmoment is begrensd, het volgende moment gaat verder');
}
{
  const src = readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
  ok(/import \{ createLinkPoll \} from '\.\/linkpoll\.js';/.test(src) && /if \(!linkPollTurn\(p, now\)\) return false;/.test(src), 'scene3d.js vraagt via linkpoll.js');
  ok(!/linkPollAt = now \+ LINK_POLL_MS/.test(src), 'de oude ene-vraag-voor-allen staat er niet meer');
}
console.log(fails ? `${fails} van ${n} mislukt` : `linkpoll_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
