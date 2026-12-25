// De aanraakbediening kent de nieuwe situaties van #151: de coopvraag (ja/nee), het hengelen aan de waterkant,
// de trekker op het erf en de cijferkeuze van de bijbaan- en tekstpanelen. Sinds #502 kent hij ook de bus (deuren
// en knielen) en het vliegtuig (kleppen, gestel, roer) — dezelfde keuze als gamepad.js. Deze test bewijst per
// situatie dat touchlogic.js hem kiest, dat de juiste knop bestaat (met dezelfde actie als op het pad) en dat de
// knoppen op een telefoonscherm groot genoeg zijn en niet over elkaar liggen.
//   node scripts/touch_situaties_test.mjs
import { readFileSync } from 'node:fs';
import { PAD_MAPS, HENGEL_HINT } from '../game/js/controls.js';
import { touchContext, touchPlan, touchMore, touchPlacement, touchRects, touchBar, labelFor, iconFor, stickless, stickSteers, hudMinimap, leftStrip } from '../game/js/touchlogic.js';

let fail = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };
// de knop van een situatie op een plek van het pad, en de extra knop achter "Meer"
const btn = (ctx, slot) => touchPlan(ctx).find((b) => b.slot === slot);
const extra = (ctx, action) => touchMore(ctx).find((m) => m.action === action);

// Een wereld zonder alles wat een situatie kan kiezen; daarna per geval een veld erbij.
const wereld = (patch = {}) => Object.assign({
  time: 10, minigameUntil: 0, player: { inVehicle: null }, noLookBack: false,
  coopHold: false, coopGastVraag: null, coopStem: null, coopUitnodiging: null, coopWisselUi: null,
  coopNet: null, coopWedGast: null, pvpArenaUitn: null,
}, patch);

// --- 1. de coopvraag: A is ja, B is nee ----------------------------------------------------
ok(!!PAD_MAPS.coopvraag, 'coopvraag: de indeling bestaat');
ok(btn('coopvraag', 'a') && btn('coopvraag', 'a').action === PAD_MAPS.coopvraag.a && btn('coopvraag', 'a').label === 'Ja', 'coopvraag: A heet Ja en geeft de toets van het pad', btn('coopvraag', 'a'));
ok(btn('coopvraag', 'b') && btn('coopvraag', 'b').action === PAD_MAPS.coopvraag.b && btn('coopvraag', 'b').label === 'Nee', 'coopvraag: B heet Nee en geeft de toets van het pad', btn('coopvraag', 'b'));
ok(PAD_MAPS.coopvraag.a === 'j' && PAD_MAPS.coopvraag.b === 'n', 'coopvraag: het pad stuurt J en N (zo leest het vraagscherm het)');
ok(btn('coopvraag', 'a').side === 'right' && btn('coopvraag', 'b').side === 'right', 'coopvraag: ja en nee staan bij de duim van de rechterhand');
ok(iconFor('Ja') !== '' && iconFor('Nee') !== '', 'coopvraag: allebei de knoppen hebben een icoon');
// de D-pad is leeg in deze situatie: N zou op de D-pad omhoog de radio aanzetten
ok(!touchMore('coopvraag').some((m) => m.action === 'n'), 'coopvraag: "Nee" zit niet ook nog eens achter Meer als radio', touchMore('coopvraag'));
ok(stickless('coopvraag') === false && PAD_MAPS.coopvraag.stick === 'move', 'coopvraag: je kunt ondertussen doorlopen');
// elke vraag van Samen spelen (wedstrijd, opdracht, overname, stemming, arena) kiest deze situatie
for (const [naam, veld] of [
  ['de vraag aan de gastheer', { coopGastVraag: { rest: 12 } }],
  ['een stemming', { coopStem: { rest: 5 } }],
  ['een uitnodiging', { coopUitnodiging: { rest: 5 } }],
  ['het overnemen van het spel', { coopWisselUi: { vraag: { rest: 9 } } }],
  ['een wedstrijduitnodiging', { coopNet: { role: 'host', wed: { u: { keuze: ['wacht'] } } } }],
  ['de uitslag met rematch', { coopNet: { role: 'host', wed: { uitslag: {} } } }],
  ['de gast ziet een uitslag', { coopWedGast: { uitslag: {} } }],
  ['de PvP-arena', { pvpArenaUitn: { keuze: ['wacht'] } }],
]) ok(touchContext(wereld(veld)) === 'coopvraag', `coopvraag: ${naam} kiest de vraagindeling`, touchContext(wereld(veld)));

