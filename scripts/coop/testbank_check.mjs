// De keuring van de overige testbank-suites (F3e, #1474, #1460): basis, net, kamer, lijst, verhaal, opening, uitelkaar, bestuur, meerijden,
// wedstrijd, figuren, ritreis, overdracht, langweg, alles en touch. Tot F3e stond die keuring inline in testbank.mjs: niet te testen, met een
// paar controles die nooit konden falen (`|| true`) en stappen die bij een mislukte stap alleen een notitie gaven ("niet beoordeeld").
// Nu: één pure functie per suite, zoals samen_check.mjs en boeren_check.mjs. Geen Electron, geen netwerk, geen bestanden.
//   E   = { host: [event], gast: [event], gast2: [event], gast3: [event] } (de regels van events.jsonl)
//   ctx = wat de testbank verder weet (zie testbankContext hieronder): de uitslag per venster, de route, de headless gasten, de nep-tracker.
// Elke functie geeft { fouten: [tekst], notities: [tekst] }. Een stap die niet gebeurde is een fout, geen notitie.
// De testbank (scripts/coop/testbank.mjs) roept keurTestbank aan; test: scripts/coop/testbank_check_test.mjs.
import { keurBezitStap } from './bezitstap_check.mjs';
import { VERBODEN_AFSTAND } from './afstand_teksten.mjs';

const of = (lijst, type) => (Array.isArray(lijst) ? lijst : []).filter((e) => e && e.type === type);
const last = (a) => (a && a.length ? a[a.length - 1] : {});
const J = (x) => JSON.stringify(x === undefined ? null : x);
function rapport() {
  const r = { fouten: [], notities: [] };
  r.check = (c, msg) => { if (!c) r.fouten.push(msg); };
  r.note = (msg) => { r.notities.push(msg); };
  return r;
}
const klaar = (r) => ({ fouten: r.fouten, notities: r.notities });
const samples = (E, n) => of(E[n], 'sample');
const phase = (E, n, ph) => samples(E, n).filter((s) => s.ph === ph);
// Het laatste sample waarin de sessie nog liep: na stopHost is roster/partners leeg.
const levend = (E, n) => { const alle = samples(E, n).filter((s) => s.role && s.roster && s.roster.length); return alle[alle.length - 1] || last(samples(E, n)); };
const evVan = (m, k) => ((m && m.events) || []).filter((b) => b && b.k === k);
// Speelklok: het verschil in uren tussen de laatste sample van g (nog in de sessie) en de host (of ref) op dezelfde wandklok.
function klokVerschil(E, g, ref = 'host') {
  const h = samples(E, ref).filter((s) => Number.isFinite(s.uur)), q = samples(E, g).filter((s) => Number.isFinite(s.uur) && s.slot >= 0 && (s.status === 'ok' || s.status === 'lag'));
  if (!h.length || !q.length) return null;
  const l = last(q), hh = h.reduce((b, x) => (Math.abs(x.wall - l.wall) < Math.abs(b.wall - l.wall) ? x : b), h[0]);
  return Math.abs(((l.uur - hh.uur + 36) % 24) - 12);
}

// Wat de testbank uit zijn eigen toestand meegeeft. Alles hier is data (geen sockets of processen), zodat de keuring puur blijft.
// mocks: de headless gasten als { slot, status, samples, events, statussen, resync, transport, sim, bot }.
export function mockSamenvatting(m) {
  if (!m) return null;
  return {
    slot: m.session ? m.session.slot : null, status: m.session ? m.session.status : null,
    samples: (m.log && m.log.samples) || [], events: ((m.log && m.log.events) || []).map(([, b]) => b), statussen: ((m.log && m.log.status) || []).map((q) => q[1]),
    resync: (m.log && m.log.resync) || 0, transport: m.transport ? { recv: m.transport.recv, droppedIn: m.transport.droppedIn, dropped: m.transport.dropped, bytesIn: m.transport.bytesIn, bytesOut: m.transport.bytesOut } : {},
    sim: m.sim ? { ...m.sim } : {}, bot: m.bot || null,
  };
}
export function testbankContext(o = {}) {
  return {
    suite: o.suite || 'basis', route: o.route || 'direct', publiek: !!o.publiek, menu: !!o.menu, gasten: o.gasten | 0, expect: o.expect | 0,
    namen: o.namen || ['host', 'gast'], tweede: o.tweede || 'gast', res: o.res || [], gastCode: o.gastCode || '',
    tracker: o.tracker || null, mqtt: o.mqtt || null, mocks: (o.mocks || []).filter(Boolean), mockLaat: o.mockLaat || null, draaiboek: o.draaiboek || [],
    hostSave: !!o.hostSave, hoofdmenu: !!o.hoofdmenu, skip: !!o.skip, duurS: Number.isFinite(o.duurS) ? o.duurS : 0,
  };
}

// ---------------------------------------------------------------- alleen de host in Electron (headless gasten)
export function keurMockAlgemeen(E, ctx) {
  const r = rapport(), H = E.host || [];
  const res0 = ctx.res[0] || {};
  r.check(res0.result === 'KLAAR', `host: ${res0.result} ${res0.reason || ''}`);
  for (const [f, v] of Object.entries(res0.fasen || {})) r.check(v === 'ok', `host: fase ${f} ${v}`);
  const hs0 = of(H, 'sample');
  r.check(hs0.length >= 10, `host: genoeg samples (${hs0.length})`);
  r.check(!hs0.some((x) => x.desync), 'host: desync gemeld');
  r.check(ctx.mocks.length > 0, 'geen enkele headless gast verbonden');
  for (const [i, m] of ctx.mocks.entries()) {
    const kinds = {}; const labels = new Set();
    for (const b of m.events) { kinds[b.k] = (kinds[b.k] || 0) + 1; if (b.k === 'missie' && b.actief) labels.add(b.label + ' | ' + (b.stap || '')); }
    const dist = m.samples.map((q) => { const t0 = (q.players || []).find((p) => p.slot === 0), i0 = (q.players || []).find((p) => p.slot === m.slot); return t0 && i0 ? Math.hypot(t0.x - i0.x, t0.y - i0.y) : null; }).filter((x) => x != null).sort((a, b) => a - b);
    const med = dist.length ? dist[Math.floor(dist.length / 2)] : null;
    r.note(`mockgast ${i + 1}: ${m.samples.length} samples, berichten ${J(kinds)}, ${labels.size} opdracht/stap-meldingen, afstand tot Tammo mediaan ${med == null ? '?' : med.toFixed(1)} m, statussen ${[...new Set(m.statussen)].join('/')}, hersyncs ${m.resync}`);
    r.check(m.samples.length >= 20, `mockgast ${i + 1}: te weinig samples`);
    r.check(kinds.klok && kinds.hash, `mockgast ${i + 1}: geen klok- en hashberichten`);
    if (ctx.suite === 'verhaal') {
      r.check(labels.size >= 3, `mockgast ${i + 1}: te weinig opdrachtmeldingen van de host (${labels.size})`);
      if (i === 0) r.check(med != null && med < 30, `mockgast ${i + 1}: loopt niet mee met Tammo (mediaan ${med == null ? '?' : med.toFixed(0)} m)`); // plek 2 en hoger rijden mee of worden bij de groep gezet (#372)
      r.check((kinds.weer || 0) >= 2, `mockgast ${i + 1}: geen weerberichten van de host (#364)`);
      r.check((kinds.beloning || 0) >= 1 && (kinds.uitslag || 0) >= 1, `mockgast ${i + 1}: geen beloning of uitslag na een geslaagde opdracht (#365, #371): ${kinds.beloning || 0}/${kinds.uitslag || 0}`);
      const dur = Math.max(1, ctx.duurS);
      r.note(`mockgast ${i + 1}: ontvangt ${((m.transport.bytesIn || 0) / 1024 / dur).toFixed(1)} kB/s en stuurt ${((m.transport.bytesOut || 0) / 1024 / dur).toFixed(2)} kB/s`);
      if (m.resync > 3) r.note(`mockgast ${i + 1} vroeg ${m.resync} hersyncs`);
    }
  }
  return klaar(r);
}

export function keurMockNet(E, ctx) { // de host in Electron, drie headless gasten
  const r = rapport(), H = E.host || [];
  r.note('draaiboek: ' + ctx.draaiboek.join('; '));
  const [A, B] = ctx.mocks; const ms = [...ctx.mocks, ctx.mockLaat].filter(Boolean);
  const uh = of(H, 'uitval-host')[0], uhn = of(H, 'uitval-host-na')[0];
  r.check(uh && uh.hold && uh.uiPaused && uh.paused && uh.roster.some((x) => x[0] === 1 && x[1] === 'lost'), 'uitval: de host toont geen pauzescherm of Tessa staat niet als weggevallen: ' + J(uh));
  r.check(uhn && !uhn.hold && !uhn.uiPaused && uhn.roster.some((x) => x[0] === 1 && x[1] === 'ok'), 'uitval: na het herstel loopt het spel niet door: ' + J(uhn));
  r.check(A && A.slot === 1, 'gast A (Tessa) kreeg plek ' + (A && A.slot));
  r.check(A && evVan(A, 'beloning').some((b) => b.geld === 250), 'betalen: gast A kreeg de beloning niet');
  r.check(!B || !evVan(B, 'beloning').some((b) => b.geld === 250), 'betalen: gast B kreeg de beloning van gast A'); // F3e: was `|| true`
  const ri = of(H, 'rit-in')[0], rp = of(H, 'rit-passagier')[0], rg = of(H, 'rit-gereden')[0], ru = of(H, 'rit-uit')[0], rs = of(H, 'rit-spawn')[0];
  r.check(ri && ri.ingestapt, 'rit: de host kon niet instappen: ' + J({ rs, ri }));
  r.check(rp && rp.tessa, 'rit: Tessa stapt niet als passagier mee: ' + J(rp));
  r.check(rg && rg.m > 2, 'rit: de host reed niet: ' + J(rg));
  r.check(ru && !ru.host && !ru.tessa, 'rit: na het uitstappen zitten ze nog in het voertuig: ' + J(ru));
  const dist = (A ? A.samples : []).map((q) => { const t = (q.players || []).find((p) => p.slot === 0), i = (q.players || []).find((p) => p.slot === 1); return t && i && q.t > 0 ? Math.hypot(t.x - i.x, t.y - i.y) : null; }).filter((x) => x != null);
  r.note(`Tessa (A) afstand tot Tammo: min ${dist.length ? Math.min(...dist).toFixed(1) : '?'} m, laatste ${dist.length ? dist[dist.length - 1].toFixed(1) : '?'} m over ${dist.length} samples`);
  r.check(ms.every((m) => evVan(m, 'scene').some((b) => b.filmpje === true) || m === ctx.mockLaat), 'filmpje: niet elke gast kreeg het scène-bericht van het filmpje');
  const fh = of(H, 'filmpje')[0]; r.check(fh && fh.ok === true, 'filmpje: de host kon geen filmpje starten: ' + J(fh));
  for (const [i, m] of ctx.mocks.entries()) r.check(i === 1 || evVan(m, 'weg').length >= 1 || m.status === 'verbroken' || m.statussen.includes('verbroken'), `stop: gast ${i + 1} hoorde het vertrek van de host niet (statussen ${[...new Set(m.statussen)].join('/')})`);
  r.check(!!ctx.mockLaat && ctx.mockLaat.slot === 2, 'late gast kreeg plek ' + (ctx.mockLaat && ctx.mockLaat.slot) + ' (verwacht de vrijgekomen plek 2)');
  const dur = Math.max(1, ctx.duurS - 90);
  const kbIn = ctx.mocks.map((m) => (m.transport.bytesIn || 0) / 1024 / dur), kbOut = ctx.mocks.map((m) => (m.transport.bytesOut || 0) / 1024 / dur);
  r.note(`bandbreedte (grof, over de hele run): een gast ontvangt ${kbIn.map((k) => k.toFixed(1)).join('/')} kB/s en stuurt ${kbOut.map((k) => k.toFixed(1)).join('/')} kB/s; de host uploadt dus ongeveer ${kbIn.reduce((x, y) => x + y, 0).toFixed(1)} kB/s voor ${ctx.mocks.length} gasten`);
  return klaar(r);
}

