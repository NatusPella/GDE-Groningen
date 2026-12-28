// Node loader hook: lets the pure mission definitions of the JavaScript game load without its runtime.
// Every module that is not mission data is replaced by a stub with the same export names.
import fs from 'node:fs';
const keep =
  /\/(missions_[a-z0-9]+|akte34_beats|keiroute|rdnew|gdt|heliplan|containerplan|berend_bakkie|museumplan|storyarc[a-z0-9_]*|story_pay|flat_location|career_chains_data|storytext|u40_[a-z_]+|first_days_data|sidearc[a-z_]*|missionbeats|characters|characterdossiers[a-z0-9_]*|banterlines|openingfilm|loopbaanbarks_data|minigamelines\d?|padellines|pg_lines|rondvaartlines|ommelandlines|placelines|ovhintlines|cardlines|streetbarks|flavourlines|funlines|akte[a-z0-9_]*|uitlegkaarten|missiedecor|missionicons|missionstory_akte[0-9]|planecontrol)\.js$/;
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: 'stub:three', shortCircuit: true };
  return next(spec, ctx);
}
const stub =
  'const S=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==="then"?undefined:k===Symbol.iterator?function*(){}:S,apply:()=>S,construct:()=>S});';
export async function load(url, ctx, next) {
  if (url.startsWith('stub:')) return { format: 'module', shortCircuit: true, source: stub };
  if (url.includes('/game/js/') && !keep.test(url)) {
    const src = fs.readFileSync(new URL(url), 'utf8');
    const names = new Set();
    for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z0-9_$]+)/gm))
      names.add(m[1]);
    for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm))
      for (const p of m[1].split(',')) {
        const n = p
          .trim()
          .split(/\s+as\s+/)
          .pop();
        if (n) names.add(n);
      }
    return {
      format: 'module',
      shortCircuit: true,
      source: stub + [...names].map((n) => `export const ${n}=S;`).join(''),
    };
  }
  return next(url, ctx);
}
