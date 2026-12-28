// Rich sparks, flies and fireworks: see particle_rich.gdshaderinc.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, skip_vertex_transform, shadows_disabled, blend_add;

#define GLOW
#include "res://Effects/particle_rich.gdshaderinc"
