// De kleding van de verhaalcast, afgeleid uit het personageblad (#1366): het veld `look` van elk dossier (characterdossiers*.js) zegt wat
// iemand draagt ("bakkersschort, meel op de mouwen", "pet, overall, modderlaarzen"); dit bestand maakt daar een outfit van op de
// modulaire basis (modularlooks.js PART_MAP, ADR 0052): romp, benen, voeten, pet, bril, sjaal, baard, leeftijd. Zo volgt de kleding het
// blad en staat er geen figuur in een scène met alleen een kleur en een toevalskop.
//
// Pure data en regels, zonder three.js. `applyCastOutfits(NPC, dossiers)` vult elk NPC-figuur van missionstory.js aan dat nog geen eigen
// `look.top` heeft; wat met de hand is gekozen (Jelle, Mem, Beppe, Rikus, de tweeling) blijft zoals het was. Het pack heeft geen schort of
// hoed: een schort wordt een overhemd en een hoed blijft weg (de hoedkoepel is een pet); dat staat hieronder bij de regels.
// Samen spelen: de outfit hangt aan het personage, niet aan een speler; een gast ziet dezelfde kleding als de gastheer.

// Eerste regel die past per veld wint. patch = velden van `look` (buildPersonMesh-opties).
const RULES = [
  // romp en benen
  { re: /uniform|verpleegsters|kustwacht/, patch: { top: 'jacket', bottom: 'trousers', shoeType: 'leather' } },
  { re: /\bpak\b|colbert|blazer|omroepersjas|donker gilet/, patch: { top: 'blazer', bottom: 'trousers', shoeType: 'leather' } },
  { re: /overall|tuinbroek|werkjack/, patch: { top: 'longsleeve', bottom: 'jeans', shoeType: 'boot' } },
  { re: /regenjas/, patch: { top: 'raincoat' } },
  { re: /overjas|mantel|stationsjas|havenjas|duivenjas|jas\b/, patch: { top: 'coat' } },
  { re: /hoodie/, patch: { top: 'hoodie', bottom: 'jeans' } },
  { re: /vest\b/, patch: { top: 'cardigan' } },
  { re: /trui/, patch: { top: 'sweater' } },
  { re: /\bjack\b|windjack|bodywarmer|hesje|gilet/, patch: { top: 'jacket' } },
  { re: /schort|schippers/, patch: { top: 'shirt' } },   // een schort bestaat niet in het pack: een overhemd, de kleur komt uit het blad
  { re: /ruitoverhemd|overhemd|shirt/, patch: { top: 'shirt' } },
  { re: /jurk/, patch: { top: 'dress', bottom: 'dress' } },
  // voeten
  { re: /laarzen|modderlaarzen/, patch: { shoeType: 'boot' } },
  { re: /gympen|sneakers/, patch: { shoeType: 'sneaker' } },
];
const SINGLE = [
  { key: 'hat', re: /platte pet/, value: 'flatcap' },
  { key: 'hat', re: /\bmuts\b|schippersmuts|frituurmuts|beanie/, value: 'beanie' },
  { key: 'hat', re: /\bpet\b|petje|\bpet,/, value: 'cap' },
  { key: 'glasses', re: /bril|montuur|pilotenbril|leesbril/, value: true },
  { key: 'shades', re: /zonnebril|pilotenbril/, value: true },
  { key: 'scarf', re: /sjaal/, value: true },
  { key: 'facial', re: /snor/, value: 'moustache' },
  { key: 'facial', re: /baard/, value: 'beard' },
  { key: 'facial', re: /stoppel/, value: 'stubble' },
  { key: 'bag', re: /aktetas|boodschappentas|schoudertas|fietstas|tas\b/, value: 'shoulder' },
];
const COLORS = { rode: 0xc8102e, rood: 0xc8102e, blauwe: 0x1d4f9c, blauw: 0x1d4f9c, witte: 0xeeeeea, wit: 0xeeeeea, gele: 0xe8c030, geel: 0xe8c030, groene: 0x2e7d4f, groen: 0x2e7d4f, zwarte: 0x2b2f36, zwart: 0x2b2f36, grijze: 0x8a8580, oranje: 0xe07b1f, violette: 0x7a6a98, marineblauwe: 0x223a66 };
const hatColorOf = (txt) => { const m = /(\w+)\s+(?:platte pet|muts|pet|schippersmuts)\b/.exec(txt); return m && COLORS[m[1]] != null ? COLORS[m[1]] : null; };

// De leeftijdsklasse uit het blad: volwassen of oud (er zijn geen kinderen, #1460).
export function ageClass(d) {
  const a = Number(d && d.age);
  if (!Number.isFinite(a)) return 'adult';
  return a >= 65 ? 'old' : 'adult';   // geen minderjarige personages (leeftijd.js): een dossierleeftijd onder de 18 wordt als jongvolwassene gebouwd
}

// Het blad -> de `look` van de outfit; alleen de velden die het blad echt noemt, de rest laat de mapper kiezen.
export function outfitFromDossier(d) {
  const text = String((d && d.look) || '').toLowerCase();
  const out = {};
  if (!text || /^n\.v\.t\./.test(text) || /alleen een stem/.test(text)) { const a = ageClass(d); return a === 'adult' ? out : { age: a }; }
  for (const r of RULES) if (r.re.test(text)) for (const [k, v] of Object.entries(r.patch)) if (!(k in out)) out[k] = v;
  for (const r of SINGLE) if (!(r.key in out) && r.re.test(text)) out[r.key] = r.value;
  if (out.hat) { const c = hatColorOf(text); if (c != null) out.hatColor = c; }
  const age = ageClass(d);
  if (age !== 'adult') out.age = age;
  return out;
}

