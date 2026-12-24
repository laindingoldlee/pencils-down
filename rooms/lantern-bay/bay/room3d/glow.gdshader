shader_type spatial;
render_mode unshaded, blend_add, fog_disabled, depth_draw_never, cull_disabled;
void vertex(){
 mat4 mv=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0],INV_VIEW_MATRIX[1],INV_VIEW_MATRIX[2],MODEL_MATRIX[3]);
 MODELVIEW_MATRIX=mv;
}
void fragment(){
 vec2 q=UV*2.-1.;
 float f=dot(q,q);
 ALBEDO=vec3(1.,.535,.17);
 ALPHA=.39*exp(-f*8.)+.23*exp(-f*49.);
}
