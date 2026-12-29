// The standing meshes of the animals (nose to +X) while they walk: whatever hangs below leg_top swings, the four
// corners in turn, so an animal without a rig does not slide over the grass.
shader_type spatial;
render_mode cull_disabled;

uniform float leg_top = 0.3;

void vertex() {
    // custom: x how much it walks (0..1), y the phase of its step
    if (INSTANCE_CUSTOM.x > 0.0 && VERTEX.y < leg_top) {
        float corner = (VERTEX.x > 0.0 ? 0.0 : 3.14159) + (VERTEX.z > 0.0 ? 3.14159 : 0.0);
        float step = INSTANCE_CUSTOM.y + corner;
        float low = leg_top - VERTEX.y;
        VERTEX.x += sin(step) * low * 0.6 * INSTANCE_CUSTOM.x;
        VERTEX.y += max(0.0, cos(step)) * low * 0.25 * INSTANCE_CUSTOM.x;
    }
}

void fragment() {
    ALBEDO = pow(COLOR.rgb, vec3(2.2));
    ROUGHNESS = 0.9;
}
