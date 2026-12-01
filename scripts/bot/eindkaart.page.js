// Eindkaart van M01 (UX-ronde 01-12, #1445): start M01, win hem met de verhaal-ontwikkelaarsknop en lees de tekst van de kaart en wat de HUD daarna als doel zegt.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const out = {};
const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
B.world.devInvuln = true;
out.jump = window.__story.jump('M01');
await sleep(4000);
for (let i = 0; i < 40; i++) { const s = B.status(); if (s.blocking.cinematic || s.blocking.loading || s.blocking.talk) { B.down(' '); await sleep(700); B.up(' '); } else break; await sleep(300); }
out.tp = B.cheat && B.cheat.teleport ? B.cheat.teleport() : 'geen tp';
for (let i = 0; i < 120; i++) { const m = B.world.mission; if (m && m.phase === 'active') break; const st = B.status(); if (st.blocking.cinematic || st.blocking.talk || st.blocking.loading) { B.down(' '); await sleep(600); B.up(' '); } else { B.down('w'); await sleep(400); B.up('w'); } await sleep(300); }
out.fase = B.world.mission && B.world.mission.phase;
await sleep(1500);
out.cheat = B.cheat && B.cheat.win ? B.cheat.win() : 'geen win';
for (const s of [0.4, 1.2, 2.5, 4.5, 7]) { await sleep(s * 1000 - (out.t || 0)); out.t = s * 1000; out['t' + s] = { regel: txt('.bm-regel'), reden: txt('#cine-banner .cb-reason, .cine-banner-reason'), tekst: txt('.bm'), hud: txt('#hud .hud-mission-label') }; B.shot('eindkaart-' + s); }
return JSON.stringify({ result: 'KLAAR', reason: 'eindkaart', out });
