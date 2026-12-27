// The baked ground round the player (Gde.World.GroundCover, Nature/GroundCoverWindow.cs): soft contact shadow round the
// buildings and the colour of the aerial photo, one value per 8 m. world = render position + gde_origin.

global uniform sampler2D gde_ground_cover : filter_linear, repeat_enable;
// south-west corner of the covered block (world metres), its side, 1 when anything is in it
global uniform vec4 gde_ground_block;

// r: the light (1 = open), gba: the photo colour (black = none); beyond the block open and without colour
vec4 gde_cover_at(vec2 world) {
    vec2 in_block = world - gde_ground_block.xy;
    float edge = min(min(in_block.x, in_block.y), gde_ground_block.z - max(in_block.x, in_block.y));
    float on = gde_ground_block.w * smoothstep(0.0, 200.0, edge);
    // 512 cells of 8 m, counted from the corner of tile (0, 0)
    vec4 cover = textureLod(gde_ground_cover, (world - vec2(330.0, 75.0)) / 4096.0, 0.0);
    return mix(vec4(1.0, 0.0, 0.0, 0.0), cover, on);
}

// colour: linear albedo, moved towards the photo by share. Call it before the patches and mowing stripes go on top.
// A cell without a colour, or half one at the edge of the photo, leaves the paint.
vec3 gde_photo_colour(vec3 colour, vec3 photo, float share) {
    float there = smoothstep(0.0, 0.04, max(photo.r, max(photo.g, photo.b)));
    return mix(colour, pow(photo, vec3(2.2)), share * there);
}
