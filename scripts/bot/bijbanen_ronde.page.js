// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/bijbanen_ronde.page.js --out=<map> --slot` (2-12, ux-b).
// Per bijbaan van de eerste uren: de verhaalstap erheen springen (de poort van het verhaal), de baan starten, de markering volgen (het voertuig of de speler
// op de stip zetten) tot er een ronde klaar is of de baan afloopt, en dan kijken naar geld, voortgang, einde en herstart (opnieuw starten lukt).
// Geeft per baan een 'bijbaan-ronde'-gebeurtenis met geldwinst, rondes, einde en de laatste meldingen. Dit speelt de ronde niet zoals een mens (de bot
// rijdt niet zelf): het toetst de plumbing van start, markering, uitbetaling, voortgang en herstart. Schrijft niet naar echte opslag.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
const out = [];
const rec = (o) => { out.push(o); B.log('bijbaan-ronde', o); };
async function settle() {
  for (let i = 0; i < 400; i++) {
    const s = B.status();
    if (s.blocking.pauseMenu) await B.press('escape');
    else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(2300); B.up(' '); await sleep(500); }
    else if (!s.blocking.talk && !s.blocking.respawn && !s.blocking.loading && !s.blocking.paused) { if (i > 5) return true; }
    await sleep(250);
  }
  return false;
}
await settle();
const SJ = window.__debug && window.__debug.sidejobs;
const mover = () => player.inVehicle || player;
const teleport = (x, y) => { const a = mover(); a.x = x; a.y = y; if ('vx' in a) { a.vx = 0; a.vy = 0; } if ('speed' in a) a.speed = 0; };
// [baan, verhaalstap die hem opent]
const JOBS = [['verhuizing', 'h1x-bakkierit'], ['bezorger', 'h1x-kopieer'], ['fietsdepot', 'h2x-slalom'], ['taxi', 'h2x-proefrit'], ['fietssoep', 'h3x-soepronde'], ['vismarktkoerier', 'h3x-viskist'],
  ['krantenwijk', 'h3x-krantenwijk'], ['studiestaat', 'h3x-studiebalie'], ['kamerkoning', 'h3x-kamerdienst'], ['energielabel', 'h3x-labelwerk'], ['marktkraam', 'h4y-kraam'], ['melkrit', 'h4y-melk'], ['boerderij', 'h4x-melkwerk']];
for (const [id, stap] of JOBS) {
  const r = { id, stap };
  try {
    if (window.__story && window.__story.jump) { try { window.__story.jump(stap); } catch (e) { r.jumpFout = String(e).slice(0, 80); } }
    await sleep(1500); await settle();
    world.wanted = 0;
    const spot = SJ.spots().find((s) => s.job && s.job.id === id);
    if (!spot) { r.fout = 'geen startplek'; rec(r); continue; }
    for (let i = 0; i < 8; i++) { teleport(spot.x + 2, spot.y + 2); await sleep(900); }
    await settle();
    const geld0 = world.money;
    const ok = SJ.start(id);
    await sleep(2500);
    r.gestart = !!(ok && SJ.ctx());
    r.hint = (B.status().hud && B.status().hud.messages || []).slice(-3).join(' | ').slice(0, 220);
    if (!r.gestart) { rec(r); continue; }
    const c0 = SJ.ctx();
    r.voertuig = !!c0.vehicle;
    r.markering = !!(world.sideJob && world.sideJob.marker);
    r.voortgangTekst = String((world.sideJob && world.sideJob.progress) || '').slice(0, 60);
    const prog = () => JSON.stringify(SJ.progress()[id] || {});
    r.voortgangVoor = prog();
    // een ronde afronden via de gedeelde uitbetaling van het spel (de baanmodule zelf speelt de bot niet)
    c0.complete({ base: 20, tip: 2, flawless: true, text: 'test' });
    await sleep(1500);
    r.geldWinst = Math.round((world.money - geld0) * 100) / 100;
    r.voortgang = prog();
    r.einde = JSON.stringify(SJ.last() || {}).slice(0, 160);
    // falen: de dienst eindigt met een reden en de streak gaat weg
    if (SJ.ctx()) { SJ.ctx().fail('test: mislukt'); await sleep(1200); }
    r.naFalen = JSON.stringify(SJ.last() || {}).slice(0, 160);
    r.nogActief = !!SJ.ctx();
    B.shot('ronde-' + id);
    if (SJ.ctx()) { SJ.quit(); await sleep(800); }
    // herstart: opnieuw starten moet lukken, ook na stoppen of falen
    world.wanted = 0; teleport(spot.x + 2, spot.y + 2); await sleep(1200);
    r.herstart = !!(SJ.start(id) && (await sleep(1500), SJ.ctx()));
    if (SJ.ctx()) { SJ.quit(); await sleep(600); }
  } catch (e) { r.fout = String(e).slice(0, 160); }
  rec(r);
}
return JSON.stringify({ result: 'KLAAR', out });
