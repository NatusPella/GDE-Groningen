// Canal and open water (game/js/water3d.js): depth by the distance to the bank, a foam line, duckweed and floating
// leaves, ripples drifting along the canal, a low swell, the houses of a quay in it, boat wakes and rings in the rain.
// COLOR of near tiles: rg = flow direction, b = distance to the bank (0..10 m), a = 128 + 1 ditch + 2 quay.
// Coarse tiles and tiles baked before have alpha 0: open deep water.
shader_type spatial;

#include "res://Atmosphere/atmosphere.gdshaderinc"
#include "res://Nature/wind.gdshaderinc"

// boats under way: east and south in render space, heading, speed
// how far the tide lifts the sea (TideView)
global uniform float gde_tide;
// seconds of the swell, the same clock as VehicleModels/Swell.cs. It wraps after 20 pi seconds, so everything that moves
// here goes round a whole number of times in that: CLOCK(n) is n * 0.1 radians a second, TURNS(n) is n rounds per wrap.
// TIME is not used: it rolls over after an hour and every wave would jump.
global uniform float gde_wave_time;
#define CLOCK(n) (gde_wave_time * (float(n) * 0.1))
#define TURNS(n) fract(gde_wave_time * (float(n) / 62.831853))
// strength of the light pattern on the bottom: none at night, under cloud or on the lowest level
global uniform float gde_caustics;
// The wave trains run one fixed way, the summer south-westerly. The wind of the day turns a little every tick, and its
// direction times a position kilometres from the origin threw the phase of a wave about from frame to frame.
const vec2 PREVAILING = vec2(0.76, 0.65);
global uniform vec4 gde_wake0;
global uniform vec4 gde_wake1;
global uniform vec4 gde_wake2;
global uniform vec4 gde_wake3;

varying vec2 world;
varying vec2 render;
varying flat int flags;
varying float up;

// the boxes of the hand made halls (building.gdshader): no canal where a stair goes down through it
uniform vec4 cut_a[32];
uniform vec4 cut_b[32];
uniform int cut_n = 0;

void vertex() {
    render = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
    world = render + gde_origin;
    up = (MODEL_MATRIX * vec4(VERTEX, 1.0)).y;
    int code = int(round(COLOR.a * 255.0));
    flags = code >= 128 ? code - 128 : -1;
    // the sea: flag 4 of the near tiles, 4 alone on the coarse ones
    if (code == 4 || (flags >= 0 && (flags & 4) != 0)) {
        VERTEX.y += gde_tide;
    }
    if (code >= 128) {
        // no swell at the bank, where it would open a gap, nor far out, where the triangles are too large for it
        float shore = COLOR.b * 10.0;
        float room = smoothstep(0.5, 2.0, shore) * (1.0 - smoothstep(6.0, 9.0, shore));
        float high = (0.06 + 0.04 * min(gde_rain, 1.0)) * room;
        VERTEX.y += (sin(dot(world, vec2(0.55, 0.3)) + gde_wave_time * 1.4) + sin(dot(world, vec2(-0.25, 0.7)) + gde_wave_time * 1.1)) * 0.5 * high;
    }
}

vec2 slope(vec2 p, vec2 direction, float frequency, float phase) {
    return direction * cos(dot(p, direction) * frequency + phase);
}

// noise is not periodic: its field circles instead of sliding away, which never jumps and never grows large
vec2 circling(float phase, float radius) {
    return vec2(cos(phase), sin(phase)) * radius;
}

// the net of bright lines that the ripples focus on a shallow bottom
float caustics(vec2 p) {
    float a = gde_noise(p * 1.7 + circling(CLOCK(4), 1.0));
    float b = gde_noise(p * 1.9 - circling(CLOCK(5), 0.8) + 11.0);
    return pow(1.0 - abs(a - b), 9.0);
}

vec2 rings(vec2 p) {
    vec2 cell = floor(p);
    float roll = gde_fract_hash(cell);
    float age = fract(TURNS(82) + roll * 7.0);
    vec2 from = fract(p) - 0.5 - (vec2(roll, gde_fract_hash(cell + 3.0)) - 0.5) * 0.4;
    float r = length(from);
    float wave = sin((r - age * 0.45) * 55.0) * smoothstep(0.08, 0.0, abs(r - age * 0.45)) * (1.0 - age);
    return from / max(r, 0.001) * wave;
}

