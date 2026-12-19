// Samen spelen (#377): de spelerslijst (game/js/coopspelers.js) voor Tab en het pauzemenu.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spelersRijen, rijTekst, afstandTekst, VORM_TEKEN, veiligeKleur, kanKickVoorstellen, wegMelding, groepenVoor, groepTekstVoor } from '../game/js/coopspelers.js';
import { tabelHtml, detailHtml, vormHtml, sessieHtml } from '../game/js/samenspelers.js';
import { isEchteSessie } from '../game/js/coopsolo.js';
import * as G from '../game/js/coopmissie.js';

// Mutatiebewijs (#1298, 19-12): groep zonder esc, kleur zonder veiligeKleur, isEchteSessie zonder solo-uitzondering en 'Opende het spel' bij elke rij laten elk een test falen.
// Bewust nog bronscan: de bedrading in coopnet.js en de DOM-lezers in coopspelersui.js/pausemenu.js (geen hub of DOM in deze test).
let n = 0;
const t = (name, f) => { f(); n++; };
const roster = [
  { slot: 0, naam: 'Tammo', kleur: '#4fb3ff', vorm: 'driehoek', verbinding: 'ok' },
  { slot: 1, naam: 'Tessa', kleur: '#ff7ab8', vorm: 'ruit', verbinding: 'ok' },
  { slot: 2, naam: 'Rik', kleur: '#f2b134', vorm: 'vierkant', verbinding: 'lag' },
  { slot: 3, naam: 'Sanne', kleur: '#5bd6a0', vorm: 'cirkel', verbinding: 'lost' },
];
const partners = [
  { slot: 0, tekst: 'aan het stuur', status: 'rijdt', x: 100, y: 0, zichtbaar: true }, { slot: 1, tekst: 'in een voertuig', status: 'voertuig', x: 100, y: 0, zichtbaar: true },
  { slot: 2, tekst: 'te voet', status: 'voet', x: 40, y: 30, zichtbaar: true }, { slot: 3, tekst: 'verbinding weg', status: 'weg', x: 0, y: 0, zichtbaar: false },
];

t('de lijst: jij bovenaan, daarna op plek; naam, kleur, vorm, wat ze doen, verbinding en afstand', () => {
  const r = spelersRijen({ mijnSlot: 2, roster, partners, mijn: { x: 0, y: 0, inVoertuig: false }, rtt: () => null });
  assert.deepEqual(r.map((x) => x.slot), [2, 0, 1, 3]);
  assert.equal(r[0].jij, true); assert.equal(r[0].doet, 'te voet');
  assert.equal(r[1].doet, 'aan het stuur'); assert.equal(r[1].afstandTekst, '100 m');
  assert.equal(r[3].verbindingTekst, 'weg'); assert.equal(r[3].afstand, null, 'zonder positie geen afstand');
  assert.ok(r.every((x) => x.kleur && VORM_TEKEN[x.vorm]), 'kleur is nooit het enige signaal: elke speler heeft een vorm');
});
t('wie het spel opende ziet de ping van elke gast; wie zelf in een opdracht zit staat erbij', () => {
  const r = spelersRijen({ mijnSlot: 0, roster, partners: partners.filter((p) => p.slot !== 0), mijn: { x: 0, y: 0, rijdt: true }, rtt: (s) => (s === 1 ? 34.4 : s === 2 ? 180 : null), opdracht: 'Het Loket' });
  assert.equal(r[0].naam, 'Tammo'); assert.equal(r[0].doet, 'aan het stuur · in opdracht');
  assert.equal(rijTekst(r[1]), 'Tessa · in een voertuig · goed 34 ms · 100 m');
  assert.match(rijTekst(r[2]), /hapert 180 ms/);
});
t('een gast kent alleen zijn eigen ping; neergeslagen blijft neergeslagen, ook in een opdracht', () => {
  const p = partners.map((x) => (x.slot === 0 ? { ...x, tekst: 'neergeslagen', status: 'neer' } : x));
  const r = spelersRijen({ mijnSlot: 1, roster, partners: p.filter((x) => x.slot !== 1), mijn: { x: 100, y: 0, inVoertuig: true }, rtt: (s) => (s === 1 ? 20 : null), opdracht: 'X' });
  const tam = r.find((x) => x.slot === 0); assert.equal(tam.doet, 'neergeslagen'); assert.equal(tam.ms, null);
  assert.equal(r[0].ms, 20); assert.equal(r[0].doet, 'in een voertuig · in opdracht', 'de opdracht is van jou, niet van een vaste plek (#455)');
  assert.doesNotMatch(tam.doet, /in opdracht/, 'van een andere groep ken je de opdracht niet');
});
t('afstanden: bij je, afgerond op tien meter, kilometers met een komma; rommel geeft niets', () => {
  assert.equal(afstandTekst(5), 'bij je'); assert.equal(afstandTekst(47), '50 m'); assert.equal(afstandTekst(1530), '1,5 km'); assert.equal(afstandTekst(NaN), '');
  assert.deepEqual(spelersRijen({ roster: [null, { slot: 'x' }] }), []);
});

