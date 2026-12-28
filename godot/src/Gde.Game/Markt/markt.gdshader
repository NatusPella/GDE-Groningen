shader_type spatial;
// Masonry, slate, copper and leaded glass of the market landmarks, drawn from the UVs in metres. One surface per building.
// UV = metres along the face and up it, UV2.x = material (see Mat in Kit.cs), COLOR = the base tone (sRGB).

float h21(vec2 p) {
	return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453);
}

// courses of blocks: returns the tone of a block in x and the joint in y, joints fading before they shimmer
vec2 courses(vec2 uv, float wide, float high, float joint, float fade) {
	float row = floor(uv.y / high);
	float x = uv.x / wide + 0.5 * mod(row, 2.0) + h21(vec2(row, 7.0)) * 0.2;
	float line = max(step(fract(uv.y / high), joint / high), step(fract(x), joint / wide));
	return vec2((h21(vec2(floor(x), row)) - 0.5) * fade, line * fade);
}

void fragment() {
	vec3 c = COLOR.rgb;
	int mat = int(UV2.x + 0.5);
	vec2 w = fwidth(UV);
	float px = max(w.x, w.y);
	float fade = clamp(1.6 - px * 18.0, 0.0, 1.0);
	float patch_tone = h21(floor(UV / 1.9)) - 0.5;
	float rough = 0.92;
	float spec = 0.2;
	float metal = 0.0;
	if (mat == 1) {
		vec2 b = courses(UV, 0.34, 0.11, 0.018, fade);
		c *= 1.0 + 0.3 * b.x + 0.08 * patch_tone;
		c = mix(c, vec3(0.74, 0.70, 0.63), 0.45 * b.y);
	} else if (mat == 2) {
		vec2 b = courses(UV, 0.95, 0.42, 0.015, fade);
		c *= (1.0 + 0.16 * b.x + 0.09 * patch_tone) * (1.0 - 0.22 * b.y);
	} else if (mat == 3) {
		vec2 b = courses(UV, 0.3, 0.24, 0.02, fade);
		c *= (1.0 + 0.3 * b.x + 0.1 * patch_tone) * (1.0 - 0.35 * b.y);
		rough = 0.65;
		spec = 0.35;
	} else if (mat == 4) {
		// leaded panes under a sky that lightens upwards
		float lead = clamp(1.6 - px * 14.0, 0.0, 1.0);
		float line = max(step(fract(UV.x / 0.32), 0.07), step(fract(UV.y / 0.42), 0.055));
		c *= 0.8 + 0.5 * h21(floor(UV / vec2(0.32, 0.42))) * lead + 0.25 * smoothstep(0.0, 1.0, fract(UV.y / 9.0));
		c = mix(c, vec3(0.16, 0.17, 0.18), 0.75 * line * lead);
		rough = 0.12;
		spec = 0.7;
		metal = 0.35;
	} else if (mat == 5) {
		float seam = step(fract(UV.x / 0.45), 0.08) * fade;
		c *= (1.0 + 0.18 * patch_tone) * (1.0 - 0.25 * seam);
		rough = 0.55;
		spec = 0.4;
		metal = 0.2;
	} else if (mat == 6) {
		float plank = floor(UV.x / 0.2);
		c *= (1.0 + 0.25 * (h21(vec2(plank, 2.0)) - 0.5) * fade) * (1.0 - 0.4 * step(fract(UV.x / 0.2), 0.08) * fade);
		rough = 0.7;
	} else if (mat == 7) {
		// gilding
		rough = 0.3;
		spec = 0.6;
		metal = 0.7;
	} else {
		c *= 1.0 + 0.05 * patch_tone;
	}
	ALBEDO = pow(clamp(c, 0.0, 1.0), vec3(2.2));
	ROUGHNESS = rough;
	SPECULAR = spec;
	METALLIC = metal;
}