// foam of one wake: two arms opening behind the boat and the churned water right astern
float wake(vec4 boat, inout vec2 n) {
    if (boat.w < 0.5) {
        return 0.0;
    }
    vec2 ahead = vec2(cos(boat.z), sin(boat.z));
    vec2 rel = render - boat.xy;
    float behind = -dot(rel, ahead);
    float side = dot(rel, vec2(-ahead.y, ahead.x));
    float reach = 6.0 + boat.w * 5.0;
    if (behind < -1.0 || behind > reach) {
        return 0.0;
    }
    float fade = (1.0 - smoothstep(reach * 0.4, reach, behind)) * clamp(boat.w / 4.0, 0.2, 1.0);
    float arm = abs(side) - (0.9 + max(behind, 0.0) * 0.34);
    float line = smoothstep(0.7, 0.0, abs(arm));
    float churn = smoothstep(1.4, 0.2, abs(side)) * smoothstep(reach * 0.45, 0.0, behind);
    n += vec2(-ahead.y, ahead.x) * sign(side) * sin(arm * 5.0 - CLOCK(60)) * smoothstep(2.0, 0.0, abs(arm)) * fade * 0.12;
    return max(line, churn) * fade * (0.55 + 0.45 * gde_noise(world * 3.0 + circling(CLOCK(20), 1.5)));
}

