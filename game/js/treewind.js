// Wind in the trees (13-12, golf3-f4): the grass tufts already wave (grass.js), the trees above them stood like statues.
// The crowns and trunks sway in the vertex shader (treewind3d.js): no CPU per tree, no extra draw call, the same gust wave
// over the land as the grass (same direction, wavelength and speed), so a gust runs through a meadow and its tree line together.
// Pure numbers, no THREE: the strength from the weather and the reference of the shader's sway for the tests.

export const TREE_WIND = {
  calm: 0.07, // m at the crown on a quiet summer day: visible from the street, never restless
  storm: 0.34, // m extra in a full storm
  rain: 0.2, // m extra in heavy rain that is not a storm
  breeze: 0.1, // m extra at windStrength 1 (the breeze on the coast, summerday.js)
  max: 0.55,
  gustWave: 0.09, // rad per m along the wind: the same wave as the grass (grass.js uGWindDir * 0.09)
  gustSpeed: 1.3, // rad per s
  leaf: 0.15, // the flutter of a crown's own vertices, as a share of the sway times the crown's radius
};

// m of sway at the crown. weather = world.weather (or null); off = ?perfoff=boomwind.
export function treeWindAmp(weather, off = false) {
  if (off) return 0;
  const storm = weather ? Math.min(1, Math.max(0, weather.intensity || 0)) : 0;
  const breeze = weather ? Math.min(1, Math.max(0, weather.windStrength || 0)) : 0;
  const a = TREE_WIND.calm + storm * (weather && weather.kind === 'storm' ? TREE_WIND.storm : TREE_WIND.rain) + TREE_WIND.breeze * breeze;
  return Math.min(TREE_WIND.max, a);
}

// The wind direction of the grass (grass.js): it turns slowly with the time. out = [x, z].
export function windDir(time, out = [0, 0]) {
  const wa = Math.sin(time * 0.013) * 0.6 + 0.7;
  out[0] = Math.cos(wa); out[1] = Math.sin(wa);
  return out;
}

// The horizontal offset (m) of a whole tree at world position (x, z); k = 1 for a crown, y*y along a trunk (0 at the foot).
// The same formula as the shader in treewind3d.js. out = [dx, dz].
export function treeSway(x, z, time, dir, amp, k = 1, out = [0, 0]) {
  const gust = 0.55 + 0.45 * Math.sin((x * dir[0] + z * dir[1]) * TREE_WIND.gustWave - time * TREE_WIND.gustSpeed);
  const ph = x * 0.37 + z * 0.53;
  const sway = Math.sin(time * 1.7 + ph) * 0.6 + Math.sin(time * 2.9 + ph * 1.7) * 0.4;
  const along = gust * (0.7 + 0.3 * sway), across = sway * 0.3;
  out[0] = (dir[0] * along - dir[1] * across) * amp * k;
  out[1] = (dir[1] * along + dir[0] * across) * amp * k;
  return out;
}
