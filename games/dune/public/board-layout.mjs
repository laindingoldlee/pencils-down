// The board artwork and the rule engine use different coordinate systems.
// Keep this conversion pure so a filtered view can be checked without a GPU.
export const top = .55;
export const depth = 70;
export const boardKey = ({ix,imm}) => imm ? ix ? 'both' : 'immortality' : ix ? 'ix' : 'base';
export function boardPositions(board) {
  const [w,h] = board.units, k = depth/h;
  const positions = new Map();
  positions.set('rival',{x:w*k/2+7.45,y:top,z:17,w:12.1,d:15.1,kind:'reserve'});
  for (const {rect:[left,front,width,height],kind,label,id} of board.regions) {
    const q = {id,kind,label,x:(left+width/2-w/2)*k,z:(front+height/2-h/2)*k,y:top,w:width*k,d:height*k};
    positions.set(id,q);
    if (kind==='agent') positions.set(label,q);
  }
  return positions;
}
const faction = ['emperor','guild','bene','fremen'];
const holdings = ['Imperial Basin','Arrakeen','Carthag'];
const offset = ({x,y,z,yaw=0},dx=0,dz=0,dy=0) => ({
  x:x+dx*Math.cos(yaw)+dz*Math.sin(yaw), y:y+dy, z:z+dz*Math.cos(yaw)-dx*Math.sin(yaw), yaw
});
const numbered = (n,fn) => { for(let i=0;i<n;i++)fn(i); };
export const wells = [-53.25,-44.5,-35.75];
const resources = ['water','spice','solari'];