void fragment() {
    for (int i = 0; i < cut_n; i++) {
        vec2 d = render - cut_a[i].xy;
        if (abs(dot(d, cut_a[i].zw)) < cut_b[i].x && abs(dot(d, vec2(-cut_a[i].w, cut_a[i].z))) < cut_b[i].y
            && up < cut_b[i].z && up > cut_b[i].w) {
            discard;
        }
    }
    float calm = clamp(1.3 - length(fwidth(world)) * 1.5, 0.0, 1.0);
    bool known = flags >= 0;
    bool ditch = known && (flags & 1) != 0;
    bool quay = known && (flags & 2) != 0;
    float shore = known ? COLOR.b * 10.0 : 10.0;
    vec2 flow = known ? COLOR.rg * 2.0 - 1.0 : vec2(0.0);

    // two layers drift with the wind, each fading out where it jumps back. One direction for all water: the direction of
    // the bank flips sense from vertex to vertex, which sheared the pattern into streaks running against each other.
    float ph0 = TURNS(3);
    float ph1 = fract(ph0 + 0.5);
    float cross_fade = abs(ph0 * 2.0 - 1.0);
    vec2 wind_dir = gde_wind.xy;
    vec2 drift = wind_dir * 5.0;
    float r0 = gde_noise((world - drift * ph0) * 0.9);
    float r1 = gde_noise((world - drift * ph1) * 0.9 + 17.0);
    float ripple = mix(r0, r1, cross_fade);

    // bent wave trains: straight ones crossing each other make a lattice of glints
    vec2 bent = world + (vec2(gde_noise(world * 0.13), gde_noise(world * 0.11 + 31.0)) - 0.5) * 6.0;
    vec2 n = slope(bent, PREVAILING, 1.1, -CLOCK(13)) * 0.035 + slope(bent, vec2(-0.42, 0.91), 1.7, CLOCK(10)) * 0.03
        + slope(bent, vec2(0.6, -0.8), 3.4, CLOCK(21)) * 0.015;
    n += (vec2(ripple, gde_noise(world * 1.9 + circling(CLOCK(3), 1.2))) - 0.5) * 0.09;
    // a swell that only the light shows, more of it out on wide water
    n += slope(world, PREVAILING, 0.27, -CLOCK(11)) * 0.05 * smoothstep(6.0, 10.0, shore) * (0.5 + gde_wind.w);
    if (gde_rain > 0.05) {
        n += rings(world * 1.6) * gde_rain * 0.35;
    }
    float wash = wake(gde_wake0, n) + wake(gde_wake1, n) + wake(gde_wake2, n) + wake(gde_wake3, n);
    n *= calm;

    vec3 colour = mix(vec3(0.025, 0.068, 0.04), vec3(0.0033, 0.018, 0.0144), smoothstep(0.3, 9.0, shore));
    // the bottom shimmers through where it is shallow
    float shallow = 1.0 - smoothstep(0.2, 2.5, shore);
    colour = mix(colour, vec3(0.07, 0.075, 0.035) * (0.6 + 0.8 * gde_noise(world * 2.3)), shallow * 0.55 * calm);
    if (gde_caustics > 0.01 && shallow > 0.0 && calm > 0.0) {
        colour += vec3(0.16, 0.17, 0.09) * caustics(world) * shallow * calm * gde_caustics * gde_cloud_shade(world);
    }
    float glow = 0.0;
    vec3 lamp = vec3(0.0);
    if (quay) {
        // the houses along the quay stand in the water, broken up by the ripples; at night their windows and lanterns
        float near = 1.0 - smoothstep(2.0, 7.5, shore);
        // measured along an axis of the map, not along the bank: the bank direction changes a little from vertex to vertex,
        // and times a position kilometres from the origin that made stripes of houses that raced along the quay
        float along = (abs(flow.x) >= abs(flow.y) ? world.x : world.y) + (ripple - 0.5) * 1.6 + sin(shore * 3.0 + CLOCK(17)) * 0.15;
        float house = floor(along / 6.0);
        colour = mix(colour, mix(vec3(0.06, 0.02, 0.012), vec3(0.09, 0.075, 0.055), step(0.6, gde_fract_hash(vec2(house, 3.0)))), near * 0.45);
        float window = floor(along / 1.5);
        float lit = step(0.7, gde_fract_hash(vec2(window, 9.0))) * smoothstep(0.42, 0.18, abs(fract(along / 1.5) - 0.5));
        float broken = step(0.35, fract(shore * 0.9 + ripple * 1.3 - TURNS(13)));
        lamp += vec3(1.0, 0.6, 0.25) * lit * broken * near * 0.7;
        float lantern = smoothstep(0.7, 0.1, abs(fract(along / 28.0) - 0.5) * 28.0);
        lamp += vec3(1.0, 0.68, 0.32) * lantern * (1.0 - smoothstep(5.0, 10.0, shore)) * (0.5 + 0.5 * broken) * 1.4;
        glow = smoothstep(0.25, 0.6, gde_night);
    }

    float foam = 0.0;
    float weed = 0.0;
    float leaf = 0.0;
    if (known) {
        float edge = 1.0 - smoothstep(1.0, 7.0, shore);
        // surf only on the sea: along a canal the line showed as white stripes wherever water areas overlap
        foam = (flags & 4) != 0 ? (1.0 - smoothstep(0.0, 0.45 + 0.5 * ripple, shore)) * (0.25 + 0.2 * ripple) : 0.0;
        // duckweed gathers along the bank and covers much of a still ditch
        float patches = gde_noise(world * 0.12) * (0.55 + 0.45 * edge) + gde_noise(world * 2.5) * 0.08;
        weed = smoothstep(ditch ? 0.5 : 0.7, ditch ? 0.56 : 0.74, patches) * (ditch ? 1.0 : edge);
        // boats keep a quayed canal open: only loose bits right against the wall, or it looked like a lawn on the water
        if (quay && !ditch) {
            weed *= (1.0 - smoothstep(0.3, 1.3, shore)) * smoothstep(0.5, 0.62, gde_noise(world * 7.0)) * 0.7;
        }
        // leaves bob to and fro on the wind; sliding them along made all of them jump back at once
        vec2 float_at = (world - wind_dir * sin(CLOCK(2)) * 0.6) * 2.2;
        leaf = step(0.992, gde_fract_hash(floor(float_at))) * smoothstep(0.32, 0.18, length(fract(float_at) - 0.5)) * edge * calm;
    }
    colour = mix(colour, vec3(0.485, 0.533, 0.429), clamp(foam + wash, 0.0, 1.0));
    colour = mix(colour, vec3(0.11, 0.212, 0.025) * (0.8 + 0.35 * gde_noise(world * 5.0)), weed * 0.9);
    colour = mix(colour, mix(vec3(0.107, 0.033, 0.006), vec3(0.265, 0.147, 0.013), gde_fract_hash(floor(world * 2.2))), leaf);

    float cover = max(weed, leaf);
    float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0) * (1.0 - cover);
    ALBEDO = mix(colour, colour * 0.4, fresnel) * gde_cloud_shade(world);
    ROUGHNESS = max(mix(0.06, 0.2, gde_rain) + (1.0 - calm) * 0.15, max(cover, clamp(wash, 0.0, 1.0)) * 0.8);
    SPECULAR = 0.6 * (1.0 - cover);
    METALLIC = fresnel * 0.5;
    EMISSION = lamp * glow * (1.0 - cover) * (0.6 + 0.4 * ripple);
    NORMAL = normalize((VIEW_MATRIX * vec4(n.x, 1.0, n.y, 0.0)).xyz);
}
