import {stories,names} from './catalog.mjs';

// Rehearse on the same 3D landscape as the session. Only the public layout and
// seat identities cross this boundary. Cards, story choices, camps and turns
// below are examples, never a copy of a live hand, offer, score or legal move.
const zhNames={M:'山地',D:'沙漠',B:'荒地',G:'森林'};
const startRow=['BBF','WDR','GB','DM','MWA','GGC'];
const exercises=['story','first','second','home','land','pay','neighbour','look','finish'];
export function workshop(source){
 const me=Math.max(0,source.me),other=(me+1)%source.n;
 const home=source.players[me].camps[0];
 const cells=source.cells.map(c=>({...c,t:c.base,owner:c.base==='H'?c.owner:-1,berries:0}));
 for(const r of source.resources)if(r.type==='R')for(const i of r.ends)cells[i].berries++;
 const end=cells[home].near.find(i=>'MGBD'.includes(cells[i].t));
 const terrain=cells[end].t,story='S04',card=terrain==='G'||terrain==='B'?'GB':'DM';
 let step=0,rev=0;
 function snapshot(cue){
  const players=source.players.map(({pid,seat,camps},i)=>({
   pid,seat,camps:i===me&&step>=6?[home,end]:[camps[0]],count:i===me&&step>=3&&step<6?4:2,
   stories:i===me?(step>0?[{id:story,done:false}]:[]):[{id:i===other?'S10':['S01','S02','S05','S06'][i],done:false}],
   stored:[],berries:0,fish:0
  }));
  const market=['S03','S07',step>0?'S19':story,'S11','S17'];
  const row=step<3?[...startRow]:['BBF','WDR','GWF','BBA','MWA','GGC'];
  return {match:source.match,n:source.n,tiles:source.tiles,resources:source.resources,
   cells:cells.map(c=>c.i===end&&step>=6?{...c,owner:me}:c),players,me:-1,
   last:cue&&{i:me,completed:[],...cue},rev,first:me,turn:me,market,row,drawCount:24,pileCount:12};
 }
 let board=snapshot(null);
 function guide(){
  const kind=exercises[step],trail=[home,end],targets=[],cam={mode:'trail',index:me,path:trail};
  let pick=null;
  function target(type,id){targets.push({type,id})}
  if(kind==='story'){cam.mode='market';target('market',2)}
  if(kind==='first'||kind==='second'){
   cam.mode='cards';target('terrain',kind==='first'?2:3);
   if(kind==='second')pick={kind:'anchor',k:2};
  }
  if(kind==='home'||kind==='land')target('cell',kind==='home'?home:end);
  if(kind==='pay')pick={kind:'place',path:trail};
  if(kind==='neighbour'){cam.mode='survey';target('board',other)}
  if(kind==='look'){cam.mode='board';cam.index=other;target('story','S10')}
  if(kind==='finish'){cam.mode='board';target('story',story)}
  return {kind,step,total:exercises.length,targets,pick,cam,board,terrain,story,card,other,me};
 }
 function go(index){
  const forwards=index===step+1;
  step=Math.max(0,Math.min(index,exercises.length-1));rev++;
  const cue=forwards&&({
   1:{kind:'story',story,slot:2},3:{kind:'take',slot:2},6:{kind:'place',path:[home,end]}
  })[step];
  board=snapshot(cue);
  return guide();
 }
 return {guide,go};
}

