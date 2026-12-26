// Water.
shader_type spatial;

uniform float roughness_value = 0.08;

varying vec3 local_position;

void vertex() {
    local_position = VERTEX;
}

void fragment() {
    vec2 p = local_position.xz;
    float a = sin(p.x * 0.9 + p.y * 0.35 + TIME * 1.1);
    float b = sin(p.y * 1.3 - p.x * 0.5 + TIME * 0.8);
    float calm = clamp(1.3 - length(fwidth(p)) * 1.5, 0.0, 1.0);
    ALBEDO = pow(COLOR.rgb, vec3(2.2)) * 0.6;
    ROUGHNESS = roughness_value;
    NORMAL = normalize((VIEW_MATRIX * vec4(a * 0.05 * calm, 1.0, b * 0.05 * calm, 0.0)).xyz);
}
