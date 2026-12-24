// Panelmodel (21-11, DESIGN_SYSTEM.md > Panels): Boerderij als eigen rail-item met tabs en compacte veldregels.
import assert from 'node:assert/strict';
import { PARTS, partOf } from '../game/js/menutabs.js';
import fs from 'node:fs';
import './node3d.mjs';
const { boerderijBegonnen } = await import('../game/js/boerderijui.js');
const { veldKaartHtml } = await import('../game/js/farmcards.js');

const lees = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
let n = 0;
const t = (name, f) => { f(); n++; };

t('Boerderij is begonnen zodra er een akker is gekozen of er uren zijn gewerkt', () => {
  assert.equal(boerderijBegonnen({ perceel: null, uren: 0 }), false);
  assert.equal(boerderijBegonnen({ perceel: { x: 1, y: 2 }, uren: 0 }), true);
  assert.equal(boerderijBegonnen({ perceel: null, uren: 3 }), true);
  assert.equal(boerderijBegonnen(null), false);
});

t('een veld is een kaart: stand met woord, gewas, oppervlakte, volgende stap en twee knoppen (Naar veld, Markeer op kaart)', () => {
  const html = veldKaartHtml({ id: 'zonnehoek', naam: 'Akker De Zonnehoek', statusId: 'braak', stand: 'kaal', standNaam: 'Kaal', actief: true, ha: 2.5, gewasNaam: '', planNaam: 'Aardappelen', volgende: 'Ploegen', soort: 'akker', groeit: false, groei: 0, verwachting: { kg: 1800, euro: 900 } });
  assert.match(html, /class="ds-z-kaart ds-z-kaart--recht bd-veld"/);
  assert.match(html, /2,5 ha/);
  assert.match(html, /Kaal/);
  assert.match(html, /Volgende stap/);
  assert.match(html, /<b>€900<\/b><small>ca\.<\/small>/, 'de verwachte opbrengst staat als groot getal met icoon (22-11)');
  assert.match(html, /data-bd-naar="zonnehoek" data-bd-sluit="1" aria-label="Naar veld Akker De Zonnehoek">Naar veld</, 'elke knop noemt zijn veld (schermlezer, controllerhulp)');
  assert.match(html, /data-goto="map" aria-label="Markeer Akker De Zonnehoek op kaart">Markeer op kaart</);
  assert.ok(!/role="list"/.test(lees('game/js/farmcards.js')), 'artikelen in een role=list zijn ongeldig: de container is een groep');
});

t('de bron: eigen rail-item onder Bezit, tabs in het paneel, dynamisch label, actie in Spel en zoekvenster', () => {
  const pm = lees('game/js/pausemenu.js');
  assert.deepEqual(PARTS.spelen.map((x) => x.id), ['alles', 'verhaal', 'vervoer', 'werk', 'sport', 'album']);
  assert.ok(partOf('bedrijven', 'boerderij').section === 'boerderij' && partOf('bezit', 'garage'), 'Boerderij onder Bedrijven, Garage onder Spullen (ADR 0096)');
  assert.doesNotMatch(pm, /const CHILD = \{[^}]*boerderij/);
  assert.match(pm, /'Begin je boerderij'/);
  assert.match(pm, /begonnen \? 'Boerderij' : 'Begin je boerderij'/, 'de lijst noemt het onderdeel naar de stand van het spel (review 22-11)');
  const ui = lees('game/js/boerderijui.js');
  assert.match(ui, /headChoices\(PARTS, [^)]*attr: 'data-bd'/, 'de onderdelen zijn keuzes met een teken in de kop van het blad'); // ADR 0096
  assert.match(ui, /Begin je boerderij/);
});

t('Spullen: Phosphor-pictogrammen, Enter-hint op de hoofdactie en de delen links', () => {
  const sp = lees('game/js/spullen.js');
  assert.ok(sp.includes("import { icoon } from './icons.js'"));
  assert.doesNotMatch(sp, /<svg class="pm-ic"/);
  assert.match(sp, /toets: 'ENTER'/); // de Enter-hint is een toetsplaatje (dsButtonKey, keycap.js, key_literals_test)
  assert.deepEqual(PARTS.bezit.filter((x) => x.deel).map((x) => x.deel), ['alles', 'kleding'], '[ en ] wisselt tussen de delen van Spullen');
});

console.log(`panelmodel_test: ${n}/${n} ok`);
