// Klikbaar prototype bij docs/UI-VOORSTEL-21-12.md: hoofdmenu, escape-menu en HUD. Geen spelcode; alle standen zijn voorbeeldgegevens.
// De iconen komen uit de iconenmodule van het spel (maak_iconen.mjs), de beelden uit bestaande spelbeelden in docs/ en game/img.
{
const ICONS = window.GDE_ICONS;
// Twee eigen tekens die in de set ontbreken: een echt reuzenrad (nu een open cirkel, die leest als laden) en een dichte pijl voor de minimap.
ICONS.reuzenrad = '<path d="M128 20a88 88 0 0 0-50 160l-26 48h26l34-64a24 24 0 0 0 32 0l34 64h26l-26-48A88 88 0 0 0 128 20Zm-10 23v43a24 24 0 0 0-13 7L75 63a66 66 0 0 1 43-20Zm20 0a66 66 0 0 1 43 20l-30 30a24 24 0 0 0-13-7ZM61 77l30 30a24 24 0 0 0-3 11H63a66 66 0 0 1-2-41Zm134 0a66 66 0 0 1-2 41h-25a24 24 0 0 0-3-11Z"/>';
ICONS.pijl_vol = '<path d="M128 16 216 224 128 180 40 224Z"/>';
const ic = (n, s) => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true"${s ? ` style="font-size:${s}px"` : ''}>${ICONS[n] || ICONS.vraag}</svg>`;
const doos = document.getElementById('doos');
const stage = document.getElementById('stage');
const S = { scherm: 'titel', vel: '', tab: 'nu', sub: {}, kies: {}, scene: 'lopen', stand: 'slim', apparaat: 'toets', set: {}, wiel: -1, sessie: true };
const H = {}; // vluchtige HUD-stand: naam -> eindtijd
const K = { // toetsen per apparaat: [toetsenbord, letterknoppen, vormknoppen]
  ok: ['↵', 'A', '✕'], terug: ['Esc', 'B', '○'], vorige: ['Q', 'LB', 'L1'], volgende: ['E', 'RB', 'R1'], subv: ['[', 'LT', 'L2'], subn: [']', 'RT', 'R2'],
  doe: ['E', 'Y', '△'], wiel: ['Tab', 'LB', 'L1'], pan: ['', 'R', 'R'], speld: ['', 'X', '□'], vast: ['P', 'X', '□'], ja: ['J', 'A', '✕'], nee: ['N', 'B', '○'], bel: ['↑', '↑', '↑'], zoek: ['/', 'Y', '△'],
};
const cap = (k) => S.apparaat === 'touch' ? '' : `<kbd class="cap${S.apparaat !== 'toets' && K[k][1].length < 2 ? ' rond' : ''}">${K[k][{ toets: 0, xbox: 1, ps: 2 }[S.apparaat]]}</kbd>`;
const metPad = () => S.apparaat === 'xbox' || S.apparaat === 'ps';
const euro = (n) => '€' + String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const btn = (a, inhoud, cls = '', extra = '') => `<button type="button" class="f ${cls}" data-a="${a}" ${extra}>${inhoud}</button>`;
const tegel = (a, icon, naam, o = {}) => btn(a, ic(icon) + `<span>${naam}</span>` + (o.extra || '') + (o.dot ? `<span class="dot">${o.dot === true ? '' : o.dot}</span>` : ''), `t ${o.op ? 'op' : ''} ${o.dicht ? 'dicht' : ''} ${o.cls || ''}`, `${o.dicht ? 'aria-disabled="true"' : ''} ${o.label ? `aria-label="${o.label}"` : ''} ${o.stijl ? `style="${o.stijl}"` : ''}`);
const knop = (a, icon, naam, cls = '', k = '') => btn(a, `${cls.includes('rood') ? '<i class="vul"></i>' : ''}${ic(icon)}${naam}${k ? cap(k) : ''}`, 'knop ' + cls, cls.includes('rood') ? 'data-hold' : '');
const pips = (n, van, nu = 0) => `<span class="pips" role="img" aria-label="${n} van ${van}">${Array.from({ length: van }, (_, i) => `<i class="${i < n ? 'v' : i < n + nu ? 'n' : ''}"></i>`).join('')}</span>`;
const hart = (n, van = 5, cls = '') => `<span class="hp ${cls} ${n <= 1 ? 'laag' : ''}" role="img" aria-label="${n} van ${van}">${Array.from({ length: van }, (_, i) => `<i class="${i < n ? 'v' : ''}"></i>`).join('')}</span>`;
const ring = (icon, v, naam) => `<span class="kolom" style="align-items:center;gap:6px"><span class="ring" style="--v:${v}" role="img" aria-label="${naam}">${ic(icon)}</span><span class="k" style="font-size:16px">${naam}</span></span>`;
const foto = (b, extra = '', stijl = '') => `<span class="foto" style="background-image:url(img/${b}.jpg);${stijl}">${extra}</span>`;
const hint = (...h) => S.apparaat === 'touch' ? '' : `<div class="p hints">${h.map(([ks, w]) => `<span>${ks.map(cap).join('')}${w}</span>`).join('')}</div>`;
const sterren = (n) => `<span class="rij" style="gap:1px" role="img" aria-label="${n} sterren">${Array.from({ length: 5 }, (_, i) => `<svg class="i ster" viewBox="0 0 256 256" style="font-size:26px;${i < n ? '' : 'color:#b9ad8e'}">${ICONS[i < n ? 'ster_vol' : 'ster']}</svg>`).join('')}</span>`;

/* ---------- Hoofdmenu ---------- */
const UTIL = [['melden', 'bericht', 'Fout of idee melden'], ['over', 'info', 'Over en licenties'], ['afsluiten', 'aan_uit', 'Afsluiten']];
function titel() {
  const vel = { '': titelStart, nieuw: titelNieuw, laden: titelLaden, samen: titelSamen }[S.vel];
  return `<img class="bg" src="img/stad.jpg" alt="Luchtbeeld van de stad"><div class="p logo"><b>GDE</b><span>GRONINGEN</span></div>${vel()}
    <div class="voet"><div class="rij" style="gap:12px">${UTIL.map(([a, i, l]) => btn(a, ic(i), 'rondje', `aria-label="${l}" title="${l}"`)).join('')}${btn('update', ic('download') + '<span class="dot"></span>', 'rondje', 'aria-label="Nieuwe versie" title="Nieuwe versie"')}<span class="p k" style="padding:7px 9px">18</span></div>
    ${S.vel ? hint([['ok'], 'kiezen'], [['terug'], 'terug']) : hint([['ok'], 'kiezen'])}</div>`;
}
const titelStart = () => `<div class="start">${btn('verder', `${foto('voet', `<span class="face" style="background-image:url(img/tammo.jpg);position:absolute;right:14px;bottom:12px"></span>`)}<span class="band">${ic('hervat')}<span><b>Doorgaan</b><span class="fijn">Papieren wapens</span></span></span>`, 'held nu')}
  ${tegel('vel:nieuw', 'nieuw', 'Nieuw spel')}${tegel('vel:laden', 'laden', 'Spellen')}${tegel('vel:samen', 'samen', 'Samen spelen')}${tegel('instellingen', 'instellingen', 'Instellingen')}</div>`;
const kop = (t, b = 'vel:') => `<div class="rij sp" style="margin-bottom:18px"><h2>${t}</h2>${btn(b, ic('kruis'), 'rondje', 'aria-label="Terug"')}</div>`;
function titelNieuw() {
  const m = (a) => `<span class="meters">${[['tijd', a[0], 'Tijd'], ['politie', a[1], 'Politie'], ['auto', a[2], 'Verkeer']].map(([i, n, l]) => `<div role="img" aria-label="${l}: ${n} van 3">${ic(i)}<span class="blok">${[0, 1, 2].map((x) => `<i class="${x < n ? 'v' : ''}"></i>`).join('')}</span></div>`).join('')}</span>`;
  return `<div class="p vel" style="left:290px;right:290px">${kop('Hoe pittig?')}<div class="grid" style="grid-template-columns:repeat(3,1fr)">
    ${[['Ontspannen', [1, 1, 1], 'zon'], ['Normaal', [2, 2, 2], 'fiets'], ['Pittig', [3, 3, 3], 'energie']].map(([n, a, i]) => tegel('maker', i, n, { op: n === 'Normaal', extra: m(a), stijl: 'height:270px;font-size:26px;gap:14px', cls: n === 'Normaal' ? 'nu' : '' })).join('')}</div>
    <div class="rij" style="margin-top:16px">${knop('toast:Losse opties open', 'instellingen', 'Zelf instellen')}</div></div>`;
}
const titelLaden = () => `<div class="p vel">${kop('Spellen')}<div class="grid" style="grid-template-columns:repeat(4,1fr)">
  ${[['voet', 'Papieren wapens', 'tammo', '6 u 20', '€500'], ['water', 'De lege vitrine', 'tessa', '14 u 05', '€3.120'], ['kermis', 'Moi, Grunn', 'tammo', '48 min', '€90']].map(([b, n, w, u, g], i) => btn('verder', `${foto(b, `<span class="face" style="background-image:url(img/${w}.jpg);position:absolute;right:10px;bottom:8px;width:46px;height:46px"></span>`)}<span class="k" style="margin-bottom:9px">${n}</span><span class="rij fijn" style="font-size:15px">${ic('tijd', 19)}${u}${ic('geld', 19)}${g}</span>`, `t slot ${i ? '' : 'nu'}`)).join('')}
  ${btn('vel:nieuw', `<span class="foto" style="background:var(--raster),var(--papier2)">${ic('plus', 60)}</span><span class="k">Vrije plek</span>`, 't slot')}</div>
  <div class="rij" style="margin-top:18px">${knop('toast:Naam aanpassen', 'pen', 'Hernoemen')}${knop('toast:Kopie gemaakt', 'laden', 'Kopie')}${knop('toast:Spel verwijderd', 'prullenbak', 'Verwijderen', 'rood')}</div></div>`;
const titelSamen = () => `<div class="p vel">${kop('Samen spelen')}${samenStart()}</div>`;
const samenStart = () => `<div class="twee" style="grid-template-columns:520px 1fr;height:auto"><div class="grid" style="grid-template-columns:1fr 1fr">
    ${tegel('samenopen', 'slot_open', 'Spel openen', { stijl: 'height:170px;font-size:24px', cls: 'nu' })}${tegel('toast:Code invoeren', 'sleutel', 'Meedoen met code', { stijl: 'height:170px;font-size:24px' })}
    <span class="rij fijn" style="grid-column:1/3;color:var(--inkt)">${ic('schild', 30)}<span>Medespelers kunnen je IP-adres zien. We bewaren het niet.</span></span></div>
  <div class="detail" style="gap:0"><span class="kopje" style="margin-bottom:8px">${ic('wereldbol')}Openbaar</span>
    ${[['Bietenbrigade', 2, 'tractor', 0], ['Nachtploeg', 3, 'auto', 1], ['Dobberclub', 1, 'vis', 0]].map(([n, p, i, s]) => btn('samenopen', `${ic(i)}<span>${n}</span><span class="w">${s ? ic('slot', 24) : ''}${pips(p, 4)}</span>`, 'instel')).join('')}</div></div>`;

/* ---------- Escape-menu ---------- */
const TABS = [['nu', 'thuis', 'Nu'], ['kaart', 'kaart', 'Kaart'], ['doen', 'vlag', 'Doen', 1], ['bezit', 'spullen', 'Bezit'], ['voortgang', 'prestaties', 'Voortgang', 1], ['samen', 'samen', 'Samen'], ['systeem', 'instellingen', 'Systeem']];
const SUBS = {
  doen: [['verhaal', 'verhaal', 'Verhaal', 1], ['mensen', 'spelers', 'Mensen'], ['dagboek', 'notitie', 'Dagboek'], ['activiteiten', 'dobbelsteen', 'Activiteiten'], ['loopbanen', 'loopbaan', 'Loopbanen']],
  bezit: [['spullen', 'spullen', 'Spullen'], ['kleding', 'kleding', 'Kleding'], ['garage', 'auto', 'Garage'], ['land', 'boerderij', 'Bedrijf']],
  voortgang: [['veroverd', 'veroverd', 'Veroverd'], ['prestaties', 'medaille', 'Prestaties', 1], ['fotos', 'fotos', "Foto's"]],
  systeem: [['opslaan', 'opslaan', 'Opslaan'], ['instellingen', 'instellingen', 'Instellingen'], ['besturing', 'spel', 'Besturing'], ['cheats', 'streken', 'Cheats'], ['over', 'info', 'Over']],
};
const tabs = () => { const v = UIT.vasteTab?.(); return v ? [...TABS, v] : TABS; }; // achteraan komt wat de speler zelf heeft vastgezet
const subNu = (t = S.tab) => SUBS[t] ? S.sub[t] || SUBS[t][0][0] : '';
const kiesNu = (id, d) => S.kies[id] ?? d;
function pauze() {
  const sub = subNu(), via = !!UIT.via?.(), vk = UIT.speldStand?.(); // via: je kijkt door je eigen tab
  const inhoud = (S.diep && DIEP[S.diep] || PAGINA[sub || S.tab])();
  return `<img class="bg vaag" src="img/${SCENES[S.scene].bg}.jpg" alt="">
    <nav class="p top" aria-label="Menu">${cap('vorige')}${tabs().map(([id, i, n, d]) => btn('tab:' + id, `${ic(i)}${n}${d ? '<span class="dot"></span>' : ''}`, `tab ${(id === 'vast' ? via : S.tab === id && !via) ? 'op nu' : ''} ${id === 'vast' ? 'eigen' : ''}`, (id === 'vast' ? via : S.tab === id && !via) ? 'aria-current="page"' : '')).join('')}${cap('volgende')}
      <div class="stand"><span>${ic('hart_vol')}${hart(4)}</span><span>${ic('geld')}${euro(geld)}</span><span>${ic('tijd')}13:40</span></div></nav>
    <main class="p blad">${SUBS[S.tab] && !via ? `<nav class="zij" aria-label="Onderdelen">${SUBS[S.tab].map(([id, i, n, d]) => btn('sub:' + id, `${ic(i)}${n}${d ? '<span class="dot"></span>' : ''}`, sub === id ? 'op' : '', sub === id ? 'aria-current="page"' : '')).join('')}</nav>` : ''}<section class="in">${inhoud}</section></main>
    <div class="voet" style="left:32px;right:32px;bottom:14px"><div class="rij" style="gap:12px">${knop('verder', 'hervat', 'Verder spelen', '', 'terug')}${btn('diep:zoeken', ic('zoek'), 'rondje', 'aria-label="Zoeken"')}${UIT.speldKnop?.() || ''}</div>
    ${hint([['ok'], 'kiezen'], ...(vk ? [[['vast'], vk === 'los' ? 'vastzetten' : 'losmaken']] : []), ...(SUBS[S.tab] && !via ? [[['subv', 'subn'], 'onderdeel']] : S.tab === 'kaart' && metPad() ? [[['pan'], 'schuiven'], [['subv', 'subn'], 'zoom'], [['speld'], 'speld']] : []), [['vorige', 'volgende'], 'tabblad'])}</div>`;
}
const TREDEN = [['politie', 'Berucht'], ['oog', 'Omstreden'], ['speler', 'Gewoon'], ['handdruk', 'Gewaardeerd'], ['hart', 'Geliefd']];
const ACTIV = [
  ['Duivenmodus', 'duif', 'spel', 'Hier', 'duif', 1], ['Ballonjacht', 'helikopter', 'spel', '180 m', 'stad', 0], ['Cabaret', 'podium', 'werk', '360 m', 'kermis', 0], ['Carbid schieten', 'raket', 'spel', '1,1 km', 'ring', 2], ['Padel', 'padel', 'spel', '1,4 km', 'vismarkt', 0], ['Taxi', 'taxi', 'werk', '1,6 km', 'politie', 1],
  ['Hengelen', 'vis', 'buiten', '2,0 km', 'water', 0], ['Discgolf', 'golf', 'spel', '2,3 km', 'stad', 3], ['Reuzenrad', 'reuzenrad', 'buiten', '2,4 km', 'kermis', 0], ['Vracht', 'vrachtwagen', 'werk', '3,8 km', 'ring', 0], ['Vliegschool', 'vliegtuig', 'buiten', '9,2 km', 'stad', 0], ['Hogelandrit', 'streken', 'buiten', '18 km', 'ring', 0],
];
const medailles = (n) => `<span class="medaille" role="img" aria-label="${n} van 3 medailles">${[1, 2, 3].map((x) => `<span class="${x <= n ? 'v' : ''}">${ic('medaille')}</span>`).join('')}</span>`;
const VAK = [['trein', 'Spoor', 1], ['bus', 'Bus', 2], ['taxi', 'Taxi', 1], ['pakket', 'Bezorging', 3], ['vrachtwagen', 'Vrachtwagen', 0], ['boot', 'Water', 1], ['helikopter', 'Lucht', 0], ['schild', 'Handhaving', 0], ['tas', 'Kantoor', 0], ['podium', 'Podium', 1], ['kookpot', 'Horeca', 1], ['reuzenrad', 'Kermis', 0], ['tractor', 'Landbouw', 2], ['hamer', 'Bijbanen', 2], ['padel', 'Padel', 0], ['golf', 'Golf', 1], ['vis', 'Vissen', 1], ['vlag', 'Racen', 0], ['boom', 'Buiten', 1]];
const VAKTITEL = { Bezorging: 'Koerier', Bus: 'Lijnchauffeur', Landbouw: 'Trekkerrijder', Bijbanen: 'Allrounder' };
const DINGEN = [['Knuppel', 'knuppel', 'mes'], ['Klomp', 'klomp', 'mes'], ['Pistool', 'pistool', 'mes', 36], ['Fietspomp', 'pomp', 'mes'], ['Hockeystick', 'hockeystick', 'mes'], ['Bezem', 'bezem', 'mes'], ['Pizza', 0, 'pizza', 1, 'eten'], ['Drop', 0, 'cadeau', 9, 'eten'], ['Eierbal', 0, 'ei', 3, 'eten'], ['Lockpick', 0, 'sleutel', 2, 'gereedschap'], ['Koffie', 0, 'koffie', 1, 'eten'], ['Onderdeel', 0, 'tandwiel', 2, 'gereedschap']];
const WAGENS = [['Escapade', 'escapade', 'thuis', 'Thuis', 3], ['Borgheer', 'borgheer', 'geld', '€2.300', 5], ['Kanselier', 'kanselier', 'geld', '€1.550', 5], ['Knakker', 'knakker', 'geld', '€650', 2]];
const MENSEN = [['Tessa', 'tessa', 'Heeft altijd een plan B', 1], ['Rikus', 0, 'Nacht-dj'], ['Berend', 0, 'Van het bakkie'], ['Oma Trijntje', 0, 'Kent 1953 nog'], ['Geesje', 0, 'Dj van G-Music'], ['Sjabbe', 0, 'Ziet alles op de markt'], ['', 0, '', 0, 1], ['', 0, '', 0, 1]];
const PRESTA = [['medaille', 'Missies', 40], ['auto', 'Rijden', 55], ['lopen', 'Te voet', 20], ['politie', 'Politie', 70], ['kompas', 'Verkennen', 35], ['trein', 'Spoor', 10], ['handdruk', 'Sociaal', 45], ['mand', 'Verzamelen', 15], ['duif', 'Duif', 60], ['tas', 'Bijbaan', 30]];
const GEHAALD = { 0: ['Medaillejager'], 1: ['Eerste slip', 'Rondje Grunn', 'Zeebenen', 'Koning van de rotonde'], 3: ['Bekend bij de politie'], 4: ['Stadjer in wording', 'Meevaren', 'Baantjes trekken'], 5: ['Deuren sluiten'], 6: ['Er is altijd wat te doen', 'Garagebaas'], 7: ['Poezenpraatje'], 8: ['Grachtenduif', 'Uitzicht vanaf het Forum'], 9: ['Eerste loonstrookje', 'Elke bus raak'] };

const INSTEL = [
  ['beeld', 'camera', 'Beeld', [['Beeldkwaliteit', 'schilderij', ['Laag', 'Middel', 'Hoog', 'Ultra'], 2], ['Helderheid', 'zon', 6], ['Schaduwen', 'maan', true], ['Gloed', 'ster', false], ['Volledig scherm', 'rooster', true], ['Zuinige modus', 'blad', false]]],
  ['geluid', 'geluid', 'Geluid', [['Hoofdvolume', 'geluid', 8], ['Muziek', 'muziek', 6], ['Effecten', 'wind', 7], ['Stemmen', 'bericht', 9], ['Ondertitels', 'tekst', true], ['Geluiden beschrijven', 'oog', false]]],
  ['regels', 'streken', 'Spelregels', [['Moeilijkheid', 'energie', ['Ontspannen', 'Normaal', 'Pittig'], 1], ['Geweld en bloed', 'water', true], ['Driften met hulp', 'stuur', true], ['Motor met hulp', 'motor', true], ['Live bussen', 'bus', true], ['Winkels altijd open', 'winkel', false]]],
  ['camera', 'verrekijker', 'Camera', [['Eerste persoon', 'oog', false], ['Beeldhoek', 'verrekijker', 5], ['Afstand', 'pijl_omlaag', 4], ['Automatisch richten', 'doel', true], ['Filmische momenten', 'camera', true]]],
  ['interface', 'overzicht', 'Interface', [['HUD', 'overzicht', ['Bij behoefte', 'Altijd', 'Minimaal'], 0, 'hud'], ['Grootte', 'zoek', 5], ['Minimap', 'kaart', true], ['Routepijlen', 'route', true], ['Toetshints', 'besturing', true], ['Uitleg voor nieuwe spelers', 'idee', true], ['Menu past bij de plek', 'plek', true]]],
  ['toegang', 'lopen', 'Toegankelijk', [['Rustig drukwerk', 'schilderij', false, 0, 'rustig'], ['Minder beweging', 'wind', false, 0, 'stil'], ['Vormen bij kleur', 'ster', true], ['Flitsen beperken', 'energie', false], ['Vaste stip', 'doel', false], ['Schermnarratie', 'geluid', false]]],
  ['online', 'samen', 'Samen', [['Openbaar in de lijst', 'wereldbol', false], ['Activiteit tonen', 'vlag', false], ['Niet vechten met spelers', 'duif', true], ['Nieuwe versie melden', 'download', true]]],
];
const waarde = (g, r) => S.set[g + r[0]] ?? (Array.isArray(r[2]) ? r[3] : r[2]);
function regel(g, r) {
  const v = waarde(g, r);
  const w = Array.isArray(r[2]) ? `<span class="keu">${r[2].map((x, i) => `<span class="${i === v ? 'v' : ''}">${x}</span>`).join('')}</span>`
    : typeof r[2] === 'boolean' ? `<span class="sw ${v ? 'v' : ''}"></span>`
      : `<span class="sch trap">${Array.from({ length: 10 }, (_, i) => `<i style="--n:${i}" class="${i < v ? 'v' : ''}"></i>`).join('')}</span>`;
  const zeg = Array.isArray(r[2]) ? r[2][v] : typeof r[2] === 'boolean' ? (v ? 'aan' : 'uit') : `${v} van 10`;
  return btn(`zet:${g}:${r[0]}`, `${ic(r[1])}<span>${r[0]}</span><span class="w">${w}</span>`, 'instel', `aria-label="${r[0]}: ${zeg}"`);
}
const keuzes = (id, lijst, nu) => `<div class="kies">${lijst.map(([k, i, n]) => btn(`kies:${id}:${k}`, ic(i) + (k === nu ? n : ''), k === nu ? 'op' : '', `aria-label="${n}" title="${n}"`)).join('')}</div>`;
const SPELERS = [['Jij', 'o', '#4fb3ff', 'fiets', 4], ['Roos', 'r', '#f2b134', 'tractor', 5], ['Daan', 'w', '#ff7ab8', 'vis', 2]];
const vorm = (v, c, i) => `<span class="vorm ${v}" style="--c:${c}">${ic(i)}</span>`;

const DIEP = {}; // bladen onder een blad (uitbreiding.js)
const PAGINA = {
  nu: () => `<div class="twee" style="grid-template-columns:1fr 440px">
    <div class="foto" style="background-image:linear-gradient(transparent 38%,rgba(29,27,23,.9)),url(img/vismarkt.jpg);color:var(--papier);padding:20px;display:flex;flex-direction:column;justify-content:flex-end;gap:12px">
      <span class="p rij k" style="position:absolute;left:16px;top:16px;padding:8px 12px;color:var(--inkt)">${ic('navigatie', 24)}1,1 km</span>
      <h2 style="font-size:50px">Papieren wapens</h2><p style="font-size:19px">Laat het briefje aan Berend zien.</p>
      <span class="rij" style="gap:14px">${knop('verder', 'route', 'Volg de route', 'geel nu', 'ok')}${knop('kaartdoel', 'kaart', 'Kaart')}</span></div>
    <div class="kolom" style="justify-content:space-between">
      <div><span class="kopje" style="margin-bottom:10px">${ic('plek')}Dichtbij</span><div class="grid" style="grid-template-columns:repeat(3,1fr)">${ACTIV.slice(0, 3).map((a, i) => tegel('activiteit:' + i, a[1], a[0], { extra: `<small>${a[3]}</small>`, stijl: 'height:132px' })).join('')}</div></div>
      <div><span class="kopje" style="margin-bottom:10px">${ic('zon')}Jouw zomer</span><div class="rij sp">${ring('verhaal', 12, 'Verhaal')}${ring('veroverd', 22, 'Gebied')}${ring('kaart', 30, 'Verkend')}${ring('medaille', 38, 'Prestaties')}${ring('ei', 9, 'Vondsten')}</div></div>
      <div><span class="kopje" style="margin-bottom:14px">${ic('handdruk')}Je naam: gewoon</span><div class="schaal" role="img" aria-label="Reputatie: gewoon, derde van vijf treden">${TREDEN.map(([i], n) => `<span class="${n === 2 ? 'v' : ''}">${ic(i)}</span>`).join('')}</div></div>
      <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:10px">${[['opslaan', 'Opslaan', 'opgeslagen'], ['thuis', 'Thuis', 'diep:thuis'], ['fotos', 'Foto', 'toast:Fotomodus open'], ['hulp', 'Zit vast', 'toast:Je staat weer op de weg']].map(([i, n, a]) => tegel(a, i, n, { stijl: 'height:78px;gap:4px;font-size:16px', cls: 'klein' })).join('')}</div>
    </div></div>`,
  verhaal: () => {
    const M = [['Nul krassen', 'auto', 'v', 'voet'], ['De reuzen', 'spelers', 'v', 'vismarkt'], ['Papieren wapens', 'rol', 'n', 'vismarkt', 'Laat het briefje aan Berend zien.'], ['Nog dicht', 'slot', 'd'], ['Nog dicht', 'slot', 'd'], ['Nog dicht', 'slot', 'd']];
    const s = +kiesNu('missie', 2); const m = M[s];
    return `<div class="rij sp" style="margin-bottom:14px"><h2>Moi, Grunn</h2><span class="rij k">${ic('verhaal', 24)}Akte ${pips(0, 5, 1)}</span></div>
      <div class="lijn" style="--tot:42%">${M.map(([n, i, st], x) => btn('kies:missie:' + x, ic(st === 'v' ? 'vinkje' : i), `halte ${st} ${x === s ? 'nu' : ''}`, `aria-label="${n}"`)).join('')}</div>
      <div class="twee" style="grid-template-columns:480px 1fr;height:314px">${m[3] ? foto(m[3]) : `<span class="foto" style="background:var(--raster),var(--papier2);display:grid;place-items:center">${ic('slot', 90)}</span>`}
      <div class="detail" style="justify-content:center"><h2>${m[0]}</h2>${m[4] ? `<p style="font-size:19px">${m[4]}</p>` : ''}
        ${m[2] === 'd' ? '' : `<span class="rij" style="gap:20px"><span class="rij k" style="font-size:24px">${ic('geld', 32)}€200</span>${m[2] === 'v' ? medailles(s ? 2 : 3) : `<span class="rij k" style="font-size:24px">${ic('navigatie', 30)}1,1 km</span>`}</span>${m[2] === 'v' ? knop('toast:Missie opnieuw', 'herstart', 'Nog een keer') : knop('verder', 'route', 'Volg de route', 'geel')}`}</div></div>`;
  },
  mensen: () => {
    const s = +kiesNu('mens', 0); const m = MENSEN[s];
    const gez = (x, g = 116) => `<span class="face" style="width:${g}px;height:${g}px;font-size:${g / 2}px;${x[1] ? `background-image:url(img/${x[1]}.jpg)` : x[4] ? 'background:var(--raster),var(--papier2);color:var(--zacht)' : ''}">${x[1] ? '' : ic(x[4] ? 'vraag' : 'speler')}</span>`;
    return `<div class="twee" style="grid-template-columns:1fr 340px"><div class="grid" style="grid-template-columns:repeat(4,1fr);grid-template-rows:1fr 1fr">${MENSEN.map((x, i) => btn('kies:mens:' + i, gez(x) + `<span>${x[0] || 'Onbekend'}</span>${x[3] ? `<span class="dot">${ic('bericht')}</span>` : ''}`, `t ${i === s ? 'op' : ''}`, 'style="font-size:21px"')).join('')}</div>
      <div class="detail"><span class="rij" style="gap:16px">${gez(m, 120)}<h2>${m[0] || 'Onbekend'}</h2></span><p style="font-size:19px">${m[4] ? 'Kom je onderweg nog tegen.' : m[2] + '.'}</p>${m[4] ? '' : `<span class="rij" style="gap:16px">${ic('hart', 30)}${pips(3 - (s % 3), 5)}</span>${knop('toast:' + m[0] + ' wordt gebeld', 'telefoon', 'Bellen', 'geel')}${knop('diep:bericht', 'bericht', 'Berichten')}`}</div></div>`;
  },
  dagboek: () => `<div class="grid" style="grid-template-columns:repeat(3,1fr)">${[['voet', 'Verhuisdag', '14 augustus'], ['vismarkt', 'Een Fries met een klomp', '14 augustus'], ['water', 'Levenslang eierballen', '15 augustus'], ['kermis', 'Avond op de kermis', '15 augustus'], ['duif', 'Duiven luisteren', '16 augustus']].map(([b, n, d], i) => btn('toast:Dagboek: ' + n, `${foto(b)}<span class="k">${n}</span><small>${d}</small>`, 't slot', `style="rotate:${[-.8, .6, -.4, .7, -.6][i]}deg;gap:3px"`)).join('')}</div>`,
  activiteiten: () => {
    const f = kiesNu('soort', 'alles'); const lijst = ACTIV.map((a, i) => [a, i]).filter(([a]) => f === 'alles' || a[2] === f);
    let s = +kiesNu('act', 0); if (!lijst.some(([, i]) => i === s)) s = lijst[0][1]; const a = ACTIV[s];
    return `<div class="twee" style="grid-template-columns:1fr 340px"><div>${keuzes('soort', [['alles', 'rooster', 'Alles'], ['spel', 'dobbelsteen', 'Spelletjes'], ['werk', 'tas', 'Werk'], ['buiten', 'boom', 'Buiten']], f)}
      <div class="grid" style="grid-template-columns:repeat(4,1fr)">${lijst.map(([x, i]) => tegel('kies:act:' + i, x[1], x[0], { op: i === s, extra: `<small>${x[3]}</small>`, stijl: 'height:136px', dot: x[5] ? ic('medaille') : 0 })).join('')}</div></div>
      <div class="detail">${foto(a[4], `<span class="face" style="position:absolute;left:12px;bottom:10px;background:var(--geel);color:var(--inkt)">${ic(a[1])}</span>`)}<h2>${a[0]}</h2><span class="rij" style="gap:16px">${medailles(a[5])}</span><span class="rij k" style="font-size:22px">${ic('navigatie', 28)}${a[3]}</span>${knop('verder', 'vlag', 'Zet als doel', 'geel')}${knop('kaartdoel', 'kaart', 'Op de kaart')}</div></div>`;
  },
  loopbanen: () => {
    const s = +kiesNu('vak', 3); const v = VAK[s];
    return `<div class="grid" style="grid-template-columns:repeat(7,1fr);gap:10px">${VAK.map(([i, n, l], x) => tegel('kies:vak:' + x, i, n, { op: x === s, extra: pips(l, 5), stijl: 'height:118px;gap:7px;font-size:17px' })).join('')}</div>
      <div class="p rij" style="margin-top:16px;padding:12px 18px;gap:20px;box-shadow:4px 4px 0 var(--bord);border-color:var(--bord)">${ic(v[0], 52)}<div style="flex:1"><h3 style="font-size:28px">${VAKTITEL[v[1]] || (v[2] ? 'Beginner' : 'Nog nooit gedaan')}</h3><span class="rij" style="margin-top:6px">${pips(v[2], 5, 1)}</span></div>${v[1] === 'Vissen' ? knop('diep:visboek', 'visboek', 'Visboek') : ''}${knop('verder', 'vlag', 'Naar de klus', 'geel')}</div>`;
  },
  spullen: () => {
    const f = kiesNu('spul', 'alles'); const lijst = DINGEN.map((d, i) => [d, i]).filter(([d]) => f === 'alles' || (d[4] || 'wapens') === f);
    let s = +kiesNu('ding', 2); if (!lijst.some(([, i]) => i === s)) s = lijst[0][1]; const d = DINGEN[s];
    const beeld = (x) => x[1] ? `<img src="img/${x[1]}.png" alt="">` : ic(x[2], 58);
    return `<div class="twee" style="grid-template-columns:1fr 340px"><div>${keuzes('spul', [['alles', 'rooster', 'Alles'], ['wapens', 'mes', 'Wapens'], ['eten', 'eten', 'Eten'], ['gereedschap', 'gereedschap', 'Upgrades']], f)}
      <div class="grid" style="grid-template-columns:repeat(4,1fr)">${lijst.map(([x, i]) => btn('kies:ding:' + i, beeld(x) + `<span>${x[0]}</span>${x[3] ? `<span class="dot" style="width:auto;padding:0 6px;border-radius:99px;background:var(--papier)">${x[3]}</span>` : ''}`, `t ding ${i === s ? 'op' : ''}`, 'style="height:136px"')).join('')}</div></div>
      <div class="detail"><span class="foto" style="background:var(--papier2);display:grid;place-items:center">${d[1] ? `<img src="img/${d[1]}.png" alt="" style="height:130px;max-width:90%;object-fit:contain">` : ic(d[2], 110)}</span><h2>${d[0]}</h2>${d[3] ? `<span class="rij k" style="font-size:22px">${ic('pakket', 28)}${d[3]} bij je</span>` : ''}${knop('toast:' + d[0] + ' gepakt', d[4] === 'eten' ? 'eten' : d[4] === 'kleding' ? 'kleding' : 'hand', d[4] === 'eten' ? 'Opeten' : d[4] === 'kleding' ? 'Aantrekken' : 'Pakken', 'geel')}${knop('toast:Weggegooid', 'prullenbak', 'Weggooien', 'rood')}</div></div>`;
  },
  garage: () => {
    const s = +kiesNu('wagen', 0); const w = WAGENS[s]; const maat = [[3, 2, 4], [3, 4, 4], [4, 3, 3], [2, 2, 2]][s];
    return `<div class="twee" style="grid-template-columns:1fr 420px"><div>${keuzes('wsoort', [['auto', 'auto', "Auto's"], ['bus', 'bus', 'Bussen'], ['fiets', 'fiets', 'Fietsen'], ['scooter', 'scooter', 'Scooters'], ['boot', 'boot', 'Boten'], ['lucht', 'helikopter', 'Lucht']], 'auto')}
      <div class="grid" style="grid-template-columns:1fr 1fr">${WAGENS.map((x, i) => btn('kies:wagen:' + i, `<img src="img/${x[1]}.png" alt="" style="height:104px;object-fit:contain"><span>${x[0]}</span><small class="rij" style="gap:6px">${ic(x[2], 20)}${x[3]}</small>`, `t ${i === s ? 'op' : ''}`, 'style="height:204px;font-size:21px"')).join('')}</div></div>
      <div class="detail"><span style="height:210px;display:grid;place-items:center"><img src="img/${w[1]}.png" alt="" style="height:210px;max-width:100%;object-fit:contain"></span><h2>${w[0]}</h2>
      <span class="grid" style="grid-template-columns:auto auto;justify-content:start;gap:9px 14px;align-items:center">${[['tempo', 'Snelheid'], ['stuur', 'Besturing'], ['schild', 'Stevigheid']].map(([i, n], x) => `${ic(i, 30)}<span role="img" aria-label="${n}: ${maat[x]} van 5">${hart(maat[x])}</span>`).join('')}</span>
      <span class="rij" style="gap:14px">${s ? knop('toast:' + w[0] + ' gekocht', 'geld', w[3], 'geel') : knop('toast:De Escapade komt eraan', 'auto', 'Laat brengen', 'geel') + knop('winkelin:tuning', 'gereedschap', 'Pimpen')}</span></div></div>`;
  },
  land: () => `<div class="grid" style="grid-template-columns:repeat(3,1fr);height:100%;gap:16px">${[['boerderij', 'Boerderij', 'Bieten zijn rijp', 'oogst'], ['burger', 'Snackwagen', '€340 in de la', 'geld'], ['gewas', 'Percelen', 'Twee akkers', 0], ['gebouw', 'Woningen', 'Alles verhuurd', 0], ['spelers', 'Club', 'Zaterdag thuis', 0], ['bord', 'Te koop', 'Drie in de buurt', 0]].map(([i, n, u, d]) => tegel('diep:' + i, i, n, { extra: `<small style="font-size:16px">${u}</small>`, dot: d ? ic(d) : 0, stijl: 'font-size:27px' })).join('')}</div>`,
  prestaties: () => { const s = +kiesNu('presta', 1); const g = GEHAALD[s] || []; const st = Array.from({ length: 10 }, (_, i) => g[i] || ''); return `<div class="grid" style="grid-template-columns:repeat(10,1fr);gap:6px;margin-bottom:18px">${PRESTA.map(([i, n, v], x) => btn('kies:presta:' + x, ring(i, v, n), '', `style="padding:8px 0;border-radius:10px;${x === s ? 'background:var(--sel);box-shadow:inset 0 0 0 2.5px var(--bord)' : ''}"`)).join('')}</div>
      <div class="grid" style="grid-template-columns:repeat(5,1fr)">${st.map((n, i) => tegel(n ? 'toast:' + n : 'nogniet:' + i, n ? [PRESTA[s][0], 'ster', 'medaille', 'vlag', 'prestaties'][i] : 'slot', n || 'Nog niet', { dicht: !n, stijl: `height:172px;${n ? `background:${i ? 'var(--papier)' : 'var(--geel)'};rotate:${[-1, .8, -.6, 1, -.8][i]}deg` : ''}`, dot: i ? 0 : ic('nieuw') })).join('')}</div>`; },
  fotos: () => `<div class="twee" style="grid-template-columns:1fr 210px"><div class="grid" style="grid-template-columns:repeat(3,1fr);align-content:start">${['water', 'kermis', 'duif', 'vismarkt', 'ring', 'voet'].map((b, i) => btn('toast:Foto groot', foto(b), 't slot', `style="rotate:${[-1, .7, -.5, .8, -.7, .5][i]}deg" aria-label="Foto ${i + 1}"`)).join('')}</div>${tegel('toast:Fotomodus open', 'fotos', 'Maak een foto', { stijl: 'height:200px;font-size:24px;background:var(--geel);box-shadow:4px 4px 0 var(--inkt)' })}</div>`,
  samen: () => !S.sessie ? `<h2 style="margin-bottom:20px">Samen spelen</h2>${samenStart()}` : `<div class="twee" style="grid-template-columns:1fr 330px"><div><div class="grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">${SPELERS.map(([n, v, c, i, h], x) => btn('kies:maat:' + x, `${vorm(v, c, i)}<span style="font-size:23px">${n}</span>${hart(h)}`, `t speler ${+kiesNu('maat', 1) === x ? 'op' : ''}`, 'style="height:216px"')).join('')}${tegel('diep:uitnodigen', 'nieuw', 'Uitnodigen', { stijl: 'height:216px', cls: 'dicht2' })}</div>
      <span class="kopje" style="margin-bottom:10px">${ic('spelers')}Stel voor</span><div class="grid" style="grid-template-columns:repeat(5,1fr)">${[['auto', 'Reizen'], ['maan', 'Slapen'], ['vlag', 'Missie'], ['dobbelsteen', 'Spelletje'], ['opslaan', 'Laden']].map(([i, n]) => tegel('voorstel:' + n, i, n, { stijl: 'height:112px' })).join('')}</div></div>
      <div class="detail"><span class="fijn">Code</span><span class="p" style="padding:12px 16px;font:800 40px/1 var(--kop);letter-spacing:.1em">GRN 482</span>${+kiesNu('maat', 1) ? `<h3>${SPELERS[+kiesNu('maat', 1)][0]}</h3><span class="rij" style="gap:10px">${btn('toast:Route gezet', ic('route'), 'rondje', 'aria-label="Ga erheen"')}${btn('toast:Kom hier!', ic('hand'), 'rondje', 'aria-label="Kom hier"')}${btn('toast:Gedempt', ic('geluid_uit'), 'rondje', 'aria-label="Dempen"')}${btn('voorstel:Verwijderen', ic('kruis'), 'rondje', 'aria-label="Stemmen over verwijderen"')}</span>` : ''}
      <span style="flex:1"></span>${regel('online', INSTEL[6][3][2]).replace('class="f instel"', 'class="f instel" style="grid-template-columns:30px 1fr auto;font-size:17px!important"')}${knop('vraag:sessie', 'uitgang', 'Uit de groep')}</div></div>`,
  opslaan: () => `<div class="twee" style="grid-template-columns:1fr 1fr"><div class="kolom">${foto('voet', `<span class="p rij k" style="position:absolute;left:12px;top:12px;padding:7px 11px">${ic('vinkje', 22)}Net opgeslagen</span>`, 'flex:1')}<div class="rij sp"><h3 style="font-size:28px">Papieren wapens</h3><span class="rij k">${ic('tijd', 24)}6 u 20</span></div>${knop('opgeslagen', 'opslaan', 'Nu opslaan', 'geel', 'ok')}</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:16px">${tegel('diep:spellen', 'laden', 'Spellen')}${tegel('vraag:hoofdmenu', 'menu', 'Hoofdmenu')}${tegel('toast:Terug naar 13:20', 'herstart', 'Terug naar vorige')}${tegel('afsluiten', 'aan_uit', 'Afsluiten')}</div></div>`,
  instellingen: () => { const g = kiesNu('instel', 'beeld'); const G = INSTEL.find((x) => x[0] === g); return `${keuzes('instel', INSTEL.map(([id, i, n]) => [id, i, n]), g)}<div class="twee" style="grid-template-columns:1fr 300px;height:auto"><div>${G[3].map((r) => regel(g, r)).join('')}</div>${voorbeeld(g)}</div>`; },
  besturing: () => { const c = kiesNu('ctx', 'voet'); const T = { voet: [['WASD', 'lopen', 'Lopen'], ['Shift', 'rennen', 'Rennen'], ['Spatie', 'pijl_omhoog', 'Springen'], ['E', 'hand', 'Pakken'], ['F', 'auto', 'Instappen'], ['Tab', 'rooster', 'Wiel'], ['M', 'kaart', 'Kaart'], ['F8', 'fotos', 'Foto']], rijden: [['W', 'pijl_omhoog', 'Gas'], ['S', 'pijl_omlaag', 'Remmen'], ['Spatie', 'stop', 'Handrem'], ['E', 'uitgang', 'Uitstappen'], ['H', 'bel', 'Toeter'], ['N', 'muziek', 'Zender'], ['V', 'camera', 'Camera'], ['Q', 'oog', 'Achterom']], duif: [['WASD', 'navigatie', 'Sturen'], ['Spatie', 'duif', 'Klapwieken'], ['E', 'eten', 'Pikken'], ['T', 'spelers', 'Zwerm']] }[c];
    return `${keuzes('ctx', [['voet', 'lopen', 'Te voet'], ['rijden', 'stuur', 'Rijden'], ['duif', 'duif', 'Duif']], c)}<div class="grid" style="grid-template-columns:repeat(4,1fr)">${T.map(([k, i, n]) => tegel('toast:Druk op een nieuwe toets', i, n, { extra: `<kbd class="cap">${k}</kbd>`, stijl: 'height:150px' })).join('')}</div><div class="rij" style="margin-top:18px;gap:14px">${knop('diep:controller', 'spel', 'Controller')}${knop('diep:aanraken', 'hand', 'Aanraken')}${knop('diep:oefenen', 'hulp', 'Oefenen')}</div>`; },
  cheats: () => `<div class="grid" style="grid-template-columns:repeat(5,1fr)">${[['geld', 'Zakgeld'], ['hart', 'Onkwetsbaar'], ['raket', 'Hoog springen'], ['auto', 'Snelle auto'], ['ei', 'Grote hoofden'], ...Array(5).fill(['slot', 'Nog dicht'])].map(([i, n], x) => tegel('cheat:' + x, i, n, { dicht: i === 'slot', op: S.set['cheat' + x], stijl: 'height:180px' })).join('')}</div>`,
  over: () => `<div class="grid" style="grid-template-columns:repeat(4,1fr)">${[['nieuws', 'Wat is er nieuw'], ['spelers', 'Makers'], ['rol', 'Licenties'], ['bericht', 'Melden'], ['klembord', 'Problemen']].map(([i, n]) => tegel('diep:' + i, i, n, { stijl: 'height:180px;font-size:22px' })).join('')}</div><p class="fijn" style="margin-top:20px">GDE Groningen, prototype van 21 december</p>`,
};
function voorbeeld(g) {
  const n = INSTEL.findIndex((x) => x[0] === g);
  const helder = .4 + waarde('beeld', INSTEL[0][3][1]) / 10;
  const V = {
    beeld: `<span class="foto" style="height:200px;background-image:url(img/water.jpg);filter:brightness(${helder})"></span>`,
    geluid: `<span class="foto" style="height:200px;background-image:url(img/duif.jpg)">${waarde('geluid', INSTEL[1][3][4]) ? '<span style="position:absolute;left:12px;right:12px;bottom:12px;background:#1d1b17dd;color:var(--papier);border-radius:6px;padding:6px 10px;text-align:center"><b style="color:var(--geel)">Tessa</b> Dat is de wind.</span>' : ''}</span>`,
  }[g] || `<span class="foto" style="height:200px;background:var(--papier2);display:grid;place-items:center">${ic(INSTEL[n][1], 110)}</span>`;
  return `<div class="kolom">${V}${knop('standaard:' + g, 'herstart', 'Standaard')}</div>`;
}

/* ---------- HUD ---------- */
const SCENES = {
  lopen: { n: 'Rondlopen', i: 'lopen', bg: 'voet', nu: 0, doel: ['rol', 'Laat het briefje zien', '1,1 km', 65], hp: 5 },
  opdracht: { n: 'Opdracht', i: 'vlag', bg: 'vismarkt', nu: 'nu-opdracht', doel: ['bericht', 'Praat met Berend', '12 m', 20], stap: [2, 4], sub: ['Berend', 'Nul krassen. Of ik tel ze na.'], prompt: ['bericht', 'Praten', 610, 270], hp: 5 },
  rijden: { n: 'Rijden', i: 'stuur', bg: 'ring', nu: 'nu-rijden', afslag: ['afslag_rechts', '50 m'], doel: ['vlag', 'Vismarkt', '2,4 km'], snel: [87, 4, 62], hp: 5 },
  gezocht: { n: 'Gezocht', i: 'politie', bg: 'politie', nu: 'nu-gezocht', doel: ['rennen', 'Schud ze af', ''], ster: 2, hp: 2, ar: 3, wapen: 1, rood: 1 },
  klus: { n: 'Klus op tijd', i: 'tijd', bg: 'water', nu: 0, doel: ['pakket', 'Bezorg de soep', '320 m', -40], stap: [3, 5], klus: ['1:17', 2], hp: 5 },
  samen: { n: 'Samen', i: 'samen', bg: 'kermis', nu: 0, doel: ['reuzenrad', 'Naar het reuzenrad', '80 m', 0], maten: 1, stem: ['maan', 'Slapen tot morgen?'], hp: 5 },
  boer: { n: 'Op je erf', i: 'boerderij', bg: 'akker', nu: 0, doel: ['gewas', 'Haal de bieten eraf', '40 m', -30], plek: 'Jouw akker', menu: 'bezit/land/boerderij', hp: 5 },
  voetbal: { n: 'Bij het veld', i: 'voetbal', bg: 'stadion', nu: 0, doel: ['voetbal', 'Naar de aftrap', '30 m', 10], plek: 'Stadion', menu: 'bezit/land/spelers', hp: 5 },
  klaar: { n: 'Geslaagd', i: 'prestaties', bg: 'vismarkt', nu: 0, moment: ['Kon minder!', 'Papieren wapens gehaald', 200, 3] },
};
let geld = 500;
const tijdelijk = (k, s = 4) => { H[k] = Date.now() + s * 1000; teken(); setTimeout(() => { if (S.scherm === 'spel') teken(); }, s * 1000 + 30); };
const zicht = (k) => (H[k] || 0) > Date.now();
let vorige = {};
function hud() {
  const c = SCENES[S.scene], alles = S.stand === 'alles', min = S.stand === 'minimaal', peek = zicht('kijk') || alles;
  if (c.moment) { const [a, b, g, m] = c.moment; return `<img class="bg" src="img/${c.bg}.jpg" alt=""><div class="hud"><div class="moment"><div class="band"><div><b>${a}</b><p>${b}</p></div><div class="kolom" style="align-items:flex-end;gap:16px"><span class="loon">${ic('geld')}€${g}</span>${medailles(m).replace('medaille"', 'medaille" style="zoom:1.5"')}</div></div></div><div class="voet" style="justify-content:flex-end">${hint([['ok'], 'verder'])}</div></div>`; }
  const nieuw = {}; const deel = (id, html, anim = 'in1') => { nieuw[id] = 1; return html.replace('class="', `class="${vorige[id] ? '' : anim + ' '}`); };
  const hp = Math.max(1, c.hp - (H.schade || 0)); const ster = Math.min(5, (c.ster || 0) + (H.ster || 0));
  const uit = [UIT.minimap?.(S.scene, ster) || ''];
  const balken = !min && (peek || hp < 5 || c.ar);
  if (balken) uit.push(deel('balk', `<div class="p balk"><div>${ic('hart_vol')}${hart(hp)}</div>${c.ar || peek ? `<div>${ic('schild')}${hart(c.ar || 0, 5, 'ar')}</div>` : ''}</div>`));
  else if (!min && zicht('plek')) uit.push(deel('plek', `<div class="p plek">${ic('plek')}${c.plek || 'Binnenstad'}</div>`, 'inl'));
  if (c.doel) {
    const [i, t, af, r] = c.doel;
    uit.push(deel('doel', `<div class="p doel">${c.afslag ? `<span class="pic g" aria-label="Over 50 meter rechtsaf">${ic(c.afslag[0])}${c.afslag[1]}</span>` : `<span class="pic ${c.rood ? 'r' : ''}">${ic(i)}</span>`}<span class="tx">${t}${c.stap ? pips(c.stap[0] - 1, c.stap[1], 1) : ''}</span>${af ? `<span class="af">${r == null ? ic(i) : `<span style="rotate:${r}deg;display:block">${ic('pijl_vol', 22)}</span>`}${af}</span>` : ''}</div>`, 'inb'));
  }
  const rechts = [];
  if (ster) rechts.push(deel('ster', `<div class="p jaag"><span class="oog ${zicht('zoekt') ? 'zoekt' : ''}" role="img" aria-label="${zicht('zoekt') ? 'Ze zoeken je' : 'Ze zien je'}">${ic(zicht('zoekt') ? 'oog_uit' : 'oog')}</span>${sterren(ster)}</div>`, 'inb'));
  if (!min && (peek || zicht('geld'))) rechts.push(deel('geld', `<div class="p">${ic('geld')}${zicht('geld') ? '<span class="plusgeld">+50</span>' : ''}${euro(geld)}</div>`, 'inb'));
  if (peek && !min) rechts.push(deel('klok', `<div class="p">${ic('zon')}13:40</div>`, 'inb'));
  if (c.klus) uit.push(`<div class="p klus"><span class="tijd">${ic('tijd')}${c.klus[0]}</span>${medailles(c.klus[1])}</div>`);
  if (rechts.length) uit.push(`<div class="rb" ${c.klus ? 'style="top:176px"' : ''}>${rechts.join('')}</div>`);
  if (!min && zicht('tel')) uit.push(deel('tel', `<div class="p tel"><span class="face" style="background-image:url(img/tessa.jpg)"></span><div style="flex:1"><b>Tessa</b><p>Eten we vanavond weer eierballen?</p></div>${cap('bel')}</div>`, 'inl'));
  if (zicht('tip') && !zicht('tel')) uit.push(deel('tip', UIT.tip(), 'inl'));
  if (!min && zicht('radio')) uit.push(deel('radio', `<div class="p radio">${ic('muziek')}<div><b>Nachtstreek</b><span class="fijn">Rikus</span></div></div>`, 'inl'));
  if (c.sub) uit.push(`<div class="onder"><b>${c.sub[0]}</b> ${c.sub[1]}</div>`);
  if (c.prompt) uit.push(`<div class="p prompt" style="left:${c.prompt[2]}px;top:${c.prompt[3]}px">${cap('doe')}${ic(c.prompt[0])}${c.prompt[1]}</div>`);
  if (c.wapen || (peek && !c.snel && !min)) uit.push(deel('wapen', `<div class="p wapen"><img src="img/pistool.png" alt="Pistool"><span>12</span><span class="fijn">24</span></div>`));
  if (c.snel) {
    const [v, g, rpm] = c.snel; const O = 2 * Math.PI * 78, b = O * .72;
    uit.push(`<div class="p snel" role="img" aria-label="${v} kilometer per uur, versnelling ${g}"><svg class="m" viewBox="0 0 178 178"><g fill="none" stroke-width="13" transform="rotate(140 89 89)"><circle cx="89" cy="89" r="72" stroke="#e6dabd" stroke-dasharray="${b * .92} 999"/><circle cx="89" cy="89" r="72" stroke="#0e6b3c" stroke-dasharray="${b * .92 * rpm / 100} 999"/></g></svg><b>${v}</b><small>km/u</small><span class="gang">${g}</span></div>`);
    if (H.schade) uit.push(deel('schade', `<div class="p schade">${ic('auto')}${hart(5 - H.schade)}</div>`));
  }
  if (c.maten) uit.push(`<div class="maat">${SPELERS.slice(1).map(([n, v, k, i]) => `<div role="img" aria-label="${n}">${vorm(v, k, 'speler')}<small>${ic(i)}</small></div>`).join('')}</div>`);
  if (c.stem || H.stem) { const s = H.stem || c.stem; if (!H.gestemd) uit.push(`<div class="p stem">${ic(s[0])}<span>${s[1]}</span>${pips(1, 3)}<span class="rij">${cap('ja')}${ic('vinkje', 28)}</span><span class="rij">${cap('nee')}${ic('kruis', 28)}</span></div>`); }
  if (zicht('bewaar') && !rechts.length && !c.klus) uit.push(`<span class="bew" role="img" aria-label="Opgeslagen">${ic('opslaan')}</span>`);
  if (S.apparaat === 'touch') uit.push(`<div class="touch"><span style="left:290px;bottom:120px;width:120px;height:120px">${ic('rooster')}</span><span style="right:230px;bottom:60px">${ic(c.snel ? 'stop' : 'pijl_omhoog')}</span><span style="right:250px;bottom:160px">${ic(c.snel ? 'uitgang' : 'hand')}</span><span style="right:340px;bottom:60px">${ic('puntjes')}</span></div>`);
  if (S.wiel >= 0) uit.push(wiel());
  vorige = nieuw;
  return `<img class="bg" src="img/${c.bg}.jpg" alt=""><div class="hud">${uit.join('')}</div>`;
}
const WIEL = [['kaart', 'Kaart'], ['muziek', 'Radio'], ['kleding', 'Andere kleren'], ['hand', 'Groeten'], ['mes', 'Slaan'], ['camera', 'Filmcamera'], ['route', 'Routepunt'], ['telefoon', 'Telefoon']];
const vak = (x) => (+x === 0 && UIT.snel?.()) || WIEL[x]; // bovenaan staat wat je hebt vastgezet; de kaart heeft al een eigen knop
const wiel = () => `<div class="wiel" role="dialog" aria-label="Wiel">${WIEL.map((_, x) => { const [i, n] = vak(x), h = x / WIEL.length * 2 * Math.PI - Math.PI / 2; return btn('wielkies:' + x, ic(i), S.wiel === x ? 'op nu' : '', `aria-label="${n}" style="left:${640 + 220 * Math.cos(h)}px;top:${360 + 220 * Math.sin(h)}px"`); }).join('')}<div class="hart">${vak(S.wiel)[1]}</div></div>`;

/* ---------- Tekenen, handelen, navigeren ---------- */
const SCHERMEN = { titel, pauze, spel: hud };
const VRAAG = { stoppen: ['aan_uit', 'Stoppen met spelen?', 'Stoppen'], hoofdmenu: ['menu', 'Terug naar het hoofdmenu?', 'Hoofdmenu'], sessie: ['uitgang', 'Uit de groep stappen?', 'Uit de groep'] };
const vraagBlad = () => { const [i, t, j] = VRAAG[S.vraag]; return `<div class="vraagdoek"><div class="p vraag" role="alertdialog" aria-label="${t}">${ic(i, 76)}<h2>${t}</h2><span class="rij k">${ic('vinkje', 24)}Net opgeslagen</span><span class="rij" style="gap:16px">${knop('vraagja', i, j, 'geel nu')}${knop('vraagnee', 'terug', 'Terug')}</span></div></div>`; };
const NU = { titel: 'nu-hoofdmenu', nu: 'nu-overzicht', activiteiten: 'nu-activiteiten', opslaan: 'nu-opslaan' };
const oudBeeld = () => S.scherm === 'titel' ? (S.vel ? '' : NU.titel) : S.scherm === 'pauze' ? NU[subNu() || S.tab] || '' : SCENES[S.scene].nu || '';
// de knop die je had is weg (weggehaald, dichtgeklapt): ga verder op de knop die er het dichtst bij ligt
const naast = (a) => { let best = null, bs = 1e9; for (const el of stage.querySelectorAll('.f')) { if (el.closest('[inert]') || el.getAttribute('aria-disabled') === 'true') continue; const b = el.getBoundingClientRect(), d = b.width ? Math.hypot(a.left - b.left, a.top - b.top) : 1e9; if (d < bs) { bs = d; best = el; } } return best; };
function teken(focus) {
  const had = focus ? '' : document.activeElement && stage.contains(document.activeElement) ? document.activeElement.dataset.a : '';
  const m = stage.querySelector('.melding'), waar = had && document.activeElement.getBoundingClientRect();
  stage.innerHTML = SCHERMEN[S.scherm]() + (S.vraag ? vraagBlad() : '');
  if (m) stage.append(m);
  if (S.vraag) for (const x of stage.children) if (!x.matches('.vraagdoek, .melding')) x.inert = true; // de rest van het scherm wacht op het antwoord
  if (S.oud && oudBeeld()) stage.insertAdjacentHTML('beforeend', `<div class="oud"><img src="img/${oudBeeld()}.jpg" alt="Het scherm zoals het nu is"><b class="p">Zoals het nu is</b></div>`); else S.oud = false;
  stage.classList.toggle('rustig', !!S.set['toegangRustig drukwerk']); stage.classList.toggle('stil', !!S.set['toegangMinder beweging']);
  const el = (had && [...stage.querySelectorAll('.f')].find((x) => x.dataset.a === had)) || (waar && naast(waar)) || (S.vraag && stage.querySelector('.vraag .nu')) || (focus && (stage.querySelector('.f.nu') || stage.querySelector('main .geel.f') || stage.querySelector('main .f, .f')));
  if (el) el.focus({ preventScroll: true });
  buiten(); UIT.na?.();
}
let mt = 0;
function melding(t, i = 'vinkje') { stage.querySelector('.melding')?.remove(); stage.insertAdjacentHTML('beforeend', `<div class="p melding" role="status">${ic(i)}<span></span></div>`); stage.querySelector('.melding span').textContent = t; clearTimeout(mt); mt = setTimeout(() => stage.querySelector('.melding')?.remove(), 1800); }
const kiesTab = (t) => { S.snel = null; S.viaVast = false; if (t === 'vast') return UIT.openVast(); S.diep = ''; S.tab = t; };
const naarTab = (d) => { const l = tabs(), nu = UIT.via?.() ? 'vast' : S.tab, i = l.findIndex(([t]) => t === nu); kiesTab(l[(i + d + l.length) % l.length][0]); teken(true); };
const naarSub = (d) => { if (UIT.via?.()) return; S.snel = null; S.diep = ''; const l = SUBS[S.tab]; if (!l) return; const i = l.findIndex(([t]) => t === subNu()); S.sub[S.tab] = l[(i + d + l.length) % l.length][0]; teken(true); };
const DOE = {
  verder() { S.scherm = 'spel'; S.vel = ''; vorige = {}; teken(true); tijdelijk('plek'); },
  vel(v) { S.vel = v || ''; teken(true); }, tab(t) { kiesTab(t); teken(); }, sub(t) { S.snel = null; S.viaVast = false; S.diep = ''; S.sub[S.tab] = t; teken(); }, diep(d) { S.snel = null; S.diep = d; teken(true); }, vraag(v) { S.vraag = v; teken(true); }, vraagnee() { S.vraag = ''; teken(true); }, vraagja() { const v = S.vraag; S.vraag = ''; if (v === 'sessie') { S.sessie = false; teken(true); melding('Je speelt weer alleen', 'solo'); } else { S.scherm = 'titel'; S.vel = ''; teken(true); if (v === 'stoppen') melding('Opgeslagen. Tot morgen!', 'aan_uit'); } },
  kies(k, v) { S.kies[k] = v; teken(); }, activiteit(i) { S.tab = 'doen'; S.sub.doen = 'activiteiten'; S.kies.act = i; S.kies.soort = 'alles'; teken(true); },
  instellingen() { S.scherm = 'pauze'; S.tab = 'systeem'; S.sub.systeem = 'instellingen'; S.vanTitel = true; teken(true); },
  kaartdoel() { S.tab = 'kaart'; S.kies.plek = 'doel'; teken(true); },
  naartitel() { S.scherm = 'titel'; S.vel = ''; teken(true); }, afsluiten() { DOE.vraag('stoppen'); }, melden() { melding('Meldformulier open', 'bericht'); }, over() { S.scherm = 'pauze'; S.tab = 'systeem'; S.sub.systeem = 'over'; S.vanTitel = true; teken(true); },
  update() { melding('Nieuwe versie: open de downloadpagina', 'download'); }, opgeslagen() { melding('Opgeslagen', 'opslaan'); }, nogniet() { melding('Nog niet gehaald', 'slot'); }, toast(...t) { melding(t.join(':')); },
  samenopen() { S.sessie = true; S.scherm = 'pauze'; S.tab = 'samen'; S.vel = ''; teken(true); }, sessieuit() { S.sessie = false; teken(true); melding('Je speelt weer alleen', 'solo'); },
  voorstel(n) { melding(`Voorstel verstuurd: ${n.toLowerCase()}. De groep stemt.`, 'spelers'); }, cheat(x) { if (x > 4) return; S.set['cheat' + x] = !S.set['cheat' + x]; teken(); },
  standaard(g) { for (const k of Object.keys(S.set)) if (k.startsWith(g)) delete S.set[k]; teken(); melding('Standaard hersteld', 'herstart'); },
  zet(g, naam, d = 1) { const r = INSTEL.find((x) => x[0] === g)[3].find((x) => x[0] === naam) || [naam, '', false]; const v = waarde(g, r); const n = Array.isArray(r[2]) ? (v + d + r[2].length) % r[2].length : typeof r[2] === 'boolean' ? !v : d > 0 && v >= 10 ? 0 : Math.max(0, v + d); S.set[g + naam] = n; if (r[4] === 'hud') S.stand = ['slim', 'alles', 'minimaal'][n]; teken(); },
  wielkies(x) { const n = WIEL[x]; S.wiel = -1; teken(); if (n[1] === 'Radio') tijdelijk('radio'); else if (n[1] === 'Kaart') { S.scherm = 'pauze'; S.tab = 'kaart'; teken(true); } else melding(n[1], n[0]); },
};
const UIT = {}; // haken voor uitbreiding.js
const doe = (a) => { const [n, ...r] = a.split(':'); DOE[n]?.(...r); };
function terug() {
  if (S.oud) { S.oud = false; return teken(); }
  if (S.vraag) return DOE.vraagnee();
  if (UIT.terug?.()) return;
  if (S.wiel >= 0) { S.wiel = -1; return teken(); }
  if (S.scherm === 'titel') { if (S.vel) DOE.vel(''); return; }
  if (S.scherm === 'spel') { S.scherm = 'pauze'; S.tab = 'nu'; S.diep = ''; S.viaVast = false; S.vanTitel = false; UIT.bijPlek?.(); return teken(true); }
  if (S.snel || (UIT.via?.() && S.diep)) { S.snel = null; S.diep = ''; return DOE.verder(); } // uit het wiel geopend: meteen terug het spel in
  if (S.diep) { S.diep = ''; return teken(true); }
  if (S.vanTitel) { S.vanTitel = false; return DOE.naartitel(); }
  DOE.verder();
}
const bedekt = (el, b) => { const o = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!o && stage.contains(o) && !el.contains(o) && !o.contains(el); };
function loop(dx, dy, herhaald) { // de dichtstbijzijnde knop in die richting
  const veld = stage.querySelector('.vraag') || stage, nu = document.activeElement;
  if (!veld.contains(nu) || !nu.classList.contains('f')) { (veld.querySelector('.f.nu') || veld.querySelector('.f'))?.focus({ preventScroll: true }); return; }
  if (S.wiel >= 0) { S.wiel = (S.wiel + (dx || dy) + WIEL.length) % WIEL.length; return teken(true); }
  if (dx && nu.classList.contains('instel') && nu.dataset.a.startsWith('zet:')) { const [, g, n] = nu.dataset.a.split(':'); return herhaald && nu.getAttribute('role') === 'switch' ? undefined : DOE.zet(g, n, dx); }
  const a = nu.getBoundingClientRect(), mx = (a.left + a.right) / 2, my = (a.top + a.bottom) / 2; let best = null, bs = 1e9, ruim = null, rs = 1e9;
  for (const el of veld.querySelectorAll('.f')) {
    if (el === nu) continue; const b = el.getBoundingClientRect(); if (!b.width) continue;
    const bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2, midden = dx ? (bx - mx) * dx : (by - my) * dy; if (midden < 4) continue;
    const ver = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : (dy > 0 ? b.top - a.bottom : a.top - b.bottom);
    const scheef = dx ? Math.max(0, a.top - b.bottom, b.top - a.bottom) * 3 + Math.abs(my - by) * .4 : Math.max(0, a.left - b.right, b.left - a.right) * 3 + Math.abs(mx - bx) * .4;
    const naastAs = dx ? b.bottom <= a.top || b.top >= a.bottom : b.right <= a.left || b.left >= a.right; // recht vooruit gaat voor schuin
    const s = ver + scheef + (naastAs ? 400 : 0); if (ver >= -6 ? s >= bs : midden + scheef >= rs) continue; if (bedekt(el, b)) continue;
    if (ver >= -6) { bs = s; best = el; } else { rs = midden + scheef; ruim = el; }
  }
  (best || ruim)?.focus({ preventScroll: true });
}
let houd = 0;
const startHoud = (el) => { if (houd) return; el.classList.add('houdt'); houd = setTimeout(() => { houd = 0; el.classList.remove('houdt'); doe(el.dataset.a); }, 900); };
const stopHoud = () => { if (!houd) return; clearTimeout(houd); houd = 0; stage.querySelectorAll('.houdt').forEach((x) => x.classList.remove('houdt')); melding('Houd vast om te bevestigen', 'waarschuwing'); };
stage.addEventListener('click', (e) => { if (S.oud) { S.oud = false; return teken(); } const b = e.target.closest('[data-a]'); if (b && !b.hasAttribute('data-hold') && b.getAttribute('aria-disabled') !== 'true') doe(b.dataset.a); });
stage.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-hold]'); if (b) startHoud(b); });
addEventListener('pointerup', stopHoud);
function toets(k) {
  const g = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (k === 'ArrowUp' && S.scherm === 'spel' && S.wiel < 0 && zicht('tip') && !zicht('tel')) return DOE.tip(), true;
  if (g) return S.scherm === 'spel' && S.wiel < 0 ? false : (loop(...g), true);
  if (k === 'Escape') return terug(), true;
  if (UIT.toets?.(k)) return true;
  if (S.scherm === 'pauze') { if (k === 'q' || k === 'e') return naarTab(k === 'e' ? 1 : -1), true; if (k === '[' || k === ']') return naarSub(k === ']' ? 1 : -1), true; }
  if (S.scherm === 'spel') { if (k === 'Tab') { S.wiel = S.wiel < 0 ? 0 : -1; teken(true); return true; } if (k === 'j' || k === 'n') { if (SCENES[S.scene].stem) { H.gestemd = 1; teken(); melding(k === 'j' ? 'Jij stemt voor' : 'Jij stemt tegen', k === 'j' ? 'vinkje' : 'kruis'); } return true; } if (k === 'm') { S.scherm = 'pauze'; S.tab = 'kaart'; teken(true); return true; } if (k === 'Enter' && SCENES[S.scene].moment) { S.scene = 'lopen'; DOE.verder(); return true; } }
  return false;
}
const actief = () => document.fullscreenElement || doos.contains(document.activeElement) || doos.matches(':hover');
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !actief()) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'Tab' && S.scherm !== 'spel') return;
  if (k === 'Enter' || k === ' ') { const b = document.activeElement; if (b?.hasAttribute?.('data-hold')) { e.preventDefault(); if (!e.repeat) startHoud(b); return; } }
  if (S.apparaat !== 'toets' && S.apparaat !== 'touch' && !e.gdePad) { S.apparaat = 'toets'; }
  if (toets(k)) e.preventDefault();
});
addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') stopHoud(); });
// Controller: zelfde plekken als PAD_MAPS.menu in controls.js
// Zelfde plekken als PAD_MAPS.menu in controls.js; in de HUD opent LB het wiel en View de kaart, zoals te voet in het spel.
let pad = {}, herhaal = 0, padTijd = 0; const PADK = { 4: 'q', 5: 'e', 6: '[', 7: ']', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const LOOP = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] };
function padKnop(i) {
  const spel = S.scherm === 'spel' && S.wiel < 0, stem = spel && SCENES[S.scene].stem && !H.gestemd, kaart = S.scherm === 'pauze' && S.tab === 'kaart' && !S.diep && !S.vraag;
  if (i === 0) { if (stem) return toets('j'); const b = document.activeElement; if (b?.hasAttribute?.('data-hold')) startHoud(b); else if (b?.dataset?.a && stage.contains(b)) b.click(); else toets('Enter'); return; }
  if (i === 1) { if (stem) toets('n'); else if (!spel) terug(); return; }
  if (i === 9) { if (S.scherm === 'pauze' && !S.vraag && !S.vanTitel) { S.diep = ''; DOE.verder(); } else terug(); return; }
  if (S.vraag && !LOOP[i]) return;
  if (i === 3) return toets(spel ? 'Enter' : '/');
  if (S.scherm === 'spel' && i === 4) return toets('Tab');
  if (spel && i === 8) return toets('m');
  if (kaart && (i === 6 || i === 7)) return DOE.zoom(i === 6 ? 1 : -1);
  if (i === 2) return kaart ? UIT.speld?.() : toets('p');
  if (PADK[i]) toets(PADK[i]);
}
function padlus() {
  let g = null; try { g = [...navigator.getGamepads()].find(Boolean); } catch { return; }
  if (g) {
    const nu = performance.now(), dt = Math.min(50, nu - padTijd); padTijd = nu;
    const knoppen = {}; g.buttons.forEach((b, i) => { knoppen[i] = b.pressed; }); const [x, y, rx = 0, ry = 0] = g.axes, ver = Math.max(Math.abs(x), Math.abs(y));
    if (S.scherm === 'spel' && S.wiel >= 0) { if (Math.hypot(x, y) > .6) { const w = (Math.round((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI) * WIEL.length) + WIEL.length) % WIEL.length; if (w !== S.wiel) { S.wiel = w; teken(true); } } }
    else { const r = Math.abs(x) >= Math.abs(y) ? (x < 0 ? 14 : 15) : (y < 0 ? 12 : 13); if (ver > (pad[r] ? .45 : .6)) knoppen[r] = true; } // alleen de sterkste richting, en pas los onder .45
    if (Math.hypot(rx, ry) > .2) UIT.schuif?.(rx, ry, dt);
    for (const s in knoppen) { const i = +s; if (!knoppen[i]) continue;
      if (!pad[i]) { const fam = /054c|dualsense|playstation/i.test(g.id) ? 'ps' : 'xbox'; if (S.apparaat !== fam) { S.apparaat = fam; teken(); } if (LOOP[i]) herhaal = nu + 400; padKnop(i); }
      else if (LOOP[i] && nu > herhaal && !(S.scherm === 'spel' && S.wiel < 0)) { herhaal = nu + 110; loop(...LOOP[i], true); } }
    if (pad[0] && !knoppen[0]) stopHoud(); pad = knoppen;
  }
  requestAnimationFrame(padlus);
}
padlus();
addEventListener('gamepaddisconnected', () => { pad = {}; if (!metPad()) return; S.apparaat = 'toets'; S.wiel = -1; if (S.scherm === 'spel') { S.scherm = 'pauze'; S.tab = 'nu'; S.vanTitel = false; } teken(true); melding('Controller weg', 'controller'); });

