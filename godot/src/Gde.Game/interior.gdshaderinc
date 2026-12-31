// Fake rooms behind window glass (interior mapping, after game/js/interiorglass.js). Included by building.gdshader.
// The view ray runs through a box room behind the pane; no geometry, no textures, no memory.
// Everything follows from baked data (never TIME, screen or the floating origin), so a window looks the same every
// frame and for every player.

const int ROOM_HOME = 0;
const int ROOM_SHOP = 1;
const int ROOM_OFFICE = 2;
const int ROOM_CAFE = 3;
const int ROOM_HALL = 4;
// what stands on the shelves of a shop (WindowStyle)
const int STYLE_FOOD = 1;
const int STYLE_CLOTHES = 2;
const int STYLE_SCREENS = 3;
const int STYLE_SALON = 4;
const int STYLE_FLOWERS = 5;
const int STYLE_BOOKS = 6;

// What the building behind the glass says of its rooms (WindowRooms): colours with alpha 0 keep the own pick.
struct RoomFront {
    int style;
    // 0 as the hour has it, 1 all off, 2 somebody there
    int light;
    vec4 wall;
    vec4 accent;
};

const vec3 ROOM_WALLS[8] = {
    vec3(0.80, 0.70, 0.54), vec3(0.55, 0.66, 0.66), vec3(0.86, 0.83, 0.76), vec3(0.80, 0.60, 0.48),
    vec3(0.62, 0.68, 0.52), vec3(0.78, 0.60, 0.50), vec3(0.56, 0.66, 0.78), vec3(0.84, 0.74, 0.46)
};
const vec3 ROOM_FABRIC[8] = {
    vec3(0.62, 0.20, 0.18), vec3(0.20, 0.34, 0.50), vec3(0.80, 0.62, 0.24), vec3(0.24, 0.42, 0.30),
    vec3(0.36, 0.34, 0.36), vec3(0.78, 0.76, 0.70), vec3(0.50, 0.28, 0.46), vec3(0.75, 0.42, 0.22)
};

// hash of a whole-number id and a channel, without sin() so that it is equal on every GPU
float room_hash(float seed, float channel) {
    vec3 p = fract(vec3(seed * 0.1031, channel * 0.1030, seed * 0.0973 + channel * 0.0371));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}

// entry distance of the ray (o, d) into the box, 1e9 when it misses; n: the face hit
float room_box(vec3 o, vec3 id, vec3 from, vec3 to, out vec3 n) {
    vec3 a = (from - o) * id;
    vec3 b = (to - o) * id;
    vec3 near = min(a, b);
    vec3 far = max(a, b);
    float t = max(max(near.x, near.y), near.z);
    n = t == near.x ? vec3(1.0, 0.0, 0.0) : t == near.y ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    return t > 0.0 && t < min(min(far.x, far.y), far.z) ? t : 1e9;
}

// The shop without a trade of its own: plain wall with a poster, a low table with goods or a short rack, per bay of
// 1.4 m. Never shelves from wall to wall: from the street those read as a bookcase (#1973).
vec3 room_display(vec2 c, float seed, float detail) {
    float bay = floor(c.x / 1.4);
    float x = fract(c.x / 1.4);
    float kind = room_hash(bay + seed, 24.0);
    float tone = room_hash(bay + seed, 25.0);
    vec3 wall = ROOM_WALLS[int(room_hash(seed, 26.0) * 7.99)];
    vec3 cloth = ROOM_FABRIC[int(tone * 7.99)] + 0.12;
    vec3 col = wall;
    if (kind < 0.35) {
        // one large poster
        if (abs(x - 0.5) < 0.24 && abs(c.y - 1.45) < 0.45) {
            col = abs(x - 0.5) > 0.21 || abs(c.y - 1.45) > 0.4 ? vec3(0.2, 0.17, 0.14) : c.y < 1.3 + 0.3 * tone ? cloth : vec3(0.88, 0.85, 0.76);
        }
    } else if (kind < 0.7) {
        // a table with a few large things on it
        float item = floor(x * 3.0);
        float h = room_hash(item + bay * 7.0 + seed, 27.0);
        if (c.y < 0.8) {
            col = c.y > 0.72 ? vec3(0.62, 0.46, 0.28) : abs(x - 0.5) < 0.42 ? vec3(0.34, 0.24, 0.15) : wall;
        } else if (c.y < 0.95 + 0.4 * h && abs(fract(x * 3.0) - 0.5) < 0.18 + 0.14 * h) {
            col = ROOM_FABRIC[int(h * 7.99)] + 0.18;
        }
    } else if (abs(x - 0.5) < 0.4 && c.y < 1.75) {
        // a short rack: two boards with room between the goods
        float row = floor(c.y / 0.62);
        float fy = fract(c.y / 0.62);
        float h = room_hash(floor(x * 2.5) + row * 13.0 + bay * 5.0 + seed, 28.0);
        col = fy < 0.07 ? vec3(0.78, 0.75, 0.68) : h > 0.25 && fy < 0.3 + 0.4 * h && abs(fract(x * 2.5) - 0.5) < 0.3 ? mix(cloth, vec3(0.85, 0.78, 0.6), h) : wall * 0.9;
    }
    return mix(mix(wall, cloth, 0.15), col, detail);
}

