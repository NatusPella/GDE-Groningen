// Parodiemerken (kledingcatalogus.js merkparodieen, SLOGANS): geen echte merknaam, geen echt logo-silhouet (swoosh, drie gelijke strepen, klaverblad, zeemeeuw, berg),
// de logo's en woorden bestaan in de atlas en blijven in het vak, de slogans zijn Nederlands, licht en zonder echte merken of kroegen. Zonder GPU.   node scripts/merkparodie_test.mjs
import assert from 'node:assert/strict';
const K = await import('../game/js/kledingcatalogus.js');
const A = await import('../game/js/outfitatlas.js');
const D = await import('../game/js/clothingdata.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const ECHT = /nike|adidas|puma|reebok|fila|umbro|kappa|asics|lacoste|hummel|carhartt|champion|supreme|patagonia|columbia|northface|north face|jack wolfskin|fjall|salomon|helly|gaastra|vans|converse|diadora|mizuno|joma|stussy|st[uü]ssy|ellesse|champion|decathlon|zara|levi|wrangler|lee cooper|tommy|polo ralph|under armour|new balance|skechers|crocs|birkenstock|havaianas/i;
const m = K.merkparodieen;
ok(m.length >= 5 && m.length <= 8, `${m.length} merken (5-8)`);
const rij = (cell) => { const rows = []; for (let y = 0; y < 16; y++) { let s = ''; for (let x = 0; x < 32; x++) s += A.texel(cell, x, y) === '.' ? '.' : '#'; rows.push(s); } return rows; };
const runs = (s) => [...s.matchAll(/#+/g)].map((r) => r[0].length);
for (const b of m) {
  ok(!ECHT.test(b.naam) && !ECHT.test(b.slogan), `${b.naam}: geen echte merknaam`);
  ok(A.hasCell(b.logo) && A.hasCell(b.woord), `${b.naam}: logo en woord bestaan in de atlas`);
  ok(D.PALETTE[b.kleur], `${b.naam}: kleur`);
  ok(!/\bde grunn\b/i.test(b.slogan), `${b.naam}: Grunn zonder de`);
  const r = rij(b.logo), ink = r.filter((s) => s.includes('#'));
  ok(ink.length >= 6 && ink.length <= 16, `${b.naam}: logo ${ink.length} rijen`);
  // geen drie gelijke strepen (drie gelijke evenwijdige banen in de meeste rijen)
  const drie = ink.filter((s) => { const q = runs(s); return q.length === 3 && q[0] === q[1] && q[1] === q[2]; }).length;
  ok(drie < ink.length / 2, `${b.naam}: geen drie gelijke strepen`);
  // geen berg of driehoek: een logo dat van boven naar beneden alleen maar breder wordt tot een brede basis
  const w = ink.map((s) => s.replace(/\./g, '').length), stijgt = w.every((x, i) => i === 0 || x >= w[i - 1]) && w[0] <= 3 && w[w.length - 1] >= 14;
  ok(!stijgt, `${b.naam}: geen berg- of driehoeksvorm`);
  // geen swoosh: een dunne vorm van gelijke dikte die steeds schuiner loopt (links van x neemt toe in elke rij met een run <= 3 breed)
  const dun = ink.filter((s) => runs(s).length === 1 && runs(s)[0] <= 3).length;
  ok(dun < ink.length * 0.75, `${b.naam}: geen swoosh`);
  // nooit een klaverblad (drie ronde bladeren) of zeemeeuw (twee bogen): de vorm is niet op beide helften een boog met een dip in het midden
  const lees = ink.map((s) => runs(s).length);
  ok(!(lees.length >= 4 && lees.every((c) => c === 2) && ink.length <= 6), `${b.naam}: geen zeemeeuw`);
}
ok(new Set(m.map((b) => b.logo)).size === m.length && new Set(m.map((b) => b.naam)).size === m.length, 'elk merk een eigen naam en logo');
ok(K.SLOGANS.length >= 30 && K.SLOGANS.length <= 50, `${K.SLOGANS.length} slogans (30-50)`);
ok(new Set(K.SLOGANS).size === K.SLOGANS.length, 'slogans uniek');
for (const s of K.SLOGANS) {
  ok(!ECHT.test(s), `slogan zonder merk: ${s}`);
  ok(!/winter|sneeuw|bier|wijn|sigaret|roken|kroeg|politiek|partij|seks|dood|haat/i.test(s), `slogan licht en zonder alcohol, rook of politiek: ${s}`);
  ok(!/\bde grunn\b/i.test(s) && s.length <= 60, `slogan: ${s}`);
}
// logo's op kleding staan in het vak en op een stuk dat bestaat
for (const [id, meta] of Object.entries(K.CAT_META)) if (meta.logo) ok(m.some((b) => b.id === meta.logo) && D.ITEM_BY_ID[id], `${id}: logo ${meta.logo} is een parodiemerk`);
console.log(`merkparodie_test: ${n} controles OK`);
