shader_type spatial;
render_mode unshaded, fog_disabled;
#include "res://light/studio.gdshaderinc"
uniform bool owl_face=false;
void fragment(){
    vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
    vec3 v=normalize(CAMERA_POSITION_WORLD-wp);
    vec3 r=reflect(-v,n);
    vec3 c=COLOR.rgb;
    int kind=int(round(COLOR.a*16.0));
    // Otis's glasses and beak share the head mesh. Keep their surfaces clean.
    if(owl_face && kind==0 && (lp.z>16. || (abs(lp.x)>14.6 && lp.y>29.5 && lp.y<32.6 && lp.z>2.)))kind=4;
    if(coat>0.){
        if(kind>1)discard;
        vec2 s=vec2(lp.x+.63*lp.z,lp.y+.41*lp.z);
        s.x+=.16*sin(s.y*1.4+s.x*.61)+.37*n2(s*.57);
        float hair=n2(s*vec2(12.,5.2));
        if(hair<.43+coat*.37)discard;
        c*=.954+.21*hair;
    }
    float nv=sat(dot(n,v));
    float nk=dot(n,key_dir);
    float fres=power(1.-nv,2.4);
    float light=visibility(wp,n);
    float key=sat((nk+.27)/1.27)*light*flame;
    float fill=sat(dot(n,vec3(.77,.22,.60)));
    float rim=power(dot(n,moon_dir),2.1);
    float lantern=power(dot(n,vec3(-.79,.39,-.47)),2.4);
    float upper=sat(n.y*.5+.5);
    vec3 indirect=mix(vec3(.55,.388,.31),vec3(.458,.56,.712),upper);
    indirect+=vec3(.24,.211,.226)*fill;
    vec3 color=c*(indirect+vec3(.634,.494,.339)*key+vec3(.16,.238,.342)*rim+vec3(.35,.18,.065)*lantern);
    color+=rim*(.16+.46*fres)*blue+lantern*(.16+.49*fres)*gold;
    if(cinematic){
        vec3 practical=normalize(vec3(-23.,89.,22.)-wp);
        float crown=power(dot(n,practical),1.52);
        float sky=power(dot(n,normalize(vec3(77.,53.,-169.)-wp)),2.);
        float occlusion=1.-.28*(1.-light)*(1.-.4*upper);
        color*=vec3(.90,.89,.91)*occlusion;
        color+=c*(crown*vec3(.23,.155,.084)*(.42+.58*light)+sky*vec3(.16,.32,.52));
        color+=blue*(sky*fres*.38)+gold*fres*power(dot(n,vec3(-.82,.47,-.30)),2.)*.27;
    }
    vec3 h=normalize(v+key_dir);
    float nh=sat(dot(n,h));
    if(kind==0||kind==1){
        // Fine felt, brushed fur and knitted yarn. Attenuate the weave at a distance.
        vec3 t=lp;
        vec2 uv=vec2(t.x+t.z*.36,t.y-t.z*.33);
        float textile=float(kind==1);
        vec2 pattern=uv*mix(vec2(6.1,2.5),vec2(2.42,1.64),textile);
        vec2 tuft=uv*vec2(9.4,3.42);
        tuft.x+=sin(uv.y*1.33+uv.x*2.)*.37;
        float thread=n2(tuft)-.5;
        thread+=.43*(n2(tuft*1.98)-.5);
        float weave=sin(6.283*(pattern.x+.32*cos(3.14159*pattern.y)))*sin(6.283*pattern.y);
        float detail=1.-smoothstep(.32,1.25,length(fwidth(pattern)));
        color*=1.+detail*(thread*.126+weave*.065*textile);
        color+=.065*power(nh,9.)*light*cream;
        color+=fres*(.053+.195*sat(n.y+.13))*mix(blue,cream,sat(.5-n.x));
        if(cinematic){
            vec2 pile=uv+vec2(.24*sin(uv.y*.8+uv.x*.38),.0)+n2(uv*.55)*.22;
            float fur=n2(pile*vec2(6.4,1.88))-.5;
            float rib=sin(pattern.x*3.141593+.4*sin(pattern.y*6.283));
            float knit=detail*(rib*.084+weave*.069+thread*.14);
            color*=1.+mix(.22*fur+.137*thread,knit,textile);
            color+=fres*(.09+.16*light)*mix(vec3(.67,.81,1.),cream,sat(.48-n.x))*(.77+.5*fur);
        }
    }else if(kind==7){
        color=vec3(1.,.985,.93);
    }else{
        float metal=float(kind==3);
        float eye=float(kind==2);
        float sail=float(kind==9);
        float ceramic=float(kind==5||kind==6);
        float polish=metal+eye+ceramic;
        vec3 tint=mix(cream,vec3(1.,.734,.337),metal);
        float hardness=mix(68.,163.,polish);
        color+=tint*(power(nh,hardness)*(.38+.53*polish)+.085*power(nh,16.))*light*sat(nk*3.);
        color+=window_glints(r,.14+.24*(1.-polish))*mix(vec3(1.),tint,metal)*(.065+.22*polish+.24*metal+.25*fres)*(1.-sail*.8);
        color+=gold*power(dot(r,vec3(.498,.805,.32)),103.)*.42;
        color+=fres*(.085+.09*polish)*mix(blue,cream,sat(.5-n.x));
        color+=metal*gold*.44*power(1.-abs(r.y-.19),18.);
        if(kind==5){
            color+=cream*(.096*power(dot(r,vec3(-.64,.08,.764)),58.)+.165*power(dot(r,vec3(-.64,.08,.764)),313.));
        }
        if(kind==6){color+=vec3(.29,.33,.39)*fres+.047*cream;}
        if(kind==8){color+=c*.029;}
        if(cinematic){
            float wear=n2(lp.xy*vec2(3.66,5.64)+lp.z);
            float rough=.14+wear*.22+metal*.17-eye*.116;
            color+=bounce(wp,r,rough)*(.047+.15*ceramic+.29*metal+.135*eye+.25*fres)*tint;
            color+=metal*gold*power(1.-abs(r.y-.54),53.)*.43;
            color+=ceramic*vec3(.14,.18,.22)*power(nh,386.);
            if(kind==6)color+=bounce(wp,r,.06)*.45;
        }
    }
    if(shadowed) {
        float distance_to_base=max(0.,wp.y);
        float ground=exp(-distance_to_base*.8);
        color*=1.-ground*.33;
    }
    ALBEDO=finish_color(color);
}
