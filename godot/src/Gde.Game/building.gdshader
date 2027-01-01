// All opaque world geometry. COLOR.a holds the surface and facade style (Gde.World.Surface).
// The patterns are box filtered over one pixel, so they stay sharp near by and settle to their mean further on.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/ground.gdshaderinc"
#include "res://Nature/ground_cover.gdshaderinc"
#include "res://interior.gdshaderinc"

// 0 on the lowest level: flat colours, no relief
global uniform float gde_detail;
// 1: the painted frames and bars cover a pixel in part; 0: hard edges, as the lower levels keep them
global uniform float gde_smooth_edges;

varying vec3 local_position;
varying vec3 render_position;
varying vec3 face_normal;
varying flat float trim_value;

void vertex() {
    // one float: UV2 would keep a second, empty one with every vertex of the city (#2035)
    trim_value = CUSTOM0.x;
    local_position = VERTEX;
    render_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    face_normal = (MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz;
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gde_corner_hash(i), gde_corner_hash(i + vec2(1.0, 0.0)), f.x),
        mix(gde_corner_hash(i + vec2(0.0, 1.0)), gde_corner_hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// noise with cells of 1 in p, fading to its mean when a cell gets smaller than a pixel
float grain(vec2 p, float footprint) {
    return mix(0.5, noise(p), clamp(1.6 - footprint * 1.4, 0.0, 1.0));
}

// share of a pixel of width w round p that falls in the box; a side on the edge of the bay (0 or 1) has no edge
float box_cover(vec2 p, vec2 from, vec2 to, vec2 w) {
    w = max(w, vec2(1e-5));
    vec2 low = mix(from, vec2(-1.0), vec2(lessThanEqual(from, vec2(0.0))));
    vec2 high = mix(to, vec2(2.0), vec2(greaterThanEqual(to, vec2(1.0))));
    vec2 s = clamp((min(p + 0.5 * w, high) - max(p - 0.5 * w, low)) / w, 0.0, 1.0);
    return s.x * s.y;
}
// only in fragment(): uv_px is the size of a pixel in UV, zero where the edges stay hard
#define box(p, from, to) box_cover(p, from, to, uv_px)

// the frame colours of Gde.World.FacadeTrim, keep in step
const vec3 FRAMES[12] = {
    vec3(0.925, 0.910, 0.871), vec3(0.184, 0.290, 0.227), vec3(0.420, 0.165, 0.141), vec3(0.839, 0.792, 0.690),
    vec3(0.122, 0.165, 0.227), vec3(0.290, 0.200, 0.133), vec3(0.137, 0.137, 0.137), vec3(0.227, 0.235, 0.243),
    vec3(0.290, 0.302, 0.314), vec3(0.949, 0.937, 0.902), vec3(0.184, 0.353, 0.227), vec3(0.788, 0.725, 0.604)
};

// the room behind one bay of a facade window, in metres: fixed, because a size measured from screen derivatives
// differs from pixel to pixel and tears the room into grain
const vec2 ROOM_BAY = vec2(3.0, 2.9);

float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// covered share of a pixel of width w at x by the lines [n, n + part) repeating every 1
float lines(float x, float part, float w) {
    w = max(w, 1e-4);
    float a = x - 0.5 * w;
    float b = x + 0.5 * w;
    return clamp((floor(b) * part + min(fract(b), part) - floor(a) * part - min(fract(a), part)) / w, 0.0, 1.0);
}

// Bonded bricks, stones or tiles. at: position in units of one piece, w: footprint in the same units,
// gap: share of a piece taken by the joint. Returns joint cover (x), tone of this piece (y) and relief (zw).
vec4 bond(vec2 at, vec2 w, vec2 gap) {
    float row = floor(at.y);
    at.x += mod(row, 2.0) * 0.5;
    float along = lines(at.x, gap.x, w.x);
    float across = lines(at.y, gap.y, w.y);
    float joint = along + across - along * across;
    // the mean once single pieces can no longer be told apart
    float seen = clamp(1.8 - max(w.x, w.y) * 1.8, 0.0, 1.0);
    float tone = mix(0.5, gde_fract_hash(vec2(floor(at.x), row)), seen);
    // rounded edges, for the normal
    vec2 f = fract(at) - gap * 0.5;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.12, 0.22), 1.0 - f) - smoothstep(vec2(0.0), vec2(0.12, 0.22), f);
    float sharp = clamp(1.4 - max(w.x, w.y) * 3.5, 0.0, 1.0);
    return vec4(joint, tone, edge * sharp);
}
// Inside a hand made hall nothing of the city is drawn (portalcut3d.js): a box per room, in render space. Always in
// the shader: swapping shaders on the material while tiles stream in crashed the game.
uniform vec4 cut_a[32];
uniform vec4 cut_b[32];
uniform int cut_n = 0;

// what is in the buildings round the player (WindowRoomGrid): (code, light, ground, whole), wall and accent colour in
// three layers, one texel a metre from window_corner in world metres
uniform sampler2D window_rooms : filter_nearest, repeat_disable;
uniform vec2 window_corner = vec2(1e9, 1e9);

