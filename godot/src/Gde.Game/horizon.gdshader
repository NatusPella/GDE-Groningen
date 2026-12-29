// The coarsest level of the world. Colours are flat; fragments closer than "inner" (where the finer tiles are) are cut,
// with a dithered edge so the hand-over is no line. Foliage (texture u below zero) comes in from "foliage_inner".
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"

uniform float inner = 0.0;
uniform float foliage_inner = 0.0;

const float BAND = 350.0;

varying vec3 world_position;
varying vec3 world_normal;
varying flat float foliage;

void vertex() {
    world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    world_normal = NORMAL;
    foliage = step(UV.x, -0.5);
}

void fragment() {
    float away = distance(world_position.xz, CAMERA_POSITION_WORLD.xz);
    float dither = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))));
    if (away < mix(inner, foliage_inner, foliage) - BAND * dither) {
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
    } else if (foliage < 0.5 && abs(world_normal.y) < 0.5 && gde_night > 0.02) {
        // lit windows on the walls; further than a window can be told apart they become their mean, or they would sparkle
        vec2 window = vec2((at.x + at.y) / 9.0, world_position.y / 4.0);
        float sharp = clamp(1.5 - length(fwidth(window)), 0.0, 1.0);
        vec3 near = gde_window_light(floor(window), 0.37);
        EMISSION = mix(vec3(0.1, 0.065, 0.03) * gde_night, near * 0.6, sharp);
    }
    ALBEDO = gde_parch(colour, at) * gde_cloud_shade(at);
    ROUGHNESS = 0.95;
}