// --- 2. het wachtscherm: de balk gaat opzij, de speler tikt de dialoog aan -------------------
ok(touchContext(wereld({ coopHold: true, coopNet: { role: 'host' } })) === 'menu', 'wachtscherm: geen spelknoppen over het dialoogvenster');
ok(touchBar('menu').plan.length === 0 && touchBar('menu').more.length === 0, 'wachtscherm: de balk houdt alleen Pauze over', touchBar('menu'));
ok(touchBar('foot').plan.length === touchPlan('foot').length && touchBar('foot').more.length === touchMore('foot').length, 'buiten de menu-situatie tekent de balk gewoon de knoppen van de situatie');
ok(touchRects('menu', { width: 800, height: 360 }).map((r) => r.name).join() === 'II', 'wachtscherm: er staat één knop op het scherm: Pauze');

// --- 3. hengelen aan de waterkant: X hengelt -----------------------------------------------
ok(touchContext(wereld(), { hengel: true }) === 'hengelen', 'hengelen: de hengelhint kiest de hengelsituatie');
ok(touchContext(wereld(), { hengel: false }) === 'foot', 'hengelen: zonder hint blijft het de voetindeling');
ok(btn('hengelen', 'x') && btn('hengelen', 'x').action === 'i' && btn('hengelen', 'x').label === 'Hengelen', 'hengelen: de X-knop hengelt', btn('hengelen', 'x'));
ok(iconFor('Hengelen') !== '', 'hengelen: de hengelknop heeft een icoon');
ok(btn('hengelen', 'y').action === 'e', 'hengelen: Y blijft instappen en gebruiken', btn('hengelen', 'y'));
// te voet blijft X de tweede gebruikstoets (uitstappen bij de attracties): daar verandert niets
ok(btn('foot', 'x').action === 'f' && btn('foot', 'x').label === 'Instappen', 'voet: X blijft F, ook met de hengelknop erbij', btn('foot', 'x'));

// --- 4. de trekker op het erf: aftakas, ontkoppelen, tanken en de hef -----------------------
ok(touchContext(wereld({ player: { inVehicle: { speed: 0, farm: 'trekker1' } } })) === 'trekker', 'trekker: een landbouwmachine kiest de trekkerindeling');
ok(touchContext(wereld({ player: { inVehicle: { speed: 0, model: { zeil: true } } } })) === 'skutsje', 'trekker: een zeilboot blijft de skûtsje-indeling');
ok(btn('trekker', 'b') && btn('trekker', 'b').action === 'x' && btn('trekker', 'b').label === 'Ontkoppelen', 'trekker: B koppelt los', btn('trekker', 'b'));
ok(btn('trekker', 'lb') && btn('trekker', 'lb').action === 't' && btn('trekker', 'lb').label === 'Hef', 'trekker: LB is de hef', btn('trekker', 'lb'));
ok(extra('trekker', 'g') && extra('trekker', 'g').label === 'Aftakas', 'trekker: de aftakas staat achter Meer', touchMore('trekker'));
ok(extra('trekker', 'r') && extra('trekker', 'r').label === 'Tanken', 'trekker: tanken staat achter Meer', touchMore('trekker'));
ok(btn('trekker', 'rt').action === '@gas' && btn('trekker', 'lt').action === '@brake', 'trekker: gas en rem op de trekkers', touchPlan('trekker').filter((b) => b.action.startsWith('@')));
ok(stickless('trekker') === false && PAD_MAPS.trekker.stick === 'steer', 'trekker: de stick stuurt, net als in een auto');
for (const l of ['Ontkoppelen', 'Aftakas', 'Tanken']) ok(iconFor(l) !== '', `trekker: "${l}" heeft een icoon`);

