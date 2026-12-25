shader_type spatial;
render_mode unshaded, fog_disabled;
#include "res://light/studio.gdshaderinc"
uniform sampler2D print_map : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform int stock=0; // walnut, chart, card, cut edge
uniform vec3 dye=vec3(1.);
uniform vec3 hull[4];
uniform vec3 coin[4];
uniform vec3 throws[2];
uniform vec3 paw[6];
uniform vec3 paper[4];
// Projected solid-angle term for a ball above a diffuse receiver. A squeezed
// footprint accounts for hulls, paws and shallow chips. It follows their height.
float occlude(vec3 diff,vec2 axes,float rise) {
    float h=max(.0,diff.y)/rise+1.;
    vec2 t=diff.xz/axes;
    float inv=1./(dot(t,t)+h*h);
    return min(1.,h*inv*sqrt(inv));
}
float edgeDistance(vec2 p,vec2 b){
    vec2 d=abs(p)-b;
    return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.);
}
float ambient(vec3 p) {
    float occ=0.;
    if(stock==1){
        for(int i=0;i<4;i++){
            occ+=.86*occlude(hull[i]-p,vec2(4.7,2.22),2.8);
            occ+=.87*occlude(coin[i]-p,vec2(2.85),1.54);
        }
    }
    if(stock==0){
        float edge=edgeDistance(p.xz+vec2(0,4.2),vec2(46.15,26.15));
        occ+=.54*exp(-1.03*max(0.,edge));
        for(int i=0;i<4;i++){
            vec3 delta=paper[i]-p;
            float yaw=-(float(i)-1.5)*.055;
            vec2 axis=vec2(cos(yaw),-sin(yaw));
            float dd=edgeDistance(vec2(dot(delta.xz,axis),dot(delta.xz,vec2(-axis.y,axis.x))),vec2(4.8,6.72));
            occ+=.58*exp(-1.75*max(dd,0.))/(1.+.86*max(0.,delta.y-.19));
        }
        occ+=.95*occlude(vec3(-32.,.1,32.7)-p,vec2(6.8),4.);
        for(int i=0;i<2;i++){
            occ+=.83*occlude(throws[i]-p-vec3(0,2.2,0),vec2(3.15),2.6);
            occ+=.88*occlude(vec3(53.,0.,5.+float(i)*11.)-vec3(abs(p.x),p.yz),vec2(5.1),3.6);
        }
    }
    if(stock<=1){
        for(int i=0;i<6;i++){
            occ+=.79*occlude(paw[i]-p-vec3(0,3.,0),vec2(6.2),5.6);
        }
        occ+=.58*occlude(vec3(68.,0.,-33.)-vec3(abs(p.x),p.yz),vec2(25.,18.),15.);
        occ+=.49*occlude(vec3(0.,0.,-66.)-p,vec2(24.,22.),16.);
    }
    return min(.83,occ);
}
float band(float t,float w,float aa){
    return 1.-smoothstep(max(0.,w-aa),w+aa,abs(t));
}
void fragment(){
    vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
    vec3 v=normalize(CAMERA_POSITION_WORLD-wp);
    vec3 r=reflect(-v,n);
    float l=visibility(wp,n);
    float ao=ambient(wp);
    float f=power(1.-sat(dot(n,v)),3.);
    vec2 p=wp.xz;
    vec2 source=(p-vec2(-19.,11.))/vec2(58.,47.);
    float pool=exp(-dot(source,source));
    float moon=exp(-sq((p.x-10.)/36.)-sq((p.y+32.)/24.));
    vec3 color=dye;
    vec3 reflection=vec3(0.);
    float shimmer=power(dot(r,normalize(vec3(-.69,.48,-.48))),17.)+power(dot(r,normalize(vec3(.77,.49,-.54))),24.);
    if(stock==0){
        vec2 a=lp.xz;
        float radius=length(a);
        float plank=floor(a.y/12.);
        float seed=grain(vec2(plank,91.13));
        vec2 w=a+vec2(seed*140.,seed*219.);
        float swirl=n2(w*vec2(.026,.146));
        w.y+=swirl*1.42+.41*sin(w.x*.11+w.y*.16)+.035*w.x;
        float burl=n2(w*vec2(.046,.34));
        float fiber=n2(w*vec2(.154,1.78));
        float line=n2(w*vec2(.755,8.36));
        float rings=sin(24.*burl+2.*sin(w.x*.31)+w.y*4.1+1.8*fiber);
        float value=.09+.22*seed+.19*swirl+.21*fiber+.16*line+.075*rings+.12*burl;
        float split=abs(fract(a.y/12.+.5)-.5)*12.;
        float aa=max(.02,fwidth(radius)*.52);
        color=mix(vec3(.106,.034,.026),vec3(.726,.343,.149),value);
        color*=1.-.36*band(split,.04,aa);
        color*=1.-.33*smoothstep(79.9,80.3,radius);
        float ink=max(band(radius-80.28,.153,aa),max(band(radius-79.49,.065,aa),band(radius-84.8,.161,aa)));
        float theta=atan(a.y,a.x);
        float mark=abs(fract(theta*57.29578+.5)-.5);
        ink+=band(radius-81.2,.43,aa)*band(mark,.085,aa*.7);
        color=mix(color,vec3(.89,.582,.242),sat(ink));
        float spec=power(dot(r,vec3(-.32,.64,-.699)),9.);
        reflection=window_glints(r,.64)*(.014+f*.14)+(.045+.086*f)*cream*spec+gold*shimmer*.154;
        reflection*=(.68+.46*line+.32*burl+.13*rings);
        reflection+=gold*ink*(shimmer+.6*spec);
        color*=.68+.48*pool;
        if(cinematic){
            vec3 scratch=normalize(r+vec3(.011*(fiber-.5),.062*(line-.5)+.021*rings,0.));
            float spot=power(dot(scratch,normalize(vec3(-.76,.44,-.49))),34.);
            reflection+=bounce(wp,scratch,.39+.38*burl)*(.05+.26*f)*(1.26-.43*line);
            reflection+=cream*spot*(.09+.07*rings);
            reflection+=gold*ink*(.25+.33*line);
            color*=.93+.083*burl+.067*fiber;
        }
    }else if(stock==1||stock==2){
        vec3 print_color=texture(print_map,UV).rgb;
        color=print_color;
        float gilded=smoothstep(.085,.34,color.r-color.b)*smoothstep(.56,.91,color.r)*smoothstep(.33,.59,color.g);
        float sheen=power(dot(r,vec3(-.34,.483,-.807)),18.);
        float fiber=grain(floor(UV*(stock==1?vec2(2300.,1300.):vec2(470.,669.))));
        color*=.983+.037*fiber;
        reflection=window_glints(r,.82)*(.012+.032*f)+cream*sheen*.036;
        reflection+=gilded*(gold*(.054+.265*sheen+.237*shimmer)+.21*blue*f);
        if(cinematic){
            vec2 lattice=UV*(stock==1?vec2(604.,340.):vec2(163.,251.));
            float tooth=sin(lattice.x*6.28)*cos(lattice.y*6.28);
            color*=.967+.058*fiber+.035*tooth*(1.-smoothstep(.22,.8,length(fwidth(lattice))));
            float glint=power(dot(r,normalize(vec3(-.45,.55,-.69))),9.);
            reflection+=gilded*gold*(.07+glint*.44)*(.56+.64*fiber);
            reflection+=bounce(wp,r,.67)*(.014+.034*f);
        }
        if(stock==1){
            color*=vec3(.90,.954,.994)+pool*.095;
        }else{
            color*=1.044;
        }
    }else{
        reflection=(.22*shimmer+.18*f)*gold;
    }
    float diffuse=sat(dot(n,key_dir)+.34);
    vec3 fill=vec3(.446,.467,.56)+moon*vec3(.025,.055,.119);
    vec3 key=vec3(.59,.488,.363)*(.84+.32*pool)*l*flame*diffuse;
    vec3 lit=color*(fill+key)+reflection*(.46+.54*l);
    lit*=1.-ao*vec3(.77,.83,.83);
    if(cinematic){
        lit*=.89+.116*pool+.066*moon;
        lit+=color*vec3(.066,.041,.018)*l*pool;
        lit*=1.-ao*.12;
    }
    ALBEDO=finish_color(lit);
}
