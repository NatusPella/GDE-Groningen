// Golf 4, golf met een hand erin (game/js/golfslag.js en de opties van pitch() in puttinglogic.js): het raakmoment, hoog of laag,
// wind, de ingekorte putlijn, doordrukken en dichtst bij de vlag. Alles puur en deterministisch.
//   node scripts/golfslag_test.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../game/js/golfslag.js';
import { holesFromWorld, pitch, putt, bestPutt, PITCH_MAX, powerForCarry } from '../game/js/puttinglogic.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bron = (f) => readFileSync(path.join(ROOT, f), 'utf8');
let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };

// een vlakke baan van 50 m naar het oosten (y loopt naar het zuiden)
const [h] = holesFromWorld([{ tee: { x: 0, y: 0 }, cup: { x: 50, y: 0 }, slope: [0, 0], bunkers: [] }]);
const tee = { x: 0, y: 0 };
const geenRng = () => { throw new Error('toeval gebruikt'); };

// --- 1. het raakmoment -----------------------------------------------------------------------------
{
  const v = S.raakVenster(false);
  check('het streepje loopt van 1 naar 0 in RAAK_DUUR', S.raakStand(0) === 1 && S.raakStand(S.RAAK_DUUR) === 0 && S.raakStand(S.RAAK_DUUR / 2) === 0.5);
  const tZuiver = S.RAAK_DUUR * (1 - S.RAAK_DOEL);
  check('een klik op het raakpunt is afwijking 0', Math.abs(S.raakAfwijking(tZuiver, v)) < 1e-9);
  check('te vroeg is negatief, te laat positief, en begrensd op 1', S.raakAfwijking(0.1, v) === -1 && S.raakAfwijking(tZuiver + 0.05, v) > 0 && S.raakAfwijking(S.RAAK_DUUR - 0.001, v) > 0.98);
  check('een klik die uitblijft telt als te laat', S.raakAfwijking(S.RAAK_DUUR + 1, v) === 1 && S.raakAfwijking(NaN, v) === 1);
  check('het zand maakt het venster smaller: dezelfde klik is daar slechter', Math.abs(S.raakAfwijking(tZuiver + 0.05, S.raakVenster(true))) > Math.abs(S.raakAfwijking(tZuiver + 0.05, v)));
  check('Ontspannen geeft een ruimer venster, Uitdagend een kleiner', S.raakVenster(false, 'ontspannen') > v && S.raakVenster(false, 'uitdagend') < v);
  const z = S.slagVanRaak(0), te = S.slagVanRaak(-0.8), la = S.slagVanRaak(0.8);
  check('een zuivere slag is recht en haalt de afstand (en een tikje meer)', z.zuiver && z.yaw === 0 && z.dist > 1 && z.tekst === 'Zuiver!');
  check('te vroeg draait naar links, te laat naar rechts, allebei korter', te.yaw < 0 && la.yaw > 0 && te.dist < 1 && la.dist < 1 && te.tekst === 'Te vroeg' && la.tekst === 'Te laat');
  check('hoe verder van het raakpunt, hoe slechter', S.slagVanRaak(0.5).kwaliteit > S.slagVanRaak(0.9).kwaliteit && S.slagVanRaak(0.5).dist > S.slagVanRaak(0.9).dist);
  check('onzin geeft de slechtste slag, geen NaN', Number.isFinite(S.slagVanRaak(NaN).yaw) && S.slagVanRaak(NaN).afw === 1);
  // de slag zelf: dezelfde klik geeft altijd dezelfde bal, zonder toeval
  const r1 = pitch(h, tee, 0, powerForCarry(45), geenRng, false, { raak: S.slagVanRaak(0.3) });
  const r2 = pitch(h, tee, 0, powerForCarry(45), geenRng, false, { raak: S.slagVanRaak(0.3) });
  check('met een raakmoment gebruikt pitch() het toeval niet en is de slag herhaalbaar (ook online)', JSON.stringify(r1.end) === JSON.stringify(r2.end));
  const zuiver = pitch(h, tee, 0, powerForCarry(45), geenRng, false, { raak: S.slagVanRaak(0) });   // 45 m draagt, met uitrollen ligt hij bij de vlag
  const slecht = pitch(h, tee, 0, powerForCarry(45), geenRng, false, { raak: S.slagVanRaak(-0.9) });
  const dZ = Math.hypot(zuiver.end.x - 50, zuiver.end.y), dS = Math.hypot(slecht.end.x - 50, slecht.end.y);
  check('een zuivere slag ligt dichter bij de vlag dan een slechte', dZ < dS * 0.5, `${dZ.toFixed(1)} tegen ${dS.toFixed(1)}`);
  check('een slechte slag blijft binnen 15 m van de baan (geen onmogelijke straf)', Math.abs(slecht.end.y) < 15, slecht.end.y);
  check('zonder raakmoment werkt het oude toeval nog (andere tests)', pitch(h, tee, 0, 0.8, () => 0.5).end.x > 20);
}

