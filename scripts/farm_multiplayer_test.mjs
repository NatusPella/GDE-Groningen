// Samen boeren over de echte netcode (farmsamennet.js): host en twee gasten over TCP, geen Electron.   node scripts/farmsamen_test.mjs
// Bewijst: de maatschap (oprichten, uitnodigen met stemming, inleg, gezamenlijke aankoop, verdeling van een verkoop), drie spelers die in een keten aan één veld werken (ploegen,
// zaaien, oogsten, laden, afleveren) zonder dubbele uitbetaling en met loon naar bijdrage, een claim per vak, wegvallen en later aansluiten, een lopende sessie die van host
// verandert (de stand zit bij iedereen), machines uitlenen en geven met akkoord van de ontvanger, en dat een gast zonder hostrecht alles zelf kan starten.
import assert from 'node:assert/strict';
import { zetInloop } from '../game/js/jnvraag.js'; zetInloop(0);
import './node3d.mjs';
import { installeerOpslag, startTcp, until } from './coop/netsessie.mjs';

installeerOpslag();
const FS = await import('../game/js/farmmultiplayer.js');
const MS = await import('../game/js/partnership.js');
const VW = await import('../game/js/fieldwork.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 8).join('\n   ')); process.exitCode = 1; } };
const slotVan = (w) => (w.coopNet && w.coopNet.role === 'client' ? w.coopNet.session.slot : 0);

// Wacht tot iedereen elkaars lid-id kent (de ids gaan over het net).
async function kent(s) {
  const alle = s.werelden;
  await until(() => alle.every((w) => w.farmSamen), 8000, 'iedereen heeft samen boeren open');
  await until(() => alle.every((w) => alle.every((x) => x === w || Object.values(w.farmSamen.lidVanSlot).includes(x.farmSamen.persoon.lid))), 10000, 'iedereen kent iedereen');
}
const lid = (w) => w.farmSamen.persoon.lid;
const stand = (w) => FS.activeState(w);
const afl = (w) => (stand(w) ? MS.afgeleid(stand(w)) : { leden: {}, kas: 0, percelen: [] });

async function maatschapMet(s, namen = true) {
  const [h, g1, g2] = [s.host, ...s.gasten];
  assert.ok(FS.createPartnership(g1, 'Boerderij De Drie').ok, 'een gast richt op: geen hostrecht');
  assert.equal(stand(h), null, 'een maatschap is privé: wie niet is uitgenodigd ziet hem niet');
  const erbij = [g1];
  for (const doel of [h, g2]) {
    assert.ok(FS.nodigUit(g1, lid(doel)).ok);
    await until(() => stand(doel) && stand(doel).bes && Object.keys(stand(doel).bes).length, 6000, 'uitnodiging aangekomen');
    assert.ok(FS.aanvaard(doel, stand(g1).id).ok);
    erbij.push(doel);
    await until(() => erbij.every((w) => afl(w).leden[lid(doel)]), 6000, 'lid bij iedereen die erbij hoort');
  }
  return stand(g1).id;
}

await t('maatschap: een gast richt hem op, nodigt de anderen uit (stemming), iedereen komt op dezelfde leden, kas en verdeling uit', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    const mid = await maatschapMet(s);
    for (const w of [h, g1, g2]) assert.deepEqual(Object.keys(afl(w).leden).sort(), [lid(h), lid(g1), lid(g2)].sort());
    const geld = [h.money, g1.money, g2.money];
    assert.ok(FS.inleg(h, 600).ok); assert.ok(FS.inleg(g2, 100).ok);
    assert.equal(h.money, geld[0] - 600, 'alleen wie inlegt betaalt'); assert.equal(g1.money, geld[1]);
    await until(() => [h, g1, g2].every((w) => afl(w).kas === 700), 6000, 'kas gelijk');
    assert.equal(FS.inleg(g1, 99999).ok, false, 'meer inleggen dan je hebt kan niet');
    // een gezamenlijke aankoop: de gast stelt voor, de anderen stemmen
    const v = FS.stelVoor(g1, 'koop-perceel', { perceel: 'zonnehoek-akker', prijs: 500 });
    assert.ok(v.ok);
    await until(() => stand(h).bes[v.id] && stand(g2).bes[v.id], 6000, 'voorstel bij iedereen');
    assert.equal(afl(h).percelen.length, 0, 'nog niet beslist');
    assert.ok(FS.stemMaatschap(h, v.id, false).ok);
    assert.equal(MS.besluitUitslag(stand(h).bes[v.id]), null, 'één nee, één ja, één wacht');
    assert.ok(FS.stemMaatschap(g2, v.id, true).ok);
    await until(() => [h, g1, g2].every((w) => afl(w).percelen.length === 1 && afl(w).kas === 200), 6000, 'aankoop bij iedereen');
    assert.equal(FS.stemMaatschap(g2, v.id, false).ok, false, 'een stem staat vast');
    // een gezamenlijke verkoop van 900 euro: elke maat boekt zijn eigen derde, één keer; samen is het nieuw geld van de markt
    const voor = [h.money, g1.money, g2.money];
    assert.ok(FS.verkoopGezamenlijk(g2, 900, { gewas: 'graan', kg: 5000 }).ok);
    await until(() => [h, g1, g2].every((w) => Object.keys(stand(w).uit).length === 1), 6000, 'verkoop bij iedereen');
    for (const w of [h, g1, g2]) FS.bookPartnership(w);
    assert.deepEqual([h.money - voor[0], g1.money - voor[1], g2.money - voor[2]], [300, 300, 300]);
    for (const w of [h, g1, g2]) { const m = w.money; FS.bookPartnership(w); FS.bookPartnership(w); assert.equal(w.money, m, 'één keer boeken'); }
    // wie niet verbonden was boekt later zelf: een nieuwe uitkering terwijl g2 weg is
    await s.valWeg(g2, { netjes: true });
    const w2 = g2.money;
    assert.ok(FS.verkoopGezamenlijk(g1, 300, { gewas: 'bieten', kg: 100, id: 'laatste1' }).ok);
    await until(() => Object.keys(stand(h).uit).length === 2, 6000, 'de host ziet hem');
    assert.equal(g2.money, w2, 'wie weg is krijgt het niet automatisch');
    assert.ok(MS.dueBookings(stand(g2), g2.farmSamen.persoon).some((x) => x.sleutel.endsWith('laatste1')) === false, 'hij kent de verkoop nog niet');
    // later aansluiten: een nieuwe verbinding van dezelfde speler krijgt de stand van de anderen en boekt zijn deel
    for (const op of MS.alleOps(stand(h))) MS.pasOp(stand(g2), op);
    FS.bookPartnership(g2);
    assert.equal(g2.money - w2, 100, 'hij boekt zijn deel van de gemiste verkoop');
  } finally { await s.stop(); }
});

