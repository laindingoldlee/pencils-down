shader_type spatial;
render_mode cull_disabled;
uniform vec4 dye : source_color;
uniform int material_kind = 0;
uniform int detail_tier = 3;
uniform int style = 0;
uniform float wave_time = 0.;
uniform float set_scale = 1.;
uniform vec3 air_tint = vec3(1.);
uniform float warm_glow = 1.;
varying vec3 p;
float rand2(vec2 q) {
    vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
}
float noise2(vec2 q) {
    vec2 b=floor(q), f=fract(q);
    f=f*f*(3.-2.*f);
    return mix(mix(rand2(b),rand2(b+vec2(1,0)),f.x),mix(rand2(b+vec2(0,1)),rand2(b+1.),f.x),f.y);
}
void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
    vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
    vec3 c=dye.rgb;
    float gloss=.56;
    float metal=0.;
    vec2 q=vec2(p.x+.43*p.y,p.z-.7*p.y);
    float patina=noise2(q*.23)*.6+noise2(q*1.16)*.4;
    if(material_kind==1){
        float plank=floor((q.y+3.7)/10.4);
        float phase=q.y+.6*sin(q.x*.072+plank)+.28*noise2(q*.29)+rand2(vec2(plank))*16.;
        float rings=noise2(vec2(q.x*.032,phase*2.2));
        float pores=noise2(vec2(q.x*.7,phase*8.6));
        float bands=noise2(vec2(q.x*.04,phase*.37));
        float grain=.67+.24*rings+.18*bands+.12*pores+.15*rand2(vec2(61.,plank));
        if(style==1) c*=vec3(.78,.54,.36);
        if(style==2) c=mix(c,vec3(.59,.38,.16),.52);
        if(style==3) c=mix(c,vec3(.06,.11,.17),.73);
        c*=detail_tier==0?.93:grain;
        gloss=.27+.21*rings+.07*pores;
        c+=vec3(.17,.096,.05)*pow(max(.0,dot(reflect(-VIEW,NORMAL),normalize(vec3(-.39,.75,.49)))),15.);
    } else if(material_kind==2) {
        metal=.61;
        gloss=.19+patina*.26;
        c=mix(c*.73,c*1.14,patina);
        if(style==3) c=vec3(.12,.84,1.);
        EMISSION=c*(style==3?.58:.14);
    } else if(material_kind==3) {
        c*=.89+.19*patina;
        gloss=.64+.23*patina;
    } else if(material_kind==4){
        c*=.15;
        EMISSION=(style==3?vec3(.24,.83,1.):dye.rgb)*1.48*warm_glow;
    } else if(material_kind==5){
        vec2 uv=p.xz/set_scale;
        float sea=noise2(uv*vec2(.027,.17)+vec2(wave_time*.18,.0))*.72+noise2(uv*vec2(.006,.055)-vec2(.0,wave_time*.18))*.28;
        c*=.45+.9*sea;
        EMISSION=vec3(.065,.17,.25)*sea+vec3(.4,.64,.82)*smoothstep(.72,.97,sea);
        gloss=.24;
    } else if(material_kind==6){
        c*=.85+.12*patina;
        EMISSION=vec3(.025,.051,.12);
    }
    // The practical lamps reflect in varnish along the inner edge.
    if(detail_tier>0 && material_kind==1 && abs(p.y)<.18 && length(p.xz)<69.*set_scale){
        vec3 view=normalize(CAMERA_POSITION_WORLD-p);
        vec3 ray=reflect(-view,vec3(0.,1.,0.));
        for(int i=0;i<6;i++){
            float a=float(i)*1.04719755;
            vec3 dir=normalize(vec3(38.*cos(a),94.,38.*sin(a))*set_scale-p);
            float spot=pow(max(0.,dot(ray,dir)),119.);
            c+=vec3(.36,.196,.08)*warm_glow*spot*(.36+patina);
        }
        c*=mix(1.,.68+.32*smoothstep(49.6,52.,length(p.xz)/set_scale),float(detail_tier>=2));
    }
    float outside=smoothstep(450.,2400.,length(p.xz));
    ALBEDO=c;
    EMISSION+=vec3(.066,.11,.22)*outside;
    if(material_kind>4){
        ALBEDO*=air_tint;
        EMISSION*=air_tint;
    }
    ROUGHNESS=gloss;
    METALLIC=metal;
}
