// Kleding (epic Kleding, 21-11): de menu's van de kledingwinkel en de kast, in de vorm van shopui.js (secties met items). Zonder DOM
// en zonder three; shops.js geeft de dingen mee die in zijn eigen staat zitten (geld, het personage, de preview, het uiterlijk).
//
// De kledingwinkel: een wisselend aanbod per winkel en dag, een uitverkoop op vrijdag, sets en losse stukken, passen in de preview
// (elk stuk laat zich op je eigen personage zien voor je het koopt; slepen draait). De kast: alles wat je hebt per slot, aan of uit,
// vijf outfits, en de sets die compleet zijn.
import { SLOTS, SLOT_IDS, SPORT_IDS, PROFILES, RARITY, SETS, LOOKS, setsFor, parsePiece, pieceLabel, pieceSlot, colorHex, colorName } from './clothingdata.js';
import { soundForSlot } from './clothingsfx.js';
import { vermommingTekst } from './kledingkeuze.js'; // #1639: de outfitlijst zegt welke outfit een vermomming is
import { disguiseStars, pieceDisguises, DISGUISE_TEXT } from './disguise.js'; // golf4-g2: alleen een ander bovenstuk of een hele set haalt een ster weg
import {
  ownsPiece, ownedPieces, givePiece, effectiveWorn, wornPieces, wearPiece, takeOffSlot, takeOffBlock, wearSet, setPriceFor, missingOf, setBonus,
  presetsOf, presetCode, savePreset, wearPreset, getBody, setBody, shopStock, shopProfiles, shopPrice, saleOn, wornMatches, ownsAll, clothingStats,
  presetIsWorn, presetHolding, suggestPresetName, canUndoPreset, undoPreset, clearPreset,
} from './clothing.js';
import { euro } from './geldtekst.js';
import { kastHaarSecties } from './karakterkast.js'; // karaktermaker: het haar dat je hebt, in de kast
import { BODY_IDS, BODY_TYPES } from './clothinghair.js';
import { KLEDING_TABS, inTab } from './uiterlijk.js'; // #1754: tabbladen Heren, Dames en Uni sorteren, nooit een beperking

const GROUPS = [
  { title: 'Hoofd en gezicht', tab: 'Hoofd', slots: ['hat', 'glasses', 'face', 'neck'] },
  { title: 'Boven', tab: 'Boven', slots: ['top', 'outer'] },
  { title: 'Onder en voeten', tab: 'Onder', slots: ['bottom', 'shoes'] },
  { title: 'Tassen en sieraden', tab: 'Tassen', slots: ['back', 'jewel', 'wrist', 'hands'] },
  { title: 'Sport', tab: 'Sport', slots: SLOT_IDS, sport: true }, // voetbalkleding (22-11): alle sportstukken bij elkaar, ook shirt, broek en schoenen
];
// Versie 2 (ADR 0096): in de winkel en de kast kies je per plek op je lijf. De titel van de groep blijft de sectietitel, het tabblad en de
// kop op het scherm zijn de plek. Gezicht, hals en sieraden zijn samen Extra: daar is per plek te weinig voor een eigen tabblad.
const SLOT_TAB = { hat: 'Hoofd', glasses: 'Bril', top: 'Shirt', outer: 'Jas', bottom: 'Broek', shoes: 'Schoenen', back: 'Tas' };
const delen = (g) => (g.sport ? [{ tab: g.tab, slots: g.slots }]
  : [...new Set(g.slots.map((id) => SLOT_TAB[id] || 'Extra'))].map((tab) => ({ tab, slots: g.slots.filter((id) => (SLOT_TAB[id] || 'Extra') === tab) })));
// Sportstukken staan onder Sport en niet nog eens onder hun slot (de andere groepen laten ze weg)
const inGroup = (g, piece) => SPORT_IDS.has(parsePiece(piece).item.id) === !!g.sport;
const slotLabel = (id) => (SLOTS.find((s) => s.id === id) || {}).label || id;
const lower = (s) => String(s || '').toLowerCase();

