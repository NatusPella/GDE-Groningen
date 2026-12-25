// Eén wanted-systeem (#1080, #1175, UI versie 2): oog en sterren rechtsboven (alleen bij 1 ster of meer), de minimap houdt de rode rand; geen schild-chip.
//   node scripts/wanted_een_test.mjs
import { readFileSync } from 'node:fs';
import { wantedPhase, wantedStatus, wantedAnnounce } from '../game/js/wantedstate.js';
import { decideHud } from '../game/js/hudrules.js';
import { momentVanWanted, bouwMoment } from '../game/js/bigmoment.js';

let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log(`FAIL ${name}`); } };
const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// de status: leeg bij 0, anders achtervolging of zoeken
ok(wantedStatus(0, 'rustig') === '' && wantedStatus(3, 'achtervolging') === 'Ze zien je' && wantedStatus(2, 'zoeken') === 'Ze zoeken je', 'status per fase: achtervolging = ze zien je, zoeken = uit beeld (niet omgekeerd)');
ok(wantedAnnounce(3, 'achtervolging') === 'Gezocht: 3 van 5 sterren, achtervolging' && wantedAnnounce(0, 'rustig') === 'Je bent niet meer gezocht', 'één schermlezertekst');
ok(wantedPhase({ wanted: 0 }) === 'rustig' && wantedPhase({ wanted: 2, police: { searching: true } }) === 'zoeken', 'fase blijft zoals ze was');

// de zichtbaarheid: nooit een lege rij, in geen enkele stand
for (const mode of ['minimaal', 'slim', 'alles']) {
  ok(!decideHud({ mode, wanted: 0, wantedAgo: 1 }).show.stars, `geen lege sterrenrij bij 0 (${mode})`);
  ok(decideHud({ mode, wanted: 1, wantedAgo: 1 }).show.stars, `sterren bij 1 ster (${mode})`);
}

// de kaart "Weg uit beeld / Vrij": kort statuskaartje zonder eigen sterren
ok(momentVanWanted(0, 2) === null && momentVanWanted(3, 1) === null, 'tijdens gezocht geen losse kaart naast de sterren');
for (const [a, b] of [[2, 0], [3, 0]]) {
  const m = bouwMoment(momentVanWanted(a, b));
  ok(m.sterren === null && !/sterren/.test(m.aria), `tag ${a}->${b} heeft geen sterren`);
}
ok(momentVanWanted(2, 0).titel === 'Vrij' && momentVanWanted(2, 0).klein === 'Weg uit beeld', 'Vrij blijft het statuskaartje');

// de bron: één plek met sterren, de minimap zonder chip, ring of stippen
const panel = lees('../game/js/hud_panel.js'), css = lees('../game/js/hud_panel.css');
ok(!/minimapheat|heatChip|policeBadge|mmHeat/.test(panel), 'hud_panel.js kent de oude chip niet meer');
ok(!/hud-mm-heat/.test(css), 'de chip-CSS is weg');
ok(/class="hud-wanted" role="img" hidden/.test(panel) && /els\.wanted\.hidden = ster === 0/.test(panel), 'de statuskaart is verborgen bij 0 sterren');
ok(/els\.wantedStars\.hidden = ster === 0/.test(panel) && /wantedStars: mmSterren/.test(panel) && /\.hud-wanted'\)\.insertBefore\(mmSterren/.test(panel) && !/mmWrap\.appendChild\(mmSterren\)/.test(panel), 'UI versie 2: de sterren zitten naast het oog en zijn verborgen bij 0');
ok(!/hw-sterren/.test(panel) && !/hw-sterren/.test(css), '#1175: geen grote sterren meer rechtsboven');
ok(/\.hud-mm-sterren \{ display: flex/.test(css) && /\.hud-mm-sterren\[hidden\] \{ display: none; \}/.test(css) && !/\.hud-wanted svg/.test(css), 'de sterren-CSS staat bij de sterren, zonder eigen plek op de kaart');
ok(/aria-hidden', 'true'/.test(panel) && /els\.wanted\.setAttribute\('aria-label', wantedAnnounce/.test(panel), '#1175: schermlezer: één regel (de statuskaart), de sterren zelf zijn aria-hidden');
ok(/hw-status/.test(panel) && /class="hud-search" hidden/.test(panel), 'status en aftelbalk zitten in dezelfde kaart, zonder eigen sterren');
ok(/mmWrap\.classList\.toggle\('chase'/.test(panel) && /hud-minimap-wrap\.wanted\.chase \{ box-shadow/.test(css) && !/hud-mm-sirene/.test(css), 'de rand is rood bij een achtervolging, zonder beweging (ds3: geen lus)');
ok(!/ring om het (politie)?schild/i.test(lees('../game/js/mapview.js')) && !/ring om het (politie)?schild/i.test(panel), 'de legenda verwijst niet meer naar een ring');
console.log(`wanted_een_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
