shader_type spatial;

#include "res://VehicleModels/vehicle_vertex.gdshaderinc"

bool has(int bit) {
	return (lights & bit) != 0;
}

void fragment() {
	vec3 color = COLOR.rgb;
	if (surface == 0) {
		color *= paint;
	}
	int dents = (lights / 32) & 3;
	// thin short scratches along the body, more of them with more damage
	if (dents > 0 && surface == 0 && hash(model_at * vec3(30.0, 45.0, 6.0)) > 1.0 - 0.025 * float(dents)) {
		color = mix(color, vec3(0.45, 0.44, 0.42), 0.8);
	}
	if (has(128)) {
		color = vec3(0.09, 0.08, 0.075) * (0.7 + 0.6 * hash(model_at * 5.0));
	}
	vec3 albedo = pow(color, vec3(2.2));
	float glow = 0.0;
	float on = has(16) ? 0.0 : 1.0;
	bool blink = fract(TIME / 0.62) < 0.5;
	ROUGHNESS = 0.85;
	METALLIC = 0.0;
	if (surface == 0) {
		ROUGHNESS = 0.45;
		METALLIC = 0.15;
	} else if (surface == 2) {
		ROUGHNESS = 0.15;
	} else if (surface == 3) {
		glow = on * (0.15 + night * 3.0) * (has(256) ? 2.5 : 1.0) + (has(256) ? 1.0 : 0.0);
	} else if (surface == 4) {
		glow = has(1) ? 3.0 : on * night * 1.2;
	} else if (surface == 5) {
		glow = has(2) && blink ? 3.0 : 0.0;
	} else if (surface == 6) {
		glow = has(4) && blink ? 3.0 : 0.0;
	} else if (surface == 7) {
		glow = has(8) && fract(TIME * 2.5) < 0.5 ? 6.0 : 0.0;
	} else if (surface == 8) {
		glow = has(8) && fract(TIME * 2.5) >= 0.5 ? 6.0 : 0.0;
	} else if (surface == 9) {
		ROUGHNESS = 0.2;
	} else if (surface == 10) {
		glow = on * (0.1 + night * 3.0);
	} else if (surface == 11) {
		glow = on * night * 1.5;
	} else if (surface == 12) {
		ROUGHNESS = 0.3;
		METALLIC = 0.7;
	}
	ALBEDO = albedo;
	EMISSION = albedo * glow;
	if (surface == 9) {
		EMISSION = vec3(1.0, 0.72, 0.35) * on * night * 0.8;
	}
}
