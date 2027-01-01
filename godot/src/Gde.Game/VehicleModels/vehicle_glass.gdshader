shader_type spatial;
render_mode depth_draw_never;

// Windows (game/js/voertuigglas.js): the alpha of the vertex colour is the cover by day; at night glass closes up.

#include "res://VehicleModels/vehicle_vertex.gdshaderinc"

global uniform float gde_gloss;
global uniform float gde_soak;
global uniform float gde_rain;

// 1 while a film sits in a cab: the panes round the lens are left out, or they lie across the picture as a band
uniform float inside = 0.0;

void fragment() {
	if (inside > 0.5 && length(VERTEX) < 3.5) discard;
	float day = COLOR.a;
	float dark = day < 0.4 ? 0.62 : day < 0.7 ? 0.78 : 0.9;
	vec3 color = (lights & 128) != 0 ? vec3(0.05) : COLOR.rgb;
	ALBEDO = pow(color, vec3(2.2));
	// thin enough by day to see who sits behind it
	ALPHA = (lights & 128) != 0 ? 0.9 : mix(min(day, 0.55), dark, night);
	ROUGHNESS = mix(0.2, 0.05, gde_gloss);
	METALLIC = 0.35 * gde_gloss;
	if (dented > 1) {
		// a cracked pane turns milky and shows its cracks, never so much that nobody is seen behind it
		ALPHA = min(ALPHA + 0.12 * float(dented - 1), max(ALPHA, 0.82));
		// rays from a point of impact in every patch of glass, with a ring around it
		vec2 at = vec2(model_at.x + model_at.z, model_at.y) * 2.3;
		vec2 cell = floor(at);
		vec2 off = fract(at) - 0.5 - 0.25 * (vec2(hash(vec3(cell, 1.0)), hash(vec3(cell, 2.0))) - 0.5);
		float far = length(off);
		float spoke = abs(fract((atan(off.y, off.x) / 6.2831853 + far * 0.12 * hash(vec3(cell, 3.0))) * 9.0) - 0.5);
		float crack = max(step(0.5 - 0.012 / max(far, 0.05), spoke) * step(far, 0.62), 1.0 - step(0.012, abs(far - 0.17)));
		crack *= step(hash(vec3(cell, 4.0)), 0.3 * float(dented - 1) + 0.15);
		ALBEDO = mix(ALBEDO, vec3(0.75, 0.8, 0.85), crack);
		ALPHA = mix(ALPHA, 0.95, crack);
	}
	if (gde_soak > 0.02) {
		// drops on the panes; while it rains new ones keep coming
		vec3 q = model_at * vec3(26.0, 18.0, 26.0);
		q.y += floor(fract(sin(dot(floor(q.xz), vec2(12.9, 78.2))) * 43758.5) * 7.0);
		float t = floor(TIME * (gde_rain > 0.05 ? 1.7 : 0.0) + fract(dot(floor(q), vec3(0.13, 0.31, 0.57))));
		float roll = fract(sin(dot(floor(q) + t, vec3(127.1, 311.7, 74.7))) * 43758.5453);
		float bead = step(1.0 - 0.14 * gde_soak, roll) * (1.0 - smoothstep(0.2, 0.45, length(fract(q) - 0.5)))
				* clamp(1.0 - fwidth(model_at.x + model_at.z) * 18.0, 0.0, 1.0);
		if ((lights & 2048) != 0 && wiped.w > 0.0 && gde_rain > 0.05) {
			// what the two blades pass over stays clear
			vec2 one = model_at.xy - wiped.xy;
			vec2 other = one - vec2(wiped.w * 1.15, 0.0);
			bead *= step(wiped.w, min(length(one), length(other)));
		}
		ALBEDO = mix(ALBEDO, vec3(0.5, 0.57, 0.65), bead);
		ALPHA = mix(ALPHA, 0.85, bead);
		ROUGHNESS = mix(ROUGHNESS, 0.02, max(bead, gde_soak * 0.5));
	}
}
