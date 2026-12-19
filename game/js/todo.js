import { kanTitel } from './todokan.js';
import { furnitureCatalog, furnitureOwned } from './furniture.js'; // #1623: Thuis als spaardoel
import { hoofdspeler } from './players.js';
// "Te doen": one catalogue of everything there is to do, for the pause menu
// (Overzicht, Te doen), the map's marker card and search. Read only
// from the systems that own the things; choosing one makes it the player's
// goal (goal.js). A story mission later than the current step asks first
// (confirmPlayAhead): playing ahead mixes up the story.
//
// An item: { key, group, icon, title, code, meta, status ('nu' | 'klaar' |
// 'later' | 'slot' | ''), medal (0-3, or null without medals), record, x, y,
// dist, goal (a goal.js spec, 'story' for the current story step, or null),
// mission (index), detail: { kicker, text, rows: [[label, value]], medals } }.
import { wasHelped } from './assistlive.js';
import { getSettings } from './settings.js';
import { difficultyRecordKey, cleanDifficulty, aangepastTag } from './difficulty.js'; // G16: records met eigen aanpassingen staan als aangepast
import { getMissionList, getMissionDefs, trackMission, isMissionActive, activeMissionIndex, medalBonusLeft } from './missions.js';
import { getStorySteps, storyMissionAhead, getOpenElectives, getElectivePick, pickElective, clearElectivePick, storyMainTitle } from './story.js';
import { STEP_BY_ID } from './storyarc.js';
import { getMissionRecord, getChallengeRecord, MISSION_GOALS, MEDALS, formatMissionTime, getStat, isUnlocked, getSaveSet, uniqueCount, hasUnique, EIERBAL_TOTAL, WIJKEN_TOTAL, getLifetimeStats } from './achievements.js';
import { getSideJobOffers, getSideJobList } from './sidejobs.js';
import { getPadelSpotsForRender } from './padel.js';
import { getHeliSpotsForRender, HELI_MEDAL_SCORES } from './helirun.js';
import { nearestLaunchSite, BALLOON_ACHIEVEMENT } from './balloonride.js'; // #1478
import { getPigeonSpotsForRender } from './pigeonspots.js';
import { getPigeonSaveData } from './pigeonmode.js';
import { activityMapIcons } from './activities.js';
import { LES_IDS, LESSEN } from './vliegschoolrules.js';
import { isPostgameOpen, CHALLENGES } from './postgame.js';
import { VARIANTEN, variantOpen, variantTekst } from './activiteitvariant.js'; // #673: variant met eigen record
import { getBoek } from './visboeklive.js'; // #675: het prestige-bord telt de vissen
import { voortgang as visVoortgang } from './visboek.js'; // #1460: de visboekstand op de rij Hengelen
import { MEDAL_AT as HENGEL_MEDAL_AT } from './hengelrules.js';
import { SOORT_IDS } from './visdata.js';
import { prestigeStand } from './prestige.js'; // #675: Grunn is van jou
import { SET_DONE, SET_EGGS } from './dorpsuitjes.js';
import { VILLAGES, WORLD_END_TOTAL } from './ommelandlines.js';
import { SET_VERZAMEL, SET_GEHEIM } from './regioleven.js';
import { loadSeen, seenStore, agendaOn, centreOf, isActive } from './evenementen.js'; // #844: het evenement van vandaag als rij
import { today as calendarDay } from './calendarday.js';
import { getRoutes as getRailRoutes } from './railway.js';
import { paspoort, hint80, treinPlan } from './ommelandpaspoort.js';
import { getStationsForRender } from './stationtravel.js';
import { DIEREN, SET_DIEREN, DIEREN_TOTAL } from './dierenregister.js'; // #844: dierenboek als verzamelrij
import { isViewpointUsed, isAreaHidden, isAreaKnown, getStrekenStand } from './explorationlive.js'; // #844: het dichtstbijzijnde ongebruikte uitkijkpunt als rij
import { nextViewpoint, ontdekRij } from './kaartonthulling.js'; // #990: liefst een punt van een streek die je nog niet kent
import { SECRETS_TOTAL } from './geheimen.js';
import { hideUnknownAreas } from './todofilter.js'; // #985
import { HERKENNINGSPUNTEN, HERKENNINGSPUNTEN_TOTAAL } from './herkenningspunten.js';
import { albumStand, dichtstbijzijndeOpen } from './herkenningsalbum.js';
import { DRIFT_ZONE, DRIFT_MEDAL_AT } from './driftzone.js';
import { getGoal, setGoal, clearGoal } from './goal.js';
import { drawMapIcon } from './hud_panel.js';
import { zachtePauze } from './coopgroep.js';
import { houdPauze } from './loadlogic.js';
import { samenWaarschuwing } from './coopstatus.js';
import { missieMagVanuitMenu, MISSIE_VIA_STARTPUNT } from './coopgast.js';
import { kiesSpaardoel, eigenTypen } from './spaardoel.js'; // audit speelbaarheid 23-11: iets om voor te sparen
import { snackSpaardoel } from './snackketen.js'; // S12: de volgende snackbar als spaardoel
import { safehuisDoelHook } from './dagstaatbed.js'; // #1683: een eigen safehouse als spaardoel
import { akteDoelen, thuisDoelen } from './spaardoelakten.js'; // golf 3 (p29): een voertuig per akte om voor te sparen
import { VEHICLE_STOCK } from './shopdata.js';
import { getOwnedEntries } from './shops.js';
import { storyGateProgress, storyFlag } from './storyquery.js';
import { zijVerzameling, ZIJ_SOORTEN } from './zijdingen.js'; // #1621: aandenkens van de zijverhalen, genummerd met lege plekken
import { verzameling, SOORTEN } from './souvenirs.js'; // golf 3 (p29): aandenkens van de scènestappen
import { getBoerderij, boerderijTodo } from './boerderijlive.js';
import { eerstePerceelTodo } from './bezitlive.js';
import { PLAS } from './regattaplas.js';
import { akkerTodoItems } from './todoakker.js'; // landbouw-audit 09-12 (#1479): contract dat afloopt (oogstklaar en schuur komen uit boerderijTodo, S2)
import { revealOpen, WORLD } from './featurereveal.js';
import { beginHierItems, beginHierCount } from './todobegin.js';
import { onderdelenAlbum, getOnderdeelSpotsForRender } from './onderdelenlive.js'; // #837
import { duikAlbum, getWrakduikSpotsForRender } from './wrakduikenlive.js'; // #839
import { getStreekuitdagingSpotsForRender } from './streekuitdaginglive.js'; // #835
import { beppeTodoItem } from './beppe_garden.js'; // #832
import * as L from './loopbaan.js'; // #846: de loopbanen als één overkoepelende rij in Te doen
import { getProfiel } from './loopbaanlive.js';
import { getCareer as getVoetbalCarriere, getClub as getVoetbalClub } from './voetbalcarrierelive.js'; // #1110: de voetbalcarrière als rij
import { todoRow as voetbalTodoRij } from './voetbalcarriere.js';
import { districtAt } from './districtat.js';
export { beginHierItems, beginHierCount };

export const GROUPS = [
  ['missies', 'Missies', 'het verhaal en je bijbanen'],
  ['loopbanen', 'Loopbanen', 'negentien vakken, elk met een eerste bijbaan'],
  ['minigames', 'Minigames', 'altijd opnieuw te spelen'],
  ['diensten', 'Diensten', 'ritten met een voertuig, tijd en een doel'],
  ['kantoorklussen', 'Kantoorklussen', 'kort werk achter een balie of met een tekstpaneel'],
  ['ommeland', 'Ommeland', 'buiten de stad'],
  ['verzamelen', 'Verzamelen', 'zoek ze zelf'],
  ['nahetverhaal', 'Na het verhaal', 'Jelle wil revanche'],
];
export const STATUS_LABEL = { nu: 'Nu', klaar: 'Klaar', later: 'Later', slot: 'Op slot' };
const TYPE_LABEL = { deliver: 'Bezorgen', stunt: 'Stunts', checkpoint: 'Race', fatbike: 'Overleven', boat: 'Varen', stages: 'Missie' };
// #682: het aantal wereld-einden komt uit de bron (ommelandlines.js), niet uit de hand.

const euro = (v) => '€' + Math.round(v).toLocaleString('nl-NL');
const who = (c) => (c === 'anita' ? 'Tessa' : c === 'tammo' ? 'Tammo' : '');

// --- icons: the map markers (hud_panel.js drawMapIcon) as small images -----------

const iconUrls = {};
export function mapIconUrl(kind, px = 40) {
  const k = kind + ':' + px + ':' + getSettings().colorBlind;
  if (iconUrls[k]) return iconUrls[k];
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = c.height = px * 2;
  const ctx = c.getContext('2d');
  ctx.scale((px * 2) / 24, (px * 2) / 24);
  // the mission rings are drawn wider than the disc icons
  const big = { missionIdle: 1.5, missionActive: 1.5, landmark: 1.8, eierbalTip: 2 }[kind] || (/^m[ia]-/.test(kind) ? 1.55 : 2.3);
  try { drawMapIcon(ctx, kind, 12, 12, big, { t: 0.3 }); } catch (e) { /* unknown kind: empty */ }
  return (iconUrls[k] = c.toDataURL());
}

// --- helpers ------------------------------------------------------------------------

