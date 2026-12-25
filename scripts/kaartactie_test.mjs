// De actiebalk en de reiskeuze bij een klik op de kaart (#445): drie hoofdacties, haal weg bij een tweede klik,
// reizen als eigen uitgelegde stap, en wat een gast mag.
//   node scripts/kaartactie_test.mjs
import fs from 'node:fs';
import * as K from '../game/js/kaartactie.js';
import * as UI from '../game/js/kaartactieui.js';
import { travelOptions } from '../game/js/reiskeuze.js';
import { panelState } from '../game/js/reisview.js';
import { reisOpties } from '../game/js/ovopties.js';
import { HELP_TOPICS, helpPlain } from '../game/js/helpoverview.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + name + (info ? ' :: ' + info : '')); } };

const speler = { x: 0, y: 0 };
const spot = { x: 3000, y: 400, name: 'Vismarkt' };
const opts = reisOpties({ auto: { length: 3200, etaS: 260 }, trein: { length: 3500, etaS: 420, legs: [{ kind: 'train', length: 3500, line: 'Lijn 1' }] } }, { money: 50 });

// 1. precies drie hoofdacties, met icoon en korte tekst
const m = K.actieModel({ spot, speler, waypoint: null, opts });
ok(m.acties.length === 3 && m.acties.map((a) => a.id).join() === 'waypoint,reis,info', 'drie hoofdacties: waypoint, reis, info', m.acties.map((a) => a.id));
ok(m.acties.every((a) => a.icoon && a.label && a.sub), 'elke actie heeft een icoon, een label en een korte tekst');
ok(m.acties[0].label === 'Zet routepunt' && m.acties[1].label === 'Reis erheen' && m.acties[2].label === 'Info', 'de labels');
ok(/€\d+ · ± \d+ min/.test(m.acties[1].sub), 'Reis erheen toont kosten en duur', m.acties[1].sub);
const kaal = K.actieModel({ spot, speler, waypoint: null, opts: [] });
ok(/Geen .* hierheen|Niet beschikbaar|Te dichtbij/.test(kaal.acties[1].sub) && !/Zelf gaan/.test(kaal.acties[1].sub), 'zonder vervoer: Reis erheen zegt waarom er niets gaat (geen "Zelf gaan": dat is Zet routepunt)', kaal.acties[1].sub);

// 2. een waypoint dat er staat wordt Haal weg; er is er één tegelijk
const staat = K.actieModel({ spot, speler, waypoint: { x: 3010, y: 405 }, opts });
ok(staat.acties[0].id === 'haalweg' && staat.acties[0].label === 'Haal weg', 'tweede klik op het waypoint: Haal weg');
const ander = K.actieModel({ spot, speler, waypoint: { x: 100, y: 100 }, opts });
ok(ander.acties[0].id === 'waypoint' && /vervangt/.test(ander.acties[0].sub), 'een ander waypoint wordt vervangen (één tegelijk)');
ok(K.opWaypoint({ x: 0, y: 0 }, { x: 10, y: 10 }) && !K.opWaypoint({ x: 0, y: 0 }, { x: 100, y: 0 }) && !K.opWaypoint(null, { x: 0, y: 0 }), 'opWaypoint: dichtbij telt');
ok(K.actieModel({ spot, speler, waypoint: null, opts, verhaal: true }).acties[0].id === 'story', 'het verhaaldoel: Volg het verhaal');

// 2b. de vijf-seconden-check (#445): een klik zet, een tweede klik wist
let vijf = null;
ok(K.klikActie(vijf, spot) === 'zet', 'vijf seconden: klik op een plek zet het waypoint');
vijf = { x: spot.x, y: spot.y };
ok(K.klikActie(vijf, spot) === 'weg', 'vijf seconden: de tweede klik wist het waypoint');
ok(K.klikActie({ x: 1, y: 1 }, spot) === 'vervang', 'vijf seconden: een klik elders vervangt het ene waypoint');

// 3. gast: waypoint kan, en reizen ook (G4, 10-12: reizen voor jezelf is geen hostrecht; alleen jij gaat)
const gast = K.actieModel({ spot, speler, waypoint: null, opts, gast: true });
ok(gast.acties[0].id === 'waypoint' && !gast.acties[0].disabled, 'een gast kan een waypoint zetten');
ok(!gast.acties[1].disabled && gast.acties[1].sub.includes(K.GAST_REIS_KORT) && /alleen jij/i.test(K.GAST_REIS_MELDING), 'een gast kan reizen en leest dat alleen hij gaat');
const gk = K.reisKeuzes(opts, 3200);
ok(JSON.stringify(gk) === JSON.stringify(K.reisKeuzes(opts, 3200)) && gk.some((r) => r.beschikbaar) && !gk.some((r) => r.id === 'zelf'), 'gast: dezelfde rijen als iedereen, en geen Zelf gaan');

