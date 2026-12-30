// The story "Een zomer in Grunn" (#1399) in five acts plus Deel 4 "Nazomer"
// (docs/verhaal/nieuw, 00-OVERZICHT, 08-IMPLEMENTATIE and DEEL4): 30 missions
// (M01-M30), five travel beats (T1-T5), the opening (M00), two between-steps
// (A1-A2, the side activities of #845) and the epilogue (E).
// It is the only story (the first version was removed in #187); storyarc.js is
// what the rest of the game imports. Nothing here imports game code, only the
// cast tables of storyarc_basis.js to extend.
//
// Every step has `built: true`: the story runs to the end.
//
// Step fields
//   id       unique, stable (saved): 'M01'..'M30' for missions, 'T1'..'T5' for travel beats,
//            'A1'/'A2' for the between-steps (#845), 'E' for the epilogue
//   part     'kop' | 'romp' | 'staart'
//   kind     'mission' | 'activity'
//   player   'tammo' | 'anita': who the player controls in this step (story.js switches
//            at the start of the step; the other one is the companion). lead, done
//            and after lines come from the other one: you don't text yourself.
//   solo     (mission) the companion stays home: the player is on their own (H16)
//   why      what the step's character says to the other one when they take over
//            (story.js playHandover; voiced as that character)
//   title    shown in the pause menu and dev panel
//   mission  (mission) id of a def in missions.js (MISSION_IDS below)
//   reward   (mission) story payout; must equal the missions.js reward for built missions
//   minReward (mission) worst case payout (e.g. Berend's scratch fines), for the money timeline
//   goal     (activity) what completes it, see GOAL TYPES
//   cost     money the step needs (a purchase), for the money timeline and the voorschot
//   optional (activity) a recommended purchase: left out of the skip-everything money check
//   voorschot { from, text }: when the player is short of `cost`, this character tops it up once
//   lead     [who, text]: phone message when the step becomes the next one (who: 'T'/'A' or a name)
//   say      [who, text]: (activity) what the companion says out loud when the step starts
//   done     [who, text]: phone message when an activity is done (ties it back to the plot)
//   noSkip   (storyskip.js, 29-11) true: this step can never be skipped (the very last step of the story)
//   waive    what skipping a requirement step hands out (shops.js grantStoryItem) or 'night'
//   after    [[from, text], ...]: phone messages after the mission is passed (or skipped)
//   unlocks  story flag set after the step (e.g. 'jelle' adds Jelle to the phone contacts)
//   beat     [[from, text], ...]: (activity) story-critical phone messages, sent even when the
//            activity is made moot by starting the next mission early (its `done` line is not)
//   contact  [{ via, from, on, lines, ... }]: how people reach them, played by storycontact.js
//            (voiced, shown on the phone): via 'radio' (Radio Nachtstreek: "Bel Rikus" before a
//            mission, the rubrieken after it; `caller` is the caller's line on the radio card) |
//            'call' | 'voicemail' | 'live' | 'post' | 'card' | 'scene' (3D livestream);
//            from a SPEAKERS key; on 'after' (default: when the step is done) or 'lead' (with
//            the lead message); caller: caller ID instead of the name ('Onbekend nummer');
//            mood: portrait ('angry', 'smug', 'wet', 'greide', 'night'); title/sign (card),
//            handle/viewers (live), caption/likes (post). lines: [who, text, { tag, clue, card }]
//            with tag the TTS delivery, card a CHARACTERS key whose name card shows with the line;
//            a Frisian line's Dutch subtitle comes from subtitles.js FY (keyed by the text).
//   scene    { kicker, lines, cast, props }: (activity) a short cutscene where the step is done
//            (storyfun.js); lines [who, text, { tag, clue }], who 'T' | 'A' | a missionstory.js NPC key
//   dock     { kicker, lines }: (eikea goal) the scene at EIKEA's loading dock (storyeikea.js)
//   homeScene { big, clock, variant, lines }: (night/home/eikea goal) a short scene a moment after the player is up in
//            the flat (story.js updateHomeWait); clock: the hour it plays at; variant: 'mem' | 'brief' (cutscenes.js FLAT_VARIANTS); lines [who, text, { tag }]
//   meet     the same, played once when the player reaches the step's starting spot
//            (Rotor Roelf by his demo heli for a flight goal; Durk & Douwe at the court for padel)
//   loopbanen ['bus', 'hengelen']: the loopbanen (loopbaan.js VAKKEN) the story points at here (#431). This is
//            the moment a vak turns up in the story, not a lock: the player may start it earlier on their own
//            (from its own startplek or the Loopbaan menu), and the step then counts that loopbaan as done.
//            Never reorders the steps; scripts/loopbaanstart_test.mjs checks that every vak is named once.
//
// GOAL TYPES (story.js GOALS)
//   { type: 'shop', shop }            enter a shop of that type (shops.js SHOP_TYPES key)
//     + buy, what, have               buy one of the item ids `buy` there instead (storyshop.js; `what`
//                                     names it, `have`: walking in with that weapon also counts,
//                                     `prefer`: listed first in the shop)
//   { type: 'require', req, shop }    missions.js requirement met; route to the nearest `shop`
//                                     (an array routes to the nearest of several types)
//   { type: 'pigeon', spot, score }   poop score >= score in one flight (spot: pigeonspots.js id)
//   { type: 'sideJob', job }          one more round of that side job (sidejobs.js id, or an array: any of them)
//     + rounds                        this many finished rounds instead of one (storyarc_u40_h4h11h12.js: market stall, milk run, taxi ...)
//   { type: 'night' }                 wait at home until it's dark (with a homeScene: until that scene played)
//   { type: 'home' }                  go home and up to the flat: the step's homeScene plays there
//   { type: 'eikea' }                 drive to EIKEA, three boxes on the roof, bring them home, up to the flat (storyeikea.js)
//   { type: 'train' }                 one train trip (stationtravel.js), routed to the nearest station
//   { type: 'hideout', options }      one of HIDEOUTS, the player's pick: a train trip or walking up to
//                                     a spot; its scene and done text follow (storyfun.js)
//   { type: 'egg' }                   find one more hidden eierbal (achievementtracker), routed to the nearest
//   { type: 'padel' }                 play one padel match, won or lost (padel.js), routed to the nearest court
//   { type: 'kermis' }                one bumper-car ride on the Grote Markt (kermis.js), free, with Durk & Douwe in it
//   { type: 'flight', heli, pad }     meet Rotor Roelf at his demo heli, parked at `heli` on helipad `pad`
//                                     (storyfun.js); walking up (his `meet` scene) completes it, the flight is H15
//   { type: 'carbid', lift }          one round of carbid schieten at boer Roelf's (carbid.js); lift [from, text]: far out
//                                     and without a car, your own Escapade is dropped off for free with that text
//
// Fields added by this story:
//   goal { type: 'opening' }   (M00) the opening scenes of the script (storytext.js) play once
//   def                        id of the missions.js def; null for a step without a def yet
//   scenes                     the script.json scene ids that belong to the step (documentation, checked by scripts/storydata_test.mjs)
//   mootAfter                  (added activity) the step after which an OLD save counts the activity as passed: its successor in the story
//                              before the chapter line (28-11), where the arc order was different. Without it a later mission that moved
//                              behind the activity (M02, M04, M06, M07, M08) would close an activity the old save still had ahead of it.
//                              storyarc.js stepDone counts a passed step from `mootAfter` onwards; scripts/storymigratie_eerste_uur_test.mjs
//   passedFrom                 (between-step, BETWEEN_STEPS) a v:1 save counts it as passed once its next step is this one or later (storyarc.js passedBetweenSteps)
//   mootBoth                   (moved step) ids that together prove an old save was past it, when one of them now stands in front of it (N6: T2 done and M10 passed)
//   mootNot                    ids that do not count for mootAfter: steps that stand behind the moved step now but stood in front of it in the old order (OUD_VOOR below)
//                              `lateMove: true` (N12, H10): a step that jumped far ahead in the arc is no evidence for the steps it jumped over; storyarc.js stepDone skips it
//   silent                     phone texts of the step are never read aloud
// MISSION_IDS only ever grows at the end (storyarc.js): the appended defs are
// NEW_MISSION_IDS below, in the order they were added.
import { SPEAKERS as OUD_SPEAKERS, CHARACTERS as OUD_CHARACTERS } from './storyarc_basis.js';
import { FLAT_AT } from './flat_location.js';
import { h4Steps, h11Steps, h12Steps } from './storyarc_u40_h4h11h12.js';
import { u40Steps } from './u40_kennismaking_data.js';
import { diepteBeginSteps } from './first_days_data.js';
import { diepteBlokken } from './storyarc_depth_h5h6h12.js';

// ids appended to MISSION_IDS (indices live in saves: append only, never reorder)
export const NEW_MISSION_IDS = ['loket', 'bakkiestunt', 'containers', 'dijk', 'graan', 'bruggen', 'wiebelwerk', 'stoom', 'beleg', 'luik', 'colonne', 'eieren', 'wierde', 'inpakken', 'wisselwoning', 'terug', 'proefbeleg'];

// The new cast (storytext.js maps the script's speakers to these keys).
export const SPEAKERS = {
  ...OUD_SPEAKERS,
  geesje: 'Geesje', lammert: 'Lammert', roelfien: 'Roelfien', wubbo: 'Edzo', tinus: 'Tinus',
  bewaarder: 'Mevrouw Hoving', loketbediende: 'Loketbediende', accountmanager: 'Accountmanager', jurylid: 'Jurylid',
  buschauffeur: 'Buschauffeur', kustwachter: 'Kustwachter', kermisexploitant: 'Kermisexploitant', deurwaarder: 'Deurwaarder',
  student: 'Student', boer: 'Boer', kind: 'Kind in het publiek',
  // vervoer (28-11, #1375)
  dries: 'Dries', annemarie: 'Annemarie', wassink: 'Mevrouw Wassink', jochem: 'Jochem Luiken',
  // lucht (28-11, #1377)
  gerlof: 'Gerlof Hamminga',
  // water (28-11, #1376): de schipper die wegvalt, de gids-student, de binnenvaartmentor, de sluiswachter en de loods (alleen een stem)
  wiebe: 'Wiebe Hazenberg', noor: 'Noor', schipperlammert: 'Schipper Lammert', dina: 'Dina', loods: 'De loods',
  willemien: 'Willemien', buurvrouw: 'Buurvrouw',
  // Westerkwartier en Gorecht (14-12, #1384): de voorzitter van de heemkundekring, de pannenkoekenschipper en de dorpsdichter
  jikke: 'Jikke Mulderij', hielke: 'Hielke Wijbenga', hennie: 'Hennie Zwiers',
  // zijbogen per gebied (19-12, #1381 #1382): de jutter, de donkerteller, de rijdende winkel en de aardappelteler
  aukje: 'Aukje Dijkema', okke: 'Okke Bakker', reinder: 'Reinder Smeenge', annechien: 'Annechien Lanting',
  // vervolg (19-12, #1384) en de stad (19-12, #1383): de Voortuinencommissie van Haren, de Zomerprins van Grijpskerk, de Straatkrant en de beiaardier
  wietske: 'Wietske Doornbos', gosse: 'Gosse Hoiting', ria: 'Ria Mollema', sieger: 'Sieger Huizinga',
  // verhaaldiepte H5, H6, H12 (29-11): de fietsagent
  joost: 'Joost Ensing',
  // Waddenkust en Lauwersmeer (29-11, #1381): de pontbaas, de visafslager, de reddingsvrijwilliger, de wadgids en de dijkgraaf
  hettie: 'Hettie', bram: 'Bram', menno: 'Menno', sipke: 'Sipke', egbert: 'Egbert',
  boer_hindrik: 'Oom Hindrik', tante_aaltje: 'Tante Aaltje', notaris: 'De notaris', // de laatste drie: hoeve Zeldenrust (#1373)
  // Hogeland en Veenkoloniën (29-11, #1382): negen bijfiguren van het gebied
  // verdieping stad en lucht (29-11): de wijkagent en zijn collega
  tjeerd: 'Wijkagent Bolhuis',
  ypie: 'Ypie Boekema', foppe: 'Boer Foppe', eelko: 'Eelko', mintje: 'Mintje', marten: 'Marten', harmke: 'Harmke', jantina: 'Jantina', jurrien: 'Jurrien', gea: 'Gea',
  // 40-uurbrief (29-11, H12): de bewaker van het museum (een functie, geen naam)
  bewaker: 'De bewaker',
  // inspiratiepakket (21-11)
  veldkamp: 'Meneer Veldkamp', anneke: 'Anneke', lieke: 'Lieke', daan: 'Daan', stien: 'Stien',
  // hoofdstuklijn 28-11 (H2 en H3)
  sander: 'Sander Poelman', hilda: 'Hoofdagent Wolthuis', hayo: 'Hayo Prins',
  // de stad als derde hoofdpersoon (gebied stad, #1383): visboer, fietsenmaker, borrelcommissie, conciërge, buurvrouw met het vergrootglas
  koos: 'Koos Zijlema', hidde: 'Hidde Stelling', floris: 'Floris Veltman', boelens: 'Mevrouw Venema', wiersma: 'Mevrouw Sikkema', siebe: 'Siebe Lubbers', wobbe: 'Wobbe Reitsma',
  // voetbal (28-11, #1374): de invalbeurt en de rangmomenten; de speler speelt Eppo via de NPC-sleutel 'trainer' (missionstory.js)
  albert: 'Albert Teuben', eppo: 'Eppo Rozema', hilbrand: 'Hilbrand', devries: 'Mevrouw De Vries-Jansen', jaap: 'Jaap Roorda',
};
// Boer Roelf and Hilje are gone in this story
delete SPEAKERS.roelf;
delete SPEAKERS.hilje;

// Old steps that do not exist in this story: a loader may drop them without complaint.
export const RETIRED_STEPS = ['r-avond', 's-boot', 's-proefvlucht', 's-carbid', 's-padel', 'k-fiets', 'H7', 'H9', 'H13', 'H3'];

// Old step ids (banterlines.js needs/until, cheatlist, ...) -> the step of this arc that stands for them.
export const STEP_ALIAS = {
  H1: 'M01', H2: 'M02', H3: 'M01', H4: 'M04', H5: 'M05', H6: 'M06', H7: 'M09', H8: 'M07', H9: 'M14', H10: 'M24', H11: 'M16',
  H12: 'M08', H13: 'M11', H14: 'M11', H15: 'M12', H16: 'M21', H17: 'M25', H18: 'M26',
  'k-eikea': 'M01', 'k-fiets': 'M04', 'k-kraakspullen': 'M06', 'k-nacht': 'M06', 'r-trein': 'T1', 'r-tuning': 'M22', 'r-kermis': 'M16',
};

