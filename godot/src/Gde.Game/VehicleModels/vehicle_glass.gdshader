shader_type spatial;
render_mode depth_draw_never;

// Windows (game/js/voertuigglas.js): the alpha of the vertex colour is the cover by day; at night glass closes up.

#include "res://VehicleModels/vehicle_vertex.gdshaderinc"

global uniform float gde_gloss;

void fragment() {
	float day = COLOR.a;
	float dark = day < 0.4 ? 0.62 : day < 0.7 ? 0.78 : 0.9;
	vec3 color = (lights & 128) != 0 ? vec3(0.05) : COLOR.rgb;
	ALBEDO = pow(color, vec3(2.2));
	ALPHA = (lights & 128) != 0 ? 0.9 : mix(day, dark, night);
	ROUGHNESS = mix(0.2, 0.05, gde_gloss);
	METALLIC = 0.35 * gde_gloss;
}