// A short place name for a spot: a landmark close by, else the street, else the wijk.
export function placeName(world, x, y) {
  const meta = world.map.meta;
  let best = null, bd = 140;
  for (const l of meta.landmarks || []) {
    const d = Math.hypot(l.x - x, l.y - y);
    if (d < bd) { bd = d; best = l.name; }
  }
  if (best) return best;
  const rp = world.map.nearestRoadPoint(x, y, 60);
  if (rp && rp.road && rp.road.name) return rp.road.name;
  const wijk = districtAt(meta.neighbourhoodPoints || [], x, y);
  return wijk ? wijk.name : '';
}

function nearest(list, p) {
  let best = null, bd = Infinity;
  for (const q of list) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

function medalRows(g, left) {
  const bonus = (m) => { const b = left.find((q) => q.medal === m); return b && b.amount ? ` · +${euro(b.amount)}` : ''; };
  return [
    [1, `Uitspelen${bonus(1)}`],
    [2, `Binnen ${formatMissionTime(g.silver)}, niet te veel schade${g.happy ? `, toeristen minstens ${g.happy[1]}% tevreden` : ''}${bonus(2)}`],
    [3, `${g.byPlace ? 'Als eerste over de finish' : `Binnen ${formatMissionTime(g.gold)}, weinig schade${g.happy ? `, toeristen minstens ${g.happy[0]}% tevreden` : ''}`}${g.wanted < 5 ? (g.wanted ? ', hooguit 1 ster' : ', zonder politie') : ''}${bonus(3)}`],
  ];
}

// --- the catalogue ------------------------------------------------------------------------

function missionItems(world) {
  const steps = getStorySteps();
  const defs = getMissionDefs();
  const active = activeMissionIndex();
  return [...getMissionList()].sort((a, b) => a.order - b.order).map((m) => {
    const i = m.index;
    const def = defs[i];
    const k = steps.findIndex((s) => s.mission === i);
    const step = steps[k];
    const ahead = storyMissionAhead(i);
    const status = active === i || (step && step.current) ? 'nu' : m.done ? 'klaar' : ahead ? 'later' : '';
    const g = MISSION_GOALS[i];
    const rec = g ? getMissionRecord(i) : null;
    const left = g ? medalBonusLeft(i) : [];
    const leftSum = left.reduce((n, q) => n + q.amount, 0);
    const place = placeName(world, m.start.x, m.start.y);
    const play = step && step.player ? who(step.player) : '';
    let meta;
    if (status === 'klaar' || (m.done && status === 'nu')) meta = `Bijbaan · opnieuw spelen: ${euro(m.klusloon)} klusloon`;
    else if (status === 'nu') meta = ['Missie', play, euro(m.reward), place && `start ${place}`].filter(Boolean).join(' · ');
    else if (status === 'later') meta = 'Later in het verhaal · vooruit spelen kan, met waarschuwing';
    else meta = `${TYPE_LABEL[m.type] || 'Missie'} · ${euro(m.reward)}`;
    if (step && wasHelped(step.id)) meta += ' · met hulp';
    const record = [rec && rec.best != null ? `Record ${formatMissionTime(rec.best)}${aangepastTag(rec)}` : '', m.done && leftSum ? `${MEDALS[left[left.length - 1].medal].toLowerCase()} nog te halen: +${euro(leftSum)}` : ''].filter(Boolean).join(' · ');
    const next = k >= 0 ? steps.slice(k + 1).find((s) => s.available) : null;
    const rows = [['Start', place || '—']];
    rows.push(['Beloning', m.done ? `${euro(m.klusloon)} klusloon (eerste keer ${euro(m.reward)})` : euro(m.reward)]);
    rows.push(['Nodig', m.needs || 'Niks, je kunt meteen']);
    if (next && status !== 'klaar') rows.push(['Daarna', next.title]);
    if (rec && rec.best != null) rows.push(['Record', `${rec.medal ? MEDALS[rec.medal] + ' · ' : ''}${formatMissionTime(rec.best)}${aangepastTag(rec)}`]);
    return {
      key: 'm:' + i, group: 'missies', icon: 'mi-' + i, title: m.label, code: m.code || '', meta, status,
      medal: g && status !== 'later' ? (rec ? rec.medal : 0) : null, record: status === 'later' ? '' : record, x: m.start.x, y: m.start.y, mission: i, needs: m.needs,
      goal: step && step.current && !active ? 'story' : { kind: 'mission', id: i, name: m.label, sub: place, x: def.start.x, y: def.start.y },
      detail: {
        kicker: [m.done ? 'klus' : 'missie', play && `speel als ${play}`].filter(Boolean).join(' · '),
        text: step && step.lead && (m.done || status === 'nu') ? step.lead : status === 'later' ? 'Dit deel van het verhaal komt later. Je kunt hem nu al spelen, maar dan hoor je dingen die nog niet gebeurd zijn.' : '',
        rows, medals: g ? medalRows(g, left) : null,
      },
    };
  });
}

function minigameItems(world, acts = activityMapIcons(world)) {
  const p = hoofdspeler(world);
  const out = [];
  const add = (it, spots) => {
    const s = spots.length ? nearest(spots, p) : null;
    out.push({ group: 'minigames', status: '', ...it, x: s ? s.x : undefined, y: s ? s.y : undefined,
      goal: s ? { kind: 'play', id: it.playId, name: it.title, sub: s.name || placeName(world, s.x, s.y), x: s.x, y: s.y } : null,
      where: s ? s.name || placeName(world, s.x, s.y) : '' });
  };
  // audit menu-meta 09-12: de minigames bewaren hun record per stand (difficultyRecordKey); Te doen las
  // de kale sleutel en toonde op Ontspannen of Uitdagend "Nog niet gespeeld" of het record van Standaard.
  const stand = cleanDifficulty(getSettings().difficulty);
  const standRec = (id) => getChallengeRecord(difficultyRecordKey(stand, id));
  const padel = getPadelSpotsForRender();
  const pr = getChallengeRecord('padel');
  add({ key: 'mg:padel', playId: 'padel', icon: 'padel', title: 'Padel', meta: `${padel.length} banen in de stad · eerst tot twee games`,
    medal: pr ? pr.medal : 0, record: pr && pr.best != null ? `Record ${pr.best} punten${aangepastTag(pr)}` : 'Nog niet gespeeld',
    detail: { kicker: 'Minigame · overal in de stad', text: 'Een potje dubbel tegen de vaste spelers. Na afloop heb je je volle gezondheid terug en een poos Padelfit.', rows: [['Banen', String(padel.length)]] } }, padel);
  const carbid = acts.filter((a) => a.layer === 'carbid');
  const cr = standRec('carbid');
  add({ key: 'mg:carbid', playId: 'carbid', icon: 'act-carbid', title: 'Carbid schieten', meta: `${carbid[0] ? carbid[0].name + ' · ' : ''}wacht tot de schemering`,
    medal: cr ? cr.medal : 0, record: cr && cr.best != null ? `Record ${cr.best} punten${aangepastTag(cr)}` : 'Nog niet gespeeld',
    detail: { kicker: 'Minigame · in de polder', text: 'Melkbus, water, carbid en een flinke knal. Vijf schoten op balen, tonnen en de stroman.', rows: [] } }, carbid);
  const kermis = acts.filter((a) => a.layer === 'kermis');
  const kr = standRec('botsauto');
  add({ key: 'mg:botsauto', playId: 'kermis', icon: 'act-kermis', title: "Botsauto's", meta: 'Grote Markt · €3 · kermis 19:00–01:00',
    medal: kr ? kr.medal : 0, record: kr && kr.best != null ? `Record ${kr.best} punten${aangepastTag(kr)}` : 'Nog niet gespeeld',
    detail: { kicker: 'Minigame · Grote Markt', text: 'Botsen tegen vijf rijders, Tammo of Tessa incluis. Van opzij en van achteren telt het dubbel.', rows: [] } }, kermis);
  const drift = acts.filter((a) => a.layer === 'drift');
  const dz = DRIFT_ZONE.bestOverall();
  add({ key: 'mg:drift', playId: 'drift', icon: 'act-drift', title: 'Driftzones', meta: `${drift.length} rotondes · handrem en gas`,
    medal: dz.medal, record: dz.best != null ? `Record ${dz.best} punten` : 'Nog niet gedrift',
    detail: { kicker: 'Minigame · rotondes in de stad', text: 'Rijd een driftzone in, trek aan de handrem in de bocht en blijf glijden met gas erop. Reeksen en wisselbochten tellen mee; een klap kost je de punten.', rows: [['Zones', drift.map((d) => d.name).join(', ')]],
      medals: DRIFT_MEDAL_AT.map((p, i) => [i + 1, `${p.toLocaleString('nl-NL')} punten`]) } }, drift);
  // races-audit 09-12 (#1479): de zeilregatta stond niet in Te doen; alleen wie in een zeilboot bij een haven lag, vond hem.
  // Eén rij voor de jachthavens en de vaste baan op de Hoornse Plas; het record is het beste van de twee (per stand).
  {
    const regatta = acts.filter((a) => a.layer === 'regatta');
    const recs = [standRec('regatta'), standRec(PLAS.record)].filter((r) => r && r.best != null);
    const best = recs.sort((a, b) => b.medal - a.medal || a.best - b.best)[0] || null;
    const havens = regatta.filter((r) => r.name !== PLAS.naam).length;
    add({ key: 'mg:regatta', playId: 'regatta', icon: 'act-regatta', title: 'Zeilregatta', meta: `${havens ? `${havens === 1 ? 'één jachthaven' : `${havens} jachthavens`} en ` : ''}de ${PLAS.korteNaam} · in een zeilboot · gratis`,
      medal: best ? best.medal : 0, record: best ? `Record ${formatMissionTime(best.best)}${aangepastTag(best)}` : 'Nog niet gezeild',
      detail: { kicker: 'Minigame · op het water', text: `Huur een zeilboot of neem je eigen, vaar naar een jachthaven of de ${PLAS.korteNaam} en start de wedstrijd. Rond de tonnen in volgorde, trim het zeil op de wind en kap niet om. De ${PLAS.korteNaam} is de lange baan met vier tegenstanders.`,
        rows: [['Banen', regatta.map((r) => r.name).filter(Boolean).join(', ') || PLAS.naam]],
        medals: [[1, 'binnen 1,6 keer de richttijd'], [2, 'binnen 1,25 keer de richttijd'], [3, 'binnen de richttijd']] } }, regatta);
    // de regatta neemt het spel niet over (geen activityGame): het doel is de haven zelf, en dat is bereikt als je er bent
    const rij = out[out.length - 1];
    if (rij.goal) rij.goal = { ...rij.goal, kind: 'place' };
  }
  const mg = (layer, key, playId, title, meta, recId, fmt, kicker, text, medals) => {
    const list = acts.filter((a) => a.layer === layer);
    const r = standRec(recId);
    add({ key, playId, icon: 'act-' + layer, title, meta, medal: r ? r.medal : 0, record: r && r.best != null ? fmt(r.best) + aangepastTag(r) : 'Nog niet gespeeld',
      detail: { kicker, text, rows: [], ...(medals ? { medals } : {}) } }, list);
  };
  const rel = (v) => (v === 0 ? 'E' : v > 0 ? `+${v}` : String(v));
  mg('discgolf', 'mg:discgolf', 'discgolf', 'Discgolf', 'Stadspark · negen banen · gratis', 'discgolf', (v) => `Record ${rel(v)} t.o.v. par`, 'Minigame · Stadspark',
    'Negen manden in het Stadspark. Richt, kies hyzer of anhyzer, houd {SPATIE} voor kracht en let op de wind. Water kost een worp.', [[1, '6 boven par'], [2, '1 boven par'], [3, '2 onder par']]);
  mg('pitchputt', 'mg:pitchputt', 'pitchputt', 'Pitch & putt', 'op de echte golfbanen · zes banen · gratis', 'pitchputt', (v) => `Record ${rel(v)} t.o.v. par`, 'Minigame · golfbaan',
    'Zes korte banen: pitchen naar de green en putten. Lees de pijltjes op de green, de bal loopt naar beneden.', [[1, '7 boven par'], [2, '3 boven par'], [3, 'op par of beter']]);
  mg('skatepark', 'mg:skatepark', 'skatepark', 'Skatepark', 'Stadspark · 90 seconden · gratis', 'skatepark', (v) => `Record ${Math.round(v).toLocaleString('nl-NL')} punten`, 'Minigame · Stadspark',
    'Hellingen, een kist en leuningen. Ollie, kickflip, heelflip, spins en grindtrucs; elk nieuw kunstje in de keten telt zwaarder, een val kost je de keten.', [[1, '1.200 punten'], [2, '3.200 punten'], [3, '6.500 punten']]);
  mg('penalty', 'mg:penalty', 'penalty', 'Penaltyserie Euroborg', 'Euroborg · vijf schoten · gratis', 'penalty', (v) => `Record ${Math.round(v)} van 5`, 'Minigame · Euroborg',
    'Vijf penalty’s op de keeper van Grunn-achtig. Richt met {A}{D}{W}{S}, houd {SPATIE} en laat los bij het streepje. Naast, over of tegen de paal telt niet.', [[1, '2 doelpunten'], [2, '3 doelpunten'], [3, '5 doelpunten']]);
  mg('voetbal', 'mg:voetbal', 'voetbal', 'Voetbal Euroborg', 'Euroborg · 5 of 11 tegen 11 · gratis', 'voetbal', (v) => `Record ${Math.round(v) > 0 ? 'winst met ' + Math.round(v) + ' doelpunt' + (Math.round(v) === 1 ? '' : 'en') + ' verschil' : 'nog geen winst'}`, 'Minigame · Euroborg',
    'Vijf of elf tegen elf in de Euroborg, twee helften, ook als competitie met zes clubs. Kies formaat, vorming en speelstijl. Loop met {WASD}, speel over met {F} of {E}, schiet met {SPATIE} en zet druk met {CTRL}. Alleen of samen tegen de computer.', [[1, 'Winst'], [2, 'Winst met de nul'], [3, 'Winst met een hattrick']]);
  mg('kartbaan', 'mg:kartbaan', 'kartbaan', 'Karten in Ulrum', 'Ulrum · drie ronden · gratis', 'kart-race', (v) => `Record ${formatMissionTime(v)}`, 'Minigame · Ulrum',
    'Drie ronden tegen drie rijders. Gas, rem en handrem: een lange drift geeft een versnelling. Eerste is goud, tweede zilver, derde brons.', [[1, 'derde'], [2, 'tweede'], [3, 'eerste']]);
  // #673: de variant na de hoogste medaille, met een eigen record en een eigen doel
  for (const v of VARIANTEN) {
    const rec = standRec(v.record);
    if (!variantOpen(v, { unlocked: isUnlocked, record: (id) => standRec(id) || getChallengeRecord(id) })) continue;
    const stand = variantTekst(v, rec);
    add({ key: 'mg:variant:' + v.id, playId: v.playId, icon: v.icon, title: v.naam, meta: `Variant · ${stand.recordTekst}`,
      medal: stand.medaille, record: stand.recordTekst,
      detail: { kicker: `Variant · goud op ${v.baseNaam}`, text: stand.tekst, rows: [], medals: v.medailles } }, acts.filter((a) => a.layer === v.layer));
  }
  mg('ringrace', 'mg:ringrace', 'ringrace', 'Ringrace', 'ringweg · één rondje · gratis', 'ringrace', (v) => `Record ${formatMissionTime(v)}`, 'Minigame · de ringweg',
    'Eén rondje over de ringweg van 17,5 km tegen vier tegenstanders, met de eerlijke racewagen van de baan. Winnen is goud, tweede zilver, derde brons. Met medespelers rijd je tegen elkaar.', [[1, 'derde'], [2, 'tweede'], [3, 'eerste']]);
  // #1460: hengelen had geen eigen rij (alleen de eerste klus van de loopbaan): de wedstrijd in Meerstad met record, en de stand van het visboek
  mg('hengelen', 'mg:hengelen', 'hengelen', 'Hengelen', 'Meerstad · negentig seconden · gratis', 'hengelen', (v) => `Record ${v.toFixed(1).replace('.', ',')} kg`, 'Minigame · Meerstad',
    'De zwaarste vangst in negentig seconden aan het meer in Meerstad. Gooi uit met {SPATIE} en sla aan als de dobber zakt. Overal aan het water kun je vrij hengelen met {I}; elke nieuwe soort komt in je visboek.',
    HENGEL_MEDAL_AT.map((kg, i) => [i + 1, `${String(kg).replace('.', ',')} kg`]));
  {
    const rij = out[out.length - 1];
    if (rij && rij.key === 'mg:hengelen') { const vb = visVoortgang(getBoek()); rij.meta += ` · visboek ${vb.gevangen} van ${vb.totaal}`; }
  }
  mg('zwembad', 'mg:zwembad', 'zwembad', 'Zwembad Het Natte Papier', 'Papiermolenlaan · 100 meter · gratis', 'zwembad', (v) => `Record ${formatMissionTime(v)}`, 'Minigame · Papiermolenlaan',
    'Vier banen van vijfentwintig meter. Duik vanaf het blok en zwem met {A} en {D} om en om in een rustig ritme; een keerpunt vlak voor de muur met {SPATIE} is sneller.', [[1, 'binnen 1:40'], [2, 'binnen 1:16'], [3, 'binnen 1:04']]);
  mg('klimtoren', 'mg:klimtoren', 'klimtoren', 'Klimtoren Zernike', 'Zernike · twaalf meter · gratis', 'klimtoren', (v) => `Record ${formatMissionTime(v)}`, 'Minigame · Zernike',
    'Houd {A} en {D} vast voor je handen, laat steeds één hand los om hem hoger te zetten. Rust op de grote grepen, anders geven je armen het op.', [[1, 'binnen 1:20'], [2, 'binnen 0:48'], [3, 'binnen 0:30']]);
  mg('waterski', 'mg:waterski', 'waterski', 'Waterskiën bij het Grunopark', 'Grunopark · achter de boot · gratis', 'waterski', (v) => `Record ${Math.round(v).toLocaleString('nl-NL')} punten`, 'Minigame · Grunopark',
    'Achter de boot over het meer: zwaai om de boeien, spring over de golven en sla een salto of grab voor extra punten. Drie valpogingen.', [[1, '650 punten'], [2, '1.300 punten'], [3, '2.200 punten']]);
  {
    const lessen = LES_IDS.map((id) => standRec('vlieg-' + id));
    // #682: de aantallen in de spelerstekst komen uit LESSEN, niet uit de hand;
    // de oude regel zei "zes met het vliegtuig en zeven met de helikopter" (13) naast "twintig lessen".
    const vliegtuigLessen = LESSEN.filter((l) => l.kist === 'vliegtuig').length;
    const heliLessen = LESSEN.filter((l) => l.kist === 'heli' || l.kist === 'helikopter').length;
    const gehaald = lessen.filter((r) => r && r.medal > 0).length, goud = lessen.filter((r) => r && r.medal === 3).length;
    add({ key: 'mg:vliegschool', playId: 'vliegschool', icon: 'act-vliegschool', title: 'Vliegschool De Windwijzer', meta: `Eelde · ${LESSEN.length} lessen · gratis`,
      medal: goud === LES_IDS.length ? 3 : gehaald === LES_IDS.length ? 2 : gehaald > 0 ? 1 : 0, record: gehaald ? `${gehaald} van ${LES_IDS.length} lessen gehaald${goud ? ` · ${goud}× goud` : ''}` : 'Nog niet gevlogen',
      detail: { kicker: 'Minigame · het vliegveld bij Eelde', text: `${vliegtuigLessen} lessen met het vliegtuig en ${heliLessen} met de helikopter: ringen, landen op een markering, laag over water, een slalom langs de molens, een noodlanding, tussen hoge gebouwen door en hoveren. Per les een medaille en een beloning.`, rows: [],
        medals: [[1, 'één les gehaald'], [2, 'alle lessen gehaald'], [3, 'overal goud']] } }, acts.filter((a) => a.layer === 'vliegschool'));
  }
  const heli = getHeliSpotsForRender();
  const best = getStat('heliBest');
  const hr = getChallengeRecord('ballonjacht');
  const heliMedal = Math.max(hr ? hr.medal : 0, isUnlocked('ballonjacht_goud') ? 3 : 0,
    best >= HELI_MEDAL_SCORES[2] ? 2 : 0, isUnlocked('ballonjacht') ? 1 : 0);
  add({ key: 'mg:heli', playId: 'heli', icon: 'heli', title: 'Ballonjacht', meta: 'Traumaheli op het UMCG',
    medal: heliMedal, record: best ? `Topscore ${best.toLocaleString('nl-NL')}` : 'Nog niet gespeeld',
    detail: { kicker: 'Minigame · UMCG', text: 'Met de traumaheli door de ringen, tegen de wind in, en dan stil hangen naast een ballon.', rows: [],
      medals: [[1, 'Haal de ballon in'], [2, `${HELI_MEDAL_SCORES[2].toLocaleString('nl-NL')} punten`], [3, `${HELI_MEDAL_SCORES[3].toLocaleString('nl-NL')} punten`]] } }, heli);
  // #1478: de ballonvaart als rij, naar de dichtstbijzijnde lanceerplek (vaste plek, park of weiland)
  {
    // de dichtstbijzijnde mand in een bekende streek: een plek in een onbekende streek zou de hele rij laten wegvallen (hideUnknownAreas)
    const ls = nearestLaunchSite(world, p.x, p.y, (s) => !isAreaHidden(s.x, s.y));
    const gevaren = isUnlocked(BALLOON_ACHIEVEMENT);
    add({ key: 'mg:ballon', playId: 'ballon', icon: 'ballon', title: 'Ballonvaart', meta: 'Parken, weilanden, Eelde en de Dollarddijk · overdag',
      medal: null, record: gevaren ? 'Al eens gevaren' : 'Nog niet gevaren',
      detail: { kicker: 'Vrije tijd · in de lucht', text: 'Stap in de mand met {E}. {SPACE} brandt, {SHIFT} opent de klep; de wind bepaalt waar je heen gaat. Een echte vlucht levert geld op.', rows: [['Waar', 'Elk groot park of weiland, en vast bij Eelde en de Dollarddijk']] } }, ls ? [ls] : []);
  }
  const pigeon = getPigeonSpotsForRender();
  const pb = getPigeonSaveData().best;
  add({ key: 'mg:duif', playId: 'duif', icon: 'pigeon', title: 'Duivenmodus', meta: `${pigeon.length} duivenplekken · alleen Tammo`,
    medal: null, record: pb ? `Beste vlucht ${pb} poepjes` : 'Nog niet gevlogen',
    detail: { kicker: 'Minigame · Tammo de duivenfluisteraar', text: 'Fluit, doe je ogen dicht en vlieg als duif over Grunn. Poep op wat beweegt.', rows: [] } }, pigeon);
  return out;
}

function jobItems() {
  const best = new Map(getSideJobList().map((j) => [j.id, j]));
  return getSideJobOffers(worldRef).map((o) => {
    const j = best.get(o.id) || {};
    const fam = o.familieNaam || (j.familieNaam || 'Bijbaantje');
    return {
      key: 'job:' + o.id, group: o.familie === 'kantoorklus' ? 'kantoorklussen' : 'diensten', icon: 'sj-' + o.id, title: o.name, status: o.active ? 'nu' : '',
      meta: `${fam} · niveau ${o.level} · ${o.title} · ${euro(o.pay[0])}–${euro(o.pay[1])} per ronde`, medal: null,
      record: j.bestStreak ? `Record ${j.bestStreak} op rij` : j.rounds ? `${j.rounds} rondes gedaan` : 'Nog niet gedaan',
      x: o.x, y: o.y, goal: { kind: 'job', id: o.id, name: o.name, sub: fam, x: o.x, y: o.y }, stopJob: !!o.active,
      detail: { kicker: fam, text: `${o.uitleg || ''}${o.uitleg ? ' ' : ''}${o.blurb}`, rows: [['Niveau', `${o.level} · ${o.title}`], ['Verdienen', `${euro(o.pay[0])}–${euro(o.pay[1])} per ronde`], ...(o.blocked ? [['Nu', o.blocked]] : [])] },
    };
  });
}

// #846: één overkoepelende rij voor de loopbanen: hoeveel van de negentien je al met een echte eerste klus
// begon (niet met de menuknop), waar de dichtstbijzijnde nog open eerste klus is, en per vak de eerste klus.
// De startplekken komen uit de systemen die ze al kennen (de bijbaanaanbiedingen, de haltes, de minigame- en
// activiteitenplekken); er is geen tweede lijst met coördinaten en geen tweede teller.
const LOOPBAAN_MG_PLEK = {
  padel: ['mg:padel'],
  golf: ['mg:discgolf', 'mg:pitchputt'],
  lucht: ['mg:vliegschool', 'mg:heli'],
  race: ['mg:kartbaan', 'mg:drift', 'mg:ringrace'],
  buiten: ['mg:skatepark', 'mg:penalty', 'mg:voetbal', 'mg:zwembad', 'mg:klimtoren', 'mg:waterski'],
};
const LOOPBAAN_ACT_LAAG = { hengelen: ['hengelen'], landbouw: ['boeren'], kermis: ['kermis'], horeca: ['pannenkoek'], buiten: ['wandeling'] };

function loopbaanStart(world, vak, byKey, acts, speler) {
  const s = L.startVan(vak);
  if (!s) return null;
  const metPlek = (it, naam) => (it && Number.isFinite(it.x) && Number.isFinite(it.y) ? { vak, x: it.x, y: it.y, naam: naam || s.plek } : null);
  if (s.baan) {
    const job = metPlek(byKey.get('job:' + s.baan));
    if (job) return job;
  }
  if (vak === 'trein') {
    const haltes = (getStationsForRender() || []).filter((st) => Number.isFinite(st.x) && Number.isFinite(st.y));
    const st = haltes.length ? nearest(haltes, speler) : null;
    if (st) return { vak, x: st.x, y: st.y, naam: st.name };
  }
  for (const key of LOOPBAAN_MG_PLEK[vak] || []) {
    const it = metPlek(byKey.get(key));
    if (it) return it;
  }
  for (const laag of LOOPBAAN_ACT_LAAG[vak] || []) {
    const plekken = acts.filter((a) => a.layer === laag && Number.isFinite(a.x) && Number.isFinite(a.y));
    if (plekken.length) { const a = nearest(plekken, speler); return { vak, x: a.x, y: a.y, naam: a.name || s.plek }; }
  }
  return null;
}

function loopbaanItems(world, basis, acts) {
  let profiel = null;
  try { profiel = getProfiel(); } catch (e) { profiel = null; }
  if (!profiel) return [];
  const stand = L.eersteKlusStand(profiel);
  const speler = hoofdspeler(world);
  const byKey = new Map(basis.map((it) => [it.key, it]));
  const open = L.VAKKEN.filter((v) => !L.eersteKlusGedaan(profiel, v.id));
  const startpunten = open.map((v) => loopbaanStart(world, v.id, byKey, acts, speler)).filter(Boolean);
  const dichtbij = startpunten.length ? nearest(startpunten, speler) : null;
  const info = dichtbij ? L.vakInfo(dichtbij.vak) : null;
  const eerste = dichtbij ? L.startVan(dichtbij.vak) : null;
  const rows = [];
  if (info && eerste) rows.push(['Hier begin je', `${info.naam}: ${eerste.klus}`]);
  for (const v of L.VAKKEN) {
    const s = L.startVan(v.id);
    rows.push([v.naam, L.eersteKlusGedaan(profiel, v.id) ? 'Eerste bijbaan gedaan' : `Eerste bijbaan: ${s ? s.klus : 'nog niet bekend'}`]);
  }
  const meta = stand.klaar ? 'Alle negentien loopbanen begonnen' : info && eerste ? `Dichtstbijzijnde: ${info.naam} · ${eerste.plek}` : 'Kies een vak onder Loopbanen';
  return [{
    key: 'lb:loopbanen', group: 'loopbanen', icon: 'landmark', title: 'Loopbanen', status: stand.klaar ? 'klaar' : '', medal: null,
    meta, record: `${stand.gedaan} van ${stand.totaal} eerste bijbanen${stand.klaar ? ` · ${L.DUIZENDPOOT_TITEL}` : ''}`,
    x: dichtbij ? dichtbij.x : undefined, y: dichtbij ? dichtbij.y : undefined,
    goal: dichtbij && info ? { kind: 'place', name: `${info.naam} · ${eerste.plek}`, sub: 'Eerste bijbaan', x: dichtbij.x, y: dichtbij.y } : null,
    // menu-meta 0.70: de rij wees naar "het pauzemenu" terwijl je daar al bent; nu een knop naar het scherm zelf
    goto: { tab: 'loopbaan', label: 'Naar Loopbanen' },
    detail: {
      kicker: `Loopbanen · ${stand.gedaan} van ${stand.totaal} eerste bijbanen`,
      text: `Een loopbaan telt als begonnen als je de eerste bijbaan echt doet, niet als je hem alleen in het menu start.${stand.klaar ? ` Je bent De Duizendpoot: de titel en de eenmalige €${L.DUIZENDPOOT_EURO} heb je binnen.` : ` Bij alle ${stand.totaal} hoor je bij De Duizendpoot, met de titel en eenmalig €${L.DUIZENDPOOT_EURO}.`}`,
      rows,
    },
  }];
}

// #681: het paspoort leest de eigen sets van deze speler en de kalender van de groep.
function ommelandData(world) {
  const vondsten = new Set([...getSaveSet(SET_VERZAMEL), ...getSaveSet(SET_GEHEIM)]);
  let routes = [];
  try { routes = getRailRoutes() || []; } catch (e) { routes = []; }
  return {
    uitjes: getSaveSet(SET_DONE), eieren: getSaveSet(SET_EGGS), vondsten,
    gezien: loadSeen(seenStore), dag: calendarDay(world),
    uur: Number.isFinite(world && world.clock) ? ((world.clock % 24) + 24) % 24 : 12, routes,
  };
}

// The overview the Te-doen header shows: totals, the 80% hint and the per-village rows below.
export function paspoortOverzicht(world) {
  if (!world) return { dorpen: [], klaar: 0, totaal: 0, pct: 0, onderdelenKlaar: 0, onderdelenTotaal: 0, eierballen: { klaar: 0, totaal: 0 }, vondsten: { klaar: 0, totaal: 0 }, bijna: [], hint: [] };
  const data = ommelandData(world);
  const p = paspoort(data);
  return { ...p, hint: hint80(p), dorpen: p.dorpen.map((d) => ({ ...d, trein: treinPlan(d.dorp, data.routes, { dag: data.dag, uur: data.uur }) })) };
}

function ommelandPaspoortItems(world) {
  const data = ommelandData(world);
  const p = paspoort(data);
  const stations = new Map(getStationsForRender().map((st) => [st.name, st]));
  const rows = p.dorpen.map((d) => {
    const st = stations.get(d.dorp);
    const trein = treinPlan(d.dorp, data.routes, { dag: data.dag, uur: data.uur });
    const rows2 = d.onderdelen.map((o) => [o.label, o.klaar ? `${o.tekst} · klaar` : o.tekst]);
    if (trein.volgende) rows2.push(['Volgende trein', `${trein.volgende.vertrekTekst} · ${trein.volgende.lijn}`]);
    rows2.push(['Voortgang', `${d.klaar} van ${d.totaal} onderdelen`]);
    return {
      key: 'om:dorp:' + d.dorp, group: 'ommeland', icon: 'station', title: d.dorp,
      status: d.klaar >= d.totaal ? 'klaar' : '', medal: null,
      meta: 'Uitje, eierbal, vondst en evenement · met de trein',
      record: `${d.klaar} van ${d.totaal} · ${d.pct}%`, progress: { klaar: d.klaar, totaal: d.totaal, pct: d.pct },
      x: st ? st.x : undefined, y: st ? st.y : undefined,
      goal: st ? { kind: 'place', name: d.dorp, sub: 'Met de trein naar het dorp', x: st.x, y: st.y } : null,
      trein,
      detail: { kicker: `Ommeland · ${d.streekNaam}`, text: `${d.dorp}: het uitje, de eierbal, de vondst en het evenement van dit dorp. Neem de trein vanaf het station.`, rows: rows2 },
    };
  });
  return rows;
}

function ommelandItems(world) {

  const total = Object.keys(VILLAGES).length;
  const done = uniqueCount(SET_DONE), eggs = uniqueCount(SET_EGGS);
  const city = getStationsForRender().filter((s) => !VILLAGES[s.name]);
  const st = city.length ? nearest(city, hoofdspeler(world)) : null;
  const names = Object.keys(VILLAGES);
  const ends = uniqueCount('wereldeinden');
  const beppe = beppeTodoItem(world);
  const uitkijk = uitkijkItem(world);
  const feest = evenementItem(world);
  return [
    ...ommelandPaspoortItems(world),
    ...(beppe ? [beppe] : []),
    ...(feest ? [feest] : []),
    ...(uitkijk ? [uitkijk] : []),
    { key: 'om:einde', group: 'ommeland', icon: 'landmark', title: 'Einde van de wereld', status: ends >= WORLD_END_TOTAL ? 'klaar' : '',
      meta: 'Waar het Ommeland ophoudt · zoek ze zelf', medal: null, record: `${ends} van ${WORLD_END_TOTAL} gevonden`, goal: null,
      detail: { kicker: 'Ommeland · verkennen', text: 'Ergens houden de wegen van het Ommeland op. Waar, dat zeggen we niet.', rows: [] } },
  ];
}

// #844: een uitkijkpunt dat je nog niet gebruikte, als echte Te-doen-rij met een place-doel.
// De punten komen van de kaart (verkenpunten.js zet ze in map.meta.uitkijkpunten zodra de kits
// geladen zijn); zonder wereld of zonder punten is er geen rij en dus geen leugen.
function uitkijkItem(world) {
  const points = (world && world.map && world.map.meta && world.map.meta.uitkijkpunten) || null;
  if (!points || !points.length) return null;
  const p = hoofdspeler(world);
  const open = points.filter((q) => Number.isFinite(q.x) && Number.isFinite(q.y) && !isViewpointUsed(q));
  // #990: liefst het dichtstbijzijnde punt van een streek die je nog niet kent (een nieuwe streek ontdekken)
  const volgende = nextViewpoint(points, p, { isKnown: isAreaKnown, isUsed: isViewpointUsed });
  if (!volgende) return null;
  const near = { q: volgende.point, d: volgende.d };
  let stand = null;
  try { stand = getStrekenStand(world); } catch (e) { stand = null; }
  const rij = ontdekRij(stand, volgende);
  const gebruikt = points.length - open.length;
  return {
    key: 'om:uitkijk', group: 'ommeland', icon: 'uitkijkpunt', title: rij.title, status: '',
    meta: rij.meta,
    medal: null, record: `${rij.record} · ${gebruikt} van ${points.length} uitkijkpunten gebruikt`,
    x: near.q.x, y: near.q.y, pin: volgende.nieuw,
    goal: { kind: 'place', id: near.q.id || 'uitkijkpunt', name: near.q.naam || 'Uitkijkpunt', x: near.q.x, y: near.q.y },
    detail: {
      kicker: 'Ommeland · verkennen',
      text: 'Loop naar een uitkijkpunt en druk {E}. Je ziet de streek van boven en die plek komt op je kaart; elk punt telt mee voor de stempel van zijn streek.',
      rows: [['Dichtstbijzijnde punt', near.q.naam || 'Uitkijkpunt'], ['Nog te doen', `${open.length} van ${points.length}`]],
    },
  };
}

// #844: het evenement van vandaag (of het eerstvolgende dat loopt) als echte Te-doen-rij.
// Op een dag zonder evenement is er geen rij: geen verzonnen uitje.
function evenementItem(world) {
  let dag = null;
  try { dag = calendarDay(world); } catch (e) { return null; }
  let lijst = [];
  try { lijst = agendaOn(dag) || []; } catch (e) { return null; }
  if (!lijst.length) return null;
  const uur = Number.isFinite(world.clock) ? ((world.clock % 24) + 24) % 24 : 12;
  // het eerste evenement dat nu loopt of nog moet beginnen: een afgelopen markt is geen Te doen meer
  const ev = lijst.find((e) => isActive(e, dag, uur) || uur < e.hours[0]);
  if (!ev) return null;
  let c = null;
  try { c = centreOf(ev); } catch (e) { return null; }
  if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
  const loopt = isActive(ev, dag, uur);
  const tijd = `${String(ev.hours[0]).padStart(2, '0')}:00`;
  return {
    key: 'om:evenement', group: 'ommeland', icon: 'landmark', title: ev.naam || 'Evenement in Grunn', status: loopt ? 'nu' : '',
    meta: loopt ? `Nu aan de gang · ${ev.plaats || 'in de provincie'}` : `Vandaag vanaf ${tijd} · ${ev.plaats || 'in de provincie'}`,
    medal: null, record: ev.plaats || '',
    x: c.x, y: c.y,
    // het tijdstreepje in Te doen (#980): hoeveel uur het evenement nog loopt, of vanaf wanneer het begint
    tijd: { loopt, over: Math.max(0, ev.hours[1] - uur), totaal: Math.max(0, ev.hours[1] - ev.hours[0]), van: tijd },
    goal: { kind: 'place', id: 'evenement:' + ev.id, name: ev.naam || 'Evenement', x: c.x, y: c.y },
    detail: {
      kicker: 'Ommeland · vandaag',
      text: `Vandaag in Grunn: ${ev.naam}. ${loopt ? 'Het is al begonnen.' : `Het begint om ${tijd}.`} De weg erheen staat op de kaart.`,
      rows: [['Waar', ev.plaats || 'in de provincie'], ['Hoe laat', loopt ? 'nu' : `vanaf ${tijd}`]],
    },
  };
}

// #844 (derde kandidaat): de dierenboek-rij. Er waren al vijftien dieren met een eigen
// ontdekking en een prestatie, maar in Te doen stond niets erover. Deze rij telt de stand en
// zegt waar je moet kijken: de stad of de wei. Geen doel-coordinaat, want een dier wandelt.
function dierenboekItem() {
  if (!DIEREN.length) return null;
  const gezien = getSaveSet(SET_DIEREN);
  const n = gezien.size;
  if (n >= DIEREN_TOTAL) return null;
  const eerste = DIEREN.find((d) => !gezien.has(d.id));
  // `biotoop` zegt waar het dier hoort (weide, stad, water); dat is preciezer dan de soort.
  const bio = (eerste && eerste.biotoop) || [];
  const waar = bio.includes('weide') || bio.includes('water') ? 'buiten de stad, in de wei en langs het water' : 'in de stad en op de erven';
  return {
    key: 'col:dieren', group: 'verzamelen', icon: 'landmark', title: 'Dierenboek', status: '',
    meta: `${n} van ${DIEREN_TOTAL} gezien · ${waar}`, medal: null, record: `${n} van ${DIEREN_TOTAL}`,
    goal: null,
    detail: {
      kicker: 'Verzamelen · dieren',
      text: 'Telkens als je een dier voor het eerst ziet, schrijft het spel het in je dierenboek. Je hoeft er niets voor te doen behalve rondkijken: het telt bij de eerste blik.',
      rows: [['Stand', `${n} van ${DIEREN_TOTAL}`], ['Waar', waar]],
    },
  };
}

function collectItems(world) {
  const eggs = getSaveSet('eierballen').size, secrets = getSaveSet('geheimen').size;
  // #820: het herkenningspunten-album per speler: totale stand, per soort en de route naar het
  // dichtstbijzijnde punt dat nog niet gezien is.
  const p = hoofdspeler(world);
  const gezien = (id) => hasUnique('herkenningspunten', id);
  const stand = albumStand(HERKENNINGSPUNTEN, gezien);
  const open = dichtstbijzijndeOpen(HERKENNINGSPUNTEN, gezien, p.x, p.y);
  const soortRows = stand.perSoort
    .filter((r) => r.soort !== 'overig')
    .map((r) => [r.meervoud.charAt(0).toUpperCase() + r.meervoud.slice(1), `${r.gezien} van ${r.totaal}`]);
  const parts = onderdelenAlbum();
  const partSpots = getOnderdeelSpotsForRender();
  const partNear = partSpots.length ? partSpots.map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0] : null;
  const duik = duikAlbum();
  const duikSpots = getWrakduikSpotsForRender().filter((q) => !q.gedoken);
  const duikNear = duikSpots.length ? duikSpots.map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0] : null;
  const uitdaging = getStreekuitdagingSpotsForRender()[0] || null;
  const hogeRec = getChallengeRecord('hogelandrit'); // bewaard zonder stand (streekuitdaginglive.js)
  const dieren = dierenboekItem();
  return [
    ...(dieren ? [dieren] : []),
    { key: 'col:eieren', group: 'verzamelen', icon: 'eierbalTip', title: 'Eierballen zoeken', status: eggs >= EIERBAL_TOTAL ? 'klaar' : '',
      meta: 'Verstopt bij de bezienswaardigheden', medal: null, record: `${eggs} van ${EIERBAL_TOTAL} gevonden`, goal: null,
      detail: { kicker: 'Verzamelen', text: 'Overal in Grunn ligt een eierbal verstopt. Een tip nodig? De wandkaart thuis weet er een paar.', rows: [] } },
    { key: 'col:geheim', group: 'verzamelen', icon: 'landmark', title: 'Geheimpjes', status: secrets >= SECRETS_TOTAL ? 'klaar' : '',
      meta: 'Ergens in Grunn · we verklappen niks', medal: null, record: `${secrets} van ${SECRETS_TOTAL} gevonden`, goal: null,
      detail: { kicker: 'Verzamelen', text: 'Kleine dingen die je alleen vindt als je goed kijkt. Of als je op de verkeerde plek staat op het verkeerde moment.', rows: [] } },
    { key: 'col:onderdelen', group: 'verzamelen', icon: 'onderdeel', title: 'Onderdelen voor de Knutselwagen', status: parts.compleet ? 'klaar' : '',
      meta: 'Vijf onderdelen in de provincie · daarna bouwen bij de garage', medal: null, record: `${parts.gevonden} van ${parts.totaal} gevonden`,
      x: partNear ? partNear.q.x : undefined, y: partNear ? partNear.q.y : undefined,
      goal: partNear ? { kind: 'place', name: partNear.q.naam, sub: partNear.q.plek, x: partNear.q.x, y: partNear.q.y } : null,
      detail: { kicker: 'Verzamelen · de provincie', text: 'Vijf onderdelen liggen bij bestaande plekken in de provincie. Bij de garage laat je met alle vijf de Knutselwagen bouwen.', rows: partNear ? [['Dichtstbijzijnde', `${partNear.q.naam} · ${Math.round(partNear.d)} m`], ['Stand', `${parts.gevonden}/${parts.totaal}`]] : [['Stand', 'Compleet: ga naar de garage']] } },
    { key: 'col:wrakduiken', group: 'verzamelen', icon: 'wrakduik', title: 'Wrakduiken', status: duik.klaar ? 'klaar' : '',
      meta: 'Drie wrakken in de Wadden en het Lauwersmeer', medal: null, record: `${duik.gevonden} van ${duik.totaal} gedoken`,
      x: duikNear ? duikNear.q.x : undefined, y: duikNear ? duikNear.q.y : undefined,
      goal: duikNear ? { kind: 'place', name: duikNear.q.naam, sub: duikNear.q.water, x: duikNear.q.x, y: duikNear.q.y } : null,
      detail: { kicker: 'Verzamelen · de kust', text: 'Vaar of loop naar een wrak en druk {E} om te duiken. Elke plek heeft één vondst; de wereld en de wrakken zijn voor iedereen gelijk.', rows: duikNear ? [['Dichtstbijzijnde', `${duikNear.q.naam} · ${Math.round(duikNear.d)} m`], ['Stand', `${duik.gevonden}/${duik.totaal}`]] : [['Stand', 'Alle drie gedoken']] } },
    { key: 'col:hogelandrit', group: 'ommeland', icon: 'streekuitdaging', title: 'De Hogelandrit', status: '',
      // audit menu-meta 09-12: de rit bewaart zijn record (streekuitdaginglive.js); de rij toonde altijd niets
      meta: 'Streekuitdaging · met een voertuig vanaf Warffum', medal: hogeRec ? hogeRec.medal : 0, record: hogeRec && hogeRec.best != null ? `Record ${formatMissionTime(hogeRec.best)}${aangepastTag(hogeRec)}` : 'Nog niet gereden',
      x: uitdaging ? uitdaging.x : undefined, y: uitdaging ? uitdaging.y : undefined,
      goal: uitdaging ? { kind: 'place', name: 'De Hogelandrit', sub: 'Warffum', x: uitdaging.x, y: uitdaging.y } : null,
      detail: { kicker: 'Streekuitdaging · Hogeland', text: 'Rij met een voertuig naar Warffum (Pastorieweg) en druk {E}. Via Usquert naar Uithuizen, met de klok en een medaille.', rows: [['Start', 'Warffum, Pastorieweg'], ['Route', 'Usquert → Uithuizen']] } },
    { key: 'col:herkenningspunten', group: 'verzamelen', icon: 'landmark', title: 'Herkenningspunten',
      status: stand.gezien >= HERKENNINGSPUNTEN_TOTAAL ? 'klaar' : '',
      meta: 'Kerken, molens en borgen in de provincie · kom binnen 70 meter', medal: null,
      record: `${stand.gezien} van ${HERKENNINGSPUNTEN_TOTAAL} gezien`,
      x: open ? open.x : undefined, y: open ? open.y : undefined,
      goal: open ? { kind: 'place', name: open.naam, sub: 'Herkenningspunt', x: open.x, y: open.y } : null,
      where: open ? open.naam : '',
      detail: { kicker: 'Verzamelen · de provincie',
        text: 'Rijd of loop langs een kerk, molen, borg of ander herkenningspunt: binnen zeventig meter komt hij eenmalig in je album. De teller is per speler.',
        rows: open ? [['Dichtstbijzijnde open punt', `${open.naam} · ${Math.round(open.afstand)} m`], ...soortRows] : [['Alles gezien', 'De provincie is compleet'], ...soortRows] } },
  ];
}

