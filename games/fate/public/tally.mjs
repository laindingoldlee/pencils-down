import {printURL,roman} from './room.mjs';

// Only the five public totals and wild allocation are available here. The five
// stacks are category markers, never a replay of the order people contributed.
export function describeTally(t){
 const deficits=t.need.map((n,i)=>n-t.nums[i]-t.bonus[i]);
 const causes=deficits.flatMap((n,i)=>n>0?['ABCD'[i]+' 缺 '+n]:[]);
 if(t.nums[4]>=7)causes.push('匕首達 '+t.nums[4]+' 張');
 const used=t.bonus.flatMap((n,i)=>n?['ABCD'[i]+' ＋'+n]:[]);
 const wild=t.wild?'萬用牌 × '+t.wild+'　'+(used.join('、')||'無須補足'):'';
 const verdict=t.forced?'兩次失敗，強制開啟':t.success?'開池成功':'開池失敗';
 const detail=t.success?'四項資源皆達標，匕首未滿七張':causes.join('　·　');
 const next=t.forced?'本輪命運仍會開啟':t.success?'':t.terminal?'本局結束':'各需求減一，從第 1 回合重啟';
 return {verdict,detail,next,wild,deficits}
}

export function playTally(root,t,book,{reduced=false,replay=false,done=()=>{},sound=()=>{}}={}){
 const doc=root.ownerDocument,el=doc.createElement('section');
 const {verdict,detail,next,wild,deficits}=describeTally(t);
 const labels=['#8be3c9','#ffd08f','#dfbeff','#9acffa','#ff9584'];
 const wait=reduced?0:replay?20:440;
 const duration=2150;
 const back=printURL('back-resource');
 const columns=[...'ABCDX'].map((s,i)=>{
   const ok=i===4?t.nums[i]<7:deficits[i]<=0;
   const hint=i===4?(ok?'安全':'超標'):ok?'達標':'缺 '+deficits[i];
   return '<div class="ft-column" style="--ink-suit:'+labels[i]+';--i:'+i+';--dx:'+(2-i)*109+'%;--tilt:'+(i-2)*6+'deg">'+
    '<div class="ft-card"><img alt="" src="'+back+'"><img alt="'+book.resource[i]+'" src="'+printURL('resource-'+s)+'"></div>'+
    '<div class="ft-value"><b>0</b><span> / '+(i===4?'7':t.need[i])+'</span></div>'+
    '<div class="ft-track"><i></i></div><div class="ft-check" data-ok="'+ok+'">'+(i===4?'7 張即敗':'需求 '+t.need[i])+'</div>'+
    '<template>'+hint+'</template></div>'
 }).join('');
 el.className='ft-curtain'+(reduced?' ft-still':'');
 el.setAttribute('role','dialog');el.setAttribute('aria-label','統計池結算');el.setAttribute('aria-modal','true');
 el.style.setProperty('--wait',wait+'ms');
 el.innerHTML='<div class="ft-shell"><div class="ft-sky" aria-hidden="true"><i></i></div>'+
   '<div class="ft-cap"><span>'+roman[t.ch+1]+'　'+book.chapters[t.ch]+'　·　第 '+t.turn+' 回合</span></div>'+
   '<h2>統計池結算</h2><div class="ft-count">命運之影　'+t.size+' 張　／　門檻 '+t.goal+' 張'+(t.nums.reduce((a,b)=>a+b,0)+t.wild>t.size?'　·　雙屬性分別計入兩欄':'')+'</div>'+
   '<div class="ft-grid">'+columns+'</div><div class="ft-wild"></div>'+
   '<div class="ft-outcome" aria-live="polite"></div>'+
   '<button class="ft-dismiss" type="button">略過動畫</button></div>';
 const panels=[...root.children],prev=doc.activeElement;
 panels.forEach(p=>p.inert=true);
 root.appendChild(el);
 const button=el.querySelector('button'),cols=[...el.querySelectorAll('.ft-column')];
 let frame,closed=false,finished=false,closeTimer;
 const start=performance.now()+wait;
 function close(){
   if(closed)return;
   closed=true;clearTimeout(closeTimer);cancelAnimationFrame(frame);
   el.remove();panels.forEach(p=>p.inert=false);
   if(prev?.isConnected)prev.focus({preventScroll:true});
   done()
 }
 function paint(now){
   if(closed)return;
   const elapsed=now-start;
   const final=elapsed>=duration;
   for(const [i,col] of cols.entries()){
     const f=Math.max(0,Math.min(1,(elapsed-490-i*140)/760));
     const extra=elapsed>=1910?(t.bonus[i]||0):0;
     const n=Math.floor(t.nums[i]*(1-(1-f)**2))+extra;
     const counter=col.querySelector('b');
     if(counter.textContent!==String(n)){
       counter.textContent=n;
       col.querySelector('.ft-track i').style.transform='scaleX('+Math.min(1,n/(i===4?7:t.need[i]||1))+')'
     }
     if(extra)col.classList.add('ft-filled');
     if(final){
       if(i<4&&!t.need[i])col.querySelector('.ft-track i').style.transform='scaleX(1)';
       col.querySelector('.ft-check').textContent=col.querySelector('template').content.textContent
     }
   }
   if(wild&&elapsed>=1910&&!el.querySelector('.ft-wild').textContent)el.querySelector('.ft-wild').textContent='✦　'+wild;
   if(!final){frame=requestAnimationFrame(paint);return}
   finished=true;
   el.classList.add('ft-finished',t.forced?'ft-force':t.success?'ft-good':'ft-bad');
   el.querySelector('.ft-outcome').innerHTML='<b>'+verdict+'</b><div>'+detail+'</div>'+(next?'<small>'+next+'</small>':'');
   button.textContent='繼續';
   if(!reduced)sound(t.success);
   if(!replay)closeTimer=setTimeout(close,reduced?2900:2300)
 }
 function skip(){
   if(finished){close();return}
   cancelAnimationFrame(frame);el.classList.add('ft-still');paint(start+duration)
 }
 button.onclick=e=>{e.stopPropagation();skip()};
 el.onkeydown=e=>{
   if(e.key==='Tab'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape')close()}
   e.stopPropagation()
 };
 button.focus({preventScroll:true});
 if(reduced)paint(start+duration);else frame=requestAnimationFrame(paint);
 return close
}
