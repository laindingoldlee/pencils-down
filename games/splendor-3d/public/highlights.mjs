// Derive the marks once per update from this seat's filtered view. No card
// identities are needed for drawing from a deck or for other players' hands.
export function tableHighlights(g,pid,R) {
  const cards=new Map(), decks=new Set(), nobles=new Map(), cities=new Set();
  const hints={cards,decks,nobles,cities};
  const p=g.players.find(q=>q.pid===pid);
  if(!p || g.phase==='final')return hints;

  // Court progress stays visible between turns. A double bonus counts as
  // one development and chips cannot satisfy any of these requirements.
  const owned=R.counts(p);
  for(const n of g.nobles){
    const requirements=n.cost.map((need,color)=>({color,need,have:owned[color],met:owned[color]>=need}))
      .filter(r=>r.need>0);
    nobles.set(n.id,{requirements,met:R.qualifies(p,n)});
  }
  for(const city of g.cities)if(R.meets(p,city))cities.add(city.id);
  if(g.players[g.turn]!==p)return hints;

  if(g.phase==='play'){
    const reserve=p.hand.length<3;
    if(reserve)g.remaining.forEach((count,i)=>{if(count>0)decks.add(i);});
    for(const c of R.marketCards(g,p)){
      const buy=R.canBuy(p,c);
      if(buy||reserve)cards.set(c.id,{buy,reserve});
    }
    for(const c of p.hand)if(R.canBuy(p,c))cards.set(c.id,{buy:true,reserve:false});
  }else if(g.phase==='conquest'){
    const c=R.conquest(g,p);
    if(c)cards.set(c.id,{buy:true,reserve:false});
  }else if(g.phase==='gift'){
    for(const c of R.freeCards(g,p,g.step.row))cards.set(c.id,{free:true});
  }
  return hints;
}
