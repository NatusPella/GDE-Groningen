// De lijst build-only modules (scripts/lib/buildonly.mjs, #103) klopt met de importgrafiek:
// elk genoemd bestand bestaat, wordt door het spel nooit geladen, en geen meegeleverde
// module importeert er een. Nieuwe bouw-only modules moeten op de lijst of in KEEP (met reden).
//   node scripts/buildonly_test.mjs
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { BUILD_ONLY, DEV_ONLY } from './lib/buildonly.mjs';

// bouw-only volgens de grafiek maar bewust niet uitgesloten
const KEEP = {
  'openinghours.js': 'echte data v077 (d-stad): de openingstijden van OSM (opening_hours) als pure parser en controle; de aansluiting op de winkeldeuren volgt in een latere ronde (scripts/openinghours_test.mjs)',
  'openingreal.js': 'echte data v077 (d-stad): de echte openingstijden per betreedbaar pand uit data/openingstijden.json; de aansluiting op de winkeldeuren volgt in een latere ronde (scripts/openingreal_test.mjs)',
  'bewegingmachines.js': 'animatie v077 (#1605): de animatietabel als toestandsmachine voor de test, pure logica; het spel speelt de animaties nog uit animovergangen.js (scripts/bewegingmachines_test.mjs)',
  'interiorminimum.js': 'interieurs v077 (#1694, #1554): wat er in elke soort zaak minstens moet staan, als pure data en controle; alleen de test legt hem over alle hallen (scripts/interior_minimum_test.mjs)',
  'lijnbussen.js': 'loopbanen v077 (#1375): de vaste lijndienst op de echte bussen als pure logica; de aansluiting op het verkeer en de busbijbaan volgt (scripts/lijnbussen_test.mjs)',
  'thuiskeuze.js': 'loopbanen v077 (#1372, #1373): de hoeve en het museum als thuis kiezen, pure laag tussen homegrowth.js en homebase.js; het scherm volgt (scripts/thuiskeuze_test.mjs)',
  'gebouwregister.js': 'wereld v077 (ADR 0090): het ene gebouwregister (sleutel, voorrang gameplay > hero > kit > top5000 > profiel, dubbel()) als pure logica; de bronnen sluiten zich aan na de hero-merge (scripts/gebouwregister_test.mjs, scripts/hero_dubbel_test.mjs)',
  'positieid.js': 'wereld v077 (#1184): stabiel id uit de positie met migratie van oude ids als pure logica; de aansluiting op de plaatsing en de save volgt (scripts/positieid_test.mjs)',
  'animmachine.js': 'animatietabel als toestandsmachine (#1605): de toetsmodule voor animstate.js (scripts/animmachine_test.mjs); het spel zelf draait animstate.js direct',
  'homeplans.js': 'verhaal pakket D (#1372): het plan van de hoeve en het museum als pure gegevens en geometrie naast flatbuilding.js; de aansluiting op home3d.js vraagt een beeldronde (scripts/homeplans_test.mjs)',
  'flatbuilding.js': 'woontorens (#1556): gebouwmodel en voetafdruk als pure logica voor de audit en tests; home.js leest alleen homefootprint.js (docs/FLATS-ONTWERP.md)',
  'startschermen.js': 'S14 (#1595, #1615): het plan voor hoogstens twee keuzeschermen bij de start als pure gegevens; de aansluiting op startscreen.js vraagt een beeldronde (scripts/startschermen_test.mjs, docs/BESLUITEN-0.72.md)',
  'flatnav.js': 'woontorens (#1556): trap, lift, bezoeken en de eigen woning als pure logica; de koppeling met home.js, de opening en de interieurbouw volgt (docs/FLATS-ONTWERP.md)',
  'samenhub.js': 'oude Samen-hub (stappen en overzicht): de nieuwe wizard (multiplayerwizard.js, samen-flow-ux 22-11) neemt zijn plaats in; opruimen volgt zodra de hub nergens meer naar verwijst',
  'samenhubui.js': 'oude Samen-hub (scherm): zie samenhub.js; opruimen volgt met de wizard',
  'startwoningui.js': 'losse startwoningkaart (#1409): vervangen door het verenigde nieuw-spel-instelscherm (newgamesetupui.js); blijft voor scripts/startwoning_test.mjs en scripts/beeld/ui_scenes.mjs',
  'storymultiplayer.js': 'Samen-regels per verhaaltussenstap (samen-verdiepen, #1159): data voor docs en tests; de koppeling met het Meedoen-venster volgt',
  'storysteps.js': 'verhaalbijbel 28-11 (#1359, #1360): het doorlopende stappenplan H1 tot H16 als gegevens met pure lezers; het levende verhaal (storyarc_nieuw.js) draait er nog niet op, alleen de tests en de docs lezen het',
  'storyareas.js': 'verhaalbijbel 28-11 (#1361): de vier verhaalgebieden als gegevens en pure regels; de koppeling met kaart en poort volgt',
  'loopbaanhandel.js': 'loopbanen (#1380, deel 3): handel tussen spelers als pure logica, nog niet aan het spel of het net gekoppeld (scripts/loopbaanhandel_test.mjs)',
  'bezitbeheer.js': 'epic Bezit (#1095): het beheerscherm voor bedrijven; de aansluiting op het pauzemenu volgt',
  'homebase.js': 'verhaal-epic (#1121): thuis per verhaalstap; de koppeling aan home.js, slapen, de kast en de interieurs volgt zodra epic-interieurs en epic-kleding gemerged zijn',
  'voetbalclub_bezit.js': 'voetbalcarrière (#1131): de koppeling met Bezit (clubeigendom) volgt in de epic Bezit',
  'voetbalsamen.js': 'voetbalcarrière (#1131): de koppeling met Samen spelen (beloning per speler) volgt',
  'beginschermwenk.js': 'web op de telefoon (#1610): de beginschermwenk: pure beslissing en telling, getoond in het hoofdmenu van de webversie (launchchoiceui.js, scripts/beginschermwenk_test.mjs)',
  'cooproles.js': 'coop (#95) wordt nog aangesloten',
  'coopstate.js': 'coop (#95) wordt nog aangesloten',
  'treincoop.js': 'coop (#444): de rollen in de trein, wordt nog aangesloten op de coöp-laag',
  'cutpreview.js': 'game/cutpreview.html is een meegeleverde ontwikkelpagina',
  'ds-galerij.js': 'game/ds-galerij.html is een meegeleverde ontwikkelpagina (designsysteem, #980)',
  'inputglyphs.js': 'toets- en knopglyphs (Kenney, CC0): wordt gebruikt door de designsysteemgalerij, de koppeling aan het spel volgt',
  'inputglyphs_data.js': 'gegevens voor inputglyphs.js',
  'cutpreviewui.js': 'game/cutpreview.html is een meegeleverde ontwikkelpagina',
  'modelquality.js': 'kwaliteitsnorm voor modellen (29-11): de audit (animal_quality_audit.mjs, propquality_test.mjs) en marketprops.js lezen hem; het spel zelf laadt hem niet',
  'chaptermilestones.js': 'mijlpaal per hoofdstuk als data (bijbel 28-11, 29-11): docs en tests lezen hem; de koppeling met het hoofdstukscherm volgt',
  'hintregistry.js': 'hintregistratie per scherm (29-11, controllerhints): de tests dekken hem; de koppeling met de hintlaag volgt',
  'storysteps_depth_city_air.js': 'plan van de verdieping H10, H11, H16 en Lucht (29-11): data voor storysteps.js, dat zelf nog niet in het spel draait (zie storysteps.js)',
  'scheduledline.js': 'wagenpark (#1375): de vaste lijndienst van een crew als pure logica (scripts/crewroles_test.mjs); de koppeling met de busdienst en het net volgt',
  'woonpalet.js': 'woning (#1424): zomerse kleurpaletten per sfeer als gegevens (scripts/woonpalet_test.mjs); de koppeling met startwoning.js en de interieurbouwer volgt',
  'papi.js': 'PAPI (#1635): de vier lampen van de glijhoek als pure functies (scripts/papi_test.mjs); de lampen in beeld volgen later',
  'stoplichtsprint.js': 'stoplichtsprint (#1155, pakket 2): de regels van de dragrace als pure logica (scripts/stoplichtsprint_test.mjs); de activiteit met route, lichten en camera volgt',
  'zomeravondreeks.js': 'Zomeravondreeks (#1155, pakket 2): de ladder van vijf races als data en pure regels (scripts/zomeravondreeks_test.mjs); de routes zijn nog niet getekend, de koppeling volgt',
  'storysteps_loopbanen.js': 'plan van de twintig loopbaandiensten (29-11): data voor storysteps.js, dat zelf nog niet in het spel draait (zie storysteps.js)',
  'fotodoel.js': 'foto als speldoel (#1678, #1685): wat een foto vertelt als pure regels (scripts/fotodoel_test.mjs); de koppeling met de fotomodus staat in fotodoellive.js (#1626)',
  'phonediensten.js': 'telefoondiensten (#1685): auto, boot, heli en taxi laten komen als pure plannen (scripts/phonediensten_test.mjs); de taxicentrale staat in de telefoon (telefoondienstlive.js, #1626)',
  'recordsbord.js': 'records van medespelers (#1672): pure regels, de aanroeper en het protocolkanaal volgen (scripts/recordsbord_test.mjs)',
  'thermiek.js': 'thermiekbellen (#1693): lift en wijzer als pure functie van plek, speldag en uur (scripts/thermiek_test.mjs); de aansluiting op de vliegmodellen volgt',
  'werkcruise.js': 'werkcruise (#1633): de trekker houdt de werksnelheid vast als pure regel per speler (scripts/werkcruise_test.mjs); de aansluiting op de voertuiglus volgt',
  'hogeplekken.js': 'wereld (#1641): hoge plekken in het vlakke land vinden met een hoogtevraag als pure speurder; de aansluiting op de plaatsing van uitkijkpunten volgt (scripts/hogeplekken_test.mjs)',
  'wijkklussen.js': 'klussenbord per wijk (#1671): pure regel op districtAt (scripts/wijkklussen_test.mjs); het klussenbord in de telefoon gebruikt hem (phone.js wijkKlusActie, #1671)',
};