// --- 5. de cijfers van een bijbaan- of tekstpaneel -----------------------------------------
ok(touchContext(wereld({ minigameUntil: 10.25 })) === 'minigame', 'bijbaan: een paneel dat de invoer opeist kiest de minigame-indeling');
ok(touchContext(wereld({ minigameUntil: 10.25, player: { inVehicle: { speed: 2 } } })) === 'vehicle', 'bijbaan: in een rijdende taxi houdt de speler de voertuigindeling');
const cijfers = touchMore('minigame').filter((m) => /^[1-4]$/.test(m.action));
ok(cijfers.map((m) => m.action).sort().join('') === '1234', 'bijbaan: alle vier de antwoorden staan achter Meer', touchMore('minigame'));
ok(new Set(cijfers.map((m) => m.slot)).size === 4, 'bijbaan: elk cijfer op een eigen knop', cijfers);
ok(cijfers.every((m) => m.label === m.action), 'bijbaan: de knop toont het cijfer zelf', cijfers.map((m) => m.label));
ok(iconFor('1') === '', 'bijbaan: een cijferknop houdt tekst (geen icoon), dat is het duidelijkste teken');
ok(btn('minigame', 'b').action === 'backspace' && btn('minigame', 'b').label === 'Stop', 'bijbaan: B stopt het paneel', btn('minigame', 'b'));
// de oude fout: met de voetindeling zat "Overslaan" (O) achter Meer en sloeg je de verhaallijn over
ok(!touchMore('minigame').some((m) => m.action === 'o'), 'bijbaan: geen "Overslaan" meer achter Meer', touchMore('minigame'));

// --- 6. dezelfde actie als het spel leest --------------------------------------------------
// touch.js doet voor een gewone toets input.padHold(toets, in); het spel leest dat met wasPressed. Hier met de
// echte Input: een knop die "de juiste actie geeft" is er een die het spel ook echt ziet.
const tgt = { addEventListener() {}, removeEventListener() {} };
globalThis.window = tgt;
globalThis.document = { addEventListener() {} };
const { Input } = await import('../game/js/input.js');
const inp = new Input(tgt);
const drukt = (k) => { inp.padHold(k, true); const gezien = inp.wasPressed(k); inp.padHold(k, false); inp.endFrame(); return gezien; };
for (const [ctx, slot] of [['coopvraag', 'a'], ['coopvraag', 'b'], ['hengelen', 'x'], ['trekker', 'b'], ['trekker', 'lb'], ['bus', 'lb'], ['bus', 'rb'], ['plane', 'b'], ['plane', 'lb'], ['plane', 'left'], ['plane', 'right']]) {
  const b = btn(ctx, slot);
  ok(drukt(b.action), `${ctx}: het spel ziet de toets van ${b.label} (${b.action})`);
}
for (const [ctx, action] of [['trekker', 'g'], ['trekker', 'r'], ['minigame', '1'], ['minigame', '2'], ['minigame', '3'], ['minigame', '4'], ['plane', 'o'], ['plane', 'backspace']]) {
  const m = extra(ctx, action);
  ok(drukt(m.action), `${ctx}: het spel ziet ${m.label} achter Meer (${m.action})`);
}

// --- 7. de knoppen op een telefoonscherm --------------------------------------------------
// Dezelfde eisen als touch_test.mjs, nu voor elke situatie (dus ook de nieuwe): een plek per knop, binnen beeld,
// minstens 48 px raakvlak, niet op de minimap en niets over elkaar.
const SCREENS = [[800, 360], [360, 800], [915, 412], [412, 915], [844, 390], [390, 844], [1180, 820], [820, 1180], [640, 320], [568, 320]];
const hit = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
let slecht = 0;
for (const ctx of [...Object.keys(PAD_MAPS), 'cutscene']) {
  if (touchPlacement(ctx).length !== touchPlan(ctx).length) { slecht++; console.log(`FAIL ${ctx}: ${touchPlan(ctx).length} knoppen maar ${touchPlacement(ctx).length} plekken`); }
  for (const [W, H] of SCREENS) {
    const rs = touchRects(ctx, { width: W, height: H });
    for (const r of rs) {
      if (r.x < 0 || r.y < 0 || r.x + r.w > W || r.y + r.h > H) { slecht++; console.log(`FAIL ${ctx} ${W}x${H}: ${r.name} valt buiten beeld`); }
      if (Math.min(r.w, r.h) < 48) { slecht++; console.log(`FAIL ${ctx} ${W}x${H}: ${r.name} is ${Math.round(r.w)}x${Math.round(r.h)} (< 48)`); }
    }
    const mm = hudMinimap({ width: W, height: H });
    for (const r of rs) if (hit(r, mm)) { slecht++; console.log(`FAIL ${ctx} ${W}x${H}: ${r.name} ligt op de minimap`); }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (hit(rs[i], rs[j])) { slecht++; console.log(`FAIL ${ctx} ${W}x${H}: ${rs[i].name} en ${rs[j].name} overlappen`); }
  }
}
ok(slecht === 0, `knoppen van alle situaties: plek, beeld, 48 px en geen overlap op ${SCREENS.length} schermen`);
// de breedste nieuwe knop ("Ontkoppelen") naast zijn buren, op de kleinste telefoon
{
  const rs = touchRects('trekker', { width: 568, height: 320 });
  const eigen = rs.find((r) => r.name === 'Ontkoppelen');
  ok(eigen && Math.round(eigen.w) >= 48 && Math.round(eigen.h) >= 48, 'trekker: de ontkoppelknop is op 568x320 groot genoeg', eigen);
  ok(rs.filter((r) => r.name === 'II').length === 1, 'trekker: de pauzeknop staat er altijd');
}

