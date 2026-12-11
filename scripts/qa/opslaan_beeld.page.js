// Page half van scripts/qa/opslaan_beeld.mjs (desktop --perf-script body; G37, 11-12): de nieuwe schermen in beeld en de echte
// opslag in een wegwerpprofiel. Automatische savegames (bijwerken, een nieuwe na een missie of het slapen), eigen savegames met naam
// en plaatje, het scherm Savegames, hernoemen, de vraag bij verwijderen, laden van een oudere automatische savegame (en dat de stand
// van daarvoor er nog is), en de moeilijkheidskaart met Ontspannen, Normaal en Pittig. Geeft per stap de uitkomst terug.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 900 && !(window.__debug && window.__debug.world && window.__debug.world.map && window.__scene3d); i++) await sleep(100);
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) {
  if (i % 30 === 5) for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(100);
}
const D = window.__debug; const w = D.world; const p = w.player;
for (let i = 0; i < 25 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(200); }
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
const SG = await imp('savegame');
const SI = await imp('savestoreidb');
const SS = await imp('saveslots');
const DF = await imp('difficulty');
const DU = await imp('difficultyui');
const errors = [];
window.addEventListener('error', (e) => { errors.push(String(e.message)); console.error('[op-error] ' + e.message); });
window.addEventListener('unhandledrejection', (e) => { errors.push(String(e.reason)); console.error('[op-error] ' + e.reason); });
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const res = { stappen: [], errors };
const stap = (naam, extra = {}) => { res.stappen.push({ naam, ...extra }); };
const shot = async (name) => { console.log('[capture] ' + name); await sleep(900); };
const key = async (k) => { for (const t of [window]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k, bubbles: true })); } await sleep(400); };
const store = SI.getSaveStore();
stap('store', { store: !!store });
const sid = () => { const r = SS.readSlot(null, SG.currentSlot()); return r.data && r.data.spelId; };
const lijst = async () => { await SG.wachtOpAutosaves(); return store.lijst(sid()); };
await sleep(3000);

// 1. automatische savegames: de eerste, bijgewerkt, en een nieuwe na een missie of het slapen (autoPunt)
w.money = 1200; SG.saveGame(w, { toast: true });
await sleep(2000);
let l = await lijst();
stap('eerste autosave', { auto: l.auto.length, plaatje: !!(l.auto[0] && l.auto[0].thumb), spelId: sid() });
w.money = 1300; SG.saveGame(w, { toast: false });
l = await lijst();
stap('bijgewerkt', { auto: l.auto.length, geld: l.auto[0] && l.auto[0].summary && l.auto[0].summary.money });
w.money = 1400; SG.saveGame(w, { toast: true, autoPunt: true }); // zoals na het slapen
await sleep(1600);
w.money = 1500; SG.saveGame(w, { toast: true, autoPunt: true });
await sleep(1600);
w.money = 1600; SG.saveGame(w, { toast: true, autoPunt: true });
await sleep(1600);
l = await lijst();
stap('vier keer een nieuwe: er blijven er drie', { auto: l.auto.length, geld: l.auto.map((a) => a.summary && a.summary.money) });

// 2. eigen savegames met naam en plaatje
const e1 = await SG.bewaarEigen(w, { naam: 'Voor de brug' });
w.money = 2222;
const e2 = await SG.bewaarEigen(w, {});
l = await lijst();
stap('eigen savegames', { e1: e1.ok, e2: e2.ok, eigen: l.eigen.map((e) => e.naam), plaatjes: l.eigen.map((e) => (e.thumb || '').length) });