// The snackwagen upgrades (pg_foodtruck.js), bought from Te doen.
function fjordUpgradeItems(world) {
  const pa = world.postgameActions;
  if (!isPostgameOpen() || !pa || !pa.upgrades) return [];
  const fj = CHALLENGES.find((d) => d.id === 'fjord');
  return pa.upgrades().map((u) => ({
    key: 'fu:' + u.id, group: 'nahetverhaal', icon: 'pg-' + (fj ? fj.icon : 'fjord'), title: `snackwagen: ${u.name}`, status: u.owned ? 'klaar' : '',
    meta: u.blurb, medal: null, record: u.owned ? 'Gekocht' : euro(u.price), goal: null, upgrade: u.id,
    detail: { kicker: 'snackwagen · opknappen', text: u.blurb, rows: [['Prijs', euro(u.price)]] },
  }));
}

// Buys upgrade `id`; returns the message for the player.
export function buyFjordUpgrade(world, id) {
  const pa = world.postgameActions;
  const u = pa && pa.upgrades ? pa.upgrades().find((x) => x.id === id) : null;
  return u ? u.buy() : 'Niet te koop';
}

// #675: het laatste bord na het verhaal. Eén rij per grote verzameling; de aantallen komen uit de
// systemen die ze al bijhouden (missies, buurten, het visboek, de eierballen).
function prestigeItem() {
  const missies = getMissionList();
  const goud = missies.filter((m) => ((getMissionRecord(m.index) || {}).medal || 0) === 3).length;
  const stats = getLifetimeStats();
  const boek = getBoek();
  const vissen = SOORT_IDS.filter((id) => boek && boek.soorten && boek.soorten[id]).length;
  const stand = prestigeStand({
    missiesGoud: goud, missiesTotaal: missies.length,
    buurten: stats.wijken, buurtenTotaal: WIJKEN_TOTAL, // #1460: dezelfde bron als de prestatie en de teller
    vissen, vissenTotaal: SOORT_IDS.length,
    eierballen: getSaveSet('eierballen').size, eierballenTotaal: EIERBAL_TOTAL,
  });
  return {
    key: 'pg:prestige', group: 'nahetverhaal', icon: 'missionIdle', title: stand.naam,
    meta: 'Het laatste bord · ' + `${stand.gedaan} van ${stand.totaal}`, medal: stand.klaar ? 3 : null, record: `${stand.gedaan} van ${stand.totaal}`,
    detail: { kicker: 'Na het verhaal · alles van Grunn', text: stand.uitleg, rows: stand.rijen.map((r) => [r.naam, r.tekst]) },
  };
}

