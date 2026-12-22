// Gastplafond (#1602 punt 11): een gast neemt per tijdvak maar een begrensd bedrag aan beloningen en een begrensd aantal boetes van de gastheer aan.
// Per bericht gold al een plafond (MAX_REWARD); zonder tijdvak kon een aangepaste gastheer toch doorgaan met sturen. Puur, met de klok als invoer.
export const BELONING_VENSTER_MS = 10 * 60 * 1000;
export const BELONING_PER_VENSTER = 1500000;
export const BOETE_VENSTER_MS = 60 * 1000;
export const BOETES_PER_VENSTER = 8;

export function maakGastPlafond() {
  const beloningen = [], boetes = [];
  const ruim = (lijst, nu, venster) => { while (lijst.length && nu - lijst[0].t >= venster) lijst.shift(); };
  return {
    // Geeft terug hoeveel van dit bedrag nog binnen het tijdvak past (0 als het vol is) en boekt dat.
    beloning(bedrag, nu) {
      ruim(beloningen, nu, BELONING_VENSTER_MS);
      const gebruikt = beloningen.reduce((s, r) => s + r.n, 0);
      const n = Math.max(0, Math.min(Math.floor(Number(bedrag) || 0), BELONING_PER_VENSTER - gebruikt));
      if (n > 0) beloningen.push({ t: nu, n });
      return n;
    },
    // Mag er nog een boete bij? Boekt hem meteen.
    boete(nu) {
      ruim(boetes, nu, BOETE_VENSTER_MS);
      if (boetes.length >= BOETES_PER_VENSTER) return false;
      boetes.push({ t: nu });
      return true;
    },
  };
}

const perWereld = new WeakMap();
export function gastPlafond(world) {
  let p = perWereld.get(world);
  if (!p) perWereld.set(world, p = maakGastPlafond());
  return p;
}
