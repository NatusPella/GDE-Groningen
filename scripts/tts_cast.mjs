// Shared by the TTS line lists (tts_lines_list, tts_banter_lines,
// tts_sidejobs_lines): Tammo and Tessa's voices and the speech_metadata
// style every job is voiced with (scripts/gemini_tts.py).
// the model new clips are recorded with (AI Studio, straight from Google); TTS_MODELS[0]. The owner
// decided on 25-10 that lite is good enough and Flash is not used any more (ADR 0019, #462).
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
// every model a recording may have been made with (gemini_tts.ACCEPTED); a clip of the Flash era is
// not a re-recording candidate, and Flash itself is never recorded again
export const TTS_MODELS = [TTS_MODEL, 'google/gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'google/gemini-3.8-flash-tts'];
// every clip is recorded from its Gronings spoken text (scripts/gronings_spoken.json); a clip
// whose tts.json entry has another lang is re-recorded
export const TTS_LANG = 'gro';
// the default for every voice: the spoken text is Gronings (scripts/gronings_spoken.json), said as written
export const GRO_ACCENT = 'spoken in Gronings dialect (Grunnegs) exactly as written, warm Groningen accent';
export const ACCENT = GRO_ACCENT;

// Tammo speaks plain Dutch (owner 11-12, #357): what he says is his written text (lang 'own'), with
// no Gronings spoken text and no dialect accent; his Gronings sometimes came out sounding Frisian.
export const TAMMO_ACCENT = 'spoken in natural, everyday standard Dutch (Nederlands), relaxed and conversational, no dialect and no regional accent';
export const DUO = {
  Tammo: { voice: 'Orus', who: 'dry, deadpan man in his thirties', accent: TAMMO_ACCENT },
  Anita: { voice: 'Callirrhoe', who: 'Nederlandse vrouw, lacherig en ad rem', accent: 'spoken in standard Dutch, clear and light, without a regional accent' },
};

// Stad, vervolg (#1383, 16-12): twee eenmalige gasten van H3. Siebe: Algenib (grof, kortaf; alleen bijfiguren zoals de notaris,
// Hayo Prins en de taxicentralist delen hem, geen terugkerende hoofdstem). Wobbe: Zubenelgenubi (casual, rustig; alleen Sipke deelt hem).
// Hielke (Iapetus) en Schipper Lubbert (Algieba) zijn de andere schippers en blijven dus vrij van Wobbe.
export const STAD_CAST = {
  'Siebe Lubbers': { voice: 'Algenib', who: 'terreinknecht van de Euroborg van rond de zestig, nuchter en kortaf', tag: 'nuchter, kortaf' },
  'Wobbe Reitsma': { voice: 'Zubenelgenubi', who: 'schipper van de Zwaluw in de Oosterhaven, rustig en droog', tag: 'rustig, droog' },
};

// The short clips audio.js plays from fixed paths (tts_barks_lines.mjs), one
// voice per variant (_v0, _v1, ...). The first news voice is the sms
// newsreader ('Kiekdoar-redactie' in tts_lines_list.mjs).
export const CLIP_CAST = {
  npc: [
    { speaker: 'Stadjer (man)', voice: 'Sadaltager', who: 'gemoedelijke Groningse man op straat', accent: GRO_ACCENT },
    { speaker: 'Stadjer (vrouw)', voice: 'Despina', who: 'kletserige Groningse vrouw op straat', accent: GRO_ACCENT },
    { speaker: 'Stadjer (oud)', voice: 'Enceladus', who: 'oude Groningse man op straat, een beetje schor', accent: GRO_ACCENT },
  ],
  police: [
    { speaker: 'Agent', voice: 'Alnilam', who: 'Groningse politieagent, streng en kortaf' },
    { speaker: 'Agente', voice: 'Kore', who: 'Groningse politieagente, kordaat en zakelijk' },
  ],
  news: [
    { speaker: 'Kiekdoar-redactie', voice: 'Achernar', who: 'Groningse nieuwslezeres van nieuwssite Kiekdoar, leest een pushbericht voor' },
    { speaker: 'Kiekdoar-redactie (2)', voice: 'Umbriel', who: 'Groningse nieuwslezer van nieuwssite Kiekdoar, leest een pushbericht voor' },
  ],
  jingle: [
    { speaker: 'G-Music', voice: 'Zephyr', who: 'enthousiaste Groningse radio-dj, de jinglestem van zender G-Music' },
  ],
};

export const styleOf =(who, tag, accent = ACCENT) => `${accent}; ${who}.${tag ? ` Tone: ${tag}.` : ''}`;

// Which text a job is voiced with: the Gronings spoken text (lang 'gro') when its delivery is
// Gronings, and the written text (lang 'own') for everyone who speaks standard Dutch, Frisian or a
// foreign language. The scripts need this per job: a job without a lang is spoken as Gronings by
// default (gemini_tts.LANG), which made Tessa sound Gronings (#924).
export const langOf = (accent) => (/Gronings/.test(accent || ACCENT) ? TTS_LANG : 'own');