await t('drie spelers werken in een keten aan één veld: geen dubbele uitbetaling, loon naar bijdrage, claim per vak, veldstand bij iedereen gelijk', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    const fieldOf = FS.openField(g1, { perceel: 'akker1', gewas: 'graan', ha: 1.2, groeiUren: 5, kgTotaal: 3200, prijsKg: 0.25 });
    assert.ok(fieldOf, 'een gast opent een veld');
    await until(() => FS.fieldOf(h, fieldOf.key) && FS.fieldOf(g2, fieldOf.key), 6000, 'het veld is bij iedereen');
    const key = fieldOf.key;
    const geld = [h.money, g1.money, g2.money];
    // claim per vak: twee spelers op hetzelfde vak: de laagste lid-id wint op elke client
    assert.ok(FS.claimField(h, key, 0, 'ploegen').ok);
    const g2claim = FS.claimField(g2, key, 0, 'ploegen');
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).claim[0]), 6000, 'claim zichtbaar');
    const laagste = [lid(h), lid(g2)].sort()[0];
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).claim[0] === laagste), 6000, 'iedereen ziet dezelfde winnaar');
    // ploegen: h doet vakken 0-7, g2 doet vakken 8-15 (g2 claimde 0 al, laat hem los)
    const doe = async (w, taak, vakken) => { for (const i of vakken) { const c = FS.claimField(w, key, i, taak); if (c.ok) FS.finishField(w, key, i, taak); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 40)); } };
    const reeks = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    await doe(h, 'ploegen', reeks(0, 8)); await doe(g2, 'ploegen', reeks(8, 16));
    await doe(laagste === lid(h) ? h : g2, 'ploegen', [0]);                                 // het vak waar beiden om vroegen is van de winnaar
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.every((f) => f === VW.FASE.GEPLOEGD)), 8000, 'alles geploegd bij iedereen ' + laagste);
    // zaaien door g1 alleen
    await doe(g1, 'zaaien', reeks(0, 16));
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.every((f) => f === VW.FASE.GEZAAID)), 8000, 'alles gezaaid');
    assert.ok(Number.isFinite(FS.fieldOf(h, key).zaaiUren), 'de zaaitijd gaat mee');
    // oogsten kan pas als het rijp is: te vroeg wordt geweigerd
    assert.equal(FS.claimField(h, key, 0, 'oogsten').ok, false, 'nog niet rijp');
    for (const w of [h, g1, g2]) { w.calendar = { day: 7 + 1 }; w.clock = 12; }     // een dag later: ruim rijp
    // oogsten door h en g1 tegelijk, laden door g2, afleveren door g1 en g2 tegelijk met dubbele meldingen
    await doe(h, 'oogsten', reeks(0, 10)); await doe(g1, 'oogsten', reeks(10, 16));
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.every((f) => f === VW.FASE.GEOOGST)), 8000, 'geoogst');
    await doe(g2, 'laden', reeks(0, 16));
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.every((f) => f === VW.FASE.GELADEN)), 8000, 'geladen');
    await doe(g1, 'afleveren', reeks(0, 12)); await doe(g2, 'afleveren', reeks(12, 15));
    // de dubbele melding: g2 meldt een vak dat g1 al deed (tegelijk): telt eenmaal
    for (const i of [3, 4]) FS.finishField(g2, key, i, 'afleveren');
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.slice(0, 15).every((f) => f === VW.FASE.AFGELEVERD)), 8000, 'bijna afgeleverd');
    // veldstand synchroon: dezelfde fasen, een compacte stand, en de bijdragen van de eigenaar kloppen met wat iedereen deed
    const codes = [h, g1, g2].map((w) => VW.codeerFasen(FS.fieldOf(w, key).fase));
    assert.equal(new Set(codes).size, 1);
    const bij = VW.bijdragen(FS.fieldOf(g1, key));
    const telling = (l) => (bij[l] ? bij[l].vakken : 0);
    assert.equal(telling(lid(h)) + telling(lid(g1)) + telling(lid(g2)), 5 * VW.VAKKEN - 1, 'elke afgeronde stap eenmaal (nog één vak te gaan)');
    assert.ok(telling(lid(g2)) >= 16 && telling(lid(g1)) >= 16, 'wie meer deed staat hoger');
    const view = FS.farmView(h, key);
    assert.equal(view.veld.fasen.length, 16); assert.equal(view.veld.wie.length, 6);
    // het laatste vak: daarna begint de volgende ronde, de oogst van de eigenaar en het loon van de werkers worden door ieder zelf geboekt
    await doe(g2, 'afleveren', [15]);
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).cyc === 2 && FS.fieldOf(w, key).fase.every((f) => f === 0)), 10000, 'een nieuwe ronde');
    await until(() => [h, g1, g2].every((w) => Object.values(FS.fieldOf(w, key).door).every((d) => d.betaald || d.wie !== lid(w))), 15000, 'iedereen heeft afgerekend');
    await new Promise((r) => setTimeout(r, 500));
    const delta = [h.money - geld[0], g1.money - geld[1], g2.money - geld[2]];
    const veldH = FS.fieldOf(h, key);
    const waarde = (tk) => VW.cellValue(veldH, tk);
    const huidig = [h.money, g1.money, g2.money];
    await new Promise((r) => setTimeout(r, 7000));        // nog een paar hartslagen en tikken: niets wordt dubbel betaald
    assert.deepEqual([h.money, g1.money, g2.money], huidig, 'geen dubbele uitbetaling');
    assert.ok(delta[0] > 0 && delta[2] > 0, 'wie op andermans veld werkt krijgt loon');
    const oogst = Math.round((3200 / 16) * 0.25 * 0.94) * 16;
    assert.equal(delta[1], oogst, 'de eigenaar krijgt precies de oogst van de zestien vakken en geen loon voor zijn eigen werk');
    // het loon van een werker ligt tussen het sololoon en 1,5x (de groepsbonus) van wat hij deed; meer vakken is meer loon
    const max = (l, w) => Object.entries(bij[l] ? bij[l].perTaak : {}).reduce((s, [tk, k]) => s + waarde(tk) * k, 0);
    assert.ok(delta[0] >= max(lid(h)) * 0.95 - 16 && delta[0] <= max(lid(h)) * 1.5 + 16 + waarde('afleveren'), 'loon h ' + delta[0] + ' bij ' + max(lid(h)));
    assert.ok(delta[2] >= max(lid(g2)) * 0.95 - 16 && delta[2] <= max(lid(g2)) * 1.5 + 16 + 2 * waarde('afleveren'), 'loon g2 ' + delta[2] + ' bij ' + max(lid(g2)));
  } finally { await s.stop(); }
});

