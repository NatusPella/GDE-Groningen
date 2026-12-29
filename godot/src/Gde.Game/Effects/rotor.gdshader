// The turning rotors of the wind turbines (game/js/farprops.js): the rotor turns about its own x axis.
shader_type spatial;
render_mode cull_disabled;

uniform float turn;

void vertex() {
    float angle = turn + INSTANCE_CUSTOM.x;
    float c = cos(angle);
    float s = sin(angle);
    VERTEX.yz = vec2(c * VERTEX.y - s * VERTEX.z, s * VERTEX.y + c * VERTEX.z);
}

void fragment() {
    NORMAL = normalize(cross(dFdy(VERTEX), dFdx(VERTEX)));
    ALBEDO = pow(COLOR.rgb, vec3(2.2));
    ROUGHNESS = 0.9;
}