// Wat de winkel toont: het stuk zelf (of de set als compositie). Kast en pashokje tonen altijd het personage met het aan (21-12): daar is
// "hoe staat het mij" de vraag.
const viewPiece = (ctx, piece, worn) => (!ctx.fitting && ctx.pieceOf ? ctx.pieceOf(piece) : ctx.previewOf(worn));
const viewSet = (ctx, s, worn) => (!ctx.fitting && ctx.setOf ? ctx.setOf(s.pieces) : ctx.previewOf(worn));
// De winkel (eigenaar 22-11): het stuk links en rechts het personage dat het draagt, naast elkaar. Zonder duoOf (oude aanroeper) valt het terug op het stuk.
const shopViewPiece = (ctx, piece, worn) => (!ctx.fitting && ctx.duoOf ? ctx.duoOf({ piece }, worn) : viewPiece(ctx, piece, worn));
const shopViewSet = (ctx, s, worn) => (!ctx.fitting && ctx.duoOf ? ctx.duoOf({ pieces: s.pieces }, worn) : viewSet(ctx, s, worn));
const withPiece = (worn, piece) => { const x = parsePiece(piece); return x ? { ...worn, [x.item.slot]: piece } : worn; };
const withoutSlot = (worn, slot) => { const o = { ...worn }; delete o[slot]; return o; };

function describe(piece) {
  const x = parsePiece(piece);
  if (!x) return '';
  const r = RARITY[x.item.rarity];
  return `${x.item.desc}.${r && x.item.rarity !== 'g' ? ' ' + r.label + '.' : ''}`; // de plek staat al op het tabblad
}

// Vergelijken in de winkel (verfijnronde 22-11): wat gaat eruit als je dit aantrekt, en bij uitverkoop de gewone prijs. Eén korte regel erachter.
export function compareNote(worn, piece, x, normalPrice = 0) {
  const cur = worn[x.item.slot];
  const was = cur && cur !== piece ? parsePiece(cur) : null;
  const parts = [];
  if (was) parts.push(`Vervangt ${lower(pieceLabel(was))}`);
  if (normalPrice > 0) parts.push(`Gewoon ${euro(normalPrice)}`);
  return parts.length ? ` · ${parts.join(' · ')}` : '';
}

// De kleur als swatch; stukken zonder eigen kleur (baard) tonen er geen.
const swatchOf = (piece, hexCss) => { const x = parsePiece(piece); return x && x.color !== 'natuur' ? [hexCss(x.hex)] : []; };

// De kledingcategorie-iconen (shopicons.js, kl_*): een pictogram per slot, zodat de lijst op één blik leest.
export const SLOT_ICON = {
  hat: 'kl_hoed', glasses: 'kl_bril', face: 'kl_gezicht', neck: 'kl_hals', top: 'kl_shirt', outer: 'kl_jas', bottom: 'kl_broek', shoes: 'schoen',
  back: 'kl_tas', jewel: 'kl_sieraad', wrist: 'kl_horloge', hands: 'kl_hand', legs: 'kl_sok', guard: 'kl_scheen', prop: 'kl_hand',
};
const iconOf = (piece) => SLOT_ICON[(parsePiece(piece) || { item: {} }).item.slot] || 'kleding';

// Een stuk aan: de winkel krijgt het te horen (prestaties) en het ritselt (clothingsfx.js; een jas gaat dicht met een rits).
function wore(ctx, piece) {
  ctx.onWear && ctx.onWear(piece);
  ctx.sound && ctx.sound(soundForSlot(pieceSlot(piece)));
}

// Een stuk dat je al hebt: aantrekken, of uitdoen als je het aan hebt.
function wardrobeItem(ctx, piece) {
  const x = parsePiece(piece);
  const ch = ctx.ch;
  const worn = wornPieces(ch);
  const on = worn[x.item.slot] === piece;
  const block = on ? takeOffBlock(ch, x.item.slot) : '';
  return {
    id: 'c-' + piece, icon: iconOf(piece),
    label: pieceLabel(x),
    desc: describe(piece),
    price: 0,
    keepFocus: true,
    verb: on ? 'Uitdoen' : 'Aantrekken',
    ...(ctx.pieceOf ? { thumb: ctx.pieceOf(piece) } : {}), // de tegel toont het stuk zelf, het grote voorbeeld toont het op jou
    tag: on ? 'Aan' : '',
    swatch: swatchOf(piece, ctx.hexCss),
    preview: ctx.previewOf(on ? effectiveWorn(ch) : withPiece(effectiveWorn(ch), piece)),
    disabled: on && block ? block : '',
    buy() {
      if (on) {
        const r = takeOffSlot(ch, x.item.slot);
        if (!r.ok) return null;
        ctx.apply(0);
        ctx.sound && ctx.sound('clothes_rustle');
        return `${x.item.label} uitgedaan`;
      }
      const r = wearPiece(ch, piece);
      if (!r.ok) return null;
      const lost = ctx.apply(pieceDisguises(x.item.slot) ? 1 : 0);
      wore(ctx, piece);
      return `${x.item.label} aan${lost ? '. ' + DISGUISE_TEXT : ''}`;
    },
  };
}

