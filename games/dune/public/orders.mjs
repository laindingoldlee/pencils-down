// Keep the server's exact legal set. In particular, one new dreadnought
// doesn't use the same allowance as a unit already in the garrison.
export function unitOrders(moves,index){
  const group=moves.filter(m=>index==null?m.kind==='deploy':m.kind==='effect'&&m.index===index);
  const rows=group.flatMap(m=>{
    const units=m.kind==='deploy'?{kind:'deploy',troops:m.troops,ships:m.ships}:m.units;
    return units?[{...units,move:m.move}]:[];
  });
  if(!rows.length)return null;
  const kinds=[...new Set(rows.map(r=>r.kind))];
  const options=kinds.map(kind=>{
    const choices=rows.filter(r=>r.kind===kind);
    const skip=group.find(m=>m.skip);
    // A withdrawal trade costs exactly three. Skip must stay separate
    // from its fixed-sum stepper, since zero cannot step straight to three.
    if(skip&&kind!=='lose'&&kind!=='muster'&&choices.some(r=>r.troops+r.ships===1)&&
      !choices.some(r=>!r.troops&&!r.ships))
      choices.unshift({kind,troops:0,ships:0,move:skip.move,skip:true});
    const initial=choices.find(r=>!r.troops&&!r.ships&&!r.garrison)||choices[0];
    return {kind,choices,initial,skip:choices.some(r=>r.skip)?null:skip};
  });
  return {options,initial:options[0].initial};
}
export function nextOrder(option,current,key,by){
  if(!option||!current||!['troops','ships','garrison'].includes(key)||Math.abs(by)!==1)return;
  const other=option.kind==='lose'?key==='garrison'?'troops':'garrison':key==='ships'?'troops':'ships';
  const candidates=option.choices.filter(q=>q[key]===current[key]+by);
  const exact=candidates.find(q=>q[other]===current[other]);
  if(exact)return exact;
  // For a mandatory amount, moving a unit from one source to the other
  // changes both steppers. Never silently trade units on an open deployment.
  const fixed=option.choices.filter(q=>!q.skip);
  if(option.kind==='lose'||(option.kind==='retreat'&&fixed.every(q=>q.troops+q.ships===fixed[0].troops+fixed[0].ships)))
    return candidates.find(q=>!q.skip&&q[other]===current[other]-by);
}
export function afterOrder(p,q){
  const sign=q.kind==='retreat'||q.kind==='lose'?-1:1;
  const troops=p.troops+q.troops*sign,dreads=p.dreads+q.ships*sign;
  const garrison=q.kind==='lose'?p.garrison-q.garrison:p.garrison+(q.recruit||0)-q.troops*sign;
  return {troops,dreads,garrison,hangar:p.hangar-q.ships*sign,
    strength:troops+dreads?2*troops+(p.leader==='rhombur'?4:3)*dreads+p.sword:0};
}
const titles={deploy:'Deploy units',retreat:'Withdraw units',lose:'Choose troops to lose',muster:'Recruit for 3 Solari'};
export function orderMarkup({option,current,options,p,act,icon,lesson=false,zh=false,menu=''}){
  const after=afterOrder(p,current),loss=option.kind==='lose';
  const rows=loss?[['troops','Battlefield',p.troops],['garrison','Garrison',p.garrison]]:
    [['troops',zh?'部隊':'Troops',after.garrison],['ships',zh?'無畏艦':'Dreadnoughts',after.hangar]];
  const steppers=rows.map(([key,title,count])=>{
    if(!loss&&!option.choices.some(r=>r[key]>0))return '';
    const adjust=by=>act('order',by>0?'+':'−',key+' '+by,'dc-change',
      !nextOrder(option,current,key,by),'aria-label="'+(by>0?(zh?'增加':'Add '):(zh?'減少':'Remove '))+title.toLowerCase()+'"');
    return '<div class="dc-stepper">'+icon(key==='ships'?'ship':'cube',25)+
      '<span>'+title+'<small>'+(loss?count-current[key]+' left':zh?'待命 '+count:count+' in '+(key==='ships'?'hangar':'garrison'))+'</small></span>'+
      adjust(-1)+'<output aria-label="'+title+' selected">'+current[key]+'</output>'+adjust(1)+'</div>';
  }).join('');
  const title=options.length>1?options.map(o=>act('unit-kind',titles[o.kind],o.kind,option===o?'du-on':'')).join(''):titles[option.kind];
  const quiet=option.kind!=='muster'&&!current.troops&&!current.ships&&!current.garrison;
  const confirm=quiet?(current.skip?'Skip':'Hold position'):loss?'Confirm loss':'Confirm';
  const maximum=Math.max(...option.choices.map(q=>q.troops+q.ships+(q.garrison||0)));
  return '<section class="dc-orders" data-kind="'+option.kind+'" aria-label="'+titles[option.kind]+'">'+
    '<header>'+title+menu+'</header>'+
    '<div class="dc-forces-line"><span>'+icon('sword',16)+(zh?' 戰力':' Strength')+'</span><b aria-live="polite">'+p.strength+' → '+after.strength+'</b></div>'+
    steppers+'<div class="dc-order-total">'+(loss?'Remove ':option.kind==='retreat'?'Withdraw ':zh?'已選擇 ':'Selected ')+(current.troops+current.ships+(current.garrison||0))+' / '+maximum+'</div>'+
    '<footer>'+(option.skip?act('move','Skip',option.skip.move,'dc-subtle'):current!==option.initial?act('orders-reset',icon('undo',19),'','dc-subtle',false,'aria-label="'+(zh?'重設部隊':'Reset units')+'"'):'')+
    act('orders-commit',zh?quiet?'按 ＋ 加入部隊':'確認部署':confirm,current.move,'du-main',lesson&&quiet)+'</footer></section>';
}