// --- 2. hoog of laag ----------------------------------------------------------------------------------
{
  check('kiesLoft stapt tussen laag, normaal en hoog en blijft binnen de grenzen', S.kiesLoft('normaal', 1) === 'hoog' && S.kiesLoft('hoog', 1) === 'hoog' && S.kiesLoft('normaal', -1) === 'laag' && S.kiesLoft('laag', -1) === 'laag' && S.kiesLoft('onzin', 0) === 'normaal');
  const run = (id) => pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { loft: S.loftVan(id), raak: S.slagVanRaak(0) });
  const lo = run('laag'), no = run('normaal'), hi = run('hoog');
  const air = (r) => r.trace.filter((p) => p[2] > 0.05).length;
  check('een hoge bal hangt langer in de lucht en een lage korter', air(hi) > air(no) && air(no) > air(lo), `${air(lo)} ${air(no)} ${air(hi)}`);
  const rol = (r) => Math.hypot(r.end.x - r.landing.x, r.end.y - r.landing.y);
  check('een lage bal rolt na de landing verder door dan een hoge', rol(lo) > rol(hi), `${rol(lo).toFixed(1)} ${rol(hi).toFixed(1)}`);
  check('een hoge bal landt korter bij dezelfde kracht (hij klimt eerst)', hi.landing.x < no.landing.x + 1e-9);
}

// --- 3. wind -------------------------------------------------------------------------------------------
{
  const a = S.windVoorBaan(2), b = S.windVoorBaan(2), c = S.windVoorBaan(3);
  check('de wind van een baan is bij elke speler hetzelfde', JSON.stringify(a) === JSON.stringify(b));
  check('andere banen hebben andere wind', JSON.stringify(a) !== JSON.stringify(c));
  const alle = Array.from({ length: 40 }, (_, i) => S.windVoorBaan(i));
  check('de wind blijft tussen windstil en windkracht 3 à 4', alle.every((w) => w.speed >= 0 && w.speed <= S.WIND_MAX));
  check('niet elke baan is windstil of even winderig', new Set(alle.map((w) => w.speed)).size > 10);
  const wind = { speed: 4, dir: Math.PI / 2 };    // waait naar het zuiden: zijwaarts bij een slag naar het oosten
  const zonder = pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { raak: S.slagVanRaak(0) });
  const met = pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { raak: S.slagVanRaak(0), wind: S.windVersnelling(wind) });
  check('de wind duwt de bal zijwaarts weg van de lijn', Math.abs(zonder.end.y) < 0.01 && met.end.y > 1.5, `${met.end.y.toFixed(2)}`);
  const mee = pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { raak: S.slagVanRaak(0), wind: S.windVersnelling({ speed: 4, dir: 0 }) });
  const tegen = pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { raak: S.slagVanRaak(0), wind: S.windVersnelling({ speed: 4, dir: Math.PI }) });
  check('wind in de rug brengt de bal verder, tegenwind korter', mee.landing.x > zonder.landing.x + 0.5 && tegen.landing.x < zonder.landing.x - 0.5);
  const hoog = pitch(h, tee, 0, powerForCarry(50), () => 0.5, false, { raak: S.slagVanRaak(0), loft: S.loftVan('hoog'), wind: S.windVersnelling(wind) });
  check('een hoge bal heeft meer last van de wind dan een lage', Math.abs(hoog.end.y) > Math.abs(met.end.y) * 0.98 && hoog.end.y > 1.5);
  const p = putt(h, { x: 40, y: 0 }, 0, 0.5, { wind: S.windVersnelling(wind) });
  const p0 = putt(h, { x: 40, y: 0 }, 0, 0.5);
  check('een putt heeft geen last van de wind (de bal blijft op de grond)', JSON.stringify(p.end) === JSON.stringify(p0.end));
  const o = S.windOpAim({ speed: 4, dir: 0 }, 0), z = S.windOpAim({ speed: 4, dir: Math.PI / 2 }, 0);
  check('windOpAim zegt mee, tegen en zijwaarts en geeft een Nederlandse regel', o.mee > 3 && /in de rug/.test(o.tekst) && Math.abs(z.zij) > 3 && /van (links|rechts)/.test(z.tekst) && S.windOpAim({ speed: 0, dir: 1 }, 0).tekst === 'Windstil');
}

