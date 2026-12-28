// The city's own landmarks. COLOR is the paint, UV runs in metres over the face, UV2.x picks the surface:
// 0 plain, 1 brick, 2 slate or tile, 3 glass, 4 metal, 5 ashlar stone, 6 lamp, 7 paved floor.
shader_type spatial;

// inside a hall the light is painted on: no sun comes through the roof
uniform float indoor = 0.0;

varying flat float kind;
varying flat float shade;

void vertex() {
    kind = UV2.x;
    shade = NORMAL.y > 0.5 ? 1.0 : NORMAL.y < -0.5 ? 0.82 : 0.72 + 0.16 * abs(NORMAL.x) + 0.06 * NORMAL.z;
}

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// 1 on a joint of a grid with cells of size; fades to its mean when a cell gets smaller than a few pixels
float joints(vec2 p, vec2 size, float width, float footprint) {
    vec2 q = p / size;
    vec2 d = min(fract(q), 1.0 - fract(q)) * size;
    float line = 1.0 - smoothstep(width * 0.5, width * 0.5 + footprint, min(d.x, d.y));
    return mix(width / size.y, line, clamp(1.5 - footprint / size.y * 3.0, 0.0, 1.0));
}

void fragment() {
    vec3 c = pow(COLOR.rgb, vec3(2.2));
    float rough = 0.92;
    float metal = 0.0;
    float footprint = max(fwidth(UV.x), fwidth(UV.y));
    float fine = clamp(1.6 - footprint * 8.0, 0.0, 1.0);
    if (kind > 0.5 && kind < 1.5) {
        // brick in courses, every other course shifted half a brick
        vec2 size = vec2(0.44, 0.13);
        float row = floor(UV.y / size.y);
        vec2 p = UV + vec2(mod(row, 2.0) * size.x * 0.5, 0.0);
        c *= 1.0 + (hash(floor(p / size)) - 0.5) * 0.34 * fine;
        c = mix(c, vec3(0.36, 0.30, 0.24), joints(p, size, 0.018, footprint) * 0.55);
    } else if (kind > 1.5 && kind < 2.5) {
        vec2 size = vec2(0.5, 0.36);
        float row = floor(UV.y / size.y);
        vec2 p = UV + vec2(mod(row, 2.0) * size.x * 0.5, 0.0);
        c *= 1.0 + (hash(floor(p / size)) - 0.5) * 0.3 * fine;
        c *= 1.0 - joints(p, size, 0.03, footprint) * 0.3;
        rough = 0.8;
    } else if (kind > 2.5 && kind < 3.5) {
        rough = 0.08;
        metal = 0.55;
        c *= 0.85 + 0.3 * hash(floor(UV / vec2(1.1, 1.6)));
    } else if (kind > 3.5 && kind < 4.5) {
        rough = 0.35;
        metal = 0.65;
        c *= 1.0 + (hash(floor(UV / vec2(1.4, 1.9))) - 0.5) * 0.14 * clamp(1.6 - footprint, 0.0, 1.0);
    } else if (kind > 4.5 && kind < 5.5) {
        vec2 size = vec2(1.1, 0.42);
        float row = floor(UV.y / size.y);
        vec2 p = UV + vec2(mod(row, 2.0) * size.x * 0.5, 0.0);
        c *= 1.0 + (hash(floor(p / size)) - 0.5) * 0.16 * fine;
        c *= 1.0 - joints(p, size, 0.02, footprint) * 0.25;
    } else if (kind > 5.5 && kind < 6.5) {
        EMISSION = c * 0.9;
    } else if (kind > 6.5) {
        c *= 1.0 + (hash(floor(UV / 0.6)) - 0.5) * 0.14 * fine;
        c *= 1.0 - joints(UV, vec2(0.6), 0.02, footprint) * 0.3;
        rough = 0.55;
    }
    ALBEDO = c;
    ROUGHNESS = rough;
    METALLIC = metal;
    if (indoor > 0.5) {
        EMISSION = kind > 5.5 && kind < 6.5 ? c * 1.4 : c * shade * 0.82;
        ALBEDO = vec3(0.0);
        SPECULAR = 0.0;
        ROUGHNESS = 1.0;
        METALLIC = 0.0;
    }
}
