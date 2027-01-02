// Audit of all player-facing text against the constitution in AGENTS.md:
// Dutch only, no real brands/companies/people, 'Grunn' never 'de Grunn', always summer.
// Collects every string literal in game/js (comments and console/error strings skipped),
// the text and attributes of game/index.html, every string in game/storydata/script.json
// and the [Unreleased] part of CHANGELOG.md, and checks the prose ones against word lists.
// Also every string of the Godot game's text tables (godot/text/*.nl.json). What was already there when they were
// added stands in scripts/text_audit_baseline.json: only new findings fail; take a line out once its text is fixed.
// No network, no game imports.
//   node scripts/text_audit.mjs            findings that are not on the allowlist (exit 1 when any)
//   node scripts/text_audit.mjs --all      also list the allowlisted ones, with the reason
//   node scripts/text_audit.mjs --json     machine-readable findings
// Regel `anglicisme`: Engelse leenwoorden (save, host, checkpoint, ...) zijn een fout; zie docs/WOORDENLIJST.md.
// Regel `inclusief`: kwetsende of verouderde woorden, mannelijk-als-standaard en machtstermen; zie 'Inclusieve taal' in docs/WOORDENLIJST.md.
// Lines that are already voiced are flagged `ingesproken`: report them, do not change them
// (re-recording needs the owner's go-ahead). Intentional cases go in ALLOW below, with a reason.
import { sharedData } from './lib/shareddata.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (f) => path.relative(REPO, f).split(path.sep).join('/');
const readLines = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/);

// ---------------------------------------------------------------- collecting

