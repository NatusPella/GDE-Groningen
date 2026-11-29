// Kaartsignalen (29-11, melding eigenaar: "Wat betekent de pling en de gele rand rond de map? Dat snapt niemand."): één register van alles
// wat rond de minimap en de kaart iets laat zien of horen, met waar het voor staat. Puur: geen DOM, geen audio, geen opslag.
//   - elk signaal heeft een tekst (de melding bij de gebeurtenis) en een legenda-regel (Pauze > Instellingen > Hints & uitleg > Kaartsignalen);
//   - een signaal is nooit alleen kleur: er hoort een vorm (rand, ring, pijl, tekst) en een tekst bij;
//   - twee verschillende dingen delen nooit kleur én vorm, en nooit hetzelfde geluid (alleen dezelfde betekenis in een groep, zoals
//     "de politie" voor zoeken en achtervolging);
//   - de eerste keer legt het spel het signaal één keer uit (per speler, de bestaande uitleg-opslag van uitleg.js).
// Samen spelen: lokaal per speler, geen netwerkverkeer; een gast en de opener zien elk hun eigen ontdekkingen en hun eigen legenda.
// De DOM-kant staat in hud_panel.js (label naast de minikaart) en pausemenu.js (de legenda). Test: scripts/mapsignals_test.mjs.
import { escapeHtml as esc } from './htmlescape.js';

export const SIGNAL_MS = 4000;          // zo lang staat de tekst naast de kaart en gloeit de rand (kaartontdekking.js MM_ONTDEK_MS volgt dit)
export const SIGNAL_MAX_NAME = 40;

// geluid: de naam van het UI-geluid (sfx/uibank.js) dat bij dit signaal klinkt, of null (stil); groep: signalen met dezelfde betekenis
// mogen een geluid delen. plek: waar je het ziet. vorm: wat je ziet (naast de kleur). kleur: de kleur, of null.
export const SIGNALS = Object.freeze([
  {
    id: 'streek', plek: 'minikaart', vorm: 'rand', kleur: 'geel', icoon: 'kaart', geluid: 'ui_ontdek', geluidNaam: 'zacht pling van drie klokjes',
    titel: 'Nieuwe streek ontdekt', melding: (n) => `Nieuwe streek ontdekt: ${n}`,
    legenda: 'Gele rand om de minikaart en een zacht pling van drie klokjes: je hebt een nieuwe streek ontdekt. De naam staat er even bij en komt daarna op je kaart.',
  },
  {
    id: 'uitkijk', plek: 'bovenin beeld', vorm: 'tekst', kleur: null, icoon: 'oog', geluid: 'ui_uitkijk', geluidNaam: 'lange, uitwaaierende klank',
    titel: 'Uitkijkpunt gebruikt', melding: (n) => `Uitkijkpunt gebruikt: ${n}`,
    legenda: 'Een lange, uitwaaierende klank en een tekst bovenin beeld: je keek uit over een streek. Zo onthul je de streek ook zonder er te rijden.',
  },
  {
    id: 'gebied-bezig', plek: 'gebiedenkaart', vorm: 'ring', kleur: 'geel', icoon: 'vlag', geluid: null, geluidNaam: null,
    titel: 'Gebied waar je mee bezig bent', melding: (n) => `Bezig: ${n}`,
    legenda: 'Op de gebiedenkaart: een gele rand met een ring en een tekst als "6 van 80": je bent bezig dit gebied te veroveren. De gele boog is het deel dat klaar is. Het gloeit niet en klinkt niet.',
  },
  {
    id: 'route', plek: 'minikaart', vorm: 'lijn', kleur: 'geel', icoon: 'route', geluid: null, geluidNaam: null,
    titel: 'Jouw route', melding: () => 'Volg de gele route',
    legenda: 'Een gele lijn op de minikaart en een gele marker in de wereld: de route naar je doel. Het doel staat bovenin beeld.',
  },
  {
    id: 'wanted', plek: 'minikaart', vorm: 'rand', kleur: 'roze', icoon: 'politie', geluid: 'ui_gevaar', geluidNaam: 'twee lage, zachte pulsen', groep: 'politie',
    titel: 'De politie zoekt je', melding: () => 'De politie zoekt je',
    legenda: 'Roze rand om de minikaart met sterren: de politie zoekt je. Blijf uit de cirkel op de kaart tot de balk leeg is.',
  },
  {
    id: 'achtervolging', plek: 'minikaart', vorm: 'rand', kleur: 'rood', icoon: 'waarschuwing', geluid: 'ui_gevaar', geluidNaam: 'twee lage, zachte pulsen', groep: 'politie',
    titel: 'Achtervolging', melding: () => 'De politie zit achter je aan',
    legenda: 'Rode, rustig kloppende rand om de minikaart: de politie ziet je en zit achter je aan. Eerst uit het zicht, dan pas wegblijven.',
  },
  {
    id: 'brug', plek: 'kaart en minikaart (op het water)', vorm: 'brugicoon', kleur: null, icoon: 'boot', geluid: null, geluidNaam: null,
    titel: 'Beweegbare brug', melding: () => 'Beweegbare brug: opent voor boten',
    legenda: 'Een brugicoon op de kaart, alleen bij bruggen op een vaarroute die voor boten open kunnen: dicht is het dek, open staan de twee klepdelen omhoog. Een boot die er niet onderdoor past, laat hem vanzelf open; een lage boot hoeft niet te wachten. Claxon vlak ervoor om hem zelf te laten openen. Een vaste brug heeft geen brugicoon; is hij te laag voor jouw boot, dan staat er een driehoek.',
  },
  {
    id: 'perceelrand', plek: 'kaart en minikaart (op het land)', vorm: 'omtrek', kleur: null, icoon: 'kaart', geluid: null, geluidNaam: null,
    titel: 'Rand van je percelen', melding: (n) => (n ? `Rand van je perceel: ${n}` : 'Rand van je percelen'),
    legenda: 'Een doorgetrokken lijn in jouw kleur rond een perceel dat van jou is. Het perceel van een medespeler heeft een gestreepte lijn in zijn kleur. Is een perceel te klein voor de kaart, dan blijft er een vierkantje staan.',
  },
  {
    id: 'partner', plek: 'minikaart', vorm: 'pijl', kleur: null, icoon: 'doel', geluid: null, geluidNaam: null,
    titel: 'Medespeler of ping', melding: () => 'Een medespeler wijst iets aan',
    legenda: 'Samen spelen: een medespeler staat op de minikaart met zijn eigen vorm en naam; een pijl aan de rand wijst naar hem als hij buiten beeld is. Een ping is een kort teken op de plek die hij aanwijst.',
  },
]);