// rows of goods on shelves; c in metres along the wall and above the floor
vec3 room_goods(vec2 c, float seed, float detail, int style) {
    if (style == 0) {
        return room_display(c, seed, detail);
    }
    if (style == STYLE_CLOTHES) {
        // garments on two rails
        float hanger = floor(c.x / 0.16);
        float fy = mod(c.y, 1.05);
        float r = room_hash(hanger + floor(c.y / 1.05) * 31.0 + seed, 9.0);
        vec3 cloth = ROOM_FABRIC[int(r * 7.99)] + 0.08;
        vec3 col = fy > 0.95 ? vec3(0.5) : fy > 0.2 + 0.25 * r && abs(fract(c.x / 0.16) - 0.5) < 0.4 ? cloth : vec3(0.62, 0.58, 0.52);
        return mix(vec3(0.5, 0.4, 0.36), col, detail);
    }
    if (style == STYLE_SCREENS) {
        vec2 cell = fract(c / vec2(0.75, 0.55));
        float r = room_hash(floor(c.x / 0.75) + floor(c.y / 0.55) * 41.0 + seed, 9.0);
        float screen = step(abs(cell.x - 0.5), 0.4) * step(abs(cell.y - 0.5), 0.32);
        return mix(vec3(0.3, 0.32, 0.36), mix(vec3(0.72, 0.73, 0.75), mix(vec3(0.12, 0.3, 0.55), vec3(0.45, 0.6, 0.75), r), screen), detail);
    }
    if (style == STYLE_SALON) {
        // mirrors over a shelf with bottles
        float mirror = step(abs(fract(c.x / 1.1) - 0.5), 0.32) * step(0.95, c.y) * step(c.y, 2.0);
        vec3 col = mix(vec3(0.82, 0.8, 0.76), vec3(0.62, 0.74, 0.8), mirror);
        return mix(vec3(0.7, 0.68, 0.66), c.y < 0.9 && fract(c.x / 1.1) < 0.7 && c.y > 0.75 ? vec3(0.4, 0.25, 0.2) : col, detail);
    }
    float row = floor(c.y / 0.42);
    float fy = fract(c.y / 0.42);
    float item = floor(c.x / 0.21 + row * 0.37);
    float h = room_hash(item + row * 57.0 + seed, 9.0);
    vec3 goods = 0.3 + 0.65 * vec3(fract(h * 3.7), fract(h * 5.3 + 0.2), fract(h * 9.1 + 0.5));
    if (style == STYLE_FOOD) {
        // loaves, sausages and trays
        goods = mix(vec3(0.62, 0.38, 0.16), vec3(0.88, 0.68, 0.34), h);
    } else if (style == STYLE_FLOWERS) {
        goods = fy < 0.22 ? vec3(0.2, 0.42, 0.18) : mix(ROOM_FABRIC[int(h * 7.99)] + 0.25, vec3(0.3, 0.55, 0.22), step(0.7, fract(h * 13.0)));
    } else if (style == STYLE_BOOKS) {
        float spine = room_hash(floor(c.x / 0.06) + row * 71.0 + seed, 9.0);
        goods = mix(vec3(0.24), ROOM_FABRIC[int(spine * 7.99)] + 0.06, 0.9);
    }
    vec3 col = fy < 0.1 ? vec3(0.75, 0.72, 0.66) : fy < 0.35 + 0.5 * h && fract(c.x / 0.21 + row * 0.37) > 0.1 ? goods : vec3(0.3, 0.25, 0.2);
    return mix(vec3(0.5, 0.42, 0.34), col, detail);
}

// An adult standing sideways or facing the street, p in metres from between the feet.
float room_person(vec2 p, float tall) {
    p /= tall / 1.75;
    float head = step(length((p - vec2(0.0, 1.62)) * vec2(1.1, 0.95)), 0.125);
    float torso = step(abs(p.x), mix(0.15, 0.24, smoothstep(0.95, 1.38, p.y))) * step(0.88, p.y) * step(p.y, 1.47)
        * step(length(vec2(max(abs(p.x) - 0.13, 0.0), max(p.y - 1.36, 0.0))), 0.12);
    float legs = step(abs(abs(p.x) - 0.075), 0.062) * step(0.0, p.y) * step(p.y, 0.9);
    return max(head, max(torso, legs));
}

