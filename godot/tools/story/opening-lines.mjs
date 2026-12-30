// The lines of the Godot opening (owner 30-12): Tammo flies home from his holiday, a taxi brings him to the city and
// Tessa waits at the flat. convert.mjs lays these over C00 of the JavaScript game; apply-opening.mjs writes them into the
// data without running the whole export. `file` under game/audio/voicelines/lines; `old` marks a line recorded before.
import crypto from 'node:crypto';

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

// the name in the key of the manifest (the voice), per speaker as shown
export const VOICE_OF = { Tammo: 'Tammo', Tessa: 'Anita', Rikus: 'Rikus', Gezagvoerder: 'Gezagvoerder', Evert: 'Evert' };

const line = (speaker, text, channel = 'stem', old = null) => {
  const voice = VOICE_OF[speaker];
  const hash = crypto.createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 8);
  const file = old ?? `${slug(voice)}/op_${slug(text).slice(0, 32)}_${hash}.mp3`;
  return { speaker, voice, text, channel, file, old: old !== null };
};
const tammo = (text, old) => line('Tammo', text, 'stem', old);
const tessa = (text, old) => line('Tessa', text, 'stem', old);
const captain = (text) => line('Gezagvoerder', text, 'stem');
const driver = (text) => line('Evert', text, 'stem');
const radio = (text, old) => line('Rikus', text, 'radio', old);

export const OPENING = {
  // in the plane, before and after the reflection in the window
  'C00.1': [
    captain(
      'Goedemiddag, dit is uw gezagvoerder. Over een kwartier landen we op Eelde. In Grunn is het twintig graden. Daar heet dat een hittegolf.',
    ),
    tammo('Twee weken zon. Al mijn geld op, maar wel een kleurtje.'),
    tammo('Wie is die bruine vent in het raampje?'),
    tammo('O. Dat ben ik.'),
  ],
  // the flight over the province
  'C00.1b': [
    captain('Links onder u het Wad. Er staat nu even geen water. Dat komt vanzelf terug.'),
    captain('Dit is het Ommeland. Aardappels tot aan de horizon, en ergens een koe die u nakijkt.'),
    captain('Daar staat de Martinitoren. Nu weet u dat u er bijna bent.'),
    captain('Welkom op Eelde. Namens Tureluur Air: uw koffer komt morgen. Of donderdag.'),
  ],
  // the taxi to the city
  'C00.2': [
    driver('Moi! Evert, van taxi Gele Gans. Waar gaat de reis heen?'),
    tammo('Paddepoel. Nieuwe flat.'),
    driver('Mooi. Kijk gerust rond, dat zit bij de prijs in. En de radio mag je zelf doen.'),
    radio('Augustus. In Grunn heet dat zomer.', 'trailer:audio/voicelines/trailer/rikus_augustus.mp3'),
    driver(
      'Zie je dat water? Daar leert half Grunn zeilen. De andere helft leert er zwemmen.',
    ),
    driver(
      'En dit is nog maar een hoekje. Naar het noorden sta je aan het Wad, naar het oosten in Delfzijl. Allemaal op de meter.',
    ),
    driver('Daar, de Martinitoren. Wij noemen hem d\'Olle Grieze. We kijken elke dag even of hij er nog staat.'),
    driver('De Vismarkt. Vrijdag is het markt. Goeie plek voor een kraam, zeggen ze.'),
    radio(
      'Het is vrijdag 14 augustus. Een luisteraar meldt een Fries in een blauw colbert die Grunn aan het opkopen is. Ik zeg niks.',
      'rikus/het_is_vrijdag_14_augustus_een_l_14dd8ee4.mp3',
    ),
    driver('Paddepoel. Elf hoog en je ziet de zee, zegt de makelaar. De makelaar liegt.'),
  ],
  // at the door, where Tessa waits with the boxes
  'C00.3': [
    tessa('Daar ben je. Bruin als een krentenbol.'),
    tessa('Jij op het strand, ik met dozen sjouwen.'),
    tammo('Moi. De bank?', 'tammo/moi_de_bank_4497e8ad.mp3'),
    tessa(
      '"Uw plan is sympathiek." Dat betekent nee, met een strikje.',
      'anita/uw_plan_is_sympathiek_dat_beteke_58ba3a77.mp3',
    ),
    tessa(
      'Een frietwagen is een auto met een luik, Tammo. En ik heb geen auto.',
      'anita/een_frietwagen_is_een_auto_met_e_5c9e74bf.mp3',
    ),
    tammo('Ik wel. De Escapade.', 'tammo/ik_wel_de_escapade_8ce4f245.mp3'),
    tessa(
      'Vierentwintig, net afgestudeerd en samen nul banen. Na de studie gaat iedereen ergens anders heen. Wij niet.',
      'anita/vierentwintig_net_afgestudeerd_e_4ef0b85a.mp3',
    ),
    tessa(
      'Alleen kan ik de huur niet betalen. Jij ook niet. Samen net.',
      'anita/alleen_kan_ik_de_huur_niet_betal_82dcf0eb.mp3',
    ),
    tammo('…Samen.', 'tammo/samen_14256fe1.mp3'),
    tessa('Als huisgenoten, Tammo. Teken nou maar.', 'anita/als_huisgenoten_tammo_teken_nou__42a4f20a.mp3'),
    tammo('Elf hoog. Met een lift. Ik voel me rijk.', 'tammo/elf_hoog_met_een_lift_ik_voel_me_990dee52.mp3'),
    tessa(
      'Je bent niet rijk, Tammo. Je bent huisgenoot.',
      'anita/je_bent_niet_rijk_tammo_je_bent__debd74a3.mp3',
    ),
    tessa(
      'Eerst geld. Meedoen aan de wedstrijd, de Noordelijke Snackprijs, kost honderdvijftig euro, contant. Eerst een werkbewijs van het stadsloket, morgen voor twaalf uur.',
      'anita/eerst_geld_meedoen_aan_de_wedstr_92486ce8.mp3',
    ),
    tammo('Honderdvijftig euro. Vandaag.', 'tammo/honderdvijftig_euro_vandaag_86b668e1.mp3'),
    tessa('Kom. Werk.', 'anita/kom_werk_0f1c8fc9.mp3'),
  ],
  // on the Vismarkt, when the Escapade gives up
  'h1-band': [
    tessa(
      'Een streamer betaalt honderdvijftig euro voor stunts. Alleen heeft de Escapade een lekke band.',
      'anita/een_streamer_betaalt_honderdvijf_09c09484.mp3',
    ),
    tessa('Dus we lenen een bakkie. Rijden, niet praten.', 'anita/dus_we_lenen_een_bakkie_rijden_n_7a0fd0fd.mp3'),
  ],
};
