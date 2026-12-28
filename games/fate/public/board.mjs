import {emblem,boardFaces,printURL,tarotPrint,useState} from './room.mjs';
const safetext=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function seatCards(F,v,p){
 const faces=boardFaces(p,F);
 if(p.i!==v.me)return faces.map(key=>({key,public:key!=='back-secret'}));
 return ['identity-'+Number(v.bad),...v.vows.map(i=>'vow-'+i)].map(key=>{
  const index=faces.indexOf(key);
  if(index>=0)faces.splice(index,1);
  return {key,public:index>=0}
 })
}
const emblemArt=p=>'<img class="fb-emblem" draggable="false" alt="" src="'+emblem(p.r)+'">';
function progress(F,v,k){
 if(v.free)return '目前免除';
 const x=[...v.hand].filter(F.isX).length;
 return [v.ch?'第一輪已結束':'已失敗 '+v.fail+' / 2 次',
 v.ch?'第一輪已結束':v.P[v.me].r===0?'先知例外':'不可使用技能',
 '手牌 '+v.hand.length+' 張',
 v.ch===2?(v.opened?'已親手翻牌':'尚未親手翻牌'):'不可親手翻牌',
 '持有 '+x+' 張匕首',
 (v.ch<2?'額外抽牌 '+v.extra+' 次　':'')+'手牌 '+v.hand.length+' 張',
 v.ch===2?'限制已解除':'不可棄牌',
 '終局前三猜須全中',
 '持有 '+x+' 張匕首'][k]
}
export function rosterButtons(F,v){
 return v.P.map(p=>{
  const status=p.dead?'死亡':p.done?'已傳':p.size<0?'保密':p.size+' 張';
  return `<button class="fb-row ${p.dead?'fb-dead':p.i===v.active?'fb-now':''}" data-do="board${p.i}">
   ${emblemArt(p)}<span class="fb-name"><b>${p.i+1}　${safetext(v.names[p.i])}</b><small>${F.role[p.r]} ${p.i===v.me?' · 你':''}</small></span>
   <span class="fb-state">${status}<small>${p.id||p.v?'已公開':'查看'} ›</small></span></button>`
 }).join('')
}
export function boardHTML(F,v,i){
 const p=v.P[i],mine=v.me===i,entries=seatCards(F,v,p);
 const skill=mine&&v.moves.findIndex(a=>['thief','weave','revive'].includes(a.key));
 const phase=mine&&[2,3,4,5].includes(p.r)?(v.skillUsed?'已使用':p.r===3?'每輪一次':'本局一次'):'';
 const use=useState(v,p.personal,p.personalUsed);
 const chips=v.P.map(q=>`<button data-do="board${q.i}" aria-label="查看 ${q.i+1} 號角色面板" aria-pressed="${q.i===i}">${q.i+1}</button>`).join('');
 const cards=entries.map(({key,public:shown},j)=>{
  const hidden=key==='back-secret',id=+key.split('-')[1];
  const name=hidden?(j?'戒律':'身分'):j?F.vows[id]:id?'背誓者':'戒律者';
  const detail=hidden?'持有者尚未公開。':j?F.vowsText[id]:id?'阻止命運、消滅戒律者，或集齊六張匕首。':'完成命運並存活，或找出背誓者。';
  const tag=shown?'全桌公開':mine?'僅自己可見':'蓋牌';
  return `<article class="fb-card ${hidden?'fb-hidden':''}">
   <img draggable="false" alt="${name}${hidden?'牌背':''}" src="${printURL(key)}">
   <div><small class="${shown?'fb-open':''}">${tag}</small><h3>${name}</h3><p>${detail}</p>
   ${mine&&j?'<b>'+progress(F,v,id)+'</b>':''}</div></article>`
 }).join('');
 const summary=mine?`<div class="fb-summary"><span>手牌　${v.hand.length} / ${v.limit}</span><span>匕首　${[...v.hand].filter(F.isX).length} / ${v.xLimit} ${v.bad?'獲勝':'致死'}</span><button data-do="reopen">重看抽牌</button></div>`:'';
 const privateNotes=mine&&v.notes.length?'<div class="fb-notes"><strong>私人紀錄</strong>'+v.notes.map(t=>'<p>'+safetext(t)+'</p>').join('')+'</div>':'';
 return `<div class="shade"><section class="dialog panel fb-panel" role="dialog" aria-label="角色面板">
 <div class="fb-top"><span>角色面板　·　${mine?'本人視角':'公開視角'}</span><button data-do="close">關閉</button></div>
 <div class="fb-hero">${emblemArt(p)}<div><small>${i+1} 號　${safetext(v.names[i])}　·　${p.dead?'死亡':p.shield?'星星守護':'存活'}</small>
 <h2>${F.role[p.r]} <small>${phase}</small></h2><p>${F.ability[p.r]}</p>
 ${mine&&skill>=0?'<button class="gold" data-do="move'+skill+'">發動角色技能</button>':''}</div></div>
 <div class="fb-cards">${cards}</div>${summary}
 <button class="fb-arc" data-do="readp${i}"><img class="${['','ft-part','ft-spent'][use.dim]}" src="${printURL(tarotPrint(p.personal))}" alt=""><span>專屬啟示　<b>${F.arc[p.personal]}</b></span><small>${use.text}　›</small></button>
 ${privateNotes}<div class="fb-seats">${chips}</div>
 </section></div>`
}
