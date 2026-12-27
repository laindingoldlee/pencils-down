shader_type spatial;
render_mode unshaded, cull_disabled, depth_test_disabled, depth_draw_never, fog_disabled, shadows_disabled;
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear_mipmap;
uniform sampler2D zbuf : hint_depth_texture, repeat_disable, filter_nearest;
uniform float frame_time=0.;
uniform float far_focus=200.;
void vertex(){POSITION=vec4(VERTEX.xy,1.,1.);}
void fragment(){
    vec2 uv=SCREEN_UV;
    float z=textureLod(zbuf,uv,0.).r;
    vec4 p=INV_PROJECTION_MATRIX*vec4(uv*2.-1.,z*2.-1.,1.);
    float dist=-p.z/p.w;
    float blur=smoothstep(far_focus,far_focus*1.92,dist);
    vec2 axis=vec2(1.,0.);
    vec3 sum=vec3(0.);
    vec3 flare=vec3(0.);
    float weight=0.;
    for(int i=0;i<14;i++){
        float r=sqrt((float(i)+.3)/14.);
        vec2 d=axis*vec2(VIEWPORT_SIZE.y/VIEWPORT_SIZE.x,1.)*r;
        vec3 s=textureLod(frame,uv+d*blur*.006,blur*1.4).rgb;
        float w=1.+dot(s,s)*blur;
        sum+=s*w;
        weight+=w;
        vec3 hi=textureLod(frame,uv+d*.032,1.9+2.*r).rgb;
        flare+=hi*smoothstep(.64,.93,dot(hi,vec3(.213,.715,.072)));
        axis=mat2(vec2(-.737369,.67549),vec2(-.67549,-.737369))*axis;
    }
    vec3 c=sum/weight+flare*vec3(.012,.008,.004);
    float l=dot(c,vec3(.213,.715,.072));
    c=mix(vec3(l),c,.94);
    c+=vec3(.0,.008,.024)*(1.-smoothstep(.04,.42,l));
    c*=1.-.42*dot(uv-.5,uv-.5);
    float grain=fract(52.982*fract(dot(floor(FRAGCOORD.xy)+mod(frame_time,64.),vec2(.06711056,.00583715))));
    ALBEDO=c+.012*(grain-.5);
}