/* ---------- Bediening buiten het spelscherm ---------- */
const bar = document.getElementById('bar');
const GEBEUR = [['geld', 'Geld erbij', () => { geld += 50; tijdelijk('geld'); }], ['tel', 'Berichtje', () => tijdelijk('tel', 6)], ['tip', 'Bieten rijp', () => { S.tip = 'boerderij'; tijdelijk('tip', 8); }], ['tip2', 'Wedstrijd', () => { S.tip = 'spelers'; tijdelijk('tip', 8); }], ['hart', 'Schade', () => { H.schade = Math.min(4, (H.schade || 0) + 1); teken(); }], ['ster', 'Ster erbij', () => { H.ster = (H.ster || 0) + 1; teken(); }], ['zoekt', 'Uit het zicht', () => tijdelijk('zoekt', 5)], ['plek', 'Nieuwe buurt', () => tijdelijk('plek')], ['bewaar', 'Opgeslagen', () => tijdelijk('bewaar', 1.6)], ['kijk', 'Alles even tonen', () => tijdelijk('kijk')], ['wiel', 'Wiel', () => { S.wiel = 0; teken(true); }], ['weg', 'Wis alles', () => { for (const k in H) delete H[k]; teken(); }]];
const bk = (a, t, op) => `<button type="button" data-b="${a}" aria-pressed="${!!op}">${t}</button>`;
function buiten() {
  if (!bar) return; const f = document.activeElement?.dataset?.b;
  bar.innerHTML = `<div>${bk('s:titel', 'Hoofdmenu', S.scherm === 'titel')}${bk('s:pauze', 'Escape-menu', S.scherm === 'pauze')}${bk('s:spel', 'HUD', S.scherm === 'spel')}${bk('s:laden', 'Laadschermen', S.scherm === 'laden')}${bk('s:winkel', 'Winkels', S.scherm === 'winkel')}<span></span>${oudBeeld() ? bk('oud', S.oud ? 'Terug naar het voorstel' : 'Vergelijk met nu', S.oud) : ''}${bk('vol', 'Volledig scherm')}</div>
    ${S.scherm === 'spel' ? `<div><b>Situatie</b>${Object.entries(SCENES).map(([k, v]) => bk('c:' + k, v.n, S.scene === k)).join('')}</div>${SCENES[S.scene].moment ? '' : `<div><b>Er gebeurt iets</b>${GEBEUR.map((g, i) => bk('g:' + i, g[1])).join('')}</div>`}<div><b>HUD</b>${[['slim', 'Bij behoefte'], ['alles', 'Altijd'], ['minimaal', 'Minimaal']].map(([k, n]) => bk('h:' + k, n, S.stand === k)).join('')}</div>` : ''}
    ${UIT.balk?.() || ''}<div><b>Bediening</b>${[['toets', 'Toetsenbord'], ['xbox', 'Letterknoppen'], ['ps', 'Vormknoppen'], ['touch', 'Aanraken']].map(([k, n]) => bk('a:' + k, n, S.apparaat === k)).join('')}<span></span>${bk('r', 'Rustig drukwerk', S.set['toegangRustig drukwerk'])}${bk('m', 'Minder beweging', S.set['toegangMinder beweging'])}</div>`;
  if (f) bar.querySelector(`[data-b="${f}"]`)?.focus({ preventScroll: true });
}
bar?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-b]'); if (!b) return; const [n, v] = b.dataset.b.split(':');
  if (n === 's') { S.scherm = v; S.vel = ''; S.oud = false; S.wiel = -1; S.vanTitel = false; vorige = {}; teken(); } else if (n === 'c') { S.scene = v; S.oud = false; for (const k in H) delete H[k]; vorige = {}; teken(); } else if (n === 'l') DOE.laad(v); else if (n === 'g') GEBEUR[v][2]();
  else if (n === 'h') { S.stand = v; S.set['interfaceHUD'] = ['slim', 'alles', 'minimaal'].indexOf(v); teken(); } else if (n === 'a') { S.apparaat = v; teken(); } else if (n === 'oud') { S.oud = !S.oud; teken(); }
  else if (n === 'r') { S.set['toegangRustig drukwerk'] = !S.set['toegangRustig drukwerk']; teken(); } else if (n === 'm') { S.set['toegangMinder beweging'] = !S.set['toegangMinder beweging']; teken(); }
  else if (n === 'vol') { const p = doos.requestFullscreen?.(); p?.catch?.(() => melding('Volledig scherm kan hier niet', 'info')); }
});
const maat = () => { const r = doos.getBoundingClientRect(); const s = Math.min(r.width / 1280, r.height / 720); stage.style.transform = `translate(${(r.width - 1280 * s) / 2}px,${(r.height - 720 * s) / 2}px) scale(${s})`; };
const ro = new ResizeObserver(maat); ro.observe(doos); maat();
for (const b of document.querySelectorAll('[data-toon]')) b.addEventListener('click', () => { const [s, a, c] = b.dataset.toon.split(':'); S.scherm = s; S.vel = ''; S.oud = false; if (s === 'spel') { S.scene = a; for (const k in H) delete H[k]; } if (s === 'pauze') { S.tab = a; if (c) S.sub[a] = c; } teken(true); doos.scrollIntoView({ block: 'center', behavior: S.set['toegangMinder beweging'] ? 'auto' : 'smooth' }); });
window.PROEF = { toets, metPad, S, H, UIT, teken, doe, TABS, SUBS, SCENES, INSTEL, PAGINA, DIEP, SCHERMEN, DOE, ic, btn, tegel, knop, pips, hart, foto, cap, hint, keuzes, kiesNu, regel, medailles, vorm, SPELERS, MENSEN, melding, euro, bk, kop, zicht, stage, actief, get geld() { return geld; }, set geld(v) { geld = v; } }; // voor uitbreiding.js en de controles
}