export function planPieces(g,seats,positions,pid) {
  const pieces = [];
  if (g.phase==='draft') return pieces;
  const at = id => positions.get(id);
  // A slot can be reoccupied by a different physical piece. On a revision first
  // retain occupied slots, then move removed pieces into newly occupied slots.
  function put(variant,slot,q,scale,title,p=null,space=null,turn=0) {
    const color = p?.color ?? -1;
    const pool = variant+'/'+color;
    const slotInfo=/^(reserve|garrison|battle|hangar|deployed|negotiator|specimen)-?(\d+)$/.exec(slot);
    pieces.push({id:pool+'/'+slot,pool,variant,color,title,space,scale,pid:p?.pid,
      zone:space?'space':slotInfo?.[1]||variant,index:slotInfo?+slotInfo[2]:undefined,
      x:q.x,y:q.y,z:q.z,yaw:(q.yaw||0)+turn});
  }

  const occupants = new Map(g.players.map(p=>[p.pid,[]]));
  for(const [space,ids] of Object.entries(g.occupied)) {
    ids.forEach((owner,i)=>{
      const q = at(space), n = ids.length;
      const cols = n===1 ? 1 : n>4 ? 3 : 2, rows = Math.ceil(n/cols);
      const scale = Math.min(2.66, q.w/cols/1.37, q.d/rows/.89);
      const count = Math.min(cols,n-Math.floor(i/cols)*cols);
      const dest = offset(q,(i%cols-(count-1)/2)*scale*1.36,(Math.floor(i/cols)-(rows-1)/2)*scale*.85);
      occupants.get(owner).push({space,dest,scale,i});
    });
  }
  let mentat = false;
  const home = p => p.rival ? at('rival') : {...seats[p.seat-1],y:.024};
  for(const p of g.players) {
    const i = p.rival ? 2 : p.seat-1, seat = home(p);
    const local = (x,z,y=0) => offset(seat,x,z,y);
    const name = p.rival ? 'House Hagal' : 'Seat '+p.seat;
    const mark = (type,slot,q,k,text,turn=0) => put(type,slot,q,k,name+' · '+text,p,null,turn);
    const normal = p.rival ? 3 : 2+Number(p.master);
    const placed = occupants.get(p.pid);
    // The public protocol counts hired agents together with regular agents.
    // Spend regular agents first, reserving the one black piece for last.
    const hired = !p.rival && p.agents+placed.length>normal;
    mentat ||= hired;
    placed.forEach(({space,dest,scale,i},j)=>{
      const black = hired && j===normal;
      put(black?'mentat':'agent',space+'/'+i,dest,black?scale*.9:scale,
        name+' · '+space,black?null:p,space,.085*Math.sin(i+dest.z));
    });
    const available = g.round ? p.agents : normal;
    numbered(available,j=>{
      const black = hired && j===available-1;
      const dest = p.rival ? local((j-1)*3.58,-4.94) : local(34.6+(black?3:j)*4.9,-8.6);
      put(black?'mentat':'agent','ready-'+(black?'mentat':j),dest,p.rival?2.31:black?2.48:2.93,
        name+(black?' · Mentat':' · Available agent'),black?null:p,null,j%2 ? .09:-.08);
    });
    if(!p.rival && !p.master)mark('agent','locked',local(55,-21.8),2.48,'Swordmaster reserve',-.38);

    p.inf.forEach((value,f)=>{
      const q = at(faction[f]+'-influence-'+value);
      const x = (i-1.5)*1.35;
      mark('cube','influence-'+f,offset(q,x),1.43,g.groups[f]+' influence · '+value);
    });
    if(!p.rival) {
      const victory = at('vp-'+Math.max(0,Math.min(12,p.points)));
      mark('score','score',offset(victory,(i%2-.5)*1.75,(Math.floor(i/2)-.5)*1.63),1.35,p.points+' VP');
      mark('councilor','councilor',p.council?at('high-council-seat-'+(i+1)):local(55,-15.5),p.council?1.4:2,'High Council');
      holdings.forEach((space,j)=>{
        const owned = g.control[space]===p.pid;
        mark('control',space,owned?at(at(space).id+'-control'):local(44.2+j*3.35,-15.6),owned?1.64:1.95,
          owned?'Control · '+space:'Control marker');
      });
      if(p.pid===g.first)put('first','first',local(-54.25,-8),2.32,name+' · First player');
      if(p.atomics)put('atomics',p.pid,local(55,-8),2.68,name+' · Family Atomics');
      resources.forEach((kind,r)=>{
        const n = p[kind], big = kind==='water'?0:Math.floor(n/5), count = big+n-5*big;
        const heights = [.36,.36,.36,.36];
        numbered(count,j=>{
          const large = j<big, variant = kind==='water'?'water':kind+(large?'-5':'-1');
          const index = j%4, scale = large?1.91:2.17;
          const x = wells[r]+(count===1?0:(index%2-.5)*3.1);
          const z = -20+(count<=2?0:(Math.floor(index/2)-.5)*3.14);
          put(variant,p.pid+'/'+j,local(x,z,heights[index]),scale,name+' · '+n+' '+kind,null,null,.12*Math.sin(7*j+i));
          heights[index] += scale*(large ? .623:kind==='water' ? .594:kind==='spice' ? .401:.375);
        });
      });
      // Masterstroke is private. No remote marker, tooltip or animation may
      // reveal the factions chosen by the Baron.
      if(p.pid===pid && p.leader==='baron' && p.secret) {
        p.secret.forEach((f,j)=>put('baron-'+f,'baron',local(-48.4+3.3*j,-6.3),2.28,'Masterstroke · '+g.groups[f]));
      }
      p.snoopers?.forEach(f=>put('snooper-'+f,'snooper',offset(at(faction[f]+'-influence-2'),-3.86),
        1.33,'Snooper · '+g.groups[f]));
    }
    const battle = at('battlefield'), garrison = at('garrison-'+(i+1));
    const force = offset(battle,(i%2-.5)*5.42,(Math.floor(i/2)-.5)*7.15);
    const level = q=>Math.max(0,Math.min(20,q.strength));
    const combat = at('combat-'+level(p));
    const stack = g.players.filter(q=>level(q)===level(p));
    const rank = stack.indexOf(p);
    mark('combat','combat',offset(combat,(rank-(stack.length-1)/2)*.37,-rank*.12,.454*rank),
      1.12,'Strength · '+p.strength);
    numbered(p.supply,j=>{
      const q = p.rival ? local((j%4-1.5)*2.14,-1.66+Math.floor(j/4)*2.07)
        : local(33.7+j%4*2.1,-24+Math.floor(j/4)*2.12);
      mark('cube','reserve-'+j,q,2.29,p.supply+' troops in supply',.043*Math.cos(j*5));
    });
    for(const [zone,n,base] of [['garrison',p.garrison,garrison],['battle',p.troops,force]]) {
      numbered(n,j=>{
        const q=offset(base,(j%3-1)*1.59,-1.94+(Math.floor(j/3)%2)*1.61,Math.floor(j/6)*1.497);
        mark('cube',zone+'-'+j,q,1.85,n+(zone==='battle'?' troops in conflict':' troops in garrison'),.025*Math.sin(j));
      });
    }
    if(g.opts.ix) {
      const q=at('shipping-'+p.freighter);
      mark('freighter','shipping',offset(q,(i-1.5)*(p.freighter?1.55:2.625)),p.freighter?1.02:1.42,'Shipping · '+p.freighter);
      const ships = Object.entries(g.blockade).filter(([,v])=>v.pid===p.pid);
      ships.forEach(([space])=>{
        const point=at(at(space).id+'-control');
        mark('dreadnought',space,offset(point,0,.02,g.control[space] ? .46 : 0),1.31,'Blockade · '+space);
      });
      for(const [zone,n,base] of [['hangar',p.hangar,garrison],['deployed',p.dreads,force]]) {
        numbered(n,j=>mark('dreadnought',zone+j,offset(base,(j-.5)*2.73,1.77),1.03,'Dreadnought · '+zone));
      }
      if(!p.rival)numbered(2-p.hangar-p.dreads-ships.length,j=>mark('dreadnought','reserve'+j,local(44.2+5.24*j,-21.9),1.86,'Dreadnought reserve'));
      numbered(p.negotiators,j=>mark('cube','negotiator'+j,offset(at('negotiators'),(i-1.5)*1.47,
        (j%3-1)*1.5,Math.floor(j/3)*1.36),1.67,p.negotiators+' negotiators'));
    }
    if(g.opts.imm && !p.rival) {
      const row = Object.keys(g.research[p.x]).map(Number).sort((a,b)=>a-b).indexOf(p.y)+1;
      const research = at(p.x?'research-'+p.x+'-'+row:'research-0');
      const study = p.x ? offset(research,(i%2-.5)*1.4,(Math.floor(i/2)-.5)*1.36)
        : offset(research,-.12,(i-1.5)*research.d*.25);
      mark('research','research',study,p.x?1.24:1.75,'Research · '+p.x);
      const beetle = at('tleilaxu-'+p.beetle);
      mark('tleilaxu','tleilaxu',offset(beetle,(i%2-.5)*(p.beetle?1.4:2.06),(Math.floor(i/2)-.5)*2.06),
        p.beetle?1.26:1.71,'Tleilaxu · '+p.beetle);
      numbered(p.specimen,j=>mark('cube','specimen'+j,offset(at('axlotl-tanks'),(i-1.5)*1.77,
        (j%3-1)*1.78,Math.floor(j/3)*1.59),1.96,p.specimen+' specimens'));
    }
  }
  if(!mentat)put('mentat','pool',offset(at('Mentat'),5.78,0),2.03,'Mentat');
  g.alliances.forEach((id,f)=>{
    const p=g.players.find(p=>p.pid===id);
    const q=p ? p.rival ? offset(home(p),(f-1.5)*2.72,5.35) : offset(home(p),-48.2+4.54*f,-10.79)
      : offset(at(faction[f]+'-influence-4'),-1.32,0);
    put('alliance-'+f,'alliance',q,p?p.rival?1.1:1.67:1.16,g.groups[f]+' alliance');
  });
  for(const [space,n] of Object.entries(g.bonus))numbered(n,j=>{
    put('spice-1',space+'/'+j,offset(at(space),7.19,-1.89,.645*j),1.6,space+' · '+n+' bonus spice',null,null,j*.2);
  });
  if(g.prize)numbered(g.prize,j=>put('spice-1','prize'+j,offset(at('tleilaxu-4'),1.18+1.4*j,1),1.27,'Tleilaxu spice prize'));
  return pieces;
}