// --- 4. de putlijn --------------------------------------------------------------------------------------
{
  const [gr] = holesFromWorld([{ tee: { x: 0, y: 0 }, cup: { x: 12, y: 0 }, slope: [Math.PI / 2, 0.03], bunkers: [] }]);
  const best = bestPutt(gr, { x: 0, y: 0 });
  const sp = putt(gr, { x: 0, y: 0 }, best.yaw, best.power).trace;
  const kort = S.putlijnPunten(sp, 'standaard'), vol = S.putlijnPunten(sp, 'ontspannen');
  check('op Ontspannen laat de putlijn de hele baan zien', vol === sp.length);
  check('anders hooguit PUTLIJN_M van de lijn: de rest van de breuk moet je zelf lezen', kort < vol && kort >= 2);
  let s = 0; for (let i = 1; i < kort; i++) s += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]);
  check('de getoonde lijn is ongeveer PUTLIJN_M lang', s >= S.PUTLIJN_M && s < S.PUTLIJN_M + 0.5, s);
  check('een leeg spoor geeft geen lijn', S.putlijnPunten([], 'standaard') === 0 && S.putlijnPunten(null) === 0);
}

// --- 5. doordrukken -------------------------------------------------------------------------------------
{
  check('doordrukken kan na de slag, niet bij richten of laden', S.kanDoordrukken('ball') && S.kanDoordrukken('landed') && S.kanDoordrukken('holeDone') && !S.kanDoordrukken('aim') && !S.kanDoordrukken('raak'));
  check('een doorgedrukte bal loopt een paar keer sneller', S.VLUG_FACTOR >= 3);
}

// --- 6. dichtst bij de vlag --------------------------------------------------------------------------------
{
  check('een bal in de vlag is het maximum, een verre bal niets', S.dichtbijPunten(0) >= 100 && S.dichtbijPunten(S.DICHTBIJ.val + 5) === 0);
  check('dichterbij is meer punten, en binnen 5 m krijg je een bonus', S.dichtbijPunten(3) > S.dichtbijPunten(8) && S.dichtbijPunten(S.DICHTBIJ.binnen) - S.dichtbijPunten(S.DICHTBIJ.binnen + 0.1) >= S.DICHTBIJ.binnenBonus - 2);
  check('in het water (null of NaN) is nul punten', S.dichtbijPunten(null) === 0 && S.dichtbijPunten(NaN) === 0);
  const r = S.dichtbijRonde([3, 12, 6]);
  check('de beste bal telt helemaal, de andere half, en de beste afstand wordt onthouden', r.beste === 3 && r.punten === S.dichtbijPunten(3) + Math.round(S.dichtbijPunten(6) / 2) + Math.round(S.dichtbijPunten(12) / 2));
  check('de medaille loopt op met de punten', S.dichtbijMedaille(0) === 0 && S.dichtbijMedaille(S.DICHTBIJ_MEDAILLE[0]) === 1 && S.dichtbijMedaille(S.DICHTBIJ_MEDAILLE[2]) === 3);
  check('een ronde van drie ballen is te halen: drie zuivere pitches van 40 m geven minstens brons', (() => { const ds = [0, 1, 2].map((i) => { const r2 = pitch(h, { x: 10, y: 0 }, 0, powerForCarry(40), () => 0.5, false, { raak: S.slagVanRaak(0.1 * i) }); return Math.hypot(r2.end.x - 50, r2.end.y); }); return S.dichtbijMedaille(S.dichtbijRonde(ds).punten) >= 1; })());
}

// --- 7. bedrading in pitchputt.js (bronscan: het bestand laadt three.js van een CDN) -----------------------------
{
  const pp = bron('game/js/pitchputt.js');
  check('pitchputt.js heeft een raakfase na het loslaten (alleen voor de pitch)', /g\.phase = 'raak'/.test(pp) && /raakAfwijking\(/.test(pp) && /slagVanRaak\(/.test(pp));
  check('pitchputt.js geeft de wind, de loft en het raakmoment aan pitch()', /raak, loft: loftVan\(g\.loft\), wind: windVersnelling\(g\.wind\)/.test(pp));
  check('de wind komt uit het baannummer en niet uit Math.random (elke speler dezelfde wind)', /windVoorBaan\(/.test(pp) && !/g\.wind = \{[^}]*Math\.random/.test(pp));
  check('de putlijn wordt ingekort met putlijnPunten', /putlijnPunten\(/.test(pp));
  check('doordrukken: Spatie na de slag drukt het wachten weg en start geen nieuwe lading', /kanDoordrukken\(g\.phase\)/.test(pp) && /g\.wachtLos/.test(pp));
  check('de raakfase is er niet bij een putt', /if \(putting\) shoot\(w, power\);\s*else \{ g\.phase = 'raak'/.test(pp));
  const st = bron('game/js/pitchstatus.js');
  check('de HUD kent de raakfase en de wind', /'raak'/.test(st) && /wind/.test(st));
  const ph = bron('game/js/golfphysics.js');
  check('golfphysics.js past de wind alleen in de lucht toe', /wx \* DT/.test(ph) && !/rollen[\s\S]{0,300}wx/.test(ph.split('// op de grond: rollen')[1] || ''));
}

console.log(bad ? `golfslag: ${bad} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
