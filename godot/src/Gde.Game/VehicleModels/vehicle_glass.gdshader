shader_type spatial;
render_mode depth_draw_never;

// Windows (game/js/voertuigglas.js): the alpha of the vertex colour is the cover by day; at night glass closes up.

#include "res://VehicleModels/vehicle_vertex.gdshaderinc"

global uniform float gde_gloss;
global uniform float gde_soak;
global uniform float gde_rain;

void fragment() {
	float day = COLOR.a;
	float dark = day < 0.4 ? 0.62 : day < 0.7 ? 0.78 : 0.9;
	vec3 color = (lights & 128) != 0 ? vec3(0.05) : COLOR.rgb;
	ALBEDO = pow(color, vec3(2.2));
	// thin enough by day to see who sits behind it
	ALPHA = (lights & 128) != 0 ? 0.9 : mix(min(day, 0.55), dark, night);
	ROUGHNESS = mix(0.2, 0.05, gde_gloss);
	METALLIC = 0.35 * gde_gloss;
	if (gde_soak > 0.02) {
		// drops on the panes; while it rains new ones keep coming
		vec3 q = model_at * vec3(26.0, 18.0, 26.0);
		q.y += floor(fract(sin(dot(floor(q.xz), vec2(12.9, 78.2))) * 43758.5) * 7.0);
		float t = floor(TIME * (gde_rain > 0.05 ? 1.7 : 0.0) + fract(dot(floor(q), vec3(0.13, 0.31, 0.57))));
		float roll = fract(sin(dot(floor(q) + t, vec3(127.1, 311.7, 74.7))) * 43758.5453);
		float bead = step(1.0 - 0.14 * gde_soak, roll) * (1.0 - smoothstep(0.2, 0.45, length(fract(q) - 0.5)))
				* clamp(1.0 - fwidth(model_at.x + model_at.z) * 18.0, 0.0, 1.0);
		ALBEDO = mix(ALBEDO, vec3(0.5, 0.57, 0.65), bead);
		ALPHA = mix(ALPHA, 0.85, bead);
		ROUGHNESS = mix(ROUGHNESS, 0.02, max(bead, gde_soak * 0.5));
	}
}
