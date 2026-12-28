shader_type spatial;
// Moving escalator treads: UV.y in metres along the ramp, UV2.x the direction.
render_mode unshaded, cull_disabled;

void fragment() {
    float tread = fract((UV.y - TIME * 0.6 * UV2.x) / 0.4);
    vec3 c = tread < 0.16 ? vec3(0.72, 0.62, 0.2) : mix(vec3(0.26, 0.27, 0.29), vec3(0.40, 0.41, 0.43), tread);
    ALBEDO = pow(c, vec3(2.2));
}
