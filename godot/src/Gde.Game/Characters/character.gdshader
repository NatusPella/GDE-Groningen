shader_type spatial;

// One row per animation frame, three texels (3x4 matrix rows) per bone.
uniform sampler2D poses : filter_nearest;
uniform vec3 skin_tones[15];
uniform vec3 hair_colors[31];

// CUSTOM0 = bone indices, CUSTOM1 = bone weights, CUSTOM2 = base colour and paint kind (0 as is, 1 skin, 2 hair,
// 3 clothing colour, 4 a darker part of a shoe).
// Instance colour = clothing colour (alpha 0: keep the model's own).
// Instance custom = frame row, previous frame row, share of the previous row, skin * 128 + cover * 32 + hair.
// Cover 1 is bald, 2 is cropped: the hair takes (part of) the skin colour; eyebrows (shade under 1) keep theirs.
varying vec3 paint;

mat4 bone(int index, int row) {
	vec4 a = texelFetch(poses, ivec2(index * 3, row), 0);
	vec4 b = texelFetch(poses, ivec2(index * 3 + 1, row), 0);
	vec4 c = texelFetch(poses, ivec2(index * 3 + 2, row), 0);
	return mat4(vec4(a.x, b.x, c.x, 0.0), vec4(a.y, b.y, c.y, 0.0), vec4(a.z, b.z, c.z, 0.0), vec4(a.w, b.w, c.w, 1.0));
}

mat4 pose(vec4 indices, vec4 weights, int row) {
	mat4 m = bone(int(indices.x), row) * weights.x;
	if (weights.y > 0.0) m += bone(int(indices.y), row) * weights.y;
	if (weights.z > 0.0) m += bone(int(indices.z), row) * weights.z;
	if (weights.w > 0.0) m += bone(int(indices.w), row) * weights.w;
	return m;
}

void vertex() {
	mat4 m = pose(CUSTOM0, CUSTOM1, int(INSTANCE_CUSTOM.x));
	vec4 moved = m * vec4(VERTEX, 1.0);
	if (INSTANCE_CUSTOM.z > 0.0) {
		moved = mix(moved, pose(CUSTOM0, CUSTOM1, int(INSTANCE_CUSTOM.y)) * vec4(VERTEX, 1.0), INSTANCE_CUSTOM.z);
	}
	VERTEX = moved.xyz;

	int person = int(INSTANCE_CUSTOM.w);
	int kind = int(CUSTOM2.a + 0.5);
	paint = CUSTOM2.rgb;
	if (kind == 1) paint = pow(skin_tones[person / 128], vec3(2.2)) * CUSTOM2.r;
	else if (kind == 2) {
		int cover = CUSTOM2.r > 0.9 ? (person / 32) % 4 : 0;
		float bare = cover == 1 ? 1.0 : cover == 2 ? 0.55 : 0.0;
		paint = pow(mix(hair_colors[person % 32], skin_tones[person / 128], bare), vec3(2.2)) * CUSTOM2.r;
	}
	else if (kind == 3 && COLOR.a > 0.5) paint = pow(COLOR.rgb, vec3(2.2));
	else if (kind == 4 && COLOR.a > 0.5) paint = pow(COLOR.rgb, vec3(2.2)) * 0.4;
}

void fragment() {
	// flat shading like the JavaScript game: the models carry no normals
	NORMAL = normalize(cross(dFdy(VERTEX), dFdx(VERTEX)));
	ALBEDO = paint;
	ROUGHNESS = 0.82;
}
