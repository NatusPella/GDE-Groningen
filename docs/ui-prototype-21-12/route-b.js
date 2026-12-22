// Route B (22-12): dezelfde stijl en motor als het eerste prototype, met een andere indeling van het menu.
// Zeven tabs, een klein pauzeblad tijdens een rit of wedstrijd, en elk systeem als een heel menu: doen en beheren bij elkaar, open je via Spelen of via Bedrijven. Hangt aan prototype.js, uitbreiding.js en winkels.js.
{
const { TABS, SUBS, SCENES, S, H, UIT, DIEP, PAGINA, SCHERMEN, DOE, VRAAG, KLEED, WINK, ic, btn, tegel, knop, pips, foto, cap, hint, kiesNu, melding, teken, bk, vorm, stage } = PROEF;
const { rond, diepKop } = KLEED, { pl, segment, maat } = WINK;
const romp = (html) => { const t = document.createElement('template'); t.innerHTML = html; t.content.firstElementChild.remove(); return t.innerHTML; }; // een bestaand blad zonder zijn kop
const kopje = (i, t, extra = '') => `<div class="rij sp bkop"><span class="kopje">${ic(i)}${t}</span>${extra}</div>`;
const regel = (i, t) => `<span class="rij k" style="font-size:21px">${ic(i, 28)}${t}</span>`;

TABS.splice(0, TABS.length, ['nu', 'thuis', 'Nu'], ['kaart', 'kaart', 'Kaart'], ['spelen', 'afspelen', 'Spelen', 1], ['bedrijven', 'koffer', 'Bedrijven', 1], ['bezit', 'spullen', 'Spullen'], ['samen', 'samen', 'Samen'], ['systeem', 'instellingen', 'Systeem']);
for (const k of ['doen', 'bedrijven', 'voortgang']) delete SUBS[k];
SUBS.spelen = [['alles', 'rooster', 'Alles'], ['verhaal', 'verhaal', 'Verhaal', 1], ['vervoer', 'trein', 'Vervoer'], ['werk', 'tas', 'Werk', 1], ['sport', 'voetbal', 'Sport'], ['album', 'fotos', 'Album']];
SUBS.bezit = [['spullen', 'spullen', 'Bij je'], ['kleding', 'kleding', 'Kleding'], ['garage', 'auto', 'Garage']];

/* ---------- Alle spellen in het spel ---------- */
// groep, teken, naam, beeld, niveau (van 6), waar je het ontdekt, afstand, titel en zin bij Verder; groot = eigen menu met onderdelen.
const SPEL = {
  trein: { g: 'vervoer', i: 'trein', n: 'Trein', bg: 'trein', l: 3, waar: 'Station', km: '1,2 km', t: 'Naar Delfzijl', u: 'Jouw trein vertrekt om 14:02.', groot: 1, bewaar: 'halte', stop: 'Loppersum', haltes: ['Groningen', 'Bedum', 'Loppersum', 'Appingedam', 'Delfzijl'], snel: [82, 2, 60], doel: ['trein', 'Loppersum', '2,1 km'],
    feit: [['tijd', '13:46'], ['vinkje', 'Op tijd']], extra: 'Dienstregeling', toetsen: [['W', 'pijl_omhoog', 'Meer kracht'], ['S', 'pijl_omlaag', 'Remmen'], ['K', 'oog', 'Ik let op'], ['H', 'bel', 'Hoorn'], ['C', 'camera', 'Camera'], ['E', 'uitgang', 'Uitstappen']],
    vrij: [['Trein', 'trein', [['stop', '', 'Stoptrein'], ['snel', '', 'Sneltrein']]], ['Lijn', 'route', [['del', '', 'Delfzijl'], ['eem', '', 'Eemshaven'], ['vee', '', 'Veendam']]], ['Tijd', 'zon', [['dag', '', 'Dag'], ['avond', '', 'Avond'], ['nacht', '', 'Nacht']]], ['Reizigers', 'spelers', [['weinig', '', 'Rustig'], ['veel', '', 'Druk']]]],
    delen: { dienst: ['rooster', 'Dienstregeling', [['14:02', 'Delfzijl', 5, '€140'], ['14:18', 'Eemshaven', 7, '€190'], ['14:31', 'Veendam', 4, '€120'], ['14:44', 'Leeuwarden', 8, '€240'], ['15:05', 'Nieuweschans', 6, '€170']], 'haltes'] } },
  bus: { g: 'vervoer', i: 'bus', n: 'Bus', bg: 'bus', l: 2, waar: 'Busstation', km: '1,1 km', t: 'Lijn naar Zuidhorn', u: 'De bus staat klaar op het station.', groot: 1, bewaar: 'halte', stop: 'Hoogkerk', haltes: ['Station', 'Paterswoldseweg', 'Hoogkerk', 'Zuidhorn'], snel: [46, 3, 55], doel: ['bus', 'Hoogkerk', '900 m'], feit: [['tijd', '13:52'], ['spelers', '14 mee']], extra: 'Lijnen',
    toetsen: [['W', 'pijl_omhoog', 'Gas'], ['S', 'pijl_omlaag', 'Remmen'], ['K', 'slot_open', 'Deuren'], ['H', 'bel', 'Toeter'], ['C', 'camera', 'Camera'], ['E', 'uitgang', 'Uitstappen']],
    vrij: [['Bus', 'bus', [['mid', '', 'Klein'], ['groot', '', 'Groot']]], ['Waar', 'route', [['stad', '', 'Stad'], ['streek', '', 'Ommeland']]], ['Tijd', 'zon', [['dag', '', 'Dag'], ['avond', '', 'Avond'], ['nacht', '', 'Nacht']]]],
    delen: { lijnen: ['route', 'Lijnen', [['Stad', 'Zernike', 6, '€80'], ['Stad', 'Beijum', 7, '€85'], ['Streek', 'Zuidhorn', 4, '€95'], ['Streek', 'Winsum', 6, '€110'], ['Nacht', 'Haren', 5, '€130']], 'haltes'] } },
  vracht: { g: 'vervoer', i: 'vrachtwagen', n: 'Vracht', bg: 'truck', l: 1, waar: 'Loods Westpoort', km: '3,8 km', t: 'Frituurvet naar Winsum', u: 'De tank is vol. Rustig in de bochten.', groot: 1, bewaar: 'lading', stop: 'Sauwerd', haltes: ['Westpoort', 'Adorp', 'Sauwerd', 'Winsum'], snel: [78, 6, 58], doel: ['pakket', 'Winsum', '6,4 km'], feit: [['pakket', 'Lading heel'], ['geld', '€260']], extra: 'Vrachtbeurs', zaak: 'vrachtzaak', eigen: { wagens: ['vrachtwagen', 'Wagenpark'] },
    toetsen: [['W', 'pijl_omhoog', 'Gas'], ['S', 'pijl_omlaag', 'Remmen'], ['Spatie', 'stop', 'Handrem'], ['H', 'bel', 'Toeter'], ['V', 'camera', 'Camera'], ['E', 'uitgang', 'Uitstappen']],
    vrij: [['Oplegger', 'vrachtwagen', [['koel', '', 'Koel'], ['zeil', '', 'Zeil'], ['kip', '', 'Kipper'], ['tank', '', 'Tank']]], ['Afstand', 'route', [['kort', '', 'Kort'], ['lang', '', 'Lang']]], ['Weer', 'wolk', [['zon', '', 'Zon'], ['regen', '', 'Regen'], ['mist', '', 'Mist']]], ['Met wie?', 'samen', [['alleen', '', 'Alleen'], ['konvooi', '', 'Konvooi']]]],
    delen: { beurs: ['pakket', 'Vrachtbeurs', [['Tank', 'Winsum', 2, '€260'], ['Koel', 'Lauwersoog', 4, '€410'], ['Kipper', 'Hoogkerk', 1, '€180'], ['Zeil', 'Stadskanaal', 5, '€470'], ['Koel', 'Delfzijl', 3, '€350']], 'zwaar'] } },
  lucht: { g: 'vervoer', i: 'helikopter', n: 'Vliegen', bg: 'heli', l: 0, waar: 'Vliegveld Eelde', km: '9,2 km', t: 'Rondje Eelde', u: 'De helikopter staat warm te draaien.', groot: 1, stop: 'Paterswolde', haltes: ['Eelde', 'Paterswolde', 'Haren', 'Eelde'], snel: [144, 1, 48], doel: ['helikopter', 'Haren', '4,2 km'], kwijt: 'Deze vlucht vervalt', feit: [['hoogte', '60 m'], ['wind', 'Weinig wind']], extra: 'Vliegschool',
    toetsen: [['W', 'pijl_omhoog', 'Vooruit'], ['S', 'pijl_omlaag', 'Achteruit'], ['Spatie', 'hoogte', 'Stijgen'], ['Shift', 'pijl_omlaag', 'Dalen'], ['V', 'camera', 'Camera'], ['E', 'uitgang', 'Uitstappen']],
    vrij: [['Toestel', 'helikopter', [['heli', '', 'Helikopter'], ['kist', '', 'Vliegtuig'], ['zweef', '', 'Zwever']]], ['Weer', 'wolk', [['zon', '', 'Zon'], ['wind', '', 'Wind'], ['mist', '', 'Mist']]], ['Tijd', 'zon', [['dag', '', 'Dag'], ['avond', '', 'Avond'], ['nacht', '', 'Nacht']]]],
    delen: { school: ['studie', 'Vliegschool', [['Les 1', 'Opstijgen', 1, '3'], ['Les 2', 'Bochten', 2, '2'], ['Les 3', 'Door de ringen', 3, '1'], ['Les 4', 'Molenslalom', 4, '0'], ['Les 5', 'Noodlanding', 5, '0']], 'lastig'] } },
  water: { g: 'vervoer', i: 'boot', n: 'Varen', bg: 'water', l: 1, waar: 'Aan het Reitdiep', km: '900 m', t: 'Rondvaart', u: 'Acht mensen wachten aan de kade.' },
  taxi: { g: 'vervoer', i: 'taxi', n: 'Taxi', bg: 'taxi', l: 1, waar: 'Standplaats', km: '1,6 km', t: 'Een rit naar Winsum', u: 'De klant heeft haast en twee koffers.' },
  bezorg: { g: 'vervoer', i: 'pakket', n: 'Bezorgen', bg: 'voet', l: 3, waar: 'Vismarkt', km: '320 m', t: 'Soep voor vijf deuren', u: 'Warm bezorgen levert meer op.' },
  boer: { g: 'werk', i: 'tractor', n: 'Boerderij', bg: 'akker', l: 4, waar: 'Hoogkerk', km: '4,4 km', t: 'Bieten zijn rijp', u: 'Je veld bij Hoogkerk kan eraf.', groot: 1, dot: 1, stop: 'Hoogkerk', haltes: ['Begin', 'Half', 'Klaar'], snel: [12, 1, 40], doel: ['gewas', 'Haal de bieten eraf', ''], mee: 310, kwijt: 'deze klus vervalt', feit: [['gewas', 'Bieten'], ['geld', '€310']], extra: 'Velden', zaak: 'boerderij', eigen: { machines: ['tractor', 'Machines'], erf: ['koe', 'Erf'], team: ['spelers', 'Team'], kas: ['loopbaan', 'Kasboek'] },
    toetsen: [['W', 'pijl_omhoog', 'Gas'], ['S', 'pijl_omlaag', 'Remmen'], ['Spatie', 'stop', 'Handrem'], ['H', 'bel', 'Toeter'], ['V', 'camera', 'Camera'], ['E', 'uitgang', 'Uitstappen']],
    vrij: [['Klus', 'tractor', [['oogst', '', 'Oogsten'], ['ploeg', '', 'Ploegen'], ['zaai', '', 'Zaaien']]], ['Gewas', 'gewas', [['biet', '', 'Bieten'], ['graan', '', 'Graan'], ['ui', '', 'Uien']]], ['Tijd', 'zon', [['dag', '', 'Dag'], ['avond', '', 'Avond'], ['nacht', '', 'Nacht']]]], delen: { velden: ['gewas', 'Velden'] } },
  horeca: { g: 'werk', i: 'kookpot', n: 'Horeca', bg: 'kermis', l: 2, waar: 'Grote Markt', km: '500 m', t: 'Avonddienst', u: 'De frituur is heet.', zaak: 'burger', eigen: { wagen: ['burger', 'Snackwagen'] } },
  handhaving: { g: 'werk', i: 'schild', n: 'Handhaving', bg: 'politie', l: 0, waar: 'Bureau', km: '1,3 km', t: 'Ronde door de wijk', u: 'Vier foute parkeerders gemeld.' },
  kantoor: { g: 'werk', i: 'tas', n: 'Kantoor', bg: 'stad', l: 0, waar: 'Stadhuis', km: '450 m', t: 'Loket drie', u: 'De rij staat al buiten.' },
  podium: { g: 'werk', i: 'podium', n: 'Podium', bg: 'kermis', l: 1, waar: 'Schouwburg', km: '360 m', t: 'Open podium', u: 'Vijf minuten, geen microfoon.' },
  kermis: { g: 'werk', i: 'reuzenrad', n: 'Kermis', bg: 'kermis', l: 0, waar: 'Kermis', km: '2,4 km', t: 'Kaartjes knippen', u: 'Het reuzenrad draait tot elf uur.' },
  klus: { g: 'werk', i: 'hamer', n: 'Bijbanen', bg: 'vismarkt', l: 2, waar: 'Prikbord', km: '200 m', t: 'Klusje van het prikbord', u: 'Iemand zoekt een handige buur.' },
  voetbal: { g: 'sport', i: 'voetbal', n: 'Voetbal', bg: 'stadion', l: 3, waar: 'Stadion', km: '2,1 km', t: 'Thuis tegen Oldambt', u: 'Speel meteen, de tijd springt naar zaterdag.', groot: 1, stop: 'de rust', haltes: ['Aftrap', 'Rust', 'Einde'], doel: ['voetbal', 'Stadjers 0 - 0 Oldambt', ''], kwijt: 'Deze wedstrijd vervalt', feit: [['tijd', '23 minuten'], ['voetbal', '0 - 0']], extra: 'Opstelling', zaak: 'club', eigen: { club: ['kroon', 'Club'] },
    toetsen: [['WASD', 'rennen', 'Lopen'], ['Spatie', 'voetbal', 'Schieten'], ['E', 'spelers', 'Passen'], ['1', 'vlag', 'Stijl'], ['2', 'rooster', 'Opstelling'], ['3', 'camera', 'Camera']], delen: { elf: ['spelers', 'Elftal'], training: ['rennen', 'Training'], stand: ['prestaties', 'Stand'] } },
  padel: { g: 'sport', i: 'padel', n: 'Padel', bg: 'vismarkt', l: 2, waar: 'Padelbaan', km: '1,4 km', t: 'Potje dubbel', u: 'Tessa speelt mee.' },
  golf: { g: 'sport', i: 'golf', n: 'Golf', bg: 'stad', l: 1, waar: 'Stadspark', km: '2,3 km', t: 'Discgolf, negen manden', u: 'De baan is vrij.' },
  vissen: { g: 'sport', i: 'vis', n: 'Vissen', bg: 'water', l: 3, waar: 'Hoornsemeer', km: '2,0 km', t: 'Snoek bij het Hoornsemeer', u: 'Ze bijten vanavond goed.', boek: ['diep:visboek', 'visboek', 'Visboek'] },
  race: { g: 'sport', i: 'vlag', n: 'Racen', bg: 'ring', l: 0, waar: 'De ring', km: '3,1 km', t: 'Rondje ring', u: 'Vier auto\'s staan te brommen.' },
  buiten: { g: 'sport', i: 'boom', n: 'Buiten', bg: 'duif', l: 1, waar: 'Noorderplantsoen', km: '700 m', t: 'Wandeling', u: 'Drie routes in de buurt.' },
};
const VERHAAL = { i: 'verhaal', n: 'Verhaal', bg: 'vismarkt', t: 'Papieren wapens', u: 'Laat het briefje aan Berend zien.', km: '1,1 km' };
const info = (k) => k === 'verhaal' ? VERHAAL : SPEL[k];

/* ---------- Drie voorbeeldspelers: niets, een beetje en alles ---------- */
const alles = Object.keys(SPEL);
const SPELER = {
  nieuw: { n: 'Net begonnen', ken: ['bezorg'], recent: [], zaak: [], veld: [0, 0, 0, 0] },
  half: { n: 'Halverwege', ken: ['trein', 'bus', 'taxi', 'bezorg', 'vracht', 'boer', 'horeca', 'podium', 'klus', 'voetbal', 'padel', 'vissen'], recent: ['boer', 'voetbal', 'trein'], zaak: ['boerderij', 'burger', 'winkel', 'club'], veld: [1, 1, 1, 3] },
  vol: { n: 'Alles in bezit', ken: alles, recent: ['trein', 'vracht', 'voetbal'], zaak: ['boerderij', 'burger', 'winkel', 'club', 'gebouw', 'vrachtzaak'], veld: [6, 5, 4, 25] },
};
const zetSpeler = (k) => { S.speler = k; S.recent = [...SPELER[k].recent]; S.bezig = S.recent[0] || 'verhaal'; S.rit = ''; S.bewaard = {}; S.silo = 1; S.club = SPELER[k].zaak.includes('club'); S.spel = 'trein'; S.sub = {}; S.kies = {}; S.diep = ''; const z = SPELER[k].zaak; TABS[3][3] = SUBS.spelen[3][3] = z.length ? 1 : 0; SUBS.bedrijven = [...Object.entries(ZAAK).filter(([q]) => z.includes(q)).map(([q, [i, n, , d]]) => [q, i, n, d]), ['bord', 'bord', 'Te koop']]; };
const P = () => SPELER[S.speler], ken = (k) => k === 'verhaal' || P().ken.includes(k), niveau = (k) => S.speler === 'vol' ? Math.min(6, SPEL[k].l + 2) : S.speler === 'nieuw' ? 1 : SPEL[k].l;

/* ---------- Beginnen, bewaren, wisselen ---------- */
for (const c of Object.values(SCENES)) delete c.bezig; // instappen telt niet als wisselen; pas een dienst, wedstrijd of klus wel
for (const k of alles) if (SPEL[k].groot) { const s = SPEL[k]; SCENES['b_' + k] = { n: s.n, i: s.i, bg: s.bg, nu: 0, doel: s.doel, snel: s.snel, plek: s.stop, hp: 5, kort: k }; }
SCENES.b_klein = { n: 'Kleine klus', i: 'hamer', bg: 'voet', nu: 0, doel: ['pakket', 'Soep voor vijf deuren', '320 m', 20], stap: [2, 5], hp: 5, kort: 'bezorg' };
Object.assign(SPEL.bezorg, { mee: 24, kwijt: 'deze klus vervalt' });
for (const k of ['boer', 'trekker', 'voetbal', 'wedstrijd']) delete SCENES[k];
// Eerlijk stoppen: een trein of bus wacht bij de laatste halte, vracht houdt zijn lading. Een korte klus, vlucht of wedstrijd vervalt, en dat staat er vooraf bij.
const slot = (k) => { const s = SPEL[k]; return s.bewaar === 'halte' ? ['opslaan', `Later verder vanaf ${s.stop}`] : s.bewaar ? ['opslaan', `Je lading wacht bij ${s.stop}`] : s.mee ? ['geld', `Je houdt €${s.mee}, ${s.kwijt}`] : ['waarschuwing', s.kwijt || 'Deze klus vervalt']; };
const leg = () => { const k = S.rit; S.rit = ''; if (!k) return ''; if (SPEL[k].bewaar) S.bewaard[k] = SPEL[k].stop; return SPEL[k].bewaar ? `${SPEL[k].n} bewaard` : SPEL[k].mee ? `€${SPEL[k].mee} verdiend` : `${SPEL[k].n} gestopt`; };
DOE.begin = (k, zeker) => {
  if (S.rit && S.rit !== k && !SPEL[S.rit].bewaar && zeker !== true) { S.wil = k; VRAAG.wissel = ['stop', `Stoppen met ${{ boer: 'de boerenklus', voetbal: 'de wedstrijd', lucht: 'de vlucht' }[S.rit] || 'deze klus'}?`, 'Stoppen', slot(S.rit)]; return DOE.vraag('wissel'); }
  const was = S.rit && S.rit !== k ? leg() : '';
  if (k === 'verhaal') { S.bezig = k; S.scene = 'lopen'; return DOE.route(k); }
  const terug = S.bewaard[k], s = SPEL[k]; delete S.bewaard[k];
  if (S.bezig !== k && S.bezig !== 'verhaal') S.recent = [S.bezig, ...S.recent.filter((q) => q !== S.bezig)];
  S.recent = [k, ...S.recent.filter((q) => q !== k)]; S.rit = S.bezig = k; S.diep = '';
  if (s.groot) S.scene = 'b_' + k; else { S.scene = 'b_klein'; Object.assign(SCENES.b_klein, { bg: s.bg, doel: [s.i, s.t, ''], kort: k }); }
  DOE.verder0(); melding(was || (terug ? `Verder vanaf ${terug}` : s.groot ? `${s.n} begint` : 'Succes!'), was ? 'opslaan' : s.i);
};
const jaB = DOE.vraagja; DOE.vraagja = () => { if (S.vraag !== 'wissel') return jaB(); S.vraag = ''; DOE.begin(S.wil, true); };
DOE.route = (k) => { const s = info(k); DOE.verder0(); melding(`Route naar ${k === 'verhaal' ? 'Berend' : s.waar}`, 'route'); };
DOE.halt = () => { const n = leg(); S.scene = 'lopen'; DOE.verder0(); melding(n, 'opslaan'); };
DOE.spel = (k, deel = 'verder') => { S.scherm = 'pauze'; S.vanTitel = false; S.wiel = -1; S.tab = 'spelen'; if (SPEL[k]) S.sub.spelen = SPEL[k].g; S.diep = 'spel'; S.spel = k; S.kies['blad_' + k] = deel; teken(true); };
const DEUR = { boerderij: 'boer', burger: 'horeca', club: 'voetbal', vrachtzaak: 'vracht' }; // een bedrijf in de lijst opent hetzelfde menu als de tegel onder Spelen
DOE.blad = (k, t) => { if (S.scherm === 'pauze' && (S.diep === 'spel' ? S.spel === k : !S.diep && S.tab === 'bedrijven' && DEUR[PROEF.subNu()] === k)) { S.kies['blad_' + k] = t; teken(); } else DOE.spel(k, t); };
DOE.ontdek = (k) => { DOE.verder0(); melding(`Route naar ${SPEL[k].waar}`, 'route'); };
const klaarKnop = (k) => S.rit === k ? knop('verder', 'hervat', 'Verder', 'geel nu', 'ok') : S.bewaard[k] ? knop('begin:' + k, 'hervat', 'Verder', 'geel nu', 'ok') : k === 'voetbal' ? knop('competitie', 'afspelen', 'Nu spelen', 'geel nu', 'ok') : knop('begin:' + k, 'afspelen', 'Meteen beginnen', 'geel nu', 'ok') + knop('route:' + k, 'route', 'Zet route');
const zin = (k) => S.rit === k ? 'Je bent nog bezig.' : S.bewaard[k] ? SPEL[k].bewaar === 'lading' ? `Je lading wacht bij ${S.bewaard[k]}.` : `Je gaat verder vanaf ${S.bewaard[k]}.` : info(k).u;

/* ---------- Nu ---------- */
const wacht = (k) => S.bewaard[k] ? 'Bewaard' : info(k).t;
const rij = (k) => btn(k === 'verhaal' ? 'naar:spelen/verhaal' : 'spel:' + k, `${ic(info(k).i, 38)}<span class="kolom" style="gap:3px;align-items:flex-start;flex:1"><span>${info(k).n}</span><small>${wacht(k)}</small></span>${ic('volgende', 26)}`, 't brij');
PAGINA.nu = () => { const k = S.bezig, s = info(k), recent = [...(k === 'verhaal' ? [] : ['verhaal']), ...S.recent.filter((q) => q !== k)].slice(0, 4);
  return `<div class="twee" style="grid-template-columns:1fr 400px"><div class="foto bheld" style="background-image:linear-gradient(transparent 34%,rgba(29,27,23,.92)),url(img/${s.bg}.jpg)">${btn(k === 'verhaal' ? 'naar:spelen/verhaal' : 'spel:' + k, ic(s.i, 26) + s.n + ic('volgende', 20), 'knop bchip')}<h2 style="font-size:50px">${s.t}</h2><p style="font-size:19px">${zin(k)}</p><span class="rij" style="gap:14px">${k === 'verhaal' ? knop('route:verhaal', 'route', 'Volg de route', 'geel nu', 'ok') + knop('kaartdoel', 'kaart', 'Kaart') : klaarKnop(k)}</span></div>
  <div class="kolom" style="justify-content:space-between"><div>${recent.length ? kopje('hervat', 'Laatst gespeeld') + `<div class="kolom" style="gap:10px">${recent.map(rij).join('')}</div>` : kopje('plek', 'Dichtbij') + `<div class="kolom" style="gap:10px">${rij('bezorg')}${['klus', 'kantoor'].map((q) => onbekend(q, 'brij')).join('')}</div>`}</div>
  <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:10px">${[['opslaan', 'Opslaan', 'opgeslagen'], ['thuis', 'Thuis', 'diep:thuis'], ['fotos', 'Foto', 'toast:Fotomodus open'], ['hulp', 'Zit vast', 'toast:Je staat weer op de weg']].map(([i, t, a]) => tegel(a, i, t, { stijl: 'height:76px;gap:4px;font-size:16px', cls: 'klein' })).join('')}</div></div></div>`; };

/* ---------- Spelen ---------- */
const bekend = (k, h = 136) => tegel('spel:' + k, SPEL[k].i, SPEL[k].n, { extra: pips(niveau(k), 6), stijl: `height:${h}px;font-size:21px`, dot: S.bewaard[k] ? ic('opslaan') : SPEL[k].dot && P().veld[0] ? true : 0 });
const onbekend = (k, cls = '', h = 136) => btn('ontdek:' + k, `${ic('vraag', cls ? 38 : 0)}<span class="kolom" style="gap:3px;${cls ? 'align-items:flex-start' : 'align-items:center'}"><span>Onbekend</span><small>${SPEL[k].waar}</small></span>`, `t bvaag ${cls}`, `aria-label="Onbekend, ga kijken: ${SPEL[k].waar}" ${cls ? '' : `style="height:${h}px"`}`);
const verhaalBand = () => `<div class="foto bband" style="background-image:linear-gradient(90deg,rgba(29,27,23,.94) 30%,transparent),url(img/${VERHAAL.bg}.jpg)"><span class="kolom" style="gap:8px"><span class="rij k" style="gap:10px">${ic('verhaal', 26)}Akte ${pips(0, 5, 1)}</span><h2 style="font-size:40px">${VERHAAL.t}</h2></span><span class="rij" style="gap:12px">${knop('begin:verhaal', 'route', 'Volg de route', 'geel nu')}${knop('sub:verhaal', 'verhaal', 'Missies')}</span></div>`;
PAGINA.alles = () => { const r = S.recent.length ? [...new Set([...S.recent, ...P().ken])].slice(0, 4) : P().ken, nog = alles.filter((k) => !ken(k)).slice(0, 4);
  const tweede = nog.length ? kopje('kompas', 'Nog te ontdekken') + `<div class="grid b4">${nog.map((k) => onbekend(k, '', 112)).join('')}</div>` : kopje('ster', 'Waar je goed in bent') + `<div class="grid b4">${alles.filter((k) => !r.includes(k)).sort((a, b) => niveau(b) - niveau(a)).slice(0, 4).map((k) => bekend(k, 112)).join('')}</div>`;
  return `<div class="kolom" style="gap:14px">${verhaalBand()}<div>${kopje('hervat', S.recent.length ? 'Laatst gespeeld' : 'Dit ken je al')}<div class="grid b4">${r.map((k) => bekend(k, 112)).join('')}</div></div><div>${tweede}</div></div>`; };
const groep = (g) => () => { const l = alles.filter((k) => SPEL[k].g === g); return `<h2 style="margin-bottom:16px">${{ vervoer: 'Vervoer', werk: 'Werk', sport: 'Sport' }[g]}</h2><div class="grid b4">${[...l.filter(ken).map((k) => bekend(k, 180)), ...(g === 'sport' ? [tegel('diep:spelletjes', 'dobbelsteen', 'Spelletjes', { stijl: 'height:180px;font-size:21px' })] : []), ...l.filter((k) => !ken(k)).map((k) => onbekend(k, '', 180))].join('')}</div>`; };
for (const g of ['vervoer', 'werk', 'sport']) PAGINA[g] = groep(g);
const verhaalOud = PAGINA.verhaal; PAGINA.verhaal = () => verhaalOud().replace('data-a="verder"', 'data-a="begin:verhaal"').replace('</h2>', `</h2>${btn('diep:mensen', ic('spelers', 26) + 'Mensen', 'knop')}`);
DIEP.mensen = () => `<div style="height:100%;display:flex;flex-direction:column">${diepKop('Mensen')}<div style="flex:1;min-height:0">${PAGINA.mensen()}</div></div>`;
DIEP.spelletjes = () => `${diepKop('Spelletjes')}<div class="grid b4">${PROEF.ACTIV.filter((a) => ['Duivenmodus', 'Ballonjacht', 'Carbid schieten', 'Discgolf', 'Reuzenrad', 'Hogelandrit'].includes(a[0])).map((a) => tegel('toast:' + a[0] + ' staat op de kaart', a[1], a[0], { extra: `<small>${a[3]}</small>`, stijl: 'height:180px;font-size:21px' })).join('')}</div>`;
const ALBUM = [['prestaties', 'medaille', 'Prestaties'], ['veroverd', 'veroverd', 'Buurten'], ['dagboek', 'notitie', 'Dagboek'], ['fotos', 'fotos', "Foto's"]];
PAGINA.album = () => { const t = kiesNu('album', 'prestaties'); return `${segment('album', ALBUM, t)}<div class="balbum">${PAGINA[t]()}</div>`; };

// Eén spel: overal dezelfde volgorde. Verder, Vrij spelen, de onderdelen en, als het van jou is, ook alles om het te beheren.
const lijstDeel = (k, [, , l, maatNaam]) => { const x = Math.min(+kiesNu('keus', 0), l.length - 1), r = l[x], les = k === 'lucht'; const loon = (v, g = 26) => les ? PROEF.medailles(+v) : `<b style="font-size:${g}px">${v}</b>`;
  return `<div class="twee" style="grid-template-columns:1fr 330px;height:412px"><div class="kolom" style="gap:10px">${l.map((q, i) => btn('kies:keus:' + i, `<b>${q[0]}</b><span style="flex:1;text-align:left">${q[1]}</span>${pips(Math.min(q[2], 8), les || maatNaam === 'zwaar' ? 5 : 8)}${loon(q[3], 22)}`, `t brij bdienst ${i === x ? 'op nu' : ''}`)).join('')}</div>
  <div class="detail">${foto(SPEL[k].bg)}<h2>${r[1]}</h2>${maatNaam === 'haltes' ? regel('plek', `${r[2]} haltes`) : maatNaam === 'zwaar' ? maat('pakket', 'Zwaar', r[2]) : maat('ster', 'Lastig', r[2])}<span class="rij k">${les ? '' : ic('geld', 28)}${loon(r[3])}</span>${knop('begin:' + k, 'afspelen', 'Meteen beginnen', 'geel')}</div></div>`; };
const vrijDeel = (k) => { const s = SPEL[k]; return `<div class="twee" style="grid-template-columns:1fr 430px;height:412px"><div class="foto bheld" style="background-image:linear-gradient(transparent 50%,rgba(29,27,23,.9)),url(img/${s.bg}.jpg)"><h2 style="font-size:40px">${s.vrij.slice(0, 2).map(([n, , l]) => (l.find(([q]) => q === kiesNu(`v_${k}_${n}`, l[0][0])) || l[0])[2]).join(', ')}</h2></div><div class="detail" style="gap:9px">${s.vrij.map(([n, i, l]) => `<div><span class="kopje" style="margin-bottom:5px">${ic(i)}${n}</span>${segment(`v_${k}_${n}`, l, kiesNu(`v_${k}_${n}`, l[0][0]))}</div>`).join('')}${knop('begin:' + k, 'afspelen', 'Beginnen', 'geel')}</div></div>`; };
const DORP = [['Hoogkerk', 'bieten', '4,4 km'], ['Haren', 'fruit', '6,3 km'], ['Bedum', 'aardappelen', '9,1 km'], ['Leek', 'graan', '11 km'], ['Winsum', 'uien', '13 km'], ['Ten Boer', 'gras', '14 km'], ['Grijpskerk', 'graan', '19 km'], ['Spijk', 'bieten', '27 km']];
const VELDSOORT = [['Oogsten', 'oogst', 'Zelf oogsten'], ['Ploegen', 'tractor', 'Zelf ploegen'], ['Zaaien', 'gewas', 'Zelf zaaien'], ['Groeit nog', 'zandloper', '']];
const veldenDeel = () => { const n = P().veld, w = +kiesNu('veldsoort', 0), t = n[w], toon = Math.min(t, t > 6 ? 5 : 6), x = Math.min(+kiesNu('akkerb', 0), Math.max(0, toon - 1)), D = Array.from({ length: toon }, (_, i) => DORP[(i + [0, 1, 2, 3][w]) % DORP.length]), d = D[x];
  return `<div class="twee" style="grid-template-columns:1fr 330px;height:412px"><div>${`<div class="kies seg">${VELDSOORT.map(([v, i], q) => btn('kies:veldsoort:' + q, `${ic(i)}${v}<b class="baantal">${n[q]}</b>`, q === w ? 'op' : '', `aria-pressed="${q === w}"`)).join('')}</div>`}<div class="grid" style="grid-template-columns:repeat(3,1fr)">${D.map((q, i) => btn('kies:akkerb:' + i, `${pl('gewas:' + q[1], 78, 150)}<span>${q[0]}</span><small>${q[2]}</small>`, `t ${i === x ? 'op nu' : ''}`, 'style="height:168px;gap:6px"')).join('')}${t > toon ? tegel('naar:kaart', 'kaart', `Nog ${t - toon}`, { stijl: 'height:168px', cls: 'dicht2' }) : ''}</div></div>
  <div class="detail">${d ? `${pl('gewas:' + d[1], 120, 250)}<h2>${d[0]}</h2>${regel('navigatie', d[2])}${VELDSOORT[w][2] ? knop('begin:boer', VELDSOORT[w][1], VELDSOORT[w][2], 'geel') + knop('toast:Het team gaat aan de slag', 'spelers', t > 1 ? `Team doet alle ${t}` : 'Laat doen') + (P().zaak.includes('boerderij') ? knop('blad:boer:percelen', 'kaart', 'Percelen') : '') : regel('zandloper', 'Nog even wachten')}` : `<h2>Niets te doen</h2>${n.some(Boolean) ? '' : knop('diep:bord', 'bord', 'Land te koop', 'geel')}`}</div></div>`; };
const voetbalDeel = (t) => { const oud = S.kies.club; S.kies.club = t; const h = romp(PAGINA.spelers()); if (oud === undefined) delete S.kies.club; else S.kies.club = oud; return h; };
const verderDeel = (k) => { const s = SPEL[k]; return `<div class="twee" style="grid-template-columns:1fr 330px;height:412px"><div class="foto bheld" style="background-image:linear-gradient(transparent 38%,rgba(29,27,23,.92)),url(img/${s.bg}.jpg)"><h2 style="font-size:46px">${s.t}</h2><p style="font-size:19px">${zin(k)}</p><span class="rij" style="gap:14px">${klaarKnop(k)}</span></div>
  <div class="detail"><span class="kopje">${ic('loopbaan')}Niveau</span>${pips(niveau(k), 6)}${regel('plek', s.waar)}${regel('navigatie', s.km)}${s.boek ? knop(...s.boek) : ''}${s.zaak ? P().zaak.includes(s.zaak) ? regel('geld', `€${ZAAK[s.zaak][2]} per dag`) : knop('naar:bedrijven/bord', 'bord', 'Zelf beginnen') : ''}</div></div>`; };
const mijn = (k) => !!SPEL[k].zaak && P().zaak.includes(SPEL[k].zaak);
const boerDeel = (t) => { const oud = S.kies.boer; S.kies.boer = t; let h = romp(boerOud()); if (oud === undefined) delete S.kies.boer; else S.kies.boer = oud;
  if (t === 'kas') h = S.silo ? h.replace('toast:Alles uit de silo verkocht', 'siloleeg') : h.replace('data-a="toast:Alles uit de silo verkocht"', 'data-a="toast:Er ligt niets in de silo"').replace('Silo verkopen', 'Silo is leeg').replace('knop geel', 'knop'); return h; };
const CLUBDEEL = [['deel', 'handdruk', 'Jouw deel'], ['stadion', 'gebouw', 'Stadion'], ['kopen', 'spelers', 'Spelers'], ['tenue', 'kleding', 'Tenue']];
const clubDeel = () => { const t = kiesNu('eigenclub', 'deel'); return `<div class="bclub"><nav class="kolom" aria-label="Club">${CLUBDEEL.map(([q, i, n]) => tegel('kies:eigenclub:' + q, i, n, { op: q === t, cls: 'klein' })).join('')}</nav><div>${romp(clubOud())}</div></div>`; };
const menu = (k) => { const s = SPEL[k], d = s.delen || {}, e = mijn(k) ? s.eigen || {} : {}, l = [['verder', 'hervat', 'Verder'], ...(s.vrij || k === 'voetbal' ? [['vrij', 'dobbelsteen', 'Vrij spelen']] : []), ...Object.entries({ ...d, ...e }).map(([q, [i, n]]) => [q, i, n, q === 'kas' && S.silo ? 1 : 0])], key = 'blad_' + k; let t = kiesNu(key, 'verder'); const land = t === 'percelen' && mijn('boer'); if (!land && !l.some(([q]) => q === t)) t = 'verder';
  const blad = t === 'verder' ? verderDeel(k) : t === 'wagen' ? romp(burgerOud()) : t === 'wagens' ? wagenDeel() : t === 'club' ? clubDeel() : t === 'velden' ? veldenDeel() : k === 'boer' && t !== 'vrij' ? boerDeel(t) : k === 'voetbal' ? voetbalDeel(t === 'vrij' ? 'snel' : t) : t === 'vrij' ? vrijDeel(k) : lijstDeel(k, d[t]);
  const plekken = t === 'wagen' ? `<span class="bplek">${burgerOud().match(/<span class="rij">([\s\S]*?)<\/span><\/div><div class="twee"/)?.[1] || ''}</span>` : '';
  return `${diepKop(s.n, plekken + (l.length > 1 ? segment(key, l, land ? 'velden' : t) : ''))}${blad}`; };
DIEP.spel = () => menu(S.spel);
DOE.competitie = () => { SCENES.b_voetbal.doel = ['voetbal', 'Stadjers 0 - 0 Oldambt', '']; DOE.begin('voetbal'); if (!S.vraag) melding('Het is nu zaterdag', 'zon'); };
DOE.aftrap = () => { const n = ['Stadjers', 'Hunebedders', 'Wadlopers', 'Ommelanders', 'Veenpiraten', 'Kleibijters']; SCENES.b_voetbal.doel = ['voetbal', `${n[S.duel[0]]} 0 - 0 ${n[S.duel[1]]}`, '']; DOE.begin('voetbal'); if (!S.vraag) melding(kiesNu('metwie', 'alleen') === 'samen' ? 'De groep mag kiezen: J of N' : 'Aftrap!', 'voetbal'); };
const kiesOud = DOE.kies; DOE.kies = (k, v) => k === 'club' ? DOE.blad('voetbal', v === 'snel' ? 'vrij' : v) : kiesOud(k, v);

/* ---------- Bedrijven: links je zaken, rechts hetzelfde menu als onder Spelen ---------- */
const boerOud = PAGINA.boerderij, clubOud = PAGINA.club, burgerOud = PAGINA.burger;
const ZAAK = { boerderij: ['tractor', 'Boerderij', 420, 1], burger: ['kookpot', 'Horeca', 340], winkel: ['winkel', 'Winkels', 255], club: ['voetbal', 'Voetbal', 69], vrachtzaak: ['vrachtwagen', 'Vracht', 210], gebouw: ['gebouw', 'Woningen', 12] };
for (const [z, k] of Object.entries(DEUR)) PAGINA[z] = () => menu(k);
DOE.zaak = (k) => { S.scherm = 'pauze'; S.vanTitel = false; S.wiel = -1; S.tab = 'bedrijven'; S.sub.bedrijven = k; S.diep = ''; teken(true); };
DOE.siloleeg = () => { S.silo = 0; teken(); melding('Bieten verkocht', 'geldhand'); };
DOE.naarakker = () => DOE.blad('boer', 'velden'); DOE.veld = DOE.naarakker;
const wagenDeel = () => { const L = [['Harm', 'Koel', 90, 4], ['Geke', 'Tank', 75, 3], ['Freerk', 'Kipper', 45, 2]], x = +kiesNu('chauffeur', 0), q = L[x]; return `<div class="twee" style="grid-template-columns:1fr 330px;height:412px"><div class="grid" style="grid-template-columns:repeat(2,1fr);grid-template-rows:1fr 1fr">${L.map(([n, o, v], i) => tegel('kies:chauffeur:' + i, 'vrachtwagen', n, { op: i === x, extra: `<small>${o}</small><span class="rij" style="gap:6px;font-size:19px">${ic('geld', 22)}€${v}</span>`, stijl: 'font-size:23px' })).join('')}${tegel('toast:Iemand reageert morgen', 'plus', 'Chauffeur erbij', { cls: 'dicht2' })}</div><div class="detail">${foto('truck')}<h2>${q[0]}</h2>${maat('gereedschap', 'Staat', q[3])}${knop('toast:Nieuwe route gekozen', 'route', 'Andere route', 'geel')}${knop('toast:Morgen weer op de weg', 'gereedschap', 'Onderhoud')}</div></div>`; };
DOE.clubkoop = () => { S.club = true; DOE.blad('voetbal', 'club'); melding('Je hebt een deel van de club', 'voetbal'); };
const zoekB = DIEP.zoeken; DIEP.zoeken = () => zoekB().replaceAll('<small>Bezit</small>', '<small>Spullen</small>').replaceAll('<small>Loopbanen</small>', '<small>Spelen</small>');

/* ---------- Het kleine pauzeblad ---------- */
SCHERMEN.kort = () => { const k = SCENES[S.scene].kort || 'trein', s = SPEL[k], c = SCENES[S.scene], toon = S.kies.kort === 'toetsen', n = s.haltes ? Math.max(1, s.haltes.indexOf(s.stop)) : 0;
  return `<img class="bg" src="img/${c.bg}.jpg" alt=""><div class="bdoek"></div>
  <main class="p bkort" aria-label="Pauze"><span class="kopje">${ic(s.i)}${s.n}</span><h2>${k === 'voetbal' ? c.doel[1] : s.t}</h2>
    ${s.haltes ? `<div class="lijn blijn" style="--tot:${n / (s.haltes.length - 1) * 100}%" role="img" aria-label="Volgende: ${s.haltes[n]}">${s.haltes.map((h, i) => `<span class="halte ${i < n ? 'v' : i === n ? 'n' : ''}">${i < n ? ic('vinkje') : i === n ? ic(s.i) : ''}</span>`).join('')}</div><span class="rij" style="gap:22px">${k === 'voetbal' ? regel('tijd', '23 minuten') : regel('volgende', s.haltes[n]) + s.feit.map((f) => regel(...f)).join('')}</span>` : regel('plek', s.waar)}
    <div class="kolom" style="gap:10px;margin-top:6px">${knop('verder', 'hervat', 'Verder', 'geel nu', 'terug')}${s.extra ? knop('extra:' + k, Object.values(s.delen)[0][0], s.extra) : ''}${knop('korttoets', 'besturing', 'Besturing', toon ? 'aan' : '')}${knop('halt', 'stop', 'Stoppen', 'rood')}<span class="rij k bslot">${ic(slot(k)[0], 24)}${slot(k)[1]}</span></div></main>
  ${toon ? `<section class="p btoets" aria-label="Besturing"><h2 style="font-size:30px;margin-bottom:14px">Besturing</h2><div class="grid" style="grid-template-columns:1fr 1fr">${(s.toetsen || SPEL.vracht.toetsen).map(([t, i, w]) => `<span class="rij k">${ic(i, 30)}<span style="flex:1">${w}</span><kbd class="cap">${t}</kbd></span>`).join('')}</div></section>` : ''}
  ${S.sessie ? `<div class="p bgroep">${PROEF.SPELERS.slice(1).map(([, v, kl]) => vorm(v, kl, 'speler')).join('')}<span class="k">De groep speelt door</span></div>` : ''}
  <div class="voet" style="left:32px;right:32px;bottom:14px">${knop('heelmenu', 'menu', 'Hele menu')}${hint([['ok'], 'kiezen'], [['terug'], 'verder'])}</div>`; };
DOE.korttoets = () => { S.kies.kort = S.kies.kort === 'toetsen' ? '' : 'toetsen'; teken(); };
DOE.heelmenu = () => { S.scherm = 'pauze'; S.tab = 'nu'; S.diep = ''; S.vanTitel = false; teken(true); };
DOE.extra = (k) => DOE.spel(k, Object.keys(SPEL[k].delen)[0]);

/* ---------- Koppelen aan de rest ---------- */
DOE.diep = (d) => { if (d === 'bord' || ZAAK[d]) return DOE.zaak(d); S.diep = d; teken(true); };
DOE.naar = (key) => { const [t, s] = key.split('/'); S.scherm = 'pauze'; S.vanTitel = false; S.wiel = -1; S.tab = t; if (s) S.sub[t] = s; S.diep = ''; teken(true); };
DOE.activiteit = () => { S.tab = 'spelen'; S.sub.spelen = 'sport'; DOE.diep('spelletjes'); }; DOE.snelpot = () => DOE.spel('voetbal', 'vrij'); DOE.elftal = () => DOE.spel('voetbal', 'elf');
const laatst = () => [...S.recent, 'verhaal'].find((k) => k !== S.rit);
UIT.zaakNu = () => [info(laatst()).i, info(laatst()).n];
const wielB = DOE.wielkies; DOE.wielkies = (x) => { if (+x) return wielB(x); const k = laatst(); if (k === 'verhaal') DOE.naar('spelen/verhaal'); else DOE.spel(k); };
UIT.tip = () => { const s = SPEL[S.tip === 'spelers' ? 'voetbal' : 'boer']; return `<div class="p tel tip" data-a="tip"><span class="tipi">${ic(s.i)}</span><div style="flex:1"><b>${s.n}</b><p>${S.tip === 'spelers' ? 'De aftrap is bijna' : s.t}</p></div>${cap('bel')}</div>`; };
DOE.tip = () => { delete H.tip; DOE.spel(S.tip === 'spelers' ? 'voetbal' : 'boer'); };
// Esc is altijd: terug naar het spel. Een stap terug binnen een blad is B, Backspace of de pijl. Tijdens een rit opent Esc het kleine blad.
let esc = false; addEventListener('keydown', (e) => { esc = e.key === 'Escape'; }, true); addEventListener('keyup', () => { esc = false; }, true);
const terugB = UIT.terug; UIT.terug = () => { if (S.scherm === 'spel' && S.wiel < 0 && SCENES[S.scene].kort) { const k = SCENES[S.scene].kort; if (S.rit !== k) { S.rit = S.bezig = k; S.recent = [k, ...S.recent.filter((q) => q !== k)]; } S.kies.kort = ''; S.scherm = 'kort'; teken(true); return true; }
  if (esc && S.scherm === 'pauze' && S.tab !== 'kaart' && !S.vanTitel) { S.diep = ''; DOE.verder(); return true; } return terugB?.(); };
const toetsB = UIT.toets; UIT.toets = (k) => { if (k === 'Backspace' && S.scherm === 'pauze') { if (S.diep) { S.diep = ''; teken(true); } else DOE.verder(); return true; } return toetsB?.(k); };
const wissel = (e) => { const b = e.target.closest('[data-b]'); if (!b) return; const [n, v] = b.dataset.b.split(':'); if (n === 'sp') { zetSpeler(v); S.scherm = 'pauze'; S.scene = 'lopen'; S.tab = 'nu'; teken(true); } if (n === 'kort') { S.scene = 'b_trein'; S.rit = ''; S.scherm = 'spel'; UIT.terug(); } if (n === 'c') { S.rit = ''; const k = SCENES[v].kort; if (k) { S.rit = S.bezig = k; } } };
document.getElementById('bar').addEventListener('click', wissel);
const balkB = UIT.balk; UIT.balk = () => balkB().replace(/<div><b>Speler<\/b>.*?<\/div>/, '') + `<div><b>Speler</b>${Object.entries(SPELER).map(([k, v]) => bk('sp:' + k, v.n, S.speler === k)).join('')}<span></span>${bk('kort', 'Pauze tijdens een rit', S.scherm === 'kort')}</div>`;

/* ---------- Opdrachten: hoeveel klikken kost het? ---------- */
const TAAK = [
  ['Begin een treindienst', () => S.rit === 'trein' && S.scherm === 'spel', 3, 5, () => {}],
  ['Verkoop je bieten', () => S.silo === 0, 4, 4, () => {}],
  ['Stop de trein en ga voetballen', () => S.rit === 'voetbal' && !!S.bewaard.trein, 4, 0, () => { S.scene = 'b_trein'; S.rit = S.bezig = 'trein'; }],
  ['Speel verder in het verhaal', () => S.bezig === 'verhaal' && S.scherm === 'spel', 3, 3, () => {}],
];
let taak = -1, klik = 0, t0 = 0; const uitslag = {}, vak = document.getElementById('taken');
const toonTaken = () => { if (vak) vak.innerHTML = TAAK.map(([n, , b, a], i) => `<li><button type="button" class="toon" data-taak="${i}" aria-pressed="${i === taak}">${i === taak ? 'Bezig: ' : ''}${n}</button><span>${uitslag[i] ? `<b>${uitslag[i][0]} klikken in ${uitslag[i][1]} s.</b> ` : ''}Kortste weg: ${b}${a ? `, in het eerste voorstel ${a}` : ''}.</span></li>`).join(''); };
const start = (i) => { taak = i; zetSpeler('half'); S.bezig = 'boer'; S.scene = 'lopen'; TAAK[i][4](); for (const k in H) delete H[k]; S.scherm = 'spel'; S.vraag = ''; S.wiel = -1; klik = 0; t0 = performance.now(); teken(true); toonTaken(); document.getElementById('doos').scrollIntoView({ block: 'center' }); melding(TAAK[i][0], 'vlag'); };
vak?.addEventListener('click', (e) => { const b = e.target.closest('[data-taak]'); if (b) start(+b.dataset.taak); });
stage.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.hasAttribute('data-hold')) klik++; }, true); stage.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-hold]')) klik++; }, true);
addEventListener('keydown', (e) => { if (/^(Escape|Backspace|q|e|\[|\]|m)$/i.test(e.key) && !e.repeat && taak >= 0) klik++; }, true);
stage.addEventListener('click', () => { if (taak >= 0 && S.scherm === 'spel' && !stage.querySelector('.melding') && !S.rit) DOE.openmenu(); });
DOE.openmenu = () => { S.scherm = 'pauze'; S.tab = 'nu'; S.diep = ''; teken(true); };
const naB = UIT.na; UIT.na = () => { naB?.(); if (taak >= 0 && TAAK[taak][1]()) { uitslag[taak] = [klik, Math.round((performance.now() - t0) / 1000)]; taak = -1; toonTaken(); } };

// Ingebed in index.html: hoogte melden en het thema overnemen.
if (parent !== window) { const meld = () => parent.postMessage({ routeB: document.querySelector('.pagina').offsetHeight + 8 }, '*'); new ResizeObserver(meld).observe(document.querySelector('.pagina')); addEventListener('message', (e) => { if (e.source !== parent || !e.data || !('thema' in e.data)) return; if (e.data.thema === 'dark' || e.data.thema === 'light') document.documentElement.dataset.theme = e.data.thema; else delete document.documentElement.dataset.theme; }); }

PROEF.B = { DEUR, SPEL, SPELER, ZAAK, zetSpeler, start, get klik() { return klik; }, get taak() { return taak; } };
zetSpeler('half'); S.scherm = 'pauze'; S.tab = 'nu'; toonTaken(); teken();
}
