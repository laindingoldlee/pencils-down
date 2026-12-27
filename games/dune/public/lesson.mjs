// A small, deterministic exercise using public component designs. It never
// copies a live hand, moves, or hidden deck and never sends an action.
const steps=[
  ['start','board','Find your bearings','Drag the table, scroll or pinch, then press B to fit the board. Gold edges mark playable spaces. The first player token and scores sit beside the seats.',
    '認識桌面','拖曳平移、滾輪或雙指縮放，按 B 就能俯視完整圖板。金色外框代表可以前往的格子。座位旁可查看分數與起始玩家。'],
  ['card','board','Choose Reconnaissance','Select the highlighted card in your hand. Its city icon lets you visit a city. The bottom of each card shows what you gain if you keep it for your reveal.',
    '選擇偵察牌','點選手牌中發亮的 Reconnaissance。城市圖示代表可派遣探員前往城市。若把牌留到展示階段，則可得到牌面下方的效果。'],
  ['city','cities','Send an agent','Tap the lit Arrakeen space on the map. It costs nothing, recruits a troop and draws a card. Crossed swords mean you can deploy units.',
    '派遣探員','點選圖板上發亮的 Arrakeen。這裡免費，能招募一支部隊並抽一張牌。交叉劍表示可以部署部隊。'],
  ['deploy','battle','Commit a force','Tap a cube or use + to move at least one troop. A pale piece is a preview. Tap it to take it back. Confirm to send your choice. You may send new recruits plus up to two ready units.',
    '部署部隊','點選方塊或按 ＋ 預選至少一支部隊。點選淺色的預覽棋子可以撤回，按確認才會部署。可派出新招募的部隊，加上至多兩個待命單位。'],
  ['reveal','board','Take a reveal turn','On your next turn, choose Reveal hand. This ends your agent turns for the round. The four persuasion from these cards can buy new cards. Both daggers add swords because you deployed a unit.',
    '展示手牌','下一回合選擇 Reveal hand，結束這一輪的探員行動。展示的牌提供四點說服力，可用來買牌。你已派出部隊，因此兩張匕首共提供兩點戰力。'],
  ['buy','reserve','Acquire a card','Pick Arrakis Liaison from the reserve. It costs two persuasion and goes to your discard pile. Shuffle that pile into a new deck when you need to draw from an empty one.',
    '獲得卡牌','從常備牌選取 Arrakis Liaison。花費兩點說服力，放入棄牌堆。需要抽牌而牌庫已空時，將棄牌洗成新的牌庫。'],
  ['fight','battle','Read the battlefield','Each troop contributes two strength. Swords count only when you have a unit here. After everyone reveals, play combat intrigues or pass. The strongest player wins the first reward. Ties drop a reward tier.',
    '計算戰力','每支部隊提供兩點戰力。在戰場有單位時，劍才算數。全員展示後可打出戰鬥陰謀牌或跳過。最高者獲得第一名獎勵，平手則降一級。'],
  ['ix','tech','Rise of Ix','Tap any green technology to examine it. At Tech Negotiation you can acquire one with spice or send a negotiator for a future discount. Recall a freighter for rewards at its level and below.',
    '伊克斯崛起','點選任意綠色科技板塊查看。科技談判能花香料購買科技，或派遣談判員取得日後折扣。召回貨船可獲得當前等級及以下的獎勵。'],
  ['imm','research','Immortality','Follow the violet research path from left to right. At column four you may put a new Tleilaxu card on top of your deck. Spend specimens on that row and use two cards together for Graft.',
    '不朽','紫色研究路線由左至右。到第四欄後，可將新取得的特萊拉卡放到牌庫頂。以實驗體換取該列卡牌，嫁接時要一起打出兩張牌。'],
  ['finish','board','Ready for the table','Reach the victory target or play ten conflicts, then finish the round and resolve endgame intrigues. Return to the live board whenever you are ready. This rehearsal spent nothing.',
    '完成教學','達到勝利目標或打完十場衝突後，完成該輪並結算終局陰謀牌。隨時可以回到對局。練習不會消耗實際資源。']
];
export function lessonSteps(opts){
  return steps.filter(([id])=>(id!=='ix'||opts.ix)&&(id!=='imm'||opts.imm));
}
const samples=[['artillery','Artillery',1],['chaumurky','Chaumurky',4],['detonation-devices','Detonation Devices',3]];
export function lessonView(g,pid,at,count=1){
  const chapters=lessonSteps(g.opts),id=chapters[at][0];
  const placed=at>=3,committed=at>=4,revealed=at>=5,bought=at>=6;
  const deployed=committed?Math.max(1,Math.min(3,count)):0;
  const players=g.players.filter(p=>!p.rival).map((q,i)=>{
    const own=q.pid===pid,hand=['recon','dagger','diplomacy','argument','dune'];
    if(placed){hand.shift();hand.push('dagger')}
    const p={pid:q.pid,color:q.color,seat:i+1,leader:g.roster.find(l=>l.id==='ilban'&&own)?.id||
        g.roster.filter(l=>l.id!=='ilban')[i]?.id||g.roster[0].id,
      roll:[],rival:false,points:0,vp:0,inf:[0,0,0,0],solari:0,water:1,spice:0,tech:[],
      agents:own&&placed?1:2,supply:own&&placed?8:9,garrison:own&&placed?4-deployed:3,
      troops:own?deployed:0,dreads:0,hangar:0,negotiators:0,freighter:0,
      x:0,y:0,beetle:0,specimen:0,atomics:!!g.opts.imm,master:false,council:false,
      sword:own&&revealed?2:0,strength:own?deployed*2+(revealed?2:0):0,
      persuasion:own&&revealed?(bought?2:4):0,deckSize:own&&placed?4:5,intrigueSize:0,played:own&&placed?['recon']:[],
      discard:own&&bought?['liaison']:[],revealed:own&&bought,reveal:own&&revealed?hand:[],handSize:own&&revealed?0:5};
    return own?{...p,hand:revealed?[]:hand,intrigue:[]}:p;
  });
  const moves=id==='card'||id==='city'?[{kind:'place',indices:[0],space:'Arrakeen',move:0}]:
    id==='deploy'?[0,1,2,3].map(troops=>({kind:'deploy',troops,ships:0,move:troops})):
    id==='buy'?[{kind:'buy',source:'reserve',i:'liaison',move:0}]:
    id==='ix'?samples.map((_,tile)=>({kind:'effect',tile,index:0,move:tile})):[];
  return {
    id:'dune',match:g.match,lesson:id,rev:at,phase:id==='deploy'?'resolve':id==='buy'?'buy':id==='fight'?'combat':'agent',
    players,first:pid,turn:pid,opts:g.opts,round:1,goal:g.goal,moves,log:[],queue:[],roster:g.roster,
    cards:g.cards,spaces:g.spaces,research:g.research,groups:g.groups,voices:[],occupied:placed?{Arrakeen:[pid]}:{},
    bonus:{},blockade:{},control:{},alliances:[null,null,null,null],plotSize:12,deckSize:24,nextTier:2,prize:g.opts.imm?2:0,
    market:['recruiter','assassination','initiate','sister','carryall'],reserve:{fold:6,flow:10,liaison:bought?7:8},
    sampleSize:g.opts.imm?12:0,row:g.opts.imm?['pheromones','chairdog']:[],
    stacks:g.opts.ix?samples.map(([k,name,cost])=>({tile:{name,cost,printId:'ix-tech-'+k},left:6})):[],
    conflict:{name:'Skirmish',tier:1,printId:'base-conflict-skirmish-influence-and-solari',rewards:['influence solari:2','solari:3','solari:2']},
    cue:{rev:at,pid,kind:({deploy:'place',reveal:'deploy',buy:'reveal',fight:'buy'})[id]||'decision'}
  };
}
