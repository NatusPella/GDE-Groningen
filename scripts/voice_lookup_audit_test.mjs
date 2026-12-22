// Systematische stemlookup-audit (#924). De aanleiding: banter.js zocht autoritregels alleen in
// het banter-manifest, terwijl 70 van de 86 gesproken autoritregels in lines staan; die clips
// bestonden wel maar zwegen. Deze test controleert de drie lagen:
//   1. de data: elke opgenomen regel van het nieuwe verhaal resolvet in het manifest dat hij zelf
//      noemt (`rec`), en de banterregels resolven via dezelfde resolver als de game gebruikt;
//   2. de dekking: elke regel die voicelines_collect verzamelt, heeft een opname (geen stille regel);
//   3. de code: elke runtime-lookup leest de bank waar de opname hoort te staan, met de juiste
//      fallback. Zo valt een volgende "opgenomen maar niet gevonden"-bug meteen op.
//   node scripts/voice_lookup_audit_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setStoryData, banterExchanges, banterLineVoice } from '../game/js/storytext.js';
import { collect, isVoicedOrWaiting as isVoiced } from './voicelines_collect.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = (f) => JSON.parse(lees(f));
let n = 0, bad = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { bad++; console.log('FAIL', naam, '\n  ', String(e.message || e).split('\n').slice(0, 5).join('\n   ')); } };
const game = (f) => lees('game/js/' + f);

const data = json('game/storydata/script.json');
const manifests = {
  story: json('game/audio/voicelines/story/manifest.json'),
  lines: json('game/audio/voicelines/lines/manifest.json'),
  banter: json('game/audio/voicelines/banter/manifest.json'),
};
const keyOf = (l) => (l.voice || l.speaker) + '|' + l.text;

t('#924 data: elke opgenomen verhaalregel resolvet in zijn eigen manifest', () => {
  const recorded = data.scenes.flatMap((s) => s.lines).filter((l) => l.channel !== 'app-stil' && !l.textOnly);
  assert.equal(recorded.length, 3802); // 19-12 (TTS-ronde 2): 127 regels van het slotfeest en de zijbogen opgenomen en de twee gebiedsbogen samengevoegd. Daarvoor 3674: 16-12 (integratie 0.74): TTS-ronde en stad-vervolg (Siebe, Wobbe) opgenomen, script.json opnieuw gebouwd: 62 regels erbij (eerder 3612). 14-12 (triage ronde 7): de TTS-ronde nam de herschreven regels van p29 weer in, alle 3612 resolven in hun manifest (daarvoor 3483). Eerder: 13-12 (integratie 0.73): p29 (canonbesluiten) herschreef regels die de TTS-ronde had ingesproken; die zijn tekst met ondertitel tot de volgende ronde, script.json is opnieuw gebouwd (build_story_data.mjs); 3483 resolven in hun manifest. Daarvoor 3628: 13-12 (CI-triage, na de TTS-ronde van 13-12): de ronde sprak 16 verhaalregels extra in (o.a. M02.5, M09.1, M10.5, M12.3, M18.8, M18.9, S74); alle 3628 resolven in hun manifest. Daarvoor 3612: 13-12 (golf1-p05): de 56 regels van het slot zijn ingesproken (#1508) en de Edzo-regels erbij. 13-12 (golf1-p05): na het samenvoegen van fase4-tammo-nl (G31) en de herstelde apostrofsleutel van de hint 'Brand geblust'; nieuwe opnames (einde, Edzo) tellen er bij de TTS-ronde bij. 11-12 (G43, canon eigenaar 11-12): het slot en de epiloog herschreven; Beppe is na M06 overleden, dus haar opgenomen regels in F3, h13-bankje en h15-jas vervallen en de nieuwe regels wachten als tekst; F4 en F5 zijn ingekort tot veertien regels (docs/verhaal/TTS-NIEUW-11-12-einde.md; eerder 3587). 11-12 (G29): vier regels die de brugwachter Wubbo noemden heten nu Edzo en wachten als tekst op hun nieuwe opname (G31 zet ze terug op 3591). 30-11 (rode tests 0.67): de verhaaldiepte van 29-11 (H1 tot en met H16, loopbanen, voetbal, lucht) voegde 1022 verhaalregels toe, allemaal met rec en opname. 28-11 (gate 0.67): stemronde 28-11 nam 563 verhaalregels op (eerder 2006). 28-11 (releasecheck 0.67): 2064 in v0.66.0; de nieuwe hoofdstukken en de koude-lezerronde herschreven opgenomen regels, die nu tekst met ondertitel zijn tot de volgende opnameronde (de test controleert dat wat nog opgenomen heet ook resolvet) // 28-11 (bouw-eerste-uur, H1 tot H3): zeven opgenomen regels herschreven (M03 werkbewijs en zonder Bert-telefoon, O2 Kiezelweek) en een nieuwe regel die al een opname had (eerder 2064). 24-11 (regie-23-11): twee regels minder in akte 5 (eerder 2066). 23-11 (integratie 0.66): Berend in M01.1 weer één beurt (3 regels werden 1, eerder 2068). TTS-ronde 23-11 en de 11 geknipte beurten opgenomen, verhaaldata opnieuw gebouwd (eerder 1993). 23-11: 4 regels minder door het knippen van te lange beurten (M01.1, M22.3, M25.1, R1.3), wachten op een nieuwe opname; 22-11: tts-ronde3 nam 412 clips op (eerder 1560). 21-11 epic Verhaal: veel regels herschreven, die wachten nu op een nieuwe opname; eerder 1390. 4 regels minder sinds de verhaalcanon van 21-11 (vierentwintig, vijf jaar): wachten op een nieuwe opname; 22-11: 8 regels minder door de Stad-regel (docs/TAALREGEL-STAD-OMMELAND-22-11.md)
  for (const l of recorded) {
    assert.ok(['story', 'lines', 'banter'].includes(l.rec), `${l.text.slice(0, 40)}: rec`);
    assert.ok(manifests[l.rec][keyOf(l)], `${l.text.slice(0, 40)}: opname in ${l.rec}`);
  }
});