t('een gast kent van de lijst alleen plek en personage: naam, kleur en vorm komen uit het personage', () => {
  const r = spelersRijen({ mijnSlot: 1, roster: [{ slot: 0, char: 'tammo', verbinding: 'ok' }, { slot: 1, char: 'anita', verbinding: 'ok' }, { slot: 2, char: 'rik', verbinding: 'ok' }] });
  assert.deepEqual(r.map((x) => x.naam), ['Tessa', 'Tammo', 'Rik']);
  assert.ok(r.every((x) => /^#/.test(x.kleur) && VORM_TEKEN[x.vorm]));
});

// ---- de groep van een speler (#492): de leider leidt, de deelnemer ziet zijn groep, een niet-deelnemer niets
t('de spelerslijst zet de groep bij de naam: de leider "leidt <label>", de deelnemer zijn groep, een niet-deelnemer niets', () => {
  const groepen = [
    { id: '3|Het Loket', label: 'Het Loket', leider: 0, deelnemers: [0, 2] },
    { id: '9|Kluisklus', label: 'Kluisklus', leider: 1, deelnemers: [1] },
  ];
  const r = spelersRijen({ mijnSlot: 0, roster, groepen });
  const by = (s) => r.find((x) => x.slot === s);
  assert.equal(by(0).groep, 'leidt Het Loket'); assert.equal(by(0).leidt, true, 'de gastheer leidde de groep die hij startte');
  assert.equal(by(2).groep, 'Het Loket'); assert.equal(by(2).leidt, false, 'deelnemen is niet hetzelfde als leiden');
  assert.equal(by(1).groep, 'leidt Kluisklus', 'een gast die zijn eigen groep begon is daar de leider');
  assert.equal(by(3).groep, ''); assert.equal(by(3).leidt, false, 'wie niet meedoet ziet niets');
  assert.equal(rijTekst(by(0)), 'Tammo (jij) · te voet · leidt Het Loket · goed');
  assert.equal(rijTekst(by(2)), 'Rik · onbekend · Het Loket · hapert', 'de groep komt tussen wat je doet en de verbinding');
  assert.equal(groepTekstVoor(null, 0), '');
  assert.equal(groepTekstVoor({ label: '', leider: 1, deelnemers: [1] }, 1), 'leidt de groep', 'zonder label blijft de leider zichtbaar');
  assert.equal(groepTekstVoor({ label: '', leider: 0, deelnemers: [0, 1] }, 1), '', 'zonder label en zonder leiderschap niets');
});
t('wie welke groepen kent (#492): de host alle groepen, een gast alleen zijn eigen groep, een toeschouwer niets', () => {
  const st = G.maakGroepen();
  G.begin(st, { id: '3|Het Loket', label: 'Het Loket', deelnemers: [0, 1], leider: 0 });
  G.begin(st, { id: '9|Kluisklus', label: 'Kluisklus', deelnemers: [2], leider: 2 });
  assert.deepEqual(groepenVoor({ coopRole: 'host', coopGroepen: st }, 0).map((g) => g.id), ['3|Het Loket', '9|Kluisklus']);
  // een gast kent alleen zijn eigen groep; de leider komt uit het missie-bericht van de host
  const gast = { coopRole: 'client', coopGroep: { id: '3|Het Loket', label: 'Het Loket', deelnemer: true }, coopMissie: { actief: true, id: '3|Het Loket', label: 'Het Loket', leider: 0 } };
  assert.deepEqual(groepenVoor(gast, 1), [{ id: '3|Het Loket', label: 'Het Loket', leider: 0, deelnemers: [0, 1] }]);
  const rijen = spelersRijen({ mijnSlot: 1, roster, groepen: groepenVoor(gast, 1) });
  assert.equal(rijen.find((x) => x.slot === 0).groep, 'leidt Het Loket', 'de gastheer leidt zijn groep');
  assert.equal(rijen.find((x) => x.slot === 1).groep, 'Het Loket');
  assert.equal(rijen.find((x) => x.slot === 2).groep, '', 'van een andere groep weet een gast niets');
  // een ouder bericht zonder leider: de eigen groep staat er wel, "leidt" niet (wie de leider is, weet de gast dan niet)
  const oud = { coopRole: 'client', coopGroep: { id: '3|Het Loket', label: 'Het Loket', deelnemer: true }, coopMissie: { actief: true, id: '3|Het Loket', label: 'Het Loket' } };
  assert.equal(groepenVoor(oud, 1)[0].leider, null);
  const oudRijen = spelersRijen({ mijnSlot: 1, roster, groepen: groepenVoor(oud, 1) });
  assert.equal(oudRijen.find((x) => x.slot === 1).groep, 'Het Loket');
  assert.equal(oudRijen.find((x) => x.slot === 1).leidt, false);
  assert.equal(oudRijen.find((x) => x.slot === 0).groep, '');
  // wie nee zei of nog niet antwoordde: nee is geen groep, een openstaande vraag wel
  assert.deepEqual(groepenVoor({ coopRole: 'client', coopGroep: { id: '9|Kluisklus', label: 'Kluisklus', deelnemer: false } }, 2), []);
  assert.equal(groepenVoor({ coopRole: 'client', coopGroep: { id: '3|Het Loket', label: 'Het Loket', deelnemer: null } }, 1).length, 1);
  assert.deepEqual(groepenVoor(null, 0), []);
  assert.deepEqual(groepenVoor({ coopRole: 'host', coopGroepen: null }, 0), []);
});
t('#903: de spelerslijst is een tabel met een vorm per speler en een detailpaneel met de acties (ontwerp 24-11)', () => {
  const rijen = spelersRijen({ mijnSlot: 0, roster });
  const tabel = tabelHtml(rijen, { sel: 1 });
  assert.ok(tabel.includes('<table') && tabel.includes('aria-selected="true"') && tabel.includes('data-kies="3"'), 'de lijst is een tabel, de gekozen speler is aangeduid');
  assert.equal((tabel.match(/class="ss-vorm[ "]/g) || []).length, 4, 'elke speler heeft een vorm en kleur');
  assert.equal((tabel.match(/Opende het spel/g) || []).length, 1, 'wie het spel opende staat erbij, maar maar één keer');
  const detail = detailHtml(rijen.find((x) => x.slot === 2), { rol: 'gast', openerNaam: 'Tammo' });
  assert.ok(detail.includes('ss-acties') && detail.includes('data-detail="2"'), 'de knoppen staan bij de gekozen speler');
  assert.ok(!tabel.includes('data-kick'), 'niet drie knoppen per rij: de acties staan alleen in het detail');
  assert.ok(detailHtml(rijen.find((x) => x.slot === 0), { rol: 'gast', openerNaam: 'Tammo' }).includes('Opende het spel'), 'ook het detail zegt wie het spel opende');
});

t('de lijst in beeld zet de groep bij de naam (#492)', () => {
  const rijen = spelersRijen({ mijnSlot: 0, roster });
  rijen.find((x) => x.slot === 1).groep = 'Kluisklus <b>';
  const tabel = tabelHtml(rijen, {});
  assert.ok(tabel.includes('<small class="ss-groep">Kluisklus &lt;b&gt;</small>'), 'de groep staat bij de naam, veilig geschreven');
  assert.equal((tabel.match(/ss-groep/g) || []).length, 1, 'alleen wie in een groep zit');
  const net = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8'); // bedrading: bewust bronscan (geen hub in deze test)
  assert.match(net, /groepenVoor\(world, mijnSlot\)/);
});

// Eruit zetten (#434): een knop per speler voor wie het spel opende; nooit bij jezelf, nooit voor een gast
t('eruit zetten', () => {
  const r = spelersRijen({ mijnSlot: 0, roster });
  const jij = r.find((x) => x.jij), anderen = r.filter((x) => !x.jij);
  // #1569 (ADR 0069): geen hostrecht meer; elke speler kan een stemming voorstellen, niet tegen zichzelf en niet tegen plek 0
  assert.equal(kanKickVoorstellen(jij), false);
  assert.ok(anderen.length === 3 && anderen.every((x) => kanKickVoorstellen(x)), 'ook de speler op plek 0 (ADR 0069)');
  assert.equal(kanKickVoorstellen(null), false);
  assert.match(wegMelding('stemming', 'Tammo'), /andere spelers hebben gestemd/);
  assert.match(wegMelding('verwijderd', 'Tammo'), /Tammo heeft je uit het spel gezet. Je speelt weer in je eigen spel/);
  assert.match(wegMelding('spel gestopt', 'Tammo'), /het spel gestopt/);
  // #QoL: de host rouleert de kamer meteen bij het eruit zetten, dus een kamercode in deze melding
  // was altijd al ongeldig. De gast krijgt geen code meer te zien, maar vraagt de nieuwe aan de opener.
  assert.doesNotMatch(wegMelding('verwijderd', 'Tammo', 'ABCDE-FGHJK'), /ABCDE-FGHJK/, 'geen oude kamercode meer: die is na het kicken al vervallen');
  assert.match(wegMelding('verwijderd', 'Tammo'), /Vraag Tammo om de nieuwe kamercode/, 'de gast weet wel hoe hij weer mee kan doen');
  assert.doesNotMatch(wegMelding('verwijderd', 'Tammo', 'GDE2-192.168.1.5:41000-AAAAAAAA-0000'), /GDE2|192\.168/, 'een koppelcode met een adres komt nooit in beeld');
  assert.doesNotMatch(wegMelding('spel gestopt', 'Tammo', 'ABCDE-FGHJK'), /ABCDE/, 'bij stoppen voor iedereen is er niets om opnieuw bij aan te sluiten');
});

// Alleen spelen is een gastheer-sessie van één (#554): die is geen "samen", dus geen spelerslijst, geen
// teller en geen avatar-hint alsof je meedoet. In een echte sessie blijft alles zoals het was.
t('een solo-sessie geeft geen spelerslijst, geen badge en geen avatar-hint', () => {
  const echt = { coopNet: {}, coopRole: 'host', coopSpelers: [{}, {}] }, solo = { coopNet: {}, coopRole: 'host', coopSolo: true }, gast = { coopNet: {}, coopRole: 'client', coopSolo: true };
  assert.equal(isEchteSessie(echt), true, 'een echte sessie verandert niet');
  assert.equal(isEchteSessie(solo), false, 'een sessie van één is geen samen-sessie');
  assert.equal(isEchteSessie(gast), true, 'solo geldt alleen voor de host');
  assert.equal(isEchteSessie({ coopSolo: true }), false); assert.equal(isEchteSessie(null), false);
  // de rest hangt aan dezelfde regel: Tab, de Spelers-lijst, de avatar-hint en het pauzemenu lezen isEchteSessie
  const ui = fs.readFileSync(new URL('../game/js/coopspelersui.js', import.meta.url), 'utf8'); // bedrading: bewust bronscan (DOM)
  const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  assert.match(ui, /const echteSessie = isEchteSessie;/); assert.ok((ui.match(/echteSessie\(world\)/g) || []).length >= 4, 'overlay, paneel en hint gebruiken de regel');
  assert.ok((pm.match(/isEchteSessie\(world\)/g) || []).length >= 2, 'teller en rail in het pauzemenu gebruiken dezelfde regel');
});

// #592: een spelerskleur gaat in een style-attribuut. Alleen '#rrggbb' komt door; een (aangepaste) host kan
// via het welkomstbericht geen CSS of een externe url meer in de lijst zetten.
t('spelerskleuren (#592): alleen #rrggbb komt in de lijst en in het style-attribuut', () => {
  assert.equal(veiligeKleur('#4fb3ff'), '#4fb3ff');
  assert.equal(veiligeKleur('#ABCDEF'), '#ABCDEF');
  assert.equal(veiligeKleur('red;background-image:url(https://fout)'), '#cccccc');
  assert.equal(veiligeKleur('#12345'), '#cccccc');
  assert.equal(veiligeKleur(null, '#123456'), '#123456');
  const rijen = spelersRijen({ mijnSlot: 0, roster: [
    { slot: 0, char: 'tammo', kleur: 'red;background-image:url(https://fout)' },
    { slot: 1, char: 'rik', avatar: { naam: 'Piet', kleur: 'blue;x' } },
  ] });
  assert.ok(rijen.every((r) => /^#[0-9a-f]{6}$/i.test(r.kleur)), JSON.stringify(rijen.map((r) => r.kleur)));
  assert.equal(rijen.find((r) => r.slot === 0).kleur, '#4fb3ff', 'de kleur van het personage is de terugval');
  assert.equal(rijen.find((r) => r.slot === 1).naam, 'Piet', 'de naam zelf blijft');
  assert.ok(vormHtml(rijen[0]).includes('style="color:#4fb3ff"') && !/url\(|;background/.test(vormHtml({ kleur: 'red;background-image:url(https://fout)', vorm: 'ruit' })), 'ook bij het tekenen gaat de kleur door de controle');
  const net = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8');
  assert.match(net, /leesWelkomstLijst\(s\.welcome\)/, 'het welkomstbericht wordt gevalideerd voordat het de spelerslijst wordt');
  assert.doesNotMatch(net, /world\.coopRoster = s\.welcome\.lijst/, 'de ruwe welkomstlijst komt nergens meer binnen');
});

// Review 0.62: de kop van de Spelers-lijst zei dat geld gedeeld was en dat "wie het spel
// opende" altijd de baas is. Elk van beide is onwaar: geld en spullen zijn per speler en het
// verwijderrecht hoort bij de gastheer van nu (#439), niet bij de opener.
t('de kop van de Spelers-lijst zegt wat van jou blijft en wie er mag verwijderen', () => {
  for (const rol of ['gast', 'host']) {
    const h = sessieHtml({ rol, openerNaam: 'Tammo' });
    assert.ok(h.includes('Je voortgang en je geld staan in <b>jouw eigen spel</b>'), 'geld en voortgang blijven van jou: ' + rol);
    assert.ok(!h.includes('wereld, de tijd en het geld zijn samen van de groep'), 'de oude onwaarheid is weg');
  }
  assert.ok(sessieHtml({ rol: 'host' }).includes('geen extra macht'), 'de host heeft geen extra macht (ADR 0069)');
  assert.ok(sessieHtml({ rol: 'gast', openerNaam: 'Tammo' }).includes('Dit stelt Tammo in'), 'de gast ziet wie de sessie opende');
});

console.log(`coopspelers_test: ${n}/${n} ok`);
