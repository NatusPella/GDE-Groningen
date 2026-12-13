// Golf 3, squad F1 (UI/UX en QoL): beelden voor scripts/ui_shots.mjs.
//   node scripts/ui_shots.mjs --scenes=scripts/ui/f1ux_scenes.js --only=retour,zoek --sizes=1280x720,1920x1080 --out=<map in je worktree>
// retour: de werkplaats na een aankoop, met de knop Terugdraaien en de toets in de voet; daarna het beeld na het terugdraaien.
// zoek:   de zoeker van het pauzemenu met een activiteit als treffer, en het scherm Activiteiten na de keuze.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (ty, k, code) => { for (const tg of [window, document]) tg.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tik = async (k, code, na = 250) => { key('keydown', k, code); key('keyup', k, code); await sleep(na); };
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  await tik('Enter', 'Enter', 2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) await tik(' ', 'Space', 700);
}
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics');
const SH = await imp('shops');
const SHU = await imp('shopui');
const PM = await imp('pausemenu');
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const cap = async (name, wait = 800) => { await sleep(wait); const n = window.__capAck || 0; console.log('[capture] ' + name); for (let i = 0; i < 300 && (window.__capAck || 0) === n; i++) await sleep(100); };
const settle = async () => { await sleep(1500); for (let i = 0; i < 60 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(500); await sleep(1500); };
const info = [];
w.clock = 11;

if (want('retour')) {
  const s = SH.getShopsForRender().find((q) => q.type === 'tuning');
  if (!s) info.push('retour: geen tuningwinkel');
  else {
    if (p.inVehicle) p.exitVehicle(map, w);
    p.x = s.x; p.y = s.y; p.vx = 0; p.vy = 0;
    await settle();
    // een eigen auto voor de deur: de werkplaats werkt op je eigen voertuig bij de winkel
    const v = SH.spawnStockVehicle(w, 'mug', s.x + 3, s.y + 3, 0);
    info.push('voertuig ' + !!v);
    if (v) { v.playerOwned = true; p.x = v.x; p.y = v.y; p.enterVehicle(v, w); }
    w.money = 5000;
    await sleep(600);
    // het reisscherm van de verplaatsing moet eerst weg, anders staat het over de winkel
    for (let i = 0; i < 240 && document.querySelector('.ls.on'); i++) await sleep(500);
    await sleep(1500);
    SHU.openShopMenu(w, SH.shopMenuFor(w, s));
    await sleep(900);
    const voor = w.money;
    const rij = [...document.querySelectorAll('#shop-menu .sm-item')].find((b) => /^u-/.test(b.dataset.id) && b.dataset.id !== 'u-fix' && b.dataset.id !== 'u-pimp' && b.getAttribute('aria-disabled') !== 'true');
    info.push('upgrade-rij ' + (rij ? rij.dataset.id : 'geen'));
    if (rij) {
      rij.click(); await sleep(300);
      const koop = document.querySelector('#shop-menu .sm-buy');
      koop.click(); await sleep(600);
      if (w.money === voor) { koop.click(); await sleep(600); } // een duur ding vraagt een tweede druk
      const knop = document.querySelector('#shop-menu .sm-undo');
      const snelheid = (p.inVehicle && p.inVehicle.model ? p.inVehicle.model.maxSpeed : null);
      info.push('betaald ' + (voor - w.money) + ' upgrades ' + JSON.stringify((p.inVehicle || {}).upgrades || []) + ' maxSpeed ' + snelheid + ' knop zichtbaar ' + !!(knop && knop.getClientRects().length) + ' tekst "' + (knop ? knop.textContent : '') + '" voet "' + ((document.querySelector('#shop-menu .sm-hundo') || {}).innerText || '').replace(/\s+/g, ' ') + '"');
      if (knop) knop.focus();
      await cap('retour-aanbod', 700);
      await tik('z', 'KeyZ', 500);
      const na = document.querySelector('#shop-menu .sm-undo');
      info.push('na Z: geld ' + w.money + ' (was ' + voor + ') upgrades ' + JSON.stringify((p.inVehicle || {}).upgrades || []) + ' maxSpeed ' + (p.inVehicle && p.inVehicle.model ? p.inVehicle.model.maxSpeed : null) + ' knop zichtbaar ' + !!(na && na.getClientRects().length) + ' status "' + document.querySelector('#shop-menu .sm-status').textContent + '"');
      await cap('retour-gedaan', 700);
    }
    SHU.closeShopMenu({ save: false });
  }
}

if (want('zoek')) {
  if (p.inVehicle) p.exitVehicle(map, w);
  PM.openPauseMenu('spel');
  await sleep(1200);
  await tik('/', 'Slash', 700);
  const inp = document.querySelector('#pause-menu [data-find-input]');
  info.push('zoekveld ' + !!inp + ' placeholder "' + (inp ? inp.placeholder : '') + '"');
  if (inp) {
    for (const q of ['padel', 'mini', 'taxi', 'vis']) {
      inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(350);
      const hits = [...document.querySelectorAll('#pause-menu .pm-find-r')].map((b) => b.innerText.replace(/\s+/g, ' ').trim());
      info.push('zoek "' + q + '": ' + JSON.stringify(hits));
      if (hits.some((h) => /Activiteit|Opdracht/i.test(h))) break;
    }
    await cap('zoek-treffers', 600);
    const raak = [...document.querySelectorAll('#pause-menu .pm-find-r')].find((b) => /Activiteit|Opdracht/i.test(b.innerText));
    if (raak) {
      const naam = raak.querySelector('.pm-find-t').textContent;
      raak.click(); await sleep(900);
      const cur = [...document.querySelectorAll('#pause-menu [data-todo][aria-current="true"]')].find((b) => b.getClientRects().length);
      info.push('gekozen "' + naam + '": rij gekozen en zichtbaar "' + (cur ? cur.querySelector('.one').textContent : '') + '" focus op rij ' + !!(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.todo));
      await cap('zoek-gekozen', 500);
    } else info.push('geen treffer met een activiteit of opdracht');
  }
  PM.closePauseMenu();
}
clearInterval(skipper);
return JSON.stringify(info, null, 1);
