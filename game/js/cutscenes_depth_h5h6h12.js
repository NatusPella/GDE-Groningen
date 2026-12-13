// De regie van de vijftien scènes van de verhaaldiepte voor H5, H6 en H12 (29-11; docs/verhaal/nieuw/09-script-diepte-erf-veld.md). Elke scène speelt op een plek
// die al in de regie van een eerdere stap is gecontroleerd (`place` komt rechtstreeks van die stap: de flat van h2-scooters, het erf van h5-ypie, het erf van
// Foppe (het loonbedrijf) van h5-loonwerker, het dorpsplein van h4-beheer, het sportpark van h6-bord, Veendam van V2, het politiebureau van h2-bon, Garage Knalpot van h12-henk), met het
// duo naast elkaar, de bijfiguren van het script op een rij tegenover hen, de beats op hun eigen regel en dezelfde camera als de bestaande scènes (formaat: cutscenes_akte1.js).
// scripts/regie_diepte_erf_veld_test.mjs bewaakt dat elke beat zijn regel vindt en elke scène een plek heeft. Nog niet in beeld bekeken (29-11).
// Samen spelen: een scène is lokaal en speelt voor wie de plek bereikt; niets gaat over het net en niets staat in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import './cutscenes_h1h3.js';
import './cutscenes_h4h6.js';
import './cutscenes_h5h14.js';
import './cutscenes_h11h16.js';

const GEST = ['talk', 'nod', 'hips', 'point', 'shrug'];
const POS = [[2.6, 0.9, 180], [3.6, -1.8, 170], [5.2, 2.4, 190]];
const WIDE = (from, to, look) => ({ from, to, look, fov: 48, until: 1 });
const FIT = { radii: [4, 7, 10] };

