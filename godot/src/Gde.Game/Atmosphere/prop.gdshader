// Street furniture from Props: vertex colours, and the lamp glass (Props.Light) shines at night.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/film.gdshaderinc"

// vertex alpha 0 marks the parts of a kind with colour variants: they take the tint of the instance
// a street lamp that was knocked over or shot out (TileStreamer.DeadLamp)
varying flat float dead;

void vertex() {
	dead = step(INSTANCE_CUSTOM.a, -0.5);
	if (COLOR.a < 0.5) {
		COLOR.rgb *= INSTANCE_CUSTOM.rgb;
	}
	// a post, a sign or a lamp between a film's camera and its speaker is left out of the picture, not of the shade
	if (distance(INV_VIEW_MATRIX[3].xyz, MAIN_CAM_INV_VIEW_MATRIX[3].xyz) < 0.01) {
		VERTEX *= gde_film_shown(MODEL_MATRIX[3].xyz, 0.5, MODEL_MATRIX[3].y + 8.0, 0.5);
	}
}

void fragment() {
    vec3 albedo = pow(COLOR.rgb, vec3(2.2));
    float roughness = 0.9;
    float specular = 0.5;
    float lamp = step(distance(COLOR.rgb, vec3(0.95, 0.88, 0.62)), 0.02);
    vec3 at = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
    float metallic = 0.0;
    gde_wet_surface(at, (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz, abs(dot(NORMAL, VIEW)), false, 4.0, TIME, albedo, roughness, metallic, specular);
    METALLIC = metallic;
    albedo *= 1.0 - 0.9 * lamp * dead;
    ALBEDO = albedo * gde_cloud_shade(at.xz + gde_origin);
    ROUGHNESS = roughness;
    SPECULAR = specular;
    EMISSION = vec3(1.0, 0.66, 0.3) * lamp * (1.0 - dead) * smoothstep(0.25, 0.6, gde_night) * 3.5;
}
