// De regie van de veertig scènes van de loopbaandiensten (H6, H7, H8 en H10; docs/verhaal/nieuw/09-script-u40-loopbanen.md, 29-11). Elke scène
// speelt op een plek die al in de regie van een eerdere stap is gecontroleerd (`place` komt rechtstreeks van die stap: Veendam van V2, Warffum van
// h6-bord, het busstation van D1, de halte in Winsum van D2, perron 1 van D3, de steiger van Z1, de kade van K2, de sluis van Z3, het erf van J3,
// de Euroborg van h10-euroborg), met het duo naast elkaar, de bijfiguren van het script op een rij tegenover hen, de beats op hun eigen regel en
// dezelfde camera als de bestaande scènes (zie cutscenes_akte1.js voor het formaat). Een spreker aan de telefoon of de marifoon staat niet in
// beeld. scripts/loopbaandienst_test.mjs bewaakt dat elke beat zijn regel vindt en elke scène een plek heeft.
// Nog niet in beeld bekeken (29-11): de plekken zijn gecontroleerd, de opstelling is de standaard van deze reeks.
// Samen spelen: een dienst is per speler (#429); deze scène is lokaal en speelt voor wie de plek bereikt. Niets gaat over het net en niets staat in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import './cutscenes_h4h6.js';
import './cutscenes_h7h10.js';

const GEST = ['talk', 'nod', 'hips', 'point', 'shrug'];
const POS = [[2.6, 0.9, 180], [3.6, -1.8, 170], [5.2, 2.4, 190]];
const WIDE = (from, to, look) => ({ from, to, look, fov: 48, until: 1 });
const FIT = { radii: [4, 7, 10] };

// spec(basisstap, sprekers, beats, titel): de plek van een bestaande scène, het duo, de sprekers als rij en de beats
function spec(base, cast, beats, titel) {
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
    beats,
    shots: [],
    // de afsluiter komt 1,5 s na het begin van de laatste regel: wie die regel met de rug naar het slotbeeld spreekt, is dan korter dan de helft van zijn regel van achteren te zien (CS-C13)
    closeGap: 1.5,
    wide: WIDE([-4.6, -3.4, 2.4], [-3.4, -2.6, 2.0], cast.length ? `mid:tammo,${cast[0]}@1.3` : 'mid:tammo,tessa@1.0'),
  };
  if (b.light) out.light = b.light;
  cast.forEach((k, i) => { out.cast[k] = { key: k, at: [POS[i][0], POS[i][1]], face: POS[i][2], anim: 'idle', gest: [...GEST] }; });
  return out;
}

S['h6x-training'] = spec('V2', ['eppo'], [
    { on: 'Drie trainingen. Eerst', actor: 'eppo', anim: 'talk' },
    { on: 'Het plezier komt vanze', actor: 'eppo', anim: 'nod' },
    { on: 'Dat is een rol. Daar b', actor: 'eppo', anim: 'point' },
    { on: 'Passen, schieten, lope', actor: 'eppo', anim: 'hips' },
  ], 'Drie keer trainen');
S['h6x-training.2'] = spec('V2', ['eppo'], [
    { on: 'Drie trainingen. Je re', actor: 'eppo', anim: 'talk' },
    { on: 'Dan kom je nog veel te', actor: 'eppo', anim: 'nod' },
    { on: 'Ze was goed. Ik zeg he', actor: 'eppo', anim: 'point' },
  ], 'Drie keer trainen: afrekening');
S['h6x-folders'] = spec('h6-bord', ['albert'], [
    { on: 'De sponsor wil zijn fo', actor: 'albert', anim: 'talk' },
    { on: 'Alles voor de voetbalv', actor: 'albert', anim: 'nod' },
    { on: 'Genoeg om je naam te k', actor: 'albert', anim: 'point' },
    { on: 'Die komen als de briev', actor: 'albert', anim: 'hips' },
  ], 'Folders voor de sponsor');
S['h6x-folders.2'] = spec('h6-bord', ['albert'], [
    { on: 'Alle brievenbussen. Ze', actor: 'albert', anim: 'talk' },
    { on: 'Dan staan we in zijn o', actor: 'albert', anim: 'nod' },
    { on: 'Besteld. Voor jou in m', actor: 'albert', anim: 'point' },
  ], 'Folders voor de sponsor: afrekening');
