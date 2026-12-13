// De start van een voetbalwedstrijd als korte stappenflow (29-11, melding eigenaar: "De UI voor de start is niet te volgen").
// Puur: geen DOM, geen opslag, geen three.js (scripts/football_kickoff_test.mjs). Dit bestand beslist WAT er na elke druk gebeurt en WAT er op elk scherm staat;
// footballkickoffui.js tekent het en voetbal.js bedraadt het.
//
// De flow (solo, vanaf de spelerspoort):
//   kaart  ->  [uitleg, alleen de eerste keer]  ->  aftrap (de opstelling met een Doorgaan-toets, dan het aftellen 3-2-1, dan de aftrap)
//   Wie iets anders wil: kaart -> Aanpassen -> een lijst met rijen -> één keuzescherm -> terug in de lijst -> Klaar -> kaart.
// Eén beslissing per scherm: de kaart heeft één hoofdknop (Aftrap), een keuzescherm stelt één vraag en gaat na je keuze meteen terug.
// Terug gaat altijd één stap terug en sluit op de kaart het hele ding. De uitleg van de besturing komt één keer vanzelf en is daarna via '?' of de knop Uitleg te roepen.
import { FORMATEN, STIJLEN, cleanFormation, cleanStijl, formationNames, cleanFormaat } from './voetbalrules.js';
import { VIEWS, VIEW_NAMES } from './footballcam.js';   // de uitzendcamera (29-11): de keuze is tv.view

// De schermen. 'start' en 'sluit' zijn geen schermen maar het einde van de flow.
export const SCHERMEN = ['kaart', 'aanpassen', 'soort', 'duur', 'vorming', 'stijl', 'regels', 'camera', 'derby', 'uitleg'];
// Welke keuzeschermen de lijst Aanpassen heeft, in volgorde (de cijfers 1 tot 4 (D-pad) openen de eerste vier).
export const AANPASROWS = ['soort', 'duur', 'vorming', 'stijl', 'regels', 'camera', 'derby'];
export const KEUZESCHERMEN = AANPASROWS;
// Hoeveel drukken er hoogstens nodig zijn tot de aftrap zonder iets aan te passen (de test bewaakt dit): de kaart en, de eerste keer, de uitleg.
export const MAX_STAPPEN_ZONDER_AANPASSEN = 2;
// Met aanpassen komt er per gewijzigde instelling Aanpassen (1), de rij (1) en de keuze (1) bij, en Klaar (1) aan het eind.
export const MAX_STAPPEN_PER_INSTELLING = 3;

// De limieten voor tekst per scherm (tekens; de test bewaakt ze): wat de speler in één oogopslag leest.
export const LIMIETEN = { titel: 40, vraag: 60, optie: 26, optieUitleg: 44, rij: 24, rijWaarde: 26, samenvatting: 60, regel: 60, knop: 14, uitlegRegel: 36 };

// ---- de toestand en de overgangen ------------------------------------------------------------------------------------------------
// uitlegGezien: heeft de speler de uitleg al eens gehad (opslag per apparaat). De flow zelf houdt alleen bij waar je bent en waar 'terug' heen gaat.
export function nieuweFlow({ uitlegGezien = false } = {}) {
  return { stap: 'kaart', terugNaar: [], uitlegGezien: !!uitlegGezien, uitlegAuto: false, uit: null, gewijzigd: false };
}
const duw = (s, naar, extra = {}) => ({ ...s, ...extra, terugNaar: [...s.terugNaar, s.stap], stap: naar });
const pop = (s, extra = {}) => ({ ...s, ...extra, stap: s.terugNaar[s.terugNaar.length - 1] || 'kaart', terugNaar: s.terugNaar.slice(0, -1) });