function setWardrobeItem(ctx, s) {
  const ch = ctx.ch;
  const on = wornMatches(ch, s.pieces);
  const bonus = s.bonus && s.bonus.stealth ? 'Politie raakt je sneller kwijt' : '';
  return {
    id: 'cs-' + s.id, icon: 'kl_outfit',
    label: s.label,
    desc: s.desc,
    price: 0,
    keepFocus: true,
    verb: 'Aantrekken',
    tag: on ? 'Aan' : '',
    effect: bonus,
    swatch: s.pieces.map((p) => parsePiece(p)).filter(Boolean).slice(0, 4).map((x) => ctx.hexCss(x.hex)),
    preview: ctx.previewOf(wornAfterSet(ch, s)),
    disabled: on ? 'Heb je al aan' : '',
    buy() {
      const r = wearSet(ch, s);
      if (!r.ok) return null;
      const lost = ctx.apply(s.bonus && s.bonus.stealth ? s.bonus.stealth : 1);
      wore(ctx, s.pieces[0]);
      return `${s.label} aan${lost ? '. De politie herkent je niet meer zo goed!' : ''}`;
    },
  };
}
// De uitkomst van een set aantrekken, zonder iets te veranderen (voor de preview).
function wornAfterSet(ch, s) {
  const next = { ...effectiveWorn(ch) };
  for (const p of s.pieces) { const x = parsePiece(p); if (x) next[x.item.slot] = p; }
  return next;
}

// ------------------------------------------------------------------------------------------------ de kast
// De melding na het aantrekken van een outfit: "ontbreekt" bij een stuk, "ontbreken" bij meer (review 22-11).
export const outfitMessage = (naam, ontbreekt, welke = '') => (ontbreekt
  ? `${naam} aan, maar ${ontbreekt} ${ontbreekt === 1 ? 'stuk ontbreekt' : 'stukken ontbreken'}${welke ? `: ${welke}` : ''}`
  : `${naam} aan`);
// Dezelfde melding uit de stukken die ontbreken, met de naam van het eerste erbij (verfijnronde 22-11): je ziet wat je nog mist.
export function outfitMessageFor(naam, missing = []) {
  const first = missing.map((p) => parsePiece(p)).find(Boolean);
  const rest = missing.length - 1;
  return outfitMessage(naam, missing.length, first ? `${lower(pieceLabel(first))}${rest > 0 ? ` en ${rest} ander${rest > 1 ? 'e' : ''}` : ''}` : '');
}

const vermomSuffix = (sterren) => { const t = vermommingTekst(sterren); return t ? ` · ${t}` : ''; };