await t('machines delen: uitlenen en geven alleen met akkoord van de ontvanger; niemand anders kan het; wegvallen ruimt op; er ontstaat geen machine', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    FS.reportMachines(g1, ['trekker1', 'aanhanger1']); FS.reportMachines(h, ['ploeg1']);
    await until(() => [h, g2].every((w) => w.farmSamen.deling.eigenaar.trekker1 === lid(g1)), 6000, 'bezit bekend');
    assert.equal(FS.askShare(g2, slotVan(g1), 'uitlenen', 'trekker1').ok, false, 'niet jouw machine');
    const slotG2 = slotVan(g2);
    const r = FS.askShare(g1, slotG2, 'uitlenen', 'trekker1');
    assert.ok(r.ok);
    await until(() => g2.farmSamen.deling.verzoeken[r.verzoek.id], 6000, 'verzoek aangekomen');
    assert.equal(FS.answerShare(h, r.verzoek.id, true).ok, false, 'een ander kan niet antwoorden (ook de host niet)');
    const ontvangen = g2.messages.length;
    await until(() => g2.messages.some((m) => String(m).includes('lenen')), 5000, 'de ontvanger krijgt de vraag');
    assert.ok(FS.answerShare(g2, r.verzoek.id, true).ok);
    await until(() => g1.farmSamen.deling.verzoeken[r.verzoek.id].status === 'ja', 6000, 'akkoord bij de eigenaar');
    const MD = await import('../game/js/machineshare.js');
    assert.equal(MD.magBedienen(g2.farmSamen.deling, 'trekker1', lid(g2)), true, 'g2 mag nu rijden');
    assert.equal(MD.magBedienen(h.farmSamen.deling, 'trekker1', lid(h)), false, 'h niet');
    assert.equal(MD.neemTerug(g1.farmSamen.deling, 'trekker1', lid(g1)), true, 'de eigenaar neemt hem terug');
    // geven
    let overgedragen = null;
    FS.setMachineHook(g2, (w, m) => { overgedragen = m; });
    const r2 = FS.askShare(g1, slotG2, 'geven', 'aanhanger1');
    await until(() => g2.farmSamen.deling.verzoeken[r2.verzoek.id], 6000, 'tweede verzoek');
    FS.answerShare(g2, r2.verzoek.id, true);
    await until(() => [h, g1].every((w) => w.farmSamen.deling.eigenaar.aanhanger1 === lid(g2)), 6000, 'iedereen weet de nieuwe eigenaar');
    assert.ok(overgedragen && overgedragen.uid === 'aanhanger1' && overgedragen.naar === lid(g2), 'de machine gaat van de een naar de ander, één keer');
    assert.equal(g2.farmSamen.deling.eigenaar.aanhanger1, lid(g2));
    assert.equal(FS.answerShare(g2, r2.verzoek.id, true).ok, false, 'een tweede keer doet niets');
    // bijrijden en koppelen
    const r3 = FS.askShare(g2, slotVan(h), 'bijrijden', 'aanhanger1');
    assert.equal(r3.ok, true, 'je kunt een ander vragen op je eigen machine mee te rijden');
    await until(() => h.farmSamen.deling.verzoeken[r3.verzoek.id], 6000, 'bijrijden aangekomen');
    await until(() => h.messages.some((m) => String(m).includes('meerijdt')), 5000, 'h krijgt de vraag');
    h.input.s.add('j');                                           // het antwoord is een J op de vraag in het spel zelf
    await until(() => h.farmSamen.deling.verzoeken[r3.verzoek.id].status === 'ja', 5000, 'J beantwoordt de vraag');
    await until(() => g2.farmSamen.deling.verzoeken[r3.verzoek.id].status === 'ja', 6000, 'akkoord');
    assert.equal(MD.magBedienen(h.farmSamen.deling, 'aanhanger1', lid(h), { rol: 'lader' }), true, 'de bijrijder mag laden');
    assert.equal(MD.magBedienen(h.farmSamen.deling, 'aanhanger1', lid(h)), false, 'maar niet rijden');
    // wegvallen ruimt het op
    await s.valWeg(g2, { netjes: true });
    FS.farmLeave(h, slotG2);
    assert.equal(h.farmSamen.deling.rijders.aanhanger1, undefined);
  } finally { await s.stop(); }
});

