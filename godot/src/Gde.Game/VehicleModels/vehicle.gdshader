shader_type spatial;

// Surfaces and motions as in MeshBuilder.cs; per instance state as packed by Models.Pack.

uniform float night = 0.0;
instance uniform vec4 state = vec4(12566463.0, 0.0, 0.0, 1.0);

varying flat vec3 paint;
varying flat int surface;
varying flat int lights;
varying vec3 model_at;

float hash(vec3 p) {
	return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

vec2 turn(vec2 p, float a) {
	return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
}

void vertex() {
	vec4 s = INSTANCE_CUSTOM.a > 0.5 ? INSTANCE_CUSTOM : state;
	paint = vec3(floor(s.r / 65536.0), mod(floor(s.r / 256.0), 256.0), mod(s.r, 256.0)) / 255.0;
	// lights, then the arm and the bucket of the loader in six bits each
	int packed = int(s.a + 0.5);
	lights = (packed % 2048) - 1;
	float arm = float((packed / 2048) % 64) * 0.012;
	int tipped = (packed / 131072) % 64;
	float bucket = float(tipped > 31 ? tipped - 64 : tipped) * 0.03;
	int code = int(UV.x + 0.5);
	surface = code % 32;
	int motion = code / 32;
	model_at = VERTEX;
	int dents = (lights / 32) & 3;
	if (dents > 1 && motion == 0 && VERTEX.y > 0.45) {
		// by place alone, so faces that share a corner stay together
		vec3 cell = VERTEX * 3.1;
		VERTEX += (vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0)) - 0.5) * 0.07 * float(dents - 1);
	}
	if (motion == 5) {
		// the legs of a coupled trailer are drawn up
		if ((lights & 512) != 0) {
			VERTEX.y += 0.45;
		}
	} else if (motion >= 6) {
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		if (motion == 7) {
			p.yz = turn(p.yz, -bucket);
			n.yz = turn(n.yz, -bucket);
			// then along with the arm, round the hinge behind the cab
			p += pivot - vec3(0.0, 1.5, -0.5);
			pivot = vec3(0.0, 1.5, -0.5);
		}
		p.yz = turn(p.yz, -arm);
		n.yz = turn(n.yz, -arm);
		VERTEX = pivot + p;
		NORMAL = n;
	} else if (motion != 0) {
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		if (motion <= 2) {
			p.yz = turn(p.yz, s.g);
			n.yz = turn(n.yz, s.g);
			if (motion == 2) {
				p.zx = turn(p.zx, s.b);
				n.zx = turn(n.zx, s.b);
			}
		} else if (motion == 3) {
			p.zx = turn(p.zx, s.g);
			n.zx = turn(n.zx, s.g);
		} else {
			p.xy = turn(p.xy, s.g);
			n.xy = turn(n.xy, s.g);
		}
		VERTEX = pivot + p;
		NORMAL = n;
	}
}

bool has(int bit) {
	return (lights & bit) != 0;
}

void fragment() {
	vec3 color = COLOR.rgb;
	if (surface == 0) {
		color *= paint;
	}
	int dents = (lights / 32) & 3;
	// thin short scratches along the body, more of them with more damage
	if (dents > 0 && surface == 0 && hash(model_at * vec3(30.0, 45.0, 6.0)) > 1.0 - 0.025 * float(dents)) {
		color = mix(color, vec3(0.45, 0.44, 0.42), 0.8);
	}
	if (has(128)) {
		color = vec3(0.09, 0.08, 0.075) * (0.7 + 0.6 * hash(model_at * 5.0));
	}
	vec3 albedo = pow(color, vec3(2.2));
	float glow = 0.0;
	float on = has(16) ? 0.0 : 1.0;
	bool blink = fract(TIME / 0.62) < 0.5;
	ROUGHNESS = 0.85;
	METALLIC = 0.0;
	if (surface == 0) {
		ROUGHNESS = 0.45;
		METALLIC = 0.15;
	} else if (surface == 2) {
		ROUGHNESS = 0.15;
	} else if (surface == 3) {
		glow = on * (0.15 + night * 3.0) * (has(256) ? 2.5 : 1.0) + (has(256) ? 1.0 : 0.0);
	} else if (surface == 4) {
		glow = has(1) ? 3.0 : on * night * 1.2;
	} else if (surface == 5) {
		glow = has(2) && blink ? 3.0 : 0.0;
	} else if (surface == 6) {
		glow = has(4) && blink ? 3.0 : 0.0;
	} else if (surface == 7) {
		glow = has(8) && fract(TIME * 2.5) < 0.5 ? 6.0 : 0.0;
	} else if (surface == 8) {
		glow = has(8) && fract(TIME * 2.5) >= 0.5 ? 6.0 : 0.0;
	} else if (surface == 9) {
		ROUGHNESS = 0.2;
	} else if (surface == 10) {
		glow = on * (0.1 + night * 3.0);
	} else if (surface == 11) {
		glow = on * night * 1.5;
	} else if (surface == 12) {
		ROUGHNESS = 0.3;
		METALLIC = 0.7;
	}
	ALBEDO = albedo;
	EMISSION = albedo * glow;
	if (surface == 9) {
		EMISSION = vec3(1.0, 0.72, 0.35) * on * night * 0.8;
	}
}