export function wardrobeSections(ctx) {
  const ch = ctx.ch;
  const sections = [];
  const completeSets = [...setsFor(ch), ...LOOKS].filter((s) => ownsAll(ch, s.pieces));
  const presets = presetsOf(ch);
  const worn = wornPieces(ch);
  // de vaste outfits van dit personage staan vooraan, je eigen outfits ernaast
  const eigen = new Set(setsFor(ch).map((s) => s.id));
  const vast = completeSets.filter((s) => eigen.has(s.id));
  if (vast.length) sections.push({ title: 'Sets', kop: ctx.name ? `Van ${ctx.name}` : 'Vaste outfits', tab: 'Outfits', items: vast.map((s) => setWardrobeItem(ctx, s)) });
  if (presets.some(Boolean)) {
    sections.push({
      title: 'Outfits', kop: 'Zelf gemaakt', tab: 'Outfits', keys: true, note: 'Eén druk en je staat er anders bij, ook onderweg met {6}. Bewaar de nieuwe met "Bewaar" hieronder',
      items: presets.map((p, i) => (p ? {
        id: 'cp-' + i, icon: 'kl_outfit', label: p.name, desc: Object.values(p.worn).map((x) => (parsePiece(x) || { item: { label: '' } }).item.label).filter(Boolean).join(', ') + vermomSuffix(disguiseStars(worn, p.worn, { ch, stealth: setBonus(ch).stealth })),
        price: 0, keepFocus: true, verb: 'Aantrekken',
        tag: presetIsWorn(ch, i) ? 'Aan' : '',
        preview: ctx.previewOf({ ...p.worn }),
        disabled: presetIsWorn(ch, i) ? 'Heb je al aan' : '',
        buy() { const voor = wornPieces(ch); const r = wearPreset(ch, i); if (!r.ok) return null; ctx.apply(disguiseStars(voor, wornPieces(ch), { ch, stealth: setBonus(ch).stealth })); ctx.sound && ctx.sound('clothes_rustle'); return outfitMessageFor(p.name, r.missing); },
      } : null)).filter(Boolean),
    });
  }
  // Bewaren: een look die al ergens staat bewaar je niet nog eens, een overschrijving kan met één keuze terug (verfijnronde 22-11)
  const holding = presetHolding(ch);
  const leeg = presets.findIndex((p) => !p); // alleen de eerste lege plek: acht gelijke regels zeggen niets (21-12)
  const saveItems = presets.map((p, i) => {
    if (!p && i !== leeg) return null;
    const same = holding >= 0 && holding !== i ? presets[holding] : null;
    const here = holding === i;
    return {
      id: 'cv-' + i, icon: 'kl_outfit', label: p ? `Overschrijf ${p.name}` : `Bewaar als ${suggestPresetName(ch, i)}`, desc: p ? 'Vervangt wat daar nu staat. Terugzetten kan' : 'Een lege plek',
      price: 0, keepFocus: true, verb: 'Bewaren', preview: ctx.previewOf(effectiveWorn(ch)),
      disabled: here ? 'Staat hier al' : same ? `Staat al in ${same.name}` : '',
      buy() {
        const name = p ? p.name : suggestPresetName(ch, i);
        savePreset(ch, i, name);
        return p ? `${name} overschreven. De vorige zet je hieronder terug` : `Bewaard als ${name}. Wissel onderweg met toets 6`;
      },
    };
  }).filter(Boolean);
  // golf4-g2: een bewaarde outfit weer weggooien (clearPreset bestond al, de kast kende hem niet)
  presets.forEach((p, i) => { if (p) saveItems.push({ id: 'cx-' + i, icon: 'kl_outfit', label: `Gooi ${p.name} weg`, desc: 'De stukken blijven in je kast, alleen de bewaarde outfit verdwijnt', price: 0, keepFocus: true, verb: 'Weggooien', preview: ctx.previewOf({ ...p.worn }), buy() { return clearPreset(ch, i) ? `${p.name} weggegooid` : null; } }); });
  if (canUndoPreset(ch)) {
    saveItems.push({
      id: 'cu', icon: 'kl_outfit', label: 'Zet de vorige outfit terug', desc: 'Je laatste overschrijving ongedaan maken', price: 0, keepFocus: true, verb: 'Terugzetten',
      buy() { const r = undoPreset(ch); return r.ok ? `${r.name} staat weer op plek ${r.index + 1}` : null; },
    });
  }
  if (!ctx.fitting) sections.push(...kastHaarSecties(ctx).map((s) => ({ ...s, tab: 'Haar' })));
  const overig = completeSets.filter((s) => !eigen.has(s.id));
  if (overig.length) sections.push({ title: 'Sets', tab: 'Sets', note: 'Alle stukken erbij? Dan zit er een set in je kast', items: overig.map((s) => setWardrobeItem(ctx, s)) });
  for (const g of GROUPS) {
    for (const deel of delen(g)) {
      const items = [];
      for (const slot of deel.slots) {
        for (const piece of ownedPieces(ch).filter((p) => parsePiece(p).item.slot === slot && inGroup(g, p) && stukInTab(p)).sort()) items.push(wardrobeItem(ctx, piece));
      }
      if (items.length) sections.push({ title: g.title, kop: deel.tab, tab: deel.tab, note: `${items.filter((it) => it.tag === 'Aan').length} aan`, items });
    }
  }
  sections.push({ title: 'Bewaar', tab: 'Outfits', keys: true, note: presets.some(Boolean) ? 'Sla wat je nu aan hebt op in een van de acht outfits' : 'Nog geen outfits: bewaar je eerste, dan wissel je onderweg met {6}', items: saveItems });
  // Postuur: de lichaamsvorm (clothinghair.js). Kleding en haar zijn voor iedereen; alleen de pasvorm hangt van het lichaam af.
  sections.push({
    title: 'Postuur', tab: 'Postuur', note: 'Alleen de pasvorm: elk kledingstuk en elk kapsel past bij elke vorm',
    items: BODY_IDS.map((id) => ({
      id: 'cb-' + id, icon: 'kl_postuur', label: BODY_TYPES[id].label, desc: 'Je lichaamsvorm', price: 0, keepFocus: true, verb: 'Kiezen',
      tag: getBody(ch) === id ? 'Aan' : '', disabled: getBody(ch) === id ? 'Heb je al' : '',
      preview: ctx.previewOf({ ...effectiveWorn(ch), body: id }),
      buy() { if (!setBody(ch, id)) return null; ctx.apply(0); return `Postuur: ${BODY_TYPES[id].label.toLowerCase()}`; },
    })),
  });
  return sections;
}

