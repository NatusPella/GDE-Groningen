// Patches in green ground (game/js/grass.js FILL_COLOR): dry, moss, bare earth, litter and mowing stripes, by the kind
// of ground the baker painted (Gde.World.GreenKinds).

float gde_ground_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gde_corner_hash(i), gde_corner_hash(i + vec2(1.0, 0.0)), f.x),
        mix(gde_corner_hash(i + vec2(0.0, 1.0)), gde_corner_hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

bool gde_is(vec3 rgb, vec3 bytes) {
    vec3 d = abs(rgb * 255.0 - bytes);
    return d.r + d.g + d.b < 3.0;
}

// how much of a detail of this size (metres) is left at this pixel size: gone before it shimmers
float gde_seen(float size, float pixel) {
    return clamp(2.0 - 2.5 * pixel / size, 0.0, 1.0);
}

// a line of the given half width every "every" metres along v, softened to the pixel
float gde_line(float v, float every, float half_width, float pixel) {
    float d = abs(fract(v / every) - 0.5) * every;
    return (1.0 - smoothstep(half_width - pixel * 0.5, half_width + pixel, d)) * clamp(2.0 - pixel / half_width * 0.5, 0.0, 1.0);
}

// patches of 30 and 110 m: fresh and tired grass, seen kilometres away
vec3 gde_grass_wide(vec2 p) {
    float wide = gde_ground_noise(p * 0.033 + 19.0) * 0.6 + gde_ground_noise(p * 0.009 + 5.0) * 0.4;
    return mix(vec3(0.82, 0.9, 0.86), vec3(1.2, 1.12, 0.84), smoothstep(0.25, 0.75, wide));
}

// the large colour of a meadow, for the tufts on it: the same patches as the ground under them
vec3 gde_grass_tone(vec2 p) {
    float yellow = smoothstep(0.5, 0.85, gde_ground_noise(p * 0.11 + 7.3)) * 0.6;
    return gde_grass_wide(p) * mix(vec3(1.0), vec3(1.06, 1.04, 0.82), yellow);
}

// blades, clumps and patches, so that no grass is one green plane, near or far
void gde_grass_detail(vec2 p, float pixel, inout vec3 colour) {
    colour *= gde_grass_wide(p);
    // fluffy clumps of one to three metres
    float clump = gde_ground_noise(p * 0.55) * 0.55 + gde_ground_noise(p * 1.45 + 9.0) * 0.45;
    colour *= 1.0 + (clump - 0.5) * 0.55 * gde_seen(1.2, pixel);
    // blades: short strokes that lie differently from patch to patch, 17 to the metre across: gone before a pixel holds
    // one of them, else the grass sparkles as soon as the camera moves
    float lie = gde_ground_noise(p * 0.3) * 6.0;
    vec2 along = vec2(cos(lie), sin(lie));
    float blade = gde_ground_noise(vec2(dot(p, along) * 4.0, dot(p, vec2(-along.y, along.x)) * 17.0));
    colour *= 1.0 + (blade - 0.5) * 0.7 * gde_seen(0.07, pixel);
}

// the drains and wheel tracks of pasture, running along the parcel (rows.y across)
void gde_pasture_detail(vec2 p, vec2 rows, float pixel, inout vec3 colour) {
    float v = rows.y + gde_ground_noise(p * 0.09) * 1.2;
    float drain = gde_line(v, 17.0, 0.45, pixel);
    float lip = gde_line(v, 17.0, 1.15, pixel) - drain;
    colour = mix(colour, colour * vec3(0.5, 0.62, 0.55), drain * 0.85);
    colour *= 1.0 + 0.18 * max(lip, 0.0);
    float t = v + 6.0;
    float wheels = gde_line(t - 0.9, 34.0, 0.24, pixel) + gde_line(t + 0.9, 34.0, 0.24, pixel);
    colour = mix(colour, colour * vec3(1.35, 1.12, 0.8), wheels * 0.55);
}

// a ploughed or sown field: furrows, drill strips, tramlines and clods, along the parcel
void gde_field_detail(vec2 p, vec2 rows, float pixel, inout vec3 colour) {
    float wide = gde_ground_noise(p * 0.04 + 3.0) * 0.65 + gde_ground_noise(p * 0.012) * 0.35;
    colour *= 0.8 + 0.42 * smoothstep(0.2, 0.8, wide);
    float v = rows.y + gde_ground_noise(rows * vec2(0.07, 0.5)) * 0.25;
    colour *= 1.0 + 0.38 * sin(v * 6.2832 / 0.9) * gde_seen(0.45, pixel);
    // drill strips of 3 m, still seen where the furrows are not
    colour *= 1.0 + (gde_fract_hash(vec2(floor(rows.y / 3.0), 7.0)) - 0.5) * 0.2 * gde_seen(3.0, pixel);
    float t = rows.y + 4.0;
    float wheels = gde_line(t - 0.95, 24.0, 0.3, pixel) + gde_line(t + 0.95, 24.0, 0.3, pixel);
    colour *= 1.0 - 0.34 * wheels;
    colour *= 1.0 + (gde_ground_noise(p * 3.5) - 0.5) * 0.5 * gde_seen(0.25, pixel);
}

// rgb: the vertex colour as painted; colour: linear albedo, changed in place
void gde_green_ground(vec3 rgb, vec2 p, vec2 rows, float close_up, inout vec3 colour) {
    float pixel = length(fwidth(p));
    // dry, moss, worn, litter and mowing per kind
    vec4 k = vec4(0.55, 0.5, 0.2, 0.0);
    float mow = 0.6;
    if (gde_is(rgb, vec3(147.0, 150.0, 121.0))) {
        // bare land: yards and everything nothing else is known of, mostly rough grass
        gde_grass_detail(p, pixel, colour);
        return;
    } else if (gde_is(rgb, vec3(111.0, 154.0, 70.0))) {
        k = vec4(0.45, 0.6, 0.3, 0.0);
        mow = 0.8;
    } else if (gde_is(rgb, vec3(135.0, 160.0, 78.0))) {
        k = vec4(0.9, 0.3, 0.05, 0.0);
        mow = 0.0;
    } else if (gde_is(rgb, vec3(79.0, 107.0, 52.0))) {
        k = vec4(0.1, 1.0, 0.15, 1.0);
        mow = 0.0;
    } else if (gde_is(rgb, vec3(122.0, 154.0, 88.0))) {
        k = vec4(0.35, 0.5, 0.15, 0.0);
        mow = 0.7;
    } else if (gde_is(rgb, vec3(102.0, 128.0, 76.0))) {
        k = vec4(0.2, 0.6, 0.05, 0.15);
        mow = 1.0;
    } else if (gde_is(rgb, vec3(138.0, 154.0, 92.0))) {
        k = vec4(0.8, 0.3, 0.75, 0.0);
        mow = 0.2;
    } else if (gde_is(rgb, vec3(168.0, 144.0, 88.0))) {
        gde_field_detail(p, rows, pixel, colour);
        return;
    } else if (gde_is(rgb, vec3(131.0, 162.0, 80.0))) {
        k = vec4(0.7, 0.3, 0.1, 0.0);
        mow = 0.15;
    }
    gde_grass_detail(p, pixel, colour);
    // pasture and meadow
    if (gde_is(rgb, vec3(131.0, 162.0, 80.0)) || gde_is(rgb, vec3(135.0, 160.0, 78.0))) {
        gde_pasture_detail(p, rows, pixel, colour);
    }
    float n3 = gde_ground_noise(p * 0.47 + 3.1);
    float n2 = gde_ground_noise(p * 0.11 + 7.3);
    colour *= mix(vec3(1.0), vec3(1.06, 1.04, 0.82), smoothstep(0.5, 0.85, n2) * 0.6);
    float dry = smoothstep(0.6, 0.8, gde_ground_noise(p * 0.075 + 13.0) * 0.65 + n3 * 0.35) * k.x;
    colour = mix(colour, vec3(0.332, 0.301, 0.087), dry * 0.6);
    float moss = smoothstep(0.58, 0.78, gde_ground_noise(p * 0.21 + 31.0) * 0.75 + n3 * 0.25) * k.y;
    colour = mix(colour, vec3(0.044, 0.102, 0.024), moss * 0.5);
    float worn = smoothstep(0.7, 0.86, gde_ground_noise(p * 0.06 + 50.0) * 0.6 + (1.0 - n3) * 0.25 + n2 * 0.15) * k.z;
    colour = mix(colour, vec3(0.147, 0.102, 0.058) * (0.85 + 0.3 * n3), worn * 0.8);
    if (k.w > 0.0) {
        float leaves = smoothstep(0.4, 0.75, gde_ground_noise(p * 0.3 + 70.0) * 0.6 + gde_ground_noise(p * 2.1) * 0.4) * k.w;
        colour = mix(colour, vec3(0.078, 0.06, 0.022) * (0.7 + 0.6 * mix(0.5, gde_fract_hash(floor(p * 7.0)), gde_seen(0.14, pixel))), leaves * 0.65);
    }
    // mowing stripes of 5 m, gone where they would shimmer
    float turn = gde_fract_hash(floor(p / 250.0)) * 3.14;
    float stripe = smoothstep(-0.3, 0.3, sin(dot(p, vec2(-sin(turn), cos(turn))) / 5.0 * 3.14159)) - 0.5;
    colour *= 1.0 + stripe * 0.13 * mow * clamp(1.4 - length(fwidth(p)) * 0.3, 0.0, 1.0);
}
