'use strict';
const book=require('./pieces.json'), layout=require('./layout');
const names=book.names,types=Object.fromEntries(Object.entries(names).map(([a,b])=>[b,a]));
const stories=Object.fromEntries(book.stories.map(t=>[t.id,t]));
const rand=n=>Math.floor(Math.random()*n);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const counts=(a,k)=>a.reduce((n,x)=>n+(x===k),0);
const modes=['base','teams','downpour','volcano','lake'];
const defaults=()=>({variant:'base',watch:false,difficulty:'normal',photo:false});
function cleanSettings(p={},old=defaults()){
 const o={...defaults(),...old};
 if(modes.includes(p.variant))o.variant=p.variant;
 if(['easy','normal','hard'].includes(p.difficulty))o.difficulty=p.difficulty;
 for(const k of ['watch','photo'])if(typeof p[k]==='boolean')o[k]=p[k];
 return o;
}
function canStart(o,n){
 if(n<2||n>4)return 'Dewan seats two to four players.';
 if(o?.variant==='teams'&&n!==4)return 'Teams need four players. Partners sit opposite one another.';
 if(o?.photo&&n!==3)return 'The photo layout has three seats. Choose Shuffle or use three seats.';
 if(o?.photo&&['volcano','downpour'].includes(o.variant))return 'Select Shuffle to use a scenario territory.';
}
function zones(g){
 const ids=[],sets=[];
 for(const a of g.cells){
  if(ids[a.i]!=null)continue;
  const z=[a.i];ids[a.i]=sets.length;
  for(const i of z)for(const j of g.cells[i].near){
   if(ids[j]==null&&g.cells[j].t===a.t){ids[j]=sets.length;z.push(j)}
  }
  sets.push(z);
 }
 for(const c of g.cells)c.zone=ids[c.i];
 g.zones=sets;
}
function newGame(ids,opts=defaults(),seed=rand(2147483646)+1){
 const n=ids.length,o=cleanSettings(opts),v=o.variant,why=canStart(o,n);
 if(why)throw Error(why);
 const map=layout(book,n,['downpour','volcano'].includes(v)?v:'base',o.photo?0:seed,false);
 const tiles=map.territories,cells=map.spaces.map(({id,x,y,base,index},i)=>({id,i,x,y,t:types[base],base:types[base],owner:base==='Home'?i/7:-1,near:[],berries:0}));
 const resources=map.resources.map(e=>({type:types[e.kind],ends:e.spaces.map(k=>cells.findIndex(c=>k===c.id))}));
 for(const a of cells)for(const b of cells)if(3*(a.x-b.x)**2+(a.y-b.y)**2===4)a.near.push(b.i);
 for(const e of resources)if(e.type==='R')for(const i of e.ends)cells[i].berries++;
 const supply=shuffle(book.deck.map(d=>d.face.slice(3)));
 const pile=shuffle(book.stories.filter(t=>v!=='downpour'||!t.symbols.includes('W')).map(t=>t.id));
 const first=rand(n);
 const players=ids.map((pid,i)=>({pid,seat:i+1,camps:[i*7],hand:supply.splice(-2),stories:[],stored:[],berries:0,fish:0}));
 const g={version:1,id:'dewan',match:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+rand(1e9),opts:o,
  first,turn:(first+n-1)%n,rev:0,round:1,phase:'draft',n,tiles,cells,resources,players,
  draft:n,row:supply.splice(-6),supply,discard:[],market:pile.splice(-5),pile,draw:[],limit:['lake','volcano','downpour'].includes(v)?2*n+2:0,
  tokens:8,fish:20,log:[],last:null,finalRound:false,winners:[],pass:0,revoked:[]};
 zones(g);refill(g);return g;
}
function pull(g){
 if(!g.supply.length)g.supply=shuffle(g.discard.splice(0));
 return g.supply.pop();
}
function refill(g){while(g.draw.length<g.limit){const c=pull(g);if(!c)break;g.draw.push(c)}}
function reach(g,p){
 const score={M:0,D:0,B:0,G:0,W:0,A:0,C:0,P:0,F:0,R:0};
 const land=new Set(),water=new Set(),edges=new Set();
 let heat=false;
 for(const n of p.camps.slice(1)){
  const c=g.cells[n];
  if(c.t!=='W')land.add(c.zone);
  for(const k of c.near){
   const b=g.cells[k];if(b.t==='W'&&c.zone!==b.zone)water.add(b.zone);
   if(b.t==='V')heat=true;
  }
  for(const e of g.resources)if(e.type!=='R'&&e.ends.includes(n))edges.add(e);
 }
 for(const z of land)score[g.cells[g.zones[z][0]].t]++;
 const ground=score.G+score.M;
 score.W=water.size; for(const e of edges)score[e.type]++;
 for(const e of p.stored){
  score[e.card[e.end]]++;if(e.end===1&&e.card[2])score[e.card[2]]++;
 }
 return {score,ground,water:water.size,heat};
}
function remaining(t,s){
 let needs=stories[t].symbols.split(''),have={...s};
 return needs.filter(k=>!(have[k]-->0)).join('');
}
function collect(g,i,p){
 const c=g.cells[i],zone=g.zones[c.zone];
 const spot=zone.find(k=>g.cells[k].berries>0);
 if(spot!==undefined){g.cells[spot].berries--;p.berries++;return true}
 return false;
}
function linked(g,seats){
 const cells=new Set(seats.flatMap(i=>g.players[i].camps));
 let groups=0;
 while(cells.size){
  const x=cells.values().next().value,q=[x];cells.delete(x);
  for(const n of q)for(const k of g.cells[n].near)if(cells.delete(k))q.push(k);
  if(q.length>1&&seats.every(s=>q.some(i=>g.cells[i].owner===s)))groups++;
 }
 return groups;
}
function scores(g){
 const v=g.opts.variant,team=v==='teams';
 const sums=g.players.map((p,i)=>{
  const {score:s,ground,water,heat}=reach(g,p);
  const done=p.stories.filter(t=>t.done).map(t=>stories[t.id]);
  const print=done.reduce((a,t)=>a+t.points,0),fire=done.reduce((a,t)=>a+t.fire,0)+s.F+(p.camps.length===9?1:0)+(heat?1:0);
  const berries=p.berries+s.R;
  let group=4*linked(g,[i]),fruit=2*berries,fish=0;
  if(v==='volcano'){
   group=2*water+2*p.camps.filter(j=>g.cells[j].near.some(k=>g.cells[k].t==='H'&&g.cells[k].owner!==i)).length;
   fruit=3*Math.min(berries,fire);
  }
  if(v==='downpour'){group=3*ground;fruit=4*Math.min(berries,s.A)}
  if(v==='lake'){group=0;fish=p.fish*3;fruit=3*Math.min(berries,s.P)}
  return {seats:[i],print,fire,berries,group,fruit,fish,hand:p.hand.length};
 });
 if(v==='lake')for(const z of g.zones){
  if(g.cells[z[0]].t!=='W')continue;
  const ns=g.players.map(p=>p.camps.filter(c=>!z.includes(c)&&g.cells[c].near.some(k=>z.includes(k))).length);
  const max=Math.max(...ns);if(max>0)ns.forEach((n,i)=>{if(n===max)sums[i].group+=counts(ns,max)>1?3:6});
 }
 const list=team?[0,1].map(i=>{
  const a=sums[i],b=sums[i+2],seats=[i,i+2];
  return {seats,print:a.print+b.print,fire:a.fire+b.fire,group:4*linked(g,seats),fruit:4*Math.min(a.berries,b.berries),fish:0,hand:a.hand+b.hand};
 }):sums;
 const best=Math.max(...list.map(s=>s.fire));
 for(const s of list){s.majority=s.fire===best?4:0;s.total=s.print+s.fire+s.majority+s.group+s.fruit+s.fish}
 return list.sort((a,b)=>b.total-a.total||b.hand-a.hand);
}
// Zones of water cost one card. Each water step identifies one member of the zone.
const acceptable=(c,t)=>t==='H'||c[0]===t||c[1]===t;
function payment(hand,req){
 if(hand.length<req.length)return null;
 const take=[],used=[];
 const order=hand.map((_,i)=>i).sort((a,b)=>value(hand[a])-value(hand[b]));
 function slot(i,seen){
  for(const j of order){
   if(seen[j]||!acceptable(hand[j],req[i]))continue;
   seen[j]=true;
   if(used[j]===undefined||slot(used[j],seen)){used[j]=i;take[i]=j;return true}
  }
  return false;
 }
 for(let i=0;i<req.length;i++)if(!slot(i,[]))return null;
 return take;
}
const value=c=>(c[2]?1:0)+(c[0]!==c[1]?2:0)+(c.includes('W')?2:0);
function neighbors(g,i){
 const a=g.cells[i];
 if(a.t==='W')return [...new Set(g.zones[a.zone].flatMap(j=>g.cells[j].near).filter(k=>g.cells[k].zone!==a.zone))];
 return [...new Set(a.near.flatMap(k=>g.cells[k].t==='W'?g.zones[g.cells[k].zone]:[k]))];
}
function owner(g,i){
 const c=g.cells[i];return c.t==='W'?g.zones[c.zone].map(j=>g.cells[j].owner).find(o=>o>=0)??-1:c.owner;
}
function destination(g,i){const c=g.cells[i];return !['V','L','H'].includes(c.t)&&owner(g,i)<0&&(c.t!=='W'||g.opts.variant==='lake')}
function checkRoute(g,p,path,pay){
 if(!Array.isArray(path)||!Array.isArray(pay)||path.length!==pay.length||path.length<2||path.length>p.hand.length||new Set(pay).size!==pay.length||!p.camps.includes(path[0]))return false;
 const seen=new Set();
 for(let n=0;n<path.length;n++){
  const k=path[n],j=pay[n];
  if(!Number.isInteger(k)||!g.cells[k]||!Number.isInteger(j)||!p.hand[j])return false;
  const c=g.cells[k],id=c.t==='W'?'w'+c.zone:k;
  if(seen.has(id)||c.t==='L'||c.t==='V'||!acceptable(p.hand[j],c.t)||n&&!neighbors(g,path[n-1]).includes(k))return false;
  seen.add(id);
 }
 return destination(g,path.at(-1));
}
// Search for economical routes. Keep different cost vectors so a flexible card
// can be reassigned when the next step needs its other face.
function routes(g,p){
 if(p.hand.length<2)return [];
 const out=[],links=g.cells.map(c=>neighbors(g,c.i)),cache=new Map();
 for(const start of p.camps){
  const found=new Map(),seen=new Map(),q=[[start]],opened=new Set();
  for(let t=0;t<q.length&&t<1200;t++){
   const path=q[t],prev=path.at(-1);
   if(path.length>=p.hand.length)continue;
   for(const k of links[prev]){
    const c=g.cells[k];
    if(c.t==='L'||c.t==='V'||path.includes(k)||c.t==='W'&&path.some(j=>c.zone===g.cells[j].zone))continue;
    const next=path.concat(k),req=next.map(j=>g.cells[j].t),key=req.join('');
    if(!cache.has(key))cache.set(key,payment(p.hand,req));
    const pay=cache.get(key);if(!pay)continue;
    const toll=next.reduce((a,j)=>a+Number(owner(g,j)>=0&&owner(g,j)!==p.seat-1),0);
    const cost=next.length*10+toll;
    if(destination(g,k)&&(!found.has(k)||found.get(k).cost>cost))found.set(k,{path:next,pay,cost});
    const id=c.t==='W'?'w'+c.zone:k;
    if(!seen.has(id))seen.set(id,next.length);
    const tag=id+'-'+req.sort().join('');
    if(!opened.has(tag)&&next.length===seen.get(id)){q.push(next);opened.add(tag)}
   }
  }
  out.push(...found.values());
 }
 return out.sort((a,b)=>a.cost-b.cost);
}
function legalEvent(g){
 const lava=g.opts.variant==='volcano';
 return g.cells.filter(c=>!['H','W','L','V'].includes(c.t)&&c.owner<0&&c.near.some(i=>lava?['V','L'].includes(g.cells[i].t):g.cells[i].t==='W')).map(c=>c.i);
}
function cover(g,i){
 const c=g.cells[i],prior=g.zones[c.zone];
 const berries=prior.reduce((a,k)=>a+g.cells[k].berries,0);
 c.t=g.opts.variant==='volcano'?'L':'W';g.tokens--;zones(g);
 if(!berries)return;
 const parts=[...new Set(prior.filter(n=>n!==i).map(n=>g.cells[n].zone))].map(z=>g.zones[z]);
 if(parts.length===1&&!c.berries)return;
 for(const k of prior)g.cells[k].berries=0;
 const max=Math.max(...parts.map(z=>z.length)),tied=shuffle(parts.filter(z=>z.length===max));
 if(tied.length)for(let j=0;j<berries;j++)g.cells[tied[j%tied.length][0]].berries++;
}
function finish(g){
 const p=g.players[g.turn],s=reach(g,p).score;
 for(const tile of p.stories)if(!tile.done&&!remaining(tile.id,s)){
  tile.done=true;const c=pull(g);if(c)p.hand.push(c);
  g.last.completed.push(tile.id);
 }
 if(p.camps.length===9)g.finalRound=true;
 // An inferred scenario can run out of land. Keep the same number of turns.
 if(!g.finalRound&&!g.cells.some(c=>destination(g,c.i))){g.exhausted=true;g.finalRound=true}
 const next=(g.turn+1)%g.n;
 if(next===g.first){
  if(g.finalRound||g.pass>=g.n){
   g.phase='final';const board=scores(g),top=board[0];
   g.winners=board.filter(a=>a.total===top.total&&a.hand===top.hand).flatMap(a=>a.seats.map(i=>g.players[i].pid));
   g.turn=-1;return;
  }
  g.round++;
 }
 g.turn=next;g.phase='play';
}
function fishNext(g){
 while(g.fishing.length&&g.fish){
  const i=g.fishing.shift(),p=g.players[i];
  if(p.hand.length&&p.camps.some(j=>g.cells[j].t==='W')){g.turn=i;g.phase='fish';return}
 }
 g.turn=g.trigger;refill(g);finish(g);
}
function options(g,i){
 const p=g.players[i],out=[];
 if(i!==g.turn||!p)return out;
 if(g.phase==='draft'||g.phase==='story'){
  g.market.forEach((id,k)=>out.push({kind:'story',k,id}));
  if(g.pile.length)out.push({kind:'story',k:-1});
 }else if(g.phase==='play'){
  for(let k=0;k<g.row.length-1;k++)out.push({kind:'take',k});
  for(const r of routes(g,p))out.push({kind:'place',...r});
  if(!out.length)out.push({kind:'pass'});
 }else if(g.phase==='store'){
  p.hand.forEach((card,k)=>{out.push({kind:'store',k,end:1});if(card[0]!==card[1]||card[2])out.push({kind:'store',k,end:0})});
  out.push({kind:'skip'});
 }else if(g.phase==='event'){
  for(const k of legalEvent(g))out.push({kind:'event',k});
 }else if(g.phase==='fish'){
  p.hand.forEach((c,k)=>out.push({kind:'fish',k}));out.push({kind:'skip'});
 }
 return out;
}
function act(g,i,m){
 if(g.turn!==i||i<0||!m||g.phase==='final')return false;
 const p=g.players[i],{kind,k}=m;
 if(kind==='place'){
  if(g.phase!=='play'||!checkRoute(g,p,m.path,m.pay))return false;
 }else if(!options(g,i).some(a=>a.kind===kind&&a.k===k&&a.end===m.end))return false;
 const l=g.last={i,kind,round:g.round,completed:[]};
 if(kind!=='pass')g.pass=0;
 if(kind==='story'){
  const id=k<0?g.pile.pop():g.market[k];
  if(k>=0){if(g.pile.length)g.market[k]=g.pile.pop();else g.market.splice(k,1)}
  p.stories.push({id,done:false});l.story=id;l.slot=k;
  if(g.phase==='draft'){g.turn=(i+g.n-1)%g.n;if(--g.draft===0){g.phase='play';g.turn=g.first}}
  else finish(g);
 }else if(kind==='take'){
  l.cards=g.row.splice(k,2);l.slot=k;p.hand.push(...l.cards);
  const repl=g.limit?[g.draw.pop(),g.draw.pop()]:[pull(g),pull(g)];
  g.row.splice(k,0,...repl.filter(Boolean));
  if(g.limit&&!g.draw.length){
   g.trigger=i;
   if(g.opts.variant==='lake'){
    g.fishing=Array.from({length:g.n},(_,j)=>(i+j)%g.n);fishNext(g);
   }else if(g.tokens&&legalEvent(g).length)g.phase='event';
   else{refill(g);finish(g)}
  }else finish(g);
 }else if(kind==='place'){
  const {path,pay}=m;
  l.path=path.slice();l.tolls=[];
  path.forEach((cell,n)=>{
   const target=owner(g,cell),card=p.hand[pay[n]];
   if(target>=0&&target!==i){g.players[target].hand.push(card);l.tolls.push(target)}
   else g.discard.push(card);
  });
  p.hand=p.hand.filter((a,n)=>!pay.includes(n));
  const at=path.at(-1);p.camps.push(at);g.cells[at].owner=i;l.berry=collect(g,at,p);
  const count=p.camps.length-1;
  if([2,4,6].includes(count))g.phase='story';
  else if([3,5,7].includes(count)&&p.hand.length)g.phase='store';
  else finish(g);
 }else if(kind==='event'){
  l.at=k;cover(g,k);refill(g);finish(g);
 }else if(g.phase==='fish'){
  if(kind==='fish'){
   const n=Math.min(g.fish,p.camps.filter(k=>g.cells[k].t==='W').length);
   g.discard.push(p.hand.splice(k,1)[0]);g.fish-=n;p.fish+=n;l.fish=n;
  }
  fishNext(g);
 }else{
  if(kind==='store'){
   const card=p.hand.splice(k,1)[0];l.store={card,end:m.end,slot:(p.camps.length-4)/2};p.stored.push(l.store);
  }
  if(kind==='pass')g.pass++;
  finish(g);
 }
 g.rev++;l.rev=g.rev;g.log.unshift(l);g.log.length=Math.min(g.log.length,36);
 return true;
}
function tableView(g,i=-1){
 const {id,rev,match,first,round,phase,opts,turn,tiles,cells,resources,market,row,fish,tokens,winners,last,finalRound,n,limit}=g;
 const players=g.players.map((p,k)=>{
  const {pid,seat,camps,stories,stored,berries,fish}=p;
  return {pid,seat,camps,stories,stored,berries,fish,count:p.hand.length,...(i===k?{hand:p.hand}:{}),stats:reach(g,p).score};
 });
 return {exhausted:!!g.exhausted,id,rev,match,first,round,phase,opts,turn,tiles,cells,resources,market,row,fish,tokens,winners,last,finalRound,n,limit,players,
  drawCount:limit?g.draw.length:g.supply.length,pileCount:g.pile.length,stock:g.supply.length,discard:g.discard.length,
  scores:scores(g),log:g.log.slice(0,12),moves:i===turn&&i>=0?options(g,i):[],me:i};
}
// Only the active player's filtered information is used to evaluate the options.
function choose(v){
 const p=v.players[v.me],need=p.stories.filter(t=>!t.done).map(t=>remaining(t.id,p.stats)).join('');
 const demand=k=>counts(need.split(''),k);
 const useful=c=>value(c)*.45+Math.max(demand(c[0]),demand(c[1]))+Number(!p.hand.some(h=>h.includes(c[0])||h.includes(c[1])));
 let best=null,score=-Infinity;
 for(const a of v.moves){
  let s=0;
  if(a.kind==='place'){
   const j=a.path.at(-1),c=v.cells[j],zone=v.cells.filter(b=>b.zone===c.zone);
   const fresh=!p.camps.some(x=>v.cells[x].zone===c.zone);
   s=20-a.cost*.3+3*fresh*demand(c.t)+3*Number(zone.some(b=>b.berries))+2*Number(c.near.some(k=>v.cells[k].owner===v.me));
   for(const e of v.resources)if(e.ends.includes(j))s+=2*demand(e.type);
   if(c.near.some(k=>v.cells[k].t==='W'))s+=demand('W');
   if(v.opts.variant==='lake'&&c.t==='W')s+=5;
   if(p.camps.length===8)s+=20;
  }else if(a.kind==='take')s=useful(v.row[a.k])+useful(v.row[a.k+1])+(p.hand.length<=2?5:0);
  else if(a.kind==='story')s=a.id?stories[a.id].points+stories[a.id].fire-remaining(a.id,p.stats).length*1.8:-7;
  else if(a.kind==='store'){
   const card=p.hand[a.k];s=1+3*demand(card[a.end])+(a.end?2*demand(card[2])+Number(!!card[2]):0);
  }else if(a.kind==='fish')s=6-value(p.hand[a.k]);
  else if(a.kind==='event')s=v.cells[a.k].near.filter(k=>v.cells[k].owner!==v.me).length;
  s+=Math.random()*({easy:10,normal:2,hard:.35}[v.opts.difficulty]);
  if(s>score){score=s;best=a}
 }
 return best;
}
module.exports={names,stories,defaults,cleanSettings,canStart,newGame,tableView,act,choose,options,scores,remaining,reach,checkRoute,zones,payment,legalEvent};
