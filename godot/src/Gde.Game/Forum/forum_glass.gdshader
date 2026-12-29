shader_type spatial;
// Glass of the Forum: from the square a dark mirror of the sky (warm at night), from inside nearly clear.
render_mode cull_disabled, blend_mix, depth_draw_opaque;
#include "res://Atmosphere/atmosphere.gdshaderinc"

// 1 while the building is open, 0 at night when only a few lamps stay on
uniform float open = 1.0;

void fragment() {
    if (FRONT_FACING) {
        ALBEDO = pow(vec3(0.16, 0.27, 0.34), vec3(2.2)) + COLOR.rgb * 0.02;
        METALLIC = 0.35;
        ROUGHNESS = 0.08;
        ALPHA = mix(0.78, 0.6, gde_night);
        float lamp = step(fract(sin(dot(floor(vec2(UV.x * 0.8, UV.y * 0.22)), vec2(12.9, 78.2))) * 437.5), mix(0.06, 0.72, open));
        EMISSION = vec3(1.0, 0.66, 0.34) * smoothstep(0.15, 0.6, gde_night) * (0.35 + 0.65 * lamp) * 0.9;
    } else {
        ALBEDO = vec3(0.75, 0.85, 0.9);
        ROUGHNESS = 0.1;
        ALPHA = 0.08;
    }
}