// --- 8. de bus en het vliegtuig (#502): eigen indelingen, net als op het pad -----------------
// De bus: de deuren (O) en het knielen (K) zitten op de bumpers. Zonder deze situatie kreeg de bus de
// voertuigindeling (hef en vuur) en waren deuren en knielen op aanraak onbereikbaar.
const busV = { speed: 0, isBus: true };
ok(touchContext(wereld({ player: { inVehicle: busV } })) === 'bus', 'bus: een lijnbus kiest de busindeling', touchContext(wereld({ player: { inVehicle: busV } })));
ok(btn('bus', 'lb') && btn('bus', 'lb').action === 'o' && btn('bus', 'lb').label === 'Deuren', 'bus: LB opent de deuren (O)', btn('bus', 'lb'));
ok(btn('bus', 'rb') && btn('bus', 'rb').action === 'k' && btn('bus', 'rb').label === 'Knielen', 'bus: RB laat de bus knielen (K)', btn('bus', 'rb'));
ok(labelFor('bus', 'o') === 'Deuren' && labelFor('bus', 'k') === 'Knielen', 'bus: de knoppen heten Deuren en Knielen', [labelFor('bus', 'o'), labelFor('bus', 'k')]);
ok(iconFor('Deuren') !== '' && iconFor('Knielen') !== '', 'bus: de deuren- en knielknop hebben allebei een icoon');
ok(!touchPlan('bus').some((b) => b.action === 't' || b.action === '@fire'), 'bus: geen hef en geen vuurknop in de bus', touchPlan('bus'));
// Het vliegtuig: planeflight.js zet world.noLookBack (Q is in de kist het roer). Zonder eigen tak werd dat de
// skûtsje-indeling en miste de speler de daling (Ctrl op B); nu wint de vliegindeling, ook van een zeilmodel.
const kist = { speed: 0, isPlane: true };
const inKist = wereld({ player: { inVehicle: kist }, noLookBack: true });
ok(touchContext(inKist) === 'plane', 'vliegtuig: een vliegtuig kiest de vliegindeling', touchContext(inKist));
ok(touchContext(inKist) !== 'skutsje', 'vliegtuig: met noLookBack (Q is het roer) wordt het geen skûtsje');
ok(touchContext(wereld({ player: { inVehicle: { isPlane: true, model: { zeil: true } } }, noLookBack: true })) === 'plane', 'vliegtuig: de vliegindeling gaat vóór de zeilboot');
ok(btn('plane', 'a') && btn('plane', 'a').action === ' ' && btn('plane', 'a').label === 'Omhoog', 'vliegtuig: A trekt de neus omhoog', btn('plane', 'a'));
ok(btn('plane', 'b') && btn('plane', 'b').action === 'control' && btn('plane', 'b').label === 'Omlaag', 'vliegtuig: B duwt de neus omlaag, dus dalen kan weer', btn('plane', 'b'));
ok(btn('plane', 'lb') && btn('plane', 'lb').action === 'k' && btn('plane', 'lb').label === 'Kleppen', 'vliegtuig: LB zet de kleppen', btn('plane', 'lb'));
ok(btn('plane', 'x') && btn('plane', 'x').action === 'g' && btn('plane', 'x').label === 'Gestel', 'vliegtuig: X haalt het gestel in of uit', btn('plane', 'x'));
// #502: het roer links bestond alleen als label (labelFor 'plane', 'q') omdat de D-pad Overslaan en Stop droeg; Q zat
// op geen enkele plek. Nu is de D-pad het roer (Q links, E rechts) en staan die twee als echte knoppen in de ruit van
// de rechterduim, elk op een eigen plek en met de toetsen van het toetsenbord (planecontrol.js leest Q en E).
ok(PAD_MAPS.plane.left === 'q' && PAD_MAPS.plane.right === 'e', 'vliegtuig: de D-pad van het pad is het roer (Q en E)');
ok(btn('plane', 'left') && btn('plane', 'left').action === 'q' && btn('plane', 'left').label === 'Roer links', 'vliegtuig: de Q-knop is het roer links', btn('plane', 'left'));
ok(btn('plane', 'right') && btn('plane', 'right').action === 'e' && btn('plane', 'right').label === 'Roer rechts', 'vliegtuig: de E-knop is het roer rechts', btn('plane', 'right'));
ok(btn('plane', 'left').action === PAD_MAPS.plane.left && btn('plane', 'right').action === PAD_MAPS.plane.right, 'vliegtuig: de balk stuurt dezelfde toetsen als het pad (geen tweede waarheid)');
ok(btn('plane', 'left').side === 'right' && btn('plane', 'right').side === 'right', 'vliegtuig: het roer staat bij de duim van de rechterhand');
{
  const roer = touchPlacement('plane').filter((p) => p.b.action === 'q' || p.b.action === 'e');
  ok(roer.length === 2 && roer[0].spot.join() !== roer[1].spot.join(), 'vliegtuig: roer links en rechts op een eigen plek', roer.map((p) => [p.b.label, p.spot]));
  // #850: spot[0] is de afstand tot de rechterrand; Roer links hoort verder van die rand (dus links) te staan dan Roer rechts
  const links = roer.find((p) => p.b.action === 'q'), rechts = roer.find((p) => p.b.action === 'e');
  ok(links && rechts && links.spot[0] > rechts.spot[0], 'vliegtuig: Roer links staat links van Roer rechts (niet gespiegeld)', roer.map((p) => [p.b.label, p.spot]));
}
ok(!touchMore('plane').some((m) => m.action === 'q' || m.action === 'e'), 'vliegtuig: het roer zit niet ook nog eens achter Meer', touchMore('plane'));
// Wat de D-pad eerst droeg, blijft bereikbaar: Overslaan en Stop staan nu op de rechtopstaande D-pad en dus achter
// Meer. Stop is in de lucht nodig: de vluchtdienst noemt Backspace als stoptoets (activities.js) en minigamekit.js
// leest hem met stopPressed.
ok(PAD_MAPS.plane.up === 'o' && extra('plane', 'o') && extra('plane', 'o').label === 'Overslaan', 'vliegtuig: Overslaan blijft achter Meer staan', touchMore('plane'));
ok(PAD_MAPS.plane.down === 'backspace' && extra('plane', 'backspace') && extra('plane', 'backspace').label === 'Stop', 'vliegtuig: Stop blijft achter Meer staan (de stoptoets van de vluchtdienst)', touchMore('plane'));
// Y deed het roer rechts; dat zit nu op de D-pad, waar het roer links ook zit. Zo houdt de indeling één toets per
// richting (en geen dubbele E, die padlogic_test als onbedoelde dubbeling zou melden).
ok(PAD_MAPS.plane.y === 'f' && touchPlan('plane').filter((b) => b.action === 'f').length === 1 && !touchPlan('plane').some((b) => b.action === 'e' && b.slot === 'y'), 'vliegtuig: Y is uitstappen op F (#1664), niet een tweede roertoets E', PAD_MAPS.plane.y);
ok(labelFor('plane', 'q') === 'Roer links' && labelFor('plane', 'e') === 'Roer rechts', 'vliegtuig: Q en E heten roer links en rechts', [labelFor('plane', 'q'), labelFor('plane', 'e')]);
ok(labelFor('plane', 'k') === 'Kleppen' && labelFor('foot', 'k') === 'Kusje', 'vliegtuig: dezelfde toets heet in de kist anders dan op de grond', [labelFor('plane', 'k'), labelFor('foot', 'k')]);
ok(labelFor('plane', 'g') === 'Gestel' && labelFor('foot', 'g') === 'Dienst', 'vliegtuig: G is het gestel, geen dienst', [labelFor('plane', 'g'), labelFor('foot', 'g')]);
ok(labelFor('plane', 'v') === '' && labelFor('foot', 'v') === 'Film', 'vliegtuig: geen filmknop tussen de vliegknoppen', [labelFor('plane', 'v'), labelFor('foot', 'v')]);
ok(![...touchPlan('plane'), ...touchMore('plane')].some((b) => b.label === 'Film'), 'vliegtuig: "Film" staat nergens op de balk', [...touchPlan('plane'), ...touchMore('plane')].map((b) => b.label));
ok(labelFor('plane', 'shift') === 'Rem' && labelFor('foot', 'shift') === 'Rennen', 'vliegtuig: Shift remt op de baan in plaats van te rennen', [labelFor('plane', 'shift'), labelFor('foot', 'shift')]);
for (const l of ['Omhoog', 'Omlaag', 'Kleppen', 'Gestel', 'Roer links', 'Roer rechts']) ok(iconFor(l) !== '', `vliegtuig: "${l}" heeft een icoon`);

