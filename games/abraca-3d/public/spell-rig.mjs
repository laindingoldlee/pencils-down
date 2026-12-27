// Centres of face-down stones, clear of the fourth public row and score track.
export const owlPoint=i=>[.025+i%2*.252,.56+(i>>1)*.344];

// Player IDs remain stable when the view rotates to a different local seat.
export function targets(n,pid,order){
  const i=order.indexOf(pid);
  if(i<0||order.length<2)return [];
  const left=order[(i+1)%order.length],right=order[(i+order.length-1)%order.length];
  switch(n){
    case 1:case 2:return order.filter(p=>p!==pid);
    case 3:case 4:case 8:return [pid];
    case 5:return [...new Set([left,right])];
    case 6:return [left];
    case 7:return [right];
    default:return [];
  }
}

// Bind a skinned character's Object3D sockets once. Re-sample bone transforms on
// every animation frame so a moving wrist, chest or head carries its effect.
export function characterSockets(rackPos,V) {
  const rigs=new Map();
  const bind=(pid,rig)=>{
    if(!rig){rigs.delete(pid);return;}
    rigs.set(pid,rig);
    return ()=>{if(rigs.get(pid)===rig)rigs.delete(pid);};
  };
  const read=(pid,order)=>{
    const rig=rigs.get(pid),i=order.indexOf(pid);
    const [x,z]=rackPos(i,order.length);
    const pos=(node,alt)=>node?.getWorldPosition?.(V())??alt;
    const feet=pos(rig?.feet,pos(rig?.root,V(x,.08,z)));
    const chest=pos(rig?.chest,feet.clone().add(V(0,.72,0)));
    const hand=pos(rig?.hand,chest.clone().add(V(0,.14,0)));
    const head=pos(rig?.head,chest.clone().add(V(0,.65,0)));
    return {feet,chest,hand,head,radius:rig?.radius||.68,bound:!!rig};
  };
  return {bind,read};
}

// The engine may broadcast the same snapshot on reconnect or player changes.
// Never replay a historic cast, infer a hidden stone, or animate a failed guess.
export function successfulCast(previous,current){
  if(!previous||previous.match!==current.match||previous.round!==current.round||current.rev!==previous.rev+1)return null;
  const e=current.history.at(-1);
  if(!e?.hit||!Number.isInteger(e.n)||e.n<1||e.n>8)return null;
  if(current.board.length!==previous.board.length+1||current.board.at(-1)!==e.n)return null;
  const caster=previous.seats.find(s=>s.pid===e.pid);
  if(!caster||!Number.isInteger(e.index)||e.index<0||e.index>=caster.hand.length)return null;
  return e;
}
