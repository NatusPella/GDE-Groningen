// Bron van de ui-*-scenes in scripts/beeld/scenes.json: elk scherm en HUD-element dat nog geen beeldscene had (docs/SCHERMEN-INVENTARIS-13-12.md).
// Een scene is hier één regel (id, titel, js); dit script schrijft ze als gewone scenes (soort wereld, menu of rijden, met eval-acties) in scenes.json.
//   node scripts/beeld/ui_scenes.mjs           schrijft de ui-*-scenes opnieuw achteraan in scenes.json (de rest blijft letterlijk staan)
//   node scripts/beeld/ui_scenes.mjs --check   exit 1 als scenes.json niet gelijk loopt met deze lijst (scripts/beeld_test.mjs)
// De eval-acties draaien alleen in dev-runs (GDE_DEV=1) met een wegwerpprofiel; `na` ruimt het scherm weer op voor de volgende scene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(HERE, 'scenes.json');

// Voorloop van elke eval: de wereld, de speler, import en een paar beelden wachten.
const PRE = "const w = window.__debug.world, p = w.player, C = window.__clip, imp = (f) => import('/js/' + f + '.js'), imp2 = (f) => import('/js/' + f + '.js?beeld=' + Date.now()), beelden = async (n) => { for (let k = 0; k < n; k++) { await C.advance({ capture: false }); if (k % 10 === 9) await C.sleep(20); } }, tik = (k, code) => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { key: k, code: code || k, bubbles: true })); }; ";
// Een nagebootste sessie van Samen spelen (zonder netwerk), zoals scripts/ui/ds3_schermen_scenes.js: alleen de weergave telt.
const SESSIE = "const rooster = [{ slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok', avatar: { naam: 'Tammo', kleur: '#4fb3ff', char: 'tammo' } }, { slot: 1, char: 'rik', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Rik', kleur: '#f2b134', char: 'rik' } }, { slot: 2, char: 'sanne', rol: 'gast', verbinding: 'lag', avatar: { naam: 'Sanne', kleur: '#5bd6a0', char: 'sanne' } }, { slot: 3, char: 'bram', rol: 'gast', verbinding: 'lost', avatar: { naam: 'Bram', kleur: '#b78cff', char: 'bram' } }]; const rijen = (rol) => rooster.map((r) => ({ slot: r.slot, naam: r.avatar.naam, kleur: r.avatar.kleur, vorm: ['driehoek', 'vierkant', 'cirkel', 'vijfhoek'][r.slot], jij: rol === 'host' ? r.slot === 0 : r.slot === 1, verbinding: r.verbinding, verbindingTekst: { ok: 'goed', lag: 'hapert', lost: 'weg' }[r.verbinding], ms: [null, 34, 180, null][r.slot], passief: r.slot !== 1, pvpInSpel: true, groep: r.slot === 0 ? 'leidt Het Loket' : '', leidt: r.slot === 0, doet: ['te voet', 'in een voertuig', 'aan het stuur', 'onbekend'][r.slot], afstand: [null, 40, 420, null][r.slot], afstandTekst: ['', '40 m', '420 m', ''][r.slot], x: r.slot === 3 ? null : p.x + 40 * r.slot, y: r.slot === 3 ? null : p.y - 30 * r.slot })); const maakSessie = (rol) => { const hub = { roster: { max: 4, spelers: rooster }, cfg: {}, publiek: () => null, announce() {}, zetOpenbaar: () => ({ ok: true }), on() {}, off() {}, tick() {}, release() {} }; w.coopSolo = false; w.coopRole = rol; w.coopPvp = { aan: true, passief: {} }; w.coopRoster = rooster; w.coopSpelers = rijen(rol); w.coopNet = rol === 'host' ? { role: 'host', hub, route: 'kamer', info: {}, removing: {} } : { role: 'client', route: 'kamer', session: { slot: 1, caps: ['pvp'], welcome: { max: 4, lijst: rooster }, sendEvent: () => true, setInput() {} }, info: {} }; }; ";
// Samen spelen vraagt de eerste keer naam en akkoord op een kaart; de beeldscenes van de wizard zetten die vooraf en openen het menu opnieuw.
const SAMEN_PROFIEL = "const S = await imp('settings'); S.setSetting('onlineNaam', 'Kofschip'); S.setSetting('onlineMeedoen', true); const PM = await imp('pausemenu'); PM.closePauseMenu(); await beelden(6); PM.openPauseMenu('spel', { sub: 'samen' }); await beelden(20); ";
const SAMEN_PROFIEL_WEG = "const S = await imp('settings'); S.setSetting('onlineNaam', ''); S.setSetting('onlineMeedoen', false); ";
const SESSIE_WEG = "w.coopNet = null; w.coopRole = null; w.coopSolo = true; w.coopSpelers = []; w.coopRoster = null; w.coopUitnodiging = null; w.coopStem = null; try { (await imp('coophud')).updatePartnerChip(w); } catch (e) { /* geen chip */ } ";
// Opruimen na elke scene: het pauzemenu dicht, losse kaarten en panelen weg, de instellingen van de varianten terug.
const WEG = PRE + "try { (await imp('pausemenu')).closePauseMenu(); } catch (e) { /* niet open */ } try { const SU = await imp('shopui'); if (SU.isShopOpen()) SU.closeShopMenu({ save: false }); } catch (e) { /* geen winkel */ } for (const q of ['.frame-error', '.bm', '#online-start', '#quit-confirm', '#serverbrowser', '#legacy-save-card', '#gpudiag', '#padtest', '#onscreenkeyboard', '#trailer-result', '#recapkaart', '#uitje-paneel', '.mg-stopask', '#gde-ahead', '.beeld-ui-los']) for (const el of document.querySelectorAll(q)) el.remove(); document.body.classList.remove('bm-eindkaart'); const S = await imp('settings'); for (const [k, v] of [['uiScale', 1], ['textSize', 'normaal'], ['reduceMotion', false], ['hudMode', 'slim'], ['subtitleBox', false], ['soundCaptions', false], ['showHints', false]]) { try { if (S.getSettings()[k] !== v) S.setSetting(k, v); } catch (e) { /* onbekend */ } } for (const c of ['sub-box', 'subc-hoog', 'touch-play', 'touch-device']) document.documentElement.classList.remove(c); try { (await imp('inputdevice')).resetDevice('kb'); (await imp('glyphs')).refreshGlyphs(); } catch (e) { /* geen glyphs */ } w.wanted = 0; w.paused = false; await beelden(6);";

