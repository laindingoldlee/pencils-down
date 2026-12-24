shader_type spatial;
render_mode unshaded, fog_disabled;
varying vec3 pos;
varying vec3 local;
varying vec4 paint;
void vertex(){
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 local=VERTEX*vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 paint=COLOR;
}
float hash(vec2 p){
 vec3 s=fract(p.xyx*vec3(.1031,.1137,.1061));
 s+=dot(s,s.yxz+19.19);
 return fract((s.x+s.y)*s.z);
}
float nor(vec2 p){
 vec2 u=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(u),hash(u+vec2(1,0)),f.x),mix(hash(u+vec2(0,1)),hash(u+vec2(1)),f.x),f.y);
}
vec3 practical(vec3 p, vec3 n, vec3 v, vec3 c, float gloss, vec3 src,float radius,vec3 tint){
 vec3 d=src-p;float f=clamp(1.-length(d)/radius,0.,1.);
 vec3 sun=normalize(d);
 float ln=clamp(dot(n,sun)*.79+.21,0.,1.);
 float h=max(0.,dot(n,normalize(v+sun)));
 float s=pow(h,mix(24.,94.,gloss));
 return (c*(.32+.95*ln)+s*(.09+gloss*.78))*tint*f*f;
}
void fragment(){
 vec3 v=normalize(CAMERA_POSITION_WORLD-pos);
 vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
 vec3 p=pos;
 vec3 c=paint.rgb;
 int kind=int(round(paint.a*10.));
 float metal=float(kind==1);
 float gloss=metal+.34*float(kind==4);
 vec2 a=vec2(local.x+.77*local.z,local.y+.32*local.z);
 if(abs(n.y)>.68)a=local.xz;
 float fleck=nor(a*vec2(2.87,2.28))-.5;
 if(kind==0){
  float grain=nor(a*vec2(.07,1.94)+nor(a*.12)*3.5);
  c*=.78+.43*grain+.081*sin(20.*grain+.76*a.y)+fleck*.12;
 }else if(kind==2){
  c*=.96+.14*fleck;
  c+=.078*pow(1.-abs(dot(v,n)),3.);
 }else if(kind==3){
  c*=.94+.085*fleck;
  c+=.065*pow(max(0.,1.-dot(v,n)),2.);
 }
 vec3 g=vec3(abs(p.x),p.y,p.z);
 vec3 nn=vec3(n.x*sign(p.x),n.yz);
 vec3 vv=vec3(v.x*sign(p.x),v.yz);
 vec3 col=c*(vec3(.38,.335,.377)+vec3(.087,.15,.25)*(.55+.45*n.y));
 vec3 fire=vec3(1.,.654,.325);
 col+=practical(g,nn,vv,c,gloss,vec3(78,62,220),146.,fire*2.35);
 col+=practical(g,nn,vv,c,gloss,vec3(187,52,45),158.,fire*2.35);
 col+=practical(g,nn,vv,c,gloss,vec3(171,51,-126),151.,fire*2.1);
 col+=practical(p,n,v,c,gloss,vec3(0,92,49),215.,fire*1.39);
 col+=practical(p,n,v,c,gloss,vec3(0,104,184),137.,fire*1.16);
 float edge=clamp(1.-abs(dot(v,n)),0.,1.);
 if(kind==1){
  vec3 ray=reflect(-v,n);
  float horizon=exp(-abs(ray.y-.12+fleck*.06)*13.);
  vec3 frost=vec3(.38,.46,.66)*smoothstep(.5,.98,-ray.z)*smoothstep(.0,.39,ray.y);
  col=col*(.53+.18*fleck)+c*(.13+frost)+fire*horizon*.31;
 }
 col+=metal*(vec3(.42,.276,.128)*pow(edge,2.)+vec3(.24,.16,.095)*pow(1.-abs(n.y-.2)*.7,5.));
 if(abs(p.x)>186.||p.z>226.){
  float shelf=mod(p.y+69.,36.);
  float shade=smoothstep(0.,6.,min(shelf,36.-shelf));
  col*=.61+.39*shade;
 }
 col*=.72+.28*smoothstep(-73.,-48.,p.y);
 if(kind==5)col=vec3(1.,.855,.54)+.23*n.y;
 ALBEDO=col/(1.+.24*max(vec3(0.),col-.6));
}
