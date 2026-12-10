// De lijst build-only modules (scripts/lib/buildonly.mjs, #103) klopt met de importgrafiek:
// elk genoemd bestand bestaat, wordt door het spel nooit geladen, en geen meegeleverde
// module importeert er een. Nieuwe bouw-only modules moeten op de lijst of in KEEP (met reden).
//   node scripts/buildonly_test.mjs
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { BUILD_ONLY } from './lib/buildonly.mjs';

// bouw-only volgens de grafiek maar bewust niet uitgesloten
const KEEP = {
  'samenhub.js': 'oude Samen-hub (stappen en overzicht): de nieuwe wizard (multiplayerwizard.js, samen-flow-ux 22-11) neemt zijn plaats in; opruimen volgt zodra de hub nergens meer naar verwijst',
  'samenhubui.js': 'oude Samen-hub (scherm): zie samenhub.js; opruimen volgt met de wizard',
  'storymultiplayer.js': 'Samen-regels per verhaaltussenstap (samen-verdiepen, #1159): data voor docs en tests; de koppeling met het Meedoen-venster volgt',
  'storysteps.js': 'verhaalbijbel 28-11 (#1359, #1360): het doorlopende stappenplan H1 tot H16 als gegevens met pure lezers; het levende verhaal (storyarc_nieuw.js) draait er nog niet op, alleen de tests en de docs lezen het',
  'storyareas.js': 'verhaalbijbel 28-11 (#1361): de vier verhaalgebieden als gegevens en pure regels; de koppeling met kaart en poort volgt',
  'loopbaanhandel.js': 'loopbanen (#1380, deel 3): handel tussen spelers als pure logica, nog niet aan het spel of het net gekoppeld (scripts/loopbaanhandel_test.mjs)',
  'bezitbeheer.js': 'epic Bezit (#1095): het beheerscherm voor bedrijven; de aansluiting op het pauzemenu volgt',
  'homebase.js': 'verhaal-epic (#1121): thuis per verhaalstap; de koppeling aan home.js, slapen, de kast en de interieurs volgt zodra epic-interieurs en epic-kleding gemerged zijn',
  'interiorscene.js': 'epic Interieurs (#1150, ronde 2): de koppeling voor missies en cutscenes in een gebouw; de aansluiting op de missies volgt',
  'voetbalclub_bezit.js': 'voetbalcarrière (#1131): de koppeling met Bezit (clubeigendom) volgt in de epic Bezit',
  'voetbalsamen.js': 'voetbalcarrière (#1131): de koppeling met Samen spelen (beloning per speler) volgt',
  'cooproles.js': 'coop (#95) wordt nog aangesloten',
  'coopstate.js': 'coop (#95) wordt nog aangesloten',
  'treincoop.js': 'coop (#444): de rollen in de trein, wordt nog aangesloten op de coöp-laag',
  'cutpreview.js': 'game/cutpreview.html is een meegeleverde ontwikkelpagina',
  'ds-galerij.js': 'game/ds-galerij.html is een meegeleverde ontwikkelpagina (designsysteem, #980)',
  'inputglyphs.js': 'toets- en knopglyphs (Kenney, CC0): wordt gebruikt door de designsysteemgalerij, de koppeling aan het spel volgt',
  'inputglyphs_data.js': 'gegevens voor inputglyphs.js',
  'mapfog.js':'naslag van de oude stadsmist; de kaart gebruikt kaartontdekking.js (#899)',
  'cutpreviewui.js': 'game/cutpreview.html is een meegeleverde ontwikkelpagina',
  'routeribbon.js': 'wordt via game/js/scene3d/routeribbon3d.js gebruikt sinds de splitsing (#497)',
  'musicwatch.js': 'wordt via game/js/audio/radio.js gebruikt sinds de splitsing (#497)',
  'pathribbonwatch.js': 'wordt via game/js/scene3d/routeribbon3d.js gebruikt (de route-waakhond)',
  'sailline.js': 'wordt via game/js/scene3d/sailline3d.js gebruikt (de doorlopende vaarlijn)',
  'busstop.js': 'wordt via game/js/vehicle/busstopai.js gebruikt (lijnbussen halteren, bushaltes 23-11)',
  'radioswitch.js': 'wordt via game/js/audio/radio.js gebruikt sinds de splitsing (#497); de grafiek ziet audio/ niet als spelpad',
  'modelquality.js': 'kwaliteitsnorm voor modellen (29-11): de audit (animal_quality_audit.mjs, propquality_test.mjs) en marketprops.js lezen hem; het spel zelf laadt hem niet',
  'radiolevel.js': 'het niveau en de eindtijd per radionummer (01-12): audio/radio.js laadt hem in het spel; dead_code telt een gebruiker in game/js/audio/ nog niet als spel',
  'scenariolevels.js': 'het gemeten niveau per scenarioloop (09-12, 62c18c1d6): audio/scenario.js laadt hem in het spel; dead_code telt een gebruiker in game/js/audio/ nog niet als spel (zie radiolevel.js)',
  'chaptermilestones.js': 'mijlpaal per hoofdstuk als data (bijbel 28-11, 29-11): docs en tests lezen hem; de koppeling met het hoofdstukscherm volgt',
  'story_pace.js': 'mijlpaalritme van het 40-uurverhaal (#1391, 29-11): data voor de speelduurmodellen en tests; de koppeling met het spel volgt',
  'hintregistry.js': 'hintregistratie per scherm (29-11, controllerhints): de tests dekken hem; de koppeling met de hintlaag volgt',
  'storysteps_depth_city_air.js': 'plan van de verdieping H10, H11, H16 en Lucht (29-11): data voor storysteps.js, dat zelf nog niet in het spel draait (zie storysteps.js)',
  'storysteps_loopbanen.js': 'plan van de twintig loopbaandiensten (29-11): data voor storysteps.js, dat zelf nog niet in het spel draait (zie storysteps.js)',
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
for (const f of Object.keys(KEEP)) ok(byName.has(f), `KEEP-bestand ${f} bestaat nog`);
console.log(fails ? `buildonly_test: ${fails} fouten` : `buildonly_test: ok (${BUILD_ONLY.length} uitgesloten, ${Object.keys(KEEP).length} bewust meegeleverd)`);
process.exit(fails ? 1 : 0);