// Eén druk. acties: { t: 'ok' } (de hoofdactie van het scherm), { t: 'terug' }, { t: 'open', stap }, { t: 'kies', id } (op een keuzescherm), { t: 'uitleg' } (het ?-toetsje).
// Geeft de nieuwe toestand; s.uit is 'start' (de aftrap volgt) of 'sluit' (de speler stopte) zodra de flow klaar is. Een onbekende of onzinnige actie verandert niets.
export function stap(s, a) {
  if (!s || s.uit || !a) return s;
  const hier = s.stap;
  if (a.t === 'terug') {
    if (hier === 'kaart') return { ...s, uit: 'sluit' };
    if (hier === 'uitleg') return pop(s, { uitlegAuto: false });
    return pop(s);
  }
  if (a.t === 'uitleg') return hier === 'kaart' ? duw(s, 'uitleg', { uitlegAuto: false }) : s;
  if (a.t === 'kijk') return hier === 'kaart' ? { ...s, uit: 'kijk' } : s;   // de wedstrijd als uitzending kijken (#1179), zonder te spelen
  if (a.t === 'open') {
    if (hier === 'kaart' && (a.stap === 'aanpassen' || a.stap === 'uitleg')) return duw(s, a.stap, { uitlegAuto: false });
    if (hier === 'aanpassen' && KEUZESCHERMEN.includes(a.stap)) return duw(s, a.stap);
    return s;
  }
  if (a.t === 'kies') return KEUZESCHERMEN.includes(hier) ? pop(s, { gewijzigd: true }) : s;
  if (a.t === 'ok') {
    if (hier === 'kaart') return s.uitlegGezien ? { ...s, uit: 'start' } : duw(s, 'uitleg', { uitlegAuto: true, uitlegGezien: true });
    if (hier === 'uitleg') return s.uitlegAuto ? { ...s, uit: 'start' } : pop(s);
    if (hier === 'aanpassen') return pop(s);                        // Klaar
    return s;                                                       // een keuzescherm kiest met { t: 'kies' }
  }
  return s;
}

// Alle acties die op dit scherm iets doen (de test loopt ze af om te bewijzen dat er geen dood eind is). `opties`: het aantal keuzes van het keuzescherm.
export function actiesVan(stapNaam, opties = 0) {
  const uit = [{ t: 'terug' }];
  if (stapNaam === 'kaart') uit.push({ t: 'ok' }, { t: 'open', stap: 'aanpassen' }, { t: 'uitleg' }, { t: 'kijk' });
  else if (stapNaam === 'uitleg' || stapNaam === 'aanpassen') uit.push({ t: 'ok' });
  if (stapNaam === 'aanpassen') for (const r of AANPASROWS) uit.push({ t: 'open', stap: r });
  if (KEUZESCHERMEN.includes(stapNaam)) for (let i = 0; i < opties; i++) uit.push({ t: 'kies', id: i });
  return uit;
}

// ---- de toetsen -----------------------------------------------------------------------------------------------------------------
// Wat een toets op een scherm betekent. Vaste regels voor alle schermen: F, Spatie en Enter doen de hoofdactie, Backspace en Esc gaan terug, E en ? roepen de uitleg,
// de pijlen en WASD (de stick) lopen door het scherm, 1 tot 4 (de D-pad) kiezen direct. Geeft { soort: 'ok'|'terug'|'uitleg'|'vorige'|'volgende'|'nummer', n } of null.
const TOETS = {
  f: 'ok', ' ': 'ok', enter: 'ok', backspace: 'terug', escape: 'terug', e: 'uitleg', '?': 'uitleg',
  arrowup: 'vorige', w: 'vorige', arrowleft: 'vorige', a: 'vorige', arrowdown: 'volgende', s: 'volgende', arrowright: 'volgende', d: 'volgende',
};
export const TOETSEN = Object.keys(TOETS).concat(['1', '2', '3', '4']);
export function toetsBetekenis(toets) {
  const k = String(toets || '').toLowerCase();
  if (/^[1-4]$/.test(k)) return { soort: 'nummer', n: Number(k) - 1 };
  return TOETS[k] ? { soort: TOETS[k] } : null;
}

// ---- de schermmodellen -----------------------------------------------------------------------------------------------------------
// v: de voorkeur (voetbalrules.js leesVoorkeur: duur, formaat, vorming, stijl, modus, derby); tv: { view, camera, regels: { kaarten, blessures } }.
const SOORTEN = [
  { id: 'klein', label: 'Vriendschappelijk', uitleg: '5 tegen 5 op een klein veld' },
  { id: 'groot', label: 'Vriendschappelijk groot', uitleg: '11 tegen 11 op een groot veld' },
  { id: 'competitie', label: 'Competitie', uitleg: 'Een seizoen van vijf rondes, 11 tegen 11' },
];
const DUREN = [
  { id: 'kort', label: 'Kort', uitleg: 'Twee korte helften' },
  { id: 'normaal', label: 'Normaal', uitleg: 'Twee volle helften' },
];
const VORMINGEN = {
  '2-2': 'Twee achter, twee voor',
  '3-1': 'Drie achter, één voor',
  '1-3': 'Eén achter, drie voor',
  '4-4-2': 'Twee aanvallers, veel balans',
  '4-3-3': 'Drie aanvallers',
  '3-5-2': 'Veel middenvelders',
};
const STIJL_UITLEG = { verdedigend: 'Laag staan en counteren', evenwichtig: 'Van alles een beetje', aanvallend: 'Hoog staan en druk zetten' };
const hoofdletter = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