S['h6x-oefenduel'] = spec('V2', ['eppo', 'hilbrand'], [
    { on: 'Opstelling. Tessa link', actor: 'eppo', anim: 'talk' },
    { on: 'Ik schrijf het op. Ik ', actor: 'hilbrand', anim: 'nod' },
    { on: 'Wat ik ervan vind. Pas', actor: 'hilbrand', anim: 'point' },
    { on: 'Het is maar een oefend', actor: 'eppo', anim: 'hips' },
  ], 'Het eerste oefenduel');
S['h6x-oefenduel.2'] = spec('V2', ['eppo', 'hilbrand'], [
    { on: 'Jij loopt als iemand d', actor: 'eppo', anim: 'talk' },
    { on: 'Ik schrijf: een talent', actor: 'hilbrand', anim: 'nod' },
    { on: 'Nee. Dan word je bewus', actor: 'hilbrand', anim: 'point' },
  ], 'Het eerste oefenduel: afrekening');
S['h6x-kantine'] = spec('h6-bord', ['albert'], [
    { on: 'De kantine heeft geen ', actor: 'albert', anim: 'talk' },
    { on: 'Drie rondes, van de ke', actor: 'albert', anim: 'nod' },
    { on: 'Jullie hebben een bakf', actor: 'albert', anim: 'point' },
    { on: 'Het is wel de waarheid', actor: 'albert', anim: 'hips' },
  ], 'Soep voor de kantine');
S['h6x-kantine.2'] = spec('h6-bord', ['albert'], [
    { on: 'Warm. Allemaal. Zelfs ', actor: 'albert', anim: 'talk' },
    { on: 'Dat zijn de beste idee', actor: 'albert', anim: 'nod' },
  ], 'Soep voor de kantine: afrekening');
S['h6x-bekerduel'] = spec('h6-bord', ['eppo', 'albert', 'hilbrand'], [
    { on: 'De beker. Twee wedstri', actor: 'eppo', anim: 'talk' },
    { on: 'Heel Warffum is er. Oo', actor: 'albert', anim: 'nod' },
    { on: 'Ik zit achter het doel', actor: 'hilbrand', anim: 'point' },
  ], 'Het bekerduel');
S['h6x-bekerduel.2'] = spec('h6-bord', ['eppo', 'albert', 'hilbrand'], [
    { on: 'Twee wedstrijden. Je b', actor: 'eppo', anim: 'talk' },
    { on: 'De Hoekers hebben een ', actor: 'albert', anim: 'nod' },
    { on: 'Ik schrijf: ze verdien', actor: 'hilbrand', anim: 'point' },
    { on: 'Dat was het veld waar ', actor: 'hilbrand', anim: 'hips' },
  ], 'Het bekerduel: afrekening');
S['h7x-lijn'] = spec('D2', ['annemarie', 'dries', 'wassink'], [
    { on: 'Drie ritten op de lijn', actor: 'annemarie', anim: 'talk' },
    { on: 'Je mag mijn stoel. Hij', actor: 'dries', anim: 'nod' },
    { on: 'Dan zeg je goedemorgen', actor: 'dries', anim: 'point' },
    { on: 'Ik zit voorin. Dat zit', actor: 'wassink', anim: 'hips' },
    { on: 'De jongen blijft een g', actor: 'wassink', anim: 'shrug' },
  ], 'Een volle lijndienst');
S['h7x-lijn.2'] = spec('D2', ['annemarie', 'dries'], [
    { on: 'Drie ritten, alle halt', actor: 'annemarie', anim: 'talk' },
    { on: 'Bijna is bij de bus ee', actor: 'dries', anim: 'nod' },
    { on: 'Je bent geen haltewach', actor: 'annemarie', anim: 'point' },
    { on: 'Nu wel. Op het rooster', actor: 'annemarie', anim: 'hips' },
  ], 'Een volle lijndienst: afrekening');
