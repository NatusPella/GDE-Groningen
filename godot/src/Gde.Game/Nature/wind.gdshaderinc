// The wind of the day (game/js/treewind.js): one gust wave over the land for grass and trees alike.
// gde_wind: direction east and south, sway of a tree crown in metres, strength for grass.
global uniform vec4 gde_wind;
// the player in render space: crowns that hide this point dissolve
global uniform vec3 gde_focus;

// Horizontal offset (east, south) for something at this world position, per metre of amplitude.
vec2 gde_sway(vec2 world, float time) {
    vec2 dir = gde_wind.xy;
    // the gusts travel a fixed way: dir turns a little every tick, and times a position kilometres from the origin that
    // made grass and crowns tremble
    float gust = 0.55 + 0.45 * sin(dot(world, vec2(0.76, 0.65)) * 0.09 - time * 1.3);
    float ph = world.x * 0.37 + world.y * 0.53;
    float sway = sin(time * 1.7 + ph) * 0.6 + sin(time * 2.9 + ph * 1.7) * 0.4;
    return dir * gust * (0.7 + 0.3 * sway) + vec2(-dir.y, dir.x) * sway * 0.3;
}

// A horizontal offset in world space as an offset in the space of a model that is turned and scaled.
vec3 gde_to_model(mat4 model, vec2 offset) {
    vec3 o = vec3(offset.x, 0.0, offset.y);
    return vec3(dot(model[0].xyz, o) / max(dot(model[0].xyz, model[0].xyz), 0.0001),
        dot(model[1].xyz, o) / max(dot(model[1].xyz, model[1].xyz), 0.0001),
        dot(model[2].xyz, o) / max(dot(model[2].xyz, model[2].xyz), 0.0001));
}