// ray: in room space (x along the pane, y up, z into the house, z > 0), at: the point on the pane, x from the left
// wall and y above the floor, size: width and height of the room. detail: 1 near by, 0 when a room is a few pixels.
// Returns the sRGB colour of what is seen; lamp: how much of it the lamp of the room reaches.
vec3 room_view(vec3 ray, vec2 at, vec2 size, float seed, int kind, RoomFront front, float detail, bool person, out float lamp) {
    float depth = kind == ROOM_SHOP ? 4.6 : kind == ROOM_CAFE ? 4.2 : kind == ROOM_OFFICE ? 4.8 : kind == ROOM_HALL ? 7.0 : 3.2 + room_hash(seed, 1.0) * 1.2;
    float h1 = room_hash(seed, 2.0);
    float h2 = room_hash(seed, 3.0);
    float h3 = room_hash(seed, 4.0);
    float h4 = room_hash(seed, 5.0);
    vec3 wall = kind == ROOM_OFFICE ? vec3(0.72, 0.74, 0.76) : kind == ROOM_CAFE
        ? mix(vec3(0.74, 0.40, 0.28), vec3(0.40, 0.60, 0.52), step(0.5, h1)) : ROOM_WALLS[int(h1 * 7.99)];
    // the colours of the room one can walk into
    wall = mix(wall, front.wall.rgb, front.wall.a);
    vec3 fabric = mix(ROOM_FABRIC[int(h2 * 7.99)], front.accent.rgb, front.accent.a);
    vec3 wood = mix(vec3(0.34, 0.21, 0.11), vec3(0.68, 0.52, 0.32), h3);

    // the flat tone of a room too small to see into
    vec3 flat_tone = mix(wall, fabric, 0.2) * 0.8;
    lamp = 0.85;
    if (detail <= 0.0) {
        return flat_tone;
    }

    ray.z = max(ray.z, 0.04);
    vec3 d = vec3(abs(ray.x) < 1e-4 ? 1e-4 : ray.x, abs(ray.y) < 1e-4 ? 1e-4 : ray.y, ray.z);
    vec3 o = vec3(at, 0.0);
    vec3 id = 1.0 / d;
    float tx = (d.x > 0.0 ? size.x - o.x : -o.x) * id.x;
    float ty = (d.y > 0.0 ? size.y - o.y : -o.y) * id.y;
    float tz = depth * id.z;
    float t = max(min(tz, min(tx, ty)), 0.0);
    vec3 p = o + d * t;
    // the middle of the room's back wall, where the furniture stands, kept off the side walls
    float cx = size.x * 0.5 + (h4 - 0.5) * 0.4 * max(size.x - 2.4, 0.0);
    int plan = int(room_hash(seed, 6.0) * 3.99);

    vec3 col;
    if (t == tz) {
        col = wall;
        if (kind == ROOM_SHOP) {
            col = p.y < 2.1 ? room_goods(p.xy, seed, detail, front.style) : p.y < 2.45 ? fabric : wall;
        } else if (kind == ROOM_HALL) {
            // pilasters and tall panels
            float bay = abs(fract(p.x / 1.6) - 0.5);
            col = bay > 0.42 ? wall * 1.12 : bay < 0.28 && p.y > 0.8 && p.y < 2.6 ? wall * 0.72 : wall;
        } else if (kind == ROOM_CAFE) {
            // bottles on glass shelves behind the bar, a chalkboard above
            if (p.y > 1.15 && p.y < 2.0) {
                float bottle = room_hash(floor(p.x / 0.13) + floor(p.y / 0.42) * 31.0 + seed, 10.0);
                col = fract(p.y / 0.42) < 0.08 ? wood * 1.3 : step(abs(fract(p.x / 0.13) - 0.5), 0.27) * step(fract(p.y / 0.42), 0.35 + 0.4 * bottle) > 0.5
                    ? mix(vec3(0.35, 0.6, 0.3), vec3(0.85, 0.55, 0.2), bottle) : vec3(0.16, 0.11, 0.08);
            } else if (abs(p.x - cx) < 0.7 && p.y > 2.12 && p.y < 2.65) {
                col = vec3(0.09, 0.11, 0.1) + 0.6 * step(0.72, fract(p.y * 9.0)) * step(abs(p.x - cx), 0.5 * fract(floor(p.y * 9.0) * 0.37) + 0.1);
            }
            // wooden panelling up to the backs of the chairs
            if (p.y < 1.1) {
                col = wood * (p.y > 1.02 || fract(p.x / 0.35) < 0.08 ? 1.5 : 1.0);
            }
        } else if (kind == ROOM_OFFICE) {
            // cupboards and a whiteboard
            col = p.y < 1.0 && fract(p.x / 0.6) > 0.04 ? vec3(0.55, 0.57, 0.6) : col;
            if (abs(p.x - cx) < 0.75 && p.y > 1.15 && p.y < 2.0) {
                col = vec3(0.93) - 0.45 * step(0.8, fract(p.y * 7.0)) * step(fract(p.x * 2.3), 0.6) * detail;
            }
        } else {
            // two pictures side by side, one of them bigger
            float second = step(cx + (h2 - 0.5) * 0.6, p.x);
            vec2 art = abs(p.xy - vec2(cx + (h2 - 0.5) * 0.6 + (second - 0.5) * 0.85, 1.55 + 0.12 * second))
                    - mix(vec2(0.3 + 0.1 * h3, 0.3 + 0.1 * h4), vec2(0.2, 0.26), second);
            if (max(art.x, art.y) < 0.0 && plan != 1) {
                col = max(art.x, art.y) > -0.04 ? vec3(0.18, 0.13, 0.08) : mix(ROOM_FABRIC[int(h3 * 7.99)], ROOM_WALLS[int(h4 * 7.99)], step(1.6, p.y + (p.x - cx) * (h1 - 0.5)));
            }
            if (plan == 1 && p.y > 0.9 && p.y < 2.35 && p.x > cx - 1.3 && p.x < cx + 1.3) {
                // kitchen: cupboards on the wall over tiles
                col = p.y > 1.55 ? (fract((p.x - cx) / 0.52) < 0.06 ? wood * 0.5 : mix(wood, vec3(0.86, 0.86, 0.82), step(0.5, h2)))
                    : fract(p.x / 0.15) < 0.08 || fract(p.y / 0.15) < 0.08 ? vec3(0.62) : vec3(0.87, 0.89, 0.86);
            }
            // a shelf with books and vases high up in a study, seen from the street below
            if (plan == 3 && p.y > 1.98 && p.y < 2.34 && abs(p.x - cx) < 1.0) {
                float thing = room_hash(floor(p.x / 0.11) + seed, 16.0);
                if (p.y < 2.02) {
                    col = wood * 0.7;
                } else if (thing > 0.4 && p.y < 2.02 + 0.3 * thing && abs(fract(p.x / 0.11) - 0.5) < 0.4) {
                    col = mix(col, ROOM_FABRIC[int(fract(thing * 7.3) * 7.99)], detail);
                }
            }
            // a door to the hall
            float door = abs(p.x - (h4 > 0.5 ? 0.55 : size.x - 0.55));
            if (plan == 3 && door < 0.45 && p.y < 2.05) {
                col = door > 0.39 || p.y > 1.99 ? vec3(0.9, 0.88, 0.82) : wood * 0.8;
            }
        }
    } else if (t == ty && d.y < 0.0) {
        if (kind == ROOM_SHOP || kind == ROOM_HALL) {
            col = mix(vec3(0.66, 0.62, 0.55), vec3(0.5, 0.47, 0.43), mod(floor(p.x * 2.0) + floor(p.z * 2.0), 2.0) * detail);
        } else if (kind == ROOM_CAFE) {
            col = mix(vec3(0.3, 0.2, 0.13), vec3(0.16, 0.1, 0.07), step(0.5, fract(p.x * 4.0)) * detail);
        } else if (kind == ROOM_OFFICE) {
            col = vec3(0.33, 0.35, 0.4);
        } else {
            col = wood * (0.85 + 0.15 * step(0.5, fract(p.x * 5.0)));
            // a rug
            if (abs(p.x - cx) < 1.0 && abs(p.z - depth * 0.55) < 0.8) {
                col = fabric * (abs(p.x - cx) > 0.82 ? 0.7 : 1.0);
            }
        }
    } else if (t == ty) {
        col = vec3(0.9, 0.88, 0.83);
        if (kind == ROOM_OFFICE || kind == ROOM_SHOP) {
            // rows of ceiling panels
            float panel = step(abs(fract(p.x / 1.5) - 0.5), 0.32) * step(abs(fract(p.z / 1.3) - 0.5), 0.14);
            col = mix(vec3(0.72), vec3(1.5), panel);
        }
    } else {
        col = wall * 0.82;
        if (kind == ROOM_CAFE && p.y < 1.1) {
            col = wood * (p.y > 1.02 ? 1.3 : 0.85);
        }
        // framed pictures, menus and mirrors along the side walls: what an oblique look into a window sees
        if (kind != ROOM_SHOP && kind != ROOM_HALL && p.y > 1.15 && p.y < 2.05) {
            float slot = floor(p.z / 0.85);
            float h = room_hash(slot + seed + step(0.0, d.x) * 19.0, 17.0);
            vec2 q = vec2(abs(fract(p.z / 0.85) - 0.5) * 0.85, abs(p.y - 1.55 - 0.15 * h));
            if (h > 0.3 && q.x < 0.3 && q.y < 0.2 + 0.2 * h) {
                col = q.x > 0.26 || q.y > 0.16 + 0.2 * h ? wood * 0.6 : ROOM_FABRIC[int(fract(h * 9.7) * 7.99)] + 0.12;
            }
        }
        if (kind == ROOM_SHOP && p.y < 2.1) {
            col = room_goods(vec2(p.z, p.y), seed + 17.0, detail, front.style) * 0.9;
        } else if (kind == ROOM_HOME && plan == 3 && abs(p.z - depth * 0.6) < 0.45 && p.y < 2.0 && (d.x > 0.0) == (h2 > 0.5)) {
            // bookcase
            float book = room_hash(floor(p.z / 0.07) + floor(p.y / 0.4) * 41.0 + seed, 11.0);
            col = fract(p.y / 0.4) < 0.1 || fract(p.y / 0.4) > 0.45 + 0.45 * book ? wood * 0.7 : mix(vec3(0.3), ROOM_FABRIC[int(book * 7.99)], detail);
        }
    }

    // two pieces of furniture, per kind of room
    vec3 a0, a1, b0, b1;
    vec3 ca, cb;
    if (kind == ROOM_SHOP) {
        a0 = vec3(cx - 1.0, 0.0, depth - 1.5);
        a1 = vec3(cx + 1.0, 1.0, depth - 0.9);
        ca = fabric;
        float side = h2 > 0.5 ? size.x * 0.2 : size.x * 0.8;
        b0 = vec3(side - 0.45, 0.0, 0.7);
        b1 = vec3(side + 0.45, 0.75 + 0.35 * h3, 1.3);
        cb = wood;
    } else if (kind == ROOM_HALL) {
        // two benches
        a0 = vec3(cx - 1.4, 0.0, depth * 0.4);
        a1 = vec3(cx + 1.4, 0.45, depth * 0.4 + 0.45);
        ca = wood;
        b0 = vec3(cx - 1.4, 0.0, depth * 0.65);
        b1 = vec3(cx + 1.4, 0.45, depth * 0.65 + 0.45);
        cb = wood;
    } else if (kind == ROOM_CAFE) {
        a0 = vec3(cx - 1.5, 0.0, depth - 1.2);
        a1 = vec3(cx + 1.5, 1.08, depth - 0.7);
        ca = wood;
        b0 = vec3(cx - 0.9 + h2, 0.68, 0.9);
        b1 = vec3(cx - 0.2 + h2, 0.74, 1.6);
        cb = vec3(0.75, 0.68, 0.55);
    } else if (kind == ROOM_OFFICE) {
        a0 = vec3(cx - 1.4, 0.68, depth * 0.45);
        a1 = vec3(cx + 1.4, 0.76, depth * 0.45 + 0.8);
        ca = vec3(0.7, 0.62, 0.48);
        // the screen on the desk
        b0 = vec3(cx - 0.75 + h2, 0.82, depth * 0.45 + 0.35);
        b1 = vec3(cx - 0.15 + h2, 1.2, depth * 0.45 + 0.4);
        cb = vec3(0.3, 0.52, 0.8);
    } else if (plan == 0) {
        // sofa: seat and back
        a0 = vec3(cx - 1.0, 0.0, depth - 0.95);
        a1 = vec3(cx + 1.0, 0.45, depth - 0.1);
        b0 = vec3(cx - 1.0, 0.0, depth - 0.35);
        b1 = vec3(cx + 1.0, 0.95, depth - 0.05);
        ca = fabric;
        cb = fabric * 0.85;
    } else if (plan == 1) {
        // kitchen: a counter and a table with a cloth
        a0 = vec3(cx - 1.3, 0.0, depth - 0.6);
        a1 = vec3(cx + 1.3, 0.9, depth);
        ca = mix(wood, vec3(0.82, 0.82, 0.8), step(0.5, h2));
        b0 = vec3(cx - 0.6, 0.0, depth * 0.45);
        b1 = vec3(cx + 0.5, 0.75, depth * 0.45 + 0.7);
        cb = wood * 1.1;
    } else if (plan == 2) {
        // bedroom: bed and headboard or wardrobe
        a0 = vec3(cx - 0.8, 0.0, depth - 2.0);
        a1 = vec3(cx + 0.8, 0.5, depth);
        ca = mix(fabric, vec3(0.92), 0.45);
        float side = h4 > 0.5 ? 0.05 : size.x - 0.75;
        b0 = vec3(side, 0.0, depth - 0.65);
        b1 = vec3(side + 0.7, 2.1, depth);
        cb = wood;
    } else {
        // study: a desk and an armchair
        a0 = vec3(cx - 0.7, 0.0, depth - 0.6);
        a1 = vec3(cx + 0.7, 0.75, depth);
        ca = wood;
        float side = h2 > 0.5 ? size.x * 0.25 : size.x * 0.75;
        b0 = vec3(side - 0.4, 0.0, depth * 0.45);
        b1 = vec3(side + 0.4, 0.85, depth * 0.45 + 0.7);
        cb = fabric;
    }
    vec3 n;
    float ta = room_box(o, id, a0, a1, n);
    if (ta < t) {
        t = ta;
        col = ca * (n.y > 0.5 ? 1.15 : n.x > 0.5 ? 0.65 : 0.95);
    }
    float tb = room_box(o, id, b0, b1, n);
    if (tb < t) {
        t = tb;
        col = cb * (n.y > 0.5 ? 1.15 : n.x > 0.5 ? 0.65 : 0.95);
    }

    // a floor or hanging lamp: the light of the room in the evening
    float lz = depth - 0.45;
    vec2 lp = vec2(h3 > 0.5 ? 0.45 : size.x - 0.45, 1.45);
    if (kind == ROOM_CAFE) {
        // a row of pendants over the bar
        lz = depth - 0.95;
        lp = vec2((floor((o.x + d.x * lz * id.z) / 0.9) + 0.5) * 0.9, 2.05);
    }
    float tl = lz * id.z;
    if (kind == ROOM_HOME || kind == ROOM_CAFE) {
        vec2 q = o.xy + d.xy * tl - lp;
        if (tl < t) {
            float shade = step(abs(q.x), 0.14 - q.y * 0.35) * step(abs(q.y), 0.13);
            float stem = step(abs(q.x), 0.015) * (kind == ROOM_CAFE ? step(0.0, q.y) : step(q.y, 0.0));
            if (shade > 0.5) {
                col = vec3(1.6, 1.25, 0.75);
                t = tl;
            } else if (stem > 0.5) {
                col = vec3(0.12);
                t = tl;
            }
        }
    }
    if (kind == ROOM_HOME || kind == ROOM_CAFE) {
        // a lamp hanging from the ceiling in the middle of the room: what you see from the street
        float hz = depth * 0.42;
        float th = hz * id.z;
        vec2 q = o.xy + d.xy * th - vec2(size.x * (0.35 + 0.3 * h3), size.y - 0.5);
        if (th < t) {
            if (abs(q.y) < 0.12 && abs(q.x) < 0.24 - q.y * 0.8) {
                col = q.y < -0.07 ? vec3(1.5, 1.3, 0.9) : fabric * 1.15;
                t = th;
            } else if (abs(q.x) < 0.012 && q.y > 0.0) {
                col = vec3(0.15);
                t = th;
            }
        }
    }
    // a chair by the window: a back, two legs and the seat, in shops a stand with goods
    float wz = 0.7;
    float gz = depth * 0.25;
    float tg = gz * id.z;
    if (tg < t && (kind == ROOM_HOME || kind == ROOM_CAFE) && h2 > 0.35) {
        vec2 q = o.xy + d.xy * tg - vec2(size.x * (h4 > 0.5 ? 0.68 : 0.32), 0.0);
        float crown = length((q - vec2(0.0, 1.15)) * vec2(1.3, 0.8)) / (0.3 + 0.05 * sin(atan(q.y - 1.15, q.x) * 7.0));
        if (crown < 1.0 && h1 > 0.3) {
            col = mix(vec3(0.16, 0.34, 0.14), vec3(0.34, 0.55, 0.22), step(0.0, q.y - 1.15 - q.x * 0.8));
            t = tg;
        } else if (abs(q.x) < 0.17 && q.y < 0.45) {
            col = vec3(0.68, 0.36, 0.22);
            t = tg;
        } else if (abs(q.x) < 0.018 && q.y < 1.4) {
            col = vec3(0.22, 0.17, 0.12);
            t = tg;
        } else if (h1 <= 0.3 && q.y > 1.3 && q.y < 1.62 && abs(q.x) < 0.24 - (q.y - 1.3) * 0.4) {
            col = vec3(1.0, 0.86, 0.6);
            t = tg;
        }
    }
    float tw = wz * id.z;
    if (tw < t && kind != ROOM_OFFICE && kind != ROOM_HALL) {
        vec2 q = o.xy + d.xy * tw - vec2(size.x * (h4 > 0.5 ? 0.3 : 0.72), 0.0);
        if (kind == ROOM_SHOP) {
            if (abs(q.x) < 0.45 && q.y < 0.9) {
                col = q.y > 0.6 && abs(fract(q.x / 0.18) - 0.5) < 0.36 ? mix(fabric, vec3(0.95, 0.8, 0.3), step(0.5, fract(q.x * 2.7 + h1))) : wood * 1.1;
                t = tw;
            }
        } else if (abs(abs(q.x) - 0.2) < 0.03 && q.y < 1.02 || abs(q.x) < 0.23 && (abs(q.y - 0.48) < 0.035 || abs(q.y - 0.96) < 0.07)) {
            col = wood * 0.75;
            t = tw;
        }
    }
    vec3 hit = o + d * t;
    lamp = 0.45 + 0.75 / (1.0 + 0.35 * dot(hit - vec3(lp, lz), hit - vec3(lp, lz)));
    if (kind == ROOM_OFFICE || kind == ROOM_SHOP || kind == ROOM_HALL) {
        lamp = 0.95;
    }

    // corners catch less light
    col *= 1.0 - 0.28 * clamp(hit.z / depth, 0.0, 1.0);
    // and the edges where walls, floor and ceiling meet, so the shape of the room reads
    vec3 edge = min(hit, vec3(size, depth) - hit);
    float second = max(min(edge.x, edge.y), min(max(edge.x, edge.y), edge.z));
    col *= 0.72 + 0.28 * smoothstep(0.0, 0.45, second);

    if (person) {
        float pz = depth * (0.22 + 0.3 * h4);
        float tp = pz * id.z;
        vec2 q = o.xy + d.xy * tp - vec2(size.x * (0.28 + 0.44 * room_hash(seed, 12.0)), 0.0);
        if (tp < t && room_person(q, 1.68 + 0.18 * h2) > 0.5) {
            col = vec3(0.07, 0.055, 0.06);
        }
    }
    return mix(flat_tone, col, detail);
}

