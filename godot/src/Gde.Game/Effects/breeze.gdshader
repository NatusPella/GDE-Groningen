// Leaves, petals and fluff drifting on the wind of the day. The tumbling after the MIT shader
// "Wind Driven Falling Particles" of Profesor Shader (addons/falling_leaves, with its licence), rewritten for this
// game: our own wind (gde_wind), speeds in metres a second, world coordinates and leaves that come to rest.
shader_type particles;

global uniform vec4 gde_wind;

uniform vec3 box_emit_size = vec3(36.0, 6.0, 36.0);
// the height of the ground round the player
uniform float ground_y = -100000.0;

uint hash(uint x) {
	x = ((x >> uint(16)) ^ x) * uint(73244475);
	x = ((x >> uint(16)) ^ x) * uint(73244475);
	return (x >> uint(16)) ^ x;
}

float rand_from_seed(inout uint seed) {
	seed = hash(seed + uint(1));
	return float(seed % uint(65536)) / 65535.0;
}

mat3 turn(vec3 axis, float angle) {
	float c = cos(angle);
	float s = sin(angle);
	vec3 t = (1.0 - c) * axis;
	return mat3(
		vec3(c + t.x * axis.x, t.x * axis.y + s * axis.z, t.x * axis.z - s * axis.y),
		vec3(t.y * axis.x - s * axis.z, c + t.y * axis.y, t.y * axis.z + s * axis.x),
		vec3(t.z * axis.x + s * axis.y, t.z * axis.y - s * axis.x, c + t.z * axis.z));
}

void start() {
	uint seed = hash(NUMBER + uint(1) + RANDOM_SEED);
	if (RESTART_POSITION) {
		vec3 at = (vec3(rand_from_seed(seed), rand_from_seed(seed), rand_from_seed(seed)) - 0.5) * box_emit_size;
		float size = 0.7 + rand_from_seed(seed) * 0.6;
		mat3 basis = turn(vec3(0.0, 1.0, 0.0), rand_from_seed(seed) * TAU) * turn(vec3(1.0, 0.0, 0.0), rand_from_seed(seed) - 0.5);
		TRANSFORM = mat4(vec4(basis[0] * size, 0.0), vec4(basis[1] * size, 0.0), vec4(basis[2] * size, 0.0),
			vec4(EMISSION_TRANSFORM[3].xyz + at, 1.0));
	}
	// mostly green leaves, some blossom petals and some fluff: it is summer
	float kind = rand_from_seed(seed);
	vec3 tint = kind < 0.3 ? vec3(0.36, 0.52, 0.16) : kind < 0.55 ? vec3(0.55, 0.68, 0.24) : kind < 0.66 ? vec3(0.72, 0.70, 0.30)
		: kind < 0.8 ? vec3(0.98, 0.93, 0.90) : kind < 0.9 ? vec3(0.95, 0.68, 0.74) : vec3(0.96, 0.95, 0.88);
	COLOR = vec4(tint, 1.0);
	CUSTOM = vec4(0.0, rand_from_seed(seed), rand_from_seed(seed), rand_from_seed(seed));
	VELOCITY = vec3(0.0);
}

void process() {
	CUSTOM.x += DELTA;
	float age = clamp(CUSTOM.x / LIFETIME, 0.0, 1.0);
	COLOR.a = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.85, 1.0, age));
	if (TRANSFORM[3].y <= ground_y + 0.04) {
		// lies where it landed
		TRANSFORM[3].y = ground_y + 0.04;
		VELOCITY = vec3(0.0);
	} else {
		vec2 dir = length(gde_wind.xy) > 0.01 ? normalize(gde_wind.xy) : vec2(0.76, 0.64);
		// gusts roll over the land, like in the trees
		float gust = 0.55 + 0.45 * sin(dot(TRANSFORM[3].xz, dir) * 0.09 - TIME * 1.3);
		float blow = (0.6 + gde_wind.w * 6.0) * gust * (0.6 + 0.8 * CUSTOM.y);
		float flutter = sin(TIME * (1.6 + CUSTOM.z * 2.0) + CUSTOM.w * TAU);
		vec3 wanted = vec3(dir.x, 0.0, dir.y) * blow + vec3(-dir.y, 0.0, dir.x) * flutter * 0.5;
		wanted.y = -0.45 - 0.35 * CUSTOM.w + flutter * 0.35;
		VELOCITY = mix(VELOCITY, wanted, min(DELTA * 1.5, 1.0));
		vec3 axis = normalize(vec3(CUSTOM.y - 0.5, 0.3, CUSTOM.z - 0.5));
		mat3 spin = turn(axis, DELTA * (1.0 + 2.5 * CUSTOM.w) * (0.6 + 0.4 * gust));
		TRANSFORM[0].xyz = spin * TRANSFORM[0].xyz;
		TRANSFORM[1].xyz = spin * TRANSFORM[1].xyz;
		TRANSFORM[2].xyz = spin * TRANSFORM[2].xyz;
	}
}
