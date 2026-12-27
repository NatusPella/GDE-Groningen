// All opaque world geometry. COLOR.a holds the surface and facade style (Gde.World.Surface).
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/ground.gdshaderinc"

varying vec3 local_position;
varying vec3 render_position;
varying float up_part;

void vertex() {
    local_position = VERTEX;
    render_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    up_part = (MODEL_MATRIX * vec4(NORMAL, 0.0)).y;
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float box(vec2 p, vec2 from, vec2 to) {
    vec2 s = step(from, p) * step(p, to);
    return s.x * s.y;
}

void fragment() {
    int code = int(round(COLOR.a * 255.0));
    int surface = code & 15;
    int style = (code >> 4) & 7;
    bool shop = code >= 128;
    vec3 colour = pow(COLOR.rgb, vec3(2.2));
    float rough = 0.92;
    float spec = 0.5;
    vec3 glow = vec3(0.0);
    vec3 p = local_position;
    // patterns fade out where they would shimmer
    float close_up = clamp(1.5 - length(fwidth(p.xz)) * 3.0, 0.0, 1.0);

    if (surface >= 1 && surface <= 4) {
        float detail = clamp(1.6 - max(fwidth(UV.x), fwidth(UV.y)) * 4.0, 0.0, 1.0);
        vec2 cell = fract(UV);
        float above = step(0.02, UV.y) * step(0.001, UV.x);
        vec3 glass = vec3(0.035, 0.055, 0.085);
        float brick = step(0.12, fract(p.y * 4.0));
        colour *= mix(1.0, mix(0.86, 1.04, brick), close_up * 0.6 * float(colour.r > colour.b * 1.4));
        float pane = 0.0;
        float frame = 0.0;
        vec3 frame_colour = style >= 4 ? vec3(0.04, 0.035, 0.03) : vec3(0.75, 0.73, 0.66);
        if (surface == 1) {
            vec2 half_size = style == 1 ? vec2(0.21, 0.31) : style == 2 ? vec2(0.23, 0.28) : style == 3 ? vec2(0.27, 0.25)
                : style == 4 ? vec2(0.26, 0.21) : style == 5 ? vec2(0.24, 0.29) : vec2(0.24, 0.26);
            vec2 q = abs(cell - vec2(0.5, 0.52));
            pane = box(q, vec2(0.0), half_size);
            frame = box(q, vec2(0.0), half_size + vec2(0.045, 0.035)) - pane;
            // glazing bars
            float bar = step(q.x, 0.012) + step(abs(cell.y - 0.52 - half_size.y * 0.45), 0.012);
            frame = clamp(frame + pane * bar * detail, 0.0, 1.0);
            pane = pane * (1.0 - frame);
            bool ground = UV.y < 1.0;
            if (ground && shop) {
                pane = box(cell, vec2(0.06, 0.08), vec2(0.94, 0.72));
                frame = box(cell, vec2(0.02, 0.0), vec2(0.98, 0.76)) - pane;
                frame_colour = vec3(0.05, 0.05, 0.06);
                float awning = box(cell, vec2(0.0, 0.78), vec2(1.0, 0.94)) * above;
                float hue = fract(floor(UV.x / 2.0) * 0.37 + COLOR.r * 3.0);
                colour = mix(colour, hue < 0.33 ? vec3(0.25, 0.04, 0.03) : hue < 0.66 ? vec3(0.02, 0.1, 0.07) : vec3(0.55, 0.45, 0.25), awning);
            } else if (ground && style <= 3 && mod(floor(UV.x), 3.0) == 1.0) {
                pane = 0.0;
                float door = box(cell, vec2(0.3, 0.0), vec2(0.7, 0.74));
                frame = box(cell, vec2(0.26, 0.0), vec2(0.74, 0.79)) - door;
                colour = mix(colour, fract(floor(UV.x) * 0.21 + COLOR.g * 5.0) < 0.5 ? vec3(0.02, 0.07, 0.04) : vec3(0.12, 0.02, 0.015), door * above);
            }
        } else if (surface == 2) {
            // church: tall arched windows
            float x = abs(cell.x - 0.5);
            float arch = step(UV.y, 4.2 - x * x * 14.0);
            pane = step(x, 0.17) * step(1.0, UV.y) * arch * step(mod(floor(UV.x), 2.0), 0.5);
            frame = step(x, 0.21) * step(0.9, UV.y) * step(UV.y, 4.35 - x * x * 14.0) * step(mod(floor(UV.x), 2.0), 0.5) - pane;
            frame_colour = vec3(0.45, 0.4, 0.3);
        } else if (surface == 3) {
            pane = box(cell, vec2(0.05, 0.08), vec2(0.95, 0.97));
            frame = 0.0;
            glass = vec3(0.07, 0.13, 0.18);
        } else {
            // sheds and halls: ribbed cladding and a few small windows
            colour *= mix(1.0, 0.85 + 0.15 * step(0.5, fract((p.x + p.z) * 2.0)), close_up);
            pane = box(cell, vec2(0.3, 0.45), vec2(0.7, 0.75)) * step(mod(floor(UV.x), 3.0), 0.5) * step(UV.y, 1.0);
        }
        pane *= above;
        frame = clamp(frame, 0.0, 1.0) * above;
        colour = mix(colour, mix(colour * 0.62, frame_colour, detail), frame * max(detail, 0.3));
        colour = mix(colour, glass, pane * mix(0.55, 1.0, detail));
        rough = mix(rough, 0.15, pane);
        glow = gde_window_light(floor(UV), COLOR.r) * pane;
    } else if (surface == 5) {
        float course = fract(p.y * 3.2);
        colour *= mix(1.0, 0.8 + 0.3 * course, close_up);
        colour *= 0.92 + 0.16 * noise(p.xz * 2.0) * close_up;
        rough = 0.75;
    } else if (surface == 6) {
        colour *= 0.88 + 0.24 * noise(p.xz * 0.7);
    } else if (surface == 7) {
        colour *= 0.82 + 0.24 * noise(p.xz * 0.11) + 0.12 * noise(p.xz * 1.7) * close_up;
        gde_green_ground(COLOR.rgb, p.xz, close_up, colour);
        rough = 1.0;
    } else if (surface == 8 || surface == 9) {
        colour *= 0.9 + 0.2 * noise(p.xz * 3.0) * close_up;
        if (surface == 9) {
            float dash = step(abs(UV.y), 0.07) * step(fract(UV.x / 9.0), 0.33);
            colour = mix(colour, vec3(0.7), dash * clamp(1.4 - fwidth(UV.y) * 6.0, 0.0, 1.0));
        }
        rough = 0.85;
    } else if (surface == 10) {
        vec2 stones = p.xz / vec2(0.42, 0.21);
        stones.x += mod(floor(stones.y), 2.0) * 0.5;
        float joint = max(step(fract(stones.x), 0.07), step(fract(stones.y), 0.12));
        float tone = noise(floor(stones) * 7.3);
        colour *= mix(1.0, (0.88 + 0.24 * tone) * (1.0 - 0.28 * joint), close_up);
    } else if (surface == 11) {
        colour *= 0.75 + 0.5 * noise(p.xz * 6.0) * close_up;
        float sleeper = step(fract(UV.x / 0.65), 0.38) * step(abs(UV.y), 1.25);
        colour = mix(colour, vec3(0.07, 0.045, 0.03), sleeper * close_up);
    } else if (surface == 12) {
        vec2 bricks = vec2((p.x + p.z) / 0.3, p.y / 0.11);
        bricks.x += mod(floor(bricks.y), 2.0) * 0.5;
        float joint = max(step(fract(bricks.x), 0.07), step(fract(bricks.y), 0.14));
        colour *= mix(1.0, (0.85 + 0.3 * noise(floor(bricks) * 5.1)) * (1.0 - 0.25 * joint), close_up);
    }

    // grass and soil soak up most of the rain
    gde_wet_surface(render_position, up_part, surface == 7 || surface == 6 ? 0.3 : 1.0, colour, rough, spec);
    ALBEDO = colour;
    ROUGHNESS = rough;
    SPECULAR = spec;
    EMISSION = glow;
    ALBEDO *= gde_cloud_shade(render_position.xz + gde_origin);
}
