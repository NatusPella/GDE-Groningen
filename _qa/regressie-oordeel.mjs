// Oordelen per camerapunt voor de beeldregressie van 24-11 (niet in git).
import fs from 'node:fs';
const R = 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/agent-ae18073f807d75715/_qa/regressie-24-11';
const v = JSON.parse(fs.readFileSync(`${R}/vergelijking.json`, 'utf8'));
const rij = Object.fromEntries((v.rijen || v).map((r) => [r.id, r]));
const drie = (id) => [
  { pad: `${R}/ref/${id}.png`, bijschrift: 'referentie (23-11, e24cbae81)', voor: true },
  { pad: `${R}/nieuw/${id}.png`, bijschrift: 'nieuw (24-11, f6d27d08c)' },
  { pad: `${R}/diff/${id}.png`, bijschrift: 'diff (rood: slecht blok, oranje: twijfel)' },
].filter((b) => fs.existsSync(b.pad));
const cijfer = (id) => { const r = rij[id]; return r && r.ssim !== undefined ? `SSIM ${r.ssim}, ${(r.aandeelSlecht * 100).toFixed(1)}% slechte blokken (${r.staat}). ` : `${r ? r.staat : ''}. `; };
const items = [];
const add = (id, titel, oordeel, reden) => items.push({ issue: id, titel, vraag: cijfer(id) + (rij[id] && rij[id].redenen ? rij[id].redenen.join('; ') : ''), oordeel, reden, beelden: drie(id) });
add('filmpje-opening-a', 'Openingsfilmpje, 2 s', 'bedoeld', 'De opening is opnieuw opgebouwd: op 2 s staat nu een straatshot langs de gracht (letterbox, overslaanhint) in plaats van de titelkaart. Geen fout in het beeld; wel ververst de referentie hier pas als de opening vastligt. Let op: op 2 s en 7 s staat bijna hetzelfde shot, dus het punt op 7 s zegt weinig extra (kies een ander tijdstip).');
add('filmpje-opening-b', 'Openingsfilmpje, 7 s', 'bedoeld', 'Zelfde oorzaak als op 2 s: de titelkaart staat niet meer op 7 s; nieuw is hetzelfde grachtshot als op 2 s. Geen kapot beeld.');
add('stad', 'De stad van boven', 'regressie', 'Bedoeld: de verre stad is nu gevuld (Hoog 350 m, LOD): achter de Martinitoren en rechts staan meer gebouwen. Maar: het ronde gebouw rechts (eerst lichte gevel met bogen) is nu een bakstenen cilinder met een dicht wit stippenpatroon, en veel verre bakstenen gevels krijgen hetzelfde witte stippelruis (moiré of billboardtextuur). Dat ziet eruit als een fout; laten bekijken door wie de LOD/billboards of de verweerde gevels bouwde.');
add('grote-markt', 'Grote Markt', 'bedoeld', 'Zelfde camera; het verschil zit in de verre rand (meer gebouwen achter de toren en rechts, LOD op 350 m) en kleine verschuivingen in daken en bomen. De voorgrond is gelijk. De witte stippels op verre baksteen zijn hier ook te zien (zie stad).');
add('martinitoren', 'Martinitoren', 'ruis', 'Het grootste verschil is de kleur: de referentie had een rode zweem over lucht en gevels, het nieuwe beeld heeft een neutrale blauwe lucht. Gebouwen staan gelijk. Daarnaast verre stad gevuld, met enkele egale lichtgrijze blokken op de achtergrond (verre LOD). Waarschijnlijk een wijziging in kleur of zon (wereldkleur, wolken), geen fout; de rode zweem in de referentie was eerder de afwijking.');
add('appartement', 'Appartement (House of Groningen, Paddepoel)', 'bedoeld', 'Torens en voorgrond gelijk; nieuw zijn bomen en huizen aan de horizon (zichtafstand Hoog 350 m, LOD). Verbetering.');
add('garage', 'Garage (pauzemenu)', 'ruis', 'Binnen de drempel; alleen kleine verschillen in het 3D-voorbeeld.');
add('kaart', 'Kaart, zoom 3', 'ruis', 'Binnen de drempel.');
add('hud-rijden', 'HUD tijdens het rijden', 'ruis', 'De wereld is gelijk. Het verschil zit in de HUD-inhoud: de tipkaart noemt nu de Martinikerk (1 van 349 kerken) in plaats van de toren, met een rode kop, en staat lager en meer naar binnen; de doelbalk heeft een tweede regel "Volg de gele route naar de marker". Geen fout in het beeld; wel even kijken of de tipkaart op die plek bedoeld is (hij staat nu naast in plaats van boven de doelbalk).');
add('minimap', 'Minikaart', 'ruis', 'Binnen de drempel.');
items.push({ issue: 'laadscherm', titel: 'Laadscherm (reizen naar de Martinitoren)', vraag: 'Nieuw punt; nog geen referentie.', oordeel: 'puntfout', reden: 'Het punt draait nu zonder fout, maar het beeld toont de wereld bij de Grote Markt (Tammo, HUD) en geen laadscherm: het laadscherm staat niet in beeld als de foto valt (waarschijnlijk sluit het meteen omdat de plek al geladen is). Niet als referentie gebruiken; het punt in camerapunten.page.js moet het scherm vasthouden (zoals menufoto.page.js met een kopie).', beelden: [{ pad: `${R}/nieuw/laadscherm.png`, bijschrift: 'nieuw: geen laadscherm in beeld' }] });
const soorten = { bedoeld: ['ok', 'bedoelde verbetering'], ruis: ['grijs', 'ruis'], regressie: ['fout', 'regressie (fout)'], puntfout: ['let', 'punt werkt niet'] };
fs.writeFileSync('regressie-oordeel.json', JSON.stringify({
  titel: 'Beeldregressie 24-11: integratie-0.66 (f6d27d08c) tegen de referentie van 23-11',
  inleiding: '<p>Eén run van <code>scripts/kwaliteit/beeldregressie.mjs --run</code> op 1920x1080 met vaste seed, klok 13 uur en helder weer, gestaged met de prebuilt wereld. Per punt: referentie, nieuw beeld en diff, met een voorlopig oordeel. De referenties zijn NIET ververst. Het rapport van de machine zelf: <a href="../../_qa/regressie-24-11/rapport.html">rapport.html</a>.</p>',
  soorten, items,
}, null, 1));
console.log(items.map((i) => `${i.issue}: ${i.oordeel}`).join('\n'));
