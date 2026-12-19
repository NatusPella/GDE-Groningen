// De mens van docs/kleding-poppetje.html (#1151) bouwen met de echte spelcode, zoals M.buildModularFromAppearance maar met de gekozen kleding precies zoals ze is (het spel vult
// bovenstuk, onderstuk en schoenen zelf aan: elke figuur is gekleed; de maker laat dat uit als je 'precies zo' kiest). Zonder import: G = { M: modularpeople, ML: modularlooks, C: clothing, CH: clothinghair },
// rigs = { man, vrouw } (het resultaat van M.registerModularRig). Zo draait dit in de pagina en in de test.
import { wornOf } from './poppetje_code.mjs';

// De toestand van de pagina als 'appearance' voor modularlooks.js lookFromAppearance.
export function appearance(G, S) {
  const extras = S.extras && (S.extras.number || S.extras.sponsor) ? { number: S.extras.number || 0, numberStyle: 'rug', nameBar: false, sponsor: S.extras.sponsor ? { color: 0xe8e6e0, size: 'normaal' } : null } : null;
  const ol = G.C.outfitToLook(wornOf(S), {}, extras);
  const look = { ...ol.look };
  // de leeftijd van het spel (leeftijd.js): de oude naam voor de figuurbouwer en de lengte van de categorie
  const vorm = G.LF ? G.LF.leeftijdsVorm(S.seed, S.age || 'volwassen', S.female) : null;
  if (S.age === 'bejaard') look.age = 'old';
  const hs = (S.height || 1) * (vorm ? vorm.schaal : 1);
  if (hs !== 1) look.heightScale = hs;
  return { ...ol, skin: S.skin, seed: S.seed, variant: S.female ? 'female' : 'male', look, noHide: !!S.noHide };
}

// Een modulaire mens (THREE.Group met de ene SkinnedMesh), of werpt een fout.
export function buildPerson(G, S, rigs) {
  const a = appearance(G, S);
  const lk = G.ML.lookFromAppearance(a, G.M.modularPartIds());
  if (!lk) throw new Error('geen look');
  if (S.exact) {
    const vol = a.look.volume || [];
    lk.wear = (lk.wear || []).filter((w) => w !== 'kledingvolume');
    if (vol.length) { lk.wear.push('kledingvolume'); lk.wearParams.kledingvolume = { pieces: vol.map((e) => [e[0], e[1], e[2]]), level: 1 }; } else delete lk.wearParams.kledingvolume;
    lk.capVolume = vol.some((e) => e[0] === 'hoed');
  }
  lk.mood = S.mood;
  const rig = rigs[lk.rig], bt = lk.body && G.CH.BODY_TYPES[lk.body];
  lk.scale = (rig.man.schaal || 1) * Math.max(0.92, Math.min(1.08, (a.look.heightScale || 1) * (bt ? bt.hs : 1))) * (lk.old ? 0.985 : 1);   // (de lengte van de categorie zit al in heightScale)
  const g = G.M.buildModularPerson(lk.seed, { look: lk });
  if (bt) { g.scale.x *= Math.max(0.9, Math.min(1.15, bt.bs || 1)); g.scale.z = g.scale.x; }
  return g;
}

// De beginstand van de pagina.
export const defaultState = () => ({
  female: false, age: 'volwassen', body: 'gemiddeld', height: 1, skin: 0xd9a47a, seed: 5, mood: 'neutraal', hairStyle: 'short', hairColor: 'naturel',
  worn: { top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, extras: { number: 0, sponsor: false }, exact: true,
});

// Kiest een leeftijdscategorie met wat het spel er bij hoort (leeftijd.js haarKeuze en leeftijdsVorm): kapsel, haarkleur (grijs, wit of kaal bij een bejaarde), en een kans op een bril of hoed.
// Verandert S (en geeft S terug); de kleding die de speler al koos blijft staan, een bril of hoed komt alleen in een leeg slot.
const HAIR_OF = { grijs: 'grijs', wit: 'platina', geverfd: 'roze' };
export function applyAge(G, S, cat) {
  S.age = cat;
  if (!G.LF) return S;
  const hk = G.LF.haarKeuze(S.seed, cat, S.female), vorm = G.LF.leeftijdsVorm(S.seed, cat, S.female);
  S.hairStyle = G.CH.HAIR_STYLE_IDS.includes(hk.stijl) ? hk.stijl : S.hairStyle;
  S.hairColor = HAIR_OF[hk.kleur] || (['naturel', 'zwart', 'bruin', 'blond', 'ros'].includes(S.hairColor) ? S.hairColor : 'bruin');
  if (vorm.bril && !S.worn.glasses) S.worn.glasses = 'leesbril.' + G.D.ITEM_BY_ID.leesbril.colors[0];
  if (vorm.hoed && !S.worn.hat) S.worn.hat = 'pet.' + G.D.ITEM_BY_ID.pet.colors[0];
  return S;
}
