'use strict';
// Rule calculations are shared by the server, UI previews and practice bots.
(function () {
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const zero = () => [0,0,0,0,0,0];
  const indices = [0,1,2,3,4];
  const modules = {
    cities: ['Cities','Replace nobles with three city goals. Meet one to trigger the final round.'],
    posts: ['Trading Posts','Earn permanent powers by collecting sets of cards.'],
    orient: ['Orient','Three extra decks with double bonuses, wild gold and free cards.'],
    forts: ['Strongholds','Guard cards with towers and gather three to buy twice.']
  };
  const posts = [
    ['Harbour','10030','After each purchase, take one non-gold chip, even one just paid.'],
    ['Bazaar','00003','When reserving from any deck, look at two cards privately and keep one.'],
    ['Oasis','20000','After taking a pair, take a third chip of a different colour.'],
    ['Pass','03001','Each gold pays for up to two gems of a single colour, including virtual gold.'],
    ['Palace','00500','Gain one prestige per trading post, including this one and future posts.']
  ].map(([name,digits,power],id)=>({name,id,cost:Array.from(digits,Number),power}));
  const has = (p,i) => !!p.posts?.includes(i);
  const isCopy = c => c.effect === 'copy' || c.effect === 'pair';
  const playableCopies = p => p.bought.filter(c=>c.color!=null);
  const vouchers = p => p.bought.filter(c=>c.effect==='gold');
  const tradeCards = (p,c) => p.bought.filter(b=>b.color===c.discard)
    .sort((a,b)=>Number(isCopy(b))-Number(isCopy(a)) || a.points-b.points || (a.mult||1)-(b.mult||1));
  const owed = (p,c) => c.cost.map((n,i)=>Math.max(0,n-p.bonus[i]));
  // Multipliers give discounts, but a printed or copied double is still one card.
  function counts(p) {
    const result=p.bonus.slice();
    for (const c of p.bought) if(c.mult>1) result[c.color]-=c.mult-1;
    return result;
  }
  function qualifies(p,tile) {
    const owned=counts(p);
    return tile.cost.every((n,i)=>owned[i]>=n) &&
      (!tile.other || owned.some((n,i)=>!tile.cost[i] && n>=tile.other));
  }
  const meets = (p,tile) => p.score>=tile.points && qualifies(p,tile);
  const eligiblePosts = p => posts.filter(t=>!has(p,t.id) && qualifies(p,t));
  const goldDue = (p,c,paid) => sum(owed(p,c).map((n,i)=>Math.ceil((n-paid[i])/(has(p,3)?2:1))));
  function payment(p,c) {
    const gems=owed(p,c).map((n,i)=>Math.min(n,p.chips[i]));
    return gems.concat(goldDue(p,c,gems));
  }
  const wealth = p => p.chips[5]+2*vouchers(p).length;
  function canBuy(p,c) {
    if(c.effect==='trade') return tradeCards(p,c).length>=2;
    if(isCopy(c) && !p.bonus.some(Boolean)) return false;
    return payment(p,c)[5]<=wealth(p);
  }
  function takes(bank) {
    const colors=indices.filter(i=>bank[i]);
    const options=colors.filter(i=>bank[i]>=4).map(i=>[i,i]);
    if(colors.length<=3) { if(colors.length) options.push(colors); }
    else for(const a of colors) for(const b of colors) for(const c of colors)
      if(a<b && b<c) options.push([a,b,c]);
    return options;
  }
  const accessible = (g,p,c) => !g.forts[c.id] || g.forts[c.id].pid===p?.pid;
  const marketCards = (g,p) => g.market.flat().filter(c=>c && accessible(g,p,c));
  const freeCards = (g,p,row) => marketCards(g,p).filter(c=>c.level%3===row && (!isCopy(c)||p.bonus.some(Boolean)));
  const extraGems = (g,except) => indices.filter(i=>i!==except && g.bank[i]>0);
  const towersLeft = (g,p) => 3-sum(Object.values(g.forts).filter(f=>f.pid===p.pid).map(f=>f.n));
  function fortMoves(g,p) {
    const moves=[], cards=g.market.flat().filter(Boolean);
    const sources=cards.filter(c=>g.forts[c.id]?.pid===p.pid).map(c=>c.id);
    if(towersLeft(g,p)>0) sources.unshift(null);
    for(const c of cards) {
      const f=g.forts[c.id];
      if(f && f.pid!==p.pid) {
        if(f.n===1) moves.push({id:c.id,remove:true});
      } else if(!f || f.n<3) {
        for(const from of sources) if(from!==c.id) moves.push({id:c.id,from});
      }
    }
    return moves;
  }
  const conquest = (g,p) => marketCards(g,p).find(c=>g.forts[c.id]?.n===3 && canBuy(p,c));
  // Only a card taken from a public market slot gets a table-wide reveal.
  const marketReservation = e => e?.action==='reserve' && Number.isInteger(e.slot) && !!e.card;
  const revealTime = {enter:240, hold:3000, exit:560};
  const rules={sum,zero,owed,payment,canBuy,qualifies,takes,modules,posts,has,isCopy,playableCopies,
    vouchers,tradeCards,counts,meets,eligiblePosts,goldDue,wealth,accessible,marketCards,
    freeCards,extraGems,towersLeft,fortMoves,conquest,marketReservation,revealTime};
  if(typeof module!=='undefined') module.exports=rules;
  else window.SplendorRules=rules;
})();
