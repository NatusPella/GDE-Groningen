// The rich particles of ParticlePool: every one is emitted by hand. CUSTOM = (life, drag, rise, gravity); the basis
// of the emission carries (start size, end size, stretch), (floor height, delay, 0).
shader_type particles;
render_mode keep_data, disable_force, disable_velocity;

void start() {
    // a slot that nobody filled
    if (CUSTOM.x <= 0.0) {
        ACTIVE = false;
    }
    USERDATA1 = vec4(TRANSFORM[0].xyz, TRANSFORM[1].x);
    // x: age, y: opacity at birth
    USERDATA2 = vec4(-TRANSFORM[1].y, COLOR.a, 0.0, 0.0);
    TRANSFORM[0] = vec4(0.0);
    TRANSFORM[1] = vec4(0.0);
    TRANSFORM[2] = vec4(0.0);
}

void process() {
    float life = CUSTOM.x;
    USERDATA2.x += DELTA;
    float age = USERDATA2.x;
    if (age >= life) {
        ACTIVE = false;
    }
    if (age < 0.0) {
        COLOR.a = 0.0;
    } else {
        float step_time = min(DELTA, age);
        float drag = CUSTOM.y;
        VELOCITY *= exp(-drag * step_time);
        VELOCITY.y += (CUSTOM.z - CUSTOM.w) * step_time;
        TRANSFORM[3].xyz += VELOCITY * step_time;
        float ground = USERDATA1.w;
        if (TRANSFORM[3].y < ground) {
            TRANSFORM[3].y = ground;
            // what falls bounces and loses most of its speed
            VELOCITY = vec3(VELOCITY.x * 0.6, abs(VELOCITY.y) * 0.3, VELOCITY.z * 0.6);
        }
        float t = clamp(age / life, 0.0, 1.0);
        float size = mix(USERDATA1.x, USERDATA1.y, 1.0 - (1.0 - t) * (1.0 - t));
        float stretch = USERDATA1.z;
        float speed = length(VELOCITY);
        vec3 up = vec3(0.0, size, 0.0);
        if (stretch > 0.0 && speed > 0.2) {
            up = VELOCITY / speed * size * (1.0 + stretch * speed);
        }
        TRANSFORM[0] = vec4(size, 0.0, 0.0, 0.0);
        TRANSFORM[1] = vec4(up, 0.0);
        TRANSFORM[2] = vec4(0.0, 0.0, size, 0.0);
        COLOR.a = USERDATA2.y * min(1.0, t * 8.0) * (1.0 - t) * (1.0 - t * 0.3);
    }
}
