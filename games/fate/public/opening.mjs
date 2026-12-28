import {shuffleArt} from './scenes.mjs';
import {printURL} from './room.mjs';

// This layer receives a single seat's filtered view. It never asks for a deck,
// a seed, another hand or an unexposed face.
export function opening(root,book,v,{reduced=false,replay=false,sound,done}){
 const doc=root.ownerDocument,panels=[...root.children],el=doc.createElement('section');
 const privateCards=[['identity-'+Number(v.bad),v.bad?'背誓者':'戒律者'],...v.vows.map(i=>['vow-'+i,book.vows[i]])];
 const player=v.P[v.me],lead=replay?0:2760;
 const title=v.bad?'背誓者':'戒律者';
 el.className='fo-veil'+(v.bad?' fo-red':'');
 el.style.setProperty('--lead',lead+'ms');
 el.style.setProperty('--n',privateCards.length);
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','你的身分與戒律');
 const card=([key,name],i)=>`<div class="fo-seat" style="--lag:${i?1060+(i-1)*520:0}ms;--start:${i?75:-55}%;--twist:${i?10:-13}deg">
    <div class="fo-flip">
     <img class="fo-reverse" draggable="false" src="${printURL('back-secret')}" alt="">
     <div class="fo-front"><img draggable="false" src="${printURL(key)}" alt="${name}"></div>
    </div>
   </div>`;
 el.innerHTML=`${!replay&&!reduced?'<div class="fo-shuffle">'+shuffleArt('opening')+'</div>':''}<div class="fo-night"></div>
   <div class="fo-halo" aria-hidden="true"><i></i></div>
   <div class="fo-shell">
    <div class="fo-lead"><span>第 ${v.round} 局　·　${v.me+1} 號　·　僅自己可見</span>
     <h2>${title}　<span>✦</span>　${book.role[player.r]}</h2>
     <div>${book.ability[player.r]}</div></div>
    <div class="fo-deal">${privateCards.map(card).join('')}</div>
    <div class="fo-reading"><strong>${v.free?'目前免除戒律':'你的戒律'}</strong>
      ${v.vows.map(i=>`<p><b>${book.vows[i]}</b>　${book.vowsText[i]}</p>`).join('')}
      <small>專屬啟示　${book.arc[player.personal]}　·　全員可見，只有你能發動</small>
    </div>
   </div><div class="fo-foot"><button type="button">略過動畫</button></div>`;
 panels.forEach(p=>p.inert=true);
 root.appendChild(el);
 let finished=false,closed=false;
 const btn=el.querySelector('button'),timers=[];
 function finish(){
  timers.forEach(clearTimeout);finished=true;el.classList.add('fo-done');
  btn.classList.add('gold');btn.textContent='入座';
 }
 function close(){
  if(closed)return;
  closed=true;timers.forEach(clearTimeout);el.remove();
  panels.forEach(p=>p.inert=false);
  done()
 }
 el.onkeydown=e=>{
  if(e.key==='Tab'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape')close()}
  e.stopPropagation()
 };
 btn.onclick=e=>{e.stopPropagation();if(finished)close();else finish()};
 btn.focus({preventScroll:true});
 if(reduced)finish();
 else {
  if(!replay)for(let j=0;j<6;j++)timers.push(setTimeout(()=>sound(false),j*152+1335));
  privateCards.forEach((_,j)=>timers.push(setTimeout(()=>sound(true),lead+530+(j?1060+(j-1)*520:0))));
  timers.push(setTimeout(finish,lead+2260+520*(privateCards.length-2)))
 }
 return close
}
