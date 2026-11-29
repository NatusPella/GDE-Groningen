// De negen stappen van Hogeland en Veenkoloniën (29-11, #1382). Een oude save kent ze niet: de migratietests lezen het verhaal "zoals het was voor deze stappen"
// (nextStoryStep met `skip`) en kijken in de volgordecontroles langs ze heen. De eigen controles staan in scripts/storymigratie_hogeland_test.mjs.
// Ook alle stappen met een agent-voorvoegsel (h5y-, h9y-, h13y-, ...; scripts/lib/agent_stappen.mjs) horen bij de overslagen: een oude save kent ze evenmin.
import { STEPS } from '../../game/js/storyarc.js';
import { isAgentStep } from './agent_stappen.mjs';
export const HOGELAND_NIEUW = ['h5-ypie', 'h5-weer', 'h5-loonwerker', 'h5-oogstfeest', 'h6-scheids', 'h6-cafe', 'h7-toren', 'h14-kanaal', 'h14-terapel'];
export const SKIP_HOGELAND = new Set([...HOGELAND_NIEUW, ...STEPS.map((s) => s.id).filter(isAgentStep)]);
