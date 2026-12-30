// Light on the road in front of and behind a vehicle. UV.x runs away from the car. COLOR is the colour of the lamp.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled;

uniform float strength = 0.3;

// the flat pool is drawn a little towards the eye: at the same spot on screen, but not cut by the road it lies on
void vertex() {
    vec4 seen = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
    seen.xyz *= 1.0 - min(0.3 / max(length(seen.xyz), 0.1) + 0.004, 0.1);
    POSITION = PROJECTION_MATRIX * seen;
}

void fragment() {
    float u = UV.x;
    float side = max(0.0, 1.0 - abs(UV.y * 2.0 - 1.0) / (0.18 + u * 0.82));
    ALBEDO = COLOR.rgb;
    ALPHA = pow(side, 1.4) * pow(1.0 - u, 1.6) * min(1.0, u * 8.0) * strength;
}
