// Schrijft de YouTube-teksten voor de gameplaytrailer van 30-11 (beschrijving met hoofdstukken, tags, titel, thumbnail-voorstel).
//   node scripts/trailer/gen_youtube30.mjs --plan=<gameplay30.json> --tijdlijn=<tijdlijn.json> --out=<map>
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const plan = JSON.parse(fs.readFileSync(opt('plan'), 'utf8'));
const tl = JSON.parse(fs.readFileSync(opt('tijdlijn'), 'utf8'));
const out = path.resolve(opt('out', '.'));
fs.mkdirSync(out, { recursive: true });
const ts = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// hoofdstukken: begin op 00:00, elk minstens 10 s (eis van YouTube)
const ch = [{ t: 0, naam: 'Moi, Grunn' }];
plan.entries.forEach((e, i) => { if (e.chapter) ch.push({ t: tl[i].start, naam: e.chapter }); });
const eind = tl[tl.length - 1].start;
ch.push({ t: eind - 0.0, naam: 'Een zomer in Grunn. Kon minder.' });
// de laatste kaart moet ook minstens 10 s duren: de afsluiter begint daarom bij het motto (168,5 s) niet apart; we nemen hem samen met de laatste hoofdstuk-lengte
const hoofdstukken = ch.filter((c, i) => i === ch.length - 1 ? false : true).map((c) => `${ts(c.t)} ${c.naam}`).join('\n');

const titel = 'GDE Groningen – Zomer vol misdaad | Gameplaytrailer: Ontdek jezelf in Grunn.';
const beschrijving = `Een zomer in Grunn. Kon minder.

Dit is de gameplaytrailer van GDE Groningen – Zomer vol misdaad: een open-wereldkomedie in een low-poly Groningen. Alles wat je ziet is echt spel, opgenomen in het spel zelf.

Wat zit erin?
• Een eigen verhaal met Tammo en Tessa, Jelle Terpstra, Oma Trijntje en de snackwagen Tam & Tes
• Negentien loopbanen, van buschauffeur en machinist tot boer, snackwagenhouder en voetballer
• Auto's, bussen, treinen, trekkers, boten, fietsen, scooters, een helikopter, een vliegtuig en een ballon
• De hele provincie: van de Stad tot Delfzijl, Winschoten, Bourtange, Kollum en de Waddenzee
• Bussen en treinen die bij haltes en perrons stoppen, met instappende reizigers
• Minigames: carbidschieten, padel, karten, discgolf, penalty’s, kermis en meer
• Samen spelen met je vrienden
• Ruim 4000 ingesproken Nederlandse regels, met Gronings, Fries of Duits accent

Gratis te spelen in je browser, zonder download: https://natuspella.github.io/GDE-Groningen

18+ — Het spel bevat misdaadhumor, alcohol en geweld in de vorm van satire. Niet voor kinderen.

Hoofdstukken
${hoofdstukken}

Muziek: Moi Grunn, gemaakt met Google Flow Music door NatusPella.
Stemmen en muziek in het spel zijn vooraf gemaakt met AI. Alle personages, bedrijven en verhalen zijn verzonnen; echte plaatsen en gebouwen komen wel voor.

#GDEGroningen #Groningen #ZomerVolMisdaad #gameplaytrailer #indiegame
`;
const tags = ['GDE Groningen', 'Zomer vol misdaad', 'Groningen', 'Grunn', 'gameplay trailer', 'open wereld', 'komedie', 'Nederlands spel', 'browsergame', 'gratis game', 'low poly', 'indiegame', 'Tammo en Tessa', 'Samen spelen', 'NatusPella'];
fs.writeFileSync(path.join(out, 'titel.txt'), titel + '\n');
fs.writeFileSync(path.join(out, 'beschrijving.txt'), beschrijving);
fs.writeFileSync(path.join(out, 'tags.txt'), tags.join(', ') + '\n');
fs.writeFileSync(path.join(out, 'hoofdstukken.txt'), hoofdstukken + '\n');
console.log(hoofdstukken);