const PAD = "(await imp('inputdevice')).noteDevice('pad'); try { (await imp('glyphs')).refreshGlyphs(); } catch (e) { /* geen glyphs */ } await beelden(6); ";
export const FORMATEN = { 1080: '1920x1080', uw: '3440x1440', deck: '1280x800', '4k': '3840x2160' };
const HEIST_WEG = "try { const H = await imp('heistui'); if (H.hidePanels) H.hidePanels(); if (H.clearHeistUi) H.clearHeistUi(); } catch (e) { /* weg */ } for (const el of document.querySelectorAll('.heist-panel, .heist-note, #heist-ui > *')) el.remove();";
const TELEFOON_WEG = "(await imp('settings')).setSetting('nieuwsInBeeld', false); w.phoneNotifications = []; const PF = await imp('phonefeed'); for (let i = 0; i < 8; i++) { PF.updatePhoneFeed(8, w); await beelden(4); }";
const BORD_WEG = "const b = window.__beeldBord; if (b) { try { b.hide(); b.root.remove(); } catch (e) { /* weg */ } window.__beeldBord = null; }";

// [id, titel, js, opties]: opties.menu = { tab, opts } maakt er een menuscene van (js draait dan met het menu open), opties.rijden een scene in de auto;
// opties.formaten = ['1080', 'uw', 'deck'] geeft dezelfde scene ook op die resoluties (id ui-<maat>-...); opties.pad = ook met controller-glyphs (id ...-pad).
const LIJST = [
  // ---- opstarten, hoofdmenu, startkaarten ----
  ['hoofdmenu', 'Hoofdmenu (Doorgaan, Nieuw spel, Opgeslagen spellen, Samen spelen, Instellingen, Afsluiten)', "(await imp2('launchchoiceui')).openHoofdmenu({ index: 0 }); await C.sleep(600); await beelden(30);", { eind: true, formaten: ['1080', 'uw', 'deck', '4k'], pad: true }],
  ['startkeuze', 'Startkeuze: Hoe wil je spelen?', "(await imp2('launchchoiceui')).openLaunchChoice({ index: 0 }); await beelden(30);", { formaten: ['deck'], na: "const b = document.querySelector('#online-start .sk-keuze'); if (b) b.click();" }],
  ['toestemming', 'Toestemmingskaart Samen spelen', "(await imp2('launchchoiceui')).openToestemming({}); await beelden(30);", { formaten: ['deck'], na: "tik('Escape');" }],
  ['naamkaart-samen', 'Naamkaart Samen spelen (naam en akkoord)', "(await imp2('onlineconsentui')).openOnlineStart({ naam: '', terug: true }); await beelden(30);", { na: "tik('Escape');" }],
  ['moeilijkheid', 'Moeilijkheidskaart: Hoe pittig moet het zijn?', "(await imp2('difficultyui')).openDifficultyCard({}); await beelden(30);", { formaten: ['deck'], na: "tik('Escape');" }],
  ['startwoning', 'Nieuw spel instellen: moeilijkheid, startwoning en uiterlijk', "(await imp2('newgamesetupui')).openNewGameSetup({}); await beelden(30);", { formaten: ['deck'], na: "tik('Escape');" }],
  ['oudspel', 'Kaart Nieuw verhaal bij een oud spel', "(await imp2('legacysavecardui')).askLegacyCard({}); await beelden(30);", { na: "tik('Escape');" }],
  ['afsluitvraag', 'Afsluitvraag van het hoofdmenu', "(await imp2('quitconfirmui')).askQuitConfirm({ onYes() {}, onNo() {} }); await beelden(30);", { na: "tik('Escape');" }],
  ['serverbrowser', 'Serverbrowser: hosten, aansluiten met een code of een openbare sessie', "(await imp2('serverbrowserui')).openServerbrowser({}); await beelden(30);", { na: "tik('Escape');" }],
  ['opslagslots-start', 'Opgeslagen spellen vanaf het hoofdmenu', "(await imp('saveslotsui')).openSaveSlots({ mode: 'start', world: w }); await beelden(40);", { formaten: ['1080', 'deck'], na: "await C.press('Escape');" }],
  ['opslagslots-spel', 'Opgeslagen spellen in het spel', "(await imp('saveslotsui')).openSaveSlots({ mode: 'game', world: w }); await beelden(40);", { na: "await C.press('Escape');" }],
  ['laadscherm', 'Laadscherm bij reizen', "const L = await imp('loadscreen'); L.startLoadScreen(w, { kind: 'travel', name: 'Winsum' }); await C.sleep(900); await beelden(20);", { formaten: ['1080', 'uw', 'deck'], na: "try { const L = await imp('loadscreen'); if (L.endLoadScreen) L.endLoadScreen(); } catch (e) { /* weg */ } for (const el of document.querySelectorAll('#load-screen, .ls')) el.remove();" }],
  ['beeldfout', 'Foutmelding van het beeld (foutkaart met vervolgstap)', "(await imp('fouttoast')).showFrameError(new Error('Voorbeeldfout van de beeldservice')); await beelden(20);"],
  ['diagnose', 'Technische info en diagnose', "(await imp('gpudiag')).showTechInfo(); await beelden(30);"],
  ['padtest', 'Controller testen', "(await imp('padtest')).openPadTest(); await beelden(30);"],
  ['schermtoetsenbord', 'Schermtoetsenbord voor de controller', "const v = document.createElement('input'); v.className = 'beeld-ui-los'; v.value = 'Tammo'; v.dataset.osk = '1'; v.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(v); (await imp('onscreenkeyboard')).openOsk(v); await beelden(30);", { formaten: ['deck'] }],
  // ---- pauzemenu: tabbladen zonder scene ----
  ['menu-spel-opslaan', 'Pauzemenu, Spel: Opslaan en stoppen', 'await beelden(10);', { menu: { tab: 'spel', opts: { sub: 'opslaan' } } }],
  ['menu-instellingen-geluid', 'Instellingen: Geluid en ondertitels', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'sound' } }, formaten: ['deck'] }],
  ['menu-instellingen-spelregels', 'Instellingen: Spelregels', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'spel' } } }],
  ['menu-instellingen-moeilijkheid', 'Instellingen: Moeilijkheid', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'moeilijkheid' } } }],
  ['menu-instellingen-camera', 'Instellingen: Camera', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'camera' } } }],
  ['menu-instellingen-hints', 'Instellingen: Hints en uitleg', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'hints' } } }],
  ['menu-instellingen-reset', 'Instellingen: vraag Alles terug naar de standaard?', "const b = document.querySelector('#pause-menu [data-action=\"reset\"]'); if (!b) throw new Error('geen resetknop'); b.scrollIntoView({ block: 'center' }); b.click(); await beelden(20);", { menu: { tab: 'settings', opts: { sub: 'video' } } }],
  ['menu-tekstlog', 'Tekstlog: laatste uitleg en tips', "const H = await imp('hudcards'); H.showCard(w, { kind: 'tip', kicker: 'Tip', title: 'Zo werkt de kaart', body: 'Druk op M voor de kaart en zet een doel.', duration: 2, key: 'beeld-log-1', voice: false }); await beelden(20); H.openCardLog(); await beelden(20);", { menu: { tab: 'settings', opts: { sub: 'hints' } } }],
  ['menu-besturing-controller', 'Besturing: Controller (knoppen indelen)', 'await beelden(10);', { menu: { tab: 'controls', opts: { sub: 'knoppen' } }, formaten: ['deck'] }],
  ['menu-besturing-overzicht', 'Besturing: Toetsenoverzicht', 'await beelden(10);', { menu: { tab: 'controls', opts: { sub: 'overzicht' } } }],
  ['menu-besturing-aanraken', 'Besturing: Aanraken', 'await beelden(10);', { menu: { tab: 'controls', opts: { sub: 'aanraken' } } }],
  ['menu-besturing-hulp', 'Besturing: Hulp (uitleg en oefenronde)', 'await beelden(10);', { menu: { tab: 'controls', opts: { sub: 'hulp' } } }],
  ['menu-visboek', 'Visboek (onder Loopbanen)', 'await beelden(10);', { menu: { tab: 'visboek', opts: {} } }],
  ['menu-cheats', 'Cheats', 'await beelden(10);', { menu: { tab: 'cheats', opts: {} } }],
  ['menu-zoeker', 'Zoeker van het pauzemenu met treffers', "tik('/', 'Slash'); await beelden(10); const inp = document.querySelector('.pm-find-inp'); if (!inp) throw new Error('geen zoekveld'); inp.focus(); inp.value = 'kaart'; inp.dispatchEvent(new Event('input', { bubbles: true })); await beelden(20);", { menu: { tab: 'spel', opts: {} } }],
  ['menu-melding', 'Melding onderin het menu', "(await imp('menumelding')).menuMelding('Instellingen bewaard op dit apparaat.'); await beelden(15);", { menu: { tab: 'settings', opts: { sub: 'video' } } }],
  ['menu-afsluitvraag', 'Afsluitvraag in het pauzemenu', "const b = document.querySelector('#pause-menu [data-action=\"exit\"]'); if (!b) throw new Error('geen afsluitknop'); b.click(); await beelden(20);", { menu: { tab: 'spel', opts: {} } }],
  ['menu-pauze', 'Pauzemenu, overzicht', 'await beelden(10);', { menu: { tab: 'spel', opts: {} }, alleenVarianten: true, formaten: ['1080', 'uw', 'deck', '4k'], pad: true }],
  ['menu-pauze-grootte', 'Pauzemenu, overzicht met Grootte interface 130% en grote tekst', "const S = await imp('settings'); S.setSetting('uiScale', 1.3); S.setSetting('textSize', 'groot'); await beelden(30);", { menu: { tab: 'spel', opts: {} }, formaten: ['deck'] }],
  ['menu-instellingen-beeld', 'Instellingen: Beeld', 'await beelden(10);', { menu: { tab: 'settings', opts: { sub: 'video' } }, alleenVarianten: true, formaten: ['uw', 'deck'] }],
  ['menu-kaart', 'Kaart', 'await beelden(40);', { menu: { tab: 'map', opts: {} }, plek: { landmark: 'Grote Markt' }, alleenVarianten: true, formaten: ['1080', 'uw', 'deck'] }],
  ['menu-kaart-plek', 'Kaart: plekkaart met actiebalk na een klik', "await beelden(40); const cv = [...document.querySelectorAll('canvas')].find((c) => c.offsetParent && c.width > 500); if (!cv) throw new Error('geen kaart'); const b = cv.getBoundingClientRect(), cx = b.left + b.width / 2 + 40, cy = b.top + b.height / 2 + 30; cv.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: cx, clientY: cy, bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: cx, clientY: cy, bubbles: true })); await beelden(40);", { menu: { tab: 'map', opts: {} }, plek: { landmark: 'Grote Markt' } }],
  // ---- Samen spelen ----
  ['samen-hosten', 'Samen spelen: wizard Hosten (Wie ben jij)', SAMEN_PROFIEL + "const b = document.querySelector('[data-act=\"kies-host\"]'); if (!b) throw new Error('geen keuze Hosten'); b.click(); await beelden(40);", { menu: { tab: 'spel', opts: { sub: 'samen' } }, formaten: ['deck'], na: SAMEN_PROFIEL_WEG }],
  ['samen-meedoen', 'Samen spelen: wizard Meedoen (Wie ben jij)', SAMEN_PROFIEL + "const b = document.querySelector('[data-act=\"kies-gast\"]'); if (!b) throw new Error('geen keuze Meedoen'); b.click(); await beelden(40);", { menu: { tab: 'spel', opts: { sub: 'samen' } }, formaten: ['deck'], na: SAMEN_PROFIEL_WEG }],
  ['samen-meedoen-code', 'Samen spelen: wizard Meedoen (kamercode, openbare sessies)', SAMEN_PROFIEL + "const b = document.querySelector('[data-act=\"kies-gast\"]'); if (!b) throw new Error('geen keuze Meedoen'); b.click(); await beelden(3); const v = document.querySelector('[data-act=\"wie-verder\"]'); if (!v) throw new Error('geen Verder'); v.click(); await beelden(40);", { menu: { tab: 'spel', opts: { sub: 'samen' } }, formaten: ['deck'], na: SAMEN_PROFIEL_WEG }],
  ['samen-wachtkamer', 'Samen spelen: wachtkamer van de host', SESSIE + "maakSessie('host'); await beelden(10); (await imp('pausemenu')).openPauseMenu('samen'); await beelden(60);", { formaten: ['1080', 'deck'], na: SESSIE_WEG }],
  ['samen-wachtkamer-gast', 'Samen spelen: wachtkamer van een gast (figuurkeuze)', SESSIE + "maakSessie('gast'); await beelden(10); (await imp('pausemenu')).openPauseMenu('samen'); await beelden(60);", { na: SESSIE_WEG }],
  ['samen-spelers', 'Samen spelen: Spelers (dempen, blokkeren, verwijderen)', SESSIE + "maakSessie('host'); await beelden(10); (await imp('pausemenu')).openPauseMenu('spelers'); await beelden(60);", { na: SESSIE_WEG }],
  ['samen-uitnodigen', 'Samen spelen: Uitnodigen', SESSIE + "maakSessie('host'); await beelden(10); (await imp('pausemenu')).openPauseMenu('spel', { sub: 'uitnodigen' }); await beelden(60);", { na: SESSIE_WEG }],
  ['samen-sessie', 'Samen spelen: Sessie (privé maken, stoppen voorstellen, verlaten)', SESSIE + "maakSessie('host'); await beelden(10); (await imp('pausemenu')).openPauseMenu('spel', { sub: 'sessie' }); await beelden(60);", { na: SESSIE_WEG }],
  ['samen-spelerslijst', 'Samen spelen: spelerslijst-overlay (Tab)', SESSIE + "maakSessie('host'); await beelden(10); const U = await imp('coopspelersui'); const oud = w.input.isDown; w.input.isDown = (k) => k === 'tab' || (oud && oud.call(w.input, k)); window.__beeldOudIsDown = oud; U.updateSpelersOverlay(w); await beelden(10); U.updateSpelersOverlay(w); await beelden(10);", { formaten: ['1080'], na: "if (window.__beeldOudIsDown) { w.input.isDown = window.__beeldOudIsDown; window.__beeldOudIsDown = null; } " + SESSIE_WEG }],
  ['samen-meedoen-vraag', 'Samen spelen: Meedoen? (J of N)', SESSIE + "maakSessie('gast'); const CM = await imp('coopmeedoen'); w.coopUitnodiging = CM.maakUitnodiging({ k: 'meedoen', label: 'de kartbaan', sec: 20 }); (await imp('coophud')).updatePartnerChip(w); await beelden(20);", { formaten: ['1080', 'uw', 'deck'], pad: true, na: SESSIE_WEG }],
  ['samen-stemkaart', 'Samen spelen: stemkaart Samen kiezen (slapen)', SESSIE + "maakSessie('gast'); w.coopStem = { id: 2, tekst: 'Slapen tot de ochtend?', rest: 10 }; (await imp('coophud')).updatePartnerChip(w); await beelden(20);", { formaten: ['1080', 'deck'], pad: true, na: SESSIE_WEG }],
  ['samen-hervat', 'Samen spelen: hervatkaart (het spel gaat zo verder)', "(await imp('coophud')).toonHervatKaart({ seconden: 5, naam: 'Tessa' }); await beelden(20);", { na: "for (const el of document.querySelectorAll('.cp-hervat, #coop-hervat')) el.remove();" }],
  // ---- winkels ----
  ...['wapens', 'pand', 'tabak', 'super', 'snack', 'fietsen', 'fietsenmaker', 'auto', 'boot', 'spuit', 'eikea', 'heli', 'jacht', 'garagebox'].map((t) => ['winkel-' + t, 'Winkelmenu: ' + t, "const S = await imp('shops'); const s = S.getShopsForRender().find((q) => q.type === '" + t + "'); if (!s) throw new Error('geen winkel van soort " + t + "'); w.money = 5000; S.openShopFromInterior(w, s); await beelden(60); if (!(await imp('shopui')).isShopOpen()) throw new Error('winkel ging niet open');", { formaten: t === 'wapens' || t === 'auto' ? ['1080', 'uw', 'deck'] : [], pad: t === 'wapens' }]),
  // ---- telefoon ----
  ['telefoon-bericht', 'Telefoonkaart: bericht (Kletsmaar)', "const PF0 = await imp('phonefeed'); for (const el of document.querySelectorAll('.phonefeed')) el.remove(); PF0.initPhoneFeed(w); w.phoneNotifications = []; (await imp('notifyqueue')).noticeQueue.reset(); await beelden(10); PF0.notifyPhone(w, { direct: true, from: 'Tammo', app: 'bericht', text: 'Ben je al bij de flat? Ik sta met de dozen op de stoep en het begint te waaien.', duration: 30 }); await beelden(150);", { formaten: ['1080', 'uw', 'deck'], na: TELEFOON_WEG }],
  ['telefoon-nieuws', 'Telefoonkaart: nieuws (Kiekdoar)', "const PF0 = await imp('phonefeed'); for (const el of document.querySelectorAll('.phonefeed')) el.remove(); PF0.initPhoneFeed(w); w.phoneNotifications = []; (await imp('notifyqueue')).noticeQueue.reset(); await beelden(10); (await imp('settings')).setSetting('nieuwsInBeeld', true); PF0.notifyPhone(w, { direct: true, from: 'Kiekdoar', app: 'sikkom', title: 'Kiekdoar', text: 'KIEKDOAR MELDT: losgebroken koe houdt het verkeer op de ring twintig minuten op', duration: 30 }); await beelden(150);", { na: TELEFOON_WEG }],
  ['telefoon-geld', 'Telefoonkaart: geld (Knipbank)', "const PF0 = await imp('phonefeed'); for (const el of document.querySelectorAll('.phonefeed')) el.remove(); PF0.initPhoneFeed(w); w.phoneNotifications = []; (await imp('notifyqueue')).noticeQueue.reset(); await beelden(10); PF0.notifyPhone(w, { direct: true, from: 'Knipbank', app: 'geld', title: 'Bijgeschreven', text: 'Hap & Rap betaalde je € 120.', duration: 30 }); await beelden(150);", { na: TELEFOON_WEG }],
  ['telefoon-gesprek', 'Inkomend gesprek (Hoorndoar)', "const PF0 = await imp('phonefeed'); for (const el of document.querySelectorAll('.phonefeed')) el.remove(); PF0.initPhoneFeed(w); w.phoneNotifications = []; (await imp('notifyqueue')).noticeQueue.reset(); await beelden(10); PF0.startCall(w, { direct: true, from: 'Tessa', lines: [{ text: 'Moi! Waar blijf je? De pizza wordt koud en Tammo heeft de helft al op.' }], live: false }); await beelden(120);", { formaten: ['deck'], na: TELEFOON_WEG }],
  // ---- verhaal, missies, grote momenten ----
  ['naamkaart', 'Naamkaart bij een personage', "(await imp('namecard')).showNameCard('tessa', { force: true }); await beelden(30);"],
  ['belkaart', 'Cutscene: belkaart', "(await imp('cinematics')).setCallCard('Jelle', 'belt'); await beelden(20);", { na: "try { (await imp('cinematics')).setCallCard(null); } catch (e) { /* weg */ }" }],
  ['keuzepaneel', 'Keuzes in een gesprek (keuzepaneel)', "const c = (await imp('choicepanel')).createChoicePanel(); window.__beeldKeuze = c; c.set({ kicker: 'Het Loket', text: 'Een mevrouw wil haar parkeervergunning verlengen, maar het formulier is zoek.', options: ['Zoek het formulier in de bak', 'Vul samen een nieuw formulier in', 'Stuur haar naar loket 3'] }); c.show(); await beelden(20);", { formaten: ['1080', 'deck'], pad: true, na: "const c = window.__beeldKeuze; if (c) { try { c.hide(); if (c.root) c.root.remove(); } catch (e) { /* weg */ } window.__beeldKeuze = null; }" }],
  ['wijkmelding', 'Wijkmelding bij een nieuwe wijk', "(await imp('cinematics')).showWijkCard(w, { name: 'Oostergast' }); await beelden(20);"],
  ['moment-gehaald', 'Big moment: activiteit gehaald', "const BM = await imp('bigmoment'); BM.showBigMoment({ ...BM.momentVanBanner({ kind: 'pass', title: 'Kartbaan', reason: 'Eerste plek', reward: 120 }), eigen: true }); await beelden(40);", { formaten: ['1080', 'uw', 'deck'] }],
  ['moment-opgepakt', 'Big moment: Opgepakt (stempel met bon)', "const BM = await imp('bigmoment'); BM.showBigMoment(BM.momentVanOpgepakt({ busted: true, geld: 250, money: 1000, wanted: 2 })); await beelden(40);", { formaten: ['1080', 'uw', 'deck'] }],
  ['moment-buiten-westen', 'Big moment: Buiten westen (ziekenhuisrekening)', "const BM = await imp('bigmoment'); BM.showBigMoment(BM.momentVanOpgepakt({ busted: false, geld: 150, money: 1000 })); await beelden(40);", { formaten: ['1080', 'deck'] }],
  ['moment-gebied', 'Big moment: nieuw gebied', "const BM = await imp('bigmoment'); BM.showBigMoment(BM.momentVanGebied('Hogeland')); await beelden(40);"],
  ['moment-gezocht', 'Big moment: gezocht-niveau omhoog', "const BM = await imp('bigmoment'); BM.showBigMoment(BM.momentVanWanted(1, 3)); await beelden(40);"],
  ['recap', 'Recapkaart: Waar waren we?', "(await imp('recapcardrun')).toonRecapNu(w); await beelden(30);", { formaten: ['1080', 'deck'] }],
  ['hulpaanbod', 'Hulpaanbod na twee keer mislukken', "(await imp('assistlive')).maybeOfferHelp(w, 'beeld-stap', 2); await beelden(30);", { na: "const el = document.getElementById('hulpaanbod'); if (el) el.hidden = true;" }],
  ['fotomodus', 'Fotomodus (vrije camera, filter, tijd en weer)', "tik('F8'); await beelden(40);", { formaten: ['1080', 'deck'], na: "if (document.querySelector('#foto-ui')) { tik('F8'); await beelden(10); }" }],
  ['heist-zekering', 'Heist: zekeringkast', "const H = await imp('heistui'); H.fusePanel({ center: 0.55, width: 0.2, x: 0.3, hits: 1 }, 3); await beelden(20);", { na: HEIST_WEG }],
  ['heist-slot', 'Heist: slot', "const H = await imp('heistui'); H.lockPanel({ pins: [{ y: 0.2 }, { y: 0.5 }, { y: 0.8 }], cur: 1, zone: 0.18 }); await beelden(20);", { na: HEIST_WEG }],
  ['heist-briefje', 'Heist: briefje', "const H = await imp('heistui'); H.showNote('Iemand was ze voor.'); await beelden(20);", { na: HEIST_WEG }],
  ['stunthud', 'Stuntavond: scorepaneel', "(await imp('stunthud')).showStuntHud(1500, [], {}); await beelden(20);", { na: "try { const H = await imp('stunthud'); if (H.hideStuntHud) H.hideStuntHud(); } catch (e) { /* weg */ }" }],
  // ---- reizen, activiteiten, minigames ----
  ['startkaart', 'Startkaart van een activiteit (kartbaan)', "(await imp('startkaart')).toonStartkaart(w, 'kartbaan'); await beelden(60);", { formaten: ['1080', 'deck'] }],
  ['uitjekaart', 'Uitjekaart', "(await imp('uitjepaneel')).toonUitje(w, 'hoogvlieger', { titel: 'Reuzenrad Hoogvlieger', regel: 'Eén rondje boven de stad.', hint: 'Kijk rond met de muis', secs: 30 }); await beelden(30);"],
  ...[['discgolf', 'Worp <b>3</b> van 9 · Par 3'], ['kartbaan', 'Ronde <b>2</b> van 3 · Plek 2 van 4'], ['klimtoren', 'Hoogte <b>34</b> m'], ['hengelen', 'Beet! Haal <b>rustig</b> binnen'], ['penalty', 'Penalty <b>3</b> van 5 · 2 raak'], ['carbid', 'Bus <b>2</b> van 6'], ['skatepark', 'Truc <b>4</b> · 1.250 punten'], ['waterski', 'Boei <b>5</b> van 12'], ['regatta', 'Boei <b>2</b> van 6 · Plek 3'], ['pvparena', 'Ronde <b>1</b> · 2 tegen 2']].map(([id, row]) => ['bord-' + id, 'Minigamebord: ' + id, "const K = await imp('minigamekit'); const b = K.createBoard('" + id + "'); window.__beeldBord = b; const extra = '" + id + "' === 'kartbaan' ? { extra: K.standTabel(['#', 'Naam', 'Ronde', 'Tijd'], [{ naam: 'Rik', cellen: ['3', '1:02,4'] }, { naam: 'Jij', cellen: ['2', '1:03,9'], eigen: true }, { naam: 'Sanne', cellen: ['2', '1:07,1'] }, { naam: 'Bram', cellen: ['1', '0:41,0'], weg: true }]) } : {}; b.set({ row: '" + row + "', cells: '" + id + "' === 'discgolf' ? [{ t: '3', cls: 'good' }, { t: '5', cls: 'bad' }, { t: '·', cls: 'on' }, { t: '4' }, { t: '5' }, { t: '6' }] : null, meter: { v: 0.55, text: '55%' }, flash: 'Mooie beurt!', help: K.key('SPATIE') + ' doen · ' + K.key('ESC') + ' stoppen', ...extra }); b.show(); await beelden(20);", { formaten: id === 'kartbaan' ? ['1080', 'deck'] : [], pad: id === 'kartbaan', na: BORD_WEG }]),
  ['bord-stop', 'Stopvenster van een minigame', "const K = await imp('minigamekit'); const b = K.createBoard('discgolf'); window.__beeldBord = b; b.set({ row: 'Worp 3 van 9' }); b.show(); await beelden(10); K.stopPressed({ wasPressed: (k) => k === 'escape', consume() {} }); await beelden(20);", { na: "tik('Escape'); await beelden(6); " + BORD_WEG }],
  // ---- HUD ----
  ['hud-radiowiel', 'HUD: radiowiel', "(await imp('radio')).openRadioWheel({ byKey: false }); await beelden(20);", { rijden: true, formaten: ['1080', 'uw', 'deck'], pad: true, na: "tik('Escape'); await beelden(6);" }],
  ['hud-actiewiel', 'HUD: acties-wiel van de controller (te voet)', PAD + "(await imp('actionradial')).openRadial('foot'); await beelden(20);", { formaten: ['1080', 'deck'], na: "(await imp('actionradial')).closeRadial();" }],
  ['hud-wapenwiel', 'HUD: wapenwiel (pagina Wapens van het acties-wiel)', PAD + "const A = await imp('actionradial'); A.openRadial('foot'); await beelden(6); A.radialPage(1); await beelden(4); A.radialPage(1); await beelden(20);", { formaten: ['1080', 'deck'], na: "(await imp('actionradial')).closeRadial();" }],
  ['hud-gezondheid-laag', 'HUD: zwaargewond (rode randen, gezondheid laag)', "p.health = 18; w.health = 18; await beelden(40);", { formaten: ['1080'], na: "p.health = 100; w.health = 100;" }],
  ['hud-gezocht-5', 'HUD: vijf sterren', "w.wanted = 5; await beelden(40);", { formaten: ['1080', 'uw', 'deck'] }],
  ['hud-bericht-tokens', 'HUD: bericht met toets-tokens', "w.addMessage('Druk op {E} om in te stappen en {SPATIE} om te remmen', 30); await beelden(150);", { pad: true, formaten: ['1080', 'deck'] }],
  ['hud-kaart-tip', 'HUD-kaart: tip', "(await imp('settings')).setSetting('showHints', true); (await imp('hudcards')).showCard(w, { kind: 'tip', kicker: 'Tip', title: 'De kaart helpt je op weg', body: 'Druk op {M} voor de kaart. Klik op een plek en kies Zet doel: de gele route wijst de weg.', duration: 30, key: 'beeld-tip-1', voice: false }); await beelden(90);", { formaten: ['1080', 'uw', 'deck'], pad: true, na: "(await imp('hudcards')).withdrawCard('beeld-tip-1');" }],
  ['hud-prestatietoast', 'HUD: prestatietoast', "const A = await imp('achievements'); const a = A.ACHIEVEMENTS.find((x) => !A.isUnlocked(x.id)); if (!a) throw new Error('geen prestatie over'); A.unlockAchievement(w, a.id); await beelden(40);", { formaten: ['1080', 'deck'] }],
  ['hud-ontdekmelding', 'HUD: gebiedsnaam en ontdekmelding', "(await imp('sightingnotice')).announceSighting({ kind: 'district', name: 'Oosterpark', line: 'Arbeiderswijk met een stadion dat er niet meer staat.' }); await beelden(30);"],
  ['hud-minimaal', 'HUD-stand Minimaal', "(await imp('settings')).setSetting('hudMode', 'minimaal'); await beelden(40);"],
  ['hud-altijd', 'HUD-stand Altijd', "(await imp('settings')).setSetting('hudMode', 'alles'); await beelden(40);", { formaten: ['1080', 'uw', 'deck'] }],
  ['hud-grootte-150', 'HUD met Grootte interface 150%', "const S = await imp('settings'); S.setSetting('hudMode', 'alles'); S.setSetting('uiScale', 1.5); await beelden(40);", { formaten: ['deck'] }],
  ['hud-grootte-80', 'HUD met Grootte interface 80%', "const S = await imp('settings'); S.setSetting('hudMode', 'alles'); S.setSetting('uiScale', 0.8); await beelden(40);"],
  ['hud-minder-beweging', 'HUD met Minder beweging en een big moment', "(await imp('settings')).setSetting('reduceMotion', true); const BM = await imp('bigmoment'); BM.showBigMoment(BM.momentVanGebied('Hogeland')); await beelden(40);"],
  ['hud-rijden-altijd', 'HUD tijdens het rijden, stand Altijd (snelheid, versnelling, zender)', "(await imp('settings')).setSetting('hudMode', 'alles'); await beelden(40);", { rijden: true, formaten: ['1080', 'uw', 'deck'] }],
  ['hud-rijden-bericht', 'HUD tijdens het rijden met een bericht met toets-token', "(await imp('settings')).setSetting('hudMode', 'alles'); w.addMessage('Druk op {F} om uit te stappen', 30); await beelden(40);", { rijden: true, alleenVarianten: true, pad: true }],
  ['hud-radiokaart', 'HUD: zenderkaart bij het wisselen van zender', "(await imp('radio')).stepChannel(1); await beelden(30);", { rijden: true }],
  // ---- HUD-proef (#993): binnenstad en Hogeland, dag en schemer, vol en Rustig drukwerk, op 1280x800, 1920x1080 en 4K ----
  ['hud-proef-binnenstad-dag', 'HUD-proef: binnenstad, overdag, vol drukwerk', "" + "await beelden(60);", { klok: 13, alleenVarianten: true, formaten: ['deck', '1080', '4k'] }],
  ['hud-proef-binnenstad-schemer', 'HUD-proef: binnenstad, schemer, vol drukwerk', "" + "await beelden(60);", { klok: 19.5, alleenVarianten: true, formaten: ['1080'] }],
  ['hud-proef-hogeland-dag', 'HUD-proef: Hogeland, overdag, vol drukwerk', "" + "await beelden(60);", { klok: 13, alleenVarianten: true, plek: { x: 6940, y: -20934 }, cam: [-6, -8, 3], formaten: ['1080'] }],
  ['hud-proef-hogeland-schemer', 'HUD-proef: Hogeland, schemer, vol drukwerk', "" + "await beelden(60);", { klok: 19.5, alleenVarianten: true, plek: { x: 6940, y: -20934 }, cam: [-6, -8, 3], formaten: ['1080'] }],
  ['hud-proef-binnenstad-rustig', 'HUD-proef: binnenstad, overdag, Rustig drukwerk', "(await imp('settings')).setSetting('rustigDrukwerk', true); " + "await beelden(60);", { klok: 13, alleenVarianten: true, na: "(await imp('settings')).setSetting('rustigDrukwerk', false); ", formaten: ['deck', '1080', '4k'] }],
  ['hud-proef-hogeland-rustig', 'HUD-proef: Hogeland, schemer, Rustig drukwerk', "(await imp('settings')).setSetting('rustigDrukwerk', true); " + "await beelden(60);", { klok: 19.5, alleenVarianten: true, plek: { x: 6940, y: -20934 }, cam: [-6, -8, 3], na: "(await imp('settings')).setSetting('rustigDrukwerk', false); ", formaten: ['1080'] }],
  ['hud-proef-binnenstad-samen', 'HUD-proef: binnenstad met Samen spelen (spelerslijst en melding bij de partner)', SESSIE + "maakSessie('host'); (await imp('coophud')).updatePartnerChip(w); await beelden(60);", { klok: 13, alleenVarianten: true, na: SESSIE_WEG, formaten: ['1080'] }],
  // ---- ondertitels en toegankelijkheid ----
  ['ondertitel-radio', 'Ondertitel van de radioreclame', "(await imp('radiosub')).showRadioSub('Bouwpakhuis', 'Alles voor je huis, behalve de schroef die je net mist. Bouwpakhuis: vandaag open tot het donker wordt.'); await beelden(20);", { formaten: ['1080', 'uw', 'deck'] }],
  ['ondertitel-vak', 'Ondertitel met Ondertitelvak', "document.documentElement.classList.add('sub-box'); (await imp('radiosub')).showRadioSub('Bouwpakhuis', 'Alles voor je huis, behalve de schroef die je net mist.'); await beelden(20);"],
  ['ondertitel-hoog-contrast', 'Ondertitel met hoog contrast', "document.documentElement.classList.add('subc-hoog'); (await imp('radiosub')).showRadioSub('Bouwpakhuis', 'Alles voor je huis, behalve de schroef die je net mist.'); await beelden(20);"],
  ['geluidsondertitel', 'Geluidsondertitels', "(await imp('settings')).setSetting('soundCaptions', true); const SC = await imp('soundcaptions'); SC.noteSound('sirene'); SC.noteSound('claxon'); await beelden(20);"],
  ['aanraken', 'Aanraakbesturing te voet', "document.documentElement.classList.add('touch-play', 'touch-device'); await beelden(30);", { formaten: ['deck'] }],
  // ---- als laatste: de opstartfout legt het opstartscherm over het spel ----
  ['opstartfout', 'Opstartfout: foutregel met oorzaak en de knop Opnieuw laden', "const el = document.getElementById('loading'); if (el) { el.hidden = false; el.style.display = ''; el.classList.remove('out', 'done', 'weg'); } (await imp('startscreen')).showLoadError('De wereld kon niet worden geladen: het bestand world/index.json ontbreekt. Installeer het spel opnieuw of kies Opnieuw laden.'); await beelden(20);", { formaten: ['deck'], na: "const el = document.getElementById('loading'); if (el) { el.hidden = true; el.style.display = 'none'; }" }],
];