export function lessonMarkup(info,zh,markup){
 const {step,total,terrain,kind,story,card}=info;
 const {button,image}=markup;
 const t=(en,tw)=>zh?tw:en;
 const what=zh?zhNames[terrain]:names[terrain];
 const cards=(a,b)=>'<div class="dw-demo-pair">'+image('TC-'+a)+image('TC-'+b)+'</div>';
 const storyArt=id=>'<div class="dw-demo-story">'+image(id,stories[id].name)+'</div>';
 const copy={
  story:[
   t('Choose a story','選擇故事'),
   t('Start with a goal. High crossing needs a mountain, a forest, badlands and a desert. Each is a different zone.','先設定目標。「翻山越嶺」需要山地、森林、荒地和沙漠各一區。'),
   t('Tap the framed story on the table.','點選桌面金框裡的故事。'),
   t('Take High crossing','拿取「翻山越嶺」'),storyArt(story)],
  first:[
   t('Find a pair','尋找一對牌'),
   t('On your turn, draw two neighbouring cards or pitch a camp. Try drawing first. Either end of a terrain card can pay for a step.','回合中可以拿相鄰兩張牌或紮營。先試著拿牌。地形牌兩端的地形都能支付一步。'),
   t('Tap the framed Forest / Badlands card.','點選金框裡的森林／荒地牌。'),
   t('Select Forest / Badlands','選擇森林／荒地'),cards('GB','DM')],
  second:[
   t('Add its neighbour','再拿隔壁的牌'),
   t('Only a card next to the first can complete the pair. At the live table you review both before drawing.','只能拿第一張牌旁邊的牌。正式遊玩時，拿牌前會請你確認這兩張。'),
   t('Tap the Desert / Mountain card beside it.','點選隔壁的沙漠／山地牌。'),
   t('Take the pair','拿取這對牌'),cards('GB','DM')],
  home:[
   t('Start a route','規劃路線'),
   t('On your next turn, choose Place camp. A route starts on one of your camps. Home accepts any card and does not count towards your story.','下個回合選擇紮營。從自己的營地出發，家園可用任何一張牌支付，但不計入故事條件。'),
   t('Tap the home camp in the gold ring.','點選金圈裡的家園營地。'),
   t('Start at home','從家園出發'),''],
  land:[
   t('Reach '+what,'前往'+what),
   t('An empty land space beside home costs two cards. Pay for the starting space and the destination.','到家園旁的空地需要兩張牌，起點與終點都要付費。'),
   t('Tap the marked '+what.toLowerCase()+' space.','點選標記的'+what+'格。'),
   t('Choose '+what,'選擇'+what),cards(card==='GB'?'DM':'GB',card)],
  pay:[
   t('Check the route','確認路線'),
   t('The first card pays for home. The other matches '+what.toLowerCase()+'. On longer trips, one Water card covers a connected water zone. Pay crossed opponents their card directly.','第一張牌支付家園，另一張支付'+what+'。走長途時，相連水域只需一張水域牌。經過對手營地要把那張牌交給對方。'),
   t('Pitch the practice camp to see it travel.','試著紮營，看看營地如何移動。'),
   t('Pitch practice camp','試著紮營'),cards(card==='GB'?'DM':'GB',card)],
  neighbour:[
   t('Read the table','查看其他玩家'),
   t('Drag to move and pinch or scroll to zoom. Use Fit to bring the table back. Select a player or a wooden tray to see their public board.','拖曳可平移，雙指縮放或滾動滑鼠可調整大小。按「重設」可回到全景。選擇玩家或木盤即可查看對方的公開版圖。'),
   t('Tap the tray with gold corners.','點選標有金色四角的木盤。'),
   t('Visit the other board','前往對方版圖'),''],
  look:[
   t('Check another story','查看對方的故事'),
   t('The other player needs three badlands and three forests for Gate. Completed stories slide up. Other hands stay face down.','對方的「城門」需要三個荒地區和三個森林區。完成的故事會向上滑動。其他玩家的手牌仍然蓋著。'),
   t('Tap the framed story to return to your board.','點選金框裡的故事，回到你的版圖。'),
   t('Visit my board','前往我的版圖'),storyArt('S10')],
  finish:[
   t('One zone closer','達成第一個目標'),
   t('Your new camp counts for '+what.toLowerCase()+'. Complete a story to score its points and draw a bonus card. The eighth camp triggers the final round. Highest score wins.','你的新營地已取得'+what+'。完成故事便能得到分數並抽一張獎勵牌。有人放完第八座營地時會進入最後一輪，最高分者獲勝。'),
   t('Use Learn any time to practise again.','隨時可再開啟教學練習。'),
   t('Finish tutorial','結束教學'),storyArt(story)]
 }[kind];
 const task=step===total-1?'lesson end':'lesson next';
 return '<section class="dw-lesson" lang="'+(zh?'zh-Hant':'en')+'">'+
  '<div class="dw-lesson-heading">'+t('Practice','練習')+' · '+(step+1)+' / '+total+button('lang '+(zh?'en':'zh'),t('繁中','English'))+'</div>'+
  '<progress value="'+(step+1)+'" max="'+total+'" aria-label="'+t('Lesson progress','教學進度')+'"></progress>'+
  '<div aria-live="polite"><h2>'+copy[0]+'</h2><p>'+copy[1]+'</p></div>'+
  copy[4]+'<p class="dw-instruction">'+copy[2]+'</p>'+
  button(task,copy[3],'primary')+
  '<div class="dw-group">'+button('lesson back',t('Back','上一步'),'',!step)+button('lesson restart',t('Restart','重新開始'),'',!step)+button('lesson end',t('Skip','略過'))+'</div></section>';
}
