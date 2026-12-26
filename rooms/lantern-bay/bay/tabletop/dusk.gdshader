shader_type sky;
uniform int daylight=2;
uniform float cloud=0.;
uniform bool orbital=false;
float stars(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1067,.0989));
    q+=dot(q,q.zyx+27.85);
    return fract((q.x+q.z)*q.y);
}
void sky(){
    float h=max(EYEDIR.y,0.);
    vec3 haze=vec3(.91,.52,.32);
    vec3 middle=vec3(.25,.39,.59);
    vec3 top=vec3(.052,.106,.224);
    if(daylight==0){
        haze=vec3(1.,.82,.56);
        middle=vec3(.59,.76,.91);
        top=vec3(.20,.42,.68);
    } else if(daylight==1){
        haze=vec3(.86,.93,.99);
        middle=vec3(.37,.69,.96);
        top=vec3(.12,.40,.75);
    } else if(daylight==3 || orbital){
        haze=vec3(.068,.13,.26);
        middle=vec3(.023,.05,.16);
        top=vec3(.008,.016,.062);
    }
    vec3 c=mix(haze,middle,smoothstep(.0,.135,h));
    c=mix(c,top,smoothstep(.08,.49,h));
    if(daylight==3 || orbital) {
        vec2 cell=SKY_COORDS*vec2(740.,370.);
        float star=stars(floor(cell));
        c+=step(.982,star)*(1.-smoothstep(.06,.26,length(fract(cell)-.5)))*vec3(.82,.92,1.);
    }
    float sun=length(EYEDIR-normalize(vec3(-.209,daylight==1?.39:.136,-1.)));
    c+=vec3(.94,.94,.8)*(1.-smoothstep(.027,.029,sun))+.22*exp(-sun*12.);
    c=mix(c,vec3(.29,.36,.43)*(.7+.26*c),cloud);
    COLOR=c;
}
