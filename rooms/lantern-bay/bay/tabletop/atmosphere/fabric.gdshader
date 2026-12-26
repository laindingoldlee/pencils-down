shader_type spatial;
render_mode cull_disabled;
uniform vec4 tint : source_color;
uniform float seconds=0.;
uniform float wind=0.;
void vertex(){
    float f=UV.y;
    VERTEX.z+=1.75*sin(UV.x*30.+f*f*1.6)+wind*f*f*(2.2*sin(seconds*1.7+UV.x)+.67*sin(seconds*2.9+UV.x*4.));
    VERTEX.x+=2.*wind*f*f*sin(.66*seconds+UV.x*.7);
}
void fragment(){
    float stripe=1.-smoothstep(.009,.013,abs(UV.y-.93));
    stripe=max(stripe,1.-smoothstep(.006,.01,abs(UV.x-.94)));
    float grain=.11*cos(UV.x*29.)+.04*cos(UV.y*420.);
    ALBEDO=mix(tint.rgb,vec3(.97,.67,.31),stripe)*(.86+grain);
    ROUGHNESS=.86;
}
