// Grass, flowers, shrubs and reed: UV.x = how far a vertex bends, UV.y = 1 takes the instance colour (INSTANCE_CUSTOM).
shader_type spatial;
render_mode cull_disabled;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/wind.gdshaderinc"
#include "res://Nature/film.gdshaderinc"
#include "res://Nature/ground_cover.gdshaderinc"

// what presses the grass down: the player on foot and vehicles (east, south in render space, radius, on)
global uniform vec4 gde_push0;
global uniform vec4 gde_push1;
global uniform vec4 gde_push2;
global uniform vec4 gde_push3;

// plants shrink away between these distances from the player, so none pops up
uniform float fade_from = 1000.0;
uniform float fade_to = 1001.0;
// how far the plant takes the photo colour of its ground; 0 for crops, which have their own
uniform float photo_share = 0.0;

varying flat vec3 tint;
// the ground the plant stands on, so it does not stand out from the photo colour and the shade round it
varying flat vec4 cover;

void press(vec4 push, vec2 p, float flex, inout vec2 offset, inout float squash) {
    vec2 away = p - push.xy;
    float d = length(away);
    if (push.w > 0.5 && d < push.z) {
        float k = 1.0 - d / push.z;
        offset += away / max(d, 0.001) * k * push.z * 0.5 * flex;
        squash = min(squash, 1.0 - k * 0.75);
    }
}

void vertex() {
    vec3 base = MODEL_MATRIX[3].xyz;
    cover = gde_cover_at(base.xz + gde_origin);
    float tall = length(MODEL_MATRIX[1].xyz);
    float flex = UV.x;
    vec2 offset = gde_sway(base.xz + gde_origin, TIME) * gde_wind.w * flex * tall * 0.45;
    float squash = 1.0;
    press(gde_push0, base.xz, flex, offset, squash);
    press(gde_push1, base.xz, flex, offset, squash);
    press(gde_push2, base.xz, flex, offset, squash);
    press(gde_push3, base.xz, flex, offset, squash);
    // every plant has a distance of its own, so they do not stop along a circle
    float own = fract(dot(base.xz + gde_origin, vec2(0.754877, 0.569840)) * 7.0) * (fade_to - fade_from);
    float shown = 1.0 - smoothstep(fade_from, fade_to, distance(base.xz, gde_focus.xz) + own);
    // under a puddle a tuft lies flat: none sticks up through the water
    float drowned = smoothstep(0.0, 0.4, gde_standing(base.xz + gde_origin, gde_soft_level(), 1.0).y * gde_puddles);
    VERTEX.y *= squash * shown * (1.0 - drowned);
    VERTEX.xz *= 1.0 - drowned;
    VERTEX *= gde_film_shown(base, 0.5 * length(MODEL_MATRIX[0].xyz), base.y + 1.2 * tall, 2.0);
    VERTEX += gde_to_model(MODEL_MATRIX, offset * step(0.01, flex));
    tint = mix(vec3(1.0), pow(INSTANCE_CUSTOM.rgb, vec3(2.2)), UV.y);
    // lit as the ground is
    NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), 0.7));
}

void fragment() {
    vec3 albedo = pow(COLOR.rgb, vec3(2.2)) * tint;
    // petals keep their own colour
    albedo = gde_photo_colour(albedo, cover.gba, photo_share * (1.0 - UV.y)) * cover.r;
    float roughness = 1.0;
    float specular = 0.2;
    ALBEDO = gde_parch(albedo, (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xz + gde_origin);
    ROUGHNESS = roughness;
    SPECULAR = specular;
}
