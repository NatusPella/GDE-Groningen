shader_type canvas_item;

uniform float strength = 0.2;

void fragment() {
    float r = length(UV - 0.5) * 1.414;
    COLOR = vec4(0.0, 0.0, 0.0, smoothstep(0.45, 1.05, r) * strength);
}
