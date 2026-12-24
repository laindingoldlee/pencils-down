/* The Lantern Bay scene uses centimetres. All game information remains in the
   normal, per-player room view. No hidden cards or rules go into the renderer. */
(() => {
'use strict';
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
uniform vec3 eye, rightDir, upDir, forwardDir;
uniform vec2 lens;
uniform int subject, part;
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
 if(subject==0){
   mat3 m=mat3(c0,c1,c2);
   p=m*q+origin;
   local=q*vec3(length(c0),length(c1),length(c2));
   n=normalize(m*(n/vec3(dot(c0,c0),dot(c1,c1),dot(c2,c2))));
   paint=coat;
 } else if(subject<=3){
   float time=action.x;
   if(part==2){
     float y=subject==1?31.5:(subject==2?31.:30.2);
     float blink=smoothstep(.0,.115,abs(mod(time,5.25)-2.64));
     q.y=y+(q.y-y)*mix(.06,1.,blink);
   }
   if(part==1||part==2){
     float pitch=.064+.032*sin(time*1.44)+action.y*.18+action.w*.024;
     float yaw=.098*sin(time*.92)+.105*float(subject-2);
     q.y-=21.;
     q.yz=turn(pitch)*q.yz; n.yz=turn(pitch)*n.yz;
     q.xz=turn(yaw)*q.xz; n.xz=turn(yaw)*n.xz;
     q.y+=21.+.32*sin(time*1.89);
   }else if(part==3){
     q+=vec3(0.,3.5,4.)*action.y;
   }
   q.xz=turn(action.z)*q.xz; n.xz=turn(action.z)*n.xz;
   p=anchor+q*(subject==2?1.01:.88);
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
uniform sampler2D harbor;
uniform highp sampler2DShadow shade;
uniform float texel;
uniform vec3 seats;
in vec3 shadowPos;
uniform int subject;
uniform float flame;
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
 if(subject==5){
   vec2 uv=vec2(.5+p.x/516.,.5-(p.y+21.)/258.);
   col=texture(harbor,uv).rgb*vec3(.83,.89,1.);
   vec2 s=vec2(abs(uv.x-.5)*2.-.665,uv.y-.421);
   col+=amber*exp(-dot(s,s)*60.)*.23*flame;
 }else if(subject==4){
   float r=length(p.xz/vec2(1.,.765));
   if(r>86.)discard;
   vec2 a=p.xz;
   a.y+=.57*sin(a.x*.105+a.y*.36)+grain(a*vec2(.045,.171));
   float ring=grain(a*vec2(.05,.81));
   float hair=grain(a*vec2(.137,3.9));
   col=mix(vec3(.185,.064,.04),vec3(.673,.337,.167),.28*ring+.31*hair+.24*grain(a*vec2(.064,.22))+.05*sin(17.*ring+a.y*4.));
   col*=.67+.47*exp(-dot(p.xz,p.xz)/5600.);
   float gold=max(1.-smoothstep(.085,.22,abs(r-81.)),1.-smoothstep(.13,.35,abs(r-83.)));
   col=mix(col,amber*.89,gold);
   col+=amber*pw(dot(R,normalize(vec3(-.59,.56,-.57))),14.)*.11;
   vec2 foot=vec2(abs(p.x)-54.,p.z+28.);
   col*=1.-.55*exp(-dot(foot,foot)*.0043)*(p.x<0.?seats.x:seats.z);
   col*=1.-vec3(.43,.47,.48)*occlusion(N);
   col*=1.-.40*seats.y*exp(-dot(p.xz+vec2(0,49.),p.xz+vec2(0,49.))*.003);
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
function scene(canvas){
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
 for(const name of ['eye','forwardDir','rightDir','upDir','lens','anchor','action','flame','subject','part','shade','texel','seats'])locations[name]=gl.getUniformLocation(prog,name);
 return {prog,...locations};
 }
 const depth=program(vertex.replace('#version 300 es','#version 300 es\n#define DEPTH_ONLY'), '#version 300 es\nprecision highp float;void main(){}');
 const L=program(vertex,fragment);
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
 plane(4,[-86,0,-66,86,0,-66,86,0,66,-86,0,66]);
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
    const sector=distant?Math.round(Math.atan2(x,96-z)*8/Math.PI):undefined;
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
 function actor(data,what){
  const n=new DataView(data).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,n)));
  const bin=new Uint8Array(data,28+n);
  for(const node of model.nodes){
   if(node.mesh===undefined)continue;
   const piece=model.meshes[node.mesh].primitives[0],vao=gl.createVertexArray();
   gl.bindVertexArray(vao);
   const part=node.name.startsWith('Eyes')?2:node.name.startsWith('Head')?1:node.name.startsWith(what===1?'PawR':'PawL')?3:0;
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
   draws.push({vao,part,what,count,type});
  }
 }
 const loaded=Promise.all([
  get(base+'salon.json','json').then(v=>!disposed&&props(v)),
  ...['fox','owl','raccoon'].map((name,i)=>get(base+name+'.glb','arrayBuffer').then(v=>!disposed&&actor(v,i+1))),
  get(base+'inn.png','blob').then(b=>createImageBitmap(b)).then(pic=>{
   if(!disposed){gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);gl.generateMipmap(gl.TEXTURE_2D);}
   pic.close();
  })
 ]).then(()=>{ready=true;});
 const anchors=[[-62,0,-48],[0,0,-72],[62,0,-48]];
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
   function pose(uniforms,m){
     const i=m.what-1;
     gl.uniform3fv(uniforms.anchor,anchors[i]);
     gl.uniform4f(uniforms.action,t+1.74*i,move[i],(i-1)*.733,talk[i]?Math.sin(t*14):0);
   }
   shadowTarget(cam.shadow||1);
   if(cam.shadow){
     gl.useProgram(depth.prog);
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
     gl.viewport(0,0,resolution,resolution);
     gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.enable(gl.POLYGON_OFFSET_FILL);
     gl.polygonOffset(1.,1.);
     for(const m of draws){
       if(!(m.what>=1&&m.what<=3&&cam.occupied[m.what-1]))continue;
       gl.bindVertexArray(m.vao);
       gl.uniform1i(depth.subject,m.what);
       gl.uniform1i(depth.part,m.part||0);
       pose(depth,m);
       gl.drawElements(gl.TRIANGLES,m.count,m.type,0);
     }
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
   gl.uniform1f(L.flame,1.+.017*Math.sin(t*2.3));
   for(const m of draws){
     if(m.what>=1&&m.what<=3&&!cam.occupied[m.what-1])continue;
     if(m.sector!==undefined){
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
     if(m.what>=1&&m.what<=3){
       pose(L,m);
     }
     gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type||gl.UNSIGNED_SHORT,0,m.instances||1);
   }
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
 }
 return {paint,loaded,dispose(){disposed=true;gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
window.LanternScene=scene;
})();