S['h7x-schoolrit'] = spec('D1', ['annemarie'], [
    { on: 'Drie ritten met de zom', actor: 'annemarie', anim: 'talk' },
    { on: 'Meer dan je denkt. Min', actor: 'annemarie', anim: 'nod' },
    { on: 'Dat zijn er achtentwin', actor: 'annemarie', anim: 'point' },
    { on: 'Dries zegt dat bij all', actor: 'annemarie', anim: 'hips' },
  ], 'De zomercursus');
S['h7x-schoolrit.2'] = spec('D1', ['annemarie'], [
    { on: 'Achtentwintig studenten', actor: 'annemarie', anim: 'talk' },
    { on: 'Je rijdt stil, je remt', actor: 'annemarie', anim: 'nod' },
  ], 'De zomercursus: afrekening');
S['h7x-nachttaxi'] = spec('D1', ['wassink'], [
    { on: 'Ik ga naar mijn zus. Z', actor: 'wassink', anim: 'talk' },
    { on: 'Aan de overkant van de', actor: 'wassink', anim: 'nod' },
    { on: 'Hij weet het al. Het i', actor: 'wassink', anim: 'point' },
  ], 'Een taxi in de nacht');
S['h7x-nachttaxi.2'] = spec('D1', [], [], 'Een taxi in de nacht: afrekening');
S['h7x-spoor'] = spec('D3', ['jochem'], [
    { on: 'Twee ritten. Kijk wat ', actor: 'jochem', anim: 'talk' },
    { on: 'Of iedereen een plek h', actor: 'jochem', anim: 'nod' },
    { on: 'Dan heb je het goed ge', actor: 'jochem', anim: 'point' },
    { on: 'Die klopt. Soms.', actor: 'jochem', anim: 'hips' },
  ], 'Met Jochem op het perron');
S['h7x-spoor.2'] = spec('D3', ['jochem'], [
    { on: 'Twee ritten. Je keek u', actor: 'jochem', anim: 'talk' },
    { on: 'Dan zie je meer dan ik', actor: 'jochem', anim: 'nod' },
    { on: 'Het is een knipper. Da', actor: 'jochem', anim: 'point' },
  ], 'Met Jochem op het perron: afrekening');
S['h7x-dienstrooster'] = spec('D2', ['dries', 'annemarie'], [
    { on: 'Ik loop weer. Ik loop ', actor: 'dries', anim: 'talk' },
    { on: 'Vier ritten, de laatst', actor: 'annemarie', anim: 'nod' },
    { on: 'Hij is van de kantine.', actor: 'dries', anim: 'point' },
    { on: 'Hij is wat hij is. Zo ', actor: 'dries', anim: 'hips' },
  ], 'De sleutel van Dries');
S['h7x-dienstrooster.2'] = spec('D2', ['dries', 'annemarie'], [
    { on: 'Vier ritten, nul klach', actor: 'dries', anim: 'talk' },
    { on: 'Je bent dienstroosterh', actor: 'annemarie', anim: 'nod' },
    { on: 'Dan komt hij nooit mee', actor: 'dries', anim: 'point' },
  ], 'De sleutel van Dries: afrekening');
S['h8x-rondvaart'] = spec('Z1', ['noor', 'wiebe'], [
    { on: 'Drie volle boten. De e', actor: 'noor', anim: 'talk' },
    { on: 'Je moet de brug laag n', actor: 'wiebe', anim: 'nod' },
    { on: 'Toeristen willen een s', actor: 'wiebe', anim: 'point' },
    { on: 'Ik vertel over de gesc', actor: 'noor', anim: 'hips' },
  ], 'De rondvaart op volle toeren');
S['h8x-rondvaart.2'] = spec('Z1', ['noor', 'wiebe'], [
    { on: 'Drie boten, drie keer ', actor: 'noor', anim: 'talk' },
    { on: 'Van mij. Ik had hem in', actor: 'wiebe', anim: 'nod' },
    { on: 'Ik zag het vanaf de ka', actor: 'wiebe', anim: 'point' },
    { on: 'Dat is genoeg om te ze', actor: 'wiebe', anim: 'hips' },
  ], 'De rondvaart op volle toeren: afrekening');