export function keurFiguren(E, ctx) { // #366: de figuren van de 3e en 4e speler op de echte wereld
  const r = rapport(), H = E.host || [], e1 = (n) => of(H, n)[0], st = e1('figuren-start');
  r.check(st && st.slots && st.slots.length >= 2, 'figuren: de host heeft geen figuren voor plek 2 en 3: ' + J(st));
  for (const n of ['figuur-gebouw', 'figuur-water']) {
    const x = e1(n);
    if (!x) { r.check(false, `${n}: geen geschikte plek bij de host gevonden; de stap bewijst dan niets`); continue; } // F3e: was een notitie
    r.note(`${n}: ${J(x)}`);
    r.check(x.binnen === 0 && x.inWater === 0, `${n}: de figuur stond in een gebouw of in het water: ${J(x)}`);
    r.check(x.gelopen > 1, `${n}: de figuur bewoog niet (de test zegt dan niets): ${J(x)}`);
  }
  const wg = e1('figuur-weg'); r.note('figuur-weg: ' + J(wg));
  r.check(wg && !wg.geenStart && wg.maxD > 100, 'figuren: wegdwalen: de figuur kwam niet verder dan 100 m van de gastheer (geen vrij lopen): ' + J(wg));
  r.check(wg && wg.terugNa == null && wg.eind > 100, 'figuren: wegdwalen: de figuur is teruggezet, dat mag niet meer: ' + J(wg));
  const g2 = st && st.slots ? ctx.mocks.find((m) => m.slot === st.slots[0]) : null, meld = g2 ? evVan(g2, 'melding').map((b) => b.tekst).join(' | ') : '';
  r.check(!VERBODEN_AFSTAND.test(meld), 'figuren: de gast kreeg een melding over afstand of terugzetten: ' + meld);
  return klaar(r);
}

export function keurWedstrijd(E, ctx) { // #443: een race tegen elkaar, gezien vanaf de host met twee headless gasten
  const r = rapport(), H = E.host || [], e1 = (n) => of(H, n)[0];
  const ka = e1('wedhost-kassa'), ui = of(H, 'wedhost-uitnodiging'), stt = of(H, 'wedhost-start'), ein = of(H, 'wedhost-einde'), ul = e1('wedhost-uitslag'), rv = e1('wedhost-rematch-verzoek'), stp = e1('wedhost-stop'), gs = e1('wedhost-gestopt');
  const [A, B] = ctx.mocks, a = A && A.bot, b = B && B.bot;
  for (const [n, x] of [['kassa', ka], ['uitnodigingen', ui.map((u) => u.kaart)], ['start', stt], ['einde', ein], ['uitslag', ul], ['rematch', rv], ['stop', stp], ['gestopt', gs]]) r.note('wedhost-' + n + ': ' + J(x));
  r.note('gast A: ' + J(a && { uit: a.uit, start: a.start, eind: a.eind, beloning: a.beloning, snapshots: a.st, fasen: a.fasen }));
  r.note('gast B: ' + J(b && { uit: b.uit, start: b.start, eind: b.eind, beloning: b.beloning, snapshots: b.st, weg: b.weg }));
  r.check(ka && ka.gasten === 2 && ka.afstand < 60, 'wedstrijd: de gasten stonden niet bij de kassa: ' + J(ka));
  r.check(ui.length === 2 && ui[0].wed && /uitnodiging/i.test(ui[0].kaart), 'wedstrijd: de host zag de uitnodiging niet: ' + J(ui[0]));
  r.check(a && b && a.uit === 2 && b.uit === 2, 'wedstrijd: elke gast hoort twee keer Meedoen? te krijgen: ' + J([a && a.uit, b && b.uit]));
  r.check(stt.length === 2 && stt[0].karts.length === 4 && stt[0].karts[0] === 'Tammo' && stt[0].karts.includes('Tessa') && stt[0].companionVast, 'wedstrijd: de race begon niet met host en gasten: ' + J(stt[0]));
  r.check(a && b && a.start[0] && a.start[0].length === 3 && b.start[0] && b.start[0].length === 3, 'wedstrijd: de start bij de gasten klopt niet (drie mensen): ' + J([a && a.start, b && b.start]));
  const e1h = ein[0];
  r.check(e1h && e1h.duur > 60 && e1h.duur < 200 && e1h.fasen.map((f) => f[0]).join().startsWith('grid,race') && !e1h.online && !e1h.camera, 'wedstrijd: race 1 liep niet goed: ' + J(e1h));
  r.check(e1h && e1h.bord.some((x) => /Ronde/.test(x) && /Plaats/.test(x) && /Tijd/.test(x)) && e1h.gast.length === 4, 'wedstrijd: het bord of de stand van de karts ontbreekt: ' + J(e1h && { bord: e1h.bord, gast: e1h.gast }));
  r.check(e1h && e1h.gast.filter((k) => k[1] > 100).length >= 3, 'wedstrijd: na 45 s waren de gasten niet verder gekomen: ' + J(e1h && e1h.gast));
  r.check(ul && /uitslag/i.test(ul.kaart) && /Tammo/.test(ul.kaart) && ul.rijen && ul.rijen.length === 4 && ul.lichamenVrij, 'wedstrijd: de uitslag klopt niet: ' + J(ul));
  r.check(ul && ul.jij && ul.jij.fin && ul.geldErbij > 0, 'wedstrijd: wie het spel opende kreeg geen beloning voor zijn plek: ' + J(ul && { jij: ul.jij, geld: ul.geldErbij }));
  r.check(a && a.eind.length >= 1 && a.eind[0].jij && a.eind[0].rijen === 4 && a.beloning.length >= 1 && a.beloning[0].vak === 'race', 'wedstrijd: gast A kreeg geen uitslag of beloning: ' + J(a && { eind: a.eind, beloning: a.beloning }));
  r.check(a && a.eind[0] && a.eind[0].jij && a.beloning[0] && (a.eind[0].jij.fin ? a.beloning[0].geld === a.eind[0].jij.geld : true), 'wedstrijd: de beloning van gast A is niet het bedrag van zijn plek: ' + J(a && [a.eind[0], a.beloning[0]]));
  r.check(b && b.wegN >= 1 && !b.eind.some((x) => !x.gestopt) && b.beloning.length === 0, 'wedstrijd: gast B (gestopt halverwege) kreeg een uitslag of beloning, of stopte niet: ' + J(b && { wegN: b.wegN, eind: b.eind, beloning: b.beloning }));
  r.check(ul && ul.rijen && ul.rijen.some((x) => x.weg), 'wedstrijd: de uitslag toont de speler die wegviel niet als weggevallen: ' + J(ul && ul.rijen));
  r.check(a && a.st > 700, 'wedstrijd: gast A kreeg te weinig momentopnamen: ' + (a && a.st));
  r.check(rv && rv.willen && rv.willen.includes('1'), 'wedstrijd: het verzoek om een rematch kwam niet bij de host aan: ' + J(rv));
  r.check(stp && gs && !gs.online && gs.vrij && !gs.camera, 'wedstrijd: stoppen in de rematch liet de host niet vrij: ' + J([stp, gs]));
  r.check(a && a.eind.length >= 2 && a.eind[1].gestopt && a.beloning.length === 1, 'wedstrijd: stopt de host dan krijgt niemand een beloning, gast A hoort dat: ' + J(a && { eind: a.eind, beloning: a.beloning }));
  return klaar(r);
}

