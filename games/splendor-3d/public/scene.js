/* The Lantern Bay scene uses centimetres. All game information remains in the
   normal, per-player room view. No hidden cards or rules go into the renderer. */
import createPieces from './pieces.js';
const base='/games/splendor/room/';
const vertex=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 ink;
layout(location=3) in vec3 c0;
layout(location=4) in vec3 c1;
layout(location=5) in vec3 c2;
layout(location=6) in vec3 origin;
layout(location=7) in vec4 coat;
layout(location=8) in vec4 reversePrint;
layout(location=9) in vec4 properties;
out vec4 surface, frontUV, backUV;
flat out vec4 finish;
uniform vec3 eye, rightDir, upDir, forwardDir;
uniform vec2 lens;
uniform int subject, part;
uniform vec2 rig;
uniform vec4 action;
uniform vec3 anchor;
out vec3 p,n,local;
out vec4 paint;
out vec3 shadowPos;
const vec3 keyDir=normalize(vec3(-.93,.82,.21));
mat2 turn(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
void main(){
 vec3 q=point;
 n=normal; paint=ink; local=q;
 surface=vec4(0);frontUV=coat;backUV=reversePrint;finish=properties;
 if(subject==6){
   mat3 m=mat3(c0,c1,c2);
   p=origin+m*q;
   n=normalize(mat3(normalize(c0),normalize(c1),normalize(c2))*normal);
   surface=ink;
 }else if(subject==0){
   mat3 m=mat3(c0,c1,c2);
   p=m*q+origin;
   local=q*vec3(length(c0),length(c1),length(c2));
   n=normalize(m*(n/vec3(dot(c0,c0),dot(c1,c1),dot(c2,c2))));
   paint=coat;
 } else if(subject==1){
   float time=action.x;
   if(part==2){
     float y=rig.x;
     float blink=smoothstep(.0,.115,abs(mod(time,5.25)-2.64));
     q.y=y+(q.y-y)*mix(.06,1.,blink);
   }
   if(part==1||part==2){
     float pitch=.064+.032*sin(time*1.44)+action.y*.18+action.w*.024;
     float yaw=.098*sin(time*.92)+.105*anchor.x/76.;
     q.y-=21.;
     q.yz=turn(pitch)*q.yz; n.yz=turn(pitch)*n.yz;
     q.xz=turn(yaw)*q.xz; n.xz=turn(yaw)*n.xz;
     q.y+=21.+.32*sin(time*1.89);
   }else if(part==3){
     q+=vec3(0.,3.5,4.)*action.y;
   }
   q.xz=turn(action.z)*q.xz; n.xz=turn(action.z)*n.xz;
   p=anchor+q*rig.y;
 }else{p=q;}
 // Orthographic projection from the warm key. Both passes use the same pose.
 vec3 ray=p-vec3(0.,15.,-38.);
 vec3 axis=normalize(vec3(keyDir.z,0.,-keyDir.x));
 shadowPos=vec3(dot(ray,axis),dot(ray,cross(keyDir,axis)),-dot(ray,keyDir))/vec3(90.,105.,125.);
#ifdef DEPTH_ONLY
 gl_Position=vec4(shadowPos,1.);
#else
 vec3 v=p-eye;
 float z=dot(v,forwardDir);
 gl_Position=vec4(vec2(dot(v,rightDir),dot(v,upDir))*lens,z*1.00286-1.00143,z);
#endif
}`;
const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 eye;
in vec4 surface, frontUV, backUV;
flat in vec4 finish;
uniform sampler2D paper;
uniform sampler2D harbor;
uniform highp sampler2DShadow shade;
uniform float texel;
uniform vec3 seats;
in vec3 shadowPos;
uniform int subject;
uniform float flame, zoom;
in vec3 p,n,local;
in vec4 paint;
out vec4 frag;
float sat(float f){return clamp(f,0.,1.);}
float pw(float f,float e){return pow(max(f,0.),e);}
float hash(vec2 p){
 vec3 r=fract(p.xyx*vec3(.1031,.1137,.1061));
 r+=dot(r,r.yxz+19.19);return fract((r.x+r.y)*r.z);
}
float grain(vec2 p){
 vec2 a=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
const vec3 amber=vec3(1.,.685,.337), blue=vec3(.39,.66,1.);
vec3 lamp(vec3 u,vec3 N,vec3 V,vec3 src,vec3 c,float gloss,float extent){
 vec3 ray=src-u;
 float f=sat(1.-length(ray)/extent);
 vec3 L=normalize(ray);
 return amber*flame*f*f*(c*(.34+.89*sat(.23+.77*dot(L,N)))+pw(dot(N,normalize(V+L)),34.+68.*gloss)*(.14+gloss));
}
// Filter a moving depth map. The narrow bias keeps the paw contacts attached.
float occlusion(vec3 N){
 if(texel<=0. || max(abs(shadowPos.x),abs(shadowPos.y))>=.99)return 0.;
 float slope=1.-sat(dot(N,normalize(vec3(-.93,.82,.21))));
 vec3 q=shadowPos*.5+.5;
 q.z-=texel*(.46+1.45*slope);
 float light=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
   vec2 spread=vec2(float(x),float(y))*max(.0011,texel*1.31);
   light+=texture(shade,vec3(q.xy+spread,q.z));
 }
 return 1.-light/9.;
}
void main(){
 vec3 N=normalize(n), V=normalize(eye-p), R=reflect(-V,N), c=paint.rgb, col;
 float edge=pw(1.-abs(dot(N,V)),2.35);
 if(subject==6){
   int k=int(round(finish.x));
   vec2 uv=surface.xy;
   float face=surface.z;
   float speckle=grain(p.xz*6.4)-.5;
   float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   float radius=length(uv-.5);
   int marks=int(round(max(0.,-finish.w)));
   bool star=(marks&1)!=0, ribbon=(marks&2)!=0, met=(marks&4)!=0;
   vec3 rim=met?vec3(.38,1.32,.84):vec3(1.52,.855,.33);
   if(k>=7){
     if(face<.5)discard;
     float gap=k==8?.5-radius:border;
     float opacity=smoothstep(0.,clamp(finish.z*.78,.055,.31),gap)*finish.y;
     // Use the existing contact shadow to spill a little light onto the felt.
     if(star||met){
       float halo=smoothstep(0.,max(.025,.53*finish.z),gap);
       frag=vec4(rim*.84,halo*.42);return;
     }
     frag=vec4(.035,.011,.014,opacity);return;
   }
   vec3 L=normalize(vec3(-.93,.82,.21));
   float spec=sat(dot(N,normalize(L+V)));
   float sparkle=pw(dot(R,normalize(vec3(-.42,.80,-.37))),31.);
   float shadeAmount=occlusion(N);
   float visibility=1.-.71*shadeAmount;
   vec3 bronze=vec3(.61,.34,.143)+amber*(.22+.44*edge+.7*pw(spec,42.)+.43*sparkle);
   if(k==2||k==3||k==5||k==6){
     // Woven wool inset with brass piping, stacked leather and dark chip wells.
     vec3 felt=k==2?vec3(.056,.225,.203):vec3(.115,.076,.05);
     if(k==6)felt=vec3(.032,.045,.051);
     float hem=k==6?.5-radius:border;
     float wool=grain(p.xz*3.2)-.5;
     col=felt*(.87+.21*wool+.24*speckle+.07*sin(22.*p.z));
     float seam=1.-smoothstep(.001,.0038,abs(hem-.009));
     if(k==2)seam+=.44*(1.-smoothstep(.0006,.002,abs(hem-.018)));
     col=mix(col,bronze,sat(seam));
     if(abs(face)<.5)col=vec3(.26,.127,.043);
   }else if(k==1){
     float theta=atan(uv.y-.5,uv.x-.5);
     if(abs(face)<.5){
       float flute=.5+.5*cos(theta*55.);
       float lip=smoothstep(.16,.29,abs(surface.w-.5));
       vec3 stripe=textureLod(paper,frontUV.xy+frontUV.zw*vec2(.46,.58),1.).rgb;
       col=bronze*(.35+.55*flute+.26*lip+.17*sat(dot(N,L)));
       col=mix(col,stripe*.64+.17*flute,(1.-lip)*.89);
       col+=amber*pw(spec,83.)*.74;
     }else{
       vec3 gem=texture(paper,frontUV.xy+uv*frontUV.zw).rgb;
       float glint=pw(sin(5.*theta+4.*V.x-3.*V.z),7.);
       col=mix(gem,bronze,smoothstep(.464,.479,radius));
       col+=amber*(.08*glint+.17*sparkle+.16*pw(spec,97.));
       if(radius>.444)col+=amber*(.34*glint+.43*sparkle);
     }
   }else if(abs(face)<.5){
     float page=fract(surface.w*finish.z*8.5+.12*sin(uv.x*5.));
     float patina=.08*speckle;
     col=vec3(.83,.634,.365)*(.72+.28*sat(dot(N,L))+patina);
     if(k==4)col*=.64+.32*smoothstep(.06,.26,page);
     if(surface.w>.84)col+=.18*amber;
   }else{
     vec4 ab=face<0.?backUV:frontUV;
     if(face<0.)uv.x=1.-uv.x;
     vec3 ink=texture(paper,ab.xy+uv*ab.zw).rgb;
     float tooth=.05*speckle+.035*(grain(p.xz*1.71)-.5);
     col=ink*(vec3(1.02,.983,.95)+tooth);
     float gilded=smoothstep(.18,.54,ink.r-ink.b);
     col+=amber*(.12*sparkle+.04*pw(spec,14.))*(.36+gilded);
     col=mix(col,bronze,.76*(1.-smoothstep(.003,.013,border)));
   }
   col*=visibility*(.90+.14*sat(N.y));
   col+=finish.y*(.065*col+amber*(.058+.33*(1.-smoothstep(0.,.036,k==1?.5-radius:border))));
   // Marks sit on the physical face, never its back, the hit rectangle or
   // another player's concealed card. They stay still under reduced motion.
   if(face>.5&&marks!=0){
     float aa=clamp(fwidth(uv.x)*.7,.003,.025);
     if(star||met){
       col+=rim*.21*exp(-border*27.);
       col=mix(col,rim,.93*(1.-smoothstep(.023-aa,.023+aa,border)));
     }
     if(star){
       // Four-point gold inlay between the corner bonus and any stronghold.
       vec2 d=abs(uv-vec2(.825,.58))*vec2(1.,1.358);
       float disk=length(d);
       float diamond=max(d.x,d.y)+2.15*min(d.x,d.y);
       vec3 seal=mix(vec3(.14,.076,.027),rim,smoothstep(.104-aa,.104+aa,disk));
       seal=mix(seal,vec3(1.65,1.29,.56),1.-smoothstep(.11-aa,.11+aa,diamond));
       col=mix(col,seal,1.-smoothstep(.124-aa,.124+aa,disk));
     }
     if(ribbon){
       // A small notched tab leaves both top corners and the price readable.
       float x=abs(uv.x-.447);
       float tab=max(x-.087,uv.y*1.358-.146-x*.59);
       vec3 silk=mix(vec3(.075,.53,.79),vec3(.72,1.22,1.41),smoothstep(-.04,-.017,tab));
       silk=mix(silk,vec3(.025,.14,.25),smoothstep(-.019,-.008,tab));
       col=mix(col,silk,1.-smoothstep(-aa,aa,tab));
       col+=vec3(.07,.54,.91)*.24*exp(-max(tab,0.)*28.);
     }
   }
 }else if(subject==5){
   vec2 uv=vec2(.5+p.x/516.,.5-(p.y+21.)/258.);
   col=texture(harbor,uv).rgb*vec3(.83,.89,1.);
   vec2 s=vec2(abs(uv.x-.5)*2.-.665,uv.y-.421);
   col+=amber*exp(-dot(s,s)*60.)*.23*flame;
 }else if(subject==4){
   float r=length(p.xz/vec2(1.,.84));
   if(r>110.)discard;
   vec2 a=p.xz;
   a.y+=.57*sin(a.x*.105+a.y*.36)+grain(a*vec2(.045,.171));
   float ring=grain(a*vec2(.05,.81));
   float hair=grain(a*vec2(.137,3.9));
   col=mix(vec3(.185,.064,.04),vec3(.673,.337,.167),.28*ring+.31*hair+.24*grain(a*vec2(.064,.22))+.05*sin(17.*ring+a.y*4.));
   col*=.67+.47*exp(-dot(p.xz,p.xz)/5600.);
   float gold=max(1.-smoothstep(.085,.22,abs(r-104.)),1.-smoothstep(.13,.35,abs(r-106.)));
   col=mix(col,amber*.89,gold);
   col+=amber*pw(dot(R,normalize(vec3(-.59,.56,-.57))),14.)*.11;
   vec2 foot=vec2(abs(p.x)-65.,p.z+45.);
   col*=1.-.55*exp(-dot(foot,foot)*.0043)*(p.x<0.?seats.x:seats.z);
   col*=1.-vec3(.43,.47,.48)*occlusion(N);
   col*=1.-.40*seats.y*exp(-dot(p.xz+vec2(0,74.),p.xz+vec2(0,74.))*.003);
 }else if(subject>0){
   int k=int(round(paint.w*16.));
   vec3 L=normalize(vec3(-.93,.82,.21));
   float shadow=occlusion(N);
   float key=sat((dot(N,L)+.27)/1.27)*flame*(1.-.79*shadow);
   float fill=sat(dot(N,vec3(.77,.22,.60)));
   float rim=pw(dot(N,vec3(.321,.436,-.84)),2.1);
   float warm=pw(dot(N,vec3(-.79,.39,-.47)),2.4);
   vec3 soft=mix(vec3(.55,.388,.31),vec3(.458,.56,.712),sat(.5+.5*N.y))+.224*fill;
   col=c*(soft+vec3(.64,.495,.34)*key+blue*.36*rim+amber*.31*warm);
   col+=rim*(.16+.54*edge)*blue+warm*(.16+.46*edge)*amber;
   float spec=sat(dot(N,normalize(L+V)));
   if(k<=1){
     vec2 a=vec2(local.x+local.z*.37,local.y-local.z*.31);
     a.x+=.17*sin(1.73*a.y+a.x*.7)+.36*grain(a*.42);
     float fiber=grain(a*vec2(8.,2.86))-.5;
     float weave=sin(14.*a.x+.4*sin(a.y*9.))*sin(a.y*8.);
     col*=1.+.207*fiber+.057*weave*float(k==1);
     col+=amber*.076*pw(spec,9.)+edge*(.085+.209*sat(N.y+.13))*mix(blue,vec3(1.,.89,.76),sat(.5-N.x));
   }else if(k==7){col=vec3(1.,.985,.93);}
   else{
     float gleam=pw(dot(R,normalize(vec3(-.47,.69,.55))),145.)+pw(dot(R,normalize(vec3(.63,.61,-.5))),92.);
     col+=amber*(pw(spec,154.)*.8+.5*gleam)+blue*.19*edge;
     if(k==3)col+=amber*.4*pw(1.-abs(R.y-.22),21.);
   }
   col*=1.-.10*shadow;
   col*=1.-.35*exp(-max(0.,p.y)*.83);
 }else{
   int k=int(round(paint.a*10.));
   vec2 a=abs(N.y)>.7?local.xz:vec2(local.x+.72*local.z,local.y+.32*local.z);
   float fleck=grain(a*2.51)-.5;
   if(k==0)c*=.79+.39*grain(a*vec2(.07,1.84)+grain(a*.12)*3.5)+fleck*.095;
   if(k==2||k==3)c=c*(.97+.115*fleck)+edge*.067;
   float gloss=k==1?1.:(k==4?.36:0.);
   vec3 u=vec3(abs(p.x),p.yz), nn=vec3(N.x*sign(p.x),N.yz), vv=vec3(V.x*sign(p.x),V.yz);
   col=c*(vec3(.38,.335,.377)+vec3(.087,.15,.25)*(.55+.45*N.y));
   col+=lamp(u,nn,vv,vec3(78,62,220),c,gloss,146.)*2.35;
   col+=lamp(u,nn,vv,vec3(187,52,45),c,gloss,158.)*2.35;
   col+=lamp(u,nn,vv,vec3(171,51,-126),c,gloss,151.)*2.1;
   col+=lamp(p,N,V,vec3(0,92,49),c,gloss,215.)*1.39;
   col+=lamp(p,N,V,vec3(0,104,184),c,gloss,137.)*1.16;
   if(k==1)col=col*(.51+.17*fleck)+amber*(.16+.48*edge+.34*exp(-abs(R.y-.12+fleck*.06)*13.));
   if(abs(p.x)>186.||p.z>226.){float shelf=mod(p.y+69.,36.);col*=.61+.39*smoothstep(0.,6.,min(shelf,36.-shelf));}
   if(k==5)col=vec3(1.,.855,.54)+.23*N.y;
 }
 if(subject!=6||finish.w<.5)col*=1.-.63*zoom;
 vec3 peak=max(vec3(0.),col-.81);
 col=min(vec3(.81),col)+.19*peak/(peak+.19);
 frag=vec4(col+vec3(.003,.008,.016),1.);
}`;
const view=(g,name,count,type,step,offset,div=0,norm=false)=>{
  g.enableVertexAttribArray(name);
  g.vertexAttribPointer(name,count,type,norm,step,offset);
  g.vertexAttribDivisor(name,div);
};
async function get(url,type){
 const res=await fetch(url);
 if(!res.ok)throw Error('Room resource unavailable '+url);
 return res[type]();
}
function scene(canvas,avatars){
 const {seated,eyeHeight}=globalThis.LanternCast;
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'});
 if(!gl)throw Error('WebGL2 unavailable');
 const draws=[];
 function program(vs,fs){
 const prog=gl.createProgram(),locations={};
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh);gl.deleteShader(sh);
 }
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 for(const name of ['eye','forwardDir','rightDir','upDir','lens','anchor','action','flame','subject','part','rig','shade','texel','seats','paper','zoom'])locations[name]=gl.getUniformLocation(prog,name);
 return {prog,...locations};
 }
 const depth=program(vertex.replace('#version 300 es','#version 300 es\n#define DEPTH_ONLY'), '#version 300 es\nprecision highp float;void main(){}');
 const L=program(vertex,fragment);
 gl.uniform1i(L.paper,2);
 const fbo=gl.createFramebuffer(),shade=gl.createTexture();
 gl.activeTexture(gl.TEXTURE1);
 gl.bindTexture(gl.TEXTURE_2D,shade);
 for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
  [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
  [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])
   gl.texParameteri(gl.TEXTURE_2D,key,value);
 gl.uniform1i(L.shade,1);
 gl.activeTexture(gl.TEXTURE0);
 let resolution=0;
 function shadowTarget(size){
   if(resolution===size)return;
   gl.activeTexture(gl.TEXTURE1);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
   gl.activeTexture(gl.TEXTURE0);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shade,0);
   gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   resolution=size;
 }
 shadowTarget(1);
 gl.enable(gl.DEPTH_TEST);
 gl.clearColor(.043,.085,.12,1);
 const buffer=(data,kind=gl.ARRAY_BUFFER)=>{
   gl.bindBuffer(kind,gl.createBuffer());gl.bufferData(kind,data,gl.STATIC_DRAW);
 };
 const pieces=createPieces(gl,view,buffer);
 const texture=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([21,46,68,255]));
 let disposed=false,ready=false;
 const plane=(what,positions)=>{
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   buffer(new Float32Array(positions));view(gl,0,3,gl.FLOAT,0,0);
   buffer(new Uint16Array([0,1,2,0,2,3]),gl.ELEMENT_ARRAY_BUFFER);
   draws.push({vao,what,count:6});
 };
 plane(5,[-258,-150,-171,258,-150,-171,258,108,-171,-258,108,-171]);
 plane(4,[-110,0,-93,110,0,-93,110,0,93,-110,0,93]);
 function props(groups){
  for(const [mesh,idx,instances] of groups){
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   buffer(new Float32Array(mesh.map(x=>x*.001)));
   view(gl,0,3,gl.FLOAT,24,0);view(gl,1,3,gl.FLOAT,24,12);
   buffer(new Uint16Array(idx),gl.ELEMENT_ARRAY_BUFFER);
   const groups=new Map();
   for(let j=0;j<instances.length;j+=13){
    const x=instances[j+9]*.001,z=instances[j+11]*.001;
    const distant=Math.abs(x)>163||z>198||z< -119;
    // The hanging fixture is between the overhead lens and the game.
    // Give it a separate batch so it remains visible in free look.
    const pendant=Math.abs(x)<40&&z>0&&z<83&&instances[j+10]>80000;
    const sector=pendant?'pendant':distant?Math.round(Math.atan2(x,96-z)*8/Math.PI):undefined;
    if(!groups.has(sector))groups.set(sector,[]);
    const m=groups.get(sector);
    for(let i=0;i<12;i++)m.push(instances[j+i]*.001);
    const color=instances[j+12];
    for(let i=24;i>=0;i-=8)m.push(((color>>>i)&255)/255);
   }
   const all=[...groups.values()].flat();
   buffer(new Float32Array(all));
   for(let i=0;i<4;i++)view(gl,3+i,3,gl.FLOAT,64,i*12,1);
   view(gl,7,4,gl.FLOAT,64,48,1);
   let offset=0;
   for(const [sector,m] of groups){
     draws.push({vao,what:0,count:idx.length,instances:m.length/16,sector,offset,store:gl.getParameter(gl.ARRAY_BUFFER_BINDING)});
     offset+=m.length*4;
   }
  }
 }
 // This reader targets only the three indexed, vertex-painted GLBs in the project.
 function actor(data,avatar){
  const n=new DataView(data).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,n)));
  const bin=new Uint8Array(data,28+n);
  for(const node of model.nodes){
   if(node.mesh===undefined)continue;
   const piece=model.meshes[node.mesh].primitives[0],vao=gl.createVertexArray();
   gl.bindVertexArray(vao);
   const paw=avatar==='raccoon'||avatar==='owl'?'PawL':'PawR';
   const part=node.name.startsWith('Eyes')?2:node.name.startsWith('Head')?1:node.name.startsWith(paw)?3:0;
   let count,type;
   for(const [location,key] of ['POSITION','NORMAL','COLOR_0','indices'].entries()){
    const a=model.accessors[key==='indices'?piece.indices:piece.attributes[key]],b=model.bufferViews[a.bufferView];
    const start=(b.byteOffset||0)+(a.byteOffset||0);
    if(key==='indices'){
     count=a.count;type=a.componentType;
     buffer(bin.subarray(start,(b.byteOffset||0)+b.byteLength),gl.ELEMENT_ARRAY_BUFFER);
    }else{
     buffer(bin.subarray(start,(b.byteOffset||0)+b.byteLength));
     view(gl,location,key==='COLOR_0'?4:3,a.componentType,b.byteStride||0,0,0,!!a.normalized);
    }
   }
   draws.push({vao,part,what:1,avatar,count,type});
  }
 }
 const loaded=Promise.all([
  get(base+'salon.json','json').then(v=>!disposed&&props(v)),
  ...seated(avatars).map(id=>get(base+id+'.glb','arrayBuffer').then(v=>!disposed&&actor(v,id))),
  get(base+'inn.png','blob').then(b=>createImageBitmap(b)).then(pic=>{
   if(!disposed){gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);gl.generateMipmap(gl.TEXTURE_2D);}
   pic.close();
  })
 ]).then(()=>{ready=true;});
 const anchors=[[-76,0,-70],[0,0,-106],[76,0,-70]];
 // A model may appear in multiple chairs. Reuse its GPU buffers in both passes.
 const seats=[[],[],[]];
 let castKey='';
 function assignSeats(faces){
   const key=faces.join();
   if(castKey===key)return;
   castKey=key;
   for(let i=0;i<3;i++)seats[i]=faces[i]?draws.filter(m=>m.avatar===faces[i]):[];
 }
 let fence;
 function paint(t,cam){
   if(!ready||disposed)return;
   // Never queue more frames than the device can draw.
   if(fence){
     if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return false;
     gl.deleteSync(fence);fence=null;
   }
   const {w,h,ratio,pitch,yaw,eye,fov,move,talk}=cam;
   const width=Math.round(w*ratio),height=Math.round(h*ratio);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
   assignSeats(cam.faces);
   function pose(uniforms,i){
     const id=cam.faces[i];
     gl.uniform2f(uniforms.rig,eyeHeight[id],id==='owl'?.917:.88);
     gl.uniform3fv(uniforms.anchor,anchors[i]);
     gl.uniform4f(uniforms.action,t+1.74*i,move[i],(i-1)*.733,talk[i]?Math.sin(t*14):0);
   }
   if(pieces.update(cam)===false)return;
   shadowTarget(cam.shadow||1);
   if(cam.shadow){
     gl.useProgram(depth.prog);
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
     gl.viewport(0,0,resolution,resolution);
     gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.enable(gl.POLYGON_OFFSET_FILL);
     gl.polygonOffset(1.,1.);
     for(let i=0;i<3;i++)if(cam.occupied[i])for(const m of seats[i]){
       gl.bindVertexArray(m.vao);
       gl.uniform1i(depth.subject,m.what);
       gl.uniform1i(depth.part,m.part||0);
       pose(depth,i);
       gl.drawElements(gl.TRIANGLES,m.count,m.type,0);
     }
     pieces.draw(depth,true);
     gl.disable(gl.POLYGON_OFFSET_FILL);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     gl.useProgram(L.prog);
     gl.viewport(0,0,width,height);
   }
   gl.uniform1f(L.texel,cam.shadow?1/resolution:0);
   gl.uniform3fv(L.seats,cam.occupied.map(Number));
   const sx=Math.sin(yaw),cx=Math.cos(yaw),sy=Math.sin(pitch),cy=Math.cos(pitch);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform3fv(L.eye,eye);
   gl.uniform3f(L.rightDir,cx,0,sx);
   gl.uniform3f(L.upDir,-sx*sy,cy,cx*sy);
   gl.uniform3f(L.forwardDir,sx*cy,sy,-cx*cy);
   gl.uniform2f(L.lens,fov*h/w,fov);
   gl.uniform1f(L.zoom,pieces.zoom);
   gl.uniform1f(L.flame,1.+.017*Math.sin(t*2.3));
   for(const m of draws){
     if(m.avatar)continue;
     if(m.sector==='pendant'){
       if(!cam.looking)continue;
     }else if(m.sector!==undefined){
       const theta=m.sector*Math.PI/8, rel=theta-yaw;
       if(Math.cos(rel)<-.24&&Math.abs(pitch)<.98)continue;
     }
     gl.bindVertexArray(m.vao);
     if(m.store){
       gl.bindBuffer(gl.ARRAY_BUFFER,m.store);
       for(let i=0;i<4;i++)view(gl,3+i,3,gl.FLOAT,64,m.offset+i*12,1);
       view(gl,7,4,gl.FLOAT,64,m.offset+48,1);
     }
     gl.uniform1i(L.subject,m.what);
     gl.uniform1i(L.part,m.part||0);

     gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type||gl.UNSIGNED_SHORT,0,m.instances||1);
   }
   for(let i=0;i<3;i++)if(cam.occupied[i])for(const m of seats[i]){
     gl.bindVertexArray(m.vao);
     gl.uniform1i(L.subject,m.what);
     gl.uniform1i(L.part,m.part||0);
     pose(L,i);
     gl.drawElements(gl.TRIANGLES,m.count,m.type,0);
   }
   pieces.draw(L);
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
 }
 return {paint,loaded,attach:pieces.attach,dispose(){pieces.dispose();disposed=true;gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
export default scene;