// All string literals in JS source with their line number. Skips comments; template
// literals yield their static parts (${...} is skipped over).
export function jsStrings(code, lineBase = 1) {
  const out = [];
  let line = lineBase, i = 0;
  const n = code.length;
  let prevSig = ''; // last significant char, to tell a regex literal from a division
  const skipTemplateExpr = () => { // after '${'
    let depth = 1;
    while (i < n && depth) {
      const c = code[i];
      if (c === '\n') line++;
      if (c === '\'' || c === '"') { readString(c, false); continue; }
      if (c === '`') { readTemplate(false); continue; }
      if (c === '{') depth++;
      else if (c === '}') depth--;
      i++;
    }
  };
  function readString(q, silent) {
    const startLine = line;
    let s = ''; i++;
    while (i < n && code[i] !== q && code[i] !== '\n') {
      if (code[i] === '\\') {
        const e = code[i + 1];
        if (e === 'n') s += '\n'; else if (e === 't') s += '\t';
        else if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(code.slice(i + 2, i + 6))) { s += String.fromCharCode(parseInt(code.slice(i + 2, i + 6), 16)); i += 4; }
        else if (e === '\n') line++;
        else s += e;
        i += 2;
      } else s += code[i++];
    }
    i++;
    if (!silent) out.push({ line: startLine, text: s });
  }
  function readTemplate(silent) {
    const startLine = line;
    let s = ''; i++;
    while (i < n && code[i] !== '`') {
      if (code[i] === '\\') { s += code[i + 1] === 'n' ? '\n' : code[i + 1]; i += 2; continue; }
      if (code[i] === '$' && code[i + 1] === '{') { i += 2; s += '\u0000'; skipTemplateExpr(); continue; }
      if (code[i] === '\n') line++;
      s += code[i++];
    }
    i++;
    if (!silent) for (const part of s.split('\u0000')) if (part.trim()) out.push({ line: startLine, text: part });
  }
  while (i < n) {
    const c = code[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && code[i + 1] === '*') { const e = code.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; for (let k = i; k < end; k++) if (code[k] === '\n') line++; i = end; continue; }
    if (c === '\'' || c === '"') { readString(c); prevSig = 'a'; continue; }
    if (c === '`') { readTemplate(); prevSig = 'a'; continue; }
    if (c === '/' && /[(,=:[!&|?{};]|^$/.test(prevSig)) { // regex literal
      i++; let cls = false;
      while (i < n && code[i] !== '\n' && (cls || code[i] !== '/')) { if (code[i] === '\\') i++; else if (code[i] === '[') cls = true; else if (code[i] === ']') cls = false; i++; }
      i++; prevSig = 'a'; continue;
    }
    if (!/\s/.test(c)) prevSig = c;
    i++;
  }
  return out;
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out; // the JavaScript game left the tree (ADR 0123)
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

// developer-only files: test harness labels are English on purpose and never shown to a player
const DEV_FILES = /storytest\.js$/;
const DEV_LINE = /console\.|new Error\(|throw |assert|\.warn\(|\.error\(|debug|^\s*(?:import|export)\b[^=]*\bfrom\b|^\s*import\s*['"]/i;

export function collectTexts() {
  const items = [];
  const push = (file, line, text, kind) => items.push({ file, line, text, kind });
  for (const f of walk(path.join(REPO, 'game', 'js'))) {
    if (DEV_FILES.test(f)) continue;
    const code = fs.readFileSync(f, 'utf8');
    const lines = code.split(/\r?\n/);
    for (const s of jsStrings(code)) {
      if (DEV_LINE.test(lines[s.line - 1] || '')) continue;
      push(rel(f), s.line, s.text, 'js');
    }
  }
  // index.html: inline scripts through the JS reader, the rest as text and attributes
  const htmlFile = path.join(REPO, 'game', 'index.html');
  const html = fs.existsSync(htmlFile) ? fs.readFileSync(htmlFile, 'utf8') : '';
  const lineAt = (idx) => html.slice(0, idx).split('\n').length;
  for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script[^>]*>/gi)) {
    const base = lineAt(m.index + m[0].indexOf(m[1]));
    const lines = html.split(/\r?\n/);
    for (const s of jsStrings(m[1], base)) if (!DEV_LINE.test(lines[s.line - 1] || '')) push('game/index.html', s.line, s.text, 'html-js');
  }
  const bare = html.replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, (x) => x.replace(/[^\n]/g, ' ')).replace(/<style\b[\s\S]*?<\/style[^>]*>/gi, (x) => x.replace(/[^\n]/g, ' ')).replace(/<!--[\s\S]*?--!?>/g, (x) => x.replace(/[^\n]/g, ' '));
  for (const m of bare.matchAll(/(?:title|aria-label|placeholder|alt|content)="([^"]*)"/g)) push('game/index.html', lineAt(m.index), m[1], 'html-attr');
  for (const m of bare.matchAll(/>([^<>]+)</g)) { const t = m[1].replace(/\s+/g, ' ').trim(); if (t) push('game/index.html', lineAt(m.index + m[0].search(/\S/, 1)), t, 'html'); }
  // story script
  const sf = path.join(REPO, sharedData('storydata/script.json', REPO));
  if (fs.existsSync(sf)) {
    const sl = readLines(sf);
    const where = new Map();
    sl.forEach((l, k) => { const m = /:\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/.exec(l) || /^\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/.exec(l); if (m) { const t = JSON.parse('"' + m[1] + '"'); if (!where.has(t)) where.set(t, k + 1); } });
    const visit = (v, key) => {
      if (typeof v === 'string') { if (key !== 'rec' && key !== 'voice' && key !== 'id' && key !== 'note') push('game/storydata/script.json', where.get(v) || 0, v, 'story'); }
      else if (Array.isArray(v)) v.forEach((x) => visit(x, key));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) visit(x, k);
    };
    visit(JSON.parse(sl.join('\n')));
  }
  // desktop shell: menu and dialog texts (not the dev harness)
  for (const name of ['main.js', 'preload.js', 'coopcore.cjs']) {
    const f = path.join(REPO, 'desktop', name);
    if (!fs.existsSync(f)) continue;
    const code = fs.readFileSync(f, 'utf8');
    const lines = code.split(/\r?\n/);
    for (const s of jsStrings(code)) if (!DEV_LINE.test(lines[s.line - 1] || '')) push(rel(f), s.line, s.text, 'js');
  }
  // spoken (Gronings) versions: the same brand/people/winter rules apply to what is said
  const gs = path.join(REPO, 'scripts', 'gronings_spoken.json');
  if (fs.existsSync(gs)) {
    const spoken = JSON.parse(fs.readFileSync(gs, 'utf8'));
    // what the shown line already triggers is judged there (and allowlisted there); only new findings count here
    for (const [shown, v] of Object.entries(spoken)) {
      if (typeof v !== 'string' || v === shown) continue;
      const known = new Set(checkText(shown).map((f) => f.rule));
      if (checkText(v).some((f) => !known.has(f.rule))) push('scripts/gronings_spoken.json', 0, v, 'gesproken');
    }
  }
  // player-visible changelog lines
  const cl = path.join(REPO, 'CHANGELOG.md');
  if (fs.existsSync(cl)) {
    const l = readLines(cl);
    let on = false;
    l.forEach((t, k) => { if (/^## /.test(t)) on = /Unreleased/i.test(t); else if (on && t.trim()) push('CHANGELOG.md', k + 1, t.replace(/^[-*]\s*/, ''), 'changelog'); });
  }
  return items;
}

// Prose = something a player can read: a sentence, or a capitalised name with a space.
// Skips ids, paths, css, numbers and snake/camel identifiers.
export function isProse(t) {
  const s = t.trim();
  if (s.length < 3 || !/[A-Za-zÀ-ÿ]{2}/.test(s)) return false;
  if (/^[#.\/]|^https?:|^[\w-]+\.(js|json|png|jpg|mp3|ogg|wav|glb|gdt|svg|css)$/i.test(s)) return false;
  if (/^[a-z0-9_.:\-\/|]+$/i.test(s) && !/\s/.test(s)) return /^[A-Z][a-zé]{3,}$/.test(s); // single word: only a Capitalised word
  if (/^[\s\d.,:;#%()\-+*/=<>{}\[\]'"|&!?@$^~\\]*$/.test(s)) return false;
  // code and css, not placeholders: `{plaats}` and a ';' inside a sentence are fine
  if (/=>|\)\s*\{|\{[^}]*[:;=][^}]*\}|^\s*[{}]|\)\s*;|\*=|[^\s]\s\*\s|^\s*(rgba?|hsla?|translate|scale)\(|\b(px|rem|em|vh|vw)\b;?$/.test(s)) return false;
  return /\s/.test(s);
}

// ---------------------------------------------------------------- word lists

const B = (cat, words, opts = {}) => words.map((w) => ({ rule: 'merk', cat, w, cs: !!opts.cs }));
const BRANDS = [
  ...B('auto', ['Volkswagen', 'Mercedes', 'BMW', 'Audi', 'Toyota', 'Tesla', 'Opel', 'Renault', 'Peugeot', 'Citroën', 'Volvo', 'Porsche', 'Ferrari', 'Lamborghini', 'Hyundai', 'Skoda', 'Nissan', 'Mazda', 'Suzuki', 'Harley', 'Yamaha', 'Kawasaki', 'Scania', 'Land Rover', 'Range Rover', 'Bugatti', 'Maserati', 'Bentley', 'Rolls-Royce', 'Jaguar', 'Lexus', 'Subaru', 'Mitsubishi']),
  ...B('auto', ['Ford', 'Fiat', 'Kia', 'Honda', 'Mini', 'Jeep', 'DAF', 'Seat', 'Smart'], { cs: true }),
  ...B('tech', ['Google', 'Apple', 'iPhone', 'iPad', 'Microsoft', 'Facebook', 'Instagram', 'Twitter', 'WhatsApp', 'TikTok', 'YouTube', 'Netflix', 'Spotify', 'Amazon', 'Uber', 'Tinder', 'Snapchat', 'PlayStation', 'Xbox', 'Nintendo', 'Samsung', 'Android', 'Wikipedia', 'ChatGPT', 'OpenAI', 'Discord', 'Twitch', 'LinkedIn', 'Bitcoin', 'Telegram', 'Huawei', 'Nokia', 'Sony', 'Linux', 'Photoshop', 'Gmail', 'Hotmail', 'Pinterest', 'Reddit', 'Airbnb', 'Booking.com', 'Marktplaats', 'Bol.com', 'Coolblue', 'Thuisbezorgd', 'Deliveroo']),
  ...B('tech', ['Windows', 'Steam', 'Zoom', 'Siri', 'Alexa'], { cs: true }),
  ...B('eten', ['Coca-Cola', 'Pepsi', 'Heineken', 'Grolsch', 'Bavaria', 'Amstel', 'Hertog Jan', "McDonald's", 'McDonalds', 'Burger King', 'KFC', "Domino's", 'Starbucks', 'Nutella', 'Snickers', 'Red Bull', 'Doritos', 'Unox', 'Calvé', 'Lidl', 'Aldi', 'Jumbo', 'Albert Heijn', 'Blokker', 'Ikea', 'Kruidvat', 'Etos', 'Zara', 'Primark', 'Nike', 'Adidas', 'Rolex', 'Gamma', 'Praxis', 'Hornbach', 'Mediamarkt', 'Media Markt', 'Decathlon', 'Douwe Egberts', 'Pickwick', 'Fanta', 'Sprite', 'Haribo', 'Duvel', 'Jupiler', 'Brand Bier', 'Bokma', 'Hema', 'Spar', 'Vomar', 'Dirk', 'Bakker Bart', 'Lays', "Lay's"], { cs: false }),
  ...B('bank', ['Rabobank', 'ABN AMRO', 'ABN', 'ING', 'SNS', 'Triodos', 'Bunq', 'Revolut', 'PayPal', 'iDEAL', 'Mastercard', 'Tikkie', 'Visa', 'Knab', 'Klarna', 'Western Union'], { cs: true }),
  ...B('media', ['Dagblad van het Noorden', 'RTV Noord', 'Telegraaf', 'Volkskrant', 'NRC', 'RTL', 'SBS', 'Veronica', 'Radio 538', 'Qmusic', 'NPO', 'BNN', 'Disney', 'Marvel', 'Pokémon', 'Pokemon', 'Mario', 'Zelda', 'GTA', 'Grand Theft Auto', 'Minecraft', 'Fortnite', 'Star Wars', 'Harry Potter', 'James Bond', 'Batman', 'Superman', 'Spider-Man', 'Pikachu', 'Lego', 'Barbie', 'Playboy', 'Lonely Planet', 'Joop', 'GeenStijl', 'Linda', 'Libelle', 'Donald Duck', 'Mickey Mouse', 'Tweede Kamer', 'Eurovisie', 'Songfestival', 'Idols', 'Expeditie Robinson', 'Boer zoekt Vrouw', 'Het Klokhuis', 'Sesamstraat', 'Studio Sport'], { cs: false }),
  ...B('overig', ['NS', 'ProRail', 'Arriva', 'Qbuzz', 'Syntus', 'GVB', 'PostNL', 'DHL', 'UPS', 'Shell', 'BP', 'Esso', 'Gasunie', 'Gazprom', 'Vattenfall', 'Eneco', 'Essent', 'Greenpeace', 'Shell', 'Fedex', 'FedEx', 'Tomtom', 'TomTom', 'Philips', 'Unilever', 'Heineken', 'ASML', 'Booking', 'KLM', 'Schiphol', 'Ryanair', 'Easyjet', 'Rijkswaterstaat'], { cs: true }),
];
const PEOPLE = ['Mendini', 'Starck', 'Himmelb', 'Eurosonic', 'Lowlands', 'Pinkpop', 'Oerol', 'Sail Amsterdam', 'Koningsdag', 'Werkman', 'Rutte', 'Wilders', 'Trump', 'Obama', 'Biden', 'Putin', 'Poetin', 'Musk', 'Bezos', 'Zuckerberg', 'Willem-Alexander', 'Máxima', 'Maxima', 'Beatrix', 'Cruijff', 'Cruyff', 'Messi', 'Ronaldo', 'Van Gogh', 'Rembrandt', 'Hitler', 'Merkel', 'Klaas Dijkhoff', 'Mark Rutte', 'Geert Wilders', 'Frans Timmermans', 'Jesse Klaver', 'Thierry Baudet', 'Sinterklaas', 'André Hazes', 'Andre Hazes', 'Anouk', 'Gers Pardoel', 'Ali B', 'Marco Borsato', 'Borsato', 'Tom Waes', 'Jeroen Krabbé', 'Johan Derksen', 'René van der Gijp', 'Wilfred Genee', 'Peter R. de Vries', 'Taylor Swift', 'Beyoncé', 'Kanye', 'Elvis', 'Michael Jackson', 'Madonna', 'Eminem', 'Drake', 'Shakira', 'Rihanna'];
// Ronde 2 (#150): meer merken en personen. Woorden die ook gewoon Nederlands of Engels zijn (Action, Plus, Score, Edge,
// Diesel, Giant, Mars, Spa, Joe, Oranje) staan hier bewust niet in: die geven vals alarm.
BRANDS.push(
  ...B('auto en vervoer', ['Chevrolet', 'Cadillac', 'Chrysler', 'Lada', 'Trabant', 'Aston Martin', 'McLaren', 'Polestar', 'Dacia', 'Cupra', 'Vespa', 'Piaggio', 'Ducati', 'Husqvarna', 'Batavus', 'Gazelle', 'Sparta', 'Brompton', 'Vanmoof', 'Airbus', 'Boeing', 'Transavia', 'easyJet', 'Lufthansa', 'FlixBus', 'Blablacar', 'Groningen Airport Eelde']),
  ...B('tech en merken', ['Xiaomi', 'Nvidia', 'Lenovo', 'Nikon', 'GoPro', 'Garmin', 'Fitbit', 'Siemens', 'Miele', 'Dyson', 'Roblox', 'Call of Duty', 'Rockstar', 'Take-Two', 'Hello Kitty', 'Gucci', 'Shein', 'Temu', 'AliExpress', 'eBay', 'Etsy', 'Vinted', 'Tripadvisor', 'Deezer', 'Tumblr', 'Yahoo', 'Firefox', 'Ubuntu', 'macOS', 'SpaceX', 'Star Wars', 'Harry Potter', 'Pikachu', 'Shrek', 'Spider-Man', 'Spiderman', 'Batman', 'Superman', 'Zalando', 'Puma']),
  ...B('telecom en media', ['Videoland', 'Ziggo', 'Vodafone', 'T-Mobile', 'Odido', 'Tele2', 'KPN', 'Simyo', 'Lebara', 'Telfort', 'XS4ALL', 'Canal Digitaal', 'Pathé', 'Pathe', 'Kinepolis', 'Efteling', 'Walibi', 'Duinrell', 'Toverland', 'Madurodam', 'Rijksmuseum', 'Eredivisie', 'KNVB', 'FC Groningen', 'Sky Radio', 'Radio 10', 'Omroep Max', 'VPRO', 'AVROTROS', 'Wie is de Mol', 'Boer zoekt Vrouw', 'Expeditie Robinson', 'Big Brother', 'Goede Tijden', 'Flodder', 'Baantjer', 'Nijntje', 'Dikkie Dik', 'Kabouter Plop', 'Jip en Janneke', 'Zwarte Piet', 'Kerstman']),
  ...B('eten, drank en verzorging', ['Smirnoff', 'Bacardi', 'Jägermeister', 'Jagermeister', 'Baileys', 'Johnnie Walker', 'Jack Daniels', 'Marlboro', 'Lucky Strike', 'Pall Mall', 'Senseo', 'Nespresso', 'Lipton', 'Fristi', 'Chocomel', 'Evian', 'Twix', 'Milka', 'Droste', 'Pringles', 'Cheetos', 'Knorr', 'Maggi', 'Hellmann', 'Kellogg', 'Pampers', 'Nivea', 'Gillette', 'Colgate', 'Oral-B', 'Durex', 'Viagra', 'Panadol', 'Rennie']),
  ...B('winkels en kleding', ['Kwantum', 'Leen Bakker', 'Jysk', 'Xenos', 'Flying Tiger', 'Hunkemöller', 'Hunkemoller', 'Rituals', 'Ici Paris', 'Pearle', 'Specsavers', 'Hans Anders', 'Bijenkorf', 'V&D', 'Wibra', 'Zeeman', 'Scapino', 'Shoeby', 'Jack & Jones', 'Vero Moda', 'Lacoste', 'Ralph Lauren', "Levi's", 'G-Star', 'Superdry', 'Dr. Martens', 'Timberland', 'Poiesz', 'Hoogvliet', 'Jan Linders']),
  ...B('bedrijven en instellingen', ['Tata Steel', 'Nederlandse Aardolie', 'Vopak', 'Nuon', 'Greenchoice', 'Enexis', 'Liander', 'Natuurmonumenten', 'Staatsbosbeheer', 'Rode Kruis', 'Anne Frank']),
  ...B('korte namen', ['FIFA', 'WWF', 'NAM', 'Ajax', 'PSV', 'Feyenoord', 'Heracles', 'AMD', 'Intel', 'Dell', 'Canon', 'Bosch', 'EO', 'KRO', 'GTST', 'HEMA', 'NOS'], { cs: true }),
);
PEOPLE.push('Pechtold', 'Wiegel', 'Hugo de Jonge', 'Sigrid Kaag', 'Yeşilgöz', 'Yesilgoz', 'Omtzigt', 'Asscher', 'Ploumen', 'Balkenende', 'Fortuyn', 'Theo van Gogh', 'Femke Halsema', 'Halsema', 'Aboutaleb', 'Verstappen', 'Sven Kramer', 'Ireen Wüst', 'Epke Zonderland', 'Dafne Schippers', 'Arjen Robben', 'Van Persie', 'Sneijder', 'Frenkie de Jong', 'Virgil van Dijk', 'Memphis Depay', 'Mbappé', 'Haaland', 'Federer', 'Nadal', 'Djokovic', 'Usain Bolt', 'LeBron', 'Duncan Laurence', 'Douwe Bob', 'Ilse DeLange', 'Tiësto', 'Armin van Buuren', 'Martin Garrix', 'Afrojack', 'Kraantje Pappie', 'Ede Staal', 'Daniël Lohues', 'Wolter Kroes', 'Frans Bauer', 'André Rieu', 'Guus Meeuwis', 'Hazes', 'Linda de Mol', 'Noorderslag', 'Tomorrowland', 'Mysteryland', 'Defqon', 'Zwarte Cross', 'Sziget');

// first names that, followed by a capitalised surname, suggest a real person
const FIRST = 'Jan Piet Klaas Henk Kees Willem Hendrik Johannes Cornelis Gerrit Dirk Sjoerd Geert Harm Albert Wim Hans Peter Marco Mark Frank Bas Rob Ruud Arjen Robin Wesley Frenkie Virgil Memphis Daley Matthijs Sven Tim Tom Thomas Jeroen Johan Rene René Ronald Erik Eric Martin Maarten Wouter Wilma Maria Anna Sandra Linda Marianne Ingrid Femke Sanne Lisa Emma Sophie Julia Nina Femke Karin Marijke Joke Els Greet Trijntje Fenna Anke Aaltje'.split(/\s+/);

// English function words that do not occur in Dutch (so 'is', 'in', 'of', 'was', 'me', 'he', 'an' are not here)
const EN = new Set("the and you your yours with this that these those have has had not will would could should from they their there what when where which into just don't can't won't doesn't didn't isn't it's i'm i'll i've we're you're he's she's let's about because before after again always never very much more some any only also than then them been being are were does did how why who whom whose out over under off our us his her him she its myself press click loading welcome please start game over continue back exit quit options settings save load yes no ok".split(' '));
const EN_STRONG = new Set("the and you your with this that these those have has will would could should from they their there what when where which into don't can't won't it's i'm i'll we're you're let's about because before after always never very much some than been are does press click please".split(' '));

const WINTER = [
  /\bsneeuw\w*/i, /\bwinter\w*/i, /\bkerst(?!ens?\b)\w*/i, /\bvorst\b/i, /\bijs(?:baan|banen|vrij|pret|kap|schol|beer|berg|pegel|zeil\w*)?\b/i, /\bijzel\w*/i, /\bschaats\w*/i, /\bbevroren\b/i, /\bbesneeuwd\w*/i, /\bsinterklaas\w*/i, /\boud en nieuw\b/i, /\boliebol\w*/i, /\belfsteden\w*/i, /\bgladheid\b/i, /\bstrooizout\b/i, /\bwinterbanden\b/i, /\bkachel\w*/i, /\bhagel(?!geweer)\w*/i, /\bsnow\b/i, /\bchristmas\b/i, /\bice\b/i,
  /\bdooi\w*/i, /\bgladheid\b/i, /\bijskrabber\w*/i, /\bstrooizout\b/i, /\bgevroren\b/i, /\bvriest\b/i, /\bvriezen\b/i, /\bnatuurijs\b/i, /\bsleeën\b/i, /\bsledes?\b/i,
  /\boudjoar\w*/i, /\bnajaar\w*/i, /\bherfst\w*/i, /\bvoorjaar\w*/i, /\b(?:november|december|januari|februari)\b/i,
];

// Engelse leenwoorden waar een goed Nederlands woord voor is (docs/WOORDENLIJST.md).
// `w` is een woord of regex-bron; `nl` wat er voor in de plaats komt. Hatchback, sedan, app, camera,
// HUD, minimap, cheats en savegame (de eigenaar koos dat woord voor de opgeslagen spelstand) zijn ingeburgerd en staan hier bewust niet in.
const ANGLICISMEN = [
  ['save', 'savegame (zelfstandig), opslaan (werkwoord)'], ['saves', 'savegames'], ['save slot', 'opslagplek'], ['save-slot', 'opslagplek'],
  ['host', 'de naam van de speler (Tammo, Tessa) of "de ander"'], ['co-op', 'samen spelen'], ['coöp', 'samen spelen'], ['multiplayer', 'samen spelen'], ['checkpoint', 'controlepunt (race) of hervatpunt (opnieuw beginnen)'], ['checkpoints', 'controlepunten'],
  ['ghost', 'spook of spookrijder'], ['ghosts', 'spookrijders'], ['chain', 'keten'], ['run', 'ronde, rit of poging'], ['runs', 'rondes'],
  ['trick', 'kunstje of toer'], ['tricks', 'kunstjes of toeren'], ['boost', 'versnelling of stoot'], ['combo', 'reeks'], ['combo\'s', 'reeksen'],
  ['livestream', 'uitzending'], ['deadline', 'uiterste tijd'], ['shopaholic', 'winkelverslaafde'], ['total loss', 'afgeschreven'], ['lobby', 'wachtkamer of kamer'], ['loadout', 'uitrusting'],
  ['hole', 'baan'], ['holes', 'banen'],
  ['respawn', 'opnieuw verschijnen of hervatten'], ['spawn', 'verschijnen'], ['loading', 'laden'], ['game over', 'einde spel'], ['highscore', 'topscore'], ['unlock', 'ontgrendel'], ['unlocked', 'ontgrendeld'],
  ['achievement', 'prestatie'], ['achievements', 'prestaties'], ['tutorial', 'uitleg'], ['quest', 'opdracht'], ['loot', 'buit'], ['gameplay', 'spel'], ['gamer', 'speler'], ['gamers', 'spelers'],
  // ronde 3 (#465): de Engelse termen uit de HUD. 'Grinds' staat er niet in: de takenlijst (todo.js) noemt de
  // skatekunstjes nog Engels, dus dat woord zou daar een treffer geven die hier niet hoort. 'Putter' blijft in het
  // golfspel de Nederlandse naam van de club (golfhud.js); discgolf gebruikt hem daar niet meer.
  ['kneel', 'knielt of "bus laten zakken"'], ['midrange', 'nadering (discgolf)'], ['driver', 'afstand (discgolf)'],
];
// markup en selectors zijn geen tekst: attributen als data-action="save" en [data-boost] of .pm-rail-acts niet meekijken
const stripMarkup = (t) => t.replace(/\b(?:data-[\w-]+|class|id|for|name|type|role|href|src)="[^"]*"/g, ' ').replace(/\bdata-[\w-]+/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/(?<![\p{L}\p{N}])[.#][a-z][\w-]*/gu, ' ');

// Inclusieve taal (docs/WOORDENLIJST.md, sectie 'Inclusieve taal'): [categorie, regex, wat in de plaats komt].
// Alleen woorden die in speltekst een groep kunnen raken of een man als standaard nemen. Een vondst is een
// aanwijzing, geen vonnis: satire over gedrag of een personage met eigenheid mag blijven (ALLOW, met reden).
const heel = (re) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re.source})(?![\\p{L}\\p{N}])`, 'iu');
const INCLUSIEF = [
  ['kwetsend', heel(/mongool|mongolen|spast|spastisch\w*|debiel\w*|imbeciel\w*|achterlijk\w*|zwakzinnig\w*|psychopaa?t\w*|schizo\w*|dwergen?|invalide\w*|gehandicapt\w*|kreupel\w*|mismaakt\w*|gestoord\w*|krankzinnig\w*|idioot|idioten|gekkenhuis|dolhuis|het gesticht/), 'iemand, een persoon met een beperking, of benoem het gedrag'],
  ['kwetsend', heel(/een gek|die gek|dat gek|zo'n gek|de gek|gekken/), "iemand of een persoon; 'gek' als bijvoeglijk naamwoord voor gedrag mag"],
  ['kwetsend', heel(/zigeuners?|zigeunerin\w*|negers?|negerin\w*|negerzoen\w*|kaffers?|hottentot\w*|indianen|indiaan\w*|eskimo\w*|allochto\w*|autochto\w*|mohammedaan\w*|gastarbeiders?|jappen?|chinezen/), 'noem het volk of de herkomst, of laat het weg'],
  ['kwetsend', heel(/flikkers?|mietjes?|nichten?|travestieten?|wijf|wijven|slet|sletten|hoer|homo's?|homoseksuele?n?/), 'laat het weg of benoem het gedrag'],
  ['kwetsend', heel(/kankerlijers?|kanker\w*|tyfus\w*|tering|pleuris\w*|kolere\w*|klere/), 'een andere krachtterm (donders, verdraaid), geen ziekte als vloek'],
  ['macht', heel(/slaaf|slaven|slavin\w*|slaves?|blacklist\w*|whitelist\w*|black list|white list|guests?/), 'een neutrale term (blokkeerlijst, toegestaan, deelnemer)'],
  ['man-standaard', heel(/politiem[ae]nn?\w*|brandweerm[ae]nn?\w*|vuilnism[ae]nn?\w*|zakenm[ae]nn?\w*|zakenlieden|klusjesm[ae]nn?\w*|stuurm[ae]nn?\w*|stuntm[ae]nn?\w*|cameram[ae]nn?\w*|loodsm[ae]nn?\w*|dienstmeisjes?|werkster|serveerster|verpleegster|stewardess\w*|schoonmaakster|kapster|huisvrouwen?/), 'agent, brandweerlieden, vuilnisophaler, zakenreiziger, klusser, iemand aan het roer, serveerder, verpleegkundige, cabinepersoneel, schoonmaker'],
  ['aanspreekvorm', heel(/jongens|meisjes|meiden|dames en heren|heren en dames|beste heren|mijne heren/), 'allemaal, iedereen, mensen, beste aanwezigen, hoi allemaal'],
  ['generiek-hij', /(?<![\p{L}])(?:iedereen|iemand|ieder|elke speler|elke bestuurder|een speler|de speler|een bestuurder|de bestuurder|een fietser|een passagier|een toerist|een voetganger)(?![\p{L}])[^.!?]{0,60}(?<![\p{L}])(?:hij|zijn(?! (?:de|een|het|er|niet|ook|al|nog|dan|hier|daar|zo|nu|toch|altijd|nooit|weg|klaar|bij|in|op|aan|te|maar|wel|geen)(?![\p{L}]))(?=\s+\p{L}))(?![\p{L}])/iu, "die, diegene, de of je eigen: geen 'hij' voor een onbekend persoon"],
];
const INCL_RES = INCLUSIEF.map(([cat, re, nl]) => ({ cat, nl, re }));

const FIXED = [
  { rule: 'de-grunn', re: /\bde Grunn\b(?!e|\w)/i, note: "'de Grunn' mag niet; het is 'Grunn'" },
  // samen spelen heeft geen rolnaam (eigenaar, 20-10): wie het spel opende heet bij zijn naam (Tammo, Tessa, de profielnaam) of 'de ander'
  // een werkronde binnen een bijbaan heet 'ronde'; 'klus' is alleen voor het Klusjesbord en Bezit (besluit 0.72, docs/BESLUITEN-0.72.md, #1674)
  // besluit eigenaar 19-12 (#1674, #1657): in speltekst heet het overal 'bijbaan'; het losse woord 'klus' of 'klussen' wordt afgekeurd (woorden als klusjesman zijn iets anders en matchen niet)
  { rule: 'klus', re: /(?<![\p{L}\p{N}-])klus(?:sen)?(?![\p{L}\p{N}])/iu, note: "zeg 'bijbaan' (besluit 19-12); 'klusjesman' en dergelijke zijn iets anders" },
  { rule: 'bijbaan-klus', re: /(?<![\p{L}])klus(?:sen)?(?![\p{L}])[^.!?\n]{0,48}(?<![\p{L}])bijbaan\p{L}*|(?<![\p{L}])bijbaan\p{L}*[^.!?\n]{0,48}(?<![\p{L}])klus(?:sen)?(?![\p{L}])/iu, note: "een werkronde in een bijbaan heet 'ronde' (klus is alleen voor het Klusjesbord en Bezit; docs/WOORDENLIJST.md)" },
  // één naam voor één instelling: Instellingen noemt hem 'Minder beweging' (#1657, audit-uiux 9); 'Beweging beperken' staat alleen in code-commentaar
  { rule: 'instellingnaam', re: /(?<![\p{L}])Beweging beperken(?![\p{L}])/u, note: "de instelling heet 'Minder beweging' (docs/WOORDENLIJST.md)" },
  // één beletselteken: drie punten of …, nooit vier punten of een punt naast … (#1657, audit2 17)
  { rule: 'beletselteken', re: /\.{4,}|…[.…]|\.…/u, note: "een beletselteken is '...' of '…', geen extra punten ernaast" },
  { rule: 'rolnaam', re: /\bgast(?:heer|gever)\b/i, note: "geen rolnaam bij samen spelen: gebruik de naam van de speler ('Tammo heeft het spel geopend') of 'de ander' (docs/WOORDENLIJST.md)" },
];

// ---------------------------------------------------------------- allowlist
// Intentional cases. `term` is the matched word (case-insensitive), `file`/`ctx` narrow it
// (substring of the path / of the string). Every entry needs a reason (`why`).
export const ALLOW = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts', 'text_audit_allow.json'), 'utf8')).allow;

const isAllowed = (f) => ALLOW.find((a) => (a.rule === '*' || a.rule === f.rule) && (!a.term || a.term.toLowerCase() === f.term.toLowerCase()) && (!a.file || f.file.includes(a.file)) && (!a.ctx || f.text.includes(a.ctx)));

// ---------------------------------------------------------------- the checks

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (w, cs) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, cs ? 'u' : 'iu');
const BRAND_RES = BRANDS.map((b) => ({ ...b, re: wordRe(b.w, b.cs) }));
const PEOPLE_RES = PEOPLE.map((w) => ({ w, re: wordRe(w, true) }));
const ANGLI_RES = ANGLICISMEN.map(([w, nl]) => ({ w, nl, re: wordRe(w, false) }));

export function checkText(text) {
  const found = [];
  for (const b of BRAND_RES) { const m = b.re.exec(text); if (m) found.push({ rule: 'merk', term: m[0], note: `echt merk of bedrijf (${b.cat})` }); }
  for (const p of PEOPLE_RES) { const m = p.re.exec(text); if (m) found.push({ rule: 'persoon', term: m[0], note: 'echte persoon' }); }
  const nameRe = new RegExp(`(?<![\\p{L}])(${FIRST.join('|')}) ((?:van|de|den|der|ter|ten|te|het|'t)(?: (?:de|den|der|het|'t))? )?[A-Z][\\p{L}'-]{2,}`, 'gu');
  for (const m of text.matchAll(nameRe)) found.push({ rule: 'naam', term: m[0], note: 'vermoedelijke persoonsnaam' });
  for (const w of WINTER) { const m = w.exec(text); if (m) found.push({ rule: 'winter', term: m[0], note: 'winterwoord (altijd zomer)' }); }
  const kaal = stripMarkup(text);
  for (const a of ANGLI_RES) { const m = a.re.exec(kaal); if (m) found.push({ rule: 'anglicisme', term: m[0], note: `Engels leenwoord; zeg: ${a.nl}` }); }
  for (const r of INCL_RES) { const m = r.re.exec(text); if (m) found.push({ rule: 'inclusief', term: m[0], note: `inclusieve taal (${r.cat}); zeg: ${r.nl}` }); }
  for (const f of FIXED) { const m = f.re.exec(text); if (m) found.push({ rule: f.rule, term: m[0], note: f.note }); }
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  if (words.length >= 3) {
    const hits = [...new Set(words.filter((w) => EN.has(w)))];
    const strong = hits.filter((w) => EN_STRONG.has(w));
    if (strong.length >= 2 || (hits.length >= 3 && hits.length / words.length >= 0.3)) found.push({ rule: 'engels', term: hits.join(' '), note: 'Engelse functiewoorden in speltekst' });
  }
  // alleen woorden die in het Nederlands niet voorkomen ('wie', 'die', 'der', 'pas', 'je', 'mit' wel)
  const DE = new Set('und ich nicht ist ein eine wir sie wo bitte danke guten haben wunderschön für auch noch das aber viele sehr schön herrlich dieser entschuldigung sprechen'.split(' '));
  const FR = new Set('bonjour merci très vous nous est avec pour dans une des mais'.split(' '));
  const lw = text.toLowerCase().match(/[a-zäöüßéèç]+/g) || [];
  if (lw.length >= 2) {
    const de = [...new Set(lw.filter((w) => DE.has(w)))];
    if (de.length >= 2) found.push({ rule: 'duits', term: de.join(' '), note: 'Duitse tekst in speltekst' });
    const fr = [...new Set(lw.filter((w) => FR.has(w)))];
    if (fr.length >= 2) found.push({ rule: 'frans', term: fr.join(' '), note: 'Franse tekst in speltekst' });
  }
  return found;
}


// Persoonsgegevens en externe adressen (constitution 4): e-mailadres, telefoonnummer, IBAN, webadres. Niet alleen proza.
const RAW_RULES = [
  { rule: 'persoonsgegevens', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/, note: 'e-mailadres' },
  { rule: 'persoonsgegevens', re: /(?<![\w.])(?:\+31|0031|\(?0[1-9]\d?\)?)[\s-]?\d(?:[\s-]?\d){7,8}\b/, note: 'telefoonnummer' },
  { rule: 'persoonsgegevens', re: /\b[A-Z]{2}\d{2}\s?[A-Z]{4}\s?\d{4}\s?\d{4}\s?\d{2}\b/, note: 'IBAN' },
  { rule: 'url', re: /\bhttps?:\/\/[^\s'"`)]+|\bwww\.[a-z0-9-]+\.[a-z]{2,}/i, note: 'webadres in speltekst of code: externe verbinding of echte site' },
];
// Losse kreten staan als flits in beeld zonder omringende zin; `isProse` slaat die over, dus deze woorden keuren we
// hier, op elke tekst (#478: "GO!" en "Perfect!").
const SHOUTS = [
  { rule: 'anglicisme', re: /(?<![\p{L}])GO!(?:\s+GO!)*/i, note: 'Engelse startkreet; zeg: Start!' },
  { rule: 'anglicisme', re: /(?<![\p{L}])Perfect!/i, note: 'Engelse kreet; zeg: Mooi! of Raak!' },
];
export function checkRaw(text) {
  const found = [];
  for (const r of RAW_RULES) { const m = r.re.exec(text); if (m) found.push({ rule: r.rule, term: m[0], note: r.note }); }
  for (const r of SHOUTS) { const m = r.re.exec(text); if (m) found.push({ rule: r.rule, term: m[0], note: r.note }); }
  return found;
}

/** The text tables of the Godot game, one item per key. Kept apart: collectTexts() is shared with ai_tells_scan. */
export function collectGodotTexts() {
  const dir = path.join(REPO, 'godot', 'text');
  const items = [];
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    if (!name.endsWith('.nl.json')) continue;
    const lines = readLines(path.join(dir, name));
    for (const [key, text] of Object.entries(JSON.parse(lines.join('\n')))) {
      const quoted = `${JSON.stringify(key)}:`;
      items.push({ file: `godot/text/${name}`, line: lines.findIndex((l) => l.includes(quoted)) + 1, key, text, kind: 'godot' });
    }
  }
  return items;
}

const BASELINE = new Set(JSON.parse(fs.readFileSync(path.join(REPO, 'scripts', 'text_audit_baseline.json'), 'utf8')));
/** By key and not by line, so that a text added above a known one changes nothing. */
export const baselineId = (f) => `${f.file}|${f.key}|${f.rule}|${f.term}`;
const KNOWN = { why: 'stond er al toen godot/text werd meegekeurd (text_audit_baseline.json)' };

export function audit({ voiced = null } = {}) {
  const findings = [];
  for (const it of [...collectTexts(), ...collectGodotTexts()]) {
    const hits = [...(isProse(it.text) ? checkText(it.text) : []), ...checkRaw(it.text)];
    for (const f of hits) {
      const full = { ...it, ...f };
      full.allowed = isAllowed(full) || (BASELINE.has(baselineId(full)) ? KNOWN : null);
      full.ingesproken = voiced ? voiced(it) : false;
      findings.push(full);
    }
  }
  const seen = new Set();
  return findings.filter((f) => { const k = `${f.file}:${f.line}:${f.rule}:${f.term}:${f.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ---------------------------------------------------------------- CLI

// Every text that has a recording: the keys of all voiceline manifests are `speaker|text`
// (optionally `~m|` / `~f|` for the sex-specific variants).
export async function voicedLookup() {
  const root = path.join(REPO, 'game', 'audio', 'voicelines');
  const set = new Set();
  const addManifest = (f) => {
    try { for (const k of Object.keys(JSON.parse(fs.readFileSync(f, 'utf8')))) set.add(k.slice(k.indexOf('|') + 1)); } catch { /* unreadable manifest: skip */ }
  };
  const scan = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) scan(path.join(d, e.name));
      else if (e.name === 'manifest.json') addManifest(path.join(d, e.name));
    }
  };
  scan(root);
  return (it) => set.has(it.text);
}

// Ingeburgerde Engelse woorden die docs/WOORDENLIJST.md toestaat. `--jargon` telt ze in speltekst, zodat de eigenaar
// kan zien wat er staat en per woord kan kiezen om het te vervangen. Informatief: geen bevinding, exit 0.
const JARGON = ['app', 'hatchback', 'sedan', 'minimap', 'cheat', 'cheats', 'score', 'update', 'camera', 'HUD', 'savegame', 'savegames', 'minigame', 'streamer', 'skatepark', 'par', 'birdie', 'eagle', 'bogey', 'ace', 'download', 'online', 'offline', 'link', 'tip', 'bonus', 'level'];
export function jargonCounts() {
  const res = JARGON.map((w) => ({ w, re: wordRe(w, w === 'HUD' || w === 'ace' || w === 'par'), n: 0, first: [] }));
  for (const it of collectTexts()) {
    if (!isProse(it.text)) continue;
    const kaal = stripMarkup(it.text);
    for (const r of res) if (r.re.test(kaal)) { r.n++; if (r.first.length < 3) r.first.push(`${it.file}:${it.line}`); }
  }
  return res.filter((r) => r.n).sort((a, b) => b.n - a.n);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--jargon')) {
    for (const r of jargonCounts()) console.log(`${String(r.n).padStart(4)}x ${r.w}  (${r.first.join(', ')})`);
    process.exit(0);
  }
  const findings = audit({ voiced: await voicedLookup() });
  const open = findings.filter((f) => !f.allowed);
  if (args.includes('--json')) console.log(JSON.stringify(findings, null, 1));
  else {
    const show = args.includes('--all') ? findings : open;
    for (const f of show) console.log(`[${f.rule}] ${f.file}:${f.line}${f.ingesproken ? ' (ingesproken)' : ''}: ${f.term} | ${f.text.replace(/\s+/g, ' ').slice(0, 140)}${f.allowed ? `  -- toegestaan: ${f.allowed.why}` : ''}`);
    console.log(`${open.length} bevindingen (${findings.length - open.length} toegestaan)`);
  }
  process.exit(open.length ? 1 : 0);
}
