shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, blend_mix, depth_draw_never;
uniform float seconds=0.;
void fragment(){
    float h=1.-UV.y;
    float t=seconds*.84;
    float x=UV.x-.5;
    float a=0.;
    for(int i=0;i<3;i++){
        float k=float(i);
        float u=h*7.-t*1.66+k*2.41;
        float w=.018+.075*h;
        float drift=.11*(k-1.)+.09*h*sin(u*.74+1.9)+(.03+h*.058)*sin(u);
        float q=(x-drift)/w;
        a+=exp(-q*q)*(.56+.44*sin(u*1.25-k))*.235;
    }
    ALBEDO=vec3(.91,.877,.811);
    ALPHA=a*smoothstep(0.,.18,h)*(1.-smoothstep(.16,.887,h));
}