function postgameItems(world) {
  const open = isPostgameOpen();
  const offers = open && world.postgameActions ? world.postgameActions.offers() : [];
  return [...CHALLENGES.map((d) => {
    const o = offers.find((q) => q.id === d.id);
    const rec = getChallengeRecord(d.id);
    return {
      key: 'pg:' + d.id, group: 'nahetverhaal', icon: 'pg-' + d.icon, title: d.name, status: open ? '' : 'slot',
      meta: open ? d.blurb : 'Na het verhaal', medal: open ? (rec ? rec.medal : 0) : null,
      record: open && rec && rec.best != null ? `Record ${rec.best}` : '', x: o ? o.x : undefined, y: o ? o.y : undefined,
      goal: o ? { kind: 'challenge', id: d.id, name: d.name, sub: o.where, x: o.x, y: o.y } : null,
      detail: { kicker: open ? 'Na het verhaal · Jelle wil revanche' : 'Op slot', text: open ? d.blurb : 'Gaat open als het verhaal uit is.', rows: o ? [['Waar', o.where]] : [] },
    };
  }), ...(open ? [prestigeItem()] : []), ...fjordUpgradeItems(world)];
}

// Audit speelbaarheid 23-11: een spaardoel zodra de boerderij open is (spaardoel.js): het goedkoopste stuk uit de machinecatalogus
// dat je nog niet hebt en nog niet kunt betalen. Geen nieuwe economie: kopen gaat via de bestaande boerderijwinkel.
function spaardoelItems(world) {
  let bd = null;
  try { bd = getBoerderij(); } catch (e) { return []; }
  // S12 (#1482): ook de volgende snackbar van Kroketkoning, zodat er na de boerderij nog iets te sparen is
  let extra = [];
  try { const s = snackSpaardoel(); if (s) extra = [s]; } catch (e) { extra = []; }
  try { const p = storyGateProgress(); extra = extra.concat(akteDoelen({ akte: (p && p.partNow) || null, vehicles: VEHICLE_STOCK, eigen: getOwnedEntries().map((o) => o.key) })); } catch (e) { extra = extra || []; }
  try { extra = extra.concat(thuisDoelen({ meubels: furnitureCatalog(), eigen: furnitureOwned().map((f) => f.id) })); } catch (e) { extra = extra || []; }
  try { extra = extra.concat(safehuisDoelHook.haal()); } catch (e) { extra = extra || []; }
  const d = kiesSpaardoel({ geld: world.money, eigen: eigenTypen(bd), open: revealOpen(WORLD.land), extra });
  if (!d) return [];
  const snack = d.id === 'snackbar', voertuig = d.id.startsWith('voertuig:'), thuis = d.id.startsWith('meubel:') || d.id.startsWith('safehuis:');
  return [{
    key: 'sp:' + d.id, group: 'loopbanen', icon: 'landmark', title: `Sparen voor: ${d.naam}`, status: '', medal: null,
    meta: `${euro(d.prijs)} · nog ${euro(d.nog)}`, record: `${d.pct}%`, goal: null,
    // menu-meta 0.70: geen doodlopende rij; de machine koop je onder Land en bedrijf, een snackbar aan de toonbank (geen scherm)
    goto: snack || voertuig || thuis ? null : { tab: 'boerderij', label: 'Naar Land en bedrijf' },
    detail: { kicker: snack ? 'Spaardoel · Kroketkoning' : thuis ? (d.id.startsWith('safehuis:') ? 'Spaardoel · safehouse' : 'Spaardoel · thuis') : voertuig ? 'Spaardoel · voertuig' : 'Spaardoel · boerderij', text: d.waar, rows: [['Prijs', euro(d.prijs)], ['Nog nodig', euro(d.nog)]] },
  }];
}

