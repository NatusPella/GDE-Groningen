// Geldcurve over het verhaal (#1391): pure simulatie met de echte beloningen en kosten van de stappen (storyarc.js), de speelminuten van de
// duurtabel (playtime_model.mjs) en de echte prijzen (shopdata.js, percelen.js, economiesim.mjs). Geen wereld, geen klok.
// Een speler krijgt de beloning van elke missie, betaalt de kosten van een stap en verdient in zijn vrije tijd (het deel `side` van de speeltijd)
// met bijbanen, boerderij en andere bronnen tegen het netto-uurtarief van economiesim.mjs (zonder verhaalmissies). Daarna koopt hij zijn
// verlanglijst in volgorde zodra het geld er is.
import { START_MONEY } from '../../game/js/economy.js';
import { BRONNEN, VERDELING, KOSTEN } from './economiesim.mjs';
import { stepPay } from '../../game/js/story_pay.js';
import { milestoneBonusFor } from '../../game/js/story_pace.js';

// netto per vrij uur: de bronnen zonder verhaalmissies en revanches, gewogen naar de verdeling van economiesim.mjs, minus de kosten per uur
export function sideRatePerHour() {
  let geld = 0, aandeel = 0;
  for (const [id, b] of Object.entries(BRONNEN)) {
    if (id === 'missie' || id === 'postgame') continue;
    const w = VERDELING[id] || 0;
    geld += w * b.perUur * (b.bezetting ?? 1);
    aandeel += w;
  }
  return geld / aandeel; // bruto per uur vrij spelen
}
export const COST_PER_HOUR = Object.values(KOSTEN).reduce((s, k) => s + k.perUur, 0);

// de verlanglijst in de volgorde waarin een speler koopt (prijzen uit de code, `src` zegt waar)
export function wishlist({ VEHICLE_STOCK, PERCELEN }) {
  const v = (id) => VEHICLE_STOCK[id].price;
  const parcels = PERCELEN.filter((p) => p.koop > 0).map((p) => p.koop).sort((a, b) => a - b);
  return [
    { id: 'brommer', naam: 'Brommer', prijs: v('brommer'), src: 'shopdata.js' },
    { id: 'mug', naam: 'Eerste auto (Hunze Mug)', prijs: v('mug'), src: 'shopdata.js' },
    { id: 'trekker', naam: 'Trekker (boerderij en landbouw)', prijs: v('trekker'), src: 'shopdata.js' },
    { id: 'taxi', naam: 'Taxi (vervoerloopbaan)', prijs: v('taxi'), src: 'shopdata.js' },
    { id: 'perceel1', naam: 'Eerste perceel (goedkoopste van De Zonnehoek en omgeving)', prijs: parcels[0], src: 'percelen.js' },
    { id: 'wervelwind', naam: 'Snelle auto (Wervelwind)', prijs: v('wervelwind'), src: 'shopdata.js' },
    { id: 'rondvaart', naam: 'Rondvaartboot', prijs: v('rondvaartboot'), src: 'shopdata.js' },
    { id: 'midibus', naam: 'Midibus (dure bus)', prijs: v('midibus'), src: 'shopdata.js' },
    { id: 'perceel-mid', naam: 'Middelgroot perceel (mediaan van de twaalf vaste)', prijs: parcels[Math.floor(parcels.length / 2)], src: 'percelen.js' },
    { id: 'heli', naam: 'Eigen helikopter (Wiekenwubbo)', prijs: v('wiekenwubbo'), src: 'shopdata.js' },
    { id: 'perceel-top', naam: 'Duurste vaste perceel', prijs: parcels[parcels.length - 1], src: 'percelen.js' },
  ];
}

// profielen: `side` is het deel van de speeltijd dat de speler aan zijn eigen geld werkt
export const PROFILES = [
  { id: 'verhaal', naam: 'Alleen het verhaal (nauwelijks bijbanen)', side: 0.1 },
  { id: 'gemengd', naam: 'Gemengd (zoals economie_sim: 60 procent buiten de missies)', side: 0.6 },
  { id: 'grinder', naam: 'Veel bijbanen en boerderij', side: 0.85 },
];

