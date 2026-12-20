import { STAD2_SITES } from './herocity2_data.js';
import { ALL_SPECS } from './herocity2_specs.js';

// Hero-landmarks stad 2: the best-known of the buildings get a discovery point like the other landmarks (cinematics.js checkLandmarks:
// close enough and the sighting banner shows once, per player; the same `visited` set as map.meta.landmarks). Nothing else changes:
// the achievements and fast travel keep counting the 18 of stad.json. The lines are short Dutch lines in the voice of placelines.js;
// the names are those of the buildings themselves (real places). Samen spelen: per player, local, like every landmark discovery.
const LINES = {
  umcg_de_brug: 'Het UMCG, een stad in de stad: hier lig je als Grunneger gelukkig zelden langer dan nodig.',
  umcg_1965: 'De bedtorens van het UMCG: van boven zie je half Grunn en van onderen kom je nooit meer weg.',
  umcg_zusterhuis: 'Het Zusterhuis van het UMCG: oude baksteen tussen het nieuwe glas.',
  bernoulliborg: 'De Bernoulliborg: een blauw blok vol rekenaars die tot laat licht aan hebben.',
  nijenborgh: 'Nijenborgh op Zernike: studeren in een gebouw zo lang als een boottocht.',
  aletta_jacobshal: 'De Aletta Jacobshal: een gebogen dak waaronder duizenden fietsen droog staan.',
  marie_kamphuisborg: 'De Marie Kamphuisborg op Zernike: beton en glas tussen de bomen.',
  smitsborg: 'De Smitsborg: grijze platen en raamstroken, gebouwd om te leren.',
  mercator: 'Het Mercator-gebouw: kaarten, ramen en koffie op Zernike.',
  kvi: 'Het versnellergebouw op Zernike: hier worden deeltjes harder aangejaagd dan een Grunneger op de fiets.',
  noorderpoort: 'De Noorderpoort: een rode school uit 1892, nog steeds vol leerlingen.',
  minerva: 'Academie Minerva: kunstenaars onder een groot pannendak.',
  praedinius_oud: 'Het Praedinius: crème gepleisterd en met hoge ramen tussen pilasters.',
  heymans: 'Het Heymansgebouw: oude baksteen, nieuwe gedachten.',
  rolling: 'Het Rölinggebouw: studenten, koffie en een lange gang.',
  university_college: 'University College: een oud pand met jonge studenten uit alle hoeken.',
  helperzwembad: 'Het Helperzwembad: baantjes trekken sinds 1930.',
  noorderbad: 'Het Noorderbad: zwemmen in de stad, ook als het buiten regent.',
  groenesteinflat: 'De Groenesteinflat: een hoge flat die je van ver ziet staan.',
  vondelflat: 'De Vondelflat: een hoge flat met uitzicht over het zuiden van de stad.',
  berberistoren: 'De Berberistoren: een woontoren die je van ver ziet staan.',
  westertoren: 'De Westertoren: een hoog blok aan de rand van het centrum.',
  groenling: 'De Groenling: een toren aan de rand van de stad, met groen eromheen.',
  fortuna: 'Fortuna: een lichte woontoren in het westen van de stad.',
  dinkelpark: 'Het Dinkelpark: flats rond een groene binnentuin.',
  upsilon: 'Upsilon: een nieuwe woontoren, strak en hoog.',
  woldring: 'Woldring: een van de nieuwe woontorens van de stad.',
  leyhoeve: 'De Leyhoeve: een groot complex bij de Europapark.',
  de_es: 'De Es: wonen in een toren, met de Es als voortuin.',
};
export const STAD2_POINTS = ALL_SPECS.filter((s) => LINES[s.id] && STAD2_SITES[s.id]).map((s) => ({ name: s.key, x: STAD2_SITES[s.id].cen[0], y: STAD2_SITES[s.id].cen[1], kind: 'building', line: LINES[s.id], hero: 's2_' + s.id }));
