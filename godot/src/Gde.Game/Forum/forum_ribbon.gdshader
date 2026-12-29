// The hanging light ribbon in the void of the car park: slow bands of colour, a pattern of its own.
shader_type spatial;
render_mode unshaded, cull_disabled;

void fragment() {
	float a = sin(UV.x * 0.55 - TIME * 0.7 + sin(UV.x * 0.17 + TIME * 0.23) * 2.0);
	float b = sin(UV.x * 0.21 + TIME * 0.41 + UV.y * 3.0);
	vec3 one = mix(vec3(0.95, 0.35, 0.55), vec3(0.25, 0.75, 0.95), 0.5 + 0.5 * a);
	vec3 two = mix(vec3(1.0, 0.72, 0.25), vec3(0.45, 0.9, 0.55), 0.5 + 0.5 * a);
	ALBEDO = mix(one, two, smoothstep(-0.4, 0.4, b));
}
