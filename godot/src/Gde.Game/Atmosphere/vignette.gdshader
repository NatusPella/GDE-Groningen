shader_type canvas_item;

uniform float strength = 0.2;

// paper grain over the picture and a hint of halftone raster (screen print, ADR 0040)
uniform float grain = 0.0;
uniform float raster = 0.0;

void fragment() {
    float r = length(UV - 0.5) * 1.414;
    float shade = smoothstep(0.45, 1.05, r) * strength;
    float noise = fract(sin(dot(FRAGCOORD.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float dots = 0.5 + 0.5 * sin((FRAGCOORD.x + FRAGCOORD.y) * 1.11) * sin((FRAGCOORD.x - FRAGCOORD.y) * 1.11);
    float speck = noise * grain - dots * raster * 0.4;
    float alpha = shade + abs(speck);
    COLOR = vec4(vec3(step(0.0, speck) * abs(speck) / max(alpha, 0.0001)), alpha);
}
