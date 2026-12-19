// De "custom gebouwen" die de beeldvergelijking kent: een lijst { slug, name, kind, fp, big, lat, lon, build(lod) -> groups, hash }.
// Heroes komen uit het register (heroregistry.js) en de voetafdruktabel; nieuwe heroes van andere agents verschijnen vanzelf zodra ze
// in HERO_FOOTPRINTS staan. Provinciekits: zie kitBuildings() (steekproef uit het kaartbestand, alleen als het aanwezig is).
import '../node3d.mjs';
import { createHash } from 'node:crypto';
const { worldToWgs } = await import('../../game/js/rdnew.js');
const K = await import('../../game/js/landmarks/herokit.js');
const R = await import('../../game/js/landmarks/heroregistry.js');
const F = await import('../../game/js/landmarks/herofootprints.js');

export const modelHash = (groups) => {
  const h = createHash('sha1');
  for (const g of groups) { const p = Float32Array.from(g.p), c = Float32Array.from(g.c); h.update(Buffer.from(p.buffer)); h.update(Buffer.from(c.buffer)); }
  return h.digest('hex').slice(0, 12);
};
export const slugOf = (fp) => (fp.entry + (fp.n ? '_' + fp.n : '') + (fp.entry === 'pakhuis' ? '_' + fp.key.split(' ')[1] : '')).toLowerCase().replace(/[^a-z0-9_]/g, '');

// Commons-categorieen van de heroes (alleen voor de ontwikkelaarsvergelijking); zonder regel zoekt beeld_bronnen.mjs een categorie met Groningen in de naam
const COMMONS = { martinitoren: 'Category:Martinitoren', martinikerk: 'Category:Martinikerk (Groningen)', goudkantoor: 'Category:Goudkantoor (Groningen)', stadhuis: 'Category:Stadhuis van Groningen', hoofdstation: 'Category:Groningen railway station', euroborg: 'Category:Euroborg', museum: 'Category:Groninger Museum', forum: 'Category:Forum Groningen', academiegebouw: 'Category:Academiegebouw (Groningen)', deraakerk: 'Category:Der Aa-kerk', prinsenhof: 'Category:Prinsenhof (Groningen)', provinciehuis: 'Category:Provinciehuis Groningen', korenbeurs: 'Category:Korenbeurs, Groningen' };

export function heroBuildings() {
  const out = [];
  for (const fp of F.HERO_FOOTPRINTS) {
    const entry = R.heroEntry(fp.entry); if (!entry) continue;
    const [lat, lon] = worldToWgs(fp.x, fp.y);
    out.push({
      slug: slugOf(fp), name: fp.key, kind: 'hero', fp, entry, lat, lon, commonsCategory: COMMONS[fp.entry] || null, big: Math.max(fp.len, fp.wid) / 2, h: entry.realH,
      build(lod = 0) {
        const B = new K.HeroBuilder(lod);
        const P = { len: fp.len, wid: fp.wid, h: entry.realH };
        for (const _ of entry.build(B, P)) void _;
        return B.groups;
      },
    });
  }
  return out;
}
export const allBuildings = () => [...heroBuildings()];
