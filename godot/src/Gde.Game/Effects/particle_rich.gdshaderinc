// One quad per particle. The process shader puts the size in the length of the x axis, and for a streak (sparks,
// water) a longer y axis along its way.
uniform sampler2D depth_picture : hint_depth_texture, filter_nearest, repeat_disable;
uniform vec3 tint : source_color = vec3(1.0);
// metres over which a puff fades into what it touches
uniform float softness = 0.5;

varying flat float seed;

void vertex() {
    float across = length(MODEL_MATRIX[0].xyz);
    float along_length = length(MODEL_MATRIX[1].xyz);
    vec3 centre = (VIEW_MATRIX * vec4(MODEL_MATRIX[3].xyz, 1.0)).xyz;
    vec2 corner = VERTEX.xy * across;
    if (along_length > across * 1.05) {
        vec2 along = (VIEW_MATRIX * vec4(MODEL_MATRIX[1].xyz, 0.0)).xy;
        float l = length(along);
        along = l > 0.0001 ? along / l : vec2(0.0, 1.0);
        corner = along * VERTEX.y * along_length + vec2(along.y, -along.x) * VERTEX.x * across;
    }
    VERTEX = centre + vec3(corner, 0.0);
    NORMAL = vec3(0.0, 0.0, 1.0);
    seed = float(INSTANCE_ID % 251);
}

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

void fragment() {
    float r = length(UV * 2.0 - 1.0);
    vec3 colour = COLOR.rgb;
#ifdef GLOW
    float a = COLOR.a * smoothstep(1.0, 0.25, r);
#else
    float cloud = noise(UV * 3.5 + seed * 1.7) * 0.65 + noise(UV * 8.0 + seed * 3.1) * 0.35;
    float a = COLOR.a * smoothstep(1.0, 0.25, r + (cloud - 0.5) * 1.5) * (0.55 + 0.9 * cloud);
    // the sun on the top of the cloud, shade underneath
    colour *= 0.78 + 0.4 * (1.0 - UV.y) + 0.18 * (cloud - 0.5);
#endif
    float raw = textureLod(depth_picture, SCREEN_UV, 0.0).r;
    vec4 behind = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, raw, 1.0);
    a *= clamp((VERTEX.z - behind.z / behind.w) / softness, 0.0, 1.0);
    ALPHA = clamp(a, 0.0, 1.0);
    ALBEDO = pow(colour, vec3(2.2)) * tint;
}
