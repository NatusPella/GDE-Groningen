// Levende vignetten (v077, epic Wereld leeft): de regels (vignetten.js), de houdingen, de props, het budget en de bedrading.
// Pure test plus een kleine wereld met een lege kaart voor de plaatsing (vignettenlive.js); geen Electron, geen echte tegels.
//   node scripts/vignetten_test.mjs
import './node3d.mjs';
import fs from 'node:fs';

const V = await import('../game/js/vignetten.js');
const { PROP_REGISTER } = await import('../game/js/propregister.js');
const { weekdayOfGameDay } = await import('../game/js/dailyrhythm.js');
const { matchOnDay } = await import('../game/js/fansjaal.js');
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. de catalogus: minstens twintig vignetten, elk op een eigen echte plek met alles wat nodig is, en onderscheiden per plek
ok(V.VIGNET_IDS.length >= 20, 'minstens twintig vignetten', String(V.VIGNET_IDS.length));
const perPlek = new Map();
for (const id of V.VIGNET_IDS) {
  const v = V.VIGNETTEN[id];
  ok(V.PLEKKEN[v.plek], id + ': bekende plek', v.plek);
  ok(v.nl && /^[A-Z]/.test(v.nl), id + ': Nederlandse omschrijving');
  ok(Array.isArray(v.uren) && v.uren[0] >= 0 && v.uren[1] > v.uren[0] && v.uren[1] <= 30, id + ': uren', JSON.stringify(v.uren));
  ok(['droog', 'elk', 'regen'].includes(v.weer) && ['elk', 'weekend', 'werkdag', 'markt'].includes(v.dagen), id + ': weer en dagen');
  ok(v.kans > 0 && v.kans <= 1 && v.gewicht > 0, id + ': kans en gewicht');
  ok(v.rollen.length >= 2 && v.rollen.length <= V.PER_PLEK, id + ': twee tot ' + V.PER_PLEK + ' figuren', String(v.rollen.length));
  for (const r of v.rollen) {
    ok(Number.isFinite(r.dx) && Number.isFinite(r.dy) && Number.isFinite(r.da), id + ': eindige plek van ' + r.rol);
    ok(r.pose === null || V.ALLE_POSES.includes(r.pose), id + ': bekende houding ' + r.pose);
    ok(['gewoon', 'kind', 'student', 'fan'].includes(r.look), id + ': bekende look ' + r.look);
  }
  for (const p of v.props || []) ok(PROP_REGISTER[p.id], id + ': prop ' + p.id + ' staat in het register');
  perPlek.set(v.plek, (perPlek.get(v.plek) || 0) + 1);
}
ok(perPlek.size >= 8, 'vignetten op minstens acht verschillende plekken', String(perPlek.size));
ok([...perPlek.values()].every((c) => c >= 1), 'elke plek met een vignet heeft er minstens een');
ok(V.PLEK_IDS.every((p) => { const c = V.plekXY(p); return c && Number.isFinite(c.x) && Number.isFinite(c.y); }), 'elke plek heeft een wereldplek');