S['h8x-tour'] = spec('Z1', ['noor'], [
    { on: 'De lange tour. Elke br', actor: 'noor', anim: 'talk' },
    { on: 'Eenentwintig. Met drie', actor: 'noor', anim: 'nod' },
    { on: 'Een mevrouw uit Zwolle', actor: 'noor', anim: 'point' },
  ], 'De lange tour');
S['h8x-tour.2'] = spec('Z1', ['noor'], [
    { on: 'Drie keer de lange tou', actor: 'noor', anim: 'talk' },
    { on: 'Ik moet geloofwaardig ', actor: 'noor', anim: 'nod' },
    { on: 'Voor het geloofwaardig', actor: 'noor', anim: 'point' },
  ], 'De lange tour: afrekening');
S['h8x-veer'] = spec('K2', ['klaas'], [
    { on: 'Een veerdienst. Makkel', actor: 'klaas', anim: 'talk' },
    { on: 'Nee. Maar je mag het g', actor: 'klaas', anim: 'nod' },
    { on: 'Je telt fietsen. Meer ', actor: 'klaas', anim: 'point' },
    { on: 'Het water is er al. Da', actor: 'klaas', anim: 'hips' },
  ], 'De veerdienst');
S['h8x-veer.2'] = spec('K2', ['klaas'], [
    { on: 'Drie keer over, alle f', actor: 'klaas', anim: 'talk' },
    { on: 'Bijna is niet kwijt. B', actor: 'klaas', anim: 'nod' },
    { on: 'Ik ben nooit blij. Ik ', actor: 'klaas', anim: 'point' },
  ], 'De veerdienst: afrekening');
S['h8x-wad'] = spec('K2', ['klaas'], [
    { on: 'Dit schip is groter da', actor: 'klaas', anim: 'talk' },
    { on: 'Dat is genoeg. Meer we', actor: 'klaas', anim: 'nod' },
  ], 'Een zeeschip naar het Wad');
S['h8x-wad.2'] = spec('K2', ['klaas'], [
    { on: 'Dat is een kapitein. H', actor: 'klaas', anim: 'talk' },
    { on: 'Hij zei het met zijn s', actor: 'klaas', anim: 'nod' },
    { on: 'Nee. Die is voor de ka', actor: 'klaas', anim: 'point' },
  ], 'Een zeeschip naar het Wad: afrekening');
S['h8x-binnenvaart'] = spec('Z3', ['schipperlammert', 'dina'], [
    { on: 'Drie vrachten. De slui', actor: 'schipperlammert', anim: 'talk' },
    { on: 'Je moet er om negen uu', actor: 'dina', anim: 'nod' },
    { on: 'Dan staat de sluis dic', actor: 'dina', anim: 'point' },
    { on: 'Het is een sluis.', actor: 'dina', anim: 'hips' },
  ], 'Drie vrachten door de sluis');
S['h8x-binnenvaart.2'] = spec('Z3', ['dina', 'schipperlammert'], [
    { on: 'Drie keer om negen uur', actor: 'dina', anim: 'talk' },
    { on: 'Je vaart goed. Je bent', actor: 'schipperlammert', anim: 'nod' },
    { on: 'Een kapitein komt nooi', actor: 'schipperlammert', anim: 'point' },
    { on: 'Het is een compliment.', actor: 'dina', anim: 'hips' },
  ], 'Drie vrachten door de sluis: afrekening');
S['h10x-bieten'] = spec('J3', ['tante_aaltje'], [
    { on: 'Bieten. Drie rondes, e', actor: 'tante_aaltje', anim: 'talk' },
    { on: 'Dat zeg ik ook. Maar d', actor: 'tante_aaltje', anim: 'nod' },
    { on: 'Je pakt thee. Je zet h', actor: 'tante_aaltje', anim: 'point' },
    { on: 'Elke boerderij heeft e', actor: 'tante_aaltje', anim: 'hips' },
  ], 'Bieten voor Tante Aaltje');
S['h10x-bieten.2'] = spec('J3', ['tante_aaltje'], [
    { on: 'Drie rondes. Geen biet', actor: 'tante_aaltje', anim: 'talk' },
    { on: 'Die is voor de mus. Hi', actor: 'tante_aaltje', anim: 'nod' },
    { on: 'Dan heb je goed gewerk', actor: 'tante_aaltje', anim: 'point' },
  ], 'Bieten voor Tante Aaltje: afrekening');