// ------------------------------------------------------------------------------------------------ de winkel
// Besluit 12 (13-12): een gekocht stuk is binnen een minuut terug te draaien; de prestaties (wearRecord) tellen pas als dat niet meer kan.
function woreLater(ctx, t, snap, piece) {
  ctx.sound && ctx.sound(soundForSlot(pieceSlot(piece)));
  ctx.wearSfx && ctx.wearSfx(piece);
  t.zet(() => { ctx.restore(snap); ctx.apply(0); return true; }, () => ctx.wearRecord && ctx.wearRecord(piece));
}
function shopItem(ctx, piece, shopKey) {
  const t = ctx.terug && ctx.snapshot && ctx.restore ? ctx.terug() : null;
  const x = parsePiece(piece);
  const ch = ctx.ch;
  const owned = ownsPiece(ch, piece);
  const worn = wornPieces(ch);
  const on = worn[x.item.slot] === piece;
  const price = shopPrice(piece, shopKey, ctx.day, ctx.wijk);
  const sale = saleOn(ctx.day);
  const inSale = !!sale && price < x.item.price;
  return {
    id: 'c-' + piece, icon: iconOf(piece),
    label: pieceLabel(x),
    desc: describe(piece) + compareNote(worn, piece, x, owned ? 0 : inSale ? x.item.price : 0),
    price: owned ? 0 : price,
    keepFocus: true,
    verb: owned && !on ? 'Aantrekken' : undefined,
    tag: on ? 'Aan' : owned ? 'In je kast' : inSale ? 'Uitverkoop' : '',
    swatch: swatchOf(piece, ctx.hexCss),
    preview: shopViewPiece(ctx, piece, withPiece(effectiveWorn(ch), piece)),
    disabled: on ? 'Heb je al aan' : owned ? '' : ctx.broke(price),
    ...(t && !owned ? { undoMs: ctx.undoMs, undo: () => t.undo(), settle: () => t.settle() } : {}),
    buy() {
      const snap = t && !owned ? ctx.snapshot() : null;
      if (!owned) {
        if (!ctx.pay(price)) return null;
        givePiece(ch, piece, { fromShop: true });
      }
      const r = wearPiece(ch, piece);
      if (!r.ok) return null;
      const lost = ctx.apply(pieceDisguises(x.item.slot) ? 1 : 0);
      if (snap) woreLater(ctx, t, snap, piece); else wore(ctx, piece);
      return (owned ? `${x.item.label} aangetrokken` : `${x.item.label} gekocht en meteen aan`) + (lost ? '. ' + DISGUISE_TEXT : '');
    },
  };
}

