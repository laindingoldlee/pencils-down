shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled, cull_disabled;
// Encode orthographic distance into R and G. Clear pixels have a zero blue channel.
void fragment(){
    float t = clamp(-VERTEX.z/360.0,0.0,0.9999);
    ALBEDO = vec3(floor(t*255.0)/255.0,fract(t*255.0),1.0);
}
