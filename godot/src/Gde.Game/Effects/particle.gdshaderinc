// One quad per particle, moved entirely on the GPU. The instance basis carries the parameters:
// x = (life, drag, rise), y = (start size, end size, gravity), z = (stretch along the velocity, birth). The custom data
// is the velocity. The birth is not in there: OpenGL keeps that as half floats, too coarse for a clock.
uniform float now;
uniform vec3 tint : source_color = vec3(1.0);

varying float alpha;

void vertex() {
    float life = MODEL_MATRIX[0].x;
    float age = now - MODEL_MATRIX[2].y;
    if (age < 0.0 || age >= life) {
        alpha = 0.0;
        VERTEX = vec3(0.0);
    } else {
        float t = age / life;
        float drag = MODEL_MATRIX[0].y;
        float rise = MODEL_MATRIX[0].z;
        float gravity = MODEL_MATRIX[1].z;
        float stretch = MODEL_MATRIX[2].x;
        vec3 velocity = INSTANCE_CUSTOM.xyz;
        float decay = exp(-drag * age);
        float travel = drag > 0.01 ? (1.0 - decay) / drag : age;
        vec3 p = MODEL_MATRIX[3].xyz + velocity * travel;
        p.y += drag > 0.01 ? rise / drag * (age - travel) : 0.5 * rise * age * age;
        p.y -= 0.5 * gravity * age * age;
        p.y = max(p.y, MODEL_MATRIX[3].y - 0.3);
        float size = mix(MODEL_MATRIX[1].x, MODEL_MATRIX[1].y, 1.0 - (1.0 - t) * (1.0 - t));
        vec3 centre = (VIEW_MATRIX * vec4(p, 1.0)).xyz;
        vec2 corner = VERTEX.xy * size;
        if (stretch > 0.0) {
            vec3 now_velocity = velocity * decay - vec3(0.0, gravity * age, 0.0);
            vec2 along = (VIEW_MATRIX * vec4(now_velocity, 0.0)).xy;
            float speed = length(along);
            along = speed > 0.001 ? along / speed : vec2(1.0, 0.0);
            corner = along * corner.x * (1.0 + stretch * speed) + vec2(-along.y, along.x) * corner.y;
        }
        VERTEX = centre + vec3(corner, 0.0);
        alpha = COLOR.a * min(1.0, t * 8.0) * (1.0 - t) * (1.0 - t * 0.3);
    }
    NORMAL = vec3(0.0, 0.0, 1.0);
}

void fragment() {
    float r = length(UV * 2.0 - 1.0);
    ALPHA = alpha * smoothstep(1.0, 0.3, r);
    ALBEDO = pow(COLOR.rgb, vec3(2.2)) * tint;
}
