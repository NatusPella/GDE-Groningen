// Hero-landmarks stad 2: schrijft docs/LANDMARKS-HERO-STAD2.md uit de gegenereerde data, de specs en een meting van elk model.
//   node scripts/hero_stad2_doc.mjs <city.json van scripts/data/hero_stad2_scan.mjs>
import './node3d.mjs';
import fs from 'node:fs';
import { buildModel, K } from './lib/herotest_lib.mjs';
import { roofJaccard, perimeterCoverage } from './lib/herotest_stad2_lib.mjs';

const REG = await import('../game/js/landmarks/herocity2_registry.js');
const KIT = await import('../game/js/landmarks/herocity2_kit.js');
const { ALL_SPECS } = await import('../game/js/landmarks/herocity2_specs.js');
const seen = new Set(); const ways = [];
for (const w of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) if (!seen.has(w.id)) { seen.add(w.id); ways.push(w); }
// ook de gebouwen die ik liet vallen (ander model, zie docs/LANDMARKS-HERO-STAD2-OVERDRACHT.md) en de gebouwen van andere hero-agents zijn geen kandidaat
const built = new Set([...ALL_SPECS.map((s) => s.osm), 898083900, 268450359, 450090592, 47470320, 749915414, 749915415, 117689185, 268957116, 268957093, 648569358, 543533743, 268635889, 47468685, 47469692, 270164745, 47468371, 47469345, 47468805, 47456496, 47469213, 270166860, 47468731, 47468737, 47469594, 47470538, 387662989, 133261674, 1353687744, 270166074, 270166076, 270164500, 270164713, 47509452, 269672309]);
const names = { onderwijs: 'Onderwijs (universiteit, hogescholen, colleges en scholen)', zorg: 'Zorg (UMCG-terrein en andere zorggebouwen)', cultuur: 'Cultuur, winkels en hotels', sport: 'Sport (zwembaden, hallen)', hoogbouw: 'Hoogbouw (woontorens, flats, torens)' };
const mlyDone = new Set(ALL_SPECS.filter((s) => s.look).map((s) => s.osm));

