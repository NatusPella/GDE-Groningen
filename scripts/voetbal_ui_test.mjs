// Test van de HTML van het kindscherm Voetbal (#1110, Club-UI 24-11, docs/ontwerp/CLUB-UI-24-11.md): scripts/voetbal_ui_test.mjs. Alleen de pure HTML-functies (geen DOM); de DS3-regels: geen losse kleur (behalve de clubkleuren
// in het wapen, dat zijn gegevens), geen kleur als enige betekenis, een primaire knop per scherm, een ontworpen lege staat, een ontgrendelhint, alles Nederlands, "Grunn" nooit "de Grunn". De bedragen volgen payFor,
// de laagste klasse heeft geen degradatiezone, Manager staat er alleen met de rol, en een gast ziet de Meedoen-regels. Niet door een mens in beeld bekeken: zie docs/VOETBAL-CARRIERE-VERIFICATIE-21-11.md.
import PARKDATA from '../game/js/voetbalparkendata.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wgsToWorld } from '../game/js/rdnew.js';
import { makeParkIndex, HOME_WGS } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as S from '../game/js/voetbalseason.js';
import { viewHtml, TABS, DEEP, voetbalBack, clubIsMine, cardInfo, ui } from '../game/js/voetbalcarriereui.js';
import { wordCount } from '../game/js/hudtext.js';
import { buttonsWithoutGlyph } from '../game/js/dsbutton.js';

let n = 0;
const t = (naam, f) => { try { ui.vraag = null; ui.sel = null; ui.slot = null; ui.filter = 'alle'; ui.liga = null; ui.deel = 'selectie'; ui.clubdeel = 'deel'; f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const [hx, hy] = wgsToWorld(HOME_WGS.lat, HOME_WGS.lon);
const getClub = C.clubResolver(index);
const start = (char = 'anita') => C.createCareer({ char, index, home: { x: hx, y: hy } });
const env = { getClub, unlocked: true, hint: null, char: 'anita', money: 1240, samen: null };
const tekst = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;|&lt;|&gt;|&quot;/g, ' ').replace(/\s+/g, ' ').trim();
const zonderData = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '');     // de clubkleuren in het wapen en de kleurvlakken zijn gegevens
const primair = (h) => (h.match(/class="ds-z-knop(?: ds-m-knop)?(?: ds-z-knop--toets)?(?: vb-doe)?"/g) || []).length;
const zichtbaar = (h) => tekst(h.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ''));
const woorden = (h) => zichtbaar(h).split(' ').filter((x) => /[A-Za-z]/.test(x)).length;

