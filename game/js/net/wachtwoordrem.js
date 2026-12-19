// Rem op het raden van het wachtwoord van een sessie (#1602, veiligheid 13): na MAX_FOUT foute pogingen binnen VENSTER seconden
// weigert de host BLOKKADE seconden lang elk wachtwoord, ook het goede. Eén rem per sessie (de hub), niet per verbinding: een
// aanvaller die steeds een nieuwe verbinding opent, deelt zo dezelfde teller. Puur; de klok komt van buiten (seconden).

export const REM = { maxFout: 5, venster: 60, blokkade: 30 };
// Joinpoort (net/joingate.js): zonder IP-adres is er geen bron, dus één rem per sessie die bij elke volgende blokkade verdubbelt (tot een uur).

export function maakRem(nu = () => Date.now() / 1000, opties = {}) {
  const o = { ...REM, ...opties };
  let fouten = [];
  let tot = -Infinity;
  let duur = o.blokkade; // met opties.verdubbel groeit dit bij elke blokkade (max opties.maxBlokkade)
  return {
    /** Mag er nu een wachtwoord geprobeerd worden? */
    vrij() { return nu() >= tot; },
    /** Een fout wachtwoord; geeft terug of de rem er nu op staat. */
    fout() {
      const t = nu();
      fouten = fouten.filter((x) => t - x < o.venster);
      fouten.push(t);
      if (fouten.length >= o.maxFout) { tot = t + duur; fouten = []; if (o.verdubbel) duur = Math.min(duur * 2, o.maxBlokkade || 3600); }
      return t < tot;
    },
    /** Een goed wachtwoord (buiten een blokkade) zet de teller terug. */
    goed() { fouten = []; duur = o.blokkade; },
    /** Seconden tot de blokkade voorbij is (0 als er geen is). */
    wacht() { return Math.max(0, Math.ceil(tot - nu())); },
  };
}

/** Vergelijk twee teksten zonder af te breken bij het eerste verschil (geen tijdsverschil dat iets verklapt). */
export function wachtwoordGelijk(a, b) {
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

// ---------------------------------------------------------------- rem per aanvrager (AI-review 19-12)
// Eén rem voor de hele sessie liet een vreemde de sessie op slot zetten: vijf foute pogingen, en elke gast (ook de goede) wachtte de blokkade af.
// Daarom heeft elke aanvrager een eigen rem: een anonieme id (de eenmalige publieke sleutel van het joinverzoek, of het id van de verbinding;
// nooit een IP-adres, constitution 10). Wie fout raadt, blokkeert alleen zichzelf, met verdubbelende blokkade. Een gokker kan wel steeds een
// nieuwe id nemen, dus daarnaast een pacing: na `plafond.maxFout` foute pogingen van wie dan ook binnen `plafond.venster` seconden gaat er
// hoogstens één beoordeling per `plafond.tempo` seconden door. Dat is een vertraging en geen slot: een goede gast komt er na een korte
// wachttijd altijd door (hij herhaalt zijn verzoek), en zodra de gokker stopt is de pacing binnen het venster voorbij.
export const AANVRAGER_REM = { plafond: { maxFout: 10, venster: 600, tempo: 10 }, maxAanvragers: 512 };

export function maakAanvragerRem(nu = () => Date.now() / 1000, opties = {}) {
  const pl = { ...AANVRAGER_REM.plafond, ...(opties.plafond || {}) };
  const max = opties.maxAanvragers || AANVRAGER_REM.maxAanvragers;
  const perId = new Map(); // id -> rem; begrensd (de oudste valt weg), een rem zonder blokkade of fouten is niets waard
  let globaal = []; // tijden van foute pogingen van wie dan ook
  let laatsteBeoordeling = -Infinity;
  const remVan = (id, maak) => {
    id = String(id);
    let r = perId.get(id);
    if (!r && maak) {
      if (perId.size >= max) perId.delete(perId.keys().next().value);
      r = maakRem(nu, { verdubbel: true, ...(opties.rem || {}) }); perId.set(id, r);
    }
    return r || null;
  };
  const gepaced = () => { const t = nu(); globaal = globaal.filter((x) => t - x < pl.venster); return globaal.length >= pl.maxFout; };
  return {
    /** Mag deze aanvrager nu een wachtwoord laten beoordelen? Een toelating onder de pacing neemt het beoordelingsplekje in. */
    toelaten(id) {
      const r = remVan(id, false);
      if (r && !r.vrij()) return false; // alleen deze aanvrager is geblokkeerd
      if (gepaced()) { const t = nu(); if (t - laatsteBeoordeling < pl.tempo) return false; laatsteBeoordeling = t; }
      return true;
    },
    fout(id) { globaal.push(nu()); return remVan(id, true).fout(); },
    goed(id) { const r = remVan(id, false); if (r) r.goed(); },
    /** Seconden tot deze aanvrager weer mag (0 als hij vrij is; de pacing telt hier niet mee). */
    wacht(id) { const r = remVan(id, false); return r ? r.wacht() : 0; },
    gepaced,
    aantal: () => perId.size,
  };
}
