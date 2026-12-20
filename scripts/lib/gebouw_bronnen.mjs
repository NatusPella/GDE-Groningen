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

// ---- provinciekits (kerken, molens, borgen, boerderijen, torens ...) uit game/landmarkkits.json ------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
const LK = await import('../../game/js/landmarkkit.js');
const { groupsFromGeometry } = await import('./model_render.mjs');
const root = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');

// gespreide keuze (deterministisch): eerst de meest westelijke, dan steeds de verste van de gekozen; met naam eerst
export function spreadOrder(list) {
  const named = list.filter((c) => c.name), s = (named.length >= 6 ? named : list).slice().sort((a, b) => a.x - b.x || a.y - b.y);
  if (!s.length) return [];
  const pick = [s[0]], dmin = s.map((c) => Math.hypot(c.x - s[0].x, c.y - s[0].y));
  while (pick.length < s.length) {
    let bi = -1, bd = -1;
    for (let i = 0; i < s.length; i++) if (dmin[i] > bd) { bd = dmin[i]; bi = i; }
    pick.push(s[bi]);
    for (let i = 0; i < s.length; i++) dmin[i] = Math.min(dmin[i], Math.hypot(s[i].x - s[bi].x, s[i].y - s[bi].y));
  }
  return pick;
}
const KIT_QUOTA = { mill: 30, castle: 15, farm: 15, tower: 15, silo: 5, factory: 5, pakhuis: 5, school: 5, station: 5 };

// opties: { churches: aantal kerken van de steekproef per type [saal, gotisch, romaans, klokkenstoel], others: kits van andere soorten (standaard de quota's) }
export function kitBuildings({ churchIds = null, quota = KIT_QUOTA } = {}) {
  const j = JSON.parse(fs.readFileSync(path.join(root, 'game', 'landmarkkits.json'), 'utf8'));
  const picks = [];
  if (churchIds) for (const i of churchIds) picks.push({ i, kind: 'kerk' });
  for (const [k, n] of Object.entries(quota)) {
    const list = j.items.map((it, i) => ({ it, i })).filter(({ it }) => it.k === k && (k !== 'tower' || true)).map(({ it, i }) => ({ i, x: it.x, y: it.y, name: it.n || '' }));
    for (const c of spreadOrder(list).slice(0, n)) picks.push({ i: c.i, kind: k });
  }
  const out = [];
  for (const { i, kind } of picks) {
    const item = j.items[i], p = LK.landmarkParams(item);
    if (!p) continue;
    const [lat, lon] = worldToWgs(p.x, p.y);
    const len = p.len || 12, wid = p.wid || 12;
    out.push({
      slug: 'kit_' + i, name: (item.n || kind) + ' (kit ' + i + ')', kind: kind === 'kerk' ? 'kerk' : 'kit', fp: { entry: 'kit', x: p.x, y: p.y, angle: p.angle || 0, len, wid }, lat, lon, commonsCategory: null,
      big: Math.max(len, wid) / 2, h: p.top || 15,
      build(lod = 0) { return groupsFromGeometry(LK.landmarkGeometry(LK.landmarkParams(item), lod).geometry); },
    });
  }
  return out;
}

// alle custom gebouwen: de heroes (register), de kerkensteekproef en een steekproef van de andere kits; `soort` beperkt (hero, kerk, kit)
export async function allBuildings({ soort = null } = {}) {
  const out = [...heroBuildings()];
  if (!soort || soort.includes('kerk') || soort.includes('kit')) {
    const { steekproef } = await import('../hero/kerken_steekproef.mjs');
    out.push(...kitBuildings({ churchIds: steekproef().map((c) => c.i) }));
  }
  return soort ? out.filter((b) => soort.includes(b.kind)) : out;
}
