shader_type spatial;

// One row per animation frame, three texels (3x4 matrix rows) per bone. Rows from 4000 on are ragdolls.
uniform sampler2D poses : filter_nearest;
uniform sampler2D live_poses : filter_nearest;
uniform vec3 skin_tones[15];
uniform vec3 hair_colors[31];
uniform int upper_mask;
uniform int hips_bone;
uniform int abdomen_bone;
uniform int neck_bone;
uniform int head_bone;
uniform vec3 neck_bind;
uniform vec3 abdomen_bind;
// where a carried bag hangs from the palm, in bind space
uniform vec3 bag_pivot;
uniform float head_scale = 1.0;
// 0 holds everybody's eyes open, for pictures
uniform float blinking = 1.0;

// the OpenGL renderer only: per instance the custom data and the colour below, two texels, 512 instances a row
// (InstanceTexture.cs); INSTANCE_CUSTOM.xy is then the number of the instance, low and high
uniform highp sampler2D instance_data : filter_nearest;

// CUSTOM0 = bone indices, CUSTOM1 = bone weights, CUSTOM2 = base colour and paint kind (0 as is, 1 skin, 2 hair,
// 3 clothing colour, 4 eyelid, 5 mouth: there CUSTOM2.r is the height below the upper edge of the plate, 6 a darker
// part of a shoe).
// Instance colour = clothing colour (alpha 0: keep the model's own).
// Instance custom, whole numbers below 2^24:
//   x = row0 * 4096 + row1, y = row2 * 4096 + upper row,
//   z = weight1 * 65536 + weight2 * 256 + upper weight (each 0..255),
//   w = (skin * 128 + cover * 32 + hair) + gaze (0..63) * 2048 + jaw (0..7) * 131072 + stoop * 1048576
//       + face (0 neutral, 1 happy, 2 sulky, 3 surprised, 4 sad) * 2097152.
// A vertex of the face says what it is in CUSTOM0.y (its weight is 0): -1 upper lip, -2 brow, -3 lower lid, -4 lower
// lip, -5 eye. Where along it lies is in CUSTOM0.z: -1..1 along the mouth, +1 at the inner to -1 at the outer end of
// a brow. Skin of a face carries in CUSTOM2 its shade, the stubble mark and the blush; the mouth opening its height
// and 1 for teeth.
// Rain: how soaked people are, 0..1; zero while the camera is indoors.
global uniform float gde_soak;
global uniform float gde_rain;
global uniform float gde_night;
// where on the body in the bind pose, so that drops stay on their spot
varying vec3 body_at;
// Cover 1 is bald, 2 is cropped: the hair takes (part of) the skin colour; eyebrows (shade under 1) keep theirs.
varying vec3 paint;
// how much of the rounded normal shows: skin the most, hair and cloth less
varying float soft;
// the point in the bind pose (x forward, y up, z to the side) and the code of a shirt pattern, 0 for none
varying vec3 rest_at;
varying flat int stripes;
// 1 on hair, 2 on an eye
varying flat int part;

// lift of the corners of the mouth and of the whole mouth per face, then of a brow and its slant
const vec2 lips[5] = vec2[](vec2(0.0, 0.0), vec2(0.0035, -0.0006), vec2(-0.0135, 0.003), vec2(-0.0085, 0.001), vec2(-0.0125, 0.0015));
const vec2 brows[5] = vec2[](vec2(0.0008, 0.0006), vec2(0.0034, 0.0008), vec2(-0.0018, -0.0046), vec2(0.0085, 0.0), vec2(0.0012, 0.0045));

vec4 pose_texel(int column, int row) {
	return row >= 4000 ? texelFetch(live_poses, ivec2(column, row - 4000), 0) : texelFetch(poses, ivec2(column, row), 0);
}

mat4 bone(int index, int row) {
	vec4 a = pose_texel(index * 3, row);
	vec4 b = pose_texel(index * 3 + 1, row);
	vec4 c = pose_texel(index * 3 + 2, row);
	return mat4(vec4(a.x, b.x, c.x, 0.0), vec4(a.y, b.y, c.y, 0.0), vec4(a.z, b.z, c.z, 0.0), vec4(a.w, b.w, c.w, 1.0));
}

