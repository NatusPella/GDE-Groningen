// The quality ladder: one table for what every graphics level sets, what it may cost and which machine it is meant for.
// Pure data and pure rules (no imports, no DOM): gfxprofile.js builds its presets from it, Instellingen > Beeld shows it, and
// scripts/perf/ladder.mjs measures every level against its budget on the real GPU (docs/PERF-LADDER-13-12.md).
//
// Samen spelen: every key here is a setting of this device (gde-settings), per player. One exception in effect, not in ownership:
// worldDensity thins the traffic and the walkers where the world is SIMULATED, and in a shared game that is the computer that
// hosts. A guest draws what the snapshot holds, so a guest's own density does nothing while he is a guest. That is not a host
// right (nobody can set it for someone else); it follows from who simulates, exactly like the load-adaptive thinning of simload.js.

export const LADDER_ORDER = ['laag', 'middel', 'vlot', 'hoog'];

// Drukte op straat: the share of the traffic and walker targets that is spawned (simload.js scaledTarget). Mission, story, police
// and scripted people and vehicles are never thinned.
export const DENSITIES = { rustig: 0.6, normaal: 0.8, druk: 1 };
export const DENSITY_LABELS = { rustig: 'Rustig', normaal: 'Normaal', druk: 'Druk' };
export const densityFactor = (name) => DENSITIES[name] ?? 1;

// What a level sets. The keys are the settings of settings.js; the internal names stay as they were (saved settings, the benchmark
// and ?preset= refer to them): laag, middel, vlot (shown as Hoog) and hoog (shown as Ultra).
export const LEVEL_SETTINGS = {
  laag: { quality: 'laag', shadows: false, drawDistance: 'kort', resolution: 0.75, autoResolution: true, worldDensity: 'rustig' },
  middel: { quality: 'middel', shadows: true, drawDistance: 'normaal', resolution: 1, autoResolution: true, worldDensity: 'normaal' },
  vlot: { quality: 'hoog', shadows: true, drawDistance: 'normaal', resolution: 1, autoResolution: true, worldDensity: 'druk' },
  hoog: { quality: 'hoog', shadows: true, drawDistance: 'heelver', resolution: 1, autoResolution: true, worldDensity: 'druk' },
};
export const LEVEL_LABELS = { laag: 'Laag', middel: 'Midden', vlot: 'Hoog', hoog: 'Ultra' };

// Device profiles: a level tuned for one kind of machine. They are not steps of the slider; the first start picks one when it
// recognises the machine, and Instellingen shows its name while the settings still match it.
//  - steamdeck: 1280x800 at the native resolution (a lower render scale is soft on a small panel held close), Midden's light and
//    shadows, a normal view. The Deck's own frame limiter (40 Hz) does the pacing.
//  - igpu: an integrated GPU of a laptop or mini-pc: Laag's cost with a normal view (the haze wall at 150 m is what makes Laag
//    look poor) paid for by a lower render scale, which is what an iGPU is short of (fill rate), not geometry.
export const DEVICE_PROFILES = {
  steamdeck: { label: 'Steam Deck', base: 'middel', settings: { quality: 'middel', shadows: true, drawDistance: 'normaal', resolution: 0.85, autoResolution: true, worldDensity: 'normaal' } },
  igpu: { label: 'Ingebouwde videokaart', base: 'laag', settings: { quality: 'laag', shadows: false, drawDistance: 'normaal', resolution: 0.6, autoResolution: true, worldDensity: 'rustig' } },
};
export const PROFILE_ORDER = ['igpu', 'steamdeck'];

export const levelSettings = (name) => (LEVEL_SETTINGS[name] ? { ...LEVEL_SETTINGS[name] } : DEVICE_PROFILES[name] ? { ...DEVICE_PROFILES[name].settings } : null);
export const levelLabel = (name) => LEVEL_LABELS[name] || (DEVICE_PROFILES[name] && DEVICE_PROFILES[name].label) || name;

const matches = (want, st) => Object.entries(want).every(([k, v]) => st[k] === v);
// The step of the slider the settings match exactly, else null.
export const levelOf = (st) => LADDER_ORDER.find((n) => matches(LEVEL_SETTINGS[n], st)) || null;
// The device profile the settings match exactly, else null (a profile that equals a level counts as the level).
export const profileOf = (st) => (levelOf(st) ? null : PROFILE_ORDER.find((n) => matches(DEVICE_PROFILES[n].settings, st)) || null);

// Settings saved before worldDensity existed: the density of the level the other keys match, so "Laag" stays "Laag" and does not
// turn into "Eigen instellingen". Settings of the player's own keep the full street (what they had).
export function legacyDensity(st) {
  for (const n of LADDER_ORDER) {
    const { worldDensity, ...rest } = LEVEL_SETTINGS[n];
    if (matches(rest, st)) return worldDensity;
  }
  return 'druk';
}

// Which device profile a machine gets on its first start, or null (then the measurement of gfxprofile.js picks a level).
// deck: Steam says so (deck.js). gpuWhy: the reason classifyGpu gives ('intel igpu', 'radeon igpu', 'intel arc igpu', ...).
export function deviceProfileFor({ deck = false, gpuWhy = '' } = {}) {
  if (deck) return 'steamdeck';
  if (/^intel igpu|^radeon igpu/.test(String(gpuWhy))) return 'igpu';
  return null;
}

