// Crops of the fields. The far rows of a parcel carry their height in UV.x and stay flat around the focus,
// where single plants stand instead.
shader_type spatial;
// no specular: a single glancing glint on a thin blade blooms into a white blob
render_mode cull_disabled, specular_disabled;

uniform vec3 focus;
uniform float flat_to = 34.0;
uniform float full_from = 42.0;

void vertex() {
	vec2 at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
	VERTEX.y += UV.x * smoothstep(flat_to, full_from, distance(at, focus.xz));
}

void fragment() {
	// MSAA extrapolates colours past an edge; a negative one would make pow() give NaN, which glow smears into a blob
	ALBEDO = pow(max(COLOR.rgb, vec3(0.0)), vec3(2.2));
	ROUGHNESS = 0.95;
	// both sides of a blade are lit from the sky: undo the flip of back faces
	if (!FRONT_FACING) {
		NORMAL = -NORMAL;
	}
}