// The rooms of the building behind a pane at this world position; kind and front keep their value where nothing is known.
// lift: how high the pane sits above its own floor, so that the storey is known.
void window_front(vec2 at, float bottom, bool upstairs, inout int kind, inout RoomFront front) {
    ivec2 texel = ivec2(floor(at - window_corner));
    if (texel.x < 0 || texel.y < 0 || texel.x >= 512 || texel.y >= 512) {
        return;
    }
    vec4 info = texelFetch(window_rooms, texel, 0);
    int code = int(round(info.r * 255.0));
    if (code == 0) {
        return;
    }
    // above a shop or a cafe people live
    bool above = upstairs || bottom > info.b * 63.75 - 20.0 + 2.6;
    if (info.a < 0.5 && above) {
        kind = ROOM_HOME;
        return;
    }
    kind = code & 7;
    front.style = code >> 3;
    front.light = int(round(info.g * 255.0));
    front.wall = texelFetch(window_rooms, texel + ivec2(0, 512), 0);
    front.accent = texelFetch(window_rooms, texel + ivec2(0, 1024), 0);
}

void fragment() {
    for (int i = 0; i < cut_n; i++) {
        vec2 d = render_position.xz - cut_a[i].xy;
        if (abs(dot(d, cut_a[i].zw)) < cut_b[i].x && abs(dot(d, vec2(-cut_a[i].w, cut_a[i].z))) < cut_b[i].y
            && render_position.y < cut_b[i].z && render_position.y > cut_b[i].w) {
            discard;
        }
    }
    int code = int(round(COLOR.a * 255.0));
    int surface = code & 15;
    int style = (code >> 4) & 7;
    bool shop = code >= 128;
    vec3 colour = pow(COLOR.rgb, vec3(2.2));
    // what lies flat on the ground (grass, roads, paving, ballast, brickwork): not the walls and roofs
    vec4 cover = surface >= 7 && surface <= 12 && normalize(face_normal).y > 0.8 ? gde_cover_at(render_position.xz + gde_origin) : vec4(1.0, 0.0, 0.0, 0.0);
    float rough = 0.92;
    float spec = 0.5;
    float metal = 0.0;
    float occlusion = 1.0;
    vec3 glow = vec3(0.0);
    vec3 p = local_position;
    // the older fade of the modelled windows and the green ground
    float close_up = clamp(1.5 - length(fwidth(p.xz)) * 3.0, 0.0, 1.0);
    vec3 n = normalize(face_normal);
    float detailed = gde_detail;
    // per building; rounded, because a hash turns the tiniest interpolation error into noise
    float seed = floor(COLOR.r * 255.0 + 0.5) / 255.0;
    // pixel footprint on the ground plane and up the wall, in metres
    float fw = length(fwidth(p.xz));
    float fy = fwidth(p.y);
    // along a wall and up it (also the slope of a roof)
    float level = length(n.xz);
    vec3 tangent = level > 0.01 ? vec3(-n.z, 0.0, n.x) / level : vec3(1.0, 0.0, 0.0);
    float u = dot(p, tangent);
    float fu = length(fwidth(p.xz));
    // relief in world space, added to the normal at the end
    vec3 bump = vec3(0.0);

    int trim = int(round(trim_value));
    vec3 ray = normalize(render_position - CAMERA_POSITION_WORLD);
    // the frame behind a window (interior.gdshaderinc): x the way UV.x runs, y up, z into the house
    vec2 uv_x = vec2(dFdx(UV.x), dFdy(UV.x));
    vec2 uv_y = vec2(dFdx(UV.y), dFdy(UV.y));
    // UV and the metres of the wall, one pixel across and one down
    vec2 uv_across = vec2(uv_x.x, uv_y.x);
    vec2 uv_down = vec2(uv_x.y, uv_y.y);
    vec2 uv_px = gde_smooth_edges < 0.5 ? vec2(0.0) : abs(uv_across) + abs(uv_down);
    vec2 along_px = vec2(dFdx(u), dFdy(u));
    float flip = dot(along_px, uv_x) < 0.0 ? -1.0 : 1.0;
    float cos_view = dot(ray, n);
    vec3 room_ray = vec3(dot(ray, tangent) * flip, ray.y, abs(cos_view));
    // the glass mirrors more and shows less at a grazing angle
    float through = 0.96 - 0.96 * pow(1.0 - clamp(abs(cos_view), 0.0, 1.0), 5.0);
    // 1 while the things in a room can be told apart, 0 where a room is a handful of pixels
    float room_detail = clamp((0.22 - max(fu, fy)) / 0.14, 0.0, 1.0);
    // which wall of the tile this is, a whole number that does not move
    float plane = floor(dot(p, n) * 2.0 + 0.31);
    if (surface == 0 && style == 1) {
        // a lamp of its own, such as in a tunnel
        glow = colour * 1.3;
    }
    if (surface == 15) {
        // glass of a landmark model: the sky in it, darker looking down, and halls and offices behind it
        vec3 mirrored = reflect(ray, n);
        float sky = smoothstep(-0.3, 0.7, mirrored.y);
        vec2 id = floor(p.xz * 0.45) + floor(p.y * 0.34);
        colour = mix(vec3(0.03, 0.045, 0.06), vec3(0.2, 0.29, 0.38), sky) + colour * 0.5 + 0.05 * noise(p.xz * 0.6 + p.y);
        vec2 size = vec2(3.6, 3.2);
        vec2 grid = vec2(u, p.y) / size;
        float room_seed = mod(floor(grid.x) * 13.0 + floor(grid.y) * 157.0 + plane * 59.0, 8192.0);
        if (detailed > 0.5 && level > 0.7) {
            vec3 look = vec3(dot(ray, tangent), ray.y, abs(cos_view));
            glow = room_light(look, fract(grid) * size, size, vec2(0.25, fract(grid.y)), size, room_seed,
                    ROOM_OFFICE, RoomFront(0, 0, vec4(0.0), vec4(0.0)), room_detail, gde_night) * through * 0.8;
            colour *= mix(1.0, 0.45, through);
        } else if (level > 0.7) {
            glow = room_lamp(room_seed, ROOM_OFFICE) * room_lit(room_seed, ROOM_OFFICE, 0, gde_night) * 0.5;
        } else {
            glow = gde_window_light(id, COLOR.r) * step(hash21(id), 0.45);
        }
        rough = 0.08;
    } else if (surface == 13 || surface == 14) {
        // glass of a modelled window: the UVs are metres on the pane
        bool shop_glass = surface == 14;
        // the lower left corner of this pane: the same for every pixel of it
        vec2 corner = p.xz - tangent.xz * flip * UV.x;
        vec2 key = floor(corner * 2.0 + 0.21);
        // by storey; no edge of a step at a usual sill height (0.35, 0.9), or the pixels of one pane pick two rooms
        float room_seed = mod(key.x * 17.0 + key.y * 131.0 + floor((p.y - UV.y) * 0.5 + 0.185) * 7.0, 8192.0);
        // one front is one business: a shop or, now and then, a cafe
        int kind = !shop_glass ? ROOM_HOME : room_hash(mod(plane, 8192.0), 30.0) < 0.3 ? ROOM_CAFE : ROOM_SHOP;
        RoomFront front = RoomFront(0, 0, vec4(0.0), vec4(0.0));
        // the building itself, from a point a little behind the wall
        window_front(render_position.xz + gde_origin - n.xz * 0.7, render_position.y - UV.y, false, kind, front);
        if (detailed > 0.5) {
            vec2 size = shop_glass ? vec2(4.8, 3.1) : vec2(3.2, 2.8);
            vec2 at = min(UV + vec2(shop_glass ? 1.4 : 0.7, shop_glass ? 0.47 : 0.9), size - 0.05);
            glow = room_light(room_ray, at, size, vec2(0.25, UV.y / (shop_glass ? 2.4 : 1.3)), vec2(1.2, shop_glass ? 2.4 : 1.3),
                    room_seed, kind, front, room_detail, gde_night) * through;
            colour = vec3(0.012, 0.017, 0.024);
        } else {
            glow = room_lamp(room_seed, kind) * room_lit(room_seed, kind, front.light, gde_night) * 0.5;
        }
        rough = 0.07;
    } else if (trim > 0 && (surface == 1 || surface == 4)) {
        float detail = clamp(1.6 - max(fwidth(UV.x), fwidth(UV.y)) * 4.0, 0.0, 1.0);
        vec2 cell = fract(UV);
        float above = step(0.001, UV.x) * step(0.001, UV.y);
        float wide = float(trim & 15) / 16.0;
        float tall = float((trim >> 4) & 15) / 16.0;
        int building = trim >> 12;
        bool brickwork = colour.r > colour.b * 1.4;
        if (brickwork && detailed > 0.5) {
            vec2 unit = vec2(0.24, 0.085);
            vec4 b = bond(vec2(u, p.y) / unit, vec2(fu, fy) / unit, vec2(0.05, 0.17));
            colour *= 0.78 + 0.46 * b.y;
            colour = mix(colour, vec3(0.38, 0.33, 0.27) * 0.55 + colour * 0.5, b.x * 0.75);
            bump = (tangent * b.z + vec3(0.0, b.w, 0.0)) * 0.35;
        }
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
        float bar_at = mix(sill_at, top_at, 0.72);
        float transom = box(vec2(0.5, cell.y), vec2(0.0, bar_at - 0.011), vec2(1.0, bar_at + 0.011));
        float mullion = box(q, vec2(0.0), vec2(0.012, bar_at)) * step(0.3, wide);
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
        // the relief of the bricks ends at the frame: on glass it mirrored the street in a brick pattern
        bump *= 1.0 - clamp(pane + frame, 0.0, 1.0);
        vec3 glass = vec3(0.035, 0.055, 0.085);
        vec3 room_glow = vec3(0.0);
        float room_seed = mod(floor(UV.x) * 13.0 + floor(UV.y) * 157.0 + float(building) * 389.0 + plane * 59.0, 8192.0);
        int kind = surface == 4 ? ROOM_OFFICE : ROOM_HOME;
        RoomFront front = RoomFront(0, 0, vec4(0.0), vec4(0.0));
        if (pane > 0.0) {
            window_front(render_position.xz + gde_origin - n.xz * 0.7, 0.0, UV.y >= 1.0, kind, front);
        }
        if (pane > 0.0 && detailed > 0.5) {
            vec2 room_size = ROOM_BAY;
            vec2 pane_q = vec2((cell.x - 0.5) / wide + 0.5, (cell.y - sill_at) / max(top_at - sill_at, 0.05));
            room_glow = room_light(room_ray, cell * room_size, room_size, pane_q, vec2(wide, top_at - sill_at) * room_size,
                    room_seed, kind, front, min(room_detail, detail), gde_night) * through;
            glass = vec3(0.012, 0.017, 0.024);
        } else if (pane > 0.0) {
            room_glow = room_lamp(room_seed, kind) * room_lit(room_seed, kind, front.light, gde_night) * 0.5;
        }
        colour = mix(colour, glass, pane * mix(0.55, 1.0, detail));
        rough = mix(rough, 0.07, pane);
        glow = room_glow * pane * mix(0.6, 1.0, detail);
    } else if (surface >= 1 && surface <= 4) {
        float detail = clamp(1.6 - max(fwidth(UV.x), fwidth(UV.y)) * 4.0, 0.0, 1.0);
        vec2 cell = fract(UV);
        float above = step(0.02, UV.y) * step(0.001, UV.x);
        vec3 glass = vec3(0.045, 0.07, 0.11);
        bool bricks = surface <= 2 && colour.r > colour.b * 1.4;
        if (detailed > 0.5) {
            if (bricks) {
                vec2 unit = vec2(0.24, 0.085);
                vec4 b = bond(vec2(u, p.y) / unit, vec2(fu, fy) / unit, vec2(0.05, 0.17));
                colour *= 0.78 + 0.46 * b.y;
                colour = mix(colour, vec3(0.38, 0.33, 0.27) * 0.55 + colour * 0.5, b.x * 0.75);
                bump = (tangent * b.z + vec3(0.0, b.w, 0.0)) * 0.35;
            } else if (surface <= 2) {
                // plaster and painted walls
                colour *= 0.9 + 0.2 * grain(vec2(u, p.y) * 9.0, max(fu, fy) * 9.0);
            }
            // weathering that breaks up large walls, and the dirt at the foot
            colour *= 0.9 + 0.2 * noise(vec2(u * 0.35, p.y * 0.6));
            occlusion = mix(0.62, 1.0, smoothstep(0.0, 0.3, UV.y));
        }
        float pane = 0.0;
        float frame = 0.0;
        float sill = 0.0;
        float depth = 1.0;
        vec3 frame_colour = style >= 4 ? vec3(0.04, 0.035, 0.03) : vec3(0.75, 0.73, 0.66);
        if (surface == 1) {
            vec2 half_size = style == 1 ? vec2(0.21, 0.31) : style == 2 ? vec2(0.23, 0.28) : style == 3 ? vec2(0.27, 0.25)
                : style == 4 ? vec2(0.26, 0.21) : style == 5 ? vec2(0.24, 0.29) : vec2(0.24, 0.26);
            vec2 q = abs(cell - vec2(0.5, 0.52));
            pane = box(q, vec2(0.0), half_size);
            frame = box(q, vec2(0.0), half_size + vec2(0.045, 0.035)) - pane;
            // glazing bars
            float bar_at = 0.52 + half_size.y * 0.45;
            float bar = box(q, vec2(0.0), vec2(0.012, 1.0)) + box(vec2(0.5, cell.y), vec2(0.0, bar_at - 0.012), vec2(1.0, bar_at + 0.012));
            frame = clamp(frame + pane * bar * detail, 0.0, 1.0);
            pane = pane * (1.0 - frame);
            // stone sill below, a row of upright bricks above
            sill = box(cell, vec2(0.5 - half_size.x - 0.07, 0.52 - half_size.y - 0.085), vec2(0.5 + half_size.x + 0.07, 0.52 - half_size.y - 0.035));
            float lintel = box(cell, vec2(0.5 - half_size.x - 0.05, 0.555 + half_size.y), vec2(0.5 + half_size.x + 0.05, 0.63 + half_size.y));
            colour *= 1.0 - 0.3 * lintel * float(bricks) * detail;
            // the frame and the wall throw a shadow into the top and one side of the opening
            depth = 1.0 - 0.45 * max(smoothstep(half_size.y - 0.09, half_size.y, cell.y - 0.52),
                smoothstep(half_size.x - 0.05, half_size.x, 0.5 - cell.x));
            colour *= 1.0 - 0.25 * box(cell, vec2(0.5 - half_size.x - 0.05, 0.52 - half_size.y - 0.14), vec2(0.5 + half_size.x + 0.05, 0.52 - half_size.y - 0.085)) * detail * detailed;
            bool ground = UV.y < 1.0;
            if (ground && shop) {
                pane = box(cell, vec2(0.06, 0.08), vec2(0.94, 0.72));
                frame = box(cell, vec2(0.02, 0.0), vec2(0.98, 0.76)) - pane;
                frame_colour = vec3(0.05, 0.05, 0.06);
                sill = 0.0;
                depth = 1.0 - 0.4 * smoothstep(0.55, 0.72, cell.y);
                float awning = box(cell, vec2(0.0, 0.78), vec2(1.0, 0.94)) * above;
                float hue = fract(floor(UV.x / 2.0) * 0.37 + seed * 3.0);
                colour = mix(colour, hue < 0.33 ? vec3(0.25, 0.04, 0.03) : hue < 0.66 ? vec3(0.02, 0.1, 0.07) : vec3(0.55, 0.45, 0.25), awning);
            } else if (ground && style <= 3 && mod(floor(UV.x), 3.0) == 1.0) {
                pane = 0.0;
                sill = 0.0;
                float door = box(cell, vec2(0.3, 0.0), vec2(0.7, 0.74));
                frame = box(cell, vec2(0.26, 0.0), vec2(0.74, 0.79)) - door;
                vec3 paint = fract(floor(UV.x) * 0.21 + floor(COLOR.g * 255.0 + 0.5) / 51.0) < 0.5 ? vec3(0.02, 0.07, 0.04) : vec3(0.12, 0.02, 0.015);
                // raised panels
                float panel = box(cell, vec2(0.36, 0.08), vec2(0.64, 0.34)) + box(cell, vec2(0.36, 0.4), vec2(0.64, 0.66));
                colour = mix(colour, paint * (1.0 + 0.35 * panel * detail), door * above);
                rough = mix(rough, 0.45, door * above);
            }
        } else if (surface == 2) {
            // church: tall arched windows
            float x = abs(cell.x - 0.5);
            float arch = step(UV.y, 6.4 - x * x * 30.0);
            pane = step(x, 0.17) * step(1.0, UV.y) * arch * step(mod(floor(UV.x), 2.0), 0.5);
            frame = step(x, 0.21) * step(0.9, UV.y) * step(UV.y, 6.55 - x * x * 30.0) * step(mod(floor(UV.x), 2.0), 0.5) - pane;
            frame_colour = vec3(0.45, 0.4, 0.3);
            depth = 0.85;
        } else if (surface == 3) {
            pane = box(cell, vec2(0.05, 0.08), vec2(0.95, 0.97));
            frame = 0.0;
            glass = vec3(0.07, 0.13, 0.18);
            depth = 1.0;
        } else {
            // sheds and halls: ribbed cladding and a few small windows
            float rib = lines(u * 2.0, 0.5, fu * 2.0);
            colour *= 1.0 - 0.15 * rib;
            pane = box(cell, vec2(0.3, 0.45), vec2(0.7, 0.75)) * step(mod(floor(UV.x), 3.0), 0.5) * step(UV.y, 1.0);
            depth = 0.8;
        }
        sill *= above * detailed;
        colour = mix(colour, vec3(0.55, 0.52, 0.45), sill * detail);
        pane *= above;
        frame = clamp(frame, 0.0, 1.0) * above;
        colour = mix(colour, mix(colour * 0.62, frame_colour, detail), frame * max(detail, 0.3));
        if (detailed > 0.5) {
            // some rooms have a curtain or a blind, the rest mirror the sky
            float roll = gde_fract_hash(floor(UV) * 3.7 + seed * 57.0);
            float curtain = step(roll, 0.3) * max(step(0.74 - roll, abs(cell.x - 0.5) + 0.5), step(cell.y, 0.0))
                + step(0.82, roll) * step(0.62, cell.y);
            vec3 cloth = mix(vec3(0.35, 0.32, 0.26), vec3(0.16, 0.19, 0.23), step(0.91, roll));
            // shop windows have no curtains
            curtain *= 1.0 - float(shop && UV.y < 1.0);
            glass = mix(glass * (0.7 + 0.6 * gde_fract_hash(floor(UV) + seed * 31.0)), cloth, clamp(curtain, 0.0, 1.0) * detail);
            // every pane stands a hair differently, so each mirrors its own piece of sky
            vec2 tilt = vec2(gde_fract_hash(floor(UV) + 1.3), gde_fract_hash(floor(UV) + 8.1)) - 0.5;
            bump = mix(bump, tangent * tilt.x * 0.12 + vec3(0.0, tilt.y * 0.09 + (cell.y - 0.5) * 0.05, 0.0), pane);
            glass *= depth;
            float mirror = (1.0 - clamp(curtain, 0.0, 1.0)) * (shop && UV.y < 1.0 ? 0.18 : 0.38);
            metal = pane * mirror;
            glass = mix(glass, vec3(0.2, 0.27, 0.36) * depth, mirror);
        }
        colour = mix(colour, glass, pane * mix(0.75, 1.0, detail));
        rough = mix(rough, 0.07, pane);
        occlusion = mix(occlusion, 1.0, pane);
        float office_seed = mod(floor(UV.x) * 13.0 + floor(UV.y) * 157.0 + plane * 59.0 + floor(seed * 255.0 + 0.5) * 389.0, 8192.0);
        if (surface == 3 && detailed > 0.5 && pane > 0.0) {
            // glass fronts: offices behind them
            vec2 room_size = ROOM_BAY;
            glow = room_light(room_ray, cell * room_size, room_size, cell, room_size, office_seed, ROOM_OFFICE,
                    RoomFront(0, 0, vec4(0.0), vec4(0.0)), min(room_detail, detail), gde_night) * through * pane;
            colour *= mix(1.0, 0.4, pane * through);
            metal = 0.0;
        } else if (surface == 3) {
            glow = room_lamp(office_seed, ROOM_OFFICE) * room_lit(office_seed, ROOM_OFFICE, 0, gde_night) * 0.5 * pane;
        } else {
            glow = gde_window_light(floor(UV), seed) * pane;
        }
    } else if (surface == 5) {
        if (detailed > 0.5) {
            // rows of pantiles, counted down the slope
            float slope = p.y / max(level, 0.35);
            float fs = max(fy / max(level, 0.35), 1e-4);
            vec2 unit = vec2(0.24, 0.3);
            vec4 b = bond(vec2(u, slope) / unit, vec2(fu, fs) / unit, vec2(0.12, 0.1));
            float seen = clamp(1.6 - (fu / unit.x) * 2.0, 0.0, 1.0);
            float roll = sin(fract(u / unit.x + mod(floor(slope / unit.y), 2.0) * 0.5) * PI * 2.0);
            colour *= (0.82 + 0.36 * b.y) * (1.0 - 0.35 * b.x);
            bump = tangent * roll * 0.35 * seen + vec3(0.0, b.w, 0.0) * 0.3;
            colour *= 0.85 + 0.3 * noise(p.xz * 0.45);
        } else {
            colour *= 0.95;
        }
        rough = 0.62;
    } else if (surface == 6) {
        colour *= 0.82 + 0.24 * noise(p.xz * 0.7) + 0.12 * grain(p.xz * 14.0, fw * 14.0);
    } else if (surface == 7) {
        // the photo goes under the patches and stripes; they are told apart by the painted COLOR, which stays
        colour = gde_photo_colour(colour, cover.gba, 0.72);
        float patches = noise(p.xz * 0.11);
        // turned, so the cells of the noise do not show as squares
        vec2 turned = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p.xz;
        float tufts = grain(turned * 1.7, fw * 1.7);
        // the finest grain is gone at half the pixel size of other surfaces: green on green sparkles soonest
        float blades = 0.5 * (grain(turned * 11.0, fw * 22.0) + grain(p.xz * 17.0, fw * 34.0));
        colour *= 0.7 + 0.28 * patches + 0.22 * tufts + 0.34 * blades * detailed;
        // drier and fresher spots
        colour *= mix(vec3(1.12, 1.03, 0.8), vec3(0.9, 1.04, 0.95), noise(p.xz * 0.37 + 19.0));
        gde_green_ground(COLOR.rgb, p.xz, UV, close_up, colour);
        rough = 1.0;
        spec = 0.2;
    } else if (surface == 8 || surface == 9) {
        float stones = grain(p.xz * 22.0, fw * 22.0);
        float mottle = grain(p.xz * 1.3, fw * 1.3);
        colour *= 0.82 + 0.3 * stones * detailed + 0.12 * mottle + 0.1 * noise(p.xz * 0.17);
        bump = vec3(noise(p.xz * 22.0) - 0.5, 0.0, noise(p.xz * 22.0 + 31.0) - 0.5) * 0.3 * clamp(1.0 - fw * 25.0, 0.0, 1.0) * detailed;
        if (surface == 8 && style > 0) {
            // road asphalt: aggregate, worn patches and fine cracks
            float fine = clamp(1.4 - length(fwidth(p.xz)) * 14.0, 0.0, 1.0);
            colour *= 0.88 + 0.24 * noise(p.xz * 0.07);
            colour *= 1.0 + ((noise(p.xz * 38.0) - 0.5) * 0.3 + step(0.8, noise(p.xz * 27.0 + 7.0)) * 0.25) * fine;
            colour *= 1.0 - smoothstep(0.55, 0.85, noise(p.xz * 0.23 + 20.0)) * 0.08;
            float vein = noise(p.xz * 0.6 + vec2(noise(p.xz * 1.9), noise(p.xz * 1.9 + 9.0)) * 0.8);
            colour *= 1.0 - (1.0 - smoothstep(0.002, 0.005, abs(vein - 0.5))) * smoothstep(0.66, 0.78, noise(p.xz * 0.05 + 11.0)) * fine * 0.3;
            // now and then a repair: a rectangle of other asphalt with its seam sealed in tar
            vec2 world = p.xz + gde_origin;
            vec2 cell = floor(world / vec2(9.0, 13.0));
            float pick = gde_fract_hash(cell);
            if (pick > 0.9) {
                vec2 half_size = vec2(0.6, 0.9) + vec2(hash21(cell + 3.1), hash21(cell + 5.7)) * vec2(1.6, 2.6);
                vec2 from_middle = abs(world - (cell + 0.5) * vec2(9.0, 13.0)) - half_size;
                float edge = max(from_middle.x, from_middle.y);
                colour *= edge < 0.0 ? (pick > 0.95 ? 0.84 : 1.12) : 1.0;
                colour *= 1.0 - (1.0 - smoothstep(0.02, 0.02 + fw, abs(edge))) * 0.45 * clamp(1.5 - fw * 8.0, 0.0, 1.0);
            }
        }
        if (surface == 9) {
            float dash = step(abs(UV.y), 0.07) * step(fract(UV.x / 9.0), 0.33);
            colour = mix(colour, vec3(0.62) * (0.85 + 0.3 * stones), dash * clamp(1.4 - fwidth(UV.y) * 6.0, 0.0, 1.0));
        }
        rough = 0.82;
    } else if (surface == 10 && style == 1) {
        // street bricks of 21 x 10.5 cm in herringbone (keperverband)
        vec2 kp = p.xz / 0.105;
        vec2 kc = floor(kp);
        float kd = mod(kc.x - kc.y, 4.0);
        vec2 at, size, id;
        if (kd < 1.5) {
            float left = kc.y + 4.0 * floor((kc.x - kc.y) / 4.0);
            at = vec2((kp.x - left) * 0.5, kp.y - kc.y);
            size = vec2(2.0, 1.0);
            id = vec2(left, kc.y);
        } else {
            float bottom = kd > 2.5 ? kc.y : kc.y - 1.0;
            at = vec2(kp.x - kc.x, (kp.y - bottom) * 0.5);
            size = vec2(1.0, 2.0);
            id = vec2(kc.x + 500.0, bottom);
        }
        vec2 edge = min(at, 1.0 - at) * size * 0.105;
        float pixel = length(fwidth(p.xz));
        float joint = 1.0 - smoothstep(0.004, 0.004 + pixel, min(edge.x, edge.y));
        float tone = hash21(id);
        float shown = clamp(1.6 - pixel * 14.0, 0.0, 1.0);
        colour *= 0.88 + 0.24 * noise(p.xz * 0.09);
        colour *= mix(1.0, (0.8 + 0.4 * tone) * (1.0 - 0.45 * joint), shown);
        colour = mix(colour, colour * vec3(0.7, 0.72, 0.82), step(0.93, hash21(id + 7.7)) * shown);
        rough = 0.9;
    } else if (surface == 10 && style == 2) {
        // pavement flags of 30 x 30 cm
        vec2 q = p.xz / 0.3;
        vec2 edge = min(fract(q), 1.0 - fract(q)) * 0.3;
        float pixel = length(fwidth(p.xz));
        float joint = 1.0 - smoothstep(0.004, 0.004 + pixel, min(edge.x, edge.y));
        float tone = hash21(floor(q));
        float shown = clamp(1.6 - pixel * 7.0, 0.0, 1.0);
        colour *= 0.86 + 0.28 * noise(p.xz * 0.13);
        colour *= mix(1.0, (0.9 + 0.18 * tone) * (1.0 - 0.3 * joint) * (1.0 - 0.14 * step(0.92, hash21(floor(q) + 3.3))), shown);
        vec2 slab = floor((p.xz + gde_origin) / 0.3);
        // one in some hundreds sits crooked (a dark side and a light side), one in a thousand is gone
        float odd = gde_fract_hash(slab + 17.3);
        if (odd > 0.996) {
            vec2 in_slab = fract((p.xz + gde_origin) / 0.3);
            colour *= mix(1.0, 0.72 + 0.45 * in_slab.x, shown);
        }
        if (odd < 0.0012) {
            colour = mix(colour, vec3(0.17, 0.12, 0.07) * (0.7 + 0.6 * grain(p.xz * 30.0, fw * 30.0)), shown);
        }
        float weed = joint * smoothstep(0.74, 0.88, noise((p.xz + gde_origin) * 0.7)) * step(0.55, noise((p.xz + gde_origin) * 14.0));
        colour = mix(colour, vec3(0.06, 0.1, 0.03), weed * shown * 0.55 * step(0.72, gde_fract_hash(floor((p.xz + gde_origin) / 0.15))));
    } else if (surface == 10 && style == 3) {
        // gravel and packed shells
        float shown = clamp(1.5 - length(fwidth(p.xz)) * 12.0, 0.0, 1.0);
        colour *= 0.85 + 0.3 * noise(p.xz * 0.4);
        colour *= 1.0 + ((hash21(floor(p.xz * 40.0)) - 0.5) * 0.55 + (noise(p.xz * 12.0) - 0.5) * 0.35) * shown;
        rough = 0.97;
    } else if (surface == 10 && style == 4) {
        // concrete slabs with a joint every five metres
        colour *= 0.9 + 0.2 * noise(p.xz * 0.5) + (noise(p.xz * 20.0) - 0.5) * 0.12 * close_up;
        float joint = step(fract((p.x + p.z) / 5.0), 0.006) + step(fract((p.x - p.z) / 5.0), 0.006);
        colour *= 1.0 - 0.3 * min(joint, 1.0) * close_up;
    } else if (surface == 10 && style == 5) {
        // the gutter: two courses of bricks along the kerb (UV.x along, UV.y from the road to the kerb), sand and weeds
        float shown = clamp(1.6 - fw * 9.0, 0.0, 1.0);
        float course = floor(UV.y / 0.15);
        float along = UV.x / 0.21 + course * 0.5;
        float joint = max(1.0 - smoothstep(0.03, 0.03 + fw * 5.0, min(fract(along), 1.0 - fract(along))),
                1.0 - smoothstep(0.04, 0.04 + fw * 7.0, min(fract(UV.y / 0.15), 1.0 - fract(UV.y / 0.15))));
        colour *= mix(1.0, (0.82 + 0.34 * hash21(vec2(floor(along), course))) * (1.0 - 0.4 * joint), shown);
        vec2 world = p.xz + gde_origin;
        float silt = smoothstep(0.08, 0.3, UV.y) * smoothstep(0.35, 0.75, noise(world * 0.45) * 0.7 + noise(world * 3.0) * 0.3);
        colour = mix(colour, vec3(0.16, 0.12, 0.065) * (0.75 + 0.5 * grain(p.xz * 28.0, fw * 28.0)), silt * 0.75);
        float weed = smoothstep(0.22, 0.29, UV.y) * step(0.68, noise(world * 1.3 + 4.0)) * step(0.45, noise(world * 17.0));
        colour = mix(colour, vec3(0.045, 0.1, 0.018), weed * shown);
        rough = 0.93;
    } else if (surface == 10 && style == 6) {
        // the soft shoulder of a country road: crumbled asphalt, sand, then grass, with a ragged line between them
        vec2 world = p.xz + gde_origin;
        float ragged = UV.y + (noise(world * 2.3) - 0.5) * 0.55 + (noise(world * 9.0) - 0.5) * 0.25 * clamp(1.5 - fw * 6.0, 0.0, 1.0);
        float speck = grain(p.xz * 30.0, fw * 30.0);
        vec3 crumbs = vec3(0.075, 0.075, 0.08) * (0.7 + 0.6 * speck);
        vec3 sand = vec3(0.21, 0.155, 0.085) * (0.75 + 0.5 * speck) * (0.85 + 0.3 * noise(world * 0.6));
        vec3 turf = colour * (0.8 + 0.4 * noise(world * 5.0));
        colour = mix(crumbs, mix(sand, turf, smoothstep(0.55, 0.7, ragged)), smoothstep(0.16, 0.24, ragged));
        rough = 0.96;
    } else if (surface == 10) {
        vec2 unit = vec2(0.42, 0.21);
        vec4 b = bond(p.xz / unit, fwidth(p.xz) / unit, vec2(0.045, 0.09));
        colour *= (0.84 + 0.32 * b.y) * (1.0 - 0.42 * b.x) * (0.9 + 0.2 * grain(p.xz * 17.0, fw * 17.0) * detailed);
        colour *= 0.92 + 0.16 * noise(p.xz * 0.23);
        bump = vec3(b.z, 0.0, b.w) * 0.3 * detailed;
        rough = 0.84;
    } else if (surface == 11) {
        colour *= 0.75 + 0.5 * grain(p.xz * 14.0, fw * 14.0);
        float sleeper = step(fract(UV.x / 0.65), 0.38) * step(abs(UV.y), 1.25);
        colour = mix(colour, vec3(0.07, 0.045, 0.03), sleeper * clamp(1.5 - fw * 3.0, 0.0, 1.0));
    } else if (surface == 12 && style == 1) {
        // kerbstones of a metre (UV.x along the street, UV.y from the foot over the top), each with its own tone
        float stone = floor(UV.x);
        float shown = clamp(1.6 - fw * 6.0, 0.0, 1.0);
        float joint = 1.0 - smoothstep(0.006, 0.006 + fwidth(UV.x), min(fract(UV.x), 1.0 - fract(UV.x)));
        float tone = hash21(vec2(stone, 3.0));
        colour *= (0.9 + 0.2 * tone) * (1.0 - 0.5 * joint * shown) * (0.9 + 0.2 * grain(p.xz * 25.0, fw * 25.0));
        vec2 world = p.xz + gde_origin;
        // dirt at the foot, a chipped stone now and then, moss or grass in some joints
        colour = mix(colour, vec3(0.1, 0.08, 0.05), (1.0 - smoothstep(0.02, 0.09, UV.y)) * smoothstep(0.3, 0.7, noise(world * 0.8)) * 0.8);
        colour *= 1.0 - step(0.965, tone) * step(0.55, noise(world * 11.0)) * 0.45 * shown;
        colour = mix(colour, vec3(0.04, 0.09, 0.015), joint * step(0.8, hash21(vec2(stone, 9.0))) * step(0.3, noise(world * 40.0)) * shown);
        rough = 0.9;
    } else if (surface == 12) {
        vec2 unit = vec2(0.24, 0.085);
        vec4 b = bond(vec2(level > 0.01 ? u : p.x, level > 0.01 ? p.y : p.z) / unit, vec2(fu, max(fy, fw * 0.5)) / unit, vec2(0.05, 0.17));
        colour *= (0.78 + 0.44 * b.y) * (1.0 - 0.3 * b.x);
        bump = (tangent * b.z + vec3(0.0, b.w, 0.0)) * 0.35 * detailed;
    }

    colour *= cover.r;

    if (surface >= 6 && surface <= 7) {
        colour = gde_parch(colour, render_position.xz + gde_origin);
    }
    // a mirage far down a hot road: it mirrors the sky and wobbles (heat_haze.gdshader bends the picture above it)
    if (gde_heat > 0.05 && (surface == 8 || surface == 9) && n.y > 0.9) {
        vec3 to_eye = CAMERA_POSITION_WORLD - render_position;
        float away = length(to_eye);
        float grazing = 1.0 - smoothstep(0.025, 0.11, to_eye.y / away);
        vec2 world = render_position.xz + gde_origin;
        float pools = smoothstep(0.42, 0.7, noise(world * vec2(0.09, 0.09) + vec2(TIME * 0.25, 0.0)) * 0.7 + noise(world * 0.6 - TIME * 0.9) * 0.3);
        float mirage = gde_heat * grazing * smoothstep(18.0, 45.0, away) * pools;
        colour = mix(colour, colour * 0.5, mirage);
        rough = mix(rough, 0.06, mirage);
        spec = mix(spec, 1.0, mirage);
        metal = mix(metal, 0.55, mirage);
    }
    if (surface < 13) {
        bool soft = surface == 7 || surface == 11;
        float water = gde_wet_surface(render_position, n, abs(dot(NORMAL, VIEW)), soft, 1.0, TIME, colour, rough, metal, spec);
        if (water > 0.0) {
            // still water is level; drops draw rings in it
            bump *= 1.0 - water;
            if (gde_rain > 0.05) {
                vec2 tilt = gde_drop_rings(render_position.xz + gde_origin, TIME) * water * clamp(gde_rain * 1.6, 0.0, 1.0)
                        * clamp(1.4 - fw * 8.0, 0.0, 1.0);
                bump += vec3(tilt.x, 0.0, tilt.y) * 0.35;
            }
        }
    }
    ALBEDO = colour * occlusion;
    ROUGHNESS = rough;
    SPECULAR = spec;
    METALLIC = metal;
    EMISSION = glow;
    NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(bump, 0.0)).xyz);
    ALBEDO *= gde_cloud_shade(render_position.xz + gde_origin);
}