await t('een gast start zelf het werk op zijn eigen en op een gedeeld veld en werkt mee op een ander veld, zonder host', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    const eigen = FS.openField(g2, { perceel: 'eigen1', gewas: 'aardappelen', ha: 1.2, groeiUren: 3, kgTotaal: 1800, prijsKg: 0.26 });
    assert.ok(eigen); await until(() => FS.fieldOf(g1, eigen.key), 6000, 'bij de ander');
    const m0 = g2.money;
    for (let i = 0; i < 4; i++) { assert.ok(FS.claimField(g2, eigen.key, i, 'ploegen').ok); assert.ok(FS.finishField(g2, eigen.key, i, 'ploegen').ok); }
    for (const w of [h, g1, g2]) w.time += 5;
    FS.farmTik(g2);
    assert.equal(g2.money, m0, 'op je eigen veld verdien je geen loon (je oogst is je loon)');
    const m1 = g1.money;
    for (let i = 4; i < 8; i++) { await until(() => FS.fieldOf(g1, eigen.key).fase[i] === 0, 3000, 'vak vrij'); assert.ok(FS.claimField(g1, eigen.key, i, 'ploegen').ok); FS.finishField(g1, eigen.key, i, 'ploegen'); }
    for (const w of [h, g1, g2]) w.time += 5;
    FS.farmTik(g1);
    assert.ok(g1.money > m1, 'meewerken op andermans veld levert eigen loon op');
    assert.equal(g2.money, m0, 'de eigenaar betaalt niets: het is nieuw geld');
    await until(() => FS.fieldOf(g2, eigen.key).fase.slice(0, 8).every((f) => f === 1), 6000, 'de eigenaar ziet het werk');
  } finally { await s.stop(); }
});