// What hangs right behind the glass. q: the pane as 0..1, w and h: its size in metres. Returns rgb and cover.
vec4 room_dressing(vec2 q, float w, float h, float seed, int kind, float detail) {
    if (kind == ROOM_HALL) {
        return vec4(0.0);
    }
    float roll = room_hash(seed, 13.0);
    float tone = room_hash(seed, 14.0);
    vec3 cloth = tone < 0.4 ? vec3(0.9, 0.87, 0.78) : ROOM_FABRIC[int(room_hash(seed, 15.0) * 7.99)];
    float side = min(q.x, 1.0 - q.x) * w;
    if (kind == ROOM_HOME) {
        if (roll < 0.34) {
            // curtains drawn aside, tied back below the middle
            float width = 0.2 * w * (1.0 - 0.45 * exp(-pow((q.y - 0.38) * 5.0, 2.0)));
            float fold = 0.82 + 0.18 * sin(side * 60.0) * detail;
            return vec4(cloth * fold, step(side, width));
        }
        if (roll < 0.48) {
            // venetian blind, lowered part of the way
            float low = 0.15 + 0.6 * tone;
            float slat = fract(q.y * h / 0.075);
            return vec4(vec3(0.84, 0.82, 0.76) * (0.75 + 0.3 * slat), step(low, q.y) * mix(0.75, step(0.3, slat), detail));
        }
        if (roll < 0.58) {
            // roller blind
            return vec4(cloth * 0.9, step(0.35 + 0.45 * tone, q.y));
        }
        if (roll < 0.74) {
            // net curtain over the lower half, sometimes with a plant on the sill
            float net = step(q.y, 0.34) * (0.2 + 0.14 * step(0.5, fract(side * 12.0)) * detail);
            if (tone < 0.5) {
                vec2 from_pot = vec2((q.x - 0.2 - 1.2 * tone) * w, q.y * h - 0.26);
                float leaf = length(from_pot) / (0.12 + 0.03 * sin(atan(from_pot.y, from_pot.x) * 6.0));
                if (leaf < 1.0) {
                    return vec4(mix(vec3(0.14, 0.3, 0.12), vec3(0.3, 0.5, 0.2), step(0.0, from_pot.y - from_pot.x * 0.6)), 1.0);
                }
                if (abs(from_pot.x) < 0.07 && q.y * h < 0.17) {
                    return vec4(0.66, 0.34, 0.2, 1.0);
                }
            }
            return vec4(vec3(0.92), net);
        }
    } else if (kind == ROOM_OFFICE && roll < 0.35) {
        // vertical blinds
        return vec4(vec3(0.74, 0.76, 0.78) * (0.8 + 0.25 * fract(side / 0.12)), mix(0.6, step(0.4, fract(q.x * w / 0.12)), detail) * step(0.2 + 0.5 * tone, q.y));
    } else if (kind == ROOM_CAFE && roll < 0.5) {
        // cafe curtain on a brass rod
        float y = q.y * h;
        if (abs(y - 0.72) < 0.018) {
            return vec4(0.8, 0.62, 0.25, 1.0);
        }
        return vec4(cloth * (0.82 + 0.18 * sin(side * 55.0) * detail), step(y, 0.72));
    }
    return vec4(0.0);
}