// Wat een set scheelt tegenover dezelfde stukken los (verfijnronde 22-11): alleen als het echt iets scheelt.
export function setSaving(missing, price) {
  const loose = missing.reduce((n, p) => { const x = parsePiece(p); return n + (x ? x.item.price : 0); }, 0);
  return missing.length > 1 && loose - price >= 1 ? `. Los ${euro(loose)}, scheelt ${euro(loose - price)}` : '';
}

function shopSetItem(ctx, s) {
  const t = ctx.terug && ctx.snapshot && ctx.restore ? ctx.terug() : null;
  const ch = ctx.ch;
  const price = setPriceFor(ch, s);
  const miss = missingOf(ch, s.pieces);
  const on = wornMatches(ch, s.pieces);
  const bonus = s.bonus && s.bonus.stealth ? 'Politie raakt je sneller kwijt' : '';
  return {
    id: 'cs-' + s.id, icon: 'kl_outfit',
    label: s.label,
    desc: `${s.desc}${miss.length && miss.length < s.pieces.length ? ` (nog ${miss.length} van ${s.pieces.length} stukken)` : ''}${setSaving(miss, price)}`,
    price,
    keepFocus: true,
    verb: !miss.length && !on ? 'Aantrekken' : undefined,
    tag: on ? 'Aan' : !miss.length ? 'In je kast' : '',
    effect: bonus,
    swatch: s.pieces.map((p) => parsePiece(p)).filter(Boolean).slice(0, 4).map((x) => ctx.hexCss(x.hex)),
    preview: shopViewSet(ctx, s, wornAfterSet(ch, { pieces: s.pieces })),
    disabled: on ? 'Heb je al aan' : miss.length ? ctx.broke(price) : '',
    ...(t && miss.length ? { undoMs: ctx.undoMs, undo: () => t.undo(), settle: () => t.settle() } : {}),
    buy() {
      const snap = t && miss.length ? ctx.snapshot() : null;
      if (miss.length) {
        if (!ctx.pay(price)) return null;
        for (const p of miss) givePiece(ch, p, { fromShop: true });
      }
      const r = wearSet(ch, s);
      if (!r.ok) return null;
      const lost = ctx.apply(s.bonus && s.bonus.stealth ? s.bonus.stealth : 1);
      if (snap) woreLater(ctx, t, snap, s.pieces[0]); else wore(ctx, s.pieces[0]);
      ctx.onSet && ctx.onSet(s);
      return (miss.length ? `${s.label} gekocht en meteen aan` : `${s.label} aangetrokken`) + (lost ? '. De politie herkent je niet meer zo goed!' : '');
    },
  };
}

// Het gekozen tabblad (Alles, Heren, Dames, Uni) van het kledingmenu: alleen beeld, per speler lokaal, niet in de save en geen hostzaak.
let kledingTabNu = 'alles';
export const getKledingTab = () => kledingTabNu;
export function setKledingTab(tab) { kledingTabNu = KLEDING_TABS.some(([id]) => id === tab) ? tab : 'alles'; return kledingTabNu; }
const stukInTab = (piece) => { const x = parsePiece(piece); return !!x && inTab(x.item.id, kledingTabNu); };
// De filterrij boven de lijst van elk kledingmenu (shopui.js): sorteert de losse stukken (stukken zonder man/vrouw-soort staan onder Uni).
export function kledingFilter() {
  return { label: 'Losse stukken voor', kies: setKledingTab, opties: () => KLEDING_TABS.map(([id, label]) => ({ id, label, aan: kledingTabNu === id })) };
}

