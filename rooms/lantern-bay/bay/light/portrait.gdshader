shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_test_disabled, depth_draw_never, shadows_disabled;
// A short focus falloff for the optional close-ups. The playing views stay crisp.
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear_mipmap;
uniform sampler2D zbuf : hint_depth_texture, repeat_disable, filter_nearest;
uniform bool cinematic=false;
uniform float focus = 40.;
uniform float aperture = 1.;
void vertex(){
    POSITION=vec4(VERTEX.xy,1.,1.);
}
void fragment(){
    vec2 uv=SCREEN_UV;
    float z=textureLod(zbuf,uv,0.).r;
    vec4 ndc=vec4(uv*2.-1.,z*2.-1.,1.);
    vec4 view=INV_PROJECTION_MATRIX*ndc;
    float distance_cm=max(.01,-view.z/view.w);
    float coc=abs(1.-focus/distance_cm);
    float k=smoothstep(.13,.88,coc);
    float radius=k*aperture*VIEWPORT_SIZE.y*.008;
    vec3 c=textureLod(frame,uv,0.).rgb;
    if(radius>.3){
        float lod=max(0.,log2(max(.4,radius*.52)));
        float phi=6.283185*fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))));
        vec2 offset=vec2(cos(phi),sin(phi));
        mat2 turn=mat2(vec2(-.737369,.67549),vec2(-.67549,-.737369));
        vec3 sum=vec3(0.);
        float weight=0.;
        for(int i=0;i<24;i++){
            offset=turn*offset;
            vec2 dest=uv+offset*sqrt((float(i)+.45)/24.)*radius/VIEWPORT_SIZE;
            float tap=textureLod(zbuf,dest,0.).r;
            float sz=1./(INV_PROJECTION_MATRIX[2].w*(tap*2.-1.)+INV_PROJECTION_MATRIX[3].w);
            float keep=smoothstep(.04,.22,abs(1.-focus/sz))+.0005;
            vec3 s=textureLod(frame,dest,lod).rgb;
            float w=keep*(1.+.96*dot(s,s));
            sum+=s*w;
            weight+=w;
        }
        c=mix(c,sum/weight,smoothstep(.3,1.18,radius));
    }
    vec2 radial=uv-.5;
    c*=1.-.29*dot(radial,radial);
    if(cinematic){
        float lum=dot(c,vec3(.213,.715,.072));
        c=mix(vec3(lum),c,.953);
        c+=vec3(.005,.013,.024)*(1.-smoothstep(.05,.46,lum));
        c+=vec3(.021,.007,.0)*smoothstep(.42,.94,lum);
    }
    ALBEDO=c;
}