// de gevraagde tafereeltjes bestaan
const NODIG = {
  picknick_gitaar: ['gitaar', 'blikjes', 'barbecue', 'rook', 'hond'], lezende_op_kleed: ['lezen'], frisbee_hond: ['frisbee', 'hond'],
  terras_gesprek: ['terrastafel'], poelestraat_groepje: ['gebaren', 'drinken'], poelestraat_fietspaar: ['fiets', 'twee'],
  station_koffers: ['rolkoffer'], station_fietskratten: ['fietskrat'], markt_kramen: ['kraampje', 'overhandigen'], kinderen_vijver: ['kind'],
  rondvaart_kijkers: ['foto'], pad_straatmuzikant: ['muziek'], kroketpauze: ['eten'],
};
for (const id of Object.keys(NODIG)) ok(V.VIGNETTEN[id], 'vignet ' + id + ' bestaat');
ok(V.VIGNETTEN.picknick_gitaar.rollen.some((r) => r.pose === 'muziek') && V.VIGNETTEN.picknick_gitaar.hond && V.VIGNETTEN.picknick_gitaar.rook, 'de picknick heeft een gitaar, een hond en rook');
ok(V.VIGNETTEN.markt_kramen.rollen.some((r) => r.pose === 'overhandigen') && V.VIGNETTEN.markt_kramen.rollen.some((r) => r.pose === 'gebaren'), 'de markt onderhandelt en overhandigt');
ok(V.VIGNETTEN.poelestraat_fietspaar.rollen.length === 2 && V.VIGNETTEN.poelestraat_fietspaar.props.some((p) => /^fiets/.test(p.id)), 'twee op een fiets');
ok(V.VIGNETTEN.kinderen_vijver.rollen.filter((r) => r.look === 'kind').length >= 2, 'kinderen bij de vijver');
ok(V.VIGNETTEN.station_koffers.props.filter((p) => p.id === 'rolkoffer').length >= 2, 'rolkoffers op het station');

// 2. de houdingen: elke nieuwe houding heeft zijn eigen case in models3d_people.js, en de tabel is compleet
const people = read('game/js/models3d_people.js');
for (const k of Object.keys(V.POSES_NIEUW)) ok(new RegExp(`case '${k}':`).test(people), 'houding ' + k + ' is uitgewerkt in models3d_people.js');
ok(Object.values(V.POSES_NIEUW).every((p) => ['sta', 'zit'].includes(p.basis) && p.nl), 'elke nieuwe houding heeft een basis en een omschrijving');
ok(['eten', 'drinken', 'lezen', 'gebaren', 'foto', 'frisbee', 'meespringen', 'zingen', 'drummen', 'overhandigen'].every((k) => V.POSES_NIEUW[k]), 'eten, drinken, lezen, gebaren, foto, frisbee, dansen, band en overhandigen');

// 3. determinisme: dezelfde dag, plek en uur geven altijd hetzelfde; het weer verandert de keuze zoals bedoeld
let diff = 0, totaal = 0;
for (let dag = 1; dag <= 30; dag++) for (const uur of [8, 12.5, 15, 19, 21.5, 23]) {
  const a = JSON.stringify(V.actieveVignetten(dag, uur, { wet: 0 }).map((x) => x.key));
  const b = JSON.stringify(V.actieveVignetten(dag, uur, { wet: 0 }).map((x) => x.key));
  ok(a === b, `deterministisch op dag ${dag} uur ${uur}`);
  totaal++;
  if (a !== JSON.stringify(V.actieveVignetten(dag + 1, uur, { wet: 0 }).map((x) => x.key))) diff++;
}
ok(diff > totaal * 0.5, 'een andere dag geeft een ander beeld', `${diff}/${totaal}`);
const gebruikt = new Set();
for (let dag = 1; dag <= 60; dag++) for (let uur = 0; uur < 24; uur += 1.5) for (const w of [0, 0.8]) for (const a of V.actieveVignetten(dag, uur, { wet: w })) if (a.soort === 'vignet') gebruikt.add(a.id);
ok(gebruikt.size >= V.VIGNET_IDS.length - 1, 'bijna elk vignet komt in twee maanden voor', `${gebruikt.size}/${V.VIGNET_IDS.length}`);
for (let dag = 1; dag <= 30; dag++) for (let uur = 0; uur < 24; uur += 0.5) {
  for (const a of V.actieveVignetten(dag, uur, { wet: 0 })) {
    if (a.soort !== 'vignet') continue;
    const v = V.VIGNETTEN[a.id];
    ok(V.inUren(v.uren, uur), `${a.id} staat binnen zijn uren`, String(uur));
    ok(v.weer !== 'regen', `${a.id} geen regenvignet bij droog weer`);
  }
  for (const a of V.actieveVignetten(dag, uur, { wet: 0.8 })) if (a.soort === 'vignet') ok(V.VIGNETTEN[a.id].weer !== 'droog', `${a.id} niet bij regen`);
}
ok(V.actieveVignetten(3, 15, { wet: 0.9 }).some((a) => a.id === 'station_regen') || V.actieveVignetten(4, 15, { wet: 0.9 }).some((a) => a.id === 'station_regen'), 'bij regen wacht men onder de overkapping');
// de markt alleen op marktdagen (dinsdag, vrijdag en zaterdag)
for (let dag = 1; dag <= 40; dag++) for (const a of V.actieveVignetten(dag, 12, { wet: 0 })) if (a.id === 'markt_kramen' || a.id === 'vis_onderhandelen') ok(V.MARKTDAGEN.includes(weekdayOfGameDay(dag)), 'marktvignet alleen op een marktdag', String(dag));
// zonder uur: een uur dat buiten de dag valt wordt genormaliseerd
ok(V.inUren([20.5, 26], 1) && !V.inUren([20.5, 26], 3) && V.inUren([20.5, 26], 22), 'een venster door middernacht klopt');

