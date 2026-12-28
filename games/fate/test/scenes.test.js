'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const F=require('../rules.cjs'),E=require('../engine.js');
function table(ch=1,id=6){
 const s=F.start(4,212399);
 Object.assign(s,{queue:[],phase:'act',active:0,order:[0,1,2,3],left:1,ch,
  tarot:[5,7,11,4,9,12],fate:[0,6,7],need:[2,2,2,2],up:[true,true,true,true,false,false]});
 s.fate[ch]=id;
 s.P.forEach((p,i)=>Object.assign(p,{r:7,h:[i,40+i,80+i,120+i],bad:i===3,v:[i],dead:false}));
 return s
}
function move(s,key,cards=[],props={}){
 a.ok(F.act(s,0,{key,cards,rev:s.rev,...props}),key)
}
function settle(s,pool='AABBCCDDXX'){
 s.pool=Array.from(pool,(as,i)=>({as,ids:[i],up:i<7}));
 move(s,'pool',[0]);return F.view(s).scenes
}
const kinds=events=>events.map(e=>e.kind);
test('chapter II reveals one eligible arcana after resolving fate, including a pending peek and a blocked slot',()=>{
 for(const id of [2,5,6,7,8]){
  const s=table(1,id),events=settle(s),flips=events.filter(e=>e.kind==='arc');
  a.deepEqual(kinds(events).slice(0,2),['tally','fate']);
  a.equal(flips.length,1);a.equal(flips[0].mode,'chapter');a.equal(flips[0].ch,1);
  a.equal(flips[0].slot,s.blocked===4?5:4);a.ok(s.up[flips[0].slot]);
  if(id===5){a.equal(s.phase,'resolved');a.equal(s.queue[0].k,'peek');continue}
  a.equal(s.ch,2);const dice=events.find(e=>e.mode==='need');
  a.deepEqual(dice.values.map(d=>id===2?d:d+2),s.need);
  a.ok(dice.values.every(d=>d>=1&&d<=6))
 }
 const s=table(1,7);s.up[4]=true;
 a.ok(!kinds(settle(s)).includes('arc'));a.equal(s.blocked,5);
 const retry=table();a.deepEqual(kinds(settle(retry,'AAAAAAAAAA')),['tally']);a.equal(retry.ch,1)
});
test('the placard never receives owner-only faces and renders partial vows independently',async()=>{
 const {boardFaces}=await import('../public/room.mjs');
 const {seatCards,boardHTML}=await import('../public/board.mjs');
 const s=table(),q=s.P[1];Object.assign(q,{r:6,v:[4,5],lustShown:true});
 for(const i of [-1,0,1,2,3]){
  const v=F.view(s,i);v.names=['甲','<img onerror=1>','丙','丁'];
  const p=v.P[1];a.deepEqual(boardFaces(p,F),['back-secret','vow-4','back-secret']);
  const cards=seatCards(F,v,p);a.deepEqual(cards.map(c=>c.public),[false,true,false]);
  const markup=boardHTML(F,v,1);
  a.doesNotMatch(markup,/<img onerror/);a.match(markup,/色慾/);
  a.equal(markup.includes('暴食'),i===1);a.equal(markup.includes('identity-0'),i===1)
 }
 q.showID=true;q.shown=true;
 a.deepEqual(boardFaces(F.view(s).P[1],F),['identity-0','vow-4','vow-5'])
});
test('third chapter keeps a previously disclosed sloth card readable when its owner dies without keeping the lock',()=>{
 const s=table(),q=s.P[1];Object.assign(q,{r:6,v:[3,1]});
 settle(s);a.deepEqual(F.view(s).sloth,[1]);q.dead=true;
 const v=F.view(s);a.equal(v.P[1].v,'怠惰');a.equal(v.P[1].backs,1);a.deepEqual(v.sloth,[])
});
test('Chaos takes back old public identities and sends exactly one new identity to each owner',()=>{
 const s=table(2,6);s.P.forEach(p=>p.showID=true);
 const events=settle(s);a.ok(events.some(e=>e.deck==='identity'));
 a.ok(!kinds(events).includes('identities'));a.ok(F.view(s).P.every(p=>!p.id));
 for(const p of s.P){
  const own=F.view(s,p.i).scenes;
  a.deepEqual(own.filter(e=>e.private),[{kind:'identities',cards:[[p.i,Number(p.bad)]],changed:true,private:true}]);
  a.deepEqual(own.filter(e=>!e.private),events)
 }
});
test('private vow and fate peeks are absent from all other payloads and public pacing',()=>{
 for(const key of ['A','foresee','thief']){
  const s=table();s.P[0].h=key==='A'?[0,1,2]:[0,40,80,120,160];
  if(key==='thief'){s.P[0].r=2;s.pool=[{ids:[41],as:'B',up:false}]}
  move(s,key,key==='thief'?[]:s.P[0].h.map((_,j)=>j),{targets:key==='A'?[1]:[]});
  const own=F.view(s,0).scenes;
  a.ok(own[1].private);a.ok(!('only' in own[1]));
  for(const i of [-1,1,2,3])a.deepEqual(F.view(s,i).scenes,[own[0]]);
  const g={s,ids:[0,1,2,3]},turn=s.queue[0]?.i??s.active;
  a.equal(E.bot(g,turn).delay,1320);
  a.ok(!F.act(s,0,{key,rev:-1}));a.deepEqual(F.view(s,0).scenes,own)
 }
});
test('public revelation, replacement and discard reshuffle expose only visible resources',()=>{
 const s=table();s.P[0].h=[40,41,80];move(s,'arc0',[0,1,2],{targets:[1]});
 a.deepEqual(kinds(s.scenes),['arc','vows']);a.equal(F.view(s).P[1].v,'嫉妒');
 const r=table();move(r,'replace',[0,1,2,3],{arg:5});
 a.equal(F.view(r).scenes.at(-1).id,-1);a.equal(F.view(r).tarot[5],-1);
 const d=table();d.deck=[];d.bin=[10,45,90];move(d,'extra');
 a.deepEqual(F.view(d).scenes,[{kind:'shuffle',deck:'discard'}]);
 a.ok(settle(table(0,10)).some(e=>e.deck==='hands'))
});
test('Death rolls server dice, identifies the winning seat and plays revival after death',()=>{
 const s=table(0,0);s.tarot[0]=13;s.P[0].h=[120,121,122,123];s.P.forEach(p=>p.shield=1);
 move(s,'arc0',[0,1,2,3]);const events=F.view(s).scenes;
 a.deepEqual(kinds(events).slice(0,4),['arc','dice','death','revive']);
 const roll=events[1];a.equal(roll.values[roll.seats.indexOf(roll.chosen)],Math.max(...roll.values));
 a.deepEqual(events[2].seats,[roll.chosen]);a.deepEqual(events[3].seats,[roll.chosen]);
 a.ok(events[3].star);a.ok(!s.P[roll.chosen].dead)
});
test('all preview scenes use valid assets and final dice represent their authoritative values',async()=>{
 const {sceneHTML,samples,axes}=await import('../public/scenes.mjs');
 const fs=require('node:fs'),v={names:['A','B','C','D']};
 for(const [,event] of samples){
  const markup=sceneHTML(event,F,v);a.doesNotMatch(markup,/undefined|NaN/);
  for(const [,url] of markup.matchAll(/src="([^"]+)"/g))a.ok(fs.existsSync(new URL(url)),url)
 }
 const dice=sceneHTML({kind:'dice',mode:'high',values:[1,2,3,4,5,6],seats:[0,1,2,3,4,5],chosen:5},F,{names:[]});
 axes.forEach(([x,y],i)=>{a.ok(dice.includes('--endX:'+(-x)+'deg;--endY:'+(-y)+'deg'));a.ok(dice.includes((i+1)+' 點'))})
});