export function keurBestuur(E, ctx) { // #434: een gast bestuurt een voertuig van de host; politie en gezocht-niveau per speler
  const r = rapport(), H = E.host || [], e1 = (n) => of(H, n)[0], st = e1('bestuur-start'), sam = of(H, 'bestuur-sample'), eind = e1('bestuur-eind');
  r.note('bestuur-start: ' + J(st)); for (const n of ['bestuur-instap', 'bestuur-rijdt', 'bestuur-gezocht', 'bestuur-politie', 'bestuur-gepakt', 'bestuur-na-gepakt']) for (const e of of(H, n)) r.note(n + ': ' + J(e));
  r.note('bestuur-eind: ' + J(eind)); r.note('bots: ' + J(ctx.mocks.map((m) => m.bot && { reed: m.bot.reed, gepakt: m.bot.gepakt, ingestapt: m.bot.ingestapt, e: m.bot.tel })));
  r.check(st && st.gasten && st.gasten.length >= 2 && st.remote, 'bestuur: de host heeft geen twee gasten: ' + J(st));
  r.check(sam.length > 0, 'bestuur: de host logde geen enkele meting'); // F3e: zonder metingen slaagde "elke meting" altijd
  for (const slot of [1, 2]) r.check(sam.some((e) => e.rij[slot] && e.rij[slot].b === slot && e.rij[slot].drv === 'player' && e.rij[slot].inV && e.rij[slot].bt), 'bestuur: plek ' + slot + ' werd nooit bestuurder van zijn auto');
  r.check(sam.some((e) => e.rij[1] && e.rij[1].b === 1 && Math.abs(e.rij[1].sp) > 5) || of(H, 'bestuur-rijdt').some((e) => e.rij[1] && Math.abs(e.rij[1].sp) > 5), 'bestuur: de auto van plek 1 reed nooit sneller dan 5 m/s (de invoer van de gast kwam niet aan)');
  r.check(sam.some((e) => e.rij[1] && e.rij[1].b === 1 && e.zitters >= 1), 'bestuur: de host tekent de bestuurder niet in de auto (coopzitten3d)');
  r.check(sam.every((e) => !e.hostIn), 'bestuur: de host zat zelf in een voertuig');
  r.check(eind && eind.heli && !eind.heli.driver && eind.heli.b == null, 'bestuur: een helikopter kreeg een bestuurder: ' + J(eind && eind.heli));
  r.check(sam.some((e) => (e.coopWanted[1] | 0) > 0), 'bestuur: de gast kreeg geen gezocht-niveau na een aanrijding met getuige');
  r.check(sam.every((e) => e.wanted === (eind ? eind.hostWanted0 : 0)), 'bestuur: het niveau van de host veranderde door een misdaad van de gast');
  r.check(sam.some((e) => (e.doel === 1 || e.doel === 2) && e.cops > 0), 'bestuur: de politie kwam niet op een gast af (doelwit 1 of 2)');
  r.check(sam.some((e) => e.copMin != null && e.copMin < 25 && ((e.coopWanted[1] | 0) > 0 || (e.coopWanted[2] | 0) > 0)), 'bestuur: geen politieauto kwam bij de auto van de gast: ' + J(sam.map((e) => e.copMin)));
  const gp = of(H, 'bestuur-gepakt'), mgp = ctx.mocks[0] && ctx.mocks[0].events.some((e) => e && e.k === 'gepakt');
  if (!gp.length) r.note('bestuur: NIET BEWEZEN: de gast is in de tijd niet gepakt (de politie kwam niet dicht genoeg of te laat)'); else r.check(mgp, 'bestuur: gepakt kwam niet bij de gast aan');
  return klaar(r);
}

export function keurMeerijden(E, ctx) { // #525: een gast stapt in bij de auto van de gastheer, rijdt en stapt naast de deur weer uit
  const r = rapport(), H = E.host || [], e1 = (n) => of(H, n)[0], st = e1('meerijden-auto'), inE = e1('meerijden-in'), uitE = e1('meerijden-uit'), eind = e1('meerijden-eind'), sam = of(H, 'meerijden-sample');
  const b = ctx.mocks[0] && ctx.mocks[0].bot;
  for (const [n, x] of [['auto', st], ['in', inE], ['uit', uitE], ['eind', eind]]) r.note('meerijden-' + n + ': ' + J(x));
  r.note('gast: ' + J(b && { fase: b.fase, in: b.inOp, uit: b.uitOp, e: b.tel, nan: b.nan, klaar: b.klaar }));
  r.check(!!st, 'meerijden: de gastheer zette geen auto naast de gast: ' + J(st));
  r.check(b && b.inOp, 'meerijden: de gast stapte niet in (E bij de auto deed niets)');
  r.check(inE && inE.regel && inE.inVeh && inE.bestuurt && inE.drv === 'player' && inE.b === 1, 'meerijden: de gast is geen bestuurder van de auto geworden: ' + J(inE));
  r.check(b && b.uitOp, 'meerijden: de gast stapte niet uit (E bij stilstand deed niets)');
  r.check(uitE && !uitE.inVeh && !uitE.bestuurt && !uitE.voertuig && uitE.rijders.length === 0, 'meerijden: na het uitstappen zit hij er nog in of staat de rijdersregel nog: ' + J(uitE));
  r.check(eind && eind.rijders.length === 0 && !eind.regel, 'meerijden: de rijdersregel bleef staan: ' + J(eind));
  r.check(uitE && uitE.drv === null && uitE.b === null, 'meerijden: de auto bleef aan de gast hangen: ' + J(uitE));
  r.check(uitE && uitE.deurAfstand < 1, 'meerijden: de gast staat niet naast de deur van zijn stoel maar ' + (uitE && uitE.deurAfstand) + ' m ervan: ' + J(uitE));
  r.check(uitE && uitE.uitAfstand > uitE.halfWid, 'meerijden: de gast staat in de auto in plaats van ernaast: ' + J(uitE));
  r.check(eind && eind.gz === eind.z, 'meerijden: de gast staat niet op de hoogte van de auto: ' + J({ gz: eind && eind.gz, z: eind && eind.z }));
  r.check(sam.length > 0, 'meerijden: de gastheer logde geen enkele meting'); // F3e: zonder metingen was "geen NaN" altijd waar
  const nan = sam.filter((m) => m.nan && m.nan.length);
  r.check(nan.length === 0, 'meerijden: een positie was geen getal: ' + J(nan[0] && nan[0].nan));
  r.check(!b || b.nan === 0, 'meerijden: de gast zag zijn eigen positie als geen getal (' + (b && b.nan) + ' keer)');
  r.check(eind && eind.gereden > 2, 'meerijden: de auto reed niet met de invoer van de gast: ' + (eind && eind.gereden) + ' m');
  r.check(sam.some((m) => m.regel && m.snelheid > 2), 'meerijden: de gastheer zag de auto nooit rijden');
  r.check(!of(H, 'jserror').length, 'meerijden: de gastheer meldde een jserror: ' + J(of(H, 'jserror')[0]));
  return klaar(r);
}

export function keurMeerijdenGast(E, ctx) { // #1560: gast 1 bestuurt, gast 2 rijdt mee in zijn auto en stapt weer uit
  const r = rapport(), H = E.host || [], mee = of(H, 'meerijdengast-mee')[0], uit = of(H, 'meerijdengast-uit')[0], eind = of(H, 'meerijdengast-eind')[0], sam = of(H, 'meerijdengast-sample');
  r.note('mee: ' + J(mee)); r.note('uit: ' + J(uit)); r.note('eind: ' + J(eind));
  r.check(!of(H, 'meerijdengast-geen-gasten').length, 'meerijdengast: de host had geen twee gasten als figuur');
  r.check(mee && mee.g1.bestuurt && mee.g2.inVeh && !mee.g2.bestuurt && mee.bestuurder === 1, 'meerijdengast: gast 2 zat niet mee in de auto van gast 1: ' + J(mee));
  r.check(mee && mee.g2.stoel >= 1 && mee.g2.stoel !== mee.g1.stoel, 'meerijdengast: gast 2 heeft geen eigen stoel: ' + J(mee));
  r.check(eind && eind.afstandMax < 3, 'meerijdengast: gast 2 zat niet echt in de auto (afstand tot de auto ' + (eind && eind.afstandMax) + ' m)');
  r.check(uit && !uit.g2.inVeh && uit.g1.bestuurt, 'meerijdengast: gast 2 stapte niet uit terwijl gast 1 bleef zitten: ' + J(uit));
  r.check(eind && eind.nanSamples === 0 && sam.length > 0, 'meerijdengast: een positie was geen getal of er waren geen metingen');
  r.check(sam.some((m) => m.snelheid > 2 && m.g2.inVeh), 'meerijdengast: de auto reed nooit met een meerijder');
  r.check(eind && eind.rijders.length === 0, 'meerijdengast: de rijdersregel bleef staan: ' + J(eind && eind.rijders));
  r.check(!of(H, 'jserror').length, 'meerijdengast: de gastheer meldde een jserror: ' + J(of(H, 'jserror')[0]));
  const b = ctx.mocks.map((m) => m.bot);
  r.check(b[0] && b[0].klaar && b[1] && b[1].klaar, 'meerijdengast: de bots haalden hun stappen niet: ' + J(b.map((x) => x && { fase: x.fase, e: x.tel })));
  return klaar(r);
}

export function keurUitelkaar(E, ctx) { // #429: spelers mogen uit elkaar: de wereld rond elke groep is levend
  const r = rapport(), H = E.host || [], e1 = (n) => of(H, n)[0];
  const st = e1('uitelkaar-start'), a = e1('uitelkaar-a'), b = e1('uitelkaar-b'), m = e1('uitelkaar-meet'), basis = e1('uitelkaar-basis'), lst = e1('uitelkaar-last'), na = e1('uitelkaar-na');
  r.check(st && st.slots && st.slots.length >= 2, 'uitelkaar: de host heeft geen figuren voor plek 2 en 3: ' + J(st));
  for (const [n, x] of [['a', a], ['b', b], ['meet', m], ['basis', basis], ['last', lst], ['na', na], ['bijgroep', e1('uitelkaar-bijgroep')], ['uit', e1('uitelkaar-uit')]]) r.note(`uitelkaar-${n}: ${J(x)}`);
  for (const e of of(H, 'uitelkaar-sample')) r.note('uitelkaar-sample: ' + J(e));
  for (const e of [...of(H, 'uitelkaar-dbg'), ...of(H, 'uitelkaar-dbg-verkeer')]) r.note('uitelkaar-dbg: ' + J(e));
  r.check(a && a.gezet && b && b.gezet, 'uitelkaar: geen droge plek gevonden: ' + J([a, b]));
  r.check(b && b.geladenNa != null, 'uitelkaar: de wereld rond de tweede groep (Delfzijl) werd niet geladen: ' + J(b));
  r.check(m && !m.teruggezet, 'uitelkaar: een speler werd bij de groep gezet terwijl hij los mocht lopen: ' + J(m));
  r.check(m && m.fociN === 3, 'uitelkaar: verwacht drie foci (gastheer en twee groepen): ' + (m && m.fociN));
  r.check(m && m.minA >= 1 && m.minB >= 1, 'uitelkaar: rond een speler is in 20 s nooit verkeer of een voetganger gezien (de wereld is niet levend): ' + J(m));
  r.check(m && m.snapshotRondA >= 1 && m.snapshotRondB >= 1, 'uitelkaar: het snapshot bevat niets rond een van de spelers: ' + J(m));
  const bt = e1('uitelkaar-bijgroep'); r.check(bt && bt.gelukt && bt.afstand < 4, 'uitelkaar: B zette de speler niet bij de groep: ' + J(bt));
  const ui = e1('uitelkaar-uit'); r.check(ui && ui.bTerugNa != null && ui.fociN === 1, 'uitelkaar: de extra foci verdwenen niet: ' + J(ui));
  r.check(!!(basis && lst), 'uitelkaar: geen beeldsnelheidsmeting (basis en met drie foci)'); // F3e: zonder meting was er geen controle
  if (basis && lst) { r.note(`beeldsnelheid host: ${basis.fps} zonder, ${lst.fps} met drie foci, ${na && na.fps} na; heap ${basis.heapMB} MB, ${lst.heapMB} MB, ${na && na.heapMB} MB; tegels ${basis.tegels}, ${lst.tegels}, ${na && na.tegels}`); r.check(lst.fps > basis.fps * 0.5, 'uitelkaar: de beeldsnelheid viel in elkaar: ' + J([basis.fps, lst.fps])); }
  return klaar(r);
}