mat4 base_bone(int index, ivec3 rows, vec2 share) {
	mat4 m = bone(index, rows.x) * (1.0 - share.x - share.y);
	if (share.x > 0.0) m += bone(index, rows.y) * share.x;
	if (share.y > 0.0) m += bone(index, rows.z) * share.y;
	return m;
}

mat4 mixed_bone(int index, ivec3 rows, vec2 share, int upper_row, float upper, mat4 carried) {
	mat4 m = base_bone(index, rows, share);
	// the upper body of another clip, carried on the hips of the base
	if (upper > 0.0 && (upper_mask & (1 << index)) != 0) m = m * (1.0 - upper) + carried * bone(index, upper_row) * upper;
	return m;
}

vec3 turned(vec3 point, vec3 pivot, vec3 axis, float angle) {
	vec3 d = point - pivot;
	return pivot + d * cos(angle) + cross(axis, d) * sin(angle) + axis * dot(axis, d) * (1.0 - cos(angle));
}

void vertex() {
	// round, not +0.5: above 2^23 a float has no halves left
	vec4 custom = INSTANCE_CUSTOM;
	vec4 shirt = COLOR;
	if (OUTPUT_IS_SRGB) {
		int slot = int(round(custom.x)) + int(round(custom.y)) * 2048;
		ivec2 texel = ivec2((slot % 512) * 2, slot / 512);
		custom = texelFetch(instance_data, texel, 0);
		shirt = texelFetch(instance_data, texel + ivec2(1, 0), 0);
	}
	ivec4 bits = ivec4(round(custom));
	ivec3 rows = ivec3(bits.x / 4096, bits.x % 4096, bits.y / 4096);
	int upper_row = bits.y % 4096;
	vec2 share = vec2(float(bits.z / 65536), float((bits.z / 256) % 256)) / 255.0;
	float upper = float(bits.z % 256) / 255.0;
	int person = bits.w % 2048;
	float gaze = (float((bits.w / 2048) % 64) - 32.0) / 26.0;
	float jaw = float((bits.w / 131072) % 8) / 7.0;
	bool stoop = (bits.w / 1048576) % 2 > 0;
	int face = min(bits.w / 2097152, 4);
	int kind = int(CUSTOM2.a + 0.5);
	int feature = int(round(CUSTOM0.y));
	// a cheerful face shows a little of its teeth
	if (face == 1) jaw = max(jaw, 0.42);

	vec3 VERTEX_BIND = VERTEX;
	vec3 v = VERTEX;
	body_at = VERTEX;
	if (kind == 4) {
		// eyelids close now and then, each person at their own moment
		float t = fract((TIME + float(person) * 0.173) / (2.6 + float(person % 17) * 0.13));
		v.y += CUSTOM2.r * (t < 0.045 * blinking ? 0.0 : 1.0);
	} else if (kind == 5) v.y += CUSTOM2.r * (1.0 - jaw);
	float along = CUSTOM0.z * CUSTOM0.z;
	if (feature == -1 || feature == -4) v.y += lips[face].x * along + lips[face].y;
	if (feature == -4) v.y -= jaw * 0.0075 * (1.0 - 0.8 * along);
	else if (feature == -2) v.y += brows[face].x + brows[face].y * CUSTOM0.z;
	// smiling eyes: the lower lid comes up
	else if (feature == -3 && face == 1) v.y += 0.0042;

	mat4 carried = mat4(1.0);
	if (upper > 0.0) carried = base_bone(hips_bone, rows, share) * inverse(bone(hips_bone, upper_row));
	mat4 m = mat4(0.0);
	float head_share = 0.0;
	float trunk_share = 0.0;
	for (int i = 0; i < 4; i++) {
		float w = CUSTOM1[i];
		if (w <= 0.0) continue;
		int b = int(CUSTOM0[i]);
		m += mixed_bone(b, rows, share, upper_row, upper, carried) * w;
		if (b == head_bone) head_share += w;
		else if (b == neck_bone) head_share += w * 0.4;
		if ((upper_mask & (1 << b)) != 0) trunk_share += w;
	}
	vec3 moved = (m * vec4(v, 1.0)).xyz;
	if (head_share > 0.0 && gaze != 0.0) {
		vec3 neck = (mixed_bone(neck_bone, rows, share, upper_row, upper, carried) * vec4(neck_bind, 1.0)).xyz;
		moved = turned(moved, neck, vec3(0.0, 1.0, 0.0), -gaze * head_share);
	}
	if (head_scale != 1.0 && head_share > 0.0) {
		vec3 neck = (mixed_bone(neck_bone, rows, share, upper_row, upper, carried) * vec4(neck_bind, 1.0)).xyz;
		moved = neck + (moved - neck) * mix(1.0, head_scale, head_share);
	}
	if (stoop && trunk_share > 0.0) {
		vec3 waist = (mixed_bone(abdomen_bone, rows, share, upper_row, upper, carried) * vec4(abdomen_bind, 1.0)).xyz;
		moved = turned(moved, waist, vec3(1.0, 0.0, 0.0), 0.14 * trunk_share);
	}
	mat3 turn = mat3(m);
	// a bag swings with the hand but does not tilt with the forearm: the palm moves it, the idle pose turns it
	if (feature == -7) {
		turn = mat3(bone(int(CUSTOM0.x), 0));
		moved = (m * vec4(bag_pivot, 1.0)).xyz + turn * (v - bag_pivot);
	}
	VERTEX = moved;
	vec3 rounded = turn * NORMAL;
	NORMAL = dot(rounded, rounded) > 0.0 ? normalize(rounded) : NORMAL;
	soft = kind == 1 || kind == 4 ? 0.97 : kind == 2 ? 0.45 : 0.4;
	part = feature == -5 ? 2 : kind == 2 && feature == 0 ? 1 : 0;

	paint = CUSTOM2.rgb;
	// shade and blush are baked into the face (CharacterRig)
	if (kind == 1) paint = pow(skin_tones[person / 128], vec3(2.2)) * CUSTOM2.r * mix(vec3(1.0), vec3(1.02, 0.66, 0.64), CUSTOM2.b);
	else if (kind == 2) {
		int cover = CUSTOM2.r > 0.9 ? (person / 32) % 4 : 0;
		float bare = cover == 1 ? 1.0 : cover == 2 ? 0.55 : 0.0;
		paint = pow(mix(hair_colors[person % 32], skin_tones[person / 128], bare), vec3(2.2)) * CUSTOM2.r;
		// brows stand out, also in blond and grey hair
		if (feature == -2) paint = mix(paint, vec3(0.022, 0.012, 0.007), 0.5);
	}
	else if (kind == 3 && shirt.a > 0.5 && shirt.a < 1.5) paint = pow(shirt.rgb, vec3(2.2));
	else if (kind == 4) paint = pow(skin_tones[person / 128], vec3(2.2)) * 0.93;
	else if (kind == 5) paint = CUSTOM2.g > 0.5 ? vec3(0.66, 0.62, 0.56) : vec3(0.07, 0.014, 0.012);
	else if (kind == 6 && shirt.a > 0.5) paint = pow(shirt.rgb, vec3(2.2)) * 0.4;
	rest_at = VERTEX_BIND;
	stripes = kind != 1 && kind != 2 && shirt.a > 1.5 ? int(round(shirt.a)) - 2 : 0;
}