// Het rapport gaat via een tijdelijk bestand, niet via stdout: op de Linux-runner kwam de pijp
// verminkt terug (Unterminated string in JSON, #140) terwijl Windows goed ging.
const tmpJson = path.join(os.tmpdir(), `gde-dead-${process.pid}.json`);
let report;
try {
  execFileSync(process.execPath, ['scripts/dead_code.mjs', `--json=${tmpJson}`], { stdio: 'inherit' });
  report = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
} finally {
  fs.rmSync(tmpJson, { force: true });
}
const byName = new Map(report.map((r) => [r.file.replace('game/js/', ''), r]));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };

for (const f of BUILD_ONLY) {
  const r = byName.get(f);
  ok(fs.existsSync('game/js/' + f), `${f} bestaat`);
  ok(r && r.kind === 'bouw-only', `${f} is bouw-only volgens dead_code (nu: ${r && r.kind})`);
  for (const u of (r ? r.users : []).filter((x) => x.startsWith('game/js/'))) ok(BUILD_ONLY.includes(u.replace('game/js/', '')) || KEEP[u.replace('game/js/', '')], `${f} wordt geïmporteerd door meegeleverde module ${u}`);
}
for (const r of report.filter((x) => x.kind === 'bouw-only')) {
  const f = r.file.replace('game/js/', '');
  ok(BUILD_ONLY.includes(f) || KEEP[f], `${f} is bouw-only maar staat niet in BUILD_ONLY of KEEP`);
}
// #1614: wat uit een spelersbouw blijft, bestaat en wordt door niets anders dan die ontwikkelpagina's geladen
for (const f of DEV_ONLY) ok(fs.existsSync('game/' + f), `${f} bestaat`);
const devJs = new Set(DEV_ONLY.filter((f) => f.startsWith('js/')).map((f) => f.slice(3)));
for (const f of fs.readdirSync('game/js', { recursive: true }).map((x) => x.replaceAll('\\', '/')).filter((x) => x.endsWith('.js') && !devJs.has(x))) {
  for (const m of fs.readFileSync('game/js/' + f, 'utf8').matchAll(/(?:from\s*|import\s*\(\s*|^import\s+)['"]\.{1,2}\/(?:[\w-]+\/)*?([\w-]+\.js)['"]/gm)) ok(!devJs.has(m[1]), `${f} importeert de ontwikkelmodule ${m[1]}`);
}
for (const f of Object.keys(KEEP)) ok(byName.has(f), `KEEP-bestand ${f} bestaat nog`);
console.log(fails ? `buildonly_test: ${fails} fouten` : `buildonly_test: ok (${BUILD_ONLY.length} uitgesloten, ${Object.keys(KEEP).length} bewust meegeleverd)`);
process.exit(fails ? 1 : 0);