// --- 8b. de vliegschool (#397, #151): het lesmenu bij de balie heeft zijn eigen indeling ----------
// Het lesmenu leest Enter (A), Backspace (B) en de pijlen; zonder eigen situatie kreeg de balie de
// voetindeling, stopte B de les en waren de pijlen niet te bereiken. In het lesvliegtuig of de lesheli
// geldt de gewone vliegindeling, precies zoals op het pad (gamepad.js).
const school = wereld({ activityGame: 'vliegschool' });
ok(touchContext(school) === 'vliegschool', 'vliegschool: het lesmenu kiest de lesindeling', touchContext(school));
ok(touchContext(wereld({ activityGame: 'vliegschool', player: { inVehicle: { isPlane: true } } })) === 'plane', 'vliegschool: in het lesvliegtuig geldt de vliegindeling');
ok(touchContext(wereld({ activityGame: 'vliegschool', player: { inVehicle: { isHeli: true } } })) === 'heli', 'vliegschool: in de lesheli geldt de heli-indeling');
ok(!!PAD_MAPS.vliegschool, 'vliegschool: de indeling bestaat');
ok(btn('vliegschool', 'a') && btn('vliegschool', 'a').action === 'enter' && btn('vliegschool', 'a').label === 'Kies', 'vliegschool: A kiest de les (Enter)', btn('vliegschool', 'a'));
ok(btn('vliegschool', 'b') && btn('vliegschool', 'b').action === 'backspace' && btn('vliegschool', 'b').label === 'Terug', 'vliegschool: B gaat terug, in plaats van de les te stoppen', btn('vliegschool', 'b'));
ok(extra('vliegschool', 'arrowup') && extra('vliegschool', 'arrowup').label === 'Vorige', 'vliegschool: D-pad omhoog bladert terug (Vorige)', touchMore('vliegschool'));
ok(extra('vliegschool', 'arrowdown') && extra('vliegschool', 'arrowdown').label === 'Volgende', 'vliegschool: D-pad omlaag bladert verder (Volgende)', touchMore('vliegschool'));
ok(extra('vliegschool', 'arrowleft') && extra('vliegschool', 'arrowleft').label === 'Links' && extra('vliegschool', 'arrowright') && extra('vliegschool', 'arrowright').label === 'Rechts', 'vliegschool: links en rechts houden hun naam');
ok(PAD_MAPS.vliegschool.stick === 'arrows' && !stickless('vliegschool'), 'vliegschool: de stick bladert door de lessen');
ok(iconFor('Kies') !== '', 'vliegschool: de kiesknop heeft een icoon');
// #151: de heli-B-keuze blijft zoals de eigenaar hem na de controllertest (22-10) liet: B is Ctrl
// (dalen) en kan dus geen stopknop zijn; de stop staat op de D-pad rechts (Backspace), achter Meer.
ok(PAD_MAPS.heli.b === 'control' && btn('heli', 'b') && btn('heli', 'b').label === 'Omlaag', 'heli: B blijft dalen (Ctrl), geen stopknop', btn('heli', 'b'));
ok(extra('heli', 'backspace') && extra('heli', 'backspace').label === 'Stop', 'heli: de stopknop staat achter Meer; de B-keuze is ongemoeid', touchMore('heli'));