const keep = (k, o) => ({ ...OUD_CHARACTERS[k], ...o });
export const CHARACTERS = {
  anita: keep('anita', { step: 'M00', bio: 'Snel, ad rem en de baas van het duo. Boerendochter van een erf bij Siddeburen, voor haar studie naar Stad gekomen. Tekent soms een wagen met een luik op een bierviltje en zegt dan dat het een tekening is. Regelt alles zelf. Ook de flat in Paddepoel, met Tammo als huisgenoot.' }),
  tammo: keep('tammo', { step: 'M00', bio: 'Stadjer uit het Oosterpark, droog, met een rode Fjord Escapade die nauwelijks rijdt. Net afgestudeerd en al sinds de studie verliefd op zijn beste vriendin, en sinds de verhuisdag van 14 augustus haar huisgenoot in Paddepoel. Hij zegt het nooit.' }),
  rikus: keep('rikus', { step: 'M00' }),
  berend: keep('berend', { step: 'M01' }),
  jelmer: keep('jelmer', { step: 'M01' }),
  torenwachter: keep('torenwachter', { step: 'M01' }),
  durk: keep('durk', { step: 'M02' }),
  sjabbe: keep('sjabbe', { step: 'M02' }),
  bert: keep('bert', { step: 'M04' }),
  sjoerd: keep('sjoerd', { step: 'M05', card: 'Kiezelcommissie. Wind tegen, beide kanten op.', bio: 'Van de Kiezelcommissie. Zijn neef werkt \'s nachts in het museum.' }),
  henk: keep('henk', { step: 'M06' }),
  jelle: keep('jelle', { step: 'M03', card: 'Snackkoning. Fries. Wint met regels, vergunningen en trucs.' }),
  bewaarder: { name: 'Mevrouw Hoving', card: 'Bewaarder van de Gouden Eierbal. Zit de jury voor.', step: 'M03', bio: 'Klein, oud en formeel, met een hoed en een gouden speldje. Bewaarder van de Gouden Eierbal sinds 1998 en bij traditie voorzitter van de jury.', quote: 'Wie de bal bewaart, tekent de uitslag.' },
  trijntje: keep('trijntje', { step: 'M08' }),
  mem: keep('mem', { step: 'M07', bio: 'Eenennegentig, uit Ljouwert. Appt Tessa stiekem en noemt haar famke. Wat ze wil, laat ze nog niet weten.' }),
  klaas: keep('klaas', { step: 'M11', bio: 'Oude schipper met een rubberboot en een skûtsje die even van niemand zijn.' }),
  dijkstra: keep('dijkstra', { step: 'M11' }),
  geesje: { name: 'Geesje', card: 'Kosteres. Eieren zijn haar vak.', step: 'M09', bio: 'Vierentachtig, kosteres in Warffum, kent Oma Trijntje van de kerk. Haar eieren zijn bijna heilig.', quote: 'Dat is een kerkelijk wonder.' },
  lammert: { name: 'Lammert', card: 'Havenmeester. Zijn vader danste in 1953 met Oma.', step: 'M13', bio: 'Havenmeester in Eemshaven en Delfzijl, kort en ironisch.', quote: 'De kraan piept. De bewaker kijkt bij het tweede piepje omhoog.' },
  roelfien: { name: 'Roelfien', card: 'Graanboerin. Vliegt laag.', step: 'M15', bio: 'Graanboerin en vlieger in het Oldambt, Oma\'s oudste klant. Vrolijk en praktisch.', quote: 'Vlieg laag, houd de molen rechts en trek de neus pas omhoog na de kermis.' },
  wubbo: { name: 'Edzo', card: 'Brugwachter. Elf bruggen, één ritme.', step: 'M17', bio: 'Brugwachter in Veendam. Rustig, praktisch, en gek op de fanfare.', quote: 'Mis je de maat, dan wacht je.' },
  willemien: { name: 'Willemien', card: 'Familie van Oma Trijntje. Woont in een huis dat blijft staan.', step: 'M27', bio: 'Oma Trijntjes familie in Loppersum. Nuchter, droog, niet heldhaftig en niet boos: ze wacht, ze pakt in en ze komt terug.', quote: 'Het is een huis. Het moet alleen even blijven staan.' },
  veldkamp: { name: 'Meneer Veldkamp', card: 'Buurman op elf negen. Zijn duiven kiezen zelf.', step: 'M00', bio: 'Oude buurman in Paddepoel met een duiventil op de galerij. Zegt weinig en ziet veel. Zijn duiven vliegen naar Tammo toe en niet naar hem; hij vraagt er nooit naar.', quote: 'Mijn duiven doen dat bij niemand.' },
  daan: { name: 'Daan', card: 'Kermiszanger. Heeft een lied over alles.', step: 'M15', bio: 'Zanger en barman op de kermis in Winschoten, charmant en een tikje te zeker van zichzelf. Zijn glimmende jasje houdt niet van duiven.', quote: 'Eén couplet. Over een meisje met een spandoek.' },
  stien: { name: 'Stien', card: 'Frituurhoudster onder brug elf. Veertig jaar vet.', step: 'M17', bio: 'Zeventig, staat al veertig jaar met haar frituurwagen onder brug elf in Veendam. Kortaf, warm, en leert Tessa het vak.', quote: 'Eerst het vet warm, dan de mensen.' },
  anneke: { name: 'Anneke', card: 'Tessa\'s moeder. Kippen sinds 1987, koffie op het erf.', step: 'J3', bio: 'Tessa\'s moeder, van het platteland, praktisch en direct. Zij en haar man hebben kippen sinds 1987 op een erf bij Siddeburen; ze zet koffie voor Tammo en komt later onaangekondigd langs met een mand eieren.', quote: 'Jij belt nooit. Dan komen wij.' },
  lieke: { name: 'Lieke', card: 'Tessa\'s nichtje, tien. Ziet alles.', step: 'M25', bio: 'Tien jaar, in een gele regenjas, Tessa\'s nichtje. Ze heeft het al lang door en zegt het hardop.', quote: 'Jullie zijn al samen.' },
  hettie: { name: 'Hettie', card: 'Pontbaas in Lauwersoog. Behandelt iedereen als stamgast.', step: 'h9-pont', bio: 'Pontbaas bij de veersteiger van Lauwersoog, met een fluitje. Telt alles wat aan boord gaat en laat het water bepalen wanneer de boot vaart.', quote: 'Het water komt weer. Het komt altijd weer.' },
  bram: { name: 'Bram', card: 'Afslager in Zoutkamp. Praat alleen in bedragen.', step: 'h9-afslag', bio: 'Afslager aan de kade in Zoutkamp. Zegt alleen bedragen en laat daarmee precies weten wat hij bedoelt.', quote: 'Eén vijftig.' },
  menno: { name: 'Menno', card: 'Reddingsvrijwilliger. Kent elke boei bij naam.', step: 'h9-reddingspost', bio: 'Vrijwilliger van de reddingspost aan het Lauwersmeer. Kent elke boei bij naam en telt de meeuwen voor de heli landt.', quote: 'Dan mis ik hem. Een jaar lang.' },
  sipke: { name: 'Sipke', card: 'Wadgids in Pieterburen. Zegt altijd: volgens mij.', step: 'h9-wadgids', bio: 'Wadgids in Pieterburen met een kompas en laarzen tot zijn knieën. Zegt bij elke zin "volgens mij" en heeft altijd gelijk.', quote: 'Volgens mij wel.' },
  egbert: { name: 'Egbert', card: 'Dijkgraaf in Uithuizen. Vertelt alles aan zijn schaap.', step: 'h9-dijkgraaf', bio: 'Dijkgraaf aan de zeedijk bij Uithuizen. Zijn adviseur is het schaap Truus; als zij niks zegt, ligt de dijk goed.', quote: 'Als ze iets zegt, moet ik schrikken.' },
  jikke: { name: 'Jikke Mulderij', card: 'Heemkundekring Leek en Nuis. Meet de rotonde elke dag.', step: 'h7-rotonde', bio: 'Voorzitter van de heemkundekring van Leek en Nuis. Meet elke dag een rotonde waar twee dorpen al veertig jaar over ruziën, en geniet daar stiekem van.', quote: 'De meter weet het niet.' },
  hielke: { name: 'Hielke Wijbenga', card: 'Schipper en bakker. Zijn schip vaart nooit.', step: 'h7-pannenkoekenschip', bio: 'Schipper en pannenkoekenbakker aan het Leekstermeer. Zijn schip ligt vast aan de kade, want het meer is te mooi om te veranderen. Niks bestaat niet op zijn menu.', quote: 'Een schip dat blijft liggen, kan nooit stranden.' },
  hennie: { name: 'Hennie Zwiers', card: 'Dorpsdichter van Niekerk. Eén onderwerp: de houtwal.', step: 'h7-houtwal', bio: 'Dorpsdichter van Niekerk. Schrijft al jaren over één houtwal, drinkt thee uit de dop van zijn thermosfles en laat een merel zijn redacteur zijn.', quote: 'De merel schrapt de tweede regel, altijd.' },
  aukje: { name: 'Aukje Dijkema', card: 'Jutter in Noordpolderzijl. Alles krijgt een nummer.', step: 'h9g-jutter', bio: 'Jutter in het kleinste haventje van het land. Wat de zee terugbrengt, krijgt een nummer in haar boek en gaat terug naar wie het kwijt is. Het tij heeft geen kast.', quote: 'Alles komt terug.' },
  okke: { name: 'Okke Bakker', card: 'Telt het donker aan het Lauwersmeer.', step: 'h9g-donker', bio: 'Telt elke nacht het donker aan de oever van het Lauwersmeer, aan de hand van de sterren die hij ziet. Vraagt lampen beleefd of ze uit willen.', quote: 'Het donker slaapt nog.' },
  reinder: { name: 'Reinder Smeenge', card: 'Rijdende winkel De Rollende Toonbank.', step: 'h7g-winkel', bio: 'Rijdt elke week dezelfde ronde over het Hogeland met een winkel op wielen. Verkoopt alles wat je vergeten bent, en het weer van morgen gratis.', quote: 'Achteraan, alstublieft.' },
  annechien: { name: 'Annechien Lanting', card: 'Aardappelteler in Wildervank. Elk ras een naam.', step: 'h7g-pieper', bio: 'Kweekt nieuwe aardappels langs de vaart in Wildervank en geeft elk ras een naam die honderd jaar mee moet. In de Veenkoloniën is alles recht, behalve de namen.', quote: 'Alleen de namen mogen krom.' },
  wietske: { name: 'Wietske Doornbos', card: 'Voortuinencommissie Haren. Keurt als een stad.', step: 'h7w-voortuin', bio: 'Voorzitter van de Voortuinencommissie van Haren, met zonnehoed, klembord en gouden pen. Geeft de heg van haar eigen man al tientallen jaren een negen, zodat hij nooit stopt met knippen.', quote: 'Dan is hij af.' },
  gosse: { name: 'Gosse Hoiting', card: 'Zomerprins van Grijpskerk. Alleen in augustus.', step: 'h7w-carnaval', bio: 'Boekhouder in Grijpskerk en in augustus Prins Gosse de Eerste van het zomercarnaval, in een rode cape met zonnebril. Vindt feest vieren als het licht is logischer.', quote: 'Tot de zon ondergaat.' },
  ria: { name: 'Ria Mollema', card: 'Maakt de Straatkrant. Oplage 36.', step: 'h10s-straatkrant', bio: 'Maakt al dertig jaar met de hand de Straatkrant van haar straat in de Oosterparkwijk: hoofdredacteur en verslaggever, ook zelf de bezorger. Schrijft alles eerst met potlood.', quote: 'Wat eerst met potlood staat, wordt later inkt.' },
  sieger: { name: 'Sieger Huizinga', card: 'Beiaardier van de Martinitoren. Verzoekjes via een emmer.', step: 'h10s-beiaard', bio: 'Beiaardier van de Martinitoren. Neemt verzoekjes aan via een emmertje aan een touw en speelt twee briefjes zo achter elkaar dat niemand hoort waar het ene ophoudt.', quote: 'Dat blijft tussen de emmer en mij.' },
  tinus: { name: 'Tinus', card: 'Trekkertrekker. De modder pakt eerst je auto.', step: 'T4', bio: 'Trekkertrekker en re-enactor uit het Westerkwartier. Joviaal, met een schuur en een trekker.', quote: 'De modder pakt eerst je auto. Je plannen komen daarna.' },
};

// Parts: the ids kop/romp/staart stay (saves, kalender); zuid and ontzet are new.
// recap: [place, text, na]. The recap plays at the first step of the part, but since the chapter line (28-11) the parts interleave:
// a line only plays once step `na` (the step where that event happens) is done, so "Eerder in GDE" never runs ahead of the story
// (#1472). storyrecap.js recapLinesFor filters; scripts/recap_spoiler_test.mjs checks every `na` against the order of STEPS.
// title/name/date as the first version's PARTS had them; `card` is the "volgt" card where the built story stops.
export const PARTS = {
  kop: { title: 'Akte 1: Moi, Grunn', name: 'Moi, Grunn', date: '14 augustus', open: true, end: 'Einde van akte 1',
    card: [['Tessa', 'Dat was akte 1.'], ['Tammo', 'Er komt meer.'], ['Meneer Veldkamp', 'Er zat vanavond een duif op de reling van elf negen. Hij keek omhoog. Ik heb het hok open gelaten.']] },
  romp: { title: 'Akte 2: Het Noorden is groot', name: 'Het Noorden is groot', date: '18 augustus', open: true, end: 'Einde van akte 2', textOnly: true,
    recap: [
      ['studio', 'Er is iets gestolen dat niemand ooit zag, maar dat iedereen mist.', 'M06'],
      ['Groninger Museum', 'De vitrine was leeg. Op het kussen: "Tige tank! – J."', 'M06'],
      ['Grote Markt', 'Eerder in GDE. Een Fries in een blauw colbert wilde het bakkie van Berend kopen. Contant, uit een klomp.', 'M01'],
      ['Noorderhaven', 'Oma Trijntje vertelde over 1953 en de Snackprijs: vijf ingrediënten van vijf vrienden.', 'N8'],
    ],
    card: [['Tessa', 'Dat was akte 2. De Eemshaven is van Jelle, zegt hij.'], ['Tammo', 'Akte 3 volgt: aan de Eems.'], ['Oma Trijntje', 'Eet je krentjebrij, jong. Ook in akte drie.']] },
  staart: { title: 'Akte 3: Aan de Eems', name: 'Aan de Eems', date: '21 augustus', open: true, end: 'Akte 3 volgt', textOnly: true,
    recap: [
      ['Hogeland', 'Eerder in GDE. Geesjes eieren kwamen heel aan, en op de wierde reed een trekker-limo.', 'M10'],
      ['Noorderhaven', 'Oma Trijntje bakt het recept van 1953 na, met vijf ingrediënten en vijf vrienden: vet, eieren, zout, meel en mosterd.', 'M08'],
      ['Hogeland', 'De eieren en het zout zijn gered.', 'h11y-zout'],
      ['studio', 'Mem appt Tessa in het geheim.', 'h11-mem'],
      ['Bourtange', 'Jelle heeft de bal in een koffer.', 'M20'],
      ['Eemshaven', 'Aan de Eems. Jelle vliegt met zijn koopboek in een ballon, en zijn voorraad vaart weg met een schip.', 'M13'],
    ],
    card: [['Tessa', 'Akte 3 volgt.'], ['Tammo', 'Aan de Eems.'], ['Roelfien', 'Vlieg laag en houd de molen rechts. De rest komt vanzelf.']] },
  zuid: { title: 'Akte 4: Zuidwaarts', name: 'Zuidwaarts', date: '24 augustus', open: true, end: 'Einde van akte 4', textOnly: true,
    recap: [
      ['Oldambt', 'Eerder in GDE. Jelle probeert de jury, de haven en het graan te regelen met papier en trucs.', 'M16'],
      ['Kermis', 'Een dijk, bijna een kus, en daarna zei niemand er iets over.', 'M16'],
      ['Veenkoloniën', 'Zuidwaarts. Elf bruggen, een logboek en een trein die stilstaat.', 'M19'],
    ],
    card: [['Tessa', 'Dat was akte 4.'], ['Tammo', 'Daarna komt de schuur.'], ['Meneer Veldkamp', 'Drie duiven zitten al dagen op de reling. Ze wachten op iemand. Ik weet op wie.']] },
  // the finale card: the epilogue (E1, vrijdag 11 september) and Rikus in the studio (E2, E3); the text of the script, kept in sync by scripts/akte5_test.mjs
  ontzet: { title: 'Akte 5: Ontzet', name: 'Ontzet', date: '26 augustus', open: true, end: 'Einde', finale: true, textOnly: true,
    recap: [
      ['Bourtange', 'Het Beleg. De bal ging naar de oma van Jelle, en de Escapade naar Jelle.', 'M20'],
      ['Zuidhorn', 'De Escapade is terug en de bal is weg. De vrienden van Oma twijfelen.', 'M21'],
      ['Overmorgen', 'Het Ontzet. Om drie uur laat Jelle zich bij de notaris inschrijven als nieuwe bewaarder: dan tekent hij zelf de uitslag.', 'M25'],
    ],
    card: [
      ['Rikus', 'Het ruikt naar suiker. Dat komt uit Hoogkerk. De zomer is nog lang niet op.'],
      ['Tessa', 'Het is tweeëntwintig graden.'],
      ['Tammo', 'Het is Grunn.'],
      ['Tessa', 'Spijt van de zomer?'],
      ['Tammo', 'Nee. Van de volgende ook niet. Alvast.'],
      ['Tessa', 'Berend heeft de foto laten inlijsten.'],
      ['Tammo', 'Op de achterkant staat: straks. Met een vinkje.'],
      ['Tessa', 'De duiven staan weer in de rij.'],
      ['Tammo', 'Ik heb niks gezegd.'],
      ['Rikus', 'Moi. Nachtstreek, het laatste kwartier.'],
      ['Rikus', 'De Gouden Eierbal staat weer in het museum, met een alarm dat het doet en met twee namen op het bordje.'],
      ['Rikus', 'Bij de Vismarkt staat een blauwe frietwagen op een rode Escapade. De rij loopt tot de Korenbeurs.'],
      ['Rikus', "In Paddepoel, op de elfde verdieping, brandt 's avonds nog maar in één slaapkamer licht. Ik zeg niks."],
      ['Tessa', 'Hij zegt niks.'],
      ['Tammo', 'Dat zegt hij heel hard.'],
      ['Rikus', 'Berend stuurde een brief: hij wil volgend jaar weer de bisschop zijn. Omdat hij zo goed kan verliezen.'],
      ['Rikus', 'Jelle gaf alles terug, helemaal vrijwillig. Hij zei dat hij het gezellig vond.'],
      ['Rikus', 'Vanochtend kocht hij een frituurpan. Eén. Hij noemt het een begin.'],
      ['Tessa', 'Hij koopt door.'],
      ['Tammo', 'Wij bakken door.'],
      ['Rikus', 'Mevrouw Hoving stapt na bijna vier weken volpension in Wildervank uit de trein.'],
      ['Rikus', 'De Krolbrug staat nu open. Niemand weet waarom. Dat is verdacht.'],
      ['Rikus', 'De politie sloot de zaak van de twee Stadjers in het zwart. Op de camerabeelden is vooral bewaker twee te zien, met een koekje.'],
      ['Rikus', 'Sander Poelman wacht nog op veertig eierballen. Hij noemt het een pre-order. Tessa noemt het: bovenaan de lijst.'],
      ['Rikus', 'De loketbediende van Loket B stond vooraan. Ze zei dat Tessa haar bij haar naam had gegroet. Dat doet niemand.'],
      ['Rikus', 'Een oude vrouw met een rollator kreeg de eerste eierbal. Tammo had op het perron op haar gewacht.'],
      ['Rikus', 'De jongeman van het bankje stond er ook. Hij deelde zijn snack met een duif.'],
      ['Rikus', 'Durk en Douwe werken nu voor Jelles oma. Ze sturen een kaartje.'],
      ['Rikus', 'Het jurylid met het contract eet nog steeds gratis eierballen. In Ljouwert.'],
      ['Rikus', 'En ik heb de tweede friet. Hij heeft betaald, zegt hij. Hij heeft niet betaald.'],
      ['Rikus', 'Dit is voor twee Stadjers. Ze zeggen nooit wat. Vandaag wel. Moi.'],
    ] },
  // Deel 4 (docs/verhaal/nieuw/DEEL4.md): a short continuation after the finale (`after`): it starts once the finale card
  // of that part has played (storyarc.js nextStoryStep) and does not hold back the credits (story.js getEnding)
  nazomer: { title: 'Deel 4: Nazomer', name: 'Nazomer', date: '14 september', open: true, after: 'ontzet', end: 'Einde van Deel 4', big: 'Einde van Deel 4', textOnly: true,
    recap: [
      ['Grote Markt', 'Eerder in GDE. Het Ontzet is gewonnen. De snackwagen staat op de Vismarkt en de rij loopt tot de Korenbeurs.', 'M26'],
      ['Groninger Museum', 'De Gouden Eierbal staat weer in het museum, met een alarm dat het doet en twee namen op het bordje.', 'M26'],
      ['Paddepoel', "Op de elfde verdieping brandt 's avonds nog maar in één slaapkamer licht.", 'F5'],
    ],
    card: [
      ['Rikus', 'Moi. Nachtstreek, nazomer. In Loppersum brandt licht in de gang. Ik zeg niks.'],
      ['Rikus', 'In Bourtange won een bisschop van karton. Hij zegt dat het verkeerd voelde. Volgend jaar verliest hij weer.'],
      ['Rikus', 'De snackwagen staat op de Vismarkt. De rij loopt tot de Korenbeurs. Elke zomer rijdt hij één ronde.'],
      ['Rikus', 'Jelle bestelde een eierbal, voor zijn oma. Hij betaalde contant. Uit een klomp, vermoed ik.'],
      ['Tessa', 'Dat was Deel 4.'],
      ['Tammo', 'Nu de rest van de wereld.'],
    ] },
};

// The between-steps of #845, in step order. They were added to the story after the first save format (v:1), so a
// v:1 save does not know them: storyarc.js passedBetweenSteps closes the ones that save had already passed.
export const BETWEEN_STEPS = ['A1', 'A2', 'V1', 'V2', 'V3'];

