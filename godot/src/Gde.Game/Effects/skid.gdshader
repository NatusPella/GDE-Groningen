// Tyre marks and boat foam: full for `seconds`, then fading as long. Custom data: birth, strength.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled;

uniform float now;
uniform float seconds = 45.0;
uniform float spread = 0.0;
uniform vec3 colour = vec3(0.004, 0.0035, 0.003);

varying float alpha;

void vertex() {
    float age = now - INSTANCE_CUSTOM.x;
    VERTEX.z *= 1.0 + age * spread;
    float t = clamp((age - seconds) / seconds, 0.0, 1.0);
    alpha = INSTANCE_CUSTOM.y * (1.0 - t * t);
}

void fragment() {
    ALBEDO = colour;
    ALPHA = alpha;
}
