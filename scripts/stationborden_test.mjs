// Stations-hero: de vertrekborden (scripts/hero/stationborden.mjs (nog niet in het spel gekoppeld: het bord op de zuil wacht op de koppeling met echtedienst.js)) tegen een mock van de dienstregeling (de interface van echtedienst.js op
// de branch v077-d-verkeer: vertrekkenBijHalte, haltesMetNaam, klokTekst, dagsoortVan). De pure functie kent zelf geen dienstregeling.
//   node scripts/stationborden_test.mjs
import { vertrekborden, halteNamen, BORD_AANTAL } from './hero/stationborden.mjs';
import { STATION_SITES } from '../game/js/landmarks/herostations_sites.js';
let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log('FAIL', m, i); } };

const DATA = { naam: 'mock', haltes: { 'winschoten, station': [7], 'winschoten': [3] } };
const klokTekst = (s) => { const t = ((Math.floor(s) % 86400) + 86400) % 86400; return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`; };
const calls = [];
const bron = {
  data: DATA,
  dagsoortVan: (d) => (d === 0 ? 'zo' : d === 6 ? 'za' : 'werk'),
  haltesMetNaam: (r, nm) => r.haltes[String(nm).toLowerCase()] || [],
  klokTekst,
  vertrekkenBijHalte: (r, haltes, dag, nu, o) => {
    calls.push({ haltes, dag, nu, o });
    const alle = [{ lijn: '18', soort: 'bus', bestemming: 'Groningen', tijd: 14 * 3600 + 27 * 60 }, { lijn: '18', soort: 'bus', bestemming: 'Winschoten', tijd: 14 * 3600 + 57 * 60 }, { lijn: '82', soort: 'bus', bestemming: 'Bad Nieuweschans', tijd: 15 * 3600 + 5 * 60 }, { lijn: '18', soort: 'bus', bestemming: 'Groningen', tijd: 86400 + 6 * 3600 }];
    return alle.filter((q) => q.tijd >= nu).slice(0, o.aantal);
  },
};
const plek = { naam: 'Winschoten, Station', soort: 'bus' };
const b = vertrekborden(bron, plek, { weekdag: 2, s: 14 * 3600 }, { aantal: 3 });
ok(b.regels[0] === 'Volgende bus 18: 14:27', 'bord: de eerste regel is "Volgende bus 18: 14:27"', b.regels[0]);
ok(b.regels.length === 4 && b.regels[1] === '18 Groningen 14:27', 'bord: daarna per vertrek lijn, bestemming en tijd', JSON.stringify(b.regels));
ok(b.titel === 'Winschoten, Station' && b.vertrekken.length === 3, 'bord: titel en aantal vertrekken');
ok(calls[0].dag === 'werk' && calls[0].o.volgendeDag === 'werk' && calls[0].o.soort === 'bus' && calls[0].haltes.includes(7), 'bord: vraagt de juiste dagsoort, soort en de haltes met die naam');
const laat = vertrekborden(bron, plek, { weekdag: 5, s: 23 * 3600 + 50 * 60 }, { aantal: 3 });
ok(laat.regels.some((r) => /\(morgen\)/.test(r)) && laat.regels[0] === 'Volgende bus 18: 06:00', 'bord: na de laatste rit van de dag de eerste van morgen', JSON.stringify(laat.regels));
ok(calls[calls.length - 1].o.volgendeDag === 'za', 'bord: vrijdagavond kijkt naar zaterdag (dagsoort van de dag erna)');
ok(vertrekborden(bron, { naam: 'Nergens, Halte', soort: 'bus' }, { weekdag: 1, s: 0 }).regels.length === 0, 'bord: een onbekende halte geeft een leeg bord (geen crash)');
ok(vertrekborden(null, plek, { weekdag: 1, s: 0 }).regels.length === 0 && vertrekborden({ data: null }, plek, { weekdag: 1, s: 0 }).regels.length === 0, 'bord: zonder dienstregeling een leeg bord');
ok(halteNamen({ naam: 'Winschoten', soort: 'bus' }).includes('Winschoten, Station') && halteNamen({ naam: 'Groningen Hoofdstation', soort: 'trein' }).includes('Groningen'), 'halteNamen: bus krijgt Plaats, Station; het Hoofdstation heet voor de trein Groningen');
ok(BORD_AANTAL === 3, 'drie regels op een bord');
// de plekken kennen hun haltenaam in de vorm "Plaats, Halte"
const met = STATION_SITES.filter((s) => s.type === 'busoverkapping');
ok(met.length > 20 && met.every((s) => /^[^,]+, .+/.test(s.board || '')), 'plekken: elke heroabri heeft een haltenaam "Plaats, Halte"', String(met.filter((s) => !s.board).length));
// geen echte vervoerder op een bord: alleen lijn, bestemming en tijd
ok(b.regels.every((r) => !/Qbuzz|Arriva|Syntus|Keolis|NS\b|EBS|Connexxion/.test(r)), 'bord: geen echte vervoerder');
console.log(`stationborden_test: ${n} controles, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