t('#924 autorit: alle 134 exchange-regels resolven via de rec-aware resolver', () => {
  setStoryData(data, manifests);
  const lines = banterExchanges().flatMap((ex) => ex.lines).filter((l) => l[3]);
  assert.equal(lines.length, 134); // 14-12 (triage ronde 7): de drie herschreven autoritregels hebben hun opname weer (eerder 131). 13-12 (integratie 0.73, canon p29 na de TTS-ronde): drie autoritregels herschreven en nog niet opnieuw ingesproken, ze zijn tekst met ondertitel (eerder 134). 28-11 (gate 0.67): de herschreven autoritregel kreeg in de stemronde zijn opname (weer 134). 28-11: een autoritregel is herschreven en wacht op een nieuwe opname (eerder 134) // 23-11: 4 autoritregels kregen een opname in de TTS-ronde (eerder 130)
  for (const l of lines) assert.ok(banterLineVoice(l), `geen opname: ${l[1]}`);
  // de oude bug: banter.js keek alleen in banter; 70 regels staan in lines
  const fromLines = lines.filter((l) => l[3] === 'lines').length;
  const fromBanter = lines.filter((l) => l[3] === 'banter').length;
  assert.equal(fromLines, 120); // 14-12 (triage ronde 7): de drie autoritregels hebben hun opname weer (eerder 117). 13-12 (integratie 0.73): drie herschreven autoritregels wachten op opname (eerder 120). 28-11 (gate 0.67): de autoritregel heeft zijn opname weer (120). 28-11: een herschreven regel wacht op opname (eerder 120) // 23-11: eerder 114 lines en 16 banter; de TTS-ronde nam er 6 op in lines
  assert.equal(fromBanter, 14);
});

t('#924 dekking: elke verzamelde gesproken regel heeft een opname', () => {
  const lines = collect();
  // Merge 21-11 (batch 2): 1508 regels (5 erbij door ov-hint-banter en voetbal-sim). Daarvoor 1503 regels (228 erbij op 1275 na de samenvoeging; was 1511 op de TTS-tak vóór de rondes van golf 4: de doelregels, keuzevragen en terugkeervignetten van de nieuwe missies, #735). Eerder 1283 (3 minder dan 1286: de drie M06-hintregels van stroomkast, slot en vitrine zijn in c627d5419 bewust vervangen door een regelkaart zonder stem); de 1394 verhaalregels controleert de data-test hierboven
  assert.equal(lines.length, 2181, `verzamelaar levert ${lines.length} regels`); // 22-12: +21 ingesproken radioregels van Radio Proat in de poelen (#1043). Daarvoor 2160: 19-12: +24 straatzinnen in standaard Nederlands (phrase_10 tot 33, #1650). Daarvoor 2136: 15-12 (integratie 0.74): +8 regels door de taxiklanten van #1676 (op de wachtlijst voice_wacht.json). Daarvoor 2128: 14-12 (CI-triage ronde 5): +10 verzamelde regels door de merges van integratie 0.73 (alle met opname of op de wachtlijst voice_wacht.json; de controle hieronder keurt dat). Daarvoor 2118: 13-12 (CI-triage, na de TTS-ronde van 13-12): +83 verzamelde regels door de ronde (boerenrangen, loopbaanbarks, vrachtloopbaan, voetbaluitzending); alleen de twee hints van M18.8 en M18.9 wachten nog (scripts/voice_wacht.json). Daarvoor 2035: 11-12: +4 (M29 de lange tafel, G8) en +1 (G6, #1389), de agent te voet roept ook "Stop! Ik zie je wel, hoor!" (al ingesproken, streetbarks.js); 10-12: +63 (de 62 ingesproken Beppe-gesprekken thuis van S16/F3g als eigen gebied; hints: M21 en M22 kregen elk een eigen doelregel, M22 verloor de modderregel), alle ingesproken; daarvoor 1967; 09-12: +1 hint (M30, de bolwerken kregen drie eigen hints in plaats van twee; #1485), alle wachtend of ingesproken
  const missing = lines.filter((e) => !isVoiced(e));
  assert.deepEqual(missing.map((e) => `${e.area}: ${e.text}`), [], 'geen ongemelde stille regel');
});

