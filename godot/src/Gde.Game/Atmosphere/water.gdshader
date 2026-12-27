// Canal water: small waves, sky in the fresnel, rings in the rain. Drop-in for res://flat.gdshader (reads COLOR).
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"

varying vec2 world;

void vertex() {
    world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz + gde_origin;
}

vec2 slope(vec2 p, vec2 direction, float frequency, float speed) {
    return direction * cos(dot(p, direction) * frequency + TIME * speed);
}

vec2 rings(vec2 p) {
    vec2 cell = floor(p);
    float roll = gde_fract_hash(cell);
    float age = fract(TIME * 1.3 + roll * 7.0);
    vec2 from = fract(p) - 0.5 - (vec2(roll, gde_fract_hash(cell + 3.0)) - 0.5) * 0.4;
    float r = length(from);
    float wave = sin((r - age * 0.45) * 55.0) * smoothstep(0.08, 0.0, abs(r - age * 0.45)) * (1.0 - age);
    return from / max(r, 0.001) * wave;
}

void fragment() {
    float calm = clamp(1.3 - length(fwidth(world)) * 1.5, 0.0, 1.0);
    vec2 n = slope(world, vec2(0.93, 0.36), 1.1, 1.3) * 0.035 + slope(world, vec2(-0.42, 0.91), 1.7, 1.0) * 0.03
        + slope(world, vec2(0.6, -0.8), 3.4, 2.1) * 0.015;
    n += (vec2(gde_noise(world * 1.9 + TIME * 0.4), gde_noise(world * 1.9 - TIME * 0.35)) - 0.5) * 0.09;
    if (gde_rain > 0.05) {
        n += rings(world * 1.6) * gde_rain * 0.35;
    }
    n *= calm;
    vec3 deep = pow(COLOR.rgb, vec3(2.2)) * 0.45;
    float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);
    ALBEDO = mix(deep, deep * 0.4, fresnel) * gde_cloud_shade(world);
    ROUGHNESS = mix(0.06, 0.2, gde_rain) + (1.0 - calm) * 0.15;
    SPECULAR = 0.6;
    METALLIC = fresnel * 0.5;
    NORMAL = normalize((VIEW_MATRIX * vec4(n.x, 1.0, n.y, 0.0)).xyz);
}