// 4. de reiskeuze: een zin per keuze, kosten, duur en één aanbevolen
const keuzes = K.reisKeuzes(opts, 3200);
ok(keuzes.filter((r) => !r.geenRoute).every((r) => r.uitleg && r.kosten && r.duur), 'elke keuze met een route heeft een zin, kosten en duur');
ok(keuzes.every((r) => r.disabled || r.beschikbaar) && keuzes.every((r) => !r.beschikbaar || !r.disabled), 'elke rij is beschikbaar of heeft een reden');
ok(keuzes.filter((r) => r.aanbevolen).length === 1, 'precies één keuze is aanbevolen', keuzes.map((r) => r.id + r.aanbevolen));
ok(!keuzes.some((r) => r.id === 'zelf'), 'Zelf gaan is geen reisoptie meer: dat is Zet routepunt (21-11)');
ok(keuzes.map((r) => r.id).sort().join() === 'boot,bus,taxi,trein', 'de rijen zijn precies de actieve vervoerswijzen: trein, bus, taxi, boot');
ok(K.reisKeuzes([], 500).every((r) => !r.aanbevolen && r.disabled), 'zonder vervoer: niets aanbevolen en overal een reden');
// UI versie 2: Reis erheen is een rij tegels; zonder vervoer blijft de reden zichtbaar
const tegels = UI.actiesHtml(m, null, keuzes);
ok(keuzes.every((r) => tegels.includes(`data-card="reis:${r.id}"`)) && !tegels.includes('data-card="reis"'), 'plekkaart: een tegel per vervoerswijze (reis:id), geen losse rij Reis erheen');
ok((tegels.match(/data-key="2"/g) || []).length === 1, 'plekkaart: precies één tegel draagt de cijfertoets 2');
const geenRit = K.actieModel({ spot, speler: { x: 0, y: 0 }, waypoint: null, opts: [] });
const geenTegels = UI.actiesHtml(geenRit, null, K.reisKeuzes([], 500));
ok(geenTegels.includes('mv-reden') && geenTegels.includes('Te dichtbij') && !/<button[^>]*class="mv-rt(?![^"]*uit)/.test(geenTegels), 'plekkaart: zonder vervoer staat de reden in beeld en zijn alle tegels grijs');
ok(UI.sluitHtml({ kruis: true }).includes('data-card="close"') && UI.sluitHtml({ kruis: true }).includes('aria-label="Sluiten"'), 'plekkaart: het kruisje sluit en heeft een naam voor schermlezers');
const html = UI.actiesHtml(m, null) + UI.reisHtml(keuzes, 'trein') + UI.infoHtml(K.infoRegels({ spot, afstand: 3000 })) + UI.uitlegHtml();
for (const id of ['waypoint', 'reis', 'info']) ok(html.includes(`data-card="${id}"`), `knop data-card=${id}`);
ok(html.includes('aanbevolen') && !html.includes('data-card="zelf"') && html.includes('data-card="kies:trein"'), 'de reiskeuze: aanbevolen en de vervoerswijzen klikbaar, geen Zelf gaan');
ok(html.includes('data-act="uitleg-sluit"') && !html.includes('Instellingen'), 'de uitleg is te sluiten; de Hulp-knop op de kaart opent hem opnieuw (geen verwijzing naar Instellingen)');
ok(!html.includes('mv-help-x') && (html.match(/data-act="uitleg-sluit"/g) || []).length === 1 && /<button[^>]*data-key="ENTER"[^>]*><span class="ds-z-knop__label">Begrepen<\/span><span class="ds-z-knop__toets"/.test(html) && !/mv-help-toets/.test(html), 'de uitleg heeft één sluitknop Begrepen met de Enter-toets IN de knop, en geen kruisje (21-11)');
ok(UI.uitlegHtml({ gast: true }).includes('Samen spelen') && !UI.uitlegHtml().includes('Samen spelen'), 'een gast leest de Samen spelen-regel bij de uitleg');
ok(!/Zelf gaan/.test(K.KAART_UITLEG.join(' ') + K.GAST_UITLEG + K.GAST_LEGENDA + K.LEGENDA_UITLEG.join(' ')), 'geen uitleg noemt Zelf gaan als reisoptie; Zet routepunt is zelf gaan');
ok(/Je staat hier/.test(UI.hierHtml('Vismarkt')) && UI.hierHtml('Vismarkt').includes('Vismarkt'), 'hint bij je eigen plek op de kaart');
ok(K.KAART_UITLEG.some((l) => /legenda/.test(l)) && UI.uitlegHtml().includes('Lagen'), 'de eerste-keer-uitleg noemt de legenda (de regels) en de knop Lagen (de rijen)');
const leg = UI.legendaHintHtml();
ok(/routepunt/.test(leg) && /reis/.test(leg) && /info/.test(leg), 'legenda: twee korte regels over wat een klik doet', leg);
ok(!leg.includes('Als gast') && UI.legendaHintHtml({ gast: true }).includes('alleen zelf'), 'legenda: alleen een gast leest de Samen spelen-regel');
ok(K.legendaRegels({ gast: true }).length === K.legendaRegels().length + 1, 'legendaRegels: één regel extra voor een gast');