// Golf 3 (p29): de verzameling aandenkens van de scènestappen als één rij (voorwerp, foto, recept, contact); alleen als er al iets in zit.
function verzamelingItems() {
  let z; let zij; try { z = verzameling((v) => storyFlag(v)); zij = zijVerzameling((v) => storyFlag(v)); } catch (e) { return []; }
  const n = z.n + zij.n; const totaal = z.totaal + zij.totaal;
  if (!n) return [];
  // zijverhalen: genummerd, een lege plek toont alleen het nummer (#1621, G4)
  const zijRows = zij.plekken.map((p) => (p.vol ? [`Zijverhaal ${p.nr} (${ZIJ_SOORTEN[p.soort]})`, p.naam] : [`Zijverhaal ${p.nr}`, 'Nog niet gevonden']));
  return [{
    key: 'verzameling', group: 'loopbanen', icon: 'landmark', title: `Verzameling: ${n} van ${totaal}`, status: '', medal: null,
    meta: [...z.items, ...zij.plekken.filter((p) => p.vol)].slice(-2).map((i) => i.naam).join(' \u00b7 '), record: `${Math.floor((n / totaal) * 100)}%`, goal: null, goto: null,
    detail: { kicker: 'Verzameling', text: 'Elke plek in het verhaal laat iets achter, en elk zijverhaal een ding. Dit heb je tot nu toe.', rows: [...z.items.map((i) => [SOORTEN[i.soort], i.naam]), ...zijRows] },
  }];
}

