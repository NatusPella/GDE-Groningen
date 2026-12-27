// All opaque world geometry. COLOR.a holds the surface and facade style (Gde.World.Surface).
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/ground.gdshaderinc"

varying vec3 local_position;
varying vec3 render_position;
varying float up_part;
varying vec3 world_normal;
varying flat float trim_value;

void vertex() {
    world_normal = (MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz;
    trim_value = UV2.x;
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

// the frame colours of Gde.World.FacadeTrim, keep in step
const vec3 FRAMES[12] = {
    vec3(0.925, 0.910, 0.871), vec3(0.184, 0.290, 0.227), vec3(0.420, 0.165, 0.141), vec3(0.839, 0.792, 0.690),
    vec3(0.122, 0.165, 0.227), vec3(0.290, 0.200, 0.133), vec3(0.137, 0.137, 0.137), vec3(0.227, 0.235, 0.243),
    vec3(0.290, 0.302, 0.314), vec3(0.949, 0.937, 0.902), vec3(0.184, 0.353, 0.227), vec3(0.788, 0.725, 0.604)
};

float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// A fake room behind a pane (interiorglass.js): the view ray against a box, at is the point on the pane in metres
// within a room of size; seed picks the colours and what hangs in it.
vec3 room(vec3 ray, vec3 normal, vec2 at, vec2 size, float seed, bool shop) {
    vec3 along = normalize(cross(normal, vec3(0.0, 1.0, 0.0)));
    vec3 d = vec3(dot(ray, along), ray.y, max(-dot(ray, normal), 0.02));
    float depth = shop ? 4.5 : 3.0;
    float tx = (d.x > 0.0 ? size.x - at.x : -at.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
    float ty = (d.y > 0.0 ? size.y - at.y : -at.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
    float tz = depth / d.z;
    float t = min(tz, min(tx, ty));
    vec3 hit = vec3(at, 0.0) + d * t;
    float tone = hash21(vec2(seed, 3.1));
    vec3 wall = tone < 0.33 ? vec3(0.55, 0.47, 0.36) : tone < 0.66 ? vec3(0.38, 0.45, 0.46) : vec3(0.6, 0.56, 0.5);
    vec3 colour;
    if (t == tz) {
        colour = wall;
        // furniture against the back wall, shelves with goods in a shop
        vec2 q = vec2(hit.x / size.x, hit.y / size.y);
        float shelf = shop ? step(fract(q.y * 4.0), 0.6) * step(q.y, 0.75) : step(q.y, 0.34) * step(abs(q.x - 0.2 - 0.6 * hash21(vec2(seed, 7.7))), 0.22);
        vec3 goods = vec3(hash21(floor(hit.xy * 4.0) + seed), hash21(floor(hit.xy * 4.0) + seed + 5.0), 0.35) * 0.7;
        colour = mix(colour, shop ? goods : wall * 0.35, shelf);
    } else if (t == ty) {
        colour = d.y > 0.0 ? vec3(0.75, 0.73, 0.68) : vec3(0.24, 0.16, 0.1);
    } else {
        colour = wall * 0.75;
    }
    return colour * (1.0 - 0.4 * hit.z / depth);
}

// the shops of game/js/winkelkit.js (SHOP_KINDS order): the baker puts 1 + the index in the trim of a shop pane
const vec3 SHOP_WALL[13] = {
    vec3(0.953, 0.937, 0.824), vec3(0.965, 0.875, 0.682), vec3(0.941, 0.863, 0.831), vec3(0.957, 0.812, 0.525), vec3(0.886, 0.831, 0.941), vec3(0.812, 0.890, 0.941), vec3(0.835, 0.925, 0.796), vec3(0.788, 0.910, 0.902), vec3(0.839, 0.863, 0.941), vec3(0.925, 0.831, 0.690), vec3(0.973, 0.886, 0.659), vec3(0.902, 0.902, 0.878), vec3(0.949, 0.863, 0.627)
};
const vec3 SHOP_FLOOR[13] = {
    vec3(0.812, 0.902, 0.816), vec3(0.910, 0.761, 0.478), vec3(0.863, 0.659, 0.627), vec3(0.878, 0.690, 0.439), vec3(0.839, 0.769, 0.925), vec3(0.561, 0.706, 0.816), vec3(0.659, 0.831, 0.604), vec3(0.184, 0.498, 0.525), vec3(0.353, 0.408, 0.659), vec3(0.769, 0.541, 0.314), vec3(0.886, 0.753, 0.439), vec3(0.784, 0.627, 0.722), vec3(0.847, 0.604, 0.282)
};
const vec3 SHOP_ACCENT[13] = {
    vec3(0.847, 0.259, 0.227), vec3(0.788, 0.541, 0.235), vec3(0.722, 0.251, 0.227), vec3(0.878, 0.635, 0.227), vec3(0.478, 0.310, 0.690), vec3(0.184, 0.435, 0.722), vec3(0.847, 0.314, 0.541), vec3(0.137, 0.580, 0.541), vec3(0.227, 0.416, 0.847), vec3(0.604, 0.478, 0.235), vec3(0.761, 0.259, 0.227), vec3(0.761, 0.247, 0.471), vec3(0.878, 0.698, 0.227)
};
// row height, item width, accent share
const vec3 SHOP_SHELF[13] = {
    vec3(0.55, 0.20, 0.25), vec3(0.20, 0.60, 0.70), vec3(0.15, 0.50, 0.80), vec3(0.10, 0.30, 0.60), vec3(0.90, 0.10, 0.85), vec3(0.50, 0.80, 0.70), vec3(0.35, 0.15, 0.95), vec3(0.70, 0.90, 0.40), vec3(0.45, 0.50, 0.90), vec3(0.60, 0.35, 0.35), vec3(0.50, 0.08, 0.50), vec3(0.30, 0.05, 0.55), vec3(0.25, 0.40, 0.75)
};
const int SHOP_PATTERN[13] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12};

// The room behind a shop window: walls and floor of the shop type and what it sells against the back wall.
vec3 shop_room(vec3 ray, vec3 normal, vec2 at, vec2 size, float seed, int kind) {
    vec3 along = normalize(cross(normal, vec3(0.0, 1.0, 0.0)));
    vec3 d = vec3(dot(ray, along), ray.y, max(-dot(ray, normal), 0.02));
    float depth = 4.5;
    float tx = (d.x > 0.0 ? size.x - at.x : -at.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
    float ty = (d.y > 0.0 ? size.y - at.y : -at.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
    float tz = depth / d.z;
    float t = min(tz, min(tx, ty));
    vec3 hit = vec3(at, 0.0) + d * t;
    vec3 wall = SHOP_WALL[kind];
    vec3 accent = SHOP_ACCENT[kind];
    vec3 shelf = SHOP_SHELF[kind];
    vec3 colour;
    if (t == tz) {
        colour = wall;
        int pattern = SHOP_PATTERN[kind];
        float rows = mix(5.0, 2.0, shelf.x), wide = mix(0.12, 0.7, shelf.y);
        vec2 cell = vec2(hit.x / wide, hit.y * rows / 2.2);
        vec2 q = fract(cell) - 0.5;
        float tone = hash21(floor(cell) + seed);
        vec3 goods = mix(vec3(tone, fract(tone * 7.0), fract(tone * 13.0)) * 0.8, accent, shelf.z);
        float item = step(abs(q.x), 0.38) * step(q.y, 0.2);
        if (pattern == 3) {
            // the lit menu board of a snack bar
            item = step(2.0, hit.y) * step(hit.y, 2.6);
            goods = mix(vec3(1.0, 0.96, 0.8), accent, step(fract(hit.y * 9.0), 0.35) * step(0.4, hash21(floor(hit.xy * 6.0) + seed)));
        } else if (pattern == 4) {
            // clothes on hangers
            item = step(0.5, hit.y) * step(hit.y, 1.6) * step(abs(q.x), 0.3);
        } else if (pattern == 5) {
            // bicycle wheels
            vec2 w = (fract(vec2(hit.x / 0.8, hit.y / 1.1)) - 0.5) * vec2(0.8, 1.1);
            item = step(abs(length(w) - 0.3), 0.04) * step(hit.y, 2.2);
            goods = vec3(0.08);
        } else if (pattern == 7) {
            // mirrors in a row
            item = step(abs(fract(hit.x / 1.2) - 0.5), 0.33) * step(0.9, hit.y) * step(hit.y, 2.2);
            goods = vec3(0.75, 0.85, 0.9);
        } else if (pattern == 8) {
            // a wall of screens
            item = step(abs(q.x), 0.42) * step(abs(q.y), 0.36) * step(0.6, hit.y);
            goods = mix(vec3(0.15, 0.4, 0.8), vec3(0.6, 0.85, 1.0), tone);
        }
        colour = mix(colour, goods, item * step(hit.y, 2.7));
        // the counter in front of the back wall
        colour = mix(colour, accent * 0.6, step(hit.y, 0.95) * step(abs(hit.x / size.x - 0.5), 0.3));
    } else if (t == ty) {
        colour = d.y > 0.0 ? vec3(0.85, 0.83, 0.78) : SHOP_FLOOR[kind] * mix(1.0, 0.82, step(0.5, fract((floor(hit.x * 2.0) + floor(hit.z * 2.0)) * 0.5)));
    } else {
        colour = wall * 0.75;
    }
    return colour * (1.0 - 0.3 * hit.z / depth);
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

    int trim = int(round(trim_value));
    vec3 ray = normalize(render_position - CAMERA_POSITION_WORLD);
    if (surface == 13 || surface == 14) {
        // glass of a modelled window: the UVs are metres on the pane
        float near_by = clamp(2.0 - length(fwidth(UV)) * 4.0, 0.0, 1.0);
        vec2 id = floor(render_position.xz * 0.6) + floor(render_position.y * 0.33);
        bool shop_glass = surface == 14;
        vec2 at = vec2(UV.x + 0.4, UV.y + (shop_glass ? 0.4 : 0.9));
        vec2 size = shop_glass ? vec2(UV.x + 1.6, 3.0) : vec2(2.2, 2.8);
        vec3 inside = shop_glass && trim > 0 ? shop_room(ray, normalize(world_normal), at, size, hash21(id), min(trim, 13) - 1)
            : room(ray, normalize(world_normal), at, size, hash21(id), shop_glass);
        colour = mix(colour, pow(inside, vec3(2.2)) * 0.45, near_by * 0.85);
        glow = gde_window_light(id, COLOR.r) * (shop_glass ? 0.6 : 1.0) * mix(vec3(1.0), inside * 1.6, near_by);
        if (shop_glass) {
            glow = max(glow, vec3(1.0, 0.85, 0.6) * smoothstep(0.2, 0.6, gde_night) * step(hash21(id + 4.0), 0.7) * mix(vec3(0.6), inside, near_by));
        }
        rough = 0.12;
    } else if (trim > 0 && (surface == 1 || surface == 4)) {
        float detail = clamp(1.6 - max(fwidth(UV.x), fwidth(UV.y)) * 4.0, 0.0, 1.0);
        vec2 cell = fract(UV);
        float above = step(0.001, UV.x) * step(0.001, UV.y);
        float wide = float(trim & 15) / 16.0;
        float tall = float((trim >> 4) & 15) / 16.0;
        int building = trim >> 12;
        bool brickwork = colour.r > colour.b * 1.4;
        float brick = step(0.12, fract(p.y * 13.0));
        colour *= mix(1.0, mix(0.86, 1.04, brick), close_up * 0.5 * float(brickwork));
        // weathering, and a soft contact shadow where the wall meets the street
        float weather = sin(p.x * 0.83 + p.y * 0.41) * sin(p.z * 0.71 - p.y * 0.37);
        colour *= (1.0 + 0.075 * weather) * mix(0.62, 1.0, smoothstep(0.0, 0.45, UV.y));
        if (surface == 4) {
            colour *= mix(1.0, 0.85 + 0.15 * step(0.5, fract((p.x + p.z) * 2.0)), close_up);
        }
        float sill_at = max(0.18, (1.0 - tall) * 0.55);
        float top_at = min(sill_at + tall, 0.9);
        vec2 q = vec2(abs(cell.x - 0.5), cell.y);
        float pane = box(q, vec2(0.0, sill_at), vec2(wide * 0.5, top_at));
        float outer = box(q, vec2(0.0, sill_at - 0.023), vec2(wide * 0.5 + 0.028, top_at + 0.023));
        float transom = step(abs(cell.y - mix(sill_at, top_at, 0.72)), 0.011);
        float mullion = step(q.x, 0.012) * step(cell.y, mix(sill_at, top_at, 0.72)) * step(0.3, wide);
        float frame = clamp(outer - pane + pane * (transom + mullion) * detail, 0.0, 1.0);
        pane *= 1.0 - frame;
        float sill = box(q, vec2(0.0, sill_at - 0.047), vec2(wide * 0.5 + 0.05, sill_at - 0.023));
        float lintel = box(q, vec2(0.0, top_at + 0.023), vec2(wide * 0.5 + 0.045, top_at + 0.075)) * float(brickwork);
        colour = mix(colour, brickwork ? vec3(0.6, 0.57, 0.5) : colour * 0.7, sill * above * detail);
        colour = mix(colour, colour * 0.55, lintel * above * detail);
        pane *= above;
        frame *= above;
        vec3 frame_colour = pow(FRAMES[min((trim >> 8) & 15, 11)], vec3(2.2));
        colour = mix(colour, mix(colour * 0.62, frame_colour, detail), frame * max(detail, 0.3));
        vec3 glass = vec3(0.035, 0.055, 0.085);
        if (pane > 0.0 && detail > 0.0) {
            float seed = hash21(floor(UV) + float(building) * 3.7 + floor(p.xz * 0.2));
            vec3 inside = room(ray, normalize(world_normal), vec2(cell.x * 2.6, cell.y * 3.0), vec2(2.6, 3.0), seed, false);
            // curtains at the sides of some windows
            float curtain = step(wide * 0.5 - q.x, wide * 0.14) * step(seed, 0.6);
            inside = mix(inside, vec3(0.72, 0.66, 0.55) * (0.6 + 0.4 * hash21(vec2(seed, 1.0))), curtain);
            glass = mix(glass, pow(inside, vec3(2.2)) * 0.4, detail * 0.85);
        }
        colour = mix(colour, glass, pane * mix(0.55, 1.0, detail));
        rough = mix(rough, 0.12, pane);
        glow = gde_window_light(floor(UV), COLOR.r + float(building) * 0.07) * pane;
    } else if (surface >= 1 && surface <= 4) {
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
            float arch = step(UV.y, 6.4 - x * x * 30.0);
            pane = step(x, 0.17) * step(1.0, UV.y) * arch * step(mod(floor(UV.x), 2.0), 0.5);
            frame = step(x, 0.21) * step(0.9, UV.y) * step(UV.y, 6.55 - x * x * 30.0) * step(mod(floor(UV.x), 2.0), 0.5) - pane;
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
    } else if (surface == 15) {
        glow = colour * (0.35 + 2.4 * smoothstep(0.08, 0.38, gde_night));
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