export function keurVerhaalHost(E) { // de spelbot speelt M01 t/m M08 als host
  const r = rapport(), H = E.host || [];
  const steps = of(H, 'step').filter((e) => e.event === 'begin').map((e) => e.id), ends = of(H, 'step').filter((e) => e.event === 'end').map((e) => e.id);
  r.note('verhaalstappen van de host: ' + steps.join(' → '));
  r.check(steps.includes('M08') || steps.includes('T1') || ends.includes('M08') || ends.includes('M07'), 'verhaal: de host haalde M08 niet: ' + steps.join(','));
  r.note('missies: ' + of(H, 'mission').map((e) => `${e.event}:${e.id}`).join(' '));
  r.note('cheats nodig: ' + (of(H, 'cheat').map((e) => `${e.rung}@${e.step}`).join(' ') || 'geen'));
  return klaar(r);
}

// De suites met alleen de host in Electron (gasten = 0): algemeen, plus per suite.
const MOCK_SUITES = { net: keurMockNet, figuren: keurFiguren, wedstrijd: keurWedstrijd, bestuur: keurBestuur, meerijden: keurMeerijden, meerijdengast: keurMeerijdenGast, uitelkaar: keurUitelkaar, verhaal: keurVerhaalHost };
export function keurMockSuite(suite, E, ctx) {
  const delen = [keurMockAlgemeen(E, ctx)];
  if (MOCK_SUITES[suite]) delen.push(MOCK_SUITES[suite](E, ctx));
  return voegSamen(delen);
}

// ---------------------------------------------------------------- Electron-gasten: wat elke suite gemeen heeft (= de suite basis)
export function keurAlgemeen(E, ctx) {
  const r = rapport(), H = E.host || [], G = E.gast || [], NAMES = ctx.namen, EXPECT = ctx.expect;
  const res = ctx.res;
  if (ctx.suite !== 'overname') r.check((res[0] || {}).result === 'KLAAR', `host: ${(res[0] || {}).result} ${(res[0] || {}).reason || ''}`); // bij 'overname' is de host met opzet gedood
  for (const [i, n] of NAMES.entries()) if (i > 0) r.check((res[i] || {}).result === 'KLAAR', `${n}: ${(res[i] || {}).result} ${(res[i] || {}).reason || ''}`);
  for (const n of NAMES) if (!(ctx.suite === 'overname' && n === 'host')) for (const [f, v] of Object.entries((res[NAMES.indexOf(n)] || {}).fasen || {})) r.check(v === 'ok', `${n}: fase ${f} ${v}`);
  // toestemming: voor "Akkoord" is er niets verstuurd; daarna alleen wat de route nodig heeft
  // Het hoofdmenu (Serverbrowser, #1709) heeft geen eigen toestemmingsscherm meer vóór de verbinding: de naamkaart met akkoord komt vooraf (events 'naamkaart'); de tracker-controle hieronder blijft gelden.
  const cons = of(H, 'toestemming')[0];
  if (ctx.hoofdmenu) r.check(!!of(H, 'naamkaart')[0], 'host: naamkaart met akkoord vóór het verbinden (hoofdmenu)');
  else r.check(cons && /IP-adres/.test(cons.tekst) && cons.knoppen.includes('akkoord'), 'host: toestemmingsscherm met uitleg over het IP-adres');
  for (const n of NAMES) {
    const c = of(E[n], 'toestemming')[0], w = of(E[n], 'toestemming-wacht')[0];
    if (!ctx.hoofdmenu) r.check(c && c.net.ws === 0 && c.net.rtc === 0 && c.net.fetch === 0, `${n}: vóór akkoord al netwerkverkeer: ${J(c && c.net)}`);
    if (!ctx.hoofdmenu) r.check(w && w.net.ws === 0 && w.net.rtc === 0 && w.net.fetch === 0, `${n}: wachtend op akkoord is er verkeer: ${J(w && w.net)}`);
    const v = of(E[n], 'verbonden')[0];
    if (ctx.route === 'direct') r.check(v && v.net.ws === 0 && v.net.rtc === 0 && v.net.fetch === 0, `${n}: de IP-route gebruikt de browser niet voor verkeer: ${J(v && v.net)}`);
    else r.check(v && v.net.rtc >= 1 && v.net.fetch === 0, `${n}: kamerroute zonder WebRTC of met fetch: ${J(v && v.net)}`);
  }
  if (ctx.route === 'kamer' && ctx.publiek) r.note('echte openbare brokers en STUN-servers gebruikt (--publiek); geen nep-tracker, dus geen controle van wat de brokers zagen');
  if (ctx.route === 'kamer' && !ctx.publiek) {
    const gezien = (ctx.tracker && ctx.tracker.gezien) || [], wire = gezien.join('\n');
    r.check(gezien.length > 0, 'de nep-tracker zag niets: de kamercode-route is niet gebruikt');
    r.check(!/(\d+\.\d+\.\d+\.\d+)/.test(wire.replace(/"interval"[^,]*/g, '')), 'de tracker zag een IP-adres in het bericht');
    if (ctx.gastCode) r.check(!wire.includes(ctx.gastCode.replace('-', '')), 'de tracker zag de kamercode');
    r.note(`nep-tracker: ${gezien.length} berichten, geen IP-adres, geen kamercode`);
    for (const x of (ctx.tracker && ctx.tracker.spoor) || []) r.note('tracker: ' + x);
  }
  if (ctx.mqtt) { // #983: wat de lijst-broker zag: de aankondiging van de host, nooit een IP-adres of de kamercode
    const lijst = ctx.mqtt.filter((g) => String(g.topic).startsWith('gde/lijst/'));
    r.check(lijst.some((g) => g.bytes > 0), 'de lijst: de host plaatste geen aankondiging');
    for (const g of lijst) { r.check(!/(\d+\.\d+\.\d+\.\d+)/.test(g.tekst), 'de lijst: een IP-adres in de aankondiging'); if (ctx.gastCode) r.check(!g.tekst.includes(ctx.gastCode.replace('-', '')), 'de lijst: de kamercode in de aankondiging'); }
    r.note(`nep-MQTT-broker: ${ctx.mqtt.length} berichten, ${lijst.length} lijstberichten, geen IP-adres, geen kamercode`);
  } else if (ctx.suite === 'lijst') r.check(false, 'de lijst: geen nep-MQTT-broker gezien (de lijstroute is niet gebruikt)'); // F3e
  if (ctx.menu) r.check(of(H, 'hoofdmenu').length && /samen/.test(of(H, 'hoofdmenu')[0].items) && of(G, 'hoofdmenu').length, 'het hoofdmenu heeft de ingang Samen spelen');
  r.check(of(H, 'verbonden').length && of(G, 'verbonden').length, 'beide kanten bereiken "Je speelt samen"');
  // lijst en rollen
  const hs = samples(E, 'host'), gs = samples(E, 'gast');
  r.check(hs.length >= 10 && gs.length >= 10, `genoeg samples (${hs.length}/${gs.length})`);
  const firstFull = (n) => samples(E, n).find((s) => s.roster && s.roster.length >= EXPECT);
  r.check(levend(E, 'host') && levend(E, 'host').me && levend(E, 'host').me.char === 'tammo', 'host speelt Tammo');
  // Twee kanten, twee verhalen (#455, #502): de gastheer ziet de gast als zijn eigen avatar; de gast is in zijn eigen beeld de hoofdpersoon
  // van zijn eigen verhaal. De computermetgezel van de gastheer blijft Tessa zolang er geen tweede mens is.
  const gMe = [...gs].reverse().find((q) => q.role === 'client' && q.me);
  r.check(gMe && !!gMe.me.char, `gast heeft een eigen personage (${gMe && gMe.me.char})`);
  // F3i: de laatste stand waarin de gastheer nog host was. Na een overdracht (suite overdracht) is hij zelf gast: dan is plek 0 de nieuwe host
  // en ziet hij geen andere medespeler meer op een plek > 0, terwijl dit gaat over hoe de gastheer zijn gast zag.
  // Sluiten de gasten één voor één aan (hoofdmenu), dan stopt de host soms vóór de laatste gast klaar is: neem dan de laatste stand mét een medespeler op plek 1.
  const hLevend = [...hs].reverse().find((q) => q.role === 'host' && q.roster && q.roster.some((x) => x[0] === 1)) || [...hs].reverse().find((q) => q.role === 'host' && q.roster && q.roster.length) || levend(E, 'host');
  const hRij = hLevend && (hLevend.roster || []).find((x) => x[0] === 1);
  r.check(!!hRij && !/^(tammo|anita)$/i.test(String(hRij[1] || '').trim()), `de gastheer ziet de gast als eigen figuur (${hRij && hRij[1]})`);
  const gZien = hLevend && hLevend.partners && hLevend.partners.find((p) => p[0] !== 0);
  r.check(!!gZien && !!String(gZien[1] || '').trim() && !/^(tammo|tessa|anita)$/i.test(String(gZien[1] || '').trim()), `de gastheer ziet de gast als zichzelf, niet als Tessa (${gZien && gZien[1]})`);
  r.check(hLevend && hLevend.companion && hLevend.companion.char === 'anita', `de computermetgezel blijft Tessa (${hLevend && hLevend.companion && hLevend.companion.char})`);
  r.check(gs.some((q) => q.role === 'client') && hs.some((q) => q.role === 'host'), 'rollen host/client');
  for (const n of NAMES) r.check(!!firstFull(n), `${n}: de spelerslijst bereikt ${EXPECT} spelers`); // F3e: de controle op de medespelers die erachter stond (`|| true`) is weg; de volgende doet het echt
  for (const n of NAMES) {
    const full = samples(E, n).filter((s) => s.partners && s.partners.length >= EXPECT - 1);
    r.check(full.length > 3, `${n}: ziet niet alle ${EXPECT - 1} medespelers (max ${Math.max(0, ...samples(E, n).map((s) => (s.partners || []).length))})`);
  }
  // waar de gast Tammo ziet, op dezelfde wandklok als de host (t telt per venster vanaf zijn eigen start)
  const gW = [...gs].filter((q) => q.role === 'client' && q.companion && (q.ph === 'wacht' || q.ph === '')).pop(), hW = gW && hs.filter((q) => q.me && Math.abs(q.wall - gW.wall) < 1500)[0];
  if (gW && hW && ctx.suite !== 'gastacties') { const d = Math.hypot(gW.companion.x - hW.me.x, gW.companion.y - hW.me.y); r.check(d < 6, `gast ziet Tammo op ${d.toFixed(1)} m van de host`); }
  else if (ctx.suite !== 'gastacties') r.note('plek van Tammo bij de gast: geen gelijktijdige samples in een wachtfase (niet vergeleken)');
  if (ctx.suite !== 'overname') for (const g of NAMES.filter((x) => x !== 'host')) { const d = klokVerschil(E, g); if (d != null) r.check(d < 0.3, `speelklok ${g}: ${d.toFixed(2)} u verschil`); else r.note(`speelklok ${g}: geen samples met een klok (niet vergeleken)`); }
  for (const g of NAMES.filter((x) => x !== 'host')) {
    let vorige = 0;
    const bad = samples(E, g).filter((s) => { const nieuw = (s.desyncN || 0) > vorige; vorige = Math.max(vorige, s.desyncN || 0); return nieuw && s.ph !== 'desync' && s.ph !== 'netsim' && !(ctx.suite === 'net' && s.ph === 'uitval') && !(ctx.suite === 'gastacties' && s.ph === 'gastrit' && (s.desync || []).every((v) => v === 'wanted')); });
    r.check(bad.length === 0, `${g} meldt een desync buiten de afwijkingsfase: ${J((bad[0] || {}).desync)} (fase ${(bad[0] || {}).ph})`);
  }
  for (const [n, Ev] of Object.entries(E)) for (const e of of(Ev, 'console').filter((x) => x.level === 'error')) r.check(false, `${n} consolefout: ${String(e.msg).slice(0, 160)}`);
  for (const [n, Ev] of Object.entries(E)) for (const e of of(Ev, 'jserror')) r.check(false, `${n} jserror: ${e.msg} ${e.file}:${e.line}`);
  return klaar(r);
}