// --- 9. de bedrading: dezelfde hint en dezelfde vraag als het pad -------------------------
// Zonder deze twee regels zou de pure functie hierboven kloppen terwijl de echte touch.js de hint nooit doorgeeft
// of gamepad.js een eigen kopie van de vraag houdt; dan lopen de twee bedieningen alsnog uit elkaar.
const touchSrc = readFileSync(new URL('../game/js/touch.js', import.meta.url), 'utf8');
const padSrc = readFileSync(new URL('../game/js/gamepad.js', import.meta.url), 'utf8');
const logicSrc = readFileSync(new URL('../game/js/touchlogic.js', import.meta.url), 'utf8');
ok(/HENGEL_HINT/.test(touchSrc) && /hengel: hengelHint\(\)/.test(touchSrc), 'touch.js geeft de hengelhint door aan touchContext');
ok(/HENGEL_HINT/.test(padSrc), 'gamepad.js zoekt dezelfde hengelhint');
ok(HENGEL_HINT === '.ctx-row:not(.gone)[data-id="hengel-vrij"]', 'de hengelhint is de rij die prompts.js neerzet', HENGEL_HINT);
ok(/import .*coopVraag/.test(padSrc) && /import .*coopVraag/.test(logicSrc), 'gamepad en touch gebruiken dezelfde coopVraag uit controls.js');
ok(!/function coopVraag/.test(padSrc), 'gamepad.js heeft geen eigen kopie van de coopvraag meer');
ok(['vehicle', 'vehicleManual', 'bus', 'skutsje', 'trekker', 'bike', 'motorbike'].every(stickSteers) && !stickSteers('foot') && !stickSteers('heli'), 'de stick stuurt zijwaarts in elk voertuig (ook trekker, fiets en motor), niet te voet of in de lucht');
ok(/v\.isPlane \? 'plane'/.test(logicSrc) && /v\.isPlane \? 'plane'/.test(padSrc), 'touch en gamepad zetten het vliegtuig op dezelfde plek, vóór de skûtsje-tak');
ok(/w\.activityGame === 'vliegschool'/.test(logicSrc) && /w\.activityGame === 'vliegschool'/.test(padSrc), 'touch en gamepad kiezen de vliegschool op dezelfde plek');
ok(/v\.isBus \? 'bus'/.test(logicSrc) && /v\.isBus \? 'bus'/.test(padSrc), 'touch en gamepad kennen allebei de busindeling');
ok(labelFor('trekker', 'x') === 'Ontkoppelen' && labelFor('pigeon', 'x') === 'Mens', 'dezelfde toets houdt per situatie zijn eigen naam', [labelFor('trekker', 'x'), labelFor('pigeon', 'x')]);

