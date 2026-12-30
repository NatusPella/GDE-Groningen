// The grass tufts: the colour of the ground they stand on, a little darker at the foot and sunlit at the tips, so that
// a meadow reads as one soft mat. UV.x = how high on the blade a vertex is (0 foot, 1 tip).
shader_type spatial;
render_mode cull_disabled;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/wind.gdshaderinc"
#include "res://Nature/film.gdshaderinc"
#include "res://Nature/ground.gdshaderinc"
#include "res://Nature/ground_cover.gdshaderinc"

// what presses the grass down: the player on foot and vehicles (east, south in render space, radius, on)
global uniform vec4 gde_push0;
global uniform vec4 gde_push1;
global uniform vec4 gde_push2;
global uniform vec4 gde_push3;

// tufts thin out and get lower from thin_from on, and each is gone at a distance of its own before fade_to (metres from
// the player), so there is no line where the grass ends
uniform float thin_from = 1000.0;
uniform float fade_to = 1001.0;

varying flat vec3 tint;
varying flat vec4 cover;
varying flat vec2 stand;
varying flat float away_part;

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
    stand = base.xz + gde_origin;
    cover = gde_cover_at(stand);
    float tall = length(MODEL_MATRIX[1].xyz);
    float flex = UV.x * UV.x;
    vec2 offset = gde_sway(stand, TIME) * gde_wind.w * flex * tall * 0.45;
    float squash = 1.0;
    press(gde_push0, base.xz, flex, offset, squash);
    press(gde_push1, base.xz, flex, offset, squash);
    press(gde_push2, base.xz, flex, offset, squash);
    press(gde_push3, base.xz, flex, offset, squash);

    float d = distance(base.xz, gde_focus.xz);
    // bent blades straighten into the simple blade of the far mesh (UV2) before a patch changes mesh
    VERTEX.xz += UV2 * smoothstep(12.0, 19.0, d);
    // every tuft has its own turn to thin out and its own distance to be gone
    float far = smoothstep(thin_from, fade_to, d);
    float turn = fract(dot(stand, vec2(0.754877, 0.569840)) * 7.0);
    float last = fade_to * (1.0 - 0.35 * fract(dot(stand, vec2(0.618034, 0.271828)) * 11.0));
    float shown = (1.0 - smoothstep(-0.1, 0.1, turn - (1.1 - 0.75 * far)))
        * (1.0 - smoothstep(last - 0.25 * fade_to, last, d));
    // on unmapped ground only where the photo is green: no grass on a grey yard or a gravel lot
    if (INSTANCE_CUSTOM.a < 0.75) {
        vec3 photo = cover.gba;
        shown *= step(0.05, photo.g) * step(photo.r * 0.95, photo.g) * step(photo.b * 1.02, photo.g);
    }
    away_part = smoothstep(thin_from * 0.6, fade_to * 0.8, d);
    VERTEX.xz *= mix(1.0, 1.5, far) * step(0.01, shown);
    VERTEX.y *= squash * shown * mix(1.0, 0.4, far);
    VERTEX *= gde_film_shown(base, 0.5 * length(MODEL_MATRIX[0].xyz), base.y + 1.2 * tall, 2.0);
    VERTEX += gde_to_model(MODEL_MATRIX, offset * step(0.01, flex));
    tint = pow(INSTANCE_CUSTOM.rgb, vec3(2.2));
}

void fragment() {
    // the same photo colour and large patches as the ground under it (building.gdshader, surface 7)
    vec3 albedo = gde_photo_colour(tint, cover.gba, 0.72) * gde_grass_tone(stand);
    // further off a tuft takes the colour of the bare ground, which then carries on without it
    albedo *= mix(mix(vec3(0.92), vec3(1.34, 1.37, 1.05), UV.x), vec3(1.12, 1.12, 1.0), away_part) * cover.r;
    ALBEDO = gde_parch(albedo, stand) * gde_cloud_shade(stand);
    ROUGHNESS = 1.0;
    SPECULAR = 0.15;
    // lit as the ground is, both sides of a blade
    NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
}