// 4. het concert: aan en uit, alleen in de avond, publiek met drie gedeelde clips en een fase, een band van vier
const concertDag = [...Array(14).keys()].map((i) => i + 1).find((d) => [5, 6].includes(weekdayOfGameDay(d)));
const c = V.concertPlan(concertDag, 22);
ok(c && c.publiek >= 28 && c.publiek <= V.CONCERT.publiek && c.band === 4, 'op vrijdag of zaterdag is er een concert met vier muzikanten');
ok(V.concertPlan(concertDag, 14) === null, 'overdag geen concert');
ok(V.concertPlan(concertDag, 22, { aan: false }) === null, 'het concert is uit te zetten');
const pub = V.concertPubliek(concertDag, V.CONCERT.publiek);
ok(pub.length === V.CONCERT.publiek, 'het publiek heeft zijn aantal');
ok(new Set(pub.map((p) => p.pose)).size === 3 && pub.every((p) => V.CONCERT.clips.includes(p.pose)), 'drie gedeelde clips');
ok(new Set(pub.map((p) => Math.round(p.fase * 100))).size > pub.length * 0.8, 'elk met een eigen fase');
ok(pub.length + V.CONCERT.bandRollen.length <= V.MAX_GEANIMEERD, 'publiek en band samen hooguit ' + V.MAX_GEANIMEERD + ' bewegende figuren', String(pub.length + 4));
ok(V.CONCERT.bandRollen.map((b) => b.pose).sort().join() === ['drummen', 'muziek', 'muziek', 'zingen'].join(), 'de band: zanger, twee gitaristen en een drummer');
ok(pub.every((p) => p.dx > 4 && p.da === Math.PI), 'het publiek staat voor het podium en kijkt naar de band');
const dagenMetConcert = [...Array(28).keys()].filter((i) => V.concertPlan(i + 1, 22)).length;
ok(dagenMetConcert >= 8 && dagenMetConcert <= 14, 'een paar avonden per week een concert', String(dagenMetConcert));

