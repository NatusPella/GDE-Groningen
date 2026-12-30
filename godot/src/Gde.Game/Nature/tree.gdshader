// Trees from TreeMeshes: vertex colours, UV.x = how much a vertex sways, UV.y = 1 for leaves, UV2.x = how much of
// the rise it takes; INSTANCE_CUSTOM.rgb tints the leaves and INSTANCE_CUSTOM.a is the rise of the crown.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/wind.gdshaderinc"
#include "res://Nature/film.gdshaderinc"

varying vec3 at;
varying flat vec3 tint;
varying flat vec3 camera;

void vertex() {
    VERTEX.y += INSTANCE_CUSTOM.a * UV2.x;
    vec2 base = MODEL_MATRIX[3].xz + gde_origin;
    vec2 offset = gde_sway(base, TIME) * gde_wind.z * UV.x;
    // the leaves flutter on their own
    float flutter = sin(TIME * 3.1 + dot(VERTEX, vec3(5.1, 3.7, 4.3)) + base.x) * 0.15 * gde_wind.z * UV.y;
    VERTEX += gde_to_model(MODEL_MATRIX, offset + gde_wind.xy * flutter);
    // out of a film's picture, not out of the shadow pass: the shade stays on the street
    if (distance(INV_VIEW_MATRIX[3].xyz, MAIN_CAM_INV_VIEW_MATRIX[3].xyz) < 0.01) {
        float scale = length(MODEL_MATRIX[0].xyz);
        VERTEX *= gde_film_shown(MODEL_MATRIX[3].xyz, 3.2 * scale, MODEL_MATRIX[3].y + 10.0 * length(MODEL_MATRIX[1].xyz), 1.0);
    }
    at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    tint = mix(vec3(1.0), INSTANCE_CUSTOM.rgb, UV.y);
    camera = MAIN_CAM_INV_VIEW_MATRIX[3].xyz;
}

void fragment() {
    // only what hides the player dissolves (the crown, and close round the line of sight the trunk and limbs too), and
    // never in the shadow pass: the shade stays on the street
    if (gde_film_eye.w < 0.5 && distance(INV_VIEW_MATRIX[3].xyz, camera) < 0.01) {
        float crown = step(0.5, UV.y);
        vec3 to = gde_focus - camera;
        float t = clamp(dot(at - camera, to) / max(dot(to, to), 0.01), 0.0, 1.0);
        float hidden = t < 0.92 ? smoothstep(mix(0.7, 2.0, crown), mix(1.6, 4.0, crown), distance(at, camera + to * t)) : 1.0;
        float near = smoothstep(mix(1.5, 2.0, crown), mix(3.0, 4.5, crown), distance(at, camera));
        if (min(hidden, near) < fract(sin(dot(FRAGCOORD.xy, vec2(12.9898, 78.233))) * 43758.5453)) {
            discard;
        }
    }
    vec3 albedo = pow(COLOR.rgb, vec3(2.2)) * tint;
    float roughness = 0.92;
    float specular = 0.3;
    ALBEDO = albedo;
    ROUGHNESS = roughness;
    SPECULAR = specular;
}