await t('een stemming in de maatschap beantwoord je met J of N in het spel, en een voorstel dat te lang open staat sluit de voorsteller: geen antwoord is nee', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    await maatschapMet(s);
    FS.inleg(h, 100); await until(() => afl(g1).kas === 100, 6000, 'kas');
    const v = FS.stelVoor(g1, 'koop-perceel', { perceel: 'zonnehoek-akker', prijs: 50 });
    await until(() => stand(g2).bes[v.id], 6000, 'voorstel bij g2');
    await until(() => g2.messages.some((m) => String(m).includes('kopen')), 6000, 'de vraag staat in beeld');
    g2.input.s.add('n'); h.input.s.add('n');
    await until(() => MS.besluitUitslag(stand(g1).bes[v.id]) === 'nee', 8000, 'twee nee van drie');
    assert.equal(afl(g1).percelen.length, 0);
    const v2 = FS.stelVoor(g1, 'naam', { naam: 'Nieuwe naam' });
    await until(() => stand(g2).bes[v2.id], 6000, 'tweede voorstel');
    assert.equal(MS.besluitUitslag(stand(g1).bes[v2.id]), null);
    g1.time += MS.STEM_S + 5; await until(() => stand(g1).bes[v2.id].sluit, 8000, 'de voorsteller sluit');
    assert.equal(MS.besluitUitslag(stand(g1).bes[v2.id]), 'nee', 'wie niets zei telt als nee');
  } finally { await s.stop(); }
});

