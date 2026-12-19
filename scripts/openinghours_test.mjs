// Test van de OSM-openingstijdenparser (game/js/openinghours.js): syntaxis, dagen, nachtzaken, feestdagen, zomer en de Nederlandse meldingen.
import { parseOpeningHours, isPublicHoliday, isOpenAt, intervalsOn, closedLine, todayLine, hhmm, openingTagOf, nextOpening } from '../game/js/openinghours.js';
let fails = 0, n = 0;
const check = (naam, ok, extra = '') => { n++; if (!ok) { fails++; console.error('FOUT', naam, extra); } };
const SU = 0, MO = 1, TU = 2, WE = 3, TH = 4, FR = 5, SA = 6;
const P = (t) => parseOpeningHours(t);
const open = (t, d, h, o = {}) => isOpenAt(P(t), d, h, o);

// 1-6 basis
check('basis open ma 10u', open('Mo-Fr 09:00-18:00', MO, 10));
check('basis dicht ma 8u', !open('Mo-Fr 09:00-18:00', MO, 8.99));
check('basis open 17:59', open('Mo-Fr 09:00-18:00', FR, 17.98));
check('basis dicht 18:00', !open('Mo-Fr 09:00-18:00', FR, 18));
check('basis dicht zaterdag', !open('Mo-Fr 09:00-18:00', SA, 12));
check('winkelweek zondag dicht', !open('Mo-Fr 09:00-18:00; Sa 09:00-17:00; Su off', SU, 12));
// 7-10 de voorbeeldstrings van de opdracht
check('za 09-17', open('Mo-Fr 09:00-18:00; Sa 09:00-17:00; Su off', SA, 16.5) && !open('Mo-Fr 09:00-18:00; Sa 09:00-17:00; Su off', SA, 17.5));
check('24/7', open('24/7', SU, 3) && open('24/7', WE, 23.9) && P('24/7').always === true);
check('Mo-Su 10-22', open('Mo-Su 10:00-22:00', SU, 21) && !open('Mo-Su 10:00-22:00', SU, 22.5));
check('PH off geen invloed op gewone dag', open('Mo-Su 10:00-22:00; PH off', WE, 12));
// 11-14 feestdagen
check('PH off op feestdag', !open('Mo-Su 10:00-22:00; PH off', WE, 12, { holiday: true }));
check('PH tijden', open('Mo-Fr 09:00-18:00; PH 10:00-14:00', MO, 12, { holiday: true }) && !open('Mo-Fr 09:00-18:00; PH 10:00-14:00', MO, 16, { holiday: true }));
check('PH zonder regel: gewone dag', open('Mo-Fr 09:00-18:00', MO, 12, { holiday: true }));
check('Su,PH off', !open('Mo-Sa 08:00-20:00; Su,PH off', WE, 12, { holiday: true }) && open('Mo-Sa 08:00-20:00; Su,PH off', WE, 12));
// 15-18 meerdere bereiken
check('lunchpauze open', open('Mo-Fr 09:00-12:00,13:00-18:00', TU, 10) && open('Mo-Fr 09:00-12:00,13:00-18:00', TU, 14));
check('lunchpauze dicht', !open('Mo-Fr 09:00-12:00,13:00-18:00', TU, 12.5));
check('twee bereiken twee spans', intervalsOn(P('Mo-Fr 09:00-12:00,13:00-18:00'), TU).length === 2);
check('bereiken met spatie', open('Mo-Fr 09:00-12:00, 13:00-18:00', TU, 15));
// 19-23 dagenlijsten en wrap
check('dagenlijst Mo,We,Fr', open('Mo,We,Fr 10:00-12:00', WE, 11) && !open('Mo,We,Fr 10:00-12:00', TU, 11));
check('Mo-Fr,Su', open('Mo-Fr,Su 09:00-17:00', SU, 10) && !open('Mo-Fr,Su 09:00-17:00', SA, 10));
check('Sa-Mo rond', open('Sa-Mo 10:00-14:00', SU, 11) && open('Sa-Mo 10:00-14:00', MO, 11) && !open('Sa-Mo 10:00-14:00', TU, 11));
check('aanvullende regel', open('Mo-Fr 09:00-18:00, Sa 10:00-16:00', SA, 12) && open('Mo-Fr 09:00-18:00, Sa 10:00-16:00', MO, 12));
check('later overschrijft eerder', !open('Mo-Fr 09:00-18:00; We off', WE, 12) && open('Mo-Fr 09:00-18:00; We off', TH, 12));
// 24-30 nacht
check('nacht over middernacht open 23u', open('Mo-Su 20:00-02:00', FR, 23));
check('nacht na middernacht open 1u (gisteren)', open('Mo-Su 20:00-02:00', SA, 1));
check('nacht na 2u dicht', !open('Mo-Su 20:00-02:00', SA, 2.5));
check('nacht alleen vr/za: za 1u open', open('Fr,Sa 22:00-04:00', SA, 1));
check('nacht alleen vr/za: zo 3u open', open('Fr,Sa 22:00-04:00', SU, 3));
check('nacht alleen vr/za: ma 1u dicht', !open('Fr,Sa 22:00-04:00', MO, 1));
check('11:00-02:00 café op middaguur', open('Mo-Su 11:00-02:00', TU, 12) && !open('Mo-Su 11:00-02:00', TU, 10));
// 31-35 off, open, plus
check('alles off', !open('Mo-Su off', MO, 12));
check('closed', !open('Mo-Fr 09:00-17:00; Sa closed', SA, 12));
check('open zonder tijden', open('Mo-Fr open', TU, 3));
check('10:00+', open('Mo-Su 10:00+', SU, 23) && !open('Mo-Su 10:00+', SU, 9));
check('09-18 zonder minuten', open('Mo-Fr 9-18', MO, 10));
// 36-39 zon
check('sunrise-sunset overdag', open('Mo-Su sunrise-sunset', TU, 12) && !open('Mo-Su sunrise-sunset', TU, 2) && !open('Mo-Su sunrise-sunset', TU, 23));
check('sunset-plus', open('Mo-Su 08:00-(sunset+01:00)', TU, 22) );
check('sunrise zonder haakjes', open('Mo-Su sunrise+01:00-sunset', TU, 8));
check('dichtbij zonsondergang', !open('Mo-Su sunrise-sunset', TU, 21.9));
// 40-45 seizoenen: altijd zomer
check('winterregel overgeslagen', open('Oct-Mar 10:00-16:00; Apr-Sep 09:00-18:00', MO, 17.5));
check('winterregel alleen: niets gelezen', !P('Oct-Mar 10:00-16:00').ok);
check('zomerregel telt', open('Jun-Aug 09:00-22:00', MO, 21) && !open('Jun-Aug 09:00-22:00', MO, 22.5));
check('datumregel overgeslagen', open('Mo-Fr 09:00-18:00; Dec 25 off', MO, 12));
check('maand zonder dag: Jun-Aug met tijd', P('Jun-Aug 09:00-18:00').ok);
check('winter + zomer met dagen', open('Nov-Mar Mo-Fr 10:00-16:00; Apr-Oct Mo-Fr 08:00-20:00', TU, 19));
// 46-50 commentaar, vreemd
check('commentaar genegeerd', open('Mo-Fr 09:00-17:00 "op afspraak"', TU, 10));
check('hoofdletters', open('mo-fr 09:00-17:00', TU, 10));
check('spaties en puntkomma', open('  Mo-Fr 09:00-17:00 ;  Sa 10:00-12:00  ', SA, 11));
check('24:00 als einde', open('Mo-Su 08:00-24:00', MO, 23.9));
check('00:00-24:00', open('Mo-Su 00:00-24:00', MO, 5) && P('Mo-Su 00:00-24:00').always);
// 51-55 foute invoer
check('leeg', !P('').ok && !P(null).ok && !P(undefined).ok);
check('onzin', !P('geen idee').ok);
check('onleesbaar eind', !P('Mo-Fr 09:00-').ok);
check('isOpenAt bij mislukte parse: open (typestandaard bepaalt)', isOpenAt(P('onzin'), MO, 3) === true);
check('tijden zonder dagen = elke dag', open('08:00-20:00', SU, 9));
// 56-61 meldingen
const w = P('Mo-Fr 09:00-18:00; Sa 09:00-17:00; Su off');
check('hhmm', hhmm(9) === '09:00' && hhmm(17.5) === '17:30' && hhmm(26) === '02:00');
check('melding vroeg: open vandaag', closedLine(w, MO, 7) === 'Gesloten. Open van 09:00 tot 18:00.', closedLine(w, MO, 7));
check('melding laat: morgen', closedLine(w, MO, 19) === 'Gesloten. Morgen open van 09:00 tot 18:00.', closedLine(w, MO, 19));
check('melding zaterdag laat: maandag', closedLine(w, SA, 18) === 'Gesloten. Open op maandag van 09:00 tot 18:00.', closedLine(w, SA, 18));
check('melding twee spans', closedLine(P('Mo-Fr 09:00-12:00,13:00-18:00'), TU, 8) === 'Gesloten. Open van 09:00 tot 12:00 en van 13:00 tot 18:00.', closedLine(P('Mo-Fr 09:00-12:00,13:00-18:00'), TU, 8));
check('melding nooit', closedLine(P('Mo-Su off'), MO, 8) === 'Gesloten.');
check('todayLine', todayLine(w, MO) === 'Open van 09:00 tot 18:00' && todayLine(w, SU) === '' && todayLine(P('24/7'), MO) === 'Open: altijd', todayLine(w, MO));
check('nextOpening', nextOpening(w, SA, 18).dayOffset === 2);
check('nachtmelding tot 02:00', closedLine(P('Mo-Su 11:00-02:00'), MO, 5) === 'Gesloten. Open van 11:00 tot 02:00.', closedLine(P('Mo-Su 11:00-02:00'), MO, 5));
// tags
check('tag opening_hours', openingTagOf({ opening_hours: 'Mo-Su 10:00-22:00' }) === 'Mo-Su 10:00-22:00');
check('tag keuken', openingTagOf({ 'opening_hours:kitchen': 'Mo-Su 17:00-21:00' }) === 'Mo-Su 17:00-21:00');
check('tag ontbreekt', openingTagOf({}) === null);
// echte tags uit Groningen (extract): de strings die in het OSM-extract staan, alles moet te lezen zijn
check('echt: AH', open('Mo,Tu,We,Th,Fr,Sa 08:00-21:00; Su 12:00-20:00', SU, 13) && !open('Mo,Tu,We,Th,Fr,Sa 08:00-21:00; Su 12:00-20:00', SU, 11));
check('nde weekdag genegeerd', open('Mo-Sa 08:30-17:00; Su[1] 12:00-17:00', MO, 9) && !open('Mo-Sa 08:30-17:00; Su[1] 12:00-17:00', SU, 13));
check('PH met dagen', !open('Mo-Th 12:00-22:00; PH off', MO, 13, { holiday: true }) && open('Mo-Th 12:00-22:00; PH Mo-Su 11:00-22:00', TU, 11.5, { holiday: true }));
check('jaar- en datumregels genegeerd', open('Mo-Sa 09:30-16:30; 2026 Dec 31 off; 2027 Jan 01 off', MO, 10));
check('fallback na dubbele streep', open('Mo-Fr 10:00-22:00 || "Eetcafe"; Mo-Su 09:00-21:00 || "Kiosk"', TU, 12));
check('open achter de tijden', open('Tu-Fr 08:00-18:00 open; Sa 10:00-17:00 open "Werkplaats gesloten"', SA, 11));
check('geen nationale feestdag in de spelmaanden', [1, 10, 20, 28, 40].every((d) => !isPublicHoliday(d)));
if (fails) { console.error(`${fails} van ${n} fout`); process.exit(1); }
console.log(`openinghours_test: ${n} gevallen ok`);