// ----- suite 'net' (Electron-gasten)
export function keurNet(E, ctx) {
  const r = rapport(), H = E.host || [], G = E.gast || [], NAMES = ctx.namen, SECOND = ctx.tweede;
  const ns = of(E[SECOND], 'netsim');
  r.check(ns.length >= 2 && ns[1].drops && ns[1].drops[0] && (ns[1].drops[0].in + ns[1].drops[0].out) > 0, `netsim op ${SECOND} liet pakketten vallen: ` + J(ns[1] && ns[1].drops));
  const s2 = phase(E, SECOND, 'netsim');
  r.check(s2.length >= 10 && !s2.some((s) => s.status === 'lost'), `${SECOND} viel niet weg tijdens 10% verlies en 120 ms: ` + J(s2.map((s) => s.status).filter((x, i, a) => a.indexOf(x) === i)));
  r.note(`${SECOND} tijdens het slechte netwerk: status ${[...new Set(s2.map((s) => s.status))].join('/')}, rtt max ${Math.max(0, ...s2.map((s) => s.rtt || 0))} ms`);
  const di = of(G, 'desync-ingebracht')[0], du = of(G, 'desync-uitkomst')[0], dr = of(G, 'desync-rust')[0];
  r.check(di && du && du.hersync >= 1 && du.desync && du.desync.includes('stage'), 'desync: niet herkend of geen hersync gevraagd: ' + J(du));
  if (du && dr) { const n1 = last(phase(E, 'gast', 'desync')).desyncN, n2 = last(samples(E, 'gast')).desyncN; r.check(n1 === n2 || n2 - n1 <= 1, `desync: daarna bleef de afwijking terugkomen (${n1} → ${n2})`); }
  const lg = of(G, 'gelopen')[0];
  const hm = samples(E, 'host').filter((s) => s.ph === 'loop'), hc0 = hm[0] && hm[0].companion;
  const hcMax = hm.filter((q) => q.companion && hc0).reduce((m, q) => Math.max(m, Math.hypot(q.companion.x - hc0.x, q.companion.y - hc0.y)), 0);
  r.check(lg && hc0 && hcMax > 1.5, `Tessa loopt: de host ziet haar niet bewegen (grootste afstand tot het begin ${hcMax.toFixed(1)} m)`);
  // Uitval van de gast (docs/COOP-GAST.md "Wegvallen", coopplayers.js holdBeleid): buiten een missie krijgt de gastheer geen wachtscherm.
  const uh = of(H, 'uitval-host')[0], uhn = of(H, 'uitval-host-na')[0], ug = of(G, 'uitval-midden')[0];
  r.check(uh && !uh.hold && !uh.uiPaused, 'uitval: de host pauzeert terwijl de opdracht deze speler niet nodig heeft: ' + J(uh));
  r.check(uh && uh.roster.some((x) => x[0] === 1 && x[1] === 'lost'), 'uitval: Tessa staat niet als weggevallen in de lijst van de host: ' + J(uh && uh.roster));
  r.check(ug && (ug.hold ? ug.status === 'lost' : ug.status === 'lag'), 'uitval: de gast die zelf uitvalt krijgt het wachtscherm Verbinding weg met Opnieuw verbinden (gewenst gedrag), of loopt na 8 s nog op de achterstand (lag): ' + J(ug));
  r.check(uhn && !uhn.hold && !uhn.uiPaused && uhn.roster.some((x) => x[0] === 1 && x[1] === 'ok'), 'uitval: na het herstel loopt het spel bij de host niet door: ' + J(uhn));
  const gEnd = samples(E, 'gast').filter((s) => s.ph === 'betaal' || s.ph === 'opgeslagen' || s.ph === 'wacht');
  r.check(gEnd.length && !last(gEnd).hold && !last(gEnd).uiPaused && ['ok', 'lag'].includes(last(gEnd).status), 'uitval: na het herstel loopt het spel bij de gast niet door: ' + J({ hold: last(gEnd).hold, ui: last(gEnd).uiPaused, st: last(gEnd).status }));
  // betalen en eigen save
  const gb = of(G, 'save')[0], gm = samples(E, 'gast'), vs = of(G, 'voor-save')[0], eerste = gm.find((q) => q.role === 'client');
  const na = gm.filter((q) => q.ph === 'opgeslagen' || q.ph === 'rit')[0];
  r.check(eerste && na && na.money === eerste.money + 250, `betalen: het geld van de gast steeg niet met 250 (${eerste && eerste.money} → ${na && na.money})`);
  r.check(last(samples(E, 'host')).money === (samples(E, 'host').find((s) => s.ph === 'betaal') || {}).money, 'betalen: het geld van de host bleef gelijk');
  r.note('save gast: ' + J(gb));
  const hb = of(H, 'save')[0];
  r.check(hb && hb.ok === true && hb.saveMoney === hb.money, 'save: de host bewaart zijn eigen spel niet zoals altijd: ' + J(hb));
  if (gb && gb.hadSave && vs) r.check(gb.saveMoney === vs.money + 250 && gb.verdiend === 0, 'save: de beloning van de gast staat niet in zijn eigen save (hij had er al een): ' + J({ voor: vs, na: gb }));
  else r.note('de gast had nog geen save: de beloning blijft in het geheugen tot zijn eigen eerstvolgende save (geen verlies, geen dubbele)');
  // de verbinding gaat dicht en de gast verbindt opnieuw via het wachtscherm (zijn eigen spel, geen hostrecht)
  const hh = of(G, 'herverbind-hold')[0], hk = of(G, 'herverbind-klaar')[0], hc = of(G, 'herverbind-code')[0], hhh = of(H, 'herverbind-host')[0], hhn = of(H, 'herverbind-host-na')[0];
  r.check(hh && hh.hold && hh.coopHold, 'herverbinden: de gast krijgt geen wachtscherm (de pauze volgt uit coopHold in de volgende frame, main.js): ' + J(hh));
  r.check(hk && !hk.hold && !hk.paused && hk.slot === 1 && ['ok', 'lag'].includes(hk.status), 'herverbinden: de gast is na "Opnieuw verbinden" niet terug op plek 1: ' + J(hk));
  if (hhh && hhh.holdGezien) r.check(hhh.lostGezien, 'herverbinden: de host zag het wegvallen niet in de lijst: ' + J(hhh));
  else r.note('herverbinden: de gast was binnen 5 s terug, de host zag geen wegvallen (de uitval van 8 s hierboven dekt het wegvallen van de host)');
  r.check(hhn && !hhn.hold && !hhn.paused && hhn.roster.some((x) => x[0] === 1 && x[1] === 'ok'), 'herverbinden: de host speelt na het terugkomen niet door: ' + J(hhn));
  r.note('herverbinden: code ' + (hc && hc.voorgevuld ? 'voorgevuld' : 'moest worden ingevoerd'));
  // een filmpje op de host: de gast ziet de laag, wacht, en loopt daarna weer
  const fh = of(H, 'filmpje')[0];
  r.check(fh && fh.ok === true, 'filmpje: de host kon geen filmpje starten: ' + J(fh));
  for (const n of NAMES.filter((x) => x !== 'host')) {
    const fg = of(E[n], 'filmpje-gast')[0], fgn = of(E[n], 'filmpje-gast-na')[0];
    r.check(fg && fg.sc && fg.sc.filmpje === true && fg.sceneEl === true, `filmpje: ${n} ziet de laag van het filmpje niet: ${J(fg)}`);
    r.check(fg && fg.input && fg.input[0] === 0 && fg.input[1] === 0, `filmpje: ${n} stuurt tijdens het filmpje invoer: ${J(fg && fg.input)}`);
    r.check(fgn && !fgn.sceneEl, `filmpje: ${n} heeft de laag na het filmpje nog: ${J(fgn)}`);
  }
  // een ritje: de host rijdt, Tessa (gast) is passagier. F3e: kon iemand niet instappen, dan faalt de stap (was "niet beoordeeld").
  const rs = of(H, 'rit-spawn')[0], ri = of(H, 'rit-in')[0], rp = of(H, 'rit-passagier')[0], rg = of(H, 'rit-gereden')[0], ru = of(H, 'rit-uit')[0];
  r.check(ri && ri.ingestapt, 'rit: de host kon niet instappen: ' + J({ rs, ri }));
  r.check(rp && rp.tessa, 'rit: Tessa stapt niet als passagier mee: ' + J(rp));
  if (ri && ri.ingestapt && rp && rp.tessa) {
    r.check(rg && rg.m > 2, 'rit: de host reed niet: ' + J(rg));
    r.check(ru && !ru.host && !ru.tessa, 'rit: na het uitstappen zitten ze nog in het voertuig: ' + J(ru));
    for (const n of NAMES.filter((x) => x !== 'host')) {
      const rr = phase(E, n, 'rit'); const t0 = rr.find((q) => (q.partners || []).some((p) => p[0] === 0)), t1 = [...rr].reverse().find((q) => (q.partners || []).some((p) => p[0] === 0));
      const a = t0 && t0.partners.find((p) => p[0] === 0), b = t1 && t1.partners.find((p) => p[0] === 0);
      r.check(rr.some((q) => q.hostEnt && q.hostEnt[0] > 0), `rit: ${n} ziet geen voertuigen van de host`);
      r.check(rr.some((q) => (q.partners || []).some((p) => p[0] === 0 && p[2] !== 'voet')), `rit: ${n} ziet Tammo niet in het voertuig (statussen ${[...new Set(rr.flatMap((q) => (q.partners || []).filter((p) => p[0] === 0).map((p) => p[2])))].join('/')})`);
      if (n === 'gast') {
        const rijdend = rr.filter((q) => q.me && (q.partners || []).some((p) => p[0] === 0 && p[2] !== 'voet'));
        const ver = rijdend.map((q) => { const t = q.partners.find((p) => p[0] === 0); return Math.hypot(q.me.x - t[3], q.me.y - t[4]); });
        r.check(rijdend.length >= 3 && Math.min(...ver) < 15, `rit: Tessa (gast) blijft achter terwijl Tammo rijdt (kleinste afstand ${ver.length ? Math.min(...ver).toFixed(0) : '?'} m, ${rijdend.length} samples)`);
      }
      r.check(a && b && Math.hypot(a[3] - b[3], a[4] - b[4]) > 15, `rit: ${n} ziet Tammo niet rijden (${J(a)} → ${J(b)})`);
    }
  }
  // de tweede gast verlaat het spel; een nieuwe gast neemt de plek
  const vl = of(E[SECOND], 'verlaten')[0];
  r.check(vl && vl.coopNet === false && vl.role === null, `vertrek: ${SECOND} staat nog in de sessie: ` + J(vl));
  const vorigeLijst = [...samples(E, 'host')].reverse().find((q) => q.ph !== 'stopHost' && q.roster);
  r.check(vorigeLijst && vorigeLijst.roster.length >= 2, 'vertrek: de lijst van de host klopt niet: ' + J(vorigeLijst && vorigeLijst.roster));
  const gst = of(H, 'gestopt')[0];
  r.check(gst && gst.coopNet === false && gst.role === null, 'host stoppen: de host zit nog in een sessie: ' + J(gst));
  r.check(last(samples(E, 'gast')).role === null, 'host stoppen: de gast zit nog in de sessie: ' + J({ role: last(samples(E, 'gast')).role }));
  for (const [i, m] of [...ctx.mocks, ctx.mockLaat].filter(Boolean).entries()) {
    const l = last(m.samples);
    const st = l && l.status; // de laatste momentopname (zoals mockclient last())
    r.check(st === 'ok' || st === 'lag' || (st === 'verbroken' && gst && gst.coopNet === false), `mockgast ${i + 1}: laatste status ${st}`); // 'verbroken' alleen als de gastheer echt stopte
    const kinds = {}; for (const b of m.events) kinds[b.k] = (kinds[b.k] || 0) + 1;
    r.note(`mockgast ${i + 1} (${m.sim && m.sim.latency ? '80 ms, 5% verlies' : 'goed netwerk'}): ${m.samples.length} samples, ${m.transport.recv} pakketten, ${J(kinds)}, statussen ${[...new Set(m.statussen)].join('/')}`);
    r.check(Object.keys(kinds).includes('klok') && Object.keys(kinds).includes('hash'), `mockgast ${i + 1} kreeg geen klok- en hashberichten van de host`);
  }
  const leaverSlot = SECOND === 'gast2' ? 2 : 1;
  if (ctx.mockLaat) r.check(ctx.mockLaat.slot === leaverSlot, `late mockgast kreeg plek ${ctx.mockLaat.slot} (verwacht de vrijgekomen plek ${leaverSlot})`);
  else r.check(false, 'de late mockgast is niet verbonden');
  return klaar(r);
}

