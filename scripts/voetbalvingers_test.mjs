// Voetbal "Vingers" (golf 4): doorsteek, schothoogte, voordeel, eerste aanraking, aanwijzer, Klassiek en de bedrading in voetbalmatch.js.
//   node scripts/voetbalvingers_test.mjs
import fs from 'node:fs';
import { DOORSTEEK_S, doorsteekGevraagd, voorsprongS, ZOET, schotProfiel, schotHoogteNaam, VOORDEEL_S, voordeelStap, eersteAanraking, volgendeSpeler, KLASSIEK, trillingVoor } from '../game/js/voetbalvingers.js';
import { LAAD_S } from '../game/js/voetbalrules.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };

ok(!doorsteekGevraagd(0.1) && doorsteekGevraagd(DOORSTEEK_S) && !doorsteekGevraagd(NaN), 'een tik is een gewone pass, vasthouden een doorsteek');
ok(voorsprongS(true) > 1.5 * voorsprongS(false), 'een doorsteek mikt verder vooruit dan een gewone pass');

const kort = schotProfiel(0.1 * LAAD_S), zoet = schotProfiel(0.75 * LAAD_S), lang = schotProfiel(LAAD_S);
ok(!kort.zoet && zoet.zoet && !lang.zoet, 'alleen het venster is het zoete punt', [kort.zoet, zoet.zoet, lang.zoet]);
ok(zoet.hoogte < kort.hoogte && zoet.hoogte < lang.hoogte, 'het zoete punt is de laagste, strakste bal');
ok(lang.hoogte > 1.5 && schotHoogteNaam(lang) === 'hoog' && schotHoogteNaam(zoet) === 'laag en strak', 'te lang laden geeft een hoge bal', lang.hoogte);
ok(zoet.spreidingFactor < 1, 'het zoete punt schiet nauwkeuriger');
ok(JSON.stringify(schotProfiel(0.5)) === JSON.stringify(schotProfiel(0.5)), 'dezelfde laadtijd geeft dezelfde uitkomst (geen kans)');
ok(ZOET.van > 0.4 && ZOET.tot < 1, 'het venster ligt binnen de balk');

let r = voordeelStap({ slachtofferTeam: 0, t: 0 }, { balTeam: 0, dt: 0.5 });
ok(r.v && !r.uitkomst, 'houdt het slachtoffer de bal, dan loopt het voordeel door');
r = voordeelStap({ slachtofferTeam: 0, t: 0 }, { balTeam: 1, dt: 0.1 });
ok(r.uitkomst === 'alsnog' && !r.v, 'verliest hij de bal, dan komt de fluit alsnog');
r = voordeelStap({ slachtofferTeam: 0, t: VOORDEEL_S - 0.1 }, { balTeam: 0, dt: 0.2 });
ok(r.uitkomst === 'doorspelen', 'na twee seconden is het voordeel gespeeld');
ok(voordeelStap(null, { balTeam: 0, dt: 1 }).v === null, 'zonder voordeel gebeurt er niets');

ok(eersteAanraking(0, 0, 1).weg === 0 && eersteAanraking(0, Math.PI, 1).weg > 0.5, 'doorlopen houdt de bal strak, omdraaien niet');
ok(eersteAanraking(1, 2, 0.1).hoek === 1, 'zonder stick blijft de richting zoals hij was');

const sp = [{ id: 0, x: 0, y: 0 }, { id: 1, x: 5, y: 0 }, { id: 2, x: 9, y: 0 }];
ok(volgendeSpeler(sp, { x: 8, y: 0 }, 2) === 1 && volgendeSpeler(sp, { x: 8, y: 0 }, 0, [2]) === 1, 'de aanwijzer wijst de speler dichtst bij de bal, niet jezelf');
ok(volgendeSpeler([], { x: 0, y: 0 }, 0) === -1, 'zonder kandidaat geen aanwijzer');

ok(KLASSIEK.rt === 'shift' && KLASSIEK.a === 'f' && KLASSIEK.lb === 'q', 'Klassiek: RT sprint, A pass, LB wissel');
ok(trillingVoor('goal') > trillingVoor('paal') && trillingVoor('paal') > trillingVoor('schot') && trillingVoor('schot', 1) > trillingVoor('schot', 0), 'trilling groeit met het belang en de laadkracht');

// bedrading: de sim gebruikt de pure regels
const bron = fs.readFileSync(new URL('../game/js/voetbalmatch.js', import.meta.url), 'utf8');
ok(/from '\.\/voetbalvingers\.js'/.test(bron) && /doorsteekGevraagd\(/.test(bron) && /schotProfiel\(/.test(bron) && /voorsprongS\(/.test(bron), 'voetbalmatch.js gebruikt doorsteek, schotprofiel en voorsprong');
console.log(fails ? `voetbalvingers: ${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
