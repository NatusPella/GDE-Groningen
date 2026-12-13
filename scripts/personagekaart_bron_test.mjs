// De personagekaart uit één bron (#1482): de feiten staan in de dossiers (characterdossiers.js). De kaart in het verhaalscherm (characters.js: bio en relatie) en de naamkaart (storyarc_nieuw.js:
// card en bio) mogen er niet van afwijken. Deze test legt de twee teksten naast het dossier: leeftijden in woorden, plaatsen waar iemand woont of vandaan komt, en dat een naamkaart bij een
// dossier hoort. Het dossier wint altijd; wijkt een tekst af, pas de tekst aan en niet het dossier (tenzij de canon het zegt: dan staat het besluit in canonNotes).
//   node scripts/personagekaart_bron_test.mjs
import assert from 'node:assert/strict';
const C = await import('../game/js/characters.js');
const S = await import('../game/js/storyarc_nieuw.js');
const D = await import('../game/js/characterdossiers.js');

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 8).join('\n   ')); } };
const WOORD = { een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9 };
const TIEN = { twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90 };
const leeftijden = (txt) => {
  const uit = [];
  for (const m of String(txt).matchAll(/(?<![a-zë])(?:(een|twee|drie|vier|vijf|zes|zeven|acht|negen)(?:en|ën|n))?(twintig|dertig|veertig|vijftig|zestig|zeventig|tachtig|negentig)(?![a-zë])/gi)) {
    // "veertig jaar" (een duur) is geen leeftijd: een kaart noemt een leeftijd als losse eerste woorden ("Zeventig, ...") of in een compound ("Tweeënnegentig")
    const volgt = String(txt).slice(m.index + m[0].length, m.index + m[0].length + 6).toLowerCase();
    if (!m[1] && /^ jaar/.test(volgt)) continue;
    uit.push((m[1] ? WOORD[m[1].toLowerCase()] : 0) + TIEN[m[2].toLowerCase()]);
  }
  return uit;
};
const PLAATSEN = ['Paddepoel', 'Oosterpark', 'Ljouwert', 'Leeuwarden', 'Warffum', 'Veendam', 'Loppersum', 'Siddeburen', 'Lauwersoog', 'Zoutkamp', 'Pieterburen', 'Uithuizen', 'Eemshaven', 'Delfzijl', 'Winschoten', 'Westerkwartier', 'Oldambt', 'Schildersbuurt'];
const hooi = (d) => [d.homePlace, d.homeAddress, d.origin, d.work, d.employer, d.tagline, d.household].join(' ').toLowerCase();

// het dossier van een kaart: op id, of op de spreeksleutel (Stien heet in het dossier frituurmentor, speakerKey stien)
const dossierVan = (id) => D.dossierOf(id) || D.DOSSIERS.find((d) => d.speakerKey === id) || null;
// Bekende afwijkingen die een canonbesluit van de eigenaar vragen (het dossier is daar een voorstel, de naamkaart speelt al in het verhaal): Stien (naamkaart: 70, Veendam; dossier frituurmentor: Sietske, 63, Haren)
// en Anneke (naamkaart: erf bij Siddeburen; dossier: een dorp op de klei, bewust vaag). Staat een afwijking er niet meer, dan moet ze hier weg (de test zegt het); een nieuwe afwijking valt meteen op.
const BEKEND = new Set(['storyarc_nieuw.js stien: 70 tegen dossier 63', 'storyarc_nieuw.js stien: noemt Veendam', 'storyarc_nieuw.js anneke: noemt Siddeburen']);
const buiten = (fout) => ({ nieuw: fout.filter((f) => ![...BEKEND].some((b) => f.startsWith(b))) });
// de teksten per personage uit de twee andere bronnen
const teksten = [];
for (const c of C.CHARACTERS) teksten.push({ bron: 'characters.js', id: c.id, txt: [c.bio, c.relation].join(' ') });
for (const [key, k] of Object.entries(S.CHARACTERS)) teksten.push({ bron: 'storyarc_nieuw.js', id: key, txt: [k.card, k.bio].join(' ') });

t('elke naamkaart en elke kaart hoort bij een dossier (zelfde id of dezelfde naam)', () => {
  const zonder = teksten.filter((x) => !dossierVan(x.id));
  assert.deepEqual(zonder.map((x) => `${x.bron}:${x.id}`), []);
});
t('een leeftijd in woorden is de leeftijd uit het dossier', () => {
  const fout = [];
  for (const x of teksten) {
    const d = dossierVan(x.id);
    if (!d || !Number.isFinite(d.age)) continue;
    for (const a of leeftijden(x.txt)) if (a !== d.age) fout.push(`${x.bron} ${x.id}: ${a} tegen dossier ${d.age}`);
  }
  assert.deepEqual(buiten(fout).nieuw, []);
});
t('een plaats in een tekst is een plaats uit het dossier van die persoon (waar hij woont, werkt of vandaan komt)', () => {
  const fout = [];
  for (const x of teksten) {
    const d = dossierVan(x.id);
    if (!d) continue;
    const h = hooi(d);
    for (const p of PLAATSEN) if (new RegExp(`\\b(?:in|uit|bij|te) (?:de |het )?${p}\\b`, 'i').test(x.txt) && !h.includes(p.toLowerCase())) fout.push(`${x.bron} ${x.id}: noemt ${p}, het dossier niet (${d.homePlace || '-'} / ${d.origin || '-'})`);
  }
  assert.deepEqual(buiten(fout).nieuw, [], 'plaatsen wijken af: ' + fout.join(' | '));
});
t('de lijst met bekende afwijkingen klopt: elke staat er nog echt (anders weg uit BEKEND)', () => {
  const x = teksten.find((q) => q.bron === 'storyarc_nieuw.js' && q.id === 'stien'), y = teksten.find((q) => q.id === 'anneke' && q.bron === 'storyarc_nieuw.js');
  assert.ok(leeftijden(x.txt).includes(70) && dossierVan('stien').age === 63, 'Stien: leeftijd');
  assert.ok(/Veendam/.test(x.txt) && !hooi(dossierVan('stien')).includes('veendam'), 'Stien: plaats');
  assert.ok(/Siddeburen/.test(y.txt) && !hooi(dossierVan('anneke')).includes('siddeburen'), 'Anneke: plaats');
});
console.log(`personagekaart_bron_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
