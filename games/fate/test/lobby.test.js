'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {setTimeout: pause} = require('node:timers/promises');
const {io: connect} = require('socket.io-client');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../rules.cjs');
const E = require('../engine');

test('Twilight web rules and all card assets agree with the server', async () => {
  const {manual} = await import('../public/manual.mjs');
  for (const key of ['cost','arc','resource','chapters','effect','ft','fates','vows','vowsText']) {
    assert.deepEqual(manual[key],F[key]);
  }
  const {tarotPrint,fatePrint,resourcePrint} = await import('../public/room.mjs');
  const keys=new Set([tarotPrint(-1),'back-resource',...[...F.suits].map(resourcePrint),'identity-0','identity-1','back-secret',...F.vows.map((_,i)=>'vow-'+i)]);
  for(const [i,cost] of F.cost.entries()){
    keys.add(tarotPrint(i));
    const hand=cost==='**'?'AX':cost;
    const action={cost,min:hand.length,max:hand.length};
    const move={cards:[...hand].map((_,i)=>i)};
    assert.equal(manual.valid(action,hand,move),true,F.arc[i]);
    if(cost&&cost!=='**')assert.equal(manual.valid(action,'XXXXX'.slice(0,hand.length),move),false);
  }
  F.fates.forEach((rows,j)=>{
    keys.add(fatePrint(j,-1));
    rows.forEach((_,i)=>keys.add(fatePrint(j,i)));
  });
  const dir = path.join(__dirname,'../public/twilight');
  assert.equal(keys.size,78);
  assert.deepEqual(fs.readdirSync(dir).sort(),[...keys].map(k=>k+'.webp').sort());
  for(const key of keys){
    const bytes=fs.readFileSync(path.join(dir,key+'.webp'));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
  }
});

test('pass confirmation names the next living seat, including wraparound',async t=>{
  const {mount}=await import('../public/ui.mjs');
  const {manual}=await import('../public/manual.mjs');
  const root={children:[{},{}],remove(){}};
  const previous=globalThis.window;
  globalThis.window={addEventListener(){},removeEventListener(){}};
  let ui;
  t.after(()=>{
    ui?.stop();
    if(previous===undefined)delete globalThis.window;
    else globalThis.window=previous;
  });
  ui=mount(root,manual,async()=>{}, {play(){assert.fail('preview should not send a move')}});
  const s=F.start(4,212399);
  s.queue=[];s.phase='pass';s.passRev=s.rev;s.pass={};s.P[1].dead=true;
  const click=id=>root.onclick({target:{closest:()=>({dataset:{do:id}})}});
  for(const [me,receiver] of [[0,'3 號 丙'],[3,'1 號 甲']]){
    ui.setView({...F.view(s,me),names:['甲','乙','丙','丁'],avatars:[]});
    click('actions');
    for(const n of [1,2]){
      click('c'+(n-1));
      const html=root.children[1].innerHTML;
      assert.ok(html.includes('傳給 '+receiver),receiver);
      assert.ok(html.includes('確認傳出 '+n+' 張'));
      assert.doesNotMatch(html,/\[object Object\]/);
    }
  }
});

test('four to eight seats only, including a private late view and stale move',()=>{
  for (let n=1;n<=20;n++) assert.equal(!E.canStart({},n),n>=4&&n<=8);
  for(const n of [4,8]){
    const ids=Array.from({length:n},(_,i)=>'seat'+i);
    const match=E.start({onlineIds:()=>ids,isBot:()=>false,broadcast(){}});
    const observer=E.view(match,'late');
    for(const key of ['bad','me','vows','notes','hand','moves'])assert.equal(key in observer,false);
    const who=ids.find(id=>E.bot(match,id));
    const {move}=E.bot(match,who);
    assert.equal(E.pick(match,'late',move).ok,false);
    assert.equal(E.pick(match,who,move).ok,true);
    assert.equal(E.pick(match,who,move).ok,false);
    E.stop(match);
  }
});

test('lobby and invite, FATE handoff, return and same-room restart', {timeout:20000},async t=>{
  const {server,io,registry}=require('../../../server.js');
  if(!registry.choices.has('fate'))return t.skip('FATE not enabled');
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const seats=[];
  t.after(()=>{for (const c of seats)c.close();return new Promise(resolve=>io.close(resolve))});
  async function until(check){
    for(let n=0;n<260;n++){if(check())return;await pause(12)}
    throw Error('State not reached: '+check)
  }
  async function seat(i,code){
    const c=connect(origin,{transports:['websocket'],reconnection:false});
    seats.push(c);
    c.on('state',s=>{c.view=s});
    c.ask=(event,data={})=>c.timeout(2400).emitWithAck(event,data);
    await once(c,'connect');
    const r=await c.ask(code?'join':'create',{name:'Fate '+i,pid:'fatetest0'+i,secret:'fatelocaltestsecret'+i,avatar:i<2?'owl':'miso',code});
    assert.ok(r.ok,r.error);return c;
  }
  const host=await seat(0);
  await until(()=>host.view);
  const code=host.view.code;
  await seat(1,code);await seat(2,code);
  assert.ok((await host.ask('select',{game:'fate'})).ok);
  assert.equal((await host.ask('start')).ok,false);
  await seat(3,code);
  assert.ok((await host.ask('start')).ok);
  await until(()=>seats.every(c=>c.view?.game?.id==='fate'));
  for(const c of seats){
    const g=c.view.game;
    assert.equal(g.ids[g.me],c.view.you);
    assert.equal(g.hand.length,4);
    assert.deepEqual(g.tarot.slice(3),[-1,-1,-1]);
    assert.deepEqual(g.fate,[-1,-1,-1]);
    assert.ok(g.P.every(p=>!('h' in p||'bad' in p||'vows' in p)));
  }
  const player=seats.find(c=>c.view.game.moves.length);
  const move=F.bot(player.view.game);
  assert.ok((await player.ask('pick',move)).ok);
  await until(()=>seats.every(c=>c.view.game.rev===1));
  assert.equal((await seats[2].ask('toRoom')).ok,false);
  assert.ok((await host.ask('toRoom')).ok);
  await until(()=>seats.every(c=>!c.view.game));
  for(let i=0;i<4;i++)assert.ok((await host.ask('addBot')).ok);
  assert.ok((await host.ask('start')).ok);
  await until(()=>seats.every(c=>c.view?.game?.P.length===8));
  assert.deepEqual(host.view.players.slice(0,2).map(p=>p.avatar),['owl','owl']);
  assert.ok((await host.ask('toRoom')).ok);
  await until(()=>seats.every(c=>!c.view.game));
});
