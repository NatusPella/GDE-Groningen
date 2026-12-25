// De HUD gebruikt de statuskleuren uit de a11y-paletten en geen eigen hexen (#479). Dit is de
// statische kant van die afspraak: in de kaarten, het keuzepaneel en de minigamebalk mag een
// kleur alleen als `var(--mk-*)` met terugvalwaarde staan, zodat een kleurenblindmodus meedoet.
//
// Twee soorten kleuren mogen wel los staan, en ze staan allebei op één plek in het bestand:
// - de identiteitskleur per minigame (`accent: '#...'` in de MINIGAMES-tabel);
// - de vulling en lijnen van de SVG-pictogrammen (`fill="#..."` / `stroke="#..."`).
// Alles daarbuiten is tekst- of chroomkleur uit DESIGN_SYSTEM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (v, wat) => { if (!v) { console.log('FAIL ' + wat); fails++; } };
const read = (f) => fs.readFileSync(path.join(ROOT, 'game', 'js', f), 'utf8');

const CHROOM = new Set(['#f0ede4', '#f2f2f2', '#0c140e', '#17301f', '#ffffff', '#fff', '#a9a69b', '#fbfaf5', '#12200f']);

// Wat overblijft nadat de toegestane soorten eruit zijn.
function strayHexes(file, allow = new Set()) {
  let text = read(file);
  text = text.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()');
  // een tokendefinitie is de plek waar een hex mag staan; de fallback erbij is dezelfde kleur
  text = text.replace(/--[a-z0-9-]+:\s*#[0-9a-fA-F]{3,6}/g, '--token');
  text = text.replace(/accent:\s*'#[0-9a-fA-F]{6}'/g, 'accent');
  text = text.replace(/(fill|stroke)="#[0-9a-fA-F]{3,6}"/g, '$1=""');
  const hexes = [...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());
  return [...new Set(hexes.filter((h) => !CHROOM.has(h) && !allow.has(h)))];
}

const kaarten = read('hudcards.css');
for (const soort of ['missie', 'bijbaan', 'geld', 'politie', 'gevaar', 'prestatie']) {
  ok(new RegExp(`data-kind="${soort}"\\]\\s*\\{\\s*--hc:\\s*var\\(--mk-`).test(kaarten),
    `hudcards.css: kaart "${soort}" haalt zijn kleur uit --mk-*`);
}
const kaartStray = strayHexes('hudcards.css');
ok(kaartStray.length === 0, 'hudcards.css: kleuren buiten de tokens: ' + (kaartStray.join(', ') || 'geen'));

const keuze = read('choicepanel.js');
ok(/var\(--cw-acc,\s*var\(--mk-mission/.test(keuze), 'choicepanel.js: het accent komt uit de mission-token');
ok(!/#d9a441|#5dff7a|#ff9a3c|#ffd23f/.test(keuze.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()')),
  'choicepanel.js: geen losse statushexen meer');
const keuzeStray = strayHexes('choicepanel.js');
ok(keuzeStray.length === 0, 'choicepanel.js: kleuren buiten de tokens: ' + (keuzeStray.join(', ') || 'geen'));

const mg = read('minigamekit.js');
ok(!/#6cc070|#5dff7a/.test(mg.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()')),
  'minigamekit.js: geen losse statushexen meer in de balk');
const mgStray = strayHexes('minigamekit.js');
ok(mgStray.length === 0, 'minigamekit.js: kleuren buiten de tokens en de accenttabel: ' + (mgStray.join(', ') || 'geen'));

// De kaartactiebalk (#602): alle kleuren als token met terugval, dus de kleurenblindmodi doen mee.
const kaartactie = read('kaartactieui.js');
const actieStray = strayHexes('kaartactieui.js');
ok(actieStray.length === 0, 'kaartactieui.js: kleuren buiten de tokens: ' + (actieStray.join(', ') || 'geen'));
ok(!/#5dff7a|#ff9a8a|#9aa3ad|rgba\(95,\s*180,\s*217/.test(kaartactie), 'kaartactieui.js: geen eigen groen, rood, grijs of blauw meer');

// De TV-overlay (#803): eigen --fm-*-tokens in de inline stijl, zodat er geen losse hexen meer staan.
const tv = read('furniture.js');
ok(/--fm-green:\s*(?:#3fc97a|var\(--ds-c-licht-groen\)|var\(--ds-c-ink-bord\))/.test(tv) && /--fm-ink:\s*(?:#f0ede4|var\(--ds-c-creme\)|var\(--ds-c-ink-inkt\))/.test(tv) && /--fm-amber:\s*(?:#e8c93a|var\(--ds-c-ink-geel\)|var\(--ds-c-ink-bord\))/.test(tv), 'TV-overlay: eigen --fm-*-tokens');
ok(/border:var\(--ds-lijn-dik\) solid var\(--ds-c-ink-inkt\)/.test(tv) && /color:var\(--fm-ink\)/.test(tv) && /color:var\(--fm-amber\)/.test(tv), 'TV-overlay: kleuren via de tokens');

// #809: pingkleuren volgen de marker-/kleurenblindpaletten en de controllerfocus is crème.
const coopping = read('coopping.js');
ok(/markerColors\(\)/.test(coopping) && !/#4fb3ff|#ff5a4f|#f2c94c/.test(coopping), 'coopping.js: pingkleuren uit markerColors()');
const focusCss = read('a11y.css');
ok(/html\.pad-active[\s\S]*?outline: 2px solid var\(--(?:ink|ds-focus-pad)/.test(focusCss) && !/outline: 2px solid #3fc97a/.test(focusCss), 'a11y.css: één crème focusring voor alle invoer');

// De golf-HUD (#597): de statuskleuren staan als token met terugval, dus de kleurenblindmodi doen mee.
const golf = read('golfhud.js');
// #624: de pvp-teams volgen de statuskleuren en hebben daarnaast een vorm.
const pvpSrc = read('pvparena.js');
ok(strayHexes('pvparena.js').length === 0, 'pvparena.js: geen losse hex naast de tokens');
ok(/kleur: 'var\(--mk-user, #c068ff\)', vorm: 'driehoek'/.test(pvpSrc) && /kleur: 'var\(--mk-job, #ff9a3c\)', vorm: 'vierkant'/.test(pvpSrc), 'pvparena.js: teamkleuren via de tokens, met een vorm');
const golfStray = strayHexes('golfhud.js');
ok(golfStray.length === 0, 'golfhud.js: kleuren buiten de tokens: ' + (golfStray.join(', ') || 'geen'));
ok(!/#ff9a3c|#ffd23f|#5dff7a/.test(golf.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()')), 'golfhud.js: geen losse statushexen meer');

// De padel-HUD (#599): geen eigen blauw meer, puntstand en flits via de tokens, GP uitgelegd.
const padel = read('padel.js');
ok(/const ACCENT = mgThema\('padel'\)\.accent/.test(padel), 'padel.js: het accent komt uit de accenttabel');
ok(!/#3aa6e8|#ffd23f|#5dff7a/.test(padel.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()')), 'padel.js: geen eigen blauw of losse statushexen in de HUD');
ok(/pb-teams i \{[^}]*var\(--ds-c-ink-bord\)/.test(padel) && /GP = gouden punt/.test(padel), 'padel.js: de puntstand is een token en GP heeft uitleg');


// De machinist (#625): de cabine gebruikt de tokens (geen eigen blauw/rood), en de knipperende
// waarschuwingsbalk stopt bij "Beweging beperken" en "Flitsen beperken".
const cab = read('treincabine.js');
ok(!/#3a7bd5|#7fb2ff|#d94a3a|#ffd23f|#ff9a3c|#5dff7a/.test(cab.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()')), 'treincabine.js: geen eigen blauw of losse statushexen in de cabine');
ok(/prefers-reduced-motion: reduce\) \{ #hud \.tc-cab \.tc-alert \{ animation: none; \}/.test(cab) && /html\.reduce-motion #hud \.tc-cab \.tc-alert, html\.reduce-flash #hud \.tc-cab \.tc-alert \{ animation: none !important; \}/.test(cab), 'treincabine.js: de waarschuwing stopt bij Beweging/Flitsen beperken');
const mach = read('machinist.js');
ok(/var\(--mk-danger[\s\S]{0,140}var\(--mk-mission[\s\S]{0,140}var\(--mk-ok/.test(mach), 'machinist.js: de remmeter gebruikt de tokens');
ok(/key\('BACKSPACE'\)/.test(mach) && /const INTRO = /.test(mach) && /tractie, .{0,80}noodrem\./.test(mach), 'machinist.js: korte intro en kern-help');

// De cockpit-HUD's (#632): de CSS van bus, heli en vliegtuig haalt zijn kleuren uit de tokens; de
// canvas- en 3D-kleuren van de instrumenten en wereldborden blijven beeld, geen HUD-chroom.
for (const f of ['helirun.js', 'heliflight.js', 'busbestuurhud.js', 'busboard3d.js', 'instrumenten.js']) {
  const bron = read(f);
  const cssBlokken = [...bron.matchAll(/const CSS = \x60([\s\S]*?)\x60;/g)].map((m) => m[1]).join('\n');
  const zonderTerugval = cssBlokken.replace(/var\(--[a-z-]+,\s*#[0-9a-fA-F]{3,6}\)/g, 'var()');
  ok(!/#f0c21a|#ff7ab6|#ffb21a|#d93a2b|#ffc21a|#ff6a4a|#ff5a4a|#5dff7a/.test(zonderTerugval), f + ': cockpit-CSS zonder losse statushexen');
  if (cssBlokken) ok(/var\(--mk-/.test(cssBlokken), f + ': de cockpit gebruikt de tokens');
}

// De heist-UI (#629): geen handgeschreven font en geen eigen goud meer; de bouwtekening haalt het
// goud uit de mission-token (per kleurenblindmodus) en de rolchip is 44 px op touch.
const heistCss = read('heist.css');
ok(!/Segoe Print|Bradley Hand|Comic Sans|#f2c14e/.test(heistCss), 'heist.css: geen handgeschreven font of eigen goud');
ok(/font-family: var\(--ds-font-zeef-tekst\);/.test(heistCss), 'heist.css: de notitie staat in het DS3-lettertype (#1209)');
const heistUi = read('heistui.js');
ok(/GOLD = \(\) => markerColors\(\)\.mission/.test(heistUi), 'heistui.js: het goud komt uit de mission-token');
ok(!/Segoe Print|Bradley Hand|Comic Sans|system-ui/.test(heistUi), 'heistui.js: geen handgeschreven font of system-ui meer');
ok(/\.hx-rolechip \{[\s\S]*?min-height: 44px/.test(heistCss) && !/roleEl\.style\.cssText/.test(heistUi), 'heist.css: de rolchip is 44 px op touch');

// De per-bord issues (#596/#614/#615/#617/#619/#620): de statuskleuren komen uit de tokens en de
// borden dragen hun eigen vorm (boeiencellen, duikstreep, startlichten, balansmidden, klimvlag).
const waterski = read('waterski.js');
ok(/cells = s\.gates\.map/.test(waterski) && /Laatste kans/.test(waterski) && /Armen/.test(read('zwemstatus.js')), 'waterski/zwembad: baan als vorm en laatste kans');
const zwembad = read('zwembad.js');
// #985: de strook (simhud.js, zwemstatus.js) vervangt het bord: duikbalk en armen als meter, staat in een woord (Nu!, Moe)
const zwemst = read('zwemstatus.js');
ok(/simHudTik\(0, zwemHudModel/.test(zwembad) && !/var\(--mk-/.test(zwembad) && /{SPATIE} als de balk bij het streepje is/.test(zwemst) && /'Moe'/.test(zwemst), 'zwembad: duik- en vermoeidheidsmeter in de strook, staat in een woord');
const kart = read('kartbaan.js');
// #985: de strook (simhud.js, kartstatus.js) vervangt het bord; het bord blijft alleen voor de tussenstand bij een race tegen anderen
ok(/standTabel\(/.test(kart) && /simHudTik\(0, kartHudModel/.test(kart) && !/var\(--mk-job/.test(kart), 'kartbaan: tussenstand als tabel, de strook uit simhud.js zonder eigen kleuren');
const kartst = read('kartstatus.js');
ok(/Startlichten: /.test(kartst) && /Driftlading/.test(kartst), 'kartbaan: startlichten en driftmeter in de strook');
const skate = read('skatepark.js');
ok(/mark: 0\.5/.test(skate) && /var\(--mk-danger, #d93f3f\)/.test(skate) && /text: 'balans'/.test(skate), 'skatepark: balansmeter via token met middenstreep');
const klim = read('klimtoren.js');
ok(/var\(--mk-danger, #d93f3f\)/.test(klim) && /text: 'arm'/.test(klim) && /klimtoren: \{ titel: 'KLIMTOREN ZERNIKE', accent: '#d9455f', icoon: 'vlag' \}/.test(mg), 'klimtoren: armenbalk via token, vlag als icoon');

// #613 / #985 hengelen: de strook van de light sims (simhud.js, model in hengelstatus.js) vervangt het bord; het bord blijft alleen voor de stand van de anderen in de wedstrijd.
const hengelen = read('hengelen.js');
ok(/simHudTik\(0, hengelHudModel\(/.test(hengelen) && !/Vrij hengelen<\/span>/.test(hengelen), 'hengelen: één strook voor beide modi');
ok(/beetTotaal/.test(hengelen) && /simHudPop\(/.test(hengelen) && /kicker: 'Hengelen', key: 'hengel-vrij-klaar'/.test(hengelen), 'hengelen: beetmeter, opspringende vangst en het sessie-einde als beloningskaart');

// #621 rondvaart: droge kadenaam, krom Nederlands weg, uitslag noemt de gemiste kade en de seconden.
const dienst = read('simdienst.js');
ok(/Kade bij de brug/.test(dienst) && !/naam: Kade \$\{k\}/.test(dienst), 'rondvaart: kades hebben een droge naam');
const acts = read('activities.js');
ok(/kade\(s\) gemist/.test(acts) && /Meer eerst aan bij een jachthaven/.test(acts), 'rondvaart: uitslag noemt de gemiste kade en het Nederlands klopt');
// De vijf restpunten van de activiteit-HUD's.
const disc = read('discgolf.js');
ok(/powerForBasket/.test(disc) && (disc.match(/mark: doelKracht\(g, dist\)/g) || []).length === 2, 'discgolf: de laadbaar heeft een streefstreep uit powerForBasket (#598)');
const sk = read('skatepark.js');
ok(/extra = `<span class="sk-bal">/.test(sk) && !/flash = g\.b\.grind\.bal >/.test(sk), 'skatepark: de balanstip staat op een eigen regel (#619)');
ok(/standTabel\(/.test(klim) && !/stand \? `<span>/.test(klim), 'klimtoren: de online stand is een tabel (#620)');
ok(/\[data-sfeer="vaardienst"\] \{ border-bottom: var\(--ds-lijn-zeef\) solid var\(--ds-c-ink-inkt/.test(mg), 'rondvaart: de kadeband staat op het bord (#621)');
ok((mg.match(/clip-path: polygon/g) || []).length >= 8, 'de bordvormen hebben eigen silhouetten (#596)');
ok(/function boardBox\(vw, ui = 1\)/.test(mg), 'de bordmaat is als pure functie na te rekenen (#596)');


// #599 padel: het eigen bord staat op dezelfde sfeerroute, schaalt mee en noemt de opener bij naam.
const padelHud = read('padel.js');
ok(/sfeerVlakHtml\('padel'\)/.test(padelHud) && /dataset\.sfeer = 'padel'/.test(padelHud), 'padel: eigen bord op de sfeerroute (#599/#595)');
ok(/getSettings\(\)\.onlineNaam/.test(padelHud) && /profiel \|\| eigen/.test(padelHud), 'padel: de teamnaam is de spelersnaam van de opener, niet vast Tammo/Tessa');
ok(/calc\(20px \* var\(--ui, 1\)\)/.test(padelHud), 'padel: het bord schaalt mee met --ui');
// #643: de telefoon en de prestatiekaart volgen dezelfde tokens; ook rgba() telt mee.
const telefoonCss = read('phonefeed.css');
ok(!/#8fd3ff|#ff5a4a|rgba\(30, 36, 31|rgba\(14, 19, 15/.test(telefoonCss), 'phonefeed.css: geen eigen blauw, tweede rood of eigen bijna-zwart');
ok(/var\(--ds-c-ink-bord\)/.test(telefoonCss) && /var\(--ds-c-rood\)/.test(telefoonCss) && !/#[0-9a-fA-F]{3,8}\b/.test(telefoonCss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/#(hud|pause-menu)\b/g, '')), 'de telefoon gebruikt de ds-tokens, geen losse hex (#998)');
const prestatieCss = read('hudcards.css');
ok(!/rgba\(232, 201, 58/.test(prestatieCss) && /color-mix\(in srgb, var\(--hc\) 45%/.test(prestatieCss), 'de prestatiekaart heeft één accent uit --hc, ook voor rgba()');

// De identiteitskleuren staan op één plek: de accenttabel. Zo kan niemand er stilletjes een
// statuskleur tussen schuiven zonder dat deze test het ziet.
const accenten = [...mg.matchAll(/accent:\s*'(#[0-9a-fA-F]{6})'/g)].map((m) => m[1].toLowerCase());
ok(accenten.length >= 15, 'minigamekit.js: de accenttabel is gevonden (' + accenten.length + ' spellen)');
// #596: boeren en het vertrekbord hergebruiken bewust een bestaand accent (geen nieuwe hex).
const paren = [...mg.matchAll(/(\w+): \{ titel: '[^']*', accent: '(#[0-9a-fA-F]{6})'/g)].map((m) => [m[1], m[2].toLowerCase()]);
const uniek = paren.filter(([k]) => !['boeren', 'station'].includes(k)).map(([, a]) => a);
ok(new Set(uniek).size === uniek.length, 'minigamekit.js: elke minigame heeft een eigen accentkleur (behalve de twee hergebruikte sfeerranden)');

// #645: dezelfde ratchet voor de HUD-modules die nog niet in de lijst hierboven stonden.
// De baseline is de stand bij #645; een nieuwe hex buiten tokens/chroom laat de test
// vallen. Alleen naar beneden bijwerken (haakjes eruit als een kleur weg is).
const HUD_DRIFT = {
  'hud_panel.css': ['#f3dc6a', '#e8c93a', '#7a6610', '#d93f3f', '#ff9a9a', '#3fc97a', '#2b5f8f', '#ffd36a', '#1e9e56', '#c8d0c9', '#8f2626', '#f07a5a', '#a3b2a6', '#ff6f61', '#ffd23f', '#f2d36b', '#f2c14e', '#9cc1f0', '#f39a8c'],
  'phonefeed.css': [],
  'achievements.js': ['#3fc97a', '#6fe39d', '#1e9e56', '#e8c93a', '#fff0a8', '#d9a91e'],
  'golfhud.js': [],
  'padel.js': ['#3f8a4a', '#2f6fb8', '#f4f4ee', '#f2ede0', '#dff04a'],
  'carbid.js': ['#e9e0c8', '#b8352a', '#1d1d1d', '#f2ede0', '#ffd23f'],
  'kermis.js': ['#fff6d8', '#ffd23f', '#c8261e', '#f2e8d0', '#1d2a6a', '#7a1e1e', '#f2ede0'],
  'treincabine.js': [],
  'heistui.js': ['#3fc97a', '#d93f3f', '#0f1c13'],
  'pigeonmode.js': [],
  'pigeonguide.js': [],
  // #632: de cockpit-rand leent alleen tokens en chroom.
  'cockpit.js': [],
  // #633: de gedeelde uitje-kaart leent alles van de sfeer- en thematabellen.
  'uitjepaneel.js': [],
  'kaartactieui.js': [],
  // De drie menu-panelen zetten sinds de menu-ronde hun eigen opmaak op met zetCss(). Ze zijn
  // panelen van het pauzemenu (zie de menu-surface in hudbus.js) en gebruiken alleen chroom:
  // geen losse kleuren, dus een lege basis is geen verlegenheid maar de gemeten stand.
  'achievementsui.js': [],
  'cheatsui.js': [],
  'fotomodusui.js': [],
  'bigmoment.js': [],
  // De voertuighud van het vliegtuig en de trein en de keuzekaart van de loopbaan (29-11): geen losse kleuren, alleen tokens (hexen staan alleen als var()-terugval).
  'aircrafthud.js': [],
  'aircraftlightctl.js': [],
  'planecockpit.js': [],
  'trainrideboard.js': [],
  'career_choice_ui.js': [],
  // De zenderkaart (F3q, kwaliteitsronde 0.70): de kaart zelf alleen tokens; de kleuren van de beeldmerken staan in channelemblems.js (data).
  'radiocardui.js': [],
  // De startkaarten en de uitnodigingsregel (#1791): alleen tokens (hexen staan alleen als var()-terugval).
  'launchchoiceui.js': [],
};
for (const [f, basis] of Object.entries(HUD_DRIFT)) {
  const nieuw = strayHexes(f).filter((h) => !basis.includes(h));
  ok(nieuw.length === 0, `${f}: nieuwe kleur buiten de tokens/baseline: ${nieuw.join(', ') || 'geen'}`);
}

// Iedere surface uit hudbus.js moet of geauditeerd zijn, of met een reden als beeld
// (canvas/3D/wereld) buiten de HUD-chroom vallen. Zo kan een nieuwe HUD-module er
// niet stilletjes tussen glippen (#645).
const { SURFACES } = await import('../game/js/hudbus.js');
const HUD_AUDIT = new Set([...Object.keys(HUD_DRIFT), 'hudcards.css', 'choicepanel.js', 'minigamekit.js', 'kaartactieui.js']);
// beeld/canvas/wereld: kleuren horen bij het spelbeeld of de 3D-wereld, niet bij HUD-chroom
const BUITEN = new Set(['aimassist.js', 'banter.js', 'bakeround.js', 'boerderijui.js', 'farmhud.js', 'farmcards.js', 'simhud.js', 'busbestuurhud.js', 'busboard3d.js', 'casework.js', 'cinematics.js', 'coophold.js', 'coophud.js', 'coopscene.js', 'coopspelersui.js', 'coopwedstrijd3d.js', 'dorpsuitjes.js', 'drunk.js', 'furniture.js', 'garageui.js', 'gfxprofile.js', 'heliflight.js', 'helirun.js', 'hud_panel.js', 'hudcards.js', 'hudgps.js', 'hudtext.js', 'input.js', 'instrumenten.js', 'intromontage.js', 'loopbaanui.js', 'lowhealth.js', 'mapview.js', 'menumelding.js', 'multiplayerhostwisselui.js', 'namecard.js', 'padtest.js', 'partnerhud.js', 'pausemenu.js', 'phone.js', 'phonefeed.js', 'planeflight.js', 'postfx3d.js', 'postgame.js', 'profileoverlay.js', 'prompts.js', 'radiosub.js', 'reisrit.js', 'reisrit3d.js', 'respawn.js', 'reuzenrad.js', 'rondvaartchase.js', 'serverbrowserui.js', 'savegame.js', 'scene3d.js', 'shopui.js', 'sikkomfeed.js', 'speech.js', 'spullen.js', 'stagesets.js', 'startscreen.js', 'stationtravel.js', 'story.js', 'storycontact.js', 'storydev.js', 'storytalk.js', 'storytest.js', 'stunthud.js', 'subtitles.js', 'testmenu.js', 'textfield.js', 'todoui.js', 'touch.js', 'trailer.js', 'verhaalui.js', 'veroverdpanel.js', 'beleidswinkel.js', 'visboekui.js', 'wrakduikenlive.js']);
// Technische info (gpudiag.js): een diagnosevenster met eigen donkere opmaak, geen HUD-chroom.
BUITEN.add('balloonride3d.js'); // de ballonrit-regel (#1377): een tekstregel onderin zonder losse kleuren (alleen tokens)
BUITEN.add('sightingnotice.js'); // de ontdekmelding (#1415): zet alleen tekst in het element van de plaatsnaam; de kleuren staan in hud_panel.css (tokens)
BUITEN.add('gpudiag.js');
BUITEN.add('gpuherstel.js'); // de donkere sluier bij een verloren beeldcontext: een vlak, geen HUD-chroom
BUITEN.add('divefx3d.js'); // het beeld onder water: een effect op de camera (#1578), geen HUD-chroom
BUITEN.add('invariantpanel.js'); // het ontwikkelpaneel (F7): alleen met ?dev, niet voor de speler
BUITEN.add('recapcardrun.js'); // de recapkaart Waar waren we? bouwt op de ds-kaartstijl; eigen kleuren komen uit tokens
BUITEN.add('departuretimelineui.js'); // de tijdlijn in het vertrekbord: een element van het bord, geen HUD-chroom
BUITEN.add('vrachtschermen.js'); // het ritkaartje (.ds-z-kaart, tokens) en de vermoeidheidsrand (binnenschaduw in var(--ds-c-glas)): geen eigen kleuren buiten de tokens (#1687)
BUITEN.add('voetbalcarriereui.js'); // een paneel in het pauzemenu (Loopbanen), geen HUD-chroom
BUITEN.add('voetbaltvlayer.js'); // de tv-laag van de voetbalwedstrijd (beeld in de wedstrijd, geen HUD-chroom)
BUITEN.add('multiplayerphrasesradial.js'); // het wiel met snelle zinnen (eigen ds-wielstijl, geen HUD-chroom)
BUITEN.add('legacysavecardui.js'); // de kaart voor een oud spel (eigen os-kaartstijl met ds-tokens, geen HUD-chroom)
BUITEN.add('actionradialui.js'); // het acties-wiel (eigen ds-wielstijl, geen HUD-chroom)
BUITEN.add('radiowielhint.js'); // de toetshint voor het radiowiel (alleen ds-tokens, geen losse kleuren; zie rules_audit)
BUITEN.add('reispanel.js'); // de reiskeuze (#1216): zet alleen de reiskaart van kaartactieui.js (geauditeerd) in de HUD, geen eigen kleuren
BUITEN.add('karaktermakerui.js'); // het beginscherm van de karaktermaker: eigen volledig scherm, geen vaste kleuren (alleen ds-tokens en var(--...)), geen HUD-kaart
BUITEN.add('newgamesetupui.js'); // het verenigde nieuwe-spel-instelscherm: eigen volledig scherm, alleen ds-tokens, geen HUD-kaart
for (const [naam, s] of Object.entries(SURFACES)) {
  for (const f of s.files || []) ok(HUD_AUDIT.has(f) || BUITEN.has(f), `surface ${naam}: ${f} is niet geauditeerd en niet als beeld gemarkeerd`);
}

// #645: geen vaste magische maten meer voor voertuignaam en prestatie-toast, en één font-stack.
const panelCss = read('hud_panel.css');
ok(!/bottom:\s*calc\(var\(--hud-edge\) \+ 300px\)/.test(panelCss) && /bottom:\s*(?:max\(\s*)?(?:var\(--hud-vehname-bottom,\s*)?calc\(var\(--hud-edge\) \+ var\(--mm-size\) \+ 50px\)/.test(panelCss), 'hud_panel.css: voertuignaam op de gemeten kolom');
ok(!/top:\s*330px/.test(panelCss) && /top:\s*calc\(var\(--hud-top\) \+ var\(--mm-size\) \+ 46px\)/.test(panelCss), 'hud_panel.css: nowplaying op de gemeten kolom');
ok(!/left:\s*max\(50%,\s*700px\)/.test(read('achievements.js')), 'achievements.js: prestatie-toast zonder vaste 700px');
const a11yCss = read('a11y.css');
ok(!/system-ui/.test(a11yCss), 'a11y.css: één font-stack, geen system-ui');
// #645: HUD-overlays gebruiken dezelfde Arial Narrow-stack; system-ui blijft voor dev/preview.
for (const f of ['hudcards.css', 'pausemenu.css', 'postgame.js', 'helirun.js', 'bakeround.js', 'coopwedstrijd3d.js', 'furniture.js']) {
  ok(!/system-ui/.test(read(f)), `${f}: geen system-ui in een HUD-overlay`);
}

// #627/#628/#630: kermis, reuzenrad, carbid en de duif lezen bord en accent uit MG_THEMA/createBoard.
const kermisSrc = read('kermis.js'), radSrc = read('reuzenrad.js'), carbidSrc = read('carbid.js'), pigeonSrc = read('pigeonmode.js');
// #985: de botsauto's tonen de strook van de light sims (simhud.js, kermisstatus.js) in plaats van het bord
ok(/const ACCENT = mgThema\('kermis'\)\.accent/.test(kermisSrc) && /simHudTik\(0, kermisHudModel/.test(kermisSrc) && !/createBoard/.test(kermisSrc) && !/\.kermis-board/.test(kermisSrc),
  'kermis: de strook van de light sims, accent uit MG_THEMA, geen eigen bord-CSS');
// #985: het reuzenrad toont de strook van de light sims (simhud.js, reuzenradstatus.js) in plaats van het bord
ok(/const ACCENT = mgThema\('hoogvlieger'\)\.accent/.test(radSrc) && /simHudTik\(0, reuzenradHudModel/.test(radSrc) && !/createBoard/.test(radSrc) && !/\.rad-board/.test(radSrc),
  'reuzenrad: de strook van de light sims, accent uit MG_THEMA');
ok(/const ACCENT = mgThema\('carbid'\)\.accent/.test(carbidSrc) && /createBoard\('carbid'\)/.test(carbidSrc) && !/\.carbid-board/.test(carbidSrc),
  'carbid: één bord en accent uit MG_THEMA, geen eigen bord-CSS meer');
ok(!/\[W\] \[S\]|\[A\] \[D\]/.test(kermisSrc + carbidSrc), 'kermis en carbid: geen brackettekst meer in de kaarten');
ok(strayHexes('pigeonmode.js').length === 0 && /const thema = mgThema\('duivenmelker'\)/.test(pigeonSrc), 'duif: geen losse hex, titel en accent uit MG_THEMA');
ok(/font: 13px\/18px/.test(pigeonSrc) && /prefers-reduced-motion/.test(pigeonSrc) && /class="hud-key"/.test(pigeonSrc), 'duif: chips 13 px, keycaps via .hud-key en reduce-motion');

// De kaart en de minikaart (20-11): de kleuren van de gebiedstoestanden komen uit kaartkleuren.js (ds-tokens), geen eigen hex in het tekenen of de toestandsregels.
for (const f of ['gebiedenkaart.js', 'gebiedtoestand.js']) { const s = strayHexes(f); ok(s.length === 0, f + ': kleuren buiten de ds-tokens: ' + (s.join(', ') || 'geen')); }
console.log((fails ? 'FAIL ' : '') + 'hud_kleuren_test: ' + (fails ? fails + ' fout' : 'ok — de HUD-kleuren komen uit de tokens, de accenten uit één tabel'));
process.exit(fails ? 1 : 0);
















