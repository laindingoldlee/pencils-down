shader_type spatial;
render_mode unshaded;
varying vec3 local;
void vertex(){ local=VERTEX; }
void fragment(){
    // Only show the player's sleeves. Keep the camera free of the collar.
    if(abs(local.x)<9.1||local.y>12.73||local.z<.2) discard;
    float knit=sin(13.*local.z+sin(local.x*6.))*sin(9.*local.x);
    ALBEDO=COLOR.rgb*(.64+.25*max(0.,NORMAL.y)+.048*knit);
}
