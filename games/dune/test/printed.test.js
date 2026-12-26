'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../engine');
const C=require('../dune-content');
const art=require('../../../tools/dune/table-3d/original/cards.json');
const inventory=require('../../../tools/dune/Dune-Imperium-Inventory.json').items;
const active=g=>g.players.find(p=>p.pid===g.turn);
const view=g=>G.view(g,g.turn);
const moves=(g,k)=>view(g).moves.filter(m=>m.kind===k);
const plot=name=>C.intrigues.find(c=>c.name===name);
const tech=name=>({...C.tech.find(t=>t.name===name)});
function move(g,k,choose=()=>true){
  const m=moves(g,k).find(choose);
  assert(m,'No '+k+' during '+g.phase+' '+JSON.stringify(moves(g,k).slice(0,5)));
  assert.deepEqual(G.pick(g,g.turn,{match:g.match,rev:g.rev,move:m.move}),{ok:true});
}
const effect=(g,key,label='')=>move(g,'effect',m=>m.key===key && m.label.includes(label));
const send=(g,space,n=1)=>move(g,'place',m=>m.space===space && m.indices.length===n);
function game(first='paul',opts={}) {
  const ctx={onlineIds:()=>['a','b','c','d'],broadcast(){},isHost:()=>false};
  const g=G.start(ctx,{draft:'reverse',ix:true,imm:true,...opts});
  const roster=[first,...['paul','ilban','beast','earl'].filter(x=>x!==first)].slice(0,4);
  for(const id of roster.reverse())move(g,'leader',m=>m.leader===id);
  return g;
}
function combat(g,conflict,units){
  g.phase='combat';g.passes=0;g.conflict=C.conflicts.find(c=>c.name===conflict);
  g.combatants=g.players.slice(0,units.length).map((p,i)=>{p.troops=units[i];return p.pid;});
  g.turn=g.combatants[0];
}
test('244 independent rules match the exact front IDs, box, pile, copies and tier',()=>{
  assert.equal(C.definitions.size,244);
  assert.deepEqual([...C.definitions.keys()].sort(),Object.keys(art).sort());
  for(const [id,d] of C.definitions){
    const a=art[id];
    assert.deepEqual([d.printId,d.name,d.deck,d.set,d.copies,d.tier],[id,a.title,a.deck,a.box,a.copies,a.tier],id);
    if(d.deck==='intrigue')assert(Object.keys(d.windows).length);
    if(d.deck==='conflict')assert.equal(d.rewards.length,3);
    if(d.icons)assert.equal(C.cards[d.id],d);
  }
  assert.equal(new Set(C.conflicts.filter(c=>c.name==='Skirmish').map(c=>c.rewards.join('|'))).size,6);
});
test('every eligible printed copy appears in its exact pile in all four setups',()=>{
  for(const ix of [false,true])for(const imm of [false,true]){
    const g=game('paul',{ix,imm});
    const piles={imperium:[...g.deck,...g.market].map(id=>C.cards[id]),intrigue:g.plots,
      tech:g.stacks.flat(),leader:g.roster,tleilax:[...g.samples,...g.row].map(id=>C.cards[id])};
    for(const [deck,pile] of Object.entries(piles)){
      const expected=inventory.filter(x=>x.deck===deck && (x.set==='base'||(x.set==='ix'?ix:imm)));
      assert.deepEqual(pile.map(x=>x.printId).sort(),expected.flatMap(x=>Array(x.copies).fill(x.id)).sort());
    }
    assert(!piles.imperium.some(c=>['corrino','tanks','forces'].includes(c.id)));
    assert.equal(g.reserve.forces,undefined);
  }
});
test('Corrino Genes and From the Tanks cost specimens, refill their row and reveal for one each',()=>{
  const g=game(),p=active(g);p.hand=['corrino','tanks'];g.row=['corrino','tanks'];p.specimen=1;
  const samples=g.samples.length;
  move(g,'reveal');assert.equal(p.persuasion,2);assert.equal(p.specimen,1);
  assert(!moves(g,'buy').some(m=>m.id==='tanks'));
  move(g,'buy',m=>m.id==='corrino');
  assert.deepEqual([p.solari,p.persuasion,p.specimen,p.beetle],[2,2,0,0]);
  p.specimen=2;p.x=4;
  move(g,'buy',m=>m.i===1 && m.source==='row' && m.top);
  assert.equal(p.deck.at(-1),'tanks');assert.equal(p.specimen,0);
  assert.equal(g.samples.length,samples-2);assert.equal(g.row.length,2);
});
test('printed access and Ghola + Corrino Genes example from Immortality',()=>{
  const g=game(),p=active(g);p.hand=['corrino','tanks','ghola'];p.solari=8;
  const single=i=>moves(g,'place').filter(m=>m.indices.length===1 && m.indices[0]===i);
  assert.deepEqual(single(0).map(m=>m.space),['Wealth']);
  assert(single(1).length && single(1).every(m=>g.spaces.find(s=>s.name===m.space).group===4));
  assert(!single(2).length);
  send(g,'Wealth',2);
  assert.deepEqual([p.inf[0],p.beetle,p.solari,p.intrigue.length],[1,2,10,1]);
});
test('From the Tanks + Unnatural Reflexes recruits for combat and draws only after DNA I',()=>{
  for(const x of [0,3,4,8]){
    const g=game(),p=active(g);p.hand=['tanks','reflex'];p.x=x;
    send(g,'Imperial Basin',2);
    assert.equal(p.hand.length,x>=4?2:0);
    assert.equal(p.garrison,5);
    assert.equal(Math.max(...moves(g,'deploy').map(m=>m.troops)),4);
  }
});
test('Ghola and Power Play each trash themselves but only double one faction advance',()=>{
  const g=game(),p=active(g);p.hand=['power','ghola'];send(g,'Wealth',2);
  assert.equal(p.inf[0],2);assert.deepEqual(p.played,[]);assert.deepEqual(g.removed.sort(),['ghola','power']);
});
test('Chairdog returns the partner before reveal, including its Fremen affiliation',()=>{
  const g=game(),p=active(g);p.hand=['chairdog','liaison','fedaykin'];p.solari=2;
  send(g,'Mentat',2);p.hand=['fedaykin'];g.phase='agent';move(g,'reveal');
  assert.deepEqual(p.reveal,['fedaykin','liaison']);assert.equal(p.sword,3);assert.equal(p.persuasion,3);
});
test('discarding and then trashing Esmar Tuek triggers Unload twice',()=>{
  const g=game(),p=active(g);p.hand=['admin','esmar'];send(g,'Imperial Basin');
  effect(g,'admin','Esmar');effect(g,'trash','Esmar');assert.equal(p.spice,5);assert.equal(p.solari,4);
});
test('Slig Farmer counts partner icons and can spend the proceeds on Tleilaxu',()=>{
  const g=game(),p=active(g);p.hand=['farmer','fold'];send(g,'Imperial Basin',2);
  assert.equal(p.solari,7);effect(g,'farmerTrade');assert.equal(p.solari,2);assert.equal(p.beetle,1);
  assert.equal(g.reserve.fold,7);
});
test('Leto can only spend spice to advance where an opponent is ahead',()=>{
  const g=game('leto'),p=active(g);p.hand=['ring'];g.players[1].inf[2]=1;
  send(g,'Imperial Basin');const opts=moves(g,'effect').filter(m=>m.key==='politics' && m.label!=='Skip');
  assert.equal(opts.length,1);effect(g,'politics','Bene');assert.equal(p.inf[2],1);assert.equal(p.spice,0);
});
test('Earl gains influence from Council and spice from the signet',()=>{
  const g=game('earl'),p=active(g);p.solari=5;p.hand=['ring'];send(g,'High Council');
  assert.equal(p.spice,1);effect(g,'influence','Guild');assert.equal(p.inf[1],1);
});
test('Helena replaces the market slot and can only buy the held card at reveal',()=>{
  const g=game('helena'),p=active(g);g.market[0]='jessica';p.hand=['ring','argument','argument','argument'];
  g.occupied.Carthag=[g.players[1].pid];send(g,'Carthag');effect(g,'manipulate','Jessica');
  assert.equal(g.market.length,5);assert.equal(p.held[0],'jessica');assert.equal(moves(g,'buy').length,0);
  g.phase='agent';move(g,'reveal');move(g,'buy',m=>m.source==='held');effect(g,'influence','Emperor');
  assert.equal(p.persuasion,0);assert.equal(p.inf[0],1);assert.equal(p.held.length,0);
});
test('Yuna starts dry, gets her income bonus and pays for Final Delivery',()=>{
  const g=game('yuna'),p=active(g);assert.equal(p.water,0);p.solari=5;p.hand=['ring'];send(g,'Smuggling');
  assert.equal(p.solari,7);effect(g,'delivery');effect(g,'influence','Fremen');
  assert.deepEqual([p.solari,p.spice,p.garrison,p.inf[3]],[0,1,4,1]);
});
test('Hundro chooses privately between the top two and restores the other',()=>{
  const g=game('hundro'),p=active(g),pair=g.queue[0].pair;
  assert.equal(g.phase,'intel');assert.equal(pair.length,2);
  for(const pid of ['watcher',g.players[1].pid]){
    const v=G.view(g,pid);assert.deepEqual(v.queue,[]);assert.deepEqual(v.moves,[]);
    assert(!v.players[0].intrigue);assert(!v.plots);
  }
  effect(g,'inspectPlot');assert.equal(p.intrigue[0],pair[0]);assert.equal(g.plots.at(-1),pair[1]);
  assert(!g.log.some(x=>x.text.startsWith('Keep ')));
});
test('Ilesa sets aside privately and earns her reward only on turn two',()=>{
  const g=game('ilesa'),p=active(g);p.hand=['dagger','diplomacy','argument','argument','ring'];
  move(g,'aside',m=>m.i===0);assert(!G.view(g,'guest').players[0].aside);
  send(g,'Wealth');move(g,'deploy');
  for(let i=0;i<3;i++){move(g,'reveal');move(g,'done');}
  assert.equal(g.turn,p.pid);assert.equal(p.hand[p.ilesaIndex],'dagger');
  move(g,'place',m=>m.space==='Mentat' && m.indices[0]===p.ilesaIndex);assert.equal(p.spice,1);
});
test('Tessia collects a Snooper at two and can move influence only to remaining tracks',()=>{
  const g=game('tessia'),p=active(g);p.inf[0]=1;p.hand=['diplomacy','dagger','ring'];send(g,'Wealth');
  assert.deepEqual(p.snoopers,[1,2,3]);effect(g,'snoopDiscard','Dagger');assert.equal(p.spice,1);
  g.phase='agent';send(g,'Imperial Basin');effect(g,'duplicity','Guild');
  assert.deepEqual(p.inf,[1,1,0,0]);assert.equal(view(g).players[0].points,1);
});
test('Armand recruits for free and can trash only in-play cards during Coordination',()=>{
  const g=game('armand'),p=active(g);p.hand=['ring','argument'];p.discard=['dune'];g.market[0]='doctor';
  g.occupied.Carthag=[p.pid];send(g,'Imperial Basin');effect(g,'conscript','Yueh');assert(p.discard.includes('doctor'));
  g.phase='agent';move(g,'reveal');assert(!moves(g,'effect').some(m=>m.label.includes('discard')));
  effect(g,'trashPlay','Ring');assert(!p.played.length);
});
test('separate opponents respond in order to Test of Humanity and resume the acting seat',()=>{
  const g=game(),[a,b,c,d]=g.players;a.hand=['humanity'];b.hand=['esmar'];c.hand=[];c.troops=1;d.hand=['dagger'];
  send(g,'Carthag');assert.equal(g.turn,b.pid);assert.equal(G.view(g,a.pid).moves.length,0);
  effect(g,'humanityChoice','Discard');assert.equal(b.solari,2);assert.equal(g.turn,c.pid);
  effect(g,'humanityChoice','Lose');assert.equal(c.troops,0);effect(g,'humanityChoice','Discard');
  assert.equal(g.turn,a.pid);assert.equal(g.phase,'resolve');assert(moves(g,'deploy').length);
});
test('combat effects use DNA thresholds and do not leak into the win window',()=>{
  for(const [x,swords] of [[0,2],[4,4],[8,6]]){
    const g=game(),p=active(g);p.x=x;p.intrigue=[plot('Vicious Talents'),plot('Demand Respect')];
    combat(g,'Siege of Carthag',[2,1]);assert.equal(moves(g,'plot').length,1);
    move(g,'plot');assert.equal(p.sword,swords);move(g,'pass');move(g,'pass');
    assert.equal(g.phase,'win');assert.equal(g.turn,p.pid);assert.equal(moves(g,'plot')[0].label,'Demand Respect');
    move(g,'plot');effect(g,'demand','one');effect(g,'influence','Guild');assert.equal(p.inf[1],1);
  }
});
test('Battle for Arrakeen ranks three seats and gives the middle seat the choice',()=>{
  const g=game(),[a,b,c]=g.players,before=c.solari;combat(g,'Battle for Arrakeen',[3,2,1]);
  for(let i=0;i<3;i++)move(g,'pass');
  assert.equal(a.vp,3);assert.equal(g.control.Arrakeen,a.pid);assert.equal(g.turn,b.pid);
  assert.equal(moves(g,'effect').length,3);effect(g,'arrakeenChoice','spice:2 + solari:3');
  assert.equal(b.spice,2);assert.equal(b.solari,3);assert.equal(c.solari,before+2);assert.equal(c.intrigue.length,1);
  assert.equal(g.round,2);
});
test('Restricted Ordnance, Charisma and Disposal Facility trigger at reveal',()=>{
  const g=game(),p=active(g);p.council=true;p.hand=['argument'];p.tech=[tech('Restricted Ordnance'),tech('Disposal Facility')];
  p.intrigue=[plot('Charisma')];move(g,'plot');assert.equal(p.persuasion,0);assert.equal(moves(g,'activate').length,0);
  move(g,'reveal');assert.equal(p.sword,4);assert.equal(p.persuasion,6);
  move(g,'activate');effect(g,'trashPlay','Argument');assert(!p.reveal.length);assert.equal(moves(g,'activate').length,0);
});
test('Usurp borrows a market card without ownership and fires its Unload at the end',()=>{
  const g=game(),p=active(g);p.hand=['usurp'];g.market[0]='delegate';
  move(g,'place',m=>m.space==='Imperial Basin' && m.detail.includes('Delegate'));
  assert.deepEqual(p.played,['usurp']);assert.equal(p.solari,0);move(g,'deploy');
  assert.equal(p.solari,3);assert(g.removed.includes('delegate'));assert.equal(g.market.length,5);
});
test('a graft can advance research before checking Unnatural Reflexes',()=>{
  for(const first of [true,false]){
    const g=game(),p=active(g);p.x=3;p.y=0;p.hand=['experiment','reflex'];
    send(g,'Imperial Basin',2);
    if(first)effect(g,'reflex');
    effect(g,'research');
    assert.equal(p.x,4);assert.equal(p.hand.length,first?0:2);
  }
});
test('an intrigue with two windows has one physical copy and one payment',()=>{
  const g=game(),p=active(g);p.intrigue=[plot('War Chest')];p.solari=1;
  combat(g,'Desert Power',[1,1]);assert(!moves(g,'plot').length);
  p.solari=2;move(g,'plot');assert.equal(p.sword,4);assert.equal(p.solari,0);
  assert.equal(p.intrigue.length,0);assert.equal(g.spent.length,1);
  const h=game(),q=active(h);h.phase='end';q.intrigue=[plot('War Chest')];q.solari=10;
  move(h,'plot');assert.equal(q.solari,10);assert.equal(q.vp,2);
});
test('Control the Spice and Spice Smugglers charge the printed costs',()=>{
  const g=game(),p=active(g);p.hand=['control','assassination'];send(g,'Imperial Basin');
  effect(g,'spiceForTrashTroop');effect(g,'trash','Assassination');
  assert.deepEqual([p.spice,p.garrison,p.solari],[0,4,4]);
  const h=game(),q=active(h);
  q.hand=['smuggler'];q.spice=2;send(h,'Carthag');effect(h,'smuggle');
  assert.deepEqual([q.inf[1],q.solari,q.spice,q.vp],[1,3,0,1]);
});
test('Chaumurky grants two intrigues and Restricted Ordnance no longer buffs dreadnought strength',()=>{
  const g=game(),p=active(g);p.hand=['dagger'];p.spice=3;
  g.stacks[0][0]=tech('Chaumurky');send(g,'Tech Negotiation');
  move(g,'effect',m=>m.tile===0);
  assert.equal(p.intrigue.length,2);assert.equal(p.spice,0);
  p.tech.push(tech('Restricted Ordnance'));p.dreads=1;
  assert.equal(view(g).players[0].strength,3);
});
test('The Voice overrides infiltration and Kwisatz Haderach until the speaker returns',()=>{
  const g=game(),[a,b]=g.players;a.hand=['voice'];b.hand=['delegate','kwisatz'];
  send(g,'Imperial Basin');effect(g,'silence','Smuggling');move(g,'deploy');
  assert.equal(g.turn,b.pid);assert(!moves(g,'place').some(m=>m.space==='Smuggling'));
  for(let i=0;i<3;i++){move(g,'reveal');move(g,'done');}
  assert.equal(g.turn,a.pid);assert.deepEqual(g.voices,[]);
});
test('an already revealed opponent still answers Test of Humanity when troops are deployed',()=>{
  const g=game(),[a,b]=g.players;a.hand=['humanity'];b.hand=[];b.revealed=true;b.troops=1;
  send(g,'Carthag');assert.equal(g.turn,b.pid);effect(g,'humanityChoice','Lose');assert.equal(b.troops,0);
});
test('Harvest Cells permits one Tleilaxu purchase including Reclaimed Forces',()=>{
  const g=game(),[a,b]=g.players;b.intrigue=[plot('Harvest Cells')];b.specimen=1;
  combat(g,'Battle for Carthag',[4,3]);move(g,'pass');move(g,'pass');
  assert.equal(g.phase,'loss');assert.equal(g.turn,b.pid);assert.equal(a.vp,3);
  assert.equal(b.spice,3);assert.equal(b.intrigue.length,2);
  move(g,'plot',m=>m.label==='Harvest Cells');assert.equal(b.specimen,3);
  const row=g.row.slice();move(g,'forces',m=>m.label.includes('Advance'));
  assert.equal(b.beetle,1);assert.deepEqual(g.row,row);assert(!moves(g,'forces').length);
});
test('printed cards can reach their Agent and Reveal effect handlers without unknown actions',()=>{
  const report=[];
  for(const c of Object.values(C.cards)) {
    if(c.permanent)continue;
    const g=game(),p=active(g);p.hand=[c.id,'liaison'];p.x=8;p.inf=[4,4,4,4];
    g.alliances.fill(p.pid);p.troops=1;p.solari=p.spice=p.water=10;
    move(g,'reveal');assert(moves(g,'done').length || moves(g,'effect').length,c.name);
    if(!c.agent && !c.icons.length)continue;
    const h=game(),q=active(h);
    q.hand=[c.id,'ghola','diplomacy','argument','esmar'];q.played=['initiate'];
    q.x=8;q.troops=1;q.inf=[4,4,4,4];q.solari=q.spice=q.water=10;
    h.alliances.fill(q.pid);
    const m=moves(h,'place').find(o=>o.indices.includes(0) && (c.graft?o.indices.includes(2):o.indices.length===1))
      || moves(h,'place').find(o=>o.indices.includes(0));
    if(!m){report.push(c.name);continue;}
    move(h,'place',o=>o.move===m.move);assert(view(h).moves.length,c.name);
  }
  assert.deepEqual(report,[]);
});

