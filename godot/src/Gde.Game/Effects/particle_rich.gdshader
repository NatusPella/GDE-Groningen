// The drawing of the rich particles (particle_process.gdshader moves them): soft where they meet what stands behind,
// lit from above with a ragged edge, so dust and spray look like clouds and not like discs.
shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, skip_vertex_transform, shadows_disabled;

#include "res://Effects/particle_rich.gdshaderinc"
