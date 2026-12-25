/* Lantern Bay physical pieces. All designs come from the local artwork selected
   for this browser. Only the filtered view sent to this seat is available here. */
(() => {
'use strict';
const base='/games/splendor/art/';
const gems=['diamond','sapphire','emerald','ruby','onyx','gold'];
const colors=['#efe6cd','#2863b6','#208264','#ba3831','#262130','#edb448'];
const tiers=['I','II','III'];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const piece=(x,y,z,w,h,d,angle=0)=>({x,y,z,w,h,d,angle,tilt:0,roll:0});
const axes=['x','y','z','w','h','d','angle','roll','tilt'];
const lerp=(a,b,t)=>Object.fromEntries(axes.map(k=>[k,mix(a[k],b[k],t)]));
const artId=c=>c.level%3*5+(c.color??(c.effect==='gold'?3:1));
const ink=['#111526','#fff','#fff','#fff','#fff','#2c1308'];

// One WebGL atlas contains the current market, private hand, court and chip faces.
// Keep the original images cached while a style is active, including on refills.
function prints(gl){
 const sheet=document.createElement('canvas');
 sheet.width=sheet.height=2048;
 const ctx=sheet.getContext('2d',{alpha:false});
 const tex=gl.createTexture();
 function bind(){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex);gl.activeTexture(gl.TEXTURE0);}
 bind();
 gl.activeTexture(gl.TEXTURE2);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([166,112,38,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.activeTexture(gl.TEXTURE0);
 let style,cache={},loading;
 function load(edition){
   if(style===edition)return loading;
   style=edition;
   const original=style==='original',images=cache={};
   const paths={marks:'medieval/marks'};
   gems.forEach(k=>paths[k]=k);
   if(original){
    for(const [key,n] of Object.entries({card:15,back:3,noble:10,place:12})){
     for(let i=0;i<n;i++)paths[key+'-'+i]=key+'-'+i;
    }
   }else for(const k of ['faces','backs','places','court'])paths[k]='medieval/'+style+'-'+k;
   loading=Promise.all(Object.entries(paths).map(async([id,url])=>{
     const img=new Image();
     img.src=base+url+'.webp'+(id.startsWith('card-')?'?v=linen-1':'');
     await img.decode();images[id]=img;
   }));
   return loading;
 }
 function draw(specs){
   const original=style==='original',rects=new Map();
   ctx.fillStyle='#b1854f';ctx.fillRect(0,0,2048,2048);
   const cell=(key,k,nx,ny,x,y,w,h)=>{
     const img=cache[key],sw=img.width/nx,sh=img.height/ny;
     ctx.drawImage(img,(k%nx)*sw,Math.floor(k/nx)*sh,sw,sh,x,y,w,h);
   };
   const mark=(i,x,y,n)=>cell('marks',i,7,7,x,y,n,n);
   function text(t,x,y,px,c='#fff5cf'){
     ctx.fillStyle=c;ctx.font='bold '+px+'px Georgia, serif';ctx.textAlign='center';
     ctx.textBaseline='middle';ctx.fillText(t,x,y);
   }
   function box(x,y,w,h,c='#130f19e6'){
     ctx.beginPath();ctx.roundRect(x,y,w,h,7);ctx.fillStyle=c;ctx.fill();
     ctx.strokeStyle='#e6bd71';ctx.lineWidth=2;ctx.stroke();
   }
   function costs(a,bottom){
     let y=bottom;
     for(let i=a.length-1;i>=0;i--){
       if(!a[i])continue;
       y-=53;
       if(!original&&i<5&&a[i]<=7)mark(7*i+a[i]-1,8,y,56);
       else{box(10,y,52,51,colors[i]||'#493057');text(a[i],36,y+28,42,ink[i]);}
     }
   }
   for(const [id,item] of specs){
     const i=rects.size;
     if(i>=63)throw Error('This table has too many distinct prints.');
     const x=i%9*227+5,y=Math.floor(i/9)*292+5;
     rects.set(id,[x/2048,y/2048,216/2048,281/2048]);
     ctx.save();ctx.translate(x,y);ctx.scale(216/240,281/326);
     ctx.beginPath();ctx.rect(-4,-4,248,334);ctx.clip();
     const {type,n,c,info,fort}=item;
     const full=key=>ctx.drawImage(cache[key],0,0,240,326);
     if(type==='chip'){
       ctx.fillStyle='#c69b54';ctx.fillRect(-4,-4,248,334);
       ctx.drawImage(cache[gems[n]],-10,-18,260,361);
     }else if(type==='back'){
       if(original)full('back-'+n%3);else cell('backs',n%3,3,1,0,0,240,326);
       box(7,253,226,66);
       text((n>=3?'Orient ':'')+tiers[n%3]+(info!=null?'   ·   '+info:''),120,289,n>=3?31:46);
     }else if(type==='tile'){
       if(original){full('noble-'+c.id%10);box(8,7,53,48);text(c.points||3,34,34,39);costs(c.cost,319);}
       else cell('court',c.id,4,3,0,0,240,326);
     }else if(type==='place'){
       if(original)full('place-'+n);else cell('places',n,3,4,0,0,240,326);
       box(5,7,230,147,'#141120bf');text(c.name,120,85,Math.min(46,360/c.name.length));
       const req=c.cost.map((v,i)=>[v,i]).filter(([v])=>v);
       if(c.other)req.push([c.other,6]);
       if(c.points)req.unshift([c.points,5]);
       req.forEach(([v,j],k)=>{
         const x=120+(k-(req.length-1)*.5)*57;
         box(x-26,167,52,146,colors[j]||'#604774');text(v,x,245,45,ink[j]);
       });
     }else{
       if(original)full('card-'+artId(c));else cell('faces',artId(c),5,3,0,0,240,326);
       if(c.effect){
         ctx.lineWidth=10;ctx.strokeStyle='#6b2148';ctx.strokeRect(0,0,240,326);
         ctx.lineWidth=2;ctx.strokeStyle='#e8c15b';ctx.strokeRect(6,6,228,314);
       }
       if(c.points){
         if(original)text(c.points,39,41,62,'#352010');
         else mark(34+c.points,4,4,77);
       }
       const color=c.effect==='gold'?5:c.color,count=c.effect==='gold'?2:(c.mult||1);
       if(color==null){box(161,7,68,64,'#173c54');text('◆',195,42,50);}
       else for(let j=0;j<count;j++){
         const size=count>1?56:76,bx=count>1?135+j*42:158,by=5+j*24;
         if(original)ctx.drawImage(cache[gems[color]],bx,by,size,size);
         else mark(42+color,bx,by,size);
       }
       if(c.effect==='pair'||c.effect==='gift'){box(137,92,91,48);text(c.effect==='pair'?'+ I':'+ II',182,117,35);}
       if(c.effect==='trade'){box(10,252,83,61,colors[c.discard]);text('×2',52,284,44,ink[c.discard]);}
       else costs(c.cost,318);
       if(fort){box(123,245,109,71,['#592b35','#245083','#246952','#60387b'][fort.seat]);text('♜'+fort.n,178,283,47);}
     }
     ctx.restore();
   }
   gl.activeTexture(gl.TEXTURE2);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
   gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
   return rects;
 }
 return {load,draw};
}

// Unit solids use X/Z for the surface and Y for thickness. Each layer has
// separate normals, giving the milled rim and paper bevels their own highlights.
function mesh(gl,view,buffer,round){
 const path=[],vertices=[],indices=[];
 if(round){
   for(let i=0;i<64;i++){
     const a=i*Math.PI/32;
     path.push([Math.cos(a)*.5,Math.sin(a)*.5,Math.cos(a),Math.sin(a)]);
   }
 }else{
   for(let j=0;j<4;j++)for(let i=0;i<=5;i++){
     const a=(j+i/5)*Math.PI/2,s=Math.sin(a),c=Math.cos(a);
     path.push([(j===0||j===3?.458:-.458)+c*.042,(j<2?.469:-.469)+s*.031,c,s]);
   }
 }
 function ring(y,k,rise,kind){
   const offset=vertices.length/10;
   for(const [x,z,nx,nz] of path){
     const flat=Math.abs(rise)===1;
     vertices.push(x*k,y,z*k,flat?0:nx,rise,flat?0:nz,x+.5,z+.5,kind,y);
   }
   return offset;
 }
 function connect(a,b){
   for(let i=0;i<path.length;i++){
     const j=(i+1)%path.length;
     indices.push(a+i,a+j,b+i,b+i,a+j,b+j);
   }
 }
 function cap(offset){for(let i=1;i<path.length-1;i++)indices.push(offset,offset+i,offset+i+1);}
 const rim=round?.954:.984;
 cap(ring(0,rim,-1,-1));
 connect(ring(0,rim,-.22,0),ring(.17,1,-.07,0));
 connect(ring(.17,1,0,0),ring(.83,1,0,0));
 connect(ring(.83,1,.12,0),ring(1,rim,.34,0));
 cap(ring(1,rim,1,1));
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 buffer(new Float32Array(vertices));
 view(gl,0,3,gl.FLOAT,40,0);view(gl,1,3,gl.FLOAT,40,12);view(gl,2,4,gl.FLOAT,40,24);
 buffer(new Uint16Array(indices),gl.ELEMENT_ARRAY_BUFFER);
 const store=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,store);
 for(let i=0;i<4;i++)view(gl,3+i,3,gl.FLOAT,96,i*12,1);
 for(let i=0;i<3;i++)view(gl,7+i,4,gl.FLOAT,96,48+16*i,1);
 return {vao,store,count:indices.length};
}

function matrix(p){
 const a=Math.cos(p.angle),b=Math.sin(p.angle),c=Math.cos(p.tilt),s=Math.sin(p.tilt);
 const l=Math.cos(p.roll),r=Math.sin(p.roll);
 return [(a*l-b*s*r)*p.w,c*r*p.w,(b*l+a*s*r)*p.w,
   (-a*r-b*s*l)*p.h,c*l*p.h,(-b*r+a*s*l)*p.h,
   -b*c*p.d,-s*p.d,a*c*p.d,p.x,p.y,p.z];
}

// A hit target is the original button projected through the same lens as its mesh.
// No world coordinates have to go through the network.
function aim(target,p,cam,disc){
 const {w,h,pitch,eye,fov}=cam;
 const sy=Math.sin(pitch),cy=Math.cos(pitch);
 const corners=[];
 for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const x=p.x+dx*p.w*.5,y=p.y+p.h-eye[1],z=p.z+dz*p.d*.5-eye[2];
   const k=fov*h*.5/(sy*y-cy*z);
   corners.push([w*.5+k*x,h*.5-k*(cy*y+sy*z)]);
 }
 const xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
 const l=Math.min(...xs),t=Math.min(...ys);
 const width=Math.max(...xs)-l,height=Math.max(...ys)-t;
 const poly=corners.map(([x,y])=>((x-l)/width*100).toFixed(1)+'% '+((y-t)/height*100).toFixed(1)+'%').join(',');
 Object.assign(target.style,{left:l+'px',top:t+'px',width:width+'px',height:height+'px',
   clipPath:disc?'none':'polygon('+poly+')'});
}

const bank=(i,j)=>piece(48+13.6*(i%2),.24+1.19*j,-13.6+15.1*Math.floor(i/2),11.45,1.16,11.45,j*.081);
function purse(slot,i,j){
 if(slot==null)return piece((i-2.5)*11.5,.06+1.19*j,38,10.9,1.16,10.9,.25*i+.12*j);
 if(slot===1)return piece((i-2.5)*8.8,.1+.94*j,-61.4,8.45,.91,8.45,i*.13);
 const side=slot===0?-1:1;
 return piece(side*(49+(i%3)*8.7),.1+.94*j,-34+Math.floor(i/3)*8.7,8.37,.91,8.37,i*.19);
}
const hand=i=>piece(-55.2+i*.55,.2+.55*i,-9+i*12.6,15.45,.48,21.0,-.12+i*.075);
function pile(slot){
 if(slot==null)return piece(47,.2,33,14,.54,19,-.17);
 if(slot===1)return piece(34,.16,-61,10.7,.5,14,Math.PI);
 return piece(slot===0?-79:79,.16,-11,10.7,.5,14,slot===0?1.42:-1.42);
}
// A close-up uses the actual mesh. A card can turn over, but a deck only
// receives its public back on both sides. No private draw is requested here.
function inspector(root,items,still){
 const dialog=document.createElement('dialog');
 dialog.className='lb-loupe';
 dialog.setAttribute('aria-label','Inspect a game piece');
 dialog.innerHTML='<div><span>Drag to turn · Scroll to zoom</span><button type="button" class="sj-btn">Back to table</button></div>';
 root.append(dialog);
 let held,spin=0,tilt=0,zoom=1,drag,start=0,closeAt=0;
 function enter(e){
   const item=items.find(i=>i.button===e.target.closest('.lb-hit'));
   if(!item||!item.print||!root.classList.contains('lb-solid')||root.classList.contains('lb-looking'))return;
   e.preventDefault();
   if(dialog.open)return;
   spin=tilt=closeAt=0;zoom=1;drag=null;held=item;
   start=performance.now();
   dialog.showModal();
 }
 root.addEventListener('contextmenu',enter);
 root.addEventListener('keydown',e=>{
   if(e.code==='KeyI'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)enter(e);
 });
 const close=()=>{if(dialog.open)dialog.close();};
 dialog.querySelector('button').onclick=close;
 dialog.onclose=()=>{closeAt=performance.now();};
 dialog.oncontextmenu=e=>{e.preventDefault();close();};
 dialog.onpointerdown=e=>{
   if(e.target!==dialog)return;
   drag=[e.clientX,e.clientY,spin,tilt];dialog.setPointerCapture(e.pointerId);
 };
 dialog.onpointermove=e=>{
   if(!drag)return;
   spin=drag[2]-(e.clientX-drag[0])*.013;
   tilt=drag[3]+(e.clientY-drag[1])*.012;
 };
 dialog.onpointerup=e=>{
   if(drag&&Math.hypot(drag[0]-e.clientX,drag[1]-e.clientY)<5)close();
   drag=null;
 };
 dialog.onlostpointercapture=()=>{drag=null;};
 dialog.onwheel=e=>{e.preventDefault();zoom=Math.max(.6,Math.min(1.4,zoom*Math.exp(-e.deltaY*.001)));};
 dialog.onkeydown=e=>{
   if(e.code==='KeyI'&&!e.repeat){close();return;}
   if(e.key==='ArrowLeft')spin+=.18;
   else if(e.key==='ArrowRight')spin-=.18;
   else if(e.key==='ArrowUp')tilt-=.18;
   else if(e.key==='ArrowDown')tilt+=.18;
   else return;
   e.preventDefault();
 };
 return (cam,now)=>{
   if(!held)return null;
   const t=closeAt?1-clamp((now-closeAt)/230):clamp((now-start)/315);
   if((closeAt&&t<=0)||cam.looking){held=null;return null;}
   const weight=still?Number(!closeAt):smooth(t);
   const dist=38;
   const d=2*dist/cam.fov*Math.min(.62,.72*cam.w/cam.h*held.p.d/held.p.w)*zoom;
   const scale=d/held.p.d;
   const p=piece(0,cam.eye[1]+dist*Math.sin(cam.pitch),cam.eye[2]-dist*Math.cos(cam.pitch),
     held.p.w*scale,held.p.h*scale,d);
   p.tilt=Math.PI/2+cam.pitch+tilt;
   p.roll=spin;
   return {id:held.id,p:lerp(held.p,p,weight),weight};
 };
}

const blank=[0,0,0,0];
window.LanternPieces=(gl,view,buffer)=>{
 const atlas=prints(gl),cards=mesh(gl,view,buffer,false),discs=mesh(gl,view,buffer,true);
 const shadowCards=mesh(gl,view,buffer,false),shadowDiscs=mesh(gl,view,buffer,true);
 let root,edition,rects,previous,revision,generation=0,disposed=false,ready=false;
 let items=[],flights=[],actions=[],showcase,lastCamera='',hot=new Map(),lastPrint='';
 let elapsed=0,still=false,lastTick=0,inspect,lastCam,zoom=0;
 const spec=new Map();
 function register(id,print){spec.set(id,print);return id;}
 const back=n=>register('back'+n,{type:'back',n});
 const chip=n=>register('chip'+n,{type:'chip',n});
 function attach(el,s,options){
   root=el;
   const {style,places,selection,reduced,compact}=options,g=s.game;
   const mine=g.players.find(p=>p.pid===s.you);
   const before=previous,changed=revision!==g.rev;
   const step=before&&revision+1===g.rev&&!reduced;
   still=reduced;
   items=[];actions=[];spec.clear();lastCamera='';
   function add(id,p,print,kind=0,reverse=null,tag=null){
     const item={id,p,print,kind,reverse,tag};
     items.push(item);
     return item;
   }
   const target=(item,act,id,count)=>{
     let node=root.querySelector('.sj-stage [data-act="sj-'+act+'"][data-k="'+id+'"]');
     if(!node)return;
     if(act==='player'){
       node=document.createElement('button');
       node.className='lb-owned';
       node.dataset.act='sj-player';node.dataset.k=id;
       node.setAttribute('aria-label','Your purchased cards');
       root.querySelector('.sj-stage').append(node);
     }
     node.classList.add('lb-hit');
     if(item.print){
       node.setAttribute('aria-keyshortcuts','I');
       node.title=(node.title||node.getAttribute('aria-label')||'')+' · Right-click to inspect';
     }
     if(count!=null)node.dataset.count=count;
     if(act==='chip'){
       const held=selection.filter(v=>v===id).length;
       node.dataset.count=held?count+'  +'+held:count;
       node.dataset.color=id;
     }
     item.button=node;
     actions.push(item);
   };
   const face=c=>{
     const f=g.forts[c.id];
     return register('face'+c.id,{type:'card',c,fort:f?{seat:g.players.findIndex(p=>p.pid===f.pid),n:f.n}:null});
   };
   // Felt inlay, recessed chip tray and a space for your reserved cards.
   const east=g.mods.orient;
   const cw=east?10.1:g.mods.posts?13.8:15.35, gap=east?1.05:1.7,cd=cw*326/240;
   const span=(east?8:5)*(cw+gap)-gap;
   const zStep=east?16.7:g.mods.posts?20.5:23,mid=east?-2:g.mods.posts?-8:-5.5;
   const rear=mid-zStep-cd/2;
   const front=mid+zStep+cd/2;
   const courtZ=rear-8.25;
   const top=courtZ-8.1;
   add('cloth',piece(-1,0,(top+front+1.55)/2,span+3.8,.36,front+1.55-top),null,2);
   const bankZ=g.mods.posts?40.4:37.5;
   function treasury(i,j){
     const p=bank(i,j);
     if(compact){p.x=(i-2.5)*13.7;p.z=bankZ;}
     return p;
   }
   const tray=compact?piece(0,0,bankZ,84,.23,14.1):piece(54.8,0,1.5,27.5,.23,47.1);
   add('tray',tray,null,3);
   const decks=[];
   for(let i=0;i<g.market.length;i++){
     const z=mid+(i%3-1)*zStep;
     const xpos=k=>-1-span/2+cw/2+(gap+cw)*k;
     const n=g.remaining[i];
     const deck=piece(xpos(i<3?0:7),.38,z,cw,.18+.117*n,cd);
     decks[i]=deck;
     const deckKey=register('deck'+i,{type:'back',n:i,info:n});
     const stack=add('deck'+i,deck,n?deckKey:null,n?4:5);
     target(stack,'deck',i);
     g.market[i].forEach((c,k)=>{
       if(!c)return;
       const p=piece(xpos(i<3?k+1:k+5),.4,z,cw,.43,cd,Math.sin(c.id*145.3)*.008);
       const item=add('market'+c.id,p,face(c),0,back(i),'market');
       item.level=i;
       target(item,'card',c.id);
     });
   }
   const court=g.mods.cities?g.cities:g.nobles;
   court.forEach((c,i)=>{
     const city=g.mods.cities;
     const w=city?23:14.15;
     const pos=piece(-1+(i-(court.length-1)*.5)*(w+1.56),.39,courtZ,w,.79,city?12.6:13.85);
     const print=register('court'+c.id,{type:city?'place':'tile',c,n:Math.floor(c.id/2)});
     target(add('court'+c.id,pos,print),city?'city':'noble',c.id);
   });
   if(g.mods.posts)SplendorRules.posts.forEach((c,i)=>{
     // Five trading posts sit alongside the front of the court.
     const pos=piece((i-2)*15.1,.42,front+5.8,14.25,.66,8.1);
     target(add('post'+c.id,pos,register('post'+c.id,{type:'place',n:7+c.id,c})),'postinfo',c.id);
   });
   g.bank.forEach((n,i)=>{
     const held=selection.filter(v=>v===i).length;
     const base=treasury(i,0);base.y=.243;base.h=.08;
     let last=add('well'+i,base,null,6);
     for(let j=0;j<n;j++){
       const p=treasury(i,j);p.y+=.13;
       last=add('bank'+i+':'+j,p,chip(i),1);
       if(j>=n-held)last.selected=true;
     }
     target(last,'chip',i,n);
   });
   const positions=new Map();
   const seatStack=(p,i,j)=>{
     const pos=purse(positions.get(p.pid),i,j);
     if(p===mine&&compact)pos.z=bankZ+14;
     else if(p===mine&&g.mods.posts&&!east)pos.z+=2.4;
     return pos;
   };
   for(const [index,p] of g.players.entries()){
     const slot=p===mine?undefined:places[p.pid]??(index===3?undefined:index);
     positions.set(p.pid,slot);
     p.chips.forEach((n,i)=>{
       for(let j=0;j<n;j++)add(p.pid+'-'+i+':'+j,seatStack(p,i,j),chip(i),1);
     });
     if(p===mine)p.hand.forEach((c,j)=>{
       const item=add('hand'+c.id,hand(j),face(c),0,back(c.level),'hand');
       target(item,'card',c.id);
       if(item.button)item.button.style.zIndex=10+j;
     });
     if(p!==mine&&slot!=null){
       p.hand.forEach((c,j)=>{
         const pos=pile(slot);
         if(slot===1){pos.x=-34-j*3;pos.z+=j;}
         else{pos.z=7+j*3;pos.x+=(slot===0?1:-1)*j;}
         pos.angle+=j*.08;pos.y+=.53*j;
         add(p.pid+'-hidden'+j,pos,back(c.level),0,null,'hidden');
       });
       if(p.bought.length){
         const c=p.bought.at(-1),pos=pile(slot);
         pos.h+=Math.min(3,p.bought.length*.16);
         add(p.pid+'-built',pos,face(c),4,back(c.level));
       }
     }
     if(p===mine&&p.bought.length){
       const c=p.bought[p.bought.length-1],pos=pile(slot);
       if(compact){pos.x=49;pos.z=12;}
       pos.h+=Math.min(4,p.bought.length*.22);
       const item=add('bought',pos,face(c),4,back(c.level));
       target(item,'player',index);
     }
   }
   if(changed){
     showcase=null;elapsed=0;lastTick=performance.now();flights=[];hot.clear();
     const old=new Map(before?.map(x=>[x.id,x]));
     const current=new Map(items.map(x=>[x.id,x]));
     const e=g.history[0],q=e&&g.players.find(p=>p.pid===e.pid);
     let seq=0;
     function travel(from,to,delay=0,flip=false){
       if(!from||!to)return;
       flights.push({from:{...from,p:from.rendered||from.p},to,delay,flip,duration:flip?650:780});
     }
     if(step&&q){
       // Compare the actual seat's stacks. This also handles payment, gold,
       // returns, undo and extra gems without reimplementing the game rules.
       for(let i=0;i<6;i++){
         const bankId=j=>'bank'+i+':'+j;
         const seatId=j=>q.pid+'-'+i+':'+j;
         const amount=q.chips[i],count=g.bank[i];
         for(let j=0;j<amount&&!old.has(seatId(amount-1-j));j++)
           travel(old.get(bankId(count+j)),current.get(seatId(amount-1-j)),seq++*78);
         for(let j=0;j<count&&!old.has(bankId(count-1-j));j++)
           travel(old.get(seatId(amount+j)),current.get(bankId(count-1-j)),seq++*78);
       }
       if(e.level!=null){
         const hidden=e.action==='reserve'&&!e.card;
         const first=hidden?old.get('deck'+e.level):old.get((e.fromHand?'hand':'market')+e.card?.id);
         const dest=e.action==='reserve'
           ?current.get(q===mine?'hand'+q.hand.at(-1)?.id:q.pid+'-hidden'+(q.hand.length-1))
           :current.get(q===mine?'bought':q.pid+'-built');
         if(first&&dest&&SplendorRules.marketReservation(e)){
           showcase={from:first.rendered||first.p,dest,card:e.card};
           root.classList.add('lb-showcase');
         }else if(first){
           const to=dest||{id:'pickup',p:pile(positions.get(q.pid)),print:hidden?back(e.level):face(e.card),kind:0};
           travel({...first,p:{...first.p,y:first.p.y+first.p.h-.4,h:.42}},to,0,hidden&&q===mine);
         }
       }
       for(const item of items){
         if(item.tag!=='market'||old.has(item.id))continue;
         const d=decks[item.level];
         travel({p:{...d,y:d.y+d.h,h:.4},print:back(item.level)},item,290,true);
       }
     }
     revision=g.rev;
   }
   if(showcase){
     // Only the server's public reservation event supplies this face. A blind
     // reserve never enters this branch or adds a face to another seat's atlas.
     showcase.print=face(showcase.card);
     showcase.reverse=back(showcase.card.level);
     root.classList.add('lb-showcase');
   }
   previous=items;
   const stamp=style+':'+JSON.stringify([...spec].map(([id,v])=>[id,v.info,v.fort]));
   if(stamp!==lastPrint){
     lastPrint=stamp;
     if(edition!==style)ready=false;
     edition=style;
     const current=++generation;
     atlas.load(style).then(()=>{
       if(current!==generation||disposed)return;
       rects=atlas.draw(spec);ready=true;
     }).catch(error=>{if(current===generation&&!disposed)options.fail(error);});
   }
   inspect=inspector(root,actions,reduced);
   if(ready){
     root.classList.add('lb-solid');
     if(lastCam&&!lastCam.looking)project(lastCam);
   }
 }

 function project(cam){
   for(const item of actions)aim(item.button,item.p,cam,item.kind===1||item.kind===6);
 }
 function update(cam){
   if(!ready||!root)return;
   root.classList.add('lb-solid');
   // Use time between frames actually submitted to the GPU. When a device
   // stalls, keep enough intermediate poses to see the flight and landing.
   const now=performance.now();
   elapsed+=Math.min(135,now-lastTick);
   let inspecting=inspect(cam,now);
   const reveal=showcase&&root.querySelector('.sj-reveal[open]');
   if(reveal&&reveal.dataset.begin&&!cam.looking){
     const {enter,hold,exit}=SplendorRules.revealTime;
     const age=now-Number(reveal.dataset.begin);
     const out=smooth(clamp((age-enter-hold)/exit));
     const weight=smooth(clamp(age/enter))*(1-out);
     const dist=36;
     const d=2*dist/cam.fov*Math.min(.55,.72*cam.w/cam.h);
     const front=piece(0,cam.eye[1]+dist*Math.sin(cam.pitch),cam.eye[2]-dist*Math.cos(cam.pitch),d*240/326,.027*d,d);
     front.tilt=Math.PI/2+cam.pitch;
     const p=lerp(out?showcase.dest.p:showcase.from,front,weight);
     if(showcase.dest.tag==='hidden')p.roll=out*Math.PI;
     else p.angle-=.14*Math.sin(out*Math.PI);
     inspecting={id:showcase.dest.id,p,weight,publicCard:true};
   }
   zoom=inspecting?.weight||0;
   lastCam=cam;
   const {w,h,pitch,eye,fov}=cam;
   if(!cam.looking){
     const angle=[w,h,pitch,...eye,fov].join('/');
     if(lastCamera!==angle){
       project(cam);
       lastCamera=angle;
     }
   }else lastCamera='';
   const moving=new Map();
   const layers=[[],[],[],[]];
   const factor=still?1:1-Math.exp(-Math.min(100,now-lastTick)*.019);
   lastTick=now;
   function emit(item,p,light=0,reverse=item.reverse,alt=false){
     const disc=item.kind===1||item.kind===6;
     const {kind}=item;
     const art=rects.get(item.print)||blank,backArt=rects.get(reverse)||art;
     layers[disc?1:0].push(...matrix(p),...art,...backArt,kind,light,p.h,Number(inspecting?.id===item.id));
     if(inspecting?.id===item.id||kind===6||(!alt&&kind===1&&!item.selected&&p.y>1.22&&light===0))return;
     const floor=kind===1&&item.id.startsWith('bank')?.33:
        item.tag==='market'||item.id.startsWith('deck')||item.id.startsWith('court')?.375:.015;
     const dist=Math.max(0,p.y-floor),pad=1.8+Math.min(6,dist*.38);
     const shadow=piece(p.x+.16+dist*.29,floor,p.z+.13+dist*.1,p.w+pad,.004,p.d+pad,p.angle);
     layers[disc?3:2].push(...matrix(shadow),...blank,...blank,disc?8:7,.63/(1+dist*.12),pad/Math.max(1,p.w),0);
   }
   if(elapsed>2000)flights=[];
   if(!still)for(const f of flights){
     const t=clamp((elapsed-f.delay)/f.duration);
     if(t>=1||inspecting?.id===f.to.id)continue;
     const u=smooth(t),arc=4*t*(1-t);
     const {to,from}=f;
     const p=lerp(from.p,to.p,u);
     p.y+=(to.kind===1?12.5:15.5)*arc;
     p.roll=f.flip?Math.PI*(1-u):.23*Math.sin(t*Math.PI*2);
     p.angle+=.31*arc;
     p.tilt=-.23*arc;
     moving.set(to.id,true);
     emit(to,p,.28*arc,from.print,true);
   }
   for(const item of items){
     if(moving.has(item.id))continue;
     if(inspecting?.id===item.id){
       const shown=inspecting.publicCard?{...item,print:showcase.print,reverse:showcase.reverse}:item;
       emit(shown,inspecting.p);continue;
     }
     const el=item.button;
     const hover=el&&!cam.looking&&!el.disabled&&el.matches(':hover,:focus-visible');
     let lift=mix(hot.get(item.id)||0,item.selected||hover?1:0,factor);
     if(lift<.01)lift=0;
     if(lift>.99)lift=1;
     hot.set(item.id,lift);
     const p={...item.p};
     if(lift){
       const chip=item.kind===1;
       p.y+=lift*(chip?item.selected?3.2:1.55:item.kind===4?.75:3.5);
       if(item.kind!==4)p.tilt+=lift*(chip?.14:.29);
       if(chip)p.angle+=lift*.31;
     }
     item.rendered=p;
     emit(item,p,lift);
   }
   for(const [i,m] of [cards,discs,shadowCards,shadowDiscs].entries()){
     m.instances=layers[i].length/24;
     if(!m.instances)continue;
     gl.bindBuffer(gl.ARRAY_BUFFER,m.store);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(layers[i]),gl.DYNAMIC_DRAW);
   }
 }
 function draw(loc,depthOnly=false){
   if(!ready||!root)return;
   gl.uniform1i(loc.subject,6);gl.uniform1i(loc.part,0);
   function batch(m){
     if(!m.instances)return;
     gl.bindVertexArray(m.vao);
     gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,m.instances);
   }
   batch(cards);batch(discs);
   if(!depthOnly){
     gl.enable(gl.BLEND);
     gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
     gl.depthMask(false);
     batch(shadowCards);batch(shadowDiscs);
     gl.depthMask(true);gl.disable(gl.BLEND);
   }
 }
 return {attach,update,draw,get zoom(){return zoom;},dispose(){disposed=true;root=null;generation++;}};
};
})();