// steps: STEPS uit storyarc.js; rows: de duurtabel; keuze 'minReward' (worst case) of 'reward'
export function simulateMoney({ steps, rows, profile, wish, rewardKey = 'reward' }) {
  const rate = sideRatePerHour();
  let money = START_MONEY, t = 0; // minuten
  const timeline = [], bought = [], queue = wish.map((w) => ({ ...w }));
  let earnedStory = 0, earnedSide = 0, spentCosts = 0, low = Infinity;
  for (const [si, s] of steps.entries()) {
    const r = rows[s.id];
    if (!r) continue;
    const mins = r.typ; // typisch
    // totale speeltijd van de stap = verhaaltijd; de vrije tijd komt er per stap bij: side / (1 - side) keer de verhaaltijd (alleen als side < 1)
    const free = profile.side >= 1 ? 0 : (mins * profile.side) / (1 - profile.side);
    const cost = s.cost || 0;
    // een missie betaalt zijn beloning, een activiteit zijn STEP_PAY (story_pay.js); een bijbaanstap verdient daarnaast zijn rondes (5,5 minuten per ronde tegen het vrije uurtarief)
    const jobPay = s.goal && s.goal.type === 'sideJob' ? Math.max(1, Math.floor(s.goal.rounds || 1)) * (5.5 / 60) * rate : 0;
    // F3g (0.70): de mijlpaalbonus bij de hoofdstukkaart (story_pace.js MILESTONE_BONUS)
    const pay = (s.kind === 'mission' ? (rewardKey === 'minReward' ? (s.minReward ?? s.reward ?? 0) : (s.reward ?? 0)) : stepPay(s) + jobPay) + milestoneBonusFor(s.id);
    const side = (free / 60) * rate;
    const living = ((mins + free) / 60) * COST_PER_HOUR;
    if (cost) low = Math.min(low, money - cost);
    money = Math.max(0, money + pay + side - cost - Math.min(living, Math.max(0, money + pay + side - cost))); // een speler gaat niet onder nul: wat hij niet heeft, geeft hij niet uit
    earnedStory += Math.round(pay); earnedSide += side; spentCosts += living + cost;
    t += mins + free;
    // koop wat kan, in volgorde (een speler spaart op het eerste ding dat hij wil)
    // een speler houdt geld over voor alle verplichte kosten die nog komen (het werkbewijs van M03) en koopt daarna zijn lijst; sinds de diepte-stappen van 29-11 staan er
    // meer dan drie stappen tussen een aankoop en M03, dus een vaste vooruitblik van drie stappen liet de simulatie de brommer kopen vóór het werkbewijs
    const reserve = steps.slice(si + 1).reduce((t, x) => t + (x.cost && !x.optional ? x.cost : 0), 0);
    // en het verloop tot de eerste verplichte uitgave: wat de speler tussendoor verdient min wat het leven kost (1-12: wie een auto kocht kwam met 57 euro bij het werkbewijs van 150)
    let tussen = 0, reserveVerloop = 0;
    for (const x of steps.slice(si + 1)) {
      const rx = rows[x.id]; if (!rx) continue;
      if (x.cost && !x.optional) { reserveVerloop = Math.max(0, -tussen); break; } // alleen het tekort bovenop de kosten zelf (die zitten al in reserve)
      const fx = profile.side >= 1 ? 0 : (rx.typ * profile.side) / (1 - profile.side);
      const jp = x.goal && x.goal.type === 'sideJob' ? Math.max(1, Math.floor(x.goal.rounds || 1)) * (5.5 / 60) * rate : 0;
      const px = (x.kind === 'mission' ? (rewardKey === 'minReward' ? (x.minReward ?? x.reward ?? 0) : (x.reward ?? 0)) : stepPay(x) + jp) + milestoneBonusFor(x.id);
      tussen += px + (fx / 60) * rate - ((rx.typ + fx) / 60) * COST_PER_HOUR;
    }
    while (queue.length && money - queue[0].prijs >= reserve + reserveVerloop) {
      const w = queue.shift();
      money -= w.prijs;
      bought.push({ id: w.id, naam: w.naam, prijs: w.prijs, uur: Math.round((t / 60) * 10) / 10, stap: s.id });
    }
    timeline.push({ id: s.id, uur: Math.round((t / 60) * 100) / 100, geld: Math.round(money) });
  }
  // wat er na het verhaal nog moet gebeuren voor de rest van de lijst: uren vrij spelen tegen het netto uurtarief
  const netPerHour = rate - COST_PER_HOUR;
  const rest = queue.map((w) => ({ id: w.id, naam: w.naam, prijs: w.prijs, extraUur: Math.max(0, Math.round(((w.prijs + (queue[0] === w ? 0 : 0) - money) / Math.max(1, netPerHour)) * 10) / 10) }));
  return {
    profile: profile.id, uren: Math.round((t / 60) * 10) / 10, eind: Math.round(money), laagste: low === Infinity ? null : Math.round(low),
    verdiendVerhaal: earnedStory, verdiendVrij: Math.round(earnedSide), uitgegeven: Math.round(spentCosts),
    gekocht: bought, nietGekocht: rest, netPerUur: Math.round(netPerHour), timeline,
  };
}
