// Tyre marks: full for 45 s, then fading over 45 s. Custom data: birth, strength.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled;

uniform float now;

varying float alpha;

void vertex() {
    float t = clamp((now - INSTANCE_CUSTOM.x - 45.0) / 45.0, 0.0, 1.0);
    alpha = INSTANCE_CUSTOM.y * (1.0 - t * t);
}

void fragment() {
    ALBEDO = vec3(0.004, 0.0035, 0.003);
    ALPHA = alpha;
}
