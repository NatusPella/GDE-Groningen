// Het gesprek tussen twee spelers over hun clubs (#1374 V7 en V8, #1380): voorstellen, antwoorden en de overdracht, boven op de pure regels van voetbalclubsamen.js.
// De sessie kent het net niet: ze krijgt een `send(naarSpelerId, bericht)` en leest berichten met `receive(vanSpelerId, bericht)`; zo test je twee spelers met een lus in het geheugen.
// Wat nog moet voor een echte sessie: send en receive aan het net hangen (coopnet.js EXTRA-bericht). Dat is nog niet gedaan en niet in een echte sessie geprobeerd.
//
// Berichten (klein en strikt): { t: 'v', v } voorstel; { t: 'a', id, yes } antwoord; { t: 'o', id, ... } overdracht (speler, bedrag of uitslag); { t: 'b', id } bevestigd.
// Handel: koper zegt ja, de verkoper stuurt de speler (hij houdt hem tot de bevestiging), de koper past zijn helft toe en bevestigt, de verkoper laat hem pas dan gaan.
// Een speler die wegvalt of wiens voorstel verloopt laat alles zoals het was: er gebeurt nooit iets zonder ja, en de eigen helft past elke kant pas toe na een controle.
import * as S from './voetbalclubsamen.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

// ctx: { selfId, getCareer(), setCareer(c), getClub, send(to, msg), pay(amount) -> bool (geld uit je eigen zak), note(text), now() }
export function createClubSessie(ctx) {
  let book = S.newBook();
  let nr = 0;
  const uitgaand = new Map();     // id -> voorstel dat ik deed
  const klaar = new Set();        // id's die al zijn afgehandeld (geen dubbele overdracht)
  const say = (text) => { if (ctx.note) ctx.note(text); };
  const nu = () => (ctx.now ? ctx.now() : 0);
  const naamVan = (c, id) => (ctx.getClub(id) && ctx.getClub(id).naam) || id;

  function bied(to, kind, payload = {}) {
    const id = `${ctx.selfId}-${++nr}`;
    const m = S.makeProposal({ id, kind, from: ctx.selfId, to, payload, t: nu() });
    if (!m.ok) return m;
    const r = S.propose(book, m.proposal, nu());
    if (!r.ok) return r;
    book = r.book; uitgaand.set(id, m.proposal);
    ctx.send(to, { t: 'v', v: S.encodeProposal(m.proposal) });
    return { ok: true, id };
  }
  // Ontvang een voorstel van een ander: het staat open tot jij antwoordt of de tijd om is.
  function onVoorstel(from, msg) {
    const p = S.decodeProposal(msg.v);
    if (!p || p.from !== from || p.to !== ctx.selfId) return false;
    const r = S.propose(book, p, nu());
    if (!r.ok) return false;
    book = r.book; say(`Voorstel van ${from}: ${beschrijf(p)}`);
    return true;
  }
  const beschrijf = (p) => (p.kind === 'handel' ? `een speler voor ${p.payload.price} euro` : p.kind === 'kas' ? `een gift van ${p.payload.amount} euro aan je clubkas` : 'een vriendschappelijke wedstrijd');
  // Jij antwoordt op een voorstel aan jou.
  function antwoord(id, yes) {
    const r = S.answer(book, id, ctx.selfId, !!yes, nu());
    if (!r.ok) return r;
    book = r.book;
    const p = r.proposal;
    if (yes && p.kind === 'handel') {                             // de koper controleert zijn kas en selectie vooraf; zonder dat gaat het voorstel niet door
      const kan = S.canReceive(ctx.getCareer(), p.payload.price, ctx.getClub);
      if (!kan.ok) { book = { list: book.list.map((x) => (x.id === id ? { ...x, state: 'geweigerd' } : x)) }; ctx.send(p.from, { t: 'a', id, yes: false }); return { ok: false, reason: kan.reason }; }
    }
    ctx.send(p.from, { t: 'a', id, yes: !!yes, club: ctx.getCareer().club });
    return { ok: true, proposal: p };
  }
  // Het antwoord op mijn voorstel.
  function onAntwoord(from, msg) {
    const p = uitgaand.get(msg.id);
    if (!p || p.to !== from || klaar.has(msg.id)) return false;
    const r = S.answer(book, msg.id, from, !!msg.yes, nu());
    if (!r.ok) return false;
    book = r.book;
    if (!msg.yes) { say('Je voorstel is geweigerd: er is niets veranderd.'); klaar.add(msg.id); return true; }
    const c = ctx.getCareer();
    if (p.kind === 'handel') {                                    // de verkoper stuurt de speler, maar houdt hem tot de bevestiging
      const out = S.releasePlayer(c, p.payload.playerId, p.payload.price, ctx.getClub);
      if (!out.ok) { say(out.reason); ctx.send(from, { t: 'o', id: msg.id, fout: out.reason }); klaar.add(msg.id); return true; }
      ctx.send(from, { t: 'o', id: msg.id, player: out.player });
    } else if (p.kind === 'kas') {
      if (!ctx.pay(p.payload.amount)) { say('Je hebt het geld niet meer voor de gift.'); ctx.send(from, { t: 'o', id: msg.id, fout: 'geen geld' }); klaar.add(msg.id); return true; }
      ctx.send(from, { t: 'o', id: msg.id, amount: p.payload.amount }); klaar.add(msg.id);
      say(`Je gaf ${p.payload.amount} euro aan de clubkas van ${from}.`);
    } else {
      const res = S.friendlyResult(msg.id, ctx.getClub(c.club), ctx.getClub(String(msg.club || '')));
      ctx.send(from, { t: 'o', id: msg.id, home: c.club, away: String(msg.club || '').slice(0, 40), gf: res.gf, ga: res.ga });
      ctx.setCareer(S.recordFriendly(c, { homeClub: c.club, awayClub: String(msg.club || ''), gf: res.gf, ga: res.ga, vs: from }));
      klaar.add(msg.id);
    }
    return true;
  }
  // De overdracht van de verkoper (speler), de gever (bedrag) of de gastheer van de wedstrijd (uitslag) bij mij als ontvanger.
  function onOverdracht(from, msg) {
    const p = book.list.find((x) => x.id === msg.id);
    if (!p || p.from !== from || p.to !== ctx.selfId || p.state !== 'geaccepteerd' || klaar.has(msg.id)) return false;
    klaar.add(msg.id);
    if (msg.fout) { say('De overdracht ging niet door: ' + String(msg.fout).slice(0, 60)); return true; }
    const c = ctx.getCareer();
    if (p.kind === 'handel') {
      const r = S.receivePlayer(c, msg.player, p.payload.price, ctx.getClub);
      if (!r.ok) { say(r.reason); ctx.send(from, { t: 'b', id: msg.id, ok: false }); return true; }
      ctx.setCareer(r.career); ctx.send(from, { t: 'b', id: msg.id, ok: true });
      say(`${msg.player.name} speelt nu bij jou.`);
    } else if (p.kind === 'kas') {
      const r = S.applyGift(c, msg.amount, ctx.getClub);
      if (r.ok) { ctx.setCareer(r.receiver); say(`Je clubkas kreeg ${r.amount} euro van ${from}.`); }
    } else {
      ctx.setCareer(S.recordFriendly(c, { homeClub: String(msg.home || ''), awayClub: c.club, gf: msg.gf, ga: msg.ga, vs: from }));
      say(`Vriendschappelijk: ${msg.gf}-${msg.ga}.`);
    }
    return true;
  }
  // De koper bevestigt: pas nu laat de verkoper zijn speler gaan.
  function onBevestigd(from, msg) {
    const p = uitgaand.get(msg.id);
    if (!p || p.kind !== 'handel' || p.to !== from || klaar.has(msg.id)) return false;
    klaar.add(msg.id);
    if (!msg.ok) { say('De koper kon de speler niet meer ontvangen: je houdt hem.'); return true; }
    const out = S.releasePlayer(ctx.getCareer(), p.payload.playerId, p.payload.price, ctx.getClub);
    if (out.ok) { ctx.setCareer(out.career); say(`${out.player.name} is verkocht voor ${out.ontvangen} euro.`); }
    return true;
  }
  function receive(from, msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.t === 'v') return onVoorstel(from, msg);
    if (msg.t === 'a') return onAntwoord(from, msg);
    if (msg.t === 'o') return onOverdracht(from, msg);
    if (msg.t === 'b') return onBevestigd(from, msg);
    return false;
  }
  return { bied, antwoord, receive, open: () => S.clean(book, nu()).list.filter((x) => x.state === 'open'), book: () => clone(book), valtWeg(id) { book = S.dropPlayer(book, id); } };
}
