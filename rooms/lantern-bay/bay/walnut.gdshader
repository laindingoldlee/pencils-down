shader_type spatial;
render_mode unshaded;
varying vec3 local;
void vertex(){local=VERTEX;}
float random2(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
 return mix(mix(random2(p),random2(p+vec2(1,0)),f.x),mix(random2(p+vec2(0,1)),random2(p+vec2(1,1)),f.x),f.y);
}
void fragment(){
 vec2 p=local.xz;
 float plank=floor(p.y/10.);
 float seed=random2(vec2(13.,plank));
 vec2 v=p+seed*300.;
 v.y+=noise(v*vec2(.036,.14))*.75+.34*sin(v.x*.1)+v.x*.018;
 float grain=noise(v*vec2(.064,1.4))*.44+noise(v*vec2(.18,7.))*.26+noise(v*vec2(.023,.33))*.3;
 float rings=sin(v.y*6.+5.*grain+2.*sin(v.x*.14+v.y*.83));
 float value=.58*grain+.065*rings+.17*seed+.12;
 float edge=length(p/86.);
 vec3 wood=mix(vec3(.19,.066,.05),vec3(.69,.354,.164),value);
 wood+=vec3(.115,.068,.032)*smoothstep(0.,1.,1.-edge);
 wood*=.74+.26*smoothstep(0.,.012,fract(p.y/10.));
 wood*=.75+.25*smoothstep(.0,1.,1.-edge);
 vec2 d=abs(p-vec2(0.,-4.2))-vec2(46.,26.);
 wood*=.6+.4*smoothstep(0.,2.2,max(d.x,d.y));
 if(edge>.945)wood*=.68;
 if(abs(edge-.937)<.002 || abs(edge-.929)<.001 || abs(edge-.987)<.002)wood=vec3(.78,.50,.22);
 ALBEDO=wood;
}