test('Usurp trashes the market copy even when the same design is already in play',()=>{
  const g=game(),p=active(g);p.hand=['usurp'];g.market[0]='delegate';
  p.played.push('delegate');
  move(g,'place',m=>m.space==='Imperial Basin' && m.detail.includes('Delegate'));
  assert.equal(p.borrowed,'delegate');
  move(g,'deploy');
  assert.deepEqual(p.played,['delegate','usurp']);assert.equal(p.borrowed,undefined);
  assert.equal(g.removed.filter(id=>id==='delegate').length,1);
  assert.equal(p.solari,3);
});
test('Chairdog never substitutes a matching earlier card if its grafted partner is trashed',()=>{
  for(const trashPartner of [true,false]){
    const g=game(),p=active(g);
    p.hand=['chairdog','liaison'];p.played.push('liaison');p.solari=2;
    send(g,'Mentat',2);
    g.queue.push({token:'trash'});
    const target=moves(g,'effect').find(m=>m.label.includes('Liaison')&&m.label.includes('played')&&m.label.includes('Chairdog')===trashPartner);
    assert(target);move(g,'effect',m=>m.move===target.move);
    p.hand=[];g.phase='agent';move(g,'reveal');
    assert.equal(p.reveal.includes('liaison'),!trashPartner);
    assert.equal(p.played.includes('liaison'),trashPartner);
    assert(!Object.hasOwn(G.publicView(g).players[0],'playRefs'));
  }
});