// Overgangsscènes (#1125, storybridge.js): een korte scène van Tammo en Tessa (soms Rikus, Mem of Jelle) tussen twee
// missies, op een rustig moment gespeeld zodra de stap `after` af is. De regels staan als scène `scene` (kind 'bridge')
// in script.json; `via` zegt waar het speelt ('car', 'flat' of 'phone'). Elke scène is overslaanbaar en nooit nodig om
// door te kunnen. Nooit twee scènes na twee opeenvolgende missies (scripts/storybridge_test.mjs).
export const BRIDGES = [
  { id: 'O1', after: 'M01', via: 'flat', scene: 'O1' },   // het kaartje van de eerste studieweek, de luiken van de wagen; kondigt Beppe aan (H1: na M01, voor de soep van N3)
  { id: 'O2', after: 'M05', via: 'phone', scene: 'O2' },  // Rikus belt Tammo: de jeugdvriend, "sinds de Kiezelweek" (H3: M05 komt nu voor M04)
  { id: 'O3', after: 'M06', via: 'car', scene: 'O3' },    // na de kraak: eerlijk winnen, Oma's 1953
  { id: 'O4', after: 'M08', via: 'car', scene: 'O4' },    // Mem belt Tessa (1): de jas
  { id: 'O5', after: 'M10', via: 'phone', scene: 'O5' },  // Mem belt Tessa (2): "Straks"
  { id: 'O6', after: 'M13', via: 'phone', scene: 'O6' },  // Jelle biedt op Oma's recept (de wagen bestaat dan nog niet)
  { id: 'O7', after: 'M16', via: 'car', scene: 'O7' },    // "Over zaterdag"
  { id: 'O8', after: 'M18', via: 'phone', scene: 'O8' },  // Rikus: de politie zoekt twee Stadjers; bewaar het logboek
  { id: 'O9', after: 'M21', via: 'phone', scene: 'O9' },  // apart: "Ik heb de auto"
  { id: 'O10', after: 'M24', via: 'flat', scene: 'O10' }, // Jelles rekening voor de colonne
  { id: 'O11', after: 'M28', via: 'phone', scene: 'O11' }, // Jelle bestelt een eierbal voor zijn oma
  // wat nu: de wagen groeit, de wereld staat open; het kaartje van O1 hangt nog op de koelkast (de regie van O12, voor
  // iedereen hetzelfde: geen keuzes, eigenaar 10-12)
  { id: 'O12', after: 'M30', via: 'flat', scene: 'O12' },
];

// steps that stood in front of the H4 to H6 block in the old order but stand behind it once their chapters (H11, H12) are built: they say nothing about an old save passing the block (storyarc.js stepDone, mootNot)
const OUD_VOOR = ['M04', 'M06', 'M07', 'M08'];
const M = (id, part, title, def, o = {}) => ({ id, part, kind: 'mission', mission: def, title, built: false, silent: true, ...o });
const A = (id, part, title, goal, o = {}) => ({ id, part, kind: 'activity', title, goal, built: false, silent: true, ...o });
const H12 = h12Steps(A);
const DB = diepteBeginSteps(A, OUD_VOOR); // verhaaldiepte H1, H2 en H4 (29-11, first_days_data.js)

