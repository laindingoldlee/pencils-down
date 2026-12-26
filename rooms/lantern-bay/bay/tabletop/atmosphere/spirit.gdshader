shader_type spatial;
// Stipple before the camera's lens pass. Transparent meshes would be absent from
// its screen texture, and therefore disappear instead of becoming spirits.
render_mode unshaded, cull_back;
void fragment(){
    float rim=pow(1.-clamp(dot(VIEW,NORMAL),0.,1.),2.);
    vec2 tile=mod(floor(FRAGCOORD.xy),vec2(4.));
    float coverage=mod(tile.x+tile.y,2.)*.5+mod(tile.x,2.)*.25
        +mod(floor(tile.x*.5)+floor(tile.y*.5),2.)*.125;
    if(coverage>.49+.29*rim) discard;
    ALBEDO=COLOR.rgb*.39+vec3(.09,.35,.46)+vec3(.33,.56,.63)*rim;
}