// Preview the same slots that an accepted move will occupy, without mutating
// the server snapshot, producing a cue, or exposing a hidden choice in replay.
export function deploymentPlan(g,seats,positions,pid,request) {
  if(!request || !pid || request.pid!==pid || g.turn!==pid || g.replay)return null;
  const {troops=0,dreads=request.ships??0}=request;
  const p=g.players.find(p=>p.pid===pid && !p.rival);
  if(!p || !(troops+dreads) || !g.moves.some(m=>{
    const order=m.kind==='deploy'?m:m.units;
    return order?.kind==='deploy' && order.troops===troops && order.ships===dreads;
  }))return null;
  const next={...p,troops:p.troops+troops,dreads:p.dreads+dreads,
    garrison:p.garrison-troops,hangar:p.hangar-dreads};
  const projected={...g,players:g.players.map(q=>q===p?next:q)};
  const owned=q=>q.pid===pid;
  const starts=planPieces(g,seats,positions,pid).filter(q=>owned(q) && (
    q.zone==='garrison' && q.index>=next.garrison || q.zone==='hangar' && q.index>=next.hangar));
  const ends=planPieces(projected,seats,positions,pid).filter(q=>owned(q) && (
    q.zone==='battle' && q.index>=p.troops || q.zone==='deployed' && q.index>=p.dreads));
  return {starts,ends};
}