// 5. het keuzevenster bij een verhaalrit: Snel reizen, Zelf gaan, Overslaan, uitgelegd en met aanbevolen
const beat = { to: 'Zoutkamp', length: 9000, ride: 'bus', lines: ['Het ritje.'] };
const t = travelOptions(beat);
ok(t.options[0].label.startsWith('Snel reizen') && t.options[1].label === 'Zelf gaan' && t.options[2].label === 'Overslaan', 'de keuzes heten Snel reizen, Zelf gaan en Overslaan', t.options.map((o) => o.label));
ok(t.options.every((o) => o.uitleg && o.kosten), 'elke keuze heeft een uitleg en kosten');
const ps = panelState(beat);
ok(ps.options.every((o) => o.note) && ps.options.filter((o) => o.badge === 'aanbevolen').length === 1, 'het venster toont een zin per keuze en één aanbevolen keuze');
ok(ps.options.every((o) => /min|direct/.test(o.label)), 'het venster toont de duur');

// 6. de uitleg is terug te vinden bij Besturing > Hulp
ok(HELP_TOPICS.some((x) => x.id === 'kaart') && /Haal weg/.test(helpPlain()) && /passagier/.test(helpPlain()), 'Hulp: een onderwerp over de kaart, het waypoint en het station');

// 7. bronchecks: het station, de kaart en de opslag
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
ok(read('game/js/pausemenu.js').includes("[['Klik'], 'plek kiezen']"), 'de voetregel van de kaart zegt plek kiezen (de knoppen volgen de controller)');
const st = read('game/js/stationtravel.js');
ok(st.includes("'Als passagier meegaan'") && st.includes("'Zelf de trein besturen'") && !st.includes("title: 'Vertrekken'") && !st.includes("title: 'Als passagier meerijden'"), 'station: Zelf de trein besturen of Als passagier meegaan, geen vertrekken of meerijden');
const mv = read('game/js/mapview.js');
ok(mv.includes("act === 'reis' || act === 'info'") && mv.includes("act === 'haalweg'") && mv.includes("name: name || 'Plek op de kaart'"), 'kaart: een klik op een plek opent de actiebalk (geen direct waypoint)');
ok(mv.includes('GAST_REIS_MELDING') && !mv.includes('een rit verplaatst alleen zijn eigen figuur'), 'kaart: een gast leest dat alleen hij reist en wordt niet meer tegengehouden');
ok(mv.includes("h && h.isGoal") && mv.includes("klikActie(getUserWaypoint()"), 'kaart: een klik op het waypoint zelf haalt hem weg (tweede klik)');
ok(mv.includes('{ self: true, hier }') && mv.includes('syncKaartUitleg(world)'), 'kaart: een hint bij je eigen plek en de uitleg volgt je rol');
ok(mv.includes('legendaHintHtml') && mv.includes('legendaHintHtml({ gast })'), 'kaart: de legenda volgt je rol (gast)');
ok(mv.includes('data-card="close"') && mv.includes("act === 'goal'") && mv.includes("act === 'clear'"), 'kaart: de data-card-namen blijven');
ok(read('game/js/storagekeys.js').includes("hudSeen: 'gde-hud-gezien'"), 'opslagsleutel gde-hud-gezien blijft (de uitleg onthoudt zijn eerste keer daar)');

// Samen spelen (#1159): een ping op een gekozen kaartpunt. Alleen met een sessie een vierde actie, solo blijft het bij drie.
{
  const s = K.actieModel({ spot, speler, waypoint: null, opts, samen: true });
  ok(s.acties.map((a) => a.id).join() === 'waypoint,reis,info,ping', 'met Samen spelen komt Ping hier erbij', s.acties.map((a) => a.id));
  const p = s.acties[3];
  ok(p.label === 'Ping hier' && p.toets === '4' && p.icoon && p.sub, 'Ping hier heeft label, cijfertoets 4, icoon en tekst');
  ok(K.actieModel({ spot, speler, waypoint: null, opts, samen: false }).acties.length === 3, 'solo blijft bij drie acties');
  const mv = (await import('node:fs')).readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  ok(/act === 'ping'[^\n]*pingGoal\(world/.test(mv) && /samen: !!world\.coopNet/.test(mv), 'de kaart stuurt de ping via pingGoal en toont de actie alleen met een sessie');
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
