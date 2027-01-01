// The Wad at low water, as a plane well above the land of the world: sand with ripples, wet flats that mirror the sky,
// gullies that wind to the sea and the open sea along the north side. Local x runs along the coast, local z to the north
// is negative. Only the flight of the opening looks at it.
shader_type spatial;
render_mode cull_disabled;

#include "res://Atmosphere/atmosphere.gdshaderinc"

global uniform float gde_wave_time;

varying vec2 place;

void vertex() {
    place = VERTEX.xz;
}

float fbm(vec2 p) {
    return gde_noise(p) * 0.55 + gde_noise(p * 2.03 + 7.1) * 0.29 + gde_noise(p * 4.11 + 13.7) * 0.16;
}

// how far from the middle of a winding line, in metres: the half level of a noise, divided by how fast it changes
float line(vec2 p, vec2 scale, out float along) {
    vec2 q = p * scale;
    float n = fbm(q);
    const float STEP = 0.02;
    vec2 slope = vec2(fbm(q + vec2(STEP, 0.0)) - n, fbm(q + vec2(0.0, STEP)) - n) / STEP * scale;
    along = n;
    return abs(n - 0.5) / max(length(slope), 0.0004);
}

void fragment() {
    vec2 p = place + 10000.0;
    vec2 warp = vec2(fbm(p / 340.0), fbm(p / 340.0 + 31.0)) - 0.5;
    vec2 q = p + warp * 300.0;
    float footprint = max(length(fwidth(place)), 0.01);
    float north = smoothstep(3600.0, -1400.0, place.y);
    float along;
    // the big gullies run north to south, the creeks branch off close to them
    float main_off = line(q, vec2(1.0 / 430.0, 1.0 / 1300.0), along);
    float main_half = mix(6.0, 34.0, north) * (0.6 + 0.8 * gde_noise(p / 190.0));
    float creek_off = line(q + warp * 90.0, vec2(1.0 / 110.0, 1.0 / 130.0), along);
    float creek_half = 3.2 * smoothstep(main_half + 150.0, main_half, main_off);
    float water = 1.0 - smoothstep(-footprint, footprint, main_off - main_half);
    water = max(water, (1.0 - smoothstep(-footprint, footprint, creek_off - creek_half)) * step(0.05, creek_half));
    float shore = min(main_off - main_half, creek_half > 0.05 ? creek_off - creek_half : 1000.0);

    // how high the sand lies: the low parts are wet, the lowest hold a pool
    float high = fbm(q / 240.0 + 5.0) + (gde_noise(q / 37.0) - 0.5) * 0.12;
    float wet = smoothstep(0.52, 0.42, high);
    wet = max(wet, smoothstep(22.0, 0.0, shore) * 0.9);
    float pool = smoothstep(0.35, 0.325, high);
    water = max(water, pool);

    // the sea: an uneven edge far to the north
    float sea = smoothstep(-1500.0, -2300.0, place.y + warp.x * 1100.0 + (gde_noise(p / 120.0) - 0.5) * 220.0);
    water = max(water, sea);

    // ripples the ebb left in the sand, gone where a pixel is wider than a ripple
    float near = clamp(1.6 - footprint * 0.7, 0.0, 1.0);
    float phase = dot(q, vec2(0.35, 0.94)) * 2.4 + gde_noise(q / 11.0) * 7.0;
    float ripple = sin(phase) * near;
    float grain = gde_noise(p * 0.9) * near;

    vec3 dry = mix(vec3(0.175, 0.150, 0.11), vec3(0.285, 0.25, 0.185), smoothstep(0.45, 0.7, high)) * (0.9 + 0.12 * gde_noise(q / 23.0) + 0.06 * ripple + 0.05 * grain);
    vec3 damp = mix(vec3(0.085, 0.072, 0.05), vec3(0.055, 0.052, 0.042), gde_noise(q / 61.0));
    vec3 ground = mix(dry, damp, wet);
    // weed and mussel beds: dark patches on the higher mud
    ground = mix(ground, vec3(0.075, 0.075, 0.042), smoothstep(0.62, 0.92, gde_noise(q / 75.0 + 3.0) * gde_noise(q / 21.0) * 1.9 + (gde_noise(p / 5.0) - 0.5) * 0.35) * 0.75 * (1.0 - wet * 0.5));

    float depth = max(smoothstep(0.0, 14.0, -shore), sea);
    vec3 deep = mix(vec3(0.075, 0.095, 0.075), vec3(0.012, 0.040, 0.062), depth);
    float foam = (1.0 - smoothstep(0.0, 2.5 + footprint, abs(shore))) * 0.35 * (0.4 + gde_noise(p / 3.0)) * (1.0 - sea);
    vec3 colour = mix(ground, deep, water);
    colour = mix(colour, vec3(0.45, 0.47, 0.44), foam * near);

    float clock = gde_wave_time;
    vec2 slope = vec2(0.0);
    float wave = dot(p, vec2(0.76, 0.65)) * 0.5 - clock * 1.3 + gde_noise(p / 14.0) * 5.0;
    slope += vec2(0.76, 0.65) * cos(wave) * 0.05 * water * clamp(1.5 - footprint * 0.2, 0.0, 1.0);
    slope += (vec2(gde_noise(p / 5.0 + clock * 0.1), gde_noise(p / 5.0 + 41.0 - clock * 0.08)) - 0.5) * 0.12 * water;
    slope += vec2(0.35, 0.94) * cos(phase) * near * 0.28 * (1.0 - water);

    float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);
    float mirror = max(water, wet * wet * 0.8);
    ALBEDO = colour * (1.0 - fresnel * mirror * 0.5) * gde_cloud_shade(place + gde_origin);
    ROUGHNESS = mix(mix(0.92, 0.22, wet), 0.07, water);
    SPECULAR = mix(0.25, 0.6, mirror);
    METALLIC = fresnel * mirror * 0.65 + water * 0.12;
    NORMAL = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);
}