// Whether the lamp of this room is on, 0..1. The one rule for every quality level and distance: it follows from the
// seed of the window and the shared clock only.
// the share of lit windows per kind of building over the day (nightrules.js)
global uniform float gde_hour;

float lit_part(float h, float a, float va, float b, float vb, float so_far) {
    return h >= a && h < b ? mix(va, vb, (h - a) / (b - a)) : so_far;
}

float lit_share(int kind, float h) {
    float share = 0.3;
    if (kind == ROOM_HOME) {
        share = lit_part(h, 0.0, 0.32, 1.0, 0.24, share);
        share = lit_part(h, 1.0, 0.24, 3.0, 0.14, share);
        share = lit_part(h, 3.0, 0.14, 5.0, 0.14, share);
        share = lit_part(h, 5.0, 0.14, 6.5, 0.3, share);
        share = lit_part(h, 6.5, 0.3, 8.0, 0.15, share);
        share = lit_part(h, 8.0, 0.15, 17.0, 0.25, share);
        share = lit_part(h, 17.0, 0.25, 18.5, 0.5, share);
        share = lit_part(h, 18.5, 0.5, 20.0, 0.7, share);
        share = lit_part(h, 20.0, 0.7, 22.5, 0.62, share);
        share = lit_part(h, 22.5, 0.62, 24.0, 0.32, share);
    } else if (kind == ROOM_SHOP) {
        share = lit_part(h, 0.0, 0.12, 1.0, 0.05, share);
        share = lit_part(h, 1.0, 0.05, 6.0, 0.05, share);
        share = lit_part(h, 6.0, 0.05, 8.0, 0.8, share);
        share = lit_part(h, 8.0, 0.8, 18.0, 0.9, share);
        share = lit_part(h, 18.0, 0.9, 21.0, 0.7, share);
        share = lit_part(h, 21.0, 0.7, 22.5, 0.25, share);
        share = lit_part(h, 22.5, 0.25, 24.0, 0.12, share);
    } else if (kind == ROOM_CAFE) {
        share = lit_part(h, 0.0, 0.7, 2.0, 0.5, share);
        share = lit_part(h, 2.0, 0.5, 4.0, 0.1, share);
        share = lit_part(h, 4.0, 0.1, 11.0, 0.2, share);
        share = lit_part(h, 11.0, 0.2, 16.0, 0.6, share);
        share = lit_part(h, 16.0, 0.6, 19.0, 0.95, share);
        share = lit_part(h, 19.0, 0.95, 24.0, 0.7, share);
    } else {
        share = lit_part(h, 0.0, 0.04, 5.0, 0.03, share);
        share = lit_part(h, 5.0, 0.03, 7.0, 0.4, share);
        share = lit_part(h, 7.0, 0.4, 9.0, 0.75, share);
        share = lit_part(h, 9.0, 0.75, 17.0, 0.7, share);
        share = lit_part(h, 17.0, 0.7, 19.0, 0.3, share);
        share = lit_part(h, 19.0, 0.3, 22.0, 0.12, share);
        share = lit_part(h, 22.0, 0.12, 24.0, 0.04, share);
    }
    return share;
}

