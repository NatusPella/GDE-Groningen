// Het uiterlijk van een voorbijganger naar zijn leeftijdscategorie (#1460, leeftijd.js): de look die scene3d.js pedModularAppearance aan de
// modulaire mens geeft. Pure functie, geen three. Wat de kleding-agent al kiest (npcLook: stukken, kleuren) blijft; de leeftijd bepaalt wat erbij komt of verandert:
//  student   gekleurd haar vaker; jongvolwassen proporties
//  volwassen zoals npcLook
//  bejaard   grijs of wit haar, stoep, langzamer, bril en platte pet vaker, een stok of rollator als rekwisiet (alleen als de animatie het kent: look.prop)
import { pedLeeftijd, pedHulpmiddel } from './pedcat.js';
import { legacyVan, leeftijdsVorm, haarKeuze } from './leeftijd.js';

const GEVERFD = [0xd14a8f, 0x3a7bd5, 0x2fb59a, 0x8a4fd1, 0xe0642a, 0xc83a3a];

// cat: de categorie; p: de voetganger (_lookSeed, hulpmiddel); n: npcLook-uitkomst; extra: fanLook; female: het geslacht van het lichaam.
export function leeftijdLook(cat, p, n, extra, female) {
  const seed = p._lookSeed ?? 0;
  const vorm = leeftijdsVorm(seed, cat, female);
  let look = { ...(n && n.look), ...(extra || {}), age: legacyVan(cat), ageCat: cat };
  let hair = n ? n.hair : undefined, hairStyle = n ? n.hairStyle : undefined, body = n ? n.body : undefined;
  if (cat === 'student') {
    const h = haarKeuze(seed, cat, female);
    if (h.kleur === 'geverfd') hair = GEVERFD[Math.floor(((seed * 7.77) % 1 + 1) % 1 * GEVERFD.length)];
  } else if (cat === 'bejaard') {
    look.stoep = vorm.stoep; look.gang = vorm.gang;
    const hm = pedHulpmiddel(p) ?? vorm.rekwisiet;
    if (hm) look.prop = hm;   // 'stok' | 'rollator' (animatie-agent: wanneer de set bestaat, hangt hij er in een hand)
    if (vorm.bril) look.glasses = true;
  }
  return { look, hair, hairStyle, body, vorm };
}

// De schaal van een figuur in de verre menigte (farcrowd3d.js): 1 voor een volwassene van de nominale lengte; bejaarden iets kleiner. Gecachet op de ped.
export function farSchaal(p, female) {
  if (p._fs !== undefined) return p._fs;
  const cat = pedLeeftijd(p);
  p._fs = cat === 'bejaard' ? 0.97 : 1;
  return p._fs;
}
