// The air above a hot road bends what is behind it: the far ground and what stands just on it ripples.
shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;

uniform sampler2D screen : hint_screen_texture, filter_linear;
uniform sampler2D depth : hint_depth_texture, filter_nearest;
uniform float heat = 0.0;
// height of the ground under the camera in the scene
uniform float ground = 0.0;

void vertex() {
    POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

void fragment() {
    float z = texture(depth, SCREEN_UV).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
    // OpenGL counts depth from -1 to 1
    z = z * 2.0 - 1.0;
#endif
    vec4 view = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, z, 1.0);
    view.xyz /= view.w;
    vec3 at = (INV_VIEW_MATRIX * vec4(view.xyz, 1.0)).xyz;
    float away = length(view.xyz);
    float strength = heat * smoothstep(16.0, 60.0, away) * (1.0 - smoothstep(220.0, 420.0, away))
            * (1.0 - smoothstep(1.2, 3.5, at.y - ground));
    if (strength < 0.02) {
        discard;
    }
    vec2 p = SCREEN_UV * vec2(VIEWPORT_SIZE.x / VIEWPORT_SIZE.y, 1.0);
    float a = sin(p.y * 420.0 - TIME * 7.0 + sin(p.x * 37.0 + TIME * 1.7) * 2.0);
    float b = sin(p.y * 260.0 - TIME * 4.3 + sin(p.x * 71.0 - TIME * 2.3) * 2.5);
    vec2 bend = vec2(a + b, (a - b) * 0.5) * 0.0011 * strength;
    ALBEDO = textureLod(screen, SCREEN_UV + bend, 0.0).rgb;
}
