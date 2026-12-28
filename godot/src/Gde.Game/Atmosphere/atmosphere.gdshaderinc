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
// world position (x east, y south) of the render origin
global uniform vec2 gde_origin;

float gde_fract_hash(vec2 p) {
    float a = fract(p.x * 0.1031);
    float b = fract(p.y * 0.1031);
    float c = a;
    float d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    return fract((a + d + b + d) * (c + d));
}

float gde_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gde_fract_hash(i), gde_fract_hash(i + vec2(1.0, 0.0)), f.x),
        mix(gde_fract_hash(i + vec2(0.0, 1.0)), gde_fract_hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// The same puddles as WeatherSystem.Puddle, so the slippery spots are the ones you see.
float gde_puddle(vec2 world) {
    float p = gde_noise(world * 0.21) * 0.7 + gde_noise(world * 0.83) * 0.3;
    return smoothstep(0.72 - 0.18 * gde_pool, 0.77 - 0.18 * gde_pool, p) * min(1.0, gde_pool * 1.7);
}

// Green turns straw yellow after hot days, patchy; other colours stay as they are.
vec3 gde_parch(vec3 albedo, vec2 world) {
    if (gde_drought < 0.02) {
        return albedo;
    }
    float green = clamp((albedo.g - max(albedo.r * 0.92, albedo.b)) / max(albedo.g, 0.001) * 3.5, 0.0, 1.0);
    float patch_part = smoothstep(0.15, 0.75, gde_noise(world * 0.07) * 0.65 + gde_noise(world * 0.45) * 0.35);
    vec3 straw = vec3(1.0, 0.78, 0.3) * dot(albedo, vec3(0.35, 0.55, 0.1)) * 1.45;
    return mix(albedo, straw, green * gde_drought * (0.45 + 0.55 * patch_part));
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

// render_position: position in world space of the scene (MODEL_MATRIX * VERTEX); up: world normal y.
// hard: 1 for asphalt, brick and roofs, about 0.3 for grass and soil.
void gde_wet_surface(vec3 render_position, float up, float hard, inout vec3 albedo, inout float roughness, inout float specular) {
    if (gde_wet < 0.02 && gde_pool < 0.02) {
        return;
    }
    float flat_part = smoothstep(0.85, 0.98, up);
    float wet = gde_wet * (0.35 + 0.65 * flat_part);
    float puddle = gde_puddle(render_position.xz + gde_origin) * flat_part * hard * gde_puddles;
    albedo *= 1.0 - 0.36 * wet - 0.2 * puddle;
    roughness = mix(roughness, mix(0.55, 0.16, hard), wet);
    roughness = mix(roughness, 0.03, puddle);
    specular = mix(specular, 0.6, wet * hard);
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
    vec3 warm = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.78, 0.45), tone);
    vec3 television = vec3(0.35, 0.5, 0.9);
    return mix(warm, television, step(0.93, tone)) * on * (0.7 + 0.6 * tone);
}
