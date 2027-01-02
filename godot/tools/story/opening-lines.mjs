// The lines of the Godot opening (owner 30-12 and 31-12, docs/OPENING-DRAAIBOEK-31-12.md, "Thuiskomen"): Tammo flies
// home, loses the first taxi to a man in a blue jacket, rides with Evert while Tessa calls, and finds her under a
// mattress at the flat. apply-opening.mjs writes them into the data, tts_jobs_opening_maak.mjs voices them.
// `file` under game/audio/voicelines/lines; `old` marks a line recorded before. `gap` is the silence before a line
// (negative talks into the one before); `how` is the acting direction for the recording.
import crypto from 'node:crypto';

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

// the name in the key of the manifest (the voice), per speaker as shown
export const VOICE_OF = {
  Tammo: 'Tammo',
  Tessa: 'Anita',
  Rikus: 'Rikus',
  Gezagvoerder: 'Gezagvoerder',
  Evert: 'Evert',
  Mevrouw: 'Mevrouw',
  Beppe: 'Beppe',
  'Man in het blauw': 'Jelle Terpstra',
};

const line = (speaker, text, more = {}) => {
  const voice = VOICE_OF[speaker];
  const hash = crypto.createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 8);
  const file = more.old ?? (more.silent ? null : `${slug(voice)}/op_${slug(text).slice(0, 32)}_${hash}.mp3`);
  return { speaker, voice, text, channel: 'stem', ...more, file, old: more.old !== undefined };
};
const say = (speaker) => (text, how, more) => line(speaker, text, { how, ...more });
const before = (speaker) => (text, old, more) => line(speaker, text, { old, ...more });
const tammo = say('Tammo');
const tessa = say('Tessa');
const lady = say('Mevrouw');
const captain = say('Gezagvoerder');
const driver = say('Evert');
const man = say('Man in het blauw');
const radio = (text, how, more) => say('Rikus')(text, how, { channel: 'radio', ...more });
const beppe = say('Beppe');
const tammoOld = before('Tammo');
const tessaOld = before('Tessa');
const phone = { channel: 'telefoon' };
const message = (text) => line('Tessa', text, { channel: 'bericht', silent: true });