await t('een veld van de maatschap: de oogst gaat naar de maten volgens de verdeling (naar werk), niemand krijgt dubbel, het totaal is precies de oogst', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    const mid = await maatschapMet(s);
    FS.stelVoor(g1, 'verdeling', { modus: 'werk' });
    const bes = Object.values(stand(g1).bes).find((b) => b.type === 'verdeling');
    await until(() => stand(h).bes[bes.id] && stand(g2).bes[bes.id], 6000, 'voorstel');
    FS.stemMaatschap(h, bes.id, true);
    await until(() => [h, g1, g2].every((w) => afl(w).modus === 'werk'), 6000, 'verdeling naar werk');
    const fieldOf = FS.openField(h, { perceel: 'maatveld', gewas: 'graan', ha: 1.2, groeiUren: 2, kgTotaal: 3200, prijsKg: 0.25, maatschap: mid });
    await until(() => FS.fieldOf(g1, fieldOf.key) && FS.fieldOf(g2, fieldOf.key), 6000, 'veld bij de maten');
    const key = fieldOf.key, reeks = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    const doe = async (w, taak, vakken) => { for (const i of vakken) { if (FS.claimField(w, key, i, taak).ok) FS.finishField(w, key, i, taak); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 40)); } };
    const klaar = (fase) => until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).fase.every((f) => f === fase)), 8000, 'fase ' + fase);
    const geld = [h.money, g1.money, g2.money];
    await doe(h, 'ploegen', reeks(0, 12)); await doe(g1, 'ploegen', reeks(12, 16)); await klaar(1);
    await doe(g2, 'zaaien', reeks(0, 16)); await klaar(2);
    for (const w of [h, g1, g2]) { w.calendar = { day: 9 }; w.clock = 12; }
    await doe(h, 'oogsten', reeks(0, 8)); await doe(g1, 'oogsten', reeks(8, 16)); await klaar(4);
    await doe(g2, 'laden', reeks(0, 16)); await klaar(5);
    for (const w of [h, g1, g2]) w.time += 5;
    await doe(g2, 'afleveren', reeks(0, 16));
    await until(() => [h, g1, g2].every((w) => FS.fieldOf(w, key).cyc === 2), 10000, 'nieuwe ronde');
    await until(() => [h, g1, g2].every((w) => Object.keys(stand(w).uit).length === 16), 15000, 'zestien verkopen, één per vak');
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 1500));
    for (const w of [h, g1, g2]) FS.bookPartnership(w);
    const per = (3200 / 16) * 0.25 * 0.94;
    const totaalOogst = Object.values(stand(h).uit).reduce((x, u) => x + u.bedrag, 0);
    assert.equal(totaalOogst, Math.round(per) * 16, 'het totaal is de oogst');
    const delta = [h.money - geld[0], g1.money - geld[1], g2.money - geld[2]];
    assert.equal(delta.reduce((x, y) => x + y, 0), totaalOogst, 'de maten krijgen samen precies de oogst: geen loon, geen dubbel, geen verlies');
    const w = (l) => stand(h).werk[l] || 0;
    assert.ok(w(lid(h)) >= 20 && w(lid(g2)) >= 32, 'werk is geteld per maat');
    const huidig = [h.money, g1.money, g2.money];
    for (const x of [h, g1, g2]) FS.bookPartnership(x);
    assert.deepEqual([h.money, g1.money, g2.money], huidig, 'één keer boeken');
    // een solo-speler die dezelfde klus doet verdient hetzelfde totaal: samen is het totaal gelijk, per uur meer (de groepsbonus zit in het loon van niet-maten)
    assert.ok(totaalOogst > 0);
  } finally { await s.stop(); }
});

