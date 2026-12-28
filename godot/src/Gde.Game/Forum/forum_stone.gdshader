shader_type spatial;
// The shell of the Forum: outside large limestone panels in courses of uneven tone, inside white plaster.
render_mode cull_disabled;

float h21(vec2 p) {
    return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453);
}

void fragment() {
    if (FRONT_FACING) {
        float row = floor(UV.y / 0.75);
        float x = UV.x / 1.6 + h21(vec2(row, 3.0));
        float tone = h21(vec2(floor(x), row));
        vec3 stone = mix(vec3(0.70, 0.63, 0.51), vec3(0.77, 0.70, 0.58), tone);
        stone = mix(stone, vec3(0.66, 0.60, 0.49), step(0.9, h21(vec2(row, floor(x) + 9.0))));
        // joints, fading out before they shimmer
        vec2 w = fwidth(UV);
        float joint = max(step(fract(UV.y / 0.75), 0.045), step(fract(x), 0.02));
        stone *= 1.0 - 0.28 * joint * clamp(1.6 - max(w.x, w.y) * 14.0, 0.0, 1.0);
        ALBEDO = pow(stone, vec3(2.2));
        ROUGHNESS = 0.95;
        SPECULAR = 0.2;
    } else {
        ALBEDO = vec3(0.0);
        SPECULAR = 0.0;
        EMISSION = pow(vec3(0.74, 0.72, 0.68), vec3(2.2));
    }
}