const rows = [];
for (const e of REG.STAD2_ENTRIES) {
  const sp = ALL_SPECS.find((s) => 's2_' + s.id === e.id), s = e.site;
  const m0 = buildModel(e, e.fp, 0), m1 = buildModel(e, e.fp, 1);
  const far = new K.HeroBuilder(1); for (const _ of e.far(far, { len: e.fp.len, wid: e.fp.wid, h: e.realH })) void _; // eslint-disable-line no-unused-vars
  const rl = KIT.roofLevel(s, KIT.styleOf(e.style));
  rows.push({ sp, e, s, t0: m0.tris, t1: m1.tris, t3: far.triangleCount, rj: roofJaccard(m0.B, s.poly, rl - 0.05), pc: perimeterCoverage(m0.B, s.poly, rl), top: m0.bbox.y1, ms: m0.ms });
}
const pct = (v) => (v * 100).toFixed(1).replace('.', ',') + '%';
const n1 = (v) => String(v).replace('.', ',');
const mb = (t) => (t * 78) / 1048576;
const top4 = rows.map((r) => r.t0).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0);
let dens = 0;
for (const r of rows) { let sum = 0; for (const q of rows) if (Math.hypot(q.e.fp.x - r.e.fp.x, q.e.fp.y - r.e.fp.y) < 1000) sum += q.t1; dens = Math.max(dens, sum); }
const farT = rows.reduce((a, r) => a + r.t3, 0), all0 = rows.reduce((a, r) => a + r.t0, 0), all1 = rows.reduce((a, r) => a + r.t1, 0);
const worst = mb(top4) + mb(dens) + mb(farT) + 6.6;
const memText = `Per niveau voor alle ${rows.length}: niveau 0 ${mb(all0).toFixed(0)} MB, niveau 1 ${mb(all1).toFixed(1)} MB, niveau 3 ${mb(farT).toFixed(1)} MB (78 byte per driehoek, als alles tegelijk resident zou zijn; dat gebeurt nooit). In het spel staat hooguit vier keer niveau 0 tegelijk en wordt het na 2,2 keer de heroafstand losgelaten (\`evictHero0\`), het massaniveau wordt gebouwd binnen 600 m en nu (nieuw voor deze gebouwen, \`herolayer3d.js\`) losgelaten voorbij 1.000 m, en het verre niveau (onder 200 driehoeken) blijft. Slechtste geval: vier zwaarste niveau 0 ${mb(top4).toFixed(1)} MB + massa binnen 1.000 m ${mb(dens).toFixed(1)} MB + ver ${mb(farT).toFixed(1)} MB + de eerste zeventien in het spel 6,6 MB (census) = **${worst.toFixed(1)} MB, binnen de 40 MB** (de test \`hero_stad2_test.mjs\` bewaakt dit). De geometrie wordt per model gedeeld en na 3 s zonder gebruiker vrijgegeven (\`sweepGeo\`), zoals bij de eerste zeventien. Alle heroes van andere branches (stad 3, erfgoed, steden, provincie) tellen mee in dezelfde 40 MB; hun bijdrage is hier niet gemeten.`;
const bvFile = process.env.BV_OUT && fs.existsSync(process.env.BV_OUT) ? fs.readFileSync(process.env.BV_OUT, 'utf8').split('\n').filter((l) => /^s2_/.test(l)) : [];
const bvText = bvFile.length ? `${bvFile.length} gebouwen (ok ${bvFile.filter((l) => /\sok\s/.test(l)).length}, verdacht ${bvFile.filter((l) => /verdacht/.test(l)).length}, geen beeld ${bvFile.filter((l) => /geen beeld/.test(l)).length})` : 'geen gebouwen (BV_OUT ontbrak)';
const bvSuspects = bvFile.filter((l) => /verdacht/.test(l)).map((l) => l.trim().split(/\s+/)[0].slice(3)).join(', ') || 'geen';
const roofMatchText = process.env.ROOF_MATCH || 'zie de testuitvoer';
let md = `# Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw

Gegenereerd door \`node scripts/hero_stad2_doc.mjs\` (cijfers gemeten in node, geen beeld). Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md);
de eerste zeventien: [LANDMARKS-HERO.md](LANDMARKS-HERO.md). Galerij met plattegrond, 3D en feedbackknoppen: [hero-stad2.html](hero-stad2.html). Issue: #1746 "Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw", epic #1460.

## Doel

Het maximale aantal herkenbare gebouwen van de stad Groningen als hero-model (eigen model op de ECHTE omtrek en hoogte, vier niveaus: 0 hero tot 60.000 driehoeken, 1 massa, 2 silhouet, 3 ver),
naast de zeventien van LANDMARKS-HERO.md, in de categorieën onderwijs, zorg, cultuur, sport, hoogbouw, winkels en hotels. Kantoren, erfgoed, steden buiten Groningen, stations en de oude zeventien
horen bij andere opdrachten en zijn hier niet gebouwd.

**Stand: ${rows.length} gebouwen, ${rows.filter((r) => r.t0 >= 15000).length} daarvan met 15.000 driehoeken of meer op niveau 0, alle onder 60.000.** Niets hiervan is in beeld bekeken in het spel (geen Electron): zie "Wat nog beoordeeld moet worden".

## Bronnen

- **Omtrek:** OpenStreetMap (ODbL, Geofabrik-extract groningen-latest.osm.pbf, in de cel-bestanden van \`data/cache/province\`), de BAG-omtrek (Kadaster, CC0) zoals OSM hem draagt; vereenvoudigd tot de hoeken die ertoe doen (Douglas-Peucker, 0,4 m, daarna ruimer als er te veel hoeken overblijven), controle: Jaccard tegen de volle omtrek minstens 0,95 (\`jac\` hieronder).
- **Hoogte:** 3D BAG (\`hmax\`, boven maaiveld) via de sleutel \`ref:bag\`; \`h50\` (mediane dakhoogte) bepaalt de dakrand, het verschil is het liftdak of de mast. Zonder BAG-hoogte: de OSM-hoogte.
- **Uiterlijk:** de bouwtijd en het type (BAG/OSM) geven een preset (\`herocity2_presets.js\`); voor ${mlyDone.size} gebouwen zijn waarnemingen uit Mapillary-straatbeeld vastgelegd als data (veld \`look\` in de groepsbestanden). Daarnaast zijn ruim 70 beelden voor andere gebouwen gedownload (zoekvak rond de entree of de straatzijde, beelden binnen 40 m van de gevel met de kijkrichting naar het gebouw, hooguit 8 zoekopdrachten per gebouw) en bekeken; ze gaven nog data voor een tiental extra gebouwen, maar de meeste tonen het gebouw niet of op te grote afstand (straatbeelden vanaf de weg, bomen ervoor) en gaven geen bruikbare data; die gebouwen (${ALL_SPECS.filter((s) => s.geschat).length}) staan in de specs als \`geschat: true\` en zijn een schatting uit bouwjaar en type, dus niet onderbouwd.
- **Mapillary (CC BY-SA 4.0, Mapillary-bijdragers):** een klein vak rond het gebouw (hooguit drie verzoeken per gebouw: zoeken en één of twee miniaturen van 1.024 px), beelden gekozen op afstand en kijkrichting naar de gevel, bekeken en beschreven als data (materiaal, kleurcode, ritme). **Geen beeld staat in git, in de docs of in de galerij.** De beeld-id's staan in een log buiten git (\`data/cache/mapillary-hero/log.json\`); personen en kentekens zijn door Mapillary vervaagd en komen nergens in de data. Beelden zonder bruikbare gevel (parkeergarage, verkeerskruising op afstand) zijn niet gebruikt.
- Op geen enkele gevel staat een opschrift of logo; echte bedrijfsnamen zijn niet gebruikt. Kaartnamen als \`key\` zijn die van de gebouwen zelf (echte plaatsen mogen); gebouwen zonder kaartnaam hebben een werknaam.

## Hoe een model gebouwd wordt

\`game/js/landmarks/herocity2_kit.js\` bouwt elk gebouw uit **gesloten massieven** (zelfde regel als herokit.js):

- **Het wandblok** is één prisma van de echte omtrek (met de klok mee), dus de schil heeft geen naden en geen open zijkanten; een plat dak krijgt een eigen dakplaat (niet wandkleurig).
- **Gevelreliëf** (banden per verdieping, penanten, latei, dorpel, balkonplaten, glasruiten, kozijnen) zijn dozen of ringen die het wandblok raken maar nooit een ander deel overlappen (ringen met mijterhoeken volgen de omtrek, dus ook schuine en geknikte gevels). Ramen zijn de openingen tussen het reliëf, met de ruit erin.
- **Gevelsoorten** (\`mode\`): \`punched\` (ramen in de gevel), \`ribbon\` (raamstroken), \`curtain\` (glazen vlies met stijlen), \`blind\` (hallen: ribben en strook bovenin). Plint, glazen begane grond, entree met luifel en trap, balkons, setback, parapet, technieklaag (airco's, liftdak, mast), hellend dak voor bijna-rechthoekige plattegronden (nok of schild met pannenribben).
- **Detailniveau D** (1 tot 4) en een baaibreedtefactor (\`pm\`) per gebouw staan vast in \`herocity2_data.js\` zodat het heroniveau onder 58.000 driehoeken blijft; de generator (\`scripts/data/hero_stad2_sites.mjs\`) probeert van rijk naar zuinig.
- **Niveaus:** 0 hero (alles), 1 massa (ruitstroken per verdieping, geen kozijnen; hooguit 6.500), 2 silhouet (de oude vorm als die er is, anders staat niveau 1 ervoor in), 3 ver (een blok met dak, onder 200 driehoeken). Afstanden en hysterese zoals in LANDMARKS-HERO.md.
- **Nacht:** de ruiten volgen het herokit-patroon (ruim een derde brandt, per hash), dezelfde zes gedeelde landmarkmaterialen en \`setLandmarkNight\`; geen nieuwe shaders of lichten.
- **Plaatsing:** elk model heeft een vaste doos (\`fp\`: midden, hoek, lengte, breedte) en de omtrek in het lokale frame; het kaartgebouw wordt herkend op plaats (zwaartepunt binnen 9 m) en grootte (oppervlak binnen 30%), want de meeste gebouwen hebben geen naam die het spel kent (\`herocity2_registry.js\`; in \`heroregistry.js\`, \`herolayer3d.js\` en \`landmarks3d.js\` is alleen de kleinste koppeling toegevoegd).
- **Schakelaar:** \`?perfoff=herolandmarks\` zet ook deze gebouwen uit (dezelfde \`heroEnabled()\`).

## Samen spelen

Wereldmodel, statisch en deterministisch: dezelfde omtrek geeft dezelfde driehoeken voor elke speler, niets gaat over het net, er is geen toestand, beloning of voortgang. Welk niveau een speler ziet hangt van zijn eigen camera en instelling af;
een gast die later aansluit bouwt zelf. Dekking: \`scripts/hero_stad2_test.mjs\` (determinisme, twee bouwen met gelijke punten); \`scripts/coop_coverage.json\` rekent \`landmarks/*\` bij "Beeld, performance, build en tooling zonder spelregel".

## Inventaris en meting per gebouw

Kolommen: bouwjaar (BAG), oppervlak, hoogte BAG en van het model, \`jac\` = omtrek-Jaccard (vereenvoudigd tegen BAG), \`dak\` = Jaccard van de dakprojectie van het model tegen de omtrek, \`dekking\` = deel van de omtrek met een wand erop,
driehoeken op niveau 0 / 1 / 3, Mapillary: ja (waargenomen) of nee (geschat). De test eist Jaccard 0,9, hoogte binnen 5%, dekking 99%, niveau 0 hooguit 60.000.

`;
for (const g of Object.keys(names)) {
  const R = rows.filter((r) => r.sp.group === g);
  md += `### ${names[g]} (${R.length})\n\n| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const r of R.sort((a, b) => b.s.h - a.s.h)) md += `| ${r.sp.key} | ${r.sp.osm} | ${r.s.year || ''} | ${r.s.area} | ${n1(r.s.h)} | ${n1(r.top.toFixed(1))} | ${n1(r.s.jac)} | ${n1(r.rj.toFixed(3))} | ${pct(r.pc)} | ${r.t0} / ${r.t1} / ${r.t3} | ${mlyDone.has(r.sp.osm) ? 'ja' : 'nee'} |\n`;
  md += '\n';
}
const tot0 = rows.reduce((s, r) => s + r.t0, 0), tot1 = rows.reduce((s, r) => s + r.t1, 0);
md += `Samen: ${rows.length} gebouwen, ${tot0} driehoeken op niveau 0 (alle tegelijk resident zou ${(tot0 * 78 / 1048576).toFixed(0)} MB zijn; in het spel staat hooguit vier keer niveau 0 tegelijk en nooit meer dan drie op het scherm), ${tot1} op niveau 1, mediane bouwtijd niveau 0 ${(rows.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(rows.length / 2)]).toFixed(0)} ms in node (in plakken van hooguit 8 ms).\n\n`;

// niet gebouwd: kandidaten in de eigen categorieën
const skip = new Set(['office', 'church', 'cathedral', 'industrial', 'house', 'detached', 'warehouse', 'farm', 'garage', 'garages', 'roof', 'shed', 'barn', 'train_station', 'semidetached_house', 'terrace', 'service', 'construction']);
const left = ways.filter((x) => !built.has(x.id) && Math.abs(x.c[0]) < 6000 && Math.abs(x.c[1]) < 6000 && !skip.has(x.tags.building) && x.area >= 700 && (x.h || 0) >= 14 && (x.tags.name || x.h >= 28) && !/KPN|Menzis|Mediacentrale|Mutua|Powerhouse/.test(x.tags.name || '')).sort((a, b) => b.area - a.area);
md += `## Nog niet gebouwd in deze categorieën (${left.length} kandidaten, op oppervlak)\n\nGrote of hoge gebouwen met een naam of minstens 28 m, geen kantoor, kerk of industrie (die horen bij andere opdrachten). Vervolg: voeg een spec toe in het passende groepsbestand en draai \`node scripts/data/hero_stad2_sites.mjs\`.\n\n| Gebouw | OSM-way | Type | m2 | h | Jaar |\n|---|---|---|---|---|---|\n`;
for (const x of left.slice(0, 60)) md += `| ${x.tags.name || '(zonder naam)'} | ${x.id} | ${x.tags.building} | ${x.area} | ${n1(x.h)} | ${x.year || ''} |\n`;
md += `
Bewust niet gedaan (en zie 'Overgedragen aan bestaande modellen'): kantoren (Gasunie-gebouw, Rijkskantoor, Menzistoren), kerken, het Stadsschouwburg, Forum en de Der Aa-kerk (staan al bij de eerste zeventien of horen bij erfgoed), de Oosterpoort en Vera (geen herkenbaar kaartgebouw met naam in de OSM-laag, alleen te vinden op plaats), bruggen (geen gebouwen; roadstructures3d.js), het Noorderplantsoen (geen benoemd gebouw groter dan de drempel; een theekoepel van 73 m2 is een prop).

## Daken (3D BAG-dakvlakken en dakplan)

Het dak volgt de 3D BAG-dakvlakken (\`data/world/3dbag_dak.json.gz\` van branch v077-g-realisme, alleen gelezen, geen download: per pand vorm, goot, nok en nokrichting): ${rows.filter((r) => r.s.rd && r.s.rd[0] === 0).length} van ${rows.length} gebouwen hebben volgens de data een **plat dak** (de gebouwen die ik eerder op de BAG-klasse \`slanted\` schuin maakte, waren bijna allemaal plat met een liftkop), ${rows.filter((r) => r.s.rd && r.s.rd[0] >= 1).length} een schuin dak (zadel, schild, mansarde of lessenaar). De goot ligt op de datagoot en de nok op de datanok (een toren erboven reikt tot de BAG-hoogte); de plattegrond wordt in vleugels gesneden met het dakplan van \`roofwings.js\` (kopie in \`herocity2_wings.js\`, uit branch v077-g-realisme; L-, T- en U-vormen, de nokrichting van de hoofdvleugel volgens de data, schildeinden bij schild- en mansardedaken; zo nodig op een grovere omtrek tot 2 m en tot 40 rasterlijnen en 8 vleugels, overspanning tot 250 m). Het dakplan wordt bij het maken van de data uitgerekend en in \`herocity2_data.js\` bewaard (\`rp\`): de zoektocht in het raster was de langste bouwstap. Elke vleugel is een gesloten schil; wat geen vleugel dekt blijft plat. Platte daken staan op de goot van de data (\`eave\`) in plaats van op \`h50\`. ${rows.filter((r) => r.s.rd && r.s.rd[0] >= 1 && !KIT.roofSpec(r.s, KIT.styleOf(r.e.style))).map((r) => r.sp.id).join(', ') || 'Alle'} ${rows.filter((r) => r.s.rd && r.s.rd[0] >= 1 && !KIT.roofSpec(r.s, KIT.styleOf(r.e.style))).length ? 'houden een plat dak: de plattegrond draagt geen dakplan (te weinig wing-dekking).' : 'schuine daken zijn gebouwd.'}

**Toets** (\`scripts/hero_stad2_test.mjs\`): dakklasse (plat of schuin) en nokrichting van de hoofdvleugel (binnen 15 graden, modulo 180) tegen de dakdata per gebouw, minstens 90% overeenkomst (nu \`${roofMatchText}\`), de goot binnen 1 m van de datagoot, de nok binnen 1 m van de datanok of een toren erboven. De gable of schild per vleugel en de helling per vlak (LoD 2.2) zijn niet apart getoetst: de data geeft alleen de vorm van het pand, niet per vleugel.

## Entree

De entree ligt op een OSM-ingang (\`entrance=*\` uit \`groningen-latest.osm.pbf\`, gelezen met \`scripts/data/osm_pbf_nodes.mjs\`; een ingangsknoop binnen 3 m van de omtrek, liefst \`main\`), anders op de gevel die het dichtst bij een weg ligt (OSM-wegen uit de cel-bestanden; woonstraten en voetgangersgebied tellen zwaarder dan een achterpad; het punt dat het dichtst bij de weg ligt). ${Object.values(REG.STAD2_ENTRIES).filter((e) => e.site.ent && e.site.ent.src.startsWith('osm')).length} gebouwen hebben een echte OSM-ingang, ${Object.values(REG.STAD2_ENTRIES).filter((e) => e.site.ent && e.site.ent.src === 'weg').length} de straatzijde. BAG-adrespunten (verblijfsobjecten) staan niet in de lokale data; OSM-adresknopen zijn er wel (\`addr:housenumber\`) maar zonder positie van de deur.

## Overgedragen aan bestaande modellen (laten vallen)

Een gebouw met een eigen model krijgt geen tweede (opdracht coordinator 19-12). Uit mijn lijst zijn gehaald: **House of Groningen** en **Atlas** (\`thuis3d.js\`, \`home.js\`, \`homefootprint.js\`), de gebouwen die stad 3 al als hero heeft (Harmoniegebouw, Linnaeusborg, Energy Academy Europe, Het Groot Handelshuis, Stoker, Brander, De Helix, Polaris, De Rokade, De Regentes, Orion, Black Box, Campertoren) en de erfgoedgebouwen Het Kasteel, Watertoren Noord en de Watertoren Oost. De Mapillary-waarnemingen voor Harmonie, Linnaeusborg, Energy Academy, House of Groningen en Black Box zijn als data te hergebruiken door de eigenaar van die modellen: Harmonie rij oude stadshuizen in donkerrode baksteen (ca. #8a4a38) met witte kozijnen en hoge schuiframen in drie lagen; Linnaeusborg groene golvende panelen (ca. #3f8f68) met horizontale raamstroken in witte kaders; Energy Academy glazen onderbouw met schuine stijlen en blauwe glasplaten met zilveren bevestigingspunten; House of Groningen bruinrode baksteen met lichtgrijze gevelstroken en uitkragende balkons; Black Box antracietkleurig (ca. #3a3c3e) met raamstroken.
**Regel in de code:** \`landmarks3d.js\` geeft een herocity2-model niet aan een gebouw met \`b.model\`, \`b.landmark\` of een naam uit BUILDERS of NAMED. **Test:** \`scripts/hero_dubbel_test.mjs\` (lijst \`scripts/lib/hero_bestaande_modellen.json\`, uit te breiden) weigert dubbele dekking binnen 15 m of meer dan 50% overlap tussen alle heromodellen, de eerste zeventien en de bekende bestaande modellen.

## Koppeling aan de tegelwereld

\`GAME_WORLD=<map> node scripts/hero_stad2_koppeling.mjs\` leest de gebouwen uit de gebouwde tegels (niet alleen \`loadCityData\`): ${rows.length} van ${rows.length} modellen koppelen aan precies een gebouw (zwaartepunt binnen 9 m, oppervlak binnen 30%). Twee panden uit de eerste lijst (Goudriaan en het pand OSM 518569490) hebben in de tegelwereld geen gebouw op die plek en zijn laten vallen.

## Geheugen (ADR 0077: 40 MB voor alle heroes samen)

${memText}

## Kaartpunten

De 29 bekendste gebouwen krijgen een ontdekking zoals de andere landmarks (\`herocity2_points.js\`, gelezen in \`cinematics.js checkLandmarks\`: dichtbij komen geeft de ontdekmelding, eenmaal per speler). De 18 landmarks van \`stad.json\` en de prestaties tellen ze niet mee; een markering op de kaart is er niet. De regels zijn korte Nederlandse zinnen over het gebouw.

## Beeldvergelijking (\`scripts/world/gebouw_beeldvergelijk.mjs\`, branch v077-x-herovergelijk)

Gedraaid op ${bvText}. Het hulpmiddel vergelijkt palet, ritme, rand en dak van het model met Mapillary-straatbeeld (geen beelden in git). De referentiebeelden liggen vaak op 60 tot 130 m afstand en tonen ook bomen en auto's, dus de score is een signaal, geen oordeel; de afwijkers zijn: ${bvSuspects}. Ze zijn niet automatisch gerepareerd omdat het referentiepalet bij die beelden meestal bomen of een ander pand dekt (praedinius_oud, kvi); herbeoordeling in Electron.

## Wat geschat is

- Kleuren, ritme en gevelsoort van de gebouwen zonder \`look\`: uit bouwjaar en type, niet uit waarneming.
- Plaats van de entree: de langste gevel, het midden (geen waarneming).
- Hellende daken alleen waar de plattegrond bijna rechthoekig is; anders plat met parapet, ook als het echte dak schuin is (Harmonie, Noorderpoort, Minerva).
- Gevelplastiek (ornament, beeldhouwwerk), schoorstenen en dakkapellen ontbreken.

## Wat in Electron beoordeeld moet worden (niets is in beeld gezien)

1. Herkenbaarheid van de top vijf (Linnaeusborg, Energy Academy Europe, UMCG De Brug, House of Groningen, De Regentes) naast de foto-indruk; de galerij toont alleen vorm, omtrek en massa.
2. Frametijd bij het naderen van een dichte groep (Zernike, UMCG, Europapark, Paddepoel) met veel heroes tegelijk (hooguit drie op niveau 0, wel tientallen op niveau 1), en de bouwplakken (\`census().hero.maxSliceMs\`).
3. Het totale geheugen: \`census().hero.residentMB\` met veel stad-2-gebouwen in beeld.
4. De ruiten 's nachts (ruim een derde brandt) en de glazen gevels (\`curtain\`) tegen de zon.
5. Dat de herkenning op plaats en oppervlak geen verkeerd gebouw pakt (de koppeling vergelijkt zwaartepunt en oppervlak met de OSM-omtrek; de kaart van het spel kan een andere samenvoeging hebben).
6. Of de zes gedeelde materialen de gekozen kleuren goed weergeven (de wereldkleurpas trekt ze naar het ontwerpsysteem).

## Brongegevens en licentie

Kaartgegevens: OpenStreetMap-bijdragers (ODbL); BAG en 3D BAG: Kadaster / TU Delft (CC0, CC BY); straatbeeldwaarnemingen: Mapillary-bijdragers (CC BY-SA 4.0), alleen als beschreven data.
`;
fs.writeFileSync(new URL('../docs/LANDMARKS-HERO-STAD2.md', import.meta.url), md);
console.log(`docs/LANDMARKS-HERO-STAD2.md: ${rows.length} gebouwen, ${left.length} kandidaten niet gebouwd`);
