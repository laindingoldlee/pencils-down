'use strict';
const { randomInt, randomUUID } = require('node:crypto');
const C = require('./dune-content');
const { groups, leaders, cards, flags, research } = C;
const defaults = () => ({ix:true,imm:true,variant:'standard',draft:'dice',style:'balanced',difficulty:'normal'});
function cleanSettings(patch={},old=defaults()) {
  const settings = {...old};
  for (const k of ['ix','imm']) if (typeof patch[k]==='boolean') settings[k]=patch[k];
  for (const [k,values] of Object.entries({
    variant:['standard','epic','eleven'],draft:['dice','reverse','random'],
    style:['balanced','combat','economic'],difficulty:['easy','normal','hard']
  })) if (values.includes(patch[k])) settings[k]=patch[k];
  if ((!settings.ix && settings.variant==='epic') || (!settings.imm && settings.variant==='eleven')) settings.variant='standard';
  return settings;
}
const canStart=(_,n)=>n<2 || n>4?'Choose 2–4 seats, including practice bots.':null;
function shuffle(xs) {
  const a=xs.slice();
  for (let i=a.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const fill=(pool,size)=>Array.from({length:size},(_,i)=>pool[i%pool.length]);
const active=g=>g.players.find(p=>p.pid===g.turn);
const byId=(g,id)=>g.players.find(p=>p.pid===id) || (id==='hagal'?g.hagal:null);
const everyone=g=>g.hagal?[...g.players,g.hagal]:g.players;
const has=(p,name)=>p.tech.some(t=>t.name===name);
const hero=p=>leaders.find(l=>l.id===p.leader);
const supply=p=>12-p.garrison-p.troops-p.specimen-p.negotiators;
const deployed=p=>p.troops+p.dreads;
const strength=p=>deployed(p)?2*p.troops+(p.leader==='rhombur'?4:3)*p.dreads+
  (has(p,'Restricted Ordnance')?p.dreads:0)+p.sword:0;
const score=(g,p)=>p.rival?0:p.vp+p.inf.filter(x=>x>=2).length+g.alliances.filter(x=>x===p.pid).length;
function log(g,text,p=null) {
  g.log.unshift({round:g.round,pid:p?.pid,text});
  g.log.length=Math.min(g.log.length,100);
}
function player(pid,color) {
  return {pid,color,seat:null,leader:null,roll:[],vp:0,solari:0,water:1,spice:0,inf:[0,0,0,0],
    garrison:0,troops:0,dreads:0,hangar:0,negotiators:0,freighter:0,tech:[],
    x:0,y:0,beetle:0,specimen:0,atomics:false,agents:0,master:false,council:false,
    sword:0,persuasion:0,spoken:false,revealed:false,deck:[],discard:[],hand:[],played:[],intrigue:[]};
}
// Ties only reroll within the tied group. Compare successive dice lexicographically.
function rollOrder(players) {
  if (players.length<2) return players;
  const buckets=Array.from({length:6},()=>[]);
  for(const p of players) {
    const die=randomInt(1,7);
    p.roll.push(die);
    buckets[die-1].push(p);
  }
  return buckets.reverse().flatMap(rollOrder);
}
function start(ctx,options=defaults()) {
  const opts=cleanSettings(options),players=ctx.onlineIds().map(player);
  if(canStart(opts,players.length)) throw new RangeError('Invalid player count');
  const roster=leaders.filter(l=>opts.ix || !l.ix);
  const order=opts.draft==='dice'?rollOrder(players):shuffle(players);
  const g={ctx,opts,players,roster,id:'dune',match:randomUUID(),rev:0,phase:'draft',
    draftOrder:order.map(p=>p.pid),round:0,log:[],step:0,turn:order[0].pid,
    spaces:C.board(opts),occupied:{},alliances:Array(4).fill(null),bonus:{},control:{},blockade:{},
    queue:[],reserve:{flow:10,liaison:8,fold:6},first:0,
    goal:opts.variant==='epic'?12:opts.variant==='eleven' && players.length<4?11:10};
  if(opts.draft!=='dice') {
    const randomLeaders=shuffle(roster);
    order.forEach((p,i)=>{p.seat=i+1;if(opts.draft==='random')p.leader=randomLeaders[i].id;});
    g.step=players.length;
    g.turn=order.at(-1).pid;
    if(opts.draft==='random') setup(g);
  }
  return g;
}
function draftOptions(g,p,add) {
  const n=g.players.length;
  function choose(key,value,label) {
    p[key]=value;
    log(g,'chose '+label,p);
    if(++g.step===2*n) return setup(g);
    g.turn=g.draftOrder[g.step<n?g.step:2*n-1-g.step];
  }
  if(!p.seat) for(let i=1;i<=n;i++) if(!g.players.some(q=>q.seat===i))
    add('seat','Seat '+i,()=>choose('seat',i,'seat '+i),{seat:i},6-i);
  if(!p.leader) for(const l of g.roster) if(!g.players.some(q=>q.leader===l.id))
    add('leader',l.name,()=>choose('leader',l.id,l.name),{leader:l.id},4);
}
function setup(g) {
  g.players.sort((a,b)=>a.seat-b.seat);
  const {ix,imm,variant}=g.opts,epic=variant==='epic';
  const tier=(k,n)=>shuffle(C.conflicts.filter(c=>c.tier===k && (!c.ix || ix))).slice(0,n);
  g.conflicts=[...tier(1,epic?0:1),...tier(2,5),...tier(3,epic?5:4)];
  g.deck=shuffle([...fill(C.basePool,67),...ix?fill(C.ixPool,35):[],...imm?fill(C.immPool,30):[]]);
  g.market=g.deck.splice(0,5);
  g.samples=imm?shuffle(fill(C.tleilaxPool,18)):[];
  g.row=g.samples.splice(0,2);
  g.prize=imm?2:0;
  const tiles=shuffle(C.tech);
  g.stacks=ix?[0,6,12].map(i=>tiles.slice(i,i+6)):[];
  const plots=(set,n)=>fill(C.intrigues.filter(i=>i.set===set),n);
  g.plots=shuffle([...plots('base',40),...ix?plots('ix',17):[],...imm?plots('imm',15):[]]);
  g.spent=[];
  for(const p of g.players) {
    const desert=imm?'experiment':'dune';
    p.deck=shuffle(['argument','argument','dagger','dagger','diplomacy',desert,epic&&!imm?'control':desert,'recon','seek','ring']);
    if(epic && imm)p.discard.push('control');
    p.garrison=epic?5:3;
    p.vp=Number(g.players.length===4 && variant!=='eleven');
    p.atomics=imm;
    if(epic)intrigue(g,p);
    if(p.leader==='beast')p.solari=p.spice=1;
  }
  if(g.players.length===2) {
    g.hagal={...player('hagal',4),rival:true,water:0};
    g.rivalDeck=[];
  }
  const hundro=g.players.find(p=>p.leader==='hundro');
  if(hundro)intrigue(g,hundro);
  const baron=g.players.find(p=>p.leader==='baron');
  if(baron){g.phase='secret';g.turn=baron.pid;}
  else beginRound(g);
}
function draw(p,n=1) {
  for(let i=0;i<n;i++) {
    if(!p.deck.length){p.deck=shuffle(p.discard);p.discard=[];}
    if(!p.deck.length)break;
    p.hand.push(p.deck.pop());
  }
}
function intrigue(g,p,n=1) {
  for(let i=0;i<n;i++) {
    if(!g.plots.length){g.plots=shuffle(g.spent);g.spent=[];}
    if(g.plots.length)p.intrigue.push(g.plots.pop());
  }
}
function beginRound(g) {
  g.round++;
  g.conflict=g.conflicts.shift();
  g.occupied={};g.phase='agent';g.mentat=true;
  g.turn=g.players[g.first].pid;
  for(const p of everyone(g)) {
    p.agents=p.rival?3:2+Number(p.master);
    p.sword=p.persuasion=0;
    p.revealed=p.spoken=p.ilesaUsed=false;
    p.returnIds=[];
    for(const t of p.tech)t.used=false;
    if(!p.rival)draw(p,5);
  }
  log(g,g.conflict.name+' · Conflict '+['','I','II','III'][g.conflict.tier]);
  const def=controller(g,g.conflict.flag);
  if(def && supply(def)) {
    if(def.rival)def.troops++;
    else {g.phase='defense';g.turn=def.pid;}
  }
}
function controller(g,name) {
  return byId(g,g.blockade[name]?.pid || g.control[name]);
}
function money(g,p,n) {
  p.solari+=n+Number(p.pid===g.turn && p.leader==='yuna' && ['agent','resolve','buy'].includes(g.phase));
}
function influence(g,p,i) {
  if(p.inf[i]>=6)return;
  p.inf[i]++;
  if(p.inf[i]===4 && !p.rival) {
    if(i===0)recruit(g,p,2);
    if(i===1)money(g,p,3);
    if(i===2)intrigue(g,p);
    if(i===3)p.water++;
  }
  const owner=byId(g,g.alliances[i]);
  if(p.inf[i]>=4 && (!owner || owner.inf[i]<p.inf[i])) {
    g.alliances[i]=p.pid;
    log(g,'formed an alliance with '+groups[i],p);
    if(p.leader==='tessia' && !p.snoop){p.snoop=true;intrigue(g,p);}
  }
}
function recruit(g,p,n) {
  const added=Math.min(supply(p),n);
  p.garrison+=added;
  if(g.deployment && g.turn===p.pid)g.deployment.fresh+=added;
}
function countShips(g,p) {
  return p.hangar+p.dreads+Object.values(g.blockade).filter(t=>t.pid===p.pid).length;
}
function commission(g,p) {
  if(countShips(g,p)>=2)return;
  p.hangar++;
  if(g.deployment && g.turn===p.pid)g.deployment.newShip++;
}
function beetle(g,p) {
  if(p.beetle>=7)return;
  p.beetle++;
  if([2,6].includes(p.beetle))intrigue(g,p);
  if(p.beetle===4){p.spice+=g.prize;g.prize=0;}
  if([4,7].includes(p.beetle))p.vp++;
}
const tokens=s=>s?s.split(' '):[];
const parse=s=>{const [key,n='1']=s.split(':');return [key,+n];};
function queue(g,s,meta={}) {
  for(const token of tokens(s))g.queue.push({token,...meta});
}
function trashCard(g,p,zone,i,discard=false) {
  const [id]=p[zone].splice(i,1);
  if(discard)p.discard.push(id);
  else if(Object.hasOwn(g.reserve,id))g.reserve[id]++;
  if(cards[id].unload)queue(g,cards[id].reveal);
  log(g,(discard?'discarded ':'trashed ')+cards[id].name,p);
}
// Resolve effects without choices immediately. Keep each remaining choice
// separate so a player can order shipping rewards and combine card effects.
function automatic(g,p) {
  for(let i=0;i<g.queue.length;) {
    const e=g.queue[i],[key,n]=parse(e.token);
    switch(key) {
      case 'solari':money(g,p,n);break;
      case 'spice':case 'water':case 'vp':case 'persuasion':case 'sword':p[key]+=n;break;
      case 'troop':recruit(g,p,n);break;
      case 'draw':draw(p,n);break;
      case 'intrigue':intrigue(g,p,n);break;
      case 'specimen':p.specimen+=Math.min(n,supply(p));break;
      case 'negotiator':p.negotiators+=Math.min(n,supply(p));break;
      case 'beetle':beetle(g,p);break;
      case 'research':if(p.x<8){i++;continue;}draw(p);break;
      case 'harvest':
        p.spice+=n+(g.bonus[e.space]||0);
        g.bonus[e.space]=0;
        if(p.leader==='ariana'){p.spice--;draw(p);}
        break;
      case 'steal':
        for(const q of g.players)if(q!==p && q.intrigue.length>=4)
          p.intrigue.push(...q.intrigue.splice(randomInt(q.intrigue.length),1));
        break;
      case 'fold':if(g.reserve.fold){g.reserve.fold--;p.discard.push('fold');}break;
      case 'master':p.master=true;p.agents++;break;
      case 'council':p.council=true;if(p.leader==='earl')p.spice+=3;break;
      case 'mentat':if(g.mentat){p.agents++;g.mentat=false;}break;
      case 'speech':p.spoken=true;break;
      case 'muster':recruit(g,p,g.alliances.includes(p.pid)?2:1);break;
      case 'ifGrafted':if(e.mate)beetle(g,p);break;
      case 'reflex':draw(p,p.x>=4?2:1);break;
      case 'returnMate':p.returnIds.push(e.mate);break;
      case 'consume':{
        const j=p.played.lastIndexOf(e.source);
        if(j>=0)trashCard(g,p,'played',j);
        break;
      }
      case 'double':break; // Applied at placement, capped even for a copied Agent box.
      case 'talents':p.sword+=2+2*Number(p.x>=4)+2*Number(p.x===8);break;
      case 'wealthVP':if(p.spice>=3)p.vp++;break;
      case 'bribe':p.solari-=2;queue(g,'influence');break;
      default:i++;continue;
    }
    g.queue.splice(i,1);
  }
}
function price(p,s) {
  const [resource,n]=parse(s.cost);
  return s.cost?[resource,n-Number(p.leader==='leto' && s.group===4 && resource==='solari')]:['',0];
}
function accessible(g,p,s,ids) {
  if(!ids.some(id=>cards[id].icons.includes(s.group)))return false;
  const occupants=g.occupied[s.name]||[];
  if(occupants.includes(p.pid))return false;
  if(occupants.length && !(p.leader==='helena' && [4,5].includes(s.group)) &&
    !ids.some(id=>cards[id].infiltrate?.includes(s.group)))return false;
  const [resource,n]=price(p,s);
  if(resource && p[resource]<n)return false;
  switch(s.name) {
    case 'Sietch Tabr':return p.inf[3]>=2;
    case 'Interstellar Shipping':return p.inf[1]>=2;
    case 'High Council':return !p.council;
    case 'Swordmaster':return !p.master;
    default:return true;
  }
}
function place(g,p,s,indices) {
  const ids=indices.map(i=>p.hand[i]);
  for(const i of indices.slice().reverse())p.hand.splice(i,1);
  p.played.push(...ids);
  p.agents--;
  g.phase='resolve';g.lastSpace=s.name;
  g.deployment=s.combat?{fresh:0,newShip:0}:null;
  (g.occupied[s.name]??=[]).push(p.pid);
  const [resource,n]=price(p,s);
  if(resource)p[resource]-=n;
  if(resource==='solari' && p.leader==='ilban')draw(p);
  if(s.group<4) {
    influence(g,p,s.group);
    if(ids.includes('power'))influence(g,p,s.group);
  }
  if(p.leader==='ilesa' && !p.ilesaUsed && ids.some(id=>cards[id].icons.length===1)) {
    p.ilesaUsed=true;p.spice++;
  }
  controlBonus(g,s.name);
  queue(g,s.effect,{space:s.name});
  ids.forEach((id,i)=>{
    const mate=ids[1-i];
    let effect=cards[id].agent;
    if(effect==='copy')effect=cards[mate].agent;
    if(effect==='ring')effect=hero(p).ring;
    if(effect!=='copy')queue(g,effect,{source:id,mate});
  });
  log(g,'sent '+ids.map(k=>cards[k].name).join(' + ')+' to '+s.name,p);
}
function controlBonus(g,space) {
  const q=controller(g,space);
  if(q && !q.rival) {
    if(space==='Imperial Basin')q.spice++;
    else money(g,q,1);
  }
}
function agentOptions(g,p,add) {
  if(p.agents>0) {
    const play=indices=>{
      const ids=indices.map(i=>p.hand[i]);
      for(const s of g.spaces)if(accessible(g,p,s,ids)) {
        let weight=s.group<4?8+(p.inf[s.group]%2===1?4:0)-p.inf[s.group]:4;
        if(s.name==='Swordmaster')weight=22-g.round;
        if(s.name==='High Council')weight=15-g.round/2;
        if(s.name==='Interstellar Shipping')weight=13;
        if(s.name==='Dreadnought' && !countShips(g,p))weight=11;
        if(s.name==='Smuggling')weight+=3;
        if(s.name==='Mentat')weight+=4;
        if(s.name==='Sell Melange' && p.spice>=3)weight+=5;
        if(s.combat && (p.garrison+p.hangar || s.effect.includes('troop')))
          weight+=g.opts.style==='combat'?6:2;
        if(s.group===6)weight+=(g.bonus[s.name]||0)+(g.opts.style==='economic'?4:1);
        if(ids.includes('power') && s.group<4)weight+=4;
        if(ids.includes('dagger') || ids.includes('seek'))weight+=1;
        if(ids.length===2)weight+=1;
        add('place',s.name,()=>place(g,p,s,indices),{indices,space:s.name},weight);
      }
    };
    p.hand.forEach((id,i)=>{
      if(!cards[id].graft)play([i]);
      for(let j=i+1;j<p.hand.length;j++)
        if(cards[id].graft || cards[p.hand[j]].graft)play([i,j]);
    });
  }
  add('reveal','Reveal hand',()=>{
    g.phase='buy';
    for(const id of p.returnIds) {
      const j=p.played.indexOf(id);
      if(j>=0)p.hand.push(...p.played.splice(j,1));
    }
    p.persuasion+=Number(p.spoken)+2*Number(p.council);
    if(p.leader==='armand' && g.spaces.filter(s=>s.group>=4 && g.occupied[s.name]?.includes(p.pid)).length>=2)p.persuasion++;
    p.reveal=p.hand.splice(0);
    for(const id of p.reveal)queue(g,cards[id].reveal);
    log(g,'revealed '+(p.reveal.map(id=>cards[id].name).join(', ')||'an empty hand'),p);
  },{},p.persuasion+p.hand.filter(x=>x==='argument').length*2>=9?12:0);
}
function purchaseOptions(g,p,add) {
  function offer(id,source,i) {
    const card=cards[id],tle=source==='row',resource=tle?'specimen':'persuasion';
    if(p[resource]<card.cost)return;
    const canTop=has(p,'Spaceport') || (tle && p.x>=4);
    for(const top of canTop?[true,false]:[false]) {
      add('buy',card.name+(top?' · top of deck':canTop?' · discard':''),()=>{
        p[resource]-=card.cost;
        if(source==='reserve')g.reserve[id]--;
        else {
          const deck=tle?g.samples:g.deck;
          if(deck.length)g[source][i]=deck.shift();
          else g[source].splice(i,1);
        }
        (top?p.deck:p.discard).push(id);
        queue(g,card.acquire);
        log(g,'acquired '+card.name+(top?' on top':'') ,p);
      },{source,i,id,top},(id==='flow'?50:card.cost)+(tle?3:0)+Number(top));
    }
  }
  g.market.forEach((id,i)=>offer(id,'market',i));
  for(const id of ['liaison','flow'])if(g.reserve[id])offer(id,'reserve',id);
  g.row.forEach((id,i)=>offer(id,'row',i));
  if(g.opts.imm && p.specimen>=3)for(const [effect,label] of [['troop:2','Recruit 2 troops'],['beetle','Advance Tleilaxu']])
    add('forces',label,()=>{
      p.specimen-=3;queue(g,effect);
      log(g,'used Reclaimed Forces · '+label,p);
    },{},effect==='beetle' && p.beetle<7?6:1);
  if(!g.queue.length)add('done','Finish reveal',()=>{
    p.discard.push(...p.played,...p.reveal,...p.hand);
    p.played=[];p.reveal=[];p.hand=[];p.revealed=true;p.persuasion=0;
    nextPlayer(g,p);
  },{},0);
}
function effectOptions(g,p,add) {
  g.queue.forEach((e,index)=>{
    const [key,n]=parse(e.token);
    const option=(label,run,priority=5,meta={})=>add('effect',label,()=>{
      g.queue.splice(index,1);
      run();
      if(!['scheme','admin','trash','breed'].includes(key))log(g,label,p);
    },{key,index,...meta},priority);
    let optional=true;
    const trade=(kind,cost,gain,label)=>{
      if(p[kind]>=cost)option(label,()=>{p[kind]-=cost;queue(g,gain);},7);
    };
    switch(key) {
      case 'influence':
        optional=p.inf.every(x=>x>=6);
        groups.slice(0,4).forEach((name,i)=>{
          if(p.inf[i]<6)option('+1 '+name,()=>influence(g,p,i),p.inf[i]%2?9:5-p.inf[i]*.25);
        });
        break;
      case 'research':
        optional=false;
        for(const [y,reward] of Object.entries(research[p.x+1])) {
          if(p.x && Math.abs(+y-p.y)!==1)continue;
          const direction=+y<p.y?'Upper':+y>p.y?'Lower':'Forward';
          option(direction+' path',()=>{p.x++;p.y=+y;queue(g,reward);},
            reward.includes('beetle')?8:reward.includes('research')?7:4,{reward,y:+y});
        }
        break;
      case 'invest':trade('solari',7,'beetle beetle','7 Solari → 2 Tleilaxu');break;
      case 'exchange':
        if(p.intrigue.length)p.intrigue.forEach((c,i)=>option('Trash '+c.name+' → intrigue',()=>{
          p.intrigue.splice(i,1);intrigue(g,p);
        },-2));
        break;
      case 'freight':
        if(p.freighter<3)option('Advance to level '+(p.freighter+1),()=>p.freighter++,p.freighter<2?9:5);
        if(p.freighter)option('Recall from level '+p.freighter,()=>{
          queue(g,'dividend');
          if(p.freighter>=2)queue(g,'troop:2 influence');
          if(p.freighter===3)queue(g,'tech:2');
          p.freighter=0;
        },p.freighter>=2?8:3);
        break;
      case 'dividend':
        optional=false;
        option('Collect 2 spice',()=>p.spice+=2,p.solari>=8?9:5);
        option('5 Solari · rivals gain 1',()=>g.players.forEach(q=>money(g,q,q===p?5:1)),7);
        break;
      case 'negotiate':case 'bargain':case 'tech':{
        const discount=key==='negotiate'?1:key==='bargain'?0:n;
        if(key!=='tech' && supply(p))option('Send a negotiator',()=>p.negotiators++,4);
        g.stacks.forEach((stack,i)=>{
          const t=stack[0];
          if(!t)return;
          const cost=Math.max(0,t.cost-discount);
          for(let use=Math.min(p.negotiators,cost);use>=Math.max(0,cost-p.spice);use--)
            option(t.name+' · '+(cost-use)+' spice'+(use?' + '+use+' neg.':''),()=>{
              p.negotiators-=use;p.spice-=cost-use;
              p.tech.push({...stack.shift(),used:false});
              queue(g,t.gain);
            },6+t.cost+use*.1,{tile:i});
        });
        break;
      }
      case 'ship':if(countShips(g,p)<2)option('Commission a dreadnought',()=>commission(g,p),10);break;
      case 'sell':
        optional=false;
        for(let extra=0;extra<=Math.min(3,p.spice);extra++){
          const amount=6+2*extra;
          option('Sell '+(extra+2)+' spice for '+amount+' Solari',()=>{p.spice-=extra;money(g,p,amount);},amount);
        }
        break;
      case 'breed':case 'trash':case 'admin':
        for(const zone of key==='admin'?['hand']:['discard','played','reveal','hand']) {
          (p[zone]||[]).forEach((id,i)=>{
            const verb=key==='admin'?'Discard':'Trash';
            option(verb+' '+cards[id].name+' · '+zone,()=>{
              trashCard(g,p,zone,i,key==='admin');
              if(key==='breed')draw(p,2);
              if(key==='admin')queue(g,'trash');
            },['dagger','dune','recon'].includes(id)?6:-1);
          });
        }
        break;
      case 'scheme':trade('solari',1,'intrigue','1 Solari → intrigue');break;
      case 'politics':trade('spice',1,'influence','1 spice → influence');break;
      case 'passage':trade('spice',1,'freight','1 spice → freight');break;
      case 'waterTrade':trade('water',1,'troop draw','1 water → troop and card');break;
      case 'smuggle':trade('spice',2,'vp','2 spice → 1 VP');break;
      case 'musterPaid':trade('solari',3,'troop:2','3 Solari → 2 troops');break;
      default:throw new Error('Unknown effect '+key);
    }
    if(optional)option('Skip',()=>{},0);
  });
}
function freeOptions(g,p,add) {
  if(p.atomics && g.deck.length)add('atomics','Use Family Atomics',()=>{
    p.atomics=false;g.market=g.deck.splice(0,5);
    log(g,'used Family Atomics to replace the Imperium Row',p);
  },{},-5);
  if(p.specimen)add('release','Return one specimen',()=>p.specimen--,{},-5);
  p.tech.forEach((t,i)=>{
    if(t.active && !t.used)add('activate',t.name,()=>{
      t.used=true;queue(g,t.active);log(g,'activated '+t.name,p);
    },{i},t.active==='troop' && g.phase==='agent'?2:14);
  });
}
function plotOptions(g,p,add,when) {
  p.intrigue.forEach((c,i)=>{
    if(c.when!==when || (c.effect==='bribe' && p.solari<2) || (c.effect==='wealthVP' && p.spice<3))return;
    add('plot',c.name,()=>{
      g.spent.push(...p.intrigue.splice(i,1));
      queue(g,c.effect);
      if(when==='combat')g.passes=0;
      log(g,'played '+c.name,p);
    },{i},when==='combat' && strength(p)>Math.max(0,...everyone(g).filter(q=>q!==p).map(strength))?-1:15);
  });
}
function deploymentOptions(g,p,add) {
  const {fresh,newShip}=g.deployment||{fresh:0,newShip:0};
  const extra=g.deployment?2:0;
  for(let ships=0;ships<=Math.min(p.hangar,newShip+extra);ships++){
    const max=Math.min(p.garrison,fresh+extra-Math.max(0,ships-newShip));
    for(let troops=0;troops<=max;troops++) {
      const label=troops+ships?'Deploy '+[troops?troops+' troop'+(troops===1?'':'s'):'',ships?ships+' dreadnought'+(ships===1?'':'s'):''].filter(Boolean).join(' + '):'End turn';
      add('deploy',label,()=>{
        p.garrison-=troops;p.troops+=troops;p.hangar-=ships;p.dreads+=ships;
        if(troops+ships)log(g,label,p);
        if(troops>=4 && p.secret) {
          for(const i of p.secret)influence(g,p,i);
          log(g,'revealed Masterstroke · '+p.secret.map(i=>groups[i]).join(' and '),p);
          p.secret=null;
        }
        g.deployment=null;
        if(g.hagal && g.players[g.first]===p)rivalTurn(g);
        if(g.phase!=='rivalChoice')nextPlayer(g,p);
      },{troops,ships},2*troops+ships*3);
    }
  }
}
// Two-player spoiler. The sample Hagal deck models visit, recruit and combat
// icons separately from board rewards. A Rival never spends or earns resources.
function rivalCard(g) {
  if(!g.rivalDeck.length) {
    const cards=[];
    for(const [space,count,troops] of [
      ['Carthag',3,1],['Hardy Warriors',2,2],['Stillsuits',2,0],['Heighliner',2,2],
      ['Foldspace',2,0],['Secrets',2,0],['Selective Breeding',2,1],['Wealth',2,1],
      ['Conspire',2,2],['Harvest',4,0],['Research Station',1,1],
      ...g.opts.ix?[['Dreadnought',2,0],['Interstellar Shipping',3,0]]:
        [['Hall of Oratory',2,1],['Rally Troops',2,3]]
    ]) for(let i=0;i<count;i++)cards.push({space,troops,swords:cards.length%4});
    g.rivalDeck=shuffle(cards);
  }
  return g.rivalDeck.pop();
}
function rivalTurn(g) {
  const p=g.hagal;
  if(!p.agents)return;
  for(let attempt=0;attempt<60;attempt++) {
    const card=rivalCard(g);
    let name=card.space;
    if(name==='Harvest') {
      const open=g.spaces.filter(s=>s.effect.startsWith('harvest') && !g.occupied[s.name]);
      name=open.sort((a,b)=>(g.bonus[b.name]||0)-(g.bonus[a.name]||0))[0]?.name;
    }
    if(!name || g.occupied[name])continue;
    if(name==='Dreadnought' && countShips(g,p)>=2)continue;
    if(name==='Interstellar Shipping' && p.inf[1]<2)continue;
    const s=g.spaces.find(a=>a.name===name);
    g.occupied[name]=[p.pid];p.agents--;
    log(g,'occupied '+name,p);
    if(s.group<4)influence(g,p,s.group);
    if(s.effect.startsWith('harvest'))g.bonus[name]=0;
    if(name==='Dreadnought')commission(g,p);
    if(name==='Interstellar Shipping')for(let i=0;i<2;i++){
      if(p.freighter===2) {
        p.freighter=0;recruit(g,p,2);
        g.players.forEach(q=>money(g,q,1));
        g.phase='rivalChoice';
      } else p.freighter++;
    }
    controlBonus(g,name);
    const extra=Math.min(2,p.hangar+p.garrison);
    recruit(g,p,card.troops);
    if(s.combat) {
      const ships=Math.min(p.hangar,extra),troops=Math.min(p.garrison,extra-ships+card.troops);
      p.hangar-=ships;p.dreads+=ships;p.garrison-=troops;p.troops+=troops;
    }
    return;
  }
}
function nextPlayer(g,p) {
  const n=g.players.length;
  for(let i=1;i<=n;i++) {
    const q=g.players[(p.seat-1+i)%n];
    if(!q.revealed){g.turn=q.pid;g.phase='agent';return;}
  }
  g.phase='combat';g.passes=0;
  g.combatants=[...g.players.slice(g.first),...g.players.slice(0,g.first)].filter(deployed).map(q=>q.pid);
  if(g.hagal && deployed(g.hagal))g.hagal.sword=rivalCard(g).swords;
  if(!g.combatants.length)resolveCombat(g);
  else g.turn=g.combatants[0];
}
function rewards(g) {
  const fighters=everyone(g).filter(deployed).sort((a,b)=>strength(b)-strength(a));
  return fighters.map(p=>{
    const rank=fighters.filter(q=>strength(q)>strength(p)).length;
    const tied=fighters.some(q=>q!==p && strength(q)===strength(p));
    const place=rank+Number(tied);
    return {p,place,reward:place<(g.players.length===4?3:2)?g.conflict.rewards[place]:null};
  });
}
function occupy(g,p,name) {
  p.dreads--;
  g.blockade[name]={pid:p.pid,round:g.round};
  log(g,'stationed a dreadnought at '+name,p);
}
function resolveCombat(g) {
  const result=rewards(g),winner=result.find(r=>r.place===0)?.p;
  g.battle=result.map(({p,place,reward})=>({pid:p.pid,strength:strength(p),place,reward:p.rival?null:reward}));
  log(g,winner?'won '+g.conflict.name:'No winner · '+g.conflict.name,winner);
  for(const {p,reward} of result)if(reward && !p.rival) {
    queue(g,reward);automatic(g,p);
    log(g,'earned '+reward.replaceAll(':',' ×'),p);
  }
  if(winner && g.conflict.flag)g.control[g.conflict.flag]=winner.rival?null:winner.pid;
  if(winner?.dreads) {
    if(!winner.rival){g.phase='occupy';g.turn=winner.pid;return;}
    const open=flags.filter(k=>!g.blockade[k]);
    occupy(g,winner,open.find(k=>g.control[k] && g.control[k]!==winner.pid)||open.find(k=>!g.control[k])||open[0]);
  }
  recall(g);
}
function recall(g) {
  for(const [name,token] of Object.entries(g.blockade))if(token.round<g.round) {
    byId(g,token.pid).hangar++;
    delete g.blockade[name];
  }
  for(const p of everyone(g)){p.troops=0;p.hangar+=p.dreads;p.dreads=p.sword=0;}
  for(const s of g.spaces)if(s.effect.startsWith('harvest') && !g.occupied[s.name])
    g.bonus[s.name]=(g.bonus[s.name]||0)+1;
  if(!g.conflicts.length || g.players.some(p=>score(g,p)>=g.goal)) {
    g.phase='end';g.endIndex=0;g.turn=g.players[g.first].pid;
    log(g,'Endgame · play final intrigues');
  } else {
    g.first=(g.first+1)%g.players.length;
    beginRound(g);
  }
}
function finish(g) {
  const compare=(a,b)=>score(g,b)-score(g,a)||Number(has(b,'Chaumurky'))-Number(has(a,'Chaumurky'))||
    b.spice-a.spice||b.solari-a.solari||b.water-a.water||b.garrison-a.garrison;
  const top=g.players.slice().sort(compare)[0];
  g.winners=g.players.filter(p=>!compare(p,top)).map(p=>p.pid);
  g.phase='final';g.turn=null;
}
function choices(g) {
  const p=active(g),items=[];
  const add=(kind,label,run,data={},weight=1)=>items.push({kind,label,run,...data,weight});
  if(!p)return items;
  const openTurn=['agent','resolve','buy'].includes(g.phase);
  if(openTurn){freeOptions(g,p,add);plotOptions(g,p,add,'plot');}
  if(g.queue.length)effectOptions(g,p,add);
  switch(g.phase) {
    case 'draft':draftOptions(g,p,add);break;
    case 'secret':
      for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)add('secret',groups[a]+' + '+groups[b],()=>{
        p.secret=[a,b];beginRound(g);
      });
      break;
    case 'defense':
      for(const deploy of [true,false])add('defense',deploy?'Deploy a defending troop':'Skip defense',()=>{
        if(deploy){p.troops++;log(g,'deployed a defending troop',p);}
        g.phase='agent';g.turn=g.players[g.first].pid;
      },{},Number(deploy));
      break;
    case 'agent':if(!g.queue.length)agentOptions(g,p,add);break;
    case 'resolve':if(!g.queue.length)deploymentOptions(g,p,add);break;
    case 'buy':purchaseOptions(g,p,add);break;
    case 'rivalChoice':
      g.hagal.inf.forEach((x,i)=>{
        if(x===Math.min(...g.hagal.inf))add('rival','House Hagal · '+groups[i],()=>{
          influence(g,g.hagal,i);nextPlayer(g,p);
        });
      });
      break;
    case 'combat':
      plotOptions(g,p,add,'combat');
      add('pass','Pass combat',()=>{
        log(g,'passed in combat',p);
        if(++g.passes===g.combatants.length)return resolveCombat(g);
        g.turn=g.combatants[(g.combatants.indexOf(p.pid)+1)%g.combatants.length];
      },{},0);
      break;
    case 'occupy':
      for(const name of flags)if(!g.blockade[name])add('occupy',name,()=>{
        occupy(g,p,name);recall(g);
      },{},g.control[name]===p.pid?0:2);
      break;
    case 'end':
      plotOptions(g,p,add,'end');
      add('finish','Confirm final score',()=>{
        if(++g.endIndex===g.players.length)finish(g);
        else g.turn=g.players[(g.first+g.endIndex)%g.players.length].pid;
      },{},0);
      break;
  }
  return items;
}
function view(g,pid) {
  const mine=g.turn===pid;
  return {
    id:g.id,match:g.match,rev:g.rev,phase:g.phase,opts:g.opts,goal:g.goal,round:g.round,
    turn:g.turn,first:g.players[g.first].pid,draftOrder:g.draftOrder,step:g.step,roster:g.roster,
    spaces:g.spaces,occupied:g.occupied,bonus:g.bonus,alliances:g.alliances,control:g.control,
    blockade:g.blockade,conflict:g.conflict,battle:g.battle,log:g.log,winners:g.winners,
    market:g.market,row:g.row,reserve:g.reserve,deckSize:g.deck?.length,prize:g.prize,
    stacks:g.stacks?.map(s=>({tile:s[0],left:s.length})),lastSpace:g.lastSpace,
    queue:mine?g.queue.map(e=>e.token):[],groups,cards,research:g.opts.imm?research:undefined,
    players:everyone(g).map(p=>{
      const {secret,deck,hand,intrigue,returnIds,...pub}=p;
      return {...pub,points:score(g,p),strength:strength(p),supply:supply(p),
        handSize:hand.length,deckSize:deck.length,intrigueSize:intrigue.length,
        ...(pid===p.pid?{hand,intrigue,secret,peek:p.leader==='paul'?deck.at(-1):undefined}:{})};
    }),
    // The index is only valid for this match revision and this seat.
    moves:mine?choices(g).map(({run,weight,...data},i)=>({...data,move:i})):[],
    cover:!!g.turn && g.ctx.isHost(pid) && !g.ctx.onlineIds().includes(g.turn)
  };
}
function pick(g,pid,m) {
  const fail=error=>({ok:false,error});
  if(!m || m.match!==g.match || m.rev!==g.rev || !g.turn)return fail('The table has changed.');
  if(m.cover) {
    if(!g.ctx.isHost(pid) || g.ctx.onlineIds().includes(g.turn))return fail('That seat is connected.');
    const plan=bot(g,g.turn);
    return plan?pick(g,g.turn,plan.move):fail('No move available.');
  }
  if(pid!==g.turn)return fail('Wait for your turn.');
  if(!Number.isSafeInteger(m.move) || m.move<0)return fail('Choose a legal move.');
  const option=choices(g)[m.move];
  if(!option)return fail('Invalid choice.');
  const p=active(g);
  option.run();
  automatic(g,p);
  g.rev++;
  g.ctx.broadcast();
  return {ok:true};
}
function bot(g,pid) {
  if(!g.turn || g.turn!==pid)return null;
  const list=choices(g);
  if(!list.length)return null;
  const noise={easy:12,normal:5,hard:1}[g.opts.difficulty];
  const value=list.map(o=>o.weight+randomInt(1000)/1000*noise);
  const move=value.indexOf(Math.max(...value));
  return {move:{match:g.match,rev:g.rev,move},delay:list[move].kind==='place'?950:520};
}
module.exports={
  name:'Dune: Imperium',minPlayers:2,defaults,cleanSettings,canStart,start,view,pick,bot,
  result:g=>g.phase==='final'?g.winners:null,stop(){},playersChanged(){},playerJoined(){}
};
