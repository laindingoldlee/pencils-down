import {emblem,printURL,fatePrint,tarotPrint,resourcePrint,roman} from './room.mjs';

const html=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const times={arc:1650,fate:2200,skill:1320,dice:2100,shuffle:1700,death:1730,revive:1480,vows:2060,identities:1850,resources:1950};
export function duration(e){return e.private?2600:times[e.kind]||1500}
const tokens={A:'全知之眼',B:'命運絲線',C:'占卜之文',D:'靈魂符文',replace:'重織啟示',foresee:'終結之眼',sac:'獻祭'};
const files=(key,name='')=>'<img draggable="false" alt="'+html(name)+'" src="'+printURL(key)+'">';
const relic=i=>'<img class="fs-relic" draggable="false" alt="" src="'+emblem(i)+'">';
const seal=(key,back,title,caption='',i=0)=>`<div class="fs-print" style="--j:${i}">
 <div class="fs-turn"><div class="fs-back">${files(back)}</div><div class="fs-face">${files(key,title)}</div></div>
 ${caption?'<div class="fs-owner">'+caption+'</div>':''}</div>`;

const pipSets=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
// Opposite faces sum to seven. The final pose is the inverse of the
// selected face rotation. The renderer never draws its own result.
export const axes=[[0,0],[0,90],[90,0],[-90,0],[0,-90],[0,180]];
const faces=axes.map(([x,y],i)=>`<div class="fs-side" style="transform:rotateX(${x}deg) rotateY(${y}deg) translateZ(calc(var(--edge) / 2))">${pipSets[i].map(n=>'<i style="grid-area:'+Math.ceil(n/3)+' / '+((n-1)%3+1)+'"></i>').join('')}</div>`).join('');
function dice(e){
 const count=e.values.length;
 return '<div class="fs-dice" style="--cols:'+Math.min(4,count)+'">'+e.values.map((value,i)=>{
  const [x,y]=axes[value-1],label=e.need?'ABCD'[i]+'　需求 '+e.need[i]:e.seats?(e.seats[i]+1)+' 號':'最後一搏';
  return `<div class="fs-die ${e.seats&&e.seats[i]===e.chosen?'fs-picked':''}" style="--endX:${-x}deg;--endY:${-y}deg;--dx:${i%2?1:-1};--j:${i}" aria-label="${label}，${value} 點">
    <div class="fs-toss"><div class="fs-cube">${faces}</div></div><div class="fs-name">${label}</div></div>`
 }).join('')+'</div>'
}
export function shuffleArt(deck){
 const key=deck==='identity'||deck==='opening'?'back-secret':'back-resource';
 return '<div class="fs-shuffle">'+Array.from({length:12},(_,j)=>
  `<div style="--i:${j};--side:${j%2?1:-1};--fan:${j-5.5}">${files(key)}</div>`).join('')+'</div>'
}
function displayCards(e,F){
 const vows=e.kind==='vows';
 return '<div class="fs-fan" style="--cols:'+Math.min(e.cards.length,5)+'">'+e.cards.map(([i,k],j)=>seal(
  vows?'vow-'+k:'identity-'+k,'back-secret',vows?F.vows[k]:k?'背誓者':'戒律者',(i+1)+' 號　'+(vows?F.vows[k]:k?'背誓者':'戒律者'),j
 )).join('')+'</div>'
}
function resources(e,F){
 return '<div class="fs-groups '+(e.groups.length>3?'fs-many':'')+'">'+e.groups.map(([seat,cards])=>
  '<div><b>'+(e.trade?(seat?'換入':'換出'):seat===-1?'命運之影':(seat+1)+' 號')+'</b><div class="fs-pile">'+
  ([...cards].map((k,i)=>'<div style="--j:'+Math.min(i,7)+'">'+files(resourcePrint(k),F.printed(k))+'<span>'+F.printed(k)+'</span></div>').join('')||'空手')+'</div></div>').join('')+'</div>'
}

