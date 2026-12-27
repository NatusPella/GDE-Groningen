// Street furniture from Props: vertex colours, and the lamp glass (Props.Light) shines at night.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"

varying float camera_distance;

void vertex() {
    camera_distance = distance((MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz, MAIN_CAM_INV_VIEW_MATRIX[3].xyz);
}

void fragment() {
    // whatever stands between the camera and the player dissolves, so a tree crown never fills the screen
    float near = smoothstep(4.0, 9.0, camera_distance);
    if (near < fract(sin(dot(FRAGCOORD.xy, vec2(12.9898, 78.233))) * 43758.5453)) {
        discard;
    }
    vec3 albedo = pow(COLOR.rgb, vec3(2.2));
    float roughness = 0.9;
    float specular = 0.5;
    float lamp = step(distance(COLOR.rgb, vec3(0.95, 0.88, 0.62)), 0.02);
    ALBEDO = albedo * gde_cloud_shade((INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xz + gde_origin);
    ROUGHNESS = roughness;
    SPECULAR = specular;
    EMISSION = vec3(1.0, 0.66, 0.3) * lamp * smoothstep(0.25, 0.6, gde_night) * 3.5;
}
