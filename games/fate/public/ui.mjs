import {makeRoom,roman,printURL,tarotPrint,fatePrint} from './room.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const B=(id,title,cls='',off=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+title+'</button>';
const sel=x=>x?'sel':'',line=(x,cls='')=>'<div class="line '+cls+'">'+x+'</div>',gap='<div class="gap"></div>',split='<div class="split"></div>',C=['#73e0c8','#f6bc71','#d4afff','#96caff','#ff9684'];
export function mount(root,F,load,driver){
 root.className='fate';root.innerHTML='<div class="set"></div><div class="surface"></div>';
 const el=root.children[0],ui=root.children[1];let room,playing=!!driver,game,v,n=4,av=0,dialog='',draft=null,m={},cam=0,quiet=false,low=false,mute=false,timer,context,hidden=false,dead=false,flat=false,warning='',speed=840,help=false;
 const ids=['fox','owl','raccoon'],names=['狐狸','貓頭鷹','浣熊'];
 function audio(t){
  if(mute||!context||context.state!=='running')return;
  const len=t?.17:.065,b=context.createBuffer(1,Math.floor(context.sampleRate*len),context.sampleRate),wave=b.getChannelData(0);
  for(let i=0;i<wave.length;i++){const f=i/wave.length;wave[i]=(Math.random()-.5)*.38*Math.exp(-f*8)+Math.sin(i*830/context.sampleRate)*.16*Math.exp(-f*14)}
  const src=context.createBufferSource(),l=context.createBiquadFilter();l.frequency.value=t?1750:950;src.buffer=b;src.connect(l);l.connect(context.destination);src.start()
 }
 function fallback(){if(dead)return;flat=true;if(room)room.dispose();room=null;show()}
 try{room=makeRoom(el,load,F,x=>{if(!dialog&&playing){if(x.startsWith('hand'))handle('h'+x.slice(4));else{dialog='read'+x;show()}}});room.init.catch(fallback)}catch(e){console.warn('3D',e.message);flat=true}
 function label(i){return (i+1)+' 號 '+escape(v.names[i]||'')}
 const print=(key,name='',cls='print')=>'<img draggable="false" class="'+cls+'" src="'+printURL(key)+'" alt="'+name+'">';
 function card(t,i,active,prefix='c'){const j=F.suits.indexOf(t);return '<button style="--s:'+C[j]+'" class="rc '+sel(active)+'" data-do="'+prefix+i+'" title="'+t+' '+F.resource[j]+'">'+print('resource-'+t,t+' '+F.resource[j],'mini')+'<b>'+t+'</b><span>'+F.resource[j]+'</span></button>'}
 function showHand(d=false){return '<div class="hand">'+[...v.hand].map((t,i)=>card(t,i,d&&m.cards.includes(i),d?'c':'h')).join('')+'</div>'}
 function roster(){return v.P.map(p=>'<div class="row '+(p.dead?'dead':p.i===v.active?'now':'')+'"><b>'+(p.i+1)+'</b><span>'+escape(v.names[p.i])+'　'+F.role[p.r]+'</span><small>'+(p.dead?'死亡':p.done?'已傳':p.size<0?'保密':p.size+' 張')+'</small></div>'+(p.id||p.v?'<small>'+[p.id,p.v].filter(Boolean).join(' ｜ ')+'</small>':'')).join('')}
 function setup(){
 return '<div class="deck panel"><div class="overline">暮光油畫　·　觀星臺　Ⅱ</div><h1>命運三部曲</h1><p class="dim">守住你的戒律，讓三張命運依序開啟。小心，有人正把匕首藏進池裡。</p>'+split+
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
 if(a.targets)content+=gap+'選擇 '+a.n+' 位玩家'+line(a.targets.map(i=>B('to'+i,label(i),sel(m.targets.includes(i)))).join(''));
 if(a.values)content+=gap+line(a.values.map((x,j)=>B('arg'+x,a.labels[j],sel(x===m.arg))).join(''));
 if(a.source)content+=gap+'選擇相同張數的'+(a.key==='weave'?'棄牌':'池中資源')+'<div class="stack">'+line(a.source.map((t,i)=>B('src'+i,t+' · '+(i+1),sel(m.src.includes(i)))).join(''))+'</div>';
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
 return modal('命運之影','<p>池中　'+(v.pool.join(' · ')||'尚無資源')+'</p><p>達到 '+v.goal+' 張就驗池。各資源數量足夠且匕首少於三張才會成功。</p>牌庫 '+v.deck+' 張　｜　棄牌 '+(v.bin<0?'保密':v.bin+' 張')+'')
 }
 function popup(){
 if(dialog.startsWith('read'))return read(dialog.slice(4));
 if(dialog==='actions')return moves();
 if(dialog==='me'){const p=v.P[v.me];return modal('你的秘密','<h3>'+(v.bad?'背誓者':'戒律者')+' · '+F.role[p.r]+'</h3><p>'+F.ability[p.r]+'</p><p>'+(v.bad?'阻止開池、消滅戒律者或湊齊五張 X。':'開啟三張命運並存活，或找出背誓者。')+'</p>'+split+
 v.vows.map(i=>'<strong>'+F.vows[i]+(v.free?' · 免除':'')+'</strong><p>'+F.vowsText[i]+'</p>').join('')+'本輪額外抽牌 '+v.extra+' 次　·　手牌上限 '+v.limit+split+v.notes.map(x=>'<p>'+x+'</p>').join(''))}
 if(dialog==='log')return modal('公開紀錄',v.log.map(x=>'<p>'+x+'</p>').join(''));
 if(dialog==='seats')return modal('圍桌玩家',roster());
 if(dialog==='settings')return modal('牌桌設定',line(B('mute',mute?'開啟音效':'關閉音效')+B('quiet',quiet?'恢復動作':'減少動作')+B('low',low?'提高畫質':'節能模式'))+gap+line(B('reset','鏡頭歸位')+B('clear','隱藏介面')+(!driver?B('speed',speed<500?'一般速度':'加快電腦回合')+B('again','重新開局','warn'):(v.host?B('lobby','返回大廳'):'<small>等待房主返回大廳</small>')))+gap+'<small>空白鍵切換視角，L 環顧，H 切換介面，Esc 返回。遊戲以你的視角排列，上弧為最初公開的三張。</small>');
 if(dialog==='exit')return modal('結束對局','<p>所有人將離開這場對局並返回大廳。</p>'+B('exitNow','確認結束','warn'));
 if(dialog==='again')return modal('離開本局','<p>本次練習進度會清除。</p>'+B('new','回到觀星臺','gold'));
 if(dialog==='guide')return modal('遊戲規則','<h3>戒律者與背誓者</h3><p>4–5 人有一名背誓者，6–8 人有兩名。戒律者須遵守秘密戒律，持有三張 X 會死亡。背誓者可無視戒律，持有五張 X 即獲勝。</p><h3>每回合</h3><p>開始可抽兩張，再選一項行動。投入 1–3 張資源、額外抽一張、發動啟示或技能。結束留七張。全員結束後，每人自行選 1–2 張，同時傳給順時針下一位存活玩家。只有一張就傳一張，空手自動略過。</p><h3>三輪命運</h3><p>四項需求總和再加二就是開池張數。最先投入的四張公開。任一資源不足或 X 達三張便失敗，清池且各需求減一。三連敗或走完 5、7、9 回合仍未成功，背誓者獲勝。四、五人第一輪兩敗後強制開啟。換輪時棄光手牌，抽回原本的張數。</p><p>有人死亡後，戒律者可於第三張命運開啟前指認背誓者。指錯立刻落敗。指對則殺死目標並再公開一人身分。</p><h3>祝福與暴食</h3><p>「命運的祝福」讓存活者各抽一張，手上的 X 保留到正常換輪。「暴食」在第一、二輪各須用一次「額外抽一張」，每輪結束時至少要有四張手牌。回合開始抽牌和祝福都不計次。</p><h3>資源技能</h3><p>AAA 私看戒律，BBB 棄牌重抽五張，CCC 翻開啟示，DDD 公開兩張池中暗牌。兩張相同牌可獻祭為另一種資源。</p><h3>啟示</h3><p>全局沿用六張，只有玩家能翻開下方蓋牌。每張每輪限用一次，六人以上可用兩次。節制不限次數。</p>'+F.arc.map((x,i)=>'<p><strong>'+roman[i]+' '+x+'　'+(F.cost[i]||'')+'</strong><br>'+F.effect[i]+'</p>').join(''));
 if(dialog==='win'&&v.win)return modal(v.win.bad?'背誓者勝利':'戒律者勝利','<p>'+v.win.reason+'</p><p>勝方　'+v.win.winners.map(i=>label(i)).join('、')+'</p>'+roster()+gap+(driver?(v.host?B('lobby','返回大廳'):'<small>等待房主返回大廳</small>'):B('new','再玩一次','gold')));
 return ''
 }
 function show(){
 if(dead||!v)return;
 if(flat)el.innerHTML='<div class="fallback">'+[0,1,2,6,7,8,3,4,5].map(i=>i<6?B('readt'+i,print(tarotPrint(v.tarot[i]),v.tarot[i]<0?'啟示牌背':F.arc[v.tarot[i]],'flatcard')):B('readf'+(i-6),print(fatePrint(i-6,v.fate[i-6]),v.fate[i-6]<0?F.chapters[i-6]:F.fates[i-6][v.fate[i-6]],'flatcard'))).join('')+'</div>';
 if(hidden){ui.innerHTML=B('clear','顯示介面');return}
 const top='<header class="line top between"><div class="logo">FATE<i>觀星臺</i></div>'+line((flat?'':B('camera',['俯視','近看','入座','入座'][cam])+B('look',cam===3?'返回':'環顧'))+(playing?B('seats','玩家')+B('log','紀錄'):'')+B('guide','規則')+B('settings','設定')+(driver&&v.host?B('lobby','回大廳','returnroom'):''))+'</header>';
 if(!playing){ui.innerHTML=top+setup()+popup();return}
 const st='<div class="panel status"><h3>'+roman[v.ch+1]+'　'+F.chapters[v.ch]+'　<small>'+v.turn+' / '+v.max+' 回合</small></h3><div class="split"></div>'+line(v.need.map((x,i)=>'<b style="color:'+C[i]+'">'+F.suits[i]+' '+x+'</b>').join(''),'between')+
 line('<small>命運之影</small><strong>'+v.pool.length+' / '+v.goal+'</strong>','between')+'<div class="meter"><div style="width:'+Math.min(100,v.pool.length/v.goal*100)+'%"></div></div>'+line('<small>失敗 '+v.fail+' 次</small>'+B('readpool','查看牌池'),'between')+'</div>';
 if(v.me==null){ui.innerHTML=top+st+'<div class="panel roster">'+roster()+'</div><div class="dock">'+line('觀戰中　'+(v.host?B('lobby','返回大廳'):'<small>等待房主返回大廳</small>'),'panel bar')+'</div>'+popup();return}
 const my=v.P[v.me],moves=v.moves,draw=moves.some(a=>a.key==='draw');
 let control=v.win?B('win','查看結局','gold'):moves.length?(draw?B('skipdraw','不抽')+B('draw',moves[0].label,'gold'):B('actions',v.phase==='act'&&moves.length>1?'選擇行動':moves[0].label,'gold')):'<small>'+(my.dead?'等待復活':v.phase==='pass'?'等待其他人傳牌':v.active>=0?'等待 '+label(v.active):'結算中')+'</small>';
 ui.innerHTML=top+st+'<div class="panel roster">'+roster()+'</div><div class="dock">'+
 '<div class="msg">'+(warning||v.log[0]||'')+'</div>'+showHand()+line(B('me',F.role[my.r]+' · 秘密')+'<small>'+v.hand.length+' / '+v.limit+' 張</small>'+control,'panel bar')+'</div>'+popup()
 }
 function setView(view,initial=false){
  if(dead)return;
  if(v&&v.me!==view.me){draft=null;dialog=''}
  if(v?.rev!==view.rev){
   if(dialog==='actions'&&!(view.phase==='pass'&&draft?.key==='pass'&&view.moves?.length))dialog='';
   if(view.win)dialog='win';
   if(view.event?.type==='pool')audio(true)
  }
  v=view;warning='';if(initial&&driver&&v.me!=null&&!v.win)dialog='me';
  if(dialog==='me'&&v.me==null)dialog='';
  room?.update(v,initial);show()
 }
 function tick(){
  clearTimeout(timer);if(driver||!playing||game.win||dead)return;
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
  else {if(!F.act(game,0,move)){warning='請重新選擇。';show()}else sync()}
 }
 function plan(a){draft=a;m={key:a.key,cards:[],targets:[],src:[]};if(a.values?.length===1)m.arg=a.values[0];dialog='actions'}
 function toggle(arr,i,max){if(arr.includes(i))arr.splice(arr.indexOf(i),1);else{if(arr.length>=max)arr.shift();if(max>0)arr.push(i)}}
 function handle(x){
 if(!x)return;
 if(!context&&globalThis.AudioContext)context=new AudioContext();context?.resume();audio(false);
 const num=Number(x.match(/\d+$/)?.[0]),matches=k=>x.startsWith(k)&&Number.isInteger(num);
 if(driver&&['start','new','again','speed','exitNow'].includes(x)&&!(x==='exitNow'&&v.host))return;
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
 else if(x==='lobby'&&v.host){if(v.win)driver?.leave();else dialog='exit'}
 else if(x==='exitNow'&&v.host)driver?.leave();
 else dialog=x;
 show()
 }
 root.onclick=e=>{const b=e.target.closest('[data-do]');if(b)handle(b.dataset.do);else if(e.target.classList.contains('shade'))handle('close')};
 root.onchange=e=>{if(!driver&&e.target.tagName==='SELECT'){n=+e.target.value;preview()}};
 const key=e=>{if(dead||e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==='Escape'&&dialog)handle('close');else if(e.code==='Space'&&!dialog&&e.target.tagName!=='BUTTON'){e.preventDefault();handle('camera')}else if(e.key==='Escape'&&cam===3)handle('reset');else if(e.code==='KeyL'&&!dialog&&!flat)handle('look');else if(e.code==='KeyH')handle('clear')};
 window.addEventListener('keydown',key);
 if(!driver)preview();
 return {setView,stop(){dead=true;clearTimeout(timer);window.removeEventListener('keydown',key);context?.close();room?.dispose();root.remove()}}
}