export function sceneHTML(e,F,v){
 const name=i=>(i+1)+' 號　'+html(v.names[i]||''), seats=e.seats?.map(name).join('　·　');
 let cap='',title='',body='',note='',tone='gold';
 switch(e.kind){
  case 'arc':{
   const k=e.id;
   cap=e.mode==='chapter'?roman[e.ch+1]+'　'+F.chapters[e.ch]+'　·　命運揭開啟示':
    e.mode==='replace'?'替換啟示':name(e.actor)+'　·　'+(e.mode==='use'?(e.slot===6?'發動專屬啟示':'發動啟示'):'翻開啟示');
   title=k<0?'蓋牌已替換':F.arc[k];note=k<0?'牌面保持覆蓋':F.effect[k];
   body=seal(tarotPrint(k),'back-arcana',title);break
  }
  case 'fate':{
   cap='命運 '+roman[e.ch+1]+'　·　'+F.chapters[e.ch]+'　·　'+({resolve:'開啟命運',flip:e.private?'預見':'公開',replace:'置換',reroll:'命運之輪生效'})[e.mode];
   title=e.id<0?'命運已置換':F.fates[e.ch][e.id];
   note=e.id<0?'原先的預知失效':e.mode==='reroll'?'此命運未生效，重新抽取':F.ft[e.ch][e.id];
   tone=['sea','iris','red'][e.ch];body=seal(fatePrint(e.ch,e.id),fatePrint(e.ch,-1),title);break
  }
  case 'skill':{
   cap=name(e.actor)+'　·　'+(tokens[e.skill]?'資源技能':'角色技能');
   title=e.title.split(' · ').at(-1);note=tokens[e.skill]||F.role[e.role];
   tone='sea';
   const res='ABCD'.includes(e.skill)&&e.skill.length===1;
   body=res?seal(resourcePrint(e.skill),'back-resource',note):'<div class="fs-coin">'+relic(tokens[e.skill]?9:e.role)+'</div>';break
  }
  case 'death':case 'revive':{
   const dead=e.kind==='death';
   cap=dead?'命運裁決':e.star?'星星　·　重新抽四張':'重返牌桌';
   title=dead?'死亡':'復活';note=seats;tone=dead?'red':'sea';
   body='<div class="fs-coin">'+relic(dead?8:5)+'</div>';break
  }
  case 'dice':{
   cap='擲骰　·　'+({high:'最高點',low:'最低點',need:'終結',judge:'審判',last:'最後一搏'})[e.mode];
   title=e.mode==='need'?'第三輪資源需求':e.mode==='judge'?'生死審判':e.mode==='last'?'最後一搏':'命運之骰';
   note=e.need?(e.need[0]===e.values[0]?'仁慈抵銷每項加二':'各資源需求為骰面加二'):
    e.chosen!=null?name(e.chosen)+'　·　'+e.values[e.seats.indexOf(e.chosen)]+' 點':e.values[0]+' 點　·　'+(e.mode==='judge'?(e.values[0]<3?'低於三點':'通過審判'):e.values[0]===6?'逆轉獲勝':'未能逆轉');
   body=dice(e);break
  }
  case 'shuffle':{
   const chaos=e.deck==='identity';tone=chaos?'iris':'sea';cap=chaos?'命運 III　·　渾沌':'資源牌';
   title=chaos?'重洗身分':e.deck==='hands'?'亂舞':'重洗棄牌';
   note=chaos?'收回所有身分牌，重新分發':e.deck==='hands'?'混洗存活者的手牌後均分':'資源牌堆已用盡';
   body=shuffleArt(e.deck);break
  }
  case 'identities':case 'vows':{
   cap=e.final?'本局結算':e.atonement?'贖罪　·　追加戒律':e.changed?'重新分發':e.private?'秘密查看':'全桌公開';
   title=e.kind==='vows'?'戒律揭曉':'身分揭曉';tone='iris';body=displayCards(e,F);
   if(e.cards.length===1)note=name(e.cards[0][0]);break
  }
  case 'resources':{
   cap=e.private?'秘密查看':'全桌公開';title=e.trade?'編織者交換':e.groups[0][0]===-1?'池中資源':'手牌揭曉';body=resources(e,F);break
  }
 }
 return `<div class="fs-play fs-kind-${e.kind} fs-${tone}"><div class="fs-orbit"><i></i></div>
   <div class="fs-cap">${e.private?'僅你可見　·　':''}${cap}</div><h2>${title}</h2>
   <div class="fs-stage">${body}</div><p class="fs-note">${note}</p>
   <div class="fs-embers">${Array.from({length:26},(_,j)=>'<i style="--angle:'+j*137.5+'deg;--j:'+j%7+'"></i>').join('')}</div></div>`
}