// --- 10. de balk houdt op waar de minimap begint (#463) --------------------------------------
// Op 800x360-auto lagen RENNEN/VUUR/HEF/REM bovenop de minimap: touchRects hield al rekening met
// leftOffset, maar touch.js zette de knoppen op hun kale plek. Deze controles binden de gemeten
// indeling aan de echte bedrading, zodat model en beeld niet meer uit elkaar kunnen lopen.
{
  // landschap: de linkerkolom (Rennen, Vuur, Hef, Rem) begint rechts van de kaart
  const mm = hudMinimap({ width: 800, height: 360 });
  const rs = touchRects('vehicle', { width: 800, height: 360 });
  // F4o: de auto heeft links Vuur en Rem; Hef (T) hoort bij de trekker en deed in een auto niets
  const links = rs.filter((r) => ['Vuur', 'Hef', 'Rem'].includes(r.name));
  ok(links.length === 2 && !rs.some((r) => r.name === 'Hef'), '800x360: de linkerknoppen van de auto staan er (Vuur, Rem; geen Hef)', rs.map((r) => r.name));
  ok(links.every((r) => !hit(r, mm)), '800x360: geen aanraakknoop raakt de minimap', links.map((r) => [r.name, Math.round(r.x), Math.round(r.y), Math.round(r.w)]));
  ok(links.every((r) => r.x >= mm.x + mm.w), '800x360: de linkerknoppen beginnen rechts van de minimap', { kaart: mm, knoppen: links.map((r) => Math.round(r.x)) });
  // gemeten in Electron (touch=1): op 844x390 staat de minimap op 35..173 px (rand 49 px door hudEdge); RENNEN lag op 163
  const m844 = hudMinimap({ width: 844, height: 390 });
  ok(Math.abs(m844.x - 35) < 2 && Math.abs(m844.x + m844.w - 173) < 2, '844x390: het model plaatst de minimap waar de HUD hem zet (rand van hudEdge, niet 24 px)', m844);
  const r844 = touchRects('foot', { width: 844, height: 390 }).find((r) => r.name === 'Rennen');
  ok(r844 && r844.x >= m844.x + m844.w, '844x390: Rennen begint rechts van de minimap', { rennen: r844 && Math.round(r844.x), kaartRand: Math.round(m844.x + m844.w) });
  // portret: dezelfde kolom zakt tot boven de kaart, met de onderkant vrij
  const pmm = hudMinimap({ width: 360, height: 800 });
  const prs = touchRects('vehicle', { width: 360, height: 800 }).filter((r) => ['Vuur', 'Hef', 'Rem'].includes(r.name));
  ok(prs.length === 2 && prs.every((r) => !hit(r, pmm) && r.y + r.h <= pmm.y + 0.5), '360x800: de balk houdt bovenaan op waar de minimap begint', prs.map((r) => [r.name, Math.round(r.y + r.h), Math.round(pmm.y)]));
  // en de bedrading: touch.js rekent met dezelfde leftOffset als touchRects
  ok(/leftOffset\(/.test(touchSrc) && /off\.right/.test(touchSrc) && /off\.up/.test(touchSrc), 'touch.js past leftOffset toe, net als touchRects');
  ok(/const dx = side === 'left' \? off\.right : 0/.test(touchSrc), 'touch.js schuift alleen de linkerkolom; de rechterkolom blijft aan de rand');
  // de balk boven de kaart krijgt een eigen strook: de straatnaam van de HUD
  // schuift er in portret bovenlangs in plaats van eronder (geen tekst onder een knop)
  ok(leftStrip({ width: 800, height: 360 }) === 0, '800x360: de balk staat naast de kaart, dus geen strook nodig');
  const bovenaan = Math.max(...prs.map((r) => 800 - r.y));
  ok(leftStrip({ width: 360, height: 800 }) === Math.ceil(bovenaan), '360x800: de strook begint bij de bovenkant van de balk', { strook: leftStrip({ width: 360, height: 800 }), bovenaan });
  ok(/--t-left-top/.test(touchSrc) && /leftStrip\(/.test(touchSrc), 'touch.js zet de strook voor de HUD-tekst');
  ok(/--t-left-top[^;]*\/ var\(--ui/.test(touchSrc), 'de HUD-tekst schuift boven de strook, in HUD px (de zoom telt mee)');
}

// F4o: een knop die niets doet hoort niet op het scherm. T is in een auto, op een fiets en een motor alleen het zinnenwiel van Samen spelen;
// de hef is van de trekker. Die houdt hem.
for (const c of ['vehicle', 'bike', 'motorbike']) ok(!touchPlan(c).some((b) => b.action === 't') && !touchMore(c).some((m) => m.action === 't'), c + ': geen Hef-knop (T doet daar solo niets)', touchPlan(c).map((b) => b.label));
ok(touchPlan('trekker').some((b) => b.action === 't' && b.label === 'Hef'), 'de trekker houdt Hef');

// --- de radio met de vinger (F4o, kwaliteitsronde 0.70) ---------------------------------------------------------------------------
// De controller heeft de radio in een voertuig alleen in het acties-wiel (Overzicht vasthouden); dat wiel bestaat op een aanraakscherm
// niet, dus had de aanraakbediening in geen enkel voertuig een radio. Nu staan Radio (N: volgende zender, of aan) en Zenders (het
// zenderwiel, met Uit) achter Meer in elke situatie met een radio, en nergens waar hij niet hoort.
{
  const { WHEEL_ITEMS } = await import('../game/js/controls.js');
  const radioCtx = WHEEL_ITEMS.find((it) => it.id === 'zenderwiel').ctx;
  for (const c of [...radioCtx, 'bike', 'motorbike']) {
    const more = touchMore(c);
    ok(more.filter((m) => m.action === 'n').length === 1 && more.some((m) => m.action === 'n' && m.label === 'Radio'), c + ': Radio (N) staat één keer achter Meer', more.map((m) => m.label));
    ok(more.some((m) => m.action === '@radiowiel' && m.label === 'Zenders'), c + ': Zenders (het zenderwiel) staat achter Meer', more.map((m) => m.label));
  }
  for (const c of ['minigame', 'coopvraag', 'voetbal', 'menu', 'cutscene', 'klokken', 'pannenkoek']) ok(!touchMore(c).some((m) => m.action === '@radiowiel'), c + ': geen Zenders (daar is geen radio of is N iets anders)');
  ok(touchMore('coopvraag').every((m) => m.action !== 'n'), 'coopvraag: N blijft Nee, niet ook de radio');
  ok(touchSrc.includes("a === '@radiowiel') { if (down) runRadialAction('radiowiel'); }"), 'touch.js opent bij Zenders het zenderwiel (runRadialAction)');
  const radialSrc = readFileSync(new URL('../game/js/actionradial.js', import.meta.url), 'utf8');
  ok(radialSrc.includes('export function runRadialAction(name)'), 'actionradial.js kan een actie zonder het wiel starten');
  const radioSrc = readFileSync(new URL('../game/js/radio.js', import.meta.url), 'utf8');
  ok(radioSrc.includes("setRadialAction('radiowiel'"), 'radio.js zet de actie radiowiel (wat Zenders opent)');
}

if (fail) { console.log(`${fail} van ${n} controles gefaald`); process.exit(1); }
console.log(`touch_situaties_test: ${n} controles ok`);