void fragment() {
	// flat facets like the JavaScript game, rounded towards the normals of the model; a sharp fold stays sharp
	vec3 facet = normalize(cross(dFdy(VERTEX), dFdx(VERTEX)));
	vec3 rounded = normalize(NORMAL);
	NORMAL = normalize(mix(facet, rounded, soft * smoothstep(0.25, 0.75, dot(facet, rounded))));
	vec3 cloth = paint;
	// a pattern on the trunk; the arms stay in the first colour
	if (stripes > 0 && abs(rest_at.z) < 0.24 && rest_at.y > 0.98 && rest_at.y < 1.5) {
		int pattern = stripes / 4096;
		bool second = pattern == 1 ? abs(rest_at.z) < 0.07
			: pattern == 2 ? rest_at.z > 0.0
			: pattern == 3 ? fract(rest_at.z / 0.09 + 0.2) < 0.4
			: pattern == 4 ? fract(rest_at.y / 0.14) < 0.5
			: abs(rest_at.z) < 0.035 || abs(rest_at.y - 1.3) < 0.035;
		if (second) cloth = pow(vec3(float((stripes / 256) % 16), float((stripes / 16) % 16), float(stripes % 16)) / 15.0, vec3(2.2));
	}
	if (part == 1) {
		// locks and a shine, so that hair is more than one flat cap; the strands fade where they would shimmer
		float around = atan(rest_at.z, rest_at.x - 0.08);
		float fine = clamp(1.0 - fwidth(around) * 9.0, 0.0, 1.0);
		float strand = (sin(around * 31.0 + sin(around * 9.0) * 2.0 + rest_at.y * 23.0) + 0.5 * sin(around * 53.0 - rest_at.y * 41.0)) * fine;
		float shine = exp(-pow((rest_at.y - 1.728 - 0.006 * strand) / 0.014, 2.0));
		cloth *= (1.0 + 0.13 * strand) * mix(0.72, 1.0, smoothstep(1.52, 1.70, rest_at.y));
		cloth += (cloth * 0.9 + 0.012) * shine * (0.75 + 0.25 * strand);
	}
	ALBEDO = cloth;
	ROUGHNESS = 0.82;
	float wet = 0.0;
	float drop = 0.0;
	if (gde_soak > 0.02) {
		// shoulders and hair catch the most; skin only shines, cloth also darkens
		float up = max((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y, 0.0);
		wet = gde_soak * (0.6 + 0.4 * up);
		float skin = step(0.8, soft);
		ALBEDO *= 1.0 - wet * mix(0.45, 0.08, skin);
		ROUGHNESS = mix(0.82, mix(0.42, 0.3, skin), wet);
		vec3 cell = floor(body_at * vec3(70.0, 45.0, 70.0));
		float roll = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
		drop = step(0.975, roll) * smoothstep(0.3, 0.8, wet) * clamp(1.0 - fwidth(body_at.y) * 45.0, 0.0, 1.0);
		ROUGHNESS = mix(ROUGHNESS, 0.04, drop);
		ALBEDO = mix(ALBEDO, ALBEDO * 1.6 + 0.04, drop);
	}
	// a little light of their own, and a soft edge: people stay readable in shade, at night and in a room
	float edge = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	// skin a bit more, so that the shadow of hair or a cap does not cut a face in two
	float own = part == 2 ? 0.22 : soft > 0.8 ? 0.09 : 0.07;
	// the glint in an eye is a light of its own
	if (part == 2 && cloth.g > 0.8) own = 0.7;
	EMISSION = cloth * (own + 0.22 * edge) * (1.0 - 0.35 * wet) + vec3(0.05, 0.06, 0.08) * edge * wet;
	// at night dark clothes and hair sank into the dark: a soft cool rim round everybody and a whisper of fill,
	// whatever the colour they wear
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	EMISSION += (vec3(0.045, 0.06, 0.1) * rim + vec3(0.006, 0.008, 0.012)) * gde_night;
	// people fade in and out where the drawing distance ends, instead of popping (game/js/scene3d/pedfade3d.js)
	float gone = smoothstep(148.0, 170.0, length(VERTEX));
	if (gone > fract(dot(FRAGCOORD.xy, vec2(0.7548777, 0.5698403)))) discard;
}

// Lambert as usual. Skin takes little of the sun's shadow (hair or a cap would cut hard dark shapes across a face)
// and lets the light wrap round it, turning warm on the way to the shadow side: round and soft, not flat
void light() {
	float lit = ATTENUATION;
	float facing = dot(NORMAL, LIGHT);
	vec3 shade = vec3(clamp(facing, 0.0, 1.0));
	if (soft > 0.8) {
		if (LIGHT_IS_DIRECTIONAL) lit = mix(lit, 1.0, 0.6);
		float wrap = clamp((facing + 0.25) / 1.25, 0.0, 1.0) * 0.92;
		shade = wrap * mix(vec3(1.08, 0.82, 0.74), vec3(1.0), smoothstep(-0.1, 0.7, facing));
	} else if (part == 2) lit = mix(lit, 1.0, 0.6);
	DIFFUSE_LIGHT += shade * lit * LIGHT_COLOR / PI;
}
