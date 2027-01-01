// Surfaces and motions as in MeshBuilder.cs; per instance state as packed by Models.Pack.

uniform float night = 0.0;
instance uniform vec4 state = vec4(12566463.0, 0.0, 0.0, 1.0);
// where the wipers are in their stroke, 0 parked (Gde.Vehicles.Wipers)
global uniform float gde_wiper;

varying flat vec3 paint;
varying flat int surface;
varying flat int lights;
varying flat int wear;
// how badly dented, 0 to 3: the panes crack from 2 on
varying flat int dented;
// the broken lamps (LampParts)
varying flat int broken;
varying vec3 model_at;
// the pivot of the first wiper and the length of its blade, on the windscreen only
varying flat vec4 wiped;

float hash(vec3 p) {
	return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

vec2 turn(vec2 p, float a) {
	return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
}

// the fifteen bits of one channel under OpenGL (HalfState.cs)
int word(float v) {
	uint h = packHalf2x16(vec2(v, 0.0)) & 0xffffu;
	int n = int(h & 0x7fffu) - 1024;
	return (h & 0x8000u) != 0u ? n + 30720 : n;
}

// OpenGL keeps the custom data as half floats: unpacked here into the same four numbers as elsewhere
vec4 whole(vec4 c) {
	int a = word(c.r);
	int b = word(c.g);
	int d = word(c.b);
	int e = word(c.a);
	int red = ((a & 63) * 255 + 31) / 63;
	int green = (((a >> 6) & 63) * 255 + 31) / 63;
	int blue = ((b & 63) * 255 + 31) / 63;
	int turned = ((a >> 12) | ((b >> 12) << 3)) * 16;
	int parts = (d >> 12) | ((e >> 12) << 3);
	int broken_lamps = e & 0xfff;
	int loose = (parts & 15) | (((parts >> 4) * 5) << 4);
	return vec4(float(red * 65536 + green * 256 + blue), float(turned + 131072 * (broken_lamps >> 8)),
			float(((b >> 6) & 63) * 4 + 256 * loose + 65536 * (broken_lamps & 255)), float((d & 0xfff) + 1));
}

void vertex() {
	vec4 s = state;
	if (OUTPUT_IS_SRGB) {
		if (INSTANCE_CUSTOM != vec4(0.0)) {
			s = whole(INSTANCE_CUSTOM);
		}
	} else if (INSTANCE_CUSTOM.a > 0.5) {
		s = INSTANCE_CUSTOM;
	}
	paint = vec3(floor(s.r / 65536.0), mod(floor(s.r / 256.0), 256.0), mod(s.r, 256.0)) / 255.0;
	// lights, then the arm and the bucket of the loader in six bits each
	int packed = int(s.a + 0.5);
	lights = (packed % 4096) - 1;
	// the wheel angle over two turns, the wear and the high bits of the broken lamps
	// no half added here: with a flat tyre the number passes 2^23, where that would round up
	int turning = int(s.g + 0.25);
	// the flat tyre, one to four: bit 0 of one less is the right side, bit 1 the rear
	int flat_wheel = turning / 2097152;
	wear = (turning / 1024) % 128;
	float spin = float(turning % 1024) / 1024.0 * 4.0 * PI;
	float arm = float((packed / 4096) % 64) * 0.012;
	int tipped = (packed / 262144) % 64;
	float bucket = float(tipped > 31 ? tipped - 64 : tipped) * 0.03;
	int code = int(UV.x + 0.5);
	surface = code % 32;
	int motion = (code / 32) % 16;
	// a part that came off in a crash: the bits travel with the steering angle, two radians apart
	int part = code / 512;
	int steering = int(s.b + 0.5);
	int packed_parts = (steering / 256) % 256;
	float steer = float(steering % 256 - 128) / 80.0;
	broken = steering / 65536 + 256 * ((turning / 131072) % 16);
	int loose = packed_parts % 16;
	// how far the doors of a bus are open, in sixteenths
	float open = float(packed_parts / 16) / 15.0;
	model_at = VERTEX;
	wiped = vec4(0.0);
	if (motion == 14) {
		wiped = vec4(UV.y, UV2.x, UV2.y, (UV.x - float(code)) * 8.0);
	}
	int dents = (lights / 32) & 3;
	dented = dents;
	if (dents > 1 && (motion == 0 || motion == 10) && VERTEX.y > 0.45) {
		// by place alone, so faces that share a corner stay together
		vec3 cell = VERTEX * 3.1;
		VERTEX += (vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0)) - 0.5) * 0.07 * float(dents - 1);
	}
	if (motion == 5) {
		// the legs of a coupled trailer are drawn up
		if ((lights & 512) != 0) {
			VERTEX.y += 0.45;
		}
	} else if (motion == 10) {
		// badly dented, the front bumper hangs down on one side
		if (dents == 3) {
			VERTEX.y -= clamp((VERTEX.x + 0.85) * 0.18, 0.0, 0.32);
		}
	} else if (motion == 8 || motion == 9 || motion == 11) {
		// pedalling: the legs swing from the hips, the crank goes round
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		// half a turn of the pedals for one of the wheel
		float round_ = spin * 0.5;
		float a = motion == 11 ? round_ : 0.22 * sin(round_ + (motion == 9 ? PI : 0.0));
		p.yz = turn(p.yz, a);
		n.yz = turn(n.yz, a);
		VERTEX = pivot + p;
		NORMAL = n;
	} else if (motion == 6 || motion == 7) {
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		if (motion == 7) {
			// the bucket keeps its own tilt, whatever the arm does (laadarm3d.js)
			p.yz = turn(p.yz, arm - bucket);
			n.yz = turn(n.yz, arm - bucket);
			// then along with the arm, round the hinge behind the cab
			p += pivot - vec3(0.0, 1.75, -0.15);
			pivot = vec3(0.0, 1.75, -0.15);
		}
		p.yz = turn(p.yz, -arm);
		n.yz = turn(n.yz, -arm);
		VERTEX = pivot + p;
		NORMAL = n;
	} else if (motion == 12) {
		// handlebars, forks and rudders turn with the steering
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		p.zx = turn(p.zx, steer);
		n.zx = turn(n.zx, steer);
		VERTEX = pivot + p;
		NORMAL = n;
	} else if (motion == 13) {
		// a wiper turns over the screen, about the normal of the glass it lies on
		if ((lights & 2048) != 0) {
			vec3 axis = NORMAL.z < 0.0 ? -NORMAL : NORMAL;
			vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
			vec3 p = VERTEX - pivot;
			float a = gde_wiper * 1.75;
			VERTEX = pivot + p * cos(a) + cross(axis, p) * sin(a);
		}
	} else if (motion != 0 && motion != 14) {
		vec3 pivot = vec3(UV.y, UV2.x, UV2.y);
		vec3 p = VERTEX - pivot;
		vec3 n = NORMAL;
		// the wheels of a two wheeler stand in the middle, so there the side says nothing
		bool two_wheels = abs(VERTEX.x) < 0.2;
		bool flat_here = flat_wheel > 0 && motion <= 2 && (pivot.z > 0.0) == (flat_wheel <= 2)
				&& (two_wheels || (VERTEX.x < 0.0) == ((flat_wheel - 1) % 2 == 1));
		if (motion <= 2) {
			p.yz = turn(p.yz, spin);
			n.yz = turn(n.yz, spin);
			if (motion == 2) {
				p.zx = turn(p.zx, steer);
				n.zx = turn(n.zx, steer);
			}
		} else if (motion == 3) {
			p.zx = turn(p.zx, spin);
			n.zx = turn(n.zx, spin);
		} else {
			p.xy = turn(p.xy, spin);
			n.xy = turn(n.xy, spin);
		}
		// a shredded tyre: flaps of rubber stick out of the flat one, and go round with the wheel
		vec3 rest = VERTEX - pivot;
		bool tyre = flat_here && length(rest.yz) > pivot.y * 0.72;
		float flap = 0.0;
		if (tyre) {
			float sector = mod(floor(atan(rest.z, rest.y) / (PI / 5.0) + 10.5), 10.0);
			flap = (sector == 2.0 || sector == 3.0 || sector == 7.0) ? 1.0 : 0.0;
			p.yz *= 1.0 + 0.3 * flap;
		}
		VERTEX = pivot + p;
		NORMAL = n;
		if (flat_wheel > 0 && motion <= 2) {
			// take the lean of the body back out of the wheel, so it stays on the road (FlatLook.cs)
			float roll = two_wheels ? 0.0 : ((flat_wheel - 1) % 2 == 1 ? 0.16 : -0.16);
			float pitch = (two_wheels ? 0.07 : 0.06) * (flat_wheel <= 2 ? 1.0 : -1.0);
			VERTEX.y += (two_wheels ? 0.06 : 0.075) - VERTEX.x * sin(roll) + pivot.z * sin(pitch);
			if (flat_here) {
				// the wheel drops onto its rim; the tyre is squashed under it and spreads wide over the road
				float radius = pivot.y;
				if (tyre) {
					float low = clamp((-p.y / radius - 0.15) / 0.45, 0.0, 1.0);
					VERTEX.x += two_wheels ? VERTEX.x * 2.5 * low : sign(VERTEX.x) * radius * (0.55 * low + 0.2 * flap);
					VERTEX.z += p.z * 0.45 * low;
					VERTEX.y += max(0.0, -0.66 * radius - p.y);
				}
				VERTEX.y -= 0.34 * radius;
			}
		}
	}
	if (part == 6) {
		// the landing gear folds up into the belly
		VERTEX.y = mix(VERTEX.y, 0.9, open);
		VERTEX.x = mix(VERTEX.x, VERTEX.x * 0.4, open);
	} else if (part == 5) {
		// the leaf slides along the flank, a little outwards
		VERTEX.z += UV2.y * 0.56 * open;
		VERTEX.x += sign(VERTEX.x) * 0.07 * min(open * 4.0, 1.0);
	} else if (part > 0 && ((loose >> (part - 1)) & 1) == 1) {
		// all three corners in one spot: nothing is drawn
		VERTEX = vec3(0.0, 0.5, 0.0);
	}
}