// spec(basisstap, sprekers, beats, titel): de plek van een bestaande scène, het duo, de sprekers als rij en de beats ([begin van de regel, wie, beweging])
function spec(base, cast, beats, titel, light, voren) {
  const b = S[base];
  const out = {
    place: b.place,
    coverage: 'ots',
    fit: FIT,
    fx: cast.length ? [{ t: 1.0, fx: 'naam', text: titel, dur: 2.2 }] : [],
    duo: { tammo: { at: [-0.3, 0.8], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
    cast: {},
    props: {},
    open: cast.length ? [{ actor: cast[0], face: 'actor:tessa' }] : [],
    beats: beats.map(([on, actor, anim]) => ({ on, actor, anim })),
    shots: [],
    // de afsluiter komt 1,5 s na het begin van de laatste regel: wie die regel spreekt en met de rug naar het slotbeeld staat, is dan nog korter dan de helft van zijn regel van achteren te zien (CS-C13)
    closeGap: 1.5,
    // voren: opent Tessa of Tammo de scène, dan staat het openingsbeeld aan de voorkant van het duo (niet erachter, CS-C13)
    wide: voren ? WIDE([1.6, 3.4, 2.0], [1.1, 2.7, 1.8], cast.length ? `mid:tammo,${cast[0]}@1.3` : 'mid:tammo,tessa@1.0') : WIDE([-4.6, -3.4, 2.4], [-3.4, -2.6, 2.0], cast.length ? `mid:tammo,${cast[0]}@1.3` : 'mid:tammo,tessa@1.0'),
  };
  if (light || b.light) out.light = light || b.light;
  cast.forEach((k, i) => { out.cast[k] = { key: k, at: [POS[i][0], POS[i][1]], face: POS[i][2], anim: 'idle', gest: [...GEST] }; });
  return out;
}

// --- H5 het erf ---
S['h5d-joost'] = spec('h2-scooters', ['joost', 'veldkamp'], [
  ['Sorry, sorry! Agent', 'joost', 'wave'], ['Welke mand?', 'tessa', 'look'], ['De soep is van', 'tammo', 'shrug'],
  ['Uw helm.', 'veldkamp', 'point'], ['Dat ding zit er', 'joost', 'hips'], ['Hij kiest u', 'joost', 'nod'],
], 'Joost Ensing, fietspatrouille', 'avond-buiten');
// het wijdere beeld van de lange regel van Joost blijft over dezelfde schouder (CS-C06: de oude kant sprong over de as)
S['h5d-joost'].shotFix = [{ t: 'L7+5.17', shot: 'ots', from: 'veldkamp', target: 'joost', dist: 2.5, side: 0.55, fov: 42 }];
S['h5d-melken'] = spec('h5-ypie', ['ypie'], [
  ['Moi. Zes uur', 'ypie', 'wave'], ['Waar beginnen we', 'tessa', 'look'], ['Drie rondes. Eerst', 'ypie', 'point'],
  ['Dat klinkt eerlijk', 'tammo', 'nod'], ['Tessa, de emmer', 'ypie', 'hips'],
], 'Een ochtend op het erf', 'ochtend');
S['h5d-melken.2'] = spec('h5-ypie', ['ypie'], [
  ['Tammo, kijk. Dit', 'tessa', 'point'], ['Dezelfde kleur', 'tessa', 'talk'], ['Hindrik verkocht', 'ypie', 'talk'],
  ['Dit zijn Oma', 'tammo', 'nod'], ['Zeg niets tegen', 'tessa', 'hips'],
], 'Oma\'s eieren', 'dag', true);
S['h5d-sleutel'] = spec('h4-beheer', [], [
  ['Je kijkt naar die', 'tessa', 'point'], ['Hij rijdt nauwelijks', 'tammo', 'shrug'], ['Eerste versnelling', 'tammo', 'nod'],
  ['Bedankt. Ik breng', 'tessa', 'nod'],
], 'De sleutel van de rode auto', 'ochtend', true);
S['h5d-hooi'] = spec('h5-loonwerker', ['foppe'], [
  ['Bui om vier uur', 'foppe', 'point'], ['Hoe weet je dat', 'tessa', 'look'], ['De zwaluwen vliegen', 'foppe', 'point'],
  ['Wat is de planning', 'tammo', 'shrug'], ['Wie het hooi droog', 'foppe', 'hips'],
], 'Een droge dag, volgens Foppe', 'dag');
// #1146: de titelkaart van een diepte-scène is geen naamkaart; wie hier voor het eerst spreekt, krijgt een eigen kaart na de titel (die staat tot 3,2 s; de eerste kaart in de tijd wint)
const naamNa = (id, text, t) => S[id].fx.push({ t, fx: 'naam', text, dur: 2.4 });
naamNa('h5d-hooi', 'Boer Foppe, loonwerker', 3.3);
S['h5d-hooi.2'] = spec('h5-loonwerker', ['foppe'], [
  ['Drie minuten voor', 'foppe', 'talk'], ['De bui komt toch', 'tammo', 'look'], ['De bui komt altijd', 'foppe', 'point'],
  ['Een zak aardappelen', 'foppe', 'nod'], ['Behalve in de middag', 'foppe', 'hips'],
], 'Het hooi is droog', 'dag');

// --- H6 het veld ---
S['h6d-tactiek'] = spec('h6-bord', ['eppo'], [
  ['Dit klontje is de keeper', 'eppo', 'point'], ['En de koekenpan', 'tessa', 'look'], ['Dat is de verdediging', 'eppo', 'talk'],
  ['Dat ben jij, Tammo', 'eppo', 'hips'], ['Twee trainingen. Een', 'eppo', 'point'],
], 'Suikerklontjes en een koekenpan', 'avond-buiten');
naamNa('h6d-tactiek', 'Eppo Rozema, de trainer', 3.3);
S['h6d-tactiek.2'] = spec('h6-bord', ['eppo'], [
  ['Twee trainingen, en', 'eppo', 'talk'], ['Dat heb ik van jou', 'tessa', 'nod'], ['Zondag is de wedstrijd', 'tammo', 'look'],
  ['Zondag ligt de links', 'eppo', 'point'], ['Ik wil.', 'tessa', 'nod'],
], 'Wat het klontje zei', 'avond-buiten');
S['h6d-invaller'] = spec('h6-bord', ['eppo', 'femke', 'albert'], [
  ['Links ligt er niet', 'eppo', 'point'], ['Hoi. Sorry, sorry', 'femke', 'wave'], ['Jij speelt links', 'femke', 'point'],
  ['Twee wedstrijden vandaag', 'albert', 'talk'], ['Bij het hek', 'eppo', 'nod'], ['Tammo, je mag ook', 'femke', 'hips'],
], 'De invaller', 'dag');
naamNa('h6d-invaller', 'Albert Teuben, de voorzitter', 'L4');
S['h6d-invaller.2'] = spec('h6-bord', ['femke', 'albert', 'eppo'], [
  ['Twee wedstrijden. Eén', 'femke', 'talk'], ['Ik was er niet bij', 'tessa', 'shrug'], ['Een ereplaats op', 'albert', 'nod'],
  ['Het klontje. De laatste', 'eppo', 'point'], ['Dank je, Eppo', 'tessa', 'nod'], ['Bij de handschoen', 'tessa', 'hips'],
], 'Na de laatste fluit', 'avond-buiten');
S['h6d-hilbrand'] = spec('h6-bord', ['hilbrand'], [
  ['Hilbrand, verslaggever', 'hilbrand', 'wave'], ['Wat schrijf je over ons', 'tessa', 'look'], ['Dat staat er ook', 'hilbrand', 'point'],
  ['Dat is een functie', 'tammo', 'shrug'], ['Het is een bijzin', 'hilbrand', 'hips'], ['Dan was het heet', 'tessa', 'nod'],
], 'Hilbrand, verslaggever', 'dag');
S['h6d-handschoen'] = spec('V2', ['femke'], [
  ['Daar zijn jullie', 'femke', 'wave'], ['Femke, wat is dat', 'tessa', 'look'], ['Dit paar is nieuw', 'femke', 'point'],
  ['Die is van mij', 'tessa', 'point'], ['Je liet hem bij', 'tammo', 'shrug'], ['Hou hem maar', 'tessa', 'nod'],
], 'De handschoen van Femke');

// --- H12 de bal ---
S['h12d-joost'] = spec('h2-bon', ['hilda', 'joost'], [
  ['Agent Ensing. De camera', 'hilda', 'point'], ['Sorry, sorry! Ik stond', 'joost', 'wave'], ['Elke nacht om twaalf', 'hilda', 'talk'],
  ['Wilt u een koekje', 'joost', 'hips'], ['Dat mag. Maar Joost', 'hilda', 'nod'], ['Dat is een compliment', 'joost', 'shrug'],
], 'Drie minuten te laat');
S['h12d-plattegrond'] = spec('h12-henk', ['henk'], [
  ['Dit is de plattegrond', 'henk', 'point'], ['De camera kijkt toch', 'tessa', 'look'], ['Om twaalf uur kijkt', 'henk', 'talk'],
  ['Ik houd de ladder', 'tammo', 'nod'], ['Hier is de hoek', 'tessa', 'point'], ['Een koekje. Dat is', 'henk', 'hips'],
], 'De plattegrond');
S['h12d-avond'] = spec('h2-scooters', ['veldkamp'], [
  ['Alles zit erin', 'tessa', 'talk'], ['De ladder past niet', 'tammo', 'shrug'], ['Je houdt hem', 'tessa', 'nod'],
  ['Als het misgaat', 'tessa', 'point'], ['Zo.', 'veldkamp', 'nod'], ['Dat was de duif', 'tammo', 'look'],
], 'De avond ervoor', 'avond-buiten', true);