// 3. het pauzemenu Opslaan en stoppen, en het scherm Savegames
PM.openPauseMenu('spel', { sub: 'acties' });
await sleep(2000);
stap('pauze acties', { savesKnop: !!document.querySelector('[data-action="saves-lijst"]') });
await shot('op-1-pauze-opslaan');
document.querySelector('[data-action="saves-lijst"]').click();
await sleep(2500);
stap('savegames-scherm', { titel: (document.querySelector('#ssl-title') || {}).textContent, kaarten: document.querySelectorAll('#saveslots .ssl-card[data-rec]').length, naamveld: !!document.querySelector('[data-nieuw-naam]'), focusNaam: document.activeElement && document.activeElement.hasAttribute('data-nieuw-naam') });
await shot('op-2-savegames');
// een nieuwe save met een eigen naam via het veld en Enter
const inp = document.querySelector('[data-nieuw-naam]');
inp.value = 'Met Enter bewaard';
inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
inp.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
await sleep(3500);
stap('opslaan met Enter', { melding: (document.querySelector('#saveslots .ssl-msg') || {}).textContent, kaarten: document.querySelectorAll('#saveslots .ssl-card[data-rec]').length });
// hernoemen
const hern = document.querySelector('#saveslots [data-do="rec-hernoem"]');
if (hern) { hern.click(); await sleep(800); }
stap('hernoem open', { veld: !!document.querySelector('#saveslots .ssl-over [data-input]') });
await shot('op-3-hernoemen');
const hi = document.querySelector('#saveslots .ssl-over [data-input]');
if (hi) { hi.value = 'Hernoemd in beeld'; document.querySelector('#saveslots [data-do="rec-hernoem-ok"]').click(); await sleep(2500); }
l = await lijst();
stap('hernoemd', { namen: l.eigen.map((e) => e.naam) });
// verwijderen: de vraag
const weg = document.querySelector('#saveslots [data-do="rec-weg"]');
if (weg) { weg.click(); await sleep(1200); }
stap('vraag verwijderen', { vraag: !!document.querySelector('.bv, [data-bv]') });
await shot('op-4-verwijderen-vraag');
await key('Escape');
await sleep(600);
// laden van de oudste automatische savegame (geld 1400) via de knop en de bevestiging
l = await lijst();
const oudste = l.auto[l.auto.length - 1];
const knop = oudste && document.querySelector(`#saveslots [data-rec="${CSS.escape(oudste.id)}"][data-do="rec-laden"]`);
if (knop) { knop.click(); await sleep(1200); }
await shot('op-5-laden-vraag');
const ja = [...document.querySelectorAll('[data-bv]')].find((b) => /Laden/.test(b.textContent));
if (ja) { ja.click(); await sleep(5000); }
l = await lijst();
stap('geladen', { geld: w.money, verwacht: oudste && oudste.summary && oudste.summary.money, scherm: !!document.querySelector('#saveslots'), auto: l.auto.map((a) => a.summary && a.summary.money) });
// na laden: de eerste autosave is een nieuwe (andere speelbeurt), de stand van voor het laden staat er nog
w.money = 1777; SG.saveGame(w, { toast: false });
l = await lijst();
stap('na laden een nieuwe autosave', { auto: l.auto.map((a) => a.summary && a.summary.money) });
if (PM.isPauseMenuOpen && PM.isPauseMenuOpen()) PM.closePauseMenu();
await sleep(800);

// 4. Opgeslagen spellen: de kaart met de knop Savegames
PM.openPauseMenu('spel', { sub: 'acties' });
await sleep(1500);
const os = document.querySelector('[data-panel="spel"] [data-action="saves"]') || document.querySelector('[data-action="saves"]');
if (os) { os.click(); await sleep(2000); }
stap('opgeslagen spellen', { savesKnop: !!document.querySelector('#saveslots [data-do="lijst"]') });
await shot('op-6-opgeslagen-spellen');
await key('Escape'); await sleep(500);
if (PM.isPauseMenuOpen && PM.isPauseMenuOpen()) PM.closePauseMenu();
await sleep(600);

// 5. moeilijkheid: de kaart en het tabblad
const kaart = DU.openDifficultyCard({ profile: { level: 'standaard' } });
await sleep(1500);
stap('moeilijkheidskaart', { tekst: (document.body.textContent.match(/Ontspannen|Normaal|Pittig/gi) || []).slice(0, 6) });
await shot('op-7-moeilijkheid-kaart');
await key('Escape'); await sleep(800);
try { await Promise.race([kaart, sleep(1500)]); } catch (e) { errors.push('kaart ' + e); }
if (PM.isPauseMenuOpen()) { PM.closePauseMenu(); await sleep(800); }
PM.openPauseMenu('settings', { sub: 'moeilijkheid' });
await sleep(2500);
// de optie Wegversperringen staat onder Politie; scroll hem in beeld
const rij = [...document.querySelectorAll('[data-of="settings"][data-sub="moeilijkheid"] *')].find((x) => x.children.length === 0 && /^Wegversperringen$/.test(x.textContent.trim()));
if (rij && rij.scrollIntoView) { rij.scrollIntoView({ block: 'center' }); await sleep(500); }
const tab = document.querySelector('[data-of="settings"][data-sub="moeilijkheid"]');
stap('moeilijkheid tabblad', { open: !!tab && !tab.hidden, wegversperringen: !!rij, normaal: !!tab && /Normaal/.test(tab.textContent) });
await shot('op-8-moeilijkheid-tab');
PM.closePauseMenu();
DF.setActiveLevel('uitdagend');
stap('pittig actief', { niveau: DF.getDifficulty().label });
clearInterval(skipper);
console.log('[perf-script] ' + JSON.stringify(res));
