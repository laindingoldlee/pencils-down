const suits='ABCDXabcd', resource=['全知之眼','命運絲線','占卜之文','靈魂符文','背誓之匕','眼與匕首','絲與匕首','文與匕首','符與匕首'];
const isX=t=>t==='X'||'abcd'.includes(t);
const printed=t=>'abcd'.includes(t)?t.toUpperCase()+'/X':t;
const matches=(t,r)=>t===r||t.toUpperCase()===r||r==='X'&&isX(t);
const quantity=(cards,r)=>[...cards].filter(t=>matches(t,r)).length;
const readable=h=>[...h].map(printed).join(' ');
// Pay non-X costs first, preferring pure suits. Reserve remaining hybrids for X.
// The returned indices are distinct even for costs like XAAD.
function payment(h,c){
 const held=[...h],paid=[];
 for(const r of [...c].sort((a,b)=>Number(a==='X')-Number(b==='X'))){
  let j=held.indexOf(r);
  if(j<0)j=held.findIndex(t=>t&&(r==='*'||matches(t,r)));
  if(j<0)return null;
  paid.push(j);held[j]=null
 }
 return paid
}
const role=['盲眼先知','解夢師','盜命師','編織者','戲命師','復甦師','苦行者','無可視之人'];
const ability=['知曉第三張命運，全程禁語。','預知兩張下方啟示。','全局一次，查看池中暗牌，最多交換三張暗牌。','每輪一次，兩張手牌交換兩張棄牌，雙方合計最多一張 X，公開結果。','從兩張候選牌秘密決定第一輪命運。','全局一次，復活一名玩家。','多一條戒律，手牌上限九張，匕首致死門檻 +1。','不受戒律約束。'];
const vows=['憤怒','嫉妒','貪婪','怠惰','色慾','暴食','傲慢','孤傲','苦願'];
const vowsText=['第一輪不可失敗兩次。','第一輪不可使用角色與資源技能，盲眼先知除外。','手牌不可少於兩張，不可選擇額外抽牌。','前兩輪不可親手翻牌。第三輪公開怠惰，只有你能翻開啟示，且必須親手翻開。','每輪結束至少一張 X。達三張可公開此戒律，棄兩張 X 保命。','第一、二輪各須至少執行一次「額外抽一張」。每輪結束時須有四張以上手牌。','前兩輪不可棄牌。','終局選三位不同的其他玩家，各猜中一條戒律，可選死者。','每次投入命運之影須含 X。'];
const arc=['愚者','魔術師','女祭司','皇后','皇帝','教皇','戀人','戰車','力量','隱者','命運之輪','正義','倒吊人','死神','節制','惡魔','高塔','星星','月亮','太陽','審判','世界'];
const cost=['**','ABCD','AAA','CCD','XAAD','BBC','AD','ADX','ABD','CCDD','CCCD','XABCD','BBBBB','DDDD','','DDD','CCDDX','ABBC','BBCC','BBDD','CCDD',''];
const effect=['指定兩人各抽兩張。','交換兩人的戒律。','公開任一輪的命運。','本輪每項需求減二，立即重算門檻。每局限一次。','本輪你每回合可行動兩次。','公開一人戒律。','交換兩人全部手牌。','持有最多 X 的玩家解除戒律。','指定一人秘密丟棄至多兩張 X。','私看一人的所有手牌。','若本輪命運會致死，重抽一次。','公開所有手牌，持有最多 X 的背誓者死亡。','背誓者公開身分並轉為戒律者，全員 X 致死門檻減一。','擲骰最高者死亡，直接開啟本輪命運。每局限一次。','不限次數，棄任意張後補回相同張數。','本輪各需求加一，之後回合開始改抽三張。','本輪開池可多失敗一次。','死亡時復活一次，丟棄手牌重抽四張。','指定替換一張啟示，不可替換「世界」。','日、月、星同時公開時，公開兩人身分，否則替換太陽。','復活一人，對背誓者無效。','第三輪翻完能開的牌，只有世界尚有額度時自動獲勝。忽略專屬啟示、愚者與節制。'];
const fates=[['命運的祝福','交會','爭鋒','平衡','歧路','啟迪','封存','昇華','遺忘','贖罪','亂舞','罪孽'],['審判','無上','仁慈','平等','宣言','窺探','信仰','遮蔽','先知'],['背誓','破碎','幻滅','終結','復生','最後一搏','渾沌','現在','過去']];
const ft=[['全體存活玩家各抽一張牌。','每人可給另一人一至三張牌，對方可以拒收。','最多手牌者搶走最少者的所有牌。','最多手牌者給最少者兩張牌。','最少手牌者從棄牌堆取回一張 X。','替換一張已公開的啟示。','替換一張蓋住的啟示。','擲骰最高者公開並解除戒律。','擲骰最低者棄光手牌。','擲骰最低者加一條公開戒律，背誓者除外。','混洗並均分手牌，不足補抽。','每位存活玩家獲得一張 X。'],['持有最多 X 者擲骰，低於三死亡。','替換第三輪命運，先知也無法預知。','第三輪各需求減二。','第三輪起背誓者也要遵守戒律。','手牌少於兩張者公開戒律。','每人可棄三張私看一人的戒律。','全員各抽兩張。','封鎖一張蓋住的啟示。','公開第三輪命運。'],['背誓者從棄牌堆拿兩張 X。','手牌少於三張者死亡。','手牌多於三張者死亡。','所有人死亡。','所有死者復活。','背誓者可擲骰，出現六即逆轉獲勝。','重新洗發身分後結算。','沒有額外效果。','公開所有戒律。']];
const chapters=['編織','衡量','終結'],range=n=>Array.from({length:n},(_,i)=>i);
function affordable(h,c){return payment(h,c)!==null}
function valid(a,h,m){
 if(!a||!m)return false;
 const {cards=[],targets=[],src=[],arg}=m;
 const set=(arr,n,fn)=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.length===n&&arr.every(x=>Number.isInteger(x)&&fn(x));
 if(!Array.isArray(cards)||cards.length<(a.min||0)||cards.length>(a.max||0)||!set(cards,cards.length,x=>x>=0&&x<h.length)||!set(targets,a.n||0,x=>a.targets.includes(x))||!set(src,a.source?cards.length:0,x=>x>=0&&x<a.source.length)||a.values&&!a.values.includes(arg))return false;
 if(a.guess){
   const g=m.predictions;
   return Array.isArray(g)&&g.length===a.guess&&g.every(x=>x&&a.eligible.includes(x.seat)&&Number.isInteger(x.vow)&&x.vow>=0&&x.vow<vows.length)&&new Set(g.map(x=>x.seat)).size===g.length
 }
 const l=cards.map(x=>h[x]);return (!a.cost||affordable(l,a.cost))&&(!a.only||l.every(x=>matches(x,a.only)))&&(!a.pair||l[0]!=='X'&&l[0].toUpperCase()===l[1].toUpperCase())&&
  (a.key!=='weave'||quantity(l,'X')+src.filter(i=>isX(a.source[i])).length<=1)
}
export const manual={printed,isX,payment,resource,suits,role,ability,vows,vowsText,arc,effect,cost,fates,ft,chapters,valid};
