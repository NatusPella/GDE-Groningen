// Weather and night for world shaders. Include in a spatial shader and call from fragment().
// The globals are registered by AtmosphereDirector before any tile shader is loaded.
global uniform float gde_night;
global uniform float gde_wet;
global uniform float gde_rain;
// standing water 0..1: drains much slower than the surface dries
global uniform float gde_pool;
// heatwave 0..1 and how parched the grass is 0..1
global uniform float gde_heat;
global uniform float gde_drought;
global uniform float gde_puddles;
// 1 with screen-space reflections, less without: a full mirror of the bare sky then looks like snow in the evening
global uniform float gde_mirror;
// world position (x east, y south) of the render origin
global uniform vec2 gde_origin;

float gde_fract_hash(vec2 p) {
    float a = fract(p.x * 0.1031);
    float b = fract(p.y * 0.1031);
    float c = a;
    float d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    return fract((a + d + b + d) * (c + d));
}

// gde_fract_hash of a whole-numbered corner, worked out without rounding: the same number (0.1031 is 1031 / 10000).
// The compiler may work out (i + 1) * 0.1031 of one cell differently from i * 0.1031 of the next, and far from the origin
// the hash turns that last bit into another value: hard-edged squares on water, fields and cloud shadows.
float gde_corner_hash(vec2 p) {
    vec2 k = mod(mod(p, 10000.0) * 1031.0, 10000.0) * 0.0001;
    float a = k.x;
    float b = k.y;
    float c = a;
    float d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    return fract((a + d + b + d) * (c + d));
}

