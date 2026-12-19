// Epic #1540: één statemachine-vorm voor mens, voertuig en dier. De mens heeft zijn tabel in animstate.js (animmachine.js zet
// die om); hier staan de twee andere families als definities voor statemachine.js validateMachine, plus één prioriteitentabel
// voor wie de mens (of het dier) mag onderbreken: een cutscene gaat boven een val, een val boven een gebaar, een gebaar boven lopen.
//  - voertuigdeur: een deur per zitplek (dicht, opent, open, sluit); instappen en uitstappen vragen een open deur, en een
//    deur die blijft hangen (voertuig weg, speler weg) sluit na een vangnet van zelf;
//  - vogel en zwemvogel en zeehond: de toestanden van wildlife.js (fly, land, ground, swim, duik, naarWater) als tabel, zodat
//    een nieuwe toestand zonder uitweg door de test wordt afgekeurd.
// Samen spelen: lokale data per speler; over het net gaan alleen de bestaande animatie- en deurbits (MISC_DEUREN, MISC_INSTAP).
import { validateMachine } from './statemachine.js';
import { animDefinition } from './animmachine.js';

export const deurDefinition = () => ({
  name: 'voertuigdeur',
  initial: 'dicht',
  states: {
    dicht: { waitsForPlayer: true },
    opent: { maxS: 1.5, onTimeout: 'open' },
    open: { maxS: 20, onTimeout: 'sluit' },   // vangnet: een open deur zonder instapper of uitstapper valt weer dicht
    sluit: { maxS: 1.5, onTimeout: 'dicht' },
  },
  transitions: [
    ['dicht', 'open-aan', 'opent'],
    ['opent', 'klaar', 'open'],
    ['open', 'sluit-aan', 'sluit'],
    ['sluit', 'klaar', 'dicht'],
    ['sluit', 'open-aan', 'opent'],            // iemand stapt in terwijl de deur nog dichtgaat
    ['*', 'reset', 'dicht'],
  ],
});

const vogelDefinition = () => ({
  name: 'vogel',
  initial: 'ground',
  states: {
    ground: { waitsForPlayer: true },
    fly: { maxS: 600, onTimeout: 'land' },
    land: { maxS: 10, onTimeout: 'ground' },
    swim: { waitsForPlayer: true },
    flee: { maxS: 20, onTimeout: 'fly' },
  },
  transitions: [
    ['ground', 'opvliegen', 'fly'], ['ground', 'schrik', 'flee'], ['flee', 'opvliegen', 'fly'],
    ['fly', 'neerstrijken', 'land'], ['land', 'klaar', 'ground'], ['land', 'water', 'swim'],
    ['swim', 'opvliegen', 'fly'], ['swim', 'wal', 'ground'],
  ],
});

const zeehondDefinition = () => ({
  name: 'zeehond',
  initial: 'kant',
  states: {
    kant: { waitsForPlayer: true },
    naarWater: { maxS: 15, onTimeout: 'duik' },
    duik: { maxS: 3, onTimeout: 'kant' },
  },
  transitions: [['kant', 'schrik', 'naarWater'], ['naarWater', 'aangekomen', 'duik'], ['duik', 'klaar', 'kant']],
});

// Prioriteit van wat de mens bezighoudt: een hoger getal onderbreekt een lager. Eén tabel voor gameplay, cutscene en medespeler.
export const PRIORITEIT = {
  cutscene: 100, knockdown: 90, getup: 80, enter: 70, exit: 70, drive: 60, ride: 60, sit: 50,
  interact: 40, pickup: 40, emote: 30, jump: 25, land: 25, locomotion: 10, idle: 0,
};
// Mag 'nieuw' wat nu 'huidig' is onderbreken? Onbekende toestanden tellen als 20 (tussen gebaar en sprong).
export const magOnderbreken = (huidig, nieuw) => (PRIORITEIT[nieuw] ?? 20) > (PRIORITEIT[huidig] ?? 20);

export const alleDefinities = () => [animDefinition(), deurDefinition(), vogelDefinition(), zeehondDefinition()];
export const machineBevindingen = () => alleDefinities().flatMap((d) => validateMachine(d));