// De secties van een kledingwinkel. ctx: { ch, name, day, shopKey, hexCss, broke, pay, apply, previewOf, ownedBySlot, ... }.
export function shopSections(ctx) {
  const ch = ctx.ch;
  const stock = shopStock(ctx.shopKey, ctx.day, undefined, ctx.wijk);
  const profs = shopProfiles(ctx.shopKey, ctx.wijk);
  const sale = saleOn(ctx.day);
  const out = [];
  // sets: de oude vaste sets van dit personage, altijd te koop (een stuk daaruit kan dagelijks wisselen, een set blijft)
  out.push({ title: `Sets voor ${ctx.name}`, tab: 'Sets', note: 'Alle stukken in één keer. Heb je er al een paar, dan betaal je alleen de rest', items: setsFor(ch).map((s) => shopSetItem(ctx, s)) });
  const note = (slots) => {
    const stijlen = profs.map((p) => PROFILES[p].toLowerCase()).join(' en ');
    const zin = `${slots.length ? 'Deze winkel' : 'Voetbal- en trainingskleding. Deze winkel'} verkoopt vooral ${profs.length > 1 ? 'de stijlen' : 'de stijl'} ${stijlen}.`;
    return sale && profs.includes(sale.profile) ? `${zin} Vandaag is ${PROFILES[sale.profile].toLowerCase()} ${Math.round(sale.discount * 100)} procent goedkoper.` : zin;
  };
  for (const g of GROUPS) {
    for (const deel of delen(g)) {
      const items = stock.filter((p) => deel.slots.includes(parsePiece(p).item.slot) && inGroup(g, p) && stukInTab(p)).map((p) => shopItem(ctx, p, ctx.shopKey));
      if (items.length) out.push({ title: g.title, kop: deel.tab, tab: deel.tab, note: note(g.sport ? [] : deel.slots), items });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ het pashokje
// Het pashokje van een kledingwinkel (interior, epic Interieurs): gordijn dicht en alles in één menu. Je past wat de winkel vandaag heeft (elk
// stuk over je eigen outfit, slepen draait), je trekt aan wat je al hebt, je bewaart de look in een van de vijf outfits en je kunt de code
// ervan lezen om te delen (outfit-code versie 3: stukken, kapsel en postuur). Kopen kan hier ook: de kassa is een stap verderop, de
// pasbon is dezelfde. Ids van winkelstukken krijgen 'p-' voorop, zodat ze niet botsen met dezelfde stukken uit de kast.
export function fittingSections(base) {
  const ctx = { ...base, fitting: true }; // in het pashokje past je het stuk over je eigen outfit: de lijst toont jou, niet het losse stuk
  const ch = ctx.ch;
  const out = [];
  const wardrobe = wardrobeSections(ctx);
  // eerst je bewaarde outfits, dan wat de winkel heeft, dan de rest van de kast; groep en tab maken de tabbalk (shoplist.js)
  const head = wardrobe.filter((s) => s.tab === 'Outfits' && s.title !== 'Bewaar');
  const rest = wardrobe.filter((s) => !head.includes(s));
  const vanJou = (s) => ({ ...s, groep: 'Van jou' });
  out.push(...head.map(vanJou));
  if (ctx.shopKey) {
    for (const s of shopSections(ctx)) {
      out.push({ ...s, groep: 'Winkel', items: s.items.map((it) => ({ ...it, id: 'p-' + it.id })) });
    }
  }
  out.push(...rest.map((s) => ({ ...vanJou(s), items: s.items.map((it) => ({ ...it, id: it.id.startsWith('c-') ? 'k-' + it.id : it.id })) })));
  const code = codeSection(ctx);
  if (code) out.push(vanJou({ ...code, tab: 'Outfits' }));
  return out;
}

// De outfit-code van elke bewaarde outfit, om te delen: het menu toont hem en zegt hem in de melding (de code zelf is geen persoonsgegeven).
export function codeSection(ctx) {
  const ch = ctx.ch;
  const items = presetsOf(ch).map((p, i) => (p ? {
    id: 'cc-' + i, icon: 'kl_outfit', label: `Code van ${p.name}`, desc: presetCode(ch, i), price: 0, keepFocus: true, verb: 'Code tonen',
    preview: ctx.previewOf({ ...p.worn }),
    buy() { const c = presetCode(ch, i); ctx.copy && ctx.copy(c); return `Code van ${p.name}: ${c}`; },
  } : null)).filter(Boolean);
  return items.length ? { title: 'Deel je look', note: 'Een korte code met je stukken, kapsel en postuur. Een ander ziet dezelfde look; wat hij niet heeft, blijft weg', items } : null;
}

export function clothingSummary(ch) {
  const st = clothingStats(ch);
  const b = setBonus(ch);
  return { ...st, bonusStealth: b.stealth };
}
export { colorHex, colorName, euro, SETS };
