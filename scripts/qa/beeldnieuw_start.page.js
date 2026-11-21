// Page half voor de beeldronde "nieuw" (21-11): startkeuze, eenmalig naamscherm en laadscherm in het echte spel.
// Draai met GDE_MENU_TEST=1 en GDE_STARTKEUZE=vraag (het script krijgt het hoofdmenu zelf). Wijzigt geen spelcode.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const W = window.__mf || { size: '1920x1080' }; const B = W.size.split('x')[0];
const cap = async (n) => { await sleep(900); console.log('[capture] ' + n + '-' + B); await sleep(1200); };
const log = [];
let stap = 'menu', laadFoto = 0, naamKlaar = false; const t0 = Date.now();
for (let i = 0; i < 900; i++) {
  const ss = document.getElementById('start-screen');
  const naam = document.querySelector('#online-start .os-naam');
  const keuze = document.querySelector('.sk-keuze');
  if (naam && !naamKlaar) {
    naamKlaar = true; log.push('naamscherm na ' + (Date.now() - t0));
    await cap('02-naamscherm');
    naam.value = 'Wiebe'; naam.dispatchEvent(new Event('input', { bubbles: true }));
    await cap('03-naamscherm-ingevuld');
    const vink = document.querySelector('#online-start .os-consent-vink, #online-start .coop-consent-vink');
    if (vink) { vink.click(); await sleep(300); await cap('03b-naamscherm-akkoord'); }
    const knop =document.querySelector('#online-start .os-doorgaan, #online-start button'); log.push('knop: ' + (knop && knop.textContent));
    if (knop) knop.click(); else key('Enter', 'Enter');
    await sleep(1500); continue;
  }
  if (keuze && stap !== 'keuze-klaar') {
    log.push('keuzekaart na ' + (Date.now() - t0));
    await cap('01-keuzekaart-hoe-wil-je-spelen'); stap = 'keuze-klaar';
    key('ArrowRight', 'ArrowRight'); await sleep(400);
    await cap('01b-keuzekaart-samen-gefocust');
    key('ArrowLeft', 'ArrowLeft'); await sleep(400);
    key('Enter', 'Enter'); await sleep(1500); continue;
  }
  const lo = document.querySelector('#loading:not([hidden]):not(.done), .ls.on:not(.out)');
  if (lo && stap === 'keuze-klaar' && laadFoto < 2 && !document.body.classList.contains('game-started')) {
    await cap('08-laadscherm-' + (++laadFoto)); await sleep(4000); continue;
  }
  if (document.body.classList.contains('game-started') && stap === 'keuze-klaar') break;
  if (ss && ss.classList.contains('visible') && stap === 'menu') { key('Enter', 'Enter'); await sleep(2500); continue; }
  await sleep(500);
}
log.push('stap ' + stap + ' started=' + document.body.classList.contains('game-started'));
log.push('body-kinderen: ' + [...document.body.children].map((e) => e.id || e.className).join(',').slice(0, 300));
return JSON.stringify(log);
