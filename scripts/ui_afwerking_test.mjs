// UI-afwerking 0.70 (G26, #1460): pure controles op de schermen die in die ronde zijn bijgewerkt. Elk blok noemt zijn issue.
//   node scripts/ui_afwerking_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
let n = 0;
const t = async (naam, f) => { try { await f(); n++; } catch (e) { console.error('FOUT', naam); throw e; } };
const geheugen = {};
globalThis.localStorage = { getItem: (k) => (k in geheugen ? geheugen[k] : null), setItem: (k, v) => { geheugen[k] = String(v); }, removeItem: (k) => { delete geheugen[k]; } };

await t('#1224: de naamkaart herhaalt het akkoord niet als het al aan staat; zonder akkoord blijft de schakelaar', async () => {
  const { onlineStartHtml } = await import('../game/js/onlineconsentui.js');
  const al = onlineStartHtml({ naam: 'Tammo', akkoordAl: true });
  assert.doesNotMatch(al, /os-consent-vink/, 'geen tweede schakelaar');
  assert.doesNotMatch(al, /os-wie-uit/, 'geen tweede tabel Wie ziet wat');
  assert.match(al, /staat al aan/);
  assert.match(onlineStartHtml({ naam: 'Tammo' }), /os-consent-vink/, 'zonder akkoord vraagt de kaart het wel');
});

