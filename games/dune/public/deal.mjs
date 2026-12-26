// Card stock in centimetres. Faces are resolved only from this seat's view.
import * as T from 'three';
import {Group,Tween,Easing} from '@tweenjs/tween.js';


const shape=new T.Shape(),r=.037;
shape.moveTo(-.5+r,-.5);
for(const [x,y,a] of [[.5-r,-.5+r,-Math.PI/2],[.5-r,.5-r,0],[-.5+r,.5-r,Math.PI/2],[-.5+r,-.5+r,Math.PI]])
  shape.absarc(x,y,r,a,a+Math.PI/2,false);
shape.closePath();
function rounded(){
  const geom=new T.ShapeGeometry(shape,4);
  const uv=geom.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+.5,uv.getY(i)+.5);
  geom.rotateX(-Math.PI/2);return geom.toNonIndexed();
}
function edges(){
  const c=document.createElement('canvas');c.width=64;c.height=128;
  const a=c.getContext('2d');
  for(let j=0;j<c.height;j++){
    const v=112+Math.round(92*Math.pow(Math.sin(j*.76),2)+10*Math.sin(j*.15));
    a.fillStyle='rgb('+v+','+(v-6)+','+(v-16)+')';a.fillRect(0,j,64,1);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
const back=id=>'/games/dune/backs/'+id+(id==='leader'?'.png':'.jpeg');
const front=id=>'/games/dune/front/'+id+'.webp';
const unit=new T.Vector3(0,1,0);
export function localPoint(seat,x,y,z){
  return new T.Vector3(x,y,z).applyAxisAngle(unit,seat.yaw).add(new T.Vector3(seat.x,0,seat.z));
}
export function createDeal({scene,seats,positions,pid,sound,draw}){
  const layer=new T.Group(),tweens=new Group(),loader=new T.TextureLoader();
  const cap=rounded(),block=new T.BoxGeometry(),edgeMap=edges();
  const cardEdge=new T.MeshStandardMaterial({color:0xcabda7,roughness:.84});
  const stackEdge=new T.MeshStandardMaterial({map:edgeMap,roughness:.85});
  const gold=new T.MeshBasicMaterial({color:0xffdb80}),cyan=new T.MeshBasicMaterial({color:0xb7e5ef});
  const pixels=new Uint8Array(64*64*4);
  for(let i=0;i<64*64;i++){
    const r=Math.max(Math.abs(i%64-31.5),Math.abs((i>>6)-31.5));
    pixels[i*4+3]=Math.round(145*Math.max(0,Math.min(1,(32-r)/5))**1.5);
  }
  const shadeMap=new T.DataTexture(pixels,64,64);shadeMap.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false});
  const papers=new Map(),pieces=new Map(),targets=[];
  scene.add(layer);
  let ended=false,needed=new Set(),hand=[],moving=false;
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
    const d=opts.d||w/ratio,h=Math.min(4.8,(kind==='tech'?.21:kind==='leader'?.16:.063)*count);
    const down=opts.down || kind;
    const url=item?.printId?front(item.printId):back(down);
    const dest=seat?localPoint(seat,x,y,z-5.4):new T.Vector3(x,y,z);
    let piece=pieces.get(key);
    if(!piece){
      const group=new T.Group(),body=new T.Mesh(block,cardEdge),top=new T.Mesh(cap,face(url)),bottom=new T.Mesh(cap,face(back(down))),glow=new T.Mesh(cap,cyan);
      body.castShadow=true;body.receiveShadow=true;top.receiveShadow=true;
      bottom.rotation.z=Math.PI;bottom.position.y=-.019;
      const shadow=new T.Mesh(cap,shade);
      group.add(body,top,bottom,glow,shadow);layer.add(group);
      piece={group,body,top,bottom,glow,shadow};pieces.set(key,piece);
    }
    const {group,body,top,bottom,glow}=piece;
    needed.add(key);
    piece.shadow.scale.set(w+.92,1,d+1.06);
    piece.shadow.position.set(.08+.13*h,-.024,.09+.06*h);
    body.material=count>1?stackEdge:cardEdge;
    body.scale.set(w-.10,h,d-.10);body.position.y=h/2;
    top.material=face(url);bottom.material=face(back(down));
    top.scale.set(w,1,d);top.position.y=h+.019;bottom.scale.copy(top.scale);
    glow.visible=!!opts.legal;glow.material=cyan;glow.position.y=.014;glow.scale.set(w+.23,1,d+.23);
    top.userData={title:title||item?.name||'',action,url,kind,key,ratio:w/d,down:back(down)};
    targets.push(top);
    group.rotation.order='YXZ';group.rotation.set(tilt,(seat?.yaw||0)+angle,turn,'YXZ');
    piece.rest=dest;piece.legal=!!opts.legal;
    if(opts.hand!=null)hand[opts.hand]=piece;
    if(moving&&from){
      const origin=from.clone();group.position.copy(origin); group.visible=false;
      new Tween({t:0},tweens).to({t:1},460).delay(delay).easing(Easing.Cubic.InOut).onUpdate(({t})=>{
        group.visible=true;group.position.lerpVectors(origin,dest,t);
        group.position.y+=4.4*Math.sin(t*Math.PI);
      }).onComplete(()=>{group.visible=true;group.position.copy(dest);sound('card',dest.x,dest.z)}).start();
    } else {group.visible=true;group.position.copy(dest)}
    return piece;
  }
  function select(list){

    hand.forEach((card,i)=>{
      if(!card)return;
      const on=list.includes(i);
      card.group.position.copy(card.rest);card.group.position.y+=on?2.1:0;
      card.glow.visible=on||card.legal;card.glow.material=on?gold:cyan;
    });
  }
  function sync(g,animate,old){
    needed.clear();hand=[];targets.length=0;tweens.removeAll();moving=animate;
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
        const ratio=kind==='tech'?1.545:.657,w=Math.min(q.w-.25,(q.d-.25)*ratio);
        stock(id,item,q.x,q.z,w,{kind,ratio,down,count,y:q.y+.03,action,title});
      };
      if(g.conflict)at('conflict-reveal',g.conflict,'conflict','conflict'+g.conflict.tier,1,['panel','conflict']);
      if(g.nextTier)at('conflict-stack',null,'conflict','conflict'+g.nextTier,10-g.round,['panel','rules'],'Conflict deck · '+(10-g.round));
      g.stacks?.forEach(({tile,left},i)=>{if(tile)at('tech-stack-'+(i+1),tile,'tech','tech',left,['tile',i])});
      const offer=(src,i,id,x,z,count=1)=>{
        const legal=g.moves.some(m=>m.kind==='buy'&&m.source===src&&m.i===i||id==='forces'&&m.kind==='forces');
        stock(src+i,g.cards[id],x,z,9.65,{legal,count,action:id==='forces'?['panel','forces']:['offer',src+' '+i]});
      };
      g.market?.forEach((id,i)=>offer('market',i,id,(i-2)*10.6,-44.4));
      for(const [i,id] of ['liaison','flow','fold'].entries())offer('reserve',id,id,32+i*10.7,-44.4,g.reserve[id]);
      stock('deck',null,-32,-44.4,9.65,{down:'imperium',count:g.deckSize,title:'Imperium deck · '+g.deckSize,action:['view','market']});
      stock('plots',null,-43,-44.4,8.2,{down:'intrigue',kind:'intrigue',count:g.plotSize,title:'Intrigue deck · '+g.plotSize,action:['panel',me?'intrigue':'rules']});
      if(g.opts.imm){
        stock('samples',null,-62,-26,9.65,{down:'imperium',count:g.sampleSize,title:'Tleilaxu deck · '+g.sampleSize,action:['view','lab']});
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
        const purchase=g.cue?.kind==='buy'&&g.cue.pid===p.pid&&old?.market?.includes(last);
        if(last)stock(k+'discard',g.cards[last],23,-8.5,8.4,{seat,action,count:p.discard.length,from:purchase?new T.Vector3((old.market.indexOf(last)-2)*10.6,1,-44.4):null});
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
             title:id?g.cards[id].name:'Face down · '+p.handSize+' in hand',action:act,
             from:revealed&&!prev?.reveal?.length?localPoint(seat,a*stride,2,-14):null,delay:i*42});
        });
        const intrigue=p.intrigue||Array(p.intrigueSize).fill(null);
        intrigue.forEach((card,i)=>stock(k+'intrigue'+i,card,-12+i*Math.min(5.9,23/Math.max(intrigue.length-1,1)),-24,5.75,
          {seat,down:'intrigue',kind:'intrigue',y:.04+i*.073,title:card?.name||'Intrigue · '+p.intrigueSize,action:own?['panel','intrigue']:action}));
        if(own&&p.aside)stock(k+'aside',g.cards[p.aside],13.5,-24,5.6,{seat,action:['panel','card:'+p.aside]});
        p.tech.forEach((tile,i)=>stock(k+'tile'+i,tile.used?null:tile,(i%5-2)*9.4,-31.85-Math.floor(i/5)*2,8.8,
          {kind:'tech',down:'tech',y:.05+(i>>0)*.22,seat,action,title:tile.name+(tile.used?' · Used':'')}));
        if(own)p.held?.forEach((id,i)=>stock('held'+i,g.cards[id],-15+7*i,-25,6,{seat,action:['offer','held '+i],y:1+i*.09}));
      }
    }
    for(const [id,piece] of pieces)if(!needed.has(id)){layer.remove(piece.group);pieces.delete(id)}
    select([]);
  }
  return {targets,sync,select,update:()=>tweens.update(performance.now(),false),dispose(){
    ended=true;scene.remove(layer);tweens.removeAll();pieces.clear();
    for(const m of papers.values()){m.map.dispose();m.dispose()}
    for(const m of [cap,block,stackEdge,edgeMap,cardEdge,gold,cyan])m.dispose();
  }};
}
