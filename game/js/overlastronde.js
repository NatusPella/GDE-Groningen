// De Overlastronde (#1671): één activiteit waar de regel de grap is. Je bent buurtwacht voor een uurtje en loopt een ronde langs vijf wijken
// om overlast te melden die er niet is: een heg die twee centimeter te hoog is, een fiets die iets te dicht bij de muur staat, een kopje dat
// op de stoep is blijven staan. Het meldpunt van elke wijk noteert het strikt volgens het boekje, dat steeds iets absurder wordt. Geen geweld,
// geen echte personen of bedrijven, geen straf: de punten zijn voor wie netjes de regels volgt, en de beloning is klein.
// Puur: een ronde is een object dat de beller bewaart (per speler); de wijkpunten komen uit de kaart (districtat.js), de tijd van de beller.
// Samen spelen (besluit v077: een ronde is van wie hem start, niet van de wereld): ieder start zijn eigen ronde aan zijn eigen telefoon en loopt
// hem lokaal met zijn eigen voortgang en beloning (#429); er is dus geen J of N bij Meedoen nodig, want er wordt niets gedeeld. Niets over
// het net, geen hostrecht. Valt iemand weg, dan stopt alleen zijn eigen ronde.
const MELDINGEN = [
  'Een heg staat twee centimeter boven de norm.', 'Een fiets staat vier centimeter te dicht bij de muur.', 'Op de stoep staat een kopje zonder schoteltje.',
  'Een brievenbus klept met te veel enthousiasme.', 'Een bankje heeft dezelfde kleur als het bankje ernaast.', 'Een regenpijp druppelt zonder vergunning.',
  'Een vlag hangt te vrolijk voor een dinsdag.', 'Een kat zit vaker op de stoep dan het boekje toestaat.', 'Een tegel ligt een halve millimeter hoger dan de buren.',
  'Een gordijn is op een verkeerd moment dicht.', 'Een hond kijkt te lang naar een eend.', 'Een plantenbak staat net niet in het gareel.',
];
const BOEKJE = [
  'Artikel 1: meld wat je ziet, ook als je het niet ziet.', 'Artikel 2: een melding zonder bonnetje is een gerucht.', 'Artikel 3: wie twijfelt, noteert dubbel.',
  'Artikel 4: de wijk heeft altijd een mening, ook als hij slaapt.', 'Artikel 5: alles wat kan, mag, mits gemeld.',
];
export const RONDE = Object.freeze({ punten: 5, tijdS: 900, aankomstM: 22, betaling: 12, bonus: 25, minAfstand: 120, maxAfstand: 1400, wachtS: 6 });

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const fin = Number.isFinite;

// Een ronde langs de dichtstbijzijnde wijken die ver genoeg uit elkaar liggen. punten: [{ name, x, y }], pos: { x, y }, zaad: getal voor de volgorde.
// Geeft null als er te weinig wijken zijn (buiten de stad).
export function maakRonde(punten, pos, zaad = 1, nu = 0) {
  if (!Array.isArray(punten) || !pos || !fin(pos.x) || !fin(pos.y)) return null;
  const kandidaten = punten.filter((p) => p && p.name && fin(p.x) && fin(p.y) && Math.hypot(p.x - pos.x, p.y - pos.y) <= RONDE.maxAfstand)
    .sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y));
  const route = [];
  let hier = { x: pos.x, y: pos.y };
  const gebruikt = new Set();
  for (let ronde = 0; ronde < RONDE.punten; ronde++) {
    let best = null, bd = Infinity;
    for (const p of kandidaten) {
      if (gebruikt.has(p.name)) continue;
      const d = Math.hypot(p.x - hier.x, p.y - hier.y);
      if (d < RONDE.minAfstand && route.length) continue;      // vier wijkpunten op één plein is geen ronde
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) break;
    gebruikt.add(best.name);
    route.push({ wijk: best.name, x: best.x, y: best.y, melding: MELDINGEN[(hash(best.name) + zaad) % MELDINGEN.length], gemeld: false });
    hier = best;
  }
  if (route.length < 3) return null;
  return { route, volgende: 0, begin: nu, tot: nu + RONDE.tijdS, wacht: 0, status: 'bezig', verdiend: 0, boekje: BOEKJE[zaad % BOEKJE.length] };
}

// Eén stap van de ronde. Geeft { gebeurtenis, tekst, bedrag } of null. De speler staat bij de volgende wijk (aankomstM) en wacht even
// (wachtS) terwijl het meldpunt noteert; daarna volgt de volgende. Te laat: de ronde is voorbij met wat je al verdiende.
export function stapRonde(r, pos, dt, nu) {
  if (!r || r.status !== 'bezig' || !pos || !fin(pos.x)) return null;
  if (nu >= r.tot) { r.status = 'te laat'; return { gebeurtenis: 'tijd', tekst: 'De ronde is om. Het meldpunt sluit en noteert wat er is.', bedrag: 0 }; }
  const p = r.route[r.volgende];
  if (!p) return null;
  const d = Math.hypot(p.x - pos.x, p.y - pos.y);
  if (d > RONDE.aankomstM) { r.wacht = 0; return null; }
  r.wacht += Math.max(0, dt || 0);
  if (r.wacht < RONDE.wachtS) return null;
  p.gemeld = true; r.wacht = 0; r.volgende++;
  let bedrag = RONDE.betaling;
  r.verdiend += bedrag;
  if (r.volgende >= r.route.length) {
    r.status = 'klaar';
    const snel = nu - r.begin < RONDE.tijdS * 0.6;
    if (snel) { bedrag += RONDE.bonus; r.verdiend += RONDE.bonus; }
    return { gebeurtenis: 'klaar', tekst: `${p.wijk}: ${p.melding} Ronde klaar. ${r.boekje}${snel ? ' Zo snel, dat staat in het boekje als verdacht. Bonus.' : ''}`, bedrag };
  }
  return { gebeurtenis: 'gemeld', tekst: `${p.wijk}: ${p.melding} Genoteerd.`, bedrag };
}

// Wat staat er nu op het scherm: de volgende wijk met afstand, of de stand.
export function rondeRegel(r, pos, nu = 0) {
  if (!r) return '';
  if (r.status === 'klaar') return `Ronde klaar: €${r.verdiend} verdiend.`;
  if (r.status === 'te laat') return `Ronde voorbij: €${r.verdiend} verdiend.`;
  const p = r.route[r.volgende];
  const d = p && pos ? Math.round(Math.hypot(p.x - pos.x, p.y - pos.y)) : 0;
  const rest = Math.max(0, Math.round(r.tot - nu));
  return `Ronde ${r.volgende + 1} van ${r.route.length}: ${p.wijk}, nog ${d} m. ${rest} s over.`;
}