export const OPENING = {
  // in the plane: the shell, the lady in the next seat, the captain and the reflection
  'C00.1': [
    lady('Meneer. U snurkte.', 'zacht, vlak bij zijn oor, droog'),
    tammo('Ik snurk niet. Ik rust hardop.', 'net wakker, schor, verdedigend', { gap: 0.35 }),
    lady('Voor wie is die schelp?', 'nieuwsgierig, onschuldig'),
    tammo('Welke schelp.', 'te snel, betrapt, geen vraag', { gap: 0.05 }),
    lady('Die waar u al boven Parijs tegen zat te oefenen.', 'genietend, plagerig', { gap: 0.15 }),
    tammo('Voor een huisgenoot.', 'klein, ontwijkend', { gap: 0.7 }),
    lady('Ja, ja. Een huisgenoot.', 'gelooft er niets van, met een glimlach', { gap: 0.2 }),
    captain(
      'Goedemiddag, dit is uw gezagvoerder. Over een kwartier landen we op Eelde. In Grunn is het twintig graden. Daar heet dat een hittegolf.',
      'kalm over de omroep',
      { gap: 0.6 },
    ),
    tammo('Wie is die bruine vent in het raampje?', 'verbaasd, hardop denkend', { gap: 0.8 }),
    tammo('O. Dat ben ik.', 'droog, na een korte stilte', { gap: 1.2 }),
  ],
  // the flight over the province, Eelde, the belt and the taxi that is taken from under him
  'C00.1b': [
    captain('Links onder u het Wad. Er staat nu even geen water. Dat komt vanzelf terug.', 'kalm, droge humor'),
    captain('Dit is het Ommeland. Aardappels tot aan de horizon, en ergens een koe die u nakijkt.', 'kalm, droge humor'),
    captain('Daar staat de Martinitoren. Nu weet u dat u er bijna bent.', 'warm, even trots'),
    message('Geland? Bel me. Niet eerder. Het is belangrijk.'),
    message('Niet belangrijk belangrijk. Gewoon belangrijk.'),
    captain('Welkom op Eelde. Namens Tureluur Air: uw koffer komt morgen. Of donderdag.', 'kalm, alsof het heel gewoon is'),
    tammo('Donderdag. Mooi. Dan draag ik dit hemd tot donderdag.', 'gelaten, sarcastisch', { gap: 0.4 }),
    tammo('Hé. Die is van mij, ik stond—', 'verontwaardigd, roept, breekt midden in de zin af', { gap: 1.6 }),
    man('Sorry, jonge. Wie eerst zit, die rijdt. Zegt Mem altijd.', 'zelfvoldaan, charmant, gehaast'),
    tammo('Wie is Mem?', 'oprecht verbaasd', { gap: 0.3 }),
    tammo('Fijn. Gezellig. Welkom thuis, Tammo.', 'alleen achtergebleven, droog tegen zichzelf', { gap: 1.4 }),
  ],
  // the ride: Evert, the call from Tessa, the tower, the radio and the man at the light
  'C00.2': [
    before('Evert')('Moi! Evert, van taxi Gele Gans. Waar gaat de reis heen?', 'evert/op_moi_evert_van_taxi_gele_gans_waa_1e683c19.mp3'),
    tammoOld('Paddepoel. Nieuwe flat.', 'tammo/op_paddepoel_nieuwe_flat_7ee42aad.mp3'),
    driver('Nieuwe flat en geen koffer. Ruzie, of Tureluur Air?', 'gemoedelijk, plagend'),
    tammo('Tureluur.', 'kort, moe', { gap: 0.3 }),
    driver('Stap in, dan huil je zittend.', 'warm en droog', { gap: 0.15 }),
    // the voice on the radio gets its name before it is heard
    driver('Mooi. Kijk gerust rond, dat zit bij de prijs in. Ik had gids willen worden. En dit is Rikus, van Radio Grunn.', 'gemoedelijk, gastvrij, trots', { gap: 1.6 }),
    before('Rikus')('Augustus. In Grunn heet dat zomer.', 'trailer:audio/voicelines/trailer/rikus_augustus.mp3', {
      channel: 'radio',
      gap: 1.2,
    }),
    // Tammo is from the city: the driver would rather be a guide and does not hear that
    tammo('Ik ben een Stadjer. Ik ken dit allemaal.', 'vriendelijk maar beslist', { gap: 1.4 }),
    driver('Wat zeg je, jongen? Links zie je zo Grunn op zijn mooist!', 'doet alsof hij doof is, opgewekt, harder', { gap: 0.4 }),
    before('Evert')(
      'Zie je dat water? Daar leert half Grunn zeilen. De andere helft leert er zwemmen.',
      'evert/op_zie_je_dat_water_daar_leert_half_411117a4.mp3',
      { gap: 1.8 },
    ),
    tammo('Weet ik. Daar heb ik zwemles gehad.', 'droog', { gap: 0.6 }),
    driver('Wat zeg je? Zeilles? Mooi man!', 'doet alsof hij doof is, enthousiast', { gap: 0.3 }),
    tammo('Oosterpark. Daar ben ik opgegroeid, met Rikus van de radio.', 'warm, vertelt zelf maar, kijkt naar buiten', { gap: 3.5 }),
    driver('Nee hoor, de radio staat goed.', 'doet alsof hij het verkeerd verstond', { gap: 0.6 }),
    tessa('Waar ben je? Niet zeggen: in een taxi.', 'aan de telefoon, gehaast, streng', { ...phone, gap: 2.4 }),
    tammo('In een taxi.', 'betrapt', { gap: 0.15 }),
    tessa('Wat kost dat, Tammo.', 'vlak, geen vraag', { ...phone, gap: 0.05 }),
    driver('Niks bijzonders, mevrouw!', 'roept vrolijk door het gesprek heen', { gap: 0.05 }),
    tessa('Wie is dat?', 'scherp', phone),
    tammo('Dat is Evert. Hoe ging het bij de—', 'sussend, dan voorzichtig, breekt midden in de zin af'),
    tessa('Heb je het leuk gehad? Was het warm? Je klinkt bruin.', 'ratelt door, ontwijkt', { ...phone, gap: 0.05 }),
    tessa('O, en vraag of hij langs de Vismarkt rijdt.', 'zacht, terloops, bijna fluisterend', { ...phone, gap: 0.5 }),
    driver('Vismarkt, mevrouw. Met alle plezier, twee minuten om.', 'meteen, haarscherp verstaan, beleefd', { gap: 0.15 }),
    tammo('U hóórt haar wel.', 'verbijsterd', { gap: 0.5 }),
    driver('Wat zeg je, jongen?', 'weer helemaal doof', { gap: 0.4 }),
    tammo('Tes. De bank.', 'rustig en ernstig', { gap: 0.9 }),
    tessa('Ik heb een matras de trap op geduwd. Alleen. Dus eerst dát even.', 'buiten adem, koppig', { ...phone, gap: 0.4 }),
    tammo('Er is een lift.', 'voorzichtig'),
    tessa('Er is nú een lift. Ik hang op. Er valt iets.', 'gestrest, dan haastig', { ...phone, gap: 0.05 }),
    driver('Die bank heeft nee gezegd.', 'rustig, zeker', { gap: 0.9 }),
    tammo('Dat weet u niet.', 'koppig', { gap: 0.25 }),
    driver('Jongen. Ik rij twintig jaar. Niemand begint over een matras als het ja was.', 'vaderlijk, droog'),
    tammo('Niet zeggen. Ik weet hoe die toren heet.', 'waarschuwend, voor de gids begint', { gap: 2 }),
    before('Evert')(
      "Daar, de Martinitoren. Wij noemen hem d'Olle Grieze. We kijken elke dag even of hij er nog staat.",
      'evert/op_daar_de_martinitoren_wij_noemen__a47f2e8e.mp3',
      { gap: 0.5 },
    ),
    tammo('Hé, ouwe.', 'heel zacht, ontroerd, voor zichzelf', { gap: 0.8 }),
    tammo('Academiegebouw. Daar heb ik twee weken gestudeerd.', 'droog, met een glimlach', { gap: 4 }),
    driver('Twee jaar? Netjes!', 'doet alsof hij doof is, bewonderend', { gap: 0.4 }),
    driver('Nieuws van deze week: op de Vismarkt staat een standplaats leeg. Die wil iedereen.', 'samenzweerderig, echt nieuws', { gap: 3 }),
    tammo('Dat wist ik niet.', 'verrast, eindelijk iets nieuws', { gap: 0.7 }),
    tammo('Die boot ligt er nog.', 'tevreden, herkent hem', { gap: 4 }),
    driver('Van mij. Het huwelijk is weg, de boot niet.', 'gemoedelijk, droog', { gap: 0.5 }),
    radio('Vandaag in Grunn: voetbal, koeien, een lesvliegtuig en een frietwagen zonder plan.', 'opgewekte nachtradiostem', { gap: 5 }),
    radio('Tip van de dag: barbecue niet waar al iemand ligt te slapen.', 'laconiek', { gap: 7 }),
    beppe('Ben je geland, jonge? Er staat soep. Er staat altijd soep.', 'aan de telefoon, warm en nuchter, Nederlands met een Friese klank', { ...phone, gap: 4 }),
    tammo('Morgen, Beppe.', 'zacht en lief', { gap: 0.4 }),
    radio('Bij een snackkraam zijn drie zakken friet ontvreemd. De politie houdt rekening met trek.', 'plechtig nieuwsbericht', { gap: 4 }),
    before('Rikus')(
      'Het is vrijdag 14 augustus. Een luisteraar meldt een Fries in een blauw colbert die Grunn aan het opkopen is. Ik zeg niks.',
      'rikus/het_is_vrijdag_14_augustus_een_l_14dd8ee4.mp3',
      { channel: 'radio', gap: 1.8 },
    ),
    tammo('Dat is hem. Dat is mijn taxi.', 'fel, wijst', { gap: 0.3 }),
    driver('Dan zou ik hem onthouden.', 'droog', { gap: 0.4 }),
    driver('Die komt er wel mee weg. Dat soort komt altijd ergens mee weg.', 'nadenkend, een beetje somber', { gap: 2.5 }),
    // nothing about the flat or its floor before the player has seen it
    driver('Paddepoel. Daar zie je de zee, zegt de makelaar. De makelaar liegt.', 'droog, gemoedelijk', { gap: 2 }),
    driver('En die schelp: gewoon geven. Niet zo’n hele toestand van maken.', 'vertrouwelijk, langs zijn neus weg', { gap: 0.8 }),
    tammo('Kijk naar de weg.', 'snel, gegeneerd', { gap: 0.1 }),
    tammo('Stokdoof.', 'fluisterend, tegen zichzelf', { gap: 3 }),
    driver('Dat heb ik gehóórd.', 'gepikeerd maar vrolijk', { gap: 0.3 }),
  ],
  // at the door: the mattress, the punch and the hug, the boxes
  'C00.3': [
    tessa('Als je lacht, ga je terug naar het strand.', 'gesmoord van onder een matras, dreigend'),
    tessaOld('Daar ben je. Bruin als een krentenbol.', 'anita/op_daar_ben_je_bruin_als_een_krente_2a652818.mp3', { gap: 1.6 }),
    tammo('Jij hebt een veer in je haar.', 'zacht, na de omhelzing', { gap: 1.8 }),
    tessa('Dat is van je vrienden.', 'droog, over een duif', { gap: 0.2 }),
    tessaOld('Kom. Werk.', 'anita/kom_werk_0f1c8fc9.mp3', { gap: 0.7 }),
  ],
  // carried in box by box, each with its own bit of talk (godot: Main.Boxes.cs)
  'h1x-doos1': [
    // the very short takes sounded foreign: a little longer, recorded again (owner 31-12)
    tammo('Moi! En, wat zei de bank?', 'nieuwsgierig en hoopvol, vlot Nederlands'),
    tessaOld('"Uw plan is sympathiek." Dat betekent nee, met een strikje.', 'anita/uw_plan_is_sympathiek_dat_beteke_58ba3a77.mp3', { gap: 0.6 }),
    tammo('Sympathiek is goed, toch? Mensen vinden mij sympathiek.', 'hoopvol'),
    tessa('Mensen vinden jou bruin.', 'zonder pauze, droog', { gap: 0.1 }),
  ],
  'h1x-doos2': [
    tessaOld('Een frietwagen is een auto met een luik, Tammo. En ik heb geen auto.', 'anita/een_frietwagen_is_een_auto_met_e_5c9e74bf.mp3'),
    tammoOld('Ik wel. De Escapade.', 'tammo/ik_wel_de_escapade_8ce4f245.mp3'),
    tessa('Jij hebt een Escapade. Een auto is wat anders.', 'droog'),
    tammo('Hé. Ze hoort je.', 'gekwetst fluisteren', { gap: 0.15 }),
  ],
  'h1x-doos3': [
    tessa('Honderdvijftig euro. Voor vrijdag.', 'zakelijk, ineens ernstig'),
    tammo('Ik heb zesendertig cent en een schelp.', 'eerlijk, klein'),
    tessa('Een wat?', 'snel, verrast', { gap: 0.05 }),
    tammo('Niks. Doos.', 'te snel, gaat ervandoor', { gap: 0.1 }),
  ],
};

// talked on the way to the Vismarkt, and what is said when that talk is taken up again
export const DRIVE = [
  tessa('Jij rijdt. Ik heb vandaag al een matras verslagen.', 'moe maar vrolijk'),
  tessa('Links. Nee, mijn links.', 'gehaast'),
  tammo('We zitten naast elkaar. We hebben hetzelfde links.', 'droog'),
  tessa('Heb je me gemist?', 'luchtig, maar ze meent het', { gap: 1.2 }),
  tammo('Er was zoveel strand, ik had weinig tijd.', 'plagend', { gap: 0.5 }),
  tessa('Dat is een ja.', 'tevreden', { gap: 0.2 }),
  tammo('Dat is een strand.', 'koppig, lachend', { gap: 0.1 }),
  tessa('Ik had je koffer niet gemist, hoor. Ik zeg het maar.', 'plagend', { gap: 1.5 }),
];
export const CRASH = [tessa('Sympathiek geparkeerd.', 'ijzig droog, na een botsing')];
export const RESUME = [
  tessa('Goed. Waar waren we.', 'pakt de draad weer op'),
  tammo('Waar was ik. O ja.', 'pakt de draad weer op'),
];
export const POSTER = [tammo('Jíj.', 'herkent iemand op een poster, verbluft')];