float room_lit(float seed, int kind, int light, float night) {
    if (light == 1) {
        // closed, or nobody awake
        return 0.0;
    }
    float roll = room_hash(seed, 20.0);
    // somebody there: nearly every window of the house
    float share = light == 2 ? 0.85 : lit_share(kind == ROOM_HALL ? ROOM_OFFICE : kind, gde_hour);
    // every room has its own moment to switch on
    return step(roll, share) * smoothstep(0.05 + 0.4 * roll / share, 0.2 + 0.4 * roll / share, night);
}

// Colour and strength of the lamp: no two windows of a street alike, and most of them warm and low, so that a lit
// window reads as a room and not as a white rectangle.
vec3 room_lamp(float seed, int kind) {
    float tone = room_hash(seed, 22.0);
    float power = room_hash(seed, 23.0);
    if (kind == ROOM_HOME && tone > 0.92) {
        // a television
        return vec3(0.3, 0.45, 0.9) * 0.8;
    }
    if (kind == ROOM_OFFICE) {
        return mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.64), step(0.7, tone)) * (0.4 + 0.45 * power);
    }
    // candlelight and amber shades up to a bright kitchen
    vec3 warm = tone < 0.4 ? mix(vec3(1.0, 0.42, 0.13), vec3(1.0, 0.56, 0.22), tone * 2.5)
            : mix(vec3(1.0, 0.58, 0.25), vec3(1.0, 0.8, 0.52), (tone - 0.4) / 0.52);
    return warm * (kind == ROOM_SHOP ? 0.75 + 0.25 * power : 0.35 + 0.65 * power * power);
}