export const STEPS = [
  // --- Akte 1: Moi, Grunn (Stad, vr 14 - ma 17 augustus) ---------------------------------
  A('M00', 'kop', 'Opening: verhuisdag', { type: 'opening' }, { built: true, scenes: ['C00.1', 'C00.2', 'C00.3'] }),
  ...DB.h1Flat, // verhaaldiepte (29-11): de kale flat (first_days_data.js); 1-12: vóór de Vismarkt, de speler staat na de opening al bij de flat (anders 2 km heen en weer)
  // chapter line 28-11 (#1368 H1): the first walk, a joke of seconds: the radio spot of Us Mem Snacks and the sign "Vrije standplaats" on the Vismarkt (no goal in the story, a short walk with a scene)
  A('h1-vismarkt', 'kop', 'Langs de Vismarkt', { type: 'reis', to: 'de Vismarkt', at: [53.21743, 6.56552], r: 200, scene: 'h1-vismarkt' }, { built: true, added: true, scenes: ['h1-vismarkt'], lead: ['A', 'Eerst een bakkie lenen, voor het geld. Loop met me mee over de Vismarkt, dat is de weg naar het Martinikerkhof.'] }),
  M('M01', 'kop', 'Nul krassen, vijftienhonderd punten', 'bakkiestunt', { built: true, reward: 200, minReward: 50,
    story: { intro: ['M01.1', 'M01.2'], outro: ['M01.6'], replay: ['M01.7'] },
    scenes: ['M01.1', 'M01.2', 'M01.3', 'M01.4', 'M01.5', 'M01.6', 'M01.7'],
    lead: ['A', 'Honderdvijftig euro verdienen: Berend wacht bij het Martinikerkhof met zijn bakkie. Nul krassen, hè.'] }),
  // #1368 (19-12): de eerste verkenning buiten de stad valt in het eerste uur: soep bij Beppe aan de westrand en de polder rond haar huis komen direct na M01 (ca. 41 tot 63 minuten), vóór de tweede ronde van het bakkie en Sjabbe
  A('N3', 'kop', 'Soep bij Beppe', { type: 'reis', to: "Beppe's huis", at: [53.24027, 6.49470], r: 350, scene: 'N3' }, { built: true, mootAfter: 'N4', scenes: ['N3'], lead: ['T', 'Mijn Friese oma Beppe belde: of Tessa meekomt voor soep. Naar haar huis aan de westrand van de stad. Eerst eten, dan praten.'] }),
  ...DB.h1Verken, // de polder rond Beppe verkennen
  ...DB.h1Bakkie, // de tweede ronde van het bakkie: Berend en twee verhuisrondes
  A('N1', 'kop', 'Een bijbaan voor Sjabbe', { type: 'reis', to: 'de Herestraat', at: [53.21584, 6.56827], r: 250, scene: 'N1' }, { built: true, mootAfter: 'N4', scenes: ['N1'], lead: ['A', 'Sjabbe heeft een bijbaan: een kopieermachine de trap op. Dertig euro, en ik vraag niks. De Herestraat, deze middag.'] }),
  ...DB.h1Kopieer, // Sjabbes drie bezorgrondes
  // W1 (#1124): het frietmoment om half drie dat de opening mist
  A('W1', 'kop', 'Half drie', { type: 'home' }, { built: true, added: true, mootAfter: 'M03', scenes: ['W1'], lead: ['A', "Het ruikt naar olie in de flat, midden in de nacht. Even naar huis: ik wil je iets laten proeven."], homeScene: { id: 'W1', big: 'Half drie', clock: 2.5, variant: 'friet' } }),
  A('N2', 'kop', 'Een duif op de gang', { type: 'home' }, { built: true, mootAfter: 'N4', scenes: ['N2'], lead: ['T', 'Er zit een duif op de deurmat en een oude man op de gang. Terug naar de flat, even kijken.'], homeScene: { id: 'N2', big: 'Een duif op de gang', clock: 18.5, variant: 'duif' } }),
  // chapter line 28-11 (#1369 H2): the rival from the street and the officer who measures; both new steps, silent until the next recording round (docs/verhaal/TTS-NIEUW-28-11.md)
  A('h2-scooters', 'kop', 'Scooters op de stoep', { type: 'reis', to: 'de flat in Paddepoel', at: FLAT_AT, r: 250, scene: 'h2-scooters' }, { built: true, added: true, mootAfter: 'N4', scenes: ['h2-scooters'], lead: ['T', 'Er staan scooters dwars over de stoep voor ons portiek, en een man in een neon gilet bemoeit zich ermee. Terug naar de flat.'] }),
  ...DB.h2Slalom, // de stoep vrijmaken: het fietsdepot
  A('J1', 'kop', 'Post van de gemeente', { type: 'home' }, { built: true, scenes: ['J1'], lead: ['A', 'Er ligt een stapel brieven van de gemeente op de mat in Paddepoel, allemaal van één afzender. Even naar huis, kijken wie dat is.'], homeScene: { id: 'J1', big: 'Post van de gemeente', clock: 17.5, variant: 'post' } }),
  A('h2-bon', 'kop', 'Een bon voor de Escapade', { type: 'reis', to: 'het politiebureau', at: [53.21569, 6.57254], r: 250, scene: 'h2-bon' }, { built: true, added: true, mootAfter: 'N4', scenes: ['h2-bon'], lead: ['A', 'Er zit een gele bon op de Escapade. Zes euro vijftig, te betalen aan de balie van het politiebureau.'] }),
  ...DB.h2Stempel, // de stempelkaart en de stempelroute van Hoofdagent Wolthuis
  M('M02', 'kop', 'Even pinnen', 'pinautomaat', { built: true, reward: 400, loopbanen: ['klus'],
    story: { intro: ['M02.1'], outro: ['M02.3', 'M02.5'], replay: ['M02.4'] }, scenes: ['M02.1', 'M02.2', 'M02.3', 'M02.4', 'M02.5'],
    lead: ['A', 'De Herestraat, half acht. Mijn pas zit in een automaat.'] }),
  A('N4', 'kop', 'Een eerste ronde', { type: 'reis', to: 'Station Groningen', at: [53.21126, 6.56400], r: 250, scene: 'N4' }, { built: true, scenes: ['N4'], lead: ['A', 'Wat kunnen wij eigenlijk? Een taxi, een formulier, een bijbaan: we proberen het bij het station. Maandagochtend.'] }),
  ...DB.h2Na, // de proefrit, de duif van Veldkamp, Paddepoel verkennen en het Loket in de ochtend (de poort van M03 blijft zoals hij is)
  M('M03', 'kop', 'Het Loket', 'loket', { built: true, reward: 0, cost: 150, loopbanen: ['kantoor'],
    story: { intro: ['M03.1'], outro: ['M03.4'], replay: ['M03.5'] }, scenes: ['M03.1', 'M03.2', 'M03.3', 'M03.4', 'M03.5'],
    lead: ['A', 'Het Loket bij de Grote Markt. Open tot twaalf uur, contant.'] }),
  // chapter line 28-11 (#1369 H3): the city as a third main character: the town crier, Bert on his roof, the flashback to the Kiezelweek
  A('h3-omroeper', 'kop', 'De omroeper', { type: 'reis', to: 'de Grote Markt', at: [53.21788, 6.56614], r: 200, scene: 'h3-omroeper' }, { built: true, added: true, scenes: ['h3-omroeper'], lead: ['T', 'Op de Grote Markt klinkt een bel: de stadsomroeper leest iets voor. Luister mee.'] }),
  A('h3-bert', 'kop', 'Bert en zijn duiven', { type: 'reis', to: 'het dak bij het station', at: [53.21137, 6.56394], r: 250, scene: 'h3-bert' }, { built: true, added: true, scenes: ['h3-bert'], lead: ['T', 'Veldkamp noemde Bert, de duivenman. Zijn dak ligt bij het station. Even langs.'] }),
  A('h3-koos', 'kop', 'De visboer van de Vismarkt', { type: 'reis', to: 'de Vismarkt', at: [53.21743,6.56552], r: 200, scene: 'h3-koos' }, { built: true, added: true, scenes: ['h3-koos'], lead: ['A', 'Sjabbe zegt: wie wil weten wie de standplaatsen koopt, vraagt Koos op de Vismarkt. Hij weet alles en zegt niks.'] }),
  M('M05', 'kop', 'Wind tegen, beide kanten op', 'kei', { built: true, reward: 550, loopbanen: ['padel'],
    story: { intro: ['M05.1'], outro: ['M05.3'], replay: ['M05.4'] }, scenes: ['M05.1', 'M05.2', 'M05.3', 'M05.4'],
    lead: ['A', 'Sjoerd wacht bij het Academiegebouw. Het is een fietsrace: een eigen fiets heb je nodig, de fietsenwinkel staat op je kaart.'] }),
  A('h3-fiets', 'kop', 'Hidde en de kromme trapper', { type: 'reis', to: 'de fietsenmaker aan de Rademarkt', at: [53.21538,6.57192], r: 200, scene: 'h3-fiets' }, { built: true, added: true, scenes: ['h3-fiets'], lead: ['T', 'Mijn fiets is krom na de race. Hidde aan de Rademarkt maakte mijn eerste fiets: even langs?'] }),
  A('N10', 'kop', 'Een middag op het terras', { type: 'reis', to: 'de Grote Markt', at: [53.21860, 6.56760], r: 250, scene: 'N10' }, { built: true, mootAfter: 'T1', scenes: ['N10'], lead: ['A', 'Een terras aan de Grote Markt zoekt hulp voor één middag. Ik neem de bestellingen op, jij draagt. Niet kantelen.'] }),
  A('h3-kiezelweek', 'kop', 'De Kiezelweek, vijf jaar geleden', { type: 'reis', to: 'het Academiegebouw', at: [53.21912, 6.56318], r: 250, scene: 'h3-kiezelweek' }, { built: true, added: true, mootAfter: 'T1', scenes: ['h3-kiezelweek'], lead: ['A', 'Het Academiegebouw. Hier begon de Kiezelweek, vijf jaar geleden. Kom, ik laat zien hoe wij elkaar tegenkwamen.'] }),
  // gebied stad (#1383, 29-11): gewone dagen in de stad, elk met één nieuw bijfiguur dat vooraf of in de scène wordt voorgesteld; zonder beloning, met migratie (added: true)
  A('h3-borrel', 'kop', 'De borrelcommissie', { type: 'reis', to: 'het Ebbingekwartier', at: [53.22348,6.55808], r: 200, scene: 'h3-borrel' }, { built: true, added: true, scenes: ['h3-borrel'], lead: ['A', 'Sjoerd zegt dat een studentenhuis in het Ebbingekwartier een borrel wil, met eten. Ga mee.'] }),
  A('h3-concierge', 'kop', 'Het prikbord van de Oosterpoort', { type: 'reis', to: 'de Oosterpoort', at: [53.21299,6.57626], r: 200, scene: 'h3-concierge' }, { built: true, added: true, scenes: ['h3-concierge'], lead: ['T', 'Ons affiche moet ergens hangen. Het prikbord van de Oosterpoort is het bekendste van de Stad. Mevrouw Venema beslist daar.'] }),
  A('h3-plantsoen', 'kop', 'Een deken in het Noorderplantsoen', { type: 'reis', to: 'het Noorderplantsoen', at: [53.2268,6.55858], r: 200, scene: 'h3-plantsoen' }, { built: true, added: true, scenes: ['h3-plantsoen'], lead: ['A', 'Het is zacht weer en er is nog friet. Het Noorderplantsoen, een deken, geen plannen.'] }),
  // de stad, vervolg (#1383, 16-12): het terrein van de Euroborg en de Oosterhaven, elk met één nieuw bijfiguur; zonder beloning, met migratie (added: true)
  A('h3-euroborg', 'kop', 'De terreinknecht van de Euroborg', { type: 'reis', to: 'de Euroborg', at: [53.20585,6.58780], r: 250, scene: 'h3-euroborg' }, { built: true, added: true, scenes: ['h3-euroborg'], lead: ['A', 'Er staat een bord bij de Euroborg: vrijgehouden voor de Commissie. De terreinknecht weet vast meer. Even langs.'] }),
  A('h3-oosterhaven', 'kop', 'De Zwaluw in de Oosterhaven', { type: 'reis', to: 'de Oosterhaven', at: [53.2227,6.5740], r: 250, scene: 'h3-oosterhaven' }, { built: true, added: true, scenes: ['h3-oosterhaven'], lead: ['T', 'Aan de Oosterhaven ligt een rondvaartboot waar al jaren iemand aan schildert. Hij weet wat er met de steigers gebeurt.'] }),
  // 40-uurbrief (29-11): speelbare gewone dagen na het plantsoen en voor N8 (bijbaanrondes, een wedstrijd, eierballen, verkenning); u40_kennismaking_data.js
  ...u40Steps(A),
  A('N8', 'kop', 'Een avond bij Oma', { type: 'reis', to: 'de Noorderhaven', at: [53.21987, 6.55875], r: 250, scene: 'N8' }, { built: true, mootAfter: 'T1', scenes: ['N8'], lead: ['T', 'Oma Trijntje heeft een logeerkamer voor ons en een prikbord vol namen. Terug naar de Noorderhaven.'] }),
  // --- Akte 2: Het Noorden is groot (Stad, Hogeland, Waddenzee, di 18 - do 20 augustus) -----
  // travel steps: the goal is the place (storyreis.js); the lines of the trip itself are the travel beat's (reisbeats.js)
  A('T1', 'romp', 'De trein naar Warffum', { type: 'reis', to: 'Warffum', at: [53.3903, 6.5667], r: 400, scene: 'T1', from: 4 }, { built: true, mootAfter: 'M09', mootNot: OUD_VOOR, loopbanen: ['trein'], scenes: ['T1'],
    lead: ['A', "Met de trein naar Warffum. Daar begint het Hogeland, en Oma's oude schoolvriendin Geesje woont in de pastorie."] }),
  M('M09', 'romp', 'Heel aankomen is ook een kunst', 'eieren', { built: true, reward: 700, loopbanen: ['horeca'],
    story: { intro: ['M09.1'], outro: ['M09.4'], replay: ['M09.5'] }, scenes: ['M09.1', 'M09.2', 'M09.3', 'M09.4', 'M09.5'],
    lead: ['A', 'Geesje in Warffum heeft de laatste eieren van het Hogeland. Eieren ken ik van thuis: jij rijdt, ik zeg hoe.'] }),
  // WP-pakket-aanvulling (21-11, #1126 #1127): K1 tot en met K3, activiteiten zonder beloning met migratie voor oude saves (added: true, zie storyarc.js ADDED_STEPS)
  ...DB.h4Wierde, // de wierde rond Zeldenrust verkennen
  A('K1', 'romp', 'Het land achter de pastorie', { type: 'reis', to: 'de pastorie in Warffum', at: [53.39185, 6.56013], r: 300, scene: 'K1' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['K1'], lead: ['A', 'Geesje belde: er ligt iets achter de pastorie dat ze mij wil laten zien. Het ruikt naar kippen. Naar Warffum, dus.'] }),
  // chapter line 28-11 (#1382 H4 to H6, #1386 #1385): a decision of the Commission read out in Warffum, the chairs on the erf (Beppe's first hint), the soup basket and the key of the Escapade (H5), the sign that may not hang (H6).
  // Added steps without reward: an old save counts them as passed from `mootAfter` on (storyarc.js stepDone); silent until the next recording round (docs/verhaal/TTS-NIEUW-28-11.md).
  A('h4-beheer', 'romp', 'Een besluit op het dorpsplein', { type: 'reis', to: 'het dorpsplein van Warffum', at: [53.39193, 6.56081], r: 150, scene: 'h4-beheer' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['h4-beheer'],
    lead: ['T', 'Geesje belde: de omroeper van de Grote Markt staat met een bakfiets en een megafoon op het dorpsplein van Warffum. Hij leest iets voor. Luister mee.'] }),
  A('T2', 'romp', 'De streekbus naar Zoutkamp', { type: 'reis', to: 'Zoutkamp', at: [53.3377, 6.2986], r: 400 }, { built: true, mootAfter: 'M11', mootNot: OUD_VOOR, loopbanen: ['bus', 'hengelen'], scenes: ['T2'],
    lead: ['A', 'Mijn oma Trijntje kent een schipper in Zoutkamp, Kapitein Klaas. Met de streekbus, overstappen in Winsum. Daarna is er alleen nog water.'] }),
  A('N6', 'romp', 'Een dag op het water', { type: 'reis', to: 'Noordpolderzijl', at: [53.4330, 6.5825], r: 300, scene: 'N6' }, { built: true, mootAfter: 'N7', mootBoth: ['T2', 'M10'], mootNot: OUD_VOOR, scenes: ['N6'], lead: ['T', 'Klaas, de schipper uit Zoutkamp, heeft twee hengels en een emmer. Noordpolderzijl. Praat tegen het water, zegt hij.'] }),
  A('N5', 'romp', 'De boerderij in Warffum', { type: 'reis', to: 'het erf bij Warffum', at: [53.39508, 6.54032], r: 250, scene: 'N5' }, { built: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['N5', 'N5.2'], lead: ['A', 'Ik wil je iets laten zien: het erf waar ik melken leerde, bij Warffum. Neem je hand mee, en geen angst.'] }),
  A('h4-aaltje', 'romp', 'Twee stoelen op het erf', { type: 'reis', to: 'de dijk bij hoeve Zeldenrust', at: [53.39587, 6.54158], r: 150, scene: 'h4-aaltje' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['h4-aaltje'],
    lead: ['A', 'Tante Aaltje zette thee op de dijk achter het erf van Zeldenrust, nu Hindrik op bed ligt. Ze zei dat ze stoelen had neergezet. Even langs.'] }),
  ...h4Steps(A, OUD_VOOR), // 40-uurbrief (29-11): markt, melk, soep en eieren rond Warffum (storyarc_u40_h4h11h12.js)
  ...DB.h4Eind, // Tessa melkt, de dijk, de dorpen en de koeienbel van Oom Hindrik
  A('h5-mand', 'romp', 'Een mand soep voor de deur', { type: 'home' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['h5-mand'],
    lead: ['A', 'Meneer Veldkamp belde: er staat een mand voor onze deur in Paddepoel, met een briefje. Even naar huis.'], homeScene: { id: 'h5-mand', big: 'Een mand soep voor de deur', clock: 18.5, variant: 'mand' } }),
  A('J3', 'romp', "Koffie bij Tessa's ouders", { type: 'reis', to: 'het erf bij Siddeburen', at: [53.24336, 6.86586], r: 200, scene: 'J3' }, { built: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['J3'], lead: ['T', "Tessa's moeder wil mij zien. Zondag, koffie, het erf bij Siddeburen. Tessa zegt dat het meevalt. Haar stem zegt iets anders."] }),
  // Hogeland en Veenkoloniën (29-11, #1382): negen bijfiguren van het gebied, elk met introductie door iemand die de speler kent. Toegevoegde activiteiten zonder beloning, met migratie (mootAfter); stil tot de stemronde (docs/verhaal/TTS-NIEUW-29-11-hogeland.md).
  A('h5-ypie', 'romp', 'Een buurman die al melkt', { type: 'reis', to: 'het erf naast hoeve Zeldenrust', at: [53.3951, 6.5372], r: 250, scene: 'h5-ypie' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['h5-ypie'],
    lead: ['A', "Tante Aaltje belde: buurman Ypie Boekema melkt al een week mee op Zeldenrust. Niemand heeft het gevraagd. Even langs, met een emmer."] }),
  A('h5-weer', 'romp', 'De weerboer van Usquert', { type: 'reis', to: 'het erf van Foppe bij Usquert', at: [53.40120, 6.61065], r: 250, scene: 'h5-weer' }, { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, scenes: ['h5-weer'],
    lead: ['T', "Ypie zegt dat Foppe in Usquert weet wanneer het hooi droog is. Hij antwoordt alleen in weer, zegt hij. Ik neem een paraplu mee."] }),
  M('M10', 'romp', 'Een trekker-limo op de wierde', 'wierde', { built: true, reward: 900, unlocks: 'jelle', loopbanen: ['landbouw'],
    // the sloot scene (M10.3) is a stage of the mission itself; the talk in the car after it (M10.4) is a banter exchange
    story: { intro: ['M10.1'], outro: null }, scenes: ['M10.1', 'M10.2', 'M10.3', 'M10.4', 'M10.5'],
    lead: ['T', 'Een zwarte trekker met vlaggetjes rijdt het erf van de kerk op. Dat is Jelle.'] }),
  // #845: a between-step (the alternation mission <-> side activity): one round of the Landbouw side job before
  // the story goes on; silent, so no TTS, and the existing skip offers to pass it.
  A('A1', 'romp', 'De bietenoogst bij Hoogkerk', { type: 'sideJob', job: 'bietenoogst' }, { built: true, mootAfter: 'M11', mootNot: OUD_VOOR, passedFrom: 'M11', loopbanen: ['landbouw'],
    lead: ['A', 'De bieten moeten van het land. Akkerbouw Zonnehoek zoekt bij Hoogkerk een rooier: vier rijen, één trekker. Dit werk ken ik van thuis.'] }),
  A('h5-loonwerker', 'romp', 'Eelko en zijn machines', { type: 'reis', to: 'het loonbedrijf bij Uithuizen', at: [53.406, 6.67], r: 300, scene: 'h5-loonwerker' }, { built: true, added: true, mootAfter: 'M11', mootNot: OUD_VOOR, scenes: ['h5-loonwerker'],
    lead: ['A', "Foppe zegt dat loonwerker Eelko het gras van Zeldenrust maait, als wij een ochtend de hekken doen. Zijn trekker heeft een naam."] }),
  A('h5-oogstfeest', 'romp', 'De bietenkoningin', { type: 'reis', to: 'het erf van Zeldenrust', at: [53.3956, 6.5425], r: 250, scene: 'h5-oogstfeest' }, { built: true, added: true, mootAfter: 'M11', mootNot: OUD_VOOR, scenes: ['h5-oogstfeest'],
    lead: ['A', "Eelko zegt dat Mintje, de bietenkoningin, ons wil spreken over het Oogstfeest. Op het erf, vanmiddag. Ik neem de koffie."] }),
  // u40 (29-11): H5 speelbaar gemaakt met boerenwerk (storyarc_u40_h5h9h15.js)
  ...U40_H5,
  // Voetbalverhaallijn (V1-V3, #1179, epic #1106): Tessa is de ster, Tammo helpt haar shinen (de papieren, de schoenen, de sponsor). Alleen bestaande doeltypes (shop, reis);
  // geen stem (silent: telefoonregels). Samen spelen: een verhaalstap is per speler (eigen voortgang, #429): elke speler loopt hem in zijn eigen spel; de wereld van de host hoeft er niets voor te doen.
  // Het is geen voorwaarde voor de carrière: voetbalpoort.js opent de carrière al in akte 4; deze stappen geven de reden en de eerste aanloop. Hernoemen of weghalen kan niet: de id's staan in saves (BETWEEN_STEPS).
  // De scènes V1.1 tot V1.3 (de invalbeurt) speelt careerdebut_football.js bij de start van de carrière, V3.2 tot V3.6 (de rangmomenten) footballrank.js; de stap speelt ze niet zelf (09-script-voetbal.md).
  A('V1', 'romp', 'Schoenen voor de ster', { type: 'shop', shop: 'kleding' }, { built: true, mootAfter: 'M11', mootNot: OUD_VOOR, passedFrom: 'M11', player: 'anita', scenes: ['V1.1', 'V1.2', 'V1.3'],
    lead: ['T', 'De Hoekers, de dorpsclub in Warffum, zoeken een linksbuiten: trainer Eppo vroeg mij en ik gaf jou op. Koop schoenen en een shirt, ik betaal.'],
    done: ['T', 'Dat staat je. Echt. Het dorpsteam vergat je nooit, en Veendam vergeet je ook niet.'] }),
  A('h6-bord', 'romp', 'Geen bord langs de weg', { type: 'reis', to: 'het sportpark van De Hoekers', at: [53.39321, 6.55685], r: 150, scene: 'h6-bord' }, { built: true, added: true, mootAfter: 'M11', mootNot: OUD_VOOR, scenes: ['h6-bord'],
    lead: ['T', 'Albert Teuben, de voorzitter van De Hoekers, wil een bord ophangen bij het sportpark in Warffum. Hij vroeg of wij willen kijken. Tessa, neem je schoenen mee.'] }),
  A('h6-scheids', 'romp', 'Ik zag het niet', { type: 'reis', to: 'het sportpark van De Hoekers', at: [53.3929, 6.556], r: 250, scene: 'h6-scheids' }, { built: true, added: true, mootAfter: 'M11', mootNot: OUD_VOOR, scenes: ['h6-scheids'],
    lead: ['T', "Trainer Eppo houdt zondag een oefenwedstrijd op het sportpark van De Hoekers. Met een echte scheidsrechter, zegt Albert. Tessa, schoenen mee."] }),
  A('V2', 'romp', 'De eerste training', { type: 'reis', to: 'het sportpark in Veendam', at: [53.1085, 6.8636], r: 250, scene: 'V2' }, { built: true, mootAfter: 'M11', mootNot: OUD_VOOR, passedFrom: 'M11', player: 'anita', scenes: ['V2'],
    lead: ['T', 'Vanavond is de training in Veendam, de eerste stap boven het dorp. Ga maar vast, ik regel de papieren. Jij hoeft alleen te schitteren.'],
    done: ['T', 'Drie keer raak, zegt de trainer. Hij zei het alsof hij het niet geloofde. Ik heb er een foto van.'] }),
  A('V3', 'romp', 'Het is jouw avond', { type: 'shop', shop: 'super' }, { built: true, mootAfter: 'M11', mootNot: OUD_VOOR, passedFrom: 'M11', player: 'anita', scenes: ['V3.2', 'V3.3', 'V3.4', 'V3.5', 'V3.6'],
    lead: ['T', 'Een sponsor wil een rondje geven voor het team. Haal bij de avondwinkel iets te drinken voor iedereen.'],
    done: ['T', 'Bedankt. De selectie vindt je nu al aardig. Dat is jouw werk, ik draag alleen de tassen.'] }),
  A('h6-cafe', 'romp', 'Het café na afloop', { type: 'reis', to: 'café De Wierde in Baflo', at: [53.35980, 6.50112], r: 200, scene: 'h6-cafe' }, { built: true, added: true, mootAfter: 'M11', mootNot: OUD_VOOR, scenes: ['h6-cafe'],
    lead: ['T', "Na de wedstrijd gaat het team naar café De Wierde in Baflo. Albert zegt dat daar de uitslagen hangen. Tessa moet erbij zijn."] }),
  A('N11', 'romp', 'Een bezorgrondje bij Bedum', { type: 'reis', to: 'Bedum', at: [53.3000, 6.6000], r: 400, scene: 'N11' }, { built: true, scenes: ['N11'], lead: ['A', 'Een bezorgdienst zoekt een rijder voor een rondje pakketten bij Bedum. Jij rijdt, ik lees de lijst. Dat gaat goed, zeg ik nu alvast.'] }),
  A('N7', 'romp', 'De streekbus naar Winsum', { type: 'reis', to: 'Winsum', at: [53.33306, 6.51619], r: 400, scene: 'N7' }, { built: true, mootAfter: 'M11', scenes: ['N7'], lead: ['A', 'Een ritje met de streekbus naar Winsum, om te zien wat dat is: chauffeur zijn. Jij mag de halte kiezen.'] }),
  // Vervoer (28-11, #1375): de chauffeur valt weg. Activiteiten zonder beloning met migratie voor oude saves (added: true, zie storyarc.js ADDED_STEPS);
  // D2 opent de loopbaan (flag 'vervoer'), de eerste dienst is de bestaande lijndienst van Noorderspoor (sidejob_lijn.js).
  A('D1', 'romp', 'De laatste bus naar huis', { type: 'reis', to: 'het busstation', at: [53.2108, 6.5648], r: 300, scene: 'D1' }, { built: true, mootAfter: 'M11', added: true, scenes: ['D1'],
    lead: ['A', 'De laatste streekbus naar Winsum vertrekt bij het busstation. De chauffeur groet iedereen die instapt. Meerijden?'] }),
  A('D2', 'romp', 'Dries ligt op de bank', { type: 'reis', to: 'de bushalte in Winsum', at: [53.33306, 6.51619], r: 400, scene: 'D2' }, { built: true, mootAfter: 'M11', added: true, scenes: ['D2'], unlocks: 'vervoer',
    lead: ['A', 'De centrale belde: de bus van Dries staat klaar bij de halte in Winsum. Ik doe het rooster, jij stuurt.'] }),
  A('h7-wijziging', 'romp', 'Een tijdelijke wijziging', { type: 'reis', to: 'de bushalte in Winsum', at: [53.33306, 6.51619], r: 400, scene: 'h7-wijziging' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7-wijziging'], lead: ['A', 'Er hangt een geel bord bij de halte in Winsum: een wijziging van de dienstregeling. Even kijken wie dat heeft opgehangen.'] }),
  A('h7-toren', 'romp', 'Een boete voor een toren', { type: 'reis', to: 'de scheve toren van Bedum', at: [53.29982, 6.60114], r: 250, scene: 'h7-toren' }, { built: true, added: true, mootAfter: 'M11', scenes: ['h7-toren'],
    lead: ['A', "Harmke uit Baflo hoorde dat de toren van Bedum een boete heeft gekregen. De toren. Ik wil het formulier zien."] }),
  A('D3', 'romp', 'Een stoptrein met Jochem', { type: 'reis', to: 'perron 1 van Station Groningen', at: [53.21113, 6.56436], r: 250, scene: 'D3' }, { built: true, mootAfter: 'M11', added: true, scenes: ['D3'],
    lead: ['A', 'De stationschef zoekt een invaller voor de trein. Perron 1. Ik ga mee als conducteur.'] }),
  A('K2', 'romp', 'De kade in de ochtend', { type: 'reis', to: 'de haven van Zoutkamp', at: [53.3377, 6.2986], r: 300, scene: 'K2' }, { built: true, mootAfter: 'M12', added: true, scenes: ['K2'], lead: ['T', 'Ik zit op de kade in Zoutkamp. Ik heb koffie. Twee. Kom maar als je wakker bent.'] }),
  // Water (28-11, #1376): een schipper valt weg. Twee sporen van één loopbaan: de rondvaart in de stad (Z1) en de binnenvaart door de provincie (Z2, Z3).
  // Activiteiten zonder beloning met migratie voor oude saves (added: true, zie storyarc.js ADDED_STEPS); Z1 zet de vlag 'water' en Z2 de vlag 'binnenvaart':
  // wie ze niet heeft (een oude save, een gast) krijgt de terugblik van boatcareer.js. De eerste klus is de bestaande rondvaart; vanaf Kapitein vaart De Drie Zusters.
  A('Z1', 'romp', 'Wiebe valt uit', { type: 'reis', to: 'de rondvaartsteiger bij de Diepenring', at: [53.2126, 6.5671], r: 300, scene: 'Z1' }, { built: true, added: true, scenes: ['Z1'], unlocks: 'water',
    lead: ['A', 'Wiebe Hazenberg vaart de rondvaart op de Diepenring, maar vandaag zit hij op de steiger. Noor zegt dat er veertig toeristen komen. Kom je?'] }),
  A('Z2', 'romp', 'De Drie Zusters', { type: 'reis', to: 'de kade bij het Rustpunt', at: [53.23975, 6.56735], r: 300, scene: 'Z2' }, { built: true, added: true, scenes: ['Z2'], unlocks: 'binnenvaart',
    lead: ['T', 'Wiebes vriend Lammert heeft een binnenvaartschip aan het Van Starkenborghkanaal. Hij zoekt een week een schipper. Ik zei: misschien.'] }),
  A('Z3', 'romp', 'Wachten bij de sluis', { type: 'reis', to: 'de sluis bij Zoutkamp', at: [53.33435, 6.29310], r: 300, scene: 'Z3' }, { built: true, added: true, scenes: ['Z3'],
    lead: ['A', 'Lammert zegt dat je een sluis niet zonder Dina door komt. Ze zit in het sluiswachtershuisje bij Zoutkamp en wacht. Dat doet ze goed.'] }),
  A('h8-rubberboot', 'romp', 'Stuurboord en bakboord', { type: 'reis', to: 'de haven van Zoutkamp', at: [53.3377, 6.2986], r: 300, scene: 'h8-rubberboot' }, { built: true, added: true, scenes: ['h8-rubberboot'], lead: ['T', 'Klaas vindt dat we na gisteren eerst moeten leren sturen. Zoutkamp, zijn rubberboot, vroeg in de ochtend.'] }),
  // --- H9 De lucht (28-11): de traumaheli, de ballon, het graan

  M('M12', 'staart', 'Het staat niet in het rooster', 'traumaduif', { built: true, reward: 1200, loopbanen: ['lucht'],
    story: { intro: ['M12.1'], outro: ['M12.4'], replay: ['M12.5'] }, scenes: ['M12.1', 'M12.2', 'M12.3', 'M12.4', 'M12.5'],
    lead: ['A', 'Dokter Dijkstra wacht in Lauwersoog met een heli. Eerst eten voor de nachtdienst, dan naar Jelles ballon boven de Dollard, voor het koopboek.'] }),
  M('M15', 'staart', 'Laag over het graan', 'graan', { built: true, reward: 900,
    story: { intro: ['M15.1'], outro: ['M15.3', 'M15.5', 'M15.6'], replay: ['M15.4'] }, scenes: ['M15.1', 'M15.2', 'M15.3', 'M15.5', 'M15.6', 'M15.4'],
    lead: ['A', 'Roelfien wacht bij haar graanveld bij Midwolda. Haar vliegtuig sleept al twintig jaar een spandoek voor de kermis.'] }),
  // Lucht (28-11, #1377): de ballon als eigen verhaalstuk na de heli (M12) en het vliegtuig (M15). Activiteiten zonder beloning met migratie voor oude saves.
  A('L1', 'staart', 'De wind heeft een mening', { type: 'reis', to: 'de weide naast het vliegveld van Eelde', at: [53.1345, 6.59], r: 400, scene: 'L1' }, { built: true, mootAfter: 'M17', added: true, scenes: ['L1'], unlocks: 'ballon',
    lead: ['A', 'Dokter Dijkstra zegt dat bij het vliegveld van Eelde een ballonvaarder staat die uitlegt hoe je meevaart met de wind. Zondagochtend, windstil.'] }),
  A('L2', 'staart', 'Boven de Dollard', { type: 'reis', to: 'de Dollarddijk bij Termunten', at: [53.301, 7.052], r: 400, scene: 'L2' }, { built: true, mootAfter: 'M17', added: true, scenes: ['L2'],
    lead: ['T', 'Er staat een tweede ballon bij de Dollard. Jelle hangt er ergens boven, heeft Dijkstra gezegd. Ik wil weten hoe hoog dat is.'] }),
  // --- Waddenkust en Lauwersmeer (29-11, #1381): "de rand van het land", tien reisstappen met een scène en een nieuw bijfiguur per stap (docs/verhaal/nieuw/09-script-wadden.md).
  // Activiteiten zonder beloning, kosten of ontgrendeling met migratie voor oude saves (added: true, storyarc.js ADDED_STEPS); elke naam wordt in het lead-bericht van een bekende aangekondigd.
  A('h9-pont', 'staart', 'De pontbaas', { type: 'reis', to: 'de veersteiger van Lauwersoog', at: [53.40525, 6.20905], r: 150, scene: 'h9-pont' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-pont'], lead: ['T', 'Klaas zegt: bij de veersteiger in Lauwersoog staat Hettie, de pontbaas. Zij behandelt iedereen als stamgast. Ga maar even kijken wanneer de boot vaart.'] }),
  A('h9-kip', 'staart', 'De kip van de haven', { type: 'reis', to: 'de vishaven van Lauwersoog', at: [53.40761, 6.20283], r: 150, scene: 'h9-kip' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-kip'], lead: ['A', 'Hettie zegt dat de haven van Lauwersoog wordt bestuurd door een kip. Ik wil dat zien.'] }),
  A('h9-afslag', 'staart', 'Een bod van veertig', { type: 'reis', to: 'de visafslag van Zoutkamp', at: [53.33901, 6.29726], r: 150, scene: 'h9-afslag' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-afslag'], lead: ['T', 'Hettie wil een kist garnalen uit Zoutkamp. De afslager heet Bram en praat alleen in bedragen. Zeggen ze.'] }),
  A('h9-zandbank', 'staart', 'De zandbank met een mening', { type: 'reis', to: 'de oever van het Lauwersmeer', at: [53.3985, 6.225], r: 150, scene: 'h9-zandbank' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-zandbank'], lead: ['A', 'Dina belde: op de kaart van het Lauwersmeer ligt een zandbank die er gisteren niet lag. Loop even met me langs de oever.'] }),
  A('h9-reddingspost', 'staart', 'Elke boei bij naam', { type: 'reis', to: 'de reddingspost aan het Lauwersmeer', at: [53.40262, 6.22708], r: 150, scene: 'h9-reddingspost' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-reddingspost'], lead: ['T', 'Dijkstra belde: de heli landt straks bij het Lauwersmeer. Daar werkt Menno, de vrijwilliger van de reddingspost. Hij kent alle boeien.'] }),
  A('h9-wadgids', 'staart', 'Volgens mij', { type: 'reis', to: 'de Petruskerk in Pieterburen', at: [53.3996, 6.45105], r: 150, scene: 'h9-wadgids' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-wadgids'], lead: ['A', 'Menno zegt dat we naar Pieterburen moeten voor het wad. De gids heet Sipke. Hij zegt overal volgens mij bij, en hij heeft gelijk.'] }),
  A('h9-zeehonden', 'staart', 'Alleen kijken', { type: 'reis', to: 'het kijkpunt bij Pieterburen', at: [53.39973, 6.45703], r: 150, scene: 'h9-zeehonden' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-zeehonden'], lead: ['T', 'Sipke zegt dat er zeehonden liggen op de plaat bij de dijk. Alleen kijken, zegt hij. Ik doe niks.'] }),
  A('h9-dijkgraaf', 'staart', 'Een schaap met een mening', { type: 'reis', to: 'de zeedijk bij Uithuizen', at: [53.40322, 6.63995], r: 150, scene: 'h9-dijkgraaf' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-dijkgraaf'], lead: ['A', 'Sipke kent de dijkgraaf van Uithuizen. Hij heet Egbert en heeft een schaap als adviseur. Dat is geen grap, zegt Sipke.'] }),
  A('h9-veer', 'staart', 'Wachten op het veer', { type: 'reis', to: 'de kade van de Eemshaven', at: [53.45854, 6.83069], r: 150, scene: 'h9-veer' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-veer'], lead: ['T', 'Hettie is naar de Eemshaven gereisd om op het veer te wachten, met thee. Ze zegt dat wachten een vak is. Ik wil dat leren.'] }),
  A('h9-vogelhut', 'staart', 'Een nacht vol sterren', { type: 'reis', to: 'de vogelkijkhut bij Zoutkamp', at: [53.33682, 6.30362], r: 150, scene: 'h9-vogelhut' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9-vogelhut'], lead: ['A', 'Het is de laatste avond aan de kust. Er is een vogelkijkhut bij Zoutkamp waar het stil is. Ik wil de sterren zien. Met jou.'] }),
  // u40 (29-11): H9 speelbaar gemaakt met rondes van de bijbanen aan de kust (storyarc_u40_h5h9h15.js)
  ...U40_H9,
  // --- H10 De stad reageert (28-11): Veendam, de dijk, de kermis, de flat, de Euroborg, de eerste bestelling
  A('J4', 'staart', 'Een dubbele date in Veendam', { type: 'reis', to: 'het terras aan het Oosterdiep', at: [53.10509, 6.87864], r: 300, scene: 'J4' }, { built: true, mootAfter: 'M18', scenes: ['J4'], lead: ['A', 'Femke en Rikus willen eten, met ons erbij. Een terras aan het Oosterdiep in Veendam. Zij noemt het een date, wij noemen het lunch.'] }),
  A('N9', 'staart', 'Nacht op een dijk', { type: 'reis', to: 'de dijk bij de Dollard', at: [53.2600, 7.0600], r: 600, scene: 'N9' }, { built: true, mootAfter: 'J5', scenes: ['N9'], lead: ['T', 'Rikus belde: we moeten er eens uit. Hij leent ons zijn oude busje en kent een dijk waar niemand komt. Neem een deken mee.'] }),
  A('h10-lamp', 'staart', 'Een lamp ophangen', { type: 'reis', to: 'de flat in Paddepoel', at: FLAT_AT, r: 250, scene: 'h10-lamp' }, { built: true, added: true, scenes: ['h10-lamp'], lead: ['A', 'De flat is nog kaal. Ik heb een lamp gekocht. Kom naar huis, dan hangen we hem samen op.'] }),
  A('N12', 'romp', 'De lijst op de koelkast', { type: 'reis', to: 'de flat in Paddepoel', at: FLAT_AT, r: 250, scene: 'N12' }, { built: true, mootAfter: 'M13', lateMove: true, scenes: ['N12'], lead: ['T', 'Mijn schone sokken zijn op. De flat in Paddepoel, even langs, en dan weer verder.'] }),
  A('J6', 'staart', 'Beppe aan de deur', { type: 'home' }, { built: true, mootAfter: 'T4', scenes: ['J6'], lead: ['T', 'Beppe belde dat ze langskomt. Met soep. Het is nog maar dinsdag, maar ik ruim de flat vast op.'], homeScene: { id: 'J6', big: 'Beppe aan de deur', clock: 15.5 } }),
  A('h10-euroborg', 'staart', 'De openingswedstrijd', { type: 'reis', to: 'de Euroborg', at: [53.20526, 6.58856], r: 300, scene: 'h10-euroborg' }, { built: true, added: true, scenes: ['h10-euroborg'], lead: ['T', 'De Euroborg opent het seizoen en Tessa staat op links. Hilbrand van de krant wacht bij de spelerstunnel.'] }),
  A('h10-bestelling', 'staart', 'De eerste bestelling', { type: 'reis', to: 'de flat in Paddepoel', at: FLAT_AT, r: 250, scene: 'h10-bestelling' }, { built: true, added: true, scenes: ['h10-bestelling'], lead: ['T', 'Sander staat voor het portiek met zijn tablet. Hij zegt dat het over een bestelling gaat. Ik ben benieuwd.'] }),
  // --- H11 tot en met H16 volgen in hun eigen bouwronde; M13 tot en met M19 staan hier tot dan op de oude plek
  // --- Akte 4: Zuidwaarts (Veenkoloniën en Westerwolde, zo 23 - wo 26 augustus) ----------
  // --- Akte 5: Ontzet (Westerkwartier en Stad, wo 26 - vr 28 augustus, epiloog 11 september) --

  // --- Het slot: H11 tot en met H16 (28-11, #1386 en #1387, #1397): het recept, de bal, de provincie rond, zuidwaarts, de wagen, het Ontzet en het afscheid ---------
  // Oude saves lezen deze stappen in de volgorde van de vorige release (storylegacy.js, scripts/storymigratie_h11h16_test.mjs); de stappen zelf blijven met hun id in de saves.
  M('M07', 'romp', 'Al het vet van Grunn', 'vetgekaapt', { built: true, reward: 950, loopbanen: ['vracht'],
    story: { intro: ['M07.1'], outro: ['M07.3'], replay: ['M07.5'] }, scenes: ['M07.1', 'M07.2', 'M07.3', 'M07.4', 'M07.5'],
    lead: ['T', 'Jelle koopt al het vet van Grunn, en zonder vet geen eerlijke eierbal, ook niet voor Oma. Banden stuk, tankwagen pakken, naar de Oosterpoort.'] }),
  M('M08', 'romp', 'Fatbikes tellen niet als fiets', 'fatbike', { built: true, reward: 500, unlocks: 'zitmoi', loopbanen: ['bezorg', 'buiten'],
    story: { intro: ['M08.1'], outro: ['M08.3'], replay: ['M08.5'] }, scenes: ['M08.1', 'M08.2', 'M08.3', 'M08.4', 'M08.5'],
    lead: ['T', 'Oma Trijntje belde: eerlijk winnen kan alleen met haar recept van 1953. Loop te voet door de fatbikes in de Oude Ebbingestraat naar de Noorderhaven.'] }),
  // chapter line 28-11 (#1380 H11): Mem's first apps: Tessa reads them in the flat and keeps it to herself (a small secret, no quarrel)
  A('h11-mem', 'romp', 'Appjes uit Friesland', { type: 'home' }, { built: true, added: true, player: 'anita', scenes: ['h11-mem'], lead: ['T', 'Ik ga slapen. Doe jij niet te laat, ik laat de lamp aan.'], homeScene: { id: 'h11-mem', big: 'Een appje uit Friesland', clock: 22.5, variant: 'mem' } }),
  // the Snackprijs registration moved here from M03 (H2 is the work permit now): Jelle stamps it himself, with a small sigh
  A('h11-inschrijving', 'romp', 'Inschrijven voor de Snackprijs', { type: 'reis', to: 'het Loket bij de Grote Markt', at: [53.21893, 6.56652], r: 250, scene: 'h11-inschrijving' }, { built: true, added: true, scenes: ['h11-inschrijving'], lead: ['A', 'Het Loket neemt inschrijvingen voor de Snackprijs aan. Kom mee, voordat de rij er is.'] }),
  ...h11Steps(A), // 40-uurbrief (29-11): ingrediëntenplan, proeverij, jury en Jelle's vergunningen (storyarc_u40_h4h11h12.js)
  // chapter line 28-11 (#1381 H12): the bal under its cloth and the keeper who leaves; why they take it first
  A('h12-hoving', 'kop', 'De bal onder het doek', { type: 'reis', to: 'het Groninger Museum', at: [53.2126, 6.5742], r: 250, scene: 'h12-hoving' }, { built: true, added: true, scenes: ['h12-hoving'], lead: ['A', 'De Gouden Eierbal staat in het museum, en de bewaarder gaat op reis. Ik wil haar spreken voordat ze weg is.'] }),
  ...H12.naHoving,
  M('M04', 'kop', 'Kieken van boven', 'duifverkenning', { built: true, reward: 350,
    story: { intro: ['M04.1'], outro: ['M04.3'], replay: ['M04.4'] }, scenes: ['M04.1', 'M04.2', 'M04.3', 'M04.4', 'M04.5'],
    lead: ['T', 'Naar Bert op het Stationsplein: een duif fotografeert het museum.'] }),
  ...H12.naKieken,
  A('h12-henk', 'kop', 'Het plan bij Garage Knalpot', { type: 'reis', to: 'Garage Knalpot in Haren', at: [53.1730, 6.6050], r: 450, scene: 'h12-henk' }, { built: true, added: true, scenes: ['h12-henk'], lead: ['T', 'Berends zwager heeft een garage en een krijtbord. Hij helpt ons met het plan. Naar Haren.'] }),
  ...H12.naHenk,
  M('M06', 'kop', 'Het museum stond er al zo', 'museumkraak', { built: true, reward: 550, loopbanen: ['taxi'],
    // Henk's call while they wait (M06.0) plays at home; the escape and the radio are stage scenes of the mission (missions.js)
    homeScene: { id: 'M06.0', big: 'Wachten tot middernacht…' },
    story: { intro: ['M06.1'], outro: null, replay: ['M06.4'] }, scenes: ['M06.0', 'M06.1', 'M06.2', 'M06.3', 'M06.4'],
    lead: ['A', 'Het plan is rond. Vannacht om twaalf uur: de bal pakken. Tot die tijd wachten we thuis.'] }),
  // the farewell (#1397; canon eigenaar 11-12): Beppe passes away in the night after M06; the funeral in Oudwoude is a cutscene only (oudwoude.js).
  // From here on her house is a memory (beppe_boog_rules.js STEP.death); h13-bankje and h15-jas play in that memory phase. The scene after the
  // credits (h16-oudwoude.2, Jelle's letter) keeps its place behind the epilogue (story.js queueNaCredits).
  A('h16-oudwoude', 'kop', 'Afscheid van Beppe', { type: 'afscheid', scene: 'h16-oudwoude' }, { built: true, added: true, scenes: ['h16-oudwoude', 'h16-oudwoude.2'],
    lead: ['T', 'Tante Aaltje belde. Beppe is vannacht rustig ingeslapen, er lag een briefje op haar tafel. We gaan naar Oudwoude.'] }),
  M('M11', 'romp', 'Geleend van de Friezen', 'skutsje', { built: true, reward: 1300, loopbanen: ['water'],
    // the def of the old arc is replaced by the coast mission (missions_nieuw.js kustDef); the scenes M11.2-M11.7 are stages of it
    story: {
      npc: 'klaas', outroNpc: 'klaas', intro: ['M11.1'], outro: ['M11.8'],
      replayLines: [['N', 'Weer het Reitdiep op? De rubberboot staat klaar.']],
      fail: [['A', 'Het ging mis. Terug naar Klaas, nog een keer.'], ['T', 'Hij kijkt nog steeds de andere kant op.']],
    },
    scenes: ['M11.1', 'M11.2', 'M11.3', 'M11.4', 'M11.5', 'M11.6', 'M11.7', 'M11.8'],
    lead: ['A', 'Jelles skûtsje vaart naar Lauwersoog, met een gouden bal in de kist. Klaas leent je een snelle boot, tot de sluizen.'] }),
  // ronde 5 (Jelle en de romance, J1 tot en met J6): activiteiten zonder beloning, met migratie zoals N1-N8 (storyarc.js ADDED_STEPS)
  M('M13', 'staart', 'Het containerlabyrint', 'containers', { built: true, reward: 900, loopbanen: ['handhaving'],
    story: { intro: ['M13.1'], outro: ['M13.3'], replay: ['M13.4'] }, scenes: ['M13.1', 'M13.2', 'M13.3', 'M13.4'],
    lead: ['A', 'De Eemshaven, vannacht. Lammert wacht aan de kade: container 4471 moet leeg uitvaren.'] }),
  A('K3', 'staart', 'Het havenkantoor in de nacht', { type: 'reis', to: 'Lammerts havenkantoor', at: [53.4424, 6.8572], r: 400, scene: 'K3' }, { built: true, added: true, scenes: ['K3'], lead: ['T', "Sjabbe zegt dat hij in de buurt is. Om drie uur 's nachts. In Lammerts havenkantoor, in de Eemshaven."] }),
  M('M14', 'staart', 'De dijk', 'dijk', { built: true, reward: 1000,
    story: { intro: ['M14.1'], outro: ['M14.3'], replay: ['M14.4'] }, scenes: ['M14.1', 'M14.2', 'M14.3', 'M14.4'],
    lead: ['T', 'Zonsopgang op de dijk bij Bierum. Om acht uur legt Jelles deurwaarder beslag in Delfzijl. Wij zijn eerder bij de sluis.'] }),
  A('J2', 'staart', 'Een envelop in Appingedam', { type: 'reis', to: 'Appingedam', at: [53.3200, 6.8580], r: 400, scene: 'J2' }, { built: true, scenes: ['J2'], lead: ['T', 'Lammert belde: er ligt een envelop voor hem klaar, van Jelle. Kom even langs op de brug in Appingedam, onder de hangende balkons.'] }),
  // verhaalwerkpakketten-gaten (22-11, #1124 #1139): W1 en W2, activiteiten zonder beloning met migratie voor oude saves (added: true, zie storyarc.js ADDED_STEPS)
  A('h13y-balen', 'staart', 'Balen voor Hooiland', { type: 'sideJob', job: 'balenrit', rounds: 2 }, { built: true, added: true,
    lead: ['A', "Loonbedrijf Hooiland in het Oldambt zoekt een chauffeur voor de trekker: tien hooibalen op een wagen, door de bochten zonder er één te verliezen. Twee ritten, en het levert wat benzinegeld op."],
    done: ['T', "Alle balen heel gebleven. Ik had niet verwacht dat een trekker zo rustig kan voelen."] }),
  A('W2', 'staart', 'Verkocht, zegt het bord', { type: 'reis', to: 'het havenhuis in Delfzijl', at: [53.3330, 6.9180], r: 400, scene: 'W2' }, { built: true, added: true, scenes: ['W2'], lead: ['A', 'Aan de kade in Delfzijl staat een havenhuis te koop. Durk hangt er een nieuw bord op. Wie een pand wil beheren, moet eerst lezen wat er op het papier staat.'] }),
  // Beppe's bench (#1397, canon 11-12): after Oudwoude; tea from her pot, too strong, and the hint she left behind
  A('h13-bankje', 'staart', "Beppe's bankje", { type: 'reis', to: "Beppe's huis", at: [53.24027, 6.49470], r: 350, scene: 'h13-bankje' }, { built: true, added: true, scenes: ['h13-bankje'], lead: ['A', "Ik wil even naar Beppe's tuin. Thee zetten, uit haar pot. Jij hoeft niks te zeggen."] }),
  A('T3', 'staart', 'De trein naar Winschoten', { type: 'reis', to: 'Winschoten', at: [53.1444, 7.0356], r: 400, scene: 'T3', from: 4 }, { built: true, scenes: ['T3'],
    lead: ['A', 'Van Delfzijl met de trein naar Winschoten. Jelle geeft de juryleden daar op de kermis een proeverij.'] }),
  A('h13y-kermis', 'staart', 'De draaimolen draait door', { type: 'sideJob', job: 'kermisdraai', rounds: 3 }, { built: true, added: true,
    lead: ['T', "Op de kermis in de stad zoekt de exploitant een hand bij de draaimolen: instappen, draaien, uitstappen, en op het juiste moment op de knop. Drie ritten, dan weten we hoe Geerts tenten werken."],
    done: ['A', "Drie ritten zonder boze rij. Als Jelle morgen een kermis wil verstoren, weten wij waar de knop zit."] }),
  M('M16', 'staart', 'Nog eentje dan', 'kroegentocht', { built: true, reward: 600, loopbanen: ['kermis'],
    story: { intro: ['M16.1'], outro: ['M16.3', 'M16.4', 'M16.5', 'M16.6'], replay: ['M16.7'] }, scenes: ['M16.1', 'M16.2', 'M16.3', 'M16.4', 'M16.5', 'M16.6', 'M16.7'],
    lead: ['T', 'Durk en Douwe weten waar Jelle heen gaat. Volg ze langs Geerts drie tenten op de kermis in Winschoten, tot ze moe zijn.'] }),
  // #845: a between-step at the end of act 3: one free bumper-car ride on the Grote Markt (Kermis) before act 4.
  A('A2', 'staart', 'De kermisrit', { type: 'kermis' }, { built: true, loopbanen: ['kermis'],
    lead: ['A', "De kermis in Stad staat nog op de Grote Markt. Eén ritje in de botsauto's, dan rijden we door naar het zuiden."] }),
  M('M17', 'zuid', 'Open, dicht', 'bruggen', { built: true, reward: 700,
    story: { intro: ['M17.1'], outro: ['M17.3', 'M17.5'], replay: ['M17.4'] }, scenes: ['M17.1', 'M17.2', 'M17.3', 'M17.5', 'M17.4'],
    lead: ['A', 'Eerst de mosterd. Edzo bedient elf bruggen in Veendam: vaar voor Jelles mosterdschip uit, dan sluit hij de bruggen achter je.'] }),
  A('h14y-brug', 'zuid', 'Een dienst aan het Damsterdiep', { type: 'sideJob', job: 'brugdienst', rounds: 2 }, { built: true, added: true,
    lead: ['A', "Edzo zegt dat bruggen openen een vak is. Brugdienst Damsterdiep zoekt een invaller: open als er boten wachten, sluit voordat het verkeer te lang staat. Twee diensten."],
    done: ['T', "Niemand heeft geklaagd. Edzo zou trots zijn, of hij zou zeggen dat het een beetje druilerig ging."] }),
  M('M18', 'zuid', 'Wie draaide de camera\'s uit?', 'wiebelwerk', { built: true, reward: 600,
    story: { intro: ['M18.1'], outro: ['M18.4'], replay: ['M18.5'] }, scenes: ['M18.1', 'M18.2', 'M18.6', 'M18.7', 'M18.8', 'M18.9', 'M18.3', 'M18.4', 'M18.5'],
    lead: ['T', "Dan het bewijs. Grunn houdt ons voor de dieven; Wiebelwerk in de Stad beheert de museumcamera's. Het logboek moet laten zien dat Jelle de bal al had voor wij binnen waren."] }),
  A('h14y-melk', 'zuid', 'De melk blijft koud', { type: 'sideJob', job: 'melkrit', rounds: 2 }, { built: true, added: true,
    lead: ['T', "In de Veenkoloniën haalt Zuivel Noordpolder de melk op bij een paar boerderijen en de tank warmt onderweg op. Twee ritten, niet te langzaam en niet te wild."],
    done: ['A', "Ijskoud afgeleverd. Dit rijdt rustiger dan het Beleg, en het levert meer op dan karton."] }),
  A('J5', 'zuid', 'Een wielklem in Stadskanaal', { type: 'reis', to: 'Stadskanaal', at: [52.98891, 6.94985], r: 400, scene: 'J5' }, { built: true, scenes: ['J5'], lead: ['T', 'De Escapade staat in Stadskanaal en heeft een gele klem om een wiel. Ik wil weten wie dat heeft aangevraagd. Ik denk het te weten.'] }),
  M('M19', 'zuid', 'Stoom', 'stoom', { built: true, reward: 800,
    story: { intro: ['M19.1'], outro: ['M19.3'], replay: ['M19.4'] }, scenes: ['M19.1', 'M19.2', 'M19.3', 'M19.4'],
    lead: ['A', 'Dan de jury: wie de jury koopt, hoeft niet te winnen. In Jelles stilstaande stoomtrein in Veendam zitten de laatste juryleden vast. Rij hem naar Wildervank.'] }),
  // the platform (#1383 H14): they go different ways and miss each other by a minute; no quarrel, a card with a cow and a gesture at the window
  A('h14-perron', 'zuid', 'Het perron', { type: 'reis', to: 'Station Veendam', at: [53.105, 6.8863], r: 250, scene: 'h14-perron' }, { built: true, added: true, scenes: ['h14-perron'], lead: ['T', 'De stoomtrein is klaar. Ik loop nog even langs het station in Veendam.'] }),
  A('h14-kanaal', 'zuid', 'Het kanaalfeest', { type: 'reis', to: 'de kade in Stadskanaal', at: [52.993, 6.956], r: 300, scene: 'h14-kanaal' }, { built: true, added: true, scenes: ['h14-kanaal'],
    lead: ['T', "In Stadskanaal is vanmiddag het kanaalfeest. De weg naar Ter Apel loopt erlangs. Eén kop koffie, dan door."] }),
  A('h14-terapel', 'zuid', 'Kartonnen kanonnen', { type: 'reis', to: 'het dorpsveld van Ter Apel', at: [52.8764, 7.0619], r: 300, scene: 'h14-terapel' }, { built: true, added: true, scenes: ['h14-terapel'],
    lead: ['A', "Berend wacht op het dorpsveld bij Ter Apel met de kanonnen en de bus. Vandaar naar Bourtange."] }),
  // the bus to Bourtange: the goal is the place (storyreis.js, akte 2's travel steps); the trip talk is the beat's (reisbeats.js)
  A('T4', 'zuid', 'De bus naar Bourtange', { type: 'reis', to: 'Vesting Bourtange', at: [53.0069, 7.1914], r: 350, scene: 'T4.3', from: 0 }, { built: true, scenes: ['T4.1', 'T4.2', 'T4.3', 'T4.4'],
    lead: ['T', 'Jelle komt met zijn mannen naar het Beleg van Bourtange. Berend heeft veertig man, vijftien kartonnen kanonnen en een bus. Hij wacht in het bos bij Ter Apel.'] }),
  M('M20', 'zuid', 'Het beleg van Bourtange', 'beleg', { built: true, reward: 1200,
    story: { intro: ['M20.1'], outro: ['M20.5'], replay: ['M20.6'] }, scenes: ['M20.1', 'M20.2', 'M20.3', 'M20.4', 'M20.5', 'M20.6'],
    lead: ['A', 'Het Beleg van Bourtange begint om negen uur. Jelle komt, en de bal reist met hem mee. Haal hem terug, voordat hij hem aan zijn oma geeft.'] }),
  M('M21', 'zuid', 'Iedereen heeft een rode auto gezien', 'fjord', { built: true, reward: 1100, player: 'anita', solo: true,
    story: { intro: ['M21.1'], outro: null, replay: ['M21.5'] }, scenes: ['M21.1', 'M21.2', 'M21.3', 'M21.4', 'M21.5', 'M21.6'],
    lead: ['A', 'De Escapade staat op een goederentrein richting Ljouwert. Ik haal hem terug. Alleen.'] }),
  // het slot (verhaal-eind, 21-11; canon eigenaar 11-12): de wagen ontdekken en samen bouwen (F1, F2), Oma's recept op papier (F3), Jelle en Mem achteraan de rij (F4),
  // het stel bij de wagen bij zonsondergang (F5), de speelbare epiloog (h16-vrijdag, h16-bankje), de kaart (F6, na M30);
  // activiteiten zonder beloning, met migratie voor oude saves (added: true, zie storyarc.js ADDED_STEPS)
  A('F1', 'ontzet', 'Een wagen langs de weg', { type: 'reis', to: 'een zandweg bij Zuidhorn', at: [53.2490, 6.4150], r: 500, scene: 'F1' }, { built: true, added: true, scenes: ['F1'], lead: ['A', 'Langs een zandweg bij Zuidhorn staat een aanhanger met een luik en een bordje: te koop. Ik wil hem zien. Even.'] }),
  M('M22', 'ontzet', 'Een luik erin', 'luik', { built: true, reward: 500, loopbanen: ['race'],
    story: { intro: ['M22.1'], outro: null, replay: ['M22.5'] }, scenes: ['M22.1', 'M22.2', 'M22.3', 'M22.4', 'M22.5'],
    lead: ['T', "Tinus' schuur bij Zuidhorn. Henk bouwt een luik in de Escapade: dan is het de snackwagen. Eerst de modder in, om de as te testen."] }),
  // H15: Tessa buys his grandfather's watch back in secret (object 4; it ends up in his cap in the quiet scene F5)
  A('h15-horloge', 'ontzet', 'Een horloge terug', { type: 'reis', to: 'de Herestraat', at: [53.21584, 6.56827], r: 250, scene: 'h15-horloge' }, { built: true, added: true, player: 'anita', scenes: ['h15-horloge'], lead: ['T', 'Ik ben even bij Henk. Ik heb het luik betaald met iets van mijn opa. Zeg het niet.'] }),
  // u40 (29-11): H15 speelbaar gemaakt met bijbaanrondes (storyarc_u40_h5h9h15.js)
  ...U40_H15_A,
  A('h15-jas', 'ontzet', "Beppe's soeppan", { type: 'reis', to: "Beppe's huis", at: [53.24027, 6.49470], r: 350, scene: 'h15-jas' }, { built: true, added: true, scenes: ['h15-jas'], lead: ['A', "Tante Aaltje ruimt Beppe's huis op. Ze vroeg naar jou. Ik ga mee en blijf bij de duiven."] }),
  ...U40_H15_B,
  A('h15-brief', 'ontzet', 'Post voor de heer en mevrouw', { type: 'home' }, { built: true, added: true, scenes: ['h15-brief'], lead: ['A', 'Er ligt post van de Commissie op de mat. Aan jullie allebei, staat er. Even naar huis.'], homeScene: { id: 'h15-brief', big: 'Post voor de heer en mevrouw', clock: 19.5, variant: 'brief' } }),
  ...U40_H15_C,
  A('F2', 'ontzet', 'De eerste bak', { type: 'reis', to: 'een loods in Hoogkerk', at: [53.2158, 6.4850], r: 450, scene: 'F2' }, { built: true, added: true, scenes: ['F2'], lead: ['T', "Het luik zit erin. Nu de eerste bak: een loods in Hoogkerk, een friteuse en Oma's beslag. Jij bakt, ik sleutel."] }),
  M('M23', 'ontzet', 'De colonne', 'colonne', { built: true, reward: 500,
    story: { intro: ['M23.1'], outro: ['M23.4'], replay: ['M23.5'] }, scenes: ['M23.1', 'M23.6', 'M23.7', 'M23.8', 'M23.2', 'M23.3', 'M23.4', 'M23.5'],
    lead: ['A', "Mem en Oma hebben de vrienden gebeld. We rijden samen naar de Grote Markt, vanaf Tinus' schuur."] }),
  M('M24', 'ontzet', "Er hangt iets Fries aan d'Olle Grieze", 'vlag', { built: true, reward: 600,
    story: { intro: ['M24.1'], outro: null, replay: ['M24.4'] }, scenes: ['M24.1', 'M24.2', 'M24.3', 'M24.4'],
    lead: ['T', 'Bert zit op de Grote Markt. Jelles Friese vlag hangt boven de plek van de snackwagen: laat Berts duif de vijf touwen doorpikken.'] }),
  A('h16y-suiker', 'ontzet', 'De laatste bieten', { type: 'sideJob', job: 'suikerbieten', rounds: 2 }, { built: true, added: true,
    lead: ['A', "Suikerhal Hoogkerk wil dat de laatste bieten voor het feest vandaag nog naar de fabriek gaan. Twee ritten met de vrachtwagen, voorzichtig in de bochten."],
    done: ['T', "De fabriek heeft alles. Nu kan niemand zeggen dat het feest geen suiker had."] }),
  M('M25', 'ontzet', 'Het bod viel tegen', 'bod', { built: true, reward: 600,
    story: { intro: ['M25.1'], outro: ['M25.4', 'M25.6'], replay: ['M25.5'] }, scenes: ['M25.1', 'M25.2', 'M25.3', 'M25.4', 'M25.6', 'M25.5'],
    lead: ['A', "Oma's keuken aan de Noorderhaven. Bak vannacht een proefronde eierballen met alle vijf de ingrediënten: morgen is het Ontzet."] }),
  A('h16y-school', 'ontzet', 'Alle studenten naar het Ontzet', { type: 'sideJob', job: 'schoolrit', rounds: 2 }, { built: true, added: true,
    lead: ['T', "Studentenvervoer Westerkwartier zoekt een chauffeur: alle studenten willen bij het Ontzet staan. Twee ritten, halte voor halte, rustig rijden."],
    done: ['A', "Alle studenten op tijd en niemand heeft de bel gemist. Nu hoeft alleen de stad nog bevrijd."] }),
  M('M26', 'ontzet', 'Ontzet, net als in 1672', 'ontzet', { built: true, reward: 4000,
    story: { intro: ['M26.1', 'M26.2'], outro: ['M26.18', 'M26.19', 'M26.20', 'M26.7', 'M26.17', 'M26.8'], replay: ['M26.9'] }, scenes: ['M26.1', 'M26.2', 'M26.3', 'M26.14', 'M26.15', 'M26.16', 'M26.4', 'M26.5', 'M26.6', 'M26.10', 'M26.11', 'M26.12', 'M26.13', 'M26.18', 'M26.19', 'M26.20', 'M26.7', 'M26.17', 'M26.8', 'M26.9'],
    lead: ['A', 'De Grote Markt, het Gronings Ontzet. Win met de beste eierbal, hou de kraam heel en houd Jelle voor drie uur bij de notaris vandaan.'] }),
  A('F3', 'ontzet', 'Het recept op papier', { type: 'reis', to: 'de Noorderhaven', at: [53.21987, 6.55875], r: 250, scene: 'F3' }, { built: true, added: true, scenes: ['F3'], lead: ['A', 'Oma belde. Of we naar haar keuken komen, allebei, met een pen. Mem is er ook.'] }),
  A('F4', 'ontzet', 'Foar mem, achteraan de rij', { type: 'reis', to: 'de Vismarkt', at: [53.21974, 6.56862], r: 250, scene: 'F4' }, { built: true, added: true, scenes: ['F4'], lead: ['A', 'Ochtend bij de Vismarkt: het luik is open, de rij staat er al. En achteraan staat iemand die we kennen.'] }),
  A('F5', 'ontzet', 'Een avond voor twee', { type: 'reis', to: 'de kade aan de Noorderhaven', at: [53.21987, 6.55875], r: 250, scene: 'F5' }, { built: true, added: true, scenes: ['F5'], lead: ['T', 'Vanavond aan de Noorderhaven. Ik heb een deken en twee eierballen. Zeg maar niks.'] }),
  // the playable epilogue (canon eigenaar 11-12): an ordinary summer day two weeks later. The van is open on the Vismarkt and people the player knows come by
  // (h16-vrijdag); then Tammo drives to the last bench of Grunn at Beppe's house (h16-bankje). E then plays the finale card and the credits; after that the world is free.
  A('h16-vrijdag', 'ontzet', 'Een gewone vrijdag', { type: 'reis', to: 'de Vismarkt', at: [53.21974, 6.56862], r: 250, scene: 'h16-vrijdag' }, { built: true, added: true, scenes: ['h16-vrijdag'],
    lead: ['A', 'Gewone vrijdag. Het luik moet om elf uur open op de Vismarkt, en jij hebt de sleutel.'] }),
  A('h16-bankje', 'ontzet', 'Het laatste bankje', { type: 'reis', to: "het bankje bij Beppe's huis", at: [53.24027, 6.49470], r: 350, scene: 'h16-bankje' }, { built: true, added: true, player: 'tammo', scenes: ['h16-bankje'],
    lead: ['T', "Ik rij nog even naar de westgrens, naar het bankje van Beppe. Voor het donker ben ik terug."] }),
  A('E', 'ontzet', 'Epiloog en slot', { type: 'epilogue' }, { built: true, scenes: ['E1', 'E2', 'E3'] }),

  // --- Deel 4: Nazomer (Loppersum en Bourtange, ma 14 - za 19 september), after the finale card ------------------
  M('M27', 'nazomer', 'Inpakken', 'inpakken', { built: true, reward: 400,
    story: { intro: ['M27.1'], outro: ['M27.3'], replay: ['M27.4'] }, scenes: ['M27.1', 'M27.2', 'M27.3', 'M27.4'],
    lead: ['A', 'Oma Trijntje belde: Willemien in Loppersum, elke woensdag vaste klant bij het luik, moet even uit haar huis. Het wordt verbouwd. Wij helpen inpakken. Gewoon dozen.'] }),
  M('M28', 'nazomer', 'De wisselwoning', 'wisselwoning', { built: true, reward: 400,
    story: { intro: ['M28.1'], outro: ['M28.3'], replay: ['M28.4'] }, scenes: ['M28.1', 'M28.2', 'M28.3', 'M28.4'],
    lead: ['T', 'De dozen staan in de verhuisbus. Willemien zit voorin met de kat. Rustig rijden, naar de wisselwoning aan de rand van het dorp.'] }),
  M('M29', 'nazomer', 'Terug', 'terug', { built: true, reward: 500, loopbanen: ['podium'],
    story: { intro: ['M29.1'], outro: ['M29.3'], replay: ['M29.4'] }, scenes: ['M29.1', 'M29.2', 'M29.3', 'M29.4'],
    lead: ['A', 'Willemien appte: het huis is klaar. Of we haar terugbrengen. Er is een buurtfeest op het erf.'] }),
  // the road to Bourtange: the goal is the place (storyreis.js); the trip talk is the beat's (reisbeats.js)
  A('T5', 'nazomer', 'De weg naar Bourtange', { type: 'reis', to: 'Vesting Bourtange', at: [53.0069, 7.1914], r: 350, scene: 'T5.2', from: 0 }, { built: true, scenes: ['T5.1', 'T5.2', 'T5.3'],
    lead: ['T', "Berend belde: één proefbeleg in Bourtange, zaterdag, met iedereen van Oma's lijstje. Hij wacht bij een hooiberg op de heide."] }),
  M('M30', 'nazomer', 'Het proefbeleg', 'proefbeleg', { built: true, reward: 1500, loopbanen: ['golf'],
    story: { intro: ['M30.1'], outro: ['M30.6'], replay: ['M30.7'] }, scenes: ['M30.1', 'M30.2', 'M30.3', 'M30.4', 'M30.5', 'M30.6', 'M30.7'],
    lead: ['A', 'Het proefbeleg van Bourtange. Zeven vrienden, vier fronten en één bisschop die niet graag wint.'] }),
  A('F6', 'nazomer', 'De kaart op het luik', { type: 'reis', to: 'de Vismarkt', at: [53.21974, 6.56862], r: 250, scene: 'F6' }, { built: true, added: true, noSkip: true, scenes: ['F6'], lead: ['A', 'De Vismarkt, ochtend. Ik heb een kaart van de provincie en een stift. Wedstrijd.'] }),
];

// De loopbaanhoofdstukken H6, H7, H8 en H10 als speelbare diensten (storyarc_loopbanen.js): elk blok komt achter zijn bestaande stap.
for (const [after, blok] of Object.entries(LOOPBAAN_BLOKKEN)) STEPS.splice(STEPS.findIndex((x) => x.id === after) + 1, 0, ...blok);
// Verhaaldiepte H5, H6 en H12 (29-11, storyarc_depth_h5h6h12.js): vijftien hoofdlijnstappen, elk blok achter zijn ankerstap.
for (const [after, blok] of Object.entries(diepteBlokken(FLAT_AT))) STEPS.splice(STEPS.findIndex((x) => x.id === after) + 1, 0, ...blok);
import { LOOPBAAN_BLOKKEN } from './storyarc_loopbanen.js';
// Verhaaldiepte H7, H8 en H15 (29-11, storyarc_depth_service_ships.js): elk blok komt achter zijn bestaande stap, voor de loopbaanketens van dezelfde plek.
for (const [after, blok] of Object.entries(DIEPTE_BLOKKEN_DW)) STEPS.splice(STEPS.findIndex((x) => x.id === after) + 1, 0, ...blok);
import { DIEPTE_BLOKKEN as DIEPTE_BLOKKEN_DW } from './storyarc_depth_service_ships.js';
// De verdieping van H10, H11, H16 en de loopbaan Lucht (29-11, storyarc_depth_city_air.js): elk blok komt achter zijn bestaande stap.
import { DIEPTE_BLOKKEN as DIEPTE_BLOKKEN_CA } from './storyarc_depth_city_air.js';
for (const [after, blok] of Object.entries(DIEPTE_BLOKKEN_CA)) STEPS.splice(STEPS.findIndex((x) => x.id === after) + 1, 0, ...blok);

// --- Stad Groningen (19-12, #1383): "het grootste dorp van het noorden", twee kan-stappen na de Euroborg-avond (d10x-avond) met elk een nieuw bijfiguur
// (docs/verhaal/nieuw/09-script-stad-gebied.md). Reisstappen zonder beloning of ontgrendeling, net als de verdieping van H10 zonder mootAfter: een oude save
// voorbij H10 krijgt ze als Kan in Te doen (kan-stap). Elke naam wordt in het lead-bericht aangekondigd. De zes zijverhalen van de stad staan in missionsdata_zij_gebied2.js.
export const STAD_STAPPEN = [
  A('h10s-straatkrant', 'staart', 'De Straatkrant van de Oosterparkwijk', { type: 'reis', to: 'een straat in de Oosterparkwijk', at: [53.22603, 6.58421], r: 250, scene: 'h10s-straatkrant' }, { built: true, added: true, scenes: ['h10s-straatkrant'],
    lead: ['A', 'In de Oosterparkwijk maakt Ria Mollema al dertig jaar met de hand een krant voor haar straat. Ze wil ons interviewen, want we zijn nieuw in de wijk. Wij wonen er niet eens.'] }),
  A('h10s-beiaard', 'staart', 'Een emmertje aan de Martinitoren', { type: 'reis', to: 'de voet van de Martinitoren', at: [53.21900, 6.56800], r: 200, scene: 'h10s-beiaard' }, { built: true, added: true, scenes: ['h10s-beiaard'],
    lead: ['T', 'Rikus zegt dat de beiaardier van de Martinitoren, Sieger Huizinga, verzoekjes aanneemt. Via een emmertje aan een touw. Rikus doet er elke week een in.'] }),
];
STEPS.splice(STEPS.findIndex((x) => x.id === 'd10x-avond') + 1, 0, ...STAD_STAPPEN);

// --- Westerkwartier en Gorecht (14-12, #1384; vervolg 19-12): "groen, rustig, vol gekheid", vijf kan-stappen na h7-toren met elk een nieuw bijfiguur (docs/verhaal/nieuw/09-script-westerkwartier.md).
// Reisstappen zonder beloning of ontgrendeling met migratie voor oude saves (added: true, mootAfter). Elke naam wordt in het lead-bericht van een bekende aangekondigd.
export const WESTERKWARTIER_STAPPEN = [
  A('h7-rotonde', 'romp', 'Een rotonde met twee namen', { type: 'reis', to: 'de rotonde bij Leek', at: [53.16, 6.38], r: 300, scene: 'h7-rotonde' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7-rotonde'],
    lead: ['T', 'Dries zegt dat zijn bus bij Leek drie keer om dezelfde rotonde rijdt, omdat twee dorpen er ruzie over hebben. De voorzitter van de heemkundekring meet hem elke dag. Ga maar kijken.'] }),
  A('h7-pannenkoekenschip', 'romp', 'Het schip dat niet vaart', { type: 'reis', to: 'de kade van het Leekstermeer', at: [53.18137, 6.42042], r: 300, scene: 'h7-pannenkoekenschip' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7-pannenkoekenschip'],
    lead: ['A', 'Beppe zegt dat aan het Leekstermeer een schip ligt dat nog nooit gevaren heeft. Er worden pannenkoeken gebakken en de schipper heet Hielke. Ik heb honger.'] }),
  A('h7-houtwal', 'romp', 'Een gedicht op de houtwal', { type: 'reis', to: 'het bankje langs de houtwal bij Niekerk', at: [53.22728, 6.35025], r: 300, scene: 'h7-houtwal' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7-houtwal'],
    lead: ['T', 'Dries kent de dorpsdichter van Niekerk, Hennie Zwiers. Hij zit elke middag op een bankje bij een houtwal. Even stil zitten, zegt Dries, daar is het voor.'] }),
  // vervolg (19-12, gebied 2): twee stappen erbij, nu ook in het Gorecht (Haren) en verder het Westerkwartier in (Grijpskerk)
  A('h7w-voortuin', 'romp', 'De voortuinen van Haren', { type: 'reis', to: 'een laan met voortuinen in Haren', at: [53.17142, 6.60464], r: 300, scene: 'h7w-voortuin' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7w-voortuin'],
    lead: ['A', 'Dries zegt dat de Voortuinencommissie van Haren een onpartijdige jury zoekt. De voorzitter heet Wietske Doornbos. Wij kennen daar niemand, dus wij zijn onpartijdig.'] }),
  A('h7w-carnaval', 'romp', 'Zomercarnaval in Grijpskerk', { type: 'reis', to: 'het dorpsplein van Grijpskerk', at: [53.26237, 6.30755], r: 300, scene: 'h7w-carnaval' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7w-carnaval'],
    lead: ['T', 'Dries zegt dat Grijpskerk in augustus carnaval viert. De prins heet Gosse Hoiting en hij zoekt een adjudant. Een cape heb ik niet. Ik ga toch kijken.'] }),
];
STEPS.splice(STEPS.findIndex((x) => x.id === 'h7-toren') + 1, 0, ...WESTERKWARTIER_STAPPEN);

// --- Side-story arcs per area (19-12, #1381 #1382): four optional steps, each the voiced introduction of an invented figure of a side arc (game/js/sidearcs.js;
// docs/verhaal/nieuw/09-script-zijbogen.md). Travel steps without reward or unlock, migrated for old saves (added: true, mootAfter) like their neighbours.
// Every name is announced in the lead message by someone the player already knows (Klaas, Hettie, Ypie, the bus driver of N7).
export const SIDEARC_STEPS_COAST = [
  A('h9g-jutter', 'staart', 'Het juttersboek', { type: 'reis', to: 'het haventje van Noordpolderzijl', at: [53.43292, 6.58250], r: 300, scene: 'h9g-jutter' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9g-jutter'],
    lead: ['T', 'Klaas belde vanuit Zoutkamp. In het haventje van Noordpolderzijl woont een jutter, Aukje. Ze heeft iets van hem gevonden en hij durft het niet zelf te halen.'] }),
  A('h9g-donker', 'staart', 'De man die het donker telt', { type: 'reis', to: 'de oever van het Lauwersmeer', at: [53.39702, 6.21934], r: 300, scene: 'h9g-donker' }, { built: true, mootAfter: 'M17', added: true, scenes: ['h9g-donker'],
    lead: ['A', 'Hettie zegt dat er aan het Lauwersmeer een man woont die het donker telt. Okke heet hij. Hij zoekt mensen die niet bang zijn voor stilte.'] }),
];
export const SIDEARC_STEPS_PLAINS = [
  A('h7g-winkel', 'romp', 'De winkel die naar je toe komt', { type: 'reis', to: 'het pleintje bij de kerk van Eenrum', at: [53.36265, 6.46122], r: 300, scene: 'h7g-winkel' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7g-winkel'],
    lead: ['A', 'Ypie zegt dat er op dinsdag een winkel naar Eenrum rijdt. Een hele winkel op wielen, van een man die Reinder heet. Ik wil zien wat hij heeft.'] }),
  A('h7g-pieper', 'romp', 'Een aardappel zonder naam', { type: 'reis', to: 'de akker langs de vaart in Wildervank', at: [53.07840, 6.86289], r: 300, scene: 'h7g-pieper' }, { built: true, mootAfter: 'M11', added: true, scenes: ['h7g-pieper'],
    lead: ['A', 'De buschauffeur van de streekbus rijdt elke dag langs de vaart in Wildervank. Daar woont een vrouw, Annechien, met een nieuwe aardappel en nog geen naam. Ze zoekt hulp.'] }),
];
// the jutter before the night in the bird hide, the dark-counter after it (keeps the milestone gaps of story_pace.js under 3.5 hours)
STEPS.splice(STEPS.findIndex((x) => x.id === 'h9-veer') + 1, 0, SIDEARC_STEPS_COAST[0]);
STEPS.splice(STEPS.findIndex((x) => x.id === 'h9-vogelhut') + 1, 0, SIDEARC_STEPS_COAST[1]);
STEPS.splice(STEPS.findIndex((x) => x.id === 'N7') + 1, 0, ...SIDEARC_STEPS_PLAINS);

// Kan-stappen (kwaliteitsronde 0.70, G12 #1460; #1357, #1359, #1360; besluit coördinator A2 optie a): in de twee gaten van het middenstuk (M10 tot M12
// en M15 tot M07, docs/kwaliteit-0.70/systemen/verhaal-kern.md) zijn deze reis- en dienststappen niet meer verplicht. Het verhaal gaat zonder ze door
// (storyarc.js nextStoryStep); ze blijven speelbaar via Te doen en Verhaal > Opdrachten en tellen mee als ze gespeeld zijn. Gekozen: stappen zonder
// nieuw bijfiguur dat later terugkomt, zonder ontgrendeling, beat, loopbaan, aankoop of hoofdstukmijlpaal, die geen kennismaking van een loopbaan
// zijn (career_chains_data.js rol H) en waar geen latere regel naar verwijst; de Jelle-ontmoetingen en de momenten van Tammo en Tessa blijven verplicht.
// scripts/story_elective_test.mjs bewaakt die regels, de savemigratie en de pacing. Stapveld `elective` (alleen via deze lijst): zodra het verhaal
// voorbij de plek is, staat de stap open in Te doen en Verhaal > Opdrachten; de speler kiest hem daar en dan telt hij als elke andere stap.
export const ELECTIVE_STEP_IDS = Object.freeze([
  // M10 tot M12: voetbal bij De Hoekers, de streekbus, de toren van Bedum, Wiebe en Lammert
  'h6d-tactiek', 'h6d-invaller', 'h6d-hilbrand', 'N7', 'h7-toren', 'd7x-megafoon', 'd8x-heup', 'd8x-eerstevaart',
  // M15 tot M07: de rondgang langs de Waddenkust, de wijkagent en de Euroborg-avond
  'h9-kip', 'h9-afslag', 'h9-zeehonden', 'h9-dijkgraaf', 'h9-veer', 'd10x-tjeerd', 'd10x-wijkronde', 'd10x-avond',
  // Westerkwartier en Gorecht (#1384): de rotonde, het pannenkoekenschip en de houtwal
  'h7-rotonde', 'h7-pannenkoekenschip', 'h7-houtwal',
  // zijbogen per gebied (#1381 #1382): de kennismaking met de jutter, de donkerteller, de rijdende winkel en de aardappelteler
  'h9g-jutter', 'h9g-donker', 'h7g-winkel', 'h7g-pieper',
  // gebied 2 (19-12, #1383, #1384): de voortuinen van Haren, het zomercarnaval van Grijpskerk, de Straatkrant en de beiaardier
  'h7w-voortuin', 'h7w-carnaval', 'h10s-straatkrant', 'h10s-beiaard',
]);
for (const s of STEPS) if (ELECTIVE_STEP_IDS.includes(s.id)) s.elective = true;

// what Tammo and Tessa are after, per part ("Wat weten we?")
export const WHY = {
  kop: 'Tammo en Tessa weten niet wat ze willen, maar wel dat ze elkaar niet kwijt willen. Eerst geld verdienen en werk vinden, voordat iemand anders alles opkoopt.',
  romp: "Een recept van 1953 om eerlijk te winnen: Oma Trijntjes vijf ingrediënten van vijf vrienden. Jelle koopt ze op.",
  staart: 'Jelle koopt de haven, het graan en de jury. Tammo en Tessa proberen van alles en merken dat ze samen sterker zijn.',
  zuid: 'De bal terughalen van Jelle, voordat hij hem in Bourtange aan zijn oma geeft. Eerst het bewijs dat hij hem al had, dan de jury. Samen, ook als het schuurt.',
  ontzet: 'Het Ontzet winnen met de beste eierbal en de snackwagen een standplaats geven. Jelle zit ons op de hielen.',
  nazomer: "De wagen groeit. Oma's familie heeft hulp nodig en Jelle bestelt stiekem eierballen.",
};

// Clues of "Wat weten we?": a clue shows once its step is done.
export const CLUES = [
  // mijlpaal 1 (H1, #1368): de eerste regel van "Wat weten we?", zichtbaar zodra de eerste dag af is (W1 is de laatste stap van H1)
  { step: 'W1', kind: 'hart', title: 'Niet kwijt', text: 'Tammo en Tessa weten niet wat ze willen, maar wel dat ze elkaar niet kwijt willen. Ze zijn net afgestudeerd, hebben geen werk en één rode auto: de Escapade.' },
  { step: 'M01', kind: 'taal', title: 'De complimentenladder', text: 'Een Stadjer geeft geen complimenten, hij klimt een ladder. Zes treden: Goidag, Goud, Valt mie nait of, Braid noar de zin, Kon minder en bovenaan niks meer. Berend zei "Goud": trede twee.' },
  { step: 'M01', kind: 'clue', title: 'Een Fries met een klomp', text: 'Berend: een Fries in een blauw colbert wilde zijn bakkie kopen. Contant, uit een klomp. In augustus.' },
  { step: 'M01', kind: 'clue', title: 'JelleWâld', text: 'In de chat typte JelleWâld: "dat famke yn it read: sa\'n leaf gesicht" (dat meisje in het rood, zo\'n lief gezicht). Tammo vond het niet leuk.' },
  { step: 'M02', kind: 'clue', title: 'De reuzen en de klomp', text: 'Sjabbe: de reuzen werken voor Jelle Terpstra, de Fries in het blauwe colbert. Hij betaalt alles contant uit een klomp, en een klomp is snel leeg: daarom halen ze pinautomaten uit de muur. Hij vroeg ook waar het museum alarmen heeft.' },
  { step: 'h12-hoving', kind: 'hart', title: 'De bal van Grunn', text: 'Tammo\'s opa stond in 1953 op de Grote Markt toen we hem wonnen. Hij huilde, en hij huilde nooit. Tammo zegt niks. Dat is ook een antwoord.' },
  { step: 'M03', kind: 'clue', title: 'Papieren wapens', text: 'Jelle kocht de rij en alle standplaatsen die vrijkomen, met regels, vergunningen en trucs. Alleen die van de winnaar blijft vrij.' },
  { step: 'M03', kind: 'clue', title: 'De bewaarder en de jury', text: 'Wie de Gouden Eierbal bewaart, zit de jury voor en tekent de uitslag. Is de bewaarder er niet, dan zit het oudste jurylid voor: Berend Bos. De bewaarder en vier juryleden gaan met Jelle op treinreis, en de koepel van de bal hangt onder een doek.' },
  { step: 'M04', kind: 'clue', title: 'Bewaker twee', text: 'Bewaker twee krijgt een eierbal voor zijn koekje. Een Fries in een blauw colbert telt de alarmen.' },
  { step: 'M05', kind: 'clue', title: 'Drie minuten', text: 'Sjoerd: om twaalf uur \'s nachts gaan de camera\'s van het museum drie minuten uit voor een update. Al sinds 2019.' },
  { step: 'h12-hoving', kind: 'hart', title: 'Eerst pakken, als bewaking', text: 'Als een ander hem pakt, is hij weg uit Stad. Dus pakken Tessa en Tammo hem eerst, en brengen ze hem terug na het Ontzet.' },
  { step: 'M06', kind: 'clue', title: 'De lege vitrine', text: 'Iemand was ons voor. Op het kussen: "Tige tank! – J." Jelle Terpstra belde live naar Nachtstreek: de bal is bij hem.' },
  { step: 'M06', kind: 'hart', title: 'Voor de grip', text: 'Tessa pakte zijn hand. "Voor de grip." Allebei zeiden ze het.' },
  { step: 'M07', kind: 'clue', title: 'Al het vet van Grunn', text: 'Jelle belde zelf: hij kocht al het vet van Grunn, voor één klomp. Zonder vet bakt niemand een eierbal, ook Oma niet. Dus pakten Tessa en Tammo de tankwagen.' },
  { step: 'M07', kind: 'hart', title: 'Iemand uit Friesland', text: 'Tessa kreeg weer een appje van iemand uit Friesland. Tammo vroeg of hij lang is.' },
  { step: 'M08', kind: 'clue', title: 'Gerda Terpstra, 1953', text: 'Oma Trijntje won in 1953. Tweede werd een Fries meisje: Gerda Terpstra, de mem van Jelle. Haar eierbal was beter. De jury wist het niet.' },
  { step: 'M08', kind: 'clue', title: 'Het lijstje van Oma', text: 'Het recept van 1953 had vijf dingen van vijf vrienden: vet, eieren, zout, meel en mosterd. Geesje heeft de eieren, Klaas het zout, de rest staat op het lijstje (Lammert, Roelfien en Edzo). Dijkstra van het ziekenhuis helpt ook. Jelle koopt alles op. Het lijstje hangt aan het prikbord: dat is het menu van de snackwagen.' },
  { step: 'M08', kind: 'hart', title: 'Niet tegen haar', text: 'Oma Trijntje: "Jij: één zin, hè. Niet zeventig jaar." Tammo zegt dat hij wel iets zegt. Oma: "Niet tegen haar."' },
  { step: 'M09', kind: 'clue', title: 'Een eierkoek per week', text: 'Jelle sloot de Dorpsweg en huurde een boer die dwars staat: een eierkoek per week, levenslang. Geesje: haar kippen hebben geen contract. Gerda Terpstra woonde in Ljouwert en belt Oma elk jaar op haar verjaardag.' },
  { step: 'M09', kind: 'hart', title: 'Boerendochter', text: 'Tessa is boerendochter: ze sorteerde eieren voor ze kon lezen en kent elke achterweg. Tammo wist het vijf jaar niet. Ze zei dat hij nooit naar de kippen vroeg.' },
  { step: 'M10', kind: 'clue', title: 'De bal is echt', text: 'Jelle draagt de Gouden Eierbal in een gouden koffer: "mijn juristen willen dat ik hem bij me draag". Hij chanteert met de museumbeelden van zijn bewaker: verlaat Grunn en de Snackprijs, dan verdwijnen ze.' },
  { step: 'M10', kind: 'hart', title: 'Mem wil niks', text: 'Mem is eenennegentig, zeventig jaar tweede. Jelle: "Mem wil niks. Daarom doe ik het." Tessa: "Dat klonk bekend."' },
  { step: 'M11', kind: 'clue', title: 'Een briefje van M.', text: 'In de kist op het skûtsje lag geen bal, maar een broodtrommel met een briefje in een oud handschrift: "Eet wat. Ik wil niks. – M." Jelle was een val aan het zetten. Tessa keek er te lang naar en zei niets.' },
  { step: 'M11', kind: 'clue', title: 'Lammerts haven', text: 'Klaas: de Eemshaven is Lammerts haven. Zijn vader danste in 1953 met Oma. Jelle zegt dat de haven van hem is. Dokter Dijkstra heeft een heli klaarstaan.' },
  { step: 'M11', kind: 'hart', title: 'De lange blik', text: 'Op de zandplaat, onder de sterren, keken ze elkaar te lang aan. Toen trilde haar telefoon. "Niks. Iemand uit Friesland." Tammo keek weg.' },
  { step: 'M12', kind: 'clue', title: 'Het koopboek', text: 'Jelle vloog met zijn koopboek boven de Dollard: acht plakjes, bij elk "Foar mem" met een hartje. Plakje vijf is de haven (container 4471, vannacht). Het laatste is de bewaarder: bij de notaris, om drie uur.' },
  { step: 'M12', kind: 'hart', title: 'Duiven luisteren naar Tammo', text: 'Dijkstra: Trijntje zegt dat duiven naar Tammo luisteren. Hij hing aan de lier, floot, en de ballon zat vol duiven. Tessa vroeg het hem eerst. "Dank je dat je het vraagt."' },
  { step: 'M13', kind: 'clue', title: 'Een stek aan de kade', text: 'Container 4471 voer leeg weg. Lammert: als ze ooit een wagen hebben, staat hij aan zijn kade. Een stek. Sjabbe: een havenkantoor is een pand, en dat kun je zelf beheren. Jelle koopt panden.' },
  { step: 'M13', kind: 'hart', title: 'Twee bedden', text: 'Lammerts havenkantoor heeft twee bedden. Tammo zei niks en keek naar zijn schoenen. "Dat gezicht betekent: prima." "Klopt."' },
  { step: 'M14', kind: 'clue', title: 'Inboedel', text: 'Jelle kocht Lammerts huurschuld; zijn deurwaarder zou het woonschip met het vet erin nemen. Trijntje tekende om vijf voor acht. Jelle: "Mijn juristen vinden dat u te hard rijdt."' },
  { step: 'M14', kind: 'hart', title: 'Dat is de wind', text: 'Tammo: "Je ziet er goed uit met wind." Tessa: "Wat bedoelde je dan?" Tammo: "Dat bedoelde ik wel." Hij was rood. Dat was de wind.' },
  { step: 'M15', kind: 'clue', title: 'Levenslang eierballen', text: 'Het spandoek joeg twee van de vier juryleden weg, en Roelfien gaf grof meel voor Oma. Jelle stuurde een bedankbriefje: zijn proeverij was uitverkocht. Hij liet zijn gouden koffer geen seconde los.' },
  { step: 'M16', kind: 'clue', title: 'Maandag in Veendam', text: 'Durk, na een gelijkspel in de botsauto: Jelle rijdt maandag naar Veendam voor de mosterd. De bal gaat mee, in de koffer onder het kussen van de limo.' },
  { step: 'M16', kind: 'hart', title: 'Gebotst', text: 'Tessa trok hem in de botsauto naar zich toe. Daarna zeiden ze: "Goed. Maandag dan." Op de dijk zeiden ze nog: "Moi." "…Moi."' },
  // Akte 4
  { step: 'M17', kind: 'clue', title: 'De grove mosterd', text: 'De grove mosterd is gered: het mosterdschip liep vast voor brug elf. Jelle kocht de fanfare weg, maar Edzo floot.' },
  { step: 'M17', kind: 'clue', title: 'Middernacht', text: 'Edzo: een webbureau in Veendam werkt alles om middernacht bij. Ook de bruggen. Tammo: net als de museumcamera\'s.' },
  { step: 'M17', kind: 'clue', title: 'Open of dicht', text: 'Jelle belde vanuit zijn limo: zijn vastzittende schip is "een overtreding". Edzo: "Open of dicht. Nooit allebei. Vandaag dicht."' },
  { step: 'M17', kind: 'hart', title: 'Geen woord', text: 'Na Edzo keek Tammo naar Tessa, en Tessa naar het water. Niemand zei iets over de botsauto.' },
  { step: 'M18', kind: 'clue', title: 'Tien dagen vóór de kraak', text: 'In het logboek van Wiebelwerk: tien dagen vóór onze kraak stond de update op elf minuten, aangevraagd door Us Mem Snacks. Zijdeur om 00:03, pas van bewaker twee, gasten D en D.' },
  { step: 'M18', kind: 'clue', title: 'Een leeg museum', text: 'Mevrouw Hoving\'s pas werd tien dagen vóór onze kraak geblokkeerd. Jelle had de bal al. Tessa printte het logboek.' },
  { step: 'M18', kind: 'clue', title: 'Twee Stadjers in het zwart', text: 'In Grunn zeggen ze dat twee Stadjers in het zwart het museum leegroofden: Tammo en Tessa. Het logboek is hun bewijs.' },
  { step: 'M18', kind: 'hart', title: 'Het logboek', text: 'Tessa wilde het logboek van Wiebelwerk zien. Tammo vroeg waarom. Zij vond het leuk dat hij het wilde weten.' },
  { step: 'M18', kind: 'hart', title: 'Een jas in augustus', text: 'Mem belde Tessa: dinsdag naar Bourtange, Jelle komt ook. Tammo hoorde alleen over de jas. Tessa vertelde de rest niet.' },
  { step: 'M19', kind: 'clue', title: 'Eén van vijf', text: 'Eén jurylid stapte uit. Een ander tekende voor levenslang eierballen: dat is van Jelle. De bewaarder blijft in de trein, dus Berend zit voor.' },
  { step: 'M19', kind: 'clue', title: 'Vrijdag, drie uur', text: 'Berend: is de bewaarder er niet, dan zit het oudste jurylid voor (Berend, sinds 1982). Vrijdag om drie uur schrijft Jelle zich bij de notaris in als bewaarder en tekent hij de uitslag zelf.' },
  { step: 'M19', kind: 'hart', title: 'Een trein in een station', text: 'Tammo: "Ik heb een trein bestuurd." Tessa: "Je hebt hem in een station gezet."' },
  { step: 'M20', kind: 'clue', title: 'Een moeder', text: 'Mem nam de bal van Jelle af in de kruitkelder van Bourtange. "Er is geen overeenkomst, jonge. Er is een moeder." Jelle: "Dit is nog niet voorbij."' },
  { step: 'M20', kind: 'clue', title: 'Tige tank! – J.', text: 'Het briefje is van Jelle: hij schrijft overal een bedankje bij. De Escapade stond niet meer op de parkeerplaats. Er lag een klomp.' },
  { step: 'M20', kind: 'hart', title: 'Jij zegt nooit iets', text: 'Tessa sprak al weken met Mem en zei het niet. Tammo vroeg het niet. "Jij zegt nooit iets!" zeiden ze allebei.' },
  { step: 'M21', kind: 'clue', title: 'De auto of de bal', text: 'Op de wagon moest Tessa kiezen. Ze koos de auto. De beleggers sprongen met de bal naar een limo. Op de bijrijdersstoel: "Tige tank foar de bal. – J."' },
  { step: 'M21', kind: 'hart', title: 'Elke keuze faalt', text: 'Tammo kon de vrienden niet bij elkaar houden. Zijn zinnen kwamen er niet goed uit. Beiden zijn alleen, en beiden gaan naar Tinus\' schuur.' },
  { step: 'M22', kind: 'hart', title: 'Famke', text: 'Tessa komt van een erf bij Siddeburen. Mem kocht er eieren en nam haar elke zomer mee naar Ljouwert. Ze vertelde het nooit: het was van haar alleen. "Nu is het ook van jou. Ik ben gebleven."' },
  { step: 'M22', kind: 'clue', title: 'Het horloge van opa', text: 'Tammo verkocht het horloge van zijn opa, via Bert, voor het luik. Het liep vijf minuten voor.' },
  { step: 'M23', kind: 'clue', title: 'Jelles bruggenvergunningen', text: 'Jelle gaf elke brug op de route een evenementenvergunning om de colonne te splitsen. Edzo opende ze met zijn eigen sleutel. De colonne is een evenement zonder vergunning: Jelle stuurt een rekening.' },
  { step: 'M24', kind: 'clue', title: 'Jelles eigen vergunning', text: 'Jelle stuurde een rekening en een vergunning in drievoud: evenement "Foar Mem", Oude Boteringestraat, vanaf half drie, gesloten voor verkeer. De derde kopie is voor ons. Op een evenement staat een kraam, een limo niet.' },
  { step: 'M25', kind: 'clue', title: 'De notaris', text: 'Morgen om drie uur laat Jelle zich bij de notaris in de Oude Boteringestraat inschrijven als nieuwe bewaarder, met de bal. Dan tekent hij zelf de uitslag. Wij houden hem tegen.' },
  // Deel 4
  { step: 'M27', kind: 'hart', title: 'Twee jonge vrouwen op een fiets', text: 'Een foto uit 1953, in een la in Loppersum: Trijntje en Willemiens oma op een fiets, onderweg naar Stad voor de prijs. Tegen de wind in.' },
  { step: 'M28', kind: 'hart', title: 'Zonder praatje', text: 'Rikus draaide een nummer zonder praatje, voor iedereen die even ergens anders slaapt. Willemien: "Ik geloof het als ik het zie. Dat is niet boos. Dat is Gronings."' },
  { step: 'M29', kind: 'hart', title: 'Voor de grip', text: 'Op het erf in Loppersum vroeg Tessa of Tammo wilde dansen. Hij zei nee. Toen zei hij: "Voor de grip."' },
  { step: 'M30', kind: 'clue', title: 'Dan is winnen verkeerd', text: 'Berend won het proefbeleg van Bourtange, voor het eerst in veertig jaar. Hij zegt dat het verkeerd voelt. Volgend jaar verliest hij weer.' },
  { step: 'M30', kind: 'hart', title: 'Zes woorden', text: '"Thuis is waar de kar staat." Zes woorden, zei Tessa. Kon minder. Elke zomer rijdt de snackwagen één ronde.' },
  { step: 'M30', kind: 'clue', title: 'De wereld ligt open', text: 'Geesje heeft bieten die tot aan de weg staan, in Veendam zoeken ze een aanvalster, Sjabbe heeft een leeg pand en Willemien wil een tweede wagen. Jelle wacht tot de panden goedkoper worden.' },
  { step: 'M26', kind: 'clue', title: 'De oudste aanvraag', text: 'Jelles eigen verordening: de oudste aanvraag gaat voor, en bij gelijke aanvragen werken de aanvragers samen. In 1953 dienden Oma Trijntje en Mem op dezelfde dag in. Mem scoorde hoger. Oma Trijntje zei het hardop en Jelle zette zijn zonnebril af.' },
  { step: 'M26', kind: 'hart', title: 'Kus!', text: 'Iemand riep "Kus!" op de Grote Markt. Tessa zei "Straks." en Tammo zei "Kon minder." Berend telt pas als het gebeurt.' },
  // H11 tot en met H16 (28-11): wat het logboek weet na de nieuwe stappen
  { step: 'h11-mem', kind: 'hart', title: 'Een appje uit Friesland', text: 'Mem is Gerda Terpstra, de oma van Jelle, en ze appt Tessa: "Pas op dysels, famke." Tessa vertelde het Tammo niet. Geen ruzie: een klein geheim, met een jas erbij.' },
  { step: 'h11-inschrijving', kind: 'clue', title: 'Ingeschreven', text: 'Jelle stempelde hun inschrijving voor de Snackprijs zelf, met een kleine zucht. Zonder wagen vervalt de inschrijving.' },
  { step: 'h12-hoving', kind: 'clue', title: 'Onder het doek', text: 'De Gouden Eierbal staat onder een doek in het museum. Mevrouw Hoving gaat met Jelles trein op reis. Wie de bal bewaart, tekent de uitslag.' },
  { step: 'h12-henk', kind: 'hart', title: 'De ladder en de plattegrond', text: 'Henk Pol, de zwager van Berend, bouwt het plan. Tammo houdt de ladder, Tessa leest de plattegrond. Eén koekje.' },
  { step: 'h13-bankje', kind: 'hart', title: 'Zeg het niet te laat', text: "Thee uit de pot van Beppe op haar bankje, te sterk, zoals zij hem zette. Tammo weet nog wat ze zei: \"Zeg het niet te laat.\" Wat, zei ze er niet bij." },
  { step: 'h14-perron', kind: 'hart', title: 'Een minuut te laat', text: 'Op het perron van Veendam hield ze een kaartje van een koe tegen het raam: "Waar ben je?" Hij kwam een minuut te laat. Ze appten: hier, en: morgen.' },
  { step: 'h15-horloge', kind: 'hart', title: 'Een horloge terug', text: 'Tessa kocht het horloge van Tammo\'s opa stiekem terug bij Sjabbe. Ze zei dat hij het niet moest horen.' },
  { step: 'h15-jas', kind: 'hart', title: 'De soeppan', text: "Tante Aaltje gaf Tammo de soeppan van Beppe: \"als hij ergens kookt\". Tessa zegt dat hij past op de plank boven het luik." },
  { step: 'h15-brief', kind: 'clue', title: 'De heer en mevrouw Wierenga-Mulder', text: 'Jelle stuurde een brief aan "de heer en mevrouw Wierenga-Mulder": hij denkt dat ze getrouwd zijn. Bezwaartermijn: zes weken, helaas drie dagen.' },
  { step: 'h16-oudwoude', kind: 'hart', title: 'Houd elkaar vast', text: "Beppe ging 's nachts, rustig. In Oudwoude pakte Tessa zijn hand en hij liet niet los. Op haar tafel lag een briefje: \"Houd elkaar vast. – B.\" Tammo zei: \"Dag, beppe.\"" },
  // het slot (F1 tot en met F6): wat het logboek erbij weet; de wagen heeft hier nog geen naam (die staat pas op het luik van M22)
  { step: 'F1', kind: 'hart', title: 'Een bierviltje met een luik', text: 'Tessa tekende twaalf dagen geleden een snackwagen op een bierviltje en zei dat het een tekening was. Langs een zandweg bij Zuidhorn stond het luik, aan een hek. Het komt in de Escapade.' },
  { step: 'F2', kind: 'hart', title: 'Smaken en rijden', text: 'Tessa kan de eierbal laten smaken, Tammo kan de wagen laten rijden. Alleen kunnen ze het allebei niet. Dus blijven ze bij elkaar.' },
  { step: 'F3', kind: 'clue', title: 'Het recept op papier', text: "Oma Trijntje schreef het recept van 1953 voor het eerst op en liet Tammo en Tessa allebei tekenen, met Durk en Douwe als getuigen. De wagen en het recept zijn van hen: Tam & Tes is een zaak. Op de kaart staan twee eierballen: het recept van Oma en De Gerda, naar Mem." },
  { step: 'F4', kind: 'clue', title: 'Achteraan de rij', text: "Jelle stond zonder limo achteraan de rij. Mem zei: \"Het gaat om de snacks, jonge. Niet om winnen.\" Hij bracht haar mosterd van 1953 en hun vergunning voor de Vismarkt, zelf gestempeld, zonder bezwaartermijn. Volgende zomer staat hij aan de overkant. Eerlijk." },
  { step: 'F5', kind: 'hart', title: 'Een avond voor twee', text: "Zonsondergang aan de kade. De soeppan van Beppe op de plank boven het luik, het horloge van opa in zijn pet, haar handschoen weer in haar zak. De koeienbel hing aan het luik en de duif draaide rondjes." },
  { step: 'F5', kind: 'hart', title: 'Vijf woorden', text: "\"Ik wil bij jou blijven.\" \"Dat bedoelde ik ook.\" Een kus, kort. \"Zijn we nu een stel?\" \"Een stel met een wagen.\" Kon minder. Kon veel minder." },
  { step: 'h16-vrijdag', kind: 'clue', title: 'Een gewone vrijdag', text: "Twee weken later. Het luik gaat om elf uur open. Berend eet in plaats van te proeven, Henk hoort het luik piepen en Hoofdagent Wolthuis vindt de vergunning in orde. Aan de overkant is Jelle twintig cent goedkoper." },
  { step: 'h16-bankje', kind: 'hart', title: 'Het laatste bankje', text: "Tammo bracht Beppe twee eierballen, op het laatste bankje van Grunn. \"We zijn samen. Je wist het al.\" De duif mocht er een." },
  { step: 'F6', kind: 'clue', title: 'Eenenveertig tegen één', text: 'Op de kaart van de provincie staan eenenveertig rode stippen voor Us Mem Snacks en één blauwe voor de Vismarkt. Jelle belde: wedstrijd. Alles blijft open.' },
];
// the u40 steps (29-11) of H5, H9 and H15; an import is hoisted, so it sits down here and does not shift the line references of the specs
import { U40_H5, U40_H9, U40_H15_A, U40_H15_B, U40_H15_C } from './storyarc_u40_h5h9h15.js';