export const soortVan = (v) => (v.modus === 'competitie' ? 'competitie' : v.formaat === 'groot' ? 'groot' : 'klein');
const formaatVan = (v) => (v.modus === 'competitie' ? 'groot' : cleanFormaat(v.formaat));
const regelsAan = (tv) => !!(tv && tv.regels && tv.regels.kaarten && tv.regels.blessures);
const cameraLabel = (m) => hoofdletter(String((VIEW_NAMES[m] || m)).replace(/^(Camera|Regie):\s*/i, ''));

// De keuzes van een keuzescherm: { titel, vraag, opties: [{ id, label, uitleg, actief }] }; hoogstens vier (de D-pad).
export function keuzeModel(naam, v, tv = null) {
  const f = formaatVan(v);
  const maak = (titel, vraag, lijst, actief) => ({ stap: naam, titel, vraag, opties: lijst.map((o) => ({ id: o.id, label: o.label, uitleg: o.uitleg, actief: o.id === actief })), knoppen: [{ id: 'terug', label: 'Terug' }] });
  if (naam === 'soort') return maak('Soort wedstrijd', 'Welke wedstrijd wil je spelen?', SOORTEN, soortVan(v));
  if (naam === 'duur') return maak('Speeltijd', 'Hoe lang duurt de wedstrijd?', DUREN, v.duur === 'kort' ? 'kort' : 'normaal');
  if (naam === 'vorming') return maak('Vorming', 'Hoe staat jouw team opgesteld?', formationNames(f).map((id) => ({ id, label: id, uitleg: VORMINGEN[id] || '' })), cleanFormation(f, v.vorming));
  if (naam === 'stijl') return maak('Speelstijl', 'Hoe speelt jouw team?', STIJLEN.map((id) => ({ id, label: hoofdletter(id), uitleg: STIJL_UITLEG[id] || '' })), cleanStijl(v.stijl));
  if (naam === 'regels') return maak('Kaarten en blessures', 'Doen kaarten en blessures mee?', [{ id: 'aan', label: 'Aan', uitleg: 'Kaarten, blessures en wissels' }, { id: 'uit', label: 'Uit', uitleg: 'Alleen voetballen' }], regelsAan(tv) ? 'aan' : 'uit');
  if (naam === 'camera') return maak('Camera', 'Hoe kijk je naar de wedstrijd?', VIEWS.map((id) => ({ id, label: cameraLabel(id), uitleg: '' })), tv && VIEWS.includes(tv.view) ? tv.view : VIEWS[0]);
  if (naam === 'derby') return maak('Derby met vrienden', 'Spelen vrienden in het andere team?', [{ id: 'uit', label: 'Nee', uitleg: 'Vrienden spelen in jouw team' }, { id: 'aan', label: 'Ja', uitleg: 'Vrienden spelen in twee teams' }], v.derby ? 'aan' : 'uit');
  return null;
}

// Een keuze toepassen: geeft de nieuwe { v, tv } (nooit de oude aanpassen). Dezelfde regels als het oude keuzescherm: een competitie is altijd elf tegen elf, een
// ander formaat zet de competitie uit, en de vorming past altijd bij het formaat.
export function pasKeuzeToe(naam, optieId, v, tv) {
  const nv = { ...v }, ntv = { camera: tv && tv.camera, view: tv && tv.view, regels: { ...((tv && tv.regels) || {}) } };
  if (naam === 'soort') {
    if (optieId === 'competitie') { nv.modus = 'competitie'; nv.formaat = 'groot'; }
    else if (optieId === 'groot' || optieId === 'klein') { nv.modus = 'vriendschappelijk'; nv.formaat = optieId; }
  } else if (naam === 'duur') { if (optieId === 'kort' || optieId === 'normaal') nv.duur = optieId; }
  else if (naam === 'vorming') nv.vorming = optieId;
  else if (naam === 'stijl') nv.stijl = cleanStijl(optieId);
  else if (naam === 'regels') { const aan = optieId === 'aan'; ntv.regels = { ...ntv.regels, kaarten: aan, blessures: aan }; }
  else if (naam === 'camera') { if (VIEWS.includes(optieId)) ntv.view = optieId; }
  else if (naam === 'derby') nv.derby = optieId === 'aan';
  nv.vorming = cleanFormation(formaatVan(nv), nv.vorming);
  return { v: nv, tv: ntv };
}

// De rij van een instelling in de lijst Aanpassen: { stap, label, waarde }.
export function aanpasRijen(v, tv = null) {
  return AANPASROWS.map((naam) => {
    const k = keuzeModel(naam, v, tv), nu = k.opties.find((o) => o.actief);
    return { stap: naam, label: k.titel, waarde: nu ? nu.label : '' };
  });
}

