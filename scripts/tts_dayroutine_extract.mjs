// Extract dayroutine and citystate voice lines to TTS JSON format
// Usage: node scripts/tts_dayroutine_extract.mjs > scripts/tts_dayroutine.json

import { GEWONE_DAGEN, FLASHBACKS } from '../game/js/dayroutine.js';

// Stem mapping from scripts/stemkaarten.json
const STEM_MAPPING = {
  'Tammo': { voice: 'Orus', opname: 'Tammo' },
  'Tessa': { voice: 'Callirrhoe', opname: 'Anita' },
  'Meneer Veldkamp': { voice: 'Alnilam', opname: 'Meneer Veldkamp' },
  'Rikus (radio)': { voice: 'Schedar', opname: 'Rikus' },
  'Berend': { voice: 'Charon', opname: 'Berend Bos' },
  'Beppe': { voice: 'Aoede', opname: 'Beppe' },
  'Bert': { voice: 'Iapetus', opname: 'Duivenmelker Bert' },
  'Duivenmelker Bert': { voice: 'Iapetus', opname: 'Duivenmelker Bert' },
  'Sjoerd': { voice: 'Umbriel', opname: 'Sjoerd' },
  'Geesje': { voice: 'Pulcherrima', opname: 'Geesje' },
  'Dries': { voice: 'Sadaltager', opname: 'Chauffeur Dries Oltmans' },
  'Mevrouw Wassink': { voice: 'Despina', opname: 'Mevrouw Wassink' }, // niet in stemkaarten, neem Despina
  'Oma Trijntje': { voice: 'Sulafat', opname: 'Oma Trijntje' },
  'een buschauffeur': { voice: 'Sadaltager', opname: 'een buschauffeur' },
  'Veldkamp': { voice: 'Alnilam', opname: 'Meneer Veldkamp' }, // jonge Veldkamp in flashback
};

const TOON_MAPPING = {
  'ochtend': 'warm en half wakker, droog',
  'buurt': 'losjes, buurtpraat',
  'verzoek': 'vriendelijk, een vraag',
  'avond': 'zacht, rustig, gezellig',
  'flashback': 'herinnering, iets zachter en dichterbij',
  'npc': 'terloops, een passant',
};

const jobs = [];

// Extract gewone dagen
GEWONE_DAGEN.forEach(dag => {
  dag.regels.forEach(([spreker, tekst], idx) => {
    const stemInfo = STEM_MAPPING[spreker] || { voice: 'Sadaltager', opname: spreker };
    const toon = TOON_MAPPING[dag.deel] || 'neutraal';
    const isNederlands = spreker === 'Tessa';
    const who = spreker === 'Tammo' ? 'dry, deadpan man in his thirties' :
                spreker === 'Tessa' ? 'Nederlandse vrouw, lacherig en ad rem' :
                spreker.includes('Rikus') ? 'Groningse radio-dj' :
                'Groningse persoon';

    jobs.push({
      file: null,
      speaker: stemInfo.opname,
      cast: stemInfo.voice,
      text: tekst,
      tag: toon,
      voice: stemInfo.voice,
      who: who,
      lang: (isNederlands ? 'own' : 'gro'),
      style: `spoken in ${isNederlands ? 'standard Dutch' : 'Gronings dialect'}; ${who}. Tone: ${toon}.`
    });
  });
});

// Extract flashbacks
FLASHBACKS.forEach(fb => {
  fb.regels.forEach(([spreker, tekst], idx) => {
    const stemInfo = STEM_MAPPING[spreker] || { voice: 'Sadaltager', opname: spreker };
    const toon = TOON_MAPPING.flashback;
    const isNederlands = spreker === 'Tessa';
    const who = spreker === 'Tammo' ? 'dry, deadpan man in his thirties' :
                spreker === 'Tessa' ? 'Nederlandse vrouw, lacherig en ad rem' :
                'Groningse persoon';

    jobs.push({
      file: null,
      speaker: stemInfo.opname,
      cast: stemInfo.voice,
      text: tekst,
      tag: toon,
      voice: stemInfo.voice,
      who: who,
      lang: (isNederlands ? 'own' : 'gro'),
      style: `spoken in ${isNederlands ? 'standard Dutch' : 'Gronings dialect'}; ${who}. Tone: ${toon}.`
    });
  });
});

// Add citystate NPC lines
const citystateLines = [
  { speaker: 'Meneer Veldkamp', text: 'Bert zegt dat jij zijn duiven kent. Ik heb niets gezegd.' },
  { speaker: 'een buschauffeur', text: 'Moi, collega. Je rijdt netjes.' },
];

citystateLines.forEach(line => {
  const stemInfo = STEM_MAPPING[line.speaker] || { voice: 'Sadaltager', opname: line.speaker };
  const toon = TOON_MAPPING.npc;
  const who = 'Groningse persoon';

  jobs.push({
    file: null,
    speaker: stemInfo.opname,
    cast: stemInfo.voice,
    text: line.text,
    tag: toon,
    voice: stemInfo.voice,
    who: who,
    lang: 'gro',
    style: `spoken in Gronings dialect; ${who}. Tone: ${toon}.`
  });
});

console.log(JSON.stringify(jobs, null, 1));