// ----- een taxirit terwijl anderen meespelen (#983)
export function keurRitreis(E) {
  const r = rapport(), H = E.host || [], G = E.gast || [];
  const eh = of(H, 'rit-eigen')[0], eg = of(G, 'rit-eigen')[0];
  r.check(eh && eh.res && eh.res.aangekomen, 'ritreis: de taxirit van de host kwam niet aan: ' + J(eh));
  r.check(eg && eg.res && eg.res.aangekomen, 'ritreis: de taxirit van de gast kwam niet aan: ' + J(eg));
  r.note('ritreis host: ' + J(eh)); r.note('ritreis gast: ' + J(eg));
  for (const [wie, kijker, rijder] of [['host', G, 'gast ziet de host'], ['gast', H, 'host ziet de gast']]) {
    const kijk = of(kijker, 'rit-zie').filter((x) => x.wie === wie && x.tag === 'kijk');
    r.check(kijk.length >= 10, `ritreis: ${rijder}: te weinig waarnemingen tijdens de rit (${kijk.length})`);
    r.check(kijk.every((x) => x.f && x.f[2]), `ritreis: ${rijder}: de figuur van de rijder was weg of NaN: ` + J(kijk.find((x) => !(x.f && x.f[2]))));
    r.check(kijk.every((x) => !/lost|verbroken/.test(String(x.status))), `ritreis: ${rijder}: de verbinding viel weg tijdens de rit: ` + J([...new Set(kijk.map((x) => x.status))]));
    const gaps = kijk.map((x) => x.gap).sort((a, b) => a - b);
    r.check(gaps.length && gaps[gaps.length - 1] < 5000, `ritreis: ${rijder}: de kijker stond ${gaps[gaps.length - 1]} ms stil`);
    const f0 = kijk.find((x) => x.f), f1 = [...kijk].reverse().find((x) => x.f);
    r.note(`ritreis: ${rijder}: figuur van ${f0 && f0.f.slice(0, 2)} naar ${f1 && f1.f.slice(0, 2)}, ${kijk.length} waarnemingen, fps mediaan ${gaps.length ? kijk.map((x) => x.fps).sort((a, b) => a - b)[kijk.length >> 1] : '-'}`);
  }
  return klaar(r);
}

// ----- aanraakbediening (suite 'touch' en de gast van 'net')
export function keurTouch(E) {
  const r = rapport(), G = E.gast || [];
  const tu = of(G, 'touch')[0], th = of(G, 'touch-half')[0], tv = of(G, 'touch-vol')[0], tl = of(G, 'touch-los')[0];
  r.check(tu && tu.ui, 'touch: geen aanraakbediening op de gast: ' + J(tu));
  r.check(th && th.axis && th.axis[0] > 0.25 && th.axis[0] < 0.85, 'touch: halve stick geeft geen halve as: ' + J(th));
  r.check(tv && tv.axis && tv.axis[0] > 0.95, 'touch: volle stick geeft geen volle as: ' + J(tv));
  r.check(tl && tl.axis && tl.axis[0] === 0 && tl.axis[1] === 0, 'touch: de as is na loslaten niet nul: ' + J(tl));
  const hs2 = samples(E, 'host').filter((q) => q.ph === 'kijk');
  const ri = hs2.map((q) => q.ri).filter(Boolean);
  r.check(ri.some((x) => x[0] > 0.25 && x[0] < 0.85), 'touch: de host ontving de halve stick niet: ' + J(ri.slice(0, 12)));
  r.check(ri.some((x) => x[0] > 0.95), 'touch: de host ontving de volle stick niet');
  const c0 = hs2.find((q) => q.f1), c1 = [...hs2].reverse().find((q) => q.f1);
  r.check(c0 && c1 && Math.hypot(c1.f1.x - c0.f1.x, c1.f1.y - c0.f1.y) > 4, 'touch: de gast bewoog niet op de host: ' + J([c0 && c0.f1, c1 && c1.f1]));
  r.note('aanraakbediening: ' + J({ knoppen: tu && tu.speelknoppen, half: th && th.axis, vol: tv && tv.axis }));
  return klaar(r);
}

// ----- suite 'alles' (rooktest 21-11): per stap wat elk venster zag
export function keurAlles(E, ctx) {
  const r = rapport(), H = E.host || [], NAMES = ctx.namen, e1 = (n, t) => of(E[n], t)[0];
  for (const n of ['host', 'gast2'].filter((x) => NAMES.includes(x))) { const e = e1(n, 'alles-ping'); r.check(!!e && e.marks >= 1, `alles ping: ${n} zag geen baken van de gast (${J(e)})`); }
  for (const n of NAMES) { const e = e1(n, 'alles-waypoint'); r.check(!!e && (n === 'gast' ? e.heeftDoel : !e.heeftDoel), `alles waypoint: ${n} ${e && e.heeftDoel ? 'heeft' : 'mist'} het doel van de gast terwijl een waypoint per speler is`); }
  for (const n of NAMES) { const e = e1(n, 'alles-zinnen'); r.check(!!e && !e.fout && (n === 'gast' ? e.regels.every((x) => x.startsWith('Je zegt')) : e.regels.length >= 1), `alles zinnen: ${n} zag ${e && e.regels ? e.regels.length : '?'} regels van de gast`); }
  for (const n of NAMES) { const e = e1(n, 'alles-doel'); r.check(!!e && !e.fout && (n === 'gast' ? !e.voorstel : e.voorstel), `alles doel: ${n} ${e && e.voorstel ? 'kreeg' : 'kreeg geen'} een voorstel van het doel van de gast`); }
  for (const stap of ['outfit', 'tuning', 'bezit']) for (const n of NAMES) { const e = e1(n, 'alles-' + stap); if (!e) r.check(false, `alles ${stap}: ${n} logde niets`); else if (e.fout) r.check(false, `alles ${stap}: ${n} fout ${e.fout}`); else if (e.skip) r.note(`alles ${stap}: ${n} wacht (${e.reden})`); }
  { const E3 = {}; for (const n of NAMES) E3[n] = e1(n, 'alles-bezit') || null; for (const m of keurBezitStap(E3)) r.check(false, 'alles ' + m); }
  // kleding (ronde 4): de gast koos postuur breed (outfit-code versie 3, vierde teken na het kapsel is 2); host en tweede gast zien die code
  for (const n of NAMES) { const e = e1(n, 'alles-outfit'); if (n !== 'gast' && e && !e.skip && !e.fout) r.check((e.codes || []).some((c) => typeof c === 'string' && c[1] >= '3' && c[5] === '2'), `alles outfit: ${n} ziet de outfit-code van de gast (postuur breed) niet in de spelerslijst (${J(e.codes)})`); }
  for (const n of NAMES) { const o = e1(n, 'opslagcheck'); r.check(!!o && !o.gde2 && !o.ip, `alles privacy: ${n} bewaart een directe code of IP-adres`); }
  const eind = e1('gast', 'gastbijbaan-eind'); r.check(!!eind && eind.deelde, 'alles bijbaan: de gast startte de baan niet');
  const bel = of(H, 'gastbijbaan-beloning')[0]; r.check(!!bel && bel.ok, 'alles bijbaan: de host kon de beloning niet verdelen');
  r.check(!(e1('host', 'gastbijbaan-eind') || {}).geldWinst, 'alles bijbaan: de host (zonder J) kreeg geld');
  for (const n of NAMES.filter((x) => x !== 'host')) r.check(!!e1(n, 'filmpje-gast'), `alles cutscene: ${n} zag het filmpje van de host niet`);
  for (const n of NAMES) { const e = e1(n, 'alles-radio'); r.check(!!e && !e.fout, `alles radio: ${n} logde ${e ? (e.fout || 'ok') : 'niets'}`); if (e && e.zit && n !== 'host') r.check(e.groep === 'wierde' || e.bestuurder === 'wierde', `alles radio: ${n} zit mee maar kreeg de zender van de bestuurder niet (${J(e)})`); }
  for (const n of NAMES) { const g = e1(n, 'alles-geld'); r.check(!!g && g.na >= g.voor - 1, `alles geld: ${n} verloor geld zonder aankoop (${J(g)})`); }
  return klaar(r);
}

