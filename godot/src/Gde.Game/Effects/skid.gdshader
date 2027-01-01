// Tyre marks and boat foam: full for `seconds`, then fading as long. Custom data: birth, strength, drift (m/s
// sideways, the two arms of a boat's wake) and width in metres.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled;

uniform float now;
uniform float seconds = 45.0;
uniform float spread = 0.0;
uniform vec3 colour = vec3(0.004, 0.0035, 0.003);
// foam: soft edges and broken into patches, not a flat plank on the water (#1973)
uniform float foam = 0.0;

varying float alpha;
varying vec3 at;

void vertex() {
    float age = now - (OUTPUT_IS_SRGB ? COLOR.r * 1024.0 + COLOR.g : INSTANCE_CUSTOM.x);
    VERTEX.z = VERTEX.z * (1.0 + age * spread) + INSTANCE_CUSTOM.z * age / max(INSTANCE_CUSTOM.w, 0.01);
    float t = clamp((age - seconds) / seconds, 0.0, 1.0);
    alpha = INSTANCE_CUSTOM.y * (1.0 - t * t);
    at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
    ALBEDO = colour;
    float soft = 1.0 - pow(abs(UV.y * 2.0 - 1.0), 2.0);
    float patches = 0.55 + 0.45 * sin(at.x * 5.3 + sin(at.z * 3.1) * 2.0) * sin(at.z * 4.7 + sin(at.x * 2.3) * 2.0);
    ALPHA = alpha * mix(1.0, soft * patches, foam);
}
