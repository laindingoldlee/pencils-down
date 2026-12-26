shader_type spatial;
uniform int selected=-1;
uniform int hover=-1;
uniform int occupied=0;
uniform int destinations=-1;
uniform vec3 hull[20];
uniform int ships=4;
uniform int own=-1;
uniform int port_count=12;
varying vec2 coord;
void vertex(){coord=VERTEX.xz;}
float line(float d,float w){float a=max(.023,fwidth(d)*.59);return 1.-smoothstep(w-a,w+a,abs(d));}
void fragment(){
    vec2 p=coord;
    float r=length(p), t=atan(p.x,-p.y);
    float phi=6.2831853/float(port_count);
    float unit=12./float(port_count);
    float k=floor(t/phi+.5);
    int slot=(int(k)+port_count)%port_count;
    float a=t-k*phi;
    vec2 q=vec2(sin(a),cos(a))*r;
    float d=length(q-vec2(0.,34.))/unit;
    k=floor(t*6./3.14159265+.5);
    a=t-k*3.14159265/6.;
    q=vec2(sin(a),cos(a))*r;
    vec3 gold=vec3(.92,.724,.407);
    float h=fract(52.982*fract(dot(floor(p*24.),vec2(.06711056,.00583715))));
    vec3 felt=mix(vec3(.052,.214,.238),vec3(.096,.344,.337),.75-.5*r/49.+.22*h);
    float chart=abs(sin(.112*p.x+.75*sin(.23*p.y))+cos(.16*p.y+.4*sin(p.x*.14)));
    felt+=vec3(.032,.051,.05)*line(fract(chart*3.)-.5,.048);
    float edge=max(max(line(r-48.1,.28),line(r-46.9,.066)),max(line(r-43.5,.1),line(r-24.,.08)));
    edge=max(edge,max(line(r-21.86,.15),line(r-7.,.12)));
    float ticks=line(sin(48.*t),.127)*smoothstep(43.6,44.,r)*(1.-smoothstep(45.,45.5,r));
    float star=step(0.,q.y)*step(.0,1.-abs(q.x)/3.36-q.y/(mod(k,3.)<.1?21.:14.));
    float inlay=max(max(edge,ticks),star*(q.x<0.?.43:1.));
    inlay=max(inlay,line(r-4.6,.74));
    if(d<8.35){
        felt=mix(felt,vec3(.058,.175,.184),1.-smoothstep(6.9,7.12,d));
        inlay=max(inlay,max(line(d-7.,.135),line(d-7.62,.048)));
        bool full=(occupied & (1<<slot))!=0;
        if(!full && selected>=0 && (destinations & (1<<slot))!=0) {
            inlay=max(inlay,line(d-6.34,.25));
            felt+=vec3(.09,.168,.114);
        }
        if(slot==own){
            felt+=vec3(.076,.25,.203);
            inlay=max(inlay,line(d-5.9,.32));
        }
        if(slot==hover||slot==selected){
            felt+=vec3(.196,.176,.047);
            inlay=max(inlay,line(d-7.,.51));
        }
    }
    float shade=0.;
    for (int i=0;i<20;i++){
        if(i>=ships) break;
        vec2 delta=(p-hull[i].xz)*vec2(.17,.31)/unit;
        shade+=.82*exp(-dot(delta,delta)*.98-max(0.,hull[i].y-1.)*.28);
    }
    ALBEDO=mix(felt,gold,inlay)*(1.-shade);
    METALLIC=.28*inlay;
    ROUGHNESS=.83-.48*inlay;
    EMISSION=gold*inlay*.11;
}
