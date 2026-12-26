// The coarsest level of the world. Colours are flat; fragments closer than "inner" (where the finer tiles are) are cut.
shader_type spatial;

uniform float inner = 0.0;

varying vec3 world_position;

void vertex() {
    world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
    if (distance(world_position.xz, CAMERA_POSITION_WORLD.xz) < inner) {
        discard;
    }
    ALBEDO = pow(COLOR.rgb, vec3(2.2));
    ROUGHNESS = 0.95;
}
