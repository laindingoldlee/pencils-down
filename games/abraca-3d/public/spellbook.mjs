// The server supplies redacted views. Apply the same boundary to all alternate
// presentations, including inspection, count hints, and the non-WebGL table.
export function readable(g,you,seat){
  const player=!g.spectator&&g.seats.some(s=>s.pid===you);
  const own=seat.pid===you;
  return {hand:player&&!own?seat.hand:seat.hand.map(()=>0),
    secrets:player&&own?seat.secrets:seat.secrets.map(()=>0)};
}

export function seen(g,you){
  const counts=Array(9).fill(0);
  const add=n=>{if(n>0&&n<=8)counts[n]++;};
  g.board.forEach(add);
  for(const seat of g.seats){
    const rack=readable(g,you,seat);
    rack.hand.forEach(add);
    rack.secrets.forEach(add);
  }
  return counts;
}

export function canAct(g,you){
  return !g.spectator&&g.turn===you&&g.seats.some(s=>s.pid===you);
}

// A spell may still be guessed when every copy has already been seen. Warn the
// player without changing the rules. Selection is local until a separate commit.
export function intent(g,you,selected,action,n,host){
  if(g.spectator||!g.seats.some(s=>s.pid===you))return;
  const move={match:g.match,rev:g.rev};
  if(action==='next'&&host&&g.phase==='round')return {...move,kind:'next'};
  if(!canAct(g,you))return;
  if(action==='owl'&&g.phase==='owl'&&Number.isInteger(n)&&g.owl[n])return {...move,kind:'owl',n};
  if(g.phase!=='play')return;
  if(action==='pass'&&g.chain)return {...move,kind:'pass'};
  if(action==='go'&&Number.isInteger(n)&&n>=1&&n<=8&&n>=g.chain&&n===selected){
    return {...move,kind:'cast',n};
  }
}