float gde_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gde_corner_hash(i), gde_corner_hash(i + vec2(1.0, 0.0)), f.x),
        mix(gde_corner_hash(i + vec2(0.0, 1.0)), gde_corner_hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Puddles lie in fixed low spots: a noise field of the world position, the same for every player. The water level
// follows gde_pool, so a puddle grows from the middle of its spot and its edge draws back as it dries.
// The same numbers as WeatherSystem.Puddle, so the slippery spots are the ones you see.
// x: water, y: the damp edge around it. scale: smaller spots for small things.
vec2 gde_standing(vec2 world, float level, float scale) {
    if (level < 0.01) {
        return vec2(0.0);
    }
    vec2 q = world * scale;
    float p = gde_noise(q * 0.21) * 0.7 + gde_noise(q * 0.83) * 0.3;
    float edge = 0.74 - 0.2 * level;
    return vec2(smoothstep(edge, edge + 0.02, p), smoothstep(edge - 0.06, edge, p)) * min(level * 5.0, 1.0);
}

// Soft ground drinks the rain: only the really low spots stand under water, though they stay longer.
float gde_soft_level() {
    return 0.18 * sqrt(gde_pool);
}

float gde_puddle(vec2 world) {
    return gde_standing(world, gde_pool, 1.0).x;
}

// Green is lush in summer and turns straw yellow after hot days, patchy; other colours stay as they are.
vec3 gde_parch(vec3 albedo, vec2 world) {
    float green = clamp((albedo.g - max(albedo.r * 0.92, albedo.b)) / max(albedo.g, 0.001) * 3.5, 0.0, 1.0);
    albedo *= mix(vec3(1.0), vec3(0.82, 1.0, 0.66), green);
    if (gde_drought < 0.02) {
        return albedo;
    }
    float patch_part = smoothstep(0.15, 0.75, gde_noise(world * 0.07) * 0.65 + gde_noise(world * 0.45) * 0.35);
    vec3 straw = vec3(1.0, 0.78, 0.3) * dot(albedo, vec3(0.35, 0.55, 0.1)) * 1.45;
    return mix(albedo, straw, green * gde_drought * (0.2 + 0.55 * patch_part));
}

// Rings where drops hit a puddle: a tilt for the normal, x and z.
vec2 gde_drop_rings(vec2 world, float time) {
    vec2 tilt = vec2(0.0);
    for (int k = 0; k < 2; k++) {
        vec2 q = world * (2.2 + float(k) * 1.3) + float(k) * 17.3;
        vec2 cell = floor(q);
        float roll = gde_fract_hash(cell);
        float age = fract(time * 1.3 + roll);
        vec2 from = fract(q) - 0.5 - (vec2(gde_fract_hash(cell + 3.1), gde_fract_hash(cell + 9.7)) - 0.5) * 0.4;
        float d = length(from);
        float ring = sin((d - age * 0.45) * 55.0) * (1.0 - smoothstep(0.0, 0.07, abs(d - age * 0.45))) * (1.0 - age);
        tilt += from / max(d, 0.001) * ring;
    }
    return tilt;
}

// Rain on any solid surface: darker and glossy, water running down walls and pitched roofs, puddles on everything flat
// (streets, squares, flat roofs, furniture, grass). Soft ground (soil, grass, ballast) holds its water longer and it is
// muddy. n: world normal; scale: see gde_standing; time: TIME. Returns how much standing water is here.
float gde_wet_surface(vec3 render_position, vec3 n, float facing, bool soft, float scale, float time, inout vec3 albedo,
        inout float roughness, inout float metallic, inout float specular) {
    if (gde_wet < 0.02 && gde_pool < 0.01) {
        return 0.0;
    }
    vec2 world = render_position.xz + gde_origin;
    float flat_part = smoothstep(0.85, 0.98, n.y);
    float wet = (soft ? pow(gde_wet, 0.6) : gde_wet) * (0.35 + 0.65 * flat_part);
    albedo *= 1.0 - 0.36 * wet;
    roughness = mix(roughness, soft ? 0.6 : 0.16, wet);
    specular = mix(specular, soft ? 0.4 : 0.6, wet);
    float level = length(n.xz);
    if (gde_rain > 0.05 && n.y < 0.9 && n.y > -0.2 && level > 0.1) {
        float along = dot(world, vec2(-n.z, n.x) / level);
        float stream = smoothstep(0.62, 0.75, gde_noise(vec2(along * 11.0, 0.5)))
                * smoothstep(0.35, 0.8, gde_noise(vec2(along * 11.0, render_position.y * 1.7 + time * 2.2)))
                * clamp(gde_rain * 2.0, 0.0, 1.0);
        albedo *= 1.0 - 0.25 * stream;
        roughness = mix(roughness, 0.04, stream);
        metallic = mix(metallic, 0.35, stream);
    }
    if (n.y < 0.97) {
        return 0.0;
    }
    float held = soft ? gde_soft_level() : gde_pool;
    vec2 standing = gde_standing(world, held, scale) * gde_puddles;
    // a soaked rim, faint: a dark ring reads as a hole in the ground
    albedo *= 1.0 - (soft ? 0.08 : 0.18) * clamp(standing.y - standing.x, 0.0, 1.0);
    float water = standing.x;
    if (water > 0.0) {
        // a mirror: the sky everywhere, and the street where the level of quality has screen space reflections
        // looking down you see into dark water, along the street it mirrors; a ripple of depth so it is never one flat colour
        float along_view = 1.0 - smoothstep(0.15, 0.85, facing);
        vec3 deep = mix(vec3(0.07, 0.075, 0.08), vec3(0.3, 0.35, 0.43), along_view) * (0.75 + 0.5 * gde_noise(world * 1.7));
        albedo = mix(albedo, soft ? vec3(0.19, 0.15, 0.09) : deep * mix(0.45, 1.0, gde_mirror), water * (soft ? 0.8 : 0.9));
        // without screen space reflections there is no street to mirror, only the bare sky: a full mirror then looks like snow
        bool mirrored = gde_mirror > 0.99;
        metallic = mix(metallic, mirrored ? (soft ? 0.45 : mix(0.1, 0.7, along_view)) : 0.0, water);
        roughness = mix(roughness, soft ? 0.09 : 0.015, water);
        // low without screen space reflections: the evening sky is brighter than the street it should mirror
        specular = mix(specular, mirrored ? mix(0.5, 1.0, along_view) : mix(0.1, 0.24, clamp((gde_mirror - 0.15) / 0.3, 0.0, 1.0)), water);
    }
    return water;
}

// drifting cloud shadows: xy offset in pattern units, z one over the pattern size in metres, w how dark
global uniform vec4 gde_cloud;
global uniform float gde_cloud_edge;

float gde_cloud_shade(vec2 world) {
    if (gde_cloud.w < 0.01) {
        return 1.0;
    }
    vec2 q = world * gde_cloud.z + gde_cloud.xy;
    float n = gde_noise(q * 10.0) * 0.68 + gde_noise(q * 26.0 + 3.7) * 0.32;
    return 1.0 - gde_cloud.w * smoothstep(gde_cloud_edge, gde_cloud_edge + 0.12, n);
}

// Warm light behind a window. window: whole-number cell of the window (floor(UV)), seed: something per building
// (for example COLOR.r). Multiply the result with the pane mask and add it to EMISSION.
vec3 gde_window_light(vec2 window, float seed) {
    if (gde_night < 0.02) {
        return vec3(0.0);
    }
    float roll = gde_fract_hash(window * 7.31 + seed * 91.7);
    // every window has its own moment to switch on
    float on = step(roll, 0.38) * smoothstep(0.05 + roll, 0.2 + roll, gde_night);
    float tone = gde_fract_hash(window + seed * 13.0);
    vec3 warm = mix(vec3(1.0, 0.42, 0.13), vec3(1.0, 0.72, 0.38), tone);
    vec3 television = vec3(0.25, 0.4, 0.8);
    // most windows low, a few bright
    float power = gde_fract_hash(window * 3.17 + seed * 47.0);
    return mix(warm, television, step(0.93, tone)) * on * (0.25 + 0.75 * power * power);
}
