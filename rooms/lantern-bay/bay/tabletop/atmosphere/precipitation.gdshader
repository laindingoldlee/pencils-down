shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform float seconds = 0.;
uniform int mode = 0;
uniform float wind = 1.;
void vertex(){
    float seed=INSTANCE_CUSTOM.r;
    float speed=INSTANCE_CUSTOM.g;
    if(mode==0){
        VERTEX.x+=1.6*sin(seconds*.6+seed*21.);
        VERTEX.z+=2.1*sin(seconds*.28+speed*10.);
        VERTEX.y+=2.8*sin(seconds*.41+seed*13.);
    }else{
        float snow=float(mode==1);
        float fall=mod(seed*152.+seconds*(1.+.57*speed)*mix(176.,16.,snow),152.);
        VERTEX.y+=152.-fall;
        VERTEX.x+=wind*(fall*.12+snow*6.*sin(seconds*1.17+speed*13.));
        VERTEX.x-=wind*VERTEX.y*.092*(1.-snow);
    }
}
void fragment(){
    ALBEDO=mode==0?vec3(.72,.63,.48):(mode==1?vec3(.88,.94,1.):vec3(.43,.54,.68));
}