// De samenvatting op de kaart in één regel: formaat, speeltijd, vorming en stijl.
export function samenvatting(v) {
  const f = formaatVan(v), n = FORMATEN[f].n;
  return `${n} tegen ${n} · ${v.duur === 'kort' ? 'kort' : 'normaal'} · ${cleanFormation(f, v.vorming)} · ${cleanStijl(v.stijl)}`;
}

// De wedstrijdkaart. ctx: { thuis: { naam }, uit: { naam }, ronde: { nr, van } | null, moeilijkheid: 'ontspannen'|'standaard'|'uitdagend', record: string|null, tessa: string|null }.
// De rol is nu altijd veldspeler (één speler besturen, wisselen met Q); een keeper, trainer of supporter bestaat in de solowedstrijd niet en wordt dus niet getoond.
export function kaartModel(v, ctx) {
  const soort = soortVan(v);
  const wat = soort === 'competitie' ? (ctx.ronde ? `Competitie, ronde ${ctx.ronde.nr} van ${ctx.ronde.van}` : 'Competitie, een nieuw seizoen') : 'Vriendschappelijk';
  const regels = [
    { sleutel: 'moeilijkheid', label: 'Moeilijkheid', waarde: hoofdletter(ctx.moeilijkheid || 'standaard') },
    { sleutel: 'rol', label: 'Jouw rol', waarde: 'Veldspeler' },
  ];
  if (ctx.uitzending) regels.push({ sleutel: 'uitzending', label: 'Terpzender Sport', waarde: String(ctx.uitzending) });
  if (ctx.record) regels.push({ sleutel: 'record', label: 'Record', waarde: String(ctx.record).replace(/^Record:\s*/i, '') });
  return {
    stap: 'kaart', eyebrow: 'Voetbal in de Euroborg', titel: 'Klaar voor de aftrap?', wat, samenvatting: samenvatting(v), regels,
    thuis: ctx.thuis, uit: ctx.uit,
    notitie: ctx.tessa ? String(ctx.tessa) : '',
    knoppen: [{ id: 'ok', label: 'Aftrap', primair: true }, { id: 'aanpassen', label: 'Aanpassen' }, { id: 'uitleg', label: 'Uitleg' }, { id: 'kijk', label: 'Uitzending' }, { id: 'terug', label: 'Terug' }],
  };
}

// De uitleg van de besturing: de vier regels van de wedstrijd (voetbalstatus.js UITLEG, dezelfde als in het spel) en de knoppen.
export function uitlegKaartModel(uitleg, auto) {
  return {
    stap: 'uitleg', eyebrow: 'Voor je begint', titel: 'Zo bestuur je het', vraag: auto ? 'Dit zie je maar één keer.' : 'Je roept dit altijd op met Uitleg.',
    regels: (uitleg || []).slice(0, 4),
    knoppen: auto ? [{ id: 'ok', label: 'Aftrap', primair: true }, { id: 'terug', label: 'Terug' }] : [{ id: 'ok', label: 'Begrepen', primair: true }],
  };
}

// De lijst Aanpassen.
export function aanpasModel(v, tv) {
  return { stap: 'aanpassen', eyebrow: 'Wedstrijd', titel: 'Aanpassen', vraag: 'Kies wat je wilt veranderen.', rijen: aanpasRijen(v, tv), knoppen: [{ id: 'ok', label: 'Klaar', primair: true }] };
}

// De elementen van een scherm waar de cursor langs loopt, in leesvolgorde (boven naar onder): wat de D-pad, de pijlen en Tab zien.
// Geeft de ids ('ok', 'aanpassen', 'terug', 'uitleg', 'rij:soort', 'optie:0'). Op de kaart staat de hoofdknop eerst: de cursor begint daar.
export function cursorLijst(stapNaam, model) {
  if (!model) return [];
  if (stapNaam === 'kaart') return ['ok', 'aanpassen', 'uitleg', 'kijk', 'terug'];
  if (stapNaam === 'uitleg') return model.knoppen.map((k) => k.id);
  if (stapNaam === 'aanpassen') return [...model.rijen.map((r) => 'rij:' + r.stap), 'ok'];
  if (KEUZESCHERMEN.includes(stapNaam)) return [...model.opties.map((o, i) => 'optie:' + i), 'terug'];
  return [];
}
// Waar de cursor begint: de hoofdknop op de kaart en in de uitleg, de huidige keuze op een keuzescherm, de eerste rij in de lijst.
export function cursorStart(stapNaam, model) {
  if (KEUZESCHERMEN.includes(stapNaam)) { const i = model.opties.findIndex((o) => o.actief); return Math.max(0, i); }
  return 0;
}
export const cursorVerder = (i, n, richting) => (n <= 0 ? 0 : ((i + (richting === 'vorige' ? -1 : 1)) % n + n) % n);

