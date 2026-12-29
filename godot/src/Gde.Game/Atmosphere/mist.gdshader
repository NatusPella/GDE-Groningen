// The low mist over fields and water (MistView): a volume round the camera. It lies where the ground is open (no
// buildings near, after the baked ground cover) and green or dark like water, in slowly drifting banks.
shader_type fog;

#include "res://Nature/ground_cover.gdshaderinc"

global uniform vec2 gde_origin;

uniform float density = 0.02;
// height of the ground at the camera, in render space
uniform float ground = 0.0;
uniform vec3 colour : source_color = vec3(0.9, 0.92, 0.95);
uniform vec2 drift;
// middle of the volume (render x and z) and half its width
uniform vec2 middle;
uniform float half_width = 200.0;

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fog() {
    vec2 world = WORLD_POSITION.xz + gde_origin;
    float banks = noise(world * 0.016 + drift) * 0.7 + noise(world * 0.061 - drift * 1.7) * 0.3;
    // the tops of the banks are uneven
    float top = 2.0 + 6.0 * banks;
    float height = 1.0 - smoothstep(top * 0.25, top, WORLD_POSITION.y - ground);
    vec4 cover = gde_cover_at(world);
    // near buildings the mist is gone
    float open = smoothstep(0.82, 0.99, cover.r);
    float known = smoothstep(0.02, 0.08, max(cover.g, max(cover.b, cover.a)));
    float green = smoothstep(-0.02, 0.05, cover.b - cover.a) * smoothstep(-0.08, 0.0, cover.b - cover.g);
    float dark = 1.0 - smoothstep(0.22, 0.34, dot(cover.gba, vec3(0.3, 0.55, 0.15)));
    float land = mix(1.0, max(0.12, max(green, dark)), known);
    vec2 off = abs(WORLD_POSITION.xz - middle) / half_width;
    float edge = 1.0 - smoothstep(0.6, 1.0, max(off.x, off.y));
    DENSITY = density * height * open * land * edge * smoothstep(0.3, 0.75, banks) * 2.0;
    ALBEDO = colour;
}