// Audit bezit 0.70: "Koop je eerste perceel" zodra de tak Land open is, tot het eerste perceel gekocht is (bezitlive.js).
function eerstePerceelItems() { try { return eerstePerceelTodo(); } catch (e) { return []; } }

// De akker in Te doen: alleen als je er een hebt (todoakker.js); de boerderij is per speler (#429).
function akkerItems() {
  // alleen de contractregels: oogstklaar en volle schuur maakt boerderijwereld.todoRegels al (S2, #1476), met de afnemer als doel
  try { return akkerTodoItems(getBoerderij()).filter((it) => it.key.startsWith('akker:contract:')); } catch (e) { return []; }
}

// #1110: de voetbalcarrière als eigen rij (club, stand, volgende wedstrijd, doel op het park); de Euroborg is de spelerspoort van de wedstrijd.
function voetbalItems(acts) {
  try {
    const poort = acts.find((a) => a.layer === 'voetbal' && a.id === 'voetbal');
    const r = voetbalTodoRij(getVoetbalCarriere(), getVoetbalClub, poort ? { x: poort.x, y: poort.y } : null);
    return r ? [r] : [];
  } catch (e) { return []; }
}

// The current story step when it is an activity (a mission step is in the missions).
function storyStepItem(world) {
  const g = world.storyGuide;
  const step = g && STEP_BY_ID.get(g.step);
  if (!step || step.kind !== 'activity') return null;
  return {
    key: 'st:' + step.id, group: 'verhaal', icon: 'missionIdle', title: step.title, meta: 'Verhaal · nu', status: 'nu',
    medal: null, record: '', x: g.x, y: g.y, goal: 'story',
    detail: { kicker: 'Verhaal · nu', text: step.lead ? step.lead[1] : '', rows: [] },
  };
}