function maak([kort, titel, js, o = {}], maat = '', pad = false) {
  const id = 'ui-' + (maat ? maat + '-' : '') + kort + (pad ? '-pad' : '');
  const code = PRE + (pad ? PAD : '') + js;
  const na = [{ eval: PRE + (o.na || '') }, { eval: WEG }];
  const voor = o.klok != null ? [{ klok: o.klok }, { wacht: 20 }] : []; // de klok via de scenemotor: die zet licht en lucht echt om
  const kop = { id, titel: titel + (maat ? ' op ' + FORMATEN[maat] : '') + (pad ? ', controller-glyphs' : '') };
  let s;
  if (o.menu) s = { ...kop, soort: 'menu', tab: o.menu.tab, opts: o.menu.opts || {}, plek: o.plek || 'thuis', acties: [...voor, { eval: code }], na };
  else if (o.rijden) s = { ...kop, soort: 'rijden', plek: { x: 101, y: 77 }, acties: [...voor, { eval: code }], na };
  else s = { ...kop, soort: 'wereld', plek: o.plek || 'thuis', hud: true, acties: [...voor, { eval: code }], na };
  if (o.cam) { s.cam = o.cam; s.kijk = o.kijk || [0, 0, 1.5]; }
  if (maat) s.formaat = FORMATEN[maat];
  return s;
}