S['h10x-balen'] = spec('J3', ['tante_aaltje'], [
    { on: 'Die balen moeten naar ', actor: 'tante_aaltje', anim: 'talk' },
    { on: 'Dat zegt de man op de ', actor: 'tante_aaltje', anim: 'nod' },
    { on: 'Zwaarder dan je denkt.', actor: 'tante_aaltje', anim: 'point' },
  ], 'Balen op de wagen');
S['h10x-balen.2'] = spec('J3', ['tante_aaltje'], [
    { on: 'Droog. Alles. Het mag ', actor: 'tante_aaltje', anim: 'talk' },
    { on: 'Dan hebben we mazzel g', actor: 'tante_aaltje', anim: 'nod' },
    { on: 'Dat is de bedoeling. D', actor: 'tante_aaltje', anim: 'point' },
  ], 'Balen op de wagen: afrekening');
// Tante Aaltjes erf is hoeve Zeldenrust bij Warffum (het doel van de stap); J3 is sinds canonbesluit 2 (13-12) het erf van Tessa's ouders bij Siddeburen
for (const id of ['h10x-bieten', 'h10x-bieten.2', 'h10x-balen', 'h10x-balen.2']) S[id].place = { at: [53.3951, 6.5372], facing: 90 };
S['h10x-boerderij'] = spec('J3', ['anneke'], [
    { on: 'Ik wil zien wat', actor: 'anneke', anim: 'talk' },
    { on: 'Ik kijk altijd', actor: 'anneke', anim: 'nod' },
    { on: 'Drie rondes. Melken, v', actor: 'anneke', anim: 'point' },
    { on: 'Doe het nu met de ogen', actor: 'anneke', anim: 'hips' },
  ], 'Een dag op het erf');
S['h10x-boerderij.2'] = spec('J3', ['anneke'], [
    { on: 'Ik knikte. Dat', actor: 'anneke', anim: 'talk' },
    { on: 'Naar de emmer die je d', actor: 'anneke', anim: 'nod' },
  ], 'Een dag op het erf: afrekening');
S['h10x-stand'] = spec('h10-euroborg', ['sander', 'jelle'], [
    { on: 'Jelle huurt mij', actor: 'sander', anim: 'talk' },
    { on: 'Er hangt een bord. Er ', actor: 'jelle', anim: 'nod' },
    { on: 'De rij is langer dan d', actor: 'jelle', anim: 'point' },
    { on: 'Dat noem ik klantvrien', actor: 'sander', anim: 'hips' },
  ], 'De stand naast de Euroborg');
S['h10x-stand.2'] = spec('h10-euroborg', ['jelle', 'sander'], [
    { on: 'Drie rondes. De rij is', actor: 'jelle', anim: 'talk' },
    { on: 'Ik had verwacht dat he', actor: 'sander', anim: 'nod' },
    { on: 'Dat verwachtte ik ook.', actor: 'jelle', anim: 'point' },
    { on: 'Dat is een professione', actor: 'jelle', anim: 'hips' },
  ], 'De stand naast de Euroborg: afrekening');
S['h10x-feest'] = spec('h10-euroborg', ['sander', 'hilbrand'], [
    { on: 'De studenten zoeken sc', actor: 'sander', anim: 'talk' },
    { on: 'Fooi. En verhalen.', actor: 'sander', anim: 'nod' },
    { on: 'Ik schrijf het ook op.', actor: 'hilbrand', anim: 'point' },
    { on: 'Mijn eigen. Het schrif', actor: 'hilbrand', anim: 'hips' },
  ], 'Het stadsfeest');
S['h10x-feest.2'] = spec('h10-euroborg', ['sander', 'hilbrand'], [
    { on: 'Drie rondes. Niemand v', actor: 'sander', anim: 'talk' },
    { on: 'Ik schrijf: een goede ', actor: 'hilbrand', anim: 'nod' },
    { on: 'Dan moeten we dat vake', actor: 'sander', anim: 'point' },
  ], 'Het stadsfeest: afrekening');