await t('#1278: Instellingen > Samen spelen is één kaart: naam met een gele hoofdknop en de schakelaar van het akkoord', async () => {
  const { onlineInstellingHtml } = await import('../game/js/onlineconsentui.js');
  const uit = onlineInstellingHtml({ naam: '', meedoen: false });
  assert.match(uit, /os-inst-kaart[\s\S]*data-naam-bewaar[\s\S]*os-inst-akkoord/, 'naam en akkoord in één kaart');
  assert.match(uit, /class="os-knop os-doorgaan" data-naam-bewaar/, 'Naam bewaren is de hoofdknop');
  assert.match(uit, /m-sw os-inst-sw" disabled/, 'zonder akkoord: de schakelaar staat dicht, met de reden erbij');
  assert.doesNotMatch(uit, /data-akkoord-in/);
  const aan = onlineInstellingHtml({ naam: 'Tammo', meedoen: true });
  assert.match(aan, /data-akkoord-in checked/, 'met akkoord: uitzetten trekt het in');
});

await t('#1278, #1279: Samen spelen zonder naam is een lege staat met de stappen; Hulp wijst er alleen naartoe', async () => {
  const sp = lees('game/js/samenpanel.js');
  assert.match(sp, /root\.innerHTML = samenLeegHtml\(\)/);
  assert.match(sp, /samenLeegHtml[\s\S]*?data-profiel[\s\S]*?SAMEN_HULP/, 'de hoofdknop en daaronder de stappen');
  assert.doesNotMatch(sp, /cs-kop-t">Samen spelen</, 'geen tweede kop Samen spelen onder de paginakop');
  const { HELP_TOPICS, SAMEN_HULP } = await import('../game/js/helpoverview.js');
  const samen = HELP_TOPICS.find((x) => x.id === 'samen');
  assert.equal(samen.lines.length, 1, 'Besturing > Hulp: één regel met de weg naar Spel > Samen spelen');
  assert.match(samen.lines[0], /Spel › Samen spelen/);
  assert.ok(SAMEN_HULP.length >= 4 && SAMEN_HULP.every((r) => r.length < 160), 'de stappen zijn kort');
});

await t('#1280: Veroverd gebruikt de onderstreepte tabrij van het menu, geen pillen', async () => {
  const v = lees('game/js/veroverdpanel.js');
  assert.match(v, /class="m-tabs vo-tabs"><nav class="m-tablist" role="tablist"/);
  assert.doesNotMatch(v, /class="ds-z-tab"/);
});

await t('#1279: Standaard herstellen staat binnen de rand van het blad', async () => {
  const css = lees('game/js/pausemenu.css');
  assert.match(css, /\.pm-reset-voet \{[^}]*padding: var\(--ds-s-3\) var\(--pm-pad-x/);
});

await t('#1274/#1243: Land en bedrijf houdt koppen heel, één gele knop, Club met een echte lege staat', async () => {
  const css = lees('game/js/farm.css');
  // de blokken in de scrollende pane krimpen niet (anders een groene balk met afgeknipte kop)
  assert.match(css, /\.pm-boerderij > \.bd-main > \.bd-pane > \* \{ flex-shrink: 0; \}/);
  assert.match(css, /\.pm-boerderij > \.bd-main > \.bd-pane \{ padding-left: 0; box-shadow: none; \}/);
  assert.match(css, /\[data-sub="club"\] \.pm-pane-top,/);
  const bd = lees('game/js/boerderijui.js');
  assert.match(bd, /bd-begin[\s\S]*?class="ds-z-knop ds-z-knop--secundair" data-bd-weg="1">Zet de akker op de kaart/, 'Begin je boerderij is secundair; de gele knop zit in de kaart Nu');
  const { clubBodyHtml } = await import('../game/js/clubui.js');
  const leeg = clubBodyHtml({ career: null, money: 0 });
  assert.match(leeg, /ds-z-leeg ds-zeef bz-leeg/);
  assert.match(leeg, /<svg class="ic/);
  assert.match(leeg, /data-goto="voetbal"/);
  assert.equal((leeg.match(/<p /g) || []).length, 1, 'één zin');
});

await t('#1399: de verhaaltitel Een zomer in Grunn staat in credits, titelkaarten en het menu; de oude werktitel niet meer in speltekst', async () => {
  const { STORY_TITLE, GAME_TITLE } = await import('../game/js/logo.js');
  assert.equal(STORY_TITLE, 'Een zomer in Grunn');
  assert.equal(GAME_TITLE, 'GDE Groningen – Zomer vol misdaad', 'de spelnaam blijft los');
  const { CREDITS_HTML } = await import('../game/js/credits.js');
  assert.match(CREDITS_HTML, /Het verhaal: Een zomer in Grunn\./);
  const story = lees('game/js/story.js');
  assert.equal((story.match(/title: STORY_TITLE/g) || []).length, 2, 'epiloog- en deelkaart');
  assert.match(story, /big: STORY_TITLE, kicker: GAME_TITLE/, 'de aftiteling');
  assert.match(lees('game/js/pausemenu.js'), /if \(tab === 'verhaal'\) sheetNote\(\[STORY_TITLE, /);
  for (const f of ['story.js', 'storyarc_nieuw.js', 'credits.js', 'openingfilm.js', 'pausemenu.js', 'logo.js']) {
    assert.doesNotMatch(lees('game/js/' + f).replace(/de oude werktitel is vervallen/, ''), /Alles voor één eierbal/, f);
  }
  assert.match(lees('game/js/storyarc.js'), /ARC_ID = 'nieuw'/, 'ARC_ID blijft nieuw');
});

await t('#1254/#1237 (G36): winkelrijen tonen het eigen plaatje, de preview van wapen en voertuig is groot genoeg', async () => {
  const ui = lees('game/js/shopui.js');
  assert.ok(ui.includes('fillThumbs(list, flatItems(sections))'), 'na elke lijsttekening de plaatjes');
  assert.ok(ui.includes('renderSnapshot(spec, THUMB_PX, THUMB_PX'), 'dezelfde gedeelde renderer als de preview');
  assert.ok(ui.includes('whenThumbBlank(url'), 'een leeg plaatje valt terug op het icoon');
  assert.ok(ui.includes('cancelSnapshots(THUMB_GROUP)'), 'bij sluiten vervalt wat nog wacht');
  const css = lees('game/js/shopui.css');
  assert.ok(/#shop-menu \.sm-stage \{[^}]*min-height: clamp\(120px/.test(css), 'het podium krimpt niet meer tot 96 px');
  assert.ok(css.includes('.sm-stage.compact { flex: none; height: clamp(140px'), 'het wapenvak is hoger');
  const cp = lees('game/js/clothingpreview.js');
  assert.ok(cp.includes('const PIECE_CELL = 0.85;'), 'het stuk is bijna zo groot als het personage');
});

console.log(`ui_afwerking_test: ${n} controles ok`);