// Figuren van wie het blad geen kleding noemt (alleen een stem, een dier-achtige bijrol, een dossier dat ontbreekt, "n.v.t."): die staan toch
// soms als mens in beeld (een telefoonstem met een gezicht in de cutscene, de toerist op het plein). Eén met de hand gekozen outfit per sleutel,
// bij elkaar op één plek zodat de audit (scripts/castoutfits_test.mjs, cast_figuren_audit_test.mjs) ziet dat niemand kaal in een scène staat.
// Elke regel zegt waarom; de kleuren blijven die van `shirt` in missionstory.js.
export const FALLBACK_OUTFITS = Object.freeze({
  berend: { top: 'jacket', bottom: 'trousers', shoeType: 'leather' },     // stevig en nors, arm in het gips: een gewone jas boven nette broek
  torenwachter: { top: 'cardigan', bottom: 'trousers', shoeType: 'leather' },   // 88, alleen aan de telefoon: een vest, zoals een oude man thuis
  toerist: { top: 'tee', bottom: 'shorts', shoeType: 'sneaker', hat: 'cap' },   // zomer op het plein: korte broek en een pet tegen de zon
  trainer: { top: 'hoodie', bottom: 'jeans', shoeType: 'sneaker' },        // Trainer Eppo van de Talentenklasse: trainingsjack
  anneke: { top: 'cardigan', bottom: 'jeans', shoeType: 'leather' },       // Tessa's moeder, 52: vest en gewone broek
  annemarie: { top: 'sweater', bottom: 'jeans', shoeType: 'sneaker' },     // alleen een stem; een trui voor als ze toch in beeld komt
  loods: { top: 'jacket', bottom: 'trousers', shoeType: 'leather' },       // alleen een stem aan de marifoon; een scheepsjack
  hilbrand: { top: 'shirt', bottom: 'trousers', shoeType: 'leather' },     // verslaggever, stem en tekst: overhemd
  bewaarder: { top: 'cardigan', bottom: 'trousers', shoeType: 'leather' }, // het blad noemt een hoed; het pack heeft er geen, dus een vest met speldje
  mintje: { top: 'dress', bottom: 'dress', shoeType: 'leather' },          // 81, kroontje van bietenloof (kroontje is rekwisiet): een jurk
  wiersma: { top: 'cardigan', bottom: 'skirt', shoeType: 'leather' },      // 81, groot vergrootglas: vest en rok
  kind: { top: 'tee', bottom: 'shorts', shoeType: 'sneaker', hat: 'cap' },           // 8 jaar, zonnehoed (een pet) in de zomer
  sipke: { top: 'jacket', bottom: 'jeans' },                               // laarzen en kompas: een stevige jas (laarzen komen uit het blad)
  wiebe: { top: 'jacket', bottom: 'jeans', shoeType: 'boot' },             // megafoon en rode muts (de muts staat al): werkjack
  loketbediende: { top: 'shirt', bottom: 'trousers', shoeType: 'leather' },
  hidde: { top: 'longsleeve', bottom: 'jeans', shoeType: 'boot' },
  albert: { top: 'blazer', bottom: 'trousers', shoeType: 'leather' },      // voorzitter met sjaal (de sjaal staat al): colbert
  jurylid: { top: 'blazer', bottom: 'trousers', shoeType: 'leather' },
  daan: { top: 'jacket', bottom: 'jeans', shoeType: 'sneaker' },           // glimmend jasje bij de gitaar
  femke: { top: 'jacket', bottom: 'jeans', shoeType: 'sneaker' },          // gele keepersjack
  hennie: { top: 'jacket', bottom: 'trousers', shoeType: 'leather' },      // linnen jasje
  gosse: { top: 'coat', bottom: 'trousers', shoeType: 'leather' },        // de carnavalsprins van Grijpskerk: rode cape boven nette broek
  ria: { top: 'cardigan', bottom: 'trousers', shoeType: 'leather' },       // maakt de Straatkrant met potlood: een vest, zoals thuis aan tafel
});

// Vul de NPC-tabel aan. Een figuur met eigen `look.top` blijft ongemoeid (met de hand gekozen); anders komen de velden uit het blad onder
// de eventuele eigen velden van de figuur (leeftijd, kapsel) te liggen. Geeft de lijst sleutels die zijn aangevuld.
export function applyCastOutfits(NPC, dossiers) {
  const bySpeaker = new Map();
  for (const d of dossiers) { if (d.speakerKey && d.speakerKey !== 'n.v.t.' && !bySpeaker.has(d.speakerKey)) bySpeaker.set(d.speakerKey, d); if (!bySpeaker.has(d.id)) bySpeaker.set(d.id, d); }
  const done = [];
  for (const [k, def] of Object.entries(NPC)) {
    if (def.look && def.look.top) continue;
    const d = bySpeaker.get(k);
    const gen = d ? outfitFromDossier(d) : {};
    // het blad noemt geen romp: de met de hand gekozen terugval vult aan wat ontbreekt (de velden uit het blad gaan voor)
    const fb = !gen.top && FALLBACK_OUTFITS[k] ? FALLBACK_OUTFITS[k] : null;
    if (!Object.keys(gen).length && !fb) continue;
    def.look = { ...(fb || {}), ...gen, ...(def.look || {}) };
    done.push(k);
  }
  return done;
}