t('niet begonnen en dicht: een lege staat met een weg vooruit (Vrij spelen)', () => {
  const h = viewHtml(C.newCareer(), 'overzicht', { ...env, unlocked: false, hint: 'In Veendam speelt Tessa met het dorpsteam. Daar begint de voetbalcarrière.' });
  assert.match(h, /Veendam/); assert.ok(!/data-vb="start"/.test(h)); assert.match(h, /data-vb="tab:vrij"/); assert.equal(primair(h), 1);
});
t('niet begonnen en open: de uitnodiging met precies een gele knop', () => {
  const h = viewHtml(C.newCareer(), 'overzicht', env);
  assert.match(h, /data-vb="start"/); assert.match(h, /Tammo/); assert.match(h, /Aannemen/); assert.equal(primair(h), 1);
  assert.match(viewHtml(C.newCareer(), 'overzicht', { ...env, char: 'tammo' }), /Tessa/);
});
t('de keuzes: Verder, Vrij spelen, Elftal, Training, Stand en Club alleen als die van jou is; de rest is een stap dieper', () => {
  assert.deepEqual(TABS.map(([id]) => id), ['overzicht', 'vrij', 'selectie', 'training', 'stand', 'club']);
  const c = start();
  const h = viewHtml(c, 'overzicht', env);
  assert.equal(clubIsMine(c), false); assert.ok(!/data-vb="tab:club" aria-pressed/.test(h), 'geen keuze Club'); assert.match(h, /data-vb="tab:club"/, 'wel een knop Club en tenue');
  const mg = { ...c, roles: { trainer: true, manager: true } };
  assert.equal(clubIsMine(mg), true); assert.match(viewHtml(mg, 'overzicht', env), /data-vb="tab:club" aria-pressed="false"/);
  assert.deepEqual(Object.keys(DEEP).sort(), ['bod', 'cijfers', 'kalender', 'meer', 'spelers', 'tactiek', 'trainmeer']);
  for (const [deep, parent] of Object.entries(DEEP)) {
    const d = viewHtml(c, deep, env);
    assert.match(d, /data-vb="terug"/, deep + ' heeft Terug'); assert.match(d, new RegExp(`data-vb="tab:${parent}" aria-pressed="true"`), deep + ' hoort bij ' + parent);
  }
  assert.equal(voetbalBack(null), false, 'zonder paneel niets te doen');
});
t('elk scherm bestaat, zonder losse kleur, percentage, winter of kapotte waarde; de eerste schermen hebben hoogstens 60 woorden en een gele knop', () => {
  const c = C.advanceDays(start('anita'), 3, getClub).career;
  for (const id of [...TABS.map(([x]) => x), ...Object.keys(DEEP)]) {
    const h = viewHtml(c, id, env);
    assert.ok(h.length > 300, id);
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(zonderData(h).replace(/&#\d+;/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '')), `${id}: losse kleur`);
    assert.ok(!/style="[^"]*(color|background:)/.test(h.replace(/background-image:url\('img\/voetbal-stadion\.jpg'\)/g, '')), `${id}: inline kleur`);
    assert.ok(!/de Grunn/i.test(h) && !/undefined|NaN|\[object/.test(h), id);
    assert.ok(!/(winter|sneeuw|jeugdjaren|kindertijd)/i.test(h));
  }
  for (const id of ['overzicht', 'selectie', 'training', 'stand']) {
    const h = viewHtml(c, id, env);
    assert.ok(woorden(h) <= 60, `${id} telt ${woorden(h)} woorden: ${zichtbaar(h)}`);
    assert.ok(!/%|\d+ van \d+/.test(zichtbaar(h)), id + ': geen percentage of x van y');
    assert.ok(primair(h) <= 1, id + ': hoogstens een gele knop');
  }
});
t('Verder: grote foto met tegen wie en een gele Nu spelen; te vroeg of geblesseerd is Trainen de gele knop', () => {
  let c = start('anita');
  let h = viewHtml(c, 'overzicht', env);
  assert.match(h, /ds-z-held/); assert.match(h, /(Thuis|Uit) tegen /); assert.match(h, /data-vb="play"[^>]*aria-disabled="true"[^>]*title="Nog niet aan de beurt"/);
  assert.match(h, /over 3 speldagen/i); assert.equal(primair(h), 1);
  c = C.advanceDays(c, 3, getClub).career;
  h = viewHtml(c, 'overzicht', env);
  assert.ok(!/data-vb="play"[^>]*aria-disabled/.test(h), 'op dag 3 kan je spelen'); assert.match(h, /Nu te spelen/); assert.equal(primair(h), 1);
  assert.match(viewHtml({ ...c, injury: { days: 2, text: 'Je kuit is moe; rust 2 speldagen' } }, 'overzicht', env), /data-vb="play"[^>]*aria-disabled="true"[^>]*title="Je kuit is moe/);
  assert.match(viewHtml(c, 'meer', env), /data-vb="sim"/); assert.match(viewHtml(c, 'meer', env), /data-vb="seizoen"/);
});
t('de bedragen op de wedstrijdkaart volgen payFor: gelijkspel, uitrekenen en de beker', () => {
  const c = C.advanceDays(start('anita'), 3, getClub).career;
  const p = C.payOverview('talent', 'league');
  // kwaliteitsronde 0.70 (S5): de bonussen voor zelf spelen zijn omhoog (voetbalcarriere.js PAY); de kaart volgt payFor
  assert.deepEqual(p, { winst: 185, gelijk: 80, verlies: 25, uitrekenen: 25 });
  assert.match(tekst(viewHtml(c, 'overzicht', env)), /€185 bij winst/);
  const h = tekst(viewHtml(c, 'meer', env));
  assert.ok(h.includes('Winst €185') && h.includes('Gelijk €80') && h.includes('Verlies €25'), h.slice(0, 600)); assert.ok(h.includes('€25 vergoeding, geen bonus'));
  const b = C.payOverview('talent', 'cup');
  assert.deepEqual(b, { winst: 140, gelijk: 40, verlies: 40, uitrekenen: 0 }, 'een beker: meedoen levert 40, winst 140, uitrekenen niets');
  const k = C.payOverview('kroon', 'league');
  assert.equal(k.winst, 390); assert.equal(k.gelijk, 200); assert.equal(k.verlies, 90);
});
t('de wedstrijdverwachting is sterkte tegen sterkte met een zin, geen percentage', () => {
  const c = start();
  const m = C.nextMatch(c, getClub);
  const o = C.matchOutlook(c, getClub, m);
  assert.ok(Number.isFinite(o.mine) && Number.isFinite(o.theirs)); assert.match(o.zin, /^(Bijna gelijk|Jullie zijn favoriet|Zij zijn favoriet)$/);
  assert.equal(C.matchOutlook(c, getClub, null), null);
});
t('Stand: een rustige ranglijst van acht; Cijfers en Kalender een stap dieper', () => {
  const h = viewHtml(start(), 'stand', env);
  assert.equal((h.match(/class="vb-rang( |")/g) || []).length, 8); assert.match(h, /is-jij/); assert.match(h, /data-vb="tab:cijfers"/); assert.match(h, /data-vb="tab:kalender"/);
});
t('Cijfers: acht clubs met kolommen en wapens; de laagste klasse heeft alleen promotie, de Terpklasse beide, de Kroonklasse alleen degradatie', () => {
  const c = start();
  let h = viewHtml(c, 'cijfers', env);
  assert.equal((h.match(/<tr class="ds-m-rij/g) || []).length, 8);
  for (const k of ['Gesp.', 'W', 'Gel.', 'V', 'DS', 'Ptn', 'Vorm']) assert.ok(h.includes(`>${k}<`) || h.includes(`>${k}</th>`), k);
  assert.match(h, /↑ Promotie/); assert.ok(!/↓ Degradatie/.test(h) && !/zone-neer/.test(h), 'geen degradatie in de laagste klasse');
  assert.equal((h.match(/zone-op/g) || []).length, 2);
  assert.match(h, /aria-current="true"/); assert.match(h, /Talentenklasse/); assert.match(h, /class="vb-wapen /);
  ui.liga = 'terp'; h = viewHtml(c, 'cijfers', env);
  assert.equal((h.match(/zone-op/g) || []).length, 2); assert.equal((h.match(/zone-neer/g) || []).length, 2); assert.match(h, /↓ Degradatie/);
  ui.liga = 'kroon'; h = viewHtml(c, 'cijfers', env);
  assert.equal((h.match(/zone-op/g) || []).length, 0); assert.equal((h.match(/zone-neer/g) || []).length, 2); assert.ok(!/↑ Promotie/.test(h));
  assert.deepEqual(S.zonesFor('talent', 8), { op: false, neer: false }); assert.deepEqual(S.zonesFor('talent', 1), { op: true, neer: false });
  assert.deepEqual(S.zonesFor('terp', 7), { op: false, neer: true }); assert.deepEqual(S.zonesFor('kroon', 1), { op: false, neer: false });
});
t('de vorm van een club komt uit de uitslagen: leeg voor de eerste ronde, daarna W, G of V', () => {
  let c = start();
  assert.equal(S.formOf(c.leagues.talent, c.club), '');
  c = C.advanceDays(c, 3, getClub).career; c = C.simulateEvent(c, getClub).career;
  const f = S.formOf(c.leagues.talent, c.club);
  assert.match(f, /^[WGV]$/);
  assert.match(viewHtml(c, 'cijfers', env), new RegExp(`<i class="${f.toLowerCase()}" title="`));
});
t('Elftal: elf rugnummers op het veld, streepje voor jouw conditie, opstelling als keuzes, Fit en Vorm als blokjes; kiezen geeft de speler en (als Trainer) een wissel', () => {
  const c = start('anita');
  let h = viewHtml(c, 'selectie', env);
  assert.equal((h.match(/class="vb-man( vb-man--jij)?"/g) || []).length, 11); assert.equal((h.match(/class="vb-streep/g) || []).length, 1);
  assert.equal((h.match(/data-vb="tactic:formation:/g) || []).length, 3); assert.match(h, /aria-label="Fit/); assert.match(h, /aria-label="Vorm van de ploeg/);
  assert.match(h, /data-vb="tab:tactiek"/); assert.match(h, /data-vb="tab:spelers"/);
  const lu = C.lineupOf(c, getClub, []); assert.ok(lu);
  const tr = { ...c, roles: { trainer: true, manager: false } };
  const slots = [...viewHtml(tr, 'selectie', env).matchAll(/data-vb="slot:(\d+)"/g)].map((m) => +m[1]);
  const metWissel = slots.map((i) => { ui.slot = i; return viewHtml(tr, 'selectie', env); }).find((x) => /data-vb="swap:/.test(x));
  assert.ok(metWissel, 'als Trainer zijn er wissels'); assert.match(metWissel, /data-vb="kijk:/);
  for (const i of slots) { ui.slot = i; assert.ok(!/data-vb="swap:/.test(viewHtml(c, 'selectie', env)), 'zonder rol Trainer geen wissel'); }
});
t('Selectie: een tabel van 18 spelers met zijpaneel; groei en talent alleen waar er data is; niets verzonnen', () => {
  const c = start();
  let h = viewHtml(c, 'spelers', env);
  assert.equal((h.match(/<tr class="ds-m-rij/g) || []).length, 18);
  assert.match(h, /vb-zij/); assert.match(h, /Vaardigheden/); assert.match(h, /teamgemiddelde/); assert.match(h, /plafond/);
  assert.match(h, /Groei deze fase/); assert.match(h, /Dribbelaar/, 'Tessa heeft een talent');
  assert.ok(!/Fit\b|Nog geen talent|Talent geen/.test(h), 'geen verzonnen conditie of lege talentregel');
  assert.match(h, /JIJ/); assert.match(h, /TEAMGENOOT/); assert.match(h, /data-vb="filter:aanvaller"/);
  ui.sel = c.mate.id; h = viewHtml(c, 'spelers', env);
  assert.ok(!/Dribbelaar/.test(h) && !/Talent<\/h3>|>Talent</.test(h), 'Tammo heeft geen talent: de regel blijft weg');
  const andere = C.squadOf(c, c.club, getClub).find((q) => !q.protagonist);
  ui.sel = andere.id; h = viewHtml(c, 'spelers', env);
  assert.ok(!/Groei deze fase/.test(h), 'van een ander is er geen groei bekend');
  ui.filter = 'keeper'; h = viewHtml(c, 'spelers', env);
  assert.equal((h.match(/<tr class="ds-m-rij/g) || []).length, 2);
  ui.filter = 'alle'; ui.sel = null;
  assert.match(viewHtml({ ...c, injury: { days: 2, text: 'Je enkel wil rust' } }, 'spelers', env), /vb-blessure[^>]*>Je enkel wil rust/);
});
t('Kalender en Training: zeven rondes, vijf tegels met stipjes, Trainen met zijn toets; snel trainen, sportdag en blessures een stap dieper', () => {
  const c = start();
  assert.equal((viewHtml(c, 'kalender', env).match(/<li class="ds-z-rij/g) || []).length, 7);
  const tr = viewHtml(c, 'training', env);
  assert.equal((tr.match(/data-vb="focus:/g) || []).length, 5); assert.equal((tr.match(/class="ds-z-tegel[ "]/g) || []).length, 5); assert.match(tr, /aria-pressed="true"/);
  assert.match(tr, /data-vb="train"[^>]*data-key="ENTER"/); assert.match(tr, /ds-z-knop__toets/); assert.deepEqual(buttonsWithoutGlyph(tr), []);
  assert.match(tr, /Oefening: /); assert.match(tr, /data-vb="tab:trainmeer"/);
  const meer = viewHtml(c, 'trainmeer', env);
  assert.match(meer, /data-vb="train:snel"/); assert.match(meer, /data-vb="blessures"/, 'blessures uit te zetten (#1109)');
  const getraind = C.train(c, 'pace').career;
  assert.match(viewHtml(getraind, 'training', env), /data-vb="train"[^>]*aria-disabled="true"[^>]*title="Vandaag al getraind/);
  assert.match(viewHtml(getraind, 'trainmeer', env), /data-vb="train:snel"[^>]*aria-disabled="true"/);
});
t('namen uit de data worden ge-escaped', () => {
  const h = viewHtml(start(), 'stand', { ...env, getClub: () => ({ naam: '<b>x</b>' }) });
  assert.ok(!h.includes('<b>x</b>') && h.includes('&lt;b&gt;x'));
});
t('de kaart in Loopbanen: niet begonnen of stand en niveau', () => {
  assert.equal(cardInfo(C.newCareer(), getClub).gestart, false);
  const k = cardInfo(start(), getClub);
  assert.ok(k.gestart && /Talentenklasse, plek \d/.test(k.stand) && k.niveau === 'Talent' && /over 3 speldagen/.test(k.volgende));
});
t('Tactiek: een formatieveld met elf plekken, vorming en stijl als segment met één gekozen, de bank met kandidaten; zonder rol Trainer alleen lezen', () => {
  const c = start('anita');
  let h = viewHtml(c, 'tactiek', env);
  assert.equal((h.match(/class="vb-spot( vb-spot--jij)?"/g) || []).length, 11); assert.match(h, /class="vb-veld"/); assert.match(h, /vb-bank/);
  assert.equal((h.match(/data-vb="tactic:formation:/g) || []).length, 3); assert.equal((h.match(/data-vb="tactic:style:/g) || []).length, 3);
  assert.ok(!/Naar de bank<\/button><\/span>|ds-z-rij__waarde[^>]*>[^<]*Naar de bank/.test(h), 'geen Naar de bank-regels per speler');
  assert.match(h, /aria-disabled="true"[^>]*title="Opstelling en tactiek zijn van de trainer/); assert.match(h, /data-vb="coach"[^>]*aria-disabled="true"[^>]*title="Alleen als Trainer"/);
  const tr = { ...c, roles: { trainer: true, manager: false } };
  h = viewHtml(tr, 'tactiek', env);
  const aan = (x, k) => (x.match(new RegExp(`data-vb="tactic:${k}:[^"]+" aria-checked="true"`, 'g')) || []).map((m) => m.split('tactic:')[1].split('"')[0]);
  assert.deepEqual(aan(h, 'formation'), ['formation:' + tr.tactic.formation]); assert.deepEqual(aan(h, 'style'), ['style:' + tr.tactic.style]);
  assert.ok(!/data-vb="tactic:[^"]*"[^>]*aria-disabled/.test(h), 'als Trainer kan je kiezen');
  const andere = viewHtml({ ...tr, tactic: { formation: '3-5-2', style: 'aanvallend' } }, 'tactiek', env);
  assert.deepEqual(aan(andere, 'formation'), ['formation:3-5-2']); assert.deepEqual(aan(andere, 'style'), ['style:aanvallend']); assert.match(andere, /Aanvallend: /);
  assert.match(h, /data-vb="pin:start:/); assert.match(h, /data-vb="slot:\d+"/); assert.equal((h.match(/data-vb="slot:\d+"[^>]*aria-pressed="true"/g) || []).length, 1, 'één gekozen plek');
  assert.ok(!/ds-z-tab\b/.test(h));
});
t('Manager: het segment Transfers staat er alleen met de rol, en alleen met wat bestaat; geen achtste tab', () => {
  const c = start('anita');
  assert.ok(!/data-vb="deel:transfers"/.test(viewHtml(c, 'spelers', env)));
  const mg = { ...c, roles: { trainer: true, manager: true }, market: { ...c.market, pool: [] } };
  let h = viewHtml(mg, 'spelers', env);
  assert.match(h, /data-vb="deel:transfers"/);
  ui.deel = 'transfers'; h = viewHtml(mg, 'spelers', env);
  assert.match(h, /Clubkas<[/]small><b>€/); assert.match(h, /ds-z-leeg/); assert.match(h, /data-vb="sell:/); assert.match(h, /title="Alleen in de pauze/);
  assert.match(h, /Budget en jeugdacademie/); assert.match(h, /Omzet per seizoen/); assert.match(h, /data-vb="academy"/, 'de academie en het budget bestaan sinds #1111');
  assert.ok(!/bieding/i.test(h), 'geen biedingen in het scherm: die lopen tussen de AI-clubs');
  const bod = viewHtml({ ...c, offer: { club: c.world.terp[0], seasons: 2, salaryBonus: 90 } }, 'bod', env);
  assert.match(viewHtml({ ...c, offer: { club: c.world.terp[0], seasons: 2 } }, 'overzicht', env), /data-vb="tab:bod"/);
  assert.match(bod, /data-vb="offer:accept"/); assert.match(bod, /2 seizoenen/); assert.match(bod, /geen druk/);
});
t('Club: aandeel, stadion, tenue en sponsors als tekens, per onderdeel (sponsors verhuisd van het hoofdscherm)', () => {
  const c = start('anita');
  const deel = viewHtml(c, 'club', env);
  assert.match(deel, /Aandeel kopen: nog dicht/); assert.match(deel, /€3\.000/);
  for (const d of ['deel', 'stadion', 'tenue', 'sponsors']) assert.match(deel, new RegExp(`data-vb="cldeel:${d}"`));
  ui.clubdeel = 'tenue'; const tenue = viewHtml(c, 'club', env);
  assert.match(tenue, /data-cl="kitvar"/); assert.match(tenue, /data-cl="kitnum"/); assert.match(tenue, /Wapen en kleuren/);
  ui.clubdeel = 'sponsors'; const sp = viewHtml(c, 'club', env);
  assert.match(sp, /data-cl="sponsor"/); assert.match(sp, /Neem aan/); assert.ok(!/data-vb="sponsor:/.test(sp));
  assert.match(viewHtml(c, 'overzicht', env), /data-vb="tab:club"[\s\S]{0,400}?ds-z-punt/, 'een rood punt op Club als er sponsors wachten');
});
t('Samen spelen: een gast beheert zijn eigen club net als de host (transfers, tactiek), speelt zijn competitiewedstrijd in zijn eigen spel; tijdens een wedstrijd is uitrekenen dicht', () => {
  let c = C.advanceDays(start('anita'), 3, getClub).career;
  const gast = { ...env, samen: { gast: true, host: 'Femke', bezig: false } };
  let h = viewHtml(c, 'overzicht', gast);
  assert.ok(!/data-vb="play"[^>]*aria-disabled/.test(h), "een gast speelt zijn eigen competitieronde (#1567)"); assert.ok(!/Femke|Wie het spel opende/.test(h), 'geen hostrechten in de tekst'); assert.match(h, /Een wedstrijd bij de spelerspoort start iedereen/); assert.match(viewHtml(c, 'meer', gast), /data-vb="sim"(?![^>]*aria-disabled)/);
  const bezig = { ...env, samen: { gast: true, host: 'Femke', bezig: true } };
  h = viewHtml(c, 'overzicht', bezig);
  assert.match(h, /Er loopt een wedstrijd\.<\/b> Doe mee [\s\S]*?data-gk="J"[\s\S]*?sla over [\s\S]*?data-gk="N"/); assert.match(viewHtml(c, 'meer', bezig), /data-vb="sim"[^>]*aria-disabled="true"[^>]*title="De wedstrijd loopt nu"/);
  const tr = { ...c, roles: { trainer: true, manager: true } };
  h = viewHtml(tr, 'tactiek', gast);
  assert.ok(!/Femke|team van wie het spel opende/.test(h)); assert.ok(!/data-vb="coach"[^>]*aria-disabled/.test(h), "een gast coacht zijn eigen wedstrijd");
  assert.equal((h.match(/data-vb="tactic:[^"]*"[^>]*aria-disabled="true"/g) || []).length, 0, 'de tactiek is van het eigen profiel');
  ui.deel = 'transfers'; h = viewHtml({ ...tr, market: { ...tr.market, pool: [{ ...C.squadOf(tr, tr.club, getClub)[1], id: 'x1', name: 'Test Speler' }] } }, 'spelers', gast);
  assert.ok(!/title="Alleen in je eigen wereld"/.test(h), 'transfers zijn van het eigen profiel'); assert.match(h, /data-vb="scout:x1"(?![^>]*aria-disabled)/);
  const solo = viewHtml(c, 'overzicht', { ...env, samen: { gast: false, host: '', bezig: false } });
  assert.ok(!/Doe mee |start de wedstrijden/.test(solo), 'de host zelf ziet gewoon Speel de wedstrijd');
});
t('de css van het scherm: geen hex, het blad scrolt als het niet past en index.html laadt het', () => {
  const css = fs.readFileSync(new URL('../game/js/ds-voetbal.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css) && !/rgba?\(/.test(css), 'ds-voetbal.css heeft geen hex of rgb');
  assert.match(css, /\.pm-voetbal \{ overflow: auto; \}/);
  assert.ok(fs.readFileSync(new URL('../game/index.html', import.meta.url), 'utf8').includes('href="js/ds-voetbal.css"'), 'index.html laadt ds-voetbal.css');
});
console.log(`voetbal_ui_test ok (${n} groepen)`);