// ----- suites 'bijbaan' en 'vier' (#1011): de borden en de privacy; de bijbaan zelf keurt samen_check.mjs
export function keurBorden(E, ctx) {
  const r = rapport(), H = E.host || [], NAMES = ctx.namen;
  const bh = of(H, 'borden-host')[0];
  r.check(!!bh, 'borden: de host brak niets'); if (bh) r.note('borden: ' + J(bh));
  if (bh && bh.gebroken.length) for (const n of NAMES.filter((x) => x !== 'host')) {
    const g = of(E[n], 'borden-gast')[0]; r.note(`borden ${n}: ${J(g && { kapot: g.kapot, vg: g.voetgangers, hostMesh: g.hostMesh })}`);
    const keys = g && g.kapot ? g.kapot.map((k) => k[0]) : [];
    r.check(!!g && bh.gebroken.every((k) => keys.includes(k)), `borden: ${n} kent de kapotte borden van de host niet (${J(g && g.kapot)})`);
    r.check(!!g && (g.kapot || []).filter((k) => bh.gebroken.includes(k[0])).every((k) => k[1]), `borden: ${n} tekent een kapot bord nog heel`);
  }
  return klaar(r);
}
export function keurPrivacy(E, ctx) {
  const r = rapport();
  for (const n of ctx.namen) { const o = of(E[n], 'opslagcheck')[0]; r.check(!!o && !o.gde2 && !o.ip, `privacy: ${n} bewaart een directe code of IP-adres (${J(o && { gde2: o.gde2, ip: o.ip, sleutels: o.sleutels })})`); }
  for (const n of ['host', 'gast', 'gast2', 'gast3']) for (const [i, x] of of(E[n], 'gastbijbaan-eind').entries()) r.note(`bijbaan ronde ${i + 1}: ${n} geldWinst ${x.geldWinst}`);
  return klaar(r);
}

// ----- suite 'overname' (#1011): de klok van de opvolger; de rest keurt samen_check.mjs keurOvername
export function keurOvernameKlok(E, ctx) {
  const r = rapport(), gasten = ctx.namen.filter((x) => x !== 'host');
  const st = (n) => of(E[n], 'gastbijbaan-stand'), rol = (n) => { const l = st(n); return l.length ? l[l.length - 1].rol : null; };
  r.note('rollen na afloop: ' + J({ gast: rol('gast'), gast2: rol('gast2'), gast3: rol('gast3') }));
  const hosts = gasten.filter((n) => rol(n) === 'host');
  const laatsteUur = (n) => { const l = samples(E, n).filter((x) => Number.isFinite(x.uur)); return l.length ? l[l.length - 1].uur : null; };
  const uurVerschil = (a, b) => Math.abs(((a - b + 36) % 24) - 12);
  const hostUur = laatsteUur('host');
  if (hosts.length === 1 && hostUur != null) {
    const nh = hosts[0], na = laatsteUur(nh);
    r.note(`klok: de host stopte op ${hostUur.toFixed(2)} u, de opvolger ${nh} staat aan het eind op ${na == null ? '?' : na.toFixed(2)} u`);
    r.check(na != null && uurVerschil(na, hostUur) < 3, `overname: de klok van de opvolger ${nh} sprong (host ${hostUur.toFixed(2)} u, opvolger ${na == null ? '?' : na.toFixed(2)} u)`);
    for (const n of gasten) if (n !== nh) { const d = klokVerschil(E, n, nh); if (d != null) r.check(d < 0.3, `overname: speelklok ${n} wijkt ${d.toFixed(2)} u af van de opvolger`); }
  }
  for (const n of gasten) { let v = 0; for (const x of samples(E, n)) v = Math.max(v, x.desyncN || 0); r.note(`desyncN ${n}: ${v}`); }
  return klaar(r);
}

// ----- suite 'langweg' (#1293): de gast komt terug na het hervatvenster; zijn wereld mag niet stilstaan
export function keurLangweg(E) {
  const r = rapport(), G = E.gast || [];
  const weg = of(G, 'herverbind-lang-weg')[0], kl = of(G, 'herverbind-klaar')[0];
  r.check(!!weg, 'langweg: de gast was niet lang genoeg weg (geen herverbind-lang-weg)');
  r.check(!!kl && kl.coopNet && !kl.hold, 'langweg: de gast kwam niet terug in het spel: ' + J(kl || null));
  const na = kl ? samples(E, 'gast').filter((x) => x.t > kl.t + 2) : [];
  const klok = na.filter((x) => Number.isFinite(x.clock)).map((x) => x.clock);
  r.note(`langweg: ${na.length} samples na terugkeer, klok ${klok.length ? klok[0].toFixed(1) + ' -> ' + klok[klok.length - 1].toFixed(1) : '?'}`);
  r.check(klok.length >= 6 && klok[klok.length - 1] - klok[0] > 3, 'langweg: de klok van de gast loopt na terugkeer niet (bevroren wereld)');
  r.check(na.some((x) => (x.partners || []).length >= 1), 'langweg: de gast ziet de host niet na terugkeer');
  const hna = kl ? samples(E, 'host').filter((x) => x.wall > kl.wall + 2000) : [];
  r.check(hna.some((x) => (x.roster || []).some((q) => q[0] >= 1 && q[2] === 'ok')), 'langweg: de host ziet de gast niet terug als verbonden');
  return klaar(r);
}

// ----- suite 'overdracht' (#1011): de hostwissel midden in een bijbaan
export function keurOverdracht(E, ctx) {
  const r = rapport(), H = E.host || [], G = E.gast || [], NAMES = ctx.namen;
  const st = (n) => of(E[n], 'gastbijbaan-stand'), rol = (n) => { const l = st(n); return l.length ? l[l.length - 1].rol : null; };
  const bod = of(H, 'overdracht-bod')[0];
  r.check(!!bod && bod.r && bod.r.ok, 'overdracht: de host kon het spel niet aanbieden: ' + J(bod));
  r.check(of(G, 'overdracht-j').length === 1, 'overdracht: de gast kreeg de vraag niet (J)');
  r.note('rollen na afloop: ' + J({ host: rol('host'), gast: rol('gast'), gast2: rol('gast2'), gast3: rol('gast3') }));
  r.check(rol('gast') === 'host', 'overdracht: de gast is geen host geworden (' + rol('gast') + ')');
  r.check(rol('host') === 'client', 'overdracht: de oude host is geen gast geworden (' + rol('host') + ')');
  for (const n of ['gast2', 'gast3'].filter((x) => NAMES.includes(x))) r.check(rol(n) === 'client', `overdracht: ${n} is niet bij de nieuwe host (rol ${rol(n)})`); // F3e: alleen wie meedeed (eerder faalde een run met 1 gast hier op gast2)
  for (const n of NAMES) { const l = samples(E, n).slice(-6); r.check(l.some((x) => (x.partners || []).length >= ctx.expect - 1), `overdracht: ${n} ziet na de wissel niet alle ${ctx.expect - 1} medespelers`); }
  const unieke = (n) => { const x = samples(E, n).slice(-1)[0]; const namen = ((x && x.partners) || []).map((p) => p[1]); return namen.length === new Set(namen).size; };
  for (const n of NAMES) r.check(unieke(n), `overdracht: ${n} ziet een dubbele speler`);
  return klaar(r);
}

// ----- suite 'verhaal' (Electron-gasten): de host speelt het verhaal, de gasten zien de opdrachten
export function keurVerhaal(E, ctx) {
  const r = rapport();
  const h = keurVerhaalHost(E); r.fouten.push(...h.fouten); r.notities.push(...h.notities);
  const seenBy = (n) => [...new Set(samples(E, n).map((s) => s.hm).filter((x) => x && x !== '-'))];
  for (const n of ctx.namen.filter((x) => x !== 'host')) { const l = seenBy(n); r.note(`${n} zag ${l.length} opdracht/stap-meldingen`); r.check(l.length >= 3, `${n}: te weinig opdrachtmeldingen van de host gezien (${l.length})`); }
  return klaar(r);
}

