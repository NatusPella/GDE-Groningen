// Tyre marks and boat foam: full for `seconds`, then fading as long. Custom data: birth, strength, drift (m/s
// sideways, the two arms of a boat's wake) and width in metres.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled;

uniform float now;
uniform float seconds = 45.0;
uniform float spread = 0.0;
uniform vec3 colour = vec3(0.004, 0.0035, 0.003);
// foam: torn into flecks with no edge, not a flat plank on the water (#1973)
uniform float foam = 0.0;

varying float alpha;

void vertex() {
    float age = now - (OUTPUT_IS_SRGB ? COLOR.r * 1024.0 + COLOR.g : INSTANCE_CUSTOM.x);
    VERTEX.z = VERTEX.z * (1.0 + age * spread) + INSTANCE_CUSTOM.z * age / max(INSTANCE_CUSTOM.w, 0.01);
    float t = clamp((age - seconds) / seconds, 0.0, 1.0);
    alpha = INSTANCE_CUSTOM.y * (1.0 - t * t);
}

// value noise over the water, so the foam breaks into flecks that stay where they were left
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void fragment() {
    ALBEDO = colour;
    if (foam < 0.5) {
        ALPHA = alpha;
    } else {
        // nothing at the sides and torn up in the middle: a smooth ramp still reads as a hard edge on dark water
        float across = 1.0 - abs(UV.y * 2.0 - 1.0);
        // from the view position, so it is the world also for the instanced strips
        vec2 p = mod((INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xz, 512.0);
        float flecks = noise(p * 5.0) * 0.55 + noise(p * 13.0) * 0.45;
        ALPHA = alpha * across * across * smoothstep(0.42, 0.74, flecks);
    }
}
