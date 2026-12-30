// Soft glow round a lamp: a billboard, or with flat_pool a pool of light on the ground.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;

#include "res://Atmosphere/atmosphere.gdshaderinc"

uniform float strength = 0.7;
uniform bool flat_pool = false;

void vertex() {
    if (!flat_pool) {
        MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
        POSITION = PROJECTION_MATRIX * MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
    } else {
        // the pool is not cut by the ground it lies on (lightpool.gdshader)
        vec4 seen = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
        seen.xyz *= 1.0 - min(0.3 / max(length(seen.xyz), 0.1) + 0.004, 0.1);
        POSITION = PROJECTION_MATRIX * seen;
    }
}

void fragment() {
    float on = smoothstep(0.25, 0.6, gde_night);
    float r = length(UV - 0.5) * 2.0;
    float soft = pow(clamp(1.0 - r, 0.0, 1.0), 2.0);
    ALBEDO = vec3(1.0, 0.62, 0.26);
    ALPHA = soft * strength * on;
}