// ----- suite 'opening': de menustroom, het tekstveld, de wachtkamer, het hek en de opening samen (#315-#318)
export function keurOpening(E, ctx) {
  const r = rapport(), H = E.host || [], G = E.gast || [], one = (Ev, t) => of(Ev, t)[0];
  const sk = one(H, 'samenkeuze'), sp = one(H, 'spelkeuze'), gsk = one(G, 'samenkeuze');
  const sb = one(H, 'serverbrowser'), gsb = one(G, 'serverbrowser');
  if (sb || gsb) { // docs/COOP-LOBBY-FLOW.md: de Serverbrowser vervangt Gastheer worden / Meedoen; het savegame komt pas daarna
    const heeft = (e) => e && /serverbrowser/i.test(e.tekst) && /openbare sessies/i.test(e.tekst) && /hosten/i.test(e.tekst) && /aansluiten met een code/i.test(e.tekst);
    r.check(heeft(sb), 'serverbrowser: de host ziet niet lijst, Hosten en Aansluiten met een code op één scherm: ' + J(sb && sb.tekst));
    r.check(heeft(gsb), 'serverbrowser: de gast ziet niet lijst, Hosten en Aansluiten met een code op één scherm');
    const cf = one(G, 'code-fouten'); r.check(cf && /code/i.test(cf.leeg) && cf.onzin && cf.onzin.length > 10, 'serverbrowser: een lege of onzincode geeft geen duidelijke fout: ' + J(cf));
    r.check(sb && sb.status && !/onbereikbaar/.test(sb.status), 'serverbrowser: de lijststatus is onverwacht: ' + J(sb && sb.status));
  } else {
    r.check(sk && sk.knoppen === 'host,gast,terug', 'menu: Samen spelen opent niet de keuze Gastheer worden / Meedoen: ' + J(sk && sk.knoppen));
    r.check(gsk && gsk.knoppen === 'host,gast,terug', 'menu: de gast ziet de keuze niet');
    r.check(sp && sp.titel === 'Kies jullie spel' && /Leeg/.test(sp.kaarten || ''), 'spelkeuze: de gastheer krijgt niet het scherm Opgeslagen spellen met lege plekken: ' + J(sp));
  }
  const tt = one(G, 'tekstveld-typen'), tp = one(G, 'tekstveld-plakken'), tm = one(G, 'tekstveld-menu'), tmp = one(G, 'tekstveld-menu-plakken');
  r.check(tt && tt.waarde === 'wasd e' && tt.focus, 'tekstveld: W, A, S, D en spatie komen niet in het veld: ' + J(tt));
  r.check(tp && tp.waarde === '127.0.0.1:41234-ABC', 'tekstveld: Ctrl+V plakt niet: ' + J(tp));
  r.check(tm && tm.menu && /Plakken/.test(tm.items) && /Kopi/.test(tm.items), 'tekstveld: geen menu op de rechtermuisknop: ' + J(tm));
  r.check(tmp && tmp.waarde === 'kamer-xyz', 'tekstveld: Plakken in het menu werkt niet: ' + J(tmp));
  const gw = one(G, 'wachtkamer'), hw = one(H, 'wachtkamer');
  r.check(gw && /Tammo heeft het spel geopend/.test(gw.tekst) && /Je speelt mee in het spel van Tammo/.test(gw.tekst) && /in je eigen spel \(.+\)/.test(gw.tekst), 'wachtkamer: de gast leest niet in welk spel hij speelt en wat er bewaard wordt: ' + J(gw && gw.tekst));
  r.check(hw && hw.gateKnop && !hw.gateKnopUit && /Spel starten/.test(hw.tekst), 'wachtkamer: met twee spelers staat Spel starten niet aan: ' + J(hw && hw.tekst));
  const alleen = one(H, 'start-alleen');
  r.check(alleen && alleen.knop && alleen.uit && /minstens twee spelers/.test(alleen.tekst), 'wachtkamer: alleen jij: Spel starten moet uit staan met uitleg: ' + J(alleen));
  const hg = one(G, 'hek-gast'), hgo = one(G, 'hek-open-gast'), st0 = one(H, 'spel-gestart');
  r.check(hg && /Wacht tot/.test(hg.tekst) && !hg.cam, 'wachtkamer: de gast leest niet dat hij wacht tot de ander start: ' + J(hg && hg.tekst));
  r.check(hgo && st0 && hgo.wall >= st0.wall - 300 && !hgo.menu, 'wachtkamer: het menu van de gast sluit niet op het moment van starten: ' + J(hgo));
  const nieuw = !ctx.hostSave; // met een gekozen opgeslagen spel is er geen hek en geen opening
  const gate = one(H, 'gate-wacht'), start = one(H, 'spel-gestart');
  if (nieuw) r.check(gate && !gate.cine && !gate.cam && gate.paused, 'hek: de opening begon al voor Spel starten: ' + J(gate));
  const voor = (Ev) => { const w0 = (one(Ev, 'wachtkamer') || {}).wall; return of(Ev, 'sample').filter((q) => start && w0 && q.wall > w0 && q.wall < start.wall - 500 && (q.camOver || q.cam3)); };
  if (nieuw) r.check(start && voor(H).length === 0 && voor(G).length === 0, `hek: er was een filmpje voor Spel starten (host ${voor(H).length}, gast ${voor(G).length} samples)`);
  const regels = (Ev) => { const m = new Map(); const b0 = (of(Ev, 'opening-begin')[0] || {}).wall || 0; for (const e of of(Ev, 'opening-regel')) if (e.wall >= b0 && !m.has(e.sub)) m.set(e.sub, e.wall); return m; };
  const rh = regels(H), rg = regels(G);
  const gemeen = [...rh.keys()].filter((k) => rg.has(k));
  const diffs = gemeen.map((k) => (rg.get(k) - rh.get(k)) / 1000);
  r.note(`opening: ${rh.size} regels bij de host, ${rg.size} bij de gast, ${gemeen.length} gelijk; verschil in seconden (gast min host): ${diffs.map((d) => d.toFixed(1)).join(' ')}`);
  const spG = of(G, 'cut-spoor').pop(), spH = of(H, 'cut-spoor').pop();
  if (spH && spG) r.note('scènes: host ' + J(spH.spoor.filter((x) => /start|einde/.test(x[1])).map((x) => x[1] + x[2])) + ', gast ' + J(spG.spoor.filter((x) => /gast-start/.test(x[1])).map((x) => x[1] + x[2] + (x[3] ? '' : '!'))));
  if (nieuw) r.check(rh.size >= 3 && gemeen.length >= 3, `opening: de gast zag maar ${gemeen.length} van de ${rh.size} regels van de host`); // 19-12: de gast begint pas als zijn tegels bij het ankerpunt geladen zijn (ca. 55 s na de start); de eerste scène mist hij dan (vervolg: #1709, een geladen-bericht)
  if (ctx.hostSave) {
    const hs0 = one(H, 'host-save'), lad = one(H, 'spelkeuze-laden');
    r.check(hs0 && hs0.ok && hs0.hasSave, 'bewaren: het opgeslagen spel van de gastheer ontbreekt: ' + J(hs0));
    r.check(lad && lad.label === 'Dit spel spelen', 'bewaren: de gastheer krijgt niet de knop Dit spel spelen: ' + J(lad));
    r.check(samples(E, 'host').some((q) => q.role === 'host' && q.money === 777), 'bewaren: het geld van het gekozen spel (777) is niet geladen: ' + J([...new Set(samples(E, 'host').map((q) => q.money))]));
    const vs = one(G, 'voor-save'), gb = of(G, 'save').pop(), hb = of(H, 'save').pop();
    r.check(vs && gb && gb.saveMoney === vs.money + 250 && gb.verdiend === 0, 'bewaren: de beloning van de gast staat niet in zijn eigen spel: ' + J({ voor: vs, na: gb }));
    r.check(hb && hb.saveMoney === 777 && hb.role === 'host', 'bewaren: de gastheer bewaart niet in het gekozen spel: ' + J(hb));
  }
  if (!ctx.skip && !ctx.hostSave) {
    const startenG = spG ? spG.spoor.filter((x) => x[1] === 'gast-start' && x[3]).map((x) => x[2]) : [];
    r.check(startenG.length >= 2, 'opening: de gast speelde maar ' + startenG.length + ' scènes na (verwacht minstens 2 van 3): ' + J(startenG));
    const abs = diffs.map(Math.abs).sort((a, b) => a - b), med = abs.length ? abs[Math.floor(abs.length / 2)] : 99;
    r.note(abs.length ? `opening: mediaan ${med.toFixed(2)} s, grootste ${abs[abs.length - 1].toFixed(1)} s verschil tussen host en gast` : 'opening: geen gemeenschappelijke regels');
    r.check(abs.length > 10 && med < 0.6, 'opening: de regels lopen gemiddeld meer dan 0,6 s uit de pas (mediaan ' + med.toFixed(2) + ' s)');
    r.check(abs.filter((d) => d < 1.5).length >= abs.length * 0.8, 'opening: meer dan 20% van de regels loopt meer dan 1,5 s uit de pas');
    r.check(diffs.slice(-10).every((d) => Math.abs(d) < 1.0), 'opening: de laatste regels lopen meer dan 1 s uit de pas: ' + diffs.slice(-10).map((d) => d.toFixed(1)).join(' '));
    for (const id of [1, 2, 3]) {
      const eh = spH && spH.spoor.find((x) => x[1] === 'host-einde' && x[2] === id), eg = spG && spG.spoor.find((x) => x[1] === 'gast-klaar' && x[2] === id);
      r.check(eh && eg && eg[0] - eh[0] > -500 && eg[0] - eh[0] < 1500, `opening: scène ${id} eindigt bij de gast ${eh && eg ? ((eg[0] - eh[0]) / 1000).toFixed(1) : '?'} s na het einde bij de gastheer`);
    }
    const ob = one(G, 'opening-begin');
    r.check(ob && start && ob.wall >= start.wall - 300, 'hek: de gast zag de opening ' + (ob && start ? ((start.wall - ob.wall) / 1000).toFixed(1) : '?') + ' s vóór Spel starten');
  }
  const pg = one(G, 'gast-probeert-over');
  if (nieuw) r.note('opening: een gast kan zijn eigen opening overslaan (besluit 13-12: per speler): ' + J(pg && pg.nogActief === false ? 'ja' : 'nee'));
  if (ctx.skip && nieuw) {
    const hs = one(H, 'host-slaat-over'), gn = one(G, 'na-overslaan');
    r.check(hs && gn && gn.wall - hs.wall < 5000 && gn.wall >= hs.wall, 'overslaan: de opening stopt niet binnen 5 s bij de gast: ' + (hs && gn ? ((gn.wall - hs.wall) / 1000).toFixed(1) + ' s' : 'geen na-overslaan'));
    const na = one(H, 'na-overslaan');
    r.check(na && !na.cine && !na.cam, 'overslaan: de gastheer zit nog in een filmpje: ' + J(na));
  }
  return klaar(r);
}

// ---------------------------------------------------------------- per suite (Electron-gasten): algemeen plus de eigen stappen
const SUITES = {
  basis: [], kamer: [], lijst: [], // alleen het algemene deel: verbinden, toestemming, route, lijst, rollen, klok, desync
  net: [keurNet, keurTouch], touch: [keurTouch], ritreis: [keurRitreis], alles: [keurAlles], bijbaan: [keurBorden, keurPrivacy], vier: [keurPrivacy],
  overname: [keurOvernameKlok], langweg: [keurLangweg], overdracht: [keurOverdracht], verhaal: [keurVerhaal], opening: [keurOpening],
};
export const TESTBANK_SUITES = Object.freeze(Object.keys(SUITES));
function voegSamen(delen) { return { fouten: delen.flatMap((d) => d.fouten), notities: delen.flatMap((d) => d.notities) }; }
// De keuring van een run: gasten > 0 is de gewone route (algemeen plus de eigen stappen van de suite; ook de suites van samen_check.mjs en
// vensterstappen_check.mjs krijgen het algemene deel), gasten = 0 de route met alleen de host in Electron.
export function keurTestbank(suite, E, ctx) {
  if (ctx.gasten === 0) return keurMockSuite(suite, E, ctx);
  return voegSamen([keurAlgemeen(E, ctx), ...(SUITES[suite] || []).map((f) => f(E, ctx))]);
}
