import {playTally} from './tally.mjs';
import {makeRoom,roman,printURL,tarotPrint,fatePrint} from './room.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const B=(id,title,cls='',off=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+title+'</button>';
const sel=x=>x?'sel':'',line=(x,cls='')=>'<div class="line '+cls+'">'+x+'</div>',gap='<div class="gap"></div>',split='<div class="split"></div>',C=['#73e0c8','#f6bc71','#d4afff','#96caff','#ff9684'];
export function mount(root,F,load,driver){
 root.className='fate';root.innerHTML='<div class="set"></div><div class="surface"></div>';
 const el=root.children[0],ui=root.children[1];let room,playing=!!driver,game,v,n=4,av=0,dialog='',draft=null,m={},cam=0,quiet=false,low=false,mute=false,timer,context,hidden=false,dead=false,flat=false,warning='',speed=840,help=false;
 let endTally=null,pending=null;
 quiet=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const ids=['fox','owl','raccoon'],names=['狐狸','貓頭鷹','浣熊'];
 function audio(t){
  if(mute||!context||context.state!=='running')return;
  const len=t?.17:.065,b=context.createBuffer(1,Math.floor(context.sampleRate*len),context.sampleRate),wave=b.getChannelData(0);
  for(let i=0;i<wave.length;i++){const f=i/wave.length;wave[i]=(Math.random()-.5)*.38*Math.exp(-f*8)+Math.sin(i*830/context.sampleRate)*.16*Math.exp(-f*14)}
  const src=context.createBufferSource(),l=context.createBiquadFilter();l.frequency.value=t?1750:950;src.buffer=b;src.connect(l);l.connect(context.destination);src.start()
 }
 function fallback(){if(dead)return;flat=true;if(room)room.dispose();room=null;show()}
 try{room=makeRoom(el,load,F,x=>{if(!dialog&&playing){if(x.startsWith('hand'))handle('h'+x.slice(4));else{dialog='read'+x;show()}}});room.quiet(quiet);room.init.catch(fallback)}catch(e){console.warn('3D',e.message);flat=true}
 function label(i){return (i+1)+' 號 '+escape(v.names[i]||'')}
 const print=(key,name='',cls='print')=>'<img draggable="false" class="'+cls+'" src="'+printURL(key)+'" alt="'+name+'">';
 function card(t,i,active,prefix='c'){const j=F.suits.indexOf(t);return '<button style="--s:'+C[j]+'" class="rc '+sel(active)+'" data-do="'+prefix+i+'" title="'+t+' '+F.resource[j]+'">'+print('resource-'+t,t+' '+F.resource[j],'mini')+'<b>'+t+'</b><span>'+F.resource[j]+'</span></button>'}
 function showHand(d=false){return '<div class="hand">'+[...v.hand].map((t,i)=>card(t,i,d&&m.cards.includes(i),d?'c':'h')).join('')+'</div>'}
 function roster(){return v.P.map(p=>'<div class="row '+(p.dead?'dead':p.i===v.active?'now':'')+'"><b>'+(p.i+1)+'</b><span>'+escape(v.names[p.i])+'　'+F.role[p.r]+'</span><small>'+(p.dead?'死亡':p.done?'已傳':p.size<0?'保密':p.size+' 張')+'</small></div>'+(p.id||p.v?'<small>'+[p.id,p.v].filter(Boolean).join(' ｜ ')+'</small>':'')).join('')}
 function setup(){
 return '<div class="deck panel"><div class="overline">暮光油畫　·　觀星臺　Ⅲ</div><h1>命運三部曲</h1><p class="dim">守住你的戒律，讓三張命運依序開啟。小心，有人正把匕首藏進池裡。</p>'+split+
 line('<span>練習人數</span><select aria-label="練習人數">'+[4,5,6,7,8].map(i=>'<option '+(n===i?'selected':'')+' value="'+i+'">'+i+' 人</option>').join('')+'</select>','between')+gap+
 line(names.map((name,i)=>B('av'+i,'<b>'+['狐','鴞','浣'][i]+'</b>'+name,'avatar '+sel(i===av))).join(''))+gap+
 B('start','與 '+(n-1)+' 名電腦玩家入座','wide gold')+'</div><div class="foot">拖曳轉動　·　滾輪縮放　·　L 環顧　·　空白鍵切換視角</div>'
 }
 function modal(title,content){return '<div class="shade"><section class="dialog panel" role="dialog" aria-label="'+title+'">'+line('<h2>'+title+'</h2>'+B('close','關閉'),'between')+split+content+'</section></div>'}
 function moves(){
 if(draft){
 let a=draft;const ok=F.valid(a,[...v.hand],m);
 const hint=a.cost?'支付 '+(a.cost==='**'?'任意兩張':a.cost):a.min!=null?'選 '+a.min+(a.max!==a.min?'–'+a.max:'')+' 張牌':'';
 let content='<p>'+a.desc+'</p>'+(a.max!=null?'<strong>'+hint+'　·　已選 '+m.cards.length+'</strong>'+showHand(true):'');
 if(a.key==='pass'&&m.cards.length){
  const next=Array.from({length:v.P.length-1},(_,j)=>v.P[(v.me+j+1)%v.P.length]).find(p=>!p.dead);
  if(next)content+='<p>傳給 '+label(next.i)+'　·　傳出後剩 '+(v.hand.length-m.cards.length)+' 張，另收上家傳牌。</p>';
 }
 if(a.key==='pool'||a.key==='sac'){
  const num=a.key==='sac'?Number(m.cards.length===2):m.cards.length;
  const shown=a.key==='sac'?num:Math.min(num,Math.max(0,v.faceUp-v.pool.length));
  content+='<p>公開 '+shown+' 張　·　蓋住 '+(num-shown)+' 張　·　'+(num+v.pool.length>=v.goal?'投入後立即驗池':'再 '+(v.goal-v.pool.length-num)+' 張驗池')+'</p>'
 }
 if(a.targets)content+=gap+'選擇 '+a.n+' 位玩家'+line(a.targets.map(i=>B('to'+i,label(i)+(v.P[i].dead?'（死亡）':''),sel(m.targets.includes(i)))).join(''));
 if(a.values)content+=gap+line(a.values.map((x,j)=>B('arg'+x,a.labels[j],sel(x===m.arg))).join(''));
 if(a.source)content+=gap+'選擇相同張數的'+(a.key==='weave'?'棄牌':'池中暗牌')+'<div class="stack">'+line(a.source.map((t,i)=>B('src'+i,t+' · '+(i+1),sel(m.src.includes(i)))).join(''))+'</div>';
 if(['A','B','C','D','sac','thief','weave','revive'].includes(a.key)&&!v.free&&v.ch===0&&v.vows.includes(1)&&v.P[v.me].r!==0)content+='<p>此舉會違反「嫉妒」。</p>';
 return modal(a.label,content+split+line(B('actions','返回')+B('commit',a.key==='pass'?'確認傳出 '+m.cards.length+' 張':'確認'+(a.key==='pool'?'投入':'行動'),'gold',!ok),'between'))
 }
 return modal('選擇行動',v.moves.map((a,j)=>B('move'+j,'<div>'+a.label+(a.cost?'　<span class="reserve">'+a.cost+'</span>':'')+'</div><small>'+a.desc+'</small>','choice'+(a.key==='accuse'?' warn':''))).join(''))
 }
 function read(id){
 let j=+id.slice(1),k;
 if(id[0]==='t'){k=v.tarot[j];let act=v.moves?.findIndex(a=>a.key==='arc'+j);
 return modal(k<0?'尚未開啟':roman[k]+' · '+F.arc[k],print(tarotPrint(k),k<0?'啟示牌背':F.arc[k])+(k<0?'<p>'+(j===v.blocked?'這張啟示已被遮蔽。':'支付三張 C 使用「翻開啟示」。')+'</p>'+ (v.moves?.some(a=>a.key==='C'&&a.values.includes(j))?B('rev'+j,'翻開這張啟示','gold'):''):'<p>'+F.effect[k]+'</p><p>費用　'+(F.cost[k]==='**'?'任意兩張':F.cost[k]||'無')+'　｜　本輪 '+v.used[j]+' / '+(k===14?'∞':v.cap)+'</p>'+(act>=0?B('move'+act,'發動啟示','gold'):'<small>目前無法發動</small>')))}
 if(id[0]==='f'){k=v.fate[j];return modal(roman[j+1]+' · '+F.chapters[j],print(fatePrint(j,k),k<0?F.chapters[j]:F.fates[j][k])+(k<0?'<p>命運尚未揭曉。</p>':'<h3>'+F.fates[j][k]+'</h3><p>'+F.ft[j][k]+'</p>'))}
 return modal('命運之影','<p>池中　'+(v.pool.map(x=>x==='*'?'✦ 萬用':x).join(' · ')||'尚無資源')+'</p><p>本輪前 '+v.faceUp+' 張公開。收集 '+v.goal+' 張就驗池。萬用牌自動補缺，匕首滿三張即失敗。</p>牌庫 '+v.deck+' 張　｜　棄牌 '+(v.bin<0?'保密':v.bin+' 張')+gap+(v.tally?B('replay','重播上次結算','gold'):B('sample','預覽結算動畫')))
 }
 function scores(){
  const rows=v.P.slice().sort((p,q)=>v.totals[q.i]-v.totals[p.i]||p.i-q.i);
  const best=v.history.length===3?'<h3>總冠軍　'+rows.filter(p=>v.totals[p.i]===v.totals[rows[0].i]).map(p=>label(p.i)).join('、')+'</h3>':'';
  return best+'<table class="ft-scores"><thead><tr><th>玩家</th><th>一</th><th>二</th><th>三</th><th>累計</th></tr></thead><tbody>'+
    rows.map(({i})=>'<tr><th>'+label(i)+'</th>'+[0,1,2].map(j=>'<td>'+(v.history[j]?.[i]??'–')+'</td>').join('')+'<td>'+v.totals[i]+'</td></tr>').join('')+
    '</tbody></table><small>戒律者勝利 +1，自己存活 +2。每名同伴存活 +1、死亡 −2，輸贏皆計。背誓者只在獲勝時得 5 分，另加全場死亡人數。</small>'
 }
 function results(){
  const last=v.history.length===3;
  const action=last?(driver?(v.host?B('lobby','返回大廳','gold'):'等待房主返回大廳'):B('new','再玩一次','gold')):
    !driver||v.host?B('nextGame','開始第 '+(v.round+1)+' 局','gold'):'等待房主開啟下一局';
  return modal('第 '+v.round+' 局 · '+(v.win.bad?'背誓者':'戒律者')+'勝利','<p>'+v.win.reason+'</p>'+scores()+gap+
    line((v.tally?B('replay','重播結算'):'')+action,'between')+split+roster())
 }
 function popup(){
 if(dialog.startsWith('read'))return read(dialog.slice(4));
 if(dialog==='actions')return moves();
 if(dialog==='me'){const p=v.P[v.me];return modal('你的秘密','<h3>'+(v.bad?'背誓者':'戒律者')+' · '+F.role[p.r]+'</h3><p>'+F.ability[p.r]+'</p><p>'+(v.bad?'阻止開池、消滅戒律者或湊齊五張 X。':'開啟三張命運並存活，或找出背誓者。')+'</p>'+split+
 v.vows.map(i=>'<strong>'+F.vows[i]+(v.free?' · 免除':'')+'</strong><p>'+F.vowsText[i]+'</p>').join('')+'本輪額外抽牌 '+v.extra+' 次　·　手牌上限 '+v.limit+split+v.notes.map(x=>'<p>'+x+'</p>').join(''))}
 if(dialog==='scores')return modal('三局計分',scores());
 if(dialog==='log')return modal('公開紀錄',(v.tally?B('replay','重播上次結算'):'')+v.log.map(x=>'<p>'+x+'</p>').join(''));
 if(dialog==='seats')return modal('圍桌玩家',roster());
 if(dialog==='settings')return modal('牌桌設定',line(B('mute',mute?'開啟音效':'關閉音效')+B('quiet',quiet?'恢復動作':'減少動作')+B('low',low?'提高畫質':'節能模式'))+gap+line(B('reset','鏡頭歸位')+B('clear','隱藏介面')+(!driver?B('speed',speed<500?'一般速度':'加快電腦回合')+B('again','重新開局','warn'):(v.host?B('lobby','返回大廳'):'<small>等待房主返回大廳</small>')))+gap+'<small>空白鍵切換視角，L 環顧，H 切換介面，Esc 返回。遊戲以你的視角排列，上弧為最初公開的三張。</small>');
 if(dialog==='exit')return modal('結束對局','<p>所有人將返回大廳，未完成的三局計分將一併結束。</p>'+B('exitNow','確認結束','warn'));
 if(dialog==='again')return modal('離開本局','<p>本次練習進度會清除。</p>'+B('new','回到觀星臺','gold'));
 if(dialog==='guide')return modal('遊戲規則',B('sample','預覽結算動畫')+gap+
 '<h3>三局累計</h3><p>每局重新發身分、角色和戒律。4–6 人有一位背誓者，7–8 人有兩位。戒律者須存活並完成三輪命運，或除去所有背誓者。背誓者阻止命運、殺光戒律者，或一人持有五張 X 即勝。一般戒律者持有三張 X 會死亡。</p>'+
 '<h3>輪到你時</h3><p>先選擇是否抽牌，再做一項行動。通常結束時留七張。全員結束後，每人自行選 1–2 張，同時傳給順時針下一位存活玩家。只有一張就傳一張，空手自動略過。</p>'+
 '<h3>命運之影</h3><p>投入 1–3 張。第一輪公開前四張，往後公開前「人數＋4」張。第一輪每項需求為 3（四人為 2），第二輪為人數減二，第三輪各擲一顆六面骰再加二。四項需求總和加上人數減一，即為驗池門檻。</p>'+
 '<p>任一資源不足或 X 達三張即失敗。清空牌池，各需求減一並從第 1 回合重啟，已用技能、啟示與戒律紀錄保留。第三敗或耗盡 5、7、9 回合時背誓者獲勝。高塔增加一次機會。四、五人第一輪第二敗後強制開啟命運。換輪時重抽原手牌張數。</p>'+
 '<h3>匿名指認</h3><p>出現死亡後、第三張命運開啟前，戒律者可指認一人，提案人自動同意。存活者至少半數同意才判定。未通過不公開身分，通過後猜錯立即落敗，猜對則殺死目標並再公開一人身分。</p>'+
 '<h3>戒律與角色</h3><p>第三輪公開「怠惰」，有持有者存活時只有其本人可翻開啟示，發動已翻開的牌不受限。「孤傲」猜三位不同玩家各一條戒律，可選死者。「暴食」第一、二輪各須額外抽牌一次，所有輪末至少留四張。</p>'+
 '<p>盜命師全局一次，可交換至多三張暗牌。編織者每輪用兩張手牌交換兩張棄牌，合計最多一張 X。苦行者多一條戒律，手牌上限九張，四張 X 才會死亡。</p>'+
 '<h3>資源技能</h3><p>AAA 私看一人的戒律，BB 棄手牌重抽五張，CCC 翻開一張啟示，DDD 公開兩張池中暗牌。兩張相同牌可獻祭為一張公開萬用牌，驗池時自動補足 A 至 D。</p>'+
 '<h3>啟示</h3><p>四、五人每輪一次，六人以上每輪兩次，節制不限次數。</p>'+F.arc.map((x,i)=>'<p><strong>'+roman[i]+' '+x+'　'+(F.cost[i]||'')+'</strong><br>'+F.effect[i]+'</p>').join(''));
 if(dialog==='win'&&v.win)return results();
 return ''
 }
 function show(){
 if(dead||!v)return;
 if(flat)el.innerHTML='<div class="fallback">'+[0,1,2,6,7,8,3,4,5].map(i=>i<6?B('readt'+i,print(tarotPrint(v.tarot[i]),v.tarot[i]<0?'啟示牌背':F.arc[v.tarot[i]],'flatcard')):B('readf'+(i-6),print(fatePrint(i-6,v.fate[i-6]),v.fate[i-6]<0?F.chapters[i-6]:F.fates[i-6][v.fate[i-6]],'flatcard'))).join('')+'</div>';
 if(hidden){ui.innerHTML=B('clear','顯示介面');return}
 const top='<header class="line top between"><div class="logo">FATE<i>觀星臺</i></div>'+line((flat?'':B('camera',['俯視','近看','入座','入座'][cam])+B('look',cam===3?'返回':'環顧'))+(playing?B('seats','玩家')+B('scores','分數')+B('log','紀錄'):'')+B('guide','規則')+B('settings','設定')+(driver&&v.host?B('lobby','回大廳','returnroom'):''))+'</header>';
 if(!playing){ui.innerHTML=top+setup()+popup();return}
 const st='<div class="panel status"><small>第 '+v.round+' / 3 局</small><h3>'+roman[v.ch+1]+'　'+F.chapters[v.ch]+'　<small>'+v.turn+' / '+v.max+' 回合</small></h3><div class="split"></div>'+line(v.need.map((x,i)=>'<b style="color:'+C[i]+'">'+F.suits[i]+' '+x+'</b>').join(''),'between')+
 line('<small>命運之影</small><strong>'+v.pool.length+' / '+v.goal+'</strong>','between')+'<div class="meter"><div style="width:'+Math.min(100,v.pool.length/v.goal*100)+'%"></div></div>'+line('<small>失敗 '+v.fail+' 次</small>'+B('readpool','查看牌池'),'between')+'</div>';
 if(v.me==null){ui.innerHTML=top+st+'<div class="panel roster">'+roster()+'</div><div class="dock">'+line('觀戰中　'+(v.win?B('win','查看結局'):'')+(v.host?B('lobby','返回大廳'):'<small>等待房主返回大廳</small>'),'panel bar')+'</div>'+popup();return}
 const my=v.P[v.me],moves=v.moves,draw=moves.some(a=>a.key==='draw');
 let control=v.win?B('win','查看結局','gold'):v.vote?(moves.length?B('actions','匿名表決','gold'):'<small>等待投票 '+v.vote.received+' / '+v.vote.total+'</small>'):moves.length?(draw?B('skipdraw','不抽')+B('draw',moves[0].label,'gold'):B('actions',moves.length>1?'選擇行動':moves[0].label,'gold')):'<small>'+(my.dead?'等待復活':v.phase==='pass'?'等待其他人傳牌':v.active>=0?'等待 '+label(v.active):'結算中')+'</small>';
 ui.innerHTML=top+st+'<div class="panel roster">'+roster()+'</div><div class="dock">'+
 '<div class="msg">'+(warning||(v.vote?label(v.vote.by)+' 指認 '+label(v.vote.to)+' · 需 '+v.vote.required+' 票同意':v.log[0])||'')+'</div>'+showHand()+line(B('me',F.role[my.r]+' · 秘密')+'<small>'+v.hand.length+' / '+v.limit+' 張</small>'+control,'panel bar')+'</div>'+popup()
 }
 function animate(t,replay=false){
  if(endTally||!root.ownerDocument)return;
  clearTimeout(timer);
  room?.cover(true);
  endTally=playTally(root,t,F,{reduced:quiet,replay,sound:audio,done(){
   endTally=null;
   if(dead)return;
   room?.cover(false);
   const last=pending;pending=null;
   if(last)applyView(last,last.round!==v.round);
   tick()
  }})
 }
 function setView(view,initial=false){
  if(dead)return;
  if(v&&view.round!==v.round)initial=true;
  if(endTally){
   if(initial||v.me!==view.me){pending=null;endTally()}
   else if(!view.tally||view.tally.seq<=(pending||v).rev){pending=view;return}
   else endTally()
  }
  if(root.ownerDocument&&playing&&v&&!initial&&view.tally?.seq>v.rev&&view.me===v.me){
   // Hold the old table until the verdict. Later broadcasts replace the pending
   // view without resetting the animation or delaying server-side decisions.
   if(view.event?.type==='pool'&&view.event.seq===view.tally.seq){
    room?.update({...v,rev:view.rev,event:view.event,pool:v.pool.concat(view.event.cards)});
    audio(true)
   }
   pending=view;animate(view.tally);return
  }
  applyView(view,initial)
 }
 function applyView(view,initial=false){
  if(dead)return;
  if(initial||v&&v.me!==view.me){draft=null;dialog='';if(initial)hidden=false}
  if(v?.rev!==view.rev){
   if(dialog==='actions'&&!(view.phase==='pass'&&draft?.key==='pass'&&view.moves?.length)&&!(v?.vote&&view.vote&&view.moves?.length))dialog='';
   if(view.win){dialog='win';hidden=false}
   if(view.event?.type==='pool'&&view.tally?.seq!==view.rev)audio(true)
  }
  v=view;warning='';if(initial&&playing&&v.me!=null&&!v.win)dialog='me';
  if(dialog==='me'&&v.me==null)dialog='';
  room?.update(v,initial);show()
 }
 function tick(){
  clearTimeout(timer);if(driver||!playing||game.win||dead||endTally)return;
  let actor=game.queue[0]?.i??(game.phase==='pass'?game.P.find(p=>p.i&&!p.dead&&!game.pass[p.i])?.i:game.active);
  if(!actor)return;
  timer=setTimeout(()=>{let move=F.bot(F.view(game,actor));if(!F.act(game,actor,move))throw Error('電腦玩家操作失敗');sync()},speed)
 }
 function sync(initial=false){
  const data=F.view(game,0);data.names=data.P.map((_,i)=>i?'星使 '+i:'你');data.avatars=data.P.map((_,i)=>ids[(av+i)%3]);setView(data,initial);tick()
 }
 function preview(){draft=null;playing=false;clearTimeout(timer);game=F.start(n,212399);sync(true)}
 async function submit(move){
  dialog='';draft=null;move.rev=v.rev;show();
  if(driver){const r=await driver.play(move);if(r?.ok===false){warning=r.error||'牌局已更新。';show()}}
  else {if(!(move.key==='nextGame'?F.nextGame(game,move.rev):F.act(game,0,move))){warning='請重新選擇。';show()}else sync()}
 }
 function plan(a){draft=a;m={key:a.key,cards:[],targets:[],src:[]};if(a.values?.length===1)m.arg=a.values[0];dialog='actions'}
 function toggle(arr,i,max){if(arr.includes(i))arr.splice(arr.indexOf(i),1);else{if(arr.length>=max)arr.shift();if(max>0)arr.push(i)}}
 function handle(x){
 if(!x||endTally)return;
 if(!context&&globalThis.AudioContext)context=new AudioContext();context?.resume();audio(false);
 const num=Number(x.match(/\d+$/)?.[0]),matches=k=>x.startsWith(k)&&Number.isInteger(num);
 if(driver&&['start','new','again','speed','exitNow'].includes(x)&&!(x==='exitNow'&&v.host))return;
 if(x==='replay'&&v.tally){animate(v.tally,true);return}
 if(x==='sample'){
  animate({ch:0,turn:3,need:[2,2,2,2],goal:11,size:11,nums:[3,1,2,2,2],wild:1,bonus:[0,1,0,0],success:true},true);return
 }
 if(x==='nextGame'&&v.win&&(!driver||v.host)){submit({key:'nextGame'});return}
 if(x==='start'){playing=true;game=F.start(n);dialog='me';cam=0;room?.mode(cam);sync(true);return}
 else if(x==='new'){dialog='';preview();return}
 else if(matches('av')){av=num;preview();return}
 else if(x==='close')dialog='';
 else if(x==='clear'){dialog='';hidden=!hidden}
 else if(x==='look'){cam=cam===3?0:3;room?.mode(cam);dialog=''}
 else if(x==='camera'||x==='reset'){cam=x==='reset'||cam===3?0:(cam+1)%3;room?.mode(cam);dialog=''}
 else if(x==='low'){low=!low;room?.quality(low)}
 else if(x==='quiet'){quiet=!quiet;room?.quiet(quiet)}
 else if(x==='mute')mute=!mute;
 else if(x==='speed')speed=speed<500?840:190;
 else if(x==='actions'){draft=null;dialog=x;if(v.moves.length===1)plan(v.moves[0])}
 else if(x==='draw'||x==='skipdraw'){submit({key:x==='draw'?'draw':'decline'});return}
 else if(matches('move'))plan(v.moves[num]);
 else if(matches('rev')){plan(v.moves.find(o=>o.key==='C'));m.arg=num}
 else if(matches('to'))toggle(m.targets,num,draft.n);
 else if(matches('arg'))m.arg=num;
 else if(matches('src'))toggle(m.src,num,draft.max);
 else if(matches('c'))toggle(m.cards,num,draft.max);
 else if(matches('h')){const pool=v.moves.find(a=>a.key==='pool')||v.moves.find(a=>a.max>0);
  if(pool){plan(pool);m.cards=[num]}else warning='手牌 '+v.hand[num]+'　·　'+F.resource[F.suits.indexOf(v.hand[num])]}
 else if(x==='commit'&&draft&&F.valid(draft,[...v.hand],m)){submit(m);return}
 else if(x==='lobby'&&v.host){if(v.win&&v.history.length===3)driver?.leave();else dialog='exit'}
 else if(x==='exitNow'&&v.host)driver?.leave();
 else dialog=x;
 show()
 }
 root.onclick=e=>{const b=e.target.closest('[data-do]');if(b)handle(b.dataset.do);else if(e.target.classList.contains('shade'))handle('close')};
 root.onchange=e=>{if(!driver&&e.target.tagName==='SELECT'){n=+e.target.value;preview()}};
 const key=e=>{if(dead||endTally||e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==='Escape'&&dialog)handle('close');else if(e.code==='Space'&&!dialog&&e.target.tagName!=='BUTTON'){e.preventDefault();handle('camera')}else if(e.key==='Escape'&&cam===3)handle('reset');else if(e.code==='KeyL'&&!dialog&&!flat)handle('look');else if(e.code==='KeyH')handle('clear')};
 window.addEventListener('keydown',key);
 if(!driver)preview();
 return {setView,stop(){dead=true;pending=null;endTally?.();clearTimeout(timer);window.removeEventListener('keydown',key);context?.close();room?.dispose();root.remove()}}
}
