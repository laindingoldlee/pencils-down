import {controls} from './controls.mjs';
import {createSound} from './sound.mjs';
import {room} from './room.js';
import {readable,seen,canAct,intent} from './spellbook.mjs';
import {targets} from './spell-rig.mjs';
const titles = ['','古代巨龍','黑暗幽靈','甜蜜的夢','貓頭鷹','閃電暴風雨','暴風雪','火球','魔法藥水'];
const info = ['','擲骰，其他人各失去 1～3 點生命。猜錯時，改由你擲骰承受傷害。',
  '其他人各失去 1 點生命，你恢復 1 點。','擲骰，恢復 1～3 點生命。','偷看並收藏一顆秘石。這輪存活就多得 1 分。',
  '左右兩人各失去 1 點生命。兩人對戰只扣一次。','左手邊的玩家失去 1 點生命。','右手邊的玩家失去 1 點生命。','恢復 1 點生命，最多 6 點。'];
const ids=[1,2,3,4,5,6,7,8];
const icon = n => n ? '<i class="ab-icon" style="background-position:'+((n-1)%4*100/3)+'% '+(n>4?100:0)+'%"></i>' : '<i class="ab-icon ab-back">✦</i>';
const face = i => '<i class="ab-face" style="background-position:'+i*25+'% 50%"></i>';
const btn = (cmd,html,cls='',attr='')=>'<button type="button" data-ab="'+cmd+'" class="'+cls+'" '+attr+'>'+html+'</button>';
const glyphs={
  reset:'M6 13V6a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v7M4 13h16v4H4zM7 17v4m10-4v4',
  top:'M12 2 2 7v10l10 5 10-5V7z M8 8h8v8H8z',
  board:'M5 3h14v18H5z M9 8h6m-6 4h3m-3 4h6',
  help:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q6 7 0 14',
  menu:'M3 6h18M3 12h18M3 18h18',
  closer:'M4 12h16M12 4v16',farther:'M4 12h16',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  history:'M4 12a8 8 0 1 1 2 5M1 9l3 3 3-3m5-2v5l3 2',
  gallery:'M9 2l2 7 7 2-7 2-2 7-2-7-6-2 6-2ZM18 2v4m-2-2h4m-1 11v6m-3-3h6'
};
const glyph=k=>'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[k]+'"/></svg>';
const tool=(cmd,name,on)=>btn(cmd,glyph(cmd)+'<span>'+name+'</span>','ab-tool','aria-label="'+name+'" title="'+name+'"'+(on==null?'':' aria-pressed="'+on+'"'));
const hearts = hp=>'<span class="ab-hp" aria-label="生命 '+hp+'">'+'♥'.repeat(hp)+'<span>'+'♥'.repeat(6-hp)+'</span></span>';
const row = hand=>'<div class="ab-row">'+hand.map(n=>'<span aria-label="'+(n?n+' '+titles[n]:'背面')+'">'+icon(n)+(n?'<b>'+n+'</b>':'')+'</span>').join('')+'</div>';
const glossary = () => ids.map(n=>'<div class="ab-gloss">'+icon(n)+'<div><strong>'+n+'　'+titles[n]+'</strong><div>'+info[n]+'</div></div></div>').join('');
const how = '<h3>猜自己的咒語</h3><p>每人有 6 點生命與 5 顆朝外的魔法石。你只能看到別人的咒語。點對手的名字看清楚他的牌。每種咒語的總數就是它的編號，例如全場只有一顆古代巨龍。</p><p>先觀察對手和圖板上已經出現的咒語，推測自己有哪些。兩人局會預先公開 12 顆，三人局公開 6 顆。</p><h3>施法與連鎖</h3><p>輪到你時，至少猜一次。選好咒語後按「施法」。猜中就移到圖板並發動效果，接著可以結束回合，或再猜一次相同或更大的數字。</p><p>猜錯扣 1 點生命，古代巨龍例外。回合結束時盡量補滿 5 顆，接著換左邊的玩家。秘石不能施放，只有收藏者能查看。</p><h3>登上第八層</h3><p>清空手牌立刻得 3 分，其他人歸零生命。若法術擊倒對手，施法者得 3 分，其他倖存者各得 1 分。若自己失手出局，其他人各得 1 分。倖存者每顆秘石另加 1 分。</p><p>下一輪由最後施法者左邊的人先開始。有人累計達 8 分時，總分最高者獲勝。平手依序比較末輪得分、剩餘生命，再平手就共同獲勝。</p>';
export default function createGame(H) {
  const esc=H.esc;
  let root,ui,st,table,controller,mode='seat',panel='',fallback=false,busy=false,loaded=false;
  let gallery=0,casting=0,cycle=false,timer,selected=0,pinned='',hovered='',opener='';
  const characters=new Map();
  const hpShift=new Map();
  let hpTimer;
  let sound, replay=false, waveTimer, removeWave, connected=false;
  const saved=key=>{try{return localStorage.getItem('abraca.'+key);}catch{return null;}};
  const save=(key,value)=>{try{localStorage.setItem('abraca.'+key,value);}catch{}};
  let still=H.S?.lowMotion||matchMedia('(prefers-reduced-motion: reduce)').matches||saved('still')==='on';
  let effects=saved('effects')!=='off';
  const participating=()=>!H.local&&!st.game.spectator&&!st.game.waiting;
  function refresh(){
    if(!root||!sound)return;
    const talk=root.querySelector('.ab-talk');
    if(!talk)return;
    talk.hidden=!sound.armed;
    talk.textContent=sound.live?'正在說話　放開結束':sound.held?'正在開啟麥克風…':'按住說話　V';
    talk.classList.toggle('ab-live',sound.live);
    for(const el of root.querySelectorAll('[data-speaker]')){
      el.classList.toggle('ab-speaking',sound.talking(el.dataset.speaker));
    }
  }
  function wave(id,pid){
    if(!st||st.game.match!==id||!st.game.seats.some(s=>s.pid===pid))return;
    table?.wave(pid);
    clearTimeout(waveTimer);
    const waveLabel=who(pid)+' 揮了揮手';
    const node=root?.querySelector('.ab-wave');
    if(node){node.innerHTML=waveLabel;waveTimer=setTimeout(()=>{node.textContent='';},1550);}
  }
  function bindCharacter(pid,sockets){
    if(!sockets){characters.delete(pid);table?.bindCharacter(pid,null);return;}
    characters.set(pid,sockets);table?.bindCharacter(pid,sockets);
    return ()=>{if(characters.get(pid)===sockets)bindCharacter(pid,null);};
  }
  const swatch=['','#ff6767','#d89aff','#ff9ac9','#ffc16c','#ffe971','#8cdeff','#ff9a48','#8af797'];
  function show(number){
    if(!table)return;
    selected=0;pinned=hovered='';
    if(!gallery){mode='seat';table.reset();}
    gallery=number;clearTimeout(timer);sound?.cue('spell',st.you,number);
    table.demonstrate(number);paint();
  }
  function endPreview(){
    clearTimeout(timer);gallery=0;cycle=false;replay=false;
  }
  function effectsOverlay(g){
    const n=gallery||casting;
    const e=g.history.at(-1);
    const label=replay?'公開回放':gallery?'法術試演':who(e.pid)+'　施法成功';
    const choices=ids.map(i=>btn('demo:'+i,icon(i)+'<span><b>'+i+'</b> '+titles[i]+'</span>','ab-choice'+(i===n?' ab-selected':''),'aria-pressed="'+(i===n)+'"')).join('');
    const bar=replay?btn('back','返回對局','ab-skip'):gallery?'<div class="ab-dock ab-studio"><div class="ab-line">'+
      btn('cycle',cycle?'停止連播':'全部連播')+btn('demo:'+gallery,'再播一次')+btn('back','回到遊戲')+
      '</div><div class="ab-choices">'+choices+'</div></div>':btn('skip','略過','ab-skip');
    return '<div class="ab-fx" style="--cast:'+swatch[n]+'"><div class="ab-spell" aria-live="polite"><small>'+label+'</small><strong>'+n+'　'+titles[n]+'</strong></div>'+bar+'</div>';
  }
  const host=()=>H.isHost();
  const who=pid=>pid===st.you?'你':esc(H.nameOf(pid));
  function order(){
    const list=st.game.seats;
    const i=Math.max(0,list.findIndex(s=>s.pid===st.you));
    return list.slice(i).concat(list.slice(0,i));
  }
  const settings = state=>'<div class="setting"><span class="label">先手<br><small>建議由年紀最大的玩家擔任房主。</small></span><div class="t7set">'+
    ['房主','隨機'].map((name,i)=>'<button type="button" data-act="ab-first" data-k="'+i+'" aria-pressed="'+(state.settings.abraca.randomFirst===!!i)+'" '+(host()?'':'disabled')+'>'+name+'</button>').join('')+'</div></div><div class="setting"><span class="label">允許中途觀戰<br><small>觀戰者只能看到公開資訊，無法加入語音。</small></span><button type="button" data-act="ab-watch" aria-pressed="'+!!state.settings.abraca.spectators+'" '+(host()?'':'disabled')+'>'+(state.settings.abraca.spectators?'已允許':'已關閉')+'</button></div><div class="setting stack">請看其他玩家的魔法石，推測自己手上的咒語。先登上第八層的魔法師獲勝。</div>';
  H.on('ab-first',(_,k)=>H.emit('settings',{game:'abraca',patch:{randomFirst:k==='1'}}));

  H.on('ab-watch',()=>H.emit('settings',{game:'abraca',patch:{spectators:!H.st.settings.abraca.spectators}}));

  function describe(e){
    const name=who(e.pid);
    if(e.pass)return name+' 結束回合';
    if(e.owl!=null)return name+' 收藏了一顆秘石';
    return name+' · '+titles[e.n]+(e.hit?' 成功':' 失敗，生命 −'+(e.roll||1))+(e.roll?'　骰出 '+e.roll:'');
  }
  function summary(s){
    const i=st.game.seats.indexOf(s);
    const avatar=H.player?.(s.pid)?.avatar&&H.avatar?H.avatar(s.pid,35):face(i);
    return '<span class="ab-portrait" data-speaker="'+esc(s.pid)+'">'+avatar+'</span><span class="ab-stats"><span><strong>'+who(s.pid)+'</strong><small>'+s.score+' 分</small></span>'+hearts(s.hp)+'</span>';
  }
  function rack(s){
    const cards=readable(st.game,st.you,s);
    const owner=s.pid===st.you;
    return '<div class="ab-player">'+summary(s)+'</div>'+row(cards.hand)+
      (owner?'<p>你的魔法石朝外，只有別人看得到。</p>':st.game.spectator?'<p>觀戰時只能看到石背。</p>':'')+
      (cards.secrets.length?'<h3>秘石 × '+cards.secrets.length+'</h3>'+(owner?row(cards.secrets):''):'');
  }
  function boardView(g){
    return '<p>已公開的魔法石　'+g.board.length+' ／ 36</p><div class="ab-counts">'+ids.slice().reverse().map(n=>{
      const count=g.board.filter(x=>x===n).length;
      return '<div>'+icon(n)+'<strong>'+n+'　'+titles[n]+'</strong><span>'+Array.from({length:n},(_,i)=>i<count?'◆':'◇').join('')+'</span><b>'+count+' / '+n+'</b></div>';
    }).join('')+'</div><p>牌堆剩 '+g.deck+' 顆　·　中央秘石剩 '+g.owl.filter(Boolean).length+' 顆</p>';
  }
  function modal(g,me){
    let title='',body='';
    const [kind,key]=panel.split(':');const n=Number(key);
    const over=g.phase==='over';
    if(kind==='help'){
      title='魔法師手冊';body=how+'<h3>八種咒語</h3>'+glossary();
    }else if(kind==='history'){
      title='施法紀錄';body=g.history.length?g.history.slice().reverse().map((e,i)=>'<p>'+describe(e)+(e.hit&&table?'　'+btn('replay:'+(g.history.length-1-i),'回放'):'')+'</p>').join(''):'這一輪還沒有人施法。';
    }else if(kind==='board'){
      title='咒語圖板';body=boardView(g);

    }else if(kind==='sound'){
      title='桌邊語音與音效';
      body='<div class="ab-menu">'+btn('sfx',sound.enabled?'遊戲音效　開':'遊戲音效　關')+
        (participating()?btn('wave','揮手　G')+btn('listen',sound.joined?'離開語音':'加入語音')+
        (sound.joined?btn('arm',sound.armed?'關閉麥克風':'啟用麥克風'):''):'')+'</div>';
      if(participating()){
        body+='<p>'+(sound.armed?'按住 V 或說話鍵才會收音，放開即停止。':sound.joined?'只收聽，麥克風關閉。':'加入後即可收聽。麥克風預設關閉。')+'</p>';
        if(sound.joined)body+=g.seats.map((s,i)=>s.pid===st.you||H.player(s.pid)?.bot?'':'<div class="ab-result">'+summary(s)+btn('mute:'+i,sound.muted.has(s.pid)?'取消靜音':'靜音')+'</div>').join('');
      }
    }else if(kind==='menu'){
      title='遊戲選單';
      body='<p>點對手或名字，放大查看魔法石。咒語旁的小點代表已看見的數量，包括你收藏的秘石。</p><div class="ab-menu">'+btn('help','魔法師手冊')+btn('history','施法紀錄')+btn('board','咒語圖板')+btn('sound','音效與語音')+btn('still',still?'減少動態　開':'減少動態　關')+'</div><p>數字鍵選咒語，G 揮手，T 語音，Esc 返回。</p>';
      if(table)body+='<h3>看清桌面</h3><p>拖曳平移，滾輪或雙指縮放。B 切換俯視，方向鍵移動，＋／－縮放，Home 置中。選「小屋」可繞桌欣賞房間。</p><div class="ab-menu">'+btn('reset','回到座位')+btn('top','俯視全桌')+btn('cottage','小屋')+'</div>';
      if(table)body+='<h3>法術動畫</h3><div class="ab-menu">'+btn('animate',table.enabled?'已開啟　·　按此關閉':'已關閉　·　按此開啟')+btn('gallery','試演八種法術')+'</div>';
      if(H.local)body+='<h3>重新開局</h3><p>其餘座位由電腦玩家加入。</p><div class="ab-menu">'+[2,3,4,5].map(i=>btn('new:'+i,i+' 人')).join('')+'</div>';
      else if(host())body+='<p>房間代碼　'+esc(st.code)+'</p>'+btn('confirm','結束遊戲並返回房間');
      else body+='<p>房間代碼　'+esc(st.code)+'</p>'+'<button type="button" data-act="leave">離開房間</button>';
    }else if(kind==='confirm'||kind==='new'){
      title=kind==='new'?'重新開局？':'返回房間？';
      body='<p>目前的遊戲進度將會結束。</p>'+btn(kind==='new'?'restart:'+n:'exit','確定','ab-primary');
    }else if(kind==='peek'){
      const value=me.secrets.at(-1);
      title='只有你能看到';body='<div class="ab-big">'+icon(value)+'<div><h3>'+value+'　'+titles[value]+'</h3>已收藏這顆秘石。<br>這一輪存活就多得 1 分。</div></div>'+btn('close','收好','ab-primary');
    }else if(kind==='result'){
      title=over?g.winners.map(who).join('、')+' 登上塔頂！':'第 '+g.round+' 輪結算';
      body='<p>'+who(g.turn)+({miss:' 施法失敗，生命耗盡。',empty:' 施放了手上最後一顆魔法石！',attack:' 擊倒了對手！'})[g.reason]+'</p>';
      body+=g.seats.map(s=>'<div class="ab-result">'+summary(s)+'<span>'+(s.hp&&s.secrets.length?'含秘石 '+s.secrets.length+' 分　':'')+'+'+s.earned+'</span></div>').join('');
      body+=host()&&me?btn(over?'again':'next',over?'再玩一場':'進入下一輪','ab-primary'):'<p>等待房主繼續。</p>';
      if(!H.local&&host())body+=btn('exit','回到房間');
    }else return '';
    return '<div class="ab-scrim"><div class="ab-card" role="dialog" aria-modal="true" aria-label="'+title+'">'+btn('close','×','ab-x','aria-label="關閉"')+'<h2>'+title+'</h2>'+body+'</div></div>';
  }
  function marked(){
    const g=st.game;
    return canAct(g,st.you)&&g.phase==='play'&&selected>=g.chain?
      targets(selected,st.you,g.seats.map(s=>s.pid)):[];
  }
  function inspect(){
    const reader=ui.querySelector('.ab-read');
    const pid=panel||gallery||casting?'':pinned||hovered;
    const seat=st.game.seats.find(s=>s.pid===pid);
    table?.highlight(seat?.pid,panel||gallery||casting?[]:marked());
    if(!reader)return;
    for(const el of ui.querySelectorAll('[data-rack]')){
      el.classList.toggle('ab-looking',el.dataset.rack===pid);
      el.setAttribute('aria-expanded',String(el.dataset.rack===pinned));
    }
    reader.hidden=!seat;
    reader.classList.toggle('ab-pinned',!!pinned);
    reader.innerHTML=seat?(pinned?btn('unpin','×','ab-x','aria-label="收起魔法石"'):'')+rack(seat):'';
    if(seat)refresh();
  }
  function hover(cmd){
    if(!st||panel||casting||gallery||pinned)return;
    const seat=cmd?.startsWith('seat:')?st.game.seats[Number(cmd.slice(5))]:null;
    // Personal secrets are only shown after tapping the owner's name.
    const next=seat&&seat.pid!==st.you?seat.pid:'';
    if(next===hovered)return;
    hovered=next;inspect();
  }
  function tag(s,me,live,aim){
    const g=st.game;
    const self=s===me,active=live&&s.pid===g.turn;
    const cls=(self?'ab-self':'ab-tag')+(active?' ab-current':'')+(aim.includes(s.pid)?' ab-target':'');
    const {hand,secrets}=readable(g,st.you,s);
    const label=who(s.pid)+'，生命 '+s.hp+'，'+s.score+' 分，'+(active?'回合中，':'')+
      (aim.includes(s.pid)?'法術目標，':'')+hand.length+' 顆魔法石'+
      (hand.some(Boolean)?'，'+hand.filter(Boolean).join('、'):'')+'，'+secrets.length+' 顆秘石';
    const stones=hand.map(n=>'<i class="ab-pip ab-pip-'+n+'">'+(n||'✦')+'</i>').join('');
    const change=hpShift.get(s.pid);
    const badge=change?'<span class="ab-change'+(change>0?' ab-heal':'')+'">'+(change>0?'+':'')+change+' ♥</span>':'';
    return btn('seat:'+g.seats.indexOf(s),summary(s)+'<span class="ab-pips">'+stones+(self?'<small class="ab-held">✦ '+hand.length+'</small>':'')+
      (secrets.length?'<small>秘石 '+secrets.length+'</small>':'')+'</span>'+badge,cls,
      'data-rack="'+esc(s.pid)+'" aria-controls="ab-inspect" aria-label="'+label+'"');
  }
  function preview(n){
    const g=st.game;
    if(g.spectator)return info[n];
    const neighbours=targets(n,st.you,g.seats.map(s=>s.pid)).map(who).join('、');
    return ['','所有對手 −1～3 生命，猜錯時由你承受。','所有對手 −1 生命，你恢復 1 點。','擲骰恢復 1～3 點生命。',
      g.owl.some(Boolean)?'挑一顆秘石，本輪存活就多得 1 分。':'場上沒有剩餘的秘石。',
      neighbours+(g.seats.length>2?' 各':' ')+'失去 1 點生命。','左側的 '+neighbours+' 失去 1 點生命。','右側的 '+neighbours+' 失去 1 點生命。',
      '恢復 1 點生命，最多 6 點。'][n];
  }
  function spell(n,count,locked){
    const label=n+' '+titles[n]+'，已看見 '+count+' 顆，共 '+n+' 顆'+(locked?'，低於連鎖數字':'');
    const dots=Array.from({length:n},(_,i)=>'<i'+(i<count?' class="ab-known"':'')+'></i>').join('');
    return btn('cast:'+n,icon(n)+'<span><b>'+n+'</b><span class="ab-name">'+titles[n]+'</span><span class="ab-dots">'+dots+'</span></span>',
      'ab-choice'+(count===n?' ab-seen':''),
      'aria-label="'+label+'" title="'+label+'" aria-pressed="'+(n===selected)+'"'+(locked?' disabled':''));
  }
  function dock(g,me,mine,live,aim){
    const last=g.history.at(-1),owl=mine&&g.phase==='owl';
    const guessing=mine&&g.phase==='play',counts=seen(g,st.you);
    const title=!live?'本輪結束':g.spectator?'觀戰中 · '+who(g.turn)+' 的回合':
      !mine?who(g.turn)+(g.phase==='owl'?' 正在挑選秘石':' 的回合'):
      owl?'貓頭鷹 · 選一顆秘石':g.chain?'連鎖施法 · 選 '+g.chain+' 以上的咒語':'輪到你了 · 選一個咒語';
    const status=selected?'<strong>'+selected+'　'+titles[selected]+'</strong><small>'+
      (counts[selected]===selected?'已全數出現':'已看見 '+counts[selected]+' / '+selected)+'</small>':'<strong>'+title+'</strong>';
    const message=selected?'<span class="ab-preview">'+preview(selected)+'</span>':
      owl?'<span class="ab-preview">點桌上的編號或下方石背，只有你看得到。</span>':
      btn('history',glyph('history')+'<span>'+(last?describe(last):g.spectator?'查看施法紀錄':'觀察對手的魔法石，猜自己的咒語')+'</span>','ab-event');
    let actions='';
    if(!live)actions=btn('result','查看結算','ab-gold');
    else if(selected)actions=btn('dismiss','取消','ab-dismiss')+
      (guessing?btn('go:'+selected,counts[selected]===selected?'仍要施法':'施法　✦','ab-gold'):'');
    else if(guessing&&g.chain)actions=btn('pass','結束回合','ab-gold');
    const options=owl?g.owl.map((ok,i)=>ok?btn('owl:'+i,icon(0)+'<span>秘石 '+(i+1)+'</span>','ab-owl'):'').join(''):
      ids.map(n=>spell(n,counts[n],guessing&&n<g.chain)).join('');
    return '<div class="ab-dock" style="--spell:'+(swatch[selected]||'#ffdc89')+'"><div class="ab-line">'+
      (me?tag(me,me,live,aim):'')+'<div class="ab-context" aria-live="polite"><div>'+status+'</div>'+message+'</div>'+
      (actions?'<div class="ab-actions">'+actions+'</div>':'')+'</div>'+
      '<div class="ab-choices'+(owl?' ab-owls':'')+'">'+options+'</div></div>';
  }
  function paint(){
    if(!st||!root)return;
    root.classList.toggle('ab-still',still);
    const g=st.game,ordered=order(),me=ordered.find(s=>s.pid===st.you);
    const focused=ui.contains(document.activeElement)?document.activeElement.dataset.ab:'';
    const dialog=ui.querySelector('.ab-card'),scroll=dialog?.scrollTop||0;
    const seatScroll=ui.querySelector('.ab-list');
    const previous=[seatScroll?.scrollLeft||0,seatScroll?.scrollTop||0];
    if(gallery||casting){ui.innerHTML=effectsOverlay(g);inspect();return;}
    if(mode==='cottage'&&!fallback){
      ui.innerHTML='<div class="ab-escape">'+btn('reset','回到座位')+'</div>';inspect();return;
    }
    const live=['play','owl'].includes(g.phase),mine=live&&canAct(g,st.you);
    const aim=marked();
    const camera=fallback?'':'<div class="ab-switch">'+tool('reset','入座',mode==='seat')+tool('top','俯視',mode==='top')+'</div>';
    const lens=fallback?'':'<div class="ab-lens" role="group" aria-label="桌面視角">'+
      tool('closer','拉近')+tool('fit','置中')+tool('farther','拉遠')+'</div>';
    const list=ordered.filter(s=>s!==me);
    const tableArea=fallback?'<div class="ab-flat">'+boardView(g)+'</div>':!loaded?'<div class="ab-load">✦　正在點亮林間小屋…</div>':'';
    ui.innerHTML='<div class="ab-layout'+(fallback?' ab-simple':'')+'"><div class="ab-banner">'+
      '<div class="ab-brand"><h1>出包魔法師</h1><span class="ab-meta">第 '+g.round+' 輪  ·  牌堆 '+g.deck+'</span></div>'+
      '<nav aria-label="桌面工具">'+camera+'<div class="ab-tools">'+(table?tool('gallery','特效'):'')+
      tool('board','圖板')+tool('help','規則')+tool('sound','聲音')+tool('menu','遊戲選單')+'</div></nav></div>'+
      '<div class="ab-list" aria-label="其他座位">'+list.map(s=>tag(s,me,live,aim)).join('')+'</div>'+
      '<div class="ab-safe">'+tableArea+'<aside id="ab-inspect" class="ab-read" aria-label="查看魔法石" hidden></aside></div>'+
      lens+dock(g,me,mine,live,aim)+'</div>'+modal(g,me);
    const seats=ui.querySelector('.ab-list');
    seats.scrollLeft=previous[0];seats.scrollTop=previous[1];
    inspect();refresh();table?.layout();
    const next=ui.querySelector('.ab-card');
    if(next&&!dialog)opener=focused;
    if(next)next.scrollTop=scroll;
    const key=next?(dialog?focused:'close'):dialog?opener:focused;
    const restore=[...(next||ui).querySelectorAll('button[data-ab]:enabled')].find(b=>b.dataset.ab===key);
    (restore||next?.querySelector('button'))?.focus({preventScroll:true});
  }
  async function emit(event,data={}){
    if(busy)return;
    busy=true;
    try{
      const r=await H.emit(event,data);
      if(r?.error)H.toast(r.error);
    }finally{busy=false;}
  }
  function tap(cmd){
    const [action,k]=cmd.split(':'),n=Number(k);
    if(casting&&!gallery&&action!=='skip')return;
    if(gallery&&!['demo','cycle','back'].includes(action))return;
    const g=st.game;
    if(action==='seat'||action==='unpin'){
      if(panel)return;
      const pid=action==='seat'?g.seats[n]?.pid:null;
      pinned=pid&&pid!==pinned?pid:'';
      hovered='';inspect();return;
    }
    if(action==='cast'){
      if(panel||!ids.includes(n)||canAct(g,st.you)&&(g.phase==='owl'||g.phase==='play'&&n<g.chain))return;
      selected=selected===n?0:n;
      if(selected)sound.cue('tile',st.you);
      paint();return;
    }
    if(action==='clear'||action==='dismiss'){
      if(action==='clear'&&(pinned||hovered)){pinned=hovered='';inspect();return;}
      selected=0;paint();return;
    }
    if(action==='closer'||action==='farther'){table?.zoom(action==='closer'?1.25:.8);return;}
    if(action==='fit'){table?.reset(mode);return;}
    if(action==='replay'){
      const e=g.history[n];if(!e?.hit||!table)return;
      mode='seat';panel='';table.reset();gallery=e.n;replay=true;table.demonstrate(e.n,e.pid);paint();return;
    }
    if(action==='wave'){
      panel='';
      if(participating())H.send('abWave',g.match);
      else if(H.local)wave(g.match,st.you);
      paint();return;
    }
    if(['listen','arm','mute','sfx'].includes(action)){
      if(action==='sfx'){sound.enabled=!sound.enabled;save('sound',sound.enabled?'on':'off');}
      else if(participating()){
        if(action==='listen')sound.join();
        if(action==='arm')sound.arm();
        if(action==='mute')sound.mute(g.seats[n].pid);
      }
      panel='sound';paint();return;
    }
    if(action==='still'){
      still=!still;save('still',still?'on':'off');table?.motion(still);
      if(table)table.enabled=effects&&!still;
      panel='menu';paint();return;
    }
    if(action==='skip'){table?.cancel();return;}
    const closed=panel;
    panel='';pinned=hovered='';
    if(action==='gallery'){show(1);return;}
    if(action==='demo'){show(n);return;}
    if(action==='cycle'){
      cycle=!cycle;clearTimeout(timer);
      if(cycle&&!casting){show(gallery%8+1);return;}
    }else if(action==='back'){
      endPreview();table.cancel();mode='seat';table.reset();
    }else if(action==='animate'){effects=!table.enabled;save('effects',effects?'on':'off');table.enabled=effects;panel='menu';}
    else if(action==='go'||action==='pass'||action==='owl'||action==='next'){
      const move=intent(g,st.you,selected,action,n,host());
      if(!move){
        if(action==='owl'){panel='board';paint();}
        return;
      }
      emit('pick',move);
    }else if(action==='restart'||action==='again')emit('again',{count:n});
    else if(action==='exit')emit('toRoom');

    else if(['cottage','reset','top'].includes(action)){
      mode=action==='reset'?'seat':action;table?.reset(mode);
    }else if(action==='close'){
      if(closed==='peek'&&['round','over'].includes(g.phase))panel='result';
    }else panel=cmd;
    paint();
  }
  function stop(){
    clearTimeout(hpTimer);hpShift.clear();
    clearTimeout(waveTimer);removeWave?.();removeWave=null;endPreview();casting=0;characters.clear();controller?.abort();root?.remove();root=null;ui=null;table=null;st=null;sound=null;connected=false;
    panel=pinned=hovered=opener='';selected=0;mode='seat';loaded=false;fallback=false;
  }
  function render(main,state){
    if(state.game.waiting){
      if(root)stop();
      main.innerHTML='<section class="panel pad" lang="zh-Hant"><h2>對局進行中</h2><p>房主尚未開放觀戰。請等下一場再入座。</p>'+
        (host()?'<button type="button" data-act="toRoomNow">結束對局並返回房間</button>':'')+
        '<button type="button" data-act="leave">離開房間</button></section>';
      return;
    }
    if(st&&(st.game.match!==state.game.match||st.you!==state.you||st.game.spectator!==state.game.spectator))stop();
    const old=st?.game;
    st=state;
    if(!root||!main.contains(root)){
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      root=document.createElement('section');root.className='ab';root.lang='zh-Hant';
      root.innerHTML='<canvas aria-label="女巫小屋魔法桌"></canvas><div class="ab-ui"></div><button type="button" class="ab-talk" hidden></button><div class="ab-wave" role="status"></div>';
      main.replaceChildren(root);ui=root.querySelector('.ab-ui');
      sound=createSound(H,signal,refresh);sound.enabled=saved('sound')!=='off';
      removeWave=H.subscribe?.('abWave',wave);
      root.addEventListener('click',e=>{
        const b=e.target.closest('[data-ab]');
        if(b&&!b.disabled)tap(b.dataset.ab);
        else if(e.target.classList.contains('ab-scrim'))tap('close');
      },{signal});
      ui.addEventListener('pointerover',e=>{
        if(e.pointerType!=='touch')hover(e.target.closest('[data-rack]')?.dataset.ab);
      },{signal});
      ui.addEventListener('pointerout',e=>{
        const tag=e.target.closest('[data-rack]');
        if(tag&&!tag.contains(e.relatedTarget))hover('');
      },{signal});
      ui.addEventListener('focusin',e=>{
        if(e.target.matches(':focus-visible'))hover(e.target.closest('[data-rack]')?.dataset.ab);
      },{signal});
      ui.addEventListener('focusout',e=>{if(e.target.matches('[data-rack]'))hover('');},{signal});
      controls(root,signal,{tap,sound,mode:()=>mode,canPlay:()=>!casting&&!gallery&&!panel&&mode!=='cottage',
        pan:(dx,dy)=>table?.pan(dx,dy),
        escape(){
          if(gallery)tap('back');
          else if(casting)table?.cancel();
          else tap(panel?'close':pinned||hovered||selected?'clear':'reset');
        }
      });
      room(root,{tap,hover,still,effects,look:sound.look,speaking:sound.talking,avatar:pid=>H.player?.(pid)?.avatar,
        guests:st.game.seats.map(s=>H.player?.(s.pid)?.avatar),
        start(n,preview){casting=n;if(!preview)endPreview();},
        finish(){
          if(signal.aborted)return;
          casting=0;
          if(cycle&&gallery)timer=setTimeout(()=>show(gallery%8+1),370);
          paint();
        }
      },signal).then(r=>{
        if(signal.aborted)return;
        loaded=true;table=r;r.reset(mode);r.update(st.game,order());
        for(const [pid,rig] of characters)r.bindCharacter(pid,rig);
        paint();
      }).catch(e=>{
        if(!signal.aborted){console.warn('3D',e);fallback=true;paint();}
      });
    }
    const g=state.game;
    const online=H.local||H.S?.connected;
    sound.sync(g,order().map(s=>s.pid),online);
    if(g.rev!==old?.rev){clearTimeout(hpTimer);hpShift.clear();}
    if(connected&&online&&old&&old.round===g.round&&g.rev===old.rev+1){
      for(const s of g.seats){
        const before=old.seats.find(other=>other.pid===s.pid);
        if(before&&before.hp!==s.hp)hpShift.set(s.pid,s.hp-before.hp);
      }
      if(hpShift.size)hpTimer=setTimeout(()=>{
        hpShift.clear();ui?.querySelectorAll('.ab-change').forEach(b=>b.remove());
      },still?2800:5200);
      const e=g.history.at(-1);
      if(e)sound.cue(e.hit?'spell':e.n?'miss':'tile',e.pid,e.n);
      if(e?.roll)sound.cue('roll',e.pid);
    }
    const resuming=online&&!connected;
    connected=online;
    if(!old||g.round!==old.round||g.rev<old.rev)panel=pinned=hovered='';
    if(g.rev!==old?.rev){
      selected=0;hovered='';
      if(gallery){endPreview();table?.cancel();}
      if(g.phase==='owl')panel=pinned='';
      if(mode==='cottage'&&(g.phase!=='play'||g.turn===state.you)){mode='seat';table?.reset(mode);}
      if(old?.phase==='owl'&&old.turn===state.you&&g.round===old.round&&g.rev===old.rev+1)panel='peek';
      if(['round','over'].includes(g.phase)&&panel!=='peek')panel='result';
    }
    table?.update(g,order(),resuming);paint();
  }
  return {title:'出包魔法師 3D',settings,render,stop,
    bindCharacter
  };
}
