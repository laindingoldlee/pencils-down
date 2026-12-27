// Card stock in centimetres. Faces are resolved only from this seat's view.
import * as T from 'three';
import {Group,Tween,Easing} from '@tweenjs/tween.js';
import {dealBounds,techSlot} from './atelier.mjs';

function edges(count){
  const pixels=new Uint8Array(count*4*4);
  for(let j=0;j<count*4;j++){
    const v=[127,190,214,203][j%4]+Math.round(8*Math.sin(j*.31));
    pixels.set([v,v-6,v-16,255],4*j);
  }
  const map=new T.DataTexture(pixels,1,count*4);
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.85});
}
const back=id=>'/games/dune/backs/'+id+(id==='leader'?'.png':'.jpeg');
const front=id=>'/games/dune/front/'+id+'.webp';
const unit=new T.Vector3(0,1,0);
const stackWidth=q=>Math.min(q.w-.25,(q.d-.25)*1.545);
export function localPoint(seat,x,y,z){
  return new T.Vector3(x,y,z).applyAxisAngle(unit,seat.yaw).add(new T.Vector3(seat.x,0,seat.z));
}
export function createDeal({scene,seats,positions,pid,sound,draw,atelier,g:initial}){
  const layer=new T.Group(),tweens=new Group(),loader=new T.TextureLoader();
  const {geometry,finish,frame,sizes}=atelier;
  const stackEdges=new Map(),offset=new T.Object3D();
  const gold=new T.MeshBasicMaterial({color:0xffdb80,side:T.DoubleSide});
  const cyan=new T.MeshBasicMaterial({color:0x9feaff,side:T.DoubleSide});
  const white=new T.MeshBasicMaterial({color:0xfff6dc,side:T.DoubleSide});
  const pixels=new Uint8Array(64*64*4);
  for(let i=0;i<64*64;i++){
    const r=Math.max(Math.abs(i%64-31.5),Math.abs((i>>6)-31.5));
    pixels[i*4+3]=Math.round(145*Math.max(0,Math.min(1,(32-r)/5))**1.5);
  }
  const shadeMap=new T.DataTexture(pixels,64,64);shadeMap.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false});
  const papers=new Map(),pieces=new Map(),owners=new Map(),targets=[];
  scene.add(layer);
  let ended=false,needed=new Set(),hand=[],moving=false,hovered=null,leaders=initial?.roster.length||0;
  const bounds=view=>dealBounds(view,leaders);
  function mark(piece) {
    const over=piece===hovered;
    // A full draft can have fourteen legal leaders. Accentuate the one
    // being considered without putting a bright frame around every card.
    piece.glow.visible=(piece.legal&&piece.top.userData.kind!=='leader')||piece.selected||over;
    piece.glow.material=piece.selected?gold:over?white:cyan;
  }
  function hover(object) {
    const next=object && targets.includes(object)?pieces.get(object.userData.key):null;
    if(next===hovered)return;
    const previous=hovered;
    hovered=next;
    if(previous)mark(previous);
    if(next)mark(next);
    draw();
  }
  function face(url){
    if(!papers.has(url)){
      const tex=loader.load(url,()=>{if(!ended)draw()},undefined,()=>console.warn('Missing card face',url));
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
      const mat=new T.MeshStandardMaterial({map:tex,color:0xffffff,roughness:.71,metalness:.012,emissiveMap:tex,emissive:0x626262});
      papers.set(url,mat);
    }
    return papers.get(url);
  }
  function stock(key,item,x,z,w,opts={}){
    const {seat,action,title,kind='imperium',count=1,y=.03,tilt=0,angle=0,turn=0,from,delay=0}=opts;
    if(count<1 || !item&&!opts.down)return;
    const ratio=opts.ratio||({tech:1.545,leader:1.432,intrigue:.66,conflict:.66}[kind]||.714);
    const type=kind==='tech'?'Tech':kind==='leader'?'Leader':'Card';
    const core=type+'Core',cap=geometry[type+'Face'];
    const d=opts.d||w/ratio;
    const leaf=type==='Card'?.063:w*sizes[core][2]/sizes[core][0];
    const h=kind==='tech'?leaf*(1+(count-1)*1.025):Math.min(4.8,leaf*count);
    const down=opts.down || kind;
    const url=item?.printId?front(item.printId):back(down);
    const dest=seat?localPoint(seat,x,y,z-5.4):new T.Vector3(x,y,z);
    let piece=pieces.get(key);
    if(!piece){
      const group=new T.Group();
      const body=kind==='tech'&&!seat?new T.InstancedMesh(geometry[core],finish,6):new T.Mesh(geometry[core],finish);
      const top=new T.Mesh(cap,face(url)),bottom=new T.Mesh(cap,face(url)),glow=new T.Mesh(frame,cyan);
      group.name=key;
      body.castShadow=true;body.receiveShadow=true;top.receiveShadow=true;
      bottom.rotation.z=Math.PI;bottom.position.y=-.009;
      const shadow=new T.Mesh(cap,shade);
      group.add(body,top,bottom,glow,shadow);layer.add(group);
      piece={group,body,top,bottom,glow,shadow};pieces.set(key,piece);
    }
    const {group,body,top,bottom,glow,shadow}=piece;
    needed.add(key);
    group.scale.setScalar(1);
    shadow.visible=true;
    shadow.scale.set(w+.92,1,d+1.06);
    shadow.position.set(.08+.13*h,-.02,.09+.06*h);
    if(type==='Card'){
      if(!stackEdges.has(count))stackEdges.set(count,edges(count));
      body.material=stackEdges.get(count);
    }
    if(body.isInstancedMesh){
      // Every visible layer has its own bevel and gilt line, but no face
      // texture for any card underneath the public top tile.
      body.count=count;
      for(let i=0;i<count;i++){
        offset.position.set(0,i*1.025,0);
        offset.rotation.y=i===count-1?0:Math.sin(i*3.28+.25)*.009;
        offset.updateMatrix();
        body.setMatrixAt(i,offset.matrix);
      }
      body.instanceMatrix.needsUpdate=true;
      body.boundingSphere=null;
    }
    body.scale.set(w,body.isInstancedMesh?leaf:h,d);
    top.material=face(url);
    // All cameras stay above the table. Only a turning tile exposes its
    // underside, so resting cards need no underside draw call or extra fetch.
    bottom.visible=!!(moving&&opts.flip);
    if(bottom.visible)bottom.material=face(opts.reverse?front(opts.reverse):back(down));
    top.scale.set(w,1,d);top.position.y=h+.009;bottom.scale.copy(top.scale);
    glow.position.y=h+.024;glow.scale.set(w+.46,1,d+.46);
    top.userData={title:title||item?.name||'',action,url,kind,key,ratio:w/d,down:back(down),
      pid:owners.get(seat),legal:!!opts.legal,count,source:opts.source,index:opts.index??opts.hand};
    targets.push(top);
    group.rotation.order='YXZ';group.rotation.set(tilt,(seat?.yaw||0)+angle,turn,'YXZ');
    piece.rest=dest;piece.legal=!!opts.legal;piece.selected=false;mark(piece);
    if(opts.hand!=null)hand[opts.hand]=piece;
    if(moving&&from){
      const origin=from.clone(),yaw=group.rotation.y;
      group.position.copy(origin);group.visible=false;shadow.visible=false;
      new Tween({t:0},tweens).to({t:1},kind==='tech'?575:460).delay(delay).easing(Easing.Cubic.InOut).onUpdate(({t})=>{
        group.visible=true;group.position.lerpVectors(origin,dest,t);
        group.position.y+=(kind==='tech'?7:4.4)*Math.sin(t*Math.PI);
        if(kind==='tech'){
          group.rotation.y=t*yaw;
          group.rotation.x=-.12*Math.sin(t*Math.PI);
          group.scale.setScalar(1+(opts.fromWidth/w-1)*(1-t));
        }
      }).onComplete(()=>{
        group.visible=shadow.visible=true;group.position.copy(dest);
        group.scale.setScalar(1);group.rotation.set(tilt,yaw,turn);
        sound(kind==='tech'?'tile':'card',dest.x,dest.z);
      }).start();
    } else if(moving&&opts.flip){
      group.position.copy(dest);group.rotation.z=Math.PI;group.position.y+=h;
      group.visible=true;shadow.visible=false;
      new Tween({t:0},tweens).to({t:1},390).easing(Easing.Sinusoidal.InOut).onUpdate(({t})=>{
        group.rotation.z=(1-t)*Math.PI;
        group.position.y=dest.y+h*.5*(1+Math.cos(t*Math.PI))+(w*.5+.48)*Math.sin(t*Math.PI);
      }).onComplete(()=>{
        group.position.copy(dest);group.rotation.z=0;bottom.visible=false;shadow.visible=true;
        sound('tile',dest.x,dest.z);
      }).start();
    } else {group.visible=true;group.position.copy(dest)}
    return piece;
  }
  function select(list){

    hand.forEach((card,i)=>{
      if(!card)return;
      const on=list.includes(i);
      card.group.position.copy(card.rest);card.group.position.y+=on?2.1:0;
      card.shadow.position.y=on?-2.12:-.02;
      card.selected=on;mark(card);
    });
  }
  function sync(g,animate,old){
    needed.clear();hand=[];targets.length=0;tweens.removeAll();moving=animate;
    hovered=null;owners.clear();leaders=g.roster.length;
    for(const p of g.players)if(!p.rival && p.seat)owners.set(seats[p.seat-1],p.pid);
    const hero=p=>g.roster.find(l=>l.id===p.leader);
    const me=g.players.find(p=>p.pid===pid);
    if(g.phase==='draft'){
      const cols=4,rows=Math.ceil(g.roster.length/cols);
      g.roster.forEach((l,i)=>{
        const taken=g.players.find(q=>q.leader===l.id);
        stock('draft'+i,l,(i%cols-1.5)*21.4,(Math.floor(i/cols)-(rows-1)/2)*15.1,20,
          {kind:'leader',y:.8,action:['draft',l.id],title:l.name+(taken?' · Taken':''),legal:g.moves.some(m=>m.leader===l.id)});
      });
    }else{
      const at=(id,item,kind,down,count,action,title)=>{
        const q=positions.get(id);if(!q)return;
        const tech=kind==='tech',ratio=tech?1.545:.657;
        const w=tech?stackWidth(q):Math.min(q.w-.25,(q.d-.25)*ratio);
        const index=tech?action[1]:undefined;
        stock(id,item,q.x,q.z,w,{kind,ratio,down,count,y:q.y+.03,action,title,
          legal:tech&&g.moves.some(m=>m.tile===index),source:kind,index});
      };
      if(g.conflict)at('conflict-reveal',g.conflict,'conflict','conflict'+g.conflict.tier,1,['panel','conflict']);
      if(g.nextTier)at('conflict-stack',null,'conflict','conflict'+g.nextTier,10-g.round,['panel','rules'],'Conflict deck · '+(10-g.round));
      g.stacks?.forEach(({tile,left},i)=>{
        if(tile)at('tech-stack-'+(i+1),tile,'tech','tech',left,['tile',i],
          tile.name+' · '+tile.cost+' spice · '+left+' left');
      });
      const offer=(src,i,id,x,z,count=1)=>{
        const legal=g.moves.some(m=>m.kind==='buy'&&m.source===src&&m.i===i||id==='forces'&&m.kind==='forces');
        stock(src+i,g.cards[id],x,z,9.65,{legal,count,y:.19,source:src,index:i,
          action:id==='forces'?['panel','forces']:['offer',src+' '+i]});
      };
      g.market?.forEach((id,i)=>offer('market',i,id,(i-2)*10.6,-44.4));
      for(const [i,id] of ['liaison','flow','fold'].entries())offer('reserve',id,id,32+i*10.7,-44.4,g.reserve[id]);
      stock('deck',null,-32,-44.4,9.65,{y:.19,down:'imperium',count:g.deckSize,title:'Imperium deck · '+g.deckSize,action:['view','market']});
      stock('plots',null,-43,-44.4,8.2,{y:.19,down:'intrigue',kind:'intrigue',count:g.plotSize,title:'Intrigue deck · '+g.plotSize,action:['panel',me?'intrigue':'rules']});
      if(g.opts.imm){
        stock('samples',null,-62,-26,9.65,{y:.19,down:'imperium',count:g.sampleSize,title:'Tleilaxu deck · '+g.sampleSize,action:['view','lab']});
        offer('reserve','forces','forces',-62,-11.5);
        g.row?.forEach((id,i)=>offer('row',i,id,-62,3+i*14.5));
      }
      for(const p of g.players){
        const seat=seats[p.seat-1];if(!seat||p.rival)continue;
        const k='p'+p.seat+'-',own=p.pid===pid,prev=old?.players.find(q=>q.pid===p.pid);
        const action=['panel','p-'+p.pid];
        stock(k+'leader',hero(p),-23.2,-21,13.5,{kind:'leader',seat,action});
        const take=own&&p.peek?g.cards[p.peek]:null;
        stock(k+'draw',take,-23,-8.5,8.4,{down:'imperium',seat,action,count:p.deckSize,title:'Draw pile · '+p.deckSize+(take?' · '+take.name:'')});
        const last=p.discard.at(-1);
        const purchase=g.cue?.kind==='buy'&&g.cue.pid===p.pid&&p.discard.length>prev?.discard.length;
        let from=null;
        if(purchase){
          const i=old.market.findIndex((id,i)=>id===last && g.market[i]!==id);
          const j=old.row.findIndex((id,i)=>id===last && g.row[i]!==id);
          if(i>=0)from=new T.Vector3((i-2)*10.6,1,-44.4);
          if(j>=0)from=new T.Vector3(-62,1,3+j*14.5);
        }
        if(last)stock(k+'discard',g.cards[last],23,-8.5,8.4,{seat,action,count:p.discard.length,from});
        const played=p.played.concat(p.borrowed?[p.borrowed]:[]);
        played.forEach((id,i)=>{
          const fresh=g.cue?.kind==='place' && g.cue.pid===p.pid && i>=(prev?.played?.length||0);
          stock(k+'play'+i,g.cards[id],21+i*.72,-22,8.2,{seat,action,y:i*.083+.03,
            from:fresh?localPoint(seat,0,3,-15):null,delay:890+(i-(prev?.played?.length||0))*80});
        });
        const revealed=p.reveal?.length,ids=revealed?p.reveal:p.hand||Array(p.handSize).fill(null);
        const stride=Math.min(7.36,23.8/Math.max(1,ids.length-1));
        ids.forEach((id,i)=>{
          let a=i-(ids.length-1)/2;
          const legal=own&&g.moves.some(m=>m.kind==='place'&&m.indices.includes(i));
          const act=own&&!revealed?['card',i]:id?['panel','card:'+id]:action;
          stock(k+'hand'+i,id?g.cards[id]:null,a*stride,-11.7+Math.min(2,.33*a*a),7.38,
            {seat,down:'imperium',angle:-a*.039,y:.12+i*.091,hand:own&&!revealed?i:null,legal,
             source:revealed?'reveal':'hand',index:i,
             title:id?g.cards[id].name:'Face down · '+p.handSize+' in hand',action:act,
             from:revealed&&!prev?.reveal?.length?localPoint(seat,a*stride,2,-14):null,delay:i*42});
        });
        const intrigue=p.intrigue||Array(p.intrigueSize).fill(null);
        intrigue.forEach((card,i)=>stock(k+'intrigue'+i,card,-12+i*Math.min(5.9,23/Math.max(intrigue.length-1,1)),-24,5.75,
          {seat,down:'intrigue',kind:'intrigue',y:.04+i*.073,title:card?.name||'Intrigue · '+p.intrigueSize,action:own?['panel','intrigue']:action}));
        if(own&&p.aside)stock(k+'aside',g.cards[p.aside],13.5,-24,5.6,{seat,action:['panel','card:'+p.aside]});
        p.tech.forEach((tile,i)=>{
          const {x,z,w}=techSlot(i,p.tech.length);
          const before=prev?.tech.find(t=>t.printId===tile.printId);
          const slot=old?.stacks?.findIndex(s=>s.tile?.printId===tile.printId);
          const q=!before && slot>=0?positions.get('tech-stack-'+(slot+1)):null;
          const legal=own&&g.moves.some(m=>m.kind==='activate' && (m.i===i||m.label===tile.name));
          const fromWidth=q?stackWidth(q):w;
          const altitude=q?q.y+.03+(old.stacks[slot].left-1)*.369*fromWidth/14:0;
          stock(k+'tile'+i,tile.used?null:tile,x,z,w,{
            kind:'tech',down:'tech',y:.032,seat,legal,source:'owned',index:i,
            action:legal?['panel','other']:action,title:tile.name+(tile.used?' · Used':''),
            reverse:tile.used?tile.printId:null,flip:before&&!!before.used!==!!tile.used,
            from:q?new T.Vector3(q.x,altitude,q.z):null,fromWidth
          });
        });
        if(own)p.held?.forEach((id,i)=>stock('held'+i,g.cards[id],-15+7*i,-25,6,{seat,action:['offer','held '+i],y:1+i*.09}));
      }
    }
    for(const [id,piece] of pieces)if(!needed.has(id)){
      layer.remove(piece.group);
      if(piece.body.isInstancedMesh)piece.body.dispose();
      pieces.delete(id);
    }
    select([]);
  }
  return {targets,sync,select,hover,bounds,update:()=>tweens.update(performance.now(),false),dispose(){
    ended=true;scene.remove(layer);tweens.removeAll();
    for(const piece of pieces.values())if(piece.body.isInstancedMesh)piece.body.dispose();
    for(const pool of [papers,stackEdges])for(const m of pool.values()){m.map.dispose();m.dispose()}
    for(const m of [shadeMap,shade,gold,cyan,white])m.dispose();
    targets.length=0;hand=[];hovered=null;
    pieces.clear();stackEdges.clear();papers.clear();owners.clear();layer.clear();
  }};
}