t('#924 code: de runtime-lookups lezen de bank waar de opname staat', () => {
  // De autorit: de resolver uit storytext, niet een eigen blik in banter alleen.
  assert.match(game('banter.js'), /banterLineVoice\(l\)/);
  assert.doesNotMatch(game('banter.js'), /voices\[SPEAKERS\[/);
  // Verhaalcutscenes: story -> lines -> banter (storyDirRecording).
  assert.match(game('missionstory.js'), /voices\[speaker \+ '\|' \+ text\] \|\| storyLineVoice\(speaker, text\) \|\| storyDirRecording\(speaker, text\)/);
  // Rondvaart en intro: story -> lines.
  assert.match(game('rondvaartchase.js'), /return lineVoiceFor\(speaker, text\)/);
  assert.match(game('intromontage.js'), /return lineVoiceFor\(who, text\)/);
  // Sms: sms -> lines; hints hebben hun eigen bank.
  assert.match(game('smsvoice.js'), /const l = lineVoice && lineVoice\(speaker, text\)/);
  assert.match(game('smsvoice.js'), /const hintBank = openBank\('hints'\)/);
  // Bubbels en bijbaantjes: de bank waar ze opgenomen worden.
  assert.match(game('linevoice.js'), /openBank\('lines'\)/);
  assert.match(game('sidejobvoice.js'), /openBank\('jobs'\)/);
  // HUD-kaarten: kaartregels uit lines, companionhints uit hints.
  assert.match(game('hudcards.js'), /lineVoiceFor\(who, hit\.say\)/);
  assert.match(game('hudcards.js'), /hintVoiceFor\(who, say\)/);
  // Het verhaal zelf: het manifest dat de regel noemt, niet een vaste bank.
  assert.match(game('storytext.js'), /manifests\[l\.rec\]/);
});

{
  // Bron: atc.js en radio.js (radioLine) vragen lineVoiceFor; die las alleen 'lines', dus 515 opnames zwegen.
  const lv = game('linevoice.js');
  t('#1071 code: atc en radio staan achter lines in lineVoiceFor', () => {
    assert.match(lv, /export const EXTRA_LINE_BANKS = \['atc', 'radio'\]/);
    assert.match(lv, /for \(const \[d, b\] of extraBanks\)/);
    assert.match(game('atc.js'), /lineVoiceFor\(l\.speaker, l\.text\)/);
    assert.match(game('radio.js'), /voice: \(\) => lineVoiceFor\(speaker, text\)/);
  });
  const extraSrc = (dir, src) => (src.startsWith(dir + '/') ? src.slice(dir.length + 1) : src);
  const bank = (d) => json(`game/audio/voicelines/${d}/manifest.json`);
  const banks = { atc: bank('atc'), radio: bank('radio') };
  const resolve = (speaker, text) => {
    const k = speaker + '|' + text;
    if (manifests.lines[k]) return path.join(ROOT, 'game/audio/voicelines/lines', manifests.lines[k].src);
    for (const d of ['atc', 'radio']) if (banks[d][k]) return path.join(ROOT, 'game/audio/voicelines', d, extraSrc(d, banks[d][k].src));
    return null;
  };
  t('#1071 data: elke regel in atc en radio wijst naar een bestaand bestand', () => {
    const kapot = [];
    for (const d of ['atc', 'radio']) for (const [k, v] of Object.entries(banks[d])) {
      if (!fs.existsSync(path.join(ROOT, 'game/audio/voicelines', d, extraSrc(d, v.src)))) kapot.push(`${d}: ${k}`);
    }
    assert.deepEqual(kapot, []);
    assert.ok(Object.keys(banks.atc).length >= 150 && Object.keys(banks.radio).length >= 350, 'beide banken zijn gevuld');
  });
  const { ATC_LINES } = await import('../game/js/atcdata.js');
  const { SPOTS } = await import('../game/js/radiospotsdata.js');
  t('#1071 data: de torenregels en de radiospots die het spel zegt, hebben een opname', () => {
    const atcStil = ATC_LINES.filter((l) => !resolve(l.speaker, l.text));
    const spotStil = SPOTS.filter((s) => !resolve(s.voice, s.text));
    // 11-12: 1 van de 156 torenregels is nooit ingesproken (TTS ATC: 155 van 156); geen spot zonder stem
    assert.ok(atcStil.length <= 1, `${atcStil.length} torenregels zonder opname: ${atcStil.map((l) => l.id).join(', ')}`);
    assert.deepEqual(spotStil.map((s) => s.id), []);
  });
}

console.log(bad ? `voice_lookup_audit_test: ${n - bad}/${n} ok` : `voice_lookup_audit_test: ${n}/${n} ok`);
process.exitCode = bad ? 1 : 0;