// Kan-stappen (G12, #1460): story steps the story went on without (storyarc_nieuw.js ELECTIVE_STEP_IDS). Choosing one makes it the story step
// for now; once it is done, or with 'Terug naar het verhaal', the story goes on where it was. A picked one is the 'nu' item above.
function electiveItems() {
  let open = [];
  try { open = getOpenElectives(); } catch (e) { return []; }
  const out = open.filter((o) => !o.picked).map((o) => ({
    key: 'kan:' + o.id, group: 'verhaal', icon: 'missionIdle', title: kanTitel(o.title), meta: 'Verhaal · kan', status: '',
    medal: null, record: '', x: o.x, y: o.y, goal: { kind: 'elective', id: o.id, name: o.title },
    detail: { kicker: 'Verhaal · kan', text: o.lead, rows: [['Hoeft niet', 'Het verhaal gaat ook zonder door'], ...(o.to ? [['Waar', o.to]] : [])] },
  }));
  const main = getElectivePick() ? storyMainTitle() : '';
  if (main) out.push({ key: 'kan:terug', group: 'verhaal', icon: 'missionIdle', title: main, meta: 'Verhaal · terug', status: '', medal: null, record: '', x: null, y: null,
    goal: { kind: 'storyMain', id: 'terug', name: main }, detail: { kicker: 'Verhaal · terug', text: 'Terug naar het verhaal, zonder deze stap.', rows: [] } });
  return out;
}

