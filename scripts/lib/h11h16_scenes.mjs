// De scènes van H11 tot en met H16 (28-11): welke stap speelt welke regie, en welke stappen bewust anders spelen.
// stap: id in storyarc_nieuw.js / storysteps.js; key: de spec (cutscenes_h11h16.js of een eerdere akte); scene: de scène in script.json;
// from: eerste regel van de scène die de spec speelt; tail/lead komen uit de spec zelf.
import { readFileSync } from 'node:fs';
import { compileScene } from '../../game/js/cutscript.js';
import { missionScene } from '../../game/js/cutscenes_akte1.js';
import '../../game/js/cutscenes_h11h16.js';

export const H11H16_SCENES = [
  { stap: 'h11-inschrijving', key: 'h11-inschrijving', scene: 'h11-inschrijving' },
  { stap: 'h12-hoving', key: 'h12-hoving', scene: 'h12-hoving' },
  { stap: 'h12-henk', key: 'h12-henk', scene: 'h12-henk' },
  { stap: 'h13-bankje', key: 'h13-bankje', scene: 'h13-bankje' },
  { stap: 'h14-perron', key: 'h14-perron', scene: 'h14-perron' },
  { stap: 'h15-horloge', key: 'h15-horloge', scene: 'h15-horloge' },
  { stap: 'h15-jas', key: 'h15-jas', scene: 'h15-jas' },
  // de bestaande reisstappen van H13 en H14 die nog als kale ondertitels speelden
  { stap: 'K3', key: 'K3', scene: 'K3' },
  { stap: 'J2', key: 'J2', scene: 'J2' },
  { stap: 'W2', key: 'W2', scene: 'W2' },
  { stap: 'J5', key: 'J5', scene: 'J5' },
];

// De avonden in de flat (story.js homeScene, cutscenes.js flatScene): de variant en de scène
export const THUISAVONDEN = [
  { stap: 'h11-mem', variant: 'mem', scene: 'h11-mem' },
  { stap: 'h15-brief', variant: 'brief', scene: 'h15-brief' },
];

// Stappen die bewust geen eigen regie hebben: een gesprek tijdens de rit of onder het spelen (de regels staan als talk in de missie, of de
// stap is een reis in een trein of bus waarvan de montage zelf de beelden levert). Elke reden is een zin.
export const RIT_OF_STIL = {
  T3: 'De trein naar Winschoten: de regels spelen tijdens het meerijden, de reismontage (storytravel.js) levert de beelden.',
  T4: 'De bus naar Bourtange: vier scènes tijdens het meerijden; de busrit is de montage, Tinus stapt in de bus (naamkaart in de scène).',
  T5: 'De weg naar Bourtange in de nazomer: de regels spelen tijdens de rit; de vesting zelf krijgt zijn regie in M30.',
  E: 'De epiloog en de aftiteling zijn een filmreeks over de Grote Markt (story.js playFinale en playCredits); E1 tot en met E3 zijn de regels van de kaart en de radio.',
  'd11x-bak': 'Een bijbaanblok zonder scène (verdieping 29-11): de proefbak is drie rondes bakken en serveren; de lead en de afrekening van de bijbaan dragen de stap.',
  'd16x-taxi': 'Een bijbaanblok zonder scène (verdieping 29-11): drie taxiritten met gasten naar het Ontzet; de lead en de afrekening van de bijbaan dragen de stap.',
  'h16-oudwoude': 'Het afscheid is een eigen afgesloten set met eigen camerastanden (oudwoude.js, oudwoudescene.js); scripts/oudwoudescene_test.mjs bewaakt hem.',
};

const lees = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let cache = null;
export function scriptEnLooks() {
  if (cache) return cache;
  const data = JSON.parse(lees('game/storydata/script.json'));
  const looks = {};
  for (const m of lees('game/js/missionstory.js').matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'/gm)) looks[m[1]] = { name: m[2], shirt: 0x808080, skin: 0xd0a080 };
  for (const k of ['beppe', 'jelle', 'mem', 'durk', 'douwe']) if (!looks[k]) looks[k] = { name: k === 'beppe' ? 'Beppe' : k, shirt: 0x808080, skin: 0xd0a080 };
  return (cache = { data, looks });
}
export function bouwScene(key, sceneId, from = 0, { lead = 0.6, tail = 0 } = {}) {
  const { data, looks } = scriptEnLooks();
  const NAME = { T: 'Tammo', A: 'Anita' };
  const lines = [];
  let t = lead;
  for (const l of data.scenes.find((s) => s.id === sceneId).lines.filter((q) => q.channel !== 'app-stil').slice(from)) {
    const dur = Math.max(2.2, Math.min(8, 1.3 + l.text.length * 0.058));
    lines.push({ speaker: NAME[l.key] || (looks[l.key] && looks[l.key].name) || l.speaker, text: l.text, at: t, dur });
    t += dur + 0.1;
  }
  const total = t + 0.3 + tail;
  const def = missionScene(key, lines, { looks });
  return { def, comp: def ? compileScene(def, { lines, duration: total }) : null, lines, total };
}
