// Sky: gradient, sun and its glow, moon, stars, drifting summer clouds and the rainbow after a shower.
shader_type sky;

uniform vec3 zenith : source_color;
uniform vec3 horizon : source_color;
uniform vec3 ground : source_color;
uniform vec3 glow : source_color;
uniform float glow_strength;
uniform vec3 sun_colour : source_color;
uniform vec3 sun_direction;
uniform vec3 moon_direction;
uniform float night;
uniform float cover;
uniform float clouds_on;
// high wisps and light along the cloud edges (Hoog and Ultra)
uniform float cloud_detail;
global uniform vec2 gde_sky_offset;
uniform float rainbow;
global uniform float gde_sky_flash;
// 0 new, 0.5 full
uniform float moon_phase = 0.5;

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

vec3 shade_grey(vec3 c) {
    return vec3(dot(c, vec3(0.3, 0.55, 0.15)));
}

void sky() {
    vec3 d = EYEDIR;
    float up = max(d.y, 0.0);
    vec3 colour = mix(horizon, zenith, pow(up, 0.55));
    float to_sun = max(dot(d, sun_direction), 0.0);
    // warm glow along the horizon on the side of the sun
    colour = mix(colour, glow, glow_strength * pow(to_sun, 4.0) * (1.0 - smoothstep(0.0, 0.5, up)));
    colour += sun_colour * pow(to_sun, 64.0) * 0.25 * (1.0 - night) * (1.0 - cover);
    colour += sun_colour * smoothstep(0.99965, 0.9999, dot(d, sun_direction)) * 8.0 * (1.0 - night) * (1.0 - cover);

    if (night > 0.01) {
        if (dot(d, moon_direction) > 0.999) {
            vec3 side = normalize(cross(moon_direction, vec3(0.0, 1.0, 0.0)));
            vec2 q = vec2(dot(d, side), dot(d, cross(side, moon_direction))) / 0.02;
            float disc = smoothstep(1.05, 0.9, length(q));
            float limb = cos(moon_phase * TAU) * sqrt(max(0.0, 1.0 - q.y * q.y));
            float lit = moon_phase < 0.5 ? smoothstep(limb - 0.08, limb + 0.08, q.x) : 1.0 - smoothstep(-limb - 0.08, -limb + 0.08, q.x);
            colour += vec3(0.85, 0.9, 1.0) * disc * (0.04 + 0.96 * lit) * night * (1.0 - cover);
        }
        if (!AT_CUBEMAP_PASS && d.y > 0.02) {
            vec2 grid = vec2(atan(d.z, d.x), d.y * 1.6) * 90.0;
            vec2 cell = floor(grid);
            float star = step(0.985, hash(cell)) * smoothstep(0.22, 0.05, length(fract(grid) - 0.5));
            colour += vec3(star * night * (1.0 - cover) * smoothstep(0.02, 0.2, d.y) * (0.4 + 0.8 * hash(cell + 7.0)));
        }
    }

    if (rainbow > 0.01 && d.y > 0.0) {
        // 42 degrees round the point opposite the sun
        float angle = degrees(acos(clamp(dot(d, -sun_direction), -1.0, 1.0)));
        float band = (angle - 40.2) / 2.4;
        if (band > 0.0 && band < 1.0) {
            vec3 hue = clamp(abs(mod((1.0 - band) * 4.5 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
            colour += hue * rainbow * sin(band * PI) * 0.22;
        }
    }

    if (clouds_on > 0.5 && d.y > 0.0) {
        vec2 p = d.xz / (d.y + 0.12) * 1.3 + gde_sky_offset;
        float n = noise(p) * 0.55 + noise(p * 2.3) * 0.27 + noise(p * 5.1) * 0.12;
        if (!AT_CUBEMAP_PASS) n += noise(p * 11.0) * 0.06;
        float edge = mix(0.72, 0.15, cover);
        float body = smoothstep(edge, edge + 0.22, n) * smoothstep(0.0, 0.14, d.y);
        vec3 lit = mix(horizon, sun_colour, 0.55) * mix(1.05, 0.18, night);
        vec3 shade = mix(zenith, horizon, 0.6) * mix(0.85, 0.5, cover);
        vec3 cloud = mix(lit, shade, smoothstep(edge + 0.1, edge + 0.5, n));
        cloud += glow * glow_strength * pow(to_sun, 3.0) * 0.5;
        if (cloud_detail > 0.5) {
            // the side of a heap that faces the sun is lighter than the side away from it
            vec2 sunward = p + sun_direction.xz * 0.22;
            float ahead = noise(sunward) * 0.55 + noise(sunward * 2.3) * 0.27 + noise(sunward * 5.1) * 0.12;
            float facing = clamp((noise(p) * 0.55 + noise(p * 2.3) * 0.27 + noise(p * 5.1) * 0.12 - ahead) * 3.5, -1.0, 1.0);
            cloud = mix(cloud, facing > 0.0 ? lit * 1.12 : shade * 0.9, abs(facing) * 0.5);
            // a silver lining on the thin edges round the sun
            float thin = 1.0 - smoothstep(edge + 0.04, edge + 0.26, n);
            cloud += sun_colour * thin * pow(to_sun, 8.0) * 0.9 * (1.0 - night) * (1.0 - cover);
            // thin streaks far above, drifting at their own pace
            vec2 h = d.xz / (d.y + 0.3) * 0.9 + gde_sky_offset * 0.45;
            h = vec2(h.x * 0.8 + h.y * 0.6, h.y * 0.8 - h.x * 0.6);
            float wisp = noise(h * vec2(0.9, 5.0) + noise(h * 2.0) * 1.3) * 0.65 + noise(h * vec2(2.3, 12.0)) * 0.35;
            wisp = smoothstep(0.55, 0.9, wisp) * smoothstep(0.35, 0.75, noise(h * 0.6 + 4.0)) * smoothstep(0.03, 0.25, d.y);
            colour = mix(colour, lit, wisp * 0.45 * (1.0 - cover) * (1.0 - 0.7 * night));
        }
        colour = mix(colour, cloud, body * 0.92);
    }
    colour = mix(colour, mix(horizon, shade_grey(horizon), 0.6) * 0.85, cover * cover * 0.6);
    colour = mix(colour, ground, smoothstep(0.0, -0.08, d.y));
    COLOR = colour + vec3(0.7, 0.75, 0.9) * gde_sky_flash * 0.8;
}
