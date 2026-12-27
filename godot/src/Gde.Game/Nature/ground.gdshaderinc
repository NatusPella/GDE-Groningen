// Patches in green ground (game/js/grass.js FILL_COLOR): dry, moss, bare earth, litter and mowing stripes, by the kind
// of ground the baker painted (Gde.World.GreenKinds).

float gde_ground_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gde_fract_hash(i), gde_fract_hash(i + vec2(1.0, 0.0)), f.x),
        mix(gde_fract_hash(i + vec2(0.0, 1.0)), gde_fract_hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

bool gde_is(vec3 rgb, vec3 bytes) {
    vec3 d = abs(rgb * 255.0 - bytes);
    return d.r + d.g + d.b < 3.0;
}

// rgb: the vertex colour as painted; colour: linear albedo, changed in place
void gde_green_ground(vec3 rgb, vec2 p, float close_up, inout vec3 colour) {
    // dry, moss, worn, litter and mowing per kind
    vec4 k = vec4(0.55, 0.5, 0.2, 0.0);
    float mow = 0.6;
    if (gde_is(rgb, vec3(147.0, 150.0, 121.0))) {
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
        // a field: furrows and clods rather than grass
        colour *= 0.85 + 0.3 * gde_ground_noise(p * 0.6) * close_up;
        return;
    } else if (gde_is(rgb, vec3(131.0, 162.0, 80.0))) {
        k = vec4(0.7, 0.3, 0.1, 0.0);
        mow = 0.15;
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
        colour = mix(colour, vec3(0.078, 0.06, 0.022) * (0.7 + 0.6 * gde_fract_hash(floor(p * 7.0))), leaves * 0.65);
    }
    // mowing stripes of 5 m, gone where they would shimmer
    float turn = gde_fract_hash(floor(p / 250.0)) * 3.14;
    float stripe = smoothstep(-0.3, 0.3, sin(dot(p, vec2(-sin(turn), cos(turn))) / 5.0 * 3.14159)) - 0.5;
    colour *= 1.0 + stripe * 0.13 * mow * clamp(1.4 - length(fwidth(p)) * 0.3, 0.0, 1.0);
}
