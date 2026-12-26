shader_type spatial;

uniform float roughness_value = 0.95;

void fragment() {
    ALBEDO = pow(COLOR.rgb, vec3(2.2));
    ROUGHNESS = roughness_value;
}
