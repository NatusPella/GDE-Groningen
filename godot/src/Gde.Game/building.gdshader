shader_type spatial;

varying vec3 model_normal;

void vertex() {
    model_normal = NORMAL;
}

void fragment() {
    vec3 colour = pow(COLOR.rgb, vec3(2.2));
    // procedural windows: UV is metres along the wall and above the ground
    float wall = step(abs(model_normal.y), 0.1) * step(0.6, UV.y);
    vec2 cell = fract(vec2(UV.x / 2.4, (UV.y - 0.6) / 3.0));
    float window = wall * step(0.25, cell.x) * step(cell.x, 0.72) * step(0.15, cell.y) * step(cell.y, 0.65);
    ALBEDO = mix(colour, vec3(0.04, 0.06, 0.09), window);
    ROUGHNESS = mix(0.9, 0.25, window);
}
