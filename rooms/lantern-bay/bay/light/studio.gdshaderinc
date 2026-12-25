// All lengths here are centimetres. Our key is a warm overhead lamp to camera left.
uniform sampler2D light_depth : filter_nearest, repeat_disable;
uniform mat4 world_to_lamp;
uniform bool shadowed=true;
uniform bool cinematic=false;
uniform sampler2D room_view : source_color, filter_linear_mipmap, repeat_disable;
uniform float coat=0.;
uniform float flame=1.0;
varying vec3 wp;
varying vec3 lp;
const vec3 key_dir=normalize(vec3(-.93,.82,.21));
const vec3 moon_dir=vec3(0.32075,0.43622,-0.84036);
const vec3 gold=vec3(1.,.696,.339);
const vec3 blue=vec3(.378,.657,1.);
const vec3 cream=vec3(1.,.885,.714);
float sat(float t){return clamp(t,0.,1.);}
float sq(float x){return x*x;}
float power(float n,float p){return pow(max(n,0.),p);}
float grain(vec2 xy){
    vec3 p = fract(vec3(xy.xyx) * vec3(.1031,.1030,.0973));
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float n2(vec2 p){
    vec2 f=fract(p); f=f*f*(3.-2.*f);vec2 a=floor(p);
    return mix(mix(grain(a),grain(a+vec2(1,0)),f.x),mix(grain(a+vec2(0,1)),grain(a+vec2(1,1)),f.x),f.y);
}
void vertex(){
    // Separate cutout layers follow their parent facial and paw transforms.
    vec3 rest=VERTEX;
    if(coat>0. && COLOR.a<.094){
        float depth=coat*(COLOR.a<.03?.234:.095);
        VERTEX+=depth*NORMAL-vec3(0.,.37*coat*depth,0.);
    }
    wp=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
    lp=rest;
}
float blocker(vec2 uv,float d){
    vec3 enc=textureLod(light_depth,uv,0.).rgb;
    return (d-dot(enc.rg,vec2(360.,360./255.)))*step(.90,enc.b);
}
// Blocker search followed by a 20-tap disk filter. Penumbra increases with
// blocker separation. A receiver-plane correction protects near-flat glints.
float visibility(vec3 p,vec3 n){
    if(!shadowed){return 1.;}
    vec3 q=(world_to_lamp*vec4(p+n*.075,1.)).xyz;
    vec2 uv=q.xy*vec2(1.,-1.)/224.0+.5;
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.495) {return 1.;}
    float d=-q.z-.065;
    vec3 sn=mat3(world_to_lamp)*n;
    vec2 slope=clamp(sn.xy/max(abs(sn.z),.35),vec2(-2.),vec2(2.))*vec2(1.,-1.);
    float gap=0.;
    float weight=0.;
    vec2 v=vec2(.98,.199);
    mat2 rot=mat2(vec2(-.7373689,.6754903),vec2(-.6754903,-.7373689));
    for(int i=0;i<7;i++){
        vec2 a=v*(float(i)*.215);
        float z=blocker(uv+a/224.,d+dot(a,slope));
        float hit=step(.005,z);
        gap+=hit*z; weight+=hit;
        v=rot*v;
    }
    float span=clamp(.076+gap*.092/max(weight,1.),.076,1.52);
    float lit=0.;
    for(int i=0;i<20;i++){
        vec2 a=v*sqrt((float(i)+.5)/20.)*span;
        float z=blocker(uv+a/224.,d+dot(a,slope));
        lit+=smoothstep(.0,.082,z);
        v=rot*v;
    }
    return 1.-.05*lit;
}
// Intersect reflected rays with the same painted window visible behind the cast.
// Distant lights have analytic disks so a reflection moves with the viewer.
vec3 bounce(vec3 p,vec3 ray,float roughness) {
    float t=(-171.-p.z)/min(-.001,ray.z);
    vec2 hit=(p+t*ray).xy;
    vec2 uv=vec2(.5,.5)-(hit+vec2(0.,21.))*vec2(-1./516.,1./258.);
    float inside=1.-smoothstep(.475,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
    vec3 sky=textureLod(room_view,uv,roughness*6.).rgb*inside*step(ray.z,-.001);
    vec3 glow=vec3(0.);
    for(int i=0;i<5;i++){
        float a=1.256637*float(i);
        vec3 d=vec3(31.*cos(a),96.,43.+31.*sin(a))-p;
        float x=clamp(dot(ray,normalize(d)),0.,1.);
        glow+=gold*power(x,800./(1.+roughness*roughness*25.))/(1.+6.*roughness);
    }
    return sky+glow*1.65;
}
// Broad reflected window and lantern highlights, evaluated in world space.
vec3 window_glints(vec3 r,float blur){
    vec2 pane=r.xy/max(.08,-r.z);
    vec2 b=abs(pane-vec2(-.06,.39));
    float glass=(1.-smoothstep(.29,.29+blur,b.y))*(1.-smoothstep(.79,.79+blur,b.x))*step(r.z,0.);
    float mullion=smoothstep(.01,.022+blur*.33,abs(fract(pane.x*2.65+.5)-.5));
    vec3 lamps=gold*(power(dot(r,vec3(-.719,.522,-.458)),34./blur)+power(dot(r,vec3(.791,.467,-.395)),24./blur))*1.7;
    return lamps+glass*(.30+.7*mullion)*vec3(.53,.78,1.);
}

// Soft highlight shoulder preserves detail in the ivory dice and paper.
vec3 finish_color(vec3 c) {
    vec3 peak=max(vec3(0.),c-.806);
    return min(c,vec3(.806))+.194*peak/(peak+.194);
}