// The whole pane: what is behind the glass as emitted light (linear), by day the daylight that falls into the room,
// in the evening the lamp of the rooms that are lit. ray in room space, night the clock's 0..1.
vec3 room_light(vec3 ray, vec2 at, vec2 size, vec2 pane_q, vec2 pane_size, float seed, int kind, RoomFront front, float detail, float night) {
    float lit = room_lit(seed, kind, front.light, night);
    bool person = lit > 0.5 && room_hash(seed, 21.0) < (kind == ROOM_CAFE ? 0.45 : 0.2);
    float lamp;
    vec3 seen = room_view(ray, at, size, seed, kind, front, detail, person, lamp);
    vec4 dressing = detail > 0.0 ? room_dressing(pane_q, pane_size.x, pane_size.y, seed, kind, detail) : vec4(0.0);
    vec3 inside = pow(max(mix(seen, dressing.rgb, dressing.a), vec3(0.0)), vec3(2.2));
    vec3 lamp_colour = room_lamp(seed, kind);
    // cloth near the glass takes the lamp from behind
    float reach = mix(lamp, 0.55, dressing.a);
    float day = 1.0 - smoothstep(0.05, 0.6, night);
    // shops and cafes keep their lights on by day
    float open = front.light == 1 ? 0.0 : kind == ROOM_SHOP ? 0.3 : kind == ROOM_CAFE ? 0.35 : 0.0;
    float sun = mix(mix(0.6, 0.72, dressing.a), 0.015, 1.0 - day) + open * day;
    // the light hangs high in a room: the glass is brighter at the top than at the sill
    float fall = mix(0.6, 1.15, smoothstep(0.0, 1.0, pane_q.y));
    return inside * (vec3(sun) + lamp_colour * lit * reach * fall * (kind == ROOM_SHOP ? 2.1 : 1.6));
}
