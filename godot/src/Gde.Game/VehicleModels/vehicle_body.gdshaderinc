// The body of a vehicle, shared by vehicle.gdshader and vehicle_lined.gdshader.

#include "res://VehicleModels/vehicle_vertex.gdshaderinc"

global uniform float gde_gloss;
global uniform float gde_soak;
global uniform float gde_rain;
global uniform float gde_pool;

float smooth_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
	return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1.0, 0.0), 1.0)), f.x),
			mix(hash(vec3(i + vec2(0.0, 1.0), 1.0)), hash(vec3(i + vec2(1.0), 1.0)), f.x), f.y);
}

bool has(int bit) {
	return (lights & bit) != 0;
}

// one bit of the broken lamps; a lamp in the middle counts for both sides
bool lost(int left, int right) {
	return (model_at.x > 0.1 && (broken & left) != 0) || (model_at.x < -0.1 && (broken & right) != 0)
			|| (abs(model_at.x) <= 0.1 && (broken & (left | right)) != 0);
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
	// dirt, rust and a sticker (game/js/vehiclewear.js): two bits, two bits, three bits
	float dirt = float(wear & 3) * 0.25;
	int rust = (wear >> 2) & 3;
	int sticker = (wear >> 4) & 7;
	if (rust > 0 && surface == 0 && hash(model_at * 4.5) > 1.0 - 0.02 * float(rust)) {
		color = vec3(0.45, 0.26, 0.13) * (0.8 + 0.4 * hash(model_at * 19.0));
	}
	if (sticker > 0 && surface == 0 && abs(model_at.x) > 0.6 && length(vec2(model_at.z + 0.55, (model_at.y - 0.72) * 1.5)) < 0.17) {
		color = sticker == 1 ? vec3(0.85, 0.16, 0.14) : sticker == 2 ? vec3(0.13, 0.45, 0.8) : sticker == 3 ? vec3(0.96, 0.94, 0.88) : vec3(0.97, 0.78, 0.1);
	}
	// thicker low down, where the road throws it up
	float grime = dirt * (surface == 0 || surface == 1 || surface == 12 ? 1.0 : 0.3) * (1.0 - 0.6 * smoothstep(0.5, 1.4, model_at.y));
	color = mix(color, vec3(0.5, 0.44, 0.34), grime * 0.8);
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
		// with a reflection probe the lacquer mirrors the street
		ROUGHNESS = mix(0.45, 0.28, gde_gloss) + dirt * 0.35;
		METALLIC = mix(0.15, 0.22, gde_gloss) * (1.0 - dirt);
	} else if (surface == 2) {
		ROUGHNESS = 0.15;
	} else if (surface == 3) {
		ROUGHNESS = 0.1;
		glow = on * (0.15 + night * 2.6) * (has(256) ? 2.2 : 1.0) + (has(256) ? 1.0 : 0.0);
	} else if (surface == 4) {
		ROUGHNESS = 0.15;
		glow = on * (0.1 + night * 1.1);
	} else if (surface == 13) {
		ROUGHNESS = 0.15;
		glow = has(1) ? 3.4 : 0.0;
	} else if (surface == 14) {
		ROUGHNESS = 0.1;
		glow = has(1024) ? 2.6 : 0.0;
	} else if (surface == 5) {
		ROUGHNESS = 0.15;
		glow = has(2) && blink ? 3.0 : 0.0;
	} else if (surface == 6) {
		ROUGHNESS = 0.15;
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
	// a broken lamp: dark, with splinters of the glass still in it, and no light
	bool smashed = false;
	bool front = model_at.z > 0.0;
	if (surface == 3) {
		smashed = lost(1, 2);
	} else if (surface == 4) {
		smashed = lost(4, 8);
	} else if (surface == 13) {
		smashed = lost(16, 32);
	} else if (surface == 5 || surface == 6) {
		smashed = front ? lost(64, 128) : lost(256, 512);
	} else if (surface == 14) {
		smashed = (broken & 1024) != 0;
	} else if (surface == 7 || surface == 8) {
		smashed = (broken & 2048) != 0;
	}
	if (smashed) {
		float splinter = hash(model_at * 70.0);
		albedo = splinter > 0.78 ? albedo * 0.7 + 0.08 : vec3(0.008);
		ROUGHNESS = splinter > 0.78 ? 0.05 : 0.95;
		glow = 0.0;
	}
	// wet paint is darker and mirrors; drops bead on it and run down the sides
	if (gde_soak > 0.02 && FRONT_FACING && surface != 3 && surface != 4 && surface < 13) {
		albedo *= 1.0 - 0.22 * gde_soak;
		ROUGHNESS = mix(ROUGHNESS, surface == 0 ? 0.07 : 0.3, gde_soak);
		vec3 q = model_at * vec3(75.0, 48.0, 75.0);
		float roll = hash(floor(q));
		float bead = step(1.0 - 0.06 * gde_soak, roll) * (1.0 - smoothstep(0.18, 0.4, length(fract(q) - 0.5)))
				* clamp(1.0 - fwidth(model_at.x + model_at.z) * 48.0, 0.0, 1.0);
		ROUGHNESS = mix(ROUGHNESS, 0.02, bead);
		albedo = mix(albedo, albedo * 1.2 + 0.03, bead);
	}
	// little pools on the flat parts (roof, bonnet, load bed); metal dries fast
	float up = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y;
	if (gde_pool > 0.02 && FRONT_FACING && up > 0.95 && surface != 2) {
		// a few irregular patches, smaller as they dry
		vec2 q = model_at.xz * vec2(2.6, 2.1) + 3.7;
		float p = 0.7 * smooth_noise(q) + 0.3 * smooth_noise(q * 3.1);
		float edge = 0.76 - 0.14 * gde_pool * gde_pool;
		float water = smoothstep(edge, edge + 0.03, p) * min(gde_pool * 4.0, 1.0);
		albedo = mix(albedo, vec3(0.3, 0.35, 0.43), water * 0.15);
		ROUGHNESS = mix(ROUGHNESS, 0.01, water);
		METALLIC = mix(METALLIC, 0.4, water);
	}
	ALBEDO = albedo;
	// moonlight and the glow of the city: without it a parked car is a black hole in the street (the JavaScript game
	// lights the night brighter than the sky keys alone)
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	EMISSION = albedo * (glow + night * 0.45) + vec3(0.012, 0.017, 0.032) * night * (0.4 + 2.0 * rim);
	if (surface == 9) {
		EMISSION = vec3(1.0, 0.72, 0.35) * on * night * 0.8;
	}
	// Only the lined shader draws back faces: the inside of the doors, pillars, roof and floor of the same shell, so
	// no one looks through a car from window to window, for no extra triangles.
	if (!FRONT_FACING) {
		vec3 lining = model_at.y < 0.5 ? vec3(0.14, 0.15, 0.17) : model_at.y > 1.35 ? vec3(0.35, 0.38, 0.42) : vec3(0.23, 0.25, 0.28);
		ALBEDO = pow(has(128) ? vec3(0.07) : lining, vec3(2.2));
		ROUGHNESS = 0.9;
		METALLIC = 0.0;
		EMISSION = ALBEDO * night * 0.45;
	}
}
