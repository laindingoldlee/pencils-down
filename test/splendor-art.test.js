'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const G=require('../games/splendor');
const {cards,orient}=require('../games/splendor-deck');
const SplendorRules=require('../public/games/splendor/rules');
const dir=path.join(__dirname,'../public/games/splendor');
const source=fs.readFileSync(path.join(dir,'client.js'),'utf8');
const players=['alice123','bravo123'].map(pid=>({pid,name:pid,connected:true}));

// Run the registered room and table renderers without bringing a DOM dependency into the server.
function client(localStorage) {
  const handlers={}, main={}, root={dataset:{}}, dialog={addEventListener(){}};
  const document={documentElement:root,querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>dialog};
  const api={
    esc:s=>s, isHost:()=>false, player:pid=>players.find(p=>p.pid===pid), nameOf:pid=>pid,
    keepFocus:(el,fn)=>fn(), on:(name,fn)=>{handlers[name]=fn;},render:()=>game.render(main,api.st),
    emit:()=>assert.fail('Artwork must never send an action to the room')
  };
  let game;
  const Hub={api,registerGame:(id,g)=>{game=g;}};
  vm.runInNewContext(source,{Hub,SplendorRules,document,localStorage,matchMedia:()=>({matches:true})});
  return {
    settings:()=>game.settings({players,settings:{splendor:G.defaults()}}),
    style:()=>root.dataset.splendorArt,
    board:()=>main.innerHTML,
    select:id=>handlers['sj-edition'](null,id),
    draw:g=>{
      api.st={you:players[1].pid,code:'TEST',players,game:G.view(g,players[1].pid)};
      game.render(main,api.st);
      return main.innerHTML;
    }
  };
}
test('a guest can switch editions independently, with and without browser storage',()=>{
  const store=new Map(), storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const guest=client(storage), other=client();
  assert.equal(guest.style(),'A');
  assert.equal((guest.settings().match(/data-act="sj-edition"/g)||[]).length,3);
  guest.select('C');
  assert.match(guest.settings(),/data-k="C" class="mt-choice" aria-pressed="true"/);
  assert.equal(client(storage).style(),'C');
  assert.equal(other.style(),'A');
  other.select('C');
  other.select('invalid');
  assert.equal(other.style(),'C');
  guest.select('A');
  assert.equal(other.style(),'C');
  guest.select('original');
  assert.equal(client(storage).style(),'original');
  assert.equal(other.style(),'C');
});
test('manuscript and tapestry preserve the public market, prices, prestige, bonuses and deck tiers',()=>{
  const guest=client();
  const g=G.start({onlineIds:()=>players.map(p=>p.pid),broadcast(){}},{orient:true,posts:true});
  for(const card of cards.concat(orient).flat()){
    g.market[card.level][0]=card;
    guest.select('A');
    const html=guest.draw(g);
    guest.select('C');
    assert.equal(guest.draw(g),html);
    const face=html.split('data-act="sj-card" data-k="'+card.id+'"')[1].split('</button>')[0];
    const marks=[...face.matchAll(/mt-cell mt-marks [^"]+" data-index="(\d+)"/g)].map(m=>Number(m[1]));
    const expected=[];
    if(card.points) expected.push(34+card.points);
    if(card.color!=null) expected.push(...Array(card.mult||1).fill(42+card.color));
    if(card.effect==='gold') expected.push(47,47);
    if(card.effect==='trade') assert.ok(face.includes('sj-trade sj-c'+card.discard));
    card.cost.forEach((n,i)=>{if(n) expected.push(7*i+n-1);});
    assert.deepEqual(marks,expected,'card '+card.id);
  }
  const board=guest.draw(g);
  assert.match(board,/data-act="sj-art"/);
  assert.equal((board.match(/mt-cell mt-backs/g)||[]).length,6);
  assert.equal((board.match(/mt-cell mt-places/g)||[]).length,5);
  assert.equal((board.match(/mt-cell mt-court/g)||[]).length,3);
  for(const id of ['A','C']){
    for(const key of ['preview','court','faces','backs','places','marks','seats']){
      const file=(['marks','seats'].includes(key)?'':id+'-')+key+'.webp';
      const data=fs.readFileSync(path.join(dir,'art/medieval',file));
      assert.equal(data.toString('ascii',8,12),'WEBP',file);
    }
  }
});
test('original prints and the metal header keep every card value and restore the same deal',()=>{
  const guest=client();
  const g=G.start({onlineIds:()=>players.map(p=>p.pid),broadcast(){}},{orient:true,posts:true});
  g.nobles=[{id:10,points:3,cost:[0,3,3,0,3]},{id:11,points:3,cost:[4,0,0,4,0]}];
  const before=guest.draw(g);
  guest.select('original');
  const board=guest.board();
  assert.equal((board.match(/\/art\/back-\d\.webp/g)||[]).length,6);
  assert.equal((board.match(/\/art\/place-\d+\.webp/g)||[]).length,5);
  assert.equal((board.match(/\/art\/seat-\d\.webp/g)||[]).length,2);
  assert.ok(board.includes('3 Sapphire, 3 Emerald, 3 Onyx'));
  assert.ok(board.includes('4 Diamond, 4 Ruby'));
  assert.doesNotMatch(board,/mt-cell/);
  guest.select('A');
  assert.equal(guest.board(),before);
  guest.select('original');
  for(const c of cards.concat(orient).flat()){
    g.market[c.level][0]=c;
    const face=guest.draw(g).split('data-act="sj-card" data-k="'+c.id+'"')[1].split('</button>')[0];
    const names=['diamond','sapphire','emerald','ruby','onyx','gold'];
    const badge=c.effect==='gold'?['gold','gold']:c.color==null?[]:Array(c.mult||1).fill(names[c.color]);
    assert.match(face,/sj-original/);
    assert.equal(Number(face.match(/class="sj-points">(\d+)/)?.[1]||0),c.points);
    assert.deepEqual([...face.matchAll(/\/art\/([a-z]+)\.webp/g)].map(m=>m[1]),badge);
    const costs=[0,0,0,0,0];
    for(const [,color,n] of face.matchAll(/sj-pip sj-c(\d)[^"]*">(\d+)/g)) costs[color]=Number(n);
    assert.deepEqual(costs,c.cost);
    if(c.effect==='trade') assert.ok(face.includes('sj-trade sj-c'+c.discard));
  }
});
