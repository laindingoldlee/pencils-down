'use strict';
// One authoritative state machine. Opaque resource IDs never leave the server.
const FATE=(()=>{
const suits='ABCDX', resource=['全知之眼','命運絲線','占卜之文','靈魂符文','背誓之匕'];
const role=['盲眼先知','解夢師','盜命師','編織者','戲命師','復甦師','苦行者','無可視之人'];
const ability=['知曉第三張命運，全程禁語。','預知兩張下方啟示。','全局一次，查看池中暗牌，最多交換三張暗牌。','每輪一次，兩張手牌交換兩張棄牌，雙方合計最多一張 X，公開結果。','從兩張候選牌秘密決定第一輪命運。','全局一次，復活一名玩家。','多一條戒律，手牌上限九張，匕首致死門檻 +1。','不受戒律約束。'];
const vows=['憤怒','嫉妒','貪婪','怠惰','色慾','暴食','傲慢','孤傲','苦願'];
const vowsText=['第一輪不可失敗兩次。','第一輪不可使用角色與資源技能，盲眼先知除外。','手牌不可少於兩張。','前兩輪不可親手翻牌。第三輪公開怠惰，只有你能翻開啟示，且必須親手翻開。','每輪結束至少一張 X。','第一、二輪各須至少執行一次「額外抽一張」。每輪結束時須有四張以上手牌。','前兩輪不可棄牌。','終局選三位不同的其他玩家，各猜中一條戒律，可選死者。','每次投入命運之影須含 X。'];
const arc=['愚者','魔術師','女祭司','皇后','皇帝','教皇','戀人','戰車','力量','隱者','命運之輪','正義','倒吊人','死神','節制','惡魔','高塔','星星','月亮','太陽','審判','世界'];
const cost=['**','ABCD','AAA','CCD','XAAD','BBC','ADD','ADX','ABD','CCDD','CCCD','XABCD','BBBBB','DDDD','','DDD','CCDDX','ABBC','BBCC','BBDD','CCDD',''];
const effect=['指定兩人各抽兩張。','交換兩人的戒律。','公開任一輪的命運。','本輪每項需求減二。','本輪你每回合可行動兩次。','公開一人戒律。','交換兩人全部手牌。','持有最多 X 的玩家解除戒律。','指定一人秘密丟棄至多兩張 X。','私看一人的所有手牌。','若本輪命運會致死，重抽一次。','公開所有手牌，持有最多 X 的背誓者死亡。','背誓者公開身分並轉為戒律者，全員 X 致死門檻減一。','擲骰最高者死亡，直接開啟本輪命運。','不限次數，棄任意張後補回相同張數。','本輪各需求加二，之後回合開始改抽三張。','本輪開池可多失敗一次。','獲得一次免死。','指定替換一張啟示，不可替換「世界」。','日、月、星同時公開時，公開兩人身分，否則替換太陽。','復活一人，對背誓者無效。','第三輪最後翻開此牌，戒律者立即勝利。'];
const fates=[['命運的祝福','交會','爭鋒','平衡','歧路','啟迪','封存','昇華','遺忘','贖罪','亂舞'],['審判','無上','仁慈','平等','宣言','窺探','信仰','遮蔽','先知'],['背誓','破碎','幻滅','終結','復生','最後一搏','渾沌','現在','過去']];
const ft=[['全體存活玩家各抽一張牌。','每人可給另一人一至三張牌，對方可以拒收。','最多手牌者搶走最少者的所有牌。','最多手牌者給最少者兩張牌。','最少手牌者從棄牌堆取回一張 X。','替換一張已公開的啟示。','替換一張蓋住的啟示。','擲骰最高者公開並解除戒律。','擲骰最低者棄光手牌。','擲骰最低者加一條公開戒律，背誓者除外。','混洗並均分手牌，不足補抽。'],['持有最多 X 者擲骰，低於三死亡。','替換第三輪命運，先知也無法預知。','第三輪各需求減二。','第三輪起背誓者也要遵守戒律。','手牌少於兩張者公開戒律。','每人可棄三張私看一人的戒律。','全員各抽兩張。','封鎖一張蓋住的啟示。','公開第三輪命運。'],['背誓者從棄牌堆拿兩張 X。','手牌少於三張者死亡。','手牌多於三張者死亡。','所有人死亡。','所有死者復活。','背誓者可擲骰，出現六即逆轉獲勝。','重新洗發身分後結算。','沒有額外效果。','公開所有戒律。']];
const chapters=['編織','衡量','終結'],range=n=>Array.from({length:n},(_,i)=>i);
const suit=id=>suits[Math.floor(id/40)],letters=cards=>cards.map(suit).join(''),count=(a,x)=>a.filter(t=>t===x).length;
const xn=p=>p.h.filter(id=>suit(id)==='X').length;
function rnd(s,n){let x=s.seed;x^=x<<13;x^=x>>>17;x^=x<<5;s.seed=x>>>0;return Math.floor(s.seed/4294967296*n)}
function shuffle(s,a){for(let i=a.length-1;i>0;i--){let j=rnd(s,i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const pick=(s,a)=>a.length?a[rnd(s,a.length)]:undefined;
const living=s=>s.P.filter(p=>!p.dead),say=(s,m)=>{s.log.unshift(m);s.log.length=Math.min(28,s.log.length)};
function tell(p,msg){p.notes.unshift(msg);p.notes.length=Math.min(p.notes.length,12)}
const seat=i=>(i+1)+' 號',limit=p=>p.r===6?9:7, bound=(s,p)=>!p.free&&p.r!==7&&(!p.bad||s.equality&&s.ch===2);
const vow=(s,p,i)=>bound(s,p)&&p.v.includes(i),names=p=>p.v.map(i=>vows[i]).join('、');
const faceUp=s=>s.ch===0?4:s.n+4;
const sloth=s=>s.ch===2?living(s).filter(p=>vow(s,p,3)).map(p=>p.i):[];
const goal=s=>s.need.reduce((a,b)=>a+b,0)+s.n-1, maxTurn=s=>5+s.ch*2, need=(s,d)=>s.need=s.need.map(x=>Math.max(0,x+d));
function draw(s,p,n){while(n-->0){if(!s.deck.length)s.deck=shuffle(s,s.bin.splice(0));if(!s.deck.length)break;p.h.push(s.deck.pop())}}
function pullX(s,p,n){while(n--){const i=s.bin.findIndex(id=>suit(id)==='X');if(i<0)break;p.h.push(...s.bin.splice(i,1))}}
function take(a,indices){const cards=indices.map(i=>a[i]);[...indices].sort((a,b)=>b-a).forEach(i=>a.splice(i,1));return cards}
function kill(s,p){
 if(p.dead)return;if(p.shield){p.shield--;say(s,seat(p.i)+' 抵擋了一次死亡。');return}
 p.dead=true;s.hadDeath=true;say(s,seat(p.i)+' 倒下了。')
}
function revive(s,p){if(!p.dead)return;p.dead=false;say(s,seat(p.i)+' 重返牌桌。')}
// One entry per completed game. Only final identities and survival affect scoring.
function score(players,bad){
 const deaths=players.filter(p=>p.dead).length;
 return players.map(p=>{
  if(p.bad)return bad?5+deaths:0;
  const team=players.filter(q=>q!==p&&!q.bad);
  return Number(!bad)+(p.dead?0:2)+team.reduce((points,q)=>points+(q.dead?-2:1),0)
 })
}
function nextGame(s,rev){
 if(!s.win||s.history.length>=3||rev!==s.rev)return false;
 const fresh=start(s.n);
 fresh.rev=s.rev+1;
 fresh.history=[...s.history];
 if(fresh.win)fresh.history.push(fresh.win.points);
 for(const key of Object.keys(s))delete s[key];
 Object.assign(s,fresh);
 return true
}
function end(s,bad,reason){
 if(s.win)return;
 if(s.tally?.seq===s.rev)s.tally.terminal=true;
 s.win={bad,reason,winners:s.P.filter(p=>p.bad===bad&&(bad||!p.dead)).map(p=>p.i)};
 s.win.points=score(s.P,bad);
 s.history.push(s.win.points);
 s.phase='over';s.queue=[];say(s,reason+' ｜ '+(bad?'背誓者':'戒律者')+'勝利。')
}
function check(s,ending=false){
 if(s.win)return;
 for(const p of living(s)){
   if(p.bad&&xn(p)>=5){end(s,true,'集齊五張背誓之匕');return}
   const threshold=3+(p.r===6?1:0)-s.penalty;
   const deadly=!p.bad&&xn(p)>=threshold,poor=vow(s,p,2)&&p.h.length<2;
   if(!deadly)p.xSafe=false;if(!poor)p.poorSafe=false;
   if(deadly&&!p.xSafe||poor&&!p.poorSafe){kill(s,p);p.xSafe=deadly;p.poorSafe=poor}
   if(ending&&!p.dead&&(vow(s,p,3)&&s.ch===2&&!p.opened||vow(s,p,4)&&!xn(p)||vow(s,p,5)&&(p.h.length<=3||s.ch<2&&p.extra<1)))kill(s,p)
 }
 if(!living(s).some(p=>!p.bad))end(s,true,'沒有存活的戒律者')
 else if(!living(s).some(p=>p.bad))end(s,false,'已排除所有背誓者')
}
function start(n,seed=(globalThis.crypto||require('node:crypto').webcrypto).getRandomValues(new Uint32Array(1))[0]){
 if(![4,5,6,7,8].includes(n))throw Error('需要 4–8 人');
 const s={n,history:[],seed:seed||71921,rev:0,ch:0,turn:1,phase:'draw',queue:[],log:[],P:[],pool:[],bin:[],drawN:2,penalty:0,win:null,hadDeath:false,open:[false,false,false],used:[],blocked:-1};
 s.deck=shuffle(s,range(180));s.arcDeck=shuffle(s,range(22));s.tarot=s.arcDeck.splice(0,6);s.up=[true,true,true,false,false,false];
 s.fate=fates.map(a=>rnd(s,a.length));s.alt=pick(s,range(11).filter(k=>k!==s.fate[0]));
 const roles=shuffle(s,range(8)),evil=shuffle(s,range(n)).slice(0,n>=7?2:1);s.vDeck=shuffle(s,range(9));
 for(let i=0;i<n;i++){
  const p={i,bad:evil.includes(i),r:roles[i],v:s.vDeck.splice(0,roles[i]===6?2:1),h:[],notes:[],dead:false,shield:0,free:false};
  s.P.push(p);draw(s,p,4);
  if(p.r===0)tell(p,'第三輪命運為「'+fates[2][s.fate[2]]+'」。全程請保持沉默。');
  if(p.r===1)tell(p,'下弧左、中為「'+arc[s.tarot[3]]+'」、「'+arc[s.tarot[4]]+'」。');
  if(p.r===4)s.queue.push({k:'choose',i})
 }
 chapter(s);check(s);s.queue=s.queue.filter(q=>!s.P[q.i].dead);if(!s.win&&s.P[s.active].dead)after(s);return s
}
function chapter(s){
 s.turn=1;s.fail=0;s.insured=false;s.wheel=false;s.used=range(6).map(()=>0);
 s.need=range(4).map(()=>s.ch===0?(s.n===4?2:3):s.ch===1?s.n-2:3+rnd(s,6)-(s.mercy?2:0));
 for(const p of s.P){p.extra=0;p.opened=false;p.woven=false;p.double=false}
 say(s,'第 '+(s.ch+1)+' 輪「'+chapters[s.ch]+'」開始。每項需求為 '+s.need.join(' / ')+'。');
 if(sloth(s).length)say(s,'怠惰公開，只有 '+sloth(s).map(seat).join('、')+' 能翻開啟示。');
 cycle(s)
}
function cycle(s){s.order=living(s).map(p=>p.i);s.pass={};begin(s)}
function begin(s){s.active=s.order[0];s.phase='draw';s.left=s.P[s.active]?.double?2:1}
function discard(s,p,ids,vol=true){s.bin.push(...take(p.h,ids));if(vol&&ids.length&&s.ch<2&&vow(s,p,6))kill(s,p)}
function after(s){
 if(s.queue.length||s.win)return;
 check(s);if(s.win)return;
 if(s.phase==='resolved'){finishChapter(s);return}
 if(s.phase==='last'){finale(s);return}
 if(s.phase==='guess'){end(s,false,'完成命運三部曲');return}
 if(s.phase==='pass')return;
 let p=s.P[s.active];
 if(!p.dead&&(s.phase==='draw'||s.phase==='trim'||s.phase==='act'&&s.left>0))return;
 if(!p.dead&&p.h.length>limit(p)){s.phase='trim';return}
 s.order.shift();while(s.order.length&&s.P[s.order[0]].dead)s.order.shift();
 if(s.order.length){begin(s);return}
 if(s.turn>=maxTurn(s)){end(s,true,'回合期限已到，命運未能開啟');return}
 s.phase='pass';s.passRev=s.rev;s.pass={};for(const q of living(s))if(!q.h.length)s.pass[q.i]=[];
 passDone(s)
}
function passDone(s){
 const a=living(s);if(!a.every(p=>s.pass[p.i]))return;
 const out=a.map(p=>take(p.h,s.pass[p.i]));
 a.forEach((p,i)=>a[(i+1)%a.length].h.push(...out[i]));
 say(s,'所有存活者已順時針傳牌。');s.turn++;check(s);if(!s.win)cycle(s)
}
function replace(s,j,moon=false){
 if(j===undefined||!s.arcDeck.length)return;
 if(moon&&!s.up[j])say(s,'月亮指定了第 '+(j+1)+' 張蓋牌。');
 if(moon&&s.tarot[j]===21)return
 let index=s.arcDeck.length-1;
 if(moon&&s.arcDeck[index]===21)index--;
 if(index<0)return;
 const old=s.tarot[j];s.tarot[j]=s.arcDeck.splice(index,1)[0];s.arcDeck.unshift(old);s.used[j]=0;
 if(!moon||s.up[j])say(s,'替換了第 '+(j+1)+' 張啟示。')
}
function reveal(s,p,j){
 s.up[j]=true;p.opened=true;say(s,seat(p.i)+' 開啟「'+arc[s.tarot[j]]+'」。');
 if(s.ch<2&&vow(s,p,3))kill(s,p);
 if(s.tarot[j]===21&&s.ch===2&&s.up.every(Boolean))end(s,false,'第三輪最後翻開「世界」')
}
function extreme(s,score,high=true){
 const a=living(s),v=(high?Math.max:Math.min)(...a.map(score));return pick(s,a.filter(p=>score(p)===v))
}
function roll(s,high=true){
 const dice=living(s).map(p=>[p.i,1+rnd(s,6)]);
 say(s,'擲骰　'+dice.map(([i,d])=>(i+1)+' 號 ⚄ '+d).join('　'));
 return extreme(s,p=>dice.find(x=>x[0]===p.i)[1],high)
}
function test(s,force=false){
 if(s.win||!force&&s.pool.length<goal(s))return;
 const nums=[...suits].map(q=>s.pool.filter(c=>c.as===q).length);
 // Publish aggregate counts only. Never link a covered card to a seat or deposit order.
 const wild=s.pool.filter(c=>c.as==='*').length;
 let spare=wild;
 const bonus=s.need.map((r,i)=>{
   const used=Math.min(spare,Math.max(0,r-nums[i]));spare-=used;return used
 });
 const success=force||nums[4]<3&&s.need.every((r,i)=>nums[i]+bonus[i]>=r);
 if(!force){
   s.tally={seq:s.rev,ch:s.ch,turn:s.turn,need:s.need.slice(),goal:goal(s),size:s.pool.length,
    nums,wild,bonus,success,fail:s.fail+Number(!success),forced:false};
   say(s,'驗池　'+nums.map((n,i)=>suits[i]+' × '+n).join('　')+(wild?'　萬用 × '+wild:''))
 }
 s.bin.push(...s.pool.flatMap(c=>c.ids));s.pool=[];
 if(!success){
   s.fail++;need(s,-1);say(s,'開池失敗 '+s.fail+' 次，清池並降低需求。');
   if(!s.ch&&s.fail===2)for(const p of living(s))if(vow(s,p,0))kill(s,p);
   check(s);if(s.win)return;
   if(s.fail>=3+Number(s.insured)){end(s,true,'命運連續開啟失敗');return}
   if(s.n>5||s.ch||s.fail<2){
     // Restart the turn order only. Preserve all once-per-chapter state and hands.
     say(s,'需求各減一，從第 1 回合重新開始。');
     s.turn=1;
     if(s.P[s.active].h.length>limit(s.P[s.active])&&!s.P[s.active].dead){
       s.phase='trim';s.restart=true;s.left=0
     }else cycle(s);
     return
   }
   s.tally.forced=true;
   say(s,'四、五人局第一輪兩次失敗，強制開啟命運。')
 }
 s.phase='last';
 if(s.hadDeath&&s.ch===2&&!s.open[2]&&living(s).length>1){
   for(const p of living(s))s.queue.push({k:'accuse',i:p.i})
 }else finale(s)
}
function finale(s){
 if(s.win)return;
 const save=s.wheel?structuredClone(s):null;
 const died=living(s).map(p=>p.i);
 resolve(s);
 if(save&&died.some(i=>s.P[i].dead)){
   const seed=s.seed;Object.assign(s,save);s.seed=seed;s.wheel=false;
   s.fate[s.ch]=pick(s,range(fates[s.ch].length).filter(t=>t!==s.fate[s.ch]));
   say(s,'命運之輪生效，重新抽取命運。');resolve(s)
 }
 if(!s.queue.length)finishChapter(s)
}
function resolve(s){
 s.phase='resolved';s.open[s.ch]=true;
 const k=s.fate[s.ch],a=living(s),many=()=>extreme(s,p=>p.h.length),few=()=>extreme(s,p=>p.h.length,false);
 say(s,'命運 '+['I','II','III'][s.ch]+' ｜ '+fates[s.ch][k]+' · '+ft[s.ch][k]);
 if(s.ch===0)switch(k){
 case 0:for(const p of a)draw(s,p,1);break;
 case 1:for(const p of a)if(p.h.length)s.queue.push({k:'offer',i:p.i});break;
 case 2:case 3:{let big=many(),small=few();if(big===small)small=a.find(p=>p!==big);
  if(!small)break;
  if(k===2)big.h.push(...small.h.splice(0));else if(big.h.length)s.queue.push({k:'balance',i:big.i,to:small.i});break}
 case 4:pullX(s,few(),1);break;
 case 5:case 6:replace(s,pick(s,range(6).filter(j=>s.up[j]===(k===5))));break;
 case 7:{const p=roll(s);p.shown=p.free=true;break}
 case 8:{const p=roll(s,false);discard(s,p,range(p.h.length));break}
 case 9:{const p=roll(s,false);if(!p.bad){const v=s.vDeck.pop()??pick(s,range(9).filter(i=>!p.v.includes(i)));p.v.push(v);p.publicV=v;p.free=false;say(s,seat(p.i)+' 追加公開戒律「'+vows[v]+'」。')}break}
 case 10:{const cards=shuffle(s,a.flatMap(p=>p.h.splice(0))),n=Math.ceil(cards.length/a.length);for(const p of a){p.h.push(...cards.splice(0,n));draw(s,p,n-p.h.length)}break}
 }
 if(s.ch===1)switch(k){
 case 0:{const p=extreme(s,xn),d=1+rnd(s,6);say(s,seat(p.i)+' 審判擲出 '+d+' 點。');if(d<3)kill(s,p);break}
 case 1:s.fate[2]=pick(s,range(9).filter(i=>i!==s.fate[2]));s.open[2]=false;break;
 case 2:s.mercy=true;break;
 case 3:s.equality=true;break;
 case 4:a.filter(p=>p.h.length<2).forEach(p=>p.shown=true);break;
 case 5:for(const p of a)if(p.h.length>=3)s.queue.push({k:'peek',i:p.i});break;
 case 6:a.forEach(p=>draw(s,p,2));break;
 case 7:s.blocked=pick(s,range(6).filter(i=>!s.up[i]))??-1;break;
 case 8:s.open[2]=true;break
 }
 if(s.ch===2)switch(k){
 case 0:a.filter(p=>p.bad).forEach(p=>pullX(s,p,2));break;
 case 1:case 2:case 3:a.filter(p=>k===3||(k===1?p.h.length<3:p.h.length>3)).forEach(p=>kill(s,p));break;
 case 4:s.P.forEach(p=>revive(s,p));break;
 case 5:for(const p of a.filter(p=>p.bad)){const d=1+rnd(s,6);say(s,'最後一搏擲出 '+d+' 點。');if(d===6){end(s,true,'最後一搏成功');break}}break;
 case 6:{const flags=shuffle(s,s.P.map(p=>p.bad));s.P.forEach((p,i)=>p.bad=flags[i]);break}
 case 8:s.P.forEach(p=>p.shown=true);break
 }
}
function finishChapter(s){
 if(s.win)return;check(s,true);if(s.win)return;
 if(s.ch===2){
  s.phase='guess';
  for(const p of living(s))if(vow(s,p,7))s.queue.push({k:'guess',i:p.i,guessed:[]});
  if(!s.queue.length)end(s,false,'完成命運三部曲');return
 }
 s.ch++;
 for(const p of living(s)){p.refill=p.h.length;s.bin.push(...p.h.splice(0))}
 for(const p of living(s))draw(s,p,p.refill);
 chapter(s);check(s);if(!s.win&&s.P[s.active].dead)after(s)
}
function magic(s,p,j,targets,arg,indices){
 const a=living(s),[u,v]=targets.map(i=>s.P[i]),id=s.tarot[j];
 s.used[j]++;discard(s,p,indices,id===14);say(s,seat(p.i)+' 發動「'+arc[id]+'」。');
 switch(id){
 case 0:draw(s,u,2);draw(s,v,2);break;
 case 1:for(const k of ['v','shown','publicV'])[u[k],v[k]]=[v[k],u[k]];break;
 case 2:s.open[arg]=true;break;
 case 3:need(s,-2);test(s);break;
 case 4:if(!p.double)s.left++;p.double=true;break;
 case 5:u.shown=true;break;
 case 6:[u.h,v.h]=[v.h,u.h];if(u.hiddenSize||v.hiddenSize)u.hiddenSize=v.hiddenSize=true;break;
 case 7:extreme(s,xn).free=true;break;
 case 8:s.queue.push({k:'secret',i:u.i});break;
 case 9:tell(p,seat(u.i)+' 手牌為 '+(letters(u.h)||'空')+'。');break;
 case 10:s.wheel=true;break;
 case 11:{a.forEach(q=>q.hiddenSize=false);const max=Math.max(...a.map(xn));say(s,'正義公開　'+a.map(q=>seat(q.i)+' '+(letters(q.h)||'空')).join(' · '));a.filter(q=>q.bad&&xn(q)===max).forEach(q=>kill(s,q));break}
 case 12:s.penalty++;for(const q of s.P)if(q.bad){q.showID=true;q.bad=false;say(s,seat(q.i)+' 從背誓者轉為戒律者。')}break;
 case 13:kill(s,roll(s));check(s);if(!s.win)test(s,true);break;
 case 14:draw(s,p,indices.length);break;
 case 15:need(s,2);s.drawN=3;break;
 case 16:s.insured=true;break;
 case 17:p.shield++;break;
 case 18:replace(s,arg,true);break;
 case 19:if(u&&v)u.showID=v.showID=true;else replace(s,j);break;
 case 20:if(!u.bad)revive(s,u);break;
 }
}
const hand=(min,max=min)=>({min,max}), target=(targets,n=1)=>({targets,n}), choice=(values,labels)=>({values,labels});
function affordable(h,c){return h.length>=c.length&&[...suits].every(t=>count([...h],t)>=count([...c],t))}
function menu(s,i){
 if(s.win||!s.P[i])return[];
 const p=s.P[i],a=living(s).map(p=>p.i),other=a.filter(j=>j!==i),dead=s.P.filter(p=>p.dead).map(p=>p.i),q=s.queue[0],h=letters(p.h),n=h.length,actions=[];
 const add=(key,label,desc='',args={})=>{if((args.min||0)>n||args.targets?.length<args.n||args.values?.length===0||args.cost&&!affordable(h,args.cost))return;actions.push({key,label,desc,...args})};
 const skip=()=>add('skip','略過'),acc=()=>{if(!p.bad)add('accuse','指認背誓者','存活者匿名表決，至少半數同意才判定。通過後猜錯立即落敗。',target(other))};
 if(s.vote){
   const vote=s.vote;
   if(!p.dead&&vote.answers[i]===undefined){
    const desc=seat(vote.by)+' 指認 '+seat(vote.to)+'，需 '+vote.required+' 票通過。';
    add('yes','同意指認',desc);add('no','不同意指認',desc)
   }
   return actions
 }
 if(q){
 if(q.i!==i)return[];
 switch(q.k){
 case 'choose':for(const [j,k] of [s.fate[0],s.alt].entries())add('choose'+j,'選擇「'+fates[0][k]+'」',ft[0][k]);break;
 case 'offer':add('give','交會 · 贈牌','對方可以拒絕。',{...hand(1,Math.min(n,3)),...target(other)});skip();break;
 case 'accept':add('accept','接受贈牌',seat(q.from)+' 要給你 '+q.cards.length+' 張牌。');add('skip','拒絕');break;
 case 'balance':add('give','平衡 · 交牌','交給 '+seat(q.to),hand(Math.min(n,2)));break;
 case 'peek':add('peek','窺探','棄三張看一人戒律。',{...hand(3),...target(other)});skip();break;
 case 'secret':add('secret','力量 · 秘密棄牌','限 X，零至兩張。',{...hand(0,Math.min(2,xn(p))),only:'X'});break;
 case 'swap':{
  const source=s.pool.filter(x=>!x.up).map(x=>x.as);
  add('swap','盜命師 · 交換','僅顯示暗牌。選擇最多三張，或直接確認不交換。',{...hand(0,Math.min(3,n,source.length)),source});break
 }
 case 'accuse':acc();skip();break;
 case 'identify':add('identify','再公開一個身分','選一位玩家。',target(range(s.n).filter(j=>j!==q.exclude)));break;
 case 'guess':add('guess','孤傲 · 猜戒律','第 '+(q.guessed.length+1)+' / 3 人，可選死者。猜中任一條即算成功。',{
   ...target(range(s.n).filter(j=>i!==j&&!q.guessed.includes(j))),...choice(range(9),vows)
 });break;
 }
 return actions
 }
 if(p.dead)return[];
 if(s.phase==='pass'){
 if(!s.pass[i]&&n)add('pass','傳給下家','各自選牌，全部確認後同時傳給順時針下一位存活玩家。',hand(1,Math.min(n,2)));
 return actions
 }
 if(i!==s.active)return[];
 if(s.phase==='draw'){add('draw','抽 '+s.drawN+' 張','抽完後再選擇行動。');add('decline','不抽牌','直接進入行動階段。');return actions}
 if(s.phase==='trim'){add('trim','棄至 '+limit(p)+' 張','請選出超過上限的牌。',hand(n-limit(p)));return actions}
 if(s.phase!=='act')return[];
 add('pool','投入命運之影','每次 1–3 張，本輪前 '+faceUp(s)+' 張公開。',hand(1,Math.min(n,3)));
 add('extra','額外抽一張','花費一次行動。');
 for(let j=0;j<6;j++){
  const k=s.tarot[j],c=cost[k],o={cost:c,...(k===14?hand(1,n):hand(c.length))};
  if(!s.up[j]||k===21||k!==14&&s.used[j]>=(s.n>=6?2:1))continue;
  if([0,1,6].includes(k)||k===19&&[17,18,19].every(t=>s.tarot.some((v,i)=>v===t&&s.up[i])))Object.assign(o,target(a,2));
  if(k===18){
   const slots=range(6).filter(j=>!s.up[j]||s.tarot[j]!==21);
   Object.assign(o,choice(slots,slots.map(j=>(j+1)+' · '+(s.up[j]?arc[s.tarot[j]]:'蓋牌'))))
  }
  if([5,8,9,20].includes(k))Object.assign(o,target(k===20?dead:a));
  if(k===2){let f=range(3).filter(t=>!s.open[t]);Object.assign(o,choice(f,f.map(t=>chapters[t])))}
  add('arc'+j,'啟示 · '+arc[k],effect[k],o)
 }
 add('A','洞悉戒律','私看一人的戒律。',{cost:'AAA',...hand(3),...target(other)});
 add('B','重抽五張','支付 BB，丟棄剩餘手牌後抽五張。',{cost:'BB',...hand(2)});
 const hidden=range(6).filter(j=>!s.up[j]&&j!==s.blocked);
 if(!sloth(s).length||sloth(s).includes(i))add('C','翻開啟示','選一個蓋牌位置。',{cost:'CCC',...hand(3),...choice(hidden,hidden.map(j=>['下弧左','下弧中','下弧右'][j-3]))});
 if(s.pool.some(c=>!c.up))add('D','照亮資源','公開池中最早的兩張暗牌。',{cost:'DDD',...hand(3)});
 if([...suits].some(t=>count([...h],t)>=2))add('sac','獻祭','相同兩張換一張公開萬用牌，驗池時自動補足 A–D 缺口。',{...hand(2),pair:true});
 if(p.r===2&&!p.once&&s.pool.some(x=>!x.up))add('thief','盜命師 · 看牌',ability[2]);
 if(p.r===3&&!p.woven&&s.bin.length>=2&&Math.max(0,2-n+xn(p))+Math.max(0,2-s.bin.filter(id=>suit(id)!=='X').length)<=1)add('weave','編織者 · 交換',ability[3],{...hand(2),source:s.bin.map(suit)});
 if(p.r===5&&!p.once)add('revive','復甦師 · 復活',ability[5],target(dead));
 if(s.hadDeath&&!s.open[2])acc();
 return actions
}
function valid(a,h,m){
 if(!a||!m)return false;
 const {cards=[],targets=[],src=[],arg}=m;
 const set=(arr,n,fn)=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.length===n&&arr.every(x=>Number.isInteger(x)&&fn(x));
 if(!Array.isArray(cards)||cards.length<(a.min||0)||cards.length>(a.max||0)||!set(cards,cards.length,x=>x>=0&&x<h.length)||!set(targets,a.n||0,x=>a.targets.includes(x))||!set(src,a.source?cards.length:0,x=>x>=0&&x<a.source.length)||a.values&&!a.values.includes(arg))return false;
 const l=cards.map(x=>h[x]);return (!a.cost||affordable(l,a.cost))&&(!a.only||l.every(x=>x===a.only))&&(!a.pair||l[0]===l[1])&&
  (a.key!=='weave'||count(l,'X')+src.filter(i=>a.source[i]==='X').length<=1)
}
function judge(s,i,to){
 const u=s.P[to];
 if(!u.bad){end(s,true,'指認錯誤');return}
 u.showID=true;u.shield=0;kill(s,u);say(s,seat(i)+' 成功指認 '+seat(u.i)+'。');
 s.queue=s.queue.filter(j=>j.i!==u.i);s.queue.unshift({k:'identify',i,exclude:u.i})
}
function act(s,i,m){
 if(!m||!Number.isInteger(i)||!s.P[i]||s.win)return false;
 const since=s.vote?s.vote.rev:s.phase==='pass'&&m.key==='pass'?s.passRev:null;
 const simultaneous=since!=null&&Number.isInteger(m.rev)&&m.rev>=since&&m.rev<=s.rev;
 if(!simultaneous&&m.rev!==s.rev)return false;
 const p=s.P[i],a=menu(s,i).find(o=>o.key===m.key);
 if(!valid(a,letters(p.h),m))return false;
 if(s.vote){
  const ballot=s.vote;
  s.rev++;s.event={type:'vote',seq:s.rev,actor:-1};
  ballot.answers[i]=m.key==='yes';
  const pending=living(s).find(p=>ballot.answers[p.i]===undefined);
  if(pending){s.queue[0].i=pending.i;return true}
  s.queue.shift();delete s.vote;
  const votes=Object.values(ballot.answers).filter(Boolean).length;
  say(s,'匿名表決結果　'+votes+' 票同意，須 '+ballot.required+' 票。');
  if(votes>=ballot.required)judge(s,ballot.by,ballot.to);
  else {say(s,'指認未通過，身分不公開。');after(s)}
  return true
 }
 const {key:k,arg,cards:c=[],targets:t=[],src=[]}=m,q=s.queue.shift(),u=s.P[t[0]];
 s.rev++;s.event={actor:i,type:'move',seq:s.rev};
 if(k==='accuse'){
  if(!q)s.left--;
  const alive=living(s);
  s.vote={by:i,to:u.i,answers:{[i]:true},required:Math.ceil(alive.length/2),rev:s.rev};
  s.queue.unshift({k:'vote',i:alive.find(p=>p.i!==i).i});
  say(s,seat(i)+' 指認 '+seat(u.i)+'，請存活玩家匿名表決。');return true
 }
 if(q){
  switch(k){
  case 'choose1':s.fate[0]=s.alt;break;
  case 'give':if(q.k==='balance')s.P[q.to].h.push(...take(p.h,c));else s.queue.unshift({k:'accept',i:u.i,from:i,cards:c});break;
  case 'accept':p.h.push(...take(s.P[q.from].h,q.cards));break;
  case 'peek':discard(s,p,c);tell(p,seat(u.i)+' 戒律為 '+names(u));break;
  case 'secret':p.hiddenSize=true;s.hiddenBin=true;discard(s,p,c);break;
  case 'identify':u.showID=true;break;
  case 'guess':
   if(!u.v.includes(arg))kill(s,p);
   else {q.guessed.push(u.i);if(q.guessed.length<3)s.queue.unshift(q)}
   break;
  case 'swap':for(const [j,index] of src.entries()){
   const cell=s.pool.filter(x=>!x.up)[index],id=p.h[c[j]];
   p.h[c[j]]=cell.ids[0];s.bin.push(...cell.ids.slice(1));cell.ids=[id];cell.as=suit(id)
  }break;
  }
  if(q.k==='choose'){if(vow(s,p,1))kill(s,p);check(s);if(!s.win&&s.P[s.active].dead)after(s);return true}

  after(s);return true
 }
 if(k==='pass'){s.pass[i]=c;passDone(s);return true}
 if(k==='trim'){
  discard(s,p,c);s.phase='act';s.left=0;
  if(s.restart){s.restart=false;check(s);if(!s.win)cycle(s)}
  else after(s);
  return true
 }
 if(s.phase==='draw'){if(k==='draw')draw(s,p,s.drawN);s.phase='act';after(s);return true}
 s.left--;
 const skill=['A','B','C','D','sac','thief','weave','revive'].includes(k);
 if(skill&&s.ch===0&&vow(s,p,1)&&p.r!==0){kill(s,p);if(p.dead){after(s);return true}}
 if(['A','B','C','D'].includes(k)){discard(s,p,c,false);say(s,seat(i)+' 使用「'+a.label+'」。')}
 if(k.startsWith('arc'))magic(s,p,+k[3],t,arg,c);
 else switch(k){
 case 'extra':draw(s,p,1);p.extra++;say(s,seat(i)+' 額外抽一張。');break;
 case 'pool':case 'sac':{
  const ids=take(p.h,c),sac=k==='sac';
  if(vow(s,p,8)&&!letters(ids).includes('X'))kill(s,p);
  let event=[];for(const z of sac?[ids]:ids.map(id=>[id])){
   const cell={ids:z,as:sac?'*':suit(z[0]),up:sac||s.pool.length<faceUp(s)};
   event.push(cell.up?cell.as:'?');s.pool.push(cell)
  }
  s.event.type='pool';s.event.cards=event;
  say(s,seat(i)+(sac?' 獻祭 ':' 投入 ')+event.join(' '));check(s);test(s);break
 }
 case 'A':tell(p,seat(u.i)+' 戒律為 '+names(u));break;
 case 'B':p.hiddenSize=false;discard(s,p,range(p.h.length));draw(s,p,5);break;
 case 'C':reveal(s,p,arg);break;
 case 'D':s.pool.filter(x=>!x.up).slice(0,2).forEach(x=>x.up=true);break;
 case 'thief':p.once=true;s.queue.push({k:'swap',i});break;
 case 'weave':{p.woven=true;const out=take(p.h,c),inc=take(s.bin,src);s.bin.push(...out);p.h.push(...inc);say(s,'編織者以 '+letters(out)+' 換回 '+letters(inc));break}
 case 'revive':p.once=true;revive(s,u);break
 }
 after(s);return true
}
function view(s,i=-1){
 const p=s.P[i],a=s.queue[0],turn=s.win||s.vote?-1:a?a.i:s.phase==='pass'?-1:s.active;
 const owners=sloth(s);
 const v={id:'fate',rev:s.rev,round:s.history.length+Number(!s.win),history:s.history.map(row=>row.slice()),
 totals:range(s.n).map(i=>s.history.reduce((sum,row)=>sum+row[i],0)),
 tally:s.tally||null,faceUp:faceUp(s),sloth:owners,
 vote:s.vote?{by:s.vote.by,to:s.vote.to,required:s.vote.required,received:Object.keys(s.vote.answers).length,total:living(s).length}:null,
 ch:s.ch,turn:s.turn,max:maxTurn(s),need:s.need.slice(),goal:goal(s),fail:s.fail,insured:s.insured,phase:s.phase,active:turn,win:s.win,up:s.up.slice(),blocked:s.blocked,cap:s.n>=6?2:1,used:[...s.used],event:s.event||null,log:s.log.slice(),deck:s.deck.length,bin:s.hiddenBin?-1:s.bin.length,
 pool:s.pool.map(x=>x.up?x.as:'?'),tarot:s.tarot.map((k,j)=>s.up[j]?k:-1),fate:s.fate.map((k,j)=>s.open[j]?k:-1),
 P:s.P.map(q=>({i:q.i,r:q.r,dead:q.dead,size:q.hiddenSize&&i!==q.i?-1:q.h.length,shield:q.shield,id:q.showID||s.win?(q.bad?'背誓者':'戒律者'):'',v:q.shown?names(q):[...new Set([q.publicV,...(owners.includes(q.i)?[3]:[])])].filter(k=>k!=null).map(k=>vows[k]).join('、'),done:s.phase==='pass'&&!!s.pass[q.i]})),avatarEffects:{}};
 for(const q of s.P)v.avatarEffects[q.i]=s.win?.winners.includes(q.i)?'winner':q.dead?'eliminated':q.i===turn?'turn':q.shield?'shield':'';
 if(p)Object.assign(v,{me:i,hand:letters(p.h),bad:p.bad,vows:p.v.slice(),free:!bound(s,p),notes:p.notes.slice(),moves:menu(s,i),left:s.left,extra:p.extra,opened:p.opened,limit:limit(p)});
 return v
}
function bot(v){
 const a=v.moves;if(!a?.length)return null;
 const h=[...v.hand],has=k=>a.find(o=>o.key===k),vow=i=>!v.free&&v.vows.includes(i);
 const dagger=count(h,'X'),total=v.pool.length,bad=v.bad,secret=count(v.pool,'?'),limit=vow(2)?2:0;
 const magic=id=>a.find(o=>o.key.startsWith('arc')&&v.tarot[+o.key[3]]===id);
 const forbid=vow(1)&&v.ch===0&&v.P[v.me].r!==0;
 const losing=v.turn+1>=v.max||v.fail>=2, exposed=v.P.find(p=>p.id==='背誓者'&&!p.dead);
 // Seats share a convention for which suit to aim for next. No bot sees another hand.
 const left=v.need.map((n,i)=>Math.max(0,n-count(v.pool,suits[i])));
 const wanted=[];
 const filled=secret+count(v.pool,'*');
 for(let j=0;j<filled+4;j++){
  let i=left.indexOf(Math.max(...left));
  if(j>=filled)wanted.push(suits[i]);
  left[i]--;
 }
 let o=has('draw')||has('skip')||a[0];
 let selected=null,targets;
 if(has('yes'))o=v.P[v.vote.to].id==='背誓者'||(bad&&v.vote.to!==v.me)?has('yes'):has('no');
 else if(has('accuse')&&exposed){o=has('accuse');targets=[exposed.i]}
 else if(has('pool')){
  const can=has('pool'),capacity=Math.min(can.max,h.length-limit);
  const eligible=o=>o&&h.length-(o.min||0)>=limit?o:null;
  const priest=eligible(magic(3)),sun=eligible(magic(19));
  const death=eligible(magic(13)),seen=eligible(magic(11)),star=eligible(magic(17)),tower=eligible(magic(16));
  const thief=!forbid&&secret>=2&&has('thief');
  let high=(!bad&&dagger>=2)||(bad&&dagger>=4);
  if(vow(5)&&v.ch<2&&v.extra<1||capacity<=0||bad&&dagger>=4)o=has('extra');
  else if(!bad&&!forbid&&has('revive')&&v.P.some(p=>p.dead&&p.id!=='背誓者')){
   o=has('revive');targets=[v.P.find(p=>p.dead&&p.id!=='背誓者').i]
  }
  else if(!bad&&magic(12))o=magic(12);
  else if(!bad&&death&&(losing||v.ch===2||total===0))o=death;
  else if(!bad&&sun)o=sun;
  else if(!bad&&seen)o=seen;
  else if(!bad&&priest&&(total===0||v.goal-total>=8||losing))o=priest;
  else if(!bad&&vow(3)&&v.ch===2&&!v.opened&&has('C'))o=has('C');
  else if(!bad&&tower&&v.fail>=1&&!v.insured)o=tower;
  else if(!bad&&star&&v.P[v.me].shield===0&&v.ch===2)o=star;
  else if(!bad&&thief&&v.goal-total<=6)o=thief;
  else if(!bad&&has('D')&&secret>1&&!forbid&&v.goal-total>2&&!losing&&h.length-limit>=3)o=has('D');
  else if(!bad&&!forbid&&has('C')&&!vow(3)&&h.length>=limit+3&&v.turn<3&&!losing)o=has('C');
  else if(!bad&&high&&magic(14)&&!(vow(6)&&v.ch<2))o=magic(14);
  else if(bad&&magic(15)&&!vow(1))o=magic(15);
  else if(vow(8)&&!dagger)o=has('extra');
  else if(bad&&total>=v.faceUp&&dagger){o=can;selected=[h.indexOf('X')]}
  else if(bad&&v.turn%2===0&&h.length<6)o=has('extra');
  else {
   o=can;
   let out=[];
   if(vow(8))out.push(h.indexOf('X'));
   if(!bad){
    for(const t of wanted){
     if(out.length>=capacity)break;
     let j=h.findIndex((k,i)=>k===t&&!out.includes(i));
     if(j<0)break;
     out.push(j)
    }
    if(!out.length&&!forbid&&has('sac')&&h.length>=2+limit){
     let t=[...suits].find(t=>t!==wanted[0]&&count(h,t)>1);
     if(t){o=has('sac');out=[h.indexOf(t),h.lastIndexOf(t)]}
    }
    if(o===can&&out.length<capacity){
      let target=losing?3:v.ch===2||v.P.length<=5?2:1;
      for(const t of wanted.concat([...suits.slice(0,4)].sort((x,y)=>count(h,y)-count(h,x)))){
       if(out.length>=capacity||out.length>=target)break;
       let j=h.findIndex((k,i)=>k===t&&!out.includes(i));
       if(j>=0)out.push(j)
      }
    }
   }else if(!out.length){
    let j=h.findIndex(t=>t!=='X'&&t!==wanted[0]);if(j<0)j=0;out.push(j)
   }
   selected=out;if(!selected.length)o=has('extra')
  }
 }
 let rank=h.map((x,i)=>i).sort((i,j)=>{
  const score=x=>x==='X'?(bad||vow(4)&&dagger===1?-5:7):count(h,x)-(x===wanted[0]?2:0);
  return score(h[j])-score(h[i])
 });
 const m={key:o.key,rev:v.rev,cards:[],targets:targets||o.targets?.slice(0,o.n)||[],src:[]};
 if(o.values)m.arg=o.values[0];
 if(o.key==='pass'){
  // Pass a second surplus card only if we can spare it. Keep a useful X.
  const second=h[rank[1]], spare=second==='X'?!bad&&!(vow(4)&&dagger===1):
    second!==wanted[0]&&(count(h,second)>1||h.length>=v.limit);
  const protect=vow(5)?5:vow(2)?4:3;
  m.cards=rank.slice(0,o.max===2&&h.length>protect&&spare?2:1)
 }else if(o.key==='swap'){
  const t=o.source.slice(),left=v.need.map((n,i)=>n-count(t,suits[i])-count(v.pool,suits[i]));
  for(const j of rank.slice().reverse()){
   if(m.src.length>=o.max)break;
   let k=suits.indexOf(h[j]);if(k>=4||left[k]<=0)continue;
   const i=t.findIndex((x,r)=>!m.src.includes(r)&&x!=='X'&&left[suits.indexOf(x)]<0);
   if(i<0)continue;
   m.src.push(i);m.cards.push(j);left[suits.indexOf(t[i])]++;left[k]--
  }
 }else if(selected)m.cards=selected;
 else if(o.key==='secret')m.cards=rank.filter(i=>h[i]==='X').slice(0,v.bad?0:o.max);
 else if(o.key.startsWith('arc')&&v.tarot[+o.key[3]]===14)m.cards=rank.filter(i=>h[i]==='X');
 else if(o.cost){let need=[...o.cost];h.forEach((t,i)=>{const j=need.indexOf(t);if(j>=0){need.splice(j,1);m.cards.push(i)}})}
 else m.cards=rank.slice(0,o.min||0);
 return m
}
function invariant(s,n){
 const cards=[...s.deck,...s.bin,...s.pool.flatMap(x=>x.ids),...s.P.flatMap(p=>p.h)];
 return s.n===n&&s.P.length===n&&cards.length===180&&new Set(cards).size===180&&cards.every(i=>Number.isInteger(i)&&i>=0&&i<180)&&new Set([...s.tarot,...s.arcDeck]).size===22&&s.ch>=0&&s.ch<=2
}
return {start,view,act,bot,score,nextGame,valid,invariant,resource,suits,role,ability,vows,vowsText,arc,effect,cost,fates,ft,chapters,shuffle,goal}
})();
if(typeof module!=='undefined')module.exports=FATE;
