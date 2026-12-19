// Het waarom van een ster als icoon naast de kaart (#1675, vervolg op #989): zonder tekst te lezen zie je of je een
// voetganger raakte, of een getuige belde, of er schade of een schot was. De regel zelf komt uit wantedwhy.js.
// Puur model: geen DOM, geen wereld. Het tekenen (naast de politiekaart, ds-tokens) vraagt beeld en staat nog open.
// Samen spelen: lokaal per speler; wat een speler hier ziet is zijn eigen laatste ster (stats.lastWantedWhy), niets over het net.
import { WANTED_WHY } from './wantedwhy.js';

export const MAX_STERREN = 5;

// Zes groepen, elk met een icoon uit iconmap.js (Phosphor, ADR 0041) en een label van een of twee woorden voor de schermlezer.
export const WHY_GROEPEN = {
  voetganger: { icoon: 'wandeling', label: 'Voetganger geraakt' },
  getuige: { icoon: 'oog', label: 'Getuige' },
  schade: { icoon: 'auto', label: 'Schade' },
  schieten: { icoon: 'waarschuwing', label: 'Geschoten' },
  verkeer: { icoon: 'route', label: 'Verkeersovertreding' },
  inbraak: { icoon: 'slot_open', label: 'Inbraak' },
  politie: { icoon: 'politieauto', label: 'Politie' },
  dronken: { icoon: 'bier', label: 'Dronken gereden' },
};

// Elke soort uit WANTED_WHY hoort bij precies een groep (de test bewaakt dat een nieuwe soort er een krijgt).
export const WHY_GROEP = {
  pedHit: 'voetganger', pedKill: 'voetganger',
  copBump: 'politie', copHit: 'politie', copAanval: 'politie', agentAangevallen: 'politie', politiewapen: 'politie',
  drunkDriving: 'dronken',
  overlast: 'schade',
  gunfire: 'schieten',
  fietspad: 'verkeer', voetpadAuto: 'verkeer', voetpadFiets: 'verkeer', snelweg: 'verkeer', inrijverbod: 'verkeer',
  getuigeDiefstal: 'getuige', getuigeDiefstalFiets: 'getuige', getuigeDiefstalScooter: 'getuige', getuigeDiefstalBoot: 'getuige', getuigeSchot: 'getuige', getuige: 'getuige', bestuurder: 'getuige',
  inbraakBewoner: 'inbraak', inbraakLawaai: 'inbraak',
};

// {groep, icoon, label, tekst} voor een soort; null voor een onbekende soort of een soort met een eigen kaart.
export function whyIcoon(kind) {
  const groep = WHY_GROEP[kind];
  if (!groep || !WANTED_WHY[kind]) return null;
  const g = WHY_GROEPEN[groep];
  return { groep, icoon: g.icoon, label: g.label, tekst: WANTED_WHY[kind] };
}

// De vijf sterren: 'vol' voor elk behaald niveau, 'raakt' voor de volgende als de hitte (0 tot 1) hem bijna vol maakt, de rest 'leeg'.
// Zo raakt een ster zichtbaar vol zonder getal. Drempel 0,5 zodat een kleine overtreding niet knippert.
export function sterStanden(wanted, hitte = 0, { max = MAX_STERREN } = {}) {
  const w = Math.max(0, Math.min(max, Math.floor(Number(wanted) || 0)));
  const h = Math.max(0, Math.min(1, Number(hitte) || 0));
  return Array.from({ length: max }, (_, i) => (i < w ? 'vol' : i === w && w < max && h >= 0.5 ? 'raakt' : 'leeg'));
}

// Alles voor een tekenaar in een keer; aria is de volle zin voor de schermlezer (het icoon is verder decoratief).
export function wantedWhyModel(wanted, hitte, kind) {
  const w = whyIcoon(kind);
  const sterren = sterStanden(wanted, hitte);
  const n = sterren.filter((s) => s === 'vol').length;
  return { sterren, why: w, aria: `${n === 0 ? 'Niet gezocht' : n === 1 ? '1 ster' : `${n} sterren`}${w ? `: ${w.tekst}` : ''}` };
}