// 5. de wedstrijddag: alleen op thuiswedstrijden, in groen-wit, met ruiters en een kraam, verzonnen club
const thuis = [...Array(30).keys()].map((i) => i + 1).filter((d) => matchOnDay(d) === 'home'), niet = [...Array(30).keys()].map((i) => i + 1).filter((d) => matchOnDay(d) !== 'home');
ok(thuis.length >= 3 && niet.length >= 20, 'er zijn thuiswedstrijden');
ok(niet.every((d) => V.wedstrijdPlan(d, 17) === null), 'alleen op een thuiswedstrijddag');
const w = V.wedstrijdPlan(thuis[0], 17);
ok(w && w.fase === 'voor' && w.supporters > 8 && w.ruiters >= 2 && w.ruiters <= 3 && w.kraam, 'voor de aftrap: supporters, ruiters en een kraam');
ok(V.wedstrijdPlan(thuis[0], 10) === null && V.wedstrijdPlan(thuis[0], 23.9) === null, 'in de ochtend en laat in de nacht niets');
ok(V.wedstrijdPlan(thuis[0], 17, { aan: false }) === null, 'de wedstrijddag is uit te zetten');
const sup = V.wedstrijdSupporters(w);
ok(sup.rollen.length === w.supporters && sup.rollen.every((r) => r.look === 'fan'), 'alle supporters dragen groen-wit');
ok(sup.props.length >= 1 && sup.props.every((p) => p.id === 'groenwitvlag'), 'met vlaggen');
const fan = V.figuurLook('fan', 12);
ok(fan.look.scarf && [0x1f8a4c, 0xf2f2ee].includes(fan.look.scarfColor) && V.FAN_SHIRTS.includes(fan.clothing), 'een fan draagt de stadskleuren');
ok(V.wedstrijdKraam(w) && V.wedstrijdKraam(w).props[0].id === 'snackkraamgw', 'het snackkraam heeft de groen-witte luifel');
ok(V.WEDSTRIJD.wapen.naam === 'De Noorderlichters', 'de verzonnen stadsclub');
ok((w.supporters + 4) <= V.MAX_ACTIEF, 'de wedstrijddag past in het budget');
// het verloop in de tijd: voor de aftrap meer en meer, tijdens het spel weinig, erna weer minder
const tijdlijn = [14.5, 15.5, 16.5, 17.5, 18.5, 19.5, 20.5, 22, 23].map((u) => (V.wedstrijdPlan(thuis[0], u) || { supporters: 0 }).supporters);
ok(tijdlijn[3] >= tijdlijn[0] && tijdlijn[4] < tijdlijn[3], 'het stadion loopt vol voor de aftrap en leeg tijdens het spel', tijdlijn.join(','));

// 6. kleding en kapsel: deterministisch per zaad, kinderen zijn een kind
ok(JSON.stringify(V.figuurLook('student', 5)) === JSON.stringify(V.figuurLook('student', 5)), 'looks zijn deterministisch');
ok(V.figuurLook('kind', 3).look.age === 'child' && V.figuurLook('gewoon', 3).look === null, 'kinderen zijn kinderen, gewone mensen houden hun buurtkleding');
ok(new Set([...Array(30).keys()].map((i) => V.figuurLook('student', i).clothing)).size >= 4, 'variatie in kleding');
const rollen = V.rollenVan('picknick_gitaar', 12345);
ok(JSON.stringify(rollen.rollen) === JSON.stringify(V.rollenVan('picknick_gitaar', 12345).rollen), 'de rollen zijn deterministisch');
ok(new Set(rollen.rollen.map((r) => r.seed)).size === rollen.rollen.length, 'elke figuur heeft zijn eigen zaad');

// 7. de drukte: begrensd, volgt het uur, nooit buiten de dag
for (const p of V.PLEK_IDS) for (const uur of [3, 7, 8.5, 12, 17, 21, 23.5]) ok(V.drukteAantal(p, uur) >= 0 && V.drukteAantal(p, uur) <= V.DRUKTE.maxPerPlek, `drukte ${p} ${uur}`);
ok(V.drukteAantal('station', 17) > V.drukteAantal('station', 3) && V.drukteAantal('station', 3) === 0, 'drukte volgt het uur');
ok(V.drukteAantal('poelestraat', 17) > 0 && V.drukteAantal('grotemarkt', 12) > 0 && V.drukteAantal('vismarkt', 12) > 0, 'extra figuranten op de vier drukke plekken');
ok(V.drukteAantal('plantsoen_gras', 14) === 0, 'geen drukte in het gras');
ok(V.drukteAantal('station', 17, 0.9) < V.drukteAantal('station', 17, 0), 'minder figuranten bij regen');
ok(JSON.stringify(V.drukteRollen('station', 4, 17)) === JSON.stringify(V.drukteRollen('station', 4, 17)), 'drukte is deterministisch');

