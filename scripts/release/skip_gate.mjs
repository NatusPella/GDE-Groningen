import { pathToFileURL } from 'node:url';
// Nooduitgang van de releasegate (#1612, besluit 0.72): GDE_RELEASE_SKIP_GATE=1 telt alleen mee als er
// ook een akkoord van de eigenaar is vastgelegd in GDE_RELEASE_SKIP_AKKOORD ("<datum>: <reden>").
// Zonder akkoord weigert desktop/release.sh. Pure functie; de CLI-aanroep staat onderaan.

export const MIN_AKKOORD_TEKENS = 15;

/** @returns {{skip:boolean, ok:boolean, akkoord:string, fout:string}} */
export function beoordeelSkipGate(env = {}) {
  const skip = String(env.GDE_RELEASE_SKIP_GATE || '') === '1';
  const akkoord = String(env.GDE_RELEASE_SKIP_AKKOORD || '').trim();
  if (!skip) return { skip: false, ok: true, akkoord: '', fout: '' };
  if (akkoord.length < MIN_AKKOORD_TEKENS || !/\d/.test(akkoord)) {
    return {
      skip: true, ok: false, akkoord,
      fout: 'GDE_RELEASE_SKIP_GATE=1 vraagt een akkoord van de eigenaar: zet GDE_RELEASE_SKIP_AKKOORD="<datum>: <reden>" (minstens '
        + MIN_AKKOORD_TEKENS + ' tekens, met een datum).',
    };
  }
  return { skip: true, ok: true, akkoord, fout: '' };
}

const isCli = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isCli) {
  const r = beoordeelSkipGate(process.env);
  if (!r.ok) { console.error(r.fout); process.exit(1); }
  if (r.skip) console.log('Akkoord eigenaar voor het overslaan van de gate: ' + r.akkoord);
}