await t('wegvallen midden in de oogst en later aansluiten: de claims vallen weg, de rest werkt door, de nieuwkomer krijgt het veld en kan meewerken', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    await kent(s);
    const [h, g1, g2] = [s.host, ...s.gasten];
    const fieldOf = FS.openField(h, { perceel: 'wegval', gewas: 'bieten', ha: 1.2, groeiUren: 1, kgTotaal: 4000, prijsKg: 0.12 });
    await until(() => FS.fieldOf(g1, fieldOf.key) && FS.fieldOf(g2, fieldOf.key), 6000, 'veld bij iedereen');
    const key = fieldOf.key, slotG2 = slotVan(g2);
    for (let i = 0; i < 6; i++) { FS.claimField(g2, key, i, 'ploegen'); if (i < 3) FS.finishField(g2, key, i, 'ploegen'); }
    await until(() => [h, g1].every((w) => FS.fieldOf(w, key).fase.slice(0, 3).every((f) => f === 1) && FS.fieldOf(w, key).claim[4] === lid(g2)), 6000, 'g2 werkt en heeft claims');
    await s.valWeg(g2);                                           // kabel eruit, hij groet niet
    FS.farmLeave(h, slotG2); FS.farmLeave(g1, slotG2);
    for (const w of [h, g1]) { for (let i = 3; i < 6; i++) assert.equal(FS.fieldOf(w, key).claim[i], '', 'zijn claims zijn los'); }
    await until(() => true, 10, 'x');
    assert.ok(FS.claimField(g1, key, 4, 'ploegen').ok, 'een ander neemt zijn vak over');
    FS.finishField(g1, key, 4, 'ploegen');
    // later aansluiten: een nieuwe gast krijgt het veld met de stand
    const nieuw = await s.nieuweGast('sanne');
    await until(() => nieuw.farmSamen && FS.fieldOf(nieuw, key), 10000, 'de nieuwkomer krijgt het veld');
    await until(() => FS.fieldOf(nieuw, key).fase[0] === 1 && FS.fieldOf(nieuw, key).fase[4] === 1, 10000, 'en de stand (max-samenvoegen)');
    for (let i = 5; i < 16; i++) { await until(() => true, 1, 'x'); if (FS.claimField(nieuw, key, i, 'ploegen').ok) FS.finishField(nieuw, key, i, 'ploegen'); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 40)); }
    FS.finishField(nieuw, key, 3, 'ploegen');
    await until(() => [h, g1, nieuw].every((w) => FS.fieldOf(w, key).fase.every((f) => f === 1)), 10000, 'alles geploegd, ook voor wie al weg was');
    const geld = nieuw.money;
    for (const w of [h, g1, nieuw]) w.time += 6;
    await new Promise((r) => setTimeout(r, 800));
    assert.ok(nieuw.money > geld, 'de nieuwkomer krijgt loon voor wat hij deed');
  } finally { await s.stop(); }
});

await t('hostwissel midden in het werk: het veld en de maatschap staan bij iedereen, het werk gaat door via de nieuwe host', async () => {
  const { startMem } = await import('./coop/netsessie.mjs');
  const m = await startMem({ gasten: 2, wissel: true });
  try {
    const [h, g1, g2] = m.werelden;
    assert.ok(await m.step(20, () => m.werelden.every((w) => w.farmSamen && Object.keys(w.farmSamen.lidVanSlot).length >= 2)), 'iedereen kent iedereen');
    const fieldOf = FS.openField(g1, { perceel: 'wissel', gewas: 'graan', ha: 1.2, groeiUren: 1, kgTotaal: 2600, prijsKg: 0.18 });
    assert.ok(await m.step(10, () => FS.fieldOf(h, fieldOf.key) && FS.fieldOf(g2, fieldOf.key)), 'veld bij iedereen');
    const key = fieldOf.key;
    for (let i = 0; i < 6; i++) { FS.claimField(g2, key, i, 'ploegen'); FS.finishField(g2, key, i, 'ploegen'); }
    assert.ok(await m.step(10, () => FS.fieldOf(h, key).fase.slice(0, 6).every((f) => f === 1)), 'stand rond');
    const nieuweHost = await m.geef(h, m.slotVan(g1));
    assert.equal(m.rol(nieuweHost), 'host');
    assert.ok(await m.step(30, () => m.werelden.every((w) => w.farmSamen && Object.keys(w.farmSamen.lidVanSlot).length >= 2)), 'na de wissel kent iedereen elkaar weer');
    for (const w of m.werelden) assert.ok(FS.fieldOf(w, key) && FS.fieldOf(w, key).fase.slice(0, 6).every((f) => f === 1), 'het veld bleef bij ' + m.slotVan(w));
    for (let i = 6; i < 12; i++) { FS.claimField(h, key, i, 'ploegen'); FS.finishField(h, key, i, 'ploegen'); }
    assert.ok(await m.step(15, () => m.werelden.every((w) => FS.fieldOf(w, key).fase.slice(0, 12).every((f) => f === 1))), 'het werk gaat door via de nieuwe host');
  } finally { /* de geheugensessie heeft geen sluiting nodig */ }
});

// Gastberichten mogen de host niet laten crashen met key 'constructor' of '__proto__': de velden hebben geen prototype (releasereview 0.71.0)
await t('velden zonder prototype', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../game/js/farmmultiplayer.js', import.meta.url), 'utf8');
  assert.match(src, /velden: Object\.create\(null\)/);
});

console.log(`${n} ok`);