// --- budgets --------------------------------------------------------------
// What a level may cost in the reference scene of scripts/perf/ladder.mjs (the city centre on foot, 1920x1080, clock 14:00).
// The counts (draw calls, triangles, textures, people, vehicles) do not depend on how busy the machine is and are hard limits;
// the times are the target of the level on its reference machine. `measured` says where each number comes from: 'counts' = the
// counts were measured on the RTX 3060 of the build machine and the times are a target, 'none' = nothing was measured on this
// profile's own hardware. The checker reports such a budget as "niet gemeten", never as "gehaald".
//   frameMs: the frame interval the level aims for      cpuMs: main-thread work per frame      gpuMs: GPU timer per frame
//   drawCalls, triangles: per frame, scene plus post chain     textures: live GPU textures     shadowMap: px (0 = off)
//   viewDist: m      vehicles, peds: simulated around the player      postfx: what the post chain does at this level
// The counts come from the run of 13-12 (docs/PERF-LADDER-13-12.md, table "Gemeten per niveau"): the highest window, rounded up.
export const BUDGET_TOLERANCE = 1.25;
export const BUDGETS = {
  laag: { machine: 'ingebouwde videokaart of oude laptop, 1080p op 75%', frameMs: 33.3, cpuMs: 20, gpuMs: 12, drawCalls: 330, triangles: 1100000, textures: 260, shadowMap: 0, viewDist: 150, vehicles: 24, peds: 30, postfx: 'alleen kleur en vignet', measured: 'counts' },
  middel: { machine: 'instapvideokaart of sterke ingebouwde, 1080p', frameMs: 16.7, cpuMs: 14, gpuMs: 10, drawCalls: 400, triangles: 1300000, textures: 280, shadowMap: 2048, viewDist: 350, vehicles: 30, peds: 36, postfx: 'kleur, vignet, lichte gloed', measured: 'counts' },
  vlot: { machine: 'gangbare videokaart, 1080p of 1440p', frameMs: 16.7, cpuMs: 14, gpuMs: 12, drawCalls: 450, triangles: 1400000, textures: 300, shadowMap: 4096, viewDist: 350, vehicles: 36, peds: 46, postfx: 'volledige keten: gloed, kleur, korrel', measured: 'counts' },
  hoog: { machine: 'sterke videokaart, 1440p of hoger', frameMs: 16.7, cpuMs: 15, gpuMs: 14, drawCalls: 600, triangles: 1750000, textures: 310, shadowMap: 4096, viewDist: 900, vehicles: 36, peds: 46, postfx: 'volledige keten: gloed, kleur, korrel', measured: 'counts' },
  steamdeck: { machine: 'Steam Deck, 1280x800, 40 Hz', frameMs: 25, cpuMs: 18, gpuMs: 16, drawCalls: 400, triangles: 1300000, textures: 280, shadowMap: 2048, viewDist: 350, vehicles: 30, peds: 36, postfx: 'kleur, vignet, lichte gloed', measured: 'none' },
  igpu: { machine: 'ingebouwde videokaart, 1080p op 60%', frameMs: 33.3, cpuMs: 20, gpuMs: 24, drawCalls: 400, triangles: 1300000, textures: 280, shadowMap: 0, viewDist: 350, vehicles: 24, peds: 30, postfx: 'alleen kleur en vignet', measured: 'none' },
};
// the keys the checker compares, and whether a busy machine changes them
export const COUNT_KEYS = ['drawCalls', 'triangles', 'textures', 'vehicles', 'peds'];
export const TIME_KEYS = ['frameMs', 'cpuMs', 'gpuMs'];

// Pure: a measured row against the budget of its level. measured: { drawCalls, triangles, textures, vehicles, peds, frameMs, cpuMs,
// gpuMs } (a missing key is skipped). busy: the machine was loaded during the run, so the times only count as a remark.
// -> { ok, over: [{ key, value, limit, hard }], remarks: [...] }
export function checkBudget(level, measured, { busy = false, tolerance = BUDGET_TOLERANCE } = {}) {
  const b = BUDGETS[level];
  if (!b) return { ok: false, over: [{ key: 'level', value: level, limit: null, hard: true }], remarks: [] };
  const over = [], remarks = [];
  for (const k of COUNT_KEYS) {
    const v = measured[k];
    if (!Number.isFinite(v)) continue;
    if (v > b[k] * tolerance) over.push({ key: k, value: v, limit: b[k], hard: true });
  }
  for (const k of TIME_KEYS) {
    const v = measured[k];
    if (!Number.isFinite(v)) continue;
    if (v <= b[k] * tolerance) continue;
    if (busy) remarks.push(`${k} ${v} boven ${b[k]} (belaste machine: telt niet)`);
    else over.push({ key: k, value: v, limit: b[k], hard: false });
  }
  if (b.measured === 'none') remarks.push('niet gemeten op de eigen hardware van dit profiel');
  return { ok: over.length === 0, over, remarks };
}
