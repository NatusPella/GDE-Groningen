// De dierenhoek van de Avondwinkel (#193, besluit V10 van de kwaliteitsronde 0.70, #1463): alleen wat echt in de wereld bestaat.
// - Kat en hond adopteer je: ze lopen met je mee (pets.js) en hebben verzorging nodig (dierenbezit.js, opslag gde-dieren-v1).
// - Een koe of schaap gaat in je kudde in Bezit (bezitlive.koopKuddeDier, de prijs van livestock.ANIMAL_PRICE): je ziet hem in de wei.
// - Wat een oude opslag nog aan andere dieren had (paard, ezel, eend ...), bestond nergens: bij het openen krijg je de prijs terug.
// Samen spelen: per speler en lokaal (eigen geld, eigen opslag, eigen kudde); een medespeler ziet je huisdier niet.
// shops.js geeft alleen de betaalfunctie mee; bezitlive.js zet de kuddekoper (setKuddeKoper), zodat hier geen import van Bezit nodig is.
import { DIEREN, dierById } from './dierenregister.js';
import { loadBezit, saveBezit, koop, upgrade, koopBlokkade, upgradeBlokkade, stemming, migreer, HUISDIER_IDS, KUDDE_SOORT, VERWAARLOOSD } from './dierenbezit.js';
import { KEYS } from './storagekeys.js';
import { noteMoney } from './finance.js';
import { euro } from './geldtekst.js';

let kudde = null;   // { plek(sp), koop(w, sp, prijs), prijs(sp) } uit bezitlive.js
export const setKuddeKoper = (k) => { kudde = k && typeof k.koop === 'function' ? k : null; };

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

// Eén keer per opslag: koe en schaap naar de kudde (al betaald), de rest geld terug. Geeft de regel voor de melding of ''.
export function migreerDierenhoek(world, st = store()) {
  const raw = loadBezit(st, KEYS.dieren);
  const m = migreer(raw);
  if (!m.naarKudde.length && !m.terug.length) return '';
  let geld = m.terug.reduce((s, x) => s + x.prijs, 0);
  let naarWei = 0;
  for (const x of m.naarKudde) {
    const r = kudde ? kudde.koop(world, x.sp, 0) : { ok: false };
    if (r.ok) naarWei++; else geld += x.prijs;
  }
  if (geld > 0 && world) { noteMoney('Verkoop'); world.money = (Number.isFinite(world.money) ? world.money : 0) + geld; }
  saveBezit(st, KEYS.dieren, m.bezit);
  const delen = [];
  if (naarWei) delen.push(`${naarWei === 1 ? 'je koe of schaap staat' : `${naarWei} dieren staan`} nu in je kudde`);
  if (geld > 0) delen.push(`je krijgt ${euro(geld)} terug voor dieren zonder plek`);
  return `Dierenhoek: ${delen.join(' en ')}.`;
}

// De secties voor het winkelmenu. pay(world, prijs) is de betaalfunctie van shops.js.
export function dierenhoekSections(world, pay) {
  const st = store();
  const melding = migreerDierenhoek(world, st);
  if (melding && world && typeof world.addMessage === 'function') world.addMessage(melding, 5, { key: 'dierenhoek-migratie' });
  const bezit = loadBezit(st, KEYS.dieren);
  const huisdieren = DIEREN.filter((d) => HUISDIER_IDS.includes(d.id) && d.kopen).map((d) => ({
    id: 'dr-' + d.id, label: `${d.naam} adopteren`, desc: `${d.boek} Loopt met je mee als je haar goed verzorgt.`,
    price: d.kopen.prijs, keepFocus: true, disabled: koopBlokkade(bezit, d.id, world.money) || '',
    buy() {
      const r = koop(loadBezit(st, KEYS.dieren), d.id, world.money);
      if (r.fout || !pay(world, r.prijs)) return null;
      saveBezit(st, KEYS.dieren, r.bezit);
      return `${r.dier.naam} is nu van jou en loopt met je mee`;
    },
  }));
  const vee = Object.keys(KUDDE_SOORT).map((id) => {
    const d = dierById(id), sp = KUDDE_SOORT[id], prijs = kudde ? kudde.prijs(sp) : 0, plek = kudde ? kudde.plek(sp) : null;
    return {
      id: 'dk-' + id, label: `${d.naam} voor je kudde`, desc: `${d.boek} Komt in de wei van een perceel van jou en geeft ${sp === 'melkvee' ? 'melk' : 'wol'} (Bezit › Vee).`,
      price: prijs, keepFocus: true, disabled: !kudde || !prijs ? 'Nog niet te koop' : !plek ? 'Eerst een weide met plek (Bezit)' : world.money < prijs ? 'Te weinig geld' : '',
      buy() {
        const r = kudde.koop(world, sp, prijs);
        return r.ok ? `${d.naam} gekocht. ${r.text}` : null;
      },
    };
  });
  const eigen = [];
  for (const x of bezit.dieren) {
    const d = dierById(x.id);
    for (const u of d.upgrades) {
      eigen.push({
        id: `du-${x.uid}-${u.id}`, label: `${x.naam}: ${u.label}`, desc: `${u.effect} · ${stemming(x)}${x.verzorgd < VERWAARLOOSD ? ': blijft thuis' : ''}`, price: u.prijs, keepFocus: true,
        disabled: upgradeBlokkade(bezit, x.uid, u.id, world.money) || '',
        buy() {
          const r = upgrade(loadBezit(st, KEYS.dieren), x.uid, u.id, world.money);
          if (r.fout || !pay(world, r.prijs)) return null;
          saveBezit(st, KEYS.dieren, r.bezit);
          return `${x.naam}: ${u.label.toLowerCase()} gedaan`;
        },
      });
    }
  }
  const n = bezit.dieren.length;
  const sections = [{ title: 'Dierenhoek', note: n ? `Je hebt ${n} ${n === 1 ? 'huisdier' : 'huisdieren'}` : 'Een huisdier loopt met je mee', items: [...huisdieren, ...vee] }];
  if (eigen.length) sections.push({ title: 'Voor je dieren', note: 'Verzorgen houdt ze blij; een verwaarloosd dier blijft thuis', items: eigen });
  return sections;
}
