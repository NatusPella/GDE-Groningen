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
