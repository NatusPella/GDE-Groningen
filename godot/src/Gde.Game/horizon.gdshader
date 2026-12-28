// The coarsest level of the world. Colours are flat; fragments closer than "inner" (where the finer tiles are) are cut.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"

uniform float inner = 0.0;

varying vec3 world_position;

void vertex() {
    world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
    if (distance(world_position.xz, CAMERA_POSITION_WORLD.xz) < inner) {
        discard;
    }
    vec2 at = world_position.xz + gde_origin;
    vec3 colour = pow(COLOR.rgb, vec3(2.2));
    // the land as strips of parcels, so that the distance is no plane either; roofs stand higher and stay as they are
    if (world_position.y < 1.0) {
        vec2 turned = vec2(at.x * 0.94 + at.y * 0.34, at.y * 0.94 - at.x * 0.34);
        vec2 strip = floor(vec2(turned.x / 260.0 + fract(floor(turned.y / 70.0) * 0.37), turned.y / 70.0));
        float tone = fract(sin(dot(strip, vec2(12.9898, 78.233))) * 43758.5453);
        float seen = clamp(1.6 - length(fwidth(at)) / 50.0, 0.0, 1.0);
        colour *= mix(vec3(1.0), mix(vec3(0.8, 0.87, 0.85), vec3(1.2, 1.12, 0.82), tone), seen);
    }
    ALBEDO = gde_parch(colour, at) * gde_cloud_shade(at);
    ROUGHNESS = 0.95;
}