export function playScene(root,e,F,v,{reduced,replay,sound,done,more}){
 const doc=root.ownerDocument,box=doc.createElement('section'),children=[...root.children],focus=doc.activeElement;
 box.className='fs-veil'+(reduced?' fs-quiet':'');box.setAttribute('role','dialog');
 box.setAttribute('aria-modal','true');box.setAttribute('aria-label',replay?'動畫預覽':'牌局事件');
 box.innerHTML=sceneHTML(e,F,v)+(replay?'<small class="fs-replay">動畫預覽</small>':'')+'<div class="fs-buttons"><button type="button">'+(more?'下一幕':'繼續')+'</button>'+(more?'<button type="button">全部略過</button>':'')+'</div>';
 const buttons=[...box.querySelectorAll('button')],timers=[];
 children.forEach(c=>c.inert=true);root.appendChild(box);
 let closed=false;
 function close(skip=false){
  if(closed)return;closed=true;timers.forEach(clearTimeout);box.remove();children.forEach(c=>c.inert=false);
  if(focus?.isConnected)focus.focus({preventScroll:true});done(skip)
 }
 buttons.forEach((button,i)=>button.onclick=ev=>{ev.stopPropagation();close(i>0)});
 box.onkeydown=ev=>{
  ev.stopPropagation();
  if(ev.key==='Escape'){ev.preventDefault();close(true)}
  if(ev.key==='Tab'){ev.preventDefault();buttons[(buttons.indexOf(doc.activeElement)+1)%buttons.length].focus()}
 };
 buttons[0].focus({preventScroll:true});
 if(!reduced){
  const taps=e.kind==='dice'?[180,420,650,835,980]:e.kind==='shuffle'?[100,275,370,455,535,620,700,790,870,950]:[280];
  for(const t of taps)timers.push(setTimeout(()=>sound(t===280||t===980),t))
 }
 if(!replay)timers.push(setTimeout(()=>close(),reduced?Math.min(1450,duration(e)):duration(e)));
 return ()=>close(true)
}

// These examples contain no live hands, card order or role assignments.
export const samples=[
 ['發動啟示',{kind:'arc',mode:'use',actor:0,id:18,slot:1}],
 ['角色技能',{kind:'skill',actor:1,role:3,skill:'weave',title:'編織者 · 交換'}],
 ['開啟命運',{kind:'fate',ch:1,id:0,mode:'resolve'}],
 ['翻開啟示',{kind:'arc',mode:'chapter',ch:1,id:17,slot:4}],
 ['擲骰子',{kind:'dice',mode:'high',seats:[0,1,2,3],values:[3,2,6,4],chosen:2}],
 ['死亡',{kind:'death',seats:[2]}],['復活',{kind:'revive',seats:[2]}],
 ['渾沌洗牌',{kind:'shuffle',deck:'identity'}],['亂舞洗牌',{kind:'shuffle',deck:'hands'}],
 ['公開戒律',{kind:'vows',cards:[[0,1],[1,4],[2,6],[3,5]]}],
 ['展示手牌',{kind:'resources',groups:[[0,'ABX'],[1,'aDCB'],[2,'bC'],[3,'AD']]}]
];
