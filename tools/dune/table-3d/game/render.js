
'use strict';
const $=q=>document.querySelector(q),cv=$('#world'),gl=cv.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true})
const tau=Math.PI*2,cos=Math.cos,sin=Math.sin,clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
if(!gl){$('#status').textContent='This table requires WebGL 2. Try Chrome or Edge with hardware acceleration enabled.';throw Error('WebGL 2')}
const vs='#version 300 es\nlayout(location=0)in vec3 pos;layout(location=1)in vec3 norm;layout(location=2)in vec3 col;layout(location=3)in vec2 coord;layout(location=4)in float style;uniform vec3 eye,rt,up,fw;uniform vec2 lens,fit;out vec2 uv;out vec3 xyz,N,rgb;flat out float m;void main(){xyz=pos;N=norm;rgb=col;uv=coord;m=style;vec3 q=pos-eye;float d=dot(q,fw);gl_Position=vec4(dot(q,rt)/lens.x+fit.x*d,dot(q,up)/lens.y,d*1.04-fit.y,d);}'
const frag=`#version 300 es
precision highp float;
in vec3 rgb,N,xyz;in vec2 uv;flat in float m;uniform sampler2D tex;uniform vec3 eye;out vec4 pixel;
float hsh(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p);vec2 u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hsh(i),hsh(i+vec2(1,0)),u.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1)),u.x),u.y);}
void main(){
vec3 color=rgb;vec3 n=normalize(N),V=normalize(eye-xyz),L=normalize(vec3(-.66,1.,-.48));float diff=max(0.,dot(n,L));float shade=.56+diff*.55;float spec=pow(max(0.,dot(n,normalize(V+L))),36.);float a=1.;vec2 q=xyz.xz;
if(m==1.){vec4 pic=texture(tex,uv);color=pic.rgb*rgb;a=pic.a;shade=.985;spec*=.06;}
else if(m==2.){
 float plank=floor(q.y/13.5);float z=q.y+3.45*noise(q*vec2(.018,.078))+.32*noise(q*vec2(.11,.42));
 float fine=noise(vec2(q.x*.108,z*6.4));float grain=noise(vec2(q.x*.033,z*1.1));float ring=.6+.4*sin(z*8.+grain*4.+plank);
 color=mix(vec3(.076,.036,.018),vec3(.362,.198,.108),fine*.29+grain*.47+ring*.14+.16*hsh(vec2(5.,plank)));
 color*=.5+.5*smoothstep(0.,.006,abs(fract(q.y/13.5+.5)-.5));spec*=.15;
}else if(m==3.){float fuzz=noise(q*28.);float wave=noise(q*vec2(.13,.42));float thread=sin(34.*q.x+q.y)*sin(36.*q.y);color*=.86+.18*wave+.22*fuzz+.034*thread;
 color+=vec3(.1,.08,.035)*step(abs(length(q)-69.),.09);spec*=.06;
}else if(m==4.){float d=length(uv*2.-1.);a=(1.-smoothstep(.42,1.,d))*.55;pixel=vec4(.025,.012,.015,a);return;}
else if(m==5.){float r=abs(sin(n.x*5.+n.z*8.+n.y*3.));color*=.83+.46*r;spec=1.6*spec+.19*pow(1.-abs(dot(V,n)),2.);}
else if(m==6.){vec2 d=abs(uv-.5);float edge=max(d.x,d.y);float di=abs(d.x+d.y*.8-.33);
vec2 g=(uv-.5)*vec2(1.,1.41);float radius=length(g);float theta=atan(g.y,g.x);float ray=cos(theta*32.);float ripple=cos(87.*(radius+.04*sin(3.*theta)));color*=.83+.09*ripple+.14*ray;float aa=max(fwidth(radius),.006);float line=min(min(abs(radius-.264),abs(radius-.205)),min(abs(edge-.443),min(abs(edge-.405),abs(di))));if(radius<.096||line<aa*.82||radius<.19&&radius>.143&&ray>.6)color=vec3(.91,.72,.39);if(edge>.473)color=vec3(.10,.064,.03);spec*=.1;}
else if(m==7.){color*=.85+.13*sin(xyz.y*43.);spec*=.12;}
else if(m==8.){a=.3;shade=1.;spec=0.;}
float lamp=exp(-length(q-vec2(-66,-61))*.019);float light=1.-smoothstep(43.,156.,length(q*vec2(.91,1.04)))*.43;
vec3 tint=m==1.?vec3(1.):vec3(1.,.966,.91)+lamp*vec3(.42,.22,.05);pixel=vec4(light*(color*shade*tint+vec3(1.,.88,.62)*spec*.46),a);
}`
function shader(type,src){let v=gl.createShader(type);gl.shaderSource(v,src);gl.compileShader(v);if(!gl.getShaderParameter(v,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(v));return v}
const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr)
const ub=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ub)
;[3,3,3,2,1].forEach((v,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,v,gl.FLOAT,false,48,[0,12,24,36,44][i])})
gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
const uni=Object.fromEntries(['rt','fw','up','eye','lens','fit'].map(k=>[k,gl.getUniformLocation(pr,k)]))
const aniso=gl.getExtension('EXT_texture_filter_anisotropic')
const textures=new Map(),pool=new Map()
const plus=(v,a,k)=>v.map((x,i)=>x+a[i]*k)
const cam={x:0,z:3,tilt:.43,yaw:0,zoom:1},world={};let frameReq=0,needRebuild=true,batches,areas,dataSet=[],animation=null,hot=null,curTex='',geometry=[]
function invalidate(mesh=true){needRebuild=needRebuild||mesh;if(!frameReq)frameReq=requestAnimationFrame(render)}
function texture(key){
 if(textures.has(key))return textures.get(key)
 let handle=gl.createTexture();textures.set(key,handle);gl.bindTexture(gl.TEXTURE_2D,handle)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([58,41,34,255]))
 let img=new Image();img.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,handle);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 if(key===S.key)$('#status').hidden=true;invalidate(false)}
 img.onerror=()=>console.error('Texture unavailable',key);img.src=BOARDS[key]?.img||CARDS[key].img;return handle
}
// Same coordinate convention as Lantern Bay. The lens orbits a point on the table.
function camera(){
 const w=cv.clientWidth,h=cv.clientHeight,scale=Math.min(1.8,devicePixelRatio)
 const width=Math.round(w*scale),height=Math.round(h*scale)
 if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height;gl.viewport(0,0,width,height)}
 const a=cam.yaw,b=cam.tilt,rt=[cos(a),0,sin(a)],up=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],fw=[sin(a)*sin(b),-cos(b),-cos(a)*sin(b)]
 const wide=w>850&&h>615,dx=wide?(w>1090?49:27):0,side=wide?(w>1090?304:260):0;const dist=Math.max(h<=650?240:222,(BW+51)*1.6*h/(w-side)+10)/cam.zoom,eye=plus([cam.x,0,cam.z],fw,-dist),lens=[.321*w/h,.321]
 gl.uniform2f(uni.fit,2*dx/w,dist*.49);Object.assign(world,{eye,rt,up,fw,w,h,lens,dx});for(let k of ['eye','rt','up','fw'])gl.uniform3fv(uni[k],world[k]);gl.uniform2fv(uni.lens,lens)
}
function ground(x,y,level=0){
 const {eye,rt,up,fw,w,h,lens}=world
 let dir=plus(plus(fw,rt,(2*(x-world.dx)/w-1)*lens[0]),up,(1-2*y/h)*lens[1])
 return plus(eye,dir,(level-eye[1])/dir[1])
}
function color(col){if(pool.has(col))return pool.get(col);let v=col.slice(1).match(/../g).map(n=>parseInt(n,16)/255);pool.set(col,v);return v}
function use(key=''){if(curTex!==key){if(geometry.length)batches.push([curTex,geometry]);curTex=key;geometry=[]}}
function vertex(pt,n,C,u,v,m){geometry.push(...pt,...n,...C,u,v,m)}
function quad(a,b,c,d,n,col,m=0,key=''){
 use(key);let C=color(col);vertex(a,n,C,0,0,m);vertex(b,n,C,1,0,m);vertex(c,n,C,1,1,m);vertex(a,n,C,0,0,m);vertex(c,n,C,1,1,m);vertex(d,n,C,0,1,m)
}
function flat(x,y,z,w,d,col,m=0,key=''){
 let a=w*.5,b=d*.5;quad([x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b],[0,1,0],col,m,key)
}
function shade(x,y,z,w,d=w){flat(x+w*.06,y+.014,z+d*.065,w*1.45,d*1.4,'#000000',4)}
function block(x,y,z,w,h,d,col,m=0){
 let v=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]]
 for(let i=0;i<4;i++){let a=v[i],b=v[(i+1)%4];quad(a,b,[b[0],y+h,b[2]],[a[0],y+h,a[2]],[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]][i],col,m)}
 flat(x,y+h,z,w,d,col,m)
}
function lathe(x,y,z,profile,col,m=0,n=24){
 use();let C=color(col)
 for(let j=1;j<profile.length;j++){
 let [r0,h0]=profile[j-1],[r1,h1]=profile[j],sl=-(r1-r0)/(h1-h0||.0001)
 for(let i=0;i<n;i++){
 let a=i*tau/n,b=(i+1)*tau/n,na=[cos(a),sl,sin(a)],nb=[cos(b),sl,sin(b)]
 let v0=[x+r0*na[0],y+h0,z+r0*na[2]],v1=[x+r0*nb[0],y+h0,z+r0*nb[2]],v2=[x+r1*nb[0],y+h1,z+r1*nb[2]],v3=[x+r1*na[0],y+h1,z+r1*na[2]]
 for(let q of [v0,v1,v2,v0,v2,v3])vertex(q,q===v0||q===v3?na:nb,C,0,0,m)
 }
 }
}
function disc(x,y,z,R,h,col,mat=0,N=22){lathe(x,y,z,[[R*.88,0],[R,.07],[R,h*.85],[R*.87,h],[0,h]],col,mat,N)}
function pawn(x,y,z,col){shade(x+1.05,y,z+.64,6.5,4.4);shade(x,y+.014,z,4.2);lathe(x,y,z,[[1.62,0],[1.85,.21],[1.85,.52],[1.6,.72],[1.54,.9],[.81,2.9],[.79,3.55],[1.33,3.99],[1.37,4.38],[1.02,4.77],[.72,5.38],[0,6.18]],col);disc(x,y+.7,z,1.68,.21,'#e3b161',5);disc(x,y+3.61,z,1.12,.23,'#e2b467',5)}
function troop(x,y,z,col,size=1.7){shade(x+.38,y,z+.24,size*1.8);block(x,y+.04,z,size,size,size,col);block(x,y+size+.04,z,size*.88,.05,size*.88,col)}
function hit(name,x,y,z,w,d,kind,id,extra={}){areas.push({name,x,y,z,w,d,kind,id,...extra})}
function pick(x,y){
 for(let i=areas.length-1;i>=0;i--){let a=areas[i],[px,_,pz]=ground(x,y,a.y);if(Math.abs(px-a.x)<a.w/2&&Math.abs(pz-a.z)<a.d/2)return a}
 return null
}
function render(now){
 frameReq=0;camera();if(animation&&now-animation.start>animation.duration){animation=null;needRebuild=true}
 if(needRebuild||animation){
 batches=[];areas=[];geometry=[];curTex='';scene(now);use(null);dataSet=[];let size=0
 for(let [key,points] of batches){dataSet.push([key,size/12,points.length/12]);size+=points.length}
 const array=new Float32Array(size);let pos=0;for(let [,a] of batches){array.set(a,pos);pos+=a.length}
 gl.bufferData(gl.ARRAY_BUFFER,array,gl.DYNAMIC_DRAW);needRebuild=false
 }
 gl.clearColor(.046,.031,.026,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 for(let [key,start,total] of dataSet){if(key)gl.bindTexture(gl.TEXTURE_2D,texture(key));gl.drawArrays(gl.TRIANGLES,start,total)}
 if(animation)invalidate(true)
}