// Wat het activeren van een element doet (een klik, een tik of ok op de cursor): een actie voor stap().
export function actieVan(id) {
  if (!id) return null;
  if (id === 'ok') return { t: 'ok' };
  if (id === 'terug') return { t: 'terug' };
  if (id === 'uitleg') return { t: 'uitleg' };
  if (id === 'kijk') return { t: 'kijk' };
  if (id === 'aanpassen') return { t: 'open', stap: 'aanpassen' };
  if (id.startsWith('rij:')) return { t: 'open', stap: id.slice(4) };
  if (id.startsWith('optie:')) return { t: 'kies', id: Number(id.slice(6)) };
  return null;
}

// Wat een toets op dit scherm doet: { actie } (voor stap()), { cursor: nieuwe index } of null. cursor: de huidige index in cursorLijst.
// Dit is de enige plek die de toetsen aan de flow koppelt (de DOM-laag en de test gebruiken hem allebei).
export function toetsNaarActie(stapNaam, model, cursor, toets) {
  const b = toetsBetekenis(toets);
  if (!b) return null;
  const lijst = cursorLijst(stapNaam, model);
  if (b.soort === 'terug') return { actie: { t: 'terug' } };
  if (b.soort === 'uitleg') return stapNaam === 'kaart' ? { actie: { t: 'uitleg' } } : null;
  if (b.soort === 'vorige' || b.soort === 'volgende') return { cursor: cursorVerder(cursor, lijst.length, b.soort) };
  if (b.soort === 'nummer') {
    if (stapNaam === 'kaart') return b.n === 0 ? { actie: { t: 'open', stap: 'aanpassen' } } : b.n === 1 ? { actie: { t: 'uitleg' } } : b.n === 2 ? { actie: { t: 'kijk' } } : null;
    if (stapNaam === 'aanpassen') return b.n < AANPASROWS.length ? { actie: { t: 'open', stap: AANPASROWS[b.n] } } : null;
    if (KEUZESCHERMEN.includes(stapNaam)) return b.n < model.opties.length ? { actie: { t: 'kies', id: b.n } } : null;
    return null;
  }
  const actie = actieVan(lijst[cursor]);
  return actie ? { actie } : null;
}

// ---- het aftellen en de opstelling -----------------------------------------------------------------------------------------------
// De start van het veld: eerst de opstelling, dan 3, 2, 1, dan "Aftrap!". restT: wat er nog van de introfase (sim.faseT) over is.
export const TEL_S = 3;                                    // seconden aftellen (3, 2, 1) aan het eind van de introfase
export const AFTRAP_TOON_S = 0.9;                          // hoe lang "Aftrap!" in beeld blijft (de pauze van de aftrap in voetbalmatch.js)
export function startStand(fase, restT, sindsFase = 0) {
  if (fase === 'intro') {
    const rest = Number.isFinite(restT) ? restT : 0;
    if (rest > TEL_S) return { soort: 'opstelling', getal: null };
    return { soort: 'tel', getal: Math.max(1, Math.min(TEL_S, Math.ceil(rest - 1e-9))) };
  }
  if (fase === 'aftrap' && sindsFase < AFTRAP_TOON_S) return { soort: 'aftrap', getal: 0 };
  return { soort: null, getal: null };
}
// Mag een druk de opstelling of het aftellen overslaan? De opstelling slaat naar het aftellen, het aftellen naar de aftrap; nooit twee sprongen op één druk of binnen een korte
// tijd na elkaar (dan sloeg een dubbele druk op A alles in één keer over), en niet in de eerste 0,4 seconde van de opstelling.
export const MIN_OPSTELLING_S = 0.4;
export const MIN_TUSSEN_SPRONGEN_S = 0.6;
// Geeft de nieuwe restT (waar de introfase naartoe springt) of null als er nu niet overgeslagen mag worden.
export function springNaar(fase, restT, sindsFase, sindsSprong) {
  if (fase !== 'intro' || !Number.isFinite(restT)) return null;
  if (sindsFase < MIN_OPSTELLING_S || sindsSprong < MIN_TUSSEN_SPRONGEN_S) return null;
  if (restT > TEL_S) return TEL_S;
  return restT > 0.05 ? 0.05 : null;
}