let worldRef = null;

// #813: de selectie staat puur in todobegin.js; hier alleen de bestaande
// catalogus die de UI vult.
export function getTodoItems(world) {
  worldRef = world;
  const p = hoofdspeler(world);
  const acts = activityMapIcons(world);
  const basis = [...missionItems(world), ...minigameItems(world, acts), ...jobItems(), ...ommelandItems(world), ...collectItems(world), ...postgameItems(world), ...spaardoelItems(world), ...verzamelingItems(), ...eerstePerceelItems(), ...boerderijTodo(world), ...akkerItems(), ...voetbalItems(acts)];   // boerderijTodo: de akker (oogstklaar, schuur vol), #1476
  // #985: een onbekende streek lekt niet via Te doen (de kaart verbergt hem ook, #825)
  const items = hideUnknownAreas([...basis, ...loopbaanItems(world, basis, acts)], isAreaHidden);
  items.push(...electiveItems());
  const st = storyStepItem(world);
  if (st) items.unshift(st);
  const goal = getGoal();
  for (const it of items) {
    it.dist = Number.isFinite(it.x) ? Math.hypot(it.x - p.x, it.y - p.y) : null;
    it.isGoal = !!(goal && it.goal && typeof it.goal === 'object' && goal.kind === it.goal.kind && goal.id === it.goal.id && (goal.kind !== 'place' || goal.name === it.goal.name));
  }
  return items;
}

// --- choosing --------------------------------------------------------------------------

// Makes an item the goal; `after` runs once it is set (not when the player
// backs out of the play-ahead question). Returns false when nothing happened.
export function chooseTodo(world, it, after = null) {
  if (!it || !it.goal) return false;
  if (it.goal === 'story') {
    clearGoal({ quiet: true });
    world.addMessage(`Route naar het verhaal: ${it.title}`, 3, { kind: 'missie', key: 'goal' });
    if (after) after();
    return true;
  }
  if (it.goal.kind === 'mission') return playMission(world, it.goal.id, after);
  if (it.goal.kind === 'elective' || it.goal.kind === 'storyMain') {
    const ok = it.goal.kind === 'elective' ? pickElective(it.goal.id) : clearElectivePick();
    if (!ok) { world.addMessage(it.goal.kind === 'elective' ? 'Maak eerst je missie af' : 'Je bent al bij het verhaal', 3); return false; }
    clearGoal({ quiet: true });
    world.addMessage(`Route naar het verhaal: ${it.goal.name}`, 3, { kind: 'missie', key: 'goal' });
    if (after) after();
    return true;
  }
  setGoal(it.goal);
  if (after) after();
  return true;
}

// Picks mission i (menu, phone): the current story mission is just the story,
// a later story mission asks first, a passed one is a klus.
export function playMission(world, i, after = null) {
  const list = getMissionList();
  const m = list[i];
  if (!m) return false;
  // Samen spelen (#1565): ook een gast kiest zijn opdracht via de telefoon of het menu, precies zoals wie het spel opende: dat zet alleen het doel
  // en de route (hier begint niets). Beginnen doet hij bij het startpunt met E (coopglue.js missieGastE); daar zegt de melding het erbij.
  const gastNa = missieMagVanuitMenu(world) ? null : () => world.addMessage(MISSIE_VIA_STARTPUNT, 4);
  if (isMissionActive()) {
    world.addMessage(activeMissionIndex() === i ? 'Deze missie loopt al' : 'Maak eerst je huidige missie af', 3);
    return false;
  }
  const sw = samenWaarschuwing(world, 'missie', null, m.samen); // samen spelen: een route naar een opdracht die nog niet (helemaal) samen werkt meldt dat; de route wordt wel gezet
  if (sw) world.addMessage(sw.tekst, 3);
  const cur = getStorySteps().find((s) => s.current && s.mission === i);
  if (cur) {
    clearGoal({ quiet: true });
    world.addMessage(`Route naar ${m.label}`, 3, { kind: 'missie', key: 'goal' });
    if (after) after();
    if (gastNa) gastNa();
    return true;
  }
  const go = () => {
    trackMission(world, i);
    world.addMessage(m.done ? `Klus: ${m.label} (${'€' + m.klusloon})` : `Doel: ${m.label}`, 3, { kind: 'missie', key: 'goal' });
    if (after) after();
    if (gastNa) gastNa();
  };
  const ahead = storyMissionAhead(i);
  if (ahead) confirmPlayAhead(world, ahead, go);
  else go();
  return true;
}

// --- "H9 nu al spelen?" ------------------------------------------------------------------

let dlg = null;

export function isPlayAheadOpen() {
  return !!(dlg && !dlg.el.hidden);
}

function buildDialog() {
  const el = document.createElement('div');
  el.id = 'gde-ahead';
  el.hidden = true;
  el.innerHTML = `<div class="ga-box" role="dialog" aria-modal="true" aria-labelledby="ga-title">
    <b id="ga-title"></b><p class="ga-text"></p><p class="ga-now"></p>
    <div class="ga-btns"><button type="button" class="ga-primary" data-ga="back">Terug naar het verhaal</button><button type="button" class="ga-secondary" data-ga="go"></button></div></div>`;
  document.body.appendChild(el);
  const d = { el, onGo: null, world: null };
  el.addEventListener('mousedown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ga]');
    if (b) closeDialog(b.dataset.ga === 'go');
  });
  window.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const btns = [...el.querySelectorAll('button')];
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'Escape' || e.key === 'Backspace') closeDialog(false);
    else if (e.key === 'Enter' || e.key === ' ') closeDialog(i === 1);
    else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key) && btns.length) {
      const step = (e.key === 'Tab' && e.shiftKey) || e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
      btns[i < 0 ? (step < 0 ? btns.length - 1 : 0) : (i + step + btns.length) % btns.length].focus();
    }
  }, true);
  return d;
}

function closeDialog(go) {
  const d = dlg;
  d.el.hidden = true;
  if (d.world) {
    houdPauze(d.world, 'afspeelvooruit', false);
    zachtePauze(d.world, 'afspeelvooruit', false);
    if (d.world.input) d.world.input.reset();
  }
  if (d.prevFocus && d.prevFocus.isConnected) d.prevFocus.focus({ preventScroll: true });
  const fn = d.onGo;
  d.onGo = null;
  if (go && fn) fn();
}

function confirmPlayAhead(world, ahead, onGo) {
  if (!dlg) dlg = buildDialog();
  const el = dlg.el;
  el.querySelector('#ga-title').textContent = 'Deze missie nu al spelen?';
  el.querySelector('.ga-text').textContent = `${ahead.title} ligt verder in het verhaal. Speel je hem nu, dan loopt het verhaal door elkaar: je krijgt dingen te horen die nog niet gebeurd zijn.`;
  el.querySelector('.ga-now').textContent = `Je verhaal staat op ${ahead.now.title}.`;
  el.querySelector('[data-ga="go"]').textContent = 'Toch deze missie spelen';
  dlg.onGo = onGo;
  dlg.world = world;
  dlg.prevFocus = document.activeElement;
  houdPauze(world, 'afspeelvooruit', true);   // #1606: een houder in plaats van de vorige stand
  zachtePauze(world, 'afspeelvooruit', true); // met meer spelers loopt de wereld door (#452)
  if (document.pointerLockElement) document.exitPointerLock();
  el.hidden = false;
  el.querySelector('[data-ga="back"]').focus({ preventScroll: true });
}