const KLEUR_BIJV = Object.freeze({ geel: 'gele', roze: 'roze', rood: 'rode' }); // de kleur als bijvoeglijk naamwoord
export const signal = (id) => SIGNALS.find((s) => s.id === id) || null;

const clip = (s, max) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
};

// De tekst naast de kaart bij een gebeurtenis, of null (onbekend signaal, of een naam ontbreekt waar die nodig is).
export function signalText(id, naam = '') {
  const s = signal(id);
  if (!s) return null;
  const n = clip(naam, SIGNAL_MAX_NAME);
  if (id === 'streek' && !n) return s.titel; // zonder naam nog steeds een duidelijke tekst
  const t = s.melding(n);
  return t ? String(t) : null;
}

// De eerste-keer-regel: één keer, onder de melding. Zegt wat gloed en geluid betekenen en waar je het terugleest.
export const FIRST_TIME_ID = (id) => `kaartsignaal-${id}`;
export function firstTimeLine(id) {
  const s = signal(id);
  if (!s || !s.kleur) return '';
  return `${KLEUR_BIJV[s.kleur].replace(/^./, (c) => c.toUpperCase())} ${s.vorm}${s.geluid ? ' en geluid' : ''}: ${s.titel.toLowerCase()}. Alle kaartsignalen: Pauze › Instellingen › Hints & uitleg.`;
}

// De melding naast de kaart voor een gebeurtenis: { id, text, extra, ms, kleur }. store: { gezien(id): bool, zet(id) } (de uitleg-opslag, per speler).
// De eerste-keer-regel komt precies één keer per signaal; daarna nooit meer (tot "Uitleg opnieuw tonen").
export function signalNotice(id, naam, store = null) {
  const s = signal(id);
  const text = signalText(id, naam);
  if (!s || !text) return null;
  let extra = '';
  if (store && !store.gezien(FIRST_TIME_ID(id))) {
    extra = firstTimeLine(id);
    if (extra) store.zet(FIRST_TIME_ID(id));
  }
  return { id, text, extra, ms: SIGNAL_MS, kleur: s.kleur };
}

// Wat is er mis met het register? Lege lijst = in orde (de test en scripts/mapsignals_test.mjs draaien dit).
export function signalProblems(list = SIGNALS) {
  const out = [];
  const ids = new Set();
  for (const s of list) {
    if (ids.has(s.id)) out.push(`dubbel id ${s.id}`);
    ids.add(s.id);
    if (!s.titel || !s.legenda || !s.vorm || !s.plek) out.push(`${s.id}: titel, legenda, vorm of plek ontbreekt`);
    if (typeof s.melding !== 'function' || !String(s.melding('Test') || '').trim()) out.push(`${s.id}: geen meldingstekst`);
    if (s.geluid && !s.geluidNaam) out.push(`${s.id}: geluid zonder omschrijving`);
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.geluid && a.geluid === b.geluid && !(a.groep && a.groep === b.groep)) out.push(`${a.id} en ${b.id}: hetzelfde geluid ${a.geluid} voor iets anders`);
      if (a.kleur && a.kleur === b.kleur && a.vorm === b.vorm && a.plek === b.plek) out.push(`${a.id} en ${b.id}: dezelfde kleur, vorm en plek`);
    }
  }
  return out;
}

// De legenda als markup (Pauze > Instellingen > Hints & uitleg > Kaartsignalen). iconHtml(naam): de icoon-markup van de HUD (icons.js).
// Elke rij: icoon, titel, uitleg, en in woorden waar je het ziet en hoe het klinkt: nooit alleen kleur.
export function legendHtml(iconHtml = () => '', list = SIGNALS) {
  const rij = (s) => {
    const waar = `Waar: ${s.plek}, ${s.kleur ? KLEUR_BIJV[s.kleur] + ' ' : ''}${s.vorm}`;
    const klank = s.geluid ? `Geluid: ${s.geluidNaam}` : 'Geen geluid';
    return `<li class="pm-ksig" data-signaal="${esc(s.id)}"><span class="pm-ksig-ic" aria-hidden="true">${iconHtml(s.icoon)}</span>` +
      `<span class="pm-ksig-tx"><b>${esc(s.titel)}</b><span>${esc(s.legenda)}</span><small>${esc(waar)}. ${esc(klank)}.</small></span></li>`;
  };
  return `<ul class="pm-ksig-lijst">${list.map(rij).join('')}</ul>` +
    '<p class="mut">Met Beweging beperken blijft de gele rand even staan, zonder gloed of animatie. De tekst naast de kaart staat er altijd bij.</p>';
}