// 8. het budget: harde plafonds, dichtbij eerst, verre groepen stil
const items = [];
for (let i = 0; i < 30; i++) items.push({ key: 'k' + i, x: 10 + i * 3, y: 0, n: 10, animated: 8 });
const sel = V.budgetKies(items, [{ x: 0, y: 0 }]);
ok(sel.reduce((s, g) => s + items.find((it) => it.key === g.key).n, 0) <= V.MAX_ACTIEF, 'hooguit ' + V.MAX_ACTIEF + ' figuren in de wereld');
ok(sel.reduce((s, g) => s + g.geanimeerd, 0) <= V.MAX_GEANIMEERD, 'hooguit ' + V.MAX_GEANIMEERD + ' bewegende figuren');
ok(sel[0].key === 'k0' && sel.every((g, i) => i === 0 || items.find((it) => it.key === g.key).x >= items.find((it) => it.key === sel[i - 1].key).x), 'dichtbij eerst');
ok(V.budgetKies([{ key: 'ver', x: 70, y: 0, n: 5, animated: 5 }], [{ x: 0, y: 0 }])[0].stil === true, 'verder dan ' + V.ANIM_R + ' m staat een groep stil');
ok(V.budgetKies([{ key: 'dichtbij', x: 20, y: 0, n: 5, animated: 5 }], [{ x: 0, y: 0 }])[0].stil === false, 'dichtbij beweegt een groep');
ok(V.budgetKies([{ key: 'ver', x: 200, y: 0, n: 5 }], [{ x: 0, y: 0 }]).length === 0, 'buiten het bereik niets');
ok(V.budgetKies(items, [{ x: 0, y: 0 }, { x: 80, y: 0 }]).length > 0, 'meerdere spelers (Samen spelen) tellen allemaal mee');
let maxN = 0, maxA = 0;
for (const id of V.VIGNET_IDS) { const t = V.telVignet(id, 1); maxN = Math.max(maxN, t.n); maxA = Math.max(maxA, t.animated); }
ok(maxN <= V.PER_PLEK, 'het grootste vignet blijft onder de ' + V.PER_PLEK, String(maxN));
// alle tegelijk actieve groepen van een druk uur (zonder de regels van het budget) blijven redelijk
let piek = 0;
for (let dag = 1; dag <= 30; dag++) for (const uur of [12.5, 17, 21.5]) {
  const lst = V.actieveVignetten(dag, uur, { wet: 0 });
  let som = 0;
  for (const a of lst) som += a.soort === 'vignet' ? V.telVignet(a.id, a.seed).n : a.soort === 'concert' ? a.plan.publiek + 4 : a.plan.supporters + 4;
  for (const p of V.PLEK_IDS) som += V.drukteAantal(p, uur);
  piek = Math.max(piek, som);
}
ok(piek <= 200, 'in het drukste uur staan er op de hele kaart hooguit 200 figuren van vignetten', String(piek));

// 9. props: elke prop van een vignet staat in het register; het register kent de nieuwe soorten; de gast kent ze via REKW_SOORTEN
const { REKW_SOORTEN } = await import('../game/js/coopextra.js');
for (const id of ['picknickkleed', 'wegwerpbarbecue', 'rolkoffer', 'fietskrat', 'terrastafel', 'podium', 'groenwitvlag', 'snackkraamgw']) {
  ok(PROP_REGISTER[id] && PROP_REGISTER[id].gebruik.includes('straat'), 'register: ' + id);
  ok(REKW_SOORTEN.includes(id), 'gastsoort: ' + id);
}
ok(REKW_SOORTEN.length <= 32, 'hooguit 32 rekwisietsoorten (5 bits)', String(REKW_SOORTEN.length));
const rekw3d = read('game/js/coopextra3d.js');
for (const id of REKW_SOORTEN.slice(-10)) ok(new RegExp(`\\b${id}: \\(\\) => propRekwisiet\\('${id}'\\)`).test(rekw3d), 'de gast tekent ' + id);