/** Alle ui-*-scenes: eerst 1280x720, dan de controller-varianten, dan per extra resolutie (elke resolutie is een eigen Electron). */
export function uiScenes() {
  const uit = [];
  // het hoofdmenu (eind) en de opstartfout leggen iets over het spel dat blijft staan of toetsen vangt: die staan achteraan in hun groep
  const rang = (r) => (r[0] === 'opstartfout' ? 2 : r[3] && r[3].eind ? 1 : 0);
  const groep = (lijst) => [...lijst].sort((a, b) => rang(a[0]) - rang(b[0])).map(([r, maat, pad]) => maak(r, maat, pad));
  uit.push(...groep([...LIJST.filter((r) => !(r[3] && r[3].alleenVarianten)).map((r) => [r, '', false]), ...LIJST.filter((r) => r[3] && r[3].pad).map((r) => [r, '', true])]));
  for (const maat of Object.keys(FORMATEN)) uit.push(...groep(LIJST.filter((r) => r[3] && (r[3].formaten || []).includes(maat)).map((r) => [r, maat, false])));
  return uit;
}

/** De tekst van scenes.json met de ui-*-scenes van deze lijst achteraan; alles vóór de eerste ui-scene blijft letterlijk staan. */
export function metUiScenes(tekst) {
  const eol = tekst.includes('\r\n') ? '\r\n' : '\n';
  const t = tekst.replace(/\r\n/g, '\n');
  const eerste = t.search(/\n    \{\n      "id": "ui-/);
  let kop;
  if (eerste >= 0) kop = t.slice(0, eerste).replace(/,\s*$/, '');
  else { const eind = t.lastIndexOf('\n  ]'); if (eind < 0) throw new Error('scenes.json: het eind van de scenelijst niet gevonden'); kop = t.slice(0, eind); }
  const blok = uiScenes().map((s) => JSON.stringify(s, null, 2).split('\n').map((r) => '    ' + r).join('\n')).join(',\n');
  return (kop + ',\n' + blok + '\n  ]\n}\n').replace(/\n/g, eol);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const tekst = fs.readFileSync(FILE, 'utf8');
  const uit = metUiScenes(tekst);
  JSON.parse(uit);
  if (process.argv.includes('--check')) { if (uit !== tekst) { console.error('scenes.json loopt niet gelijk met scripts/beeld/ui_scenes.mjs: draai node scripts/beeld/ui_scenes.mjs'); process.exit(1); } console.log('ui-scenes: gelijk (' + uiScenes().length + ')'); } else { fs.writeFileSync(FILE, uit); console.log('ui-scenes geschreven: ' + uiScenes().length); }
}
