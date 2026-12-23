// Gezichten in cutscenes (#1659): een scène zonder eigen mood-cue krijgt per regel een stemming uit de tekst zelf. Bewust
// terughoudend (liever neutraal dan een verkeerd gezicht) en alleen het gezicht: camera, timing en lint blijven gelijk.
// Puur en afgeleid van de tekst, dus elke speler (ook een gast bij Samen spelen) ziet in zijn eigen spel hetzelfde.

// volgorde = voorrang: een verontschuldiging met een uitroepteken blijft verdrietig
const RULES = [
  ['verdrietig', /\b(sorry|het spijt me|helaas|jammer|ik mis\b|ik mis (je|hem|haar|het)|verdrietig|overleden|alleen gelaten|te laat)/i],
  ['boos', /\b(hoe durf|belachelijk|schandalig|oplichter|afblijven|rot op|genoeg nu|nu is het genoeg|onzin|waardeloos|woest|kwaad)\b/i],
  ['verbaasd', /(\?!|!\?|\b(wát|wacht even|serieus\?|echt waar\?|meen je dat|dat meen je niet|hoe kan dat|nee toch))/i],
  ['blij', /\b(haha+|hoera|gelukt|geweldig|fantastisch|prachtig|wat leuk|wat mooi|gefeliciteerd|yes|helemaal top|feest|dankjewel|dank je|trots|goed zo|mooi zo|toch mooi|mooi hier)\b|\bvet!|^mooi[.!]/i],
];

export function lineMood(text) {
  if (!text) return null;
  for (const [mood, re] of RULES) if (re.test(text)) return mood;
  return null;
}

// hoe lang de uitdrukking na de regel nog blijft staan
export const MOOD_TAIL = 0.4;

// De mood-gebeurtenissen van één acteur: [{ t, v }] op volgorde. `own` zijn de regels die deze acteur zegt ({ at, dur, text }).
export function moodEvents(own, base = 'neutraal') {
  const out = [];
  for (const l of own) {
    const m = lineMood(l.text);
    if (!m) continue;
    while (out.length && out[out.length - 1].t >= l.at) out.pop();
    out.push({ t: l.at, v: m }, { t: l.at + l.dur + MOOD_TAIL, v: base });
  }
  return out;
}