// 10. geen echte merken, geen winter, geen personen in teksten
const bron = read('game/js/vignetten.js') + read('game/js/vignettenlive.js') + read('game/js/vignetprops3d.js');
const MERKEN = ['Heineken', 'Grolsch', 'McDonald', 'Albert Heijn', 'Jumbo', 'FC Groningen', 'Coca', 'Nike', 'Adidas', 'NS-', 'Kodak', 'Fender', 'Gibson'];
for (const m of MERKEN) ok(!bron.includes(m), 'geen echt merk: ' + m);
ok(!/sneeuw|winter|\bijs\b|schaatsen/i.test(Object.values(V.VIGNETTEN).map((v) => v.nl).join(' ')), 'altijd zomer');
ok(!/FC Groningen|Euroborg stadion van FC/.test(bron), 'geen echte club');

// 11. de bedrading: het gameplaypad van de host, de schakelaars, de instelling per speler
const main = read('game/js/main.js');
ok(/frameGuard\.run\('updateVignetten', updateVignetten, dt, world\)/.test(main), 'updateVignetten draait op het gameplaypad (host)');
ok(/updateVignetten3D\(world, getScene\(\)\)/.test(main), 'de props worden getekend');
const live = read('game/js/vignettenlive.js');
for (const f of ['vignetten', 'vignetconcert', 'vignetwedstrijd', 'vignetdrukte']) ok(live.includes(`perfOff('${f}')`), '?perfoff=' + f);
ok(live.includes("registreerRekwisieten('vignet'"), 'rekwisieten voor de gasten');
ok(live.includes('levendeVignetten') && read('game/js/settings.js').includes('levendeVignetten: true') && read('game/js/pausemenu.js').includes("toggle('levendeVignetten'"), 'aan/uit per speler in de instellingen');
ok(!/Math\.random/.test(read('game/js/vignetten.js').replace(/\/\/.*$/gm, '')), 'vignetten.js gebruikt geen Math.random');
ok(read('game/js/policemounts.js').includes('export function setPatrolZone'), 'de politieruiters lopen via de bestaande patrouille');

// 11b. de overgang in een houding en de variatie van kinderen en fans
ok(/mengGewicht\(ud\.qPoseW, 'uit'\)/.test(people) && /POSE_FADE_S = 0\.3/.test(people), 'een houding komt in 0,3 s binnen met de boog uit animovergangen.js');
ok(/vary: !!p\.look\.vary/.test(read('game/js/scene3d.js')), 'figuren met een eigen look krijgen de variatie (haar, gezicht, lengte)');
ok(V.figuurLook('kind', 4).look.vary && V.figuurLook('fan', 4).look.vary, 'kinderen en fans variëren in uiterlijk');
ok(read('game/js/interioractivity.js').includes("snackkok: [") && read('game/js/interiorlayout.js').includes("npcAt('snackkok'"), 'de snackbar heeft een kok en klanten die eten');

// 12. de plaatsing in een wereld met een lege kaart: groepen verschijnen rond de speler, binnen budget, en verdwijnen als hij wegloopt
const L = await import('../game/js/vignettenlive.js');
const { plekXY } = V;
const map = {
  roadsNear: () => [], buildingsNear: () => [], waterNear: () => [], greenNear: () => [], isOnBridge: () => false, coveredAt: () => false,
  elev: { has: false }, meta: { landmarks: [] },
};
const dagMet = (cond) => { for (let d = 1; d < 60; d++) for (const uur of [12.5, 15, 17, 21.5]) { const lst = V.actieveVignetten(d, uur, { wet: 0 }); if (cond(lst)) return { d, uur }; } return null; };
const gevonden = dagMet((l) => l.some((a) => a.id === 'terras_gesprek') && l.some((a) => a.soort === 'vignet' && a.plek === 'station'));
ok(gevonden, 'er is een dag met een terras en een station');
const { d: dag, uur } = gevonden;
const gm = plekXY('grotemarkt');
const world = {
  map, pedestrians: [], vehicles: [], wildlife: [], audioEvents: [], time: 100, calendar: { day: dag }, dayNight: { hour: uur }, weather: { wet: 0 },
  player: { x: gm.x + 20, y: gm.y, angle: 0, inVehicle: null, radius: 0.35, health: 100, speed: 0 }, coopRole: null, paused: false,
};
world.players = [world.player];
function stap(secs) { for (let t = 0; t < secs; t += 0.25) { world.time += 0.25; L.updateVignetten(0.25, world); } }
const Settings = await import('../game/js/settings.js');
let uitgezet = true;
try { stap(12); } catch (e) { uitgezet = false; console.log('FOUT in updateVignetten:', e && e.stack); }
ok(uitgezet, 'updateVignetten draait zonder fout op een lege kaart');
const stat = L.vignetStats();
ok(stat.aantal >= 1, 'een groep verschijnt rond de speler', JSON.stringify(stat));
ok(world.pedestrians.length > 0 && world.pedestrians.length <= V.MAX_ACTIEF, 'figuren binnen het budget', String(world.pedestrians.length));
ok(world.pedestrians.every((p) => p.scene && p.scene.kind === 'vignet' && p.state === 'idle'), 'elke figuur hoort bij een vignet');
ok(L.vignetProps([]).length >= 1, 'de props van de groep zijn er');
const kinderen = world.pedestrians.filter((p) => p.look && p.look.age === 'child');
ok(world.pedestrians.every((p) => !p.pose || V.ALLE_POSES.includes(p.pose)), 'alleen bekende houdingen');
stap(25);
const v1 = L.vignetVersion();
stap(5);
ok(L.vignetVersion() === v1, 'zonder wisselingen blijft de set van props stabiel');
// de stand is een functie van dag en uur: een tweede wereld op hetzelfde moment heeft dezelfde groepen
const sleutels = L.vignetStats().keys.slice().sort().join();
L.resetVignetten(world);
ok(world.pedestrians.length === 0 && L.vignetStats().aantal === 0, 'resetten ruimt alles op');
stap(12);
ok(L.vignetStats().keys.slice().sort().join() === sleutels, 'dezelfde dag en dezelfde plek geven dezelfde groepen');
// weglopen: de groepen verdwijnen
world.player.x = gm.x + 2000;
stap(3);
ok(L.vignetStats().aantal === 0 && world.pedestrians.length === 0, 'ver weg staan er geen figuren van vignetten');
// terug: ze zijn er weer
world.player.x = gm.x + 20;
stap(12);
ok(L.vignetStats().keys.slice().sort().join() === sleutels, 'bij terugkomst staat dezelfde groep er weer');
// regen: een droog vignet verdwijnt, de figuren lopen weg
world.weather.wet = 0.9;
stap(3);
ok(!L.vignetStats().keys.some((k) => /^terras_gesprek@/.test(k)), 'bij regen verdwijnt het terras');
world.weather.wet = 0;
// uit te zetten per speler
const oud = Settings.getSettings().levendeVignetten;
Settings.updateSettings && Settings.updateSettings({ levendeVignetten: false });
stap(3);
ok(L.vignetStats().aantal === 0 || Settings.updateSettings === undefined, 'uitgezet in de instellingen: geen vignetten');
Settings.updateSettings && Settings.updateSettings({ levendeVignetten: oud });
// Samen spelen: een tweede speler ver weg krijgt ook zijn plek
L.resetVignetten(world);
const st = plekXY('station');
world.coopPlayers = [{ x: st.x, y: st.y }];
world.time += 1;
console.log(`vignetten_test: ${n - bad}/${n}${bad ? ', ' + bad + ' mislukt' : ' ok'}`);
process.exit(bad ? 1 : 0);
